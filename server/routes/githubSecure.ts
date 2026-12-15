import crypto from 'node:crypto';
import { githubImporter, githubImportResponse } from '../integrations/githubImporter';
import { Hono, type Context } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { z } from 'zod';
import { allowedOrigins, validCallback } from '../security/oauthPolicy';
import { makeSessionStore } from '../security/sessionStore';
import { isSafePath, withinSizeLimits } from '../security/pathGuard';
import { getUserFromContext } from '../auth/middleware';

const githubRouter = new Hono();
const SESSION_COOKIE_NAME = 'github_session_id';
const PENDING_TTL_MS = 10 * 60 * 1000;
const SESSION_TTL_MS = 24 * 60 * 60 * 1000;
const GITHUB_API = 'https://api.github.com';

interface GitHubConfig {
  clientId: string;
  clientSecret: string;
  callbackUrl: string;
  appUrl: string;
  scope: 'repo' | 'public_repo';
}

interface PendingSession {
  kind: 'pending';
  ownerId: string | null;
  stateToken: string;
  expiresAt: number;
}

interface AuthenticatedSession {
  kind: 'authenticated';
  ownerId: string | null;
  githubToken: string;
  githubScopes: string[];
  githubUsername: string;
  githubAvatarUrl?: string;
  csrfToken: string;
  expiresAt: number;
}

type GitHubSession = PendingSession | AuthenticatedSession;
const sessions = makeSessionStore<GitHubSession>();

function configuredUrl(value: string | undefined, fallback: string): string | null {
  try {
    const parsed = new URL(value || fallback);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.toString() : null;
  } catch {
    return null;
  }
}

function getGitHubConfig(): GitHubConfig | null {
  const clientId = process.env.GITHUB_CLIENT_ID;
  const clientSecret = process.env.GITHUB_CLIENT_SECRET;
  const callbackUrl = configuredUrl(
    process.env.GITHUB_CALLBACK_URL,
    'http://localhost:8787/api/github/auth/callback'
  );
  const appUrl = configuredUrl(process.env.LOV_APP_URL, 'http://localhost:5173/');
  const scope = process.env.GITHUB_OAUTH_SCOPE === 'repo' ? 'repo' : 'public_repo';
  if (process.env.GITHUB_OAUTH_SCOPE && !['repo', 'public_repo'].includes(process.env.GITHUB_OAUTH_SCOPE)) return null;
  try {
    if (!clientId || !clientSecret || !callbackUrl || !appUrl || !validCallback(callbackUrl))
      return null;
    const app = new URL(appUrl);
    if (
      !allowedOrigins().has(app.origin) ||
      app.username ||
      app.password ||
      app.search ||
      app.hash ||
      app.pathname !== '/'
    )
      return null;
    return { clientId, clientSecret, callbackUrl, appUrl, scope };
  } catch {
    return null;
  }
}

function randomToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

function constantTimeEqual(left: string, right: string): boolean {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function getSession(id: string | undefined): GitHubSession | null {
  if (!id) return null;
  const session = sessions.get(id);
  if (!session) return null;
  if (session.expiresAt <= Date.now()) {
    sessions.delete(id);
    return null;
  }
  return session;
}

function cookieIsSecure(config: GitHubConfig): boolean {
  return new URL(config.callbackUrl).protocol === 'https:';
}

function setSessionCookie(c: Context, id: string, config: GitHubConfig): void {
  setCookie(c, SESSION_COOKIE_NAME, id, {
    httpOnly: true,
    sameSite: 'Lax',
    secure: cookieIsSecure(config),
    maxAge: SESSION_TTL_MS / 1000,
    path: '/'
  });
}

function clearSessionCookie(c: Context, config: GitHubConfig): void {
  deleteCookie(c, SESSION_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'Lax',
    secure: cookieIsSecure(config),
    path: '/'
  });
}

function redirectToApp(c: Context, config: GitHubConfig, result: 'connected' | 'error') {
  const target = new URL(config.appUrl);
  target.searchParams.set('github', result);
  return c.redirect(target.toString(), 302);
}

interface GitHubApiResponse<T> {
  ok: boolean;
  data?: T;
  error?: string;
  status?: number;
}

async function githubApiRequest<T>(
  token: string,
  method: string,
  url: string,
  body?: unknown
): Promise<GitHubApiResponse<T>> {
  try {
    const response = await fetch(url, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json',
        'Content-Type': 'application/json',
        'X-GitHub-Api-Version': '2022-11-28'
      },
      body: body === undefined ? undefined : JSON.stringify(body)
    });
    const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
    if (!response.ok) {
      return {
        ok: false,
        error: typeof data.message === 'string' ? data.message : 'GitHub API error',
        status: response.status
      };
    }
    return { ok: true, data: data as T, status: response.status };
  } catch (error) {
    return {
      ok: false,
      error: `GitHub network error: ${error instanceof Error ? error.message : String(error)}`
    };
  }
}

function authenticatedSession(c: Context): { id: string; session: AuthenticatedSession } | null {
  const id = getCookie(c, SESSION_COOKIE_NAME);
  const session = getSession(id);
  return id && session?.kind === 'authenticated' && sessionBelongsToUser(c, session)
    ? { id, session } : null;
}

function sessionBelongsToUser(c: Context, session: GitHubSession): boolean {
  const ownerId = getUserFromContext(c)?.id ?? null;
  // Legacy records without an owner must reconnect. Pilot sessions must never
  // become usable by a signed-in account or when authentication is enabled.
  return session.ownerId === ownerId && (ownerId !== null || process.env.AUTH_ENABLED !== '1');
}

function effectiveScopes(session: AuthenticatedSession, config: GitHubConfig): string[] {
  if (config.scope === 'repo') return session.githubScopes;
  return session.githubScopes.some(scope => scope === 'repo' || scope === 'public_repo')
    ? ['public_repo'] : [];
}

function csrfMatches(c: Context, session: AuthenticatedSession): boolean {
  try {
    if (!allowedOrigins().has(c.req.header('Origin') || '')) return false;
  } catch {
    return false;
  }
  const supplied = c.req.header('X-CSRF-Token') || '';
  return supplied.length > 0 && constantTimeEqual(supplied, session.csrfToken);
}

function gitBlobSha(content: string): string {
  const bytes = Buffer.from(content, 'utf8');
  return crypto.createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex');
}

githubRouter.use('/api/github/*', async (c, next) => {
  c.header('Cache-Control', 'no-store');
  await next();
});

githubRouter.get('/api/github/status', (c) => {
  const config = getGitHubConfig();
  if (!config) {
    return c.json({
      available: false,
      configured: false,
      message: 'GitHub integration not configured.',
      requiredEnv: ['GITHUB_CLIENT_ID', 'GITHUB_CLIENT_SECRET'],
      blocked: true,
      blockReason: 'GitHub OAuth environment is incomplete or invalid'
    } as const);
  }
  return c.json({
    available: true,
    configured: true,
    message:
      config.scope === 'repo'
        ? 'Classic OAuth repo scope grants broad repository access, including private repositories.'
        : 'OAuth is restricted to public repositories.',
    callbackUrl: config.callbackUrl,
    scope: config.scope,
    blocked: false
  } as const);
});

githubRouter.get('/api/github/auth', (c) => {
  const config = getGitHubConfig();
  if (!config)
    return c.json({
      authenticated: false,
      configured: false,
      message: 'GitHub integration not configured',
      blocked: true
    } as const);
  const found = authenticatedSession(c);
  if (!found) {
    if (getCookie(c, SESSION_COOKIE_NAME)) clearSessionCookie(c, config);
    return c.json({
      authenticated: false,
      configured: true,
      message: 'Not authenticated',
      blocked: false
    } as const);
  }
  return c.json({
    authenticated: true,
    configured: true,
    username: found.session.githubUsername,
    avatarUrl: found.session.githubAvatarUrl,
    scopes: effectiveScopes(found.session, config),
    csrfToken: found.session.csrfToken,
    message: 'Authenticated',
    blocked: false
  } as const);
});

githubRouter.get('/api/github/repos', async (c) => {
  const found = authenticatedSession(c);
  if (!found)
    return c.json({ error: 'Not authenticated. Please connect GitHub first.', errorType: 'auth' } as const, 401);

  const page = Math.max(1, Math.min(100, Number(c.req.query('page') || '1') || 1));
  const perPage = Math.max(1, Math.min(100, Number(c.req.query('per_page') || '50') || 50));
  const visibility = c.req.query('visibility') === 'public' ? 'public' : 'all';
  const url = new URL(`${GITHUB_API}/user/repos`);
  url.searchParams.set('affiliation', 'owner');
  url.searchParams.set('visibility', visibility);
  url.searchParams.set('sort', 'updated');
  url.searchParams.set('direction', 'desc');
  url.searchParams.set('page', String(page));
  url.searchParams.set('per_page', String(perPage));

  const result = await githubApiRequest<Array<{
    id: number;
    name: string;
    full_name: string;
    private: boolean;
    html_url: string;
    default_branch: string | null;
    updated_at: string | null;
  }>>(found.session.githubToken, 'GET', url.toString());

  if (!result.ok)
    return c.json({
      error: result.status === 403
        ? 'GitHub denied repository access. Reconnect with repository scope.'
        : 'Could not load GitHub repositories.',
      errorType: result.status === 401 ? 'auth' : 'api',
      status: result.status
    } as const, result.status === 401 ? 401 : 502);

  const repos = (result.data || []).map(repo => ({
    id: repo.id,
    name: repo.name,
    fullName: repo.full_name,
    private: repo.private,
    htmlUrl: repo.html_url,
    defaultBranch: repo.default_branch,
    updatedAt: repo.updated_at
  }));
  return c.json({ repos, page, hasMore: repos.length === perPage } as const);
});

githubRouter.get('/api/github/auth/start', (c) => {
  const config = getGitHubConfig();
  if (!config)
    return c.json({ ok: false, error: 'GitHub integration not configured' } as const, 503);
  const ownerId = getUserFromContext(c)?.id ?? null;
  if (ownerId === null && process.env.AUTH_ENABLED === '1')
    return c.json({ ok: false, error: 'Authentication required' } as const, 401);
  const stateToken = randomToken();
  const sessionId = randomToken();
  sessions.set(sessionId, { kind: 'pending', ownerId, stateToken, expiresAt: Date.now() + PENDING_TTL_MS });
  setSessionCookie(c, sessionId, config);
  const params = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: config.callbackUrl,
    scope: config.scope,
    state: stateToken,
    allow_signup: 'false'
  });
  return c.redirect(`https://github.com/login/oauth/authorize?${params.toString()}`, 302);
});

githubRouter.get('/api/github/auth/callback', async (c) => {
  const config = getGitHubConfig();
  if (!config)
    return c.json({ ok: false, error: 'GitHub integration not configured' } as const, 503);
  const { code, state, error } = c.req.query();
  const sessionId = getCookie(c, SESSION_COOKIE_NAME);
  const pending = getSession(sessionId);
  if (
    error ||
    !code ||
    !state ||
    !sessionId ||
    pending?.kind !== 'pending' ||
    !sessionBelongsToUser(c, pending) ||
    !constantTimeEqual(pending.stateToken, state)
  ) {
    if (sessionId && pending && sessionBelongsToUser(c, pending)) sessions.delete(sessionId);
    clearSessionCookie(c, config);
    return redirectToApp(c, config, 'error');
  }

  // Consume state before external I/O so callback replay always fails closed.
  sessions.delete(sessionId);
  try {
    const tokenResponse = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        client_id: config.clientId,
        client_secret: config.clientSecret,
        code,
        redirect_uri: config.callbackUrl
      })
    });
    const tokenData = (await tokenResponse.json()) as {
      access_token?: string;
      token_type?: string;
      scope?: string;
      error?: string;
    };
    if (!tokenResponse.ok || tokenData.error || !tokenData.access_token)
      return redirectToApp(c, config, 'error');
    const userResult = await githubApiRequest<{ id: number; login: string; avatar_url?: string }>(
      tokenData.access_token,
      'GET',
      `${GITHUB_API}/user`
    );
    if (!userResult.ok || !userResult.data?.login || !userResult.data.id)
      return redirectToApp(c, config, 'error');

    const newSessionId = randomToken();
    sessions.set(newSessionId, {
      kind: 'authenticated',
      ownerId: pending.ownerId,
      githubToken: tokenData.access_token,
      githubScopes: (tokenData.scope || '')
        .split(/[\s,]+/)
        .map((scope) => scope.trim())
        .filter(Boolean),
      githubUsername: userResult.data.login,
      githubAvatarUrl: userResult.data.avatar_url,
      csrfToken: randomToken(),
      expiresAt: Date.now() + SESSION_TTL_MS
    });
    setSessionCookie(c, newSessionId, config);
    return redirectToApp(c, config, 'connected');
  } catch {
    return redirectToApp(c, config, 'error');
  }
});

githubRouter.post('/api/github/auth/revoke', (c) => {
  const config = getGitHubConfig();
  if (!config)
    return c.json({ ok: false, error: 'GitHub integration not configured' } as const, 503);
  const found = authenticatedSession(c);
  if (!found) return c.json({ ok: false, error: 'No active session' } as const, 401);
  if (!csrfMatches(c, found.session))
    return c.json({ ok: false, error: 'Invalid CSRF token' } as const, 403);
  sessions.delete(found.id);
  clearSessionCookie(c, config);
  return c.json({ ok: true, message: 'Successfully disconnected from GitHub' } as const);
});

const GitHubExportSchema = z.object({
  repoName: z.string().min(1).max(100),
  description: z.string().max(500).optional(),
  isPrivate: z.boolean().optional().default(true),
  files: z
    .array(z.object({ path: z.string().min(1).max(255), content: z.string().max(200_000) }))
    .min(1)
    .max(40),
  confirmed: z.literal(true)
});

githubRouter.post('/api/github/export', async (c) => {
  const config = getGitHubConfig();
  if (!config)
    return c.json(
      { ok: false, error: 'GitHub integration not configured', errorType: 'config' } as const,
      503
    );
  const found = authenticatedSession(c);
  if (!found)
    return c.json(
      {
        ok: false,
        error: 'Not authenticated. Please connect GitHub first.',
        errorType: 'auth'
      } as const,
      401
    );
  if (!csrfMatches(c, found.session))
    return c.json({ ok: false, error: 'Invalid CSRF token', errorType: 'auth' } as const, 403);
  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ ok: false, error: 'Invalid JSON body', errorType: 'validation' } as const, 400);
  }
  const parsed = GitHubExportSchema.safeParse(body);
  if (!parsed.success)
    return c.json(
      { ok: false, error: 'Invalid export data', errorType: 'validation' } as const,
      400
    );
  const { repoName, description, isPrivate, files } = parsed.data;
  if (!/^[a-zA-Z0-9](?:[a-zA-Z0-9._-]{0,98}[a-zA-Z0-9])?$/.test(repoName))
    return c.json(
      { ok: false, error: 'Invalid repository name', errorType: 'validation' } as const,
      400
    );
  const scopes = effectiveScopes(found.session, config);
  if (isPrivate ? !scopes.includes('repo') : !scopes.some(scope => scope === 'repo' || scope === 'public_repo')) {
    return c.json(
      {
        ok: false,
        error: 'Repository visibility is not allowed by the configured and granted GitHub permissions',
        errorType: 'auth'
      } as const,
      403
    );
  }

  const reserved = new Set(['.git', '.github', 'node_modules', '.env', '.vscode']);
  const seen = new Set<string>();
  for (const file of files) {
    if (
      !isSafePath(file.path) ||
      file.path.split('/').some((part) => reserved.has(part)) ||
      seen.has(file.path)
    ) {
      return c.json(
        {
          ok: false,
          error: `Unsafe, reserved, or duplicate path: ${file.path}`,
          errorType: 'validation'
        } as const,
        400
      );
    }
    seen.add(file.path);
  }
  const size = withinSizeLimits(files);
  if (!size.ok)
    return c.json(
      {
        ok: false,
        error: size.reason || 'Export exceeds size limits',
        errorType: 'validation'
      } as const,
      400
    );
  const secretPattern =
    /(MISTRAL_API_KEY|GITHUB_TOKEN|NPM_TOKEN|aws_(?:access_key_id|secret_access_key)|private[_-]?key|password|api[_-]?key|secret)\s*[=:]/i;
  const secretFile = files.find((file) => secretPattern.test(file.content));
  if (secretFile)
    return c.json(
      {
        ok: false,
        error: `Potential secret detected in ${secretFile.path}`,
        errorType: 'validation'
      } as const,
      400
    );

  const { githubToken: token, githubUsername: username } = found.session;
  const repositoryUrl = `${GITHUB_API}/repos/${encodeURIComponent(username)}/${encodeURIComponent(repoName)}`;
  const existing = await githubApiRequest<unknown>(token, 'GET', repositoryUrl);
  if (existing.ok)
    return c.json(
      {
        ok: false,
        error: `Repository '${username}/${repoName}' already exists`,
        errorType: 'conflict'
      } as const,
      409
    );
  if (existing.status !== 404)
    return c.json(
      {
        ok: false,
        error: existing.error || 'Unable to verify repository availability',
        errorType: 'api'
      } as const,
      502
    );

  const created = await githubApiRequest<{
    full_name: string;
    html_url: string;
    default_branch?: string;
    owner?: { login?: string };
  }>(token, 'POST', `${GITHUB_API}/user/repos`, {
    name: repoName,
    description: description || 'Exported from LOV-DEVIL AI Builder',
    private: isPrivate,
    auto_init: true
  });
  if (!created.ok || !created.data)
    return c.json(
      {
        ok: false,
        error: created.error || 'Failed to create repository',
        errorType: 'api'
      } as const,
      502
    );
  const repo = created.data;
  if (
    repo.full_name.toLowerCase() !== `${username}/${repoName}`.toLowerCase() ||
    repo.owner?.login?.toLowerCase() !== username.toLowerCase()
  ) {
    return c.json(
      {
        ok: false,
        error: 'GitHub returned a repository not owned by the authenticated user',
        errorType: 'api'
      } as const,
      502
    );
  }

  const branch = repo.default_branch || 'main';
  const ref = await githubApiRequest<{ object?: { sha?: string } }>(
    token,
    'GET',
    `${GITHUB_API}/repos/${repo.full_name}/git/ref/heads/${branch}`
  );
  const parentCommitSha = ref.data?.object?.sha;
  if (!ref.ok || !parentCommitSha)
    return c.json(
      { ok: false, error: 'Failed to get initial repository reference', errorType: 'api' } as const,
      502
    );
  const parentCommit = await githubApiRequest<{ tree?: { sha?: string } }>(
    token,
    'GET',
    `${GITHUB_API}/repos/${repo.full_name}/git/commits/${parentCommitSha}`
  );
  const baseTreeSha = parentCommit.data?.tree?.sha;
  if (!parentCommit.ok || !baseTreeSha)
    return c.json(
      { ok: false, error: 'Failed to resolve initial commit tree', errorType: 'api' } as const,
      502
    );

  const tree = await githubApiRequest<{ sha?: string }>(
    token,
    'POST',
    `${GITHUB_API}/repos/${repo.full_name}/git/trees`,
    {
      base_tree: baseTreeSha,
      tree: files.map((file) => ({
        path: file.path,
        mode: '100644',
        type: 'blob',
        content: file.content
      }))
    }
  );
  if (!tree.ok || !tree.data?.sha)
    return c.json(
      { ok: false, error: tree.error || 'Failed to create tree', errorType: 'api' } as const,
      502
    );
  const commit = await githubApiRequest<{ sha?: string }>(
    token,
    'POST',
    `${GITHUB_API}/repos/${repo.full_name}/git/commits`,
    {
      message: 'Export project from LOV-DEVIL AI Builder',
      tree: tree.data.sha,
      parents: [parentCommitSha]
    }
  );
  if (!commit.ok || !commit.data?.sha)
    return c.json(
      { ok: false, error: commit.error || 'Failed to create commit', errorType: 'api' } as const,
      502
    );
  const updated = await githubApiRequest<unknown>(
    token,
    'PATCH',
    `${GITHUB_API}/repos/${repo.full_name}/git/refs/heads/${branch}`,
    { sha: commit.data.sha, force: false }
  );
  if (!updated.ok)
    return c.json(
      {
        ok: false,
        error: updated.error || 'Failed to update branch reference',
        errorType: 'api'
      } as const,
      502
    );

  const verifyRef = await githubApiRequest<{ object?: { sha?: string } }>(
    token,
    'GET',
    `${GITHUB_API}/repos/${repo.full_name}/git/ref/heads/${branch}`
  );
  if (!verifyRef.ok || verifyRef.data?.object?.sha !== commit.data.sha)
    return c.json(
      { ok: false, error: 'Repository branch verification failed', errorType: 'api' } as const,
      502
    );
  const verifyTree = await githubApiRequest<{
    tree?: Array<{ path?: string; type?: string; sha?: string }>;
    truncated?: boolean;
  }>(token, 'GET', `${GITHUB_API}/repos/${repo.full_name}/git/trees/${tree.data.sha}?recursive=1`);
  if (!verifyTree.ok || verifyTree.data?.truncated)
    return c.json(
      { ok: false, error: 'Repository file verification failed', errorType: 'api' } as const,
      502
    );
  const blobs = new Map(
    (verifyTree.data?.tree || [])
      .filter((entry) => entry.type === 'blob')
      .map((entry) => [entry.path, entry.sha])
  );
  const mismatch = files.find((file) => blobs.get(file.path) !== gitBlobSha(file.content));
  if (mismatch)
    return c.json(
      {
        ok: false,
        error: `Repository file verification failed: ${mismatch.path}`,
        errorType: 'api'
      } as const,
      502
    );
  return c.json({
    ok: true,
    repoUrl: repo.html_url,
    repoFullName: repo.full_name,
    defaultBranch: branch,
    commitSha: commit.data.sha,
    filesUploaded: files.length
  } as const);
});

// ─── POST /api/github/provision ──────────────────────────────────────────────
// 1-Click GitHub Repository Provisioner: creates a new standalone repo,
// scaffolds project files, and makes an initial commit on `main`.
githubRouter.post('/api/github/provision', async (c) => {
  const config = getGitHubConfig();
  if (!config)
    return c.json({ ok: false, error: 'GitHub integration not configured', errorType: 'config' } as const, 503);

  const found = authenticatedSession(c);
  if (!found)
    return c.json({ ok: false, error: 'Not authenticated. Connect GitHub first.', errorType: 'auth' } as const, 401);

  if (!csrfMatches(c, found.session))
    return c.json({ ok: false, error: 'Invalid CSRF token', errorType: 'auth' } as const, 403);

  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ ok: false, error: 'Invalid JSON body', errorType: 'validation' } as const, 400);
  }

  const { provisionRepository, ProvisionRequest } = await import('../integrations/githubProvisioner.js');
  const parsed = ProvisionRequest.safeParse(body);
  if (!parsed.success)
    return c.json({ ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid input', errorType: 'validation' } as const, 400);

  const session = found.session as AuthenticatedSession;
  const outcome = await provisionRepository(
    parsed.data,
    { token: session.githubToken, username: session.githubUsername },
    { signal: AbortSignal.timeout(35_000) }
  );

  if (!outcome.ok) {
    const status = outcome.error === 'repo_exists' ? 409 : outcome.error === 'github_unauthorized' ? 401 : 502;
    return c.json({ ok: false, error: outcome.message ?? outcome.error, errorType: outcome.error } as const, status);
  }

  return c.json(outcome, 201);
});

// ─── POST /api/github/deploy-hook ────────────────────────────────────────────
// Triggers a Vercel Deploy Hook or Netlify Build Hook after provisioning.
githubRouter.post('/api/github/deploy-hook', async (c) => {
  const found = authenticatedSession(c);
  if (!found)
    return c.json({ ok: false, error: 'Not authenticated', errorType: 'auth' } as const, 401);

  if (!csrfMatches(c, found.session))
    return c.json({ ok: false, error: 'Invalid CSRF token', errorType: 'auth' } as const, 403);

  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ ok: false, error: 'Invalid JSON body', errorType: 'validation' } as const, 400);
  }

  const { triggerDeployHook, DeployHookRequest } = await import('../integrations/deployHook.js');
  const parsed = DeployHookRequest.safeParse(body);
  if (!parsed.success)
    return c.json({ ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid webhook URL', errorType: 'validation' } as const, 400);

  const outcome = await triggerDeployHook(parsed.data, { signal: AbortSignal.timeout(16_000) });
  if (!outcome.ok) {
    return c.json({ ok: false, error: outcome.message ?? outcome.error } as const, 502);
  }

  return c.json(outcome, 200);
});

githubRouter.on(['GET', 'POST'], ['/api/github/repos', '/api/github/import'], c => {
  if ((c.req.method === 'GET') !== c.req.path.endsWith('/repos')) return c.notFound();
  const config = getGitHubConfig();
  const found = authenticatedSession(c);
  if (!config || !found) return c.json({ error: 'github_not_connected' }, 401);
  if (c.req.method === 'POST' && !csrfMatches(c, found.session))
    return c.json({ error: 'github_import_forbidden' }, 403);
  const privateAllowed = effectiveScopes(found.session, config).includes('repo');
  return githubImportResponse(githubImporter(found.session.githubToken, privateAllowed, c.req.raw.signal), c.req.raw);
});

export { githubRouter };

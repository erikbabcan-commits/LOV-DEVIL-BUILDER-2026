import { describe, it, expect } from 'vitest';
import { Hono } from 'hono';
import { Pool } from 'pg';
import { randomUUID } from 'node:crypto';
import { dbFromPool, type DbLike } from '../../server/db/pool';
import { prepareAuthSchema } from '../../server/db/migrate';
import { accountExportRouter } from '../../server/auth/accountExport';
import type { RequestUser } from '../../server/auth/middleware';

/* Real-PostgreSQL regression tests for the account export: owner isolation,
   cursor pagination, section allow-list and the credential-free profile.
   Requires PROJECTS_PG_E2E=1 and a loopback PROJECTS_TEST_DATABASE_URL. */

const enabled = process.env.PROJECTS_PG_E2E === '1';
const SECRET_MARKER = 'PW-HASH-SHOULD-NOT-LEAK';
const USERS: Record<string, RequestUser> = {
  alice: { id: 'alice', email: 'alice@example.test', plan: 'pro' },
  bob: { id: 'bob', email: 'bob@example.test', plan: 'free' },
};

function appWith(db: DbLike, allow: (k: string) => boolean = () => true) {
  const app = new Hono();
  app.use('*', async (c, next) => {
    const who = USERS[c.req.header('x-user') ?? ''];
    if (who) c.set('authUser', who);
    await next();
  });
  app.route('/', accountExportRouter(db, allow));
  return app;
}
const get = (path: string, user?: string) => ({ headers: user ? { 'x-user': user } : {} });

describe.skipIf(!enabled)('account export on dedicated PostgreSQL', () => {
  const connect = async () => {
    const connectionString = process.env.PROJECTS_TEST_DATABASE_URL;
    if (!connectionString || !['127.0.0.1', 'localhost'].includes(new URL(connectionString).hostname))
      throw new Error('Use a dedicated loopback test database only');
    const schema = 'lov_export_' + randomUUID().replaceAll('-', '');
    const admin = new Pool({ connectionString, max: 1, connectionTimeoutMillis: 5000 });
    await admin.query('CREATE SCHEMA ' + schema);
    const pool = new Pool({ connectionString, options: '-c search_path=' + schema, max: 2, connectionTimeoutMillis: 5000, statement_timeout: 5000 });
    const db = dbFromPool(pool);
    await prepareAuthSchema(db);
    await db.query(`INSERT INTO users (id, email, password_hash, plan) VALUES
      ('alice','alice@example.test','${SECRET_MARKER}','pro'), ('bob','bob@example.test','bob-hash','free')`);
    for (const [owner, pid] of [['alice', 'p-1'], ['alice', 'p-2'], ['alice', 'p-3'], ['bob', 'p-b']]) {
      await db.query(`INSERT INTO builder_projects (owner_id, project_id, title, revision, workspace)
        VALUES ($1,$2,'T',1,'{"snapshots":[]}'::jsonb)`, [owner, pid]);
    }
    return { db, close: async () => { await pool.end(); try { await admin.query('DROP SCHEMA ' + schema + ' CASCADE'); } finally { await admin.end(); } } };
  };

  it('requires authentication', async () => {
    const { db, close } = await connect();
    try {
      expect((await appWith(db).request('/api/account/export/projects', get('/'))).status).toBe(401);
    } finally { await close(); }
  });

  it('returns only the caller\'s records', async () => {
    const { db, close } = await connect();
    try {
      const body = await (await appWith(db).request('/api/account/export/projects', get('/', 'alice'))).json();
      expect(body.accountId).toBe('alice');
      const ids = body.records.map((r: { project_id: string }) => r.project_id);
      expect(ids).not.toContain('p-b');
      expect(ids.every((id: string) => id.startsWith('p-'))).toBe(true);
    } finally { await close(); }
  });

  it('paginates with an opaque cursor and never repeats or drops records', async () => {
    const { db, close } = await connect();
    try {
      const app = appWith(db);
      const seen: string[] = [];
      let path = '/api/account/export/projects';
      for (let i = 0; i < 10; i += 1) {
        const body = await (await app.request(path, get('/', 'alice'))).json();
        seen.push(...body.records.map((r: { project_id: string }) => r.project_id));
        if (!body.nextCursor) break;
        path = `/api/account/export/projects/${body.nextCursor}`;
      }
      expect(seen).toEqual(['p-1', 'p-2', 'p-3']);
    } finally { await close(); }
  });

  it('a malformed cursor is rejected with 400', async () => {
    const { db, close } = await connect();
    try {
      const res = await appWith(db).request('/api/account/export/projects/%%%bad', get('/', 'alice'));
      expect(res.status).toBe(400);
      expect(await res.json()).toEqual({ error: 'invalid_export_cursor' });
    } finally { await close(); }
  });

  it('a cursor is rejected for sections that do not paginate by it', async () => {
    const { db, close } = await connect();
    try {
      const cursor = Buffer.from('x').toString('base64url');
      expect((await appWith(db).request(`/api/account/export/profile/${cursor}`, get('/', 'alice'))).status).toBe(400);
    } finally { await close(); }
  });

  it('unknown sections return 404 and query strings are rejected', async () => {
    const { db, close } = await connect();
    try {
      const app = appWith(db);
      expect((await app.request('/api/account/export/secrets', get('/', 'alice'))).status).toBe(404);
      expect((await app.request('/api/account/export/projects?all=1', get('/', 'alice'))).status).toBe(400);
    } finally { await close(); }
  });

  it('rate limiting returns 429 with Retry-After', async () => {
    const { db, close } = await connect();
    try {
      const res = await appWith(db, () => false).request('/api/account/export/projects', get('/', 'alice'));
      expect(res.status).toBe(429);
      expect(res.headers.get('retry-after')).toBe('60');
    } finally { await close(); }
  });

  it('responses are no-store, nosniff and JSON', async () => {
    const { db, close } = await connect();
    try {
      const res = await appWith(db).request('/api/account/export/projects', get('/', 'alice'));
      expect(res.headers.get('cache-control')).toBe('no-store');
      expect(res.headers.get('x-content-type-options')).toBe('nosniff');
      expect(res.headers.get('content-type')).toMatch(/application\/json/);
    } finally { await close(); }
  });

  it('profile contains account facts but never the password hash', async () => {
    const { db, close } = await connect();
    try {
      const res = await appWith(db).request('/api/account/export/profile', get('/', 'alice'));
      expect(res.status).toBe(200);
      const raw = await res.text();
      expect(raw).not.toContain(SECRET_MARKER);
      expect(raw).not.toContain('password_hash');
      const body = JSON.parse(raw);
      expect(body.records[0]).toMatchObject({ id: 'alice', email: 'alice@example.test', plan: 'pro' });
    } finally { await close(); }
  });

  it('closure section exposes the owner\'s request only', async () => {
    const { db, close } = await connect();
    try {
      await db.query(`INSERT INTO account_closure_requests (user_id, request_id, eligible_at)
        VALUES ('alice','11111111-1111-4111-8111-111111111111', now() + interval '720 hours')`);
      const app = appWith(db);
      const own = await (await app.request('/api/account/export/closure', get('/', 'alice'))).json();
      expect(own.records).toHaveLength(1);
      expect(own.records[0].request_id).toBe('11111111-1111-4111-8111-111111111111');
      const other = await (await app.request('/api/account/export/closure', get('/', 'bob'))).json();
      expect(other.records).toHaveLength(0);
    } finally { await close(); }
  });
});

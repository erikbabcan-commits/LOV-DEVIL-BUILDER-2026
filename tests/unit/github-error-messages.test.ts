import { afterEach, describe, expect, it, vi } from 'vitest';
import { githubErrorMessage, GITHUB_DEFAULT_MESSAGE } from '../../src/services/githubErrorMessages';
import { exportToGitHub } from '../../src/services/export/githubExport';
import { GitHubConnectError, bridgeExportCancel } from '../../src/services/githubConnect';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('githubErrorMessage', () => {
  it('known code → slovenská správa', () => {
    expect(githubErrorMessage('repository_exists')).toBe('Repozitár s týmto názvom už existuje na tvojom GitHube.');
  });

  it('neznámy, prázdny alebo chýbajúci kód → fallback', () => {
    expect(githubErrorMessage('something_new', 'fallback')).toBe('fallback');
    expect(githubErrorMessage(undefined)).toBe(GITHUB_DEFAULT_MESSAGE);
    expect(githubErrorMessage('')).toBe(GITHUB_DEFAULT_MESSAGE);
  });

  it('prototype kľúče nevrátia vlastnosti objektu', () => {
    expect(githubErrorMessage('constructor')).toBe(GITHUB_DEFAULT_MESSAGE);
    expect(githubErrorMessage('__proto__')).toBe(GITHUB_DEFAULT_MESSAGE);
  });
});

describe('exportToGitHub error mapping', () => {
  const request = {
    repoName: 'valid-repo',
    description: '',
    isPrivate: true,
    files: [{ path: 'README.md', content: '# x' }],
  };

  function stubExport(exportResponse: Response) {
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/api/github/auth')) return Response.json({ authenticated: true, configured: true, csrfToken: 't' });
      return exportResponse;
    }));
  }

  it('známy serverový kód sa zobrazí ako slovenská správa', async () => {
    stubExport(Response.json({ error: 'repository_exists' }, { status: 409 }));
    const result = await exportToGitHub(request, true);
    expect(result.ok).toBe(false);
    expect(result.error).toBe('Repozitár s týmto názvom už existuje na tvojom GitHube.');
  });

  it('neznámy text od servera zostane nezmenený', async () => {
    stubExport(Response.json({ error: 'Custom server text' }, { status: 500 }));
    const result = await exportToGitHub(request, true);
    expect(result.error).toBe('Custom server text');
  });
});

describe('bridge error mapping', () => {
  it('bridgeRequest mapuje kód na slovenskú správu cez GitHubConnectError', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ error: 'export_expired' }, { status: 410 })));
    const error = await bridgeExportCancel({ requestId: 'x' }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(GitHubConnectError);
    expect((error as GitHubConnectError).code).toBe('export_expired');
    expect((error as GitHubConnectError).message).toBe('Kontrola exportu vypršala. Začni nový export.');
  });
});

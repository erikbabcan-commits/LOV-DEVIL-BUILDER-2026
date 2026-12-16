import { describe, expect, it } from 'vitest';
import { RepoListError, repoErrorMessage } from '../../src/components/ConnectionPanel';

describe('ConnectionPanel repo list errors', () => {
  it('gives each failure class its own message', () => {
    const msgs = [401, 403, 429, 503, 500].map(s => repoErrorMessage(new RepoListError(s)));
    msgs.push(repoErrorMessage(new TypeError('Failed to fetch')));
    expect(new Set(msgs).size).toBe(msgs.length);
    expect(msgs[0]).toMatch(/vypršalo/);
    expect(msgs[1]).toMatch(/odmietol/);
    expect(msgs[3]).toMatch(/nie je na serveri nastavená/);
    expect(msgs[4]).toContain('HTTP 500');
    expect(msgs[5]).toMatch(/nie je dostupný/);
  });
});

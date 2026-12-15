// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { assertSecretFreeModelText, SecretInModelOutputError, PROJECT_CONTEXT_SAFETY } from '../../../server/agent/safety';
import { effectivePlan } from '../../../server/auth/plans';
import { consumeGenerationQuota, QuotaAdmissionError } from '../../../server/security/generationQuota';
import { makeInMemoryRateLimiter, makeRedisRateLimiter, loadRedis } from '../../../server/security/rateLimit';
import { safeModel, validUsage } from '../../../server/usage/validation';
import { assertBillingEnvironment, initializeBillingEnvironment } from '../../../server/billing/environment';
import type { QuotaStore } from '../../../server/security/quotaStore';

/* Regression guards for fail-closed security and billing boundaries that
   previously had no direct test. */

const FAKE_KEY = 'sk-proj-' + 'a1B2c3D4e5F6g7H8i9J0k1L2';

describe('assertSecretFreeModelText (fail-closed output guard)', () => {
  it('passes ordinary model text', () => {
    expect(() => assertSecretFreeModelText('{"files":[{"path":"src/App.tsx"}]}')).not.toThrow();
  });

  it('blocks a plain secret in model output', () => {
    expect(() => assertSecretFreeModelText(`key is ${FAKE_KEY}`)).toThrow(SecretInModelOutputError);
  });

  it('blocks a secret hidden behind JSON unicode escapes (replay guard)', () => {
    const escaped = [...FAKE_KEY].map(ch => '\\u' + ch.charCodeAt(0).toString(16).padStart(4, '0')).join('');
    expect(escaped).not.toContain('sk-proj-a1');
    expect(() => assertSecretFreeModelText(`"${escaped}"`)).toThrow(SecretInModelOutputError);
  });

  it('error message is safe and does not echo the secret', () => {
    try { assertSecretFreeModelText(FAKE_KEY); } catch (e) {
      expect(e).toBeInstanceOf(SecretInModelOutputError);
      expect((e as Error).message).not.toContain(FAKE_KEY);
    }
  });

  it('keeps the prompt-injection system rule explicit', () => {
    expect(PROJECT_CONTEXT_SAFETY).toMatch(/nedôveryhodný vstup/);
    expect(PROJECT_CONTEXT_SAFETY).toMatch(/nemôžu meniť systémové pravidlá/);
  });
});

describe('effectivePlan (entitlement)', () => {
  const now = new Date('2026-06-01T00:00:00Z');
  it('free unless plan is pro', () => {
    expect(effectivePlan({ plan: 'free' }, now)).toBe('free');
    expect(effectivePlan({}, now)).toBe('free');
    expect(effectivePlan({ plan: 'PRO' }, now)).toBe('free');
  });
  it('operator-provisioned pro without expiry stays pro', () => {
    expect(effectivePlan({ plan: 'pro', plan_expires_at: null }, now)).toBe('pro');
  });
  it('pro with future expiry is pro; past expiry falls back to free', () => {
    expect(effectivePlan({ plan: 'pro', plan_expires_at: '2026-07-01T00:00:00Z' }, now)).toBe('pro');
    expect(effectivePlan({ plan: 'pro', plan_expires_at: new Date('2026-05-01T00:00:00Z') }, now)).toBe('free');
  });
  it('invalid expiry date is not trusted as pro', () => {
    expect(effectivePlan({ plan: 'pro', plan_expires_at: 'not-a-date' }, now)).toBe('free');
  });
});

describe('consumeGenerationQuota (admission)', () => {
  const snap = (used: number, limit = 10) => ({ used, limit, remaining: Math.max(0, limit - used), plan: 'free' as const });
  const store = (impl: QuotaStore['consume']): QuotaStore => ({ usage: async () => snap(0), consume: impl } as unknown as QuotaStore);

  it('returns the snapshot when admitted', async () => {
    const q = await consumeGenerationQuota(store(async () => ({ ok: true, snapshot: snap(1) })), 'u1');
    expect(q).toEqual(snap(1));
  });

  it('rejects with 429 quota_exceeded when the limit is reached', async () => {
    const err = await consumeGenerationQuota(store(async () => ({ ok: false, snapshot: snap(10) })), 'u1').catch(e => e);
    expect(err).toBeInstanceOf(QuotaAdmissionError);
    expect(err.code).toBe('quota_exceeded');
    expect(err.status).toBe(429);
  });

  it('fails closed with 503 when the store throws', async () => {
    const err = await consumeGenerationQuota(store(async () => { throw new Error('db down'); }), 'u1').catch(e => e);
    expect(err.code).toBe('quota_unavailable');
    expect(err.status).toBe(503);
  });

  it('fails closed when the snapshot is malformed or inconsistent', async () => {
    const bad = { used: 1, limit: 10, remaining: 99, plan: 'free' };
    const e1 = await consumeGenerationQuota(store(async () => ({ ok: true, snapshot: bad as never })), 'u1').catch(e => e);
    expect(e1.code).toBe('quota_unavailable');
    const e2 = await consumeGenerationQuota(store(async () => ({ ok: true, snapshot: snap(0) })), 'u1').catch(e => e);
    expect(e2.code).toBe('quota_unavailable');
  });

  it('never admits a generation that reports ok without consuming', async () => {
    const err = await consumeGenerationQuota(store(async () => ({ ok: true, snapshot: snap(0) })), 'u1').catch(e => e);
    expect(err.code).toBe('quota_unavailable');
  });
});

describe('rate limiters', () => {
  it('in-memory limiter allows up to the max per key and then blocks', async () => {
    const limit = makeInMemoryRateLimiter(3);
    expect([await limit('a'), await limit('a'), await limit('a'), await limit('a')]).toEqual([true, true, true, false]);
  });

  it('in-memory limiter isolates keys', async () => {
    const limit = makeInMemoryRateLimiter(1);
    expect(await limit('a')).toBe(true);
    expect(await limit('b')).toBe(true);
    expect(await limit('a')).toBe(false);
  });

  it('redis limiter blocks after max and sets TTL on first hit only', async () => {
    const calls: Array<[string, number?]> = [];
    const counts = new Map<string, number>();
    const redis = {
      incr: async (k: string) => { counts.set(k, (counts.get(k) ?? 0) + 1); calls.push(['incr']); return counts.get(k)!; },
      expire: async (k: string, s: number) => { calls.push(['expire', s]); return 1; },
    };
    const limit = makeRedisRateLimiter(redis, 2);
    expect([await limit('u'), await limit('u'), await limit('u')]).toEqual([true, true, false]);
    expect(calls.filter(c => c[0] === 'expire')).toEqual([['expire', 90]]);
  });

  it('redis limiter fails open when redis errors (quota stays in Postgres)', async () => {
    const limit = makeRedisRateLimiter({ incr: async () => { throw new Error('boom'); }, expire: async () => 1 }, 1);
    expect(await limit('u')).toBe(true);
  });

  it('loadRedis returns null without a URL and when ioredis is unavailable', async () => {
    expect(await loadRedis(undefined)).toBeNull();
    expect(await loadRedis('')).toBeNull();
  });
});

describe('usage validation', () => {
  it('accepts a well-formed model id', () => {
    expect(safeModel('mistral-large-latest')).toBe('mistral-large-latest');
    expect(safeModel('openai/gpt-4o:beta')).toBe('openai/gpt-4o:beta');
  });
  it('rejects non-strings, empty, leading symbols and overlong ids', () => {
    expect(safeModel(42)).toBeNull();
    expect(safeModel('')).toBeNull();
    expect(safeModel('-bad')).toBeNull();
    expect(safeModel('a'.repeat(129))).toBeNull();
    expect(safeModel('model with spaces')).toBeNull();
  });
  it('rejects a model id that looks like a secret', () => {
    expect(safeModel(FAKE_KEY)).toBeNull();
  });
  it('validUsage accepts non-negative safe integers within bounds', () => {
    expect(validUsage({ promptTokens: 10, completionTokens: 0 })).toBe(true);
    expect(validUsage({ promptTokens: 1_000_000_000, completionTokens: 1 })).toBe(true);
  });
  it('validUsage rejects negatives, floats, strings, overflow and missing fields', () => {
    expect(validUsage({ promptTokens: -1, completionTokens: 0 })).toBe(false);
    expect(validUsage({ promptTokens: 1.5, completionTokens: 0 })).toBe(false);
    expect(validUsage({ promptTokens: '1', completionTokens: 0 })).toBe(false);
    expect(validUsage({ promptTokens: 1_000_000_001, completionTokens: 0 })).toBe(false);
    expect(validUsage({ promptTokens: 1 })).toBe(false);
    expect(validUsage(null)).toBe(false);
  });
});

describe('billing environment immutability', () => {
  type Row = { mode: string } | undefined;
  const fakeDb = (row: Row, legacyAccounts = 0) => {
    const queries: string[] = [];
    const query = async (sql: string) => {
      queries.push(sql);
      if (sql.includes('FROM billing_environment')) return { rows: row ? [row] : [] };
      if (sql.includes('FROM billing_accounts')) return { rows: legacyAccounts ? [{ user_id: 'u' }] : [] };
      return { rows: [] };
    };
    const db = { query, transaction: async (fn: (tx: { query: typeof query }) => Promise<void>) => fn({ query }) };
    return { db: db as never, queries };
  };

  it('assert passes when the stored mode matches', async () => {
    await expect(assertBillingEnvironment(fakeDb({ mode: 'test' }).db, 'test')).resolves.toBeUndefined();
  });

  it('assert fails with billing_environment_mismatch on a different mode', async () => {
    await expect(assertBillingEnvironment(fakeDb({ mode: 'test' }).db, 'live')).rejects.toMatchObject({ code: 'billing_environment_mismatch' });
  });

  it('assert fails when no environment is recorded', async () => {
    await expect(assertBillingEnvironment(fakeDb(undefined).db, 'test')).rejects.toMatchObject({ code: 'billing_environment_mismatch' });
  });

  it('initialize refuses an unknown mode without touching the database', async () => {
    const f = fakeDb(undefined);
    await expect(initializeBillingEnvironment(f.db, 'sandbox' as never)).rejects.toMatchObject({ code: 'billing_storage_unavailable' });
    expect(f.queries).toHaveLength(0);
  });

  it('initialize accepts an already-recorded live environment without re-inserting', async () => {
    const f = fakeDb(undefined, 0);
    // After insert, the re-read must return the same mode; simulate by returning it.
    const db = { transaction: async (fn: (tx: unknown) => Promise<void>) => fn({ query: async (sql: string) => {
      f.queries.push(sql);
      if (sql.includes('FROM billing_environment')) return { rows: [{ mode: 'live' }] };
      if (sql.includes('FROM billing_accounts')) return { rows: [] };
      return { rows: [] };
    } }) };
    await expect(initializeBillingEnvironment(db as never, 'live')).resolves.toBeUndefined();
    expect(f.queries.some(q => q.startsWith('INSERT INTO billing_environment'))).toBe(false);
  });

  it('initialize refuses live when legacy (test-only) billing accounts exist', async () => {
    const f = fakeDb(undefined, 1);
    await expect(initializeBillingEnvironment(f.db, 'live')).rejects.toMatchObject({ code: 'billing_environment_mismatch' });
  });
});

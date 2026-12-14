// @vitest-environment node
import { describe, it, expect, beforeEach } from 'vitest';
import { Hono } from 'hono';
import { newDb, DataType } from 'pg-mem';
import { dbFromPool, type DbLike } from '../../../server/db/pool';
import { applyMigrations } from '../../../server/db/migrate';
import { accountClosureRouter } from '../../../server/auth/accountClosure';
import { privateBlueprintRouter } from '../../../server/projects/privateBlueprints';
import type { RequestUser } from '../../../server/auth/middleware';

/* Regression tests for owner-scoped routes that had no HTTP-level coverage:
   account closure request/cancel and private blueprint access control.
   Users are injected via a header so each test acts as a chosen owner. */

const ALICE: RequestUser = { id: 'alice', email: 'alice@example.test', plan: 'pro' };
const BOB: RequestUser = { id: 'bob', email: 'bob@example.test', plan: 'free' };
const USERS: Record<string, RequestUser> = { alice: ALICE, bob: BOB };
const REQ1 = '11111111-1111-4111-8111-111111111111';
const REQ2 = '22222222-2222-4222-8222-222222222222';
const BP1 = '33333333-3333-4333-8333-333333333333';

function appWith(router: Hono, db: DbLike) {
  const app = new Hono();
  app.use('*', async (c, next) => {
    const who = USERS[c.req.header('x-user') ?? ''];
    if (who) (c as unknown as { set: (k: string, v: RequestUser) => void }).set('authUser', who);
    await next();
  });
  app.route('/', router);
  return app;
}

const json = (body: unknown, user?: string, type = 'application/json'): RequestInit => ({
  method: 'POST',
  headers: { 'Content-Type': type, ...(user ? { 'x-user': user } : {}) },
  body: typeof body === 'string' ? body : JSON.stringify(body),
});
const get = (_path?: string, user?: string): RequestInit => ({ headers: user ? { 'x-user': user } : {} });

async function setup() {
  const mem = newDb();
  // pg-mem lacks these Postgres built-ins used by the cancel path; the
  // production SQL is unchanged and runs on real Postgres.
  mem.public.registerFunction({ name: 'clock_timestamp', returns: DataType.timestamptz, implementation: () => new Date() });
  mem.public.registerFunction({ name: 'greatest', args: [DataType.timestamptz, DataType.timestamptz], returns: DataType.timestamptz,
    implementation: (a: Date, b: Date) => (a.getTime() >= b.getTime() ? a : b) });
  const pg = mem.adapters.createPg();
  const db = dbFromPool(new pg.Pool());
  await applyMigrations(db);
  await db.query(`INSERT INTO users (id, email, password_hash, plan) VALUES
    ('alice','alice@example.test','x','pro'), ('bob','bob@example.test','x','free')`);
  return db;
}

describe('account closure routes', () => {
  let db: DbLike;
  let app: Hono;
  beforeEach(async () => {
    db = await setup();
    app = appWith(accountClosureRouter(db, () => true), db);
  });

  it('rejects unauthenticated access with 401', async () => {
    const res = await app.request('/api/account/closure', get('/'));
    expect(res.status).toBe(401);
  });

  it('reports no pending request for a fresh owner', async () => {
    const res = await app.request('/api/account/closure', get(undefined, 'alice'));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ accountId: 'alice', state: 'none' });
  });

  it('creates a pending request with a 30-day grace period', async () => {
    const res = await app.request('/api/account/closure', json({ requestId: REQ1, confirmed: true }, 'alice'));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toMatchObject({ accountId: 'alice', state: 'pending', requestId: REQ1 });
    const row = (await db.query(`SELECT requested_at, eligible_at FROM account_closure_requests WHERE user_id='alice'`)).rows[0];
    const days = (new Date(row.eligible_at).getTime() - new Date(row.requested_at).getTime()) / 86_400_000;
    expect(days).toBeCloseTo(30, 3);
  });

  it('a retried or second request does not create or extend a second record', async () => {
    await app.request('/api/account/closure', json({ requestId: REQ1, confirmed: true }, 'alice'));
    const again = await app.request('/api/account/closure', json({ requestId: REQ2, confirmed: true }, 'alice'));
    expect((await again.json()).requestId).toBe(REQ1);
    const count = (await db.query(`SELECT COUNT(*) AS n FROM account_closure_requests WHERE user_id='alice'`)).rows[0];
    expect(Number(count.n)).toBe(1);
  });

  it('requires explicit confirmation (literal true)', async () => {
    const res = await app.request('/api/account/closure', json({ requestId: REQ1, confirmed: false }, 'alice'));
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: 'invalid_closure_confirmation' });
  });

  it('rejects extra fields and non-JSON content types', async () => {
    const extra = await app.request('/api/account/closure', json({ requestId: REQ1, confirmed: true, owner: 'bob' }, 'alice'));
    expect(extra.status).toBe(400);
    const form = await app.request('/api/account/closure', json('requestId=x', 'alice', 'text/plain'));
    expect(form.status).toBe(415);
  });

  it('rejects oversized bodies', async () => {
    const big = JSON.stringify({ requestId: REQ1, confirmed: true, pad: 'x'.repeat(1000) });
    const res = await app.request('/api/account/closure', json(big, 'alice'));
    expect(res.status).toBe(413);
  });

  it('cancelling ends the pending request and allows a new one afterwards', async () => {
    await app.request('/api/account/closure', json({ requestId: REQ1, confirmed: true }, 'alice'));
    const cancel = await app.request('/api/account/closure/cancel', json({ requestId: REQ1 }, 'alice'));
    expect(await cancel.json()).toEqual({ accountId: 'alice', state: 'none' });
    const fresh = await app.request('/api/account/closure', json({ requestId: REQ2, confirmed: true }, 'alice'));
    expect((await fresh.json()).requestId).toBe(REQ2);
  });

  it('another owner cannot cancel or see alice\'s request', async () => {
    await app.request('/api/account/closure', json({ requestId: REQ1, confirmed: true }, 'alice'));
    const bobCancel = await app.request('/api/account/closure/cancel', json({ requestId: REQ1 }, 'bob'));
    expect(await bobCancel.json()).toEqual({ accountId: 'bob', state: 'none' });
    const aliceStatus = await app.request('/api/account/closure', get(undefined, 'alice'));
    expect((await aliceStatus.json()).state).toBe('pending');
  });

  it('sets no-store caching headers on closure responses', async () => {
    const res = await app.request('/api/account/closure', get(undefined, 'alice'));
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
  });
});

describe('private blueprint routes', () => {
  let db: DbLike;
  let app: Hono;
  beforeEach(async () => {
    db = await setup();
    await db.query(`INSERT INTO private_blueprints (owner_id, id, title, source_project_id, source_snapshot_id, files, file_count)
      VALUES ('alice', $1, 'Alice kit', 'p1', 's1', '[{"name":"src/main.tsx","content":"x"}]'::jsonb, 1)`, [BP1]);
    app = appWith(privateBlueprintRouter(db, () => true), db);
  });

  it('requires authentication', async () => {
    const res = await app.request('/api/private-blueprints', get());
    expect(res.status).toBe(401);
  });

  it('lists only the caller\'s blueprints and reports whether they can use them', async () => {
    const alice = await (await app.request('/api/private-blueprints', get(undefined, 'alice'))).json();
    expect(alice.canUse).toBe(true);
    expect(alice.templates.map((t: { id: string }) => t.id)).toEqual([BP1]);
    const bob = await (await app.request('/api/private-blueprints', get(undefined, 'bob'))).json();
    expect(bob).toEqual({ canUse: false, templates: [] });
  });

  it('gives the owner the full blueprint on detail', async () => {
    const res = await app.request(`/api/private-blueprints/${BP1}`, get(undefined, 'alice'));
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ id: BP1, title: 'Alice kit', files: [{ name: 'src/main.tsx' }] });
  });

  it('free users are gated before ownership is checked (403, not a data leak)', async () => {
    const res = await app.request(`/api/private-blueprints/${BP1}`, get(undefined, 'bob'));
    expect(res.status).toBe(403);
  });

  it('a pro user who does not own the blueprint gets 404', async () => {
    USERS.carol = { id: 'carol', email: 'carol@example.test', plan: 'pro' };
    await db.query(`INSERT INTO users (id, email, password_hash, plan) VALUES ('carol','carol@example.test','x','pro')`);
    const res = await app.request(`/api/private-blueprints/${BP1}`, get(undefined, 'carol'));
    expect(res.status).toBe(404);
  });

  it('rejects malformed ids with 404 without querying', async () => {
    const res = await app.request('/api/private-blueprints/not-a-uuid', get(undefined, 'alice'));
    expect(res.status).toBe(404);
  });

  it('creating a blueprint is refused for free users before touching project data', async () => {
    const res = await app.request('/api/private-blueprints', json({ projectId: 'p1', snapshotId: 's1', expectedRevision: 1 }, 'bob'));
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: 'private_blueprint_pro_required' });
  });

  it('rejects invalid creation bodies with 400', async () => {
    const res = await app.request('/api/private-blueprints', json({ projectId: '../x' }, 'alice'));
    expect(res.status).toBe(400);
  });

  it('delete removes only the caller\'s blueprint', async () => {
    const bobDelete = await app.request(`/api/private-blueprints/${BP1}/delete`, json({}, 'bob'));
    expect(bobDelete.status).toBe(200);
    const stillThere = (await db.query(`SELECT COUNT(*) AS n FROM private_blueprints WHERE id=$1`, [BP1])).rows[0];
    expect(Number(stillThere.n)).toBe(1);
    const aliceDelete = await app.request(`/api/private-blueprints/${BP1}/delete`, json({}, 'alice'));
    expect(aliceDelete.status).toBe(200);
    const gone = (await db.query(`SELECT COUNT(*) AS n FROM private_blueprints WHERE id=$1`, [BP1])).rows[0];
    expect(Number(gone.n)).toBe(0);
  });

  it('delete rejects a non-empty body', async () => {
    const res = await app.request(`/api/private-blueprints/${BP1}/delete`, json({ force: true }, 'alice'));
    expect(res.status).toBe(400);
  });

  it('rejects query strings on private blueprint routes', async () => {
    const res = await app.request('/api/private-blueprints?x=1', get(undefined, 'alice'));
    expect(res.status).toBe(400);
  });
});

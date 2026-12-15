// @vitest-environment node
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { productionRuntimeViolations } from '../../server/production';

const root = resolve(__dirname, '../..');
const read = (rel: string) => readFileSync(resolve(root, rel), 'utf8');
const envExample = read('deploy/.env.example');
const compose = read('deploy/compose.yaml');

/** KEY=value lines that are active (not commented out). */
function activeEnv(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of text.split('\n')) {
    const m = /^([A-Z][A-Z0-9_]*)=(.*)$/.exec(line);
    if (m) out[m[1]] = m[2];
  }
  return out;
}

/** Variable names production.ts reports, derived from its own violations (no hand-kept list). */
function requiredNames(): string[] {
  const probes = [
    { NODE_ENV: 'production' },
    { NODE_ENV: 'production', GITHUB_CLIENT_ID: 'x' }, // conditional GITHUB_CALLBACK_URL
  ];
  const names = new Set<string>();
  for (const env of probes)
    for (const v of productionRuntimeViolations(env))
      for (const n of v.split(':')[0].split('/')) if (/^[A-Z][A-Z0-9_]+$/.test(n)) names.add(n);
  // Reported as the human label 'AI provider key' — the concrete variable is MISTRAL_API_KEY.
  names.add('MISTRAL_API_KEY');
  return [...names].sort();
}

describe('deploy/ config drift vs server/production.ts', () => {
  const names = requiredNames();

  it('derives a non-trivial set of required variables', () => {
    for (const n of ['AUTH_ENABLED', 'DATABASE_URL', 'JWT_SECRET', 'DATABASE_SCHEMA_SHA256', 'BIND', 'PORT',
      'GITHUB_SESSION_SECRET', 'SANDBOX_RUNNER_URL', 'SANDBOX_RUNNER_TOKEN', 'GITHUB_ALLOWED_ORIGINS', 'LOV_APP_URL'])
      expect(names).toContain(n);
  });

  it.each(names)('%s is documented in deploy/.env.example or set by compose.yaml', (name) => {
    const inExample = new RegExp(`^#?\\s*${name}=`, 'm').test(envExample);
    const inCompose = new RegExp(`^\\s*${name}:`, 'm').test(compose);
    expect(inExample || inCompose, `${name} missing from deploy/.env.example`).toBe(true);
  });

  it('NODE_ENV=production is active in the template (checks actually run)', () => {
    expect(activeEnv(envExample).NODE_ENV).toBe('production');
  });

  it('template plus generated secrets satisfies production.ts (no remaining violations)', () => {
    const env: Record<string, string> = { ...activeEnv(envExample) };
    const hex = (n: number) => 'a1'.repeat(n / 2);
    env.JWT_SECRET ||= hex(64);
    env.DATABASE_SCHEMA_SHA256 ||= hex(64);
    env.GITHUB_SESSION_SECRET ||= hex(64);
    env.SANDBOX_RUNNER_TOKEN ||= hex(64);
    env.MISTRAL_API_KEY ||= 'placeholder-key';
    expect(productionRuntimeViolations(env)).toEqual([]);
  });

  it('template ships no real-looking secrets', () => {
    for (const k of ['JWT_SECRET', 'GITHUB_SESSION_SECRET', 'DATABASE_SCHEMA_SHA256', 'SANDBOX_RUNNER_TOKEN', 'MISTRAL_API_KEY', 'STRIPE_SECRET_KEY'])
      expect(activeEnv(envExample)[k] ?? '').toBe('');
  });

  it('files referenced by compose bind mounts and Dockerfile.web exist', () => {
    for (const m of compose.matchAll(/^\s*-\s*(\.\/[^\s:]+):/gm)) expect(existsSync(resolve(root, 'deploy', m[1])), m[1]).toBe(true);
    for (const m of read('deploy/Dockerfile.web').matchAll(/^COPY\s+(deploy\/\S+)\s/gm)) expect(existsSync(resolve(root, m[1])), m[1]).toBe(true);
  });

  it('Caddyfiles use valid # comments only', () => {
    for (const f of ['deploy/Caddyfile', 'deploy/Caddyfile.managed'])
      expect(read(f)).not.toMatch(/^\s*\/\*/m);
  });

  it('no config claims NODE_ENV must not be production', () => {
    for (const f of ['deploy/compose.yaml', 'deploy/Dockerfile'])
      expect(read(f)).not.toMatch(/NODE_ENV[^\n]*(nesmie|NESMIE)|(nesmie|NESMIE)[^\n]*NODE_ENV/);
  });
});

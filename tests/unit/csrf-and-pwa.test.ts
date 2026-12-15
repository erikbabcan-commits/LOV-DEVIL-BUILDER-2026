// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { getCsrfToken, apiHeaders } from '../../src/lib/csrf';
import { registerServiceWorker } from '../../src/pwa/registerServiceWorker';

const ROOT = join(__dirname, '..', '..');
const readJson = (p: string) => JSON.parse(readFileSync(join(ROOT, p), 'utf8'));

function setCookie(value: string) {
  Object.defineProperty(document, 'cookie', { configurable: true, get: () => value });
}

describe('CSRF helper', () => {
  afterEach(() => { delete (document as unknown as Record<string, unknown>).cookie; });

  it('reads the lov_csrf cookie among other cookies', () => {
    setCookie('theme=dark; lov_csrf=tok123; other=1');
    expect(getCsrfToken()).toBe('tok123');
  });
  it('decodes URI-encoded token values', () => {
    setCookie('lov_csrf=a%2Fb%3Dc');
    expect(getCsrfToken()).toBe('a/b=c');
  });
  it('returns empty when the cookie is absent or malformed', () => {
    setCookie('theme=dark; lov_csrfx=1; broken');
    expect(getCsrfToken()).toBe('');
  });
  it('apiHeaders adds JSON content type and the CSRF header only when a token exists', () => {
    setCookie('lov_csrf=abc');
    expect(apiHeaders()).toEqual({ 'Content-Type': 'application/json', 'X-CSRF-Token': 'abc' });
    setCookie('');
    expect(apiHeaders({ 'X-Extra': '1' })).toEqual({ 'Content-Type': 'application/json', 'X-Extra': '1' });
  });
});

describe('PWA manifest and install assets', () => {
  const manifest = readJson('public/manifest.webmanifest');

  it('declares standalone display, matching root scope and start URL', () => {
    expect(manifest.display).toBe('standalone');
    expect(manifest.start_url).toBe('/');
    expect(manifest.scope).toBe('/');
    expect(manifest.id).toBe('/');
    expect(manifest.lang).toBe('sk');
  });

  it('has a non-empty name, short name and theme/background colors', () => {
    expect(manifest.name.length).toBeGreaterThan(0);
    expect(manifest.short_name.length).toBeGreaterThan(0);
    expect(manifest.theme_color).toMatch(/^#[0-9a-f]{6}$/i);
    expect(manifest.background_color).toMatch(/^#[0-9a-f]{6}$/i);
  });

  it('includes 192 and 512 any-purpose PNG icons and a separate 512 maskable icon', () => {
    const png = manifest.icons.filter((i: { type: string }) => i.type === 'image/png');
    expect(png.some((i: { sizes: string; purpose: string }) => i.sizes === '192x192' && i.purpose === 'any')).toBe(true);
    expect(png.some((i: { sizes: string; purpose: string }) => i.sizes === '512x512' && i.purpose === 'any')).toBe(true);
    expect(png.some((i: { sizes: string; purpose: string }) => i.sizes === '512x512' && i.purpose === 'maskable')).toBe(true);
  });

  it('every icon listed in the manifest exists in public/ with the declared size', () => {
    for (const icon of manifest.icons as Array<{ src: string; sizes: string; type: string }>) {
      const file = join(ROOT, 'public', icon.src);
      expect(existsSync(file), icon.src).toBe(true);
      if (icon.type !== 'image/png') continue;
      const buf = readFileSync(file);
      expect(buf.subarray(1, 4).toString('ascii'), icon.src).toBe('PNG');
      const width = buf.readUInt32BE(16);
      const height = buf.readUInt32BE(20);
      expect(`${width}x${height}`, icon.src).toBe(icon.sizes);
    }
  });

  it('apple-touch-icon is opaque and linked from index.html', () => {
    const buf = readFileSync(join(ROOT, 'public/icons/apple-touch-icon.png'));
    expect(buf.readUInt32BE(16)).toBe(180);
    const html = readFileSync(join(ROOT, 'index.html'), 'utf8');
    expect(html).toContain('rel="apple-touch-icon" href="/icons/apple-touch-icon.png"');
    expect(html).toContain('rel="manifest" href="/manifest.webmanifest"');
  });

  it('assetlinks is an array of android_app delegations with a fingerprint slot', () => {
    const links = readJson('public/.well-known/assetlinks.json');
    expect(Array.isArray(links)).toBe(true);
    expect(links[0].target.namespace).toBe('android_app');
    expect(links[0].relation).toContain('delegate_permission/common.handle_all_urls');
    expect(Array.isArray(links[0].target.sha256_cert_fingerprints)).toBe(true);
  });

  it('service worker bypasses API and published-site paths and only handles GET', () => {
    const sw = readFileSync(join(ROOT, 'public/sw.js'), 'utf8');
    expect(sw).toMatch(/startsWith\('\/api\/'\)/);
    expect(sw).toMatch(/startsWith\('\/p\/'\)/);
    expect(sw).toMatch(/request\.method !== 'GET'/);
    expect(sw).toMatch(/url\.origin !== self\.location\.origin/);
  });
});

describe('registerServiceWorker', () => {
  const register = vi.fn(() => Promise.resolve({}));
  beforeEach(() => {
    register.mockClear();
    Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: { register } });
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    delete (navigator as unknown as Record<string, unknown>).serviceWorker;
  });

  it('does nothing outside production builds', () => {
    vi.stubEnv('PROD', false);
    registerServiceWorker();
    window.dispatchEvent(new Event('load'));
    expect(register).not.toHaveBeenCalled();
  });

  it('registers /sw.js with root scope in production after load', () => {
    vi.stubEnv('PROD', true);
    registerServiceWorker();
    expect(register).not.toHaveBeenCalled();
    window.dispatchEvent(new Event('load'));
    expect(register).toHaveBeenCalledWith('/sw.js', { scope: '/' });
  });

  it('is a no-op when service workers are unsupported', () => {
    vi.stubEnv('PROD', true);
    delete (navigator as unknown as Record<string, unknown>).serviceWorker;
    expect(() => { registerServiceWorker(); window.dispatchEvent(new Event('load')); }).not.toThrow();
  });
});

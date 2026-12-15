import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiUrl, getApiBaseUrl } from '../../src/lib/api';

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('Frontend API URL configuration (VITE_API_BASE_URL)', () => {
  it('returns empty string when VITE_API_BASE_URL is not set', () => {
    vi.stubEnv('VITE_API_BASE_URL', '');
    expect(getApiBaseUrl()).toBe('');
  });

  it('preserves relative paths for local development and proxy when unset', () => {
    vi.stubEnv('VITE_API_BASE_URL', '');
    expect(apiUrl('/api/auth/me')).toBe('/api/auth/me');
    expect(apiUrl('/api/health')).toBe('/api/health');
    expect(apiUrl('/api/ai-models')).toBe('/api/ai-models');
    expect(apiUrl('/api/projects')).toBe('/api/projects');
    expect(apiUrl('/api/publish')).toBe('/api/publish');
    expect(apiUrl('api/billing/status')).toBe('/api/billing/status');
  });

  it('resolves public base URL without trailing slash when configured', () => {
    vi.stubEnv('VITE_API_BASE_URL', 'https://api.lov-devil.sk');
    expect(getApiBaseUrl()).toBe('https://api.lov-devil.sk');
    expect(apiUrl('/api/auth/me')).toBe('https://api.lov-devil.sk/api/auth/me');
    expect(apiUrl('/api/health')).toBe('https://api.lov-devil.sk/api/health');
    expect(apiUrl('/api/github/auth/start')).toBe('https://api.lov-devil.sk/api/github/auth/start');
  });

  it('normalizes trailing slashes and whitespace in VITE_API_BASE_URL', () => {
    vi.stubEnv('VITE_API_BASE_URL', '  https://api.lov-devil.sk///  ');
    expect(getApiBaseUrl()).toBe('https://api.lov-devil.sk');
    expect(apiUrl('/api/auth/me')).toBe('https://api.lov-devil.sk/api/auth/me');
    expect(apiUrl('api/projects')).toBe('https://api.lov-devil.sk/api/projects');
  });
});

import { defineConfig } from '@playwright/test';
import { existsSync } from 'node:fs';

const macChrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

export default defineConfig({
  testDir: '.',
  testIgnore: 'chaos/**',
  timeout: 60_000,
  retries: 0,
  reporter: [['line'], ['list']],
  outputDir: 'test-results',
  use: {
    headless: true,
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
    viewport: { width: 1280, height: 800 },
    launchOptions: existsSync(macChrome) ? { executablePath: macChrome } : undefined,
  },
  webServer: [
    {
      /* M2.1: reálny Hono server s MOCK providerom (deterministický, cez reálne HTTP/SSE) */
      command: 'npm run server:e2e',
      port: 8788,
      cwd: '../../',
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      command: 'npm run dev:e2e',
      port: 5174,
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
});

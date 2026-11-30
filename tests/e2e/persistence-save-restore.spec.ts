import { test, expect } from '@playwright/test';

const APP_URL = process.env.E2E_APP_URL ?? 'http://localhost:5174';

test.beforeEach(async ({ page }) => {
  await page.route('**/api/auth/me', async route => {
    await route.fulfill({
      json: {
        user: { id: 'e2e-krok2', email: 'e2e@vorkei.test', plan: 'free' },
        quota: { used: 0, limit: 10, remaining: 10, plan: 'free' },
      },
    });
  });
});

test('Krok 2 (CodePane): Uložené znamená presne obnoviteľnú revíziu po reloade', async ({ page }) => {
  await page.goto(APP_URL);
  await page.fill('#homeInput', 'SaaS landing');
  await page.click('#homeSend');
  await expect(page.locator('#previewFrame')).toBeVisible({ timeout: 10_000 });
  await expect(page.locator('#iterNum')).toHaveText('v1');

  await page.click('[data-tab="raw"]');
  await page.getByRole('button', { name: 'Jednoduchý editor', exact: true }).click();

  const editor = page.locator('textarea.cp-fallback');
  await expect(editor).toBeVisible();
  const originalContent = await editor.inputValue();
  const marker = 'VORKEI_SAVED_REVISION_KROK2';
  const snippet = `<div id="krok2-marker">${marker}</div>`;
  const updatedContent = originalContent.includes('</body>')
    ? originalContent.replace('</body>', `${snippet}</body>`)
    : `${originalContent}\n${snippet}`;
  expect(updatedContent).not.toBe(originalContent);

  await editor.fill(updatedContent);
  await expect(page.locator('#codeSaveAll')).toHaveText('Uložiť (1)');

  await page.click('#codeSaveAll');
  await expect(page.locator('#codeSaveAll')).toHaveText('Uložiť', { timeout: 10_000 });
  await expect(page.locator('#toasts')).toContainText('Ručné zmeny uložené ako v2');
  await expect(page.locator('#iterNum')).toHaveText('v2');
  await expect(page.locator('#snapCount')).toHaveText('2');

  await page.click('[data-tab="preview"]');
  await expect(page.frameLocator('#previewFrame').locator('#krok2-marker')).toHaveText(marker);

  await page.reload();
  await expect(page.locator('#workspaceView')).toBeVisible({ timeout: 10_000 });
  await expect(page.locator('#iterNum')).toHaveText('v2');
  await expect(page.locator('#snapCount')).toHaveText('2');
  await expect(page.frameLocator('#previewFrame').locator('#krok2-marker')).toHaveText(marker);

  await page.click('[data-tab="raw"]');
  await page.getByRole('button', { name: 'Otvoriť index.html', exact: true }).click();
  await page.getByRole('button', { name: 'Jednoduchý editor', exact: true }).click();
  await expect(page.locator('textarea[aria-label="Úprava index.html"]')).toHaveValue(updatedContent);
});

test('Krok 2 (EditorDashboard): saveEdFile potvrdí uloženie a obnoví revíziu po reloade', async ({ page }) => {
  await page.goto(APP_URL);
  await page.fill('#homeInput', 'SaaS landing');
  await page.click('#homeSend');
  await expect(page.locator('#previewFrame')).toBeVisible({ timeout: 10_000 });

  await page.click('#editorBtn');
  await expect(page.locator('#editorView')).toBeVisible();
  await page.click('[data-edtab="files"]');
  await page.click('#edFileEdit');

  const ta = page.locator('#edCodeTa');
  await expect(ta).toBeVisible();
  const originalContent = await ta.inputValue();
  const marker = 'VORKEI_DASHBOARD_SAVED_KROK2';
  const snippet = `<section id="ed-krok2">${marker}</section>`;
  const updatedContent = originalContent.includes('</body>')
    ? originalContent.replace('</body>', `${snippet}</body>`)
    : `${originalContent}\n${snippet}`;
  expect(updatedContent).not.toBe(originalContent);
  await ta.fill(updatedContent);

  await page.click('#edFileSave');
  await expect(page.locator('#toasts')).toContainText('uložený ako v2', { timeout: 10_000 });

  await page.reload();
  await expect(page.locator('#workspaceView')).toBeVisible({ timeout: 10_000 });
  await expect(page.locator('#iterNum')).toHaveText('v2');
  await expect(page.frameLocator('#previewFrame').locator('#ed-krok2')).toHaveText(marker);

  await page.click('[data-tab="raw"]');
  await page.getByRole('button', { name: 'Otvoriť index.html', exact: true }).click();
  await page.getByRole('button', { name: 'Jednoduchý editor', exact: true }).click();
  await expect(page.locator('textarea[aria-label="Úprava index.html"]')).toHaveValue(updatedContent);
});

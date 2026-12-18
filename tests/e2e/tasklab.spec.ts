import { test, expect, type Page } from '@playwright/test';
import { getBlueprint } from '../../src/templates/registry';
import { mkdtemp, mkdir, writeFile, symlink, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawn, type ChildProcess } from 'node:child_process';

declare global {
  interface Window {
    __forgeStore: typeof import('../../src/stores/useAppStore').useStore;
  }
}

const STANDALONE_URL = 'http://127.0.0.1:4180';
const APP_URL = process.env.E2E_APP_URL ?? 'http://localhost:5174';
let tempDir = '';
let viteProcess: ChildProcess | undefined;

async function waitForServer(url: string) {
  for (let attempt = 0; attempt < 100; attempt++) {
    try {
      if ((await fetch(url)).ok) return;
    } catch {}
    await new Promise(resolvePromise => setTimeout(resolvePromise, 100));
  }
  throw new Error('Standalone TaskLab server did not start');
}

test.beforeAll(async () => {
  const template = getBlueprint('tasklab');
  if (!template) throw new Error('TaskLab blueprint is missing');
  tempDir = await mkdtemp(join(tmpdir(), 'tasklab-e2e-'));
  for (const file of template.files) {
    const target = join(tempDir, file.path);
    await mkdir(resolve(target, '..'), { recursive: true });
    await writeFile(target, file.content);
  }
  await writeFile(join(tempDir, 'vite.config.mjs'), `export default { cacheDir: ${JSON.stringify(join(tempDir, '.vite-cache'))} };\n`);
  await symlink(resolve('node_modules'), join(tempDir, 'node_modules'), 'dir');
  viteProcess = spawn(process.execPath, [resolve('node_modules/vite/bin/vite.js'), '--config', join(tempDir, 'vite.config.mjs'), '--host', '127.0.0.1', '--port', '4180', '--strictPort'], {
    cwd: tempDir,
    stdio: 'ignore',
  });
  await waitForServer(STANDALONE_URL);
});

test.afterAll(async () => {
  viteProcess?.kill('SIGTERM');
  if (tempDir) await rm(tempDir, { recursive: true, force: true });
});

async function openTaskLab(page: Page) {
  await page.goto(STANDALONE_URL);
  await page.evaluate(() => localStorage.removeItem('tasklab.tasks'));
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Moje úlohy' })).toBeVisible();
  await page.getByRole('button', { name: 'Odstrániť ukážky' }).click();
}

test('TaskLab A-J: creation, validation, edit, complete, search, filters, delete and persistence', async ({ page }) => {
  await openTaskLab(page);

  await page.getByRole('button', { name: '+ Nová úloha' }).click();
  await page.getByLabel('Názov *').fill('Skontrolovať TaskLab');
  await page.getByLabel('Popis').fill('Overiť vytvorenie a uloženie');
  await page.getByLabel('Termín').fill('2026-12-24');
  await page.getByRole('button', { name: 'Vytvoriť úlohu' }).click();
  await expect(page.getByRole('heading', { name: 'Skontrolovať TaskLab' })).toBeVisible();

  await page.getByRole('button', { name: '+ Nová úloha' }).click();
  await page.getByRole('button', { name: 'Vytvoriť úlohu' }).click();
  await expect(page.getByRole('alert')).toContainText('Názov úlohy je povinný');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Nová úloha' })).toHaveCount(0);

  await page.getByRole('button', { name: 'Upraviť' }).click();
  await page.getByLabel('Názov *').fill('TaskLab overený');
  await page.getByLabel('Termín').fill('2026-12-25');
  await page.getByRole('button', { name: 'Uložiť zmeny' }).click();
  await expect(page.getByRole('heading', { name: 'TaskLab overený' })).toBeVisible();
  await expect(page.getByText(/25\. 12\. 2026/)).toBeVisible();

  await page.getByRole('button', { name: 'Označiť ako dokončenú: TaskLab overený' }).click();
  await expect(page.getByRole('button', { name: 'Označiť ako aktívnu: TaskLab overený' })).toBeVisible();

  await page.getByRole('searchbox').fill('overený');
  await expect(page.getByText('1 výsledok')).toBeVisible();

  await page.getByLabel('Stav').selectOption('Dokončená');
  await page.getByLabel('Priorita').selectOption('Stredná');
  await expect(page.getByRole('heading', { name: 'TaskLab overený' })).toBeVisible();

  await page.getByRole('searchbox').fill('neexistujúci názov');
  await expect(page.getByRole('heading', { name: 'Nič sme nenašli' })).toBeVisible();
  await page.getByRole('button', { name: 'Zobraziť všetko' }).click();
  await expect(page.getByRole('heading', { name: 'TaskLab overený' })).toBeVisible();

  await page.getByRole('button', { name: 'Vymazať', exact: true }).click();
  await expect(page.getByRole('alertdialog')).toBeVisible();
  await page.getByRole('button', { name: 'Zrušiť' }).click();
  await expect(page.getByRole('heading', { name: 'TaskLab overený' })).toBeVisible();
  await page.getByRole('button', { name: 'Vymazať', exact: true }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Vymazať', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Zoznam je prázdny' })).toBeVisible();

  await page.getByRole('button', { name: '+ Nová úloha' }).click();
  await page.getByLabel('Názov *').fill('Úloha po obnovení');
  await page.getByRole('button', { name: 'Vytvoriť úlohu' }).click();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Úloha po obnovení' })).toBeVisible();
  expect(await page.evaluate(() => Boolean(localStorage.getItem('tasklab.tasks')))).toBe(true);

  await page.screenshot({ path: 'tests/e2e/test-results/tasklab-desktop.png', fullPage: true });
});

test('TaskLab J: mobile layout and keyboard-only dialog behavior', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openTaskLab(page);

  const create = page.getByRole('button', { name: '+ Nová úloha' });
  await create.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog', { name: 'Nová úloha' })).toBeVisible();
  await expect(page.getByLabel('Názov *')).toBeFocused();

  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Nová úloha' })).toHaveCount(0);
  await expect(create).toBeFocused();

  await page.keyboard.press('Enter');
  await page.getByLabel('Názov *').fill('Mobilná úloha');
  await page.getByRole('button', { name: 'Vytvoriť úlohu' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Mobilná úloha' })).toBeVisible();

  await page.getByRole('button', { name: 'Vymazať', exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('alertdialog')).toBeVisible();
  await page.keyboard.press('Shift+Tab');
  await expect(page.getByRole('alertdialog').getByRole('button', { name: 'Vymazať', exact: true })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('alertdialog')).toHaveCount(0);

  const overflow = await page.locator('.tasklab').evaluate(el => el.scrollWidth <= document.documentElement.clientWidth);
  expect(overflow).toBe(true);
  await page.screenshot({ path: 'tests/e2e/test-results/tasklab-mobile.png', fullPage: true });
});

test('TaskLab keeps CRUD usable and reports that blocked browser storage is temporary', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      get() { throw new DOMException('Storage is blocked for this test', 'SecurityError'); },
    });
  });
  await page.goto(STANDALONE_URL);
  await expect(page.getByRole('status', { name: 'Upozornenie o ukladaní' }))
    .toContainText('zmeny sa nemusia zachovať');

  await page.getByRole('button', { name: 'Odstrániť ukážky' }).click();
  await page.getByRole('button', { name: '+ Nová úloha' }).click();
  await page.getByLabel('Názov *').fill('Dočasná úloha');
  await page.getByRole('button', { name: 'Vytvoriť úlohu' }).click();
  await expect(page.getByRole('heading', { name: 'Dočasná úloha' })).toBeVisible();
  await expect(page.getByRole('status', { name: 'Upozornenie o ukladaní' }))
    .toContainText('zmeny sa nemusia zachovať');

  await page.getByRole('button', { name: 'Upraviť' }).click();
  await page.getByLabel('Názov *').fill('Dočasne upravená');
  await page.getByRole('button', { name: 'Uložiť zmeny' }).click();
  await page.getByRole('button', { name: 'Označiť ako dokončenú: Dočasne upravená' }).click();
  await page.getByLabel('Stav').selectOption('Dokončená');
  await expect(page.getByRole('heading', { name: 'Dočasne upravená' })).toBeVisible();
  await page.getByRole('button', { name: 'Vymazať', exact: true }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Vymazať', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Zoznam je prázdny' })).toBeVisible();

  await page.reload();
  await expect(page.getByRole('status', { name: 'Upozornenie o ukladaní' }))
    .toContainText('zmeny sa nemusia zachovať');
  await expect(page.getByRole('heading', { name: 'Dočasne upravená' })).toHaveCount(0);
});

test('TaskLab warns when storage reads succeed but writes fail', async ({ page }) => {
  await page.addInitScript(() => {
    const storage = window.localStorage;
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      value: {
        getItem: storage.getItem.bind(storage),
        setItem() { throw new DOMException('Storage quota exceeded', 'QuotaExceededError'); },
      },
    });
  });
  await page.goto(STANDALONE_URL);
  await expect(page.getByRole('status', { name: 'Upozornenie o ukladaní' }))
    .toContainText('zmeny sa nemusia zachovať');

  await page.getByRole('button', { name: 'Odstrániť ukážky' }).click();
  await page.getByRole('button', { name: '+ Nová úloha' }).click();
  await page.getByLabel('Názov *').fill('Neuložená úloha');
  await page.getByRole('button', { name: 'Vytvoriť úlohu' }).click();
  await expect(page.getByRole('heading', { name: 'Neuložená úloha' })).toBeVisible();
  await expect(page.getByRole('status', { name: 'Upozornenie o ukladaní' }))
    .toContainText('zmeny sa nemusia zachovať');

  await page.reload();
  await expect(page.getByRole('heading', { name: 'Neuložená úloha' })).toHaveCount(0);
});

test('TaskLab builder preview reports sandbox storage restriction without crashing', async ({ page }) => {
  const template = getBlueprint('tasklab');
  if (!template) throw new Error('TaskLab blueprint is missing');
  await page.goto(APP_URL);
  await expect(page.locator('#homeInput')).toBeVisible();
  await expect.poll(() => page.evaluate(() => Boolean(window.__forgeStore))).toBe(true);
  await page.evaluate(template => {
    const store = window.__forgeStore;
    store.getState().newProject();
    store.getState().stageTemplate(template);
    store.getState().approveStagedRun();
  }, template);
  await page.getByRole('button', { name: 'Spustiť náhľad' }).click();

  const frame = page.frameLocator('#previewFrame');
  await expect(frame.getByRole('heading', { name: 'Moje úlohy' })).toBeVisible({ timeout: 30_000 });
  await expect(frame.getByRole('status', { name: 'Upozornenie o ukladaní' }))
    .toContainText('zmeny sa nemusia zachovať');
  await expect(page.getByRole('alert', { name: 'Zistená runtime chyba v náhľade' })).toHaveCount(0);

  await frame.getByRole('button', { name: 'Odstrániť ukážky' }).click();
  await frame.getByRole('button', { name: '+ Nová úloha' }).click();
  await frame.getByLabel('Názov *').fill('Sandboxová úloha');
  await frame.getByRole('button', { name: 'Vytvoriť úlohu' }).click();
  await expect(frame.getByRole('heading', { name: 'Sandboxová úloha' })).toBeVisible();
  await expect(frame.getByRole('status', { name: 'Upozornenie o ukladaní' }))
    .toContainText('zmeny sa nemusia zachovať');
});

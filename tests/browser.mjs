import assert from 'node:assert/strict';
import { chromium, expect } from '@playwright/test';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:net';
import os from 'node:os';
import path from 'node:path';

const dir = await mkdtemp(path.join(os.tmpdir(), 'little-pond-browser-'));
const socket = createServer().listen(0, '127.0.0.1');
await once(socket, 'listening');
const port = socket.address().port;
await new Promise((resolve) => socket.close(resolve));
const url = 'http://127.0.0.1:' + port;
const child = spawn(process.execPath, ['scripts/preview.mjs'], {
  env: { ...process.env, PORT: String(port), GOOSE_PREVIEW_DIR: dir, GOOSE_BROWSER_TEST: '1' },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let log = '',
  browser;
child.stdout.on('data', (s) => {
  log = (log + s).slice(-12000);
});
child.stderr.on('data', (s) => {
  log = (log + s).slice(-12000);
});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function visit(page, target) {
  await page.getByRole('button', { name: 'places', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: target, exact: true }).click();
}
async function interact(page, target, action) {
  await visit(page, target);
  const button = page.getByRole('button', { name: new RegExp('^' + action + '(?: E)?$', 'i') });
  await expect(button).toBeEnabled({ timeout: 12000 });
  await button.click();
  await expect(page.locator('.interact')).toBeEnabled();
}
async function quest(page) {
  await interact(page, 'doorway', 'visit pond');
  await interact(page, 'garden', 'plant seed');
  await interact(page, 'garden', 'water sprout');
  await interact(page, 'reeds', 'gather reeds');
  await visit(page, 'garden');
  await page.getByRole('button', { name: /^pick moonbell/ }).click({ timeout: 35000 });
  await interact(page, 'doorway', 'enter cottage');
  await interact(page, 'workbench', 'weave lily bed');
  await interact(page, 'doorway', 'visit pond');
  await interact(page, 'lily pond', 'float lily bed');
  await interact(page, 'lily pond', 'pet frog');
  await expect(page.locator('.dragonName')).toContainText('lv. 2');
}
try {
  let up = false;
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch(url + '/api/v1/help')).ok) {
        up = true;
        break;
      }
    } catch {}
    await sleep(350);
  }
  assert.ok(up, 'preview failed: ' + log);
  const creds = JSON.parse(await readFile(path.join(dir, 'credentials.json'), 'utf8'));
  browser = await chromium.launch({
    channel: process.env.GOOSE_CHROME_CHANNEL || 'chrome',
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  const errors = [];
  for (const mobile of [false, true]) {
    const context = await browser.newContext({
      viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 },
      isMobile: mobile,
      hasTouch: mobile,
    });
    const page = await context.newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(url);
    if (mobile) {
      await page.getByRole('button', { name: 'developer login' }).click();
      await page.getByLabel('password').fill(creds.GOOSE_TEST_PASSWORD);
      await page.getByRole('button', { name: 'enter sandbox' }).click();
    } else await page.getByRole('button', { name: 'come inside' }).click();
    await page.getByRole('button', { name: 'walk to doorway' }).waitFor({ timeout: 60000 });
    await expect(page.locator('canvas')).toBeVisible();
    if (!mobile) {
      await page.keyboard.press('ArrowRight');
      await expect
        .poll(() =>
          page.evaluate(async () => (await (await fetch('/api/v1/world')).json()).world.pos[0]),
        )
        .toBe(-3);
    }
    await quest(page);
    if (mobile) {
      await page.getByRole('button', { name: 'testing workbench' }).click();
      await page.getByRole('checkbox', { name: 'show grid' }).click();
      await expect(page.getByRole('checkbox', { name: 'show grid' })).toBeChecked();
      await page.getByRole('button', { name: 'load the first lily' }).click();
      await page.getByRole('button', { name: 'run script' }).click();
      await expect(page.getByText(/assertion passed/).last()).toBeVisible();
    } else {
      await page.getByRole('button', { name: 'settings', exact: true }).click();
      await page.getByRole('button', { name: 'sign out / switch login' }).click();
      const credit = () =>
        fetch(url + '/api/v1/earnings', {
          method: 'POST',
          headers: {
            authorization: 'Bearer ' + creds.GOOSE_AGENT_KEY,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            completionId: 'browser-award',
            points: 5,
            label: 'finished the sketch',
          }),
        }).then((r) => r.json());
      assert.equal((await credit()).receipt.balance, 5);
      assert.equal((await credit()).receipt.balance, 5);
      await page.getByRole('button', { name: 'come inside' }).click();
      await expect(page.getByRole('heading', { name: 'hearthside cottage' })).toBeVisible();
      await interact(page, 'letters', 'read letters');
      await expect(page.getByRole('heading', { name: 'finished the sketch' })).toBeVisible();
      await page.getByRole('button', { name: 'visit pond provisions' }).click();
      await page.getByRole('button', { name: '5 pts', exact: true }).click();
      await expect(page.getByRole('button', { name: 'owned' })).toBeVisible();
      await page.reload();
      await expect(page.getByRole('button', { name: 'pond provisions, 0 points' })).toBeVisible();
      await page.getByRole('button', { name: 'pond provisions, 0 points' }).click();
      await expect(page.getByRole('button', { name: 'owned' })).toBeVisible();
    }
    console.log((mobile ? 'Phone' : 'Desktop') + ' quest, persistence and controls passed.');
    await context.close();
  }
  assert.deepEqual(errors, []);
} catch (e) {
  console.error(log);
  throw e;
} finally {
  if (browser) await browser.close();
  if (process.platform === 'win32') {
    const stop = spawn('taskkill', ['/pid', String(child.pid), '/t', '/f'], { stdio: 'ignore' });
    await once(stop, 'exit');
  } else child.kill();
  await rm(dir, { recursive: true, force: true });
}

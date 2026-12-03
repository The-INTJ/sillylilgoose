import assert from 'node:assert/strict';
import { chromium, expect } from '@playwright/test';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { checkRoadmap } from './roadmap-browser.mjs';
import atlas from '../src/game/sound-atlas.json' with { type: 'json' };

const dir = await mkdtemp(path.join(os.tmpdir(), 'little-pond-browser-'));
const socket = createServer().listen(0, '127.0.0.1');
await once(socket, 'listening');
const port = socket.address().port;
await new Promise((resolve) => socket.close(resolve));
const url = 'http://127.0.0.1:' + port;
const roadmapRun = process.argv.includes('--roadmap');
const child = spawn(process.execPath, ['scripts/preview.mjs'], {
  env: { ...process.env, PORT: String(port), GOOSE_PREVIEW_DIR: dir, GOOSE_BROWSER_TEST: '1', GOOSE_ROADMAP_PREVIEW: roadmapRun ? '1' : '0' },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let log = '',
  browser,
  activePage;
child.stdout.on('data', (s) => {
  log = (log + s).slice(-12000);
});
child.stderr.on('data', (s) => {
  log = (log + s).slice(-12000);
});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function capture(page, name) {
  if (process.env.GOOSE_SCENE_CAPTURES)
    await page.screenshot({ path: path.join(process.env.GOOSE_SCENE_CAPTURES, name + '.png') });
}
async function visit(page, target) {
  if (page.viewportSize().width > 650) {
    await page.getByRole('button', { name: 'walk to ' + target, exact: true }).click();
    return;
  }
  await page.getByRole('button', { name: 'settings', exact: true }).click();
  await page.getByRole('button', { name: 'nearby places', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: target, exact: true }).click();
}
async function interact(page, target, action) {
  await visit(page, target);
  const button = page.getByRole('button', { name: new RegExp('^' + action + '(?: E)?$', 'i') });
  await expect(button).toBeEnabled({ timeout: 12000 });
  const [ack] = await Promise.all([
    page.waitForResponse(
      (r) => r.url().endsWith('/api/v1/play') && r.request().postDataJSON()?.type === 'interact',
    ),
    button.click(),
  ]);
  assert.ok(ack.ok(), action + ' failed: ' + (await ack.text()));
}
async function decorate(page, mobile) {
  const button = (name) => page.getByRole('button', { name, exact: true });
  await button('decorate the room').click();
  await button('select entry corner').click();
  await button('honeywood chair').click();
  await button('rotate').click();
  if (!mobile) {
    await page.getByLabel('seat fabric').selectOption('rose-linen');
    await expect(page.getByRole('status').filter({ hasText: 'fabric changed' })).toBeVisible();
  }
  await page.getByLabel('move to', { exact: true }).selectOption('rug-side');
  await button('move').click();
  await expect(page.getByLabel('placement', { exact: true })).toHaveValue('rug-side');
  if (!mobile) {
    await button('select east window').click();
    await button('potted sage').click();
    await expect(page.getByRole('heading', { name: 'potted sage' })).toBeVisible();
    await button('select hearth rug · left').click();
    await button('evening lantern').click();
    await expect(page.getByRole('heading', { name: 'evening lantern' })).toBeVisible();
  }
  await button('wall art').click();
  await button('select above the workbench').click();
  await button('water lily study').click();
  await button('select east wall').click();
  if (!mobile) {
    await button('story shelf').click();
    await expect(page.getByRole('heading', { name: 'story shelf' })).toBeVisible();
  }
  await button('wallpaper').click();
  const paper = mobile ? 'buttercup ticking' : 'clover sprigs';
  await button(paper).click();
  await expect(button(paper)).toHaveAttribute('aria-pressed', 'true');
  await capture(page, 'decorating-' + page.viewportSize().width);
  await button('close panel').click();
  await page.reload();
  await button('decorate the room').click();
  await page.getByLabel('placement', { exact: true }).selectOption('rug-side');
  await expect(page.getByRole('heading', { name: 'honeywood chair' })).toBeVisible();
  if (!mobile) await expect(page.getByLabel('seat fabric')).toHaveValue('rose-linen');
  await button('put away').click();
  await expect(button('honeywood chair')).toBeEnabled();
  await button('close panel').click();
}
async function quest(page) {
  await interact(page, 'doorway', 'visit pond');
  await page.getByRole('button', { name: 'walk to lily pond' }).waitFor();
  await capture(page, 'pond-' + page.viewportSize().width);
  await expect(page.locator('.gateSign')).toHaveText(['coming soon', 'coming soon']);
  await interact(page, 'meadow gate', 'read gate sign');
  await expect(page.locator('.speech')).toHaveText('coming soon');
  await interact(page, 'garden', 'plant seed');
  await interact(page, 'garden', 'water sprout');
  await interact(page, 'reeds', 'gather reeds');
  await visit(page, 'garden');
  await page.getByRole('button', { name: /^pick moonbell/ }).click({ timeout: 35000 });
  await expect(page.getByRole('button', { name: /^plant seed/ })).toBeEnabled();
  await interact(page, 'doorway', 'enter cottage');
  await interact(page, 'workbench', 'weave lily bed');
  await interact(page, 'doorway', 'visit pond');
  await interact(page, 'lily pond', 'float lily bed');
  await expect(page.getByText('ribbit! you saved me a seat!', { exact: true })).toBeVisible({
    timeout: 15000,
  });
  await interact(page, 'lily pond', 'pet frog');
  await expect
    .poll(() =>
      page.evaluate(async () => (await (await fetch('/api/v1/world')).json()).world.level),
    )
    .toBe(2);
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
    activePage = page;
    page.on('pageerror', (e) => errors.push(e.message));
    if (roadmapRun) {
      await checkRoadmap({ page, url, creds, mobile, capture });
      await context.close();
      continue;
    }
    // Observe real Web Audio sources after decoding; no audio APIs or assets are stubbed.
    await page.addInitScript(() => {
      window.playedGooseSounds = [];
      const original = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (...args) {
        window.playedGooseSounds.push([this.loop, args[1] ?? 0, this.buffer?.duration]);
        return original.apply(this, args);
      };
    });
    await page.goto(url);
    if (mobile) {
      await page.getByRole('button', { name: 'developer login' }).click();
      await page.getByLabel('password').fill(creds.GOOSE_TEST_PASSWORD);
      await page.getByRole('button', { name: 'enter sandbox' }).click();
    } else await page.getByRole('button', { name: 'come inside' }).click();
    await page.getByRole('button', { name: 'walk to doorway' }).waitFor({ timeout: 60000 });
    await expect(page.locator('canvas')).toBeVisible();
    await page.locator('canvas[data-pose="sleep"]').waitFor();
    await capture(page, 'cottage-' + page.viewportSize().width);
    if (mobile) await decorate(page, true);
    if (!mobile) {
      await expect(page.getByRole('button', { name: 'journal', exact: true })).toHaveCount(0);
      await page.keyboard.press('j');
      await expect(page.getByRole('dialog')).toHaveCount(0);
      await expect(page.getByText('Eddy', { exact: true })).toBeVisible();
      await page.keyboard.down('ArrowRight');
      await page.waitForTimeout(550);
      await page.keyboard.press('Space');
      await page.waitForFunction(
        () => document.querySelector('canvas')?.dataset.pose === 'airborne',
      );
      await page.keyboard.up('ArrowRight');
      await expect
        .poll(() =>
          page.evaluate(async () => (await (await fetch('/api/v1/world')).json()).world.pos[0]),
        )
        .toBeGreaterThan(-3);
      await interact(page, 'hearth', 'warm toes');
      await page.getByRole('button', { name: 'put out fire' }).click();
      await expect(page.getByRole('button', { name: /^light fire/ })).toBeVisible();
      await interact(page, 'hearth', 'light fire');
      await interact(page, 'upstairs', 'look upstairs');
      await expect(
        page.getByText(
          'Eddy would love an upstairs...will need a lot of things to build that though!',
        ),
      ).toBeVisible();
      await visit(page, 'doorway');
      await page.getByRole('button', { name: /^visit pond/ }).click();
      await expect(page.getByRole('dialog', { name: 'a little help from Claude' })).toBeVisible();
      await context.grantPermissions(['clipboard-read', 'clipboard-write']);
      await page.getByRole('button', { name: 'copy the pond letter' }).click();
      assert.match(
        await page.evaluate(() => navigator.clipboard.readText()),
        /Bearer token and POST to .*api\/v1\/connect/,
      );
      await expect(page.getByRole('dialog')).not.toContainText('/api/v1');
      const handshake = await fetch(url + '/api/v1/connect', {
        method: 'POST',
        headers: { authorization: 'Bearer ' + creds.GOOSE_AGENT_KEY },
      });
      assert.equal(handshake.status, 200);
      await page.getByRole('button', { name: 'back to the door' }).click();
    } else {
      await page.getByRole('button', { name: 'testing workbench' }).click();
      await page.getByRole('button', { name: 'spin the book' }).click();
      await page.waitForFunction(
        (offset) => window.playedGooseSounds.some(([loop, start]) => !loop && start === offset),
        atlas.book[0],
      );
      await page.waitForFunction(
        (offset) => window.playedGooseSounds.some(([loop, start]) => !loop && start === offset),
        atlas.shelve[0],
      );
      await page.getByRole('button', { name: 'ember pop' }).click();
      await page.waitForFunction(
        (offset) => window.playedGooseSounds.some(([loop, start]) => !loop && start === offset),
        atlas.ember[0],
      );
      await page.getByRole('button', { name: 'player frog idle' }).click();
      await page.waitForFunction(
        (offset) => window.playedGooseSounds.some(([loop, start]) => !loop && start === offset),
        atlas.sleepyRibbit[0],
      );
      await page.getByRole('checkbox', { name: 'Claude connected' }).click();
      await expect(page.getByRole('checkbox', { name: 'Claude connected' })).toBeChecked();
      await page.getByRole('button', { name: 'close panel' }).click();
      await expect(page.getByRole('button', { name: /field journal/ })).toBeVisible();
      await expect(page.getByRole('button', { name: 'inventory', exact: true })).toBeHidden();
      await page.getByRole('button', { name: 'settings', exact: true }).click();
      await page.getByRole('button', { name: 'inventory', exact: true }).click();
      await expect(page.getByRole('heading', { name: 'little keepsakes' })).toBeVisible();
      await page.getByRole('button', { name: 'close panel' }).click();
      const handle = await page.locator('[data-frog-handle]').boundingBox();
      const x = handle.x + handle.width / 2,
        y = handle.y + handle.height / 2;
      const cdp = await context.newCDPSession(page);
      const touch = (type, px = x, py = y) =>
        cdp.send('Input.dispatchTouchEvent', {
          type,
          touchPoints: type === 'touchEnd' ? [] : [{ x: px, y: py }],
        });
      await touch('touchStart');
      await touch('touchMove', x + 36, y - 8);
      await page.waitForTimeout(600);
      await touch('touchMove', x + 36, y - 67);
      await touch('touchMove', x + 36, y - 8);
      await page.waitForFunction(
        () => document.querySelector('canvas')?.dataset.pose === 'airborne',
      );
      await touch('touchEnd');
      await expect
        .poll(() =>
          page.evaluate(async () => (await (await fetch('/api/v1/world')).json()).world.pos[0]),
        )
        .toBeGreaterThan(-3.5);
      const beforeTap = await page.evaluate(
        async () => (await (await fetch('/api/v1/world')).json()).world.pos[0],
      );
      const head = await page.locator('[data-frog-handle]').boundingBox();
      await page.touchscreen.tap(head.x + head.width + 48, head.y + head.height + 14);
      await expect
        .poll(() =>
          page.evaluate(async () => (await (await fetch('/api/v1/world')).json()).world.pos[0]),
        )
        .toBeGreaterThan(beforeTap + 0.2);
    }
    await quest(page);
    await page.waitForFunction(
      () =>
        window.playedGooseSounds.some(
          ([loop, , duration]) => loop && duration > 60 && duration < 64,
        ) && window.playedGooseSounds.some(([loop, , duration]) => loop && duration > 68),
    );
    for (const cue of ['jump', 'land', 'door', 'water', 'weave', 'splash', 'croak']) {
      assert.ok(
        await page.evaluate(
          (offset) => window.playedGooseSounds.some(([loop, start]) => !loop && start === offset),
          atlas[cue][0],
        ),
        'missing sound ' + cue,
      );
    }
    if (mobile) {
      await page.getByRole('button', { name: 'testing workbench' }).click();
      await page.getByRole('button', { name: 'pond frog idle' }).click();
      await page.getByRole('checkbox', { name: 'show grid' }).click();
      await expect(page.getByRole('checkbox', { name: 'show grid' })).toBeChecked();
      await page.getByRole('button', { name: 'load the first lily' }).click();
      await page.getByRole('button', { name: 'run script' }).click();
      await expect(page.getByText(/assertion passed/).last()).toBeVisible();
    } else {
      await page.getByRole('button', { name: 'settings', exact: true }).click();
      await page.getByRole('checkbox', { name: 'mute all sound' }).check();
      await page.reload();
      await page.getByRole('button', { name: 'settings', exact: true }).click();
      await expect(page.getByRole('checkbox', { name: 'mute all sound' })).toBeChecked();
      await page.getByRole('checkbox', { name: 'mute all sound' }).uncheck();
      await page.getByRole('button', { name: 'sign out / switch login' }).click();
      const credit = (payload) =>
        fetch(url + '/api/v1/earnings', {
          method: 'POST',
          headers: {
            authorization: 'Bearer ' + creds.GOOSE_AGENT_KEY,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(payload),
        }).then((r) => r.json());
      await credit({ completionId: 'home', points: 0, task: { tags: ['home'] } });
      const completedAt = '2026-12-04T18:10:00-05:00';
      for (let i = 1; i <= 9; i++) {
        await credit({ completionId: 'side-' + i, points: 0, task: { tags: ['side'], completedAt } });
      }
      const bonus = {
        completionId: 'sketch:bonus', points: 5, label: 'finished the sketch',
        task: { eventType: 'mini-completion', tags: ['side'], completedAt },
      };
      assert.equal((await credit(bonus)).receipt.balance, 5);
      assert.equal((await credit(bonus)).receipt.balance, 5);
      await page.getByRole('button', { name: 'come inside' }).click();
      await expect(page.getByText('at home', { exact: true })).toBeVisible();
      await decorate(page, false);
      await interact(page, 'letters', 'read letters');
      await expect(page.getByRole('heading', { name: 'finished the sketch' })).toBeVisible();
      await page.getByRole('button', { name: 'visit pond provisions' }).click();
      const na = page.getByRole('button', {
        name: 'N/A, price information for peach picnic quilt',
      });
      await na.click();
      await expect(page.getByRole('tooltip')).toContainText('connect with Claude');
      const priced = await fetch(url + '/api/v1/prices', {
        method: 'POST',
        headers: {
          authorization: 'Bearer ' + creds.GOOSE_AGENT_KEY,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ prices: { quilt: 5 } }),
      });
      assert.equal(priced.status, 200);
      await page.getByRole('button', { name: '5 pts', exact: true }).click();
      await expect(page.getByRole('button', { name: 'owned' })).toBeVisible();
      await page.getByRole('button', { name: 'close panel' }).click();
      await page.getByRole('button', { name: 'inventory', exact: true }).click();
      await page.getByRole('button', { name: 'put away peach picnic quilt' }).click();
      await page.getByRole('button', { name: 'display peach picnic quilt' }).click();
      await expect(page.getByRole('button', { name: 'put away peach picnic quilt' })).toBeVisible();
      await page.getByRole('button', { name: 'close panel' }).click();
      await capture(page, 'peach-quilt');
      await page.reload();
      await expect(page.getByRole('button', { name: 'pond provisions, 0 points' })).toBeVisible();
      await page.getByRole('button', { name: 'pond provisions, 0 points' }).click();
      await expect(page.getByRole('button', { name: 'owned' })).toBeVisible();
      const prices = await fetch(url + '/api/v1/prices', {
        method: 'POST',
        headers: { authorization: 'Bearer ' + creds.GOOSE_AGENT_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ prices: { beret: 0, kerchief: 0 } }),
      });
      assert.equal(prices.status, 200);
      for (const name of ['lily-pad beret', 'berry kerchief']) {
        const item = page.locator('.shopItem').filter({ hasText: name });
        await item.getByRole('button', { name: '0 pts' }).click();
        await expect(item.getByRole('button', { name: 'owned' })).toBeVisible();
      }
      await page.getByRole('button', { name: 'close panel' }).click();
      await capture(page, 'frog-wardrobe');
      await page.getByRole('button', { name: 'inventory', exact: true }).click();
      await page.getByRole('button', { name: 'take off berry kerchief' }).click();
      await expect(page.getByRole('button', { name: 'wear berry kerchief' })).toBeVisible();
      await page.reload();
      await page.getByRole('button', { name: 'inventory', exact: true }).click();
      await expect(page.getByRole('button', { name: 'take off lily-pad beret' })).toBeVisible();
      await page.getByRole('button', { name: 'wear berry kerchief' }).click();
      await expect(page.getByRole('button', { name: 'take off berry kerchief' })).toBeVisible();
    }
    console.log((mobile ? 'Phone' : 'Desktop') + ' quest, persistence and controls passed.');
    await context.close();
  }
  assert.deepEqual(errors, []);
} catch (e) {
  if (activePage)
    console.error(
      await activePage
        .evaluate(async () => {
          const w = (await (await fetch('/api/v1/world')).json()).world;
          return {
            visible: document.querySelector('main')?.innerText,
            pos: w?.pos,
            crop: w?.crop,
            recent: w?.events.slice(-4).map((e) => [e.type, e.pos, e.message]),
          };
        })
        .catch(() => null),
    );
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

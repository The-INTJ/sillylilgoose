import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { handle } from '../src/game/server/service.mjs';
import { transact } from '../src/game/server/store.mjs';
import { preset, restoreWorld, spots } from '../src/game/world.mjs';
import { regions } from '../src/game/regions.mjs';

test('task receipts open each sandbox region and its designs, independently of visits and the player ledger', async (t) => {
  const dir = await mkdtemp(path.join(tmpdir(), 'goose-roadmap-'));
  Object.assign(process.env, {
    GOOSE_LOCAL_PREVIEW: '1',
    GOOSE_PREVIEW_DIR: dir,
    GOOSE_AGENT_KEY: 'agent',
    GOOSE_DEV_KEY: 'developer',
    GOOSE_PREVIEW_SECRET: 'session',
    GOOSE_TEST_PASSWORD: 'tester',
    GOOSE_ROADMAP_PREVIEW: '1',
  });
  t.after(() => rm(dir, { recursive: true, force: true }));
  async function request(route, credential, body, status = 200) {
    const headers = credential?.startsWith('goose_preview=')
      ? { cookie: credential }
      : { authorization: 'Bearer ' + credential };
    const response = await handle(
      new Request('http://localhost/api/v1/' + route, {
        method: body ? 'POST' : 'GET',
        headers,
        body: body && JSON.stringify(body),
      }),
      route.split('/'),
    );
    const data = await response.json();
    assert.equal(response.status, status, route + ' ' + JSON.stringify(data.error));
    return route === 'preview' ? response.headers.get('set-cookie').split(';')[0] : data;
  }
  const tester = await request('preview', '', { role: 'tester', password: 'tester' });
  const player = await request('preview', '', { role: 'player' });
  const world = async (who = tester) => (await request('world', who)).world;
  const play = async (cmd, who = tester, status = 200) =>
    request('play', who, { revision: (await world(who)).revision, ...cmd }, status);
  const simulate = (n, who = 'developer') =>
    request('earnings', who, {
      completionId: 'task-' + n,
      points: 0,
      task: { tags: ['home'] },
    });
  const script = (steps, status = 200) => request('dev', 'developer', { steps }, status);
  const arrange = (action, item, spot = 'entry') =>
    play({ type: 'arrange', room: 'ground/hearthside', action, item, spot });

  assert.equal((await world()).level, 1);
  await play({ type: 'visit', area: 'hollow', roadmapPreview: true }, player, 409);
  await play({ type: 'visit', area: 'brook' }, tester, 409);
  await play({ type: 'style', slot: 'skin', value: 'ember' }, tester, 409);
  await play(
    { type: 'arrange', room: 'ground/hearthside', action: 'paper', item: 'moth-paper' },
    tester,
    409,
  );
  assert.ok(!(await request('catalog', player)).furnishings.some((f) => f.region));
  for (const who of [player, 'agent']) {
    const { levels } = await request('roadmap', who);
    assert.ok(!levels.some((r) => r.tasks));
    assert.equal(levels[1].goal, 'light three lanterns and guide a moth home');
    assert.doesNotMatch((await request('help/earnings', who)).description, /sandbox/i);
  }
  assert.equal((await request('roadmap', tester)).levels[1].goal, regions[0].goal);
  assert.match((await request('help/earnings', tester)).description, /sandbox ledger/);

  // A pre-preview save with two recorded completions already counts toward the first region.
  const legacy = preset('frog at home');
  legacy.area = 'cottage';
  legacy.pos = [...spots.cottage.quilt];
  legacy.latestAward = { number: 2, id: 'earlier' };
  await transact(async (tx) => {
    tx.set('world-sandbox', legacy);
    tx.set('sandbox-award-count', 2);
  });
  const { receipt: bonus } = await request('earnings', 'developer', {
    completionId: 'mini:bonus', points: 40, task: { eventType: 'mini-completion' },
  });
  assert.equal(bonus.number, 3);
  assert.equal(bonus.taskCount, 2);
  assert.deepEqual(bonus.regions, []);
  assert.equal((await world()).level, legacy.level);
  assert.equal((await request('catalog', tester)).furnishings.find((f) => f.id === 'plum-paper').unlocked, false);
  const [first, retry] = await Promise.all([simulate(3), simulate(3, tester)]);
  assert.deepEqual(first, retry);
  assert.deepEqual(first.receipt.regions, [
    { id: 'meadow', name: regions[0].name, designs: regions[0].designs },
  ]);
  assert.ok(first.receipt.newlyUnlocked.includes('herb-pot'));
  await script([{ type: 'snapshot' }]);
  for (let n = 4; n <= 9; n++) {
    const { receipt } = await simulate(n);
    assert.equal(receipt.taskCount, n);
    assert.equal(receipt.number, n + 1);
    assert.deepEqual(
      receipt.regions.map((r) => r.id),
      regions.filter((r) => r.tasks === n).map((r) => r.id),
    );
  }
  assert.deepEqual(await simulate(3), first);
  assert.equal((await simulate(3, 'agent')).receipt.number, 1);
  assert.equal((await world(player)).level, 1);
  assert.equal((await request('earnings', 'agent')).items.length, 1);
  assert.equal((await world()).area, 'cottage');
  assert.deepEqual(
    (await request('roadmap', tester)).levels.map((r) => r.status),
    ['playable', 'open', 'open', 'open'],
  );
  assert.equal((await world()).regionStyles, undefined);
  await arrange('paper', 'moth-paper');
  await arrange('place', 'brook-vase');
  for (const glaze of ['blueberry', null, 'celadon']) await arrange('glaze', glaze);
  for (const value of ['juniper', null, 'apricot'])
    await play({ type: 'style', slot: 'hearth', value });
  for (const value of ['ember', null, 'ember']) await play({ type: 'style', slot: 'skin', value });

  for (const region of regions) {
    await play({ type: 'visit', area: region.id });
    await play({ type: 'walk', target: region.spot });
    assert.equal((await play({ type: 'interact', target: region.spot })).message, region.moment);
    await play({ type: 'home' });
  }
  await script([
    { type: 'walk', target: 'door' },
    { type: 'interact', target: 'door' },
    { type: 'walk', target: 'water' },
    { type: 'interact', target: 'water' },
  ]);
  assert.equal((await world()).level, 5);
  await script([
    { type: 'walk', target: 'brookGate' },
    { type: 'interact', target: 'brookGate' },
  ]);
  assert.equal((await world()).area, 'brook');
  delete process.env.GOOSE_ROADMAP_PREVIEW;
  const closed = await world();
  assert.deepEqual([closed.area, closed.pos, closed.level], ['pond', spots.pond.door, 2]);
  assert.equal(closed.events.length, 0);
  await request('earnings', tester, { completionId: 'another', points: 1 }, 403);
  await script([{ type: 'visit', area: 'hollow' }], 409);
  assert.ok(!(await request('catalog', tester)).furnishings.some((f) => f.region));
  process.env.GOOSE_ROADMAP_PREVIEW = '1';
  const reopened = await world();
  assert.equal(reopened.area, 'pond');
  assert.equal(reopened.level, 5);
  assert.deepEqual(reopened.regionStyles, { hearth: 'apricot', skin: 'ember' });
  const layout = reopened.house.rooms['ground/hearthside'];
  assert.equal(layout.pieces.entry.finish, 'celadon');
  assert.equal(layout.wallpaper, 'moth-paper');
  await script([{ type: 'restore' }]);
  assert.equal((await world()).latestAward.taskCount, 9);
  assert.equal((await world()).level, 5);
  assert.equal(
    restoreWorld({ ...legacy, level: 1, latestAward: { number: 9 } }, true).lilySettled,
    false,
  );
});

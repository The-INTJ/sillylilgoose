import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { handle } from '../src/game/server/service.mjs';
import { questScript } from '../src/game/world.mjs';
let dir, player, tester;
async function call(route, body, credential) {
  const headers = {};
  if (credential)
    headers[credential.startsWith('goose_preview=') ? 'Cookie' : 'Authorization'] = credential;
  const result = await handle(
    new Request('http://127.0.0.1/api/v1/' + route, {
      method: body ? 'POST' : 'GET',
      headers,
      body: body ? JSON.stringify(body) : undefined,
    }),
    route.split('?')[0].split('/'),
  );
  const data = await result.json();
  assert.match(data.hint, /use \/api\/v1\/help(?:\/.+)? to see options/);
  return { status: result.status, data, cookie: result.headers.get('Set-Cookie')?.split(';')[0] };
}
before(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), 'goose-test-'));
  Object.assign(process.env, {
    GOOSE_LOCAL_PREVIEW: '1',
    GOOSE_PREVIEW_DIR: dir,
    GOOSE_AGENT_KEY: 'test-agent',
    GOOSE_DEV_KEY: 'test-dev',
    GOOSE_TEST_PASSWORD: 'password',
    GOOSE_PREVIEW_SECRET: 'local-secret',
  });
  player = (await call('preview', { role: 'player' })).cookie;
  tester = (await call('preview', { role: 'tester', password: 'password' })).cookie;
});
after(async () => rm(dir, { recursive: true, force: true }));
const agent = 'Bearer test-agent',
  dev = 'Bearer test-dev';
test('roles, exactly-once earnings, concurrent spending and pet recovery', async () => {
  assert.equal((await call('connect', {}, player)).status, 403);
  assert.equal((await call('connect', {}, dev)).status, 403);
  assert.equal((await call('play', { type: 'jump', revision: 0 }, player)).status, 200);
  assert.equal((await call('connect', {}, agent)).data.connected, true);
  const revision = (await call('world', null, player)).data.world.revision;
  await call('connect', {}, agent);
  assert.equal((await call('world', null, player)).data.world.revision, revision);
  assert.equal((await call('world')).status, 401);
  assert.equal((await call('help/earnings', null, agent)).status, 200);
  for (const [route, body, cred] of [
    ['dev', { steps: [] }, agent],
    ['play', { type: 'buy', item: 'quilt' }, agent],
    ['earnings', { points: 5 }, tester],
    ['migration', {}, dev],
  ])
    assert.equal((await call(route, body, cred)).status, 403);
  const initial = (await call('catalog', null, agent)).data.items;
  assert.ok(initial.every((i) => i.price === null && !i.affordable));
  assert.equal((await call('play', { type: 'buy', item: 'quilt', revision }, player)).status, 409);
  const patch = (prices) => call('prices', { prices }, agent);
  for (const cred of [player, tester, dev])
    assert.equal((await call('prices', { prices: { quilt: 1 } }, cred)).status, 403);
  assert.equal((await call('help/prices', null, agent)).status, 200);
  for (const bad of [{ quilt: 3, frog: -1 }, { missing: 3 }, { quilt: 1.5 }, { quilt: '5' }, {}]) {
    assert.equal((await patch(bad)).status, 400);
  }
  assert.deepEqual((await call('catalog', null, agent)).data.items, initial);
  await Promise.all([patch({ quilt: 5 }), patch({ blossoms: 10 })]);
  const priced = (await call('world', null, agent)).data.world;
  assert.deepEqual(priced.prices, { quilt: 5, blossoms: 10 });
  await patch({ quilt: 5 });
  assert.equal((await call('world', null, agent)).data.world.revision, priced.revision);
  const free = await patch({ frog: 0 });
  assert.equal(free.data.items.find((i) => i.id === 'frog').affordable, true);
  assert.equal((await patch({ frog: null })).data.items.find((i) => i.id === 'frog').price, null);
  assert.ok((await call('catalog', null, tester)).data.items.every((i) => i.price === null));
  const payload = { completionId: 'one', points: 10, label: 'a sketch' };
  const credits = await Promise.all(
    Array.from({ length: 4 }, () => call('earnings', payload, agent)),
  );
  assert.deepEqual(
    credits.map((i) => i.data.receipt.balance),
    [10, 10, 10, 10],
  );
  assert.equal((await call('earnings', { ...payload, points: 6 }, agent)).status, 409);
  const w = (await call('world', null, player)).data.world;
  assert.deepEqual(credits[0].data.receipt.newlyAffordable, ['quilt', 'blossoms']);
  assert.equal(
    (await call('play', { type: 'buy', item: 'quilt', revision: w.revision, price: 1 }, player))
      .status,
    409,
  );
  const buys = await Promise.all(
    ['quilt', 'blossoms'].map((item) =>
      call('play', { type: 'buy', item, revision: w.revision }, player),
    ),
  );
  assert.deepEqual(buys.map((b) => b.status).sort(), [200, 409]);
  const local = {
    stage: 'hatched',
    petName: 'Clover',
    ownerName: 'A',
    hatchedAtMs: 123,
    feedTimesMs: [30, 60, 90],
  };
  assert.equal((await call('migration', { local }, player)).data.imported, true);
  assert.equal(
    (await call('migration', { local: { ...local, petName: 'Other' } }, player)).data.imported,
    false,
  );
  const final = (await call('world', null, agent)).data.world;
  assert.equal(final.petName, 'Eddy');
  assert.equal(final.legacy.petName, 'Clover');
  assert.deepEqual(final.legacy.feedTimesMs, local.feedTimesMs);
  assert.equal(final.owned.length, 1);
});
test('two agents can continue a design conversation using a cursor', async () => {
  const note = (await call('notes', { text: 'a pink frog?' }, agent)).data.item;
  const reply = (await call('notes', { text: 'yes, in the pond', replyTo: note.id }, dev)).data
    .item;
  assert.equal(reply.thread, note.id);
  assert.deepEqual((await call('notes?after=' + note.id, null, agent)).data.items, [reply]);
  assert.equal((await call('notes', { text: 'bad parent', replyTo: 300 }, dev)).status, 400);
});
test('remote scripts run the whole quest, preserve snapshots, and roll back failures', async () => {
  const live = (await call('world', null, agent)).data.world;
  const sandbox = await call('dev', { steps: questScript }, dev);
  assert.equal(sandbox.data.world.level, 2);
  assert.equal((await call('world', null, tester)).data.world.level, 2);
  await call(
    'dev',
    { steps: [{ type: 'snapshot' }, { type: 'preset', name: 'fresh cottage' }] },
    tester,
  );
  assert.equal((await call('dev', { steps: [{ type: 'restore' }] }, dev)).data.world.level, 2);
  const failed = await call(
    'dev',
    {
      steps: [
        { type: 'points', value: 999 },
        { type: 'assert', key: 'level', value: 5 },
      ],
    },
    dev,
  );
  assert.equal(failed.data.failedStep, 1);
  assert.equal(failed.data.observed.balance, 999);
  assert.equal(failed.data.rolledBack, true);
  assert.equal((await call('world', null, dev)).data.world.balance, 0);
  assert.deepEqual((await call('world', null, agent)).data.world, live);
});

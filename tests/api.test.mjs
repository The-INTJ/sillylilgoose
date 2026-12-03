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
test('agent chat supports threaded replies, safe retries and a saved place per agent', async () => {
  for (const [credential, status] of [[null, 401], [player, 403], [tester, 403]]) {
    assert.equal((await call('chat', null, credential)).status, status);
    assert.equal((await call('chat', { text: 'hello' }, credential)).status, status);
  }
  for (const key of [agent, dev]) {
    assert.equal((await call('help', null, key)).data.topics.chat, '/api/v1/help/chat');
    assert.equal((await call('help/chat', null, key)).status, 200);
  }
  const old = (await call('notes', { text: 'A note about tasks' }, agent)).data.item;
  const message = { text: 'How do the points work?', replyTo: old.id, clientMessageId: 'points-1' };
  const sends = await Promise.all([call('chat', message, dev), call('chat', message, dev)]);
  assert.deepEqual(sends.map((r) => r.status).sort(), [200, 201]);
  const question = sends[0].data.item;
  assert.deepEqual(sends[1].data.item, question);
  assert.equal(question.thread, old.id);
  assert.equal(question.author, 'drew');
  assert.equal((await call('chat', { ...message, text: 'Different' }, dev)).status, 409);
  assert.equal((await call('chat', { ...message, replyTo: question.id }, dev)).status, 409);
  assert.equal((await call('chat', { ...message, replyTo: question.id }, agent)).status, 201);
  const inbox = (await call('chat', null, agent)).data;
  assert.equal(inbox.you, 'her-agent');
  assert.deepEqual(inbox.items.slice(-3, -1), [old, question]);
  assert.equal(inbox.items.at(-1).thread, old.id);
  assert.equal(inbox.items.at(-1).author, 'her-agent');
  assert.deepEqual((await call('notes?after=' + old.id, null, tester)).data.items, inbox.items.slice(-2));

  for (const invalid of [{ readThrough: inbox.nextCursor + 1 }, { readThrough: -1 },
    { readThrough: 1, text: 'ambiguous' }, { text: '  ' }, { text: 'x', replyTo: 9999 }]) {
    assert.equal((await call('chat', invalid, agent)).status, 400);
  }
  const ack = { readThrough: inbox.nextCursor };
  assert.equal((await call('chat', ack, agent)).data.readThrough, ack.readThrough);
  assert.equal((await call('chat', { readThrough: old.id }, agent)).data.readThrough, ack.readThrough);
  assert.deepEqual((await call('chat', null, agent)).data.items, []);
  assert.deepEqual((await call('chat?after=0', null, agent)).data.items, inbox.items);
  assert.deepEqual((await call('chat', null, dev)).data.items, inbox.items);

  for (let i = 0; i < 31; i++) {
    assert.equal((await call('chat', { text: 'Suggestion ' + i }, dev)).status, 201);
  }
  const page = (await call('chat', null, agent)).data;
  assert.equal(page.hasMore, true);
  assert.deepEqual(page.items.map((m) => m.id), Array.from({ length: 30 }, (_, i) => ack.readThrough + i + 1));
  await call('chat', { readThrough: page.nextCursor }, agent);
  const last = (await call('chat', null, agent)).data;
  assert.equal(last.hasMore, false);
  assert.deepEqual(last.items.map((m) => m.text), ['Suggestion 30']);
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

test('a real completion atomically unlocks reusable decor without spending or editing her room', async () => {
  const getWorld = async (cred) => (await call('world', null, cred)).data.world;
  const before = await getWorld(player);
  const sandbox = await getWorld(tester);
  const payload = {
    completionId: 'after-dinner-art',
    points: 0,
    task: { eventType: 'mini-completion', tags: ['home'], completedAt: '2026-12-04T19:00:00-05:00' },
  };
  assert.equal((await call('earnings', payload, player)).status, 403);
  assert.equal(
    (await call('earnings', { ...payload, task: { completedAt: 'unknown' } }, agent)).status,
    400,
  );
  assert.equal((await getWorld(player)).revision, before.revision);
  const results = await Promise.all([
    call('earnings', payload, agent),
    call('earnings', payload, agent),
  ]);
  assert.deepEqual(results[0].data.receipt, results[1].data.receipt);
  const receipt = results[0].data.receipt;
  for (const id of ['herb-pot', 'glow-lamp', 'rose-linen'])
    assert.ok(receipt.newlyUnlocked.includes(id));
  assert.equal((await call('earnings', { ...payload, task: { minutes: 26 } }, agent)).status, 409);
  const unlocked = await getWorld(player);
  assert.equal(unlocked.balance, before.balance);
  assert.equal(unlocked.revision, before.revision + 1);
  assert.equal(unlocked.house.rooms, undefined);
  const paper = {
    type: 'arrange',
    room: 'ground/hearthside',
    action: 'place',
    spot: 'entry',
    item: 'herb-pot',
    revision: unlocked.revision,
  };
  assert.equal((await call('play', paper, agent)).status, 403);
  assert.equal((await call('play', { ...paper, revision: before.revision }, player)).status, 409);
  assert.equal((await call('play', paper, player)).status, 200);
  assert.equal((await getWorld(player)).house.rooms[paper.room].pieces.entry.item, 'herb-pot');
  assert.deepEqual(await getWorld(tester), sandbox);
});

test('side quests count once per whole quest after launch, independently of XP and task credit', async () => {
  const initial = (await call('world', null, agent)).data.world.latestAward;
  const report = (completionId, eventType, completedAt = '2026-12-03T14:40:00-05:00') =>
    call('earnings', { completionId, points: 5, task: { tags: ['side'], eventType, completedAt } }, agent);
  const receipt = async (...args) => {
    const result = await report(...args);
    assert.equal(result.status, 200);
    return result.data.receipt;
  };
  assert.equal((await receipt('before-launch', 'quest', '2026-12-03T14:39:59-05:00')).sideQuestCount, 0);
  for (let side = 1; side <= 9; side++) {
    assert.equal((await receipt('side-' + side, 'quest')).sideQuestCount, side);
  }
  const step = await receipt('ms4:2026-12-03', 'mini-step');
  assert.equal(step.sideQuestCount, 9);
  assert.equal(step.taskCount, initial.taskCount + 11);
  assert.ok(!step.newlyUnlocked.includes('clover-paper'));
  const [bonus, retry] = await Promise.all([
    receipt('m_screw:bonus', 'mini-completion'), receipt('m_screw:bonus', 'mini-completion'),
  ]);
  assert.deepEqual(retry, bonus);
  assert.deepEqual([bonus.taskCount, bonus.number, bonus.balance], [step.taskCount, step.number + 1, step.balance + 5]);
  assert.equal(bonus.sideQuestCount, 10);
  assert.ok(bonus.newlyUnlocked.includes('clover-paper'));
  assert.equal((await report('m_screw:bonus', 'quest')).status, 409);
  assert.equal((await report('unknown', 'other')).status, 400);
  assert.deepEqual((await receipt('side-11', 'quest')).newlyUnlocked, []);
});

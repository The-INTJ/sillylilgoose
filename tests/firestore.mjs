import assert from 'node:assert/strict';
import { getFirestore } from 'firebase-admin/firestore';
import { handle } from '../src/game/server/service.mjs';
import { admin } from '../src/game/server/store.mjs';
import { questScript } from '../src/game/world.mjs';
assert.equal(process.env.GOOSE_FIREBASE_PROJECT, 'demo-goose');
assert.match(process.env.FIRESTORE_EMULATOR_HOST || '', /^127\.0\.0\.1:/);
process.env.GOOSE_AGENT_KEY = 'emulator-agent';
process.env.GOOSE_DEV_KEY = 'emulator-dev';
process.env.GOOSE_LOCAL_PREVIEW = '0';
async function call(path, body, key) {
  const r = await handle(
    new Request('https://example.test/api/v1/' + path, {
      method: body ? 'POST' : 'GET',
      headers: { authorization: 'Bearer ' + key },
      body: body ? JSON.stringify(body) : undefined,
    }),
    [path],
  );
  const result = await r.json();
  assert.equal(r.status, 200, JSON.stringify(result));
  return result;
}
const report = () =>
  call(
    'earnings',
    { completionId: 'emulator-abc', points: 7, task: { eventType: 'mini-step', tags: ['home'] } },
    process.env.GOOSE_AGENT_KEY,
  );
const both = await Promise.all([report(), report()]);
assert.deepEqual(both[0].receipt, both[1].receipt);
assert.deepEqual(both[0].receipt.newlyUnlocked, ['book-shelf', 'herb-pot']);
assert.equal((await call('world', null, process.env.GOOSE_AGENT_KEY)).world.balance, 7);
assert.equal((await call('dev', { steps: questScript }, process.env.GOOSE_DEV_KEY)).world.level, 2);
const read = await getFirestore(admin(), 'goose-world')
  .collection('records')
  .doc('world-sandbox')
  .get();
assert.equal(JSON.parse(read.data().json).level, 2);
process.env.GOOSE_ROADMAP_PREVIEW = '1';
for (const completionId of ['emulator-abc', 'sandbox-second']) {
  await call('earnings', { completionId, points: 2 }, process.env.GOOSE_DEV_KEY);
}
const milestone = () => call('earnings', { completionId: 'sandbox-third', points: 0, task: { tags: ['home'] } }, process.env.GOOSE_DEV_KEY);
const [original, retry] = await Promise.all([milestone(), milestone()]);
assert.deepEqual(original.receipt, retry.receipt);
assert.deepEqual(original.receipt.regions.map((r) => r.id), ['meadow']);
assert.equal((await call('world', null, process.env.GOOSE_DEV_KEY)).world.level, 3);
assert.equal((await call('world', null, process.env.GOOSE_AGENT_KEY)).world.balance, 7);
const denied = await fetch(
  'http://' +
    process.env.FIRESTORE_EMULATOR_HOST +
    '/v1/projects/demo-goose/databases/goose-world/documents/records/world-sandbox',
);
assert.equal(denied.status, 403, 'the private database must deny direct client reads');
console.log(
  'Firestore transactions, named database, sandbox playback and direct client denial passed.',
);

import test from 'node:test';
import assert from 'node:assert/strict';
import { freshWorld, applyAction, displayed, spots, preset } from '../src/game/world.mjs';
import { startDrag, sampleDrag } from '../src/game/dragon-touch.mjs';

test('steering up stays grounded, and a fast up-and-back flick jumps once from the current heading', () => {
  const drag = startDrag(50, 100, 0);
  for (let i = 1; i <= 20; i++) {
    const result = sampleDrag(drag, 50, 100 - i * 2, i * 16);
    assert.equal(result.jump, false);
  }
  const out = sampleDrag(drag, 50, 24, 350);
  assert.equal(out.jump, false);
  const back = sampleDrag(drag, 50, 60, 385);
  assert.equal(back.jump, true);
  assert.ok(back.z < -0.8);
  assert.equal(sampleDrag(drag, 50, 60, 405).jump, false);
  const held = startDrag(10, 80, 0);
  assert.equal(sampleDrag(held, 10, 40, 40).jump, false);
  assert.equal(sampleDrag(held, 10, 40, 340).jump, false);
  assert.equal(sampleDrag(held, 10, 80, 380).jump, false);
});
test('hearth actions require proximity, remember the flame and need heat to warm toes', () => {
  const start = freshWorld();
  const hearth = (option) => ({ type: 'interact', target: 'hearth', option });
  assert.throws(() => applyAction(start, hearth('extinguish')), /closer/);
  start.pos = spots.cottage.hearth;
  const cold = applyAction(start, hearth('extinguish')).world;
  assert.equal(cold.hearthLit, false);
  assert.throws(() => applyAction(cold, hearth('warm')), /light/);
  assert.match(
    applyAction(applyAction(cold, hearth('light')).world, hearth('warm')).message,
    /warm/,
  );
});
test('legacy upgrades stay displayed until stored, with ownership and balance preserved', () => {
  const s = freshWorld();
  delete s.equipped;
  s.owned = ['quilt', 'blossoms'];
  assert.equal(displayed(s, 'quilt'), true);
  const change = (w, item, show) => applyAction(w, { type: 'decorate', item, show }).world;
  const packed = change(s, 'quilt', false);
  assert.equal(displayed(packed, 'quilt'), false);
  assert.equal(displayed(packed, 'blossoms'), true);
  assert.deepEqual(packed.owned, s.owned);
  assert.equal(change(packed, 'quilt', true).balance, s.balance);
  assert.throws(() => change(s, 'frog', true), /collect/);
});
test('first lily visitor is greeted once, independent of extra beds and lavender neighbor', () => {
  const s = preset('pond ready');
  s.inventory.beds = 2;
  s.balance = 18;
  s.prices = { frog: 18 };
  const lily = { type: 'interact', target: 'water' };
  const first = applyAction(s, lily).world;
  const met = applyAction(first, { type: 'greet', frog: 'lily' }).world;
  const again = applyAction(met, lily).world;
  assert.deepEqual(again.frogInvites, []);
  assert.deepEqual(applyAction(again, { type: 'buy', item: 'frog' }).world.frogInvites, [
    'lavender',
  ]);
});

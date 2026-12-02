import assert from 'node:assert/strict';
import test from 'node:test';
import { advanceMoment, bookPose, createMoment } from '../src/game/ambient.mjs';
import { freshWorld, applyAction, devAction, spots } from '../src/game/world.mjs';
import atlas from '../src/game/sound-atlas.json' with { type: 'json' };

test('idle countdown uses visible, uninterrupted rest and the book clears its neighbors before spinning', () => {
  for (const pick of [0, 0.5, 1]) {
    const clock = createMoment(),
      delay = 30 + 15 * pick;
    const tick = (mode, seconds) => advanceMoment(clock, 'dragon', mode, seconds, 0, () => pick);
    tick('awake', delay - 1);
    assert.equal(clock.started, false);
    tick(null, 1);
    tick('awake', delay - 1);
    tick('awake', 0);
    assert.equal(clock.started, false);
    tick('awake', 1);
    assert.equal(clock.started, true);
    tick(null, 0.1);
    assert.equal(clock.age, null);
  }
  const clock = createMoment();
  advanceMoment(clock, 'book', 'shelf', 179);
  assert.equal(clock.started, false);
  advanceMoment(clock, 'book', 'shelf', 1);
  assert.equal(clock.started, true);
  assert.deepEqual(bookPose(0), { up: 0, forward: 0, turn: 0 });
  assert.ok(bookPose(0.5).up > 0.6 && bookPose(0.5).turn > 0);
  assert.equal(bookPose(1).up, 0);
  assert.equal(bookPose(1).forward, 0);
  advanceMoment(clock, 'book', 'shelf', 0.1, 1);
  assert.equal(clock.started, true);
  advanceMoment(clock, 'book', 'shelf', 0.1, 1);
  assert.equal(clock.started, false);
});
test('successful actions cue their own sounds, and the sandbox can preview only residents in the room', () => {
  const w = freshWorld();
  w.pos = spots.cottage.hearth;
  for (const [option, cue] of [
    ['light', 'ignite'],
    ['extinguish', 'douse'],
    ['warm', 'warm'],
  ]) {
    const e = applyAction(w, { type: 'interact', target: 'hearth', option }).world.events.at(-1);
    assert.equal(e.sound, cue);
    assert.ok(atlas[e.sound]);
  }
  assert.throws(() => devAction(w, { type: 'ambience', target: 'frog' }), /resident frog/);
  const result = devAction(w, { type: 'ambience', target: 'book' }).world;
  assert.equal(result.events.at(-1).target, 'book');
  assert.equal(result.pose, w.pose);
  assert.deepEqual(result.inventory, w.inventory);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { applyAction, freshWorld, restoreWorld, spots } from '../src/game/world.mjs';
import {
  WALK_SPEED,
  clearSegment,
  moveAlong,
  pathTo,
  recordStep,
  sampleJump,
  jumpDuration,
} from '../src/game/navigation.mjs';
import { experienceFor, pondConnected } from '../src/game/experience.mjs';

test('continuous diagonal speed is frame-independent and checkpoints preserve the path', () => {
  for (const fps of [30, 60, 120]) {
    const w = freshWorld();
    w.pos = [0, 0];
    let pos = w.pos;
    const points = [];
    for (let frame = 0; frame < fps / 2; frame++) {
      const next = moveAlong('cottage', pos, [1, 1], 1 / fps, true);
      recordStep(points, pos, next, 'cottage', true);
      pos = next;
    }
    assert.ok(Math.abs(Math.hypot(...pos) - WALK_SPEED / 2) < 0.000001);
    assert.equal(points.length, 2);
    const saved = applyAction(w, { type: 'move', area: 'cottage', points }).world;
    assert.deepEqual(saved.pos, pos);
    assert.ok(pathTo('cottage', saved.pos, spots.cottage.upstairs));
  }
  assert.equal(clearSegment('pond', [0.5, -1], [4.5, -1]), false);
  assert.equal(clearSegment('cottage', [-3, 2], [-4, 2]), false);
});
test('obstacle routes break lattice ties by lower x then lower z', () => {
  const start = [-1.875, -2.125];
  const dest = [4.5, 0];
  assert.equal(clearSegment('cottage', start, dest), false);
  assert.deepEqual(pathTo('cottage', start, dest)[0], [-2, -2.25]);
});

test('obstacle routes use the closest reachable cell when the nearest cell is blocked', () => {
  const start = [-4.25, 0.9375];
  const dest = [-2.6, 2];
  assert.equal(clearSegment('cottage', start, [-4.25, 1]), false);
  assert.deepEqual(pathTo('cottage', start, dest)[0], [-4.25, 0.75]);
});

test('jump winds up, rises, falls and lands exactly at ground level', () => {
  assert.equal(sampleJump(0).pose, 'takeoff');
  assert.ok(sampleJump(0.4).height > sampleJump(0.2).height);
  assert.ok(sampleJump(0.4).height > sampleJump(0.75).height);
  assert.deepEqual(sampleJump(jumpDuration - 0.02), { pose: 'land', height: 0 });
  assert.deepEqual(sampleJump(jumpDuration), { pose: null, height: 0 });
  assert.equal(sampleJump(0.83, 0.78, 0.03).pose, 'airborne');
  assert.equal(sampleJump(0.83, 0.03, 0.78).height, 0);
});
test('Eddy keeps legacy history, receipts and permissions on existing saves', () => {
  const w = freshWorld();
  assert.equal(w.petName, 'Eddy');
  assert.equal(pondConnected(w), false);
  for (const petName of ['little dragon', 'little frog', 'Mint']) {
    const saved = { ...w, petName, nameChosen: true, balance: 12, legacy: { petName: 'Clover' } };
    assert.deepEqual(restoreWorld(saved), { ...saved, petName: 'Eddy' });
  }
  assert.equal(pondConnected({ ...w, latestAward: { id: 'old' } }), true);
  assert.ok(!experienceFor('player').panels.includes('journal'));
  assert.ok(experienceFor('tester').panels.includes('journal'));
  assert.throws(() => applyAction(w, { type: 'name', name: 'New' }), /His name is Eddy/);
  const door = { ...w, pos: spots.cottage.door };
  assert.throws(() => applyAction(door, { type: 'interact', target: 'door' }), /connect Claude/);
  assert.equal(
    applyAction({ ...door, agentConnected: true }, { type: 'interact', target: 'door' }).world.area,
    'pond',
  );
});

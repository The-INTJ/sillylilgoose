import test from 'node:test';
import assert from 'node:assert/strict';
import { devAction, freshWorld, pathTo, questScript, spots, walkable } from '../src/game/world.mjs';

test('the first lily is playable with zero points and can be repeated', () => {
  let w = freshWorld();
  for (const cmd of questScript) w = devAction(w, cmd, null, 100).world;
  assert.equal(w.level, 2);
  assert.equal(w.bedsPlaced, 1);
  assert.equal(w.balance, 0);
  assert.equal(w.inventory.seeds, 1);
  assert.equal(w.inventory.reeds, 0);
  assert.equal(w.inventory.moonbells, 0);
});
test('every place has a reachable approach and blocked destinations stay blocked', () => {
  for (const [area, places] of Object.entries(spots)) {
    for (const pos of Object.values(places))
      assert.ok(pathTo(area, places.door, pos).every((p) => walkable(area, ...p)));
  }
  assert.equal(pathTo('pond', [-4.5, 0], [2.5, -1.5]), null);
  assert.equal(walkable('pond', 4.3, 2.05), false);
  assert.equal(pathTo('cottage', [0, 0], [Infinity, 0]), null);
  assert.throws(
    () => devAction(freshWorld(), { type: 'interact', target: 'bench' }, null, 0),
    /walk closer/,
  );
});

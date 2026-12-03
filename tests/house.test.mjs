import test from 'node:test';
import assert from 'node:assert/strict';
import { applyAction, freshWorld, spots } from '../src/game/world.mjs';
import { clearSegment, moveAlong, pathTo } from '../src/game/navigation.mjs';
import {
  rooms,
  roomForArea,
  roomLayout,
  awardHouseRewards,
  houseCatalog,
  furnitureObstacles,
} from '../src/game/house.mjs';
import { completionTask } from '../src/game/server/completion-task.mjs';

test('time and tag rules use the reported completion, including the local evening boundary', () => {
  const world = freshWorld();
  const task = (hour, eventType) =>
    completionTask({
      eventType,
      completedAt: '2026-01-03T' + hour + ':59:00-08:00',
    });
  assert.deepEqual(awardHouseRewards(world, { taskCount: 1 }, task('17', 'mini-step')), ['book-shelf']);
  assert.deepEqual(awardHouseRewards(world, { taskCount: 1 }, task('18', 'mini-completion')), ['glow-lamp', 'rose-linen']);
  assert.deepEqual(awardHouseRewards(world, { taskCount: 3, sideQuestCount: 10 }, completionTask({ tags: ['home'] })), [
    'herb-pot',
    'clover-paper',
    'plum-paper',
  ]);
  assert.deepEqual(awardHouseRewards(world, { taskCount: 4 }, task('21', 'quest')), []);
  const oldSave = { latestAward: { number: 7 } };
  assert.equal(houseCatalog(oldSave).find((i) => i.id === 'plum-paper').unlocked, true);
  for (const bad of [
    {},
    { minutes: -1 },
    { minutes: '30' },
    { tags: 'home' },
    { tags: [null] },
    { completedAt: '2026-02-30T19:00:00Z' },
    { completedAt: '2026-01-03T19:00:00' },
  ])
    assert.throws(() => completionTask(bad));
});

test('layouts enforce ownership and surface compatibility and stay local to each registered room', () => {
  let world = freshWorld();
  const home = roomForArea(world.area);
  const arrange = (action, fields, room = home) => {
    world = applyAction(world, { type: 'arrange', action, room: room.id, ...fields }).world;
  };
  const seat = { spot: 'entry', item: 'oak-chair' };
  const place = (fields) => arrange('place', fields);
  assert.deepEqual(roomLayout(world, home).pieces, {});
  assert.throws(() => place({ ...seat, item: 'herb-pot' }), /locked/);
  assert.throws(() => place({ ...seat, spot: 'studio' }), /compatible/);
  assert.throws(() => place({ ...seat, spot: '__proto__' }), /spot/);
  place(seat);
  assert.throws(() => place(seat), /occupied/);
  place({ ...seat, spot: 'stair-side' });
  assert.throws(() => arrange('move', { spot: 'entry', to: 'stair-side' }), /occupied/);
  assert.throws(() => arrange('move', { spot: 'entry', to: 'studio' }), /compatible/);
  assert.throws(() => arrange('finish', { spot: 'entry', item: 'rose-linen' }), /locked/);
  awardHouseRewards(world, { taskCount: 1 }, completionTask({ eventType: 'mini-completion' }));
  arrange('finish', { spot: 'entry', item: 'rose-linen' });
  arrange('rotate', seat);
  arrange('move', { spot: 'entry', to: 'rug-side' });
  const pieces = roomLayout(world, home).pieces;
  assert.deepEqual(pieces['rug-side'], { item: 'oak-chair', turn: 1, finish: 'rose-linen' });
  assert.equal(pieces.entry, undefined);
  assert.equal(pieces['stair-side'].finish, null);
  arrange('paper', { item: 'stripe-paper' });
  place({ spot: 'studio', item: 'book-shelf' });
  assert.throws(() => arrange('rotate', { spot: 'studio' }), /floor/);
  assert.throws(() => arrange('finish', { spot: 'studio', item: 'rose-linen' }), /upholstery/);

  const loft = { ...home, id: 'upper/loft', floor: 'upper floor', area: 'loft' };
  rooms.push(loft);
  try {
    assert.throws(() => arrange('place', seat, loft), /visit/);
    world.area = 'loft';
    assert.equal(roomForArea(world.area), loft);
    arrange('place', seat, loft);
    assert.deepEqual(roomLayout(world, loft), {
      wallpaper: null,
      pieces: { entry: { item: 'oak-chair', turn: 0, finish: null } },
    });
    assert.equal(roomLayout(world, home).wallpaper, 'stripe-paper');
    assert.equal(roomLayout(world, home).pieces['rug-side'].finish, 'rose-linen');
  } finally {
    rooms.pop();
  }
  world.area = 'cottage';
  arrange('remove', { spot: 'studio' });
  arrange('paper', { item: null });
  assert.equal(roomLayout(world, home).wallpaper, null);
  assert.equal(roomLayout(world, home).pieces.studio, undefined);
});

test('steering and checkpoints respect placed furniture and a full cottage keeps every quest reachable', () => {
  let world = freshWorld();
  const room = roomForArea(world.area);
  const place = (spot) => ({
    type: 'arrange',
    room: room.id,
    action: 'place',
    spot,
    item: 'oak-chair',
  });
  assert.throws(() => applyAction({ ...world, pos: [0, 0.69] }, place('rug-1-1')), /walk clear/);
  for (const spot of room.spots.filter((s) => s.kind === 'floor')) {
    world = applyAction(world, place(spot.id)).world;
  }
  const obstacles = furnitureObstacles(world);
  for (const approach of Object.values(spots.cottage)) {
    assert.ok(
      pathTo('cottage', spots.cottage.door, approach, true, obstacles),
      'reach ' + approach,
    );
  }
  assert.equal(clearSegment('cottage', [0, 2.1], [0, 0.7], true, obstacles), false);
  assert.deepEqual(moveAlong('cottage', [0, 1.34], [0, -1], 0.05, true, obstacles), [0, 1.34]);
  assert.throws(
    () =>
      applyAction(
        { ...world, pos: [0, 2.1] },
        {
          type: 'move',
          area: 'cottage',
          points: [
            [0, 2.1],
            [0, 0.7],
          ],
        },
      ),
    /blocked/,
  );
});

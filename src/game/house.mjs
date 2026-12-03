import { regionOpen, glazes, taskCount } from './regions.mjs';
import { requireThat } from './validation.mjs';
import surfaces from './scene-surfaces.json' with { type: 'json' };

// Addresses stay stable when a floor gets another room. Each room owns its mount geometry.
const floor = (id, name, x, z, height = surfaces.topSurfaces.boards) => ({
  id,
  name,
  kind: 'floor',
  position: [x, height, z],
});
const wall = (id, name, x, y) => ({
  id,
  name,
  kind: 'wall',
  position: [x, y, surfaces.wallFace + 0.04],
});
export const rooms = [
  {
    id: 'ground/hearthside',
    floor: 'ground floor',
    name: 'hearthside cottage',
    area: 'cottage',
    wallpaper: { position: [0, 1.35, surfaces.wallFace + 0.03], size: [10.38, 2.18] },
    spots: [
      wall('book-nook', 'below the bookcase', -4.05, 0.87),
      wall('studio', 'above the workbench', 3.45, 1.88),
      wall('east-wall', 'east wall', 4.55, 1.88),
      floor('west-window', 'west window', -1.65, -2.99),
      floor('east-window', 'east window', 1.58, -2.99),
      ...[-0.69, 0.69].flatMap((z, row) =>
        [-1.34, 0, 1.34].map((x, col) =>
          floor(
            'rug-' + row + '-' + col,
            ['hearth', 'front'][row] + ' rug · ' + ['left', 'center', 'right'][col],
            x,
            // Eddy approaches the hearth from the middle of the back row.
            row === 0 && col === 1 ? -0.35 : z,
            surfaces.topSurfaces.rugField + 0.003,
          ),
        ),
      ),
      floor('stair-side', 'beside the stairs', -2.65, 3.12),
      floor('rug-side', 'in front of the rug', -0.75, 3.12),
      floor('fireside', 'front sitting nook', 1.15, 3.12),
      floor('entry', 'entry corner', 3.05, 3.12),
    ],
  },
];

export const furnishings = [
  { id: 'moth-paper', name: 'mothwing wallpaper', kind: 'wallpaper', region: 'meadow',
    texture: '/game/mothwing.png', hint: 'open lantern meadow' },
  { id: 'brook-vase', name: 'brookside vase', kind: 'floor', region: 'brook', model: 'vase',
    hint: 'open pebblebrook' },
  {
    id: 'oak-chair',
    name: 'honeywood chair',
    kind: 'floor',
    sample: '/game/oak-chair.webp',
    model: 'chair',
  },
  {
    id: 'lily-print',
    name: 'water lily study',
    kind: 'wall',
    texture: '/game/water-lily-study.webp',
    model: 'painting',
  },
  {
    id: 'stripe-paper',
    name: 'buttercup ticking',
    kind: 'wallpaper',
    texture: '/game/stripe-paper.png',
  },
  {
    id: 'book-shelf',
    name: 'story shelf',
    kind: 'wall',
    sample: '/game/book-shelf.webp',
    model: 'shelf',
    rule: { count: 1 },
    hint: 'finish one task',
  },
  {
    id: 'herb-pot',
    name: 'potted sage',
    kind: 'floor',
    sample: '/game/herb-pot.webp',
    model: 'plant',
    rule: { tag: 'home' },
    hint: 'finish a home task',
  },
  {
    id: 'glow-lamp',
    name: 'evening lantern',
    kind: 'floor',
    sample: '/game/glow-lamp.webp',
    model: 'lamp',
    rule: { evening: true },
    hint: 'finish a task from 6 pm to midnight',
  },
  {
    id: 'rose-linen',
    name: 'rose linen',
    kind: 'upholstery',
    model: 'chair',
    colors: ['#c97781', '#784859'],
    rule: { eventType: 'mini-completion' },
    hint: 'finish a mini quest',
  },
  {
    id: 'clover-paper',
    name: 'clover sprigs',
    kind: 'wallpaper',
    texture: '/game/clover-paper.png',
    rule: { sideQuestCount: 10 },
    hint: 'finish ten side quests',
  },
  {
    id: 'plum-paper',
    name: 'twilight lattice',
    kind: 'wallpaper',
    texture: '/game/plum-paper.png',
    rule: { count: 3 },
    hint: 'finish three tasks',
  },
];
export const furnishing = (id) => furnishings.find((item) => item.id === id);
export const roomForArea = (area) => rooms.find((room) => room.area === area);
export function roomSections(room) {
  return ['floor', 'wall', 'wallpaper'].filter((kind) =>
    kind === 'wallpaper' ? room.wallpaper : room.spots.some((spot) => spot.kind === kind),
  );
}
export function roomSelection(room, previous) {
  if (!room) return null;
  const sections = roomSections(room);
  const section = sections.includes(previous.section) ? previous.section : sections[0];
  const spots = room.spots.filter((spot) => spot.kind === section);
  return { section, spot: (spots.find((spot) => spot.id === previous.spot) ?? spots[0])?.id };
}
export const available = (world, item) =>
  item.region ? regionOpen(world, item.region) : !item.rule ||
  (item.rule.count && taskCount(world) >= item.rule.count) ||
  (world.house?.unlocked ?? []).includes(item.id);
export function roomLayout(world, room) {
  const layout = world.house?.rooms?.[room.id] ?? { wallpaper: null, pieces: {} };
  if (world.roadmapPreview) return layout;
  const visible = (id) => !furnishing(id)?.region;
  return { ...layout, wallpaper: visible(layout.wallpaper) ? layout.wallpaper : null,
    pieces: Object.fromEntries(Object.entries(layout.pieces).filter(([, piece]) => visible(piece.item))) };
}
export const furnitureClearance = 0.62;
export function furnitureObstacles(world) {
  const room = roomForArea(world?.area);
  if (!room) return [];
  const { pieces } = roomLayout(world, room);
  return room.spots
    .filter((spot) => spot.kind === 'floor' && pieces[spot.id])
    .map(({ position: [x, , z] }) => [x, z]);
}
function checkVacant(world, layout, spot) {
  const existing = furnishing(layout.pieces[spot.id]?.item);
  requireThat(!existing || (existing.region && !world.roadmapPreview), 'this spot is occupied', 409);
  if (spot.kind === 'floor') {
    const [x, , z] = spot.position;
    requireThat(
      Math.hypot(world.pos[0] - x, world.pos[1] - z) >= furnitureClearance,
      'walk clear of this spot first',
      409,
    );
  }
}
export function houseCatalog(world) {
  return furnishings.filter((item) => !item.region || world.roadmapPreview).map((item) => ({ ...item, unlocked: available(world, item) }));
}

export function awardHouseRewards(world, progress, task) {
  const hour = task?.completedAt ? Number(task.completedAt.slice(11, 13)) : null;
  const unlocked = furnishings
    .filter((item) => {
      if (item.region || available(world, item)) return false;
      const { count, tag, eventType, sideQuestCount, evening } = item.rule;
      return (
        (!count || progress.taskCount >= count) &&
        (!tag || task?.tags.includes(tag)) &&
        (!eventType || task?.eventType === eventType) &&
        (!sideQuestCount || progress.sideQuestCount >= sideQuestCount) &&
        (!evening || hour >= 18)
      );
    })
    .map((item) => item.id);
  if (unlocked.length) {
    world.house ??= {};
    world.house.unlocked = [...(world.house.unlocked ?? []), ...unlocked];
  }
  return unlocked;
}

// Called on the transaction's private world copy. A spot is also the stable handle for its piece.
export function arrange(world, cmd) {
  const room = rooms.find((r) => r.id === cmd.room);
  requireThat(room && world.area === room.area, 'visit this room to decorate it', 409);
  world.house ??= {};
  world.house.rooms ??= {};
  const layout = (world.house.rooms[room.id] ??= { wallpaper: null, pieces: {} });
  const item = furnishing(cmd.item);
  const checkItem = (kind) => {
    requireThat(item && item.kind === kind, 'choose a compatible decoration');
    requireThat(available(world, item), 'this decoration is still locked', 409);
  };
  if (cmd.action === 'paper') {
    requireThat(room.wallpaper, 'this room has no wallpaper surface');
    if (cmd.item !== null) checkItem('wallpaper');
    layout.wallpaper = cmd.item;
    return 'walls refreshed';
  }
  const spot = room.spots.find((s) => s.id === cmd.spot);
  requireThat(spot, 'choose a spot in this room');
  const piece = layout.pieces[spot.id];
  if (cmd.action === 'place') {
    checkItem(spot.kind);
    checkVacant(world, layout, spot);
    layout.pieces[spot.id] = { item: item.id, turn: 0, finish: null };
    return item.name + ' placed';
  }
  requireThat(piece && available(world, furnishing(piece.item)), 'this spot is empty', 409);
  switch (cmd.action) {
    case 'move': {
      const target = room.spots.find((s) => s.id === cmd.to && s.kind === spot.kind);
      requireThat(target, 'choose a compatible spot in this room');
      checkVacant(world, layout, target);
      layout.pieces[target.id] = piece;
      delete layout.pieces[spot.id];
      return 'moved to ' + target.name;
    }
    case 'rotate':
      requireThat(spot.kind === 'floor', 'only floor furniture can turn');
      piece.turn = (piece.turn + 1) % 4;
      return 'turned a quarter turn';
    case 'glaze':
      requireThat(piece.item === 'brook-vase' && (cmd.item === null || Object.hasOwn(glazes, cmd.item)), 'choose a vase glaze');
      piece.finish = cmd.item;
      return 'vase reglazed';
    case 'finish':
      requireThat(furnishing(piece.item)?.model === 'chair', 'this piece has no upholstery');
      if (cmd.item !== null) {
        checkItem('upholstery');
        requireThat(item.model === furnishing(piece.item).model, 'choose a compatible fabric');
      }
      piece.finish = cmd.item;
      return 'fabric changed';
    case 'remove':
      delete layout.pieces[spot.id];
      return 'tucked away';
    default:
      requireThat(false, 'unknown decorating action');
  }
}

import { regions, regionFor, regionOpen, roadmapLevel, hearthTiles } from './regions.mjs';
import { ambientActors } from './ambient.mjs';
import { arrange, available, furnishing, furnitureObstacles } from './house.mjs';
import { Problem, requireThat } from './validation.mjs';
export { Problem, requireThat } from './validation.mjs';
import pondGates from './pond-gates.json' with { type: 'json' };
import { clearSegment, pathTo, validPosition, walkable } from './navigation.mjs';
export { pathTo, walkable } from './navigation.mjs';
import { PLAYER_NAME, pondConnected } from './experience.mjs';
export const catalog = [
  {
    id: 'quilt',
    name: 'peach picnic quilt',
    slot: 'bedding',
    thumbnail: '/game/peach-quilt.webp',
    description: 'two stitched peaches on soft gingham',
    area: 'cottage',
  },
  {
    id: 'beret',
    name: 'lily-pad beret',
    slot: 'head',
    wearable: true,
    thumbnail: '/game/beret.webp',
    description: 'a veined lily pad with a little blossom',
    area: 'player',
  },
  {
    id: 'kerchief',
    name: 'berry kerchief',
    slot: 'neck',
    wearable: true,
    thumbnail: '/game/kerchief.webp',
    description: 'a coral neckerchief with buttercream stitching',
    area: 'player',
  },
  {
    id: 'blossoms',
    name: 'peach pond blossoms',
    slot: 'flowers',
    description: 'a cluster of flowers at the water’s edge',
    area: 'pond',
  },
  {
    id: 'frog',
    name: 'lavender tree frog',
    slot: 'neighbor',
    description: 'a second little neighbor for your pond',
    area: 'pond',
  },
];
export const decorSlots = {
  head: 'hats',
  neck: 'neckwear',
  bedding: 'bed linens',
  flowers: 'pond flowers',
  neighbor: 'pond neighbors',
};
// Existing saves displayed every purchased decoration. Preserve that appearance until changed.
export function outfit(s) {
  if (s.equipped) return s.equipped;
  return Object.fromEntries(
    catalog.filter((i) => s.owned.includes(i.id)).map((i) => [i.slot, i.id]),
  );
}
export const displayed = (s, id) => Object.values(outfit(s)).includes(id);
export function equipLabel(world, item) {
  if (item.wearable) return displayed(world, item.id) ? 'take off' : 'wear';
  return displayed(world, item.id) ? 'put away' : 'display';
}
export function catalogFor(world) {
  return catalog.map((item) => {
    const price = world.prices?.[item.id] ?? null;
    return {
      ...item,
      price,
      owned: world.owned.includes(item.id),
      displayed: displayed(world, item.id),
      affordable: price !== null && world.balance >= price,
    };
  });
}
export function setPrices(world, prices) {
  requireThat(
    prices &&
      typeof prices === 'object' &&
      !Array.isArray(prices) &&
      Object.keys(prices).length > 0,
    'send a prices object with at least one catalog item',
  );
  const next = { ...world.prices };
  let changed = false;
  for (const [id, price] of Object.entries(prices)) {
    requireThat(
      catalog.some((item) => item.id === id),
      'unknown catalog item',
    );
    requireThat(
      price === null || (Number.isSafeInteger(price) && price >= 0),
      'each price must be a nonnegative whole number of points or null',
    );
    if ((next[id] ?? null) !== price) {
      changed = true;
      if (price === null) delete next[id];
      else next[id] = price;
    }
  }
  return changed ? { ...world, prices: next, revision: world.revision + 1 } : world;
}
function placeUpgrade(s, item) {
  s.equipped = { ...outfit(s), [item.slot]: item.id };
  if (!s.owned.includes(item.id)) {
    s.owned.push(item.id);
    if (item.id === 'frog') (s.frogInvites ??= []).push('lavender');
  }
}
export const roadmap = [
  {
    level: 2,
    name: 'the first lily',
    area: 'little lantern pond',
    status: 'playable',
    goal: 'grow a moonbell and weave a floating bed for a frog',
    reward: 'lily-bed recipe and a resident frog',
  },
  {
    level: 3,
    name: 'lantern meadow',
    status: 'planned',
    goal: 'a real-life task milestone opens the lantern meadow',
    reward: 'visit the moths at dusk or try mothwing wallpaper in the cottage',
  },
  {
    level: 4,
    name: 'pebblebrook',
    status: 'planned',
    goal: 'a later task milestone opens the brookside pottery',
    reward: 'watch the lily pads bob or choose a glaze for a cottage vase',
  },
  {
    level: 5,
    name: 'cinder hollow',
    status: 'planned',
    goal: 'a later task milestone opens cinder hollow',
    reward: 'meet the emberling, try its ember-colored look on Eddy, or choose hearth tiles',
  },
];
export function roadmapFor(world) {
  if (!world.roadmapPreview) return roadmap;
  return roadmap.map((entry) => {
    const region = regions.find((r) => r.level === entry.level);
    return region ? { ...entry, area: region.id, tasks: region.tasks, status: regionOpen(world, region.id) ? 'open' : 'task milestone' } : entry;
  });
}
export const spots = {
  ...Object.fromEntries(regions.map((r) => [r.id, { door: [-3.7, 0.8], [r.spot]: [1.1, -0.5] }])),
  cottage: {
    quilt: [-3.5, 0],
    hearth: [0, -1.1],
    bench: [3, -0.5],
    mail: [3.25, 1],
    door: [4.5, 0],
    upstairs: [-2.6, 2],
  },
  pond: {
    door: [-4.5, 0],
    garden: [-2.5, -0.35],
    reeds: [1.5, 1.24],
    water: [2.75, 1.21],
    ...Object.fromEntries(Object.entries(pondGates).map(([id, gate]) => [id, gate.approach])),
  },
};
export const labels = {
  ...Object.fromEntries(regions.map((r) => [r.spot, r.label])),
  quilt: 'quilt',
  upstairs: 'upstairs',
  hearth: 'hearth',
  bench: 'workbench',
  mail: 'letters',
  door: 'doorway',
  garden: 'garden',
  reeds: 'reeds',
  water: 'lily pond',
  ...Object.fromEntries(Object.entries(pondGates).map(([id, gate]) => [id, gate.label])),
};

export function freshWorld() {
  return {
    version: 1,
    petName: PLAYER_NAME,
    ownerName: null,
    legacy: null,
    area: 'cottage',
    pos: [-3.5, 0],
    pose: 'sleep',
    balance: 0,
    prices: {},
    owned: [],
    equipped: {},
    hearthLit: true,
    frogInvites: [],
    inventory: { seeds: 1, reeds: 0, moonbells: 0, beds: 0 },
    crop: 'empty',
    readyAt: 0,
    bedsPlaced: 0,
    level: 1,
    pets: 0,
    latestAward: null,
    seenAward: null,
    clockOffset: 0,
    collisions: true,
    showGrid: false,
    revision: 0,
    events: [],
  };
}
export const near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) <= 0.82;
// Older saves and sandbox snapshots may carry a custom pet name. Keep the
// original hatch record as history while giving the playable frog his own identity.
export function restoreWorld(saved, preview = false) {
  let world = { ...saved, petName: PLAYER_NAME };
  if (preview) {
    world.roadmapPreview = true;
    world.lilySettled = saved.lilySettled ?? saved.level === 2;
    world.level = roadmapLevel(world);
  } else {
    delete world.roadmapPreview;
    if (world.lilySettled !== undefined) world.level = world.lilySettled ? 2 : 1;
  }
  if (regionFor(world.area) && !regionOpen(world, world.area)) {
    world = { ...world, area: 'pond', pos: [...spots.pond.door], pose: 'idle', events: [], revision: world.revision + 1 };
  } else if (Boolean(saved.roadmapPreview) !== preview) {
    world.events = [];
  }
  return fitToMap(world);
}
export function fitToMap(w) {
  if (walkable(w.area, ...w.pos, w.collisions, furnitureObstacles(w))) return w;
  const nearest = Object.values(spots[w.area]).reduce((a, b) =>
    Math.hypot(a[0] - w.pos[0], a[1] - w.pos[1]) < Math.hypot(b[0] - w.pos[0], b[1] - w.pos[1])
      ? a
      : b,
  );
  return { ...w, pos: [...nearest], pose: 'idle', events: [] };
}
export const isRipe = (s, at) => s.crop === 'watered' && at + s.clockOffset >= s.readyAt;
export function objective(s, at = Date.now()) {
  if (s.lilySettled ?? s.level >= 2) return 'your frog has settled in. visit whenever you like.';
  if (s.bedsPlaced) return 'pet the frog at the lily pond';
  if (s.inventory.beds) return 'float the lily bed at the pond';
  if (s.inventory.moonbells && s.inventory.reeds)
    return 'weave a lily bed at the cottage workbench';
  if (s.inventory.moonbells) return 'gather fallen reeds beside the pond';
  if (s.crop === 'empty') return 'plant a moonbell in the pond garden';
  if (s.crop === 'planted') return 'water your moonbell';
  if (isRipe(s, at)) return 'pick your moonbell from the garden';
  return s.inventory.reeds
    ? 'check back when the moonbell opens'
    : 'gather reeds while the moonbell grows';
}
export function verb(s, target, at = Date.now()) {
  const region = regionFor(s.area);
  if (region && target === region.spot) return region.action;
  if (region && target === 'door') return 'return home';
  const destination = regions.find((r) => r.gate === target);
  if (destination && regionOpen(s, destination.id)) return 'visit ' + destination.name;
  if (Object.hasOwn(pondGates, target)) return 'read gate sign';
  if (target === 'door') return s.area === 'pond' ? 'enter cottage' : 'visit pond';
  if (target === 'garden')
    return s.crop === 'empty'
      ? 'plant seed'
      : s.crop === 'planted'
        ? 'water sprout'
        : isRipe(s, at)
          ? 'pick moonbell'
          : 'check sprout';
  if (target === 'water')
    return s.inventory.beds
      ? 'float lily bed'
      : s.bedsPlaced || displayed(s, 'frog')
        ? 'pet frog'
        : 'watch the water';
  return {
    quilt: 'curl up',
    upstairs: 'look upstairs',
    hearth: s.hearthLit === false ? 'light fire' : 'warm toes',
    bench: 'weave lily bed',
    reeds: 'gather reeds',
    mail: 'read letters',
  }[target];
}
function interact(s, target, now, option) {
  const spot = spots[s.area][target];
  requireThat(spot && near(s.pos, spot), 'walk closer first', 409);
  const bag = s.inventory;
  s.pose = 'nuzzle';
  const region = regionFor(s.area);
  if (region && target === region.spot) return region.moment;
  if (region && target === 'door') {
    s.area = 'cottage';
    s.pos = [...spots.cottage.door];
    s.pose = 'idle';
    return 'home again';
  }
  if (Object.hasOwn(pondGates, target)) {
    const destination = regions.find((r) => r.gate === target);
    if (destination && regionOpen(s, destination.id)) return visitRegion(s, destination.id);
    return 'coming soon';
  }
  switch (target) {
    case 'door':
      if (s.area === 'cottage')
        requireThat(pondConnected(s), 'connect Claude to open the pond door', 409);
      s.area = s.area === 'pond' ? 'cottage' : 'pond';
      s.pos = [...spots[s.area].door];
      s.pose = 'idle';
      return 'through the doorway';
    case 'quilt':
      s.pose = 'sleep';
      return '...so cozy...';
    case 'upstairs':
      return (
        PLAYER_NAME +
        ' would love an upstairs...will need a lot of things to build that though!'
      );
    case 'hearth': {
      const action = option ?? (s.hearthLit === false ? 'light' : 'warm');
      if (action === 'light' || action === 'extinguish') {
        s.hearthLit = action === 'light';
        return s.hearthLit
          ? 'one little spark, and the cottage glows.'
          : 'sleep tight, little embers.';
      }
      requireThat(action === 'warm', 'unknown hearth action');
      requireThat(s.hearthLit !== false, 'light the fire first', 409);
      return 'my toes are warm!';
    }
    case 'mail':
      s.seenAward = s.latestAward?.id ?? null;
      return s.latestAward ? 'a letter for me!' : 'all caught up';
    case 'garden':
      if (s.crop === 'empty') {
        requireThat(bag.seeds > 0, 'a moonbell seed is needed', 409);
        bag.seeds--;
        s.crop = 'planted';
        return 'a seed tucked in';
      }
      if (s.crop === 'planted') {
        s.crop = 'watered';
        s.readyAt = now + s.clockOffset + 20000;
        return 'a little drink!';
      }
      if (isRipe(s, now)) {
        s.crop = 'empty';
        bag.moonbells++;
        bag.seeds++;
        return 'a moonbell and a fresh seed!';
      }
      return '...still growing...';
    case 'reeds':
      bag.reeds++;
      return 'found a soft reed';
    case 'bench':
      requireThat(
        bag.moonbells > 0 && bag.reeds > 0,
        'bring a moonbell and a reed to weave a bed',
        409,
      );
      bag.moonbells--;
      bag.reeds--;
      bag.beds++;
      return 'i made a lily bed!';
    case 'water':
      if (bag.beds) {
        bag.beds--;
        if (!s.bedsPlaced) (s.frogInvites ??= []).push('lily');
        s.bedsPlaced++;
        return 'the lily bed bobs on the water.';
      }
      if (s.bedsPlaced || displayed(s, 'frog')) {
        s.pets++;
        if (s.bedsPlaced) {
          s.level = Math.max(2, s.level);
          if (s.lilySettled !== undefined) s.lilySettled = true;
        }
        return 'hello, little friend!';
      }
      return '...little ripples...';
    default:
      throw new Problem('unknown place');
  }
}
function actionSound(before, cmd, now) {
  if (cmd.type === 'arrange') return cmd.action === 'remove' ? 'pack' : 'equip';
  if (cmd.type === 'decorate') return cmd.show ? 'equip' : 'pack';
  if (cmd.type === 'buy') return cmd.type;
  if (cmd.type !== 'interact') return null;
  switch (cmd.target) {
    case 'hearth': {
      const option = cmd.option ?? (before.hearthLit === false ? 'light' : 'warm');
      return { light: 'ignite', extinguish: 'douse', warm: 'warm' }[option];
    }
    case 'quilt':
      return 'sleep';
    case 'door':
      return 'door';
    case 'mail':
      return 'paper';
    case 'garden':
      return before.crop === 'empty'
        ? 'seed'
        : before.crop === 'planted'
          ? 'water'
          : isRipe(before, now)
            ? 'harvest'
            : 'reeds';
    case 'reeds':
      return 'reeds';
    case 'bench':
      return 'weave';
    case 'water':
      return before.inventory.beds
        ? 'splash'
        : before.bedsPlaced || displayed(before, 'frog')
          ? 'pet'
          : 'bubble';
    default:
      return 'gate';
  }
}
function visitRegion(s, id) {
  requireThat(regionOpen(s, id), 'this region is still closed', 409);
  s.area = id;
  s.pos = [...spots[id].door];
  s.pose = 'idle';
  return 'arrived at ' + regionFor(id).name;
}
export function applyAction(world, cmd, now = Date.now()) {
  const s = structuredClone(world);
  let message = '',
    path = [];
  switch (cmd.type) {
    case 'name':
      throw new Problem(`His name is ${PLAYER_NAME}.`, 409);
    case 'jump':
      s.pose = 'idle';
      message = 'hop!';
      break;
    case 'move': {
      requireThat(
        cmd.area === s.area &&
          Array.isArray(cmd.points) &&
          cmd.points.length >= 2 &&
          cmd.points.length <= 96,
        'invalid movement checkpoint',
      );
      requireThat(
        validPosition(cmd.points[0]) &&
          Math.hypot(s.pos[0] - cmd.points[0][0], s.pos[1] - cmd.points[0][1]) < 0.002,
        'position changed',
        409,
      );
      const obstacles = furnitureObstacles(s);
      for (let i = 1; i < cmd.points.length; i++)
        requireThat(
          clearSegment(s.area, cmd.points[i - 1], cmd.points[i], s.collisions, obstacles),
          'that path is blocked',
          409,
        );
      path = cmd.points.slice(1);
      s.pos = [...path.at(-1)];
      s.pose = 'idle';
      message = 'pitter patter';
      break;
    }
    case 'visit':
      message = visitRegion(s, cmd.area);
      break;
    case 'style': {
      requireThat(regionOpen(s, 'hollow'), 'earn cinder hollow first', 409);
      requireThat(cmd.slot === 'skin' || (cmd.slot === 'hearth' && s.area === 'cottage'), 'choose a design here');
      const allowed = cmd.slot === 'skin' ? ['ember'] : Object.keys(hearthTiles);
      requireThat(cmd.value === null || allowed.includes(cmd.value), 'unknown design');
      s.regionStyles = { ...s.regionStyles, [cmd.slot]: cmd.value };
      message = 'just right!';
      break;
    }
    case 'home':
      s.area = 'cottage';
      s.pos = [...spots.cottage.quilt];
      s.pose = 'sleep';
      message = '...home...';
      break;
    case 'walk': {
      const dest = cmd.target ? spots[s.area][cmd.target] : cmd.pos;
      path = pathTo(s.area, s.pos, dest, s.collisions, furnitureObstacles(s));
      requireThat(path, 'that spot is out of reach', 409);
      s.pos = [...dest];
      s.pose = 'idle';
      message = 'pitter patter';
      break;
    }
    case 'interact':
      message = interact(s, cmd.target, now, cmd.option);
      break;
    case 'greet': {
      requireThat(
        s.area === 'pond' && s.frogInvites?.includes(cmd.frog),
        'no new arrival here',
        409,
      );
      s.frogInvites = s.frogInvites.filter((frog) => frog !== cmd.frog);
      s.revision++;
      return { world: s, message: '' };
    }
    case 'arrange':
      message = arrange(s, cmd);
      if (['place', 'move'].includes(cmd.action) && spots[s.area]?.door) {
        requireThat(
          pathTo(s.area, s.pos, spots[s.area].door, true, furnitureObstacles(s)),
          'leave a path to the doorway',
          409,
        );
      }
      break;
    case 'decorate': {
      const item = catalog.find((i) => i.id === cmd.item);
      requireThat(item && s.owned.includes(item.id), 'collect this keepsake first', 409);
      requireThat(typeof cmd.show === 'boolean', 'choose whether to display this keepsake');
      s.equipped = { ...outfit(s) };
      if (cmd.show) s.equipped[item.slot] = item.id;
      else if (s.equipped[item.slot] === item.id) delete s.equipped[item.slot];
      message = cmd.show ? 'just right!' : 'tucked away for later.';
      break;
    }
    case 'buy': {
      const item = catalogFor(s).find((i) => i.id === cmd.item);
      requireThat(item, 'unknown item');
      requireThat(!s.owned.includes(item.id), 'already in your world', 409);
      requireThat(item.price !== null, 'connect with Claude to set this price', 409);
      requireThat(
        cmd.price === undefined || cmd.price === item.price,
        'the price changed, check the tag again',
        409,
      );
      requireThat(s.balance >= item.price, 'save a few more points', 409);
      s.balance -= item.price;
      placeUpgrade(s, item);
      message = item.name + ' is yours';
      break;
    }
    default:
      throw new Problem('unknown player action');
  }
  s.revision++;
  const scenery = {
    crop: s.crop,
    readyAt: s.readyAt,
    clockOffset: s.clockOffset,
    bedsPlaced: s.bedsPlaced,
    owned: s.owned,
    equipped: outfit(s),
    hearthLit: s.hearthLit !== false,
  };
  s.events = [
    ...s.events,
    {
      seq: s.revision,
      sound: actionSound(world, cmd, now),
      levelUp: s.level > world.level,
      type: cmd.type,
      source: typeof cmd.source === 'string' ? cmd.source.slice(0, 64) : null,
      area: s.area,
      from: world.pos,
      pos: s.pos,
      path,
      pose: s.pose,
      message,
      scenery,
    },
  ].slice(-48);
  return { world: s, message };
}
export const presets = [
  'fresh cottage',
  'nearly affordable',
  'garden planted',
  'ready to harvest',
  'at the workbench',
  'pond ready',
  'frog at home',
];
export function preset(name) {
  requireThat(presets.includes(name), 'unknown preset');
  const s = freshWorld();
  if (name === 'nearly affordable') {
    s.prices = { quilt: 5 };
    s.balance = 4;
  }
  if (name === 'garden planted' || name === 'ready to harvest') {
    s.area = 'pond';
    s.pos = [...spots.pond.garden];
    s.pose = 'idle';
    s.crop = name === 'garden planted' ? 'planted' : 'watered';
    s.inventory.seeds = 0;
  }
  if (name === 'at the workbench') {
    s.pos = [...spots.cottage.bench];
    s.pose = 'idle';
    s.inventory.moonbells = 1;
    s.inventory.reeds = 1;
  }
  if (name === 'pond ready' || name === 'frog at home') {
    s.area = 'pond';
    s.pos = [...spots.pond.water];
    s.pose = 'idle';
    if (name === 'frog at home') {
      s.level = 2;
      s.bedsPlaced = 1;
      s.pets = 1;
    } else s.inventory.beds = 1;
  }
  return s;
}
export const devCommands = {
  ambience: '{"type":"ambience","target":"book"} (player, frog, fire or book)',
  prices: '{"type":"prices","prices":{"quilt":5,"frog":null}}',
  decorate: '{"type":"decorate","item":"quilt","show":true}',
  arrange:
    '{"type":"arrange","room":"ground/hearthside","action":"place","spot":"entry","item":"oak-chair"}',
  jump: '{"type":"jump"}',
  walk: '{"type":"walk","target":"door"} or supply pos [x,z]',
  interact:
    '{"type":"interact","target":"door"} or target hearth with option light, warm or extinguish',
  buy: '{"type":"buy","item":"quilt"}',
  inspect: '{"type":"inspect"}',
  advance: '{"type":"advance","seconds":30}',
  points: '{"type":"points","value":10}',
  inventory: '{"type":"inventory","item":"reeds","value":1}',
  pose: '{"type":"pose","value":"sleep"}',
  toggle:
    '{"type":"toggle","key":"agentConnected","value":true} (agentConnected, hearthLit, showGrid or collisions)',
  preset: '{"type":"preset","name":"pond ready"}',
  snapshot: '{"type":"snapshot"}',
  restore: '{"type":"restore"}',
  assert: '{"type":"assert","key":"level","value":2}',
  unlock: '{"type":"unlock","item":"blossoms"}',
};
export const frogPoses = [
  'idle',
  'sleep',
  'wake',
  'walk',
  'nuzzle',
  'takeoff',
  'airborne',
  'land',
];
export function devAction(s, cmd, snapshot, now) {
  requireThat(cmd && typeof cmd === 'object', 'a command object is required');
  if (['walk', 'jump', 'interact', 'buy', 'decorate', 'arrange', 'style', 'visit', 'home'].includes(cmd.type))
    return applyAction(s, cmd, now);
  if (cmd.type === 'prices')
    return { world: setPrices(s, cmd.prices), message: 'sandbox prices updated' };
  const w = structuredClone(s);
  switch (cmd.type) {
    case 'ambience': {
      const target = cmd.target === 'dragon' ? 'player' : cmd.target;
      requireThat(ambientActors.includes(target), 'choose player, frog, fire or book');
      if (target === 'frog')
        requireThat(
          w.area === 'pond' && (w.bedsPlaced || displayed(w, 'frog')),
          'visit a resident frog first',
          409,
        );
      if (target === 'book' || target === 'fire')
        requireThat(w.area === 'cottage', 'visit the cottage first', 409);
      if (target === 'fire') requireThat(w.hearthLit !== false, 'light the hearth first', 409);
      w.events = [
        ...w.events,
        {
          seq: w.revision + 1,
          type: 'ambience',
          target,
          area: w.area,
          pos: w.pos,
          from: w.pos,
          path: [],
          pose: w.pose,
        },
      ].slice(-48);
      break;
    }
    case 'inspect':
      return { world: w, message: 'inspected' };
    case 'snapshot':
      return { world: w, snapshot: structuredClone(w), message: 'snapshot saved' };
    case 'restore':
      requireThat(snapshot, 'save a snapshot first', 409);
      return {
        world: restoreWorld({ ...structuredClone(snapshot), revision: s.revision + 1, events: [], latestAward: s.latestAward ?? snapshot.latestAward }, s.roadmapPreview),
        message: 'snapshot restored',
      };
    case 'preset':
      return { world: restoreWorld({ ...preset(cmd.name), latestAward: s.latestAward, revision: s.revision + 1 }, Boolean(s.roadmapPreview)), message: cmd.name };
    case 'assert':
      requireThat(
        Object.hasOwn(w, cmd.key) && JSON.stringify(w[cmd.key]) === JSON.stringify(cmd.value),
        'assertion failed for ' + cmd.key,
        409,
      );
      return { world: w, message: 'assertion passed' };
    case 'advance':
      requireThat(
        Number.isSafeInteger(cmd.seconds) && cmd.seconds >= 0 && cmd.seconds <= 86400,
        'seconds must be between 0 and 86400',
      );
      w.clockOffset += cmd.seconds * 1000;
      break;
    case 'inventory':
      requireThat(
        Object.hasOwn(w.inventory, cmd.item) &&
          Number.isSafeInteger(cmd.value) &&
          cmd.value >= 0 &&
          cmd.value <= 99999,
        'invalid inventory value',
      );
      w.inventory[cmd.item] = cmd.value;
      break;
    case 'points':
      requireThat(
        Number.isSafeInteger(cmd.value) && cmd.value >= 0 && cmd.value <= 999999,
        'invalid balance',
      );
      w.balance = cmd.value;
      break;
    case 'unlock': {
      const piece = furnishing(cmd.item);
      if (piece) {
        requireThat(!piece.region, 'earn this design through sandbox tasks', 409);
        if (!available(w, piece)) {
          w.house ??= {};
          (w.house.unlocked ??= []).push(piece.id);
        }
        break;
      }
      requireThat(
        catalog.some((i) => i.id === cmd.item),
        'unknown upgrade',
      );
      placeUpgrade(
        w,
        catalog.find((i) => i.id === cmd.item),
      );
      break;
    }
    case 'toggle':
      requireThat(
        ['collisions', 'showGrid', 'hearthLit', 'agentConnected'].includes(cmd.key) &&
          typeof cmd.value === 'boolean',
        'invalid toggle',
      );
      w[cmd.key] = cmd.value;
      break;
    case 'pose':
      requireThat(frogPoses.includes(cmd.value), 'unknown pose');
      w.pose = cmd.value;
      break;
    default:
      throw new Problem('unknown sandbox command');
  }
  w.revision++;
  return { world: fitToMap(w), message: cmd.type + ' updated' };
}
export const questScript = [
  { type: 'preset', name: 'fresh cottage' },
  { type: 'toggle', key: 'agentConnected', value: true },
  ...['door', 'garden', 'garden', 'reeds'].flatMap((target) => [
    { type: 'walk', target },
    { type: 'interact', target },
  ]),
  { type: 'advance', seconds: 25 },
  ...['garden', 'door', 'bench', 'door', 'water', 'water'].flatMap((target) => [
    { type: 'walk', target },
    { type: 'interact', target },
  ]),
  { type: 'assert', key: 'level', value: 2 },
];

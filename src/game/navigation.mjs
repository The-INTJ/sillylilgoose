import { regionFor } from './regions.mjs';
import { furnitureClearance } from './house.mjs';
import pondGates from './pond-gates.json' with { type: 'json' };
import surfaces from './scene-surfaces.json' with { type: 'json' };
export const FROG_SCALE = 0.84;
export const WALK_SPEED = 3.35;
export const JUMP = { gravity: 16, impulse: 5.65, takeoff: 0.1, landing: 0.17 };
export const jumpDuration = JUMP.takeoff + (2 * JUMP.impulse) / JUMP.gravity + JUMP.landing;
export function supportHeight(area, [x, z]) {
  if (area !== 'cottage') return 0.045;
  if (Math.abs(x + 3.35) < 0.92 && Math.abs(z + 0.5) < 1.12)
    return surfaces.topSurfaces.patch + 0.015;
  if (((x + 0.5) / 2.5) ** 2 + (z / 1.73) ** 2 <= 1) return surfaces.topSurfaces.rugField + 0.012;
  return surfaces.topSurfaces.boards + 0.015;
}
export function sampleJump(age, launchFloor = 0, floor = launchFloor) {
  const t = age - JUMP.takeoff;
  if (t < 0) return { pose: 'takeoff', height: 0 };
  const landing =
    (JUMP.impulse +
      Math.sqrt(Math.max(0, JUMP.impulse ** 2 + 2 * JUMP.gravity * (launchFloor - floor)))) /
    JUMP.gravity;
  if (t < landing)
    return {
      pose: 'airborne',
      height: Math.max(0, launchFloor - floor + JUMP.impulse * t - 0.5 * JUMP.gravity * t * t),
    };
  return { pose: t < landing + JUMP.landing ? 'land' : null, height: 0 };
}
export const validPosition = (p) =>
  Array.isArray(p) &&
  p.length === 2 &&
  p.every(Number.isFinite) &&
  Math.abs(p[0]) <= 4.5 &&
  Math.abs(p[1]) <= 2.5;
// Eddy’s widest resting silhouette reaches 0.755 Blender units from his turning axis. Sweep that
// footprint in every heading, including when a stationary frog turns on the spot.
export const frogRadius = 0.76 * FROG_SCALE;
function touchesBox(dx, dz, halfX, halfZ) {
  return (
    Math.hypot(Math.max(0, Math.abs(dx) - halfX), Math.max(0, Math.abs(dz) - halfZ)) < frogRadius
  );
}
const gateBounds = Object.values(pondGates).map(({ anchor, angle }) => ({
  anchor,
  cos: Math.cos((angle * Math.PI) / 180),
  sin: Math.sin((angle * Math.PI) / 180),
}));
function touchesGate(x, z) {
  return gateBounds.some(({ anchor, cos, sin }) => {
    const dx = x - anchor[0],
      dz = z - anchor[1];
    return touchesBox(dx * cos + dz * sin, dz * cos - dx * sin, 1.475, 0.1);
  });
}
export function walkable(area, x, z, collisions = true, obstacles = []) {
  if (!validPosition([x, z])) return false;
  if (!collisions) return true;
  if (obstacles.some(([ox, oz]) => Math.hypot(x - ox, z - oz) < furnitureClearance)) return false;
  if (area === 'cottage') {
    return (
      !touchesBox(x, z + 2.57, 0.94, 0.5) &&
      !touchesBox(x - 3.25, z + 2.15, 0.925, 0.56) &&
      Math.hypot(x - 3.95, z + 1.28) >= 0.29 + frogRadius &&
      !touchesBox(x - 4, z - 1.96, 0.31, 0.09) &&
      ![2.4, -2.5].some((center) => touchesBox(Math.abs(x) - 4.85, z - center, 0.11, 1)) &&
      !touchesBox(x + 4.13, z - 2.31, 0.535, 0.605)
    );
  }
  if (regionFor(area)) return z >= -0.9;
  if (area !== 'pond') return true;
  return (
    !touchesGate(x, z) &&
    ((x - 2.7) / (2.075 + frogRadius)) ** 2 + ((z + 1.28) / (1.525 + frogRadius)) ** 2 >= 1 &&
    !touchesBox(x + 2.4, z + 2, 1.175, 0.69) &&
    !touchesBox(x - 1.45, z - 2.45, 0.76, 0.2)
  );
}
export function clearSegment(area, a, b, collisions = true, obstacles = []) {
  if (!validPosition(a) || !validPosition(b) || !walkable(area, ...b, collisions, obstacles))
    return false;
  const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.045));
  for (let i = 1; i < n; i++)
    if (
      !walkable(
        area,
        a[0] + ((b[0] - a[0]) * i) / n,
        a[1] + ((b[1] - a[1]) * i) / n,
        collisions,
        obstacles,
      )
    )
      return false;
  return true;
}
function nearestQuarter(value) {
  const lower = Math.floor(value * 4) / 4;
  return lower + (value - lower > 0.125 ? 0.25 : 0);
}

function nearestReachableCell(area, start, collisions, obstacles) {
  if (!validPosition(start)) return null;
  const nearest = [nearestQuarter(start[0]), nearestQuarter(start[1])];
  if (clearSegment(area, start, nearest, collisions, obstacles)) return nearest;

  // Scan in lattice order so equal distances favor lower x, then lower z.
  let bestDistanceSquared = Infinity;
  let best = null;
  const candidate = [0, 0];
  for (let x = -4.5; x <= 4.5; x += 0.25) {
    const dx = x - start[0];
    if (dx * dx >= bestDistanceSquared) continue;
    candidate[0] = x;
    for (let z = -2.5; z <= 2.5; z += 0.25) {
      const dz = z - start[1];
      const distanceSquared = dx * dx + dz * dz;
      if (distanceSquared >= bestDistanceSquared) continue;
      candidate[1] = z;
      if (clearSegment(area, start, candidate, collisions, obstacles)) {
        bestDistanceSquared = distanceSquared;
        best = [x, z];
      }
    }
  }
  return best;
}

// Direct steering is continuous. Only obstacle routing uses a quarter-unit search lattice.
export function pathTo(area, start, dest, collisions = true, obstacles = []) {
  if (!validPosition(dest) || !walkable(area, ...dest, collisions, obstacles)) return null;
  if (clearSegment(area, start, dest, collisions, obstacles))
    return String(start) === String(dest) ? [] : [dest];
  const first = nearestReachableCell(area, start, collisions, obstacles);
  if (!first) return null;
  const queue = [first],
    previous = new Map([[String(first), null]]);
  for (let i = 0; i < queue.length; i++) {
    const cell = queue[i];
    if (clearSegment(area, cell, dest, collisions, obstacles)) {
      const result = [dest];
      for (let c = cell; c; c = previous.get(String(c))) result.unshift(c);
      return result;
    }
    for (const [dx, dz] of [
      [0.25, 0],
      [-0.25, 0],
      [0, 0.25],
      [0, -0.25],
    ]) {
      const p = [cell[0] + dx, cell[1] + dz];
      if (!previous.has(String(p)) && clearSegment(area, cell, p, collisions, obstacles)) {
        previous.set(String(p), cell);
        queue.push(p);
      }
    }
  }
  return null;
}
export function moveAlong(area, pos, direction, dt, collisions, obstacles = []) {
  const length = Math.hypot(...direction);
  if (!length) return pos;
  const step = (Math.min(0.05, dt) * WALK_SPEED) / Math.max(1, length);
  const x = Math.max(-4.5, Math.min(4.5, pos[0] + direction[0] * step)),
    z = Math.max(-2.5, Math.min(2.5, pos[1] + direction[1] * step));
  if (clearSegment(area, pos, [x, z], collisions, obstacles)) return [x, z];
  if (clearSegment(area, pos, [x, pos[1]], collisions, obstacles) && x !== pos[0])
    return [x, pos[1]];
  if (clearSegment(area, pos, [pos[0], z], collisions, obstacles)) return [pos[0], z];
  return pos;
}
// Keep only the endpoints of straight, unobstructed runs for checkpoint writes.
export function recordStep(points, from, to, area, collisions, obstacles = []) {
  if (!points.length) points.push(from);
  if (points.length > 1) {
    const a = points.at(-2),
      b = points.at(-1);
    const ux = b[0] - a[0],
      uz = b[1] - a[1],
      vx = to[0] - b[0],
      vz = to[1] - b[1];
    if (
      ux * vx + uz * vz >= 0 &&
      Math.abs(ux * vz - uz * vx) < 0.0001 &&
      clearSegment(area, a, to, collisions, obstacles)
    ) {
      points[points.length - 1] = to;
      return;
    }
  }
  points.push(to);
}

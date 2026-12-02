import { Matrix4, Vector3 } from 'three';

// Project each animated convex mesh separately so the gaps between feet stay tappable ground.
const projection = new Matrix4();
const point = new Vector3();
function cross(a, b, c) {
  return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
}
function boundary(points) {
  points.sort((a, b) => a.x - b.x || a.y - b.y);
  const lower = [],
    upper = [];
  for (let i = 0; i < points.length; i++) {
    for (const [chain, p] of [
      [lower, points[i]],
      [upper, points[points.length - 1 - i]],
    ]) {
      while (chain.length > 1 && cross(chain.at(-2), chain.at(-1), p) <= 0) chain.pop();
      chain.push(p);
    }
  }
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}

export function touchOutline(colliders, camera, size, origin, worn) {
  const center = origin.getWorldPosition(point).project(camera);
  const x = center.x,
    y = center.y;
  const paths = [];
  for (const mesh of colliders) {
    if (mesh.userData.wearable && !worn.includes(mesh.userData.wearable)) continue;
    projection
      .multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      .multiply(mesh.matrixWorld);
    const positions = mesh.geometry.attributes.position;
    const points = [];
    for (let i = 0; i < positions.count; i++) {
      point.fromBufferAttribute(positions, i).applyMatrix4(projection);
      points.push({
        x: Math.round(((point.x - x) * size.width) / 2),
        y: Math.round(((y - point.y) * size.height) / 2),
      });
    }
    const hull = boundary(points);
    paths.push('M' + hull.map((p) => p.x + ',' + p.y).join('L') + 'Z');
  }
  return paths.join('');
}

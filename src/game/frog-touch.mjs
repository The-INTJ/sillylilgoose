const flickWindow = 100; // milliseconds
const returnWindow = 210;
const minRise = 26; // CSS pixels, independent of device pixel ratio
const minSpeed = 0.52; // CSS pixels per millisecond
export function startDrag(x, y, t) {
  return { origin: { x, y }, samples: [{ x, y, t }], flick: null };
}
export function sampleDrag(drag, x, y, t) {
  const samples = drag.samples;
  const last = samples.at(-1);
  // A stationary finger produces no events. Its position at the start of this flick is known.
  if (t - last.t > flickWindow) samples.push({ ...last, t: t - flickWindow });
  while (samples.length && t - samples[0].t > flickWindow) samples.shift();
  let jump = false;
  if (!drag.flick) {
    const start = samples.findLast((p) => {
      const rise = p.y - y;
      return (
        rise >= minRise &&
        rise >= Math.abs(x - p.x) * 1.6 &&
        rise / Math.max(1, t - p.t) >= minSpeed
      );
    });
    if (start) drag.flick = { start, top: y, began: t };
  }
  if (drag.flick) {
    const { start, began } = drag.flick;
    drag.flick.top = Math.min(y, drag.flick.top);
    const rise = start.y - drag.flick.top;
    const returned = y >= start.y - Math.max(9, rise * 0.25) && Math.abs(x - start.x) < 28;
    if (t - began > returnWindow) drag.flick = null;
    else if (returned) {
      jump = true;
      drag.flick = null;
      samples.length = 0;
    }
  }
  samples.push({ x, y, t });
  const heading = drag.flick?.start ?? { x, y };
  const dx = heading.x - drag.origin.x,
    dz = heading.y - drag.origin.y;
  const length = Math.hypot(dx, dz);
  const factor = length <= 6 ? 0 : Math.min(1, (length - 6) / 38) / length;
  return { x: dx * factor, z: dz * factor, jump };
}

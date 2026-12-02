const timing = {
  dragon: [30, 45, 2.4],
  frog: [30, 45, 1.65],
  fire: [30, 45, 1.5],
  book: [180, 180, 2.9],
};
export const ambientActors = Object.keys(timing);
export function createMoment() {
  return {
    mode: null,
    remaining: 0,
    age: null,
    variant: -1,
    signal: 0,
    started: false,
    ended: false,
    progress: 0,
  };
}
// Count visible seconds. A moving or absent actor loses its idle time; a hidden tab never catches up.
export function advanceMoment(state, actor, mode, seconds, signal = 0, random = Math.random) {
  const [low, high, length] = timing[actor];
  const delay = () => low + (high - low) * random();
  const force = signal !== state.signal;
  state.signal = signal;
  state.started = false;
  state.ended = false;
  if (state.mode !== mode) {
    state.mode = mode;
    state.remaining = delay();
    state.age = null;
    state.progress = 0;
  }
  if (!mode || seconds <= 0) return state;
  state.remaining -= seconds;
  if (force || state.remaining <= 0) {
    state.started = true;
    state.variant = (state.variant + 1) % 2;
    state.age = 0;
    state.remaining = delay();
  }
  if (state.age !== null) {
    state.age += seconds;
    state.progress = Math.min(1, state.age / length);
    if (state.progress === 1) {
      state.age = null;
      state.ended = true;
    }
  }
  return state;
}
export function visibleSeconds(dt) {
  return document.hidden || dt > 2 ? 0 : dt;
}
export function bookPose(progress) {
  const smooth = (n) => {
    const t = Math.min(1, Math.max(0, n));
    return t * t * (3 - 2 * t);
  };
  const lift = smooth(progress / 0.26) * (1 - smooth((progress - 0.73) / 0.27));
  return {
    up: lift * 0.68,
    forward: lift * 0.28,
    turn: smooth((progress - 0.24) / 0.49) * Math.PI * 2,
  };
}

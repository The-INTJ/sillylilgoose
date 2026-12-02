import atlas from '../sound-atlas.json';

export const defaults = { muted: false, music: 48, effects: 65 };
const volume = (n) => (n / 100) ** 1.6;
const fade = (gain, value, time) => gain.setTargetAtTime(value, time, 0.065);

// One context for the game. Browsers grant playback on a user gesture, including the login tap.
export class GameAudio {
  prefs = defaults;
  buffers = new Map();
  area = null;
  hidden = false;
  closed = false;
  ready = false;
  generation = 0;
  track = null;

  unlock() {
    if (this.closed || this.hidden || this.prefs.muted) return;
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return;
    try {
      if (!this.ctx) {
        this.ctx = new Context();
        this.music = this.ctx.createGain();
        this.fx = this.ctx.createGain();
        this.music.connect(this.ctx.destination);
        this.fx.connect(this.ctx.destination);
        this.applyLevels();
      }
      if (this.ctx.state === 'running' && this.ready) return;
      this.ctx
        .resume()
        .then(() => {
          if (this.closed || this.ctx.state !== 'running') return;
          this.ready = true;
          this.sync();
        })
        .catch(() => {});
    } catch {
      /* Playback remains optional on browsers without an audio device. */
    }
  }

  load(name) {
    if (!this.buffers.has(name)) {
      const task = fetch('/game/audio/' + name + '.mp3')
        .then((r) => {
          if (!r.ok) throw Error('audio unavailable');
          return r.arrayBuffer();
        })
        .then((bytes) => this.ctx.decodeAudioData(bytes))
        .catch((error) => {
          this.buffers.delete(name);
          throw error;
        });
      this.buffers.set(name, task);
    }
    return this.buffers.get(name);
  }

  applyLevels() {
    if (!this.ctx || this.closed) return;
    const t = this.ctx.currentTime;
    fade(this.music.gain, this.prefs.muted ? 0 : volume(this.prefs.music), t);
    fade(this.fx.gain, this.prefs.muted ? 0 : volume(this.prefs.effects), t);
  }
  configure(prefs) {
    this.prefs = prefs;
    this.applyLevels();
    this.sync();
  }
  location(area) {
    if (area === this.area) return;
    this.area = area;
    this.generation++;
    this.sync();
  }
  visibility(hidden) {
    this.hidden = hidden;
    if (hidden) {
      this.generation++;
      if (this.ctx?.state === 'running') this.ctx.suspend().catch(() => {});
    } else if (this.ready && this.area) this.unlock();
  }
  sync() {
    if (this.closed) return;
    const wanted =
      this.area && this.ready && !this.prefs.muted && this.prefs.music ? this.area : null;
    if (this.track?.area !== wanted && this.track) {
      const { source, gain } = this.track;
      const t = this.ctx.currentTime;
      fade(gain.gain, 0, t);
      source.stop(t + 0.35);
      this.track = null;
    }
    if (!this.area || !this.ready || this.hidden || this.prefs.muted) return;
    if (this.prefs.effects) this.load('sounds').catch(() => {});
    if (!wanted || this.track || this.loading === wanted) return;
    this.loading = wanted;
    this.load(wanted)
      .then((buffer) => {
        if (
          this.closed ||
          this.area !== wanted ||
          this.hidden ||
          this.prefs.muted ||
          !this.prefs.music ||
          this.track
        )
          return;
        const source = this.ctx.createBufferSource(),
          gain = this.ctx.createGain();
        source.buffer = buffer;
        source.loop = true;
        gain.gain.value = 0;
        source.connect(gain).connect(this.music);
        fade(gain.gain, 1, this.ctx.currentTime);
        source.onended = () => {
          source.disconnect();
          gain.disconnect();
        };
        source.start();
        this.track = { source, gain, area: wanted };
      })
      .catch(() => {})
      .finally(() => {
        if (this.loading === wanted) this.loading = null;
      });
  }
  play(name, level = 1, rate = 1) {
    if (
      !atlas[name] ||
      !this.ready ||
      !this.area ||
      this.hidden ||
      this.closed ||
      this.ctx.state !== 'running' ||
      this.prefs.muted ||
      !this.prefs.effects
    )
      return;
    const sequence = this.generation;
    const requested = performance.now();
    this.load('sounds')
      .then((buffer) => {
        if (
          sequence !== this.generation ||
          this.closed ||
          this.hidden ||
          this.prefs.muted ||
          !this.prefs.effects ||
          performance.now() - requested > 240
        )
          return;
        const source = this.ctx.createBufferSource(),
          gain = this.ctx.createGain();
        source.buffer = buffer;
        source.playbackRate.value = rate;
        gain.gain.value = level;
        source.connect(gain).connect(this.fx);
        source.onended = () => {
          source.disconnect();
          gain.disconnect();
        };
        const [offset, duration] = atlas[name];
        source.start(0, offset, duration);
      })
      .catch(() => {});
  }
  dispose() {
    this.closed = true;
    this.generation++;
    this.track?.source.stop();
    this.buffers.clear();
    this.ctx?.close().catch(() => {});
  }
}

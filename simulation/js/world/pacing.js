// Frame pacing: render on every n-th display refresh, so frames arrive at an
// even ~60 fps on 60, 90, 120, 144 and 240 Hz screens (about 30 while the world
// is only a blurred backdrop). Rendering a laptop GPU at 144 fps only heats it
// until it throttles and stutters; an integer divisor keeps the spacing even.
// The refresh interval is learnt from the requestAnimationFrame timestamps.

const KEEP = 90;
const LEARN_EVERY = 30;
const FIRST_LEARN = 8;
const MIN_DELTA = 2;     // ms; anything shorter is a duplicate callback
const MAX_DELTA = 100;   // ms; anything longer is a pause
const PERCENTILE = 0.1;

/** n such that n refreshes are the shortest interval at or under 1000/fps (with a small tolerance), at least 1. */
export function refreshDivisor(refreshMs, fps) {
  return Math.max(1, Math.floor((1000 / fps + 1.5) / refreshMs));
}

export function createPacer() {
  const s = { deltas: [], ticks: 0, lastTick: 0, lastFrame: 0, refresh: 1000 / 60 };

  function learn() {
    const sorted = [...s.deltas].sort((a, b) => a - b);
    s.refresh = sorted[Math.floor(sorted.length * PERCENTILE)];
  }

  return {
    /** Every requestAnimationFrame callback, rendered or not. */
    tick(now) {
      const d = s.lastTick ? now - s.lastTick : 0;
      s.lastTick = now;
      if (d < MIN_DELTA || d > MAX_DELTA) return;
      s.deltas.push(d);
      if (s.deltas.length > KEEP) s.deltas.shift();
      s.ticks += 1;
      // A first guess after a few refreshes, then a steady re-check.
      if (s.ticks % (s.ticks <= LEARN_EVERY ? FIRST_LEARN : LEARN_EVERY) === 0) learn();
    },
    /** The interval frames are paced at for a target frame rate. */
    interval(fps) {
      return refreshDivisor(s.refresh, fps) * s.refresh;
    },
    /** Whether a frame should be drawn on this refresh. */
    due(now, fps) {
      if (!s.lastFrame) return true;
      return now - s.lastFrame >= this.interval(fps) - s.refresh / 2;
    },
    rendered(now) { s.lastFrame = now; },
    /** After a pause: the next callback starts fresh. */
    reset() {
      s.lastTick = 0;
      s.lastFrame = 0;
    },
    get refreshMs() { return s.refresh; },
  };
}

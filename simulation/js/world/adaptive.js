// Adaptive quality: holds the world at 60 fps by moving along the quality
// tiers (tiers.js). It judges short windows of rendered frames:
//   down  the GPU took longer than GPU_SLOW_MS, or frames missed the target
//         interval. When a GPU timer shows the GPU is idle but frames are still
//         slow, the CPU is the limit: only tiers that drop whole scene renders
//         (SSAO, reflection) help, so it never goes past `cpuFloor` for that.
//   up    only with a GPU timer, after a few windows in a row in which the
//         better tier's predicted GPU time (from `cost`, tiers.tierCost) stays
//         well inside the budget. Every change reallocates buffers (a one-off
//         hitch), so it is never tried on a guess. A tier that still proved too
//         slow is blocked for a while, twice as long each time: no flicker.
// Pure logic: the engine feeds it frame intervals and GPU times.

const TARGET_MS = 1000 / 60;
const GPU_SLOW_MS = 12;      // of a 16.7 ms frame: leaves room for the CPU and the compositor
const GPU_UP_MS = 8;         // a better tier is tried only if predicted under this
const UP_MARGIN = 1.25;      // predictions run low (fixed costs grow with pixels too): be safe
const SLOW_MEDIAN = 1.12;    // median interval over the target interval
const MISS_FACTOR = 1.45;    // an interval this far over the target missed a refresh
const MISS_SHARE = 0.12;
const WARMUP_MS = 600;       // ignore frames right after a change (allocations, first use)
const WINDOW_MS = 1500;
const UP_WINDOWS = 3;
const MAX_GAP_MS = 150;      // longer gaps are pauses (hidden tab, stalls), not load
const MIN_FRAMES = 12;
const MIN_GPU = 4;
const BLOCK_MS = 60000;

const median = (a) => {
  const s = [...a].sort((x, y) => x - y);
  return s[s.length >> 1];
};
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;

/**
 * steps: tier indices to move along, best first (tiers.distinctTiers).
 * start: the tier to begin at. cpuFloor: the first tier without extra scene renders.
 * cost(tier): relative GPU cost, to predict a better tier's GPU time.
 * onChange(tier): called after every move.
 */
export function createAdaptive({ steps, start = 0, cpuFloor = Infinity, cost = () => 1, onChange = () => {} }) {
  const s = {
    enabled: true, steps: [...steps], pos: 0, phase: 'warmup', since: null,
    iv: [], gpu: [], fast: 0, blocked: new Map(), fails: new Map(),
    last: { frameMs: null, gpuMs: null, reason: 'start' }, checks: 0, moves: 0,
  };
  s.pos = posFor(start);

  function posFor(tier) {
    let p = 0;
    s.steps.forEach((t, i) => { if (t <= tier) p = i; });
    return p;
  }

  function restart(now, phase = 'warmup') {
    s.phase = phase;
    s.since = now;
    s.iv = [];
    s.gpu = [];
  }

  function move(delta, now, reason) {
    const next = s.pos + delta;
    if (next < 0 || next >= s.steps.length) return false;
    if (delta > 0) {
      const tier = s.steps[s.pos];
      const fails = (s.fails.get(tier) || 0) + 1;
      s.fails.set(tier, fails);
      s.blocked.set(tier, now + BLOCK_MS * 2 ** (fails - 1));
    } else if ((s.blocked.get(s.steps[next]) || 0) > now) {
      return false;
    }
    s.pos = next;
    s.moves += 1;
    s.fast = 0;
    s.last.reason = reason;
    restart(now);
    onChange(s.steps[s.pos]);
    return true;
  }

  function judge(now, target) {
    s.checks += 1;
    const frameMs = median(s.iv);
    const missed = s.iv.filter((x) => x > target * MISS_FACTOR).length / s.iv.length;
    const gpuMs = s.gpu.length >= MIN_GPU ? mean(s.gpu) : null;
    s.last.frameMs = Math.round(frameMs * 10) / 10;
    s.last.gpuMs = gpuMs == null ? null : Math.round(gpuMs * 10) / 10;
    const framesSlow = frameMs > target * SLOW_MEDIAN || missed > MISS_SHARE;
    if (gpuMs != null && gpuMs > GPU_SLOW_MS) return move(1, now, 'gpu');
    if (framesSlow) {
      s.fast = 0;
      if (gpuMs == null) return move(1, now, 'frames');
      if (s.steps[s.pos] < cpuFloor) return move(1, now, 'cpu');
      s.last.reason = 'cpu-bound';
      return false;
    }
    const better = s.steps[s.pos - 1];
    const predicted = better == null || gpuMs == null ? Infinity : gpuMs * UP_MARGIN * (cost(better) / cost(s.steps[s.pos]));
    if (predicted < GPU_UP_MS) {
      s.fast += 1;
      if (s.fast >= UP_WINDOWS) {
        s.fast = 0;
        return move(-1, now, 'headroom');
      }
    } else {
      s.fast = 0;
    }
    return false;
  }

  return {
    get tier() { return s.steps[s.pos]; },
    /** Replaces the tiers to move along (quality setting or pixel ratio changed) and jumps to `tier`. */
    setSteps(steps, tier, now) {
      s.steps = [...steps];
      s.pos = posFor(tier);
      s.fast = 0;
      restart(now);
    },
    setEnabled(on, now) {
      s.enabled = Boolean(on);
      restart(now);
    },
    get enabled() { return s.enabled; },
    reset(now) { restart(now); },
    /**
     * Once per rendered frame: intervalMs since the previous rendered frame,
     * gpuMs a GPU time that finished this frame (or null), target interval in ms.
     */
    sample(intervalMs, gpuMs, now, target = TARGET_MS) {
      if (!s.enabled) return false;
      if (s.since == null) s.since = now;
      if (s.phase === 'warmup') {
        if (now - s.since >= WARMUP_MS) restart(now, 'measure');
        return false;
      }
      if (intervalMs > 0 && intervalMs < MAX_GAP_MS) s.iv.push(intervalMs);
      if (gpuMs != null && gpuMs >= 0 && gpuMs < MAX_GAP_MS) s.gpu.push(gpuMs);
      if (now - s.since < WINDOW_MS) return false;
      if (s.iv.length < MIN_FRAMES) { restart(now, 'measure'); return false; }
      const moved = judge(now, target);
      if (!moved) restart(now, 'measure');
      return moved;
    },
    stats() {
      return { adaptive: s.enabled, frameMs: s.last.frameMs, gpuMs: s.last.gpuMs, reason: s.last.reason, checks: s.checks, moves: s.moves, budgetMs: GPU_SLOW_MS };
    },
  };
}

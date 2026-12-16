// Cinematic camera direction for the auto-play demo (opt-in, see camera.js):
//   breathing  a slow push-in (and a slight lateral drift) while the camera
//              rests on a preset or focus; it eases back on the next move
//   moves      a filmic ease and a slightly longer tween between presets
//   punch-in   a quick dramatic push towards an anchor
// Pure numbers only (no THREE, no GSAP), so the curves are unit-tested.

export const CINE = Object.freeze({
  tweenS: 1.5,        // preset/focus moves (the plain camera uses 1.15 s)
  breathAmp: 0.055,   // the view span shrinks by this share at the end of a breath
  breathS: 9,         // ...over this many seconds
  settleS: 0.6,       // the camera rests this long before breathing starts
  swayAmp: 0.14,      // lateral drift in world units at full breath
  swayRate: 0.3,      // rad/s of the drift's sine
  relax: 1.8,         // 1/s: how fast breathing eases back when interrupted
  punchZoom: 0.85,
  punchMs: 1400,
  punchMinSpan: 3.6,  // a punch may go a little closer than the player's zoom limit
});

const PUNCH_LIMITS = Object.freeze({ zoom: [0.35, 1.2], ms: [250, 6000] });

const clamp01 = (t) => Math.min(1, Math.max(0, t));

/** Filmic move ease (smootherstep): zero velocity and acceleration at both ends. */
export function filmicEase(t) {
  const x = clamp01(t);
  return x * x * x * (x * (x * 6 - 15) + 10);
}

/**
 * Punch-in ease: starts from rest, peaks early (at t = 1/3) and lands softly.
 * f(t) = 1 - (1 - t)^3 (1 + 3t), f'(t) = 12 t (1 - t)^2.
 */
export function punchEase(t) {
  const x = clamp01(t);
  return 1 - (1 - x) ** 3 * (1 + 3 * x);
}

/** Sine in-out: the breathing's slow start and slow arrival. */
export function sineInOut(t) {
  return 0.5 - 0.5 * Math.cos(Math.PI * clamp01(t));
}

/**
 * Breathing after the camera has rested `idle` seconds.
 * scale multiplies the visible height (1 = none); sway is a lateral offset.
 */
export function breathAt(idle) {
  const p = sineInOut((idle - CINE.settleS) / CINE.breathS);
  return { scale: 1 - CINE.breathAmp * p, sway: CINE.swayAmp * p * Math.sin(Math.max(0, idle - CINE.settleS) * CINE.swayRate) };
}

/** Frame-rate independent exponential approach of cur towards target. */
export function approach(cur, target, dt, rate) {
  return target + (cur - target) * Math.exp(-Math.max(0, dt) * rate);
}

/** punchIn options with defaults, clamped to sane limits. */
export function punchOptions(opts) {
  const o = opts && typeof opts === 'object' ? opts : {};
  const pick = (v, def, [lo, hi]) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : def);
  return { zoom: pick(o.zoom, CINE.punchZoom, PUNCH_LIMITS.zoom), ms: pick(o.ms, CINE.punchMs, PUNCH_LIMITS.ms) };
}

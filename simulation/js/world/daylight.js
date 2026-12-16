// Time of day across Chapter 2 (opt-in through world.setDaylight(t), t 0..1):
//   0    the evening look exactly as lighting.js / post-shaders.js define it
//   0.5  a slightly warmer evening: a low sun through the back windows
//   1    deep blue evening: dimmer sky, brighter lamps and glow, more city windows lit
// Only existing lights, uniforms and materials change: no new passes, no new
// shadow casters. The tables are pure data, so they are unit-tested.
import { MOODS } from './lighting.js';
import { GRADES } from './post-shaders.js';

// Things that are not in a lighting MOODS entry, at their current values.
const BASE_EXTRA = Object.freeze({
  moonColor: 0xa9c3ff,    // C.moon
  street: 1,              // street lamp pools
  fog: 0x1a2c45,          // engine.js scene.fog
  glow: 1,                // multiplier on the unlit glow mesh (lamp shades, city windows)
  late: 0,                // opacity of the city windows that light up later
  shaft: 1,               // multiplier on the moon-shaft opacity
  shaftColor: 0xa9c3ff,   // atmosphere.js MOON_COLOR
});

export const DAYLIGHT_KEYS = Object.freeze([
  Object.freeze({ ...MOODS.evening, ...BASE_EXTRA, grade: GRADES.evening }),
  Object.freeze({
    ...MOODS.evening,
    sky: 0x5870a4, ground: 0x2e2119, hemi: 0.5, moon: 0.58, moonColor: 0xeec2a6, fill: 0.27, fillColor: 0xffb47e,
    lamp: 1.75, exposure: 1.09, pools: 1.05, screen: 1, street: 1.05,
    fog: 0x252a48, glow: 1.06, late: 0.35, shaft: 1.4, shaftColor: 0xffcb98,
    grade: { lift: [0.004, 0.008, 0.025], gain: [1.06, 1.0, 0.93], saturation: 1.08, contrast: 1.05, brightness: 0.004 },
  }),
  Object.freeze({
    ...MOODS.evening,
    sky: 0x36508f, ground: 0x1c1822, hemi: 0.4, moon: 0.42, moonColor: 0x8fb0ff, fill: 0.14, fillColor: 0xffc29a,
    lamp: 2.35, exposure: 1.05, pools: 1.3, screen: 1.15, street: 1.25,
    fog: 0x0f1c3a, glow: 1.35, late: 1, shaft: 1.15, shaftColor: 0x9bb8ff,
    grade: { lift: [0.0, 0.012, 0.046], gain: [1.05, 0.99, 0.95], saturation: 1.08, contrast: 1.07, brightness: -0.008 },
  }),
]);

const COLOR_KEYS = ['sky', 'ground', 'fillColor', 'lampColor', 'moonColor', 'fog', 'shaftColor'];
const NUMBER_KEYS = ['hemi', 'moon', 'fill', 'lamp', 'alarm', 'exposure', 'pools', 'screen', 'street', 'glow', 'late', 'shaft'];
const RATE = 0.9;           // 1/s: how fast the look follows a new t
const SNAP = 1e-4;

const clamp01 = (t) => Math.min(1, Math.max(0, t));
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = (k) => k * k * (3 - 2 * k);

/** Lerp two sRGB hex colours channel by channel. */
export function mixHex(a, b, k) {
  if (k <= 0) return a;
  if (k >= 1) return b;
  const ch = (shift) => Math.round(lerp((a >> shift) & 255, (b >> shift) & 255, k));
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

function mixGrade(a, b, k) {
  const l3 = (x, y) => x.map((v, i) => lerp(v, y[i], k));
  return {
    lift: l3(a.lift, b.lift), gain: l3(a.gain, b.gain),
    saturation: lerp(a.saturation, b.saturation, k), contrast: lerp(a.contrast, b.contrast, k), brightness: lerp(a.brightness, b.brightness, k),
  };
}

/**
 * The evening look at time of day t (0..1): a MOODS-shaped params object plus
 * moonColor, street, fog, glow, late, shaft, shaftColor and grade. Between the
 * keys it eases (smoothstep), so t near 0 stays on the current look.
 */
export function daylightAt(t) {
  const x = clamp01(Number.isFinite(t) ? t : 0) * (DAYLIGHT_KEYS.length - 1);
  const i = Math.min(DAYLIGHT_KEYS.length - 2, Math.floor(x));
  const a = DAYLIGHT_KEYS[i];
  const b = DAYLIGHT_KEYS[i + 1];
  const k = smooth(x - i);
  if (k === 0) return { ...a };
  if (k === 1) return { ...b };
  const out = { ...a };
  COLOR_KEYS.forEach((key) => { out[key] = mixHex(a[key], b[key], k); });
  NUMBER_KEYS.forEach((key) => { out[key] = lerp(a[key], b[key], k); });
  out.grade = mixGrade(a.grade, b.grade, k);
  return out;
}

/**
 * The engine's time-of-day state. inactive until set() gets a number (then
 * nothing in the world is touched); set(null) makes it inactive again. A new
 * target is approached smoothly over a few seconds, or at once when instant.
 */
export function createDaylight() {
  let target = null;
  let cur = null;
  return {
    get active() { return target !== null; },
    get value() { return cur; },
    set(t, { instant = false } = {}) {
      if (t == null) { target = null; cur = null; return; }
      target = clamp01(t);
      if (cur === null || instant) cur = target;
    },
    /** Advances towards the target; true when the value changed. */
    step(dt) {
      if (target === null || cur === target) return false;
      const next = target + (cur - target) * Math.exp(-Math.max(0, dt) * RATE);
      cur = Math.abs(next - target) < SNAP ? target : next;
      return true;
    },
  };
}

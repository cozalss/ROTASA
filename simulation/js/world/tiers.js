// Quality tiers for the 3D world, best first. The adaptive controller moves
// along them to hold 60 fps: it drops the costliest effect for the least
// visible loss first, and render resolution last.
//
//   maxDpr   cap on the device pixel ratio (below 1 = render below the CSS size)
//   ssao     screen-space ambient occlusion (two extra scene renders)
//   reflect  planar wet-street reflection (one extra scene render)
//   tilt     tilt-shift miniature focus (two full-screen passes)
//   bloom    bloom resolution scale (0 = off)
//   aa       'smaa' (sharper, three small passes) or 'fxaa' (one pass)
//   shadow   moon shadow map size
//   lite     drop CSS backdrop blurs over the canvas (compositor cost)

export const TIERS = Object.freeze([
  { name: 'ultra', maxDpr: 2, ssao: true, reflect: true, tilt: true, bloom: 1, aa: 'smaa', shadow: 2048, lite: false },
  { name: 'high', maxDpr: 1.5, ssao: true, reflect: true, tilt: true, bloom: 1, aa: 'smaa', shadow: 2048, lite: false },
  { name: 'high-', maxDpr: 1.5, ssao: false, reflect: true, tilt: true, bloom: 1, aa: 'smaa', shadow: 1024, lite: false },
  { name: 'medium', maxDpr: 1.25, ssao: false, reflect: false, tilt: true, bloom: 1, aa: 'smaa', shadow: 1024, lite: true },
  { name: 'medium-', maxDpr: 1, ssao: false, reflect: false, tilt: true, bloom: 0.5, aa: 'fxaa', shadow: 1024, lite: true },
  { name: 'low', maxDpr: 1, ssao: false, reflect: false, tilt: false, bloom: 0.5, aa: 'fxaa', shadow: 1024, lite: true },
  { name: 'low-', maxDpr: 0.85, ssao: false, reflect: false, tilt: false, bloom: 0.5, aa: 'fxaa', shadow: 512, lite: true },
  { name: 'min', maxDpr: 0.7, ssao: false, reflect: false, tilt: false, bloom: 0, aa: 'fxaa', shadow: 512, lite: true },
].map(Object.freeze));

export const LOWEST = TIERS.length - 1;
// The player's "Low" graphics setting never goes above this tier.
export const LOW_SETTING_TIER = TIERS.findIndex((t) => t.name === 'low');
// Where each GPU class starts before anything is measured.
export const START_TIER = Object.freeze({ high: 1, mid: 3, low: LOW_SETTING_TIER });

/** The settings a tier gives on a screen with this device pixel ratio. */
export function tierConfig(index, dpr = 1) {
  const t = TIERS[Math.max(0, Math.min(LOWEST, index))];
  return { ...t, pixelRatio: Math.min(Math.max(dpr || 1, 0.5), t.maxDpr) };
}

// Rough GPU cost of each feature relative to drawing the scene once at 1x.
const COST = { ssao: 0.6, reflect: 0.3, tilt: 0.12, bloom: 0.1, smaa: 0.05, shadow: 0.05 };

/**
 * Relative GPU cost of a tier on this screen: pixels times the per-pixel work
 * of its effects. Only ratios matter; the controller uses them to predict
 * whether a better tier would still fit before trying it.
 */
export function tierCost(index, dpr = 1) {
  const c = tierConfig(index, dpr);
  const perPixel = 1 + (c.ssao ? COST.ssao : 0) + (c.reflect ? COST.reflect : 0) + (c.tilt ? COST.tilt : 0)
    + COST.bloom * c.bloom + (c.aa === 'smaa' ? COST.smaa : 0);
  return c.pixelRatio ** 2 * perPixel + COST.shadow * (c.shadow / 2048) ** 2;
}

function sameConfig(a, b) {
  return Object.keys(a).every((k) => k === 'name' || k === 'maxDpr' || a[k] === b[k]);
}

/**
 * The tier indices worth stepping through on this screen, best first: a tier
 * that changes nothing here (e.g. 'ultra' on a 1x display) is left out, so
 * every step the controller takes actually changes the cost.
 */
export function distinctTiers(dpr = 1, best = 0) {
  const out = [];
  for (let i = Math.max(0, best); i <= LOWEST; i++) {
    if (!out.length || !sameConfig(tierConfig(out[out.length - 1], dpr), tierConfig(i, dpr))) out.push(i);
  }
  return out;
}

// The "look" layer on top of the engine: image-based lighting, volumetric
// light, weather, stars, the per-mood colour grade, tilt-shift focus and the
// quality tiers. The engine calls it on mood/quality changes and once per
// rendered frame; everything here is optional eye candy and disposable.
//
// Quality: the world starts at the tier its GPU class suggests (tiers.js) and
// the adaptive controller moves it from there to hold 60 fps. Each tier sets
// the post passes, the wet reflection, and (through onRender) the engine's
// pixel ratio, shadow map size and whether CSS blurs sit over the canvas.
import { createEnvironment } from './environment.js';
import { createAtmosphere } from './atmosphere.js';
import { createWeather } from './weather.js';
import { createSky } from './sky.js';
import { createAdaptive } from './adaptive.js';
import { createWetStreet } from './wet.js';
import { createFloorDetail } from './floor.js';
import { GRADES } from './post-shaders.js';
import { TIERS, START_TIER, LOW_SETTING_TIER, tierConfig, tierCost, distinctTiers } from './tiers.js';

const RAIN = { evening: true, outage: true, 'after-good': false, 'after-bad': true };
const GRADE_S = 0.9;
const GRAIN = 0.032;
const GRAIN_STILL = 0.016;
const GRAIN_FPS = 24;
const STILL_T = 3.7;         // frozen effect time with reduced motion
// Tilt-shift blur step (CSS px per tap) and sharp band from overview to close-up.
const TILT = { farSpan: 20.5, nearSpan: 5.4, far: 0.75, near: 1.1, farBand: 0.2, nearBand: 0.18 };
const FOCUS_CLAMP = [0.32, 0.68];
const FOCUS_RATE = 3;
// The first tier without extra scene renders: past it, a CPU-bound frame gains nothing.
const CPU_FLOOR = TIERS.findIndex((t) => !t.ssao && !t.reflect);

const lerp = (a, b, k) => a + (b - a) * k;
const lerp3 = (a, b, k) => a.map((x, i) => lerp(x, b[i], k));

function mixGrade(a, b, k) {
  return {
    lift: lerp3(a.lift, b.lift, k), gain: lerp3(a.gain, b.gain, k),
    saturation: lerp(a.saturation, b.saturation, k), contrast: lerp(a.contrast, b.contrast, k), brightness: lerp(a.brightness, b.brightness, k),
  };
}

export function createLook(THREE, {
  renderer, scene, rig, lamps, posts, buses, glowTex, reduced, focusTarget, streetPools, floorMaterial,
  gpuClass = 'mid', dpr = 1, onRender = () => {}, reflectionHide = () => [],
}) {
  const env = createEnvironment(THREE, renderer);
  const atmosphere = createAtmosphere(THREE, scene, { lamps });
  const weather = createWeather(THREE, scene, { posts, buses, cameraYaw: Math.atan2(rig.dir.x, rig.dir.z) });
  const sky = createSky(THREE, scene, { glowTex });
  // The reflection skips the rain, the flat lamp pools (seen from below they
  // are blobs) and everything inside the office, which never shows in the street.
  const wet = createWetStreet(THREE, scene, renderer, rig.camera, { hide: () => [weather.group, streetPools, atmosphere.group, ...reflectionHide()] });
  const floor = floorMaterial ? createFloorDetail(THREE, floorMaterial) : null;
  const s = {
    post: null, quality: 'high', reduced, backdrop: false, dpr, focus: 0.5,
    grade: GRADES.evening, from: GRADES.evening, to: GRADES.evening, k: 1, applied: null,
  };
  const v = new THREE.Vector3();
  const bestTier = () => (s.quality === 'low' ? LOW_SETTING_TIER : 0);
  const startTier = () => Math.max(bestTier(), START_TIER[gpuClass] ?? START_TIER.mid);
  const adaptive = createAdaptive({
    steps: distinctTiers(s.dpr, bestTier()), start: startTier(), cpuFloor: CPU_FLOOR, cost: (tier) => tierCost(tier, s.dpr), onChange: applyTier,
  });

  // Backdrop mode is CSS-blurred behind the dossier: AO, reflections and
  // tilt-shift would be wasted. Resolution stays, so no buffer is reallocated.
  function applyTier() {
    const cfg = tierConfig(adaptive.tier, s.dpr);
    const on = s.backdrop ? { ...cfg, ssao: false, reflect: false, tilt: false } : cfg;
    s.post?.setFeatures({ ssao: on.ssao, tilt: on.tilt, bloom: on.bloom, aa: on.aa });
    wet.setEnabled(Boolean(s.post) && on.reflect);
    const render = { pixelRatio: cfg.pixelRatio, shadow: cfg.shadow, lite: cfg.lite };
    const a = s.applied;
    if (!a || a.pixelRatio !== render.pixelRatio || a.shadow !== render.shadow || a.lite !== render.lite) {
      s.applied = render;
      onRender(render);
    }
  }

  function resetSteps(tier) {
    adaptive.setSteps(distinctTiers(s.dpr, bestTier()), tier, performance.now());
    applyTier();
  }

  function updateGrade(dt) {
    if (s.k < 1) {
      s.k = s.reduced ? 1 : Math.min(1, s.k + dt / GRADE_S);
      const e = s.k * s.k * (3 - 2 * s.k);
      s.grade = mixGrade(s.from, s.to, e);
    }
    s.post?.setGrade(s.grade);
  }

  function updateTilt(dt) {
    if (!s.post) return;
    const k = Math.min(1, Math.max(0, (TILT.farSpan - rig.span) / (TILT.farSpan - TILT.nearSpan)));
    let target = 0.5;
    const p = focusTarget();
    if (p) {
      v.copy(p).project(rig.camera);
      target = Math.min(FOCUS_CLAMP[1], Math.max(FOCUS_CLAMP[0], 0.5 + v.y * 0.5));
    }
    s.focus = s.reduced ? target : s.focus + (target - s.focus) * Math.min(1, dt * FOCUS_RATE);
    s.post.setTiltShift(s.focus, lerp(TILT.far, TILT.near, k), lerp(TILT.farBand, TILT.nearBand, k));
  }

  return {
    setMood(id, params) {
      const rain = RAIN[id] ?? true;
      atmosphere.setMood(id, params);
      weather.setRain(rain);
      wet.setMood(id, rain);
      sky.setClear(!rain);
      s.from = s.grade;
      s.to = params?.grade || GRADES[id] || GRADES.evening;
      s.k = s.reduced ? 1 : 0;
      if (s.reduced) s.grade = s.to;
      updateGrade(0);
    },
    // The time of day moved (daylight.js): only the shafts, cones and grade
    // follow; rain, wetness and a running mood fade are left alone.
    setDaylight(id, params) {
      atmosphere.setMood(id, params);
      s.to = params?.grade || GRADES[id] || GRADES.evening;
      if (s.k >= 1) s.grade = s.to;
    },
    setQuality(q) {
      s.quality = q === 'low' ? 'low' : 'high';
      // IBL stays on for both: switching it recompiles every standard material.
      env.apply(scene, true);
      weather.setQuality(s.quality);
      floor?.setQuality(s.quality);
      resetSteps(startTier());
    },
    // The screen's device pixel ratio changed (window moved to another display).
    setDevicePixelRatio(next) {
      if (next === s.dpr) return;
      s.dpr = next;
      resetSteps(adaptive.tier);
    },
    setMode(mode) {
      s.backdrop = mode === 'backdrop';
      adaptive.reset(performance.now());
      applyTier();
    },
    attachPost(post) {
      s.post = post;
      applyTier();
      if (!post) return;
      updateGrade(0);
      updateTilt(1);
    },
    setReduced(r) {
      s.reduced = Boolean(r);
      adaptive.reset(performance.now());
    },
    setAdaptive(on) { adaptive.setEnabled(on, performance.now()); },
    setPixelRatio(pr) {
      atmosphere.setPixelRatio(pr);
      weather.setPixelRatio(pr);
    },
    // Once per rendered frame, before rendering. timing: { frameMs, gpuMs, targetMs }.
    frame(dt, t, now, timing) {
      const still = s.reduced;
      const et = still ? STILL_T : t;
      atmosphere.update(et);
      weather.update(et, still);
      wet.update(et, still);
      updateGrade(dt);
      updateTilt(dt);
      s.post?.setGrain(still ? GRAIN_STILL : GRAIN, still ? 0 : (Math.floor(t * GRAIN_FPS) % 97) * 7.31);
      // Measure only the interactive world at full rate: backdrop frames are
      // paced at 30 fps on purpose, and reduced motion draws on demand only.
      if (!still && !s.backdrop) adaptive.sample(timing.frameMs, timing.gpuMs, now, timing.targetMs);
    },
    stats() {
      const tier = adaptive.tier;
      return {
        tier, tierName: TIERS[tier].name, pixelRatio: s.applied?.pixelRatio ?? null, shadowSize: s.applied?.shadow ?? null,
        ...adaptive.stats(), ...(s.post ? s.post.features() : {}),
        ibl: env.active, rain: weather.raining, wetReflection: wet.enabled, floorDetail: Boolean(floor?.active),
      };
    },
    dispose() {
      env.apply(scene, false);
      env.dispose();
      atmosphere.dispose();
      weather.dispose();
      wet.dispose();
      floor?.dispose();
      sky.dispose();
    },
  };
}

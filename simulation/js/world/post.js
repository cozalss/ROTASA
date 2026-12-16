// Post-processing chain:
//   RenderPass | SSAO (replaces the RenderPass while it is on)
//   → UnrealBloom (high threshold: only lamps, screens, LEDs, alarm, headlights)
//   → tilt-shift H + V (miniature look, sharp band around the focus)
//   → Outline (hovered hotspot, player orange)
//   → Output (vignette, linear → sRGB, per-mood grade, film grain: one pass)
//   → SMAA or FXAA.
// The quality tier (tiers.js) switches passes on and off through setFeatures;
// warm() compiles every pass once up front, so no switch ever compiles a
// shader mid-game (on Windows a compile can stall a frame for 100 ms or more).
// Needs the classic r128 example scripts on the THREE global; returns null
// when any required piece is missing, and the world renders directly.
import { TiltShiftShader, OutputShader } from './post-shaders.js';
import { createSSAO } from './ssao.js';

const BLOOM = { strength: 0.62, radius: 0.42, threshold: 0.8 };
const TILT_MIN = 0.05;     // blur step (px) below which the tilt passes are skipped

export function postAvailable(THREE) {
  return Boolean(THREE.EffectComposer && THREE.RenderPass && THREE.ShaderPass && THREE.UnrealBloomPass
    && THREE.CopyShader && THREE.LuminosityHighPassShader);
}

function addOutline(THREE, composer, size, scene, camera) {
  if (!THREE.OutlinePass) return null;
  const outline = new THREE.OutlinePass(size.clone(), scene, camera);
  outline.visibleEdgeColor.set(0xff8a3d);
  outline.hiddenEdgeColor.set(0x7a3a12);
  outline.edgeStrength = 3.2;
  outline.edgeThickness = 1.4;
  outline.edgeGlow = 0.5;
  outline.pulsePeriod = 2;
  outline.enabled = false;
  composer.addPass(outline);
  return outline;
}

// r128 names the SMAA shaders SMAAEdgesShader / SMAAWeightsShader / SMAABlendShader.
function addAA(THREE, composer) {
  const smaa = THREE.SMAAPass && THREE.SMAAEdgesShader ? new THREE.SMAAPass(1, 1) : null;
  if (smaa) composer.addPass(smaa);
  const fxaa = THREE.FXAAShader ? new THREE.ShaderPass(THREE.FXAAShader) : null;
  if (fxaa) composer.addPass(fxaa);
  return { smaa, fxaa };
}

function tiltPass(THREE, horizontal) {
  const p = new THREE.ShaderPass(TiltShiftShader);
  p.uniforms.delta.value = new THREE.Vector2();
  p.userData = { horizontal };
  return p;
}

function outputPass(THREE) {
  const p = new THREE.ShaderPass(OutputShader);
  p.uniforms.lift.value = new THREE.Vector3();
  p.uniforms.gain.value = new THREE.Vector3(1, 1, 1);
  p.uniforms.resolution.value = new THREE.Vector2(1, 1);
  return p;
}

export function createPost(THREE, renderer, scene, camera) {
  if (!postAvailable(THREE)) return null;
  const size = new THREE.Vector2(1, 1);
  // Half-float buffers avoid banding in the dark gradients (WebGL2 only).
  const target = renderer.capabilities.isWebGL2
    ? new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat })
    : undefined;
  const composer = new THREE.EffectComposer(renderer, target);
  const renderPass = new THREE.RenderPass(scene, camera);
  composer.addPass(renderPass);
  const bloom = new THREE.UnrealBloomPass(size.clone(), BLOOM.strength, BLOOM.radius, BLOOM.threshold);
  composer.addPass(bloom);
  const tiltH = tiltPass(THREE, true);
  const tiltV = tiltPass(THREE, false);
  composer.addPass(tiltH);
  composer.addPass(tiltV);
  const outline = addOutline(THREE, composer, size, scene, camera);
  const output = outputPass(THREE);
  composer.addPass(output);
  const aa = addAA(THREE, composer);

  let ao = null;
  const px = { w: 1, h: 1 };
  const tilt = { focus: 0.5, amount: 0 };
  let f = { ssao: false, tilt: true, bloom: 1, aa: 'smaa' };

  function applyTilt() {
    const on = f.tilt && tilt.amount > TILT_MIN;
    [tiltH, tiltV].forEach((p) => {
      p.enabled = on;
      p.uniforms.focus.value = tilt.focus;
      p.uniforms.delta.value.set(p.userData.horizontal ? tilt.amount / px.w : 0, p.userData.horizontal ? 0 : tilt.amount / px.h);
    });
  }

  function applyBloom() {
    bloom.enabled = f.bloom > 0;
    if (bloom.enabled) bloom.setSize(Math.max(1, Math.round(px.w * f.bloom)), Math.max(1, Math.round(px.h * f.bloom)));
  }

  function applyAA() {
    const useSmaa = f.aa === 'smaa' && Boolean(aa.smaa);
    if (aa.smaa) aa.smaa.enabled = useSmaa;
    if (aa.fxaa) aa.fxaa.enabled = !useSmaa;
  }

  function apply() {
    const aoOn = Boolean(ao) && f.ssao;
    if (ao) ao.pass.enabled = aoOn;
    renderPass.enabled = !aoOn;
    applyTilt();
    applyBloom();
    applyAA();
  }
  apply();

  return {
    setSize(w, h, pixelRatio) {
      px.w = Math.max(1, Math.round(w * pixelRatio));
      px.h = Math.max(1, Math.round(h * pixelRatio));
      composer.setPixelRatio(pixelRatio);
      composer.setSize(w, h);
      ao?.pass.setSize(px.w, px.h);
      applyBloom();
      applyTilt();
      output.uniforms.resolution.value.set(px.w, px.h);
      aa.fxaa?.uniforms.resolution.value.set(1 / px.w, 1 / px.h);
    },
    // SSAO arrives later (extra scripts): slot it in instead of rebuilding the chain.
    addSSAO() {
      if (ao) return true;
      ao = createSSAO(THREE, renderer, scene, camera);
      if (!ao) return false;
      composer.insertPass(ao.pass, 1);
      ao.pass.setSize(px.w, px.h);
      apply();
      return true;
    },
    setFeatures(next) {
      f = { ...f, ...next };
      apply();
    },
    setOutline(objects) {
      if (!outline) return;
      outline.selectedObjects = objects;
      outline.enabled = objects.length > 0;
    },
    // focus: uv.y of the sharp band; amount: blur step in CSS px per tap (0 = off).
    setTiltShift(focus, amount, band) {
      tilt.focus = focus;
      tilt.amount = amount * (renderer.getPixelRatio() || 1);
      if (band != null) [tiltH, tiltV].forEach((p) => { p.uniforms.band.value = band; });
      applyTilt();
    },
    setGrade(g) {
      const u = output.uniforms;
      u.lift.value.set(...g.lift);
      u.gain.value.set(...g.gain);
      u.saturation.value = g.saturation;
      u.contrast.value = g.contrast;
      u.brightness.value = g.brightness;
    },
    setGrain(amount, seed) {
      output.uniforms.grain.value = amount;
      output.uniforms.seed.value = seed;
    },
    // Renders one frame with every pass on, so each shader is compiled now
    // and not the first time a tier or a hover needs it.
    warm(outlineTargets = []) {
      const saved = { f, selected: outline?.selectedObjects ?? [], outlineOn: outline?.enabled ?? false, amount: tilt.amount };
      f = { ssao: true, tilt: true, bloom: 1, aa: 'smaa' };
      tilt.amount = 1;
      apply();
      if (aa.fxaa) aa.fxaa.enabled = true;
      if (outline && outlineTargets.length) { outline.selectedObjects = outlineTargets; outline.enabled = true; }
      try {
        if (ao?.pass.enabled) ao.sync();
        composer.render(0);
      } finally {
        f = saved.f;
        tilt.amount = saved.amount;
        if (outline) { outline.selectedObjects = saved.selected; outline.enabled = saved.outlineOn; }
        apply();
      }
    },
    features() {
      return {
        ssao: Boolean(ao) && ao.pass.enabled, ssaoLoaded: Boolean(ao), tiltShift: tiltH.enabled,
        bloomScale: bloom.enabled ? f.bloom : 0, aa: aa.smaa?.enabled ? 'smaa' : aa.fxaa?.enabled ? 'fxaa' : 'none', outline: Boolean(outline),
      };
    },
    render(dt) {
      if (ao?.pass.enabled) ao.sync();
      composer.render(dt);
    },
    dispose() {
      composer.passes.forEach((p) => { if (p !== ao?.pass) p.dispose?.(); });
      ao?.dispose();
      [tiltH, tiltV, output].forEach((p) => p.material.dispose());
      aa.fxaa?.material.dispose();
      composer.renderTarget1.dispose();
      composer.renderTarget2.dispose();
    },
  };
}

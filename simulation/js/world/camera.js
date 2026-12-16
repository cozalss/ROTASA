// Orthographic isometric camera: presets tweened with GSAP, drag-pan and
// wheel-zoom within limits, and a slow drift for backdrop mode.
// Cinematic mode (opt-in, cinematic.js) adds breathing, filmic moves and
// punch-ins on top; the game's moves, the walker follow and drag/zoom always win.
import { VIEWS, BOUNDS } from './anchors.js';
import { CINE, filmicEase, punchEase, breathAt, approach } from './cinematic.js';

const AZIMUTH = 0.74;     // radians from +z towards +x
const ELEVATION = 0.6;    // radians above the horizon
const DISTANCE = 70;
const TWEEN_S = 1.15;
// While a preset is held, follow waits until the walker is this far inside the view (share of the half-size).
const HOLD_INSIDE = 0.9;

export function createCameraRig(THREE) {
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 220);
  const dir = new THREE.Vector3(Math.sin(AZIMUTH) * Math.cos(ELEVATION), Math.sin(ELEVATION), Math.cos(AZIMUTH) * Math.cos(ELEVATION));
  const right = new THREE.Vector3(Math.cos(AZIMUTH), 0, -Math.sin(AZIMUTH));
  const ahead = new THREE.Vector3(-Math.sin(AZIMUTH), 0, -Math.cos(AZIMUTH));
  const v = VIEWS.overview;
  // breath multiplies the visible height and sway shifts the view sideways;
  // both stay exactly 1 and 0 unless cinematic mode is (or was) on.
  const s = { x: v.target[0], y: v.target[1], z: v.target[2], span: v.span, fitW: v.fitW, breath: 1, sway: 0 };
  const drift = new THREE.Vector3();
  const look = new THREE.Vector3();
  let aspect = 1;
  let viewportH = 1;
  let tween = null;
  // A preset or focus the game asked for: the camera keeps it until the walker
  // walks into it (an entering walker no longer drags the camera away from
  // where they are going). Drag-pan or zoom ends the hold.
  let held = false;
  let cinematic = false;
  let idle = 0;          // seconds the camera has rested (cinematic breathing)

  function visibleHeight() {
    return Math.max(s.span, s.fitW / aspect);
  }

  function apply() {
    look.set(s.x, s.y, s.z).add(drift).addScaledVector(right, s.sway);
    camera.position.copy(look).addScaledVector(dir, DISTANCE);
    camera.lookAt(look);
    const h = (visibleHeight() * s.breath) / 2;
    camera.left = -h * aspect;
    camera.right = h * aspect;
    camera.top = h;
    camera.bottom = -h;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }

  function clamp() {
    s.x = Math.min(BOUNDS.maxX, Math.max(BOUNDS.minX, s.x));
    s.z = Math.min(BOUNDS.maxZ, Math.max(BOUNDS.minZ, s.z));
    s.span = Math.min(BOUNDS.maxSpan, Math.max(BOUNDS.minSpan, s.span));
  }

  function kill() {
    if (tween) tween.kill();
    tween = null;
  }

  // Folds breathing into the real view (no visible jump) before the player drags or zooms.
  function commitBreath() {
    idle = 0;
    if (s.breath === 1 && s.sway === 0) return;
    s.span *= s.breath;
    s.fitW *= s.breath;
    s.x += right.x * s.sway;
    s.z += right.z * s.sway;
    s.breath = 1;
    s.sway = 0;
  }

  function tweenTo(to, duration, ease) {
    return new Promise((resolve) => {
      tween = window.gsap.to(s, {
        ...to, duration, ease, onUpdate: apply,
        onComplete: () => { tween = null; idle = 0; resolve(); },
        onInterrupt: resolve,
      });
    });
  }

  // Move to a target/span; resolves when the camera arrives. Breathing eases
  // back to none along the way.
  function moveTo(target, span, fitW, { instant = false } = {}) {
    kill();
    held = true;
    idle = 0;
    const to = { x: target[0], y: target[1], z: target[2], span, fitW, breath: 1, sway: 0 };
    if (instant || !window.gsap) {
      Object.assign(s, to);
      clamp();
      apply();
      return Promise.resolve();
    }
    return cinematic ? tweenTo(to, CINE.tweenS, filmicEase) : tweenTo(to, TWEEN_S, 'power3.inOut');
  }

  return {
    camera,
    dir,
    get span() { return s.span; },
    setView(id, opts) {
      const view = VIEWS[id];
      if (!view) return Promise.resolve();
      return moveTo(view.target, view.span, view.fitW, opts);
    },
    focus(x, y, z, opts = {}) {
      const span = opts.span ?? Math.min(s.span, 9);
      return moveTo([x, y, z], span, Math.min(s.fitW, span * 1.4), opts);
    },
    resize(w, h) {
      aspect = Math.max(0.1, w / Math.max(1, h));
      viewportH = Math.max(1, h);
      apply();
    },
    // Drag-pan by a pixel delta.
    pan(dx, dy) {
      kill();
      held = false;
      commitBreath();
      const upp = visibleHeight() / viewportH;
      s.x += (-right.x * dx + ahead.x * dy / Math.sin(ELEVATION)) * upp;
      s.z += (-right.z * dx + ahead.z * dy / Math.sin(ELEVATION)) * upp;
      clamp();
      apply();
    },
    zoom(factor) {
      kill();
      held = false;
      commitBreath();
      s.span *= factor;
      s.fitW = Math.min(s.fitW, s.span * 1.6);
      clamp();
      apply();
    },
    // Keep a point (the walking avatar) inside the central part of the view.
    follow(p, dt) {
      if (tween) return;
      const rel = look.set(p.x - s.x, 0, p.z - s.z);
      const sx = rel.dot(right);
      const sy = rel.dot(ahead) * Math.sin(ELEVATION);
      const h = (visibleHeight() * s.breath) / 2;
      const w = h * aspect;
      if (held) {
        if (Math.abs(sx) > w * HOLD_INSIDE || Math.abs(sy) > h * HOLD_INSIDE) return;
        held = false;
      }
      const k = Math.min(1, dt * 2.5);
      const ox = Math.abs(sx) > w * 0.6 ? (sx - Math.sign(sx) * w * 0.6) * k : 0;
      const oy = Math.abs(sy) > h * 0.55 ? (sy - Math.sign(sy) * h * 0.55) * k : 0;
      if (!ox && !oy) return;
      idle = 0;
      s.x += right.x * ox + ahead.x * oy / Math.sin(ELEVATION);
      s.z += right.z * ox + ahead.z * oy / Math.sin(ELEVATION);
      clamp();
      apply();
    },
    setDrift(t, amount) {
      drift.set(Math.sin(t * 0.045) * 1.4 * amount, 0, Math.cos(t * 0.037) * 0.9 * amount);
      apply();
    },
    setCinematic(on) { cinematic = Boolean(on); },
    // True while breathing is still applied (it eases out after cinematic mode ends).
    get breathing() { return s.breath !== 1 || s.sway !== 0; },
    // Once per frame. on: cinematic and explore mode; walking: the follow may move the camera.
    breathe(dt, on, walking) {
      if (tween) return;
      if (!on || (walking && !held)) idle = 0;
      else idle += dt;
      const target = on ? breathAt(idle) : { scale: 1, sway: 0 };
      const settled = !on && Math.abs(s.breath - 1) < 1e-4 && Math.abs(s.sway) < 1e-4;
      s.breath = settled ? 1 : approach(s.breath, target.scale, dt, CINE.relax);
      s.sway = settled ? 0 : approach(s.sway, target.sway, dt, CINE.relax);
      apply();
    },
    // Drops breathing at once (reduced motion).
    settle() {
      s.breath = 1;
      s.sway = 0;
      idle = 0;
      apply();
    },
    // A quick push to (x, y, z) at zoom times the current visible span, over ms of real time.
    punch(x, y, z, zoom, ms) {
      const gsap = window.gsap;
      if (!gsap) return Promise.resolve();
      kill();
      held = true;
      idle = 0;
      const scale = gsap.globalTimeline?.timeScale?.() || 1;
      const span = Math.max(CINE.punchMinSpan, s.span * s.breath * zoom);
      const fitW = Math.min(s.fitW * s.breath * zoom, span * 1.6);
      return tweenTo({ x, y, z, span, fitW, breath: 1, sway: 0 }, (ms / 1000) * scale, punchEase);
    },
    apply,
    dispose: kill,
  };
}

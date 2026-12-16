// Ghost cursor for the auto-play demo: glides to what the autopilot is about
// to click and shows the press, so the audience can follow along. Motion is
// one rAF loop while gliding (none when idle) plus WAAPI for the press; never
// GSAP, whose global timeline the demo speeds up.
import { h } from '../ui/dom.js';
import { reducedMotion } from '../game/panel.js';
import { ensureFxStyles } from './fx-styles.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
// Classic pointer, tip at (0, 0) of the view box.
const ARROW = 'M0 0V17.2L4.4 13L7.4 19.9L10.4 18.6L7.4 11.8H13.4Z';
const MIN_MS = 180;
const MAX_MS = 420;
const MS_PER_PX = 0.18;
const ARC = 0.07; // sideways bow of the path, as a share of the distance
const SETTLE_MS = 450; // extra time to follow a target that is still scrolling
const STILL_FRAMES = 3;
const STILL_PX = 0.75;
const GUARD_MS = 300;
const MAX_LEAN = 9;
const PRESS_MS = 140;
const RIPPLE_MS = 640;
const SPOT_MS = 700;
const SPOT_PAD = 6;
const EDGE = 8;
const START_LIFT = 72; // the first glide starts this far above the bottom edge

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
// Ease-out with a small overshoot (easeOutBack, low tension).
const easeOutBack = (p, s = 0.7) => 1 + (s + 1) * (p - 1) ** 3 + s * (p - 1) ** 2;

function svgEl(tag, attrs) {
  const el = document.createElementNS(SVG_NS, tag);
  Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
  return el;
}

function buildArrow() {
  const svg = svgEl('svg', { class: 'dfx-cursor-arrow', viewBox: '-1.6 -1.6 17 23', 'aria-hidden': 'true' });
  const defs = svgEl('defs', {});
  const blur = svgEl('filter', { id: 'dfx-cursor-soft', x: '-50%', y: '-50%', width: '200%', height: '200%' });
  blur.append(svgEl('feGaussianBlur', { stdDeviation: '0.9' }));
  defs.append(blur);
  const shadow = svgEl('path', { d: ARROW, fill: 'rgba(2, 6, 14, 0.55)', transform: 'translate(0.9 1.5)', filter: 'url(#dfx-cursor-soft)' });
  const body = svgEl('path', { d: ARROW, fill: '#ffffff', stroke: '#0b1626', 'stroke-width': '1.1', 'stroke-linejoin': 'round' });
  svg.append(defs, shadow, body);
  return svg;
}

function buildNodes() {
  const arrow = buildArrow();
  const root = h('div', { class: 'dfx-cursor', 'aria-hidden': 'true' }, h('span', { class: 'dfx-cursor-halo' }));
  root.append(arrow);
  const ring = h('span', { class: 'dfx-ring' });
  const ring2 = h('span', { class: 'dfx-ring is-soft' });
  const tap = h('span', { class: 'dfx-tap' });
  const press = h('div', { class: 'dfx-press', 'aria-hidden': 'true' }, ring, ring2, tap);
  const spot = h('div', { class: 'dfx-spot', 'aria-hidden': 'true' });
  document.body.append(spot, press, root);
  return { root, arrow, press, ring, ring2, tap, spot };
}

// The live centre of an element, kept on screen; `fallback` when it is gone.
function centreOf(el, fallback) {
  if (!el?.isConnected) return fallback;
  const r = el.getBoundingClientRect();
  if (!r.width && !r.height) return fallback;
  return {
    x: clamp(r.left + r.width / 2, EDGE, window.innerWidth - EDGE),
    y: clamp(r.top + r.height / 2, EDGE, window.innerHeight - EDGE),
  };
}

function glideMs(from, to) {
  return clamp(MIN_MS + Math.hypot(to.x - from.x, to.y - from.y) * MS_PER_PX, MIN_MS, MAX_MS);
}

// Unit normal of the path, pointing up-ish so the bow reads like a wrist arc.
function bowOf(from, to) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.hypot(dx, dy) || 1;
  const sign = dx >= 0 ? -1 : 1;
  return { x: (-dy / len) * sign * len * ARC, y: (dx / len) * sign * len * ARC };
}

/** createCursor() -> { moveTo(el), press({ spotlight }), hide(), show(), dispose() } */
export function createCursor() {
  ensureFxStyles();
  const n = buildNodes();
  const pos = { x: window.innerWidth / 2, y: window.innerHeight - START_LIFT };
  let started = false;
  let visible = true;
  let lastEl = null;
  let raf = 0;
  let guard = 0;
  let settle = null; // resolves the glide in progress
  let pressAnims = [];

  const draw = (x, y, lean = 0) => {
    pos.x = x;
    pos.y = y;
    n.root.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${lean.toFixed(2)}deg)`;
  };
  const syncVisible = () => n.root.classList.toggle('is-on', started && visible);

  function finishGlide() {
    cancelAnimationFrame(raf);
    clearTimeout(guard);
    raf = 0;
    const done = settle;
    settle = null;
    done?.();
  }

  function glide(el, resolve) {
    const from = { x: pos.x, y: pos.y };
    let last = centreOf(el, from);
    const ms = glideMs(from, last);
    const bow = bowOf(from, last);
    const t0 = performance.now();
    let still = 0;
    let lean = 0;
    settle = resolve;
    // rAF stops in a background tab; the demo must not wait on it forever.
    guard = setTimeout(() => {
      draw(last.x, last.y);
      finishGlide();
    }, ms + SETTLE_MS + GUARD_MS);
    const frame = (now) => {
      const aim = centreOf(el, last); // read first, then write
      const p = Math.min(1, (now - t0) / ms);
      if (p < 1) {
        const e = easeOutBack(p);
        const arc = Math.sin(Math.PI * p);
        const x = from.x + (aim.x - from.x) * e + bow.x * arc;
        lean = clamp(lean * 0.6 + (x - pos.x) * 0.25, -MAX_LEAN, MAX_LEAN);
        draw(x, from.y + (aim.y - from.y) * e + bow.y * arc, lean);
      } else {
        still = Math.hypot(aim.x - last.x, aim.y - last.y) < STILL_PX ? still + 1 : 0;
        draw(aim.x, aim.y, 0);
        if (still >= STILL_FRAMES || now - t0 > ms + SETTLE_MS) { finishGlide(); return; }
      }
      last = aim;
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
  }

  /** Glides to the element's live centre; resolves on arrival. */
  function moveTo(el) {
    finishGlide();
    lastEl = el;
    if (!started) {
      draw(pos.x, pos.y);
      started = true;
      syncVisible();
    }
    if (reducedMotion()) {
      const at = centreOf(el, pos);
      draw(at.x, at.y);
      return Promise.resolve();
    }
    return new Promise((resolve) => glide(el, resolve));
  }

  // The outline sits on the element's rect; the pulse is in the keyframes so
  // the scale never multiplies the offset.
  function spotlight(el) {
    if (!el?.isConnected) return null;
    const r = el.getBoundingClientRect();
    const radius = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
    Object.assign(n.spot.style, {
      width: `${r.width + SPOT_PAD * 2}px`,
      height: `${r.height + SPOT_PAD * 2}px`,
      borderRadius: `${radius + SPOT_PAD}px`,
    });
    const at = `translate3d(${(r.left - SPOT_PAD).toFixed(1)}px, ${(r.top - SPOT_PAD).toFixed(1)}px, 0)`;
    const frames = reducedMotion()
      ? [{ opacity: 1, transform: at }, { opacity: 1, transform: at }]
      : [
        { opacity: 0, transform: `${at} scale(1.08)` },
        { opacity: 1, transform: `${at} scale(1)`, offset: 0.2 },
        { opacity: 1, transform: `${at} scale(1)`, offset: 0.65 },
        { opacity: 0, transform: `${at} scale(1.02)` },
      ];
    return n.spot.animate(frames, { duration: SPOT_MS, easing: 'ease-out' });
  }

  function rippleAnims() {
    if (reducedMotion()) {
      return [n.ring.animate([{ opacity: 0.8, transform: 'scale(0.6)' }, { opacity: 0.8, transform: 'scale(0.6)' }], { duration: PRESS_MS + 40 })];
    }
    const ring = [{ opacity: 0.95, transform: 'scale(0.2)' }, { opacity: 0, transform: 'scale(1)' }];
    return [
      n.arrow.animate([{ transform: 'scale(1)' }, { transform: 'scale(0.78)', offset: 0.4 }, { transform: 'scale(1)' }],
        { duration: PRESS_MS, easing: 'ease-out' }),
      n.ring.animate(ring, { duration: RIPPLE_MS, easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)' }),
      n.ring2.animate(ring, { duration: RIPPLE_MS + 120, delay: 70, easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)', fill: 'backwards' }),
      n.tap.animate([{ opacity: 0.95, transform: 'scale(0.3)' }, { opacity: 0, transform: 'scale(1.5)' }],
        { duration: 240, easing: 'ease-out' }),
    ];
  }

  /** Click feedback at the cursor; resolves when the press feel is done. */
  function press({ spotlight: lit = false } = {}) {
    pressAnims.forEach((a) => a.cancel());
    pressAnims = [];
    const wait = new Promise((resolve) => setTimeout(resolve, PRESS_MS));
    if (!started || !visible) return wait; // nothing on screen to press with
    n.press.style.transform = `translate3d(${pos.x.toFixed(1)}px, ${pos.y.toFixed(1)}px, 0)`;
    pressAnims = [...rippleAnims(), lit ? spotlight(lastEl) : null].filter(Boolean);
    return wait;
  }

  function hide() {
    visible = false;
    syncVisible();
  }

  function show() {
    visible = true;
    syncVisible();
  }

  function dispose() {
    finishGlide();
    pressAnims.forEach((a) => a.cancel());
    [n.root, n.press, n.spot].forEach((el) => el.remove());
  }

  return { moveTo, press, hide, show, dispose };
}

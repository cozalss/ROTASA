// Shared campus-network layout and seat gauge for the briefing hero, plus the
// static 2D canvas version used when Three.js or WebGL is not available.
// Colours here are drawn into a canvas, so they are literal on purpose.
import { translate as t } from '../i18n/i18n.js';

const CAMPUS_COUNT = 18;
const INNER_RING = 7;
const BLOCK_COUNT = 90;

// The seat gauge: one section of 400 seats (the largest quota KAY-412 allows).
// Release 3.4 let two students take the last seat at once, again and again,
// until 640 were enrolled. Across all sections 1,900 students were over quota.
export const CAPACITY = 400;
export const OVERFLOW = 640;
// One loop of the gauge, as fractions: fill to 400, hold "full", overflow, hold.
export const FULL_AT = 0.3;
export const OVER_FROM = 0.4;
export const OVER_TO = 0.78;
// Reduced motion and the 2D fallback show the end state.
export const STILL_PROGRESS = 0.9;

const ease = (k) => 1 - Math.pow(1 - k, 3);
const clamp01 = (k) => Math.max(0, Math.min(1, k));

/** Students enrolled in the section at a point of the loop (0..1). */
export function seatsAt(progress) {
  if (progress < FULL_AT) return Math.round(CAPACITY * ease(progress / FULL_AT));
  if (progress < OVER_FROM) return CAPACITY;
  const k = clamp01((progress - OVER_FROM) / (OVER_TO - OVER_FROM));
  return Math.round(CAPACITY + (OVERFLOW - CAPACITY) * ease(k));
}

function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Deterministic, so the 3D scene and the 2D fallback show the same network:
// 18 campuses in two rings around one Kampüsya server at the origin.
export function buildNetwork() {
  const rand = seeded(3401);
  const campuses = Array.from({ length: CAMPUS_COUNT }, (_, i) => {
    const inner = i < INNER_RING;
    const n = inner ? INNER_RING : CAMPUS_COUNT - INNER_RING;
    const k = inner ? i : i - INNER_RING;
    const angle = ((k + (inner ? 0.25 : 0)) / n) * Math.PI * 2 + (rand() - 0.5) * 0.28;
    const radius = (inner ? 7.5 : 13.5) + (rand() - 0.5) * 2.2;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius * 0.82;
    const buildings = Array.from({ length: 3 + Math.floor(rand() * 3) }, (_, b) => {
      const a = (b / 4) * Math.PI * 2 + rand();
      const r = b === 0 ? 0 : 0.45 + rand() * 0.35;
      return { dx: Math.cos(a) * r, dz: Math.sin(a) * r, w: 0.35 + rand() * 0.35, d: 0.3 + rand() * 0.3, h: b === 0 ? 0.9 + rand() * 0.5 : 0.25 + rand() * 0.45 };
    });
    return { x, z, angle, radius, buildings };
  });
  // The highlighted campus: an inner one on the open, front-right side of the view.
  const hot = campuses.slice(0, INNER_RING).reduce((best, c, i, all) => (c.x - c.z * 0.4 > all[best].x - all[best].z * 0.4 ? i : best), 0);
  // Faint campus-to-campus links: each campus to its nearest neighbour on the same ring.
  const ties = campuses.map((c, i) => {
    let best = -1;
    let dist = Infinity;
    campuses.forEach((o, j) => {
      const d = Math.hypot(o.x - c.x, o.z - c.z);
      if (j !== i && d < dist && (i < INNER_RING) === (j < INNER_RING)) { dist = d; best = j; }
    });
    return [i, best];
  });
  const blocks = Array.from({ length: BLOCK_COUNT }, () => {
    const a = rand() * Math.PI * 2;
    const r = 21 + rand() * 15;
    return { x: Math.cos(a) * r, z: Math.sin(a) * r, w: 0.8 + rand() * 1.6, d: 0.8 + rand() * 1.6, h: 0.3 + rand() * rand() * 3 };
  });
  return { campuses, hot, ties, blocks };
}

// ------------------------------------------------------------ seat gauge ---
export const GAUGE_INK = {
  panel: 'rgba(6,13,23,0.82)', edge: 'rgba(143,214,207,0.22)', track: '#14283d', soft: '#8fa3b8',
  text: '#e6edf5', fill: '#3cc4b8', full: '#ff8a3d', alert: '#ff5a4f',
};
const MONO = '"JetBrains Mono", Consolas, monospace';
const DISPLAY = '"Big Shoulders Display", "Arial Narrow", "Roboto Condensed", sans-serif';

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

/**
 * Draws the seat gauge into a w × h box: the 400-seat section as an outlined
 * track, then the red overflow running past its end to 640.
 */
export function drawGauge(g, x, y, w, h, enrolled, { flicker = 1 } = {}) {
  const I = GAUGE_INK;
  const over = enrolled > CAPACITY;
  const full = enrolled >= CAPACITY;
  const pad = h * 0.13;
  g.save();
  roundRect(g, x, y, w, h, h * 0.08);
  g.fillStyle = I.panel;
  g.fill();
  g.strokeStyle = over ? 'rgba(255,90,79,0.45)' : I.edge;
  g.lineWidth = Math.max(1, h * 0.012);
  g.stroke();

  const fs = (k) => Math.max(9, Math.round(h * k));
  const tag = over ? `+${(enrolled - CAPACITY).toLocaleString('en-US')} over quota` : full ? 'FULL' : `${CAPACITY - enrolled} seats left`;
  const section = t('Section CENG 101 · 03');
  // The top row holds the section on the left and the status on the right; shrink both if they would touch.
  let top = fs(0.1);
  g.font = `700 ${top}px ${MONO}`;
  const room = w - pad * 2 - h * 0.08;
  const need = g.measureText(section).width + g.measureText(t(tag)).width;
  if (need > room) top = Math.max(7, Math.floor((top * room) / need));
  g.textBaseline = 'alphabetic';
  g.textAlign = 'left';
  g.font = `600 ${top}px ${MONO}`;
  g.fillStyle = I.soft;
  g.fillText(section, x + pad, y + pad + h * 0.09);
  const count = over ? `${enrolled.toLocaleString('en-US')} enrolled` : `${enrolled} / ${CAPACITY}`;
  g.font = `800 ${fs(0.27)}px ${DISPLAY}`;
  g.fillStyle = over ? I.alert : full ? I.full : I.text;
  if (over) { g.shadowColor = 'rgba(255,90,79,0.6)'; g.shadowBlur = h * 0.12; }
  g.fillText(t(count), x + pad, y + pad + h * 0.38);
  g.shadowBlur = 0;
  g.textAlign = 'right';
  g.font = `700 ${top}px ${MONO}`;
  g.fillStyle = full ? (over ? I.alert : I.full) : I.soft;
  g.fillText(t(tag), x + w - pad, y + pad + h * 0.09);

  // Bar: the full width is 640 students; the outlined part is the 400 seats.
  const bx = x + pad;
  const bw = w - pad * 2;
  const by = y + h * 0.62;
  const bh = h * 0.15;
  const cap = bw * (CAPACITY / OVERFLOW);
  g.fillStyle = I.track;
  g.fillRect(bx, by, cap, bh);
  const inside = Math.min(enrolled, CAPACITY) / OVERFLOW;
  g.fillStyle = full ? I.full : I.fill;
  g.fillRect(bx, by, bw * inside, bh);
  if (over) {
    const ow = bw * ((enrolled - CAPACITY) / OVERFLOW);
    g.globalAlpha = 0.35 + 0.65 * flicker;
    g.fillStyle = I.alert;
    const stripe = Math.max(4, bh * 0.7);
    for (let sx = 0; sx < ow; sx += stripe * 1.6) g.fillRect(bx + cap + sx, by, Math.min(stripe, ow - sx), bh);
    g.globalAlpha = 1;
    g.fillStyle = 'rgba(255,90,79,0.35)';
    g.fillRect(bx + cap, by + bh * 0.42, ow, bh * 0.16);
  }
  g.strokeStyle = I.text;
  g.lineWidth = Math.max(1, h * 0.012);
  g.strokeRect(bx, by, cap, bh);
  // The quota line.
  g.fillStyle = I.text;
  g.fillRect(bx + cap - 1, by - bh * 0.5, Math.max(2, h * 0.016), bh * 1.6);
  g.font = `600 ${fs(0.1)}px ${MONO}`;
  g.textAlign = 'left';
  g.fillStyle = I.soft;
  g.fillText('0', bx, by + bh + h * 0.12);
  g.textAlign = 'center';
  g.fillStyle = I.text;
  g.fillText(t(`${CAPACITY} seats`), bx + cap, by + bh + h * 0.12);
  g.textAlign = 'right';
  g.fillStyle = over ? I.alert : I.soft;
  g.fillText(OVERFLOW.toLocaleString('en-US'), bx + bw, by + bh + h * 0.12);
  g.restore();
}

// ------------------------------------------------------------ 2D canvas ---
const INK = {
  bg: '#060d17', grid: '#10243a', link: 'rgba(43,125,134,0.7)', tie: 'rgba(43,125,134,0.28)', campus: '143,214,207',
  hub: '#3cc4b8', hot: '#ff8a3d', alert: '#ff5a4f', building: '#1d3a57',
};

export function mountFlatScene(container) {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  container.append(canvas);
  const net = buildNetwork();
  const paint = () => {
    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const g = canvas.getContext('2d');
    if (!g) return;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawFlat(g, w, h, net);
  };
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(paint) : null;
  if (ro) ro.observe(container); else window.addEventListener('resize', paint);
  paint();
  return () => {
    if (ro) ro.disconnect(); else window.removeEventListener('resize', paint);
    canvas.remove();
  };
}

function glowDot(g, x, y, r, rgb) {
  const grad = g.createRadialGradient(x, y, 0, x, y, r);
  grad.addColorStop(0, `rgba(${rgb},1)`);
  grad.addColorStop(0.3, `rgba(${rgb},0.6)`);
  grad.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = grad;
  g.fillRect(x - r, y - r, r * 2, r * 2);
}

// A link from the server to a campus, bowed slightly like the 3D arcs.
function link(g, a, b) {
  const mx = (a[0] + b[0]) / 2;
  const my = (a[1] + b[1]) / 2 - Math.hypot(b[0] - a[0], b[1] - a[1]) * 0.18;
  g.beginPath();
  g.moveTo(a[0], a[1]);
  g.quadraticCurveTo(mx, my, b[0], b[1]);
  g.stroke();
}

function drawFlat(g, w, h, net) {
  g.fillStyle = INK.bg;
  g.fillRect(0, 0, w, h);
  g.strokeStyle = INK.grid;
  g.lineWidth = 1;
  for (let x = 0.5; x < w; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
  for (let y = 0.5; y < h; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }

  const wide = w / h > 1.25;
  const cx = wide ? w * 0.66 : w * 0.5;
  const cy = h * (wide ? 0.58 : 0.3);
  const s = Math.min((wide ? w * 0.32 : w * 0.44) / 15, (h * 0.4) / (15 * 0.6));
  const at = (p) => [cx + p.x * s, cy + p.z * s * 0.6];
  const hub = at({ x: 0, z: 0 });

  g.lineWidth = 1;
  g.strokeStyle = INK.tie;
  net.ties.forEach(([i, j]) => { const a = at(net.campuses[i]); const b = at(net.campuses[j]); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); });
  g.lineWidth = 1.5;
  g.strokeStyle = INK.link;
  net.campuses.forEach((c, i) => { if (i !== net.hot) link(g, hub, at(c)); });
  g.lineWidth = 3;
  g.strokeStyle = INK.hot;
  const hotAt = at(net.campuses[net.hot]);
  link(g, hub, hotAt);

  net.campuses.forEach((c, i) => {
    const [x, y] = at(c);
    g.fillStyle = INK.building;
    c.buildings.forEach((b) => g.fillRect(x + b.dx * s - (b.w * s) / 2, y + b.dz * s * 0.6 - b.h * s, b.w * s, b.h * s));
    glowDot(g, x, y, i === net.hot ? 10 : 7, i === net.hot ? '255,90,79' : INK.campus);
  });

  g.fillStyle = INK.hub;
  g.beginPath();
  for (let k = 0; k < 6; k++) {
    const a = (Math.PI / 3) * k;
    g.lineTo(hub[0] + Math.cos(a) * 11, hub[1] + Math.sin(a) * 7);
  }
  g.closePath();
  g.fill();
  glowDot(g, hub[0], hub[1], 22, '60,196,184');

  g.strokeStyle = INK.alert;
  g.lineWidth = 2;
  g.beginPath();
  g.ellipse(hotAt[0], hotAt[1], 13, 8, 0, 0, Math.PI * 2);
  g.stroke();
  g.font = '700 11px "JetBrains Mono", Consolas, monospace';
  g.textAlign = 'center';
  g.fillStyle = INK.alert;
  g.fillText(t('FULL'), hotAt[0], hotAt[1] - 16);

  const gw = Math.min(wide ? w * 0.3 : w * 0.62, 360);
  const gh = gw * 0.34;
  if (wide) drawGauge(g, Math.min(w - gw - 24, cx + s * 4), Math.max(16, cy - h * 0.48), gw, gh, OVERFLOW);
  else drawGauge(g, (w - gw) / 2, Math.max(12, cy - s * 15 * 0.6 - gh * 0.4), gw, gh, OVERFLOW);
}

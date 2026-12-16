// The demo's broadcast lower-third: a kicker tab with the chapter, a 7-stop
// route the shuttle bus drives along, and the caption, revealed word by word
// with numbers, TMMi codes and evidence ids picked out in orange. The
// controls are a separate pill at the bottom right. Text goes through h()
// and t(), so it is translated like the rest of the game.
import { h } from '../ui/dom.js';
import { translate as t } from '../i18n/i18n.js';

const STYLESHEET = 'css/demo.css';
const SVG_NS = 'http://www.w3.org/2000/svg';
const CHAPTERS = 7;
const STEP_NAMES = ['Prologue', 'Plan', 'Collect evidence', 'Assess', 'Conclude', 'Report', 'Improve', 'Reflect'];
// Word stagger: up to 22 ms a word, but the whole reveal stays under ~560 ms.
const WORD_STEP_MS = 22;
const REVEAL_MAX_MS = 560;
const GHOST_MS = 220;
// Longer captions get a slightly smaller size so the panel keeps its height.
const LONG_CAPTION = 150;

// Evidence ids, TMMi codes and goals, ticket ids, money, percentages, plain
// numbers (with an optional minutes unit). Order matters: earlier wins.
const HL_PATTERN = new RegExp([
  '\\([A-Z]\\d?\\)',
  '\\b(?:TPS|TPL|TMC|TDE|TEV|IH)(?:\\s?G\\d(?:\\s?[–-]\\s?G?\\d)?)?\\b',
  '\\bG\\d(?:[–-]G?\\d)?\\b',
  '\\b[A-Z]{2,}-\\d+\\b',
  '(?:TRY|₺)\\s?\\d[\\d.,]*\\d',
  '%\\d+(?:[.,]\\d+)?',
  '(?<![\\p{L}\\d.,])\\d+(?:[.,/]\\d+)*(?:\\s?%)?(?:\\s(?:dakika|minutes?|min|dk)\\b)?',
].join('|'), 'gu');

/** Splits a caption into [{ text, hl }]; joining the texts gives the input back. */
export function splitCaption(text) {
  const src = String(text ?? '');
  const parts = [];
  let last = 0;
  for (const m of src.matchAll(HL_PATTERN)) {
    if (m.index > last) parts.push({ text: src.slice(last, m.index), hl: false });
    parts.push({ text: m[0], hl: true });
    last = m.index + m[0].length;
  }
  if (last < src.length) parts.push({ text: src.slice(last), hl: false });
  return parts;
}

export function progressText(step) {
  return step > 0 ? `Chapter ${step} of ${CHAPTERS}` : 'Prologue';
}

function addStylesheet() {
  if (document.querySelector(`link[href="${STYLESHEET}"]`)) return;
  document.head.append(h('link', { rel: 'stylesheet', href: STYLESHEET }));
}

function svg(tag, attrs, ...kids) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  el.append(...kids);
  return el;
}

function icon(...shapes) {
  return svg('svg', { class: 'demo-ico', viewBox: '0 0 16 16', 'aria-hidden': 'true', focusable: 'false' }, ...shapes);
}

// A small shuttle bus: body, windows, a stripe and two wheels.
function busIcon() {
  return svg('svg', { class: 'demo-bus', viewBox: '0 0 30 18', 'aria-hidden': 'true', focusable: 'false' },
    svg('rect', { x: 1, y: 2, width: 26, height: 11, rx: 3, fill: '#ff8a3d' }),
    svg('path', { d: 'M24 4h1.5a1.5 1.5 0 0 1 1.5 1.5V9h-3z', fill: '#0b1626' }),
    svg('rect', { x: 4, y: 4.5, width: 17, height: 4, rx: 1, fill: '#0b1626' }),
    svg('rect', { x: 1, y: 10, width: 26, height: 1.2, fill: '#ffd0a8' }),
    svg('circle', { cx: 7.5, cy: 14, r: 2.6, fill: '#e6edf5', stroke: '#0b1626', 'stroke-width': 1.4 }),
    svg('circle', { cx: 21, cy: 14, r: 2.6, fill: '#e6edf5', stroke: '#0b1626', 'stroke-width': 1.4 }));
}

function buildRoute() {
  const stops = Array.from({ length: CHAPTERS }, (_, i) => h('span', { class: 'demo-stop', style: { '--i': i + 1 } }));
  const route = h('div', { class: 'demo-route', 'aria-hidden': 'true', style: { '--p': 0 } },
    h('span', { class: 'demo-route-track' }),
    h('span', { class: 'demo-route-fill' }),
    stops,
    h('span', { class: 'demo-route-car' }, busIcon()));
  return { route, stops };
}

function buildKicker() {
  const num = h('span', { class: 'demo-kick-num' });
  const name = h('span', { class: 'demo-kick-name' });
  const label = h('span', { class: 'demo-progress-text demo-sr' }, progressText(0));
  const tab = h('p', { class: 'demo-kick' },
    h('span', { class: 'demo-live', 'aria-hidden': 'true' }), num, name, label);
  const paused = h('span', { class: 'demo-paused-badge', 'aria-hidden': 'true' }, 'Paused');
  const mode = h('span', { class: 'demo-mode', 'aria-hidden': 'true' }, 'Expert path');
  return { tab, num, name, label, paused, mode };
}

function controlButton({ id, label, key, keyName, glyph, onClick }) {
  return h('button', { type: 'button', class: 'demo-ctl-btn', id, 'aria-keyshortcuts': keyName, onClick },
    glyph, h('span', { class: 'demo-ctl-label' }, label), h('kbd', { class: 'demo-kbd', 'aria-hidden': 'true' }, key));
}

const SOUND_LABELS = { on: 'Mute sound', off: 'Turn sound on' };

// A speaker with sound waves when on, with a cross when muted.
function soundButton(onSound, on) {
  const stroke = { stroke: 'currentColor', 'stroke-width': 1.6, 'stroke-linecap': 'round', fill: 'none' };
  const btn = controlButton({ id: 'demo-sound', label: SOUND_LABELS[on ? 'on' : 'off'], key: 'M', keyName: 'M', onClick: onSound,
    glyph: icon(svg('path', { d: 'M1.5 6h3l4-3.5v11l-4-3.5h-3z' }),
      svg('path', { class: 'demo-ico-on', d: 'M11 5.6a3.4 3.4 0 0 1 0 4.8M12.9 3.7a6 6 0 0 1 0 8.6', ...stroke }),
      svg('path', { class: 'demo-ico-muted', d: 'M11 6l4 4M15 6l-4 4', ...stroke })) });
  btn.dataset.sound = on ? 'on' : 'off';
  return btn;
}

function buildControls({ onToggle, onSkip, exitUrl, onSound, soundOn = true }) {
  const pause = controlButton({ id: 'demo-pause', label: 'Pause', key: 'Space', keyName: 'Space', onClick: onToggle,
    glyph: icon(svg('path', { class: 'demo-ico-pause', d: 'M4 3h3v10H4zM9 3h3v10H9z' }), svg('path', { class: 'demo-ico-play', d: 'M4.5 2.5v11l9-5.5z' })) });
  pause.setAttribute('aria-pressed', 'false');
  const skip = controlButton({ id: 'demo-skip', label: 'Skip step', key: '→', keyName: 'ArrowRight', onClick: onSkip,
    glyph: icon(svg('path', { d: 'M3 2.5v11l7.5-5.5zM11 2.5h2.5v11H11z' })) });
  const exit = h('a', { class: 'demo-ctl-btn demo-ctl-exit', id: 'demo-exit', href: exitUrl },
    icon(svg('path', { d: 'M3.5 3.5l9 9M12.5 3.5l-9 9', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', fill: 'none' })),
    h('span', { class: 'demo-ctl-label' }, 'Exit demo'));
  const sound = typeof onSound === 'function' ? soundButton(onSound, Boolean(soundOn)) : null;
  const bar = h('div', { class: 'demo-ctl', role: 'group', 'aria-label': 'Demo controls' }, pause, skip, sound, exit);
  return { bar, pause, skip, sound };
}

// Each whitespace-separated word is one animated inline-block, so a
// highlighted number and its suffix ("%73’ü") never break apart.
function wordNodes(text) {
  const nodes = [];
  const words = [];
  let word = null;
  for (const seg of splitCaption(text)) {
    for (const piece of seg.text.split(/(\s+)/)) {
      if (!piece) continue;
      if (/^\s+$/.test(piece)) { nodes.push(document.createTextNode(piece)); word = null; continue; }
      if (!word) { word = document.createElement('span'); word.className = 'demo-w'; words.push(word); nodes.push(word); }
      word.append(seg.hl ? markNode(piece) : document.createTextNode(piece));
    }
  }
  const step = Math.min(WORD_STEP_MS, REVEAL_MAX_MS / Math.max(1, words.length - 1));
  words.forEach((w, i) => w.style.setProperty('--d', `${Math.round(i * step)}ms`));
  return nodes;
}

function markNode(text) {
  const mark = document.createElement('mark');
  mark.className = 'demo-hl';
  mark.textContent = text;
  return mark;
}

// The old caption stays on top as an inert copy and fades out quickly.
function ghostOf(text) {
  const ghost = text.cloneNode(true);
  ghost.className = text.classList.contains('is-long') ? 'demo-caption-ghost is-long' : 'demo-caption-ghost';
  ghost.removeAttribute('role');
  ghost.removeAttribute('aria-live');
  ghost.setAttribute('aria-hidden', 'true');
  setTimeout(() => ghost.remove(), GHOST_MS);
  return ghost;
}

function clampStep(step) {
  const n = Number.isFinite(step) ? Math.trunc(step) : 0;
  return Math.min(CHAPTERS, Math.max(0, n));
}

function buildLowerThird() {
  const kicker = buildKicker();
  const { route, stops } = buildRoute();
  const text = h('p', { class: 'demo-caption-text', role: 'status', 'aria-live': 'polite' });
  const panel = h('div', { class: 'demo-panel' }, h('span', { class: 'demo-sweep', 'aria-hidden': 'true' }), text);
  const root = h('section', { class: 'demo-l3', 'aria-label': 'Demo caption' },
    h('div', { class: 'demo-l3-head' }, kicker.tab, kicker.paused, kicker.mode, route),
    panel);
  return { root, panel, text, kicker, route, stops };
}

/**
 * mountDemoHud({ onToggle, onSkip, exitUrl, onSound?, soundOn? })
 *   -> { caption, progress, setPaused, setSound, finish }
 * The sound button is only there when onSound is given; setSound is then a no-op.
 */
export function mountDemoHud(opts) {
  addStylesheet();
  document.body.classList.add('is-demo');
  const l3 = buildLowerThird();
  const ctl = buildControls(opts);
  document.body.append(l3.root, ctl.bar);
  let shown = '';
  let step = -1;

  function caption(line) {
    const next = line ? t(line) : '';
    if (!next || next === shown) return;
    if (shown) l3.panel.append(ghostOf(l3.text));
    shown = next;
    l3.text.classList.toggle('is-long', next.length > LONG_CAPTION);
    l3.text.replaceChildren(...wordNodes(next));
    // A fresh node restarts the light sweep without forcing a reflow.
    l3.panel.querySelector('.demo-sweep').replaceWith(h('span', { class: 'demo-sweep is-on', 'aria-hidden': 'true' }));
  }

  function progress(value) {
    const next = clampStep(value);
    if (next === step) return;
    step = next;
    l3.kicker.label.textContent = t(progressText(next));
    l3.kicker.num.textContent = next > 0 ? String(next).padStart(2, '0') : '';
    // A fresh node replays the name's entry animation.
    const name = h('span', { class: 'demo-kick-name is-new' }, STEP_NAMES[next]);
    l3.kicker.name.replaceWith(name);
    l3.kicker.name = name;
    l3.route.style.setProperty('--p', String(next / CHAPTERS));
    l3.stops.forEach((s, i) => {
      s.classList.toggle('is-on', i < next);
      s.classList.toggle('is-now', i + 1 === next);
    });
  }

  function setPaused(on) {
    ctl.pause.setAttribute('aria-pressed', String(on));
    ctl.pause.querySelector('.demo-ctl-label').textContent = t(on ? 'Resume' : 'Pause');
    document.body.classList.toggle('is-demo-paused', on);
  }

  function setSound(on) {
    if (!ctl.sound) return;
    const key = on ? 'on' : 'off';
    ctl.sound.dataset.sound = key;
    ctl.sound.querySelector('.demo-ctl-label').textContent = t(SOUND_LABELS[key]);
  }

  function finish() {
    l3.root.classList.add('is-done');
    ctl.pause.disabled = true;
    ctl.skip.disabled = true;
    document.body.dataset.demo = 'done';
  }

  progress(0);
  return { caption, progress, setPaused, setSound, finish };
}

// Broadcast-style stat cards for the auto-play demo: a big number slides in
// on the right, counts up and leaves on its own. Two card nodes are reused in
// turn so a new card can enter while the old one leaves. Animation is WAAPI
// plus one short rAF counter, never GSAP (the demo speeds up its timeline).
import { h } from '../ui/dom.js';
import { translate as t } from '../i18n/i18n.js';
import { reducedMotion } from '../game/panel.js';
import { ensureFxStyles } from './fx-styles.js';

export { ensureFxStyles };

const HOLD_MS = 3400;
const COUNT_MS = 950;
const COUNT_DELAY_MS = 140;
const ENTER_MS = 560;
const EXIT_MS = 340;
const CLEAR_MS = 180;
const TONES = new Set(['info', 'good', 'bad', 'warn']);
const EASE_OUT = 'cubic-bezier(0.16, 1, 0.3, 1)';
const EASE_IN = 'cubic-bezier(0.55, 0, 0.75, 0.2)';

// Grouped first ("1,900", "1.900", "12,345.5"), then plain ("73", "3,5").
const NUMBER_RE = /\d{1,3}([.,])\d{3}(?:\1\d{3})*(?:(?!\1)[.,]\d+)?(?!\d)|\d+(?:[.,]\d+)?/;

/**
 * Splits a stat into the text around its first number and how that number is
 * written: parseStat('TRY 50,000') -> { prefix: 'TRY ', number: 50000,
 * decimals: 0, suffix: '', thousands: ',', decimal: '', raw: '50,000' }.
 * number is null when the text holds no digits.
 */
export function parseStat(text) {
  const s = String(text ?? '');
  const m = NUMBER_RE.exec(s);
  if (!m) return { prefix: s, number: null, decimals: 0, suffix: '', thousands: '', decimal: '', raw: '' };
  const raw = m[0];
  const thousands = m[1] || '';
  const rest = thousands ? raw.split(thousands).join('') : raw;
  const decimal = (rest.match(/[.,]/) || [''])[0];
  const decimals = decimal ? rest.length - rest.indexOf(decimal) - 1 : 0;
  const number = Number(decimal ? rest.replace(decimal, '.') : rest);
  return { prefix: s.slice(0, m.index), number, decimals, suffix: s.slice(m.index + raw.length), thousands, decimal, raw };
}

/** Writes n the way the parsed stat writes its number (separators, decimals). */
export function formatStatNumber(stat, n) {
  const [int, frac] = Math.abs(n).toFixed(stat.decimals).split('.');
  const grouped = stat.thousands ? int.replace(/\B(?=(\d{3})+(?!\d))/g, stat.thousands) : int;
  return frac ? `${grouped}${stat.decimal || '.'}${frac}` : grouped;
}

function buildSlot() {
  const kickerText = h('span', { class: 'dfx-sting-kicker-text' });
  const parts = {
    kicker: h('p', { class: 'dfx-sting-kicker' }, h('span', { class: 'dfx-sting-dot' }), kickerText),
    kickerText,
    pre: h('span', { class: 'dfx-sting-unit' }),
    ghost: h('span', { class: 'dfx-sting-ghost' }),
    live: h('span', { class: 'dfx-sting-live' }),
    suf: h('span', { class: 'dfx-sting-unit' }),
    label: h('p', { class: 'dfx-sting-label' }),
    bar: h('span', { class: 'dfx-sting-bar' }),
    shine: h('span', { class: 'dfx-sting-shine' }),
    timer: h('span', { class: 'dfx-sting-timer' }),
  };
  const value = h('p', { class: 'dfx-sting-value' },
    parts.pre, h('span', { class: 'dfx-sting-num' }, parts.ghost, parts.live), parts.suf);
  const el = h('div', { class: 'dfx-sting', hidden: true },
    parts.bar, parts.shine, parts.kicker, value, parts.label, parts.timer);
  return { el, parts, anims: [], hold: 0, raf: 0, stat: null };
}

function stop(slot) {
  slot.anims.forEach((a) => a.cancel());
  slot.anims = [];
  cancelAnimationFrame(slot.raf);
  slot.hold += 1;
}

function fill(slot, { value, label, kicker, tone }) {
  const p = slot.parts;
  const text = t(String(value ?? ''));
  const stat = parseStat(text);
  slot.stat = stat;
  slot.el.dataset.tone = TONES.has(tone) ? tone : 'info';
  p.kickerText.textContent = kicker ? t(kicker) : '';
  p.kicker.hidden = !kicker;
  p.label.textContent = label ? t(label) : '';
  p.label.hidden = !label;
  p.pre.textContent = stat.prefix;
  p.suf.textContent = stat.suffix;
  p.ghost.textContent = stat.raw;
  p.live.textContent = stat.raw;
  return [p.kickerText.textContent, text, p.label.textContent].filter(Boolean).join(' ');
}

// Counts the first number up from zero; the last frame writes the exact text.
function countUp(slot) {
  const { stat, parts } = slot;
  if (stat.number === null || stat.number === 0) return;
  parts.live.textContent = formatStatNumber(stat, 0);
  const start = performance.now() + COUNT_DELAY_MS;
  const frame = (now) => {
    const p = Math.min(1, Math.max(0, (now - start) / COUNT_MS));
    const eased = 1 - (1 - p) ** 4;
    const next = p >= 1 ? stat.raw : formatStatNumber(stat, stat.number * eased);
    if (parts.live.textContent !== next) parts.live.textContent = next;
    if (p < 1) slot.raf = requestAnimationFrame(frame);
  };
  slot.raf = requestAnimationFrame(frame);
}

function enterAnimations(slot) {
  const { el, parts } = slot;
  const rise = [{ opacity: 0, transform: 'translate3d(-12px, 0, 0)' }, { opacity: 1, transform: 'none' }];
  return [
    el.animate([
      { opacity: 0, transform: 'translate3d(64px, 0, 0)', clipPath: 'inset(0 0 0 100%)' },
      { opacity: 1, transform: 'none', clipPath: 'inset(0 0 0 0%)' },
    ], { duration: ENTER_MS, easing: EASE_OUT, fill: 'both' }),
    parts.bar.animate([{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)' }],
      { duration: 420, delay: 120, easing: EASE_OUT, fill: 'both' }),
    parts.kicker.animate(rise, { duration: 380, delay: 200, easing: EASE_OUT, fill: 'both' }),
    parts.label.animate(rise, { duration: 420, delay: 320, easing: EASE_OUT, fill: 'both' }),
    parts.shine.animate([{ transform: 'translate3d(-110%, 0, 0)' }, { transform: 'translate3d(110%, 0, 0)' }],
      { duration: 1100, delay: 360, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', fill: 'both' }),
  ];
}

const timerSleep = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

/**
 * createStinger({ sleep? }) -> { show({ value, label, kicker?, tone? }),
 * setPaused(on), clear(), dispose() }. sleep(ms) times the hold; the demo
 * passes its own clock, so a paused demo keeps the card up.
 */
export function createStinger({ sleep = timerSleep } = {}) {
  ensureFxStyles();
  const slots = [buildSlot(), buildSlot()];
  const sr = h('p', { class: 'dfx-sr', role: 'status' });
  const root = h('div', { class: 'dfx-stingers' }, h('div', { 'aria-hidden': 'true' }, slots.map((s) => s.el)), sr);
  document.body.append(root);
  let current = null;

  function retire(slot, ms = EXIT_MS) {
    stop(slot);
    if (slot === current) current = null;
    if (slot.el.hidden) return;
    if (reducedMotion() || ms === 0) { slot.el.hidden = true; return; }
    const out = slot.el.animate([
      { opacity: 1, transform: 'none' },
      { opacity: 0, transform: 'translate3d(80px, 0, 0)' },
    ], { duration: ms, easing: EASE_IN, fill: 'forwards' });
    slot.anims = [out];
    out.finished.then(() => { slot.el.hidden = true; out.cancel(); }, () => {});
  }

  async function show(card = {}) {
    const slot = slots.find((s) => s !== current && s.el.hidden) ?? slots.find((s) => s !== current);
    if (current) retire(current);
    stop(slot);
    sr.textContent = fill(slot, card);
    slot.el.hidden = false;
    current = slot;
    if (!reducedMotion()) {
      slot.anims = enterAnimations(slot);
      countUp(slot);
      await slot.anims[0].finished.catch(() => {});
    }
    if (current !== slot) return;
    const hold = slot.hold;
    sleep(HOLD_MS).then(() => { if (slot.hold === hold) retire(slot); }, () => {});
    if (!reducedMotion()) {
      slot.anims.push(slot.parts.timer.animate([{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }],
        { duration: HOLD_MS, easing: 'linear' }));
    }
  }

  // Freezes or resumes the running card animations (the hold timer bar too).
  function setPaused(on) {
    slots.forEach((s) => s.anims.forEach((a) => {
      if (on && a.playState === 'running') a.pause();
      else if (!on && a.playState === 'paused') a.play();
    }));
  }

  function clear() {
    slots.forEach((s) => retire(s, CLEAR_MS));
    sr.textContent = '';
  }

  function dispose() {
    slots.forEach(stop);
    current = null;
    root.remove();
  }

  return { show, setPaused, clear, dispose };
}

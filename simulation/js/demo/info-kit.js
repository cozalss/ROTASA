// Shared pieces for the demo infographics: the card frame, staggered delays,
// rating tiles and a pause-aware number ticker. Motion is CSS keyframes
// (css/demo-info.css) plus one rAF ticker, never GSAP.
import { h } from '../ui/dom.js';
import { translate as t } from '../i18n/i18n.js';

const PAUSED_CLASS = 'is-demo-paused';
const SAMPLE_RE = /123(\D)456/;

/** Inline style that starts an element's entrance after ms. */
export const delay = (ms, extra = {}) => ({ '--d': `${Math.round(ms)}ms`, ...extra });

/** The card: kicker, title and an optional block on the right, then the body. */
export function frame({ kind, kicker, title, aside = null }, ...body) {
  return h('section', { class: `dinfo-card dinfo-${kind}`, 'aria-label': title },
    h('header', { class: 'dinfo-head' },
      h('div', { class: 'dinfo-titles' },
        h('p', { class: 'dinfo-kicker dinfo-in', style: delay(80) }, h('span', { class: 'dinfo-kdot' }), kicker),
        h('h2', { class: 'dinfo-title dinfo-in', style: delay(160) }, title)),
      aside),
    ...body);
}

/** A rating letter in its colour. Letters are never translated. */
export function letter(rating, cls = 'dinfo-letter') {
  const el = h('span', { class: cls, dataset: { r: rating ?? 'none' } });
  el.textContent = rating ?? '';
  return el;
}

/**
 * Formats numbers the way the current language writes `english`, a sample
 * holding 123,456 or 123: makeFormat('TRY 123,456')(50000) -> 'TRY 50,000'
 * in English and '50.000 TL' in Turkish.
 */
export function makeFormat(english) {
  const local = t(english);
  const grouped = SAMPLE_RE.exec(local);
  const sep = grouped ? grouped[1] : '';
  const token = grouped ? grouped[0] : '123';
  return (n) => {
    const int = String(Math.round(Math.abs(n)));
    const body = sep ? int.replace(/\B(?=(\d{3})+(?!\d))/g, sep) : int;
    return local.replace(token, body);
  };
}

const easeOut = (p) => 1 - (1 - p) ** 3;

/**
 * A number that glides to each new value. Time stands still while the demo
 * is paused. onValue(n) runs every frame (for a bar that follows the count).
 */
export function createTicker(el, format, { reduced = false, onValue = () => {} } = {}) {
  let value = 0;
  let raf = 0;
  const write = (n) => {
    const text = format(n);
    if (el.textContent !== text) el.textContent = text;
    onValue(n);
  };
  write(0);

  function set(to, ms = 460) {
    cancelAnimationFrame(raf);
    const from = value;
    if (reduced || ms <= 0 || from === to || typeof requestAnimationFrame !== 'function') {
      value = to;
      write(to);
      return;
    }
    let elapsed = 0;
    let last = performance.now();
    const tick = (now) => {
      if (!el.isConnected) return;
      if (!document.body.classList.contains(PAUSED_CLASS)) elapsed += Math.max(0, now - last);
      last = now;
      const p = Math.min(1, elapsed / ms);
      value = p >= 1 ? to : from + (to - from) * easeOut(p);
      write(value);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  }

  return { set, stop: () => cancelAnimationFrame(raf), get: () => value };
}

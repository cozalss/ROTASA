// Count-up numbers for the demo's title and end cards. A value such as
// '1,900', 'Level 1', '362 / 400 h', 'TRY 50,000' or '5 → 11 / 12' (or its
// translation, '1.900') keeps its text; only the main number counts up.
// The main number is the last one not written after a slash, so the
// denominator in '362 / 400 h' stays put; in 'A → B' the count runs from A.
// At the end the original text is shown exactly.

// Grouped thousands ('1,900', '50.000') first, then plain or decimal numbers.
const NUMBER = /\d{1,3}(?:[.,]\d{3})+(?!\d)|\d+(?:[.,]\d+)?/g;
const GROUPED = /^\d{1,3}(?:[.,]\d{3})+$/;
const AFTER_SLASH = /\/\s*$/;
const AFTER_ARROW = /→\s*$/;
const COUNT_MS = 1200;
const MIN_SPAN = 2;
const PAUSED_CLASS = 'is-demo-paused';

function readNumber(raw, before) {
  const group = GROUPED.test(raw) ? raw.replace(/\d/g, '')[0] : '';
  const decimal = group ? '' : (/[.,]/.exec(raw)?.[0] ?? '');
  const decimals = decimal ? raw.length - raw.indexOf(decimal) - 1 : 0;
  const plain = group ? raw.split(group).join('') : raw.replace(decimal || '.', '.');
  return { raw, value: Number(plain), group, decimal, decimals, fixed: AFTER_SLASH.test(before) };
}

/** Splits text into strings and number parts ({ raw, value, group, decimal, decimals, fixed }). */
export function parseCountable(text) {
  const source = String(text ?? '');
  const parts = [];
  let last = 0;
  for (const m of source.matchAll(NUMBER)) {
    if (m.index > last) parts.push(source.slice(last, m.index));
    parts.push(readNumber(m[0], source.slice(0, m.index)));
    last = m.index + m[0].length;
  }
  if (last < source.length) parts.push(source.slice(last));
  return parts;
}

/** Writes a number with the separators the original used. */
export function formatNumber(value, { group = '', decimal = '.', decimals = 0 } = {}) {
  const [int, frac] = Math.abs(value).toFixed(decimals).split('.');
  const grouped = group ? int.replace(/\B(?=(\d{3})+(?!\d))/g, group) : int;
  const sign = value < 0 ? '-' : '';
  return frac ? `${sign}${grouped}${decimal}${frac}` : `${sign}${grouped}`;
}

function mainIndex(parts) {
  for (let i = parts.length - 1; i >= 0; i -= 1) {
    if (typeof parts[i] === 'object' && !parts[i].fixed) return i;
  }
  return -1;
}

// 'A → B': B counts up from A rather than from zero.
function startValue(parts, index) {
  const before = parts[index - 1];
  const prev = parts[index - 2];
  return typeof before === 'string' && AFTER_ARROW.test(before) && typeof prev === 'object' ? prev.value : 0;
}

const clamp01 = (p) => Math.min(1, Math.max(0, Number(p) || 0));

/** createCounter(text) -> { animated, at(progress 0..1) -> string }; at(1) is the text itself. */
export function createCounter(text) {
  const source = String(text ?? '');
  const parts = parseCountable(source);
  const index = mainIndex(parts);
  if (index < 0) return { animated: false, at: () => source };
  const target = parts[index];
  const from = Math.min(startValue(parts, index), target.value);
  // 'Level 1' would only flick from 0 to 1: show it as it is.
  if (target.value - from < MIN_SPAN) return { animated: false, at: () => source };
  const at = (progress) => {
    const p = clamp01(progress);
    if (p >= 1) return source;
    const value = from + (target.value - from) * p;
    return parts.map((part, i) => {
      if (i === index) return formatNumber(value, target);
      return typeof part === 'string' ? part : part.raw;
    }).join('');
  };
  return { animated: true, at };
}

export const easeOutExpo = (p) => (p >= 1 ? 1 : 1 - 2 ** (-10 * p));

/** Counts el's text up to `text` (already translated). Holds while the demo is paused. */
export function runCount(el, text, { ms = COUNT_MS, reduced = false } = {}) {
  const counter = createCounter(text);
  if (reduced || !counter.animated || typeof requestAnimationFrame !== 'function') {
    el.textContent = text;
    return;
  }
  let elapsed = 0;
  let last = performance.now();
  const tick = (now) => {
    if (!el.isConnected) return;
    if (!document.body.classList.contains(PAUSED_CLASS)) elapsed += Math.max(0, now - last);
    last = now;
    const p = Math.min(1, elapsed / ms);
    el.textContent = counter.at(easeOutExpo(p));
    if (p < 1) requestAnimationFrame(tick);
  };
  el.textContent = counter.at(0);
  requestAnimationFrame(tick);
}

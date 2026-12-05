// Shared learning blocks: a process area's plain lesson and the before/after table.
import { h } from './dom.js';
import { translate as t } from '../i18n/i18n.js';
import { resultText } from '../logic/learning.js';
import { PA_LESSONS, unitOfPa } from '../data/learning.js';

/** The plain lesson of one process area. */
export function lessonBody(paId) {
  const lesson = PA_LESSONS[paId];
  if (!lesson) return null;
  return h('div', { class: 'ln-lesson' },
    h('p', {}, lesson.plain),
    h('p', { class: 'ln-why' }, h('b', {}, 'Why it matters. '), lesson.why),
    h('p', { class: 'ln-look-title' }, h('b', {}, 'What good looks like')),
    h('ul', { class: 'ln-look' }, lesson.look.map((item) => h('li', {}, item))));
}

// The dossier rebuilds its screen on every rating, so which lessons are open
// has to outlive the element. View state only: it is not saved with the game.
const openLessons = new Set();

/** Fold-out lesson for the rating screen, so the terms can be learned in place. */
export function lessonDetails(pa) {
  const unit = unitOfPa(pa.id);
  return h('details', {
    class: 'ln-details',
    open: openLessons.has(pa.id),
    onToggle: (e) => {
      if (e.target.open) openLessons.add(pa.id);
      else openLessons.delete(pa.id);
    },
  },
    h('summary', {}, 'What does this process area mean?'),
    unit ? h('p', { class: 'ln-unit mono' }, `${unit.id} · ${unit.title}`) : null,
    lessonBody(pa.id));
}

const scoreText = (value, total) => (value === null ? '–' : `${value} / ${total}`);

/** Per-unit table from learningGain(). */
export function gainTable(gain) {
  return h('table', { class: 'ln-gain' },
    h('caption', { class: 'sr-only' }, 'Check results before and after play, per unit'),
    h('thead', {}, h('tr', {},
      h('th', { scope: 'col' }, 'Unit'),
      h('th', { scope: 'col' }, 'Before'),
      h('th', { scope: 'col' }, 'After'))),
    h('tbody', {}, gain.units.map((u) => h('tr', {},
      h('th', { scope: 'row' }, h('b', {}, u.id), ' ', u.title),
      h('td', { class: 'tabular' }, scoreText(u.pre, u.total)),
      h('td', { class: 'tabular' }, scoreText(u.post, u.total))))));
}

export const COPIED_MESSAGE = 'Result copied. Paste it into the pilot form.';

/**
 * Copies the result as plain text for the pilot form. If the clipboard is
 * refused, the text is shown selected so it can be copied by hand.
 */
export function copyResultButton(gain, { buttonClass = 'gd-btn gd-btn-ghost', onCopied } = {}) {
  const text = resultText(gain).map((line) => t(line)).join('\n');
  const fallback = h('textarea', { class: 'ln-copy-text', readonly: true, rows: 5, 'aria-label': 'Result to copy' });
  fallback.value = text;
  fallback.hidden = true;
  const showFallback = () => { fallback.hidden = false; fallback.select(); };
  const copy = () => {
    if (!navigator.clipboard?.writeText) { showFallback(); return; }
    navigator.clipboard.writeText(text).then(() => onCopied?.()).catch(showFallback);
  };
  return h('div', { class: 'ln-copy' },
    h('button', { type: 'button', class: `${buttonClass} ln-copy-btn`, onClick: copy }, 'Copy the result'),
    fallback);
}

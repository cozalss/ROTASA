// Learning panels: the TMMi guide (units K1–K3 and their process areas) and the
// twelve-question check taken before and after play. DOM only; works without the world.
import { h } from '../ui/dom.js';
import { translate as t } from '../i18n/i18n.js';
import { lessonBody, gainTable, copyResultButton, COPIED_MESSAGE } from '../ui/lesson.js';
import { openPanel } from './panel.js';
import { PROCESS_AREAS } from '../data/tmmi.js';
import { UNITS, CHECK_QUESTIONS } from '../data/learning.js';
import { learningGain } from '../logic/learning.js';
import { toast } from './toast.js';

const PA_BY_ID = Object.fromEntries(PROCESS_AREAS.map((pa) => [pa.id, pa]));

function guideArea(paId) {
  const pa = PA_BY_ID[paId];
  return h('article', { class: 'ln-area', id: `ln-area-${paId}` },
    h('h4', { class: 'ln-area-title' }, h('span', { class: 'ln-code' }, pa.code), ' ', pa.name),
    lessonBody(paId));
}

function guideUnit(unit) {
  return h('section', { class: 'ln-unit-block', 'aria-labelledby': `ln-${unit.id}` },
    h('h3', { class: 'sh-how-title', id: `ln-${unit.id}` }, `${unit.id} · ${unit.title}`),
    h('p', { class: 'ln-objective' }, h('b', {}, 'You will be able to: '), unit.objective),
    h('div', { class: 'ln-areas' }, unit.pas.map(guideArea)));
}

/**
 * Text for uppercase styles: translated, with every "TMMi" in a keep-case span,
 * since uppercase CSS under lang="tr" would print "TMMİ".
 */
export function keepCase(text) {
  return t(text).split('TMMi').flatMap((part, i) => (i ? [h('span', { class: 'ln-keepcase' }, 'TMMi'), part] : [part]))
    .filter((part) => part !== '');
}

/** The guide's name for uppercase styles. */
export function guideName() {
  return keepCase('TMMi guide');
}

/** Opens the TMMi guide. Returns close(). */
export function showGuide() {
  return openPanel({
    kicker: 'What this game teaches',
    title: guideName(),
    wide: true,
    className: 'ln-guide',
    body: [
      h('p', { class: 'sh-lede' }, 'TMMi Level 2 has six process areas, grouped here into three units. Read them now or come back whenever a word is unclear.'),
      UNITS.map(guideUnit),
    ],
  });
}

function questionField(q, index, answers, onAnswer) {
  const name = `ln-${q.id}`;
  return h('fieldset', { class: 'ln-q' },
    h('legend', {}, h('span', { class: 'ln-q-num', 'aria-hidden': 'true' }, `${index + 1}`), q.text),
    q.options.map((option) => h('label', { class: 'ln-option' },
      h('input', {
        type: 'radio', name, value: option.id,
        onChange: () => { answers[q.id] = option.id; onAnswer(); },
      }),
      h('span', {}, option.label))));
}

const CHECK_COPY = Object.freeze({
  pre: {
    kicker: 'Before you start',
    title: 'What do you know already?',
    lede: 'Twelve short questions, two per process area, about two minutes. No grade and no wrong moves: at the end you will see what you learned.',
    submit: 'Save and start',
    skip: 'Skip',
  },
  post: {
    kicker: 'After the assessment',
    title: 'What do you know now?',
    lede: 'The same twelve questions. Answer them, then compare with your first try.',
    submit: 'See my result',
    skip: 'Not now',
  },
});

/**
 * Opens a check and returns close(). onSubmit(answers) runs when all are
 * answered, onSkip() on the Skip button, onCancel() when the panel is closed
 * with Esc or its close button, so that closing it never counts as skipping.
 */
export function showCheck({ phase, onSubmit, onSkip, onCancel }) {
  const copy = CHECK_COPY[phase];
  const answers = {};
  let settled = false;
  let close = () => {};
  const settle = (fn) => { settled = true; close(); fn?.(); };

  const hint = h('p', { class: 'ln-hint', 'aria-live': 'polite' }, 'Answer every question to continue.');
  const submit = h('button', {
    type: 'button', class: 'gd-btn gd-btn-primary', disabled: true,
    onClick: () => settle(() => onSubmit(answers)),
  }, copy.submit);
  const onAnswer = () => {
    const ready = Object.keys(answers).length === CHECK_QUESTIONS.length;
    submit.disabled = !ready;
    hint.hidden = ready;
  };

  close = openPanel({
    kicker: copy.kicker,
    title: copy.title,
    className: 'ln-check',
    isForm: true,
    onClose: () => { if (!settled) onCancel?.(); },
    body: [
      h('p', { class: 'sh-lede' }, copy.lede),
      CHECK_QUESTIONS.map((q, i) => questionField(q, i, answers, onAnswer)),
      hint,
      h('div', { class: 'ln-actions' },
        h('button', { type: 'button', class: 'gd-btn gd-btn-ghost', onClick: () => settle(onSkip) }, copy.skip),
        submit),
    ],
  });
  return close;
}

function reviewItem(q, given) {
  const right = given === q.answer;
  const correct = q.options.find((o) => o.id === q.answer);
  return h('li', { class: `ln-review ${right ? 'is-right' : 'is-wrong'}` },
    h('p', { class: 'ln-review-q' }, h('span', { class: 'ln-mark', 'aria-hidden': 'true' }, right ? '✓' : '✕'), q.text),
    h('p', {}, h('b', {}, 'Answer: '), correct.label),
    h('p', { class: 'ln-review-why' }, q.explain, ' ', h('span', { class: 'mono' }, q.source)));
}

/** Result of the last check: the before/after table and every answer explained. */
export function showCheckResults(learning, onClose) {
  const gain = learningGain(learning.pre, learning.post);
  return openPanel({
    kicker: 'After the assessment',
    title: 'What you learned',
    className: 'ln-check',
    onClose,
    body: [
      h('p', { class: 'sh-lede' }, `${gain.post.correct} of ${gain.post.total} correct.`),
      gainTable(gain),
      copyResultButton(gain, { onCopied: () => toast(COPIED_MESSAGE, 'good') }),
      h('ol', { class: 'ln-reviews' }, CHECK_QUESTIONS.map((q) => reviewItem(q, learning.post[q.id]))),
    ],
  });
}

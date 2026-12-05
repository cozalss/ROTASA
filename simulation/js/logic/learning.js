// The learning check: scoring, before/after comparison and its state. Pure.
import { patchSlice } from '../store.js';
import { UNITS, CHECK_QUESTIONS, unitOfPa } from '../data/learning.js';

const PHASES = Object.freeze(['pre', 'post']);
const EMPTY = Object.freeze({ pre: null, post: null, preSkipped: false });

// Saves made before the check existed have no learning slice.
const learningOf = (state) => state.learning ?? EMPTY;

/** The right answer for every question: { questionId: optionId }. */
export function correctAnswers() {
  return Object.fromEntries(CHECK_QUESTIONS.map((q) => [q.id, q.answer]));
}

/** Scores answers: { correct, total, byUnit: { K1: { correct, total } } }. */
export function scoreCheck(answers) {
  const given = answers ?? {};
  const byUnit = Object.fromEntries(UNITS.map((u) => [u.id, { correct: 0, total: 0 }]));
  let correct = 0;
  for (const q of CHECK_QUESTIONS) {
    const tally = byUnit[unitOfPa(q.pa).id];
    tally.total += 1;
    if (given[q.id] === q.answer) {
      tally.correct += 1;
      correct += 1;
    }
  }
  return { correct, total: CHECK_QUESTIONS.length, byUnit };
}

/** Before/after comparison. pre, post and delta are null until both exist. */
export function learningGain(preAnswers, postAnswers) {
  const pre = preAnswers ? scoreCheck(preAnswers) : null;
  const post = postAnswers ? scoreCheck(postAnswers) : null;
  return {
    pre,
    post,
    delta: pre && post ? post.correct - pre.correct : null,
    units: UNITS.map((u) => ({
      id: u.id,
      title: u.title,
      total: scoreCheck(null).byUnit[u.id].total,
      pre: pre ? pre.byUnit[u.id].correct : null,
      post: post ? post.byUnit[u.id].correct : null,
    })),
  };
}

/** One sentence for the final screen. Expects the last check to be taken. */
export function gainHeadline(gain) {
  const { pre, post, delta } = gain;
  if (delta === null) return `${post.correct} of ${post.total} correct. There is no first check to compare with.`;
  if (delta > 0) return `${pre.correct} of ${pre.total} before, ${post.correct} of ${post.total} after.`;
  if (post.correct === post.total) return `${post.correct} of ${post.total} before and after: you already knew these ideas.`;
  return `${post.correct} of ${post.total} after. Your score did not rise: the review shows which ideas to read again.`;
}

const scoreOf = (value) => (value === null ? '–' : value);

/** Plain-text lines to paste into a pilot form. Expects the last check to be taken. */
export function resultText(gain) {
  const { pre, post } = gain;
  return [
    'Kampüsya Assessment Desk · check result',
    `Total: before ${scoreOf(pre ? pre.correct : null)} of ${post.total}, after ${post.correct} of ${post.total}`,
    ...gain.units.map((u) => `${u.id} · ${u.title}: before ${scoreOf(u.pre)} of ${u.total}, after ${u.post} of ${u.total}`),
  ];
}

export function recordCheck(state, phase, answers) {
  if (!PHASES.includes(phase)) return state;
  return patchSlice({ ...state, learning: learningOf(state) }, 'learning', { [phase]: Object.freeze({ ...answers }) });
}

export function skipPreCheck(state) {
  return patchSlice({ ...state, learning: learningOf(state) }, 'learning', { preSkipped: true });
}

/** The first check is offered once, before the player leaves the prologue. */
export function needsPreCheck(state) {
  const { pre, preSkipped } = learningOf(state);
  return !pre && !preSkipped && (state.maxStep ?? 0) === 0;
}

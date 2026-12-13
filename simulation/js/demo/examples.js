// Example answers for the twelve-question check. The demo has no player, so
// both the check before play and the check on the Reflect screen are filled
// with these, and the captions say so.
import { CHECK_QUESTIONS } from '../data/learning.js';

// Before play: five of twelve right. After play: eleven of twelve.
export const PRE_CORRECT = Object.freeze(['q-tps', 'q-tmc', 'q-tde', 'q-tev', 'q-tmc-2']);
export const POST_MISSED = Object.freeze(['q-tpl-2']);

function wrongOption(question) {
  return question.options.find((o) => o.id !== question.answer).id;
}

/** Answers for every question: right for the ids given, a wrong option otherwise. */
export function exampleAnswers(correctIds) {
  return Object.freeze(Object.fromEntries(CHECK_QUESTIONS.map((q) => [q.id, correctIds.includes(q.id) ? q.answer : wrongOption(q)])));
}

export const preAnswers = () => exampleAnswers(PRE_CORRECT);
export const postAnswers = () => exampleAnswers(CHECK_QUESTIONS.map((q) => q.id).filter((id) => !POST_MISSED.includes(id)));

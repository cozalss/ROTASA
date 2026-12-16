// The demo script: the expert path as an ordered list of steps. Pure (no
// DOM): the runner (runner.js) performs each step in the real game, and the
// caption bar shows its caption. Built from the game's own expert data, so
// the demo follows any change to the expert path.
import { EXPERT, SCOPE_OPTIONS, TYPE_OPTIONS, OUTAGE_OPTIONS, AUTOMATION_OPTIONS, ATTRIBUTION_OPTIONS, KVKK_OPTIONS } from '../data/decisions.js';
import { ALL_GOALS, REASONED_GOALS } from '../data/tmmi.js';
import { CAPTIONS, GOAL_CAPTIONS, PA_CAPTIONS, TYPED } from './captions.js';
import { MOMENTS } from './moments.js';

export const OUTAGE_AFTER = 3;      // the game raises the outage after the third item (ch02-spots.js)
export const STORY_COUNT = 3;       // Chapter 7 stories the demo walks to
export const READ_ITEMS = Object.freeze(['B']); // documents the demo opens and shows

// Improvement actions share a caption in pairs, so each stays up long enough to read.
const ACTION_CAPTIONS = Object.freeze({
  owner: 'act-owner', policy: 'act-policy', strategy: 'act-policy', risk: 'act-risk', template: 'act-risk',
  training: 'act-training', defects: 'act-training', dor: 'act-dor', pir: 'act-dor', flaky: 'act-flaky', data: 'act-flaky',
});

function makeStep(chapter, kind, caption, extra = {}) {
  const text = CAPTIONS[caption] ?? GOAL_CAPTIONS[caption] ?? PA_CAPTIONS[caption] ?? '';
  // A chapter's leaving step reuses the last caption key: its stat card was already shown.
  const moment = kind === 'advance' ? null : MOMENTS[caption] ?? null;
  return Object.freeze({ chapter, kind, caption: text, moment, ...extra });
}

function prologue() {
  return [
    makeStep(0, 'note', 'welcome'),
    makeStep(0, 'start', 'precheck', { to: 1 }),
  ];
}

function plan() {
  return [
    makeStep(1, 'meet', 'meet'),
    makeStep(1, 'decide', 'scope', { target: 'scope', value: EXPERT.scope }),
    makeStep(1, 'decide', 'type', { target: 'type', value: EXPERT.type }),
    makeStep(1, 'book', 'book', { value: EXPERT.interviews }),
    makeStep(1, 'advance', 'book', { to: 2 }),
  ];
}

function collect() {
  const items = EXPERT.collected.map((id) => makeStep(2, 'collect', `ev-${id}`, { target: id, read: READ_ITEMS.includes(id) }));
  const outage = makeStep(2, 'outage', 'outage', { value: EXPERT.outage });
  return [
    makeStep(2, 'note', 'day'),
    ...items.slice(0, OUTAGE_AFTER),
    outage,
    ...items.slice(OUTAGE_AFTER),
    makeStep(2, 'note', 'traps'),
    makeStep(2, 'advance', 'traps', { to: 3 }),
  ];
}

function assess() {
  // The full-screen heatmap fills while the goals are rated; it steps aside
  // while a written reason is typed into the dossier.
  const goals = ALL_GOALS.map((g) => (REASONED_GOALS.includes(g.id)
    ? makeStep(3, 'reason', g.id, { target: g.id, pa: g.pa, value: g.expert, text: TYPED[g.id] })
    : makeStep(3, 'rate', g.pa, { target: g.id, pa: g.pa, value: g.expert, stage: 'ratings' })));
  return [makeStep(3, 'note', 'rating'), ...goals, makeStep(3, 'advance', 'rating', { to: 4 })];
}

function conclude() {
  return [
    makeStep(4, 'note', 'board'),
    makeStep(4, 'level', 'level', { value: EXPERT.level, text: TYPED.level, flash: 'chain' }),
    makeStep(4, 'advance', 'level', { to: 5 }),
  ];
}

function report() {
  return [
    makeStep(5, 'note', 'meeting'),
    makeStep(5, 'objection', 'automation', { target: 'automation', value: EXPERT.automation, text: TYPED.automation }),
    makeStep(5, 'objection', 'attribution', { target: 'attribution', value: EXPERT.attribution }),
    makeStep(5, 'objection', 'kvkk', { target: 'kvkk', value: EXPERT.kvkk }),
    makeStep(5, 'advance', 'kvkk', { to: 6 }),
  ];
}

function improve() {
  return [
    makeStep(6, 'note', 'budget'),
    ...EXPERT.actions.map((id) => makeStep(6, 'action', ACTION_CAPTIONS[id] ?? 'budget', { target: id })),
    makeStep(6, 'first', 'first', { value: EXPERT.first, flash: 'budget' }),
    makeStep(6, 'lockPlan', 'later'),
    makeStep(6, 'advance', 'later', { to: 7 }),
  ];
}

function after() {
  const stories = Array.from({ length: STORY_COUNT }, (_, index) => makeStep(7, 'story', 'story', { index }));
  return [
    makeStep(7, 'note', 'after'),
    ...stories,
    makeStep(7, 'debrief', 'debrief'),
    makeStep(7, 'note', 'reflect'),
    makeStep(7, 'postCheck', 'postCheck'),
    makeStep(7, 'end', 'end'),
  ];
}

// While a step moves to the next chapter, the bar already shows that
// chapter's first caption, so it reads with the chapter card.
function leadIn(steps) {
  return steps.map((s) => {
    if (s.kind !== 'advance') return s;
    const next = steps.find((n) => n.chapter === s.to);
    return next ? Object.freeze({ ...s, caption: next.caption }) : s;
  });
}

/** Every step of the demo, in order. */
export function buildDemoScript() {
  return Object.freeze(leadIn([...prologue(), ...plan(), ...collect(), ...assess(), ...conclude(), ...report(), ...improve(), ...after()]));
}

const titleOf = (options, id) => options.find((o) => o.id === id)?.title;

/**
 * English labels of the dialogue choices on the expert path, in the order the
 * autopilot prefers them. Each is matched against the translated button text.
 */
export function preferredChoices() {
  return Object.freeze([
    'Start the assessment',
    titleOf(SCOPE_OPTIONS, EXPERT.scope),
    titleOf(TYPE_OPTIONS, EXPERT.type),
    'Lock the scope',
    'Lock the assessment type',
    titleOf(OUTAGE_OPTIONS, EXPERT.outage),
    titleOf(AUTOMATION_OPTIONS, EXPERT.automation),
    titleOf(ATTRIBUTION_OPTIONS, EXPERT.attribution),
    titleOf(KVKK_OPTIONS, EXPERT.kvkk),
    'Back to the office',
  ].filter(Boolean));
}

/** Chapter numbers in the order the script visits them (each once). */
export function chapterOrder(steps) {
  return steps.map((s) => s.chapter).filter((c, i, all) => all.indexOf(c) === i);
}

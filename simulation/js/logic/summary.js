// One-line chapter recaps shown between chapters ("You collected 9 items.
// You skipped the release email."). Pure functions of the game state.
import { INTERVIEWEES, LEVEL_OPTIONS, ACTIONS, EXPERT } from '../data/decisions.js';
import { ALL_GOALS } from '../data/tmmi.js';
import { actionTotals } from './assessment.js';
import { translate as t, getLang } from '../i18n/i18n.js';

// Short names for the documents, used in "You skipped …" sentences.
export const SHORT_NAMES = Object.freeze({
  A: 'the draft test policy',
  B: 'the test plan',
  C: 'the test cases',
  D: 'the defect records',
  E: 'the metrics',
  F: 'the pipeline notes',
  G: 'the release email',
  J: 'the ownership notes',
});

const SCOPE_SHORT = { automation: 'test automation only', level2: 'all six Level 2 process areas', level23: 'Level 2 and Level 3' };
const TYPE_SHORT = { certificate: 'a promised rating', informal: 'an informal assessment', formal: 'a formal assessment' };
const OUTAGE_LINE = {
  observe: 'You watched the staging outage.',
  wait: 'You waited out the staging outage.',
  ignore: 'You kept reading during the staging outage.',
};
const MAX_NAMED = 2;

const nameOf = (id) => INTERVIEWEES.find((p) => p.id === id)?.name ?? id;
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

// "a", "a and b", "a, b and 2 more"
export function joinNames(names) {
  if (names.length <= 1) return names.join('');
  if (names.length <= MAX_NAMED) return `${names[0]} and ${names[1]}`;
  const rest = names.length - MAX_NAMED;
  return `${names.slice(0, MAX_NAMED).join(', ')} and ${rest} more`;
}

// Each sentence is translated on its own, so one loose template never
// swallows the whole recap line ("Sen booked …").
const sentences = (...parts) => parts.filter(Boolean).map((p) => t(p)).join(' ');

// joinNames in the current language: "a ve b", "a, b ve 2 tane daha".
function localNames(names) {
  const local = names.map((n) => t(n));
  if (local.length <= 1) return local.join('');
  if (local.length <= MAX_NAMED) return `${local[0]} ${t('and')} ${local[1]}`;
  return `${local.slice(0, MAX_NAMED).join(', ')} ${t(`and ${local.length - MAX_NAMED} more`)}`;
}

function planSummary(plan) {
  const matches = [plan.scope === EXPERT.scope, plan.type === EXPERT.type,
    [...plan.interviews].sort().join() === [...EXPERT.interviews].sort().join()].filter(Boolean).length;
  // English values: the templates translate them as known strings.
  const scope = SCOPE_SHORT[plan.scope] ?? 'no scope';
  const type = TYPE_SHORT[plan.type] ?? 'no assessment type';
  const booked = plan.interviews.length ? `You booked ${localNames(plan.interviews.map(nameOf))}.` : 'You booked nobody.';
  return sentences(`Scope: ${scope}.`, `Type: ${type}.`, booked, `${matches} of 3 match the expert.`);
}

function collectSummary(collect) {
  const n = collect.collected.length;
  const skipped = EXPERT.collected.filter((id) => SHORT_NAMES[id] && !collect.collected.includes(id)).map((id) => SHORT_NAMES[id]);
  const skipLine = skipped.length ? `You skipped ${localNames(skipped)}.` : 'You read every key document.';
  const outage = OUTAGE_LINE[collect.outage] ?? '';
  return sentences(`You collected ${plural(n, 'item')}.`, skipLine, outage);
}

function assessSummary(assess) {
  const rated = ALL_GOALS.filter((g) => assess.ratings[g.id]).length;
  const same = ALL_GOALS.filter((g) => assess.ratings[g.id] === g.expert).length;
  return sentences(`You rated ${rated} of ${ALL_GOALS.length} goals.`, `${same} match the expert exactly.`);
}

function concludeSummary(conclude) {
  if (!conclude.level) return t('You left the maturity level open.');
  if (conclude.level === EXPERT.level) return t('Your conclusion matches the expert: indicative Level 1, not a formal rating.');
  const yours = LEVEL_OPTIONS.find((o) => o.id === conclude.level);
  return sentences(`You concluded ${yours ? yours.title : 'something else'}`, 'The expert said: indicative Level 1, not a formal rating.');
}

function reportSummary(report) {
  const keys = ['automation', 'attribution', 'kvkk'];
  const answered = keys.filter((k) => report[k]).length;
  const same = keys.filter((k) => report[k] && report[k] === EXPERT[k]).length;
  return sentences(`You answered ${answered} of 3 objections.`, `${same} match the expert.`);
}

function improveSummary(improve) {
  const totals = actionTotals(improve.actions);
  const first = ACTIONS.find((a) => a.id === improve.first);
  const head = `You chose ${plural(improve.actions.length, 'action')} (${totals.hours} h, TRY ${totals.money.toLocaleString('en-US')}).`;
  return sentences(head, first ? firstLine(first.title) : '');
}

// "First: appoint a test process owner …." A translated title keeps its own
// case except for a lowercased first letter (Turkish-aware).
function firstLine(title) {
  const local = t(title);
  if (local === title) return `First: ${title.toLowerCase()}.`;
  const lower = /^\p{Lu}\p{Ll}/u.test(local) ? local[0].toLocaleLowerCase(getLang()) + local.slice(1) : local;
  return `${t('First action')}: ${lower}.`;
}

/** The recap line for the chapter that just ended (step 0–6); '' when there is none. */
export function chapterSummary(state, step) {
  switch (step) {
    case 0: return t('Briefing done. You know the case: release 3.4 and a CTO who wants TMMi Level 2.');
    case 1: return planSummary(state.plan);
    case 2: return collectSummary(state.collect);
    case 3: return assessSummary(state.assess);
    case 4: return concludeSummary(state.conclude);
    case 5: return reportSummary(state.report);
    case 6: return improveSummary(state.improve);
    default: return '';
  }
}


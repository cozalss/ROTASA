// Pure data for the demo infographics (js/demo/info.js): the heatmap layout,
// the weakest-link derivation and the budget bar. No DOM access, so it is
// unit tested in tests/demo-info.test.js.
import { PROCESS_AREAS, ALL_GOALS, RATING_ORDER } from '../data/tmmi.js';
import { ACTIONS, BUDGET, EXPERT } from '../data/decisions.js';
import { rateProcessArea, rateMaturityLevel, expertRatings, actionTotals } from '../logic/assessment.js';

export const TOTAL_GOALS = ALL_GOALS.length;
export const MAX_GOALS = Math.max(...PROCESS_AREAS.map((pa) => pa.goals.length));

/** Legend rows, weakest first. */
export const LEGEND = [
  { id: 'N', label: 'Not achieved' },
  { id: 'P', label: 'Partially' },
  { id: 'L', label: 'Largely' },
  { id: 'F', label: 'Fully' },
];

export const isRating = (r) => Object.hasOwn(RATING_ORDER, r);

// 'TPS-G2' -> 'G2'
const goalLabel = (goalId) => goalId.slice(goalId.lastIndexOf('-') + 1);

/** Columns of the heatmap: one per process area, one cell per goal. */
export function heatmapColumns() {
  return PROCESS_AREAS.map((pa) => ({
    id: pa.id,
    code: pa.code,
    name: pa.name,
    goals: pa.goals.map((g) => ({ id: g.id, label: goalLabel(g.id), name: g.name })),
  }));
}

/** How many of the 21 Level 2 goals carry an N, P, L or F rating. */
export function ratedCount(ratings = {}) {
  return ALL_GOALS.filter((g) => isRating(ratings[g.id])).length;
}

/** Goal ids whose rating differs between two ratings records. */
export function changedGoals(prev = {}, next = {}) {
  return ALL_GOALS.map((g) => g.id).filter((id) => (prev[id] ?? null) !== (next[id] ?? null));
}

/** Index of the first goal holding the lowest rating, or -1 when any goal is unrated. */
export function weakestIndex(goalRatings) {
  if (goalRatings.length === 0 || !goalRatings.every(isRating)) return -1;
  return goalRatings.reduce((low, r, i) => (RATING_ORDER[r] < RATING_ORDER[goalRatings[low]] ? i : low), 0);
}

/**
 * The weakest-link story: each area takes its lowest goal, the level takes
 * the lowest area, and Level 2 needs every area at L or F (TAMAR §3.4.3.4–5).
 */
export function weakestLink(ratings = {}) {
  const areas = PROCESS_AREAS.map((pa) => {
    const goals = pa.goals.map((g) => ({ id: g.id, label: goalLabel(g.id), rating: ratings[g.id] ?? null }));
    const values = goals.map((g) => g.rating);
    return { id: pa.id, code: pa.code, name: pa.name, goals, lowIndex: weakestIndex(values), rating: rateProcessArea(values) };
  });
  const level = rateMaturityLevel(areas);
  const lowAreas = level.rating === 'NR' ? [] : areas.filter((a) => a.rating === level.rating).map((a) => a.id);
  const belowL = areas.filter((a) => !isRating(a.rating) || RATING_ORDER[a.rating] < RATING_ORDER.L).length;
  let label = 'Level 1';
  if (level.rating === 'NR') label = 'Not rated';
  else if (level.achieved) label = 'Level 2';
  return { areas, lowest: level.rating, lowAreas, achieved: level.achieved, belowL, label };
}

/** Ratings to explain: the store's when it has any, else the expert's. */
export function ratingsFor(state) {
  const r = state?.assess?.ratings;
  return r && Object.keys(r).length > 0 ? r : expertRatings();
}

// ---------- Budget ----------

/** Short block labels for the 400 h bar. */
export const ACTION_SHORT = {
  owner: 'Process owner',
  policy: 'Test policy',
  strategy: 'Test strategy',
  risk: 'Risk workshop',
  template: 'Plan template',
  training: 'Design training',
  flaky: 'Flaky tests',
  data: 'Masked data',
  envs: 'PR environments',
  dashboard: 'Metrics dashboard',
  defects: 'Defect review',
  dor: 'Definition of Ready',
  perf: 'Load tests',
  devices: 'Device farm',
  pir: 'Post-incident review',
};

// Label lanes around the bar: above-near, below-near, above-far, below-far.
// Widths are in % of the bar. A label may slide sideways off-centre, but its
// leader (the block centre) always stays at least LABEL_PAD_PCT inside it.
export const LANES = 4;
export const LABEL_PCT = 10;
export const LABEL_PAD_PCT = 1.5;
const LABEL_GAP_PCT = 1;

const round2 = (n) => Math.round(n * 100) / 100;
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

/** The range a label's left edge may take so it still sits over its block centre. */
export function labelRange(center, width = LABEL_PCT, pad = LABEL_PAD_PCT) {
  const min = clamp(center - width + pad, 0, 100 - width);
  const max = clamp(center - pad, 0, 100 - width);
  return { min, max: Math.max(min, max), ideal: clamp(center - width / 2, min, Math.max(min, max)) };
}

// Tries to make room in one lane by sliding its last label left.
function makeRoom(placed, needEnd, gap) {
  const last = placed.at(-1);
  if (!last) return true;
  if (last.to + gap <= needEnd) return true;
  const from = needEnd - gap - (last.to - last.from);
  const before = placed.at(-2);
  if (from < last.range.min || (before && from < before.to + gap)) return false;
  last.to = from + (last.to - last.from);
  last.from = from;
  return true;
}

/**
 * Lays out labels left to right: each takes the first lane where it fits,
 * sliding the previous label in that lane left if that makes room; when no
 * lane fits it goes to the lane that ends first. Returns [{ lane, from }].
 */
export function layoutLabels(centers, { lanes = LANES, width = LABEL_PCT, pad = LABEL_PAD_PCT, gap = LABEL_GAP_PCT } = {}) {
  const placed = Array.from({ length: lanes }, () => []);
  const out = centers.map((center) => {
    const range = labelRange(center, width, pad);
    let lane = placed.findIndex((p) => makeRoom(p, range.max, gap));
    if (lane < 0) {
      const ends = placed.map((p) => p.at(-1)?.to ?? -Infinity);
      lane = ends.indexOf(Math.min(...ends));
    }
    const prevEnd = placed[lane].at(-1)?.to ?? -Infinity;
    const from = clamp(Math.max(range.ideal, prevEnd + gap), range.min, range.max);
    const label = { lane, from, to: from + width, range };
    placed[lane].push(label);
    return label;
  });
  return out.map((l) => ({ lane: l.lane, from: round2(l.from), to: round2(l.to) }));
}

/**
 * The expert plan as blocks on the 400 h bar, in the order chosen.
 * Totals come from actionTotals(), the same sum the game uses.
 */
export function budgetPlan(actionIds = EXPERT.actions, first = EXPERT.first) {
  const chosen = actionIds.map((id) => ACTIONS.find((a) => a.id === id)).filter(Boolean);
  let at = 0;
  const raw = chosen.map((a) => {
    const start = at;
    at += a.hours;
    return {
      id: a.id, short: ACTION_SHORT[a.id] ?? a.id, title: a.title, pa: a.pa,
      hours: a.hours, money: a.money, start, end: at,
      startPct: round2((start / BUDGET.hours) * 100),
      endPct: round2((at / BUDGET.hours) * 100),
      centerPct: round2(((start + a.hours / 2) / BUDGET.hours) * 100),
      widthPct: round2((a.hours / BUDGET.hours) * 100),
      isFirst: a.id === first,
    };
  });
  const labels = layoutLabels(raw.map((b) => b.centerPct));
  const blocks = raw.map((b, i) => ({ ...b, lane: labels[i].lane, labelFrom: labels[i].from }));
  const totals = actionTotals(chosen.map((a) => a.id));
  const reserve = Math.max(0, BUDGET.hours - totals.hours);
  return {
    blocks,
    hours: totals.hours,
    money: totals.money,
    reserve,
    reservePct: round2((reserve / BUDGET.hours) * 100),
    moneyPct: round2((totals.money / BUDGET.money) * 100),
    budget: BUDGET,
    areas: [...new Set(blocks.map((b) => b.pa))],
  };
}

/** Running totals after each block lands: [{ hours, money }, …]. */
export function runningTotals(blocks) {
  let hours = 0;
  let money = 0;
  return blocks.map((b) => {
    hours += b.hours;
    money += b.money;
    return { hours, money };
  });
}

/** The plan to draw: the store's actions when chosen, else the expert's. */
export function planFor(state) {
  const ids = state?.improve?.actions;
  const useStore = Array.isArray(ids) && ids.length > 0;
  return budgetPlan(useStore ? ids : EXPERT.actions, (useStore ? state.improve.first : null) ?? EXPERT.first);
}

/** Full process-area names keyed by id, plus 'L3' for the Level 3 action. */
export const AREA_NAMES = Object.fromEntries([
  ...PROCESS_AREAS.map((pa) => [pa.id, pa.name]),
  ['L3', 'Level 3'],
]);

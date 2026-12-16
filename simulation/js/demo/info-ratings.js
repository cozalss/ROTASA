// 'ratings' (Chapter 3): a heatmap of the six process areas by their goals.
// Cells start empty and flip in, one by one, as ratings land in the store.
import { h } from '../ui/dom.js';
import { frame, delay, letter } from './info-kit.js';
import { heatmapColumns, ratedCount, changedGoals, isRating, LEGEND, TOTAL_GOALS, MAX_GOALS } from './info-data.js';

export const RATINGS_ENTER_MS = 1150;
const COL_START_MS = 260;
const COL_STEP_MS = 70;
const CELL_STEP_MS = 45;
// The landing flash restarts on each change; this clears the class after it.
const LAND_MS = 900;

function legend() {
  return h('ul', { class: 'dinfo-legend dinfo-in', style: delay(520) },
    LEGEND.map((row) => h('li', { class: 'dinfo-legend-row' }, letter(row.id, 'dinfo-legend-key'), row.label)));
}

function face(goal, rating) {
  const el = h('span', { class: 'dinfo-face', dataset: { r: rating } },
    h('span', { class: 'dinfo-cell-id' }, goal.label),
    h('span', { class: 'dinfo-face-name' }, goal.name));
  const big = letter(rating, 'dinfo-face-letter');
  el.append(big);
  return el;
}

function cell(goal, at) {
  const el = h('div', { class: 'dinfo-cell dinfo-in', style: delay(at), dataset: { goal: goal.id } },
    h('span', { class: 'dinfo-cell-empty' },
      h('span', { class: 'dinfo-cell-id' }, goal.label),
      h('span', { class: 'dinfo-cell-name' }, goal.name)));
  return el;
}

function column(col, i, cells) {
  const base = COL_START_MS + i * COL_STEP_MS;
  const goals = col.goals.map((g, j) => {
    const el = cell(g, base + 60 + j * CELL_STEP_MS);
    cells.set(g.id, { el, goal: g, col: col.id, rating: null, timer: 0 });
    return el;
  });
  return h('div', { class: 'dinfo-col', dataset: { pa: col.id } },
    h('div', { class: 'dinfo-col-head dinfo-in', style: delay(base) },
      h('span', { class: 'dinfo-col-code' }, col.id),
      h('span', { class: 'dinfo-col-pa' }, col.code),
      h('span', { class: 'dinfo-col-name' }, col.name)),
    h('div', { class: 'dinfo-cells', style: { '--rows': MAX_GOALS } }, goals));
}

/** buildRatings({ state, reduced }) -> { el, enterMs, update(state), destroy() } */
export function buildRatings({ state, reduced }) {
  const cols = heatmapColumns();
  const cells = new Map();
  const count = h('span', { class: 'dinfo-count-n' }, '0');
  const counter = h('p', { class: 'dinfo-count dinfo-in', style: delay(240) },
    count, h('span', { class: 'dinfo-count-of' }, `/ ${TOTAL_GOALS}`), h('span', { class: 'dinfo-count-word' }, 'Rated'));
  const grid = h('div', { class: 'dinfo-heat' }, cols.map((c, i) => column(c, i, cells)));
  const el = frame({ kind: 'ratings', kicker: 'Chapter 3 · Assess', title: 'Rating the 21 Level 2 goals', aside: counter },
    grid, legend());
  let prev = {};

  function setCell(id, rating, animate) {
    const c = cells.get(id);
    if (!c || c.rating === rating) return;
    c.rating = rating;
    c.el.querySelector('.dinfo-face')?.remove();
    c.el.classList.toggle('is-rated', isRating(rating));
    if (!isRating(rating)) return;
    c.el.append(face(c.goal, rating));
    if (!animate) return;
    c.el.classList.remove('is-landing');
    window.clearTimeout(c.timer);
    void c.el.offsetWidth; // restart the landing flash for a second change
    c.el.classList.add('is-landing');
    c.timer = window.setTimeout(() => c.el.classList.remove('is-landing'), LAND_MS);
  }

  function markColumns(ratings) {
    cols.forEach((col) => {
      const done = col.goals.every((g) => isRating(ratings[g.id]));
      grid.querySelector(`[data-pa="${col.id}"]`)?.classList.toggle('is-done', done);
    });
  }

  function update(next, animate = !reduced) {
    const ratings = next?.assess?.ratings ?? {};
    changedGoals(prev, ratings).forEach((id) => setCell(id, ratings[id] ?? null, animate));
    prev = ratings;
    const n = ratedCount(ratings);
    count.textContent = String(n);
    counter.classList.toggle('is-complete', n === TOTAL_GOALS);
    markColumns(ratings);
  }

  update(state, false);

  return {
    el,
    enterMs: RATINGS_ENTER_MS,
    update: (next) => update(next),
    destroy: () => cells.forEach((c) => window.clearTimeout(c.timer)),
  };
}

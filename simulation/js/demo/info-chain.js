// 'chain' (Chapter 4): the weakest link. In each process area the lowest goal
// lights up and pulls the area's rating down to it; then the six area ratings
// line up, the lowest lights up and the maturity level resolves.
import { h } from '../ui/dom.js';
import { frame, delay, letter } from './info-kit.js';
import { weakestLink, ratingsFor, MAX_GOALS } from './info-data.js';

// Motion plan in ms from the start of show(). About 7 s, then hold.
export const CHAIN_TIMING = Object.freeze({
  colStart: 450, colStep: 520, chip: 80, chipStep: 60, low: 480, drop: 600, tile: 940,
  rail: 4500, lowTiles: 4950, rule: 5250, strike: 5650, level: 6050, note: 6550, done: 7050,
});
const T = CHAIN_TIMING;

const colBase = (i) => T.colStart + i * T.colStep;

// Every goal tied for the lowest rating lights up; the pull starts at the first.
function chip(goal, j, area, base) {
  const isLow = area.lowIndex >= 0 && goal.rating === area.rating;
  return h('li', {
    class: `dinfo-chip dinfo-in${isLow ? ' is-low' : ''}`,
    style: delay(base + T.chip + j * T.chipStep, isLow ? { '--d2': `${base + T.low}ms` } : {}),
  }, h('span', { class: 'dinfo-chip-id' }, goal.label), letter(goal.rating, 'dinfo-chip-letter'));
}

function areaColumn(area, i, lowAreas) {
  const base = colBase(i);
  const hasLow = area.lowIndex >= 0;
  const isLowArea = lowAreas.includes(area.id);
  const drop = hasLow
    ? [
      h('span', { class: 'dinfo-pull', style: delay(base + T.drop) }),
      h('span', { class: 'dinfo-drop', style: delay(base + T.drop) }, letter(area.rating, 'dinfo-drop-letter')),
    ]
    : null;
  const tileClass = `dinfo-tile dinfo-tile-in${isLowArea ? ' is-low' : ' is-high'}`;
  return h('div', { class: 'dinfo-link', style: { '--lo': Math.max(0, area.lowIndex), '--rows': MAX_GOALS } },
    h('div', { class: 'dinfo-col-head dinfo-in', style: delay(base) },
      h('span', { class: 'dinfo-col-code' }, area.id),
      h('span', { class: 'dinfo-col-name' }, area.name)),
    h('div', { class: 'dinfo-chips-wrap' },
      h('ol', { class: 'dinfo-chips' }, area.goals.map((g, j) => chip(g, j, area, base))),
      drop),
    h('div', { class: tileClass, dataset: { r: area.rating }, style: delay(base + T.tile, { '--d2': `${T.lowTiles}ms` }) },
      letter(area.rating === 'NR' ? 'NR' : area.rating, 'dinfo-tile-letter'),
      h('span', { class: 'dinfo-tile-code' }, area.id)));
}

function levelPanel(chain) {
  const strike = chain.achieved || chain.label === 'Not rated'
    ? null
    : h('p', { class: 'dinfo-strike dinfo-in', style: delay(T.strike) },
      h('s', {}, 'Level 2'), h('span', {}, 'not achieved'));
  return h('div', { class: 'dinfo-level dinfo-in', style: delay(T.rail) },
    h('p', { class: 'dinfo-level-label dinfo-in', style: delay(T.rule - 200) }, 'TMMi maturity level'),
    h('p', { class: 'dinfo-rule dinfo-in', style: delay(T.rule) }, 'Level 2 needs every process area at L or better.'),
    strike,
    h('p', { class: `dinfo-level-value dinfo-pop${chain.achieved ? ' is-achieved' : ''}`, style: delay(T.level) }, chain.label),
    h('p', { class: 'dinfo-note dinfo-in', style: delay(T.note) },
      h('span', { class: 'dinfo-note-mark', 'aria-hidden': 'true' }), 'Indicative, not a formal rating'));
}

/** buildChain({ state }) -> { el, enterMs } */
export function buildChain({ state }) {
  const chain = weakestLink(ratingsFor(state));
  const rail = h('div', { class: 'dinfo-rail', style: delay(T.rail) },
    h('span', { class: 'dinfo-rail-line' }),
    h('span', { class: 'dinfo-rail-text dinfo-in', style: delay(T.rail + 250) }, 'The lowest area sets the level'));
  const grid = h('div', { class: 'dinfo-chain-grid' },
    chain.areas.map((a, i) => areaColumn(a, i, chain.lowAreas)),
    rail,
    levelPanel(chain));
  const el = frame({ kind: 'chain', kicker: 'Chapter 4 · Conclude', title: 'The weakest link sets the rating' },
    grid);
  return { el, enterMs: T.done };
}

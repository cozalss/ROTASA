// 'budget' (Chapter 6): the expert's actions stack into the 400 h bar one by
// one, coloured by the process area they serve. Hours and cash count up as
// each block lands; what is left over shows as reserve.
import { h } from '../ui/dom.js';
import { frame, delay, makeFormat, createTicker } from './info-kit.js';
import { planFor, runningTotals, AREA_NAMES } from './info-data.js';

export const BUDGET_TIMING = Object.freeze({ firstBlock: 900, step: 520, tail: 800 });
const T = BUDGET_TIMING;
// Blocks narrower than this (in % of the bar) show no hour count inside.
const NARROW_PCT = 4;
const PENDING = 'is-pending';

function blockLabel(b) {
  return h('div', {
    class: `dinfo-lbl ${PENDING}${b.isFirst ? ' is-first' : ''}`,
    dataset: { lane: b.lane, pa: b.pa },
    style: { left: `${b.labelFrom}%` },
  },
    b.isFirst ? h('span', { class: 'dinfo-lbl-first' }, 'First step') : null,
    h('span', { class: 'dinfo-lbl-name' }, b.short),
    h('span', { class: 'dinfo-lbl-hours' }, `${b.hours} h`));
}

function blockParts(b) {
  const bar = h('div', {
    class: `dinfo-blk ${PENDING}${b.widthPct < NARROW_PCT ? ' is-narrow' : ''}${b.isFirst ? ' is-first' : ''}`,
    dataset: { pa: b.pa },
    style: { left: `${b.startPct}%`, width: `${b.widthPct}%` },
  }, h('span', { class: 'dinfo-blk-h' }, String(b.hours)));
  const lead = h('span', { class: `dinfo-lead ${PENDING}`, dataset: { lane: b.lane, pa: b.pa }, style: { left: `${b.centerPct}%` } });
  const row = h('li', { class: `dinfo-ledger-row ${PENDING}`, dataset: { pa: b.pa } },
    h('span', { class: 'dinfo-swatch' }),
    h('span', { class: 'dinfo-ledger-name' }, b.short, b.isFirst ? h('em', {}, 'First step') : null),
    h('span', { class: 'dinfo-ledger-h' }, `${b.hours} h`));
  return [bar, lead, blockLabel(b), row];
}

function reserveParts(plan) {
  const start = 100 - plan.reservePct;
  const bar = h('div', { class: `dinfo-blk dinfo-reserve ${PENDING}`, style: { left: `${start}%`, width: `${plan.reservePct}%` } },
    h('span', { class: 'dinfo-blk-h' }, `${plan.reserve} h`), h('span', { class: 'dinfo-reserve-word' }, 'Reserve'));
  const row = h('li', { class: `dinfo-ledger-row dinfo-ledger-reserve ${PENDING}` },
    h('span', { class: 'dinfo-swatch' }), h('span', { class: 'dinfo-ledger-name' }, 'Reserve'),
    h('span', { class: 'dinfo-ledger-h' }, `${plan.reserve} h`));
  return [bar, row];
}

function stats(plan, reduced) {
  const hoursN = h('span', { class: 'dinfo-hours-n' });
  const moneyN = h('span', { class: 'dinfo-money-n' });
  const fill = h('span', { class: 'dinfo-money-fill' });
  const hours = createTicker(hoursN, makeFormat('123 h'), { reduced });
  const money = createTicker(moneyN, makeFormat('TRY 123,456'), {
    reduced,
    onValue: (n) => { fill.style.transform = `scaleX(${Math.min(1, n / plan.budget.money)})`; },
  });
  const aside = h('div', { class: 'dinfo-hours dinfo-in', style: delay(240) },
    hoursN, h('span', { class: 'dinfo-hours-of' }, `/ ${plan.budget.hours} h`));
  const cash = h('div', { class: 'dinfo-money dinfo-in', style: delay(520) },
    h('span', { class: 'dinfo-money-label' }, 'Cash'),
    h('span', { class: 'dinfo-money-bar' }, fill),
    moneyN,
    h('span', { class: 'dinfo-money-of' }, `/ TRY ${plan.budget.money.toLocaleString('en-US')}`));
  return { aside, cash, hours, money };
}

function legend(plan) {
  return h('ul', { class: 'dinfo-areas dinfo-in', style: delay(600) },
    plan.areas.map((pa) => h('li', { class: 'dinfo-area', dataset: { pa } },
      h('span', { class: 'dinfo-swatch' }), h('b', {}, pa), h('span', {}, AREA_NAMES[pa] ?? pa))));
}

/** buildBudget({ state, reduced }) -> { el, play(wait, alive), finish(), destroy() } */
export function buildBudget({ state, reduced }) {
  const plan = planFor(state);
  const totals = runningTotals(plan.blocks);
  const parts = plan.blocks.map(blockParts);
  const reserve = reserveParts(plan);
  const s = stats(plan, reduced);
  const lanes = new Set(plan.blocks.map((b) => b.lane));
  const track = h('div', { class: 'dinfo-track dinfo-in', style: delay(320) },
    h('div', { class: 'dinfo-track-bar' }, parts.map((p) => p[0]), reserve[0]),
    parts.map((p) => [p[1], p[2]]));
  const wrap = h('div', {
    class: `dinfo-track-wrap${lanes.has(2) ? ' has-far-above' : ''}${lanes.has(3) ? ' has-far-below' : ''}`,
  }, track);
  const ledger = h('ol', { class: 'dinfo-ledger' }, parts.map((p) => p[3]), reserve[1]);
  const el = frame({ kind: 'budget', kicker: 'Chapter 6 · Improve', title: 'The expert’s plan in the 400-hour budget', aside: s.aside },
    wrap, s.cash, legend(plan), ledger);

  const land = (els) => els.forEach((e) => e.classList.remove(PENDING));

  function landBlock(i) {
    land(parts[i]);
    s.hours.set(totals[i].hours);
    if (totals[i].money !== s.money.get()) s.money.set(totals[i].money, 700);
  }

  function finish() {
    parts.forEach(land);
    land(reserve);
    s.hours.set(plan.hours, 0);
    s.money.set(plan.money, 0);
  }

  async function play(wait, alive) {
    await wait(T.firstBlock);
    for (let i = 0; i < parts.length; i += 1) {
      if (!alive()) return;
      landBlock(i);
      await wait(T.step);
    }
    if (!alive()) return;
    land(reserve);
    await wait(T.tail);
  }

  if (reduced) finish();
  return {
    el,
    enterMs: T.firstBlock + plan.blocks.length * T.step + T.tail,
    play,
    finish,
    destroy: () => { s.hours.stop(); s.money.stop(); },
  };
}

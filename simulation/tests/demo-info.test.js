import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  heatmapColumns, ratedCount, changedGoals, weakestIndex, weakestLink, ratingsFor,
  budgetPlan, runningTotals, planFor, labelRange, layoutLabels, ACTION_SHORT,
  TOTAL_GOALS, MAX_GOALS, LABEL_PCT, LABEL_PAD_PCT, LANES,
} from '../js/demo/info-data.js';
import { ACTIONS, EXPERT, BUDGET } from '../js/data/decisions.js';
import { expertRatings } from '../js/logic/assessment.js';
import { expertState } from './helpers.js';
import { createInitialState } from '../js/store.js';

describe('heatmap layout', () => {
  it('has six process-area columns holding all 21 goals', () => {
    const cols = heatmapColumns();
    assert.deepEqual(cols.map((c) => c.id), ['TPS', 'TPL', 'TMC', 'TDE', 'TEV', 'IH']);
    assert.equal(cols.reduce((n, c) => n + c.goals.length, 0), 21);
    assert.equal(TOTAL_GOALS, 21);
    assert.equal(MAX_GOALS, 5);
  });

  it('labels goals G1… in order with their framework names', () => {
    const tpl = heatmapColumns()[1];
    assert.deepEqual(tpl.goals.map((g) => g.label), ['G1', 'G2', 'G3', 'G4', 'G5']);
    assert.equal(tpl.goals[0].name, 'Perform a Product Risk Assessment');
    assert.equal(tpl.code, 'PA 2.2');
  });

  it('counts only N, P, L and F as rated', () => {
    assert.equal(ratedCount({}), 0);
    assert.equal(ratedCount({ 'TPS-G1': 'P', 'TPS-G2': '?', 'TPL-G1': 'N', 'XX-G9': 'F' }), 2);
    assert.equal(ratedCount(expertRatings()), 21);
  });

  it('reports only the goals whose rating changed', () => {
    assert.deepEqual(changedGoals({}, { 'TPS-G1': 'P' }), ['TPS-G1']);
    assert.deepEqual(changedGoals({ 'TPS-G1': 'P' }, { 'TPS-G1': 'P', 'IH-G3': 'L' }), ['IH-G3']);
    assert.deepEqual(changedGoals({ 'TPS-G1': 'P' }, { 'TPS-G1': 'N' }), ['TPS-G1']);
    assert.deepEqual(changedGoals({ 'TPS-G1': 'P' }, {}), ['TPS-G1']);
    assert.deepEqual(changedGoals(expertRatings(), expertRatings()), []);
  });
});

describe('weakest link', () => {
  it('finds the first goal holding the lowest rating', () => {
    assert.equal(weakestIndex(['P', 'P', 'N']), 2);
    assert.equal(weakestIndex(['N', 'P', 'N']), 0);
    assert.equal(weakestIndex(['F', 'L', 'F']), 1);
    assert.equal(weakestIndex(['P', '?']), -1);
    assert.equal(weakestIndex(['P', null]), -1);
    assert.equal(weakestIndex([]), -1);
  });

  it('pulls each expert area down to its weakest goal and the level to Level 1', () => {
    const chain = weakestLink(expertRatings());
    assert.deepEqual(chain.areas.map((a) => a.rating), ['N', 'N', 'N', 'P', 'N', 'P']);
    assert.deepEqual(chain.areas.map((a) => a.lowIndex), [2, 0, 2, 0, 0, 0]);
    assert.equal(chain.lowest, 'N');
    assert.deepEqual(chain.lowAreas, ['TPS', 'TPL', 'TMC', 'TEV']);
    assert.equal(chain.achieved, false);
    assert.equal(chain.belowL, 6);
    assert.equal(chain.label, 'Level 1');
  });

  it('reaches Level 2 only when every area is at L or F', () => {
    const allL = Object.fromEntries(Object.keys(expertRatings()).map((id) => [id, 'L']));
    const good = weakestLink({ ...allL, 'TPS-G1': 'F' });
    assert.equal(good.achieved, true);
    assert.equal(good.label, 'Level 2');
    assert.equal(good.belowL, 0);
    const oneP = weakestLink({ ...allL, 'IH-G2': 'P' });
    assert.equal(oneP.achieved, false);
    assert.deepEqual(oneP.lowAreas, ['IH']);
    assert.equal(oneP.belowL, 1);
  });

  it('marks the level Not rated while any goal is unrated', () => {
    const partial = { ...expertRatings() };
    delete partial['TDE-G2'];
    const chain = weakestLink(partial);
    assert.equal(chain.label, 'Not rated');
    assert.equal(chain.areas[3].rating, 'NR');
    assert.equal(chain.areas[3].lowIndex, -1);
    assert.deepEqual(chain.lowAreas, []);
  });

  it('explains the store ratings, or the expert ones when nothing is rated yet', () => {
    assert.deepEqual(ratingsFor(createInitialState()), expertRatings());
    assert.deepEqual(ratingsFor(undefined), expertRatings());
    const s = expertState({ assess: { ratings: { 'TPS-G1': 'F' } } });
    assert.deepEqual(ratingsFor(s), { 'TPS-G1': 'F' });
  });
});

describe('budget plan', () => {
  it('stacks the expert actions to 362 h and TRY 50,000 with 38 h in reserve', () => {
    const plan = budgetPlan();
    assert.equal(plan.hours, 362);
    assert.equal(plan.money, 50000);
    assert.equal(plan.reserve, 38);
    assert.equal(plan.reservePct, 9.5);
    assert.equal(plan.budget, BUDGET);
    assert.deepEqual(plan.blocks.map((b) => b.id), EXPERT.actions);
  });

  it('places blocks end to end on the 400 h scale', () => {
    const { blocks } = budgetPlan();
    blocks.forEach((b, i) => {
      assert.equal(b.start, i === 0 ? 0 : blocks[i - 1].end);
      assert.equal(b.end - b.start, b.hours);
    });
    assert.equal(blocks[0].widthPct, 3);
    assert.equal(blocks.at(-1).endPct, 90.5);
  });

  it('marks only the first action as the first step', () => {
    const { blocks } = budgetPlan();
    assert.deepEqual(blocks.filter((b) => b.isFirst).map((b) => b.id), ['owner']);
    assert.equal(blocks[0].pa, 'IH');
  });

  it('keeps running totals that end at the plan totals', () => {
    const plan = budgetPlan();
    const totals = runningTotals(plan.blocks);
    assert.deepEqual(totals[0], { hours: 12, money: 0 });
    assert.deepEqual(totals.at(-1), { hours: plan.hours, money: plan.money });
  });

  it('has a short label for every action', () => {
    ACTIONS.forEach((a) => assert.ok(ACTION_SHORT[a.id], a.id));
  });

  it('ignores unknown ids and reads the store when actions are chosen', () => {
    assert.deepEqual(budgetPlan(['owner', 'nope']).blocks.map((b) => b.id), ['owner']);
    const s = expertState({ improve: { actions: ['policy', 'envs'], first: 'envs' } });
    const plan = planFor(s);
    assert.equal(plan.hours, 144);
    assert.equal(plan.money, 90000);
    assert.equal(plan.blocks.find((b) => b.isFirst).id, 'envs');
    assert.equal(planFor(createInitialState()).hours, 362);
  });
});

describe('budget labels', () => {
  it('keeps each label over its block centre and inside the bar', () => {
    const { blocks } = budgetPlan();
    blocks.forEach((b) => {
      assert.ok(b.labelFrom >= 0 && b.labelFrom + LABEL_PCT <= 100, b.id);
      assert.ok(b.centerPct >= b.labelFrom + LABEL_PAD_PCT - 1e-9, `${b.id} leader left of label`);
      assert.ok(b.centerPct <= b.labelFrom + LABEL_PCT - LABEL_PAD_PCT + 1e-9, `${b.id} leader right of label`);
    });
  });

  it('never lets two labels in one lane overlap', () => {
    const { blocks } = budgetPlan();
    for (let lane = 0; lane < LANES; lane += 1) {
      const mine = blocks.filter((b) => b.lane === lane).map((b) => b.labelFrom);
      mine.slice(1).forEach((from, i) => assert.ok(from >= mine[i] + LABEL_PCT, `lane ${lane}`));
    }
  });

  it('fits the expert plan in the two lanes next to the bar, so no leader crosses a label', () => {
    const lanes = new Set(budgetPlan().blocks.map((b) => b.lane));
    assert.deepEqual([...lanes].sort(), [0, 1]);
  });

  it('slides the previous label left to make room before opening a new lane', () => {
    const out = layoutLabels([10, 15.5], { lanes: 2, width: 10, pad: 1, gap: 0 });
    assert.deepEqual(out, [{ lane: 0, from: 4.5, to: 14.5 }, { lane: 0, from: 14.5, to: 24.5 }]);
    const blocked = layoutLabels([5, 8], { lanes: 2, width: 10, pad: 1, gap: 0 });
    assert.deepEqual(blocked.map((l) => l.lane), [0, 1]);
    const crowded = layoutLabels([5, 6, 7, 8], { lanes: 2, width: 10, pad: 1, gap: 0 });
    crowded.forEach((l) => assert.ok(l.from >= 0 && l.to <= 100));
  });

  it('pins labels at the ends of the bar', () => {
    assert.deepEqual(labelRange(1.5), { min: 0, max: 0, ideal: 0 });
    assert.equal(labelRange(98).max, 90);
    assert.equal(labelRange(50).ideal, 45);
  });
});

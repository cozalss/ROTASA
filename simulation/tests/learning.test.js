import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createInitialState } from '../js/store.js';
import { PROCESS_AREAS } from '../js/data/tmmi.js';
import { UNITS, PA_LESSONS, CHECK_QUESTIONS, unitOfPa } from '../js/data/learning.js';
import { scoreCheck, learningGain, recordCheck, skipPreCheck, needsPreCheck, correctAnswers, gainHeadline, resultText } from '../js/logic/learning.js';

describe('learning data', () => {
  it('the three units cover each Level 2 process area exactly once', () => {
    const covered = UNITS.flatMap((u) => u.pas).sort();
    assert.deepEqual(covered, PROCESS_AREAS.map((pa) => pa.id).sort());
    assert.deepEqual(UNITS.map((u) => u.id), ['K1', 'K2', 'K3']);
  });

  it('matches the units on the course registration form', () => {
    assert.deepEqual(UNITS.find((u) => u.id === 'K1').pas, ['TPS', 'IH']);
    assert.deepEqual(UNITS.find((u) => u.id === 'K2').pas, ['TPL', 'TMC']);
    assert.deepEqual(UNITS.find((u) => u.id === 'K3').pas, ['TDE', 'TEV']);
  });

  it('every unit states a learning objective', () => {
    for (const unit of UNITS) assert.ok(unit.objective.length > 40, unit.id);
  });

  it('every process area has a plain lesson with its source page', () => {
    for (const pa of PROCESS_AREAS) {
      const lesson = PA_LESSONS[pa.id];
      assert.ok(lesson?.plain && lesson.why, pa.id);
      assert.match(lesson.why, /p\.\d+/, pa.id);
      assert.equal(lesson.look.length, 3, pa.id);
    }
  });

  it('asks only about Level 2 process areas, each question with one valid answer and a source', () => {
    const areas = new Set(PROCESS_AREAS.map((pa) => pa.id));
    for (const q of CHECK_QUESTIONS) {
      assert.ok(areas.has(q.pa), q.id);
      assert.ok(q.options.length >= 3, q.id);
      assert.equal(new Set(q.options.map((o) => o.id)).size, q.options.length, q.id);
      assert.ok(q.options.some((o) => o.id === q.answer), q.id);
      assert.ok(q.explain, q.id);
      assert.match(q.source, /TMMi v2\.0 p\.\d+/, q.id);
    }
  });

  it('asks two questions per process area, four per unit', () => {
    for (const pa of PROCESS_AREAS) {
      assert.equal(CHECK_QUESTIONS.filter((q) => q.pa === pa.id).length, 2, pa.id);
    }
    assert.equal(new Set(CHECK_QUESTIONS.map((q) => q.id)).size, CHECK_QUESTIONS.length);
  });

  it('does not always put the right answer in the same place', () => {
    const places = CHECK_QUESTIONS.map((q) => q.options.findIndex((o) => o.id === q.answer));
    assert.ok(new Set(places).size > 1);
  });

  it('finds the unit of a process area', () => {
    assert.equal(unitOfPa('TMC').id, 'K2');
    assert.equal(unitOfPa('nope'), null);
  });
});

describe('scoreCheck', () => {
  it('scores all answers right, per unit and in total', () => {
    const score = scoreCheck(correctAnswers());
    assert.equal(score.correct, 12);
    assert.equal(score.total, 12);
    assert.deepEqual(score.byUnit.K1, { correct: 4, total: 4 });
    assert.deepEqual(score.byUnit.K3, { correct: 4, total: 4 });
  });

  it('counts missing and unknown answers as wrong', () => {
    const q = CHECK_QUESTIONS[0];
    const score = scoreCheck({ [q.id]: 'not-an-option' });
    assert.equal(score.correct, 0);
    assert.equal(score.total, 12);
  });

  it('counts a single right answer in its own unit only', () => {
    const q = CHECK_QUESTIONS.find((x) => x.pa === 'TPL');
    const score = scoreCheck({ [q.id]: q.answer });
    assert.equal(score.correct, 1);
    assert.deepEqual(score.byUnit.K2, { correct: 1, total: 4 });
    assert.deepEqual(score.byUnit.K1, { correct: 0, total: 4 });
  });

  it('treats no answers as zero', () => {
    assert.equal(scoreCheck(null).correct, 0);
    assert.equal(scoreCheck(undefined).total, 12);
  });
});

describe('learningGain', () => {
  it('compares before and after per unit', () => {
    const tps = CHECK_QUESTIONS.find((q) => q.pa === 'TPS');
    const gain = learningGain({ [tps.id]: tps.answer }, correctAnswers());
    assert.equal(gain.pre.correct, 1);
    assert.equal(gain.post.correct, 12);
    assert.equal(gain.delta, 11);
    assert.equal(gain.units.find((u) => u.id === 'K1').pre, 1);
    assert.equal(gain.units.find((u) => u.id === 'K1').post, 4);
  });

  it('has no delta when the first check was skipped', () => {
    const gain = learningGain(null, correctAnswers());
    assert.equal(gain.pre, null);
    assert.equal(gain.delta, null);
    assert.equal(gain.units[0].pre, null);
    assert.equal(gain.post.correct, 12);
  });

  it('has no post score before the last check', () => {
    const gain = learningGain(correctAnswers(), null);
    assert.equal(gain.post, null);
    assert.equal(gain.delta, null);
  });
});

describe('learning state', () => {
  it('starts empty and asks for the first check', () => {
    const s = createInitialState();
    assert.deepEqual({ ...s.learning }, { pre: null, post: null, preSkipped: false });
    assert.equal(needsPreCheck(s), true);
  });

  it('records a check without changing the old state', () => {
    const s = createInitialState();
    const next = recordCheck(s, 'pre', { x: 'y' });
    assert.notEqual(next, s);
    assert.equal(s.learning.pre, null);
    assert.deepEqual(next.learning.pre, { x: 'y' });
    assert.equal(needsPreCheck(next), false);
  });

  it('records the last check separately', () => {
    const next = recordCheck(createInitialState(), 'post', { x: 'y' });
    assert.deepEqual(next.learning.post, { x: 'y' });
    assert.equal(next.learning.pre, null);
  });

  it('rejects an unknown phase', () => {
    const s = createInitialState();
    assert.equal(recordCheck(s, 'middle', {}), s);
  });

  it('does not ask again after skipping', () => {
    const next = skipPreCheck(createInitialState());
    assert.equal(next.learning.preSkipped, true);
    assert.equal(needsPreCheck(next), false);
  });

  it('does not ask for the first check once the game has moved on', () => {
    const s = Object.freeze({ ...createInitialState(), maxStep: 3 });
    assert.equal(needsPreCheck(s), false);
  });

  it('copes with a save made before the check existed', () => {
    const { learning: _unused, ...old } = createInitialState();
    assert.equal(needsPreCheck({ ...old, maxStep: 0 }), true);
    assert.deepEqual(recordCheck(old, 'post', { a: 'b' }).learning.post, { a: 'b' });
  });
});

describe('gainHeadline', () => {
  const right = correctAnswers();
  const wrong = Object.fromEntries(CHECK_QUESTIONS.map((q) => [q.id, q.options.find((o) => o.id !== q.answer).id]));

  it('compares before and after when the score rose', () => {
    assert.equal(gainHeadline(learningGain(wrong, right)), '0 of 12 before, 12 of 12 after.');
  });

  it('does not tell a player with full marks twice to read again', () => {
    assert.equal(gainHeadline(learningGain(right, right)), '12 of 12 before and after: you already knew these ideas.');
  });

  it('points to the review when the score did not rise', () => {
    assert.match(gainHeadline(learningGain(wrong, wrong)), /^0 of 12 after\. Your score did not rise/);
  });

  it('does not claim a skip when there is no first check, as in older saves', () => {
    const text = gainHeadline(learningGain(null, right));
    assert.match(text, /^12 of 12 correct\. There is no first check to compare with\.$/);
    assert.doesNotMatch(text, /skipped/);
  });
});

describe('resultText', () => {
  const right = correctAnswers();
  const tps = CHECK_QUESTIONS.find((q) => q.pa === 'TPS');

  it('lists the total and every unit, before and after, one line each', () => {
    const lines = resultText(learningGain({ [tps.id]: tps.answer }, right));
    assert.deepEqual(lines, [
      'Kampüsya Assessment Desk · check result',
      'Total: before 1 of 12, after 12 of 12',
      'K1 · Policy and institutionalization: before 1 of 4, after 4 of 4',
      'K2 · Planning and monitoring: before 0 of 4, after 4 of 4',
      'K3 · Design, execution and environment: before 0 of 4, after 4 of 4',
    ]);
  });

  it('marks a skipped first check with a dash', () => {
    const lines = resultText(learningGain(null, right));
    assert.equal(lines[1], 'Total: before – of 12, after 12 of 12');
    assert.equal(lines[2], 'K1 · Policy and institutionalization: before – of 4, after 4 of 4');
  });
});

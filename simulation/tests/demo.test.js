import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readDemoFlags, exitHref } from '../js/demo/flags.js';
import { createMemoryStorage, demoSeed, snapshot, installDemoStorage, SAVE_KEY, LANG_KEY, MENTOR_KEY } from '../js/demo/storage.js';
import { exampleAnswers, preAnswers, postAnswers, PRE_CORRECT } from '../js/demo/examples.js';
import { createClock } from '../js/demo/clock.js';
import { buildDemoScript, preferredChoices, chapterOrder, OUTAGE_AFTER, STORY_COUNT } from '../js/demo/script.js';
import { CAPTIONS, GOAL_CAPTIONS, PA_CAPTIONS, TYPED } from '../js/demo/captions.js';
import { TIMING } from '../js/demo/timing.js';
import { createRunner, chapterTimes } from '../js/demo/runner.js';
import { scoreCheck } from '../js/logic/learning.js';
import { EXPERT } from '../js/data/decisions.js';
import { ALL_GOALS, REASONED_GOALS, PROCESS_AREAS } from '../js/data/tmmi.js';
import { fitsBudget, actionTotals, minutesSpent, timeBudget } from '../js/logic/assessment.js';

// A clock driven by hand: schedule() queues, advance() runs due callbacks.
function fakeClock() {
  let now = 0;
  let queue = [];
  const clock = createClock({ now: () => now, schedule: (fn, ms) => { queue.push({ fn, at: now + ms }); }, tickMs: 100 });
  const advance = async (ms) => {
    const end = now + ms;
    while (now < end) {
      now += 100;
      const due = queue.filter((q) => q.at <= now);
      queue = queue.filter((q) => q.at > now);
      due.forEach((q) => q.fn());
      await Promise.resolve();
    }
  };
  return { clock, advance };
}

describe('demo flags', () => {
  it('reads demo, language override and nothree', () => {
    assert.deepEqual({ ...readDemoFlags('?demo&lang=tr&nothree') }, { demo: true, lang: 'tr', nothree: true });
    assert.deepEqual({ ...readDemoFlags('?lang=de') }, { demo: false, lang: null, nothree: false });
  });
  it('builds the exit link without the demo parameters', () => {
    assert.equal(exitHref('/', '?demo&lang=tr'), '/');
    assert.equal(exitHref('/sim/', '?demo&nothree'), '/sim/?nothree');
  });
});

describe('demo storage', () => {
  it('is a working in-memory Storage', () => {
    const s = createMemoryStorage({ a: 1 });
    s.setItem('b', 'x');
    assert.equal(s.getItem('a'), '1');
    assert.equal(s.length, 2);
    assert.deepEqual(snapshot(s), { a: '1', b: 'x' });
    s.removeItem('a');
    assert.equal(s.getItem('a'), null);
  });
  it('seeds a fresh save, keeps settings and marks the briefs seen', () => {
    const real = { [SAVE_KEY]: '{"step":5}', [MENTOR_KEY]: '{}', [LANG_KEY]: 'en', 'kampusya-settings-v1': '{}' };
    const seed = demoSeed(real, { lang: 'tr', initialState: { step: 0 } });
    assert.equal(seed[LANG_KEY], 'tr');
    assert.equal(seed['kampusya-settings-v1'], '{}');
    assert.deepEqual(JSON.parse(seed[SAVE_KEY]), { step: 0 });
    assert.deepEqual(JSON.parse(seed[MENTOR_KEY]).briefs, [0, 1, 2, 3, 4, 5, 6, 7]);
    assert.equal(real[SAVE_KEY], '{"step":5}');
  });
  it('replaces localStorage on a window object without writing to the real one', () => {
    const realStore = createMemoryStorage({ [SAVE_KEY]: 'real' });
    const win = { localStorage: realStore };
    const memory = installDemoStorage(win, demoSeed(snapshot(realStore), { initialState: { step: 0 } }));
    win.localStorage.setItem(SAVE_KEY, 'demo');
    assert.equal(memory.getItem(SAVE_KEY), 'demo');
    assert.equal(realStore.getItem(SAVE_KEY), 'real');
  });
});

describe('demo example answers', () => {
  it('scores 5 of 12 before and 11 of 12 after', () => {
    assert.equal(scoreCheck(preAnswers()).correct, PRE_CORRECT.length);
    assert.equal(scoreCheck(postAnswers()).correct, 11);
    assert.equal(scoreCheck(exampleAnswers([])).correct, 0);
  });
  it('matches the numbers in the caption', () => {
    assert.match(CAPTIONS.postCheck, /5 of 12 .* 11 of 12/);
  });
});

describe('demo clock', () => {
  it('sleeps only while not paused', async () => {
    const { clock, advance } = fakeClock();
    let done = false;
    clock.sleep(500).then(() => { done = true; });
    await advance(200);
    clock.pause();
    await advance(1000);
    assert.equal(done, false);
    clock.resume();
    await advance(400);
    assert.equal(done, true);
  });
  it('skip ends a running sleep at once', async () => {
    const { clock, advance } = fakeClock();
    let result = null;
    clock.sleep(10000).then((r) => { result = r; });
    clock.skip();
    await advance(100);
    assert.equal(result, false);
  });
  it('waitFor resolves on the condition or the timeout', async () => {
    const { clock, advance } = fakeClock();
    let flag = false;
    let a = null;
    let b = null;
    clock.waitFor(() => flag, 5000).then((r) => { a = r; });
    clock.waitFor(() => false, 300).then((r) => { b = r; });
    await advance(400);
    assert.equal(b, false);
    flag = true;
    await advance(200);
    assert.equal(a, true);
  });
});

describe('demo clock, step-scoped skip', () => {
  it('a skip since the step started ends later sleeps of that step too', async () => {
    const { clock, advance } = fakeClock();
    const since = clock.skipCount();
    clock.skip();
    let result = null;
    clock.sleep(5000, { since }).then((r) => { result = r; });
    await advance(100);
    assert.equal(result, false);
  });
});

describe('demo runner', () => {
  const timing = { ...TIMING, captionMinMs: 1000, hold: { note: 300, end: 0 }, chapterMinMs: { 0: 0, 1: 3000 } };
  const setup = (steps) => {
    const { clock, advance } = fakeClock();
    const shown = [];
    const hud = { caption: (text) => shown.push([text, clock.active()]) };
    const kit = { scope: { since: 0 }, log: [] };
    const autopilot = { setRush: () => {} };
    const calls = [];
    const fx = {
      moment: () => {},
      info: async (kind) => { calls.push(`show:${kind}`); },
      hideInfo: async () => { calls.push('hide'); },
    };
    const runner = createRunner({ steps, kit, clock, timing, autopilot, hud, fx });
    return { clock, advance, shown, runner, calls };
  };

  it('keeps each caption up for the minimum time and pads a chapter to its minimum', async () => {
    const steps = [
      { chapter: 1, kind: 'note', caption: 'one' },
      { chapter: 1, kind: 'note', caption: 'two' },
      { chapter: 1, kind: 'end', caption: 'three' },
    ];
    const { advance, shown, runner } = setup(steps);
    let times = null;
    runner.run().then((t) => { times = t; });
    await advance(5000);
    assert.deepEqual(shown.map(([text]) => text), ['one', 'two', 'three']);
    assert.ok(shown[1][1] - shown[0][1] >= 1000);
    assert.ok(times[1] >= 3000, JSON.stringify(times));
  });

  it('keeps a staged infographic up across steps, flashes one, and takes all down at the end', async () => {
    const steps = [
      { chapter: 1, kind: 'note', caption: 'a', stage: 'ratings' },
      { chapter: 1, kind: 'note', caption: 'b', stage: 'ratings' },
      { chapter: 1, kind: 'note', caption: 'c' },
      { chapter: 1, kind: 'note', caption: 'd', flash: 'chain' },
      { chapter: 1, kind: 'end', caption: 'e', stage: 'ratings' },
    ];
    const { advance, runner, calls } = setup(steps);
    let done = false;
    runner.run().then(() => { done = true; });
    await advance(12000);
    assert.ok(done);
    assert.deepEqual(calls, ['show:ratings', 'hide', 'show:chain', 'hide', 'show:ratings', 'hide']);
  });

  it('measures each chapter from its first step', () => {
    assert.deepEqual(chapterTimes([{ chapter: 0, at: 0 }, { chapter: 1, at: 400 }], 1000), { 0: 400, 1: 600 });
  });
});

describe('demo script', () => {
  const steps = buildDemoScript();

  it('visits the prologue and all seven chapters in order', () => {
    assert.deepEqual(chapterOrder(steps), [0, 1, 2, 3, 4, 5, 6, 7]);
    steps.forEach((s, i) => assert.ok(i === 0 || s.chapter >= steps[i - 1].chapter));
  });
  it('gives every step a caption short enough for the bar', () => {
    steps.forEach((s) => {
      assert.ok(s.caption, `${s.kind} has a caption`);
      assert.ok(s.caption.length <= 160, s.caption);
    });
  });
  it('makes the expert plan decisions and books the expert interviews', () => {
    const decided = steps.filter((s) => s.kind === 'decide').map((s) => [s.target, s.value]);
    assert.deepEqual(decided, [['scope', EXPERT.scope], ['type', EXPERT.type]]);
    assert.deepEqual(steps.find((s) => s.kind === 'book').value, EXPERT.interviews);
  });
  it('collects the expert evidence, answers the outage after the third item and fits the day', () => {
    const ch2 = steps.filter((s) => s.chapter === 2 && ['collect', 'outage'].includes(s.kind));
    assert.deepEqual(ch2.filter((s) => s.kind === 'collect').map((s) => s.target), EXPERT.collected);
    assert.equal(ch2[OUTAGE_AFTER].kind, 'outage');
    assert.equal(ch2[OUTAGE_AFTER].value, EXPERT.outage);
    assert.ok(minutesSpent(EXPERT.collected, EXPERT.outage) <= timeBudget(EXPERT.scope));
  });
  it('rates all 21 goals the expert way, with written reasons where required', () => {
    const rated = steps.filter((s) => ['rate', 'reason'].includes(s.kind));
    assert.equal(rated.length, ALL_GOALS.length);
    rated.forEach((s) => assert.equal(s.value, ALL_GOALS.find((g) => g.id === s.target).expert));
    const reasons = rated.filter((s) => s.kind === 'reason');
    assert.deepEqual(reasons.map((s) => s.target), REASONED_GOALS);
    reasons.forEach((s) => assert.ok(s.text.length >= 40 && s.text.startsWith(s.value)));
  });
  it('states the expert rating of every goal in the captions', () => {
    const words = { N: 'Not achieved', P: 'Partially achieved' };
    PROCESS_AREAS.forEach((pa) => {
      const caption = PA_CAPTIONS[pa.id];
      assert.ok(caption.startsWith(pa.name), caption);
      pa.goals.filter((g) => !REASONED_GOALS.includes(g.id)).forEach((g) => {
        const short = g.id.split('-')[1];
        const said = new RegExp(`\\b${short}\\b[^.;]*?(Not achieved|Partially achieved)`).exec(caption)?.[1];
        const all = caption.includes('all three goals Partially achieved') ? 'Partially achieved' : null;
        assert.equal(said ?? all, words[g.expert], `${g.id} in ${caption}`);
      });
    });
    REASONED_GOALS.forEach((id) => {
      const goal = ALL_GOALS.find((g) => g.id === id);
      assert.ok(GOAL_CAPTIONS[id].includes(`${id.replace('-', ' ')} ${words[goal.expert]}`));
    });
  });
  it('concludes, answers the CTO and plans the expert way within budget', () => {
    assert.equal(steps.find((s) => s.kind === 'level').value, EXPERT.level);
    const answers = Object.fromEntries(steps.filter((s) => s.kind === 'objection').map((s) => [s.target, s.value]));
    assert.deepEqual(answers, { automation: EXPERT.automation, attribution: EXPERT.attribution, kvkk: EXPERT.kvkk });
    const actions = steps.filter((s) => s.kind === 'action').map((s) => s.target);
    assert.deepEqual(actions, EXPERT.actions);
    assert.ok(fitsBudget(actions));
    assert.deepEqual(actionTotals(actions), { hours: 362, money: 50000 });
    assert.equal(steps.find((s) => s.kind === 'first').value, EXPERT.first);
    assert.match(CAPTIONS.first, /362 hours and TRY 50,000, with 38 hours/);
  });
  it('walks to stories, opens the debrief and ends on Reflect', () => {
    assert.equal(steps.filter((s) => s.kind === 'story').length, STORY_COUNT);
    assert.deepEqual(steps.slice(-3).map((s) => s.kind), ['note', 'postCheck', 'end']);
  });
  it('prefers the expert option in every dialogue menu', () => {
    const labels = preferredChoices();
    assert.ok(labels.includes('Show him Kampüsya’s own numbers'));
    assert.ok(labels.includes('Decline and explain non-attribution'));
    assert.ok(labels.every((l) => typeof l === 'string' && l.length > 0));
  });
  it('types reasons the game accepts', () => {
    assert.ok(TYPED.automation.length >= 40);
    assert.ok(TYPED.level.length > 0);
  });
});

describe('demo timing', () => {
  it('has a hold for every step kind and chapter minimums for a run of about four minutes', () => {
    buildDemoScript().forEach((s) => assert.ok(s.kind in TIMING.hold, s.kind));
    const total = Object.values(TIMING.chapterMinMs).reduce((a, b) => a + b, 0);
    assert.ok(total >= 140000 && total <= 220000, String(total));
  });
});

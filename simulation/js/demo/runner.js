// Plays the demo script step by step: shows each caption, performs the step
// in the real game, holds, and pads each chapter to its minimum length so the
// chapters feel even. Records the active time each chapter took.
import * as field from './act-field.js';
import * as desk from './act-desk.js';

const PAD_BEFORE = new Set(['advance', 'end']);

function actionFor(kind) {
  const table = {
    note: () => undefined,
    start: (kit, step) => kit.advance(step.to),
    advance: (kit, step) => kit.advance(step.to),
    meet: field.meet,
    decide: field.decide,
    book: field.book,
    collect: field.collect,
    outage: field.outage,
    story: field.story,
    debrief: field.debrief,
    rate: desk.rate,
    reason: desk.reason,
    level: desk.level,
    objection: desk.objection,
    action: desk.action,
    first: desk.first,
    lockPlan: desk.lockPlan,
    postCheck: desk.postCheck,
    end: () => undefined,
  };
  return table[kind] ?? table.note;
}

/** Active milliseconds each chapter took: { 0: ms, 1: ms, … }. */
export function chapterTimes(marks, endAt) {
  return Object.fromEntries(marks.map((m, i) => [m.chapter, (marks[i + 1]?.at ?? endAt) - m.at]));
}

/**
 * fx (optional): { moment(card), info(kind), hideInfo(), step(step) }. moment
 * shows a step's stat card; info/hideInfo put a full-screen infographic up or
 * take it down; step(step) lets the show layer react to each new step.
 */
export function createRunner({ steps, kit, clock, timing, autopilot, hud, fx = null }) {
  const marks = [];
  const shown = { text: '', at: 0 };
  const stage = { kind: null };
  let index = -1;

  // A step's `stage` keeps an infographic up across steps; any other step takes it down.
  async function setStage(kind) {
    if (!fx?.info || kind === stage.kind) return;
    if (stage.kind) await fx.hideInfo();
    stage.kind = kind;
    if (kind) await fx.info(kind);
  }

  // A step's `flash` shows an infographic, holds it, and takes it down again.
  async function flash(kind, since) {
    if (!fx?.info || !kind || clock.skipCount() !== since) return;
    await fx.info(kind);
    await clock.sleep(timing.infoHoldMs?.[kind] ?? 0, { since });
    await fx.hideInfo();
  }

  // A new caption waits until the current one has been up long enough to read.
  async function showCaption(text, since) {
    if (!text || text === shown.text) return;
    if (shown.text) await clock.sleep(shown.at + timing.captionMinMs - clock.active(), { since });
    hud.caption(text);
    shown.text = text;
    shown.at = clock.active();
  }

  async function play(step) {
    const last = marks[marks.length - 1];
    if (!last || last.chapter !== step.chapter) marks.push({ chapter: step.chapter, at: clock.active() });
    // One skip ends every pause of this step (the game itself still has to get there).
    const since = clock.skipCount();
    kit.scope.since = since;
    autopilot.setRush(false);
    if (PAD_BEFORE.has(step.kind)) {
      const started = marks[marks.length - 1].at;
      await clock.sleep(started + (timing.chapterMinMs[step.chapter] ?? 0) - clock.active(), { since });
    }
    await setStage(step.stage ?? null);
    await showCaption(step.caption, since);
    fx?.step?.(step);
    if (step.moment && fx && clock.skipCount() === since) fx.moment(step.moment);
    await flash(step.flash, since);
    await actionFor(step.kind)(kit, step);
    await clock.sleep(timing.hold[step.kind] ?? 0, { since });
  }

  async function run() {
    for (index = 0; index < steps.length; index += 1) {
      try {
        await play(steps[index]);
      } catch (err) {
        kit.log.push(`step ${index} (${steps[index].kind}): ${err?.message ?? err}`);
      }
    }
    await setStage(null);
    return chapterTimes(marks, clock.active());
  }

  return { run, current: () => index, marks };
}

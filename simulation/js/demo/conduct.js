// Conducts the world and the sound along the demo: the cinematic camera, the
// day passing during Chapter 2, punch-ins on key moments and the sound cues
// for chapters and steps. Every world call is optional (no WebGL, or an
// older world without the cinematic API) and never throws.
import { getWorld } from '../world/world.js';
import { minutesLeft, minutesSpent } from '../logic/assessment.js';
import { EVIDENCE_ANCHORS, OUTAGE_ANCHOR } from '../game/chapters/ch02-spots.js';

const COLLECT_STEP = 2;

// Steps that get a quick camera push toward an anchor: { kind, anchor(step) -> anchor id | null }.
// The staging outage, and the documents the demo opens and reads on screen.
export const PUNCH_INS = Object.freeze([
  { kind: 'outage', anchor: () => OUTAGE_ANCHOR },
  { kind: 'collect', anchor: (step) => (step.read ? EVIDENCE_ANCHORS[step.target] ?? null : null) },
]);

/** Share of the Chapter 2 day already spent, 0..1 (0 when nothing is known). */
export function dayShare(state) {
  try {
    const spent = minutesSpent(state.collect.collected, state.collect.outage);
    const left = minutesLeft(state);
    const total = spent + left;
    return total > 0 ? Math.min(1, Math.max(0, spent / total)) : 0;
  } catch {
    return 0;
  }
}

/** The punch-in anchor for a step, or null. */
export function punchAnchor(step, punches = PUNCH_INS) {
  const rule = punches.find((p) => p.kind === step?.kind);
  return rule ? rule.anchor(step) ?? null : null;
}

/**
 * createConductor({ store, sound, log }) -> { step(step), dispose() }.
 * sound (optional): the demo sound ({ play }). log: an array for errors.
 */
export function createConductor({ store, sound = null, log = [] }) {
  const world = getWorld();
  const call = (name, ...args) => {
    try {
      return typeof world[name] === 'function' ? world[name](...args) : undefined;
    } catch (err) {
      log.push(`world.${name}: ${err?.message ?? err}`);
      return undefined;
    }
  };
  const play = (name) => {
    try { sound?.play(name); } catch (err) { log.push(`sound ${name}: ${err?.message ?? err}`); }
  };

  call('setCinematic', true);
  let chapter = store.get().step;
  const unsubscribe = store.subscribe((s) => {
    if (s.step === COLLECT_STEP) call('setDaylight', dayShare(s));
    if (s.step !== chapter) {
      chapter = s.step;
      play('chapter');
    }
  });

  return {
    step(step) {
      if (step.kind === 'outage') play('alarm');
      const anchor = punchAnchor(step);
      if (anchor) Promise.resolve(call('punchIn', anchor)).catch(() => {});
    },
    dispose() {
      unsubscribe?.();
      call('setCinematic', false);
    },
  };
}

// Chapter 2 · A day at Kampüsya. Explore the office against the clock: glowing
// desks are documents, booked people are interviews. The third item sets off
// the staging outage. Everything here is mirrored by the Collect screen.
import { formatMinutes } from '../../ui/dom.js';
import { findEvidence } from '../../data/evidence.js';
import { minutesLeft, minutesSpent } from '../../logic/assessment.js';
import {
  collectHotspots, parseSpot, suggestedAnchor, evidenceProgress, affordableCount, blockReason,
  isOutagePending,
} from './ch02-spots.js';
import {
  documentScene, trapScene, interviewScene, unbookedScene, outageScene, stageOutage, endOutage,
} from './ch02-scenes.js';
import { createEvidenceList } from './ch02-list.js';
import { worldOn } from './kit.js';

const DAY_START_MIN = 9 * 60;
const LOW_TIME_MIN = 45;

// run: id of the current scene; walking: evidence id the avatar is walking to
// (a new pick then redirects the walk); queued: a pick made during a scene.
const st = { token: 0, busy: false, outageOpen: false, alarmOn: false, list: null, run: 0, walking: null, queued: null };

export const meta = Object.freeze({
  step: 2,
  title: 'A day at Kampüsya',
  subtitle: 'One day on site. Collect evidence before the time runs out.',
  objective,
});

function objective(state) {
  const left = minutesLeft(state);
  const { done, total } = evidenceProgress(state);
  const time = formatMinutes(Math.max(0, left));
  if (isOutagePending(state) && st.alarmOn) return { text: 'Staging is down! Click the red marker in the server room and decide what to do.', done, total };
  if (!state.collect.outage) return { text: `Collect evidence · ${done} of ${total} · ${time} left. Click glowing desks and booked people.`, done, total };
  if (!affordableCount(state)) return { text: 'Your day on site is over. Press Continue to rate what you found.', done, total };
  return { text: `Collect evidence · ${done} of ${total} · ${time} left. Collect more, or press Continue to rate the goals.`, done, total };
}

// ---------- staging ----------

function stage(ctx, state) {
  ctx.world.setHotspots(collectHotspots(state), (id) => onPick(ctx, id));
  ctx.world.setClock(DAY_START_MIN + minutesSpent(state.collect.collected, state.collect.outage));
  ctx.pointTo(st.busy ? null : suggestedAnchor(state));
  st.list?.setHidden(st.busy);
  st.list?.render(state);
  if (state.collect.outage) {
    const left = minutesLeft(state);
    ctx.cta({
      label: 'Continue to Chapter 3',
      hint: affordableCount(state) ? `${formatMinutes(left)} left. Collect more, or end the day.` : 'No time left for more requests.',
      onClick: () => ctx.go(3),
    });
  } else ctx.cta(null);
}

function nudge(ctx, state) {
  const left = minutesLeft(state);
  if (left > 0 && left < LOW_TIME_MIN && !isOutagePending(state)) {
    ctx.tip('time-low', `Only ${left} minutes left. Spend them on what tells you most about Level 2.`);
  }
}

// ---------- picking ----------

// The scene's ctx: the same, except walkTo marks the walking phase, during
// which another pick redirects the avatar instead of being dropped.
function sceneCtx(ctx, runId, target) {
  const world = Object.create(ctx.world);
  Object.defineProperty(world, 'walkTo', {
    value: (anchor) => {
      st.walking = target;
      return Promise.resolve(ctx.world.walkTo(anchor)).finally(() => {
        if (st.run === runId) st.walking = null;
      });
    },
  });
  const scoped = Object.create(ctx);
  Object.defineProperty(scoped, 'world', { value: world });
  return scoped;
}

async function run(ctx, scene, target = null) {
  if (st.busy) return;
  st.busy = true;
  st.queued = null;
  const my = st.token;
  st.run += 1;
  const runId = st.run;
  const alive = () => my === st.token && runId === st.run;
  ctx.pointTo(null);
  st.list?.setHidden(true);
  try {
    await scene(alive, target ? sceneCtx(ctx, runId, target) : ctx);
  } finally {
    if (alive()) {
      st.busy = false;
      st.walking = null;
      afterScene(ctx);
    }
  }
}

function afterScene(ctx) {
  const state = ctx.store.get();
  // Back to the whole office, so the other glowing desks are on screen again.
  if (worldOn(ctx)) ctx.world.setView('overview');
  stage(ctx, state);
  if (isOutagePending(state)) { startAlarm(ctx); return; }
  const next = st.queued;
  st.queued = null;
  if (next && !st.busy) onPick(ctx, next);
}

// A pick while a scene runs: a new evidence item during the walk redirects
// the avatar (the first item is not collected); anything else waits its turn.
function busyPick(ctx, spotId) {
  const spot = parseSpot(spotId);
  if (st.walking && spot.type === 'evidence' && spot.id !== st.walking) {
    const item = findEvidence(spot.id);
    const state = ctx.store.get();
    if (item && !state.collect.collected.includes(item.id) && !blockReason(state, item)) {
      st.run += 1;
      st.busy = false;
      st.walking = null;
      pickEvidence(ctx, spot.id);
      return;
    }
  }
  if (spot.type === 'evidence' && spot.id === st.walking) return;
  st.queued = spotId;
}

// The alarm waits until the current scene is over, then Can asks for a decision.
function startAlarm(ctx, { sound = true } = {}) {
  if (!st.alarmOn) {
    st.alarmOn = true;
    stageOutage(ctx, { alarm: sound });
    ctx.refresh();
  }
  if (!ctx.dossier.isOpen()) openOutage(ctx);
}

function pickEvidence(ctx, id) {
  const state = ctx.store.get();
  const item = findEvidence(id);
  if (!item) return;
  if (state.collect.collected.includes(id)) { ctx.openDoc(id); return; }
  const reason = blockReason(state, item);
  if (reason) {
    ctx.audio.ui('click');
    ctx.toast(`${item.title}: ${reason.toLowerCase()}.`, 'warn');
    return;
  }
  const scene = item.kind === 'interview' ? interviewScene : item.kind === 'trap' ? trapScene : documentScene;
  run(ctx, (alive, sctx) => scene(sctx, alive, item), item.id);
}

function onPick(ctx, spotId) {
  if (st.busy) { busyPick(ctx, spotId); return; }
  const spot = parseSpot(spotId);
  if (spot.type === 'evidence') pickEvidence(ctx, spot.id);
  else if (spot.type === 'unbooked') unbookedScene(ctx, spot.id);
  else if (spot.type === 'outage') openOutage(ctx);
  else if (spot.type === 'exit') ctx.go(3);
}

function openOutage(ctx) {
  if (st.outageOpen || !isOutagePending(ctx.store.get())) return;
  st.outageOpen = true;
  run(ctx, async (alive) => {
    try {
      await outageScene(ctx, alive);
    } finally {
      st.outageOpen = false;
      if (alive() && st.alarmOn && !isOutagePending(ctx.store.get())) {
        st.alarmOn = false;
        endOutage(ctx);
      }
    }
  });
}

// ---------- chapter interface ----------

export function enter(ctx) {
  st.token += 1;
  st.busy = false;
  st.walking = null;
  st.queued = null;
  st.outageOpen = false;
  st.alarmOn = false;
  const my = st.token;
  const state = ctx.store.get();
  ctx.world.setMode('explore');
  ctx.world.setView('overview');
  ctx.world.setMood('evening');
  // Without the world the dossier's Collect screen already lists everything.
  if (worldOn(ctx)) st.list = createEvidenceList({ onPick: (id) => onPick(ctx, id) });
  stage(ctx, state);
  ctx.mentor(2).then(() => {
    if (my === st.token && !st.busy && isOutagePending(ctx.store.get())) startAlarm(ctx);
  });
}

export function update(state, ctx) {
  const pending = isOutagePending(state);
  if (pending && !st.busy) startAlarm(ctx);
  if (!pending && st.alarmOn && !st.outageOpen) {
    st.alarmOn = false;
    endOutage(ctx);
  }
  if (!st.busy) stage(ctx, state);
  else ctx.world.setHotspots(collectHotspots(state), (id) => onPick(ctx, id));
  nudge(ctx, state);
}

export function exit(ctx) {
  st.token += 1;
  st.list?.remove();
  st.list = null;
  st.busy = false;
  st.walking = null;
  st.queued = null;
  st.outageOpen = false;
  st.alarmOn = false;
  ctx.world.setMood('evening');
  ctx.cta(null);
  ctx.pointTo(null);
}

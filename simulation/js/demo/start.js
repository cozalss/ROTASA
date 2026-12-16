// Starts the demo once the director has booted: the clock, the autopilot,
// the controls and the runner. Space pauses, the Right arrow skips a step.
import { getWorld } from '../world/world.js';
import { setWalkScale } from '../world/people.js';
import { reducedMotion } from '../game/panel.js';
import { TIMING } from './timing.js';
import { createClock } from './clock.js';
import { createAutopilot } from './autopilot.js';
import { createKit } from './act-kit.js';
import { createRunner } from './runner.js';
import { buildDemoScript, preferredChoices } from './script.js';
import { mountDemoHud } from './hud.js';
import { exitHref } from './flags.js';
import { FINALE_TILES } from './moments.js';
import { createConductor } from './conduct.js';

// The show layer (opening titles, ghost cursor, stat cards, finale). Each part
// is optional: if one fails to load, or throws later, the demo plays on without it.
async function loadShow(sleep, store) {
  const load = (path, make) => import(path).then((m) => make(m)).catch(() => null);
  const [cinema, cursor, stinger, info, sound] = await Promise.all([
    load('./cinema.js', (m) => m.createCinema()),
    load('./cursor.js', (m) => m.createCursor()),
    load('./stinger.js', (m) => m.createStinger({ sleep })),
    load('./info.js', (m) => m.createInfo(store)),
    load('./sound.js', (m) => m.createDemoSound()),
    load('./desk-skin.js', (m) => m.loadDeskSkin()),
  ]);
  return { cinema, cursor, stinger, info, sound };
}

// Runs one show-layer call; a part that throws is switched off, not fatal.
function safely(show, part, log, fn) {
  if (!show[part]) return undefined;
  const off = (err) => {
    log.push(`${part}: ${err?.message ?? err}`);
    show[part] = null;
  };
  try {
    return Promise.resolve(fn(show[part])).catch(off);
  } catch (err) {
    off(err);
    return undefined;
  }
}

// fx for the kit, the autopilot and the runner: point the cursor, pop a stat
// card, put an infographic up, and let the conductor react to each step.
function showFx(show, log, { wait, conductor }) {
  const sfx = (name) => safely(show, 'sound', log, (sound) => sound.play(name));
  // While an infographic covers the screen, the cursor would click things nobody can see.
  let covered = false;
  return {
    async point(el, opts = {}) {
      if (covered || reducedMotion() || !el?.isConnected) return;
      await safely(show, 'cursor', log, async (cursor) => {
        await cursor.moveTo(el);
        sfx(opts.spotlight ? 'lock' : 'press');
        await cursor.press(opts);
      });
    },
    moment(card) {
      if (!show.stinger) return;
      sfx('whoosh');
      safely(show, 'stinger', log, (stinger) => stinger.show(card));
    },
    async info(kind) {
      if (!show.info) return;
      covered = true;
      safely(show, 'cursor', log, (cursor) => cursor.hide());
      sfx('reveal');
      await safely(show, 'info', log, (info) => info.show(kind, { wait }));
    },
    async hideInfo() {
      await safely(show, 'info', log, (info) => info.hide());
      covered = false;
      safely(show, 'cursor', log, (cursor) => cursor.show());
    },
    step(step) { conductor.step(step); },
    sfx,
  };
}

// The first gesture (a click, or the presenter's Space) lets the browser play sound.
function unlockSoundOnGesture(show, log) {
  const unlock = () => {
    safely(show, 'sound', log, (sound) => sound.unlock());
    window.removeEventListener('pointerdown', unlock, true);
    window.removeEventListener('keydown', unlock, true);
  };
  window.addEventListener('pointerdown', unlock, true);
  window.addEventListener('keydown', unlock, true);
}

// Faster walks and camera moves (with reduced motion they are instant anyway).
function speedUpWorld() {
  if (reducedMotion()) return;
  setWalkScale(TIMING.walkSpeed);
  window.gsap?.globalTimeline?.timeScale?.(TIMING.cameraSpeed);
}

// Space and the Right arrow belong to the demo while it runs: the keydown
// acts, and the keyup is swallowed too, so a focused game button is not
// clicked by the same Space press. Returns unbind().
function bindKeys(controls) {
  const actions = { ' ': controls.toggle, ArrowRight: controls.skip, m: controls.sound, M: controls.sound };
  const onKey = (e) => {
    if (e.isComposing || e.altKey || e.ctrlKey || e.metaKey || !actions[e.key]) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.type === 'keydown' && !e.repeat) actions[e.key]();
  };
  window.addEventListener('keydown', onKey, true);
  window.addEventListener('keyup', onKey, true);
  return () => {
    window.removeEventListener('keydown', onKey, true);
    window.removeEventListener('keyup', onKey, true);
  };
}

// The opening's logo lands this long after the titles start (cinema.js HOLDS.bars).
const TITLE_HIT_MS = 450;

// A timer that ignores pause and skip, for the finale after the keys are released.
const realSleep = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

export async function startDemo(director) {
  const clock = createClock({ tickMs: TIMING.tickMs });
  const show = await loadShow((ms) => clock.sleep(ms), { getState: director.store.get, subscribe: director.store.subscribe });
  const showLog = [];
  const conductor = createConductor({ store: director.store, sound: show.sound, log: showLog });
  const fx = showFx(show, showLog, { wait: (ms) => clock.sleep(ms), conductor });
  const autopilot = createAutopilot({ clock, timing: TIMING, labels: preferredChoices(), chapter: () => director.store.get().step, point: (el) => fx.point(el) });
  const kit = createKit({ store: director.store, clock, timing: TIMING, autopilot, hasWorld: getWorld().isAvailable(), fx });
  const controls = {
    toggle: () => {
      const paused = clock.toggle();
      hud.setPaused(paused);
      safely(show, 'stinger', showLog, (stinger) => stinger.setPaused?.(paused));
      safely(show, 'sound', showLog, (sound) => sound.setPaused(paused));
    },
    sound: () => {
      const muted = safely(show, 'sound', showLog, (sound) => sound.toggle());
      Promise.resolve(muted).then((m) => hud.setSound?.(!m));
    },
    skip: () => { autopilot.setRush(true); clock.skip(); },
  };
  const exitUrl = exitHref(window.location.pathname, window.location.search);
  const hud = mountDemoHud({
    onToggle: controls.toggle, onSkip: controls.skip, exitUrl,
    ...(show.sound ? { onSound: controls.sound, soundOn: !show.sound.isMuted() } : {}),
  });
  const runner = createRunner({ steps: buildDemoScript(), kit, clock, timing: TIMING, autopilot, hud, fx });
  const report = { times: null, log: kit.log, autopilot: autopilot.log, show: showLog, step: runner.current };
  window.kampusyaDemo = report;
  hud.progress(director.store.get().step);
  director.store.subscribe((s) => hud.progress(s.step));
  // Before bindKeys: its handler stops the Space press from reaching later listeners.
  unlockSoundOnGesture(show, showLog);
  const unbind = bindKeys(controls);
  speedUpWorld();
  document.body.dataset.demo = 'running';
  safely(show, 'sound', showLog, (sound) => sound.music(true));
  try {
    // One skip ends the whole opening, not just its current beat.
    const since = clock.skipCount();
    safely(show, 'cursor', showLog, (cursor) => cursor.hide());
    window.setTimeout(() => fx.sfx('title'), TITLE_HIT_MS);
    await safely(show, 'cinema', showLog, (cinema) => cinema.opening({ wait: (ms) => clock.sleep(ms, { since }) }));
    safely(show, 'cursor', showLog, (cursor) => cursor.show());
    autopilot.start();
    report.times = await runner.run();
    autopilot.stop();
    hud.finish();
  } finally {
    unbind();
    conductor.dispose();
  }
  fx.sfx('finale');
  safely(show, 'cursor', showLog, (cursor) => cursor.dispose());
  safely(show, 'stinger', showLog, (stinger) => stinger.clear());
  await safely(show, 'cinema', showLog, (cinema) => cinema.finale({
    wait: realSleep, tiles: FINALE_TILES, exitHref: exitUrl, onReplay: () => window.location.reload(),
  }));
}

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
  const actions = { ' ': controls.toggle, ArrowRight: controls.skip };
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

export function startDemo(director) {
  const clock = createClock({ tickMs: TIMING.tickMs });
  const autopilot = createAutopilot({ clock, timing: TIMING, labels: preferredChoices(), chapter: () => director.store.get().step });
  const kit = createKit({ store: director.store, clock, timing: TIMING, autopilot, hasWorld: getWorld().isAvailable() });
  const controls = {
    toggle: () => hud.setPaused(clock.toggle()),
    skip: () => { autopilot.setRush(true); clock.skip(); },
  };
  const hud = mountDemoHud({ onToggle: controls.toggle, onSkip: controls.skip, exitUrl: exitHref(window.location.pathname, window.location.search) });
  const runner = createRunner({ steps: buildDemoScript(), kit, clock, timing: TIMING, autopilot, hud });
  const report = { times: null, log: kit.log, autopilot: autopilot.log, step: runner.current };
  window.kampusyaDemo = report;
  hud.progress(director.store.get().step);
  director.store.subscribe((s) => hud.progress(s.step));
  const unbind = bindKeys(controls);
  speedUpWorld();
  autopilot.start();
  document.body.dataset.demo = 'running';
  return runner.run().then((times) => {
    report.times = times;
    unbind();
    autopilot.stop();
    hud.finish();
  });
}

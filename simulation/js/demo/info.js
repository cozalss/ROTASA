// Full-screen infographics for the ?demo auto-play: 'ratings' (the goal
// heatmap, live while goals are rated), 'chain' (the weakest link) and
// 'budget' (the 400 h plan). Motion is CSS keyframes and one rAF ticker,
// never GSAP (the demo speeds up GSAP's global timeline). Holds go through
// the demo clock's wait(ms), so Space pauses them and a skip ends them.
//
// Stacking: game UI 60 < stat cards 62 < this overlay 63 < cursor 66 <
// caption strip 70. The bottom var(--demo-h) stays free for the captions.
import { h } from '../ui/dom.js';
import { reducedMotion } from '../game/panel.js';
import { buildRatings } from './info-ratings.js';
import { buildChain } from './info-chain.js';
import { buildBudget } from './info-budget.js';

const STYLESHEET = 'css/demo-info.css';
const EXIT_MS = 400;
const BUILDERS = { ratings: buildRatings, chain: buildChain, budget: buildBudget };

export const INFO_KINDS = Object.freeze(Object.keys(BUILDERS));

function ensureStyles() {
  if (document.querySelector(`link[href="${STYLESHEET}"]`)) return;
  document.head.append(h('link', { rel: 'stylesheet', href: STYLESHEET }));
}

const timerWait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

// Jumps every finite CSS animation in el to its end (after a skip).
function finishAnimations(el) {
  if (typeof el.getAnimations !== 'function') return;
  el.getAnimations({ subtree: true }).forEach((a) => {
    try {
      if (Number.isFinite(a.effect?.getComputedTiming?.().endTime)) a.finish();
    } catch {
      // An animation that cannot finish (cancelled meanwhile) is left alone.
    }
  });
}

/**
 * createInfo({ getState, subscribe }) -> { show(kind, { wait }), hide(), dispose() }.
 * subscribe(fn) must return an unsubscribe function.
 */
export function createInfo({ getState = () => null, subscribe = () => () => {} } = {}) {
  let current = null; // { root, view, unsubscribe }
  let token = 0;

  function teardown(entry) {
    if (!entry) return;
    entry.unsubscribe?.();
    entry.view.destroy?.();
    entry.root.remove();
  }

  /** Shows one infographic. Resolves when its entrance and main animation are done. */
  async function show(kind, { wait = timerWait } = {}) {
    const build = BUILDERS[kind];
    if (!build) throw new Error(`Unknown infographic "${kind}". Use one of: ${INFO_KINDS.join(', ')}.`);
    teardown(current);
    const gen = ++token;
    ensureStyles();
    const reduced = reducedMotion();
    const view = build({ state: getState(), reduced });
    const root = h('div', { class: `dinfo is-${kind}${reduced ? ' is-reduced' : ''}` },
      h('div', { class: 'dinfo-scrim' }),
      h('div', { class: 'dinfo-stage' }, view.el));
    document.body.append(root);
    current = { root, view, unsubscribe: view.update ? subscribe((s) => view.update(s)) : null };
    if (reduced) return;
    const alive = () => gen === token;
    if (view.play) await view.play(wait, alive);
    else await wait(view.enterMs);
    if (!alive()) return;
    view.finish?.();
    finishAnimations(root);
  }

  /** Animated exit (about 400 ms). */
  function hide() {
    const entry = current;
    current = null;
    token += 1;
    if (!entry) return Promise.resolve();
    entry.unsubscribe?.();
    entry.unsubscribe = null;
    if (reducedMotion()) {
      teardown(entry);
      return Promise.resolve();
    }
    entry.root.classList.add('is-leaving');
    return new Promise((resolve) => {
      setTimeout(() => { teardown(entry); resolve(); }, EXIT_MS);
    });
  }

  function dispose() {
    token += 1;
    teardown(current);
    current = null;
    document.querySelectorAll('.dinfo').forEach((el) => el.remove());
  }

  return { show, hide, dispose };
}

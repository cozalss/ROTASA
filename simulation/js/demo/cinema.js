// The demo's cinematic layer: an opening title sequence over the live 3D
// office, dressed-up chapter cards and the end card (cinema-finale.js).
// Every hold goes through the demo's wait(ms), so Space pauses and → skips.
import { h } from '../ui/dom.js';
import { translate as t } from '../i18n/i18n.js';
import { reducedMotion } from '../game/panel.js';
import { runCount } from './cinema-count.js';
import { watchChapters } from './cinema-chapter.js';
import { showFinale } from './cinema-finale.js';

const STYLESHEET = 'css/demo-cinema.css';
const LOGO = 'KAMPÜSYA';
const ACCENT = 'Ü';
const KICKER = 'SENG440 · G11 · CO8';
const SUBTITLE = 'An informal TMMi Level 2 assessment in seven stops';
const STOPS = ['Plan', 'Collect evidence', 'Assess', 'Conclude', 'Report', 'Improve', 'Reflect'];
const STATS = [
  { value: '1,900', label: 'students placed in full sections', tone: 'player' },
  { value: '31 h', label: 'in production before the fix', tone: 'player' },
  { value: '12 months', label: 'to reach TMMi Level 2', tone: 'expert' },
];
// Holds in ms: bars in, title, route, stats, see-through. ~6.3 s, ~2.5 s reduced.
const HOLDS = { bars: 450, title: 1500, route: 1250, stats: 2300, thin: 750 };
const HOLDS_REDUCED = { bars: 0, title: 0, route: 0, stats: 2100, thin: 400 };
const COUNT_MS = 1300;
const COUNT_STAGGER_MS = 160;
const EXIT_MS = 950;
// While the titles run, the game's own panels stay hidden (demo-cinema.css).
const OPENING_CLASS = 'is-cine-opening';

function addStylesheet() {
  if (document.querySelector(`link[href="${STYLESHEET}"]`)) return;
  document.head.append(h('link', { rel: 'stylesheet', href: STYLESHEET }));
}

function logo() {
  const letters = [...LOGO].map((ch, i) => h('span', {
    class: `cine-letter${ch === ACCENT ? ' is-accent' : ''}`,
    style: { '--i': i },
  }, ch));
  return h('h1', { class: 'cine-logo' }, letters);
}

function route() {
  const stops = STOPS.map((name, i) => h('li', { class: 'cine-stop', style: { '--i': i } },
    h('span', { class: 'cine-stop-dot' }),
    h('span', { class: 'cine-stop-name' }, name)));
  return h('div', { class: 'cine-route' }, h('span', { class: 'cine-route-line' }), h('ol', { class: 'cine-stops' }, stops));
}

function stats() {
  return STATS.map((s, i) => h('div', { class: `cine-stat is-${s.tone}`, style: { '--i': i } },
    h('span', { class: 'cine-stat-rule' }),
    h('span', { class: 'cine-stat-value', dataset: { value: t(s.value) } }, t(s.value)),
    h('span', { class: 'cine-stat-label' }, s.label)));
}

function buildOpening() {
  return h('div', { class: 'cine-open' },
    h('div', { class: 'cine-bg', 'aria-hidden': 'true' }, h('span', { class: 'cine-glow' })),
    h('div', { class: 'cine-stage', 'aria-hidden': 'true' },
      h('p', { class: 'cine-kicker' }, KICKER),
      logo(),
      h('p', { class: 'cine-sub' }, SUBTITLE),
      route(),
      h('div', { class: 'cine-stats' }, stats())),
    h('span', { class: 'cine-bar is-top', 'aria-hidden': 'true' }),
    h('span', { class: 'cine-bar is-bottom', 'aria-hidden': 'true' }),
    h('span', { class: 'cine-sweep', 'aria-hidden': 'true' }),
    h('span', { class: 'cine-edge', 'aria-hidden': 'true' }),
    h('p', { class: 'g-sr', role: 'status', 'aria-live': 'polite' }, 'Kampüsya. ', SUBTITLE));
}

function startCounters(root, reduced) {
  root.querySelectorAll('.cine-stat-value').forEach((el, i) => {
    const text = el.dataset.value;
    if (reduced) runCount(el, text, { reduced });
    else window.setTimeout(() => runCount(el, text, { ms: COUNT_MS }), i * COUNT_STAGGER_MS);
  });
}

// The wipe is an exit animation, not a hold: it always plays to its end.
function leave(root, reduced) {
  root.classList.add('is-leaving');
  document.body.classList.remove(OPENING_CLASS);
  return new Promise((resolve) => window.setTimeout(() => {
    root.remove();
    resolve();
  }, reduced ? 0 : EXIT_MS));
}

async function playOpening(root, wait, reduced) {
  const holds = reduced ? HOLDS_REDUCED : HOLDS;
  const step = async (cls, ms) => {
    root.classList.add(cls);
    await wait(ms);
  };
  await step('is-bars', holds.bars);
  await step('is-title', holds.title);
  await step('is-route', holds.route);
  root.classList.add('is-stats');
  startCounters(root, reduced);
  await wait(holds.stats);
  await step('is-thin', holds.thin);
  await leave(root, reduced);
}

/** createCinema() -> { opening({ wait }), finale({ wait, tiles, exitHref, onReplay }), dispose() } */
export function createCinema() {
  addStylesheet();
  const stopWatching = watchChapters();
  const mounted = new Set();
  const track = (el) => {
    mounted.add(el);
    document.body.append(el);
    return el;
  };

  async function opening({ wait }) {
    const reduced = reducedMotion();
    const root = track(buildOpening());
    if (reduced) root.classList.add('is-reduced');
    document.body.classList.add(OPENING_CLASS);
    try {
      await playOpening(root, wait, reduced);
    } finally {
      document.body.classList.remove(OPENING_CLASS);
      root.remove();
      mounted.delete(root);
    }
  }

  function finale(opts) {
    return showFinale({ ...opts, reduced: reducedMotion(), mount: track });
  }

  function dispose() {
    stopWatching();
    mounted.forEach((el) => el.remove());
    mounted.clear();
  }

  return { opening, finale, dispose };
}

export default createCinema;

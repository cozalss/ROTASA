// The demo's end card: what the expert path achieved, in six counting
// tiles, then "Play it yourself" and "Watch again". It stays on screen.
import { h } from '../ui/dom.js';
import { translate as t } from '../i18n/i18n.js';
import { runCount } from './cinema-count.js';

const KICKER = 'Expert path complete';
const HEADLINE = ['Seven stops.', 'One honest verdict.'];
const CREDITS = 'Kampüsya Assessment Desk · SENG440 · G11 · CO8';
const LAST_STOP = '07';
const MAX_TILES = 6;
const CONFETTI = 24;
const TONES = ['player', 'expert', 'ink'];
// Entrance holds: card in, then the tiles count up.
const ENTER_MS = 700;
const TILES_MS = 900;
const TILE_STAGGER_MS = 110;
const COUNT_MS = 1400;

// A few slim pieces fall once, each with its own lane, delay and spin.
function confetti() {
  return Array.from({ length: CONFETTI }, (_, i) => h('span', {
    class: `cine-bit is-${TONES[i % TONES.length]}`,
    style: { '--x': `${((i * 37) % 100)}%`, '--d': `${(i % 6) * 0.22}s`, '--r': `${(i % 2 ? 1 : -1) * (160 + i * 23)}deg`, '--s': (0.7 + (i % 4) * 0.18).toFixed(2) },
  }));
}

function backdrop() {
  return h('div', { class: 'cine-fin-bg', 'aria-hidden': 'true' },
    h('span', { class: 'cine-fin-numeral' }, LAST_STOP),
    h('span', { class: 'cine-blob is-a' }),
    h('span', { class: 'cine-blob is-b' }),
    h('span', { class: 'cine-blob is-c' }),
    h('div', { class: 'cine-confetti' }, confetti()));
}

function tile({ value = '', label = '' }, i) {
  const text = t(String(value));
  return h('li', { class: 'cine-tile', style: { '--i': i } },
    h('span', { class: 'cine-tile-value', 'aria-hidden': 'true', dataset: { value: text } }, text),
    h('span', { class: 'g-sr' }, text),
    h('span', { class: 'cine-tile-label' }, String(label)));
}

function actions({ exitHref, onReplay }) {
  const play = h('a', { class: 'cine-btn is-primary', href: exitHref || '?' },
    h('span', {}, 'Play it yourself'), h('span', { class: 'cine-btn-arrow', 'aria-hidden': 'true' }, '→'));
  const again = h('button', { type: 'button', class: 'cine-btn is-ghost', onClick: () => onReplay?.() },
    h('span', { class: 'cine-btn-arrow', 'aria-hidden': 'true' }, '↻'), h('span', {}, 'Watch again'));
  return h('div', { class: 'cine-actions' }, play, again);
}

function buildFinale({ tiles, exitHref, onReplay }) {
  const list = (Array.isArray(tiles) ? tiles : []).slice(0, MAX_TILES);
  return h('section', { class: 'cine-fin', 'aria-labelledby': 'cine-fin-title' },
    backdrop(),
    h('div', { class: 'cine-fin-inner' },
      h('p', { class: 'cine-fin-kicker' }, h('span', { class: 'cine-fin-check', 'aria-hidden': 'true' }, '✓'), KICKER),
      h('h2', { class: 'cine-fin-title', id: 'cine-fin-title', role: 'status', 'aria-live': 'polite' },
        h('span', { class: 'cine-fin-line' }, HEADLINE[0]), ' ',
        h('span', { class: 'cine-fin-line is-accent' }, HEADLINE[1])),
      h('ol', { class: 'cine-tiles' }, list.map(tile)),
      actions({ exitHref, onReplay }),
      h('p', { class: 'cine-credits' }, CREDITS)));
}

function countTiles(root, reduced) {
  root.querySelectorAll('.cine-tile-value').forEach((el, i) => {
    const text = el.dataset.value;
    if (reduced) runCount(el, text, { reduced });
    else window.setTimeout(() => runCount(el, text, { ms: COUNT_MS }), i * TILE_STAGGER_MS);
  });
}

/** Mounts the end card through mount(el); resolves once its entrance has played. */
export async function showFinale({ wait, tiles, exitHref, onReplay, reduced, mount }) {
  const root = mount(buildFinale({ tiles, exitHref, onReplay }));
  if (reduced) root.classList.add('is-reduced');
  root.classList.add('is-in');
  await wait(reduced ? 0 : ENTER_MS);
  root.classList.add('is-tiles');
  countTiles(root, reduced);
  await wait(reduced ? 0 : TILES_MS);
}

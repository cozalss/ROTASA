// Dresses up the game's own chapter card (.g-chapter) for the demo: a giant
// outlined numeral behind the title and a light sweep. The card keeps its
// nodes and timing; this only adds two decorative, aria-hidden elements.
import { h } from '../ui/dom.js';
import { gameLayer } from '../game/toast.js';

const DECORATED = 'is-cinema';

/** '02' from 'Chapter 02' / 'Bölüm 02'; '' for the prologue. */
export function chapterNumeral(text) {
  const digits = /\d+/.exec(String(text ?? ''))?.[0] ?? '';
  return digits ? digits.padStart(2, '0') : '';
}

function decorate(card) {
  if (card.classList.contains(DECORATED)) return;
  card.classList.add(DECORATED);
  const numeral = chapterNumeral(card.querySelector('.g-chapter-num')?.textContent);
  const art = h('div', { class: 'cine-chap-art', 'aria-hidden': 'true' },
    numeral ? h('span', { class: 'cine-chap-numeral' }, numeral) : null,
    h('span', { class: 'cine-chap-sweep' }));
  card.prepend(art);
}

function onMutations(records) {
  records.forEach((record) => record.addedNodes.forEach((node) => {
    if (node.nodeType === 1 && node.classList.contains('g-chapter')) decorate(node);
  }));
}

/** Watches #game-ui for chapter cards. Returns a function that stops watching. */
export function watchChapters() {
  if (typeof MutationObserver !== 'function') return () => {};
  const layer = gameLayer();
  layer.querySelectorAll(':scope > .g-chapter').forEach(decorate);
  const observer = new MutationObserver(onMutations);
  observer.observe(layer, { childList: true });
  return () => observer.disconnect();
}

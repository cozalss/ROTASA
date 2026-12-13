// The demo's own strip at the bottom of the screen: on the left the demo
// label and the chapter progress, in the middle the caption for the current
// step, on the right pause, skip and exit. Text goes through h() and t(), so
// it is translated like the rest of the game.
import { h } from '../ui/dom.js';
import { translate as t } from '../i18n/i18n.js';

const STYLESHEET = 'css/demo.css';
const CHAPTERS = 7;

function addStylesheet() {
  if (document.querySelector(`link[href="${STYLESHEET}"]`)) return;
  document.head.append(h('link', { rel: 'stylesheet', href: STYLESHEET }));
}

function progressText(step) {
  return step > 0 ? `Chapter ${step} of ${CHAPTERS}` : 'Prologue';
}

function controls({ onToggle, onSkip, exitUrl }) {
  const pause = h('button', { type: 'button', class: 'demo-btn', id: 'demo-pause', 'aria-pressed': 'false', 'aria-keyshortcuts': 'Space', onClick: onToggle },
    h('span', { class: 'demo-key', 'aria-hidden': 'true' }, 'Space'), h('span', { class: 'demo-btn-text demo-pause-label' }, 'Pause'));
  const skip = h('button', { type: 'button', class: 'demo-btn', id: 'demo-skip', 'aria-keyshortcuts': 'ArrowRight', onClick: onSkip },
    h('span', { class: 'demo-key', 'aria-hidden': 'true' }, '→'), h('span', { class: 'demo-btn-text' }, 'Skip step'));
  const exit = h('a', { class: 'demo-btn demo-exit', id: 'demo-exit', href: exitUrl }, h('span', { class: 'demo-btn-text' }, 'Exit demo'));
  return { pause, skip, exit };
}

/** mountDemoHud({ onToggle, onSkip, exitUrl }) -> { caption, progress, setPaused, finish } */
export function mountDemoHud(opts) {
  addStylesheet();
  document.body.classList.add('is-demo');
  const label = h('span', { class: 'demo-progress-text' }, progressText(0));
  const pips = Array.from({ length: CHAPTERS }, () => h('span', { class: 'demo-pip' }));
  const { pause, skip, exit } = controls(opts);
  const text = h('p', { class: 'demo-caption-text', role: 'status', 'aria-live': 'polite' });
  const strip = h('aside', { class: 'demo-strip', 'aria-label': 'Demo controls' },
    h('div', { class: 'demo-id' },
      h('p', { class: 'demo-title' }, h('span', { class: 'demo-dot', 'aria-hidden': 'true' }), 'DEMO · expert path, auto-play'),
      label,
      h('span', { class: 'demo-pips', 'aria-hidden': 'true' }, pips)),
    h('div', { class: 'demo-caption' }, text),
    h('div', { class: 'demo-actions' }, pause, skip, exit));
  document.body.append(strip);

  function caption(line) {
    const next = line ? t(line) : '';
    if (!next || text.textContent === next) return;
    text.textContent = next;
    text.classList.remove('is-new');
    void text.offsetWidth;
    text.classList.add('is-new');
  }

  function progress(step) {
    label.textContent = t(progressText(step));
    pips.forEach((p, i) => p.classList.toggle('is-on', i < step));
  }

  function setPaused(on) {
    pause.setAttribute('aria-pressed', String(on));
    pause.querySelector('.demo-pause-label').textContent = t(on ? 'Resume' : 'Pause');
    document.body.classList.toggle('is-demo-paused', on);
  }

  function finish() {
    strip.classList.add('is-done');
    pause.disabled = true;
    skip.disabled = true;
    document.body.dataset.demo = 'done';
  }

  return { caption, progress, setPaused, finish };
}

// Shared tools for the demo step actions: waiting on the game, clicking what
// a player would click, typing into the game's own fields.
import { goToStep } from '../store.js';
import { translate as t } from '../i18n/i18n.js';
import { reducedMotion } from '../game/panel.js';
import { $, clickable, buttonByText, reveal, overlayOpen } from './dom.js';

const TYPE_CHUNK = 3;

export function createKit({ store, clock, timing, autopilot, hasWorld }) {
  const log = [];
  const wait = (pred, ms = timing.waitMs) => clock.waitFor(pred, ms);
  const sleep = (ms) => clock.sleep(ms);
  const state = () => store.get();

  /** Waits until a selector is clickable, shows it and clicks it. False when it never was. */
  async function click(selector, ms = timing.waitMs) {
    const ok = await wait(() => clickable(selector), ms);
    const el = ok ? clickable(selector) : null;
    if (!el) {
      log.push(`not clickable: ${selector}`);
      return false;
    }
    reveal(el);
    el.click();
    await sleep(timing.clickGapMs);
    return true;
  }

  /** Types text into a field the way a keyboard would, firing input events. */
  async function type(selector, text) {
    if (!(await wait(() => clickable(selector)))) {
      log.push(`no field: ${selector}`);
      return false;
    }
    const field = $(selector);
    reveal(field);
    field.focus({ preventScroll: true });
    const step = reducedMotion() ? text.length : TYPE_CHUNK;
    const gap = (1000 * TYPE_CHUNK) / timing.typeCps;
    for (let n = Math.min(step, text.length); ; n = Math.min(n + step, text.length)) {
      field.value = text.slice(0, n);
      field.dispatchEvent(new Event('input', { bubbles: true }));
      if (n >= text.length) break;
      await sleep(gap);
    }
    return true;
  }

  const idle = () => !overlayOpen();

  // Continue buttons a player would press to leave a chapter.
  function continueButton() {
    return clickable('#gd-cta-btn') || clickable('#next-step') || buttonByText('#stage', t('Start the assessment'));
  }

  /** Leaves the current chapter for `to` through its Continue button; the store move is the fallback. */
  async function advance(to) {
    await wait(idle);
    const since = clock.active();
    while (state().step < to) {
      const btn = continueButton();
      if (btn) btn.click();
      else if (clock.active() - since > timing.advanceFallbackMs) store.update((s) => goToStep(s, to));
      await sleep(timing.clickGapMs * 2);
    }
    await wait(() => !document.querySelector('.g-chapter, .gd-recap'));
  }

  return { log, wait, sleep, state, click, type, idle, advance, autopilot, hasWorld, timing, store, t };
}

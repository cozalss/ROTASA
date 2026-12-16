// Shared tools for the demo step actions: waiting on the game, clicking what
// a player would click, typing into the game's own fields.
import { goToStep } from '../store.js';
import { translate as t } from '../i18n/i18n.js';
import { reducedMotion } from '../game/panel.js';
import { $, clickable, buttonByText, reveal, overlayOpen } from './dom.js';

// Clicks the audience should notice (locking a decision, confirming a plan) get a spotlight.
const SPOTLIGHT = /lock|confirm|#first-|#level-/;

/**
 * fx (optional): { point(el, { spotlight }) -> Promise } moves the demo's
 * ghost cursor onto an element before it is clicked or typed into.
 */
export function createKit({ store, clock, timing, autopilot, hasWorld, fx = null }) {
  const log = [];
  // The skip count when the current step started (set by the runner), so a
  // skip ends every remaining pause of that step.
  const scope = { since: 0 };
  const wait = (pred, ms = timing.waitMs) => clock.waitFor(pred, ms);
  const sleep = (ms) => clock.sleep(ms, { since: scope.since });
  const state = () => store.get();

  const firstClickable = (selectors) => selectors.map((s) => clickable(s)).find(Boolean) ?? null;

  // The cursor glides over first, unless the step was skipped. The glide runs
  // on real time, so a pause pressed meanwhile is honoured before the click.
  async function point(el, spotlight = false) {
    if (fx && clock.skipCount() === scope.since) await fx.point(el, { spotlight });
    await clock.waitFor(() => true, Infinity);
  }

  /**
   * Waits until a selector (or the first of several) is clickable, shows it
   * and clicks it. False when none ever was.
   */
  async function click(selector, ms = timing.waitMs) {
    const list = Array.isArray(selector) ? selector : [selector];
    const ok = await wait(() => firstClickable(list), ms);
    const el = ok ? firstClickable(list) : null;
    if (!el) {
      log.push(`not clickable: ${list.join(', ')}`);
      return false;
    }
    reveal(el);
    await point(el, list.some((sel) => SPOTLIGHT.test(sel)));
    // The game may have re-rendered the target during the glide: click the live one.
    const live = el.isConnected ? el : firstClickable(list);
    if (!live) {
      log.push(`gone after pointing: ${list.join(', ')}`);
      return false;
    }
    live.click();
    await sleep(timing.clickGapMs);
    return true;
  }

  /** Types text into a field the way a keyboard would, firing input events. */
  async function type(selector, text) {
    if (!(await wait(() => clickable(selector)))) {
      log.push(`no field: ${selector}`);
      return false;
    }
    const target = $(selector);
    reveal(target);
    await point(target);
    const field = target.isConnected ? target : $(selector);
    if (!field) {
      log.push(`field gone after pointing: ${selector}`);
      return false;
    }
    field.focus({ preventScroll: true });
    // One chunk per clock tick at the typing speed (all at once with reduced motion).
    const step = reducedMotion() ? text.length : Math.max(1, Math.round((timing.typeCps * timing.tickMs) / 1000));
    const gap = timing.tickMs;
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

  /**
   * Leaves the current chapter for `to` through its Continue button. When the
   * step has not changed after advanceFallbackMs, the store makes the move
   * (the same goToStep the director's own go() uses).
   */
  async function advance(to) {
    await wait(idle);
    const since = clock.active();
    while (state().step < to) {
      const late = clock.active() - since > timing.advanceFallbackMs;
      const btn = late ? null : continueButton();
      if (btn) btn.click();
      else if (late) store.update((s) => goToStep(s, to));
      await clock.sleep(timing.clickGapMs * 2);
      if (clock.active() - since > timing.waitMs) { log.push(`advance to ${to} gave up`); return; }
    }
    await wait(() => !document.querySelector('.g-chapter, .gd-recap'));
  }

  return { log, scope, wait, sleep, state, click, type, idle, advance, autopilot, hasWorld, timing, store, t };
}

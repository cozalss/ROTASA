// The autopilot answers the game's modal moments the way a player would:
// it reads dialogue lines out (completing and advancing them), picks the
// expert's choice in dialogue menus, and dismisses the expert verdict, the
// chapter cards and the chapter recaps. It clicks the real buttons, so every
// game handler runs as usual. Holds use the demo clock, so pause stops it.
import { translate as t } from '../i18n/i18n.js';

const CHOICE_GUARD_MS = 500; // dialogue.js ignores picks for 450 ms after the choices appear
const CARD_GRACE_MS = 320;   // chapter and recap cards ignore input for their first ~300 ms

/**
 * point(el) (optional) -> Promise: the demo's ghost cursor glides to a choice
 * before it is picked, so the audience sees the decision being made.
 */
export function createAutopilot({ clock, timing, labels = [], chapter = () => 0, point = null }) {
  const seen = new WeakMap();
  const log = [];
  let rush = false;
  let prefer = null;
  let timer = 0;
  let pointing = false;

  // Picks a choice, after the cursor has reached it (at once when skipping).
  function pick(btn) {
    if (!btn || pointing) return;
    if (!point || rush) { btn.click(); return; }
    pointing = true;
    // The glide runs on real time; a pause pressed meanwhile holds the pick.
    point(btn).catch(() => {})
      .then(() => clock.waitFor(() => true, Infinity))
      .then(() => {
        pointing = false;
        if (btn.isConnected) btn.click();
      });
  }

  const hold = (ms) => (rush ? 0 : ms * (timing.dialoguePace?.[chapter()] ?? 1));

  // Milliseconds an element has been in the same `key` phase.
  function age(el, key) {
    const now = clock.active();
    const rec = seen.get(el);
    if (!rec || rec.key !== key) {
      seen.set(el, { key, at: now });
      return 0;
    }
    return now - rec.at;
  }

  function poke(el) {
    el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
  }

  function card(selector, ms) {
    const el = document.querySelector(`${selector}:not(.is-leaving)`);
    if (!el) return false;
    if (age(el, 'card') >= Math.max(hold(ms), CARD_GRACE_MS)) poke(el);
    return true;
  }

  function verdict() {
    const layer = document.querySelector('.gd-verdict-layer:not(.is-leaving)');
    if (!layer) return false;
    if (age(layer, 'verdict') >= hold(timing.verdictMs)) layer.querySelector('.gd-verdict-actions button')?.click();
    return true;
  }

  function choose(list) {
    const buttons = [...list.querySelectorAll('.g-choice')].filter((b) => b.getAttribute('aria-disabled') !== 'true');
    const text = (b) => b.querySelector('.g-choice-label')?.textContent.trim();
    const wanted = [prefer, ...labels].filter(Boolean);
    for (const label of wanted) {
      const btn = buttons.find((b) => text(b) === t(label));
      if (btn) {
        if (label === prefer) prefer = null;
        return btn;
      }
    }
    log.push(`no expert choice among: ${buttons.map(text).join(' | ')}`);
    return buttons[0] ?? null;
  }

  function dialogue() {
    const layers = document.querySelectorAll('#game-ui .g-dialogue-layer');
    const layer = layers[layers.length - 1];
    if (!layer) return;
    const list = layer.querySelector('.g-dlg-choices');
    if (list && !list.hidden) {
      if (age(layer, 'choices') >= Math.max(hold(timing.choiceMs), CHOICE_GUARD_MS)) pick(choose(list));
      return;
    }
    const typing = Boolean(layer.querySelector('.g-dialogue.is-typing'));
    const line = `${layer.querySelector('.g-dlg-count')?.textContent ?? ''}|${layer.querySelector('[aria-live]')?.textContent ?? ''}`;
    const wait = typing ? timing.lineTypeMaxMs : timing.lineHoldMs;
    if (age(layer, `${line}|${typing}`) >= hold(wait)) layer.querySelector('.g-dlg-next')?.click();
  }

  function step() {
    if (card('.g-chapter', timing.chapterCardMs) || card('.gd-recap', timing.recapCardMs)) return;
    if (verdict()) return;
    dialogue();
  }

  function tick() {
    if (!clock.isPaused()) {
      try { step(); } catch (err) { log.push(String(err?.message ?? err)); }
    }
    timer = window.setTimeout(tick, timing.tickMs);
  }

  return {
    start: () => { if (!timer) tick(); },
    stop: () => { window.clearTimeout(timer); timer = 0; },
    /** Skip mode: no holds until the next step starts. */
    setRush: (on) => { rush = Boolean(on); },
    /** The next dialogue choice to prefer once (an English label). */
    prefer: (label) => { prefer = label; },
    log,
  };
}

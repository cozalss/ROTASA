// Small DOM helpers for the demo: find what a player could click right now.
import { reducedMotion } from '../game/panel.js';

export const $ = (selector) => document.querySelector(selector);

/** On screen: connected, laid out, not inside a hidden or inert part of the page. */
export function isVisible(el) {
  if (!el || !el.isConnected || el.getClientRects().length === 0) return false;
  return !el.closest('[hidden], [inert]');
}

export function isEnabled(el) {
  return Boolean(el) && !el.disabled && el.getAttribute('aria-disabled') !== 'true';
}

/** The element for a selector when a player could click it now, else null. */
export function clickable(selector) {
  const el = typeof selector === 'string' ? $(selector) : selector;
  return isVisible(el) && isEnabled(el) ? el : null;
}

/** The first visible button inside root whose text is exactly `text`. */
export function buttonByText(root, text) {
  const scope = typeof root === 'string' ? $(root) : root;
  if (!scope) return null;
  return [...scope.querySelectorAll('button')].find((b) => b.textContent.trim() === text && clickable(b)) ?? null;
}

/** Scrolls an element to the middle of its scroll area (instantly with reduced motion). */
export function reveal(el) {
  el?.scrollIntoView?.({ block: 'center', behavior: reducedMotion() ? 'auto' : 'smooth' });
}

/** True while the game shows a modal moment the autopilot is handling. */
export function overlayOpen() {
  return Boolean(document.querySelector('#game-ui .g-dialogue-layer, .gd-verdict-layer, .g-chapter, .gd-recap'));
}

export function dialogueChoicesOpen() {
  return [...document.querySelectorAll('#game-ui .g-dlg-choices')].some((ol) => !ol.hidden);
}

export const docOpen = () => isVisible($('#doc-viewer'));

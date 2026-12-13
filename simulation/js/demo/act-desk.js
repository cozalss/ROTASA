// Demo actions for the dossier chapters: rating (Chapter 3), the level
// statement (4), the CTO's objections (5), the plan (6) and Reflect (7).
// Each clicks the screen's own buttons, so the screens show what a player sees.
import { recordCheck } from '../logic/learning.js';
import { $, clickable, reveal } from './dom.js';
import { postAnswers } from './examples.js';

async function openTab(kit, pa) {
  await kit.wait(() => clickable(`#tab-${pa}`));
  const tab = $(`#tab-${pa}`);
  if (tab && tab.getAttribute('aria-selected') !== 'true') await kit.click(`#tab-${pa}`);
}

export async function rate(kit, { target, pa, value }) {
  await openTab(kit, pa);
  await kit.click(`#rate-${target}-${value}`);
}

export async function reason(kit, { target, pa, value, text }) {
  await rate(kit, { target, pa, value });
  await kit.type(`#reason-${target}`, kit.t(text));
  await kit.click(`#lock-${target}`);
  await kit.wait(() => kit.state().assess.revealed[target]);
  reveal($(`#reveal-${target}`));
}

export async function level(kit, { value, text }) {
  await kit.click(`#level-${value}`);
  await kit.type('#level-reason', kit.t(text));
  await kit.click('#level-lock');
  await kit.wait(() => kit.state().conclude.revealed);
}

const report = (kit) => kit.state().report;

// Tolga asks in a dialogue and the autopilot answers; the dossier buttons
// are the fallback when no dialogue comes.
async function answered(kit, pred, target, value) {
  if (await kit.wait(pred, kit.timing.waitMs / 3)) return;
  await kit.click(`#${target}-${value}`);
}

export async function objection(kit, { target, value, text }) {
  if (target === 'automation') {
    await answered(kit, () => report(kit).automation === value, target, value);
    await kit.type('#automation-text', kit.t(text));
  } else {
    await answered(kit, () => report(kit).revealed[target], target, value);
  }
  if (!report(kit).revealed[target]) await kit.click(`#${target}-lock`);
  await kit.wait(() => report(kit).revealed[target]);
}

export const action = (kit, { target }) => kit.click(`#actions-${target}`);
export const first = (kit, { value }) => kit.click(`#first-${value}`);

export async function lockPlan(kit) {
  await kit.click('#improve-lock');
  await kit.wait(() => kit.state().improve.revealed);
  reveal($('.c-score'));
}

export async function postCheck(kit) {
  kit.store.update((s) => recordCheck(s, 'post', postAnswers()));
  if (await kit.wait(() => clickable('#review-check'), 8000)) reveal($('#review-check'));
}

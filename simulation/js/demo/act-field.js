// Demo actions for the chapters played in the office: the opening call
// (Chapter 1), the day on site (Chapter 2) and six months later (Chapter 7).
// With the 3D world the demo clicks people, desks and markers; without it
// (?nothree) it uses the same decisions on the dossier screens.
import { $, docOpen, dialogueChoicesOpen, clickable, isVisible } from './dom.js';
import { isOutagePending } from '../game/chapters/ch02-spots.js';
import { showRecap } from '../game/recap.js';

const lockButton = (key) => `[aria-labelledby="plan-${key}-title"] .plan-lock-row button`;

export async function meet(kit) {
  if (!kit.hasWorld) return kit.sleep(kit.timing.hold.note);
  await kit.click('.world-hotspot[data-id="tolga"]');
  return kit.wait(() => dialogueChoicesOpen() || kit.state().plan.scopeLocked);
}

export async function decide(kit, { target, value }) {
  const locked = () => kit.state().plan[`${target}Locked`];
  if (!kit.hasWorld) {
    await kit.click(`#plan-${target}-${value}`);
    await kit.click(lockButton(target));
  }
  return kit.wait(() => locked() && !document.querySelector('.gd-verdict-layer'));
}

export async function book(kit, { value }) {
  if (kit.hasWorld) {
    await kit.wait(() => clickable('#gd-book-confirm') || document.querySelector('.gd-board'));
    for (const id of value) await kit.click(`#gd-book-${id}`);
    await kit.click('#gd-book-confirm');
  } else {
    for (const id of value) await kit.click(`#plan-interviews-${id}`);
    await kit.click(lockButton('interviews'));
  }
  return kit.wait(() => kit.state().plan.interviewsLocked);
}

// ---------- Chapter 2 ----------

// The evidence list is visible between scenes (folded on phones, where the
// demo clicks the desk in the office instead of the list row).
const listReady = () => isVisible($('.gd-list')) && !document.querySelector('#game-ui .g-dialogue-layer, .gd-verdict-layer');

async function readDocument(kit) {
  if (!(await kit.wait(docOpen, 8000))) return;
  await kit.sleep(kit.timing.docReadMs);
  await kit.click('#doc-close');
}

export async function collect(kit, { target, read }) {
  const has = () => kit.state().collect.collected.includes(target);
  if (!kit.hasWorld) {
    await kit.click(`#request-${target}`);
    if (read) {
      await kit.click(`#open-${target}`);
      await readDocument(kit);
    }
    return kit.wait(has);
  }
  await kit.wait(listReady);
  if (read) kit.autopilot.prefer('Read it now');
  await kit.click([`#gd-ev-${target}`, `.world-hotspot[data-id="ev-${target}"]`]);
  await kit.wait(has);
  if (read) await readDocument(kit);
  return kit.wait(() => listReady() || isOutagePending(kit.state()));
}

export async function outage(kit, { value }) {
  if (!kit.hasWorld) await kit.click(`#outage-${value}`);
  await kit.wait(() => kit.state().collect.outage === value);
  if (kit.hasWorld) await kit.wait(listReady);
}

// ---------- Chapter 7 ----------

export async function story(kit, { index }) {
  if (!kit.hasWorld) return;
  if (await kit.click(`.world-hotspot[data-id="after-${index}"]`, 10000)) await kit.sleep(kit.timing.storyMs);
}

// The Debrief button lives on the office bar. Without the 3D world the
// dossier stays open over it, so the demo opens the same route recap directly.
export async function debrief(kit) {
  if (kit.hasWorld) await kit.click('.af-debrief');
  else showRecap(kit.state());
  if (await kit.wait(() => document.querySelector('.rc-scrim'), 8000)) await kit.sleep(kit.timing.routeMs);
  await kit.click('.rc-btn-primary');
  return kit.wait(() => clickable('.screen-reflect'));
}

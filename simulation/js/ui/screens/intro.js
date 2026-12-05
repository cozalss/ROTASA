// Step 0 · Briefing. An editorial landing: the 18-campus network and the
// overflowing seat gauge of release 3.4 as the hero, then the case brief, the
// seven steps and a one-minute TMMi primer.
import { h, conceptBox, designerNote, button, chip } from '../dom.js';
import { STEP_TITLES } from '../components.js';
import { mountCampusScene } from '../../fx/scene3d.js';
import { PROCESS_AREAS, RATINGS, ALL_GOALS } from '../../data/tmmi.js';
import { BUDGET } from '../../data/decisions.js';
import { UNITS } from '../../data/learning.js';

// The 3D scene survives re-renders of this screen: the same host node is moved
// into each new tree. It is disposed when the host leaves the document.
let scene = null; // { host, cleanup }

function sceneHost() {
  if (scene) return scene.host;
  const host = h('div', { class: 'intro-scene', 'aria-hidden': 'true' });
  const entry = { host, cleanup: null };
  scene = entry;
  requestAnimationFrame(() => {
    if (scene !== entry) return;
    if (!host.isConnected) { scene = null; return; }
    entry.cleanup = mountCampusScene(host, { onDispose: () => { if (scene === entry) scene = null; } });
  });
  return host;
}

const COMPANY = [
  ['18', 'universities on Kampüsya'],
  ['~240,000', 'students using the app'],
  ['3', 'development teams'],
  ['3', 'services: registration, meals, card balance'],
];

const INCIDENT = [
  ['31 h', 'in production before the fix'],
  ['1,900', 'students in sections that were already full'],
  ['1', 'unit test added after the fix'],
  ['0', 'written post-incident reviews'],
];

const TIMELINE = [
  ['End of Sprint 36', 'Kampüsya 3.4 is released, just before fall registration week.'],
  ['Registration week', 'When two students took the last seat of a section at the same moment, both were registered. 1,900 students ended up in sections that were already full. The last-seat case was known at design time and never became a test condition.'],
  ['Patch 3.4.1', 'After 31 hours in production the fix ships: a developer adds a lock and one unit test, with no record in the test tool. The issue is discussed in a Slack channel and closed. Nobody writes a post-incident review.'],
];

const STEP_LINES = [
  'Set the scope, agree what kind of assessment this is, and book two interviews.',
  'Request documents and hold interviews in a limited time on site.',
  `Rate each of the ${ALL_GOALS.length} Level 2 goals N, P, L or F, and justify two ratings in writing.`,
  'Decide what you can honestly say about Kampüsya’s maturity level.',
  'Present your findings to the CTO and answer his objections.',
  `Choose improvement actions within ${BUDGET.hours} person-hours and TRY ${BUDGET.money.toLocaleString('en-US')}.`,
  'See Kampüsya six months later, and compare your path with the expert’s.',
];

const LEVELS = ['Initial', 'Managed', 'Defined', 'Measured', 'Optimization'];

export function render(state, ctx) {
  return h('div', { class: 'intro' },
    hero(state, ctx),
    h('div', { class: 'intro-body' },
      h('div', { class: 'step-main intro-main' },
        companySection(),
        incidentSection(),
        assignmentSection(),
        stepsSection()),
      h('div', { class: 'step-rail intro-aside' },
        tmmiPrimer(),
        requirementsNote()),
      launch(state, ctx)));
}

function actions(state, ctx, { onDark = false } = {}) {
  const started = state.maxStep > 0;
  const row = h('div', { class: `btn-row intro-actions${onDark ? ' on-dark' : ''}` },
    started
      ? button(`Continue where you left off · Step ${state.maxStep}: ${STEP_TITLES[state.maxStep]}`, () => ctx.go(state.maxStep))
      : null,
    button(started ? 'Go to Step 1: Plan' : 'Start the assessment', () => ctx.go(1), { variant: started ? 'secondary' : 'primary' }),
    started ? resetControl(ctx) : null);
  return row;
}

// "Start over" erases progress, so it asks once. The confirmation lives in the
// DOM on purpose: if anything re-renders, it falls back to the safe state.
function resetControl(ctx) {
  const slot = h('span', { class: 'intro-reset' });
  const ask = () => {
    const yes = button('Yes, erase and start over', () => ctx.reset(), { variant: 'secondary' });
    slot.replaceChildren(
      h('span', { class: 'intro-reset-q', role: 'status' }, 'Erase all your decisions?'),
      yes,
      button('Cancel', () => { slot.replaceChildren(trigger()); slot.querySelector('button')?.focus(); }, { variant: 'secondary' }));
    yes.focus();
  };
  const trigger = () => button('Start over', ask, { variant: 'secondary' });
  slot.append(trigger());
  return slot;
}

function hero(state, ctx) {
  return h('section', { class: 'intro-hero', 'aria-labelledby': 'intro-title' },
    sceneHost(),
    h('div', { class: 'intro-hero-copy' },
      h('p', { class: 'eyebrow intro-kicker' }, 'Briefing · Sprint 38 · Kampüsya 3.5 in test'),
      h('h1', { id: 'intro-title', class: 'intro-title' }, 'Kampüsya Assessment ', h('span', { class: 'intro-title-accent' }, 'Desk')),
      h('p', { class: 'intro-role' },
        'Tolga Erdem, the CTO, wants TMMi Level 2 within 12 months. He has called you in as the external assessor. Your job: find out where testing really stands, then plan what to fix first.'),
      seatGauge(),
      actions(state, ctx, { onDark: true })));
}

// The seat gauge: a 400-seat section fills, then overflows to 640 enrolled.
// The bar's full width is 640 students, so the quota line sits at 400 / 640.
function seatGauge() {
  return h('div', { class: 'intro-window intro-seats', role: 'img', 'aria-label': 'A course section with 400 seats shows 400 / 400, then overflows to 640 enrolled. Release 3.4 let two students take the last seat at the same moment.' },
    h('div', { class: 'intro-window-bar' },
      h('span', { class: 'seg seg-ok' }),
      h('span', { class: 'seg-gap' }),
      h('span', { class: 'seg seg-broken' })),
    h('div', { class: 'intro-window-labels' },
      h('span', { class: 'is-full tabular' }, '400 / 400'),
      h('span', { class: 'is-broken tabular' }, '640 enrolled')),
    h('p', { class: 'intro-window-caption' }, 'Release 3.4 · the last seat was never tested twice.'));
}

function stats(items, tone) {
  return h('dl', { class: `intro-stats tone-${tone}` },
    items.map(([value, label]) => h('div', { class: 'intro-stat' },
      h('dt', {}, label),
      h('dd', { class: 'tabular' }, value))));
}

function companySection() {
  return h('section', { class: 'intro-section', 'aria-labelledby': 'intro-company' },
    h('p', { class: 'eyebrow' }, 'The company'),
    h('h2', { id: 'intro-company', class: 'section-title' }, 'Kampüsya Teknoloji A.Ş.'),
    h('p', { class: 'intro-prose' },
      'Kampüsya runs course registration and cafeteria booking for 240,000 students at 18 universities. Its mobile and web app handles course registration, cafeteria meal booking with QR meal tickets, and the campus-card balance. The registration engine fills each section up to its quota and manages the waitlist.'),
    stats(COMPANY, 'neutral'));
}

function incidentSection() {
  return h('section', { class: 'intro-section', 'aria-labelledby': 'intro-incident' },
    h('p', { class: 'eyebrow' }, 'The incident'),
    h('h2', { id: 'intro-incident', class: 'section-title' }, 'What went wrong in 3.4'),
    stats(INCIDENT, 'alert'),
    h('ol', { class: 'intro-timeline' },
      TIMELINE.map(([when, what]) => h('li', {},
        h('span', { class: 'intro-when mono' }, when),
        h('p', {}, what)))));
}

function assignmentSection() {
  return h('section', { class: 'intro-section intro-assignment', 'aria-labelledby': 'intro-job' },
    h('div', { class: 'intro-goal' },
      h('p', { class: 'eyebrow' }, 'The CTO’s goal · Tolga Erdem'),
      h('p', { class: 'intro-goal-quote' }, '“TMMi Level 2 within 12 months.”'),
      h('p', { class: 'muted' },
        'After the incident the general manager asked him to “make the test process safe”. The universities renew their contracts every year, and some tenders now ask for a recognised test-process level.')),
    h('div', { class: 'intro-job' },
      h('p', { class: 'eyebrow' }, 'Your assignment'),
      h('h2', { id: 'intro-job', class: 'section-title' }, 'Assess, then plan'),
      h('ul', { class: 'intro-job-list' },
        h('li', {}, h('strong', {}, 'Informal assessment: '), 'rate Kampüsya’s test process against TMMi Level 2.'),
        h('li', {}, h('strong', {}, 'Improvement plan: '), 'prioritized actions the CTO can fund and staff.'),
        h('li', {}, 'The test process for Kampüsya 3.5 (Sprints 37–42) is running while you assess. 3.4 is your history.'))));
}

function stepsSection() {
  return h('section', { class: 'intro-section', 'aria-labelledby': 'intro-how' },
    h('p', { class: 'eyebrow' }, 'How it works'),
    h('h2', { id: 'intro-how', class: 'section-title' }, 'Seven steps, one route'),
    h('p', { class: 'intro-prose' },
      'Your decisions carry forward. Whom you book in Step 1 decides whom you can interview in Step 2. What you collect in Step 2 decides what you can see when you rate in Step 3.'),
    h('ol', { class: 'intro-steps' },
      STEP_LINES.map((line, i) => h('li', { class: 'intro-step' },
        h('span', { class: 'intro-step-num', 'aria-hidden': 'true' }, String(i + 1)),
        h('span', {},
          h('span', { class: 'intro-step-name' }, STEP_TITLES[i + 1]),
          h('span', { class: 'intro-step-line' }, line))))),
    h('p', { class: 'intro-legend' },
      chip('Your path', 'player'), chip('Expert’s path', 'expert'),
      h('span', { class: 'muted' }, 'Step 7 sets the two side by side and explains every difference.')));
}

function tmmiPrimer() {
  const scale = RATINGS.filter((r) => r.id !== '?');
  return conceptBox('TMMi in one minute',
    h('p', {}, 'TMMi is a staged model with five maturity levels. Every organization is at least at Level 1.'),
    h('ol', { class: 'intro-ladder', 'aria-label': 'TMMi maturity levels' },
      LEVELS.map((name, i) => h('li', { class: i === 1 ? 'is-target' : null },
        h('span', { class: 'intro-ladder-num' }, String(i + 1)),
        h('span', { class: 'intro-ladder-name' }, name)))),
    h('p', {}, h('strong', {}, 'Level 2 Managed '), `has ${PROCESS_AREAS.length} process areas:`),
    h('ul', { class: 'intro-pa-list' },
      PROCESS_AREAS.map((pa) => h('li', {},
        h('span', { class: 'mono' }, pa.id),
        h('span', {}, pa.name),
        pa.id === 'IH' ? chip('New in v2.0', 'expert') : null))),
    h('p', {}, 'Practices are scored by percentage achieved (TAMAR p.14: percentages apply to practices only). Goals, process areas and levels use the same letters N, P, L, F.'),
    h('dl', { class: 'intro-scale' },
      scale.map((r) => h('div', {},
        h('dt', {}, h('b', {}, r.id), ` ${r.label}`),
        h('dd', { class: 'mono' }, r.range)))),
    h('p', {}, h('strong', {}, 'Weakest link. '), 'A process area is only as strong as its weakest goal.'),
    h('p', {}, h('strong', {}, 'All or nothing. '), 'A level is achieved only when all its process areas are rated L or F.'));
}

function requirementsNote() {
  const note = designerNote('Design · What this material teaches',
    'A branching simulation that teaches TMMi Level 2 by having the player assess a company. It covers these units:');
  note.append(h('ul', { class: 'intro-req' },
    UNITS.map((u) => h('li', {}, h('b', {}, `${u.id} · ${u.title}. `), u.objective)),
    h('li', {}, 'Learning is measured: the same twelve questions before and after play, two per process area.')));
  return note;
}

function launch(state, ctx) {
  return h('section', { class: 'intro-launch', 'aria-labelledby': 'intro-launch-title' },
    h('div', {},
      h('p', { class: 'eyebrow' }, 'Step 1 · Plan'),
      h('h2', { id: 'intro-launch-title', class: 'section-title' }, 'The CTO is on the line'),
      h('p', { class: 'muted' }, 'Your first job is the assessment plan: what you will look at, what kind of result you will deliver, and whom you will talk to.')),
    actions(state, ctx));
}

// Prologue · Registration week. The street in the late evening, the camera glides into the
// office, a short briefing, then Start. The full case brief is the intro
// screen in the dossier ("Case file").
import { talk } from '../talk.js';
import { showHowToPlay } from '../shell.js';
import { hasOpenPanel } from '../panel.js';

const STREET_HOLD_MS = 1100;
const PANEL_POLL_MS = 200;

const BRIEFING = [
  'Kampüsya runs course registration and cafeteria booking for 240,000 students at 18 universities.',
  'In registration week, release 3.4 let 1,900 students into sections that were already full. It ran 31 hours in production before the fix.',
  'Tolga Erdem, the CTO, wants TMMi Level 2 within 12 months. He has called you in as the external assessor.',
  'Your job: find out where testing really stands, then plan what to fix first.',
];

const CHOICES = [
  { id: 'start', label: 'Start the assessment', meta: 'Chapter 1' },
  { id: 'case', label: 'Read the case file first', meta: 'Dossier' },
  { id: 'how', label: 'How do I play?', meta: 'Guide' },
];

let token = 0;

export const meta = Object.freeze({
  step: 0,
  title: 'Registration week',
  subtitle: 'Kampüsya’s release 3.4 let students into sections that were already full. You are the external assessor.',
  objective: () => ({ text: 'Listen to the briefing, then press Start the assessment. The case file is in the dossier.', done: 0, total: 0 }),
});

const wait = (ms) => new Promise((r) => window.setTimeout(r, ms));

function showStart(ctx) {
  ctx.cta({
    label: 'Start the assessment',
    hint: 'Want the full story first? Open the dossier (top right).',
    onClick: () => ctx.go(1),
  });
}

async function briefing(ctx, alive) {
  const pick = await talk({ speaker: 'narrator', name: 'Briefing', role: 'Sprint 38 · Kampüsya Teknoloji', lines: BRIEFING, choices: CHOICES });
  if (!alive()) return;
  // Stays available when the first check is closed without an answer.
  showStart(ctx);
  if (pick === 'start') { ctx.go(1); return; }
  if (pick === 'case') ctx.dossier.open();
  if (pick === 'how') showHowToPlay();
}

// The player can open the dossier and start early, so the first check may be
// open by now. A dialogue must not open under it and take the keyboard.
async function panelsClosed(alive) {
  while (alive() && hasOpenPanel()) await wait(PANEL_POLL_MS);
}

async function run(ctx, alive) {
  if (ctx.world.isAvailable()) {
    await wait(STREET_HOLD_MS);
    if (!alive()) return;
    await ctx.world.setView('overview');
  }
  await panelsClosed(alive);
  if (!alive()) return;
  await ctx.mentor(0);
  await panelsClosed(alive);
  if (!alive()) return;
  if (!ctx.world.isAvailable()) return;
  await briefing(ctx, alive);
}

export function enter(ctx) {
  const my = ++token;
  const alive = () => my === token;
  ctx.world.setHotspots([]);
  ctx.world.setMood('evening');
  ctx.world.setMode('explore');
  ctx.world.setView('street', { instant: true });
  ctx.pointTo(null);
  run(ctx, alive);
}

export function update() {}

export function exit(ctx) {
  token += 1;
  ctx.cta(null);
}

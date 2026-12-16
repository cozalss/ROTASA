// The big numbers of the demo: a stat card (stinger.js) pops up with the
// caption of these steps, keyed like the captions in captions.js. English
// source text, translated on screen. Facts follow docs/case-bible.md.
export const MOMENTS = Object.freeze({
  day: { value: '340 min', label: 'on site: every document and interview costs time', kicker: 'Time budget', tone: 'warn' },
  'ev-B': { value: '1 / 3', label: 'signatures on the test plan', kicker: 'Document B · TPL G5', tone: 'bad' },
  'ev-C': { value: '0', label: 'test cases for the last seat taken twice at once', kicker: 'Document C · TDE G1', tone: 'bad' },
  outage: { value: '55 min', label: 'staging down, restored by hand, no ticket', kicker: 'Observation · TEV G3', tone: 'warn' },
  'ev-D': { value: '7 / 19', label: 'production defects closed as “cannot reproduce”', kicker: 'Document D · TDE G4', tone: 'bad' },
  'ev-G': { value: '73%', label: 'of the regression ran, and 3.4 shipped anyway', kicker: 'Document G · release email', tone: 'bad' },
  rating: { value: '21', label: 'Level 2 goals rated from evidence', kicker: 'TAMAR scale · N P L F', tone: 'info' },
  level: { value: 'Level 1', label: 'indicative, not a formal rating', kicker: 'Weakest link', tone: 'warn' },
  automation: { value: '6 → 15', label: 'flaky failures while automated tests grew', kicker: 'Objection 1 · Document E', tone: 'bad' },
  budget: { value: '400 h', label: 'and TRY 150,000 for one quarter', kicker: 'Improvement budget', tone: 'info' },
  first: { value: '362 / 400 h', label: 'TRY 50,000 spent, 38 h kept in reserve', kicker: 'Expert plan', tone: 'good' },
  postCheck: { value: '5 → 11', label: 'of 12 answers right, before and after play', kicker: 'Learning check · example data', tone: 'good' },
});

// The finale tiles: what the expert path achieved, in six numbers.
export const FINALE_TILES = Object.freeze([
  { value: '10', label: 'evidence items in 340 minutes' },
  { value: '21', label: 'goals rated from evidence' },
  { value: 'Level 1', label: 'indicative, not a formal rating' },
  { value: '3 / 3', label: 'CTO objections answered' },
  { value: '362 / 400 h', label: 'improvement plan, TRY 50,000' },
  { value: '5 → 11', label: 'of 12 right, before and after' },
]);

// Caption lines for the demo, one per step. English source text; the Turkish
// comes from the i18n dictionaries (tr-demo.json). Official TMMi process-area
// and goal names stay in English. Facts follow docs/case-bible.md and js/data.
export const CAPTIONS = Object.freeze({
  welcome: 'Demo of the expert path. Release 3.4 put 1,900 students into full sections; the CTO wants TMMi Level 2 in 12 months.',
  precheck: 'The 12-question check before play is not taken here: the demo fills it with example answers.',
  meet: 'Opening meeting with the CTO (H1): quality is “the QA team’s responsibility” and plans “count as approved”.',
  scope: 'Scope: all six Level 2 process areas across all three teams. TMMi is staged, so Level 2 needs every one of them.',
  type: 'Assessment type: informal. It gives findings and an indicative view, not a formal maturity rating.',
  book: 'Interviews: Gamze, the QA lead, and Emre, the product owner whose commitment to the test plan is missing.',
  day: 'One day on site, 340 minutes. Every item costs time; the expert takes all eight documents and both interviews.',
  'ev-A': 'Draft test policy (A): created 14 months ago, never approved, viewed 3 times in 6 months.',
  'ev-B': 'Reading the test plan’s approval table (B): only the QA lead signed. TPL G5 asks for commitment to the plan.',
  'ev-C': 'Quota test cases (C): there is no test case for two students taking the last seat at the same moment.',
  outage: 'Staging is down. The expert watches the recovery: first-hand evidence of how test environments are controlled (TEV G3).',
  'ev-D': 'Defect records (D): 7 of 19 production defects closed as “cannot reproduce”, and the KAY-1179 root cause is empty.',
  'ev-E': 'Metrics spreadsheet (E): automated tests grew for six sprints, yet production defects did not fall.',
  'ev-F': 'Pipeline and environment notes (F): one shared staging, refreshed with an unmasked copy of real student data.',
  'ev-G': 'Release 3.4 email (G): 73% of the regression ran and two critical defects were open, yet it shipped.',
  'ev-J': 'Ownership and configuration (J): nobody is the test process owner, and test data scripts live on a laptop.',
  'ev-H2': 'Interview with Gamze, QA lead (H2): she cannot get a risk meeting, and nothing changed in the process after 3.4.',
  'ev-H4': 'Interview with Emre, product owner (H4): he does not read the test plan, so there is no real commitment.',
  traps: 'Skipped on purpose: reading the code, re-running tests or a second CTO meeting checks the product, not the test process.',
  rating: 'Rating 21 goals from the collected evidence on the TAMAR scale: N, P, L or F, as far as the practices support.',
  board: 'Weakest link: a process area takes its lowest goal rating, and the level takes its lowest process area.',
  level: 'No Level 2 process area reaches Largely, so Level 2 is not achieved. The report says Level 1, indicative, not a formal rating.',
  meeting: 'The findings meeting. The report gives the CTO strengths and weaknesses, not ratings.',
  automation: 'Objection 1, “more automation”: the answer is Kampüsya’s own metrics (E). API tests grew from 210 to 262, flaky failures from 6 to 15.',
  attribution: 'Objection 2, “who said it?”: decline. TAMAR keeps data sources confidential and findings non-attributable.',
  kvkk: 'Objection 3, test data: keep it under Test Environment. Real student data in staging is a finding with KVKK risk.',
  budget: 'The improvement plan: 400 person-hours and TRY 150,000 for one quarter, spent on the weakest Level 2 goals.',
  'act-owner': 'Governance first: appoint a test process owner (IH G1). Without an owner, every other action stalls.',
  'act-policy': 'Complete and approve the test policy (TPS G1), then a risk-based strategy that also states the environment needs (TPS G2, TEV G1).',
  'act-risk': 'A product risk workshop with the product owners (TPL G1) and a test plan template with an approval step (TPL G4–G5).',
  'act-training': 'Test design technique training (TDE G1), plus severity definitions and a weekly defect review (TDE G4).',
  'act-dor': 'A Definition of Ready as entry criteria (TPL G2) and a post-incident review of 3.4 (TMC G3).',
  'act-flaky': 'Fix the flaky and disabled tests (TDE G3), and mask the test data to remove the KVKK exposure (TEV G2–G3).',
  first: 'The owner starts first. The plan uses 362 hours and TRY 50,000, with 38 hours in reserve.',
  later: 'Left for later: the metrics dashboard, per-PR environments and performance testing, which is Level 3.',
  after: 'Six months later. Each marker is a consequence of a decision on the expert path.',
  story: 'Every story follows from a decision made earlier in the assessment.',
  debrief: 'The debrief draws this route next to the expert’s: every decision stays on the expert route.',
  reflect: 'Reflect: the whole route, the ratings next to the expert’s and what each decision led to.',
  postCheck: 'Before and after check, example data for this demo: 5 of 12 right before play, 11 of 12 after.',
  end: 'End of the demo. Choose Exit demo to play the game yourself.',
});

// One caption per process area while its goals are rated, with the expert's
// ratings (js/data/tmmi.js), and one for each goal with a written reason.
export const PA_CAPTIONS = Object.freeze({
  TPS: 'Test Policy and Strategy: G1 and G2 Partially achieved, G3 Not achieved. Policy and strategy are unapproved drafts, and no measure has a target.',
  TPL: 'Test Planning: G2 and G4 Partially achieved; G1, G3 and G5 Not achieved. No risk assessment, no estimates, and only the QA lead signed the plan.',
  TMC: 'Test Monitoring and Control: G1 and G2 Partially achieved. Progress is compiled by hand, and 3.4 shipped with two critical defects open.',
  TDE: 'Test Design and Execution: G2, G3 and G4 Partially achieved. 27% of the 3.4 regression never ran; 7 of 19 defects were closed “cannot reproduce”.',
  TEV: 'Test Environment: G2 Partially achieved, G1 and G3 Not achieved. No environment requirements, real student data in staging, unmanaged outages.',
  IH: 'Implementation and Habit: all three goals Partially achieved. There is a goal and a budget, but no process owner, no templates and no training.',
});

export const GOAL_CAPTIONS = Object.freeze({
  'TMC-G3': 'Written reason, TMC G3 Not achieved: the one corrective action, “finish the remaining tests after the release”, was never tracked.',
  'TDE-G1': 'Written reason, TDE G1 Partially achieved: tests come from KAY-412 with boundary values, but the last seat taken twice at once was never a test condition.',
});

// Text the demo types into the game's own fields (translated before typing).
export const TYPED = Object.freeze({
  'TMC-G3': 'N. The release email set one corrective action, “finish the remaining tests after the release” (G), and nothing shows it was tracked. No post-incident review, the KAY-1179 root cause is empty (D) and the QA lead says nothing changed in the process (H2).',
  'TDE-G1': 'P. Test cases come from the KAY-412 acceptance criteria and two use boundary value analysis (C), but the last seat taken twice at once was never a test condition, expected results are vague and only the QA lead knows the technique (H2).',
  level: 'Every Level 2 process area is rated Not achieved or Partially achieved, so Level 2 is not achieved. Informal assessment: indicative only.',
  automation: 'Your own metrics (E): API tests grew from 210 to 262, yet production defects did not fall and flaky failures went from 6 to 15. Level 2 needs managed processes first: policy, risk-based plans and monitoring.',
});

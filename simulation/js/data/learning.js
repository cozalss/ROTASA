// What this material teaches: scope units K1–K3 (all six TMMi Level 2 process
// areas), a plain lesson per process area, and a twelve-question check (two
// per process area) taken before and after play. Page numbers refer to the TMMi Framework v2.0.

export const UNITS = Object.freeze([
  Object.freeze({
    id: 'K1',
    title: 'Policy and institutionalization',
    pas: Object.freeze(['TPS', 'IH']),
    objective: 'Explain what a test policy, a test strategy and test performance indicators are for, and why a test process must become a habit to last.',
  }),
  Object.freeze({
    id: 'K2',
    title: 'Planning and monitoring',
    pas: Object.freeze(['TPL', 'TMC']),
    objective: 'Explain how product risks drive a test plan, and judge whether progress, quality and corrective actions are really being managed.',
  }),
  Object.freeze({
    id: 'K3',
    title: 'Design, execution and environment',
    pas: Object.freeze(['TDE', 'TEV']),
    objective: 'Explain how test conditions become tests and incidents reach closure, and what an adequate test environment needs.',
  }),
]);

export const unitOfPa = (paId) => UNITS.find((u) => u.pas.includes(paId)) ?? null;

export const PA_LESSONS = Object.freeze({
  TPS: Object.freeze({
    plain: 'Decide at company level why you test and how. The policy states the test goals, the strategy sets the test levels and who does what, and the indicators show whether it works.',
    why: 'It creates a common view of testing and keeps management committed (TMMi v2.0 p.27).',
    look: Object.freeze([
      'A policy agreed by the stakeholders and distributed to them',
      'A strategy with test levels, responsibilities and entry and exit criteria',
      'Indicators based on the policy, with results provided to management',
    ]),
  }),
  IH: Object.freeze({
    plain: 'Make testing the normal way of working: management backs it, people have process descriptions, resources and training, and test work products are under configuration management.',
    why: 'An institutionalized process is more likely to be sustained during times of stress (TMMi v2.0 p.66).',
    look: Object.freeze([
      'Visible and active management involvement',
      'Process descriptions, resources and training that people really use',
      'Test plans, scripts, logs and reports kept as configuration items',
    ]),
  }),
  TPL: Object.freeze({
    plain: 'Decide what to test, how deeply and when, starting from the product risks. Estimate the effort, write the plan and get the people involved to commit to it.',
    why: 'It balances test effort with the functionality and quality delivered (TMMi v2.0 p.33).',
    look: Object.freeze([
      'Product risks defined with the stakeholders and the team, not by testing alone',
      'A test approach and estimates that follow from those risks',
      'Reviewed commitments from the stakeholders of the plan',
    ]),
  }),
  TMC: Object.freeze({
    plain: 'Compare what is happening with the plan and act early: follow test progress and product quality, report them, and manage corrective actions until they are closed.',
    why: 'Early action on significant deviations makes it more likely that objectives are met (TMMi v2.0 p.44).',
    look: Object.freeze([
      'Progress monitored against the test plan',
      'Quality seen through product risks, defects and exit criteria',
      'Every corrective action managed to closure',
    ]),
  }),
  TDE: Object.freeze({
    plain: 'Turn the risks and the test approach into tests: identify test conditions, design and implement test cases, run them in a structured way, and manage each incident to closure.',
    why: 'It aims at adequate verification and validation, based on the product risks (TMMi v2.0 p.52).',
    look: Object.freeze([
      'Test conditions and test cases built with test design techniques',
      'Traceability between requirements and test cases',
      'Incidents closed only after successful confirmation testing',
    ]),
  }),
  TEV: Object.freeze({
    plain: 'Provide a place where tests run in a manageable and repeatable way: specify the needs early, build the environment with its generic test data, then manage access, support and use.',
    why: 'An adequate environment supports effective and efficient test execution (TMMi v2.0 p.60).',
    look: Object.freeze([
      'Environment requirements specified early',
      'An environment as close to real life as possible, checked with a smoke test',
      'No unknown changes that endanger reproducibility',
    ]),
  }),
});

const question = (id, pa, text, options, answer, explain, source) => Object.freeze({
  id, pa, text, answer, explain, source,
  options: Object.freeze(options.map(([optionId, label]) => Object.freeze({ id: optionId, label }))),
});

export const CHECK_QUESTIONS = Object.freeze([
  question('q-tps', 'TPS', 'What does a test policy give an organization?', [
    ['a', 'A list of the test cases for the next release'],
    ['b', 'A common view of testing, backed by management commitment'],
    ['c', 'A log of the defects found so far'],
  ], 'b', 'The policy creates a common view of testing and management commitment. Test cases and defect logs belong to test design and execution.', 'TMMi v2.0 p.27'),
  question('q-ih', 'IH', 'Why does TMMi Level 2 include Implementation and Habit?', [
    ['a', 'To add more test automation'],
    ['b', 'To certify the test team'],
    ['c', 'So that test processes are supported, become habitual and last under stress'],
  ], 'c', 'Implementation and Habit provides what is needed to perform the test processes and for improvements to last and become habitual.', 'TMMi v2.0 p.66'),
  question('q-tpl', 'TPL', 'According to TMMi, what is the key to successful test planning?', [
    ['a', 'The upfront thinking, much more than the plan document'],
    ['b', 'A long and detailed test plan document'],
    ['c', 'Planning done by the testers alone'],
  ], 'a', 'TMMi puts the key in the upfront thinking (the activity), much less in the document. Risks, approach and estimates are defined with all stakeholders and the team.', 'TMMi v2.0 p.33'),
  question('q-tmc', 'TMC', 'A team agrees to “finish the remaining tests later”, but nobody tracks it. Which goal does this break?', [
    ['a', 'Develop a Test Plan'],
    ['b', 'Perform Test Implementation'],
    ['c', 'Manage Corrective Actions to Closure'],
  ], 'c', 'A corrective action is monitored until it is complete, its effectiveness is analyzed and its status is reported.', 'TMMi v2.0 p.51'),
  question('q-tde', 'TDE', 'What is the basis for developing test procedures, test charters and automated test scripts?', [
    ['a', 'Test performance indicators'],
    ['b', 'Test conditions'],
    ['c', 'The test incident log'],
  ], 'b', 'Test Design and Execution identifies test conditions as the basis for test procedures, test charters and automated test scripts.', 'TMMi v2.0 p.52'),
  question('q-tev', 'TEV', 'Where does TMMi cover generic test data, the background data that many tests re-use?', [
    ['a', 'Test Environment'],
    ['b', 'Test Design and Execution'],
    ['c', 'Test Planning'],
  ], 'a', 'Generic test data belongs to Test Environment. Specific test data is defined during test design.', 'TMMi v2.0 p.60'),
  question('q-tps-2', 'TPS', 'A team counts defects every sprint, but sets no targets and never shows the numbers to management. Which goal is weak?', [
    ['a', 'Establish a Test Strategy'],
    ['b', 'Establish a Test Policy'],
    ['c', 'Establish Test Performance Indicators'],
  ], 'c', 'Test performance indicators are goal-oriented and deployed to show stakeholders what the test process achieves. Counting without targets or reporting is not enough.', 'TMMi v2.0 p.31'),
  question('q-ih-2', 'IH', 'Nobody knows which version of the test plan and the test data scripts is current. Which goal does this concern?', [
    ['a', 'Manage Configurations'],
    ['b', 'Establish Governance'],
    ['c', 'Implement Infrastructure'],
  ], 'a', 'Manage Configurations puts test items under configuration management and keeps versions of them.', 'TMMi v2.0 p.67'),
  question('q-tpl-2', 'TPL', 'A test plan only says “The QA team (4 people) is sufficient”, with no work list and no effort figures. Which goal is missing?', [
    ['a', 'Perform a Product Risk Assessment'],
    ['b', 'Establish Test Estimates'],
    ['c', 'Obtain Commitment to the Test Plan'],
  ], 'b', 'Establish Test Estimates identifies the test work products and tasks, then determines estimates for test effort and cost.', 'TMMi v2.0 p.34'),
  question('q-tmc-2', 'TMC', 'Which of these shows product quality during test monitoring?', [
    ['a', 'The number of meetings held'],
    ['b', 'The number of open defects and the status against exit criteria'],
    ['c', 'The number of test tools installed'],
  ], 'b', 'Product quality is monitored with indicators such as product risks mitigated, defects found, open defects and status against exit criteria.', 'TMMi v2.0 p.44'),
  question('q-tde-2', 'TDE', 'An incident is closed as soon as the developer says “fixed”, without testing again. Which goal is weak?', [
    ['a', 'Perform Test Analysis and Design'],
    ['b', 'Perform Test Execution'],
    ['c', 'Manage Test Incidents to Closure'],
  ], 'c', 'A test incident is formally closed only when confirmation testing was successful and meets the criteria for closure.', 'TMMi v2.0 p.59'),
  question('q-tev-2', 'TEV', 'The test environment uses a copy of production data with real student names and ID numbers. What does TMMi ask for?', [
    ['a', 'Anonymize or mask the sensitive data'],
    ['b', 'Keep it: real data makes tests more realistic'],
    ['c', 'Nothing: test data is outside TMMi'],
  ], 'a', 'When real-life data is used as a source for generic test data, sensitive data is anonymized or masked in line with the privacy policy.', 'TMMi v2.0 p.63'),
]);

// Demo pacing in one table. All values are milliseconds unless named
// otherwise. The whole run aims at about five minutes: each chapter has a
// minimum length (the runner holds the last screen until it is reached),
// and the per-step holds below keep the busy chapters short enough.
export const TIMING = Object.freeze({
  tickMs: 100,

  // Dialogue boxes, advanced by the autopilot.
  lineTypeMaxMs: 1100,   // a line still typing after this is completed at once
  lineHoldMs: 700,       // a finished line stays this long before the next one
  choiceMs: 1000,        // choices stay on screen this long before one is picked
  verdictMs: 2600,       // the expert comparison stamp
  chapterCardMs: 1500,   // the chapter title card
  recapCardMs: 1700,     // "Chapter n complete"

  // Actions.
  clickGapMs: 350,       // between two clicks of one step
  typeCps: 90,           // written reasons, characters per second
  docReadMs: 3200,       // an opened document
  storyMs: 3600,         // one six-month story bubble
  routeMs: 5200,         // the route recap overlay

  // Caption hold after each kind of step.
  hold: Object.freeze({
    note: 3600, start: 0, meet: 0, decide: 600, book: 900, collect: 300, outage: 900,
    rate: 1250, reason: 2600, level: 3200, objection: 1200, action: 1050, first: 900,
    lockPlan: 3000, story: 0, debrief: 1500, postCheck: 5200, end: 4000, advance: 0,
  }),

  // Minimum length of each chapter (0 = prologue), measured from its first step.
  chapterMinMs: Object.freeze({ 0: 16000, 1: 38000, 2: 40000, 3: 40000, 4: 36000, 5: 38000, 6: 38000, 7: 40000 }),

  waitMs: 45000,          // the longest wait for the game before a step gives up
  advanceFallbackMs: 2500, // no Continue button by then: move on through the store
  cameraSpeed: 1.6,       // GSAP time scale for camera moves while the demo runs
});

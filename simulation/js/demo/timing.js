// Demo pacing in one table. All values are milliseconds unless named
// otherwise. The whole run aims at about five minutes: each chapter has a
// minimum length (the runner holds the last screen until it is reached),
// and the per-step holds below keep the busy chapters short enough.
export const TIMING = Object.freeze({
  tickMs: 100,

  // Dialogue boxes, advanced by the autopilot.
  lineTypeMaxMs: 950,    // a line still typing after this is completed at once
  lineHoldMs: 600,       // a finished line stays this long before the next one
  choiceMs: 950,         // choices stay on screen this long before one is picked
  verdictMs: 2300,       // the expert comparison stamp
  // Dialogue pace per chapter (a factor on the four values above). Chapter 2
  // has ten items and two interviews; the captions carry the meaning there.
  dialoguePace: Object.freeze({ 1: 0.85, 2: 0.5, 5: 0.7 }),
  chapterCardMs: 1500,   // the chapter title card
  recapCardMs: 1700,     // "Chapter n complete"

  // Actions.
  clickGapMs: 350,       // between two clicks of one step
  typeCps: 130,          // written reasons, characters per second
  docReadMs: 3200,       // an opened document
  storyMs: 3000,         // one six-month story bubble
  routeMs: 4600,         // the route recap overlay

  // Caption hold after each kind of step.
  hold: Object.freeze({
    note: 3600, start: 0, meet: 0, decide: 600, book: 900, collect: 300, outage: 900,
    rate: 800, reason: 2200, level: 2400, objection: 900, action: 700, first: 800,
    lockPlan: 2600, story: 0, debrief: 1200, postCheck: 4600, end: 4000, advance: 0,
  }),

  // Minimum length of each chapter (0 = prologue), measured from its first step.
  chapterMinMs: Object.freeze({ 0: 0, 1: 30000, 2: 40000, 3: 40000, 4: 22000, 5: 28000, 6: 28000, 7: 32000 }),

  waitMs: 45000,          // the longest wait for the game before a step gives up
  advanceFallbackMs: 2500, // no Continue button by then: move on through the store
  cameraSpeed: 1.6,       // GSAP time scale for camera moves while the demo runs
  walkSpeed: 2.2,         // pace factor for the assessor's walks (js/world/people.js)
  captionMinMs: 4000,     // a caption stays at least this long before the next one replaces it
});

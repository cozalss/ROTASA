// Demo pacing in one table. All values are milliseconds unless named
// otherwise. The whole run aims at about four minutes: each chapter has a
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
  // The prologue briefing repeats what the opening titles just showed.
  dialoguePace: Object.freeze({ 0: 0.5, 1: 0.6, 2: 0.3, 3: 0.7, 4: 0.6, 5: 0.45, 6: 0.7, 7: 0.6 }),
  chapterCardMs: 1700,   // the chapter title card (the cinematic interstitial in demo.css)
  recapCardMs: 1100,     // "Chapter n complete"

  // Actions.
  clickGapMs: 200,       // between two clicks of one step (the ghost cursor adds its glide)
  typeCps: 130,          // written reasons, characters per second
  docReadMs: 2100,       // an opened document
  storyMs: 2100,         // one six-month story bubble
  routeMs: 3100,         // the route recap overlay

  // Caption hold after each kind of step.
  hold: Object.freeze({
    note: 3000, start: 0, meet: 0, decide: 400, book: 700, collect: 200, outage: 700,
    rate: 340, reason: 1300, level: 1600, objection: 600, action: 300, first: 600,
    lockPlan: 2000, story: 0, debrief: 700, postCheck: 3100, end: 2500, advance: 0,
  }),

  // Minimum length of each chapter (0 = prologue), measured from its first step.
  chapterMinMs: Object.freeze({ 0: 0, 1: 22000, 2: 34000, 3: 28000, 4: 12000, 5: 15000, 6: 18000, 7: 20000 }),

  waitMs: 45000,          // the longest wait for the game before a step gives up
  advanceFallbackMs: 2500, // no Continue button by then: move on through the store
  cameraSpeed: 1.6,       // GSAP time scale for camera moves while the demo runs
  walkSpeed: 2.2,         // pace factor for the assessor's walks (js/world/people.js)
  captionMinMs: 3300,     // a caption stays at least this long before the next one replaces it
  // How long a flashed infographic (js/demo/info.js) holds after its animation.
  infoHoldMs: Object.freeze({ chain: 2400, budget: 2600 }),
});

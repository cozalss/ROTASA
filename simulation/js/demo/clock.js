// A pausable, skippable clock for the demo. Time only runs while the demo is
// not paused; skip() ends every wait that is running now. `now` and
// `schedule` are injected so the logic is testable without a browser.
export function createClock({ now = () => performance.now(), schedule = (fn, ms) => setTimeout(fn, ms), tickMs = 100 } = {}) {
  let paused = false;
  let pausedAt = 0;
  let pausedTotal = 0;
  let skips = 0;

  /** Milliseconds of unpaused time since the clock was created. */
  const active = () => (paused ? pausedAt : now()) - pausedTotal;

  function setPaused(on) {
    if (on === paused) return;
    if (on) pausedAt = now();
    else pausedTotal += now() - pausedAt;
    paused = on;
  }

  /**
   * Resolves after ms of unpaused time, or at once when skip() is called.
   * With `since` (a skipCount() taken at the start of a step) it also resolves
   * at once when a skip happened since then, so one skip ends the whole step.
   */
  function sleep(ms, { since = skips } = {}) {
    const until = active() + Math.max(0, ms);
    const token = since;
    return new Promise((resolve) => {
      const check = () => {
        if (token !== skips || active() >= until) resolve(token === skips);
        else schedule(check, tickMs);
      };
      check();
    });
  }

  /** Polls pred() while unpaused. Resolves true when it holds, false after timeoutMs. */
  function waitFor(pred, timeoutMs = 30000) {
    const until = active() + timeoutMs;
    return new Promise((resolve) => {
      const check = () => {
        let ok = false;
        try { ok = !paused && Boolean(pred()); } catch { ok = false; }
        if (ok) resolve(true);
        else if (active() >= until) resolve(false);
        else schedule(check, tickMs);
      };
      check();
    });
  }

  return {
    active,
    sleep,
    waitFor,
    pause: () => setPaused(true),
    resume: () => setPaused(false),
    toggle: () => { setPaused(!paused); return paused; },
    isPaused: () => paused,
    skip: () => { skips += 1; },
    skipCount: () => skips,
  };
}

// The music bed: the progression from sound-lib, scheduled a little ahead on
// the AudioContext clock. Each start() is one generation with its own gains
// and voice registry; stop() fades it, then stops and disconnects all of it.
import { musicEvents, CHORD_SEC, PAD_ATTACK_SEC, PAD_RELEASE_SEC } from './sound-lib.js';
import { createVoiceSet, safeDisconnect, tone, pad } from './sound-graph.js';

const LOOKAHEAD_SEC = 1.5;
const SCHEDULE_MS = 250;
const START_DELAY_SEC = 0.1;
const FADE_IN_SEC = 4;
const PAD_SEND = 0.55;
const ARP_SEND = 0.75;
// Voices alive at once stay far below this; it is only a backstop.
const MAX_MUSIC_VOICES = 64;

export function renderEvent(ac, out, set, ev) {
  if (ev.kind === 'pad') {
    const end = ev.dur + PAD_RELEASE_SEC;
    pad(ac, out, set, {
      freqs: ev.freqs, gain: ev.gain, t: ev.t, send: PAD_SEND,
      env: [[0, 0], [PAD_ATTACK_SEC, 1], [ev.dur, 1], [end, 0]],
      cutoff: [[0, 520], [ev.dur * 0.5, 1050], [end, 600]],
    });
  } else if (ev.kind === 'bass') {
    tone(ac, out, set, { freq: ev.freq, filter: 'lowpass', fq: 260, gain: ev.gain, attack: 1.2, dur: ev.dur + 0.6, t: ev.t });
  } else {
    tone(ac, out, set, { type: 'triangle', freq: ev.freq, filter: 'lowpass', fq: 2400, gain: ev.gain, attack: 0.012, dur: ev.dur, t: ev.t, pan: Math.sin(ev.t) * 0.4, send: ARP_SEND });
  }
}

/** createMusicBed({ ac, dry, wet, timers, onDone? }) -> { stop(fadeSec), kill(), voices() } */
export function createMusicBed({ ac, dry, wet, timers, onDone }) {
  const set = createVoiceSet(MAX_MUSIC_VOICES);
  const genDry = ac.createGain();
  const genWet = ac.createGain();
  const out = { dry: genDry, wet: genWet };
  const now = ac.currentTime;
  [genDry, genWet].forEach((g) => {
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(1, now + FADE_IN_SEC);
  });
  genDry.connect(dry);
  genWet.connect(wet);
  let index = 0;
  let next = now + START_DELAY_SEC;
  let interval = null;
  let cleanup = null;

  function schedule() {
    // After a suspend or a long stall, start fresh instead of catching up.
    if (next < ac.currentTime - CHORD_SEC) next = ac.currentTime + START_DELAY_SEC;
    while (next < ac.currentTime + LOOKAHEAD_SEC) {
      musicEvents(index, next).forEach((ev) => renderEvent(ac, out, set, ev));
      index += 1;
      next += CHORD_SEC;
    }
  }

  function teardown() {
    set.killAll();
    safeDisconnect(genDry);
    safeDisconnect(genWet);
    onDone?.();
  }

  function stop(fadeSec = 0) {
    if (cleanup !== null) return;
    timers.clearInterval(interval);
    interval = null;
    if (fadeSec <= 0) {
      kill();
      return;
    }
    const t = ac.currentTime;
    [genDry, genWet].forEach((g) => {
      g.gain.cancelScheduledValues(t);
      g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + fadeSec);
    });
    cleanup = timers.setTimeout(() => {
      cleanup = true;
      teardown();
    }, fadeSec * 1000 + 100);
  }

  /** Cuts a pending fade short: everything goes now. */
  function kill() {
    if (cleanup === true) return;
    if (cleanup !== null) timers.clearTimeout(cleanup);
    cleanup = true;
    timers.clearInterval(interval);
    interval = null;
    teardown();
  }

  schedule();
  interval = timers.setInterval(schedule, SCHEDULE_MS);
  return { stop, kill, voices: () => set.size() };
}

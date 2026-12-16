// Pure parts of the demo sound: the mute preference, the tick throttle and
// the music tables. Nothing here touches WebAudio, so it runs under node.

export const STORE_KEY = 'kampusya-demo-sound';

/** True when the presenter muted the demo. Sound is on unless 'off' is stored. */
export function readMutePref(storage) {
  try {
    return storage?.getItem(STORE_KEY) === 'off';
  } catch {
    return false;
  }
}

/** Stores the demo's own mute choice; the game's sound setting is untouched. */
export function writeMutePref(storage, muted) {
  try {
    storage?.setItem(STORE_KEY, muted ? 'off' : 'on');
    return true;
  } catch {
    // Private window or storage disabled: the choice lasts for this visit.
    return false;
  }
}

/** allow() is true at most once per gapMs, measured with now(). */
export function createThrottle(gapMs, now) {
  let last = -Infinity;
  return function allow() {
    const t = now();
    if (t - last < gapMs) return false;
    last = t;
    return true;
  };
}

export function midiToHz(midi) {
  return 440 * 2 ** ((midi - 69) / 12);
}

// ---------- music bed ----------

export const BPM = 80;
export const BEAT_SEC = 60 / BPM;
export const BARS_PER_CHORD = 2;
export const CHORD_SEC = BEAT_SEC * 4 * BARS_PER_CHORD;
export const PAD_ATTACK_SEC = 1.8;
export const PAD_RELEASE_SEC = 2.4;
const PAD_GAIN = 0.03;
const BASS_GAIN = 0.07;
const ARP_GAIN = 0.022;
const ARP_ACCENT = 1.35;

// A minor, i - VI - III - VII: Am9, Fmaj7, Cadd9, G6. Close voicings around
// middle C, so each chord moves by a step or two and the pad never jumps.
export const PROGRESSION = Object.freeze([
  { name: 'Am9', pad: [57, 60, 64, 71], bass: 45 },
  { name: 'Fmaj7', pad: [57, 60, 64, 65], bass: 41 },
  { name: 'Cadd9', pad: [55, 60, 62, 64], bass: 48 },
  { name: 'G6', pad: [55, 59, 62, 64], bass: 43 },
]);

// Eighth-note grids over one chord (two bars): an index into the chord's
// pad notes, played an octave up, or null for a rest. Sparse on purpose.
export const ARP_PATTERNS = Object.freeze([
  [0, null, 2, null, 3, null, 2, null, 1, null, 2, null, 3, null, null, null],
  [3, null, null, 2, null, null, 1, null, 3, null, null, 2, null, 1, null, null],
  [0, null, 1, null, 2, null, 3, null, 2, null, 1, null, null, null, null, null],
]);

/**
 * Which arpeggio a loop pass uses. The first pass is pad and bass only, every
 * fourth pass rests again so the bed breathes; the others rotate patterns.
 */
export function arpFor(cycle) {
  if (cycle <= 0 || cycle % 4 === 3) return null;
  return ARP_PATTERNS[(cycle - 1) % ARP_PATTERNS.length];
}

/**
 * The notes of chord number `index` (0, 1, 2 ...) starting at time t0, as
 * plain events: { kind: 'pad' | 'bass' | 'arp', t, dur, gain, freqs | freq }.
 * The progression loops every PROGRESSION.length chords.
 */
export function musicEvents(index, t0) {
  const chord = PROGRESSION[index % PROGRESSION.length];
  const cycle = Math.floor(index / PROGRESSION.length);
  const events = [
    { kind: 'pad', t: t0, dur: CHORD_SEC, gain: PAD_GAIN, freqs: chord.pad.map(midiToHz) },
    { kind: 'bass', t: t0, dur: CHORD_SEC, gain: BASS_GAIN, freq: midiToHz(chord.bass) },
  ];
  const pattern = arpFor(cycle);
  if (!pattern) return events;
  const step = BEAT_SEC / 2;
  pattern.forEach((note, i) => {
    if (note === null) return;
    const gain = i % 4 === 0 ? ARP_GAIN * ARP_ACCENT : ARP_GAIN;
    events.push({ kind: 'arp', t: t0 + i * step, dur: step * 3, gain, freq: midiToHz(chord.pad[note] + 12) });
  });
  return events;
}

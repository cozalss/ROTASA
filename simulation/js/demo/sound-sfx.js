// The demo's one-shot sounds, all synthesized. Each recipe takes the context,
// an output { dry, wet } and the voice registry. Levels sit under the glue
// compressor; the master gain and limiter keep the room safe.
import { tone, pad } from './sound-graph.js';

const A1 = 55;
const E2 = 82.41;
const A2 = 110;
const D3 = 146.83;
const E3 = 164.81;
const A3 = 220;
const CS4 = 277.18;
const D4 = 293.66;
const E4 = 329.63;
const B4 = 493.88;
const D5 = 587.33;
const E5 = 659.25;
const A5 = 880;
const E6 = 1318.51;
const A6 = 1760;
const B6 = 1975.53;
const CS7 = 2217.46;
const E7 = 2637.02;

// High sine partials that bloom one after another, spread across the stereo field.
function shimmer(ac, out, set, freqs, { at = 0, gap = 0.06, gain = 0.016, dur = 2.2 } = {}) {
  freqs.forEach((freq, i) => tone(ac, out, set, {
    freq, gain, attack: 0.25, dur, at: at + i * gap, pan: i % 2 ? 0.45 : -0.45, send: 0.9,
  }));
}

// Logo reveal: a sub drop with a dull impact, a low open fifth ringing into the hall, then light.
function title(ac, out, set) {
  tone(ac, out, set, { freq: 72, to: 34, gain: 0.5, attack: 0.008, dur: 1.6 });
  tone(ac, out, set, { type: 'triangle', freq: A2, to: A1, gain: 0.16, dur: 0.5 });
  tone(ac, out, set, { type: 'noise', filter: 'lowpass', fq: 900, fto: 120, gain: 0.3, attack: 0.003, dur: 0.35, send: 0.5 });
  pad(ac, out, set, {
    freqs: [A1, E2], gain: 0.05, send: 0.6,
    env: [[0, 0], [0.05, 1], [2.8, 0]], cutoff: [[0, 650], [2.8, 120]],
  });
  tone(ac, out, set, { type: 'noise', filter: 'highpass', fq: 5000, gain: 0.03, attack: 0.4, dur: 1.2, at: 0.05, send: 0.8 });
  shimmer(ac, out, set, [E6, A6, CS7, B6, E7], { at: 0.08 });
}

// Stat card entering from the right: band-passed air sweeping upward.
function whoosh(ac, out, set) {
  tone(ac, out, set, { type: 'noise', filter: 'bandpass', q: 1.4, fq: 450, fto: 3200, gain: 0.3, attack: 0.14, dur: 0.22, pan: 0.35, send: 0.25 });
  tone(ac, out, set, { type: 'noise', filter: 'highpass', fq: 2500, fto: 6000, gain: 0.06, attack: 0.1, dur: 0.18, pan: 0.5 });
}

// Count-up tick: a tiny sine blip, pitch varied a hair so a run never buzzes.
function tick(ac, out, set) {
  tone(ac, out, set, { freq: 2300 * (0.98 + Math.random() * 0.04), gain: 0.1, attack: 0.002, dur: 0.022 });
}

// Ghost cursor press: a soft click with a little body.
function press(ac, out, set) {
  tone(ac, out, set, { type: 'noise', filter: 'bandpass', fq: 3000, q: 0.8, gain: 0.16, attack: 0.001, dur: 0.018 });
  tone(ac, out, set, { freq: 1100, to: 700, gain: 0.14, attack: 0.002, dur: 0.035 });
}

// Decision locked: a muted thump, then a rising fourth chime.
function lock(ac, out, set) {
  tone(ac, out, set, { freq: 150, to: 60, gain: 0.5, attack: 0.004, dur: 0.2 });
  tone(ac, out, set, { type: 'noise', filter: 'lowpass', fq: 700, gain: 0.2, attack: 0.002, dur: 0.06 });
  tone(ac, out, set, { type: 'triangle', freq: E5, gain: 0.09, attack: 0.004, dur: 0.45, at: 0.02, send: 0.4 });
  tone(ac, out, set, { type: 'triangle', freq: A5, gain: 0.09, attack: 0.004, dur: 0.6, at: 0.09, send: 0.45 });
}

// Chapter card: a filtered low swell that opens and closes in 1.5 s, a rising breath, a soft bell at the crest.
function chapter(ac, out, set) {
  pad(ac, out, set, {
    freqs: [A1, E2, A2, E3], gain: 0.05, send: 0.5,
    env: [[0, 0], [0.65, 1], [1.5, 0]], cutoff: [[0, 180], [0.7, 1100], [1.5, 200]],
  });
  tone(ac, out, set, { type: 'noise', filter: 'bandpass', q: 0.9, fq: 300, fto: 1800, gain: 0.045, attack: 0.6, dur: 0.5, send: 0.4 });
  tone(ac, out, set, { freq: A5, gain: 0.03, attack: 0.01, dur: 0.9, at: 0.62, send: 0.7 });
  tone(ac, out, set, { freq: E6, gain: 0.016, attack: 0.01, dur: 0.8, at: 0.65, pan: 0.3, send: 0.8 });
}

// Staging outage: two rounded pulses, a D with its octave below, low-passed so it never stings.
function alarm(ac, out, set) {
  [0, 0.34].forEach((at) => {
    tone(ac, out, set, { type: 'triangle', freq: D5, filter: 'lowpass', fq: 1800, gain: 0.1, attack: 0.015, dur: 0.22, at, send: 0.2 });
    tone(ac, out, set, { freq: D4, gain: 0.07, attack: 0.015, dur: 0.24, at });
  });
}

// Infographics: a short rising breath that blooms into a bright open chord.
function reveal(ac, out, set) {
  tone(ac, out, set, { type: 'noise', filter: 'bandpass', q: 0.9, fq: 350, fto: 4200, gain: 0.055, attack: 0.32, dur: 0.3, send: 0.5 });
  tone(ac, out, set, { freq: A2, to: A1, gain: 0.16, attack: 0.006, dur: 0.3, at: 0.3 });
  pad(ac, out, set, {
    freqs: [A3, CS4, E4, B4], type: 'triangle', gain: 0.06, at: 0.28, send: 0.7,
    env: [[0, 0], [0.12, 1], [1.9, 0]], cutoff: [[0, 900], [0.3, 3200], [1.9, 1200]],
  });
  shimmer(ac, out, set, [A6, E7], { at: 0.34, gap: 0.08, gain: 0.012, dur: 1.4 });
}

// End card: A sus4 leaning in, resolving to A major add9 over a low A, with a last sparkle.
function finale(ac, out, set) {
  pad(ac, out, set, {
    freqs: [A2, D3, A3, D4, E4], gain: 0.032, send: 0.5,
    env: [[0, 0], [0.3, 1], [0.95, 0]], cutoff: [[0, 500], [0.6, 1400], [0.95, 900]],
  });
  pad(ac, out, set, {
    freqs: [A2, E3, A3, CS4, E4, B4], gain: 0.03, at: 0.75, send: 0.6,
    env: [[0, 0], [0.5, 1], [2.5, 0.7], [5, 0]], cutoff: [[0, 500], [0.8, 1800], [5, 600]],
  });
  tone(ac, out, set, { freq: A1, gain: 0.12, attack: 0.4, dur: 4, at: 0.75 });
  shimmer(ac, out, set, [A6, CS7, E7], { at: 0.95, gap: 0.09, gain: 0.011, dur: 2.6 });
}

export const SFX = Object.freeze({ title, whoosh, tick, press, lock, chapter, alarm, reveal, finale });
export const SFX_NAMES = Object.freeze(Object.keys(SFX));

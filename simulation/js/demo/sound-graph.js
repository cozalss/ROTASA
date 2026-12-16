// WebAudio building blocks for the demo sound: the master chain, a registry
// that frees every voice when it ends, and two voice shapes (a tone and a pad).
// Everything takes the AudioContext as an argument, so tests pass a fake one.

const SILENT = 0.0001;
const REVERB_SEC = 2.6;
const REVERB_DECAY = 2.8;
const REVERB_RETURN = 0.55;
const DEFAULT_MAX_VOICES = 96;

export function safeDisconnect(node) {
  try {
    node.disconnect();
  } catch {
    // Already disconnected.
  }
}

function safeStop(src, when) {
  try {
    src.stop(when);
  } catch {
    // Never started, or already stopped.
  }
}

/**
 * Live voices. A voice is { sources, nodes }: once every source has ended its
 * nodes are disconnected and it is forgotten. Past maxVoices the oldest voice
 * is cut, so the graph can never grow without bound.
 */
export function createVoiceSet(maxVoices = DEFAULT_MAX_VOICES) {
  const live = new Set();

  function release(voice) {
    if (!live.delete(voice)) return;
    voice.sources.forEach((src) => { src.onended = null; });
    voice.nodes.forEach(safeDisconnect);
  }

  function kill(voice) {
    voice.sources.forEach((src) => safeStop(src));
    release(voice);
  }

  function add(sources, nodes) {
    const voice = { sources, nodes, pending: sources.length };
    live.add(voice);
    sources.forEach((src) => {
      src.onended = () => {
        voice.pending -= 1;
        if (voice.pending <= 0) release(voice);
      };
    });
    while (live.size > maxVoices) kill(live.values().next().value);
    return voice;
  }

  return {
    add,
    killAll: () => [...live].forEach(kill),
    size: () => live.size,
  };
}

const noiseCache = new WeakMap();

export function noiseBuffer(ac) {
  if (noiseCache.has(ac)) return noiseCache.get(ac);
  const length = Math.floor(ac.sampleRate * 2);
  const buffer = ac.createBuffer(1, length, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
  noiseCache.set(ac, buffer);
  return buffer;
}

// A synthetic hall: stereo noise with an exponential-ish tail and a soft onset.
function reverbImpulse(ac) {
  const length = Math.floor(ac.sampleRate * REVERB_SEC);
  const fadeIn = Math.floor(ac.sampleRate * 0.012);
  const buffer = ac.createBuffer(2, length, ac.sampleRate);
  for (let ch = 0; ch < 2; ch += 1) {
    const data = buffer.getChannelData(ch);
    for (let i = 0; i < length; i += 1) {
      const onset = i < fadeIn ? i / fadeIn : 1;
      data[i] = (Math.random() * 2 - 1) * onset * (1 - i / length) ** REVERB_DECAY;
    }
  }
  return buffer;
}

function compressor(ac, { threshold, knee, ratio, attack, release }) {
  const c = ac.createDynamicsCompressor();
  c.threshold.value = threshold;
  c.knee.value = knee;
  c.ratio.value = ratio;
  c.attack.value = attack;
  c.release.value = release;
  return c;
}

function gainNode(ac, value) {
  const g = ac.createGain();
  g.gain.value = value;
  return g;
}

/**
 * sfx, musicDry, musicWet and wet are inputs. Path: glue compressor -> master
 * gain -> brick-wall limiter -> speakers. wet feeds a shared hall reverb.
 */
export function buildMaster(ac, { volume, musicLevel }) {
  const sfx = gainNode(ac, 1);
  const musicDry = gainNode(ac, musicLevel);
  const musicWet = gainNode(ac, musicLevel);
  const wet = gainNode(ac, 1);
  const hall = ac.createConvolver();
  hall.buffer = reverbImpulse(ac);
  const hallReturn = gainNode(ac, REVERB_RETURN);
  const glue = compressor(ac, { threshold: -16, knee: 10, ratio: 3, attack: 0.01, release: 0.3 });
  const master = gainNode(ac, volume);
  const limiter = compressor(ac, { threshold: -6, knee: 0, ratio: 20, attack: 0.002, release: 0.12 });
  musicWet.connect(wet);
  wet.connect(hall).connect(hallReturn).connect(glue);
  sfx.connect(glue);
  musicDry.connect(glue);
  glue.connect(master).connect(limiter).connect(ac.destination);
  const nodes = [sfx, musicDry, musicWet, wet, hall, hallReturn, glue, master, limiter];
  return { sfx, musicDry, musicWet, wet, master, nodes };
}

/** Glides an AudioParam to `value` from wherever it is now. */
export function glide(ac, param, value, seconds) {
  const now = ac.currentTime;
  param.cancelScheduledValues(now);
  param.setValueAtTime(param.value, now);
  param.setTargetAtTime(value, now, Math.max(0.01, seconds / 3));
}

// Optional stereo position and reverb send after the envelope.
function route(ac, head, out, { pan = 0, send = 0 }, nodes) {
  let tail = head;
  if (pan && ac.createStereoPanner) {
    const p = ac.createStereoPanner();
    p.pan.value = pan;
    tail.connect(p);
    tail = p;
    nodes.push(p);
  }
  tail.connect(out.dry);
  if (send > 0 && out.wet) {
    const s = gainNode(ac, send);
    tail.connect(s).connect(out.wet);
    nodes.push(s);
  }
}

function source(ac, type, freq, to, t0, dur, detune) {
  if (type === 'noise') {
    const src = ac.createBufferSource();
    src.buffer = noiseBuffer(ac);
    return src;
  }
  const osc = ac.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, t0 + dur);
  if (detune) osc.detune.value = detune;
  return osc;
}

/**
 * One enveloped voice: an oscillator or noise, an optional filter (whose
 * cutoff can sweep from fq to fto), an exponential attack/decay envelope.
 * out = { dry, wet }. `at` is seconds from now; `t` is an absolute start time.
 */
export function tone(ac, out, set, o) {
  const { type = 'sine', freq = 440, to, detune = 0, filter, fq = 1200, fto, q = 1,
    gain = 0.2, attack = 0.005, dur = 0.1, at = 0, t } = o;
  const t0 = t ?? ac.currentTime + at;
  const end = t0 + attack + dur;
  const src = source(ac, type, freq, to, t0, attack + dur, detune);
  const env = ac.createGain();
  env.gain.setValueAtTime(SILENT, t0);
  env.gain.exponentialRampToValueAtTime(gain, t0 + attack);
  env.gain.exponentialRampToValueAtTime(SILENT, end);
  const nodes = [src, env];
  let head = src;
  if (filter) {
    const f = ac.createBiquadFilter();
    f.type = filter;
    f.Q.value = q;
    f.frequency.setValueAtTime(fq, t0);
    if (fto) f.frequency.exponentialRampToValueAtTime(fto, end);
    head.connect(f);
    head = f;
    nodes.push(f);
  }
  head.connect(env);
  route(ac, env, out, o, nodes);
  src.start(t0, type === 'noise' ? Math.random() : 0);
  src.stop(end + 0.05);
  set.add([src], nodes);
}

/**
 * A chord of detuned oscillator pairs through one lowpass. env and cutoff are
 * [[secondsFromStart, value], ...] linear breakpoints; the first sets the start.
 */
export function pad(ac, out, set, o) {
  const { freqs, type = 'sawtooth', spread = 7, gain = 0.03, env, cutoff, q = 0.6, at = 0, t } = o;
  const t0 = t ?? ac.currentTime + at;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.Q.value = q;
  cutoff.forEach(([dt, f], i) => (i ? filter.frequency.linearRampToValueAtTime(f, t0 + dt) : filter.frequency.setValueAtTime(f, t0 + dt)));
  const amp = ac.createGain();
  env.forEach(([dt, v], i) => (i ? amp.gain.linearRampToValueAtTime(v * gain, t0 + dt) : amp.gain.setValueAtTime(v * gain, t0 + dt)));
  const stopAt = t0 + env[env.length - 1][0] + 0.05;
  const nodes = [filter, amp];
  const sources = [];
  freqs.forEach((freq) => [-spread, spread].forEach((cents) => {
    const osc = ac.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;
    osc.detune.value = cents;
    osc.connect(filter);
    osc.start(t0);
    osc.stop(stopAt);
    sources.push(osc);
    nodes.push(osc);
  }));
  filter.connect(amp);
  route(ac, amp, out, o, nodes);
  set.add(sources, nodes);
}

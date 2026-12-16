import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  STORE_KEY, readMutePref, writeMutePref, createThrottle, midiToHz,
  musicEvents, arpFor, PROGRESSION, ARP_PATTERNS, CHORD_SEC, BEAT_SEC,
} from '../js/demo/sound-lib.js';
import { createVoiceSet } from '../js/demo/sound-graph.js';
import { SFX, SFX_NAMES } from '../js/demo/sound-sfx.js';
import { createDemoSound } from '../js/demo/sound.js';

// ---------- fakes ----------

function fakeStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => { data.set(k, String(v)); },
  };
}

const brokenStorage = {
  getItem() { throw new Error('denied'); },
  setItem() { throw new Error('denied'); },
};

// AudioParam that rejects the values real browsers reject.
function fakeParam(value = 0) {
  const finite = (...xs) => xs.forEach((x) => { if (!Number.isFinite(x)) throw new TypeError(`non-finite ${x}`); });
  const time = (t) => { finite(t); if (t < 0) throw new RangeError('negative time'); };
  return {
    value,
    setValueAtTime(v, t) { finite(v); time(t); },
    linearRampToValueAtTime(v, t) { finite(v); time(t); },
    exponentialRampToValueAtTime(v, t) { finite(v); time(t); if (v <= 0) throw new RangeError('exp ramp to <= 0'); },
    setTargetAtTime(v, t, c) { finite(v, c); time(t); },
    cancelScheduledValues(t) { time(t); },
  };
}

function createFakeAudio() {
  const nodes = [];
  const sources = [];
  class FakeNode {
    constructor(kind) {
      this.kind = kind;
      this.outs = new Set();
      nodes.push(this);
    }
    connect(dest) { this.outs.add(dest); return dest; }
    disconnect() { this.outs.clear(); }
  }
  class FakeSource extends FakeNode {
    constructor(kind) {
      super(kind);
      this.started = null;
      this.stopped = null;
      this.onended = null;
      sources.push(this);
    }
    start(t = 0) { if (this.started !== null) throw new Error('started twice'); this.started = t; }
    stop(t = 0) { if (this.started === null) throw new Error('stop before start'); this.stopped = t; }
  }
  class FakeContext {
    constructor() {
      this.currentTime = 0;
      this.sampleRate = 8000;
      this.state = 'running';
      this.destination = new FakeNode('destination');
      FakeContext.instances.push(this);
    }
    createGain() { const n = new FakeNode('gain'); n.gain = fakeParam(1); return n; }
    createBiquadFilter() { const n = new FakeNode('filter'); n.frequency = fakeParam(350); n.Q = fakeParam(1); return n; }
    createStereoPanner() { const n = new FakeNode('panner'); n.pan = fakeParam(0); return n; }
    createConvolver() { return new FakeNode('convolver'); }
    createDynamicsCompressor() {
      const n = new FakeNode('compressor');
      ['threshold', 'knee', 'ratio', 'attack', 'release'].forEach((k) => { n[k] = fakeParam(0); });
      return n;
    }
    createOscillator() { const n = new FakeSource('osc'); n.frequency = fakeParam(440); n.detune = fakeParam(0); return n; }
    createBufferSource() { return new FakeSource('buffer'); }
    createBuffer(channels, length) {
      const data = Array.from({ length: channels }, () => new Float32Array(length));
      return { getChannelData: (ch) => data[ch] };
    }
    resume() { this.state = 'running'; return Promise.resolve(); }
    suspend() { this.state = 'suspended'; return Promise.resolve(); }
    close() { this.state = 'closed'; return Promise.resolve(); }
  }
  FakeContext.instances = [];
  // Fires onended for every source whose stop time has passed.
  const endUntil = (t) => sources.forEach((s) => {
    if (s.stopped !== null && s.stopped <= t && s.onended && !s.done) { s.done = true; s.onended(); }
  });
  const connected = (list = nodes) => list.filter((n) => n.outs.size > 0);
  return { FakeContext, nodes, sources, endUntil, connected };
}

function fakeTimers() {
  let id = 0;
  const timeouts = new Map();
  const intervals = new Map();
  return {
    setTimeout: (fn) => { id += 1; timeouts.set(id, fn); return id; },
    clearTimeout: (i) => { timeouts.delete(i); },
    setInterval: (fn) => { id += 1; intervals.set(id, fn); return id; },
    clearInterval: (i) => { intervals.delete(i); },
    flushTimeouts() { const due = [...timeouts.values()]; timeouts.clear(); due.forEach((fn) => fn()); },
    tickIntervals() { [...intervals.values()].forEach((fn) => fn()); },
    pending: () => timeouts.size + intervals.size,
  };
}

function setup({ storage = fakeStorage(), clock = { t: 0 } } = {}) {
  const audio = createFakeAudio();
  const timers = fakeTimers();
  const sound = createDemoSound({ AudioContext: audio.FakeContext, storage, timers, now: () => clock.t });
  const ctx = () => audio.FakeContext.instances[0];
  return { audio, timers, sound, storage, clock, ctx };
}

// ---------- pure logic ----------

describe('demo sound preference', () => {
  it('is on by default and when storage fails', () => {
    assert.equal(readMutePref(fakeStorage()), false);
    assert.equal(readMutePref(brokenStorage), false);
    assert.equal(readMutePref(null), false);
  });

  it('reads and writes its own key only', () => {
    const storage = fakeStorage({ 'kampusya-sound-v1': 'on' });
    assert.equal(writeMutePref(storage, true), true);
    assert.equal(storage.getItem(STORE_KEY), 'off');
    assert.equal(readMutePref(storage), true);
    writeMutePref(storage, false);
    assert.equal(storage.getItem(STORE_KEY), 'on');
    assert.equal(storage.getItem('kampusya-sound-v1'), 'on');
    assert.equal(STORE_KEY, 'kampusya-demo-sound');
  });

  it('survives a storage that throws', () => {
    assert.equal(writeMutePref(brokenStorage, true), false);
  });
});

describe('demo sound throttle', () => {
  it('allows one call per gap', () => {
    let t = 0;
    const allow = createThrottle(60, () => t);
    assert.equal(allow(), true);
    t = 30;
    assert.equal(allow(), false);
    t = 59;
    assert.equal(allow(), false);
    t = 60;
    assert.equal(allow(), true);
    t = 200;
    assert.equal(allow(), true);
  });
});

describe('demo music tables', () => {
  it('converts MIDI notes to Hz', () => {
    assert.equal(midiToHz(69), 440);
    assert.ok(Math.abs(midiToHz(57) - 220) < 1e-9);
  });

  it('runs at 80 BPM with two-bar chords', () => {
    assert.equal(BEAT_SEC, 0.75);
    assert.equal(CHORD_SEC, 6);
  });

  it('starts with pad and bass only, then brings in the arpeggio and breathes', () => {
    assert.equal(arpFor(0), null);
    assert.ok(arpFor(1));
    assert.equal(arpFor(3), null);
    assert.equal(arpFor(7), null);
    const kinds = (i) => new Set(musicEvents(i, 0).map((e) => e.kind));
    assert.deepEqual([...kinds(0)], ['pad', 'bass']);
    assert.ok(kinds(PROGRESSION.length).has('arp'));
  });

  it('loops seamlessly: chord i and i + 4 have the same pad and bass', () => {
    for (let i = 0; i < 40; i += 1) {
      const a = musicEvents(i, 0).filter((e) => e.kind !== 'arp');
      const b = musicEvents(i + PROGRESSION.length, 0).filter((e) => e.kind !== 'arp');
      assert.deepEqual(a, b);
    }
  });

  it('keeps every note inside its chord and quiet', () => {
    for (let i = 0; i < 60; i += 1) {
      const t0 = i * CHORD_SEC;
      musicEvents(i, t0).forEach((e) => {
        assert.ok(e.t >= t0 && e.t < t0 + CHORD_SEC, `event at ${e.t} outside chord ${i}`);
        assert.ok(e.gain > 0 && e.gain <= 0.1);
        (e.freqs ?? [e.freq]).forEach((f) => assert.ok(f > 40 && f < 2000));
      });
    }
  });

  it('has arpeggio patterns on a 16-step grid that only point at pad notes', () => {
    ARP_PATTERNS.forEach((p) => {
      assert.equal(p.length, 16);
      p.forEach((n) => assert.ok(n === null || (n >= 0 && n < 4)));
    });
  });
});

describe('demo voice registry', () => {
  it('frees a voice once all of its sources end, and caps live voices', () => {
    const { FakeContext, connected, endUntil } = createFakeAudio();
    const ac = new FakeContext();
    const set = createVoiceSet(3);
    const voices = Array.from({ length: 5 }, () => {
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.connect(g).connect(ac.destination);
      osc.start(0);
      osc.stop(1);
      set.add([osc], [osc, g]);
      return osc;
    });
    assert.equal(set.size(), 3);
    assert.equal(voices[0].outs.size, 0, 'the oldest voice was cut');
    assert.equal(voices[4].outs.size, 1);
    endUntil(5);
    assert.equal(set.size(), 0);
    assert.deepEqual(connected().filter((n) => n.kind !== 'destination'), []);
  });
});

// ---------- the module with a fake AudioContext ----------

describe('createDemoSound', () => {
  it('stays silent and creates nothing before unlock()', () => {
    const { sound, audio } = setup();
    sound.play('title');
    sound.music(true);
    assert.equal(audio.FakeContext.instances.length, 0);
    assert.equal(audio.nodes.length, 0);
  });

  it('is a safe no-op without WebAudio', () => {
    const sound = createDemoSound({ AudioContext: null, storage: fakeStorage(), timers: fakeTimers(), now: () => 0 });
    sound.unlock();
    SFX_NAMES.forEach((n) => sound.play(n));
    sound.music(true);
    sound.setPaused(true);
    assert.equal(sound.toggle(), true);
    sound.dispose();
  });

  it('plays every one-shot without throwing once unlocked', () => {
    const { sound, audio } = setup();
    sound.unlock();
    const before = audio.sources.length;
    SFX_NAMES.forEach((name) => sound.play(name));
    assert.ok(audio.sources.length > before);
    assert.deepEqual([...SFX_NAMES].sort(), ['alarm', 'chapter', 'finale', 'lock', 'press', 'reveal', 'tick', 'title', 'whoosh']);
    sound.play('no-such-sound');
  });

  it('builds every recipe with valid automation (no error hidden by play())', () => {
    const { FakeContext } = createFakeAudio();
    const ac = new FakeContext();
    ac.currentTime = 12.5;
    const out = { dry: ac.createGain(), wet: ac.createGain() };
    const set = createVoiceSet(500);
    SFX_NAMES.forEach((name) => assert.doesNotThrow(() => SFX[name](ac, out, set), name));
    assert.ok(set.size() > SFX_NAMES.length);
  });

  it('throttles the count-up tick to one per 60 ms', () => {
    const { sound, audio, clock } = setup();
    sound.unlock();
    const count = () => audio.sources.length;
    sound.play('tick');
    const one = count();
    clock.t = 20;
    sound.play('tick');
    assert.equal(count(), one);
    clock.t = 61;
    sound.play('tick');
    assert.ok(count() > one);
  });

  it('frees one-shot nodes when they end', () => {
    const { sound, audio, ctx } = setup();
    sound.unlock();
    const base = audio.connected().length;
    SFX_NAMES.forEach((name) => sound.play(name));
    assert.ok(audio.connected().length > base);
    audio.endUntil(30);
    assert.equal(audio.connected().length, base);
    assert.ok(ctx());
  });

  it('music(false) fades, then stops and disconnects every music node', () => {
    const { sound, audio, timers, ctx } = setup();
    sound.unlock();
    const base = audio.nodes.length;
    sound.music(true);
    for (let s = 0; s < 40; s += 1) {
      ctx().currentTime = s * 0.25;
      timers.tickIntervals();
    }
    const musicNodes = audio.nodes.slice(base);
    assert.ok(musicNodes.length > 0);
    assert.ok(audio.connected(musicNodes).length > 0);
    sound.music(false);
    assert.ok(audio.connected(musicNodes).length > 0, 'still fading');
    timers.flushTimeouts();
    assert.deepEqual(audio.connected(musicNodes), []);
    assert.ok(musicNodes.filter((n) => 'stopped' in n).every((n) => n.stopped !== null));
    assert.equal(timers.pending(), 0);
  });

  it('keeps the music graph bounded over a long run', () => {
    const { sound, audio, timers, ctx } = setup();
    sound.unlock();
    sound.music(true);
    let peak = 0;
    // Ten minutes of scheduler ticks, with sources ending on time.
    for (let s = 0; s < 2400; s += 1) {
      ctx().currentTime = s * 0.25;
      timers.tickIntervals();
      audio.endUntil(ctx().currentTime);
      peak = Math.max(peak, audio.connected().length);
    }
    assert.ok(peak < 150, `peak connected nodes ${peak}`);
    assert.ok(audio.nodes.length > 1000, 'the bed kept scheduling');
  });

  it('dispose() disconnects everything, including a bed that is fading out', () => {
    const { sound, audio, timers, ctx } = setup();
    sound.unlock();
    sound.music(true);
    timers.tickIntervals();
    SFX_NAMES.forEach((name) => sound.play(name));
    sound.music(false);
    sound.music(true);
    ctx().currentTime = 3;
    timers.tickIntervals();
    sound.dispose();
    assert.deepEqual(audio.connected(), []);
    assert.equal(ctx().state, 'closed');
    sound.play('title');
    sound.unlock();
    assert.equal(audio.FakeContext.instances.length, 1);
  });

  it('mutes, stores the choice and frees the graph; unmute brings the bed back', () => {
    const { sound, audio, timers, storage, ctx } = setup();
    sound.unlock();
    sound.music(true);
    assert.equal(sound.isMuted(), false);
    assert.equal(sound.toggle(), true);
    assert.equal(storage.getItem(STORE_KEY), 'off');
    timers.flushTimeouts();
    assert.equal(ctx().state, 'suspended');
    const sourcesBefore = audio.sources.length;
    sound.play('title');
    assert.equal(audio.sources.length, sourcesBefore);
    assert.equal(sound.toggle(), false);
    assert.equal(storage.getItem(STORE_KEY), 'on');
    assert.equal(ctx().state, 'running');
    assert.ok(audio.sources.length > sourcesBefore, 'music restarted');
  });

  it('starts muted when the presenter muted it last time', () => {
    const { sound, audio } = setup({ storage: fakeStorage({ [STORE_KEY]: 'off' }) });
    assert.equal(sound.isMuted(), true);
    sound.unlock();
    assert.equal(audio.FakeContext.instances.length, 0);
    sound.setMuted(false);
    assert.equal(audio.FakeContext.instances.length, 1);
  });

  it('ducks the music on pause without throwing', () => {
    const { sound } = setup();
    sound.setPaused(true);
    sound.unlock();
    sound.music(true);
    sound.setPaused(false);
    sound.setPaused(true);
  });
});

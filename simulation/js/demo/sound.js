// Sound for the ?demo show: synthesized one-shots and a quiet music bed, all
// WebAudio, no files. It has its own mute switch (on by default, stored under
// kampusya-demo-sound) and never touches the game's sound preference. Nothing
// plays before unlock(), which must run from a user gesture; every call is a
// safe no-op when WebAudio is missing.
import { readMutePref, writeMutePref, createThrottle } from './sound-lib.js';
import { buildMaster, createVoiceSet, glide, safeDisconnect } from './sound-graph.js';
import { SFX } from './sound-sfx.js';
import { createMusicBed } from './sound-music.js';

// Same overall level as the game (js/game/audio.js MASTER_VOLUME).
const MASTER_VOLUME = 0.22;
const MUSIC_LEVEL = 0.35;
const PAUSED_MUSIC = 0.05;
const TICK_GAP_MS = 60;
const MUTE_FADE_SEC = 0.15;
const DUCK_SEC = 0.6;
const UNDUCK_SEC = 1.4;
const MUSIC_FADE_OUT_SEC = 2.5;
const MAX_SFX_VOICES = 96;

function defaultEnv() {
  const w = typeof window === 'undefined' ? null : window;
  let storage = null;
  try {
    storage = w?.localStorage ?? null;
  } catch {
    storage = null;
  }
  return {
    AudioContext: w ? (w.AudioContext || w.webkitAudioContext || null) : null,
    storage,
    now: () => (typeof performance === 'undefined' ? Date.now() : performance.now()),
    timers: {
      setTimeout: (fn, ms) => setTimeout(fn, ms),
      clearTimeout: (id) => clearTimeout(id),
      setInterval: (fn, ms) => setInterval(fn, ms),
      clearInterval: (id) => clearInterval(id),
    },
  };
}

/**
 * createDemoSound(env?) -> { play, music, setPaused, setMuted, isMuted, toggle, unlock, dispose }
 * env overrides { AudioContext, storage, now, timers } for tests.
 */
export function createDemoSound(env = {}) {
  const { AudioContext: Ctor, storage, now, timers } = { ...defaultEnv(), ...env };
  const sfx = createVoiceSet(MAX_SFX_VOICES);
  const tickAllowed = createThrottle(TICK_GAP_MS, now);
  let muted = readMutePref(storage);
  let ac = null;
  let graph = null;
  let bed = null;
  // Beds that were stopped with a fade and are still fading out.
  const fading = new Set();
  let wantMusic = false;
  let paused = false;
  let disposed = false;
  let muteTimer = null;

  function ensureContext() {
    if (ac || disposed || !Ctor) return ac;
    try {
      ac = new Ctor();
      graph = buildMaster(ac, { volume: MASTER_VOLUME, musicLevel: paused ? MUSIC_LEVEL * PAUSED_MUSIC : MUSIC_LEVEL });
    } catch {
      ac = null;
      graph = null;
    }
    return ac;
  }

  function resume() {
    if (ac?.state === 'suspended') ac.resume().catch(() => {});
  }

  function running() {
    return Boolean(ac && graph && !muted && !disposed && ac.state === 'running');
  }

  function startBed() {
    if (bed || !wantMusic || !graph || muted || disposed) return;
    try {
      const made = createMusicBed({ ac, dry: graph.musicDry, wet: graph.musicWet, timers, onDone: () => fading.delete(made) });
      bed = made;
    } catch {
      bed = null;
    }
  }

  function stopBed(fadeSec) {
    if (bed) {
      fading.add(bed);
      bed.stop(fadeSec);
      bed = null;
    }
    if (fadeSec <= 0) [...fading].forEach((b) => b.kill());
  }

  function play(name, opts = {}) {
    const recipe = SFX[name];
    if (!recipe || !running()) return;
    if (name === 'tick' && !tickAllowed()) return;
    try {
      recipe(ac, { dry: graph.sfx, wet: graph.wet }, sfx, opts);
    } catch {
      // A failed sound is never worth breaking the show for.
    }
  }

  function music(on) {
    wantMusic = Boolean(on);
    if (!wantMusic) stopBed(MUSIC_FADE_OUT_SEC);
    else if (ac && !muted) startBed();
  }

  function setPaused(on) {
    paused = Boolean(on);
    if (!graph) return;
    const level = paused ? MUSIC_LEVEL * PAUSED_MUSIC : MUSIC_LEVEL;
    const sec = paused ? DUCK_SEC : UNDUCK_SEC;
    try {
      glide(ac, graph.musicDry.gain, level, sec);
      glide(ac, graph.musicWet.gain, level, sec);
    } catch {
      // Keep the current level.
    }
  }

  function clearMuteTimer() {
    if (muteTimer !== null) timers.clearTimeout(muteTimer);
    muteTimer = null;
  }

  // Fade the master out, then free every voice and let the context sleep.
  function silence() {
    clearMuteTimer();
    if (!ac || !graph) return;
    glide(ac, graph.master.gain, 0, MUTE_FADE_SEC);
    muteTimer = timers.setTimeout(() => {
      muteTimer = null;
      stopBed(0);
      sfx.killAll();
      ac?.suspend?.().catch(() => {});
    }, MUTE_FADE_SEC * 1000 + 60);
  }

  function wake() {
    clearMuteTimer();
    if (!ensureContext()) return;
    resume();
    glide(ac, graph.master.gain, MASTER_VOLUME, MUTE_FADE_SEC);
    startBed();
  }

  function setMuted(on) {
    if (disposed) return;
    muted = Boolean(on);
    writeMutePref(storage, muted);
    try {
      if (muted) silence();
      else wake();
    } catch {
      // WebAudio refused; the switch still flips.
    }
  }

  function toggle() {
    setMuted(!muted);
    return muted;
  }

  function unlock() {
    if (disposed || muted || !ensureContext()) return;
    resume();
    startBed();
  }

  function dispose() {
    if (disposed) return;
    clearMuteTimer();
    stopBed(0);
    sfx.killAll();
    graph?.nodes.forEach(safeDisconnect);
    disposed = true;
    try {
      ac?.close?.().catch(() => {});
    } catch {
      // Already closed.
    }
    graph = null;
    ac = null;
  }

  return {
    play,
    music,
    setPaused,
    setMuted,
    isMuted: () => muted,
    toggle,
    unlock,
    dispose,
  };
}

export default createDemoSound;

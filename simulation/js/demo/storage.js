// The demo never touches the player's real progress. Before any game module
// reads storage, window.localStorage is swapped for an in-memory copy: the
// player's settings and language are copied in, the save starts fresh, and
// nothing written during the demo reaches the real storage.
export const SAVE_KEY = 'kampusya-assessment-v1';
export const LANG_KEY = 'kampusya-lang-v1';
export const MENTOR_KEY = 'kampusya-mentor-v1';

// Chapters whose start-of-chapter brief from Selin is marked as already seen,
// so the captions carry the explanation and the pace stays even.
const ALL_BRIEFS = Object.freeze([0, 1, 2, 3, 4, 5, 6, 7]);

/** A Storage-like object backed by a Map. */
export function createMemoryStorage(seed = {}) {
  const map = new Map(Object.entries(seed).map(([k, v]) => [k, String(v)]));
  return {
    get length() { return map.size; },
    key: (i) => [...map.keys()][i] ?? null,
    getItem: (k) => (map.has(String(k)) ? map.get(String(k)) : null),
    setItem: (k, v) => { map.set(String(k), String(v)); },
    removeItem: (k) => { map.delete(String(k)); },
    clear: () => { map.clear(); },
  };
}

/** Every key of a Storage as a plain object ({} when storage is unavailable). */
export function snapshot(storage) {
  try {
    const out = {};
    for (let i = 0; i < storage.length; i += 1) {
      const key = storage.key(i);
      if (key !== null) out[key] = storage.getItem(key);
    }
    return out;
  } catch {
    return {};
  }
}

/**
 * The demo's starting storage: the player's own keys without the save and
 * the mentor record, the language override, every brief marked seen and the
 * demo's own starting state as the save.
 */
export function demoSeed(real, { lang = null, initialState = null } = {}) {
  const { [SAVE_KEY]: _save, [MENTOR_KEY]: _mentor, ...kept } = real;
  return Object.freeze({
    ...kept,
    ...(lang ? { [LANG_KEY]: lang } : {}),
    [MENTOR_KEY]: JSON.stringify({ briefs: ALL_BRIEFS, tips: [] }),
    ...(initialState ? { [SAVE_KEY]: JSON.stringify(initialState) } : {}),
  });
}

/** Replaces win.localStorage with an in-memory copy. Returns it, or null on failure. */
export function installDemoStorage(win, seed) {
  try {
    const memory = createMemoryStorage(seed);
    Object.defineProperty(win, 'localStorage', { value: memory, configurable: true });
    return win.localStorage === memory ? memory : null;
  } catch {
    return null;
  }
}

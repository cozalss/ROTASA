// Imported first by main.js. With ?demo it swaps window.localStorage for an
// in-memory copy before any game module reads storage, so the demo starts
// fresh and the player's real save (kampusya-assessment-v1) is never touched.
// If the swap fails, the demo stays off rather than risk the real save.
import { readDemoFlags } from './flags.js';
import { demoSeed, installDemoStorage, snapshot } from './storage.js';
import { createInitialState, patchSlice } from '../store.js';
import { preAnswers } from './examples.js';

function install(flags) {
  if (!flags.demo) return false;
  const initialState = patchSlice(createInitialState(), 'learning', { pre: preAnswers() });
  let real = {};
  try { real = snapshot(window.localStorage); } catch { real = {}; }
  return Boolean(installDemoStorage(window, demoSeed(real, { lang: flags.lang, initialState })));
}

export const DEMO_FLAGS = readDemoFlags(window.location.search);
export const DEMO = install(DEMO_FLAGS);

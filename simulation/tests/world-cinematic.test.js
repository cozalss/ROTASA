// Cinematic camera curves and the time-of-day tables of the 3D world. Pure logic, no WebGL.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { CINE, filmicEase, punchEase, sineInOut, breathAt, approach, punchOptions } from '../js/world/cinematic.js';
import { DAYLIGHT_KEYS, daylightAt, mixHex, createDaylight } from '../js/world/daylight.js';
import { MOODS } from '../js/world/lighting.js';
import { GRADES } from '../js/world/post-shaders.js';

describe('easing', () => {
  [filmicEase, punchEase, sineInOut].forEach((f) => {
    test(`${f.name} runs 0 to 1 monotonically and clamps`, () => {
      assert.equal(f(0), 0);
      assert.equal(f(1), 1);
      assert.equal(f(-1), 0);
      assert.equal(f(2), 1);
      let prev = 0;
      for (let i = 1; i <= 100; i++) { const v = f(i / 100); assert.ok(v >= prev - 1e-12); prev = v; }
    });
  });
  test('punchEase is front-loaded, filmicEase symmetric', () => {
    assert.ok(punchEase(1 / 3) > filmicEase(1 / 3) + 0.15, "front-loaded");
    assert.ok(Math.abs(filmicEase(0.5) - 0.5) < 1e-12);
    assert.ok(punchEase(0.01) < 0.002, 'starts from rest');
  });
});

describe('breathAt', () => {
  test('no breathing while settling', () => {
    assert.deepEqual(breathAt(0), { scale: 1, sway: 0 });
    assert.equal(breathAt(CINE.settleS).scale, 1);
  });
  test('shrinks the span 4-7% over 8-10 s, then holds', () => {
    const full = breathAt(CINE.settleS + CINE.breathS).scale;
    assert.ok(1 - full >= 0.04 && 1 - full <= 0.07);
    assert.equal(breathAt(60).scale, full);
    assert.ok(CINE.breathS >= 8 && CINE.breathS <= 10);
  });
  test('sway stays subtle', () => {
    for (let t = 0; t < 60; t += 0.5) assert.ok(Math.abs(breathAt(t).sway) <= CINE.swayAmp);
  });
});

describe('approach and punchOptions', () => {
  test('approach is frame-rate independent', () => {
    const one = approach(1, 0, 0.5, 2);
    const two = approach(approach(1, 0, 0.25, 2), 0, 0.25, 2);
    assert.ok(Math.abs(one - two) < 1e-12);
    assert.equal(approach(3, 1, 0, 2), 3);
  });
  test('defaults and clamps', () => {
    assert.deepEqual(punchOptions(), { zoom: 0.85, ms: 1400 });
    assert.deepEqual(punchOptions({ zoom: 0.01, ms: 1e9 }), { zoom: 0.35, ms: 6000 });
    assert.deepEqual(punchOptions({ zoom: 'x', ms: NaN }), { zoom: 0.85, ms: 1400 });
  });
});

describe('daylight', () => {
  test('t = 0 is exactly the current evening look', () => {
    const d = daylightAt(0);
    Object.keys(MOODS.evening).forEach((k) => assert.equal(d[k], MOODS.evening[k], k));
    assert.deepEqual(d.grade, GRADES.evening);
    assert.equal(d.fog, 0x1a2c45);
    assert.equal(d.glow, 1);
    assert.equal(d.late, 0);
  });
  test('t near 0 barely moves', () => {
    const d = daylightAt(0.02);
    assert.ok(Math.abs(d.hemi - MOODS.evening.hemi) < 0.001);
    assert.ok(d.late < 0.01);
  });
  test('t = 1 is a deep blue evening with more glow and city windows', () => {
    const d = daylightAt(1);
    assert.equal(d.late, 1);
    assert.ok(d.glow > 1 && d.lamp > MOODS.evening.lamp && d.hemi < MOODS.evening.hemi);
    assert.ok((d.sky & 255) > ((d.sky >> 16) & 255), 'sky is blue');
  });
  test('mid is warmer (low sun)', () => {
    const d = daylightAt(0.5);
    assert.ok(((d.moonColor >> 16) & 255) > (d.moonColor & 255));
    assert.ok(d.grade.gain[0] > d.grade.gain[2]);
  });
  test('values stay between neighbouring keys and clamp outside 0..1', () => {
    assert.deepEqual(daylightAt(-3), daylightAt(0));
    assert.deepEqual(daylightAt(7), daylightAt(1));
    assert.deepEqual(daylightAt(NaN), daylightAt(0));
    const [, mid, end] = DAYLIGHT_KEYS;
    const d = daylightAt(0.75);
    assert.ok(d.late >= mid.late && d.late <= end.late);
  });
  test('mixHex', () => {
    assert.equal(mixHex(0x000000, 0xffffff, 0.5), 0x808080);
    assert.equal(mixHex(0x123456, 0xabcdef, 0), 0x123456);
    assert.equal(mixHex(0x123456, 0xabcdef, 1), 0xabcdef);
  });
  test('createDaylight is inactive until set and eases to a new target', () => {
    const d = createDaylight();
    assert.equal(d.active, false);
    assert.equal(d.step(1), false);
    d.set(0.2);
    assert.equal(d.value, 0.2);
    d.set(1);
    assert.ok(d.step(0.5) && d.value > 0.2 && d.value < 1);
    for (let i = 0; i < 400; i++) d.step(0.1);
    assert.equal(d.value, 1);
    d.set(0.5, { instant: true });
    assert.equal(d.value, 0.5);
    d.set(null);
    assert.equal(d.active, false);
  });
});

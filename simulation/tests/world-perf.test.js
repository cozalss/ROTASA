// Frame-rate machinery of the 3D world: GPU classes, quality tiers, the
// adaptive controller and frame pacing. All pure logic, no WebGL needed.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { classifyGpu, createGpuTimer } from '../js/world/gpu.js';
import { TIERS, LOWEST, LOW_SETTING_TIER, START_TIER, tierConfig, tierCost, distinctTiers } from '../js/world/tiers.js';
import { createAdaptive } from '../js/world/adaptive.js';
import { createPacer, refreshDivisor } from '../js/world/pacing.js';

describe('classifyGpu', () => {
  const cases = [
    ['ANGLE (NVIDIA, NVIDIA GeForce RTX 4070 (0x00002709) Direct3D11 vs_5_0 ps_5_0, D3D11)', 'high'],
    ['ANGLE (NVIDIA, NVIDIA GeForce GTX 1650 Direct3D11 vs_5_0 ps_5_0, D3D11)', 'high'],
    ['ANGLE (AMD, AMD Radeon RX 6600M Direct3D11 vs_5_0 ps_5_0, D3D11)', 'high'],
    ['ANGLE (Apple, ANGLE Metal Renderer: Apple M2 Max, Unspecified Version)', 'high'],
    ['ANGLE (NVIDIA, NVIDIA GeForce MX450 Direct3D11 vs_5_0 ps_5_0, D3D11)', 'mid'],
    ['ANGLE (Intel, Intel(R) Iris(R) Xe Graphics (0x00009A49) Direct3D11 vs_5_0 ps_5_0, D3D11)', 'mid'],
    ['ANGLE (AMD, AMD Radeon(TM) Graphics (0x00001638) Direct3D11 vs_5_0 ps_5_0, D3D11)', 'mid'],
    ['ANGLE (Apple, ANGLE Metal Renderer: Apple M1, Unspecified Version)', 'mid'],
    ['Apple GPU', 'mid'],
    ['', 'mid'],
    ['ANGLE (Intel, Intel(R) UHD Graphics 620 (0x00005917) Direct3D11 vs_5_0 ps_5_0, D3D11)', 'low'],
    ['ANGLE (Intel, Intel(R) HD Graphics 520 Direct3D11 vs_5_0 ps_5_0, D3D11)', 'low'],
    ['ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)', 'low'],
    ['Mali-G52', 'mid'],
    ['Mali-T880', 'low'],
    ['Adreno (TM) 506', 'low'],
    ['Adreno (TM) 660', 'mid'],
  ];
  cases.forEach(([name, want]) => {
    test(`${want}: ${name || '(masked)'}`, () => assert.equal(classifyGpu(name), want));
  });
});

describe('createGpuTimer', () => {
  test('returns null without the timer extension', () => {
    const gl = { createQuery() {}, getExtension: () => null };
    assert.equal(createGpuTimer(gl), null);
    assert.equal(createGpuTimer(null), null);
  });

  test('reports finished queries in ms and drops disjoint frames', () => {
    const ext = { TIME_ELAPSED_EXT: 1, GPU_DISJOINT_EXT: 2 };
    let disjoint = false;
    const results = new Map();
    let id = 0;
    const gl = {
      QUERY_RESULT_AVAILABLE: 10, QUERY_RESULT: 11,
      getExtension: () => ext,
      createQuery: () => ({ id: (id += 1) }),
      beginQuery() {}, endQuery() {}, deleteQuery(q) { results.delete(q.id); },
      getQueryParameter: (q, p) => (p === 10 ? results.has(q.id) : results.get(q.id)),
      getParameter: () => disjoint,
    };
    const timer = createGpuTimer(gl);
    timer.begin(); timer.end();
    assert.equal(timer.poll(), null, 'nothing finished yet');
    results.set(1, 8.5e6);
    assert.equal(timer.poll(), 8.5);
    timer.begin(); timer.end();
    results.set(2, 3e6);
    disjoint = true;
    assert.equal(timer.poll(), null, 'disjoint results are not trusted');
  });
});

describe('tiers', () => {
  test('are ordered from most to least expensive', () => {
    TIERS.forEach((t, i) => {
      if (!i) return;
      const prev = TIERS[i - 1];
      assert.ok(t.maxDpr <= prev.maxDpr, `${t.name} resolution`);
      assert.ok(t.bloom <= prev.bloom, `${t.name} bloom`);
      assert.ok(t.shadow <= prev.shadow, `${t.name} shadow`);
      ['ssao', 'reflect', 'tilt'].forEach((k) => assert.ok(!t[k] || prev[k], `${t.name} ${k}`));
    });
  });

  test('every tier differs from the one before it on a 2x screen', () => {
    assert.deepEqual(distinctTiers(2), TIERS.map((_, i) => i));
  });

  test('a 1x screen skips tiers that only differ in resolution above 1x', () => {
    const steps = distinctTiers(1);
    assert.ok(!steps.includes(1), "'high' is 'ultra' on a 1x screen");
    assert.equal(steps[0], 0);
    assert.equal(steps[steps.length - 1], LOWEST);
  });

  test('cost falls from tier to tier, and with resolution most', () => {
    distinctTiers(2).forEach((t, i, all) => { if (i) assert.ok(tierCost(t, 2) < tierCost(all[i - 1], 2), TIERS[t].name); });
    assert.ok(tierCost(0, 2) / tierCost(1, 2) > 1.5, 'ultra at 2x draws ~1.8x the pixels of high');
  });

  test('pixel ratio is capped by the tier and never above the screen', () => {
    assert.equal(tierConfig(0, 3).pixelRatio, 2);
    assert.equal(tierConfig(1, 1).pixelRatio, 1);
    assert.equal(tierConfig(LOWEST, 1).pixelRatio, 0.7);
  });

  test('start tiers exist and the Low setting sits at low', () => {
    Object.values(START_TIER).forEach((t) => assert.ok(TIERS[t]));
    assert.equal(TIERS[LOW_SETTING_TIER].name, 'low');
    assert.equal(START_TIER.low, LOW_SETTING_TIER);
  });
});

// Feeds the controller `seconds` of frames at a fixed interval and GPU time.
function run(ctl, clock, seconds, { frame = 16.7, gpu = null } = {}) {
  const end = clock.now + seconds * 1000;
  while (clock.now < end) {
    clock.now += frame;
    ctl.sample(frame, gpu, clock.now);
  }
}

describe('createAdaptive', () => {
  const steps = [0, 2, 3, 4, 5, 6, 7];

  test('steps down while the GPU is over budget, then holds', () => {
    const clock = { now: 0 };
    const seen = [];
    const ctl = createAdaptive({ steps, start: 0, onChange: (t) => seen.push(t) });
    run(ctl, clock, 2.2, { gpu: 20 });
    assert.equal(ctl.tier, 2);
    run(ctl, clock, 2.2, { gpu: 9 });
    assert.equal(ctl.tier, 2, 'within budget: no change');
    assert.deepEqual(seen, [2]);
  });

  test('steps down on missed frames when there is no GPU timer, never up', () => {
    const clock = { now: 0 };
    const ctl = createAdaptive({ steps, start: 0 });
    run(ctl, clock, 2.2, { frame: 25 });
    assert.equal(ctl.tier, 2);
    run(ctl, clock, 30, { frame: 16.7 });
    assert.equal(ctl.tier, 2, 'without GPU times it cannot know there is headroom');
  });

  test('steps up after sustained headroom', () => {
    const clock = { now: 0 };
    const ctl = createAdaptive({ steps, start: 4 });
    run(ctl, clock, 6, { gpu: 3 });
    assert.equal(ctl.tier, 3);
  });

  test('does not try a better tier that is predicted not to fit', () => {
    const clock = { now: 0 };
    const cost = (t) => (t <= 3 ? 2 : 1);
    const ctl = createAdaptive({ steps, start: 4, cost });
    run(ctl, clock, 20, { gpu: 4 });
    assert.equal(ctl.tier, 4, '4 ms now is predicted at 10 ms one tier up (with the safety margin): no try');
    run(ctl, clock, 6, { gpu: 3 });
    assert.equal(ctl.tier, 3, '3 ms -> 7.5 ms fits');
  });

  test('a tier that was too slow is blocked, so quality does not flicker', () => {
    const clock = { now: 0 };
    const ctl = createAdaptive({ steps, start: 3 });
    run(ctl, clock, 2.2, { gpu: 14 });
    assert.equal(ctl.tier, 4);
    run(ctl, clock, 50, { gpu: 3 });
    assert.equal(ctl.tier, 4, 'tier 3 stays blocked for a while');
    run(ctl, clock, 20, { gpu: 3 });
    assert.ok(ctl.tier <= 3, 'and is tried again once the block runs out');
  });

  test('a CPU-bound slowdown only drops tiers that remove scene renders', () => {
    const clock = { now: 0 };
    const ctl = createAdaptive({ steps, start: 0, cpuFloor: 3 });
    run(ctl, clock, 10, { frame: 25, gpu: 4 });
    assert.equal(ctl.tier, 3);
    assert.equal(ctl.stats().reason, 'cpu-bound');
  });

  test('ignores pauses and the warm-up after a change', () => {
    const clock = { now: 0 };
    const ctl = createAdaptive({ steps, start: 0 });
    clock.now += 0.3 * 1000;
    ctl.sample(400, null, clock.now);
    run(ctl, clock, 0.5, { frame: 60 });
    assert.equal(ctl.tier, 0, 'still warming up');
    for (let i = 0; i < 40; i++) { clock.now += 500; ctl.sample(500, null, clock.now); }
    assert.equal(ctl.tier, 0, 'half-second gaps are pauses, not load');
  });

  test('disabled: never moves', () => {
    const clock = { now: 0 };
    const ctl = createAdaptive({ steps, start: 0 });
    ctl.setEnabled(false, 0);
    run(ctl, clock, 5, { gpu: 30, frame: 40 });
    assert.equal(ctl.tier, 0);
  });

  test('setSteps jumps to the equivalent step', () => {
    const ctl = createAdaptive({ steps, start: 0 });
    ctl.setSteps([5, 6, 7], 2, 0);
    assert.equal(ctl.tier, 5);
  });
});

describe('frame pacing', () => {
  test('divisor gives about 60 fps on common refresh rates', () => {
    const fps = (hz) => hz / refreshDivisor(1000 / hz, 60);
    assert.equal(fps(60), 60);
    assert.equal(fps(75), 75);
    assert.equal(fps(90), 90);
    assert.equal(fps(120), 60);
    assert.equal(fps(144), 72);
    assert.equal(fps(240), 60);
    assert.equal(fps(60) / refreshDivisor(1000 / 60, 30), 30, '30 fps backdrop on 60 Hz');
  });

  function simulate(hz, fps, seconds = 2) {
    const p = createPacer();
    const dt = 1000 / hz;
    let drawn = 0;
    for (let now = dt; now < seconds * 1000; now += dt) {
      p.tick(now);
      if (p.due(now, fps)) { p.rendered(now); drawn += 1; }
    }
    return drawn / seconds;
  }

  test('learns the refresh rate and renders every n-th refresh', () => {
    assert.ok(Math.abs(simulate(144, 60, 3) - 72) < 3);
    assert.ok(Math.abs(simulate(120, 60, 3) - 60) < 3);
    assert.ok(Math.abs(simulate(60, 60, 3) - 60) < 2);
    assert.ok(Math.abs(simulate(60, 30, 3) - 30) < 2);
  });
});

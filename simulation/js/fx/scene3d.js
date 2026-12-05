// Briefing hero: 18 campuses linked to one Kampüsya server, at night. One link
// is highlighted: the section whose last seat release 3.4 sold twice, again and
// again. A seat gauge above the server fills to 400 / 400, then overflows to
// 640 enrolled. Three.js (global THREE) is optional. Without it, or without
// WebGL, the same motif is drawn once on a 2D canvas. Nothing in here throws to
// the caller.
import { prefersReducedMotion } from './motion.js';
import {
  buildNetwork, seatsAt, drawGauge, mountFlatScene, CAPACITY, OVERFLOW, OVER_FROM, OVER_TO, STILL_PROGRESS,
} from './scene2d.js';
import { translate as t } from '../i18n/i18n.js';

const HEX = {
  bg: 0x060d17, ground: 0x08131f, grid: 0x14283d, gridMajor: 0x1d3a57, block: 0x10243a,
  campus: 0x8fd6cf, building: 0x1d3a57, buildingLit: 0x2b5a7a, hub: 0x3cc4b8, link: 0x2b7d86,
  packet: 0xe6edf5, hot: 0xff8a3d, alert: 0xff5a4f,
};
const LOOP_S = 16;
const ORBIT_SPEED = 0.045;
const WATCHDOG_MS = 1000;
const HOT_PACKETS = 9;
const GAUGE_STEP = 10; // repaint the gauge texture every 10 students

export function mountRouteScene(container, { onDispose } = {}) {
  if (!container) return () => {};
  let stop = () => {};
  let done = false;
  const cleanup = () => {
    if (done) return;
    done = true;
    clearInterval(watchdog);
    safely(stop);
    container.replaceChildren();
    if (onDispose) safely(onDispose);
  };
  const fallback = () => {
    safely(stop);
    container.replaceChildren();
    stop = safeFlat(container);
  };
  const watchdog = setInterval(() => { if (!container.isConnected) cleanup(); }, WATCHDOG_MS);
  const THREE = window.THREE;
  if (THREE && typeof THREE.WebGLRenderer === 'function') {
    try {
      stop = mountWebGL(container, THREE, { onDetached: cleanup, onLost: fallback });
    } catch {
      fallback();
    }
  } else {
    stop = safeFlat(container);
  }
  return cleanup;
}

/** Same scene under a name that matches the new case; the old name stays for callers. */
export const mountCampusScene = mountRouteScene;

function safely(fn) {
  try { fn(); } catch { /* cleanup must never break the screen */ }
}

function safeFlat(container) {
  try { return mountFlatScene(container); } catch { return () => {}; }
}

// ---------------------------------------------------------------- WebGL ---
function mountWebGL(container, THREE, { onDetached, onLost }) {
  const reduced = prefersReducedMotion();
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'low-power' });
  const disposables = [];
  const track = (x) => { disposables.push(x); return x; };
  try {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(HEX.bg, 1);
    const canvas = renderer.domElement;
    canvas.setAttribute('aria-hidden', 'true');
    container.append(canvas);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(HEX.bg, 0.022);
    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200);
    const net = buildNetwork();
    const glow = track(glowTexture(THREE));
    const world = buildWorld(THREE, scene, net, glow);
    const gauge = buildGauge(THREE);
    gauge.group.position.set(0, 7.0, 0);
    scene.add(gauge.group);

    let width = 0;
    let height = 0;
    const resize = () => {
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      if (w === width && h === height) return;
      width = w;
      height = h;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      // Wide heroes put the copy on the left, narrow ones at the bottom; shift the network away from it.
      if (camera.aspect > 1.25) camera.setViewOffset(w, h, -w * 0.2, 0, w, h);
      else if (camera.aspect < 0.9) camera.setViewOffset(w, h, 0, h * 0.2, w, h);
      else camera.clearViewOffset();
      camera.updateProjectionMatrix();
      if (reduced) draw(0);
    };

    let orbit = 0.9; // starts with the highlighted campus on the open (right) side
    let loopU = reduced ? STILL_PROGRESS : 0;
    const draw = (dt) => {
      orbit += dt * ORBIT_SPEED;
      loopU = (loopU + dt / LOOP_S) % 1;
      const fit = camera.aspect < 1 ? Math.pow(1 / camera.aspect, 0.55) : 1;
      const radius = 30 * fit;
      camera.position.set(Math.cos(orbit) * radius, 16.5 * fit, Math.sin(orbit) * radius);
      camera.lookAt(0, 0.8, 0);
      world.update(dt, loopU);
      gauge.update(dt, loopU, camera);
      renderer.render(scene, camera);
    };

    let raf = 0;
    let last = 0;
    let visible = true;
    let stopped = false;
    const frame = (now) => {
      raf = 0;
      if (stopped) return;
      if (!container.isConnected) { onDetached(); return; }
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      draw(dt);
      schedule();
    };
    const schedule = () => {
      if (reduced || stopped || raf || !visible || document.hidden) { if (!raf) last = 0; return; }
      raf = requestAnimationFrame(frame);
    };

    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(resize) : null;
    if (ro) ro.observe(container); else window.addEventListener('resize', resize);
    const io = typeof IntersectionObserver === 'function'
      ? new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; schedule(); })
      : null;
    if (io) io.observe(container);
    document.addEventListener('visibilitychange', schedule);
    const onContextLost = (e) => { e.preventDefault(); onLost(); };
    canvas.addEventListener('webglcontextlost', onContextLost);

    resize();
    draw(0);
    schedule();

    return () => {
      stopped = true;
      if (raf) cancelAnimationFrame(raf);
      if (ro) ro.disconnect(); else window.removeEventListener('resize', resize);
      if (io) io.disconnect();
      document.removeEventListener('visibilitychange', schedule);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      disposeAll(THREE, scene, disposables);
      renderer.dispose();
      renderer.forceContextLoss?.();
      canvas.remove();
    };
  } catch (err) {
    disposables.forEach((d) => safely(() => d.dispose()));
    renderer.dispose();
    renderer.domElement.remove();
    throw err;
  }
}

function disposeAll(THREE, scene, extra) {
  scene.traverse((obj) => {
    obj.geometry?.dispose?.();
    const mats = Array.isArray(obj.material) ? obj.material : obj.material ? [obj.material] : [];
    mats.forEach((m) => { m.map?.dispose?.(); m.dispose(); });
  });
  extra.forEach((d) => safely(() => d.dispose()));
}

function glowTexture(THREE) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.25, 'rgba(255,255,255,0.75)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

function glowPoints(THREE, glow, positions, color, size) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({
    color, size, map: glow, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  return new THREE.Points(geo, mat);
}

function textSprite(THREE, text, color) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const g = c.getContext('2d');
  g.font = '800 40px "JetBrains Mono", Consolas, monospace';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = color;
  g.fillText(t(text), 128, 34);
  const mat = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthTest: false, fog: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(3.6, 0.9, 1);
  sprite.renderOrder = 10;
  return sprite;
}

// A raised arc from the server to a campus.
function arcCurve(THREE, c) {
  const end = new THREE.Vector3(c.x, 0.35, c.z);
  const mid = new THREE.Vector3(c.x * 0.5, 1.4 + c.radius * 0.16, c.z * 0.5);
  return new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 1.05, 0), mid, end);
}

// Ground, city blocks, campuses, the server, links and data packets.
function buildWorld(THREE, scene, net, glow) {
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(140, 140), new THREE.MeshBasicMaterial({ color: HEX.ground }));
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);
  const grid = new THREE.GridHelper(80, 40, HEX.gridMajor, HEX.grid);
  grid.position.y = 0.01;
  scene.add(grid);
  scene.add(new THREE.AmbientLight(0x6a86a6, 0.55));
  const sun = new THREE.DirectionalLight(0x9cc2e6, 0.6);
  sun.position.set(-8, 14, 6);
  scene.add(sun);

  const m = new THREE.Matrix4();
  const blocks = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: HEX.block }), net.blocks.length);
  net.blocks.forEach((b, i) => {
    m.makeScale(b.w, b.h, b.d).setPosition(b.x, b.h / 2, b.z);
    blocks.setMatrixAt(i, m);
  });
  scene.add(blocks);

  // Campuses: a pale pad, a few buildings, a glow on top.
  const pads = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 0.06, 28), new THREE.MeshBasicMaterial({ color: 0x0d2233 }), net.campuses.length);
  const allBuildings = net.campuses.flatMap((c) => c.buildings.map((b) => ({ ...b, x: c.x + b.dx, z: c.z + b.dz })));
  const halls = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: HEX.building, emissive: 0x0b1d2c }), allBuildings.length);
  net.campuses.forEach((c, i) => {
    m.makeScale(1.25, 1, 1.05).setPosition(c.x, 0.03, c.z);
    pads.setMatrixAt(i, m);
  });
  allBuildings.forEach((b, i) => {
    m.makeScale(b.w, b.h, b.d).setPosition(b.x, b.h / 2 + 0.06, b.z);
    halls.setMatrixAt(i, m);
  });
  scene.add(pads, halls);
  // Lit windows: one warm glow per tall building.
  const windows = allBuildings.filter((b) => b.h > 0.8).flatMap((b) => [b.x, b.h * 0.7, b.z]);
  scene.add(glowPoints(THREE, glow, windows, 0xffcf8a, 0.55));
  const others = net.campuses.map((_, i) => i).filter((i) => i !== net.hot);
  scene.add(glowPoints(THREE, glow, others.flatMap((i) => [net.campuses[i].x, 1.35, net.campuses[i].z]), HEX.campus, 1.3));

  // The Kampüsya server: three hexagonal tiers with a slow pulse ring.
  const hubMat = new THREE.MeshLambertMaterial({ color: 0x1b4f5a, emissive: 0x0f3a40 });
  [[1.15, 0.36, 0], [0.95, 0.32, 0.36], [0.75, 0.3, 0.68]].forEach(([r, h, y]) => {
    const tier = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.94, r, h, 6), hubMat);
    tier.position.y = y + h / 2;
    scene.add(tier);
    const seam = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.96, r * 0.96, 0.03, 6), new THREE.MeshBasicMaterial({ color: HEX.hub }));
    seam.position.y = y + h - 0.02;
    scene.add(seam);
  });
  const crown = glowPoints(THREE, glow, [0, 1.15, 0], HEX.hub, 3.2);
  scene.add(crown);
  const pulse = new THREE.Mesh(new THREE.RingGeometry(1.4, 1.52, 48), new THREE.MeshBasicMaterial({ color: HEX.hub, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
  pulse.rotation.x = -Math.PI / 2;
  pulse.position.y = 0.04;
  scene.add(pulse);

  // Campus-to-campus ties on the ground, faint.
  const tiePts = net.ties.flatMap(([i, j]) => [net.campuses[i], net.campuses[j]].map((c) => new THREE.Vector3(c.x, 0.05, c.z)));
  scene.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(tiePts), new THREE.LineBasicMaterial({ color: HEX.link, transparent: true, opacity: 0.28 })));

  // Server links: thin lines, the highlighted one as a glowing tube.
  const curves = net.campuses.map((c) => arcCurve(THREE, c));
  curves.forEach((curve, i) => {
    if (i === net.hot) return;
    const geo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(48));
    scene.add(new THREE.Line(geo, new THREE.LineBasicMaterial({ color: HEX.link, transparent: true, opacity: 0.75 })));
  });
  const hotCurve = curves[net.hot];
  const hotTube = new THREE.Mesh(new THREE.TubeGeometry(hotCurve, 96, 0.06, 6, false), new THREE.MeshBasicMaterial({ color: HEX.hot }));
  scene.add(hotTube);
  const hotHalo = new THREE.Mesh(
    new THREE.TubeGeometry(hotCurve, 96, 0.16, 6, false),
    new THREE.MeshBasicMaterial({ color: HEX.alert, transparent: true, opacity: 0.12, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  scene.add(hotHalo);

  // The highlighted campus: a ring that turns red once the section is over its quota.
  const hc = net.campuses[net.hot];
  const gate = new THREE.Mesh(new THREE.RingGeometry(1.55, 1.75, 40), new THREE.MeshBasicMaterial({ color: HEX.hot, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
  gate.rotation.x = -Math.PI / 2;
  gate.position.set(hc.x, 0.07, hc.z);
  scene.add(gate);
  const beacon = glowPoints(THREE, glow, [hc.x, 1.5, hc.z], HEX.hot, 2.6);
  scene.add(beacon);
  const post = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(hc.x, 0, hc.z), new THREE.Vector3(hc.x, 2.3, hc.z)]),
    new THREE.LineBasicMaterial({ color: HEX.alert, transparent: true }),
  );
  scene.add(post);
  const tag = textSprite(THREE, 'FULL', '#ff5a4f');
  tag.position.set(hc.x, 3.0, hc.z);
  scene.add(tag);

  // Data packets: one per ordinary link, a stream on the highlighted one.
  const offsets = others.map((_, k) => (k * 0.37) % 1);
  const laps = others.map((_, k) => 3.2 + (k % 5) * 0.7);
  const packets = glowPoints(THREE, glow, new Array(others.length * 3).fill(0), HEX.packet, 0.9);
  scene.add(packets);
  const stream = glowPoints(THREE, glow, new Array(HOT_PACKETS * 3).fill(0), HEX.hot, 1.3);
  scene.add(stream);

  let time = 0;
  let flow = 0;
  const v = new THREE.Vector3();
  return {
    update(dt, loopU) {
      time += dt;
      const pos = packets.geometry.attributes.position;
      others.forEach((ci, k) => {
        curves[ci].getPoint((offsets[k] + time / laps[k]) % 1, v);
        pos.setXYZ(k, v.x, v.y, v.z);
      });
      pos.needsUpdate = true;
      const enrolled = seatsAt(loopU);
      const over = enrolled > CAPACITY;
      const full = enrolled >= CAPACITY;
      // Registrations flood the highlighted link while the section overflows.
      const rush = loopU >= OVER_FROM && loopU <= OVER_TO ? 2.6 : full ? 0.7 : 1;
      flow += dt * 0.22 * rush;
      const sp = stream.geometry.attributes.position;
      for (let i = 0; i < HOT_PACKETS; i++) {
        hotCurve.getPoint((flow + i / HOT_PACKETS) % 1, v);
        sp.setXYZ(i, v.x, v.y, v.z);
      }
      sp.needsUpdate = true;
      const flicker = over ? 0.55 + 0.45 * Math.abs(Math.sin(time * 9) * Math.sin(time * 3.1)) : 1;
      const tone = over ? HEX.alert : HEX.hot;
      stream.material.color.setHex(tone);
      beacon.material.color.setHex(tone);
      gate.material.color.setHex(tone);
      gate.material.opacity = over ? flicker : 0.55;
      hotHalo.material.opacity = over ? 0.18 + 0.3 * flicker : 0.1;
      tag.material.opacity = full ? (over ? flicker : 0.9) : 0;
      post.material.opacity = full ? 1 : 0.25;
      const wave = (time * 0.6) % 1;
      pulse.scale.setScalar(1 + wave * 1.6);
      pulse.material.opacity = 0.6 * (1 - wave);
    },
  };
}

// The seat gauge: a canvas panel billboarded above the server.
function buildGauge(THREE) {
  const group = new THREE.Group();
  const c = document.createElement('canvas');
  c.width = 640;
  c.height = 224;
  const g = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 4;
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, fog: false });
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(10.8, 3.78), mat);
  panel.renderOrder = 8;
  group.add(panel);
  let shown = -1;
  let shownFlicker = -1;
  let time = 0;
  const paint = (enrolled, flicker) => {
    g.clearRect(0, 0, c.width, c.height);
    drawGauge(g, 4, 4, c.width - 8, c.height - 8, enrolled, { flicker });
    tex.needsUpdate = true;
  };
  return {
    group,
    update(dt, loopU, camera) {
      time += dt;
      group.quaternion.copy(camera.quaternion);
      const enrolled = seatsAt(loopU);
      const step = enrolled >= OVERFLOW ? enrolled : Math.floor(enrolled / GAUGE_STEP) * GAUGE_STEP;
      // The overflow stripes pulse at about 2 Hz, in four brightness steps.
      const flicker = enrolled > CAPACITY ? Math.round((0.5 + 0.5 * Math.sin(time * 4)) * 3) / 3 : 1;
      if (step === shown && flicker === shownFlicker) return;
      shown = step;
      shownFlicker = flicker;
      paint(step, flicker);
    },
  };
}

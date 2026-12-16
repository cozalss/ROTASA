// Outside the windows: a night street with Kampüsya campus shuttle buses, a
// side alley, and distant city blocks with lit windows.
import { C } from './palette.js';
import { createMerger, canvasTexture } from './geo.js';
import { translate as t } from '../i18n/i18n.js';
import { plant } from './furniture.js';

const G = -0.5;            // street level (the office slab is raised)
const ROAD = { z0: -15.2, z1: -12.0 };
const X_MIN = -23;
const X_MAX = 15;
// Dark windows with a draw below this light up late in the evening (daylight.js).
const LATE_LIT = 0.64;
const LATE_OUT = 0.014;

function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Static street furniture goes into the shared kit; returns lamp-post positions.
export function buildStreet(kit) {
  const m = kit.m;
  m.box(-4, G, (ROAD.z0 + ROAD.z1) / 2, 38, 0.012, ROAD.z1 - ROAD.z0, C.asphalt);
  for (let x = X_MIN + 1; x < X_MAX; x += 2.2) m.box(x, G + 0.012, -13.6, 1.1, 0.004, 0.09, 0x9aa6b5);
  m.box(-4, G, -10.1, 38, 0.1, 3.8, C.sidewalk);
  for (let x = X_MIN + 0.5; x < X_MAX; x += 1.6) m.box(x, G + 0.1, -10.1, 0.02, 0.004, 3.8, 0x33445a);
  m.box(-4, G, -12.05, 38, 0.13, 0.12, C.curb);
  m.box(-4, G, -16.0, 38, 0.1, 1.6, C.sidewalk);
  m.box(-4, G, -15.25, 38, 0.13, 0.12, C.curb);
  // Side alley / parking to the left of the office.
  m.box(-17.2, G, 0.4, 9.6, 0.03, 17.2, C.ground);
  for (let z = -7; z <= 6; z += 2.6) m.box(-14.6, G + 0.03, z, 2.2, 0.004, 0.07, 0x55667a);
  m.box(-19.8, G, 0.4, 2.4, 0.06, 17.2, C.grass);
  [[-20.2, -6], [-19.6, -1.5], [-20.3, 3.2], [-19.7, 7.5]].forEach(([x, z], i) => tree(m, x, z, 1 + (i % 2) * 0.25));
  [[-6, -16.2], [2, -16.3], [9.5, -16.2], [-16.5, -16.2]].forEach(([x, z]) => tree(m, x, z, 1.1));
  [[-9, -10.6], [5.5, -10.7], [13, -10.6]].forEach(([x, z]) => tree(m, x, z, 0.9));
  bench(m, -17.6, 6.6);
  plant(kit, -12.8, 7.6, 1.0, true);
  const posts = [];
  for (let x = -18; x <= 14; x += 8) posts.push(lampPost(kit, x, -11.6));
  posts.push(lampPost(kit, -13.0, 1.5, Math.PI / 2));
  buildCity(kit);
  return posts;
}

function tree(m, x, z, s) {
  m.cyl(x, G, z, 0.08 * s, 0.9 * s, 0x4a3a2c, 6);
  m.sphere(x, G + 1.25 * s, z, 0.62 * s, 0x1f4a3e, 7);
  m.sphere(x + 0.25 * s, G + 1.6 * s, z + 0.1 * s, 0.42 * s, 0x2a5d4b, 7);
}

function bench(m, x, z) {
  m.box(x, G + 0.3, z, 1.4, 0.06, 0.45, 0x6a4f3c);
  m.box(x, G + 0.36, z - 0.2, 1.4, 0.35, 0.06, 0x6a4f3c);
  m.box(x - 0.6, G, z, 0.06, 0.3, 0.4, C.trim);
  m.box(x + 0.6, G, z, 0.06, 0.3, 0.4, C.trim);
}

function lampPost(kit, x, z, yaw = 0) {
  const f = kit.m.frame(x, G, z, yaw);
  f.cyl(0, 0, 0, 0.06, 3.0, C.trim, 8);
  f.box(0, 2.95, -0.35, 0.06, 0.06, 0.8, C.trim);
  f.box(0, 2.85, -0.7, 0.3, 0.12, 0.42, C.trim);
  const hx = x - Math.sin(yaw) * 0.7;
  const hz = z - Math.cos(yaw) * 0.7;
  kit.glow.box(hx, G + 2.83, hz, 0.24, 0.02, 0.34, 0xffd9a0);
  kit.pools.push({ x: hx, y: G + 0.02, z: hz, r: 2.6, color: 0xffb45e, tag: 'street' });
  return [hx, G + 2.8, hz];
}

function buildCity(kit) {
  const rand = seeded(2026);
  const rows = [{ z: -20.5, depth: 6, hMin: 3, hMax: 8 }, { z: -28, depth: 7, hMin: 6, hMax: 14 }];
  rows.forEach((row, ri) => {
    let x = X_MIN;
    while (x < X_MAX) {
      const w = 2.6 + rand() * 3.2;
      const h = row.hMin + rand() * (row.hMax - row.hMin);
      const color = C.building[Math.floor(rand() * C.building.length)];
      building(kit, x + w / 2, row.z, Math.min(w, X_MAX - x) - 0.3, h, row.depth, color, rand, ri);
      x += w;
    }
  });
  // Left of the alley: a few taller blocks.
  [[-24.8, -6, 9], [-24.8, 0, 6], [-24.8, 6, 11]].forEach(([x, z, h]) => building(kit, x, z, 4, h, 5.5, C.building[1], rand, 1, true));
}

function building(kit, cx, cz, w, h, d, color, rand, row, sideFacing = false) {
  if (w < 1) return;
  kit.m.box(cx, G, cz, w, h, d, color);
  kit.m.box(cx, G + h, cz, w + 0.1, 0.12, d + 0.1, 0x4a6385);
  if (rand() > 0.6) kit.m.box(cx + (rand() - 0.5) * w * 0.4, G + h + 0.12, cz, 0.8, 0.5, 0.8, 0x1a2738);
  const winW = 0.32;
  const winH = 0.42;
  const front = sideFacing ? null : cz + d / 2 + 0.01;
  const side = cx + w / 2 + 0.01;
  for (let y = G + 0.9; y < G + h - 0.5; y += 0.9) {
    if (front !== null) {
      for (let x = cx - w / 2 + 0.45; x < cx + w / 2 - 0.3; x += 0.7) windowAt(kit, x, y, front, 'z', rand, row);
    }
    for (let z = cz - d / 2 + 0.45; z < cz + d / 2 - 0.3; z += 0.75) windowAt(kit, side, y, z, 'x', rand, row);
  }
  function windowAt(k, x, y, z, axis, r) {
    const lit = r();
    if (lit > 0.42) {
      k.m.box(x, y, z, axis === 'z' ? winW : 0.02, winH, axis === 'z' ? 0.02 : winW, 0x0e1825);
      // Some dark windows light up later in the evening (hidden until then).
      if (lit < LATE_LIT) {
        const late = lit < 0.54 ? C.windowWarm : C.windowCool;
        k.late.box(axis === 'x' ? x + LATE_OUT : x, y, axis === 'z' ? z + LATE_OUT : z, axis === 'z' ? winW : 0.02, winH, axis === 'z' ? 0.02 : winW, dim(late, row ? 0.55 : 0.8));
      }
      return;
    }
    const warm = lit < 0.3 ? C.windowWarm : C.windowCool;
    k.glow.box(x, y, z, axis === 'z' ? winW : 0.02, winH, axis === 'z' ? 0.02 : winW, dim(warm, row ? 0.55 : 0.8));
  }
}

function dim(hex, f) {
  const r = ((hex >> 16) & 255) * f;
  const g = ((hex >> 8) & 255) * f;
  const b = (hex & 255) * f;
  return (r << 16) | (g << 8) | b;
}

// ----------------------------------------------------------- shuttle buses ---
// Bus-local frame: +x is forward, y up, z to the bus's left. Units before scaling.
const BUS = { half: 1.8, width: 1.12, floor: 0.18 };
// Light positions [x, y, z]; weather.js reads these for the wet-road streaks.
export const BUS_LIGHTS = {
  head: [[BUS.half + 0.02, 0.34, 0.38], [BUS.half + 0.02, 0.34, -0.38]],
  tail: [[-BUS.half - 0.02, 0.42, 0.42], [-BUS.half - 0.02, 0.42, -0.42]],
};

export function createTraffic(THREE, parent, glowTex) {
  const body = createMerger(THREE);
  busBody(body);
  const lights = createMerger(THREE);
  busLights(lights);
  const bodyMesh = body.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.1 }), { castShadow: false, receiveShadow: false });
  const lightMesh = lights.mesh(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), { castShadow: false, receiveShadow: false });
  body.dispose();
  lights.dispose();
  const sign = destinationSign(THREE);
  const beamGeo = new THREE.PlaneGeometry(3.2, 1.8);
  beamGeo.rotateX(-Math.PI / 2);
  beamGeo.translate(BUS.half + 1.6, 0.02, 0);
  const beamMat = new THREE.MeshBasicMaterial({
    map: glowTex, color: 0xffe2b0, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
  });
  const lanes = [
    { z: -12.9, dir: 1, speed: 3.2, offsets: [0, 0.45] },
    { z: -14.3, dir: -1, speed: 2.6, offsets: [0.2, 0.7] },
  ];
  const buses = [];
  lanes.forEach((lane) => lane.offsets.forEach((o) => {
    const g = new THREE.Group();
    const b = new THREE.Mesh(bodyMesh.geometry, bodyMesh.material);
    const l = new THREE.Mesh(lightMesh.geometry, lightMesh.material);
    const beam = new THREE.Mesh(beamGeo, beamMat);
    g.add(b, l, beam, ...sign.meshes());
    g.rotation.y = lane.dir > 0 ? 0 : Math.PI;
    g.position.set(0, G + 0.01, lane.z);
    g.userData.size = 0.74;
    parent.add(g);
    buses.push({ g, lane, u: o });
  }));
  const span = X_MAX - X_MIN;
  return {
    groups: buses.map((v) => v.g),
    update(dt) {
      buses.forEach((v) => {
        v.u = (v.u + (dt * v.lane.speed) / span) % 1;
        const x = v.lane.dir > 0 ? X_MIN + v.u * span : X_MAX - v.u * span;
        const edge = Math.min(x - X_MIN, X_MAX - x);
        v.g.position.x = x;
        v.g.scale.setScalar(v.g.userData.size * Math.max(0.001, Math.min(1, edge / 1.2)));
      });
    },
    dispose() {
      bodyMesh.geometry.dispose();
      bodyMesh.material.dispose();
      lightMesh.geometry.dispose();
      lightMesh.material.dispose();
      sign.dispose();
      beamGeo.dispose();
      beamMat.dispose();
    },
  };
}

// A long box body: cream skirt, teal belt line, a dark window band with white
// pillars, a roof with an air-conditioning pod, bumpers and four wheels.
function busBody(m) {
  const { half, width, floor } = BUS;
  const len = half * 2;
  const side = width / 2;
  m.box(0, floor, 0, len, 0.56, width, C.busBody);
  m.box(0, floor + 0.3, 0, len + 0.01, 0.1, width + 0.01, C.busStripe);
  m.box(0, floor + 0.56, 0, len - 0.04, 0.42, width - 0.02, C.busGlass);
  m.box(0, floor + 0.98, 0, len, 0.1, width, C.busBody);
  m.box(0.05, floor + 1.08, 0, len - 0.16, 0.04, width - 0.1, C.busRoof);
  m.box(-0.35, floor + 1.12, 0, 1.05, 0.12, 0.72, C.busRoof);
  // Window pillars on both sides (the side windows themselves are lit, in busLights).
  for (let x = -half + 0.08; x <= half - 0.5; x += 0.56) {
    [side + 0.006, -side - 0.006].forEach((z) => m.box(x, floor + 0.56, z, 0.07, 0.42, 0.012, C.busBody));
  }
  // Front: windscreen, sign housing, bumper. Rear: window and bumper.
  m.box(half - 0.01, floor + 0.5, 0, 0.03, 0.46, width - 0.12, C.busGlass);
  m.box(half - 0.01, floor + 0.98, 0, 0.04, 0.16, width - 0.14, 0x0a0f15);
  m.box(half - 0.06, 0.1, 0, 0.16, 0.14, width + 0.02, C.trim);
  m.box(-half + 0.06, 0.1, 0, 0.16, 0.14, width + 0.02, C.trim);
  m.box(-half + 0.01, floor + 0.6, 0, 0.03, 0.3, width - 0.3, C.busGlass);
  // Wheel arches and wheels.
  [-half + 0.62, half - 0.68].forEach((x) => {
    [side, -side].forEach((z) => {
      m.box(x, 0.02, z, 0.5, 0.3, 0.02, 0x0b1118);
      m.cyl(x, 0.19, z * 0.92, 0.19, 0.16, C.tyre, 12, { x: Math.PI / 2 });
      m.cyl(x, 0.19, z * 0.99, 0.09, 0.02, C.metal, 10, { x: Math.PI / 2 });
    });
  });
}

// Unlit parts: warm interior behind the side windows, the door, head and tail lights.
function busLights(l) {
  const { half, width, floor } = BUS;
  const side = width / 2 + 0.002;
  [side, -side].forEach((z) => l.box(-0.12, floor + 0.6, z, half * 2 - 0.62, 0.34, 0.004, C.busWindow));
  // Door on the right-hand (-z) side, near the front: a lit, full-height panel.
  l.box(half - 0.36, 0.12, -side - 0.002, 0.42, 0.86, 0.004, C.busWindow);
  BUS_LIGHTS.head.forEach(([x, y, z]) => l.box(x - 0.02, y - 0.05, z, 0.04, 0.1, 0.18, C.headlight));
  BUS_LIGHTS.tail.forEach(([x, y, z]) => l.box(x + 0.02, y - 0.06, z, 0.03, 0.14, 0.1, C.taillight));
}

// The amber LED destination sign, "KAMPÜS", on the front and on both sides.
function destinationSign(THREE) {
  const { half, width, floor } = BUS;
  const tex = canvasTexture(THREE, 256, 48, paintSign);
  const mat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
  const front = new THREE.PlaneGeometry(width - 0.2, 0.13);
  const side = new THREE.PlaneGeometry(0.8, 0.12);
  const place = [
    [front, half + 0.012, floor + 1.06, 0, Math.PI / 2],
    [side, half - 0.62, floor + 1.035, width / 2 + 0.008, 0],
    [side, half - 0.62, floor + 1.035, -width / 2 - 0.008, Math.PI],
  ];
  return {
    meshes: () => place.map(([geo, x, y, z, yaw]) => {
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, y, z);
      mesh.rotation.y = yaw;
      return mesh;
    }),
    dispose() {
      front.dispose();
      side.dispose();
      tex.dispose();
      mat.dispose();
    },
  };
}

function paintSign(g, w, h) {
  g.fillStyle = '#050608';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#ffb45e';
  g.fillRect(6, 7, 40, h - 14);
  g.font = `800 ${Math.round(h * 0.5)}px 'JetBrains Mono', Consolas, monospace`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#050608';
  g.fillText('18', 26, h / 2 + 1);
  g.shadowColor = 'rgba(255,180,94,0.9)';
  g.shadowBlur = 8;
  g.fillStyle = '#ffc46e';
  g.font = `800 ${Math.round(h * 0.62)}px 'Public Sans', 'Segoe UI', system-ui, sans-serif`;
  g.fillText(t('KAMPÜS'), (w + 46) / 2, h / 2 + 1);
  g.shadowBlur = 0;
  // Dot-matrix look: dark gaps between the LED rows.
  g.fillStyle = 'rgba(5,6,8,0.45)';
  for (let y = 0; y < h; y += 3) g.fillRect(0, y, w, 1);
}

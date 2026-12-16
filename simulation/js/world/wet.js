// Wet street: a planar reflection of the night city on the road and the
// pavements (quality tiers with reflect: true, see tiers.js).
//
// The scene is rendered once more per frame, from the camera mirrored in the
// street plane, into a half-resolution target. The near plane of that mirrored
// camera is made oblique (Lengyel's trick, in the general form that also works
// for the orthographic diorama camera) so nothing below the street leaks in.
// Thin overlay quads on the road and the pavements then sample it through a
// projective texture matrix:
//   puddles   world-space value noise, near-mirror with rain ripples
//   asphalt   damp, the reflection smeared along the screen vertical (the
//             long streaks wet tarmac shows under lights)
// The overlay is premultiplied: it darkens the ground a little inside puddles
// and adds the reflection, so it never washes the street out.
// Nothing here runs when disabled: the overlay is hidden and no extra pass is drawn.

const G = -0.5;
const PLANE_Y = G + 0.012;     // top of the asphalt
const SCALE = 0.5;             // reflection resolution vs. the drawing buffer
const CLIP_BIAS = 0.004;       // world units: the clip plane sits this far below the street
const FOG_PUSH = 30;           // world units added to the fog range for the mirrored view
// Overlay rectangles [x0, x1, z0, z1, y, wetness]: road, near and far pavement, alley.
const AREAS = [
  [-23, 15, -15.2, -12.0, G + 0.0135, 1.0],
  [-23, 15, -12.0, -8.25, G + 0.101, 0.4],
  [-23, 15, -16.8, -15.31, G + 0.101, 0.4],
  [-22, -12.45, -8.25, 9, G + 0.031, 0.7],
];
const MOOD_WET = { evening: 1, outage: 1, 'after-bad': 1, 'after-good': 0.5 };

const VERT = /* glsl */`
uniform mat4 textureMatrix;
attribute float aWet;
varying vec4 vRefl;
varying vec2 vXZ;
varying float vWet;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vXZ = wp.xz;
  vWet = aWet;
  vRefl = textureMatrix * wp;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

const FRAG = /* glsl */`
uniform sampler2D tRefl;
uniform vec2 texel;
uniform float strength;
uniform float wetness;
uniform float time;
uniform float ripple;
varying vec4 vRefl;
varying vec2 vXZ;
varying float vWet;

float hash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
// Expanding rings, one drop per cell and cycle; returns a uv push.
vec2 ripples(vec2 p) {
  vec2 cell = floor(p);
  vec2 f = fract(p) - 0.5;
  float seed = hash(cell);
  float ph = fract(time * 0.85 + seed);
  vec2 c = vec2(hash(cell + 7.1), hash(cell + 3.7)) * 0.5 - 0.25;
  vec2 d = f - c;
  float r = length(d);
  float front = ph * 0.45;
  float ring = sin((r - front) * 70.0) * smoothstep(0.06, 0.0, abs(r - front)) * (1.0 - ph);
  return d / max(r, 0.001) * ring;
}

void main() {
  float n = noise(vXZ * 0.42) * 0.62 + noise(vXZ * 1.3 + 17.0) * 0.38;
  float puddle = smoothstep(0.56, 0.64, n) * step(0.9, vWet) * wetness;
  vec2 uv = vRefl.xy / vRefl.w;
  uv += ripples(vXZ * 2.2) * texel * 5.0 * ripple * puddle;
  // Damp tarmac smears the reflection vertically; puddles keep it sharp.
  float spread = mix(7.0, 0.6, puddle) * texel.y;
  vec3 c = texture2D(tRefl, uv).rgb * 0.26;
  c += (texture2D(tRefl, uv + vec2(0.0, spread)).rgb + texture2D(tRefl, uv - vec2(0.0, spread)).rgb) * 0.21;
  c += (texture2D(tRefl, uv + vec2(0.0, spread * 2.6)).rgb + texture2D(tRefl, uv - vec2(0.0, spread * 2.6)).rgb) * 0.16;
  float grit = 0.75 + 0.25 * noise(vXZ * 9.0);
  float k = strength * vWet * mix(0.32 * wetness * grit, 0.95, puddle);
  gl_FragColor = linearToOutputTexel(vec4(c * k, puddle * 0.35));
}`;

function overlayGeometry(THREE) {
  const pos = [];
  const wet = [];
  const idx = [];
  AREAS.forEach(([x0, x1, z0, z1, y, w], i) => {
    pos.push(x0, y, z1, x1, y, z1, x1, y, z0, x0, y, z0);
    wet.push(w, w, w, w);
    const b = i * 4;
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aWet', new THREE.Float32BufferAttribute(wet, 1));
  geo.setIndex(idx);
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

export function createWetStreet(THREE, scene, renderer, camera, { hide = () => [] } = {}) {
  const isGL2 = renderer.capabilities.isWebGL2;
  const target = new THREE.WebGLRenderTarget(2, 2, {
    type: isGL2 ? THREE.HalfFloatType : THREE.UnsignedByteType,
    format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
  });
  target.texture.generateMipmaps = false;
  const textureMatrix = new THREE.Matrix4();
  const material = new THREE.ShaderMaterial({
    uniforms: {
      tRefl: { value: target.texture },
      textureMatrix: { value: textureMatrix },
      texel: { value: new THREE.Vector2(0.5, 0.5) },
      strength: { value: 0.9 },
      wetness: { value: 1 },
      time: { value: 0 },
      ripple: { value: 1 },
    },
    vertexShader: VERT,
    fragmentShader: FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const mesh = new THREE.Mesh(overlayGeometry(THREE), material);
  mesh.name = 'wet-street';
  mesh.renderOrder = 2;
  mesh.userData.noAO = true;
  mesh.visible = false;
  mesh.matrixAutoUpdate = false;
  scene.add(mesh);

  const mirror = new THREE.OrthographicCamera();
  const size = new THREE.Vector2();
  const frustum = new THREE.Frustum();
  const projView = new THREE.Matrix4();
  const box = new THREE.Box3().copy(mesh.geometry.boundingBox);
  const normal = new THREE.Vector3(0, 1, 0);
  const plane = new THREE.Plane();
  const clip = new THREE.Vector4();
  const q = new THREE.Vector4();
  const rot = new THREE.Matrix4();
  const v = new THREE.Vector3();
  const up = new THREE.Vector3();
  const bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  const s = { enabled: false, wet: 1, raining: true };

  const reflectY = (p) => { p.y = 2 * PLANE_Y - p.y; return p; };

  function placeMirror() {
    camera.updateMatrixWorld();
    rot.extractRotation(camera.matrixWorld);
    mirror.position.setFromMatrixPosition(camera.matrixWorld);
    reflectY(mirror.position);
    v.set(0, 0, -1).applyMatrix4(rot).add(camera.position);
    reflectY(v);
    up.set(0, 1, 0).applyMatrix4(rot);
    up.y = -up.y;
    mirror.up.copy(up);
    mirror.lookAt(v);
    mirror.left = camera.left; mirror.right = camera.right; mirror.top = camera.top; mirror.bottom = camera.bottom;
    mirror.near = camera.near; mirror.far = camera.far;
    mirror.updateMatrixWorld();
    mirror.projectionMatrix.copy(camera.projectionMatrix);
    mirror.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    textureMatrix.copy(bias).multiply(mirror.projectionMatrix).multiply(mirror.matrixWorldInverse);
    // Oblique near plane = the street plane, in mirror-camera space.
    plane.setFromNormalAndCoplanarPoint(normal, v.set(0, PLANE_Y - CLIP_BIAS, 0)).applyMatrix4(mirror.matrixWorldInverse);
    clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    q.set(Math.sign(clip.x), Math.sign(clip.y), 1, 1).applyMatrix4(mirror.projectionMatrixInverse);
    const dq = clip.dot(q);
    if (Math.abs(dq) < 1e-9) return false;
    clip.multiplyScalar(2 / dq);
    const e = mirror.projectionMatrix.elements;
    // Row 3 = clip - row 4 (row 4 of an orthographic projection is 0 0 0 1).
    e[2] = clip.x - e[3];
    e[6] = clip.y - e[7];
    e[10] = clip.z - e[11];
    e[14] = clip.w - e[15];
    return true;
  }

  function inView() {
    projView.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(projView);
    return frustum.intersectsBox(box);
  }

  function resizeTarget() {
    renderer.getDrawingBufferSize(size);
    const w = Math.max(1, Math.round(size.x * SCALE));
    const h = Math.max(1, Math.round(size.y * SCALE));
    if (target.width !== w || target.height !== h) target.setSize(w, h);
    material.uniforms.texel.value.set(1 / w, 1 / h);
  }

  function renderReflection() {
    const hidden = [mesh, ...hide()].filter((o) => o && o.visible);
    hidden.forEach((o) => { o.visible = false; });
    // The mirrored path is longer than the camera distance the fog is tuned
    // for; push the fog out (uniforms only, no recompilation).
    const fog = scene.fog;
    const fogRange = fog ? [fog.near, fog.far] : null;
    if (fog) { fog.near += FOG_PUSH; fog.far += FOG_PUSH; }
    const prevTarget = renderer.getRenderTarget();
    const prevShadow = renderer.shadowMap.needsUpdate;
    renderer.shadowMap.needsUpdate = false;
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(scene, mirror);
    renderer.setRenderTarget(prevTarget);
    renderer.shadowMap.needsUpdate = prevShadow;
    if (fog) [fog.near, fog.far] = fogRange;
    hidden.forEach((o) => { o.visible = true; });
  }

  return {
    mesh,
    setEnabled(on) {
      s.enabled = Boolean(on);
      if (!s.enabled) mesh.visible = false;
    },
    get enabled() { return s.enabled; },
    setMood(id, raining) {
      s.wet = MOOD_WET[id] ?? 1;
      s.raining = Boolean(raining);
      material.uniforms.wetness.value = s.wet;
    },
    // Once per rendered frame, before the main render. still: reduced motion.
    update(t, still) {
      if (!s.enabled) return;
      mesh.visible = inView();
      if (!mesh.visible) return;
      material.uniforms.time.value = t;
      material.uniforms.ripple.value = s.raining && !still ? 1 : 0;
      resizeTarget();
      if (placeMirror()) renderReflection();
    },
    dispose() {
      scene.remove(mesh);
      mesh.geometry.dispose();
      material.dispose();
      target.dispose();
    },
  };
}

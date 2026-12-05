// Floor detail for the merged office mesh: carpet tiles and, in the CTO's
// office, wooden planks, both procedural in world space (no textures). It only
// touches up-facing fragments at office floor height inside the office
// footprint, so walls, furniture, rugs and the street keep their flat colours.
// Seams are antialiased with screen-space derivatives so they never shimmer.
// A uniform switches it off on the 'low' quality tier (no recompilation).

const TILE = 0.8;            // carpet tile size in world units
const PLANK = [1.2, 0.2];    // plank length and width

const VERT_PARS = /* glsl */`
varying vec3 vFloorPos;
varying float vFloorUp;
`;
const VERT_MAIN = /* glsl */`
vFloorPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
vFloorUp = normalize((modelMatrix * vec4(objectNormal, 0.0)).xyz).y;
`;

const FRAG_PARS = /* glsl */`
uniform float floorDetail;
varying vec3 vFloorPos;
varying float vFloorUp;
float floorHash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
// 1 on a seam of the unit grid, 0 inside a cell; about one pixel wide at any zoom.
float floorSeam(vec2 q) {
  vec2 f = fract(q);
  vec2 d = min(f, 1.0 - f) / max(fwidth(q), vec2(1e-4));
  return 1.0 - smoothstep(0.4, 1.4, min(d.x, d.y));
}
float floorShade(vec2 p) {
  bool wood = p.x < -7.2 && p.y < -3.6;
  if (wood) {
    vec2 q = p / vec2(${PLANK[0].toFixed(2)}, ${PLANK[1].toFixed(2)});
    q.x += floorHash(vec2(floor(q.y), 3.0)) * 0.9;
    vec2 id = floor(q);
    float grain = 0.04 * sin(q.y * 6.2832 * 3.0 + floorHash(id) * 6.0 + q.x * 0.7);
    return 0.88 + 0.22 * floorHash(id) + grain - 0.3 * floorSeam(q);
  }
  vec2 q = p / ${TILE.toFixed(2)};
  vec2 id = floor(q);
  float quarter = mod(id.x + id.y, 2.0) * 0.045;
  return 0.94 + 0.1 * floorHash(id) + quarter - 0.18 * floorSeam(q);
}
`;
const FRAG_MAIN = /* glsl */`
#include <color_fragment>
if (floorDetail > 0.5 && vFloorUp > 0.9 && vFloorPos.y > -0.005 && vFloorPos.y < 0.011
    && abs(vFloorPos.x) < 12.2 && abs(vFloorPos.z) < 8.2) {
  diffuseColor.rgb *= floorShade(vFloorPos.xz);
}
`;

export function createFloorDetail(THREE, material) {
  const uniform = { value: 1 };
  material.extensions = { ...(material.extensions || {}), derivatives: true };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.floorDetail = uniform;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${VERT_PARS}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${VERT_MAIN}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAG_PARS}`)
      .replace('#include <color_fragment>', FRAG_MAIN);
  };
  material.customProgramCacheKey = () => 'office-floor-detail';
  material.needsUpdate = true;
  return {
    setQuality(q) { uniform.value = q === 'low' ? 0 : 1; },
    get active() { return uniform.value > 0.5; },
    dispose() {
      uniform.value = 0;
    },
  };
}

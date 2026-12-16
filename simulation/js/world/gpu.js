// What the GPU can do, measured rather than guessed:
//   classifyGpu   sorts the WebGL renderer string into 'low' | 'mid' | 'high'
//                 to pick the quality tier the world starts at (the adaptive
//                 controller corrects it within seconds).
//   createGpuTimer wraps EXT_disjoint_timer_query_webgl2 to report how long the
//                 GPU really spent on a frame; null where the extension is missing.

const LOW = [
  /swiftshader|llvmpipe|softpipe|software|basic render/i,
  /intel.*\bhd graphics\b/i,
  /intel.*\buhd graphics\b/i,
  /\bmali-(?:[0-9]|t)/i,
  /adreno.*\b[3-5]\d\d\b/i,
  /powervr|videocore/i,
];
const HIGH = [
  /nvidia|geforce|quadro|\brtx\b|\bgtx\b/i,
  /radeon.*\b(?:rx|pro)\b/i,
  /\barc\(tm\) a\d|\barc a\d/i,
  /apple m\d (?:pro|max|ultra)/i,
];
// Entry-level discrete chips that fill pixels like an integrated GPU.
const HIGH_BUT_MID = [/geforce mx\s?\d/i, /\bmx\d{3}\b/i];

/** Sorts a WebGL renderer string into 'low' | 'mid' | 'high'. Unknown or masked GPUs are 'mid'. */
export function classifyGpu(renderer) {
  const s = String(renderer || '');
  if (!s) return 'mid';
  if (HIGH_BUT_MID.some((r) => r.test(s))) return 'mid';
  if (HIGH.some((r) => r.test(s))) return 'high';
  if (LOW.some((r) => r.test(s))) return 'low';
  return 'mid';
}

/** The unmasked renderer string of a WebGL context ('' when the browser hides it). */
export function rendererName(gl) {
  try {
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    return String(gl.getParameter(dbg ? dbg.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '');
  } catch {
    return '';
  }
}

const MAX_PENDING = 4;

/**
 * GPU time per frame from timer queries. begin()/end() bracket a frame's GL
 * work; poll() returns the newest finished result in ms (null if none yet).
 * Results arrive a few frames late, and frames hit by a GPU disjoint (power
 * state change, context switch) are dropped.
 */
export function createGpuTimer(gl) {
  const ext = typeof gl?.createQuery === 'function' ? gl.getExtension('EXT_disjoint_timer_query_webgl2') : null;
  if (!ext) return null;
  const pending = [];
  let active = null;

  return {
    begin() {
      if (active || pending.length >= MAX_PENDING) return;
      active = gl.createQuery();
      gl.beginQuery(ext.TIME_ELAPSED_EXT, active);
    },
    end() {
      if (!active) return;
      gl.endQuery(ext.TIME_ELAPSED_EXT);
      pending.push(active);
      active = null;
    },
    poll() {
      let ms = null;
      while (pending.length && gl.getQueryParameter(pending[0], gl.QUERY_RESULT_AVAILABLE)) {
        const q = pending.shift();
        const ns = gl.getQueryParameter(q, gl.QUERY_RESULT);
        gl.deleteQuery(q);
        if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) ms = ns / 1e6;
      }
      return ms;
    },
    dispose() {
      if (active) { gl.endQuery(ext.TIME_ELAPSED_EXT); gl.deleteQuery(active); active = null; }
      pending.splice(0).forEach((q) => gl.deleteQuery(q));
    },
  };
}

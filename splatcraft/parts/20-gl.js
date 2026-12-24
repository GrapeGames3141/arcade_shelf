/* =========================================================================
   The graphics card: context, programs that build in the background, one
   shared block of per-frame numbers, targets, and the painted textures.
   ========================================================================= */
const canvas = document.getElementById('c');
let gl = null, GLX = {}, SOFT = false, HDRF = true;
const GLT = { fails: 0, lost: false };
function openGL() {
  const a = { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false };
  try { gl = canvas.getContext('webgl2', a); } catch (e) { gl = null; }
  if (!gl) return false;
  GLX.cbf = gl.getExtension('EXT_color_buffer_float'); GLX.hf = gl.getExtension('EXT_color_buffer_half_float'); GLX.lin = gl.getExtension('OES_texture_float_linear'); GLX.aniso = gl.getExtension('EXT_texture_filter_anisotropic'); GLX.par = gl.getExtension('KHR_parallel_shader_compile');
  HDRF = !!(GLX.cbf || GLX.hf);
  const dbg = gl.getExtension('WEBGL_debug_renderer_info'); GLX.name = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : ''; SOFT = /swiftshader|llvmpipe|basic render|software/i.test(GLX.name);
  GLX.maxS = Math.min(gl.getParameter(gl.MAX_SAMPLES), 4);
  return true;
}

/* ---- the shared block: every program sees the same names ---- */
const FB = [['uVP', 16], ['uIVP', 16], ['uS0', 16], ['uS1', 16], ['uS2', 16], ['uCam', 4], ['uSun', 4], ['uSunC', 4], ['uAmbT', 4], ['uAmbH', 4], ['uZen', 4], ['uHor', 4], ['uGlow', 4], ['uCave', 4], ['uLVc', 4], ['uLVs', 4], ['uWind', 4], ['uMisc', 4], ['uRes', 4], ['uShR', 4], ['uMoon', 4], ['uRight', 4], ['uUp', 4], ['uPush', 4, 8], ['uPL', 4, 8], ['uPC', 4, 8]];
const FBO_ = {}; let fbSize = 0; for (const [n, s, c] of FB) { FBO_[n] = fbSize; fbSize += s * (c || 1); }
const FRAME = new Float32Array(fbSize);
const FRAME_GLSL = 'layout(std140) uniform Frame {\n' + FB.map(([n, s, c]) => (s === 16 ? 'mat4 ' : 'vec4 ') + n + (c ? '[' + c + ']' : '') + ';').join('\n') + '\n};\n';
const setF = (n, v, i) => FRAME.set(v, FBO_[n] + (i || 0) * 4);
let frameBuf = null;

/* fixed texture units, so two kinds of sampler never share one */
const UNIT_ = { uShadow: 0, uDetail: 1, uLight: 2, uLeaf: 3, uT0: 4, uT1: 5, uT2: 6, uD0: 7, uMask: 8, uNoise: 9, uIcon: 10 };
const PROGS = {}, PLIST = [];
function prog(name, vs, fs, o) { PLIST.push({ name, vs, fs, o: o || {} }); }
const HEAD = '#version 300 es\nprecision highp float; precision highp int; precision highp sampler2DArray; precision highp sampler3D; precision highp sampler2DShadow; precision highp sampler2DArrayShadow;\n';
function startPrograms() {
  frameBuf = gl.createBuffer(); gl.bindBuffer(gl.UNIFORM_BUFFER, frameBuf); gl.bufferData(gl.UNIFORM_BUFFER, FRAME.byteLength, gl.DYNAMIC_DRAW); gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, frameBuf);
  for (const q of PLIST) {
    const p = gl.createProgram(); q.sh = [];
    for (const [t, src] of [[gl.VERTEX_SHADER, q.vs], [gl.FRAGMENT_SHADER, q.fs]]) { const s = gl.createShader(t); gl.shaderSource(s, HEAD + (q.o.def || '') + src); gl.compileShader(s); gl.attachShader(p, s); q.sh.push(s); }
    gl.linkProgram(p); q.p = p;
  }
}
function finishPrograms() {                              // returns how many are still building; never waits when the browser can tell
  let left = 0;
  for (const q of PLIST) {
    if (q.done) continue; if (GLX.par && !gl.getProgramParameter(q.p, GLX.par.COMPLETION_STATUS_KHR)) { left++; continue; }
    if (!gl.getProgramParameter(q.p, gl.LINK_STATUS)) { const log = q.sh.map(s => gl.getShaderInfoLog(s)).join('\n') + '\n' + gl.getProgramInfoLog(q.p); console.error('shader ' + q.name + ' failed: ' + log); q.done = true; q.bad = true; GLT.fails++; continue; }
    const u = {}, n = gl.getProgramParameter(q.p, gl.ACTIVE_UNIFORMS); gl.useProgram(q.p);
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(q.p, i), nm = a.name.replace(/\[0\]$/, ''), l = gl.getUniformLocation(q.p, a.name); if (l) { u[nm] = l; if (UNIT_[nm] !== undefined) gl.uniform1i(l, UNIT_[nm]); } }
    const b = gl.getUniformBlockIndex(q.p, 'Frame'); if (b !== gl.INVALID_INDEX) gl.uniformBlockBinding(q.p, b, 0);
    q.sh.forEach(s => gl.deleteShader(s)); q.done = true; PROGS[q.name] = { p: q.p, u }; if (!GLX.par) break;
  }
  return PLIST.filter(q => !q.done).length || left;
}
let curP = null;
function use(name) { const p = PROGS[name]; if (!p) return null; if (curP !== p) { gl.useProgram(p.p); curP = p; } return p.u; }
function uploadFrame() { gl.bindBuffer(gl.UNIFORM_BUFFER, frameBuf); gl.bufferSubData(gl.UNIFORM_BUFFER, 0, FRAME); }
function bindT(unit, target, tex) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(target, tex); }

function mkTex(w, h, ifmt, fmt, type, filt, data) { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + 15); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, ifmt, w, h, 0, fmt, type, data || null); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filt); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filt); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; }
function mkFbo(col, dep, layer) { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); if (col) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, col, 0); if (dep) { if (layer !== undefined) gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, dep, 0, layer); else gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, dep, 0); } if (!col) { gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); } return f; }

let emptyVao = null;
function tri3() { if (!emptyVao) emptyVao = gl.createVertexArray(); gl.bindVertexArray(emptyVao); gl.drawArrays(gl.TRIANGLES, 0, 3); }

/* a vertex layout: [location, size, type, normalised, offset, isInt] */
function mkVao(sets, ibo) {
  const v = gl.createVertexArray(); gl.bindVertexArray(v);
  for (const s of sets) { gl.bindBuffer(gl.ARRAY_BUFFER, s.buf); for (const [l, n, t, nm, off, isInt] of s.at) { gl.enableVertexAttribArray(l); if (isInt) gl.vertexAttribIPointer(l, n, t, s.stride, off + (s.base || 0)); else gl.vertexAttribPointer(l, n, t, nm, s.stride, off + (s.base || 0)); gl.vertexAttribDivisor(l, s.div || 0); } }
  if (ibo) gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo); gl.bindVertexArray(null); return v;
}
function mkBuf(data, target, usage) { const b = gl.createBuffer(); target = target || gl.ARRAY_BUFFER; if (target === gl.ELEMENT_ARRAY_BUFFER) gl.bindVertexArray(null); gl.bindBuffer(target, b); gl.bufferData(target, data, usage || gl.STATIC_DRAW); return b; }

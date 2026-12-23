// WebGL2 core: context, uniform blocks, programs, meshes, render targets.
const canvas = document.getElementById('gl');
const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: TEST });
// When 3D is unavailable or the graphics card resets: come back by ourselves on a lighter setting, and after two tries say what helps.
function glTrouble(lost) {
  const b = document.getElementById('boot'), n = (+SAVE.get('resets', 0) || 0) + (lost ? 1 : 0), show = (h, t, btn, low) => { b.classList.remove('hidden'); b.innerHTML = `<b class="tr"></b><p class="tr"></p>`; b.children[0].textContent = h; b.children[1].textContent = t; if (!btn) return; const k = document.createElement('button'); k.className = 'go'; k.textContent = btn; k.onclick = () => { SAVE.del('resets'); if (low) SAVE.set('quality', 0); location.reload(); }; b.appendChild(k); };
  if (!lost) { show('3D graphics are off right now', 'The game needs WebGL2, and this browser is not offering it. If your graphics card has just reset, that is normal for a while: close every window of the browser, open it again and come back. If that is not enough, restart the computer. A current Chrome, Edge, Firefox or Safari all work.', 'TRY AGAIN'); return; }
  SAVE.set('resets', n); if (n > 2) { show('The graphics card keeps resetting', 'Close every window of the browser and open it again, or restart the computer. Then try once more on the lightest setting. Your last checkpoint is safe.', 'TRY ON LOW', true); return; }
  SAVE.set('quality', Math.max(0, QI - 1)); show('The graphics card reset', 'Starting again on a lighter setting. Your last checkpoint is safe.'); let went = false; const go = () => { if (!went) { went = true; location.reload(); } }; canvas.addEventListener('webglcontextrestored', () => setTimeout(go, 600)); setTimeout(go, 6000);
}
if (!gl) { glTrouble(false); throw new Error('no webgl2'); }
// after crashes a browser can keep going without the graphics card, drawing everything on the processor: the menu then says why it crawls
const SOFT = (() => { const e = gl.getExtension('WEBGL_debug_renderer_info'); return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || ''); })();
const EXT_CBF = URLP.has('nofloat') ? null : (gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
const EXT_ANISO = gl.getExtension('EXT_texture_filter_anisotropic');
gl.getExtension('OES_texture_float_linear');
// Direct3D takes flat values from the first corner of a triangle; asking for the last one costs an extra shader stage on every draw
const EXT_PV = gl.getExtension('WEBGL_provoking_vertex'); if (EXT_PV) EXT_PV.provokingVertexWEBGL(EXT_PV.FIRST_VERTEX_CONVENTION_WEBGL);
const HDR = !!EXT_CBF, CFMT = HDR ? gl.RGBA16F : gl.RGBA8, CTYPE = HDR ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE;
canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); glTrouble(true); });

const NLT = 112, NSM = 40;   // lights per level, shadow tiles
function mkBlock(name, bind, fields) {
  const off = {}; let o = 0;
  for (const [t, n, c] of fields) { off[n] = o; o += (t === 'mat4' ? 16 : 4) * (c || 1); }
  const glsl = `layout(std140) uniform ${name} {\n` + fields.map(([t, n, c]) => `  ${t} ${n}${c ? '[' + c + ']' : ''};`).join('\n') + '\n};\n';
  const data = new Float32Array(o), buf = gl.createBuffer();
  gl.bindBuffer(gl.UNIFORM_BUFFER, buf); gl.bufferData(gl.UNIFORM_BUFFER, data.byteLength, gl.DYNAMIC_DRAW); gl.bindBufferBase(gl.UNIFORM_BUFFER, bind, buf);
  return { off, glsl, data, buf, name, bind,
    set(n, v, i, w) { this.data.set(v, this.off[n] + (i || 0) * (w || 4)); },
    upload() { gl.bindBuffer(gl.UNIFORM_BUFFER, this.buf); gl.bufferSubData(gl.UNIFORM_BUFFER, 0, this.data); } };
}
const UB = mkBlock('F', 0, [
  ['mat4', 'uVP'], ['mat4', 'uView'], ['mat4', 'uInvVP'], ['mat4', 'uLampVP'],
  ['vec4', 'uCam'],    // eye, time
  ['vec4', 'uClip'],   // near, far, viewport w, h
  ['vec4', 'uFog'],    // fog tint, density
  ['vec4', 'uFog2'],   // mist floor height, falloff, extra density, noise amount
  ['vec4', 'uLampP'],  // lamp position, intensity
  ['vec4', 'uLampD'],  // lamp direction, cos outer
  ['vec4', 'uLampC'],  // lamp colour, cos inner
  ['vec4', 'uOpt'],    // lamp shadow taps, ambient occlusion on, volumetric on, lamp shadow map size
  ['vec4', 'uVolO'],   // light volume origin, strength
  ['vec4', 'uVolS'],   // 1 / size, floor of ambient light
  ['vec4', 'uMisc'],   // organic pulse, atlas shadows on, atlas size, view-model flag unused
  ['vec4', 'uSunD'],   // outdoor light direction, intensity
  ['vec4', 'uSunC'],   // outdoor light colour, wind
]);
const LB = mkBlock('LG', 1, [
  ['vec4', 'uLP', NLT],  // position, range
  ['vec4', 'uLC', NLT],  // colour * intensity, cos outer (-2 = shines everywhere)
  ['vec4', 'uLD', NLT],  // direction, cos inner
  ['vec4', 'uLQ', NLT],  // shadow tile (-1 none), glow factor of its fixture, size, unused
  ['mat4', 'uSM', NSM],
]);

const TU = { uAlb: 1, uNrm: 2, uAtlas: 3, uLampSh: 4, uVol: 5, uEnv: 6, uAO: 7, uBones: 8, uDecal: 9, uSrc: 10, uBloom: 11, uDepth: 12, uScene: 13, uFogT: 14, uLampRaw: 15 };
// Programs are started all together and collected as they finish, so the browser can build them on several cores
// and the page never freezes. Direct3D needs seconds for the big ones.
const PAR = gl.getExtension('KHR_parallel_shader_compile');
function programStart(vs, fs, defs, plain) {
  const head = '#version 300 es\nprecision highp float;\nprecision highp int;\nprecision highp sampler2DArray;\nprecision highp sampler3D;\nprecision highp samplerCube;\nprecision highp sampler2DShadow;\n' + (defs || '') + '\n' + UB.glsl + (plain ? '' : LB.glsl) + GLSL_NOISE;
  const p = gl.createProgram(), sh = [[gl.VERTEX_SHADER, head + vs], [gl.FRAGMENT_SHADER, head + fs]].map(([t, src]) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); return s; });
  gl.linkProgram(p); return { p, u: null, sh };
}
const programReady = (P) => !!P.u || !PAR || gl.isContextLost() || gl.getProgramParameter(P.p, PAR.COMPLETION_STATUS_KHR);
function programEnd(P) {
  if (P.u) return P; const p = P.p;
  if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) {
    for (const s of P.sh) if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { const log = gl.getShaderInfoLog(s) || '', lines = gl.getShaderSource(s).split('\n'), m = log.match(/0:(\d+)/), at = m ? +m[1] : 1; console.error('SHADER ' + log + '\n' + lines.slice(Math.max(0, at - 4), at + 3).map((l, i) => (Math.max(0, at - 4) + i + 1) + ': ' + l).join('\n')); throw new Error('shader compile: ' + log); }
    throw new Error('link: ' + gl.getProgramInfoLog(p)); }
  for (const s of P.sh) gl.deleteShader(s); P.sh = null;
  for (const b of [UB, LB]) { const bi = gl.getUniformBlockIndex(p, b.name); if (bi !== 0xFFFFFFFF) gl.uniformBlockBinding(p, bi, b.bind); }
  const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0; gl.useProgram(p);
  for (let i = 0; i < n; i++) { const name = gl.getActiveUniform(p, i).name.replace(/\[0\]$/, ''); u[name] = gl.getUniformLocation(p, name); if (TU[name] !== undefined) gl.uniform1i(u[name], TU[name]); }
  P.u = u; return P;
}
async function finishPrograms(list, step) { // collects whatever is ready, then lets the page breathe
  let left = list.slice(), had = 0, moved = performance.now(); const n = left.length; if (TEST) { left.forEach(programEnd); return; }
  while (left.length) {
    const t = performance.now(), stuck = t - moved > 45000; // a browser that never reports "done" gets asked outright
    left = left.filter(P => { if (PAR && !stuck ? !programReady(P) : performance.now() - t > 25) return true; programEnd(P); return false; });
    if (n - left.length > had) { had = n - left.length; if (!stuck) moved = t; } await step(had, n);
  }
}
const GLSL_NOISE = `
#define PI 3.14159265
float h11(float p){ p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 h22(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
float h31(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float vn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z); }
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
`;

function bindTex(name, t, target) { gl.activeTexture(gl.TEXTURE0 + TU[name]); gl.bindTexture(target || gl.TEXTURE_2D, t); gl.activeTexture(gl.TEXTURE0); }

// ---------- meshes ----------
// Static vertex, 32 bytes: position f32x3, normal+extra i8x4, uv f32x2, colour+occlusion u8x4, material u8x4 (layer, glow, gloss or light index, flags).
// Skinned vertex adds bone indices u8x4 and weights u8x4 (40 bytes).
const F_TRI = 1, F_BREATHE = 2, F_WET = 4, F_NOINF = 8, F_SKIN = 16, F_LIGHT = 32, F_SWAY = 64, F_WATER = 128;
let freeList = [];
function makeMesh(data, idx, skinned) {
  const m = { vao: gl.createVertexArray(), n: idx.length, type: idx instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, skinned: !!skinned, st: skinned ? 40 : 32 };
  m.vb = gl.createBuffer(); m.ib = gl.createBuffer();
  gl.bindVertexArray(m.vao); gl.bindBuffer(gl.ARRAY_BUFFER, m.vb); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  vattr(m); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
  gl.bindVertexArray(null); return m;
}
function vattr(m) {
  const S = m.st; for (let i = 0; i < 5; i++) gl.enableVertexAttribArray(i);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, S, 0); gl.vertexAttribPointer(1, 4, gl.BYTE, true, S, 12); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, S, 16);
  gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, true, S, 24); gl.vertexAttribIPointer(4, 4, gl.UNSIGNED_BYTE, S, 28);
  if (m.skinned) { gl.enableVertexAttribArray(5); gl.vertexAttribIPointer(5, 4, gl.UNSIGNED_BYTE, S, 32); gl.enableVertexAttribArray(6); gl.vertexAttribPointer(6, 4, gl.UNSIGNED_BYTE, true, S, 36); }
}
function freeMesh(m) { if (!m) return; gl.deleteVertexArray(m.vao); gl.deleteBuffer(m.vb); gl.deleteBuffer(m.ib); }
// Constant instance attributes for a mesh drawn once: a frame, scale and tint.
function setInst(F, s, tint, ext) {
  const sx = Array.isArray(s) ? s[0] : s, sy = Array.isArray(s) ? s[1] : s, sz = Array.isArray(s) ? s[2] : s;
  gl.vertexAttrib4f(7, F.x[0] * sx, F.y[0] * sy, F.z[0] * sz, F.p[0]); gl.vertexAttrib4f(8, F.x[1] * sx, F.y[1] * sy, F.z[1] * sz, F.p[1]); gl.vertexAttrib4f(9, F.x[2] * sx, F.y[2] * sy, F.z[2] * sz, F.p[2]);
  if (tint) gl.vertexAttrib4f(10, tint[0], tint[1], tint[2], tint[3] === undefined ? 1 : tint[3]); else gl.vertexAttrib4f(10, 1, 1, 1, 1);
  if (ext) gl.vertexAttrib4f(11, ext[0], ext[1], ext[2], ext[3]); else gl.vertexAttrib4f(11, 0, 0, 0, 0);
}
const ID_F = IDF();
function drawMesh(m) { gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.n, m.type, 0); }

// Instanced batch of one mesh: 20 floats per instance (3x4 matrix rows, tint+glow, ext).
class Batch {
  constructor(mesh, cap) { this.mesh = mesh; this.cap = cap; this.n = 0; this.f = new Float32Array(cap * 20); this.vao = gl.createVertexArray(); this.ib = gl.createBuffer(); this._setup(); }
  _setup() {
    gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.mesh.vb); vattr(this.mesh); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.mesh.ib);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.ib); gl.bufferData(gl.ARRAY_BUFFER, this.f.byteLength, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 5; i++) { gl.enableVertexAttribArray(7 + i); gl.vertexAttribPointer(7 + i, 4, gl.FLOAT, false, 80, i * 16); gl.vertexAttribDivisor(7 + i, 1); }
    gl.bindVertexArray(null);
  }
  clear() { this.n = 0; }
  add(F, s, tint, ext) {
    if (this.n >= this.cap) { this.cap *= 2; const f = new Float32Array(this.cap * 20); f.set(this.f); this.f = f; this._setup(); }
    const o = this.n++ * 20, f = this.f, sx = Array.isArray(s) ? s[0] : s, sy = Array.isArray(s) ? s[1] : s, sz = Array.isArray(s) ? s[2] : s;
    for (let k = 0; k < 3; k++) { f[o + k * 4] = F.x[k] * sx; f[o + k * 4 + 1] = F.y[k] * sy; f[o + k * 4 + 2] = F.z[k] * sz; f[o + k * 4 + 3] = F.p[k]; }
    f[o + 12] = tint ? tint[0] : 1; f[o + 13] = tint ? tint[1] : 1; f[o + 14] = tint ? tint[2] : 1; f[o + 15] = tint && tint[3] !== undefined ? tint[3] : 1;
    f[o + 16] = ext ? ext[0] : 0; f[o + 17] = ext ? ext[1] : 0; f[o + 18] = ext ? ext[2] : 0; f[o + 19] = ext ? ext[3] : 0;
  }
  upload() { if (this.n) { gl.bindBuffer(gl.ARRAY_BUFFER, this.ib); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.f, 0, this.n * 20); } }
  draw() { if (this.n) { gl.bindVertexArray(this.vao); gl.drawElementsInstanced(gl.TRIANGLES, this.mesh.n, this.mesh.type, 0, this.n); } }
}

// ---------- render targets ----------
const RT = { W: 0, H: 0, bloom: [] };
function mkTex(w, h, ifmt, fmt, type, filt) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, ifmt, w, h);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filt); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filt);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t;
}
const mkColor = (w, h) => mkTex(w, h, CFMT, gl.RGBA, CTYPE, gl.LINEAR);
function mkShadowTex(w, h) {
  const t = mkTex(w, h, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL); return t;
}
function mkFB(col, dep) {
  const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
  if (col) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, col, 0);
  if (dep) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, dep, 0);
  if (!col) { gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); }
  const s = gl.checkFramebufferStatus(gl.FRAMEBUFFER); if (s !== gl.FRAMEBUFFER_COMPLETE) console.warn('framebuffer incomplete', s.toString(16));
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); return f;
}
function setupTargets(W, H, q) {
  const key = [W, H, q.msaa, q.bloom, q.ao ? 1 : 0, q.vol ? q.volDiv : 0].join();
  if (RT.key === key) return; RT.key = key;
  for (const k of ['msFB', 'sceneFB', 'depthFB', 'aoFB', 'aoFB2', 'fogFB', 'fogFB2']) if (RT[k]) { gl.deleteFramebuffer(RT[k]); RT[k] = null; }
  for (const k of ['msCol', 'msDep']) if (RT[k]) { gl.deleteRenderbuffer(RT[k]); RT[k] = null; }
  for (const k of ['sceneTex', 'depthTex', 'aoTex', 'aoTex2', 'fogTex', 'fogTex2']) if (RT[k]) { gl.deleteTexture(RT[k]); RT[k] = null; }
  for (const b of RT.bloom) { gl.deleteFramebuffer(b.fb); gl.deleteTexture(b.t); }
  RT.W = W; RT.H = H;
  let maxS = 0; try { const s = gl.getInternalformatParameter(gl.RENDERBUFFER, CFMT, gl.SAMPLES); maxS = s && s.length ? Math.max(...s) : 0; } catch (e) {}
  RT.samples = Math.min(q.msaa, maxS);
  const rb = (fmt) => { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); if (RT.samples) gl.renderbufferStorageMultisample(gl.RENDERBUFFER, RT.samples, fmt, W, H); else gl.renderbufferStorage(gl.RENDERBUFFER, fmt, W, H); return r; };
  RT.msCol = rb(CFMT); RT.msDep = rb(gl.DEPTH_COMPONENT24);
  RT.msFB = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, RT.msFB);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, RT.msCol); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, RT.msDep);
  const st = gl.checkFramebufferStatus(gl.FRAMEBUFFER); if (st !== gl.FRAMEBUFFER_COMPLETE) console.warn('main framebuffer incomplete', st.toString(16));
  RT.sceneTex = mkColor(W, H); RT.sceneFB = mkFB(RT.sceneTex);
  RT.depthTex = mkTex(W, H, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, gl.NEAREST); RT.depthFB = mkFB(null, RT.depthTex);
  if (q.ao) { RT.aw = Math.max(1, W >> 1); RT.ah = Math.max(1, H >> 1); const mk = () => mkTex(RT.aw, RT.ah, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR); RT.aoTex = mk(); RT.aoFB = mkFB(RT.aoTex); RT.aoTex2 = mk(); RT.aoFB2 = mkFB(RT.aoTex2); }
  if (q.vol) { RT.fw = Math.max(1, Math.round(W / q.volDiv)); RT.fh = Math.max(1, Math.round(H / q.volDiv)); RT.fogTex = mkColor(RT.fw, RT.fh); RT.fogFB = mkFB(RT.fogTex); RT.fogTex2 = mkColor(RT.fw, RT.fh); RT.fogFB2 = mkFB(RT.fogTex2); }
  RT.bloom = []; let w = W, h = H;
  for (let i = 0; i < q.bloom; i++) { w = Math.max(1, w >> 1); h = Math.max(1, h >> 1); const t = mkColor(w, h); RT.bloom.push({ t, fb: mkFB(t), w, h }); }
}
function blit(src, dst, W, H, mask) {
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, src); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, dst); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, mask, gl.NEAREST);
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
}
const FS_VS = `out vec2 vUV; void main(){ vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); vUV = p; gl_Position = vec4(p * 2. - 1., 0., 1.); }`;
function fsTri() { gl.bindVertexArray(null); gl.drawArrays(gl.TRIANGLES, 0, 3); }

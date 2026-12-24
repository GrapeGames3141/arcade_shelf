// WebGL2 core: context, uniform block, programs, meshes, instancing, render targets.
const canvas = $('gl');
const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: TEST });
// When 3D is unavailable or the graphics card resets: come back by ourselves on a lighter setting, and after two tries say what helps.
function glTrouble(lost) {
  const b = $('boot'), n = (+SAVE.get('resets', 0) || 0) + (lost ? 1 : 0);
  const show = (h, t, btn, low) => { b.classList.remove('hidden'); b.innerHTML = '<b class="tr"></b><p class="tr"></p>'; b.children[0].textContent = h; b.children[1].textContent = t; if (!btn) return; const k = document.createElement('button'); k.className = 'go'; k.textContent = btn; k.onclick = () => { SAVE.del('resets'); if (low) SAVE.set('quality', 0); location.reload(); }; b.appendChild(k); };
  if (!lost) { show('3D graphics are off right now', 'The game needs WebGL2, and this browser is not offering it. If your graphics card has just reset, that is normal for a while: close every window of the browser, open it again and come back. If that is not enough, restart the computer. A current Chrome, Edge, Firefox or Safari all work.', 'Try again'); return; }
  SAVE.set('resets', n);
  if (n > 2) { show('The graphics card keeps resetting', 'Close every window of the browser and open it again, or restart the computer. Then try once more on the lightest setting. Your campaign is safe.', 'Try on Low', true); return; }
  SAVE.set('quality', Math.max(0, QI - 1)); show('The graphics card reset', 'Starting again on a lighter setting. Your campaign is safe.');
  let went = false; const go = () => { if (!went) { went = true; location.reload(); } }; canvas.addEventListener('webglcontextrestored', () => setTimeout(go, 600)); setTimeout(go, 6000);
}
if (!gl) { glTrouble(false); throw new Error('no webgl2'); }
const SOFT = (() => { const e = gl.getExtension('WEBGL_debug_renderer_info'); return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || ''); })();
const EXT_CBF = URLP.has('nofloat') ? null : (gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
const EXT_ANISO = gl.getExtension('EXT_texture_filter_anisotropic');
gl.getExtension('OES_texture_float_linear');
// Direct3D takes flat values from the first corner of a triangle; asking for the last one costs an extra shader stage on every draw
const EXT_PV = gl.getExtension('WEBGL_provoking_vertex'); if (EXT_PV) EXT_PV.provokingVertexWEBGL(EXT_PV.FIRST_VERTEX_CONVENTION_WEBGL);
const HDR = !!EXT_CBF, CFMT = HDR ? gl.RGBA16F : gl.RGBA8, CTYPE = HDR ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE;
canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); glTrouble(true); });

const NLT = 16;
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
// All positions sent to the card are relative to the camera, so nothing jitters far from the origin.
const UB = mkBlock('F', 0, [
  ['mat4', 'uVP'], ['mat4', 'uVPn'],    // the world, and your own ship and turret (close-up depth range)
  ['mat4', 'uSh', 3],                   // shadow boxes: turret, near, far
  ['vec4', 'uCR'], ['vec4', 'uCU'], ['vec4', 'uCF'],   // camera axes; w = tan(half fov x), tan(half fov y), time
  ['vec4', 'uVw'],                      // width, height, 1/width, 1/height
  ['vec4', 'uNF'],                      // world near, far, close-up near, far
  ['vec4', 'uSunD'], ['vec4', 'uSunC'], // direction to the sun, disc size; colour * strength, shadow strength
  ['vec4', 'uAmbU'], ['vec4', 'uAmbD'], // light from above and below
  ['vec4', 'uPlD'], ['vec4', 'uPlC'],   // light from the planet: direction, colour
  ['vec4', 'uHaze'],                    // haze colour, density
  ['vec4', 'uOpt'],                     // shadow taps, shadow map size, number of lights, detail distance scale
  ['vec4', 'uShB'],                     // world size of one shadow texel in each box
  ['vec4', 'uMisc'],                    // environment strength, sky gain, exposure, detail on
  ['vec4', 'uLP', NLT], ['vec4', 'uLC', NLT],
]);

const TU = { uNrm: 1, uMat: 2, uShM: 3, uEnv: 4, uN3: 5, uDepth: 6, uSrc: 7, uBloom: 8, uSky: 9, uSpr: 10, uSign: 11, uAO: 12, uGlass: 13, uScr: 14, uShaft: 15, uSkyZ: 16, uSkyB: 17, uSkyZB: 18, uFront: 19 };
// Programs are started all together and collected as they finish, so the browser can build them on several cores
// and the page never freezes. Direct3D needs seconds for the big ones.
const PAR = gl.getExtension('KHR_parallel_shader_compile');
const PROGS = [];
function program(name, vs, fs, defs) { const P = { name, vs, fs, defs, u: null, p: null, sh: null }; PROGS.push(P); return P; }
function programStart(P) {
  if (P.p) return P;
  const head = '#version 300 es\nprecision highp float;\nprecision highp int;\nprecision highp sampler2DArray;\nprecision highp sampler3D;\nprecision highp samplerCube;\nprecision highp sampler2DShadow;\n' + (P.defs || '') + '\n' + UB.glsl + GLSL_NOISE;
  const p = gl.createProgram();
  P.sh = [[gl.VERTEX_SHADER, head + P.vs], [gl.FRAGMENT_SHADER, head + P.fs]].map(([t, src]) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); return s; });
  gl.linkProgram(p); P.p = p; return P;
}
const programReady = (P) => !!P.u || !PAR || gl.isContextLost() || gl.getProgramParameter(P.p, PAR.COMPLETION_STATUS_KHR);
function programEnd(P) {
  if (P.u) return P; const p = P.p;
  if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) {
    for (const s of P.sh) if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { const log = gl.getShaderInfoLog(s) || '', lines = gl.getShaderSource(s).split('\n'), m = log.match(/0:(\d+)/), at = m ? +m[1] : 1; console.error('SHADER ' + P.name + ': ' + log + '\n' + lines.slice(Math.max(0, at - 4), at + 3).map((l, i) => (Math.max(0, at - 4) + i + 1) + ': ' + l).join('\n')); throw new Error('shader ' + P.name + ': ' + log); }
    throw new Error('link ' + P.name + ': ' + gl.getProgramInfoLog(p));
  }
  for (const s of P.sh) gl.deleteShader(s); P.sh = null;
  const bi = gl.getUniformBlockIndex(p, UB.name); if (bi !== 0xFFFFFFFF) gl.uniformBlockBinding(p, bi, UB.bind);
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
const use = (P) => { gl.useProgram(P.p); return P.u; };
const GLSL_NOISE = `
#define PI 3.14159265
float h11(float p){ p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float h31(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
float sq(float x){ return x * x; }
`;
function bindTex(name, t, target) { gl.activeTexture(gl.TEXTURE0 + TU[name]); gl.bindTexture(target || gl.TEXTURE_2D, t); gl.activeTexture(gl.TEXTURE0); }

// ---------- meshes ----------
// Vertex, 32 bytes: position f32x3, normal i8x3 + axis code, uv f32x2, colour + occlusion u8x4, material u8x4 (surface, glow, shine, flags).
const F_EMIT = 1, F_ROCK = 2, F_HOT = 4, F_BARE = 8, F_WIN = 16, F_TORN = 32, F_BLINK = 64, F_NOWEAR = 128;
const VST = 32;
function vattr() {
  for (let i = 0; i < 5; i++) gl.enableVertexAttribArray(i);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, VST, 0); gl.vertexAttribPointer(1, 4, gl.BYTE, true, VST, 12); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, VST, 16);
  gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, true, VST, 24); gl.vertexAttribIPointer(4, 4, gl.UNSIGNED_BYTE, VST, 28);
}
function makeMesh(data, idx) {
  const m = { vao: gl.createVertexArray(), n: idx.length, type: idx instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, sz: idx instanceof Uint32Array ? 4 : 2, vb: gl.createBuffer(), ib: gl.createBuffer(), tris: idx.length / 3 };
  gl.bindVertexArray(m.vao); gl.bindBuffer(gl.ARRAY_BUFFER, m.vb); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); vattr();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW); gl.bindVertexArray(null); return m;
}
function freeMesh(m) { if (!m) return; gl.deleteVertexArray(m.vao); gl.deleteBuffer(m.vb); gl.deleteBuffer(m.ib); for (const b of m.batches || []) { gl.deleteVertexArray(b.vao); gl.deleteBuffer(b.ib); } }
// One mesh drawn once: frame (camera-relative origin), scale, tint + glow, extra (power, heat, burn, hue)
function setInst(F, s, tint, ext, o) {
  const sx = s.length ? s[0] : s, sy = s.length ? s[1] : s, sz = s.length ? s[2] : s, c = o || CAM.p;
  gl.vertexAttrib4f(7, F.x[0] * sx, F.y[0] * sy, F.z[0] * sz, F.p[0] - c[0]); gl.vertexAttrib4f(8, F.x[1] * sx, F.y[1] * sy, F.z[1] * sz, F.p[1] - c[1]); gl.vertexAttrib4f(9, F.x[2] * sx, F.y[2] * sy, F.z[2] * sz, F.p[2] - c[2]);
  if (tint) gl.vertexAttrib4f(10, tint[0], tint[1], tint[2], tint[3] === undefined ? 1 : tint[3]); else gl.vertexAttrib4f(10, 1, 1, 1, 1);
  if (ext) gl.vertexAttrib4f(11, ext[0], ext[1], ext[2], ext[3]); else gl.vertexAttrib4f(11, 1, 0, 0, 0);
}
function drawMesh(m, a, n) { gl.bindVertexArray(m.vao); if (a === undefined) { a = 0; n = m.n; } if (n > 0) gl.drawElements(gl.TRIANGLES, n, m.type, a * m.sz); STAT.draws++; STAT.tris += n / 3; }
const STAT = { draws: 0, tris: 0 };

// Instanced batch of one mesh: 20 floats per instance (3x4 matrix rows, tint + glow, extra).
class Batch {
  constructor(mesh, cap) { this.mesh = mesh; this.cap = cap || 32; this.n = 0; this.f = new Float32Array(this.cap * 20); this.vao = gl.createVertexArray(); this.ib = gl.createBuffer(); this._setup(); (mesh.batches = mesh.batches || []).push(this); }
  _setup() {
    gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.mesh.vb); vattr(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.mesh.ib);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.ib); gl.bufferData(gl.ARRAY_BUFFER, this.f.byteLength, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 5; i++) { gl.enableVertexAttribArray(7 + i); gl.vertexAttribPointer(7 + i, 4, gl.FLOAT, false, 80, i * 16); gl.vertexAttribDivisor(7 + i, 1); }
    gl.bindVertexArray(null);
  }
  clear() { this.n = 0; }
  add(F, s, tint, ext) {
    if (this.n >= this.cap) { this.cap *= 2; const f = new Float32Array(this.cap * 20); f.set(this.f); this.f = f; this._setup(); }
    const o = this.n++ * 20, f = this.f, c = CAM.p, sx = s.length ? s[0] : s, sy = s.length ? s[1] : s, sz = s.length ? s[2] : s;
    for (let k = 0; k < 3; k++) { f[o + k * 4] = F.x[k] * sx; f[o + k * 4 + 1] = F.y[k] * sy; f[o + k * 4 + 2] = F.z[k] * sz; f[o + k * 4 + 3] = F.p[k] - c[k]; }
    if (tint) { f[o + 12] = tint[0]; f[o + 13] = tint[1]; f[o + 14] = tint[2]; f[o + 15] = tint[3] === undefined ? 1 : tint[3]; } else f[o + 12] = f[o + 13] = f[o + 14] = f[o + 15] = 1;
    if (ext) { f[o + 16] = ext[0]; f[o + 17] = ext[1]; f[o + 18] = ext[2]; f[o + 19] = ext[3]; } else { f[o + 16] = 1; f[o + 17] = f[o + 18] = f[o + 19] = 0; }
  }
  upload() { if (this.n) { gl.bindBuffer(gl.ARRAY_BUFFER, this.ib); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.f, 0, this.n * 20); } }
  draw() { if (this.n) { gl.bindVertexArray(this.vao); gl.drawElementsInstanced(gl.TRIANGLES, this.mesh.n, this.mesh.type, 0, this.n); STAT.draws++; STAT.tris += this.n * this.mesh.n / 3; } }
}
// Instanced quads for sprites, fire, bolts, decals and lights: `w` floats per instance, attributes of four from location 0.
class Quads {
  constructor(w, cap) { this.w = w; this.cap = cap; this.n = 0; this.f = new Float32Array(cap * w); this.vao = gl.createVertexArray(); this.ib = gl.createBuffer(); gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.ib); gl.bufferData(gl.ARRAY_BUFFER, this.f.byteLength, gl.DYNAMIC_DRAW); for (let i = 0; i < w / 4; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, w * 4, i * 16); gl.vertexAttribDivisor(i, 1); } gl.bindVertexArray(null); }
  clear() { this.n = 0; }
  slot() { return this.n < this.cap ? this.n++ * this.w : -1; }
  upload() { if (this.n) { gl.bindBuffer(gl.ARRAY_BUFFER, this.ib); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.f, 0, this.n * this.w); } }
  draw(verts) { if (this.n) { gl.bindVertexArray(this.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, verts || 6, this.n); STAT.draws++; STAT.tris += this.n * (verts || 6) / 3; } }
}

// ---------- render targets ----------
const RT = { W: 0, H: 0, bloom: [] };
function mkTex(w, h, ifmt, filt) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, ifmt, w, h);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filt); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filt);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t;
}
const mkColor = (w, h) => mkTex(w, h, CFMT, gl.LINEAR);
function mkFB(col, dep) {
  const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
  if (col) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, col, 0);
  if (dep) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, dep, 0);
  if (!col) { gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); }
  const s = gl.checkFramebufferStatus(gl.FRAMEBUFFER); if (s !== gl.FRAMEBUFFER_COMPLETE) console.warn('framebuffer incomplete', s.toString(16));
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); return f;
}
function setupTargets(W, H, q) {
  const key = [W, H, q.msaa, q.bloom, q.ao ? 1 : 0, q.shafts].join();
  if (RT.key === key) return; RT.key = key;
  for (const k of ['msFB', 'sceneFB', 'depthFB', 'aoFB', 'aoFB2', 'shaftFB', 'shaftFB2']) if (RT[k]) { gl.deleteFramebuffer(RT[k]); RT[k] = null; }
  for (const k of ['msCol', 'msDep']) if (RT[k]) { gl.deleteRenderbuffer(RT[k]); RT[k] = null; }
  for (const k of ['sceneTex', 'depthTex', 'aoTex', 'aoTex2', 'shaftTex', 'shaftTex2']) if (RT[k]) { gl.deleteTexture(RT[k]); RT[k] = null; }
  for (const b of RT.bloom) { gl.deleteFramebuffer(b.fb); gl.deleteTexture(b.t); }
  RT.W = W; RT.H = H; let maxS = 0;
  try { const s = gl.getInternalformatParameter(gl.RENDERBUFFER, CFMT, gl.SAMPLES); maxS = s && s.length ? Math.max(...s) : 0; } catch (e) { /* no multisampling for this format */ }
  RT.samples = Math.min(q.msaa, maxS);
  const rb = (fmt) => { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); if (RT.samples) gl.renderbufferStorageMultisample(gl.RENDERBUFFER, RT.samples, fmt, W, H); else gl.renderbufferStorage(gl.RENDERBUFFER, fmt, W, H); return r; };
  RT.msCol = rb(CFMT); RT.msDep = rb(gl.DEPTH_COMPONENT24);
  RT.msFB = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, RT.msFB);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, RT.msCol); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, RT.msDep);
  const st = gl.checkFramebufferStatus(gl.FRAMEBUFFER); if (st !== gl.FRAMEBUFFER_COMPLETE) console.warn('main framebuffer incomplete', st.toString(16));
  RT.sceneTex = mkColor(W, H); RT.sceneFB = mkFB(RT.sceneTex);
  RT.depthTex = mkTex(W, H, gl.DEPTH_COMPONENT24, gl.NEAREST); RT.depthFB = mkFB(null, RT.depthTex);
  if (q.ao) { RT.aw = Math.max(1, W >> 1); RT.ah = Math.max(1, H >> 1); const mk = () => mkTex(RT.aw, RT.ah, gl.RGBA8, gl.LINEAR); RT.aoTex = mk(); RT.aoFB = mkFB(RT.aoTex); RT.aoTex2 = mk(); RT.aoFB2 = mkFB(RT.aoTex2); }
  if (q.shafts) { RT.sw = Math.max(1, W >> 2); RT.sh = Math.max(1, H >> 2); RT.shaftTex = mkColor(RT.sw, RT.sh); RT.shaftFB = mkFB(RT.shaftTex); RT.shaftTex2 = mkColor(RT.sw, RT.sh); RT.shaftFB2 = mkFB(RT.shaftTex2); }
  RT.bloom = []; let w = W, h = H;
  for (let i = 0; i < q.bloom; i++) { w = Math.max(1, w >> 1); h = Math.max(1, h >> 1); const t = mkColor(w, h); RT.bloom.push({ t, fb: mkFB(t), w, h }); }
}
function blit(src, dst, W, H, mask) {
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, src); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, dst); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, mask, gl.NEAREST);
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
}
const FS_VS = `out vec2 vUV; void main(){ vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); vUV = p; gl_Position = vec4(p * 2. - 1., 0., 1.); }`;
let emptyVAO = null;
function fsTri() { if (!emptyVAO) emptyVAO = gl.createVertexArray(); gl.bindVertexArray(emptyVAO); gl.drawArrays(gl.TRIANGLES, 0, 3); }
const CAM = { p: [0, 0, 0], F: IDF(), tx: 1, ty: .6, fov: 60 };

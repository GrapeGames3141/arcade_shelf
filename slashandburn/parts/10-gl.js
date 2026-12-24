// WebGL2 core: context, programs, meshes, instancing, render targets.
const canvas = document.getElementById('gl');
const QUAL = [
  { n: 'LOW', dpr: .8, px: 1.1e6, msaa: 0, sh: 1024, shF: 0, fol: 0, tex: 2048, bloom: 4, pmax: 700, fine: 0, ao: 0, adapt: 1 }, { n: 'MEDIUM', dpr: 1.15, px: 1.9e6, msaa: 2, sh: 1536, shF: 0, fol: 1, tex: 2048, bloom: 5, pmax: 1300, fine: 1, ao: 0, adapt: 1 },
  { n: 'HIGH', dpr: 1.5, px: 3.4e6, msaa: 4, sh: 2048, shF: 1, fol: 2, tex: 4096, bloom: 5, pmax: 2400, fine: 1, ao: 10, adapt: 1 }, { n: 'MAX', dpr: 3, px: 9e6, msaa: 4, sh: 4096, shF: 1, fol: 3, tex: 4096, bloom: 6, pmax: 3600, fine: 1, ao: 18, adapt: 0 },
];
const COARSE = matchMedia('(pointer: coarse)').matches;
const NAMEQ = /^sb-q(\d)$/.exec(window.name || ''), PICKED = SAVE.get('quality', NAMEQ ? +NAMEQ[1] : null);
let QI = clamp(URLP.get('q') !== null ? ({ low: 0, medium: 1, high: 2, max: 3 }[URLP.get('q')] ?? 2) : PICKED === null ? (COARSE ? 1 : 2) : PICKED, 0, 3), Q = QUAL[QI];
function setQuality(v) { SAVE.set('quality', v); try { window.name = 'sb-q' + v; } catch (e) {} location.reload(); }
const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: TEST });
function glTrouble(lost) {
  const b = document.getElementById('boot'), n = (+SAVE.get('resets', 0) || 0) + (lost ? 1 : 0), show = (h, t, btn, low) => { b.classList.remove('hidden'); b.innerHTML = '<b class="tr"></b><p class="tr"></p>'; b.children[0].textContent = h; b.children[1].textContent = t; if (!btn) return; const k = document.createElement('button'); k.className = 'btn'; k.textContent = btn; k.onclick = () => { SAVE.del('resets'); if (low) setQuality(0); else location.reload(); }; b.appendChild(k); };
  if (!lost) { show('3D graphics are off right now', 'The game needs WebGL2, and this browser is not offering it. If your graphics card has just reset, close every window of the browser, open it again and come back. A current Chrome, Edge, Firefox or Safari all work.', 'TRY AGAIN'); return; }
  SAVE.set('resets', n); if (n > 2) { show('The graphics card keeps resetting', 'Close every window of the browser and open it again, or restart the computer. Then try once more on the lightest setting.', 'TRY ON LOW', true); return; }
  SAVE.set('quality', Math.max(0, QI - 1)); show('The graphics card reset', 'Starting again on a lighter setting.'); let went = false; const go = () => { if (!went) { went = true; setQuality(Math.max(0, QI - 1)); } }; canvas.addEventListener('webglcontextrestored', () => setTimeout(go, 600)); setTimeout(go, 6000);
}
if (!gl) { glTrouble(false); throw new Error('no webgl2'); }
const SOFT = (() => { const e = gl.getExtension('WEBGL_debug_renderer_info'); return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || ''); })();
const HDR = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float')), CFMT = HDR ? gl.RGBA16F : gl.RGBA8, CTYPE = HDR ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE;
const ANISO = gl.getExtension('EXT_texture_filter_anisotropic'), PV = gl.getExtension('WEBGL_provoking_vertex'); if (PV) PV.provokingVertexWEBGL(PV.FIRST_VERTEX_CONVENTION_WEBGL);
canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); glTrouble(true); });

const UBF = [['mat4', 'uVP'], ['mat4', 'uShVP'], ['vec4', 'uCam'], ['vec4', 'uSunD'], ['vec4', 'uSunC'], ['vec4', 'uSky'], ['vec4', 'uGnd'], ['vec4', 'uFog'], ['vec4', 'uPl'], ['vec4', 'uFwd'], ['vec4', 'uMisc'], ['vec4', 'uScr']];
const UB = (() => { const off = {}; let o = 0; for (const [t, n] of UBF) { off[n] = o; o += t === 'mat4' ? 16 : 4; } const data = new Float32Array(o), buf = gl.createBuffer(); gl.bindBuffer(gl.UNIFORM_BUFFER, buf); gl.bufferData(gl.UNIFORM_BUFFER, data.byteLength, gl.DYNAMIC_DRAW); gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, buf);
  return { glsl: 'layout(std140) uniform F {\n' + UBF.map(([t, n]) => `  ${t} ${n};`).join('\n') + '\n};\n', set: (n, v) => data.set(v, off[n]), up() { gl.bindBuffer(gl.UNIFORM_BUFFER, buf); gl.bufferSubData(gl.UNIFORM_BUFFER, 0, data); } }; })();
const TU = { uSh: 1, uLF: 2, uS0: 3, uS1: 4, uPaint: 5, uSign: 6, uSrc: 7, uBloom: 8, uMask: 9, uDepth: 10 };
const PAR = gl.getExtension('KHR_parallel_shader_compile'), PROG = {};
function program(name, vs, fs, defs) { // started together, collected later: the browser can build them on several cores and never freezes
  const head = '#version 300 es\nprecision highp float;\nprecision highp int;\nprecision highp sampler2D;\nprecision highp sampler2DShadow;\n' + (Q.fine ? '#define FINE 1\n' : '') + `#define AON ${Q.ao || 1}\n` + (defs || '') + UB.glsl + GLSL_COMMON, p = gl.createProgram();
  const sh = [[gl.VERTEX_SHADER, head + vs], [gl.FRAGMENT_SHADER, head + fs]].map(([t, src]) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); return s; }); gl.linkProgram(p); PROG[name] = { p, sh, u: null, name };
}
function programEnd(P) {
  const p = P.p; if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) { for (const s of P.sh) if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { const log = gl.getShaderInfoLog(s) || '', L = gl.getShaderSource(s).split('\n'), m = log.match(/0:(\d+)/), at = m ? +m[1] : 1; console.error('SHADER ' + P.name + ' ' + log + '\n' + L.slice(Math.max(0, at - 3), at + 2).join('\n')); } throw new Error('shader ' + P.name + ': ' + gl.getProgramInfoLog(p)); }
  const bi = gl.getUniformBlockIndex(p, 'F'); if (bi !== 0xFFFFFFFF) gl.uniformBlockBinding(p, bi, 0); P.u = {}; gl.useProgram(p); const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0; for (let i = 0; i < n; i++) { const nm = gl.getActiveUniform(p, i).name, l = gl.getUniformLocation(p, nm); if (!l) continue; P.u[nm] = l; if (TU[nm]) gl.uniform1i(l, TU[nm]); } P.sh = null; return P;
}
async function finishPrograms(tick) { let left = Object.values(PROG).filter(P => !P.u); const n = left.length, t0 = performance.now(); while (left.length) { const t = performance.now(); left = left.filter(P => { if (PAR && t - t0 < 45000 && !gl.getProgramParameter(P.p, PAR.COMPLETION_STATUS_KHR) && !gl.isContextLost()) return true; if (performance.now() - t > 30) return true; programEnd(P); return false; }); await tick(n - left.length, n); } }
const use = (n) => { const P = PROG[n]; gl.useProgram(P.p); return P.u; };
const bindT = (name, t) => { gl.activeTexture(gl.TEXTURE0 + TU[name]); gl.bindTexture(gl.TEXTURE_2D, t); gl.activeTexture(gl.TEXTURE0); };

// Vertex, 32 bytes: position f32 x3, normal i8 x3 + sway i8, colour u8 x3 + glow u8, (material, gloss, translucency, flags) u8 x4, uv f32 x2.
function vattr() { for (let i = 0; i < 5; i++) gl.enableVertexAttribArray(i); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 32, 0); gl.vertexAttribPointer(1, 4, gl.BYTE, true, 32, 12); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 32, 16); gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, false, 32, 20); gl.vertexAttribPointer(4, 2, gl.FLOAT, false, 32, 24); }
function makeMesh(mb) { const { data, idx } = mb.pack ? mb.pack() : mb, m = { vao: gl.createVertexArray(), n: idx.length, vb: gl.createBuffer(), ib: gl.createBuffer(), type: idx instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT }; gl.bindVertexArray(m.vao); gl.bindBuffer(gl.ARRAY_BUFFER, m.vb); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); vattr(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW); gl.bindVertexArray(null); return m; }
const constInst = () => { gl.vertexAttrib4f(5, 1, 0, 0, 0); gl.vertexAttrib4f(6, 0, 1, 0, 0); gl.vertexAttrib4f(7, 0, 0, 1, 0); gl.vertexAttrib4f(8, 1, 1, 1, 1); gl.vertexAttrib4f(9, 0, 0, 1, 0); };
class Batch { // many copies of one mesh: three matrix rows, tint + glow, (burn, flash, grow, seed)
  constructor(mesh, cap = 16) { this.mesh = mesh; this.cap = cap; this.n = 0; this.f = new Float32Array(cap * 20); this.ib = gl.createBuffer(); this.vao = gl.createVertexArray(); this.setup(); }
  setup() { gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.mesh.vb); vattr(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.mesh.ib); gl.bindBuffer(gl.ARRAY_BUFFER, this.ib); gl.bufferData(gl.ARRAY_BUFFER, this.f.byteLength, gl.DYNAMIC_DRAW); for (let i = 0; i < 5; i++) { gl.enableVertexAttribArray(5 + i); gl.vertexAttribPointer(5 + i, 4, gl.FLOAT, false, 80, i * 16); gl.vertexAttribDivisor(5 + i, 1); } gl.bindVertexArray(null); }
  add(M, tint, ext, glow) { // M = [xx, xy, xz, yx, yy, yz, zx, zy, zz, px, py, pz]: three axes and a place
    if (this.n >= this.cap) { this.cap *= 2; const f = new Float32Array(this.cap * 20); f.set(this.f); this.f = f; this.setup(); } const o = this.n++ * 20, f = this.f; for (let r = 0; r < 3; r++) { f[o + r * 4] = M[r]; f[o + r * 4 + 1] = M[3 + r]; f[o + r * 4 + 2] = M[6 + r]; f[o + r * 4 + 3] = M[9 + r]; }
    f[o + 12] = tint ? tint[0] : 1; f[o + 13] = tint ? tint[1] : 1; f[o + 14] = tint ? tint[2] : 1; f[o + 15] = glow === undefined ? 1 : glow; f[o + 16] = ext ? ext[0] : 0; f[o + 17] = ext ? ext[1] : 0; f[o + 18] = ext ? ext[2] : 1; f[o + 19] = ext ? ext[3] : 0; }
  up() { if (this.n) { gl.bindBuffer(gl.ARRAY_BUFFER, this.ib); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.f, 0, this.n * 20); } }
  draw() { if (this.n) { gl.bindVertexArray(this.vao); gl.drawElementsInstanced(gl.TRIANGLES, this.mesh.n, this.mesh.type, 0, this.n); } }
}
function mkTex(w, h, ifmt, filt, wrap) { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, ifmt, w, h); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, filt], [gl.TEXTURE_MAG_FILTER, filt], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b); return t; }
function mkFB(col, dep) { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); if (col) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, col, 0); if (dep) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, dep, 0); if (!col) { gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); } const s = gl.checkFramebufferStatus(gl.FRAMEBUFFER); if (s !== gl.FRAMEBUFFER_COMPLETE) console.warn('framebuffer', s.toString(16)); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return f; }
const RT = { key: '', bloom: [] };
function targets(W, H) {
  const key = [W, H, Q.msaa, Q.bloom].join(); if (RT.key === key) return; RT.key = key; for (const k of ['ms', 'fb']) if (RT[k]) gl.deleteFramebuffer(RT[k]); for (const k of ['rc', 'rd']) if (RT[k]) gl.deleteRenderbuffer(RT[k]); if (RT.tex) gl.deleteTexture(RT.tex); if (RT.dtex) { gl.deleteTexture(RT.dtex); gl.deleteFramebuffer(RT.dfb); for (const a of RT.ao) { gl.deleteTexture(a.t); gl.deleteFramebuffer(a.fb); } RT.dtex = null; } for (const b of RT.bloom) { gl.deleteFramebuffer(b.fb); gl.deleteTexture(b.t); }
  let mx = 0; try { const s = gl.getInternalformatParameter(gl.RENDERBUFFER, CFMT, gl.SAMPLES); mx = s && s.length ? Math.max(...s) : 0; } catch (e) {} const S = Math.min(Q.msaa, mx), rb = (f) => { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); if (S) gl.renderbufferStorageMultisample(gl.RENDERBUFFER, S, f, W, H); else gl.renderbufferStorage(gl.RENDERBUFFER, f, W, H); return r; };
  RT.W = W; RT.H = H; RT.rc = rb(CFMT); RT.rd = rb(gl.DEPTH_COMPONENT24); RT.ms = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, RT.ms); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, RT.rc); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, RT.rd); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  if (Q.ao) { RT.dtex = mkTex(W, H, gl.DEPTH_COMPONENT24, gl.NEAREST); RT.dfb = mkFB(null, RT.dtex); const w = Math.max(2, W >> 1), h = Math.max(2, H >> 1); RT.ao = [0, 1].map(() => { const t = mkTex(w, h, gl.RGBA8, gl.LINEAR); return { t, fb: mkFB(t), w, h }; }); } RT.tex = mkTex(W, H, CFMT, gl.LINEAR); RT.fb = mkFB(RT.tex); RT.bloom = []; let w = W, h = H; for (let i = 0; i < Q.bloom; i++) { w = Math.max(2, w >> 1); h = Math.max(2, h >> 1); const t = mkTex(w, h, CFMT, gl.LINEAR); RT.bloom.push({ t, fb: mkFB(t), w, h }); }
}

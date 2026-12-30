// WebGL2 core: context, quality tiers, programs built in the background, textures, targets
let gl = null, CV = null, SOFT = false, ANISO = null, HDRF = null, PARA = null;
// MAX trades nothing away. HIGH lets the picture scale move a little to hold the frame rate.
const QT = [
  { n: 'LOW', tex: 256, sh: 1024, casc: 1, shd: 34, msaa: 0, cap: .75e6, dpr: 1, grass: .3, gr: 34, ssao: 0, rays: 0, bloom: 3, part: .45, lod: .55, sky: 512, an: 2, view: 170, pl: 3, paint: 1024, sp: 0 },
  { n: 'MEDIUM', tex: 512, sh: 1024, casc: 2, shd: 60, msaa: 4, cap: 1.25e6, dpr: 1.6, grass: .55, gr: 52, ssao: 0, rays: 0, bloom: 4, part: .75, lod: .8, sky: 1024, an: 4, view: 230, pl: 4, paint: 1024, sp: 0 },
  { n: 'HIGH', tex: 512, sh: 2048, casc: 3, shd: 95, msaa: 4, cap: 2.4e6, dpr: 2, grass: 1, gr: 78, ssao: 1, rays: 1, bloom: 5, part: 1, lod: 1, sky: 1024, an: 8, view: 330, pl: 6, paint: 2048, sp: 1 },
  { n: 'MAX', tex: 1024, sh: 2048, casc: 3, shd: 120, msaa: 4, cap: 9e6, dpr: 2, grass: 1.7, gr: 105, ssao: 1, rays: 1, bloom: 5, part: 1.3, lod: 1.4, sky: 2048, an: 16, view: 420, pl: 8, paint: 2048, sp: 1 }
];
let QI = 1, Q = QT[1];
function initGL(cv) {
  CV = cv;
  gl = cv.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
  if (!gl) return false;
  ANISO = gl.getExtension('EXT_texture_filter_anisotropic'); PARA = gl.getExtension('KHR_parallel_shader_compile'); gl.getExtension('OES_texture_float_linear');
  const f = gl.getExtension('EXT_color_buffer_float'), h = gl.getExtension('EXT_color_buffer_half_float');
  // a test target tells the truth where the extension list does not
  HDRF = null;
  if (f || h) for (const k of [gl.R11F_G11F_B10F, gl.RGBA16F]) { if (k === gl.R11F_G11F_B10F && !f) continue; const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, k, 4, 4); const b = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, b); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(b); gl.deleteTexture(t); if (ok) HDRF = k; }
  const d = gl.getExtension('WEBGL_debug_renderer_info'), r = d ? '' + gl.getParameter(d.UNMASKED_RENDERER_WEBGL) : ''; SOFT = /swiftshader|llvmpipe|software|basic render/i.test(r);
  gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  return true;
}
// ---- programs: all builds are started first and collected as they finish, so the page never freezes
const PG = { all: [], bad: null };
function prog(name, vs, fs, defs = '') {
  const mk = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, '#version 300 es\n' + defs.split(' ').filter(Boolean).map((d) => '#define ' + d.replace('=', ' ') + '\n').join('') + s); gl.compileShader(o); return o; };
  const p = { name, id: gl.createProgram(), v: mk(gl.VERTEX_SHADER, vs), f: mk(gl.FRAGMENT_SHADER, fs), u: null, done: false };
  gl.attachShader(p.id, p.v); gl.attachShader(p.id, p.f);
  ['aPos', 'aNor', 'aUV', 'aCol', 'aMat', 'aBone', 'iA', 'iB', 'iC', 'iD'].forEach((n, i) => gl.bindAttribLocation(p.id, i, n));
  gl.linkProgram(p.id); PG.all.push(p); return p;
}
function progDone(p) {
  if (p.done) return true;
  if (PARA && !gl.getProgramParameter(p.id, PARA.COMPLETION_STATUS_KHR)) return false;
  if (!gl.getProgramParameter(p.id, gl.LINK_STATUS)) { if (gl.isContextLost()) return false; const l = [gl.getShaderInfoLog(p.v), gl.getShaderInfoLog(p.f), gl.getProgramInfoLog(p.id)].filter(Boolean).join('\n'); PG.bad = p.name + ': ' + l; console.error('shader ' + p.name + '\n' + l); p.done = true; p.u = {}; return true; }
  p.u = {}; const n = gl.getProgramParameter(p.id, gl.ACTIVE_UNIFORMS); let unit = 0; gl.useProgram(p.id); CUR = p;
  for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p.id, i), nm = a.name.replace('[0]', ''), loc = gl.getUniformLocation(p.id, a.name); if (!loc) continue; p.u[nm] = loc; }
  const b = gl.getUniformBlockIndex(p.id, 'F'); if (b !== gl.INVALID_INDEX && b >= 0) gl.uniformBlockBinding(p.id, b, 0);
  for (const k in TU) if (p.u[k]) gl.uniform1i(p.u[k], TU[k]);   // every sampler name owns one texture unit
  gl.deleteShader(p.v); gl.deleteShader(p.f); p.done = true; return true;
}
const TU = { tAlb: 0, tNrm: 1, tSky: 2, tShadow: 3, tBones: 4, tAtlas: 5, tHgt: 6, tGH: 7, tMap: 8, tPaint: 9, tLeaf: 10, tFx: 11, tDepth: 12, tA: 13, tB: 14, tC: 15 };
let CUR = null;
const use = (p) => { if (CUR !== p) { gl.useProgram(p.id); CUR = p; } return p.u; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function finish(list, tick) { let k = 0; while (k < list.length) { while (k < list.length && progDone(list[k])) { k++; if (tick) tick(k / list.length); if (k % 4 === 0) await wait(0); } if (k < list.length) await wait(8); if (gl.isContextLost()) throw new Error('lost'); } }
// ---- textures and targets
const tex0 = (u, t, k = gl.TEXTURE_2D) => { gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(k, t); };
function mkTex(w, h, fmt, o = {}) {
  const t = gl.createTexture(), k = o.layers ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D, lv = o.mips ? 1 + Math.floor(Math.log2(Math.max(w, h))) : 1; tex0(15, t, k);
  if (o.layers) gl.texStorage3D(k, lv, fmt, w, h, o.layers); else gl.texStorage2D(k, lv, fmt, w, h);
  const f = o.near ? gl.NEAREST : gl.LINEAR; gl.texParameteri(k, gl.TEXTURE_MAG_FILTER, f); gl.texParameteri(k, gl.TEXTURE_MIN_FILTER, o.mips ? gl.LINEAR_MIPMAP_LINEAR : f);
  const w0 = o.rep ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(k, gl.TEXTURE_WRAP_S, o.repS ? gl.REPEAT : w0); gl.texParameteri(k, gl.TEXTURE_WRAP_T, w0);
  if (o.an && ANISO) gl.texParameterf(k, ANISO.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(o.an, gl.getParameter(ANISO.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
  if (o.cmp) { gl.texParameteri(k, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(k, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL); }
  t.w = w; t.h = h; t.k = k; return t;
}
function mkFbo(color, depth) {
  const b = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, b);
  if (color) color.rb ? gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, color.rb) : gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, color, 0);
  else { gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); }
  if (depth) depth.rb ? gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth.rb) : gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0);
  const s = gl.checkFramebufferStatus(gl.FRAMEBUFFER); if (s !== gl.FRAMEBUFFER_COMPLETE && !gl.isContextLost()) console.error('target not complete', s.toString(16));
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); return b;
}
function mkRb(w, h, fmt, ms) { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); if (ms) gl.renderbufferStorageMultisample(gl.RENDERBUFFER, ms, fmt, w, h); else gl.renderbufferStorage(gl.RENDERBUFFER, fmt, w, h); return { rb: r }; }
// ---- the block of numbers every shader shares
const FB = { buf: null, d: null, o: {} };
const FBL = [['uVP', 16], ['uV', 16], ['uSM', 48], ['uCam', 4], ['uSun', 4], ['uSunC', 4], ['uSH', 28], ['uFog', 4], ['uFog2', 4], ['uMisc', 4], ['uCs', 4], ['uLP', 32], ['uLC', 32], ['uLD', 32], ['uMw', 32], ['uWld', 4]];
const FGL = `layout(std140) uniform F{mat4 uVP;mat4 uV;mat4 uSM[3];vec4 uCam;vec4 uSun;vec4 uSunC;vec4 uSH[7];vec4 uFog;vec4 uFog2;vec4 uMisc;vec4 uCs;vec4 uLP[8];vec4 uLC[8];vec4 uLD[8];vec4 uMw[8];vec4 uWld;};
`;
function initFrameBlock() { let n = 0; for (const [k, s] of FBL) { FB.o[k] = n; n += s; } FB.d = new Float32Array(n); FB.buf = gl.createBuffer(); gl.bindBuffer(gl.UNIFORM_BUFFER, FB.buf); gl.bufferData(gl.UNIFORM_BUFFER, n * 4, gl.DYNAMIC_DRAW); gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, FB.buf); }
const fset = (k, a, off = 0) => FB.d.set(a, FB.o[k] + off);
const fsend = () => { gl.bindBuffer(gl.UNIFORM_BUFFER, FB.buf); gl.bufferSubData(gl.UNIFORM_BUFFER, 0, FB.d); };
// ---- full screen triangle
let VAO0 = null;
const FSV = `precision highp float;out vec2 vU;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);vU=p;gl_Position=vec4(p*2.-1.,0.,1.);}`;
function tri() { if (!VAO0) VAO0 = gl.createVertexArray(); gl.bindVertexArray(VAO0); gl.drawArrays(gl.TRIANGLES, 0, 3); }

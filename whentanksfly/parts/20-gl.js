// ===================== WebGL2 helpers =====================
const { clamp, lerp, wrap, mv, norm, cross, dot, dist, qR } = Core;
const canvas = document.getElementById('view');
const QS = new URLSearchParams(location.search), TEST = QS.has('test');
const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: TEST });
const GLX = {}; if (gl) { GLX.float = gl.getExtension('EXT_color_buffer_float'); GLX.half = GLX.float || gl.getExtension('EXT_color_buffer_half_float'); GLX.lin = gl.getExtension('OES_texture_float_linear'); GLX.aniso = gl.getExtension('EXT_texture_filter_anisotropic'); GLX.par = gl.getExtension('KHR_parallel_shader_compile'); }
const UNIT = { tA: 0, tB: 1, tShadow: 2, tEnv: 3, tG0: 4, tG1: 5, tG2: 6, tLin: 7, tLit: 8, tGiR: 9, tGiG: 10, tGiB: 11, tAO: 12, tFog: 13, tNoise: 14, tX: 15, tVel: 16, tHist: 17, tBoxes: 18, tBloom: 19, tDist: 20, tRaw: 21, tShadowRaw: 22, tLand: 23 };
const FRAME = [['mat4', 'VP'], ['mat4', 'VPn'], ['mat4', 'PVP'], ['mat4', 'SM', 3], ['vec4', 'cam'], ['vec4', 'rt'], ['vec4', 'up'], ['vec4', 'fw'], ['vec4', 'res'], ['vec4', 'jit'], ['vec4', 'sun'], ['vec4', 'sunC'], ['vec4', 'casc'], ['vec4', 'fog'], ['vec4', 'fogC'], ['vec4', 'giO'], ['vec4', 'giS'], ['vec4', 'wet'], ['vec4', 'ln'], ['vec4', 'LT', 48]];
const FO = {}; let fsz = 0; for (const [t, n, c] of FRAME) { FO[n] = fsz; fsz += (t === 'mat4' ? 16 : 4) * (c || 1); }
const FD = new Float32Array(fsz); const setF = (n, a, off = 0) => FD.set(a, FO[n] + off);
const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler3D; precision highp samplerCube; precision highp sampler2DArray; precision highp sampler2DArrayShadow;
layout(std140) uniform Frame { ${FRAME.map(([t, n, c]) => `${t} ${n}${c ? `[${c}]` : ''};`).join(' ')} };
const float PI=3.14159265;
float sat(float x){return clamp(x,0.,1.);} float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
vec3 qrot(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
vec2 octE(vec3 n){n/=abs(n.x)+abs(n.y)+abs(n.z);vec2 e=n.z>=0.?n.xy:(1.-abs(n.yx))*vec2(n.x>=0.?1.:-1.,n.y>=0.?1.:-1.);return e*.5+.5;}
vec3 octD(vec2 e){e=e*2.-1.;vec3 n=vec3(e,1.-abs(e.x)-abs(e.y));float t=max(-n.z,0.);n.xy+=vec2(n.x>=0.?-t:t,n.y>=0.?-t:t);return normalize(n);}
vec3 vray(vec2 uv){vec2 n=uv*2.-1.-jit.xy;return fw.xyz+rt.xyz*n.x*rt.w+up.xyz*n.y*up.w;}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
`;
const FSQ = `out vec2 uv; void main(){ uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(uv*2.-1.,0.,1.); }`;
const PROGS = {}; const progList = [];
function program(name, vs, fs, defs = '') {
  const mk = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, HEAD + defs + '\n' + s); gl.compileShader(o); return o; };
  const p = gl.createProgram(), v = mk(gl.VERTEX_SHADER, vs), f = mk(gl.FRAGMENT_SHADER, fs); gl.attachShader(p, v); gl.attachShader(p, f);
  ['aP', 'aN', 'aU', 'aM', 'aC', 'iP', 'iQ', 'iPp', 'iPq', 'iC', 'iS'].forEach((n, i) => gl.bindAttribLocation(p, i, n)); gl.linkProgram(p);
  const o = { name, p, v, f, u: {}, ready: false }; PROGS[name] = o; progList.push(o); return o;
}
function finishProgram(o) {
  if (o.ready) return o; const p = o.p; if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { const e = [gl.getShaderInfoLog(o.v), gl.getShaderInfoLog(o.f), gl.getProgramInfoLog(p)].filter(Boolean).join('\n'); throw new Error('Shader ' + o.name + ': ' + e.slice(0, 900)); }
  gl.useProgram(p); const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i), k = a.name.replace('[0]', ''), l = gl.getUniformLocation(p, a.name); if (l) { o.u[k] = l; if (UNIT[k] !== undefined) gl.uniform1i(l, UNIT[k]); } }
  const b = gl.getUniformBlockIndex(p, 'Frame'); if (b !== gl.INVALID_INDEX) gl.uniformBlockBinding(p, b, 0); o.ready = true; return o;
}
const use = n => { const o = finishProgram(PROGS[n]); gl.useProgram(o.p); return o.u; };
const bindT = (name, tex, target = gl.TEXTURE_2D) => { gl.activeTexture(gl.TEXTURE0 + UNIT[name]); gl.bindTexture(target, tex); };
const quadVAO = gl && gl.createVertexArray();
const quad = () => { gl.bindVertexArray(quadVAO); gl.drawArrays(gl.TRIANGLES, 0, 3); };
function tex2D(w, h, ifmt, fmt, type, filter = gl.LINEAR, wr = gl.CLAMP_TO_EDGE) { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE31); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, ifmt, w, h); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wr); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wr); void fmt; void type; return t; }
function fbo(cols, depth) { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); cols.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0)); if (depth) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0); gl.drawBuffers(cols.map((_, i) => gl.COLOR_ATTACHMENT0 + i)); const s = gl.checkFramebufferStatus(gl.FRAMEBUFFER); if (s !== gl.FRAMEBUFFER_COMPLETE) throw new Error('Framebuffer 0x' + s.toString(16)); return f; }
// ---------- matrices (column major) ----------
const M4 = {
  mul(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; },
  persp(tx, ty, n, f) { const o = new Float32Array(16); o[0] = 1 / tx; o[5] = 1 / ty; o[10] = -(f + n) / (f - n); o[11] = -1; o[14] = -2 * f * n / (f - n); return o; },
  ortho(r, t, n, f) { const o = new Float32Array(16); o[0] = 1 / r; o[5] = 1 / t; o[10] = -2 / (f - n); o[14] = -(f + n) / (f - n); o[15] = 1; return o; },
  view(p, r, u, f) { return new Float32Array([r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, -dot(r, p), -dot(u, p), dot(f, p), 1]); },
};
// ---------- mesh building ----------
// 32-byte vertex: position 3f, normal 4 x i8, uv 2f, material 4 x u8 (layer, paint, glow, wear), color 4 x u8
function earclip(P) { // small outlines only
  const idx = P.map((_, i) => i), out = [], cr = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); let guard = 0;
  while (idx.length > 3 && guard++ < 200) { let cut = false; for (let i = 0; i < idx.length; i++) { const a = idx[(i + idx.length - 1) % idx.length], b = idx[i], c = idx[(i + 1) % idx.length]; if (cr(P[a], P[b], P[c]) <= 1e-9) continue; if (idx.some(k => k !== a && k !== b && k !== c && cr(P[a], P[b], P[k]) >= 0 && cr(P[b], P[c], P[k]) >= 0 && cr(P[c], P[a], P[k]) >= 0)) continue; out.push([a, b, c]); idx.splice(i, 1); cut = true; break; } if (!cut) break; }
  out.push(idx.slice(0, 3)); return out;
}
class Mesh {
  constructor() { this.v = []; this.i = []; this.n = 0; this.m = [0, 0, 0, 0]; this.c = [1, 1, 1, 1]; this.T = null; }
  mat(layer, paint = 0, glow = 0, wear = 0) { this.m = [layer, paint, glow, wear]; return this; }
  col(r, g, b, a = 1) { this.c = [r, g, b, a]; return this; }
  at(x, y, z, R) { this.T = { p: [x, y, z], R: R || null }; return this; }
  // L: size of whatever at() places. S: stretches everything drawn, for scenery laid out in design meters
  vert(p, n, u, v) { if (this.L) p = p.map(q => q * this.L); if (this.T) { const R = this.T.R; if (R) { p = mv(R, ...p); n = mv(R, ...n); } p = [p[0] + this.T.p[0], p[1] + this.T.p[1], p[2] + this.T.p[2]]; } if (this.S) { const S = this.S; p = [p[0] * S[0], p[1] * S[1], p[2] * S[2]]; n = norm([n[0] / S[0], n[1] / S[1], n[2] / S[2]]); u *= S[0]; v *= S[0]; } this.v.push([p, n, u, v, this.m, this.c]); return this.n++; }
  face(pts, uvs, nn) { // convex polygon, counter-clockwise from outside
    const n = nn || norm(cross([pts[1][0] - pts[0][0], pts[1][1] - pts[0][1], pts[1][2] - pts[0][2]], [pts[2][0] - pts[0][0], pts[2][1] - pts[0][1], pts[2][2] - pts[0][2]]));
    const a = pts.map((p, k) => this.vert(p, n, uvs ? uvs[k][0] : Math.abs(n[0]) > 0.7 ? p[2] : p[0], uvs ? uvs[k][1] : Math.abs(n[1]) > 0.7 ? p[2] : p[1])); for (let k = 2; k < a.length; k++) this.i.push(a[0], a[k - 1], a[k]); return this;
  }
  // chamfered box. topMat optional: [layer...] for the +y face
  box(cx, cy, cz, w, h, d, b = 0.03, o = {}) {
    const H = [w / 2, h / 2, d / 2], B = Math.min(b, H[0] * 0.9, H[1] * 0.9, H[2] * 0.9), us = o.us || 1, side = this.m, ox = o.uo || [0, 0, 0];
    const P = (sx, sy, sz, f) => { const q = [sx * (H[0] - (f === 0 ? 0 : B)), sy * (H[1] - (f === 1 ? 0 : B)), sz * (H[2] - (f === 2 ? 0 : B))]; return [q[0] + cx, q[1] + cy, q[2] + cz]; };
    const uv = (p, f) => f === 0 ? [(p[2] + ox[2]) * us, (p[1] + ox[1]) * us] : f === 1 ? [(p[0] + ox[0]) * us, (p[2] + ox[2]) * us] : [(p[0] + ox[0]) * us, (p[1] + ox[1]) * us];
    for (let f = 0; f < 3; f++) for (const s of [-1, 1]) { if (o.skip && o.skip.includes(f * 2 + (s > 0 ? 1 : 0))) continue; const a = (f + 1) % 3, c = (f + 2) % 3, q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => { const e = [0, 0, 0]; e[f] = s; e[a] = x; e[c] = y; return P(e[0], e[1], e[2], f); }); if (s < 0) q.reverse(); const n = [0, 0, 0]; n[f] = s; this.m = f === 1 && s > 0 && o.top ? o.top : side; this.face(q, q.map(p => uv(p, f)), n); this.m = side; }
    if (B > 0.001) {
      this.m = o.edge || side;
      for (let f = 0; f < 3; f++) { const a = (f + 1) % 3, c = (f + 2) % 3; for (const s of [-1, 1]) for (const t of [-1, 1]) { const mk = (k, F) => { const e = [0, 0, 0]; e[f] = k; e[a] = s; e[c] = t; return P(e[0], e[1], e[2], F); }; let q = [mk(-1, a), mk(1, a), mk(1, c), mk(-1, c)]; const n = [0, 0, 0]; n[a] = s * 0.7071; n[c] = t * 0.7071; const g = cross([q[1][0] - q[0][0], q[1][1] - q[0][1], q[1][2] - q[0][2]], [q[2][0] - q[0][0], q[2][1] - q[0][1], q[2][2] - q[0][2]]); if (dot(g, n) < 0) q.reverse(); this.face(q, q.map(p => uv(p, a)), n); } }
      for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) { let q = [P(x, y, z, 0), P(x, y, z, 1), P(x, y, z, 2)]; if (x * y * z < 0) q.reverse(); this.face(q, q.map(p => uv(p, 1)), norm([x, y, z])); }
      this.m = side;
    }
    return this;
  }
  // convex polygon whose outward side is known: fixes the winding, then takes the normal from the geometry
  faceO(pts, uvs, out) { const g = cross([pts[1][0] - pts[0][0], pts[1][1] - pts[0][1], pts[1][2] - pts[0][2]], [pts[2][0] - pts[0][0], pts[2][1] - pts[0][1], pts[2][2] - pts[0][2]]); if (dot(g, out) < 0) { pts = pts.slice().reverse(); uvs = uvs && uvs.slice().reverse(); } return this.face(pts, uvs); }
  // polygon in (z, y) extruded along x from -w/2 to w/2, with chamfered rims
  prism(poly, w, b = 0.03, o = {}) {
    let A = 0; for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length]; A += p[0] * q[1] - q[0] * p[1]; } if (A < 0) poly = poly.slice().reverse(); const n = poly.length, cx = o.x || 0, us = o.us || 1, H = w / 2;
    const en = (p, q) => { const e = norm([q[0] - p[0], q[1] - p[1], 0]); return [e[1], -e[0]]; }; // outward edge normal of a counter-clockwise outline
    const ins = poly.map((p, i) => { const n1 = en(poly[(i + n - 1) % n], p), n2 = en(p, poly[(i + 1) % n]), k = Math.max(0.4, 1 + n1[0] * n2[0] + n1[1] * n2[1]); return [p[0] - (n1[0] + n2[0]) / k * b, p[1] - (n1[1] + n2[1]) / k * b]; });
    const V = (p, x) => [cx + x, p[1], p[0]], tris = earclip(ins);
    for (const s of [-1, 1]) for (const t of tris) { const q = t.map(i => V(ins[i], s * H)); this.faceO(q, q.map(p => [p[2] * us, p[1] * us]), [s, 0, 0]); }
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, e = en(poly[i], poly[j]), L = Math.hypot(poly[j][0] - poly[i][0], poly[j][1] - poly[i][1]), O = [0, e[1], e[0]], uv = [[(cx + H) * us, 0], [(cx + H) * us, L * us], [(cx - H) * us, L * us], [(cx - H) * us, 0]];
      this.faceO([V(poly[i], H - b), V(poly[j], H - b), V(poly[j], -H + b), V(poly[i], -H + b)], uv, O);
      if (b > 0.001) for (const s of [-1, 1]) this.faceO([V(ins[i], s * H), V(ins[j], s * H), V(poly[j], s * (H - b)), V(poly[i], s * (H - b))], uv, [s, O[1], O[2]]); }
    return this;
  }
  // lathe around an axis: profile [[radius, offset], ...], smooth between points unless a point is doubled
  lathe(cx, cy, cz, axis, prof, seg = 16, o = {}) {
    const a = axis === 'x' ? 0 : axis === 'y' ? 1 : 2, u = (a + 1) % 3, v = (a + 2) % 3, us = o.us || 1, C = [cx, cy, cz];
    for (let k = 0; k + 1 < prof.length; k++) { const p = prof[k], q = prof[k + 1]; if (p[0] === q[0] && p[1] === q[1]) continue; const dl = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, nr = (q[1] - p[1]) / dl, na = -(q[0] - p[0]) / dl;
      for (let s = 0; s < seg; s++) { const pt = (e, t) => { const an = t / seg * Math.PI * 2, r = [0, 0, 0]; r[a] = C[a] + e[1]; r[u] = C[u] + Math.cos(an) * e[0]; r[v] = C[v] + Math.sin(an) * e[0]; return r; }, nm = t => { const an = t / seg * Math.PI * 2, r = [0, 0, 0]; r[a] = na; r[u] = Math.cos(an) * nr; r[v] = Math.sin(an) * nr; return r; };
        const b = [this.vert(pt(p, s), nm(s), s / seg * 6.28 * p[0] * us, p[1] * us), this.vert(pt(p, s + 1), nm(s + 1), (s + 1) / seg * 6.28 * p[0] * us, p[1] * us), this.vert(pt(q, s + 1), nm(s + 1), (s + 1) / seg * 6.28 * q[0] * us, (q[1] + Math.abs(q[0] - p[0])) * us), this.vert(pt(q, s), nm(s), s / seg * 6.28 * q[0] * us, (q[1] + Math.abs(q[0] - p[0])) * us)]; this.i.push(b[0], b[1], b[2], b[0], b[2], b[3]); } }
    return this;
  }
  cyl(cx, cy, cz, axis, r, h, seg = 14, b = 0.02, o) { return this.lathe(cx, cy, cz, axis, [[0, -h / 2], [r - b, -h / 2], [r, -h / 2 + b], [r, h / 2 - b], [r - b, h / 2], [0, h / 2]], seg, o); }
  data() { for (let k = 0; k < this.i.length; k += 3) { const [a, b, c] = [this.v[this.i[k]], this.v[this.i[k + 1]], this.v[this.i[k + 2]]], g = cross([b[0][0] - a[0][0], b[0][1] - a[0][1], b[0][2] - a[0][2]], [c[0][0] - a[0][0], c[0][1] - a[0][1], c[0][2] - a[0][2]]), nn = [a[1][0] + b[1][0] + c[1][0], a[1][1] + b[1][1] + c[1][1], a[1][2] + b[1][2] + c[1][2]]; if (dot(g, nn) < 0) { const t = this.i[k + 1]; this.i[k + 1] = this.i[k + 2]; this.i[k + 2] = t; } }
    const n = this.v.length, buf = new ArrayBuffer(n * 32), f = new Float32Array(buf), i8 = new Int8Array(buf), u8 = new Uint8Array(buf); this.v.forEach(([p, nn, u, v, m, c], k) => { f.set(p, k * 8); i8[k * 32 + 12] = nn[0] * 127; i8[k * 32 + 13] = nn[1] * 127; i8[k * 32 + 14] = nn[2] * 127; f[k * 8 + 4] = u; f[k * 8 + 5] = v; for (let q = 0; q < 4; q++) { u8[k * 32 + 24 + q] = m[q]; u8[k * 32 + 28 + q] = clamp(c[q], 0, 1) * 255; } }); return { v: new Uint8Array(buf), i: new Uint32Array(this.i) }; }
  upload(inst = 0) { // inst: maximum instances, 0 for static
    const d = this.data(), o = { n: d.i.length, vao: gl.createVertexArray(), max: inst, count: 0 }; gl.bindVertexArray(o.vao); o.vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, o.vb); gl.bufferData(gl.ARRAY_BUFFER, d.v, gl.STATIC_DRAW); o.ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, o.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, d.i, gl.STATIC_DRAW);
    const A = (l, s, t, nm, off) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, s, t, nm, 32, off); }; A(0, 3, gl.FLOAT, false, 0); A(1, 3, gl.BYTE, true, 12); A(2, 2, gl.FLOAT, false, 16); A(3, 4, gl.UNSIGNED_BYTE, false, 24); A(4, 4, gl.UNSIGNED_BYTE, true, 28);
    if (inst) { o.data = new Float32Array(inst * 24); o.inb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, o.inb); gl.bufferData(gl.ARRAY_BUFFER, o.data.byteLength, gl.DYNAMIC_DRAW); for (let k = 0; k < 6; k++) { gl.enableVertexAttribArray(5 + k); gl.vertexAttribPointer(5 + k, 4, gl.FLOAT, false, 96, k * 16); gl.vertexAttribDivisor(5 + k, 1); } }
    gl.bindVertexArray(null); return o;
  }
}
const instReset = o => { o.count = 0; };
// position, w (shield), quaternion, previous position, damage, previous quaternion, color, seed, scale, boost
function inst(o, p, sh, q, pp, dm, pq, c, sd, sx, sy, sz, bo) { if (o.count >= o.max) return; const d = o.data, i = o.count++ * 24; d[i] = p[0]; d[i + 1] = p[1]; d[i + 2] = p[2]; d[i + 3] = sh; d[i + 4] = q[0]; d[i + 5] = q[1]; d[i + 6] = q[2]; d[i + 7] = q[3]; d[i + 8] = pp[0]; d[i + 9] = pp[1]; d[i + 10] = pp[2]; d[i + 11] = dm; d[i + 12] = pq[0]; d[i + 13] = pq[1]; d[i + 14] = pq[2]; d[i + 15] = pq[3]; d[i + 16] = c[0]; d[i + 17] = c[1]; d[i + 18] = c[2]; d[i + 19] = sd; d[i + 20] = sx; d[i + 21] = sy; d[i + 22] = sz; d[i + 23] = bo; }
const instUp = o => { if (!o.count) return; gl.bindBuffer(gl.ARRAY_BUFFER, o.inb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, o.data, 0, o.count * 24); };
const instDraw = o => { if (!o.count) return; gl.bindVertexArray(o.vao); gl.drawElementsInstanced(gl.TRIANGLES, o.n, gl.UNSIGNED_INT, 0, o.count); };

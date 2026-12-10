// ---------- WebGL2 renderer: instanced primitives, toon light, ink lines (from Staff Training / Doorbusters, opened up for outdoor scenes) ----------
const canvas = document.getElementById('gl');
const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: TEST });
if (!gl) { document.body.innerHTML = '<div style="padding:30px;font:20px sans-serif;color:#fff">This game needs WebGL2.</div>'; throw new Error('no webgl2'); }

const QUALITY = [
  { name: 'LOW', dpr: 1, scale: 0.8, shadow: 0, shq: 0, post: false, msaa: 0 },
  { name: 'MED', dpr: 1.5, scale: 1, shadow: 1024, shq: 1, post: true, msaa: 4 },
  { name: 'HIGH', dpr: 2, scale: 1, shadow: 2048, shq: 2, post: true, msaa: 4, budget: 3.2e6 },
  { name: 'MAX', dpr: 99, scale: 1, shadow: 4096, shq: 3, post: true, msaa: 4 }
];

// ----- geometry -----
function geoBox() {
  const P = [], I = [];
  const F = [[0, 0, 1, 1, 0, 0, 0, 1, 0], [0, 0, -1, -1, 0, 0, 0, 1, 0], [1, 0, 0, 0, 0, -1, 0, 1, 0], [-1, 0, 0, 0, 0, 1, 0, 1, 0], [0, 1, 0, 1, 0, 0, 0, 0, -1], [0, -1, 0, 1, 0, 0, 0, 0, 1]];
  for (const f of F) {
    const n = [f[0], f[1], f[2]], u = [f[3], f[4], f[5]], v = [f[6], f[7], f[8]], b = P.length / 8;
    for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) P.push(.5 * (n[0] + a * u[0] + c * v[0]), .5 * (n[1] + a * u[1] + c * v[1]), .5 * (n[2] + a * u[2] + c * v[2]), n[0], n[1], n[2], (a + 1) / 2, (c + 1) / 2);
    I.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  return { P, I };
}
function geoCyl(seg = 20) {
  const P = [], I = [];
  for (let i = 0; i <= seg; i++) { const a = i / seg * TAU, x = Math.sin(a), z = Math.cos(a); P.push(x * .5, -.5, z * .5, x, 0, z, i / seg, 0, x * .5, .5, z * .5, x, 0, z, i / seg, 1); }
  for (let i = 0; i < seg; i++) { const b = i * 2; I.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); }
  for (const y of [-.5, .5]) {
    const c = P.length / 8; P.push(0, y, 0, 0, Math.sign(y), 0, .5, .5);
    for (let i = 0; i <= seg; i++) { const a = i / seg * TAU, x = Math.sin(a), z = Math.cos(a); P.push(x * .5, y, z * .5, 0, Math.sign(y), 0, x * .5 + .5, z * .5 + .5); }
    for (let i = 0; i < seg; i++) I.push(c, c + 1 + i, c + 2 + i);
  }
  return { P, I };
}
function geoSph(st = 14, sl = 22) {
  const P = [], I = [];
  for (let i = 0; i <= st; i++) {
    const v = i / st, ph = v * Math.PI;
    for (let j = 0; j <= sl; j++) { const u = j / sl, th = u * TAU, x = Math.sin(ph) * Math.sin(th), y = Math.cos(ph), z = Math.sin(ph) * Math.cos(th); P.push(x * .5, y * .5, z * .5, x, y, z, u, 1 - v); }
  }
  for (let i = 0; i < st; i++) for (let j = 0; j < sl; j++) { const a = i * (sl + 1) + j, b = a + sl + 1; I.push(a, b, a + 1, a + 1, b, b + 1); }
  return { P, I };
}
function geoCone(seg = 18) {   // base radius .5 at y -.5, apex at y .5
  const P = [], I = [], k = 1 / Math.sqrt(1.25);
  for (let i = 0; i <= seg; i++) { const a = i / seg * TAU, x = Math.sin(a), z = Math.cos(a); P.push(x * .5, -.5, z * .5, x * k, .5 * k, z * k, i / seg, 0, 0, .5, 0, x * k, .5 * k, z * k, i / seg, 1); }
  for (let i = 0; i < seg; i++) { const b = i * 2; I.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); }
  const c = P.length / 8; P.push(0, -.5, 0, 0, -1, 0, .5, .5);
  for (let i = 0; i <= seg; i++) { const a = i / seg * TAU, x = Math.sin(a), z = Math.cos(a); P.push(x * .5, -.5, z * .5, 0, -1, 0, x * .5 + .5, z * .5 + .5); }
  for (let i = 0; i < seg; i++) I.push(c, c + 2 + i, c + 1 + i);
  return { P, I };
}
function geoQuad() { return { P: [-.5, -.5, 0, 0, 0, 1, 0, 0, .5, -.5, 0, 0, 0, 1, 1, 0, .5, .5, 0, 0, 0, 1, 1, 1, -.5, .5, 0, 0, 0, 1, 0, 1], I: [0, 1, 2, 0, 2, 3] }; }

const PRIMS = ['box', 'cyl', 'sph', 'quad', 'cone'];   // custom meshes are appended by addGeo
const GEO = {};
{
  const src = { box: geoBox(), cyl: geoCyl(), sph: geoSph(), quad: geoQuad(), cone: geoCone() };
  for (const k of PRIMS) {
    const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(src[k].P), gl.STATIC_DRAW);
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(src[k].I), gl.STATIC_DRAW);
    GEO[k] = { vb, ib, n: src[k].I.length, it: gl.UNSIGNED_SHORT };
  }
}
// custom mesh (terrain, hulls): P = [x,y,z, nx,ny,nz, u,v]*, I = indices (32-bit). Added to every SET as its own batch.
function addGeo(name, P, I, update) {
  let g = GEO[name];
  if (!g) { g = GEO[name] = { vb: gl.createBuffer(), ib: gl.createBuffer(), n: 0, it: gl.UNSIGNED_INT }; }
  gl.bindBuffer(gl.ARRAY_BUFFER, g.vb); gl.bufferData(gl.ARRAY_BUFFER, P instanceof Float32Array ? P : new Float32Array(P), update ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, g.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, I instanceof Uint32Array ? I : new Uint32Array(I), gl.STATIC_DRAW); g.n = I.length;
  if (!PRIMS.includes(name)) { PRIMS.push(name); if (typeof SET !== 'undefined') for (const k in SET) SET[k][name] = new Batch(name); }
}
// triangular prism: unit triangle (-0.5,0) (0.5,0) (0,1) in x/y, extruded z -0.5..0.5 (gable ends, wedges, windscreens)
function prismGeo() {
  if (GEO.prism) return; const P = [], I = [];
  const quad = (a, b, c, d, n) => { const i = P.length / 8; for (const v of [a, b, c, d]) P.push(v[0], v[1], v[2], n[0], n[1], n[2], 0, 0); I.push(i, i + 1, i + 2, i, i + 2, i + 3); };
  const tri = (a, b, c, n) => { const i = P.length / 8; for (const v of [a, b, c]) P.push(v[0], v[1], v[2], n[0], n[1], n[2], 0, 0); I.push(i, i + 1, i + 2); };
  const L = [-0.5, 0], R = [0.5, 0], T = [0, 1], s = 1 / Math.hypot(1, 0.5);
  tri([L[0], L[1], 0.5], [R[0], R[1], 0.5], [T[0], T[1], 0.5], [0, 0, 1]); tri([R[0], R[1], -0.5], [L[0], L[1], -0.5], [T[0], T[1], -0.5], [0, 0, -1]);
  quad([L[0], L[1], -0.5], [R[0], R[1], -0.5], [R[0], R[1], 0.5], [L[0], L[1], 0.5], [0, -1, 0]);
  quad([R[0], R[1], 0.5], [R[0], R[1], -0.5], [T[0], T[1], -0.5], [T[0], T[1], 0.5], [s, 0.5 * s, 0]);
  quad([L[0], L[1], -0.5], [L[0], L[1], 0.5], [T[0], T[1], 0.5], [T[0], T[1], -0.5], [-s, 0.5 * s, 0]);
  addGeo('prism', P, I);
}
// a sign: a plain board, with the text only on its front face (a box shows its texture on both faces, mirrored on the back)
// ry: the front faces (sin ry, cos ry). w x h is the text area; board adds a margin.
function signBoard(x, y, z, ry, w, h, rect, board = C('#e8e4da'), d = 0.06) {
  put('box', x, y, z, ry, 0, 0, w + 0.08, h + 0.08, d, board);
  put('box', x + Math.sin(ry) * (d / 2 + 0.008), y, z + Math.cos(ry) * (d / 2 + 0.008), ry, 0, 0, w, h, 0.012, C('#ffffff'), rect);
}
// fit a line of text inside a canvas rect (shrinks the font until it fits 90 % of the width)
function fitText(c, txt, W, H, maxPx, font = 'Georgia, serif', weight = 'bold', y) {
  let px = maxPx; c.font = `${weight} ${px}px ${font}`; while (px > 8 && c.measureText(txt).width > W * 0.9) { px--; c.font = `${weight} ${px}px ${font}`; }
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, W / 2, y === undefined ? H / 2 + 2 : y);
}
// update only the vertex buffer of a custom mesh (same layout and indices)
function updateGeo(name, P) { const g = GEO[name]; gl.bindBuffer(gl.ARRAY_BUFFER, g.vb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, P); }

// ----- instance batches -----
const STRIDE = 24;
class Batch {
  constructor(prim, cap = 256) { this.prim = prim; this.cap = cap; this.d = new Float32Array(cap * STRIDE); this.n = 0; this.buf = gl.createBuffer(); this.vao = makeVAO(prim, this.buf); this.uploaded = -1; }
  clear() { this.n = 0; }
  push(m, c, uv) {
    if (this.n >= this.cap) { const nd = new Float32Array(this.cap * 2 * STRIDE); nd.set(this.d); this.d = nd; this.cap *= 2; }
    const o = this.n * STRIDE, d = this.d;
    for (let i = 0; i < 16; i++) d[o + i] = m[i];
    d[o + 16] = c[0]; d[o + 17] = c[1]; d[o + 18] = c[2]; d[o + 19] = c[3] || 0;
    if (uv) { d[o + 20] = uv[0]; d[o + 21] = uv[1]; d[o + 22] = uv[2]; d[o + 23] = uv[3]; } else d[o + 20] = d[o + 21] = d[o + 22] = d[o + 23] = 0;
    this.n++;
  }
  upload(usage) { gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); gl.bufferData(gl.ARRAY_BUFFER, this.d.subarray(0, Math.max(1, this.n) * STRIDE), usage); this.uploaded = this.n; }
  draw() { if (!this.n) return; const g = GEO[this.prim]; gl.bindVertexArray(this.vao); gl.drawElementsInstanced(gl.TRIANGLES, g.n, g.it, 0, this.n); }
}
function makeVAO(prim, ibuf) {
  const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, GEO[prim].vb);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 32, 0);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 32, 12);
  gl.enableVertexAttribArray(7); gl.vertexAttribPointer(7, 2, gl.FLOAT, false, 32, 24);
  gl.bindBuffer(gl.ARRAY_BUFFER, ibuf);
  for (let i = 0; i < 4; i++) { gl.enableVertexAttribArray(2 + i); gl.vertexAttribPointer(2 + i, 4, gl.FLOAT, false, STRIDE * 4, i * 16); gl.vertexAttribDivisor(2 + i, 1); }
  gl.enableVertexAttribArray(6); gl.vertexAttribPointer(6, 4, gl.FLOAT, false, STRIDE * 4, 64); gl.vertexAttribDivisor(6, 1);
  gl.enableVertexAttribArray(8); gl.vertexAttribPointer(8, 4, gl.FLOAT, false, STRIDE * 4, 80); gl.vertexAttribDivisor(8, 1);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, GEO[prim].ib);
  gl.bindVertexArray(null); return vao;
}
function makeSet() { const s = {}; for (const p of PRIMS) s[p] = new Batch(p); return s; }
const cone = (px, py, pz, r, h, col, rx = 0, rz = 0, ry = 0) => put('cone', px, py, pz, ry, rx, rz, r * 2, h, r * 2, col);
// room: static, casts no shadow (floor, walls). stat: static furniture. dyn: rebuilt every frame. dynN: per-frame, no shadow (ceiling, windows).
const SET = { room: makeSet(), stat: makeSet(), dyn: makeSet(), dynN: makeSet(), glass: makeSet() };

// ----- scene building API -----
const _TL = new Float32Array(16), _TM = new Float32Array(16);
let PARENT = null, TGT = SET.dyn;
function put(prim, px, py, pz, ry, rx, rz, sx, sy, sz, col, uv) {
  compose(_TL, px, py, pz, ry, rx, rz, sx, sy, sz);
  if (PARENT) { M4.mul(_TM, PARENT, _TL); TGT[prim].push(_TM, col, uv); } else TGT[prim].push(_TL, col, uv);
}
const box = (px, py, pz, sx, sy, sz, col, ry = 0, uv) => put('box', px, py, pz, ry, 0, 0, sx, sy, sz, col, uv);
const cyl = (px, py, pz, r, h, col, rx = 0, rz = 0, ry = 0) => put('cyl', px, py, pz, ry, rx, rz, r * 2, h, r * 2, col);
const sph = (px, py, pz, r, col, sy = 1) => put('sph', px, py, pz, 0, 0, 0, r * 2, r * 2 * sy, r * 2, col);
// matrix stack for hierarchies
const MSTACK = []; for (let i = 0; i < 12; i++) MSTACK.push(new Float32Array(16));
let msp = 0;
function pushXf(px, py, pz, ry, rx = 0, rz = 0, s = 1) {
  const m = MSTACK[msp++]; compose(_TL, px, py, pz, ry, rx, rz, s, s, s);
  if (PARENT) M4.mul(m, PARENT, _TL); else m.set(_TL);
  PARENT = m;
}
function popXf() { msp--; PARENT = msp > 0 ? MSTACK[msp - 1] : null; }
// cylinder between two local points (limbs)
function limb(ax, ay, az, bx, by, bz, r, col, uv) {
  const dx = bx - ax, dy = by - ay, dz = bz - az, L = hyp(dx, dy, dz) || 1e-4;
  const ry = Math.atan2(dx, dz), rx = Math.acos(clamp(dy / L, -1, 1));
  put('cyl', (ax + bx) / 2, (ay + by) / 2, (az + bz) / 2, ry, rx, 0, r * 2, L, r * 2, col, uv);
}

// ----- shared car (sedan, suv, pickup): body with rounded ends, cabin with raked glass, lights, bumpers, wheels in arches -----
function drawCar(x, z, a, col, kind) {
  const c = C(col), dk = shade(c, 0.78), glass = C('#33465a'), chrome = C('#c9ced4');
  pushXf(x, 0, z, a);
  const L = kind === 'suv' ? 4.4 : 4.2, H0 = kind === 'suv' ? 0.42 : 0.32;
  put('box', 0, H0 + 0.33, 0, 0, 0, 0, 1.86, 0.62, L - 0.5, c);
  for (const sz of [-1, 1]) put('sph', 0, H0 + 0.33, sz * (L / 2 - 0.32), 0, 0, 0, 1.86, 0.62, 0.7, c);
  put('box', 0, H0 + 0.63, 0, 0, 0.0, 0, 1.8, 0.03, L - 0.4, dk);   // shoulder line
  // cabin
  const cl = kind === 'suv' ? 2.6 : 2.1, cz = kind === 'suv' ? -0.35 : -0.15, ch = kind === 'suv' ? 0.72 : 0.6, cy = H0 + 0.64;
  put('box', 0, cy + ch / 2, cz, 0, 0, 0, 1.66, ch, cl - 0.5, c);
  put('box', 0, cy + ch - 0.02, cz, 0, 0, 0, 1.6, 0.06, cl - 0.4, dk);
  put('box', 0, cy + ch / 2, cz + cl / 2 - 0.08, 0, -0.6, 0, 1.56, ch * 1.08, 0.08, glass);   // windscreen
  put('box', 0, cy + ch / 2, cz - cl / 2 + 0.12, 0, kind === 'suv' ? 0.12 : 0.55, 0, 1.56, ch * (kind === 'suv' ? 1.0 : 1.08), 0.08, glass);   // rear glass
  for (const sx of [-1, 1]) { put('box', sx * 0.84, cy + ch / 2 + 0.04, cz, 0, 0, 0, 0.04, ch * 0.66, cl - 0.85, glass); box(sx * 0.84, cy + ch / 2 + 0.04, cz + 0.05, 0.05, ch * 0.7, 0.06, c); box(sx * 0.96, cy + 0.06, cz + cl / 2 - 0.2, 0.14, 0.1, 0.16, dk); }
  // lights and bumpers
  for (const sx of [-1, 1]) { put('sph', sx * 0.68, H0 + 0.42, L / 2 - 0.08, 0, 0, 0, 0.32, 0.16, 0.06, C('#fff8e0', 0.5)); put('box', sx * 0.7, H0 + 0.45, -L / 2 + 0.05, 0, 0, 0, 0.34, 0.14, 0.04, C('#c8302a', 0.4)); }
  box(0, H0 + 0.08, L / 2 - 0.02, 1.9, 0.14, 0.16, chrome); box(0, H0 + 0.08, -L / 2 + 0.02, 1.9, 0.14, 0.16, chrome);
  box(0, H0 + 0.3, L / 2 + 0.01, 0.8, 0.16, 0.02, C('#2a2a2e'));   // grille
  // wheels: tyre, hub, arch
  for (const [wx, wz] of [[-0.86, L / 2 - 0.85], [0.86, L / 2 - 0.85], [-0.86, -L / 2 + 0.85], [0.86, -L / 2 + 0.85]]) {
    cyl(wx, 0.34, wz, 0.34, 0.24, C('#1e1e20'), 0, Math.PI / 2); cyl(wx + Math.sign(wx) * 0.12, 0.34, wz, 0.18, 0.02, chrome, 0, Math.PI / 2);
    put('cyl', wx * 1.02, 0.42, wz, 0, 0, Math.PI / 2, 0.86, 0.12, 0.86, dk);
  }
  if (kind === 'pickup') { box(0, H0 + 0.75, -L / 2 + 0.75, 1.8, 0.24, 1.3, c); box(0, H0 + 0.66, -L / 2 + 0.75, 1.6, 0.04, 1.2, dk); }
  popXf();
}

// tapered cylinder (top radius 0.72 of the bottom), same orientation and UVs as 'cyl': for trunks without a ledge
function taperGeo() {
  if (GEO.taper) return; const P = [], I = [], seg = 20, k = 0.72, ny = (0.5 - 0.5 * k), nl = Math.hypot(1, ny);
  for (let i = 0; i <= seg; i++) { const a = i / seg * TAU, x = Math.sin(a), z = Math.cos(a); P.push(x * .5, -.5, z * .5, x / nl, ny / nl, z / nl, i / seg, 0, x * .5 * k, .5, z * .5 * k, x / nl, ny / nl, z / nl, i / seg, 1); }
  for (let i = 0; i < seg; i++) { const b = i * 2; I.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); }
  const c = P.length / 8; P.push(0, .5, 0, 0, 1, 0, .5, .5); for (let i = 0; i <= seg; i++) { const a = i / seg * TAU; P.push(Math.sin(a) * .5 * k, .5, Math.cos(a) * .5 * k, 0, 1, 0, .5, .5); } for (let i = 0; i < seg; i++) I.push(c, c + 1 + i, c + 2 + i);
  addGeo('taper', P, I);
}
// ----- shared cartoon tree -----
// a tapered, slightly leaning trunk with root flare, 3-4 branches forking up into the crown, and leaf clumps at the branch ends
// (lighter on top, darker underneath). Stable per tree: everything comes from o.seed. Draws in local space (works under pushXf).
// o: { h trunk height to the fork, r trunk radius, crown radius, bark, leaf, leaf2, seed, kind: 'round'|'birch'|'apple'|'tall', fruit, uvBark }
function cartoonTree(x, y, z, o) {
  let sd = (o.seed || 1) * 9301 + 49297; const R = () => (sd = (sd * 9301 + 49297) % 233280) / 233280;
  const h = o.h || 3, r = o.r || 0.2, cr = o.crown || 1.6, bark = o.bark, uv = o.uvBark || [17, 0, 0, 0];
  const lean = o.straight ? 0 : (R() - 0.5) * 0.12, la = R() * TAU, lx = Math.sin(la) * lean, lz = Math.cos(la) * lean;
  // root flare
  for (let i = 0; i < 4; i++) { const a = la + i * TAU / 4 + R() * 0.6; limb(x, y + r * 1.2, z, x + Math.sin(a) * r * 2.2, y - 0.02, z + Math.cos(a) * r * 2.2, r * 0.45, bark); }
  // trunk in two tapered pieces
  const mx = x + lx * h * 0.5, mz = z + lz * h * 0.5, tx = x + lx * h, tz = z + lz * h, ty = y + h;
  // one smoothly tapered trunk from the ground to the fork (no ledge)
  taperGeo(); { const dx = tx - x, dy = ty - (y - 0.05), dz = tz - z, L = Math.hypot(dx, dy, dz); put('taper', (x + tx) / 2, (y - 0.05 + ty) / 2, (z + tz) / 2, Math.atan2(dx, dz), Math.acos(clamp(dy / L, -1, 1)), 0, r * 2, L, r * 2, bark, uv); }
  if (o.kind === 'birch') for (let k = 0; k < 7; k++) { const yy = y + 0.4 + k * h * 0.13, a = R() * TAU; put('box', x + lx * (yy - y) + Math.sin(a) * r * 0.95, yy, z + lz * (yy - y) + Math.cos(a) * r * 0.95, a, 0, 0, r * 0.7, 0.035, 0.02, C('#3a3530')); }
  // branches and clumps
  const nb = o.kind === 'tall' ? 3 : 4, ends = [];
  for (let i = 0; i < nb; i++) {
    const a = la + 1.2 + i * TAU / nb + (R() - 0.5) * 0.7, spread = cr * (0.55 + R() * 0.25), up = cr * (0.35 + R() * 0.35) * (o.kind === 'tall' ? 1.6 : 1);
    const sx = lerp(mx, tx, 0.6), sy = y + h * (0.8 + R() * 0.15), sz = lerp(mz, tz, 0.6);
    const ex = tx + Math.sin(a) * spread, ey = ty + up, ez = tz + Math.cos(a) * spread;
    limb(sx, sy, sz, ex, ey, ez, r * 0.42, bark);
    // a little twig fork near the end
    const a2 = a + (R() - 0.5) * 1.6; limb(lerp(sx, ex, 0.6), lerp(sy, ey, 0.6), lerp(sz, ez, 0.6), ex + Math.sin(a2) * cr * 0.3, ey + cr * 0.25, ez + Math.cos(a2) * cr * 0.3, r * 0.22, bark);
    ends.push([ex, ey, ez]);
  }
  ends.push([tx, ty + cr * (o.kind === 'tall' ? 1.5 : 0.9), tz]);
  const lw = o.leaf, hi = o.leaf2 || shade(lw, 1.15), lo = shade(lw, 0.82);
  for (let i = 0; i < ends.length; i++) {
    const [ex, ey, ez] = ends[i], cs = cr * (i === ends.length - 1 ? 0.62 : 0.5 + R() * 0.12);
    put('sph', ex, ey - cs * 0.15, ez, R() * TAU, 0, 0, cs * 2.1, cs * 1.6, cs * 1.9, lo);          // under-shadow
    put('sph', ex + (R() - 0.5) * cs * 0.4, ey + cs * 0.25, ez + (R() - 0.5) * cs * 0.4, R() * TAU, 0, 0, cs * 1.6, cs * 1.35, cs * 1.6, hi);   // sunlit top
  }
  // fill between clumps so the crown reads as one mass
  put('sph', tx, ty + cr * 0.45, tz, la, 0, 0, cr * 1.7, cr * 1.15, cr * 1.7, lw);
  if (o.fruit) for (let i = 0; i < 14; i++) { const e = ends[i % ends.length], a = R() * TAU, rr2 = cr * 0.55; sph(e[0] + Math.sin(a) * rr2, e[1] - cr * 0.2 + R() * cr * 0.4, e[2] + Math.cos(a) * rr2, 0.09, o.fruit); }
  return [tx, ty, tz];
}

// ----- shaders -----
function sh(type, src) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.error(gl.getShaderInfoLog(s), src.split('\n').map((l, i) => (i + 1) + ': ' + l).join('\n')); throw new Error('shader'); } return s; }
function prog(vs, fs) {
  const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.error(gl.getProgramInfoLog(p)); throw new Error('link'); }
  const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i), nm = a.name.replace('[0]', ''); u[nm] = gl.getUniformLocation(p, a.name); }
  return { p, u };
}
const VS_MAIN = `#version 300 es
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=7) in vec2 aUV;
layout(location=2) in vec4 m0; layout(location=3) in vec4 m1; layout(location=4) in vec4 m2; layout(location=5) in vec4 m3;
layout(location=6) in vec4 aC; layout(location=8) in vec4 aR;
uniform mat4 uVP; uniform mat4 uLVP;
out vec3 vW; out vec3 vN; out vec4 vC; out vec2 vUV; out vec4 vR; out vec4 vL;
void main(){ mat4 M=mat4(m0,m1,m2,m3); vec4 w=M*vec4(aP,1.); vW=w.xyz;
 vN=transpose(inverse(mat3(M)))*aN; vC=aC; vUV=aUV; vR=aR; vL=uLVP*w; gl_Position=uVP*w; }`;
// aR: atlas rect when aR.z>0, otherwise aR.x is a procedural material id (1 wood floor, 2 floor tile, 3 rug, 4 wall, 5 quilt, 6 wall tile, 7 stripes)
const FS_MAIN = (mrt) => `#version 300 es
precision highp float; precision highp sampler2DShadow;
in vec3 vW; in vec3 vN; in vec4 vC; in vec2 vUV; in vec4 vR; in vec4 vL;
uniform sampler2DShadow uSh; uniform sampler2D uAtlas; uniform vec3 uLD; uniform vec3 uCam; uniform int uShQ; uniform float uShTex;
uniform vec4 uPL[12]; uniform vec4 uPC[12]; uniform int uNPL; uniform float uAlpha;
uniform vec3 uKey; uniform vec3 uSkyA; uniform vec3 uGndA; uniform vec4 uFog; uniform float uTime;
layout(location=0) out vec4 oC;
${mrt ? 'layout(location=1) out vec4 oN;' : ''}
float h1(float n){ return fract(sin(n)*43758.5453); }
float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ return vn(p)*.55+vn(p*2.13+7.1)*.3+vn(p*4.7+3.3)*.15; }
float shadowF(float nd){ if(uShQ==0) return 1.; vec3 p=vL.xyz/vL.w*.5+.5; if(p.x<0.||p.x>1.||p.y<0.||p.y>1.||p.z>1.) return 1.;
 float b=0.0010+0.0022*(1.-clamp(nd,0.,1.)); float t=1./uShTex; float s=0.;
 if(uShQ==1){ s=texture(uSh,vec3(p.xy,p.z-b)); }
 else if(uShQ==2){ for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++) s+=texture(uSh,vec3(p.xy+vec2(i,j)*t,p.z-b)); s/=9.; }
 else { for(int i=-2;i<=2;i++)for(int j=-2;j<=2;j++) s+=texture(uSh,vec3(p.xy+vec2(i,j)*t*.75,p.z-b)); s/=25.; }
 return s; }
void main(){
 vec3 base=vC.rgb; vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N;
 if(vR.z>0.){ vec4 tx=texture(uAtlas, vR.xy+vUV*vR.zw); if(tx.a<.4) discard; base*=tx.rgb; }
 else if(vR.x>0.5){ float m=vR.x;
  // every pattern fades out as it shrinks toward a pixel (fwidth), so far or steeply viewed surfaces do not shimmer
  if(m<1.5){ float u=vW.z/0.16; float row=floor(u); float px=(vW.x+h1(row*12.9898)*1.3)/1.3; float pl=floor(px);
    float fu=fwidth(u), fx=fwidth(vW.x/1.3);
    base*=mix(0.97,0.86+0.22*h1(row*78.233+pl*37.719),1.-smoothstep(0.3,1.0,fu));
    float gz=abs(fract(u)-.5)*2.; float gx=abs(fract(px)-.5)*2.;
    base*=1.-0.30*smoothstep(0.90,0.99,gz)*(1.-smoothstep(0.12,0.5,fu))-0.28*smoothstep(0.975,0.998,gx)*(1.-smoothstep(0.015,0.07,fx)); }
  else if(m<2.5){ vec2 t=vW.xz/0.3; float ft=max(fwidth(t.x),fwidth(t.y)); vec2 f=abs(fract(t)-.5)*2.; float ch=mod(floor(t.x)+floor(t.y),2.);
    base*=mix(0.975,mix(0.90,1.05,ch),1.-smoothstep(0.3,1.0,ft)); base*=1.-0.28*smoothstep(0.90,0.98,max(f.x,f.y))*(1.-smoothstep(0.12,0.5,ft)); }
  else if(m<3.5){ vec2 q=abs(vUV-.5)*2.; float b=max(q.x,q.y); float sx=vW.x*3.;
    base*=mix(0.965,0.93+0.07*step(0.5,fract(sx)),1.-smoothstep(0.2,0.8,fwidth(sx)));
    base=mix(base,vec3(0.94,0.88,0.76),smoothstep(0.78,0.80,b)*(1.-smoothstep(0.86,0.88,b))*step(0.5,N.y)); }
  else if(m<4.5){ if(abs(N.y)<0.5) base=mix(base,vec3(0.97,0.95,0.90),step(vW.y,0.10)); }
  else if(m<5.5){ vec2 q=vUV*vec2(5.,6.); float fq=max(fwidth(q.x),fwidth(q.y)); float a=abs(fract(q.x+q.y)-.5), b=abs(fract(q.x-q.y)-.5); base*=1.-0.16*(1.-smoothstep(0.0,0.07,min(a,b)))*(1.-smoothstep(0.1,0.4,fq)); }
  else if(m<6.5){ if(abs(N.y)<0.5){ vec2 t=vec2(vW.x+vW.z,vW.y)/0.24; float ft=max(fwidth(t.x),fwidth(t.y)); vec2 f=abs(fract(t)-.5)*2.; base*=1.-0.22*smoothstep(0.90,0.98,max(f.x,f.y))*(1.-smoothstep(0.12,0.5,ft)); if(vW.y>1.3) base=mix(base,vec3(0.95,0.94,0.90),0.75); } }
  else if(m<7.5){ float sv=vUV.y*7.; base*=mix(0.89,0.78+0.22*step(0.5,fract(sv)),1.-smoothstep(0.2,0.8,fwidth(sv))); }
  // ---- outdoor materials (8+) ----
  else if(m<8.5){ vec2 q=vW.xz; float n=fbm(q*.35); float b=fbm(q*3.1); float fq=fwidth(q.x*3.1);   // grass
    base*=0.80+0.30*n; base*=mix(1.,0.88+0.2*b,1.-smoothstep(0.3,1.,fq)); base.g*=1.0+0.06*(n-.5); }
  else if(m<9.5){ vec2 q=vW.xz*2.4+vW.y*1.7; float n=fbm(q); float fq=fwidth(q.x); base*=mix(0.93,0.70+0.5*n,1.-smoothstep(0.3,1.2,fq)); }   // soil
  else if(m<10.5){ vec2 q=vW.xz*1.6; float n=fbm(q), f=vn(vW.xz*14.); float fq=fwidth(vW.x*14.); base*=0.88+0.18*n; base*=mix(1.,0.92+0.14*f,1.-smoothstep(0.3,1.,fq)); }   // asphalt
  else if(m<11.5){ vec2 q=vW.xz; float w=vn(q*1.3+vec2(uTime*.35,uTime*.2))+vn(q*2.7-vec2(uTime*.4,-uTime*.25))*.6;   // water
    base*=0.85+0.28*w; base+=vec3(.5,.6,.6)*smoothstep(1.08,1.3,w)*.35; }
  else if(m<12.5){ vec2 t=vW.xz/1.5; float ft=max(fwidth(t.x),fwidth(t.y)); vec2 f=abs(fract(t)-.5)*2.; float n=vn(vW.xz*3.);   // sidewalk
    base*=0.93+0.1*n; base*=1.-0.25*smoothstep(0.93,0.985,max(f.x,f.y))*(1.-smoothstep(0.12,0.5,ft)); }
  else if(m<13.5){ vec2 q=vW.xz; float n=fbm(q*.35), b=fbm(q*3.1); float fq=fwidth(q.x*3.1);   // terrain mesh: vUV.x = dirt, vUV.y = sand/mud
    vec3 g=vec3(.42,.62,.27)*(0.82+0.3*n)*mix(1.,0.88+0.2*b,1.-smoothstep(0.3,1.,fq)); vec3 d=vec3(.50,.38,.25)*(0.78+0.4*fbm(q*2.)); vec3 sd=vec3(.62,.55,.40)*(0.85+0.25*fbm(q*1.5));
    base=mix(mix(g,d,clamp(vUV.x,0.,1.)),sd,clamp(vUV.y,0.,1.)); }
  else if(m<14.5){ float sv=vW.y/0.2; float fs=fwidth(sv); base*=1.-0.22*smoothstep(0.78,0.95,fract(sv))*(1.-smoothstep(0.2,0.6,fs)); }   // lap siding
  else if(m<15.5){ float sv=(vW.y+vW.x*0.001)/0.17; float row=floor(sv); float sx=(vW.x+vW.z)/0.32+h1(row)*3.; float fs=fwidth(sv);   // shingles
    base*=mix(0.95,0.84+0.2*h1(row*7.+floor(sx)),1.-smoothstep(0.3,1.,fs)); base*=1.-0.3*smoothstep(0.8,0.97,fract(sv))*(1.-smoothstep(0.2,0.6,fs)); }
  else if(m<16.5){ float sv=(vW.x+vW.z)/0.16; float fs=fwidth(sv); base*=mix(0.95,0.88+0.14*h1(floor(sv)),1.-smoothstep(0.3,1.,fs)); base*=1.-0.3*smoothstep(0.9,0.99,fract(sv))*(1.-smoothstep(0.15,0.5,fs)); }   // vertical planks
  else if(m<17.5){ float sv=vUV.x*14.; float n=mix(vn(vec2(sv,vW.y*3.)),vn(vec2(sv-14.,vW.y*3.)),vUV.x); float fs=length(fwidth(vW))*9.; base*=mix(0.9,0.72+0.4*n,1.-smoothstep(0.3,1.2,fs)); }   // bark (blended across the wrap so it has no seam)
  else { float r=floor(vW.y/0.075); vec2 t=vec2((vW.x+vW.z)/0.24+r*.5,vW.y/0.075); float ft=max(fwidth(t.x),fwidth(t.y)); vec2 f=abs(fract(t)-.5)*2.;   // brick
    base*=mix(0.95,0.82+0.24*h2(floor(t)),1.-smoothstep(0.3,1.,ft)); float mo=max(smoothstep(0.90,0.97,f.x),smoothstep(0.80,0.92,f.y)); base=mix(base,vec3(.80,.77,.70),mo*(1.-smoothstep(0.15,0.5,ft))*.8); }
 }
 base=pow(max(base,0.),vec3(2.2));
 vec3 V=normalize(uCam-vW); float dist=length(uCam-vW);
 float nd=dot(N,uLD);
 float band=smoothstep(-0.05,0.05,nd)*0.6+smoothstep(0.42,0.52,nd)*0.4;
 band*=shadowF(nd);
 vec3 hemi=mix(uGndA,uSkyA,N.y*.5+.5);
 vec3 col=base*(hemi+uKey*band);
 for(int i=0;i<12;i++){ if(i>=uNPL) break; vec3 L=uPL[i].xyz-vW; float d=length(L); float a=clamp(1.-d/uPL[i].w,0.,1.); a*=a;
   float df=smoothstep(-0.1,0.25,dot(N,L/d)); col+=base*uPC[i].rgb*a*(0.25+0.75*df); }
 float r=1.-max(dot(N,V),0.); col+=hemi*base*smoothstep(0.62,0.72,r)*0.40;
 float e=vC.a; col=col*(1.-min(e,1.))+base*e*1.4;
 float f=1.-exp(-dist*uFog.w); col=mix(col,uFog.rgb,f*(1.-min(e,1.)*.5));
 col=(col*(2.51*col+0.03))/(col*(2.43*col+0.59)+0.14);
 col=pow(clamp(col,0.,1.),vec3(1./2.2));
 oC=vec4(col,uAlpha<1.?uAlpha*(0.55+0.45*r):1.);
 ${mrt ? 'oN=vec4(N*.5+.5,1.);' : ''}
}`;
const VS_SH = `#version 300 es
layout(location=0) in vec3 aP; layout(location=2) in vec4 m0; layout(location=3) in vec4 m1; layout(location=4) in vec4 m2; layout(location=5) in vec4 m3;
uniform mat4 uLVP; void main(){ gl_Position=uLVP*mat4(m0,m1,m2,m3)*vec4(aP,1.); }`;
const FS_SH = `#version 300 es
precision mediump float; out vec4 o; void main(){ o=vec4(1.); }`;
const VS_FULL = `#version 300 es
const vec2 P[3]=vec2[3](vec2(-1,-1),vec2(3,-1),vec2(-1,3)); out vec2 vUV;
void main(){ vec2 p=P[gl_VertexID]; vUV=p*.5+.5; gl_Position=vec4(p,0.99999,1.); }`;
const FS_POST = `#version 300 es
precision highp float; in vec2 vUV; uniform sampler2D uC; uniform mediump sampler2D uN; uniform highp sampler2D uD; uniform vec2 uPx; uniform float uNear,uFar,uInk,uInkFar;
out vec4 o;
float lin(float d){ float z=d*2.-1.; return 2.*uNear*uFar/(uFar+uNear-z*(uFar-uNear)); }
void main(){ vec3 c=texture(uC,vUV).rgb; float d0=lin(texture(uD,vUV).r); vec3 n0=texture(uN,vUV).rgb*2.-1.;
 float nd=0., dn[4]; vec2 off[4]=vec2[4](vec2(1,0),vec2(-1,0),vec2(0,1),vec2(0,-1));
 for(int i=0;i<4;i++){ vec2 uv=vUV+off[i]*uPx*uInk; dn[i]=lin(texture(uD,uv).r); vec3 ni=texture(uN,uv).rgb*2.-1.; nd+=1.-clamp(dot(ni,n0),0.,1.); }
 // second difference of depth: zero on any flat surface however steeply it is viewed, positive just behind a silhouette
 float dd=max(2.*d0-dn[0]-dn[1],0.)+max(2.*d0-dn[2]-dn[3],0.);
 float e=smoothstep(0.035,0.09,dd/d0)+smoothstep(0.5,0.95,nd)*0.8;
 e=clamp(e,0.,1.)*(1.-smoothstep(uInkFar*.55,uInkFar,d0));
 c=mix(c,c*0.3+vec3(0.05,0.025,0.04),e*0.72);
 vec2 v=vUV-.5; c*=1.-dot(v,v)*0.45;
 o=vec4(c,1.); }`;

const P_MAIN_MRT = prog(VS_MAIN, FS_MAIN(true)), P_MAIN = prog(VS_MAIN, FS_MAIN(false));
const P_SH = prog(VS_SH, FS_SH), P_POST = prog(VS_FULL, FS_POST);
const EMPTY_VAO = gl.createVertexArray();

// ----- atlas (signs, product prints) -----
const ATLAS = { cv: document.createElement('canvas'), tex: gl.createTexture(), rects: {} };
ATLAS.cv.width = 2048; ATLAS.cv.height = 2048;
const actx = ATLAS.cv.getContext('2d');
let atX = 0, atY = 0, atRow = 0;
function atlasRect(name, w, h, draw) {
  if (atX + w > 2048) { atX = 0; atY += atRow + 2; atRow = 0; }
  actx.save(); actx.translate(atX, atY); actx.beginPath(); actx.rect(0, 0, w, h); actx.clip(); draw(actx, w, h); actx.restore();
  // uv with flipY: canvas row 0 -> v=1
  ATLAS.rects[name] = [(atX + .5) / 2048, 1 - (atY + h - .5) / 2048, (w - 1) / 2048, (h - 1) / 2048];
  atX += w + 2; atRow = Math.max(atRow, h);
  return ATLAS.rects[name];
}
function atlasUpload() {
  gl.bindTexture(gl.TEXTURE_2D, ATLAS.tex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, ATLAS.cv); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 8);
}

// ----- render targets -----
const RT = { w: 0, h: 0, q: -1, shadowSize: 0 };
function makeTex(w, h, ifmt, fmt, type, filter) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, ifmt, w, h, 0, fmt, type, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t;
}
function freeRT() {
  for (const k of ['msFbo', 'rsFbo', 'rsFboN', 'dFboR']) if (RT[k]) gl.deleteFramebuffer(RT[k]);
  for (const k of ['msC', 'msN', 'msD']) if (RT[k]) gl.deleteRenderbuffer(RT[k]);
  for (const k of ['tC', 'tN', 'tD']) if (RT[k]) gl.deleteTexture(RT[k]);
  RT.msFbo = null;
}
function setupShadow(size) {
  if (RT.shadowSize === size) return;
  if (RT.shTex) { gl.deleteTexture(RT.shTex); gl.deleteFramebuffer(RT.shFbo); }
  RT.shadowSize = size;
  if (!size) { RT.shTex = makeTex(1, 1, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, gl.NEAREST); }
  else RT.shTex = makeTex(size, size, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, gl.LINEAR);
  gl.bindTexture(gl.TEXTURE_2D, RT.shTex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
  RT.shFbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, RT.shFbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, RT.shTex, 0);
  gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
}
function setupRT(w, h, q) {
  const Q = QUALITY[q];
  setupShadow(Q.shadow);
  if (RT.w === w && RT.h === h && RT.q === q) return;
  freeRT(); RT.w = w; RT.h = h; RT.q = q;
  if (!Q.post) return;
  const samples = Math.min(Q.msaa, gl.getParameter(gl.MAX_SAMPLES));
  RT.msFbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, RT.msFbo);
  const rb = (fmt, att) => { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, fmt, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, att, gl.RENDERBUFFER, r); return r; };
  RT.msC = rb(gl.RGBA8, gl.COLOR_ATTACHMENT0); RT.msN = rb(gl.RGBA8, gl.COLOR_ATTACHMENT1); RT.msD = rb(gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT);
  gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
  RT.tC = makeTex(w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.NEAREST); RT.tN = makeTex(w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.NEAREST);
  RT.tD = makeTex(w, h, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, gl.NEAREST);
  RT.rsFbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, RT.rsFbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, RT.tC, 0);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, RT.tD, 0);
  RT.rsFboN = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, RT.rsFboN);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, RT.tN, 0);
  const st = gl.checkFramebufferStatus(gl.FRAMEBUFFER); if (st !== gl.FRAMEBUFFER_COMPLETE) console.warn('fbo', st);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
}

// ----- camera + lights state -----
const CAM = { pos: [0, 5, 10], tgt: [0, 0, 0], fov: 60 * Math.PI / 180, near: 0.06, far: 60, V: new Float32Array(16), P: new Float32Array(16), VP: new Float32Array(16), IVP: new Float32Array(16) };
const LIGHT = { dir: [0.22, 0.95, 0.2], LVP: new Float32Array(16), key: [1, 1, 1], sky: [0.5, 0.5, 0.5], gnd: [0.3, 0.3, 0.3], fog: [0.8, 0.8, 0.8, 0.004], bg: null, center: [0, 0, 0], ext: 8.6, inkFar: 26 };
const CLOCK = { t: 0 };
function setLightDir(x, y, z) { const l = hyp(x, y, z); LIGHT.dir = [x / l, y / l, z / l]; }
setLightDir(0.22, 0.95, 0.2);
const PL = new Float32Array(48), PC = new Float32Array(48); let NPL = 0;
function addPL(x, y, z, r, cr, cg, cb) { if (NPL >= 12) return; PL.set([x, y, z, r], NPL * 4); PC.set([cr, cg, cb, 0], NPL * 4); NPL++; }
const RSTAT = { scale: 1, draws: 0, inst: 0, fps: 60 };
const _lv = new Float32Array(16), _lp = new Float32Array(16);

function drawSet(set) { for (const p of PRIMS) { const b = set[p]; if (b.n) { b.draw(); RSTAT.draws++; RSTAT.inst += b.n; } } }
function bindMain(P) {
  gl.useProgram(P.p); const u = P.u;
  gl.uniformMatrix4fv(u.uVP, false, CAM.VP); gl.uniformMatrix4fv(u.uLVP, false, LIGHT.LVP);
  gl.uniform3fv(u.uLD, LIGHT.dir); gl.uniform3fv(u.uCam, CAM.pos); gl.uniform1i(u.uShQ, QUALITY[RT.q].shadow ? QUALITY[RT.q].shq : 0);
  gl.uniform1f(u.uShTex, RT.shadowSize || 1); gl.uniform4fv(u.uPL, PL); gl.uniform4fv(u.uPC, PC); gl.uniform1i(u.uNPL, NPL);
  gl.uniform3fv(u.uKey, LIGHT.key); gl.uniform3fv(u.uSkyA, LIGHT.sky); gl.uniform3fv(u.uGndA, LIGHT.gnd); gl.uniform4fv(u.uFog, LIGHT.fog);
  gl.uniform1f(u.uAlpha, 1); gl.uniform1f(u.uTime, CLOCK.t);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, RT.shTex); gl.uniform1i(u.uSh, 0);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, ATLAS.tex); gl.uniform1i(u.uAtlas, 1);
}
function renderFrame(q) {
  const Q = QUALITY[q];
  const cssW = canvas.clientWidth || innerWidth, cssH = canvas.clientHeight || innerHeight;
  let dpr = Math.min(devicePixelRatio || 1, Q.dpr) * Q.scale;
  if (Q.budget && cssW * cssH * dpr * dpr > Q.budget) dpr = Math.sqrt(Q.budget / (cssW * cssH));
  RSTAT.scale = dpr;
  const w = Math.max(2, Math.round(cssW * dpr)), h = Math.max(2, Math.round(cssH * dpr));
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  setupRT(w, h, q);
  RSTAT.draws = 0; RSTAT.inst = 0;
  const asp = w / h; let fov = CAM.fov; if (asp < 1.1) fov = 2 * Math.atan(Math.tan(CAM.fov / 2) * Math.min(1.7, 1.1 / asp));
  M4.persp(CAM.P, fov, asp, CAM.near, CAM.far); M4.lookAt(CAM.V, CAM.pos, CAM.tgt, [0, 1, 0]); M4.mul(CAM.VP, CAM.P, CAM.V); M4.invert(CAM.IVP, CAM.VP);
  for (const p of PRIMS) {
    SET.dyn[p].upload(gl.DYNAMIC_DRAW); SET.dynN[p].upload(gl.DYNAMIC_DRAW); SET.glass[p].upload(gl.DYNAMIC_DRAW);
    if (SET.stat[p].uploaded !== SET.stat[p].n) SET.stat[p].upload(gl.STATIC_DRAW);
    if (SET.room[p].uploaded !== SET.room[p].n) SET.room[p].upload(gl.STATIC_DRAW);
  }
  gl.disable(gl.CULL_FACE); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND);
  if (Q.shadow) {
    const ext = LIGHT.ext, L = LIGHT.dir, texel = ext * 2 / Q.shadow, Cc = LIGHT.center, D = 30;
    M4.lookAt(_lv, [Cc[0] + L[0] * D, Cc[1] + L[1] * D, Cc[2] + L[2] * D], Cc, [0, 0, -1]);
    _lv[12] = Math.round(_lv[12] / texel) * texel; _lv[13] = Math.round(_lv[13] / texel) * texel;
    M4.ortho(_lp, -ext, ext, -ext, ext, 1, 70); M4.mul(LIGHT.LVP, _lp, _lv);
    gl.bindFramebuffer(gl.FRAMEBUFFER, RT.shFbo); gl.viewport(0, 0, Q.shadow, Q.shadow); gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(P_SH.p); gl.uniformMatrix4fv(P_SH.u.uLVP, false, LIGHT.LVP);
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3);
    for (const p of PRIMS) { if (p === 'quad') continue; SET.stat[p].draw(); SET.dyn[p].draw(); }
    gl.disable(gl.POLYGON_OFFSET_FILL);
  }
  const mrt = Q.post;
  gl.bindFramebuffer(gl.FRAMEBUFFER, mrt ? RT.msFbo : null); gl.viewport(0, 0, w, h);
  const bg = LIGHT.bg || [LIGHT.fog[0] * 0.25, LIGHT.fog[1] * 0.25, LIGHT.fog[2] * 0.3]; gl.clearColor(bg[0], bg[1], bg[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  const PM = mrt ? P_MAIN_MRT : P_MAIN; bindMain(PM);
  drawSet(SET.room); drawSet(SET.stat); drawSet(SET.dynN); drawSet(SET.dyn);
  gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
  if (mrt) gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.NONE]);
  gl.uniform1f(PM.u.uAlpha, LIGHT.glassA || 0.30); drawSet(SET.glass);
  if (mrt) gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
  gl.depthMask(true); gl.disable(gl.BLEND);
  if (mrt) {
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, RT.msFbo);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, RT.rsFbo); gl.readBuffer(gl.COLOR_ATTACHMENT0);
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, RT.rsFboN); gl.readBuffer(gl.COLOR_ATTACHMENT1);
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.disable(gl.DEPTH_TEST);
    gl.useProgram(P_POST.p); const u = P_POST.u;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, RT.tC); gl.uniform1i(u.uC, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, RT.tN); gl.uniform1i(u.uN, 1);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, RT.tD); gl.uniform1i(u.uD, 2);
    gl.uniform2f(u.uPx, 1 / w, 1 / h); gl.uniform1f(u.uNear, CAM.near); gl.uniform1f(u.uFar, CAM.far); gl.uniform1f(u.uInk, Math.max(1, h / 900)); gl.uniform1f(u.uInkFar, LIGHT.inkFar || 26);
    gl.bindVertexArray(EMPTY_VAO); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.DEPTH_TEST);
  }
  gl.bindVertexArray(null);
}
function project(x, y, z, out) {
  const m = CAM.VP, cx = m[0] * x + m[4] * y + m[8] * z + m[12], cy = m[1] * x + m[5] * y + m[9] * z + m[13], cw = m[3] * x + m[7] * y + m[11] * z + m[15];
  if (cw < 0.05) return false;
  out[0] = (cx / cw * .5 + .5) * (canvas.clientWidth || innerWidth); out[1] = (1 - (cy / cw * .5 + .5)) * (canvas.clientHeight || innerHeight); out[2] = cw; return true;
}

'use strict';
// Shared helpers: math, seeded random, noise, saves, quality tiers.
const TAU = Math.PI * 2, PI = Math.PI, DEG = Math.PI / 180;
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > PI) d -= TAU; if (d < -PI) d += TAU; return d; };
const URLP = new URLSearchParams(location.search);
const TEST = URLP.has('test');

function makeRng(seed) {
  let a = seed >>> 0;
  const f = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.range = (lo, hi) => lo + (hi - lo) * f();
  f.int = (lo, hi) => lo + Math.floor(f() * (hi - lo + 1));
  f.pick = (arr) => arr[Math.floor(f() * arr.length)];
  f.sign = () => f() < .5 ? -1 : 1;
  return f;
}
let R = makeRng(7);                                        // level building (fixed per level, so a level is always the same)
let rnd = TEST ? makeRng(+(URLP.get('seed') || 11)) : Math.random;   // play (seeded in tests)
const rr = (a, b) => a + (b - a) * rnd();

const V = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  scl: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
  mad: (a, b, s) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: (a) => Math.hypot(a[0], a[1], a[2]),
  dist: (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]),
  dist2: (a, b) => { const x = a[0] - b[0], y = a[1] - b[1], z = a[2] - b[2]; return x * x + y * y + z * z; },
  norm: (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  lerp: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
  mul: (a, b) => [a[0] * b[0], a[1] * b[1], a[2] * b[2]],
};
function rotAxis(v, k, a) {
  const c = Math.cos(a), s = Math.sin(a), d = V.dot(k, v), x = V.cross(k, v);
  return [v[0] * c + x[0] * s + k[0] * d * (1 - c), v[1] * c + x[1] * s + k[1] * d * (1 - c), v[2] * c + x[2] * s + k[2] * d * (1 - c)];
}

const M4 = {
  ident: () => { const m = new Float32Array(16); m[0] = m[5] = m[10] = m[15] = 1; return m; },
  persp(fovy, asp, n, f) { const t = 1 / Math.tan(fovy / 2), m = new Float32Array(16); m[0] = t / asp; m[5] = t; m[10] = (f + n) / (n - f); m[11] = -1; m[14] = 2 * f * n / (n - f); return m; },
  view(eye, r, u, f) {
    const m = new Float32Array(16);
    m[0] = r[0]; m[4] = r[1]; m[8] = r[2]; m[1] = u[0]; m[5] = u[1]; m[9] = u[2]; m[2] = -f[0]; m[6] = -f[1]; m[10] = -f[2];
    m[12] = -V.dot(r, eye); m[13] = -V.dot(u, eye); m[14] = V.dot(f, eye); m[15] = 1; return m;
  },
  mul(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; },
  inv(m) {
    const o = new Float32Array(16), a = m;
    const b00 = a[0] * a[5] - a[1] * a[4], b01 = a[0] * a[6] - a[2] * a[4], b02 = a[0] * a[7] - a[3] * a[4], b03 = a[1] * a[6] - a[2] * a[5], b04 = a[1] * a[7] - a[3] * a[5], b05 = a[2] * a[7] - a[3] * a[6];
    const b06 = a[8] * a[13] - a[9] * a[12], b07 = a[8] * a[14] - a[10] * a[12], b08 = a[8] * a[15] - a[11] * a[12], b09 = a[9] * a[14] - a[10] * a[13], b10 = a[9] * a[15] - a[11] * a[13], b11 = a[10] * a[15] - a[11] * a[14];
    let d = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06; if (!d) return M4.ident(); d = 1 / d;
    o[0] = (a[5] * b11 - a[6] * b10 + a[7] * b09) * d; o[1] = (a[2] * b10 - a[1] * b11 - a[3] * b09) * d; o[2] = (a[13] * b05 - a[14] * b04 + a[15] * b03) * d; o[3] = (a[10] * b04 - a[9] * b05 - a[11] * b03) * d;
    o[4] = (a[6] * b08 - a[4] * b11 - a[7] * b07) * d; o[5] = (a[0] * b11 - a[2] * b08 + a[3] * b07) * d; o[6] = (a[14] * b02 - a[12] * b05 - a[15] * b01) * d; o[7] = (a[8] * b05 - a[10] * b02 + a[11] * b01) * d;
    o[8] = (a[4] * b10 - a[5] * b08 + a[7] * b06) * d; o[9] = (a[1] * b08 - a[0] * b10 - a[3] * b06) * d; o[10] = (a[12] * b04 - a[13] * b02 + a[15] * b00) * d; o[11] = (a[9] * b02 - a[8] * b04 - a[11] * b00) * d;
    o[12] = (a[5] * b07 - a[4] * b09 - a[6] * b06) * d; o[13] = (a[0] * b09 - a[1] * b07 + a[2] * b06) * d; o[14] = (a[13] * b01 - a[12] * b03 - a[14] * b00) * d; o[15] = (a[8] * b03 - a[9] * b01 + a[10] * b00) * d;
    return o;
  },
};

// A frame = {p, x, y, z}: origin and orthonormal axes. Used by props, weapons and creatures.
const frame = (p, x, y, z) => ({ p, x, y, z });
const IDF = (p) => ({ p: p || [0, 0, 0], x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] });
const yawF = (p, a) => { const c = Math.cos(a), s = Math.sin(a); return { p, x: [c, 0, -s], y: [0, 1, 0], z: [s, 0, c] }; };   // local +z looks along (sin a, 0, cos a)
function lookF(p, fwd, up) {
  const z = V.norm(fwd); let x = V.cross(up || [0, 1, 0], z); if (V.len(x) < 1e-4) x = Math.abs(z[1]) > .9 ? [1, 0, 0] : [0, 0, 1]; x = V.norm(x);
  return { p, x, y: V.cross(z, x), z };
}
const fpt = (F, a, b, c) => [F.p[0] + F.x[0] * a + F.y[0] * b + F.z[0] * c, F.p[1] + F.x[1] * a + F.y[1] * b + F.z[1] * c, F.p[2] + F.x[2] * a + F.y[2] * b + F.z[2] * c];
const fdir = (F, a, b, c) => [F.x[0] * a + F.y[0] * b + F.z[0] * c, F.x[1] * a + F.y[1] * b + F.z[1] * c, F.x[2] * a + F.y[2] * b + F.z[2] * c];
const fmove = (F, a, b, c) => ({ p: fpt(F, a, b, c), x: F.x, y: F.y, z: F.z });
function frot(F, ax, a) { if (!a) return F; const k = F[ax], o = { p: F.p, x: F.x, y: F.y, z: F.z }; for (const n of ['x', 'y', 'z']) if (n !== ax) o[n] = rotAxis(F[n], k, a); return o; }
const fmul = (F, L) => ({ p: fpt(F, L.p[0], L.p[1], L.p[2]), x: fdir(F, L.x[0], L.x[1], L.x[2]), y: fdir(F, L.y[0], L.y[1], L.y[2]), z: fdir(F, L.z[0], L.z[1], L.z[2]) });
const finv = (F, p) => { const d = V.sub(p, F.p); return [V.dot(d, F.x), V.dot(d, F.y), V.dot(d, F.z)]; };

// value noise for geometry
function hash3(x, y, z) { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); h ^= h >>> 16; return (h >>> 0) / 4294967296; }
function vnoise(x, y, z) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z); let fx = x - ix, fy = y - iy, fz = z - iz;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); fz = fz * fz * (3 - 2 * fz);
  const a = hash3(ix, iy, iz), b = hash3(ix + 1, iy, iz), c = hash3(ix, iy + 1, iz), d = hash3(ix + 1, iy + 1, iz), e = hash3(ix, iy, iz + 1), f = hash3(ix + 1, iy, iz + 1), g = hash3(ix, iy + 1, iz + 1), h = hash3(ix + 1, iy + 1, iz + 1);
  const x1 = a + (b - a) * fx, x2 = c + (d - c) * fx, x3 = e + (f - e) * fx, x4 = g + (h - g) * fx, y1 = x1 + (x2 - x1) * fy, y2 = x3 + (x4 - x3) * fy;
  return y1 + (y2 - y1) * fz;
}
const sn = (x, y, z) => vnoise(x, y, z) * 2 - 1;
const fbm3 = (x, y, z) => sn(x, y, z) * .55 + sn(x * 2.1 + 9, y * 2.1, z * 2.1) * .28 + sn(x * 4.3, y * 4.3 + 7, z * 4.3) * .14;

const MEM = {};   // saves live in the browser; where a page may not store anything they last until it is closed
const SAVE = {
  get(k, d) { try { const v = localStorage.getItem('marrowdeep.' + k); if (v !== null) return JSON.parse(v); } catch (e) { /* no storage here */ } try { return k in MEM ? JSON.parse(MEM[k]) : d; } catch (e) { return d; } },
  set(k, v) { if (TEST && !URLP.has('save')) return; MEM[k] = JSON.stringify(v); try { localStorage.setItem('marrowdeep.' + k, MEM[k]); } catch (e) { /* no storage here */ } },
  del(k) { delete MEM[k]; try { localStorage.removeItem('marrowdeep.' + k); } catch (e) { /* no storage here */ } },
};

// Quality tiers. MAX trades nothing away; HIGH adds a pixel budget with an adaptive render scale.
const QUALITY = [
  { name: 'LOW', dpr: 1, scale: .75, msaa: 0, tex: 256, lights: 5, lampSh: 512, pcf: 1, tile: 0, dyn: 0, ao: 0, vol: 0, volDiv: 2, volL: 0, probe: 32, bloom: 3, budget: 0, parts: 500, decals: 60, crea: .034, ca: 0 },
  { name: 'MEDIUM', dpr: 1.25, scale: .9, msaa: 2, tex: 512, lights: 7, lampSh: 1024, pcf: 4, tile: 256, dyn: 1, ao: 0, vol: 9, volDiv: 3, volL: 3, probe: 48, bloom: 4, budget: 1.6e6, parts: 900, decals: 110, crea: .027, ca: 0 },
  { name: 'HIGH', dpr: 2, scale: 1, msaa: 4, tex: 768, lights: 9, lampSh: 1536, pcf: 8, tile: 512, dyn: 2, ao: 8, vol: 16, volDiv: 2, volL: 5, probe: 64, bloom: 5, budget: 2.6e6, parts: 1600, decals: 200, crea: .021, ca: .006 },
  { name: 'MAX', dpr: 8, scale: 1, msaa: 4, tex: 1024, lights: 12, lampSh: 2048, pcf: 14, tile: 512, dyn: 4, ao: 14, vol: 28, volDiv: 2, volL: 7, probe: 128, bloom: 6, budget: 0, parts: 2600, decals: 320, crea: .017, ca: .006 },
];
// comfort settings: less flashing, less gore
const OPT = { calm: SAVE.get('calm', false), gore: SAVE.get('gore', true), aim: Math.max(0, Math.min(2, +SAVE.get('aim', 1) || 0)) };

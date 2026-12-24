'use strict';
// Shared helpers: math, frames, seeded random, noise, saves, quality tiers.
// World axes: x right (starboard), y up, z forward (bow). A frame {p,x,y,z} always has z = cross(x, y) by formula.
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
let R = makeRng(7);                                                  // building ships and scenery (always the same result)
let rnd = TEST ? makeRng(+(URLP.get('seed') || 11)) : Math.random;   // play
const fr = Math.random;                                              // pure decoration (never touches the rules)
const rr = (a, b) => a + (b - a) * rnd();
const frr = (a, b) => a + (b - a) * fr();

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
  neg: (a) => [-a[0], -a[1], -a[2]],
};
const rdir = (f) => { const r = f || fr, z = r() * 2 - 1, a = r() * TAU, s = Math.sqrt(1 - z * z); return [s * Math.cos(a), z, s * Math.sin(a)]; };
function rotAxis(v, k, a) {
  const c = Math.cos(a), s = Math.sin(a), d = V.dot(k, v), x = V.cross(k, v);
  return [v[0] * c + x[0] * s + k[0] * d * (1 - c), v[1] * c + x[1] * s + k[1] * d * (1 - c), v[2] * c + x[2] * s + k[2] * d * (1 - c)];
}

// frames
const IDF = (p) => ({ p: p || [0, 0, 0], x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] });
function lookF(p, fwd, up) {
  const z = V.norm(fwd); let x = V.cross(up || [0, 1, 0], z); if (V.len(x) < 1e-4) x = V.cross([0, 0, 1], z); if (V.len(x) < 1e-4) x = [1, 0, 0]; x = V.norm(x);
  return { p, x, y: V.cross(z, x), z };
}
// yaw turns the bow toward starboard, pitch raises it, roll drops the starboard side
function eulF(p, yaw, pitch, roll) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  const z = [sy * cp, sp, cy * cp]; let x = [cy, 0, -sy], y = V.cross(z, x);
  if (roll) { const c = Math.cos(roll), s = Math.sin(roll), x2 = V.add(V.scl(x, c), V.scl(y, -s)); y = V.add(V.scl(y, c), V.scl(x, s)); x = x2; }
  return { p, x, y, z };
}
const fpt = (F, a, b, c) => [F.p[0] + F.x[0] * a + F.y[0] * b + F.z[0] * c, F.p[1] + F.x[1] * a + F.y[1] * b + F.z[1] * c, F.p[2] + F.x[2] * a + F.y[2] * b + F.z[2] * c];
const fpv = (F, v) => fpt(F, v[0], v[1], v[2]);
const fdir = (F, v) => [F.x[0] * v[0] + F.y[0] * v[1] + F.z[0] * v[2], F.x[1] * v[0] + F.y[1] * v[1] + F.z[1] * v[2], F.x[2] * v[0] + F.y[2] * v[1] + F.z[2] * v[2]];
const fmul = (F, L) => ({ p: fpv(F, L.p), x: fdir(F, L.x), y: fdir(F, L.y), z: fdir(F, L.z) });
const finv = (F, p) => { const d = V.sub(p, F.p); return [V.dot(d, F.x), V.dot(d, F.y), V.dot(d, F.z)]; };
const finvd = (F, d) => [V.dot(d, F.x), V.dot(d, F.y), V.dot(d, F.z)];
function frot(F, ax, a) { if (!a) return F; const k = F[ax], o = { p: F.p, x: F.x, y: F.y, z: F.z }; for (const n of ['x', 'y', 'z']) if (n !== ax) o[n] = rotAxis(F[n], k, a); return o; }
function fslerp(A, B, t) { // good enough for small steps: blend the axes and square them up again
  const z = V.norm(V.lerp(A.z, B.z, t)), y0 = V.lerp(A.y, B.y, t), x = V.norm(V.cross(y0, z)); return { p: V.lerp(A.p, B.p, t), x, y: V.cross(z, x), z };
}

const M4 = {
  ident: () => { const m = new Float32Array(16); m[0] = m[5] = m[10] = m[15] = 1; return m; },
  persp(tx, ty, n, f) { const m = new Float32Array(16); m[0] = 1 / tx; m[5] = 1 / ty; m[10] = (f + n) / (f - n); m[11] = 1; m[14] = -2 * f * n / (f - n); return m; },
  ortho(r, n, f) { const m = new Float32Array(16); m[0] = 1 / r; m[5] = 1 / r; m[10] = 2 / (f - n); m[14] = -(f + n) / (f - n); m[15] = 1; return m; },
  view(F, eye) { const m = new Float32Array(16), e = eye || F.p; m[0] = F.x[0]; m[4] = F.x[1]; m[8] = F.x[2]; m[1] = F.y[0]; m[5] = F.y[1]; m[9] = F.y[2]; m[2] = F.z[0]; m[6] = F.z[1]; m[10] = F.z[2]; m[12] = -V.dot(F.x, e); m[13] = -V.dot(F.y, e); m[14] = -V.dot(F.z, e); m[15] = 1; return m; },
  mul(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; },
};

// value noise for geometry
function hash3(x, y, z) { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); h ^= h >>> 16; return (h >>> 0) / 4294967296; }
function vnoise(x, y, z) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z); let fx = x - ix, fy = y - iy, fz = z - iz;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); fz = fz * fz * (3 - 2 * fz);
  const a = hash3(ix, iy, iz), b = hash3(ix + 1, iy, iz), c = hash3(ix, iy + 1, iz), d = hash3(ix + 1, iy + 1, iz), e = hash3(ix, iy, iz + 1), f = hash3(ix + 1, iy, iz + 1), g = hash3(ix, iy + 1, iz + 1), h = hash3(ix + 1, iy + 1, iz + 1);
  const x1 = a + (b - a) * fx, x2 = c + (d - c) * fx, x3 = e + (f - e) * fx, x4 = g + (h - g) * fx, y1 = x1 + (x2 - x1) * fy, y2 = x3 + (x4 - x3) * fy;
  return y1 + (y2 - y1) * fz;
}
const sn3 = (x, y, z) => vnoise(x, y, z) * 2 - 1;

const MEM = {};   // saves live in the browser; where a page may not store anything they last until it is closed
const SAVE = {
  get(k, d) { try { const v = localStorage.getItem('starfighter.' + k); if (v !== null) return JSON.parse(v); } catch (e) { /* no storage here */ } try { return k in MEM ? JSON.parse(MEM[k]) : d; } catch (e) { return d; } },
  set(k, v) { if (TEST && !URLP.has('save')) return; MEM[k] = JSON.stringify(v); try { localStorage.setItem('starfighter.' + k, MEM[k]); } catch (e) { /* no storage here */ } },
  del(k) { delete MEM[k]; try { localStorage.removeItem('starfighter.' + k); } catch (e) { /* no storage here */ } },
};

// Quality tiers. MAX trades nothing away; HIGH and below add a pixel budget with an adaptive render scale.
//   dens: how densely hulls are covered in real parts. tex: painted surface size. sky: size of one face of the baked sky.
const QUALITY = [
  { name: 'LOW', dpr: 1, scale: .8, msaa: 0, tex: 512, aniso: 2, dens: .34, lights: 4, shadow: 0, pcf: 1, ao: 0, bloom: 4, budget: 1.0e6, sky: 512, march: .5, skyRate: 1, gas: 5, gasN: 18, fire: 5, parts: 700, stars: 2600, fleet: .45, decals: 60, shafts: 0, lod: .55 },
  { name: 'MEDIUM', dpr: 1.5, scale: 1, msaa: 4, tex: 512, aniso: 4, dens: .6, lights: 7, shadow: 1024, pcf: 4, ao: 0, bloom: 5, budget: 1.8e6, sky: 768, march: .7, skyRate: 1, gas: 4, gasN: 24, fire: 7, parts: 1300, stars: 4200, fleet: .7, decals: 110, shafts: 0, lod: .8 },
  { name: 'HIGH', dpr: 2, scale: 1, msaa: 4, tex: 1024, aniso: 8, dens: 1, lights: 10, shadow: 2048, pcf: 8, ao: 10, bloom: 6, budget: 2.9e6, sky: 1280, march: 1, skyRate: 1, gas: 3, gasN: 34, fire: 10, parts: 2400, stars: 6500, fleet: 1, decals: 200, shafts: 1, lod: 1 },
  { name: 'MAX', dpr: 8, scale: 1, msaa: 4, tex: 1024, aniso: 16, dens: 1.45, lights: 16, shadow: 3072, pcf: 14, ao: 16, bloom: 7, budget: 0, sky: 2048, march: 1.5, skyRate: 2, gas: 2, gasN: 48, fire: 16, parts: 3600, stars: 9000, fleet: 1.4, decals: 320, shafts: 1, lod: 1.6 },
];
const phoneLike = () => { try { return matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches; } catch (e) { return false; } };
let QI = (() => { const n = URLP.get('q'), i = n ? QUALITY.findIndex(q => q.name.toLowerCase() === n) : -1; if (i >= 0) return i; const s = SAVE.get('quality', null); return s === null ? (phoneLike() ? 1 : 2) : clamp(s | 0, 0, 3); })();
const OPT = { calm: SAVE.get('calm', false), aim: clamp(+SAVE.get('aim', 1), 0, 2), diff: clamp(SAVE.get('diff', 1) | 0, 0, 2), auto: SAVE.get('auto', null), subs: SAVE.get('subs', true) };
const $ = (id) => document.getElementById(id);

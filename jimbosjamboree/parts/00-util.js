'use strict';
// maths, dice, noise, saving. No page or graphics calls here: the tests run this file in Node.
const TAU = Math.PI * 2, PI = Math.PI;
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const mod = (a, n) => ((a % n) + n) % n, damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt)), hyp = Math.hypot;
const angd = (a, b) => { let d = (b - a) % TAU; if (d > PI) d -= TAU; if (d < -PI) d += TAU; return d; };
const hex = (h) => { const n = parseInt(h.slice(1), 16), f = (x) => Math.pow(x / 255, 2.2); return [f(n >> 16 & 255), f(n >> 8 & 255), f(n & 255)]; };
function rng(seed) {
  let s = (seed >>> 0) || 1;
  const f = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  f.r = (a, b) => a + (b - a) * f(); f.i = (n) => f() * n | 0; f.pick = (a) => a[f() * a.length | 0]; f.s = () => f() * 2 - 1; f.chance = (p) => f() < p;
  f.shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = f() * (i + 1) | 0;[a[i], a[j]] = [a[j], a[i]]; } return a; };
  return f;
}
const VR = rng(77);   // dice for looks only; the game's own dice live in the race
const h2 = (x, y, s = 0) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1274126177) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
function vnoise(x, y, s = 0) { const xi = Math.floor(x), yi = Math.floor(y); let fx = x - xi, fy = y - yi; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); return lerp(lerp(h2(xi, yi, s), h2(xi + 1, yi, s), fx), lerp(h2(xi, yi + 1, s), h2(xi + 1, yi + 1, s), fx), fy); }
function fbm(x, y, o = 4, s = 0) { let a = .5, v = 0, n = 0; for (let i = 0; i < o; i++) { v += a * vnoise(x, y, s + i); n += a; a *= .5; x = x * 2.03 + 11.3; y = y * 2.03 + 7.9; } return v / n; }

// affine transforms: 12 numbers, three rows [x y z t]
const A = {
  id: () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0],
  mul(a, b) { const o = new Array(12); for (let r = 0; r < 12; r += 4) for (let c = 0; c < 4; c++) o[r + c] = a[r] * b[c] + a[r + 1] * b[4 + c] + a[r + 2] * b[8 + c] + (c === 3 ? a[r + 3] : 0); return o; },
  mv: (x, y, z) => [1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z],
  rx(a) { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, 0, c, -s, 0, 0, s, c, 0]; },
  ry(a) { const c = Math.cos(a), s = Math.sin(a); return [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0]; },
  rz(a) { const c = Math.cos(a), s = Math.sin(a); return [c, -s, 0, 0, s, c, 0, 0, 0, 0, 1, 0]; },
  sc: (x, y = x, z = x) => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0],
  // yaw about y, then pitch about x (positive = nose down), then roll about z
  tr(x, y, z, yaw = 0, pitch = 0, roll = 0, s = 1) { let m = A.ry(yaw); if (pitch) m = A.mul(m, A.rx(pitch)); if (roll) m = A.mul(m, A.rz(roll)); if (s !== 1) m = A.mul(m, A.sc(s)); m[3] = x; m[7] = y; m[11] = z; return m; },
  pt: (m, x, y, z) => [m[0] * x + m[1] * y + m[2] * z + m[3], m[4] * x + m[5] * y + m[6] * z + m[7], m[8] * x + m[9] * y + m[10] * z + m[11]],
  dir: (m, x, y, z) => [m[0] * x + m[1] * y + m[2] * z, m[4] * x + m[5] * y + m[6] * z, m[8] * x + m[9] * y + m[10] * z],
  inv(m) { const [a, b, c, x, d, e, f, y, g, h, i, z] = m, A0 = e * i - f * h, B0 = f * g - d * i, C0 = d * h - e * g, q = 1 / (a * A0 + b * B0 + c * C0), o = [A0 * q, (c * h - b * i) * q, (b * f - c * e) * q, 0, B0 * q, (a * i - c * g) * q, (c * d - a * f) * q, 0, C0 * q, (b * g - a * h) * q, (a * e - b * d) * q, 0]; o[3] = -(o[0] * x + o[1] * y + o[2] * z); o[7] = -(o[4] * x + o[5] * y + o[6] * z); o[11] = -(o[8] * x + o[9] * y + o[10] * z); return o; },
  // turns local +y onto direction d, at p
  along(p, d) { const l = hyp(d[0], d[1], d[2]) || 1, y = [d[0] / l, d[1] / l, d[2] / l], u = Math.abs(y[1]) > .9 ? [0, 0, 1] : [0, 1, 0]; let x = V.nrm(V.cross(u, y)); const z = V.cross(x, y); return [x[0], y[0], z[0], p[0], x[1], y[1], z[1], p[1], x[2], y[2], z[2], p[2]]; },
  lerp(a, b, t) { const o = new Array(12); for (let i = 0; i < 12; i++) o[i] = a[i] + (b[i] - a[i]) * t; return o; }
};
const V = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: (a) => hyp(a[0], a[1], a[2]), nrm(a) { const l = hyp(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, lerp: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
  dist: (a, b) => hyp(a[0] - b[0], a[1] - b[1], a[2] - b[2])
};
// column-major 4x4 for the graphics card
const M4 = {
  mul(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; },
  persp(fy, as, n, f) { const t = 1 / Math.tan(fy / 2), o = new Float32Array(16); o[0] = t / as; o[5] = t; o[10] = (f + n) / (n - f); o[11] = -1; o[14] = 2 * f * n / (n - f); return o; },
  ortho(l, r, b, t, n, f) { const o = new Float32Array(16); o[0] = 2 / (r - l); o[5] = 2 / (t - b); o[10] = -2 / (f - n); o[12] = -(r + l) / (r - l); o[13] = -(t + b) / (t - b); o[14] = -(f + n) / (f - n); o[15] = 1; return o; },
  look(e, t, u = [0, 1, 0]) { const z = V.nrm(V.sub(e, t)), x = V.nrm(V.cross(u, z)), y = V.cross(z, x); return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -V.dot(x, e), -V.dot(y, e), -V.dot(z, e), 1]); },
  inv(m) { const o = new Float32Array(16), b = [m[0] * m[5] - m[1] * m[4], m[0] * m[6] - m[2] * m[4], m[0] * m[7] - m[3] * m[4], m[1] * m[6] - m[2] * m[5], m[1] * m[7] - m[3] * m[5], m[2] * m[7] - m[3] * m[6], m[8] * m[13] - m[9] * m[12], m[8] * m[14] - m[10] * m[12], m[8] * m[15] - m[11] * m[12], m[9] * m[14] - m[10] * m[13], m[9] * m[15] - m[11] * m[13], m[10] * m[15] - m[11] * m[14]]; const d = 1 / (b[0] * b[11] - b[1] * b[10] + b[2] * b[9] + b[3] * b[8] - b[4] * b[7] + b[5] * b[6]);
    o[0] = (m[5] * b[11] - m[6] * b[10] + m[7] * b[9]) * d; o[1] = (m[2] * b[10] - m[1] * b[11] - m[3] * b[9]) * d; o[2] = (m[13] * b[5] - m[14] * b[4] + m[15] * b[3]) * d; o[3] = (m[10] * b[4] - m[9] * b[5] - m[11] * b[3]) * d; o[4] = (m[6] * b[8] - m[4] * b[11] - m[7] * b[7]) * d; o[5] = (m[0] * b[11] - m[2] * b[8] + m[3] * b[7]) * d; o[6] = (m[14] * b[2] - m[12] * b[5] - m[15] * b[1]) * d; o[7] = (m[8] * b[5] - m[10] * b[2] + m[11] * b[1]) * d; o[8] = (m[4] * b[10] - m[5] * b[8] + m[7] * b[6]) * d; o[9] = (m[1] * b[8] - m[0] * b[10] - m[3] * b[6]) * d; o[10] = (m[12] * b[4] - m[13] * b[2] + m[15] * b[0]) * d; o[11] = (m[9] * b[2] - m[8] * b[4] - m[11] * b[0]) * d; o[12] = (m[5] * b[7] - m[4] * b[9] - m[6] * b[6]) * d; o[13] = (m[0] * b[9] - m[1] * b[7] + m[2] * b[6]) * d; o[14] = (m[13] * b[1] - m[12] * b[3] - m[14] * b[0]) * d; o[15] = (m[8] * b[3] - m[9] * b[1] + m[10] * b[0]) * d; return o; },
  tp: (m, x, y, z) => { const w = m[3] * x + m[7] * y + m[11] * z + m[15]; return [(m[0] * x + m[4] * y + m[8] * z + m[12]) / w, (m[1] * x + m[5] * y + m[9] * z + m[13]) / w, (m[2] * x + m[6] * y + m[10] * z + m[14]) / w, w]; }
};
const SAVE = {
  mem: {},
  get(k, d) { try { const v = localStorage.getItem('jj.' + k); if (v !== null) return JSON.parse(v); } catch (e) { } return k in SAVE.mem ? SAVE.mem[k] : d; },
  set(k, v) { SAVE.mem[k] = v; try { localStorage.setItem('jj.' + k, JSON.stringify(v)); } catch (e) { } },
  del(k) { delete SAVE.mem[k]; try { localStorage.removeItem('jj.' + k); } catch (e) { } }
};

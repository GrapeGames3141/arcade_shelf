// ===================== When Tanks Fly: rules and physics. No DOM in this file; Node tests load it as is. =====================
const Core = (() => {
'use strict';
const { abs, min, max, sqrt, sin, cos, atan2, asin, PI, hypot, floor, round } = Math;
const TAU = PI * 2;
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const lerp = (a, b, t) => a + (b - a) * t;
const wrap = a => { a %= TAU; return a > PI ? a - TAU : a < -PI ? a + TAU : a; };
function rng(seed) { let s = seed >>> 0 || 1; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// ---------- tuning ----------
const T = {
  dt: 1 / 120, g: 16,
  topSpeed: 19, reverse: 12, accel: 17, brake: 15, turn: 2.15, mu: 0.95, latMu: 1.05,
  turboSpeed: 33, turboForce: 38, airLift: 0.13, turboDrain: 0.62, turboFill: 0.16, turboMin: 0.12,
  rack: 5, cooldown: 0.8, // no recharge: missiles come from pads only
  missileSpeed: 95, missileLife: 3, shove: 24, lift: 3.4, spin: 0.85, splashR: 6.2, splash: 13, rampReach: 7.4, rampSlope: 0.2, flight: 1.45, shockTime: 0.8, shockGrip: 0.24,
  hurtV: 10, killV: 19, turretYaw: 4.6, turretPitch: 3.0, pitchMin: -0.26, pitchMax: 0.95,
  respawn: 2.6, shield: 2, credit: 9, panelBreak: 5.2, panelBack: 38,
};
// tank dimensions: hull box, turret box, wheels
const TANK = {
  im: 0.1, // inverse mass (mass 10)
  boxes: [{ o: [0, 0.18, 0], h: [1.52, 0.46, 2.12] }, { o: [0, 0.92, -0.15], h: [1.18, 0.3, 1.12] }],
  wheelX: 1.24, wheelZ: [-1.62, -0.81, 0, 0.81, 1.62], wheelY: -0.05, rest: 0.42, radius: 0.36, travel: 0.34,
  k: 150, c: 13, turret: [0, 0.86, -0.15], radiusB: 2.75,
};
{ // box inertia of 3.0 x 1.35 x 4.2, a little stiff so shoves tumble without spinning wildly
  const m = 1 / TANK.im, w = 3.1, h = 1.7, l = 4.4;
  TANK.ii = [12 / (m * (h * h + l * l)), 12 / (m * (w * w + l * l)), 12 / (m * (w * w + h * h))].map(x => x / 1.15);
}

// ---------- small math ----------
const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const qyaw = y => [0, sin(y / 2), 0, cos(y / 2)];
const qaxis = (x, y, z, a) => { const s = sin(a / 2); return [x * s, y * s, z * s, cos(a / 2)]; };
function qR(q, R) { const [x, y, z, w] = q; R[0] = 1 - 2 * (y * y + z * z); R[1] = 2 * (x * y - w * z); R[2] = 2 * (x * z + w * y); R[3] = 2 * (x * y + w * z); R[4] = 1 - 2 * (x * x + z * z); R[5] = 2 * (y * z - w * x); R[6] = 2 * (x * z - w * y); R[7] = 2 * (y * z + w * x); R[8] = 1 - 2 * (x * x + y * y); return R; }
function qnorm(q) { const l = 1 / (hypot(q[0], q[1], q[2], q[3]) || 1); q[0] *= l; q[1] *= l; q[2] *= l; q[3] *= l; return q; }
function Rq(R) { // matrix to quaternion
  const t = R[0] + R[4] + R[8]; let q;
  if (t > 0) { const s = 0.5 / sqrt(t + 1); q = [(R[7] - R[5]) * s, (R[2] - R[6]) * s, (R[3] - R[1]) * s, 0.25 / s]; }
  else if (R[0] > R[4] && R[0] > R[8]) { const s = 2 * sqrt(1 + R[0] - R[4] - R[8]); q = [0.25 * s, (R[1] + R[3]) / s, (R[2] + R[6]) / s, (R[7] - R[5]) / s]; }
  else if (R[4] > R[8]) { const s = 2 * sqrt(1 + R[4] - R[0] - R[8]); q = [(R[1] + R[3]) / s, 0.25 * s, (R[5] + R[7]) / s, (R[2] - R[6]) / s]; }
  else { const s = 2 * sqrt(1 + R[8] - R[0] - R[4]); q = [(R[2] + R[6]) / s, (R[5] + R[7]) / s, 0.25 * s, (R[3] - R[1]) / s]; }
  return qnorm(q);
}
const mv = (R, x, y, z) => [R[0] * x + R[1] * y + R[2] * z, R[3] * x + R[4] * y + R[5] * z, R[6] * x + R[7] * y + R[8] * z];
const mtv = (R, x, y, z) => [R[0] * x + R[3] * y + R[6] * z, R[1] * x + R[4] * y + R[7] * z, R[2] * x + R[5] * y + R[8] * z];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = a => { const l = hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const dist = (a, b) => hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

// ---------- world of oriented boxes ----------
const CELL = 8;
class World {
  constructor(k = 1, ky = 1) { this.k = k; this.ky = ky; this.boxes = []; this.panels = []; this.lights = []; this.deco = []; this.pads = []; this.jumps = []; this.spawns = [[], [], [], []]; this.rot = 0; this.rc = 1; this.rs = 0; this.grid = null; this.stamp = 0; this.liquid = null; }
  xf(x, y, z) { const c = this.rc, s = this.rs; return this.rot ? [c * x + s * z, y, -s * x + c * z] : [x, y, z]; }
  sym(n, fn) { for (let k = 0; k < n; k++) { this.rot = k * TAU / n; this.rc = cos(this.rot); this.rs = sin(this.rot); if (abs(this.rc) < 1e-9) this.rc = 0; if (abs(this.rs) < 1e-9) this.rs = 0; if (k === 0) { this.rot = 0; this.rc = 1; this.rs = 0; } this.rot = k ? this.rot : 0; fn(k); } this.rot = 0; this.rc = 1; this.rs = 0; }
  // center, full size, local rotation matrix, properties
  box(x, y, z, w, h, d, p = {}) { const k = this.k, q = this.ky; return this.raw(x * k, y * q, z * k, w * k, h * q, d * k, p); }
  raw(x, y, z, w, h, d, p = {}) { // the same in real meters
    let R = p.R || [1, 0, 0, 0, 1, 0, 0, 0, 1];
    if (p.ry) { const c = cos(p.ry), s = sin(p.ry); R = [c, 0, s, 0, 1, 0, -s, 0, c]; }
    if (this.rot) { const c = this.rc, s = this.rs; R = [c * R[0] + s * R[6], c * R[1] + s * R[7], c * R[2] + s * R[8], R[3], R[4], R[5], -s * R[0] + c * R[6], -s * R[1] + c * R[7], -s * R[2] + c * R[8]]; }
    const b = { c: this.xf(x, y, z), h: [w / 2, h / 2, d / 2], R, mat: p.mat || 'deck', side: p.side || p.mat || 'hull', solid: p.solid !== false, glow: p.glow || null, trim: p.trim || '', tint: p.tint || null, team: p.team ?? -1, i: 0, bevel: p.bevel ?? 0.09, panel: -1, kind: p.kind || '', cast: p.cast !== false, gi: p.gi !== false, vis: p.vis !== false, belt: p.belt ? [this.rc * p.belt[0] + this.rs * p.belt[1], 0, -this.rs * p.belt[0] + this.rc * p.belt[1]] : null, beltX: p.belt ? p.belt[0] : 0 };
    const e = [0, 0, 0]; for (let i = 0; i < 3; i++) e[i] = abs(R[i * 3]) * b.h[0] + abs(R[i * 3 + 1]) * b.h[1] + abs(R[i * 3 + 2]) * b.h[2];
    b.lo = [b.c[0] - e[0], b.c[1] - e[1], b.c[2] - e[2]]; b.hi = [b.c[0] + e[0], b.c[1] + e[1], b.c[2] + e[2]];
    if (p.panel) { b.panel = this.panels.length; this.panels.push(b); b.up = true; b.back = 0; }
    if (b.solid) { b.i = this.boxes.length; this.boxes.push(b); } else this.deco.push(b);
    if (p.guard) this.guard(b, p.guard, p);
    return b;
  }
  // solid parapets along the edges of a slab. A shoved tank stops against them. g: 'ac' for whole sides or [[side, from, to], ...] in meters along the side
  guard(b, g, p = {}) { // sides: a +x, b -x, c +z, d -z
    for (const q of typeof g === 'string' ? g.split('') : g) { const e = typeof q === 'string' ? [q] : q, X = e[0] === 'a' || e[0] === 'b', sg = e[0] === 'a' || e[0] === 'c' ? 1 : -1, L = X ? b.h[2] : b.h[0], u0 = max(-L, e[1] === undefined ? -L : e[1] * this.k), u1 = min(L, e[2] === undefined ? L : e[2] * this.k), h = p.gh || 1.45, t = 0.55, lx = X ? sg * (b.h[0] - t / 2) : (u0 + u1) / 2, lz = X ? (u0 + u1) / 2 : sg * (b.h[2] - t / 2), c = mv(b.R, lx, b.h[1] + h / 2 - 0.05, lz), r = this.rot; this.rot = 0; const m = p.gmat || this.gmat || 'hull'; this.raw(b.c[0] + c[0], b.c[1] + c[1], b.c[2] + c[2], X ? t : u1 - u0, h, X ? u1 - u0 : t, { R: b.R, mat: m === 'hull' ? 'hazard' : m, side: m, team: b.team, kind: 'guard', bevel: 0.12 }); this.rot = r; }
  }
  // a ridge to drive over: up one side, down the other. axis 'x' or 'z' is the way across, len the length of its crest
  ridge(x, y, z, axis, h, len, run, p = {}) { const X = axis === 'x', o = { mat: 'hazard', ...p }; X ? this.plat(x, y + h, z, 2.2, len, { t: h + 0.5, ...o, kind: 'ridge' }) : this.plat(x, y + h, z, len, 2.2, { t: h + 0.5, ...o, kind: 'ridge' }); for (const s of [-1, 1]) X ? this.ramp(x + s * (1 + run), y, z, x + s, y + h, z, len, { ...o, t: 2 }) : this.ramp(x, y, z + s * (1 + run), x, y + h, z + s, len, { ...o, t: 2 }); }
  // a free-standing wall to hide behind, h tall
  wall(x0, z0, x1, z1, y, h = 2.9, p = {}) { const k = this.k; if (p.kind !== 'guard') h *= k > 1 ? 1.2 : 1; const L = hypot(x1 - x0, z1 - z0) * k, m = p.mat || this.gmat || 'hull'; return this.raw((x0 + x1) / 2 * k, y * this.ky + h / 2 - 0.1, (z0 + z1) / 2 * k, p.kind === 'guard' ? 0.7 : (p.t || 0.9) * (k > 1 ? 1.4 : 1), h + 0.2, L, { ry: atan2(x1 - x0, z1 - z0), kind: 'blast', bevel: 0.14, ...p, mat: m === 'hull' ? 'hazard' : m, side: p.side || m }); }
  plat(x, top, z, w, d, p = {}) { const t = p.t || 1.6; return this.box(x, top - t / 2, z, w, t, d, { mat: 'deck', side: 'hull', ...p }); }
  span(x0, x1, top, z0, z1, p) { return this.plat((x0 + x1) / 2, top, (z0 + z1) / 2, x1 - x0, z1 - z0, p); }
  ramp(x0, y0, z0, x1, y1, z1, width, p = {}) {
    { const k = this.k, q = this.ky; x0 *= k; x1 *= k; z0 *= k; z1 *= k; y0 *= q; y1 *= q; width *= k; }
    const t = (p.t || 1.1) * this.ky, dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, L = hypot(dx, dy, dz), H = hypot(dx, dz);
    const f = [dx / L, dy / L, dz / L], r = [dz / H, 0, -dx / H], u = cross(f, r); // x=r, y=u, z=f (right-handed)
    const R = [r[0], u[0], f[0], r[1], u[1], f[1], r[2], u[2], f[2]];
    return this.raw((x0 + x1) / 2 - u[0] * t / 2, (y0 + y1) / 2 - u[1] * t / 2, (z0 + z1) / 2 - u[2] * t / 2, width, t, L, { mat: 'ramp', side: 'hull', kind: 'ramp', ...p, R });
  }
  rail(x0, y0, z0, x1, y1, z1, p = {}) { // breakable glass panels along an edge
    { const k = this.k, q = this.ky; x0 *= k; x1 *= k; z0 *= k; z1 *= k; y0 *= q; y1 *= q; }
    const L = hypot(x1 - x0, z1 - z0), n = max(1, round(L / 3.1)), ry = atan2(x1 - x0, z1 - z0);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n; this.raw(lerp(x0, x1, t), lerp(y0, y1, t) + 0.66, lerp(z0, z1, t), 0.12, 1.06, L / n - 0.16, { ry, mat: 'glass', panel: true, cast: false, gi: false, vis: false });
    }
    for (let i = 0; i <= n; i++) { const t = i / n; this.raw(lerp(x0, x1, t), lerp(y0, y1, t) + 0.55, lerp(z0, z1, t), 0.16, 1.2, 0.16, { ry, mat: 'steel', side: 'steel', solid: false, gi: false, bevel: 0.03 }); }
  }
  pad(x, y, z) { const k = this.k, p = this.xf(x * k, y * this.ky, z * k), r = k > 1 ? 4.2 : 3.1; this.pads.push({ p, r }); if (this.T) this.level(p[0], p[2], r + 0.4, 3); }
  level(x, z, r, f) { const T = this.T, h = this.hAt(x, z), s = T.step; for (let k = 0; k < T.n; k++) for (let i = 0; i < T.n; i++) { const d = hypot(i * s - T.half - x, k * s - T.half - z); if (d < r + f) { const q = clamp((d - r) / f, 0, 1), o = k * T.n + i; T.H[o] = lerp(h, T.H[o], q * q * (3 - 2 * q)); } } }
  jump(x, y, z, tx, ty, tz) { const k = this.k, q = this.ky; this.jumps.push({ p: this.xf(x * k, y * q, z * k), to: this.xf(tx * k, ty * q, tz * k), r: k > 1 ? 3.3 : 2.3 }); } // launch pad
  spawn(team, x, y, z, yaw) { this.spawns[team].push({ p: this.xf(x * this.k, y * this.ky, z * this.k), yaw: yaw + this.rot }); } // set down on the floor by finish()
  light(x, y, z, r, g, b, rad) { const k = this.k, u = k > 1 ? 2 : 1; this.lights.push({ p: this.xf(x * k, y * this.ky, z * k), c: [r * u, g * u, b * u], r: rad * k * 0.95 }); }
  h(x, z) { return this.hAt(x * this.k, z * this.k) / this.ky; } // ground height in design meters
  // sculpted ground: a height function baked to a grid. o: {half, step, blur, facet, mat, mat2, tint, skirt}
  terrain(o, fn0) {
    const K = this.k, KY = this.ky, fn = (x, z) => fn0(x / K, z / K) * KY, tint0 = o.tint; o = { ...o, half: o.half * K, step: (o.step || 0.5) * K, skirt: o.skirt ? o.skirt * KY : 0, tint: tint0 ? h => tint0(h / KY) : null };
    const s = o.step || 0.5, n = round(o.half * 2 / s) + 1; let H = new Float32Array(n * n); for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) H[k * n + i] = fn(i * s - o.half, k * s - o.half);
    for (let q = 0; q < (o.blur || 0); q++) { const G = new Float32Array(n * n); for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) { let a = 0, c = 0; for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++) { const u = i + x, v = k + y; if (u < 0 || v < 0 || u >= n || v >= n) continue; a += H[v * n + u]; c++; } G[k * n + i] = a / c; } H = G; }
    const C = o.facet ? new Float32Array(n * n) : null; if (C) for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) C[k * n + i] = fn((i + 0.5) * s - o.half, (k + 0.5) * s - o.half);
    let lo = 1e9, hi = -1e9; for (const h of H) { if (h < lo) lo = h; if (h > hi) hi = h; } this.T = { ...o, step: s, n, H, C, lo, hi: hi + 0.01 }; this.land = { kind: 'land', mat: 'land', panel: -1, belt: null, up: true };
  }
  hAt(x, z) { const T = this.T; if (!T) return -99; const u = (x + T.half) / T.step, v = (z + T.half) / T.step; if (!(u >= 0 && v >= 0 && u < T.n - 1 && v < T.n - 1)) return -99; const i = floor(u), k = floor(v), f = u - i, g = v - k, H = T.H, o = k * T.n + i; return (H[o] * (1 - f) + H[o + 1] * f) * (1 - g) + (H[o + T.n] * (1 - f) + H[o + T.n + 1] * f) * g; }
  nAt(x, z) { const e = 0.3, h = this.hAt(x, z), q = (a, b) => { const v = this.hAt(a, b); return v < -90 ? h : v; }, a = q(x - e, z) - q(x + e, z), b = q(x, z - e) - q(x, z + e), l = 1 / hypot(a, 2 * e, b); return [a * l, 2 * e * l, b * l]; }
  on(x, z, w, h, d, p = {}) { const q = this.xf(x, z === undefined ? 0 : 0, z); return this.box(x, this.hAt(q[0], q[2]) + h / 2 - (p.sink ?? 0.25), z, w, h, d, p); } // a box standing on the ground
  rayLand(o, d, tmax) { // distance to the ground or -1
    const T = this.T; let t0 = 0; if (o[1] > T.hi) { if (d[1] >= -1e-6) return -1; t0 = (T.hi - o[1]) / d[1]; if (t0 > tmax) return -1; } const f = t => o[1] + d[1] * t - this.hAt(o[0] + d[0] * t, o[2] + d[2] * t); let a = t0, fa = f(a); if (fa < 0) return a; const hs = hypot(d[0], d[2]);
    if (hs < 0.02) { const t = a + fa / -d[1]; return d[1] < 0 && t <= tmax ? t : -1; } // straight down
    const st = min(0.5 / hs, 1.2); for (let t = a + st; ; t += st) { const e = min(t, tmax), fe = f(e); if (fe < 0) { let lo = a, hi = e; for (let i = 0; i < 7; i++) { const m = (lo + hi) / 2; if (f(m) < 0) hi = m; else lo = m; } return hi; } if (e >= tmax || d[1] >= 0 && o[1] + d[1] * e > T.hi) return -1; a = e; }
  }
  // Solid footing under the low end of every ramp that rises off a floor, so no tank gets wedged beneath it
  footings() {
    for (const b of this.boxes.slice()) {
      if (b.kind !== 'ramp' && b.kind !== 'kicker' || b.R[4] > 0.995 || b.fill === false) continue; const s = b.R[5] > 0 ? 1 : -1, f = [b.R[2] * s, b.R[5] * s, b.R[8] * s], L = b.h[2], up = b.R[4], n = max(1, Math.ceil(2 * L * f[1] / 1.1)), ry = atan2(f[0], f[2]);
      const top = q => { const g = -L + q * 2 * L; return [b.c[0] + f[0] * g + b.R[1] * b.h[1], b.c[1] + f[1] * g + b.R[4] * b.h[1], b.c[2] + f[2] * g + b.R[7] * b.h[1]]; };
      for (let i = 0; i < n; i++) { const a = top(i / n), z = top((i + 1) / n), m = top((i + 0.5) / n), bot = m[1] - 2 * b.h[1] / up - 0.06, h = this.ray([m[0], bot, m[2]], [0, -1, 0], 14, true); if (!h || h.t < 0.05) continue; if (h.t > 2.7) break; const fl = bot - h.t; this.raw(m[0], (fl - 0.2 + a[1] - 0.05) / 2, m[2], b.h[0] * 2 - 0.3, a[1] - 0.05 - fl + 0.2, hypot(z[0] - a[0], z[2] - a[2]) + 0.02, { ry, mat: b.side, side: b.side, kind: 'footing', bevel: 0.03 }); }
    }
  }
  finish() {
    if (this.k !== 1) this.footings();
    if (this.liquid && this.k !== 1) this.liquid = { ...this.liquid, y: this.liquid.y * this.ky, r: (this.liquid.r || 0) * this.k };
    this.grid = new Map();
    for (const b of this.boxes) for (let i = floor((b.lo[0] - 0.5) / CELL); i <= floor((b.hi[0] + 0.5) / CELL); i++) for (let k = floor((b.lo[2] - 0.5) / CELL); k <= floor((b.hi[2] + 0.5) / CELL); k++) { const key = i * 4096 + k; let a = this.grid.get(key); if (!a) this.grid.set(key, a = []); a.push(b); }
    if (this.k !== 1) for (const L of this.spawns) for (const q of L) { const h = this.ray([q.p[0], q.p[1] + 3, q.p[2]], [0, -1, 0], 13, true); if (h) q.p[1] += 3 - h.t + 1.1; }
    return this;
  }
  near(x0, y0, z0, x1, y1, z1, out) {
    out.length = 0; const st = ++this.stamp;
    for (let i = floor(x0 / CELL), i1 = floor(x1 / CELL); i <= i1; i++) for (let k = floor(z0 / CELL), k1 = floor(z1 / CELL); k <= k1; k++) {
      const a = this.grid.get(i * 4096 + k); if (!a) continue;
      for (const b of a) { if (b.st === st) continue; b.st = st; if (b.panel >= 0 && !b.up) continue; if (b.lo[0] > x1 || b.hi[0] < x0 || b.lo[1] > y1 || b.hi[1] < y0 || b.lo[2] > z1 || b.hi[2] < z0) continue; out.push(b); }
    }
    return out;
  }
  // returns {t, n, b} or null. skipPanels lets sight lines pass through glass
  ray(o, d, tmax, skipPanels = false, pad = 0) {
    let list = this.boxes;
    if (this.grid && max(abs(d[0]), abs(d[2])) * tmax < 34) list = this.near(min(o[0], o[0] + d[0] * tmax) - pad, min(o[1], o[1] + d[1] * tmax) - pad, min(o[2], o[2] + d[2] * tmax) - pad, max(o[0], o[0] + d[0] * tmax) + pad, max(o[1], o[1] + d[1] * tmax) + pad, max(o[2], o[2] + d[2] * tmax) + pad, this._rl || (this._rl = []));
    let best = tmax, hit = null, hn = 0, hs = 0;
    for (const b of list) {
      if (b.panel >= 0 && (skipPanels || !b.up)) continue;
      const t = rayBox(b.c, b.R, b.h, o, d, best, pad); if (t >= 0 && t < best) { best = t; hit = b; hn = rbAxis; hs = rbSign; }
    }
    if (this.T) { const t = this.rayLand(o, d, best); if (t >= 0 && t < best) return { t, b: this.land, n: this.nAt(o[0] + d[0] * t, o[2] + d[2] * t) }; }
    if (!hit) return null;
    return { t: best, b: hit, n: [hit.R[hn] * hs, hit.R[hn + 3] * hs, hit.R[hn + 6] * hs] };
  }
}
let rbAxis = 0, rbSign = 1;
function rayBox(c, R, h, o, d, tmax, pad = 0) {
  const px = o[0] - c[0], py = o[1] - c[1], pz = o[2] - c[2]; let t0 = -1e9, t1 = tmax, ax = 0, sg = 1;
  for (let i = 0; i < 3; i++) {
    const l = R[i] * px + R[i + 3] * py + R[i + 6] * pz, v = R[i] * d[0] + R[i + 3] * d[1] + R[i + 6] * d[2], e = h[i] + pad;
    if (abs(v) < 1e-9) { if (abs(l) > e) return -1; continue; }
    let a = (-e - l) / v, b = (e - l) / v, s = -1; if (a > b) { const q = a; a = b; b = q; s = 1; }
    if (a > t0) { t0 = a; ax = i; sg = s; } if (b < t1) t1 = b; if (t0 > t1) return -1;
  }
  if (t0 < 0) return t1 > 0 && t0 > -1e8 ? 0 * (rbAxis = ax, rbSign = sg) : -1;
  rbAxis = ax; rbSign = sg; return t0;
}

// ---------- box against box: separating axes, then face clipping ----------
const cpool = Array.from({ length: 512 }, () => ({ a: null, b: null, p: [0, 0, 0], n: [0, 0, 0], d: 0, jn: 0, j1: 0, j2: 0, box: null, vn0: 0 }));
let cn = 0;
const pc = new Float64Array(3), Cm = new Float64Array(9), Am = new Float64Array(9);
function boxBox(ca, RA, ha, cb, RB, hb, emit) {
  const dx = cb[0] - ca[0], dy = cb[1] - ca[1], dz = cb[2] - ca[2];
  for (let i = 0; i < 3; i++) { pc[i] = RA[i] * dx + RA[i + 3] * dy + RA[i + 6] * dz; for (let j = 0; j < 3; j++) { const v = RA[i] * RB[j] + RA[i + 3] * RB[j + 3] + RA[i + 6] * RB[j + 6]; Cm[i * 3 + j] = v; Am[i * 3 + j] = abs(v) + 1e-7; } }
  let best = 1e9, type = -1, sgn = 1;
  for (let i = 0; i < 3; i++) { const ov = ha[i] + Am[i * 3] * hb[0] + Am[i * 3 + 1] * hb[1] + Am[i * 3 + 2] * hb[2] - abs(pc[i]); if (ov < 0) return 0; if (ov < best) { best = ov; type = i; sgn = pc[i] < 0 ? 1 : -1; } }
  for (let j = 0; j < 3; j++) { const s = RB[j] * dx + RB[j + 3] * dy + RB[j + 6] * dz, ov = hb[j] + Am[j] * ha[0] + Am[3 + j] * ha[1] + Am[6 + j] * ha[2] - abs(s); if (ov < 0) return 0; if (ov < best - 0.002) { best = ov; type = 3 + j; sgn = s < 0 ? 1 : -1; } }
  let ei = 0, ej = 0, el = 1;
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
    const c = Cm[i * 3 + j], len2 = 1 - c * c; if (len2 < 1e-3) continue; const len = sqrt(len2), i1 = (i + 1) % 3, i2 = (i + 2) % 3, j1 = (j + 1) % 3, j2 = (j + 2) % 3;
    const s = pc[i2] * Cm[i1 * 3 + j] - pc[i1] * Cm[i2 * 3 + j];
    const ov = (ha[i1] * Am[i2 * 3 + j] + ha[i2] * Am[i1 * 3 + j] + hb[j1] * Am[i * 3 + j2] + hb[j2] * Am[i * 3 + j1] - abs(s)) / len; if (ov < 0) return 0;
    if (ov < best * 0.92 - 0.015) { best = ov; type = 6 + i * 3 + j; sgn = s < 0 ? 1 : -1; ei = i; ej = j; el = len; }
  }
  if (type >= 6) {
    const a0 = RA[ei], a1 = RA[ei + 3], a2 = RA[ei + 6], b0 = RB[ej], b1 = RB[ej + 3], b2 = RB[ej + 6];
    let nx = (a1 * b2 - a2 * b1) / el, ny = (a2 * b0 - a0 * b2) / el, nz = (a0 * b1 - a1 * b0) / el;
    if (nx * dx + ny * dy + nz * dz > 0) { nx = -nx; ny = -ny; nz = -nz; } // from B to A
    let pax = ca[0], pay = ca[1], paz = ca[2], pbx = cb[0], pby = cb[1], pbz = cb[2];
    for (let k = 0; k < 3; k++) {
      if (k !== ei) { const s = (RA[k] * nx + RA[k + 3] * ny + RA[k + 6] * nz) > 0 ? -ha[k] : ha[k]; pax += RA[k] * s; pay += RA[k + 3] * s; paz += RA[k + 6] * s; }
      if (k !== ej) { const s = (RB[k] * nx + RB[k + 3] * ny + RB[k + 6] * nz) > 0 ? hb[k] : -hb[k]; pbx += RB[k] * s; pby += RB[k + 3] * s; pbz += RB[k + 6] * s; }
    }
    const ux = pbx - pax, uy = pby - pay, uz = pbz - paz, uaub = Cm[ei * 3 + ej], q1 = a0 * ux + a1 * uy + a2 * uz, q2 = -(b0 * ux + b1 * uy + b2 * uz), dd = 1 / (1 - uaub * uaub), al = (q1 + uaub * q2) * dd, be = (uaub * q1 + q2) * dd;
    emit((pax + a0 * al + pbx + b0 * be) / 2, (pay + a1 * al + pby + b1 * be) / 2, (paz + a2 * al + pbz + b2 * be) / 2, nx, ny, nz, best); return 1;
  }
  // face contact
  const refA = type < 3, rf = refA ? type : type - 3, Rr = refA ? RA : RB, hr = refA ? ha : hb, cr = refA ? ca : cb, Ri = refA ? RB : RA, hi = refA ? hb : ha, ci = refA ? cb : ca;
  // n: from B to A
  const nx = Rr[rf] * sgn, ny = Rr[rf + 3] * sgn, nz = Rr[rf + 6] * sgn, os = refA ? -1 : 1, ox = nx * os, oy = ny * os, oz = nz * os; // o: outward from the reference face
  let inc = 0, im = -1, is = 1; for (let k = 0; k < 3; k++) { const v = Ri[k] * ox + Ri[k + 3] * oy + Ri[k + 6] * oz; if (abs(v) > im) { im = abs(v); inc = k; is = v > 0 ? -1 : 1; } }
  const u = (inc + 1) % 3, v = (inc + 2) % 3; let poly = [];
  for (let k = 0; k < 4; k++) { const su = (k === 0 || k === 3 ? 1 : -1) * hi[u], sv = (k < 2 ? 1 : -1) * hi[v], sf = is * hi[inc]; poly.push([ci[0] + Ri[inc] * sf + Ri[u] * su + Ri[v] * sv, ci[1] + Ri[inc + 3] * sf + Ri[u + 3] * su + Ri[v + 3] * sv, ci[2] + Ri[inc + 6] * sf + Ri[u + 6] * su + Ri[v + 6] * sv]); }
  for (let a = 1; a < 3; a++) { const k = (rf + a) % 3; for (let s = -1; s < 2; s += 2) {
    const px = Rr[k] * s, py = Rr[k + 3] * s, pz = Rr[k + 6] * s, pd = px * cr[0] + py * cr[1] + pz * cr[2] + hr[k], np = [];
    for (let m = 0; m < poly.length; m++) { const A = poly[m], B = poly[(m + 1) % poly.length], da = px * A[0] + py * A[1] + pz * A[2] - pd, db = px * B[0] + py * B[1] + pz * B[2] - pd; if (da <= 0) np.push(A); if (da * db < 0) { const t = da / (da - db); np.push([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t]); } }
    poly = np; if (!poly.length) return 0;
  } }
  const fd = ox * cr[0] + oy * cr[1] + oz * cr[2] + hr[rf]; let n = 0;
  for (const P of poly) { const d = fd - (ox * P[0] + oy * P[1] + oz * P[2]); if (d > -0.01) { emit(P[0] + ox * d / 2, P[1] + oy * d / 2, P[2] + oz * d / 2, nx, ny, nz, d); n++; } }
  return n;
}

// ---------- bodies ----------
class Body {
  constructor(shape) { this.p = [0, 0, 0]; this.q = [0, 0, 0, 1]; this.v = [0, 0, 0]; this.w = [0, 0, 0]; this.R = [1, 0, 0, 0, 1, 0, 0, 0, 1]; this.shape = shape; this.im = shape.im; this.ii = shape.ii; }
  sync() { qnorm(this.q); qR(this.q, this.R); }
  impulse(jx, jy, jz, rx, ry, rz) { const v = this.v; v[0] += jx * this.im; v[1] += jy * this.im; v[2] += jz * this.im; this.twist(ry * jz - rz * jy, rz * jx - rx * jz, rx * jy - ry * jx); }
  twist(tx, ty, tz) { const R = this.R, ii = this.ii, a = (R[0] * tx + R[3] * ty + R[6] * tz) * ii[0], b = (R[1] * tx + R[4] * ty + R[7] * tz) * ii[1], c = (R[2] * tx + R[5] * ty + R[8] * tz) * ii[2], w = this.w; w[0] += R[0] * a + R[1] * b + R[2] * c; w[1] += R[3] * a + R[4] * b + R[5] * c; w[2] += R[6] * a + R[7] * b + R[8] * c; }
  velAt(rx, ry, rz, o) { const v = this.v, w = this.w; o[0] = v[0] + w[1] * rz - w[2] * ry; o[1] = v[1] + w[2] * rx - w[0] * rz; o[2] = v[2] + w[0] * ry - w[1] * rx; return o; }
  // effective inverse mass along n at r
  eff(rx, ry, rz, nx, ny, nz) { const cx = ry * nz - rz * ny, cy = rz * nx - rx * nz, cz = rx * ny - ry * nx, R = this.R, ii = this.ii, a = R[0] * cx + R[3] * cy + R[6] * cz, b = R[1] * cx + R[4] * cy + R[7] * cz, c = R[2] * cx + R[5] * cy + R[8] * cz; return this.im + a * a * ii[0] + b * b * ii[1] + c * c * ii[2]; }
  move(dt) { const p = this.p, v = this.v, w = this.w, q = this.q; p[0] += v[0] * dt; p[1] += v[1] * dt; p[2] += v[2] * dt; const h = dt / 2, x = q[0], y = q[1], z = q[2], s = q[3]; q[0] += h * (w[0] * s + w[1] * z - w[2] * y); q[1] += h * (w[1] * s + w[2] * x - w[0] * z); q[2] += h * (w[2] * s + w[0] * y - w[1] * x); q[3] += h * (-w[0] * x - w[1] * y - w[2] * z); this.sync(); }
}
const tv = [0, 0, 0], tv2 = [0, 0, 0], nearBoxes = [];
function addContact(a, b, box, px, py, pz, nx, ny, nz, d) { if (cn >= cpool.length) return null; const c = cpool[cn++]; c.a = a; c.b = b; c.box = box; c.p[0] = px; c.p[1] = py; c.p[2] = pz; c.n[0] = nx; c.n[1] = ny; c.n[2] = nz; c.d = d; c.jn = c.j1 = c.j2 = 0; return c; }
function bodyLand(body, world) {
  const s = body.shape, p = body.p; if (p[1] - s.radiusB > world.T.hi) return;
  for (const bx of s.boxes) { const fine = bx.h[2] > 1.5 ? 0.5 : 1, x = [-1, 0, 1]; for (let k = -1; k <= 1; k += fine) for (const i of x) for (const j of x) { if (fine === 1 && (!i || !j || !k) || !i && !j && !(k * k === 1)) continue; const o = mv(body.R, bx.o[0] + bx.h[0] * i, bx.o[1] + bx.h[1] * j, bx.o[2] + bx.h[2] * k), X = p[0] + o[0], Y = p[1] + o[1], Z = p[2] + o[2], g = world.hAt(X, Z) - Y; if (g < -0.01 || g > 6) continue; const n = world.nAt(X, Z); addContact(body, null, world.land, X, Y + g * 0.5, Z, n[0], n[1], n[2], g * n[1]); } }
}
function bodyWorld(body, world, onPanel) {
  if (world.T) bodyLand(body, world);
  const s = body.shape, r = s.radiusB; world.near(body.p[0] - r, body.p[1] - r, body.p[2] - r, body.p[0] + r, body.p[1] + r, body.p[2] + r, nearBoxes); if (!nearBoxes.length) return;
  const list = nearBoxes.slice();
  for (const bx of s.boxes) { const o = mv(body.R, bx.o[0], bx.o[1], bx.o[2]), c = [body.p[0] + o[0], body.p[1] + o[1], body.p[2] + o[2]]; for (const b of list) { if (b.panel >= 0 && !b.up) continue; const n0 = cn; boxBox(c, body.R, bx.h, b.c, b.R, b.h, (x, y, z, nx, ny, nz, d) => addContact(body, null, b, x, y, z, nx, ny, nz, d)); if (b.panel >= 0 && cn > n0 && onPanel && onPanel(body, b, cpool[n0])) cn = n0; } }
}
function bodyBody(A, B) {
  if (dist(A.p, B.p) > A.shape.radiusB + B.shape.radiusB) return 0; const n0 = cn;
  for (const ba of A.shape.boxes) { const oa = mv(A.R, ba.o[0], ba.o[1], ba.o[2]), ca = [A.p[0] + oa[0], A.p[1] + oa[1], A.p[2] + oa[2]]; for (const bb of B.shape.boxes) { const ob = mv(B.R, bb.o[0], bb.o[1], bb.o[2]), cb = [B.p[0] + ob[0], B.p[1] + ob[1], B.p[2] + ob[2]]; boxBox(ca, A.R, ba.h, cb, B.R, bb.h, (x, y, z, nx, ny, nz, d) => addContact(A, B, null, x, y, z, nx, ny, nz, d)); } }
  return cn - n0;
}
function solve(dt, iters, mu, rest) {
  for (let i = 0; i < cn; i++) { // set up
    const c = cpool[i], A = c.a, B = c.b, n = c.n; const ra = c.ra || (c.ra = [0, 0, 0]), rb = c.rb || (c.rb = [0, 0, 0]); ra[0] = c.p[0] - A.p[0]; ra[1] = c.p[1] - A.p[1]; ra[2] = c.p[2] - A.p[2]; if (B) { rb[0] = c.p[0] - B.p[0]; rb[1] = c.p[1] - B.p[1]; rb[2] = c.p[2] - B.p[2]; }
    const t1 = c.t1 || (c.t1 = [0, 0, 0]), t2 = c.t2 || (c.t2 = [0, 0, 0]); if (abs(n[0]) > 0.7) { const l = 1 / hypot(n[0], n[1]); t1[0] = -n[1] * l; t1[1] = n[0] * l; t1[2] = 0; } else { const l = 1 / hypot(n[1], n[2]); t1[0] = 0; t1[1] = -n[2] * l; t1[2] = n[1] * l; }
    t2[0] = n[1] * t1[2] - n[2] * t1[1]; t2[1] = n[2] * t1[0] - n[0] * t1[2]; t2[2] = n[0] * t1[1] - n[1] * t1[0];
    const e = (t) => 1 / (A.eff(ra[0], ra[1], ra[2], t[0], t[1], t[2]) + (B ? B.eff(rb[0], rb[1], rb[2], t[0], t[1], t[2]) : 0)); c.mn = e(n); c.m1 = e(t1); c.m2 = e(t2);
    A.velAt(ra[0], ra[1], ra[2], tv); if (B) { B.velAt(rb[0], rb[1], rb[2], tv2); tv[0] -= tv2[0]; tv[1] -= tv2[1]; tv[2] -= tv2[2]; }
    const vn = dot(tv, n); c.vn0 = vn; c.bias = min(3.2, 0.16 / dt * max(0, c.d - 0.015)) + (vn < -1.6 ? -vn * rest : 0);
  }
  for (let k = 0; k < iters; k++) for (let i = 0; i < cn; i++) {
    const c = cpool[i], A = c.a, B = c.b, ra = c.ra, rb = c.rb;
    A.velAt(ra[0], ra[1], ra[2], tv); if (B) { B.velAt(rb[0], rb[1], rb[2], tv2); tv[0] -= tv2[0]; tv[1] -= tv2[1]; tv[2] -= tv2[2]; }
    let j = -(dot(tv, c.n) - c.bias) * c.mn; const o = c.jn; c.jn = max(0, o + j); j = c.jn - o;
    const m = mu * c.jn; let a = -dot(tv, c.t1) * c.m1, b = -dot(tv, c.t2) * c.m2; const o1 = c.j1, o2 = c.j2; c.j1 = clamp(o1 + a, -m, m); c.j2 = clamp(o2 + b, -m, m); a = c.j1 - o1; b = c.j2 - o2;
    const x = c.n[0] * j + c.t1[0] * a + c.t2[0] * b, y = c.n[1] * j + c.t1[1] * a + c.t2[1] * b, z = c.n[2] * j + c.t1[2] * a + c.t2[2] * b;
    A.impulse(x, y, z, ra[0], ra[1], ra[2]); if (B) B.impulse(-x, -y, -z, rb[0], rb[1], rb[2]);
  }
}

// ---------- arenas ----------
const pw = (v, x0, y0, x1, y1) => v <= x0 ? y0 : v >= x1 ? y1 : lerp(y0, y1, (v - x0) / (x1 - x0)); // straight ramp between two levels
const wedge = (x, z) => z >= abs(x) ? [x, z] : -z >= abs(x) ? [-x, -z] : x > 0 ? [-z, x] : [z, -x]; // the same quarter of the map for all four sides: [sideways, outward]
const ARENAS = {
  skyhook: {
    k: 1.75, ky: 1.35, name: 'Skyhook', blurb: 'Walls where you need them, gaps where you do not.', g: 16, killY: -34, void: 'fell into the clouds', bounds: 66,
    build(w) {
      w.sym(4, k => {
        w.span(-4.5, 20, 0, 4.5, 20, { trim: 'pz', guard: [['c', -1.1, 1.2], ['a', -5.6, 0.6]] }); w.wall(-3, 13.2, 3, 13.2, 0); w.rail(-4.2, 0, 4.7, 4.2, 0, 4.7);                                      // plaza around the open shaft
        w.box(5.3, 2.4, 5.3, 1.5, 8, 1.5, { ry: PI / 4, mat: 'hull', side: 'hull', kind: 'col' });   // columns that carry the crown
        w.ramp(16.8, 0, 16.8, 4.9, 8, 4.9, 7.4, { trim: 'sides' });                         // ramps to the crown
        w.ramp(0, 0, 19.8, 0, 3, 40.2, 13, { trim: 'sides', guard: [['a', -9.5, 9.5], ['b', -9.5, 9.5]] });  // bridge to the base: a wall on one side at a time
        w.ridge(0, 0.45, 30, 'z', 3.2, 11.6, 5.4);
        w.span(-13, 13, 3, 40, 60, { trim: 'xz', team: k, guard: [['c'], ['b', 0.3, 10], ['a', 0.3, 10], ['d', -13, -6.8], ['d', 6.8, 13]] }); w.wall(-4.4, 47.5, 4.4, 47.5, 3); // base
        w.box(-10.85, 4.6, 54, 3.2, 3.2, 3.2, { mat: 'hull', side: 'hull', team: k, kind: 'crate' }); w.box(11.25, 4.1, 57.1, 2.4, 2.2, 4.6, { mat: 'hull', side: 'hull', team: k, kind: 'crate' });
        w.ramp(12.8, 3, 45, 26.2, 1.5, 43, 9.4, { trim: 'sides', guard: 'b' });                       // link to the corner island
        w.span(26, 48, 1.5, 26, 48, { trim: 'xz', guard: [['a'], ['c'], ['b', -4.4, 0.8], ['d', -4.4, 0.8]] }); w.wall(38, 32, 32, 38, 1.5);
        w.ramp(43, 1.5, 26.2, 45, 3, 12.8, 9.4, { trim: 'sides', guard: 'b' });
        w.ramp(27.6, 1.5, 27.6, 18.6, 0, 18.6, 9, { trim: 'sides' });                       // diagonal road
        w.ridge(34.5, 1.5, 43, 'x', 1.6, 8.4, 3.6); w.wall(40.2, 36, 45.4, 36, 1.5, 2.9); w.pad(29.8, 1.5, 29.8); // the pad sits where three roads meet, on the lip
        for (let i = 0; i < 5; i++) w.spawn(k, -7 + i * 3.6, 4.2, 56.2 - (i % 2) * 4.4, PI);
        w.light(0, 9.5, 58, 1, 1, 1, 0); // tinted by team in the renderer
      });
      w.box(0, 7.2, 0, 14.4, 1.6, 14.4, { ry: PI / 4, mat: 'deck', side: 'hull', trim: 'xz', kind: 'crown', guard: [['a', 4, 7.2], ['b', -7.2, -4], ['c', -7.2, -4], ['d', 4, 7.2]] });
      w.pad(0, 8, 0);
    },
  },
  crucible: {
    k: 2.1, ky: 1.45, name: 'Crucible', blurb: 'Low floor, high ceiling, ramps in between.', g: 16, killY: -4.2, void: 'took a lava bath', bounds: 46, liquid: { y: -5, r: 13 },
    build(w) {
      w.liquid = { y: -5, r: 13.5 };
      w.sym(4, k => {
        w.span(-12, 44, 0, 12, 44, { mat: 'deck', side: 'rock', t: 7 });                    // floor ring around the lava
        w.box(0, 14, 46, 96, 42, 4, { mat: 'wall', side: 'wall', kind: 'wall', cast: false }); // hall walls
        w.span(-4, 13, 12.5, 4, 13, { trim: 'xz' });                                        // upper ring over the lava
        w.span(-5.5, 5.5, 12.5, 12.9, 39.5, { trim: 'x', guard: [['a', -12, 13.3], ['b', -10, 0.4]] });                                 // arm out to the wall
        w.ramp(-33, 0, 31.5, -5.3, 12.5, 31.5, 7.5, { trim: 'sides' });                     // the long ramp
        w.box(0, 5.4, 24, 2.4, 11.2, 2.4, { mat: 'hull', side: 'hull', kind: 'col' });
        w.box(23, 14, 23, 3.4, 42, 3.4, { ry: PI / 4, mat: 'wall', side: 'wall', kind: 'pillar' });
        w.wall(-21.5, 22, -13, 26, 0, 3.2); w.wall(9, 24, 9, 30.4, 0, 3.2);
        w.ramp(12, 0, 18, 12, 2.7, 13, 4.6, { mat: 'hazard', kind: 'kicker', trim: 'sides' });   // kicker over the lava
        w.box(14, 1.3, 36, 5, 2.6, 2.2, { mat: 'hull', side: 'hull', kind: 'crate' });
        w.ridge(28.5, 0, 40, 'x', 2.8, 7.8, 4.8); w.ridge(-2, 0, 17.4, 'x', 1.7, 8, 4); w.ridge(18.6, 0, 29.8, 'z', 1.8, 8, 3.8); w.pad(6, 0, 14.6); w.pad(-1.5, 12.5, 36.8);
        for (let i = 0; i < 5; i++) w.spawn(k, -40.5 + i * 4, 1.2, 40.4, PI * 0.8);
        w.box(-27, 9, 43.7, 3.6, 16, 0.5, { mat: 'lava', side: 'lava', solid: false, glow: [9, 2.6, 0.5], kind: 'fall', cast: false }); // glowing vents
        w.light(-27, 7, 40, 9, 3, 0.7, 20);
        w.box(23, 26, 0, 1.2, 0.5, 16, { mat: 'lamp', side: 'lamp', solid: false, glow: [4.5, 5.2, 6.2], cast: false });
        w.light(23, 24.4, 0, 1.8, 2.3, 3.1, 30);
      });
      w.box(0, 36.5, 0, 100, 3, 100, { mat: 'wall', side: 'wall', kind: 'ceil', cast: false });
      w.box(0, -5.6, 0, 27, 1, 27, { mat: 'lava', side: 'lava', solid: false, glow: [7.5, 2.0, 0.35], kind: 'lava', cast: false });
      w.light(0, -2, 0, 26, 8, 1.6, 34);
    },
  },
  orbit: {
    k: 1.7, ky: 1.4, name: 'Low Orbit', blurb: 'Half gravity. Every shove goes further.', g: 7.2, mag: 8.8, killY: -30, void: 'drifted off into space', bounds: 72,
    build(w) {
      const seg = (r0, r1, len, y, o) => w.span(-len / 2, len / 2, y, r0, r1, o);
      w.sym(4, k => {
        seg(26, 43, 35.7, 0, { trim: 'z', guard: [['c', -17.8, -6], ['c', 9, 17.8], ['d', -10.6, -5.4]] }); w.wall(-11, 37, -11, 42.4, 0, 2.7); w.ridge(11, 0, 34.5, 'x', 2, 11, 4); w.pad(1.5, 0, 30); // ring, straight parts
        w.ramp(0, 0, 26.4, 0, 5, 10.8, 10, { trim: 'sides', guard: [['a', -8, 1], ['b', -1, 8]] }); // spokes up to the hub
        w.ramp(0, 0, 42.8, 0, 1.2, 51.2, 11.5, { trim: 'sides', guard: 'ab' });
        w.span(-13, 13, 1.2, 51, 70, { trim: 'xz', team: k, guard: [['c'], ['a'], ['b'], ['d', -13, -6], ['d', 6, 13]] }); w.wall(-3.8, 58, 3.8, 58, 1.2);  // outposts
        w.box(-11, 2.6, 62.5, 2.8, 2.8, 4.2, { mat: 'hull', side: 'hull', team: k, kind: 'crate' });
        for (let i = 0; i < 5; i++) w.spawn(k, -5.6 + i * 3.5, 2.5, 66.5 - (i % 2) * 4, PI);
        
        w.light(0, 8, 60, 1, 1, 1, 0);
      });
      w.sym(8, k => {
        if (!(k & 1)) return;
        seg(26, 43, 35.7, -0.03, { trim: 'z', guard: [['d', -4, 10.6], ['c', 7, 17.8]] }); w.wall(11.5, 37, 11.5, 42.4, 0, 2.7);
        let y = 0, z = 37.6; const L = 2.5; for (let i = 1; i < 6; i++) { const a = i * 0.21, y1 = y + sin(a) * L, z1 = z + cos(a) * L; w.ramp(0, y, z, 0, y1, z1, 11, { mat: 'hazard', kind: 'kicker', t: 0.8, trim: i === 5 ? 'end' : 'sides' }); y = y1 - 0.01; z = z1 - 0.02; } // curved kicker
      });
      { const q = []; for (const e of 'abcd') q.push([e, 'ad'.includes(e) ? 6 : -11.5, 'ad'.includes(e) ? 11.5 : -6]); w.box(0, 4.2, 0, 23, 1.6, 23, { trim: 'xz', kind: 'hub', guard: q }); }
      w.pad(0, 5, 0);
    },
  },
  rooftops: {
    k: 1.75, ky: 1.3, name: 'Rooftops', blurb: 'Launch pads fling you from tower to tower.', g: 16, killY: -42, void: 'met the street', bounds: 66,
    build(w) {
      const T = { t: 70, side: 'city' };
      { const q = []; for (const e of 'abcd') q.push([e, 'ad'.includes(e) ? 7 : -13.5, 'ad'.includes(e) ? 13.5 : -7]); w.box(0, -31, 0, 27, 70, 27, { mat: 'deck', side: 'city', trim: 'xz', guard: q, gmat: 'hull' }); }                 // middle tower
      w.box(0, 5.2, 0, 7, 2.4, 7, { ry: PI / 4, mat: 'hull', side: 'hull', kind: 'crate' });
      w.sym(4, k => {
        w.span(-12.5, 12.5, 1, 40, 60, { ...T, trim: 'xz', team: k, gmat: 'hull', guard: [['c'], ['a', 0.4, 10], ['b', 0.4, 10], ['d', 6.8, 12.5]] }); w.wall(-3.4, 48.5, 3.4, 48.5, 1);                         // home towers
        w.ramp(0, 4, 13.3, 0, 1, 40.2, 13, { trim: 'sides', guard: [['a', -13, 13], ['b', -13, 13]] }); w.ridge(0, 1.6, 26.8, 'z', 3.1, 11.6, 5.4);
        w.span(26, 47, 8, 26, 47, { ...T, trim: 'xz', gmat: 'hull', guard: [['a'], ['c'], ['b', -10.5, -7], ['d', -10.5, -7]] });                                       // tall corner towers
        w.ramp(12.3, 1, 45.4, 26.3, 8, 40.6, 9.2, { trim: 'sides', guard: 'b' });
        w.ramp(40.6, 8, 26.3, 45.4, 1, 12.3, 9.2, { trim: 'sides', guard: 'a' });
        w.jump(10.6, 4, 10.6, 40, 8, 40); w.jump(43.6, 8, 43.6, 7, 4, 7);
        w.jump(-9.5, 1, 44, -9, 4, 8.5);
        w.box(-10.25, 2.4, 54, 3.4, 2.8, 5, { mat: 'hull', side: 'hull', team: k, kind: 'crate' }); w.box(10.45, 2, 57.95, 3, 2, 3, { mat: 'hull', side: 'hull', team: k, kind: 'crate' });
        w.ridge(34, 8, 41, 'x', 1.7, 8.6, 3.6); w.wall(38.6, 35.4, 44, 35.4, 8, 3); w.pad(31.6, 8, 31.6);
        for (let i = 0; i < 5; i++) w.spawn(k, -6.6 + i * 3.4, 2.4, 56.6 - (i % 2) * 4.4, PI);
        w.light(...[[14.5, 8, 14.5, 7, 0.5, 3.4, 26], [35, 14, 35, 0.4, 3.6, 7, 30]][k & 1]);
        w.light(0, 9, 61.5, 1, 1, 1, 0);
      });
      w.pad(9, 4, -9); w.pad(-9, 4, 9);
    },
  },
  coldshelf: {
    k: 1.8, ky: 1.5, name: 'Cold Shelf', blurb: 'Sheet ice. Nothing stops when you want it to.', g: 16, grip: 0.46, killY: -36, void: 'went down a crevasse', bounds: 64,
    build(w) {
      w.gmat = 'snow'; const I = { t: 34, mat: 'ice', side: 'glacier' };
      w.box(0, -17, 0, 12.4, 34, 12.4, { ry: PI / 4, ...I });
      w.sym(4, k => {
        w.span(3.2, 26, 0, 3.2, 26, { ...I, trim: 'acd', guard: [['c', -2.1, 4], ['a', -2.1, 4]] }); w.wall(14.4, 9, 9.2, 14.2, 0, 3.2, { mat: 'ice', side: 'glacier', t: 1.3 }); w.ridge(19.4, 0, 8.4, 'x', 2.2, 9, 4.6, { mat: 'snow', side: 'glacier' });                                    // four floes split by a cross of crevasses
        w.box(0, -1, 14.6, 7, 2, 9.6, { mat: 'snow', side: 'glacier' });                       // snow bridges over the cracks
        w.span(-14, 14, 1.5, 41, 60, { ...I, trim: 'xz', team: -1, guard: [['c'], ['b', 4.4, 9.5], ['a', 4.4, 9.5], ['b', -9.5, -5.6], ['a', -9.5, -5.6], ['d', -3.2, 3.2], ['d', 12.5, 14], ['d', -14, -12.5]] });
        w.ramp(8, 0, 25.6, 8, 1.5, 41.4, 9, { mat: 'snow', side: 'glacier', t: 1.6, trim: 'sides', guard: 'a' }); w.ramp(-8, 0, 25.6, -8, 1.5, 41.4, 9, { mat: 'snow', side: 'glacier', t: 1.6, trim: 'sides', guard: 'b' });
        w.ramp(18.4, 0, 18.4, 25.6, 3.7, 25.6, 10, { mat: 'snow', side: 'glacier', kind: 'kicker', t: 1.4, trim: 'sides' }); // berm: a jump if you mean it, a launch if you do not
        w.span(28, 49, 0.6, 28, 49, { ...I, trim: 'xz', guard: [['a'], ['c'], ['b', -10.5, 0], ['d', -10.5, 0]] }); w.pad(0, 0, 15.4); w.ridge(35, 0.6, 44.2, 'x', 1.5, 8, 3.8, { mat: 'snow', side: 'glacier' }); w.wall(40.4, 36.4, 46, 36.4, 0.6, 3, { mat: 'ice', side: 'glacier', t: 1.3 });
        w.ramp(13.7, 1.5, 49.4, 28.3, 0.6, 43.6, 9, { mat: 'snow', side: 'glacier', t: 1.6, trim: 'sides', guard: 'b' }); w.ramp(43.6, 0.6, 28.3, 49.4, 1.5, 13.7, 9, { mat: 'snow', side: 'glacier', t: 1.6, trim: 'sides', guard: 'b' });
        
        w.box(-11.2, 3, 58, 4, 3.4, 2.6, { ry: 0.05, mat: 'snow', side: 'glacier', kind: 'berg', bevel: 0.35 }); w.box(47.3, 2.4, 47.3, 3.4, 4, 3.4, { ry: 0.5, mat: 'ice', side: 'glacier', kind: 'berg', bevel: 0.35 });
        for (let i = 0; i < 5; i++) w.spawn(k, -7 + i * 3.6, 2.8, 57 - (i % 2) * 5, PI);
      });
    },
  },
  stormrig: {
    k: 1.85, ky: 1.4, name: 'Storm Rig', blurb: 'Gusts shove anything that leaves the deck.', g: 16, grip: 0.82, gust: 7.5, killY: -21, void: 'went overboard', bounds: 60, liquid: { y: -20, kind: 'water' },
    build(w) {
      w.liquid = { y: -20, kind: 'water' };
      { const q = []; for (const e of 'abcd') q.push([e, -9, -6.4], [e, 6.4, 9]); w.box(0, 5.2, 0, 30, 1.6, 30, { trim: 'xz', guard: q }); } w.pad(0, 6, 0);                        // drill deck
      w.sym(4, k => {
        w.box(4.6, 9.6, 4.6, 1.3, 7.4, 1.3, { mat: 'steel', side: 'steel', kind: 'col' });     // derrick legs
        w.span(-13, 13, 0, 35, 55, { trim: 'xz', team: k, guard: [['c'], ['a', 2, 10], ['b', 2, 10], ['a', -10, -8.4], ['b', -10, -8.4], ['d', -13, -6.4], ['d', 6.4, 13]] }); w.wall(-3.4, 43, 3.4, 43, 0);
        w.ramp(0, 0, 35.2, 0, 6, 14.8, 12.4, { trim: 'sides', guard: [['a', -10, 0], ['b', 0, 10]] });
        w.box(33, 2.2, 33, 21, 1.6, 21, { ry: PI / 4, trim: 'xz', guard: [['c', -10.5, -4], ['c', 4, 10.5], ['a', -10.5, -5], ['b', -10.5, -5], ['d', -10.5, -4.6], ['d', 4.6, 10.5]] }); w.pad(36.6, 3, 36.6);          // helidecks
        w.ramp(12.8, 0, 41.2, 25.9, 3, 40.1, 9.2, { trim: 'sides', guard: 'b' }); w.ramp(40.1, 3, 25.9, 41.2, 0, 12.8, 9.2, { trim: 'sides', guard: 'a' });
        w.ramp(13.6, 6, 13.6, 25.9, 3, 25.9, 8.4, { trim: 'sides', guard: [['a', -6, 0.5]] });
        w.ridge(8.8, 6, 0, 'z', 2, 5.4, 4);
        w.box(-10.95, 1.5, 51.2, 3, 3, 6.4, { mat: 'hull', side: 'hull', team: k, kind: 'crate' }); w.box(-3, 1.2, 53.2, 5, 2.4, 2.4, { mat: 'hull', side: 'hull', team: k, kind: 'crate' });
        for (let i = 0; i < 5; i++) w.spawn(k, -5.6 + i * 3.6, 1.3, 49.4 - (i % 2) * 3, PI);
        w.light(0, 9.5, 52, 7.5, 5.4, 3, 30); w.light(12.4, 11, 12.4, 6.5, 5, 3, 24);
      });
    },
  },
  redmesa: {
    k: 1.65, ky: 1.4, name: 'Red Mesa', blurb: 'High ground, thin bridges, no shade.', g: 16, killY: -44, void: 'found the canyon floor', bounds: 70,
    build(w) {
      w.gmat = 'sand'; const S = { t: 60, mat: 'sand', side: 'cliff' };
      w.box(0, -30, 0, 36, 60, 36, { mat: 'sand', side: 'cliff', trim: 'xz' }); w.box(0, -30.02, 0, 32, 60, 32, { ry: PI / 4, mat: 'sand', side: 'cliff' });
      w.box(0, 1.9, 0, 12, 4.2, 12, { mat: 'sand', side: 'cliff' }); w.pad(0, 4, 0);  // a hill in the middle, a ramp up every side
      w.sym(4, k => {
        w.ramp(0, -0.05, 16.4, 0, 4, 5.8, 9, { mat: 'sand', side: 'cliff', t: 2.4 });
        w.span(-14, 14, 5, 42, 64, { ...S, trim: 'xz', team: -1, guard: [['c'], ['a', 2.4, 11], ['b', 2.4, 11], ['d', -14, -7.8], ['d', 7.8, 14]] }); w.wall(-3.6, 50, 3.6, 50, 5, 3, { t: 1.3 }); w.wall(-15.4, 15.6, -9.8, 15.6, 0, 2.4, { t: 1.2 }); w.wall(8.7, 10.9, 11.3, 8.1, 0, 3, { t: 1.4 });
        w.ramp(0, 0, 17.6, 0, 5, 42.4, 15.4, { mat: 'sand', side: 'cliff', t: 3, trim: 'sides', guard: [['a', -11.6, 11.6], ['b', -11.6, 11.6]] }); w.ridge(0, 1, 30, 'z', 3.9, 14, 5.8);
        w.box(39, -27, 39, 21, 66, 21, { ry: PI / 4, mat: 'sand', side: 'cliff', trim: 'xz', guard: [['c'], ['a', -10.5, -5], ['b', -10.5, -5], ['a', 5, 10.5], ['b', 5, 10.5], ['d', -10.5, -4.6], ['d', 4.6, 10.5]] }); w.pad(34.6, 6, 34.6);
        w.ramp(13.8, 5, 49.6, 31.8, 6, 46.2, 9.2, { trim: 'sides', guard: 'b', gmat: 'hull' }); w.ramp(46.2, 6, 31.8, 49.6, 5, 13.8, 9.2, { trim: 'sides', guard: 'a', gmat: 'hull' }); // plank bridges with one railing
        w.ramp(16.6, 0, 16.6, 31.8, 6, 31.8, 8.4, { trim: 'sides' });
        w.box(-10.9, 6.6, 61.9, 5, 3.4, 3.4, { ry: 0.1, mat: 'sand', side: 'cliff', kind: 'rock', bevel: 0.5 }); w.box(11.9, 6.2, 61.4, 3, 2.8, 4, { ry: -0.08, mat: 'sand', side: 'cliff', kind: 'rock', bevel: 0.5 });
        w.ramp(-14, 0, 6, -21.5, 3.3, 6, 8, { mat: 'hazard', kind: 'kicker', trim: 'sides' });
        for (let i = 0; i < 5; i++) w.spawn(k, -5 + i * 3, 6.3, 60 - (i % 2) * 6, PI);
      });
    },
  },
  scrapline: {
    k: 1.8, ky: 1.4, name: 'Scrapline', blurb: 'The floor moves, and it all ends in the grinder.', g: 16, killY: -11, void: 'got recycled', bounds: 62, liquid: { y: -12, kind: 'grind' },
    build(w) {
      w.liquid = { y: -12, kind: 'grind' };
      { const q = []; for (const e of 'abcd') q.push([e, 'ad'.includes(e) ? 5 : -10.5, 'ad'.includes(e) ? 10.5 : -5]); w.box(0, 4.2, 0, 21, 1.6, 21, { ry: PI / 4, trim: 'xz', guard: q }); } w.pad(0, 5, 0);                // sorting deck over the grinder
      w.sym(4, k => {
        w.span(-18, 32, 0, 18, 32, { mat: 'belt', side: 'hull', t: 2.2, belt: [4, 0], trim: 'cd', guard: [['c', -25, -14], ['c', 11.4, 25], ['a', -7, 0.8], ['d', -1, 8]] }); w.wall(-13.5, 24.2, -8, 24.2, 0, 2.8); w.wall(20.6, 20.6, 20.6, 26, 0, 2.8); // belts chase each other around the pit
        w.ramp(-19.4, 0, 19.4, -7.2, 5, 7.2, 9, { trim: 'sides' });
        w.span(-13, 13, 2.6, 42, 61, { trim: 'xz', team: k, guard: [['c'], ['a', 3.6, 9.5], ['b', 3.6, 9.5], ['a', -9.5, -6.4], ['b', -9.5, -6.4], ['d', -13, -7.2], ['d', 7.2, 13]] });
        w.ramp(0, 0, 31.8, 0, 2.6, 42.2, 14, { trim: 'sides', guard: 'ab' }); w.wall(-3.2, 47.4, 3.2, 47.4, 2.6, 2.7);
        w.span(31, 50, 4, 31, 50, { trim: 'xz', guard: [['a'], ['c'], ['b', -9.5, -0.6], ['d', -9.5, -0.6]] }); w.pad(-4, 0, 22.6); w.ridge(37, 4, 45.2, 'x', 1.7, 8, 3.8); w.wall(41, 37.6, 46.4, 37.6, 4, 2.8); w.ridge(4, 0, 23, 'x', 1.6, 8, 3.8);
        w.ramp(12.8, 2.6, 50, 31.3, 4, 45, 9, { trim: 'sides', guard: 'b' }); w.ramp(45, 4, 31.3, 50, 2.6, 12.8, 9, { trim: 'sides', guard: 'a' });
        w.ramp(14, 0, 29.5, 14, 3.6, 36, 6, { mat: 'hazard', kind: 'kicker', trim: 'sides' });
        w.box(10.9, 3.9, 59.2, 3, 2.6, 2.4, { mat: 'hull', side: 'hull', team: k, kind: 'crate' });
        for (let i = 0; i < 5; i++) w.spawn(k, -7.6 + i * 3.8, 3.9, 55.4, PI);
        w.light(0, 9, 25, 7.4, 5.6, 2.4, 30);
      });
      w.light(0, -6, 0, 16, 4.5, 1, 22);
    },
  },
  proving: {
    k: 1.85, ky: 1.5, name: 'Proving Ground', blurb: 'A sunken pit, a ridge at every gate. Pick your moment to cross.', ramps: 1, g: 16, killY: -30, out: 64, void: 'left the building', bounds: 58,
    build(w) {
      w.gmat = 'hull';
      w.terrain({ half: 60, step: 0.5, facet: true, mat: 'concrete', mat2: 'concrete', tint: h => h < -0.3 ? [0.4, 0.82, 0.86] : h > 0.3 ? [1, 0.6, 0.3] : [0.86, 0.87, 0.88] }, (x, z) => { const [u, v] = wedge(x, z); return v < 21 ? -5 : abs(u) < 5.25 ? pw(v, 20.5, -5, 29.5, 0) : v < 21.5 ? -5 : 0; }); // the pit and its four sunken lanes
      w.pad(0, -5, 0);
      w.sym(4, k => {
        w.box(0, 15, 61.5, 126, 46, 3, { mat: 'panel', side: 'panel', kind: 'wall', cast: false });
        for (const s of [-1, 1]) { w.box(s * 13.1, -2.5, 21.5, 17, 5.04, 1.4, { mat: 'panel', side: 'panel', kind: 'retain', bevel: 0.05 }); w.box(s * 5.15, -2.5, 25.8, 1.2, 5.04, 8.4, { mat: 'panel', side: 'panel', kind: 'retain', bevel: 0.05 }); } // retaining walls
        w.wall(5.15, 22, 5.15, 29.6, 0, 1.4, { t: 0.55, kind: 'guard' }); w.wall(5.3, 21.5, 14.5, 21.5, 0, 1.4, { t: 0.55, kind: 'guard' }); w.wall(-20, 21.5, -12, 21.5, 0, 1.4, { t: 0.55, kind: 'guard' });
        w.wall(8.2, -2, 8.2, 6, -5, 3.1); w.wall(12.2, 15.4, 16.2, 11.4, -5, 1.5);                    // cover in the pit
        w.plat(0, 2.9, 39.5, 34, 3, { t: 3.3, mat: 'paint', side: 'hull', kind: 'ridge', guard: [['d', -17, -6.7], ['d', 6.7, 17]] });             // a ridge in front of each gate, one ramp over it
        w.ramp(0, 0, 33.2, 0, 2.9, 38.1, 13, { mat: 'paint', t: 2.4 }); w.ramp(0, 0, 45.8, 0, 2.9, 40.9, 13, { mat: 'paint', t: 2.4 });
        w.ridge(-28, 0, 40, 'x', 2.8, 11, 4.9, { mat: 'paint' }); w.wall(25, 31.4, 31.4, 25, 0, 3.1);                                                       // blast wall between pit and corner
        w.span(39, 60, 3.4, 39, 60, { t: 3.8, mat: 'deck', guard: [['b', -10.5, -2.6], ['d', -10.5, -2.6]] }); w.ramp(32.9, 0, 53, 39.2, 3.4, 53, 11, { mat: 'paint', t: 3 }); w.ramp(53, 0, 32.9, 53, 3.4, 39.2, 11, { mat: 'paint', t: 3 }); w.pad(-8.3, 0, 24.8); w.wall(46.4, 50.4, 50.4, 46.4, 3.4, 2.8); // corner stands
        w.box(17, 1.2, 57, 3, 2.6, 6, { mat: 'hull', side: 'hull', team: k, kind: 'crate' }); w.box(-17, 1.2, 51, 3, 2.6, 6, { mat: 'hull', side: 'hull', team: k, kind: 'crate' });
        for (let i = 0; i < 5; i++) w.spawn(k, -9 + i * 4.5, 1.2, 56.5 - (i % 2) * 4, PI);
        w.light(0, 13, 47, 6.4, 6.8, 7.4, 34); w.light(34, 13, 34, 6.4, 6.8, 7.4, 34);
      });
      w.box(0, 37.5, 0, 126, 3, 126, { mat: 'panel', side: 'panel', kind: 'ceil', cast: false, vis: false, gi: false });
    },
  },
  quarry: {
    k: 1.8, ky: 1.4, name: 'Quarry', blurb: 'Streets of cut stone, two ways down on every side.', ramps: 1, g: 16, killY: -30, out: 71, void: 'cleared the quarry wall', bounds: 60,
    build(w) {
      w.gmat = 'stone'; const Q = { mat: 'stone', side: 'stone' };
      w.terrain({ half: 63, step: 0.5, facet: true, mat: 'stone', mat2: 'dirt', tint: h => { const q = clamp((h + 6.5) / 8, 0, 1); return [lerp(0.7, 0.98, q), lerp(0.75, 0.95, q), lerp(0.73, 0.88, q)]; } }, (x, z) => { const [u, v] = wedge(x, z); return v < 33 ? -6 : u > 7.4 && u < 17.6 ? pw(v, 32.5, -6, 43.5, 0) : v < 33.5 ? -6 : 0; });
      w.box(0, -4.6, 0, 17, 3.2, 17, { ...Q, kind: 'plinth', guard: [['c', -8.5, 1], ['a', -1, 8.5], ['d', -1, 8.5], ['b', -8.5, 1]] }); w.pad(0, -3, 0);
      w.sym(4, k => {
        w.box(0, 4.5, 65, 134, 17, 4, { ...Q, kind: 'wall' });
        w.box(-13.2, -3, 33.5, 41.4, 6.06, 1.6, { ...Q, kind: 'retain', bevel: 0.08 }); w.box(25.7, -3, 33.5, 16.4, 6.06, 1.6, { ...Q, kind: 'retain', bevel: 0.08 }); w.box(7.3, -3, 38.8, 1.5, 6.06, 10.2, { ...Q, kind: 'retain', bevel: 0.08 }); w.box(17.7, -3, 38.8, 1.5, 6.06, 10.2, { ...Q, kind: 'retain', bevel: 0.08 }); // the cut lane
        w.wall(18.6, 33.5, 32, 33.5, 0, 1.3, { t: 0.7, kind: 'guard' }); w.wall(-13, 33.5, 6.6, 33.5, 0, 1.3, { t: 0.7, kind: 'guard' });
        w.ramp(-8.6, -6, 29.6, -20, 0, 29.6, 6.4, { mat: 'dirt', side: 'stone', kind: 'ramp', t: 3 }); w.span(-27, -19.8, 0, 26.4, 33.6, { ...Q, t: 6 });            // the ramp along the face
        w.ramp(4.2, -6, 14, 4.2, -3, 8.2, 6.4, { mat: 'dirt', side: 'stone', kind: 'ramp', t: 2 });                                                                 // up to the middle block
        w.box(20, -3.2, 19.8, 7, 6, 6, { ...Q, kind: 'block', bevel: 0.2 }); w.box(-7.5, -4, 20.5, 9, 4.2, 3, { ...Q, kind: 'block', bevel: 0.2 }); w.box(31, -4.6, 31, 4.4, 3, 4.4, { ...Q, kind: 'rock', bevel: 0.2 }); // stacks on the floor
        w.ridge(-21, -6, 11.4, 'x', 2.6, 7.6, 4.6, { mat: 'dirt', side: 'stone' }); w.box(-4.4, 1.4, 45.6, 16, 3.4, 2.4, { ...Q, kind: 'block', bevel: 0.2 }); w.box(27, 1.3, 47, 2.4, 3, 9, { ...Q, kind: 'block', bevel: 0.2 });
        w.span(-40, -37, 2.9, 45.5, 63, { ...Q, t: 3.6, kind: 'ridge' }); w.ramp(-32, 0, 54.5, -37.2, 2.9, 54.5, 11, { mat: 'dirt', side: 'stone', kind: 'ramp', t: 2.4 }); w.ramp(-45, 0, 54.5, -39.8, 2.9, 54.5, 11, { mat: 'dirt', side: 'stone', kind: 'ramp', t: 2.4 }); // a ridge across the haul road
        w.pad(-23.4, 0, 30); w.wall(43, 48.6, 48.6, 43, 0, 2.8, { t: 1.4 });
        for (let i = 0; i < 5; i++) w.spawn(k, -9 + i * 4, 1.2, 58 - (i % 2) * 5, PI);
      });
    },
  },
  earthworks: {
    k: 1.75, ky: 1.45, name: 'Earthworks', blurb: 'Down in the trench nothing can touch you. Then you have to climb out.', ramps: 1, g: 16, killY: -13, void: 'rolled off the hill', bounds: 64,
    build(w) {
      w.gmat = 'timber'; const N = (x, z) => sin(x * 0.31 + 1.7 * sin(z * 0.13)) * sin(z * 0.27 + 1.3 * sin(x * 0.17)), W = { mat: 'timber', side: 'timber', kind: 'retain', bevel: 0.06 };
      w.terrain({ half: 66, step: 0.5, mat: 'grass', mat2: 'dirt', skirt: 19, tint: h => { const q = clamp((h + 4) / 6, 0, 1); return [lerp(0.74, 1.02, q), lerp(0.8, 1, q), lerp(0.75, 0.92, q)]; } }, (x, z) => {
        const [u, v] = wedge(x, z), U = abs(u); if (v > 24.4 && v < 32.6 && U < 24.4) return U < 15 ? -3.4 : pw(U, 15, -3.4, 24, 0); if (v > 15.5 && v <= 24.4 && U < 4.4) return pw(v, 15.5, 0, 24, -3.4); // trench, two ways out at the ends, one toward the middle
        const X = abs(x), Z = abs(z), d = abs(X + Z - 84) / 1.4142, e = abs(X - Z) / 1.4142, berm = clamp(3 - max(0, d - 1.6) * 0.5, 0, 3) * clamp((14 - e) / 3, 0, 1); return berm + 0.09 * N(x, z) * clamp((v - 34) / 4, 0, 1); });
      w.plat(0, 2.5, 0, 14, 14, { mat: 'turf', side: 'timber', t: 3, guard: [['a', -7, -4.8], ['a', 4.8, 7], ['b', -7, -4.8], ['b', 4.8, 7], ['c', -7, -4.8], ['c', 4.8, 7], ['d', -7, -4.8], ['d', 4.8, 7]] }); w.pad(0, 2.5, 0);
      w.sym(4, k => {
        w.ramp(0, 0, 13.6, 0, 2.5, 6.8, 9, { mat: 'dirt', side: 'timber', t: 2 });
        w.box(0, -1.05, 32.9, 49, 4.9, 0.9, W); w.box(14.2, -1.05, 24.1, 20.6, 4.9, 0.9, W); w.box(-14.2, -1.05, 24.1, 20.6, 4.9, 0.9, W); for (const s of [-1, 1]) w.box(s * 4.35, -1.05, 20, 0.9, 4.9, 9, W); // revetments, chest high above the grass
        w.wall(-12, 29, -12, 32.4, -3.4, 2.9, { t: 1.2, mat: 'timber' }); w.pad(11.4, -3.4, 28.5);
        w.box(0, 1.3, 44, 17, 2.9, 2.4, { mat: 'timber', side: 'timber', kind: 'blast', bevel: 0.1 }); w.box(16.5, 1.1, 42.2, 2.4, 2.5, 8, { mat: 'timber', side: 'timber', kind: 'blast', bevel: 0.1 }); w.box(-20.5, 1.1, 46.5, 9, 2.5, 2.4, { mat: 'timber', side: 'timber', kind: 'blast', bevel: 0.1 }); // gabions
        w.wall(30, 34.5, 34.5, 30, 0, 2.7, { t: 1.4 }); w.wall(13.5, 13.5, 17, 10, 0, 2.6, { t: 1.2 });
        for (const [x0, x1] of [[-62, -27], [-13, 13], [27, 62]]) w.wall(x0, 65.2, x1, 65.2, 0, 1.5, { t: 0.8, kind: 'guard' });
        for (let i = 0; i < 5; i++) w.spawn(k, -8 + i * 4, 1.3, 60 - (i % 2) * 6, PI);
      });
    },
  },
  crater: {
    k: 1.8, ky: 1.5, name: 'Crater', blurb: 'Weak gravity. Stay off the rims until it counts.', ramps: 1, g: 9, mag: 6.2, killY: -15, void: 'is still going', bounds: 64,
    build(w) {
      w.gmat = 'hull'; const C = [[0, 0, 8.5, 18, 2.8, 1.3]]; for (const s of [-1, 1]) for (const t of [-1, 1]) C.push([s * 33, t * 33, 4.6, 11.5, 1.8, 1]); // center, floor radius, rim radius, depth, rim height
      const N = (x, z) => sin(x * 0.23 + 2 * sin(z * 0.11)) * sin(z * 0.21 + 1.6 * sin(x * 0.13));
      w.terrain({ half: 74, step: 0.5, blur: 2, mat: 'regolith', mat2: 'regolith', tint: h => { const q = clamp((h + 6) / 9, 0, 1); return [lerp(0.62, 1, q), lerp(0.62, 0.99, q), lerp(0.66, 0.96, q)]; } }, (x, z) => {
        const X = abs(x), Z = abs(z); let h = 0.1 * N(X, Z); for (const [cx, cz, f, R, D, m] of C) { const d = hypot(x - cx, z - cz); if (d < R) h = lerp(-D, m, 0.5 - 0.5 * cos(PI * clamp((d - f) / (R - f), 0, 1))); else if (d < R + 4.6) h = max(h, m * (0.5 + 0.5 * cos(PI * (d - R) / 4.6))); } const r = hypot(x, z); return r > 62.5 ? h - (r - 62.5) * 1.7 : h; });
      w.pad(0, w.h(0, 0), 0);
      w.sym(4, k => {
        w.pad(33, w.h(33, 33), 33); const H = { mat: 'hull', side: 'hull' };
        w.box(0, 1.5, 43.5, 15, 3.4, 3.4, { ...H, team: k, kind: 'blast', bevel: 0.3 }); w.box(0, 1.2, 26, 9, 2.8, 2.6, { ...H, kind: 'blast', bevel: 0.3 }); w.box(19.5, 1.3, 44, 2.8, 3, 9, { ...H, kind: 'blast', bevel: 0.3 }); w.box(-15.5, 1.2, 33, 2.6, 2.8, 7, { ...H, kind: 'blast', bevel: 0.3 }); w.wall(17.4, 19.2, 19.2, 17.4, 0, 2.6, { t: 2.2 }); // modules to hide behind
        w.wall(-19, 60.4, 19, 60.4, 0, 1.7, { t: 0.8, kind: 'guard' }); w.wall(19, 60.4, 32, 54, 0, 1.7, { t: 0.8, kind: 'guard' }); w.wall(-19, 60.4, -32, 54, 0, 1.7, { t: 0.8, kind: 'guard' }); // the barrier stops short of the corners
        for (let i = 0; i < 5; i++) w.spawn(k, -7 + i * 3.5, 1.4, 56 - (i % 2) * 5, PI);
      });
    },
  },
};
for (const a of Object.values(ARENAS)) { a.bounds *= a.k; a.killY *= a.ky; if (a.out) a.out *= a.k; } // the layouts above are drawn at design size
const TEAMS = [{ name: 'Red', c: [1, 0.13, 0.07] }, { name: 'Blue', c: [0.06, 0.32, 1] }, { name: 'Green', c: [0.12, 0.8, 0.16] }, { name: 'Gold', c: [1, 0.6, 0.03] }];
const FFA = [[1, 0.13, 0.07], [0.06, 0.32, 1], [0.12, 0.8, 0.16], [1, 0.6, 0.03], [0.62, 0.12, 1], [0.05, 0.85, 0.85], [1, 0.25, 0.62], [0.85, 0.85, 0.85], [0.5, 0.25, 0.08], [0.45, 0.7, 0.05]];
const BOTS = ['Oberon', 'Patches', 'Gristle', 'Marzipan', 'Clank', 'Dolores', 'Fumble', 'Sir Tips', 'Bricks', 'Wobble', 'Nadia', 'Hubcap', 'Skid', 'Tremor', 'Pickles', 'Vector'];

// ---------- walkable map for the bots ----------
// how much one missile would cost a tank standing at (x, y, z) and shoved along (dx, dz): 0 nothing, 1 the tank
// (a ramp farther off is only half a threat: the shove parks the tank on it, and the next shot launches it)
function shoveCost(w, x, y, z, dx, dz) {
  const wall = w.ray([x, y + 1, z], [dx, 0, dz], 24.5, true), lim = wall && abs(wall.n[1]) < 0.4 ? wall.t : 24.5; if (lim < 2.9) return 0; // braced
  { const u = w.ray([x, y + 1, z], [0, -1, 0], 3, true); if (u && u.n[1] < 0.98) return 0.9; } let h = y, v = 0, p = 0; for (const d of [1, 2, 3, 4, 5.5, 7.5, 10, 13, 16.5, 20, 24]) { if (d >= lim) break; const r = w.ray([x + dx * d, h + 1.5, z + dz * d], [0, -1, 0], 60, true), g = r ? h + 1.5 - r.t : -99;
    if (h - g > 6) return max(v, d < 21 ? 1 : 0.6); if (h - g > 3.2 && (!r || r.n[1] > 0.95)) v = max(v, 0.35); if (g - h > 0.2 * (d - p) && r.n[1] < 0.985) return max(v, d <= 5.5 ? 0.95 : d < 9 ? 0.6 : d < 21 ? 0.3 : 0.15); if (g - h > 0.4) break; h = g; p = d; }
  return v;
}
// danger of a spot: the average cost over the directions someone could actually hit it from. open: how much of the round it can be seen from
function rateSpot(w, n) {
  let s = 0, o = 0, worst = 0; for (let q = 0; q < 8; q++) { const dx = sin(q * PI / 4), dz = cos(q * PI / 4), r = w.ray([n.x, n.y + 1.2, n.z], [-dx, 0, -dz], 26, true), e = r ? clamp((r.t - 6) / 18, 0, 1) : 1; o += e; if (e > 0.05) { const c = e * shoveCost(w, n.x, n.y, n.z, dx, dz); s += c; worst = max(worst, c); } }
  n.danger = s / 8; n.open = o / 8; n.worst = worst;
}
function buildNav(w, bounds, killY) {
  const S = w.k > 1 ? 3 : 2, nodes = [], cols = new Map(), N = floor(bounds / S) + 2, key = (i, k) => (i + 200) * 1000 + k + 200;
  for (let i = -N; i <= N; i++) for (let k = -N; k <= N; k++) {
    const x = i * S, z = k * S; let y = 46, list = null;
    for (let n = 0; n < 8; n++) { // every surface below, top to bottom
      let best = null; for (const b of w.boxes) { if (b.panel >= 0 || b.lo[0] > x || b.hi[0] < x || b.lo[2] > z || b.hi[2] < z || b.lo[1] > y) continue; const t = rayBox(b.c, b.R, b.h, [x, y, z], [0, -1, 0], 80); if (t > 0.01 && (!best || t < best.t)) { const s = rbSign, a = rbAxis; best = { t, ny: b.R[a + 3] * s, b }; } }
      if (w.T) { const h = w.hAt(x, z); if (h > -90 && h < y && (!best || y - h < best.t)) best = { t: y - h, ny: w.nAt(x, z)[1], b: { ...w.land, kind: w.nAt(x, z)[1] < 0.965 ? 'ramp' : 'land' } }; }
      if (!best) break; const yy = y - best.t; y = yy - 0.05;
      const inside = w.boxes.some(b => b !== best.b && b.panel < 0 && b.lo[0] < x && b.hi[0] > x && b.lo[1] < yy + 0.9 && b.hi[1] > yy + 0.9 && b.lo[2] < z && b.hi[2] > z && (() => { const l = mtv(b.R, x - b.c[0], yy + 0.9 - b.c[1], z - b.c[2]); return abs(l[0]) < b.h[0] && abs(l[1]) < b.h[1] && abs(l[2]) < b.h[2]; })());
      if (best.ny > 0.72 && !inside && yy > killY && best.b.kind !== 'wall' && best.b.kind !== 'ceil' && best.b.kind !== 'guard' && best.b.kind !== 'blast' && best.b.kind !== 'kicker') { const up = w.ray([x, yy + 0.3, z], [0, 1, 0], 2.4, true); if (!up) { const nd = { i: nodes.length, x, y: yy, z, e: [], edge: 99, wall: 99, tight: 0, ramp: best.b.kind === 'ramp', belt: best.b.belt ? 1 : 0 }; for (let q = 0; q < 8; q++) if (w.ray([x, yy + 1.05, z], [sin(q * PI / 4), 0, cos(q * PI / 4)], 1.75, true)) nd.tight++; nodes.push(nd); (list || (list = [])).push(nd); } }
      if (y < -20) break;
    }
    if (list) cols.set(key(i, k), list);
  }
  const D = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [-1, -1], [1, -1]], q = [];
  for (const [ky, list] of cols) for (const a of list) {
    const i = floor(ky / 1000) - 200, k = ky % 1000 - 200;
    for (let d = 0; d < 8; d++) {
      const L = cols.get(key(i + D[d][0], k + D[d][1])), len = S * (d < 4 ? 1 : 1.4142); let ok = null;
      if (L) for (const b of L) if (abs(b.y - a.y) < 0.62 * len + 0.2) {
        const o = [a.x, a.y + 0.85, a.z], dv = [b.x - a.x, b.y - a.y, b.z - a.z], l = hypot(...dv); if (w.ray(o, dv.map(v => v / l), l, true, 0.25)) continue;
        let py = a.y, good = true; const qn = Math.ceil(len / 0.35); for (let q = 1; q <= qn && good; q++) { const u = q / qn, m = w.ray([lerp(a.x, b.x, u), max(py, lerp(a.y, b.y, u)) + 0.8, lerp(a.z, b.z, u)], [0, -1, 0], 2.2, true); if (!m) { good = false; break; } const y = max(py, lerp(a.y, b.y, u)) + 0.8 - m.t; if (abs(y - py) > 0.4) good = false; py = y; } if (!good) continue; ok = b; break; // no kerbs a tank cannot climb
      }
      if (ok) a.e.push(ok.i, len);
      else if (d < 4) { const dn = w.ray([a.x + D[d][0] * S, a.y + 0.6, a.z + D[d][1] * S], [0, -1, 0], 4.2, true), side = w.ray([a.x, a.y + 0.85, a.z], [D[d][0], 0, D[d][1]], S > 2 ? 2.7 : 2.2, true); if (!side && !dn) { a.edge = 0; } else if (side) a.wall = 0; }
    }
  }
  const nearN = p => { let b = null, bd = 1e9; for (const n of nodes) { const d = hypot(n.x - p[0], (n.y - p[1]) * 2, n.z - p[2]); if (d < bd) { bd = d; b = n; } } return b; };
  for (const j of w.jumps) { const a = nearN(j.p), b = nearN(j.to); if (a && b && a !== b) { a.e.push(b.i, 9); a.pad = 1; } }
  for (const f of ['edge', 'wall']) { const Q = nodes.filter(n => n[f] === 0); for (let h = 0; h < Q.length; h++) { const a = Q[h]; for (let e = 0; e < a.e.length; e += 2) { const b = nodes[a.e[e]], v = a[f] + a.e[e + 1]; if (e + 2 === a.e.length && a.pad) continue; if (v < b[f] - 0.01) { b[f] = v; Q.push(b); } } } }
  // keep only the largest connected region (crate tops and such drop out)
  const seen = new Int32Array(nodes.length).fill(-1); let bi = 0, bs = 0, id = 0; for (const n of nodes) if (seen[n.i] < 0) { const Q = [n]; seen[n.i] = id; for (let h = 0; h < Q.length; h++) for (let e = 0; e < Q[h].e.length; e += 2) { const m = Q[h].e[e]; if (seen[m] < 0) { seen[m] = id; Q.push(nodes[m]); } } if (Q.length > bs) { bs = Q.length; bi = id; } id++; }
  for (const n of nodes) n.on = seen[n.i] === bi;
  // danger is worked out the first time a spot matters, for all four matching corners of the map at once
  const rate = n => { if (n.danger === undefined) { rateSpot(w, n); let x = n.x, z = n.z; for (let k = 0; k < 3; k++) { [x, z] = [z, -x]; const L = cols.get(key(round(x / S), round(z / S))); if (L) for (const m of L) if (m.danger === undefined && abs(m.y - n.y) < 0.2) { m.danger = n.danger; m.open = n.open; m.worst = n.worst; } } } return n; };
  const nav = { rate, nodes, cols, key, S, size: bs, best: new Float64Array(nodes.length), from: new Int32Array(nodes.length), mark: new Int32Array(nodes.length), stamp: 0 };
  nav.find = (x, y, z) => { const i = round(x / S), k = round(z / S); let b = null, bd = 1e9; for (let r = 0; r < 4 && !b; r++) for (let di = -r; di <= r; di++) for (let dk = -r; dk <= r; dk++) { if (max(abs(di), abs(dk)) !== r) continue; const L = cols.get(key(i + di, k + dk)); if (L) for (const n of L) if (n.on) { const d = hypot(n.x - x, (n.y - y) * 2.5, n.z - z); if (d < bd) { bd = d; b = n; } } } return b; };
  nav.path = (a, b, danger) => { // A*
    if (!a || !b) return null; const st = ++nav.stamp, g = nav.best, fr = nav.from, mk = nav.mark, H = [], hv = n => hypot(n.x - b.x, n.y - b.y, n.z - b.z);
    const push = (i, f) => { let c = H.length; H.push([f, i]); while (c > 0) { const p = (c - 1) >> 1; if (H[p][0] <= f) break; H[c] = H[p]; H[p] = [f, i]; c = p; } };
    const pop = () => { const r = H[0], l = H.pop(); if (H.length) { let c = 0; for (;;) { let m = c * 2 + 1; if (m >= H.length) break; if (m + 1 < H.length && H[m + 1][0] < H[m][0]) m++; if (H[m][0] >= l[0]) break; H[c] = H[m]; c = m; } H[c] = l; } return r[1]; };
    g[a.i] = 0; fr[a.i] = -1; mk[a.i] = st; push(a.i, hv(a)); let it = 0;
    while (H.length && it++ < 9000) { const i = pop(), n = nodes[i]; if (i === b.i) { const P = []; for (let c = i; c >= 0; c = fr[c]) P.push(nodes[c]); return P.reverse(); } if (n.closed === st) continue; n.closed = st; for (let e = 0; e < n.e.length; e += 2) { const m = n.e[e], q = nodes[m], c = g[i] + n.e[e + 1] * (1 + (q.edge < 2.1 ? danger : q.edge < 4.1 ? danger * 0.35 : 0) + (q.wall < 2.1 ? 0.6 : 0) + q.tight * 3 + q.belt * 0.35 + rate(q).danger * danger * 0.4); if (mk[m] !== st || c < g[m] - 1e-6) { mk[m] = st; g[m] = c; fr[m] = i; push(m, c + hv(q)); } } }
    return null;
  };
  return nav;
}

// ---------- tanks and the match ----------
class Tank extends Body {
  constructor(id, team, name) {
    super(TANK); this.id = id; this.team = team; this.name = name; this.color = TEAMS[team % 4].c; this.bot = null; this.human = null;
    this.in = { th: 0, st: 0, ay: 0, ap: 0, fire: 0, turbo: 0 }; this.ty = 0; this.tp = 0; this.sus = new Float64Array(10); this.con = new Uint8Array(10); this.roll = [0, 0]; this.track = [0, 0];
    this.alive = false; this.wait = 0; this.hp = 100; this.ammo = T.rack; this.pad = 0; this.cool = 0; this.boost = 1; this.boosting = 0; this.shield = 0; this.air = 0; this.peak = 0; this.shock = 0; this.flip = 0; this.by = -1; this.byT = 0; this.byN = 0; this.airHit = 0;
    this.pts = 0; this.kills = 0; this.deaths = 0; this.moons = 0; this.streak = 0; this.shots = 0; this.hits = 0; this.pad = 0; this.wheels = 0; this.dmgV = 0; this.dmgT = 0; this.tube = 0;
  }
  fwd() { return [this.R[2], this.R[5], this.R[8]]; }
  up() { return [this.R[1], this.R[4], this.R[7]]; }
  turretPos() { const o = mv(this.R, TANK.turret[0], TANK.turret[1], TANK.turret[2]); return [this.p[0] + o[0], this.p[1] + o[1], this.p[2] + o[2]]; }
  aim() { const c = cos(this.tp), d = mv(this.R, sin(this.ty) * c, sin(this.tp), cos(this.ty) * c); return d; }
  yaw() { return atan2(this.R[2], this.R[8]); }
}
const frozen0 = g => g.start > 0;
class Game {
  constructor(o = {}) {
    this.o = { arena: 'skyhook', teams: 2, ffa: false, size: 3, bots: true, skill: 1, limit: 20, time: 480, seed: 1, authority: true, ...o };
    this.A = ARENAS[this.o.arena]; this.rnd = rng(this.o.seed); this.world = new World(this.A.k, this.A.ky); this.A.build(this.world); this.world.finish(); this.g = this.A.g; this.killY = this.A.killY;
    this.tanks = []; this.missiles = []; this.events = []; this.t = 0; this.mid = 1; this.score = [0, 0, 0, 0]; this.over = false; this.winner = -1; this.start = o.countdown ?? 3; this.left = this.o.time; this.authority = this.o.authority; this.nav = null; this.lead = -1;
  }
  ev(type, d) { this.events.push({ type, ...d }); }
  addTank(team, name, human = null) { const t = new Tank(this.tanks.length, team, name); if (this.o.ffa) t.color = FFA[t.id % FFA.length]; t.human = human; this.tanks.push(t); this.place(t); return t; }
  side(t) { return this.o.ffa ? t.id : t.team; }
  foes(a, b) { return a !== b && (this.o.ffa || a.team !== b.team); }
  spawnSet(t) { const S = this.world.spawns; return this.o.ffa ? [].concat(...S) : S[this.o.teams === 2 ? t.team * 2 : t.team]; }
  place(t, sp) {
    if (!sp) { const L = this.spawnSet(t); let bs = -1e9; for (const s of L) { let d = this.rnd() * 4; for (const o of this.tanks) if (o !== t && o.alive) { const q = dist(o.p, s.p); d += q < 5 ? -60 : this.foes(t, o) ? min(q, 45) * 0.35 : 0; } if (d > bs) { bs = d; sp = s; } } }
    t.p = sp.p.slice(); t.q = qyaw(sp.yaw); t.v = [0, 0, 0]; t.w = [0, 0, 0]; t.sync(); t.in.ay = sp.yaw; t.in.ap = 0; t.ty = 0; t.tp = 0; t.alive = true; t.hp = 100; t.ammo = T.rack; t.pad = 0; t.cool = 0.3; t.boost = 1; t.boosting = 0; t.shield = T.shield; t.air = 0; t.peak = t.p[1]; t.shock = 0; t.flip = 0; t.by = -1; t.byT = 0; t.byN = 0; t.airHit = 0; t.dmgV = 0; t.vy0 = 0; t.fly = null; t.launch = 0; t.soft = 0; t.softT = 0; t.spawnN = (t.spawnN || 0) + 1; this.ev('spawn', { id: t.id, p: t.p.slice(), yaw: sp.yaw });
  }
  step(dt = T.dt) {
    this.t += dt; if (this.start > 0) { const a = Math.ceil(this.start); this.start -= dt; if (this.start <= 0) this.ev('go', {}); else if (Math.ceil(this.start) !== a) this.ev('count', { n: Math.ceil(this.start) }); }
    if (!this.over && this.start <= 0 && this.o.time) { this.left -= dt; if (this.left <= 0 && this.authority) { this.left = 0; const s = this.board(); if (s.length < 2 || s[0].score !== s[1].score) this.finish(s[0].side); else if (!this.sudden) { this.sudden = true; this.ev('sudden', {}); } } }
    if (this.A.gust) { // a gust every 13 s, worked out from the match clock so every screen agrees
      const c = this.o.time ? this.o.time - this.left : this.t, n = floor(c / 13), u = c - n * 13, a = floor(rng(n * 77 + 5)() * 8) * PI / 4, k = clamp((u - 8.5) / 0.8, 0, 1) * clamp((13 - u) / 0.8, 0, 1); this.wind = [sin(a) * this.A.gust * k, cos(a) * this.A.gust * k]; this.windK = k; this.windA = a; if (u > 7 && this.gustN !== n && !frozen0(this)) { this.gustN = n; this.ev('gust', { a }); }
    }
    cn = 0; const frozen = this.start > 0;
    for (const t of this.tanks) {
      if (!t.alive) { if (this.authority && !this.over && (t.wait -= dt) <= 0) this.place(t); continue; }
      this.drive(t, dt, frozen);
    }
    for (const t of this.tanks) if (t.alive) bodyWorld(t, this.world, (b, bx, c) => this.hitPanel(b, bx, c));
    for (let i = 0; i < this.tanks.length; i++) if (this.tanks[i].alive) for (let j = i + 1; j < this.tanks.length; j++) if (this.tanks[j].alive) { const n0 = cn; if (bodyBody(this.tanks[i], this.tanks[j])) this.rammed(this.tanks[i], this.tanks[j], cpool[n0]); }
    solve(dt, 9, 0.42, 0.24); this.impacts(dt);
    for (const t of this.tanks) if (t.alive) { t.move(dt); this.after(t, dt); }
    this.fly(dt);
    for (const b of this.world.panels) if (!b.up && this.authority && (b.back -= dt) <= 0) { let clear = true; for (const t of this.tanks) if (t.alive && dist(t.p, b.c) < 4.5) clear = false; if (clear) { b.up = true; this.ev('mend', { i: b.panel }); } }
  }
  drive(t, dt, frozen) {
    const I = t.in, R = t.R, th = frozen ? 0 : clamp(I.th, -1, 1), st = frozen ? 0 : clamp(I.st, -1, 1);
    t.vy0 = t.v[1]; if (t.shield > 0) t.shield -= dt; if (t.shock > 0) t.shock -= dt; if (t.byT > 0 && t.wheels > 2 && (t.byT -= dt) <= 0) { t.by = -1; t.byN = 0; }
    // turret follows the requested world direction
    const cp = cos(I.ap), l = mtv(R, sin(I.ay) * cp, sin(I.ap), cos(I.ay) * cp), wy = atan2(l[0], l[2]), wp = clamp(asin(clamp(l[1], -1, 1)), T.pitchMin, T.pitchMax);
    t.ty = wrap(t.ty + clamp(wrap(wy - t.ty), -T.turretYaw * dt, T.turretYaw * dt)); t.tp += clamp(wp - t.tp, -T.turretPitch * dt, T.turretPitch * dt);
    // turbo
    const wasB = t.boosting; if (!frozen && I.turbo && t.boost > (wasB ? 0 : T.turboMin)) { t.boosting = 1; t.boost = max(0, t.boost - T.turboDrain * dt); if (!wasB) this.ev('turbo', { id: t.id }); } else { t.boosting = 0; t.boost = min(1, t.boost + T.turboFill * dt * (I.turbo ? 0 : 1)); }
    const dir = th < -0.1 ? -1 : 1; if (t.boosting) { const v = t.v[0] * R[2] + t.v[1] * R[5] + t.v[2] * R[8]; if (v * dir < T.turboSpeed) { const f = T.turboForce * dir * dt; t.v[0] += R[2] * f; t.v[1] += R[5] * f * (t.wheels ? 1 : 0.3) + (t.wheels ? 0 : T.airLift * T.turboForce * dt * max(0, R[4])); t.v[2] += R[8] * f; } }
    // suspension and tracks
    let n = 0; if (t.launch > 0) t.launch -= dt; const grip = t.launch > 0 ? 0 : t.shock > 0 ? lerp(1, T.shockGrip, min(1, t.shock / T.shockTime * 1.6)) : 1, top = t.boosting ? T.turboSpeed : th >= 0 ? T.topSpeed : T.reverse, spin = st * T.turn * (1 - 0.32 * min(1, abs(th)));
    const inv = 1 / 10, W = [];
    for (let i = 0; i < 10; i++) {
      const s = i < 5 ? 1 : -1, o = mv(R, TANK.wheelX * s, TANK.wheelY, TANK.wheelZ[i % 5]), a = [t.p[0] + o[0], t.p[1] + o[1], t.p[2] + o[2]], d = [-R[1], -R[4], -R[7]], L = TANK.rest + TANK.radius, h = this.world.ray(a, d, L);
      if (!h || dot(h.n, d) > -0.35) { t.sus[i] = max(0, t.sus[i] - dt * 3.2); t.con[i] = 0; continue; }
      const x = L - h.t, r = [o[0] + d[0] * h.t, o[1] + d[1] * h.t, o[2] + d[2] * h.t]; t.velAt(r[0], r[1], r[2], tv); const vn = dot(tv, h.n); W.push({ i, s, r, n: h.n, x, vn, v: tv.slice(), b: h.b }); t.sus[i] = min(x, TANK.travel + 0.06); t.con[i] = 1; n++;
    }
    const landed = n > 0 && t.wheels === 0; if (n > 2 && t.soft && t.air > 0.3) t.softT = 0.1; if (t.softT > 0 && (t.softT -= dt) <= 0) t.soft = 0;
    if (landed && t.air > 0.12 && !(t.launch > 0)) { let vn = 0; for (const w of W) vn = min(vn, w.vn); this.hurt(t, min(-vn, -t.vy0), W[0].r); this.ev('land', { id: t.id, v: -vn, p: [t.p[0], t.p[1] - 0.6, t.p[2]], air: t.air }); if (t.fly && t.air > 0.4 && t.alive) { const d = hypot(t.p[0] - t.fly.p[0], t.p[2] - t.fly.p[2]); if (d > 15 && this.authority) this.ev('flew', { id: t.id, by: t.fly.by, d }); t.fly = null; } }
    t.wheels = n; if (n) { const a = [0, 0, 0]; for (const w of W) { a[0] += w.n[0]; a[1] += w.n[1]; a[2] += w.n[2]; } t.gn = norm(a); }
    for (const w of W) { const over = max(0, w.x - TANK.travel); let f = TANK.k * w.x + TANK.k * 5 * over - (TANK.c + (over > 0 ? 18 : 0)) * w.vn; if (f < 0) f = 0; w.N = f; const j = f * dt; t.impulse(w.n[0] * j, w.n[1] * j, w.n[2] * j, w.r[0], w.r[1], w.r[2]); }
    let slipSum = 0;
    for (const w of W) {
      const f0 = [R[2], R[5], R[8]], fd = dot(f0, w.n), f = norm([f0[0] - w.n[0] * fd, f0[1] - w.n[1] * fd, f0[2] - w.n[2] * fd]), lt = cross(w.n, f); // lt points to the tank's +x side
      t.velAt(w.r[0], w.r[1], w.r[2], tv); if (w.b.belt) { tv[0] -= w.b.belt[0]; tv[2] -= w.b.belt[2]; } const vl = dot(tv, f), vs = dot(tv, lt); // +x side is the left track; turning right (st > 0) speeds it up
      const wantV = th * top + w.s * spin * TANK.wheelX * 1.75, limN = w.N * dt * grip * (this.A.grip || 1), cap = (abs(th) + abs(st) > 0.05 ? T.accel * (t.boosting ? 2.2 : 1) : T.brake * 0.8) * 10 * inv * dt * 1.35;
      let jl = clamp((wantV - vl) * 10 * inv * 0.75, -min(cap, limN * T.mu), min(cap, limN * T.mu)), js = clamp(-vs * 10 * inv * 0.62, -limN * T.latMu, limN * T.latMu); const m = hypot(jl, js), M = limN * T.latMu; if (m > M && m > 0) { jl *= M / m; js *= M / m; }
      t.impulse(f[0] * jl + lt[0] * js, f[1] * jl + lt[1] * js, f[2] * jl + lt[2] * js, w.r[0] * 0.92, w.r[1] * 0.72, w.r[2] * 0.92); slipSum += abs(vs) + abs(vl - wantV) * 0.3;
    }
    t.slip = n ? slipSum / n : 0;
    if (this.A.mag && n > 3 && t.shock <= 0) { const m = this.A.mag * dt * n / 10; t.v[0] -= R[1] * m; t.v[1] -= R[4] * m; t.v[2] -= R[7] * m; } // magnetic tracks hold on in low gravity until a shove breaks the grip
    // yaw help so both skid turns and pivot turns feel direct
    if (n > 2) { const up = [R[1], R[4], R[7]], wy2 = dot(t.w, up), tgt = -spin * (th < -0.1 ? -1 : 1), k = clamp((tgt - wy2) * 9 * dt, -26 * dt, 26 * dt) * grip * min(1, n / 6); t.w[0] += up[0] * k; t.w[1] += up[1] * k; t.w[2] += up[2] * k; }
    for (let s = 0; s < 2; s++) { const sg = s ? -1 : 1, v = t.v[0] * R[2] + t.v[1] * R[5] + t.v[2] * R[8]; const g = n ? lerp(v + sg * (-dot(t.w, [R[1], R[4], R[7]])) * -TANK.wheelX * -1, th * top + sg * spin * 2, 0.35) : th * top + sg * spin * 2; t.track[s] = lerp(t.track[s], g, 1 - Math.exp(-dt * 12)); t.roll[s] += t.track[s] * dt; }
    // gravity, drag, and a little air control
    t.v[1] -= this.g * dt; const dg = 1 - 0.02 * dt; t.v[0] *= dg; t.v[1] *= dg; t.v[2] *= dg;
    if (n === 0) {
      const up = [R[1], R[4], R[7]], fix = cross(up, [0, 1, 0]), k = (t.shock > 0 ? 0.6 : 3.4) * dt; t.w[0] += fix[0] * k + up[0] * -st * 2.4 * dt; t.w[1] += fix[1] * k + up[1] * -st * 2.4 * dt; t.w[2] += fix[2] * k + up[2] * -st * 2.4 * dt; const d = 1 - (t.shock > 0 ? 0.35 : 1.5) * dt; t.w[0] *= d; t.w[1] *= d; t.w[2] *= d;
    } else { const d = 1 - 1.6 * dt; t.w[0] *= d; t.w[1] *= d; t.w[2] *= d; }
    if (this.wind) { const k = n > 3 ? 0.22 : 1; t.v[0] += this.wind[0] * k * dt; t.v[2] += this.wind[1] * k * dt; }
    if (n > 1 && (t.jumpT = (t.jumpT || 0) - dt) <= 0) for (const j of this.world.jumps) if (hypot(t.p[0] - j.p[0], t.p[2] - j.p[2]) < j.r && abs(t.p[1] - j.p[1]) < 1.8) { // launch pad: a ballistic arc to the target
      const dy = j.to[1] + 0.7 - t.p[1], h = max(0, dy) + 4.5 + hypot(j.to[0] - t.p[0], j.to[2] - t.p[2]) * 0.07, vy = sqrt(2 * this.g * h), T2 = vy / this.g + sqrt(2 * (h - dy) / this.g); t.v = [(j.to[0] - t.p[0]) / T2, vy, (j.to[2] - t.p[2]) / T2]; t.w = [0, 0, 0]; t.p[1] += 0.25; t.jumpT = 1; t.soft = 1; t.shock = 0; this.ev('jump', { id: t.id, p: j.p.slice() }); break; }
    // stuck on its back: righting jets
    if (R[4] < 0.35 && hypot(t.v[0], t.v[1], t.v[2]) < 3.5) { t.flip += dt; if (t.flip > 0.85 && !frozen) { t.flip = -0.7; const ax = cross([R[1], R[4], R[7]], [0, 1, 0]); let a = hypot(...ax) > 0.12 ? norm(ax) : [R[2], R[5], R[8]]; t.v[1] += sqrt(2 * this.g * 2.3); const s = 3.3 * sqrt(this.g / 16); t.w = [a[0] * s, a[1] * s, a[2] * s]; this.ev('jets', { id: t.id }); } } else if (n < 5 && t.air < 0.4 && R[4] >= 0.35 && hypot(t.v[0], t.v[1], t.v[2]) < 1.2 && !frozen) { // hung up on a lip: hop toward the side that has floor
      t.hung = (t.hung || 0) + dt; if (t.hung > 0.9) { t.hung = -0.6; let x = 0, z = 0; for (let i = 0; i < 8; i++) { const a = i * PI / 4, h = this.world.ray([t.p[0] + sin(a) * 2.6, t.p[1] + 1.4, t.p[2] + cos(a) * 2.6], [0, -1, 0], 3.6, true); if (h) { x += sin(a); z += cos(a); } } const l = hypot(x, z) || 1; t.v[0] += x / l * 4.6; t.v[2] += z / l * 4.6; t.v[1] += sqrt(2 * this.g * 1.5); this.ev('jets', { id: t.id }); }
    } else { t.hung = min(0, (t.hung || 0) + dt); if (t.flip > 0) t.flip = 0; else if (t.flip < 0) t.flip = min(0, t.flip + dt); }
    // rack and trigger
    if (t.cool > 0) t.cool -= dt;
    if (I.fire && !frozen && !this.over && t.cool <= 0) { if (t.ammo > 0) { if (this.authority) this.fire(t); else if (t.local) { t.cool = T.cooldown; t.ammo--; this.ev('muzzle', { id: t.id, tube: t.tube }); if (!t.ammo) this.ev('empty', { id: t.id }); t.tube = (t.tube + 1) & 3; } } else if (!t.dry) { t.dry = 1; this.ev('dry', { id: t.id }); } } if (!I.fire) t.dry = 0;
  }
  muzzle(t, tube) { const c = cos(t.ty), s = sin(t.ty), sx = (tube & 1 ? -1 : 1) * 1.06, y = tube & 2 ? 0.42 : 0.16, z = 1.0, x = sx * c + z * s, zz = -sx * s + z * c, o = mv(t.R, TANK.turret[0] + x, TANK.turret[1] + y, TANK.turret[2] + zz); return [t.p[0] + o[0], t.p[1] + o[1], t.p[2] + o[2]]; }
  fire(t) {
    t.cool = T.cooldown; t.ammo--; t.shots++; if (!t.ammo) this.ev('empty', { id: t.id }); t.shield = 0; const a = t.aim(), tp = t.turretPos(), hit = this.sight(tp, a, 170, t), far = hit ? max(8, hit.t) : 170, to = [tp[0] + a[0] * far, tp[1] + a[1] * far, tp[2] + a[2] * far]; let m = this.muzzle(t, t.tube);
    const from = [t.p[0], m[1], t.p[2]], d0 = norm([m[0] - from[0], 0, m[2] - from[2]]), bl = this.world.ray(from, d0, dist(from, m), true); if (bl) m = [from[0] + d0[0] * max(0, bl.t - 0.3), m[1], from[2] + d0[2] * max(0, bl.t - 0.3)];
    const d = norm([to[0] - m[0], to[1] - m[1], to[2] - m[2]]), ms = { id: this.mid++, by: t.id, p: m.slice(), d, v: T.missileSpeed, life: T.missileLife, tube: t.tube }; this.missiles.push(ms); t.tube = (t.tube + 1) & 3;
    t.impulse(-a[0] * 7, -a[1] * 7, -a[2] * 7, m[0] - t.p[0], (m[1] - t.p[1]) * 0.5, m[2] - t.p[2]);
    this.ev('fire', { id: t.id, m: ms.id, p: m.slice(), d: d.slice(), tube: ms.tube });
  }
  sight(o, d, far, skip) { let h = this.world.ray(o, d, far, true); let best = h ? h.t : far, tank = null; for (const t of this.tanks) { if (t === skip || !t.alive) continue; const k = this.rayTank(t, o, d, best, 0.1); if (k >= 0) { best = k; tank = t; } } return tank || h ? { t: best, tank, n: h && !tank ? h.n : null } : null; }
  rayTank(t, o, d, tmax, pad) { const dx = t.p[0] - o[0], dy = t.p[1] - o[1], dz = t.p[2] - o[2], q = dx * d[0] + dy * d[1] + dz * d[2]; if (q < -3 || q > tmax + 3 || dx * dx + dy * dy + dz * dz - q * q > 9.5) return -1; let b = -1; for (const bx of TANK.boxes) { const c = mv(t.R, bx.o[0], bx.o[1], bx.o[2]), k = rayBox([t.p[0] + c[0], t.p[1] + c[1], t.p[2] + c[2]], t.R, bx.h, o, d, tmax, pad); if (k >= 0 && (b < 0 || k < b)) b = k; } return b; }
  fly(dt) {
    for (let i = this.missiles.length - 1; i >= 0; i--) {
      const m = this.missiles[i], L = m.v * dt; let best = L, tank = null, n = null; const h = this.world.ray(m.p, m.d, L); if (h) { best = h.t; n = h.n; }
      if (h && h.b.panel >= 0) { if (this.authority) this.smash(h.b, m.p, m.d, 20); m.p = m.p.map((v, k) => v + m.d[k] * L); continue; } // glass does not stop a missile
      for (const t of this.tanks) { if (!t.alive || t.id === m.by && m.life > T.missileLife - 0.25) continue; const k = this.rayTank(t, m.p, m.d, best, 0.22); if (k >= 0) { best = k; tank = t; } }
      for (let k = 0; k < 3; k++) m.p[k] += m.d[k] * best; m.life -= dt;
      if (tank || h || m.life <= 0) { this.missiles.splice(i, 1); if (this.authority) this.boom(m, tank, n); else this.ev('stop', { m: m.id }); }
      else if (abs(m.p[0]) > 300 || abs(m.p[2]) > 300 || m.p[1] < -90 || m.p[1] > 160) this.missiles.splice(i, 1);
    }
  }
  // The ramp that matters to a tank at p shoved along (sx, sz): the one it stands on, or one it is about to be pushed up.
  // k: how much it counts, 0 to 1. al: 1 straight up the slope, 0 across it, -1 down it.
  rampAt(p, sx, sz) {
    const w = this.world, D = [0, -1, 0], g = w.ray([p[0], p[1] + 1.2, p[2]], D, 4, true), look = n => { const h = hypot(n[0], n[2]); return n[1] > 0.55 && h / n[1] > T.rampSlope ? { ux: -n[0] / h, uz: -n[2] / h, slope: h / n[1] } : null; };
    let r = g && look(g.n); if (r) return { ...r, k: 1, al: r.ux * sx + r.uz * sz, on: 1 };
    const base = g ? p[1] + 1.2 - g.t : p[1] - 0.95; let best = null;
    for (let a = 0; a < 16; a++) { const dx = sin(a * PI / 8), dz = cos(a * PI / 8), c = dx * sx + dz * sz; if (c < 0.3) continue; let py = base;
      for (const d of [1.7, 2.5, 3.3, 4.1, 4.9, 5.7, 6.5]) { const h = w.ray([p[0] + dx * d, base + 2.2, p[2] + dz * d], D, 5, true); if (!h || h.t < 0.01) break; r = look(h.n); if (r) { if (dx * r.ux + dz * r.uz > 0.3) { const k = clamp((T.rampReach - d) / 2.4, 0, 1) * clamp((c - 0.3) / 0.3, 0, 1); if (k > 0.2 && (!best || k > best.k)) best = { ...r, k, al: max(0.2, r.ux * sx + r.uz * sz), on: 0 }; } break; } const y = base + 2.2 - h.t; if (abs(y - py) > 0.5) break; py = y; } }
    return best;
  }
  // speed that carries a tank `flight` half-widths of this map when thrown at a good angle
  throwV() { return this._tv || (this._tv = sqrt(min(190, T.flight * this.A.bounds) * this.g / sin(2 * 0.72))); }
  throwTank(t, sx, sz, r, pow, by) { // returns the change in velocity
    const up = max(0, r.al), dn = max(0, -r.al), P = pow * lerp(0.6, 1, r.k) * lerp(lerp(0.88, 1, up), 0.75, dn), el = lerp(lerp(0.62, 0.72, up), 0.46, dn), V = this.throwV() * P, L = [sx * cos(el) * V, sin(el) * V, sz * cos(el) * V];
    t.p[1] += 0.2; t.launch = 0.4; t.fly = { p: t.p.slice(), by }; const ax = [sz, 0, -sx], tw = (this.rnd() - 0.35) * 4.5 * P, ro = (this.rnd() - 0.5) * 3.4 * P; for (let k = 0; k < 3; k++) t.w[k] += -ax[k] * tw + [sx, 0, sz][k] * ro;
    this.ev('launch', { id: t.id, by, p: t.p.slice(), k: P, o: P > 0.7 ? 1 : 0 }); return [0, 1, 2].map(k => L[k] - t.v[k] * 0.7);
  }
  braced(t, sx, sz) { // is something solid right behind the tank?
    const R = t.R, reach = abs(R[0] * sx + R[6] * sz) * 1.52 + abs(R[2] * sx + R[8] * sz) * 2.12 + 0.75, h = this.world.ray([t.p[0], t.p[1] + 0.12, t.p[2]], [sx, 0, sz], reach, true); return !!h && abs(h.n[1]) < 0.35 && h.n[0] * sx + h.n[2] * sz < -0.72;
  }
  boom(m, tank, n) {
    const P = m.p, by = this.tanks[m.by], hits = [];
    for (const t of this.tanks) {
      if (!t.alive) continue; let dv = null, spin = 0, r = [0, 0, 0]; const air = t.wheels === 0 && t.air > 0.18;
      if (t === tank) { const flat = hypot(m.d[0], m.d[2]) || 1, sh = T.shove; dv = [m.d[0] * sh, m.d[1] * sh * 0.75 + T.lift * (1 - 0.5 * abs(m.d[1])), m.d[2] * sh]; if (m.d[1] < -0.35 && t.wheels) { dv[1] = max(dv[1], 1.5); dv[0] *= 1 / max(flat, 0.6); dv[2] *= 1 / max(flat, 0.6); } spin = T.spin; r = [P[0] - t.p[0], P[1] - t.p[1], P[2] - t.p[2]]; }
      else { const d = dist(t.p, P); if (d < T.splashR + 1.2) { const k = clamp(1 - (d - 1.2) / T.splashR, 0, 1), s = T.splash * k * (t.id === m.by ? 0.85 : 1); if (s < 0.6) continue; const u = norm([t.p[0] - P[0], t.p[1] - P[1] + 1.1, t.p[2] - P[2]]); dv = [u[0] * s, u[1] * s, u[2] * s]; spin = T.spin * 0.6; r = [-u[0] * 1.4, -u[1] * 0.8, -u[2] * 1.4]; } }
      if (!dv) continue; if (t.shield > 0) { hits.push({ id: t.id, dv: [0, 0, 0], w: [0, 0, 0], block: 1 }); continue; }
      const hz = hypot(dv[0], dv[2]); if (t.wheels > 2 && hz > 2.5 && this.braced(t, dv[0] / hz, dv[2] / hz)) { t.shock = max(t.shock, 0.25); for (let k = 0; k < 3; k += 2) t.v[k] += dv[k] * 0.12; hits.push({ id: t.id, dv: dv.map(v => v * 0.12), w: [0, 0, 0], block: 2 }); continue; } // backed onto a wall: nowhere to go
       t.fly = null;
      if (t.wheels > 0 && hz > 2.5) { // on a ramp, or pushed at one, the shove turns into a launch
        const sx = dv[0] / hz, sz = dv[2] / hz, r2 = this.rampAt(t.p, sx, sz); if (r2) dv = this.throwTank(t, sx, sz, r2, min(1, 0.5 + hypot(dv[0], dv[1], dv[2]) / 24), m.by);
      }
      const w0 = t.w.slice(); t.v[0] += dv[0]; t.v[1] += dv[1]; t.v[2] += dv[2]; const s = spin / t.im * 0.32; t.twist((r[1] * dv[2] - r[2] * dv[1]) * s, (r[2] * dv[0] - r[0] * dv[2]) * s, (r[0] * dv[1] - r[1] * dv[0]) * s);
      t.soft = 0; t.shock = T.shockTime * (t === tank ? 1 : 0.6); const friend = t.id !== m.by && !this.foes(by, t);
      if (t.id !== m.by && !friend) { t.byN = t.by === m.by && t.byT > 0 ? t.byN + 1 : 1; t.by = m.by; t.byT = T.credit; if (t === tank) { by.hits++; if (air) { t.airHit = m.by + 1; by.moons++; by.pts += 50; this.ev('moon', { id: t.id, by: m.by, h: this.height(t.p) }); } } }
      hits.push({ id: t.id, dv, w: [t.w[0] - w0[0], t.w[1] - w0[1], t.w[2] - w0[2]], direct: t === tank ? 1 : 0 });
    }
    for (const b of this.world.panels) if (b.up && dist(b.c, P) < 4.6) this.smash(b, P, m.d, 12);
    this.ev('boom', { m: m.id, by: m.by, p: P.slice(), n, d: m.d.slice(), tank: tank ? tank.id : -1, hits });
  }
  height(p) { const h = this.world.ray([p[0], p[1] - 0.6, p[2]], [0, -1, 0], 120, true); return h ? h.t : 99; }
  smash(b, p, d, v) { if (!b.up) return; b.up = false; b.back = T.panelBack; this.ev('glass', { i: b.panel, p: p.slice(), d: d.slice(), v }); }
  hitPanel(t, b, c) { const n = c.n, v = -(t.v[0] * n[0] + t.v[1] * n[1] + t.v[2] * n[2]); if (v > T.panelBreak) { if (this.authority) { this.smash(b, c.p, norm(t.v), v); for (let k = 0; k < 3; k++) t.v[k] *= 0.93; } return true; } return !b.up; }
  rammed(a, b, c) { const v = abs((a.v[0] - b.v[0]) * c.n[0] + (a.v[1] - b.v[1]) * c.n[1] + (a.v[2] - b.v[2]) * c.n[2]); if (v > 6 && this.authority) { if (this.foes(a, b)) { const sa = dot(a.v, c.n) < 0 ? abs(dot(a.v, c.n)) : 0, sb = dot(b.v, c.n) > 0 ? abs(dot(b.v, c.n)) : 0, [h, o] = sa > sb ? [a, b] : [b, a]; if (o.by !== h.id || o.byT <= 0) o.byN = 1; o.by = h.id; o.byT = T.credit * 0.7; } if ((this.ramT || 0) < this.t) { this.ramT = this.t + 0.2; this.ev('ram', { p: c.p.slice(), v, a: a.id, b: b.id }); } } }
  impacts(dt) {
    for (let i = 0; i < cn; i++) { const c = cpool[i], v = -c.vn0; if (v < 2.5) continue; if (c.a.alive && c.a.id !== undefined) { if (!c.b && c.n[1] > 0.5) this.hurt(c.a, min(v, -c.a.vy0), c.ra); if (!c.b && (c.a.clankT || 0) < this.t) { c.a.clankT = this.t + 0.16; this.ev('clank', { id: c.a.id, v, p: c.p.slice(), n: c.n.slice() }); } } }
  }
  hurt(t, v, r) { // falling is the only thing that costs hull: v is the speed straight down. Walls, crates and other tanks never do
    if (!t.alive || t.shield > 0 || v < T.hurtV || t.soft) return; if (this.t - t.dmgT > 0.35) t.dmgV = T.hurtV; if (v <= t.dmgV) return; const d = 100 * (v - t.dmgV) / (T.killV - T.hurtV); t.dmgV = v; t.dmgT = this.t; if (!this.authority) return; t.hp -= d; this.ev('hurt', { id: t.id, d, v, p: [t.p[0] + r[0], t.p[1] + r[1], t.p[2] + r[2]] }); if (t.hp <= 0) this.kill(t, 'smash');
  }
  after(t, dt) {
    if (t.wheels === 0) { t.air += dt; t.peak = max(t.peak, t.p[1]); } else { t.air = 0; t.peak = t.p[1]; if (t.wheels > 3 && t.airHit) t.airHit = 0; }
    if (t.p[1] < this.killY || hypot(t.p[0], t.p[2]) > 340 || this.A.out && max(abs(t.p[0]), abs(t.p[2])) > this.A.out) { if (this.authority) this.kill(t, 'void'); return; }
    // the only way to get missiles back: drive over a pad. It fills the rack the moment a tank rolls on, gives no protection, and works again once the tank has left it
    { const was = t.pad; t.pad = 0; for (const p of this.world.pads) if (abs(t.p[1] - p.p[1]) < 2.2 && hypot(t.p[0] - p.p[0], t.p[2] - p.p[2]) < p.r) t.pad = 1; if (t.pad && !was && (t.ammo < T.rack || t.hp < 100 || t.boost < 0.6)) { t.ammo = T.rack; t.boost = 1; if (this.authority) t.hp = 100; this.ev('refill', { id: t.id, p: t.p.slice() }); } }
    if (!isFinite(t.p[0] + t.p[1] + t.p[2] + t.q[0])) this.place(t);
  }
  kill(t, how) {
    if (!t.alive) return; t.alive = false; t.hp = 0; t.wait = T.respawn; t.deaths++; t.streak = 0; let by = t.byT > 0 && t.by >= 0 ? this.tanks[t.by] : null; if (by && !this.foes(by, t)) by = null; const n = t.byN; let double = 0;
    if (by && !this.over) { by.kills++; by.pts += 100; by.streak++; double = this.t - (by.lastK ?? -9) < 1.6 ? 1 : 0; by.lastK = this.t; this.add(this.side(by), 1); }
    this.ev('kill', { id: t.id, by: by ? by.id : -1, how, n, moon: t.airHit ? 1 : 0, streak: by ? by.streak : 0, double, hit: t.dmgV, fd: t.fly ? hypot(t.p[0] - t.fly.p[0], t.p[2] - t.fly.p[2]) : 0, p: t.p.slice(), v: t.v.slice(), q: t.q.slice(), fall: t.peak - t.p[1] });
  }
  add(side, n) { this.score[side] = (this.score[side] || 0) + n; const s = this.board(); if (s[0].score > (s[1]?.score || 0) && this.lead !== s[0].side) { if (this.lead >= 0 || s[0].score > 1) this.ev('lead', { side: s[0].side }); this.lead = s[0].side; } if (this.score[side] >= this.o.limit || this.sudden) this.finish(s[0].side); }
  board() { const L = []; if (this.o.ffa) for (const t of this.tanks) L.push({ side: t.id, score: this.score[t.id] || 0 }); else for (let i = 0; i < this.o.teams; i++) L.push({ side: i, score: this.score[i] || 0 }); return L.sort((a, b) => b.score - a.score); }
  finish(side) { if (this.over) return; this.over = true; this.winner = side; this.ev('over', { side }); }
}
return { T, TANK, World, Body, Game, Tank, ARENAS, shoveCost, TEAMS, FFA, BOTS, buildNav, boxBox, bodyWorld, solve, rayBox, rng, clamp, lerp, wrap, qmul, qyaw, qaxis, qR, qnorm, Rq, mv, mtv, dot, cross, norm, dist, resetContacts() { cn = 0; }, contacts: () => cn, contact: i => cpool[i] };
})();
if (typeof module !== 'undefined') module.exports = Core;

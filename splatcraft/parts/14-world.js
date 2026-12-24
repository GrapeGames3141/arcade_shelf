/* =========================================================================
   Core part 5: the living world. Columns of land that are loaded right now,
   reading and changing the field, collision, rays, light and water.
   ========================================================================= */
const GW = 128, GRID = new Array(GW * GW).fill(null);
const WORLD = { seed: 1337, gen: null, cols: new Map(), edits: new Map(), gone: new Map(), ver: 0, dirty: new Set(), late: new Set(), lightDirty: new Set(), waterDirty: new Set(), lamps: new Map(), flow: new Map(), hooks: {} };
const colKey = (cx, cz) => (cx + 32768) * 65536 + (cz + 32768);
function colAt(cx, cz) { const c = GRID[(cz & 127) << 7 | (cx & 127)]; return c !== null && c.cx === cx && c.cz === cz ? c : null; }
const colOf = (x, z) => colAt(Math.floor(x / CW), Math.floor(z / CW));
const VT = new Float64Array(256); for (let s = 0; s < 256; s++) VT[s] = Math.min(1, Math.max(0, (s - 96) / 64)) * CELL * CELL * CELL;

/* ---- reading the field ---- */
function getS(ix, iy, iz) { if (iy < 0) return 255; if (iy >= NYP) return 0; const c = colAt(ix >> 4, iz >> 4); return c === null ? 255 : c.S[(iy * 16 + (iz & 15)) * 16 + (ix & 15)]; }
function getM(ix, iy, iz) { if (iy < 0) return MT.BEDROCK; if (iy >= NYP) return 0; const c = colAt(ix >> 4, iz >> 4); return c === null ? 0 : c.M[(iy * 16 + (iz & 15)) * 16 + (ix & 15)]; }
function sampleS(x, y, z) {                              // smooth, in metres; 128 is the surface, more is solid
  const fx = x * 2, fy = (y - YMIN) * 2, fz = z * 2; if (fy >= NYP - 1) return 0; if (fy < 0) return 255;
  const x0 = Math.floor(fx), y0 = fy | 0, z0 = Math.floor(fz), a = fx - x0, b = fy - y0, c = fz - z0, lx = x0 & 15, lz = z0 & 15;
  let p, q, r, s, t, u, v, w;
  if (lx < 15 && lz < 15) {
    const o = colAt(x0 >> 4, z0 >> 4); if (o === null) return 255; const S = o.S, i = (y0 * 16 + lz) * 16 + lx;
    p = S[i]; q = S[i + 1]; r = S[i + 16]; s = S[i + 17]; t = S[i + 256]; u = S[i + 257]; v = S[i + 272]; w = S[i + 273];
  } else { p = getS(x0, y0, z0); q = getS(x0 + 1, y0, z0); r = getS(x0, y0, z0 + 1); s = getS(x0 + 1, y0, z0 + 1); t = getS(x0, y0 + 1, z0); u = getS(x0 + 1, y0 + 1, z0); v = getS(x0, y0 + 1, z0 + 1); w = getS(x0 + 1, y0 + 1, z0 + 1); }
  const e = p + (q - p) * a, f = r + (s - r) * a, g = t + (u - t) * a, h = v + (w - v) * a, k = e + (f - e) * c, l = g + (h - g) * c; return k + (l - k) * b;
}
const solid = (x, y, z) => sampleS(x, y, z) > 128;
const GR = [0, 0, 0];
function gradS(x, y, z, h) { h = h || .3; GR[0] = sampleS(x - h, y, z) - sampleS(x + h, y, z); GR[1] = sampleS(x, y - h, z) - sampleS(x, y + h, z); GR[2] = sampleS(x, y, z - h) - sampleS(x, y, z + h); const l = Math.sqrt(GR[0] * GR[0] + GR[1] * GR[1] + GR[2] * GR[2]); if (l > 1e-4) { GR[0] /= l; GR[1] /= l; GR[2] /= l; } else { GR[0] = GR[2] = 0; GR[1] = 1; } return l / (h * 256); }   // outward normal; returns steepness (1 = a true distance)
function matNear(x, y, z) {                              // material of the strongest grid point around a surface point
  const x0 = Math.floor(x * 2), y0 = Math.floor((y - YMIN) * 2), z0 = Math.floor(z * 2); let b = -1, m = 0;
  for (let k = 0; k < 8; k++) { const ix = x0 + (k & 1), iy = y0 + ((k >> 1) & 1), iz = z0 + (k >> 2), s = getS(ix, iy, iz); if (s > b) { b = s; m = getM(ix, iy, iz); } } return m;
}
/* a ray against the land; the field knows how far the surface is, so long rays take few steps */
function castLand(o, d, maxD) {
  let t = 0, s = sampleS(o[0], o[1], o[2]); if (s > 128) return null; let pt = 0;
  for (let k = 0; k < 400 && t < maxD; k++) {
    pt = t; t += clamp((128 - s) / 128 * .62, .06, .6); if (t > maxD) t = maxD;
    s = sampleS(o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t);
    if (s > 128) { let a = pt, b = t; for (let q = 0; q < 9; q++) { const m = (a + b) / 2; if (solid(o[0] + d[0] * m, o[1] + d[1] * m, o[2] + d[2] * m)) b = m; else a = m; } const p = [o[0] + d[0] * b, o[1] + d[1] * b, o[2] + d[2] * b]; gradS(p[0], p[1], p[2]); return { t: b, p, n: [GR[0], GR[1], GR[2]] }; }
    if (t >= maxD) break;
  }
  return null;
}
function floorBelow(x, y, z, maxD) { if (solid(x, y, z)) { for (let k = 0; k < 40; k++) { y += .1; if (!solid(x, y, z)) return y; } return null; } const h = castLand([x, y, z], [0, -1, 0], maxD || 40); return h ? h.p[1] : null; }

/* ---- water: 1 m cells ---- */
function getW(x, y, z) { if (y < YMIN || y >= YMIN + YH) return 0; const c = colAt(x >> 3, z >> 3); return c === null ? 0 : c.W[((y - YMIN) * 8 + (z & 7)) * 8 + (x & 7)]; }
function fluidAt(x, y, z) {                              // [height of the surface, true if lava] when the point is in a fluid
  const ix = Math.floor(x), iz = Math.floor(z), iy = Math.floor(y); let w = getW(ix, iy, iz);
  if (!w) { for (let k = 0; k < 4 && !w; k++) w = getW(ix + (k === 0 ? 1 : k === 1 ? -1 : 0), iy, iz + (k === 2 ? 1 : k === 3 ? -1 : 0)); if (!w) return null; }
  let t = iy; while (getW(ix, t + 1, iz)) t++; const v = getW(ix, t, iz) || w, top = t + ((v & 15) >= 8 ? 1 : (v & 15) / 8.5); return y < top ? [top, v >= 16] : null;
}

/* ---- light: 1 m cells, four kinds: 0 fire, 1 cool glow, 2 lava, 3 sky ----
   O holds what is open: bit 1 the cell itself, bits 2, 4, 8 the way to the next cell in -x, -y, -z, bit 16 some air in it.
   A cell with a solid middle but some air (a narrow pit, a crack) takes light in and hands it on to others like it, never back to an open cell:
   so holes are not black, and nothing leaks through a wall into a room. */
const LN_ = 8 * 8 * YH;
function openBits(c, x0, y0, z0, x1, y1, z1) {
  const S = c.S, K = c.K, O = c.O; let less = false, more = false;
  for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
    const i = ((y * 2 + 1) * 16 + z * 2 + 1) * 16 + x * 2 + 1; let b = 0;
    if (S[i] < 116 && !(K && K[i])) { b = 1; if (S[i - 1] < 116 && !(K && K[i - 1])) b |= 2; if (S[i - 256] < 116 && !(K && K[i - 256])) b |= 4; if (S[i - 16] < 116 && !(K && K[i - 16])) b |= 24; else b |= 16; }
    else { let n = 0, k = 0; for (let a = 0; a < 8; a++) { const q = i - (a & 1) - (a & 2 ? 16 : 0) - (a & 4 ? 256 : 0); if (K && K[q]) { k = 1; break; } if (S[q] < 116) n++; } if (n && !k) b = 16; }
    const q = (y * 8 + z) * 8 + x, o = O[q]; if (o !== b) { if (o & ~b) less = true; if (b & ~o) more = true; O[q] = b; }
  }
  return (less ? 1 : 0) | (more ? 2 : 0);
}
const LQ = new Int32Array(1 << 19), LDEC = [18, 21, 15, 17], LDEC2 = [25, 29, 21, 24];
const DIR = []; for (const [x, y, z] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) DIR.push([x, y, z]);
const DG = []; for (let a = 0; a < 6; a++) for (let b = a + 1; b < 6; b++) if ((a >> 1) !== (b >> 1)) DG.push([a, b]);
function linkOpen(x, y, z, d) {                          // can light step from this cell in direction d
  const D = DIR[d], nx = x + D[0], ny = y + D[1], nz = z + D[2]; if (ny < 0 || ny >= YH) return false;
  const c = colAt(nx >> 3, nz >> 3); if (c === null) return false; const o = c.O[(ny * 8 + (nz & 7)) * 8 + (nx & 7)]; if (!(o & 1)) return false;
  if (d === 0) return (o & 2) !== 0; if (d === 2) return (o & 4) !== 0; if (d === 4) return (o & 8) !== 0;
  const e = colAt(x >> 3, z >> 3); if (e === null) return false; const p = e.O[(y * 8 + (z & 7)) * 8 + (x & 7)]; return (p & (d === 1 ? 2 : d === 3 ? 4 : 8)) !== 0;
}
const airH = (x, y, z) => { if (y < 0 || y >= YH * 2) return false; const c = colAt(x >> 4, z >> 4); if (c === null) return false; const i = (y * 16 + (z & 15)) * 16 + (x & 15); return c.S[i] < 116 && !(c.K && c.K[i]); };
function linkGap(x, y, z, d) {                           // the cell in direction d is only partly open: is there a gap to it
  const D = DIR[d], nx = x + D[0], ny = y + D[1], nz = z + D[2]; if (ny < 0 || ny >= YH) return false; const c = colAt(nx >> 3, nz >> 3); if (c === null || (c.O[(ny * 8 + (nz & 7)) * 8 + (nx & 7)] & 17) !== 16) return false;
  const a = d >> 1, X = x * 2, Y = y * 2, Z = z * 2, s = d & 1 ? 0 : 1, t = d & 1 ? -1 : 2; for (let k = 0; k < 4; k++) { const u = k & 1, v = k >> 1; if (a === 0 ? airH(X + s, Y + u, Z + v) && airH(X + t, Y + u, Z + v) : a === 1 ? airH(X + u, Y + s, Z + v) && airH(X + u, Y + t, Z + v) : airH(X + u, Y + v, Z + s) && airH(X + u, Y + v, Z + t)) return true; } return false;
}
let lqH = 0, lqT = 0, lqBX = 0, lqBZ = 0;
function lqStart(x, z) { lqH = lqT = 0; lqBX = x - 512; lqBZ = z - 512; }
function lqPush(x, y, z) { LQ[lqT] = (x - lqBX) << 17 | (z - lqBZ) << 7 | y; lqT = (lqT + 1) & 0x7FFFF; }
function spread(ch) {                                    // let one kind of light run out from every queued cell
  const d1 = LDEC[ch], d2 = LDEC2[ch]; let guard = 3000000;
  while (lqH !== lqT && guard-- > 0) {
    const q = LQ[lqH]; lqH = (lqH + 1) & 0x7FFFF; const x = (q >>> 17) + lqBX, z = ((q >>> 7) & 1023) + lqBZ, y = q & 127, c = colAt(x >> 3, z >> 3); if (c === null) continue;
    const v = c.L[((y * 8 + (z & 7)) * 8 + (x & 7)) * 4 + ch], open = c.O[(y * 8 + (z & 7)) * 8 + (x & 7)] & 1; if (v <= d1) continue; let mask = 0;
    for (let d = 0; d < 6; d++) {
      if (open && linkOpen(x, y, z, d)) mask |= 1 << d; else if (!linkGap(x, y, z, d)) continue; const D = DIR[d], nx = x + D[0], ny = y + D[1], nz = z + D[2], e = colAt(nx >> 3, nz >> 3), i = ((ny * 8 + (nz & 7)) * 8 + (nx & 7)) * 4 + ch;
      const nv = v - d1; if (e.L[i] < nv) { e.L[i] = nv; e.ld |= 1 << (ny >> 3); WORLD.lightDirty.add(e); lqPush(nx, ny, nz); }
    }
    if (v <= d2 || !open) continue;
    for (let k = 0; k < 12; k++) {
      const a = DG[k][0], b = DG[k][1], A = DIR[a], B = DIR[b], nx = x + A[0] + B[0], ny = y + A[1] + B[1], nz = z + A[2] + B[2]; if (ny < 0 || ny >= YH) continue;
      const e = colAt(nx >> 3, nz >> 3); if (e === null) continue; const i = ((ny * 8 + (nz & 7)) * 8 + (nx & 7)) * 4 + ch, nv = v - d2; if (e.L[i] >= nv) continue;
      if (!((mask & (1 << a)) && linkOpen(x + A[0], y + A[1], z + A[2], b)) && !((mask & (1 << b)) && linkOpen(x + B[0], y + B[1], z + B[2], a))) continue;
      e.L[i] = nv; e.ld |= 1 << (ny >> 3); WORLD.lightDirty.add(e); lqPush(nx, ny, nz);
    }
  }
  lqH = lqT = 0;
}
function skyDown(c, x, z) {                              // open sky straight down one line of cells; returns the lowest lit cell
  const O = c.O, L = c.L, lid = c.cx >= -1 && c.cx <= 0 && c.cz >= -1 && c.cz <= 0 && hyp2(c.cx * 8 + x + .5, c.cz * 8 + z + .5) < SHAFT_R + 2.4 ? Math.floor(WORLD.gen.ringH - YMIN) - 1 : -1; let y = YH - 1; for (; y > lid; y--) { const q = (y * 8 + z) * 8 + x; if (!(O[q] & 1)) break; const i = q * 4 + 3; if (L[i] !== 255) { L[i] = 255; c.ld |= 1 << (y >> 3); } if (!(O[q] & 4)) { y--; break; } } return y + 1;
}
/* lamps: anything that shines. key -> {x,y,z (cell), ch, v} */
const lampKey = (x, y, z, ch) => ((x + 8192) * 16384 + (z + 8192)) * 512 + (y * 4 + ch);
function lampOn(wx, wy, wz, ch, v, tag) { const x = Math.floor(wx), y = clamp(Math.floor(wy - YMIN), 0, YH - 1), z = Math.floor(wz), k = lampKey(x, y, z, ch), o = WORLD.lamps.get(k); const l = { x, y, z, ch, v, n: o ? o.n + 1 : 1, tag }; if (o && o.v > v) l.v = o.v; WORLD.lamps.set(k, l); const c = colAt(x >> 3, z >> 3); if (c && c.lit) { lqStart(x, z); seedLamp(c, l); spread(ch); WORLD.lightDirty.add(c); } return k; }
function seedLamp(c, l) { const i = ((l.y * 8 + (l.z & 7)) * 8 + (l.x & 7)) * 4 + l.ch; if (c.L[i] < l.v) { c.L[i] = l.v; c.ld |= 1 << (l.y >> 3); } lqPush(l.x, l.y, l.z); }
function lampOff(k) { const l = WORLD.lamps.get(k); if (!l) return; if (l.n > 1) { l.n--; return; } WORLD.lamps.delete(k); relight(l.x, l.y, l.z, l.x, l.y, l.z, 1 << l.ch); }
function lightColumn(c) {                                // first light for a new column; its neighbours must be there
  const X = c.cx * 8, Z = c.cz * 8; c.lit = true; const low = new Int32Array(64); for (let z = 0; z < 8; z++) for (let x = 0; x < 8; x++) low[z * 8 + x] = skyDown(c, x, z);
  /* the sky runs sideways only where a neighbour line ends higher up */
  lqStart(X, Z);
  for (let z = 0; z < 8; z++) for (let x = 0; x < 8; x++) { const lo = low[z * 8 + x]; let hi = lo; for (let k = 0; k < 4; k++) { const nx = x + (k === 0 ? 1 : k === 1 ? -1 : 0), nz = z + (k === 2 ? 1 : k === 3 ? -1 : 0); let nl; if (nx >= 0 && nz >= 0 && nx < 8 && nz < 8) nl = low[nz * 8 + nx]; else { const e = colAt((X + nx) >> 3, (Z + nz) >> 3); if (!e || !e.lit) continue; nl = YH; for (let y = YH - 1; y >= 0; y--) { if (e.L[((y * 8 + (nz & 7)) * 8 + (nx & 7)) * 4 + 3] !== 255) break; nl = y; } } if (nl > hi) hi = nl; } for (let y = lo; y <= Math.min(YH - 1, hi); y++) lqPush(X + x, y, Z + z); if (hi === lo && lo > 1 && lo < YH && (c.O[((lo - 1) * 8 + z) * 8 + x] & 17) === 16 && (c.O[((lo - 2) * 8 + z) * 8 + x] & 17) === 16) lqPush(X + x, lo, Z + z); }
  pullEdges(c, 3); spread(3);
  for (let ch = 0; ch < 3; ch++) { for (const l of WORLD.lamps.values()) if (l.ch === ch && l.x >> 3 === c.cx && l.z >> 3 === c.cz) seedLamp(c, l); if (ch === 2) for (let y = 0; y < 8; y++) for (let q = 0; q < 64; q++) if (c.W[y * 64 + q] >= 16 && !(c.W[(y + 1) * 64 + q])) { const i = (y * 64 + q) * 4 + 2; c.L[i] = 235; lqPush(X + (q & 7), y, Z + (q >> 3)); } pullEdges(c, ch); spread(ch); }
  c.ld = 0xFFFF; WORLD.lightDirty.add(c);
}
function pullEdges(c, ch) {                              // light waiting at the edge of the columns next door comes in
  const X = c.cx * 8, Z = c.cz * 8; for (let k = 0; k < 4; k++) { const e = colAt(c.cx + (k === 0 ? 1 : k === 1 ? -1 : 0), c.cz + (k === 2 ? 1 : k === 3 ? -1 : 0)); if (!e || !e.lit) continue; const L = e.L; for (let y = 0; y < YH; y++) for (let q = 0; q < 8; q++) { const x = k === 0 ? 0 : k === 1 ? 7 : q, z = k === 2 ? 0 : k === 3 ? 7 : q, v = L[((y * 8 + z) * 8 + x) * 4 + ch]; if (v > LDEC[ch] && v < 255) lqPush(e.cx * 8 + x, y, e.cz * 8 + z); else if (v === 255 && !(c.L[((y * 8 + (k < 2 ? z : (k === 2 ? 7 : 0))) * 8 + (k < 2 ? (k === 0 ? 7 : 0) : x)) * 4 + ch] === 255)) lqPush(e.cx * 8 + x, y, e.cz * 8 + z); } }
}
/* something closed or a lamp went out: clear a box and let light flow back in */
function relight(x0, y0, z0, x1, y1, z1, chans) {
  const R = 15; let ylo = y0; if (chans & 8) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { const c = colAt(x >> 3, z >> 3); if (!c) continue; let y = y0; while (y > 0 && c.L[((y * 8 + (z & 7)) * 8 + (x & 7)) * 4 + 3] === 255) y--; if (y < ylo) ylo = y; }
  const ax = x0 - R, bx = x1 + R, az = z0 - R, bz = z1 + R, ay = Math.max(0, ylo - R), by = Math.min(YH - 1, y1 + R);
  for (let ch = 0; ch < 4; ch++) {
    if (!(chans & (1 << ch))) continue; lqStart((x0 + x1) >> 1, (z0 + z1) >> 1);
    for (let cz = az >> 3; cz <= bz >> 3; cz++) for (let cx = ax >> 3; cx <= bx >> 3; cx++) { const c = colAt(cx, cz); if (!c || !c.lit) continue; const xa = Math.max(ax, cx * 8) & 7, xb = Math.min(bx, cx * 8 + 7) & 7, za = Math.max(az, cz * 8) & 7, zb = Math.min(bz, cz * 8 + 7) & 7; for (let y = ay; y <= by; y++) for (let z = za; z <= zb; z++) for (let x = xa; x <= xb; x++) c.L[((y * 8 + z) * 8 + x) * 4 + ch] = 0; for (let s = ay >> 3; s <= by >> 3; s++) c.ld |= 1 << s; WORLD.lightDirty.add(c); if (ch === 3) for (let z = za; z <= zb; z++) for (let x = xa; x <= xb; x++) { const lo = skyDown(c, x, z); for (let y = Math.max(lo, ay); y <= by; y++) lqPush(cx * 8 + x, y, cz * 8 + z); } }
    for (let y = ay; y <= by; y++) { for (let x = ax - 1; x <= bx + 1; x++) { lqEdge(x, y, az - 1, ch); lqEdge(x, y, bz + 1, ch); } for (let z = az; z <= bz; z++) { lqEdge(ax - 1, y, z, ch); lqEdge(bx + 1, y, z, ch); } }
    if (ay > 0) for (let z = az; z <= bz; z++) for (let x = ax; x <= bx; x++) lqEdge(x, ay - 1, z, ch); if (by < YH - 1) for (let z = az; z <= bz; z++) for (let x = ax; x <= bx; x++) lqEdge(x, by + 1, z, ch);
    if (ch < 3) for (const l of WORLD.lamps.values()) if (l.ch === ch && l.x >= ax && l.x <= bx && l.z >= az && l.z <= bz && l.y >= ay && l.y <= by) { const c = colAt(l.x >> 3, l.z >> 3); if (c && c.lit) seedLamp(c, l); }
    if (ch === 2 && ay < 9) for (let z = az; z <= bz; z++) for (let x = ax; x <= bx; x++) { const c = colAt(x >> 3, z >> 3); if (!c || !c.lit) continue; for (let y = ay; y < 9; y++) { const q = (y * 8 + (z & 7)) * 8 + (x & 7); if (c.W[q] >= 16) { c.L[q * 4 + 2] = 235; lqPush(x, y, z); } } }
    spread(ch);
  }
}
function lqEdge(x, y, z, ch) { const c = colAt(x >> 3, z >> 3); if (!c || !c.lit) return; if (c.L[((y * 8 + (z & 7)) * 8 + (x & 7)) * 4 + ch] > LDEC[ch]) lqPush(x, y, z); }
/* the light changed only by things opening up: cheap */
function openLight(x0, y0, z0, x1, y1, z1) {
  for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { const c = colAt(x >> 3, z >> 3); if (c && c.lit) skyDown(c, x & 7, z & 7); }
  for (let ch = 0; ch < 4; ch++) { lqStart((x0 + x1) >> 1, (z0 + z1) >> 1); for (let y = Math.max(0, y0 - 1); y <= Math.min(YH - 1, y1 + 1); y++) for (let z = z0 - 1; z <= z1 + 1; z++) for (let x = x0 - 1; x <= x1 + 1; x++) lqEdge(x, y, z, ch); if (ch === 3) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) for (let y = y0 - 1; y >= 0; y--) { const c = colAt(x >> 3, z >> 3); if (!c || c.L[((y * 8 + (z & 7)) * 8 + (x & 7)) * 4 + 3] !== 255) break; lqPush(x, y, z); } spread(ch); }
}
const LT = [0, 0, 0, 0];
function lightAt(x, y, z) { const c = colOf(x, z); if (!c || !c.lit) { LT[0] = LT[1] = LT[2] = 0; LT[3] = 255; return LT; } const i = ((clamp(Math.floor(y - YMIN), 0, YH - 1) * 8 + (Math.floor(z) & 7)) * 8 + (Math.floor(x) & 7)) * 4; LT[0] = c.L[i]; LT[1] = c.L[i + 1]; LT[2] = c.L[i + 2]; LT[3] = c.L[i + 3]; return LT; }

/* ---- a new column arrives ---- */
function addColumn(c) {
  const k = colKey(c.cx, c.cz); c.key = k; c.O = new Uint8Array(LN_); c.L = new Uint8Array(LN_ * 4); c.K = null; c.lit = false; c.ld = 0; c.mesh = new Array(16).fill(null); c.want = 0xFFFF; c.vers = new Uint16Array(16); c.ed = 0; c.np = c.props.length / 8; c.off = new Uint8Array(c.np);
  const e = WORLD.edits.get(k); if (e) { for (const sy in e) { const d = unrle(e[sy], 8192); const o = +sy * 4096; c.S.set(d.subarray(0, 4096), o); c.M.set(d.subarray(4096, 8192), o); c.ed |= 1 << +sy; } if (e.W) c.W = unrle(e.W, LN_); }
  const g = WORLD.gone.get(k); if (g) for (const i of g.keys()) if (i < c.np) c.off[i] = 1;
  GRID[(c.cz & 127) << 7 | (c.cx & 127)] = c; WORLD.cols.set(k, c); openBits(c, 0, 0, 0, 7, YH - 1, 7); if (WORLD.hooks.added) WORLD.hooks.added(c); return c;
}
function dropColumn(c) { keepEdits(c); if (WORLD.hooks.dropped) WORLD.hooks.dropped(c); WORLD.cols.delete(c.key); const i = (c.cz & 127) << 7 | (c.cx & 127); if (GRID[i] === c) GRID[i] = null; WORLD.lightDirty.delete(c); WORLD.waterDirty.delete(c); }
function keepEdits(c) { if (!c.ed && !c.edW) return; const e = WORLD.edits.get(c.key) || {}; for (let sy = 0; sy < 16; sy++) if (c.ed & (1 << sy)) { const b = new Uint8Array(8192), o = sy * 4096; b.set(c.S.subarray(o, o + 4096), 0); b.set(c.M.subarray(o, o + 4096), 4096); e[sy] = rle(b); } if (c.edW) e.W = rle(c.W); WORLD.edits.set(c.key, e); }
function rle(u8) { const out = []; let i = 0; const n = u8.length; while (i < n) { const v = u8[i]; let k = 1; while (i + k < n && u8[i + k] === v && k < 255) k++; out.push(k, v); i += k; } return new Uint8Array(out); }
function unrle(u8, len) { const out = new Uint8Array(len); let o = 0; for (let i = 0; i < u8.length; i += 2) { out.fill(u8[i + 1], o, o + u8[i]); o += u8[i]; } return out; }
const around = (cx, cz) => { for (let z = -1; z <= 1; z++) for (let x = -1; x <= 1; x++) if (!colAt(cx + x, cz + z)) return false; return true; };
/* padded copy of the field for the mesher; null when nothing crosses the surface in there */
function padCube(cx, sy, cz) {
  const gy = sy * 16; let any0 = false, any1 = false; const c0 = colAt(cx, cz);
  /* quick look: is there any surface at all */
  const S0 = c0.S, a = Math.max(0, gy - 1) * 256, b = Math.min(NYP, gy + 17) * 256; for (let i = a; i < b; i++) { if (S0[i] >= 128) any1 = true; else any0 = true; if (any0 && any1) break; }
  if (!(any0 && any1)) { for (let k = 0; k < 4 && !(any0 && any1); k++) { const e = colAt(cx + (k === 0 ? 1 : k === 1 ? -1 : 0), cz + (k === 2 ? 1 : k === 3 ? -1 : 0)); if (!e) continue; for (let y = Math.max(0, gy - 1); y < Math.min(NYP, gy + 17); y++) for (let q = 0; q < 16; q++) { const i = (y * 16 + (k < 2 ? q : k === 2 ? 0 : 15)) * 16 + (k < 2 ? (k === 0 ? 0 : 15) : q); if (e.S[i] >= 128) any1 = true; else any0 = true; } } if (!(any0 && any1)) return null; }
  const P = new Uint8Array(PD3), Q = new Uint8Array(PD3);
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
    const c = colAt(cx + dx, cz + dz); if (!c) continue; const x0 = dx < 0 ? -PAD : dx > 0 ? 16 : 0, x1 = dx < 0 ? -1 : dx > 0 ? 15 + PAD : 15, z0 = dz < 0 ? -PAD : dz > 0 ? 16 : 0, z1 = dz < 0 ? -1 : dz > 0 ? 15 + PAD : 15, S = c.S, M = c.M;
    for (let y = -PAD; y < 16 + PAD; y++) { const iy = gy + y; if (iy >= NYP) break; for (let z = z0; z <= z1; z++) { let i = ((y + PAD) * PD + z + PAD) * PD + x0 + PAD; if (iy < 0) { for (let x = x0; x <= x1; x++, i++) { P[i] = 255; Q[i] = MT.BEDROCK; } continue; } let j = (iy * 16 + (z & 15)) * 16 + (x0 & 15); for (let x = x0; x <= x1; x++, i++, j++) { P[i] = S[j]; Q[i] = M[j]; } } }
  }
  return [P, Q];
}

/* ---- changing the land: every edit is a shape given as a distance function (minus = inside) ---- */
const GAIN = new Float64Array(32);
function editLand(sh, mode, mat, tier, o) {
  o = o || {}; GAIN.fill(0); const x0 = Math.ceil(sh.min[0] / CELL), x1 = Math.floor(sh.max[0] / CELL), y0 = Math.max(3, Math.ceil((sh.min[1] - YMIN) / CELL)), y1 = Math.min(NYP - 3, Math.floor((sh.max[1] - YMIN) / CELL)), z0 = Math.ceil(sh.min[2] / CELL), z1 = Math.floor(sh.max[2] / CELL);
  let bx0 = 1e9, by0 = 1e9, bz0 = 1e9, bx1 = -1e9, by1 = -1e9, bz1 = -1e9, n = 0, hard = 0, hm = 0; const lim = o.limit === undefined ? 1e9 : o.limit; let used = 0;
  for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
    const c = colAt(x >> 4, z >> 4); if (!c) continue; const li = (z & 15) * 16 + (x & 15), wx = x * CELL, wz = z * CELL;
    for (let y = y0; y <= y1; y++) {
      const d = sh.sdf(wx, YMIN + y * CELL, wz); if (d >= 1) continue; const i = y * 256 + li, old = c.S[i], m = c.M[i]; let ns;
      if (mode === 'dig') {
        ns = Math.round(128 + d * 128); if (ns < 0) ns = 0; if (ns >= old) continue;
        if (MATS[m].hard > tier && old > 96) { hard += VT[old] - VT[ns]; if (MATS[m].hard > MATS[hm].hard || !hm) hm = m; continue; }
        if (o.only && !o.only(m)) continue;
        GAIN[m] += VT[old] - VT[ns]; if (!o.dry) c.S[i] = ns;
      } else if (mode === 'add') {
        ns = Math.round(128 - d * 128); if (ns > 255) ns = 255; if (ns <= old) continue; if (old >= 128 && m !== mat) continue;
        const v = VT[ns] - (m === mat ? VT[old] : 0); if (used + v > lim) continue; used += v; if (o.dry) continue; if (m !== mat && old > 96) GAIN[m] += VT[old]; c.S[i] = ns; c.M[i] = mat;
      } else {                                         // smooth: ease every point toward the mean of its neighbours
        if (MATS[m].hard > tier && old > 96) continue; const a = (getS(x - 1, y, z) + getS(x + 1, y, z) + getS(x, y - 1, z) + getS(x, y + 1, z) + getS(x, y, z - 1) + getS(x, y, z + 1)) / 6; ns = Math.round(old + (a - old) * .5 * clamp(-d * 2.5, 0, 1)); if (ns === old) continue; if (ns >= 128 && old < 128) { let b = -1, bm = m; for (let k = 0; k < 6; k++) { const q = DIR[k], s = getS(x + q[0], y + q[1], z + q[2]); if (s > b) { b = s; bm = getM(x + q[0], y + q[1], z + q[2]); } } if (MATS[bm].hard > tier) continue; c.M[i] = bm; } GAIN[m] += VT[old] - VT[ns]; c.S[i] = ns;
      }
      n++; if (x < bx0) bx0 = x; if (x > bx1) bx1 = x; if (y < by0) by0 = y; if (y > by1) by1 = y; if (z < bz0) bz0 = z; if (z > bz1) bz1 = z;
    }
  }
  const res = { n, hard, hm, used, gain: GAIN, box: [bx0, by0, bz0, bx1, by1, bz1] }; if (!n || o.dry) return res;
  /* a cut leaves bare soil behind it: only close to the shape, with a ragged edge, never the whole box */
  const rim = mode === 'dig' ? [.92, .6] : mode === 'add' ? [.3, .35] : [-.1, .4];
  for (let z = bz0 - 1; z <= bz1 + 1; z++) for (let x = bx0 - 1; x <= bx1 + 1; x++) { const c = colAt(x >> 4, z >> 4); if (!c) continue; const li = (z & 15) * 16 + (x & 15), far = rim[0] + rim[1] * h01(x, z, 77); for (let y = Math.max(0, by0 - 1); y <= Math.min(NYP - 1, by1 + 1); y++) { const i = y * 256 + li; if (c.M[i] === MT.SOIL && (mode === 'dig' || c.S[i] < 250) && sh.sdf(x * CELL, YMIN + y * CELL, z * CELL) < far) c.M[i] = MT.DIRT; } }
  landChanged(bx0, by0, bz0, bx1, by1, bz1); return res;
}
/* grid box in which the field changed: redraw, relight, wake the water, drop what stood on it */
function landChanged(x0, y0, z0, x1, y1, z1) {
  WORLD.ver++;
  for (let cz = (z0 - 1) >> 4; cz <= (z1 + 1) >> 4; cz++) for (let cx = (x0 - 1) >> 4; cx <= (x1 + 1) >> 4; cx++) { const c = colAt(cx, cz); if (!c) continue; for (let s = Math.max(0, (y0 - 1) >> 4); s <= Math.min(15, (y1 + 1) >> 4); s++) c.ed |= 1 << s; }
  const touch = (p, set) => { for (let cz = (z0 - p) >> 4; cz <= (z1 + p) >> 4; cz++) for (let cx = (x0 - p) >> 4; cx <= (x1 + p) >> 4; cx++) { const c = colAt(cx, cz); if (!c) continue; for (let s = Math.max(0, (y0 - p) >> 4); s <= Math.min(15, (y1 + p) >> 4); s++) { const k = c.key * 16 + s; if (set === WORLD.dirty) { WORLD.late.delete(k); set.add(k); } else if (!WORLD.dirty.has(k)) set.add(k); } } };
  touch(2, WORLD.dirty); touch(4, WORLD.late);
  blockChanged((x0 - 2) >> 1, Math.max(0, (y0 - 2) >> 1), (z0 - 2) >> 1, (x1 + 1) >> 1, Math.min(YH - 1, (y1 + 1) >> 1), (z1 + 1) >> 1);
  if (WORLD.hooks.land) WORLD.hooks.land([x0 * CELL, YMIN + y0 * CELL, z0 * CELL, x1 * CELL, YMIN + y1 * CELL, z1 * CELL]);
}
function blockChanged(x0, y0, z0, x1, y1, z1) {          // light cells that may have opened or closed
  let f = 0; for (let cz = z0 >> 3; cz <= z1 >> 3; cz++) for (let cx = x0 >> 3; cx <= x1 >> 3; cx++) { const c = colAt(cx, cz); if (!c) continue; f |= openBits(c, Math.max(x0, cx * 8) & 7, y0, Math.max(z0, cz * 8) & 7, Math.min(x1, cx * 8 + 7) & 7, y1, Math.min(z1, cz * 8 + 7) & 7); }
  if (f & 1) relight(x0, y0, z0, x1, y1, z1, 15); else if (f & 2) openLight(x0, y0, z0, x1, y1, z1);
  for (let z = z0 - 1; z <= z1 + 1; z++) for (let x = x0 - 1; x <= x1 + 1; x++) for (let y = y0; y <= Math.min(YH - 1, y1 + 1); y++) if (getW(x, y + YMIN, z) || f) wakeWater(x, y + YMIN, z);
}
/* solid boxes that are not part of the field (walls, doors, boulders) mark the same grid for light and for walking creatures */
function markBlock(x0, y0, z0, x1, y1, z1, test, on) {
  const a = Math.ceil(x0 / CELL), b = Math.floor(x1 / CELL), c0 = Math.max(0, Math.ceil((y0 - YMIN) / CELL)), d = Math.min(NYP - 1, Math.floor((y1 - YMIN) / CELL)), e = Math.ceil(z0 / CELL), f = Math.floor(z1 / CELL); let any = false;
  for (let z = e; z <= f; z++) for (let x = a; x <= b; x++) { const c = colAt(x >> 4, z >> 4); if (!c) continue; if (!c.K) { if (!on) continue; c.K = new Uint8Array(65536); } for (let y = c0; y <= d; y++) if (!test || test(x * CELL, YMIN + y * CELL, z * CELL)) { const i = (y * 16 + (z & 15)) * 16 + (x & 15); c.K[i] = on ? Math.min(255, c.K[i] + 1) : Math.max(0, c.K[i] - 1); any = true; } }
  if (any) blockChanged((a - 1) >> 1, Math.max(0, (c0 - 1) >> 1), (e - 1) >> 1, (b + 1) >> 1, Math.min(YH - 1, (d + 1) >> 1), (f + 1) >> 1);
}
const blockedAt = (x, y, z) => { const ix = Math.round(x * 2), iy = Math.round((y - YMIN) * 2), iz = Math.round(z * 2), c = colAt(ix >> 4, iz >> 4); return c !== null && c.K !== null && iy >= 0 && iy < NYP && c.K[(iy * 16 + (iz & 15)) * 16 + (ix & 15)] > 0; };

/* ---- running water: a spring cell stays full; the rest falls, then spreads up to 7 m and dries up again when it is cut off ---- */
function wakeWater(x, y, z) { if (y < YMIN || y >= YMIN + YH) return; WORLD.flow.set(((x + 32768) * 65536 + (z + 32768)) * 128 + (y - YMIN), [x, y, z]); }
const cellOpen = (x, y, z) => { if (y < YMIN || y >= YMIN + YH) return false; const c = colAt(x >> 3, z >> 3); return c !== null && (c.O[((y - YMIN) * 8 + (z & 7)) * 8 + (x & 7)] & 1) === 1; };
function setW(x, y, z, v) { const c = colAt(x >> 3, z >> 3); if (!c) return; const i = ((y - YMIN) * 8 + (z & 7)) * 8 + (x & 7); if (c.W[i] === v) return; c.W[i] = v; c.edW = true; for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { const e = colAt((x + dx) >> 3, (z + dz) >> 3); if (e) WORLD.waterDirty.add(e); } wakeWater(x, y, z); wakeWater(x, y - 1, z); wakeWater(x + 1, y, z); wakeWater(x - 1, y, z); wakeWater(x, y, z + 1); wakeWater(x, y, z - 1); wakeWater(x, y + 1, z); }
function springAt(x, y, z) { return y < SEA && y > -40 && WORLD.gen.surface(x + .5, z + .5, WORLD.si || (WORLD.si = WORLD.gen.mkInfo())).h < y + 1.6 ? 8 : y < LAVA_Y ? 24 : 0; }
function stepWater(max) {
  if (!WORLD.flow.size) return 0; const L = [...WORLD.flow.values()]; WORLD.flow.clear(); let n = 0;
  for (const [x, y, z] of L) {
    if (n > max) { wakeWater(x, y, z); continue; } n++; const w = getW(x, y, z); if (!colAt(x >> 3, z >> 3)) continue;
    if (!cellOpen(x, y, z)) { if (w) setW(x, y, z, 0); continue; }
    const sp = springAt(x, y, z); let v = sp;
    if (!v && w === 8 && y < SEA) { for (let k = 0; k < 6; k++) if (k !== 3 && (getW(x + DIR[k][0], y + DIR[k][1], z + DIR[k][2]) & 15) >= 8) { v = 8; break; } }      // a hollow in a cliff under the line stays full as long as the lake is next to it
    if (!v) { const up = getW(x, y + 1, z); if (up) v = (up & 16) | 7; else for (let k = 0; k < 6; k++) { if (k === 2 || k === 3) continue; const D = DIR[k], a = getW(x + D[0], y, z + D[2]); if (!a) continue; const l = (a & 15) >= 8 ? 8 : a & 15, below = getW(x + D[0], y - 1, z + D[2]), rests = l === 8 || !cellOpen(x + D[0], y - 1, z + D[2]) || (below & 15) >= 8; if (rests && l > 1 && l - 1 > (v & 15)) v = (a & 16) | (l - 1); } }
    if (v !== w) setW(x, y, z, v);
  }
  return n;
}

// The cul-de-sac: where everything stands, what blocks the way, who owns which patch of green. North is -z, the way the camera looks.
const BULB = { x: 0, z: -6, r: 12.5 };
const HOUSES = [
  { x: -21, z: 29, a: PI / 2, no: 1, wall: 0, roof: 0 }, { x: 21, z: 29, a: -PI / 2, no: 2, wall: 1, roof: 1 },
  { x: -28, z: 3, a: PI / 2, no: 3, wall: 2, roof: 2 }, { x: 28, z: 3, a: -PI / 2, no: 4, wall: 3, roof: 0 },
  { x: -21, z: -27, a: PI / 4, no: 5, wall: 4, roof: 1 }, { x: 21, z: -27, a: -PI / 4, no: 6, wall: 5, roof: 2 },
  { x: 0, z: -34.5, a: 0, no: 7, wall: 6, roof: 3 },
];
const HW = 9.6, HD = 8.6, GW = 5, GD = 6.6;    // house and garage footprint; the garage sits on the local +x side, flush with the front
const LEVEL = {
  start: [0, 39.5, PI], burner: [-9.6, 27.6],
  roots: [
    { x: -19, z: 15.5, name: 'THE FRONT-LAWN ROOT', guard: 'snap' }, { x: 36, z: 19.5, name: 'THE PLAYGROUND ROOT', guard: 'creep' },
    { x: -36, z: -17, name: 'THE POOLSIDE ROOT', guard: 'pod' }, { x: 35, z: -16, name: 'THE TOOLSHED ROOT', guard: 'pitch' },
  ],
  cars: [ // x, z, facing, colour, kind
    [2.5, 25, .5, 0, 0], [-2.7, 11.5, 2.75, 1, 1], [9.6, 33.6, PI / 2, 2, 0], [19.2, 7.6, -PI / 2, 3, 1], [-12.6, -17.2, PI / 4, 4, 0], [5.4, -25, .12, 5, 1],
  ],
  grills: [[-29.5, 14.2], [31, 27.5], [-27.5, -13.4], [28, -13.2], [10.4, -31.5], [-12.4, 35.2], [18.2, 17.4]],
  cans: [[-14.6, 25.2], [14.6, 31.8], [-20.4, 7.4], [22.6, 9.4], [-11, -21.6], [13, -19], [-38.5, 27], [39, 5], [-37, -30], [36.5, -30.5], [7.4, -3]],
  coffee: [[8.2, 21], [-37.5, 8], [38, 31], [-3.6, -26], [30, -37], [-31.5, -37.5]],
  people: [
    { x: -12.5, z: 15, name: 'Mr. Alvarez', no: 3, look: 0 }, { x: 11.5, z: 11.5, name: 'Pell the mailman', no: 0, look: 1 }, { x: 29.5, z: 20.5, name: 'Mrs. Okafor', no: 2, look: 2 },
    { x: -30, z: -10.5, name: 'Coach Dietz', no: 5, look: 3 }, { x: 28.6, z: -9.4, name: 'Ines Marsh', no: 4, look: 4 }, { x: -10.5, z: -30, name: 'Walt Brandt', no: 7, look: 5 },
  ],
  lamps: [[-6.6, 33], [6.6, 21], [-6.6, 9], [15.4, 1.5], [-15.8, -2], [-10.4, -18.6], [10.9, -17.6]],
  trees: [[-8.6, 21.5, 1], [9, 39.5, 1.1], [-10, 40, .95], [-39.5, 37, 1.2], [39, 38.5, 1.15], [-39.5, -2.5, 1.1], [40, -4, 1.05], [-40, -39, 1.2], [39.5, -39.5, 1.2], [-9.5, -39.5, 1], [10.5, -39.6, 1.05], [-37, 22, .9], [14.5, 20.6, .85], [37, 10.6, .9]],
  sheds: [[38.6, -24, -PI / 2]],
  fences: [ // x0, z0, x1, z1 (picket)
    [-34, 22.2, -26.4, 22.2], [26.6, 22.6, 31, 22.6], [-40.5, 11.4, -33.4, 11.4], [33.6, 9, 36, 9], [-33.4, -20.5, -30, -23.8], [30, -23.6, 34.5, -21.4], [-9, -26.5, -9, -37], [9, -28, 9, -30.4], [-34, 36.4, -27, 36.4], [27, 36.6, 34, 36.6],
  ],
  pool: [-34.5, -8.6, 3.3, 2.3], tramp: [31.4, 33, 1.9], swing: [38.4, 25.4],
};
const OBST = [];          // {b:1,x,z,hx,hz,s,c,a,h,solid} boxes and {x,z,r,h} circles
const NAVN = 88, NAV = { block: new Uint8Array(NAVN * NAVN), d: new Float32Array(NAVN * NAVN), q: new Int32Array(NAVN * NAVN), at: -9 };
const ni = (x, z) => { const i = Math.floor(x + HALF), j = Math.floor(z + HALF); return i < 0 || j < 0 || i >= NAVN || j >= NAVN ? -1 : j * NAVN + i; };
const boxO = (x, z, hx, hz, a, h, o) => { const b = Object.assign({ b: 1, x, z, hx, hz, a, s: sin(a), c: cos(a), h, rad: hyp(hx, hz) }, o); OBST.push(b); return b; };
const cirO = (x, z, r, h, o) => { const c = Object.assign({ x, z, r, h, rad: r }, o); OBST.push(c); return c; };
// local to world for something facing a: local +z is forward, local +x is its left hand when facing the camera
const L2W = (x, z, a, lx, lz) => [x + lx * cos(a) + lz * sin(a), z - lx * sin(a) + lz * cos(a)];
const inBox = (b, x, z, m) => { const dx = x - b.x, dz = z - b.z, lx = dx * b.c - dz * b.s, lz = dx * b.s + dz * b.c; return Math.abs(lx) < b.hx + m && Math.abs(lz) < b.hz + m; };
const inObs = (o, x, z, m) => o.off ? false : o.b ? inBox(o, x, z, m) : hyp(x - o.x, z - o.z) < o.r + m;
function pushOut(p, r) { // slides a circle at p = [x, z] out of everything; returns the last thing it touched
  let hit = null;
  for (let it = 0; it < 2; it++) for (const o of OBST) {
    if (o.off) continue; const dx = p[0] - o.x, dz = p[1] - o.z; if (dx * dx + dz * dz > (o.rad + r) * (o.rad + r)) continue;
    if (!o.b) { const d = hyp(dx, dz) || .001, m = o.r + r; if (d < m) { p[0] = o.x + dx / d * m; p[1] = o.z + dz / d * m; hit = o; } continue; }
    const lx = dx * o.c - dz * o.s, lz = dx * o.s + dz * o.c, qx = clamp(lx, -o.hx, o.hx), qz = clamp(lz, -o.hz, o.hz); let ex = lx - qx, ez = lz - qz, d = hyp(ex, ez);
    if (d >= r) continue; let nx, nz;
    if (d > 1e-4) { nx = qx + ex / d * r; nz = qz + ez / d * r; } else { const px = o.hx - Math.abs(lx), pz = o.hz - Math.abs(lz); if (px < pz) { nx = Math.sign(lx || 1) * (o.hx + r); nz = lz; } else { nx = lx; nz = Math.sign(lz || 1) * (o.hz + r); } }
    p[0] = o.x + nx * o.c + nz * o.s; p[1] = o.z - nx * o.s + nz * o.c; hit = o;
  }
  const M = 42.2; if (Math.abs(p[0]) > M || Math.abs(p[1]) > M) { p[0] = clamp(p[0], -M, M); p[1] = clamp(p[1], -M, M); hit = hit || EDGE; } return hit;
}
const EDGE = { edge: 1, h: 4 };
function blockedAt(x, z, y) { for (const o of OBST) if (!o.off && o.h > y && inObs(o, x, z, 0)) return o; return Math.abs(x) > 42.4 || Math.abs(z) > 42.4 ? EDGE : null; }
function sightLine(x0, z0, x1, z1, y) { const d = hyp(x1 - x0, z1 - z0), n = Math.ceil(d / .6); for (let i = 1; i < n; i++) { const t = i / n; if (blockedAt(lerp(x0, x1, t), lerp(z0, z1, t), y || .9)) return false; } return true; }
function navBuild() { for (let j = 0; j < NAVN; j++) for (let i = 0; i < NAVN; i++) { const x = i + .5 - HALF, z = j + .5 - HALF; let b = Math.abs(x) > 42 || Math.abs(z) > 42 ? 1 : 0; if (!b) for (const o of OBST) if (!o.off && !o.soft && inObs(o, x, z, .42)) { b = 1; break; } NAV.block[j * NAVN + i] = b; } }
function navFlow(x, z) { // walking distance to the player from everywhere
  const { d, q, block } = NAV; d.fill(1e6); const s = ni(x, z); if (s < 0) return; let h = 0, t = 0; d[s] = 0; q[t++] = s;
  while (h < t) { const c = q[h++], v = d[c] + 1, i = c % NAVN; if (i > 0 && !block[c - 1] && d[c - 1] > v) { d[c - 1] = v; q[t++] = c - 1; } if (i < NAVN - 1 && !block[c + 1] && d[c + 1] > v) { d[c + 1] = v; q[t++] = c + 1; } if (c >= NAVN && !block[c - NAVN] && d[c - NAVN] > v) { d[c - NAVN] = v; q[t++] = c - NAVN; } if (c < NAVN * (NAVN - 1) && !block[c + NAVN] && d[c + NAVN] > v) { d[c + NAVN] = v; q[t++] = c + NAVN; } }
}
function navDir(x, z, out) { // unit step towards the player
  const c = ni(x, z); if (c < 0) return false; let bx = 0, bz = 0; const D = NAV.d, i = c % NAVN, j = (c / NAVN) | 0, here = D[c]; let best = here;
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dz) continue; const a = i + dx, b = j + dz; if (a < 0 || b < 0 || a >= NAVN || b >= NAVN) continue; const o = b * NAVN + a; if (NAV.block[o]) continue; if (dx && dz && (NAV.block[j * NAVN + a] || NAV.block[b * NAVN + i])) continue; const v = D[o] + (dx && dz ? .2 : 0); if (v < best) { best = v; bx = a + .5 - HALF - x; bz = b + .5 - HALF - z; } }
  const l = hyp(bx, bz); if (!l || best >= 1e6) return false; out[0] = bx / l; out[1] = bz / l; return true;
}
function levelBuild() {
  OBST.length = 0; const L = LEVEL;
  for (const h of HOUSES) { boxO(h.x, h.z, HW / 2, HD / 2, h.a, 6, { solid: 1, house: h }); const g = L2W(h.x, h.z, h.a, HW / 2 + GW / 2, (HD - GD) / 2); boxO(g[0], g[1], GW / 2, GD / 2, h.a, 3.4, { solid: 1, house: h }); }
  for (const s of L.sheds) boxO(s[0], s[1], 1.7, 1.4, s[2], 2.6, { solid: 1 });
  L.carO = L.cars.map(c => boxO(c[0], c[1], .95, c[4] ? 2.35 : 2.2, c[2], 1.3, { car: 1 }));
  L.grillO = L.grills.map(g => cirO(g[0], g[1], .42, 1.1, { grill: 1 }));
  for (const l of L.lamps) cirO(l[0], l[1], .16, 6); for (const t of L.trees) cirO(t[0], t[1], .42 * t[2], 7);
  for (const f of L.fences) { const dx = f[2] - f[0], dz = f[3] - f[1], l = hyp(dx, dz); boxO((f[0] + f[2]) / 2, (f[1] + f[3]) / 2, .09, l / 2, Math.atan2(dx, dz), .95, { fence: 1 }); }
  cirO(L.tramp[0], L.tramp[1], L.tramp[2], .9); boxO(L.swing[0], L.swing[1], .25, 1.6, 0, 1.6); boxO(5.6, 42.4, 1.05, 2.6, 0, 1.6, { truck: 1 });
  L.isle = cirO(BULB.x, BULB.z, 2.15, 1.2, { isle: 1 });
  L.rootO = L.roots.map(r => cirO(r.x, r.z, 1.25, 1.6, { root: 1 }));
  // surfaces
  const S = GR.surf; let open = 0;
  for (let k = 0; k < GCELLS; k++) {
    const x = gx(k), z = gz(k), bd = hyp(x - BULB.x, z - BULB.z); let s = S_LAWN;
    if (bd < BULB.r || (Math.abs(x) < 4.5 && z > 0)) s = S_ROAD; else if (bd < BULB.r + 1.5 || (Math.abs(x) < 6 && z > 0)) s = S_PAVE;
    if (bd < 2.4) s = S_DIRT;
    if (s === S_LAWN) for (const h of HOUSES) { const dx = x - h.x, dz = z - h.z, lx = dx * cos(h.a) - dz * sin(h.a), lz = dx * sin(h.a) + dz * cos(h.a), run = h.no === 7 ? 11.5 : h.no > 4 ? 14 : h.no > 2 ? 14 : 16; if (Math.abs(lx - HW / 2 - GW / 2) < 2.3 && lz > HD / 2 && lz < run) s = S_PAVE; else if (Math.abs(lx) < .8 && lz > HD / 2 && lz < run) s = S_PAVE; }
    const p = L.pool; if (Math.abs(x - p[0]) < p[2] + .9 && Math.abs(z - p[1]) < p[3] + .9) s = Math.abs(x - p[0]) < p[2] && Math.abs(z - p[1]) < p[3] ? S_WATER : S_PAVE;
    for (const r of L.roots) if (hyp(x - r.x, z - r.z) < 2.6) s = S_DIRT;
    if (Math.abs(x) > 42.6 || Math.abs(z) > 42.6) s = S_SOLID; else for (const o of OBST) if (o.solid && inObs(o, x, z, -.1)) { s = S_SOLID; break; }
    S[k] = s; if (s !== S_SOLID) open++; GR.noise[k] = sat(fbm2(x * .55 + 40, z * .55 + 9, 3) * 1.25 - .12) * .75 + hash2(k, 3) * .25;
    let b = 0, bw = 1e9, bd2 = 0; L.roots.forEach((r, i) => { const d = hyp(x - r.x, z - r.z), w = d + (fbm2(x * .12, z * .12) - .5) * 5; if (w < bw) { bw = w; b = i; bd2 = d; } }); GR.own[k] = b; GR.dist[k] = bd2;
  }
  GR.open = open; navBuild();
}

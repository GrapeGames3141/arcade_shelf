// ---------- Operation Blackout: Maple Court (houses, poles, wires, trees) ----------
// x east, z south. The court enters from the south and ends in a turning circle; the power line runs pole to pole around the west and north.
const GAME_KEY = 'blackout';
const MAP = { x0: -34, x1: 34, z0: -38, z1: 34 };
// houses: rect, facing (front door direction), eave height, roof slope, resident
const HOUSES = {
  gary: { name: 'Gary Pemberton', short: 'GARY', x: -21, z: -3, w: 10, d: 8, face: 1, col: '#d9c9a8', roof: '#6d5048' },
  kow: { name: 'the Kowalskis', short: 'KOWALSKI', x: -15, z: -24, w: 10, d: 8, face: 0.6, col: '#b9cfe0', roof: '#4e5a68' },
  hen: { name: 'the Hendersons', short: 'HENDERSON', x: 3, z: -29, w: 12, d: 8, face: 0, col: '#e6d0b2', roof: '#7a3f34' },
  aber: { name: 'Mrs. Abernathy', short: 'ABERNATHY', x: 20, z: -20, w: 10, d: 8, face: -0.7, col: '#e4c4cc', roof: '#5b4a52' },
  shah: { name: 'the Shahs', short: 'SHAH', x: 22, z: 0, w: 10, d: 9, face: -1, col: '#cfdcc4', roof: '#4f5a46', garage: true }
};
const EAVE = 3.0, PITCH = 0.42;
for (const k in HOUSES) {
  const h = HOUSES[k]; h.key = k; h.ang = Math.atan2(-h.x, -h.z - 6) ; // face the circle centre
  h.ang = Math.atan2(0 - h.x, -6 - h.z); h.c = Math.cos(h.ang); h.s = Math.sin(h.ang);
  h.door = [h.x + Math.sin(h.ang) * (h.d / 2 + 0.6), h.z + Math.cos(h.ang) * (h.d / 2 + 0.6)];
  h.yard = [h.x + Math.sin(h.ang) * (h.d / 2 + 3.2), h.z + Math.cos(h.ang) * (h.d / 2 + 3.2)];
  h.wall = [h.x - Math.sin(h.ang) * 0 , 0];
}
// frontage: how far the front of the lot runs to the kerb of the turning circle (or the entrance road), driveway on the right-hand side
for (const k in HOUSES) { const h = HOUSES[k]; h.kerb = Math.max(h.d / 2 + 3.5, hyp(h.x, h.z + 6) - 11.25); h.drive = h.garage ? h.w / 2 - 2.0 : h.w / 2 - 1.8; }
// local coordinates of a house: lx along its width, lz toward the front
function toLocal(h, x, z) { const dx = x - h.x, dz = z - h.z; return [dx * h.c - dz * h.s, dx * h.s + dz * h.c]; }
function toWorld(h, lx, lz) { return [h.x + lx * h.c + lz * h.s, h.z - lx * h.s + lz * h.c]; }
function inHouse(h, x, z, pad = 0) { const [lx, lz] = toLocal(h, x, z); return Math.abs(lx) < h.w / 2 + pad && Math.abs(lz) < h.d / 2 + pad; }
// gable roof runs along the width; the walkable height falls off toward front and back
function roofY(h, x, z) { const [lx, lz] = toLocal(h, x, z); return EAVE + 0.12 + PITCH * Math.max(0, h.d / 2 + 0.55 - Math.abs(lz)); }
function houseAt(x, z, pad = 0) { for (const k in HOUSES) if (inHouse(HOUSES[k], x, z, pad)) return HOUSES[k]; return null; }
// poles and trees (climbable)
const POLES = [
  { id: 'P0', x: -8.2, z: 33, top: 7.5 }, { id: 'P1', x: -9, z: 20 }, { id: 'P2', x: -11.5, z: 5 }, { id: 'P3', x: -10.7, z: -14.4 },
  { id: 'P4', x: 3, z: -19 }, { id: 'P5', x: 14, z: -9 }
];
for (const p of POLES) { p.top = 7.2; p.r = 0.16; p.kind = 'pole'; }
const TREES = [
  { id: 'hq', x: -17, z: 15, top: 4.6, canopy: 2.4, big: true }, { id: 't1', x: -14, z: -11, top: 4.2, canopy: 1.9 }, { id: 't2', x: -4, z: -20, top: 4.0, canopy: 1.8 },
  { id: 't3', x: 13, z: -27, top: 4.3, canopy: 2.0 }, { id: 't4', x: 15, z: 9, top: 4.1, canopy: 1.9 }, { id: 't5', x: -25, z: 6, top: 4.4, canopy: 2.1 }, { id: 't6', x: 28, z: -9, top: 4.0, canopy: 1.8 }, { id: 't7', x: 10.2, z: 17, top: 3.9, canopy: 1.7 }
];
for (const t of TREES) { t.r = t.big ? 0.42 : 0.28; t.kind = 'tree'; }
const HQ = TREES[0], HOLLOW_Y = 2.3;
const FEEDER = { x: -14.0, z: -1.0, top: 2.0, baffle: false, spinner: false };
// solids on the ground (houses are tested separately)
const SOLIDS = [];
const solid = (x0, x1, z0, z1, top, o = {}) => { const s = Object.assign({ x0, x1, z0, z1, top }, o); SOLIDS.push(s); return s; };
// parked cars: on the driveways (nose to the house), plus one at the kerb of the circle
const CARS = [['gary', '#b23a3a', 'sedan'], ['aber', '#3a5fb2', 'suv'], ['shah', '#e0e0d8', 'pickup']].map(([k, c, kind]) => { const h = HOUSES[k], [x, z] = toWorld(h, h.drive, h.d / 2 + 3.0); return [x, z, h.ang, c, kind]; });
{ const a = 2.3, r = 9.7; CARS.push([Math.sin(a) * r, -6 + Math.cos(a) * r, a + Math.PI / 2, '#5a8a5a', 'sedan']); }
function buildSolids() {
  SOLIDS.length = 0;
  for (const [x, z, a, c] of CARS) { const w = 2.0, l = 4.2, ca = Math.abs(Math.cos(a)), sa = Math.abs(Math.sin(a)); solid(x - (w * ca + l * sa) / 2, x + (w * ca + l * sa) / 2, z - (w * sa + l * ca) / 2, z + (w * sa + l * ca) / 2, 1.5, { car: true }); }
  // the Shahs' back-yard pen and party table
  solid(25.6, 26.4, 4.5, 12.5, 1.1, { fence: true }); solid(17.5, 26.4, 12.1, 12.9, 1.1, { fence: true });
}
function groundSolidAt(x, z) { for (const s of SOLIDS) if (x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1) return s; return null; }
function collideGround(p, r) {
  for (const k in HOUSES) { const h = HOUSES[k]; const [lx, lz] = toLocal(h, p.x, p.z), hw = h.w / 2 + r, hd = h.d / 2 + r; if (Math.abs(lx) < hw && Math.abs(lz) < hd) { const ox = hw - Math.abs(lx), oz = hd - Math.abs(lz); let nx = lx, nz = lz; if (ox < oz) nx = Math.sign(lx || 1) * hw; else nz = Math.sign(lz || 1) * hd; const w = toWorld(h, nx, nz); p.x = w[0]; p.z = w[1]; } }
  for (const s of SOLIDS) { const cx = clamp(p.x, s.x0, s.x1), cz = clamp(p.z, s.z0, s.z1), dx = p.x - cx, dz = p.z - cz, d = hyp(dx, dz); if (d < r && d > 1e-5) { p.x = cx + dx / d * r; p.z = cz + dz / d * r; } }
  p.x = clamp(p.x, MAP.x0 + 1, MAP.x1 - 1); p.z = clamp(p.z, MAP.z0 + 1, MAP.z1 - 1);
}
function humanCollide(h) { if (h.noCollide) return; const p = { x: h.x, z: h.z }; collideGround(p, 0.3); h.x = p.x; h.z = p.z; }
function losClear(ax, az, bx, bz) { const n = Math.ceil(d2(ax, az, bx, bz) / 0.5); for (let i = 1; i < n; i++) { const t = i / n; if (houseAt(lerp(ax, bx, t), lerp(az, bz, t))) return false; } return true; }
const CAMBOX = [];
function buildNav() {
  navBuild(MAP.x0, MAP.z0, MAP.x1, MAP.z1, 0.6, (x, z) => !!houseAt(x, z, 0.35) || !!SOLIDS.find(s => x > s.x0 - 0.3 && x < s.x1 + 0.3 && z > s.z0 - 0.3 && z < s.z1 + 0.3));
  CAMBOX.length = 0;
  for (const s2 of SOLIDS) if (s2.car) CAMBOX.push({ x0: s2.x0, x1: s2.x1, y0: 0, y1: 1.7, z0: s2.z0, z1: s2.z1 });
  for (const t of TREES) CAMBOX.push({ x0: t.x - t.r, x1: t.x + t.r, y0: 0, y1: t.top, z0: t.z - t.r, z1: t.z + t.r });
  for (const k in HOUSES) { const h = HOUSES[k], R = Math.max(h.w, h.d) / 2 * 0.82; CAMBOX.push({ x0: h.x - R, x1: h.x + R, y0: 0, y1: EAVE + 1.5, z0: h.z - R, z1: h.z + R }); }
}
// ---------- static scene ----------
const COL = { grass: C('#6c9a48'), asph: C('#55585e'), walk: C('#c4bfb4'), curb: C('#9c978e'), pole: C('#7a6248'), wire: C('#1e1e22'), leaf: C('#4f8a3a'), leaf2: C('#6fa64a'), bark: C('#6e5640'), trim: C('#f2efe6'), glass: C('#6f8fae'), glow: C('#ffe39a', 1.0), dark: C('#2c3440') };
// house details per house: shutter colour, trim, porch style, chimney side
const HSTYLE = { gary: { sh: '#3f6f4f', porch: 'gable', chim: -1 }, kow: { sh: '#2f4a6a', porch: 'flat', chim: 1 }, hen: { sh: '#7a2f2a', porch: 'wide', chim: 1 }, aber: { sh: '#6a4a7a', porch: 'gable', chim: -1 }, shah: { sh: '#3a4a3a', porch: 'flat', chim: -1 } };
function windowAt(lx, ly, lz, w, hgt, shCol, side = false) {
  // frame, sill, mullions, shutters (the glass itself is drawn per frame so it can light up)
  const T = COL.trim; box(lx, ly, lz, w + 0.16, hgt + 0.16, 0.06, T); box(lx, ly - hgt / 2 - 0.1, lz + 0.05, w + 0.3, 0.07, 0.14, T);
  box(lx, ly, lz + 0.06, 0.05, hgt, 0.03, T); box(lx, ly, lz + 0.06, w, 0.05, 0.03, T);
  for (const sd of [-1, 1]) { box(lx + sd * (w / 2 + 0.3), ly, lz + 0.02, 0.4, hgt + 0.1, 0.05, C(shCol), 0, [16, 0, 0, 0]); }
}
function drawHouseShell(h) {
  const st = HSTYLE[h.key], hw = h.w / 2, hd = h.d / 2, rl = hd + 0.55, rise = PITCH * rl, wall = C(h.col), T = COL.trim, roof = C(h.roof);
  pushXf(h.x, 0, h.z, h.ang);
  // foundation, walls, corner boards
  box(0, 0.18, 0, h.w + 0.08, 0.36, h.d + 0.08, C('#a8a299'), 0, [18, 0, 0, 0]);
  box(0, EAVE / 2 + 0.18, 0, h.w, EAVE - 0.36, h.d, wall, 0, [14, 0, 0, 0]);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(sx * (hw - 0.05), EAVE / 2 + 0.18, sz * (hd - 0.05), 0.16, EAVE - 0.36, 0.16, T);
  box(0, EAVE - 0.08, 0, h.w + 0.12, 0.16, h.d + 0.12, T);   // frieze board under the eaves
  // gable ends: real triangles
  for (const sx of [-1, 1]) { put('prism', sx * (hw - 0.02), EAVE, 0, Math.PI / 2, 0, 0, h.d + 0.02, PITCH * hd, 0.08, wall, [14, 0, 0, 0]); put('prism', sx * (hw + 0.07), EAVE - 0.02, 0, Math.PI / 2, 0, 0, h.d + 0.2, PITCH * (hd + 0.1) + 0.03, 0.05, T); }
  // roof: two slopes with overhang, fascia boards and a ridge cap
  const ang = Math.atan2(rise, rl), len = Math.hypot(rl, rise);
  for (const sz of [-1, 1]) {
    put('box', 0, EAVE + rise / 2 + 0.04, sz * rl / 2, 0, sz * ang, 0, h.w + 0.9, 0.14, len, roof, [15, 0, 0, 0]);
    box(0, EAVE - 0.02, sz * (rl - 0.02), h.w + 0.9, 0.16, 0.06, T);   // fascia
    box(0, EAVE - 0.1, sz * (rl - 0.06), h.w + 0.9, 0.08, 0.1, C('#d8d4cc'));   // gutter
  }
  box(0, EAVE + rise + 0.08, 0, h.w + 0.95, 0.12, 0.28, shade(roof, 0.8));
  // chimney
  { const cx = st.chim * (hw - 1.4); box(cx, EAVE + rise * 0.6 + 0.4, -hd * 0.35, 0.8, rise * 1.2 + 1.2, 0.8, C('#9a5a44'), 0, [18, 0, 0, 0]); box(cx, EAVE + rise * 1.2 + 1.02, -hd * 0.35, 0.95, 0.12, 0.95, C('#7a7672')); }
  // front door: frame, panels, knob, small window above, step
  const dz = hd + 0.02;
  box(0, 1.25, dz, 1.3, 2.3, 0.06, T); box(0, 1.2, dz + 0.03, 1.0, 2.1, 0.05, C('#7a5038')); sph(0.36, 1.15, dz + 0.08, 0.04, C('#e3c15a'));
  for (const py of [0.7, 1.6]) box(0, py, dz + 0.06, 0.7, 0.6, 0.02, shade(C('#7a5038'), 0.86));
  box(0, 2.48, dz + 0.02, 0.9, 0.22, 0.04, C('#cfe0ee', 0.2));
  box(0, 0.12, hd + 0.6, 2.2, 0.24, 1.1, COL.walk, 0, [12, 0, 0, 0]); box(0, 0.06, hd + 1.3, 1.8, 0.12, 0.5, COL.walk, 0, [12, 0, 0, 0]);
  // porch roof on posts
  const pw = st.porch === 'wide' ? 4.6 : 2.6;
  for (const sx of [-1, 1]) { box(sx * (pw / 2 - 0.15), 1.25, hd + 1.0, 0.14, 2.3, 0.14, T); }
  if (st.porch === 'gable') { put('prism', 0, 2.42, hd + 0.62, 0, 0, 0, pw + 0.4, 0.6, 1.3, roof, [15, 0, 0, 0]); put('prism', 0, 2.42, hd + 1.28, 0, 0, 0, pw + 0.2, 0.55, 0.06, T); }
  else put('box', 0, 2.48, hd + 0.62, 0, 0.12, 0, pw + 0.4, 0.12, 1.4, roof, [15, 0, 0, 0]);
  box(0, 2.38, hd + 1.0, pw, 0.1, 0.12, T);
  // windows: two at the front (none over the garage), one each side, two at the back
  for (const lx of [-hw + 1.5, hw - 1.5]) { if (h.garage && lx > 0) continue; windowAt(lx, 1.7, hd + 0.01, 1.3, 1.1, st.sh); }
  for (const sx of [-1, 1]) { pushXf(sx * (hw + 0.01), 0, 0, sx * Math.PI / 2); windowAt(0, 1.7, 0, 1.1, 1.0, st.sh); box(0, 1.7, 0.02, 1.0, 0.9, 0.04, C('#9fb6c8')); popXf(); }
  pushXf(0, 0, -hd - 0.01, Math.PI); for (const lx of [-hw + 2, hw - 2]) { windowAt(lx, 1.7, 0, 1.2, 1.0, st.sh); box(lx, 1.7, 0.02, 1.1, 0.9, 0.04, C('#9fb6c8')); } popXf();
  // garage: panelled door, header, light
  if (h.garage) { const gx = hw - 2.0; box(gx, 1.2, hd + 0.01, 3.3, 2.5, 0.06, T); for (let k = 0; k < 4; k++) box(gx, 0.35 + k * 0.56, hd + 0.03, 3.0, 0.03, 0.02, C('#cfcac0')); sph(gx + 1.85, 2.4, hd + 0.1, 0.08, C('#fff2c4', 0.4)); }
  // porch light, house number, foundation shrubs and a flower bed
  sph(0.85, 2.0, hd + 0.12, 0.07, C('#fff2c4', 0.4)); box(-0.9, 2.0, hd + 0.04, 0.3, 0.14, 0.02, C('#2a2a2a'));
  // foundation shrubs: rounded, two-tone, clear of the door and the driveway side
  for (const lx of [-1.5, -2.6, -3.7]) { if (lx < -hw + 0.6) continue; put('sph', lx, 0.38, hd + 0.55, 0, 0, 0, 0.95, 0.72, 0.8, COL.leaf); put('sph', lx + 0.08, 0.52, hd + 0.5, 0, 0, 0, 0.7, 0.5, 0.6, COL.leaf2); }
  // flower bed under the left window: edged soil, stems with leaves, five-petal flowers in a few colours
  { const bx = -hw + 1.6, bz = hd + 1.15, cols = [C('#e9506a'), C('#f2c641'), C('#f4f0e6'), C('#9a6ad0'), C('#ef7a3a')];
    box(bx, 0.07, bz, 2.3, 0.14, 0.75, C('#5a3c26'), 0, [9, 0, 0, 0]); box(bx, 0.1, bz + 0.39, 2.4, 0.2, 0.06, COL.trim); box(bx, 0.1, bz - 0.39, 2.4, 0.2, 0.06, COL.trim);
    for (let i = 0; i < 9; i++) { const fx = bx - 1.0 + i * 0.25, fz = bz + ((i * 37) % 5 - 2) * 0.1, fh = 0.32 + ((i * 13) % 4) * 0.05, col = cols[(i + h.x * 3 | 0) % 5 < 0 ? 0 : (i + Math.abs(h.x * 3 | 0)) % 5];
      limb(fx, 0.12, fz, fx, fh, fz, 0.012, C('#4f8f3a')); put('sph', fx + 0.04, 0.2, fz, 0, 0, 0.6, 0.09, 0.03, 0.05, C('#5f9f45'));
      for (let p = 0; p < 5; p++) { const a = p / 5 * TAU; put('sph', fx + Math.sin(a) * 0.04, fh, fz + Math.cos(a) * 0.04, 0, 0, 0, 0.06, 0.025, 0.06, col); } sph(fx, fh + 0.01, fz, 0.022, C('#f2c641')); } }
  popXf();
}
// cars: a body with rounded ends, a cabin with raked glass, wheels in arches, lights, bumpers, mirrors
function buildStatic() {
  prismGeo();
  for (const p of PRIMS) { SET.room[p].clear(); SET.stat[p].clear(); }
  TGT = SET.room;
  box(0, -0.05, 0, 320, 0.1, 320, COL.grass, 0, [8, 0, 0, 0]);
  TGT = SET.stat;
  // the court: entrance road from the south and the turning circle
  box(0, 0.02, 49, 9, 0.04, 92, COL.asph, 0, [10, 0, 0, 0]);   // the entrance road: from inside the circle out of the neighbourhood
  put('cyl', 0, 0.02, -6, 0, 0, 0, 22, 0.04, 22, COL.asph, [10, 0, 0, 0]);
  put('cyl', 0, 0.035, -6, 0, 0, 0, 4.2, 0.07, 4.2, COL.grass, [8, 0, 0, 0]); cyl(0, 0.2, -6, 0.5, 0.3, COL.curb);
  for (let i = 0; i < 40; i++) { const a = i / 40 * TAU; if (Math.abs(Math.sin(a) * 11.2) < 4.6 && Math.cos(a) > 0) continue; put('box', Math.sin(a) * 11.2, 0.08, -6 + Math.cos(a) * 11.2, a, 0, 0, 1.8, 0.16, 0.25, COL.curb); }
  for (const sx of [-1, 1]) box(sx * 4.6, 0.08, 50, 0.25, 0.16, 90, COL.curb);   // kerbs along the entrance road
  // sidewalks: 1.4 m wide, along both sides of the entrance road and all the way round the turning circle (driveways cross them)
  for (const s of [-1, 1]) box(s * 5.35, 0.05, 50.5, 1.4, 0.1, 88.6, COL.walk, 0, [12, 0, 0, 0]);
  for (let i = 0; i < 72; i++) { const a = (i + 0.5) / 72 * TAU, x = Math.sin(a) * 12.0, z = -6 + Math.cos(a) * 12.0; if (Math.abs(x) < 4.7 && z > 0) continue; put('box', x, 0.05, z, a, 0, 0, 1.08, 0.1, 1.4, COL.walk, [12, 0, 0, 0]); }
  for (let z = 12; z < 94; z += 3) box(0, 0.045, z, 0.14, 0.01, 1.5, C('#e8d98a'));
  // houses: walls, roofs, door, driveways
  for (const k in HOUSES) { const h = HOUSES[k]; drawHouseShell(h);
    // the driveway runs all the way out to the kerb; a front walk joins the door to it
    const L = h.kerb - h.d / 2 + 0.4, [dx, dz] = toWorld(h, h.drive, h.d / 2 + L / 2); put('box', dx, 0.03, dz, h.ang, 0, 0, 3.0, 0.04, L, COL.walk, [12, 0, 0, 0]);
    const [wx, wz] = toWorld(h, h.drive / 2 - 0.2, h.d / 2 + 1.9); put('box', wx, 0.032, wz, h.ang, 0, 0, h.drive - 0.6, 0.04, 1.1, COL.walk, [12, 0, 0, 0]);
    const [px, pz] = toWorld(h, 0, h.d / 2 + 1.1); put('box', px, 0.032, pz, h.ang, 0, 0, 1.1, 0.04, 1.6, COL.walk, [12, 0, 0, 0]); }
  // picket fences on two front lawns
  for (const hk of ['kow', 'aber']) { const h = HOUSES[hk]; for (let i = 0; i <= 14; i++) { const lx = -h.w / 2 + i * (h.w / 14); if (lx > h.drive - 1.9) continue; const [px, pz] = toWorld(h, lx, h.d / 2 + 4.2); put('box', px, 0.45, pz, h.ang, 0, 0, 0.09, 0.9, 0.04, COL.trim); cone(px, 0.95, pz, 0.05, 0.1, COL.trim); } { const a = -h.w / 2, b = h.drive - 1.9, [px, pz] = toWorld(h, (a + b) / 2, h.d / 2 + 4.2); for (const y of [0.6, 0.3]) put('box', px, y, pz, h.ang, 0, 0, b - a, 0.06, 0.03, COL.trim); } }
  // mailboxes
  for (const k in HOUSES) { const h = HOUSES[k], [mx, mz] = toWorld(h, h.drive - 2.0, h.kerb - 0.5); cyl(mx, 0.55, mz, 0.04, 1.1, C('#3a3a3a')); box(mx, 1.15, mz, 0.25, 0.25, 0.45, pick([C('#2f5f9a'), C('#2a2a2a'), C('#9a2f2f')])); }
  // cars
  for (const [x, z, a, c, k] of CARS) drawCar(x, z, a, c, k);
  // poles: post, crossarm, insulators, transformers
  for (const p of POLES) {
    put('cyl', p.x, p.top / 2, p.z, 0, 0, 0, 0.28, p.top, 0.28, COL.pole, [17, 0, 0, 0]);
    box(p.x, p.top - 0.3, p.z, 1.6, 0.12, 0.12, COL.pole, p.armA || 0);
    for (const s of [-0.65, 0.65]) cyl(p.x + Math.cos(p.armA || 0) * s, p.top - 0.15, p.z - Math.sin(p.armA || 0) * s, 0.05, 0.18, C('#8fb0c0'));
    if (p.xf) { cyl(p.x + 0.35, p.top - 1.4, p.z + 0.1, 0.28, 0.8, C('#8a9096')); cyl(p.x + 0.35, p.top - 0.98, p.z + 0.1, 0.3, 0.05, C('#6a7076')); }
  }
  // fences and the Shah back yard: pen, picnic table, grill (drawn dynamic when it matters)
  for (let z = 4.5; z <= 12.5; z += 1.0) box(26, 0.55, z, 0.08, 1.1, 0.08, C('#e8e2d4'));
  for (let x = 17.5; x <= 26; x += 1.0) box(x, 0.55, 12.5, 0.08, 1.1, 0.08, C('#e8e2d4'));
  box(26, 0.9, 8.5, 0.04, 0.06, 8, C('#e8e2d4')); box(21.75, 0.9, 12.5, 8.5, 0.06, 0.04, C('#e8e2d4'));
  // hedges and far trees
  for (let i = 0; i < 30; i++) { const a = i / 30 * TAU; if (Math.abs(Math.sin(a) * 40) < 9 && Math.cos(a) > 0) continue; sph(Math.sin(a) * 40, 1.6, -4 + Math.cos(a) * 40, 4.5 + (i % 3), i % 2 ? COL.leaf : COL.leaf2, 0.8); }
  for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; const x = Math.sin(a) * 52, z = -4 + Math.cos(a) * 52; if (Math.abs(x) < 9 && z > 0) continue; cartoonTree(x, 0, z, { h: 3.6, r: 0.4, crown: 3.2, bark: COL.bark, leaf: COL.leaf, leaf2: COL.leaf2, seed: i + 40 }); if (0) sph(x, 6, z, 4, i % 2 ? COL.leaf : COL.leaf2); }
  TGT = SET.dyn;
}
function drawTrees() {
  for (const t of TREES) {
    const k = NIGHT ? 0.55 : 1;
    cartoonTree(t.x, 0, t.z, { h: t.top, r: t.r, crown: t.canopy * 1.25, bark: COL.bark, leaf: shade(COL.leaf, k), leaf2: shade(COL.leaf2, k), seed: TREES.indexOf(t) + 1, straight: true });
    if (t.big) { put('sph', t.x, HOLLOW_Y, t.z + t.r - 0.02, 0, 0, 0, 0.28, 0.36, 0.12, C('#1e140c')); }
  }
}
let NIGHT = false;
function setSky(kind) {
  NIGHT = kind === 'night';
  if (kind === 'night') { setLightDir(-0.3, 0.8, 0.5); LIGHT.key = [0.18, 0.22, 0.38]; LIGHT.sky = [0.12, 0.14, 0.26]; LIGHT.gnd = [0.06, 0.06, 0.1]; LIGHT.fog = [0.08, 0.1, 0.18, 0.012]; LIGHT.bg = [0.05, 0.07, 0.15]; }
  else if (kind === 'dusk') { setLightDir(-0.7, 0.35, 0.3); LIGHT.key = [1.0, 0.7, 0.5]; LIGHT.sky = [0.34, 0.34, 0.48]; LIGHT.gnd = [0.24, 0.2, 0.18]; LIGHT.fog = [0.86, 0.66, 0.56, 0.009]; LIGHT.bg = [0.86, 0.6, 0.5]; }
  else { setLightDir(0.45, 0.75, 0.35); LIGHT.key = [0.95, 0.88, 0.76]; LIGHT.sky = [0.42, 0.48, 0.58]; LIGHT.gnd = [0.28, 0.27, 0.2]; LIGHT.fog = [0.74, 0.84, 0.94, 0.007]; LIGHT.bg = [0.56, 0.74, 0.94]; }
  LIGHT.ext = 12; LIGHT.inkFar = 34; CAM.far = 140; CAM.near = 0.12;
}

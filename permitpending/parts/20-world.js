// ---------- Permit Pending: Fennick Falls (terrain, creek, buildings) ----------
// x east, z south. The creek runs north to south through town; Main Street crosses it on a bridge at z = 2,
// the park path crosses on an earth berm with a culvert at z = -14.
const GAME_KEY = 'permitpending';
const MAP = { x0: -32, x1: 32, z0: -32, z1: 32 };
const creekX = z => 1.4 * Math.sin(z * 0.075) + 0.6 * Math.sin(z * 0.21 + 1);
const BED = z => -0.92 - z * 0.004;
const GR = 0.5;   // town ground level; the creek bed is about 1.4 m below it
const CULVERT = { z: -14, top: 0.35 };
const COUNTY = { z: 31.4 };   // the county road crosses the creek on a culvert berm at z = ±31.4 (where the creek comes in and goes out)
const BRIDGE = { z: 2, deck: 0.72 };   // the deck sits just above the street; its beams hang to about bank height
const ROAD = { z0: -0.2, z1: 4.2 };
const SQUARE = { x0: -18, x1: -6, z0: 8, z1: 18 };
const PWYARD = { x0: 8, x1: 18, z0: 16, z1: 25 };
const MEADOW = { x0: -15, x1: -5, z0: -22, z1: -12 };
const POOL = { x0: 10, x1: 16, z0: -12, z1: -6, level: GR + 0.05, floor: GR - 1.25, rim: GR + 0.22 };
function boxK(x, z, b, e) { return smooth(b.x0 - e, b.x0 + e, x) * (1 - smooth(b.x1 - e, b.x1 + e, x)) * smooth(b.z0 - e, b.z0 + e, z) * (1 - smooth(b.z1 - e, b.z1 + e, z)); }
// houses face whichever road is nearest (Main Street or the county road) and have a front path out to it
const houseRoadZ = (x, z) => { const c = [z < 2 ? -1.2 : 5.2, -COUNTY.z + 2.0, COUNTY.z - 2.0]; let b = c[0]; for (const t of c) if (Math.abs(t - z) < Math.abs(b - z)) b = t; return b; };
const houseFace = (x, z) => houseRoadZ(x, z) > z ? 1 : -1;
// a paved strip from (x0,z0) to (x1,z1) laid over the ground
function pavePath(x0, z0, x1, z1, w, col, mat = 12) { const L = d2(x0, z0, x1, z1), n = Math.max(1, Math.ceil(L / 1.0)), a = Math.atan2(x1 - x0, z1 - z0); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, x = lerp(x0, x1, t), z = lerp(z0, z1, t); put('box', x, terrH(x, z) + 0.04, z, a, 0, 0, w, 0.06, L / n + 0.04, col, [mat, 0, 0, 0]); } }
function terrBase(x, z) {
  let h = GR;
  h -= 0.75 * boxK(x, z, MEADOW, 1.6);
  h -= 0.6 * boxK(x, z, SQUARE, 0.8);
  h -= 0.6 * boxK(x, z, PWYARD, 0.8);
  h += 0.9 * smooth(22, 34, Math.abs(x)) + 0.6 * smooth(24, 36, Math.abs(z)) + 0.12 * Math.sin(x * 0.31 + z * 0.17) * smooth(18, 26, Math.abs(x));
  // rolling country beyond the town
  const far = Math.max(Math.abs(x), Math.abs(z)); h += smooth(40, 72, far) * (1.6 + 0.9 * Math.sin(x * 0.07 + z * 0.05) + 0.5 * Math.sin(x * 0.13 - z * 0.11));
  // Main Street and the county road (it crosses the creek at both ends of town), each on a flat embankment
  const rz = Math.abs(z - 2); if (rz < 3) h = lerp(h, GR + 0.12, 1 - smooth(2.2, 3.0, rz));
  const cr = Math.abs(Math.abs(z) - COUNTY.z); if (cr < 3) h = lerp(h, GR + 0.12, 1 - smooth(2.2, 3.2, cr));
  return h;
}
function terrH(x, z) {
  let h = terrBase(x, z);
  const dx = Math.abs(x - creekX(z)), ch = 1 - smooth(1.3, 3.1, dx);
  h = lerp(h, BED(z), ch);
  // the culvert berm across the creek
  // in the channel the berm ends in a steep face hidden inside the concrete headwalls (so the pipe mouths are open); on the banks it slopes off
  { const cz = Math.abs(Math.abs(z) - COUNTY.z); if (cz < 1.6 && dx < 4.2) { const c2 = 1 - smooth(2.0, 3.5, dx); h = Math.max(h, lerp(GR + 0.12, h, smooth(lerp(1.1, 0.95, c2), lerp(1.6, 1.25, c2), cz))); } }
  const bz = Math.abs(z - CULVERT.z); if (bz < 1.8 && dx < 4) { const c2 = 1 - smooth(2.0, 3.3, dx); h = Math.max(h, lerp(CULVERT.top, h, smooth(lerp(1.0, 0.9, c2), lerp(1.8, 1.3, c2), bz))); }
  return h;
}
// creek segments: one per metre of z (index 0 = z -32)
const NSEG = 65, SEG = [];
for (let i = 0; i < NSEG; i++) { const z = -32 + i; SEG.push({ i, z, x: creekX(z), bed: BED(z), crest: -99, seal: 0, items: [], logs: 0, W: BED(z) + 0.3, target: BED(z) + 0.3 }); }
const segAt = z => clamp(Math.round(z + 32), 0, NSEG - 1);
const CULVERT_SEG = segAt(CULVERT.z), BRIDGE_SEG = segAt(BRIDGE.z);

// ---------- solids (buildings, trunks, rims) ----------
const SOLIDS = [];
const solid = (x0, x1, z0, z1, top, o = {}) => { const s = Object.assign({ x0, x1, z0, z1, top, base: 0 }, o); SOLIDS.push(s); return s; };
const SHOPS = [
  { x0: -28, x1: -23.4, z0: -9, z1: -1.6, h: 5.8, col: '#c96f4a', sign: 'HARDWARE', mat: 18 },
  { x0: -23.2, x1: -18.6, z0: -9, z1: -1.6, h: 5.4, col: '#5f8fb0', sign: 'BAKERY', mat: 14 },
  { x0: -18.4, x1: -13.8, z0: -9, z1: -1.6, h: 6.4, col: '#d8b45a', sign: 'BOOKS', mat: 14 },
  { x0: -13.6, x1: -9.2, z0: -9, z1: -1.6, h: 5.6, col: '#8f5a7a', sign: 'DINER', mat: 18 }
];
const HALL = { x0: -30, x1: -21, z0: 8, z1: 18, h: 7 };
const PWSHED = { x0: 12, x1: 18.5, z0: 21.5, z1: 27 };
const HOUSES = [[24, -22, 0.3], [25, -10, -0.2], [-26, 24, 0.2], [24, 10, 0.1], [-27, -22, -0.3], [-11, 25.2, 0]];
const DINER = { x0: 5, x1: 12, z0: 6.2, z1: 11 };
function buildSolids() {
  SOLIDS.length = 0;
  for (const s of SHOPS) solid(s.x0, s.x1, s.z0, s.z1, s.h, { bld: true });
  solid(HALL.x0, HALL.x1, HALL.z0, HALL.z1, HALL.h, { bld: true });
  solid(PWSHED.x0, PWSHED.x1, PWSHED.z0, PWSHED.z1, 4, { bld: true });
  solid(DINER.x0, DINER.x1, DINER.z0, DINER.z1, 3.6, { bld: true });
  for (const [x, z] of HOUSES) solid(x - 3, x + 3, z - 3, z + 3, 4.5, { bld: true });
  // pool rim (low: Gus can step over it; climbing out of the water needs a hop)
  const P = POOL, t = 0.3;
  solid(P.x0 - t, P.x1 + t, P.z0 - t, P.z0, P.rim, { rim: true }); solid(P.x0 - t, P.x1 + t, P.z1, P.z1 + t, P.rim, { rim: true });
  solid(P.x0 - t, P.x0, P.z0, P.z1, P.rim, { rim: true }); solid(P.x1, P.x1 + t, P.z0, P.z1, P.rim, { rim: true });
  // gazebo posts
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, x = -12 + Math.sin(a) * 2.2, z = 13 + Math.cos(a) * 2.2; solid(x - 0.12, x + 0.12, z - 0.12, z + 0.12, 2.6, { post: true }); }
  solid(-14.3, -9.7, 10.7, 15.3, GR - 0.3, { gazebo: true, base: 0 });
  // public works truck
  solid(7.9, 12.1, 18.15, 20.05, GR + 1.3, { truck: true });
}
// tree trunks are added by the sim (they can fall)
function supportAt(x, z, y, step = 0.32) {
  let top = terrH(x, z);
  for (const s of SOLIDS) if (x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1 && s.top <= y + step && s.top > top) top = s.top;
  // bridge deck
  const bx = creekX(BRIDGE.z); if (Math.abs(x - bx) < 3.4 && z > ROAD.z0 + 0.3 && z < ROAD.z1 - 0.3 && BRIDGE.deck <= y + step) top = Math.max(top, BRIDGE.deck);
  if (x > POOL.x0 && x < POOL.x1 && z > POOL.z0 && z < POOL.z1) top = POOL.floor;
  return top;
}
function collideCircle(p, r, y, step = 0.32, extra) {
  const list = extra ? SOLIDS.concat(extra) : SOLIDS;
  for (const s of list) {
    if (s.top <= y + step || s.dead) continue;
    if (s.base > y + 0.4) continue;
    const cx = clamp(p.x, s.x0, s.x1), cz = clamp(p.z, s.z0, s.z1), dx = p.x - cx, dz = p.z - cz, d = hyp(dx, dz);
    if (d < r) {
      if (d > 1e-5) { p.x = cx + dx / d * r; p.z = cz + dz / d * r; }
      else { const l = p.x - s.x0, rr2 = s.x1 - p.x, t = p.z - s.z0, b = s.z1 - p.z, m = Math.min(l, rr2, t, b); if (m === l) p.x = s.x0 - r; else if (m === rr2) p.x = s.x1 + r; else if (m === t) p.z = s.z0 - r; else p.z = s.z1 + r; }
    }
  }
  p.x = clamp(p.x, MAP.x0 + 1, MAP.x1 - 1); p.z = clamp(p.z, MAP.z0 + 1, MAP.z1 - 1);
}
// people walk around buildings and do not wade the creek except on the bridge and the berm
function humanCollide(h) {
  if (h.noCollide) return;
  const p = { x: h.x, z: h.z };
  for (const s of SOLIDS) { if (s.rim || s.gazebo || s.dead) continue; const cx = clamp(p.x, s.x0, s.x1), cz = clamp(p.z, s.z0, s.z1), dx = p.x - cx, dz = p.z - cz, d = hyp(dx, dz); if (d < 0.3 && d > 1e-5) { p.x = cx + dx / d * 0.3; p.z = cz + dz / d * 0.3; } }
  h.x = clamp(p.x, MAP.x0 + 1, MAP.x1 - 1); h.z = clamp(p.z, MAP.z0 + 1, MAP.z1 - 1);
  h.y = groundHuman(h.x, h.z);
}
const groundHuman = (x, z) => onBridge(x, z) ? Math.max(BRIDGE.deck, terrH(x, z)) : terrH(x, z);
const onBridge = (x, z) => Math.abs(x - creekX(BRIDGE.z)) < 3.4 && z > ROAD.z0 && z < ROAD.z1;
function losClear(ax, az, bx, bz) {
  const n = Math.ceil(d2(ax, az, bx, bz) / 0.6);
  for (let i = 1; i < n; i++) { const t = i / n, x = lerp(ax, bx, t), z = lerp(az, bz, t); for (const s of SOLIDS) if (s.bld && x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1) return false; }
  return true;
}
const CAMBOX = [];
function buildNav() {
  navBuild(MAP.x0, MAP.z0, MAP.x1, MAP.z1, 0.6, (x, z) => {
    for (const s of SOLIDS) { if (s.rim || s.gazebo) continue; if (x > s.x0 - 0.35 && x < s.x1 + 0.35 && z > s.z0 - 0.35 && z < s.z1 + 0.35) return true; }
    if (x > POOL.x0 - 0.1 && x < POOL.x1 + 0.1 && z > POOL.z0 - 0.1 && z < POOL.z1 + 0.1) return true;
    const dx = Math.abs(x - creekX(z)); if (dx < 2.6 && !onBridge(x, z) && Math.abs(z - CULVERT.z) > 0.55) return true;   // the berm top is flat only within about 0.9 m of its centre line
    return false;
  });
  CAMBOX.length = 0; for (const s of SOLIDS) if (s.bld) CAMBOX.push({ x0: s.x0, x1: s.x1, y0: 0, y1: s.top, z0: s.z0, z1: s.z1 });
}

// ---------- terrain mesh ----------
function buildTerrain() {
  const N = 150, S = 150, x0 = -75, z0 = -75, st = S / N, P = [], I = [];
  const hAt = (x, z) => terrH(x, z);
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
    const x = x0 + i * st, z = z0 + j * st, h = hAt(x, z), e = 0.25;
    const nx = hAt(x - e, z) - hAt(x + e, z), nz = hAt(x, z - e) - hAt(x, z + e), ny = 2 * e, nl = hyp(nx, ny, nz);
    const dx = Math.abs(x - creekX(z)), bank = 1 - smooth(1.6, 3.4, dx), slope = 1 - ny / nl;
    const dirt = clamp(bank * 0.9 + slope * 3 + (Math.abs(z - CULVERT.z) < 1.6 && dx < 4 ? 0.7 : 0), 0, 1), mud = clamp((1 - smooth(1.0, 1.9, dx)) * 0.85, 0, 1);
    P.push(x, h, z, nx / nl, ny / nl, nz / nl, dirt, mud);
  }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i; I.push(a, a + N + 1, a + 1, a + 1, a + N + 1, a + N + 2); }
  addGeo('terrain', P, I);
}
const COL = {
  asph: C('#5d6066'), walk: C('#c9c4b8'), line: C('#efe7c8'), brick: C('#a85a44'), trim: C('#efe9dc'), roof: C('#5b4a46'), glass: C('#6f97b8'),
  deck: C('#9a7a5a'), rail: C('#6a6f78'), pool: C('#7fd0e6'), tile: C('#e6ebee'), bark: C('#8a7a62'), birch: C('#e8e4da'), leaf: C('#6c9e45'), leaf2: C('#8bb84f'), aspen: C('#b9c95a'),
  hiVis: C('#d6e84a'), cone: C('#ef7a2a'), white: C('#f4f2ec')
};
function buildStatic() {
  prismGeo();
  for (const p of PRIMS) { SET.room[p].clear(); SET.stat[p].clear(); }
  TGT = SET.room;
  put('terrain', 0, 0, 0, 0, 0, 0, 1, 1, 1, [1, 1, 1, 0], [13, 0, 0, 0]);
  box(0, -2.6, 0, 200, 0.2, 200, shade(C('#6c9e45'), 0.85), 0, [8, 0, 0, 0]);
  TGT = SET.stat;
  // Main Street (two halves either side of the bridge), sidewalks, centre line
  const bx = creekX(BRIDGE.z);
  pushXf(0, GR, 0, 0);
  for (const [xa, xb] of [[-76, bx - 3.4], [bx + 3.4, 76]]) {
    box((xa + xb) / 2, 0.12, 2, xb - xa, 0.06, 4.0, COL.asph, 0, [10, 0, 0, 0]);
    // sidewalks in town only, with a kerb ramp at each end
    const wa = Math.max(xa, -33), wb = Math.min(xb, 33);
    box((wa + wb) / 2, 0.16, -0.6, wb - wa, 0.12, 1.2, COL.walk, 0, [12, 0, 0, 0]); box((wa + wb) / 2, 0.16, 4.6, wb - wa, 0.12, 1.2, COL.walk, 0, [12, 0, 0, 0]);
    for (let x = xa + 1; x < xb - 1; x += 3) box(x, 0.155, 2, 1.6, 0.01, 0.12, COL.line);
  }
  // the county road along both ends of town
  for (const sz of [-1, 1]) {
    const z = sz * COUNTY.z; box(0, 0.12, z, 152, 0.06, 4.0, COL.asph, 0, [10, 0, 0, 0]);
    for (let x = -74; x < 74; x += 3) box(x, 0.155, z, 1.6, 0.01, 0.12, COL.line);
    // white edge lines and a guard rail where it crosses the creek
    for (const e of [-1.85, 1.85]) box(0, 0.152, z + e, 152, 0.01, 0.08, COL.white);
    const cx = creekX(z); for (const e of [-2.3, 2.3]) { box(cx, 0.62, z + e, 7.0, 0.14, 0.06, COL.rail); for (let k = -3; k <= 3; k += 1.5) box(cx + k, 0.38, z + e, 0.1, 0.5, 0.1, C('#8a8f96')); }
  }
  popXf();
  // bridge
  box(bx, BRIDGE.deck - 0.08, 2, 6.8, 0.16, 4.6, COL.deck, 0, [16, 0, 0, 0]);
  box(bx, BRIDGE.deck - 0.3, 2, 6.8, 0.28, 0.3, C('#7a7a80'));
  for (const zz of [-0.15, 4.15]) { box(bx, BRIDGE.deck + 0.5, zz, 6.8, 0.06, 0.08, COL.rail); for (let x = -3.2; x <= 3.2; x += 0.8) box(bx + x, BRIDGE.deck + 0.25, zz, 0.06, 0.5, 0.06, COL.rail); }
  for (const s of [-1, 1]) box(bx + s * 3.6, GR - 0.2, 2, 0.6, 0.9, 4.6, C('#9a958c'));
  // the creek comes in under the county road at the north end and leaves under it at the south end: concrete box culverts
  for (const sz of [-1, 1]) {
    const zc = sz * COUNTY.z, cx = creekX(zc), bd = BED(zc), top = GR + 0.15, bot = bd - 0.2, ow = 1.25, oh = 1.05, con = C('#a9a59b');
    for (const face of [-1, 1]) {
      const zf = zc + face * 1.12;
      for (const xs of [-1, 1]) box(cx + xs * (ow + 3.5) / 2, (top + bot) / 2, zf, 3.5 - ow, top - bot, 0.45, con);
      box(cx, (top + bd + oh) / 2, zf, ow * 2 + 0.02, top - bd - oh, 0.45, con);
      box(cx, top + 0.05, zf, 7.2, 0.1, 0.55, shade(con, 0.92));
      box(cx, bd + oh / 2, zf - face * 0.1, ow * 2, oh, 0.2, C('#17171b'));   // the dark inside
      // wing walls angled out along the banks
      for (const xs of [-1, 1]) put('box', cx + xs * 3.6, (top + bot) / 2 - 0.2, zf + face * 0.8, xs * face * 0.6, 0, 0, 0.35, top - bot - 0.4, 1.8, con);
    }
  }
  // park path + culvert headwalls + sign post
  { const pz = x => CULVERT.z + Math.sin(x * 0.12) * 0.25 - 1.3 * smooth(4, 8, x) * (1 - smooth(19, 21, x)); const PC = C('#cdb98f');
    for (let x = -21.5; x < 20.4; x += 1.2) { const z = pz(x), a = Math.atan2(1.2, pz(x + 0.6) - pz(x - 0.6)); put('box', x, terrH(x, z) + 0.03, z, a, 0, 0, 1.6, 0.05, 1.3, PC, [12, 0, 0, 0]); }
    pavePath(-21.5, pz(-21.5), -21.5, -1.4, 1.3, PC); pavePath(20.4, pz(20.4), 20.4, -1.4, 1.3, PC); }
  // the town square: steps down from the Main Street sidewalk
  pavePath(-12, 5.2, -12, 6.6, 3.0, COL.walk);
  for (let i = 0; i < 4; i++) box(-12, GR - 0.35 - i * 0.15 + 0.15, 6.9 + i * 0.45, 3.0, 0.5 - i * 0.0, 0.5, COL.walk, 0, [12, 0, 0, 0]);
  // diner forecourt, Public Works driveway (down into the yard)
  pavePath((DINER.x0 + DINER.x1) / 2, 5.2, (DINER.x0 + DINER.x1) / 2, DINER.z0, DINER.x1 - DINER.x0 - 0.4, COL.walk);
  pavePath(14.6, 5.3, 14.6, 16.4, 3.0, C('#a8a296'), 9);
  const cvx = creekX(CULVERT.z);
  // headwalls: thick concrete faces from the creek bed to the path, with the pipe mouth open through them
  { const bd = BED(CULVERT.z), py = bd + 0.38, pr = 0.42, top = CULVERT.top + 0.06, bot = bd - 0.15, hw = 3.3, con = C('#a9a59b');
    for (const sd of [-1, 1]) {
      const zc = CULVERT.z + sd * 1.15;
      for (const xs of [-1, 1]) { const a = pr, b = hw; box(cvx + xs * (a + b) / 2, (top + bot) / 2, zc, b - a, top - bot, 0.5, con); }
      box(cvx, (top + py + pr) / 2, zc, pr * 2 + 0.02, top - (py + pr), 0.5, con);
      for (const xs of [-1, 1]) for (const ys of [-1, 1]) put('box', cvx + xs * pr * 0.8, py + ys * pr * 0.8, zc, 0, 0, 0, pr * 0.42, pr * 0.42, 0.5, con);   // fill the square hole's corners round the pipe
      box(cvx, top + 0.04, zc, hw * 2, 0.08, 0.6, shade(con, 0.92));
      // the pipe end: a galvanised rim and the dark inside
      put('cyl', cvx, py, CULVERT.z + sd * 1.42, 0, Math.PI / 2, 0, pr * 2, 0.08, pr * 2, C('#8a9096'));
      put('cyl', cvx, py, CULVERT.z + sd * 1.465, 0, Math.PI / 2, 0, pr * 1.7, 0.01, pr * 1.7, C('#16161a'));
    }
    put('cyl', cvx, py, CULVERT.z, 0, Math.PI / 2, 0, pr * 1.9, 2.8, pr * 1.9, C('#16161a'));
  }
  // town square (sunken: floor at GR - 0.6): paving, gazebo, lamp posts
  pushXf(0, GR - 0.6, 0, 0);
  box(-12, 0.02, 13, 12.4, 0.04, 10.4, C('#bdb3a3'), 0, [12, 0, 0, 0]);
  box(-12, 0.15, 13, 4.6, 0.3, 4.6, COL.white);
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; box(-12 + Math.sin(a) * 2.2, 1.6, 13 + Math.cos(a) * 2.2, 0.18, 2.6, 0.18, COL.white); }
  put('cone', -12, 3.4, 13, 0, 0, 0, 6.0, 1.3, 6.0, C('#4a6f8f')); sph(-12, 4.15, 13, 0.18, C('#d8b45a'));
  for (const [x, z] of [[-17, 9], [-7, 9], [-17, 17], [-7, 17]]) { cyl(x, 1.6, z, 0.06, 3.2, C('#2f3a44')); sph(x, 3.25, z, 0.22, C('#fff4c8', 0.6)); }
  popXf();
  pushXf(0, GR, 0, 0);
  // shops
  for (const s of SHOPS) {
    const cx = (s.x0 + s.x1) / 2, cz = (s.z0 + s.z1) / 2, w = s.x1 - s.x0, d = s.z1 - s.z0, fz = s.z1, col = C(s.col), dk = shade(col, 0.8), trim = COL.trim;
    box(cx, s.h / 2, cz, w, s.h, d, col, 0, [s.mat, 0, 0, 0]);
    // false front: the facade rises above the roof, with a cornice on brackets
    box(cx, s.h + 0.45, fz - 0.12, w, 0.9, 0.24, col, 0, [s.mat, 0, 0, 0]);
    box(cx, s.h + 0.95, fz - 0.05, w + 0.3, 0.16, 0.45, trim); box(cx, s.h + 0.82, fz + 0.02, w + 0.1, 0.1, 0.25, shade(trim, 0.9));
    for (let k = 0; k < 4; k++) box(s.x0 + 0.3 + k * (w - 0.6) / 3, s.h + 0.68, fz + 0.06, 0.14, 0.24, 0.2, trim);
    box(cx, s.h / 2, cz, w, s.h, d, col, 0, [s.mat, 0, 0, 0]);
    box(cx, s.h + 0.04, cz - 0.1, w - 0.1, 0.08, d - 0.3, COL.roof);   // the real (flat) roof behind
    // shopfront: kick plate, framed window with a mullion, recessed door at one side
    const dx = cx + (s.sign === 'BOOKS' || s.sign === 'HARDWARE' ? -1 : 1) * (w / 2 - 0.85), ww = w - 2.3, wx = cx - Math.sign(dx - cx) * 0.65;
    box(wx, 0.35, fz + 0.04, ww, 0.6, 0.08, dk);
    box(wx, 1.45, fz + 0.03, ww, 1.6, 0.05, COL.glass);
    for (const [fx, fy, fw, fh] of [[wx, 0.67, ww + 0.16, 0.08], [wx, 2.27, ww + 0.16, 0.1], [wx - ww / 2, 1.45, 0.1, 1.7], [wx + ww / 2, 1.45, 0.1, 1.7], [wx, 1.45, 0.06, 1.6]]) box(fx, fy, fz + 0.07, fw, fh, 0.06, trim);
    box(dx, 1.1, fz - 0.05, 0.95, 2.2, 0.12, shade(col, 0.55));   // recess
    box(dx, 1.08, fz + 0.0, 0.85, 2.05, 0.05, C('#5a3e2c')); box(dx, 1.45, fz + 0.03, 0.55, 0.7, 0.03, COL.glass); sph(dx + 0.3, 1.05, fz + 0.06, 0.035, C('#d8b45a'));
    for (const [fx, fy, fw, fh] of [[dx, 2.24, 1.1, 0.1], [dx - 0.52, 1.1, 0.08, 2.25], [dx + 0.52, 1.1, 0.08, 2.25]]) box(fx, fy, fz + 0.06, fw, fh, 0.06, trim);
    // striped awning, sloped, with a scalloped valance
    const aw = w - 0.3, n = Math.max(4, Math.round(aw / 0.45));
    for (let k = 0; k < n; k++) { const x = s.x0 + 0.15 + (k + 0.5) * aw / n, c2 = k % 2 ? C('#f4efe2') : C('#d24f4f'); put('box', x, 2.62, fz + 0.42, 0, -0.42, 0, aw / n + 0.005, 0.05, 0.95, c2); put('sph', x, 2.42, fz + 0.86, 0, 0, 0, aw / n * 0.98, 0.12, 0.05, c2); }
    signBoard(cx, 3.25, fz + 0.04, 0, w - 1.0, 0.55, ATLAS.rects['sign_' + s.sign], trim);
    // upper windows with frames and sills
    for (let k = 0; k < 2; k++) { const x = cx - w * 0.25 + k * w * 0.5, y = s.h - 1.15; box(x, y, fz + 0.02, 0.95, 1.05, 0.05, COL.glass); box(x, y - 0.6, fz + 0.08, 1.15, 0.08, 0.16, trim); box(x, y + 0.58, fz + 0.05, 1.1, 0.1, 0.08, trim); for (const sx of [-1, 1]) box(x + sx * 0.52, y, fz + 0.05, 0.08, 1.1, 0.08, trim); box(x, y, fz + 0.05, 0.05, 1.0, 0.06, trim); }
  }
  // town hall
  { const H = HALL, cx = (H.x0 + H.x1) / 2, cz = (H.z0 + H.z1) / 2, W = H.x1 - H.x0, D = H.z1 - H.z0, wall = C('#d9cfbd'), T = COL.white;
    box(cx, H.h / 2, cz, W, H.h, D, wall, 0, [18, 0, 0, 0]);
    box(cx, H.h + 0.1, cz, W + 0.3, 0.2, D + 0.3, T);
    put('prism', cx, H.h + 0.2, cz, 0, 0, 0, W + 0.5, 2.2, D + 0.5, COL.roof, [15, 0, 0, 0]);
    // cupola with a clock
    box(cx, H.h + 2.6, cz, 1.4, 1.2, 1.4, T); box(cx + 0.71, H.h + 2.6, cz, 0.02, 0.8, 0.8, C('#f6f2ea')); put('cyl', cx + 0.73, H.h + 2.6, cz, 0, 0, Math.PI / 2, 0.7, 0.02, 0.7, C('#2a2a2e')); put('cone', cx, H.h + 3.6, cz, 0, 0, 0, 1.8, 0.9, 1.8, C('#4a6f8f'));
    // portico: columns on a base, entablature, pediment, steps
    box(H.x1 + 0.7, 0.18, cz, 1.6, 0.36, D - 0.6, T);
    for (let i = 0; i < 5; i++) { const zz = H.z0 + 1.2 + i * 1.9; cyl(H.x1 + 0.9, 2.65, zz, 0.24, 4.6, T); box(H.x1 + 0.9, 0.45, zz, 0.6, 0.2, 0.6, T); box(H.x1 + 0.9, 4.95, zz, 0.6, 0.2, 0.6, T); }
    box(H.x1 + 0.75, 5.25, cz, 1.7, 0.5, D - 0.4, T);
    put('prism', H.x1 + 0.75, 5.5, cz, Math.PI / 2, 0, 0, D - 0.3, 1.3, 1.7, T);
    signBoard(H.x1 + 1.65, 5.25, cz, Math.PI / 2, 4.6, 0.42, ATLAS.rects.sign_HALL, T, 0.04);
    for (let k = 0; k < 3; k++) box(H.x1 + 1.75 + k * 0.4, 0.12 - k * 0.0, cz, 0.42, 0.36 - k * 0.12, D * 0.5 - k * 0.2, C('#cfc8bc'));
    // double door and tall windows on the front
    box(H.x1 + 0.03, 1.5, cz, 0.06, 2.6, 1.8, C('#5a3e2c')); box(H.x1 + 0.05, 1.5, cz, 0.06, 2.6, 0.06, C('#3a2a1e')); box(H.x1 + 0.06, 2.95, cz, 0.08, 0.2, 2.1, T);
    for (const dz of [-3.3, -1.9, 1.9, 3.3]) { box(H.x1 + 0.03, 3.4, cz + dz, 0.05, 2.2, 0.9, COL.glass); box(H.x1 + 0.06, 2.25, cz + dz, 0.12, 0.08, 1.1, T); box(H.x1 + 0.05, 4.55, cz + dz, 0.08, 0.12, 1.05, T); }
  }
  // diner across the street
  { const D = DINER, cx = (D.x0 + D.x1) / 2, cz = (D.z0 + D.z1) / 2, W = D.x1 - D.x0, Dd = D.z1 - D.z0, body = C('#e6d9b8'), red = C('#d24f4f'), chrome = C('#c9ced4');
    box(cx, 1.8, cz, W - 1.0, 3.6, Dd, body, 0, [14, 0, 0, 0]);
    for (const sx of [-1, 1]) cyl(cx + sx * (W / 2 - 0.5), 1.8, D.z0 + 0.5, 0.5, 3.6, body), cyl(cx + sx * (W / 2 - 0.5), 1.8, D.z1 - 0.5, 0.5, 3.6, body), box(cx + sx * (W / 2 - 0.5), 1.8, cz, 1.0, 3.6, Dd - 1.0, body, 0, [14, 0, 0, 0]);
    // red band and chrome strips all round (front face), roof cap
    box(cx, 0.55, D.z0 - 0.01, W - 1.0, 0.7, 0.04, red); box(cx, 0.95, D.z0 - 0.03, W - 1.0, 0.08, 0.04, chrome); box(cx, 3.05, D.z0 - 0.03, W - 1.0, 0.08, 0.04, chrome);
    box(cx, 3.72, cz, W + 0.1, 0.24, Dd + 0.1, red);
    // a row of windows and a door with a porthole
    for (let k = 0; k < 4; k++) { const x = D.x0 + 1.2 + k * 1.15; box(x, 2.0, D.z0 - 0.02, 1.05, 1.5, 0.03, chrome); box(x, 2.0, D.z0 - 0.045, 0.92, 1.36, 0.02, COL.glass); }
    const dx = D.x1 - 1.4; box(dx, 1.2, D.z0 - 0.03, 0.95, 2.2, 0.06, red); put('cyl', dx, 1.65, D.z0 - 0.07, 0, Math.PI / 2, 0, 0.42, 0.02, 0.42, COL.glass); box(dx, 2.38, D.z0 - 0.05, 1.15, 0.1, 0.06, chrome);
    signBoard(cx, 4.4, D.z0 + 0.6, Math.PI, 3.2, 0.7, ATLAS.rects.sign_EATS, red, 0.12); for (const sx of [-1, 1]) box(cx + sx * 1.2, 4.0, D.z0 + 0.66, 0.08, 0.6, 0.08, chrome);
  }
  // public works: yard gravel, shed, truck
  box(13, -0.58, 20.5, 10, 0.04, 9, C('#a8a296'), 0, [9, 0, 0, 0]);
  { const P = PWSHED, cx = (P.x0 + P.x1) / 2, cz = (P.z0 + P.z1) / 2, W = P.x1 - P.x0, D = P.z1 - P.z0, wall = C('#a7b0b8');
    box(cx, 1.7, cz, W, 4.6, D, wall, 0, [16, 0, 0, 0]);
    put('prism', cx, 4.0, cz, 0, 0, 0, W + 0.5, 1.4, D + 0.5, C('#7d878f'), [16, 0, 0, 0]); put('prism', cx, 4.02, P.z0 + 0.02, 0, 0, 0, W - 0.02, 1.36, 0.06, wall, [16, 0, 0, 0]);
    box(cx - 0.6, 1.1, P.z0 - 0.03, 3.4, 3.2, 0.06, C('#8b949c')); for (let k = 0; k < 10; k++) box(cx - 0.6, -0.4 + k * 0.32, P.z0 - 0.07, 3.4, 0.03, 0.03, shade(C('#8b949c'), 0.8));
    for (const sx of [-1, 1]) box(cx - 0.6 + sx * 1.78, 1.1, P.z0 - 0.06, 0.14, 3.3, 0.1, C('#f2c230')); box(cx - 0.6, 2.78, P.z0 - 0.06, 3.7, 0.14, 0.1, C('#f2c230'));
    box(P.x1 - 0.9, 0.55, P.z0 - 0.03, 0.9, 2.0, 0.06, C('#5a6670')); sph(P.x1 - 0.6, 0.55, P.z0 - 0.08, 0.04, C('#d8b45a'));
    signBoard(cx, 3.5, P.z0 - 0.05, Math.PI, 5.2, 0.65, ATLAS.rects.sign_PW, COL.trim); }
  pushXf(0, -0.6, 0, 0);
  // the Public Works pickup: white, an orange stripe, a light bar on the cab, cones in the bed
  drawCar(10, 19.1, -Math.PI / 2, '#f0f0ea', 'pickup');
  box(10, 0.62, 18.15, 3.6, 0.1, 0.02, C('#ef7a2a')); box(10, 0.62, 20.05, 3.6, 0.1, 0.02, C('#ef7a2a'));
  box(10.05, 1.62, 19.1, 0.22, 0.12, 1.1, C('#2a2a2e')); for (const sz of [-1, 1]) box(10.05, 1.7, 19.1 + sz * 0.35, 0.18, 0.08, 0.3, C('#ffa630', 0.9));
  for (const dz of [-0.4, 0.35]) { put('cone', 11.4, 0.98, 19.1 + dz, 0, 0, 0, 0.3, 0.5, 0.3, C('#ef7a2a')); box(11.4, 0.98, 19.1 + dz, 0.22, 0.05, 0.22, C('#f6f2ea')); }
  popXf();
  popXf();
  // pool: deck, basin, water handled per frame (it is part of the water pass), ladder, diving board, fence
  { const P = POOL, cxp = (P.x0 + P.x1) / 2, czp = (P.z0 + P.z1) / 2;
    for (const [x, z, w, d] of [[cxp, P.z0 - 1.15, P.x1 - P.x0 + 4, 2], [cxp, P.z1 + 1.15, P.x1 - P.x0 + 4, 2], [P.x0 - 1.15, czp, 2, P.z1 - P.z0 + 0.3], [P.x1 + 1.15, czp, 2, P.z1 - P.z0 + 0.3]]) box(x, GR + 0.08, z, w, 0.16, d, COL.tile, 0, [12, 0, 0, 0]);
    box((P.x0 + P.x1) / 2, P.floor - 0.05, (P.z0 + P.z1) / 2, P.x1 - P.x0, 0.1, P.z1 - P.z0, C('#a8dceb'));
    for (const [x, z, w, d] of [[(P.x0 + P.x1) / 2, P.z0 - 0.15, P.x1 - P.x0 + 0.6, 0.3], [(P.x0 + P.x1) / 2, P.z1 + 0.15, P.x1 - P.x0 + 0.6, 0.3], [P.x0 - 0.15, (P.z0 + P.z1) / 2, 0.3, P.z1 - P.z0], [P.x1 + 0.15, (P.z0 + P.z1) / 2, 0.3, P.z1 - P.z0]]) box(x, (P.rim + P.floor) / 2, z, w, P.rim - P.floor, d, COL.white);
    for (const [x, z, w, d] of [[(P.x0 + P.x1) / 2, P.z0 + 0.02, P.x1 - P.x0, 0.04], [(P.x0 + P.x1) / 2, P.z1 - 0.02, P.x1 - P.x0, 0.04], [P.x0 + 0.02, (P.z0 + P.z1) / 2, 0.04, P.z1 - P.z0], [P.x1 - 0.02, (P.z0 + P.z1) / 2, 0.04, P.z1 - P.z0]]) box(x, (P.level + P.floor) / 2, z, w, P.level - P.floor, d, C('#bfe6f2'));
    box(P.x1 - 0.6, GR + 0.45, P.z0 - 1.0, 0.5, 0.06, 2.2, C('#3f86c9')); box(P.x1 - 0.6, GR + 0.25, P.z0 - 2.0, 0.4, 0.4, 0.3, COL.white);
    for (let x = P.x0 - 2; x <= P.x1 + 2; x += 1.0) { box(x, GR + 0.65, P.z0 - 2, 0.04, 1.0, 0.04, COL.rail); box(x, GR + 0.65, P.z1 + 2, 0.04, 1.0, 0.04, COL.rail); }
    for (let z = P.z0 - 2; z <= P.z1 + 2; z += 1.0) box(P.x1 + 2, GR + 0.65, z, 0.04, 1.0, 0.04, COL.rail);
    box((P.x0 + P.x1) / 2, GR + 1.1, P.z0 - 2, P.x1 - P.x0 + 4, 0.04, 0.04, COL.rail); box((P.x0 + P.x1) / 2, GR + 1.1, P.z1 + 2, P.x1 - P.x0 + 4, 0.04, 0.04, COL.rail); box(P.x1 + 2, GR + 1.1, (P.z0 + P.z1) / 2, 0.04, 0.04, P.z1 - P.z0 + 4, COL.rail); }
  // houses
  for (const [x, z, a] of HOUSES) { const f = houseFace(x, z), ty = houseRoadZ(x, z); for (let zz = z + f * 3.1; f > 0 ? zz < ty : zz > ty; zz += f * 1.0) put('box', x, terrH(x, zz + f * 0.5) + 0.04, zz + f * 0.5, 0, 0, 0, 1.1, 0.06, 1.02, COL.walk, [12, 0, 0, 0]);
    pushXf(x, terrH(x, z), z, f > 0 ? 0 : Math.PI);
    { const wall = [C('#e9dfc8'), C('#cfdbe4'), C('#e4c9b8'), C('#d6e0c4')][Math.abs(Math.round(x + z)) % 4], T = COL.trim, R = COL.roof;
      box(0, 0.2, 0, 6.2, 0.4, 6.2, C('#9a958c'));   // foundation
      box(0, 1.95, 0, 6, 3.3, 6, wall, 0, [14, 0, 0, 0]);
      // gable roof: wall-coloured gable ends, overhanging roof, ridge cap, chimney
      put('prism', 0, 3.6, 0, Math.PI / 2, 0, 0, 6.0, 1.9, 5.98, wall, [14, 0, 0, 0]);
      put('prism', 0, 3.52, 0, Math.PI / 2, 0, 0, 6.9, 2.15, 6.6, R, [15, 0, 0, 0]);
      box(0, 5.68, 0, 6.7, 0.1, 0.18, shade(R, 0.85)); box(1.7, 5.1, -1.2, 0.6, 1.8, 0.6, C('#a85a44'), 0, [18, 0, 0, 0]); box(1.7, 6.02, -1.2, 0.72, 0.1, 0.72, C('#8a8a86'));
      // front door with a little gable porch and steps
      box(0, 1.45, 3.03, 1.0, 2.1, 0.06, C('#7a5a3c')); sph(0.35, 1.45, 3.08, 0.04, C('#d8b45a')); for (const sx of [-1, 1]) box(sx * 0.56, 1.5, 3.05, 0.1, 2.25, 0.08, T); box(0, 2.6, 3.05, 1.22, 0.12, 0.08, T);
      put('prism', 0, 2.75, 3.45, 0, 0, 0, 1.9, 0.55, 0.95, R, [15, 0, 0, 0]); for (let k = 0; k < 2; k++) box(0, 0.12 + k * 0.14, 3.35 + 0.25 * (1 - k), 1.4, 0.14, 0.5 - k * 0.25, C('#b8b4aa'));
      // windows with frames, sills and shutters (front and sides)
      const win = (wx, wz, ry) => { pushXf(wx, 2.15, wz, ry); box(0, 0, 0.02, 1.0, 1.1, 0.05, COL.glass); box(0, -0.6, 0.06, 1.2, 0.08, 0.14, T); box(0, 0.6, 0.05, 1.1, 0.1, 0.07, T); for (const sx of [-1, 1]) { box(sx * 0.53, 0, 0.05, 0.08, 1.16, 0.07, T); box(sx * 0.8, 0, 0.04, 0.38, 1.15, 0.04, shade(wall, 0.62)); } box(0, 0, 0.05, 0.05, 1.05, 0.05, T); popXf(); };
      win(-1.9, 3.01, 0); win(1.9, 3.01, 0); win(3.01, 0, Math.PI / 2); win(-3.01, 0, -Math.PI / 2);
      for (const sx of [-1, 1]) box(sx * 3.02, 1.95, 3.02, 0.12, 3.3, 0.12, T); }
    popXf(); }
  // decorative oaks (too big to gnaw)
  for (const [x, z, s] of [[-24, -14, 1.2], [-20, 24, 1.1], [17, -21, 1.0], [29, -3, 1.1], [-4, 22, 1.0], [18, 12, 0.9], [-30, -12, 1.0], [6, -24, 1.1]]) { const y = terrH(x, z); cartoonTree(x, y, z, { h: 2.6 * s, r: 0.3 * s, crown: 1.8 * s, bark: COL.bark, leaf: COL.leaf, leaf2: COL.leaf2, seed: Math.round(x * 7 + z * 13) }); }
  // backdrop hills
  for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; sph(Math.sin(a) * 96, -2, Math.cos(a) * 96, 20 + (i % 3) * 4, i % 2 ? shade(COL.leaf, 0.9) : shade(COL.leaf2, 0.85), 0.6); }
  TGT = SET.dyn;
}
function buildAtlas() {
  const sign = (name, txt, bg, fg, w = 256, h = 64) => atlasRect('sign_' + name, w, h, (c, W, H) => { c.fillStyle = bg; c.fillRect(0, 0, W, H); c.strokeStyle = fg; c.lineWidth = 3; c.strokeRect(5, 5, W - 10, H - 10); c.fillStyle = fg; fitText(c, txt, W, H, Math.round(H * 0.56)); });
  for (const s of SHOPS) sign(s.sign, s.sign, '#f4efe2', '#2a2a2e');
  sign('HALL', 'TOWN HALL', '#efe9dc', '#2f3a44'); sign('EATS', 'EATS', '#d24f4f', '#fff6dc'); sign('PW', 'FENNICK FALLS PUBLIC WORKS', '#2f6fa8', '#ffffff', 512, 64);
  sign('NOBEAV', 'NO BEAVERS', '#ffffff', '#c2552a', 320, 112); sign('RIBBON', 'GRAND OPENING', '#ffffff', '#c2552a');
  sign('ARBOR', 'ARBOR DAY', '#3f8f5a', '#ffffff'); sign('HEARING', 'COUNCIL HEARING 5 PM', '#2f3a44', '#ffffff', 512, 64); sign('POOL', 'NO RUNNING', '#3f86c9', '#ffffff');
}
function setSky(kind) {
  if (kind === 'dawn') { setLightDir(0.7, 0.45, -0.3); LIGHT.key = [1.0, 0.82, 0.66]; LIGHT.sky = [0.38, 0.42, 0.55]; LIGHT.gnd = [0.26, 0.24, 0.2]; LIGHT.fog = [0.86, 0.8, 0.78, 0.008]; LIGHT.bg = [0.82, 0.78, 0.8]; }
  else if (kind === 'late') { setLightDir(-0.6, 0.5, 0.4); LIGHT.key = [1.0, 0.78, 0.56]; LIGHT.sky = [0.36, 0.38, 0.5]; LIGHT.gnd = [0.26, 0.22, 0.18]; LIGHT.fog = [0.9, 0.74, 0.6, 0.008]; LIGHT.bg = [0.9, 0.7, 0.55]; }
  else { setLightDir(0.35, 0.85, 0.3); LIGHT.key = [0.95, 0.9, 0.8]; LIGHT.sky = [0.42, 0.48, 0.58]; LIGHT.gnd = [0.28, 0.27, 0.2]; LIGHT.fog = [0.74, 0.84, 0.94, 0.007]; LIGHT.bg = [0.55, 0.74, 0.94]; }
  LIGHT.ext = 13; LIGHT.inkFar = 36; CAM.far = 140; CAM.near = 0.12; LIGHT.glassA = 0.62;
}

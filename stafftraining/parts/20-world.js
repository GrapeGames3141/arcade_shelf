// ---------- the apartment: walls, doors, furniture (platforms), props, spots, nav grid ----------
// HK: the floor plan is written in "plan" metres and built HK times larger across the floor (heights, furniture tops, the cat and the staff keep
// their real size). Raised 2026-12-05 so the staff bump into each other less. Wrap any new world x/z literal in hk().
const HK = 1.25, hk = v => v * HK;   // a LENGTH in plan metres -> world metres. Plan POSITIONS go through P / PO / PXZ below.
// SCENE: per-lesson set dressing read by buildWorld (new couch, long table, tree, suitcases...). setScene() in 25-scenes.js rebuilds the static world.
let SCENE = {};
const ATLAS_EXTRA = [];
const APT = { x0: hk(-6), x1: hk(6), z0: hk(-4.5), z1: hk(4.5), H: 2.7 };

// ---------- LAYOUT (2026-12-07): every lesson's apartment has its own, bigger room sizes ----------
// The plan is still written once, in plan metres. A layout stretches the floor band by band: WX/WZ are monotone piecewise-linear maps
// with a slope >= 1 per band between the wall lines (XK/ZK); door openings (XFIX) keep slope 1 so doors stay one door wide.
// Furniture never stretches. Touching FURN boxes form a cluster that moves rigidly, anchored by its edge nearest a wall line, so a
// bed against a wall stays against it and a table in the middle drifts with the room. Because every slope is >= 1, gaps can only grow:
// nothing new overlaps and nothing enters a wall. Walls and floors stretch (wallBox / stretchBox). Everything else drawn in plan space,
// and every plan position (spots, props, lesson coordinates), moves with the cluster it sits on or beside, else with WX/WZ.
const XK = [-6, -1.6, 3.2, 6], ZK = [-4.5, -1.8, -0.6, 4.5];
const XFIX = [[-3.0, -2.0], [2.4, 3.4], [3.6, 4.5]];
let LAY = { sx: [1, 1, 1], sz: [1, 1, 1], key: 'flat' }, WXT = null, WZT = null, CLUS = [], FCL = {}, DRY = false, NOWARP = false;
const LAYOUT_HOOKS = [];   // recompute plan-derived world data (spots, doors, props, lamps...) after a layout change
const onLayout = fn => { LAYOUT_HOOKS.push(fn); if (WXT) fn(); };
function warpTable(K, S, fix) {
  const v = [...new Set(K.concat(...fix))].sort((a, b) => a - b), t = [[v[0], 0]];
  for (let i = 1; i < v.length; i++) { const a = v[i - 1], b = v[i], m = (a + b) / 2; let band = 0; while (band < K.length - 2 && m > K[band + 1]) band++;
    t.push([b, t[i - 1][1] + (b - a) * (fix.some(([p, q]) => m > p && m < q) ? 1 : S[band])]); }
  const off = (t[0][1] + t[t.length - 1][1]) / 2; for (const r of t) r[1] -= off; return t;
}
function warp1(t, v) {
  if (v <= t[0][0]) return t[0][1] + v - t[0][0];
  for (let i = 1; i < t.length; i++) if (v <= t[i][0]) { const [a, wa] = t[i - 1], [b, wb] = t[i]; return wa + (v - a) * (wb - wa) / (b - a); }
  const L = t[t.length - 1]; return L[1] + v - L[0];
}
const WX = x => warp1(WXT, x), WZ = z => warp1(WZT, z);
const nearK = (K, v) => Math.min(...K.map(k => Math.abs(k - v)));
// plan offset for a plan point: the cluster it is on (or within m of), else the band warp
function planDelta(x, z, m) {
  let best = null, bd = 1e9;
  if (m >= 0) for (const c of CLUS) { const ox = Math.max(c.x0 - x, 0, x - c.x1), oz = Math.max(c.z0 - z, 0, z - c.z1); if (ox <= m && oz <= m) { const d = ox + oz; if (d < bd) { bd = d; best = c; } } }
  const dW = Math.min(nearK(XK, x), nearK(ZK, z));   // a point nearer a wall line than the furniture beside it rides the wall (a spot by a door)
  return best && (bd === 0 || bd <= dW || dW > 0.6) ? [best.dx, best.dz] : [wallRide(XK, WX, x), wallRide(ZK, WZ, z)];
}
// a free point keeps its distance to the nearest wall line within 0.6 m (a spot by the door stays by the door), blending to the band warp by 1.4 m
function wallRide(K, W, v) {
  let k = K[0]; for (const q of K) if (Math.abs(q - v) < Math.abs(k - v)) k = q;
  const t = Math.min(1, Math.max(0, (Math.abs(k - v) - 0.6) / 0.8)), s = t * t * (3 - 2 * t);
  return (W(k) - k) * (1 - s) + (W(v) - v) * s;
}
// plan point -> world point. P for argument lists (...P(x, z)), PO for objects (...PO(x, z) or PO(x, z, 'ex', 'ez')).
function P(x, z, m = 0.75) { const d = planDelta(x, z, m); return [hk(x + d[0]), hk(z + d[1])]; }
function PO(x, z, kx = 'x', kz = 'z', m = 0.75) { const p = P(x, z, m); return { [kx]: p[0], [kz]: p[1] }; }
const PXW = x => hk(WX(x)), PZW = z => hk(WZ(z));   // one axis of the plain band warp (wall lines, room edges)
// module-level plan constants: planned({ x, z }) or planned([{ ex, ez, hx, hz, look: [x, z] }, ...]) written in plan metres,
// re-placed in world metres after every layout change (pairs x/z, ex/ez, hx/hz and look). Plan copies live on q._p.
function planned(o) {
  const L = Array.isArray(o) ? o : [o], K = [['x', 'z'], ['ex', 'ez'], ['hx', 'hz']];
  for (const q of L) { q._p = {}; for (const [a, b] of K) if (q[a] != null) { q._p[a] = q[a]; q._p[b] = q[b]; } if (q.look) q._p.look = q.look.slice(); }
  onLayout(() => { for (const q of L) { for (const [a, b] of K) if (q._p[a] != null) [q[a], q[b]] = P(q._p[a], q._p[b]); if (q._p.look) q.look = P(q._p.look[0], q._p.look[1], -1); } });
  return o;
}
// a deterministic layout per lesson: each band 1.0x-1.15x, so no two lessons match
function layoutFor(L) {
  const id = L ? String(L.id) : 'menu'; let h = 2166136261; for (const ch of id) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
  const R = () => { h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0; h = Math.imul(h ^ (h >>> 13), 3266489909) >>> 0; return ((h ^= h >>> 16) >>> 0) / 4294967296; };
  const s = () => +(1.0 + R() * 0.15).toFixed(2);   // a real-sized flat: each lesson a little different, none of them a warehouse
  return { sx: [s(), s(), s()], sz: [s(), s(), s()] };
}
function setLayout(l) {
  LAY = { sx: l.sx, sz: l.sz, key: l.sx.join() + '/' + l.sz.join() };
  WXT = warpTable(XK, LAY.sx, XFIX); WZT = warpTable(ZK, LAY.sz, []);
  APT.x0 = PXW(-6); APT.x1 = PXW(6); APT.z0 = PZW(-4.5); APT.z1 = PZW(4.5);
  // the staff walk farther in a bigger plan, so the lesson clock runs a little slower (square root of the growth) to keep timed goals fair
  LAY.walk = Math.sqrt(((APT.x1 - APT.x0) / hk(12) + (APT.z1 - APT.z0) / hk(9)) / 2);
}
const clockRate = () => LESSON.rate / (LAY.walk || 1);
// pieces the cat climbs between that are not touching: keep them together so the jump still fits
const GLUE = [['fridge', 'counter'], ['lamp', 'armW'], ['tree1', 'treeHi']];
// group touching FURN boxes (plan) into rigid clusters and anchor each one
function layoutClusters(boxes) {
  const par = boxes.map((_, i) => i), f = i => par[i] === i ? i : (par[i] = f(par[i])), g = 0.35;   // a chair pulled up to a table or desk moves with it
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) { const a = boxes[i], b = boxes[j];
    if (a.x0 <= b.x1 + g && b.x0 <= a.x1 + g && a.z0 <= b.z1 + g && b.z0 <= a.z1 + g || GLUE.some(([p, q]) => a.id === p && b.id === q || a.id === q && b.id === p)) par[f(i)] = f(j); }
  const by = {}; boxes.forEach((b, i) => { const r = f(i), c = by[r] || (by[r] = { x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9, ids: [] }); c.x0 = Math.min(c.x0, b.x0); c.x1 = Math.max(c.x1, b.x1); c.z0 = Math.min(c.z0, b.z0); c.z1 = Math.max(c.z1, b.z1); c.ids.push(b.id); });
  CLUS = Object.values(by); for (const k in FCL) delete FCL[k];
  for (const c of CLUS) {
    const ex = nearK(XK, c.x0) <= nearK(XK, c.x1) ? c.x0 : c.x1, ez = nearK(ZK, c.z0) <= nearK(ZK, c.z1) ? c.z0 : c.z1;
    c.dx = WX(ex) - ex; c.dz = WZ(ez) - ez; for (const id of c.ids) FCL[id] = c;
  }
}
// build the static world for the current SCENE and layout: a dry pass finds the furniture, then the real pass places it
function buildLaidOut(l) {
  setLayout(l); CLUS = []; for (const k in FCL) delete FCL[k];
  DRY = true; buildWorld(); DRY = false;
  const boxes = FURN.map(b => ({ id: b.id, x0: b.p[0], z0: b.p[1], x1: b.p[2], z1: b.p[3] }));
  WALLS.length = 0; FURN.length = 0; for (const k in FBY) delete FBY[k];
  layoutClusters(boxes); buildWorld();
  NAV.w = Math.ceil((APT.x1 - APT.x0) / NAV.cs); NAV.h = Math.ceil((APT.z1 - APT.z0) / NAV.cs);
  for (const fn of LAYOUT_HOOKS) fn();
}
const WALLS = [];   // {x0,x1,z0,z1} full-height colliders (cat, sight lines, camera)
const FURN = [];    // {id,x0,x1,z0,z1,base,top,name} colliders that are also platforms for the cat
const FBY = {};
const DOORS = {
  bed: { id: 'bed', x0: -3.0, x1: -2.0, z: -0.6, hinge: -3.0, dir: -1, open: 1, tgt: 1, propped: false, name: 'BEDROOM DOOR', inX: -2.5, inZ: -1.25, outX: -2.5, outZ: 0.05 },
  bath: { id: 'bath', x0: 3.6, x1: 4.5, z: -1.8, hinge: 4.5, dir: -1, open: 0, tgt: 0, propped: false, name: 'BATHROOM DOOR', inX: 4.05, inZ: -2.45, outX: 4.05, outZ: -1.15 },
  front: { id: 'front', x0: 2.4, x1: 3.4, z: 4.5, hinge: 2.4, dir: -1, open: 0, tgt: 0, propped: false, name: 'FRONT DOOR', inX: 2.9, inZ: 3.75, outX: 2.9, outZ: 3.75, max: 0.62 }
};
const COLS = {
  wood: C('#c8955c'), tile: C('#dfe9e6'), wallL: C('#f1e4cc'), wallB: C('#aebfd3'), wallT: C('#bfe0d8'), trim: C('#f7f3ea'),
  cab: C('#2f7f82'), top: C('#ead9b8'), fridge: C('#f2efe6'), sofa: C('#dba63a'), sofaD: C('#c08e2c'), navy: C('#2c3e63'),
  walnut: C('#7a4e2d'), oak: C('#9b6a3c'), duvet: C('#8fb39a'), throwA: C('#e9a7a0'), throwB: C('#fbf1dc'), linen: C('#fbf6ea'), dresser: C('#efe4cf'), steel: C('#b9c0c6'),
  dark: C('#2a2c33'), carpet: C('#cdb89a'), sisal: C('#b9935a'), card: C('#c79a62'), leaf: C('#3f8f4f'), terra: C('#c7673f'), white: C('#ffffff')
};
// walls stretch with the layout: their ends follow the band warp. A wall's thickness is kept (it sits on a wall line).
function wallBox(x0, z0, x1, z1, col, mat, y0 = 0, y1 = APT.H, collide = true) {
  const t = x1 - x0 < z1 - z0;   // runs along z
  const X0 = t ? WX((x0 + x1) / 2) - (x1 - x0) / 2 : WX(x0), X1 = t ? X0 + (x1 - x0) : WX(x1), Z0 = t ? WZ(z0) : WZ((z0 + z1) / 2) - (z1 - z0) / 2, Z1 = t ? WZ(z1) : Z0 + (z1 - z0);
  TGT = SET.room; stretchBox(X0, y0, Z0, X1, y1, Z1, col, [mat, 0, 0, 0]);   // drawn under the plan-scale parent
  if (collide && y0 < 0.5) WALLS.push({ x0: hk(X0), x1: hk(X1), z0: hk(Z0), z1: hk(Z1) });
}
// a box given in already-warped plan coordinates (no rigid offset)
function stretchBox(x0, y0, z0, x1, y1, z1, col, uv) { NOWARP = true; box((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, col, 0, uv); NOWARP = false; }
function F(id, x0, z0, x1, z1, top, base = 0, name) {
  const c = FCL[id], dx = c ? c.dx : 0, dz = c ? c.dz : 0;
  const f = { id, x0: hk(x0 + dx), x1: hk(x1 + dx), z0: hk(z0 + dz), z1: hk(z1 + dz), top, base, name: name || id, p: [x0, z0, x1, z1] }; FURN.push(f); FBY[id] = f; return f;
}
function BX(x0, z0, x1, z1, y0, y1, col, uv) { box((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, col, 0, uv); }

// named places humans use: stand point (x,z) and facing h (0 = +z/south, PI = north, PI/2 = +x/east)
const SPOT = {
  bedM: { x: -4.45, z: -2.8, ax: -5.35, az: -3.1 }, bedD: { x: -3.55, z: -2.8, ax: -2.65, az: -3.0 },   // z puts a 1.55 m sleeper's head on the (scaled) pillows
  sofaD: { x: -4.0, z: 3.5, ax: -4.0, az: 2.85, h: Math.PI }, sofaM: { x: -3.0, z: 3.5, ax: -3.0, az: 2.85, h: Math.PI },
  chair: { x: 4.72, z: 1.3, ax: 4.2, az: 1.3, h: Math.PI / 2 },
  cabinet: { x: -1.0, z: -3.45, h: Math.PI }, bowl: { x: -0.72, z: -2.9, h: -Math.PI / 2, m: -1 }, coffee: { x: 1.3, z: -3.45, h: Math.PI }, stove: { x: -0.1, z: -3.45, h: Math.PI },
  sink: { x: 0.7, z: -3.45, h: Math.PI }, spray: { x: 2.0, z: -3.45, h: Math.PI }, fridge: { x: 2.7, z: -3.3, h: Math.PI },
  shower: { x: 4.7, z: -4.05, ax: 4.7, az: -3.3, h: 0 }, vanity: { x: 5.0, z: -2.9, h: Math.PI / 2 },
  frontDoor: { x: 2.9, z: 3.9, h: 0 }, living: { x: -0.5, z: 0.6, h: 0 }, hall: { x: 0.2, z: -1.2, h: 0 }, timeout: { x: -3.4, z: -1.6, h: 0 }
};
const PIANO_PLAN = { x0: 5.12, z0: -1.36, z1: -0.04, n: 36 };   // white keys along z, low notes at the north end
ATLAS_EXTRA.push(() => atlasRect('sheet', 128, 80, (g, w, h) => { g.fillStyle = '#fbf7ec'; g.fillRect(0, 0, w, h); g.fillStyle = '#d9d0bd'; g.fillRect(63, 0, 2, h); g.strokeStyle = '#3a3530'; g.lineWidth = 1;
  for (const x0 of [6, 70]) for (let s = 0; s < 3; s++) { for (let l = 0; l < 5; l++) { g.beginPath(); g.moveTo(x0, 12 + s * 24 + l * 3); g.lineTo(x0 + 52, 12 + s * 24 + l * 3); g.stroke(); }
    g.fillStyle = '#2a2622'; for (let n = 0; n < 6; n++) { const nx = x0 + 6 + n * 8, ny = 12 + s * 24 + ((n * 5 + s * 3 + x0) % 9) * 1.5; g.beginPath(); g.ellipse(nx, ny, 2.2, 1.6, -0.4, 0, TAU); g.fill(); g.fillRect(nx + 1.6, ny - 9, 1, 9); } } }));
const BOWL = { x: 0, z: 0, food: 0, water: { x: 0, z: 0 } };
// plan originals: world values are recomputed for every layout
const SPOT_P = {}, DOORS_P = {};
for (const k in SPOT) SPOT_P[k] = Object.assign({}, SPOT[k]);
for (const k in DOORS) DOORS_P[k] = Object.assign({}, DOORS[k]);
function spotFromPlan(k) { const o = SPOT_P[k], s = SPOT[k] || (SPOT[k] = {}); Object.assign(s, o);
  const m = o.m ?? 0.75; [s.x, s.z] = P(o.x, o.z, m); if (o.ax !== undefined) [s.ax, s.az] = P(o.ax, o.az, m); }   // m: -1 = follow the floor, not nearby furniture (the bowl)
onLayout(() => {
  for (const k in SPOT_P) spotFromPlan(k);
  for (const k in DOORS_P) { const o = DOORS_P[k], d = DOORS[k]; for (const n of ['x0', 'x1', 'hinge', 'inX', 'outX']) d[n] = PXW(o[n]); for (const n of ['z', 'inZ', 'outZ']) d[n] = PZW(o[n]); }
  [BOWL.x, BOWL.z] = P(-1.22, -2.9, -1); [BOWL.water.x, BOWL.water.z] = P(-1.22, -2.45, -1);
});
// a 4x4 parent that stretches plan coordinates across the floor; static world drawing happens under it
const PLANXF = new Float32Array(16); compose(PLANXF, 0, 0, 0, 0, 0, 0, HK, 1, HK);
function pushPlan() { const m = MSTACK[msp++]; if (PARENT) M4.mul(m, PARENT, PLANXF); else m.set(PLANXF); m.plan = true; PARENT = m; }

function buildWorld() {
  const T = 0.12, H = APT.H, L = COLS;
  TGT = SET.room; pushPlan();
  // floors
  stretchBox(WX(-6) - 0.15, -0.1, WZ(-4.5) - 0.15, WX(6) + 0.15, 0, WZ(4.5) + 0.15, L.wood, [1, 0, 0, 0]);
  stretchBox(WX(3.26), 0, WZ(-4.5), WX(6), 0.008, WZ(-1.8), L.tile, [2, 0, 0, 0]);        // bathroom tile
  stretchBox(WX(-1.54), 0, WZ(-4.5), WX(3.2), 0.006, WZ(-2.1), C('#e9dfcf'), [2, 0, 0, 0]);     // kitchen tile
  // outer walls, split by the room they face
  wallBox(-6, -4.5 - T, -1.6, -4.5, L.wallB, 4); wallBox(-1.6, -4.5 - T, 3.2, -4.5, L.wallL, 4); wallBox(3.2, -4.5 - T, 6, -4.5, L.wallT, 6);
  wallBox(-6 - T, -4.5, -6, -0.6, L.wallB, 4); wallBox(-6 - T, -0.6, -6, 4.5, L.wallL, 4);
  wallBox(6, -4.5, 6 + T, -1.8, L.wallT, 6); wallBox(6, -1.8, 6 + T, 4.5, L.wallL, 4);
  wallBox(-6, 4.5, 2.4, 4.5 + T, L.wallL, 4); wallBox(3.4, 4.5, 6, 4.5 + T, L.wallL, 4); wallBox(2.4, 4.5, 3.4, 4.5 + T, L.wallL, 4, 2.05, H, false);
  // bedroom south wall (door gap -3..-2) and east wall: two skins, one colour per side
  // two skins on one centre line, so they stay together however the bands stretch
  const skin = (x0, z0, x1, z1, cA, cB, alongX, y0 = 0, col = true, mA = 4, mB = 4) => {
    TGT = SET.room;
    if (alongX) { const c = WZ((z0 + z1) / 2), t = (z1 - z0) / 2, X0 = WX(x0), X1 = WX(x1);
      stretchBox(X0, y0, c - t, X1, H, c, cA, [mA, 0, 0, 0]); stretchBox(X0, y0, c, X1, H, c + t, cB, [mB, 0, 0, 0]);
      if (col && y0 < 0.5) WALLS.push({ x0: hk(X0), x1: hk(X1), z0: hk(c - t), z1: hk(c + t) }); }
    else { const c = WX((x0 + x1) / 2), t = (x1 - x0) / 2, Z0 = WZ(z0), Z1 = WZ(z1);
      stretchBox(c - t, y0, Z0, c, H, Z1, cA, [mA, 0, 0, 0]); stretchBox(c, y0, Z0, c + t, H, Z1, cB, [mB, 0, 0, 0]);
      if (col && y0 < 0.5) WALLS.push({ x0: hk(c - t), x1: hk(c + t), z0: hk(Z0), z1: hk(Z1) }); }
  };
  skin(-6, -0.66, -3.0, -0.54, L.wallB, L.wallL, true); skin(-2.0, -0.66, -1.54, -0.54, L.wallB, L.wallL, true); skin(-3.0, -0.66, -2.0, -0.54, L.wallB, L.wallL, true, 2.05, false);
  skin(-1.66, -4.5, -1.54, -0.66, L.wallB, L.wallL, false); stretchBox(WX(-1.6) + 0.06, 0, WZ(-0.6) - 0.075, WX(-1.6) + 0.078, H, WZ(-0.6) + 0.075, L.trim, [0, 0, 0, 0]);   // stops at the south wall; a trim post hides that wall's two-colour end
  // bathroom west + south walls (door gap 3.6..4.5)
  skin(3.14, -4.5, 3.26, -1.86, L.wallL, L.wallT, false); stretchBox(WX(3.2) - 0.078, 0, WZ(-1.8) - 0.075, WX(3.2) - 0.06, H, WZ(-1.8) + 0.075, L.trim, [0, 0, 0, 0]);
  const skinT = (x0, x1, y0, col) => skin(x0, -1.86, x1, -1.74, L.wallT, L.wallL, true, y0, col, 6, 4);
  skinT(3.14, 3.6, 0, true); skinT(4.5, 6, 0, true); skinT(3.6, 4.5, 2.05, false);
  // a real flat is not one big room: a kitchen wall with a wide opening to the dining area, and a short wall that makes an entry hall
  skin(-1.54, -1.86, -0.6, -1.74, L.wallL, L.wallL, true); stretchBox(WX(-0.6) - 0.006, 0, WZ(-1.8) - 0.075, WX(-0.6) + 0.012, H, WZ(-1.8) + 0.075, L.trim, [0, 0, 0, 0]);   // stops short of the island
  skin(1.84, 3.0, 1.96, 4.5, L.wallL, L.wallL, false); stretchBox(WX(1.9) - 0.075, 0, WZ(3.0) - 0.012, WX(1.9) + 0.075, H, WZ(3.0) + 0.006, L.trim, [0, 0, 0, 0]);

  TGT = SET.stat;
  // ---- bedroom ----
  F('bed', -4.9, -4.4, -3.1, -2.3, 0.56, 0.1, 'BED');
  BX(-4.9, -4.4, -3.1, -2.3, 0.14, 0.32, L.oak); BX(-4.86, -4.36, -3.14, -2.34, 0.32, 0.5, L.linen);
  for (const [x, z] of [[-4.82, -4.32], [-3.18, -4.32], [-4.82, -2.38], [-3.18, -2.38]]) BX(x - 0.05, z - 0.05, x + 0.05, z + 0.05, 0, 0.14, L.walnut);
  BX(-4.96, -4.47, -3.04, -4.38, 0.14, 1.15, L.oak);
  BX(-4.88, -3.75, -3.12, -2.32, 0.5, 0.56, L.duvet, [5, 0, 0, 0]);
  put('sph', -4.45, 0.57, -4.08, 0, 0, 0, 0.62, 0.14, 0.4, L.linen); put('sph', -3.55, 0.57, -4.08, 0, 0, 0, 0.62, 0.14, 0.4, L.linen);
  for (const [id, x0] of [['nsW', -5.55], ['nsE', -2.95]]) {
    F(id, x0, -4.4, x0 + 0.5, -3.9, 0.56, 0, 'NIGHTSTAND');
    BX(x0, -4.4, x0 + 0.5, -3.9, 0.06, 0.56, L.oak); BX(x0 + 0.04, -3.905, x0 + 0.46, -3.895, 0.3, 0.5, L.walnut); sph(x0 + 0.25, 0.4, -3.89, 0.02, L.steel);
    cyl(x0 + (id === 'nsW' ? 0.12 : 0.38), 0.6, -4.28, 0.05, 0.08, L.dark); cyl(x0 + (id === 'nsW' ? 0.12 : 0.38), 0.72, -4.28, 0.012, 0.2, L.steel);
  }
  F('dresser', -2.2, -3.4, -1.68, -1.7, 0.95, 0, 'DRESSER');
  BX(-2.2, -3.4, -1.68, -1.7, 0.05, 0.95, L.dresser); for (let i = 0; i < 3; i++) { BX(-2.21, -3.34, -2.2, -1.76, 0.12 + i * 0.28, 0.36 + i * 0.28, shade(L.dresser, 0.93)); sph(-2.22, 0.24 + i * 0.28, -2.95, 0.022, L.oak); sph(-2.22, 0.24 + i * 0.28, -2.15, 0.022, L.oak); }
  F('basket', -5.62, -1.56, -5.1, -1.04, 0.44, 0, 'LAUNDRY'); { const X = -5.36, Z = -1.3, WK = C('#c9a066'), WD = C('#9c7644');   // a wicker laundry hamper, heaped with clothes
    cyl(X, 0.21, Z, 0.27, 0.42, WK); for (const y of [0.06, 0.15, 0.24, 0.33]) cyl(X, y, Z, 0.276, 0.025, WD);
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; limb(X + Math.sin(a) * 0.272, 0.02, Z + Math.cos(a) * 0.272, X + Math.sin(a) * 0.272, 0.4, Z + Math.cos(a) * 0.272, 0.012, WD); }
    cyl(X, 0.415, Z, 0.29, 0.035, C('#86622f'));
    for (const s of [-1, 1]) { limb(X + s * 0.29, 0.34, Z - 0.07, X + s * 0.33, 0.37, Z, 0.014, WD); limb(X + s * 0.33, 0.37, Z, X + s * 0.29, 0.34, Z + 0.07, 0.014, WD); }
    put('sph', X - 0.06, 0.44, Z + 0.04, 0.3, 0, 0, 0.36, 0.13, 0.3, C('#3f5f8f'));      // jeans
    put('sph', X + 0.08, 0.46, Z - 0.05, -0.5, 0, 0, 0.3, 0.12, 0.26, C('#d8574a'));     // red shirt
    put('sph', X + 0.02, 0.49, Z + 0.08, 0.9, 0, 0, 0.24, 0.1, 0.2, C('#f1ede4'));       // towel
    put('sph', X - 0.1, 0.48, Z - 0.09, 0.2, 0, 0, 0.18, 0.08, 0.16, C('#e3b54a'));     // yellow tee
    limb(X + 0.2, 0.45, Z + 0.1, X + 0.31, 0.3, Z + 0.13, 0.03, C('#7fb2d6'));            // a sock over the rim
    limb(X - 0.15, 0.46, Z - 0.17, X - 0.22, 0.28, Z - 0.24, 0.035, C('#b46bb0')); }     // a sleeve hanging out
  BX(-4.9, -2.1, -2.7, -0.95, 0, 0.014, C('#b5607a'), [3, 0, 0, 0]);
  // ---- kitchen ----
  F('counter', -1.4, -4.44, 2.3, -3.84, 0.92, 0, 'COUNTER');
  BX(-1.4, -4.44, 2.3, -3.88, 0.08, 0.88, L.cab); BX(-1.44, -4.44, 2.34, -3.82, 0.88, 0.92, L.top); BX(-1.36, -4.4, 2.26, -3.9, 0, 0.08, L.dark);
  for (let i = 0; i < 6; i++) { const x = -1.34 + i * 0.61; BX(x, -3.885, x + 0.57, -3.875, 0.14, 0.84, shade(L.cab, 1.12)); cyl(x + 0.5, 0.6, -3.86, 0.012, 0.12, L.steel); }
  BX(0.42, -4.3, 0.98, -3.96, 0.9, 0.925, C('#8e979c')); cyl(0.7, 0.94, -4.36, 0.04, 0.03, L.steel); cyl(0.7, 1.07, -4.36, 0.022, 0.26, L.steel); limb(0.7, 1.2, -4.36, 0.7, 1.2, -4.22, 0.02, L.steel); limb(0.7, 1.2, -4.22, 0.7, 1.11, -4.17, 0.018, L.steel); limb(0.76, 1.0, -4.36, 0.84, 1.04, -4.36, 0.01, L.steel);   // kitchen tap with lever
  BX(-1.4, -4.44, 2.3, -4.12, 1.55, 2.25, L.cab); for (let i = 0; i < 6; i++) { const x = -1.34 + i * 0.61; BX(x, -4.125, x + 0.57, -4.115, 1.6, 2.2, shade(L.cab, 1.12)); }
  BX(-0.5, -4.4, 0.25, -3.92, 0.92, 0.935, C('#30333a')); for (const [x, z] of [[-0.32, -4.25], [0.06, -4.25], [-0.32, -4.02], [0.06, -4.02]]) cyl(x, 0.94, z, 0.08, 0.01, C('#17181c'));
  F('fridge', 2.4, -4.44, 3.08, -3.74, 1.82, 0, 'FRIDGE');
  BX(2.4, -4.44, 3.08, -3.74, 0.03, 1.82, L.fridge); BX(2.42, -3.745, 3.06, -3.735, 1.22, 1.24, C('#b8b3a6')); cyl(2.5, 0.8, -3.71, 0.014, 0.5, L.steel); cyl(2.5, 1.5, -3.71, 0.014, 0.3, L.steel);
  F('island', -0.5, -2.75, 1.1, -2.05, 0.92, 0, 'ISLAND');
  BX(-0.44, -2.7, 1.04, -2.1, 0.06, 0.88, C('#f3ecdd')); BX(-0.5, -2.75, 1.1, -2.05, 0.88, 0.92, L.walnut);
  for (const x of [-0.1, 0.7]) { cyl(x, 2.3, -2.4, 0.006, 0.8, L.dark); cyl(x, 1.86, -2.4, 0.13, 0.16, C('#e8b34a', 0.35)); }
  put('cyl', 0.3, 0.95, -2.4, 0, 0, 0, 0.34, 0.07, 0.34, C('#e6e1d6'));     // fruit bowl
  BX(-1.5, -3.15, -0.95, -2.25, 0, 0.012, C('#6f8fb0'));                      // feeding mat
  // ---- dining ----
  if (SCENE.longTable) buildLongTable(L); else {
  F('table', 1.18, 0.38, 2.22, 1.42, 0.74, 0.68, 'TABLE'); put('cyl', 1.7, 0.71, 0.9, 0, 0, 0, 1.12, 0.06, 1.12, L.oak); cyl(1.7, 0.34, 0.9, 0.05, 0.68, L.walnut); put('cyl', 1.7, 0.02, 0.9, 0, 0, 0, 0.5, 0.04, 0.5, L.walnut);
  F('tleg', 1.6, 0.8, 1.8, 1.0, 0.68, 0, 'TABLE');
  for (const [id, z, s] of [['chairN', 0.1, 1], ['chairS', 1.7, -1]]) {
    F(id, 1.48, z - 0.2, 1.92, z + 0.2, 0.46, 0, 'CHAIR'); BX(1.48, z - 0.2, 1.92, z + 0.2, 0.42, 0.46, C('#4f7a6c'));
    for (const [dx, dz] of [[-0.19, -0.17], [0.19, -0.17], [-0.19, 0.17], [0.19, 0.17]]) BX(1.7 + dx - 0.02, z + dz - 0.02, 1.7 + dx + 0.02, z + dz + 0.02, 0, 0.42, L.walnut);
    BX(1.48, z - s * 0.2 - 0.02, 1.92, z - s * 0.2 + 0.02, 0.46, 0.95, C('#4f7a6c'));
  }
  }
  // ---- living ----
  F('sofa', -4.6, 3.25, -2.4, 4.0, 0.45, 0, 'SOFA'); F('sofaBack', -4.75, 4.0, -2.25, 4.38, 0.92, 0, 'SOFA BACK'); F('armW', -4.78, 3.25, -4.6, 4.0, 0.62, 0, 'SOFA ARM'); F('armE', -2.4, 3.25, -2.22, 4.0, 0.62, 0, 'SOFA ARM');
  { const SA = SCENE.newCouch ? C('#e8dcc4') : L.sofa, SB = SCENE.newCouch ? C('#d6c7ab') : L.sofaD;   // lesson 10 swaps in a beige couch
  BX(-4.6, 3.25, -2.4, 4.0, 0.08, 0.34, SB); BX(-4.58, 3.27, -3.52, 3.98, 0.34, 0.45, SA); BX(-3.48, 3.27, -2.42, 3.98, 0.34, 0.45, SA);
  BX(-4.75, 4.0, -2.25, 4.38, 0.08, 0.92, SA); BX(-4.78, 3.25, -4.6, 4.0, 0.08, 0.62, SB); BX(-2.4, 3.25, -2.22, 4.0, 0.08, 0.62, SB);
  if (!SCENE.newCouch) { put('box', -4.38, 0.6, 3.82, 0.3, -0.25, 0, 0.36, 0.34, 0.12, C('#2c6e73')); put('box', -2.62, 0.6, 3.82, -0.3, -0.25, 0, 0.36, 0.34, 0.12, C('#f1e4cc')); } }
  F('ctable', -4.2, 1.7, -2.8, 2.35, 0.42, 0, 'COFFEE TABLE'); BX(-4.2, 1.7, -2.8, 2.35, 0.34, 0.42, L.walnut); BX(-4.14, 1.76, -2.86, 2.29, 0.05, 0.34, shade(L.walnut, 0.8));
  BX(-5.1, 1.2, -1.9, 3.15, 0, 0.014, L.navy, [3, 0, 0, 0]);
  F('tvstand', -5.3, -0.5, -3.5, -0.08, 0.5, 0, 'TV STAND'); BX(-5.3, -0.5, -3.5, -0.08, 0.06, 0.5, L.oak); BX(-5.24, -0.085, -4.44, -0.075, 0.12, 0.44, L.walnut); BX(-4.36, -0.085, -3.56, -0.075, 0.12, 0.44, L.walnut);
  F('tv', -5.02, -0.46, -3.78, -0.34, 1.34, 0.5, 'TV'); BX(-5.0, -0.44, -3.8, -0.37, 0.58, 1.32, L.dark); BX(-4.5, -0.46, -4.3, -0.34, 0.5, 0.58, L.dark);
  F('shelf', -5.94, 0.7, -5.6, 2.3, 1.9, 0, 'BOOKSHELF'); BX(-5.94, 0.7, -5.6, 2.3, 0, 1.9, L.oak);
  { const bc = ['#c44b4b', '#3f6fb0', '#e0b13c', '#4f9a6a', '#8a5aa8', '#e07b39', '#2f7f82', '#d9d2c2']; let k = 0;
    for (let s = 0; s < 4; s++) { const y = 0.12 + s * 0.44; BX(-5.6, 0.74, -5.59, 2.26, y, y + 0.36, shade(L.walnut, 0.7));
      let z = 0.78; while (z < 2.2) { const w = 0.05 + ((k * 37) % 5) * 0.012, hh = 0.24 + ((k * 13) % 4) * 0.03; BX(-5.62, z, -5.57, z + w, y, y + hh, C(bc[k % 8])); z += w + 0.006; k++; } } }
  F('treeLo', -1.6, 3.5, -0.8, 4.3, 0.06, 0, 'CAT TREE'); F('treeMid', -1.6, 3.5, -1.1, 4.3, 0.56, 0.5, 'CAT TREE'); F('treeHi', -1.3, 3.75, -0.8, 4.3, 1.26, 1.2, 'CAT TREE');
  BX(-1.6, 3.5, -0.8, 4.3, 0, 0.06, L.carpet); BX(-1.6, 3.5, -1.1, 4.3, 0.5, 0.56, L.carpet); BX(-1.3, 3.75, -0.8, 4.3, 1.2, 1.26, L.carpet);
  cyl(-1.35, 0.28, 3.72, 0.06, 0.44, L.sisal); cyl(-1.0, 0.63, 4.1, 0.065, 1.14, L.sisal); F('treePost', -1.07, 4.03, -0.93, 4.17, 1.2, 0, 'SCRATCHING POST');
  F('lamp', -5.62, 3.56, -5.38, 3.8, 1.5, 0, 'LAMP');   // drawn with the other things that tip over (drawTip)
  F('fern', -5.9, -0.04, -5.56, 0.28, 0.5, 0, 'PLANT'); F('rubber', 2.77, -1.73, 3.13, -1.37, 0.5, 0, 'PLANT');
  // ---- everyday furniture: somewhere to sit, put things down, and for the cat to climb ----
  // armchair beside the coffee table, facing the TV
  F('armchair', -2.35, 1.55, -1.7, 2.3, 0.44, 0, 'ARMCHAIR'); F('armchairBack', -1.7, 1.55, -1.5, 2.3, 0.88, 0, 'ARMCHAIR');
  F('armchairArmN', -2.35, 1.45, -1.5, 1.55, 0.6, 0, 'ARMCHAIR'); F('armchairArmS', -2.35, 2.3, -1.5, 2.4, 0.6, 0, 'ARMCHAIR');
  { const AC = C('#c45c4a'), AD = C('#a84a3b'); BX(-2.35, 1.55, -1.7, 2.3, 0.08, 0.36, AD); BX(-2.33, 1.57, -1.72, 2.28, 0.36, 0.44, AC); BX(-1.7, 1.45, -1.5, 2.4, 0.08, 0.88, AC);
    BX(-2.35, 1.45, -1.5, 1.55, 0.08, 0.6, AD); BX(-2.35, 2.3, -1.5, 2.4, 0.08, 0.6, AD); for (const [x, z] of [[-2.3, 1.5], [-1.55, 1.5], [-2.3, 2.35], [-1.55, 2.35]]) BX(x - 0.025, z - 0.025, x + 0.025, z + 0.025, 0, 0.08, L.walnut);
    put('box', -1.82, 0.56, 1.92, 0.2, 0, -0.2, 0.1, 0.3, 0.36, C('#f1e4cc')); }
  // side table at the sofa's east arm, with a little lamp and a mug coaster
  F('sideT', -2.2, 3.35, -1.78, 3.8, 0.58, 0, 'SIDE TABLE'); BX(-2.2, 3.35, -1.78, 3.8, 0.54, 0.58, L.oak); BX(-2.16, 3.39, -1.82, 3.76, 0.2, 0.23, L.oak);
  for (const [x, z] of [[-2.17, 3.38], [-1.81, 3.38], [-2.17, 3.77], [-1.81, 3.77]]) BX(x - 0.018, z - 0.018, x + 0.018, z + 0.018, 0, 0.54, L.walnut);
  cyl(-2.06, 0.63, 3.66, 0.06, 0.1, C('#e8dcc4')); cyl(-2.06, 0.73, 3.66, 0.012, 0.1, L.steel); cyl(-2.06, 0.83, 3.66, 0.1, 0.12, C('#f0d9a0', 0.3));
  // low cabinet at the bookshelf's south end: the step that puts the top of the bookshelf in reach
  F('lowCab', -5.94, 2.36, -5.5, 3.0, 0.8, 0, 'CABINET'); BX(-5.94, 2.36, -5.5, 3.0, 0, 0.8, L.walnut); BX(-5.51, 2.4, -5.49, 2.66, 0.08, 0.72, shade(L.walnut, 0.85)); BX(-5.51, 2.7, -5.49, 2.96, 0.08, 0.72, shade(L.walnut, 0.85));
  put('cyl', -5.72, 0.9, 2.55, 0, 0, 0, 0.16, 0.2, 0.16, L.terra); put('sph', -5.72, 1.06, 2.55, 0, 0, 0, 0.26, 0.2, 0.26, L.leaf); BX(-5.86, 2.78, -5.6, 2.96, 0.8, 1.0, C('#e0b13c'));   // a plant and a frame
  for (const [x, z, sx, sz, c] of [[-5.77, 1.1, 0.25, 0.22, '#d9d2c2'], [-5.77, 1.9, 0.2, 0.2, '#2f7f82']]) put('box', x, 1.98, z, 0.3, 0, 0, sx, 0.16, sz, C(c));   // things on top of the bookshelf
  // dining side of the kitchen wall: a sideboard and two floating shelves, a climb up to a high perch
  F('sideboard', -1.48, -1.72, -1.0, -1.3, 0.82, 0, 'SIDEBOARD'); BX(-1.48, -1.72, -1.0, -1.3, 0.08, 0.82, L.oak); BX(-1.46, -1.31, -1.25, -1.29, 0.14, 0.76, shade(L.oak, 0.85)); BX(-1.23, -1.31, -1.02, -1.29, 0.14, 0.76, shade(L.oak, 0.85));
  put('cyl', -1.38, 0.9, -1.52, 0, 0, 0, 0.16, 0.16, 0.16, C('#3f6fb0')); put('cyl', -1.13, 0.86, -1.55, 0, 0, 0, 0.2, 0.04, 0.2, C('#e8dcc4'));
  F('wshelf1', -0.94, -1.73, -0.64, -1.48, 1.3, 1.26, 'WALL SHELF'); BX(-0.94, -1.73, -0.64, -1.48, 1.26, 1.3, L.walnut);
  F('wshelf2', -1.46, -1.73, -1.14, -1.48, 1.74, 1.7, 'WALL SHELF'); BX(-1.46, -1.73, -1.14, -1.48, 1.7, 1.74, L.walnut);   // back over the sideboard, higher: a zig-zag up
  put('cyl', -1.4, 1.8, -1.62, 0, 0, 0, 0.08, 0.12, 0.08, L.terra); put('sph', -1.4, 1.9, -1.62, 0, 0, 0, 0.14, 0.12, 0.14, L.leaf);
  BX(-0.92, -1.74, -0.66, -1.73, 1.48, 1.9, C('#2c3e63')); BX(-0.89, -1.735, -0.69, -1.725, 1.51, 1.87, C('#e8dcc4'));   // a print on the wall
  // a stool at the island's east end
  F('stool', 1.24, -2.62, 1.56, -2.2, 0.66, 0, 'STOOL'); put('cyl', 1.4, 0.64, -2.41, 0, 0, 0, 0.32, 0.04, 0.32, L.walnut); cyl(1.4, 0.32, -2.41, 0.025, 0.62, L.steel); put('cyl', 1.4, 0.3, -2.41, 0, 0, 0, 0.24, 0.015, 0.24, L.steel);
  // entry: a console table against the hall wall, keys and a bowl on it
  F('console', 1.48, 3.1, 1.84, 3.74, 0.8, 0, 'CONSOLE TABLE'); BX(1.48, 3.1, 1.84, 3.74, 0.76, 0.8, L.walnut); BX(1.5, 3.12, 1.82, 3.72, 0.16, 0.19, L.walnut);
  for (const [x, z] of [[1.5, 3.12], [1.82, 3.12], [1.5, 3.72], [1.82, 3.72]]) BX(x - 0.015, z - 0.015, x + 0.015, z + 0.015, 0, 0.76, L.walnut);
  put('cyl', 1.66, 0.83, 3.3, 0, 0, 0, 0.2, 0.06, 0.2, C('#c7673f')); BX(1.83, 3.15, 1.835, 3.65, 1.2, 1.7, C('#d6c7ab'));   // bowl, mirror
  // office bookcase past the filing cabinet
  F('bookcase', 5.5, 3.0, 5.94, 3.9, 1.8, 0, 'BOOKCASE'); BX(5.5, 3.0, 5.94, 3.9, 0, 1.8, L.oak);
  { const bc = ['#3f6fb0', '#e07b39', '#4f9a6a', '#c44b4b', '#d9d2c2', '#8a5aa8']; let k = 3;
    for (let sh = 0; sh < 3; sh++) { const y = 0.14 + sh * 0.56; BX(5.49, 3.04, 5.5, 3.86, y, y + 0.48, shade(L.walnut, 0.7));
      let z = 3.08; while (z < 3.8) { const w = 0.05 + ((k * 37) % 5) * 0.012, hh = 0.26 + ((k * 13) % 4) * 0.03; BX(5.47, z, 5.52, z + w, y, y + hh, C(bc[k % 6])); z += w + 0.006; k++; } } }
  // open shelving between the dining area and the desk nook, with a storage ottoman as the step up
  F('divider', 3.3, -0.1, 3.64, 1.7, 1.42, 0, 'SHELVES'); BX(3.3, -0.1, 3.64, -0.06, 0, 1.42, L.oak); BX(3.3, 1.66, 3.64, 1.7, 0, 1.42, L.oak); BX(3.3, 0.78, 3.64, 0.82, 0, 1.42, L.oak);
  for (const y of [0.02, 0.46, 0.92, 1.38]) BX(3.3, -0.1, 3.64, 1.7, y, y + 0.04, L.oak);
  for (const [z, y, c, w] of [[0.1, 0.5, '#3f6fb0', 0.3], [0.45, 0.06, '#d9d2c2', 0.25], [1.05, 0.5, '#e07b39', 0.2], [1.3, 0.96, '#4f9a6a', 0.3], [0.2, 0.96, '#c44b4b', 0.22]]) BX(3.34, z, 3.6, z + w, y, y + 0.3, C(c));
  put('cyl', 3.47, 1.0, 1.0, 0, 0, 0, 0.18, 0.18, 0.18, L.terra); put('sph', 3.47, 1.16, 1.0, 0, 0, 0, 0.3, 0.22, 0.3, L.leaf);
  F('ottoman', 2.82, 1.82, 3.32, 2.3, 0.44, 0, 'OTTOMAN'); BX(2.82, 1.82, 3.32, 2.3, 0.04, 0.4, C('#5a7d8c')); BX(2.81, 1.81, 3.33, 2.31, 0.4, 0.44, C('#6b8f9e'));
  // dining rug
  BX(0.75, -0.15, 2.65, 1.95, 0, 0.01, C('#b5524a'), [3, 0, 0, 0]);
  // ---- desk nook ----
  F('desk', 5.15, 0.4, 5.94, 2.2, 0.75, 0.69, 'DESK'); BX(5.15, 0.4, 5.94, 2.2, 0.71, 0.75, C('#f4f1ea'));
  for (const [x, z] of [[5.2, 0.45], [5.2, 2.15], [5.89, 0.45], [5.89, 2.15]]) BX(x - 0.025, z - 0.025, x + 0.025, z + 0.025, 0, 0.71, L.oak);
  F('deskL1', 5.82, 0.4, 5.94, 2.2, 0.69, 0, 'DESK');
  F('chair', 4.5, 1.08, 4.94, 1.52, 0.48, 0, 'OFFICE CHAIR'); BX(4.5, 1.08, 4.94, 1.52, 0.42, 0.48, C('#3b4a5a')); cyl(4.72, 0.22, 1.3, 0.03, 0.4, L.steel); put('cyl', 4.72, 0.03, 1.3, 0, 0, 0, 0.5, 0.04, 0.5, L.dark); BX(4.48, 1.1, 4.53, 1.5, 0.5, 1.0, C('#3b4a5a'));
  F('filing', 5.4, 2.3, 5.94, 2.9, 0.68, 0, 'FILING CABINET'); BX(5.4, 2.3, 5.94, 2.9, 0, 0.68, C('#8fa3a8')); BX(5.39, 2.34, 5.4, 2.86, 0.06, 0.32, C('#7f9398')); BX(5.39, 2.34, 5.4, 2.86, 0.36, 0.62, C('#7f9398'));
  // ---- entry ----
  F('shoes', 3.7, 4.08, 4.7, 4.44, 0.42, 0, 'SHOE RACK'); BX(3.7, 4.08, 4.7, 4.44, 0.38, 0.42, L.oak); BX(3.7, 4.08, 4.7, 4.44, 0.14, 0.17, L.oak); BX(3.7, 4.08, 3.74, 4.44, 0, 0.38, L.oak); BX(4.66, 4.08, 4.7, 4.44, 0, 0.38, L.oak);
  BX(2.45, 3.7, 3.35, 4.3, 0, 0.012, C('#7a6a55'));
  F('plant', 1.1, 3.8, 1.54, 4.24, 0.42, 0, 'PLANT');
  // ---- bathroom ----
  F('tub', 3.5, -4.44, 5.9, -3.7, 0.56, 0, 'BATHTUB'); BX(3.5, -4.44, 5.9, -3.7, 0, 0.56, L.white); BX(3.58, -4.36, 5.82, -3.78, 0.5, 0.565, C('#cfe6ee'));
  F('vanity', 5.35, -3.3, 5.94, -2.5, 0.85, 0, 'SINK'); BX(5.35, -3.3, 5.94, -2.5, 0, 0.8, C('#f3ecdd')); BX(5.33, -3.32, 5.94, -2.48, 0.8, 0.85, L.white); put('cyl', 5.62, 0.86, -2.9, 0, 0, 0, 0.34, 0.02, 0.3, C('#cfd6da'));
  cyl(5.86, 0.865, -2.9, 0.035, 0.03, L.steel); cyl(5.86, 0.94, -2.9, 0.018, 0.14, L.steel); limb(5.86, 1.0, -2.9, 5.74, 0.98, -2.9, 0.015, L.steel); cyl(5.74, 0.965, -2.9, 0.016, 0.02, L.steel);   // vanity faucet
  for (const s of [-1, 1]) { cyl(5.86, 0.9, -2.9 + s * 0.1, 0.022, 0.04, L.steel); limb(5.86, 0.925, -2.9 + s * 0.1, 5.8, 0.93, -2.9 + s * 0.1, 0.008, s < 0 ? C('#c9453d') : C('#3d6fc9')); }
  BX(5.93, -3.2, 5.94, -2.6, 1.15, 1.85, C('#bfe9f5', 0.25));
  // toilet: tank against the wall with a lid and a chrome lever, a narrow foot, an elongated bowl with a rim, a seat ring that shows the water, lid up
  F('toilet', 3.3, -3.2, 3.86, -2.72, 0.42, 0, 'TOILET'); F('toiletTank', 3.255, -3.19, 3.49, -2.73, 0.845, 0, 'TOILET TANK');
  { const PW = C('#fbfbf8'), PS = C('#eceeed'), SEAT = C('#f7f5f0');
    BX(3.27, -3.17, 3.47, -2.75, 0.44, 0.8, PW); BX(3.255, -3.19, 3.49, -2.73, 0.8, 0.845, PS);       // tank, lid
    BX(3.47, -3.14, 3.495, -3.06, 0.745, 0.768, L.steel);                                            // flush lever
    BX(3.33, -3.07, 3.52, -2.85, 0.24, 0.44, PW);                                                    // neck between tank and bowl
    put('cyl', 3.6, 0.13, -2.96, 0, 0, 0, 0.21, 0.26, 0.17, PW); put('cyl', 3.6, 0.008, -2.96, 0, 0, 0, 0.27, 0.016, 0.22, PS);   // foot, flange
    for (const sd of [-1, 1]) put('sph', 3.69, 0.025, -2.96 + sd * 0.09, 0, 0, 0, 0.032, 0.026, 0.032, PS);                       // bolt caps
    put('sph', 3.645, 0.32, -2.96, 0, 0, 0, 0.44, 0.22, 0.35, PW);                                   // bowl
    put('cyl', 3.645, 0.39, -2.96, 0, 0, 0, 0.45, 0.04, 0.36, PW);                                   // rim
    put('cyl', 3.65, 0.418, -2.96, 0, 0, 0, 0.47, 0.018, 0.38, SEAT);                                // seat
    put('cyl', 3.66, 0.4275, -2.96, 0, 0, 0, 0.3, 0.003, 0.22, C('#d6dde0'));                       // inside of the bowl, through the seat
    put('cyl', 3.67, 0.429, -2.96, 0, 0, 0, 0.19, 0.003, 0.14, C('#9ccfdf'));                        // water
    put('cyl', 3.5, 0.645, -2.96, 0, 0, Math.PI / 2 + 0.1, 0.44, 0.022, 0.37, SEAT);                // lid up against the tank
    for (const sd of [-1, 1]) put('cyl', 3.49, 0.44, -2.96 + sd * 0.13, 0, 0, Math.PI / 2, 0.035, 0.03, 0.035, L.steel);       // hinges
    cyl(3.285, 0.24, -3.1, 0.008, 0.36, L.steel); put('cyl', 3.3, 0.08, -3.1, 0, 0, Math.PI / 2, 0.05, 0.05, 0.05, L.steel);  // supply line, shutoff
  }
  BX(4.0, -3.5, 4.9, -2.9, 0, 0.012, C('#6aa7b5'));
  // ---- piano (east wall, between the bathroom and the desk): the keys are a platform the cat can walk along (57-extras.js plays them) ----
  F('piano', 5.42, -1.48, 5.99, 0.08, 1.24, 0, 'PIANO'); F('pianoKeys', 5.1, -1.44, 5.42, 0.04, 0.76, 0.6, 'PIANO KEYS'); F('pianoBench', 4.6, -1.05, 4.92, -0.35, 0.52, 0, 'PIANO BENCH');
  { const PB = C('#1d1b20'), PB2 = C('#2b2830'), IV = C('#f7f3e8'), BR = C('#c9a24a'), K = PIANO_PLAN, kw = (K.z1 - K.z0) / K.n;
    BX(5.42, -1.48, 5.99, 0.08, 0, 1.2, PB); BX(5.4, -1.5, 6.0, 0.1, 1.2, 1.24, PB2);                       // case, top lid
    BX(5.38, -1.38, 5.43, -0.02, 0.04, 0.6, PB2); BX(5.36, -1.36, 5.42, -0.04, 0.74, 1.16, PB2);              // kick board, fallboard and upper panel
    BX(5.29, -1.12, 5.36, -0.28, 0.86, 0.88, PB);                                                              // music ledge
    BX(5.1, -1.36, 5.42, -0.04, 0.6, 0.69, PB); BX(5.1, -1.36, 5.12, -0.04, 0.66, 0.735, PB);                 // keybed, key slip
    for (const z0 of [-1.44, -0.04]) { BX(5.1, z0, 5.42, z0 + 0.08, 0.6, 0.8, PB); BX(5.12, z0 + 0.01, 5.18, z0 + 0.07, 0.04, 0.6, PB); BX(5.1, z0, 5.42, z0 + 0.08, 0, 0.04, PB); }   // cheeks, legs, toe blocks
    BX(K.x0, K.z0, 5.36, K.z1, 0.69, 0.74, IV);                                                                // white keys
    for (let i = 1; i < K.n; i++) { const z = K.z0 + i * kw; BX(K.x0, z - 0.002, 5.36, z + 0.002, 0.7, 0.7406, C('#8f8a80')); }
    for (let i = 0; i < K.n - 1; i++) if ([0, 1, 3, 4, 5].includes(i % 7)) { const z = K.z0 + (i + 1) * kw; BX(5.22, z - 0.0105, 5.36, z + 0.0105, 0.74, 0.766, C('#131216')); }
    for (const dz of [-0.08, 0, 0.08]) BX(5.34, -0.7 + dz - 0.018, 5.4, -0.7 + dz + 0.018, 0.05, 0.07, BR);   // pedals
    BX(4.6, -1.05, 4.92, -0.35, 0.42, 0.47, PB); BX(4.61, -1.04, 4.91, -0.36, 0.47, 0.52, C('#7a2e3a'));      // bench and its cushion
    for (const [x, z] of [[4.63, -1.02], [4.89, -1.02], [4.63, -0.38], [4.89, -0.38]]) BX(x - 0.022, z - 0.022, x + 0.022, z + 0.022, 0, 0.42, PB);
    cyl(5.7, 1.32, -0.25, 0.06, 0.16, C('#3f7fc4')); put('sph', 5.7, 1.45, -0.25, 0, 0, 0, 0.2, 0.14, 0.2, C('#e86a8a'));   // a vase of flowers
    BX(5.68, -1.25, 5.71, -0.95, 1.24, 1.46, L.walnut);                                                       // a photo frame
  }
  buildSceneExtras(L);   // per-lesson static furniture (25-scenes.js)
  // wall art + clock (decor)
  TGT = SET.room;
  const frame = (x, y, z, w, h, ax, rect) => { if (ax === 'z') { box(x, y, z, w + 0.06, h + 0.06, 0.03, L.walnut); TGT = SET.room; put('quad', x, y, z + (z < 0 ? 0.02 : -0.02), z < 0 ? 0 : Math.PI, 0, 0, w, h, 1, C('#ffffff'), rect); } else { box(x, y, z, 0.03, h + 0.06, w + 0.06, L.walnut); put('quad', x + (x < 0 ? 0.02 : -0.02), y, z, x < 0 ? Math.PI / 2 : -Math.PI / 2, 0, 0, w, h, 1, C('#ffffff'), rect); } };
  put('quad', 5.352, 1.0, -0.7, -Math.PI / 2, -0.12, 0, 0.5, 0.31, 1, C('#ffffff'), ATLAS.rects.sheet);   // sheet music on the piano
  frame(-0.5, 1.55, 4.47, 0.5, 0.62, 'z', ATLAS.rects.portrait); frame(0.9, 1.55, 4.47, 0.42, 0.42, 'z', ATLAS.rects.fish);
  frame(-4.4, 1.98, -0.525, 0.72, 0.54, 'z', ATLAS.rects.mount); frame(5.97, 1.5, 3.6, 0.5, 0.62, 'x', ATLAS.rects.poster);
  put('cyl', 0.4, 2.42, -4.47, 0, Math.PI / 2, 0, 0.34, 0.03, 0.34, L.dark); put('quad', 0.4, 2.42, -4.45, 0, 0, 0, 0.3, 0.3, 1, C('#ffffff'), ATLAS.rects.clock);
  popXf(); TGT = SET.dyn;
}

// windows: emissive panes whose picture follows the time of day (drawn every frame)
const WINDOWS = [
  { ax: 'x', x: -5.995, z: -2.6, y: 1.55, w: 1.9, h: 1.15 }, { ax: 'z', x: -3.5, z: 4.495, y: 1.7, w: 2.5, h: 1.0 },
  { ax: 'z', x: -1.2, z: 4.495, y: 1.45, w: 1.1, h: 1.9 }, { ax: 'x', x: 5.995, z: 1.3, y: 1.6, w: 1.7, h: 1.1 }
];
const WINDOWS_P = WINDOWS.map(w => Object.assign({}, w));
onLayout(() => WINDOWS.forEach((w, i) => { const o = WINDOWS_P[i]; w.x = o.ax === 'x' ? PXW(o.x) : PXW(o.x); w.z = PZW(o.z); w.w = hk(o.w); }));
function drawWindows(tod) {
  const glow = C('#ffffff', tod.winGlow);
  WINDOWS.forEach((w, i) => {
    const r = ATLAS.rects['view' + i + tod.win] || ATLAS.rects['win' + tod.win];   // each window has its own view (21-views.js)
    if (w.ax === 'z') {
      put('quad', w.x, w.y, w.z - 0.01, Math.PI, 0, 0, w.w, w.h, 1, glow, r);
      box(w.x, w.y + w.h / 2, w.z - 0.03, w.w + 0.12, 0.06, 0.06, COLS.trim); box(w.x, w.y - w.h / 2, w.z - 0.05, w.w + 0.2, 0.05, 0.14, COLS.trim);
      box(w.x - w.w / 2, w.y, w.z - 0.03, 0.06, w.h, 0.06, COLS.trim); box(w.x + w.w / 2, w.y, w.z - 0.03, 0.06, w.h, 0.06, COLS.trim); box(w.x, w.y, w.z - 0.03, 0.035, w.h, 0.04, COLS.trim);
    } else {
      const s = w.x < 0 ? 1 : -1;
      put('quad', w.x + s * 0.01, w.y, w.z, s * Math.PI / 2, 0, 0, w.w, w.h, 1, glow, r);
      box(w.x + s * 0.03, w.y + w.h / 2, w.z, 0.06, 0.06, w.w + 0.12, COLS.trim); box(w.x + s * 0.05, w.y - w.h / 2, w.z, 0.14, 0.05, w.w + 0.2, COLS.trim);
      box(w.x + s * 0.03, w.y, w.z - w.w / 2, 0.06, w.h, 0.06, COLS.trim); box(w.x + s * 0.03, w.y, w.z + w.w / 2, 0.06, w.h, 0.06, COLS.trim); box(w.x + s * 0.03, w.y, w.z, 0.04, w.h, 0.035, COLS.trim);
    }
  });
}
function drawDoors() {
  for (const k in DOORS) {
    const d = DOORS[k], w = d.x1 - d.x0, a = d.open * (d.max || 1) * 1.62 * (d.hinge === d.x0 ? 1 : -1) * d.dir * -1;
    // hinge at one end of the gap, panel swings into the room on the dir side
    pushXf(d.hinge, 0, d.z, a, 0, 0);
    const sx = d.hinge === d.x0 ? 1 : -1;
    box(sx * w / 2, 1.02, 0, w - 0.02, 2.04, 0.05, k === 'front' ? C('#7b4a3a') : C('#f3ead8'));
    sph(sx * (w - 0.12), 1.0, 0.05, 0.035, COLS.steel); sph(sx * (w - 0.12), 1.0, -0.05, 0.035, COLS.steel);
    popXf();
    if (k === 'front' && d.open > 0.02) { TGT = SET.dynN; put('quad', (DOORS.front.x0 + DOORS.front.x1) / 2, 1.02, DOORS.front.z + 0.12, Math.PI, 0, 0, DOORS.front.x1 - DOORS.front.x0, 2.04, 1, C('#f3d9a0', 0.9)); TGT = SET.dyn; }
  }
}
function doorBlocks(d) { return d.id === 'front' || d.open < 0.45; }
// the swinging panel as a segment [hingeX, hingeZ, tipX, tipZ] (same swing as drawDoors); it is solid at every angle
function doorPanel(d, open = d.open) { const w = d.x1 - d.x0, sx = d.hinge === d.x0 ? 1 : -1, a = open * (d.max || 1) * 1.62 * sx * d.dir * -1; return [d.hinge, d.z, d.hinge + sx * w * Math.cos(a), d.z - sx * w * Math.sin(a)]; }
// push circle p out of segment a-b (thickness t each side); true if it moved
function pushSeg(p, r, ax, az, bx, bz) {
  const ex = bx - ax, ez = bz - az, L = ex * ex + ez * ez || 1e-9, u = clamp(((p.x - ax) * ex + (p.z - az) * ez) / L, 0, 1), cx = ax + ex * u, cz = az + ez * u;
  let dx = p.x - cx, dz = p.z - cz; const d = hyp(dx, dz); if (d >= r) return false;
  if (d < 1e-5) { const l = Math.sqrt(L); dx = -ez / l; dz = ex / l; p.x = cx + dx * r; p.z = cz + dz * r; return true; }
  p.x = cx + dx / d * r; p.z = cz + dz / d * r; return true;
}
// do segments a-b and c-d come within m of each other?
function segSegNear(ax, az, bx, bz, cx, cz, dx, dz, m) {
  const cr = (ox, oz, px, pz, qx, qz) => (px - ox) * (qz - oz) - (pz - oz) * (qx - ox);
  const d1 = cr(cx, cz, dx, dz, ax, az), d2_ = cr(cx, cz, dx, dz, bx, bz), d3 = cr(ax, az, bx, bz, cx, cz), d4 = cr(ax, az, bx, bz, dx, dz);
  if (((d1 > 0) !== (d2_ > 0)) && ((d3 > 0) !== (d4 > 0))) return true;
  const pd = (px, pz, sx, sz, ex, ez) => { const vx = ex - sx, vz = ez - sz, L = vx * vx + vz * vz || 1e-9, u = clamp(((px - sx) * vx + (pz - sz) * vz) / L, 0, 1); return hyp(px - sx - vx * u, pz - sz - vz * u); };
  return Math.min(pd(ax, az, cx, cz, dx, dz), pd(bx, bz, cx, cz, dx, dz), pd(cx, cz, ax, az, bx, bz), pd(dx, dz, ax, az, bx, bz)) < m;
}

// ---------- atlas art ----------
function buildAtlas() {
  const sky = (name, top, bot, sun, stars) => atlasRect(name, 256, 192, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, top); gr.addColorStop(1, bot); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    if (stars) { g.fillStyle = '#fff'; for (let i = 0; i < 40; i++) g.fillRect((i * 97) % w, (i * 53) % (h * 0.6), 2, 2); }
    if (sun) { g.fillStyle = sun[2]; g.beginPath(); g.arc(sun[0], sun[1], 16, 0, TAU); g.fill(); }
    g.fillStyle = stars ? '#141a33' : 'rgba(60,70,95,0.55)';
    const bl = [30, 70, 46, 96, 58, 40, 84, 64, 110, 52, 76]; let x = 0; for (let i = 0; x < w; i++) { const bw = 18 + (i * 7) % 16, bh = bl[i % bl.length]; g.fillRect(x, h - bh, bw, bh); if (stars) { g.fillStyle = '#f3d36b'; for (let k = 0; k < 3; k++) if ((i + k) % 2) g.fillRect(x + 4 + k * 5, h - bh + 8 + k * 9, 3, 4); g.fillStyle = '#141a33'; } x += bw + 3; }
  });
  sky('winnight', '#0a1030', '#27305c', [200, 40, '#f4f1d0'], true); sky('windawn', '#5a6fb0', '#f5b58a', [60, 150, '#ffe6a8'], false);
  sky('winday', '#6fb6ee', '#d8efff', [200, 36, '#fff6c8'], false); sky('windusk', '#3b3f7a', '#f08a5a', [190, 150, '#ffd08a'], false);
  atlasRect('portrait', 128, 160, (g, w, h) => { g.fillStyle = '#e9d9b8'; g.fillRect(0, 0, w, h); g.fillStyle = '#e8943a'; g.beginPath(); g.arc(64, 88, 40, 0, TAU); g.fill(); g.beginPath(); g.moveTo(28, 70); g.lineTo(34, 30); g.lineTo(58, 56); g.fill(); g.beginPath(); g.moveTo(100, 70); g.lineTo(94, 30); g.lineTo(70, 56); g.fill();
    g.fillStyle = '#2a4'; g.beginPath(); g.arc(50, 84, 7, 0, TAU); g.arc(78, 84, 7, 0, TAU); g.fill(); g.fillStyle = '#111'; g.fillRect(49, 78, 2, 12); g.fillRect(77, 78, 2, 12); g.fillStyle = '#e88'; g.beginPath(); g.arc(64, 98, 4, 0, TAU); g.fill();
    g.fillStyle = '#7a4e2d'; g.font = 'bold 13px sans-serif'; g.textAlign = 'center'; g.fillText('MANAGEMENT', 64, 148); });
  atlasRect('fish', 96, 96, (g, w, h) => { g.fillStyle = '#cfe6ee'; g.fillRect(0, 0, w, h); g.fillStyle = '#e07b39'; g.beginPath(); g.ellipse(46, 48, 26, 14, 0, 0, TAU); g.fill(); g.beginPath(); g.moveTo(70, 48); g.lineTo(88, 34); g.lineTo(88, 62); g.fill(); g.fillStyle = '#111'; g.beginPath(); g.arc(32, 44, 3, 0, TAU); g.fill(); });
  atlasRect('mount', 160, 120, (g, w, h) => { g.fillStyle = '#f2c79a'; g.fillRect(0, 0, w, h); g.fillStyle = '#7d8fb5'; g.beginPath(); g.moveTo(0, h); g.lineTo(50, 40); g.lineTo(90, 90); g.lineTo(120, 55); g.lineTo(w, h); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(50, 40); g.lineTo(40, 55); g.lineTo(60, 55); g.fill(); });
  atlasRect('poster', 128, 160, (g, w, h) => { g.fillStyle = '#2c3e63'; g.fillRect(0, 0, w, h); g.fillStyle = '#f1e4cc'; g.font = 'bold 20px sans-serif'; g.textAlign = 'center'; g.fillText('HANG', 64, 50); g.fillText('IN', 64, 78); g.fillText('THERE', 64, 106); g.font = '11px sans-serif'; g.fillText('(it is Monday)', 64, 134); });
  atlasRect('clock', 96, 96, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#fbf6ea'; g.beginPath(); g.arc(48, 48, 46, 0, TAU); g.fill(); g.strokeStyle = '#222'; g.lineWidth = 3; for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; g.beginPath(); g.moveTo(48 + Math.sin(a) * 38, 48 - Math.cos(a) * 38); g.lineTo(48 + Math.sin(a) * 43, 48 - Math.cos(a) * 43); g.stroke(); } g.beginPath(); g.moveTo(48, 48); g.lineTo(48, 18); g.moveTo(48, 48); g.lineTo(66, 58); g.stroke(); });
  atlasRect('tvon', 256, 160, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#6fb6ee'); gr.addColorStop(1, '#3f8f4f'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = '#f4f1d0'; g.beginPath(); g.arc(200, 40, 18, 0, TAU); g.fill();
    g.fillStyle = '#7a4e2d'; g.beginPath(); g.ellipse(110, 110, 46, 22, 0, 0, TAU); g.fill(); g.fillRect(140, 80, 12, 30); g.beginPath(); g.arc(150, 76, 14, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.font = 'bold 14px sans-serif'; g.fillText('BIRDS: UP CLOSE', 12, 150); });
  atlasRect('call', 256, 160, (g, w, h) => { g.fillStyle = '#1d2330'; g.fillRect(0, 0, w, h); const cs = ['#5a7fb0', '#b07a5a', '#6aa07a', '#a06a9a', '#b0a25a', '#5aa0a8'];
    for (let i = 0; i < 6; i++) { const x = 8 + (i % 3) * 82, y = 10 + Math.floor(i / 3) * 72; g.fillStyle = cs[i]; g.fillRect(x, y, 76, 64); g.fillStyle = '#f0d0b0'; g.beginPath(); g.arc(x + 38, y + 28, 13, 0, TAU); g.fill(); g.fillRect(x + 20, y + 44, 36, 20); } g.fillStyle = '#e04040'; g.fillRect(112, 148, 32, 8); });
  atlasRect('email', 256, 160, (g, w, h) => { g.fillStyle = '#f6f6f2'; g.fillRect(0, 0, w, h); g.fillStyle = '#3f6fb0'; g.fillRect(0, 0, w, 22); g.fillStyle = '#999'; for (let i = 0; i < 7; i++) g.fillRect(14, 36 + i * 16, 120 + (i * 53) % 110, 6); });
  atlasRect('puzzle', 192, 128, (g, w, h) => { g.fillStyle = '#6fb6ee'; g.fillRect(0, 0, w, h); g.fillStyle = '#3f8f4f'; g.fillRect(0, 80, w, 48); g.fillStyle = '#c44b4b'; g.fillRect(60, 50, 60, 44); g.fillStyle = '#7a4e2d'; g.beginPath(); g.moveTo(52, 52); g.lineTo(90, 22); g.lineTo(128, 52); g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 1; for (let x = 16; x < w; x += 16) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } for (let y = 16; y < h; y += 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } g.fillStyle = '#e9dfcf'; g.fillRect(160, 96, 32, 32); });
  atlasRect('book', 64, 96, (g, w, h) => { g.fillStyle = '#8a5aa8'; g.fillRect(0, 0, w, h); g.fillStyle = '#f1e4cc'; g.font = 'bold 10px sans-serif'; g.textAlign = 'center'; g.fillText('DOGS:', 32, 34); g.fillText('WHY?', 32, 48); });
  atlasRect('kibble', 64, 96, (g, w, h) => { g.fillStyle = '#e07b39'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = 'bold 12px sans-serif'; g.textAlign = 'center'; g.fillText('MEOW', 32, 30); g.fillText('CHOW', 32, 46); g.fillStyle = '#7a4e2d'; g.beginPath(); g.arc(32, 70, 12, 0, TAU); g.fill(); });
  for (const f of ATLAS_EXTRA) f();   // atlas art registered by later parts (25-scenes.js)
  atlasUpload();
}

// ---------- queries ----------
function inBox(b, x, z, m = 0) { return x > b.x0 - m && x < b.x1 + m && z > b.z0 - m && z < b.z1 + m; }
// height of the highest platform under (x,z) that is at or below feet height y
function supportAt(x, z, y) { let t = 0, f = null; for (const b of FURN) if (b.top <= y + 0.07 && b.top > t && inBox(b, x, z)) { t = b.top; f = b; } return { y: t, f }; }
function topAt(x, z, maxY = 9) { let t = 0, f = null; for (const b of FURN) if (b.top <= maxY && b.top > t && inBox(b, x, z)) { t = b.top; f = b; } return { y: t, f }; }
// circle vs wall/furniture/door push-out for the cat at feet height y
function collideCat(p, r, y) {
  const sx = p.x, sz = p.z;
  for (let it = 0; it < 2; it++) {
    const push = (x0, x1, z0, z1) => {
      const cx = clamp(p.x, x0, x1), cz = clamp(p.z, z0, z1); let dx = p.x - cx, dz = p.z - cz; const d = hyp(dx, dz);
      if (d >= r) return false;
      if (d < 1e-5) { const l = p.x - x0, rr2 = x1 - p.x, t = p.z - z0, b = z1 - p.z, m = Math.min(l, rr2, t, b); if (m === l) p.x = x0 - r; else if (m === rr2) p.x = x1 + r; else if (m === t) p.z = z0 - r; else p.z = z1 + r; return true; }
      p.x = cx + dx / d * r; p.z = cz + dz / d * r; return true;
    };
    // furniture first, walls and doors last: in a gap too narrow for the cat (behind the fridge) a wall must win, never be crossed
    for (const b of FURN) if (y + (b.id.startsWith('wshelf') ? 0.46 : 0.3) > b.base && y + 0.05 < b.top) push(b.x0, b.x1, b.z0, b.z1);   // 0.46 for a wall shelf: the cat's head, so it cannot walk in under one
    for (const w of WALLS) push(w.x0, w.x1, w.z0, w.z1);
    for (const k in DOORS) { const d = DOORS[k]; if (doorBlocks(d)) push(d.x0, d.x1, d.z - 0.06, d.z + 0.06); if (d.open > 0.02) { const s = doorPanel(d); pushSeg(p, r + 0.03, s[0], s[1], s[2], s[3]); } }
  }
  p.x = clamp(p.x, APT.x0 + r, APT.x1 - r); p.z = clamp(p.z, APT.z0 + r, APT.z1 - r);
  // a push that would carry the cat to the far side of a wall or closed door (wedged between furniture and a wall): stay this side
  if (wallBetween(sx, sz, p.x, p.z)) { p.x = sx; p.z = sz; for (const w of WALLS) pushSeg(p, r, clamp(sx, w.x0, w.x1), clamp(sz, w.z0, w.z1), clamp(sx, w.x0, w.x1), clamp(sz, w.z0, w.z1)); }
}
function wallBetween(ax, az, bx, bz) {
  for (const w of WALLS) if (segBox(ax, az, bx, bz, w.x0 + 0.01, w.x1 - 0.01, w.z0 + 0.01, w.z1 - 0.01)) return true;
  for (const k in DOORS) { const d = DOORS[k]; if (doorBlocks(d) && segBox(ax, az, bx, bz, d.x0, d.x1, d.z - 0.01, d.z + 0.01)) return true; }
  return false;
}
// the staff: walls, closed doorways and door panels (furniture is kept out of their routes by the nav grid)
function collideHuman(p, r) {
  for (let it = 0; it < 2; it++) {
    for (const w of WALLS) { const cx = clamp(p.x, w.x0, w.x1), cz = clamp(p.z, w.z0, w.z1), dx = p.x - cx, dz = p.z - cz, d = hyp(dx, dz); if (d >= r) continue; if (d < 1e-5) { const l = p.x - w.x0, rr2 = w.x1 - p.x, t = p.z - w.z0, b = w.z1 - p.z, m = Math.min(l, rr2, t, b); if (m === l) p.x = w.x0 - r; else if (m === rr2) p.x = w.x1 + r; else if (m === t) p.z = w.z0 - r; else p.z = w.z1 + r; } else { p.x = cx + dx / d * r; p.z = cz + dz / d * r; } }
    for (const k in DOORS) { const d = DOORS[k]; if (k !== 'front' && d.open < 0.45) pushSeg(p, r, d.x0, d.z, d.x1, d.z); if (d.open > 0.02) { const s = doorPanel(d); pushSeg(p, r, s[0], s[1], s[2], s[3]); } }
  }
  p.x = clamp(p.x, APT.x0 + r, APT.x1 - r); p.z = clamp(p.z, APT.z0 + r, APT.z1 - r);
}
// a floor spot `dist` in front of a human for the cat (set down, squirmed free); never on the far side of a wall or door
function catSpotBy(h, dist) {
  let p = { x: h.x + Math.sin(h.h) * dist, z: h.z + Math.cos(h.h) * dist }; collideCat(p, CATK.R, 0);
  if (!pathClear(h.x, h.z, p.x, p.z)) { p = { x: h.x, z: h.z }; collideCat(p, CATK.R, 0); }
  return p;
}
function segBox(ax, az, bx, bz, x0, x1, z0, z1) {
  let t0 = 0, t1 = 1; const dx = bx - ax, dz = bz - az;
  for (const [p, q] of [[-dx, ax - x0], [dx, x1 - ax], [-dz, az - z0], [dz, z1 - az]]) { if (Math.abs(p) < 1e-9) { if (q < 0) return false; } else { const t = q / p; if (p < 0) { if (t > t1) return false; if (t > t0) t0 = t; } else { if (t < t0) return false; if (t < t1) t1 = t; } } }
  return true;
}
// sight line at head height: walls and closed doors block
function losClear(ax, az, bx, bz) {
  for (const w of WALLS) if (segBox(ax, az, bx, bz, w.x0, w.x1, w.z0, w.z1)) return false;
  for (const k in DOORS) { const d = DOORS[k]; if (d.open < 0.45 && segBox(ax, az, bx, bz, d.x0, d.x1, d.z - 0.06, d.z + 0.06)) return false; }
  return true;
}
// can the cat travel in a straight line from a to b? walls, closed doors and the front door block
function pathClear(ax, az, bx, bz) {
  const m = 0.05;
  for (const w of WALLS) if (segBox(ax, az, bx, bz, w.x0 - m, w.x1 + m, w.z0 - m, w.z1 + m)) return false;
  for (const k in DOORS) { const d = DOORS[k]; if (doorBlocks(d) && segBox(ax, az, bx, bz, d.x0, d.x1, d.z - 0.06 - m, d.z + 0.06 + m)) return false; if (d.open > 0.02) { const s = doorPanel(d); if (segSegNear(ax, az, bx, bz, s[0], s[1], s[2], s[3], 0.04 + m)) return false; } }
  return bx > APT.x0 && bx < APT.x1 && bz > APT.z0 && bz < APT.z1;
}
function roomOf(x, z) { if (x < PXW(-1.6) && z < PZW(-0.6)) return 'bed'; if (x > PXW(3.2) && z < PZW(-1.8)) return 'bath'; return 'main'; }
// 3D ray vs boxes for the chase camera: returns the nearest hit fraction (0..1)
function camRay(ox, oy, oz, tx, ty, tz, skip) {
  let best = 1; const dx = tx - ox, dy = ty - oy, dz = tz - oz;
  const test = (x0, x1, y0, y1, z0, z1) => {
    let t0 = 0, t1 = best;
    for (const [o, d, a, b] of [[ox, dx, x0, x1], [oy, dy, y0, y1], [oz, dz, z0, z1]]) {
      if (Math.abs(d) < 1e-9) { if (o < a || o > b) return; } else { let ta = (a - o) / d, tb = (b - o) / d; if (ta > tb) { const s = ta; ta = tb; tb = s; } if (ta > t0) t0 = ta; if (tb < t1) t1 = tb; if (t0 > t1) return; }
    }
    if (t0 < best) best = t0;
  };
  const m = 0.1;
  for (const w of WALLS) test(w.x0 - m, w.x1 + m, 0, APT.H, w.z0 - m, w.z1 + m);
  for (const k in DOORS) { const d = DOORS[k]; if (d.open < 0.45) test(d.x0, d.x1, 0, 2.05, d.z - 0.1, d.z + 0.1); else if (k !== 'front') test(d.hinge - 0.08, d.hinge + 0.08, 0, 2.05, d.z - (d.x1 - d.x0), d.z); }   // open panels stand along the hinge side
  for (const b of FURN) if (b !== skip && (b.top - b.base > 0.2 || b.base > 0.3 && (b.x1 - b.x0) * (b.z1 - b.z0) > 0.25)) test(b.x0 - 0.05, b.x1 + 0.05, b.base, (b.id.startsWith('chair') ? 0.95 : b.top) + 0.05, b.z0 - 0.05, b.z1 + 0.05);   // chair backs are not in the box
  // people block the view too (not one the cat is standing in, or the one holding it), so the camera never ends up inside a pair of legs
  for (const h of HUM.concat(VIS)) { if (h.hidden || h.lying || h === CAT.heldBy) continue; const r = 0.24, top = h.y + 1.75 * ((h.look && h.look.s) || 1);
    if (Math.abs(ox - h.x) < r && Math.abs(oz - h.z) < r && oy < top) continue; test(h.x - r, h.x + r, h.y, top, h.z - r, h.z + r); }
  const [ux0, uz0] = P(-1.45, -4.44), [ux1, uz1] = P(2.35, -4.07); test(ux0, ux1, 1.5, 2.3, uz0 - 0.3, uz1);   // upper kitchen cabinets (they ride with the counter)
  return best;
}

// ---------- nav grid for humans ----------
const NAV = { cs: 0.2, w: Math.ceil((APT.x1 - APT.x0) / 0.2), h: Math.ceil((APT.z1 - APT.z0) / 0.2), blk: null };
function navBuild() {
  NAV.blk = new Uint8Array(NAV.w * NAV.h); const R = 0.23;
  for (let j = 0; j < NAV.h; j++) for (let i = 0; i < NAV.w; i++) {
    const x = APT.x0 + (i + .5) * NAV.cs, z = APT.z0 + (j + .5) * NAV.cs; let b = x < APT.x0 + R || x > APT.x1 - R || z < APT.z0 + R || z > APT.z1 - R;
    if (!b) for (const w of WALLS) if (inBox(w, x, z, R)) { b = true; break; }
    if (!b) for (const f of FURN) if (f.base < 1.4 && f.top > 0.1 && inBox(f, x, z, R)) { b = true; break; }
    if (!b) for (const k of ['bed', 'bath']) { const s = doorPanel(DOORS[k], 1); if (pushSeg({ x, z }, R, s[0], s[1], s[2], s[3])) { b = true; break; } }   // the open panel stands here
    NAV.blk[j * NAV.w + i] = b ? 1 : 0;
  }
}
const navI = (x, z) => [clamp(Math.floor((x - APT.x0) / NAV.cs), 0, NAV.w - 1), clamp(Math.floor((z - APT.z0) / NAV.cs), 0, NAV.h - 1)];
const navFree = (x, z) => { const [i, j] = navI(x, z); return !NAV.blk[j * NAV.w + i]; };
function navNearestFree(x, z) {
  if (navFree(x, z)) return [x, z];
  for (let r = 1; r < 8; r++) for (let a = 0; a < 16; a++) { const nx = x + Math.sin(a / 16 * TAU) * r * 0.15, nz = z + Math.cos(a / 16 * TAU) * r * 0.15; if (navFree(nx, nz)) return [nx, nz]; }
  return [x, z];
}
function navLine(ax, az, bx, bz) { const n = Math.ceil(d2(ax, az, bx, bz) / 0.08); for (let i = 1; i < n; i++) { const t = i / n; if (!navFree(lerp(ax, bx, t), lerp(az, bz, t))) return false; } return true; }
function navPath(ax, az, bx, bz) {
  [ax, az] = navNearestFree(ax, az); [bx, bz] = navNearestFree(bx, bz);
  if (navLine(ax, az, bx, bz)) return [[bx, bz]];
  const W = NAV.w, N = W * NAV.h, [si, sj] = navI(ax, az), [gi, gj] = navI(bx, bz), s = sj * W + si; let g = gj * W + gi;
  const gs = new Float32Array(N).fill(1e9), fs = new Float32Array(N).fill(1e9), from = new Int32Array(N).fill(-1), closed = new Uint8Array(N), open = [s];
  gs[s] = 0; fs[s] = 0; let near = s, nearH = 1e9;
  while (open.length) {
    let bi = 0; for (let k = 1; k < open.length; k++) if (fs[open[k]] < fs[open[bi]]) bi = k;
    const c = open[bi]; open[bi] = open[open.length - 1]; open.pop(); if (c === g) break; if (closed[c]) continue; closed[c] = 1;
    const ci = c % W, cj = (c / W) | 0, ch = hyp(ci - gi, cj - gj); if (ch < nearH) { nearH = ch; near = c; }
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      if (!di && !dj) continue; const ni = ci + di, nj = cj + dj; if (ni < 0 || nj < 0 || ni >= W || nj >= NAV.h) continue; const n = nj * W + ni; if (NAV.blk[n] || closed[n]) continue;
      if (di && dj && (NAV.blk[cj * W + ni] || NAV.blk[nj * W + ci])) continue;
      const ng = gs[c] + (di && dj ? 1.414 : 1); if (ng < gs[n]) { gs[n] = ng; from[n] = c; fs[n] = ng + hyp(ni - gi, nj - gj); open.push(n); }
    }
  }
  // the goal is walled off (a pocket behind furniture): walk to the closest reachable spot, never straight through
  if (from[g] < 0) { if (near === s) return [[ax, az]]; g = near; bx = APT.x0 + (g % W + .5) * NAV.cs; bz = APT.z0 + (((g / W) | 0) + .5) * NAV.cs; }
  const pts = []; for (let c = g; c >= 0; c = from[c]) pts.push([APT.x0 + (c % W + .5) * NAV.cs, APT.z0 + (((c / W) | 0) + .5) * NAV.cs]);
  pts.reverse(); pts[pts.length - 1] = [bx, bz];
  const out = []; let cx = ax, cz = az, i = 0;
  while (i < pts.length) { let j = pts.length - 1; while (j > i && !navLine(cx, cz, pts[j][0], pts[j][1])) j--; out.push(pts[j]); cx = pts[j][0]; cz = pts[j][1]; i = j + 1; }
  return out;
}

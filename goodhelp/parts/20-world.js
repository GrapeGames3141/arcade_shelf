// ---------- Good Help: the backyard ----------
// x east, z south. House on the north edge (z < -12), fences on the other three sides, Mr. Pruitt's patio and Pickles' pen beyond the east fence.
const GAME_KEY = 'goodhelp';
const YARD = { x0: -15, x1: 15, z0: -12, z1: 12 };
// solids: dog and people collide; top = height (the dog can step up 0.42 and jump 0.9)
const SOLIDS = [];
const solid = (x0, x1, z0, z1, top, o = {}) => { const s = Object.assign({ x0, x1, z0, z1, top }, o); SOLIDS.push(s); return s; };
// raised beds (top 0.3: walkable by the dog, a plant bed for the gardener)
const BEDS = {
  bulb: { x0: -11, x1: 1, z0: 8.2, z1: 10, name: 'the tulip bed' },
  veg1: { x0: 5, x1: 9.5, z0: -7, z1: -5.2, name: 'the carrots' },
  veg2: { x0: 5, x1: 9.5, z0: -2.6, z1: -0.8, name: 'the lettuce' },
  veg3: { x0: 5, x1: 9.5, z0: 1.8, z1: 3.6, name: 'the tomatoes' }
};
const BED_H = 0.3;
const SPOT = {
  porch: [1.5, -11.0], door: [0, -12.4], spigot: [-6, -11.6], step: [0, -10.2], bench: [-3.4, -11.1], shed: [-11.4, 3.6], compost: [-11.6, -6.6],
  birdbath: [-4, 2], gnome: [-1.6, 7.3], tree: [-7, -3.5], apple: [10.5, -9.5], gap: [15, 6.5], gate: [-15, 10.5], pumpkin: [10.5, 8.5],
  pruitt: [17.4, -3.4], window: [3.6, -12.05], grill: [18.4, -1.6]
};
const COMPOST = { x0: -13.2, x1: -10.6, z0: -8.0, z1: -5.4, heapY: 0.55 };
const SHED = { x0: -13.8, x1: -9.6, z0: -0.4, z1: 3.0 };
let WORLD_BUILT = false;
function bedAt(x, z, pad = 0) { for (const k in BEDS) { const b = BEDS[k]; if (x > b.x0 - pad && x < b.x1 + pad && z > b.z0 - pad && z < b.z1 + pad) return k; } return null; }
function inYard(x, z) { return x > YARD.x0 && x < YARD.x1 && z > YARD.z0 && z < YARD.z1; }
function buildSolids() {
  SOLIDS.length = 0;
  solid(-16, 16, -18, -12, 6, { house: true });                   // house
  solid(-4.5, 4.5, -12, -10.6, 0.36, { deck: true });             // back deck (step up)
  solid(-16, -15, -12, 13, 1.8, { fence: true }); solid(15, 16, -12, 5.6, 1.8, { fence: true }); solid(15, 16, 7.4, 13, 1.8, { fence: true });
  solid(-15, 15, 12, 13, 1.8, { fence: true });
  solid(SHED.x0, SHED.x1, SHED.z0, SHED.z1, 2.6, { shed: true });
  solid(COMPOST.x0, COMPOST.x1, COMPOST.z0, COMPOST.z0 + 0.15, 0.9); solid(COMPOST.x0, COMPOST.x0 + 0.15, COMPOST.z0, COMPOST.z1, 0.9); solid(COMPOST.x1 - 0.15, COMPOST.x1, COMPOST.z0, COMPOST.z1, 0.9);
  solid(-7.35, -6.65, -3.85, -3.15, 3.5, { tree: true }); solid(10.15, 10.85, -9.85, -9.15, 3, { tree: true });
  solid(-4.25, -3.75, 1.75, 2.25, 0.85, { birdbath: true });
  for (const k in BEDS) { const b = BEDS[k]; solid(b.x0, b.x1, b.z0, b.z1, BED_H, { bed: k }); }
  // the far side of the east fence (neighbour's yard, only reachable by water)
  solid(16, 26, -12, 13, 0.0, { far: true });
}
// highest walkable support under (x,z) no higher than y + step
function supportAt(x, z, y, step = 0.42) {
  let top = 0;
  for (const s of SOLIDS) if (x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1 && s.top <= y + step && s.top > top) top = s.top;
  if (x > COMPOST.x0 + 0.15 && x < COMPOST.x1 - 0.15 && z > COMPOST.z0 + 0.15 && z < COMPOST.z1 && y > 0.2) top = Math.max(top, COMPOST.heapY);
  return top;
}
// push a circle out of anything taller than y + step
function collideCircle(p, r, y, step = 0.42) {
  for (const s of SOLIDS) {
    if (s.top <= y + step) continue;
    const cx = clamp(p.x, s.x0, s.x1), cz = clamp(p.z, s.z0, s.z1), dx = p.x - cx, dz = p.z - cz, d = hyp(dx, dz);
    if (d < r) {
      if (d > 1e-5) { p.x = cx + dx / d * r; p.z = cz + dz / d * r; }
      else { const l = p.x - s.x0, rr = s.x1 - p.x, t = p.z - s.z0, b = s.z1 - p.z, m = Math.min(l, rr, t, b); if (m === l) p.x = s.x0 - r; else if (m === rr) p.x = s.x1 + r; else if (m === t) p.z = s.z0 - r; else p.z = s.z1 + r; }
    }
  }
  p.x = clamp(p.x, YARD.x0 + r, YARD.x1 - r); p.z = clamp(p.z, YARD.z0 + r, YARD.z1 - r);
}
// people: everything solid except the beds and the deck blocks them (Gail kneels beside beds, not in them)
function humanCollide(h) {
  if (h.noCollide) return;
  const p = { x: h.x, z: h.z };
  for (const s of SOLIDS) {
    if (s.far || s.deck) continue; if (s.bed && !h.avoidBeds) continue;
    const cx = clamp(p.x, s.x0, s.x1), cz = clamp(p.z, s.z0, s.z1), dx = p.x - cx, dz = p.z - cz, d = hyp(dx, dz), r = 0.28;
    if (d < r && d > 1e-5) { p.x = cx + dx / d * r; p.z = cz + dz / d * r; }
  }
  if (!h.outside) { p.x = clamp(p.x, YARD.x0 + 0.3, YARD.x1 - 0.3); p.z = clamp(p.z, YARD.z0 + 0.3, YARD.z1 - 0.3); }
  h.x = p.x; h.z = p.z;
}
function losClear(ax, az, bx, bz) {
  const n = Math.ceil(d2(ax, az, bx, bz) / 0.4);
  for (let i = 1; i < n; i++) { const t = i / n, x = lerp(ax, bx, t), z = lerp(az, bz, t); for (const s of SOLIDS) if ((s.shed || s.house || s.fence) && x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1) return false; }
  return true;
}
const CAMBOX = [];
function buildNav() {
  navBuild(YARD.x0, YARD.z0, YARD.x1, YARD.z1, 0.5, (x, z) => { for (const s of SOLIDS) { if (s.far || s.deck || s.bed) continue; if (x > s.x0 - 0.3 && x < s.x1 + 0.3 && z > s.z0 - 0.3 && z < s.z1 + 0.3) return true; } return false; });
  CAMBOX.length = 0;
  for (const s of SOLIDS) if (s.house || s.shed || s.fence || s.tree) CAMBOX.push({ x0: s.x0, x1: s.x1, y0: 0, y1: s.top, z0: s.z0, z1: s.z1 });
  CAMBOX.push({ x0: -16, x1: 16, y0: 0, y1: 9, z0: -30, z1: -12.3 });
}

// ---------- static scene ----------
const COL = {
  grass: C('#6fa045'), soil: C('#6b4a31'), plank: C('#a87b4f'), plankD: C('#8a6038'), siding: C('#ded3bd'), trim: C('#f7f4ec'), roof: C('#6d4c45'),
  fence: C('#c9a66f'), deck: C('#b98858'), shed: C('#9a5a46'), glass: C('#7aa6c9'), door: C('#3f6f8f'), stone: C('#b8b4aa'), leaf: C('#4f8f3a'), leaf2: C('#6aa84a'), bark: C('#7a5a3c'),
  gnomeHat: C('#d23b2f'), gnomeBeard: C('#f2efe8'), gnomeCoat: C('#3d6db5'), pumpkin: C('#e8892a'), lettuce: C('#8ccf5a'), carrot: C('#5fae3e'), tomato: C('#d9412f'),
  tulip: C('#e9506a'), tulip2: C('#f2c641')
};
function buildStatic() {
  for (const p of PRIMS) { SET.room[p].clear(); SET.stat[p].clear(); }
  TGT = SET.room;
  // ground: lawn, the neighbour's lawn, a wide field beyond
  box(0, -0.05, 0, 34, 0.1, 30, COL.grass, 0, [8, 0, 0, 0]);
  box(21, -0.05, 0.5, 12, 0.1, 25, shade(COL.grass, 0.95), 0, [8, 0, 0, 0]);
  box(0, -0.12, 0, 140, 0.1, 140, shade(COL.grass, 0.9), 0, [8, 0, 0, 0]);
  // stepping-stone path from the deck
  for (let i = 0; i < 9; i++) { const z = -9.6 + i * 1.6, x = Math.sin(i * 0.7) * 0.8; put('cyl', x, 0.01, z, i, 0, 0, 0.75, 0.04, 0.6, COL.stone); }
  TGT = SET.stat;
  // ---- house ----
  box(0, 2.4, -15, 32, 4.8, 6, COL.siding, 0, [14, 0, 0, 0]);
  box(0, 0.25, -12.05, 32.2, 0.5, 0.2, shade(COL.stone, 0.9));
  // gable roof
  put('box', 0, 5.55, -13.6, 0, 0.62, 0, 33, 0.25, 4.4, COL.roof, [15, 0, 0, 0]);
  put('box', 0, 5.55, -16.4, 0, -0.62, 0, 33, 0.25, 4.4, COL.roof, [15, 0, 0, 0]);
  box(0, 6.85, -15, 33, 0.25, 0.4, shade(COL.roof, 0.8));
  // windows + back door
  for (const wx of [-10, -5.6, 3.6, 8.5, 12.5]) { box(wx, 2.2, -11.96, 1.6, 1.35, 0.06, COL.trim); box(wx, 2.2, -11.92, 1.35, 1.1, 0.06, COL.glass); box(wx, 2.2, -11.89, 0.06, 1.1, 0.04, COL.trim); box(wx, 2.2, -11.89, 1.35, 0.06, 0.04, COL.trim); box(wx, 1.45, -11.85, 1.8, 0.1, 0.2, COL.trim); }
  box(0, 1.4, -11.95, 1.2, 2.3, 0.08, COL.trim); box(0, 1.38, -11.9, 1.0, 2.15, 0.06, COL.door); sph(0.38, 1.3, -11.85, 0.04, C('#e3c15a'));
  for (const wx of [-1.8, 1.8]) { box(wx, 3.3, -11.92, 0.18, 0.28, 0.12, C('#3a3a3a')); sph(wx, 3.15, -11.85, 0.1, C('#fff6c4', 0.4)); }
  // deck
  box(0, 0.18, -11.3, 9, 0.36, 1.4, COL.deck, 0, [1, 0, 0, 0]);
  box(0, 0.09, -10.35, 3, 0.18, 0.5, COL.deck, 0, [1, 0, 0, 0]);
  // porch railing: posts at the corners, mid-span and both sides of the step, a capped top rail, a bottom rail, balusters
  { const z = -10.65, T = COL.trim;
    for (const x of [-4.4, -2.4, -0.5, 0.5, 2.4, 4.4]) { box(x, 0.68, z, 0.12, 0.96, 0.12, T); box(x, 1.18, z, 0.16, 0.05, 0.16, T); }
    for (const [a, b] of [[-4.4, -0.5], [0.5, 4.4]]) { const c = (a + b) / 2, L = b - a; box(c, 1.1, z, L, 0.07, 0.1, T); box(c, 1.15, z, L + 0.06, 0.03, 0.13, shade(T, 0.95)); box(c, 0.46, z, L, 0.05, 0.07, T);
      for (let x = a + 0.22; x < b - 0.1; x += 0.22) box(x, 0.78, z, 0.035, 0.62, 0.035, T); } }
  // bench + mug spot on the deck
  box(SPOT.bench[0], 0.58, SPOT.bench[1] - 0.2, 1.6, 0.06, 0.45, COL.plankD); for (const dx of [-0.7, 0.7]) box(SPOT.bench[0] + dx, 0.47, SPOT.bench[1] - 0.2, 0.08, 0.22, 0.4, COL.plankD); box(SPOT.bench[0], 0.85, SPOT.bench[1] - 0.42, 1.6, 0.45, 0.06, COL.plankD);
  // spigot + hose reel
  box(SPOT.spigot[0], 0.55, -11.9, 0.08, 0.08, 0.2, C('#9aa0a6')); cyl(SPOT.spigot[0], 0.7, -11.84, 0.05, 0.03, C('#c94a3a'));
  cyl(SPOT.spigot[0] - 1.0, 0.35, -11.6, 0.33, 0.25, C('#2f7a3e'), 0, Math.PI / 2);
  // ---- fences ----
  const fenceRun = (x0, z0, x1, z1) => { const L = d2(x0, z0, x1, z1), ang = Math.atan2(x1 - x0, z1 - z0); put('box', (x0 + x1) / 2, 0.9, (z0 + z1) / 2, ang, 0, 0, 0.06, 1.8, L, COL.fence, [16, 0, 0, 0]); for (let t = 0; t <= L; t += 2.4) { const x = lerp(x0, x1, t / L), z = lerp(z0, z1, t / L); box(x, 0.95, z, 0.14, 1.9, 0.14, shade(COL.fence, 0.85)); } };
  fenceRun(-15, -12, -15, 9.6); fenceRun(-15, 11.4, -15, 12.5); fenceRun(-15, 12.5, 15, 12.5); fenceRun(15, 12.5, 15, 7.4); fenceRun(15, 5.6, 15, -12);
  // gate (west) + the loose boards at the gap (east)
  box(-15, 0.9, 10.5, 0.08, 1.7, 1.8, shade(COL.fence, 0.92), 0, [16, 0, 0, 0]); box(-14.95, 1.0, 10.5, 0.06, 0.1, 1.8, COL.plankD);
  put('box', 15.05, 0.55, 6.1, 0, 0, 0.5, 0.06, 1.3, 0.25, COL.fence); put('box', 15.1, 0.5, 6.9, 0, 0, -0.35, 0.06, 1.2, 0.25, COL.fence);
  // ---- shed ----
  box((SHED.x0 + SHED.x1) / 2, 1.2, (SHED.z0 + SHED.z1) / 2, SHED.x1 - SHED.x0, 2.4, SHED.z1 - SHED.z0, COL.shed, 0, [16, 0, 0, 0]);
  put('box', (SHED.x0 + SHED.x1) / 2, 2.7, SHED.z0 + 0.8, 0, 0.5, 0, SHED.x1 - SHED.x0 + 0.3, 0.12, 2.1, COL.roof, [15, 0, 0, 0]);
  put('box', (SHED.x0 + SHED.x1) / 2, 2.7, SHED.z1 - 0.8, 0, -0.5, 0, SHED.x1 - SHED.x0 + 0.3, 0.12, 2.1, COL.roof, [15, 0, 0, 0]);
  box(SHED.x1 + 0.03, 1.0, 1.3, 0.06, 2.0, 1.2, C('#e9e1cf')); box(SHED.x1 + 0.06, 1.0, 1.3, 0.04, 1.85, 0.05, shade(COL.shed, 0.7));
  // ---- compost bin ----
  box((COMPOST.x0 + COMPOST.x1) / 2, 0.45, COMPOST.z0 + 0.07, COMPOST.x1 - COMPOST.x0, 0.9, 0.14, COL.plankD, 0, [16, 0, 0, 0]);
  box(COMPOST.x0 + 0.07, 0.45, (COMPOST.z0 + COMPOST.z1) / 2, 0.14, 0.9, COMPOST.z1 - COMPOST.z0, COL.plankD, 0, [16, 0, 0, 0]);
  box(COMPOST.x1 - 0.07, 0.45, (COMPOST.z0 + COMPOST.z1) / 2, 0.14, 0.9, COMPOST.z1 - COMPOST.z0, COL.plankD, 0, [16, 0, 0, 0]);
  sph((COMPOST.x0 + COMPOST.x1) / 2, 0.15, (COMPOST.z0 + COMPOST.z1) / 2 + 0.1, 1.2, C('#4e3a24'), 0.5);
  for (let i = 0; i < 9; i++) sph(COMPOST.x0 + 0.5 + (i % 3) * 0.8, 0.42 + (i % 2) * 0.05, COMPOST.z0 + 0.6 + Math.floor(i / 3) * 0.7, 0.18, pick([C('#7c6a2e'), C('#9b8a3a'), C('#5b4a2a'), C('#c9b06a')]), 0.6);
  // ---- trees ----
  const tree = (x, z, s, apples) => cartoonTree(x, 0, z, { h: 2.7 * s, r: 0.28 * s, crown: 1.75 * s, bark: COL.bark, leaf: COL.leaf, leaf2: COL.leaf2, seed: Math.round(x * 5 + z * 3), straight: true, fruit: apples ? COL.tomato : null });
  tree(SPOT.tree[0], SPOT.tree[1], 1.15, false); tree(SPOT.apple[0], SPOT.apple[1], 0.9, true);
  // bird bath
  { const [bx, bz] = SPOT.birdbath, st = COL.stone, dk = shade(st, 0.88);
    // a square plinth, a turned baluster pedestal, then a shallow bowl with a rolled rim and water in it
    box(bx, 0.06, bz, 0.56, 0.12, 0.56, dk); box(bx, 0.15, bz, 0.44, 0.08, 0.44, st);
    put('cone', bx, 0.19, bz, 0, 0, 0, 0.34, 0.22, 0.34, st); put('sph', bx, 0.42, bz, 0, 0, 0, 0.26, 0.2, 0.26, st); cyl(bx, 0.6, bz, 0.08, 0.3, st); put('sph', bx, 0.74, bz, 0, 0, 0, 0.22, 0.08, 0.22, dk);
    put('sph', bx, 0.8, bz, 0, 0, 0, 1.0, 0.22, 1.0, st);
    cyl(bx, 0.87, bz, 0.52, 0.07, st); put('sph', bx, 0.9, bz, 0, 0, 0, 1.04, 0.07, 1.04, shade(st, 1.06));
    TGT = SET.glass; put('cyl', bx, 0.88, bz, 0, 0, 0, 0.88, 0.02, 0.88, C('#8fc6e0', 0.2), [11, 0, 0, 0]); TGT = SET.stat; }
  // beds (planks + soil)
  for (const k in BEDS) {
    const b = BEDS[k], cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2, w = b.x1 - b.x0, d = b.z1 - b.z0;
    box(cx, BED_H / 2, b.z0 + 0.05, w, BED_H, 0.1, COL.plank, 0, [16, 0, 0, 0]); box(cx, BED_H / 2, b.z1 - 0.05, w, BED_H, 0.1, COL.plank, 0, [16, 0, 0, 0]);
    box(b.x0 + 0.05, BED_H / 2, cz, 0.1, BED_H, d, COL.plank, 0, [16, 0, 0, 0]); box(b.x1 - 0.05, BED_H / 2, cz, 0.1, BED_H, d, COL.plank, 0, [16, 0, 0, 0]);
    box(cx, BED_H - 0.04, cz, w - 0.2, 0.06, d - 0.2, COL.soil, 0, [9, 0, 0, 0]);
  }
  // tomato cages + carrots (static); lettuce is dynamic (it can be eaten)
  // tomato plants in wire cages: a stem, leafy clumps climbing the cage, trusses of tomatoes (ripe, ripening and green) with green tops
  for (let i = 0; i < 4; i++) { const x = 5.6 + i * 1.1, z = 2.7, wire = C('#9aa0a6'), lf = shade(COL.carrot, 0.95), lf2 = shade(COL.carrot, 1.15);
    for (let k = 0; k < 3; k++) cyl(x, 0.55 + k * 0.32, z, 0.2 + k * 0.03, 0.015, wire); for (let k = 0; k < 4; k++) cyl(x + Math.sin(k * 1.57) * 0.21, 0.72, z + Math.cos(k * 1.57) * 0.21, 0.01, 0.95, wire);
    limb(x, 0.3, z, x + 0.03, 1.1, z - 0.02, 0.02, shade(COL.carrot, 0.75));
    for (let k = 0; k < 9; k++) { const a = k * 2.3 + i, y = 0.45 + k * 0.075, r = 0.11 + (k % 3) * 0.025; put('sph', x + Math.sin(a) * r, y, z + Math.cos(a) * r, a, 0, 0.5, 0.2, 0.08, 0.13, k % 2 ? lf : lf2); limb(x, y - 0.03, z, x + Math.sin(a) * r * 0.8, y, z + Math.cos(a) * r * 0.8, 0.008, shade(COL.carrot, 0.8)); }
    for (let t = 0; t < 3; t++) { const a = t * 2.1 + i * 0.7, tx = x + Math.sin(a) * 0.15, tz = z + Math.cos(a) * 0.15, ty = 0.55 + t * 0.17;
      for (let f = 0; f < 3; f++) { const fx = tx + (f - 1) * 0.055, fy = ty - Math.abs(f - 1) * 0.04, col = [COL.tomato, C('#ef8a3a'), C('#8ccf5a')][(t + f + i) % 3 === 2 && t === 2 ? 2 : (t + f) % 3 === 1 ? 1 : 0];
        put('sph', fx, fy, tz, 0, 0, 0, 0.085, 0.075, 0.085, col); put('cone', fx, fy + 0.035, tz, 0, 0, 0, 0.045, 0.02, 0.045, shade(COL.carrot, 0.9)); } } }
  // carrots: feathery tops fanning out, with orange shoulders showing at the soil
  for (let i = 0; i < 9; i++) for (let k = 0; k < 2; k++) { const x = 5.5 + i * 0.47, z = -6.5 + k * 0.7, top = BED_H;
    put('cyl', x, top + 0.01, z, 0, 0, 0, 0.075, 0.04, 0.075, C('#ef7a2a'));
    for (let f = 0; f < 5; f++) { const a = f / 5 * TAU + i, ex = x + Math.sin(a) * 0.09, ez = z + Math.cos(a) * 0.09, ey = top + 0.2 + (f % 2) * 0.05;
      limb(x, top + 0.02, z, ex, ey, ez, 0.006, COL.carrot); for (let l = 0; l < 3; l++) put('sph', lerp(x, ex, 0.5 + l * 0.22), lerp(top, ey, 0.5 + l * 0.22), lerp(z, ez, 0.5 + l * 0.22), a, 0, 0, 0.05, 0.012, 0.03, shade(COL.carrot, 1 + l * 0.06)); } }

  // ---- the neighbour's side: patio, grill, Pickles' pen ----
  box(19.5, 0.03, -3, 6, 0.06, 5, shade(COL.stone, 1.05), 0, [12, 0, 0, 0]);
  { const [gx, gz] = SPOT.grill, blk = C('#2a2a2e'), steel = C('#9aa0a6');
    // a kettle grill: bowl, domed lid with a handle and vent, three legs, two wheels, a side table
    put('sph', gx, 0.82, gz, 0, 0, 0, 0.72, 0.5, 0.72, blk); put('sph', gx, 0.88, gz, 0, 0, 0, 0.7, 0.42, 0.7, shade(blk, 1.15));
    box(gx, 0.89, gz, 0.74, 0.02, 0.74, steel); cyl(gx, 1.1, gz, 0.04, 0.04, steel); box(gx, 1.15, gz, 0.18, 0.04, 0.04, C('#5a3e2c'));
    for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + 0.5; limb(gx + Math.sin(a) * 0.22, 0.66, gz + Math.cos(a) * 0.22, gx + Math.sin(a) * 0.36, 0.0, gz + Math.cos(a) * 0.36, 0.022, steel); }
    for (const s2 of [-1, 1]) cyl(gx + s2 * 0.36, 0.07, gz + 0.15, 0.07, 0.04, blk, 0, Math.PI / 2);
    box(gx + 0.62, 0.7, gz, 0.45, 0.04, 0.4, C('#b08a5a')); limb(gx + 0.8, 0.68, gz, gx + 0.8, 0.0, gz, 0.02, steel); }
  box(22, 2.2, -14, 12, 4.4, 5, C('#cfd8dc'), 0, [14, 0, 0, 0]);
  for (let i = 0; i < 6; i++) box(18 + i * 1.6, 0.6, 10.5, 0.1, 1.2, 0.1, C('#c8c2b0'));
  box(22, 0.95, 10.5, 8, 0.05, 0.05, C('#c8c2b0')); box(22, 0.45, 10.5, 8, 0.05, 0.05, C('#c8c2b0'));
  box(24, 0.7, 8.5, 2.2, 1.4, 1.8, C('#c96f4a')); put('box', 24, 1.55, 8.5, 0, 0, 0.3, 2.6, 0.12, 2.0, COL.roof);
  // far backdrop: hedges and trees beyond the fences
  for (let i = 0; i < 16; i++) { const x = -26 + i * 3.6; sph(x, 1.2, 17 + Math.sin(i) * 1.5, 2.2, i % 2 ? COL.leaf : COL.leaf2); }
  for (let i = 0; i < 10; i++) { const z = -10 + i * 2.6; sph(-19 + Math.sin(i * 1.7), 1.4, z, 2.2, i % 2 ? COL.leaf : COL.leaf2); }
  TGT = SET.dyn;
}
// sun and sky, set per lesson (time of day)
function setSky(kind) {
  if (kind === 'evening') { setLightDir(-0.7, 0.42, 0.35); LIGHT.key = [1.0, 0.72, 0.5]; LIGHT.sky = [0.36, 0.36, 0.48]; LIGHT.gnd = [0.26, 0.21, 0.16]; LIGHT.fog = [0.92, 0.72, 0.56, 0.012]; LIGHT.bg = [0.9, 0.66, 0.5]; }
  else if (kind === 'noon') { setLightDir(0.25, 0.92, 0.3); LIGHT.key = [0.92, 0.88, 0.78]; LIGHT.sky = [0.42, 0.48, 0.58]; LIGHT.gnd = [0.28, 0.27, 0.2]; LIGHT.fog = [0.72, 0.84, 0.95, 0.008]; LIGHT.bg = [0.52, 0.72, 0.94]; }
  else { setLightDir(0.55, 0.62, 0.45); LIGHT.key = [0.92, 0.84, 0.72]; LIGHT.sky = [0.4, 0.47, 0.58]; LIGHT.gnd = [0.28, 0.26, 0.2]; LIGHT.fog = [0.78, 0.86, 0.95, 0.009]; LIGHT.bg = [0.6, 0.78, 0.95]; }
  LIGHT.ext = 13; LIGHT.inkFar = 34; CAM.far = 120; CAM.near = 0.12;
}

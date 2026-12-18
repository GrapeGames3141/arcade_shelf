// Things that are not ants: brood, seeds, leaf pieces, crumbs, refuse, the dead, food on the surface, droplets.
const IK = { EGG: 1, LARVA: 2, PUPA: 3, COCOON: 4, SEED: 5, HUSK: 6, LEAFBIT: 7, CRUMB: 8, DEAD: 9, SHELL: 10, SCRAP: 11, FOOD: 20, DROP: 21 };
const IK_BROOD = (k) => k >= 1 && k <= 4;
const IK_REFUSE = (k) => k === IK.HUSK || k === IK.SHELL || k === IK.SCRAP || k === IK.DEAD;
let ITEMS = [];
let itemSeq = 1;
const itemById = new Map();

function addItem(kind, x, y, o) {
  const it = Object.assign({ id: itemSeq++, kind, x, y, z: -1.5, rot: rnd() * TAU, tilt: rnd(), held: 0, loc: 'floor', ch: 0,
    size: 0.6, age: 0, prog: 0, hunger: 1, caste: 'worker', amt: 1, max: 1, food: '', cuts: null, col: 0, mold: 0, gone: false, settle: 0 }, o || {});
  ITEMS.push(it); itemById.set(it.id, it);
  return it;
}
function removeItem(it) { if (!it || it.gone) return; it.gone = true; itemById.delete(it.id); if (it.held) { const a = antById.get(it.held); if (a && a.carry && a.carry.item === it) a.carry = null; } }
function compactItems() { ITEMS = ITEMS.filter((it) => !it.gone); }

// adult length of a brood item once it ecloses
function broodLen(it) { const c = W.sp.castes[it.caste] || W.sp.castes.worker; return c.len; }
function broodSize(it) {
  const L = broodLen(it);
  if (it.kind === IK.EGG) return 0.55;
  if (it.kind === IK.LARVA) return lerp(0.7, Math.max(1.1, L * 0.34), clamp(it.prog, 0, 1));
  if (it.kind === IK.PUPA) return L * 0.8;
  if (it.kind === IK.COCOON) return L * 0.88;
  return 0.6;
}

// ---- resting places ----
// Floors are lists of points along the bottom of a chamber. Piles: eggs in the middle, larvae to one side,
// pupae to the other (real colonies sort their brood like this), stores at the ends.
function floorRegion(e, region) {
  const f = chamberFloor(e);
  if (!f.length) return [];
  const n = f.length;
  let a = 0, b = n;
  if (region === 'eggs') { a = Math.floor(n * 0.4); b = Math.ceil(n * 0.6); }
  else if (region === 'larvae') { a = Math.floor(n * 0.14); b = Math.ceil(n * 0.42); }
  else if (region === 'pupae') { a = Math.floor(n * 0.58); b = Math.ceil(n * 0.88); }
  else if (region === 'store') { a = Math.floor(n * 0.86); b = n; }
  else if (region === 'store2') { a = 0; b = Math.ceil(n * 0.14); }
  else if (region === 'mid') { a = Math.floor(n * 0.25); b = Math.ceil(n * 0.75); }
  const out = f.slice(a, Math.max(a + 1, b));
  return out.length ? out : f;
}
// how tall an item is when it lies down
function itemThick(it) {
  const k = it.kind, s = it.size;
  return k === IK.PUPA || k === IK.COCOON || k === IK.SHELL || k === IK.DEAD ? s * 0.3 : k === IK.LARVA ? s * 0.55 : k === IK.LEAFBIT ? 0.3 : s * 0.65;
}
function headroom(x, y) { let h = 0; while (h < 30 && !solidXY(x, y + h + 0.25)) h += 0.25; return h; }
function settleOn(it, x, yFloor, e) {
  // stack on whatever is already lying there, but never above the ceiling
  const th = itemThick(it);
  let h = 0;
  for (const o of ITEMS) {
    if (o === it || o.gone || o.held || o.ch !== (e ? e.id : 0) || o.kind === IK.FOOD) continue;
    const reach = (o.size + it.size) * 0.36;
    if (Math.abs(o.x - x) < reach && o.y < yFloor + 6) h = Math.max(h, o.y - yFloor + itemThick(o) * 0.5 - Math.abs(o.x - x) * 0.35);
  }
  const room = headroom(x, yFloor) - th - 0.6;
  h = clamp(h * 0.85, 0, Math.max(0, room));
  it.x = x; it.y = yFloor + th * 0.5 + h;
  const d = depthAt(x, it.y + 0.2);
  it.z = -clamp(d * rr(0.3, 0.75), 0.35, DMAX - 0.4);
  it.ch = e ? e.id : 0; it.held = 0;
}
function placeIn(it, e, region) {
  const pts = floorRegion(e, region);
  if (!pts.length) { const c = queenChamber(); if (c && c !== e) return placeIn(it, c, region); it.ch = e.id; return; }
  const p = pts[Math.floor(rnd() * pts.length)];
  it.loc = region;
  it.size = IK_BROOD(it.kind) ? broodSize(it) : it.size;
  settleOn(it, p[0] + rr(-0.25, 0.25), p[1], e);
}
// on the open surface (above ground); z picks a lane between the panes
function placeSurface(it, x) {
  x = clamp(x, 3, FW - 3);
  it.x = x; it.y = groundRawAt(x) + it.size * 0.4; it.z = it.zl || (it.zl = -rr(2, TH - 2));
  it.loc = 'surface'; it.ch = 0; it.held = 0;
}
// items that lost their footing (digging under them, sand sliding over them) fall or climb out
function settleItems(budget) {
  let n = 0;
  for (const it of ITEMS) {
    if (it.gone || it.held || it.kind === IK.DROP) continue;
    if (++it.settle % 8 !== 0) continue;
    if (n++ > budget) break;
    if (it.loc === 'surface' || it.kind === IK.FOOD) {
      const gy = groundRawAt(it.x) + it.size * 0.4;
      if (Math.abs(it.y - gy) > 0.3) it.y = gy;
      continue;
    }
    if (solidXY(it.x, it.y)) { // buried: climb out along the distance gradient
      const g = sdfGrad(it.x, it.y, [0, 0]);
      for (let s = 0; s < 6 && solidXY(it.x, it.y); s++) { it.x += g[0] * 0.5; it.y += g[1] * 0.5; }
    } else if (!solidXY(it.x, it.y - it.size * 0.5 - 0.6)) {
      let y = it.y;
      while (y > 0 && !solidXY(it.x, y - it.size * 0.5 - 0.3)) y -= 0.25;
      const e = EL[(plan[cellOf(it.x, y)] || 1) - 1];
      settleOn(it, it.x, y - it.size * 0.36, e && e.kind === 'chamber' ? e : null);
    }
  }
}

// ---- food on the surface ----
const FOOD_R = { seeds: 6, cricket: 5.5, honey: 3.2, sugarwater: 9, leaf: 9, petals: 7, apple: 6.5 };
function placeFood(key, x) {
  const f = FOODS[key];
  x = clamp(x, 14, FW - 14);
  const it = addItem(IK.FOOD, x, 0, { food: key, amt: f.amount, max: f.amount, size: FOOD_R[key] || 5, found: false, foundT: rr(25, 80), cuts: [], col: rnd() });
  it.zl = -rr(3.5, TH - 3.5);
  placeSurface(it, x);
  if (key === 'seeds') {
    for (let n = 0; n < f.amount; n++) {
      const s = addItem(IK.SEED, 0, 0, { size: rr(0.75, 1.05), col: rnd(), food: 'seeds', src: it.id });
      s.zl = -rr(1.5, TH - 1.5);
      placeSurface(s, x + rr(-7, 7));
    }
  }
  return it;
}
const foodLeft = (it) => it.amt > 0.01;
function foodColor(key, it) {
  if (key === 'petals') return [0.85, 0.18, 0.3];
  if (key === 'leaf') return [0.13, 0.36, 0.06];
  if (key === 'apple') return [0.86, 0.74, 0.5];
  if (key === 'cricket') return [0.32, 0.2, 0.1];
  return [0.5, 0.4, 0.2];
}

// ---- mist droplets on the surface (the ants drink them) ----
function addDrops(x) {
  const n = ri(6, 11);
  for (let i = 0; i < n; i++) {
    const d = addItem(IK.DROP, 0, 0, { size: rr(0.5, 1.4), amt: 1 });
    d.zl = -rr(1.2, TH - 1.2);
    placeSurface(d, x + rr(-15, 15));
  }
}

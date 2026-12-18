// Nest plans. Each species gets a different architecture, laid out as a list of elements (shafts, tunnels,
// chambers) in the order the colony will dig them. Plan cells are only a wish list: workers dig them pellet
// by pellet from whatever face is exposed, so the nest grows the way a real one does.
const EL = [];
const frontF = new Uint8Array(GN), dugF = new Uint8Array(GN);
let frontier = [];
let frontVer = 0;

function addEl(kind, role, o) {
  const e = Object.assign({ id: EL.length + 1, kind, role, cells: null, total: 0, dug: 0, active: false, done: false,
    cx: 0, cy: 0, rx: 0, ry: 0, bx0: 1e9, by0: 1e9, bx1: -1e9, by1: -1e9, starter: false, floor: null }, o || {});
  EL.push(e);
  return e;
}
function planCell(e, x, y) {
  const k = cellOf(x, y);
  if (k < 0 || plan[k] || !isDiggable(mat[k])) return;
  plan[k] = e.id;
  if (x < e.bx0) e.bx0 = x; if (x > e.bx1) e.bx1 = x; if (y < e.by0) e.by0 = y; if (y > e.by1) e.by1 = y;
}
function stampDisk(e, cx, cy, r) {
  for (let y = cy - r; y <= cy + r; y += CS) for (let x = cx - r; x <= cx + r; x += CS) {
    const dx = x - cx, dy = y - cy;
    if (dx * dx + dy * dy <= r * r) planCell(e, x, y);
  }
}
function planPath(e, pts, r) {
  for (let n = 0; n + 1 < pts.length; n++) {
    const [x0, y0] = pts[n], [x1, y1] = pts[n + 1];
    const L = Math.hypot(x1 - x0, y1 - y0), steps = Math.max(1, Math.ceil(L / 0.35));
    for (let s = 0; s <= steps; s++) { const t = s / steps; stampDisk(e, lerp(x0, x1, t), lerp(y0, y1, t), typeof r === 'function' ? r(t) : r); }
  }
}
// a chamber: an ellipse with a flatter floor and a slightly noisy outline
function planChamber(e, cx, cy, rx, ry, flat) {
  e.cx = cx; e.cy = cy; e.rx = rx; e.ry = ry;
  const seed = rnd() * 50;
  for (let y = cy - ry - 1; y <= cy + ry + 1; y += CS) for (let x = cx - rx - 1; x <= cx + rx + 1; x += CS) {
    const dx = (x - cx) / rx;
    let dy = (y - cy) / ry;
    if (flat && dy < 0) dy /= 0.58;
    const a = Math.atan2(dy, dx), nn = 0.1 * (vnoise(Math.cos(a) * 2.2 + seed, Math.sin(a) * 2.2) - 0.5);
    if (dx * dx + dy * dy < 1 + nn) planCell(e, x, y);
  }
}
function finishPlan() {
  for (const e of EL) {
    const out = [];
    const i0 = Math.max(0, Math.floor(e.bx0 / CS) - 1), i1 = Math.min(GW - 1, Math.floor(e.bx1 / CS) + 1);
    const j0 = Math.max(0, Math.floor(e.by0 / CS) - 1), j1 = Math.min(GH - 1, Math.floor(e.by1 / CS) + 1);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = j * GW + i; if (plan[k] === e.id) out.push(k); }
    e.cells = Int32Array.from(out); e.total = out.length;
    if (!e.rx) { e.cx = (e.bx0 + e.bx1) / 2; e.cy = (e.by0 + e.by1) / 2; e.rx = (e.bx1 - e.bx0) / 2; e.ry = (e.by1 - e.by0) / 2; }
  }
}
function pathPts(fx, yTop, yBot, step) {
  const pts = [];
  for (let y = yTop; y > yBot; y -= step || 1) pts.push([fx(y), y]);
  pts.push([fx(yBot), yBot]);
  return pts;
}
function stoneNear(x, y, r) {
  for (let yy = y - r; yy <= y + r; yy += CS) for (let xx = x - r; xx <= x + r; xx += CS) {
    const k = cellOf(xx, yy);
    if (k >= 0 && mat[k] === M_STONE && (xx - x) * (xx - x) + (yy - y) * (yy - y) <= r * r) return true;
  }
  return false;
}
// shift a vertical path sideways around pebbles, then smooth it
function avoidStones(pts, r) {
  let off = 0;
  const out = pts.map(([x, y]) => {
    if (stoneNear(x + off, y, r + 0.6)) {
      for (let d = 1; d <= 9; d++) {
        if (!stoneNear(x + off + d, y, r + 0.6)) { off += d; break; }
        if (!stoneNear(x + off - d, y, r + 0.6)) { off -= d; break; }
      }
    } else off *= 0.985;
    return [x + off, y];
  });
  for (let pass = 0; pass < 2; pass++) for (let n = 1; n + 1 < out.length; n++) out[n][0] = (out[n - 1][0] + out[n][0] * 2 + out[n + 1][0]) / 4;
  return out;
}

// ---- species architectures ----
function planHarvester() {
  const ex = rr(110, 190), top = groundRawAt(ex) + 1;
  W.entranceX = ex;
  const amp = rr(4, 7.5), per = rr(42, 62), ph = rnd() * TAU, lean = rr(-0.1, 0.1);
  const sx = (y) => ex + lean * (top - y) + Math.sin(((top - y) / per) * TAU + ph) * amp * smooth(3, 20, top - y);
  const depths = [];
  for (let d = rr(17, 20); top - d > 16; d += rr(15, 23)) depths.push(d);
  let yPrev = top, side = chance(0.5) ? 1 : -1;
  depths.forEach((dd, n) => {
    const y = top - dd;
    const seg = addEl('shaft', n === 0 ? 'entrance' : 'shaft', { starter: n === 0 });
    planPath(seg, pathPts(sx, yPrev, y, 0.8), 1.85);
    const rx = lerp(17, 9.5, n / Math.max(1, depths.length - 1)) + rr(-2, 3), ry = rr(2.5, 3.3);
    const cx = clamp(sx(y) + side * rx * 0.72, rx + 5, FW - rx - 5);
    const role = n === 0 ? 'queen' : n <= 2 ? 'granary' : n === 3 ? 'brood' : 'rest';
    const ch = addEl('chamber', role, { starter: n === 0 });
    planChamber(ch, cx, y + ry * 0.35, rx, ry, true);
    side = chance(0.75) ? -side : side;
    yPrev = y;
  });
  // a second shaft from the third chamber down the other side
  const base = EL.filter((e) => e.kind === 'chamber')[2];
  if (base) {
    const bx = base.cx + (base.cx > ex ? base.rx * 0.6 : -base.rx * 0.6), by = base.cy - base.ry * 0.3, dir = base.cx > ex ? 1 : -1;
    const fx = (y) => clamp(bx + dir * (by - y) * 0.45 + Math.sin((by - y) / 30 * TAU) * 3, 12, FW - 12);
    let yp = by;
    for (let n = 0, d = 22; by - d > 14 && n < 4; n++, d += rr(18, 24)) {
      const y = by - d;
      const seg = addEl('shaft', 'shaft');
      planPath(seg, pathPts(fx, yp, y, 0.8), 1.8);
      const rx = rr(9, 13), ry = rr(2.4, 3.1), cx = clamp(fx(y) + dir * rx * 0.6, rx + 5, FW - rx - 5);
      const ch = addEl('chamber', n === 0 ? 'brood' : 'rest');
      planChamber(ch, cx, y + ry * 0.35, rx, ry, true);
      yp = y;
    }
  }
  W.middenX = ex > FW / 2 ? rr(28, 60) : rr(240, 272);
}

function planLeafcutter() {
  const ex = rr(115, 185), top = groundRawAt(ex) + 1;
  W.entranceX = ex;
  const ph = rnd() * TAU;
  const sx = (y) => ex + Math.sin((top - y) / 40 * TAU + ph) * 4 * smooth(3, 14, top - y);
  const d0 = rr(30, 36);
  const seg = addEl('shaft', 'entrance', { starter: true });
  planPath(seg, pathPts(sx, top, top - d0, 0.8), 2.0);
  const c0 = addEl('chamber', 'queen', { starter: true });
  planChamber(c0, sx(top - d0), top - d0 - 6, rr(11, 13), rr(8, 9), true);
  // the rest: big round garden chambers spread through the lower part, each joined to the nearest one dug before
  const chs = [c0], want = 6;
  for (let tries = 0; chs.length < want + 1 && tries < 400; tries++) {
    const rx = rr(13, 20), ry = rr(9, 13);
    const cx = rr(rx + 8, FW - rx - 8), cy = rr(ry + 10, top - 46);
    if (chs.some((c) => Math.abs(c.cx - cx) < c.rx + rx + 7 && Math.abs(c.cy - cy) < c.ry + ry + 7)) continue;
    // nearest existing
    let best = null, bd = 1e9;
    for (const c of chs) { const d = Math.hypot(c.cx - cx, c.cy - cy); if (d < bd) { bd = d; best = c; } }
    if (bd > 120) continue;
    const tun = addEl('tunnel', 'tunnel');
    // leave each chamber from the side, above the height the fungus garden will reach
    const sa = cx > best.cx ? 1 : -1;
    const a = [best.cx + sa * best.rx * 0.82, best.cy + best.ry * 0.32];
    const b = [cx - sa * rx * 0.8, cy + ry * 0.32], mid = [(a[0] + b[0]) / 2 + rr(-10, 10), (a[1] + b[1]) / 2 + rr(-6, 6)];
    const pts = [];
    for (let t = 0; t <= 1.0001; t += 0.05) { const u = 1 - t; pts.push([u * u * a[0] + 2 * u * t * mid[0] + t * t * b[0], u * u * a[1] + 2 * u * t * mid[1] + t * t * b[1]]); }
    planPath(tun, pts, 2.0);
    const ch = addEl('chamber', 'fungus');
    planChamber(ch, cx, cy, rx, ry, true);
    chs.push(ch);
  }
  // order chambers by distance from the entrance chamber so the nest grows outward
  W.middenX = ex > FW / 2 ? rr(22, 50) : rr(250, 278);
}

function planHoneypot() {
  const ex = rr(110, 190), top = groundRawAt(ex) + 1;
  W.entranceX = ex;
  const ph = rnd() * TAU;
  const raw = (y) => ex + Math.sin((top - y) / 55 * TAU + ph) * 2.5 + (top - y) * rr(-0.04, 0.04);
  const depths = [];
  for (let d = rr(18, 22); top - d > 14; d += rr(16, 21)) depths.push(d);
  let yPrev = top, side = chance(0.5) ? 1 : -1;
  depths.forEach((dd, n) => {
    const y = top - dd;
    const seg = addEl('shaft', n === 0 ? 'entrance' : 'shaft', { starter: n === 0 });
    const pts = avoidStones(pathPts(raw, yPrev, y, 0.8), 1.8);
    planPath(seg, pts, 1.8);
    const last = pts[pts.length - 1][0];
    const deep = y < 70;
    const tall = deep || n === 1;
    const rx = tall ? rr(9, 13) : rr(10, 15), ry = tall ? rr(5, 6.5) : rr(3.2, 4.4);
    const cx = clamp(last + side * rx * 0.7, rx + 5, FW - rx - 5);
    // the second chamber is a honey store from the start, so the first repletes appear early
    const ch = addEl('chamber', n === 0 ? 'queen' : n === 1 || deep ? 'replete' : n === 2 ? 'brood' : 'rest', { starter: n === 0 });
    planChamber(ch, cx, y + ry * 0.45, rx, ry, true);
    side = -side;
    yPrev = y;
  });
  W.middenX = ex > FW / 2 ? rr(24, 56) : rr(244, 276);
}

function ringPhase(x, y) {
  const r = W.ring;
  const yr = y + 5 * Math.sin(x * 0.012 + r.ph) + 1.8 * Math.sin(x * 0.047 + r.so) + 1.2 * (fbm(x * 0.02, y * 0.04, 2) - 0.5);
  return ((yr / r.per + r.ph) % 1 + 1) % 1;
}
// y of the middle of the soft spring-wood band nearest y0 in column x
function softBandY(x, y0) {
  let best = y0, bd = 9;
  for (let y = y0 - 3; y <= y0 + 3; y += 0.1) { const d = Math.abs(ringPhase(x, y) - 0.3); if (d < bd) { bd = d; best = y; } }
  return best;
}
function planCarpenter() {
  const ex = rr(80, 220), top = groundRawAt(ex) + 1;
  W.entranceX = ex;
  const per = W.ring.per;
  let gy = top - 10, gx = ex, prevSpan = null;
  const ent = addEl('shaft', 'entrance', { starter: true });
  let galleryN = 0;
  while (gy > 12 && galleryN < 12) {
    const rx = galleryN === 0 ? rr(14, 18) : rr(14, 30);
    const cx = clamp(gx + rr(-24, 24), rx + 6, FW - rx - 6);
    // the gallery follows the soft band through the block
    const pts = [];
    for (let x = cx - rx; x <= cx + rx; x += 1.2) pts.push([x, softBandY(x, gy + (x - cx) * 0)]);
    if (galleryN === 0) {
      const yb = softBandY(ex, gy);
      planPath(ent, [[ex, top], [ex + 0.6, yb]], 1.8);
    } else {
      // a hole through the hard ring from the gallery above
      const lo = Math.max(cx - rx, prevSpan[0]) + 3, hi = Math.min(cx + rx, prevSpan[1]) - 3;
      const hx = lo < hi ? rr(lo, hi) : (cx + (prevSpan[0] + prevSpan[1]) / 2) / 2;
      const hole = addEl('tunnel', 'tunnel');
      planPath(hole, [[hx, softBandY(hx, gy + per * 2)], [hx + rr(-1.5, 1.5), softBandY(hx, gy)]], 1.7);
    }
    const g = addEl('chamber', galleryN === 0 ? 'queen' : galleryN === 2 ? 'brood' : 'rest', { starter: galleryN === 0 });
    planPath(g, pts, (t) => 1.75 + 0.55 * Math.sin(t * Math.PI));
    g.cx = cx; g.cy = softBandY(cx, gy); g.rx = rx; g.ry = 2.2; g.gallery = true;
    prevSpan = [cx - rx, cx + rx];
    gx = cx; gy -= per * 2; galleryN++;
  }
  W.middenX = ex > FW / 2 ? rr(26, 56) : rr(244, 274);
}

// ---- frontier: diggable planned cells with an exposed face ----
const elOf = (k) => (plan[k] ? EL[plan[k] - 1] : null);
function isFrontier(k) {
  const m = mat[k];
  if (!isDiggable(m)) return false;
  const i = k % GW, j = (k / GW) | 0;
  if (!((i > 0 && mat[k - 1] === 0) || (i < GW - 1 && mat[k + 1] === 0) || (j > 0 && mat[k - GW] === 0) || (j < GH - 1 && mat[k + GW] === 0))) return false;
  const e = elOf(k);
  if (e && e.active) return true;
  // loose material lying in a tunnel the colony already dug is cleared back out
  return isLoose(m) && plan[k] !== 0 && dugF[k] === 1 && (j + 0.5) * CS < groundEff[i] - 1.2;
}
function addFrontier(k) { if (!frontF[k] && isFrontier(k)) { frontF[k] = 1; frontier.push(k); frontVer++; } }
function frontierTouch(k) {
  const i = k % GW, j = (k / GW) | 0;
  if (mat[k] === 0) {
    if (frontF[k]) { frontF[k] = 0; frontVer++; }
    if (plan[k] && !dugF[k]) {
      dugF[k] = 1;
      const e = EL[plan[k] - 1];
      e.dug++;
      if (!e.done && e.dug >= e.total * 0.93) e.done = true;
    }
    if (i > 0) addFrontier(k - 1); if (i < GW - 1) addFrontier(k + 1);
    if (j > 0) addFrontier(k - GW); if (j < GH - 1) addFrontier(k + GW);
  } else addFrontier(k);
}
function compactFrontier() {
  frontier = frontier.filter((k) => { if (frontF[k] && isFrontier(k)) return true; frontF[k] = 0; return false; });
}
function activateEl(e) {
  if (e.active) return;
  e.active = true;
  const before = frontier.length;
  for (let n = 0; n < e.cells.length; n++) addFrontier(e.cells[n]);
  if (frontier.length === before) connectEl(e);
  frontVer++;
}
// if a new element does not touch the open nest (a garden grew over the doorway, a chamber outline
// drifted), plan a short connecting tunnel from the nearest open space to it
function connectEl(e) {
  const prev = new Int32Array(GN).fill(-2);
  const q = [];
  for (const k of e.cells) { if (mat[k] !== 0) { prev[k] = -1; q.push(k); } }
  let hit = -1;
  for (let h = 0; h < q.length && hit < 0 && h < 60000; h++) {
    const k = q[h], i = k % GW, j = (k / GW) | 0;
    const nb = [i > 0 ? k - 1 : -1, i < GW - 1 ? k + 1 : -1, j > 0 ? k - GW : -1, j < GH - 1 ? k + GW : -1];
    for (const n of nb) {
      if (n < 0 || prev[n] !== -2) continue;
      prev[n] = k;
      const m = mat[n];
      if (m === 0) { const ii = n % GW, jj = (n / GW) | 0; if ((jj + 0.5) * CS < groundEff[ii] - 1 && navPass[(jj >> 1) * NW + (ii >> 1)]) { hit = n; break; } continue; }
      if (m === M_STONE || m === M_FUNGUS) continue;
      q.push(n);
    }
  }
  if (hit < 0) return;
  const path = [];
  for (let k = prev[hit]; k >= 0 && prev[k] !== -1; k = prev[k]) path.push([((k % GW) + 0.5) * CS, (((k / GW) | 0) + 0.5) * CS]);
  if (!path.length) return;
  const keep = [];
  for (let n = 0; n < path.length; n += 2) keep.push(path[n]);
  keep.push(path[path.length - 1]);
  // stamp, taking only cells nobody else has planned (or that belong to elements not started yet)
  const stamp = (x, y, r) => {
    for (let yy = y - r; yy <= y + r; yy += CS) for (let xx = x - r; xx <= x + r; xx += CS) {
      if ((xx - x) ** 2 + (yy - y) ** 2 > r * r) continue;
      const k = cellOf(xx, yy);
      if (k < 0 || !isDiggable(mat[k])) continue;
      const o = plan[k] ? EL[plan[k] - 1] : null;
      if (o && o.active) continue;
      plan[k] = e.id;
    }
  };
  for (const [x, y] of keep) stamp(x, y, 1.7);
  e.bx0 = Math.min(e.bx0, ...keep.map((p) => p[0] - 2)); e.bx1 = Math.max(e.bx1, ...keep.map((p) => p[0] + 2));
  e.by0 = Math.min(e.by0, ...keep.map((p) => p[1] - 2)); e.by1 = Math.max(e.by1, ...keep.map((p) => p[1] + 2));
  const out = [];
  const i0 = Math.max(0, Math.floor(e.bx0 / CS)), i1 = Math.min(GW - 1, Math.floor(e.bx1 / CS)), j0 = Math.max(0, Math.floor(e.by0 / CS)), j1 = Math.min(GH - 1, Math.floor(e.by1 / CS));
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = j * GW + i; if (plan[k] === e.id) out.push(k); }
  e.cells = Int32Array.from(out); e.total = out.length;
  for (const k of e.cells) addFrontier(k);
}
function nextEl() { return EL.find((e) => !e.active); }
const openEls = () => EL.filter((e) => e.active && !e.done);

// pre-dig the starter nest (the colony arrives with a short entrance and one chamber) and heap its spoil
function digStarter() {
  const spoil = [];
  for (const e of EL) {
    if (!e.starter) continue;
    e.active = true;
    for (let n = 0; n < e.cells.length; n++) {
      const k = e.cells[n];
      if (mat[k] === 0) continue;
      if (n % 2 === 0) spoil.push(tint[k]);
      mat[k] = 0; dugF[k] = 1; e.dug++;
    }
    e.done = true;
  }
  groundDirty = true; updateGround();
  updateDistRect(0, 0, GW - 1, GH - 1);
  // drop the spoil around the entrance and let it settle
  for (let n = 0; n < spoil.length; n++) {
    let x = W.entranceX + (chance(0.5) ? 1 : -1) * (7 + Math.abs(rr(-1, 1) + rr(-1, 1) + rr(-1, 1)) * 16);
    x = clamp(x, 2, FW - 2);
    const i = Math.floor(x / CS);
    let j = Math.floor(groundRaw[i] / CS);
    if (j >= GH - 1) continue;
    const k = j * GW + i;
    mat[k] = M_LOOSE; tint[k] = spoil[n]; wet[k] = 0.35;
    groundRaw[i] += CS;
    activate(k);
    if (n % 40 === 0) for (let s = 0; s < 6; s++) fallStep();
  }
  for (let s = 0; s < 400 && activeQ.length; s++) fallStep();
  // anything that slid down the shaft was carried back out before the keeper got the farm
  for (let pass = 0; pass < 3; pass++) {
    let moved = 0;
    for (let k = 0; k < GN; k++) if (isLoose(mat[k]) && plan[k] && EL[plan[k] - 1].starter) { mat[k] = 0; moved++; }
    if (!moved) break;
    for (let s = 0; s < 200 && activeQ.length; s++) fallStep();
  }
  groundDirty = true; updateGround();
  updateDistRect(0, 0, GW - 1, GH - 1);
  frontier = []; frontF.fill(0);
  for (const e of EL) if (e.active && !e.done) activateEl(e);
  topoVer++; gridVer++;
  gpuDirty.add(0, 0, GW - 1, GH - 1);
}

function genPlan(sp) {
  EL.length = 0; frontier = []; frontF.fill(0); dugF.fill(0);
  if (sp.id === 'harvester') planHarvester();
  else if (sp.id === 'leafcutter') planLeafcutter();
  else if (sp.id === 'honeypot') planHoneypot();
  else planCarpenter();
  finishPlan();
  // the colony arrives with a little nest already dug: everything up to the second chamber
  let ch = 0;
  for (const e of EL) { if (ch >= 2) break; e.starter = true; if (e.kind === 'chamber') ch++; }
  digStarter();
  // floors of every chamber (for placing brood, seeds and repletes)
  for (const e of EL) if (e.kind === 'chamber') e.floor = null;
}

// lowest air cell above solid inside a chamber, sampled per 0.5 mm column, recomputed lazily
function chamberFloor(e) {
  if (e.floor && e.floorVer === topoVer) return e.floor;
  const pts = [];
  const i0 = Math.max(0, Math.floor(e.bx0 / CS)), i1 = Math.min(GW - 1, Math.floor(e.bx1 / CS));
  const j0 = Math.max(1, Math.floor(e.by0 / CS)), j1 = Math.min(GH - 1, Math.floor(e.by1 / CS));
  for (let i = i0; i <= i1; i++) {
    for (let j = j0; j <= j1; j++) {
      const k = j * GW + i;
      if (plan[k] === e.id && mat[k] === 0 && mat[k - GW] !== 0) { pts.push([(i + 0.5) * CS, j * CS]); break; }
    }
  }
  e.floor = pts; e.floorVer = topoVer;
  return pts;
}
function chamberCeil(e) {
  const pts = [];
  const i0 = Math.max(0, Math.floor(e.bx0 / CS)), i1 = Math.min(GW - 1, Math.floor(e.bx1 / CS));
  const j0 = Math.max(0, Math.floor(e.by0 / CS)), j1 = Math.min(GH - 2, Math.floor(e.by1 / CS));
  for (let i = i0; i <= i1; i++) {
    for (let j = j1; j >= j0; j--) {
      const k = j * GW + i;
      if (plan[k] === e.id && mat[k] === 0 && mat[k + GW] !== 0) { pts.push([(i + 0.5) * CS, (j + 1) * CS]); break; }
    }
  }
  return pts;
}
const elDugFrac = (e) => (e.total ? e.dug / e.total : 0);
function chamberFor(role) {
  let best = null;
  for (const e of EL) if (e.kind === 'chamber' && e.role === role && elDugFrac(e) > 0.45) { if (!best || e.id < best.id) best = e; }
  return best;
}
const queenChamber = () => EL.find((e) => e.kind === 'chamber' && e.role === 'queen');

// The farm interior: a 300 x 200 mm slab of substrate between two glass panes, kept as a 0.5 mm grid.
// Tunnels are channels cut into the slab from the front glass: depth 0 where the substrate touches the glass,
// rounding to DMAX in the middle of a tunnel. Above the ground the slab is open from glass to glass (depth TH).
const FW = 300, FH = 200, CS = 0.5, GW = 600, GH = 400, GN = GW * GH;
const TH = 12, DMAX = 6.0, RW = 2.3;
const DCAP = 96; // distance cap, eighths of a cell (12 cells = 6 mm)
const DPAD = 13; // cells of padding when recomputing distances
const M_AIR = 0, M_SOIL = 1, M_WOOD = 2, M_LOOSE = 3, M_FRASS = 4, M_REFUSE = 5, M_FUNGUS = 6, M_STONE = 7;
const isLoose = (m) => m === M_LOOSE || m === M_FRASS || m === M_REFUSE;
const isDiggable = (m) => m === M_SOIL || m === M_WOOD || m === M_LOOSE || m === M_FRASS;

const mat = new Uint8Array(GN), tint = new Uint8Array(GN), aux = new Uint8Array(GN);
const wet = new Float32Array(GN); // 0..1
const plan = new Uint8Array(GN); // plan element id (1-based) for cells the colony means to dig
const distA = new Uint8Array(GN), distS = new Uint8Array(GN); // eighths of a cell to nearest solid / nearest air
const groundRaw = new Float32Array(GW); // mm, top of the highest solid cell in each column
const groundEff = new Float32Array(GW); // groundRaw with narrow pits (shaft mouths) filled, for inside/outside
const surf0 = new Float32Array(GW); // original surface
let topoVer = 0, gridVer = 0;

const W = { sp: null, entranceX: 150, middenX: 40, dumpSide: 1 };

const cidx = (i, j) => j * GW + i;
const cellOf = (x, y) => { const i = Math.floor(x / CS), j = Math.floor(y / CS); return (i < 0 || j < 0 || i >= GW || j >= GH) ? -1 : j * GW + i; };
const solidXY = (x, y) => { const k = cellOf(x, y); return k < 0 ? true : mat[k] !== 0; };

// ---- dirty rectangles (GPU upload and distance recompute) ----
function RectSet(max) { this.r = []; this.max = max; }
RectSet.prototype.add = function (x0, y0, x1, y1) {
  x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(GW - 1, x1); y1 = Math.min(GH - 1, y1);
  const r = this.r;
  for (let i = 0; i < r.length; i++) {
    const a = r[i];
    if (x0 <= a[2] + 8 && x1 >= a[0] - 8 && y0 <= a[3] + 8 && y1 >= a[1] - 8) {
      a[0] = Math.min(a[0], x0); a[1] = Math.min(a[1], y0); a[2] = Math.max(a[2], x1); a[3] = Math.max(a[3], y1);
      return;
    }
  }
  if (r.length < this.max) { r.push([x0, y0, x1, y1]); return; }
  const a = r[r.length - 1];
  a[0] = Math.min(a[0], x0); a[1] = Math.min(a[1], y0); a[2] = Math.max(a[2], x1); a[3] = Math.max(a[3], y1);
};
RectSet.prototype.take = function () { const r = this.r; this.r = []; return r; };
const gpuDirty = new RectSet(12), distDirty = new RectSet(12);
let groundDirty = true, wetDirty = true;

// ---- cell edits ----
function setCell(k, m, t) {
  const old = mat[k];
  mat[k] = m;
  if (t !== undefined) tint[k] = t;
  const i = k % GW, j = (k / GW) | 0;
  gpuDirty.add(i, j, i, j); gridVer++;
  if ((old === 0) !== (m === 0)) {
    topoVer++;
    distDirty.add(i - DPAD, j - DPAD, i + DPAD, j + DPAD);
    if ((j + 1) * CS >= Math.min(groundRaw[i], groundEff[i]) - 9) groundDirty = true;
    navMark(i, j);
    frontierTouch(k);
  }
  if (m === 0) wakeAround(i, j);
  else if (isLoose(m)) activate(k);
}

// ---- falling loose material (spoil, frass, refuse) ----
const activeF = new Uint8Array(GN);
let activeQ = [];
function activate(k) { if (!activeF[k]) { activeF[k] = 1; activeQ.push(k); } }
function wakeAround(i, j) {
  for (let dj = 0; dj <= 2; dj++) for (let di = -1; di <= 1; di++) {
    const ii = i + di, jj = j + dj;
    if (ii < 0 || ii >= GW || jj < 0 || jj >= GH) continue;
    const k = jj * GW + ii;
    if (isLoose(mat[k])) activate(k);
  }
}
function fallStep() {
  if (!activeQ.length) return;
  const q = activeQ; activeQ = [];
  for (let n = 0; n < q.length; n++) activeF[q[n]] = 0;
  q.sort((a, b) => a - b); // bottom rows first
  for (let n = 0; n < q.length; n++) {
    const k = q[n], m = mat[k];
    if (!isLoose(m)) continue;
    const i = k % GW, j = (k / GW) | 0;
    if (j === 0) continue;
    const kb = k - GW;
    let to = -1;
    if (mat[kb] === 0) to = kb;
    else {
      // dry spoil slumps to 45 degrees; damp spoil holds about 2:1 but never stands in columns
      const damp = wet[k] >= 0.3 && j > 1;
      const d0 = hash2(k, gridVer) < 0.5 ? -1 : 1;
      for (let s = 0; s < 2 && to < 0; s++) {
        const d = s ? -d0 : d0, ii = i + d;
        if (ii < 0 || ii >= GW) continue;
        if (mat[kb + d] === 0 && mat[k + d] === 0 && (!damp || mat[kb - GW + d] === 0)) to = kb + d;
      }
    }
    if (to >= 0 && plan[to] && dugF[to] && (((to / GW) | 0) + 0.5) * CS < groundEff[to % GW] + 0.5) {
      // never let spoil pour back down a dug tunnel: the grain rolls off to the side of the mouth instead
      const t = tint[k], w = wet[k];
      setCell(k, 0);
      const side = (i * CS < W.entranceX ? -1 : 1) * rr(4, 9);
      const ii = clamp(Math.floor((i * CS + side) / CS), 0, GW - 1);
      let jj = Math.min(GH - 1, Math.floor(groundRaw[ii] / CS));
      if (mat[jj * GW + ii] === 0 && jj < GH - 1) { setCell(jj * GW + ii, m, t); wet[jj * GW + ii] = w; }
      continue;
    }
    if (to >= 0) {
      const t = tint[k], w = wet[k];
      setCell(k, 0); setCell(to, m, t); wet[to] = w;
      activate(to);
    }
  }
}

// ---- ground level ----
function updateGround() {
  if (!groundDirty) return;
  groundDirty = false;
  for (let i = 0; i < GW; i++) {
    let j = GH - 1;
    while (j >= 0 && mat[j * GW + i] === 0) j--;
    _gPrevR[i] = groundRaw[i]; _gPrevE[i] = groundEff[i];
    groundRaw[i] = (j + 1) * CS;
  }
  // fill pits narrower than about 7 mm (shaft mouths) so a shaft is never treated as open air
  const w = 14;
  for (let i = 0; i < GW; i++) {
    let ml = 0, mr = 0;
    for (let d = 1; d <= w; d++) {
      if (i - d >= 0 && groundRaw[i - d] > ml) ml = groundRaw[i - d];
      if (i + d < GW && groundRaw[i + d] > mr) mr = groundRaw[i + d];
    }
    if (i - 1 < 0) ml = mr; if (i + 1 >= GW) mr = ml;
    groundEff[i] = Math.max(groundRaw[i], Math.min(ml, mr));
  }
  for (let i = 0; i < GW; i++) if (groundRaw[i] !== _gPrevR[i] || groundEff[i] !== _gPrevE[i]) navMarkCol(i);
  groundVer++;
}
const _gPrevR = new Float32Array(GW), _gPrevE = new Float32Array(GW);
let groundVer = 0;
const groundAt = (x) => { const i = clamp(Math.floor(x / CS), 0, GW - 1); return groundEff[i]; };
const groundRawAt = (x) => { const i = clamp(Math.floor(x / CS), 0, GW - 1); return groundRaw[i]; };
const isOutside = (x, y) => y > groundAt(x) - 0.25;

// ---- distance fields (two-pass chamfer, 8 = one cell, 11 = one diagonal) ----
function updateDistRect(x0, y0, x1, y1) {
  for (let j = y0; j <= y1; j++) {
    let k = j * GW + x0;
    for (let i = x0; i <= x1; i++, k++) {
      if (mat[k] !== 0) { distA[k] = 0; distS[k] = DCAP; } else { distA[k] = DCAP; distS[k] = 0; }
    }
  }
  chamfer(distA, x0, y0, x1, y1, 0);
  chamfer(distS, x0, y0, x1, y1, DCAP);
}
function chamfer(D, x0, y0, x1, y1, outside) {
  // forward: bottom-left to top-right
  for (let j = y0; j <= y1; j++) {
    for (let i = x0; i <= x1; i++) {
      const k = j * GW + i;
      let v = D[k];
      if (v === 0) continue;
      const l = i > 0 ? D[k - 1] : outside;
      if (l + 8 < v) v = l + 8;
      if (j > 0) {
        const b = D[k - GW]; if (b + 8 < v) v = b + 8;
        const bl = i > 0 ? D[k - GW - 1] : outside; if (bl + 11 < v) v = bl + 11;
        const br = i < GW - 1 ? D[k - GW + 1] : outside; if (br + 11 < v) v = br + 11;
      } else { if (outside + 8 < v) v = outside + 8; }
      D[k] = v > DCAP ? DCAP : v;
    }
  }
  // backward: top-right to bottom-left
  for (let j = y1; j >= y0; j--) {
    for (let i = x1; i >= x0; i--) {
      const k = j * GW + i;
      let v = D[k];
      if (v === 0) continue;
      const r = i < GW - 1 ? D[k + 1] : outside;
      if (r + 8 < v) v = r + 8;
      if (j < GH - 1) {
        const t = D[k + GW]; if (t + 8 < v) v = t + 8;
        const tr = i < GW - 1 ? D[k + GW + 1] : outside; if (tr + 11 < v) v = tr + 11;
        const tl = i > 0 ? D[k + GW - 1] : outside; if (tl + 11 < v) v = tl + 11;
      } else { if (outside + 8 < v) v = outside + 8; }
      D[k] = v > DCAP ? DCAP : v;
    }
  }
}
function flushDist() {
  const rs = distDirty.take();
  for (const r of rs) { updateDistRect(r[0], r[1], r[2], r[3]); gpuDirty.add(r[0], r[1], r[2], r[3]); }
  return rs.length;
}
// signed distance to the substrate edge in mm (positive in air), bilinear like the GPU sees it
function sdf(x, y) {
  const gx = x / CS - 0.5, gy = y / CS - 0.5;
  let i0 = Math.floor(gx), j0 = Math.floor(gy);
  const fx = gx - i0, fy = gy - j0;
  if (i0 < 0) i0 = 0; if (j0 < 0) j0 = 0; if (i0 > GW - 2) i0 = GW - 2; if (j0 > GH - 2) j0 = GH - 2;
  const k = j0 * GW + i0;
  const a = distA[k] - distS[k], b = distA[k + 1] - distS[k + 1];
  const c = distA[k + GW] - distS[k + GW], d = distA[k + GW + 1] - distS[k + GW + 1];
  return ((a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy) * (CS / 8);
}
function sdfGrad(x, y, out) {
  const h = 0.35;
  const gx = sdf(x + h, y) - sdf(x - h, y), gy = sdf(x, y + h) - sdf(x, y - h);
  const l = Math.hypot(gx, gy) || 1;
  out[0] = gx / l; out[1] = gy / l;
  return out;
}
// channel depth (mm behind the front glass) of the visible surface at x,y; the GPU uses the same formula
function depthAt(x, y) {
  const s = sdf(x, y);
  if (s <= 0) return 0;
  const o = smooth(-2.5, 0.5, y - groundAt(x));
  const t = Math.min(1, s / RW);
  const dc = DMAX * Math.sqrt(Math.max(0, 1 - (1 - t) * (1 - t)));
  const dout = TH * smooth(0, 0.6, s);
  return dc + (dout - dc) * o;
}

// ---- moisture ----
let wetRow = 0;
function wetStep(gameMin) {
  // diffuse inside solid substrate, evaporate where it meets air; one band of rows per step
  const rows = 25, j0 = wetRow, j1 = Math.min(GH, wetRow + rows);
  wetRow = j1 >= GH ? 0 : j1;
  const span = gameMin * (GH / rows); // game minutes since this band was last visited
  const kd = clamp(0.06 * span, 0, 0.5);
  for (let j = j0; j < j1; j++) {
    for (let i = 0; i < GW; i++) {
      const k = j * GW + i, m = mat[k];
      if (m === 0 || m === M_STONE) continue;
      let sum = 0, n = 0, air = 0;
      if (i > 0) { const q = k - 1; if (mat[q] !== 0 && mat[q] !== M_STONE) { sum += wet[q]; n++; } else if (mat[q] === 0) air++; }
      if (i < GW - 1) { const q = k + 1; if (mat[q] !== 0 && mat[q] !== M_STONE) { sum += wet[q]; n++; } else if (mat[q] === 0) air++; }
      if (j > 0) { const q = k - GW; if (mat[q] !== 0 && mat[q] !== M_STONE) { sum += wet[q]; n++; } else if (mat[q] === 0) air++; }
      if (j < GH - 1) { const q = k + GW; if (mat[q] !== 0 && mat[q] !== M_STONE) { sum += wet[q]; n++; } else if (mat[q] === 0) air++; }
      let w = wet[k];
      if (n) w += (sum / n - w) * kd;
      if (air) {
        const y = (j + 0.5) * CS, out = y > groundEff[i] - 1.5;
        // surface dries a few times faster than tunnel walls; wood holds water
        const rate = (out ? 0.00016 : 0.00004) * (m === M_WOOD ? 0.6 : 1) * air;
        w -= w * rate * span;
      }
      wet[k] = w < 0 ? 0 : w > 1 ? 1 : w;
    }
  }
  wetDirty = true;
}
function mistAt(x, amount) {
  // wet the top few millimetres of ground around x; most of it soaks in over the next hours
  const i0 = Math.floor((x - 16) / CS), i1 = Math.floor((x + 16) / CS);
  for (let i = Math.max(0, i0); i <= Math.min(GW - 1, i1); i++) {
    const dx = ((i + 0.5) * CS - x) / 16, f = Math.exp(-dx * dx * 2.2) * amount;
    let j = Math.floor(groundRaw[i] / CS) - 1;
    for (let n = 0; n < 34 && j >= 0; n++, j--) {
      const k = j * GW + i;
      if (mat[k] === 0 || mat[k] === M_STONE) continue;
      wet[k] = Math.min(1, wet[k] + f * Math.exp(-n / 12) * 0.5);
    }
  }
  wetDirty = true;
}
function avgWet(x0, y0, x1, y1) {
  let s = 0, n = 0;
  for (let y = y0; y < y1; y += 2) for (let x = x0; x < x1; x += 2) {
    const k = cellOf(x, y); if (k < 0) continue;
    const m = mat[k]; if (m === 0 || m === M_STONE) continue;
    s += wet[k]; n++;
  }
  return n ? s / n : 0;
}

// ---- world generation ----
function genWorld(sp, seed) {
  RNG = mulberry32(seed);
  mat.fill(0); tint.fill(0); aux.fill(0); wet.fill(0); plan.fill(0); activeF.fill(0); activeQ = [];
  const so = rnd() * 100;
  for (let i = 0; i < GW; i++) {
    const x = (i + 0.5) * CS;
    surf0[i] = 147 + (fbm(x * 0.011 + so, so, 3) - 0.5) * 7;
  }
  const sub = sp.substrate;
  // strata for sand: bands of different shade
  const bands = [];
  for (let y = 0; y < 170;) { const th = rr(5, 22); bands.push({ y0: y, y1: y + th, base: pick([28, 70, 112, 150, 196]) }); y += th; }
  const ringPer = 4.6, ringPh = rnd() * 10;
  W.ring = { per: ringPer, ph: ringPh, so };
  for (let j = 0; j < GH; j++) {
    const y = (j + 0.5) * CS;
    for (let i = 0; i < GW; i++) {
      const x = (i + 0.5) * CS, k = j * GW + i;
      if (y >= surf0[i]) continue;
      const n1 = hash2(i * 3 + 1, j * 7 + 5), depth = surf0[i] - y;
      let m = M_SOIL, t = 0;
      if (sub === 'sand') {
        const yw = y + 2.2 * Math.sin(x * 0.021 + so) + 3 * (fbm(x * 0.03, y * 0.05 + so, 2) - 0.5);
        let b = bands[0];
        for (const q of bands) if (yw >= q.y0 && yw < q.y1) { b = q; break; }
        t = clamp(b.base + Math.floor(n1 * 22) - 11 + Math.floor((fbm(x * 0.2, y * 0.2, 2) - 0.5) * 20), 0, 255);
      } else if (sub === 'loam') {
        const f = fbm(x * 0.04 + so, y * 0.05, 3);
        t = clamp(40 + Math.floor(f * 90) + Math.floor(n1 * 16), 0, 180);
        t = Math.round(lerp(t, 205 + n1 * 30, smooth(0.64, 0.78, fbm(x * 0.025 - so, y * 0.03 + 7, 3)))); // clay lenses, soft-edged
        if (depth < 7) t = clamp(t - 25, 0, 255); // darker humus at the top
      } else if (sub === 'desert') {
        const yw = y + 1.5 * Math.sin(x * 0.03 + so);
        t = clamp(30 + Math.floor(fbm(x * 0.05, y * 0.04 + so, 3) * 80) + Math.floor(n1 * 18), 0, 140);
        if (yw > 58 && yw < 70 + 4 * Math.sin(x * 0.05)) t = 175 + Math.floor(n1 * 45); // caliche layer
      } else if (sub === 'wood') {
        if (depth < 6 || y < 6) { // soil above and below the block
          m = M_SOIL;
          t = clamp(20 + Math.floor(n1 * 40), 0, 255);
        } else {
          m = M_WOOD;
          const yr = y + 5 * Math.sin(x * 0.012 + ringPh) + 1.8 * Math.sin(x * 0.047 + so) + 1.2 * (fbm(x * 0.02, y * 0.04, 2) - 0.5);
          const ph = (yr / ringPer + ringPh) % 1;
          t = Math.floor(ph * 255);
        }
      }
      mat[k] = m; tint[k] = t;
      wet[k] = sub === 'wood' ? 0.48 : 0.42 + 0.3 * (1 - y / 150) + (n1 - 0.5) * 0.04;
    }
  }
  if (sub === 'desert' || sub === 'sand') {
    // pebbles: desert sand is full of them, harvester sand has a few
    const count = sub === 'desert' ? 70 : 18;
    for (let n = 0; n < count; n++) {
      const cx = rr(6, FW - 6), cy = rr(4, 136), rx = rr(0.7, sub === 'desert' ? 2.8 : 1.8) * (rnd() < 0.15 ? 1.5 : 1), ry = rx * rr(0.55, 0.95), a = rr(0, Math.PI);
      const ca = Math.cos(a), sa = Math.sin(a), tt = Math.floor(rnd() * 255);
      for (let y = cy - rx - 1; y <= cy + rx + 1; y += CS) for (let x = cx - rx - 1; x <= cx + rx + 1; x += CS) {
        const dx = x - cx, dy = y - cy, u = (dx * ca + dy * sa) / rx, v = (-dx * sa + dy * ca) / ry;
        if (u * u + v * v < 1) { const k = cellOf(x, y); if (k >= 0 && mat[k] === M_SOIL) { mat[k] = M_STONE; tint[k] = tt; } }
      }
    }
  }
  if (sub === 'wood') {
    // two knots: hard, dark, undiggable
    for (let n = 0; n < 2; n++) {
      const cx = rr(30, FW - 30), cy = rr(30, 120), r = rr(3, 5.5);
      for (let y = cy - r; y <= cy + r; y += CS) for (let x = cx - r * 1.6; x <= cx + r * 1.6; x += CS) {
        const dx = (x - cx) / 1.6, dy = y - cy;
        if (dx * dx + dy * dy < r * r) { const k = cellOf(x, y); if (k >= 0 && mat[k] === M_WOOD) { mat[k] = M_STONE; tint[k] = Math.floor(Math.hypot(dx, dy) / r * 255); } }
      }
    }
  }
  groundDirty = true; updateGround();
  updateDistRect(0, 0, GW - 1, GH - 1);
  gpuDirty.add(0, 0, GW - 1, GH - 1); wetDirty = true;
  topoVer++; gridVer++;
}

// dig hardness (seconds multiplier) of a cell
function hardness(k) {
  const m = mat[k], t = tint[k], w = wet[k];
  if (m === M_LOOSE || m === M_FRASS) return 0.45;
  if (m === M_WOOD) { const ph = t / 255; return (ph > 0.62 ? 2.3 : 1.0) * 1.4; }
  if (m === M_SOIL) {
    let h = 1;
    if (W.sp && W.sp.substrate === 'desert' && t >= 170) h = 2.2; // caliche
    if (W.sp && W.sp.substrate === 'loam' && t >= 200) h = 1.5; // clay
    // dry sand crumbles and is slow to shape, wet sand is easy, soaked is sticky
    h *= w < 0.18 ? 1.8 : w < 0.3 ? 1.25 : w > 0.85 ? 1.3 : 1;
    return h;
  }
  return 99;
}

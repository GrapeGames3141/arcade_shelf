// Navigation: a 1 mm grid over the farm and Dijkstra flow fields (Dial's buckets, 5 per straight step,
// 7 per diagonal). Ants walk downhill on a field. Above ground only a thin band along the surface is
// walkable, so foragers walk on the sand instead of floating across the open air under the lid.
const NW = 300, NH = 200, NN = NW * NH, INF = 65535;
const navPass = new Uint8Array(NN);
const navDirtyF = new Uint8Array(NN);
let navDirtyQ = [];
let navVer = 0;

function navMark(i, j) {
  const n = (j >> 1) * NW + (i >> 1);
  if (!navDirtyF[n]) { navDirtyF[n] = 1; navDirtyQ.push(n); }
}
function navMarkCol(i) {
  const ni = i >> 1;
  for (let nj = 0; nj < NH; nj++) { const n = nj * NW + ni; if (!navDirtyF[n]) { navDirtyF[n] = 1; navDirtyQ.push(n); } }
}
function navCompute(n) {
  const ni = n % NW, nj = (n / NW) | 0, i = ni * 2, j = nj * 2, k = j * GW + i;
  const air = (mat[k] === 0) + (mat[k + 1] === 0) + (mat[k + GW] === 0) + (mat[k + GW + 1] === 0);
  let p = air >= 2 ? 1 : 0;
  if (p) {
    const y = nj + 0.5, ge = Math.max(groundEff[i], groundEff[i + 1]);
    if (y > ge - 0.25) {
      const gr = Math.max(groundRaw[i], groundRaw[i + 1], ge);
      if (y > gr + 2.6) p = 0;
    }
  }
  return p;
}
function flushNav() {
  if (!navDirtyQ.length) return 0;
  const q = navDirtyQ; navDirtyQ = [];
  let changed = 0;
  for (let n2 = 0; n2 < q.length; n2++) {
    const n = q[n2]; navDirtyF[n] = 0;
    const p = navCompute(n);
    if (p !== navPass[n]) { navPass[n] = p; changed++; }
  }
  if (changed) navVer++;
  return changed;
}
function navAll() { for (let n = 0; n < NN; n++) navPass[n] = navCompute(n); navDirtyQ = []; navDirtyF.fill(0); navVer++; }
const navOK = (x, y) => { const ni = Math.floor(x), nj = Math.floor(y); return ni >= 0 && nj >= 0 && ni < NW && nj < NH && navPass[nj * NW + ni] === 1; };

// ---- flow fields ----
const FIELDS = new Map();
let simClock = 0; // seconds of simulation since the farm started
function Field(key) { this.key = key; this.d = new Uint16Array(NN); this.ver = -1; this.fver = -1; this.ok = false; this.used = 0; this.done = -1e9; this.nsrc = 0; }
function fieldSources(key) {
  const out = [];
  if (key === 'surf') {
    for (let ni = 0; ni < NW; ni++) {
      const ge = Math.max(groundEff[ni * 2], groundEff[ni * 2 + 1]);
      const j0 = Math.max(0, Math.floor(ge - 0.25)), j1 = Math.min(NH - 1, Math.ceil(ge + 3));
      for (let nj = j0; nj <= j1; nj++) { const n = nj * NW + ni; if (navPass[n] && nj + 0.5 > ge - 0.25) out.push(n); }
    }
  } else if (key === 'dig') {
    for (let f = 0; f < frontier.length; f++) {
      const k = frontier[f];
      if (!frontF[k]) continue;
      const ni = (k % GW) >> 1, nj = ((k / GW) | 0) >> 1;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        const a = ni + di, b = nj + dj;
        if (a < 0 || b < 0 || a >= NW || b >= NH) continue;
        const n = b * NW + a;
        if (navPass[n]) out.push(n);
      }
    }
  } else if (key.startsWith('el:')) {
    const e = EL[+key.slice(3) - 1];
    if (e) {
      const i0 = Math.max(0, Math.floor(e.bx0)), i1 = Math.min(NW - 1, Math.floor(e.bx1)), j0 = Math.max(0, Math.floor(e.by0)), j1 = Math.min(NH - 1, Math.floor(e.by1));
      for (let nj = j0; nj <= j1; nj++) for (let ni = i0; ni <= i1; ni++) {
        const n = nj * NW + ni;
        if (!navPass[n]) continue;
        const k = (nj * 2) * GW + ni * 2;
        if (plan[k] === e.id || plan[k + 1] === e.id || plan[k + GW] === e.id || plan[k + GW + 1] === e.id) out.push(n);
      }
    }
  } else if (key.startsWith('pt:')) {
    const [x, y, r] = key.slice(3).split(',').map(Number);
    const i0 = Math.max(0, Math.floor(x - r)), i1 = Math.min(NW - 1, Math.floor(x + r)), j0 = Math.max(0, Math.floor(y - r)), j1 = Math.min(NH - 1, Math.floor(y + r));
    for (let nj = j0; nj <= j1; nj++) for (let ni = i0; ni <= i1; ni++) {
      const n = nj * NW + ni;
      if (navPass[n] && (ni + 0.5 - x) ** 2 + (nj + 0.5 - y) ** 2 <= r * r) out.push(n);
    }
    if (!out.length) { // nothing walkable that close: take the nearest walkable cells
      let best = -1, bd = 1e9;
      for (let nj = Math.max(0, Math.floor(y - 12)); nj <= Math.min(NH - 1, Math.floor(y + 12)); nj++) for (let ni = Math.max(0, Math.floor(x - 12)); ni <= Math.min(NW - 1, Math.floor(x + 12)); ni++) {
        const n = nj * NW + ni; if (!navPass[n]) continue;
        const d = (ni + 0.5 - x) ** 2 + (nj + 0.5 - y) ** 2; if (d < bd) { bd = d; best = n; }
      }
      if (best >= 0) out.push(best);
    }
  }
  return out;
}
const _bk = [[], [], [], [], [], [], [], []];
function computeField(F) {
  const d = F.d;
  d.fill(INF);
  for (let b = 0; b < 8; b++) _bk[b].length = 0;
  const src = fieldSources(F.key);
  for (let s = 0; s < src.length; s++) { const n = src[s]; if (d[n]) { d[n] = 0; _bk[0].push(n); } }
  F.nsrc = src.length;
  let cur = 0, empty = 0;
  while (empty < 8) {
    const B = _bk[cur & 7];
    if (!B.length) { cur++; empty++; continue; }
    empty = 0;
    while (B.length) {
      const n = B.pop();
      if (d[n] !== cur) continue;
      const ni = n % NW, nj = (n / NW) | 0;
      const L = ni > 0 && navPass[n - 1], R = ni < NW - 1 && navPass[n + 1], D = nj > 0 && navPass[n - NW], U = nj < NH - 1 && navPass[n + NW];
      const c5 = cur + 5, c7 = cur + 7;
      if (L && d[n - 1] > c5) { d[n - 1] = c5; _bk[c5 & 7].push(n - 1); }
      if (R && d[n + 1] > c5) { d[n + 1] = c5; _bk[c5 & 7].push(n + 1); }
      if (D && d[n - NW] > c5) { d[n - NW] = c5; _bk[c5 & 7].push(n - NW); }
      if (U && d[n + NW] > c5) { d[n + NW] = c5; _bk[c5 & 7].push(n + NW); }
      if (L && D && navPass[n - NW - 1] && d[n - NW - 1] > c7) { d[n - NW - 1] = c7; _bk[c7 & 7].push(n - NW - 1); }
      if (R && D && navPass[n - NW + 1] && d[n - NW + 1] > c7) { d[n - NW + 1] = c7; _bk[c7 & 7].push(n - NW + 1); }
      if (L && U && navPass[n + NW - 1] && d[n + NW - 1] > c7) { d[n + NW - 1] = c7; _bk[c7 & 7].push(n + NW - 1); }
      if (R && U && navPass[n + NW + 1] && d[n + NW + 1] > c7) { d[n + NW + 1] = c7; _bk[c7 & 7].push(n + NW + 1); }
    }
    cur++;
  }
  F.ok = true; F.ver = navVer; F.fver = frontVer; F.done = simClock;
}
function fieldStale(F) { return F.ver !== navVer || (F.key === 'dig' && F.fver !== frontVer); }
function getField(key) {
  let F = FIELDS.get(key);
  if (!F) { F = new Field(key); FIELDS.set(key, F); computeField(F); }
  F.used = simClock;
  return F;
}
// refresh a few stale fields each step, most recently used first; drop fields nobody has asked for in a while
let _fieldBudget = 0;
function fieldTick() {
  _fieldBudget = Math.min(_fieldBudget + 1.2, 3);
  let list = null;
  for (const F of FIELDS.values()) {
    if (simClock - F.used > 40) { FIELDS.delete(F.key); continue; }
    if (fieldStale(F) && simClock - F.done > (F.key === 'dig' ? 0.6 : 1.0)) (list || (list = [])).push(F);
  }
  if (!list) return;
  list.sort((a, b) => b.used - a.used);
  for (const F of list) { if (_fieldBudget < 1) break; computeField(F); _fieldBudget -= 1; }
}
// downhill direction at x,y: a weighted blend of the neighbours that are closer to the goal
function fieldDir(F, x, y, out) {
  const d = F.d;
  const ni = clamp(Math.floor(x), 0, NW - 1), nj = clamp(Math.floor(y), 0, NH - 1), n = nj * NW + ni;
  const d0 = d[n];
  let vx = 0, vy = 0, best = d0, bx = 0, by = 0;
  for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
    if (!di && !dj) continue;
    const a = ni + di, b = nj + dj;
    if (a < 0 || b < 0 || a >= NW || b >= NH) continue;
    const dn = d[b * NW + a];
    if (dn >= INF) continue;
    if (dn < best) { best = dn; bx = di; by = dj; }
    if (d0 < INF && dn < d0) {
      const w = (d0 - dn) / (di && dj ? 1.414 : 1);
      // aim at the neighbour's centre so ants converge on the cell line
      const tx = a + 0.5 - x, ty = b + 0.5 - y, l = Math.hypot(tx, ty) || 1;
      vx += w * tx / l; vy += w * ty / l;
    }
  }
  if (d0 >= INF) {
    if (best >= INF) { out[0] = 0; out[1] = 0; out[2] = INF; return out; }
    const tx = ni + bx + 0.5 - x, ty = nj + by + 0.5 - y, l = Math.hypot(tx, ty) || 1;
    out[0] = tx / l; out[1] = ty / l; out[2] = best + 6; return out;
  }
  const l = Math.hypot(vx, vy);
  if (l < 1e-6) { out[0] = 0; out[1] = 0; out[2] = d0; return out; }
  out[0] = vx / l; out[1] = vy / l; out[2] = d0;
  return out;
}
const fieldAt = (F, x, y) => F.d[clamp(Math.floor(y), 0, NH - 1) * NW + clamp(Math.floor(x), 0, NW - 1)];

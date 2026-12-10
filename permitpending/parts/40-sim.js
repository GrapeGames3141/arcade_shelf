// ---------- Permit Pending: water, dams, materials, gnawing, Inspector Pratt ----------
const S = { cites: 0, used: 0, gnawed: 0, built: 0, maxDam: 0, wet: 0, wetMax: 0, slaps: 0, logs: 0 };

// ===== water: dam crests pond the creek upstream; low ground beside a raised pool floods =====
const FLOOD = { n: 64, x0: -32, z0: -32, cell: new Uint8Array(64 * 64), lvl: new Float32Array(64), t: 0, runs: [], area: 0, areaBy: {} };
function effCrest(s) {
  let c = s.crest > s.bed ? s.bed + (s.crest - s.bed) * (0.72 + 0.28 * s.seal) : -99;
  if (s.i === CULVERT_SEG) { const plug = clamp(s.plug || 0, 0, 1); c = Math.max(c, s.bed + plug * (CULVERT.top - s.bed)); }
  return c;
}
// a pond can't rise higher than the lowest way round its dam: past that the water spills over the banks and back into the creek below.
// minimax flood on the 1 m grid: start in the channel just above the dam, the dam's row (channel and bank slopes) is blocked,
// and the lowest level that reaches the channel below the dam is the spill height.
let TH = null;
function thGrid() { if (TH) return TH; const n = FLOOD.n; TH = new Float32Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = FLOOD.x0 + i + 0.5, z = FLOOD.z0 + j + 0.5; TH[j * n + i] = inBuilding(x, z) ? 99 : terrH(x, z); } return TH; }
function spillLevel(s) {
  const key = Math.round(s.crest * 50); if (s.spillKey === key) return s.spill; s.spillKey = key;
  const n = FLOOD.n, T = thGrid(), jd = Math.floor(s.z - FLOOD.z0), wBlock = s.i === CULVERT_SEG ? 4.3 : 3.3;
  const best = new Float32Array(n * n).fill(99), heap = [];
  const push = (k, v) => { if (v >= best[k]) return; best[k] = v; heap.push([v, k]); let c = heap.length - 1; while (c > 0) { const p = (c - 1) >> 1; if (heap[p][0] <= heap[c][0]) break; [heap[p], heap[c]] = [heap[c], heap[p]]; c = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let c = 0; for (;;) { const l = c * 2 + 1, r = l + 1; let m = c; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === c) break; [heap[m], heap[c]] = [heap[c], heap[m]]; c = m; } } return top; };
  const blocked = (i, j) => j === jd && Math.abs(FLOOD.x0 + i + 0.5 - creekX(FLOOD.z0 + j + 0.5)) < wBlock;
  if (jd - 1 < 0) { s.spill = 99; return 99; }
  { const z = FLOOD.z0 + jd - 0.5, ci = Math.floor(creekX(z) - FLOOD.x0); push((jd - 1) * n + ci, T[(jd - 1) * n + ci]); }
  let out = 99;
  while (heap.length) {
    const [v, k] = pop(); if (v > best[k]) continue; const i = k % n, j = (k / n) | 0;
    if (j > jd && Math.abs(FLOOD.x0 + i + 0.5 - creekX(FLOOD.z0 + j + 0.5)) < 1.6) { out = v; break; }
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= n || b >= n || blocked(a, b)) continue; const nk = b * n + a; push(nk, Math.max(v, T[nk])); }
  }
  s.spill = out; return out;
}
function pondLevel(s) { const c = effCrest(s); if (c <= s.bed + 0.3) return c; return Math.min(c, spillLevel(s) + 0.02); }
function waterUpdate(dt) {
  // pond targets: walk upstream from the outlet; a crest higher than the water holds a pond until the bed climbs above it.
  // the pond is capped at the spill height (the lowest way round the dam), so a tall dam doesn't hold a sheet of water over the town
  let pond = -99, spill = false;
  for (let i = NSEG - 1; i >= 0; i--) {
    const s = SEG[i], c = pondLevel(s), base = s.bed + 0.3;
    if (c > Math.max(base, pond)) { pond = c; spill = c < effCrest(s) - 0.01; }
    s.spilling = pond > -90 && spill;
    s.target = Math.max(base, pond);
    if (s.bed + 0.05 >= pond) pond = -99;
  }
  for (const s of SEG) s.W = s.W < s.target ? Math.min(s.target, s.W + dt * 0.075) : Math.max(s.target, s.W - dt * 0.16);
  FLOOD.t -= dt; if (FLOOD.t <= 0) { FLOOD.t = 0.3; floodFill(); }
}
function rowLevel(j) { const z = FLOOD.z0 + j + 0.5, i = clamp(Math.floor(z + 32), 0, NSEG - 2), f = z + 32 - i; return lerp(SEG[i].W, SEG[i + 1].W, f); }
function floodFill() {
  const n = FLOOD.n, F = FLOOD.cell; F.fill(0);
  for (let j = 0; j < n; j++) FLOOD.lvl[j] = rowLevel(j);
  const q = [];
  for (let j = 0; j < n; j++) { const z = FLOOD.z0 + j + 0.5, cx = creekX(z), i = Math.floor(cx - FLOOD.x0); for (const ii of [i - 1, i, i + 1]) if (ii >= 0 && ii < n) { const k = j * n + ii; F[k] = 1; q.push(k); } }
  while (q.length) {
    const k = q.pop(), i = k % n, j = (k / n) | 0;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const ni = i + di, nj = j + dj; if (ni < 0 || nj < 0 || ni >= n || nj >= n) continue; const nk = nj * n + ni; if (F[nk]) continue;
      const x = FLOOD.x0 + ni + 0.5, z = FLOOD.z0 + nj + 0.5, L = FLOOD.lvl[nj];
      if (terrH(x, z) < L - 0.03 && !inBuilding(x, z)) { F[nk] = 1; q.push(nk); }
    }
  }
  // overflow: where a pond is held at its spill height, water runs out over the bank: a thin sheet over the flat ground near the
  // spill, carrying on down any slope, and any low basin it reaches (the sunken square, the yard) fills up to its own rim
  const T = thGrid(), LV = FLOOD.tgt || (FLOOD.tgt = new Float32Array(n * n)), KIND = FLOOD.kind || (FLOOD.kind = new Uint8Array(n * n));
  LV.fill(-99); KIND.fill(0);
  for (let k = 0; k < n * n; k++) if (F[k]) { LV[k] = FLOOD.lvl[(k / n) | 0]; KIND[k] = 1; }
  const D = basinGrid(), sq = [], dist = new Uint8Array(n * n);
  for (let k = 0; k < n * n; k++) if (KIND[k] === 1) { const j = (k / n) | 0, sg = SEG[clamp(Math.floor(FLOOD.z0 + j + 0.5 + 32), 0, NSEG - 1)]; if (sg.spilling) sq.push(k); }
  while (sq.length) {
    const k = sq.shift(), i = k % n, j = (k / n) | 0, lake = KIND[k] === 1, h = lake ? LV[k] : T[k];
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= n || b >= n) continue; const nk = b * n + a; if (KIND[nk] || T[nk] > 50) continue;
      const down = T[nk] < h - 0.004, flat = T[nk] < h + (lake ? 0.05 : 0.012);
      if (!down && !(flat && dist[k] < 9)) continue;
      KIND[nk] = 2; LV[nk] = T[nk] + 0.05; dist[nk] = down && !lake ? dist[k] : dist[k] + 1; sq.push(nk);
    }
  }
  // basins touched by the sheet fill to their rim (D is the depression-filled height)
  for (let k = 0; k < n * n; k++) if (KIND[k] === 2 && D[k] > T[k] + 0.06) {
    const rim = D[k], q2 = [k];
    while (q2.length) { const c = q2.pop(); if (KIND[c] === 3) continue; KIND[c] = 3; LV[c] = rim; const i = c % n, j = (c / n) | 0;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= n || b >= n) continue; const nk = b * n + a; if (KIND[nk] === 1 || KIND[nk] === 3 || T[nk] > 50) continue; if (D[nk] > T[nk] + 0.02 && Math.abs(D[nk] - rim) < 0.04) q2.push(nk); } }
  }
  // basins fill gradually (about 4 cm a tick); the sheet appears at once
  const CUR = FLOOD.cur || (FLOOD.cur = new Float32Array(n * n).fill(-99));
  for (let k = 0; k < n * n; k++) {
    if (KIND[k] === 0) { CUR[k] = -99; continue; }
    if (KIND[k] !== 3) { CUR[k] = LV[k]; continue; }
    const from = CUR[k] < -50 ? T[k] - 0.02 : CUR[k]; CUR[k] = Math.min(LV[k], from + 0.04);
    if (CUR[k] > T[k]) F[k] = 1;
  }
  for (let k = 0; k < n * n; k++) if (KIND[k] === 2) F[k] = 1;
  // area outside the normal channel, plus areas of interest
  let area = 0; const by = { meadow: 0, square: 0, yard: 0, street: 0 }; FLOOD.runs = [];
  for (let j = 0; j < n; j++) {
    let run = null; const z = FLOOD.z0 + j + 0.5, cx = creekX(z);
    for (let i = 0; i <= n; i++) {
      const on = i < n && F[j * n + i];
      if (on) { const x = FLOOD.x0 + i + 0.5; if (Math.abs(x - cx) > 2.2) { const kk = j * n + i; if (KIND[kk] === 3 && CUR[kk] < T[kk] + 0.03) continue; area++; const d = (KIND[kk] === 1 ? FLOOD.lvl[j] : CUR[kk]) - terrH(x, z); if (boxK(x, z, MEADOW, 0) > 0.5) by.meadow++; if (x > SQUARE.x0 && x < SQUARE.x1 && z > SQUARE.z0 && z < SQUARE.z1 && d > 0.25) by.square++; if (x > PWYARD.x0 && x < PWYARD.x1 && z > PWYARD.z0 && z < PWYARD.z1) by.yard++; if (Math.abs(z - 2) < 2 && !onBridge(x, z)) by.street++; } if (!run) run = { i0: i }; }
      else if (run) { run.i1 = i; run.j = j; FLOOD.runs.push(run); run = null; }
    }
  }
  FLOOD.area = area; FLOOD.areaBy = by; S.wet = area; S.wetMax = Math.max(S.wetMax, area);
  if (typeof gl !== 'undefined') buildWaterMesh();
}
// depression-filled heights: priority flood from the map edge and the creek channel (where water drains away)
let DG = null;
function basinGrid() {
  if (DG) return DG; const n = FLOOD.n, T = thGrid(); DG = new Float32Array(n * n).fill(99); const done = new Uint8Array(n * n), heap = [];
  const push = (k, v) => { heap.push([v, k]); let c = heap.length - 1; while (c > 0) { const p = (c - 1) >> 1; if (heap[p][0] <= heap[c][0]) break; [heap[p], heap[c]] = [heap[c], heap[p]]; c = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let c = 0; for (;;) { const l = c * 2 + 1, r = l + 1; let m = c; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === c) break; [heap[m], heap[c]] = [heap[c], heap[m]]; c = m; } } return top; };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i, edge = i === 0 || j === 0 || i === n - 1 || j === n - 1, ch = Math.abs(FLOOD.x0 + i + 0.5 - creekX(FLOOD.z0 + j + 0.5)) < 1.5; if (edge || ch) { DG[k] = T[k]; push(k, T[k]); } }
  while (heap.length) { const [v, k] = pop(); if (done[k]) continue; done[k] = 1; const i = k % n, j = (k / n) | 0;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= n || b >= n) continue; const nk = b * n + a; if (done[nk]) continue; const nv = Math.max(v, T[nk]); if (nv < DG[nk]) { DG[nk] = nv; push(nk, nv); } } }
  return DG;
}
function inBuilding(x, z) { for (const s of SOLIDS) if (s.bld && x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1) return true; return false; }
function waterLevelAt(x, z) {
  if (x > POOL.x0 && x < POOL.x1 && z > POOL.z0 && z < POOL.z1) return POOL.level;
  const i = Math.floor(x - FLOOD.x0), j = Math.floor(z - FLOOD.z0);
  if (i < 0 || j < 0 || i >= FLOOD.n || j >= FLOOD.n) return null;
  const ck = j * FLOOD.n + i; if (FLOOD.cell[ck]) { if (FLOOD.kind && FLOOD.kind[ck] > 1) return FLOOD.cur[ck]; const zz = z + 32, k = clamp(Math.floor(zz), 0, NSEG - 2); return lerp(SEG[k].W, SEG[k + 1].W, zz - k); }
  return null;
}
// one smooth surface: flooded cells plus a one-cell ring (it meets the banks under the terrain), vertex heights from the row levels
function buildWaterMesh() {
  const n = FLOOD.n, F = FLOOD.cell, M = new Uint8Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (F[j * n + i]) for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const a = i + di, b = j + dj; if (a >= 0 && b >= 0 && a < n && b < n) M[b * n + a] = 1; }
  const P = [], I = [], vid = new Int32Array((n + 1) * (n + 1)).fill(-1);
  const KD = FLOOD.kind, CU = FLOOD.cur;
  const V = (i, j) => { const k = j * (n + 1) + i; if (vid[k] >= 0) return vid[k]; const z = FLOOD.z0 + j, x = FLOOD.x0 + i, zz = clamp(z + 32, 0, NSEG - 1.001), s0 = Math.floor(zz);
    // a vertex next to the creek or a pond takes the creek level; one only next to overflow takes the highest overflow level round it
    let y = lerp(SEG[s0].W, SEG[s0 + 1].W, zz - s0), lake = false, ov = -99;
    if (KD) for (const [a, b] of [[i - 1, j - 1], [i, j - 1], [i - 1, j], [i, j]]) { if (a < 0 || b < 0 || a >= n || b >= n) continue; const c = b * n + a; if (!F[c]) continue; if (KD[c] <= 1) lake = true; else ov = Math.max(ov, CU[c]); }
    if (!lake && ov > -50) y = ov; else if (!lake && KD) y = Math.min(y, terrH(x, z) - 0.15);
    vid[k] = P.length / 8; P.push(x, y - 0.02, z, 0, 1, 0, 0, 0); return vid[k]; };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (M[j * n + i]) { const a = V(i, j), b = V(i + 1, j), c = V(i + 1, j + 1), d = V(i, j + 1); I.push(a, d, b, b, d, c); }
  if (!I.length) { P.push(0, -50, 0, 0, 1, 0, 0, 0, 1, -50, 0, 0, 1, 0, 0, 0, 0, -50, 1, 0, 1, 0, 0, 0); I.push(0, 1, 2); }
  addGeo('water', P, I, true);
}
// the creek beyond the county-road culverts (outside the playable map): a fixed strip of water down its channel
let creekOutBuilt = false;
function buildCreekOut() {
  const P = [], I = [];
  for (const [za, zb] of [[-76, -32.4], [32.4, 76]]) {
    const base = P.length / 8;
    let n = 0; for (let z = za; z <= zb + 1e-6; z += 1, n++) { const cx = creekX(z), y = BED(z) + 0.3; P.push(cx - 1.7, y, z, 0, 1, 0, 0, 0, cx + 1.7, y, z, 0, 1, 0, 0, 0); }
    for (let k = 0; k < n - 1; k++) { const a = base + k * 2; I.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  }
  addGeo('creekOut', P, I, false); creekOutBuilt = true;
}
function drawWater() {
  TGT = SET.glass;
  if (!creekOutBuilt) buildCreekOut();
  put('creekOut', 0, 0, 0, 0, 0, 0, 1, 1, 1, C('#4f9ab8', 0.12), [11, 0, 0, 0]);
  put('water', 0, 0, 0, 0, 0, 0, 1, 1, 1, C('#4f9ab8', 0.12), [11, 0, 0, 0]);
  const P = POOL; put('box', (P.x0 + P.x1) / 2, P.level - 0.04, (P.z0 + P.z1) / 2, 0, 0, 0, P.x1 - P.x0, 0.08, P.z1 - P.z0, C('#7fd0e6', 0.15), [11, 0, 0, 0]);
  TGT = SET.dyn;
}
// ===== dams =====
function nearestSeg(x, z, maxLat = 2.6) { const i = segAt(z), s = SEG[i]; return Math.abs(x - s.x) < maxLat ? s : null; }
function addToDam(s, it) {
  const v = it.v || 0.12;
  if (s.i === CULVERT_SEG && (s.plug || 0) < 1) { s.plug = (s.plug || 0) + 0.25; if (s.crest < CULVERT.top) s.crest = Math.max(s.crest, s.bed); }
  else { s.crest = Math.max(s.crest, s.bed + (s.i === CULVERT_SEG ? CULVERT.top - s.bed : 0)) + v; }
  if (it.kind === 'mud') s.seal = Math.min(1, s.seal + 0.34);
  if (it.kind === 'log') { s.logs++; S.logs++; }
  s.items.push({ kind: it.kind, off: rr(-0.9, 0.9), a: rr(-0.3, 0.3) });
  S.built++; S.used++; S.maxDam = Math.max(S.maxDam, damHeight(s));
  if (LESSON.onBuild) LESSON.onBuild(s, it);
}
const damHeight = s => s.i === CULVERT_SEG ? Math.max(0, s.crest - s.bed) : Math.max(0, s.crest - s.bed);
function drawDams() {
  for (const s of SEG) {
    if (!s.items.length) continue;
    const top = Math.max(s.bed + 0.05, s.i === CULVERT_SEG && (s.plug || 0) < 1 ? s.bed + 0.38 : s.crest), hgt = top - s.bed, n = s.items.length;
    const sz = s.i === CULVERT_SEG ? s.z - 1.7 : s.z;   // the culvert plug goes in the upstream pipe mouth
    // a pile across the channel: sticks and logs crosswise, mud in between
    const layers = Math.max(1, Math.ceil(hgt / 0.14));
    for (let k = 0; k < Math.min(n, 40); k++) {
      const it = s.items[k], y = s.bed + 0.06 + (k / Math.max(1, n - 1)) * Math.max(0, hgt - 0.1), w = 2.6 + (y - s.bed) * 1.4;
      if (it.kind === 'mud') put('sph', s.x + it.off * 0.8, y, sz + it.a * 0.4, 0, 0, 0, 0.7, 0.22, 0.5, C('#5a4030'));
      else if (it.kind === 'log' || it.kind === 'sapling' || it.kind === 'plank') put('cyl', s.x + it.off * 0.3, y, sz + it.a * 0.3, Math.PI / 2 + it.a, Math.PI / 2, 0, 0.24, w, 0.24, it.kind === 'plank' ? C('#b08a5a') : COL.bark);
      else put('cyl', s.x + it.off * 0.4, y, sz + it.a * 0.5, Math.PI / 2 + it.a * 2, Math.PI / 2, 0, 0.08, w * 0.8, 0.08, it.kind === 'cone' ? COL.cone : C('#8a6a48'));
    }
    if (s.seal > 0.3) put('sph', s.x, s.bed + hgt * 0.5, sz + 0.2, 0, 0, 0, 2.6, Math.max(0.2, hgt), 0.5, C('#5a4030'));
  }
  // water going past a dam: over the top when the pond reaches the crest, round the end when it spills over a bank first
  TGT = SET.glass;
  for (const s of SEG) {
    const c = effCrest(s); if (c <= s.bed + 0.35 || s.i === 0 || s.i >= NSEG - 1) continue;
    const up = SEG[s.i - 1].W, dn = SEG[s.i + 1].W, zc = s.i === CULVERT_SEG ? s.z + 1.2 : s.z;
    if (up >= c - 0.04) {
      const drop = Math.max(0.1, c - dn), tilt = Math.atan2(drop, 0.9);
      put('box', s.x, (c + dn) / 2, zc + 0.45, 0, tilt, 0, 2.4, 0.05, hyp(drop, 0.9), C('#7fc0d8', 0.2), [11, 0, 0, 0]);
      TGT = SET.dyn;
      for (let k = 0; k < 6; k++) { const ph = (G.time * 1.7 + k * 0.37) % 1; sph(s.x - 1 + k * 0.4, dn + 0.05 + Math.sin(ph * Math.PI) * 0.08, zc + 0.95 + ph * 0.3, 0.09 + 0.05 * Math.sin(k + G.time * 5), C('#f4fbff')); }
      TGT = SET.glass;
    }
  }
  TGT = SET.dyn;
}
// ===== materials (things Gus can carry and build with) =====
const MATS = [];
const MATDEF = {
  stick: { name: 'stick', v: 0.14, draw(x, y, z, h, held) { pushXf(x, y, z, h); limb(-0.5, 0, 0, 0.5, 0.02, 0, 0.035, C('#8a6a48')); limb(0.15, 0.01, 0, 0.3, 0.05, 0.12, 0.02, C('#8a6a48')); popXf(); } },
  log: { name: 'log', v: 0.3, heavy: true, draw(x, y, z, h) { pushXf(x, y, z, h); put('cyl', 0, 0.02, 0, 0, 0, Math.PI / 2, 0.24, 1.5, 0.24, COL.bark, [17, 0, 0, 0]); for (const s of [-1, 1]) put('cyl', s * 0.75, 0.02, 0, 0, 0, Math.PI / 2, 0.22, 0.01, 0.22, C('#d9b98a')); popXf(); } },
  mud: { name: 'mud', v: 0.08, draw(x, y, z) { sph(x, y + 0.02, z, 0.11, C('#5a4030'), 0.85); } },
  sapling: { name: 'sapling', v: 0.14, draw(x, y, z, h) { pushXf(x, y, z, h); limb(-0.6, 0, 0, 0.6, 0, 0, 0.03, C('#8a7a5a')); for (let i = 0; i < 4; i++) sph(0.25 + i * 0.12, 0.05, (i % 2 - 0.5) * 0.15, 0.1, COL.aspen); popXf(); } },
  plank: { name: 'bench plank', v: 0.2, draw(x, y, z, h) { pushXf(x, y, z, h); box(0, 0.02, 0, 1.4, 0.05, 0.16, C('#b08a5a'), 0, [16, 0, 0, 0]); popXf(); } },
  cone: { name: 'traffic cone', v: 0.1, draw(x, y, z, h, held) { if (held) { pushXf(x, y, z, h); put('cone', 0, 0, 0, 0, 0, Math.PI / 2, 0.28, 0.5, 0.28, COL.cone); popXf(); } else { cone(x, y + 0.25, z, 0.14, 0.5, COL.cone); box(x, y + 0.02, z, 0.36, 0.04, 0.36, COL.cone); } } },
  sign: { name: 'sign', v: 0.15, draw(x, y, z, h) { pushXf(x, y, z, h); box(0, 0.04, 0, 0.98, 0.04, 0.4, C('#ffffff')); put('box', 0, 0.065, 0, 0, -Math.PI / 2, 0, 0.9, 0.32, 0.012, C('#ffffff'), ATLAS.rects.sign_NOBEAV); limb(0, 0.04, 0.2, 0, 0.04, 0.9, 0.035, C('#8a8f96')); popXf(); } },
  noodle: { name: 'pool noodle', v: 0.06, draw(x, y, z, h) { pushXf(x, y, z, h); put('cyl', 0, 0, 0, 0, 0, Math.PI / 2, 0.12, 1.4, 0.12, C('#e84c8a')); popXf(); } },
  ribbon: { name: 'ribbon', v: 0.02, draw(x, y, z, h) { pushXf(x, y, z, h); box(0, 0.02, 0, 0.8, 0.02, 0.12, C('#d22f2f')); popXf(); } },
  clipboard: { name: 'clipboard', v: 0.05, draw(x, y, z, h) { pushXf(x, y, z, h); box(0, 0, 0, 0.22, 0.015, 0.3, C('#8a6038')); box(0, 0.01, -0.01, 0.19, 0.01, 0.25, C('#f6f2e6')); popXf(); } }
};
function makeMat(kind, x, z, o = {}) {
  const d = MATDEF[kind], m = Object.assign({ kind, name: d.name, v: d.v, heavy: !!d.heavy, x, z, y: 0, h: rr(0, TAU), held: false, gone: false, drawAt: (px, py, pz, h, held) => d.draw(px, py, pz, h, held) }, o);
  m.y = matGround(m.x, m.z); MATS.push(m); return m;
}
function matGround(x, z) { const wl = waterLevelAt(x, z), g = supportAt(x, z, 2, 9); return wl !== null && wl > g ? wl : g; }
const matsFree = () => MATS.filter(m => !m.held && !m.gone);
function nearestMat(r) { const mo = gusMouth(); let b = null, bd = r; for (const m of matsFree()) { const d = d2(m.x, m.z, mo[0], mo[2]); if (d < bd && Math.abs(m.y - GUS.y) < 0.9) { bd = d; b = m; } } return b; }
function matsUpdate(dt) {
  for (const m of matsFree()) {
    const wl = waterLevelAt(m.x, m.z), g = supportAt(m.x, m.z, 2, 9);
    if (wl !== null && wl > g + 0.08) {   // floats, and drifts downstream in the channel when the water is moving
      m.y = damp(m.y, wl, 4, dt);
      const s = SEG[segAt(m.z)], still = s.W > s.bed + 0.45;
      if (!still && Math.abs(m.x - s.x) < 2) { m.z += dt * 0.35; m.x = damp(m.x, s.x, 0.6, dt); m.h += dt * 0.3; }
    } else m.y = g;
  }
}
function grabMat(m) { if (GUS.carry || gusBusy()) return; m.held = true; GUS.carry = m; AU.sfx('grab', GUS.x, GUS.z); if (LESSON.onGrab) LESSON.onGrab(m); }
function dropMat() { const m = GUS.carry; if (!m) return; const mo = gusMouth(); m.held = false; m.x = mo[0]; m.z = mo[2]; m.y = matGround(m.x, m.z); m.h = GUS.h + Math.PI / 2; GUS.carry = null; AU.sfx('drop', m.x, m.z); }
function drawMats() { for (const m of MATS) if (!m.held && !m.gone) m.drawAt(m.x, m.y, m.z, m.h, false); }

// ===== gnawables: trees fall into logs and sticks; other things have their own results =====
const TREES = [];
const GNAW = [];   // { x, z, r, t (seconds), label, fn, alive, y }
function resetTrees() {
  TREES.length = 0;
  const spots = [[-3.5, -27, 'aspen'], [4.6, -24, 'birch'], [-4.2, -19, 'aspen'], [-4.6, -10, 'birch'], [4.5, -8, 'aspen'], [-4.0, -4, 'aspen'], [4.0, 12.3, 'birch'], [-3.8, 9, 'aspen'], [4.2, 15.6, 'aspen'], [-4.3, 19, 'birch'],
    [4.8, 22, 'aspen'], [-4.4, 26, 'aspen'], [3.8, 28, 'birch'], [-9, -18, 'aspen'], [-12, -24, 'birch'], [-7, -15, 'aspen'], [6.5, 18, 'aspen'], [-6.5, 23, 'birch']];
  for (const [ox, z, kind] of spots) { const x = creekX(z) + ox; TREES.push({ x, z, y: terrH(x, z), kind, alive: true, fall: 0, dir: 0, h: rr(4.2, 5.6) }); }
}
function treeSolids() { const out = []; for (const t of TREES) if (t.alive) out.push({ x0: t.x - 0.2, x1: t.x + 0.2, z0: t.z - 0.2, z1: t.z + 0.2, top: 9, base: 0 }); for (const g of GNAW) if (g.alive && g.solid) out.push(g.solid); return out; }
function gnawTarget() {
  const [ax, az] = gusAhead(0.45); let best = null, bd = 0.95;
  for (const t of TREES) { if (!t.alive || t.fall) continue; const d = d2(ax, az, t.x, t.z); if (d < bd) { bd = d; best = { tree: t, label: 'GNAW THE ' + t.kind.toUpperCase(), t: 3.2 }; } }
  for (const g of GNAW) { if (!g.alive) continue; const d = d2(ax, az, g.x, g.z); if (d < (g.r || 0.95) && (!best || d < bd)) { bd = d; best = { g, label: g.label, t: g.t }; } }
  return best;
}
function startGnaw(tg) {
  if (gusBusy() || GUS.carry) return;
  GUS.gnaw = tg; GUS.h = angTo(GUS.x, GUS.z, tg.tree ? tg.tree.x : tg.g.x, tg.tree ? tg.tree.z : tg.g.z);
  gusSetMode('gnaw', tg.t, () => { GUS.gnaw = null; S.gnawed++; if (tg.tree) fellTree(tg.tree); else { tg.g.alive = false; tg.g.fn(tg.g); } });
  AU.sfx('gnaw', GUS.x, GUS.z);
}
function fellTree(t) {
  t.fall = 0.001; t.dir = GUS.h + rr(-0.4, 0.4); AU.sfx('creak', t.x, t.z); pop(t.x, t.y + 2, t.z, 'TIMBER!', 'cat');
  if (LESSON.onFell) LESSON.onFell(t);
}
function treesUpdate(dt) {
  for (const t of TREES) if (t.fall > 0 && t.alive) {
    t.fall = Math.min(1, t.fall + dt * (0.4 + t.fall * 1.8));
    if (t.fall >= 1) {
      t.alive = false; AU.sfx('thud', t.x, t.z);
      const lx = t.x + Math.sin(t.dir) * 1.4, lz = t.z + Math.cos(t.dir) * 1.4;
      makeMat('log', lx, lz, { h: t.dir + Math.PI / 2 });
      makeMat('stick', t.x + Math.sin(t.dir) * 3.0 + rr(-0.5, 0.5), t.z + Math.cos(t.dir) * 3.0 + rr(-0.5, 0.5));
      makeMat('stick', t.x + Math.sin(t.dir) * 2.4 + rr(-0.6, 0.6), t.z + Math.cos(t.dir) * 2.4 + rr(-0.6, 0.6));
      if (sees(PRATT, t.x, t.z, 18, 1.4)) suspicion(30, 'A tree just fell over. By itself. Hm.');
    }
  }
}
function drawTrees() {
  for (const t of TREES) {
    const bark = t.kind === 'birch' ? COL.birch : COL.bark, leaf = t.kind === 'birch' ? COL.leaf2 : COL.aspen;
    cyl(t.x, t.y + 0.15, t.z, 0.17, 0.3, bark);
    if (!t.alive) { put('cyl', t.x, t.y + 0.3, t.z, 0, 0, 0, 0.3, 0.02, 0.3, C('#d9b98a')); continue; }
    const tilt = t.fall * t.fall * Math.PI / 2;
    pushXf(t.x, t.y + 0.3, t.z, t.dir, tilt, 0, 1);
    cartoonTree(0, -0.3, 0, { h: t.h * 0.66, r: 0.16, crown: t.kind === 'birch' ? 1.05 : 1.3, kind: t.kind === 'birch' ? 'tall' : 'round', bark, leaf, seed: TREES.indexOf(t) + 3, straight: true, uvBark: t.kind === 'birch' ? [0, 0, 0, 0] : undefined });
    if (t.kind === 'birch') for (let k = 0; k < 6; k++) box(0, 0.5 + k * 0.5, 0.15, 0.12, 0.035, 0.02, C('#3a3530'));
    popXf();
    // gnaw progress: the trunk gets an hourglass waist
    if (GUS.gnaw && GUS.gnaw.tree === t) { const k = GUS.modeT / GUS.modeD; put('cyl', t.x, t.y + 0.3, t.z, 0, 0, 0, 0.32 - k * 0.2, 0.18, 0.32 - k * 0.2, C('#d9b98a')); }
  }
}

// ===== Inspector Pratt =====
const PRATT = makeHuman({ name: 'Inspector Pratt', skin: C('#e3b08c'), hair: C('#3a2a22'), hairStyle: 'pony', top: C('#d6e84a'), bottom: C('#3b4a5e'), hat: 'hard', hatCol: C('#f2c230'), voice: 1.15, glasses: true, walkSpd: 1.45, runSpd: 3.0 });
PRATT.sus = 0; PRATT.route = []; PRATT.ri = 0; PRATT.task = ''; PRATT.chase = 0; PRATT.damCd = {};
PRATT.extra = { torso(h) { box(0, 0.33, 0.13, 0.3, 0.04, 0.02, C('#e0e0e0')); box(0, 0.45, 0.13, 0.3, 0.04, 0.02, C('#e0e0e0')); } };
PRATT.hold = h => { if (h.pose === 'clipboard' || h.planName === 'patrol' || h.planName === 'cite') MATDEF.clipboard.draw(h.handLW[0], h.handLW[1] + 0.05, h.handLW[2], h.h); };
const PLINES = {
  sus: ['Hm.', 'What is that beaver doing?', 'I have my eye on you.', 'That had better not be a stick.'],
  cite: ['CITATION.', 'That is a code violation.', 'Unpermitted construction!', 'You are in breach of section four.'],
  dam: ['Not on my watch.', 'This is not to code.', 'Who built THIS?', 'Absolutely not.'],
  slap: ['What was that?', 'Hello?', 'Who\'s there?'],
  lost: ['Where did he go?', 'Slippery little...', 'Fine. FINE.']
};
const psay = k => hsay(PRATT, pick(PLINES[k]));
function suspicion(n, line) { PRATT.sus = clamp(PRATT.sus + n, 0, 100); if (line) hsay(PRATT, line); }
function suspicious() { const g = GUS; return !!(g.carry || g.mode === 'gnaw' || g.mode === 'build' || g.mode === 'scoop'); }
function prattUpdate(dt) {
  const P = PRATT; if (!P.visible || P.off) return;
  const seen = GUS.dive <= 0 && sees(P, GUS.x, GUS.z, 13, 1.25), close = d2(P.x, P.z, GUS.x, GUS.z) < 5;
  if (seen && P.chase <= 0) { const rate = (suspicious() ? 15 : 3) * (close ? 1.4 : 1) * (LESSON.susK || 1); P.sus = clamp(P.sus + rate * dt, 0, 100); P.look = { x: GUS.x, z: GUS.z }; if (P.sus > 30 && rnd() < dt * 0.25) psay('sus'); }
  else if (P.chase <= 0) { P.sus = Math.max(0, P.sus - dt * 6); P.look = null; }
  if (P.sus >= 100 && P.chase <= 0) startCite();
  // walking past a dam: take it apart
  if (P.chase <= 0 && P.planName === 'patrol') {
    for (const s of SEG) {
      if (effCrest(s) < s.bed + 0.45 && !(s.i === CULVERT_SEG && (s.plug || 0) >= 1)) continue;
      if ((P.damCd[s.i] || 0) > G.time || d2(P.x, P.z, s.x, s.z) > 4.5) continue;
      P.damCd[s.i] = G.time + 22; dismantle(s); break;
    }
  }
}
function startCite() {
  const P = PRATT; P.chase = 1; psay('cite'); narr('Inspector Pratt is coming over with a citation book. Dive, hide or run.'); AU.sfx('whistle', P.x, P.z);
  setPlan(P, 'cite', [st.until((h, dt) => {
    const vis = GUS.dive <= 0 && sees(h, GUS.x, GUS.z, 16, 1.6);
    h.lost = vis ? 0 : (h.lost || 0) + dt;
    if (h.lost > 3.5) { psay('lost'); h.sus = 55; return true; }
    const d = d2(h.x, h.z, GUS.x, GUS.z);
    if (d < 1.3 && !GUS.swim) { issueCitation(); return true; }
    if (d < 1.6 && GUS.swim) { h.pose = 'angry'; return false; }
    // follow a real path to him (round buildings, across at the bridge or the berm); if he's somewhere she can't get to, she gives up
    h.cpT = (h.cpT || 0) - dt;
    if (h.cpT <= 0 || !h.cpath) { h.cpT = 0.8; h.cpath = navPath(h.x, h.z, GUS.x, GUS.z); }
    const P = h.cpath; while (P && P.length > 1 && d2(h.x, h.z, P[0][0], P[0][1]) < 0.4) P.shift();
    const reach = navFree(...navCell(GUS.x, GUS.z));   // he's on land she can walk to
    h.noReach = reach ? 0 : (h.noReach || 0) + dt;
    if (h.noReach > 4) { hsay(h, pick(['I will write you up from HERE, then.', 'Fine. Stay in the water. I can wait. I cannot wait.', 'You cannot hide in there forever.'])); h.sus = 50; h.noReach = 0; return true; }
    const wp = P && P.length ? P[0] : [GUS.x, GUS.z];
    const ox = h.x, oz = h.z;
    h.h = angAppr(h.h, angTo(h.x, h.z, wp[0], wp[1]), dt * 7); const sp = h.runSpd; const nx = h.x + Math.sin(h.h) * sp * dt, nz = h.z + Math.cos(h.h) * sp * dt;
    if (navFree(...navCell(nx, nz))) { h.x = nx; h.z = nz; } h.spd = sp; humanCollide(h);
    if (!navFree(...navCell(h.x, h.z))) { h.x = ox; h.z = oz; h.cpath = null; }
    return false;
  }, 'clipboard', 25), st.do(h => { h.chase = 0; h.lost = 0; })], 9);
}
function issueCitation() {
  const P = PRATT; S.cites++; P.chase = 0; P.sus = 25; AU.sfx('stamp', P.x, P.z);
  if (GUS.carry) { GUS.carry.gone = true; GUS.carry.held = false; GUS.carry = null; }
  gusSetMode('stun', 1.4); GUS.spd = 0; pop(GUS.x, GUS.y + 0.9, GUS.z, 'CITATION ' + S.cites + '/3', 'bad');
  hsay(P, S.cites >= 3 ? 'That is THREE. You are being relocated.' : pick(['Citation number ' + S.cites + '. Signed and stamped.', 'This is going on your record.', 'Unpermitted. Construction. Citation.']));
  if (S.cites >= 3) later(1.6, () => endLesson(false, 'Three citations. Gus has been relocated to a creek two counties over. He is fine. He is furious.'));
}
function dismantle(s) {
  const P = PRATT; P.task = 'Dismantling a dam';
  setPlan(P, 'dam', [st.go(s.x + (P.x < s.x ? -3.2 : 3.2), s.z, { near: 0.8 }), st.face(s.x, s.z), st.do(() => psay('dam')), st.until((h, dt) => {
    h.dt2 = (h.dt2 || 0) + dt;
    if (s.i === CULVERT_SEG && (s.plug || 0) > 0 && s.crest <= CULVERT.top + 0.01) s.plug = Math.max(0, s.plug - dt * 0.12); else if (s.crest > s.bed) s.crest = Math.max(s.bed, s.crest - dt * 0.11);
    if (rnd() < dt * 1.2 && s.items.length) { const it = s.items.pop(); if (it.kind !== 'mud') makeMat(it.kind === 'log' ? 'log' : it.kind === 'sapling' ? 'sapling' : 'stick', s.x + (h.x < s.x ? -1.6 : 1.6) + rr(-0.5, 0.5), s.z + rr(-1, 1)); }
    if (h.dt2 > 4.5) { h.dt2 = 0; return true; } return false;
  }, 'crouch', 10), st.say('There. Back to code.')], 4);
  narr('Inspector Pratt is taking your dam apart. Distract her: slap your tail somewhere else.');
}
function patrolSchedule(h) {
  if (!h.route.length) { setPlan(h, 'idle', [st.pose('clipboard', 3)], 0); return; }
  const w = h.route[h.ri++ % h.route.length]; h.task = 'Patrolling';
  setPlan(h, 'patrol', [st.go(w[0], w[1]), st.pose(w[2] || 'clipboard', w[3] || 1.5)], 0);
}
PRATT.schedule = patrolSchedule;
// ===== tail slap: a splash that brings the inspector over to look =====
function tailSlap() {
  if (GUS.slapT > 0 || gusBusy()) return; GUS.slapT = 1.1; S.slaps++;
  gusSetMode('slap', 0.4); AU.sfx(GUS.swim ? 'slap' : 'thwack', GUS.x, GUS.z); pop(GUS.x, GUS.y + 0.7, GUS.z, GUS.swim ? 'SPLOOSH' : 'THWACK', 'cat');
  if (GUS.swim) for (let i = 0; i < 10; i++) SPLASH.push({ x: GUS.x, y: GUS.y + 0.1, z: GUS.z, vx: rr(-1.5, 1.5), vy: rr(2, 4), vz: rr(-1.5, 1.5), t: 0 });
  const P = PRATT, sx = GUS.x, sz = GUS.z;
  if (P.visible && P.chase <= 0 && d2(P.x, P.z, sx, sz) < 22 && P.planName !== 'investigate') {
    setPlan(P, 'investigate', [st.say(pick(PLINES.slap)), st.go(sx + (P.x < sx ? -2.5 : 2.5), sz, { near: 1.0 }), st.face(sx, sz), st.pose('look', 2.5), st.pose('shrug', 1)], 5);
  }
  for (const h of HUMS) if (h !== PRATT && h.visible && h.active !== false && d2(h.x, h.z, sx, sz) < 9) { h.look = { x: sx, z: sz }; later(2, () => h.look = null); }
  if (LESSON.onSlap) LESSON.onSlap();
}
const SPLASH = [];
function splashUpdate(dt) { for (let i = SPLASH.length - 1; i >= 0; i--) { const p = SPLASH[i]; p.t += dt; p.vy -= 9.8 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.t > 1) SPLASH.splice(i, 1); } }
function drawSplash() { TGT = SET.dynN; for (const p of SPLASH) sph(p.x, p.y, p.z, 0.05, C('#bfe6f6', 0.3)); TGT = SET.dyn; }
// ===== the townsfolk: crowds for ceremonies =====
const TOWN = [];
function townPerson(name, o) { const h = makeHuman(Object.assign({ name, visible: false, active: false, voice: rr(0.8, 1.4), outside: true }, o)); TOWN.push(h); return h; }
const MAYOR = townPerson('Mayor Lindqvist', { skin: C('#f0c4a2'), hair: C('#e8e2d4'), hairStyle: 'short', top: C('#2f3a5e'), bottom: C('#2f3a5e'), glasses: true, voice: 0.9 });
const LIFEGUARD = townPerson('Tyler (lifeguard)', { skin: C('#c98a64'), hair: C('#2a1d18'), hairStyle: 'curly', top: C('#d23b2f'), bottom: C('#d23b2f'), voice: 1.2, runSpd: 3.4 });
const CROWD = [];
for (let i = 0; i < 6; i++) CROWD.push(townPerson(pick(['Resident', 'Local', 'Townsperson', 'Councillor']), { skin: pick([C('#f0c4a2'), C('#c98a64'), C('#8a5a3c'), C('#e3b08c')]), hair: pick([C('#2a1d18'), C('#7a5a3c'), C('#d8c48a'), C('#9a9a9a')]), hairStyle: pick(['short', 'long', 'bun', 'curly', 'pony', 'bald']), top: pick([C('#4a7bb5'), C('#c96f4a'), C('#5f8f4e'), C('#d8b45a'), C('#8f5a7a'), C('#e9e1cf')]), bottom: pick([C('#3b3f52'), C('#5a4a3a'), C('#2f3a44')]) }));
function hideTown() { for (const h of TOWN) { h.visible = false; h.active = false; h.bub = null; setPlan(h, '', [], 0); h.schedule = null; } }
function placeCrowd(n, cx, cz, r, faceX, faceZ) {
  for (let i = 0; i < CROWD.length; i++) {
    const h = CROWD[i]; if (i >= n) { h.visible = false; h.active = false; continue; }
    const a = (i / n - 0.5) * 1.6 + Math.atan2(cx - faceX, cz - faceZ); h.x = cx + Math.sin(a) * r * (0.8 + (i % 2) * 0.3); h.z = cz + Math.cos(a) * r * (0.8 + (i % 2) * 0.3); h.y = groundHuman(h.x, h.z);
    h.h = angTo(h.x, h.z, faceX, faceZ); h.visible = true; h.active = true; h.schedule = hh => setPlan(hh, 'watch', [st.pose(pick(['stand', 'stand', 'clap', 'look']), rr(2, 4))], 0);
  }
}
// ===== Gus's actions (context) =====
function buildHere() {
  const g = GUS; if (!g.carry) return null;
  if (LESSON.lodge && inPool(g.x, g.z)) return { label: 'ADD TO THE LODGE', fn: () => LESSON.addLodge() };
  const s = nearestSeg(g.x, g.z, g.swim ? 2.8 : 2.4); if (!s) return null;
  if (!g.swim && Math.abs(g.x - s.x) > 2.4) return null;
  const culv = Math.abs(s.i - CULVERT_SEG) <= 2 && (SEG[CULVERT_SEG].plug || 0) < 1;
  const tgt = culv ? SEG[CULVERT_SEG] : s;
  return { label: culv ? 'PLUG THE CULVERT' : 'BUILD THE DAM', fn: () => doBuild(tgt) };
}
const inPool = (x, z) => x > POOL.x0 && x < POOL.x1 && z > POOL.z0 && z < POOL.z1;
function doBuild(s) {
  const it = GUS.carry; if (!it || gusBusy()) return;
  gusSetMode('build', 0.7, () => { it.held = false; it.gone = true; GUS.carry = null; addToDam(s, it); AU.sfx('build', s.x, s.z); pop(s.x, s.crest + 0.5, s.z, it.kind === 'mud' ? 'SEALED' : '+' + Math.round((it.v || 0.1) * 100) + ' cm', 'good'); });
}
function scoopMud() { if (gusBusy() || GUS.carry) return; gusSetMode('scoop', 0.8, () => { const m = makeMat('mud', GUS.x, GUS.z); m.held = true; GUS.carry = m; AU.sfx('mud', GUS.x, GUS.z); }); }

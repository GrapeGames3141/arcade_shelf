// ---------- the valley: terrain, river + waterfall, lake, trails, forest ----------
// World is 360 m square centred on the origin, -z is north (uphill). A cliff band crosses the middle-north;
// the river drops over it as a waterfall, winds south and fills a lake. Trails loop the lake, follow the river
// up to the falls, and climb the gentle west end of the cliff to the top of the falls.
const W = { HALF: 180, CELL: 2, N: 181 };
const LAKE = { x: 38, z: 112, r: 34, y: 1.2 };
const cliffZ = x => -55 + 7 * Math.sin(x * 0.021);
function natH(x, z) {
  let h = 3 + 30 * smoothstep(60, -175, z);
  h += 18 * (fbm(x * 0.0075 + 3.1, z * 0.0075 + 7.3) - 0.5);
  h += 2.2 * (fbm(x * 0.04 + 11, z * 0.04 + 2) - 0.5);
  const cz = cliffZ(x), cliffH = 13 * Math.exp(-((x / 75) ** 2));
  h += cliffH * smoothstep(cz + 2.2, cz - 2.2, z);
  const edge = Math.max(Math.abs(x), Math.abs(z));
  h += 30 * smoothstep(150, 178, edge);
  return h;
}
// Catmull-Rom through control points, sampled about every metre
function spline(pts, step = 1, closed = false) {
  const out = []; const n = pts.length; const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const p0 = pts[closed ? (i - 1 + n) % n : Math.max(i - 1, 0)], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[closed ? (i + 2) % n : Math.min(i + 2, n - 1)];
    const L = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]), k = Math.max(2, Math.ceil(L / step));
    for (let j = 0; j < k; j++) {
      const t = j / k, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  if (!closed) out.push(pts[n - 1].slice());
  return out;
}
const RIVER_PTS = [[-34, -170], [-26, -140], [-12, -112], [-4, -86], [4, -66], [7, -50], [12, -38], [22, -16], [10, 12], [20, 40], [33, 70], [38, 95]];
const TRAILS = {
  lake: { pts: (() => { const p = []; for (let k = 0; k < 14; k++) { const a = k / 14 * TAU; const r = LAKE.r + 9 + 3 * Math.sin(a * 3); p.push([LAKE.x + Math.cos(a) * r, LAKE.z + Math.sin(a) * r]); } return p; })(), closed: true },
  river: { pts: [[56, 82], [52, 55], [40, 30], [36, 4], [40, -18], [30, -34], [20, -42]], closed: false },
  ridge: { pts: [[-150, 40], [-135, 5], [-125, -30], [-118, -62], [-90, -80], [-55, -82], [-25, -74], [-8, -66], [20, -80], [60, -96], [110, -100], [150, -92]], closed: false },
  west: { pts: [[4, 120], [-30, 110], [-70, 90], [-110, 70], [-150, 40]], closed: false }
};
let ter = null;   // Float32Array of heights
let ter0 = null;  // heights before the falls touch-ups: planting tests use these, so the valley's layout never shifts
let rIdx = null, rDst = null; // nearest river sample per grid node
const RIVER = { pts: [], s: [], w: [], falls: -1 };
function gi(i, j) { return j * W.N + i; }
function buildTerrainData() {
  // river samples, widths and water surface heights (monotonic downhill, with one vertical drop at the cliff)
  const rp = spline(RIVER_PTS, 1.2);
  RIVER.pts = rp; const n = rp.length;
  for (let i = 0; i < n; i++) RIVER.w[i] = lerp(2.6, 5.6, i / (n - 1));
  let lip = -1;
  for (let i = 0; i < n; i++) if (lip < 0 && rp[i][1] > cliffZ(rp[i][0]) - 3.2) lip = i;
  RIVER.falls = lip;
  let s = natH(rp[0][0], rp[0][1]) - 1.2;
  for (let i = 0; i < n; i++) {
    const tgt = natH(rp[i][0], rp[i][1]) - 1.25;
    if (i === lip + 1) { const q = rp[Math.min(n - 1, lip + 5)]; s = natH(q[0], q[1]) - 1.4; }
    else s = Math.min(s - 0.004, i <= lip ? Math.max(tgt, s - 0.35) : tgt);
    if (Math.hypot(rp[i][0] - LAKE.x, rp[i][1] - LAKE.z) < LAKE.r - 2) s = LAKE.y;
    RIVER.s[i] = Math.max(s, LAKE.y);
  }
  // plunge pool below the falls: wider
  for (let i = lip + 1; i < Math.min(n, lip + 9); i++) RIVER.w[i] = Math.max(RIVER.w[i], 7.5 - (i - lip) * 0.35);
  const loop = spline(TRAILS.lake.pts, 1.5, true); loop.push(loop[0]);   // the lake trail, for its ford
  // heightmap with the river and lake carved in
  ter = new Float32Array(W.N * W.N); ter0 = new Float32Array(W.N * W.N); rIdx = new Int16Array(W.N * W.N); rDst = new Float32Array(W.N * W.N);
  for (let j = 0; j < W.N; j++) for (let i = 0; i < W.N; i++) {
    const x = -W.HALF + i * W.CELL, z = -W.HALF + j * W.CELL, nat = natH(x, z);
    let best = 1e9, bi = 0;
    for (let k = 0; k < n; k += 2) { const dx = x - rp[k][0], dz = z - rp[k][1], d = dx * dx + dz * dz; if (d < best) { best = d; bi = k; } }
    for (let k = Math.max(0, bi - 2); k <= Math.min(n - 1, bi + 2); k++) { const dx = x - rp[k][0], dz = z - rp[k][1], d = dx * dx + dz * dz; if (d < best) { best = d; bi = k; } }
    rIdx[gi(i, j)] = bi; rDst[gi(i, j)] = Math.sqrt(best);
    // carve the river (nearest sample ri at distance d) and then the lake into the natural height
    const carve = (ri, d) => {
      let h = nat; const w = RIVER.w[ri], sf = RIVER.s[ri], depth = ri > RIVER.falls && ri < RIVER.falls + 9 ? 2.4 : 0.8 + w * 0.12;
      if (d < w) h = Math.min(h, sf - depth * Math.pow(1 - (d / w) ** 2, 0.6));
      else if (d < w + 12) h = Math.min(h, lerp(sf + 0.35, h, smoothstep(0, 1, (d - w) / 12)));
      const dl = Math.hypot(x - LAKE.x, z - LAKE.z);
      if (dl < LAKE.r) h = Math.min(h, LAKE.y - 4 * Math.pow(1 - (dl / LAKE.r) ** 2, 0.55) - 0.3);
      else if (dl < LAKE.r + 14) h = Math.min(h, lerp(LAKE.y + 0.25, h, smoothstep(0, 1, (dl - LAKE.r) / 14)));
      return h;
    };
    ter0[gi(i, j)] = carve(bi, Math.sqrt(best));
    // touch-ups around the top of the falls
    const a = rp[lip], c = rp[lip + 1], past = ((x - a[0]) * (c[0] - a[0]) + (z - a[1]) * (c[1] - a[1])) / Math.hypot(c[0] - a[0], c[1] - a[1]);
    let ci = bi;
    if (ci > lip && ci < lip + 14 && past < 1.2) {   // upstream of the lip, carve with the upper river only
      best = 1e9; for (let k = Math.max(0, lip - 14); k <= lip; k++) { const d2 = (x - rp[k][0]) ** 2 + (z - rp[k][1]) ** 2; if (d2 < best) { best = d2; ci = k; } }
    }
    const d = Math.sqrt(best), w = RIVER.w[ci];
    let h = carve(ci, d);
    // the water surface can sit higher than the natural ground (above the falls, along the lower river and round the
    // lake), so ease the land up into a bank that holds it: flat past the edge of the water mesh, then falling away
    const upper = ci <= lip, dl = Math.hypot(x - LAKE.x, z - LAKE.z);
    if (upper && past < 0.4 && d < w) h = Math.max(h, RIVER.s[ci] - (0.8 + w * 0.12) * Math.pow(1 - (d / w) ** 2, 0.6));
    if (d >= w && dl >= LAKE.r && (!upper || past < 0.4)) {
      const flat = upper ? 2.5 * smoothstep(lip - 18, lip - 34, ci) : 2.5;   // no extra shelf by the ridge trail's ford
      if (d < w + 12.5) h = Math.max(h, lerp(RIVER.s[ci] + 0.35, h, smoothstep(0, 1, (d - w - flat) / (12 - flat * 0.8))));
      if (dl < LAKE.r + 17) h = Math.max(h, lerp(LAKE.y + 0.3, h, smoothstep(0, 1, (dl - LAKE.r - 5) / 12)));
    }
    // where the lake trail crosses the lower river there is a shallow ford, so walkers wade instead of vanishing
    if (ci > lip && d < w && dl >= LAKE.r) h = Math.max(h, RIVER.s[ci] - lerp(0.5, 1.8, smoothstep(1.6, 4.5, distToPath(loop, x, z))));
    ter[gi(i, j)] = h;
  }
  // trails: sampled polylines with cumulative length (hikers walk these)
  for (const k in TRAILS) {
    const t = TRAILS[k]; t.path = spline(t.pts, 1.5, t.closed);
    if (t.closed) t.path.push(t.path[0].slice());
    t.len = [0]; for (let i = 1; i < t.path.length; i++) t.len.push(t.len[i - 1] + Math.hypot(t.path[i][0] - t.path[i - 1][0], t.path[i][1] - t.path[i - 1][1]));
    t.total = t.len[t.len.length - 1];
  }
}
function groundH(x, z, T = ter) {
  const fx = clamp((x + W.HALF) / W.CELL, 0, W.N - 1.001), fz = clamp((z + W.HALF) / W.CELL, 0, W.N - 1.001);
  const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
  const a = T[gi(i, j)], b = T[gi(i + 1, j)], c = T[gi(i, j + 1)], d = T[gi(i + 1, j + 1)];
  return lerp(lerp(a, b, u), lerp(c, d, u), v);
}
function groundN(x, z, T = ter) { const e = 0.6, hx = groundH(x + e, z, T) - groundH(x - e, z, T), hz = groundH(x, z + e, T) - groundH(x, z - e, T); const l = Math.hypot(hx, 2 * e, hz); return [-hx / l, 2 * e / l, -hz / l]; }
// nearest river sample (index, distance) for any point
function riverNear(x, z) {
  const i = clamp(Math.round((x + W.HALF) / W.CELL), 0, W.N - 1), j = clamp(Math.round((z + W.HALF) / W.CELL), 0, W.N - 1);
  const c = rIdx[gi(i, j)], rp = RIVER.pts; let best = 1e9, bi = c;
  for (let k = Math.max(0, c - 6); k <= Math.min(rp.length - 1, c + 6); k++) { const d = Math.hypot(x - rp[k][0], z - rp[k][1]); if (d < best) { best = d; bi = k; } }
  return [bi, best];
}
// water surface height at a point, or -1e9 if there's no water there
function waterH(x, z) {
  if (Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 3) return LAKE.y;
  const [i, d] = riverNear(x, z);
  if (d < RIVER.w[i] + 0.6) return RIVER.s[i];
  return -1e9;
}
function distToPath(path, x, z) {
  let best = 1e9;
  for (let k = 0; k < path.length - 1; k++) {
    const ax = path[k][0], az = path[k][1], bx = path[k + 1][0], bz = path[k + 1][1];
    const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1, t = clamp(((x - ax) * dx + (z - az) * dz) / L2, 0, 1);
    const d = Math.hypot(x - (ax + dx * t), z - (az + dz * t)); if (d < best) best = d;
  }
  return best;
}
function trailDist(x, z) { let b = 1e9; for (const k in TRAILS) b = Math.min(b, distToPath(TRAILS[k].path, x, z)); return b; }

// ---------- collision: tree trunks and rocks as circles in a grid ----------
const COL = { cell: 8, map: new Map() };
function colAdd(x, z, r) { const k = Math.floor(x / COL.cell) + ',' + Math.floor(z / COL.cell); if (!COL.map.has(k)) COL.map.set(k, []); COL.map.get(k).push([x, z, r]); }
function colPush(p, r) { // push a point out of trunks/rocks; returns true on contact
  let hit = false; const cx = Math.floor(p[0] / COL.cell), cz = Math.floor(p[2] / COL.cell);
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
    const L = COL.map.get((cx + a) + ',' + (cz + b)); if (!L) continue;
    for (const [x, z, cr] of L) { const dx = p[0] - x, dz = p[2] - z, d = Math.hypot(dx, dz), m = r + cr; if (d < m && d > 1e-4) { p[0] = x + dx / d * m; p[2] = z + dz / d * m; hit = true; } }
  }
  return hit;
}

// ---------- build all static meshes ----------
const SCENERY = { berries: [], baskets: [], waters: [], fallsMesh: null, fallsTop: null, fallsBottom: null, trunks: [], oakSpots: [], tables: [], bins: [], hives: [], angler: null };
function buildWorld() {
  buildTerrainData();
  const t0 = performance.now();
  // terrain mesh
  const b = new MB();
  const idx = new Int32Array(W.N * W.N);
  for (let j = 0; j < W.N; j++) for (let i = 0; i < W.N; i++) {
    const x = -W.HALF + i * W.CELL, z = -W.HALF + j * W.CELL, y = ter[gi(i, j)];
    const n = groundN(x, z), slope = 1 - n[1];
    const td = trailDist(x, z), trail = clamp(1.6 - td * 0.75, 0, 1);
    if (!TRAILGRID) TRAILGRID = new Float32Array(W.N * W.N); TRAILGRID[gi(i, j)] = Math.min(9, td);
    const rim = smoothstep(143, 155, Math.max(Math.abs(x), Math.abs(z)));
    const rockW = smoothstep(0.22, 0.42, slope) * (1 - rim * 0.88);
    const wh = waterH(x, z), shore = wh > -1e8 ? smoothstep(1.4, 0.2, y - wh + 0.6) : clamp(1 - (Math.hypot(x - LAKE.x, z - LAKE.z) - LAKE.r) / 5, 0, 1) * 0.9;
    const moss = smoothstep(0.55, 0.7, fbm(x * 0.05 + 40, z * 0.05)) * (1 - trail);
    b.c = [rim > 0 ? -rim : clamp(shore, 0, 1), moss, 0]; b.p = [trail, rockW, -1];   // a negative shore marks the valley walls
    idx[gi(i, j)] = b.vert(x, y, z, n[0], n[1], n[2]);
  }
  for (let j = 0; j < W.N - 1; j++) for (let i = 0; i < W.N - 1; i++) b.quad(idx[gi(i, j)], idx[gi(i, j + 1)], idx[gi(i + 1, j + 1)], idx[gi(i + 1, j)]);
  const aoGrid = new Float32Array(W.N * W.N);
  const aoAdd = (x, z, rad, k) => {   // soft dark disc on the ground under a canopy or a boulder
    const i0 = Math.max(0, Math.floor((x - rad + W.HALF) / W.CELL)), i1 = Math.min(W.N - 1, Math.ceil((x + rad + W.HALF) / W.CELL));
    const j0 = Math.max(0, Math.floor((z - rad + W.HALF) / W.CELL)), j1 = Math.min(W.N - 1, Math.ceil((z + rad + W.HALF) / W.CELL));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const d = Math.hypot(-W.HALF + i * W.CELL - x, -W.HALF + j * W.CELL - z); if (d < rad) aoGrid[gi(i, j)] += k * (1 - d / rad) ** 1.5; }
  };
  // forest: jittered grid, density from noise; keep trails, water and steep ground clear
  const rnd = mulberry32(4242), r = (a, b2) => a + (b2 - a) * rnd();
  const M = new Float32Array(16);
  // how far each kind of scenery is drawn, and when it swaps to its cheap version
  const LODS = new Map([[MESH.fern, { max: 55, shadow: false }], [MESH.flowers, { max: 48, shadow: false }], [MESH.bush, { far: MESH.bushFar, lod: 30, max: 170 }],
    [MESH.berryBush, { max: 170 }], [MESH.log, { max: 170 }]]);
  for (let v = 0; v < 3; v++) LODS.set(MESH['rock' + v], { far: MESH['rock' + v + 'Far'], lod: 34, max: 260 });
  const put = (mesh, x, y, z, s, yaw, tint) => {
    const odd = mesh === MESH.bush, h1 = hash2(x * 31 | 0, z * 17 | 0), h2 = hash2(z * 13 | 0, x * 7 | 0);
    m4basis(M, r3Y(yaw), x, y, z, odd ? s * (0.75 + h1 * 0.6) : s, odd ? s * (0.55 + h2 * 0.85) : s, odd ? s * (1.3 - h1 * 0.55) : s);
    const o = LODS.get(mesh) || {};
    scatterAdd(mesh, M, tint, { far: o.far, lod: (o.lod || 1e9) * Math.max(1, s), max: o.max, shadow: o.shadow !== false && !(mesh.name || '').startsWith('rock') || s > 0.6 && !!o.far });
  };
  const place = (mesh, x, z, s, yaw, tint, sink = 0.15) => put(mesh, x, groundH(x, z) - sink, z, s, yaw, tint);
  const plant = (name, x, z, s, yaw, tint) => {
    const T = TREE[name]; m4basis(M, r3Y(yaw), x, groundH(x, z) - 0.15, z, s, s, s);
    scatterAdd(T.near[0], M, [1, 1, 1], { far: T.far[0], lod: 46, name });
    scatterAdd(T.near[1], M, tint, { far: T.far[1], lod: 46, name });
  };
  for (let gz = -W.HALF + 6; gz < W.HALF - 6; gz += 6.5) for (let gx = -W.HALF + 6; gx < W.HALF - 6; gx += 6.5) {
    const x = gx + r(-2.6, 2.6), z = gz + r(-2.6, 2.6);
    const dens = fbm(x * 0.012 + 9, z * 0.012 + 1); if (rnd() > smoothstep(0.32, 0.6, dens) * 0.95) continue;
    const [ri, rd] = riverNear(x, z); if (rd < RIVER.w[ri] + 3) continue;
    if (Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 6) continue;
    if (trailDist(x, z) < 3.2) continue;
    if (groundN(x, z, ter0)[1] < 0.8) continue;
    const north = smoothstep(40, -100, z), nearWater = rd < RIVER.w[ri] + 14 || Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 20;
    const roll = rnd(); const s = r(0.85, 1.35);
    const green = (a) => [a * r(0.88, 1.1), a * r(0.9, 1.12), a * r(0.85, 1.06)];
    const fall = rnd();
    if (nearWater && roll < 0.35) { plant(fall < 0.3 ? 'birchAut' : 'birch', x, z, s, r(0, TAU), green(1)); colAdd(x, z, 0.2 * s); aoAdd(x, z, 2.2 * s, 0.5); SCENERY.trunks.push([x, z, 0.2 * s]); }
    else if (roll < 0.45 + north * 0.45) { plant(fall < 0.68 ? 'pine' : 'pine2', x, z, s * r(0.8, 1.15), r(0, TAU), green(1)); colAdd(x, z, 0.3 * s); aoAdd(x, z, 3.0 * s, 0.75); SCENERY.trunks.push([x, z, 0.3 * s]); }
    else {
      const yaw = r(0, TAU); plant(fall < 0.12 ? 'oakAut' : fall < 0.19 ? 'oakRed' : fall < 0.55 ? 'oak2' : 'oak', x, z, s, yaw, green(1)); colAdd(x, z, 0.32 * s); aoAdd(x, z, 3.4 * s, 0.7); SCENERY.trunks.push([x, z, 0.32 * s]);
      const td = trailDist(x, z); if (td > 4 && td < 14) SCENERY.oakSpots.push({ x, z, s, yaw });
    }
  }
  // undergrowth: ferns, bushes, rocks, logs
  for (let k = 0; k < 1500; k++) {
    const x = r(-170, 170), z = r(-170, 170); const [ri, rd] = riverNear(x, z);
    if (rd < RIVER.w[ri] + 1 || Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 1 || trailDist(x, z) < 1.8) continue;
    const kind = rnd();
    if (kind < 0.6) place(MESH.fern, x, z, r(0.7, 1.3), r(0, TAU), [r(0.8, 1.2), r(0.8, 1.2), 1], 0.05);
    else if (kind < 0.85) place(MESH.bush, x, z, r(0.7, 1.4), r(0, TAU), [r(0.8, 1.1), r(0.85, 1.2), 1], 0.1);
    else if (kind < 0.97) { const s = r(0.4, 1.4), rv = 'rock' + Math.floor(rnd() * 3); place(MESH[rv], x, z, s, r(0, TAU), [r(0.85, 1.1), r(0.85, 1.05), r(0.8, 1)], 0.25 * s); if (s > 0.8) colAdd(x, z, 0.75 * s); aoAdd(x, z, 1.4 * s, 0.5); }
    else { const y = groundH(x, z); if (Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 6 || rd < RIVER.w[ri] + 5) continue; put(MESH.log, x, y + 0.2, z, 1, r(0, TAU), [1, 1, 1]); }
  }
  // wildflowers in the open meadows, in drifts of one colour
  const FLOW = [0x9a6ad8, 0xf2d040, 0xf6f2ea, 0xea82aa, 0xf27a30, 0x6a8ae8].map(hexLin);
  for (let k = 0; k < 2600; k++) {
    const x = r(-165, 165), z = r(-165, 165), [ri, rd] = riverNear(x, z);
    if (rd < RIVER.w[ri] + 1.2 || Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 1.5 || trailDist(x, z) < 1.6 || groundN(x, z, ter0)[1] < 0.85) continue;
    if (fbm(x * 0.012 + 9, z * 0.012 + 1) > 0.5 || fbm(x * 0.06, z * 0.06 + 7) < 0.45) continue;
    const c = FLOW[Math.floor(fbm(x * 0.03 + 3, z * 0.03) * 13) % FLOW.length], v = r(0.85, 1.1);
    place(MESH.flowers, x, z, r(0.8, 1.3), r(0, TAU), [c[0] * v, c[1] * v, c[2] * v], 0.02);
  }
  // boulders along the river and at the foot of the cliff
  for (let i = 0; i < RIVER.pts.length; i += 3) {
    if (rnd() > 0.45) continue;
    const [px, pz] = RIVER.pts[i], side = rnd() < 0.5 ? -1 : 1, w = RIVER.w[i];
    const q = RIVER.pts[Math.min(i + 1, RIVER.pts.length - 1)], dx = q[0] - px, dz = q[1] - pz, l = Math.hypot(dx, dz) || 1;
    const off = w + r(-1.5, 2.5), x = px - dz / l * off * side, z = pz + dx / l * off * side, s = r(0.5, 1.5);
    place(MESH['rock' + Math.floor(rnd() * 3)], x, z, s, r(0, TAU), [r(0.8, 1), r(0.8, 1), r(0.8, 1)], 0.3 * s); if (s > 0.7) colAdd(x, z, 0.7 * s);
  }
  // big broken rocks along the cliff, so the escarpment reads as stone
  for (let x = -110; x < 110; x += 2.2) {
    const k = Math.exp(-((x / 75) ** 2)); if (rnd() > k * 1.4) continue;
    for (const [dz, sc] of [[r(1.5, 4.5), r(1.0, 2.6)], [r(-5, -2), r(0.8, 2.0)]]) {
      const z = cliffZ(x) + dz, [ri, rd] = riverNear(x, z); if (rd < RIVER.w[ri] + 1.5) continue;
      const mesh = MESH['rock' + Math.floor(rnd() * 3)], rx = x + r(-0.8, 0.8), yaw = r(0, TAU), tint = [r(0.75, 0.95), r(0.75, 0.9), r(0.7, 0.85)];
      let rz = z; for (let step = 0; step < 12 && groundN(rx, rz)[1] < 0.68; step++) rz += dz > 0 ? 0.3 : -0.3;
      place(mesh, rx, rz, sc * k + 0.4, yaw, tint, 0.35 * sc);
      if (sc * k > 0.8) colAdd(x, z, 0.8 * sc * k);
    }
  }
  // berry bushes: in sunny clearings near trails
  for (let k = 0; k < 400 && SCENERY.berries.length < 34; k++) {
    const x = r(-150, 150), z = r(-150, 150); const td = trailDist(x, z), [ri, rd] = riverNear(x, z);
    if (td < 3 || td > 18 || rd < RIVER.w[ri] + 3 || Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 4 || groundN(x, z, ter0)[1] < 0.85) continue;
    const y = groundH(x, z) - 0.1, yaw = r(0, TAU);
    put(MESH.berryBush, x, y, z, 1, yaw, [1, 1, 1]);
    const pts = []; for (let q = 0; q < 14; q++) { const a = rnd() * TAU, h = r(0.25, 0.85), rr = 0.55 + 0.25 * Math.sin(h * 3); pts.push([x + Math.cos(a) * rr, y + h, z + Math.sin(a) * rr]); }
    SCENERY.berries.push({ x, z, y, pts, left: 14, regrow: 0 });
  }
  // picnic tables: two on the west shore of the lake, one by the river trail; baskets sit on top
  const pic = [[LAKE.x - LAKE.r - 12, LAKE.z - 6, 0.4], [LAKE.x - LAKE.r - 16, LAKE.z + 7, -0.3], [44, 36, 1.2]];
  for (const [x, z, yaw] of pic) {
    const y = groundH(x, z); m4basis(M, r3Y(yaw), x, y, z, 1, 1, 1); glPush(MESH.table, M); glPush(MESH.cloth, M); colAdd(x, z, 0.95);
    aoAdd(x, z, 1.8, 0.6);
    const [bx, , bz] = r3apply(r3Y(yaw), 0.25, 0, 0.05);
    SCENERY.tables.push({ x, z, y, yaw });
    SCENERY.baskets.push({ x: x + bx, z: z + bz, y: y + 0.77, yaw, full: true, refill: 0, table: SCENERY.tables.length - 1 });
  }
  const signs = [[60, 86, 2.3], [-148, 36, 0.8], [20, -40, 3.6], [-12, -70, 1.2]];
  for (const [x, z, yaw] of signs) { m4basis(M, r3Y(yaw), x, groundH(x, z), z, 1, 1, 1); glPush(MESH.sign, M); }
  // bear-proof bins: by the picnic tables, at the trail signs below the falls and on the river trail
  for (const [x, z, yaw] of [[LAKE.x - LAKE.r - 9, LAKE.z + 1, 1.9], [24, -37, 3.6], [57.5, 83, 2.3], [-9, -67.5, 1.2]]) {
    const y = groundH(x, z); SCENERY.bins.push({ x, z, y, yaw, state: 'shut', rattles: 0, t: 0, lid: 0 }); colAdd(x, z, 0.45); aoAdd(x, z, 1.1, 0.5);
  }
  // beehives: hung on a few oaks near the trails, well spread out
  SCENERY.oakSpots.sort((a, b) => hash2(a.x * 7 | 0, a.z * 3 | 0) - hash2(b.x * 7 | 0, b.z * 3 | 0));
  for (const o of SCENERY.oakSpots) {
    if (SCENERY.hives.length >= 4) break;
    if (SCENERY.hives.some(h => Math.hypot(h.tx - o.x, h.tz - o.z) < 60)) continue;
    const [hx, , hz] = r3apply(r3Y(o.yaw + 2.6), 0, 0, 0.36 * o.s);
    SCENERY.hives.push({ tx: o.x, tz: o.z, x: o.x + hx, z: o.z + hz, y: groundH(o.x, o.z) + 2.25 * o.s, hy: 0, state: 'hang', vy: 0, t: 0, s: o.s });
  }
  // the angler's spot: on the east bank, a little below the plunge pool
  { const i = RIVER.falls + 34, p = RIVER.pts[i], q = RIVER.pts[i + 1], dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz) || 1;
    const nx = -dz / l, nz = dx / l, w = RIVER.w[i] + 1.6; let sx = p[0] + nx * w, sz = p[1] + nz * w;
    if (groundH(sx, sz) < RIVER.s[i] + 0.1) { sx = p[0] - nx * w; sz = p[1] - nz * w; }
    SCENERY.angler = { x: sx, z: sz, yaw: Math.atan2(p[0] - sx, p[1] - sz), bobX: p[0] + (p[0] - sx) * 0.1, bobZ: p[1] + (p[1] - sz) * 0.1, ri: i };
  }
  // bake: bins, tables and canopies darken the ground under them
  for (let j = 0; j < W.N; j++) for (let i = 0; i < W.N; i++) b.v[idx[gi(i, j)] * VSTRIDE + 8] = Math.min(1, aoGrid[gi(i, j)]);
  const terr = b.build({ name: 'terrain', cast: false }); terr.isStatic = true; glPush(terr, m4());
  buildCliff();
  buildRimForest();
  buildRanges();
  buildGrassField();
  buildWater();
  console.log('[BB] world built in', Math.round(performance.now() - t0), 'ms');
}

function buildWater() {
  const waters = [];
  // river: a ribbon along the samples (skipping the vertical drop at the falls)
  {
    // several vertices across, so each knows the real depth under it (shore foam and water colour depend on it)
    const w = new MB(); const rp = RIVER.pts, n = rp.length, NC = 12, rows = [];
    for (let i = 0; i < n; i++) {
      const a = rp[Math.max(0, i - 1)], c = rp[Math.min(n - 1, i + 1)]; let dx = c[0] - a[0], dz = c[1] - a[1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
      const neck = i <= RIVER.falls ? smoothstep(RIVER.falls - 3, RIVER.falls, i) : 0;
      const half = lerp(RIVER.w[i] + 1.4, RIVER.w[i] + 0.1, neck), y = RIVER.s[i] + 0.02;
      const sp = Math.hypot(rp[i][0] - LAKE.x, rp[i][1] - LAKE.z) < LAKE.r ? 0 : (i < RIVER.falls ? 1.4 : (i < RIVER.falls + 9 ? 0.5 : 0.85));
      const row = [];
      for (let k = 0; k <= NC; k++) {
        const o = (k / NC * 2 - 1) * half, x = rp[i][0] - dz * o, z = rp[i][1] + dx * o;
        w.c = [Math.max(0, y - meshH(x, z)), dx * sp, dz * sp]; row.push(w.vert(x, y, z, 0, 1, 0));
      }
      rows.push(row);
    }
    for (let i = 0; i < n - 1; i++) { if (i === RIVER.falls) continue; for (let k = 0; k < NC; k++) w.quad(rows[i][k], rows[i + 1][k], rows[i + 1][k + 1], rows[i][k + 1]); }
    {   // carry the upper river out to where the falling sheet starts
      const f = RIVER.falls, a = rp[f], c = rp[f + 1]; let dx = c[0] - a[0], dz = c[1] - a[1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
      const half = RIVER.w[f] * 0.82, y = RIVER.s[f] + 0.02; w.c = [0.35, dx * 1.8, dz * 1.8];
      const row = []; for (let k = 0; k <= NC; k++) { const o = (k / NC * 2 - 1) * half; row.push(w.vert(a[0] - dz * o + dx * 1.3, y, a[1] + dx * o + dz * 1.3, 0, 1, 0)); }
      for (let k = 0; k < NC; k++) w.quad(rows[f][k], row[k], row[k + 1], rows[f][k + 1]);
    }
    const river = { mesh: w.build({ name: 'river', cast: false }), absorb: [0.9, 0.33, 0.27], scatter: [0.026, 0.092, 0.078], scale: 1.1 };
    RND.queue.delete(river.mesh); waters.push(river);
  }
  // lake: a disc of cells
  {
    const w = new MB(); const R = LAKE.r + 4, st = 2, nx = Math.ceil(2 * R / st), ids = {};
    for (let j = 0; j <= nx; j++) for (let i = 0; i <= nx; i++) { const x = LAKE.x - R + i * st, z = LAKE.z - R + j * st; w.c = [Math.max(0, LAKE.y - groundH(x, z)), 0, 0]; ids[j * (nx + 1) + i] = w.vert(x, LAKE.y, z, 0, 1, 0); }
    for (let j = 0; j < nx; j++) for (let i = 0; i < nx; i++) { const x = LAKE.x - R + (i + 0.5) * st, z = LAKE.z - R + (j + 0.5) * st; if (Math.hypot(x - LAKE.x, z - LAKE.z) > R) continue; const a = j * (nx + 1) + i; w.quad(ids[a], ids[a + nx + 1], ids[a + nx + 2], ids[a + 1]); }
    const lake = { mesh: w.build({ name: 'lake', cast: false }), absorb: [0.95, 0.38, 0.27], scatter: [0.012, 0.064, 0.088], scale: 0.5 };
    RND.queue.delete(lake.mesh); waters.push(lake);
  }
  for (const wt of waters) { gl.bindVertexArray(wt.mesh.vao); for (let i = 5; i <= 9; i++) gl.disableVertexAttribArray(i); gl.vertexAttrib4f(9, 1, 1, 1, 1); }
  gl.bindVertexArray(null);
  SCENERY.waters = waters;
  // the waterfall: three ragged sheets of falling water from the lip to the pool, one in front of another
  const f = RIVER.falls, rp = RIVER.pts;
  const a = rp[f], c = rp[f + 1]; let dx = c[0] - a[0], dz = c[1] - a[1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
  const top = RIVER.s[f], bot = RIVER.s[f + 1], half = RIVER.w[f] * 0.85;
  const w = new MB();
  const rows = 22, cols = 18;
  for (let layer = 0; layer < 3; layer++) {
    const ids = []; w.c = [layer / 3, 0, 0];
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
      const t = j / rows, u = i / cols * 2 - 1, sx = u * half * (1 + t * 0.3) * (1 - layer * 0.12);
      const lump = (vnoise(u * 3.2 + layer * 7, t * 4) - 0.5) * 0.9 * t;
      const out = 1.2 + (2.4 + layer * 0.4) * t * t + layer * 0.28 + lump;     // the sheet bows out as it falls
      const x = a[0] - dz * sx + dx * out, z = a[1] + dx * sx + dz * out, y = lerp(top + 0.08, bot - 0.3, Math.pow(t, 1.25));
      ids.push(w.vert(x, y, z, dx, 0.2, dz, u, t));
    }
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const p = j * (cols + 1) + i; w.quad(ids[p], ids[p + 1], ids[p + cols + 2], ids[p + cols + 1]); }
  }
  SCENERY.fallsMesh = w.build({ name: 'falls', cast: false });
  RND.queue.delete(SCENERY.fallsMesh); RND.sheets.length = 0; RND.sheets.push(SCENERY.fallsMesh);
  gl.bindVertexArray(SCENERY.fallsMesh.vao); for (let i = 5; i <= 9; i++) gl.disableVertexAttribArray(i); gl.bindVertexArray(null);
  SCENERY.fallsTop = [a[0] + dx * 0.6, top, a[1] + dz * 0.6];
  SCENERY.fallsBottom = [a[0] + dx * 3.2, bot, a[1] + dz * 3.2];
  SCENERY.fallsDir = [dx, dz]; SCENERY.fallsHalf = half;
}

// ---------- the escarpment: a finely broken rock face laid over the coarse terrain step ----------
// jointed rock: each point belongs to the nearest of a jittered set of blocks; returns [block id, distance to the joint]
function rockCell(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y); let f1 = 9, f2 = 9, id = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const cx = xi + i, cy = yi + j, d = Math.hypot(x - cx - hash2(cx + 7, cy), y - cy - hash2(cx, cy + 13));
    if (d < f1) { f2 = f1; f1 = d; id = hash2(cx * 3 + 1, cy * 5 + 2); } else if (d < f2) f2 = d;
  }
  return [id, f2 - f1];
}
// height of the terrain mesh as drawn (its two triangles per cell), not the smooth walking surface
function meshH(x, z) {
  const fx = clamp((x + W.HALF) / W.CELL, 0, W.N - 1.001), fz = clamp((z + W.HALF) / W.CELL, 0, W.N - 1.001);
  const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
  const a = ter[gi(i, j)], b = ter[gi(i + 1, j)], c = ter[gi(i, j + 1)], d = ter[gi(i + 1, j + 1)];
  return v >= u ? a + v * (c - a) + u * (d - c) : a + u * (b - a) + v * (d - b);
}
function buildCliff() {
  const b = new MB(); b.par(0.92, 0, -4); b.u = -2;
  // subdivide just the steep terrain cells, so the face stays evenly meshed whichever way it turns
  const SX = 7, SZ = 22, seen = new Map();
  const vert = (gx, gz) => {
    const key = gx * 8192 + gz; let id = seen.get(key); if (id !== undefined) return id;
    const x = -W.HALF + gx * W.CELL / SX, z = -W.HALF + gz * W.CELL / SZ, y = meshH(x, z), n = groundN(x, z), hk = Math.exp(-((x / 75) ** 2));
    const k = smoothstep(0.2, 0.42, 1 - n[1]) * smoothstep(0.16, 0.4, hk);
    const u = x + z * 0.8, warp = vnoise(u * 0.21, y * 0.37) - 0.5;
    const [big, bigEdge] = rockCell((u + warp * 2.2) / 3.4, (y + warp * 1.3) / 2.1), [small, smallEdge] = rockCell(u / 1.15 + warp, y / 0.7);
    const joint = smoothstep(0.0, 0.16, bigEdge), joint2 = smoothstep(0.0, 0.2, smallEdge);
    // hold the rock back behind the falling water
    const fa = RIVER.pts[RIVER.falls], fb = RIVER.pts[RIVER.falls + 1], lat = Math.abs((x - fa[0]) * (fb[1] - fa[1]) - (z - fa[1]) * (fb[0] - fa[0])) / Math.hypot(fb[0] - fa[0], fb[1] - fa[1]);
    const lane = 0.15 + 0.85 * smoothstep(RIVER.w[RIVER.falls] * 0.9, RIVER.w[RIVER.falls] * 0.9 + 2.2, lat);
    // bedding planes: each layer juts out, then steps back sharply
    const bed = (y * 0.55 + vnoise(u * 0.07, y * 0.1) * 1.7) % 1, ledge = smoothstep(0.0, 0.8, bed) - smoothstep(0.86, 1.0, bed);
    // blocks fade into their joints so neighbours never step apart; the face always stays in front of the terrain
    const relief = ((big - 0.5) * 0.6 * joint + (small - 0.5) * 0.24 * joint2 + ledge * 0.34) * lane + joint * 0.18 + joint2 * 0.07;
    const d = Math.max(0.07, relief) * k - 0.3 * (1 - k);
    const stain = vnoise(u * 0.8, y * 0.07), band = vnoise(u * 0.04 + 9, y * 0.75), warm = vnoise(u * 0.05 + 9, y * 0.3);
    const t = (0.55 + band * 0.65 + (big - 0.5) * 0.3) * (0.74 + 0.26 * joint) * (0.72 + 0.56 * stain) * (0.8 + 0.28 * ledge);
    b.c = [t * (1 + warm * 0.2), t * (1 + warm * 0.07), t * (1 - warm * 0.07)];
    id = b.vert(x + n[0] * d, y + n[1] * d * 0.5 + (small - 0.5) * 0.18 * k, z + n[2] * d, n[0], n[1], n[2]);
    seen.set(key, id); return id;
  };
  for (let j = 0; j < W.N - 1; j++) for (let i = 0; i < W.N - 1; i++) {
    const x = -W.HALF + (i + 0.5) * W.CELL, z = -W.HALF + (j + 0.5) * W.CELL;
    if (Math.abs(x) > 105 || Math.abs(z - cliffZ(x)) > 12) continue;
    const a = ter[gi(i, j)], c = ter[gi(i + 1, j)], d = ter[gi(i, j + 1)], e = ter[gi(i + 1, j + 1)];
    if (Math.max(a, c, d, e) - Math.min(a, c, d, e) < 1.5) continue;
    for (let q = 0; q < SZ; q++) for (let p = 0; p < SX; p++) {
      const gx = i * SX + p, gz = j * SZ + q;
      b.quad(vert(gx, gz), vert(gx, gz + 1), vert(gx + 1, gz + 1), vert(gx + 1, gz));
    }
  }
  b.smooth(0, 0);
  const m = b.build({ name: 'cliff' }); m.isStatic = true; glPush(m, m4(), 0.9, 0.88, 0.84, 1);
}
// conifers up the valley walls, so the rim reads as forested mountainside instead of a green ramp
function buildRimForest() {
  const rnd = mulberry32(909), M = new Float32Array(16);
  for (let gz = -W.HALF + 2; gz < W.HALF - 1; gz += 4.2) for (let gx = -W.HALF + 2; gx < W.HALF - 1; gx += 4.2) {
    const x = gx + (rnd() - 0.5) * 5.2, z = gz + (rnd() - 0.5) * 5.2, edge = Math.max(Math.abs(x), Math.abs(z));
    const roll = rnd(), kind = rnd(), s = 0.5 + rnd() * rnd() * 1.4, yaw = rnd() * TAU, v = 0.62 + rnd() * 0.45;
    if (edge < 147 || edge > 179 || roll > 0.42 + smoothstep(149, 162, edge) * 0.5 - (1 - fbm(x * 0.06, z * 0.06)) * 0.25) continue;
    const [ri, rd] = riverNear(x, z); if (rd < RIVER.w[ri] + 4) continue;
    const T = TREE[kind < 0.82 ? 'pine' : 'pine2'];
    m4basis(M, r3Y(yaw), x, groundH(x, z) - 0.5, z, s, s * 1.05, s);
    const shadow = edge < 162;
    scatterAdd(T.far[0], M, [1, 1, 1], { shadow, name: 'rim' });
    scatterAdd(T.far[1], M, [v * 0.92, v, v * 1.02], { shadow, name: 'rim' });
  }
}
// snow-streaked ranges beyond the valley walls
function buildRanges() {
  const b = new MB(); b.par(0.95, 0, -10);
  const NA = 520, NR = 36, P = [];
  const ridged = (x, y) => { let s = 0, a = 0.5; for (let o = 0; o < 5; o++) { const v = 1 - Math.abs(vnoise(x, y) * 2 - 1); s += a * v * v; x *= 2.07; y *= 2.07; a *= 0.52; } return s; };
  for (let i = 0; i <= NA; i++) {
    const a = i / NA * TAU, ca = Math.cos(a), sa = Math.sin(a), inner = 178 / Math.max(Math.abs(ca), Math.abs(sa)), outer = 520;
    const h0 = natH(clamp(ca * inner, -180, 180), clamp(sa * inner, -180, 180)) - 2;
    const wx = Math.cos(a) * 3.1, wz = Math.sin(a) * 3.1;
    const peak = 52 + 62 * Math.pow(fbm(wx * 1.4 + 5, wz * 1.4 + 2), 1.5) * 1.7 + 14 * vnoise(wx * 6, wz * 6);
    const north = 1 + 0.35 * Math.max(0, -sa);
    for (let j = 0; j <= NR; j++) {
      const t = j / NR, r = lerp(inner, outer, Math.pow(t, 1.25));
      const x = ca * r, z = sa * r;
      const rise = Math.sin(Math.min(1, t * 1.55) * Math.PI / 2), fall = 1 - smoothstep(0.66, 1, t) * 0.85;
      const crag = (fbm(x * 0.019, z * 0.019, 4) - 0.47) * 40 * Math.min(1, t * 3) + (ridged(x * 0.016 + 31, z * 0.016 + 5) - 0.45) * 46 * smoothstep(0.08, 0.45, t);
      const y = j === 0 ? h0 : (h0 + (peak * north - h0) * rise + crag) * fall;
      P.push([x, y, z]);
    }
  }
  const at = (i, j) => P[i * (NR + 1) + j];
  const ids = [];
  for (let i = 0; i <= NA; i++) for (let j = 0; j <= NR; j++) {
    const l = at((i + NA - 1) % NA, j), r = at((i + 1) % NA, j), d = at(i, Math.max(0, j - 1)), u = at(i, Math.min(NR, j + 1));
    let n = v3norm(v3cross(v3add(r, l, -1), v3add(u, d, -1))); if (n[1] < 0) n = [-n[0], -n[1], -n[2]];
    ids.push(b.vert(...at(i, j), ...n));
  }
  for (let i = 0; i < NA; i++) for (let j = 0; j < NR; j++) { const p = i * (NR + 1) + j, q = p + NR + 1; b.quad(ids[p], ids[p + 1], ids[q + 1], ids[q]); }
  const m = b.build({ name: 'ranges', cast: false }); m.isStatic = true; glPush(m, m4());
}

// ---------- grass tufts: a field of swaying clumps around the camera, rebuilt as it moves ----------
const GRASS = { cell: -1e9, cz: -1e9, mesh: null, spacing: 0.64, radius: 32, data: new Float32Array(ISTRIDE * 9000), n: 0 };
function buildGrassField() { GRASS.mesh = MESH.grass; GRASS.mesh.isStatic = true; }
function grassUpdate(cx, cz) {
  const sp = GRASS.spacing * (SET.quality === 0 ? 1.7 : SET.quality === 1 ? 1.2 : 1), R = GRASS.radius * (SET.quality === 0 ? 0.6 : SET.quality === 1 ? 0.85 : 1);
  const kx = Math.round(cx / 3), kz = Math.round(cz / 3);
  if (kx !== GRASS.cell || kz !== GRASS.cz || GRASS.sp !== sp) {
    GRASS.cell = kx; GRASS.cz = kz; GRASS.sp = sp; GRASS.n = 0;
    const M = new Float32Array(16);
    const i0 = Math.floor((cx - R) / sp), i1 = Math.ceil((cx + R) / sp), j0 = Math.floor((cz - R) / sp), j1 = Math.ceil((cz + R) / sp);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const hsh = hash2(i * 3 + 11, j * 7 + 5); if (hsh < 0.08) continue;
      const x = (i + hash2(i, j + 99)) * sp, z = (j + hash2(i + 77, j)) * sp;
      const d = Math.hypot(x - cx, z - cz); if (d > R) continue;
      if (d > R * 0.55 && hash2(i + 31, j + 57) < (d / R - 0.55) * 1.7) continue;   // thin out with distance
      if (Math.abs(x) > W.HALF - 4 || Math.abs(z) > W.HALF - 4) continue;
      const g = groundH(x, z), wh = waterH(x, z); if (wh > g - 0.12) continue;
      if (groundN(x, z)[1] < 0.86) continue;
      const td = trailDistFast(x, z); if (td < 1.25 + hsh * 0.6) continue;
      const dens = fbm(x * 0.05 + 40, z * 0.05); if (hsh < 0.08 + (1 - dens) * 0.32) continue;
      const lush = vnoise(x * 0.11 + 8, z * 0.11), fade = smoothstep(R, R * 0.8, d);
      const s = (0.55 + hash2(i + 5, j + 9) * 0.5) * (0.35 + 0.65 * fade) * smoothstep(1.2, 2.6, td + 0.4);
      const sh = 0.82 + hash2(j, i) * 0.3, dry = vnoise(x * 0.047 + 3, z * 0.047);
      m4basis(M, r3Y(hsh * 40), x, g - 0.02, z, s * 1.3, s * (0.65 + lush * 0.65), s * 1.3);
      if ((GRASS.n + 1) * ISTRIDE > GRASS.data.length) break;
      const o = GRASS.n++ * ISTRIDE; GRASS.data.set(M, o);
      GRASS.data[o + 16] = sh * (0.9 + dry * 0.4); GRASS.data[o + 17] = sh; GRASS.data[o + 18] = sh * (1.05 - dry * 0.35); GRASS.data[o + 19] = 1;
    }
  }
  // keep only the clumps in front of the lens
  const q = RND.queue.get(GRASS.mesh); q.n = 0; q.uploaded = false;
  if (q.arr.length < GRASS.n * ISTRIDE) q.arr = new Float32Array(GRASS.data.length);
  const fl = Math.hypot(RND.fwd[0], RND.fwd[2]) || 1, fx = RND.fwd[0] / fl, fz = RND.fwd[2] / fl, ex = RND.cam[0], ez = RND.cam[2];
  const spread = RND.fwd[1] < -0.75 ? -1 : 0.28;
  for (let i = 0; i < GRASS.n; i++) {
    const o = i * ISTRIDE, dx = GRASS.data[o + 12] - ex, dz = GRASS.data[o + 14] - ez, d = Math.hypot(dx, dz);
    if (d > 4 && (dx * fx + dz * fz) < d * spread) continue;
    q.arr.set(GRASS.data.subarray(o, o + ISTRIDE), q.n++ * ISTRIDE);
  }
}
// trails as a coarse lookup grid so grass placement stays cheap
let TRAILGRID = null;
function trailDistFast(x, z) {
  if (!TRAILGRID) { TRAILGRID = new Float32Array(W.N * W.N); for (let j = 0; j < W.N; j++) for (let i = 0; i < W.N; i++) TRAILGRID[gi(i, j)] = Math.min(9, trailDist(-W.HALF + i * W.CELL, -W.HALF + j * W.CELL)); }
  const fx = clamp((x + W.HALF) / W.CELL, 0, W.N - 1.001), fz = clamp((z + W.HALF) / W.CELL, 0, W.N - 1.001), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
  return lerp(lerp(TRAILGRID[gi(i, j)], TRAILGRID[gi(i + 1, j)], u), lerp(TRAILGRID[gi(i, j + 1)], TRAILGRID[gi(i + 1, j + 1)], u), v);
}

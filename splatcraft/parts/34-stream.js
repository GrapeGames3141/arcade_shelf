/* =========================================================================
   Loading the land around the player: jobs for the background workers, and
   what comes back goes to the card.
   ========================================================================= */
const ST = { ws: [], ep: 0, R: 10, L0: 4, L1: 4, far: new Map(), farReq: new Set(), colReq: new Set(), meshIn: 0, colIn: 0, inbox: [], off: [], offR: 0, maskDirty: true, sync: false, tris: 0, paints: [], ready: 0, map: new Map(), mapReq: new Set(), jobsDone: 0 };
function startWorkers() {
  const n = clamp((navigator.hardwareConcurrency || 4) - 1, 1, 4), src = document.getElementById('sc-core');
  try { const url = URL.createObjectURL(new Blob([src.textContent], { type: 'text/javascript' })); for (let i = 0; i < n; i++) { const w = new Worker(url); w.busy = 0; w.onmessage = e => { w.busy--; ST.inbox.push(e.data); }; w.onerror = e => { console.warn('worker failed, working without it: ' + (e.message || '')); dropWorkers(); }; ST.ws.push(w); } } catch (e) { console.warn('no workers here: ' + e.message); ST.ws = []; }
  ST.sync = !ST.ws.length;
}
function dropWorkers() { for (const w of ST.ws) try { w.terminate(); } catch (e) { /* gone already */ } ST.ws = []; ST.sync = true; ST.colReq.clear(); ST.farReq.clear(); ST.mapReq.clear(); ST.colIn = ST.meshIn = 0; for (const c of WORLD.cols.values()) if (c.asked) { c.want |= c.asked; c.asked = 0; } if (TEX.left > 0) { ST.paints = PAINTS.map((_, k) => k).slice(PAINTS.length - TEX.left); } }
function post(m, tr) { m.ep = ST.ep; if (ST.sync) { const [a] = workerJob(WORLD.gen, m); a.ep = m.ep; ST.inbox.push(a); return; } let w = ST.ws[0]; for (const q of ST.ws) if (q.busy < w.busy) w = q; w.busy++; w.postMessage(m, tr || []); }
function streamWorld(seed) {                             // a new world: forget everything
  ST.ep++; for (const c of [...WORLD.cols.values()]) freeCol(c); WORLD.cols.clear(); GRID.fill(null); WORLD.dirty.clear(); WORLD.late.clear(); WORLD.lightDirty.clear(); WORLD.waterDirty.clear(); WORLD.flow.clear(); WORLD.si = null;
  for (const t of ST.far.values()) freeFar(t); ST.far.clear(); ST.farReq.clear(); ST.colReq.clear(); ST.map.clear(); ST.mapReq.clear(); ST.colIn = ST.meshIn = 0; ST.inbox.length = 0; ST.maskDirty = true; ST.ready = 0;
  WORLD.seed = seed; WORLD.gen = makeGen(seed); meshChunk.si = null; for (const w of ST.ws) { w.busy = 0; w.postMessage({ t: 'init', seed }); }
}
function freeSec(m) { if (!m) return; for (const k of ['vb', 'ib', 'gb', 'db']) if (m[k]) gl.deleteBuffer(m[k]); for (const k of ['va', 'ga', 'da', 'sa']) if (m[k]) gl.deleteVertexArray(m[k]); }
function freeCol(c) { clearLight(c); for (const m of c.mesh) freeSec(m); c.mesh.fill(null); if (c.wm) { gl.deleteBuffer(c.wm.vb); gl.deleteBuffer(c.wm.ib); gl.deleteVertexArray(c.wm.va); c.wm = null; } }
function freeFar(t) { gl.deleteBuffer(t.vb); gl.deleteVertexArray(t.va); }

let grassVB = null, grassIB = null, grassN = 0, farIB = null, farN = 0;
function streamInit() {
  /* a clump: four blades, each a strip of seven corners; x = blade*2 + side, y = height */
  const v = [], ix = []; for (let b = 0; b < 4; b++) { const o = v.length / 2; for (const t of [0, .34, .68]) v.push(b * 2, t, b * 2 + 1, t); v.push(b * 2 + .5, 1); for (let k = 0; k < 2; k++) { const a = o + k * 2; ix.push(a, a + 1, a + 3, a, a + 3, a + 2); } ix.push(o + 4, o + 5, o + 6); }
  grassVB = mkBuf(new Float32Array(v)); grassIB = mkBuf(new Uint16Array(ix), gl.ELEMENT_ARRAY_BUFFER); grassN = ix.length;
  const f = []; for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) { const a = z * 17 + x; f.push(a, a + 17, a + 1, a + 1, a + 17, a + 18); } farIB = mkBuf(new Uint16Array(f), gl.ELEMENT_ARRAY_BUFFER); farN = f.length;
}
const AT_LAND = [[0, 4, 5123, true, 0], [1, 4, 5120, true, 8], [2, 4, 5121, true, 12], [3, 4, 5121, true, 16], [4, 4, 5121, true, 20]];
function gotMesh(m) {
  ST.meshIn--; const c = colAt(m.cx, m.cz); if (!c) return; c.asked &= ~(1 << m.sy); if (m.v !== c.vers[m.sy]) return; const o = c.mesh[m.sy]; c.done |= 1 << m.sy;
  const r = m.r; if (!r) { freeSec(o); c.mesh[m.sy] = null; colReady(c); return; }
  const s = { ni: r.ni, box: r.box, gn: r.gn, dn: r.dn, sy: m.sy, org: [c.cx * CW, YMIN + m.sy * CW, c.cz * CW] };
  s.vb = mkBuf(r.vb); s.ib = mkBuf(r.ib, gl.ELEMENT_ARRAY_BUFFER); s.va = mkVao([{ buf: s.vb, stride: 24, at: AT_LAND }], s.ib);
  if (r.gb.byteLength) { s.gb = mkBuf(r.gb); s.ga = mkVao([{ buf: grassVB, stride: 8, at: [[0, 2, gl.FLOAT, false, 0]] }, { buf: s.gb, stride: 16, div: 1, at: [[1, 4, gl.UNSIGNED_SHORT, true, 0], [2, 4, gl.BYTE, true, 8], [3, 4, gl.UNSIGNED_BYTE, true, 12]] }], grassIB); }
  if (r.db.byteLength) { s.db = mkBuf(r.db); s.da = mkVao([{ buf: s.db, stride: 20, div: 1, at: [[0, 4, gl.UNSIGNED_SHORT, true, 0], [1, 4, gl.BYTE, true, 8], [2, 4, gl.UNSIGNED_BYTE, true, 12], [3, 4, gl.UNSIGNED_BYTE, true, 16]] }]); }
  freeSec(o); c.mesh[m.sy] = s; colReady(c);
}
function colReady(c) { if (!c.ready && c.done === 0xFFFF) { c.ready = true; ST.ready++; ST.maskDirty = true; WORLD.waterDirty.add(c); } }
function gotFar(r) { ST.farReq.delete(r.lv + ',' + r.tx + ',' + r.tz); const t = { lv: r.lv, tx: r.tx, tz: r.tz, y0: r.y0, y1: r.y1, trees: r.trees, vb: mkBuf(r.vb) }; t.va = mkVao([{ buf: t.vb, stride: 20, at: [[0, 3, gl.FLOAT, false, 0], [1, 4, gl.BYTE, true, 12], [2, 4, gl.UNSIGNED_BYTE, true, 16]] }], farIB); const k = r.lv + ',' + r.tx + ',' + r.tz, o = ST.far.get(k); if (o) freeFar(o); ST.far.set(k, t); ST.farTrees = true; }

/* water in one column: flat tops with eased corners, and falling sheets at the edges */
function buildWater(c) {
  const V = [], I = [], X = c.cx * 8, Z = c.cz * 8; let n = 0; const W = (x, y, z) => { const e = (x >> 3) === c.cx && (z >> 3) === c.cz ? c : colAt(x >> 3, z >> 3); return e && y >= 0 && y < YH ? e.W[(y * 8 + (z & 7)) * 8 + (x & 7)] : 0; }, op = (x, y, z) => { const e = colAt(x >> 3, z >> 3); return e && (e.O[(y * 8 + (z & 7)) * 8 + (x & 7)] & 1); };
  const hgt = (x, y, z) => { let s = 0, k = 0; for (let q = 0; q < 4; q++) { const ax = x - (q & 1), az = z - (q >> 1), w = W(ax, y, az); if (!w) continue; if (W(ax, y + 1, az)) return 1; const l = (w & 15) >= 8 ? 1 : (w & 15) / 8.5; s += l; k++; } return k ? s / k : -1; };
  /* natural shallows: land just under the water line, too high for its cell to count as water */
  const YS = SEA - 1 - YMIN, low = (x, z) => { const e = colAt(x >> 3, z >> 3); return e && e.H[(z & 7) * 34 + (x & 7) * 2] < .6 && getS(x * 2, (YS + 1) * 2, z * 2) < 128; };
  let y0 = YH, y1 = -1; for (let i = 0; i < LN_; i++) if (c.W[i]) { const y = i >> 6; if (y < y0) y0 = y; if (y > y1) y1 = y; } for (let k = 0; k < 4; k++) { const e = colAt(c.cx + (k === 0 ? 1 : k === 1 ? -1 : 0), c.cz + (k === 2 ? 1 : k === 3 ? -1 : 0)); if (e) { if (e.wy0 < y0) y0 = e.wy0; if (e.wy1 > y1) y1 = e.wy1; } } for (let i = 0; i < 289; i++) if (c.H[i] < .6) { if (YS < y0) y0 = YS; if (YS > y1) y1 = YS; break; } c.wy0 = y0; c.wy1 = y1;
  for (let y = y0; y <= y1; y++) for (let z = Z; z < Z + 8; z++) for (let x = X; x < X + 8; x++) {
    let w = W(x, y, z), wet = w > 0; if (wet && W(x, y + 1, z)) wet = false; let edge = false;
    if (!w) { for (let k = 0; k < 8 && !edge; k++) { const a = [1, -1, 0, 0, 1, 1, -1, -1][k], b = [0, 0, 1, -1, 1, -1, 1, -1][k], q = W(x + a, y, z + b); if (q && !W(x + a, y + 1, z + b) && !op(x, y, z)) { edge = true; w = q; } } if (!edge && y === YS && !op(x, y, z) && !W(x, y + 1, z) && (low(x, z) || low(x + 1, z) || low(x, z + 1) || low(x + 1, z + 1))) { edge = true; w = 8; } }
    const lava = w >= 16 ? 127 : 0;
    if (wet || edge) {
      const h = [hgt(x, y, z), hgt(x + 1, y, z), hgt(x, y, z + 1), hgt(x + 1, y, z + 1)]; if (edge) { const t = Math.max(h[0], h[1], h[2], h[3]), L = t < 0 ? 1 : t; for (let k = 0; k < 4; k++) if (h[k] < 0) h[k] = L; }      /* over the bank it runs on level: tilted, it drew white shards along every shore */
      const fx = clamp((h[0] + h[2] - h[1] - h[3]) * .8, -1, 1), fz = clamp((h[0] + h[1] - h[2] - h[3]) * .8, -1, 1);
      for (let k = 0; k < 4; k++) V.push(x + (k & 1), YMIN + y + h[k], z + (k >> 1), fx, fz, 0, lava ? 1 : 0); I.push(n, n + 2, n + 1, n + 1, n + 2, n + 3); n += 4;
    }
    if (w && !edge) for (let k = 0; k < 4; k++) { const D = [[1, 0], [-1, 0], [0, 1], [0, -1]][k], ax = x + D[0], az = z + D[1]; if (W(ax, y, az) || !op(ax, y, az)) continue; const A = k === 0 ? [x + 1, z] : k === 1 ? [x, z] : k === 2 ? [x, z + 1] : [x, z], B = k === 0 ? [x + 1, z + 1] : k === 1 ? [x, z + 1] : k === 2 ? [x + 1, z + 1] : [x + 1, z], ha = W(x, y + 1, z) ? 1 : hgt(A[0], y, A[1]), hb = W(x, y + 1, z) ? 1 : hgt(B[0], y, B[1]); V.push(A[0], YMIN + y, A[1], D[0], D[1], 1, lava ? 1 : 0, B[0], YMIN + y, B[1], D[0], D[1], 1, lava ? 1 : 0, A[0], YMIN + y + ha, A[1], D[0], D[1], 1, lava ? 1 : 0, B[0], YMIN + y + hb, B[1], D[0], D[1], 1, lava ? 1 : 0); I.push(n, n + 1, n + 2, n + 2, n + 1, n + 3); n += 4; }
  }
  if (c.wm) { gl.deleteBuffer(c.wm.vb); gl.deleteBuffer(c.wm.ib); gl.deleteVertexArray(c.wm.va); c.wm = null; } if (!n) return;
  const wm = { n: I.length, vb: mkBuf(new Float32Array(V)), ib: mkBuf(n < 65536 ? new Uint16Array(I) : new Uint32Array(I), gl.ELEMENT_ARRAY_BUFFER), t: n < 65536 ? gl.UNSIGNED_SHORT : gl.UNSIGNED_INT, y0: YMIN + y0, y1: YMIN + y1 + 1 }; wm.va = mkVao([{ buf: wm.vb, stride: 28, at: [[0, 3, gl.FLOAT, false, 0], [1, 4, gl.FLOAT, false, 12]] }], wm.ib); c.wm = wm;
}
function askMesh(c, sy, now) {                            // now = on this thread, this frame
  const p = padCube(c.cx, sy, c.cz); c.vers[sy] = (c.vers[sy] + 1) & 0xFFFF; c.want &= ~(1 << sy); ST.meshIn++; c.asked |= 1 << sy;
  if (!p) { gotMesh({ cx: c.cx, sy, cz: c.cz, v: c.vers[sy], r: null }); return; }
  if (now) { gotMesh({ cx: c.cx, sy, cz: c.cz, v: c.vers[sy], r: meshChunk(p[0], p[1], c.cx, sy, c.cz, WORLD.gen) }); return; }
  post({ t: 'mesh', cx: c.cx, sy, cz: c.cz, v: c.vers[sy], P: p[0], Q: p[1] }, [p[0].buffer, p[1].buffer]);
}
function streamTick(px, pz, ms) {
  const t0 = performance.now(), left = () => ms - (performance.now() - t0), pcx = Math.floor(px / CW), pcz = Math.floor(pz / CW), R = ST.R;
  if (ST.offR !== R) { ST.offR = R; ST.off = []; for (let z = -R - 2; z <= R + 2; z++) for (let x = -R - 2; x <= R + 2; x++) { const d = hyp2(x, z); if (d <= R + 1.6) ST.off.push([x, z, d]); } ST.off.sort((a, b) => a[2] - b[2]); }
  /* answers */
  let k = 0; while (k < ST.inbox.length && (left() > 0 || k < 2)) { const m = ST.inbox[k++]; if (m.t === 'paint') { putPaint(m.k, m.d); continue; } if (m.ep !== ST.ep) continue; ST.jobsDone++; if (m.t === 'col') { ST.colIn--; const q = colKey(m.c.cx, m.c.cz); ST.colReq.delete(q); if (!colAt(m.c.cx, m.c.cz) && hyp2(m.c.cx - pcx, m.c.cz - pcz) < R + 4) addColumn(m.c).done = 0; } else if (m.t === 'mesh') gotMesh(m); else if (m.t === 'far') gotFar(m.r); else if (m.t === 'map') { ST.mapReq.delete(m.tx + ',' + m.tz); ST.map.set(m.tx + ',' + m.tz, m.d); ST.mapNew = true; } else if (m.t === 'err') console.error('worker ' + m.job + ': ' + m.msg); }
  if (k) ST.inbox.splice(0, k);
  if (ST.sync && ST.paints.length && left() > 0) { const q = ST.paints.shift(); putPaint(q, paintLayer(q, TEX.N)); return; }
  /* land the player just changed is redrawn first */
  if (WORLD.dirty.size) { const L = [...WORLD.dirty]; WORLD.dirty.clear(); for (const q of L) { const c = WORLD.cols.get(Math.floor(q / 16)); if (c && c.lit) { const sy = q % 16; if (hyp2(c.cx * 8 + 4 - px, c.cz * 8 + 4 - pz) < 14 && (left() > -8)) askMesh(c, sy, true); else askMesh(c, sy, false); } else if (c) c.want |= 1 << (q % 16); } }
  /* throw away what is far behind */
  if (ST.lx !== pcx || ST.lz !== pcz) { ST.lx = pcx; ST.lz = pcz; for (const c of [...WORLD.cols.values()]) if (hyp2(c.cx - pcx, c.cz - pcz) > R + 3.2) { freeCol(c); dropColumn(c); if (c.ready) ST.ready--; ST.maskDirty = true; } lightRange(px, pz); farTick(px, pz, true); }
  const nw = Math.max(1, ST.ws.length), maxC = ST.sync ? 1 : nw * 3, maxM = ST.sync ? 2 : nw * 5; let lit = 0;
  for (const [ox, oz, d] of ST.off) {
    const cx = pcx + ox, cz = pcz + oz, c = colAt(cx, cz);
    if (!c) { const q = colKey(cx, cz); if (ST.colIn < maxC && !ST.colReq.has(q) && (!ST.sync || left() > 0)) { ST.colReq.add(q); ST.colIn++; post({ t: 'col', cx, cz }); } continue; }
    if (d > R + .6) continue;
    if (!c.lit) { if (left() > 0 || lit < 1) { if (around(cx, cz)) { lightColumn(c); lit++; } } continue; }
    if (c.want && ST.meshIn < maxM && left() > 0 && around(cx, cz)) for (let s = 15; s >= 0 && ST.meshIn < maxM; s--) if (c.want & (1 << s)) askMesh(c, s, false);
  }
  if (WORLD.late.size && ST.meshIn < maxM && left() > 0) { let n = 0; for (const q of WORLD.late) { WORLD.late.delete(q); const c = WORLD.cols.get(Math.floor(q / 16)); if (c && c.lit) askMesh(c, q % 16, false); if (++n > 3) break; } }
  if (WORLD.waterDirty.size && left() > 0) { let n = 0; for (const c of WORLD.waterDirty) { WORLD.waterDirty.delete(c); if (WORLD.cols.get(c.key) === c) buildWater(c); if (++n > 6 || left() < 0) break; } }
  farTick(px, pz, false); if (ST.maskDirty) sendMask();
}
function farTick(px, pz, moved) {
  if (moved) for (const [k, t] of ST.far) { const s = t.lv ? 256 : 64, r = (t.lv ? ST.L1 : ST.L0) + 1.5; if (Math.abs((t.tx + .5) * s - px) > r * s || Math.abs((t.tz + .5) * s - pz) > r * s) { freeFar(t); ST.far.delete(k); ST.farTrees = true; } }
  if (ST.farReq.size > (ST.sync ? 0 : 4)) return;
  for (const lv of [0, 1]) { const s = lv ? 256 : 64, r = lv ? ST.L1 : ST.L0, tx = Math.floor(px / s), tz = Math.floor(pz / s); for (let q = 0; q <= r; q++) for (let z = -q; z <= q; z++) for (let x = -q; x <= q; x++) { if (Math.max(Math.abs(x), Math.abs(z)) !== q) continue; const k = lv + ',' + (tx + x) + ',' + (tz + z); if (ST.far.has(k) || ST.farReq.has(k)) continue; ST.farReq.add(k); post({ t: 'far', lv, tx: tx + x, tz: tz + z }); if (ST.farReq.size > (ST.sync ? 0 : 6)) return; } }
}
const MASK = new Uint8Array(16384);
function sendMask() { ST.maskDirty = false; ST.farTrees = true; MASK.fill(0); for (const c of WORLD.cols.values()) { if (!c.ready) continue; let all = true; for (let k = 0; k < 4 && all; k++) { const e = colAt(c.cx + (k === 0 ? 1 : k === 1 ? -1 : 0), c.cz + (k === 2 ? 1 : k === 3 ? -1 : 0)); all = !!(e && e.ready); } if (all) MASK[(c.cz & 127) << 7 | (c.cx & 127)] = 255; c.inn = all; } gl.activeTexture(gl.TEXTURE0 + UNIT_.uMask); gl.bindTexture(gl.TEXTURE_2D, TEX.mask); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 128, 128, gl.RED, gl.UNSIGNED_BYTE, MASK); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); }

/* =========================================================================
   Core part 6: what a background worker does. The page starts workers from
   the text of this same script, so there is nothing extra to load.
   ========================================================================= */
function workerJob(G, m) {                               // one job in, [answer, buffers to hand over] out
  switch (m.t) {
    case 'col': { const c = G.column(m.cx, m.cz); return [{ t: 'col', c }, [c.S.buffer, c.M.buffer, c.W.buffer, c.H.buffer, c.props.buffer]]; }
    case 'mesh': { const r = meshChunk(m.P, m.Q, m.cx, m.sy, m.cz, G); return [{ t: 'mesh', cx: m.cx, sy: m.sy, cz: m.cz, v: m.v, r }, r ? [r.vb, r.ib, r.gb, r.db] : []]; }
    case 'far': { const r = farTile(G, m.lv, m.tx, m.tz); return [{ t: 'far', r }, [r.vb, r.trees.buffer]]; }
    case 'paint': { const d = paintLayer(m.k, m.N); return [{ t: 'paint', k: m.k, d }, [d.buffer]]; }
    case 'map': { const d = mapTile(G, m.tx, m.tz); return [{ t: 'map', tx: m.tx, tz: m.tz, d }, [d.buffer]]; }
  }
  return [{ t: 'none' }, []];
}
/* 64 x 64 dots of the parchment map, one dot = 4 m; alpha 255 */
const MAPT = 64, MAPS = 4;
function mapTile(G, tx, tz) {
  const o = G.mkInfo(), out = new Uint8ClampedArray(MAPT * MAPT * 4), n = MAPT + 1, H = new Float32Array(n * n), T = [0, 0, 0, 0], B = new Uint8Array(n * n), RV = new Float32Array(n * n), WF = [];
  for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) { G.surface((tx * MAPT + x) * MAPS, (tz * MAPT + z) * MAPS, o); const i = z * n + x; H[i] = o.h; B[i] = o.b; RV[i] = o.riv; WF.push(Array.from(o.w)); }
  for (let z = 0; z < MAPT; z++) for (let x = 0; x < MAPT; x++) {
    const i = z * n + x, h = H[i], sx = (H[i + 1] - h) / MAPS, sz = (H[i + n] - h) / MAPS, wx = (tx * MAPT + x) * MAPS, wz = (tz * MAPT + z) * MAPS; o.h = h; o.riv = RV[i]; for (let k = 0; k < NB; k++) o.w[k] = WF[i][k]; const m = G.topMat(o, hyp2(sx, sz), wx, wz); let c;
    if (h < 0) { const q = Math.min(1, -h / 6); c = [lerp(.46, .25, q), lerp(.62, .42, q), lerp(.66, .54, q)]; } else { if (m === MT.SOIL) { G.tint(wx, wz, T); c = [T[0], T[1], T[2]]; if (o.w[BIO.FOREST] > .5) c = [c[0] * .72, c[1] * .80, c[2] * .8]; } else c = MATS[m].col; const s = clamp(1 - (sx * .8 + sz * .6) * .9, .55, 1.45), lv = Math.floor(h / 6), e = H[i + 1] >= 0 && Math.floor(H[i + 1] / 6) !== lv || H[i + n] >= 0 && Math.floor(H[i + n] / 6) !== lv ? .84 : 1; c = [c[0] * s * e, c[1] * s * e, c[2] * s * e]; c = [lerp(c[0], .80, .26), lerp(c[1], .72, .26), lerp(c[2], .55, .26)]; }
    const p = (z * MAPT + x) * 4; out[p] = c[0] * 255; out[p + 1] = c[1] * 255; out[p + 2] = c[2] * 255; out[p + 3] = 255;
  }
  return out;
}
if (typeof WorkerGlobalScope !== 'undefined' && typeof self !== 'undefined' && self instanceof WorkerGlobalScope) {
  let G = null; self.onmessage = e => { const m = e.data; if (m.t === 'init') { G = makeGen(m.seed); return; } try { const [a, b] = workerJob(G, m); a.ep = m.ep; self.postMessage(a, b); } catch (err) { self.postMessage({ t: 'err', ep: m.ep, job: m.t, msg: String(err && err.stack || err) }); } };
}

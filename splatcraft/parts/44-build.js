/* =========================================================================
   Rules, part 3: building. Crisp pieces that snap together, and free shapes
   made of the land itself.
   ========================================================================= */
const PGRID = new Map(), NOP = [];
function piecesNear(x, z, r) { if (!G || !G.pieces.size) return NOP; const cx = Math.floor(x / CW), cz = Math.floor(z / CW), out = []; const R = r || 1; for (let j = cz - R; j <= cz + R; j++) for (let i = cx - R; i <= cx + R; i++) { const L = PGRID.get(colKey(i, j)); if (L) for (const p of L) out.push(p); } return out; }
function boxesOf(d, x, y, z, yaw) {
  const c = Math.cos(yaw), s = Math.sin(yaw), tw = v => [v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c]; return d.box.map(([a, b, e, h0, h1, h2, tilt]) => { const t = tilt || 0, ct = Math.cos(t), st = Math.sin(t), q = tw([a, b, e]); return { c: [x + q[0], y + q[1], z + q[2]], h: [h0, h1, h2], ax: [tw([1, 0, 0]), tw([0, ct, -st]), tw([0, st, ct])], R: hyp3(h0, h1, h2) }; });
}
const turnP = (v, yaw) => { const c = Math.cos(yaw), s = Math.sin(yaw); return [v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c]; };
function markPiece(p, on) {                              // light and walking creatures see pieces through the block grid
  if (p.open || p.marked === on) return; p.marked = on; for (const b of p.boxes) { const e = [0, 0, 0]; for (let k = 0; k < 3; k++) for (let q = 0; q < 3; q++) e[q] += Math.abs(b.ax[k][q]) * b.h[k]; const pad = .26; markBlock(b.c[0] - e[0] - pad, b.c[1] - e[1] - pad, b.c[2] - e[2] - pad, b.c[0] + e[0] + pad, b.c[1] + e[1] + pad, b.c[2] + e[2] + pad, (x, y, z) => { const v = [x - b.c[0], y - b.c[1], z - b.c[2]]; for (let k = 0; k < 3; k++) if (Math.abs(vdot(v, b.ax[k])) > b.h[k] + .25) return false; return true; }, on); }
}
function addPiece(key, x, y, z, yaw, o) {
  const d = PIECES[key]; if (!d) return null; const p = Object.assign({ id: G.nextId++, d, key, x, y, z, yaw, open: false, t0: G.day }, o); p.boxes = boxesOf(d, x, y, z, yaw); const q = turnP([0, 0, 0], yaw), cx = Math.floor(x / CW), cz = Math.floor(z / CW), k = colKey(cx, cz); p.gk = k; let L = PGRID.get(k); if (!L) PGRID.set(k, L = []); L.push(p); G.pieces.set(p.id, p);
  if (d.at) G.stations.push(p); if (d.chest && !p.items) p.items = new Array(d.chest).fill(null); if (d.lamp && !(d.at === 'fire' && p.out)) p.lk = lampOn(x + (p.wall ? Math.sin(yaw) * .62 : 0), y + d.lamp[2], z + (p.wall ? Math.cos(yaw) * .62 : 0), d.lamp[0], d.lamp[1], p.id); if (colOf(x, z)) { markPiece(p, true); clearUnder(p); } G.pver++; return p;
}
/* small plants and stones where a piece now stands are taken up, so no bush grows through a floor */
function clearUnder(p) {
  const R = p.d.r + 1; for (let cz = Math.floor((p.z - R) / CW); cz <= Math.floor((p.z + R) / CW); cz++) for (let cx = Math.floor((p.x - R) / CW); cx <= Math.floor((p.x + R) / CW); cx++) {
    const c = colAt(cx, cz); if (!c || !c.np) continue; for (let k = 0, i = 0; k < c.np; k++, i += 8) { if (c.off[k] === 1) continue; const H = HARVEST[c.props[i + 3]]; if (!H || H.tool) continue; const x = c.props[i], y = c.props[i + 1], z = c.props[i + 2];
      for (const b of p.d.box) { const q = turnP([x - p.x, 0, z - p.z], -p.yaw), ry = y - p.y; if (Math.abs(q[0] - b[0]) < b[3] + .38 && Math.abs(q[2] - b[2]) < b[5] + .38 && ry > b[1] - b[4] - 1.4 && ry < b[1] + b[4] + .1) { propGone(c, k, 1e6); for (const n in H.need) giveItem(n, H.need[n]); break; } } }
  }
}
function removePiece(p, refund) {
  if (p.gone) return; markPiece(p, false); p.gone = true; G.pieces.delete(p.id); const L = PGRID.get(p.gk); if (L) { const i = L.indexOf(p); if (i >= 0) L.splice(i, 1); } if (p.lk) lampOff(p.lk); const i = G.stations.indexOf(p); if (i >= 0) G.stations.splice(i, 1); if (G.bed && G.bed.id === p.id) G.bed = null; if (p.items) for (const s of p.items) if (s) drop(s.k, s.n, p.x, p.y + .5, p.z); if (refund && G.mode !== 'build') for (const k in p.d.cost) giveItem(k, p.d.cost[k]); G.pver++;
}
function toggleDoor(p) { const was = p.open; if (!was) markPiece(p, false); p.open = !was; p.swing = p.swing || 0; if (was) { const o = p.open; p.open = false; markPiece(p, true); p.open = o; } HOOK.snd(p.open ? 'dooropen' : 'doorshut', p.x, p.y + 1, p.z, .7); }

/* ---- build mode: G.build = {kind: 'piece'|'shape', key, mat, rot, ghost} ---- */
const EARTHS = ['soil', 'clay', 'sand', 'stone', 'redrock', 'slate', 'basalt', 'brick', 'snow', 'heartrock'];
function buildMenu(o) { G.build = o ? Object.assign({ rot: 0, mat: 'soil' }, G.build || {}, o) : null; if (G.build) G.build.ghost = null; HOOK.changed(); }
function aimBuild() {
  const B = G.build, P = G.P; if (!B) return; let h = lookAt(7.5, null, null, true); B.ghost = null; if (!h) { const x = P.x + Math.sin(P.yaw) * 4.6, z = P.z + Math.cos(P.yaw) * 4.6, f = floorBelow(x, P.y + 2.4, z, 8); if (f === null) { B.hit = null; return; } h = { kind: 'land', t: 4.6, p: [x, f, z], n: [0, 1, 0] }; } B.hit = h;
  if (B.kind === 'shape') {
    const s = SHAPES.find(q => q.key === B.key); let y = h.p[1], x = h.p[0], z = h.p[2]; const yaw = Math.round(P.yaw / (PI / 8)) * (PI / 8) + B.rot * PI / 8; if (s.key === 'lump' || s.smooth || s.cut) { const q = s.key === 'lump' ? .15 : s.cut ? -.25 : 0; x += h.n[0] * q; y += h.n[1] * q; z += h.n[2] * q; } else if (s.key !== 'dome') { x = Math.round(x * 2) / 2; z = Math.round(z * 2) / 2; y = Math.round(y * 4) / 4 - .05; }
    B.ghost = { shape: s, x, y, z, yaw, ok: true }; const c = shapeCost(B.ghost, B.mat); B.ghost.cost = c; B.ghost.ok = s.smooth || s.cut || G.mode === 'build' || hasItem('heart') || slotN(B.mat) >= c; return;
  }
  const d = PIECES[B.key], yaw0 = B.rot * PI / 4 + Math.round(P.yaw / (PI / 2)) * (PI / 2) * (B.free ? 0 : 1); let x = h.p[0], y = h.p[1], z = h.p[2], yaw = d.door || d.wallish ? yaw0 : yaw0, snapped = null;
  if (d.wallish && h.kind === 'piece' && Math.abs(h.n[1]) < .5) { yaw = Math.atan2(h.n[0], h.n[2]); x += h.n[0] * .16; z += h.n[2] * .16; y -= d.key === 'torch' ? 1.0 : 1.2; snapped = 1; }
  else if (d.wallish && h.kind === 'land' && h.n[1] < .5) { yaw = Math.atan2(h.n[0], h.n[2]); x += h.n[0] * .14; z += h.n[2] * .14; y -= d.key === 'torch' ? 1.0 : 1.2; snapped = 1; }
  else if (d.snap.length && !B.free) {
    /* a roof rises over the room: try both ways round and take the one with a floor under it and its low edge on a wall, unless it was turned by hand */
    let best = null; const near = piecesNear(x, z, 1), auto = d.key === 'roof' && !B.rot, floors = auto ? near.filter(p => /floor$/.test(p.key) && !p.gone) : NOP;
    for (const yw of auto ? [yaw + PI, yaw] : [yaw]) {
      const own = d.snap.map(s => turnP(s, yw));
      for (const p of near) { if (p.gone || !p.d.snap.length || hyp3(p.x - x, p.y - y, p.z - z) > 5) continue; if (d.dsnap && p.key !== 'doorway' && !/arch/.test(p.key)) continue; const other = d.dsnap ? [[0, .02, 0]] : p.d.snap; for (const s of other) { const w = turnP(s, p.yaw), wx = p.x + w[0], wy = p.y + w[1], wz = p.z + w[2]; if (hyp3(wx - x, wy - y, wz - z) > 2.4) continue; for (const q of d.dsnap ? [[0, 0, 0]] : own) { const nx = wx - q[0], ny = wy - q[1], nz = wz - q[2]; let e = hyp3(nx - x, (ny - y) * .8, nz - z); const mid = turnP([0, d.r > 2 ? .9 : .4, 0], yw), eye = eyeOf(P), look = lookOf(P), tx = nx + mid[0] - eye[0], ty = ny + mid[1] - eye[1], tz = nz + mid[2] - eye[2], tl = hyp3(tx, ty, tz); e = e * .6 + (1 - (tx * look[0] + ty * look[1] + tz * look[2]) / tl) * 9; if (occupied(d, nx, ny, nz, yw)) continue; if (auto) { const v = turnP([0, 0, 1], yw); if (!floors.some(f => f.y < ny - 1 && hyp2(f.x - nx, f.z - nz) < .3)) e += 1.1; if (!near.some(w => !w.gone && /wall|window|doorway|arch/.test(w.key) && hyp3(w.x - nx - v[0], w.y + 2 - ny, w.z - nz - v[2]) < .35)) e += .6; } if (!best || e < best.e) best = { e, x: nx, y: ny, z: nz, yaw: d.dsnap ? p.yaw : yw }; } } }
    }
    if (best && best.e < 2.6) { x = best.x; y = best.y; z = best.z; yaw = best.yaw; snapped = 1; }
  }
  if (!snapped && h.kind === 'land' && d.r > 1.5 && d.tab !== 'Home') y += .04; B.ghost = { d, x, y, z, yaw, snapped, ok: !occupied(d, x, y, z, yaw) && canPay(d.cost) && (d.wallish !== 2 || snapped), pay: canPay(d.cost) };
}
function occupied(d, x, y, z, yaw) { for (const p of piecesNear(x, z)) if (!p.gone && p.d === d && hyp3(p.x - x, p.y - y, p.z - z) < .25 && (Math.abs(angDiff(p.yaw, yaw)) < .3 || Math.abs(Math.abs(angDiff(p.yaw, yaw)) - PI) < .3)) return true; return false; }
function placeBuild() {
  const B = G.build, P = G.P; aimBuild(); const g = B && B.ghost; if (!g) return false;
  if (g.shape) return placeShape(g, B.mat);
  if (!g.ok) { HOOK.toast(!g.pay ? 'Not enough material' : g.d.wallish === 2 ? 'Hang it on a wall' : 'Something like that is already there'); HOOK.snd('no', P.x, P.y, P.z, .4); return false; }
  if (!pay(g.d.cost)) return false; const p = addPiece(g.d.key, g.x, g.y, g.z, g.yaw); G.stat.built++; G.made[g.d.key] = (G.made[g.d.key] || 0) + 1; HOOK.snd('place', g.x, g.y, g.z, .8, /stone|brick|kiln|anvil|battle|way/.test(g.d.key) ? 'stone' : 'wood'); HOOK.fx('dust', g.x, g.y + .2, g.z, .5); if (g.d.bed) { G.bed = { id: p.id, x: g.x, y: g.y, z: g.z }; HOOK.toast('You will wake here'); }
  const o = [P.x, P.y + .9, P.z]; for (const b of p.boxes) if (pushBox(o, .33, b, () => { })) { P.x = o[0]; P.z = o[2]; P.y = Math.max(P.y, o[1] - .9); } questTick(); return true;
}
function shapeAt(g) { const s = g.shape, c = Math.cos(g.yaw), q = Math.sin(g.yaw), R = s.r + 1; return { min: [g.x - R, g.y - R, g.z - R], max: [g.x + R, g.y + R + .5, g.z + R], sdf: (x, y, z) => { const dx = x - g.x, dz = z - g.z; return s.sdf(dx * c - dz * q, y - g.y, dx * q + dz * c); } }; }
function shapeCost(g, mat) { if (g.shape.smooth || g.shape.cut) return 0; const r = editLand(shapeAt(g), 'add', ITEMS[mat].mat, 0, { dry: true }); return Math.ceil(r.used / UNIT - 1e-6); }
function placeShape(g, mat) {
  const P = G.P, s = g.shape, sh = shapeAt(g), free = G.mode === 'build' || hasItem('heart'); let tier = 0; for (const q of P.slots) if (q && ITEMS[q.k].tool === 'pick') tier = Math.max(tier, ITEMS[q.k].tier); if (G.mode === 'build') tier = 8;
  if (s.smooth) { const r = editLand(sh, 'smooth', 0, tier); if (r.n) { HOOK.snd('sculpt', g.x, g.y, g.z, .6); HOOK.fx('dust', g.x, g.y, g.z, .4); } return r.n > 0; }
  if (s.cut) { const r = editLand(sh, 'dig', 0, tier); if (r.n && G.mode !== 'build') gainVol(GAIN.slice()); if (r.n) HOOK.snd('dig', g.x, g.y, g.z, .6, MT.DIRT); return r.n > 0; }
  const need = shapeCost(g, mat); if (!need) { HOOK.toast('There is no room for that here'); return false; } if (!free && slotN(mat) < need) { HOOK.toast('Needs ' + need + ' ' + ITEMS[mat].name.toLowerCase() + ', you have ' + slotN(mat)); HOOK.snd('no', P.x, P.y, P.z, .4); return false; }
  const o = [P.x, P.y, P.z]; const inside = [.3, 1, 1.6].some(h => sh.sdf(P.x, P.y + h, P.z) < .25); if (inside && s.key !== 'dome') { HOOK.toast('You are standing in the way'); return false; }
  const r = editLand(sh, 'add', ITEMS[mat].mat, 0); if (!r.n) return false; if (!free) takeItem(mat, need); G.stat.placed += r.used; HOOK.snd('sculpt', g.x, g.y + .5, g.z, .8); HOOK.fx('dig', g.x, g.y + .4, g.z, .6, MATS[ITEMS[mat].mat].col, [0, 1, 0]); return true;
}
function plantTorch() {
  const h = lookAt(4.2, null, null, true); if (!h || !slotN('torchitem') && G.mode !== 'build') return; const wall = Math.abs(h.n ? h.n[1] : 1) < .5, n = h.n || [0, 1, 0]; const d = PIECES.torch; let x = h.p[0], y = h.p[1], z = h.p[2], yaw = 0; if (wall) { yaw = Math.atan2(n[0], n[2]); x += n[0] * .14; z += n[2] * .14; y -= 1.0; } for (const p of piecesNear(x, z)) if (p.d === d && hyp3(p.x - x, p.y - y, p.z - z) < .5) return; if (!takeItem('torchitem', 1)) return; addPiece('torch', x, y, z, yaw, { wall }); HOOK.snd('place', x, y, z, .6, 'wood'); G.made.torch = (G.made.torch || 0) + 1; questTick();
}
function breakPiece() { const h = lookAt(6.5, null, null, true); if (!h || h.kind !== 'piece') { HOOK.toast('Point at a piece to take it down'); return false; } const p = h.piece; HOOK.snd('unbuild', p.x, p.y, p.z, .7); HOOK.fx('dust', p.x, p.y + .5, p.z, .8); removePiece(p, true); return true; }
/* gardens */
function growPieces() { for (const p of G.pieces.values()) { if (!p.d.grow || p.ripe) continue; const age = G.day - p.t0; if (p.d.grow === 1 && age > 2.2) { p.ripe = true; } else if (p.d.grow > 1 && age > 1) { p.ripe = true; G.pver++; } } }

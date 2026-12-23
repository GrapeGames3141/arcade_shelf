// World: rooms, walls, floors, doors, lights, the light volume, collision, navigation and ray tests.
const W = {};
const CLIP_N = .06, CLIP_F = 140;
function worldReset() {
  if (W.chunks) for (const c of W.chunks) { freeMesh(c.mesh); freeMesh(c.dmesh); if (c.env) gl.deleteTexture(c.env); }
  if (W.vol) gl.deleteTexture(W.vol.tex);
  Object.assign(W, { rooms: [], by: {}, doors: [], lights: [], chunks: [], segs: [], boxes: [], vents: [], inter: [], movers: [], plants: false, glow: [], vol: null, tri: null, power: true, emerg: false, sky: 0, caves: [], probesDirty: true, extra: [], spots: {}, steam: [], rmap: null, lift: null, fields: [], panes: [] });
}
// ---------- rooms ----------
// o: h height, y floor, style, grow/frost/wet 0..1, floor/ceil layers, lit fixtures are added with light()
function room(id, x0, z0, x1, z1, o) {
  o = o || {}; const r = Object.assign({ id, idx: W.rooms.length, x0, z0, x1, z1, y: 0, h: 3.2, style: 'tech', grow: 0, frost: 0, wet: 0, doors: [], chunks: [], near: [], kind: 'box', open: false }, o);
  r.inf = [r.grow, R.range(0, 40), r.frost, r.wet]; const lx = x1 - x0, lz = z1 - z0, ax = lx >= lz ? 0 : 1, L = Math.max(lx, lz), n = Math.max(1, Math.round(L / 9.5)); r.ax = ax; r.n = n;
  for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n; mkChunk(r, ax ? [x0, r.y, lerp(z0, z1, a)] : [lerp(x0, x1, a), r.y, z0], ax ? [x1, r.y + r.h, lerp(z0, z1, b)] : [lerp(x0, x1, b), r.y + r.h, z1]); }
  W.rooms.push(r); W.by[id] = r; return r;
}
function mkChunk(r, lo, hi) { const c = { r, lo, hi, mb: new MB(false, 8192), db: new MB(false, 256), c: V.scl(V.add(lo, hi), .5) }; c.mb.floorY = r.y; r.chunks.push(c); W.chunks.push(c); return c; }
function chunkAt(r, x, z) { if (r.chunks.length === 1) return r.chunks[0]; if (r.kind !== 'box') { let b = r.chunks[0], bd = 1e9; for (const c of r.chunks) { if (c.own) continue; const d = (x - c.c[0]) ** 2 + (z - c.c[2]) ** 2; if (d < bd) { bd = d; b = c; } } return b; } const t = r.ax ? (z - r.z0) / (r.z1 - r.z0) : (x - r.x0) / (r.x1 - r.x0); return r.chunks[clamp(Math.floor(t * r.n), 0, r.n - 1)]; }
// a doorway between two rooms that sit up to a couple of metres apart
function door(a, b, at, o) {
  const A = W.by[a], B = W.by[b]; o = Object.assign({ w: 1.8, h: 2.3, kind: 'slide', lock: null, open: 0 }, o); let d;
  if (A.x1 <= B.x0 + .01) d = { ax: 0, p0: A.x1, p1: B.x0, sA: 'x1', sB: 'x0' }; else if (B.x1 <= A.x0 + .01) d = { ax: 0, p0: B.x1, p1: A.x0, sA: 'x0', sB: 'x1' }; else if (A.z1 <= B.z0 + .01) d = { ax: 1, p0: A.z1, p1: B.z0, sA: 'z1', sB: 'z0' }; else d = { ax: 1, p0: B.z1, p1: A.z0, sA: 'z0', sB: 'z1' };
  Object.assign(d, o, { A, B, at, idx: W.doors.length, y: o.y !== undefined ? o.y : A.kind !== 'box' && B.kind === 'box' ? B.y : A.y, t: o.kind === 'arch' ? 1 : o.open, tgt: o.kind === 'arch' ? 1 : o.open, id: o.id || a + '-' + b, blink: 0 });
  const m = (d.p0 + d.p1) / 2; d.x = d.ax ? at : m; d.z = d.ax ? m : at; d.lo = d.ax ? [at - d.w / 2, d.y, d.p0] : [d.p0, d.y, at - d.w / 2]; d.hi = d.ax ? [at + d.w / 2, d.y + d.h, d.p1] : [d.p1, d.y + d.h, at + d.w / 2];
  A.doors.push(d); B.doors.push(d); W.doors.push(d); return d;
}
const doorBy = (id) => W.doors.find(d => d.id === id);

// ---------- lights ----------
// kinds: tube, dome, cage (wall), strip, work, glow, spot, beacon. grp: main (needs power), emerg (only without power), always.
const LCOL = { cold: [.72, .88, 1], white: [1, .96, .88], warm: [1, .72, .42], sodium: [1, .55, .2], red: [1, .12, .07], green: [.5, 1, .42], violet: [.62, .28, 1], teal: [.3, .95, .85], bile: [.7, 1, .2], ice: [.5, .78, 1], flesh: [1, .3, .2] };
function light(rm, kind, x, y, z, o) {
  const r = typeof rm === 'string' ? W.by[rm] : rm; o = o || {}; if (W.lights.length >= NLT - 20) { console.warn('too many lights'); return null; }
  const def = { tube: [8.5, 9, 72, 48], dome: [8, 9, 72, 45], cage: [4.5, 7, 74, 40], strip: [1.4, 5, 0, 0], work: [30, 17, 38, 24], glow: [1.8, 6, 0, 0], spot: [20, 14, 40, 26], beacon: [16, 14, 26, 14] }[kind];
  const col = typeof o.col === 'string' ? LCOL[o.col] : o.col || LCOL.cold, L = { i: W.lights.length, r, kind, p: [x, r.y + y, z], col, I: (o.I || 1) * def[0], range: o.range || def[1], cosO: def[2] ? Math.cos((o.cone || def[2]) * DEG) : -2, cosI: def[2] ? Math.cos((o.cone ? o.cone * .6 : def[3]) * DEG) : -2, dir: V.norm(o.dir || [0, -1, 0]), mode: o.mode || 'on', grp: o.grp || 'main', k: 1, ph: R() * 50, size: o.size || .35, sh: o.sh !== false && !!def[2], tile: -1, yaw: o.yaw || 0, vol: o.vol !== false, tag: o.tag };
  W.lights.push(L); const c = chunkAt(r, x, z), mb = c.mb, g = o.glow === undefined ? 5 : o.glow, F = yawF(L.p, L.yaw), hot = [Math.sqrt(col[0]), Math.sqrt(col[1]), Math.sqrt(col[2])];
  if (o.bare) return L;
  if (kind === 'tube') { mb.m(L_PAINT, [.34, .36, .37], { fl: F_NOINF }).box(fmove(F, 0, .05, 0), 1.36, .09, .26, .02); mb.m(L_STEEL, [.7, .7, .7], { fl: F_NOINF }); for (const s of [-1, 1]) mb.box(fmove(F, s * .66, .0, 0), .07, .1, .24, .01); for (const s of [-.06, .06]) { mb.m(L_RUBBER, hot, { glow: g * 1.5, light: L.i, fl: F_NOINF }).cyl(frot(fmove(F, 0, -.012, s), 'z', PI / 2), .022, 1.24, 8, .003); } }
  else if (kind === 'dome') { mb.m(L_PAINT, [.3, .32, .33], { fl: F_NOINF }).cyl(fmove(F, 0, .04, 0), .2, .08, 18, .015); mb.m(L_RUBBER, hot, { glow: g, light: L.i, fl: F_NOINF }).lathe(fmove(F, 0, 0, 0), [[0, -.075], [.07, -.068], [.13, -.04], [.155, 0]], 18); }
  else if (kind === 'cage') { const G2 = lookF(L.p, o.out || L.dir, [0, 1, 0]); mb.m(L_PAINT, [.5, .42, .2], { fl: F_NOINF }).box(fmove(G2, 0, 0, -.07), .2, .3, .05, .015); mb.m(L_RUBBER, hot, { glow: g, light: L.i, fl: F_NOINF }).sph(fmove(G2, 0, 0, -.01), .055, .1, .055, 10); mb.m(L_STEEL, [.5, .5, .5], { fl: F_NOINF }); for (const a of [-1, 0, 1]) mb.tube([fpt(G2, a * .05, .13, -.05), fpt(G2, a * .075, .08, .05), fpt(G2, a * .08, 0, .07), fpt(G2, a * .075, -.08, .05), fpt(G2, a * .05, -.13, -.05)], .006, 5); mb.box(fmove(G2, 0, 0, .066), .17, .01, .01, .002); }
  else if (kind === 'strip') { const l = o.len || 1.6; mb.m(L_STEEL, [.4, .4, .4], { fl: F_NOINF }).box(fmove(F, 0, 0, 0), l + .06, .05, .04, .006); mb.m(L_RUBBER, hot, { glow: g, light: L.i, fl: F_NOINF }).box(fmove(F, 0, 0, .022), l, .026, .01, .003); }
  else if (kind === 'work') { const G2 = lookF(L.p, L.dir); mb.m(L_PAINT, [.85, .6, .1], { fl: F_NOINF }).box(fmove(G2, 0, 0, -.09), .34, .26, .1, .02); mb.m(L_RUBBER, hot, { glow: g * 2.4, light: L.i, fl: F_NOINF }).box(fmove(G2, 0, 0, -.034), .28, .2, .012, .004); mb.m(L_STEEL, [.45, .45, .45], { fl: F_NOINF }); const b = [x, r.y, z]; for (let k = 0; k < 3; k++) { const a = k / 3 * TAU + .5; mb.tube([[x, L.p[1] - .2, z], [x + Math.cos(a) * .42, r.y + .02, z + Math.sin(a) * .42]], .014, 6); } mb.tube([[x, L.p[1] - .5, z], [x, L.p[1] - .1, z]], .018, 6); solid({ p: b, x: [1, 0, 0], z: [0, 0, 1] }, .3, .3, 0, 1.2); }
  else if (kind === 'beacon') { mb.m(L_PAINT, [.2, .2, .2], { fl: F_NOINF }).cyl(fmove(F, 0, .06, 0), .1, .05, 14, .01); mb.m(L_RUBBER, hot, { glow: g, light: L.i, fl: F_NOINF }).lathe(fmove(F, 0, 0, 0), [[0, -.12], [.05, -.11], [.075, -.06], [.08, .03]], 14); L.rot = 2.6; }
  return L;
}

// ---------- surface styles ----------
const STY = {
  hab: { up: [.80, .77, .70], lo: [.45, .47, .49], tr: [.80, .38, .12], rib: [.55, .55, .53], ceil: [.50, .51, .51], fl: L_RUBBER, flc: [.36, .37, .39], loL: L_PAD, strip: false },
  tech: { up: [.55, .59, .59], lo: [.34, .37, .39], tr: [.82, .60, .10], rib: [.38, .40, .41], ceil: [.33, .35, .36], fl: L_FLOOR, flc: [.85, .86, .88], loL: L_PANEL, strip: true },
  med: { up: [.84, .88, .87], lo: [.80, .86, .85], tr: [.12, .52, .55], rib: [.66, .70, .70], ceil: [.66, .69, .69], fl: L_TILE, flc: [.60, .66, .67], loL: L_TILE, strip: false },
  hydro: { up: [.62, .69, .62], lo: [.33, .39, .35], tr: [.28, .55, .22], rib: [.42, .47, .43], ceil: [.36, .40, .37], fl: L_FLOOR, flc: [.70, .76, .72], loL: L_PANEL, strip: true },
  mine: { up: [.50, .47, .42], lo: [.30, .29, .28], tr: [.86, .58, .08], rib: [.46, .40, .30], ceil: [.28, .27, .26], fl: L_FLOOR, flc: [.72, .70, .66], loL: L_PANEL, strip: true },
};
const NI = { fl: F_NOINF };
// wall section between door pillars: F at its left end on the floor, F.x along the wall, F.z into the room
function wallRun(r, F, len, side) {
  if (len < .05) return; const S = STY[r.style], H = r.h, n = Math.max(1, Math.round(len / 2.05)), w = len / n;
  for (let i = 0; i < n; i++) {
    const G = fmove(F, i * w, 0, 0), mid = fpt(G, w / 2, 0, .5), c = chunkAt(r, mid[0], mid[2]), mb = c.mb; mb.floorY = null; mb.uvo = [0, 0]; const wx = i * w;
    const m1 = () => mb.m(L_RUBBER, [.20, .20, .21]), m2 = () => mb.m(S.loL, S.lo), m3 = () => mb.m(L_PAINT, S.tr), m4 = () => mb.m(L_PANEL, S.up), m5 = () => mb.m(L_PANEL, [S.up[0] * .8, S.up[1] * .8, S.up[2] * .8]);
    mb.sweep(G, w, [[.14, 0, m1, 0, .5], [.14, .15, 0, 0, .7], [.05, .24, m2, 0, .72], [.05, 1.04, m3, 0, .95], [.10, 1.06, 0, 0, 1], [.10, 1.15, 0, 0, 1], [.05, 1.17, m4, 0, .9], [.05, H - .74, m5, 0, .92], [.42, H - .28, 0, 0, .8], [.42, H, 0, 0, .55]], wx);
    if (i > 0) rib(mb, fmove(G, 0, 0, 0), H, S.rib);
    if (r.bare) continue; const kind = r.mods ? r.mods[(r.modI = (r.modI || 0) + 1) % r.mods.length] : R.pick(MODSET[r.style]); (MODS[kind] || MODS.plain)(r, c, fmove(G, w / 2, 0, .05), w - .2, S);
  }
}
const ribCache = {};
function rib(mb, F, H, col) { const k = H.toFixed(2) + col; let b = ribCache[k]; if (!b) { b = ribCache[k] = new MB(false, 128); b.m(L_PAINT, col).extrude(IDF(), [[0, 0], [.23, 0], [.23, .22], [.14, .33], [.14, H - .72], [.51, H - .28], [.51, H], [0, H]], .17, .018); b.m(L_STEEL, [.5, .5, .5], NI); for (const y of [.5, 1.6, H - .95]) b.cyl(frot(IDF([.145, y, 0]), 'z', -PI / 2), .016, .012, 6, .003); } mb.add(b, { p: F.p, x: F.z, y: F.y, z: V.scl(F.x, -1) }); }
const MODSET = { hab: ['plain', 'plain', 'inset', 'sign', 'panel', 'shelf', 'vent'], tech: ['pipes', 'inset', 'conduit', 'panel', 'vent', 'plain', 'valve'], med: ['plain', 'inset', 'cab', 'panel', 'plain'], hydro: ['pipes', 'inset', 'valve', 'conduit', 'panel', 'plain'], mine: ['conduit', 'pipes', 'inset', 'vent', 'valve'] };
// wall modules: F is the middle of the bay at floor level, just proud of the wall
const MODS = {
  plain(r, c, F, w, S) { const m = c.mb; m.m(L_PAINT, [S.up[0] * .93, S.up[1] * .93, S.up[2] * .93]).box(fmove(F, 0, 1.22 + (r.h - 2.02) / 2, .012), w * .9, r.h - 2.14, .03, .012); bolts(m, F, w * .9, 1.22, r.h - .8, .03); },
  inset(r, c, F, w, S) { const m = c.mb, y0 = 1.28, y1 = r.h - .86, h = y1 - y0; m.m(L_STEEL, [.36, .37, .38]).box(fmove(F, 0, (y0 + y1) / 2, .004), w * .86, h, .02, .004); m.m(L_PAINT, S.rib); for (const s of [-1, 1]) { m.box(fmove(F, s * w * .43, (y0 + y1) / 2, .03), .06, h + .06, .07, .012); m.box(fmove(F, 0, s > 0 ? y1 : y0, .03), w * .86 + .06, .06, .07, .012); } m.m(L_PANEL, [S.up[0] * .7, S.up[1] * .7, S.up[2] * .7], { uvs: 1.6, uvo: [R(), R()] }).box(fmove(F, -w * .1, (y0 + y1) / 2, .02), w * .5, h * .74, .03, .01); m.m(L_STEEL, [.45, .45, .46]); for (let k = 0; k < 3; k++) m.cyl(fmove(F, w * .24 + k * .07, (y0 + y1) / 2, .04), .02, h * .94, 8, .002); },
  sign(r, c, F, w, S) { MODS.plain(r, c, F, w, S); },
  pipes(r, c, F, w, S) { const m = c.mb, cs = [[.62, .60, .56], [.68, .26, .14], [.26, .40, .48]]; let y = 1.36; for (let k = 0; k < 3; k++) { const rad = [.075, .045, .06][k]; m.m(L_PAINT, cs[(k + r.idx) % 3]).cyl(frot(fmove(F, 0, y, .06 + rad), 'z', PI / 2), rad, w + .22, 12, 0); m.m(L_STEEL, [.42, .42, .43]); for (const s of [-.33, .3]) { m.cyl(frot(fmove(F, s * w, y, .06 + rad), 'z', PI / 2), rad + .012, .05, 12, .004); m.box(fmove(F, s * w, y, .03), .045, rad * 2.6, .08, .006); } y += rad + .16; } },
  conduit(r, c, F, w, S) { const m = c.mb; m.m(L_RUBBER, [.12, .12, .13]); for (let k = 0; k < 5; k++) { const y0 = 1.32 + k * .055, pts = []; for (let j = 0; j <= 8; j++) { const t = j / 8, x = (t - .5) * (w + .22); pts.push(fpt(F, x, y0 - Math.sin(t * PI) * (.02 + .035 * R()) * (k % 3), .045 + .012 * (k % 2))); } m.tube(pts, .013 + .006 * (k % 3), 6); } m.m(L_STEEL, [.4, .4, .42]); for (const s of [-.36, 0, .36]) m.box(fmove(F, s * w, 1.43, .05), .05, .36, .04, .006); m.m(L_PAINT, S.rib).box(fmove(F, .2 * w, 1.95, .06), .5, .42, .14, .02); m.m(L_STEEL, [.5, .5, .5]).box(fmove(F, .2 * w, 1.95, .135), .42, .34, .012, .004); label(c, fmove(F, .2 * w, 1.97, .144), 'E-' + R.int(10, 99), .1, { fg: 'rgba(240,190,60,.95)' }); },
  vent(r, c, F, w, S) { const m = c.mb, y = .66; m.m(L_RUBBER, [.02, .02, .02], NI).box(fmove(F, 0, y, .004), 1.02, .64, .012, 0); m.m(L_STEEL, [.40, .41, .42], NI); for (let k = 0; k < 7; k++) m.box(frot(fmove(F, 0, y - .27 + k * .09, .03), 'x', .6), .98, .012, .075, .002); m.m(L_PAINT, S.rib, NI); for (const s of [-1, 1]) { m.box(fmove(F, s * .53, y, .035), .06, .74, .08, .012); m.box(fmove(F, 0, y + s * .34, .035), 1.1, .06, .08, .012); } MODS.plain(r, c, F, w, S); W.vents.push({ p: fpt(F, 0, y, .1), n: F.z, r, kind: 'wall', used: 0 }); },
  panel(r, c, F, w, S) { const m = c.mb, x = R.range(-.25, .25) * w; m.m(L_PAINT, [.30, .32, .34], NI).box(fmove(F, x, 1.62, .06), .56, .66, .14, .025); const k = R.pick(['text', 'bars', 'map', 'off', 'text']); screen(c, fmove(F, x, 1.72, .134), .42, .34, k, k === 'off' ? 0 : 1.2); m.m(L_RUBBER, [.5, .5, .5], NI); for (let q = 0; q < 6; q++) { const on = R() < .45; m.m(L_RUBBER, on ? R.pick([[.3, 1, .4], [1, .5, .1], [1, .15, .1]]) : [.2, .2, .2], { fl: F_NOINF, glow: on ? 1.6 : 0 }).box(fmove(F, x - .17 + q * .068, 1.45, .136), .036, .026, .014, .004); } m.m(L_RUBBER, [.14, .14, .15]).tube([fpt(F, x + .1, 1.95, .04), fpt(F, x + .1, 2.2, .035), fpt(F, x + .16, r.h - .72, .03)], .018, 6); MODS.low(r, c, F, w, S); },
  low(r, c, F, w, S) { c.mb.m(L_STEEL, [.34, .35, .36]).box(fmove(F, 0, .64, .012), w * .7, .5, .03, .012); bolts(c.mb, F, w * .7, .39, .89, .03); },
  valve(r, c, F, w, S) { const m = c.mb; m.m(L_PAINT, [.62, .22, .12]).cyl(fmove(F, -.3 * w, r.h / 2 - .2, .12), .07, r.h - .9, 12, 0); m.m(L_STEEL, [.45, .45, .46]); for (const y of [.5, 1.35, 2.0]) m.cyl(fmove(F, -.3 * w, y, .12), .09, .05, 12, .006); m.m(L_PAINT, [.75, .16, .1]); const G = frot(fmove(F, -.3 * w, 1.6, .26), 'x', PI / 2), pts = []; for (let k = 0; k <= 20; k++) { const a = k / 20 * TAU; pts.push(fpt(G, Math.cos(a) * .15, 0, Math.sin(a) * .15)); } m.tube(pts, .014, 6, { cap: false }); for (let k = 0; k < 3; k++) { const a = k / 3 * PI; m.tube([fpt(G, Math.cos(a) * .15, 0, Math.sin(a) * .15), fpt(G, -Math.cos(a) * .15, 0, -Math.sin(a) * .15)], .009, 5); } m.m(L_STEEL, [.5, .5, .5]).cyl(fmove(G, 0, .06, 0), .02, .13, 8); m.m(L_PAINT, [.80, .78, .70]).cyl(frot(fmove(F, .1 * w, 1.72, .06), 'x', PI / 2), .1, .05, 18, .008); const d = decal('gauge', 128, 128, (q) => { q.fillStyle = '#e8e4d6'; q.beginPath(); q.arc(64, 64, 62, 0, TAU); q.fill(); q.strokeStyle = '#222'; q.lineWidth = 4; for (let k = 0; k < 11; k++) { const a = 2.4 + k * .45; q.beginPath(); q.moveTo(64 + Math.cos(a) * 54, 64 + Math.sin(a) * 54); q.lineTo(64 + Math.cos(a) * 42, 64 + Math.sin(a) * 42); q.stroke(); } q.strokeStyle = '#c02818'; q.lineWidth = 6; q.beginPath(); q.moveTo(64, 64); q.lineTo(64 + Math.cos(.7) * 44, 64 + Math.sin(.7) * 44); q.stroke(); }); quadDecal(c, fmove(F, .1 * w, 1.72, .088), .17, .17, d, { gloss: 90 }); },
  shelf(r, c, F, w, S) { const m = c.mb; MODS.plain(r, c, F, w, S); m.m(L_STEEL, [.5, .5, .5]).box(fmove(F, 0, 1.62, .16), w * .8, .025, .26, .006); for (let k = 0; k < 5; k++) if (R() < .75) { const x = (-.32 + k * .16) * w, h = R.range(.1, .24); m.m(R() < .5 ? L_PAINT : L_RUBBER, R.pick([[.7, .3, .2], [.3, .45, .5], [.75, .72, .6], [.25, .3, .28]])).box(frot(fmove(F, x, 1.635 + h / 2, .16), 'y', R.range(-.3, .3)), R.range(.06, .16), h, .13, .008); } },
  cab(r, c, F, w, S) { const m = c.mb; m.m(L_PAINT, [.78, .82, .82], NI).box(fmove(F, 0, 1.72, .15), w * .8, .8, .28, .015); m.m(L_STEEL, [.6, .62, .63], NI); for (const s of [-1, 1]) { m.m(L_PAINT, [.84, .87, .87], NI).box(fmove(F, s * w * .2, 1.72, .298), w * .37, .74, .018, .006); m.m(L_STEEL, [.6, .6, .6], NI).box(fmove(F, s * .05, 1.6, .318), .014, .2, .02, .004); } MODS.low(r, c, F, w, S); },
};
function bolts(m, F, w, y0, y1, z) { m.m(L_STEEL, [.5, .5, .5], NI); for (const s of [-1, 1]) for (const y of [y0 + .07, y1 - .07]) m.cyl(frot(fmove(F, s * (w / 2 - .06), y, z), 'x', PI / 2), .014, .012, 6, .003); }
// ---------- signs, screens, stains ----------
function quadDecal(c, F, w, h, r, o) { o = o || {}; const m = c.db; m.m(o.L || L_PAINT, o.col || [1, 1, 1], { glow: o.glow || 0, gloss: 1, fl: o.fl || 0 }); m.gloss = o.gloss === undefined ? 150 : o.gloss; if (o.light !== undefined) { m.fl |= F_LIGHT; } const a = m.vf(F, -w / 2, -h / 2, .003, 0, 0, 1, r[0], r[3]), b = m.vf(F, w / 2, -h / 2, .003, 0, 0, 1, r[2], r[3]), d = m.vf(F, w / 2, h / 2, .003, 0, 0, 1, r[2], r[1]), e = m.vf(F, -w / 2, h / 2, .003, 0, 0, 1, r[0], r[1]); m.quad(a, b, d, e); }
function label(c, F, text, h, o) { const s = signRect(text, Object.assign({ fs: 48 }, o)); const lines = text.split('\n').length; quadDecal(c, F, h * lines * s.asp * 1.2, h * lines * 1.2, s.r, { glow: o && o.glow, gloss: 110 }); }
function screen(c, F, w, h, kind, glow) { c.mb.m(L_RUBBER, [.03, .03, .035], { fl: F_NOINF, gloss: .35 }).box(F, w + .04, h + .04, .012, .003); quadDecal(c, fmove(F, 0, 0, .008), w, h, screenRect(kind), { glow: glow === undefined ? 1.4 : glow, gloss: 40 }); }
// a stain pressed onto the floor or a wall
function stain(r, F, size, kind, o) { const c = chunkAt(r, F.p[0], F.p[2]), i = DCELL[kind || 'splat'] + (kind === 'splat' || !kind ? R.int(0, 3) : 0), a = R() * TAU; if (!OPT.gore && (!kind || kind === 'splat' || kind === 'smear')) return; quadDecal(c, frot(F, 'z', a), size, size, dcell(i), Object.assign({ gloss: 50 }, o)); }
const floorF = (r, x, z, a) => { const c = Math.cos(a || 0), s = Math.sin(a || 0); return { p: [x, r.y + .004 + R() * .003, z], x: [c, 0, s], y: [s, 0, -c], z: [0, 1, 0] }; };   // quads that lie on the floor: local z points up
function floorSign(r, x, z, a, text, h, o) { label(chunkAt(r, x, z), floorF(r, x, z, a), text, h, o); }

// ---------- building a room ----------
function buildRoom(r) {
  if (r.kind !== 'box') return; const S = STY[r.style], W0 = r.x1 - r.x0, D0 = r.z1 - r.z0, corr = Math.min(W0, D0) <= 4.3;
  for (const c of r.chunks) {
    const m = c.mb, w = c.hi[0] - c.lo[0], d = c.hi[2] - c.lo[2], cx = c.c[0], cz = c.c[2]; m.floorY = null;
    // floor, with a grated channel down the middle of corridors
    if (!r.noFloor) { m.m(r.floor === undefined ? S.fl : r.floor, r.floorC || S.flc, { fl: F_WET, uvo: [cx / TILE_M[r.floor === undefined ? S.fl : r.floor] % 1, -cz / TILE_M[r.floor === undefined ? S.fl : r.floor] % 1] });
      if (corr && S.strip && !r.noGrate) { const g = 1.0; if (r.ax) { for (const s of [-1, 1]) m.plane(IDF([cx + s * (w / 4 + g / 4), r.y, cz]), w / 2 - g / 2, d, 2, 4); m.m(L_GRATE, [.72, .72, .74], { fl: F_WET, uvo: [cx * 2 % 1, -cz * 2 % 1] }).plane(IDF([cx, r.y - .004, cz]), g, d, 1, 4); m.m(L_STEEL, [.42, .43, .44], { fl: 0 }); for (const s of [-1, 1]) m.box(IDF([cx + s * g / 2, r.y + .004, cz]), .05, .024, d, .006); } else { for (const s of [-1, 1]) m.plane(IDF([cx, r.y, cz + s * (d / 4 + g / 4)]), w, d / 2 - g / 2, 4, 2); m.m(L_GRATE, [.72, .72, .74], { fl: F_WET, uvo: [cx * 2 % 1, -cz * 2 % 1] }).plane(IDF([cx, r.y - .004, cz]), w, g, 4, 1); m.m(L_STEEL, [.42, .43, .44]); for (const s of [-1, 1]) m.box(IDF([cx, r.y + .004, cz + s * g / 2]), w, .024, .05, .006); } }
      else m.plane(IDF([cx, r.y, cz]), w, d, Math.max(1, Math.round(w / 2.5)), Math.max(1, Math.round(d / 2.5))); }
    if (!r.noCeil) { m.m(L_PANEL, S.ceil, { uvo: [cx / 2 % 1, cz / 2 % 1] }).plane({ p: [cx, r.y + r.h, cz], x: [1, 0, 0], y: [0, -1, 0], z: [0, 0, -1] }, w, d, 2, 2); }
  }
  // ceiling structure
  if (!r.noCeil && !r.noBeams) {
    const H = r.h, long = r.ax, L = long ? D0 : W0, wid = long ? W0 : D0, n = Math.max(1, Math.round(L / 2.05)), at = (u, v) => long ? [r.x0 + v, r.z0 + u] : [r.x0 + u, r.z0 + v], yaw = long ? 0 : PI / 2;
    for (let i = 1; i < n; i++) { if (!corr && i % 2) continue; const [x, z] = at(i / n * L, wid / 2), m = chunkAt(r, x, z).mb; m.m(L_PAINT, S.rib).box(yawF([x, r.y + H - (corr ? .08 : .14), z], yaw), wid - .7, corr ? .16 : .28, corr ? .17 : .22, .02); if (!corr) { m.m(L_STEEL, [.4, .4, .42]).box(yawF([x, r.y + H - .29, z], yaw), wid - .7, .03, .3, .008); } }
    for (const c of r.chunks) { const m = c.mb, l = long ? c.hi[2] - c.lo[2] : c.hi[0] - c.lo[0], q = (v, y, rad, col, L1) => { const p = long ? [r.x0 + v, r.y + y, c.c[2]] : [c.c[0], r.y + y, r.z0 + v]; m.m(L1 || L_PAINT, col).cyl(long ? frot(IDF(p), 'x', PI / 2) : frot(IDF(p), 'z', PI / 2), rad, l, 10, 0); };
      q(.62, H - .24, .055, [.62, .58, .52]); q(.76, H - .2, .03, [.62, .25, .15]); q(wid - .64, H - .25, .07, [.35, .40, .42]); q(wid - .82, H - .19, .022, [.10, .10, .11], L_RUBBER); q(wid - .88, H - .19, .018, [.10, .10, .11], L_RUBBER);
      if (corr && r.duct !== false && wid > 2.6) { const p = long ? [r.x0 + wid * .5 + .0, r.y + H - .02, c.c[2]] : [c.c[0], r.y + H - .02, r.z0 + wid * .5]; } }
  }
  // walls, broken by door openings
  const sides = [['z0', [r.x0, r.z0], [1, 0, 0], [0, 0, 1], W0], ['z1', [r.x1, r.z1], [-1, 0, 0], [0, 0, -1], W0], ['x0', [r.x0, r.z1], [0, 0, -1], [1, 0, 0], D0], ['x1', [r.x1, r.z0], [0, 0, 1], [-1, 0, 0], D0]];
  for (const [sd, p, dx, dz, len] of sides) {
    const F = { p: [p[0], r.y, p[1]], x: dx, y: [0, 1, 0], z: dz }, ops = [];
    for (const d of r.doors) if ((d.A === r ? d.sA : d.sB) === sd) { const u = d.ax ? (d.at - p[0]) * dx[0] : (d.at - p[1]) * dx[2]; ops.push([u - d.w / 2, u + d.w / 2, d]); }
    ops.sort((a, b) => a[0] - b[0]); const PW = .24, special = r.win && r.win[sd]; let su = 0, wu = 0;
    const seg = (a, b) => { if (b - a > .02) W.segs.push({ ax: p[0] + dx[0] * a, az: p[1] + dx[2] * a, bx: p[0] + dx[0] * b, bz: p[1] + dx[2] * b, nx: dz[0], nz: dz[2], off: .1, r }); };
    const run = (a, b) => { if (b - a > .05 && !r.noWalls) (special ? windowRun : wallRun)(r, fmove(F, a, 0, 0), b - a, special || sd); };
    for (const [a, b, d] of ops) {
      seg(su, a); run(wu, a - PW); portalFrame(r, fmove(F, (a + b) / 2, 0, 0), b - a, d); su = b; wu = b + PW;
      for (const [q, sg] of [[a, 1], [b, -1]]) W.segs.push({ ax: p[0] + dx[0] * q, az: p[1] + dx[2] * q, bx: p[0] + dx[0] * q + dz[0] * .4, bz: p[1] + dx[2] * q + dz[2] * .4, nx: sg * dx[0], nz: sg * dx[2], off: 0, r });
    }
    seg(su, len); run(wu, len);
  }
}
// heavy frame around a doorway, on the room side
function portalFrame(r, F, w, d) {
  const S = STY[r.style], H = r.h, hd = d.h, c = chunkAt(r, F.p[0] + F.z[0] * .5, F.p[2] + F.z[2] * .5), m = c.mb; m.floorY = null; if (d.kind === 'arch' && d.plain) return;
  m.m(L_PAINT, S.rib); for (const s of [-1, 1]) { m.box(fmove(F, s * (w / 2 + .12), H / 2, .22), .24, H, .46, .03); m.m(L_HAZARD, [1, 1, 1], NI).box(fmove(F, s * (w / 2 + .115), .55, .455), .15, .9, .012, .003); m.m(L_PAINT, S.rib); }
  m.box(fmove(F, 0, (hd + H) / 2, .2), w + .02, H - hd, .42, .02); m.m(L_PAINT, [.13, .14, .15], NI).box(fmove(F, 0, hd + (H - hd) * .56, .415), w * .8, Math.min(.34, (H - hd) * .5), .02, .008);
  const nm = d.A === r ? d.B.name : d.A.name; if (nm && !d.noSign) label(c, fmove(F, 0, hd + (H - hd) * .56, .427), nm, Math.min(.2, (H - hd) * .3), { fs: 64 });
  if (d.kind !== 'arch') d.lamps = (d.lamps || []).concat([{ p: fpt(F, 0, hd + .05, .43), F }]);
}
// jambs, threshold and header inside the wall thickness
function buildDoor(d) { // each room owns the half of the passage on its side, so a closed door never shows a gap
  const len = d.p1 - d.p0, F0 = yawF([d.x, d.y, d.z], d.ax ? 0 : PI / 2), lowA = (d.ax ? d.A.z1 : d.A.x1) <= d.p0 + .01; if (len < .02) return;   // F.z runs through the passage
  for (const e of [-1, 1]) { const r = (e < 0) === lowA ? d.A : d.B, S = STY[r.style] || STY.tech, F = fmove(F0, 0, 0, e * len / 4), l2 = len / 2 + .01, p = fpt(F0, 0, 0, e * (len / 2 + .3)), m = chunkAt(r, p[0], p[2]).mb; m.floorY = null;
    m.m(L_STEEL, [.40, .41, .42], { uvs: .8 }).box(fmove(F, 0, -.02, 0), d.w, .05, l2, .004); m.m(L_HAZARD, [1, 1, 1]).box(fmove(F0, 0, .004, e * (len / 2 - .08)), d.w - .04, .012, .14, .002);
    m.m(L_PANEL, [S.lo[0], S.lo[1], S.lo[2]]); for (const s of [-1, 1]) m.box(fmove(F, s * (d.w / 2 + .05), d.h / 2, 0), .1, d.h, l2, .004); m.box(fmove(F, 0, d.h + .05, 0), d.w + .2, .1, l2, .004); }
  for (const s of [-1, 1]) { const a = fpt(F0, s * d.w / 2, 0, -len / 2), b = fpt(F0, s * d.w / 2, 0, len / 2); W.segs.push({ ax: a[0], az: a[2], bx: b[0], bz: b[2], nx: -s * F0.x[0], nz: -s * F0.x[2], off: 0, r: d.A }); }
}
// big observation window: sill, mullions, glass
function windowRun(r, F, len, o) {
  if (len < .3) return; const S = STY[r.style], H = r.h, y0 = o.y0 || .7, y1 = H - (o.top || .5), n = Math.max(1, Math.round(len / 2.4)), w = len / n; 
  for (let i = 0; i < n; i++) { const G = fmove(F, i * w, 0, 0), mid = fpt(G, w / 2, 0, .5), c = chunkAt(r, mid[0], mid[2]), m = c.mb; m.floorY = null; const m1 = () => m.m(L_RUBBER, [.2, .2, .21]), m2 = () => m.m(S.loL, S.lo), m3 = () => m.m(L_STEEL, [.4, .41, .42]);
    m.sweep(G, w, [[.14, 0, m1, 0, .5], [.14, .15], [.06, .24, m2, 0, .7], [.06, y0 - .08, m3], [.22, y0 - .06], [.22, y0], [-.35, y0 + .02]]); m.m(L_STEEL, [.36, .37, .38]).sweep(G, w, [[-.35, y1], [.16, y1 + .02], [.16, y1 + .1], [.42, H - .12, 0, 0, .8], [.42, H, 0, 0, .55]]);
    for (const x of i === 0 ? [0, w] : [w]) { m.m(L_PAINT, S.rib).box(fmove(G, x, H / 2, .02), .18, H, .5, .03); m.m(L_STEEL, [.45, .45, .46]).box(fmove(G, x, (y0 + y1) / 2, .28), .07, y1 - y0, .03, .008); }
    m.m(L_PAINT, S.rib).box(fmove(G, w / 2, y0 + (y1 - y0) * .72, -.12), w - .1, .07, .12, .012); W.panes.push({ F: fmove(G, w / 2, (y0 + y1) / 2, -.03), s: [w, y1 - y0, 1], rad: w + 1, r, get mesh() { return PROP.pane; } }); }
}

// ---------- collision ----------
function solid(F, sx, sz, y0, y1, o) { const b = Object.assign({ x: F.p[0], z: F.p[2], ux: F.x[0], uz: F.x[2], hx: sx / 2, hz: sz / 2, y0: F.p[1] + y0, y1: F.p[1] + y1 }, o); W.boxes.push(b); return b; }
const GC = 4;   // collision bucket size
function buildCollision() {
  let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const r of W.rooms) { x0 = Math.min(x0, r.x0); z0 = Math.min(z0, r.z0); x1 = Math.max(x1, r.x1); z1 = Math.max(z1, r.z1); }
  W.bx = Math.floor(x0) - 2; W.bz = Math.floor(z0) - 2; W.bw = Math.ceil(x1 - W.bx) + 2; W.bd = Math.ceil(z1 - W.bz) + 2;
  const nx = W.gx = Math.ceil(W.bw / GC), nz = W.gz = Math.ceil(W.bd / GC); W.sg = Array.from({ length: nx * nz }, () => []); W.bg = Array.from({ length: nx * nz }, () => []);
  const put = (g, a, b, c, d, it) => { for (let j = clamp(Math.floor((b - W.bz) / GC), 0, nz - 1); j <= clamp(Math.floor((d - W.bz) / GC), 0, nz - 1); j++) for (let i = clamp(Math.floor((a - W.bx) / GC), 0, nx - 1); i <= clamp(Math.floor((c - W.bx) / GC), 0, nx - 1); i++) g[i + j * nx].push(it); };
  for (const s of W.segs) put(W.sg, Math.min(s.ax, s.bx) - 1, Math.min(s.az, s.bz) - 1, Math.max(s.ax, s.bx) + 1, Math.max(s.az, s.bz) + 1, s);
  for (const b of W.boxes) { const e = Math.hypot(b.hx, b.hz) + 1; put(W.bg, b.x - e, b.z - e, b.x + e, b.z + e, b); }
  // half-metre maps: which room a cell belongs to, and where things can walk
  const N = W.nc = .5, cw = W.cw = Math.ceil(W.bw / N), ch = W.ch = Math.ceil(W.bd / N); W.rmap = new Int16Array(cw * ch).fill(-1); W.walk = new Uint8Array(cw * ch); W.see = new Uint8Array(cw * ch * 4);
  const fill = (a, b, c, d, v) => { for (let j = Math.floor((b - W.bz) / N); j < Math.ceil((d - W.bz) / N); j++) for (let i = Math.floor((a - W.bx) / N); i < Math.ceil((c - W.bx) / N); i++) if (i >= 0 && j >= 0 && i < cw && j < ch) W.rmap[i + j * cw] = v; };
  for (const r of W.rooms) if (r.kind === 'box') fill(r.x0, r.z0, r.x1, r.z1, r.idx); for (const d of W.doors) fill(d.lo[0], d.lo[2], d.hi[0], d.hi[2], 1000 + d.idx); for (const f of W.caves) f.fill();
  for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) { const x = W.bx + (i + .5) * N, z = W.bz + (j + .5) * N, k = i + j * cw; if (W.rmap[k] < 0) continue; W.walk[k] = freeAt(x, z, .33, true) ? 1 : 0; }
  // quarter-metre sight map: 1 = wall or tall prop
  const M = W.nm = .25, mw = W.mw = cw * 2, mh = W.mh = ch * 2; W.see.fill(1);
  for (let j = 0; j < mh; j++) for (let i = 0; i < mw; i++) { const x = W.bx + (i + .5) * M, z = W.bz + (j + .5) * M; if (inRoom(x, z)) W.see[i + j * mw] = 0; }
  for (const b of W.boxes) if (b.y1 - floorY(b.x, b.z) > 1.35 && !b.thin) { const e = Math.hypot(b.hx, b.hz); for (let j = Math.floor((b.z - e - W.bz) / M); j <= (b.z + e - W.bz) / M; j++) for (let i = Math.floor((b.x - e - W.bx) / M); i <= (b.x + e - W.bx) / M; i++) { const x = W.bx + (i + .5) * M - b.x, z = W.bz + (j + .5) * M - b.z; if (Math.abs(x * b.ux + z * b.uz) < b.hx && Math.abs(-x * b.uz + z * b.ux) < b.hz) W.see[i + j * mw] = 2; } }
}
const cellOf = (x, z) => { const i = Math.floor((x - W.bx) / W.nc), j = Math.floor((z - W.bz) / W.nc); return i < 0 || j < 0 || i >= W.cw || j >= W.ch ? -1 : i + j * W.cw; };
function inRoom(x, z) { for (const r of W.rooms) if (r.kind === 'box' && x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1) return true; for (const d of W.doors) if (x >= d.lo[0] && x <= d.hi[0] && z >= d.lo[2] && z <= d.hi[2]) return true; for (const c of W.caves) if (c.inside(x, z)) return true; return false; }
function roomAt(x, z) { if (!W.rmap) return W.rooms.find(r => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1) || null; const k = cellOf(x, z); if (k < 0) return null; const v = W.rmap[k]; if (v < 0) return null; if (v >= 1000) { const d = W.doors[v - 1000]; return (d.ax ? z : x) < (d.p0 + d.p1) / 2 === ((d.ax ? d.A.z1 : d.A.x1) <= d.p0 + .01) ? d.A : d.B; } return W.rooms[v]; }
function doorAt(x, z) { const k = cellOf(x, z); if (k < 0) return null; const v = W.rmap[k]; return v >= 1000 ? W.doors[v - 1000] : null; }
function floorY(x, z) { for (const c of W.caves) if (x > c.r.x0 && x < c.r.x1 && z > c.r.z0 && z < c.r.z1 && c.dist(x, z) < .8) return c.floor(x, z); if (W.rmap) { const d = doorAt(x, z); if (d) return d.y; } const r = roomAt(x, z); if (!r) return 0; if (W.lift && r === W.lift.r) return W.lift.y; return r.y; }
function ceilY(x, z) { for (const c of W.caves) if (c.inside(x, z)) return c.ceil(x, z); const r = roomAt(x, z), d = doorAt(x, z); return d ? d.y + d.h : r ? r.y + r.h : 3; }
// push a circle out of walls, props and closed doors; returns the corrected position
function collide(p, rad, o) {
  let x = p[0], z = p[2]; const y = p[1], noBox = o && o.noBox; let hit = null;
  for (let it = 0; it < 3; it++) {
    const gi = clamp(Math.floor((x - W.bx) / GC), 0, W.gx - 1), gj = clamp(Math.floor((z - W.bz) / GC), 0, W.gz - 1), k = gi + gj * W.gx;
    for (const s of W.sg[k]) { const dx = s.bx - s.ax, dz = s.bz - s.az, l2 = dx * dx + dz * dz || 1e-6, t = clamp(((x - s.ax) * dx + (z - s.az) * dz) / l2, 0, 1), cx = s.ax + dx * t, cz = s.az + dz * t, ex = x - cx, ez = z - cz, R1 = rad + s.off, d2 = ex * ex + ez * ez; if (d2 >= R1 * R1) continue; const d = Math.sqrt(d2), sd = ex * s.nx + ez * s.nz; if (t > 0 && t < 1) { x += s.nx * (R1 - sd); z += s.nz * (R1 - sd); } else if (d > 1e-5) { x += ex / d * (R1 - d); z += ez / d * (R1 - d); } hit = s; }
    if (!noBox) for (const b of W.bg[k]) { if (b.off || (b.gate && o && o.noDoor) || b.y1 < y + .3 || b.y0 > y + 1.7) continue; const px = x - b.x, pz = z - b.z, u = px * b.ux + pz * b.uz, v = -px * b.uz + pz * b.ux, cu = clamp(u, -b.hx, b.hx), cv = clamp(v, -b.hz, b.hz); let eu = u - cu, ev = v - cv; const d2 = eu * eu + ev * ev; if (d2 >= rad * rad) continue; let ou, ov; if (d2 > 1e-8) { const d = Math.sqrt(d2), k2 = (rad - d) / d; ou = eu * k2; ov = ev * k2; } else { const a = b.hx - Math.abs(u), c = b.hz - Math.abs(v); if (a < c) { ou = (a + rad) * Math.sign(u || 1); ov = 0; } else { ou = 0; ov = (c + rad) * Math.sign(v || 1); } } x += ou * b.ux - ov * b.uz; z += ou * b.uz + ov * b.ux; hit = b; }
    if (!o || !o.noDoor) for (const d of W.doors) { if (d.t > .6 || d.kind === 'arch') continue; const m = (d.p0 + d.p1) / 2, q = d.ax ? z - m : x - m, e = d.ax ? x - d.at : z - d.at; if (Math.abs(e) < d.w / 2 + .1 && Math.abs(q) < rad + .1) { const t = (q < 0 ? -1 : 1) * (rad + .1); if (d.ax) z = m + t; else x = m + t; hit = d; } }
  }
  return [x, y, z, hit];
}
const NODOOR = { noDoor: true };
function freeAt(x, z, rad, noDoor) { const q = collide([x, floorY(x, z), z], rad, noDoor ? NODOOR : null); return Math.hypot(q[0] - x, q[2] - z) < .09; }
// can a sight line pass (walls, tall props, closed doors)?
function sight(ax, az, bx, bz, wallsOnly) {
  const M = W.nm, dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz), n = Math.ceil(L / (M * .8)); for (let i = 1; i < n; i++) { const t = i / n, x = ax + dx * t, z = az + dz * t, a = Math.floor((x - W.bx) / M), b = Math.floor((z - W.bz) / M); if (a < 0 || b < 0 || a >= W.mw || b >= W.mh) return false; const v = W.see[a + b * W.mw]; if (v === 1 || (v === 2 && !wallsOnly)) return false; }
  for (const d of W.doors) { if (d.t > .5 || d.kind === 'arch') continue; const m = (d.p0 + d.p1) / 2, q0 = (d.ax ? az : ax) - m, q1 = (d.ax ? bz : bx) - m; if (q0 * q1 < 0) { const t = q0 / (q0 - q1), e = (d.ax ? ax + dx * t : az + dz * t) - d.at; if (Math.abs(e) < d.w / 2 + .05) return false; } }
  return true;
}

// ---------- exact ray tests against everything that was built ----------
function buildRays() {
  let n = 0; for (const c of W.chunks) n += c.mb.idx.length / 3; const T = new Float32Array(n * 9), L = new Uint8Array(n); let t = 0;
  for (const c of W.chunks) { const m = c.mb, s = m.st >> 2; for (let i = 0; i < m.idx.length; i += 3) { if (m.u8[m.idx[i] * m.st + 31] & F_SWAY) continue; for (let k = 0; k < 3; k++) { const o = m.idx[i + k] * s; T[t * 9 + k * 3] = m.f[o]; T[t * 9 + k * 3 + 1] = m.f[o + 1]; T[t * 9 + k * 3 + 2] = m.f[o + 2]; } L[t] = m.u8[m.idx[i] * m.st + 28]; t++; } } n = t;
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < n * 9; i += 3) for (let k = 0; k < 3; k++) { const v = T[i + k]; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; }
  const C = 1, d = [0, 1, 2].map(k => Math.max(1, Math.floor((hi[k] - lo[k]) / C) + 1)), cnt = new Uint32Array(d[0] * d[1] * d[2] + 1), rng = (i, f) => { const a = [0, 0, 0], b = [0, 0, 0]; for (let k = 0; k < 3; k++) { const p = T[i * 9 + k], q = T[i * 9 + 3 + k], r = T[i * 9 + 6 + k]; a[k] = clamp(Math.floor((Math.min(p, q, r) - .01 - lo[k]) / C), 0, d[k] - 1); b[k] = clamp(Math.floor((Math.max(p, q, r) + .01 - lo[k]) / C), 0, d[k] - 1); } for (let z = a[2]; z <= b[2]; z++) for (let y = a[1]; y <= b[1]; y++) for (let x = a[0]; x <= b[0]; x++) f(x + d[0] * (y + d[1] * z)); };
  for (let i = 0; i < n; i++) rng(i, c => cnt[c + 1]++); for (let i = 1; i < cnt.length; i++) cnt[i] += cnt[i - 1]; const it = new Uint32Array(cnt[cnt.length - 1]), at = cnt.slice(); for (let i = 0; i < n; i++) rng(i, c => { it[at[c]++] = i; });
  W.tri = { T, L, lo, hi, d, C, cnt, it, n };
}
function rayTri(o, d, max) {
  const g = W.tri; if (!g) return null; const { T, L, lo, d: D, C, cnt, it } = g; let t0 = 0, t1 = max; for (let k = 0; k < 3; k++) { const inv = 1 / (d[k] || 1e-9); let a = (lo[k] - o[k]) * inv, b = (lo[k] + D[k] * C - o[k]) * inv; if (a > b) [a, b] = [b, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, b); } if (t0 > t1) return null;
  const p = V.mad(o, d, t0 + 1e-4), c = [0, 1, 2].map(k => clamp(Math.floor((p[k] - lo[k]) / C), 0, D[k] - 1)), st = d.map(v => v < 0 ? -1 : 1), dt = d.map(v => Math.abs(C / (v || 1e-9))), nx = [0, 1, 2].map(k => ((c[k] + (st[k] > 0 ? 1 : 0)) * C + lo[k] - o[k]) / (d[k] || 1e-9 * st[k])); let best = max, bi = -1;
  for (let guard = 0; guard < 400; guard++) {
    const cell = c[0] + D[0] * (c[1] + D[1] * c[2]); for (let q = cnt[cell]; q < cnt[cell + 1]; q++) { const i = it[q] * 9, ax = T[i], ay = T[i + 1], az = T[i + 2], e1x = T[i + 3] - ax, e1y = T[i + 4] - ay, e1z = T[i + 5] - az, e2x = T[i + 6] - ax, e2y = T[i + 7] - ay, e2z = T[i + 8] - az, px = d[1] * e2z - d[2] * e2y, py = d[2] * e2x - d[0] * e2z, pz = d[0] * e2y - d[1] * e2x, det = e1x * px + e1y * py + e1z * pz; if (Math.abs(det) < 1e-10) continue; const iv = 1 / det, tx = o[0] - ax, ty = o[1] - ay, tz = o[2] - az, u = (tx * px + ty * py + tz * pz) * iv; if (u < -1e-5 || u > 1.00001) continue; const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x, v = (d[0] * qx + d[1] * qy + d[2] * qz) * iv; if (v < -1e-5 || u + v > 1.00001) continue; const t = (e2x * qx + e2y * qy + e2z * qz) * iv; if (t > 1e-4 && t < best) { best = t; bi = it[q]; } }
    const k = nx[0] < nx[1] ? (nx[0] < nx[2] ? 0 : 2) : nx[1] < nx[2] ? 1 : 2; if (nx[k] > best || nx[k] > t1 + 1) break; c[k] += st[k]; if (c[k] < 0 || c[k] >= D[k]) break; nx[k] += dt[k];
  }
  if (bi < 0) return null; const i = bi * 9; let n = V.norm(V.cross([T[i + 3] - T[i], T[i + 4] - T[i + 1], T[i + 5] - T[i + 2]], [T[i + 6] - T[i], T[i + 7] - T[i + 1], T[i + 8] - T[i + 2]])); if (V.dot(n, d) > 0) n = V.scl(n, -1); return { t: best, n, L: L[bi], p: V.mad(o, d, best) };
}
function rayWorld(o, d, max) { // built geometry plus door leaves
  let h = rayTri(o, d, max); for (const q of W.doors) { if (q.kind === 'arch' || q.t > .85) continue; const m = (q.p0 + q.p1) / 2, k = q.ax ? 2 : 0; if (Math.abs(d[k]) < 1e-6) continue; const t = (m - o[k]) / d[k]; if (t < 0 || t > (h ? h.t : max)) continue; const p = V.mad(o, d, t), e = Math.abs((q.ax ? p[0] : p[2]) - q.at); if (e < q.w / 2 && e > q.t * q.w / 2 && p[1] > q.y && p[1] < q.y + q.h) { const n = [0, 0, 0]; n[k] = d[k] > 0 ? -1 : 1; h = { t, n, L: L_STEEL, p, door: q }; } } return h;
}

// ---------- light volume: bounced light on a one-metre grid, spread through open space ----------
function lightOn(L) { return L.mode === 'off' || L.dead ? 0 : L.grp === 'main' ? (W.power ? 1 : 0) : L.grp === 'emerg' ? (W.power ? 0 : 1) : 1; }
function buildVolume() {
  const S = 1, HY = 1.1; let top = 3, bot = 0; for (const r of W.rooms) { top = Math.max(top, r.y + r.h); bot = Math.min(bot, r.y); } const nx = Math.ceil(W.bw / S), nz = Math.ceil(W.bd / S), ny = Math.min(28, Math.ceil((top - bot) / HY) + 1), N = nx * ny * nz, open = new Uint8Array(N), src = new Float32Array(N * 3);
  const at = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) { const x = W.bx + (i + .5) * S, z = W.bz + (k + .5) * S; let a = inRoom(x, z) ? [x, z] : null; if (!a) for (const [e, f] of [[.3, 0], [-.3, 0], [0, .3], [0, -.3]]) if (inRoom(x + e, z + f)) { a = [x + e, z + f]; break; } if (!a) continue; const f = floorY(a[0], a[1]), c = ceilY(a[0], a[1]); for (let j = 0; j < ny; j++) { const y = bot + (j + .5) * HY; if (y > f - HY * .5 && y < c + HY * .5) open[at(i, j, k)] = 1; } }
  for (const L of W.lights) { const on = lightOn(L) * (L.mode === 'flicker' ? .75 : L.mode === 'broken' ? .25 : L.mode === 'pulse' ? .6 : L.rot ? .25 : 1); if (!on || !L.vol) continue; const R0 = L.range, i0 = Math.max(0, Math.floor((L.p[0] - R0 - W.bx) / S)), i1 = Math.min(nx - 1, Math.floor((L.p[0] + R0 - W.bx) / S)), k0 = Math.max(0, Math.floor((L.p[2] - R0 - W.bz) / S)), k1 = Math.min(nz - 1, Math.floor((L.p[2] + R0 - W.bz) / S));
    for (let k = k0; k <= k1; k++) for (let i = i0; i <= i1; i++) { const x = W.bx + (i + .5) * S, z = W.bz + (k + .5) * S; let seen = -1; for (let j = 0; j < ny; j++) { const q = at(i, j, k); if (!open[q]) continue; const y = bot + (j + .5) * HY, dx = x - L.p[0], dy = y - L.p[1], dz = z - L.p[2], d2 = dx * dx + dy * dy + dz * dz; if (d2 > R0 * R0) continue; if (seen < 0) seen = sight(L.p[0], L.p[2], x, z, true) ? 1 : 0; if (!seen) break; const d = Math.sqrt(d2) || 1; let c = 1; if (L.cosO > -1.5) { const cs = (dx * L.dir[0] + dy * L.dir[1] + dz * L.dir[2]) / d; c = .06 + .94 * smooth(L.cosO, L.cosI, cs); } const w = 1 - d2 / (R0 * R0), e = L.I * on * c * w * w / (d2 + 1.2); src[q * 3] += e * L.col[0]; src[q * 3 + 1] += e * L.col[1]; src[q * 3 + 2] += e * L.col[2]; } } }
  // light that lands near a surface bounces; then let it spread
  const cur = new Float32Array(N * 3); let nxt = new Float32Array(N * 3), a = cur; const D = [1, -1, nx, -nx, nx * ny, -nx * ny];
  for (let q = 0; q < N; q++) if (open[q]) { let s = 0; for (const d of D) { const n = q + d; if (n < 0 || n >= N || !open[n]) s++; } const f = .10 + .13 * s; src[q * 3] *= f; src[q * 3 + 1] *= f; src[q * 3 + 2] *= f; }
  a.set(src); const occ = []; for (let q = 0; q < N; q++) if (open[q]) occ.push(q);
  for (let it = 0; it < 14; it++) { for (const q of occ) { let r = 0, g = 0, b = 0; for (const d of D) { const n = q + d; if (n >= 0 && n < N && open[n]) { r += a[n * 3]; g += a[n * 3 + 1]; b += a[n * 3 + 2]; } else { r += a[q * 3] * .55; g += a[q * 3 + 1] * .55; b += a[q * 3 + 2] * .55; } } nxt[q * 3] = src[q * 3] * .35 + r * .147; nxt[q * 3 + 1] = src[q * 3 + 1] * .35 + g * .147; nxt[q * 3 + 2] = src[q * 3 + 2] * .35 + b * .147; } const t = a; a = nxt; nxt = t; }
  const out = new Float32Array(N * 4); for (let q = 0; q < N; q++) if (open[q]) { out[q * 4] = a[q * 3]; out[q * 4 + 1] = a[q * 3 + 1]; out[q * 4 + 2] = a[q * 3 + 2]; out[q * 4 + 3] = 1; }
  for (let it = 0; it < 2; it++) { const p = out.slice(); for (let q = 0; q < N; q++) if (!p[q * 4 + 3]) { let r = 0, g = 0, b = 0, n = 0; for (const d of D) { const m = q + d; if (m >= 0 && m < N && p[m * 4 + 3]) { r += p[m * 4]; g += p[m * 4 + 1]; b += p[m * 4 + 2]; n++; } } if (n) { out[q * 4] = r / n; out[q * 4 + 1] = g / n; out[q * 4 + 2] = b / n; out[q * 4 + 3] = 1; } } }
  const V0 = W.vol && W.vol.nx === nx && W.vol.ny === ny && W.vol.nz === nz ? W.vol : null, tex = V0 ? V0.tex : gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + TU.uVol); gl.bindTexture(gl.TEXTURE_3D, tex);
  if (!V0) { if (W.vol) gl.deleteTexture(W.vol.tex); gl.texStorage3D(gl.TEXTURE_3D, 1, gl.RGBA16F, nx, ny, nz); for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, p, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); }
  gl.texSubImage3D(gl.TEXTURE_3D, 0, 0, 0, 0, nx, ny, nz, gl.RGBA, gl.FLOAT, out); gl.activeTexture(gl.TEXTURE0);
  W.vol = { tex, nx, ny, nz, S, HY, bot, data: out, size: [nx * S, ny * HY, nz * S] };
}
function volAt(p) { const v = W.vol; if (!v) return 0; const i = clamp(Math.floor((p[0] - W.bx) / v.S), 0, v.nx - 1), j = clamp(Math.floor((p[1] - v.bot) / v.HY), 0, v.ny - 1), k = clamp(Math.floor((p[2] - W.bz) / v.S), 0, v.nz - 1), q = (i + v.nx * (j + v.ny * k)) * 4; return v.data[q] * .3 + v.data[q + 1] * .55 + v.data[q + 2] * .15; }

// ---------- finish: turn everything into meshes and maps ----------
function finishWorld() {
  for (const r of W.rooms) buildRoom(r); for (const d of W.doors) { buildDoor(d); for (const r of [d.A, d.B]) if (r.kind === 'cave') bulkhead(r, d); }
  buildCollision(); buildRays();
  for (const c of W.chunks) { c.tris = c.mb.idx.length / 3; if (c.mb.nv) { const b = c.mb.bounds(); c.lo = b.lo; c.hi = b.hi; c.mesh = c.mb.build(); } if (c.db.nv) c.dmesh = c.db.build(); c.mb = c.db = null; }
  for (const r of W.rooms) { r.near = [r]; for (const d of r.doors) { const o = d.A === r ? d.B : d.A; if (!r.near.includes(o)) r.near.push(o); } }
  for (const d of W.doors) d.leaf = doorLeaf(d);
  decUpload(); buildVolume();
}
const leafCache = {};
function doorLeaf(d) { // one half of a sliding door: origin at the closing edge, on the floor
  if (d.kind === 'arch') return null; const st = d.style || 'std', k = d.w + '|' + d.h + st; if (leafCache[k]) return leafCache[k]; const m = new MB(false, 1024), w = d.w / 2, h = d.h, F = IDF(), c = st === 'heavy' ? [.36, .37, .38] : st === 'med' ? [.78, .82, .82] : [.52, .54, .54];
  m.m(L_PAINT, c, NI).box(fmove(F, w / 2, h / 2, 0), w - .006, h - .01, .12, .012); m.m(L_PANEL, [c[0] * .8, c[1] * .8, c[2] * .8], { fl: F_NOINF, uvs: 1.2 }); for (const s of [-1, 1]) { m.box(fmove(F, w * .54, h * .7, s * .064), w * .72, h * .4, .02, .01); m.box(fmove(F, w * .54, h * .26, s * .064), w * .72, h * .36, .02, .01); }
  m.m(L_HAZARD, [1, 1, 1], NI); for (const s of [-1, 1]) m.box(fmove(F, .07, h / 2, s * .062), .1, h - .06, .012, .003); m.m(L_STEEL, [.5, .5, .5], NI); for (const s of [-1, 1]) { m.box(fmove(F, w * .54, h * .485, s * .075), w * .6, .035, .03, .006); for (const y of [.12, .92]) m.cyl(frot(fmove(F, w * .8, h * y, s * .066), 'x', PI / 2), .02, .016, 8, .004); } m.m(L_RUBBER, [.06, .06, .06], NI).box(fmove(F, .004, h / 2, 0), .016, h - .02, .09, .004);
  return leafCache[k] = m.build();
}

// ---------- navigation: distance to the player over the walk map ----------
const NAV = { dist: null, t: 0, q: null };
function navUpdate(px, pz) {
  const n = W.cw * W.ch; if (!NAV.dist || NAV.dist.length !== n) { NAV.dist = new Float32Array(n); NAV.q = new Int32Array(n * 4); }
  const D = NAV.dist, Q = NAV.q, cw = W.cw; D.fill(1e6); let s = cellOf(px, pz); if (s < 0) return; if (!W.walk[s]) { let b = -1, bd = 1e9; for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) { const c = s + i + j * cw; if (c >= 0 && c < n && W.walk[c] && i * i + j * j < bd) { bd = i * i + j * j; b = c; } } if (b < 0) return; s = b; }
  const shut = new Set(); for (const d of W.doors) if (d.kind !== 'arch' && (d.lock || d.seal)) shut.add(1000 + d.idx);
  let h = 0, t = 0; Q[t++] = s; D[s] = 0; const N = n * 4, mv = [1, -1, cw, -cw, 1 + cw, 1 - cw, -1 + cw, -1 - cw];
  while (h !== t) { const c = Q[h++]; if (h === N) h = 0; const d = D[c]; for (let k = 0; k < 8; k++) { const e = c + mv[k]; if (e < 0 || e >= n || !W.walk[e] || (W.rmap[e] >= 1000 && shut.has(W.rmap[e]))) continue; if (k > 3 && (!W.walk[c + (mv[k] > 0 ? cw : -cw)] || !W.walk[c + (((mv[k] % cw) + cw) % cw === 1 ? 1 : -1)])) continue; const nd = d + (k > 3 ? .707 : .5); if (nd < D[e] - 1e-4) { D[e] = nd; Q[t++] = e; if (t === N) t = 0; } } }
}
const navDist = (x, z) => { const c = cellOf(x, z); return c < 0 || !NAV.dist ? 1e6 : NAV.dist[c]; };
// direction that brings a walker closer to the player (or to a goal field)
function navDir(x, z, F) {
  const D = F || NAV.dist; if (!D) return [0, 0]; const c = cellOf(x, z); if (c < 0) return [0, 0]; const cw = W.cw; let bx = 0, bz = 0, bd = D[c];
  if (bd >= 1e6) { let q = 1e9; for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) { const e = c + i + j * cw; if (e < 0 || e >= D.length || D[e] >= 1e6) continue; const d2 = i * i + j * j; if (d2 < q) { q = d2; bx = i; bz = j; } } const l = Math.hypot(bx, bz); return l ? [bx / l, bz / l] : [0, 0]; }
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { if (!i && !j) continue; const e = c + i + j * cw; if (e < 0 || e >= D.length || D[e] >= 1e6) continue; if (i && j && (D[c + i] >= 1e6 || D[c + j * cw] >= 1e6)) continue; if (D[e] < bd - 1e-3) { bd = D[e]; bx = W.bx + ((c % cw) + i + .5) * W.nc - x; bz = W.bz + (Math.floor(c / cw) + j + .5) * W.nc - z; } }
  const l = Math.hypot(bx, bz); return l > 1e-4 ? [bx / l, bz / l] : [0, 0];
}

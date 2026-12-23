// Effects: soft particles, gore chunks, shell casings, stains, flashes, electric arcs.
const PS = 26, PT = { cap: 2800, n: 0, d: new Float32Array(2800 * 26), vao: null, buf: null, out: new Float32Array(3400 * 16), ord: [] };
// kinds: 0 soft, 1 streak, 2 smoke, 3 wet drop, 4 ring facing you, 5 flame, 6 ring lying on a surface
function part(p, v, life, s0, s1, col, a, o) {
  o = o || {}; const max = QUALITY[QI].parts; let i; if (PT.n < max) i = PT.n++; else i = Math.floor(Math.random() * max); const d = PT.d, q = i * PS;
  d[q] = p[0]; d[q + 1] = p[1]; d[q + 2] = p[2]; d[q + 3] = v[0]; d[q + 4] = v[1]; d[q + 5] = v[2]; d[q + 6] = life; d[q + 7] = life; d[q + 8] = s0; d[q + 9] = s1; d[q + 10] = col[0]; d[q + 11] = col[1]; d[q + 12] = col[2]; d[q + 13] = a;
  d[q + 14] = o.k || 0; d[q + 15] = o.add || 0; d[q + 16] = o.g || 0; d[q + 17] = o.drag || 0; d[q + 18] = o.lit === undefined ? 1 : o.lit; d[q + 19] = o.soft || .2; d[q + 20] = o.rot === undefined ? Math.random() * TAU : o.rot; d[q + 21] = o.vr || 0; d[q + 22] = Math.random() * 40; d[q + 23] = o.stain || 0; d[q + 24] = o.str || .03; d[q + 25] = o.fin === undefined ? .12 : o.fin;
}
const rv3 = (s) => { let x, y, z, l; do { x = Math.random() * 2 - 1; y = Math.random() * 2 - 1; z = Math.random() * 2 - 1; l = x * x + y * y + z * z; } while (l > 1); return [x * s, y * s, z * s]; };
const ICHOR = [.32, .030, .055], BILE = [.42, .62, .06], DULL = [.13, .13, .14], WHITE3 = [1, 1, 1];
const FX = {
  sparks(p, n, dir, sp, col) { col = col || [9, 4.6, 1.5]; for (let i = 0; i < n; i++) part(p, V.add(V.scl(dir || [0, 1, 0], sp * (.3 + Math.random() * .7)), rv3(sp * .55)), .18 + Math.random() * .4, .006, .003, col, 0, { k: 1, add: 1, g: 9, drag: 1.2, lit: 0, str: .035, fin: 0 }); },
  goo(p, dir, n, sp, col, stain) { col = col || ICHOR; if (!OPT.gore && col === ICHOR) { n = Math.ceil(n * .3); col = DULL; stain = false; } for (let i = 0; i < n; i++) { const s = .008 + Math.random() * Math.random() * .035; part(p, V.add(V.scl(dir, sp * (.2 + Math.random() * .9)), rv3(sp * .45)), .5 + Math.random() * .6, s, s * .7, col, 1, { k: 3, g: 10, drag: .5, fin: 0, stain: stain === false ? 0 : Math.random() < .35 ? 1 : 0, soft: .01 }); } },
  mist(p, n, sz, col, a) { if (!OPT.gore && (!col || col === ICHOR)) { n = Math.ceil(n * .5); col = DULL; } for (let i = 0; i < n; i++) part(V.add(p, rv3(sz * .3)), rv3(.5), .5 + Math.random() * .6, sz * .4, sz * 1.3, col || ICHOR, a || .4, { k: 2, drag: 2.5, vr: rr(-1, 1), fin: .05 }); },
  smoke(p, n, sz, col, a, up) { for (let i = 0; i < n; i++) part(V.add(p, rv3(sz * .3)), V.add(rv3(.35), [0, up === undefined ? .5 : up, 0]), 1.1 + Math.random() * 1.3, sz * .5, sz * 1.7, col || [.30, .30, .31], a || .3, { k: 2, drag: 1.3, vr: rr(-.6, .6) }); },
  steam(p, dir, sp, sz) { part(p, V.add(V.scl(dir, sp), rv3(sp * .16)), .7 + Math.random() * .8, sz * .25, sz * 2.1, [.62, .66, .70], .17, { k: 2, drag: 1.6, g: -.5, vr: rr(-1, 1), fin: .1, soft: .3 }); },
  dust(p, n, n3, sz) { for (let i = 0; i < n; i++) part(p, V.add(V.scl(n3 || [0, 1, 0], .6 + Math.random()), rv3(.6)), .5 + Math.random() * .7, .03, (sz || .3) * (.7 + Math.random() * .6), SKY.storm ? [.62, .70, .78] : [.42, .40, .37], .30, { k: 2, drag: 3, vr: rr(-1, 1), fin: .02 }); },
  flame(p, v, sz, life) { part(p, v, life || .45, sz * .45, sz, [3.6, 2.1, 1.1], 0, { k: 5, add: 1, drag: 1.6, g: -1.6, lit: 0, vr: 0, rot: 0, soft: .25, fin: .04 }); },
  ember(p, n, sp) { for (let i = 0; i < n; i++) part(p, V.add(rv3(sp), [0, sp * .8, 0]), .6 + Math.random() * 1.1, .009, .003, [8, 2.6, .5], 0, { add: 1, g: -.8, drag: 1.1, lit: 0 }); },
  ring(p, n, r, col, life) { part(p, [0, 0, 0], life || .45, r * .1, r, col, 0, { k: 6, add: 1, lit: 0, soft: .05, fin: 0 }); const q = (PT.n - 1) * PS; PT.d[q + 3] = n[0] * 1e-4; PT.d[q + 4] = n[1] * 1e-4; PT.d[q + 5] = n[2] * 1e-4; },
  glint(p, col, s, life) { part(p, rv3(.05), life || .5, s, s * .3, col, 0, { add: 1, lit: 0, fin: .3 }); },
};
function partsUpdate(dt) {
  const d = PT.d; for (let i = 0; i < PT.n; i++) { const q = i * PS; d[q + 6] -= dt; if (d[q + 6] <= 0) { const j = --PT.n * PS; if (j !== q) d.copyWithin(q, j, j + PS); i--; continue; }
    if (d[q + 14] === 6) continue; const k = Math.exp(-d[q + 17] * dt); d[q + 3] *= k; d[q + 4] = d[q + 4] * k - d[q + 16] * dt; d[q + 5] *= k; d[q] += d[q + 3] * dt; d[q + 1] += d[q + 4] * dt; d[q + 2] += d[q + 5] * dt; d[q + 20] += d[q + 21] * dt;
    if (d[q + 16] > 5 && (i & 1) === (frameNo & 1)) { const y = floorY(d[q], d[q + 2]); if (d[q + 1] < y + .01) { if (d[q + 23]) stainAt([d[q], y, d[q + 2]], [0, 1, 0], .10 + Math.random() * .16, 'splat'); d[q + 6] = 0; } } }
}
function partsDraw() {
  const q = QUALITY[QI], P = PROG.part, C = CAM; if (!PT.vao) { PT.vao = gl.createVertexArray(); PT.buf = gl.createBuffer(); PT.cb = gl.createBuffer(); gl.bindVertexArray(PT.vao); gl.bindBuffer(gl.ARRAY_BUFFER, PT.cb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ARRAY_BUFFER, PT.buf); gl.bufferData(gl.ARRAY_BUFFER, PT.out.byteLength, gl.DYNAMIC_DRAW); for (let i = 0; i < 4; i++) { gl.enableVertexAttribArray(1 + i); gl.vertexAttribPointer(1 + i, 4, gl.FLOAT, false, 64, i * 16); gl.vertexAttribDivisor(1 + i, 1); } gl.bindVertexArray(null); }
  const d = PT.d, o = PT.out, ord = []; for (let i = 0; i < PT.n; i++) { const a = i * PS, z = (d[a] - C.p[0]) * C.f[0] + (d[a + 1] - C.p[1]) * C.f[1] + (d[a + 2] - C.p[2]) * C.f[2]; if (z > -.3 && z < 45) ord.push([z, i]); } ord.sort((a, b) => b[0] - a[0]);
  let n = 0; const put = (x, y, z, s, r, g, b, a, ax, ay, az, k, rot, lit, soft, seed) => { if (n >= 3400) return; const e = n++ * 16; o[e] = x; o[e + 1] = y; o[e + 2] = z; o[e + 3] = s; o[e + 4] = r; o[e + 5] = g; o[e + 6] = b; o[e + 7] = a; o[e + 8] = ax; o[e + 9] = ay; o[e + 10] = az; o[e + 11] = k; o[e + 12] = rot; o[e + 13] = lit; o[e + 14] = soft; o[e + 15] = seed; };
  for (const [, i] of ord) { const a = i * PS, t = 1 - d[a + 6] / d[a + 7], fi = d[a + 25] > 0 ? Math.min(1, t / d[a + 25]) : 1, al = fi * (1 - Math.pow(t, 2.2)), s = lerp(d[a + 8], d[a + 9], Math.sqrt(t)), k = d[a + 14], add = d[a + 15], op = add ? al : al * d[a + 13]; let ax = 0, ay = 0, az = 0; if (k === 1) { const m = d[a + 24]; ax = -d[a + 3] * m; ay = -d[a + 4] * m; az = -d[a + 5] * m; } else if (k === 6) { ax = d[a + 3] * 1e4; ay = d[a + 4] * 1e4; az = d[a + 5] * 1e4; }
    put(d[a], d[a + 1], d[a + 2], s, d[a + 10] * op, d[a + 11] * op, d[a + 12] * op, add ? 0 : op, ax, ay, az, k, d[a + 20], d[a + 18], d[a + 19], d[a + 22]); }
  // motes hanging in the air around the player: dust, spores, snow
  const M = AIR, cnt = Math.round(M.n * [.25, .5, 1, 1.5][QI]), t = G.time, B = M.box; while (M.m.length < cnt) M.m.push([Math.random() * B, Math.random() * B, Math.random() * B, Math.random() * 40, .5 + Math.random()]); const wr = (v, c) => c + (((v - c) % B) + B) % B - B / 2;
  for (let i = 0; i < cnt; i++) { const m = M.m[i], x = wr(m[0] + M.v[0] * t + Math.sin(t * .23 + m[3]) * .4, C.p[0]), y = wr(m[1] + M.v[1] * t * m[4] + Math.sin(t * .17 + m[3] * 2) * .25, C.p[1]), z = wr(m[2] + M.v[2] * t + Math.cos(t * .19 + m[3]) * .4, C.p[2]), f = (x - C.p[0]) * C.f[0] + (y - C.p[1]) * C.f[1] + (z - C.p[2]) * C.f[2]; if (f < .35) continue; const e = Math.min(1, Math.max(0, (B * .5 - Math.hypot(x - C.p[0], z - C.p[2])) * .6)); if (M.glow) put(x, y, z, M.s * m[4], M.c[0] * M.glow * e, M.c[1] * M.glow * e, M.c[2] * M.glow * e, 0, 0, 0, 0, 0, 0, 0, .05, m[3]); else if (M.str) put(x, y, z, M.s * m[4], M.c[0] * M.a * e, M.c[1] * M.a * e, M.c[2] * M.a * e, M.a * e, M.v[0] * M.str, M.v[1] * M.str, M.v[2] * M.str, 1, 0, 1, .05, m[3]); else put(x, y, z, M.s * m[4], M.c[0] * M.a * e, M.c[1] * M.a * e, M.c[2] * M.a * e, 0, 0, 0, 0, 0, 0, 1, .05, m[3]); }
  for (const g of GLOWS) put(g.p[0], g.p[1], g.p[2], g.s, g.c[0], g.c[1], g.c[2], 0, 0, 0, 0, 0, 0, 0, g.soft || .15, 0);
  for (const a of ARCS) { const k = a.t / a.d; for (let i = 0; i < a.pts.length - 1; i++) { const p = a.pts[i], q2 = a.pts[i + 1], w = a.w * k; put(p[0], p[1], p[2], w, a.c[0] * k, a.c[1] * k, a.c[2] * k, 0, q2[0] - p[0], q2[1] - p[1], q2[2] - p[2], 1, 0, 0, .03, 0); put(p[0], p[1], p[2], w * 5, a.c[0] * k * .07, a.c[1] * k * .07, a.c[2] * k * .07, 0, q2[0] - p[0], q2[1] - p[1], q2[2] - p[2], 1, 0, 0, .1, 0); } }
  if (!n) return; if (!PT.raw) { PT.raw = gl.createSampler(); for (const [k, v] of [[gl.TEXTURE_COMPARE_MODE, gl.NONE], [gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.samplerParameteri(PT.raw, k, v); gl.bindSampler(TU.uLampRaw, PT.raw); } bindTex('uLampRaw', LSH.tex); gl.useProgram(P.p); const pl = DYN.slice(0, 4), a4 = new Int32Array(4); pl.forEach((l, i) => a4[i] = l.i); gl.uniform1i(P.u.uPLN, pl.length); gl.uniform4iv(P.u.uPL, a4);
  gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(PT.vao); gl.bindBuffer(gl.ARRAY_BUFFER, PT.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, o, 0, n * 16); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); gl.disable(gl.BLEND); gl.bindVertexArray(null); bindTex('uLampRaw', null);
}
const AIR = { n: 110, box: 9, s: .006, a: .55, c: [1, 1, 1], v: [.02, -.02, .03], m: [], glow: 0, str: 0 };
const GLOWS = [];     // soft halos rebuilt every frame
const ARCS = [];      // electric bolts
function arc(a, b, c, w, d, jag) { const L = V.dist(a, b), n = Math.max(3, Math.round(L * 5)), F = lookF(a, V.sub(b, a)), pts = [a]; let u = 0, v = 0; for (let i = 1; i < n; i++) { const t = i / n, k = Math.sin(t * PI) * (jag || .16) * Math.min(2, L); u = u * .5 + (Math.random() - .5) * k; v = v * .5 + (Math.random() - .5) * k; pts.push(fpt(F, u * 2, v * 2, L * t)); } pts.push(b); ARCS.push({ pts, c: c || [3, 7, 14], w: w || .012, t: d || .09, d: d || .09 }); }
const FLASH = [];
function flash(p, col, I, range, dur) { if (OPT.calm) I *= .4; FLASH.push({ p: p.slice(), col, I, range, t: dur, d: dur }); }

// ---------- chunks and casings that bounce ----------
const GIBS = [], GB = {};
function gibsInit() {
  const mk = (seed, L, col, o) => { const m = new MB(false, 256), f = bodySDF([ell(0, [0, 0, 0], [.5, .34, .4]), ell(0, [.2, .15, .1], [.28, .26, .22], { k: .2 }), ell(0, [-.25, -.05, -.15], [.24, .2, .26], { k: .2 })], (x, y, z) => .12 * sn(x * 3 + seed, y * 3, z * 3)); skinBody(m, [ell(0, [0, 0, 0], [.5, .34, .4], { c: col, L }), ell(0, [.2, .15, .1], [.28, .26, .22], { k: .2, c: col, L }), ell(0, [-.25, -.05, -.15], [.24, .2, .26], { k: .2, c: col, L })], .11, { disp: (x, y, z) => .14 * sn(x * 3 + seed, y * 3, z * 3), gloss: o }); return m.build(); };
  GB.flesh = new Batch(mk(1, L_FLESH, [.85, .6, .6], .8), 96); GB.chitin = new Batch(mk(5, L_CHITIN, [.30, .26, .27], .9), 64); GB.bone = new Batch(mk(9, L_BONE, [.9, .86, .78], 1), 48); GB.cloth = new Batch(mk(13, L_CLOTH, [.72, .70, .64], 1), 48);
  const s = new MB(false, 128); s.m(L_STEEL, [.95, .74, .32], { fl: F_NOINF, gloss: .8 }).cyl(IDF(), .5, 2.2, 10, .06); s.m(L_STEEL, [.5, .4, .2], NI).cyl(IDF([0, -1.1, 0]), .56, .16, 10, .02); GB.brass = new Batch(s.build(), 48); const h = new MB(false, 128); h.m(L_RUBBER, [.72, .16, .1], NI).cyl(IDF([0, .25, 0]), .5, 1.9, 10, .05); h.m(L_STEEL, [.95, .78, .4], NI).cyl(IDF([0, -.85, 0]), .53, .5, 10, .05); GB.hull = new Batch(h.build(), 32);
  const g = new MB(false, 64); g.m(L_ICE, [.8, .9, 1], { fl: F_NOINF | F_TRI }).box(IDF(), .8, .6, .9, .2); GB.ice = new Batch(g.build(), 48); const z = new MB(false, 64); z.m(L_STEEL, [.5, .5, .5], NI).box(IDF(), .9, .16, .7, .04); GB.metal = new Batch(z.build(), 48);
  for (const k in GB) { GB[k].cast = k !== 'brass' && k !== 'hull'; SCN.batches.push(GB[k]); }
}
function gib(kind, p, v, s, life, tint) { if (!OPT.gore && (kind === 'flesh' || kind === 'bone')) return; if (GIBS.length > 90) GIBS.shift(); GIBS.push({ kind, p: p.slice(), v, s, t: life || 9, ax: V.norm(rv3(1)), a: Math.random() * TAU, w: rr(-14, 14), rest: false, tint, bl: kind === 'flesh' ? 2 : 0 }); }
function gibsUpdate(dt) {
  for (let i = GIBS.length - 1; i >= 0; i--) { const g = GIBS[i]; g.t -= dt; if (g.t <= 0) { GIBS.splice(i, 1); continue; } if (g.rest) continue; g.v[1] -= 11 * dt; const n = V.mad(g.p, g.v, dt), r = g.s * (g.kind === 'brass' || g.kind === 'hull' ? .5 : .35), y = floorY(n[0], n[2]) + r;
    if (n[1] < y) { n[1] = y; const hv = Math.abs(g.v[1]); if (g.bl && hv > 1.5) { g.bl--; stainAt([n[0], y - r, n[2]], [0, 1, 0], .16 + g.s * 1.2, 'splat'); } if (hv > 1 && (g.kind === 'brass' || g.kind === 'hull')) SND.tink(n, g.kind === 'hull'); g.v[1] = hv * .32; g.v[0] *= .55; g.v[2] *= .55; g.w *= .5; if (hv < .7) { g.rest = true; if (g.kind === 'brass' || g.kind === 'hull') { g.ax = [0, 0, 1]; g.a = PI / 2; } } }
    if (!inRoomFast(n[0], n[2])) { g.v[0] *= -.4; g.v[2] *= -.4; } else g.p = n; g.a += g.w * dt; }
}
const inRoomFast = (x, z) => { const c = cellOf(x, z); return c >= 0 && W.rmap[c] >= 0; };
function gibsDraw() { for (const k in GB) GB[k].clear(); for (const g of GIBS) { const F = { p: g.p, x: rotAxis([1, 0, 0], g.ax, g.a), y: rotAxis([0, 1, 0], g.ax, g.a), z: rotAxis([0, 0, 1], g.ax, g.a) }, s = g.s * Math.min(1, g.t * 2); GB[g.kind].add(F, s, g.tint); } }

// ---------- stains made while playing ----------
const STN = { list: [], b: {}, dirty: false };
function stainAt(p, n, size, kind, rot) { if (!OPT.gore && (kind === 'splat' || kind === 'smear')) return;
  const c = DCELL[kind] + (kind === 'splat' ? Math.floor(Math.random() * 4) : 0); if (!STN.b[c]) { const m = new MB(false, 16), r = dcell(c); m.m(L_PAINT, WHITE3); m.gloss = kind === 'splat' || kind === 'smear' ? 42 : kind === 'bile' ? 30 : 190; m.quad(m.v(-.5, -.5, 0, 0, 0, 1, r[0], r[3]), m.v(.5, -.5, 0, 0, 0, 1, r[2], r[3]), m.v(.5, .5, 0, 0, 0, 1, r[2], r[1]), m.v(-.5, .5, 0, 0, 0, 1, r[0], r[1])); STN.b[c] = new Batch(m.build(), 64); }
  const F0 = lookF(V.mad(p, n, .004 + Math.random() * .004), n, Math.abs(n[1]) > .9 ? [0, 0, 1] : [0, 1, 0]); STN.list.push({ c, F: frot(F0, 'z', rot === undefined ? Math.random() * TAU : rot), s: size }); while (STN.list.length > QUALITY[QI].decals) STN.list.shift(); STN.dirty = true;
}
function decalsDraw(P, at) { if (!STN.list.length) return; if (STN.dirty) { STN.dirty = false; for (const k in STN.b) STN.b[k].clear(); for (const s of STN.list) STN.b[s.c].add(s.F, s.s, null, [0, 0, 0, 1]); for (const k in STN.b) STN.b[k].upload(); } at(P, V.mad(CAM.p, CAM.f, 2.5), 4); for (const k in STN.b) STN.b[k].draw(); }

function fxUpdate(dt) { partsUpdate(dt); gibsUpdate(dt); for (let i = FLASH.length - 1; i >= 0; i--) if ((FLASH[i].t -= dt) <= 0) FLASH.splice(i, 1); for (let i = ARCS.length - 1; i >= 0; i--) if ((ARCS[i].t -= dt) <= 0) ARCS.splice(i, 1); }
function fxReset() { PT.n = 0; GIBS.length = 0; STN.list.length = 0; STN.dirty = true; FLASH.length = 0; ARCS.length = 0; }

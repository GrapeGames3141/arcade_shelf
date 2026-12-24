// The sky. Planet, rings and air are painted once per mission. The nebula is a solid volume of gas: it is painted from where the ship is into a
// cube of pictures, with a second cube that holds its distance, and painted again in small pieces while she flies on, so it slides, opens up and
// passes like a thing in space instead of hanging on a wall.
const SKY = { key: '', S: 0, set: [null, null], cur: 0, mix: 1, job: null, front: null, env: null, stars: null, pos: [0, 0, 0], roll: 0, def: null, unit: 80000 };
const FACES = [[[1, 0, 0], [0, 0, -1], [0, -1, 0]], [[-1, 0, 0], [0, 0, 1], [0, -1, 0]], [[0, 1, 0], [1, 0, 0], [0, 0, 1]], [[0, -1, 0], [1, 0, 0], [0, 0, -1]], [[0, 0, 1], [1, 0, 0], [0, -1, 0]], [[0, 0, -1], [-1, 0, 0], [0, -1, 0]]];
function mkCube(S, fmt, lv) { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_CUBE_MAP, t); gl.texStorage2D(gl.TEXTURE_CUBE_MAP, lv, fmt, S, S); gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, lv > 1 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MAG_FILTER, gl.LINEAR); for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_CUBE_MAP, w, gl.CLAMP_TO_EDGE); return t; }
// how the ship's flight carries her through the nebula and over the planet. Beyond a point more speed no longer hurries the far things along
function skyMove(dt) { const v = OWN.v, l = V.len(v) || 1; SKY.pos = V.mad(SKY.pos, v, Math.min(1, 170 / l) * dt / SKY.unit); SKY.roll = (SKY.roll + Math.min(l, 420) * 5.2e-5 * dt) % TAU; }
function planetU(u, live) { const C = SKY.def.P[0], n = V.norm([-C[0], -C[1], -C[2]]), a = V.norm(V.cross([0, 0, 1], n)), S = SKY.def.sunC, E = ENVR.sunC; gl.uniform4fv(u.uP, SKY.def.P.flat()); gl.uniform3fv(u.uSunS, SKY.def.sun); if (u.uSpin) gl.uniform4f(u.uSpin, ...a, live ? SKY.roll * (SKY.def.P[0][3] > .5 ? .3 : 1) : 0); gl.uniform3f(u.uLiv, ...(live ? [0, 1, 2].map(i => S[i] / E[i] * ENVR.skyK) : [1, 1, 1])); }
let skyFB = null;
function onFace(tex, S, f, x0, y0, w, h) { if (!skyFB) skyFB = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, skyFB); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + f, tex, 0); gl.viewport(0, 0, S, S); gl.scissor(x0, y0, w, h); }
const faceU = (u, f) => { gl.uniform3fv(u.uFz, FACES[f][0]); gl.uniform3fv(u.uFx, FACES[f][1]); gl.uniform3fv(u.uFy, FACES[f][2]); };
// one square of one face of a nebula picture, seen from O
function skyTile(set, O, f, tx, ty, T) {
  const D = SKY.def, S = SKY.S, Z = S >> 1, at = (k, N) => Math.floor(k * N / T); gl.enable(gl.SCISSOR_TEST); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.depthMask(false); bindTex('uN3', TEXS.n3, gl.TEXTURE_3D);
  onFace(set.c, S, f, at(tx, S), at(ty, S), at(tx + 1, S) - at(tx, S), at(ty + 1, S) - at(ty, S)); let u = use(P_.haze); faceU(u, f); gl.uniform4fv(u.uK, D.K.flat()); gl.disable(gl.BLEND); fsTri(); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  for (const l of D.L || []) { u = use(P_[l.web ? 'web' : 'neb']); faceU(u, f); gl.uniform4fv(l.web ? u.uW : u.uN, (l.web || l.neb).flat()); if (l.neb) { gl.uniform1f(u.uSt, Math.round((l.st || 80) * QUALITY[QI].march)); gl.uniform3fv(u.uO, O); } fsTri(); }
  onFace(set.z, Z, f, at(tx, Z), at(ty, Z), at(tx + 1, Z) - at(tx, Z), at(ty + 1, Z) - at(ty, Z)); gl.disable(gl.BLEND); gl.clearColor(40, 1, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); let first = 1; u = use(P_.nebz); faceU(u, f); gl.uniform3fv(u.uO, O); for (const l of D.L || []) if (l.neb) { gl.uniform4fv(u.uN, l.neb.flat()); gl.uniform1f(u.uMain, first); first = 0; fsTri(); }
  gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST); gl.depthMask(true);
}
// does any gas show in this square, seen from O? Squares without any never change
function gasIn(O, f, tx, ty, T) { if (!O) return true; const [z, x, y] = FACES[f], a = (k) => k / T * 2 - 1, P = [[tx, ty], [tx + 1, ty], [tx, ty + 1], [tx + 1, ty + 1], [tx + .5, ty + .5]].map(([i, j]) => V.norm(V.add(z, V.add(V.scl(x, a(i)), V.scl(y, a(j)))))), m = P[4], w = Math.max(...P.map(p => Math.acos(clamp(V.dot(p, m), -1, 1)))); for (const l of SKY.def.L || []) if (l.neb) { const C = V.sub(l.neb[0].slice(0, 3), O), R = l.neb[0][3] * 1.14, D = V.len(C); if (D <= R || Math.acos(clamp(V.dot(C, m) / D, -1, 1)) < Math.asin(R / D) + w) return true; } return false; }
function skySwap() { SKY.cur ^= 1; SKY.mix = 0; }
// called for every frame that is drawn: carries on painting the next picture, a few small squares at a time
function skyTick(dt) {
  if (!SKY.def || !SKY.set[0] || !HDR) return; SKY.mix = Math.min(1, SKY.mix + dt * 1.6); const O = SKY.pos, c = SKY.set[SKY.cur]; let J = SKY.job; const moved = V.dist(O, c.o);
  if (moved > .05) { skyPaint(O); return; } // a jump, or a test that skipped ahead: paint it all at once
  if (!J) { if (SKY.mix < 1 || moved < .010) return; const T = 8, b = SKY.set[SKY.cur ^ 1], to = V.add(O, V.scl(V.sub(O, c.o), .55)), L = []; for (let f = 0; f < 6; f++) for (let i = 0; i < T * T; i++) { const x = i % T, y = (i / T) | 0; if (!b.full || gasIn(b.o, f, x, y, T) || gasIn(to, f, x, y, T)) L.push([f, x, y]); } J = SKY.job = { to, L, T, i: 0, b }; J.b.full = false; }
  const n = Math.max(1, Math.round(QUALITY[QI].skyRate * dt * 60)); for (let k = 0; k < n && J.i < J.L.length; k++) { const [f, x, y] = J.L[J.i++]; skyTile(J.b, J.to, f, x, y, J.T); } if (J.i >= J.L.length) { J.b.o = J.to; J.b.full = true; SKY.job = null; skySwap(); }
}
function skyPaint(O) { const s = SKY.set[SKY.cur], T = 2; SKY.job = null; for (let f = 0; f < 6; f++) for (let i = 0; i < T * T; i++) skyTile(s, O, f, i % T, (i / T) | 0, T); s.o = O; s.full = true; SKY.set[SKY.cur ^ 1].full = false; SKY.mix = 1; }
// def: { id, sun, sunC, K: haze, L: gas volumes (neb) or filament webs (web), P: planet or null, S: bright stars [direction, size, colour] }
async function bakeSky(def, S, step) {
  const key = def.id + ':' + S; SKY.pos = [0, 0, 0]; SKY.roll = 0; SKY.def = def; SKY.unit = def.unit || 80000; SKY.job = null; SKY.mix = 1; if (SKY.key === key) { if (V.len(SKY.set[SKY.cur].o) > .01) skyPaint([0, 0, 0]); makeStars(def); return; }
  for (const s of SKY.set) if (s) { gl.deleteTexture(s.c); gl.deleteTexture(s.z); } if (SKY.front) { gl.deleteTexture(SKY.front); gl.deleteTexture(SKY.env); }
  const fmt = !HDR ? gl.RGBA8 : gl.getExtension('EXT_color_buffer_float') ? gl.R11F_G11F_B10F : gl.RGBA16F, zf = HDR ? gl.RG16F : gl.RGBA8, FS_ = 256; const mk = () => ({ c: mkCube(S, fmt, 1), z: mkCube(S >> 1, zf, 1), o: [0, 0, 0], full: false }); SKY.set = [mk(), mk()]; SKY.cur = 0; SKY.S = S; SKY.front = mkCube(FS_, CFMT, 1); SKY.env = mkCube(128, CFMT, 8); SKY.key = key;
  UB.set('uSunD', [...def.sun, .0125]); UB.set('uSunC', [...def.sunC, 1]); UB.upload(); const T = S > 1600 ? 6 : S > 900 ? 5 : 3, n = 6 * T * T; let k = 0; for (let f = 0; f < 6; f++) for (let i = 0; i < T * T; i++) { skyTile(SKY.set[0], [0, 0, 0], f, i % T, (i / T) | 0, T); if (step) await step(++k, n); } SKY.set[0].full = true;
  // a small copy of planet, rings and air, only for the light they throw on hulls
  gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.depthMask(false); gl.disable(gl.SCISSOR_TEST); bindTex('uN3', TEXS.n3, gl.TEXTURE_3D); for (let f = 0; f < 6; f++) { onFace(SKY.front, FS_, f, 0, 0, FS_, FS_); gl.clearColor(0, 0, 0, 0); gl.disable(gl.BLEND); gl.clear(gl.COLOR_BUFFER_BIT); if (def.P) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); for (const q of ['plan', 'air']) { const u = use(P_[q]); faceU(u, f); planetU(u, false); fsTri(); } if (step) await step(n, n); } } gl.disable(gl.BLEND);
  bindTex('uSky', SKY.set[0].c, gl.TEXTURE_CUBE_MAP); bindTex('uFront', SKY.front, gl.TEXTURE_CUBE_MAP); const u = use(P_.env); for (let f = 0; f < 6; f++) { onFace(SKY.env, 128, f, 0, 0, 128, 128); faceU(u, f); fsTri(); }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindTexture(gl.TEXTURE_CUBE_MAP, SKY.env); gl.generateMipmap(gl.TEXTURE_CUBE_MAP); makeStars(def); gl.depthMask(true);
}
// Stars: thousands of small ones, some hundreds with the telescope's little cross, and a few giants with six long and two short spikes
function makeStars(def) {
  const n = QUALITY[QI].stars, f = makeRng(41 + (def.K[6][3] * 10 | 0)), q = new Quads(8, n + 420), bn = V.norm(def.K[4].slice(0, 3)), P = def.P; if (SKY.stars) { gl.deleteVertexArray(SKY.stars.vao); gl.deleteBuffer(SKY.stars.ib); } SKY.stars = q;
  const hidden = (d) => { if (!P) return false; const C = P[0], b = V.dot(d, C), h = b * b - V.dot(C, C) + 1.012 * 1.012; if (b > 0 && h > 0) return true; if (P[6][3] > 1) { const rn = P[5], t = V.dot(C, rn) / V.dot(d, rn); if (t > 0) { const r = V.len(V.sub(V.scl(d, t), C)); if (r > P[5][3] && r < P[6][3] && f() < .85) return true; } } return false; };
  const put = (d, size, c, b, spike) => { if (!hidden(d)) { const o = q.slot(); if (o >= 0) q.f.set([d[0], d[1], d[2], size, c[0] * b, c[1] * b, c[2] * b, spike], o); } }, TINT = (T) => T < .10 ? [1, .56, .30] : T < .30 ? [1, .80, .52] : T < .52 ? [1, .97, .92] : T < .80 ? [.70, .83, 1] : [.50, .68, 1];
  for (let i = 0; i < n; i++) { let d = rdir(f); if (f() < .45) d = V.norm(V.mad(d, bn, -V.dot(d, bn) * f.range(.55, .98))); const m = Math.pow(f(), 5); put(d, .75 + m * 1.9, TINT(f()), .16 + m * 8, 0); }
  for (let i = 0; i < 360; i++) { const m = Math.pow(f(), 3); put(rdir(f), 7 + m * 30, TINT(f()), .5 + m * 1.5, 1); } for (const [d, s, c, b] of def.S || []) put(V.norm(d), s, c, b || 2.4, 1);
  q.upload();
}

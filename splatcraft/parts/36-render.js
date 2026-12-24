/* =========================================================================
   One picture: shadows, the lit scene, shade in corners, water, light in the
   air, bloom and grade.
   ========================================================================= */
const QUAL = {
  low:    { name: 'LOW', R: 6, L0: 3, L1: 3, scale: .70, dpr: 1, px: 1.1e6, msaa: 0, sh: 1024, cas: 2, ssao: 0, ssr: 0, grass: 1, gf: [13, 20], dab: 1, df: [9, 15], tex: 256, aniso: 1, lh: 56, tree: [16, 34], prop: .7, fur: .45, bloom: 4, adapt: 1 },
  medium: { name: 'MEDIUM', R: 8, L0: 4, L1: 4, scale: .85, dpr: 1.25, px: 1.9e6, msaa: 2, sh: 1536, cas: 3, ssao: 0, ssr: 0, grass: 2, gf: [20, 30], dab: 1, df: [15, 24], tex: 512, aniso: 2, lh: 72, tree: [22, 46], prop: .85, fur: .7, bloom: 5, adapt: 1 },
  high:   { name: 'HIGH', R: 11, L0: 5, L1: 5, scale: 1, dpr: 1.5, px: 3.2e6, msaa: 4, sh: 2048, cas: 3, ssao: 1, ssr: 1, grass: 2, gf: [32, 46], dab: 2, df: [24, 36], tex: 512, aniso: 4, lh: 96, tree: [30, 62], prop: 1, fur: 1, bloom: 6, adapt: 1 },
  max:    { name: 'MAX', R: 15, L0: 6, L1: 6, scale: 1, dpr: 3, px: 1e9, msaa: 4, sh: 3072, cas: 3, ssao: 1, ssr: 1, grass: 3, gf: [46, 64], dab: 2, df: [36, 52], tex: 1024, aniso: 8, lh: 128, tree: [44, 88], prop: 1.3, fur: 1, bloom: 6, adapt: 0 },
};
let QN = 'high', Q = QUAL.high;
const RT = { w: 0, h: 0, scale: 1 };
const VIEW = { right: [1, 0, 0], upv: [0, 1, 0], eye: [0, 10, 0], f: [0, 0, 1], up: [0, 1, 0], fov: 72 * PI / 180, near: .07, far: 1500, vp: null, P: null, under: false, cave: 0, sky: 1, expo: 1, hit: [0, 0, 0, 0], paint: 0 };
function makeTargets() {
  const dpr = Math.min(window.devicePixelRatio || 1, Q.dpr), cw = Math.max(2, Math.round(canvas.clientWidth * dpr)), ch = Math.max(2, Math.round(canvas.clientHeight * dpr)); let s = Q.scale * RT.scale; if (cw * ch * s * s > Q.px) s = Math.sqrt(Q.px / (cw * ch)); if (RT.fixed) s = RT.fixed;
  const w = Math.max(2, Math.round(cw * s)), h = Math.max(2, Math.round(ch * s)); if (RT.w === w && RT.h === h && RT.q === QN && canvas.width === cw && canvas.height === ch) return;
  for (const k in RT) { const o = RT[k]; if (!o) continue; if (o.del) o.del(); } if (RT.bl) RT.bl.forEach(b => { gl.deleteTexture(b.t); gl.deleteFramebuffer(b.f); });
  canvas.width = cw; canvas.height = ch; RT.w = w; RT.h = h; RT.q = QN; RT.cw = cw; RT.ch = ch; gl.activeTexture(gl.TEXTURE0 + 15);
  const I = HDRF ? gl.RGBA16F : gl.RGBA8, T = HDRF ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, tex = (a, b, f) => mkTex(a, b, I, gl.RGBA, T, f || gl.LINEAR), dep = () => mkTex(w, h, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, gl.NEAREST), D = (o) => { o.del = () => { if (o.t) gl.deleteTexture(o.t); if (o.d) gl.deleteTexture(o.d); if (o.f) gl.deleteFramebuffer(o.f); if (o.rc) gl.deleteRenderbuffer(o.rc); if (o.rd) gl.deleteRenderbuffer(o.rd); }; return o; };
  RT.a = D({ t: tex(w, h), d: dep() }); RT.a.f = mkFbo(RT.a.t, RT.a.d); RT.b = D({ t: tex(w, h), d: dep() }); RT.b.f = mkFbo(RT.b.t, RT.b.d);
  RT.ms = null; const ns = Math.min(Q.msaa, GLX.maxS); if (ns > 1) { const o = D({ f: gl.createFramebuffer(), rc: gl.createRenderbuffer(), rd: gl.createRenderbuffer() }); gl.bindFramebuffer(gl.FRAMEBUFFER, o.f); gl.bindRenderbuffer(gl.RENDERBUFFER, o.rc); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, ns, I, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, o.rc); gl.bindRenderbuffer(gl.RENDERBUFFER, o.rd); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, ns, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, o.rd); if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE) RT.ms = o; else o.del(); }
  RT.ao = null; if (Q.ssao) { const o = D({ w: w >> 1, h: h >> 1 }); o.t = mkTex(o.w, o.h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR); o.f = mkFbo(o.t); RT.ao = o; }
  RT.bl = []; let bw = w, bh = h; for (let k = 0; k < Q.bloom; k++) { bw = Math.max(2, bw >> 1); bh = Math.max(2, bh >> 1); const t = tex(bw, bh); RT.bl.push({ w: bw, h: bh, t, f: mkFbo(t) }); }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
}
const SH = { tex: null, f: [], n: 0, size: 0, m: [null, null, null], r: [13, 44, 150], tick: 0 };
function makeShadow() {
  if (SH.tex) { gl.deleteTexture(SH.tex); SH.f.forEach(f => gl.deleteFramebuffer(f)); } SH.f = []; SH.size = Q.sh; SH.n = 3; SH.tex = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + UNIT_.uShadow); gl.bindTexture(gl.TEXTURE_2D_ARRAY, SH.tex); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.DEPTH_COMPONENT24, SH.size, SH.size, 3);
  for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, a, b);
  for (let k = 0; k < 3; k++) { SH.f.push(mkFbo(null, SH.tex, k)); gl.clearDepth(1); gl.clear(gl.DEPTH_BUFFER_BIT); SH.m[k] = null; } SH.r = Q.cas === 2 ? [12, 46, 46] : QN === 'max' ? [16, 58, 190] : [13, 44, 150]; SH.tick = 0;
}
function setQuality(n) { if (!QUAL[n]) n = 'high'; const old = Q; QN = n; Q = QUAL[n]; ST.R = Q.R; ST.L0 = Q.L0; ST.L1 = Q.L1; RT.scale = 1; if (!gl) return; if (!TEX.detail || TEX.N !== Q.tex) { if (TEX.detail) { gl.deleteTexture(TEX.detail); gl.deleteTexture(TEX.leaf); gl.deleteTexture(TEX.noise); gl.deleteTexture(TEX.mask); ST.maskDirty = true; } makeTextures(Q); ST.paints.length = 0; for (let k = 0; k < PAINTS.length; k++) { if (ST.sync) ST.paints.push(k); else post({ t: 'paint', k, N: Q.tex }); } } if (TEX.lh !== Q.lh) { makeLightTex(Q.lh); for (const c of WORLD.cols.values()) { c.lsent = false; if (c.lit) WORLD.lightDirty.add(c); } } makeShadow(); RT.w = 0; ST.lx = 1e9; ST.offR = 0; }

function frustum(m) { const P = []; for (const [r, s] of [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]]) { const p = [m[3] + s * m[r], m[7] + s * m[4 + r], m[11] + s * m[8 + r], m[15] + s * m[12 + r]], l = hyp3(p[0], p[1], p[2]); P.push([p[0] / l, p[1] / l, p[2] / l, p[3] / l]); } return P; }
function boxIn(P, x0, y0, z0, x1, y1, z1) { for (let k = 0; k < P.length; k++) { const p = P[k]; if (p[0] * (p[0] > 0 ? x1 : x0) + p[1] * (p[1] > 0 ? y1 : y0) + p[2] * (p[2] > 0 ? z1 : z0) + p[3] < 0) return false; } return true; }
const ballIn = (P, x, y, z, r) => { for (let k = 0; k < P.length; k++) { const p = P[k]; if (p[0] * x + p[1] * y + p[2] * z + p[3] < -r) return false; } return true; };

/* ---- the sky over the day. t: 0 sunrise, DAY_PART sunset, 1 next sunrise ---- */
const SKY = { sun: [0, 1, 0], moon: [0, 1, 0], el: 1, day: 1, gold: 0, cloud: .43, rain: 0 };
function skyAt(t) {
  t = fract(t); const a = t < DAY_PART ? t / DAY_PART * PI : PI + (t - DAY_PART) / (1 - DAY_PART) * PI, el = Math.sin(a), tilt = .42, sun = vnorm([Math.cos(a), el * Math.cos(tilt) * 1.05 + .01, el * Math.sin(tilt) * .9 + .22]), moon = vnorm([-Math.cos(a) * .8 + .1, Math.max(-el, .0) * .8 + .28, -.45]);
  const e = sun[1], day = smooth(-.10, .20, e), gold = smooth(-.10, .03, e) * (1 - smooth(.12, .42, e)), night = 1 - smooth(-.14, .03, e), r = SKY.rain; SKY.sun = sun; SKY.moon = moon; SKY.el = e; SKY.day = day; SKY.gold = gold; SKY.night = night;
  const mix = mix3; let zen = mix([.0060, .0105, .0285], [.085, .215, .56], day), hor = mix([.0165, .0255, .052], [.47, .62, .82], day); zen = mix(zen, [.14, .15, .32], gold * .55); hor = mix(hor, [.86, .50, .30], gold * .72);
  zen = mix(zen, [.30 * day + .012, .33 * day + .015, .37 * day + .022], r * .85); hor = mix(hor, [.46 * day + .02, .49 * day + .025, .53 * day + .035], r * .85);
  const sc = vmul(mix(mix([2.5, 1.05, .36], [2.45, 1.58, .82], smooth(.02, .16, e)), [2.25, 2.08, 1.80], smooth(.12, .5, e)), smooth(-.03, .07, e) * (1 - r * .72)), mc = vmul([.105, .150, .26], night * 1.7 * (1 - r * .5));
  SKY.zen = zen; SKY.hor = hor; SKY.sunC = sc; SKY.moonC = mc; SKY.useMoon = e < -.02; SKY.L = SKY.useMoon ? moon : sun; SKY.LC = SKY.useMoon ? mc : sc; SKY.glow = vmul(mix([1.0, .45, .16], [.55, .42, .28], day * (1 - gold)), (.25 + gold * .95) * smooth(-.16, .0, e) * (1 - r * .8));
  SKY.ambT = vmul(vadd(vmul(zen, .42), vmul(hor, .58)), 1.30); SKY.ambH = vadd(vmul(hor, .34), vmul(sc, .070)); const nl = 1 - smooth(-.07, .10, e); if (nl > 0) { SKY.ambT = vadd(SKY.ambT, vmul([.020, .030, .054], nl)); SKY.ambH = vadd(SKY.ambH, vmul([.010, .013, .022], nl)); } return SKY;      // comes up while the sun is still going down, or dusk is darker than midnight
}

/* ---- what the frame needs to know about the world; the game fills these in ---- */
const SCENE = { time: 0, day: .2, wind: [.8, .6, .6], push: [], lights: [], statics: null, ghost: null, mobs: null, hand: null, parts: null, shadowExtra: null };
const bMain = { v: null }, bShad = [null, null, null];
let farBatch = null;
const drawStat = { tris: 0, calls: 0, cols: 0 };

function shadowMatrix(k, L) {
  const r = SH.r[k], c = vmad(VIEW.eye, VIEW.f, r * (k ? .55 : .5)), R = r * (k ? 1.02 : 1.06), [u, w] = frameOf(vmul(L, -1), Math.abs(L[1]) > .95 ? [1, 0, 0] : [0, 1, 0]), t = R * 2 / SH.size, a = Math.round(vdot(c, u) / t) * t, b = Math.round(vdot(c, w) / t) * t, d = vdot(c, vmul(L, -1)), dz = k === 2 ? 260 : 190;
  const vw = [u[0], w[0], L[0], 0, u[1], w[1], L[1], 0, u[2], w[2], L[2], 0, -a, -b, d, 1]; return { m: M4.mul(M4.ortho(-R, R, -R, R, -dz, dz), vw), u, w, c, R };
}
function drawLandDepth(P, name) { const u = use(name); let n = 0; for (const c of WORLD.cols.values()) for (let s = 0; s < 16; s++) { const m = c.mesh[s]; if (!m || c.dim && c.dim[s] || !boxIn(P, m.box[0], m.box[1], m.box[2], m.box[3], m.box[4], m.box[5])) continue; gl.uniform3fv(u.uO, m.org); gl.bindVertexArray(m.va); gl.drawElements(gl.TRIANGLES, m.ni, gl.UNSIGNED_SHORT, 0); n++; } return n; }
function shadowPass() {
  const L = SKY.L; SH.tick++; gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.4, 2);
  for (let k = 0; k < Q.cas; k++) {
    if (SH.m[k] && ((k === 1 && SH.tick % 2) || (k === 2 && SH.tick % 7)) && !SH.force) continue;
    const S = shadowMatrix(k, L); SH.m[k] = S; const P = frustum(S.m); P.length = 4;                       // no near and far: a mountain outside the box still throws its shadow in
    gl.bindFramebuffer(gl.FRAMEBUFFER, SH.f[k]); gl.viewport(0, 0, SH.size, SH.size); gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.CULL_FACE); const u = use('landS'); if (!u) continue; gl.uniformMatrix4fv(u.uM, false, S.m); drawLandDepth(P, 'landS');
    const b = bShad[k] || (bShad[k] = new Batch()); b.reset(); gatherWorld(b, P, k); if (SCENE.shadowExtra) SCENE.shadowExtra(b, P, k); b.send(); { const v = use('modelS'); gl.uniformMatrix4fv(v.uM, false, S.m); b.draw(false); }
    if (k < 2 || Q.cas < 3 || QN !== 'low') { const v = use('leafS'); gl.uniformMatrix4fv(v.uM, false, S.m); gl.uniform3fv(v.uBR, S.u); gl.uniform3fv(v.uBU, S.w); bindT(UNIT_.uLeaf, gl.TEXTURE_2D_ARRAY, TEX.leaf); b.draw(true); }
    if (k < 2 && SCENE.mobs) SCENE.mobs(S.m, P);
  }
  if (Q.cas === 2) SH.m[2] = SH.m[1]; gl.disable(gl.POLYGON_OFFSET_FILL); SH.force = false;
}
/* trees and plants of every loaded column, as thin or full as their distance deserves. pass: undefined = the picture, 0..2 = a shadow step */
function gatherWorld(b, P, pass) {
  const ex = VIEW.eye[0], ey = VIEW.eye[1], ez = VIEW.eye[2], t0 = Q.tree[0], t1 = Q.tree[1], pr = Q.prop, near = pass === 0 ? 22 : pass === 1 ? 40 : 1e9, amb = SKY.day; let n = 0;
  for (const c of WORLD.cols.values()) {
    if (!c.lit) continue; const X = c.cx * 8, Z = c.cz * 8, y0 = c.py0, y1 = c.py1; if (y0 === undefined) { let a = 1e9, z = -1e9; for (let i = 0; i < c.props.length; i += 8) { const y = c.props[i + 1]; if (y < a) a = y; if (y > z) z = y; } c.py0 = a; c.py1 = z + 15; if (!c.np) { c.py0 = 0; c.py1 = 0; } }
    if (!c.np || !boxIn(P, X - 4, c.py0 - 1, Z - 4, X + 12, c.py1, Z + 12)) continue; n++; const p = c.props, dc = hyp2(X + 4 - ex, Z + 4 - ez); if (dc > near + 40) continue; const T = c.ptint || (c.ptint = propTints(c));
    for (let i = 0, k = 0; i < p.length; i += 8, k++) {
      const off = c.off[k]; if (off === 1) continue; const kind = p[i + 3], D = PROPS[kind], dx = p[i] - ex, dy = p[i + 1] - ey, dz = p[i + 2] - ez, d = Math.sqrt(dx * dx + dz * dz + dy * dy * (D.tree ? 0 : 1)); const V = PMOD[off === 2 ? PR.BUSH : kind], M = V[Math.floor(Math.abs(p[i + 6]) * V.length * .9999) % V.length];
      if (!D.tree) { if (d > M.range * pr || pass === 2 || (pass !== undefined && d > near)) continue; } const s = p[i + 5], st = D.tree ? (pass === 2 ? 2 : d < t0 ? 0 : d < t1 ? 1 : 2) : 0;
      b.yaw(M, st, p[i], p[i + 1], p[i + 2], p[i + 4], kind === PR.STALAG ? s : s, T[k * 3], T[k * 3 + 1], T[k * 3 + 2], 1, kind === PR.STALAG && p[i + 6] < 0);
    }
  }
  if (SCENE.statics) SCENE.statics(b, P, pass); if (SCENE.life) SCENE.life(b, P, pass); return n;
}
/* autumn woods, dry bushes: one tint per plant */
function propTints(c) {
  const p = c.props, out = new Float32Array(p.length / 8 * 3).fill(1), T = [0, 0, 0, 0]; for (let i = 0, k = 0; i < p.length; i += 8, k++) { const kind = p[i + 3], h = p[i + 6], a = h01(k, c.cx, c.cz); if (kind === PR.OAK || kind === PR.BIRCH) { WORLD.gen.tint(p[i], p[i + 2], T); const u = T[3]; if (u > .12 && a < u * 1.5) { const q = fract(h * 13.7 + a * 3); const col = kind === PR.BIRCH ? [2.0, 1.35, .35] : q < .4 ? [3.3, 1.05, .45] : q < .7 ? [2.9, 1.55, .5] : [2.4, .62, .42]; out.set(col, k * 3); } else { const w = .86 + a * .3; out.set([w * (1 + (h - .5) * .2), w, w], k * 3); } } else if (kind === PR.BUSH || kind === PR.FERN || kind === PR.REED) { const w = .8 + a * .4; out.set(c.b === BIO.CANYON ? [w * 1.7, w * 1.15, w * .8] : [w, w, w], k * 3); } } return out;
}
/* thousands of far trees change only when tiles do */
function farTints(t) {                                    // worked out once per tile: asking the land for its colour is the slow part
  const p = t.trees, C = t.ft = new Float32Array(p.length / 8 * 3), T = [0, 0, 0, 0]; for (let i = 0, k = 0; i < p.length; i += 8, k += 3) { const a = h01(i, t.tx, t.tz), w = .82 + a * .3; let r = w, g = w, b = w; if (p[i + 3] === PR.OAK || p[i + 3] === PR.BIRCH) { WORLD.gen.tint(p[i], p[i + 2], T); if (T[3] > .12 && a < T[3] * 1.5) { r *= 2.8; g *= 1.15; b *= .45; } } C[k] = r; C[k + 1] = g; C[k + 2] = b; } return C;
}
function gatherFar() {
  farBatch = farBatch || new Batch(); farBatch.reset(); ST.farTrees = false; for (const t of ST.far.values()) { if (t.lv) continue; const p = t.trees, C = t.ft || farTints(t); for (let i = 0, k = 0; i < p.length; i += 8, k += 3) { const c = colAt(Math.floor(p[i] / 8), Math.floor(p[i + 2] / 8)); if (c && c.lit && c.ready) continue; const V = PMOD[p[i + 3]]; farBatch.yaw(V[Math.floor(p[i + 6] * V.length * .999)], 3, p[i], p[i + 1], p[i + 2], p[i + 4], p[i + 5], C[k], C[k + 1], C[k + 2], 1); } } farBatch.send();
}

function fillFrame(dt) {
  const V = VIEW, asp = RT.w / RT.h, P = M4.persp(V.fov, asp, V.near, V.far), W = M4.look(V.eye, V.f, V.up); V.vp = M4.mul(P, W); V.right = [W[0], W[4], W[8]]; V.upv = [W[1], W[5], W[9]]; V.P = frustum(V.vp); const iv = M4.inv(V.vp);
  setF('uVP', V.vp); setF('uIVP', iv); for (let k = 0; k < 3; k++) if (SH.m[k]) setF('uS' + k, SH.m[k].m); setF('uCam', [V.eye[0], V.eye[1], V.eye[2], SCENE.time % 3600]);
  setF('uSun', [...SKY.L, 1]); setF('uSunC', [...SKY.LC, SKY.useMoon ? 0 : 1]); setF('uAmbT', [...SKY.ambT, SKY.cloud]); setF('uAmbH', [...SKY.ambH, 0]);
  setF('uZen', [...SKY.zen, V.fog || .0028]); setF('uHor', [...SKY.hor, .035]); setF('uGlow', [...SKY.glow, SKY.night * (1 - SKY.rain * .9)]);
  const cv = V.under ? [...vadd(vmul(vadd(SKY.ambT, vmul(SKY.LC, .10)), V.sky * .16), [.002, .006, .008]).map((q, i) => q * [.35, .95, 1.05][i]), .085] : [.0045, .0050, .0065, .022]; setF('uCave', V.fogc ? V.fogc : cv);
  setF('uLVc', [V.eye[0], V.eye[2], TEX.lh, 0]); setF('uLVs', [1 / TEX.ln, 1 / YH, 1 / TEX.ln, 0]); setF('uWind', [SCENE.wind[0], SCENE.wind[1], SCENE.wind[2], 0]);
  setF('uMisc', [ST.R * CW, V.cave, V.under ? 1 : 0, Q.ssr]); setF('uRes', [RT.w, RT.h, 1 / RT.w, 1 / RT.h]); setF('uShR', [SH.r[0], SH.r[1], SH.r[2], 1 / SH.size]); setF('uMoon', [...SKY.moon, 0]); setF('uRight', [...V.right, 0]); setF('uUp', [...V.upv, 0]);
  for (let i = 0; i < 8; i++) { const p = SCENE.push[i], l = SCENE.lights[i]; setF('uPush', p || [0, 0, 0, 0], i); setF('uPL', l ? [l.x, l.y, l.z, l.r] : [0, 0, 0, 0], i); setF('uPC', l ? [l.c[0], l.c[1], l.c[2], 0] : [0, 0, 0, 0], i); }
  uploadFrame();
}
function bindScene() { bindT(UNIT_.uShadow, gl.TEXTURE_2D_ARRAY, SH.tex); bindT(UNIT_.uDetail, gl.TEXTURE_2D_ARRAY, TEX.detail); bindT(UNIT_.uLight, gl.TEXTURE_3D, TEX.light); bindT(UNIT_.uLeaf, gl.TEXTURE_2D_ARRAY, TEX.leaf); bindT(UNIT_.uNoise, gl.TEXTURE_2D, TEX.noise); bindT(UNIT_.uMask, gl.TEXTURE_2D, TEX.mask); }
const vis = [];
function renderFrame() {
  makeTargets(); skyAt(SCENE.day); fillFrame(); curP = null; sendLight(VIEW.eye[0], VIEW.eye[2], Q.sync ? 60 : 220); bindScene();
  bindT(UNIT_.uShadow, gl.TEXTURE_2D_ARRAY, null); shadowPass(); for (let k = 0; k < 3; k++) if (SH.m[k]) setF('uS' + k, SH.m[k].m); uploadFrame(); bindScene();
  const M = RT.ms || RT.a, A2C = !!RT.ms; gl.bindFramebuffer(gl.FRAMEBUFFER, M.f); gl.viewport(0, 0, RT.w, RT.h); gl.depthMask(true); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND);
  const V = VIEW, P = V.P, ex = V.eye[0], ey = V.eye[1], ez = V.eye[2]; drawStat.tris = 0; drawStat.calls = 0;
  /* near land, nearest first */
  vis.length = 0; const out = V.sky > .6 && !V.under; for (const c of WORLD.cols.values()) for (let s = 0; s < 16; s++) { const m = c.mesh[s]; if (!m || out && c.dim && c.dim[s]) continue; const b = m.box; if (!boxIn(P, b[0], b[1], b[2], b[3], b[4], b[5])) continue; const dx = clamp(ex, b[0], b[3]) - ex, dy = clamp(ey, b[1], b[4]) - ey, dz = clamp(ez, b[2], b[5]) - ez; m.d = Math.sqrt(dx * dx + dy * dy + dz * dz); vis.push(m); }
  vis.sort((a, b) => a.d - b.d); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); { const u = use('land'); if (u) for (const m of vis) { gl.uniform3fv(u.uO, m.org); gl.bindVertexArray(m.va); gl.drawElements(gl.TRIANGLES, m.ni, gl.UNSIGNED_SHORT, 0); drawStat.tris += m.ni / 3; drawStat.calls++; } }
  gl.disable(gl.CULL_FACE);
  /* trees, plants, buildings, furniture */
  const b = bMain.v || (bMain.v = new Batch()); b.reset(); gatherWorld(b, P); b.send(); { const u = use('model'); if (u) { gl.uniform4f(u.uTint, 0, 0, 0, 0); drawStat.tris += b.draw(false); } }
  if (SCENE.skins) SCENE.skins(P, A2C); if (SCENE.hand) SCENE.hand(A2C);
  /* far land */
  if (!V.under && V.cave < .98) { const u = use('far'); if (u) { gl.enable(gl.CULL_FACE); for (const lv of [0, 1]) { gl.uniform1f(u.uSink, lv ? 3.2 : .75); for (const t of ST.far.values()) { if (t.lv !== lv) continue; const s = lv ? 256 : 64, x = t.tx * s, z = t.tz * s; if (!boxIn(P, x, t.y0 - 3, z, x + s, t.y1, z + s)) continue; gl.bindVertexArray(t.va); gl.drawElements(gl.TRIANGLES, farN, gl.UNSIGNED_SHORT, 0); drawStat.calls++; } } gl.disable(gl.CULL_FACE); } if (ST.farTrees) gatherFar(); if (farBatch) { const v = use('model'); if (v) farBatch.draw(false); } }
  { const u = use('sky'); if (u) { gl.depthMask(false); tri3(); gl.depthMask(true); } }
  if (A2C) gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
  { const u = use('leaf'); if (u) { drawStat.tris += b.draw(true); if (farBatch && !V.under && V.cave < .98) farBatch.draw(true); } }
  { const u = use('grass'); if (u) { gl.uniform2fv(u.uFade, Q.gf); for (const m of vis) { if (m.d > Q.gf[1] || !m.ga) continue; let n = m.gn[0]; if (Q.grass > 1 && m.d < Q.gf[1] * .8) n += m.gn[1]; if (Q.grass > 2 || m.d < 9 && Q.grass > 1) n += m.gn[2]; if (!n) continue; gl.uniform3fv(u.uO, m.org); gl.bindVertexArray(m.ga); gl.drawElementsInstanced(gl.TRIANGLES, grassN, gl.UNSIGNED_SHORT, 0, n); drawStat.tris += n * grassN / 3; drawStat.calls++; } } }
  { const u = use('dab'); if (u) { gl.uniform2fv(u.uFade, Q.df); for (const m of vis) { if (m.d > Q.df[1] || !m.da) continue; const n = m.dn[0] + (Q.dab > 1 || m.d < 8 ? m.dn[1] : 0); if (!n) continue; gl.uniform3fv(u.uO, m.org); gl.bindVertexArray(m.da); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); drawStat.calls++; } } }
  if (SCENE.furs) SCENE.furs(P); if (SCENE.parts) SCENE.parts(0); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); drawStat.cols = vis.length;
  /* resolve, shade corners, then water and light on top */
  if (RT.ms) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, RT.ms.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, RT.a.f); gl.blitFramebuffer(0, 0, RT.w, RT.h, 0, 0, RT.w, RT.h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.blitFramebuffer(0, 0, RT.w, RT.h, 0, 0, RT.w, RT.h, gl.DEPTH_BUFFER_BIT, gl.NEAREST); }
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, RT.a.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, RT.b.f); gl.blitFramebuffer(0, 0, RT.w, RT.h, 0, 0, RT.w, RT.h, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
  gl.disable(gl.DEPTH_TEST); gl.depthMask(false); bindT(UNIT_.uT0, gl.TEXTURE_2D, RT.a.t); bindT(UNIT_.uD0, gl.TEXTURE_2D, RT.a.d);
  if (RT.ao && PROGS.ssao) { gl.bindFramebuffer(gl.FRAMEBUFFER, RT.ao.f); gl.viewport(0, 0, RT.ao.w, RT.ao.h); use('ssao'); tri3(); gl.viewport(0, 0, RT.w, RT.h); bindT(UNIT_.uT1, gl.TEXTURE_2D, RT.ao.t); }
  gl.bindFramebuffer(gl.FRAMEBUFFER, RT.b.f); { const u = use('join'); if (u) { gl.uniform1f(u.uAo, RT.ao ? 1 : 0); tri3(); } }
  gl.enable(gl.DEPTH_TEST); { const u = use('water'); if (u) { const all = () => { gl.uniform1f(u.uFar, 0); for (const c of WORLD.cols.values()) if (c.wm && c.ready && boxIn(P, c.cx * 8 - 1, c.wm.y0 - 1, c.cz * 8 - 1, c.cx * 8 + 9, c.wm.y1, c.cz * 8 + 9)) { gl.bindVertexArray(c.wm.va); gl.drawElements(gl.TRIANGLES, c.wm.n, c.wm.t, 0); } if (!V.under && V.cave < .98) { gl.uniform1f(u.uFar, 1); farWater(ex, ez); } };
    gl.depthMask(true); gl.uniform1f(u.uEdge, 0); all(); gl.depthMask(false); if (RT.ms && HDRF && !V.under) { gl.uniform1f(u.uEdge, 1); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); all(); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); } } }
  if (SCENE.ghost) SCENE.ghost(); if (SCENE.parts) { gl.enable(gl.BLEND); SCENE.parts(1); gl.disable(gl.BLEND); } gl.depthMask(true); gl.disable(gl.DEPTH_TEST);
  /* bloom */
  bindT(UNIT_.uT0, gl.TEXTURE_2D, RT.b.t); const D = use('down'); if (D) { let sw = RT.w, sh = RT.h; RT.bl.forEach((q, k) => { gl.bindFramebuffer(gl.FRAMEBUFFER, q.f); gl.viewport(0, 0, q.w, q.h); gl.uniform4f(D.uK, .5 / sw, .5 / sh, k ? 0 : .85, 1); tri3(); bindT(UNIT_.uT0, gl.TEXTURE_2D, q.t); sw = q.w; sh = q.h; }); const U = use('up'); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let k = RT.bl.length - 1; k > 0; k--) { const a = RT.bl[k], z = RT.bl[k - 1]; bindT(UNIT_.uT0, gl.TEXTURE_2D, a.t); gl.bindFramebuffer(gl.FRAMEBUFFER, z.f); gl.viewport(0, 0, z.w, z.h); gl.uniform4f(U.uK, 1 / a.w, 1 / a.h, 0, .8); tri3(); } gl.disable(gl.BLEND); }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); bindT(UNIT_.uT0, gl.TEXTURE_2D, RT.b.t); bindT(UNIT_.uT1, gl.TEXTURE_2D, RT.bl.length ? RT.bl[0].t : null); { const u = use('final'); if (u) { gl.uniform4f(u.uK, V.expo * (CFG.bright || 1), .10, V.paint ? Math.max(1, RT.h / 720) * V.paint : 0, 1 + SKY.gold * 3); gl.uniform4fv(u.uHit, V.hit); tri3(); } }
  gl.bindVertexArray(null);
}
let farW = null;
function farWater(ex, ez) { if (!farW) { const v = [], ix = [], N = 40, R = [0, 30, 60, 100, 160, 260, 420, 700, 1150, 1450]; for (let k = 0; k < R.length; k++) for (let a = 0; a < N; a++) v.push(Math.cos(a / N * TAU) * R[k], 0, Math.sin(a / N * TAU) * R[k], 0, 0, 0, 0); for (let k = 1; k < R.length; k++) for (let a = 0; a < N; a++) { const b = (a + 1) % N, p = (k - 1) * N; ix.push(p + a, p + N + a, p + b, p + b, p + N + a, p + N + b); } farW = { v: new Float32Array(v), b: gl.createBuffer(), n: ix.length }; farW.va = mkVao([{ buf: farW.b, stride: 28, at: [[0, 3, gl.FLOAT, false, 0], [1, 4, gl.FLOAT, false, 12]] }], mkBuf(new Uint16Array(ix), gl.ELEMENT_ARRAY_BUFFER)); farW.o = new Float32Array(farW.v.length); } for (let i = 0; i < farW.v.length; i += 7) { farW.o[i] = farW.v[i] + ex; farW.o[i + 2] = farW.v[i + 2] + ez; } gl.bindBuffer(gl.ARRAY_BUFFER, farW.b); gl.bufferData(gl.ARRAY_BUFFER, farW.o, gl.DYNAMIC_DRAW); gl.bindVertexArray(farW.va); gl.drawElements(gl.TRIANGLES, farW.n, gl.UNSIGNED_SHORT, 0); }

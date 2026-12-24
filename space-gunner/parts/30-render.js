// One frame: shadows, hulls (4x smoothed, HDR), your turret, contact shading, effects, bloom, light shafts, final grade.
const ENVR = { sun: [0, .5, .8], sunC: [5, 4.8, 4.5], ambU: [.012, .014, .02], ambD: [.008, .008, .012], plD: [0, -1, 0], plC: [.10, .16, .24], haze: [.02, .03, .04], hazeD: .00003, envK: 1.0, skyK: .80, exp: 1, bloom: .5, lift: [0, 0, 0], gain: [1, 1, 1], sat: 1.05, vig: .5, sunK: 1 };
const POST = { hurt: 0, hx: 0, hy: 0, flash: 0, grey: 0, crack: 0, fade: 0, shield: 0, expo: 1 };
const NEAR = { far: 26000, near: 2.5, nfar: 420, nnear: .06 };
const DRAW = { items: [], batches: [], lights: [], focus: null, near: [] };   // items: { m, F, s, tint, ext, near, noSh, secs }
let dynScale = 1, frameNo = 0, SHAD = null; const PERF = { ms: 16, w: 0, h: 0 };

function resizeCanvas() {
  const q = QUALITY[QI], cw = Math.max(1, innerWidth), ch = Math.max(1, innerHeight), d = Math.min(q.dpr, window.devicePixelRatio || 1); let k = d * q.scale * (q.budget ? dynScale : 1); if (q.budget && cw * ch * k * k > q.budget) k = Math.sqrt(q.budget / (cw * ch)); if (URLP.has('scale')) k = +URLP.get('scale') || 1;
  const w = Math.max(2, Math.round(cw * k)), h = Math.max(2, Math.round(ch * k)); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } PERF.w = w; PERF.h = h;
}
function shadowTex(S) {
  if (SHAD && SHAD.S === S) return; if (SHAD) { gl.deleteTexture(SHAD.t); gl.deleteFramebuffer(SHAD.fb); } SHAD = { S, on: S > 0 }; const N = S ? S * 2 : 4, t = mkTex(N, N, gl.DEPTH_COMPONENT24, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL); SHAD.t = t; SHAD.fb = mkFB(null, t);
}
// three square boxes seen from the sun: your turret, the nearest hull, the wide view. Snapped to whole texels so edges stay still.
function shadowBoxes(S) {
  const L = ENVR.sun, F = lookF([0, 0, 0], V.neg(L), Math.abs(L[1]) > .97 ? [0, 0, 1] : [0, 1, 0]), foc = DRAW.focus, c0 = OWN.F ? fpt(OWN.F, 4, 2, 30) : CAM.p, near = foc ? foc.p : V.mad(CAM.p, CAM.F.z, 230), r1 = foc ? foc.r : 300, far = V.mad(CAM.p, CAM.F.z, 1100);
  const B = [[c0, 72], [near, r1], [far, 1500]]; const out = [], bias = []; for (const [p, r] of B) { const tx = r * 2 / S, a = Math.round(V.dot(p, F.x) / tx) * tx, b = Math.round(V.dot(p, F.y) / tx) * tx, z = V.dot(p, F.z), e = CAM.p, depth = Math.max(900, r * 2.4), V_ = M4.view(F, [0, 0, 0]); V_[12] = V.dot(F.x, e) - a; V_[13] = V.dot(F.y, e) - b; V_[14] = V.dot(F.z, e) - z; out.push(M4.mul(M4.ortho(r, -depth, depth), V_)); bias.push(tx); } return { m: out, bias };
}
function pickLights(max) { // the strongest few for where the camera is
  const L = DRAW.lights, c = CAM.p; for (const l of L) { const d = V.dist(l.p, c); l.w = (l.c[0] + l.c[1] + l.c[2]) * l.r * l.r / (d * d * .2 + l.r * l.r * .5 + 60); } L.sort((a, b) => b.w - a.w); const n = Math.min(L.length, max, NLT); for (let i = 0; i < n; i++) { const l = L[i]; UB.set('uLP', [l.p[0] - c[0], l.p[1] - c[1], l.p[2] - c[2], l.r], i); UB.set('uLC', [l.c[0], l.c[1], l.c[2], 0], i); } return n;
}
// bent pieces of tunnel tell the shader; everything else must find the bend at zero
function setBend(u, b) { if (u.uBend === undefined) return; if (b) { gl.uniform4f(u.uBend, b[0], b[1], b[2], 0); u.bent = 1; } else if (u.bent) { gl.uniform4f(u.uBend, 0, 0, 0, 0); u.bent = 0; } }
function drawItem(it, u) { setBend(u, it.bend); setInst(it.F, it.s || 1, it.tint, it.ext); if (it.secs) { for (const s of it.secs) { if (s.F) setInst(s.F, it.s || 1, it.tint, s.ext || it.ext); drawMesh(it.m, s.a, s.n); } } else drawMesh(it.m); }
function camUniforms(q) {
  const W = RT.W, H = RT.H, F = CAM.F, vw = M4.view(F, [0, 0, 0]), P = M4.persp(CAM.tx, CAM.ty, NEAR.near, NEAR.far), Pn = M4.persp(CAM.tx, CAM.ty, NEAR.nnear, NEAR.nfar); CAM.VP = M4.mul(P, vw); CAM.VPn = M4.mul(Pn, vw); UB.set('uVP', CAM.VP); UB.set('uVPn', CAM.VPn);
  UB.set('uCR', [...F.x, CAM.tx]); UB.set('uCU', [...F.y, CAM.ty]); UB.set('uCF', [...F.z, G.time % 3600]); UB.set('uVw', [W, H, 1 / W, 1 / H]); UB.set('uNF', [NEAR.near, NEAR.far, NEAR.nnear, NEAR.nfar]);
  const E = ENVR; UB.set('uSunD', [...E.sun, .0115]); UB.set('uSunC', [...E.sunC, 1]); UB.set('uAmbU', [...E.ambU, 0]); UB.set('uAmbD', [...E.ambD, 0]); UB.set('uPlD', [...E.plD, 0]); UB.set('uPlC', [...E.plC, 0]); UB.set('uHaze', [...E.haze, E.hazeD]); UB.set('uMisc', [E.envK, E.skyK, E.exp * POST.expo, 1]); const n = pickLights(q.lights); UB.set('uOpt', [q.shadow ? q.pcf : 0.0001, q.shadow || 1, n, 1 / 90]);
}
function sceneTextures() { bindTex('uNrm', TEXS.nrm, gl.TEXTURE_2D_ARRAY); bindTex('uMat', TEXS.mat, gl.TEXTURE_2D_ARRAY); bindTex('uN3', TEXS.n3, gl.TEXTURE_3D); bindTex('uEnv', SKY.env, gl.TEXTURE_CUBE_MAP); { const a = SKY.set[SKY.cur], b = SKY.set[SKY.cur ^ 1], C = gl.TEXTURE_CUBE_MAP; bindTex('uSky', a.c, C); bindTex('uSkyZ', a.z, C); bindTex('uSkyB', b.c, C); bindTex('uSkyZB', b.z, C); } bindTex('uSpr', TEXS.spr); bindTex('uSign', TEXS.sign); bindTex('uGlass', TEXS.glass); bindTex('uShM', SHAD.t); }

function render(dt) {
  const q = QUALITY[QI]; if (gl.isContextLost()) return; skyTick(dt); frameNo++; STAT.draws = STAT.tris = 0; resizeCanvas(); setupTargets(canvas.width, canvas.height, q); shadowTex(q.shadow); const W = RT.W, H = RT.H;
  camUniforms(q); const D = DRAW; for (const b of D.batches) b.upload();
  // ---- shadows
  gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.enable(gl.CULL_FACE); gl.frontFace(gl.CW); gl.cullFace(gl.BACK); gl.disable(gl.BLEND);
  if (q.shadow) { const S = q.shadow, B = shadowBoxes(S); B.m.forEach((m, i) => UB.set('uSh', m, i, 16)); UB.set('uShB', [...B.bias, 0]); UB.upload(); bindTex('uShM', null); gl.bindFramebuffer(gl.FRAMEBUFFER, SHAD.fb); gl.viewport(0, 0, S * 2, S * 2); gl.clear(gl.DEPTH_BUFFER_BIT); const u = use(P_.shad); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.6, 3);
    for (let i = 0; i < 3; i++) { gl.viewport((i & 1) * S, (i >> 1) * S, S, S); gl.uniformMatrix4fv(u.uL, false, B.m[i]); for (const it of D.items) { if (it.noSh || (i === 0) !== !!it.near) continue; if (i === 1 && it.r && D.focus && V.dist(it.F.p, D.focus.p) > it.r + D.focus.r * 1.5) continue; if (it.shm) { const k = it.m, q2 = it.secs; it.m = it.shm; it.secs = q2 && q2.map(q => { const w = it.shm.secs[q.i]; return w ? { a: w[0], n: w[1], F: q.F, ext: q.ext, i: q.i } : { a: 0, n: 0, i: q.i }; }); drawItem(it, u); it.m = k; it.secs = q2; } else drawItem(it, u); } setBend(u, null); for (const b of D.batches) if (!b.noSh && (i === 0) === !!b.near) b.draw(); } gl.disable(gl.POLYGON_OFFSET_FILL); }
  else { for (let i = 0; i < 3; i++) UB.set('uSh', new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 1e6, 1e6, 0, 1]), i, 16); UB.upload(); }
  sceneTextures();
  // ---- solid things
  gl.bindFramebuffer(gl.FRAMEBUFFER, RT.msFB); gl.viewport(0, 0, W, H); gl.depthRange(0, 1); gl.clearColor(0, 0, 0, 1); gl.clearDepth(1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  const nz = +NEARZ; const solids = (near) => { gl.depthRange(near ? 0 : nz, near ? nz : 1); for (const pr of ['surf', 'rock']) { const u = use(P_[pr]); gl.uniform1f(u.uNear, near); for (const it of D.items) if ((it.p || 'surf') === pr && !!it.near === !!near) drawItem(it, u); setBend(u, null); for (const b of D.batches) if ((b.p || 'surf') === pr && !!b.near === !!near) b.draw(); }
    gl.enable(gl.BLEND); gl.depthMask(false); gl.blendFunc(gl.DST_COLOR, gl.ZERO); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-1.5, -3); const u = use(P_.mark); gl.uniform1f(u.uNear, near); for (const it of D.items) if (it.m.marks && !!it.near === !!near && !it.far) { setBend(u, it.bend); setInst(it.F, it.s || 1, it.tint, it.ext); if (it.secs) { for (const s of it.secs) if (it.m.marks.secs[s.i]) { if (s.F) setInst(s.F, it.s || 1, it.tint, s.ext || it.ext); drawMesh(it.m.marks, it.m.marks.secs[s.i][0], it.m.marks.secs[s.i][1]); } } else drawMesh(it.m.marks); } gl.disable(gl.POLYGON_OFFSET_FILL); gl.disable(gl.BLEND); gl.depthMask(true); };
  solids(0);
  gl.depthRange(nz, 1); gl.depthMask(false); gl.disable(gl.CULL_FACE); let u = use(P_.sky); gl.uniform1f(u.uSunK, ENVR.sunK); gl.uniform3fv(u.uSunS, SKY.def ? SKY.def.sun : ENVR.sun); { const a = SKY.set[SKY.cur], b = SKY.set[SKY.cur ^ 1], k = HDR ? 1 : 0, A = V.scl(V.sub(SKY.pos, a.o), k), B = V.scl(V.sub(SKY.pos, b.o), k); gl.uniform4f(u.uPar, ...A, b.full || SKY.mix < 1 ? SKY.mix : 1); gl.uniform4f(u.uParB, ...B, 0); } fsTri(); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); if (SKY.stars) { use(P_.star); SKY.stars.draw(); } if (SKY.def && SKY.def.P) { gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); for (const k of ['planS', 'airS']) { u = use(P_[k]); planetU(u, true); fsTri(); } gl.blendFunc(gl.ONE, gl.ONE); }
  u = use(P_.lamp); for (const it of D.items) if (it.m.lights && it.m.lights.length && !it.dead) { lampList(it.m); setBend(u, it.bend); const F = it.F, s = it.s || 1, c = CAM.p, e = it.ext; gl.uniform4f(u.uA, F.x[0] * s, F.y[0] * s, F.z[0] * s, F.p[0] - c[0]); gl.uniform4f(u.uB, F.x[1] * s, F.y[1] * s, F.z[1] * s, F.p[1] - c[1]); gl.uniform4f(u.uC, F.x[2] * s, F.y[2] * s, F.z[2] * s, F.p[2] - c[2]); gl.uniform4f(u.uPw, e ? e[0] : 1, 0, s, 0); it.m.lampQ.draw(); }
  gl.disable(gl.BLEND); gl.depthMask(true); gl.enable(gl.CULL_FACE); solids(1); gl.depthRange(0, 1);
  // ---- flatten to one sample, keep a readable depth picture
  blit(RT.msFB, RT.sceneFB, W, H, gl.COLOR_BUFFER_BIT); blit(RT.msFB, RT.depthFB, W, H, gl.DEPTH_BUFFER_BIT); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.depthMask(false); bindTex('uDepth', RT.depthTex);
  if (q.ao) { gl.viewport(0, 0, RT.aw, RT.ah); gl.bindFramebuffer(gl.FRAMEBUFFER, RT.aoFB); u = use(P_.ao); gl.uniform1f(u.uTaps, q.ao); fsTri(); u = use(P_.aob); gl.bindFramebuffer(gl.FRAMEBUFFER, RT.aoFB2); bindTex('uSrc', RT.aoTex); gl.uniform2f(u.uDir, 1 / RT.aw, 0); fsTri(); gl.bindFramebuffer(gl.FRAMEBUFFER, RT.aoFB); bindTex('uSrc', RT.aoTex2); gl.uniform2f(u.uDir, 0, 1 / RT.ah); fsTri(); gl.bindFramebuffer(gl.FRAMEBUFFER, RT.sceneFB); gl.viewport(0, 0, W, H); bindTex('uAO', RT.aoTex); gl.enable(gl.BLEND); gl.blendFunc(gl.DST_COLOR, gl.ZERO); use(P_.aom); fsTri(); gl.disable(gl.BLEND); }
  if (q.gas && ENVR.gas) gasPass(q, W, H);
  if (ENVR.ice) icePass(q, W, H);
  // ---- effects
  gl.bindFramebuffer(gl.FRAMEBUFFER, RT.sceneFB); gl.viewport(0, 0, W, H); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); fxDraw(q); gl.disable(gl.BLEND);
  post(q, W, H); gl.depthMask(true);
}
// gas among the ships: marched small, smoothed, then laid over the picture with care at the edges of hulls
function gasPass(q, W, H) {
  const w = Math.max(2, Math.ceil(W / q.gas)), h = Math.max(2, Math.ceil(H / q.gas)), E = ENVR.gas; if (RT.gw !== w || RT.gh !== h) { for (const k of ['gasT', 'gasT2']) if (RT[k]) { gl.deleteTexture(RT[k]); gl.deleteFramebuffer(RT[k + 'F']); } for (const k of ['gasT', 'gasT2']) { RT[k] = mkTex(w, h, CFMT, gl.NEAREST); RT[k + 'F'] = mkFB(RT[k]); } RT.gw = w; RT.gh = h; }
  gl.viewport(0, 0, w, h); gl.bindFramebuffer(gl.FRAMEBUFFER, RT.gasTF); let u = use(P_.gas); const S = E.star || ENVR.sun, c = CAM.p, k = E.k === undefined ? 1 : E.k; gl.uniform4fv(u.uG, [...V.norm(S), 1 / (E.size || 9000), ...E.c, E.thick * k, ...E.c2, E.th || .58, ...E.amb, E.sh || 1.4, c[0], c[1], c[2], E.seed || 0, E.near || 140, E.full || 900, E.far || 15000, q.gasN]); fsTri();
  gl.bindFramebuffer(gl.FRAMEBUFFER, RT.gasT2F); use(P_.gasb); bindTex('uSrc', RT.gasT); fsTri(); gl.bindFramebuffer(gl.FRAMEBUFFER, RT.sceneFB); gl.viewport(0, 0, W, H); use(P_.gasc); bindTex('uSrc', RT.gasT2); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.SRC_ALPHA); fsTri(); gl.disable(gl.BLEND);
}
function lampList(m) { if (m.lampQ) return; const q = m.lampQ = new Quads(8, m.lights.length); for (const [p, c, s, b] of m.lights) q.f.set([p[0], p[1], p[2], s, c[0], c[1], c[2], b], q.slot()); q.upload(); }
function sunOnScreen() { if (!ENVR.sunK) return [0, 0, 0]; const c = CAM.VP, d = SKY.def ? SKY.def.sun : ENVR.sun, w = c[3] * d[0] + c[7] * d[1] + c[11] * d[2]; if (w < .02) return [0, 0, 0]; const x = (c[0] * d[0] + c[4] * d[1] + c[8] * d[2]) / w, y = (c[1] * d[0] + c[5] * d[1] + c[9] * d[2]) / w; return [x * .5 + .5, y * .5 + .5, smooth(2.2, .9, Math.max(Math.abs(x), Math.abs(y)))]; }
function post(q, W, H) {
  const B = RT.bloom; let u = use(P_.down), src = RT.sceneTex, sw = W, sh = H; B.forEach((b, i) => { gl.bindFramebuffer(gl.FRAMEBUFFER, b.fb); gl.viewport(0, 0, b.w, b.h); bindTex('uSrc', src); gl.uniform4f(u.uT, 1 / sw, 1 / sh, i === 0 ? 1 : 0, 0); fsTri(); src = b.t; sw = b.w; sh = b.h; });
  u = use(P_.up); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = B.length - 1; i > 0; i--) { gl.bindFramebuffer(gl.FRAMEBUFFER, B[i - 1].fb); gl.viewport(0, 0, B[i - 1].w, B[i - 1].h); bindTex('uSrc', B[i].t); gl.uniform4f(u.uT, 1 / B[i].w, 1 / B[i].h, 0, .82); fsTri(); } gl.disable(gl.BLEND);
  const sun = sunOnScreen(); let shaft = 0; if (q.shafts && sun[2] > .01) { gl.viewport(0, 0, RT.sw, RT.sh); gl.bindFramebuffer(gl.FRAMEBUFFER, RT.shaftFB); u = use(P_.shf); gl.uniform3fv(u.uSunS, SKY.def.sun); fsTri(); u = use(P_.shb); for (let k = 0; k < 2; k++) { gl.bindFramebuffer(gl.FRAMEBUFFER, k ? RT.shaftFB : RT.shaftFB2); bindTex('uSrc', k ? RT.shaftTex2 : RT.shaftTex); gl.uniform4f(u.uS, sun[0], sun[1], k ? .012 : .055, 0); fsTri(); } shaft = .07 * sun[2]; bindTex('uShaft', RT.shaftTex); } else bindTex('uShaft', TEXS.black || (TEXS.black = blackTex()));
  const fx = q.msaa === 0; if (fx && (!RT.ldr || RT.lw !== W || RT.lh !== H)) { if (RT.ldr) { gl.deleteTexture(RT.ldr); gl.deleteFramebuffer(RT.ldrFB); } RT.ldr = mkTex(W, H, gl.RGBA8, gl.LINEAR); RT.ldrFB = mkFB(RT.ldr); RT.lw = W; RT.lh = H; }
  gl.bindFramebuffer(gl.FRAMEBUFFER, fx ? RT.ldrFB : null); gl.viewport(0, 0, W, H); u = use(P_.fin); bindTex('uSrc', RT.sceneTex); bindTex('uBloom', B[0].t); const E = ENVR, P = POST;
  gl.uniform4f(u.uA, E.bloom * .16, shaft, q.ao ? .0035 : .002, clamp(P.hurt, 0, 1)); gl.uniform4f(u.uB, ...E.lift, E.sat); gl.uniform4f(u.uC, ...E.gain, E.vig); gl.uniform4f(u.uD, sun[0], sun[1], sun[2], P.glass === undefined ? 1 : P.glass); gl.uniform4f(u.uE, P.hx, P.hy, P.grey, P.crack); gl.uniform4f(u.uG, (P.white || 0) * (OPT.calm ? .5 : 1), P.fade, P.shield, P.flash || 0); fsTri();
  if (fx) { gl.bindFramebuffer(gl.FRAMEBUFFER, null); use(P_.fxaa); bindTex('uSrc', RT.ldr); fsTri(); }
}
function blackTex() { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, 1, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); return t; }
function project(p) { // world point to screen: [x 0..1, y 0..1 from the top, distance ahead]
  const c = CAM.p, d = [p[0] - c[0], p[1] - c[1], p[2] - c[2]], z = V.dot(d, CAM.F.z); if (z < .1) return [-9, -9, z]; return [.5 + .5 * V.dot(d, CAM.F.x) / (z * CAM.tx), .5 - .5 * V.dot(d, CAM.F.y) / (z * CAM.ty), z]; }

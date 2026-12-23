// Frame: visibility, light lists, shadow tiles, reflections, passes.
const CAM = { p: [0, 1.6, 0], f: [0, 0, 1], r: [-1, 0, 0], u: [0, 1, 0], fov: 72 * DEG, asp: 1.6, vp: M4.ident(), view: M4.ident(), planes: null };
const LAMP = { p: [0, 0, 0], d: [0, 0, 1], I: 26, cone: 33 * DEG, col: [1, .95, .86], k: 1, vp: M4.ident(), planes: null };
const SCN = { dyn: [], skins: [], vm: [], glass: [], batches: [], push: [] };
const DYN = [];             // moving lights this frame: {p, col, I, range}
let QI = clamp(URLP.get('q') !== null ? ({ low: 0, medium: 1, high: 2, max: 3 }[URLP.get('q')] ?? 2) : SAVE.get('quality', matchMedia('(pointer: coarse)').matches ? 1 : 2), 0, 3);
const PERF = { fps: 0, ms: 0, draws: 0, tris: 0, tiles: 0, w: 0, h: 0 };
let dynScale = 1, frameNo = 0, expo = 1;
const SKY = { rot: 0, on: 0, storm: 0, flash: 0, sunI: 0, sunD: [0, -1, 0], sunC: [.5, .7, 1] };
const POST = { hurt: 0, low: 0, fade: 0, fadeCol: [0, 0, 0], noise: 0, blind: 0, tint: [1, 1, 1], gamma: SAVE.get('gamma', 1), expK: 1, fog: [1, 1, 1], den: .012, mistY: 0, mistF: 2.4, mist: .010, amb: .0035, vol: 1, vein: 0 };

function planesOf(m) { const P = []; for (const [i, s] of [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]]) { const a = m[3] + s * m[i], b = m[7] + s * m[4 + i], c = m[11] + s * m[8 + i], d = m[15] + s * m[12 + i], l = Math.hypot(a, b, c) || 1; P.push([a / l, b / l, c / l, d / l]); } return P; }
function boxIn(P, lo, hi) { for (const q of P) if (q[0] * (q[0] > 0 ? hi[0] : lo[0]) + q[1] * (q[1] > 0 ? hi[1] : lo[1]) + q[2] * (q[2] > 0 ? hi[2] : lo[2]) + q[3] < 0) return false; return true; }
function sphIn(P, c, r) { for (const q of P) if (q[0] * c[0] + q[1] * c[1] + q[2] * c[2] + q[3] < -r) return false; return true; }
const linked = (a, b) => a === b || a.doors.some(d => (d.A === b || d.B === b) && (d.t > .02 || d.kind === 'arch'));

function camUpdate() {
  const C = CAM; C.view = M4.view(C.p, C.r, C.u, C.f); C.proj = M4.persp(C.fov, C.asp, CLIP_N, CLIP_F); C.vp = M4.mul(C.proj, C.view); C.planes = planesOf(C.vp); C.room = roomAt(C.p[0], C.p[2]) || C.room || W.rooms[0];
}
function visibleRooms(from, P, max) { const seen = new Set([from]), q = [from]; while (q.length) { const r = q.shift(); for (const d of r.doors) { if (d.t < .02 && d.kind !== 'arch') continue; const o = d.A === r ? d.B : d.A; if (seen.has(o) || (P && !boxIn(P, [d.lo[0] - .3, d.lo[1], d.lo[2] - .3], [d.hi[0] + .3, d.hi[1] + .2, d.hi[2] + .3]))) continue; seen.add(o); q.push(o); if (seen.size > (max || 99)) return seen; } } return seen; }

// ---------- lights ----------
const DYN0 = NLT - 20;
function lightsUpdate(dt, t) {
  for (const L of W.lights) {
    const on = lightOn(L); let k = on;
    if (on && OPT.calm) { if (L.mode === 'flicker') k = .8 + .06 * Math.sin(t * .9 + L.ph); else if (L.mode === 'broken') k = .30; else if (L.mode === 'pulse') k = .55 + .2 * Math.sin(t * 1.2 + L.ph); } else if (on) { if (L.mode === 'flicker') { const n = Math.sin(t * 17 + L.ph) * Math.sin(t * 5.3 + L.ph * 1.7) + Math.sin(t * 41 + L.ph); k = n > .95 ? .12 : .82 + .18 * Math.sin(t * 60 + L.ph); } else if (L.mode === 'broken') { const c = (t * .55 + L.ph) % 1; k = c < .10 || (c > .16 && c < .19) || (c > .5 && c < .53) ? 1.1 : .015; } else if (L.mode === 'pulse') k = .55 + .45 * Math.sin(t * 2.1 + L.ph); }
    L.tk = k * (L.lvl === undefined ? 1 : L.lvl); L.k = L.k + (L.tk - L.k) * (dt >= 1 ? 1 : 1 - Math.exp(-dt * (L.mode === 'on' ? 9 : 40)));
    if (L.rot) { const a = t * L.rot + L.ph; L.dir = V.norm([Math.cos(a), -.12, Math.sin(a)]); }
    LB.set('uLP', [L.p[0], L.p[1], L.p[2], L.range], L.i); const I = L.I * L.k; LB.set('uLC', [L.col[0] * I, L.col[1] * I, L.col[2] * I, L.cosO], L.i); LB.set('uLD', [L.dir[0], L.dir[1], L.dir[2], L.cosI], L.i); LB.set('uLQ', [L.tile, L.k, L.size, 0], L.i);
  }
  DYN.sort((a, b) => b.I / (1 + V.dist2(b.p, CAM.p) * .1) - a.I / (1 + V.dist2(a.p, CAM.p) * .1)); DYN.length = Math.min(DYN.length, 20);
  DYN.forEach((L, i) => { const k = DYN0 + i; L.i = k; LB.set('uLP', [L.p[0], L.p[1], L.p[2], L.range], k); LB.set('uLC', [L.col[0] * L.I, L.col[1] * L.I, L.col[2] * L.I, -2], k); LB.set('uLD', [0, 1, 0, 0], k); LB.set('uLQ', [-1, 1, L.size || .3, 0], k); L.r = roomAt(L.p[0], L.p[2]); });
}
const _li = new Int32Array(12);
function lightList(r, lo, hi, q, cx, cy, cz) { // the strongest lights that can reach a box
  const out = []; for (const o of q.tile ? r.near : [r]) { if (o !== r && !linked(o, r)) continue; for (const L of o.lights) { if (L.k < .004) continue; const dx = Math.max(lo[0] - L.p[0], 0, L.p[0] - hi[0]), dy = Math.max(lo[1] - L.p[1], 0, L.p[1] - hi[1]), dz = Math.max(lo[2] - L.p[2], 0, L.p[2] - hi[2]), d2 = dx * dx + dy * dy + dz * dz; if (d2 > L.range * L.range) continue; if (o !== r && L.tile < 0) continue; const e2 = (cx - L.p[0]) ** 2 + (cz - L.p[2]) ** 2; out.push([L.I * L.k * (o === r ? 1 : .5) / (1 + d2 + e2 * .12), L.i]); } }
  for (const L of DYN) { if (L.r && L.r !== r && !linked(L.r, r)) continue; const dx = Math.max(lo[0] - L.p[0], 0, L.p[0] - hi[0]), dy = Math.max(lo[1] - L.p[1], 0, L.p[1] - hi[1]), dz = Math.max(lo[2] - L.p[2], 0, L.p[2] - hi[2]), d2 = dx * dx + dy * dy + dz * dz; if (d2 < L.range * L.range) out.push([L.I * 1.5 / (1 + d2), L.i]); }
  out.sort((a, b) => b[0] - a[0]); const n = Math.min(out.length, q.lights, 12); for (let i = 0; i < n; i++) _li[i] = out[i][1]; return n;
}
function setLights(P, n) { gl.uniform1i(P.u.uLN, n); if (n) gl.uniform4iv(P.u.uLI, _li); }

// ---------- shadow tiles for fixed lights, and the lamp's shadow map ----------
const ATL = { tile: 0, tex: null, fb: null, slots: [], w: 0, h: 0 }, LSH = { size: 0, tex: null, fb: null };
function setupShadows(q) {
  if (ATL.tile !== q.tile) { if (ATL.tex) { gl.deleteTexture(ATL.tex); gl.deleteFramebuffer(ATL.fb); ATL.tex = null; } ATL.tile = q.tile; ATL.w = (q.tile || 1) * 8; ATL.h = (q.tile || 1) * 5; ATL.tex = mkShadowTex(ATL.w, ATL.h); ATL.fb = mkFB(null, ATL.tex); ATL.slots = Array.from({ length: q.tile ? NSM : 0 }, (_, i) => ({ i, L: null, last: -1, sig: '' })); for (const L of W.lights) L.tile = -1; }
  if (LSH.size !== q.lampSh) { if (LSH.tex) { gl.deleteTexture(LSH.tex); gl.deleteFramebuffer(LSH.fb); } LSH.size = q.lampSh; LSH.tex = mkShadowTex(q.lampSh, q.lampSh); LSH.fb = mkFB(null, LSH.tex); }
}
function tilesReset() { for (const s of ATL.slots) { s.L = null; s.last = -1; s.sig = ''; } for (const L of W.lights) L.tile = -1; }
function lightMat(L, near) { const F = lookF(L.p, L.dir, Math.abs(L.dir[1]) > .95 ? [0, 0, 1] : [0, 1, 0]), fov = Math.min(2 * Math.acos(clamp(L.cosO, -1, 1)) + 4 * DEG, 164 * DEG); return M4.mul(M4.persp(fov, 1, near || .07, L.range), M4.view(L.p, V.scl(F.x, -1), F.y, F.z)); }
function geoBegin(P, vp) { gl.useProgram(P.p); gl.uniformMatrix4fv(P.u.uPVP, false, vp); if (P.u.uPushN) { const n = Math.min(8, SCN.push.length); gl.uniform1i(P.u.uPushN, n); if (n) { const a = new Float32Array(32); for (let i = 0; i < n; i++) a.set(SCN.push[i], i * 4); gl.uniform4fv(P.u.uPush, a); } } }
function drawCasters(vp, planes, rooms, dynOnly) { // depth only
  let d = 0; geoBegin(PROG.dep, vp); setInst(ID_F, 1);
  if (!dynOnly) for (const r of rooms) for (const c of r.chunks) if (c.mesh && boxIn(planes, c.lo, c.hi)) { drawMesh(c.mesh); d++; }
  for (const o of SCN.dyn) if (o.cast !== false && sphIn(planes, o.F.p, o.rad || 1.6)) { setInst(o.F, o.s || 1, null, o.ext); drawMesh(o.mesh); d++; }
  for (const b of SCN.batches) if (b.cast) { b.draw(); d++; }
  if (SCN.skins.length) { geoBegin(PROG.depSkin, vp); for (const s of SCN.skins) if (sphIn(planes, s.c, s.rad)) { gl.uniform1i(PROG.depSkin.u.uRow, s.row); gl.vertexAttrib4f(10, 1, 1, 1, 1); gl.vertexAttrib4f(11, s.ext[0], s.ext[1], s.ext[2], s.ext[3]); drawMesh(s.mesh); d++; } }
  return d;
}
function shadowTiles(q, vis) {
  if (!q.tile) return 0; let draws = 0; const cand = [];
  for (const r of vis) for (const n of r.near) for (const L of n.lights) if (L.sh && L.mark !== frameNo) { L.mark = frameNo; if (L.k < .004 && L.tile < 0) continue; const d2 = V.dist2(L.p, CAM.p); cand.push([d2 * (n === CAM.room ? .3 : 1), L]); }
  cand.sort((a, b) => a[0] - b[0]); cand.length = Math.min(cand.length, NSM - 4); let budget = TEST ? 99 : 6, dyn = q.dyn;
  gl.bindFramebuffer(gl.FRAMEBUFFER, ATL.fb); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); gl.depthMask(true); gl.colorMask(false, false, false, false); gl.enable(gl.SCISSOR_TEST); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.6, 4); gl.disable(gl.CULL_FACE);
  for (const [, L] of cand) {
    let s = L.tile >= 0 ? ATL.slots[L.tile] : null; if (!s) { let best = null; for (const t of ATL.slots) if (!t.L || t.last < frameNo) if (!best || !t.L || t.last < best.last) { best = t; if (!t.L) break; } if (!best) continue; if (budget <= 0) continue; if (best.L) best.L.tile = -1; best.L = L; L.tile = best.i; best.sig = ''; s = best; }
    s.last = frameNo; let near = false; for (const m of SCN.skins) if (V.dist2(m.c, L.p) < (L.range * .8 + m.rad) ** 2) { near = true; break; } if (!near) for (const o of SCN.dyn) if (o.live && V.dist2(o.F.p, L.p) < L.range * L.range * .6) { near = true; break; }
    const sig = L.r.doors.map(d => Math.round(d.t * 10)).join() + (L.rot ? frameNo : ''); let go = s.sig !== sig; if (near && dyn > 0) { go = true; dyn--; } else if (!near && s.near) go = true; if (!go || budget <= 0) continue; budget--; s.sig = sig; s.near = near;
    const vp = lightMat(L), T = q.tile, tx = (s.i % 8) * T, ty = Math.floor(s.i / 8) * T, m = M4.ident(), sx = T / ATL.w, sy = T / ATL.h; m[0] = .5 * sx; m[5] = .5 * sy; m[10] = .5; m[12] = tx / ATL.w + .5 * sx; m[13] = ty / ATL.h + .5 * sy; m[14] = .5; LB.data.set(M4.mul(m, vp), LB.off.uSM + s.i * 16);
    gl.viewport(tx, ty, T, T); gl.scissor(tx, ty, T, T); gl.clear(gl.DEPTH_BUFFER_BIT); draws += drawCasters(vp, planesOf(vp), L.r.near.filter(r => linked(r, L.r))); PERF.tiles++;
  }
  gl.disable(gl.SCISSOR_TEST); gl.disable(gl.POLYGON_OFFSET_FILL); gl.colorMask(true, true, true, true); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return draws;
}
function lampShadowPass(q, vis) {
  const F = lookF(LAMP.p, LAMP.d), vp = M4.mul(M4.persp(LAMP.cone * 2 + 3 * DEG, 1, .12, 40), M4.view(LAMP.p, V.scl(F.x, -1), F.y, F.z)), m = M4.ident(); LAMP.planes = planesOf(vp); m[0] = m[5] = m[10] = .5; m[12] = m[13] = m[14] = .5; LAMP.vp = M4.mul(m, vp);
  gl.bindFramebuffer(gl.FRAMEBUFFER, LSH.fb); gl.viewport(0, 0, LSH.size, LSH.size); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); gl.depthMask(true); gl.colorMask(false, false, false, false); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.4, 3);
  const d = LAMP.k > 0 ? drawCasters(vp, LAMP.planes, vis) : 0; gl.disable(gl.POLYGON_OFFSET_FILL); gl.colorMask(true, true, true, true); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return d;
}

// ---------- reflections: a small cube picture taken inside every chunk ----------
const PRB = { dummy: null, fb: null, dep: null, size: 0 }, CUBE = [[[1, 0, 0], [0, -1, 0]], [[-1, 0, 0], [0, -1, 0]], [[0, 1, 0], [0, 0, 1]], [[0, -1, 0], [0, 0, -1]], [[0, 0, 1], [0, -1, 0]], [[0, 0, -1], [0, -1, 0]]];
function mkCube(n) { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + TU.uEnv); gl.bindTexture(gl.TEXTURE_CUBE_MAP, t); gl.texStorage2D(gl.TEXTURE_CUBE_MAP, Math.floor(Math.log2(n)) + 1, CFMT, n, n); gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MAG_FILTER, gl.LINEAR); return t; }
function setupProbes(q) { if (PRB.size === q.probe) return; PRB.size = q.probe; if (!PRB.dummy) { PRB.dummy = mkCube(1); PRB.fb = gl.createFramebuffer(); } if (PRB.dep) gl.deleteRenderbuffer(PRB.dep); PRB.dep = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, PRB.dep); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, q.probe, q.probe); for (const c of W.chunks || []) if (c.env) { gl.deleteTexture(c.env); c.env = null; c.envOk = false; } }
function captureProbe(c, q) {
  const r = c.r, n = PRB.size; if (!c.env) c.env = mkCube(n); let p = [c.c[0], r.y + Math.min(1.6, r.h * .5), c.c[2]]; if (c.probeP) p = c.probeP; c.pp = p; const save = UB.data.slice(), rooms = r.near.filter(o => linked(o, r));
  UB.set('uOpt', [0, 0, 1, LSH.size]); UB.set('uLampP', [0, -99, 0, 0]);
  gl.bindFramebuffer(gl.FRAMEBUFFER, PRB.fb); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, PRB.dep); gl.viewport(0, 0, n, n); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); gl.depthMask(true); gl.disable(gl.BLEND); bindTex('uEnv', PRB.dummy, gl.TEXTURE_CUBE_MAP);
  const proj = M4.persp(PI / 2, 1, .08, 90);
  for (let i = 0; i < 6; i++) { const [f, u] = CUBE[i], vp = M4.mul(proj, M4.view(p, V.cross(f, u), u, f)), P = planesOf(vp); UB.set('uCam', [p[0], p[1], p[2], G.time]); UB.set('uVP', vp); UB.set('uInvVP', M4.inv(vp)); UB.upload();
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + i, c.env, 0); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); geoBegin(PROG.lit, vp); setInst(ID_F, 1); gl.uniform1f(PROG.lit.u.uVM, 0); gl.uniform4f(PROG.lit.u.uProbe, 0, 0, 0, 0); gl.uniform4f(PROG.lit.u.uBoxA, 0, 0, 0, 0); gl.uniform4f(PROG.lit.u.uBoxB, 0, 0, 0, 0);
    for (const o of rooms) for (const k of o.chunks) if (k.mesh && boxIn(P, k.lo, k.hi)) { setLights(PROG.lit, lightList(o, k.lo, k.hi, QUALITY[QI], k.c[0], k.c[1], k.c[2])); gl.uniform4fv(PROG.lit.u.uInf, o.inf); drawMesh(k.mesh); }
    if (SKY.on) skyPass(); }
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, null, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.activeTexture(gl.TEXTURE0 + TU.uEnv); gl.bindTexture(gl.TEXTURE_CUBE_MAP, c.env); gl.generateMipmap(gl.TEXTURE_CUBE_MAP); gl.activeTexture(gl.TEXTURE0); UB.data.set(save); UB.upload(); c.envOk = true;
}
function skyPass() { const S = PROG.sky; gl.depthFunc(gl.LEQUAL); gl.depthMask(false); gl.useProgram(S.p); gl.uniform4f(S.u.uSky, SKY.on, SKY.storm, SKY.flash, SKY.rot); fsTri(); gl.depthMask(true); }

// ---------- bones ----------
const BONES = { W: 144, H: 72, tex: null, data: new Float32Array(144 * 72 * 4), n: 0 };
function bonesUpload() { gl.activeTexture(gl.TEXTURE0 + TU.uBones); if (!BONES.tex) { BONES.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, BONES.tex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, BONES.W, BONES.H); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b); } gl.bindTexture(gl.TEXTURE_2D, BONES.tex); if (BONES.n) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, BONES.W, BONES.n, gl.RGBA, gl.FLOAT, BONES.data); gl.activeTexture(gl.TEXTURE0); }

// ---------- the frame ----------
function resize() {
  const q = QUALITY[QI], cw = Math.max(1, innerWidth), ch = Math.max(1, innerHeight), dpr = Math.min(devicePixelRatio || 1, q.dpr); let sc = q.scale * (q.budget ? dynScale : 1); if (URLP.has('scale')) sc = +URLP.get('scale') || 1;
  let w = Math.max(2, Math.round(cw * dpr * sc)), h = Math.max(2, Math.round(ch * dpr * sc)); if (q.budget && w * h > q.budget && !URLP.has('scale')) { const k = Math.sqrt(q.budget / (w * h)); w = Math.round(w * k); h = Math.round(h * k); }
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } CAM.asp = cw / ch; return [w, h];
}
function chunkUniforms(P, c, q) { const r = c.r, k = r.envK === undefined ? 1 : r.envK; gl.uniform4f(P.u.uBoxA, r.x0, r.y, r.z0, Math.log2(PRB.size) - 1); gl.uniform4f(P.u.uBoxB, r.x1, r.y + r.h, r.z1, c.envOk ? k : 0); const p = c.pp || c.c; gl.uniform4f(P.u.uProbe, p[0], p[1], p[2], r.kind === 'box' && !r.open ? 1 : 0); gl.activeTexture(gl.TEXTURE0 + TU.uEnv); gl.bindTexture(gl.TEXTURE_CUBE_MAP, c.envOk ? c.env : PRB.dummy); }
function render(dt) {
  const q = QUALITY[QI], [w, h] = resize(); frameNo++; PERF.draws = PERF.tris = PERF.tiles = 0; setupTargets(w, h, q); setupShadows(q); buildMaterials(q.tex); setupProbes(q); camUpdate(); lightsUpdate(dt, G.time);
  for (const [t, n] of [[MAT.alb, 'uAlb'], [MAT.nrm, 'uNrm']]) bindTex(n, t, gl.TEXTURE_2D_ARRAY); bindTex('uVol', W.vol.tex, gl.TEXTURE_3D); bindTex('uDecal', DEC.tex); bindTex('uAtlas', null); bindTex('uLampSh', null); bindTex('uAO', null); bindTex('uDepth', null); bindTex('uScene', null); bindTex('uSrc', null);
  const vis = visibleRooms(CAM.room, CAM.planes), vr = [...vis], chunks = []; for (const r of vr) for (const c of r.chunks) if (c.mesh && boxIn(CAM.planes, c.lo, c.hi)) chunks.push(c); chunks.sort((a, b) => V.dist2(a.c, CAM.p) - V.dist2(b.c, CAM.p));
  const C = CAM; UB.set('uVP', C.vp); UB.set('uView', C.view); UB.set('uInvVP', M4.inv(C.vp)); UB.set('uCam', [C.p[0], C.p[1], C.p[2], G.time]); UB.set('uClip', [CLIP_N, CLIP_F, w, h]);
  UB.set('uFog', [...POST.fog, POST.den]); UB.set('uFog2', [POST.mistY, POST.mistF, POST.mist, .75]); UB.set('uLampP', [...LAMP.p, LAMP.I * LAMP.k]); UB.set('uLampD', [...LAMP.d, Math.cos(LAMP.cone)]); UB.set('uLampC', [...LAMP.col, Math.cos(LAMP.cone * .3)]);
  UB.set('uOpt', [LAMP.k > 0 ? q.pcf : 0, q.ao ? 1 : 0, q.vol ? 1 : 0, q.lampSh]); const v = W.vol; UB.set('uVolO', [W.bx, v.bot, W.bz, POST.vol]); UB.set('uVolS', [1 / v.size[0], 1 / v.size[1], 1 / v.size[2], POST.amb]); UB.set('uMisc', [POST.vein, q.tile ? 1 : 0, ATL.w, ATL.h]);
  UB.set('uSunD', [...SKY.sunD, SKY.sunI * (vr.some(r => r.open) ? 1 : 0)]); UB.set('uSunC', [...SKY.sunC, 1]); UB.upload(); bonesUpload(); for (const b of SCN.batches) b.upload();
  PERF.draws += shadowTiles(q, vr); PERF.draws += lampShadowPass(q, vr); UB.set('uLampVP', LAMP.vp); UB.upload(); for (const L of W.lights) LB.data[LB.off.uLQ + L.i * 4] = L.tile; LB.upload(); bindTex('uAtlas', ATL.tex); bindTex('uLampSh', LSH.tex);
  { let n = TEST ? 40 : 1; for (const c of chunks) if (!c.envOk && n-- > 0) captureProbe(c, q); }
  // depth first, so the expensive shading runs once per pixel
  gl.bindFramebuffer(gl.FRAMEBUFFER, RT.msFB); gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 1); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.colorMask(false, false, false, false);
  const dynV = SCN.dyn.filter(o => sphIn(C.planes, o.F.p, o.rad || 1.6)), skV = SCN.skins.filter(s => sphIn(C.planes, s.c, s.rad)); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1, 1);
  geoBegin(PROG.dep, C.vp); if (SCN.vm.length) { gl.depthRange(0, .05); for (const o of SCN.vm) { setInst(o.F, o.s || 1); drawMesh(o.mesh); } gl.depthRange(0, 1); }
  setInst(ID_F, 1); for (const c of chunks) drawMesh(c.mesh); for (const o of dynV) { setInst(o.F, o.s || 1, null, o.ext); drawMesh(o.mesh); } for (const b of SCN.batches) b.draw();
  if (skV.length) { geoBegin(PROG.depSkin, C.vp); for (const s of skV) { gl.uniform1i(PROG.depSkin.u.uRow, s.row); gl.vertexAttrib4f(11, s.ext[0], s.ext[1], s.ext[2], s.ext[3]); drawMesh(s.mesh); } }
  gl.disable(gl.POLYGON_OFFSET_FILL); gl.colorMask(true, true, true, true); blit(RT.msFB, RT.depthFB, w, h, gl.DEPTH_BUFFER_BIT);
  if (q.ao) { gl.disable(gl.DEPTH_TEST); bindTex('uDepth', RT.depthTex); gl.bindFramebuffer(gl.FRAMEBUFFER, RT.aoFB); gl.viewport(0, 0, RT.aw, RT.ah); gl.useProgram(PROG.ao.p); gl.uniform2f(PROG.ao.u.uPrj, C.proj[0], C.proj[5]); gl.uniform1i(PROG.ao.u.uSteps, q.ao); fsTri(); bindTex('uSrc', RT.aoTex); gl.bindFramebuffer(gl.FRAMEBUFFER, RT.aoFB2); gl.useProgram(PROG.aoBlur.p); gl.uniform2f(PROG.aoBlur.u.uTexel, 1 / RT.aw, 1 / RT.ah); fsTri(); bindTex('uAO', RT.aoTex2); bindTex('uDepth', null); }
  // lit surfaces
  gl.bindFramebuffer(gl.FRAMEBUFFER, RT.msFB); gl.viewport(0, 0, w, h); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(false);
  const lit = (P) => { geoBegin(P, C.vp); gl.uniform1f(P.u.uVM, 0); }, L = PROG.lit; lit(L); setInst(ID_F, 1);
  for (const c of chunks) { setLights(L, lightList(c.r, c.lo, c.hi, q, clamp(C.p[0], c.lo[0], c.hi[0]), 0, clamp(C.p[2], c.lo[2], c.hi[2]))); chunkUniforms(L, c, q); gl.uniform4fv(L.u.uInf, c.r.inf); drawMesh(c.mesh); PERF.draws++; PERF.tris += c.tris; }
  const at = (P, p, rad) => { const r = roomAt(p[0], p[2]) || C.room, c = chunkAt(r, p[0], p[2]); setLights(P, lightList(r, [p[0] - rad, p[1] - rad, p[2] - rad], [p[0] + rad, p[1] + rad, p[2] + rad], q, p[0], p[1], p[2])); chunkUniforms(P, c, q); }; gl.uniform4f(L.u.uInf, 0, 0, 0, 0);
  for (const o of dynV) { at(L, o.F.p, .5); setInst(o.F, o.s || 1, o.tint, o.ext); drawMesh(o.mesh); PERF.draws++; } if (SCN.batches.some(b => b.n)) { at(L, V.mad(C.p, C.f, 2), 3); for (const b of SCN.batches) b.draw(); }
  if (skV.length) { const K = PROG.skin; lit(K); gl.uniform4f(K.u.uInf, 0, 0, 0, 0); for (const s of skV) { at(K, s.c, s.rad * .6); gl.uniform1i(K.u.uRow, s.row); gl.vertexAttrib4f(10, s.tint[0], s.tint[1], s.tint[2], s.tint[3]); gl.vertexAttrib4f(11, s.ext[0], s.ext[1], s.ext[2], s.ext[3]); drawMesh(s.mesh); PERF.draws++; } }
  if (SCN.vm.length) { lit(L); gl.uniform1f(L.u.uVM, 1); gl.uniform4f(L.u.uInf, 0, 0, 0, 0); at(L, C.p, .4); gl.depthRange(0, .05); for (const o of SCN.vm) { setInst(o.F, o.s || 1, o.tint, o.ext); drawMesh(o.mesh); } gl.depthRange(0, 1); }
  if (SKY.on && vr.some(r => r.open || r.win)) skyPass(); gl.depthMask(false); gl.depthFunc(gl.LEQUAL);
  // signs and stains, then glass
  gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-1.5, -6); const D = PROG.decal; lit(D); gl.uniform4f(D.u.uInf, 0, 0, 0, 0); setInst(ID_F, 1);
  for (const c of chunks) if (c.dmesh) { setLights(D, lightList(c.r, c.lo, c.hi, q, clamp(C.p[0], c.lo[0], c.hi[0]), 0, clamp(C.p[2], c.lo[2], c.hi[2]))); chunkUniforms(D, c, q); drawMesh(c.dmesh); PERF.draws++; }
  decalsDraw(D, at); gl.disable(gl.POLYGON_OFFSET_FILL);
  if (SCN.glass.length) { const X = PROG.glass; lit(X); gl.uniform4f(X.u.uInf, 0, 0, 0, 0); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); for (const o of SCN.glass) if (sphIn(C.planes, o.F.p, o.rad || 3) && (!o.r || vis.has(o.r))) { at(X, o.F.p, .5); setInst(o.F, o.s || 1, o.tint); drawMesh(o.mesh); } }
  gl.disable(gl.BLEND); gl.depthMask(true); gl.disable(gl.DEPTH_TEST); blit(RT.msFB, RT.sceneFB, w, h, gl.COLOR_BUFFER_BIT); bindTex('uDepth', RT.depthTex);
  if (q.vol) { // fog
    const fl = []; for (const r of vr) for (const l of r.lights) if (l.k > .01 && l.vol !== false) { const d = V.dist(l.p, C.p); if (d < l.range + 14 && sphIn(C.planes, l.p, l.range)) fl.push([l.I * l.k * (l.kind === 'work' || l.kind === 'spot' || l.kind === 'beacon' ? 3 : 1) / (3 + d * d * .3), l.i]); } for (const l of DYN) if (l.fog !== false) fl.push([l.I / (3 + V.dist2(l.p, C.p) * .3), l.i]); fl.sort((a, b) => b[0] - a[0]); const n = Math.min(fl.length, q.volL, 8), a = new Int32Array(8); for (let i = 0; i < n; i++) a[i] = fl[i][1];
    gl.bindFramebuffer(gl.FRAMEBUFFER, RT.fogFB); gl.viewport(0, 0, RT.fw, RT.fh); gl.useProgram(PROG.fog.p); gl.uniform1i(PROG.fog.u.uSteps, q.vol); gl.uniform1i(PROG.fog.u.uVN, n); gl.uniform4iv(PROG.fog.u.uVI, a); fsTri();
    bindTex('uSrc', RT.fogTex); gl.bindFramebuffer(gl.FRAMEBUFFER, RT.fogFB2); gl.useProgram(PROG.fogBlur.p); gl.uniform2f(PROG.fogBlur.u.uTexel, 1 / RT.fw, 1 / RT.fh); fsTri(); bindTex('uSrc', RT.fogTex2);
    gl.bindFramebuffer(gl.FRAMEBUFFER, RT.sceneFB); gl.viewport(0, 0, w, h); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.SRC_ALPHA); gl.useProgram(PROG.fogUp.p); gl.uniform2f(PROG.fogUp.u.uTexel, 1 / RT.fw, 1 / RT.fh); fsTri(); gl.disable(gl.BLEND);
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, RT.sceneFB); gl.viewport(0, 0, w, h); partsDraw();
  // bloom
  gl.useProgram(PROG.down.p); let sw = w, sh = h; gl.disable(gl.BLEND);
  for (let i = 0; i < RT.bloom.length; i++) { const b = RT.bloom[i]; bindTex('uSrc', i ? RT.bloom[i - 1].t : RT.sceneTex); gl.bindFramebuffer(gl.FRAMEBUFFER, b.fb); gl.viewport(0, 0, b.w, b.h); gl.uniform2f(PROG.down.u.uTexel, 1 / sw, 1 / sh); gl.uniform1f(PROG.down.u.uKaris, i ? 0 : 1); fsTri(); sw = b.w; sh = b.h; }
  gl.useProgram(PROG.up.p); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = RT.bloom.length - 1; i > 0; i--) { const s = RT.bloom[i], d = RT.bloom[i - 1]; bindTex('uSrc', s.t); gl.bindFramebuffer(gl.FRAMEBUFFER, d.fb); gl.viewport(0, 0, d.w, d.h); gl.uniform2f(PROG.up.u.uTexel, 1 / s.w, 1 / s.h); gl.uniform1f(PROG.up.u.uW, 1); fsTri(); } gl.disable(gl.BLEND);
  // eyes adjust to the light around the player
  const e = volAt(C.p) * 1.6 + .02, want = clamp(1.25 / Math.pow(1 + e * 5, .55), .5, 1.25); expo = dt >= 1 ? want : damp(expo, want, want < expo ? 2.5 : .8, dt);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); const K = PROG.comp; gl.useProgram(K.p); bindTex('uSrc', null); bindTex('uScene', RT.sceneTex); bindTex('uBloom', RT.bloom[0].t);
  gl.uniform1f(K.u.uExpo, expo * POST.expK); gl.uniform1f(K.u.uBloomK, .075 / Math.max(1, RT.bloom.length) * 2.6); gl.uniform1f(K.u.uHurt, POST.hurt); gl.uniform1f(K.u.uLow, POST.low); gl.uniform1f(K.u.uFade, POST.fade); gl.uniform3fv(K.u.uFadeCol, POST.fadeCol); gl.uniform1f(K.u.uCA, q.ca); gl.uniform1f(K.u.uNoise, POST.noise); gl.uniform1f(K.u.uBlind, POST.blind); gl.uniform1f(K.u.uGamma, 1 / POST.gamma); gl.uniform3fv(K.u.uTintG, POST.tint); fsTri();
  bindTex('uScene', null); bindTex('uBloom', null); PERF.w = w; PERF.h = h;
}

// Rendering: textures mirrored from the simulation, the frame and food meshes, instanced ants and items,
// the post chain (glass, depth of field, bloom, tone map), quality tiers and the camera.
const R = {
  ready: false, prog: {}, tex: {}, fbo: {}, mesh: {}, antMesh: {}, w: 0, h: 0, scale: 1, q: 'high', samples: 0,
  march: 28, dofTaps: 20, bloom: true, detail: 1, lodPx: 26, outK: 1, frames: 0, msPerFrame: 16, slow: 0,
  vp: null, ivp: null, eye: [0, 0, 0], view: null, proj: null, near: 1, far: 4000, focus: 300, glassDrops: [],
};
const QUALITY = {
  low: { scale: 0.62, cap: 1.0, samples: 0, march: 14, dof: 0, bloom: false, detail: 0.55, lod: 60, ca: 0, grain: 0, maxAnts: 260 },
  medium: { scale: 0.85, cap: 1.5, samples: 2, march: 20, dof: 12, bloom: true, detail: 0.85, lod: 34, ca: 0.0015, grain: 0.012, maxAnts: 360 },
  high: { scale: 1, cap: 2, samples: 4, march: 28, dof: 20, bloom: true, detail: 1, lod: 24, ca: 0.002, grain: 0.015, maxAnts: 420, budget: 2.6e6 },
  max: { scale: 1, cap: 3, samples: 4, march: 40, dof: 32, bloom: true, detail: 1, lod: 14, ca: 0.002, grain: 0.015, maxAnts: 420 },
};
const CAM = { tx: FW / 2, ty: 92, d: 600, yaw: 0, pitch: -0.035, fov: 28 * Math.PI / 180, follow: 0, tdx: 0, tdy: 0, auto: true };
const DESK_Y = -26;

function renderInit(canvas) {
  if (!glInit(canvas)) return false;
  const gl = GL.gl;
  R.outK = GL.hdr ? 1 : 0.25;
  const P = (n, vs, fs, d) => (R.prog[n] = glProgram(n, vs, fs, d));
  P('bg', SH_BG_VS, SH_BG_FS);
  P('sub', SH_SUB_VS, SH_SUB_FS);
  P('ant', SH_MESH_VS, SH_MESH_FS, '#define INST\n#define ANT\n');
  P('item', SH_MESH_VS, SH_MESH_FS, '#define INST\n#define ITEM\n');
  P('stat', SH_MESH_VS, SH_MESH_FS, '');
  P('blob', SH_BLOB_VS, SH_BLOB_FS);
  P('glass', SH_FS_VS, SH_GLASS_FS);
  P('dof', SH_FS_VS, SH_DOF_FS);
  P('down', SH_FS_VS, SH_DOWN_FS);
  P('up', SH_FS_VS, SH_UP_FS);
  P('comp', SH_FS_VS, SH_COMP_FS);
  // simulation mirrors
  R.tex.grid = glTex(GW, GH, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.NEAREST);
  R.tex.dist = glTex(GW, GH, gl.RG8, gl.RG, gl.UNSIGNED_BYTE, gl.LINEAR);
  R.tex.wet = glTex(GW, GH, gl.R8, gl.RED, gl.UNSIGNED_BYTE, gl.LINEAR);
  R.tex.ground = glTex(GW, 1, gl.R32F, gl.RED, gl.FLOAT, gl.NEAREST);
  R.tex.pal = glTex(256, 4, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR, gl.CLAMP_TO_EDGE, makePalette());
  R.stage = { grid: new Uint8Array(GN * 4), dist: new Uint8Array(GN * 2), wet: new Uint8Array(GN) };
  // geometry: the substrate quad, the frame, blob quads
  R.mesh.subQuad = glMesh(quadGeo(0, 0, FW, FH, 0));
  R.mesh.blob = glMesh(quadGeo(-1, -1, 1, 1, 0), 8);
  buildFrame();
  const items = buildItems();
  for (const k of ['egg', 'larva', 'cocoon', 'seed', 'husk', 'leafbit', 'crumb', 'pellet', 'drop']) R.mesh[k] = glMesh(items[k], 16);
  R.food = {};
  for (const k in items.food) R.food[k] = glMesh(items.food[k]);
  R.plate = glTex(512, 64, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR);
  R.ready = true;
  return true;
}
function quadGeo(x0, y0, x1, y1, z) {
  const g = new Geo();
  const a = g.v(x0, y0, z, 0, 0), b = g.v(x1, y0, z, 0, 0), c = g.v(x1, y1, z, 0, 0), d = g.v(x0, y1, z, 0, 0);
  g.t(a, b, c); g.t(a, c, d); g.normals();
  return g.finish();
}
function boxGeo(g, x0, y0, z0, x1, y1, z1, mat) {
  const f = (p) => g.v(p[0], p[1], p[2], 0, mat || 0);
  const faces = [
    [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]],
    [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]],
    [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]],
  ];
  for (const q of faces) { const i0 = g.i.length; const v = q.map(f); g.t(v[0], v[1], v[2]); g.t(v[0], v[2], v[3]); g.normals(i0); }
}
function buildFrame() {
  // walnut frame: posts, rails, lid with a feeding port and a vent strip, two feet
  const g = new Geo(), z0 = -TH - 6, z1 = 6;
  boxGeo(g, -15, -14, z0, 0, FH + 13, z1);
  boxGeo(g, FW, -14, z0, FW + 15, FH + 13, z1);
  boxGeo(g, 0, -14, z0, FW, 0, z1);
  boxGeo(g, 0, FH, z0, FW, FH + 13, z1);
  boxGeo(g, 10, DESK_Y, -52, 58, -14, 40);
  boxGeo(g, FW - 58, DESK_Y, -52, FW - 10, -14, 40);
  R.mesh.frame = glMesh(g.finish());
  const c = new Geo(); // cork plug in the lid
  tubeAB(c, [70, FH + 13, -6], [70, FH + 16.5, -6], 5.5, 5.2, 20, 2, 0, 0, true);
  R.mesh.cork = glMesh(c.finish());
  const m = new Geo(); boxGeo(m, 140, FH + 13, -15, 250, FH + 13.4, 3); R.mesh.vent = glMesh(m.finish());
  const p = new Geo(); boxGeo(p, FW / 2 - 46, -11.5, z1, FW / 2 + 46, -2.5, z1 + 0.6); R.mesh.plate = glMesh(p.finish());
}
function makePlate(text) {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 64;
  const x = cv.getContext('2d');
  x.clearRect(0, 0, 512, 64);
  x.fillStyle = '#000'; x.font = 'italic 600 30px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(text, 256, 34);
  x.strokeStyle = 'rgba(0,0,0,0.9)'; x.lineWidth = 3; x.strokeRect(6, 6, 500, 52);
  const gl = GL.gl;
  gl.bindTexture(gl.TEXTURE_2D, R.plate);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, cv);
}
// palette rows: 0 sand, 1 loam, 2 desert, 3 wood. Index = tint byte. sRGB bytes.
function makePalette() {
  const out = new Uint8Array(256 * 4 * 4);
  const put = (row, i, c) => { const o = (row * 256 + i) * 4; out[o] = c[0]; out[o + 1] = c[1]; out[o + 2] = c[2]; out[o + 3] = 255; };
  const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const ramp = (stops, t) => { for (let i = 0; i + 1 < stops.length; i++) if (t <= stops[i + 1][0]) return mix3(stops[i][1], stops[i + 1][1], (t - stops[i][0]) / (stops[i + 1][0] - stops[i][0])); return stops[stops.length - 1][1]; };
  for (let i = 0; i < 256; i++) {
    const t = i / 255;
    put(0, i, ramp([[0, [168, 140, 104]], [0.25, [196, 168, 126]], [0.45, [214, 192, 152]], [0.62, [186, 154, 112]], [0.8, [226, 210, 178]], [1, [202, 176, 136]]], t));
    put(1, i, ramp([[0, [46, 32, 23]], [0.3, [64, 45, 31]], [0.6, [80, 57, 40]], [0.75, [84, 58, 40]], [0.79, [86, 57, 39]], [1, [94, 61, 42]]], t));
    put(2, i, ramp([[0, [150, 76, 44]], [0.25, [176, 96, 56]], [0.5, [198, 118, 72]], [0.66, [214, 150, 104]], [0.7, [222, 196, 170]], [1, [236, 214, 190]]], t));
    // wood: soft spring wood light, hard late wood darker; the ramp is periodic in the ring phase
    const ph = t, late = smooth(0.55, 0.72, ph) * (1 - smooth(0.92, 1.0, ph));
    put(3, i, mix3([214, 170, 118], [150, 98, 56], late));
  }
  return out;
}
function setSpeciesRender(sp) {
  R.antMesh = {};
  for (const ck in sp.castes) {
    const A = buildAnt(sp, ck);
    R.antMesh[ck] = { a: A, m0: glMesh(A.lod0, 20), m1: glMesh(A.lod1, 20), arr0: new Float32Array(64 * 20), arr1: new Float32Array(64 * 20), n0: 0, n1: 0 };
  }
  makePlate(sp.sci);
  R.subRow = sp.row; R.subK = { sand: 0, loam: 1, desert: 2, wood: 3 }[sp.substrate];
  R.palRGB = palRGB(sp.row);
}
function palRGB(row) {
  const p = makePalette(), out = [];
  for (let i = 0; i < 256; i++) { const o = (row * 256 + i) * 4; out.push([lin(p[o]), lin(p[o + 1]), lin(p[o + 2])]); }
  return out;
}

// ---- uploads ----
function uploadSim(full) {
  const gl = GL.gl, S = R.stage;
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  const rects = full ? [[0, 0, GW - 1, GH - 1]] : gpuDirty.take();
  if (full) gpuDirty.take();
  for (const r0 of rects) {
    const r = [Math.max(0, r0[0] - 2), Math.max(0, r0[1] - 2), Math.min(GW - 1, r0[2] + 2), Math.min(GH - 1, r0[3] + 2)];
    const [x0, y0, x1, y1] = r;
    for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) {
      const k = j * GW + i;
      S.grid[k * 4] = mat[k]; S.grid[k * 4 + 1] = tint[k]; S.grid[k * 4 + 2] = aux[k];
    }
    blurDist(x0, y0, x1, y1, S.dist);
    gl.pixelStorei(gl.UNPACK_ROW_LENGTH, GW); gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, x0); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, y0);
    gl.bindTexture(gl.TEXTURE_2D, R.tex.grid);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, x0, y0, x1 - x0 + 1, y1 - y0 + 1, gl.RGBA, gl.UNSIGNED_BYTE, S.grid);
    gl.bindTexture(gl.TEXTURE_2D, R.tex.dist);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, x0, y0, x1 - x0 + 1, y1 - y0 + 1, gl.RG, gl.UNSIGNED_BYTE, S.dist);
  }
  gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0); gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0);
  if (full || (wetDirty && R.frames % 15 === 0)) {
    wetDirty = false;
    for (let k = 0; k < GN; k++) S.wet[k] = wet[k] * 255;
    gl.bindTexture(gl.TEXTURE_2D, R.tex.wet);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, GW, GH, gl.RED, gl.UNSIGNED_BYTE, S.wet);
  }
  if (full || R.groundVer !== groundVer) {
    R.groundVer = groundVer;
    gl.bindTexture(gl.TEXTURE_2D, R.tex.ground);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, GW, 1, gl.RED, gl.FLOAT, groundEff);
  }
}

// the GPU gets a 5x5 binomial blur of the distance fields so dug tunnels have rounded, not stepped, walls
let _bt = null;
function blurDist(x0, y0, x1, y1, out) {
  const w = x1 - x0 + 1, h = y1 - y0 + 1;
  if (!_bt || _bt.length < (w + 4) * h * 2) _bt = new Float32Array((w + 4) * h * 2 * 2);
  const W5 = [1, 4, 6, 4, 1];
  // horizontal pass into _bt (rows y0..y1, columns x0-2..x1+2 are read from the source)
  for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) {
    let a = 0, b = 0;
    for (let d = -2; d <= 2; d++) { const ii = clamp(i + d, 0, GW - 1), k = j * GW + ii, wt = W5[d + 2]; a += distA[k] * wt; b += distS[k] * wt; }
    const o = ((j - y0) * w + (i - x0)) * 2; _bt[o] = a / 16; _bt[o + 1] = b / 16;
  }
  // vertical pass: rows outside the rect come straight from the source with a horizontal blur
  const rowH = (j, i) => { let a = 0, b = 0; for (let d = -2; d <= 2; d++) { const ii = clamp(i + d, 0, GW - 1), k = j * GW + ii, wt = W5[d + 2]; a += distA[k] * wt; b += distS[k] * wt; } return [a / 16, b / 16]; };
  for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) {
    let a = 0, b = 0;
    for (let d = -2; d <= 2; d++) {
      const jj = clamp(j + d, 0, GH - 1), wt = W5[d + 2];
      if (jj >= y0 && jj <= y1) { const o = ((jj - y0) * w + (i - x0)) * 2; a += _bt[o] * wt; b += _bt[o + 1] * wt; }
      else { const v = rowH(jj, i); a += v[0] * wt; b += v[1] * wt; }
    }
    const k = j * GW + i; out[k * 2] = Math.round(a / 16); out[k * 2 + 1] = Math.round(b / 16);
  }
}

// ---- render targets ----
function setQuality(q) {
  R.q = q; const Q = QUALITY[q];
  R.march = Q.march; R.dofTaps = Q.dof; R.bloom = Q.bloom && GL.hdr; R.detail = Q.detail; R.lodPx = Q.lod;
  MAXANTS = Q.maxAnts;
  R.samples = Math.min(Q.samples, GL.maxSamples || 0);
  R.w = 0; // force resize
}
function resizeTargets() {
  const gl = GL.gl, cv = GL.canvas, Q = QUALITY[R.q];
  const dpr = Math.min(window.devicePixelRatio || 1, Q.cap);
  let s = dpr * Q.scale;
  const cw = Math.max(1, cv.clientWidth), ch = Math.max(1, cv.clientHeight);
  if (Q.budget && cw * ch * s * s > Q.budget) s = Math.sqrt(Q.budget / (cw * ch));
  if (R.dynScale) s *= R.dynScale;
  const w = Math.max(2, Math.round(cw * s)), h = Math.max(2, Math.round(ch * s));
  if (w === R.w && h === R.h && R.fbo.scene) return;
  R.w = w; R.h = h; cv.width = w; cv.height = h;
  // free old
  for (const k in R.fbo) { const f = R.fbo[k]; if (Array.isArray(f)) f.forEach((x) => gl.deleteFramebuffer(x)); else if (f) gl.deleteFramebuffer(f); }
  for (const k of ['scene', 'depth', 'glass', 'dof']) if (R.tex[k]) gl.deleteTexture(R.tex[k]);
  if (R.rb) { gl.deleteRenderbuffer(R.rb.c); gl.deleteRenderbuffer(R.rb.d); R.rb = null; }
  (R.tex.bloom || []).forEach((t) => gl.deleteTexture(t));
  R.fbo = {};
  const cf = GL.hdr ? gl.RGBA16F : gl.RGBA8, ct = GL.hdr ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE;
  R.tex.scene = glTex(w, h, cf, gl.RGBA, ct, gl.LINEAR);
  R.tex.depth = glTex(w, h, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, gl.NEAREST);
  R.tex.glass = glTex(w, h, cf, gl.RGBA, ct, gl.LINEAR);
  R.tex.dof = glTex(w, h, cf, gl.RGBA, ct, gl.LINEAR);
  R.fbo.scene = glFbo(R.tex.scene, R.tex.depth);
  R.fbo.glass = glFbo(R.tex.glass);
  R.fbo.dof = glFbo(R.tex.dof);
  if (R.samples > 0) {
    const fb = gl.createFramebuffer(), c = gl.createRenderbuffer(), d = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, R.samples, cf, w, h);
    gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, R.samples, gl.DEPTH_COMPONENT24, w, h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE) { R.fbo.msaa = fb; R.rb = { c, d }; }
    else { gl.deleteFramebuffer(fb); gl.deleteRenderbuffer(c); gl.deleteRenderbuffer(d); R.samples = 0; }
  }
  R.tex.bloom = []; R.fbo.bloom = [];
  if (R.bloom) {
    let bw = w, bh = h;
    for (let i = 0; i < 5; i++) {
      bw = Math.max(2, bw >> 1); bh = Math.max(2, bh >> 1);
      const t = glTex(bw, bh, cf, gl.RGBA, ct, gl.LINEAR);
      R.tex.bloom.push(t); R.fbo.bloom.push(glFbo(t));
    }
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
}

// ---- camera ----
function camLimits() {
  const asp = (GL.canvas.clientWidth || 1) / (GL.canvas.clientHeight || 1);
  const tanH = Math.tan(CAM.fov / 2);
  // distance that fits the whole farm and frame
  const fit = Math.max((FH + 70) / 2 / tanH, (FW + 70) / 2 / (tanH * asp));
  return { min: 16, max: fit * 1.25, fit };
}
function updateCamera(dt) {
  if (CAM.follow) {
    const a = antById.get(CAM.follow);
    if (a && !a.dead) { CAM.tx += (a.x - CAM.tx) * Math.min(1, dt * 3); CAM.ty += (a.y - CAM.ty) * Math.min(1, dt * 3); }
    else CAM.follow = 0;
  }
  const lim = camLimits();
  CAM.d = clamp(CAM.d, lim.min, lim.max);
  const asp = (GL.canvas.clientWidth || 1) / (GL.canvas.clientHeight || 1);
  const halfW = CAM.d * Math.tan(CAM.fov / 2) * asp, halfH = CAM.d * Math.tan(CAM.fov / 2);
  // keep the view over the farm: centred when the whole width fits, otherwise inside the frame
  if (halfW >= FW / 2 + 24) CAM.tx = FW / 2; else CAM.tx = clamp(CAM.tx, halfW - 24, FW + 24 - halfW);
  if (halfH >= FH / 2 + 30) CAM.ty = FH / 2 - 8; else CAM.ty = clamp(CAM.ty, halfH - 30, FH + 20 - halfH);
  const tz = -2;
  const cy = Math.cos(CAM.pitch), sy = Math.sin(CAM.pitch);
  const ex = CAM.tx + Math.sin(CAM.yaw) * cy * CAM.d, ey = CAM.ty - sy * CAM.d, ez = tz + Math.cos(CAM.yaw) * cy * CAM.d;
  R.eye = [ex, ey, ez];
  R.near = Math.max(0.5, CAM.d * 0.05); R.far = CAM.d + 4000;
  R.view = mLookAt(R.eye, [CAM.tx, CAM.ty, tz], Math.abs(CAM.pitch) > 1.2 ? [0, 0, -1] : [0, 1, 0]);
  R.proj = mPersp(CAM.fov, asp, R.near, R.far);
  R.vp = mMul(R.proj, R.view); R.ivp = mInv(R.vp);
  R.pxPerMm = (GL.canvas.clientHeight || 1) / (2 * CAM.d * Math.tan(CAM.fov / 2));
  // autofocus on what is at the middle of the screen
  const hit = rayToGlass(0.5, 0.5);
  let fz = 0;
  if (hit && hit[0] > 0 && hit[0] < FW && hit[1] > 0 && hit[1] < FH) fz = -Math.min(3.5, depthAt(hit[0], hit[1]) * 0.45);
  const fp = hit ? [hit[0], hit[1], fz] : [CAM.tx, CAM.ty, 0];
  const F = Math.hypot(fp[0] - ex, fp[1] - ey, fp[2] - ez);
  R.focus += (F - R.focus) * Math.min(1, dt * 4);
}
// screen (0..1, y down) to the front glass plane
function rayToGlass(sx, sy) {
  if (!R.ivp) return null;
  const a = mXform(R.ivp, sx * 2 - 1, 1 - sy * 2, -1), b = mXform(R.ivp, sx * 2 - 1, 1 - sy * 2, 1);
  const dz = b[2] - a[2];
  if (Math.abs(dz) < 1e-6) return null;
  const t = (0 - a[2]) / dz;
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}
function worldToScreen(x, y, z) {
  const p = mXform(R.vp, x, y, z);
  return [(p[0] * 0.5 + 0.5) * GL.canvas.clientWidth, (0.5 - p[1] * 0.5) * GL.canvas.clientHeight, p[3]];
}

// ---- lighting presets from the light mode and the clock ----
function lightUniforms(p) {
  const gl = GL.gl, U = p.U;
  const h = C.min / 60;
  const day = smooth(6, 8, h) * (1 - smooth(17.5, 19.5, h));
  R.day = day;
  let lamp, top, bot, front, win;
  if (C.light === 'red') {
    lamp = [2.6, 0.1, 0.05]; top = [0.02 + 0.03 * day, 0.008 + 0.03 * day, 0.008 + 0.035 * day]; bot = [0.014, 0.004, 0.003]; front = [0.1, 0.008, 0.005];
  } else {
    lamp = [3.0, 2.38, 1.7]; top = [0.06 + 0.08 * day, 0.058 + 0.09 * day, 0.06 + 0.11 * day]; bot = [0.06, 0.042, 0.028]; front = [0.16 + 0.12 * day, 0.14 + 0.12 * day, 0.12 + 0.13 * day];
  }
  win = [lerp(0.02, 0.95, day), lerp(0.03, 1.02, day), lerp(0.07, 1.12, day)];
  gl.uniform3f(U.uLampPos, -70, 360, 260);
  gl.uniform3fv(U.uLampCol, lamp); gl.uniform3fv(U.uAmbTop, top); gl.uniform3fv(U.uAmbBot, bot); gl.uniform3fv(U.uAmbFront, front);
  gl.uniform3f(U.uWinDir, 0.72, 0.38, 0.58); gl.uniform3fv(U.uWinCol, win);
}
function commonUniforms(p) {
  const gl = GL.gl, U = p.U;
  gl.useProgram(p.p);
  if (U.uVP) gl.uniformMatrix4fv(U.uVP, false, R.vp);
  if (U.uCam) gl.uniform3fv(U.uCam, R.eye);
  if (U.uTime) gl.uniform1f(U.uTime, R.time);
  if (U.uOutK) gl.uniform1f(U.uOutK, R.outK);
  if (U.uLampPos) lightUniforms(p);
  if (U.uDist) { glBindTex(0, R.tex.dist); gl.uniform1i(U.uDist, 0); }
  if (U.uGround) { glBindTex(1, R.tex.ground); gl.uniform1i(U.uGround, 1); }
  if (U.uPxK) gl.uniform1f(U.uPxK, 2 * Math.tan(CAM.fov / 2) / Math.max(1, R.h));
}

// ---- instances ----
const ACT = { walk: 0, idle: 1, dig: 2, feed: 3, troph: 3, drink: 3, groom: 4, antennate: 5, cut: 6, bite: 6, hang: 7, ride: 1, still: 1 };
const _Q = { x: 0, y: 0, z: 0, fx: 1, fy: 0, fz: 0, ux: 0, uy: 0, uz: 1 };
function pushInst(arrObj, key, vals) {
  let arr = arrObj[key], n = arrObj[key + 'n'] || 0;
  if ((n + 1) * vals.length > arr.length) { const b = new Float32Array(arr.length * 2); b.set(arr); arr = arrObj[key] = b; }
  arr.set(vals, n * vals.length); arrObj[key + 'n'] = n + 1;
}
function visible(x, y, z, r) {
  const p = mXform(R.vp, x, y, z);
  if (p[3] <= 0) return false;
  const m = 1 + r * R.pxPerMm * 2 / Math.max(1, GL.canvas.clientHeight);
  return Math.abs(p[0]) < m + 0.05 && Math.abs(p[1]) < m + 0.05;
}
function antPx(len, x, y, z) {
  const d = Math.hypot(R.eye[0] - x, R.eye[1] - y, R.eye[2] - z);
  return len * (GL.canvas.clientHeight || 1) / (2 * d * Math.tan(CAM.fov / 2));
}
function buildInstances() {
  const I = R.inst || (R.inst = { blob: new Float32Array(512 * 8) });
  for (const ck in R.antMesh) { R.antMesh[ck].n0 = 0; R.antMesh[ck].n1 = 0; }
  I.blobn = 0;
  const IT = R.itemInst || (R.itemInst = {});
  for (const k of ['egg', 'larva', 'cocoon', 'seed', 'husk', 'leafbit', 'crumb', 'pellet', 'drop']) { if (!IT[k]) IT[k] = new Float32Array(64 * 16); IT[k + 'n'] = 0; }
  const sp = W.sp;
  const addAnt = (ck, P, scale, phase, move, callow, swell, mand, curl, seed, act, crop, flags, len) => {
    const A = R.antMesh[ck] || R.antMesh.worker;
    if (!visible(P.x, P.y, P.z, len)) return;
    const lod = antPx(len, P.x, P.y, P.z) > R.lodPx ? 0 : 1;
    const key = lod ? 'arr1' : 'arr0', nk = lod ? 'n1' : 'n0';
    let arr = A[key];
    if ((A[nk] + 1) * 20 > arr.length) { const b = new Float32Array(arr.length * 2); b.set(arr); arr = A[key] = b; }
    arr.set([P.x, P.y, P.z, scale, P.fx, P.fy, P.fz, phase, P.ux, P.uy, P.uz, move, callow, swell, mand, curl, seed, act, crop, flags], A[nk] * 20);
    A[nk]++;
  };
  const item = (k, x, y, z, s, fx, fy, fz, ux, uy, uz, r, g, b, rough, kind, param) => {
    if (!visible(x, y, z, s)) return;
    pushInst(IT, k, [x, y, z, s, fx, fy, fz, kind, ux, uy, uz, param || 0, r, g, b, rough]);
  };
  // model viewer for tuning (test API): one ant posed in the air above the sand
  if (R.debugModel) {
    const M = R.debugModel, A = R.antMesh[M.caste] || R.antMesh.worker;
    const P = { x: FW / 2, y: FH - 22, z: -6, fx: 1, fy: 0, fz: 0, ux: 0, uy: 1, uz: 0 };
    if (M.side) { P.ux = 0; P.uy = 0; P.uz = 1; }
    addAnt(M.caste, P, 1, M.phase || 0, M.move || 0, M.callow || 0, M.swell || 0, M.mand || 0, M.curl || 0, 1.3, M.act || 0, M.crop || 0, 0, A.a.len);
    for (const ck in R.antMesh) { const B = R.antMesh[ck]; glInstances(B.m0, B.arr0, B.n0); glInstances(B.m1, B.arr1, B.n1); }
    for (const k of ['egg', 'larva', 'cocoon', 'seed', 'husk', 'leafbit', 'crumb', 'pellet', 'drop']) glInstances(R.mesh[k], IT[k], 0);
    glInstances(R.mesh.blob, I.blob, 0);
    return;
  }
  // ants
  for (const a of ANTS) {
    if (a.dead) continue;
    let P;
    if (a.hitch) { // riding on a leaf piece held by another ant
      const c = antById.get(a.hitch);
      if (!c) continue;
      const cp = surfacePose(c.x, c.y, c.h, c.lane, c.len, _Q);
      const r = c.carry ? c.carry.r || 1.4 : 1.4;
      P = { x: cp.x + cp.ux * (c.len * 0.2 + r * 1.1) + cp.fx * c.len * 0.3, y: cp.y + cp.uy * (c.len * 0.2 + r * 1.1) + cp.fy * c.len * 0.3, z: cp.z + cp.uz * (c.len * 0.2 + r * 1.1), fx: cp.fx, fy: cp.fy, fz: cp.fz, ux: cp.ux, uy: cp.uy, uz: cp.uz };
    } else P = Object.assign({}, surfacePose(a.x, a.y, a.h, a.lane, a.len, _Q));
    const move = a.act === 'walk' ? clamp(a.v * 1.2, 0, 1) : 0;
    const act = ACT[a.act] !== undefined ? ACT[a.act] : 1;
    const flags = CAM.follow === a.id ? 1 : 0;
    addAnt(a.caste, P, a.scale, a.phase, move, a.callow, a.task === 'replete' ? 0.12 + a.swell * 0.88 : a.crop * 0.12, a.mand, 0, a.seed, act, 0, flags, a.len);
    // shadow blob under it on the tunnel wall
    if (I.blobn < 1500 && visible(P.x, P.y, P.z, a.len)) {
      const nx = P.ux, ny = P.uy, nz = P.uz;
      const clr = a.len * 0.11;
      pushInst(I, 'blob', [P.x - nx * clr, P.y - ny * clr, P.z - nz * clr, a.len * 0.36, nx, ny, nz, 0.42]);
    }
    // what it carries, held in the jaws
    const c = a.carry;
    if (c) {
      const s = a.scale, L = a.len;
      const hx = P.x + P.fx * L * 0.52 - P.ux * L * 0.02, hy = P.y + P.fy * L * 0.52 - P.uy * L * 0.02, hz = P.z + P.fz * L * 0.52 - P.uz * L * 0.02;
      if (c.k === 'pellet') {
        const col = c.m === M_FRASS ? [0.6, 0.45, 0.3] : c.m === M_REFUSE ? [0.1, 0.08, 0.06] : (R.palRGB[c.tint] || [0.5, 0.4, 0.3]);
        item('pellet', hx, hy, hz, Math.sqrt(c.n) * 0.42, P.fx, P.fy, P.fz, P.ux, P.uy, P.uz, col[0], col[1], col[2], 0.9, 12);
      } else if (c.k === 'crumb') item('crumb', hx, hy, hz, 0.9, P.fx, P.fy, P.fz, P.ux, P.uy, P.uz, c.col[0], c.col[1], c.col[2], 0.7, 8);
      else if (c.k === 'leafbit') {
        // held high: the plane of the piece stands up over the head
        const r = (c.r || 1.3) * 2;
        const lx = P.x + P.fx * L * 0.42 + P.ux * r * 0.42, ly = P.y + P.fy * L * 0.42 + P.uy * r * 0.42, lz = P.z + P.fz * L * 0.42 + P.uz * r * 0.42;
        // leaf mesh lies in its local xy plane: forward = ant forward, up = ant up
        item('leafbit', lx, ly, lz, r, P.fx, P.fy, P.fz, P.ux, P.uy, P.uz, c.col[0], c.col[1], c.col[2], 0.55, 7);
      } else if (c.item) {
        const it = c.item;
        drawItemAt(it, hx, hy, hz, P, item, addAnt, true);
      }
    }
  }
  // items lying around
  for (const it of ITEMS) {
    if (it.gone || it.held || it.kind === IK.FOOD) continue;
    const up = it.loc === 'surface' || it.loc === 'midden' ? [0, 1, 0] : surfaceUp(it.x, it.y);
    const fx = Math.cos(it.rot), fz = Math.sin(it.rot) * 0.3;
    const P = { x: it.x, y: it.y, z: it.z, fx, fy: 0, fz, ux: up[0], uy: up[1], uz: up[2] };
    drawItemAt(it, it.x, it.y, it.z, P, item, addAnt, false);
  }
  for (const ck in R.antMesh) { const A = R.antMesh[ck]; glInstances(A.m0, A.arr0, A.n0); glInstances(A.m1, A.arr1, A.n1); }
  for (const k of ['egg', 'larva', 'cocoon', 'seed', 'husk', 'leafbit', 'crumb', 'pellet', 'drop']) glInstances(R.mesh[k], IT[k], IT[k + 'n']);
  glInstances(R.mesh.blob, I.blob, I.blobn);
}
function surfaceUp(x, y) {
  const P = surfacePose(x, y, 0, -6, 1, _Q);
  return [P.ux, P.uy, P.uz];
}
function drawItemAt(it, x, y, z, P, item, addAnt, held) {
  const k = it.kind, s = it.size;
  // orthonormal-ish frame from P
  let fx = P.fx, fy = P.fy, fz = P.fz;
  const ux = P.ux, uy = P.uy, uz = P.uz;
  if (k === IK.EGG) item('egg', x, y, z, s, fx, fy, fz, ux, uy, uz, 0.86, 0.84, 0.74, 0.25, 1);
  else if (k === IK.LARVA) item('larva', x, y, z, s * 1.05, fx, fy, fz, ux, uy, uz, 0.86, 0.8, 0.64, 0.35, 2, it.prog);
  else if (k === IK.PUPA) {
    const ck = W.sp.castes[it.caste] ? it.caste : 'worker';
    const A = R.antMesh[ck]; if (!A) return;
    const len = A.a.len * 0.88;
    const Q = { x, y: y + (held ? 0 : len * 0.06), z, fx, fy, fz, ux, uy, uz };
    addAnt(ck, Q, 0.88, 0, 0, 0, 0, 0, 1, it.id * 0.37, 8, clamp(it.prog * 1.2 - 0.2, 0, 1), 0, len);
  } else if (k === IK.COCOON) item('cocoon', x, y, z, s, fx, fy, fz, ux, uy, uz, 0.72, 0.6, 0.42, 0.85, 4);
  else if (k === IK.SHELL) item('cocoon', x, y, z, s, fx, fy, fz, ux, uy, uz, 0.6, 0.5, 0.36, 0.9, 4.3);
  else if (k === IK.SEED) { const c = it.col; item('seed', x, y, z, s, fx, fy, fz, ux, uy, uz, lerp(0.55, 0.7, c), lerp(0.4, 0.55, c), lerp(0.2, 0.3, c), 0.35, 5); }
  else if (k === IK.HUSK) item('husk', x, y, z, s, fx, fy, fz, ux, uy, uz, 0.72, 0.62, 0.42, 0.8, 6);
  else if (k === IK.LEAFBIT) { const c = it.col || [0.15, 0.35, 0.07]; item('leafbit', x, y, z, s, fx, fy, fz, 0, 0, 1, c[0], c[1], c[2], 0.6, 7); }
  else if (k === IK.CRUMB) { const c = it.col || [0.3, 0.2, 0.1]; item('crumb', x, y, z, s, fx, fy, fz, ux, uy, uz, c[0], c[1], c[2], 0.7, 8); }
  else if (k === IK.SCRAP) item('crumb', x, y, z, s, fx, fy, fz, ux, uy, uz, 0.18, 0.12, 0.07, 0.8, 11);
  else if (k === IK.DROP) item('drop', x, y + s * 0.1, z, s * 1.6, 1, 0, 0, 0, 1, 0, 0.02, 0.03, 0.035, 0.04, 21);
  else if (k === IK.DEAD) {
    const ck = W.sp.castes[it.caste] ? it.caste : 'worker';
    const A = R.antMesh[ck]; if (!A) return;
    // lying on its side with the legs curled
    const sx = fy * uz - fz * uy, sy = fz * ux - fx * uz, sz = fx * uy - fy * ux;
    const Q = held ? { x, y, z, fx, fy, fz, ux, uy, uz } : { x, y: y + A.a.len * 0.05, z, fx, fy, fz, ux: sx, uy: sy, uz: sz };
    addAnt(ck, Q, (it.size || A.a.len) / A.a.len, 0, 0, 0, 0, 0.2, 1, it.col || 0, 9, 0, 0, A.a.len);
  }
}

// ---- the frame ----
let _lastT = 0;
function renderFrame(now) {
  const gl = GL.gl;
  if (!R.ready || GL.lost) return;
  const dt = Math.min(0.1, (now - (_lastT || now)) / 1000); _lastT = now;
  R.time = now / 1000; R.frames++;
  resizeTargets();
  updateCamera(dt);
  uploadSim(false);
  buildInstances();
  const Q = QUALITY[R.q];
  // ---- scene ----
  gl.bindFramebuffer(gl.FRAMEBUFFER, R.fbo.msaa || R.fbo.scene);
  gl.viewport(0, 0, R.w, R.h);
  gl.depthMask(true);
  gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
  gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
  // background (desk and room)
  let p = R.prog.bg; commonUniforms(p);
  gl.uniformMatrix4fv(p.U.uInvVP, false, R.ivp); gl.uniform1f(p.U.uDeskY, DESK_Y); gl.uniform1f(p.U.uDay, R.day || 0);
  glFullscreen();
  // substrate
  p = R.prog.sub; commonUniforms(p);
  glBindTex(2, R.tex.grid); gl.uniform1i(p.U.uGrid, 2);
  glBindTex(3, R.tex.wet); gl.uniform1i(p.U.uWet, 3);
  glBindTex(4, R.tex.pal); gl.uniform1i(p.U.uPal, 4);
  gl.uniform1f(p.U.uRow, R.subRow); gl.uniform1f(p.U.uSub, R.subK); gl.uniform1f(p.U.uDetail, R.detail); gl.uniform1f(p.U.uMarch, R.march);
  glDraw(R.mesh.subQuad);
  // frame and lid
  p = R.prog.stat; commonUniforms(p);
  glBindTex(5, R.plate); gl.uniform1i(p.U.uPlate, 5);
  gl.uniform1f(p.U.uNCuts, 0); gl.uniform1f(p.U.uGlassPass, 0); gl.uniform1f(p.U.uFoodK, 1);
  const I4 = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  gl.uniformMatrix4fv(p.U.uModel, false, I4);
  gl.uniform1f(p.U.uKind, 0); glDraw(R.mesh.frame);
  gl.uniform1f(p.U.uKind, 2); glDraw(R.mesh.cork);
  gl.uniform1f(p.U.uKind, 3); glDraw(R.mesh.vent);
  gl.uniform1f(p.U.uKind, 1); glDraw(R.mesh.plate);
  // food on the surface
  gl.uniform1f(p.U.uKind, 4);
  for (const it of ITEMS) if (!it.gone && it.kind === IK.FOOD) drawFood(p, it);
  // contact shadows
  gl.enable(gl.BLEND); gl.blendFunc(gl.ZERO, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
  p = R.prog.blob; commonUniforms(p); glDraw(R.mesh.blob);
  gl.disable(gl.BLEND); gl.depthMask(true);
  // ants
  p = R.prog.ant; commonUniforms(p);
  const sp = W.sp;
  gl.uniform3fv(p.U.uBody, sp.body); gl.uniform3fv(p.U.uGaster, sp.gaster); gl.uniform3fv(p.U.uLeg, sp.leg); gl.uniform3fv(p.U.uCallow, sp.callow);
  gl.uniform1f(p.U.uRough, sp.rough); gl.uniform1f(p.U.uHair, sp.hair); gl.uniform1f(p.U.uSp, sp.row);
  for (const ck in R.antMesh) {
    const A = R.antMesh[ck];
    gl.uniform3fv(p.U.uPiv, A.a.piv);
    gl.uniform4f(p.U.uGas, A.a.back, A.a.back + A.a.len * 0.3 * (sp.castes[ck].gas || 1), A.a.len * 0.095 * (sp.castes[ck].gas || 1), 0);
    if (A.n0) glDraw(A.m0); if (A.n1) glDraw(A.m1);
  }
  // items
  p = R.prog.item; commonUniforms(p);
  for (const k of ['egg', 'larva', 'cocoon', 'seed', 'husk', 'leafbit', 'crumb', 'pellet', 'drop']) glDraw(R.mesh[k]);
  // glassy food parts (the feeder tube) last, blended
  const tube = ITEMS.find((it) => !it.gone && it.kind === IK.FOOD && it.food === 'sugarwater');
  if (tube) { p = R.prog.stat; commonUniforms(p); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.uniform1f(p.U.uKind, 4); gl.uniform1f(p.U.uGlassPass, 1); drawFood(p, tube); gl.uniform1f(p.U.uGlassPass, 0); gl.disable(gl.BLEND); gl.depthMask(true); }
  // resolve
  if (R.fbo.msaa) {
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, R.fbo.msaa); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, R.fbo.scene);
    gl.blitFramebuffer(0, 0, R.w, R.h, 0, 0, R.w, R.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.blitFramebuffer(0, 0, R.w, R.h, 0, 0, R.w, R.h, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
  }
  gl.disable(gl.DEPTH_TEST);
  // ---- glass ----
  gl.bindFramebuffer(gl.FRAMEBUFFER, R.fbo.glass); gl.viewport(0, 0, R.w, R.h);
  p = R.prog.glass; commonUniforms(p);
  glBindTex(2, R.tex.scene); gl.uniform1i(p.U.uScene, 2);
  glBindTex(3, R.tex.depth); gl.uniform1i(p.U.uDepth, 3);
  gl.uniformMatrix4fv(p.U.uInvVP, false, R.ivp);
  const drops = glassDropsArray();
  gl.uniform4fv(p.U.uDrops, drops.arr); gl.uniform1f(p.U.uNDrops, drops.n);
  gl.uniform1f(p.U.uSmudge, 0.8); gl.uniform2f(p.U.uRes, R.w, R.h);
  glFullscreen();
  // ---- depth of field ----
  let src = R.tex.glass;
  if (R.dofTaps > 0) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, R.fbo.dof);
    p = R.prog.dof; gl.useProgram(p.p);
    glBindTex(2, R.tex.glass); gl.uniform1i(p.U.uScene, 2);
    glBindTex(3, R.tex.depth); gl.uniform1i(p.U.uDepth, 3);
    gl.uniform2f(p.U.uRes, R.w, R.h); gl.uniform1f(p.U.uFocus, R.focus);
    // aperture grows with magnification: macro shots have a thin focal plane
    const pxmm = R.h / (2 * CAM.d * Math.tan(CAM.fov / 2));
    gl.uniform1f(p.U.uAper, (R.debugModel ? 0 : 0.6) * pxmm * clamp(100 / CAM.d, 0.25, 1.2));
    gl.uniform1f(p.U.uMaxCoc, Math.min(18, R.h * 0.018)); gl.uniform1f(p.U.uNear, R.near); gl.uniform1f(p.U.uFar, R.far); gl.uniform1f(p.U.uTaps, R.dofTaps);
    gl.uniform1f(p.U.uOutK, R.outK);
    glFullscreen();
    src = R.tex.dof;
  }
  // ---- bloom ----
  if (R.bloom && R.tex.bloom.length) {
    p = R.prog.down; gl.useProgram(p.p);
    let prev = src;
    for (let i = 0; i < R.tex.bloom.length; i++) {
      const t = R.tex.bloom[i];
      gl.bindFramebuffer(gl.FRAMEBUFFER, R.fbo.bloom[i]); gl.viewport(0, 0, t.w, t.h);
      glBindTex(2, prev); gl.uniform1i(p.U.uTex, 2); gl.uniform2f(p.U.uTexel, 1 / prev.w, 1 / prev.h); gl.uniform1f(p.U.uThresh, i === 0 ? 1.1 * R.outK : 0);
      glFullscreen(); prev = t;
    }
    p = R.prog.up; gl.useProgram(p.p);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    for (let i = R.tex.bloom.length - 1; i > 0; i--) {
      const t = R.tex.bloom[i - 1];
      gl.bindFramebuffer(gl.FRAMEBUFFER, R.fbo.bloom[i - 1]); gl.viewport(0, 0, t.w, t.h);
      glBindTex(2, R.tex.bloom[i]); gl.uniform1i(p.U.uTex, 2); gl.uniform2f(p.U.uTexel, 1 / R.tex.bloom[i].w, 1 / R.tex.bloom[i].h);
      glFullscreen();
    }
    gl.disable(gl.BLEND);
  }
  // ---- composite to the screen ----
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, R.w, R.h);
  p = R.prog.comp; gl.useProgram(p.p);
  glBindTex(2, src); gl.uniform1i(p.U.uScene, 2);
  if (R.tex.bloom.length) { glBindTex(3, R.tex.bloom[0]); gl.uniform1i(p.U.uBloom, 3); }
  gl.uniform1f(p.U.uHasBloom, R.bloom && R.tex.bloom.length ? 1 : 0);
  gl.uniform1f(p.U.uExpo, C.light === 'red' ? 1.55 : 1.0); gl.uniform1f(p.U.uBloomK, 0.06); gl.uniform1f(p.U.uVig, 0.35);
  gl.uniform1f(p.U.uGrain, Q.grain); gl.uniform1f(p.U.uTime, R.time); gl.uniform1f(p.U.uCA, Q.ca * clamp(200 / CAM.d, 0, 2)); gl.uniform2f(p.U.uRes, R.w, R.h);
  gl.uniform1f(p.U.uOutK, R.outK);
  glFullscreen();
}
function drawFood(p, it) {
  const gl = GL.gl, m = R.food[it.food];
  if (!m) return;
  const k = it.max ? it.amt / it.max : 1;
  let sc = 1, A = [0.5, 0.5, 0.5, 0.5], B = [0.04, 0, 0, it.mold || 0], rot = it.col * TAU;
  if (it.food === 'honey') { A = [0.85, 0.85, 0.82, 0.3]; B = [0.04, 0, 1, 0]; rot = 0; }
  else if (it.food === 'sugarwater') { A = [0.85, 0.85, 0.82, 0.3]; B = [0.04, 0, 2, 0]; rot = 0; }
  else if (it.food === 'cricket') { A = [0.2, 0.12, 0.06, 0.45]; B = [0.05, 0, 0, it.mold || 0]; sc = lerp(0.55, 1, k); }
  else if (it.food === 'apple') { A = [0.85, 0.75, 0.52, 0.5]; B = [0.03, 0.2, 0, it.mold || 0]; sc = lerp(0.35, 1, k); }
  else if (it.food === 'leaf') { A = [0.035, 0.1, 0.02, 0.38]; B = [0.035, 0.22, 0, 0]; rot = 0; }
  else if (it.food === 'petals') { A = [0.5, 0.05, 0.12, 0.42]; B = [0.03, 0.3, 0, 0]; rot = 0; }
  const c = Math.cos(rot), s = Math.sin(rot);
  let y = groundRawAt(it.x) - 0.15 + (it.food === 'sugarwater' ? 2.5 : 0);
  // leaves and petals lean toward the glass so they read from the front
  const lean = it.food === 'leaf' || it.food === 'petals' ? 0.62 : 0;
  // keep it inside the slab between the panes
  const half = it.food === 'sugarwater' ? 2.8 : it.food === 'leaf' ? 5.4 : it.food === 'petals' ? 4.6 : it.food === 'honey' ? 4.4 : 5.5;
  const z = clamp(it.z, -TH + half * sc + 0.2, -half * sc - 0.2);
  it.z = z;
  let M = new Float32Array([c * sc, 0, -s * sc, 0, 0, sc, 0, 0, s * sc, 0, c * sc, 0, it.x, y, z, 1]);
  if (lean) {
    const cl = Math.cos(lean), sl = Math.sin(lean);
    // rotate about x: local z (depth) tips up toward +y; raise it so the back edge rests on the sand
    M = new Float32Array([sc, 0, 0, 0, 0, cl * sc, sl * sc, 0, 0, -sl * sc, cl * sc, 0, it.x, y + sl * 4.4 * sc, z, 1]);
  }
  gl.uniformMatrix4fv(p.U.uModel, false, M);
  gl.uniform4fv(p.U.uMatA, A); gl.uniform4fv(p.U.uMatB, B);
  gl.uniform1f(p.U.uFoodK, it.food === 'honey' || it.food === 'sugarwater' ? k : 1);
  const cuts = it.cuts || [];
  if (it.food === 'leaf' || it.food === 'petals') {
    const arr = new Float32Array(24 * 4);
    for (let i = 0; i < Math.min(24, cuts.length); i++) arr.set([cuts[i][0], cuts[i][1], cuts[i][2], 0], i * 4);
    gl.uniform4fv(p.U.uCuts, arr); gl.uniform1f(p.U.uNCuts, Math.min(24, cuts.length));
  } else gl.uniform1f(p.U.uNCuts, 0);
  glDraw(m);
  gl.uniform1f(p.U.uNCuts, 0);
}
// droplets on the inside of the front glass after misting; they shrink as they evaporate
function addGlassDrops(x) {
  for (let i = 0; i < 26; i++) {
    const gx = clamp(x + rr(-28, 28), 4, FW - 4), gy = rr(Math.min(FH - 6, groundRawAt(gx) + 3), FH - 4);
    R.glassDrops.push({ x: gx, y: gy, r: rr(0.25, 1.1), life: 1, slide: chance(0.15) ? rr(0.5, 2) : 0 });
  }
  if (R.glassDrops.length > 48) R.glassDrops.splice(0, R.glassDrops.length - 48);
}
function glassDropsArray() {
  const arr = R._dropArr || (R._dropArr = new Float32Array(48 * 4));
  let n = 0;
  for (const d of R.glassDrops) {
    if (n >= 48) break;
    arr.set([d.x, d.y, d.r * (0.4 + 0.6 * d.life), Math.min(1, d.life * 3)], n * 4); n++;
  }
  return { arr, n };
}
function tickGlassDrops(gameMin) {
  for (const d of R.glassDrops) { d.life -= gameMin / 360; if (d.slide && d.r > 0.6) d.y -= d.slide * gameMin * 0.02; }
  R.glassDrops = R.glassDrops.filter((d) => d.life > 0 && d.y > groundRawAt(d.x) + 1);
}

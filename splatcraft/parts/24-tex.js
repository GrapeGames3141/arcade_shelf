/* =========================================================================
   Textures on the card: painted surfaces, leaf sprays, noise, the light volume.
   ========================================================================= */
const TEX = { left: 0 };
const mipN = n => Math.floor(Math.log2(n)) + 1;
function makeTextures(q) {
  const N = q.tex; TEX.N = N; const t = TEX.detail = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + UNIT_.uDetail); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, mipN(N), gl.RGBA8, N, N, PAINTS.length);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR); if (GLX.aniso && !SOFT) gl.texParameterf(gl.TEXTURE_2D_ARRAY, GLX.aniso.TEXTURE_MAX_ANISOTROPY_EXT, q.aniso);
  TEX.noise = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + UNIT_.uNoise); gl.bindTexture(gl.TEXTURE_2D, TEX.noise); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, paintNoise(256)); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  TEX.mask = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + UNIT_.uMask); gl.bindTexture(gl.TEXTURE_2D, TEX.mask); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 128, 128, 0, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array(16384)); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  leafAtlas(); TEX.left = PAINTS.length; TEX.got = new Set();
}
function putPaint(k, data) { if (data.length !== TEX.N * TEX.N * 4 || TEX.got.has(k)) return; TEX.got.add(k); gl.activeTexture(gl.TEXTURE0 + UNIT_.uDetail); gl.bindTexture(gl.TEXTURE_2D_ARRAY, TEX.detail); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, k, TEX.N, TEX.N, 1, gl.RGBA, gl.UNSIGNED_BYTE, data); if (--TEX.left <= 0) gl.generateMipmap(gl.TEXTURE_2D_ARRAY); }

/* leaf sprays are drawn once on a small canvas: red and green lean each leaf, blue is how light it is */
const LF = { OAK: 0, BIRCH: 1, PINE: 2, FERN: 3, REED: 4, WILLOW: 5, HERB: 6, BLOOM: 7, TUFT: 8 };
function leafAtlas() {
  const N = 256, n = 9, t = TEX.leaf = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + UNIT_.uLeaf); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, mipN(N), gl.RGBA8, N, N, n);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d', { willReadFrequently: true }), r = mulberry32(99), R = (a, b) => a + r() * (b - a);
  const col = (b, a) => { const an = r() * TAU, s = R(20, 80); return 'rgba(' + [128 + Math.cos(an) * s, 128 + Math.sin(an) * s, clamp(b * 255, 0, 255)].map(Math.round).join() + ',' + (a || 1) + ')'; };
  const leaf = (x, y, l, w, a, b) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = col(b); g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(l * .25, -w, l * .75, -w * .9, l, 0); g.bezierCurveTo(l * .75, w * .9, l * .25, w, 0, 0); g.fill(); g.strokeStyle = col(b * 1.25, .7); g.lineWidth = 1.2; g.beginPath(); g.moveTo(l * .06, 0); g.lineTo(l * .92, 0); g.stroke(); g.restore(); };
  const layers = [
    () => { for (let i = 0; i < 46; i++) { const q = i / 46, a = r() * TAU, d = (1 - q) * 96 * Math.sqrt(R(.3, 1)); leaf(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, R(30, 46), R(10, 15), a + R(-.9, .9), .26 + q * .46 + R(-.1, .16)); } },
    () => { for (let i = 0; i < 64; i++) { const q = i / 64, a = r() * TAU, d = (1 - q * .9) * 104 * Math.sqrt(R(.2, 1)); leaf(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, R(17, 26), R(7, 10.5), a + R(-1.4, 1.4), .30 + q * .42 + R(-.1, .2)); } },
    () => { g.lineCap = 'round'; for (let b = 0; b < 46; b++) { const q = b / 46, a0 = r() * TAU, d0 = (1 - q) * 78 * Math.sqrt(R(.15, 1)), a = a0 + R(-.7, .7), L = R(30, 50), ox = 128 + Math.cos(a0) * d0, oy = 128 + Math.sin(a0) * d0, t0 = .20 + q * .34 + R(-.05, .08); g.strokeStyle = col(t0 * .7); g.lineWidth = 2; g.beginPath(); g.moveTo(ox, oy); g.lineTo(ox + Math.cos(a) * L, oy + Math.sin(a) * L); g.stroke(); for (let k = 0; k < 20; k++) { const e = k / 20 * L, x = ox + Math.cos(a) * e, y = oy + Math.sin(a) * e; for (const s of [-1, 1]) { const na = a + s * R(.45, .95), l = R(8, 14) * (1.15 - e / L * .55); g.strokeStyle = col(t0 + k / 20 * .20 + R(-.05, .12)); g.lineWidth = R(1.3, 2.2); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(na) * l, y + Math.sin(na) * l); g.stroke(); } } } },
    () => { for (const s of [-.62, .62, -.24, .24, 0]) { let x = 128, y = 252, a = -PI / 2 + s * .9; for (let k = 0; k < 30; k++) { const q = k / 30, l = 44 * Math.sin(PI * Math.min(1, q * 1.05 + .10)) * (1 - q * .35) + 4; for (const d of [-1, 1]) leaf(x, y, l, l * .085 + 1.2, a + d * (1.05 - q * .4), .30 + q * .36 + R(-.08, .14)); x += Math.cos(a) * 7.4; y += Math.sin(a) * 7.4; a += s * .030; } } },
    () => { for (let i = 0; i < 26; i++) { const x = R(70, 186), l = R(120, 236), b = R(-26, 26), k = .3 + i / 26 * .36; g.strokeStyle = col(k); g.lineWidth = R(3, 6); g.lineCap = 'round'; g.beginPath(); g.moveTo(x, 254); g.quadraticCurveTo(x + b * .2, 254 - l * .6, x + b, 254 - l); g.stroke(); if (i % 5 === 0) { g.strokeStyle = 'rgb(128,128,40)'; g.lineWidth = 11; g.beginPath(); g.moveTo(x + b * .85, 254 - l * .93); g.lineTo(x + b * .99, 254 - l * 1.0 - 14); g.stroke(); } } },
    () => { for (let i = 0; i < 9; i++) { let x = 26 + i * 25.5 + R(-9, 9), y = R(0, 40); const L = R(90, 236) - y * .4; for (let k = 0; k * 8 < L; k++) { const q = k * 8 / L; for (const d of [-1, 1]) leaf(x, y, R(14, 22) * (1 - q * .45), R(2.6, 3.8), PI / 2 + d * R(.2, .6), .30 + q * .36 + R(-.10, .16)); y += 8; x += R(-1.8, 1.8); } } },
    () => { for (let i = 0; i < 12; i++) { const a = -PI / 2 + (i - 5.5) * .23 + R(-.08, .08); leaf(128, 250, R(120, 190), R(11, 17), a, .32 + R(0, .3)); } for (let i = 0; i < 9; i++) { const x = R(74, 182), y = R(22, 104); for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; g.fillStyle = 'rgb(' + Math.round(128 + Math.cos(a) * 60) + ',' + Math.round(128 + Math.sin(a) * 60) + ',250)'; g.beginPath(); g.ellipse(x + Math.cos(a) * 9, y + Math.sin(a) * 9, 9, 6, a, 0, TAU); g.fill(); } } },
    () => { for (let i = 0; i < 30; i++) { const a = r() * TAU, d = 100 * Math.sqrt(r()), x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d; for (let k = 0; k < 5; k++) { const q = k / 5 * TAU + i; g.fillStyle = col(.8 + R(-.1, .2)); g.beginPath(); g.ellipse(x + Math.cos(q) * 7, y + Math.sin(q) * 7, 8, 5.5, q, 0, TAU); g.fill(); } } },
    () => { for (let i = 0; i < 34; i++) { const a = -PI / 2 + R(-.75, .75); leaf(128 + R(-26, 26), 252, R(110, 236), R(5, 8), a, .28 + i / 34 * .4); } },
  ];
  layers.forEach((f, k) => {
    g.clearRect(0, 0, N, N); f(); let im = g.getImageData(0, 0, N, N).data, w = N, cov = 0; for (let i = 3; i < im.length; i += 4) if (im[i] > 107) cov++; cov /= w * w; let cur = new Uint8Array(im);
    /* transparent texels take the colour of the leaves around them so edges do not go dark */
    let mr_ = 0, mb = 0, mc = 0; for (let i = 0; i < cur.length; i += 4) if (cur[i + 3] > 200) { mr_ += cur[i]; mb += cur[i + 2]; mc++; } for (let i = 0; i < cur.length; i += 4) if (cur[i + 3] < 8) { cur[i] = 128; cur[i + 1] = 128; cur[i + 2] = mb / Math.max(1, mc) * .8; }
    for (let lv = 0; ; lv++) {
      let up = cur; if (lv) { let lo = .3, hi = 6; for (let q = 0; q < 10; q++) { const s = (lo + hi) / 2; let c2 = 0; for (let i = 3; i < cur.length; i += 4) if (cur[i] * s > 107) c2++; if (c2 / (w * w) > cov) hi = s; else lo = s; } up = new Uint8Array(cur); for (let i = 3; i < up.length; i += 4) up[i] = Math.min(255, up[i] * hi); }
      gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, lv, 0, 0, k, w, w, 1, gl.RGBA, gl.UNSIGNED_BYTE, up); if (w === 1) break;
      const h = w >> 1, nx = new Uint8Array(h * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < h; x++) for (let q = 0; q < 4; q++) nx[(y * h + x) * 4 + q] = (cur[(y * 2 * w + x * 2) * 4 + q] + cur[(y * 2 * w + x * 2 + 1) * 4 + q] + cur[((y * 2 + 1) * w + x * 2) * 4 + q] + cur[((y * 2 + 1) * w + x * 2 + 1) * 4 + q]) >> 2; cur = nx; w = h;
    }
  });
}

/* the light volume: 1 m cells around the player that wrap round, so walking only sends the edges */
const DEEP_ = 46;                                         // land that has not arrived yet is taken as open sky, but not this far down
const mod = (a, n) => ((a % n) + n) % n;
function makeLightTex(half) {
  if (TEX.light) gl.deleteTexture(TEX.light); const n = half * 2; TEX.lh = half; TEX.ln = n; TEX.light = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + UNIT_.uLight); gl.bindTexture(gl.TEXTURE_3D, TEX.light); gl.texStorage3D(gl.TEXTURE_3D, 1, gl.RGBA8, n, YH, n);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_R, gl.REPEAT); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const d = new Uint8Array(n * YH * 8 * 4); for (let i = 3; i < d.length; i += 4) d[i] = Math.floor((i >> 2) / n) % YH < DEEP_ ? 0 : 255; for (let z = 0; z < n; z += 8) gl.texSubImage3D(gl.TEXTURE_3D, 0, 0, 0, z, n, YH, 8, gl.RGBA, gl.UNSIGNED_BYTE, d);   // open sky until told otherwise
}
const LDEF = new Uint8Array(8 * 8 * YH * 4); for (let i = 3; i < LDEF.length; i += 4) LDEF[i] = ((i >> 5) % YH) < DEEP_ ? 0 : 255;
function clearLight(c) { if (!c.lsent || !TEX.light) return; c.lsent = false; const n = TEX.ln; gl.activeTexture(gl.TEXTURE0 + UNIT_.uLight); gl.bindTexture(gl.TEXTURE_3D, TEX.light); gl.texSubImage3D(gl.TEXTURE_3D, 0, mod(c.cx * 8, n), 0, mod(c.cz * 8, n), 8, YH, 8, gl.RGBA, gl.UNSIGNED_BYTE, LDEF); }
const LUP = new Uint8Array(8 * 8 * YH * 4);
/* which 8 m cubes the sky reaches: the others cannot be seen from outside and throw no sun shadow. The surface may lie right at the
   edge of a cube, with the lit air in the next one, so one cell of skin on every side counts too, or the land gets holes there */
function dimCubes(c, s0, s1) {
  const D = c.dim || (c.dim = new Uint8Array(16)), L = c.L, N = [colAt(c.cx + 1, c.cz), colAt(c.cx - 1, c.cz), colAt(c.cx, c.cz + 1), colAt(c.cx, c.cz - 1)]; s0 = Math.max(0, s0 - 1); s1 = Math.min(15, s1 + 1);
  for (let s = s0; s <= s1; s++) {
    let m = 0; const y0 = Math.max(0, s * 8 - 1), y1 = Math.min(YH - 1, s * 8 + 8); for (let q = y0 * 256 + 3, e = (y1 + 1) * 256; q < e; q += 4) if (L[q]) { m = 1; break; }
    if (!m && c.W) for (let q = s * 512, e = Math.min(c.W.length, q + 640); q < e; q++) if (c.W[q] && c.W[q] < 16) { m = 1; break; }                     // a lake bed too deep for daylight is still seen through the water
    for (let w = 0; w < 4 && !m; w++) { const e = N[w]; if (!e || !e.lit) { m = 1; break; } const E = e.L, a = w === 0 ? 0 : w === 1 ? 7 : w === 2 ? 0 : 56, st = w < 2 ? 8 : 1; for (let y = y0; y <= y1 && !m; y++) for (let k = 0, q = (y * 64 + a) * 4 + 3; k < 8; k++, q += st * 4) if (E[q]) { m = 1; break; } }
    D[s] = m ? 0 : 1;
  }
}
function sendLight(px, pz, budget) {                     // closed cells borrow light from their open neighbours so walls are not dark at the seam; budget in 8 m cubes
  const h = TEX.lh, n = TEX.ln; let k = 0; gl.activeTexture(gl.TEXTURE0 + UNIT_.uLight); gl.bindTexture(gl.TEXTURE_3D, TEX.light);
  for (const c of WORLD.lightDirty) {
    if (!c.lit) { WORLD.lightDirty.delete(c); continue; }         // light has only leaked in from next door so far: it stays open sky until it has its own
    const dx = c.cx * 8 + 4 - px, dz = c.cz * 8 + 4 - pz; if (Math.abs(dx) > h - 3 || Math.abs(dz) > h - 3) { c.lsent = false; WORLD.lightDirty.delete(c); continue; }
    if (!c.lsent) c.ld = 0xFFFF; const L = c.L, O = c.O; let s0 = 0, s1 = 15; while (s0 < 16 && !(c.ld & (1 << s0))) s0++; while (s1 >= 0 && !(c.ld & (1 << s1))) s1--; if (s0 > s1) { WORLD.lightDirty.delete(c); continue; }
    let j = 0; const y0 = s0 * 8, y1 = s1 * 8 + 7;
    for (let z = 0; z < 8; z++) for (let y = y0; y <= y1; y++) for (let x = 0; x < 8; x++, j += 4) {          // 3D textures run x, then y, then z
      const q = (y * 8 + z) * 8 + x, i = q * 4; if (O[q] & 1) { LUP[j] = L[i]; LUP[j + 1] = L[i + 1]; LUP[j + 2] = L[i + 2]; LUP[j + 3] = L[i + 3]; continue; }
      let a = 0, b = 0, d = 0, e = L[i + 3] * 1.08; for (let w = 0; w < 6; w++) { const p = w === 0 ? (x < 7 ? i + 4 : -1) : w === 1 ? (x ? i - 4 : -1) : w === 2 ? (z < 7 ? i + 32 : -1) : w === 3 ? (z ? i - 32 : -1) : w === 4 ? (y < YH - 1 ? i + 256 : -1) : (y ? i - 256 : -1); if (p < 0) continue; if (L[p] > a) a = L[p]; if (L[p + 1] > b) b = L[p + 1]; if (L[p + 2] > d) d = L[p + 2]; if (L[p + 3] > e) e = L[p + 3]; }
      LUP[j] = a * .92; LUP[j + 1] = b * .92; LUP[j + 2] = d * .92; LUP[j + 3] = e * .92;
    }
    gl.texSubImage3D(gl.TEXTURE_3D, 0, mod(c.cx * 8, n), y0, mod(c.cz * 8, n), 8, y1 - y0 + 1, 8, gl.RGBA, gl.UNSIGNED_BYTE, LUP);
    dimCubes(c, s0, s1); for (let w = 0; w < 4; w++) { const e = colAt(c.cx + (w === 0 ? 1 : w === 1 ? -1 : 0), c.cz + (w === 2 ? 1 : w === 3 ? -1 : 0)); if (e && e.dim) dimCubes(e, s0, s1); }
    k += s1 - s0 + 1; c.ld = 0; c.lsent = true; WORLD.lightDirty.delete(c); if (k > budget) break;
  }
  return k;
}
/* columns that walk back into range have to be sent again */
function lightRange(px, pz) { const h = TEX.lh; for (const c of WORLD.cols.values()) { if (!c.lit) continue; const inn = Math.abs(c.cx * 8 + 4 - px) <= h - 3 && Math.abs(c.cz * 8 + 4 - pz) <= h - 3; if (inn && !c.lsent) WORLD.lightDirty.add(c); else if (!inn) clearLight(c); } }

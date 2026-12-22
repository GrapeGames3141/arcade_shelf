// ===================== textures, skies and light probes, all generated at start-up =====================
const Bake = {
  noise() { // tileable cloud noise, four independent channels
    const S = 256, d = new Uint8Array(S * S * 4), R = Core.rng(77); const f = (per, o) => { const out = new Float32Array(S * S); let a = 1, t = 0; for (let k = 0; k < o; k++) { const g = new Float32Array(per * per).map(() => R()); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const u = x / S * per, v = y / S * per, i = u | 0, j = v | 0; let p = u - i, q = v - j; p = p * p * (3 - 2 * p); q = q * q * (3 - 2 * q); const i2 = (i + 1) % per, j2 = (j + 1) % per; out[y * S + x] += a * lerp(lerp(g[j * per + i], g[j * per + i2], p), lerp(g[j2 * per + i], g[j2 * per + i2], p), q); } t += a; a *= 0.55; per *= 2; } let mn = 1e9, mx = -1e9; for (const v of out) { mn = Math.min(mn, v); mx = Math.max(mx, v); } return out.map(v => (v - mn) / (mx - mn)); };
    const c = [f(4, 6), f(4, 6), f(8, 5), f(16, 4)]; for (let i = 0; i < S * S; i++) for (let k = 0; k < 4; k++) d[i * 4 + k] = c[k][i] * 255;
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE31); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, S, S, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); bindT('tNoise', t); this.noiseT = t;
  },
  materials(S) {
    const n = 14, mk = () => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE31); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, Math.log2(S) + 1, gl.RGBA8, S, S, n); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); if (GLX.aniso) gl.texParameterf(gl.TEXTURE_2D_ARRAY, GLX.aniso.TEXTURE_MAX_ANISOTROPY_EXT, TEST ? 4 : 12); return t; };
    const a = mk(), b = mk(), f = gl.createFramebuffer(), u = use('bake'); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, S, S); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    for (let i = 0; i < 11; i++) { gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, a, 0, i); gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, b, 0, i); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); gl.uniform1i(u.uL, i); quad(); }
    gl.deleteFramebuffer(f); gl.activeTexture(gl.TEXTURE31); for (const t of [a, b]) { gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); } gl.bindTexture(gl.TEXTURE_2D_ARRAY, null);
    bindT('tA', a, gl.TEXTURE_2D_ARRAY); bindT('tB', b, gl.TEXTURE_2D_ARRAY); this.A = a; this.B = b; this.S = S; this.ground = '';
  },
  // the last three layers hold whatever the current arena's ground is made of
  soil(names) {
    const key = names.join(); if (key === this.ground) return; this.ground = key; const f = gl.createFramebuffer(), u = use('bake'), S = this.S; gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, S, S); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    names.forEach((nm, i) => { gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, this.A, 0, 11 + i); gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, this.B, 0, 11 + i); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); gl.uniform1i(u.uL, { concrete: 11, stone: 12, grass: 13, dirt: 14, regolith: 15, timber: 16 }[nm]); quad(); });
    gl.deleteFramebuffer(f); gl.activeTexture(gl.TEXTURE31); for (const t of [this.A, this.B]) { gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); } gl.bindTexture(gl.TEXTURE_2D_ARRAY, null);
  },
  landTex(world, alb) { // height in alpha, reflected color in rgb; no red means nothing grows there
    const T = world.T; if (this.lt) gl.deleteTexture(this.lt); const n = T ? T.n : 1, d = new Float32Array(n * n * 4); if (T) { for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) { const o = k * n + i, h = T.H[o], c = T.tint ? T.tint(h) : [1, 1, 1]; d.set([alb[0] * c[0], alb[1] * c[1], alb[2] * c[2], h], o * 4); }
      const bare = (x, z, r) => { for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) if (Math.hypot(i * T.step - T.half - x, k * T.step - T.half - z) < r) d[(k * n + i) * 4] = 0; }; for (const p of world.pads) bare(p.p[0], p.p[2], 3.1); for (const b of world.boxes) if (b.kind === 'crate' || b.kind === 'rock') bare(b.c[0], b.c[2], Math.max(b.h[0], b.h[2]) + 0.2); }
    const t = this.lt = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + UNIT.tLand); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, n, n, 0, gl.RGBA, gl.FLOAT, d); for (const [k, v] of [['MIN_FILTER', gl.LINEAR], ['MAG_FILTER', gl.LINEAR], ['WRAP_S', gl.CLAMP_TO_EDGE], ['WRAP_T', gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k], v); this.landU = T ? [n * T.step / 2, T.lo, T.hi, 1] : [1, 0, 0, 0]; // texel centres sit on the grid points
  },
  sky(kind, sun, sunK, S) {
    const mk = lv => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE31); gl.bindTexture(gl.TEXTURE_CUBE_MAP, t); gl.texStorage2D(gl.TEXTURE_CUBE_MAP, lv, gl.RGBA16F, S, S); gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MAG_FILTER, gl.LINEAR); return t; };
    if (this.raw) { gl.deleteTexture(this.raw); gl.deleteTexture(this.env); } const lv = Math.log2(S) + 1; this.raw = mk(lv); this.env = mk(6); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    skyProgram(kind); let u = use('sky' + kind); gl.viewport(0, 0, S, S); gl.uniform3fv(u.uSunD, sun); gl.uniform3fv(u.uSunK, sunK); for (let i = 0; i < 6; i++) { gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + i, this.raw, 0); gl.uniform1i(u.uF, i); quad(); }
    gl.activeTexture(gl.TEXTURE31); gl.bindTexture(gl.TEXTURE_CUBE_MAP, this.raw); gl.generateMipmap(gl.TEXTURE_CUBE_MAP); gl.bindTexture(gl.TEXTURE_CUBE_MAP, null); bindT('tRaw', this.raw, gl.TEXTURE_CUBE_MAP);
    u = use('prefilter'); for (let l = 0; l < 6; l++) { gl.viewport(0, 0, S >> l, S >> l); gl.uniform1f(u.uRo, l / 5); for (let i = 0; i < 6; i++) { gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + i, this.env, l); gl.uniform1i(u.uF, i); quad(); } }
    gl.deleteFramebuffer(f); bindT('tEnv', this.env, gl.TEXTURE_CUBE_MAP);
  },
  // light probes over the arena: rays against its boxes, averaged over frames, three bounces
  probes(boxes, lo, hi, dim) {
    const [nx, ny, nz] = dim; if (this.gi) for (const s of this.gi.sets) s.forEach(t => gl.deleteTexture(t));
    const mk = () => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE31); gl.bindTexture(gl.TEXTURE_3D, t); gl.texStorage3D(gl.TEXTURE_3D, 1, gl.RGBA16F, nx, nz, ny); for (const [k, v] of [['MIN_FILTER', gl.LINEAR], ['MAG_FILTER', gl.LINEAR], ['WRAP_S', gl.CLAMP_TO_EDGE], ['WRAP_T', gl.CLAMP_TO_EDGE], ['WRAP_R', gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_3D, gl['TEXTURE_' + k], v); return t; };
    const list = boxes.filter(b => b.gi !== false).slice(0, 400), d = new Float32Array(list.length * 7 * 4), AL = { deck: [0.14, 0.145, 0.15], ramp: [0.15, 0.15, 0.155], hull: [0.36, 0.35, 0.33], hazard: [0.3, 0.17, 0.04], wall: [0.15, 0.14, 0.13], rock: [0.1, 0.09, 0.085], steel: [0.3, 0.3, 0.3], lava: [0.02, 0.01, 0.01], lamp: [0.1, 0.1, 0.1], ice: [0.5, 0.66, 0.74], snow: [0.72, 0.76, 0.8], glacier: [0.45, 0.6, 0.7], sand: [0.5, 0.25, 0.13], cliff: [0.5, 0.25, 0.13], belt: [0.07, 0.065, 0.06], panel: [0.36, 0.35, 0.33], stone: [0.46, 0.43, 0.37], turf: [0.1, 0.15, 0.04], dirt: [0.2, 0.14, 0.09], timber: [0.2, 0.12, 0.07], concrete: [0.36, 0.355, 0.34], paint: [0.4, 0.17, 0.05], city: [0.06, 0.06, 0.08] };
    list.forEach((b, i) => { const o = i * 28, a = AL[b.mat] || AL.hull, e = b.glow || [0, 0, 0]; d.set([b.lo[0], b.lo[1], b.lo[2], b.cast === false ? 1 : 0, b.hi[0], b.hi[1], b.hi[2], 0, b.R[0], b.R[3], b.R[6], b.h[0], b.R[1], b.R[4], b.R[7], b.h[1], b.R[2], b.R[5], b.R[8], b.h[2], a[0], a[1], a[2], 0, e[0], e[1], e[2], 0], o); });
    if (this.boxT) gl.deleteTexture(this.boxT); const t = this.boxT = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + UNIT.tBoxes); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, 7, list.length, 0, gl.RGBA, gl.FLOAT, d); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    this.gi = { sets: [[mk(), mk(), mk()], [mk(), mk(), mk()]], front: 0, lay: 0, pass: 0, bounce: 0, n: list.length, dim, f: this.gi?.f || gl.createFramebuffer(), seed: 1, done: false }; setF('giO', [lo[0], lo[1], lo[2], 1]); setF('giS', [hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2], 0]); this.bindGI();
  },
  bindGI() { const s = this.gi.sets[this.gi.front]; bindT('tGiR', s[0], gl.TEXTURE_3D); bindT('tGiG', s[1], gl.TEXTURE_3D); bindT('tGiB', s[2], gl.TEXTURE_3D); },
  stepGI(layers, rays, passes) { // work through a few layers per frame
    const G = this.gi; if (!G || G.done) return; const u = use('gi'), back = G.sets[1 - G.front]; gl.bindFramebuffer(gl.FRAMEBUFFER, G.f); gl.viewport(0, 0, G.dim[0], G.dim[2]); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA); gl.uniform1i(u.uN, G.n); gl.uniform1i(u.uRays, rays); gl.uniform1f(u.uPrev, G.bounce ? 1 : 0); gl.uniform3f(u.uDim, G.dim[0], G.dim[1], G.dim[2]); gl.uniform4fv(u.uLand, this.landU);
    for (let k = 0; k < layers && !G.done; k++) {
      for (let i = 0; i < 3; i++) gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, back[i], 0, G.lay); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1, gl.COLOR_ATTACHMENT2]); gl.blendColor(0, 0, 0, 1 / (G.pass + 1)); gl.uniform1i(u.uLay, G.lay); gl.uniform1i(u.uSeed, G.seed + G.pass); quad();
      if (++G.lay >= G.dim[1]) { G.lay = 0; if (++G.pass >= passes * (G.bounce === 3 ? 3 : 1)) { G.pass = 0; G.seed += 50; G.front = 1 - G.front; this.bindGI(); if (++G.bounce >= 4) G.done = true; break; } }
    }
    gl.disable(gl.BLEND);
  },
};

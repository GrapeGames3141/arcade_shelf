// Mesh building: chamfered boxes, lathes, extrusions, tubes, wall profiles, and signed-distance bodies turned into meshes.
class MB {
  constructor(skin, cap) { this.skin = !!skin; this.st = skin ? 40 : 32; this.cap = cap || 4096; this.nv = 0; this.ab = new ArrayBuffer(this.cap * this.st); this._views(); this.idx = []; this.L = L_PAINT; this.col = [.7, .7, .7]; this.glow = 0; this.gloss = 128; this.fl = 0; this.uvs = 1; this.uvo = [0, 0]; this.ao = 1; this.floorY = null; this.ex = 0; this.bone = 0; this.inst = null; }
  _views() { this.f = new Float32Array(this.ab); this.i8 = new Int8Array(this.ab); this.u8 = new Uint8Array(this.ab); }
  _grow() { const n = new ArrayBuffer(this.ab.byteLength * 2); new Uint8Array(n).set(this.u8); this.ab = n; this.cap *= 2; this._views(); }
  // set the current material: layer, colour (as seen on screen), options
  m(L, col, o) { this.L = L; this.col = col || [.7, .7, .7]; o = o || {}; this.glow = o.glow ? Math.round(Math.sqrt(Math.min(o.glow, 26) / 26) * 255) : 0; this.gloss = o.light !== undefined ? o.light : o.gloss !== undefined ? clamp(Math.round(o.gloss * 128), 1, 255) : 128; this.fl = (o.fl || 0) | (o.light !== undefined ? F_LIGHT : 0); this.uvs = o.uvs || 1; this.uvo = o.uvo || [0, 0]; this.ao = o.ao === undefined ? 1 : o.ao; this.ex = o.ex || 0; return this; }
  v(x, y, z, nx, ny, nz, u, w, ao, ex) {
    if (this.nv >= this.cap) this._grow();
    const o = this.nv * this.st, f = o >> 2, B = this.i8, U = this.u8, F = this.f, l = Math.hypot(nx, ny, nz) || 1;
    F[f] = x; F[f + 1] = y; F[f + 2] = z; B[o + 12] = nx / l * 127; B[o + 13] = ny / l * 127; B[o + 14] = nz / l * 127; B[o + 15] = (ex === undefined ? this.ex : ex) * 127;
    F[f + 4] = u; F[f + 5] = w;
    let a = (ao === undefined ? 1 : ao) * this.ao; if (this.floorY !== null && ny < .8) a *= .55 + .45 * smooth(-.02, .42, y - this.floorY);
    U[o + 24] = clamp(this.col[0], 0, 1) * 255; U[o + 25] = clamp(this.col[1], 0, 1) * 255; U[o + 26] = clamp(this.col[2], 0, 1) * 255; U[o + 27] = clamp(a, 0, 1) * 255;
    U[o + 28] = this.L; U[o + 29] = this.glow; U[o + 30] = this.gloss; U[o + 31] = this.fl;
    if (this.skin) { U[o + 32] = this.bone; U[o + 33] = U[o + 34] = U[o + 35] = 0; U[o + 36] = 255; U[o + 37] = U[o + 38] = U[o + 39] = 0; }
    return this.nv++;
  }
  vf(F, a, b, c, na, nb, nc, u, w, ao, ex) { const x = F.x, y = F.y, z = F.z, p = F.p; return this.v(p[0] + x[0] * a + y[0] * b + z[0] * c, p[1] + x[1] * a + y[1] * b + z[1] * c, p[2] + x[2] * a + y[2] * b + z[2] * c, x[0] * na + y[0] * nb + z[0] * nc, x[1] * na + y[1] * nb + z[1] * nc, x[2] * na + y[2] * nb + z[2] * nc, u, w, ao, ex); }
  tri(a, b, c) { this.idx.push(a, b, c); }
  quad(a, b, c, d) { this.idx.push(a, b, c, a, c, d); }
  // chamfered box centred on F; the chamfer shades as a rounded edge
  box(F, sx, sy, sz, bev) {
    const hx = sx / 2, hy = sy / 2, hz = sz / 2; let b = bev === undefined ? Math.min(.012, Math.min(sx, sy, sz) * .22) : bev; b = Math.min(b, Math.min(hx, hy, hz) * .95);
    const T = this.uvs / TILE_M[this.L], [ou, ov] = this.uvo, id = [];
    const face = (ax, s) => { const r = []; for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { let p, u, w, n;
      if (ax === 0) { p = [s * hx, i * (hy - b), j * (hz - b)]; n = [s, 0, 0]; u = p[2] * -s; w = p[1]; } else if (ax === 1) { p = [i * (hx - b), s * hy, j * (hz - b)]; n = [0, s, 0]; u = p[0]; w = p[2] * -s; } else { p = [i * (hx - b), j * (hy - b), s * hz]; n = [0, 0, s]; u = p[0] * s; w = p[1]; }
      r.push(this.vf(F, p[0], p[1], p[2], n[0], n[1], n[2], u * T + ou, w * T + ov)); } id.push(r); return r; };
    const X1 = face(0, 1), X0 = face(0, -1), Y1 = face(1, 1), Y0 = face(1, -1), Z1 = face(2, 1), Z0 = face(2, -1), Q = this.quad.bind(this);
    Q(X1[0], X1[1], X1[2], X1[3]); Q(X0[0], X0[3], X0[2], X0[1]); Q(Y1[0], Y1[3], Y1[2], Y1[1]); Q(Y0[0], Y0[1], Y0[2], Y0[3]); Q(Z1[0], Z1[1], Z1[2], Z1[3]); Q(Z0[0], Z0[3], Z0[2], Z0[1]);
    if (b > 1e-5) { // edges reuse the face corners so normals blend across them
      Q(X1[3], X1[2], Z1[2], Z1[1]); Q(X1[1], X1[0], Z0[1], Z0[2]); Q(X0[2], X0[3], Z1[0], Z1[3]); Q(X0[0], X0[1], Z0[3], Z0[0]);
      Q(X1[2], X1[1], Y1[1], Y1[2]); Q(X1[0], X1[3], Y0[2], Y0[1]); Q(X0[1], X0[2], Y1[3], Y1[0]); Q(X0[3], X0[0], Y0[0], Y0[3]);
      Q(Z1[3], Z1[2], Y1[2], Y1[3]); Q(Z1[1], Z1[0], Y0[3], Y0[2]); Q(Z0[2], Z0[3], Y1[0], Y1[1]); Q(Z0[0], Z0[1], Y0[1], Y0[0]);
      const t = this.tri.bind(this); t(X1[2], Y1[2], Z1[2]); t(X1[1], Z0[2], Y1[1]); t(X1[3], Z1[1], Y0[2]); t(X1[0], Y0[1], Z0[1]); t(X0[2], Z1[3], Y1[3]); t(X0[1], Y1[0], Z0[3]); t(X0[3], Y0[3], Z1[0]); t(X0[0], Z0[0], Y0[0]);
    }
    return this;
  }
  // surface of revolution around F.y; prof = [[radius, y], ...] from bottom to top (outside on the right)
  lathe(F, prof, seg, arc) {
    seg = seg || 14; const A = arc || TAU, T = this.uvs / TILE_M[this.L], n = prof.length, seges = [];
    for (let i = 0; i < n - 1; i++) { const dr = prof[i + 1][0] - prof[i][0], dy = prof[i + 1][1] - prof[i][1], l = Math.hypot(dr, dy) || 1; seges.push([dy / l, -dr / l, l]); }
    let vv = 0; const rm = Math.max(...prof.map(p => p[0])); let prev = null;
    for (let i = 0; i < n - 1; i++) {
      const ring = (k, e) => { const s = seges[i], o = e ? seges[i + 1] : seges[i - 1]; let nr = s[0], ny = s[1]; if (o && s[0] * o[0] + s[1] * o[1] > .55) { nr += o[0]; ny += o[1]; } const r = []; for (let j = 0; j <= seg; j++) { const a = j / seg * A, c = Math.cos(a), q = Math.sin(a); r.push(this.vf(F, prof[k][0] * c, prof[k][1], prof[k][0] * q, nr * c, ny, nr * q, -a * rm * T + this.uvo[0], vv * T + this.uvo[1])); } return r; };
      const a = ring(i, 0); vv += seges[i][2]; const b = ring(i + 1, 1);
      for (let j = 0; j < seg; j++) { if (prof[i][0] > 1e-5) this.tri(a[j], b[j], a[j + 1]); if (prof[i + 1][0] > 1e-5) this.tri(a[j + 1], b[j], b[j + 1]); }
    }
    return this;
  }
  cyl(F, r, h, seg, bev, r2) { const q = r2 === undefined ? r : r2, b = bev === undefined ? Math.min(.008, r * .2, h * .2) : bev; return this.lathe(F, b > 0 ? [[0, -h / 2], [r - b, -h / 2], [r, -h / 2 + b], [q, h / 2 - b], [q - b, h / 2], [0, h / 2]] : [[0, -h / 2], [r, -h / 2], [q, h / 2], [0, h / 2]], seg); }
  sph(F, rx, ry, rz, seg) { seg = seg || 12; const rings = Math.max(4, Math.round(seg * .6)), T = this.uvs / TILE_M[this.L], g = [];
    for (let i = 0; i <= rings; i++) { const p = i / rings * PI, r = []; for (let j = 0; j <= seg; j++) { const a = j / seg * TAU, n = [Math.sin(p) * Math.cos(a), -Math.cos(p), Math.sin(p) * Math.sin(a)]; r.push(this.vf(F, n[0] * rx, n[1] * ry, n[2] * rz, n[0] / rx, n[1] / ry, n[2] / rz, -a * rx * T, p * ry * T)); } g.push(r); }
    for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) { if (i) this.tri(g[i][j], g[i + 1][j], g[i][j + 1]); if (i < rings - 1) this.tri(g[i][j + 1], g[i + 1][j], g[i + 1][j + 1]); } return this; }
  // closed 2D outline in the XY plane (counter-clockwise), thick along z, with a rounded-looking bevel
  extrude(F, poly, dz, bev) {
    const n = poly.length, b = bev === undefined ? .003 : bev, T = this.uvs / TILE_M[this.L], h = dz / 2; let area = 0; for (let i = 0; i < n; i++) { const p = poly[i], q = poly[(i + 1) % n]; area += p[0] * q[1] - q[0] * p[1]; } if (area < 0) poly = poly.slice().reverse();
    const en = []; for (let i = 0; i < n; i++) { const p = poly[i], q = poly[(i + 1) % n], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; en.push([(q[1] - p[1]) / l, -(q[0] - p[0]) / l]); }
    const inn = poly.map((p, i) => { const a = en[(i + n - 1) % n], c = en[i]; let mx = a[0] + c[0], my = a[1] + c[1]; const l2 = mx * mx + my * my || 1, k = Math.min(2 / l2, 2.2); return [p[0] - mx * k * b, p[1] - my * k * b]; });
    const fr = inn.map(p => this.vf(F, p[0], p[1], h, 0, 0, 1, p[0] * T, p[1] * T)), bk = inn.map(p => this.vf(F, p[0], p[1], -h, 0, 0, -1, -p[0] * T, p[1] * T));
    for (const [a, c, d] of earcut(inn)) { this.tri(fr[a], fr[c], fr[d]); this.tri(bk[a], bk[d], bk[c]); }
    let u = 0; for (let i = 0; i < n; i++) { const j = (i + 1) % n, p = poly[i], q = poly[j], e = en[i], l = Math.hypot(q[0] - p[0], q[1] - p[1]), z = h - b;
      const s0 = this.vf(F, p[0], p[1], z, e[0], e[1], 0, u * T, z * T), s1 = this.vf(F, q[0], q[1], z, e[0], e[1], 0, (u + l) * T, z * T), s2 = this.vf(F, q[0], q[1], -z, e[0], e[1], 0, (u + l) * T, -z * T), s3 = this.vf(F, p[0], p[1], -z, e[0], e[1], 0, u * T, -z * T); u += l;
      this.quad(s0, s3, s2, s1); this.quad(fr[i], s0, s1, fr[j]); this.quad(bk[j], s2, s3, bk[i]); }
    return this;
  }
  // round tube along a list of points; rad = number or function of 0..1
  tube(pts, rad, seg, o) {
    o = o || {}; seg = seg || 8; const n = pts.length, T = this.uvs / TILE_M[this.L], rf = typeof rad === 'function' ? rad : () => rad; let up = o.up || [0, 1, 0], pr = null, len = 0;
    for (let i = 0; i < n; i++) {
      const d = V.norm(V.sub(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)])); let x = V.cross(up, d); if (V.len(x) < .02) x = V.cross([d[1], d[2], d[0]], d); x = V.norm(x); const y = V.cross(d, x); up = y;
      if (i) len += V.dist(pts[i], pts[i - 1]); const r = rf(i / (n - 1), i), ring = [], fl = o.flat || 1;
      const r0 = rf(Math.max(0, i - 1) / (n - 1), i - 1), r1 = rf(Math.min(n - 1, i + 1) / (n - 1), i + 1), dl = V.dist(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)]) || 1, sl = (r0 - r1) / dl;
      for (let j = 0; j <= seg; j++) { const a = j / seg * TAU, c = Math.cos(a), s = Math.sin(a) * fl, k = o.lump ? 1 + o.lump * sn(pts[i][0] * 3 + c * 1.3, pts[i][1] * 3 + s * 1.3, pts[i][2] * 3) : 1;
        if (o.boneOf) this.bone = o.boneOf(i / (n - 1));
        ring.push(this.v(pts[i][0] + (x[0] * c + y[0] * s) * r * k, pts[i][1] + (x[1] * c + y[1] * s) * r * k, pts[i][2] + (x[2] * c + y[2] * s) * r * k, x[0] * c + y[0] * s / fl + d[0] * sl, x[1] * c + y[1] * s / fl + d[1] * sl, x[2] * c + y[2] * s / fl + d[2] * sl, a * r * T * (o.us || 1), len * T)); }
      if (pr) for (let j = 0; j < seg; j++) this.quad(pr[j], pr[j + 1], ring[j + 1], ring[j]);
      else if (o.cap !== false && r > .001) { const c = this.v(pts[0][0], pts[0][1], pts[0][2], -d[0], -d[1], -d[2], 0, 0); for (let j = 0; j < seg; j++) this.tri(c, ring[j + 1], ring[j]); }
      if (i === n - 1 && o.cap !== false && r > .001) { const c = this.v(pts[i][0], pts[i][1], pts[i][2], d[0], d[1], d[2], 0, 0); for (let j = 0; j < seg; j++) this.tri(c, ring[j], ring[j + 1]); }
      pr = ring;
    }
    return this;
  }
  // flat rectangle facing F.y, spanning x and z; nx, nz subdivisions
  plane(F, sx, sz, nx, nz, h) { nx = nx || 1; nz = nz || 1; const T = this.uvs / TILE_M[this.L], g = [];
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = (i / nx - .5) * sx, z = (j / nz - .5) * sz, y = h ? h(x, z) : 0; let a = 0, c = 0; if (h) { a = -(h(x + .05, z) - h(x - .05, z)) / .1; c = -(h(x, z + .05) - h(x, z - .05)) / .1; } g.push(this.vf(F, x, y, z, a, 1, c, x * T + this.uvo[0], -z * T + this.uvo[1])); }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i; this.quad(g[a], g[a + nx + 1], g[a + nx + 2], g[a + 1]); } return this; }
  // a profile (list of [out, up, material setter?]) extruded along F.x for len; F.z points into the room, F.y up
  sweep(F, len, prof, x0) {
    let vv = 0; const X0 = x0 || 0, nx = Math.max(1, Math.round(len / 3));
    for (let i = 0; i < prof.length - 1; i++) {
      const p = prof[i], q = prof[i + 1]; if (p[2]) p[2](); if (p[3] === 'skip') continue; const T = this.uvs / TILE_M[this.L], dz = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dz, dy) || 1, n = [0, -dz / l, dy / l], a0 = p[4] === undefined ? 1 : p[4], a1 = q[4] === undefined ? 1 : q[4]; let pr = null;
      for (let k = 0; k <= nx; k++) { const x = k / nx * len, a = this.vf(F, x, p[1], p[0], n[0], n[1], n[2], (x + X0) * T, vv * T, a0), b = this.vf(F, x, q[1], q[0], n[0], n[1], n[2], (x + X0) * T, (vv + l) * T, a1); if (pr) this.quad(pr[0], a, b, pr[1]); pr = [a, b]; }
      vv += l;
    }
    return this;
  }
  // copy another builder's geometry through a frame
  add(o, F, s) { s = s || 1; const base = this.nv; for (let i = 0; i < o.nv; i++) { if (this.nv >= this.cap) this._grow(); const a = i * o.st, b = this.nv * this.st; this.u8.set(o.u8.subarray(a, a + 32), b); const f = a >> 2, p = fpt(F, o.f[f] * s, o.f[f + 1] * s, o.f[f + 2] * s), n = fdir(F, o.i8[a + 12], o.i8[a + 13], o.i8[a + 14]), g = b >> 2; this.f[g] = p[0]; this.f[g + 1] = p[1]; this.f[g + 2] = p[2]; this.i8[b + 12] = n[0]; this.i8[b + 13] = n[1]; this.i8[b + 14] = n[2];
      if (this.skin) { this.u8.fill(0, b + 32, b + 40); this.u8[b + 32] = this.bone; this.u8[b + 36] = 255; } this.nv++; }
    for (const i of o.idx) this.idx.push(base + i); return this; }
  bounds() { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < this.nv; i++) for (let k = 0; k < 3; k++) { const x = this.f[(i * this.st >> 2) + k]; if (x < lo[k]) lo[k] = x; if (x > hi[k]) hi[k] = x; } return { lo, hi }; }
  build() { const m = makeMesh(new Uint8Array(this.ab, 0, this.nv * this.st), this.nv > 65535 ? new Uint32Array(this.idx) : new Uint16Array(this.idx), this.skin); m.nv = this.nv; return m; }
}
function earcut(P) { // small simple polygons only
  const id = P.map((_, i) => i), out = [], cr = (a, b, c) => (P[b][0] - P[a][0]) * (P[c][1] - P[a][1]) - (P[b][1] - P[a][1]) * (P[c][0] - P[a][0]); let guard = 0;
  while (id.length > 3 && guard++ < 999) { let best = -1; for (let i = 0; i < id.length; i++) { const a = id[(i + id.length - 1) % id.length], b = id[i], c = id[(i + 1) % id.length]; if (cr(a, b, c) <= 1e-12) continue; let ok = true; for (const q of id) if (q !== a && q !== b && q !== c && cr(a, b, q) >= -1e-12 && cr(b, c, q) >= -1e-12 && cr(c, a, q) >= -1e-12) { ok = false; break; } if (ok) { best = i; break; } } if (best < 0) best = 0; out.push([id[(best + id.length - 1) % id.length], id[best], id[(best + 1) % id.length]]); id.splice(best, 1); }
  out.push([id[0], id[1], id[2]]); return out;
}

// ---------- signed-distance bodies ----------
const smin = (a, b, k) => { if (k <= 0) return Math.min(a, b); const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
// primitives: capsules with two radii and ellipsoids, each owned by a bone
const cap = (bone, a, b, r0, r1, o) => Object.assign({ t: 0, bone, a, b, r0, r1: r1 === undefined ? r0 : r1, k: .05 }, o);
const ell = (bone, c, r, o) => Object.assign({ t: 1, bone, a: c, r, k: .05 }, o);
function primD(p, x, y, z) {
  if (p.t === 0) { const a = p.a, b = p.b, dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2], t = clamp((px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz + 1e-12), 0, 1); return Math.hypot(px - dx * t, (py - dy * t) * (p.sq || 1), pz - dz * t) - (p.r0 + (p.r1 - p.r0) * t); }
  let px = x - p.a[0], py = y - p.a[1], pz = z - p.a[2]; if (p.f) { const q = p.f, X = px * q.x[0] + py * q.x[1] + pz * q.x[2], Y = px * q.y[0] + py * q.y[1] + pz * q.y[2], Z = px * q.z[0] + py * q.z[1] + pz * q.z[2]; px = X; py = Y; pz = Z; }
  const r = p.r, k0 = Math.hypot(px / r[0], py / r[1], pz / r[2]), k1 = Math.hypot(px / (r[0] * r[0]), py / (r[1] * r[1]), pz / (r[2] * r[2])); return k1 < 1e-9 ? -Math.min(r[0], r[1], r[2]) : k0 * (k0 - 1) / k1;
}
function bodySDF(prims, disp) {
  return (x, y, z) => { let d = 1e9; for (const p of prims) { const e = primD(p, x, y, z); if (p.sub) { const h = Math.max(p.k - Math.abs(d + e), 0) / (p.k || 1e-6); d = Math.max(d, -e) + h * h * p.k * .25; } else d = smin(d, e, p.k); } return disp ? d + disp(x, y, z, d) : d; };
}
function surfNets(f, lo, hi, h, block) {
  const nx = Math.ceil((hi[0] - lo[0]) / h) + 1, ny = Math.ceil((hi[1] - lo[1]) / h) + 1, nz = Math.ceil((hi[2] - lo[2]) / h) + 1, S = new Float32Array(nx * ny * nz), B = block || 4, sx = 1, sy = nx, sz = nx * ny;
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const c = f(lo[0] + (i + (B - 1) / 2) * h, lo[1] + (j + (B - 1) / 2) * h, lo[2] + (k + (B - 1) / 2) * h), far = Math.abs(c) > B * h * 1.25, K = Math.min(nz, k + B), J = Math.min(ny, j + B), I = Math.min(nx, i + B);
    for (let c2 = k; c2 < K; c2++) for (let b = j; b < J; b++) for (let a = i; a < I; a++) S[a + b * sy + c2 * sz] = far ? c : f(lo[0] + a * h, lo[1] + b * h, lo[2] + c2 * h);
  }
  const id = new Int32Array(nx * ny * nz).fill(-1), pos = [], idx = [], E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], co = [0, sx, sy, sx + sy, sz, sx + sz, sy + sz, sx + sy + sz], g = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const o = i + j * sy + k * sz; let m = 0; for (let c = 0; c < 8; c++) { g[c] = S[o + co[c]]; if (g[c] < 0) m |= 1 << c; } if (m === 0 || m === 255) continue;
    let x = 0, y = 0, z = 0, n = 0; for (const [a, b] of E) { if ((g[a] < 0) === (g[b] < 0)) continue; const t = g[a] / (g[a] - g[b]); x += (a & 1) + ((b & 1) - (a & 1)) * t; y += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t; z += (a >> 2) + ((b >> 2) - (a >> 2)) * t; n++; }
    id[o] = pos.length / 3; pos.push(lo[0] + (i + x / n) * h, lo[1] + (j + y / n) * h, lo[2] + (k + z / n) * h);
  }
  const q = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) idx.push(a, d, c, a, c, b); else idx.push(a, b, c, a, c, d); };
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const o = i + j * sy + k * sz, s = S[o] < 0;
    if (j && k && s !== (S[o + sx] < 0)) q(id[o - sy - sz], id[o - sz], id[o], id[o - sy], !s);
    if (i && k && s !== (S[o + sy] < 0)) q(id[o - sx - sz], id[o - sx], id[o], id[o - sz], !s);
    if (i && j && s !== (S[o + sz] < 0)) q(id[o - sx - sy], id[o - sy], id[o], id[o - sx], !s);
  }
  return { pos, idx };
}
// mesh a body and give every vertex a colour, material and bone weights from the primitives around it
function skinBody(mb, prims, h, o) {
  o = o || {}; const f = bodySDF(prims, o.disp), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const p of prims) { if (p.sub) continue; for (let k = 0; k < 3; k++) { const r = p.t ? Math.max(...p.r) : Math.max(p.r0, p.r1); lo[k] = Math.min(lo[k], p.a[k] - r, p.t ? 1e9 : p.b[k] - r); hi[k] = Math.max(hi[k], p.a[k] + r, p.t ? -1e9 : p.b[k] + r); } }
  for (let k = 0; k < 3; k++) { lo[k] -= h * 2.5; hi[k] += h * 2.5; }
  const { pos, idx } = surfNets(f, lo, hi, h), e = h * .6, base = mb.nv, S = o.sig || .035, solid = prims.filter(p => !p.sub);
  for (let i = 0; i < pos.length; i += 3) {
    const x = pos[i], y = pos[i + 1], z = pos[i + 2], n = V.norm([f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)]);
    const W = new Map(); let best = 1e9, bp = null, cr = 0, cg = 0, cb = 0, cw = 0;
    for (const p of solid) { const d = primD(p, x, y, z); if (d < best) { best = d; bp = p; } const w = Math.exp(-Math.max(d, -.02) / S); W.set(p.bone, (W.get(p.bone) || 0) + w); const c = p.c || o.c || [.5, .5, .5], cw1 = Math.exp(-Math.max(d, -.02) / (p.cs || .012)); cr += c[0] * cw1; cg += c[1] * cw1; cb += c[2] * cw1; cw += cw1; }
    const oc = clamp(.35 + .65 * (f(x + n[0] * .06, y + n[1] * .06, z + n[2] * .06) / .06), .25, 1) * clamp(.4 + .6 * (f(x + n[0] * .15, y + n[1] * .15, z + n[2] * .15) / .15), .35, 1);
    mb.L = bp.L === undefined ? (o.L === undefined ? L_SKIN : o.L) : bp.L; mb.col = [cr / cw, cg / cw, cb / cw]; mb.glow = bp.glow ? Math.round(Math.sqrt(bp.glow / 26) * 255) : 0; mb.gloss = Math.round((bp.gloss || o.gloss || 1) * 128); mb.fl = F_TRI | F_NOINF | (bp.nosss ? 0 : F_SKIN); mb.ao = 1; mb.floorY = null;
    if (o.paint) o.paint(mb, x, y, z, n, bp);
    const vi = mb.v(x, y, z, n[0], n[1], n[2], 0, 0, oc, 0);
    if (mb.skin) { const a = [...W].sort((a, b) => b[1] - a[1]).slice(0, 4), t = a.reduce((s, q) => s + q[1], 0), of = vi * mb.st; let left = 255; for (let q = 0; q < 4; q++) { const w = a[q] ? (q === a.length - 1 ? left : Math.min(left, Math.round(a[q][1] / t * 255))) : 0; mb.u8[of + 32 + q] = a[q] ? a[q][0] : 0; mb.u8[of + 36 + q] = w; left -= w; } }
  }
  for (const i of idx) mb.idx.push(base + i);
  return mb;
}

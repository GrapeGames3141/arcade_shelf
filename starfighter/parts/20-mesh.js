// Mesh builder: machined parts, and "skins" that cover a hull face with plates, trenches, vents and machinery.
// A triangle a,b,c faces the side cross(b - a, c - a) points to. Parts are built in the current frame F; y is "out" for parts that sit on a skin.
const mt = (L, c, o) => Object.assign({ L, c, glow: 0, sh: .5, me: .8, fl: 0, s: 1, ao: 1 }, o || {});
const tone = (m, k, o) => Object.assign({}, m, { c: [clamp(m.c[0] * k, 0, 1), clamp(m.c[1] * k, 0, 1), clamp(m.c[2] * k, 0, 1)] }, o || {});
const AXV = [[0, 0, 1], [0, 0, -1], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0]];
const axCode = (x, y, z) => Math.abs(z) > .75 ? (z > 0 ? 3 : 2) : Math.abs(y) > .75 ? 0 : x > 0 ? 0 : 1;

class MB {
  constructor(cap) { this.cap = cap || 60000; this.nv = 0; this.nt = 0; this.buf = new ArrayBuffer(this.cap * VST); this._views(); this.tri = new Uint32Array(this.cap * 6); this.ts = new Uint8Array(this.cap * 2); this.sec = 0; this.F = IDF(); this.lights = []; this.marks = []; this.solids = []; this.uo = 0; this.vo = 0; this.r = makeRng(1); this.dens = 1; }
  _views() { this.f = new Float32Array(this.buf); this.b = new Int8Array(this.buf); this.u = new Uint8Array(this.buf); }
  _room(v, t) { if (this.nv + v > this.cap) { this.cap = Math.max(this.cap * 2, this.nv + v); const n = new ArrayBuffer(this.cap * VST); new Uint8Array(n).set(this.u); this.buf = n; this._views(); } if ((this.nt + t) * 3 > this.tri.length) { const a = new Uint32Array(this.tri.length * 2); a.set(this.tri); this.tri = a; const b = new Uint8Array(this.ts.length * 2); b.set(this.ts); this.ts = b; } }
  v(x, y, z, nx, ny, nz, code, u, v, m, ao) {
    const i = this.nv++, o = i * 8, k = i * VST, f = this.f, b = this.b, q = this.u, c = m.c; f[o] = x; f[o + 1] = y; f[o + 2] = z; b[k + 12] = nx * 127; b[k + 13] = ny * 127; b[k + 14] = nz * 127; b[k + 15] = code; f[o + 4] = u; f[o + 5] = v;
    q[k + 24] = Math.sqrt(c[0]) * 255; q[k + 25] = Math.sqrt(c[1]) * 255; q[k + 26] = Math.sqrt(c[2]) * 255; q[k + 27] = clamp((ao === undefined ? 1 : ao) * m.ao, 0, 1) * 255; q[k + 28] = m.L; q[k + 29] = Math.min(255, Math.sqrt(m.glow / 64) * 255); q[k + 30] = (Math.round(clamp(m.sh, 0, 1) * 15) << 4) | Math.round(clamp(m.me || 0, 0, 1) * 15); q[k + 31] = m.fl; return i;
  }
  t(a, b, c) { const o = this.nt * 3; this.tri[o] = a; this.tri[o + 1] = b; this.tri[o + 2] = c; this.ts[this.nt++] = this.sec; }
  jit() { this.uo = this.r(); this.vo = this.r(); }
  sub(L, fn) { const o = this.F; this.F = fmul(o, L); fn(this); this.F = o; }
  with(F, fn) { const o = this.F; this.F = F; fn(this); this.F = o; }
  quad(a, b, c, d, m, ao, ao2) { // flat, ao for a,b and ao2 for c,d
    this._room(4, 2); const F = this.F, P = F.p, X = F.x, Y = F.y, Z = F.z, ax = P[0] + X[0] * a[0] + Y[0] * a[1] + Z[0] * a[2], ay = P[1] + X[1] * a[0] + Y[1] * a[1] + Z[1] * a[2], az = P[2] + X[2] * a[0] + Y[2] * a[1] + Z[2] * a[2], bx = P[0] + X[0] * b[0] + Y[0] * b[1] + Z[0] * b[2], by = P[1] + X[1] * b[0] + Y[1] * b[1] + Z[1] * b[2], bz = P[2] + X[2] * b[0] + Y[2] * b[1] + Z[2] * b[2], cx = P[0] + X[0] * c[0] + Y[0] * c[1] + Z[0] * c[2], cy = P[1] + X[1] * c[0] + Y[1] * c[1] + Z[1] * c[2], cz = P[2] + X[2] * c[0] + Y[2] * c[1] + Z[2] * c[2], dx = P[0] + X[0] * d[0] + Y[0] * d[1] + Z[0] * d[2], dy = P[1] + X[1] * d[0] + Y[1] * d[1] + Z[1] * d[2], dz = P[2] + X[2] * d[0] + Y[2] * d[1] + Z[2] * d[2];
    const ux = cx - ax, uy = cy - ay, uz = cz - az, wx = dx - bx, wy = dy - by, wz = dz - bz; let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx; const l = Math.hypot(nx, ny, nz); if (l < 1e-9) return; nx /= l; ny /= l; nz /= l;
    const code = axCode(nx, ny, nz), A = AXV[code], q = A[0] * nx + A[1] * ny + A[2] * nz; let tx = A[0] - nx * q, ty = A[1] - ny * q, tz = A[2] - nz * q; const tl = 1 / Math.hypot(tx, ty, tz); tx *= tl; ty *= tl; tz *= tl; const sx = ny * tz - nz * ty, sy = nz * tx - nx * tz, sz = nx * ty - ny * tx, k = 1 / (TILE[m.L] * m.s), uo = this.uo, vo = this.vo, e = ao2 === undefined ? ao : ao2;
    const i = this.v(ax, ay, az, nx, ny, nz, code, (ax * tx + ay * ty + az * tz) * k + uo, (ax * sx + ay * sy + az * sz) * k + vo, m, ao); this.v(bx, by, bz, nx, ny, nz, code, (bx * tx + by * ty + bz * tz) * k + uo, (bx * sx + by * sy + bz * sz) * k + vo, m, ao); this.v(cx, cy, cz, nx, ny, nz, code, (cx * tx + cy * ty + cz * tz) * k + uo, (cx * sx + cy * sy + cz * sz) * k + vo, m, e); this.v(dx, dy, dz, nx, ny, nz, code, (dx * tx + dy * ty + dz * tz) * k + uo, (dx * sx + dy * sy + dz * sz) * k + vo, m, e); this.t(i, i + 1, i + 2); this.t(i, i + 2, i + 3);
  }
  tri3(a, b, c, m, ao) { this.quad(a, b, c, c, m, ao); }
  // box from corner to corner; bev cuts the edges; skip: string of faces to leave out ("-y")
  box(x0, y0, z0, x1, y1, z1, m, bev, skip) {
    if (x0 > x1) [x0, x1] = [x1, x0]; if (y0 > y1) [y0, y1] = [y1, y0]; if (z0 > z1) [z0, z1] = [z1, z0]; const b = bev ? Math.min(bev, (x1 - x0) * .4, (y1 - y0) * .4, (z1 - z0) * .4) : 0, S = skip || '', X0 = x0 + b, X1 = x1 - b, Y0 = y0 + b, Y1 = y1 - b, Z0 = z0 + b, Z1 = z1 - b;
    if (!S.includes('+x')) this.quad([x1, Y0, Z0], [x1, Y1, Z0], [x1, Y1, Z1], [x1, Y0, Z1], m); if (!S.includes('-x')) this.quad([x0, Y0, Z0], [x0, Y0, Z1], [x0, Y1, Z1], [x0, Y1, Z0], m);
    if (!S.includes('+y')) this.quad([X0, y1, Z0], [X0, y1, Z1], [X1, y1, Z1], [X1, y1, Z0], m); if (!S.includes('-y')) this.quad([X0, y0, Z0], [X1, y0, Z0], [X1, y0, Z1], [X0, y0, Z1], m);
    if (!S.includes('+z')) this.quad([X0, Y0, z1], [X1, Y0, z1], [X1, Y1, z1], [X0, Y1, z1], m); if (!S.includes('-z')) this.quad([X0, Y0, z0], [X0, Y1, z0], [X1, Y1, z0], [X1, Y0, z0], m);
    if (!b) return; const e = (p, q, r, s) => this.quad(p, q, r, s, m), ny = S.includes('-y');
    e([X1, y1, Z0], [X1, y1, Z1], [x1, Y1, Z1], [x1, Y1, Z0]); e([X0, y1, Z1], [X0, y1, Z0], [x0, Y1, Z0], [x0, Y1, Z1]); e([X0, y1, Z0], [X1, y1, Z0], [X1, Y1, z0], [X0, Y1, z0]); e([X1, y1, Z1], [X0, y1, Z1], [X0, Y1, z1], [X1, Y1, z1]);
    if (!ny) { e([x1, Y0, Z0], [x1, Y0, Z1], [X1, y0, Z1], [X1, y0, Z0]); e([x0, Y0, Z1], [x0, Y0, Z0], [X0, y0, Z0], [X0, y0, Z1]); e([X0, Y0, z0], [X1, Y0, z0], [X1, y0, Z0], [X0, y0, Z0]); e([X1, Y0, z1], [X0, Y0, z1], [X0, y0, Z1], [X1, y0, Z1]); }
    e([x1, Y0, Z0], [X1, Y0, z0], [X1, Y1, z0], [x1, Y1, Z0]); e([X1, Y0, z1], [x1, Y0, Z1], [x1, Y1, Z1], [X1, Y1, z1]); e([X0, Y0, z0], [x0, Y0, Z0], [x0, Y1, Z0], [X0, Y1, z0]); e([x0, Y0, Z1], [X0, Y0, z1], [X0, Y1, z1], [x0, Y1, Z1]);
    const c = (a, p, q) => this.tri3(a, p, q, m); c([X1, y1, Z1], [X1, Y1, z1], [x1, Y1, Z1]); c([X1, y1, Z0], [x1, Y1, Z0], [X1, Y1, z0]); c([X0, y1, Z1], [x0, Y1, Z1], [X0, Y1, z1]); c([X0, y1, Z0], [X0, Y1, z0], [x0, Y1, Z0]);
    if (!ny) { c([X1, y0, Z1], [x1, Y0, Z1], [X1, Y0, z1]); c([X1, y0, Z0], [X1, Y0, z0], [x1, Y0, Z0]); c([X0, y0, Z1], [X0, Y0, z1], [x0, Y0, Z1]); c([X0, y0, Z0], [x0, Y0, Z0], [X0, Y0, z0]); }
  }
  // turned part along +z (or the axis named in o.ax): profile of [z, radius] pairs, creases kept sharp
  lathe(prof, seg, m, o) {
    o = o || {}; const ax = o.ax || 'z', F = this.F, G = ax === 'z' ? F : ax === 'y' ? { p: F.p, x: F.z, y: F.x, z: F.y } : { p: F.p, x: F.y, y: F.z, z: F.x }, a0 = o.a0 || 0, a1 = o.a1 === undefined ? TAU : o.a1, k = 1 / (TILE[m.L] * m.s), sg = o.in ? -1 : 1, code = axCodeOf(G.z);
    let along = 0; for (let i = 0; i < prof.length - 1; i++) {
      const [za, ra] = prof[i], [zb, rb] = prof[i + 1], dz = zb - za, dr = rb - ra, l = Math.hypot(dz, dr); if (l < 1e-7) continue; const nr = dz / l * sg, nz = -dr / l * sg, mm = prof[i][2] || m, flat = Math.abs(nz) > .9, cd = flat ? (code < 2 ? 2 : 0) : code; this._room((seg + 1) * 2, seg * 2); const base = this.nv, rm = Math.max(ra, rb) || 1, kk = 1 / (TILE[mm.L] * mm.s);
      for (let j = 0; j <= seg; j++) { const a = a0 + (a1 - a0) * j / seg, c = Math.cos(a), s = Math.sin(a), nx = c * nr, ny = s * nr; const N = [G.x[0] * nx + G.y[0] * ny + G.z[0] * nz, G.x[1] * nx + G.y[1] * ny + G.z[1] * nz, G.x[2] * nx + G.y[2] * ny + G.z[2] * nz];
        for (let e = 0; e < 2; e++) { const r = e ? rb : ra, z = e ? zb : za, x = c * r, y = s * r, u = flat ? x * kk : (along + (e ? l : 0)) * kk, v = flat ? y * kk : a * rm * kk; this.v(G.p[0] + G.x[0] * x + G.y[0] * y + G.z[0] * z, G.p[1] + G.x[1] * x + G.y[1] * y + G.z[1] * z, G.p[2] + G.x[2] * x + G.y[2] * y + G.z[2] * z, N[0], N[1], N[2], cd, u + this.uo, v + this.vo, mm, o.ao); } }
      for (let j = 0; j < seg; j++) { const a = base + j * 2; if (sg > 0) { this.t(a, a + 2, a + 3); this.t(a, a + 3, a + 1); } else { this.t(a, a + 3, a + 2); this.t(a, a + 1, a + 3); } } along += l;
    }
  }
  cyl(r, z0, z1, seg, m, o) { o = o || {}; const b = o.b || 0, r1 = o.r1 === undefined ? r : o.r1, p = b ? [[z0, 0], [z0, r - b], [z0 + b, r], [z1 - b, r1], [z1, r1 - b], [z1, 0]] : [[z0, 0], [z0, r], [z1, r1], [z1, 0]]; if (o.open) { p.shift(); p.pop(); } this.lathe(p, seg, m, o); }
  tube(pts, r, seg, m, ao) { // smooth pipe through points
    const n = pts.length, k = 1 / (TILE[m.L] * m.s); let x = null, along = 0; this._room(n * (seg + 1), (n - 1) * seg * 2); const base = this.nv, F = this.F;
    for (let i = 0; i < n; i++) { const d = V.norm(V.sub(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)])); if (!x) x = V.norm(V.cross(Math.abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0], d)); else x = V.norm(V.mad(x, d, -V.dot(x, d))); const y = V.cross(d, x), D = fdir(F, d), code = axCodeOf(D); if (i) along += V.dist(pts[i], pts[i - 1]);
      for (let j = 0; j <= seg; j++) { const a = j / seg * TAU, c = Math.cos(a), s = Math.sin(a), nn = V.add(V.scl(x, c), V.scl(y, s)), P = fpv(F, V.mad(pts[i], nn, r)), N = fdir(F, nn); this.v(P[0], P[1], P[2], N[0], N[1], N[2], code, along * k + this.uo, a * r * k + this.vo, m, ao); } }
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < seg; j++) { const a = base + i * (seg + 1) + j, b = a + seg + 1; this.t(a, a + 1, b + 1); this.t(a, b + 1, b); }
  }
  // straight square beam between two points
  beam(a, b, w, h, m) { const L = V.dist(a, b); if (L < .01) return; this.sub(lookF(a, V.sub(b, a), Math.abs(V.norm(V.sub(b, a))[1]) > .95 ? [0, 0, 1] : [0, 1, 0]), () => this.box(-w / 2, -h / 2, 0, w / 2, h / 2, L, m)); }
  // lattice girder
  truss(a, b, w, t, m, step) { const L = V.dist(a, b), n = Math.max(1, Math.round(L / (step || w * 1.1))), h = w / 2; this.sub(lookF(a, V.sub(b, a), Math.abs(V.norm(V.sub(b, a))[1]) > .95 ? [0, 0, 1] : [0, 1, 0]), () => { const c = [[-h, -h], [h, -h], [h, h], [-h, h]]; for (const [x, y] of c) this.box(x - t / 2, y - t / 2, 0, x + t / 2, y + t / 2, L, m); for (let i = 0; i <= n; i++) { const z = L * i / n; for (let k = 0; k < 4; k++) { const p = c[k], q = c[(k + 1) % 4]; this.beam([p[0], p[1], z], [q[0], q[1], z], t * .7, t * .7, m); if (i < n) { const z2 = L * (i + 1) / n, f = (i + k) & 1; this.beam([p[0], p[1], f ? z : z2], [q[0], q[1], f ? z2 : z], t * .55, t * .55, m); } } } }); }
  light(p, c, s, blink) { this.lights.push([fpv(this.F, p), c, s, blink || 0]); }
  // painted sign: centre, direction of reading, outward, letter height, colour factor
  mark(name, p, dir, out, h, c, w) { const S = SIGNS[name]; if (!S) return; const F = this.F; this.marks.push([name, fpv(F, p), V.norm(fdir(F, dir)), V.norm(fdir(F, out)), h, c, w || h * S[4], this.sec]); }
  finish() {
    const n = this.nt, ns = Math.max(1, ...Array.from({ length: 1 }, () => { let m = 0; for (let i = 0; i < n; i++) if (this.ts[i] > m) m = this.ts[i]; return m + 1; })), cnt = new Uint32Array(ns + 1); for (let i = 0; i < n; i++) cnt[this.ts[i] + 1]++; for (let i = 0; i < ns; i++) cnt[i + 1] += cnt[i];
    const at = cnt.slice(), idx = this.nv < 65536 ? new Uint16Array(n * 3) : new Uint32Array(n * 3); for (let i = 0; i < n; i++) { const o = at[this.ts[i]]++ * 3; idx[o] = this.tri[i * 3]; idx[o + 1] = this.tri[i * 3 + 1]; idx[o + 2] = this.tri[i * 3 + 2]; }
    const m = makeMesh(new Uint8Array(this.buf, 0, this.nv * VST), idx); m.secs = []; for (let i = 0; i < ns; i++) m.secs.push([cnt[i] * 3, (cnt[i + 1] - cnt[i]) * 3]); m.lights = this.lights; m.verts = this.nv; if (this.marks.length) m.marks = markMesh(this.marks); return m;
  }
}
function axCodeOf(d) { const x = Math.abs(d[0]), y = Math.abs(d[1]), z = Math.abs(d[2]); return z >= x && z >= y ? (d[2] >= 0 ? 0 : 1) : x >= y ? (d[0] >= 0 ? 2 : 3) : d[1] >= 0 ? 4 : 5; }
function markMesh(list) { // same vertex layout; uv = atlas, colour = multiplier / 8
  const b = new MB(list.length * 4 + 4), secs = {}; for (const [name, p, T, N, h, c, w, sec] of list) { const S = SIGNS[name], B = V.cross(N, T), P = V.mad(p, N, .07), hw = w / 2, hh = h / 2, q = [[-1, -1, 0, 1], [1, -1, 2, 1], [1, 1, 2, 3], [-1, 1, 0, 3]], m = { c: [c[0] / 8, c[1] / 8, c[2] / 8], ao: 1, L: 0, glow: 0, sh: 0, fl: 0 }; b._room(4, 2); b.sec = sec; const i = b.nv; for (const [x, y, uu, vv] of q) { const X = V.add(P, V.add(V.scl(T, x * hw), V.scl(B, y * hh))); b.v(X[0], X[1], X[2], N[0], N[1], N[2], 0, S[uu], S[vv], m, 1); } b.t(i, i + 1, i + 2); b.t(i, i + 2, i + 3); }
  return b.finish();
}

// ---------- skins ----------
// A skin covers the four-cornered patch A-B-C-D (u along A-B, v along A-D) with real geometry that sticks out along the outward normal.
// st: { bands:[[weight, kind]...] } stacks strips across the shorter "height" direction, or { kind } for one kind all over.
class Skin {
  constructor(mb, A, B, C, D, out) {
    if (V.dot(V.cross(V.sub(B, A), V.sub(D, A)), out) < 0) { const t = B; B = D; D = t; } this.m = mb; this.A = A; this.B = B; this.C = C; this.D = D; const U = V.add(V.sub(B, A), V.sub(C, D)), W = V.add(V.sub(D, A), V.sub(C, B)); this.lu = V.len(U) / 2; this.lv = V.len(W) / 2; this.U = V.norm(U); this.N = V.norm(V.cross(U, W)); this.V = V.cross(this.N, this.U);
    const zu = Math.abs(fdir(mb.F, this.U)[2]), zv = Math.abs(fdir(mb.F, this.V)[2]), yu = Math.abs(fdir(mb.F, this.U)[1]), yv = Math.abs(fdir(mb.F, this.V)[1]); this.longU = Math.abs(zu - zv) > .2 ? zu > zv : yu < yv; const hd = fdir(mb.F, this.longU ? this.V : this.U); this.flipH = Math.abs(hd[1]) > .3 ? hd[1] < 0 : hd[0] < 0; this.L = this.longU ? this.lu : this.lv; this.H = this.longU ? this.lv : this.lu;
  }
  // length/height coordinates (height always runs bottom to top, or port to starboard) to patch coordinates
  q(l0, h0, l1, h1) { if (this.flipH) { const t = 1 - h0; h0 = 1 - h1; h1 = t; } return this.longU ? [l0, h0, l1, h1] : [h0, l0, h1, l1]; }
  p(u, v, h) { const A = this.A, B = this.B, C = this.C, D = this.D, a = (1 - u) * (1 - v), b = u * (1 - v), c = u * v, d = (1 - u) * v, N = this.N; return [A[0] * a + B[0] * b + C[0] * c + D[0] * d + N[0] * h, A[1] * a + B[1] * b + C[1] * c + D[1] * d + N[1] * h, A[2] * a + B[2] * b + C[2] * c + D[2] * d + N[2] * h]; }
  ring(u0, v0, u1, v1, i, h) { const a = i / this.lu, b = i / this.lv; return [this.p(u0 + a, v0 + b, h), this.p(u1 - a, v0 + b, h), this.p(u1 - a, v1 - b, h), this.p(u0 + a, v1 - b, h)]; }
  flat(u0, v0, u1, v1, h, m, ao) { const r = this.ring(u0, v0, u1, v1, 0, h); this.m.quad(r[0], r[1], r[2], r[3], m, ao); }
  walls(L, H, m, a, b, inw) { for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; if (inw) this.m.quad(L[j], L[i], H[i], H[j], m, a, b); else this.m.quad(L[i], L[j], H[j], H[i], m, a, b); } }
  // raised plate with a cut edge
  plate(u0, v0, u1, v1, h, gap, bev, m) { const mb = this.m, w = (u1 - u0) * this.lu, d = (v1 - v0) * this.lv, g = Math.min(gap, w * .2, d * .2) / 2, b = mb.lod ? 0 : Math.min(bev, (Math.min(w, d) - g * 2) * .25); mb.jit(); const top = this.ring(u0, v0, u1, v1, g + b, h), low = this.ring(u0, v0, u1, v1, g, h - b), bot = this.ring(u0, v0, u1, v1, g, -.35); mb.quad(top[0], top[1], top[2], top[3], m); if (b > .02) this.walls(low, top, m); this.walls(bot, b > .02 ? low : top, m, .42, .9); }
  part(u, v, h, fn) { const z = this.longU ? this.U : this.V, y = this.N, x = V.cross(y, z); this.m.sub({ p: this.p(u, v, h || 0), x, y, z }, fn); }
}

// Random rectangles over a unit square: long side first, sizes in metres
function cells(r, lu, lv, lo, hi, cb, u0, v0, u1, v1, d) {
  if (u0 === undefined) { u0 = v0 = 0; u1 = v1 = 1; d = 0; } const w = (u1 - u0) * lu, h = (v1 - v0) * lv, big = Math.max(w, h); if (d > 12 || big < lo * 1.3 || (big < hi && r() < .55)) { cb(u0, v0, u1, v1, w, h); return; }
  const k = r.pick([.5, .5, .38, .62, .3, .7]); if (w > h) { const q = u0 + (u1 - u0) * k; cells(r, lu, lv, lo, hi, cb, u0, v0, q, v1, d + 1); cells(r, lu, lv, lo, hi, cb, q, v0, u1, v1, d + 1); } else { const q = v0 + (v1 - v0) * k; cells(r, lu, lv, lo, hi, cb, u0, v0, u1, q, d + 1); cells(r, lu, lv, lo, hi, cb, u0, q, u1, v1, d + 1); }
}

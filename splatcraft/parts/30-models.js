/* =========================================================================
   Shapes made by code. MB builds solid parts, LB collects leaf sprays; a model
   has solid parts and leaves for near, middle and far.
   ========================================================================= */
const F_GLOW = 16, F_SWAY = 32;
class MB {
  constructor() { this.v = []; this.i = []; }
  get n() { return this.v.length / 13; }
  vert(p, n, c, u, v, t, a) { this.v.push(p[0], p[1], p[2], n[0], n[1], n[2], c[0], c[1], c[2], a === undefined ? 1 : a, u, v, t || 0); return this.n - 1; }
  tri(a, b, c) { this.i.push(a, b, c); }
  quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  /* a round limb through a list of points {p, r, c?}; grain runs along it */
  tube(P, sides, col, t, o) {
    o = o || {}; const us = o.us || 1.1; let v = o.v0 || 0, pu = null; const rows = [];
    for (let k = 0; k < P.length; k++) {
      const a = P[Math.max(0, k - 1)].p, b = P[Math.min(P.length - 1, k + 1)].p, d = vnorm(vsub(b, a)); let u = pu ? vsub(pu, vmul(d, vdot(pu, d))) : (Math.abs(d[1]) < .9 ? vcross([0, 1, 0], d) : vcross([1, 0, 0], d)); u = vnorm(u); pu = u; const w = vcross(d, u); if (k) v += vdist(P[k].p, P[k - 1].p); const row = [];
      const dr = k ? (P[k].r - P[k - 1].r) / Math.max(.01, vdist(P[k].p, P[k - 1].p)) : 0;
      for (let s = 0; s <= sides; s++) { const an = s / sides * TAU, c = Math.cos(an), q = Math.sin(an), n = vnorm(vadd(vadd(vmul(u, c), vmul(w, q)), vmul(d, -dr))), rr = P[k].r * (o.rib ? 1 + o.rib * Math.cos(an * o.ribs) : 1), cc = typeof col === 'function' ? col(k / (P.length - 1), an, P[k].p) : P[k].c || col; row.push(this.vert(vadd(P[k].p, vadd(vmul(u, c * rr), vmul(w, q * rr))), n, cc, s / sides * Math.max(.25, P[0].r * TAU) * us, v * us * .5, t, o.a)); }
      rows.push(row);
    }
    for (let k = 1; k < rows.length; k++) for (let s = 0; s < sides; s++) this.quad(rows[k - 1][s], rows[k - 1][s + 1], rows[k][s + 1], rows[k][s]);
    for (const e of [0, P.length - 1]) { if ((e ? o.cap1 : o.cap0) === false) continue; const d = e ? vnorm(vsub(P[e].p, P[e - 1].p)) : vnorm(vsub(P[0].p, P[1].p)), cc = o.capc || (typeof col === 'function' ? col(e ? 1 : 0, 0, P[e].p) : P[e].c || col), m = this.vert(P[e].p, d, cc, .5, .5, o.capt === undefined ? t : o.capt, o.a), ring = []; for (let s = 0; s < sides; s++) { const q = rows[e][s] * 13; ring.push(this.vert([this.v[q], this.v[q + 1], this.v[q + 2]], d, cc, .5 + Math.cos(s / sides * TAU) * .2, .5 + Math.sin(s / sides * TAU) * .2, o.capt === undefined ? t : o.capt, o.a)); } for (let s = 0; s < sides; s++) if (e) this.tri(m, ring[s], ring[(s + 1) % sides]); else this.tri(m, ring[(s + 1) % sides], ring[s]); }
    return this;
  }
  /* a box; g = axis the grain follows (0 x, 1 y, 2 z); b = chamfer */
  box(x0, y0, z0, x1, y1, z1, col, t, g, o) {
    o = o || {}; const us = o.us || .5, ou = o.ou === undefined ? (x0 * 1.7 + y0 * 2.3 + z0 * 3.1) : o.ou, b = Math.min(o.b === undefined ? .012 : o.b, (x1 - x0) * .45, (y1 - y0) * .45, (z1 - z0) * .45), lo = [x0, y0, z0], hi = [x1, y1, z1]; g = g || 0;
    for (let ax = 0; ax < 3; ax++) for (const s of [0, 1]) {
      const u = (ax + 1) % 3, v = (ax + 2) % 3, n = [0, 0, 0]; n[ax] = s ? 1 : -1; const q = [];
      for (const [a, c] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const p = [0, 0, 0]; p[ax] = s ? hi[ax] : lo[ax]; p[u] = a ? hi[u] - b : lo[u] + b; p[v] = c ? hi[v] - b : lo[v] + b; const across = u === g ? v : u, along = u === g ? u : v === g ? v : u; q.push(this.vert(p, n, typeof col === 'function' ? col(p, n) : col, (p[across === along ? v : across] + ou) * us, (p[along] + ou * .37) * us, t, o.a)); }
      if (s) this.quad(q[0], q[1], q[2], q[3]); else this.quad(q[3], q[2], q[1], q[0]);
    }
    if (b > 0) for (let ax = 0; ax < 3; ax++) { const u = (ax + 1) % 3, v = (ax + 2) % 3; for (const a of [0, 1]) for (const c of [0, 1]) { const n = [0, 0, 0]; n[u] = a ? .707 : -.707; n[v] = c ? .707 : -.707; const q = []; for (const [e, f] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const p = [0, 0, 0]; p[ax] = e ? hi[ax] - b : lo[ax] + b; p[u] = a ? hi[u] - (f ? 0 : b) : lo[u] + (f ? 0 : b); p[v] = c ? hi[v] - (f ? b : 0) : lo[v] + (f ? b : 0); q.push(this.vert(p, n, typeof col === 'function' ? col(p, n) : col, (p[u] + p[v] + ou) * us, p[ax] * us, t, o.a)); } if (a === c) this.quad(q[3], q[2], q[1], q[0]); else this.quad(q[0], q[1], q[2], q[3]); } }
    return this;
  }
  /* turned shape: profile of [radius, height] from bottom to top */
  lathe(P, sides, col, t, o) {
    o = o || {}; const rows = []; let v = 0;
    for (let k = 0; k < P.length; k++) { if (k) v += hyp2(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1]); const a = P[Math.max(0, k - 1)], b = P[Math.min(P.length - 1, k + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = hyp2(dx, dy) || 1, row = []; for (let s = 0; s <= sides; s++) { const an = s / sides * TAU, c = Math.cos(an), q = Math.sin(an), w = o.wob ? 1 + o.wob * Math.sin(an * 3 + P[k][1] * 4) + o.wob * .7 * Math.sin(an * 5 - P[k][1] * 7) : 1; row.push(this.vert([P[k][0] * c * w, P[k][1], P[k][0] * q * w], [c * dy / l, -dx / l, q * dy / l], typeof col === 'function' ? col(k / (P.length - 1), an) : col, s / sides * (o.u || 1), v * (o.us || 1), t, o.a)); } rows.push(row); }
    for (let k = 1; k < P.length; k++) for (let s = 0; s < sides; s++) this.quad(rows[k - 1][s], rows[k][s], rows[k][s + 1], rows[k - 1][s + 1]); return this;
  }
  /* a lump of stone: a ball pushed in and out, flat-cut when f > 0 */
  lump(c, r, seed, rough, col, t, o) {
    o = o || {}; const N = o.n || 8, rnd = mulberry32(seed), cut = []; for (let k = 0; k < (o.cuts || 0); k++) { const d = vnorm([rnd() - .5, rnd() - .5, rnd() - .5]); cut.push([d, .62 + rnd() * .26]); } const ns = seed * 7.13, G = []; const pt = (a, b) => { let d = [Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a)], q = 1 + rough * (Math.sin(d[0] * 3.1 + ns) * Math.sin(d[1] * 2.7 + ns * 1.3) + .6 * Math.sin(d[2] * 5.3 + ns * .7 + d[0] * 3)); for (const [n, h] of cut) { const e = vdot(d, n) * q; if (e > h) q *= h / e; } return [c[0] + d[0] * r[0] * q, c[1] + d[1] * r[1] * q, c[2] + d[2] * r[2] * q]; };
    for (let j = 0; j <= N; j++) { const row = []; for (let i = 0; i <= N * 2; i++) { const a = i / (N * 2) * TAU, b = clamp(j / N, .001, .999) * PI, p = pt(a, b), e = .05, pa = pt(a + e, b), pb = pt(a, Math.min(b + e, 3.14)), n = vnorm(vcross(vsub(pa, p), vsub(pb, p))); const nn = vdot(n, vsub(p, c)) < 0 ? vmul(n, -1) : n, us = o.us || .5; row.push(this.vert(p, nn, typeof col === 'function' ? col(p, nn) : col, i / (N * 2) * TAU * Math.max(r[0], r[2]) * us, b * r[1] * us, t, o.a)); } G.push(row); }
    for (let j = 1; j <= N; j++) for (let i = 0; i < N * 2; i++) this.quad(G[j - 1][i], G[j - 1][i + 1], G[j][i + 1], G[j][i]); return this;
  }
  /* a crystal or a blade: ring of points drawn out to a tip */
  spike(p, d, r, l, sides, col, t, o) { o = o || {}; const [u, w] = frameOf(d), dd = vnorm(d), a = [], b = [], m = o.mid === undefined ? .72 : o.mid, tip = vadd(p, vmul(dd, l)); for (let s = 0; s < sides; s++) { const an = s / sides * TAU + (o.tw || 0), q = vadd(vmul(u, Math.cos(an)), vmul(w, Math.sin(an))); a.push(vadd(p, vmul(q, r))); b.push(vadd(vadd(p, vmul(q, r * (o.r2 || .92))), vmul(dd, l * m))); } for (let s = 0; s < sides; s++) { const e = (s + 1) % sides, n = vnorm(vcross(vsub(a[e], a[s]), vsub(b[s], a[s]))), n2 = vnorm(vcross(vsub(b[e], b[s]), vsub(tip, b[s]))), sg = vdot(n, vsub(a[s], p)) < 0 ? -1 : 1, c = typeof col === 'function' ? col(0) : col, c2 = typeof col === 'function' ? col(1) : col; const q = [this.vert(a[s], vmul(n, sg), c, 0, 0, t, o.a), this.vert(a[e], vmul(n, sg), c, r, 0, t, o.a), this.vert(b[e], vmul(n, sg), c2, r, l * m, t, o.a), this.vert(b[s], vmul(n, sg), c2, 0, l * m, t, o.a)]; if (sg > 0) this.quad(...q); else this.quad(q[3], q[2], q[1], q[0]); const z = [this.vert(b[s], vmul(n2, sg), c2, 0, l * m, t, o.a), this.vert(b[e], vmul(n2, sg), c2, r, l * m, t, o.a), this.vert(tip, vmul(n2, sg), c2, r / 2, l, t, o.a)]; if (sg > 0) this.tri(...z); else this.tri(z[2], z[1], z[0]); } return this; }
  /* put a copy of another builder in place */
  add(o, m) { const b = this.n; for (let i = 0; i < o.v.length; i += 13) { const p = m ? M4.pt(m, o.v.slice(i, i + 3)) : o.v.slice(i, i + 3), n = m ? vnorm(M4.dir(m, o.v.slice(i + 3, i + 6))) : o.v.slice(i + 3, i + 6); this.v.push(p[0], p[1], p[2], n[0], n[1], n[2], ...o.v.slice(i + 6, i + 13)); } for (const k of o.i) this.i.push(k + b); return this; }
  move(m) { for (let i = 0; i < this.v.length; i += 13) { const p = M4.pt(m, this.v.slice(i, i + 3)), n = vnorm(M4.dir(m, this.v.slice(i + 3, i + 6))); for (let k = 0; k < 3; k++) { this.v[i + k] = p[k]; this.v[i + 3 + k] = n[k]; } } return this; }
  pack() { const n = this.n, b = new ArrayBuffer(n * 28), f = new Float32Array(b), s = new Int8Array(b), u = new Uint8Array(b); for (let k = 0; k < n; k++) { const q = k * 13, v = this.v; f[k * 7] = v[q]; f[k * 7 + 1] = v[q + 1]; f[k * 7 + 2] = v[q + 2]; for (let e = 0; e < 3; e++) s[k * 28 + 12 + e] = clamp(v[q + 3 + e], -1, 1) * 127; s[k * 28 + 15] = v[q + 12]; for (let e = 0; e < 4; e++) u[k * 28 + 16 + e] = b255(v[q + 6 + e]); f[k * 7 + 5] = v[q + 10]; f[k * 7 + 6] = v[q + 11]; } return { vb: b, ib: n < 65536 ? new Uint16Array(this.i) : new Uint32Array(this.i), n: this.i.length, big: n >= 65536 }; }
  bounds() { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < this.v.length; i += 13) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], this.v[i + k]); hi[k] = Math.max(hi[k], this.v[i + k]); } return [lo, hi]; }
}
class LB {
  constructor() { this.a = []; }
  put(p, n, c, shade, size, layer, turn, stiff) { this.a.push([p, n, c, shade, size, layer, turn, stiff === undefined ? 1 : stiff]); return this; }
  pack(list) { list = list || this.a; const n = list.length, b = new ArrayBuffer(n * 4 * 24), f = new Float32Array(b), s = new Int8Array(b), u = new Uint8Array(b), ib = n * 4 < 65536 ? new Uint16Array(n * 6) : new Uint32Array(n * 6); for (let k = 0; k < n; k++) { const [p, nn, c, sh, sz, ly, tr, st] = list[k], l = vnorm(nn); for (let q = 0; q < 4; q++) { const i = k * 4 + q; f[i * 6] = p[0]; f[i * 6 + 1] = p[1]; f[i * 6 + 2] = p[2]; for (let e = 0; e < 3; e++) { s[i * 24 + 12 + e] = l[e] * 127; u[i * 24 + 16 + e] = b255(c[e]); } u[i * 24 + 19] = b255(sh); u[i * 24 + 20] = b255(sz / 2); u[i * 24 + 21] = ly; u[i * 24 + 22] = (fract(tr) * 255) | 0; u[i * 24 + 23] = b255(st); } const q = k * 4; ib.set([q, q + 1, q + 3, q, q + 3, q + 2], k * 6); } return { vb: b, ib, n: n * 6, big: n * 4 >= 65536 }; }
}

/* ---- trees ---- */
function leafBlob(L, c, r, n, col, layer, size, rnd, crown) {
  for (let k = 0; k < n; k++) { let d; do { d = [rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1]; } while (vlen(d) > 1 || vlen(d) < .25); const e = vlen(d), p = [c[0] + d[0] * r[0], c[1] + d[1] * r[1], c[2] + d[2] * r[2]], out = vnorm(vadd(vmul(vnorm(d), .6), vmul(vnorm(vsub(p, crown)), .8))); const hi = clamp((p[1] - crown[1]) / 3, -1, 1), q = .84 + rnd() * .34; L.put(p, [out[0], out[1] + .25, out[2]], [col[0] * q * (1 + hi * .16), col[1] * q * (1 + hi * .10), col[2] * q], clamp(.35 + e * .55 + hi * .12, 0, 1), size * (.8 + rnd() * .45), layer, rnd()); }
}
function limb(rnd, p, d, len, r0, r1, bend, up, n) { const P = [{ p, r: r0 }]; let q = p, a = vnorm(d); for (let k = 1; k <= n; k++) { a = vnorm([a[0] + (rnd() - .5) * bend, a[1] + (rnd() - .5) * bend + up, a[2] + (rnd() - .5) * bend]); q = vadd(q, vmul(a, len / n)); P.push({ p: q, r: lerp(r0, r1, k / n) }); } return P; }
const LEAFC = { oak: [.315, .425, .175], birch: [.45, .54, .22], pine: [.205, .325, .205], willow: [.41, .49, .235], juniper: [.29, .385, .27] };
function makeTree(kind, seed) {
  const rnd = mulberry32(seed * 977 + kind * 31), T = new MB(), L = new LB(), R = (a, b) => a + rnd() * (b - a), bark = [.345, .29, .235];
  const root = (r, n, c) => { for (let k = 0; k < n; k++) { const a = k / n * TAU + rnd(), d = [Math.cos(a), 0, Math.sin(a)]; T.tube([{ p: [d[0] * r * .35, r * 1.3, d[2] * r * .35], r: r * .42 }, { p: [d[0] * r * 1.1, r * .3, d[2] * r * 1.1], r: r * .32 }, { p: [d[0] * r * 2.1, -r * .5, d[2] * r * 2.1], r: r * .12 }], 6, c, TX.BARK); } };
  let H = 0; const collar = b => { b[0].r *= 1.35; return b; };                      // a branch is thicker where it leaves the trunk, or it looks stuck on
  if (kind === PR.OAK) {
    H = R(5.6, 7.2); const tr = limb(rnd, [0, -.3, 0], [R(-.1, .1), 1, R(-.1, .1)], H * .62, .36, .20, .28, .03, 6); T.tube(tr, 9, bark, TX.BARK); root(.36, 5, bark); const crown = [tr[6].p[0], H * .78, tr[6].p[2]];
    const nb = 6; for (let k = 0; k < nb; k++) { const at = tr[3 + (k % 4)], a = k / nb * TAU + R(-.4, .4), up = R(.25, .85), b = limb(rnd, at.p, [Math.cos(a), up, Math.sin(a)], R(1.9, 2.9), at.r * .55, .05, .5, .06, 4); T.tube(collar(b), 6, bark, TX.BARK, { cap0: false }); for (const e of [b[4], b[3]]) { const c = vadd(e.p, [0, .25, 0]); leafBlob(L, c, [R(1.0, 1.35), R(.75, 1.0), R(1.0, 1.35)], 27, LEAFC.oak, LF.OAK, R(.50, .62), rnd, crown); } }
    leafBlob(L, [crown[0], crown[1] + .8, crown[2]], [1.7, 1.15, 1.7], 62, LEAFC.oak, LF.OAK, .6, rnd, crown);
  } else if (kind === PR.BIRCH) {
    H = R(6.6, 8.8); const wh = t => t < .09 ? [.30, .27, .24] : t > .8 ? [.62, .56, .50] : [.80, .78, .74]; const tr = limb(rnd, [0, -.3, 0], [R(-.08, .08), 1, R(-.08, .08)], H, .19, .045, .14, .02, 12); T.tube(tr, 9, wh, TX.BIRCH, { us: 1.0 }); const crown = [tr[8].p[0], H * .70, tr[8].p[2]];
    for (let k = 0; k < 11; k++) { const at = tr[4 + Math.floor(k * .72)], a = k * 2.4 + R(-.3, .3), b = limb(rnd, at.p, [Math.cos(a), R(.5, 1), Math.sin(a)], R(1.0, 1.7) * (1.15 - k * .05), at.r * .4, .015, .4, -.05, 3); T.tube(collar(b), 5, t => t < .05 ? [.78, .75, .70] : [.42, .37, .33], TX.BARK, { cap0: false }); leafBlob(L, b[3].p, [.72, .62, .72], 19, LEAFC.birch, LF.BIRCH, .43, rnd, crown); } leafBlob(L, tr[12].p, [.6, .8, .6], 20, LEAFC.birch, LF.BIRCH, .42, rnd, crown);
  } else if (kind === PR.PINE) {
    H = R(8.5, 13); const tr = limb(rnd, [0, -.3, 0], [0, 1, 0], H, .30, .03, .05, .02, 10); T.tube(tr, 8, [.33, .265, .215], TX.BARK); root(.28, 4, [.33, .265, .215]); const at = y => { const f = clamp((y + .3) / H * 10, 0, 9.99), k = f | 0; return vlerp(tr[k].p, tr[k + 1].p, f - k); };
    const n = Math.round(H * 2.3); for (let k = 0; k < n; k++) { const q = k / n, y = lerp(H * .16, H - .25, q), rr = (1 - Math.pow(q, 1.25)) * H * .215 + .18, c = at(y), nb = q < .85 ? 5 : 3; for (let j = 0; j < nb; j++) { const a = k * 2.1 + j / nb * TAU + R(-.25, .25), e = [Math.cos(a), 0, Math.sin(a)], tip = [c[0] + e[0] * rr, y - rr * .34 + R(-.1, .1), c[2] + e[2] * rr]; if (j < 3 && q < .8) T.tube([{ p: c, r: .035 }, { p: vlerp(c, tip, .85), r: .012 }], 4, [.30, .24, .19], TX.BARK, { cap0: false, cap1: false }); for (const f of rr > 1.3 ? [.42, .78, 1.04] : rr > .6 ? [.55, 1] : [.8]) { const p = vlerp(c, tip, f), w = .85 + rnd() * .3, l = .84 + f * .3; L.put(p, [e[0] * .7, .75, e[2] * .7], [LEAFC.pine[0] * w * l, LEAFC.pine[1] * w * l, LEAFC.pine[2] * w * l], .35 + f * .5, (.42 + rr * .13) * R(.85, 1.15), LF.PINE, rnd(), .6); } } }
  } else if (kind === PR.WILLOW) {
    H = R(5.4, 6.6); const c = [.31, .26, .20], tr = limb(rnd, [0, -.4, 0], [R(-.2, .2), 1, R(-.2, .2)], H * .52, .46, .30, .4, 0, 5); T.tube(tr, 9, c, TX.BARK); root(.46, 7, c); const crown = [tr[5].p[0], H * .8, tr[5].p[2]];
    for (let k = 0; k < 8; k++) { const a = k / 8 * TAU + R(-.3, .3), b = limb(rnd, tr[4 + (k & 1)].p, [Math.cos(a), R(.7, 1.2), Math.sin(a)], R(2.4, 3.4), .15, .04, .45, -.10, 5); T.tube(collar(b), 6, c, TX.BARK, { cap0: false }); for (let j = 2; j <= 5; j++) { leafBlob(L, vadd(b[j].p, [0, .2, 0]), [.7, .45, .7], 7, LEAFC.willow, LF.BIRCH, .5, rnd, crown); for (let q = 0; q < (j > 3 ? 5 : 3); q++) { const p = vadd(b[j].p, [R(-.8, .8), R(-.1, .3), R(-.8, .8)]), l = R(.42, .78), w = .78 + rnd() * .5, nz = 1 + Math.floor(rnd() * 2.6); for (let z = 0; z < nz; z++) L.put([p[0] + R(-.1, .1), p[1] - l * (.8 + z * 1.55), p[2] + R(-.1, .1)], [p[0] - crown[0], .7, p[2] - crown[2]], [LEAFC.willow[0] * w, LEAFC.willow[1] * w, LEAFC.willow[2] * w], .84 - z * .14, l, LF.WILLOW, rnd(), 1); } } }
  } else if (kind === PR.DEADTREE) {
    H = R(3.6, 5.4); const c = [.45, .40, .35], tr = limb(rnd, [0, -.3, 0], [R(-.3, .3), 1, R(-.3, .3)], H, .24, .05, .5, 0, 7); T.tube(tr, 8, c, TX.BARK); root(.24, 5, c); for (let k = 0; k < 7; k++) { const at = tr[2 + (k % 5)], a = k * 2.3, b = limb(rnd, at.p, [Math.cos(a), R(.2, 1), Math.sin(a)], R(.9, 2), at.r * .5, .015, .8, .05, 4); T.tube(collar(b), 5, c, TX.BARK, { cap0: false }); if (rnd() < .7) T.tube(limb(rnd, b[2].p, [Math.cos(a + 1), .6, Math.sin(a + 1)], .8, .03, .01, .8, 0, 3), 4, c, TX.BARK, { cap0: false }); }
  } else {
    H = R(2.6, 3.8); const c = [.44, .33, .25], tr = limb(rnd, [0, -.3, 0], [R(-.4, .4), 1, R(-.4, .4)], H * .8, .22, .08, .8, 0, 6); T.tube(tr, 7, c, TX.BARK); root(.22, 5, c); const crown = [tr[6].p[0], H * .8, tr[6].p[2]]; for (let k = 0; k < 6; k++) { const at = tr[2 + (k % 5)], a = k * 2.3, b = limb(rnd, at.p, [Math.cos(a), R(.3, 1), Math.sin(a)], R(.8, 1.5), at.r * .5, .03, .8, .05, 3); T.tube(collar(b), 5, c, TX.BARK, { cap0: false }); leafBlob(L, b[3].p, [.72, .42, .72], 17, LEAFC.juniper, LF.PINE, .40, rnd, crown); }
  }
  /* thinner and thinner crowns for further away: fewer sprays, each bigger */
  const sh = L.a.slice(); for (let i = sh.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [sh[i], sh[j]] = [sh[j], sh[i]]; } const pick = (f, g) => sh.slice(0, Math.max(4, Math.round(sh.length * f))).map(a => { const b = a.slice(); b[4] = Math.min(1.98, a[4] * g); return b; });
  const T2 = new MB(); { const p = kind === PR.PINE ? .28 : kind === PR.BIRCH ? .15 : .3, c = kind === PR.BIRCH ? [.70, .67, .62] : bark; T2.tube([{ p: [0, -.8, 0], r: p }, { p: [0, H * (kind === PR.PINE ? .9 : .7), 0], r: p * .35 }], 5, c, TX.BARK, { cap0: false, cap1: false }); }
  return { H, solid: [T, T, T2, T2], leaves: L.a.length ? [L.a, pick(.42, 1.45), pick(.13, 2.35), pick(.045, 3.6)] : [null, null, null, null], T, L };
}

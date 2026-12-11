// ---------- models: trees, plants, rocks, props, fish (creatures live in 36-creatures.js) ----------
// Materials (par z): -1 ground, -2 bark (par y = layer), -3 leaf card (par x = occlusion), -4 rock, -7 grass blade,
// -8 sawn timber, -9 wicker, -10 distant range, -11 fish. tint(true) lets the instance colour multiply the vertex colour.
const MESH = {}, TREE = {};
const ell = (b, x, y, z, rx, ry, rz, seg = 12, ring = 9) => { b.push().tr(x, y, z).sc(rx, ry, rz).sph(1, seg, ring).pop(); return b; };
const smooth01 = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const lerpLin = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
function lerpHex(a, b, t) {   // blend two sRGB hex colours, returns hex
  t = clamp(t, 0, 1); const ch = (h, s) => (h >> s) & 255;
  return (Math.round(ch(a, 16) + (ch(b, 16) - ch(a, 16)) * t) << 16) | (Math.round(ch(a, 8) + (ch(b, 8) - ch(a, 8)) * t) << 8) | Math.round(ch(a, 0) + (ch(b, 0) - ch(a, 0)) * t);
}
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const v3add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const v3norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const v3cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
function vnoise3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z); let fx = x - xi, fy = y - yi, fz = z - zi;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); fz = fz * fz * (3 - 2 * fz);
  const h = (i, j, k) => hash2(xi + i + (zi + k) * 157, yi + j + (zi + k) * 113);
  return lerp(lerp(lerp(h(0, 0, 0), h(1, 0, 0), fx), lerp(h(0, 1, 0), h(1, 1, 0), fx), fy), lerp(lerp(h(0, 0, 1), h(1, 0, 1), fx), lerp(h(0, 1, 1), h(1, 1, 1), fx), fy), fz);
}

// ---------- foliage cards ----------
// one textured sprig: centre c, half-axes a (across) and u (up). Normals bulge away from `core` so a crown of
// hundreds of cards lights like one rounded mass.
function leafCard(b, c, a, u, q, core, col, ao) {
  const uv = LEAFUV[q], keep = b.c, kp = b.p;
  b.c = col; b.p = [ao, 0, -3];
  const ids = [[-1, -1, uv[0], uv[3]], [1, -1, uv[2], uv[3]], [1, 1, uv[2], uv[1]], [-1, 1, uv[0], uv[1]]].map(([sx, sy, tu, tv]) => {
    const p = [c[0] + a[0] * sx + u[0] * sy, c[1] + a[1] * sx + u[1] * sy, c[2] + a[2] * sx + u[2] * sy];
    const n = v3norm([p[0] - core[0], (p[1] - core[1]) * 1.15 + 0.35, p[2] - core[2]]);
    return b.vert(p[0], p[1], p[2], n[0], n[1], n[2], tu, tv);
  });
  b.quad(ids[0], ids[1], ids[2], ids[3]);
  b.c = keep; b.p = kp;
}
// a card facing roughly `n`, rolled at random
function sprig(b, p, n, size, q, core, col, ao, rnd) {
  let a = v3norm(v3cross(n, Math.abs(n[1]) > 0.93 ? [1, 0, 0] : [0, 1, 0])), u = v3cross(a, n);
  const r = rnd() * TAU, cr = Math.cos(r), sr = Math.sin(r);
  const a2 = [a[0] * cr + u[0] * sr, a[1] * cr + u[1] * sr, a[2] * cr + u[2] * sr], u2 = [u[0] * cr - a[0] * sr, u[1] * cr - a[1] * sr, u[2] * cr - a[2] * sr];
  leafCard(b, p, [a2[0] * size, a2[1] * size, a2[2] * size], [u2[0] * size, u2[1] * size, u2[2] * size], q, core, col, ao);
}
// crown of sprigs over a lumpy ellipsoid; pal = [shaded, mid, sunlit]
function crown(b, C, R, count, size, q, pal, seed, opts = {}) {
  const rnd = mulberry(seed * 977 + 13), D = hexLin(pal[0]), M = hexLin(pal[1]), L = hexLin(pal[2]);
  for (let k = 0; k < count; k++) {
    const t = (k + 0.5) / count, yv = 1 - t * (opts.under ?? 1.75), rr = Math.sqrt(Math.max(0, 1 - yv * yv)), ang = k * 2.39996 + seed;
    const lump = 0.76 + 0.48 * vnoise(ang * 1.1 + seed * 3.1, yv * 3.1 + seed);
    const depth = (rnd() < (opts.shell ?? 0.68) ? 0.8 + rnd() * 0.24 : 0.3 + rnd() * 0.5) * lump;
    const dir = [Math.cos(ang) * rr, yv, Math.sin(ang) * rr];
    const p = [C[0] + dir[0] * R[0] * depth, C[1] + dir[1] * R[1] * depth, C[2] + dir[2] * R[2] * depth];
    const n = v3norm([dir[0] + (rnd() - 0.5) * 1.3, dir[1] + rnd() * 0.9, dir[2] + (rnd() - 0.5) * 1.3]);
    const h = clamp((p[1] - C[1]) / R[1] * 0.5 + 0.5, 0, 1), tone = clamp(h * 0.62 + depth * 0.4 + (rnd() - 0.5) * 0.45 - 0.1, 0, 1);
    const col = tone < 0.5 ? lerpLin(D, M, tone * 2) : lerpLin(M, L, (tone - 0.5) * 2);
    const ao = clamp(0.2 + 0.85 * smooth01(0.28, 1.0, depth) * (0.5 + 0.5 * h), 0.18, 1);
    sprig(b, p, n, size * (0.75 + rnd() * 0.5), q, C, col, ao, rnd);
  }
}

// ---------- trunks and limbs ----------
function limb(b, a, c, r0, r1, bow = 0.25, seg = 6) {
  const m = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2 + bow * Math.hypot(c[0] - a[0], c[2] - a[2]) * 0.3, (a[2] + c[2]) / 2];
  const L = Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
  b.loft([{ p: a, rx: r0, ry: r0 }, { p: m, rx: (r0 + r1) / 2, ry: (r0 + r1) / 2 }, { p: c, rx: r1, ry: r1 }], seg, { uv: (i, k) => [k, i * L * 0.25] });
}
function trunk(b, rings, seg) { b.loft(rings.map(([x, y, z, r]) => ({ p: [x, y, z], rx: r, ry: r })), seg, { uv: (i, k) => [k * 2, rings[i][1] * 0.45], shape: (i, a) => i < 2 ? 1 + 0.16 * Math.max(0, Math.sin(a * 5 + i)) : 1 }); }
function roots(b, r, seed) { for (let k = 0; k < 5; k++) { const a = k / 5 * TAU + seed; limb(b, [0, r * 1.5, 0], [Math.cos(a) * r * 2.7, -0.1, Math.sin(a) * r * 2.7], r * 0.55, r * 0.12, -0.7, 5); } }
const barkMB = (layer, col) => { const b = new MB(); b.par(0.95, layer, -2); b.c = col || [1, 1, 1]; return b; };
function treeBuild(b, c, name) {
  const t = b.build({ name: name + 'T' }), l = c.build({ name, prog: 'leaf' });
  return [t, l];
}

// fir / spruce: whorls of drooping boughs round a straight trunk
function buildFir(seed, far) {
  const b = barkMB(1, [0.75, 0.68, 0.62]), c = new MB(), rnd = mulberry(seed * 31 + 7), H = 11;
  trunk(b, [[0, 0, 0, 0.36], [0, 0.3, 0, 0.28], [0, H * 0.45, 0, 0.17], [0, H * 0.8, 0, 0.08], [0, H, 0, 0.02]], far ? 5 : 9);
  if (!far) roots(b, 0.27, seed);
  const D = hexLin(0x2a422c), M = hexLin(0x3e5a38), L = hexLin(0x5c7446), uv = LEAFUV[1];
  const tiers = far ? 9 : 32;
  for (let k = 0; k < tiers; k++) {
    const t = k / (tiers - 1), y = 1.3 + t * (H - 1.9), len = (2.85 * Math.pow(1 - t, 0.85) + 0.32) * (0.82 + rnd() * 0.36), nf = far ? 5 : Math.max(4, Math.round(5.8 - t * 1.8));
    for (let f = 0; f < nf; f++) {
      const a = f / nf * TAU + k * 2.4 + rnd() * 0.9, l = len * (0.62 + rnd() * 0.55), w = l * (far ? 0.6 : 0.42), droop = 0.22 + rnd() * 0.26;
      const ca = Math.cos(a), sa = Math.sin(a), y0 = y + (rnd() - 0.5) * (far ? 0.4 : 0.55), tone = clamp(t * 0.45 + rnd() * 0.6, 0, 1);
      const col = tone < 0.5 ? lerpLin(D, M, tone * 2) : lerpLin(M, L, (tone - 0.5) * 2);
      const rows = far ? [[0, 0.5], [0.55, 1], [1, 0.45]] : [[0, 0.4], [0.38, 1], [0.72, 0.85], [1, 0.4]];
      let prev = null;
      for (const [s, ws] of rows) {
        const d = l * s, up = l * droop * (-1.35 * s + 0.75 * s * s);
        const ids = [-1, 0, 1].map(side => {
          const off = side * w * ws, lift = side === 0 ? l * 0.07 : -Math.abs(off) * 0.16;
          c.p = [clamp(0.22 + 0.55 * s + 0.3 * t, 0.2, 1), 0, -3]; c.c = col;
          const n = v3norm([ca * 0.7 - sa * side * 0.35, 0.85, sa * 0.7 + ca * side * 0.35]);
          return c.vert(ca * d - sa * off, y0 + up + lift, sa * d + ca * off, n[0], n[1], n[2], lerp(uv[0], uv[2], (side + 1) / 2), lerp(uv[3], uv[1], s));
        });
        if (prev) { c.quad(prev[0], prev[1], ids[1], ids[0]); c.quad(prev[1], prev[2], ids[2], ids[1]); }
        prev = ids;
      }
    }
  }
  // inner screen of needles so the sky doesn't show through the middle, and a leader on top
  for (let k = 0; k < 3; k++) {
    const a = k / 3 * Math.PI + seed, ax = [Math.cos(a), 0, Math.sin(a)];
    leafCard(c, [0, 1.2 + (H - 1.6) / 2, 0], [ax[0] * 1.35, 0, ax[2] * 1.35], [0, (H - 1.6) / 2, 0], 1, [0, H * 0.4, 0], lerpLin(D, M, 0.25), 0.24);
    leafCard(c, [0, H - 0.35, 0], [ax[0] * 0.26, 0, ax[2] * 0.26], [0, 0.66, 0], 1, [0, H - 1, 0], M, 0.6);
  }
  return treeBuild(b, c, (far ? 'firFar' : 'fir') + seed);
}
// Scots pine: tall bare trunk going orange near the top, flat dark tufts on crooked limbs
function buildScotsPine(seed, far) {
  const b = barkMB(1), c = new MB(), rnd = mulberry(seed * 17 + 3), H = 10;
  const at = t => [Math.sin(t * 3 + seed) * 0.35 * t, t * H, Math.cos(t * 2.5 + seed) * 0.2 * t];
  const ts = [0, 0.04, 0.2, 0.45, 0.68, 0.85, 1], rs = [0.38, 0.29, 0.24, 0.2, 0.15, 0.1, 0.05];
  const i0 = b.n;
  trunk(b, ts.map((t, i) => [...at(t), rs[i]]), far ? 5 : 9);
  if (!far) roots(b, 0.28, seed);
  const tufts = [];
  for (let k = 0; k < 7; k++) {
    const t = 0.56 + k / 7 * 0.44, base = at(t), a = k * 2.2 + seed, l = (1 - k / 8) * 2.4 + 0.5;
    const tip = [base[0] + Math.cos(a) * l, base[1] + 0.35 + rnd() * 0.7, base[2] + Math.sin(a) * l];
    if (!far || k % 2 === 0) limb(b, base, tip, 0.1, 0.03, 0.4, far ? 4 : 6);
    tufts.push([tip, 0.95 + (1 - k / 7) * 0.5]);
  }
  tufts.push([[at(1)[0], H + 0.3, at(1)[2]], 1.1]);
  b.each(i0, p => ({ c: lerpLin([0.8, 0.72, 0.66], [1.7, 0.86, 0.45], smooth01(4, 7.5, p[1])) }));
  const D = hexLin(0x33503a), M = hexLin(0x50744a), L = hexLin(0x789458);
  for (const [p, r] of tufts) {
    const n = far ? 5 : 20;
    for (let q = 0; q < n; q++) {
      const a = rnd() * TAU, d = Math.sqrt(rnd()) * r, x = p[0] + Math.cos(a) * d, z = p[2] + Math.sin(a) * d, y = p[1] + (rnd() - 0.4) * r * 0.55;
      const col = lerpLin(D, rnd() < 0.5 ? M : L, rnd() * 0.5 + smooth01(-r * 0.3, r * 0.35, y - p[1]) * 0.5);
      sprig(c, [x, y, z], v3norm([(rnd() - 0.5), 0.7 + rnd(), (rnd() - 0.5)]), r * (far ? 0.75 : 0.42), q % 3 ? 1 : 3, [p[0], p[1] - r * 0.5, p[2]], col, clamp(0.4 + (y - p[1]) / r + d / r * 0.3, 0.25, 1), rnd);
    }
  }
  return treeBuild(b, c, (far ? 'scotsFar' : 'scots') + seed);
}
// broadleaf: flared trunk forking into limbs that reach into a full, wide crown
function buildBroadleaf(seed, pal, shape, far) {
  const b = barkMB(0), c = new MB(), rnd = mulberry(seed * 131 + 5);
  const tall = shape === 'tall', C = tall ? [0.1, 6.1, 0] : [0.1, 5.4, 0], R = tall ? [2.4, 3.0, 2.3] : [3.3, 2.4, 3.1];
  const fork = tall ? 3.0 : 2.4;
  trunk(b, [[0, 0, 0, 0.5], [0.03, 0.35, 0.02, 0.39], [0.1, 1.4, -0.03, 0.33], [0.06, fork, 0.03, 0.29], [0.1, fork + 1.5, 0, 0.17], [0.14, C[1] + 0.6, 0.05, 0.05]], far ? 5 : 11);
  if (!far) {
    roots(b, 0.4, seed);
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * TAU + rnd() * 0.6, h = rnd(), st = [0.07, fork * (0.85 + 0.55 * rnd()), 0.02];
      const t = [C[0] + Math.cos(a) * R[0] * 0.72, C[1] - R[1] * 0.4 + h * R[1] * 0.95, C[2] + Math.sin(a) * R[2] * 0.72];
      limb(b, st, t, 0.15, 0.045, 0.6);
      for (let j = 0; j < 2; j++) { const m = [lerp(st[0], t[0], 0.55), lerp(st[1], t[1], 0.62), lerp(st[2], t[2], 0.55)], a2 = a + (j ? 0.8 : -0.8); limb(b, m, [m[0] + Math.cos(a2) * 1.1, m[1] + 0.4 + rnd() * 0.7, m[2] + Math.sin(a2) * 1.1], 0.055, 0.015, 0.3, 4); }
    }
    crown(c, C, R, tall ? 330 : 370, 0.52, 0, pal, seed);
  } else {
    crown(c, C, R, 56, 1.3, 0, pal, seed, { shell: 0.8 });
  }
  return treeBuild(b, c, (far ? 'leafFar' : 'leaf') + seed);
}
// birch: slender leaning white trunk, narrow airy crown of small leaves
function buildBirch(seed, pal, far) {
  const b = barkMB(2), c = new MB(), rnd = mulberry(seed * 53 + 11);
  const pts = [0, 0.15, 0.4, 0.7, 0.88, 1].map(t => [Math.sin(t * 2.2 + seed) * 0.3, t * 7.0, Math.sin(t * 3 + 1) * 0.1]);
  trunk(b, pts.map((p, i) => [p[0], p[1], p[2], 0.2 - i * 0.032 + (i === 0 ? 0.04 : 0)]), far ? 5 : 9);
  if (!far) for (let k = 0; k < 7; k++) { const i = 2 + (k % 3), p = [0, 1, 2].map(j => lerp(pts[i][j], pts[i + 1][j], rnd())), a = k * 2.4 + seed; limb(b, p, [p[0] + Math.cos(a) * 1.3, p[1] + 0.6 + rnd() * 0.5, p[2] + Math.sin(a) * 1.3], 0.045, 0.012, 0.5, 4); }
  const C = [pts[3][0] + 0.1, 5.6, pts[3][2]];
  crown(c, C, [1.7, 2.4, 1.7], far ? 40 : 250, far ? 0.8 : 0.34, 3, pal, seed, { under: 1.7, shell: 0.6 });
  return treeBuild(b, c, (far ? 'birchFar' : 'birch') + seed);
}

// ---------- rocks ----------
function icoSphere(sub) {
  const t = (1 + Math.sqrt(5)) / 2;
  let V = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(v3norm);
  let F = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  for (let s = 0; s < sub; s++) {
    const mid = new Map(), m = (a, b) => { const k = a < b ? a + ',' + b : b + ',' + a; if (!mid.has(k)) { mid.set(k, V.length); V.push(v3norm(v3add(V[a], V[b]))); } return mid.get(k); };
    const G = []; for (const [a, b, c] of F) { const x = m(a, b), y = m(b, c), z = m(c, a); G.push([a, x, z], [b, y, x], [c, z, y], [x, y, z]); } F = G;
  }
  return { V, F };
}
// a weathered boulder: noisy sphere with a few split faces; normals half-way between smooth and faceted
function buildRock(v, sub) {
  const { V, F } = icoSphere(sub), rnd = mulberry(v * 71 + 9);
  const planes = []; for (let k = 0; k < 8; k++) planes.push([v3norm([rnd() - 0.5, (rnd() - 0.35), rnd() - 0.5]), 0.62 + rnd() * 0.26]);
  const P = V.map(d => {
    const n = vnoise3(d[0] * 1.5 + v * 9, d[1] * 1.5, d[2] * 1.5), n2 = vnoise3(d[0] * 3.6, d[1] * 3.6 + v * 5, d[2] * 3.6), n3 = vnoise3(d[0] * 8, d[1] * 8, d[2] * 8 + v);
    const k = 0.7 + 0.55 * n + 0.2 * (n2 - 0.5) + 0.07 * (n3 - 0.5);
    let p = [d[0] * k, d[1] * k, d[2] * k];
    for (const [nn, h] of planes) { const s = p[0] * nn[0] + p[1] * nn[1] + p[2] * nn[2] - h; if (s > 0) p = v3add(p, nn, -s * 0.9); }
    return [p[0] * (1 + v * 0.14), p[1] * 0.68 + 0.15, p[2]];
  });
  const fn = F.map(([a, b, c]) => v3cross(v3add(P[b], P[a], -1), v3add(P[c], P[a], -1)));
  const N = P.map(() => [0, 0, 0]); F.forEach((f, i) => { for (const q of f) { N[q][0] += fn[i][0]; N[q][1] += fn[i][1]; N[q][2] += fn[i][2]; } });
  const b = new MB(); b.tint(true).par(0.9, 0, -4);
  F.forEach((f, i) => {
    const face = v3norm(fn[i]);
    const ids = f.map(q => { const s = v3norm(N[q]), n = v3norm([s[0] * 0.6 + face[0] * 0.4, s[1] * 0.6 + face[1] * 0.4, s[2] * 0.6 + face[2] * 0.4]); const k = 0.82 + 0.3 * vnoise3(P[q][0] * 2.2, P[q][1] * 2.2, P[q][2] * 2.2 + v); b.c = [k, k * 0.985, k * 0.95]; return b.vert(...P[q], ...n); });
    b.tri(ids[0], ids[1], ids[2]);
  });
  const m = b.build({ name: 'rock' + v + (sub < 3 ? 'Far' : '') }); return m;
}

// ---------- grass, ferns, flowers ----------
function blade(b, bx, bz, a, h, w, lean, col, tipCol, u = -2) {
  const ca = Math.cos(a), sa = Math.sin(a), px = -sa * w, pz = ca * w;
  const mx = bx + ca * lean * 0.35, mz = bz + sa * lean * 0.35, tx = bx + ca * lean, tz = bz + sa * lean;
  b.c = col; const v0 = b.vert(bx - px, 0, bz - pz, 0, 1, 0, u, 0), v1 = b.vert(bx + px, 0, bz + pz, 0, 1, 0, u, 0);
  b.c = lerpLin(col, tipCol, 0.55); const v2 = b.vert(mx + px * 0.72, h * 0.62, mz + pz * 0.72, ca * 0.3, 0.9, sa * 0.3, u, 0.55), v3 = b.vert(mx - px * 0.72, h * 0.62, mz - pz * 0.72, ca * 0.3, 0.9, sa * 0.3, u, 0.55);
  b.c = tipCol; const v4 = b.vert(tx, h * 0.96, tz, ca * 0.5, 0.8, sa * 0.5, u, 1);
  b.quad(v0, v1, v2, v3); b.tri(v3, v2, v4);
}
function buildGrassTuft() {
  const b = new MB(); b.par(0.9, 0, -7); const rnd = mulberry(404);
  const greens = [[0x36461e, 0x68763a], [0x3c4c20, 0x768040], [0x303e1a, 0x586a34], [0x485224, 0x86844a], [0x544a30, 0x988660]];
  for (let k = 0; k < 56; k++) {
    const a = rnd() * TAU, r = Math.sqrt(rnd()) * 0.34, [c0, c1] = greens[rnd() < 0.08 ? 4 : Math.floor(rnd() * 4)];
    const h = 0.09 + rnd() * rnd() * 0.3;
    blade(b, Math.cos(a) * r, Math.sin(a) * r, a + (rnd() - 0.5) * 2.2, h, 0.007 + rnd() * 0.007, 0.03 + rnd() * h * 0.85, hexLin(c0), hexLin(c1));
  }
  // a few seed heads on thin stalks
  for (let k = 0; k < 2; k++) { const a = rnd() * TAU, r = rnd() * 0.2, h = 0.34 + rnd() * 0.1, x = Math.cos(a) * r, z = Math.sin(a) * r; blade(b, x, z, a, h, 0.0035, 0.08, hexLin(0x58602c), hexLin(0x968a58)); blade(b, x + Math.cos(a) * 0.08, z + Math.sin(a) * 0.08, a, h * 1.05, 0.007, 0.018, hexLin(0x7a7040), hexLin(0xa49464)); }
  return b.build({ name: 'grass', cast: false, prog: 'leaf' });
}
function buildFern() {
  const b = new MB(), rnd = mulberry(77), uv = LEAFUV[2];
  for (let k = 0; k < 11; k++) {
    const a = k / 11 * TAU + rnd() * 0.4, len = 0.7 + rnd() * 0.42, rise = 0.36 + rnd() * 0.22, ca = Math.cos(a), sa = Math.sin(a);
    const col = lerpLin(hexLin(0x3a5022), hexLin(0x627a36), rnd());
    let prev = null;
    for (let j = 0; j <= 5; j++) {
      const t = j / 5, d = t * len, y = Math.sin(t * 2.35) * rise * len - t * t * 0.13 + 0.03, w = len * 0.2;
      const ids = [-1, 0, 1].map(s => { b.c = col; b.p = [0.45 + 0.55 * t, 0, -3]; return b.vert(ca * d - sa * s * w, y + (s ? -w * 0.18 : 0.015), sa * d + ca * s * w, ca * 0.25 - sa * s * 0.2, 1, sa * 0.25 + ca * s * 0.2, lerp(uv[0], uv[2], (s + 1) / 2), lerp(uv[3], uv[1], t)); });
      if (prev) { b.quad(prev[0], prev[1], ids[1], ids[0]); b.quad(prev[1], prev[2], ids[2], ids[1]); }
      prev = ids;
    }
  }
  return b.build({ name: 'fern', cast: false, prog: 'leaf' });
}
function buildFlowers() {
  const b = new MB(); b.par(0.8, 0, -7); const rnd = mulberry(12);
  for (let k = 0; k < 9; k++) {
    const a = k * 2.4, r = 0.04 + rnd() * 0.22, x = Math.cos(a) * r, z = Math.sin(a) * r, h = 0.2 + rnd() * 0.24, tx = x * 1.25, tz = z * 1.25;
    blade(b, x, z, Math.atan2(tz - z, tx - x), h * 1.04, 0.006, Math.hypot(tx - x, tz - z), hexLin(0x3e5a1e), hexLin(0x6a8a30), -1);
    for (let l = 0; l < 2; l++) blade(b, x, z, rnd() * TAU, h * 0.45, 0.016, 0.09, hexLin(0x385420), hexLin(0x648430), -1);
    for (let p = 0; p < 7; p++) {   // petals take the drift colour
      const q = p / 7 * TAU + k, c = Math.cos(q), s = Math.sin(q), R = 0.026 + rnd() * 0.008, wd = 0.01;
      b.c = [0.92, 0.92, 0.92];
      const v0 = b.vert(tx, h, tz, 0, 1, 0, -2, 0.75), v1 = b.vert(tx + c * R * 0.65 - s * wd, h + 0.008, tz + s * R * 0.65 + c * wd, 0, 1, 0, -2, 1), v2 = b.vert(tx + c * R, h + 0.006, tz + s * R, 0, 1, 0, -2, 1), v3 = b.vert(tx + c * R * 0.65 + s * wd, h + 0.008, tz + s * R * 0.65 - c * wd, 0, 1, 0, -2, 1);
      b.quad(v0, v1, v2, v3);
    }
    b.c = hexLin(0xd8a81c);
    const cen = b.vert(tx, h + 0.016, tz, 0, 1, 0, -1, 1), st = b.n;
    for (let p = 0; p <= 6; p++) { const q = p / 6 * TAU; b.vert(tx + Math.cos(q) * 0.009, h + 0.008, tz + Math.sin(q) * 0.009, 0, 1, 0, -1, 0.9); }
    for (let p = 0; p < 6; p++) b.tri(cen, st + p, st + p + 1);
  }
  return b.build({ name: 'flowers', cast: false, prog: 'leaf' });
}

function buildModels() {
  let b;
  // ---------- trees: [trunk, crown] near and far. palettes: [shaded, mid, sunlit] ----------
  const P = {
    oak: [0x3c5226, 0x5a7032, 0x828e48], oak2: [0x364e2c, 0x4e6a38, 0x748648], oakAut: [0x8a4a14, 0xc07c1e, 0xe0aa34], oakRed: [0x782810, 0xac4a1e, 0xc87830],
    birch: [0x50662a, 0x728838, 0x9ca454], birchAut: [0x92701c, 0xc09e2c, 0xdcc04c]
  };
  const tree = (name, fn) => { TREE[name] = { near: fn(false), far: fn(true) }; MESH[name] = TREE[name].near[1]; };
  tree('pine', f => buildFir(1, f)); tree('pine2', f => buildScotsPine(2, f));
  tree('oak', f => buildBroadleaf(3, P.oak, 'round', f)); tree('oak2', f => buildBroadleaf(8, P.oak2, 'tall', f));
  tree('oakAut', f => buildBroadleaf(4, P.oakAut, 'tall', f)); tree('oakRed', f => buildBroadleaf(7, P.oakRed, 'round', f));
  tree('birch', f => buildBirch(5, P.birch, f)); tree('birchAut', f => buildBirch(6, P.birchAut, f));
  // --- bushes
  // a bush is a few overlapping clumps of different heights, not one ball
  const bush = (name, R, n, size, pal, seed) => {
    const c = new MB();
    for (const [dx, dy, dz, k, part] of [[0, 0, 0, 0.86, 0.52], [0.5, -0.1, 0.18, 0.58, 0.2], [-0.42, -0.12, -0.28, 0.52, 0.16], [-0.1, 0.24, 0.34, 0.46, 0.12]])
      crown(c, [dx * R[0], 0.44 + dy, dz * R[2]], [R[0] * k, R[1] * k * 1.08, R[2] * k], Math.round(n * part), size, 3, pal, seed + (dx * 10 | 0) + 5, { under: 1.55, shell: 0.72 });
    return c.build({ name, prog: 'leaf' });
  };
  MESH.bush = bush('bush', [0.92, 0.6, 0.88], 100, 0.25, [0x2c4022, 0x44582c, 0x60723a], 21);
  MESH.bushFar = bush('bushFar', [0.92, 0.6, 0.88], 22, 0.5, [0x2c4022, 0x44582c, 0x60723a], 21);
  MESH.berryBush = bush('berryBush', [0.78, 0.54, 0.74], 110, 0.21, [0x22361e, 0x324a28, 0x466030], 33);
  b = new MB(); b.col(0x2c2468).par(0.22, 0, 0.015);
  for (const [x, y, z, r] of [[0, 0, 0, 0.042], [0.055, -0.018, 0.02, 0.036], [-0.03, -0.045, 0.035, 0.034], [0.012, 0.042, -0.03, 0.032]]) ell(b, x, y, z, r, r, r, 9, 7);
  MESH.berry = b.build({ name: 'berry', cast: false });
  MESH.fern = buildFern();
  MESH.flowers = buildFlowers();
  for (let v = 0; v < 3; v++) { MESH['rock' + v] = buildRock(v, 3); MESH['rock' + v + 'Far'] = buildRock(v, 1); }
  // --- fallen log: bark with a mossy top and ringed cut ends
  b = barkMB(0, [0.95, 0.9, 0.85]);
  b.loft([0, 0.2, 0.5, 0.8, 1].map(t => ({ p: [-2 + t * 4, 0.02 * Math.sin(t * 6), 0.06 * Math.sin(t * 3)], rx: 0.33 - t * 0.06, ry: 0.3 - t * 0.05 })), 18, { uv: (i, k) => [k * 2, i * 0.5], caps: false });
  b.par(0.9, 0, 0);
  for (const [x, y, z, r, dir] of [[-2, 0, 0, 0.33, -1], [2, 0.02 * Math.sin(6), 0.06 * Math.sin(3), 0.27, 1]]) {
    const rad = [0, 0.12, 0.2, 0.34, 0.44, 0.6, 0.7, 0.84, 0.9, 1], cols = [0x7a5634, 0x7a5634, 0xb08a5a, 0x946c42, 0xbc9664, 0x9a7248, 0xc4a070, 0xac8654, 0x4a3420, 0x3a2818];
    for (let j = 0; j < rad.length - 1; j++) for (let k = 0; k < 18; k++) {
      const q = (rr, a, c) => { b.col(c); return b.vert(x + dir * 0.004, y + Math.sin(a) * rr * r, z + Math.cos(a) * rr * r, dir, 0, 0, -1, -1); };
      const a0 = k / 18 * TAU, a1 = (k + 1) / 18 * TAU;
      b.quad(q(rad[j], a0, cols[j]), q(rad[j + 1], a0, cols[j + 1]), q(rad[j + 1], a1, cols[j + 1]), q(rad[j], a1, cols[j]));
    }
  }
  MESH.log = b.build({ name: 'log' });
  // --- picnic table + basket + sign
  b = new MB(); b.col(0x8a6a46).par(0.8, 0, -8);
  for (let k = 0; k < 4; k++) b.push().tr(0, 0.742, -0.3 + k * 0.2).box(1.8, 0.055, 0.188).pop();
  for (const z of [-0.65, 0.65]) for (const d of [-0.075, 0.075]) b.push().tr(0, 0.44, z + d).box(1.8, 0.045, 0.14).pop();
  b.col(0x76583a);
  for (const x of [-0.7, 0.7]) { for (const s of [-1, 1]) b.push().tr(x, 0.37, s * 0.19).rx(-s * 0.5).box(0.085, 0.86, 0.075).pop(); b.push().tr(x, 0.4, 0).box(0.07, 0.07, 1.46).pop(); b.push().tr(x, 0.7, 0).box(0.07, 0.05, 0.76).pop(); }
  b.col(0x2a2a2a).par(0.4, 0.8, 0); for (const x of [-0.7, 0.7]) for (let k = 0; k < 4; k++) ell(b, x, 0.771, -0.3 + k * 0.2, 0.012, 0.005, 0.012, 6, 4);
  MESH.table = b.build({ name: 'table' }); MESH.table.isStatic = true;
  b = new MB(); b.col(0xa87c44).par(0.7, 0, -9);
  b.loft([[0.005, 0.17, 0.11], [0.03, 0.195, 0.132], [0.2, 0.225, 0.155], [0.235, 0.228, 0.158]].map(([y, rx, ry]) => ({ p: [0, y, 0], rx, ry })), 20, { upZ: 1 });
  b.col(0x8a6232); b.loft([{ p: [0, 0.222, 0], rx: 0.238, ry: 0.168 }, { p: [0, 0.25, 0], rx: 0.238, ry: 0.168 }], 20, { upZ: 1, caps: false });
  b.col(0xffffff).par(0.85, 0, 0); b.face([-0.19, 0.252, 0.13], [0.19, 0.252, 0.13], [0.19, 0.252, -0.13], [-0.19, 0.252, -0.13], ATL.check);
  b.face([0.02, 0.254, 0.13], [0.2, 0.254, 0.13], [0.25, 0.13, 0.17], [0.07, 0.14, 0.17], ATL.check);
  b.col(0xc08a48).par(0.7); ell(b, 0.07, 0.29, 0.02, 0.105, 0.045, 0.06, 12, 8); b.col(0xa02418).par(0.25); ell(b, -0.1, 0.295, -0.02, 0.046, 0.044, 0.046, 10, 8); ell(b, -0.045, 0.29, 0.06, 0.04, 0.038, 0.04, 10, 8);
  b.col(0x8a6232).par(0.7, 0, -9);
  for (let k = 0; k < 10; k++) { const p = i => [-0.2 * Math.cos(i / 10 * Math.PI), 0.24 + Math.sin(i / 10 * Math.PI) * 0.2, 0]; b.tube(p(k), p(k + 1), 0.015, 6); }
  MESH.basket = b.build({ name: 'basket' });
  b = new MB(); b.col(0x6a4e34).par(0.9, 0, -8).push().tr(0, 0, 0).cyl(0.075, 0.065, 1.45, 10).pop();
  b.col(0x8a6842).push().tr(0, 1.25, 0.04).box(0.92, 0.38, 0.05).pop();
  b.push().tr(0, 1.455, 0.04).box(1.0, 0.035, 0.09).pop();
  b.col(0xffffff).par(0.85, 0, 0); b.face([-0.44, 1.08, 0.068], [0.44, 1.08, 0.068], [0.44, 1.42, 0.068], [-0.44, 1.42, 0.068], ATL.sign);
  b.face([0.44, 1.08, 0.012], [-0.44, 1.08, 0.012], [-0.44, 1.42, 0.012], [0.44, 1.42, 0.012], ATL.sign);
  MESH.sign = b.build({ name: 'sign' }); MESH.sign.isStatic = true;
  // gingham tablecloth over the picnic table top, hanging a little over the edges
  b = new MB(); b.col(0xffffff).par(0.9);
  b.face([-0.92, 0.775, 0.42], [0.92, 0.775, 0.42], [0.92, 0.775, -0.42], [-0.92, 0.775, -0.42], ATL.check);
  b.face([-0.92, 0.6, 0.45], [0.92, 0.6, 0.45], [0.92, 0.775, 0.42], [-0.92, 0.775, 0.42], ATL.check);
  b.face([0.92, 0.6, -0.45], [-0.92, 0.6, -0.45], [-0.92, 0.775, -0.42], [0.92, 0.775, -0.42], ATL.check);
  MESH.cloth = b.build({ name: 'cloth', cast: false }); MESH.cloth.isStatic = true;
  // bear-proof bin: ribbed green steel with a label, the lid hinges at the back
  b = new MB(); b.col(0x2c4230).par(0.42, 0.55);
  b.push().tr(0, 0.5, 0).box(0.78, 1.0, 0.62).pop();
  b.col(0x243828); for (const x of [-0.39, -0.2, 0.2, 0.39]) for (const z of [-0.312, 0.312]) b.push().tr(x, 0.5, z).box(0.035, 0.96, 0.012).pop();
  for (const y of [0.13, 0.82]) b.push().tr(0, y, 0).box(0.8, 0.045, 0.64).pop();
  b.col(0x1a281e).push().tr(0, 0.04, 0).box(0.84, 0.08, 0.68).pop();
  b.col(0xffffff).par(0.55, 0.2); b.face([-0.3, 0.45, 0.322], [0.3, 0.45, 0.322], [0.3, 0.75, 0.322], [-0.3, 0.75, 0.322], ATL.bin);
  b.col(0x8a9088).par(0.3, 0.9); b.push().tr(0, 0.9, 0.34).box(0.36, 0.06, 0.05).pop();   // the infamous latch
  for (const x of [-0.34, 0.34]) for (const y of [0.18, 0.9]) ell(b, x, y, 0.33, 0.016, 0.016, 0.012, 8, 5);
  MESH.bin = b.build({ name: 'bin' });
  b = new MB(); b.col(0x30482f).par(0.42, 0.55); b.push().tr(0, 0.025, 0.32).box(0.82, 0.05, 0.66).pop(); b.push().tr(0, 0.055, 0.32).box(0.62, 0.02, 0.46).pop();
  b.col(0x8a9088).par(0.3, 0.9); b.push().tr(0, 0.0, 0.64).box(0.2, 0.08, 0.04).pop();
  MESH.binLid = b.build({ name: 'binLid' });
  b = new MB(); for (const [x, z, c] of [[-0.15, 0.05, 0xd0c8b8], [0.12, -0.1, 0xa83026], [0.05, 0.14, 0x2a5a88], [-0.1, -0.15, 0xb8a434], [0.18, 0.12, 0xd8d8d4]]) { b.col(c).par(0.55); ell(b, x, 0.94, z, 0.12, 0.07, 0.1, 6, 4); b.col(c).push().tr(x + 0.04, 0.97, z + 0.03).rz(x * 5).box(0.09, 0.07, 0.07).pop(); }
  MESH.trash = b.build({ name: 'trash', cast: false });
  // beehive: layered papery grey-gold comb on a stub of branch, with a dark doorway
  b = barkMB(0); b.tube([0, 0.3, 0], [0, 0.36, -0.28], 0.05, 8);
  b.par(0.85, 0, 0); { const i0 = b.n; b.col(0xa08a62); for (let k = 0; k < 7; k++) ell(b, 0, 0.34 - k * 0.075, 0, 0.215 - Math.abs(k - 2.4) * 0.028, 0.058, 0.215 - Math.abs(k - 2.4) * 0.028, 20, 8); b.each(i0, p => ({ c: lerpLin(hexLin(0x6a5a40), hexLin(0xc4aa74), vnoise(p[1] * 70 + vnoise(p[0] * 9, p[2] * 9) * 3, (p[0] + p[2]) * 7)) })); }
  b.col(0x100a06).par(0.9); ell(b, 0, -0.02, 0.17, 0.045, 0.038, 0.03, 10, 6);
  MESH.hive = b.build({ name: 'hive' });
  b = new MB(); b.col(0xc88a14).par(0.12, 0, 0.05); ell(b, 0, 0.035, 0, 0.32, 0.045, 0.26, 18, 8); b.col(0xb89a62).par(0.75, 0, -9); ell(b, 0.12, 0.09, 0.05, 0.14, 0.08, 0.12, 14, 9); ell(b, -0.1, 0.07, -0.08, 0.12, 0.06, 0.1, 14, 9);
  MESH.honey = b.build({ name: 'honey', cast: false });
  // the angler's gear, selfie stick, camera, phone, a bag of trash
  b = new MB(); b.col(0x3a2a1a).par(0.35).cyl(0.018, 0.004, 1, 8); b.col(0x6a4a2e).par(0.8).cyl(0.026, 0.024, 0.09, 10); b.col(0x9a9ca0).par(0.3, 0.8).push().tr(0.035, 0.12, 0).rz(Math.PI / 2).cyl(0.035, 0.035, 0.03, 12).pop(); MESH.rod = b.build({ name: 'rod' });
  b = new MB(); b.col(0xe8e8e0).par(0.4).cyl(1, 1, 1, 4, false); MESH.line = b.build({ name: 'line', cast: false });
  b = new MB(); b.col(0xd02818).par(0.3); ell(b, 0, 0, 0, 0.04, 0.05, 0.04, 10, 8); b.col(0xe8e4da); ell(b, 0, -0.02, 0, 0.041, 0.035, 0.041, 10, 8); MESH.bob = b.build({ name: 'bob', cast: false });
  b = new MB(); b.col(0x8a6a3c).par(0.8, 0, -9); b.loft([[0.005, 0.15, 0.1], [0.16, 0.19, 0.13], [0.3, 0.175, 0.12]].map(([y, rx, ry]) => ({ p: [0, y, 0], rx, ry })), 18, { upZ: 1 }); b.col(0x4a3018).par(0.5, 0, 0); b.push().tr(0, 0.315, 0).box(0.36, 0.03, 0.25).pop(); MESH.creel = b.build({ name: 'creel' });
  b = new MB(); b.col(0x9a9a9a).par(0.25, 0.85).cyl(0.012, 0.01, 0.95, 8); b.col(0x111111).par(0.2, 0.3).push().tr(0, 0.98, 0).box(0.08, 0.15, 0.012).pop(); MESH.stick = b.build({ name: 'stick' });
  b = new MB(); b.col(0x181818).par(0.4, 0.3).box(0.13, 0.085, 0.06); b.col(0x2a2a2c).par(0.25, 0.6).push().tr(0, 0, 0.025).rx(Math.PI / 2).cyl(0.032, 0.028, 0.05, 16).pop(); b.col(0x101828).par(0.05, 0.5); ell(b, 0, 0, 0.078, 0.022, 0.022, 0.008, 12, 8); b.col(0x6a6a6c).par(0.35, 0.8).push().tr(-0.035, 0.052, 0).box(0.035, 0.02, 0.04).pop(); MESH.camera = b.build({ name: 'camera' });
  b = new MB(); b.col(0x101012).par(0.22, 0.1); { const i0 = b.n; ell(b, 0, -0.19, 0, 0.17, 0.19, 0.15, 18, 12); b.each(i0, (p, n) => { const k = 1 + (vnoise3(p[0] * 22, p[1] * 22, p[2] * 22) - 0.5) * 0.26; return { p: [p[0] * k, (p[1] + 0.19) * k - 0.19, p[2] * k] }; }); b.push().tr(0, -0.03, 0).cyl(0.04, 0.018, 0.06, 8).pop(); } MESH.trashbag = b.build({ name: 'trashbag' });
  // food spread left on a table
  b = new MB(); b.col(0xb8b8bc).par(0.3, 0.8).cyl(0.115, 0.14, 0.02, 24); b.col(0xc08a40).par(0.65, 0, 0); b.push().tr(0, 0.015, 0).cyl(0.132, 0.126, 0.03, 24).pop(); b.col(0x74102a).par(0.2).push().tr(0, 0.045, 0).cyl(0.11, 0.1, 0.006, 24).pop();
  b.col(0xc89048).par(0.65); for (let k = -2; k <= 2; k++) { b.push().tr(k * 0.04, 0.056, 0).box(0.014, 0.008, 0.22 - Math.abs(k) * 0.03).pop(); b.push().tr(0, 0.062, k * 0.04).box(0.22 - Math.abs(k) * 0.03, 0.008, 0.014).pop(); } MESH.pie = b.build({ name: 'pie' });
  b = new MB(); b.col(0x23501c).par(0.45); b.push().rz(Math.PI / 2).cyl(0.16, 0.16, 0.045, 28, true).pop(); b.col(0xd8e0b0).push().tr(-0.001, 0, 0).rz(Math.PI / 2).cyl(0.148, 0.148, 0.047, 28, true).pop(); b.col(0xc42c34).par(0.35); b.push().tr(0.003, 0, 0).rz(Math.PI / 2).cyl(0.128, 0.128, 0.05, 28, true).pop(); b.col(0x1a0c08).par(0.3); for (let k = 0; k < 9; k++) ell(b, -0.048, Math.sin(k * 0.7) * 0.075, Math.cos(k * 0.7) * 0.075, 0.003, 0.012, 0.007, 6, 4); MESH.melon = b.build({ name: 'melon' });
  MESH.grass = buildGrassTuft();
  // --- the daypack hikers drop
  b = new MB(); b.col(0x2a5880).par(0.8); b.loft([[0.01, 0.15, 0.09], [0.12, 0.18, 0.115], [0.28, 0.17, 0.11], [0.37, 0.11, 0.07]].map(([y, rx, ry]) => ({ p: [0, y, 0], rx, ry })), 18, { upZ: 1 });
  b.col(0x1f4466); ell(b, 0, 0.14, 0.1, 0.12, 0.09, 0.04, 14, 9); b.col(0x1a1a1c).par(0.4); b.push().tr(0, 0.2, 0.14).box(0.18, 0.008, 0.006).pop();
  MESH.pack = b.build({ name: 'pack' });
  buildBearMeshes();
  buildHikerMeshes();
  buildFishMeshes();
  // generic tinted primitive (effects)
  b = new MB(); b.tint(true).col(0xffffff).par(0.6).sph(1, 10, 8); MESH.sph = b.build({ name: 'sph' });
}

// salmon: spotted olive back, silver flank with a rosy stripe, forked tail on its own hinge
function buildFishMeshes() {
  let b = new MB(); b.par(0.3, 0.3, -11);
  const back = 0x3a4a40, side = 0xaab4b6, rose = 0xb07064, belly = 0xdcdcd4;
  const col = (i, a) => { const u = Math.sin(a); return i >= 5 ? lerpHex(0x6a6a62, back, smooth01(-0.2, 0.7, u)) : u > 0.45 ? lerpHex(rose, back, smooth01(0.45, 0.8, u)) : u > -0.05 ? lerpHex(side, rose, smooth01(0.0, 0.4, u)) : lerpHex(belly, side, smooth01(-0.8, -0.05, u)); };
  b.loft([[-0.31, 0.012, 0.032], [-0.24, 0.026, 0.044], [-0.12, 0.052, 0.082], [0.03, 0.068, 0.108], [0.16, 0.064, 0.1], [0.26, 0.046, 0.07], [0.34, 0.026, 0.038], [0.365, 0.008, 0.014]].map(([z, rx, ry]) => ({ p: [0, 0, z], rx, ry })), 20, { color: col });
  b.col(0x4a5248).par(0.4, 0.2, -11);
  b.face([0, 0.1, 0.05], [0, 0.17, -0.03], [0, 0.145, -0.08], [0, 0.085, -0.1]);
  b.face([0, 0.05, -0.2], [0, 0.085, -0.235], [0, 0.065, -0.245], [0, 0.045, -0.235]);
  b.face([0, -0.07, -0.12], [0, -0.13, -0.18], [0, -0.1, -0.2], [0, -0.055, -0.2]);
  for (const s of [-1, 1]) { b.face([0.055 * s, -0.05, 0.19], [0.11 * s, -0.095, 0.11], [0.085 * s, -0.095, 0.09], [0.058 * s, -0.062, 0.14]); }
  b.col(0xc8b870).par(0.1, 0.2, 0); for (const s of [-1, 1]) ell(b, 0.042 * s, 0.02, 0.27, 0.012, 0.015, 0.015, 8, 6);
  b.col(0x050505).par(0.05, 0, 0); for (const s of [-1, 1]) ell(b, 0.051 * s, 0.02, 0.272, 0.006, 0.009, 0.009, 8, 6);
  MESH.fish = b.build({ name: 'fish' });
  b = new MB(); b.col(0x56605a).par(0.4, 0.2, -11);
  for (const s of [-1, 1]) b.face([0, 0, 0.02], [0, 0.03 * s, -0.04], [0, 0.125 * s, -0.17], [0, 0.015 * s, -0.09]);
  MESH.tail = b.build({ name: 'tail' });
}

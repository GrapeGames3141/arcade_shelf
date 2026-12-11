// ---------- creatures: seamless skinned bodies grown from rounded primitives ----------
// A body is a smooth union of ellipsoids and tapered capsules, meshed once at start-up (surface nets). Every vertex
// takes its colour, fur length and two bone weights from the primitives nearest to it, so joints bend without seams.
// The bear: +z forward, origin on the ground under the middle of the body.
const BEAR = { hipZ: -0.55, shoulderZ: 0.55, hipY: 0.82, shoulderY: 0.9, legX: 0.3, upper: 0.42, lower: 0.4, head: [0, 1.12, 0.82], jaw: [0, 1.07, 1.22] };

function primE(c, r, o) { return Object.assign({ t: 0, x: c[0], y: c[1], z: c[2], rx: r[0], ry: r[1], rz: r[2], cx: c[0], cy: c[1], cz: c[2], br: Math.max(r[0], r[1], r[2]), k: 0.07 }, o); }
function primC(a, b, ra, rb, o) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
  return Object.assign({ t: 1, x: a[0], y: a[1], z: a[2], dx, dy, dz, dd: dx * dx + dy * dy + dz * dz || 1e-9, ra, rb, cx: a[0] + dx / 2, cy: a[1] + dy / 2, cz: a[2] + dz / 2, br: Math.hypot(dx, dy, dz) / 2 + Math.max(ra, rb), k: 0.07 }, o);
}
function sdPrim(p, x, y, z) {
  let d;
  if (p.t === 0) {
    const ax = (x - p.x) / p.rx, ay = (y - p.y) / p.ry, az = (z - p.z) / p.rz, k0 = Math.sqrt(ax * ax + ay * ay + az * az);
    const bx = ax / p.rx, by = ay / p.ry, bz = az / p.rz, k1 = Math.sqrt(bx * bx + by * by + bz * bz);
    d = k1 > 1e-6 ? k0 * (k0 - 1) / k1 : -Math.min(p.rx, p.ry, p.rz);
  } else {
    const px = x - p.x, py = y - p.y, pz = z - p.z; let t = (px * p.dx + py * p.dy + pz * p.dz) / p.dd; t = t < 0 ? 0 : t > 1 ? 1 : t;
    const qx = px - p.dx * t, qy = py - p.dy * t, qz = pz - p.dz * t;
    d = Math.sqrt(qx * qx + qy * qy + qz * qz) - (p.ra + (p.rb - p.ra) * t);
  }
  if (p.below !== undefined) d = Math.max(d, p.below - y);   // sliced flat underneath
  if (p.above !== undefined) d = Math.max(d, y - p.above);   // sliced flat on top
  return d;
}
function sdfAt(prims, x, y, z) {
  let d = 1e9;
  for (let i = 0; i < prims.length; i++) {
    const p = prims[i], dx = x - p.cx, dy = y - p.cy, dz = z - p.cz, lim = d + p.k + p.br;
    if (lim < 0 || dx * dx + dy * dy + dz * dz > lim * lim) continue;
    const di = sdPrim(p, x, y, z), k = p.k, h = Math.max(k - Math.abs(d - di), 0) / k;
    d = Math.min(d, di) - h * h * k * 0.25;
  }
  return d;
}
// where the surface is, walking forward (+z) from a point inside the body
function surfaceZ(prims, x, y, z0) {
  let z = z0; while (sdfAt(prims, x, y, z) < 0 && z < z0 + 0.6) z += 0.004;
  return z;
}

class SkinB {
  constructor() { this.v = []; this.i = []; this.n = 0; }
  // pal: -1 = own colour, 0..8 = palette slot, 9 = fur
  vert(px, py, pz, nx, ny, nz, c, pal, fur, rough, b0, b1, w0) { this.v.push(px, py, pz, nx, ny, nz, c[0], c[1], c[2], pal, fur, rough, b0, b1, w0); return this.n++; }
  // mesh the union of `prims` inside the box lo..hi. paint(pos, attr) may change attr.c / attr.pal
  net(prims, lo, hi, cell, paint) {
    const nx = Math.ceil((hi[0] - lo[0]) / cell) + 1, ny = Math.ceil((hi[1] - lo[1]) / cell) + 1, nz = Math.ceil((hi[2] - lo[2]) / cell) + 1;
    const V = new Float32Array(nx * ny * nz).fill(NaN), at = (x, y, z) => x + nx * (y + ny * z);
    const B = 5, diag = cell * B * 0.87, far = [];
    for (let bz = 0; bz < nz - 1; bz += B) for (let by = 0; by < ny - 1; by += B) for (let bx = 0; bx < nx - 1; bx += B) {
      const d = sdfAt(prims, lo[0] + (bx + B / 2) * cell, lo[1] + (by + B / 2) * cell, lo[2] + (bz + B / 2) * cell);
      if (Math.abs(d) > diag * 1.6) { far.push([bx, by, bz, d < 0 ? -1 : 1]); continue; }
      for (let z = bz; z <= Math.min(bz + B, nz - 1); z++) for (let y = by; y <= Math.min(by + B, ny - 1); y++) for (let x = bx; x <= Math.min(bx + B, nx - 1); x++) { const i = at(x, y, z); if (V[i] !== V[i]) V[i] = sdfAt(prims, lo[0] + x * cell, lo[1] + y * cell, lo[2] + z * cell); }
    }
    for (const [bx, by, bz, s] of far) for (let z = bz; z <= Math.min(bz + B, nz - 1); z++) for (let y = by; y <= Math.min(by + B, ny - 1); y++) for (let x = bx; x <= Math.min(bx + B, nx - 1); x++) { const i = at(x, y, z); if (V[i] !== V[i]) V[i] = s; }
    for (let i = 0; i < V.length; i++) if (V[i] !== V[i]) V[i] = 1;
    // one vertex in every cell the surface crosses
    const mx = nx - 1, my = ny - 1, mz = nz - 1, id = new Int32Array(mx * my * mz).fill(-1);
    const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
    const c = new Float32Array(8), eps = cell * 0.4, dist = new Float32Array(prims.length), bw = new Float32Array(16);
    for (let z = 0; z < mz; z++) for (let y = 0; y < my; y++) for (let x = 0; x < mx; x++) {
      let mask = 0; for (let k = 0; k < 8; k++) { c[k] = V[at(x + (k & 1), y + ((k >> 1) & 1), z + ((k >> 2) & 1))]; if (c[k] < 0) mask |= 1 << k; }
      if (mask === 0 || mask === 255) continue;
      let px = 0, py = 0, pz = 0, n = 0;
      for (const [a, b] of EDGES) if ((c[a] < 0) !== (c[b] < 0)) { const t = c[a] / (c[a] - c[b]); px += (a & 1) + ((b & 1) - (a & 1)) * t; py += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t; pz += ((a >> 2) & 1) + (((b >> 2) & 1) - ((a >> 2) & 1)) * t; n++; }
      px = lo[0] + (x + px / n) * cell; py = lo[1] + (y + py / n) * cell; pz = lo[2] + (z + pz / n) * cell;
      let gx = sdfAt(prims, px + eps, py, pz) - sdfAt(prims, px - eps, py, pz), gy = sdfAt(prims, px, py + eps, pz) - sdfAt(prims, px, py - eps, pz), gz = sdfAt(prims, px, py, pz + eps) - sdfAt(prims, px, py, pz - eps);
      const gl_ = Math.hypot(gx, gy, gz) || 1; gx /= gl_; gy /= gl_; gz /= gl_;
      let dmin = 1e9, nearest = 0; for (let i = 0; i < prims.length; i++) { dist[i] = sdPrim(prims[i], px, py, pz); if (dist[i] < dmin) { dmin = dist[i]; nearest = i; } }
      let cr = 0, cg = 0, cb = 0, fur = 0, rough = 0, ws = 0; bw.fill(0);
      for (let i = 0; i < prims.length; i++) {
        const e = dist[i] - dmin; if (e > 0.3) continue;
        const p = prims[i], w = Math.exp(-e / 0.028), col = p.col || [1, 1, 1];
        cr += col[0] * w; cg += col[1] * w; cb += col[2] * w; fur += (p.fur || 0) * w; rough += (p.rough ?? 0.8) * w; ws += w;
        bw[p.bone || 0] += Math.exp(-e / 0.05);
      }
      let b0 = 0; for (let i = 1; i < 16; i++) if (bw[i] > bw[b0]) b0 = i;
      let b1 = b0 === 0 ? 1 : 0; for (let i = 0; i < 16; i++) if (i !== b0 && bw[i] > bw[b1]) b1 = i;
      const attr = { c: [cr / ws, cg / ws, cb / ws], pal: prims[nearest].pal ?? 9, fur: fur / ws, rough: rough / ws };
      if (paint) paint([px, py, pz], attr);
      id[x + mx * (y + my * z)] = this.vert(px, py, pz, gx, gy, gz, attr.c, attr.pal, attr.fur, attr.rough, b0, b1, bw[b0] / (bw[b0] + bw[b1]));
    }
    // a quad across every grid edge that changes sign
    const cellId = (x, y, z) => id[x + mx * (y + my * z)];
    const quad = (a, b, cc, d, flip) => { if (a < 0 || b < 0 || cc < 0 || d < 0) return; if (flip) this.i.push(a, cc, b, a, d, cc); else this.i.push(a, b, cc, a, cc, d); };
    for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
      const s = V[at(x, y, z)] < 0;
      if (x < mx && y > 0 && z > 0 && y < my && z < mz && s !== (V[at(x + 1, y, z)] < 0)) quad(cellId(x, y - 1, z - 1), cellId(x, y, z - 1), cellId(x, y, z), cellId(x, y - 1, z), !s);
      if (y < my && x > 0 && z > 0 && x < mx && z < mz && s !== (V[at(x, y + 1, z)] < 0)) quad(cellId(x - 1, y, z - 1), cellId(x - 1, y, z), cellId(x, y, z), cellId(x, y, z - 1), !s);
      if (z < mz && x > 0 && y > 0 && x < mx && y < my && s !== (V[at(x, y, z + 1)] < 0)) quad(cellId(x - 1, y - 1, z), cellId(x, y - 1, z), cellId(x, y, z), cellId(x - 1, y, z), !s);
    }
    return this;
  }
  // rigid ellipsoid on one bone
  ball(c, r, col, bone, o = {}) {
    const seg = o.seg || 12, ring = o.ring || 8, base = this.n, rx = r[0], ry = r[1] ?? r[0], rz = r[2] ?? r[0];
    for (let j = 0; j <= ring; j++) {
      const t = j / ring * Math.PI, st = Math.sin(t), ct = Math.cos(t);
      for (let s = 0; s <= seg; s++) {
        const a = s / seg * TAU, x = Math.cos(a) * st, z = Math.sin(a) * st, n = v3norm([x / rx, ct / ry, z / rz]);
        this.vert(c[0] + x * rx, c[1] + ct * ry, c[2] + z * rz, n[0], n[1], n[2], col, o.pal ?? -1, o.fur || 0, o.rough ?? 0.6, bone, bone, 1);
      }
    }
    for (let j = 0; j < ring; j++) for (let s = 0; s < seg; s++) { const a = base + j * (seg + 1) + s, b = a + seg + 1; this.i.push(a, a + 1, b + 1, a, b + 1, b); }
    return this;
  }
  // rigid curved cone (claws, teeth) from a to b
  spike(a, b, r, col, tip, bone, bend = 0, o = {}) {
    const seg = 6, rows = 4, base = this.n, M = m4(); m4between(M, a[0], a[1], a[2], b[0], b[1], b[2], 1);
    const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), side = v3norm([M[0], M[1], M[2]]), up = v3norm([M[8], M[9], M[10]]), ax = v3norm([M[4], M[5], M[6]]);
    for (let j = 0; j <= rows; j++) {
      const t = j / rows, rr = r * (1 - t * 0.9), c = [0, 1, 2].map(k => a[k] + ax[k] * L * t + [0, 1, 0][k] * bend * t * (1 - t)), cc = lerpLin(col, tip, t);
      for (let s = 0; s <= seg; s++) { const q = s / seg * TAU, n = [0, 1, 2].map(k => side[k] * Math.cos(q) + up[k] * Math.sin(q)); this.vert(c[0] + n[0] * rr, c[1] + n[1] * rr, c[2] + n[2] * rr, n[0], n[1], n[2], cc, -1, 0, o.rough ?? 0.35, bone, bone, 1); }
    }
    for (let j = 0; j < rows; j++) for (let s = 0; s < seg; s++) { const p = base + j * (seg + 1) + s, q = p + seg + 1; this.i.push(p, p + 1, q + 1, p, q + 1, q); }
    return this;
  }
  build() { return glSkinMesh(new Float32Array(this.v), new Uint32Array(this.i)); }
}

// bones: 0 hindquarters, 1 body, 2 head, 3 jaw, 4..11 upper and lower legs (front +x, front -x, rear +x, rear -x)
function buildBearMeshes() {
  const H = BEAR.head, h = (x, y, z) => [H[0] + x, H[1] + y, H[2] + z];
  const BASE = hexLin(0x5c3e28), LEG = hexLin(0x3a281b), HUMP = hexLin(0x8a6840), FACE = hexLin(0x6e4c2f), MUZ = hexLin(0x96744f), EAR = hexLin(0x4a3322), SHOULDER = hexLin(0x68482d);
  const body = (col, fur, bone, o) => Object.assign({ col, fur, bone: bone ?? 1 }, o);
  const P = [
    primE([0, 0.99, -0.7], [0.4, 0.4, 0.4], body(BASE, 0.045)),
    primE([0, 0.93, -0.22], [0.455, 0.43, 0.54], body(BASE, 0.048, 1, { k: 0.14 })),
    primE([0, 1.01, 0.32], [0.45, 0.46, 0.45], body(BASE, 0.048, 1, { k: 0.14 })),
    primE([0, 1.14, -0.3], [0.34, 0.27, 0.5], body(SHOULDER, 0.045, 1, { k: 0.12 })),
    primE([0, 1.3, 0.34], [0.27, 0.23, 0.31], body(HUMP, 0.066, 1, { k: 0.12 })),
    primE([0, 1.04, -1.065], [0.07, 0.09, 0.07], body(BASE, 0.045, 1, { k: 0.09 })),
    primC([0, 1.09, 0.56], [0, 1.14, 0.78], 0.33, 0.275, body(BASE, 0.055, 1, { k: 0.1 })),
    primC([0, 1.14, 0.78], [0, 1.17, 0.97], 0.27, 0.215, body(BASE, 0.045, 2, { k: 0.09 })),
    // head: broad skull, round cheeks, a long pale muzzle
    primE(h(0, 0.072, 0.2), [0.255, 0.225, 0.235], body(FACE, 0.019, 2, { k: 0.06 })),
    primC(h(0, 0.03, 0.34), h(0, 0.01, 0.638), 0.148, 0.094, body(MUZ, 0.007, 2, { k: 0.06, below: H[1] - 0.062 })),
    primC(h(0, 0.11, 0.38), h(0, 0.066, 0.605), 0.08, 0.052, body(FACE, 0.008, 2, { k: 0.045 })),
    primE(h(0, 0.19, 0.24), [0.15, 0.09, 0.13], body(FACE, 0.014, 2, { k: 0.06 }))
  ];
  for (const s of [1, -1]) {
    P.push(primE(h(0.165 * s, -0.01, 0.17), [0.125, 0.13, 0.13], body(BASE, 0.036, 2, { k: 0.07 })));
    P.push(primE(h(0.088 * s, 0.158, 0.358), [0.068, 0.036, 0.055], body(FACE, 0.008, 2, { k: 0.035 })));
    P.push(primC(h(0.15 * s, 0.19, 0.13), h(0.2 * s, 0.27, 0.115), 0.062, 0.052, body(FACE, 0.016, 2, { k: 0.035 })));
    P.push(primE(h(0.205 * s, 0.292, 0.118), [0.083, 0.092, 0.046], body(EAR, 0.017, 2, { k: 0.025 })));
  }
  for (let i = 0; i < 4; i++) {
    const front = i < 2, s = i % 2 === 0 ? 1 : -1, up = 4 + i * 2, lo = 5 + i * 2, x = 0.31 * s;
    if (front) {
      P.push(primE([0.255 * s, 1.02, 0.47], [0.17, 0.27, 0.25], body(SHOULDER, 0.046, 1, { k: 0.17 })));
      P.push(primC([0.3 * s, 0.96, 0.55], [x, 0.5, 0.56], 0.188, 0.126, body(BASE, 0.036, up, { k: 0.08 })));
      P.push(primC([x, 0.48, 0.56], [x, 0.14, 0.6], 0.126, 0.105, body(LEG, 0.028, lo, { k: 0.06 })));
      P.push(primE([x, 0.082, 0.665], [0.132, 0.078, 0.18], body(LEG, 0.012, lo, { k: 0.05 })));
    } else {
      P.push(primE([0.245 * s, 0.92, -0.56], [0.2, 0.31, 0.28], body(SHOULDER, 0.046, 0, { k: 0.17 })));
      P.push(primC([0.3 * s, 0.84, -0.54], [x, 0.43, -0.47], 0.2, 0.124, body(BASE, 0.036, up, { k: 0.08 })));
      P.push(primC([x, 0.4, -0.5], [x, 0.1, -0.52], 0.124, 0.096, body(LEG, 0.026, lo, { k: 0.06 })));
      P.push(primE([x, 0.062, -0.43], [0.128, 0.07, 0.19], body(LEG, 0.012, lo, { k: 0.05 })));
    }
    const pz = front ? 0.665 : -0.43, py = front ? 0.062 : 0.048, prz = front ? 0.18 : 0.19;
    for (const dx of [-0.078, -0.027, 0.027, 0.078]) {
      const zf = pz + prz * Math.sqrt(1 - Math.pow(dx / 0.135, 2)) - 0.028;
      P.push(primE([x + dx, py, zf], [0.03, 0.036, 0.044], body(LEG, 0.007, lo, { k: 0.012 })));
    }
  }
  const sk = new SkinB();
  sk.net(P, [-0.62, -0.06, -1.25], [0.62, 1.66, 1.62], 0.025, (p, a) => {
    const legK = smooth01(0.82, 0.34, p[1]);
    a.c = lerpLin(a.c, LEG, legK * 0.9);
    const bellyK = smooth01(0.84, 0.55, p[1]) * smooth01(0.35, 0.05, Math.abs(p[0]));
    a.c = lerpLin(a.c, LEG, bellyK * 0.5);
    // warmer, grizzled patches break the coat up
    const n = vnoise3(p[0] * 5.5 + 3, p[1] * 5.5, p[2] * 4.2), n2 = vnoise3(p[0] * 13, p[1] * 13 + 7, p[2] * 9);
    const k = 0.8 + 0.4 * n + 0.2 * (n2 - 0.5);
    a.c = [a.c[0] * k * (1 + (n2 - 0.5) * 0.18), a.c[1] * k, a.c[2] * k * (1 - (n2 - 0.5) * 0.1)];
  });
  // eyes sit on the real surface of the face
  const ez = surfaceZ(P, 0.103, H[1] + 0.112, H[2] + 0.2) - H[2];
  const dark = hexLin(0x160a04), horn = hexLin(0x1c1610), hornTip = hexLin(0x6e6454), tooth = hexLin(0xbcae90);
  for (const s of [1, -1]) {
    sk.ball(h(0.103 * s, 0.112, ez - 0.008), [0.024, 0.022, 0.021], dark, 2, { rough: 0.07 });
    sk.ball(h(0.108 * s, 0.121, ez + 0.012), [0.0042, 0.0042, 0.003], hexLin(0xc8d4e0), 2, { rough: 0.9, seg: 6, ring: 4 });
    sk.ball(h(0.208 * s, 0.296, 0.158), [0.036, 0.044, 0.01], hexLin(0x382416), 2, { rough: 0.9, pal: 9, fur: 0.008 });
    sk.spike(h(0.042 * s, -0.052, 0.622), h(0.042 * s, -0.093, 0.632), 0.011, tooth, tooth, 2);
    sk.ball(h(0.029 * s, 0.024, 0.751), [0.015, 0.012, 0.008], hexLin(0x020101), 2, { rough: 0.9, seg: 8, ring: 6 });
  }
  sk.ball(h(0, 0.032, 0.718), [0.061, 0.044, 0.038], hexLin(0x16100e), 2, { rough: 0.46, seg: 20, ring: 14 });
  sk.ball(h(0, -0.058, 0.48), [0.074, 0.012, 0.148], hexLin(0x5a201c), 2, { rough: 0.55 });
  for (let i = 0; i < 4; i++) {
    const front = i < 2, s = i % 2 === 0 ? 1 : -1, lo = 5 + i * 2, x = 0.31 * s, pz = front ? 0.665 : -0.43, prz = front ? 0.18 : 0.19;
    for (const dx of [-0.078, -0.027, 0.027, 0.078]) {
      const zf = pz + prz * Math.sqrt(1 - Math.pow(dx / 0.135, 2)) - 0.002, len = front ? 0.042 : 0.03;
      sk.spike([x + dx, front ? 0.056 : 0.044, zf - 0.014], [x + dx * 1.08, 0.008, zf + len], 0.0115, horn, hornTip, lo, 0.018);
    }
  }
  MESH.bearBody = sk.build();
  MESH.bearVerts = sk.n;
  // lower jaw
  const J = [
    primC(h(0, -0.094, 0.34), h(0, -0.084, 0.622), 0.09, 0.058, body(lerpLin(MUZ, FACE, 0.45), 0.006, 3, { k: 0.04, above: H[1] - 0.05 })),
    primE(h(0, -0.104, 0.47), [0.072, 0.044, 0.12], body(lerpLin(MUZ, FACE, 0.7), 0.012, 3, { k: 0.04, above: H[1] - 0.05 }))
  ];
  const jw = new SkinB();
  jw.net(J, [-0.13, H[1] - 0.21, H[2] + 0.22], [0.13, H[1] - 0.02, H[2] + 0.72], 0.017);
  jw.ball(h(0, -0.058, 0.485), [0.052, 0.013, 0.122], hexLin(0xa4505a), 3, { rough: 0.35 });
  for (const s of [1, -1]) jw.spike(h(0.04 * s, -0.062, 0.602), h(0.04 * s, -0.02, 0.608), 0.011, tooth, tooth, 3);
  jw.ball(h(0, -0.062, 0.628), [0.03, 0.008, 0.012], hexLin(0xd0c4a4), 3, { rough: 0.4, seg: 8, ring: 5 });
  MESH.bearJaw = jw.build();
  // eyelids, drawn only for blinks and naps
  const ld = new SkinB();
  for (const s of [1, -1]) ld.ball(h(0.103 * s, 0.113, ez - 0.006), [0.031, 0.028, 0.029], FACE, 2, { pal: 9, fur: 0, rough: 0.9, seg: 14, ring: 10 });
  MESH.bearLids = ld.build();
}

// ---------- people ----------
// bones: 0 torso, 2 head, 3/4 thigh and shin (left), 5/6 (right), 7/8 upper arm and forearm (left), 9/10 (right)
// palette: 0 skin, 1 shirt, 2 trousers, 3 boots, 4 hair, 5 belt, 6 eye white, 7 iris, 8 forearm (sleeve or skin)
const HUMAN = { shoulderX: 0.22, shoulderY: 1.43, elbow: 0.28, hand: 0.31, hipX: 0.098, hipY: 0.92, knee: 0.44 };
function buildHikerMeshes() {
  const sk = new SkinB(), W = [1, 1, 1];
  const q = (bone, pal, o) => Object.assign({ col: W, fur: 0, bone, pal, k: 0.035, rough: 0.85 }, o);
  const T = [
    primE([0, 0.95, -0.005], [0.158, 0.1, 0.108], q(0, 2, { k: 0.05 })),
    primE([0, 1.1, 0.0], [0.154, 0.13, 0.11], q(0, 1, { k: 0.07 })),
    primE([0, 1.28, 0.002], [0.17, 0.145, 0.112], q(0, 1, { k: 0.07 })),
    primC([-0.158, 1.398, -0.006], [0.158, 1.398, -0.006], 0.066, 0.066, q(0, 1, { k: 0.06 })),
    primC([0, 1.465, -0.012], [-0.13, 1.42, -0.012], 0.056, 0.048, q(0, 1, { k: 0.04 })),
    primC([0, 1.465, -0.012], [0.13, 1.42, -0.012], 0.056, 0.048, q(0, 1, { k: 0.04 })),
    primC([0, 1.45, 0.0], [0, 1.575, 0.008], 0.062, 0.054, q(2, 0, { k: 0.02 })),
    primE([0, 1.668, 0.0], [0.081, 0.108, 0.096], q(2, 0, { k: 0.02 })),
    primE([0, 1.622, 0.022], [0.062, 0.05, 0.07], q(2, 0, { k: 0.03 })),
    primE([0, 1.594, 0.056], [0.027, 0.02, 0.026], q(2, 0, { k: 0.025 })),
    primC([0, 1.676, 0.088], [0, 1.645, 0.108], 0.009, 0.0135, q(2, 0, { k: 0.014 })),
    primC([-0.042, 1.697, 0.072], [0.042, 1.697, 0.072], 0.016, 0.016, q(2, 0, { k: 0.02 })),
    primE([-0.082, 1.655, -0.006], [0.012, 0.03, 0.021], q(2, 0, { k: 0.008 })),
    primE([0.082, 1.655, -0.006], [0.012, 0.03, 0.021], q(2, 0, { k: 0.008 }))
  ];
  sk.net(T, [-0.25, 0.8, -0.16], [0.25, 1.8, 0.15], 0.0118, (p, a) => { a.pal = 10; });   // skin, shirt, belt by height
  const ez = surfaceZ(T, 0.03, 1.673, 0.03);
  for (const s of [1, -1]) {
    sk.ball([0.03 * s, 1.673, ez - 0.0058], [0.0108, 0.0068, 0.0075], W, 2, { pal: 6, rough: 0.2, seg: 10, ring: 6 });
    sk.ball([0.0295 * s, 1.673, ez + 0.0004], [0.0048, 0.0052, 0.0022], W, 2, { pal: 7, rough: 0.12, seg: 8, ring: 6 });
    sk.ball([0.03 * s, 1.681, ez - 0.001], [0.0145, 0.003, 0.0048], [0.72, 0.5, 0.45], 2, { pal: 0, seg: 8, ring: 5 });   // upper lid
    sk.ball([0.032 * s, 1.695, ez + 0.004], [0.02, 0.0038, 0.006], W, 2, { pal: 4, rough: 0.9, seg: 10, ring: 5 });          // brow
  }
  const mz = surfaceZ(T, 0, 1.616, 0.03);
  sk.ball([0, 1.6175, mz - 0.004], [0.022, 0.0042, 0.0062], [0.82, 0.5, 0.5], 2, { pal: 0, rough: 0.5, seg: 10, ring: 5 });
  sk.ball([0, 1.6105, mz - 0.0052], [0.018, 0.0042, 0.006], [0.9, 0.62, 0.62], 2, { pal: 0, rough: 0.5, seg: 10, ring: 5 });
  sk.ball([0, 0.998, 0.108], [0.022, 0.015, 0.006], hexLin(0xb0a070), 0, { rough: 0.3, seg: 8, ring: 5 });
  for (let side = 0; side < 2; side++) {
    const s = side === 0 ? -1 : 1, x = HUMAN.hipX * s;
    const L = [
      primC([x * 0.92, 0.905, -0.002], [x, 0.5, 0.004], 0.08, 0.06, q(3 + side * 2, 2, { k: 0.03 })),
      primC([x, 0.49, 0.002], [x, 0.16, -0.008], 0.061, 0.049, q(4 + side * 2, 2, { k: 0.03 })),
      primE([x, 0.36, -0.016], [0.048, 0.11, 0.05], q(4 + side * 2, 2, { k: 0.03 })),
      primC([x, 0.17, -0.004], [x, 0.07, 0], 0.05, 0.054, q(4 + side * 2, 3, { k: 0.012, rough: 0.6 })),
      primE([x, 0.05, 0.045], [0.056, 0.048, 0.122], q(4 + side * 2, 3, { k: 0.025, rough: 0.6 })),
      primE([x, 0.014, 0.045], [0.06, 0.018, 0.132], q(4 + side * 2, 3, { k: 0.008 }))
    ];
    sk.net(L, [x - 0.11, -0.012, -0.12], [x + 0.11, 1.04, 0.2], 0.0145, (p, a) => { a.pal = 12; });
    const ax = HUMAN.shoulderX * s, U = 7 + side * 2, F = 8 + side * 2;
    const A = [
      primE([ax * 0.92, 1.385, -0.004], [0.044, 0.056, 0.05], q(U, 1, { k: 0.04 })),
      primC([ax * 0.99, 1.4, -0.002], [ax * 1.02, 1.155, 0], 0.05, 0.04, q(U, 1, { k: 0.025 })),
      primC([ax * 1.02, 1.15, 0], [ax * 1.03, 0.9, 0.006], 0.042, 0.028, q(F, 8, { k: 0.02 })),
      primE([ax * 1.03, 0.848, 0.008], [0.019, 0.047, 0.037], q(F, 0, { k: 0.012 })),
      primE([ax * 1.03, 0.797, 0.012], [0.015, 0.044, 0.032], q(F, 0, { k: 0.016 })),
      primC([ax * 1.02, 0.865, 0.032], [ax * 0.985, 0.818, 0.052], 0.012, 0.0095, q(F, 0, { k: 0.008 }))
    ];
    sk.net(A, [ax - 0.1, 0.74, -0.08], [ax + 0.1, 1.49, 0.09], 0.0102, (p, a) => { a.pal = 11; });
  }
  MESH.hiker = sk.build();
  MESH.hikerVerts = sk.n;

  // hair: a ragged cap that follows a hairline, over the skull centre (head space 0, 0.168, 0)
  const cap = (name, back, front, puff) => {
    const { V, F } = icoSphere(4), b = new MB(); b.tint(true).par(0.55, 0, 0);
    const keep = d => d[1] > (d[2] > 0 ? lerp(0.06, front, smooth01(0, 0.85, d[2])) : lerp(0.06, back, smooth01(0, 0.85, -d[2])));
    const ids = new Map();
    const vid = i => {
      if (ids.has(i)) return ids.get(i);
      const d = V[i], n = vnoise3(d[0] * 9, d[1] * 9, d[2] * 9), n2 = vnoise3(d[0] * 28, d[1] * 11, d[2] * 28), k = 1.075 + puff * n + 0.03 * n2;
      const t = 0.7 + 0.5 * n2; b.c = [t, t, t];
      const id = b.vert(d[0] * 0.081 * k, 0.168 + d[1] * 0.108 * k, d[2] * 0.096 * k, d[0], d[1], d[2]); ids.set(i, id); return id;
    };
    for (const f of F) { const c = v3norm(v3add(v3add(V[f[0]], V[f[1]]), V[f[2]])); if (keep(c)) b.tri(vid(f[0]), vid(f[1]), vid(f[2])); }
    return b.build({ name });
  };
  MESH.hHair = cap('hHair', -0.58, 0.66, 0.11);
  MESH.hHairLow = cap('hHairLow', -0.5, 0.74, 0.04);   // what shows under a hat
  let b = new MB(); b.col(0x101214).par(0.08, 0.7);
  for (const s of [-1, 1]) { ell(b, 0.031 * s, 0.173, 0.099, 0.026, 0.016, 0.006, 12, 8); b.tube([0.055 * s, 0.178, 0.095], [0.086 * s, 0.17, -0.004], 0.0028, 5); }
  b.tube([-0.008, 0.179, 0.102], [0.008, 0.179, 0.102], 0.0028, 5);
  MESH.hShades = b.build({ name: 'hShades', cast: false });
  b = new MB(); b.tint(true).col(0xffffff).par(0.8); ell(b, 0, 0.975, 0.115, 0.1, 0.062, 0.052, 16, 10); b.tint(false).col(0x1c1c1e).par(0.5); b.loft([{ p: [0, 0.983, 0], rx: 0.162, ry: 0.112 }, { p: [0, 1.006, 0], rx: 0.162, ry: 0.112 }], 24, { upZ: 1, caps: false }); MESH.hFanny = b.build({ name: 'hFanny' });
  // bucket hat
  b = new MB(); b.tint(true).col(0xffffff).par(0.9);
  b.loft([[0.222, 0.103], [0.258, 0.1], [0.288, 0.09], [0.3, 0.07], [0.304, 0.035], [0.305, 0.008]].map(([y, r]) => ({ p: [0, y, -0.004], rx: r, ry: r * 1.14 })), 22, { upZ: 1 });
  { const seg = 28, base = b.n; for (let k = 0; k <= seg; k++) { const a = k / seg * TAU, ca = Math.cos(a), sa = Math.sin(a), droop = 0.006 * Math.sin(a * 3 + 1); b.vert(ca * 0.1, 0.228, sa * 0.115 - 0.004, ca * 0.2, 1, sa * 0.2); b.vert(ca * 0.152, 0.204 + droop, sa * 0.17 - 0.004, ca * 0.5, 0.87, sa * 0.5); } for (let k = 0; k < seg; k++) { const p = base + k * 2; b.quad(p, p + 1, p + 3, p + 2); } }
  b.tint(false).col(0x2c2218).par(0.7); b.loft([{ p: [0, 0.232, -0.004], rx: 0.1045, ry: 0.119 }, { p: [0, 0.252, -0.004], rx: 0.1035, ry: 0.118 }], 22, { upZ: 1, caps: false });
  MESH.hHat = b.build({ name: 'hHat' });
  // framed backpack with a rolled sleeping pad
  b = new MB(); b.tint(true).col(0xffffff).par(0.75);
  b.loft([[0.99, 0.1, 0.05], [1.04, 0.138, 0.078], [1.18, 0.148, 0.09], [1.34, 0.14, 0.082], [1.43, 0.1, 0.055]].map(([y, rx, rz]) => ({ p: [0, y, -0.19], rx, ry: rz })), 20, { upZ: 1 });
  ell(b, 0, 1.12, -0.275, 0.105, 0.09, 0.035, 16, 10); ell(b, 0, 1.36, -0.25, 0.1, 0.05, 0.045, 14, 9);
  b.tint(false).col(0x1c1c1e).par(0.5); for (const y of [1.2, 1.315]) b.push().tr(0, y, -0.282).box(0.2, 0.012, 0.012).pop();
  b.col(0x54683c).par(0.85).push().tr(-0.17, 1.485, -0.18).rz(-Math.PI / 2).cyl(0.058, 0.058, 0.34, 18).pop();
  b.col(0x222224).par(0.6);
  for (const s of [-1, 1]) {
    const path = [[0.088 * s, 1.43, -0.12], [0.1 * s, 1.487, -0.02], [0.103 * s, 1.455, 0.058], [0.112 * s, 1.33, 0.112], [0.12 * s, 1.17, 0.092], [0.135 * s, 1.06, 0.03], [0.13 * s, 1.04, -0.12]];
    for (let i = 0; i < path.length - 1; i++) b.tube(path[i], path[i + 1], 0.012, 6);
  }
  MESH.hPack = b.build({ name: 'hPack' });
  // bodies never dissolve in front of the lens, so what people wear must not either (it left see-through heads)
  for (const k of ['hHair', 'hHairLow', 'hShades', 'hFanny', 'hHat', 'hPack']) MESH[k].solid = true;
}

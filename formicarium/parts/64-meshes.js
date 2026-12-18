// Geometry. Ants are built procedurally per species and caste from lofts and tubes; every vertex carries a
// bone id so the vertex shader can walk the legs, wave the antennae and open the jaws.
// Model space: +x forward (head), +y up (back), +z the ant's right side. Units: mm.
// Bones: 0 mesosoma, 1 head, 2/3 mandibles L/R, 4/5 antenna L scape/funiculus, 6/7 antenna R, 8 waist, 9 gaster,
// 10 + leg*3 + seg for legs (legs 0..2 left front..hind, 3..5 right), seg 0 femur, 1 tibia, 2 tarsus.
// Materials: 0 body, 1 gaster, 2 legs and antennae, 3 eyes, 4 mandibles, 5 spines.
function Geo() { this.p = []; this.n = []; this.b = []; this.m = []; this.r = []; this.i = []; }
Geo.prototype.v = function (x, y, z, bone, mat, rad) { this.p.push(x, y, z); this.n.push(0, 0, 0); this.b.push(bone); this.m.push(mat); this.r.push(rad || 0); return this.p.length / 3 - 1; };
Geo.prototype.t = function (a, b, c) { this.i.push(a, b, c); };
Geo.prototype.normals = function (from) {
  const p = this.p, n = this.n, I = this.i;
  for (let k = from || 0; k < I.length; k += 3) {
    const a = I[k] * 3, b = I[k + 1] * 3, c = I[k + 2] * 3;
    const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2];
    const vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    for (const q of [a, b, c]) { n[q] += nx; n[q + 1] += ny; n[q + 2] += nz; }
  }
};
Geo.prototype.finish = function () {
  const n = this.n;
  for (let k = 0; k < n.length; k += 3) { const l = Math.hypot(n[k], n[k + 1], n[k + 2]) || 1; n[k] /= l; n[k + 1] /= l; n[k + 2] /= l; }
  const nv = this.p.length / 3, data = new Float32Array(nv * 9);
  for (let k = 0; k < nv; k++) {
    data.set([this.p[k * 3], this.p[k * 3 + 1], this.p[k * 3 + 2], n[k * 3], n[k * 3 + 1], n[k * 3 + 2], this.b[k], this.m[k], this.r[k]], k * 9);
  }
  return { data, index: nv > 65535 ? Uint32Array.from(this.i) : Uint16Array.from(this.i), count: this.i.length, nv };
};
// grid of vertices (rings x segs) with optional pointed ends; ring(u) gives [cx,cy,cz, ax,ay,az (axis), w, h, pw] or a function
function ringSurface(g, nRings, segs, ring, bone, mat, rad, capA, capB) {
  const start = g.p.length / 3, i0 = g.i.length;
  for (let r = 0; r < nRings; r++) {
    const u = r / (nRings - 1);
    const R = ring(u);
    for (let s = 0; s < segs; s++) {
      const th = (s / segs) * TAU, c = Math.cos(th), sn = Math.sin(th);
      const pw = R.pw || 2, cy = Math.sign(sn) * Math.pow(Math.abs(sn), 2 / pw), cz = Math.sign(c) * Math.pow(Math.abs(c), 2 / pw);
      const x = R.x + R.ux * cy * R.h + R.vx * cz * R.w;
      const y = R.y + R.uy * cy * R.h + R.vy * cz * R.w + (R.dy ? R.dy(cz, cy) : 0);
      const z = R.z + R.uz * cy * R.h + R.vz * cz * R.w;
      g.v(x, y, z, typeof bone === 'function' ? bone(u) : bone, mat, typeof rad === 'function' ? rad(u) : rad || 0);
    }
  }
  for (let r = 0; r + 1 < nRings; r++) for (let s = 0; s < segs; s++) {
    const a = start + r * segs + s, b = start + r * segs + ((s + 1) % segs), c = a + segs, d = b + segs;
    g.t(a, c, b); g.t(b, c, d);
  }
  const cap = (r, tip, flip) => {
    const R = ring(r ? 1 : 0);
    const t = g.v(tip[0], tip[1], tip[2], typeof bone === 'function' ? bone(r ? 1 : 0) : bone, mat, typeof rad === 'function' ? rad(r ? 1 : 0) : rad || 0);
    const base = start + (r ? (nRings - 1) * segs : 0);
    for (let s = 0; s < segs; s++) { const a = base + s, b = base + ((s + 1) % segs); if (flip) g.t(a, b, t); else g.t(a, t, b); }
  };
  if (capA) cap(0, capA, true);
  if (capB) cap(1, capB, false);
  g.normals(i0);
}
// a loft along +x through cross sections {x, w (half width), h (half height), y (centre), pw}
function loftX(g, secs, segs, bone, mat, rings) {
  const S = secs;
  const at = (u) => {
    const f = u * (S.length - 1), i = Math.min(S.length - 2, Math.floor(f)), t = f - i, a = S[i], b = S[i + 1];
    const e = t * t * (3 - 2 * t), m = (k) => a[k] + (b[k] - a[k]) * e;
    return { x: a.x + (b.x - a.x) * t, y: m('y'), z: 0, ux: 0, uy: 1, uz: 0, vx: 0, vy: 0, vz: 1, w: Math.max(0.001, m('w')), h: Math.max(0.001, m('h')), pw: m('pw') || 2.2, dy: a.dy || b.dy };
  };
  const n = rings || Math.max(6, S.length * 3);
  const first = at(0), last = at(1);
  ringSurface(g, n, segs, at, bone, mat, 0, [first.x - first.h * 0.15, first.y, 0], [last.x + last.h * 0.15, last.y, 0]);
}
// a tapered tube from a to b
function tubeAB(g, a, b, r0, r1, segs, rings, bone, mat, caps) {
  const ax = b[0] - a[0], ay = b[1] - a[1], az = b[2] - a[2], L = Math.hypot(ax, ay, az) || 1;
  const dx = ax / L, dy = ay / L, dz = az / L;
  // perpendicular frame
  let px = -dy, py = dx, pz = 0; if (Math.abs(dz) > 0.9) { px = 1; py = 0; pz = 0; }
  let l = Math.hypot(px, py, pz); px /= l; py /= l; pz /= l;
  let qx = dy * pz - dz * py, qy = dz * px - dx * pz, qz = dx * py - dy * px;
  const ring = (u) => ({ x: a[0] + ax * u, y: a[1] + ay * u, z: a[2] + az * u, ux: px, uy: py, uz: pz, vx: qx, vy: qy, vz: qz, w: lerp(r0, r1, u), h: lerp(r0, r1, u), pw: 2 });
  ringSurface(g, rings, segs, ring, bone, mat, (u) => lerp(r0, r1, u), caps ? [a[0] - dx * r0 * 0.6, a[1] - dy * r0 * 0.6, a[2] - dz * r0 * 0.6] : null, caps ? [b[0] + dx * r1 * 0.6, b[1] + dy * r1 * 0.6, b[2] + dz * r1 * 0.6] : null);
}
function ellipsoid(g, c, rx, ry, rz, su, sv, bone, mat, rad) {
  const ring = (u) => { const ph = -Math.PI / 2 + u * Math.PI, cs = Math.cos(ph); return { x: c[0] + Math.sin(ph) * rx, y: c[1], z: c[2], ux: 0, uy: 1, uz: 0, vx: 0, vy: 0, vz: 1, w: Math.max(1e-3, cs * rz), h: Math.max(1e-3, cs * ry), pw: 2 }; };
  ringSurface(g, sv, su, ring, bone, mat, rad || 0, [c[0] - rx, c[1], c[2]], [c[0] + rx, c[1], c[2]]);
}

function annulus(g, y, r0, r1, segs, bone, mat) {
  const i0 = g.i.length, a = [], b = [];
  for (let s = 0; s < segs; s++) { const t = (s / segs) * TAU; a.push(g.v(Math.cos(t) * r0, y, Math.sin(t) * r0, bone, mat)); b.push(g.v(Math.cos(t) * r1, y, Math.sin(t) * r1, bone, mat)); }
  for (let s = 0; s < segs; s++) { const s2 = (s + 1) % segs; g.t(a[s], a[s2], b[s]); g.t(b[s], a[s2], b[s2]); }
  g.normals(i0);
}

// ---- the ant ----
// returns { lod0, lod1, piv: Float32Array(28*3), len, clr }
function buildAnt(sp, casteKey) {
  const cs = sp.castes[casteKey];
  const L = cs.len, queen = casteKey === 'queen';
  const out = { piv: new Float32Array(28 * 3), len: L };
  for (const lod of [0, 1]) {
    const g = new Geo(), seg = lod ? 8 : 16, tseg = lod ? 4 : 6, tr = lod ? 2 : 4;
    const head = cs.head || 1, gas = cs.gas || 1, legk = cs.leg || 1, antk = cs.ant || 1;
    // sizes
    const hl = L * 0.2 * (0.82 + 0.18 * head), hw = L * 0.105 * head, hh = hw * 0.8;
    const ml = L * 0.085 * (cs.mand || 1) * (0.9 + 0.1 * head);
    const msl = L * (queen ? 0.31 : 0.29), msw = L * (queen ? 0.088 : 0.074), msh = L * (queen ? 0.1 : 0.088);
    const wl = L * (sp.waist === 2 ? 0.11 : 0.065);
    const gl = L * 0.3 * gas, gw = L * 0.105 * gas, gh = L * 0.095 * gas;
    // x layout from the back; mesosoma centre ends up at x = 0
    const gx0 = 0, gx1 = gl, wx0 = gx1 - gl * 0.06, wx1 = wx0 + wl, mx0 = wx1 - L * 0.01, mx1 = mx0 + msl, hx0 = mx1 + L * 0.01, hx1 = hx0 + hl;
    const off = (mx0 + mx1) / 2;
    const X = (x) => x - off;
    const by = 0; // mesosoma centre height
    // mesosoma: pronotum hump, narrower mesonotum, propodeum sloping down to the waist
    const spn = cs.spines || 0;
    loftX(g, [
      { x: X(mx0), w: msw * 0.45, h: msh * 0.42, y: by - msh * 0.05 },
      { x: X(mx0 + msl * 0.18), w: msw * 0.8, h: msh * 0.75, y: by + msh * 0.05 },
      { x: X(mx0 + msl * 0.42), w: msw * 0.72, h: msh * 0.82, y: by + msh * 0.12 },
      { x: X(mx0 + msl * 0.62), w: msw * 0.9, h: msh * (queen ? 1.0 : 0.88), y: by + msh * 0.18 },
      { x: X(mx0 + msl * 0.84), w: msw * 0.95, h: msh * 0.95, y: by + msh * 0.22 },
      { x: X(mx1), w: msw * 0.55, h: msh * 0.55, y: by + msh * 0.25 },
    ], seg, 0, 0, lod ? 8 : 16);
    if (queen) { // wing scars
      for (const s of [-1, 1]) ellipsoid(g, [X(mx0 + msl * 0.62), by + msh * 0.95, s * msw * 0.55], msl * 0.07, msh * 0.12, msw * 0.18, 6, 4, 0, 5);
    }
    if (spn > 0) { // spines: propodeal (all), plus pronotal pairs on leafcutters
      const sl = L * 0.07 * spn;
      for (const s of [-1, 1]) {
        tubeAB(g, [X(mx0 + msl * 0.14), by + msh * 0.55, s * msw * 0.45], [X(mx0 + msl * 0.08), by + msh * 0.55 + sl * 0.9, s * (msw * 0.45 + sl * 0.5)], L * 0.012, L * 0.002, tseg, tr, 0, 5, true);
        if (sp.id === 'leafcutter') tubeAB(g, [X(mx0 + msl * 0.5), by + msh * 0.8, s * msw * 0.35], [X(mx0 + msl * 0.46), by + msh * 0.8 + sl * 0.55, s * (msw * 0.35 + sl * 0.3)], L * 0.009, L * 0.002, tseg, tr, 0, 5, true);
      }
    }
    // waist: one or two nodes
    const wy = by + msh * 0.15;
    if (sp.waist === 2) {
      loftX(g, [{ x: X(wx0), w: L * 0.025, h: L * 0.025, y: wy }, { x: X(wx0 + wl * 0.28), w: L * 0.034, h: L * 0.045, y: wy + L * 0.015 }, { x: X(wx0 + wl * 0.5), w: L * 0.02, h: L * 0.02, y: wy }, { x: X(wx0 + wl * 0.75), w: L * 0.04, h: L * 0.042, y: wy + L * 0.01 }, { x: X(wx1), w: L * 0.022, h: L * 0.022, y: wy }], lod ? 6 : 10, 8, 4);
    } else {
      // formicine petiole: an upright scale
      loftX(g, [{ x: X(wx0), w: L * 0.022, h: L * 0.022, y: wy }, { x: X(wx0 + wl * 0.5), w: L * 0.04, h: L * 0.075, y: wy + L * 0.035 }, { x: X(wx1), w: L * 0.022, h: L * 0.022, y: wy }], lod ? 6 : 10, 8, 3);
    }
    // gaster
    const gy = by + msh * 0.05;
    loftX(g, [
      { x: X(gx0), w: gw * 0.15, h: gh * 0.15, y: gy - gh * 0.1 },
      { x: X(gx0 + gl * 0.12), w: gw * 0.62, h: gh * 0.6, y: gy - gh * 0.02 },
      { x: X(gx0 + gl * 0.38), w: gw * 0.97, h: gh * 0.95, y: gy + gh * 0.08 },
      { x: X(gx0 + gl * 0.66), w: gw, h: gh, y: gy + gh * 0.1 },
      { x: X(gx0 + gl * 0.9), w: gw * 0.72, h: gh * 0.7, y: gy + gh * 0.05 },
      { x: X(gx1), w: gw * 0.28, h: gh * 0.28, y: gy + gh * 0.02 },
    ], seg, 9, 1, lod ? 8 : 18);
    // head
    const hy = by + msh * 0.25, heart = cs.heart ? 1 : 0;
    const hsec = [
      { x: X(hx0), w: hw * 0.35, h: hh * 0.38, y: hy - hh * 0.05 },
      { x: X(hx0 + hl * 0.14), w: hw * (heart ? 1.0 : 0.85), h: hh * 0.9, y: hy + hh * 0.05 },
      { x: X(hx0 + hl * 0.45), w: hw * (heart ? 0.97 : 1.0), h: hh, y: hy + hh * 0.05 },
      { x: X(hx0 + hl * 0.78), w: hw * (heart ? 0.78 : 0.88), h: hh * 0.85, y: hy - hh * 0.02 },
      { x: X(hx1), w: hw * 0.52, h: hh * 0.45, y: hy - hh * 0.12 },
    ];
    if (heart) hsec[1].dy = (cz, cy) => (cy > 0 ? -Math.exp(-cz * cz * 18) * hh * 0.28 * cy : 0);
    loftX(g, hsec, seg, 1, 0, lod ? 8 : 16);
    // eyes
    const ek = cs.eye || 1, er = L * 0.034 * ek;
    for (const s of [-1, 1]) ellipsoid(g, [X(hx0 + hl * 0.56), hy + hh * 0.22, s * hw * 0.86], er * 1.15, er * 0.9, er * 0.55, lod ? 6 : 10, lod ? 5 : 8, 1, 3);
    if (heart && spn > 0) for (const s of [-1, 1]) tubeAB(g, [X(hx0 + hl * 0.1), hy + hh * 0.6, s * hw * 0.55], [X(hx0 - hl * 0.08), hy + hh * 0.95, s * hw * 0.75], L * 0.012, L * 0.002, tseg, tr, 1, 5, true);
    // mandibles: curved blades
    for (const s of [-1, 1]) {
      const bx = X(hx1 - hl * 0.06), bz = s * hw * 0.42, byy = hy - hh * 0.32;
      const mid = [bx + ml * 0.55, byy - hh * 0.06, s * hw * 0.38], tip = [bx + ml, byy - hh * 0.1, s * hw * 0.06];
      tubeAB(g, [bx, byy, bz], mid, L * 0.022 * (cs.mand || 1), L * 0.016, tseg, tr, s < 0 ? 2 : 3, 4, true);
      tubeAB(g, mid, tip, L * 0.016, L * 0.003, tseg, tr, s < 0 ? 2 : 3, 4, true);
      out.piv.set([bx, byy, bz], (s < 0 ? 2 : 3) * 3);
    }
    // antennae: scape up and forward, elbow, funiculus forward and down
    const ak = antk * (queen ? 0.85 : 1);
    for (const s of [-1, 1]) {
      const sock = [X(hx1 - hl * 0.3), hy + hh * 0.42, s * hw * 0.32];
      const sl = L * 0.19 * ak;
      const elbow = [sock[0] + sl * 0.45, sock[1] + sl * 0.5, sock[2] + s * sl * 0.74];
      const fl = L * 0.3 * ak;
      const tip = [elbow[0] + fl * 0.88, elbow[1] - fl * 0.3, elbow[2] + s * fl * 0.34];
      const sb = s < 0 ? 4 : 6;
      tubeAB(g, sock, elbow, L * 0.0095, L * 0.0075, tseg, tr, sb, 2, true);
      // funiculus with a slight club at the tip
      const mid = [lerp(elbow[0], tip[0], 0.7), lerp(elbow[1], tip[1], 0.7), lerp(elbow[2], tip[2], 0.7)];
      tubeAB(g, elbow, mid, L * 0.0068, L * 0.0066, tseg, tr + 1, sb + 1, 2, true);
      tubeAB(g, mid, tip, L * 0.0068, L * (sp.waist === 2 ? 0.0115 : 0.0078), tseg, tr, sb + 1, 2, true);
      out.piv.set(sock, sb * 3); out.piv.set(elbow, (sb + 1) * 3);
    }
    // legs
    // coxae: front legs under the pronotum, hind legs at the back of the mesosoma (x runs tail to head)
    const legPos = [mx0 + msl * 0.8, mx0 + msl * 0.52, mx0 + msl * 0.24];
    const reach = [0.36, 0.33, 0.42], swingX = [0.16, -0.01, -0.2];
    const clr = L * 0.11;
    for (let li = 0; li < 6; li++) {
      const pair = li % 3, s = li < 3 ? -1 : 1;
      const R = L * reach[pair] * legk;
      const hip = [X(legPos[pair]), by - msh * 0.42, s * msw * 0.5];
      const knee = [hip[0] + L * swingX[pair] * legk * 0.55, by + L * 0.05, s * (msw * 0.5 + R * 0.5)];
      const ankle = [hip[0] + L * swingX[pair] * legk * 1.05, by - clr * 0.75, s * (msw * 0.5 + R * 0.88)];
      const foot = [hip[0] + L * swingX[pair] * legk * 1.35, by - clr - L * 0.005, s * (msw * 0.5 + R * 1.08)];
      const b0 = 10 + li * 3;
      tubeAB(g, hip, knee, L * 0.019, L * 0.013, tseg, tr + 1, b0, 2, true);
      tubeAB(g, knee, ankle, L * 0.011, L * 0.0085, tseg, tr + 1, b0 + 1, 2, true);
      tubeAB(g, ankle, foot, L * 0.0065, L * 0.004, tseg, tr, b0 + 2, 2, true);
      out.piv.set(hip, b0 * 3); out.piv.set(knee, (b0 + 1) * 3); out.piv.set(ankle, (b0 + 2) * 3);
    }
    out.piv.set([0, by, 0], 0);
    out.piv.set([X(hx0 + hl * 0.06), hy - hh * 0.1, 0], 3);
    out.piv.set([X(wx0 + wl * 0.4), wy, 0], 8 * 3);
    out.piv.set([X(gx1 - gl * 0.05), gy + gh * 0.05, 0], 9 * 3);
    out['lod' + lod] = g.finish();
    out.clr = clr; out.back = X(gx0); out.front = X(hx1) + ml;
  }
  return out;
}

// ---- small things ----
function buildItems() {
  const M = {};
  let g = new Geo(); ellipsoid(g, [0, 0, 0], 0.5, 0.33, 0.33, 12, 8, 0, 0); M.egg = g.finish();
  // larva: a fat comma, segmented, head end curled under
  g = new Geo();
  {
    const N = 18, segs = 12;
    const ring = (u) => {
      const a = lerp(-0.35, 2.3, u), R = 0.42;
      const cx = Math.cos(a) * R, cy = Math.sin(a) * R * 0.9;
      const tx = -Math.sin(a), ty = Math.cos(a) * 0.9; const tl = Math.hypot(tx, ty);
      const prof = Math.sin(Math.min(1, u * 1.15) * Math.PI) * (u < 0.8 ? 1 : lerp(1, 0.55, (u - 0.8) / 0.2));
      const r = 0.06 + 0.26 * Math.pow(Math.max(0, prof), 0.7) * (1 + 0.07 * Math.cos(u * 46));
      return { x: cx, y: cy, z: 0, ux: -ty / tl * 0 + 0, uy: 0, uz: 1, vx: ty / tl, vy: -tx / tl, vz: 0, w: r, h: r * 0.95, pw: 2 };
    };
    ringSurface(g, N, segs, ring, 0, 0, 0, null, null);
  }
  M.larva = g.finish();
  g = new Geo(); ellipsoid(g, [0, 0, 0], 0.5, 0.21, 0.21, 14, 9, 0, 0); M.cocoon = g.finish();
  g = new Geo(); ellipsoid(g, [0, 0, 0], 0.5, 0.36, 0.4, 10, 7, 0, 0); M.seed = g.finish();
  g = new Geo(); ellipsoid(g, [0, 0, 0], 0.5, 0.13, 0.34, 10, 6, 0, 0); M.husk = g.finish();
  // a half-moon leaf piece, thin
  g = new Geo();
  {
    const n = 14, top = [], bot = [];
    for (let i = 0; i <= n; i++) { const a = Math.PI * i / n; const x = Math.cos(a) * 0.5, y = Math.sin(a) * 0.62 - 0.12; top.push(g.v(x, y, 0.02, 0, 0)); }
    for (let i = 0; i <= n; i++) { const a = Math.PI * i / n; const x = Math.cos(a) * 0.5, y = Math.sin(a) * 0.62 - 0.12; bot.push(g.v(x, y, -0.02, 0, 0)); }
    const ct = g.v(0, 0.12, 0.02, 0, 0), cb = g.v(0, 0.12, -0.02, 0, 0);
    for (let i = 0; i < n; i++) { g.t(ct, top[i], top[i + 1]); g.t(cb, bot[i + 1], bot[i]); g.t(top[i], bot[i], top[i + 1]); g.t(top[i + 1], bot[i], bot[i + 1]); }
    g.t(top[n], bot[n], top[0]); g.t(top[0], bot[n], bot[0]);
    g.normals();
  }
  M.leafbit = g.finish();
  // crumb: a lumpy blob
  g = new Geo(); ellipsoid(g, [0, 0, 0], 0.5, 0.38, 0.42, 9, 7, 0, 0);
  for (let k = 0; k < g.p.length; k += 3) { const f = 0.8 + 0.4 * hash2(Math.round(g.p[k] * 40), Math.round(g.p[k + 1] * 40 + g.p[k + 2] * 13)); g.p[k] *= f; g.p[k + 1] *= f; g.p[k + 2] *= f; }
  g.n.fill(0); g.normals(); M.crumb = g.finish();
  // pellet: a clump of grains
  g = new Geo();
  for (let i = 0; i < 7; i++) { const a = i * 2.4, r = i ? 0.24 : 0; ellipsoid(g, [Math.cos(a) * r, (i % 3) * 0.08 - 0.05, Math.sin(a) * r], 0.2 + (i % 2) * 0.05, 0.18, 0.2, 7, 5, 0, 0); }
  M.pellet = g.finish();
  g = new Geo(); ellipsoid(g, [0, 0, 0], 0.5, 0.5, 0.5, 14, 8, 0, 0);
  for (let k = 0; k < g.p.length; k += 3) if (g.p[k + 1] < 0) g.p[k + 1] *= 0.12; else g.p[k + 1] *= 0.62;
  g.n.fill(0); g.normals(); M.drop = g.finish();
  M.food = buildFoods();
  return M;
}

// food meshes, built at unit-ish sizes in mm
function buildFoods() {
  const F = {};
  // honey: a plastic bottle cap with a dome of honey (material 1 = honey, 0 = cap plastic)
  let g = new Geo();
  tubeAB(g, [0, 0, 0], [0, 1.6, 0], 4.2, 4.2, 24, 2, 0, 0, false);
  tubeAB(g, [0, 1.6, 0], [0, 0.35, 0], 3.7, 3.7, 24, 2, 0, 0, false);
  annulus(g, 1.6, 3.7, 4.2, 24, 0, 0);
  ellipsoid(g, [0, 0.15, 0], 4.2, 0.15, 4.2, 24, 4, 0, 0);
  ellipsoid(g, [0, 0.4, 0], 3.6, 1.6, 3.6, 22, 10, 0, 1);
  F.honey = g.finish();
  // sugar water feeder: a test tube lying down, liquid inside, cotton plug at the open end
  g = new Geo();
  tubeAB(g, [-12, 0, 0], [8, 0, 0], 2.6, 2.6, 22, 3, 0, 2, false);
  ellipsoid(g, [-12, 0, 0], 2.6, 2.6, 2.6, 22, 8, 0, 2);
  tubeAB(g, [-11.8, -0.3, 0], [5.8, -0.3, 0], 2.15, 2.15, 18, 3, 0, 1, true);
  ellipsoid(g, [7.6, 0, 0], 2.2, 2.3, 2.3, 14, 9, 0, 3);
  F.sugarwater = g.finish();
  // cricket: head, thorax, abdomen, big hind legs, antennae; facing +x
  g = new Geo();
  loftX(g, [{ x: -9, w: 0.4, h: 0.4, y: 1.3 }, { x: -7.5, w: 1.6, h: 1.5, y: 1.6 }, { x: -3.5, w: 2.1, h: 2.0, y: 2.0 }, { x: 0, w: 2.0, h: 2.1, y: 2.2 }, { x: 2.5, w: 2.1, h: 2.2, y: 2.4 }, { x: 4.4, w: 1.7, h: 1.9, y: 2.3 }, { x: 5.6, w: 0.8, h: 1.0, y: 2.0 }], 18, 0, 0, 22);
  for (const s of [-1, 1]) {
    tubeAB(g, [-1.5, 1.6, s * 1.8], [-6.5, 4.6, s * 3.2], 0.9, 0.45, 8, 3, 0, 2, true);
    tubeAB(g, [-6.5, 4.6, s * 3.2], [-11, 0.4, s * 3.6], 0.35, 0.2, 6, 3, 0, 2, true);
    tubeAB(g, [1.5, 1.4, s * 1.6], [3.2, 0.6, s * 3.6], 0.3, 0.2, 6, 2, 0, 2, true);
    tubeAB(g, [3.8, 1.5, s * 1.4], [6.5, 0.3, s * 3.0], 0.3, 0.2, 6, 2, 0, 2, true);
    tubeAB(g, [5.2, 2.6, s * 0.6], [13, 3.4, s * 4.5], 0.12, 0.05, 5, 3, 0, 2, true);
    tubeAB(g, [-8.6, 1.6, s * 0.4], [-11.5, 2.2, s * 1.2], 0.12, 0.05, 5, 2, 0, 2, true);
    ellipsoid(g, [5.0, 2.6, s * 1.25], 0.45, 0.45, 0.3, 8, 6, 0, 3);
  }
  F.cricket = g.finish();
  // apple wedge: a prism with a curved skin edge (material 0 flesh, 1 skin)
  g = new Geo();
  {
    const n = 16, R = 6.5, r0 = 1.8, ang = 0.85;
    const rows = [];
    for (let i = 0; i <= n; i++) {
      const a = -ang / 2 + ang * i / n;
      const row = [];
      for (const zz of [-5.5, 5.5]) {
        row.push(g.v(Math.cos(a) * r0, Math.sin(a) * r0 + 0.2, zz, 0, 0));
        row.push(g.v(Math.cos(a) * R, Math.sin(a) * R + 0.2, zz * 0.9, 0, 1));
      }
      rows.push(row);
    }
    for (let i = 0; i < n; i++) {
      const a = rows[i], b = rows[i + 1];
      g.t(a[1], b[1], a[3]); g.t(b[1], b[3], a[3]); // skin
      g.t(a[0], a[2], b[0]); g.t(b[0], a[2], b[2]); // core side
      g.t(a[0], b[0], a[1]); g.t(b[0], b[1], a[1]); // face -z
      g.t(a[2], a[3], b[2]); g.t(b[2], a[3], b[3]); // face +z
    }
    g.normals();
  }
  F.apple = g.finish();
  // a flat leaf (bramble leaflet) lying in the xz plane, serrated; cuts are discarded in the shader
  g = new Geo();
  {
    // ovate outline with a drawn-out tip and fine forward-pointing teeth
    const m = 30, teeth = 15, c = g.v(-0.5, 0.3, 0, 0, 0), ring = [];
    const edge = (u, side) => {
      const w = 5.2 * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.8)), 0.85) * (1 - 0.18 * u);
      const ph = (u * teeth) % 1, tooth = u > 0.06 && u < 0.97 ? (ph < 0.75 ? ph / 0.75 : (1 - ph) / 0.25) * 0.3 : 0;
      const x = -9 + 18 * u, z = side * Math.max(0, w + tooth - 0.15);
      return g.v(x, 0.25 + 0.5 * u * u - 0.08 * (z * z) / 6, z, 0, 0);
    };
    for (let i = 0; i <= m * 2; i++) ring.push(edge(i / (m * 2), 1));
    for (let i = m * 2 - 1; i > 0; i--) ring.push(edge(i / (m * 2), -1));
    for (let i = 0; i < ring.length; i++) g.t(c, ring[(i + 1) % ring.length], ring[i]);
    // petiole stub
    tubeAB(g, [-11.5, 0.2, 0], [-8.6, 0.25, 0], 0.32, 0.26, 6, 2, 0, 0, true);
    g.normals();
  }
  F.leaf = g.finish();
  // petals: a few curved ovals
  g = new Geo();
  for (let p = 0; p < 4; p++) {
    const ox = (p - 1.5) * 3.4, oz = (p % 2 ? 2 : -1.5), rot = p * 1.3;
    const n = 16, c = g.v(ox, 0.6, oz, 0, 0), ring = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU, x = Math.cos(a) * 3.6, z = Math.sin(a) * 2.6;
      const xr = x * Math.cos(rot) - z * Math.sin(rot), zr = x * Math.sin(rot) + z * Math.cos(rot);
      ring.push(g.v(ox + xr, 0.25 + 0.5 * (Math.abs(Math.cos(a)) * 0.9), oz + zr, 0, 0));
    }
    for (let i = 0; i < n; i++) g.t(c, ring[(i + 1) % n], ring[i]);
  }
  g.normals(); F.petals = g.finish();
  return F;
}

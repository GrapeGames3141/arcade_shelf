// ---------- models: the pin (lathe body, face, gloves, rental shoes), the ball, props ----------
// Pin profile from the real thing (15 in tall, 4.77 in belly), fattened and given a bigger head so it reads as a character.
const PIN_PROF_IN = [[0, 1.02], [0.35, 1.16], [0.75, 1.41], [1.5, 1.72], [2.25, 1.96], [3.375, 2.25], [4.5, 2.383], [5.875, 2.28], [7.25, 1.9], [8.625, 1.23], [9.375, 0.98], [10, 0.90], [10.875, 0.935], [11.75, 1.05], [12.625, 1.2], [13.5, 1.273], [14.2, 1.15], [14.7, 0.82], [14.93, 0.45], [15, 0.0]];
const PIN_PROF = (() => {
  const K = PIN_H / 15, FAT = 1.22, out = [], src = PIN_PROF_IN, n = src.length;
  const cr = (a, b, c, d, t) => 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);
  for (let i = 0; i < n - 1; i++) { const p0 = src[Math.max(0, i - 1)], p1 = src[i], p2 = src[i + 1], p3 = src[Math.min(n - 1, i + 2)], sub = i > n - 5 ? 3 : 2;
    for (let k = 0; k < sub; k++) { const t = k / sub, y = cr(p0[0], p1[0], p2[0], p3[0], t), r = Math.max(0, cr(p0[1], p1[1], p2[1], p3[1], t)); out.push([y * K, r * K * FAT * (1 + 0.26 * smooth(10.6, 13, y))]); } }
  out.push([PIN_H, 0]); return out;
})();
function pinRad(y) { const P = PIN_PROF; if (y <= 0) return P[0][1]; for (let i = 1; i < P.length; i++) if (y <= P[i][0]) { const a = P[i - 1], b = P[i]; return lerp(a[1], b[1], (y - a[0]) / Math.max(1e-5, b[0] - a[0])); } return 0; }
{ const g = geoLathe(PIN_PROF, 24); addGeo('pin', g.P, g.I); }

const COL = {
  pin: C('#f7f4ec'), dark: C('#26242e'), white: C('#ffffff'), glove: C('#fdfdf8'), pupil: C('#15141a'), mouth: C('#3a1418'), tongue: C('#f0707e'),
  shoeA: C('#c9463e'), shoeB: C('#3f6fb5'), sole: C('#f4efe2'), gold: C('#f2c531'), teeth: C('#ffffff')
};
let PINGLOW = 0;   // set per frame: pins glow under the blacklight
const pcol = (c, k = 1) => [c[0], c[1], c[2], PINGLOW * k];

// face on the +z side of the body. y0 is the body's base in local space.
function pinFace(p, y0) {
  const ex = p.expr, ey = y0 + 0.565, er = pinRad(0.565), my = y0 + 0.365, mr = pinRad(0.365), a = 0.42;
  const wide = ex === 'scared' ? 1.3 : ex === 'alert' ? 1.15 : ex === 'smug' ? 1.0 : 1, lid = ex === 'smug' ? 0.62 : ex === 'sneak' ? 0.8 : 1;
  const ps = ex === 'scared' ? 0.62 : ex === 'alert' ? 0.8 : 1;
  const lx = clamp(p.lookX || 0, -1, 1), ly = clamp(p.lookY || 0, -1, 1);
  for (const sx of [-1, 1]) {
    const x = Math.sin(a) * er * sx, z = Math.cos(a) * er;
    if (ex === 'sleep' || ex === 'cower') put('box', x, ey, z + 0.01, sx * a, 0, sx * (ex === 'cower' ? 0.35 : -0.12), 0.15, 0.024, 0.03, COL.dark);
    else if (ex === 'ko') { put('box', x, ey, z + 0.012, sx * a, 0, 0.785, 0.17, 0.03, 0.03, COL.dark); put('box', x, ey, z + 0.012, sx * a, 0, -0.785, 0.17, 0.03, 0.03, COL.dark); }
    else {
      put('sph', x, ey, z - 0.014, sx * a, 0, 0, 0.175 * wide, 0.205 * wide * lid, 0.085, pcol(COL.white, 1.2));
      put('sph', x + lx * 0.03, ey + ly * 0.03 - (lid < 1 ? 0.012 : 0), z + 0.02, sx * a, 0, 0, 0.08 * ps, 0.092 * ps, 0.05, COL.pupil);
      put('sph', x + lx * 0.03 + 0.016, ey + ly * 0.03 + 0.02, z + 0.04, sx * a, 0, 0, 0.026, 0.026, 0.02, pcol(COL.white, 2));
      const bt = ex === 'scared' ? -0.42 : ex === 'smug' ? (sx < 0 ? 0.3 : -0.1) : ex === 'alert' ? -0.2 : ex === 'angry' ? 0.45 : 0;
      const bl = ex === 'scared' ? 0.045 : ex === 'smug' ? (sx < 0 ? -0.03 : 0.03) : 0;
      put('box', x, ey + 0.135 * wide + bl, z - 0.005, sx * a, 0, sx * bt, 0.13, 0.03, 0.035, COL.dark);
    }
  }
  if (ex === 'scared') { put('sph', 0, my - 0.01, mr - 0.02, 0, 0, 0, 0.16, 0.2, 0.08, COL.mouth); put('sph', 0, my - 0.06, mr + 0.005, 0, 0, 0, 0.09, 0.07, 0.04, COL.tongue); }
  else if (ex === 'alert') put('sph', 0, my, mr - 0.02, 0, 0, 0, 0.085, 0.1, 0.06, COL.mouth);
  else if (ex === 'smug') { put('box', 0.01, my, mr - 0.005, 0, 0, 0.14, 0.2, 0.075, 0.03, COL.mouth); put('box', 0.01, my + 0.008, mr + 0.004, 0, 0, 0.14, 0.17, 0.04, 0.03, pcol(COL.teeth, 1.5)); }
  else if (ex === 'ko') { put('box', 0, my, mr, 0, 0, 0.2, 0.12, 0.022, 0.03, COL.mouth); put('sph', 0.05, my - 0.035, mr + 0.01, 0, 0, 0, 0.06, 0.08, 0.035, COL.tongue); }
  else if (ex === 'sneak') put('sph', 0, my, mr - 0.02, 0, 0, 0, 0.05, 0.05, 0.05, COL.mouth);
  else if (ex === 'cower') put('box', 0, my, mr, 0, 0, 0, 0.1, 0.02, 0.03, COL.mouth);
  else if (ex === 'sleep') put('sph', 0, my, mr - 0.02, 0, 0, 0, 0.045, 0.05 + 0.02 * Math.sin(CLOCK.t * 2 + p.ph), 0.05, COL.mouth);
  else put('sph', 0, my + 0.005, mr - 0.02, 0, 0, 0, 0.14, 0.045, 0.05, COL.mouth);
}
function shoe(x, y, z, yaw, col) {
  put('sph', x, y + 0.045, z + 0.035, yaw, 0, 0, 0.125, 0.095, 0.23, col);
  put('sph', x, y + 0.04, z + 0.115, yaw, 0, 0, 0.11, 0.08, 0.1, COL.sole);
  put('box', x, y + 0.012, z + 0.03, yaw, 0, 0, 0.12, 0.024, 0.22, COL.sole);
}
function pinBody(p, y0, sq) {
  put('pin', 0, y0, 0, 0, 0, 0, 1 - sq * 0.5, 1 + sq, 1 - sq * 0.5, pcol(COL.pin), [6, 0, 0, 0]);
  if (p.king) {   // the head pin of the last frame wears a crown
    const cy = y0 + PIN_H * (1 + sq) - 0.02; put('cyl', 0, cy + 0.035, 0, 0, 0, 0, 0.26, 0.07, 0.26, pcol(COL.gold, 1.4));
    for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; put('cone', Math.sin(a) * 0.105, cy + 0.12, Math.cos(a) * 0.105, 0, 0, 0, 0.07, 0.12, 0.07, pcol(COL.gold, 1.4)); }
  }
}
function drawPin(p) {
  const X = p.x, Z = -p.s;
  if (p.st === 'down') {
    // tumbling or lying: pivot about the middle of the body, top tips toward the direction of travel
    pushXf(X, p.y + 0.27, Z, Math.PI - p.fa, p.tum, 0); pushXf(0, 0, 0, p.spin || 0);
    const y0 = -PIN_H * 0.40; pinBody(p, y0, 0); pinFace(p, y0);
    const t = CLOCK.t * (p.rest ? 0 : 9) + p.ph;
    for (const sx of [-1, 1]) {
      const hx = sx * 0.09, fx = sx * (0.16 + 0.05 * Math.sin(t + sx)), fy = y0 - 0.2 + 0.06 * Math.cos(t * 1.3 + sx);
      limb(hx, y0 + 0.03, 0, fx, fy, 0.08 * sx, 0.026, COL.dark); shoe(fx, fy - 0.03, 0.06 * sx, sx * 0.5, sx < 0 ? COL.shoeA : COL.shoeB);
      const sh = y0 + 0.6, r = pinRad(0.6) * 0.9, hxx = sx * (0.42 + 0.05 * Math.sin(t * 1.1 + sx * 2)), hy = sh + 0.22 + 0.08 * Math.cos(t + sx);
      limb(sx * r, sh, 0, hxx, hy, 0.02, 0.022, COL.dark); put('sph', hxx, hy, 0.02, 0, 0, 0, 0.11, 0.11, 0.11, pcol(COL.glove));
    }
    popXf(); popXf(); return;
  }
  const lg = LEG * p.legs, sp = hyp(p.vx, p.vs), run = clamp(sp / 6, 0, 1.2), ph = p.run;
  const bob = Math.abs(Math.sin(ph)) * 0.05 * run + (p.hopY || 0);
  const lean = p.pose === 'sneak' ? 0.1 : -0.16 * Math.min(1, run) * Math.cos(angWrap(p.ma - p.fa));   // lean into the run (backwards if looking over the shoulder)
  pushXf(X, p.y + bob, Z, Math.PI - p.fa, lean, p.wob || 0);
  const sq = p.sq || 0;
  pinBody(p, lg, sq); pinFace(p, lg);
  // legs and shoes, in the direction of travel
  if (p.legs > 0.05) {
    pushXf(0, 0, 0, p.fa - p.ma);
    const tip = p.pose === 'sneak', A = tip ? 0.16 : Math.min(0.24, 0.03 + sp * 0.034), H = tip ? 0.2 : 0.11;
    for (const sx of [-1, 1]) {
      const f = ph + (sx > 0 ? Math.PI : 0), fz = sp > 0.3 ? Math.sin(f) * A : 0, fy = sp > 0.3 ? Math.max(0, Math.cos(f)) * H : 0;
      const hx = sx * 0.085, fxp = sx * 0.1;
      limb(hx, lg + 0.04, 0, fxp, fy + 0.07, fz, 0.027, COL.dark); shoe(fxp, fy, fz, 0, sx < 0 ? COL.shoeA : COL.shoeB);
    }
    popXf();
  }
  // arms and gloves
  if (p.legs > 0.5) {
    const sh = lg + 0.60, r = pinRad(0.60) * 0.92, t = CLOCK.t;
    for (const sx of [-1, 1]) {
      let hx, hy, hz;
      switch (p.pose) {
        case 'panic': hx = sx * (0.31 + 0.07 * Math.sin(t * 17 + p.ph + sx)); hy = lg + 1.16 + 0.08 * Math.cos(t * 13 + p.ph * 2 + sx); hz = 0.03; break;
        case 'taunt': hx = sx * 0.25; hy = lg + 1.0 + 0.03 * Math.sin(t * 14 + sx); hz = 0.1 + 0.05 * Math.sin(t * 20 + sx * 2); break;
        case 'cheer': hx = sx * 0.34; hy = lg + 1.2 + 0.1 * Math.abs(Math.sin(t * 7 + p.ph)); hz = 0.02; break;
        case 'sneak': hx = sx * 0.07 + 0.02; hy = lg + (sx > 0 ? 0.42 : 0.6); hz = 0.27; break;
        case 'cower': hx = sx * 0.1; hy = lg + 0.58; hz = 0.27; break;
        default: hx = sx * (0.3 + 0.01 * Math.sin(t * 2 + p.ph)); hy = lg + 0.34; hz = 0.05;
      }
      limb(sx * r, sh, 0, hx, hy, hz, 0.022, COL.dark); put('sph', hx, hy, hz, 0, 0, 0, 0.115, 0.115, 0.115, pcol(COL.glove));
    }
  }
  popXf();
}

// ----- the ball -----
const _bm = new Float32Array(16);
function ballMatrix(b, out) {
  const R = b.R, s = 2 * BR, q = b.sq || 0, sx = s * (1 + q * 0.5), sy = s * (1 - q);
  out[0] = R[0] * sx; out[1] = R[1] * sy; out[2] = R[2] * sx; out[3] = 0; out[4] = R[3] * sx; out[5] = R[4] * sy; out[6] = R[5] * sx; out[7] = 0;
  out[8] = R[6] * sx; out[9] = R[7] * sy; out[10] = R[8] * sx; out[11] = 0; out[12] = b.x; out[13] = b.y + BR * (1 - q); out[14] = -b.s; out[15] = 1; return out;
}
function rotBall(R, ax, ay, az, th) {   // R = Rot(axis, th) * R   (axis is a unit vector in world space)
  const c = Math.cos(th), s = Math.sin(th), t = 1 - c;
  const m00 = t * ax * ax + c, m01 = t * ax * ay - s * az, m02 = t * ax * az + s * ay, m10 = t * ax * ay + s * az, m11 = t * ay * ay + c, m12 = t * ay * az - s * ax, m20 = t * ax * az - s * ay, m21 = t * ay * az + s * ax, m22 = t * az * az + c;
  for (let i = 0; i < 3; i++) { const x = R[i * 3], y = R[i * 3 + 1], z = R[i * 3 + 2]; R[i * 3] = m00 * x + m01 * y + m02 * z; R[i * 3 + 1] = m10 * x + m11 * y + m12 * z; R[i * 3 + 2] = m20 * x + m21 * y + m22 * z; }
}
function drawBall(b, style) {
  const c = C(style.col); c[3] = LIGHT.cosmic ? 0.38 : 0;
  SET.dyn.sph.push(ballMatrix(b, _bm), c, [5, style.seed, 0, 0]);
}

// ----- props -----
function drawProp(o) {
  const X = o.x, Z = -o.s, glow = LIGHT.cosmic;
  if (o.kind === 'hball') { const c = C(o.col); c[3] = glow ? 0.55 : 0.1; SET.dyn.sph.push(ballMatrix(o, _bm), c, [5, o.seed, 0, 0]); return; }
  pushXf(X, o.y + o.cy, Z, o.yaw, o.tum, o.roll || 0);
  if (o.kind === 'sign') {
    for (const sz of [-1, 1]) { put('box', 0, 0, sz * 0.13, sz > 0 ? 0 : Math.PI, -0.3, 0, 0.5, 0.86, 0.03, [1, 1, 1, glow ? 0.5 : 0], ART.wet); }
    put('box', 0, 0.4, 0, 0, 0, 0, 0.5, 0.05, 0.1, C('#d9a90f'));
  } else if (o.kind === 'bucket') {
    put('cyl', 0, 0.02, 0, 0, 0, 0, 0.6, 0.46, 0.6, C('#f2c531', glow ? 0.3 : 0)); put('cyl', 0, 0.24, 0, 0, 0, 0, 0.5, 0.04, 0.5, C('#7fb7d9'));
    put('box', 0, -0.25, 0, 0, 0, 0, 0.66, 0.08, 0.66, C('#5b5f6b')); limb(0.12, 0.1, 0, 0.36, 1.25, -0.1, 0.025, C('#c8a060')); put('box', 0.1, 0.05, 0, 0, 0, 0.25, 0.1, 0.16, 0.34, C('#e8e4da'));
  } else if (o.kind === 'box') {
    put('box', 0, 0, 0, 0, 0, 0, 0.7, 0.44, 0.5, [1, 1, 1, glow ? 0.3 : 0], ART.shoebox);
  } else if (o.kind === 'horse') {
    // a low board (top at 0.8 m): low enough to hop, and for the pins behind it to peek over
    put('box', 0, 0.26, 0, 0, 0, 0, o.hw * 2, 0.36, 0.06, [1, 1, 1, glow ? 0.55 : 0], ART.closed);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) limb(sx * (o.hw - 0.2), 0.3, 0, sx * (o.hw - 0.2), -0.36, sz * 0.3, 0.04, C('#e2572b'));
    for (const sx of [-1, 1]) put('sph', sx * (o.hw - 0.2), 0.52, 0, 0, 0, 0, 0.16, 0.16, 0.16, [1, 0.7, 0.1, 0.5 + 0.5 * Math.sin(CLOCK.t * 6 + sx)]);
  }
  popXf();
}
// dotted aiming line in front of the ball while lining up
function drawAimLine(x) {
  const old = TGT; TGT = SET.dynN;
  for (let i = 0; i < 16; i++) { const s = -1.4 + i * 1.6 + (CLOCK.t * 2.2 % 1.6); put('box', x, 0.012, -s, 0, 0, 0, 0.09, 0.012, 0.55, [1, 0.92, 0.4, 0.9 * (1 - i / 16)]); }
  TGT = old;
}

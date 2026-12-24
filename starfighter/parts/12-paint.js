// Painted surfaces. Everything a hull is made of is drawn here once at start-up into two texture arrays:
//   uNrm: slope x, slope y, occlusion, height.   uMat: brightness, roughness, glow, bare-metal wear.
// Designs use a 1024 grid that wraps at the edges; smaller sizes draw the same design coarser.
const L_PLATE = 0, L_MECH = 1, L_GREEB = 2, L_DECKS = 3, L_GRILLE = 4, L_TORN = 5, L_FINE = 6, L_ROCK = 7, NLAY = 8;
// metres covered by one repeat of each surface
const TILE = [24, 12, 14, 16, 4, 12, 1.5, 40];

let NOI = null, NOIN = 0;                       // wrapping cloud noise, mean .5
function paintNoise(N) {
  if (NOIN === N) return; NOIN = N; NOI = new Float32Array(N * N); const f = makeRng(91); let amp = .5, tot = 0;
  for (let oct = 0, P = 8; oct < 6; oct++, P *= 2) {
    const lat = new Float32Array(P * P); for (let i = 0; i < lat.length; i++) lat[i] = f(); const cx = new Int32Array(N), cx1 = new Int32Array(N), wx = new Float32Array(N);
    for (let i = 0; i < N; i++) { const t = (i + .5) / N * P, a = Math.floor(t), u = t - a; cx[i] = a % P; cx1[i] = (a + 1) % P; wx[i] = u * u * (3 - 2 * u); }
    for (let y = 0; y < N; y++) { const r0 = cx[y] * P, r1 = cx1[y] * P, wy = wx[y]; for (let x = 0; x < N; x++) { const a = cx[x], b = cx1[x], u = wx[x], p = lat[r0 + a] + (lat[r0 + b] - lat[r0 + a]) * u, q = lat[r1 + a] + (lat[r1 + b] - lat[r1 + a]) * u; NOI[y * N + x] += amp * (p + (q - p) * wy); } }
    tot += amp; amp *= .55;
  }
  for (let i = 0; i < NOI.length; i++) NOI[i] /= tot;
}

class Paint {
  constructor(N, seed) { this.N = N; this.k = N / 1024; const n = N * N; this.H = new Float32Array(n); this.A = new Float32Array(n).fill(.5); this.Ro = new Float32Array(n).fill(.55); this.E = new Float32Array(n); this.W = new Float32Array(n); this.r = makeRng(seed); }
  // raised (z > 0) or sunken (z < 0) rectangle with a sloped rim of b, brightness and roughness shifts
  plate(x, y, w, h, z, b, a, ro) {
    const N = this.N, k = this.k, H = this.H, A = this.A, Ro = this.Ro; b = Math.max(b || 1, .6 / k); a = a || 0; ro = ro || 0;
    const x0 = Math.round(x * k), x1 = Math.max(x0 + 1, Math.round((x + w) * k)), y0 = Math.round(y * k), y1 = Math.max(y0 + 1, Math.round((y + h) * k)), ib = 1 / (b * k);
    for (let py = y0; py < y1; py++) { const row = ((py % N) + N) % N * N, dv = Math.min(py - y0 + .5, y1 - py - .5) * ib; for (let px = x0; px < x1; px++) { const i = row + ((px % N) + N) % N, d = Math.min((px - x0 + .5) * ib, (x1 - px - .5) * ib, dv); H[i] += d >= 1 ? z : z * d; A[i] += a; Ro[i] += ro; } }
  }
  line(x, y, w, h, z, a) { // a cut line: dark, dirty
    const N = this.N, k = this.k, x0 = Math.round(x * k), x1 = Math.max(x0 + 1, Math.round((x + w) * k)), y0 = Math.round(y * k), y1 = Math.max(y0 + 1, Math.round((y + h) * k));
    for (let py = y0; py < y1; py++) { const row = ((py % N) + N) % N * N; for (let px = x0; px < x1; px++) { const i = row + ((px % N) + N) % N; this.H[i] -= z; this.A[i] *= a === undefined ? .55 : a; this.Ro[i] = Math.min(1, this.Ro[i] + .15); } }
  }
  disc(x, y, r, z, b, a, dome) {
    const N = this.N, k = this.k, R1 = r * k, cx = x * k, cy = y * k, B = Math.max(.7, b * k);
    for (let py = Math.floor(cy - R1); py <= cy + R1; py++) { const row = ((py % N) + N) % N * N; for (let px = Math.floor(cx - R1); px <= cx + R1; px++) { const d = Math.hypot(px + .5 - cx, py + .5 - cy); if (d > R1) continue; const i = row + ((px % N) + N) % N, q = dome ? Math.sqrt(Math.max(0, 1 - (d / R1) ** 2)) : Math.min(1, (R1 - d) / B); this.H[i] += z * q; this.A[i] += (a || 0) * Math.min(1, q * 2); } }
  }
  ring(x, y, r0, r1, z) { this.disc(x, y, r1, z, 1.5); this.disc(x, y, r0, -z, 1.5); }
  pipe(x, y, len, r, vert, z, a) { // half-round conduit
    const N = this.N, k = this.k, H = this.H, w = r * 2, W = vert ? w : len, L = vert ? len : w, x0 = Math.round(x * k), x1 = Math.round((x + W) * k), y0 = Math.round(y * k), y1 = Math.max(y0 + 1, Math.round((y + L) * k)), rk = Math.max(.8, r * k);
    for (let py = y0; py < y1; py++) { const row = ((py % N) + N) % N * N; for (let px = x0; px < x1; px++) { const i = row + ((px % N) + N) % N, d = vert ? (px - x0 + .5) / rk - 1 : (py - y0 + .5) / rk - 1, q = 1 - d * d; if (q > 0) { H[i] += z * Math.sqrt(q); this.A[i] += a || 0; } } }
  }
  glow(x, y, w, h, e, soft) { const N = this.N, k = this.k, x0 = Math.round(x * k), x1 = Math.max(x0 + 1, Math.round((x + w) * k)), y0 = Math.round(y * k), y1 = Math.max(y0 + 1, Math.round((y + h) * k)), s = Math.max(1, (soft || 1) * k); for (let py = y0; py < y1; py++) { const row = ((py % N) + N) % N * N; for (let px = x0; px < x1; px++) { const i = row + ((px % N) + N) % N, d = Math.min(1, Math.min(px - x0 + .5, x1 - px - .5, py - y0 + .5, y1 - py - .5) / s); this.E[i] = Math.max(this.E[i], e * d); } } }
  dim(x, y, w, h, f) { const N = this.N, k = this.k, x0 = Math.round(x * k), x1 = Math.max(x0 + 1, Math.round((x + w) * k)), y0 = Math.round(y * k), y1 = Math.max(y0 + 1, Math.round((y + h) * k)); for (let py = y0; py < y1; py++) { const row = ((py % N) + N) % N * N; for (let px = x0; px < x1; px++) this.E[row + ((px % N) + N) % N] *= f; } }
  bolts(x, y, w, h, step, r, z) { const n = Math.max(1, Math.round(w / step)), m = Math.max(1, Math.round(h / step)); for (let i = 0; i <= n; i++) { this.disc(x + w * i / n, y, r, z, 1, -.02, true); this.disc(x + w * i / n, y + h, r, z, 1, -.02, true); } for (let j = 1; j < m; j++) { this.disc(x, y + h * j / m, r, z, 1, -.02, true); this.disc(x + w, y + h * j / m, r, z, 1, -.02, true); } }
  slats(x, y, w, h, n, vert, z, e) { const s = (vert ? w : h) / n; for (let i = 0; i < n; i++) { if (vert) { this.plate(x + i * s, y, s * .5, h, -z, 1.6, -.14, .1); if (e) this.glow(x + i * s + s * .1, y + 2, s * .3, h - 4, e, 1.5); } else { this.plate(x, y + i * s, w, s * .5, -z, 1.6, -.14, .1); if (e) this.glow(x + 2, y + i * s + s * .1, w - 4, s * .3, e, 1.5); } } }
  text(str, x, y, size, a, z) { // stencil lettering pressed into brightness
    const c = Paint.cv || (Paint.cv = document.createElement('canvas')), k = this.k, N = this.N, hh = Math.ceil(size * 1.3 * k), g = c.getContext('2d', { willReadFrequently: true }); c.width = Math.max(4, Math.ceil(str.length * size * .75 * k)); c.height = Math.max(4, hh);
    g.fillStyle = '#fff'; g.font = `700 ${size * k}px Bulkhead, "Arial Narrow", Arial, sans-serif`; g.textBaseline = 'middle'; g.fillText(str, 0, hh / 2); const d = g.getImageData(0, 0, c.width, c.height).data, X = Math.round(x * k), Y = Math.round(y * k);
    for (let j = 0; j < c.height; j++) for (let i = 0; i < c.width; i++) { const v = d[(j * c.width + i) * 4 + 3] / 255; if (v > .02) { const q = (((Y + j) % N) + N) % N * N + (((X + i) % N) + N) % N; this.A[q] = lerp(this.A[q], a, v * .85); if (z) this.H[q] += z * v; } }
  }
  each(f) { const N = this.N, k = 1 / this.k; for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) f(i, (x + .5) * k, (y + .5) * k); }
  noise(u, v) { const N = this.N, x = ((Math.floor(u * this.k) % N) + N) % N, y = ((Math.floor(v * this.k) % N) + N) % N; return NOI[y * N + x]; }
  blur(src, rad) { // wrapped box blur, twice
    const N = this.N, r = Math.max(1, Math.round(rad * this.k)), n = r * 2 + 1; let a = src, b = new Float32Array(N * N), t = new Float32Array(N * N);
    for (let pass = 0; pass < 2; pass++) {
      for (let y = 0; y < N; y++) { const o = y * N; let s = 0; for (let i = -r; i <= r; i++) s += a[o + ((i % N) + N) % N]; for (let x = 0; x < N; x++) { t[o + x] = s / n; s += a[o + (x + r + 1) % N] - a[o + ((x - r) % N + N) % N]; } }
      for (let x = 0; x < N; x++) { let s = 0; for (let i = -r; i <= r; i++) s += t[(((i % N) + N) % N) * N + x]; for (let y = 0; y < N; y++) { b[y * N + x] = s / n; s += t[((y + r + 1) % N) * N + x] - t[(((y - r) % N + N) % N) * N + x]; } }
      if (pass === 0) { a = b; b = new Float32Array(N * N); }
    } return b;
  }
  // heights become slopes, crevices darken, sharp edges wear to bare metal
  pack(o) {
    const N = this.N, n = N * N, H = this.H, k = this.k, b1 = this.blur(H, 5), b2 = this.blur(H, 26), nr = new Uint8Array(n * 4), ma = new Uint8Array(n * 4), c8 = (v) => v <= 0 ? 0 : v >= 1 ? 255 : (v * 255 + .5) | 0, st = (o.st || 1) * .5 * k, ao1 = o.ao1 === undefined ? .10 : o.ao1, ao2 = o.ao2 === undefined ? .05 : o.ao2, we = o.wear === undefined ? .16 : o.wear;
    let lo = 1e9, hi = -1e9; for (let i = 0; i < n; i += 7) { lo = Math.min(lo, H[i]); hi = Math.max(hi, H[i]); } const hs = 1 / Math.max(1e-3, hi - lo);
    for (let y = 0; y < N; y++) { const yu = ((y + N - 1) % N) * N, yd = ((y + 1) % N) * N, yo = y * N; for (let x = 0; x < N; x++) { const i = yo + x, j = i * 4, sx = (H[yo + (x + N - 1) % N] - H[yo + (x + 1) % N]) * st, sy = (H[yu + x] - H[yd + x]) * st, nz = NOI[i];
      const ao = clamp(1 - Math.max(0, b1[i] - H[i]) * ao1 - Math.max(0, b2[i] - H[i]) * ao2, .12, 1), edge = Math.max(0, H[i] - b1[i]) * we;
      nr[j] = c8(sx * .25 + .5); nr[j + 1] = c8(sy * .25 + .5); nr[j + 2] = c8(ao); nr[j + 3] = c8((H[i] - lo) * hs);
      const w = clamp(this.W[i] + edge * smooth(.40, .62, nz), 0, 1); ma[j] = c8(this.A[i] + (nz - .5) * (o.mott === undefined ? .16 : o.mott)); ma[j + 1] = c8(this.Ro[i] + (nz - .5) * .3 - w * .15); ma[j + 2] = c8(this.E[i]); ma[j + 3] = c8(w); } }
    return [nr, ma];
  }
}

const WORDS = ['NO STEP', 'VENT', 'LOX', 'RCS 04', 'HATCH 12', 'PURGE', 'DO NOT PAINT', 'BUS B', 'FUEL', 'CUT HERE', 'LIFT', 'AX-7', 'COOLANT', 'GND', 'SEC 9', 'VLV 31', 'PRESS', 'HV'];
// strakes: rows of plates running along the hull, wrapped at both edges
function strakes(P, rows, cb) { const r = P.r; let y = 0; const hs = []; while (y < 1024 - rows[0]) { const h = Math.min(1024 - y, Math.round(r.range(rows[0], rows[1]))); hs.push([y, h]); y += h; } if (y < 1024) hs[hs.length - 1][1] += 1024 - y;
  for (const [y0, h] of hs) { const off = r.range(0, 1024); let x = 0; while (x < 1024) { let w = r.range(rows[2], rows[3]); if (1024 - x - w < rows[2]) w = 1024 - x; cb(x + off, y0, w, h); x += w; } } }

const PAINTERS = [
  (P) => { // PLATE: big armour strakes with seams, bolts, hatches and conduits
    const r = P.r; P.Ro.fill(.52);
    strakes(P, [92, 210, 130, 420], (x, y, w, h) => {
      const z = r.pick([0, .9, 1.7, 2.6, 3.4]), g = r.pick([1.6, 2.2, 3]); P.line(x, y, w, g, 3.2); P.line(x, y, g, h, 3.2); P.plate(x + g, y + g, w - g * 2, h - g * 2, z, 2.4, r.range(-.075, .075), r.range(-.09, .09));
      const k = r(); if (k < .30) P.bolts(x + g + 8, y + g + 8, w - g * 2 - 16, h - g * 2 - 16, 26, 2.3, 1.5); else if (k < .5) { const m = r.range(12, 22); P.plate(x + m, y + m, w - m * 2, h - m * 2, r.pick([-1.8, 1.8]), 2, r.range(-.05, .05)); if (r() < .5) P.bolts(x + m + 8, y + m + 8, w - m * 2 - 16, h - m * 2 - 16, 34, 2, 1.2); }
      else if (k < .64) { const n = r.int(2, 4); for (let i = 1; i < n; i++) P.line(x + w * i / n, y + 4, 1.6, h - 8, 1.8); }
      if (r() < .26) { const hw = r.range(34, 62), hh = Math.min(h - 26, r.range(28, 48)), hx = x + r.range(16, Math.max(17, w - hw - 16)), hy = y + r.range(12, Math.max(13, h - hh - 12)); P.line(hx - 2, hy - 2, hw + 4, 2, 2.5); P.line(hx - 2, hy + hh, hw + 4, 2, 2.5); P.line(hx - 2, hy, 2, hh, 2.5); P.line(hx + hw, hy, 2, hh, 2.5); P.plate(hx, hy, hw, hh, 1.4, 2, r.range(-.1, .1)); P.plate(hx + hw * .3, hy + hh * .42, hw * .4, hh * .16, 1.6, 1.2, -.08); P.bolts(hx + 5, hy + 5, hw - 10, hh - 10, 60, 1.8, 1.2); }
      if (r() < .15) { const sw = r.range(40, 90), sh = r.range(20, 36); P.plate(x + 14, y + h - sh - 14, sw, sh, -1, 1.5, -.05); P.slats(x + 18, y + h - sh - 11, sw - 8, sh - 6, 5, false, 3.4); }
      if (r() < .34) P.text(r.pick(WORDS), x + 12, y + 10, r.range(9, 15), r() < .5 ? .82 : .2);
    });
    for (let i = 0; i < 6; i++) { const y = r.range(0, 1024), x = r.range(0, 1024), l = r.range(300, 760), rr_ = r.range(3, 7); P.pipe(x, y, l, rr_, false, rr_ * .9, -.03); for (let q = 20; q < l; q += r.range(60, 96)) P.plate(x + q, y - 4, 10, rr_ * 2 + 8, rr_ * .7, 1.4, .04); }
    for (let i = 0; i < 5; i++) { const x = r.range(0, 1024), y = r.range(0, 1024), l = r.range(110, 330); P.pipe(x, y, l, 4, true, 3.6, -.04); }
    for (let i = 0; i < 130; i++) { const s = r.range(1.2, 5); P.disc(r.range(0, 1024), r.range(0, 1024), s, -s * .6, s * .8, -.12); }
    const N = P.N; P.each((i, u, v) => { const s = P.noise(u * .25, v * 4 + 300), q = P.noise(u + 211, v + 77); P.A[i] += (s - .5) * .10; P.Ro[i] += (s - .5) * .20; P.H[i] += (q - .5) * .28; if (q > .68) P.W[i] = Math.max(P.W[i], (q - .68) * 1.7); });
    return { st: 1, wear: .22, mott: .07 };
  },
  (P) => { // MECH: tight service panels, conduits, junction boxes
    const r = P.r; P.Ro.fill(.5);
    strakes(P, [54, 130, 60, 230], (x, y, w, h) => {
      P.line(x, y, w, 2, 3.4); P.line(x, y, 2, h, 3.4); P.plate(x + 2, y + 2, w - 4, h - 4, r.pick([-2.6, 0, 1.6, 3.4, 5]), 2.4, r.range(-.12, .1), r.range(-.12, .1)); const k = r();
      if (k < .22) { const n = r.int(2, 6), s = (h - 14) / n; for (let i = 0; i < n; i++) P.pipe(x, y + 7 + i * s, w, Math.min(6, s * .42), false, Math.min(6, s * .42), r.range(-.12, .08)); P.plate(x + w * .4, y + 4, 12, h - 8, 5.5, 1.6, .05); }
      else if (k < .42) { const n = r.int(2, 5), m = r.int(1, 3), a = (w - 12) / n, b = (h - 12) / m; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) if (r() < .8) P.plate(x + 6 + i * a + 2, y + 6 + j * b + 2, a - 4, b - 4, r.range(1, 6), 2, r.range(-.14, .12)); }
      else if (k < .54) P.slats(x + 8, y + 8, w - 16, h - 16, Math.max(3, Math.round((h - 16) / 11)), false, 4.5);
      else if (k < .64) { const q = Math.min(w, h) * .33; P.ring(x + w * .5, y + h * .5, q * .55, q, 3.2); P.disc(x + w * .5, y + h * .5, q * .45, 2.4, 2, -.1, true); for (let i = 0; i < 8; i++) P.disc(x + w * .5 + Math.cos(i * TAU / 8) * q * .78, y + h * .5 + Math.sin(i * TAU / 8) * q * .78, 2, 1.6, 1, 0, true); }
      else if (k < .8) P.bolts(x + 9, y + 9, w - 18, h - 18, 20, 2, 1.6);
      if (r() < .2) P.text(r.pick(WORDS), x + 8, y + 7, 11, r() < .5 ? .8 : .2); if (r() < .05) P.glow(x + 9, y + h - 14, 7, 4, .8);
    });
    for (let i = 0; i < 26; i++) { const v = r() < .45, rr_ = r.range(2.4, 7); P.pipe(r.range(0, 1024), r.range(0, 1024), r.range(80, 420), rr_, v, rr_ * 1.1, r.range(-.12, .06)); }
    for (let i = 0; i < 60; i++) { const w = r.range(8, 30), h = r.range(8, 30); P.plate(r.range(0, 1024), r.range(0, 1024), w, h, r.range(2, 6), 1.6, r.range(-.15, .1)); }
    P.each((i, u, v) => { P.H[i] += (P.noise(u + 60, v + 510) - .5) * .25; }); return { st: 1, wear: .16, mott: .08 };
  },
  (P) => { // GREEB: a city of machinery for the bottoms of trenches
    const r = P.r; P.Ro.fill(.46); P.A.fill(.40);
    for (let i = 0; i < 90; i++) { const w = r.range(70, 240), h = r.range(50, 200); P.plate(r.range(0, 1024), r.range(0, 1024), w, h, r.range(1.5, 6), 2.4, r.range(-.06, .06)); }
    for (let i = 0; i < 46; i++) { const v = r() < .5, q = r.range(5, 15); P.pipe(r.range(0, 1024), r.range(0, 1024), r.range(120, 620), q, v, q * .95, r.range(-.08, .1)); }
    for (let i = 0; i < 430; i++) { const w = r.range(9, 62), h = r.range(8, 54), x = r.range(0, 1024), y = r.range(0, 1024); P.plate(x, y, w, h, r.range(2, 9), 2, r.range(-.12, .14)); if (w > 36 && h > 22 && r() < .4) P.slats(x + 5, y + 5, w - 10, h - 10, 4, r() < .5, 4); }
    for (let i = 0; i < 26; i++) { const q = r.range(10, 34), x = r.range(0, 1024), y = r.range(0, 1024); P.disc(x, y, q, r.range(4, 10), 3, r.range(-.06, .1)); P.ring(x, y, q * .5, q * .72, 2.4); if (r() < .4) P.disc(x, y, q * .4, -5, 3, -.12); }
    for (let i = 0; i < 60; i++) { const v = r() < .5, q = r.range(1.8, 4); P.pipe(r.range(0, 1024), r.range(0, 1024), r.range(60, 380), q, v, q * 1.4, r.range(-.1, .16)); }
    for (let i = 0; i < 34; i++) P.glow(r.range(0, 1024), r.range(0, 1024), r.range(4, 11), r.range(3, 5), r.range(.5, 1));
    return { st: .85, ao1: .07, ao2: .055, wear: .08 };
  },
  (P) => { // DECKS: four decks of windows
    const r = P.r; P.Ro.fill(.5);
    for (let d = 0; d < 4; d++) {
      const y = d * 256; P.plate(0, y, 1024, 34, 6, 3, .04); P.line(0, y + 34, 1024, 3, 2.5); P.bolts(16, y + 10, 992, 0, 48, 2.4, 1.6); let x = 0; const kind = r.pick([0, 0, 1, 2]);
      while (x < 1024) { const w = Math.min(1024 - x, r.pick([128, 192, 256])); P.line(x, y + 37, 2.5, 219, 3); P.plate(x + 3, y + 40, w - 6, 212, r.range(0, 1.8), 2.6, r.range(-.07, .06), r.range(-.06, .08)); const k = r();
        if (k < .68) { const ww = kind === 1 ? 82 : kind === 2 ? 44 : 60, hh = kind === 1 ? 58 : kind === 2 ? 96 : 78, n = Math.max(1, Math.floor((w - 14) / (ww + 26))), s = (w - 6) / n, on = r() < .74; for (let i = 0; i < n; i++) { const wx = x + 3 + s * i + (s - ww) / 2, wy = y + 40 + (212 - hh) * .42; P.plate(wx - 7, wy - 7, ww + 14, hh + 14, 2.6, 2.4, -.05); P.plate(wx, wy, ww, hh, -7.5, 2.2, -.3, -.3); if (on && r() < .86) { P.glow(wx + 2, wy + 2, ww - 4, hh - 4, r.range(.45, 1), 5); if (r() < .4) P.dim(wx + ww * r.range(.1, .7), wy + hh * r.range(.4, .6), ww * r.range(.12, .3), hh * .6, .25); if (r() < .3) P.dim(wx, wy + hh * .3, ww, 3, .3); } } }
        else if (k < .82) P.slats(x + 20, y + 78, w - 40, 110, 9, false, 5); else { for (let i = 0; i < 4; i++) P.pipe(x, y + 70 + i * 34, w, 9, false, 8, r.range(-.08, .04)); P.plate(x + w * .4, y + 60, 22, 150, 9, 2, .05); }
        x += w; }
    }
    return { st: .9, wear: .10 };
  },
  (P) => { // GRILLE: radiator slats, glowing between when hot
    P.Ro.fill(.42); for (let j = 0; j < 2; j++) { P.slats(26, j * 512 + 30, 460, 452, 8, false, 15, 1); P.slats(538, j * 512 + 30, 460, 452, 8, false, 15, 1); P.plate(0, j * 512, 1024, 26, 6, 4, .06); } for (let i = 0; i < 2; i++) { P.plate(i * 512 - 13, 0, 26, 1024, 6, 4, .06); P.bolts(i * 512, 13, 0, 1000, 64, 4, 3); }
    return { st: .8, wear: .1, ao1: .05 };
  },
  (P) => { // TORN: a cut through decks: plates, beams, wiring and what still burns
    const r = P.r; P.A.fill(.30); P.Ro.fill(.75); P.each((i, u, v) => { const q = P.noise(u * 2, v * 2); P.H[i] -= 10 + q * 10; P.E[i] = smooth(.60, .78, P.noise(u + 350, v + 120)) * .55; });
    for (let d = 0; d < 4; d++) { const y = d * 256 + r.range(-12, 12); P.plate(0, y, 1024, 30, 22, 5, .10); P.each((i, u, v) => { const q = Math.abs(v - y - 15); if (q < 20) P.H[i] += (P.noise(u * 3, v) - .5) * 12; }); let x = r.range(0, 80); while (x < 1024) { P.plate(x, y + 26, r.range(10, 22), 232, r.range(10, 20), 4, r.range(-.04, .08)); x += r.range(60, 210); } for (let i = 0; i < 6; i++) { const q = r.range(3, 9); P.pipe(r.range(0, 1024), y + r.range(40, 230), r.range(80, 340), q, false, q * 2, r.range(-.05, .08)); } for (let i = 0; i < 7; i++) P.plate(r.range(0, 1024), y + r.range(60, 190), r.range(20, 80), r.range(20, 60), r.range(4, 14), 3, r.range(-.08, .08)); }
    P.each((i, u, v) => { const e = P.E[i]; P.E[i] = clamp(e * 1.2 + smooth(-2, 9, P.H[i]) * smooth(.52, .75, P.noise(u + 640, v * 2)) * .5, 0, 1); P.A[i] *= .75; }); return { st: .7, wear: .02, ao1: .03, ao2: .02, mott: .3 };
  },
  (P) => { // FINE: painted metal seen from arm's length
    const r = P.r; P.Ro.fill(.48);
    for (let i = 0; i < 12; i++) { const v = r() < .5; if (v) P.line(r.range(0, 1024), 0, 1.6, 1024, 1.8, .7); else P.line(0, r.range(0, 1024), 1024, 1.6, 1.8, .7); }
    for (let i = 0; i < 9; i++) { const w = r.range(90, 300), h = r.range(60, 210), x = r.range(0, 1024), y = r.range(0, 1024); P.plate(x, y, w, h, 2.2, 3, r.range(-.04, .04)); for (const [a, b] of [[12, 12], [w - 12, 12], [12, h - 12], [w - 12, h - 12]]) { P.disc(x + a, y + b, 6, 2, 2, -.06, true); P.line(x + a - 4, y + b - .8, 8, 1.6, 1.5, .8); } }
    for (let i = 0; i < 240; i++) { let x = r.range(0, 1024), y = r.range(0, 1024); const a = r.range(-.5, .5) + (r() < .3 ? PI / 2 : 0), l = r.range(12, 130), w = r.range(.25, 1); for (let q = 0; q < l; q++) { const X = ((x | 0) + 1024) % 1024, Y = ((y | 0) + 1024) % 1024, k = P.k, ii = Math.floor(Y * k) * P.N + Math.floor(X * k); P.W[ii] = Math.max(P.W[ii], w * .7); P.H[ii] -= .35; x += Math.cos(a); y += Math.sin(a); } }
    for (let i = 0; i < 9; i++) P.text(r.pick(WORDS), r.range(0, 1024), r.range(0, 1024), r.range(12, 24), .85);
    P.each((i, u, v) => { const g = P.noise(u * .5, v * 6), q = P.noise(u + 111, v + 222); P.A[i] += (g - .5) * .05; P.Ro[i] += (g - .5) * .16 + (q - .5) * .28; P.H[i] += (g - .5) * .5; if (q > .62) P.W[i] = Math.max(P.W[i], (q - .62) * 1.6); }); return { st: 1, wear: .24, mott: .08 };
  },
  (P) => { // ROCK
    const r = P.r; P.Ro.fill(.92); P.each((i, u, v) => { const a = P.noise(u, v), b = P.noise(u * 2 + 90, v * 2 + 41), c = 1 - Math.abs(P.noise(u + 500, v + 220) - .5) * 2; P.H[i] = (a - .5) * 90 + (b - .5) * 26 - Math.pow(c, 9) * 14; P.A[i] = .5 + (b - .5) * .4 - Math.pow(c, 9) * .16; });
    for (let i = 0; i < 70; i++) { const q = Math.pow(r(), 2.4) * 74 + 6, x = r.range(0, 1024), y = r.range(0, 1024); P.disc(x, y, q * 1.25, q * .16, q * .3, .03); P.disc(x, y, q, -q * .42, q * .8, -.05); } return { st: .55, wear: 0, ao1: .02, ao2: .02 };
  },
];

const TEXS = { n: 0 };
async function paintSurfaces(N, step) {
  if (TEXS.n === N) return; paintNoise(N); const lv = Math.floor(Math.log2(N)) + 1;
  for (const k of ['nrm', 'mat']) if (TEXS[k]) gl.deleteTexture(TEXS[k]);
  const mk = () => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, lv, gl.RGBA8, N, N, NLAY); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR); return t; };
  TEXS.nrm = mk(); TEXS.mat = mk(); TEXS.n = N;
  for (let l = 0; l < NLAY; l++) {
    const P = new Paint(N, 1000 + l * 17), o = PAINTERS[l](P), [a, b] = P.pack(o);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, TEXS.nrm); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, l, N, N, 1, gl.RGBA, gl.UNSIGNED_BYTE, a);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, TEXS.mat); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, l, N, N, 1, gl.RGBA, gl.UNSIGNED_BYTE, b); await step(l + 1, NLAY);
  }
  for (const k of ['nrm', 'mat']) { gl.bindTexture(gl.TEXTURE_2D_ARRAY, TEXS[k]); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); }
  surfaceAniso();
}
function surfaceAniso() { if (EXT_ANISO) for (const k of ['nrm', 'mat']) { gl.bindTexture(gl.TEXTURE_2D_ARRAY, TEXS[k]); gl.texParameterf(gl.TEXTURE_2D_ARRAY, EXT_ANISO.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(QUALITY[QI].aniso, gl.getParameter(EXT_ANISO.MAX_TEXTURE_MAX_ANISOTROPY_EXT))); } }

// wrapping 3D noise: r = soft clouds, g = finer clouds, b = billows (cell noise), a = finest grain
function paintNoise3D() {
  const S = 64, o = new Uint8Array(S * S * S * 4), f = makeRng(5);
  // gradient noise that repeats after P cells (smoother than value noise: no lattice shows through)
  const add = (dst, P, amp) => { const N3 = P * P * P, gx = new Float32Array(N3), gy = new Float32Array(N3), gz = new Float32Array(N3); for (let i = 0; i < N3; i++) { const d = rdir(f); gx[i] = d[0]; gy[i] = d[1]; gz[i] = d[2]; } const c0 = [], c1 = [], fr_ = [], w = []; for (let i = 0; i < S; i++) { const t = (i + .37) / S * P, a = Math.floor(t), u = t - a; c0.push(a % P); c1.push((a + 1) % P); fr_.push(u); w.push(u * u * u * (u * (u * 6 - 15) + 10)); }
    for (let z = 0, i = 0; z < S; z++) for (let y = 0; y < S; y++) { const z0 = c0[z] * P * P, z1 = c1[z] * P * P, y0 = c0[y] * P, y1 = c1[y] * P, dy = fr_[y], dz = fr_[z], wy = w[y], wz = w[z]; for (let x = 0; x < S; x++, i++) { const p = c0[x], q = c1[x], u = w[x], dx = fr_[x], g = (k, a, b, c) => gx[k] * a + gy[k] * b + gz[k] * c, m = (b, by, bz) => { const s = g(b + p, dx, by, bz), t = g(b + q, dx - 1, by, bz); return s + (t - s) * u; }; const a0 = m(z0 + y0, dy, dz), a1 = m(z0 + y1, dy - 1, dz), b0 = m(z1 + y0, dy, dz - 1), b1 = m(z1 + y1, dy - 1, dz - 1), l = a0 + (a1 - a0) * wy, h = b0 + (b1 - b0) * wy; dst[i] += amp * (l + (h - l) * wz); } } };
  const n = S * S * S, A = new Float32Array(n), B = new Float32Array(n), D = new Float32Array(n); add(A, 4, .5); add(A, 8, .28); add(A, 16, .15); add(A, 32, .07); add(B, 8, .5); add(B, 16, .3); add(B, 32, .2); add(D, 32, 1);
  const C = new Float32Array(n), G = 6, pts = []; for (let i = 0; i < G * G * G; i++) pts.push([f(), f(), f()]);
  for (let z = 0, i = 0; z < S; z++) for (let y = 0; y < S; y++) for (let x = 0; x < S; x++, i++) { const X = x / S * G, Y = y / S * G, Z = z / S * G, ix = X | 0, iy = Y | 0, iz = Z | 0; let m = 9; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) { const p = pts[((iz + a + G) % G * G + (iy + b + G) % G) * G + (ix + c + G) % G], dx = ix + c + p[0] - X, dy = iy + b + p[1] - Y, dz = iz + a + p[2] - Z, d = dx * dx + dy * dy + dz * dz; if (d < m) m = d; } C[i] = 1 - Math.sqrt(m) / 1.15; }
  const put = (src, ch, dev) => { let m = 0, v = 0; for (let i = 0; i < n; i++) m += src[i]; m /= n; for (let i = 0; i < n; i++) v += (src[i] - m) ** 2; const k = dev / Math.sqrt(v / n); for (let i = 0; i < n; i++) o[i * 4 + ch] = clamp((.5 + (src[i] - m) * k) * 255 + .5, 0, 255); }; put(A, 0, .165); put(B, 1, .165); put(C, 2, .19); put(D, 3, .2);
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_3D, t); gl.texStorage3D(gl.TEXTURE_3D, 5, gl.RGBA8, S, S, S); gl.texSubImage3D(gl.TEXTURE_3D, 0, 0, 0, 0, S, S, S, gl.RGBA, gl.UNSIGNED_BYTE, o); gl.generateMipmap(gl.TEXTURE_3D);
  for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, p, gl.REPEAT); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); TEXS.n3 = t;
}

// sprite atlas, 4 x 4 cells: r = shape, g = second shape (light side of smoke, ragged version)
const SP_GLOW = 0, SP_STAR = 1, SP_RING = 2, SP_STREAK = 3, SP_SMOKE = 4, SP_HEX = 8, SP_DOT = 9, SP_ARC = 10, SP_BURST = 11, SP_BLOT = 12, SP_LINE = 13, SP_SHARD = 14, SP_HALO = 15;
function paintSprites() {
  const C = 128, N = C * 4, o = new Uint8Array(N * N * 4), f = makeRng(33); paintNoiseIf();
  const cell = (id, fn) => { const cx = id % 4 * C, cy = (id >> 2) * C; for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) { const u = (x + .5) / C * 2 - 1, v = (y + .5) / C * 2 - 1, r = Math.hypot(u, v), e = smooth(1, .9, Math.max(Math.abs(u), Math.abs(v))), [a, b] = fn(u, v, r), i = ((cy + y) * N + cx + x) * 4; o[i] = clamp(a * e * 255 + .5, 0, 255); o[i + 1] = clamp((b || 0) * e * 255 + .5, 0, 255); o[i + 3] = 255; } };
  const nz = (u, v, s, k) => { const n = NOIN, x = ((Math.floor((u * .5 + .5) * n * s + k * 97) % n) + n) % n, y = ((Math.floor((v * .5 + .5) * n * s + k * 211) % n) + n) % n; return NOI[y * n + x]; };
  cell(SP_GLOW, (u, v, r) => [Math.pow(Math.max(0, 1 - r), 2.6) * .7 + Math.exp(-r * r * 26) * .5, 0]);
  cell(SP_STAR, (u, v, r) => { const s = (a, b, w) => Math.exp(-Math.abs(b) * w) * Math.pow(Math.max(0, 1 - Math.abs(a)), 2.2), d = Math.SQRT1_2; return [Math.exp(-r * r * 60) + s(u, v, 46) * .8 + s(v, u, 46) * .8 + (s((u + v) * d, (u - v) * d, 70) + s((u - v) * d, (u + v) * d, 70)) * .25 + Math.pow(Math.max(0, 1 - r), 4) * .3, 0]; });
  cell(SP_RING, (u, v, r) => [Math.exp(-Math.pow((r - .86) / .035, 2)) + Math.exp(-Math.pow(Math.max(0, .86 - r) / .16, 2)) * (r < .86 ? .30 : 0), Math.exp(-Math.pow((r - .86) / .05, 2)) * (nz(Math.atan2(v, u) / PI, r * .1, .5, 3) > .5 ? 1 : .3)]);
  cell(SP_STREAK, (u, v) => { const e = Math.pow(Math.max(0, 1 - u * u), 1.4); return [Math.exp(-v * v * 40 / (e + .05)) * e, Math.exp(-v * v * 9) * e]; });
  for (let k = 0; k < 4; k++) cell(SP_SMOKE + k, (u, v, r) => { const a = nz(u, v, .35, k + 1), b = nz(u, v, .8, k + 9), d = clamp(1.5 * (a * .7 + b * .3) + .42 - r * 1.35 + (b - .5) * .7, 0, 1), l = clamp(.5 + (nz(u + .09, v + .09, .35, k + 1) - a) * -3.2 + (nz(u + .04, v + .04, .8, k + 9) - b) * -1.2 + (u + v) * -.18, 0, 1); return [d * d * (3 - 2 * d) * smooth(1, .62, r), l]; });
  cell(SP_HEX, (u, v) => { const q = Math.max(Math.abs(u) * .866 + Math.abs(v) * .5, Math.abs(v)); return [smooth(.86, .8, q) * (.35 + .65 * smooth(.5, .84, q)), 0]; });
  cell(SP_DOT, (u, v, r) => [Math.exp(-r * r * 9), 0]);
  cell(SP_ARC, (u, v) => { let s = 0, y = 0; for (let k = 1; k < 7; k++) y += Math.sin(u * k * 4.7 + k * k * 1.7) * .24 / k; s = Math.exp(-Math.abs(v - y) * 34) + Math.exp(-Math.abs(v + y * .7 + .1) * 50) * .5 * (u > -.2 ? 1 : 0); return [s * smooth(1, .7, Math.abs(u)), 0]; });
  cell(SP_BURST, (u, v, r) => { const a = Math.atan2(v, u), k = Math.pow(.5 + .5 * Math.sin(a * 5 + 1.3), 3) * .6 + Math.pow(.5 + .5 * Math.sin(a * 13 + r * 2), 5) * .5 + .35; return [clamp(Math.pow(Math.max(0, 1 - r / (k + .2)), 1.6) * 1.2 + Math.exp(-r * r * 30), 0, 1), 0]; });
  cell(SP_BLOT, (u, v, r) => { const a = nz(u, v, .5, 21), b = nz(u, v, 1.2, 5); return [clamp((1 - r * 1.1) * 2.2 + (a - .5) * 3, 0, 1) * smooth(1, .8, r), clamp(b * 1.4 - r * .5, 0, 1)]; });
  cell(SP_LINE, (u, v) => [Math.exp(-Math.abs(v) * 30) * Math.pow(Math.max(0, 1 - Math.abs(u)), 1.6) + Math.exp(-Math.abs(v) * 90) * Math.pow(Math.max(0, 1 - Math.abs(u)), .8) * .5, 0]);
  cell(SP_SHARD, (u, v, r) => { const a = Math.atan2(v, u), k = .55 + .3 * Math.sin(a * 3 + 1) + .15 * Math.sin(a * 7); return [smooth(k, k - .05, r), 0]; });
  cell(SP_HALO, (u, v, r) => [Math.exp(-Math.pow((r - .62) / .16, 2)) * .8, Math.exp(-Math.pow((r - .7) / .1, 2))]);
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 5, gl.RGBA8, N, N); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, N, N, gl.RGBA, gl.UNSIGNED_BYTE, o); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); TEXS.spr = t;
}
function paintNoiseIf() { if (!NOI) paintNoise(512); }

// hull markings: an atlas of white shapes that are multiplied onto lit plates. SIGNS[name] = [u0, v0, u1, v1]
const SIGNS = {};
function paintSigns() {
  const N = 1024, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#fff'; let X = 4, Y = 4, RH = 0;
  const cell = (name, w, h, fn) => { if (X + w + 4 > N) { X = 4; Y += RH + 6; RH = 0; } g.save(); g.translate(X, Y); g.beginPath(); g.rect(0, 0, w, h); g.clip(); fn(w, h); g.restore(); SIGNS[name] = [(X + 1) / N, (Y + 1) / N, (X + w - 1) / N, (Y + h - 1) / N, w / h]; X += w + 6; RH = Math.max(RH, h); };
  const F = (s, w) => { g.font = `${w || 700} ${s}px Bulkhead, "Arial Narrow", Arial, sans-serif`; g.textBaseline = 'middle'; g.textAlign = 'center'; };
  const poly = (...p) => { g.beginPath(); for (let i = 0; i < p.length; i += 2) i ? g.lineTo(p[i], p[i + 1]) : g.moveTo(p[i], p[i + 1]); g.closePath(); g.fill(); };
  cell('hazard', 256, 40, (w, h) => { for (let i = -1; i < 9; i++) poly(i * 32, h, i * 32 + 16, h, i * 32 + 16 + h, 0, i * 32 + h, 0); });
  cell('chev', 128, 64, (w, h) => { for (let i = 0; i < 3; i++) poly(i * 40 + 4, 4, i * 40 + 20, 4, i * 40 + 44, h / 2, i * 40 + 20, h - 4, i * 40 + 4, h - 4, i * 40 + 28, h / 2); });
  cell('bar', 128, 32, (w, h) => g.fillRect(0, 0, w, h)); cell('arrow', 64, 64, (w, h) => poly(32, 4, 58, 34, 40, 34, 40, 60, 24, 60, 24, 34, 6, 34));
  cell('nine', 128, 160, (w, h) => { F(188, 800); g.fillText('9', w / 2, h / 2 + 12); }); for (const s of ['17', '04', '26', '31', '58', 'K2', 'R7']) cell('n' + s, 150, 110, (w, h) => { F(132, 700); g.fillText(s, w / 2, h / 2 + 8); });
  cell('odds', 360, 70, (w, h) => { F(72, 700); g.fillText('LONG ODDS', w / 2, h / 2 + 5); }); cell('light', 420, 70, (w, h) => { F(72, 700); g.fillText('HARBOR LIGHT', w / 2, h / 2 + 5); });
  cell('demand', 460, 66, (w, h) => { F(66, 800); g.fillText('FINAL DEMAND', w / 2, h / 2 + 5); });
  // the Levy: three stacked ledgers cut by a stroke. The Harbor Watch: a lamp over water.
  cell('levy', 200, 200, (w, h) => { for (let i = 0; i < 3; i++) poly(20 + i * 10, 26 + i * 54, 180 - i * 4, 26 + i * 54, 166 - i * 4, 62 + i * 54, 34 + i * 10, 62 + i * 54); g.globalCompositeOperation = 'destination-out'; g.lineWidth = 15; g.beginPath(); g.moveTo(132, 6); g.lineTo(74, 196); g.stroke(); g.globalCompositeOperation = 'source-over'; });
  cell('watch', 200, 200, (w, h) => { g.lineWidth = 13; g.strokeStyle = '#fff'; g.beginPath(); g.arc(100, 100, 86, 0, TAU); g.stroke(); poly(84, 58, 116, 58, 126, 136, 74, 136); g.beginPath(); g.arc(100, 44, 13, 0, TAU); g.fill(); for (let i = 0; i < 2; i++) { g.beginPath(); for (let x = 34; x <= 166; x += 3) g.lineTo(x, 151 + i * 17 + Math.sin(x * .16 + i) * 4); g.lineWidth = 7; g.stroke(); } });
  const words = ['DANGER  LASER APERTURE', 'KEEP CLEAR', 'NO STEP', 'REACTOR VENT', 'INTAKE', 'MUNITIONS', 'ESCAPE HATCH', 'DOCK COLLAR', 'HIGH VOLTAGE', 'BREAK GLASS', 'COOLANT IN', 'DO NOT SHOOT']; words.forEach((s, i) => cell('w' + i, 260, 34, (w, h) => { F(30, 700); g.fillText(s, w / 2, h / 2 + 2); }));
  cell('tick', 256, 24, (w, h) => { for (let i = 0; i < 16; i++) g.fillRect(i * 16, i % 4 ? 12 : 0, 4, 24); }); cell('box', 96, 96, (w, h) => { g.lineWidth = 9; g.strokeStyle = '#fff'; g.strokeRect(8, 8, 80, 80); g.fillRect(40, 40, 16, 16); }); cell('circ', 96, 96, (w, h) => { g.lineWidth = 9; g.strokeStyle = '#fff'; g.beginPath(); g.arc(48, 48, 38, 0, TAU); g.moveTo(48, 0); g.lineTo(48, 96); g.stroke(); });
  cell('code', 120, 50, (w, h) => { const f = makeRng(8); let x = 0; while (x < w) { const s = f.range(2, 8); g.fillRect(x, 0, s, h); x += s + f.range(2, 6); } }); cell('txt', 200, 80, (w, h) => { F(15, 600); g.textAlign = 'left'; for (let i = 0; i < 5; i++) g.fillText(WORDS[(i * 5) % WORDS.length] + ' ' + (1000 + i * 737 % 9000) + ' / ' + WORDS[(i * 7 + 2) % WORDS.length], 0, 9 + i * 16); });
  // worn paint: chips and scratches
  const im = g.getImageData(0, 0, N, N), d = im.data, o = new Uint8Array(N * N); paintNoiseIf(); for (let i = 0; i < N * N; i++) { const x = i % N, y = (i / N) | 0, n = NOI[(y * NOIN / N | 0) * NOIN + (x * NOIN / N | 0)], m = NOI[((y * 3) % NOIN) * NOIN + (x * 2) % NOIN]; o[i] = d[i * 4 + 3] * clamp(1.25 - smooth(.56, .74, n) * .9 - smooth(.62, .8, m) * .8, 0, 1); }
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texStorage2D(gl.TEXTURE_2D, 11, gl.R8, N, N); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, N, N, gl.RED, gl.UNSIGNED_BYTE, o); gl.generateMipmap(gl.TEXTURE_2D); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); if (EXT_ANISO) gl.texParameterf(gl.TEXTURE_2D, EXT_ANISO.TEXTURE_MAX_ANISOTROPY_EXT, 8); TEXS.sign = t;
}

// the canopy glass: r = dust and smears, g = fine scratches, b = cracks (value = damage at which the crack shows)
function paintGlass() {
  const W = 1024, H = 512, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true }), f = makeRng(12), o = new Uint8Array(W * H * 4), grab = (ch) => { const d = g.getImageData(0, 0, W, H).data; for (let i = 0; i < W * H; i++) o[i * 4 + ch] = d[i * 4]; g.fillStyle = '#000'; g.fillRect(0, 0, W, H); };
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.lineCap = 'round';
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(255,255,255,${f.range(.05, .5)})`; g.beginPath(); g.arc(f() * W, f() * H, Math.pow(f(), 5) * 3.2 + .4, 0, TAU); g.fill(); } for (let i = 0; i < 22; i++) { const x = f() * W, y = f() * H, l = f.range(60, 240), a = f.range(-.6, .6); g.strokeStyle = `rgba(255,255,255,${f.range(.015, .05)})`; g.lineWidth = f.range(14, 46); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l * .5, y + l * a, x + l, y + l * a * .6); g.stroke(); } grab(0);
  for (let i = 0; i < 420; i++) { const x = f() * W, y = f() * H, a = f() * TAU, l = f.range(5, 34), b = f.range(-.6, .6); g.strokeStyle = `rgba(255,255,255,${f.range(.08, .6)})`; g.lineWidth = f.range(.5, 1.1); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * .5 + b * l * .3, y + Math.sin(a) * l * .5, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); } grab(1);
  const crack = (x, y, n, len, val) => { for (let i = 0; i < n; i++) { let a = i / n * TAU + f.range(-.3, .3), px = x, py = y, l = len * f.range(.5, 1.15); g.strokeStyle = `rgb(${val},${val},${val})`; g.lineWidth = f.range(1, 2.4); g.beginPath(); g.moveTo(px, py); while (l > 0) { const s = f.range(8, 30); a += f.range(-.42, .42); px += Math.cos(a) * s; py += Math.sin(a) * s; l -= s; g.lineTo(px, py); if (f() < .22) { const b = a + f.sign() * f.range(.5, 1.2), q = f.range(12, 52); g.lineTo(px + Math.cos(b) * q, py + Math.sin(b) * q); g.moveTo(px, py); } } g.stroke(); } for (let k = 1; k < 3; k++) { g.lineWidth = 1; g.beginPath(); for (let i = 0; i <= 14; i++) { const a = i / 14 * TAU, r = len * .16 * k * f.range(.8, 1.2); g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.stroke(); } };
  crack(W * .86, H * .24, 9, 150, 250); crack(W * .10, H * .70, 8, 130, 190); crack(W * .70, H * .92, 8, 170, 130); crack(W * .22, H * .10, 8, 150, 80); grab(2); for (let i = 0; i < W * H; i++) o[i * 4 + 3] = 255;
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, W, H); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, o); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); TEXS.glass = t;
}

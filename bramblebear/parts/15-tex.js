// ---------- procedural textures: painted once at boot, no image files ----------
// Ground and bark are texture arrays (albedo + height, and a matching normal map). Leaves are one atlas with
// alpha. Water gets a ripple normal map and a foam sheet. Everything tiles.
const TEX = {};
// periodic value noise and worley, so every sheet wraps cleanly
function pnoise(x, y, px, py, seed = 0) {
  const xi = Math.floor(x), yi = Math.floor(y); let fx = x - xi, fy = y - yi;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  const x0 = ((xi % px) + px) % px, x1 = (x0 + 1) % px, y0 = ((yi % py) + py) % py, y1 = (y0 + 1) % py;
  const a = hash2(x0 + seed * 131, y0), b = hash2(x1 + seed * 131, y0), c = hash2(x0 + seed * 131, y1), d = hash2(x1 + seed * 131, y1);
  return lerp(lerp(a, b, fx), lerp(c, d, fx), fy);
}
// u,v in 0..1; base cell counts fx,fy double each octave
function pfbm(u, v, fx, fy, oct, seed = 0) { let s = 0, a = 0.5, t = 0; for (let o = 0; o < oct; o++) { s += a * pnoise(u * fx, v * fy, fx, fy, seed + o); t += a; a *= 0.55; fx *= 2; fy *= 2; } return s / t; }
function pworley(u, v, nx, ny, seed = 0) { // returns [F1, F2, cell id]
  const x = u * nx, y = v * ny, xi = Math.floor(x), yi = Math.floor(y); let f1 = 9, f2 = 9, id = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const cx = xi + i, cy = yi + j, wx = ((cx % nx) + nx) % nx, wy = ((cy % ny) + ny) % ny;
    const px = cx + hash2(wx + seed * 17, wy + 5), py = cy + hash2(wx + 9, wy + seed * 29);
    const d = Math.hypot(x - px, y - py);
    if (d < f1) { f2 = f1; f1 = d; id = wx + wy * nx; } else if (d < f2) f2 = d;
  }
  return [f1, f2, id];
}
function texCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; }
const rgbCss = (c, k = 1) => `rgb(${clamp(c[0] * k, 0, 255) | 0},${clamp(c[1] * k, 0, 255) | 0},${clamp(c[2] * k, 0, 255) | 0})`;
const hexRgb = h => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
// draw fn at (x,y) and again across any edge it touches
function wrapDraw(S, x, y, r, fn) {
  const xs = [x], ys = [y];
  if (x < r) xs.push(x + S); if (x > S - r) xs.push(x - S);
  if (y < r) ys.push(y + S); if (y > S - r) ys.push(y - S);
  for (const a of xs) for (const b of ys) fn(a, b);
}
// tangent-space normal map from a height field (wrapping)
function normalFromHeight(h, w, ht, k) {
  const out = new Uint8Array(w * ht * 4);
  for (let y = 0; y < ht; y++) for (let x = 0; x < w; x++) {
    const l = h[y * w + (x + w - 1) % w], r = h[y * w + (x + 1) % w], u = h[((y + ht - 1) % ht) * w + x], d = h[((y + 1) % ht) * w + x];
    let nx = (l - r) * k, ny = (u - d) * k; const L = Math.hypot(nx, ny, 1), o = (y * w + x) * 4;
    out[o] = (nx / L * 0.5 + 0.5) * 255; out[o + 1] = (ny / L * 0.5 + 0.5) * 255; out[o + 2] = h[y * w + x] * 255; out[o + 3] = 255;
  }
  return out;
}

// ---- ground layers: 0 meadow, 1 trail dirt, 2 forest litter, 3 rock, 4 river gravel, 5 moss ----
function paintGround(layer, S, rnd) {
  const [, c] = texCanvas(S, S), R = (a, b) => a + (b - a) * rnd(), pickC = a => a[Math.floor(rnd() * a.length)];
  const stroke = (x, y, ang, len, wid, col) => wrapDraw(S, x, y, len + 2, (a, b) => { c.strokeStyle = col; c.lineWidth = wid; c.lineCap = 'round'; c.beginPath(); c.moveTo(a, b); c.quadraticCurveTo(a + Math.cos(ang + 0.35) * len * 0.5, b + Math.sin(ang + 0.35) * len * 0.5, a + Math.cos(ang) * len, b + Math.sin(ang) * len); c.stroke(); });
  const pebble = (x, y, rx, ry, ang, col) => wrapDraw(S, x, y, rx + 6, (a, b) => {
    c.fillStyle = 'rgba(15,10,5,0.45)'; c.beginPath(); c.ellipse(a + rx * 0.22, b + ry * 0.3, rx, ry, ang, 0, TAU); c.fill();
    c.fillStyle = rgbCss(col); c.beginPath(); c.ellipse(a, b, rx, ry, ang, 0, TAU); c.fill();
    c.fillStyle = rgbCss(col, 1.28); c.beginPath(); c.ellipse(a - rx * 0.18, b - ry * 0.22, rx * 0.55, ry * 0.5, ang, 0, TAU); c.fill();
  });
  const mottle = (base, amp, f, seed) => {
    const im = c.createImageData(S, S), d = im.data, b = hexRgb(base);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const n = (pfbm(x / S, y / S, f, f, 4, seed) - 0.5) * 2 * amp + (hash2(x + seed, y) - 0.5) * amp * 0.5, o = (y * S + x) * 4; d[o] = clamp(b[0] * (1 + n), 0, 255); d[o + 1] = clamp(b[1] * (1 + n), 0, 255); d[o + 2] = clamp(b[2] * (1 + n), 0, 255); d[o + 3] = 255; }
    c.putImageData(im, 0, 0);
  };
  if (layer === 0) {
    mottle(0x3a4222, 0.46, 8, 1);
    const greens = [0x4a5a2a, 0x586630, 0x607036, 0x6e7640, 0x3e4e22, 0x4e5e2a, 0x7a7c48].map(hexRgb);
    for (let i = 0; i < 7000; i++) { const col = rnd() < 0.1 ? hexRgb(0x968660) : pickC(greens); stroke(R(0, S), R(0, S), R(0, TAU), R(7, 20), R(1.4, 2.8), rgbCss(col, R(0.85, 1.12))); }
    for (let i = 0; i < 90; i++) pebble(R(0, S), R(0, S), R(1.5, 3.5), R(1.2, 3), R(0, 3), hexRgb(pickC([0x7a6a50, 0x6a5a40])));
  } else if (layer === 1) {
    mottle(0x755a40, 0.34, 6, 2);
    for (let i = 0; i < 2600; i++) pebble(R(0, S), R(0, S), R(0.8, 2.4), R(0.8, 2), R(0, 3), hexRgb(pickC([0x836c50, 0x6c563e, 0x8e7a5e, 0x604b34])));
    for (let i = 0; i < 90; i++) pebble(R(0, S), R(0, S), R(3, 8), R(2.5, 6), R(0, 3), hexRgb(pickC([0x7c7264, 0x867660, 0x6a6052, 0x8c8070])));
    for (let i = 0; i < 90; i++) stroke(R(0, S), R(0, S), R(0, TAU), R(10, 34), R(1, 2.2), rgbCss(hexRgb(0x4a3420), R(0.8, 1.4)));
  } else if (layer === 2) {
    mottle(0x45301c, 0.45, 10, 3);
    const needle = [0x9a6830, 0xb07c3c, 0x7a5022, 0x8c5a2a, 0x66471f].map(hexRgb);
    for (let i = 0; i < 3600; i++) stroke(R(0, S), R(0, S), R(0, TAU), R(9, 22), R(1, 1.7), rgbCss(pickC(needle), R(0.75, 1.2)));
    const leaf = [0x8a5420, 0xa8742c, 0x6a4018, 0xb89038, 0x6c6228, 0x7a3a18].map(hexRgb);
    for (let i = 0; i < 420; i++) {
      const x = R(0, S), y = R(0, S), l = R(6, 13), a = R(0, TAU), col = pickC(leaf);
      wrapDraw(S, x, y, l + 5, (px, py) => { c.save(); c.translate(px, py); c.rotate(a); c.fillStyle = 'rgba(10,6,2,0.4)'; c.beginPath(); c.ellipse(2, 2.5, l, l * 0.55, 0, 0, TAU); c.fill(); c.fillStyle = rgbCss(col, R(0.8, 1.15)); c.beginPath(); c.moveTo(-l, 0); c.quadraticCurveTo(0, -l * 0.8, l, 0); c.quadraticCurveTo(0, l * 0.8, -l, 0); c.fill(); c.strokeStyle = rgbCss(col, 1.35); c.lineWidth = 1; c.beginPath(); c.moveTo(-l, 0); c.lineTo(l, 0); c.stroke(); c.restore(); });
    }
    for (let i = 0; i < 60; i++) stroke(R(0, S), R(0, S), R(0, TAU), R(20, 55), R(1.5, 3), rgbCss(hexRgb(0x2e2012), R(0.9, 1.6)));
  } else if (layer === 4) {
    mottle(0x62584a, 0.35, 12, 5);
    const cols = [0x8c8478, 0xa49a8a, 0x6c645a, 0xb4a892, 0x7c6c58, 0x56524c, 0x948672].map(hexRgb);
    for (let i = 0; i < 2400; i++) pebble(R(0, S), R(0, S), R(2, 6), R(1.6, 5), R(0, 3), pickC(cols));
    for (let i = 0; i < 260; i++) pebble(R(0, S), R(0, S), R(7, 15), R(5, 11), R(0, 3), pickC(cols));
  } else if (layer === 5) {
    mottle(0x2a3616, 0.4, 14, 6);
    const g = [0x3a501c, 0x4c6426, 0x5c7430, 0x2c4014, 0x6a7a36].map(hexRgb);
    for (let i = 0; i < 9000; i++) { const x = R(0, S), y = R(0, S), r = R(1, 3.2), col = pickC(g), k = 0.6 + pfbm(x / S, y / S, 10, 10, 3, 9) * 0.9; wrapDraw(S, x, y, r + 1, (a, b) => { c.fillStyle = rgbCss(col, k); c.beginPath(); c.arc(a, b, r, 0, TAU); c.fill(); }); }
  }
  return c.getImageData(0, 0, S, S).data;
}
function buildGroundTex() {
  const S = 512, n = 6, albedo = new Uint8Array(S * S * 4 * n), normal = new Uint8Array(S * S * 4 * n), rnd = mulberry32(90210);
  const strength = [2.2, 3.0, 2.6, 7.0, 4.0, 2.0];
  for (let layer = 0; layer < n; layer++) {
    const h = new Float32Array(S * S), o0 = layer * S * S * 4;
    if (layer === 3) {   // rock: cracked stone with lichen, computed per texel
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
        const u = x / S, v = y / S, wu = u + (pfbm(u, v, 5, 5, 4, 21) - 0.5) * 0.18, wv = v + (pfbm(u, v, 5, 5, 4, 22) - 0.5) * 0.18;
        const w = pworley(wu, wv, 5, 7, 3), w2 = pworley(wu, wv, 17, 19, 8);
        const crack = smoothstep(0.0, 0.07, w[1] - w[0]), crack2 = smoothstep(0.0, 0.1, w2[1] - w2[0]);
        const base = pfbm(u, v, 4, 4, 5, 11), fine = pfbm(u, v, 48, 48, 3, 12);
        const height = clamp(0.2 + base * 0.55 + fine * 0.2 + (hash2(w[2], 4) - 0.5) * 0.22 - (1 - crack) * 0.35 - (1 - crack2) * 0.07, 0, 1);
        const lich = smoothstep(0.6, 0.68, pfbm(u, v, 9, 9, 5, 31)), lich2 = smoothstep(0.66, 0.72, pfbm(u, v, 13, 13, 4, 33));
        let k = 0.62 + height * 0.62 + (fine - 0.5) * 0.4, r = 128 * k, g = 122 * k, b = 112 * k;
        const warm = pfbm(u, v, 3, 3, 3, 14) - 0.5; r *= 1 + warm * 0.25; b *= 1 - warm * 0.25;
        r = lerp(r, 158, lich * 0.55); g = lerp(g, 160, lich * 0.55); b = lerp(b, 120, lich * 0.55);
        r = lerp(r, 190, lich2 * 0.45); g = lerp(g, 184, lich2 * 0.45); b = lerp(b, 168, lich2 * 0.45);
        const o = o0 + (y * S + x) * 4; albedo[o] = clamp(r, 0, 255); albedo[o + 1] = clamp(g, 0, 255); albedo[o + 2] = clamp(b, 0, 255); albedo[o + 3] = height * 255; h[y * S + x] = height;
      }
    } else {
      const px = paintGround(layer, S, rnd);
      for (let i = 0; i < S * S; i++) { const lum = (px[i * 4] * 0.3 + px[i * 4 + 1] * 0.59 + px[i * 4 + 2] * 0.11) / 255; h[i] = clamp(lum * 1.7, 0, 1); const o = o0 + i * 4; albedo[o] = px[i * 4]; albedo[o + 1] = px[i * 4 + 1]; albedo[o + 2] = px[i * 4 + 2]; albedo[o + 3] = h[i] * 255; }
    }
    normal.set(normalFromHeight(h, S, S, strength[layer]), o0);
  }
  return { S, n, albedo, normal };
}

// ---- bark layers: 0 oak (furrowed), 1 pine (plated), 2 birch (white with dark lenticels) ----
function buildBarkTex() {
  const W = 256, H = 512, n = 3, albedo = new Uint8Array(W * H * 4 * n), normal = new Uint8Array(W * H * 4 * n);
  for (let layer = 0; layer < n; layer++) {
    const h = new Float32Array(W * H), o0 = layer * W * H * 4;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const u = x / W, v = y / H, fine = pfbm(u, v, 32, 64, 3, 40 + layer); let r, g, b, ht;
      if (layer === 0) {
        const warp = pfbm(u, v, 4, 5, 4, 41) * 2.6;
        const ridge = Math.pow(Math.abs(Math.sin((u * 11 + warp) * Math.PI)), 0.45) * smoothstep(0.12, 0.34, pfbm(u, v, 14, 9, 3, 42) );
        ht = clamp(ridge * 0.75 + fine * 0.3, 0, 1);
        r = lerp(38, 128, ht); g = lerp(28, 106, ht); b = lerp(20, 82, ht);
      } else if (layer === 1) {
        const wu = u + (pfbm(u, v, 5, 8, 3, 43) - 0.5) * 0.12, wv = v + (pfbm(u, v, 6, 8, 3, 44) - 0.5) * 0.05;
        const w = pworley(wu, wv, 7, 6, 12), crack = smoothstep(0.02, 0.2, w[1] - w[0]);
        ht = clamp(crack * 0.65 + fine * 0.35 + (hash2(w[2], 7) - 0.5) * 0.2, 0, 1);
        const warm = hash2(w[2], 3);
        r = lerp(40, 138 + warm * 28, ht); g = lerp(24, 94 + warm * 8, ht); b = lerp(18, 66, ht);
      } else {
        const len = pnoise(u * 7, v * 70, 7, 70, 45), patch = smoothstep(0.66, 0.72, pfbm(u, v, 5, 7, 4, 46));
        const dash = smoothstep(0.7, 0.78, len);
        const dark = Math.max(dash * 0.8, patch);
        ht = clamp(0.7 - dark * 0.45 + (fine - 0.5) * 0.25, 0, 1);
        const k = 0.86 + fine * 0.22 + (pfbm(u, v, 3, 9, 3, 47) - 0.5) * 0.25;
        r = lerp(214 * k, 46, dark); g = lerp(208 * k, 40, dark); b = lerp(194 * k, 32, dark);
      }
      const o = o0 + (y * W + x) * 4; albedo[o] = clamp(r, 0, 255); albedo[o + 1] = clamp(g, 0, 255); albedo[o + 2] = clamp(b, 0, 255); albedo[o + 3] = ht * 255; h[y * W + x] = ht;
    }
    normal.set(normalFromHeight(h, W, H, layer === 2 ? 2.0 : 5.0), o0);
  }
  return { W, H, n, albedo, normal };
}

// ---- leaf atlas, four 512 px cells: 0 broadleaf sprig, 1 conifer bough, 2 fern frond, 3 small-leaf sprig ----
// Painted in pale neutral greens; the vertex colour of each card supplies the species and season.
const LEAFUV = [[0, 0, 0.5, 0.5], [0.5, 0, 1, 0.5], [0, 0.5, 0.5, 1], [0.5, 0.5, 1, 1]];
function buildLeafTex() {
  const S = 1024, [, c] = texCanvas(S, S), rnd = mulberry32(5150), R = (a, b) => a + (b - a) * rnd();
  const tone = (k = 1) => rgbCss([R(188, 232), R(214, 245), R(150, 196)], k);
  const leaf = (x, y, ang, len, wid, k, lobed) => {
    c.save(); c.translate(x, y); c.rotate(ang);
    const col = [R(182, 232), R(212, 246), R(146, 196)];
    const g = c.createLinearGradient(0, -wid, 0, wid); g.addColorStop(0, rgbCss(col, k * 1.08)); g.addColorStop(0.5, rgbCss(col, k)); g.addColorStop(1, rgbCss(col, k * 0.78));
    c.fillStyle = g; c.beginPath(); c.moveTo(0, 0);
    if (lobed) { const N = 9; for (let s = -1; s <= 1; s += 2) for (let i = 1; i <= N; i++) { const t = s < 0 ? i / N : 1 - i / N, w = Math.sin(Math.PI * Math.min(0.98, t * 0.95 + 0.02)) * wid * (i % 2 ? 1 : 0.72); c.lineTo(t * len, s * w); } }
    else { c.bezierCurveTo(len * 0.2, -wid * 1.25, len * 0.65, -wid, len, 0); c.bezierCurveTo(len * 0.65, wid, len * 0.2, wid * 1.25, 0, 0); }
    c.closePath(); c.fill();
    c.strokeStyle = rgbCss([232, 240, 196], k); c.lineWidth = 1.6; c.beginPath(); c.moveTo(0, 0); c.lineTo(len * 0.88, 0); c.stroke();
    c.lineWidth = 0.8; for (let i = 1; i < 4; i++) { const t = i / 4.2; c.beginPath(); c.moveTo(len * t, 0); c.lineTo(len * (t + 0.18), -wid * 0.6); c.moveTo(len * t, 0); c.lineTo(len * (t + 0.18), wid * 0.6); c.stroke(); }
    c.restore();
  };
  const twig = (x0, y0, x1, y1, w) => { c.strokeStyle = rgbCss([120, 96, 66], 1); c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo((x0 + x1) / 2 + R(-22, 22), (y0 + y1) / 2 + R(-22, 22), x1, y1); c.stroke(); };
  // 0: broadleaf sprig
  { const cx = 256, cy = 256;
    const sprigs = []; for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + R(-0.25, 0.25), l = R(120, 185); sprigs.push([cx + Math.cos(a) * l, cy + Math.sin(a) * l, a]); twig(cx, cy, sprigs[i][0], sprigs[i][1], 6); }
    for (let pass = 0; pass < 3; pass++) {
      for (const [sx, sy, a] of sprigs) for (let j = 0; j < 4; j++) { const t = R(0.25, 1.02), x = cx + (sx - cx) * t, y = cy + (sy - cy) * t; leaf(x, y, a + R(-1.4, 1.4), R(46, 66), R(18, 26), 0.66 + pass * 0.17 + R(-0.05, 0.05), true); }
      for (let j = 0; j < 12; j++) { const a = R(0, TAU), r = Math.sqrt(rnd()) * 150; leaf(cx + Math.cos(a) * r, cy + Math.sin(a) * r, R(0, TAU), R(44, 60), R(17, 24), 0.62 + pass * 0.18, true); }
    }
  }
  // 1: conifer bough (base at the bottom of the cell, tip at the top)
  { const ox = 512 + 256, base = 506, tip = 14;
    const needles = (x0, y0, x1, y1, len, k) => { const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy), a = Math.atan2(dy, dx); for (let d = 0; d < L; d += 3.4) { const x = x0 + dx * d / L, y = y0 + dy * d / L; for (const s of [-1, 1]) { const aa = a + s * R(0.65, 1.15), l = len * R(0.7, 1.15) * (1 - d / L * 0.35); c.strokeStyle = tone(k * R(0.82, 1.1)); c.lineWidth = R(2.4, 3.6); c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(aa) * l, y + Math.sin(aa) * l); c.stroke(); } } };
    c.lineCap = 'round';
    twig(ox, base, ox, tip + 20, 11);
    for (let i = 0; i < 17; i++) {
      const t = (i + 0.4) / 17.5, y = base - t * (base - tip - 40), L = 232 * Math.pow(1 - t, 0.75) + 26;
      for (const s of [-1, 1]) { const x1 = ox + s * L * R(0.82, 1.0), y1 = y - L * R(0.25, 0.5); twig(ox, y, x1, y1, 4); needles(ox + s * 6, y, x1, y1, 24, 0.74 + t * 0.3); }
    }
    needles(ox, base - 30, ox, tip + 14, 26, 1.0);
  }
  // 2: fern frond (base at the bottom, tip at the top)
  { const ox = 256, base = 512 + 506, tip = 512 + 10;
    twig(ox, base, ox, tip + 14, 8);
    for (let i = 0; i < 24; i++) {
      const t = (i + 0.5) / 24.5, y = base - t * (base - tip), L = 205 * Math.sin(Math.PI * Math.min(0.97, t * 0.86 + 0.12)) * (1 - t * 0.25) + 12;
      for (const s of [-1, 1]) leaf(ox, y + R(-4, 4), (s > 0 ? -0.42 : Math.PI + 0.42) + R(-0.06, 0.06), L, 15 * (1 - t * 0.45), 0.7 + t * 0.35, true);
    }
  }
  // 3: small-leaf sprig (birch, bushes)
  { const cx = 768, cy = 768;
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + R(-0.2, 0.2), l = R(130, 210); twig(cx, cy, cx + Math.cos(a) * l, cy + Math.sin(a) * l, 4); }
    for (let pass = 0; pass < 3; pass++) for (let j = 0; j < 85; j++) { const a = R(0, TAU), r = Math.sqrt(rnd()) * 200; leaf(cx + Math.cos(a) * r, cy + Math.sin(a) * r, a + R(-1.3, 1.3), R(28, 40), R(11, 16), 0.62 + pass * 0.18 + R(-0.06, 0.06), false); }
  }
  const d = c.getImageData(0, 0, S, S).data, data = new Uint8Array(d);
  // bleed a leaf colour into the empty texels, or distant mipmaps pick up dark fringes
  for (let i = 0; i < S * S; i++) if (data[i * 4 + 3] < 8) { data[i * 4] = 176; data[i * 4 + 1] = 200; data[i * 4 + 2] = 146; }
  return { S, data };
}

// ---- water: tiling ripple normals, and a foam sheet (r = bubbles, g = streaks) ----
function buildWaterTex() {
  const S = 256, h = new Float32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const u = x / S, v = y / S, wu = u + (pfbm(u, v, 4, 4, 3, 61) - 0.5) * 0.12; h[y * S + x] = pfbm(wu, v, 6, 6, 5, 62); }
  const normal = normalFromHeight(h, S, S, 7.0);
  const foam = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S, v = y / S, wu = u + (pfbm(u, v, 6, 6, 3, 63) - 0.5) * 0.1, wv = v + (pfbm(u, v, 6, 6, 3, 64) - 0.5) * 0.1;
    const w = pworley(wu, wv, 14, 14, 5), w2 = pworley(wu, wv, 34, 34, 6), o = (y * S + x) * 4;
    const lace = clamp((1 - smoothstep(0.0, 0.22, w[1] - w[0])) * 0.65 + (1 - smoothstep(0.0, 0.3, w2[1] - w2[0])) * 0.45 + (pfbm(u, v, 8, 8, 4, 65) - 0.5) * 1.1, 0, 1);
    foam[o] = lace * 255; foam[o + 1] = clamp((pfbm(wu, v, 40, 5, 4, 66) - 0.5) * 2.4 + 0.5, 0, 1) * 255; foam[o + 2] = pfbm(u, v, 5, 5, 5, 67) * 255; foam[o + 3] = 255;
  }
  return { S, normal, foam };
}

function buildTextures() {
  const t0 = performance.now();
  TEX.ground = buildGroundTex(); TEX.bark = buildBarkTex(); TEX.leaf = buildLeafTex(); TEX.water = buildWaterTex();
  glUploadTextures(TEX);
  TEX.ground = TEX.bark = TEX.leaf = TEX.water = null;   // the GPU has them now
  console.log('[BB] textures painted in', Math.round(performance.now() - t0), 'ms');
}

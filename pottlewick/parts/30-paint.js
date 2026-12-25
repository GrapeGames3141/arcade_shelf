// Watercolour toolkit: every picture in the game is painted by this code at start-up.
const Paint = (() => {
  'use strict';
  let rnd = PWCore.rngFrom(11);
  const seed = n => { rnd = PWCore.rngFrom(n); };
  const R = (a, b) => a + (b - a) * rnd();
  const G = () => (rnd() + rnd() + rnd() - 1.5) * 0.9;
  const TAU = Math.PI * 2;

  function canvas(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; }
  const hex = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; };
  const rgba = (h, a) => { const c = Array.isArray(h) ? h : hex(h); return 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + a + ')'; };
  const mix = (a, b, t) => { a = Array.isArray(a) ? a : hex(a); b = Array.isArray(b) ? b : hex(b); return [0, 1, 2].map(i => a[i] + (b[i] - a[i]) * t); };
  const dark = (c, t) => mix(c, '#2a2338', t), light = (c, t) => mix(c, '#fffaf0', t);

  // ---- textures: pigment grain and slow blooms, tiled ----
  let grainCv, bloomCv;
  function valueNoise(n, cells, r) {
    const g = new Float32Array(cells * cells); for (let i = 0; i < g.length; i++) g[i] = r();
    const out = new Float32Array(n * n), s = cells / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const fx = x * s, fy = y * s, ix = fx | 0, iy = fy | 0;
      let u = fx - ix, v = fy - iy; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
      const x1 = (ix + 1) % cells, y1 = (iy + 1) % cells;
      out[y * n + x] = (g[iy * cells + ix] * (1 - u) + g[iy * cells + x1] * u) * (1 - v) + (g[y1 * cells + ix] * (1 - u) + g[y1 * cells + x1] * u) * v;
    }
    return out;
  }
  function textures() {
    const r = PWCore.rngFrom(5), n = 256;
    const a = valueNoise(n, 64, r), b = valueNoise(n, 128, r), d = valueNoise(n, 24, r);
    grainCv = canvas(n, n);
    let c = grainCv.getContext('2d'), im = c.createImageData(n, n);
    for (let i = 0; i < n * n; i++) {
      const v = a[i] * 0.35 + b[i] * 0.4 + d[i] * 0.25 + (r() - 0.5) * 0.22 - 0.5, k = i * 4;
      if (v > 0) { im.data[k] = 58; im.data[k + 1] = 44; im.data[k + 2] = 78; im.data[k + 3] = Math.min(70, v * 170); }
      else { im.data[k] = 255; im.data[k + 1] = 250; im.data[k + 2] = 238; im.data[k + 3] = Math.min(90, -v * 210); }
    }
    c.putImageData(im, 0, 0);
    bloomCv = canvas(n, n); c = bloomCv.getContext('2d'); im = c.createImageData(n, n);
    const e = valueNoise(n, 4, r), f = valueNoise(n, 8, r), h = valueNoise(n, 16, r);
    for (let i = 0; i < n * n; i++) {
      let v = e[i] * 0.5 + f[i] * 0.32 + h[i] * 0.18 - 0.5; const k = i * 4;
      // backruns: a sharper rim where one wash met another
      const rim = Math.exp(-Math.pow((v - 0.07) / 0.012, 2)) * 26;
      if (v > 0) { im.data[k] = 50; im.data[k + 1] = 48; im.data[k + 2] = 96; im.data[k + 3] = Math.min(80, v * 210 + rim); }
      else { im.data[k] = 255; im.data[k + 1] = 252; im.data[k + 2] = 244; im.data[k + 3] = Math.min(80, -v * 200); }
    }
    c.putImageData(im, 0, 0);
  }
  // Lay grain and blooms over what is already painted on this canvas.
  function finish(cv, o) {
    o = o || {}; const c = cv.getContext('2d');
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = o.over ? 'source-over' : 'source-atop';
    const s = o.scale || 1;
    c.globalAlpha = o.bloom == null ? 0.55 : o.bloom;
    c.save(); c.scale(1.7 * s, 1.7 * s); c.translate(-R(0, 200), -R(0, 200)); c.fillStyle = c.createPattern(bloomCv, 'repeat'); c.fillRect(0, 0, cv.width / s + 300, cv.height / s + 300); c.restore();
    c.globalAlpha = o.grain == null ? 0.75 : o.grain;
    c.save(); c.scale(s, s); c.fillStyle = c.createPattern(grainCv, 'repeat'); c.fillRect(0, 0, cv.width / s + 1, cv.height / s + 1); c.restore();
    c.restore();
    return cv;
  }

  // ---- shapes as point lists ----
  function el(cx, cy, rx, ry, rot, n) {
    const p = []; n = n || 12; rot = rot || 0; const cs = Math.cos(rot), sn = Math.sin(rot);
    for (let i = 0; i < n; i++) { const a = i / n * TAU, x = Math.cos(a) * rx, y = Math.sin(a) * ry; p.push([cx + x * cs - y * sn, cy + x * sn + y * cs]); }
    return p;
  }
  function rect(x, y, w, h, r) {
    r = r == null ? 4 : r;
    return [[x + r, y], [x + w / 2, y], [x + w - r, y], [x + w, y + r], [x + w, y + h / 2], [x + w, y + h - r], [x + w - r, y + h], [x + w / 2, y + h], [x + r, y + h], [x, y + h - r], [x, y + h / 2], [x, y + r]];
  }
  function trace(c, p, closed) {
    const n = p.length;
    c.beginPath(); c.moveTo(p[0][0], p[0][1]);
    const last = closed === false ? n - 1 : n;
    for (let i = 0; i < last; i++) {
      const wrap = k => closed === false ? p[Math.max(0, Math.min(n - 1, k))] : p[(k + n) % n];
      const a = wrap(i - 1), b = wrap(i), d = wrap(i + 1), e = wrap(i + 2);
      c.bezierCurveTo(b[0] + (d[0] - a[0]) / 6, b[1] + (d[1] - a[1]) / 6, d[0] - (e[0] - b[0]) / 6, d[1] - (e[1] - b[1]) / 6, d[0], d[1]);
    }
    if (closed !== false) c.closePath();
  }
  const jit = (p, j) => p.map(q => [q[0] + G() * j, q[1] + G() * j]);

  // One wash: a few see-through layers, a darker wet edge, and pigment that pools low down.
  function wash(c, p, col, o) {
    o = o || {};
    const n = o.n || 3, a = o.a == null ? 0.6 : o.a, j = o.j == null ? 1.1 : o.j;
    for (let i = 0; i < n; i++) { trace(c, jit(p, j)); c.fillStyle = rgba(col, a); c.fill(); }
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const q of p) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
    const w = x1 - x0, h = y1 - y0, pool = o.pool == null ? 0.42 : o.pool;
    if (pool > 0) {
      c.save(); trace(c, p); c.clip();
      for (let k = 0; k < 3; k++) {
        const gx = x0 + w * R(0.15, 0.95), gy = y0 + h * R(0.6, 1.05), r = Math.max(w, h) * R(0.35, 0.65);
        const g = c.createRadialGradient(gx, gy, 0, gx, gy, r); const dk = dark(col, o.deep || 0.42);
        g.addColorStop(0, rgba(dk, pool)); g.addColorStop(0.7, rgba(dk, pool * 0.35)); g.addColorStop(1, rgba(dk, 0));
        c.fillStyle = g; c.fillRect(x0 - 5, y0 - 5, w + 10, h + 10);
      }
      const lx = x0 + w * R(0.25, 0.45), ly = y0 + h * R(0.1, 0.3), lr = Math.max(w, h) * 0.5;
      const g = c.createRadialGradient(lx, ly, 0, lx, ly, lr); const lt = light(col, 0.75);
      g.addColorStop(0, rgba(lt, o.lit == null ? 0.5 : o.lit)); g.addColorStop(1, rgba(lt, 0)); c.fillStyle = g; c.fillRect(x0 - 5, y0 - 5, w + 10, h + 10);
      c.restore();
    }
    const e = o.edge == null ? 0.45 : o.edge;
    if (e > 0) { trace(c, jit(p, j * 0.4)); c.strokeStyle = rgba(dark(col, 0.5), e); c.lineWidth = o.ew || 1.3; c.lineJoin = 'round'; c.stroke(); }
  }
  // A brown ink line that swells and thins like a dip pen.
  function ink(c, p, w, o) {
    o = o || {}; w = w || 1.8;
    const col = o.col || '#4b3644', a = o.a == null ? 0.82 : o.a, closed = !!o.closed;
    const pts = [], n = p.length, last = closed ? n : n - 1;
    for (let i = 0; i < last; i++) {
      const g = k => closed ? p[(k + n) % n] : p[Math.max(0, Math.min(n - 1, k))];
      const A = g(i - 1), B = g(i), C = g(i + 1), D = g(i + 2), m = 6;
      for (let k = 0; k < m; k++) { const t = k / m, t2 = t * t, t3 = t2 * t; pts.push([0, 1].map(z => 0.5 * (2 * B[z] + (C[z] - A[z]) * t + (2 * A[z] - 5 * B[z] + 4 * C[z] - D[z]) * t2 + (3 * B[z] - A[z] - 3 * C[z] + D[z]) * t3))); }
    }
    pts.push(closed ? pts[0] : p[n - 1]);
    c.strokeStyle = rgba(col, a); c.lineCap = 'round'; c.lineJoin = 'round';
    let f = R(0, 9); const N = pts.length;
    for (let i = 0; i < N - 1; i += 2) {
      const u = i / N, taper = closed || o.flat ? 1 : Math.min(1, 0.45 + Math.sin(u * Math.PI) * 0.9);
      c.lineWidth = w * taper * (0.78 + 0.32 * Math.sin(f + i * 0.35));
      c.beginPath(); c.moveTo(pts[i][0], pts[i][1]); c.lineTo(pts[i + 1][0], pts[i + 1][1]); if (pts[i + 2]) c.lineTo(pts[i + 2][0], pts[i + 2][1]); c.stroke();
    }
  }
  // Wash plus ink outline, the usual way a thing is drawn.
  function shape(c, p, col, o) { o = o || {}; wash(c, p, col, o); if (o.ink !== 0) ink(c, p, o.ink || 1.7, { closed: true, col: o.inkCol, a: o.inkA }); }
  function dot(c, x, y, r, col, a) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = rgba(col, a == null ? 1 : a); c.fill(); }
  // Loose dabs inside a shape: leaves, fur, pebbles.
  function dabs(c, clip, n, box, cols, size, o) {
    o = o || {}; c.save(); if (clip) { trace(c, clip); c.clip(); }
    for (let i = 0; i < n; i++) {
      const x = R(box[0], box[0] + box[2]), y = R(box[1], box[1] + box[3]), s = R(size[0], size[1]), r = o.rot == null ? R(0, TAU) : o.rot + G() * 0.7;
      c.save(); c.translate(x, y); c.rotate(r); c.beginPath(); c.ellipse(0, 0, s, s * (o.asp || 0.45), 0, 0, TAU);
      c.fillStyle = rgba(cols[(rnd() * cols.length) | 0], R(o.a0 || 0.35, o.a1 || 0.8)); c.fill(); c.restore();
    }
    c.restore();
  }
  function glow(c, x, y, r, col, a) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rgba(col, a)); g.addColorStop(0.35, rgba(col, a * 0.45)); g.addColorStop(1, rgba(col, 0));
    c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // Paint fn onto its own canvas. Units: 100 per garden square. (ax, ay) is where the feet go.
  function sprite(w, h, ax, ay, k, fn, o) {
    const cv = canvas(w * k, h * k), c = cv.getContext('2d');
    c.scale(k, k); c.translate(ax, ay); fn(c); if (!o || !o.raw) finish(cv, { scale: k * 0.8, grain: 0.6, bloom: o && o.bloom != null ? o.bloom : 0.4 });
    return { cv, w, h, ax, ay };
  }
  const put = (c, s, x, y, sx, sy) => {
    if (sx == null) c.drawImage(s.cv, x - s.ax, y - s.ay, s.w, s.h);
    else { c.save(); c.translate(x, y); c.scale(sx, sy == null ? Math.abs(sx) : sy); c.drawImage(s.cv, -s.ax, -s.ay, s.w, s.h); c.restore(); }
  };
  return { seed, R, G, TAU, canvas, hex, rgba, mix, dark, light, textures, finish, el, rect, trace, jit, wash, ink, shape, dot, dabs, glow, sprite, put, tex: () => ({ grainCv, bloomCv }) };
})();

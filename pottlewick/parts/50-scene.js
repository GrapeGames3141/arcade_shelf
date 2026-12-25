// Draws the garden, the people in it, light, weather and the title picture. Reads the rules, never changes them.
const Scene = (() => {
  'use strict';
  const C = PWCore, P = Paint, { canvas, rgba, put, wash, el, rect, ink, shape, dot, dabs, glow, R } = P;
  const TAU = Math.PI * 2, MX = 34, MT = 100, MB = 46;
  let cv, c, W = 0, H = 0, dpr = 1, calm = false;
  let V = null;            // the laid-out garden
  let T = null;            // the title picture
  let fx = [], prints = [], sightA = {}, flakes = [], bangs = [], ring = null, mark = null, iris = null, clock = 0;
  let glowCv, flakeCv, puffCv, sparkCv;

  function init(el) { cv = el; c = cv.getContext('2d'); calm = matchMedia('(prefers-reduced-motion: reduce)').matches; }
  function helpers() {
    glowCv = canvas(128, 128); glow(glowCv.getContext('2d'), 64, 64, 64, '#ffc970', 0.9);
    flakeCv = canvas(32, 32); let k = flakeCv.getContext('2d'); let g = k.createRadialGradient(16, 16, 0, 16, 16, 15); g.addColorStop(0, 'rgba(255,255,255,.98)'); g.addColorStop(0.45, 'rgba(255,255,255,.75)'); g.addColorStop(1, 'rgba(240,244,255,0)'); k.fillStyle = g; k.fillRect(0, 0, 32, 32);
    puffCv = canvas(40, 40); k = puffCv.getContext('2d'); g = k.createRadialGradient(20, 20, 2, 20, 20, 19); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(0.6, 'rgba(236,238,252,.7)'); g.addColorStop(1, 'rgba(214,220,244,0)'); k.fillStyle = g; k.fillRect(0, 0, 40, 40);
    sparkCv = canvas(40, 40); k = sparkCv.getContext('2d'); glow(k, 20, 20, 18, '#ffe49a', 0.8); k.fillStyle = '#fffbe6'; k.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = i % 2 ? 3 : 15; k.lineTo(20 + Math.cos(a) * r, 20 + Math.sin(a) * r); } k.fill();
  }
  function size() {
    W = innerWidth; H = innerHeight; dpr = Math.min(2, devicePixelRatio || 1);
    if (W * H * dpr * dpr > 4.6e6) dpr = Math.sqrt(4.6e6 / (W * H));
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    const n = calm ? 0 : Math.round(Math.min(110, 34 + W * H / 14000)); flakes = [];
    for (let i = 0; i < n; i++) flakes.push({ x: Math.random(), y: Math.random(), z: 0.35 + Math.random() * 0.9, p: Math.random() * TAU, w: 0.4 + Math.random() });
  }

  // ---------- the garden ----------
  const toView = (x, y) => V.flip ? [y, x] : [x, y];
  const dirView = d => V.flip ? [d[1], d[0]] : d;
  const ux = vx => vx * 100 + 50, uy = vy => vy * 100 + 84;

  function layout(g, area) {
    const fit = f => { const w = f ? g.h : g.w, h = f ? g.w : g.h; return Math.min(area.w / (w * 100 + MX * 2), area.h / (h * 100 + MT + MB)); };
    const a = fit(false), b = fit(true), flip = b > a * 1.02, s = Math.min(flip ? b : a, 1.25), cols = flip ? g.h : g.w, rows = flip ? g.w : g.h;
    const bw = (cols * 100 + MX * 2) * s, bh = (rows * 100 + MT + MB) * s;
    V = { g, flip, s, cols, rows, ox: area.x + (area.w - bw) / 2 + MX * s, oy: area.y + (area.h - bh) / 2 + MT * s, statics: [], lamps: [] };
    paintGround(); collect(); paintLight();
    prints = []; sightA = {};
    return { x: V.ox + (cols * 100 + 124) / 2 * s, y: V.oy - 44 * s, w: (cols * 100 - 130) * s };   // the clear stretch of wall, for messages
  }
  function cellAt(px, py) {
    const x = Math.floor((px - V.ox) / (100 * V.s)), y = Math.floor((py - V.oy) / (100 * V.s));
    if (x < -1 || y < -1 || x > V.cols || y > V.rows) return null;
    const cx = Math.max(0, Math.min(V.cols - 1, x)), cy = Math.max(0, Math.min(V.rows - 1, y));
    return V.flip ? [cy, cx] : [cx, cy];
  }
  const viewCell = (vx, vy) => V.flip ? C.at(V.g, vy, vx) : C.at(V.g, vx, vy);

  function backdrop(k, w, h) {
    const g = k.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#3a5674'); g.addColorStop(0.5, '#55718e'); g.addColorStop(1, '#6f86a4'); k.fillStyle = g; k.fillRect(0, 0, w, h);
  }
  function paintGround() {
    const bg = canvas(cv.width, cv.height), k = bg.getContext('2d'), { s, cols, rows } = V, w = cols * 100, h = rows * 100;
    P.seed(77);
    backdrop(k, bg.width, bg.height);
    k.save(); k.scale(dpr, dpr);
    // soft drifts and a ring of dusky firs outside the wall
    for (let i = 0; i < 16; i++) { const x = R(0, W), y = R(0, H), r = R(60, 180); k.fillStyle = rgba('#a9bbd6', 0.13); k.beginPath(); k.ellipse(x, y, r, r * 0.35, 0, 0, TAU); k.fill(); }
    k.translate(V.ox, V.oy); k.scale(s, s);
    const S = Art.S(), x0 = -V.ox / s, x1 = (W - V.ox) / s, y0 = -V.oy / s, y1 = (H - V.oy) / s, trees = [];
    for (let i = 0; i < 150; i++) { const x = R(x0 - 40, x1 + 40), y = R(y0, y1 + 120), z = R(1.0, 1.75); if (x > -MX - 62 * z && x < w + MX + 62 * z && y > -MT + 4 && y < h + MB + 190 * z) continue; if (trees.some(t => Math.abs(t[0] - x) < 74 && Math.abs(t[1] - y) < 46)) continue; trees.push([x, y, z]); }
    trees.sort((a, b) => a[1] - b[1]).forEach(t => { k.globalAlpha = 0.78; put(k, S.firPlain, t[0], t[1], t[2] * (R(0, 1) < 0.5 ? -1 : 1), t[2]); }); k.globalAlpha = 1;
    k.globalAlpha = 0.35; k.fillStyle = '#4c6788'; k.fillRect(x0, y0, x1 - x0, y1 - y0); k.globalAlpha = 1;

    // snow inside the wall
    k.fillStyle = '#e6e6f6'; k.fillRect(-20, -20, w + 40, h + 40);
    for (let i = 0; i < 26; i++) { const x = R(0, w), y = R(0, h), r = R(80, 240); const g = k.createRadialGradient(x, y, 0, x, y, r); const col = i % 3 ? '#c3c9ea' : '#fff4e2'; g.addColorStop(0, rgba(col, 0.5)); g.addColorStop(1, rgba(col, 0)); k.fillStyle = g; k.save(); k.beginPath(); k.rect(-20, -20, w + 40, h + 40); k.clip(); k.fillRect(x - r, y - r, r * 2, r * 2); k.restore(); }
    // trodden squares: gently two-toned so the grid can be read
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const t = viewCell(x, y); if (t === '#') continue;
      const X = x * 100, Y = y * 100, p = [[X + 7, Y + 9], [X + 50, Y + 5], [X + 93, Y + 9], [X + 96, Y + 50], [X + 93, Y + 92], [X + 50, Y + 95], [X + 7, Y + 92], [X + 4, Y + 50]];
      if (t === ',') {
        wash(k, p, '#a9a3ae', { a: 0.45, edge: 0.3, j: 3, pool: 0.2 });
        dabs(k, p, 46, [X + 6, Y + 8, 88, 84], ['#8b8594', '#c9c3cc', '#746c7d', '#b79f90', '#e6e2ea'], [4, 9.5], { asp: 0.7, a0: 0.7, a1: 1 });
        for (let i = 0; i < 9; i++) ink(k, el(X + R(16, 84), Y + R(18, 84), R(4, 7), R(3, 5), R(0, 3), 7), 1, { closed: true, a: 0.4 });
      } else wash(k, p, (x + y) % 2 ? '#fdf6ea' : '#efeaf6', { a: 0.42, edge: 0.13, j: 2.4, pool: 0.12, lit: 0.2 });
    }
    // shade on the ground from everything that stands up
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const t = viewCell(x, y); if ('#TINRZLWPC'.indexOf(t) < 0) continue; const X = x * 100, Y = y * 100;
      if (t === '#') { k.fillStyle = 'rgba(112,118,176,.32)'; k.beginPath(); k.moveTo(X + 8, Y + 92); k.lineTo(X + 100, Y + 70); k.lineTo(X + 116, Y + 84); k.lineTo(X + 114, Y + 112); k.lineTo(X + 16, Y + 114); k.fill(); }
      else { k.fillStyle = 'rgba(112,118,176,.3)'; k.beginPath(); k.ellipse(X + 58, Y + 86, t === 'I' ? 24 : 42, t === 'I' ? 8 : 14, 0, 0, TAU); k.fill(); }
    }
    // tufts, twigs and berries poking through
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) if (viewCell(x, y) === '.' && R(0, 1) < 0.34) {
      const X = x * 100 + (R(0, 1) < 0.5 ? R(12, 26) : R(74, 88)), Y = y * 100 + R(20, 88), col = R(0, 1) < 0.5 ? '#7d9a72' : '#a08a64';
      for (let i = -2; i <= 2; i++) ink(k, [[X, Y], [X + i * 3, Y - 7], [X + i * 5.5, Y - 12 - R(0, 4)]], 1.7, { col, a: 0.75 });
    }
    walls(k, w, h);
    k.restore();
    P.finish(bg, { over: true, grain: 0.32, bloom: 0.2, scale: dpr * 1.1 });
    V.bg = bg;
  }
  function bricks(k, x, y, w, h) {
    k.save(); k.beginPath(); k.rect(x, y, w, h); k.clip(); k.fillStyle = '#a3716c'; k.fillRect(x, y, w, h);
    const bh = 15, bw = 34; let row = 0;
    for (let yy = y; yy < y + h; yy += bh, row++) for (let xx = x - (row % 2 ? bw / 2 : 0); xx < x + w; xx += bw) { k.fillStyle = rgba(['#b17c72', '#9a6664', '#bd8b7c', '#8f6068', '#a97a74'][(R(0, 5)) | 0], 0.8); k.fillRect(xx + 1.4 + R(-0.5, 0.5), yy + 1.4, bw - 2.8, bh - 2.8); }
    const g = k.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, 'rgba(60,40,90,.35)'); g.addColorStop(0.35, 'rgba(60,40,90,0)'); g.addColorStop(1, 'rgba(60,40,90,.28)'); k.fillStyle = g; k.fillRect(x, y, w, h); k.restore();
    ink(k, [[x, y + h], [x + w * 0.3, y + h + 1], [x + w * 0.7, y + h - 1], [x + w, y + h]], 1.6, { flat: 1 });
  }
  function cap(k, x, y, w, h) {
    const top = [], bot = [], horiz = w > h, n = Math.max(3, Math.round((horiz ? w : h) / 46));
    for (let i = 0; i <= n; i++) { const t = i / n; if (horiz) { top.push([x + w * t, y + R(-3, 1)]); bot.push([x + w * (1 - t), y + h + R(-2, 5)]); } else { top.push([x + w + R(-1, 3), y + h * t]); bot.push([x + R(-3, 1), y + h * (1 - t)]); } }
    const p = top.concat(bot); wash(k, p, Art.SNOW, { edge: 0, a: 0.85, pool: 0, lit: 0 });
    const g = horiz ? k.createLinearGradient(0, y, 0, y + h) : k.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, 'rgba(185,191,224,0)'); g.addColorStop(1, 'rgba(160,168,214,.75)'); P.trace(k, p); k.fillStyle = g; k.fill(); ink(k, p, 1.7, { closed: true });
  }
  function walls(k, w, h) {
    bricks(k, -MX, -70, w + MX * 2, 72);
    // ivy
    for (let i = 0; i < w / 90; i++) { const x = R(130, w), n = 12 + R(0, 16) | 0; for (let j = 0; j < n; j++) { dabs(k, null, 1, [x + R(-20, 20), -68 + j * 2.6, 6, 6], ['#3f7355', '#2c5446', '#6a9a6c'], [5, 9], { asp: 0.7, a0: 0.8, a1: 1 }); } }
    cap(k, -MX, -88, w + MX * 2, 22);
    // gate: an arch in the wall with a wooden door that stops short of the ground
    const wd = '#8f6242';
    shape(k, [[4, 2], [4, -60], [18, -88], [50, -100], [82, -88], [96, -60], [96, 2], [50, 4]], '#8b8598');
    wash(k, [[3, -66], [16, -92], [50, -106], [84, -92], [97, -66], [84, -80], [50, -94], [16, -80]], Art.SNOW, { edge: 0.35, pool: 0.15 });
    shape(k, [[14, 2], [14, -56], [26, -78], [50, -86], [74, -78], [86, -56], [86, 2], [50, 3]], '#2f2b48', { pool: 0.6 });
    wash(k, el(50, -4, 34, 7), '#8f95c4', { a: 0.5, edge: 0 });
    for (let i = 0; i < 5; i++) shape(k, [[17 + i * 13.4, -24], [17 + i * 13.4, -58 - [2, 16, 22, 16, 2][i]], [29 + i * 13.4, -58 - [10, 20, 22, 12, -6][i]], [29 + i * 13.4, -24], [23 + i * 13.4, -22]], wd, { ink: 1.3 });
    shape(k, rect(16, -62, 68, 7, 2), '#6d4a34', { ink: 1.2 }); shape(k, rect(16, -36, 68, 7, 2), '#6d4a34', { ink: 1.2 });
    ink(k, el(50, -52, 13, 13), 9, { closed: true, col: '#2f6a50', a: 1, flat: 1 }); for (let i = 0; i < 7; i++) dot(k, 50 + Math.cos(i * 0.9) * 13, -52 + Math.sin(i * 0.9) * 13, 2.2, Art.BERRY); shape(k, [[50, -38], [38, -44], [37, -31]], Art.BERRY, { ink: 1.1 }); shape(k, [[50, -38], [62, -44], [63, -31]], Art.BERRY, { ink: 1.1 });
    Art.lantern(k, -14, -48, 0.95); Art.lantern(k, 114, -48, 0.95);
    // a string of little lights along the wall
    const cols = ['#ffd46b', '#ff8a66', '#ffe9a8', '#ffb84a']; let n = 0;
    for (let x = 150; x < w - 10; x += 120) { const x2 = Math.min(x + 120, w + 10), pts = []; for (let i = 0; i <= 6; i++) { const t = i / 6; pts.push([x + (x2 - x) * t, -58 + Math.sin(t * Math.PI) * 20]); } ink(k, pts, 1.4, { col: '#2c4a40', flat: 1 }); pts.forEach((q, i) => { if (i && i < 6) { glow(k, q[0], q[1] + 4, 13, cols[n % 4], 0.7); dot(k, q[0], q[1] + 4, 3.2, '#fff3cc'); n++; } }); V.lamps.push([x + 60, -36, 120, 0.4]); }
    // side walls and the near wall
    k.fillStyle = 'rgba(112,118,176,.3)'; k.fillRect(0, 0, 14, h);
    cap(k, -MX + 2, -72, 26, h + 86); cap(k, w + 7, -72, 26, h + 86);
    bricks(k, -MX, h + 20, w + MX * 2, 24); cap(k, -MX, h + 2, w + MX * 2, 22);
    V.lamps.push([-14, -48, 170, 0.75], [114, -48, 190, 0.85]);
  }

  // Everything that stands still, sorted from back to front.
  function collect() {
    const S = Art.S(), g = V.g, isH = (x, y) => x >= 0 && y >= 0 && x < V.cols && y < V.rows && viewCell(x, y) === '#';
    for (let y = 0; y < V.rows; y++) for (let x = 0; x < V.cols; x++) {
      const t = viewCell(x, y), X = ux(x), Y = uy(y), [gx, gy] = V.flip ? [y, x] : [x, y], add = (s, o) => V.statics.push(Object.assign({ y: Y, X, Y, s, t, gx, gy }, o));
      if (t === '#') { const n = (isH(x, y - 1) ? 1 : 0) | (isH(x + 1, y) ? 2 : 0) | (isH(x, y + 1) ? 4 : 0) | (isH(x - 1, y) ? 8 : 0); add(S.hedge[n][(x * 7 + y * 3) % 2], { X: x * 100, Y: y * 100, y: y * 100 + 82 }); }
      else if (t === 'T') { add(S.fir, { sc: 0.76 }); V.lamps.push([X, Y - 60, 200, 0.8, 1]); }
      else if (t === 'I') { add(S.lamp); V.lamps.push([X, Y - 80, 270, 1, 1]); }
      else if (t === 'W') add(S.can, { back: S.canBack }); else if (t === 'P') add(S.pots); else if (t === 'C') add(S.cabbages);
      else if (t === 'R' || t === 'N' || t === 'L' || t === 'Z') add(null);
    }
  }
  const LS = 6;
  function paintLight() {
    const w = Math.ceil(W / LS), h = Math.ceil(H / LS); V.light = canvas(w, h); V.lightBase = canvas(w, h);
    const k = V.lightBase.getContext('2d'); k.fillStyle = V.g.L.key === 'easy' ? '#d0d7f3' : V.g.L.key === 'medium' ? '#c2caee' : '#b3bde8'; k.fillRect(0, 0, w, h);
    k.globalCompositeOperation = 'lighter'; k.scale(1 / LS, 1 / LS);
    for (const [x, y, r, a] of V.lamps) lightAt(k, V.ox + x * V.s, V.oy + y * V.s, r * V.s, a);
  }
  function lightAt(k, x, y, r, a) { const g = k.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(92,66,0,' + a + ')'); g.addColorStop(0.45, 'rgba(80,54,0,' + a * 0.55 + ')'); g.addColorStop(1, 'rgba(90,60,10,0)'); k.fillStyle = g; k.fillRect(x - r, y - r, r * 2, r * 2); }

  // ---------- effects ----------
  function puff(gx, gy, n, kind) { const [x, y] = toView(gx, gy); for (let i = 0; i < n; i++) fx.push({ k: kind || 'puff', x: ux(x) + (Math.random() - 0.5) * 40, y: uy(y) + (Math.random() - 0.5) * 12, vx: (Math.random() - 0.5) * 90, vy: -40 - Math.random() * 70, t: 0, d: 0.45 + Math.random() * 0.3, r: 9 + Math.random() * 12 }); }
  function sparkle(gx, gy, n) { const [x, y] = toView(gx, gy); for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = 60 + Math.random() * 110; fx.push({ k: 'spark', x: ux(x), y: uy(y) - 40, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, t: 0, d: 0.6 + Math.random() * 0.4, r: 12 + Math.random() * 12 }); } }
  function say(gx, gy, text, col, up) { const [x, y] = toView(gx, gy); bangs.push({ x: ux(x), y: uy(y) - (up || 120), text, col: col || '#fff7e2', t: 0, d: 1.1 }); }
  function wave(gx, gy) { const [x, y] = toView(gx, gy); fx.push({ k: 'ring', x: ux(x), y: uy(y) - 10, vx: 0, vy: 0, t: 0, d: 0.7, r: 60 }); }

  function drawFx(dt) {
    fx = fx.filter(f => (f.t += dt / f.d) < 1);
    for (const f of fx) {
      f.x += f.vx * dt; f.y += f.vy * dt; if (f.k !== 'ring') f.vy += 190 * dt;
      c.globalAlpha = 1 - f.t;
      if (f.k === 'ring') { c.globalAlpha = (1 - f.t) * 0.8; c.strokeStyle = '#fff3cf'; c.lineWidth = 5 * (1 - f.t) + 1.5; for (const q of [1, 0.6]) { c.beginPath(); c.ellipse(f.x, f.y, f.r * (0.4 + f.t * 1.7) * q, f.r * (0.4 + f.t * 1.7) * q * 0.55, 0, 0, TAU); c.stroke(); } }
      else { const r = f.r * (f.k === 'puff' ? 0.8 + f.t * 0.8 : 1 - f.t * 0.4); c.drawImage(f.k === 'puff' ? puffCv : sparkCv, f.x - r, f.y - r, r * 2, r * 2); }
    }
    c.globalAlpha = 1;
  }
  function drawWords(dt) {
    bangs = bangs.filter(b => (b.t += dt / b.d) < 1); c.textAlign = 'center'; c.lineJoin = 'round';
    for (const b of bangs) { const px = Math.max(44, 17 / V.s); c.font = px + 'px PWStory, Milonga, serif'; const pop = Math.min(1, b.t * 6), y = b.y - b.t * 34; c.globalAlpha = b.t > 0.7 ? (1 - b.t) / 0.3 : 1; c.save(); const w = c.measureText(b.text).width / 2 + 8, x = Math.max(w - MX, Math.min(V.cols * 100 + MX - w, b.x)); c.translate(x, y); c.scale(0.6 + pop * 0.4, 0.6 + pop * 0.4); c.strokeStyle = 'rgba(62,40,62,.9)'; c.lineWidth = px * 0.2; c.strokeText(b.text, 0, 0); c.fillStyle = b.col; c.fillText(b.text, 0, 0); c.restore(); }
    c.globalAlpha = 1;
  }
  function bubble(x, y, ch, col, fill) {
    const z = Math.max(1, 15 / (30 * V.s)); c.save(); c.translate(x, y); c.scale(z, z);
    c.beginPath(); c.ellipse(0, -26, 24, 23, 0, 0, TAU); c.moveTo(-7, -6); c.lineTo(0, 8); c.lineTo(8, -7); c.fillStyle = '#fffaf0'; c.fill(); c.strokeStyle = '#4b3644'; c.lineWidth = 2.4; c.beginPath(); c.ellipse(0, -26, 24, 23, 0, 0, TAU); c.stroke();
    if (fill > 0 && fill < 1) { c.beginPath(); c.moveTo(0, -26); c.arc(0, -26, 21, -Math.PI / 2, -Math.PI / 2 + TAU * fill); c.closePath(); c.fillStyle = 'rgba(240,170,60,.55)'; c.fill(); }
    c.fillStyle = col; c.font = '38px PWStory, Milonga, serif'; c.textAlign = 'center'; c.fillText(ch, 0, -13); c.restore();
  }
  const facing = d => d[1] < 0 ? 'u' : d[1] > 0 ? 'd' : 's';

  function drawHero(g) {
    const S = Art.S(), h = g.hero, k = g.L.key, p = C.pos(h), [x, y] = toView(p.x, p.y), d = dirView(h.dir), f = facing(d), sc = g.scarf ? 1 : 0;
    let X = ux(x), Y = uy(y), lift = 0, pose = 0, sx = 1, sy = 1;
    const spr = (q, z) => S.rabbit[k + q + z + (k === 'hard' ? sc : 1)];
    const under = C.isHide(g, h.x, h.y) && !h.moving;
    if (h.moving) { lift = Math.sin(h.t * Math.PI) * 24; pose = h.t > 0.12 && h.t < 0.86 ? 1 : 0; sy = 1 + Math.sin(h.t * TAU) * 0.05; sx = 2 - sy; }
    else { const b = Math.sin(clock * 3); sy = 1 + b * 0.015; sx = 1 - b * 0.01; }
    if (h.bump) { const q = Math.sin(h.bump.t * Math.PI) * 26, dv = dirView(h.bump.d); X += dv[0] * q; Y += dv[1] * q; }
    if (g.phase === 'caught') {
      const t = Math.min(1, g.phaseT / 0.5); lift = Math.sin(Math.min(1, g.phaseT * 1.5) * Math.PI) * 46; pose = 1;
      c.save(); c.translate(X, Y - lift - 50); c.rotate(Math.sin(g.phaseT * 18) * 0.16 * (1 - Math.min(1, g.phaseT / 1.2))); put(c, spr('d', 1), 0, 50, 1 + 0.06 * t); c.restore();
      for (let i = 0; i < 3; i++) { const a = clock * 5 + i * TAU / 3; c.drawImage(sparkCv, X + Math.cos(a) * 38 - 13, Y - 124 - lift + Math.sin(a) * 12 - 13, 26, 26); }
      return;
    }
    if (g.phase === 'win') {
      const t = g.phaseT; if (t < 0.9) { lift = Math.abs(Math.sin(t / 0.9 * TAU)) * 40; pose = lift > 8 ? 1 : 0; put(c, spr('d', pose), X, Y - lift, 1); }
      else if (t < 1.6) { const q = (t - 0.9) / 0.7, z = 1 - q * 0.45; c.save(); c.beginPath(); c.rect(X - 90, -26, 180, 200); c.clip(); put(c, spr('u', q > 0.2 && q < 0.8 ? 1 : 0), X, Y - q * 96 - Math.sin(q * Math.PI) * 12, z); c.restore(); }
      return;
    }
    if (h.inv > 0 && g.time > 0.1) c.globalAlpha = 0.62 + Math.sin(clock * 16) * 0.25;
    if (under) {
      // Only hat, ears and eyes show; they duck lower when he is close.
      const m = C.pos(g.man), near = Math.hypot(m.x - h.x, m.y - h.y) < 2.4; h.duck = (h.duck || 0) + ((near ? 1 : 0) - (h.duck || 0)) * 0.16;
      const s = spr('d', 0), cut = 74, off = -6 + h.duck * 24 + Math.sin(clock * 2.4) * 1.4, r = s.cv.width / s.w;
      c.drawImage(s.cv, 0, 0, s.cv.width, cut * r, X - s.ax, Y - s.ay + off, s.w, cut);
    } else {
      h.duck = 0; if (lift || !h.moving) { c.fillStyle = 'rgba(86,92,152,' + (0.32 - lift * 0.005) + ')'; c.beginPath(); c.ellipse(X, Y, 30 - lift * 0.3, 9, 0, 0, TAU); c.fill(); }
      put(c, spr(f, pose), X, Y - lift, f === 's' && d[0] < 0 ? -sx : sx, sy);
    }
    c.globalAlpha = 1;
  }
  function drawMan(g) {
    const S = Art.S(), m = g.man, p = C.pos(m), [x, y] = toView(p.x, p.y), d = dirView(m.dir), f = facing(d), X = ux(x), Y = uy(y);
    const cross = m.mode === 'chase' || g.phase === 'caught' ? 1 : 0, ph = (m.steps + m.t) * 2, st = m.moving ? [1, 0, 2, 0][Math.floor(ph) % 4] : 0, bob = m.moving ? Math.abs(Math.sin(ph * Math.PI / 2)) * 4 : Math.sin(clock * 2) * 0.8;
    c.fillStyle = 'rgba(86,92,152,.34)'; c.beginPath(); c.ellipse(X + 3, Y, 38, 11, 0, 0, TAU); c.fill();
    c.save(); c.translate(X, Y); c.rotate(m.moving ? Math.sin(ph * Math.PI / 2) * 0.035 : 0); const s = S.man[f + st + cross], fl = f === 's' && d[0] < 0 ? -1 : 1; put(c, s, 0, -bob, 0.93 * fl, 0.93); c.restore();
    V.man = { X, Y, lx: X + (f === 's' ? 42 * fl : f === 'u' ? -38 : 38), ly: Y - 36 };
  }
  function drawCat(g) {
    const S = Art.S(), k = g.cat, [bx, by] = toView(k.bed.x, k.bed.y), p = C.pos(k), [x, y] = toView(p.x, p.y), X = ux(x), Y = uy(y);
    if (k.mode === 'sleep') { const b = 1 + Math.sin(clock * 2.1) * 0.02, j = k.stir > 0 ? Math.sin(clock * 34) * 3 * k.stir : 0; put(c, S.cat.sleep, X + j, Y, 1, b); return; }
    c.fillStyle = 'rgba(86,92,152,.3)'; c.beginPath(); c.ellipse(X, Y, 32, 9, 0, 0, TAU); c.fill();
    const d = dirView(k.dir), f = facing(d), run = Math.floor(clock * 9) % 2; if (k.wait > 0) { put(c, S.cat.d, X, Y - 8, 1.06); return; }
    put(c, f === 's' ? S.cat['s' + run] : S.cat[f], X, Y - (k.moving ? Math.abs(Math.sin(clock * 14)) * 6 : 0), f === 's' && d[0] < 0 ? -1 : 1, 1);
    void bx; void by;
  }

  function drawGame(dt, showUi) {
    const g = V.g, S = Art.S();
    c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(V.bg, 0, 0);
    c.setTransform(dpr * V.s, 0, 0, dpr * V.s, dpr * V.ox, dpr * V.oy);
    // what he can see: warm lantern light on the squares (Easy)
    if (g.L.showSight && g.phase !== 'win') {
      const on = {}; for (const [x, y] of C.sight(g)) on[x + ',' + y] = 1;
      for (const k in on) if (!(k in sightA)) sightA[k] = 0;
      for (const k in sightA) {
        sightA[k] += ((on[k] || 0) - sightA[k]) * Math.min(1, dt * 11); if (sightA[k] < 0.02 && !on[k]) { delete sightA[k]; continue; }
        const [gx, gy] = k.split(',').map(Number), [x, y] = toView(gx, gy); c.globalAlpha = sightA[k] * 0.9; c.drawImage(sightTile(), x * 100 - 6, y * 100 - 6, 112, 112);
      }
      c.globalAlpha = 1;
    }
    // footprints fade as the snow fills them
    prints = prints.filter(q => (q.t += dt) < 9);
    for (const q of prints) { c.globalAlpha = 0.42 * (1 - q.t / 9); c.fillStyle = '#8187bd'; c.save(); c.translate(q.x, q.y); c.rotate(q.a); if (q.m) { c.beginPath(); c.ellipse(q.f * 11, 0, 7, 12, 0, 0, TAU); c.fill(); } else { c.beginPath(); c.ellipse(-8, 0, 4, 9, 0, 0, TAU); c.ellipse(8, 0, 4, 9, 0, 0, TAU); c.ellipse(-3, -14, 3, 4, 0, 0, TAU); c.ellipse(4, -17, 3, 4, 0, 0, TAU); c.fill(); } c.restore(); }
    c.globalAlpha = 1;
    if (mark) { mark.t += dt; const [x, y] = toView(mark.x, mark.y), a = Math.max(0, 1 - mark.t / 1.4); if (a <= 0) mark = null; else { c.globalAlpha = a; c.strokeStyle = '#c2363a'; c.lineWidth = 5; c.beginPath(); c.ellipse(ux(x), uy(y) - 22, 34 + Math.sin(mark.t * 9) * 4, 26 + Math.sin(mark.t * 9) * 3, 0, 0, TAU); c.stroke(); c.globalAlpha = 1; } }

    const list = V.statics.map(o => ({ y: o.y, o }));
    for (const it of g.items) if (!it.got) { const [x, y] = toView(it.x, it.y); list.push({ y: uy(y) - 1, it, X: ux(x), Y: uy(y) }); }
    const hp = C.pos(g.hero), hy = toView(hp.x, hp.y)[1]; list.push({ y: uy(hy) + (g.phase === 'win' || g.phase === 'caught' ? 200 : C.isHide(g, g.hero.x, g.hero.y) && !g.hero.moving ? -0.5 : 1), hero: 1 });
    const mp = C.pos(g.man); list.push({ y: uy(toView(mp.x, mp.y)[1]) + 0.5, man: 1 });
    if (g.cat && g.cat.mode !== 'sleep') list.push({ y: uy(toView(C.pos(g.cat).x, C.pos(g.cat).y)[1]), cat: 1 });
    list.sort((a, b) => a.y - b.y);
    for (const e of list) {
      if (e.o) {
        const o = e.o;
        if (o.s) { if (o.back) { /* the dark inside of the can goes behind the rabbit */ } put(c, o.s, o.X, o.Y, o.sc || undefined, o.sc); }
        else if (o.t === 'N') put(c, S.snowman[g.scarf ? 0 : 1], o.X, o.Y);
        else if (o.t === 'L') put(c, C.gateOpen(g, o.gx, o.gy) ? S.gateOpen : S.gateShut, o.X, o.Y + 6);
        else if (o.t === 'R') { put(c, S.robinPost, o.X, o.Y); if (!g.robin.done) { const hop = Math.max(0, Math.sin(clock * 2.6)) ** 8 * 9; put(c, S.robin, o.X, o.Y - 43 - hop, Math.sin(clock * 0.7) > 0 ? 1.1 : -1.1, 1.1); } else if (g.robin.fly < 1.4) { g.robin.fly += dt; const q = g.robin.fly; put(c, Math.floor(q * 14) % 2 ? S.robinFly : S.robin, o.X + q * 260, o.Y - 43 - q * 330, 1.1); } }
        else if (o.t === 'Z') { if (g.cat.mode === 'sleep') drawCat(g); else put(c, S.cushion, o.X, o.Y); }
      } else if (e.it) { const b = Math.sin(clock * 3 + e.it.x * 1.7 + e.it.y) * 4; c.fillStyle = 'rgba(86,92,152,.28)'; c.beginPath(); c.ellipse(e.X, e.Y - 8, 18 - b * 0.6, 6, 0, 0, TAU); c.fill(); put(c, e.it.type === 'key' ? S.key : S.apple, e.X, e.Y - 16 + b, e.it.type === 'key' ? 1.15 : 1.12); }
      else if (e.hero) drawHero(g); else if (e.man) drawMan(g); else drawCat(g);
    }
    drawFx(dt);

    // dusk, with warm pools of lamplight
    const k = V.light.getContext('2d'); k.globalCompositeOperation = 'source-over'; k.drawImage(V.lightBase, 0, 0); k.globalCompositeOperation = 'lighter'; k.save(); k.scale(1 / LS, 1 / LS);
    const m = V.man, dv = dirView(g.man.dir); lightAt(k, V.ox + (m.lx + dv[0] * 40) * V.s, V.oy + (m.ly + 20 + dv[1] * 40) * V.s, 210 * V.s, 1); k.restore();
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'multiply'; c.imageSmoothingEnabled = true; c.drawImage(V.light, 0, 0, V.light.width, V.light.height, 0, 0, V.light.width * LS * dpr, V.light.height * LS * dpr);
    c.globalCompositeOperation = 'lighter'; c.setTransform(dpr * V.s, 0, 0, dpr * V.s, dpr * V.ox, dpr * V.oy);
    for (const l of V.lamps) if (l[4] || l[1] === -48) { const f = 0.24 + Math.sin(clock * 7 + l[0]) * 0.015 + Math.sin(clock * 11.3 + l[1]) * 0.012, r = l[1] === -48 ? 60 : 95; c.globalAlpha = f; c.drawImage(glowCv, l[0] - r, l[1] - 26 - r + (l[1] === -48 ? 26 : 0), r * 2, r * 2); }
    c.globalAlpha = 0.42; c.drawImage(glowCv, m.lx - 56, m.ly - 56, 112, 112); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';

    // signs that must stay easy to see
    if (g.phase === 'play') {
      const M = g.man; if (M.mode === 'chase') bubble(m.X, m.Y - 172, '!', '#c2272d', 0); else if (M.notice > 0.02) bubble(m.X, m.Y - 172, '?', '#6d4a34', M.notice); else if (M.mode === 'search') bubble(m.X, m.Y - 172, '?', '#6d4a34', 0);
      if (g.cat && g.cat.mode === 'sleep') { const [x, y] = toView(g.cat.x, g.cat.y); if (g.cat.stir > 0.03) bubble(ux(x) - 6, uy(y) - 56, '?', '#566081', g.cat.stir); else { c.fillStyle = '#fff7e2'; c.strokeStyle = 'rgba(62,40,62,.75)'; c.lineWidth = 6; c.lineJoin = 'round'; for (let i = 0; i < 3; i++) { const q = (clock * 0.45 + i / 3) % 1; c.globalAlpha = Math.sin(q * Math.PI); c.font = (22 + q * 20) + 'px PWStory, Milonga, serif'; const zx = ux(x) + 4 + q * 30 + Math.sin(q * 6) * 5, zy = uy(y) - 58 - q * 46; c.strokeText('z', zx, zy); c.fillText('z', zx, zy); } c.globalAlpha = 1; } }
      if (C.ready(g)) { const [x, y] = toView(g.home.x, g.home.y), b = Math.sin(clock * 5) * 9; c.globalAlpha = 0.55 + Math.sin(clock * 5) * 0.2; c.globalCompositeOperation = 'lighter'; c.drawImage(glowCv, ux(x) - 110, uy(y) - 200, 220, 220); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; if (Math.hypot(g.hero.x - x, g.hero.y - y) > 0.5) { c.save(); c.translate(ux(x), uy(y) - 38 + b); c.beginPath(); c.moveTo(0, -44); c.lineTo(30, -10); c.lineTo(12, -10); c.lineTo(12, 26); c.lineTo(-12, 26); c.lineTo(-12, -10); c.lineTo(-30, -10); c.closePath(); c.fillStyle = '#cc2b30'; c.fill(); c.lineWidth = 5; c.lineJoin = 'round'; c.strokeStyle = '#fff7e2'; c.stroke(); c.restore(); } }
    }
    drawWords(dt);
    if (ring && showUi) { c.setTransform(dpr, 0, 0, dpr, 0, 0); c.lineWidth = 2.5; c.strokeStyle = 'rgba(255,250,235,.75)'; c.fillStyle = 'rgba(255,250,235,.16)'; c.beginPath(); c.arc(ring.x, ring.y, 34, 0, TAU); c.fill(); c.stroke(); c.fillStyle = 'rgba(255,250,235,.8)'; c.beginPath(); c.arc(ring.x + ring.dx * 22, ring.y + ring.dy * 22, 13, 0, TAU); c.fill(); }
    snow(dt);
    // story-book circle that closes when Nutmeg is caught and opens again at the gate
    let q = 0; if (g.phase === 'caught') q = Math.min(1, Math.max(0, (g.phaseT - 1.05) / 0.75)); else if (g.phase === 'play' && g.caught && g.phaseT < 0.5) q = 1 - g.phaseT / 0.5;
    if (q > 0 && !calm) { const p = C.pos(g.hero), [x, y] = toView(p.x, p.y), X = V.ox + ux(x) * V.s, Y = V.oy + (uy(y) - 50) * V.s, far = Math.hypot(W, H); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.beginPath(); c.rect(0, 0, W, H); c.arc(X, Y, Math.max(0, far * (1 - q) ** 2), 0, TAU, true); c.fillStyle = '#2c4159'; c.fill(); }
  }
  let sightCv;
  function sightTile() {
    if (sightCv) return sightCv; sightCv = canvas(168, 168); const k = sightCv.getContext('2d'); k.scale(1.5, 1.5); P.seed(9);
    wash(k, [[8, 9], [56, 6], [104, 9], [106, 56], [103, 103], [56, 106], [9, 103], [6, 56]], '#f7b83c', { a: 0.34, n: 3, j: 2.5, edge: 0.3, pool: 0.12, lit: 0.3 }); return sightCv;
  }
  function step(gx, gy, dir, man, n) { const [x, y] = toView(gx, gy), d = dirView(dir); if (viewCell(x, y) === ',') return; prints.push({ x: ux(x), y: uy(y) - 6, a: Math.atan2(d[1], d[0]) + Math.PI / 2, t: 0, m: man, f: n % 2 ? 1 : -1 }); if (prints.length > 70) prints.shift(); }

  function snow(dt) {
    if (!flakes.length) return; c.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (const f of flakes) { f.y += dt * (0.028 + f.z * 0.045) * f.w; f.p += dt; if (f.y > 1.04) { f.y = -0.04; f.x = Math.random(); } const r = 1.5 + f.z * 2.9, x = f.x * W + Math.sin(f.p * 0.9) * 14 * f.z; c.globalAlpha = 0.45 + f.z * 0.4; c.drawImage(flakeCv, x - r, f.y * H - r, r * 2, r * 2); }
    c.globalAlpha = 1;
  }

  // ---------- the title picture ----------
  // focus = the part of the screen the menu leaves free, in CSS pixels.
  function layoutTitle(focus) {
    const s = Math.min(focus.w / 500, focus.h / 370), cx = focus.x + focus.w / 2, base = focus.y + focus.h - 30 * s;
    T = { s, cx, base }; P.seed(404);
    const back = canvas(cv.width, cv.height), front = canvas(cv.width, cv.height); let k = back.getContext('2d');
    const x0 = -cx / s, x1 = (W - cx) / s, y0 = -base / s, y1 = (H - base) / s, S = Art.S();
    const g = k.createLinearGradient(0, 0, 0, base * dpr); g.addColorStop(0, '#223a58'); g.addColorStop(0.5, '#476a8a'); g.addColorStop(0.8, '#a98f9f'); g.addColorStop(1, '#e8b68c'); k.fillStyle = g; k.fillRect(0, 0, back.width, back.height);
    k.scale(dpr, dpr); k.translate(cx, base); k.scale(s, s);
    for (let i = 0; i < 12; i++) { const x = R(x0, x1), y = R(y0, -190), r = R(90, 260); k.fillStyle = rgba(i % 2 ? '#8fa9c6' : '#2c4667', 0.12); k.beginPath(); k.ellipse(x, y, r, r * 0.28, R(-0.1, 0.1), 0, TAU); k.fill(); }
    for (let i = 0; i < 34; i++) dot(k, R(x0, x1), R(y0, -230), R(0.8, 1.9), '#fff3d2', R(0.35, 0.9));
    const mx = Math.min(232, x1 - 40), my = -222; glow(k, mx, my, 130, '#ffe9b8', 0.5); wash(k, el(mx, my, 34, 34), '#fff2cf', { edge: 0.2, pool: 0.15 });
    // hills, a far cottage, firs
    const hill = (y, col, a) => { const p = [[x0 - 30, 40]]; for (let i = 0; i <= 9; i++) p.push([x0 - 30 + (x1 - x0 + 60) * i / 9, y + Math.sin(i * 1.7 + y) * 24]); p.push([x1 + 30, 40]); wash(k, p, col, { edge: a, j: 2, pool: 0.12 }); };
    hill(-190, '#7f94b8', 0.2); for (let x = x0; x < x1; x += R(34, 60)) { k.globalAlpha = 0.5; put(k, S.firPlain, x, -160 + Math.sin(x) * 14, R(0.35, 0.55)); } k.globalAlpha = 1; hill(-150, '#c4cde6', 0.2);
    cottage(k, -150, -128);
    for (const [x, y, z] of [[-262, -96, 0.95], [262, -100, 1.05], [214, -108, 0.75], [330, -90, 1.2], [-340, -92, 1.15], [-430, -96, 1], [420, -98, 0.95], [510, -94, 1.2], [-520, -94, 1.2], [600, -96, 1], [-610, -96, 1]]) put(k, S.firPlain, x, y, z);
    P.finish(back, { over: true, grain: 0.35, bloom: 0.3, scale: dpr * 1.1 });

    k = front.getContext('2d'); k.scale(dpr, dpr); k.translate(cx, base); k.scale(s, s);
    // garden wall with the gate, then the lane in front where Nutmeg sits
    k.save(); k.translate(0, -52); const w = x1 - x0; bricks(k, x0 - 10, -84, w + 20, 96);
    for (let i = 0; i < w / 80; i++) { const x = R(x0, x1); if (Math.abs(x - 40) < 90) continue; for (let j = 0; j < 20; j++) dabs(k, null, 1, [x + R(-24, 24), -84 + j * 4, 8, 8], ['#3f7355', '#2c5446', '#6a9a6c'], [6, 11], { asp: 0.7, a0: 0.8, a1: 1 }); }
    cap(k, x0 - 10, -104, w + 20, 26);
    k.translate(-10, 10); k.scale(1.22, 1.22); titleGate(k); k.restore();
    const ground = [[x0 - 20, -44], [-200, -46], [-60, -40], [40, -44], [180, -38], [x1 + 20, -44], [x1 + 20, y1 + 20], [0, y1 + 24], [x0 - 20, y1 + 20]]; wash(k, ground, '#e9e8f6', { edge: 0.25, pool: 0, a: 0.9, lit: 0 });
    for (let i = 0; i < 14; i++) { const x = R(x0, x1), y = R(-30, Math.max(40, y1)), r = R(50, 150); k.fillStyle = rgba(i % 3 ? '#b9c1e4' : '#fff1da', 0.28); k.beginPath(); k.ellipse(x, y, r, r * 0.2, 0, 0, TAU); k.fill(); }
    for (let x = x0; x < x1; x += R(60, 110)) for (let i = -2; i <= 2; i++) ink(k, [[x, -34], [x + i * 3, -43], [x + i * 6, -50]], 1.8, { col: '#8a9a70', a: 0.75 });
    k.fillStyle = 'rgba(112,118,176,.3)'; k.beginPath(); k.ellipse(-142, 4, 62, 12, 0, 0, TAU); k.fill();
    // the trail of runaway apples
    for (const [x, y, z, r] of [[-46, 2, 0.95, 0.3], [-10, -14, 0.8, -0.5], [20, -28, 0.68, 0.8], [40, -44, 0.55, 0]]) { k.fillStyle = 'rgba(112,118,176,.35)'; k.beginPath(); k.ellipse(x + 3, y, 19 * z, 5 * z, 0, 0, TAU); k.fill(); k.save(); k.translate(x, y - 16 * z); k.rotate(r); k.translate(0, 18 * z); Art.apple(k, z); k.restore(); ink(k, [[x - 26 * z, y - 1], [x - 40 * z, y + 3]], 2.4, { col: '#9aa2cf', a: 0.6 }); }
    put(k, S.lamp, 196, -14, 1.12);
    P.finish(front, { grain: 0.4, bloom: 0.25, scale: dpr * 1.1 });
    const Z = Math.max(1.5, 1.45 * s * dpr);
    P.seed(501); T.bun = P.sprite(130, 140, 65, 128, Z, k2 => Art.rabbit(k2, 'hard', 'd', 0, true)); T.sock = P.sprite(70, 100, 35, 90, Z, k2 => Art.stocking(k2, true));
    T.back = back; T.front = front;
  }
  function titleGate(k) {
    const wd = '#8f6242';
    shape(k, [[4, 2], [4, -60], [18, -88], [50, -100], [82, -88], [96, -60], [96, 2], [50, 4]], '#8b8598'); wash(k, [[3, -66], [16, -92], [50, -106], [84, -92], [97, -66], [84, -80], [50, -94], [16, -80]], Art.SNOW, { edge: 0.35, pool: 0.15 });
    shape(k, [[14, 2], [14, -56], [26, -78], [50, -86], [74, -78], [86, -56], [86, 2], [50, 3]], '#2f2b48', { pool: 0.6 });
    for (let i = 0; i < 5; i++) shape(k, [[17 + i * 13.4, -22], [17 + i * 13.4, -58 - [2, 16, 22, 16, 2][i]], [29 + i * 13.4, -58 - [10, 20, 22, 12, -6][i]], [29 + i * 13.4, -22], [23 + i * 13.4, -20]], wd, { ink: 1.3 });
    shape(k, rect(16, -62, 68, 7, 2), '#6d4a34', { ink: 1.2 }); shape(k, rect(16, -35, 68, 7, 2), '#6d4a34', { ink: 1.2 });
    ink(k, el(50, -52, 13, 13), 9, { closed: true, col: '#2f6a50', a: 1, flat: 1 }); for (let i = 0; i < 7; i++) dot(k, 50 + Math.cos(i * 0.9) * 13, -52 + Math.sin(i * 0.9) * 13, 2.2, Art.BERRY); shape(k, [[50, -38], [38, -44], [37, -31]], Art.BERRY, { ink: 1.1 }); shape(k, [[50, -38], [62, -44], [63, -31]], Art.BERRY, { ink: 1.1 });
    Art.lantern(k, -14, -46, 1.05); Art.lantern(k, 114, -46, 1.05);
  }
  function cottage(k, x, y) {
    k.save(); k.translate(x, y); shape(k, rect(-58, -62, 116, 70, 3), '#c9a58c'); shape(k, rect(26, -132, 18, 40, 2), '#a3716c');
    shape(k, [[-74, -56], [-44, -110], [0, -116], [44, -110], [74, -56], [0, -60]], '#6f6a84'); wash(k, [[-76, -56], [-46, -112], [0, -120], [46, -112], [76, -56], [60, -62], [36, -94], [0, -98], [-36, -94], [-60, -62]], Art.SNOW, { edge: 0.3, pool: 0.15 });
    for (const q of [-32, 32]) { glow(k, q, -30, 46, '#ffca6e', 0.75); shape(k, rect(q - 14, -46, 28, 28, 3), '#ffd77c', { pool: 0.15, ink: 1.6 }); ink(k, [[q, -46], [q, -18]], 1.8); ink(k, [[q - 14, -32], [q + 14, -32]], 1.8); }
    shape(k, rect(-10, -36, 20, 44, 6), '#7d3a44'); for (let i = 0; i < 6; i++) { k.fillStyle = rgba('#dfe4f2', 0.22 - i * 0.03); k.beginPath(); k.ellipse(36 + i * 9 + Math.sin(i) * 7, -146 - i * 19, 10 + i * 4, 8 + i * 3, 0, 0, TAU); k.fill(); }
    k.restore();
  }
  function drawTitle(dt) {
    const S = Art.S(); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(T.back, 0, 0);
    const u = () => c.setTransform(dpr * T.s, 0, 0, dpr * T.s, dpr * T.cx, dpr * T.base); u();
    // Mr. Pottlewick walks up and down behind the wall: only hat, face and lantern light show
    const q = (clock * 0.055) % 1, dir = q < 0.5 ? 1 : -1, x = -30 + (q < 0.5 ? q * 2 : 2 - q * 2) * 230, ph = clock * 3.2; put(c, S.man['s' + [1, 0, 2, 0][Math.floor(ph) % 4] + '0'], x, -84 + Math.abs(Math.sin(ph * 1.57)) * -3, 1.05 * dir, 1.05);
    c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.5; c.drawImage(glowCv, x + dir * 44 - 80, -214, 160, 160); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(T.front, 0, 0); u();
    const b = Math.sin(clock * 2.2); put(c, T.bun, -152, 4, 1.42 - b * 0.008, 1.42 + b * 0.014); c.save(); c.translate(-92, -64); c.rotate(Math.sin(clock * 1.7) * 0.09 + 0.1); put(c, T.sock, 0, 70, 0.98); c.restore();
    c.globalCompositeOperation = 'lighter'; for (const [gx, gy, r, a] of [[196, -136, 120, 0.42], [-19, -100, 66, 0.3], [138, -100, 66, 0.3], [-182, -158, 60, 0.22], [-118, -158, 60, 0.22]]) { c.globalAlpha = a + Math.sin(clock * 6 + gx) * 0.02; c.drawImage(glowCv, gx - r, gy - r, r * 2, r * 2); } c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    snow(dt);
  }
  function tick(dt) { clock += dt; }
  function reset() { fx = []; prints = []; bangs = []; sightA = {}; mark = null; ring = null; }
  return { init, helpers, size, layout, layoutTitle, cellAt, drawGame, drawTitle, tick, reset, puff, sparkle, say, wave, step, dirView: d => V && V.flip ? [d[1], d[0]] : d, setRing: r => { ring = r; }, setMark: m => { mark = m; }, get view() { return V; }, get hasTitle() { return !!T; } };
})();

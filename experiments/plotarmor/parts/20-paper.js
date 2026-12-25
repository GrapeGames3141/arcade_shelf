// Cut-paper art, all drawn in code. Art units: 200 = one page unit. x right, y down, y 0 is where the piece stands on the page.
// A piece is a list of parts; each part is its own cutout with a pivot, so it can move like a paper puppet.
const PAPER = (() => {
  'use strict';
  const C = { ink: '#24304d', cream: '#fff5e1', white: '#fffdf6', tomato: '#d9402f', brick: '#a8352c', rust: '#d9663a', orange: '#ee8a3a', gold: '#f3b53a', butter: '#fbdc86', leaf: '#6fa047', moss: '#47743a', pine: '#2c5a48', teal: '#2f8a86', deep: '#1f5a63', sky: '#9fd0e0', blue: '#3f6fb0', navy: '#2b3a6b', plum: '#6d3560', grape: '#8d5a9e', rose: '#e58b95', blush: '#f4bfb0', skin: '#f3cba4', tan: '#c99762', wood: '#8a5638', bark: '#5c3a2e', slate: '#4a5170', gray: '#9aa3b2', silver: '#c9d1da', night: '#232748' };
  const cv = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };
  let seed = 11; const R = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, reseed = (n) => { seed = n * 7919 % 2147483646 + 1; };
  let S = 1; // pixels per art unit, set by the sheet being drawn

  // ---- Paper stock: grain and printed patterns
  const pats = {};
  const grain = () => pats.grain || (pats.grain = (() => { const c = cv(256, 256), x = c.getContext('2d'), im = x.createImageData(256, 256); reseed(5); for (let i = 0; i < 65536; i++) { const v = 236 + R() * 20 - (R() < .03 ? 16 : 0); im.data.set([v, v, v - 1, 255], i * 4); } x.putImageData(im, 0, 0); for (let i = 0; i < 520; i++) { x.strokeStyle = `rgba(${R() < .5 ? '90,70,60' : '255,255,255'},${.05 + R() * .1})`; x.lineWidth = .6 + R() * .9; const a = R() * 7, X = R() * 256, Y = R() * 256, l = 4 + R() * 15; x.beginPath(); x.moveTo(X, Y); x.quadraticCurveTo(X + Math.cos(a) * l * .5 + R() * 4, Y + Math.sin(a) * l * .5 + R() * 4, X + Math.cos(a) * l, Y + Math.sin(a) * l); x.stroke(); } return c; })());
  const LINES = ['and nobody had thought to ask the goose', 'which was, in its way, a kind of answer', 'so they waited until it was Tuesday', 'the third door was mostly for show', 'he had never cared for soup, but', 'there was only one spoon between them', 'and the moon went on being the moon', 'as anyone in the village could tell you', 'it was a perfectly good hat, once'];
  const tile = { // [size, painter]
    dots: [28, (x, c) => { x.fillStyle = c; for (const [a, b] of [[7, 7], [21, 21]]) { x.beginPath(); x.arc(a, b, 3.6, 0, 7); x.fill(); } }], specks: [46, (x, c) => { x.fillStyle = c; reseed(3); for (let i = 0; i < 11; i++) { x.beginPath(); x.ellipse(4 + R() * 38, 4 + R() * 38, 1.4 + R() * 1.6, 2.4 + R() * 2, R() * 3, 0, 7); x.fill(); } }],
    stripe: [16, (x, c) => { x.fillStyle = c; x.fillRect(0, 0, 6, 16); }], band: [18, (x, c) => { x.fillStyle = c; x.fillRect(0, 0, 18, 7); }], check: [24, (x, c) => { x.fillStyle = c; x.globalAlpha = .55; x.fillRect(0, 0, 12, 24); x.fillRect(0, 0, 24, 12); }], hatch: [12, (x, c) => { x.strokeStyle = c; x.lineWidth = 2; for (const k of [-12, 0, 12]) { x.beginPath(); x.moveTo(k, 12); x.lineTo(k + 12, 0); x.stroke(); } }],
    star: [44, (x, c) => { x.fillStyle = c; for (const [a, b, r] of [[11, 12, 6], [33, 33, 4.5]]) { x.beginPath(); for (let i = 0; i < 10; i++) { const q = i * Math.PI / 5 - 1.57, m = i % 2 ? r * .42 : r; x.lineTo(a + Math.cos(q) * m, b + Math.sin(q) * m); } x.fill(); } }],
    news: [230, (x, c) => { x.fillStyle = c; x.font = '15px YoungSerif, Georgia, serif'; for (let i = 0; i < 12; i++) x.fillText(LINES[i % LINES.length], -((i * 53) % 70), 14 + i * 19.2); }], knit: [18, (x, c) => { x.strokeStyle = c; x.lineWidth = 2.6; x.lineCap = 'round'; x.beginPath(); x.moveTo(2, 4); x.lineTo(9, 13); x.lineTo(16, 4); x.stroke(); }], brick: [40, (x, c) => { x.strokeStyle = c; x.lineWidth = 2; x.strokeRect(0, 0, 40, 20); x.strokeRect(-20, 20, 40, 20); x.strokeRect(20, 20, 40, 20); }], flower: [54, (x, c) => { x.fillStyle = c; for (const [a, b] of [[14, 14], [41, 41]]) for (let i = 0; i < 5; i++) { x.beginPath(); x.arc(a + Math.cos(i * 1.257) * 5, b + Math.sin(i * 1.257) * 5, 3.4, 0, 7); x.fill(); } }], ermine: [40, (x, c) => { x.fillStyle = c; for (const [a, b] of [[10, 8], [30, 27]]) { x.beginPath(); x.moveTo(a, b); x.lineTo(a + 3.5, b + 11); x.lineTo(a, b + 9); x.lineTo(a - 3.5, b + 11); x.fill(); } }], scale: [22, (x, c) => { x.strokeStyle = c; x.lineWidth = 2; for (const [a, b] of [[11, 0], [0, 11], [22, 11]]) { x.beginPath(); x.arc(a, b, 11, 0, 3.15); x.stroke(); } }],
  };
  const printed = (name, col) => { const k = name + col; if (pats[k]) return pats[k]; const [n, f] = tile[name], q = 2, c = cv(n * q, n * q), x = c.getContext('2d'); x.scale(q, q); f(x, col); return (pats[k] = c); };
  const paint = (x, img, sc) => { const p = x.createPattern(img, 'repeat'); if (p && p.setTransform) p.setTransform(new DOMMatrix([sc, 0, 0, sc, 0, 0])); return p; };

  // ---- Cutting: every shape gets a soft shadow on what lies under it, grain, a lit edge and a dark edge
  const P = (d) => typeof d === 'string' ? new Path2D(d) : d, OFF = 9000;
  const mir = (d, cx = 0) => { const p = new Path2D(); p.addPath(P(d), new DOMMatrix([-1, 0, 0, 1, 2 * cx, 0])); return p; }, put = (d, x, y, rot = 0, sx = 1, sy = sx) => { const p = new Path2D(); p.addPath(P(d), new DOMMatrix().translate(x, y).rotate(rot).scale(sx, sy)); return p; };
  const el = (x, y, rx, ry = rx, rot = 0) => { const p = new Path2D(); p.ellipse(x, y, rx, ry, rot, 0, 6.2832); return p; }, join = (...a) => { const p = new Path2D(); a.forEach((q) => p.addPath(P(q))); return p; };
  const rr = (x, y, w, h, r = 6) => { const p = new Path2D(); p.roundRect(x, y, w, h, r); return p; };
  const poly = (...a) => 'M' + a.map((q) => q.join(' ')).join('L') + 'Z';
  const cut = (x, d, fill, o = {}) => {
    const p = P(d), sh = o.sh == null ? 4 : o.sh;
    if (sh) { x.save(); x.globalCompositeOperation = 'source-atop'; x.shadowColor = `rgba(22,10,34,${o.sa || .42})`; x.shadowBlur = sh * 1.5 * S; x.shadowOffsetX = (OFF + sh * .4) * S; x.shadowOffsetY = sh * .8 * S; x.translate(-OFF, 0); x.fillStyle = '#000'; x.fill(p); x.restore(); }
    x.save(); if (o.a) x.globalAlpha = o.a; x.fillStyle = fill; x.fill(p); x.clip(p);
    if (o.shade) { const [x0, y0, x1, y1, c] = o.shade, g = x.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, c); x.fillStyle = g; x.fillRect(-900, -1400, 2800, 2800); }
    if (o.pat) { x.save(); x.globalAlpha = o.pa || .5; if (o.pr) x.rotate(o.pr); x.fillStyle = paint(x, printed(o.pat, o.pc || '#fff'), (o.ps || 1) / 2); x.fillRect(-2000, -2000, 4000, 4000); x.restore(); }
    x.globalCompositeOperation = 'multiply'; x.fillStyle = paint(x, grain(), .62); x.fillRect(-2000, -2000, 4000, 4000); x.globalCompositeOperation = 'source-over';
    const e = o.e || 1; x.lineWidth = 2.6 * e; x.lineJoin = 'round'; x.translate(1.1 * e, 1.3 * e); x.strokeStyle = 'rgba(255,255,255,.4)'; x.stroke(p); x.translate(-2.2 * e, -2.6 * e); x.strokeStyle = 'rgba(30,10,30,.24)'; x.stroke(p); x.restore();
  };
  const line = (x, d, col, w = 3, o = {}) => { x.save(); x.strokeStyle = col; x.lineWidth = w; x.lineCap = 'round'; x.lineJoin = 'round'; if (o.dash) x.setLineDash(o.dash); if (o.a) x.globalAlpha = o.a; x.stroke(P(d)); x.restore(); };
  const flat = (x, d, col, a) => { x.save(); if (a) x.globalAlpha = a; x.fillStyle = col; x.fill(P(d)); x.restore(); };
  const eye = (x, X, Y, r) => { cut(x, el(X, Y, r), C.white, { sh: 2.5, e: .7 }); }, brad = (x, X, Y, r = 4.6) => { cut(x, el(X, Y, r), '#e2b23f', { sh: 2, e: .7 }); flat(x, el(X - r * .3, Y - r * .35, r * .32), '#fff7cf', .9); };
  // leaf shape from (0,0) pointing up, and a feather with a split
  const LEAF = 'M0 0 C-16 -18 -18 -52 0 -78 C18 -52 16 -18 0 0Z', FEATHER = 'M0 0 C-14 -14 -20 -48 -6 -78 C4 -84 14 -74 16 -60 C20 -36 12 -12 0 0Z';
  const saw = (x0, x1, y, h, n, dn = 1) => { let d = ''; for (let i = 0; i <= n; i++) { const a = x0 + (x1 - x0) * i / n; if (i) d += `L${(a - (x1 - x0) / n / 2).toFixed(1)} ${y + h * dn}`; d += `L${a.toFixed(1)} ${y}`; } return d; };
  const scal = (x0, x1, y, r, n) => { let d = ''; const w = (x1 - x0) / n; for (let i = 0; i < n; i++) d += `Q${(x0 + w * (i + .5)).toFixed(1)} ${y + r * 2} ${(x0 + w * (i + 1)).toFixed(1)} ${y}`; return d; };

  return { C, cv, R, reseed, get S() { return S; }, set S(v) { S = v; }, grain, printed, paint, P, mir, put, el, join, rr, poly, cut, line, flat, eye, brad, LEAF, FEATHER, saw, scal, LINES, tile };
})();

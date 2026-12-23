// The sign and stain sheet: one canvas that holds every label, screen, poster, bullet hole and splat.
const DEC = { cv: null, cx: null, tex: null, x: 0, y: 512, rows: [], map: new Map(), dirty: false, S: 2048 };
const FONT = '"Bahnschrift","DIN Condensed","Roboto Condensed","Arial Narrow",Arial,sans-serif';
function decInit() {
  if (!DEC.cv) { DEC.cv = document.createElement('canvas'); DEC.cv.width = DEC.cv.height = DEC.S; DEC.cx = DEC.cv.getContext('2d', { willReadFrequently: false }); DEC.tex = gl.createTexture(); }
  const c = DEC.cx; c.clearRect(0, 0, DEC.S, DEC.S); DEC.map.clear(); DEC.rows = []; DEC.x = 0; DEC.y = 512; DEC.dirty = true;
  const g = makeRng(99);
  // row 0 (256 px cells): bullet hole, scorch, splat a-d, spike hole, growth stain
  const cell = (i, f) => { c.save(); c.beginPath(); c.rect((i % 8) * 256, (i >> 3) * 256, 256, 256); c.clip(); c.translate((i % 8) * 256 + 128, (i >> 3) * 256 + 128); f(); c.restore(); };
  const rad = (r, stops) => { const G = c.createRadialGradient(0, 0, 0, 0, 0, r); for (const [t, s] of stops) G.addColorStop(t, s); return G; };
  cell(0, () => { c.fillStyle = rad(70, [[0, 'rgba(4,4,5,1)'], [.35, 'rgba(8,8,9,1)'], [.5, 'rgba(150,145,140,.95)'], [.7, 'rgba(70,66,62,.6)'], [1, 'rgba(20,18,16,0)']]); c.beginPath(); for (let k = 0; k <= 18; k++) { const a = k / 18 * TAU, r = 46 + g() * 24; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.fill(); });
  cell(1, () => { c.fillStyle = rad(124, [[0, 'rgba(6,5,5,.96)'], [.3, 'rgba(12,9,8,.85)'], [.65, 'rgba(22,16,12,.42)'], [1, 'rgba(24,18,14,0)']]); c.fillRect(-128, -128, 256, 256); });
  for (let q = 0; q < 4; q++) cell(2 + q, () => { const blob = (x, y, r, a) => { c.fillStyle = `rgba(${44 + g() * 16 | 0},${8 + g() * 6 | 0},${16 + g() * 10 | 0},${a})`; c.beginPath(); const n = 13; for (let k = 0; k <= n; k++) { const an = k / n * TAU, rr = r * (.72 + .5 * hash3(k % n, q, x | 0)); c.lineTo(x + Math.cos(an) * rr, y + Math.sin(an) * rr); } c.fill(); };
    blob(0, 0, 52, .96); for (let k = 0; k < 26; k++) { const a = g() * TAU, d = 38 + g() * 76, r = 3 + g() * 15 * (1 - d / 135); blob(Math.cos(a) * d, Math.sin(a) * d, Math.max(2, r), .95); if (g() < .5) { c.strokeStyle = 'rgba(48,9,18,.92)'; c.lineWidth = 2 + g() * 5; c.beginPath(); c.moveTo(Math.cos(a) * 34, Math.sin(a) * 34); c.lineTo(Math.cos(a) * d, Math.sin(a) * d); c.stroke(); } } });
  cell(6, () => { c.fillStyle = rad(60, [[0, 'rgba(0,0,0,1)'], [.45, 'rgba(6,6,7,1)'], [.6, 'rgba(120,118,116,.9)'], [1, 'rgba(50,46,42,0)']]); c.fillRect(-60, -60, 120, 120); c.strokeStyle = 'rgba(14,13,13,.85)'; for (let k = 0; k < 9; k++) { const a = g() * TAU; c.lineWidth = 1.5 + g() * 2.5; c.beginPath(); c.moveTo(Math.cos(a) * 20, Math.sin(a) * 20); let x = Math.cos(a) * 20, y = Math.sin(a) * 20; for (let j = 0; j < 4; j++) { x += Math.cos(a + (g() - .5) * 1.4) * 24; y += Math.sin(a + (g() - .5) * 1.4) * 24; c.lineTo(x, y); } c.stroke(); } });
  cell(7, () => { for (let k = 0; k < 30; k++) { let a = g() * TAU, x = 0, y = 0; c.strokeStyle = `rgba(${40 + g() * 20 | 0},10,16,.9)`; for (let j = 0; j < 9; j++) { c.lineWidth = Math.max(.6, 9 - j); c.beginPath(); c.moveTo(x, y); a += (g() - .5) * .9; x += Math.cos(a) * 13; y += Math.sin(a) * 13; c.lineTo(x, y); c.stroke(); } } });
  // row 1: smear, footprint drips, cracks, claw marks
  cell(8, () => { for (let k = 0; k < 40; k++) { const y = (g() - .5) * 90, x0 = -118 + g() * 40, x1 = 118 - g() * 130; c.strokeStyle = `rgba(${46 + g() * 16 | 0},9,14,${.35 + g() * .5})`; c.lineWidth = 2 + g() * 9; c.beginPath(); c.moveTo(x0, y); c.quadraticCurveTo(0, y + (g() - .5) * 26, x1, y + (g() - .5) * 34); c.stroke(); } });
  cell(9, () => { for (let k = 0; k < 4; k++) { const x = -60 + k * 40; for (let j = 0; j < 3; j++) { c.strokeStyle = j ? 'rgba(160,156,150,.55)' : 'rgba(9,8,8,.95)'; c.lineWidth = j ? 2 : 9; c.beginPath(); c.moveTo(x + (j ? 6 : 0), -112 + k * 7); c.quadraticCurveTo(x + 16 + j * 2, 0, x + 34 + (j ? 4 : 0), 112 - k * 9); c.stroke(); } } });
  cell(10, () => { c.strokeStyle = 'rgba(6,6,7,.95)'; for (let k = 0; k < 7; k++) { let a = k / 7 * TAU + g(), x = 0, y = 0, w = 6; for (let j = 0; j < 8; j++) { c.lineWidth = w; w *= .78; c.beginPath(); c.moveTo(x, y); a += (g() - .5) * 1.1; x += Math.cos(a) * 17; y += Math.sin(a) * 17; c.lineTo(x, y); c.stroke(); } } });
  cell(11, () => { c.fillStyle = rad(126, [[0, 'rgba(190,220,70,.95)'], [.4, 'rgba(120,170,30,.8)'], [.75, 'rgba(60,100,16,.45)'], [1, 'rgba(40,70,10,0)']]); c.beginPath(); for (let k = 0; k <= 22; k++) { const a = k / 22 * TAU, r = 88 + g() * 36; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.fill(); });
  cell(12, () => { for (let k = 0; k < 60; k++) { const a = g() * TAU, d = Math.sqrt(g()) * 110; c.fillStyle = `rgba(${200 + g() * 50 | 0},${226 + g() * 28 | 0},255,${.25 + g() * .5})`; c.beginPath(); c.arc(Math.cos(a) * d, Math.sin(a) * d, 3 + g() * 14, 0, TAU); c.fill(); } });
}
const DCELL = { hole: 0, scorch: 1, splat: 2, spike: 6, growth: 7, smear: 8, claw: 9, crack: 10, bile: 11, frost: 12 };
const dcell = (i) => [(i % 8) / 8 + .001, (i >> 3) / 8 + .001, (i % 8 + 1) / 8 - .001, ((i >> 3) + 1) / 8 - .001];
// draw something once and get its rectangle in the sheet: key, pixel size, painter(ctx, w, h)
function decal(key, w, h, paint) {
  if (DEC.map.has(key)) return DEC.map.get(key);
  // shelves: the lowest one that fits, else a new one
  let sh = null; for (const q of DEC.rows) if (q.h >= h && q.h <= h * 1.7 + 8 && q.x + w <= DEC.S && (!sh || q.h < sh.h)) sh = q; if (!sh && DEC.y + h > DEC.S) for (const q of DEC.rows) if (q.h >= h && q.x + w <= DEC.S && (!sh || q.h < sh.h)) sh = q;
  if (!sh) { if (DEC.y + h > DEC.S) { console.warn('sign sheet full', key); const none = [0, 0, .001, .001]; DEC.map.set(key, none); return none; } sh = { y: DEC.y, h, x: 0 }; DEC.rows.push(sh); DEC.y += h + 4; } DEC.x = sh.x; const DY = sh.y;
  const c = DEC.cx; c.save(); c.translate(DEC.x, DY); c.beginPath(); c.rect(0, 0, w, h); c.clip(); paint(c, w, h); c.restore();
  const r = [(DEC.x + 1) / DEC.S, (DY + 1) / DEC.S, (DEC.x + w - 1) / DEC.S, (DY + h - 1) / DEC.S]; sh.x += w + 4; DEC.map.set(key, r); DEC.dirty = true; return r;
}
function decUpload() {
  if (!DEC.dirty) return; DEC.dirty = false; gl.activeTexture(gl.TEXTURE0 + TU.uDecal); gl.bindTexture(gl.TEXTURE_2D, DEC.tex);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, DEC.cv); gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  if (EXT_ANISO) gl.texParameterf(gl.TEXTURE_2D, EXT_ANISO.TEXTURE_MAX_ANISOTROPY_EXT, 4); gl.activeTexture(gl.TEXTURE0);
}
// ready-made painters
const wearOff = (c, w, h, k) => { const g = makeRng(w * 31 + h); c.globalCompositeOperation = 'destination-out'; for (let i = 0; i < w * h / 900 * k; i++) { c.globalAlpha = .3 + g() * .7; c.beginPath(); c.ellipse(g() * w, g() * h, 1 + g() * 5, .6 + g() * 2, g() * 3, 0, TAU); c.fill(); } c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; };
function signRect(text, o) {
  o = o || {}; const lines = text.split('\n'), fs = o.fs || 54, pad = o.pad === undefined ? fs * .35 : o.pad; const c0 = DEC.cx; c0.font = `${o.wt || 700} ${fs}px ${FONT}`; const tw = Math.max(...lines.map(l => c0.measureText(l).width)) + (o.arrow ? fs * 1.3 : 0);
  const w = Math.ceil(tw + pad * 2), h = Math.ceil(lines.length * fs * 1.08 + pad * 1.5);
  const r = decal('s|' + text + JSON.stringify(o), w, h, (c) => {
    if (o.bg) { c.fillStyle = o.bg; c.fillRect(0, 0, w, h); } if (o.border) { c.strokeStyle = o.border; c.lineWidth = fs * .08; c.strokeRect(fs * .1, fs * .1, w - fs * .2, h - fs * .2); }
    c.fillStyle = o.fg || 'rgba(235,232,222,.95)'; c.font = `${o.wt || 700} ${fs}px ${FONT}`; c.textBaseline = 'top'; const ax = o.arrow === 'l' ? fs * 1.3 : 0; lines.forEach((l, i) => c.fillText(l, pad + ax, pad * .75 + i * fs * 1.08));
    if (o.arrow) { c.save(); c.translate(o.arrow === 'l' ? pad + fs * .45 : w - pad - fs * .45, h / 2); if (o.arrow === 'l') c.scale(-1, 1); if (o.arrow === 'u') c.rotate(-PI / 2); if (o.arrow === 'd') c.rotate(PI / 2); c.beginPath(); c.moveTo(fs * .45, 0); c.lineTo(0, -fs * .4); c.lineTo(0, -fs * .16); c.lineTo(-fs * .42, -fs * .16); c.lineTo(-fs * .42, fs * .16); c.lineTo(0, fs * .16); c.lineTo(0, fs * .4); c.fill(); c.restore(); }
    if (o.wear !== 0) wearOff(c, w, h, o.wear || .5);
  }); return { r, asp: w / h };
}
const SCREENS = {
  vitals: (c, w, h) => { c.fillStyle = '#041412'; c.fillRect(0, 0, w, h); c.strokeStyle = '#38e0b0'; c.lineWidth = 3; for (let k = 0; k < 3; k++) { c.beginPath(); for (let x = 0; x < w * .7; x += 3) { const p = (x + k * 40) % 90; c.lineTo(x + 8, h * (.25 + k * .27) - (p > 40 && p < 46 ? 34 : p >= 46 && p < 52 ? -18 : 0) * (k === 2 ? 0 : 1) + Math.sin(x * .1) * 2); } c.stroke(); } c.fillStyle = '#7ff0cf'; c.font = `700 26px ${FONT}`; ['72', '118', '--'].forEach((t, i) => c.fillText(t, w * .8, h * (.29 + i * .27))); },
  text: (c, w, h) => { c.fillStyle = '#0a0d06'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffb648'; c.font = `600 17px monospace`; const g = makeRng(5); for (let i = 0; i < 11; i++) { let s = ''; const n = 8 + g() * 22; for (let k = 0; k < n; k++) s += g() < .16 ? ' ' : 'ABCDEFGHIKLMNOPRSTUVX0123456789-:'[g() * 33 | 0]; c.globalAlpha = .55 + g() * .45; c.fillText(s, 12, 24 + i * 20); } c.globalAlpha = 1; },
  alert: (c, w, h) => { c.fillStyle = '#1a0304'; c.fillRect(0, 0, w, h); c.fillStyle = '#ff4030'; c.fillRect(10, 10, w - 20, 40); c.fillStyle = '#1a0304'; c.font = `800 32px ${FONT}`; c.fillText('BREACH', 24, 41); c.fillStyle = '#ff6a50'; c.font = `600 22px ${FONT}`; c.fillText('SHAFT 3  /  LEVEL -4', 24, 86); c.fillText('SEAL LOST 02:14', 24, 116); c.strokeStyle = '#ff4030'; c.lineWidth = 3; c.beginPath(); c.moveTo(w * .5, 140); c.lineTo(w * .5 + 48, 222); c.lineTo(w * .5 - 48, 222); c.closePath(); c.stroke(); c.font = `800 52px ${FONT}`; c.fillText('!', w * .5 - 8, 212); },
  map: (c, w, h) => { c.fillStyle = '#04101a'; c.fillRect(0, 0, w, h); c.strokeStyle = '#4ab0ff'; c.lineWidth = 2; const g = makeRng(3); for (let i = 0; i < 9; i++) { const x = 14 + g() * (w - 110), y = 14 + g() * (h - 80); c.strokeRect(x, y, 30 + g() * 60, 22 + g() * 46); } c.fillStyle = '#ff5040'; c.beginPath(); c.arc(w * .62, h * .58, 7, 0, TAU); c.fill(); },
  bars: (c, w, h) => { c.fillStyle = '#0c0a02'; c.fillRect(0, 0, w, h); const g = makeRng(8); for (let i = 0; i < 12; i++) { const v = .15 + g() * .8; c.fillStyle = v > .75 ? '#ff5030' : '#ffc050'; c.fillRect(14 + i * (w - 28) / 12, h - 18 - v * (h - 50), (w - 28) / 12 - 5, v * (h - 50)); } c.font = `700 18px ${FONT}`; c.fillStyle = '#ffd890'; c.fillText('LOAD', 14, 24); },
  off: (c, w, h) => { c.fillStyle = '#050607'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(120,130,140,.5)'; c.lineWidth = 1.5; const g = makeRng(4); for (let k = 0; k < 9; k++) { let x = w * .4, y = h * .45, a = k / 9 * TAU; c.beginPath(); c.moveTo(x, y); for (let j = 0; j < 7; j++) { a += (g() - .5) * .9; x += Math.cos(a) * 26; y += Math.sin(a) * 26; c.lineTo(x, y); } c.stroke(); } },
};
const screenRect = (k) => decal('scr|' + k, 256, 256, SCREENS[k]);

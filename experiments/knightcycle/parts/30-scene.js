// The street at night: baked layers, lamps, riders with lamplight, loose bodies, particles, words.
const SC = (() => {
const C = KNCore, { clamp, smooth } = C, P = DR.P, INK = DR.INK, TAU = Math.PI * 2;
const D0 = 2.05, TM = 0.95, LAMP = 8;
const V = { W: 390, H: 700, dpr: 1, ease: 1, foe: 'kevin', S: 54, GY: 420, tall: true };
let ctx = null, cv = null, baked = {};
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };

const NEIGH = [
  { hx: 5.6,  robe: '#c9748f', robe2: '#f0c8d4', skin: '#e6b592', hair: 'curlers', mug: 1, id: 0 },
  { hx: 15.2, robe: '#5f86b8', robe2: '#c9dcf0', skin: '#8d5a3e', hair: 'cap', id: 1 },
  { hx: 25.4, robe: '#7a9a5a', robe2: '#d8e8b8', skin: '#f0c4a0', hair: 'x', beard: 1, id: 2 },
  { hx: 35.0, robe: '#b98a4a', robe2: '#f3dcae', skin: '#a8714c', hair: 'x', hairC: '#d8d4e4', mug: 1, id: 3 }
];
const HT = 40, YT = 32, NT = 24; // tile widths in layer metres

function layout(canvas) {
  cv = canvas; ctx = cv.getContext('2d');
  const W = V.W = Math.max(280, cv.clientWidth), H = V.H = Math.max(240, cv.clientHeight);
  V.dpr = Math.min(window.devicePixelRatio || 1, Math.max(1, Math.sqrt(2.6e6 / (W * H))), 2.5) * V.ease;
  cv.width = Math.round(W * V.dpr); cv.height = Math.round(H * V.dpr);
  V.tall = H > W * 0.9;
  V.S = V.tall ? Math.min(W / 6.5, H * 0.62 / 4) : Math.min(W / 7.6, H * 0.78 / 3.2);
  if (V.foe === 'penny' && !V.tall) V.S *= 0.80; // room for a very tall man
  V.GY = V.tall ? Math.round(H * 0.66) : Math.round(H * 0.82);
  V.sepM = Math.min(W * (V.tall ? 0.61 : 0.54), 5.2 * V.S);
  V.sepX = Math.max(V.sepM + 6, Math.min(W - (V.tall ? (V.foe === 'tandem' ? 2.35 : 1.95) : 2.7) * V.S, V.sepM + 1.4 * V.S));
  V.c = (V.sepM / V.S - D0) / TM;
  bake();
}
// distance between the riders in world metres, and on screen in px, for time-to-contact T
function dist(T) {
  if (T <= TM) return D0 + V.c * T;
  const u = T - TM, r = 0.7, v = 9;
  return D0 + V.c * TM + V.c * u + (v - V.c) * (u < r ? u * u / (2 * r) : u - r / 2);
}
function sep(T) {
  if (T <= TM) return (D0 + V.c * T) * V.S;
  const room = V.sepX - V.sepM, tau = room / Math.max(1, V.c * V.S);
  return V.sepM + room * (1 - Math.exp(-(T - TM) / tau));
}

// ---------- baking ----------
function bake() {
  const { W, H, dpr, S, GY } = V, k = Math.min(dpr, 2);
  const r = C.rng(77);
  // sky
  let c = mk(W * k, H * k), g = c.getContext('2d'); g.scale(k, k);
  let gr = g.createLinearGradient(0, 0, 0, GY); gr.addColorStop(0, '#14133a'); gr.addColorStop(0.55, '#2b2763'); gr.addColorStop(1, '#6a4f8c');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  for (let i = 0; i < W * GY / 2600; i++) { const y = Math.pow(r(), 1.5) * GY * 0.75; g.globalAlpha = 0.25 + r() * 0.65; g.fillStyle = r() < 0.2 ? '#ffe9c0' : '#dfe6ff'; g.beginPath(); g.arc(r() * W, y, 0.5 + r() * 0.9, 0, TAU); g.fill(); }
  g.globalAlpha = 1;
  const mx = V.tall ? W * 0.47 : W * 0.60, my = V.tall ? H * 0.262 : H * 0.30, mr = Math.min(34, H * 0.052);
  gr = g.createRadialGradient(mx, my, mr * 0.6, mx, my, mr * 4.5); gr.addColorStop(0, 'rgba(255,240,205,.34)'); gr.addColorStop(1, 'rgba(255,240,205,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, GY);
  g.fillStyle = '#ffefcb'; g.beginPath(); g.arc(mx, my, mr, 0, TAU); g.fill(); g.fillStyle = '#ecd6ad'; for (const [a, b, q] of [[-0.35, -0.2, 0.2], [0.3, 0.25, 0.26], [0.1, -0.45, 0.12], [-0.25, 0.42, 0.13]]) { g.beginPath(); g.arc(mx + a * mr, my + b * mr, q * mr, 0, TAU); g.fill(); }
  g.fillStyle = 'rgba(150,130,190,.22)'; for (const [x, y, w] of [[0.2, 0.30, 0.5], [0.85, 0.42, 0.45], [0.55, 0.12, 0.3]]) { for (let i = 0; i < 5; i++) { g.beginPath(); g.ellipse(x * W + (i - 2) * w * W * 0.13, y * GY + Math.sin(i * 2) * 3, w * W * 0.13, 5 + (i % 3) * 3, 0, 0, TAU); g.fill(); } }
  baked.sky = c;
  // far trees and roofs, seamless
  const fs = S * 0.34, FT = 30; c = mk(FT * fs * k, 4 * fs * k + 2); g = c.getContext('2d'); g.scale(fs * k, fs * k); g.translate(0, 4);
  for (const [col, amp, n] of [['#4a3c78', 1.0, 9], ['#38306a', 0.6, 13]]) {
    g.fillStyle = col; g.beginPath(); g.moveTo(0, 0);
    for (let i = 0; i <= 240; i++) { const x = i / 240 * FT, a = x / FT * TAU; g.lineTo(x, -(0.9 + amp * (0.8 + 0.45 * Math.abs(Math.sin(a * n)) + 0.28 * Math.abs(Math.sin(a * (n + 8) + 1)) + 0.10 * Math.abs(Math.sin(a * 41))))); }
    g.lineTo(FT, 0); g.closePath(); g.fill();
  }
  baked.far = { c, w: FT * fs, h: 4 * fs, s: fs };
  bakeHouses(k); bakeYard(k); bakeNear(k);
  // rider layers
  const rs = Math.min(S * dpr * 1.08, 250);
  const box = { penny: [5.0, 4.4, 1.7, 3.95], tandem: [4.9, 3.95, 2.5, 3.45] }[V.foe] || [4.3, 3.95, 1.75, 3.45];
  for (const w of ['you', 'foe']) { const [a, h, ox, oy] = w === 'you' ? [4.3, 3.95, 1.75, 3.45] : box; baked[w] = { c: mk(a * rs, h * rs), s: rs, ox, oy }; }
  // light sprites
  const L = mk(256, 256); g = L.getContext('2d'); gr = g.createRadialGradient(128, 128, 0, 128, 128, 128); gr.addColorStop(0, 'rgba(255,226,160,1)'); gr.addColorStop(0.25, 'rgba(255,214,140,.55)'); gr.addColorStop(1, 'rgba(255,200,120,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); baked.glow = L;
}
function bakeHouses(k) {
  const s = V.S * 0.62; const c = mk(HT * s * k, 6.4 * s * k), g = c.getContext('2d'); g.scale(s * k, s * k); g.translate(0, 6.2); DR.use(g);
  const wall = ['#5a5b96', '#7a5688', '#4b6d8e', '#8a6a7c'], wall2 = ['#4a4a82', '#664674', '#3d5b7a', '#745668'], roof = ['#2e2a58', '#3c2850', '#27365c', '#40304e'];
  for (let i = 0; i < 4; i++) {
    const x = i * 10 + 0.9, w = 7.4;
    const box = (a, b, ww, h, f) => { g.fillStyle = f; g.fillRect(a, b, ww, h); g.lineWidth = 0.05; g.strokeStyle = INK; g.strokeRect(a, b, ww, h); };
    box(x, -3.9, w, 3.9, wall[i]);
    g.strokeStyle = wall2[i]; g.lineWidth = 0.03; g.beginPath(); for (let y = -3.7; y < 0; y += 0.24) { g.moveTo(x + 0.03, y); g.lineTo(x + w - 0.03, y); } g.stroke();
    if (i % 2) DR.blob((q) => { q.moveTo(x - 0.4, -3.8); q.lineTo(x + w * 0.5, -6.0); q.lineTo(x + w + 0.4, -3.8); q.closePath(); }, roof[i], 0.06);
    else DR.blob((q) => { q.moveTo(x - 0.4, -3.8); q.lineTo(x + 1.1, -5.5); q.lineTo(x + w - 1.1, -5.5); q.lineTo(x + w + 0.4, -3.8); q.closePath(); }, roof[i], 0.06);
    if (i !== 1) { box(x + 1.4, -5.9, 0.55, 1.1, '#5d4066'); }
    const win = (a, b, lit, ww, hh) => { ww = ww || 1.0; hh = hh || 1.05; box(a - 0.09, b - 0.09, ww + 0.18, hh + 0.18, '#d8d2e8'); box(a, b, ww, hh, lit ? '#ffd27d' : '#26244e');
      if (lit) { g.fillStyle = '#ffe9b4'; g.fillRect(a + 0.05, b + 0.05, ww * 0.42, hh - 0.1); g.fillStyle = '#e88f6a'; g.beginPath(); g.moveTo(a, b); g.quadraticCurveTo(a + ww * 0.3, b + hh * 0.5, a, b + hh); g.fill(); g.beginPath(); g.moveTo(a + ww, b); g.quadraticCurveTo(a + ww * 0.7, b + hh * 0.5, a + ww, b + hh); g.fill(); }
      g.lineWidth = 0.05; g.strokeStyle = '#d8d2e8'; g.beginPath(); g.moveTo(a + ww / 2, b); g.lineTo(a + ww / 2, b + hh); g.moveTo(a, b + hh / 2); g.lineTo(a + ww, b + hh / 2); g.stroke(); };
    win(x + 0.7, -3.45, i === 1 || i === 3, 1.0, 0.95); win(x + 5.6, -3.45, i === 0 || i === 2, 1.0, 0.95); win(x + 3.2, -3.45, i === 2, 1.0, 0.95);
    win(x + 0.7, -1.85, i !== 1, 1.5, 1.1);
    // porch: door with a warm doorway, roof, posts, steps
    const px = x + 3.35; g.fillStyle = '#3a3364'; g.fillRect(px, -2.45, 3.5, 2.45);
    box(px + 0.35, -2.0, 0.95, 1.85, ['#c25a5a', '#4f9a8a', '#d6a24e', '#5b76c0'][i]); DR.ell(px + 1.12, -1.05, 0.05, 0.05, '#ffe2a0');
    let gr = g.createRadialGradient(px + 1.8, -2.0, 0.05, px + 1.8, -2.0, 2.2); gr.addColorStop(0, 'rgba(255,214,140,.85)'); gr.addColorStop(1, 'rgba(255,214,140,0)'); g.fillStyle = gr; g.fillRect(px, -2.45, 3.5, 2.45);
    DR.ell(px + 1.8, -2.12, 0.10, 0.12, '#fff3cf', 0.03);
    box(px - 0.15, -0.28, 3.8, 0.28, '#8d84ac'); box(px + 0.2, -0.14, 1.3, 0.16, '#a59cc2');
    DR.blob((q) => { q.moveTo(px - 0.35, -2.4); q.lineTo(px + 0.1, -2.85); q.lineTo(px + 3.4, -2.85); q.lineTo(px + 3.85, -2.4); q.closePath(); }, roof[i], 0.05);
    for (const a of [px - 0.05, px + 3.4]) box(a, -2.4, 0.15, 2.12, '#cfc8e2');
    for (let a = px + 1.75; a < px + 3.4; a += 0.24) { g.lineWidth = 0.05; g.strokeStyle = '#cfc8e2'; g.beginPath(); g.moveTo(a, -0.28); g.lineTo(a, -0.72); g.stroke(); }
    g.lineWidth = 0.09; g.beginPath(); g.moveTo(px + 1.6, -0.74); g.lineTo(px + 3.45, -0.74); g.stroke();
    // bushes
    for (const [a, q] of [[x + 0.3, 0.42], [x + 1.1, 0.5], [x + 2.0, 0.44], [x + 7.5, 0.5]]) { DR.ell(a, -0.25, 0.62, q, '#27466a', 0.05); g.fillStyle = '#34597c'; g.beginPath(); g.ellipse(a - 0.12, -0.36, 0.34, q * 0.5, 0, 0, TAU); g.fill(); }
  }
  // tree between houses
  for (const tx of [9.2, 29.3]) { DR.line([P(tx, 0), P(tx, -2.4)], 0.32, INK); DR.line([P(tx, 0), P(tx, -2.4)], 0.22, '#51406a'); for (const [a, b, q] of [[-0.6, -3.1, 0.9], [0.6, -3.2, 0.85], [0, -4.0, 1.0]]) DR.ell(tx + a, b, q, q * 0.9, '#2c4f74', 0.05); for (const [a, b, q] of [[-0.7, -3.35, 0.5], [0.0, -4.35, 0.55]]) { g.fillStyle = '#3b6488'; g.beginPath(); g.ellipse(tx + a, b, q, q * 0.6, 0, 0, TAU); g.fill(); } }
  baked.houses = { c, w: HT * s, h: 6.4 * s, s };
}
function bakeYard(k) {
  const s = V.S, kk = Math.min(k, 3600 / (YT * s)), top = 1.75; const c = mk(YT * s * kk, top * s * kk), g = c.getContext('2d'); g.scale(c.width / YT, s * kk); g.translate(0, top); DR.use(g);
  const r = C.rng(5);
  let gr = g.createLinearGradient(0, -0.72, 0, 0); gr.addColorStop(0, '#2b5a68'); gr.addColorStop(1, '#3a7473'); g.fillStyle = gr; g.fillRect(0, -0.72, YT, 0.62);
  g.strokeStyle = '#4f8f84'; g.lineWidth = 0.02; g.beginPath(); for (let i = 0; i < 260; i++) { const x = r() * YT, y = -0.68 + r() * 0.5; g.moveTo(x, y); g.lineTo(x + 0.03, y - 0.06); } g.stroke();
  // picket fence in stretches
  const fence = (a, b) => { for (let x = a; x < b; x += 0.2) DR.blob((q) => { q.moveTo(x, -0.66); q.lineTo(x, -1.24); q.lineTo(x + 0.055, -1.32); q.lineTo(x + 0.11, -1.24); q.lineTo(x + 0.11, -0.66); q.closePath(); }, '#cdc6e4', 0.022); DR.line([P(a, -0.86), P(b, -0.86)], 0.05, '#b3aad0'); DR.line([P(a, -1.10), P(b, -1.10)], 0.05, '#b3aad0'); };
  fence(1.4, 5.2); fence(11.6, 14.8); fence(20.2, 22.8); fence(26.6, 29.6);
  // sidewalk and curb
  g.fillStyle = '#8b83ad'; g.fillRect(0, -0.24, YT, 0.16); g.fillStyle = '#6d6592'; g.fillRect(0, -0.09, YT, 0.09); g.strokeStyle = INK; g.lineWidth = 0.022; g.beginPath(); g.moveTo(0, -0.24); g.lineTo(YT, -0.24); g.moveTo(0, 0); g.lineTo(YT, 0); for (let x = 0.5; x < YT; x += 1.6) { g.moveTo(x, -0.24); g.lineTo(x, -0.09); } g.stroke();
  // trash cans, most of them missing their lids
  const can = (x, lidOn, col, col2) => { DR.blob((q) => { q.moveTo(x - 0.25, -0.98); q.lineTo(x - 0.20, -0.28); q.lineTo(x + 0.20, -0.28); q.lineTo(x + 0.25, -0.98); q.closePath(); }, col, 0.028); g.strokeStyle = col2; g.lineWidth = 0.03; g.beginPath(); for (const a of [-0.12, 0, 0.12]) { g.moveTo(x + a, -0.92); g.lineTo(x + a * 0.85, -0.34); } g.stroke(); if (lidOn) DR.ell(x, -1.0, 0.29, 0.075, col2, 0.028); else { DR.ell(x, -0.98, 0.25, 0.06, '#2a2446', 0.026); DR.blob((q) => { q.moveTo(x - 0.16, -0.98); q.quadraticCurveTo(x - 0.12, -1.18, x, -1.08); q.quadraticCurveTo(x + 0.14, -1.17, x + 0.17, -0.98); q.closePath(); }, '#e8e2f2', 0.02); } };
  can(6.3, 0, '#8794a8', '#677489'); can(10.4, 1, '#4f8a66', '#38694c'); can(16.6, 0, '#8794a8', '#677489'); can(17.25, 0, '#4f8a66', '#38694c'); can(24.4, 1, '#8794a8', '#677489'); can(30.6, 0, '#4f8a66', '#38694c');
  const box = (x, col, flag) => { DR.line([P(x, -0.26), P(x, -0.95)], 0.11, INK); DR.line([P(x, -0.26), P(x, -0.95)], 0.06, '#a78a6c'); DR.blob((q) => { q.moveTo(x - 0.27, -0.92); q.lineTo(x - 0.27, -1.10); q.quadraticCurveTo(x - 0.25, -1.25, x - 0.12, -1.25); q.lineTo(x + 0.18, -1.25); q.quadraticCurveTo(x + 0.29, -1.23, x + 0.29, -1.10); q.lineTo(x + 0.29, -0.92); q.closePath(); }, col, 0.028); if (flag) { DR.line([P(x + 0.1, -1.08), P(x + 0.1, -1.40), P(x + 0.22, -1.40)], 0.05, INK); DR.line([P(x + 0.1, -1.08), P(x + 0.1, -1.40), P(x + 0.22, -1.40)], 0.026, '#e8574a'); } };
  box(8.8, '#c9d3e4', 1); box(19.0, '#e0a35a', 0); box(25.8, '#7fb0c9', 1);
  // lawn chair, for the committed spectator
  for (const [w, q] of [[0.06, INK], [0.03, '#cfd8e8']]) { DR.line([P(13.62, -0.28), P(14.06, -0.72)], w, q); DR.line([P(14.06, -0.28), P(13.62, -0.72), P(13.42, -1.30)], w, q); DR.line([P(13.62, -0.90), P(14.02, -0.90), P(14.06, -0.72)], w, q); }
  DR.line([P(13.64, -0.72), P(14.06, -0.72)], 0.11, INK); DR.line([P(13.64, -0.72), P(14.06, -0.72)], 0.07, '#e8574a'); DR.line([P(13.60, -0.80), P(13.45, -1.24)], 0.11, INK); DR.line([P(13.60, -0.80), P(13.45, -1.24)], 0.07, '#e8574a');
  baked.yard = { c, w: YT * s, h: top * s, s };
}
function bakeNear(k) { // the strip of lawn nearest the player
  const s = V.S * 1.18, h = Math.max(24, V.H - (V.GY + 0.74 * V.S)) + 4, kk = Math.min(k, 3600 / (NT * s)); const c = mk(NT * s * kk, (h + s * 0.9) * kk), g = c.getContext('2d'); g.scale(c.width / NT, s * kk); g.translate(0, 0.9); DR.use(g);
  const hm = h / s, r = C.rng(9);
  g.fillStyle = '#7a719e'; g.fillRect(0, 0, NT, 0.11); g.fillStyle = '#958db6'; g.fillRect(0, 0.1, NT, 0.30);
  g.strokeStyle = INK; g.lineWidth = 0.02; g.beginPath(); g.moveTo(0, 0); g.lineTo(NT, 0); g.moveTo(0, 0.4); g.lineTo(NT, 0.4); for (let x = 0.7; x < NT; x += 2) { g.moveTo(x, 0.1); g.lineTo(x - 0.12, 0.4); } g.stroke();
  let gr = g.createLinearGradient(0, 0.4, 0, Math.max(1.2, hm)); gr.addColorStop(0, '#2c5f68'); gr.addColorStop(1, '#17304a'); g.fillStyle = gr; g.fillRect(0, 0.41, NT, hm + 1);
  g.lineWidth = 0.022; for (let i = 0; i < 420; i++) { const x = r() * NT, y = 0.5 + r() * hm; g.strokeStyle = r() < 0.5 ? '#3f7f7c' : '#22506a'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 0.04, y - 0.09); g.moveTo(x + 0.04, y); g.lineTo(x + 0.09, y - 0.07); g.stroke(); }
  // gnome, flamingo, hose
  const gnome = (x, y) => { DR.blob((q) => { q.moveTo(x - 0.14, y); q.quadraticCurveTo(x - 0.17, y - 0.28, x, y - 0.3); q.quadraticCurveTo(x + 0.17, y - 0.28, x + 0.14, y); q.closePath(); }, '#5b76c0'); DR.ell(x, y - 0.33, 0.09, 0.09, '#eab28a', 0.02); DR.blob((q) => { q.moveTo(x - 0.09, y - 0.33); q.quadraticCurveTo(x, y - 0.06, x + 0.09, y - 0.33); q.quadraticCurveTo(x, y - 0.28, x - 0.09, y - 0.33); }, '#f4f0e6', 0.018); DR.blob((q) => { q.moveTo(x - 0.12, y - 0.38); q.lineTo(x + 0.03, y - 0.72); q.lineTo(x + 0.12, y - 0.38); q.closePath(); }, '#d8485a'); };
  const flam = (x, y) => { DR.line([P(x, y), P(x, y - 0.42)], 0.03, '#2a2446'); DR.blob((q) => { q.moveTo(x - 0.24, y - 0.46); q.quadraticCurveTo(x - 0.05, y - 0.68, x + 0.14, y - 0.52); q.quadraticCurveTo(x + 0.02, y - 0.36, x - 0.24, y - 0.46); }, '#f28bab'); DR.line([P(x + 0.11, y - 0.52), P(x + 0.21, y - 0.64), P(x + 0.10, y - 0.76), P(x + 0.17, y - 0.86)], 0.085, INK); DR.line([P(x + 0.11, y - 0.52), P(x + 0.21, y - 0.64), P(x + 0.10, y - 0.76), P(x + 0.17, y - 0.86)], 0.05, '#f28bab'); DR.line([P(x + 0.19, y - 0.86), P(x + 0.26, y - 0.82)], 0.04, INK); };
  gnome(3.2, 0.75); flam(9.4, 0.82); flam(10.1, 0.95); gnome(16.4, 0.78); flam(21.2, 0.85);
  if (hm > 1.6) { g.lineWidth = 0.08; g.strokeStyle = INK; const hose = () => { g.beginPath(); g.moveTo(11.5, 1.5); g.bezierCurveTo(13, 1.0, 13.4, 2.0, 14.4, 1.5); g.bezierCurveTo(15.2, 1.1, 15.7, 1.9, 16.8, 1.45); g.stroke(); }; hose(); g.lineWidth = 0.045; g.strokeStyle = '#57a06a'; hose(); }
  baked.near = { c, w: NT * s, h: h + s * 0.9, up: s * 0.9, s };
}

// ---------- drawing the world ----------
function tile(b, camx, y, x0, x1) {
  let sx = -((camx * b.s) % b.w) + V.W / 2; while (sx > x0) sx -= b.w; for (; sx < x1; sx += b.w) if (sx + b.w > x0) ctx.drawImage(b.c, sx, y, b.w + 0.5, b.h);
}
const lampOn = (n) => n === 0 ? 1 : ((n * 7 + 3) % 5 === 0 ? 0.55 : 1);
function litAt(x) {
  const n = Math.round(x / LAMP), d = Math.abs(x - n * LAMP), R = n === 0 ? 3.6 : 2.7;
  return lampOn(n) * smooth(1.35 * (1 - d / R));
}
function world(camx, t, st, x0, x1) {
  const { W, H, S, GY } = V, wx = (x) => (x - camx) * S + W / 2;
  const base = GY - 0.42 * S; // far curb
  tile(baked.far, camx, base - 0.7 * S - baked.far.h + 2, x0, x1);
  tile(baked.houses, camx, base - 0.62 * S - baked.houses.h * (6.2 / 6.4), x0, x1);
  // neighbours live on the house layer
  const hs = baked.houses.s, first = Math.floor((camx + (x0 - W / 2) / hs) / HT);
  for (let q = first; q <= first + 2; q++) for (const n of NEIGH) {
    const sx = (n.hx + q * HT - camx) * hs + W / 2; if (sx < x0 - 40 || sx > x1 + 40) continue;
    const mood = st.shout && st.shout.id === n.id && Math.abs(st.shout.sx - sx) < 200 ? 1 : st.rowdy || 0;
    ctx.save(); ctx.translate(sx, base - 0.62 * S - 0.28 * hs); ctx.scale(hs * 0.98, hs * 0.98); DR.use(ctx); DR.neighbor({ ...n, x: 0, y: 0, flip: sx > W / 2 }, t + n.hx, mood); ctx.restore();
  }
  tile(baked.yard, camx, base - baked.yard.h, x0, x1);
  // road
  const near = GY + 0.74 * S; let gr = ctx.createLinearGradient(0, base, 0, near); gr.addColorStop(0, '#39346a'); gr.addColorStop(1, '#2a2654'); ctx.fillStyle = gr; ctx.fillRect(x0, base, x1 - x0, near - base + 1);
  ctx.strokeStyle = '#4d467f'; ctx.lineWidth = Math.max(1, 0.02 * S); ctx.beginPath(); for (let x = Math.floor(camx - W / S); x < camx + W / S; x += 1.9) { const a = wx(x), y = base + (0.2 + 0.5 * Math.abs(Math.sin(x * 12.9))) * S; ctx.moveTo(a, y); ctx.lineTo(a + 0.18 * S, y + 0.02 * S); ctx.lineTo(a + 0.3 * S, y - 0.03 * S); } ctx.stroke();
  // lamps: pool, pole, cone, glow
  const n0 = Math.floor((camx + (x0 - W / 2) / S) / LAMP) - 1, n1 = Math.ceil((camx + (x1 - W / 2) / S) / LAMP) + 1;
  for (let n = n0; n <= n1; n++) {
    const x = wx(n * LAMP), on = lampOn(n) * (n && (n * 7 + 3) % 5 === 0 ? 0.6 + 0.4 * Math.sign(Math.sin(t * 13) + Math.sin(t * 31)) : 1), big = n === 0 ? 1.3 : 1, hx = x + 0.0, hy = GY - 3.02 * S, px = x + 0.62 * S;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.50 * on; ctx.drawImage(baked.glow, x - 2.7 * big * S, GY + 0.1 * S - 0.62 * S, 5.4 * big * S, 1.24 * S);
    ctx.globalAlpha = 0.22 * on; ctx.drawImage(baked.glow, x - 3.2 * big * S, base - 2.6 * S, 6.4 * big * S, 3.4 * S);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    ctx.save(); ctx.translate(px, base - 0.12 * S); ctx.scale(S, S); DR.use(ctx);
    const top = (hy - (base - 0.12 * S)) / S - 0.12, arm = (hx - px) / S;
    const pole = [P(0, 0), P(0, top + 0.45), P(-0.12, top + 0.08), P(arm + 0.1, top)];
    DR.line(pole, 0.13, INK); DR.line(pole, 0.075, '#5d5686'); DR.line([P(0, 0), P(0, -0.35)], 0.20, INK); DR.line([P(0, 0), P(0, -0.35)], 0.14, '#5d5686');
    DR.blob((c) => { c.moveTo(arm - 0.24, top + 0.13); c.quadraticCurveTo(arm, top - 0.16, arm + 0.24, top + 0.13); c.closePath(); }, '#5d5686', 0.03); DR.ell(arm, top + 0.14, 0.17, 0.06, on > 0.5 ? '#fff6d6' : '#c9a86a', 0.02);
    ctx.restore();
    ctx.globalCompositeOperation = 'lighter';
    gr = ctx.createLinearGradient(0, hy, 0, GY + 0.1 * S); gr.addColorStop(0, `rgba(255,222,150,${0.30 * on})`); gr.addColorStop(1, `rgba(255,214,140,${0.05 * on})`); ctx.fillStyle = gr;
    ctx.beginPath(); ctx.moveTo(hx - 0.16 * S, hy); ctx.lineTo(hx + 0.16 * S, hy); ctx.lineTo(hx + 1.75 * big * S, GY + 0.12 * S); ctx.lineTo(hx - 1.75 * big * S, GY + 0.12 * S); ctx.closePath(); ctx.fill();
    ctx.globalAlpha = 0.75 * on; ctx.drawImage(baked.glow, hx - 0.75 * S, hy - 0.72 * S, 1.5 * S, 1.5 * S);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#fff3cf'; for (let i = 0; i < 3; i++) { const a = t * (2.3 + i) + n * 2 + i * 2, q = 0.24 + 0.12 * Math.sin(t * 3 + i * 4); ctx.beginPath(); ctx.arc(hx + Math.cos(a) * q * S * 1.3, hy + 0.1 * S + Math.sin(a * 1.3) * q * S * 0.7, Math.max(1, 0.018 * S), 0, TAU); ctx.fill(); }
  }
}
function nearLawn(camx, x0, x1) { tile(baked.near, camx * 1, V.GY + 0.74 * V.S - baked.near.up, x0, x1); }

// a rider, tinted by how much lamplight falls on him
function riderAt(who, sx, sy, J, o, light) {
  const b = baked[who], g = b.c.getContext('2d'), { S } = V;
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.clearRect(0, 0, b.c.width, b.c.height);
  g.setTransform(b.s, 0, 0, b.s, b.ox * b.s, b.oy * b.s); DR.use(g); DR.mounted(who, J, o);
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-atop';
  const dark = (1 - light) * (who === 'you' ? 0.34 : o.dim == null ? 0.80 : o.dim);
  g.globalAlpha = dark; g.fillStyle = '#231f52'; g.fillRect(0, 0, b.c.width, b.c.height);
  if (light > 0.05) { const gr = g.createLinearGradient(0, 0, 0, b.c.height); gr.addColorStop(0, 'rgba(255,232,170,.42)'); gr.addColorStop(0.55, 'rgba(255,226,160,.12)'); gr.addColorStop(1, 'rgba(30,20,70,.20)'); g.globalAlpha = light; g.fillStyle = gr; g.fillRect(0, 0, b.c.width, b.c.height); }
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  // shadow, then the rider
  const m = who === 'you' ? 1 : -1;
  ctx.fillStyle = `rgba(12,9,34,${0.32 + 0.25 * light})`; ctx.beginPath(); ctx.ellipse(sx + (who === 'foe' && V.foe === 'tandem' ? 0.44 * S : 0), sy + 0.02 * S, (who === 'foe' && V.foe === 'tandem' ? 1.4 : 0.98) * S, 0.095 * S, 0, 0, TAU); ctx.fill();
  ctx.save(); ctx.translate(sx, sy); ctx.scale(m, 1); ctx.drawImage(b.c, -b.ox * S, -b.oy * S, b.c.width / b.s * S, b.c.height / b.s * S); ctx.restore();
}

// ---------- loose bodies ----------
// points in the rider's own frame (forward +x); the caller mirrors
function rag(J, push) {
  const names = ['hip', 'neck', 'head', 'elN', 'haN', 'elF', 'haF', 'knN', 'ftN', 'knF', 'ftF'], p = {};
  for (const n of names) p[n] = { x: J[n].x, y: J[n].y, r: n === 'head' ? 0.2 : n === 'hip' ? 0.13 : 0.06 };
  const st = [], add = (a, b, l, k) => st.push([p[a], p[b], l == null ? Math.hypot(p[a].x - p[b].x, p[a].y - p[b].y) : l, k || 0]);
  add('hip', 'neck', 0.5); add('neck', 'head', 0.25); add('hip', 'head', 0.66, 1); add('neck', 'elN', 0.29); add('elN', 'haN', 0.29); add('neck', 'elF', 0.31); add('elF', 'haF', 0.31);
  add('hip', 'knN', 0.44); add('knN', 'ftN', 0.43); add('hip', 'knF', 0.44); add('knF', 'ftF', 0.43); add('hip', 'ftN', 0.35, 1); add('hip', 'ftF', 0.35, 1); add('neck', 'knN', 0.42, 1); add('neck', 'knF', 0.42, 1);
  const R = { p, st, hits: 0, still: 0, t: 0 };
  for (const n of names) { const v = push(n, p[n]); p[n].px = p[n].x - v[0] / 120; p[n].py = p[n].y - v[1] / 120; }
  return R;
}
function ragStep(R, pins, onHit) { // one 1/120 s step
  R.t += 1 / 120; let speed = 0;
  for (const n in R.p) { const q = R.p[n]; let vx = (q.x - q.px) * 0.9992, vy = (q.y - q.py) * 0.9992; q.px = q.x; q.py = q.y; q.x += vx; q.y += vy + 11 / 14400; speed += Math.abs(vx) + Math.abs(vy); }
  for (let i = 0; i < 8; i++) {
    for (const [a, b, l, k] of R.st) { const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1e-5; if (k && d >= l) continue; const m = (d - l) / d * 0.5; a.x += dx * m; a.y += dy * m; b.x -= dx * m; b.y -= dy * m; }
    if (pins) for (const n in pins) { R.p[n].x = pins[n].x; R.p[n].y = pins[n].y; }
    for (const n in R.p) { const q = R.p[n]; if (q.y > -q.r) { const vy = q.y - q.py; if (i === 0 && vy > 0.012 && onHit) onHit(n, vy * 120, q); q.y = -q.r; q.py = q.y + vy * 0.28; q.px += (q.x - q.px) * 0.09; } }
  }
  R.still = speed < 0.012 ? R.still + 1 / 120 : 0;
}
function ragPose(R) {
  const p = R.p, J = {}; for (const n in p) J[n] = P(p[n].x, p[n].y);
  J.lean = Math.atan2(J.neck.x - J.hip.x, -(J.neck.y - J.hip.y)); J.headRot = Math.atan2(J.head.x - J.neck.x, -(J.head.y - J.neck.y));
  const c = Math.cos(J.lean), s = Math.sin(J.lean); J.shN = P(J.neck.x - 0.08 * s - 0.02 * c, J.neck.y + 0.08 * c); J.shF = P(J.neck.x - 0.08 * s + 0.05 * c, J.neck.y + 0.08 * c); return J;
}

// ---------- particles, words, bubbles ----------
const bits = []; let words = [], bubbles = [];
function puff(kind, x, y, n, o) {
  o = o || {}; for (let i = 0; i < n; i++) { const a = o.a == null ? Math.random() * TAU : o.a + (Math.random() - 0.5) * (o.spread || 1), v = (o.v || 2) * (0.4 + Math.random() * 0.8);
    bits.push({ kind, x: x + (Math.random() - 0.5) * 0.2, y: y + (Math.random() - 0.5) * 0.2, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: Math.random() * TAU, vr: (Math.random() - 0.5) * 12, t: 0, life: (o.life || 1) * (0.7 + Math.random() * 0.6), c: o.c }); }
  if (bits.length > 220) bits.splice(0, bits.length - 220);
}
function stepBits(dt) {
  for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; b.t += dt; if (b.t > b.life) { bits.splice(i, 1); continue; }
    const drag = b.kind === 'sheet' ? 2.2 : b.kind === 'dust' ? 3 : 0.4, gv = b.kind === 'sheet' ? 2.4 : b.kind === 'dust' ? -0.3 : b.kind === 'star' ? 3 : 9;
    b.vx -= b.vx * drag * dt; b.vy += gv * dt - b.vy * drag * dt * 0.8; if (b.kind === 'sheet') b.vx += Math.sin(b.t * 7 + b.r) * 2.2 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.r += b.vr * dt * (b.kind === 'sheet' ? 0.4 : 1); if (b.y > -0.02) { b.y = -0.02; b.vy *= -0.3; b.vx *= 0.7; b.vr *= 0.5; } }
  for (const w of words) w.t += dt; words = words.filter((w) => w.t < w.life); for (const w of bubbles) w.t += dt; bubbles = bubbles.filter((w) => w.t < w.life);
}
function drawBits(camx) {
  const { S, GY, W } = V;
  for (const b of bits) { const x = (b.x - camx) * S + W / 2, y = GY + b.y * S, f = 1 - b.t / b.life; ctx.save(); ctx.translate(x, y);
    if (b.kind === 'dust') { ctx.globalAlpha = f * 0.5; ctx.fillStyle = '#b9aed8'; ctx.beginPath(); ctx.arc(0, 0, (0.05 + b.t * 0.22) * S, 0, TAU); ctx.fill(); }
    else if (b.kind === 'spark') { ctx.globalAlpha = f; ctx.strokeStyle = b.c || '#ffe08a'; ctx.lineWidth = Math.max(1.2, 0.03 * S); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-b.vx * 0.03 * S, -b.vy * 0.03 * S); ctx.stroke(); }
    else if (b.kind === 'star') { ctx.globalAlpha = Math.min(1, f * 2); ctx.rotate(b.r); ctx.scale(S * 0.11, S * 0.11); ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = i * TAU / 10, q = i % 2 ? 0.45 : 1; ctx.lineTo(Math.cos(a) * q, Math.sin(a) * q); } ctx.closePath(); ctx.fillStyle = b.c || '#ffd75e'; ctx.fill(); ctx.lineWidth = 0.2; ctx.strokeStyle = INK; ctx.stroke(); }
    else if (b.kind === 'sheet') { ctx.globalAlpha = Math.min(1, f * 3); ctx.rotate(b.r); ctx.scale(S, S * (0.35 + 0.65 * Math.abs(Math.cos(b.t * 5 + b.r)))); ctx.fillStyle = '#f7f2e4'; ctx.fillRect(-0.11, -0.14, 0.22, 0.28); ctx.lineWidth = 0.02; ctx.strokeStyle = INK; ctx.strokeRect(-0.11, -0.14, 0.22, 0.28); ctx.fillStyle = '#8e889c'; ctx.fillRect(-0.08, -0.11, 0.16, 0.035); ctx.fillRect(-0.08, -0.04, 0.07, 0.13); ctx.fillRect(0.01, -0.04, 0.07, 0.13); }
    else if (b.kind === 'straw') { ctx.globalAlpha = Math.min(1, f * 3); ctx.rotate(b.r); ctx.strokeStyle = b.c || '#f3d67e'; ctx.lineWidth = Math.max(1.5, 0.025 * S); ctx.beginPath(); ctx.moveTo(-0.07 * S, 0); ctx.lineTo(0.07 * S, 0); ctx.stroke(); }
    ctx.restore(); }
}
function say(txt, x, y, o) { words.push({ txt, x, y, t: 0, life: 1.25, size: 0.5, col: '#ffd75e', rot: (Math.random() - 0.5) * 0.2, ...o }); }
function drawWords(camx) {
  const { S, GY, W } = V;
  for (const w of words) {
    const k = w.t < 0.12 ? 0.4 + 0.9 * (w.t / 0.12) : 1.3 - 0.3 * Math.min(1, (w.t - 0.12) / 0.1), f = Math.min(1, (w.life - w.t) * 4); let px = clamp(w.size * S, 24, 92);
    ctx.save(); ctx.font = `700 ${px}px "Grenze Gotisch", serif`; const tw = ctx.measureText(w.txt).width; if (tw > W * 0.52) px *= W * 0.52 / tw;
    ctx.font = `700 ${px}px "Grenze Gotisch", serif`; const half = Math.min(tw, W * 0.52) / 2 * 1.32 + 14;
    ctx.translate(clamp((w.x - camx) * S + W / 2, half, W - half), GY + w.y * S - w.t * 14); ctx.rotate(w.rot); ctx.scale(k, k); ctx.globalAlpha = f; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.lineWidth = px * 0.20; ctx.strokeStyle = INK; ctx.strokeText(w.txt, 0, 0); ctx.fillStyle = w.col; ctx.fillText(w.txt, 0, 0);
    if (w.sub) { const q = Math.max(19, px * 0.42); ctx.font = `italic 700 ${q}px Grenze, serif`; ctx.lineWidth = q * 0.28; ctx.strokeText(w.sub, 0, px * 0.72); ctx.fillStyle = '#f6f0e0'; ctx.fillText(w.sub, 0, px * 0.72); } ctx.restore();
  }
}
// speech bubble at a screen point; tail points down to it
function bubble(txt, o) { bubbles = bubbles.filter((b) => b.who !== o.who); bubbles.push({ txt, t: 0, life: 2.3, ...o }); }
function wrap(txt, max) { const out = []; let l = ''; for (const w of txt.split(' ')) { const q = l ? l + ' ' + w : w; if (ctx.measureText(q).width > max && l) { out.push(l); l = w; } else l = q; } out.push(l); return out; }
function drawBubbles(place) {
  const put = [];
  for (const b of bubbles) {
    const p = b.at ? b.at() : place(b); if (!p) continue;
    ctx.save(); const fs = V.W < 500 ? 17 : 19; ctx.font = `700 ${fs}px Grenze, Georgia, serif`; const ls = wrap(b.txt, Math.min(190, V.W * 0.44)); let w = 0; for (const l of ls) w = Math.max(w, ctx.measureText(l).width); w += 24; const h = ls.length * fs * 1.08 + 16;
    const x = clamp(p.x - w / 2, 8, V.W - w - 8), k = Math.min(1, b.t / 0.1); let y = Math.max(b.top || 74, p.y - h - 14); for (const q of put) if (x < q.x + q.w && x + w > q.x && y < q.y + q.h && y + h > q.y) y = q.y - h - 8; put.push({ x, y, w, h }); ctx.globalAlpha = Math.min(1, (b.life - b.t) * 5);
    ctx.translate(p.x, p.y); ctx.scale(k, k); ctx.translate(-p.x, -p.y);
    const tx = clamp(p.x, x + 16, x + w - 16); ctx.beginPath(); ctx.moveTo(x + 11, y); ctx.arcTo(x + w, y, x + w, y + h, 11); ctx.arcTo(x + w, y + h, x, y + h, 11); ctx.lineTo(tx + 8, y + h); ctx.lineTo(clamp(p.x, tx - 14, tx + 14), Math.max(y + h + 5, Math.min(p.y, y + h + 14))); ctx.lineTo(tx - 8, y + h); ctx.arcTo(x, y + h, x, y, 11); ctx.arcTo(x, y, x + w, y, 11); ctx.closePath();
    ctx.fillStyle = '#fffaf0'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke(); ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ls.forEach((l, i) => ctx.fillText(l, x + w / 2, y + 9 + fs * 1.08 * (i + 0.5))); ctx.restore();
  }
}
// the neighbour nearest the middle of the view, for heckling
function nearestNeighbor(camx) {
  const hs = baked.houses.s; let best = null;
  for (let q = -4; q <= 4; q++) for (const n of NEIGH) { const sx = (n.hx + q * HT - camx) * hs + V.W / 2; if (sx > 30 && sx < V.W - 30) { const d = Math.random() * V.W; if (!best || d < best.d) best = { id: n.id, sx, lx: n.hx + q * HT, d }; } }
  if (!best) return null; return { id: best.id, sx: best.sx, at: () => ({ x: (best.lx - camxNow * 1) * hs + V.W / 2, y: V.GY - 0.42 * V.S - 0.62 * V.S - 1.85 * hs }) };
}
let camxNow = 0; const setCam = (x) => { camxNow = x; };
return { V, D0, TM, layout, dist, sep, world, nearLawn, riderAt, litAt, rag, ragStep, ragPose, puff, stepBits, drawBits, say, drawWords, bubble, drawBubbles, nearestNeighbor, setCam, get ctx() { return ctx; }, baked, clear() { bits.length = 0; words = []; bubbles = []; }, get bits() { return bits; } };
})();

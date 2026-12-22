{
  const $ = id => document.getElementById(id), { R, norm } = WS, TAU = Math.PI * 2, cv = $('c'), c = cv.getContext('2d');
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const store = { best: {}, num: true, line: 'day1', snd: true };
  try { Object.assign(store, JSON.parse(localStorage.getItem('waggle-1') || '{}')); } catch (e) { }
  const save = () => { try { localStorage.setItem('waggle-1', JSON.stringify(store)); } catch (e) { } };
  let W = 0, H = 0, dpr = 1, land = false, mode = 'menu', s = WS.make(1), time = 0, goals = [9, 9, 9], drag = null, tip = '', tipT = 0, learned = 0, pop = [], tapFx = [], shownHoney = 0, started = false, comb = null, meadow = null, last = 0;
  const M = { x: 0, y: 0, r: 100 }, K = { x: 0, y: 0, w: 0, h: 0, cx: 0, cy: 0, sc: 120 }, bar = { y: 0, h: 52 };

  // ---- sound ----
  const snd = (() => {
    let ac, out, bz, bg; const go = () => { if (ac) { if (ac.state !== 'running') ac.resume().catch(() => { }); return; } try { ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createGain(); out.gain.value = store.snd ? 1 : 0; out.connect(ac.destination); bz = ac.createOscillator(); bz.type = 'sawtooth'; bz.frequency.value = 235; const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900; const am = ac.createGain(), lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = 15; lg.gain.value = .5; am.gain.value = .5; lfo.connect(lg); lg.connect(am.gain); bg = ac.createGain(); bg.gain.value = 0; bz.connect(f); f.connect(am); am.connect(bg); bg.connect(out); bz.start(); lfo.start(); } catch (e) { ac = null; } };
    const note = (f, v, d, t = 0, type = 'sine') => { if (!ac) return; const o = ac.createOscillator(), g = ac.createGain(), a = ac.currentTime + t; o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(v, a + .01); g.gain.exponentialRampToValueAtTime(.0001, a + d); o.connect(g); g.connect(out); o.start(a); o.stop(a + d + .05); };
    const S = [523, 587, 659, 784, 880]; let hi = 0;
    return { go, on: v => { if (ac) out.gain.setTargetAtTime(v ? 1 : 0, ac.currentTime, .03); }, buzz: v => { if (ac) bg.gain.setTargetAtTime(v * .16, ac.currentTime, .03); }, honey() { note(S[hi = (hi + 1) % 5] * 2, .035, .25); }, hit() { [523, 659, 784].forEach((f, i) => note(f, .09, .5, i * .09, 'triangle')); }, miss() { note(260, .09, .3, 0, 'triangle'); note(207, .09, .45, .16, 'triangle'); }, scout() { [784, 988, 784, 988].forEach((f, i) => note(f, .06, .2, i * .1, 'triangle')); }, tap: () => note(700, .04, .08), star: i => note([659, 784, 1047][i], .12, .8, 0, 'triangle') };
  })();

  // ---- bees ----
  const sprite = {};
  function bee(g, L, wing, dot) { // facing up, centred
    const l = v => v * L; g.lineCap = g.lineJoin = 'round';
    g.strokeStyle = '#2a1508'; g.lineWidth = l(.022); // legs
    for (const q of [[-.20, .20, -.36, .30, -.42], [-.09, .25, -.08, .33, .05], [.0, .22, .14, .27, .34]]) for (const k of [1, -1]) { g.beginPath(); g.moveTo(k * l(.07), l(q[0] * .55)); g.lineTo(k * l(q[1]), l(q[2])); g.lineTo(k * l(q[3]), l(q[4])); g.stroke(); }
    // abdomen
    g.save(); g.beginPath(); g.moveTo(0, l(-.03)); g.bezierCurveTo(l(.20), l(-.02), l(.185), l(.32), 0, l(.49)); g.bezierCurveTo(l(-.185), l(.32), l(-.20), l(-.02), 0, l(-.03)); g.fillStyle = '#dc8f26'; g.fill(); g.clip();
    for (let i = 0; i < 5; i++) { const y = .07 + i * .088; g.strokeStyle = i > 3 ? '#231005' : '#3a1c08'; g.lineWidth = l(.036 + i * .006); g.beginPath(); g.moveTo(l(-.22), l(y - .015)); g.quadraticCurveTo(0, l(y + .045), l(.22), l(y - .015)); g.stroke(); g.strokeStyle = '#ffd98a90'; g.lineWidth = l(.012); g.beginPath(); g.moveTo(l(-.22), l(y + .012)); g.quadraticCurveTo(0, l(y + .072), l(.22), l(y + .012)); g.stroke(); }
    let gr = g.createLinearGradient(l(-.17), 0, l(.17), 0); gr.addColorStop(0, '#1d0c02b0'); gr.addColorStop(.35, '#fff3c838'); gr.addColorStop(.6, '#0000'); gr.addColorStop(1, '#1d0c02c0'); g.fillStyle = gr; g.fillRect(-L, -L, 2 * L, 2 * L); g.restore();
    // head
    for (const k of [1, -1]) { g.strokeStyle = '#1d0d04'; g.lineWidth = l(.02); g.beginPath(); g.moveTo(k * l(.03), l(-.36)); g.lineTo(k * l(.075), l(-.43)); g.lineTo(k * l(.13), l(-.50)); g.stroke(); }
    g.fillStyle = '#3b210d'; g.beginPath(); g.ellipse(0, l(-.325), l(.098), l(.074), 0, 0, TAU); g.fill(); g.fillStyle = '#120802'; for (const k of [1, -1]) { g.beginPath(); g.ellipse(k * l(.078), l(-.325), l(.03), l(.055), k * .25, 0, TAU); g.fill(); } g.fillStyle = '#ffffff90'; for (const k of [1, -1]) { g.beginPath(); g.arc(k * l(.074), l(-.348), l(.011), 0, TAU); g.fill(); }
    // furry thorax
    const r = WS.rng(5); g.fillStyle = '#7a4a18'; g.beginPath(); g.arc(0, l(-.15), l(.135), 0, TAU); g.fill();
    for (let i = 0; i < 260; i++) { const a = r() * TAU, q = Math.sqrt(r()) * .128, x = l(q * Math.cos(a)), y = l(-.15 + q * Math.sin(a)), e = .035 + r() * .025; g.strokeStyle = ['#c98a35', '#e6b25a', '#a86c24', '#f3cf86'][r() * 4 | 0]; g.lineWidth = l(.009); g.beginPath(); g.moveTo(x, y); g.lineTo(x + l(e * Math.cos(a)), y + l(e * Math.sin(a) + .008)); g.stroke(); }
    if (dot) { g.fillStyle = dot; g.beginPath(); g.arc(0, l(-.15), l(.055), 0, TAU); g.fill(); g.fillStyle = '#ffffffb0'; g.beginPath(); g.arc(l(-.018), l(-.17), l(.015), 0, TAU); g.fill(); }
    // wings
    for (const k of [1, -1]) for (const [a, len, wd] of [[wing + .24, .30, .060], [wing, .43, .078]]) { g.save(); g.translate(k * l(.075), l(-.13)); g.rotate(-k * a); g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(k * l(wd * 2.1), l(len * .25), k * l(wd * 1.9), l(len), 0, l(len)); g.bezierCurveTo(-k * l(wd * .5), l(len * .7), -k * l(wd * .2), l(len * .2), 0, 0); g.fillStyle = '#eef4f28c'; g.fill(); g.strokeStyle = '#5a3a1a90'; g.lineWidth = l(.008); g.stroke(); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(k * l(wd * .9), l(len * .4), k * l(wd * .35), l(len * .92)); g.moveTo(k * l(wd * .55), l(len * .35)); g.lineTo(k * l(wd * 1.25), l(len * .62)); g.stroke(); g.restore(); }
  }
  function mk(name, L, wing, dot) { const p = Math.ceil(L * 1.25 * dpr), k = document.createElement('canvas'); k.width = k.height = p; const g = k.getContext('2d'); g.scale(dpr, dpr); g.translate(L * .625, L * .625); bee(g, L, wing, dot); sprite[name] = { k, s: L * 1.25 }; }
  function put(name, x, y, rot, sc = 1, shadow = 1) {
    const q = sprite[name], z = q.s * sc; if (shadow) { c.save(); c.translate(x + 3 * sc, y + 6 * sc); c.rotate(rot); c.fillStyle = '#1405006a'; c.beginPath(); c.ellipse(0, z * .02, z * .13, z * .36, 0, 0, TAU); c.fill(); c.restore(); }
    c.save(); c.translate(x, y); c.rotate(rot); c.drawImage(q.k, -z / 2, -z / 2, z, z); c.restore();
  }

  // ---- layout and painted layers ----
  function layout() {
    W = innerWidth; H = innerHeight; land = W > H; dpr = Math.min(2, devicePixelRatio || 1); cv.width = W * dpr; cv.height = H * dpr;
    const st = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--st')) || 0;
    if (land) { const mw = W * .5; M.r = Math.max(50, Math.min(mw / 2 - 34, H / 2 - 36)); M.x = mw / 2; M.y = H / 2 + 4; bar.x = mw; bar.y = 0; bar.w = W - mw; bar.h = 54; K.x = mw; K.y = 54; K.w = W - mw; K.h = H - 54; }
    else { M.r = Math.max(50, Math.min(W / 2 - 28, H * .245)); M.x = W / 2; M.y = st + M.r + 40; bar.x = 0; bar.w = W; bar.h = 52; bar.y = M.y + M.r + 30; K.x = 0; K.y = bar.y + bar.h; K.w = W; K.h = H - K.y; }
    if (mode === 'menu') { const hd = $('menu').querySelector('header p').getBoundingClientRect(); if (!land) M.y = Math.max(M.y, hd.bottom + 26 + M.r); else { M.r = Math.max(50, Math.min(M.r, (H - hd.bottom) * .72)); M.y = hd.bottom + 26 + M.r; } }
    if (mode === 'menu' && !land) { K.y = bar.y + 12; K.h = H - K.y; }
    K.sc = Math.min(K.w * .42, K.h * .50, 210); K.cx = K.x + K.w / 2; K.cy = K.y + K.h * .56;
    Object.assign($('coach').style, { left: bar.x + 'px', top: bar.y + 'px', width: bar.w + 'px', height: bar.h + 'px' });
    $('bMenu').style.right = (land ? bar.w + 14 : 14) + 'px';
    Object.assign($('home').style, { left: (land ? 16 : 14) + 'px', top: (M.y + M.r - 28) + 'px' });
    const L = clamp(K.sc * .46, 48, 84); mk('you', L, .22, '#2f7de0'); mk('you2', L, .46, '#2f7de0'); mk('scout', L, .22, '#e2492e'); mk('scout2', L, .46, '#e2492e'); mk('a', L * .84, .2); mk('b', L * .84, .3);
    { const k = document.createElement('canvas'), z = 15; k.width = k.height = z * 1.25 * dpr; const g = k.getContext('2d'); g.scale(dpr, dpr); g.translate(z * .625, z * .625); g.fillStyle = '#fffc'; for (const q of [1, -1]) { g.beginPath(); g.ellipse(q * z * .26, z * .02, z * .25, z * .13, -q * .5, 0, TAU); g.fill(); } g.fillStyle = '#f0a01e'; g.beginPath(); g.ellipse(0, z * .1, z * .15, z * .30, 0, 0, TAU); g.fill(); g.fillStyle = '#2d1505'; g.fillRect(-z * .15, z * .02, z * .3, z * .07); g.fillRect(-z * .14, z * .18, z * .28, z * .07); g.beginPath(); g.arc(0, -z * .2, z * .12, 0, TAU); g.fill(); sprite.tiny = { k, s: z * 1.25 }; }
    paintComb(); paintMeadow(); crowd.length = 0;
  }
  // honeycomb: each cell is a wall, a shadowed hole and maybe honey
  function paintComb() {
    const k = document.createElement('canvas'); k.width = Math.ceil(K.w * dpr); k.height = Math.ceil(K.h * dpr); const g = k.getContext('2d'); g.scale(dpr, dpr); g.fillStyle = '#b8741c'; g.fillRect(0, 0, K.w, K.h);
    const a = clamp(K.w / 23, 14, 23), dx = a * Math.sqrt(3), dy = a * 1.5, cells = [], r = WS.rng(3), fx = K.cx - K.x, fy = K.cy - K.y;
    for (let j = -1; j * dy < K.h + a; j++) for (let i = -1; i * dx < K.w + dx; i++) { const x = i * dx + (j & 1) * dx / 2 + (r() - .5) * 1.1, y = j * dy + (r() - .5) * 1.1; cells.push({ x, y, d: Math.hypot((x - fx) / (K.w * .5), (y - fy) / (K.h * .5)) + r() * .16, t: r(), on: 0 }); }
    comb = { k, g, a, cells, order: [] }; for (const q of cells) hole(q); comb.order = cells.filter(q => q.d > .56 && q.x > -a * .4 && q.x < K.w + a * .4 && q.y > a * 2.4 && q.y < K.h + a * .4).sort((p, q) => q.d - p.d); comb.n = 0; fillTo(mode === 'menu' ? .55 : s.honey / goals[2]);
  }
  const hexp = (g, x, y, r) => { g.beginPath(); for (let i = 0; i < 6; i++) { const t = (i + .5) * Math.PI / 3; g.lineTo(x + r * Math.cos(t), y + r * Math.sin(t)); } g.closePath(); };
  function hole(q) {
    const { g, a } = comb, { x, y } = q; hexp(g, x, y, a * 1.02); g.fillStyle = '#d89a34'; g.fill(); hexp(g, x, y + .8, a * .90); g.fillStyle = '#7b430e'; g.fill(); hexp(g, x, y, a * .87); let d = g.createLinearGradient(x - a * .4, y - a, x + a * .4, y + a); d.addColorStop(0, '#2b1304'); d.addColorStop(.55, '#5a2c0a'); d.addColorStop(1, '#a4631a'); g.fillStyle = d; g.fill();
    if (q.t < .10 && q.d > .35) { hexp(g, x, y + a * .06, a * .72); g.fillStyle = ['#e0872a', '#e9c23c', '#c9572e'][(q.t * 100 | 0) % 3]; g.fill(); g.fillStyle = '#fff3'; g.beginPath(); g.arc(x - a * .2, y - a * .12, a * .24, 0, TAU); g.fill(); }
  }
  function honeyCell(q) {
    const { g, a } = comb, { x, y } = q; q.on = 1; hexp(g, x, y, a * .88); const d = g.createLinearGradient(x, y - a, x, y + a); d.addColorStop(0, '#b8620a'); d.addColorStop(.5, '#f09a14'); d.addColorStop(1, '#ffc845'); g.fillStyle = d; g.fill();
    if (q.t > .45) { hexp(g, x, y, a * .80); const e = g.createRadialGradient(x - a * .2, y - a * .3, a * .1, x, y, a); e.addColorStop(0, '#fbe3ad'); e.addColorStop(1, '#dca54c'); g.fillStyle = e; g.fill(); } else { g.fillStyle = '#fff6d8d0'; g.beginPath(); g.ellipse(x - a * .28, y - a * .34, a * .24, a * .10, -.5, 0, TAU); g.fill(); }
  }
  function fillTo(f) { const n = Math.min(comb.order.length, Math.round(clamp(f, 0, 1) * comb.order.length)); while (comb.n < n) honeyCell(comb.order[comb.n++]); }

  const trees = [];
  function paintMeadow() {
    const z = M.r * 2, k = document.createElement('canvas'); k.width = k.height = Math.ceil(z * dpr); const g = k.getContext('2d'); g.scale(dpr, dpr); g.translate(M.r, M.r); const r = WS.rng(40 + s.n), q = M.r;
    g.beginPath(); g.arc(0, 0, q, 0, TAU); g.clip(); g.fillStyle = '#7fb441'; g.fillRect(-q, -q, z, z);
    const free = (x, y, m) => s.patches.every(p => Math.hypot(p.x - x, p.y - y) > m) && Math.hypot(x, y) > .22;
    for (let i = 0; i < 70; i++) { const x = (r() * 2 - 1) * q, y = (r() * 2 - 1) * q; g.fillStyle = ['#8cc04a40', '#6fa63a55', '#9bcb5840', '#5f973850'][r() * 4 | 0]; g.beginPath(); g.ellipse(x, y, q * (.10 + r() * .22), q * (.05 + r() * .10), r() * 3, 0, TAU); g.fill(); }
    for (let i = 0; i < q * 26; i++) { const x = (r() * 2 - 1) * q, y = (r() * 2 - 1) * q, l = 2 + r() * 4; g.strokeStyle = ['#a6d25f80', '#5c913570', '#c4e07a60', '#4d822f60'][r() * 4 | 0]; g.lineWidth = .8 + r() * .7; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + (r() - .5) * 2, y - l * .6, x + (r() - .3) * 3, y - l); g.stroke(); }
    // a stream and a pond where there are no flowers
    let bx = 0, by = 0, bd = 0; for (let i = 0; i < 90; i++) { const a = r() * TAU, d = .5 + r() * .32, x = d * Math.sin(a), y = -d * Math.cos(a), m = Math.min(...s.patches.map(p => Math.hypot(p.x - x, p.y - y))); if (m > bd) { bd = m; bx = x; by = y; } }
    const oa = Math.atan2(by, bx), sx = bx * q, sy = by * q; g.strokeStyle = '#d9c98a'; g.lineCap = 'round'; for (const [w, col] of [[.052, '#d6cc8e'], [.034, '#5fb4cf'], [.016, '#8bd0e0']]) { g.strokeStyle = col; g.lineWidth = q * w; g.beginPath(); g.moveTo(sx, sy); g.quadraticCurveTo(q * .95 * Math.cos(oa + .28), q * .95 * Math.sin(oa + .28), q * 1.1 * Math.cos(oa + .05), q * 1.1 * Math.sin(oa + .05)); g.stroke(); }
    const pond = (m, col) => { g.fillStyle = col; g.beginPath(); g.ellipse(sx, sy, q * .135 * m, q * .10 * m, oa + 1.2, 0, TAU); g.fill(); }; pond(1.14, '#d6cc8e'); pond(1, '#4fa8c6'); g.save(); g.translate(-q * .015, -q * .015); pond(.78, '#7cc9dd'); g.restore(); g.strokeStyle = '#fff9'; g.lineWidth = 1.3; for (const u of [-.3, .1, .4]) { g.beginPath(); g.moveTo(sx + q * (u * .1 - .03), sy + q * u * .08); g.lineTo(sx + q * (u * .1 + .035), sy + q * u * .08); g.stroke(); }
    // stray flowers
    for (let i = 0; i < 90; i++) { const x = (r() * 2 - 1), y = (r() * 2 - 1); if (!free(x, y, .10) || Math.hypot(x - bx, y - by) < .18) continue; g.fillStyle = ['#fff', '#ffe27a', '#f6b7cf'][r() * 3 | 0]; g.beginPath(); g.arc(x * q, y * q, 1 + r() * .7, 0, TAU); g.fill(); }
    // distance rings
    g.setLineDash([2, 5]); g.lineWidth = 1.2; for (const d of [.25, .5, .75]) { g.strokeStyle = '#ffffff90'; g.beginPath(); g.arc(0, 0, d * q, 0, TAU); g.stroke(); } g.setLineDash([]);
    meadow = k; trees.length = 0; for (let i = 0; i < 260 && trees.length < 17; i++) { const a = r() * TAU, d = i < 170 ? .80 + r() * .16 : .3 + r() * .5, x = d * Math.sin(a), y = -d * Math.cos(a); if (!free(x, y, .19) || Math.hypot(x - bx, y - by) < .24 || trees.some(t => Math.hypot(t.x - x, t.y - y) < .13)) continue; trees.push({ x, y, r: .045 + r() * .03, c: r() * 3 | 0, k: r() }); }
    trees.sort((a, b) => a.y - b.y); for (const p of s.patches) { p.f = []; const f = WS.rng(p.i * 77 + 9); for (let i = 0; i < 30; i++) { const a = f() * TAU, d = Math.sqrt(f()) * .098; p.f.push([d * Math.cos(a), d * Math.sin(a) * .9, .7 + f() * .6, f()]); } p.f.sort((a, b) => a[1] - b[1]); }
  }
  const PAL = { clover: ['#e27aa6', '#f7bcd2'], poppy: ['#e23a22', '#35110a'], daisy: ['#ffffff', '#f4b51c'], lavender: ['#8d6ad6', '#c4aef2'], sunflower: ['#f7b417', '#6b3509'], bluebell: ['#3f6fe0', '#a7c2ff'], primrose: ['#fff08a', '#e88a1a'] };
  const flower = (x, y, r, k, sway) => { const [a, b] = PAL[k]; x += sway; c.fillStyle = a; if (k === 'lavender' || k === 'bluebell') { for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(x + (i % 2 ? .4 : -.4) * r, y - i * r * .75, r * (.72 - i * .10), 0, TAU); c.fill(); } c.fillStyle = b; c.beginPath(); c.arc(x - r * .2, y - r * .8, r * .28, 0, TAU); c.fill(); } else { for (let i = 0; i < 5; i++) { const t = i * TAU / 5 + x; c.beginPath(); c.arc(x + Math.cos(t) * r * .62, y + Math.sin(t) * r * .55, r * .55, 0, TAU); c.fill(); } c.fillStyle = b; c.beginPath(); c.arc(x, y, r * .42, 0, TAU); c.fill(); } };

  // ---- map ----
  const P = (x, y) => [M.x + x * M.r, M.y + y * M.r], hexmix = (a, b, t) => { const f = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), p = f(a), q = f(b); return `rgb(${p.map((v, i) => Math.round(lerp(v, q[i], t))).join()})`; };
  function drawMap() {
    const az = WS.sun(s), low = clamp((Math.abs(az) - 30) / 65, 0, 1), eve = az > 0, r = M.r;
    const top = hexmix('#8fd0ea', eve ? '#f2a377' : '#f9cf9a', low), bot = hexmix('#d4eef4', eve ? '#ffd2a0' : '#ffeccb', low); const sk = c.createLinearGradient(0, 0, 0, land ? H : bar.y); sk.addColorStop(0, top); sk.addColorStop(1, bot); c.fillStyle = sk; c.fillRect(0, 0, land ? bar.x : W, land ? H : bar.y + 2);
    const sd = [Math.sin(az * R), -Math.cos(az * R)], [ux, uy] = [M.x + sd[0] * (r + 11), M.y + sd[1] * (r + 11)];
    // meadow disc with a turf edge
    c.fillStyle = '#5d3b18'; c.beginPath(); c.arc(M.x, M.y + 6, r + 3, 0, TAU); c.fill(); c.fillStyle = '#4f8630'; c.beginPath(); c.arc(M.x, M.y, r + 3, 0, TAU); c.fill(); c.drawImage(meadow, M.x - r, M.y - r, r * 2, r * 2);
    c.save(); c.beginPath(); c.arc(M.x, M.y, r, 0, TAU); c.clip();
    const sh = lerp(.035, .17, Math.pow(low, .7)), shx = -sd[0] * sh * r, shy = -sd[1] * sh * r;
    const cast = (x, y, q) => { c.fillStyle = '#1d3a1a50'; c.beginPath(); const a = Math.atan2(shy, shx), n = q * .82; c.arc(x, y, n, a + Math.PI / 2, a - Math.PI / 2); c.arc(x + shx, y + shy, n * .85, a - Math.PI / 2, a + Math.PI / 2); c.fill(); };
    // patches
    for (const p of s.patches) {
      if (p.bloom < .02) continue; const [x, y] = P(p.x, p.y), f = s.t / s.T, left = p.n / p.n0, soon = p.c < 1 && f > p.c - .10; c.fillStyle = '#3e7a2a55'; c.beginPath(); c.ellipse(x, y, r * .115 * p.bloom, r * .105 * p.bloom, 0, 0, TAU); c.fill();
      const n = Math.ceil(p.f.length * (.35 + .65 * left)); for (let i = 0; i < n; i++) { const q = p.f[i]; flower(x + q[0] * r * p.bloom, y + q[1] * r * p.bloom, r * .021 * q[2] * p.bloom, p.kind, still ? 0 : Math.sin(time * 1.6 + q[3] * 6) * .7); }
      c.lineWidth = 4; c.strokeStyle = '#2a4d1a40'; c.beginPath(); c.arc(x, y, r * .135, 0, TAU); c.stroke(); c.strokeStyle = soon && Math.sin(time * 9) > 0 ? '#e2492e' : '#ffc42e'; c.beginPath(); c.arc(x, y, r * .135 * Math.min(1, p.bloom * 1.05), -Math.PI / 2, -Math.PI / 2 + TAU * left); c.stroke();
    }
    // sun line, straight from hive to sun
    c.setLineDash([7, 7]); c.lineWidth = 3; c.strokeStyle = '#fff6c8d0'; c.beginPath(); c.moveTo(M.x + sd[0] * 24, M.y + sd[1] * 24); c.lineTo(M.x + sd[0] * r, M.y + sd[1] * r); c.stroke(); c.setLineDash([]);
    for (const t of trees) { const [x, y] = P(t.x, t.y); cast(x, y, t.r * r); } cast(M.x, M.y, r * .07);
    for (const t of trees) { const [x, y] = P(t.x, t.y), q = t.r * r, col = [['#3f7d34', '#66a544'], ['#2f6e3d', '#559a4d'], ['#6d8f2b', '#a0bb48']][t.c]; c.fillStyle = col[0]; for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + t.k * 5; c.beginPath(); c.arc(x + Math.cos(a) * q * .5, y + Math.sin(a) * q * .5, q * .62, 0, TAU); c.fill(); } c.fillStyle = col[1]; for (let i = 0; i < 4; i++) { const a = i * 1.7 + t.k * 9; c.beginPath(); c.arc(x + sd[0] * q * .32 + Math.cos(a) * q * .3, y + sd[1] * q * .32 + Math.sin(a) * q * .3, q * .32, 0, TAU); c.fill(); } }
    // lines: the one being drawn (training wheels), missed dances, taps
    const guide = (gx, gy, col, al) => { c.globalAlpha = al; const [x, y] = P(gx, gy); c.lineWidth = 3.5; c.strokeStyle = col; c.setLineDash([3, 6]); c.lineCap = 'round'; c.beginPath(); c.moveTo(M.x, M.y); c.lineTo(x, y); c.stroke(); c.setLineDash([]); c.lineCap = 'butt'; c.beginPath(); c.arc(x, y, r * s.D.find, 0, TAU); c.lineWidth = 2; c.stroke(); c.globalAlpha = 1; };
    if (drag && drag.len > .1 && lineOn()) { const a = (az + drag.ang) * R; guide(drag.len * Math.sin(a), -drag.len * Math.cos(a), '#ffffff', .95); arc(M.x, M.y, r * .20, az, az + drag.ang, '#fff', false); }
    for (const m of s.marks) { const al = clamp((7 - m.t) / 3, 0, 1); guide(m.x, m.y, '#fff', al * .8); const [x, y] = P(m.x, m.y); c.globalAlpha = al; c.strokeStyle = '#e2492e'; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - 6, y - 6); c.lineTo(x + 6, y + 6); c.moveTo(x + 6, y - 6); c.lineTo(x - 6, y + 6); c.stroke(); c.lineCap = 'butt'; c.globalAlpha = 1; }
    for (const m of tapFx) { const [x, y] = P(m.x, m.y); c.globalAlpha = clamp(1 - m.t / 1.4, 0, 1); c.strokeStyle = m.ok ? '#fff' : '#e2492e'; c.lineWidth = 4; c.beginPath(); c.arc(x, y, 8 + m.t * 26, 0, TAU); c.stroke(); c.globalAlpha = 1; }
    // hive: a straw skep
    { const q = r * .085, x = M.x, y = M.y + q * .5; for (let i = 0; i < 6; i++) { const w = q * (1.02 - Math.pow(i / 6, 2.2) * .85), yy = y - i * q * .27; c.fillStyle = '#a8691c'; c.beginPath(); c.ellipse(x, yy + 1.5, w, q * .24, 0, 0, TAU); c.fill(); c.fillStyle = i % 2 ? '#e2aa3f' : '#efbe57'; c.beginPath(); c.ellipse(x, yy, w, q * .20, 0, 0, TAU); c.fill(); } c.fillStyle = '#3a1c06'; c.beginPath(); c.ellipse(x, y - q * .02, q * .26, q * .21, 0, 0, TAU); c.fill(); }
    // foragers
    for (const b of s.bees) { if (b.st === 'home') continue; const [x, y] = P(b.x, b.y), bob = still ? 0 : Math.sin(time * 17 + b.i) * 1.2; c.fillStyle = '#1d3a1a60'; c.beginPath(); c.ellipse(x + shx * .35, y + shy * .35 + 5, 4, 2.6, 0, 0, TAU); c.fill(); c.save(); c.translate(x, y + bob - 3); c.rotate(b.h); const t = sprite.tiny; c.scale(b.st === 'sip' ? .9 : Math.sin(time * 40 + b.i) > 0 ? 1.12 : .9, 1); c.drawImage(t.k, -t.s / 2, -t.s / 2, t.s, t.s); if (b.load) { c.fillStyle = '#ffd23c'; c.beginPath(); c.arc(0, 6, 3.2, 0, TAU); c.fill(); c.strokeStyle = '#a8690c'; c.lineWidth = 1; c.stroke(); } c.restore(); }
    if (s.cloud) { const k = s.cloud, [x, y] = P(k.x, k.y), q = k.r * r; c.fillStyle = '#16301c48'; c.beginPath(); c.ellipse(x + shx * .5, y + q * .25, q * .95, q * .66, 0, 0, TAU); c.fill(); c.strokeStyle = '#dff1ffb0'; c.lineWidth = 1.5; c.beginPath(); for (let i = 0; i < 26; i++) { const a = i * 2.39, d = Math.sqrt((i + .5) / 26) * q * .85, px = x + Math.cos(a) * d, py = y + Math.sin(a) * d * .65 + ((time * 70 + i * 13) % 22) - 6; c.moveTo(px, py); c.lineTo(px - 1.5, py + 7); } c.stroke(); for (const [dx, dy, z] of [[-.55, .02, .42], [.55, .04, .40], [-.2, -.22, .5], [.25, -.18, .46], [0, .10, .5]]) { c.fillStyle = '#8b9db0f0'; c.beginPath(); c.arc(x + dx * q, y + dy * q - q * .18, z * q, 0, TAU); c.fill(); } for (const [dx, dy, z] of [[-.5, -.12, .30], [.45, -.10, .28], [-.18, -.38, .36], [.22, -.32, .32]]) { c.fillStyle = '#c3d0dcf0'; c.beginPath(); c.arc(x + dx * q, y + dy * q - q * .18, z * q, 0, TAU); c.fill(); } }
    c.fillStyle = eve ? `rgba(196,74,40,${low * .20})` : `rgba(255,170,90,${low * .17})`; c.fillRect(M.x - r, M.y - r, r * 2, r * 2); c.restore();
    // ring labels, on the quiet side
    c.font = '800 13px "Nunito Sans",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; for (const d of [.25, .5, .75]) { const [x, y] = P(d * Math.sin(172 * R), -d * Math.cos(172 * R)); c.lineWidth = 3.5; c.strokeStyle = '#3f722ad0'; c.lineJoin = 'round'; c.strokeText(d * 1000 + ' m', x, y); c.fillStyle = '#fff'; c.fillText(d * 1000 + ' m', x, y); }
    // a protractor that turns with the sun: a tick every 30 degrees
    if (mode !== 'menu') for (let i = 1; i < 12; i++) { const a = (az + i * 30) * R, big = i % 3 === 0, sx = Math.sin(a), sy = -Math.cos(a); c.strokeStyle = '#fffffff0'; c.lineWidth = big ? 4 : 2.5; c.beginPath(); c.moveTo(M.x + sx * (r + 2), M.y + sy * (r + 2)); c.lineTo(M.x + sx * (r - (big ? 11 : 7)), M.y + sy * (r - (big ? 11 : 7))); c.stroke(); if (big) { const x = M.x + sx * (r - 25), y = M.y + sy * (r - 21), t = Math.min(i, 12 - i) * 30 + '°'; c.lineWidth = 3.5; c.strokeStyle = '#3f722ad0'; c.strokeText(t, x, y); c.fillStyle = '#fff'; c.fillText(t, x, y); } }
    drawSun(ux, uy, 19, low);
    for (const p of pop) { const k = p.t / 1.1; c.globalAlpha = 1 - k; c.fillStyle = '#8a4b06'; c.font = '800 17px "Nunito Sans",sans-serif'; c.fillText('+1', p.x, p.y - k * 26); c.globalAlpha = 1; }
  }
  function drawSun(x, y, r, low = 0) { c.fillStyle = low > .5 ? '#f98a2b' : '#ffb61e'; c.save(); c.translate(x, y); c.rotate(still ? 0 : time * .15); c.beginPath(); for (let i = 0; i < 24; i++) { const a = i * TAU / 24, q = i % 2 ? r * 1.02 : r * 1.38; c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } c.fill(); c.restore(); c.fillStyle = '#ffe26b'; c.beginPath(); c.arc(x, y, r * .82, 0, TAU); c.fill(); }
  function arc(x, y, r, a0, a1, col, label) { // clockwise degrees from up
    const d = norm(a1 - a0); c.strokeStyle = col; c.lineWidth = 3; c.beginPath(); c.arc(x, y, r, (a0 - 90) * R, (a0 + d - 90) * R, d < 0); c.stroke();
    const e = (a0 + d - 90) * R, k = d < 0 ? -1 : 1, hx = x + Math.cos(e) * r, hy = y + Math.sin(e) * r; if (Math.abs(d) > 9) { c.fillStyle = col; c.save(); c.translate(hx, hy); c.rotate(e + (k > 0 ? Math.PI : 0)); c.beginPath(); c.moveTo(-6, 0 - 2); c.lineTo(6, -2); c.lineTo(0, -11); c.fill(); c.restore(); }
  }
  const lineOn = () => store.line === 'always' || (store.line === 'day1' && s.D.line);

  // ---- comb ----
  const crowd = []; let dancer = { x: 0, y: 0, r: 0 };
  function drawComb(dt) {
    c.save(); c.beginPath(); c.rect(K.x, K.y, K.w, K.h); c.clip(); c.drawImage(comb.k, K.x, K.y, K.w, K.h);
    const g = c.createRadialGradient(K.cx, K.cy, K.sc * .3, K.cx, K.cy, Math.max(K.w, K.h) * .72); g.addColorStop(0, '#ffcf6a26'); g.addColorStop(.5, '#3a180300'); g.addColorStop(1, '#1d0a02b8'); c.fillStyle = g; c.fillRect(K.x, K.y, K.w, K.h);
    const D = s.dance, S = s.scout, sp = S ? s.patches[S.p] : null; let said = null, vec = null, hx = K.cx, hy = K.cy, k = 0, n = 0, per = 1.5, who = 'you';
    if (S) { who = 'scout'; per = 1.0 + .55 * sp.d; k = (S.t / per) % 1; n = Math.floor(S.t / per); vec = { a: norm(sp.a - WS.sun(s)), l: sp.d }; const v = vec.a * R; hx = K.cx - Math.sin(v) * vec.l * K.sc / 2; hy = K.cy + Math.cos(v) * vec.l * K.sc / 2; }
    else if (D && !drag) { k = D.k; n = D.n; per = D.per; vec = { a: D.ang, l: D.len }; hx = D.hx; hy = D.hy; }
    else if (mode === 'menu') { per = 1.35; k = (time / per) % 1; n = Math.floor(time / per); vec = { a: 32, l: .6 }; hx = K.x + K.w * .5 - 20; hy = K.y + Math.min(K.h * .24, 95) + 30; }
    let mv = { x: hx, y: hy, r: 0, w: 0 };
    if (vec) { // figure eight: waggle up the line, loop back, waggle again, loop back the other way
      const L = vec.l * K.sc, run = (.4 + .55 * vec.l) / per, a = vec.a * R, ux = Math.sin(a), uy = -Math.cos(a), side = n % 2 ? -1 : 1; let u, w = 0, rot = a;
      if (k < run) { u = k / run; if (!still) w = Math.sin(time * 82); mv.x = hx + ux * L * u - uy * w * 4; mv.y = hy + uy * L * u + ux * w * 4; rot = a + w * .17; mv.w = 1; } else { const t = (k - run) / (1 - run), th = t * Math.PI, q = Math.max(24, L * .42); u = (1 + Math.cos(th)) / 2; mv.x = hx + ux * L * u + -uy * side * Math.sin(th) * q; mv.y = hy + uy * L * u + ux * side * Math.sin(th) * q; rot = a + side * th * .98 + side * Math.sin(th) * .25; if (t > .97) rot = a; } mv.r = rot;
      c.lineCap = 'round'; c.lineWidth = 9; c.strokeStyle = S ? '#ffb29a48' : '#ffe9a048'; c.beginPath(); c.moveTo(hx, hy); c.lineTo(hx + ux * L, hy + uy * L); c.stroke(); c.lineCap = 'butt';
      if (S && store.num) said = [hx + ux * (L + 46), hy + uy * (L + 40), deg(vec.a), Math.round(vec.l * 20) * 50 + ' m'];
    } else if (drag) { mv = { x: drag.x0, y: drag.y0, r: drag.len > .06 ? drag.ang * R : 0, w: 0 }; }
    const f = Math.min(1, dt * (vec && k > 0 ? 30 : 9)); dancer.x += (mv.x - dancer.x) * f; dancer.y += (mv.y - dancer.y) * f; if (!dancer.x) { dancer.x = mv.x; dancer.y = mv.y; } snd.buzz(mode === 'play' && mv.w ? 1 : 0);
    // bees at home are the bees on the comb
    const idle = mode === 'menu' ? 0 : s.bees.filter(b => b.st === 'home').length; while (crowd.filter(b => !b.out).length < idle) { const a = Math.random() * TAU, e = s.t < .5; crowd.push({ x: e ? K.cx + Math.cos(a) * K.w * .4 : K.x + K.w * (.3 + Math.random() * .4), y: e ? K.cy + Math.sin(a) * K.h * .36 : K.y - 20, r: Math.random() * 6, a, ph: Math.random() * 9 }); }
    let over = crowd.filter(b => !b.out).length - idle; for (const b of crowd) if (over > 0 && !b.out) { b.out = 1; over--; }
    const list = crowd.filter(b => !b.out), watch = vec ? [hx + Math.sin(vec.a * R) * vec.l * K.sc / 2, hy - Math.cos(vec.a * R) * vec.l * K.sc / 2] : null;
    list.forEach((b, i) => { const t = i / Math.max(1, list.length) * TAU + .4, rx = watch ? Math.max(58, vec.l * K.sc * .55 + 34) : K.w * .40, ry = watch ? Math.max(58, vec.l * K.sc * .55 + 34) : K.h * .36, tx = clamp((watch ? watch[0] : K.cx) + Math.cos(t) * rx * (watch ? 1 : .85 + .2 * Math.sin(b.ph)), K.x + 18, K.x + K.w - 18), ty = clamp((watch ? watch[1] : K.cy) + Math.sin(t) * ry, K.y + 24, K.y + K.h - 20); b.tx = tx + Math.sin(time * .5 + b.ph) * 7; b.ty = ty + Math.cos(time * .4 + b.ph) * 7; b.face = watch ? Math.atan2(dancer.x - b.x, -(dancer.y - b.y)) : null; });
    for (let i = crowd.length - 1; i >= 0; i--) { const b = crowd[i]; if (b.out) { b.tx = K.cx + (b.x - K.cx) * .4; b.ty = K.y - 60; b.face = null; if (b.y < K.y - 34) { crowd.splice(i, 1); continue; } } const dx = b.tx - b.x, dy = b.ty - b.y, l = Math.hypot(dx, dy), v = Math.min(l, (b.out ? 190 : 95) * dt); if (l > 1) { b.x += dx / l * v; b.y += dy / l * v; } const want = l > 6 && !(b.face != null && l < 16) ? Math.atan2(dx, -dy) : b.face != null ? b.face : b.r; b.r += Math.atan2(Math.sin(want - b.r), Math.cos(want - b.r)) * Math.min(1, dt * 7); put(l > 6 && Math.sin(time * 16 + b.ph) > 0 ? 'b' : 'a', b.x, b.y, b.r + (l > 6 && !still ? Math.sin(time * 19 + b.ph) * .06 : 0)); }
    // which way is the sun? always straight up
    if (mode === 'play') { const y = K.y + 23; drawSun(K.cx, y, 11); c.strokeStyle = '#ffe26b90'; c.setLineDash([3, 6]); c.lineWidth = 2.5; if (drag || !s.dance) { const fx = drag ? drag.x0 : K.cx, fy = drag ? drag.y0 : K.cy; c.beginPath(); c.moveTo(fx, fy - 30); c.lineTo(fx, drag ? Math.max(K.y + 40, fy - K.sc * 1.05) : y + 20); c.stroke(); } c.setLineDash([]); }
    if (drag && drag.len > .06) {
      const a = drag.ang * R, L = drag.len * K.sc, ux = Math.sin(a), uy = -Math.cos(a), x1 = drag.x0 + ux * L, y1 = drag.y0 + uy * L; c.lineCap = 'round'; c.strokeStyle = '#3a1603a0'; c.lineWidth = 11; c.beginPath(); c.moveTo(drag.x0, drag.y0); c.lineTo(x1, y1); c.stroke(); c.strokeStyle = '#ffd34d'; c.lineWidth = 6; c.stroke();
      c.lineWidth = 4; for (let q = .25; q < drag.len; q += .25) { const px = drag.x0 + ux * q * K.sc, py = drag.y0 + uy * q * K.sc; c.beginPath(); c.moveTo(px - uy * 9, py + ux * 9); c.lineTo(px + uy * 9, py - ux * 9); c.stroke(); } c.lineCap = 'butt'; c.fillStyle = '#ffd34d'; c.save(); c.translate(x1, y1); c.rotate(a); c.beginPath(); c.moveTo(-11, 3); c.lineTo(11, 3); c.lineTo(0, -16); c.fill(); c.restore();
      if (Math.abs(drag.ang) > 5) arc(drag.x0, drag.y0, 40, 0, drag.ang, '#fff', true);
    }
    put(mv.w && Math.sin(time * 90) > 0 ? who + '2' : who, dancer.x, dancer.y, vec ? mv.r : (drag ? mv.r : Math.sin(time * .7) * .12), mode === 'menu' ? 1.25 : 1.08);
    if (said) label(...said);
    if (drag && drag.len > .06 && store.num) { const a = drag.ang * R, L = drag.len * K.sc + 40; label(clamp(drag.x0 + Math.sin(a) * L, K.x + 46, K.x + K.w - 46), clamp(drag.y0 - Math.cos(a) * L - (Math.abs(drag.ang) < 60 ? 6 : 0), K.y + 26, K.y + K.h - 26), deg(drag.ang), Math.round(drag.len * 20) * 50 + ' m'); }
    c.restore();
  }
  const deg = a => { const d = Math.round(Math.abs(a)); return d < 3 ? 'straight up' : d > 177 ? 'straight down' : d + '° ' + (a > 0 ? 'right' : 'left'); };
  function label(x, y, a, b) { c.font = '800 15px "Nunito Sans",sans-serif'; const w = Math.max(c.measureText(a).width, c.measureText(b).width) + 18; x = clamp(x, K.x + w / 2 + 4, K.x + K.w - w / 2 - 4); y = clamp(y, K.y + 24, K.y + K.h - 24); c.fillStyle = '#2b1405e6'; c.beginPath(); c.roundRect(x - w / 2, y - 21, w, 42, 10); c.fill(); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#ffe9b8'; c.fillText(a, x, y - 9); c.fillStyle = '#ffd34d'; c.fillText(b, x, y + 10); }

  // ---- input ----
  const setDrag = (x, y) => { const dx = x - drag.x0, dy = y - drag.y0; drag.len = Math.min(1.05, Math.hypot(dx, dy) / K.sc); drag.ang = drag.len < .03 ? 0 : norm(Math.atan2(dx, -dy) / R); };
  cv.addEventListener('pointerdown', e => {
    snd.go(); if (mode !== 'play' || s.over) return; e.preventDefault(); const x = e.clientX, y = e.clientY, inComb = x >= K.x && y >= K.y;
    if (inComb) { if (s.scout) { say('She’s talking! Tap the meadow where you think she means.', 3); return; } drag = { id: e.pointerId, x0: clamp(x, K.x + 30, K.x + K.w - 30), y0: clamp(y, K.y + 40, K.y + K.h - 24), len: 0, ang: 0 }; dancer.x = drag.x0; dancer.y = drag.y0; try { cv.setPointerCapture(e.pointerId); } catch (_) { } }
    else { const mx = (x - M.x) / M.r, my = (y - M.y) / M.r; if (Math.hypot(mx, my) > 1.04) return; if (s.scout) { const ok = WS.read(s, mx, my); tapFx.push({ x: mx, y: my, t: 0, ok }); } else if (!s.dance) say('Talk to them down here, on the comb.', 2.5); }
  });
  cv.addEventListener('pointermove', e => { if (drag && e.pointerId === drag.id) setDrag(e.clientX, e.clientY); });
  const drop = send => e => { if (!drag || (e.pointerId !== undefined && e.pointerId !== drag.id)) return; const d = drag; drag = null; if (!send) return; setD(d, e); };
  function setD(d, e) { if (d.len < .12) { if (s.dance) { WS.stop(s); say('You stopped. Drag to dance again.', 2); } return; } if (WS.dance(s, d.ang, d.len)) { s.dance.hx = d.x0; s.dance.hy = d.y0; if (!started) started = true; } }
  cv.addEventListener('pointerup', drop(true)); cv.addEventListener('pointercancel', drop(false)); addEventListener('blur', () => { drag = null; }); document.addEventListener('visibilitychange', () => { drag = null; last = 0; snd.buzz(0); });
  document.addEventListener('contextmenu', e => e.preventDefault()); document.addEventListener('gesturestart', e => e.preventDefault());

  // ---- words ----
  const say = (t, d = 3.2) => { tip = t; tipT = time + d; };
  const NAME = { clover: 'clover', poppy: 'poppies', daisy: 'daisies', lavender: 'lavender', sunflower: 'sunflowers', bluebell: 'bluebells', primrose: 'primroses' };
  function coach() {
    const el = $('coach'); let t = ''; el.classList.toggle('scout', !!s.scout && time >= tipT);
    if (time < tipT) t = tip; else if (s.scout) t = 'A scout found something! Read her dance and tap the meadow.';
    else if (s.n === 0 && learned === 0 && !drag && s.bees.some(b => b.st !== 'home')) t = 'Off they go! Watch the meadow.'; else if (s.n === 0 && learned === 0) t = drag && drag.len > .1 ? 'Up means “toward the sun.” Longer means farther.' : 'Drag up on the comb to point your bees at the clover';
    else if (s.n === 1 && !s.sent) t = 'The sun is off to the left now, but up on the comb still means “toward the sun”';
    else if (s.n === 2 && s.t < 6) t = 'Some flowers are out of sight. Watch for scouts.';
    else if (s.n === 3 && s.t < 6) t = 'Flowers open and close all day. A red ring means closing soon.';
    else if (s.n === 4 && s.t < 6) t = 'Wet bees drop what they carry and turn home. Mind the cloud.';
    else if (s.dance) t = 'Dancing. Each loop sends more bees.'; else if (!s.bees.some(b => b.st === 'home')) t = 'Everyone’s out flying'; else t = 'Drag on the comb to dance';
    if (el.textContent !== t) el.textContent = t;
  }
  function missLine(e) {
    if (!e.near) return 'Nothing there. No flowers are open right now.'; const da = norm(e.az - e.near.a), dl = e.len - e.near.d, n = NAME[e.near.kind];
    if (Math.abs(da) > 14) return `Missed the ${n} by ${Math.round(Math.abs(da))}°. Turn the dance ${da > 0 ? '↺' : '↻'}`; return `Right direction for the ${n}, but too ${dl > 0 ? 'long' : 'short'}`;
  }
  function events() {
    for (const e of s.ev) {
      if (e.k === 'honey') { snd.honey(); pop.push({ x: M.x + (Math.random() - .5) * 24, y: M.y - 18, t: 0 }); fillTo(s.honey / goals[2]); }
      else if (e.k === 'hit') { snd.hit(); learned++; say(s.n === 0 && learned === 1 ? 'They found it! Now try the poppies, off to the right.' : `They found the ${NAME[e.p.kind]}!`, s.n === 0 ? 5 : 2.2); }
      else if (e.k === 'miss') { snd.miss(); say(missLine(e), 4.2); } else if (e.k === 'scout') { snd.scout(); drag = null; }
      else if (e.k === 'found') { snd.hit(); say(`You understood her! It’s the ${NAME[e.p.kind]}.`, 3); } else if (e.k === 'notthere') { snd.miss(); say(s.scout && s.scout.tries === 1 ? 'Not there. Start from the sun, then turn as far as she does.' : 'Not there. She’ll show you again.', 3); }
      else if (e.k === 'scoutleft') say('She gave up and flew off.', 2.5); else if (e.k === 'stumble') { snd.hit(); say(`They stumbled on some ${NAME[e.p.kind]}!`, 2.6); } else if (e.k === 'nobees' && s.dance) { WS.stop(s); say('Nobody left at home to watch', 2); }
      else if (e.k === 'dry') say(`No nectar left in the ${NAME[e.p.kind]}`, 2.2); else if (e.k === 'wet' && time > tipT) say('Rain! Some bees turned back.', 2); else if (e.k === 'night') endDay();
    } s.ev.length = 0;
  }

  // ---- screens ----
  const FACT = ['Real scouts do this in the dark. The others follow by touch and by feeling the buzz.', 'As the sun moves, a real scout corrects her angle, even when she can’t see it from inside the hive.', 'Karl von Frisch worked out what the dance means. He shared a Nobel Prize in 1973.', 'For many honeybees, about one second of waggling means about one kilometer.', 'The better the flowers, the longer and livelier a real bee dances.'];
  const hexStar = on => `<svg viewBox="0 0 52 58" aria-hidden="true"><path d="M26 2l23 13.500v27L26 56 3 42.500v-27z" fill="${on ? '#f3a81c' : '#e6cc92'}"/>${on ? '<path d="M14 17l12-7 5 3-14 9z" fill="#fff6d0"/>' : ''}</svg>`.replace(/500/g, '5');
  function menu() {
    mode = 'menu'; drag = null; snd.buzz(0); s = WS.make(1); s.t = 26; for (const p of s.patches) p.bloom = 1; $('menu').hidden = false; $('hud').hidden = $('end').hidden = true; const nx = Math.min(5, [0, 1, 2, 3, 4].findIndex(i => !store.best[i]) < 0 ? 5 : [0, 1, 2, 3, 4].findIndex(i => !store.best[i])); const w = store.wild || 5;
    $('hexes').innerHTML = WS.DAYS.map((d, i) => `<button class="hex ${store.best[i] ? 'won' : i === nx ? 'next' : ''}" data-n="${i}"><b class="big">${i + 1}</b><small>${store.best[i] ? '★'.repeat(store.best[i]) : d.name}</small></button>`).join('') + `<button class="hex ${nx === 5 ? 'next' : ''}" data-n="${w}"><b class="big">∞</b><small>Wild ${w - 4}</small></button>`;
    $('hexes').querySelectorAll('button').forEach(b => b.onclick = () => { snd.go(); snd.tap(); begin(+b.dataset.n); });
    $('oNum').textContent = 'Numbers: ' + (store.num ? 'on' : 'off'); $('oLine').textContent = 'Map line: ' + ({ day1: 'day 1', always: 'on', off: 'off' }[store.line]); $('oSnd').textContent = 'Sound: ' + (store.snd ? 'on' : 'off'); layout();
  }
  function begin(n) { s = WS.make(n); goals = WS.goals(n); mode = 'play'; started = n > 0; learned = 0; tipT = 0; pop.length = tapFx.length = 0; drag = null; dancer.x = 0; $('menu').hidden = $('end').hidden = true; $('hud').hidden = false; shownHoney = -1; layout(); }
  function endDay() {
    mode = 'end'; snd.buzz(0); const st = WS.stars(s), k = s.n; if (k < 5) store.best[k] = Math.max(store.best[k] || 0, st); else if (st) store.wild = Math.max(store.wild || 5, k + 1); save();
    setTimeout(() => { if (mode !== 'end') return; $('hud').hidden = true; $('end').hidden = false; $('eHead').textContent = st ? ['', 'Enough for winter', 'A sweet day', 'The hive is humming'][st] : 'A hungry night'; $('eSay').textContent = `${s.honey} loads home. ` + (st === 3 ? 'That’s every comb full.' : `${goals[st]} would earn ${st ? 'the next' : 'the first'} one.`); $('eStars').innerHTML = [0, 1, 2].map(i => hexStar(i < st)).join(''); for (let i = 0; i < st; i++) setTimeout(() => snd.star(i), 200 + i * 180); $('eFact').textContent = FACT[k % FACT.length]; $('eNext').textContent = st ? (k >= 4 ? 'Wild meadow' : 'Next day') : 'All days'; }, 900);
  }
  $('eAgain').onclick = () => begin(s.n); $('eNext').onclick = () => { if (WS.stars(s)) begin(s.n >= 4 ? (store.wild || 5) : s.n + 1); else menu(); }; $('bMenu').onclick = menu;
  $('oNum').onclick = () => { store.num = !store.num; save(); menu(); }; $('oLine').onclick = () => { store.line = { day1: 'always', always: 'off', off: 'day1' }[store.line]; save(); menu(); }; $('oSnd').onclick = () => { store.snd = !store.snd; snd.go(); snd.on(store.snd); save(); menu(); };

  // ---- loop ----
  function update(dt) {
    time += dt; if (mode === 'play') { if (started && !(s.n === 0 && drag && learned === 0)) WS.step(s, dt); else for (const p of s.patches) p.bloom += ((p.known ? 1 : 0) - p.bloom) * Math.min(1, dt * 3); events(); if (mode === 'play') coach(); }
    for (const l of [pop, tapFx]) { for (const p of l) p.t += dt; while (l.length && l[0].t > (l === pop ? 1.1 : 1.4)) l.shift(); }
    if (shownHoney !== s.honey && mode !== 'menu') { shownHoney = s.honey; $('hNum').textContent = s.honey; const st = WS.stars(s); $('hGoal').textContent = st < 3 ? (st ? '★'.repeat(st) + ' next at ' : 'goal ') + goals[st] : '★★★'; } const n = s.bees.filter(b => b.st === 'home').length; if ($('nHome').textContent !== '' + n) $('nHome').textContent = n;
  }
  function render(dt) { c.setTransform(dpr, 0, 0, dpr, 0, 0); drawMap(); c.fillStyle = '#5b3112'; if (mode !== 'menu' || land) c.fillRect(bar.x, bar.y, bar.w, bar.h); drawComb(dt); if (mode === 'menu' && !land) { c.fillStyle = '#5b3112'; c.fillRect(0, bar.y, W, 12); } if (mode === 'end') { c.fillStyle = '#160a2e55'; c.fillRect(0, 0, W, H); } }
  let auto = true; function frame(t) { if (!auto) return; requestAnimationFrame(frame); const dt = last ? Math.min(.05, (t - last) / 1000) : 1 / 60; last = t; update(dt); render(dt); }
  document.documentElement.style.setProperty('--st', '0'); { const p = document.createElement('div'); p.style.cssText = 'position:fixed;top:0;padding-top:env(safe-area-inset-top)'; document.body.append(p); document.documentElement.style.setProperty('--st', p.offsetHeight + ''); p.remove(); }
  addEventListener('resize', layout); if (document.fonts && document.fonts.ready) document.fonts.ready.then(layout); menu(); requestAnimationFrame(frame);
  window.WG = { get s() { return s; }, get mode() { return mode; }, get drag() { return drag; }, get goals() { return goals; }, M, K, WS, begin, menu, store, manual() { auto = false; }, step(n = 1, dt = 1 / 60) { for (let i = 0; i < n; i++) update(dt); }, render: () => render(1 / 60), run(n) { for (let i = 0; i < n; i++) { update(1 / 60); render(1 / 60); } } };
}

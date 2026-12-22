// ---------------------------------------------------------------------------
// GAME: hands, orders, overlay drawing, sound, screens
// ---------------------------------------------------------------------------
{
  const $ = id => document.getElementById(id), { clamp, lerp, N } = GS, V = GR.V;
  const COLORS = [
    { id: 'cobalt', name: 'Cobalt', css: '#1f49c4', a: [3.4, 2.1, .12] }, { id: 'emerald', name: 'Emerald', css: '#17935a', a: [3.0, .30, 1.6] },
    { id: 'amber', name: 'Amber', css: '#dc8a1c', a: [.15, 1.05, 3.6] }, { id: 'cranberry', name: 'Cranberry', css: '#c42347', a: [.18, 3.2, 1.7] },
    { id: 'violet', name: 'Violet', css: '#7a3fb0', a: [1.35, 2.7, .30] }, { id: 'teal', name: 'Teal', css: '#199aa3', a: [2.8, .42, .40] }];
  const store = { best: {}, shelf: [], learned: false, sound: true, help: false, qual: 'high' };
  try { Object.assign(store, JSON.parse(localStorage.getItem('gaffer-1') || '{}')); } catch (e) { }
  const save = () => { try { localStorage.setItem('gaffer-1', JSON.stringify(store)); } catch (e) { } };

  let mode = 'menu', order = null, s = null, demo = null, time = 0, last = 0, acc = 0, sc = null, lost = '', fallV = 0, coachT = 0, jar = null, dip = 0, lesson = 0, hint = '', hintAt = 0;
  const hold = { heat: false, blow: false, hang: false }, touch = { id: null, tool: '', x: 0 };
  const m = { cx: 1.1, cy: 0, tilt: 0, tx: 0, ty: 0, px: .3, py: 0, phi: 0, scene: 0, furn: .15, glow: .5, time: 0, at: [1, 0], tint: [0, 0, 0], sill: 0, wide: .5, glass: true, pipe: true, cut: null, pan: 0 };
  const gl = $('gl'), ov = $('ov'), c2 = ov.getContext('2d'), bits = [];

  // ---- sound ----
  const snd = (() => {
    let ac = null, out, fur, bre, sq, nb;
    const start = () => {
      if (ac) { if (ac.state !== 'running') ac.resume().catch(() => { }); return; }
      try {
        ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createGain(); out.gain.value = store.sound ? 1 : 0; out.connect(ac.destination);
        nb = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = nb.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { b = b * .96 + (Math.random() * 2 - 1) * .28; d[i] = b; }
        const loop = (type, f, q) => { const n = ac.createBufferSource(); n.buffer = nb; n.loop = true; const fl = ac.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = ac.createGain(); g.gain.value = 0; n.connect(fl); fl.connect(g); g.connect(out); n.start(); return { g: g.gain, f: fl.frequency }; };
        fur = loop('lowpass', 210, .5); bre = loop('bandpass', 900, .8); sq = loop('bandpass', 2600, 7);
      } catch (e) { ac = null; }
    };
    const set = (p, v, t = .08) => { if (ac) p.setTargetAtTime(v, ac.currentTime, t); };
    const ting = (f, v, d, t = 0) => { if (!ac) return; const o = ac.createOscillator(), g = ac.createGain(), a = ac.currentTime + t; o.frequency.value = f; g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(v, a + .003); g.gain.exponentialRampToValueAtTime(.0001, a + d); o.connect(g); g.connect(out); o.start(a); o.stop(a + d + .05); };
    const burst = (f, v, d, t = 0, type = 'highpass') => { if (!ac) return; const n = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain(), a = ac.currentTime + t; n.buffer = nb; fl.type = type; fl.frequency.value = f; g.gain.setValueAtTime(v, a); g.gain.exponentialRampToValueAtTime(.0001, a + d); n.connect(fl); fl.connect(g); g.connect(out); n.start(a, Math.random()); n.stop(a + d + .05); };
    return {
      start, on: v => { if (ac) set(out.gain, v ? 1 : 0, .03); },
      tick(k) { if (!ac) return; set(fur.g, k.play ? .16 + k.heat * .55 : .07); set(fur.f, 210 + k.heat * 380, .2); set(bre.g, k.blow * .42); set(bre.f, 620 + k.blow * 500); set(sq.g, k.tool * .16); },
      roll: v => burst(1500, .03 * v, .04, 0, 'bandpass'), clink() { ting(2350, .10, 1.1); ting(3920, .05, .8); ting(6100, .03, .5); burst(3000, .12, .05); },
      smash(n) { burst(1800, .8, .35); for (let i = 0; i < n; i++) ting(1700 + Math.random() * 5200, .05, .2 + Math.random() * .7, Math.random() * .45); }, plop() { burst(180, 1.1, .22, 0, 'lowpass'); burst(2500, .25, .5, .05); },
      star: i => ting([1047, 1319, 1568][i], .11, .9), pick: () => ting(1400, .04, .12)
    };
  })();

  // ---- hands ----
  const holder = (id, k) => {
    const b = $(id), off = () => { hold[k] = false; b.classList.remove('on'); };
    b.addEventListener('pointerdown', e => { e.preventDefault(); snd.start(); for (const q in hold) hold[q] = false; document.querySelectorAll('.act.on').forEach(x => x.classList.remove('on')); hold[k] = true; b.classList.add('on'); closeJars(); try { b.setPointerCapture(e.pointerId); } catch (_) { } });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, off);
    b.addEventListener('contextmenu', e => e.preventDefault());
  };
  holder('bHeat', 'heat'); holder('bBlow', 'blow'); holder('bHang', 'hang');
  const letGo = () => { for (const k in hold) hold[k] = false; touch.id = null; roll.id = null; dropJar(); document.querySelectorAll('.act.on').forEach(x => x.classList.remove('on')); };
  const roll = { id: null, y: 0, t: 0, v: 0, moved: 0 }, rc = $('roll');
  rc.addEventListener('pointerdown', e => { e.preventDefault(); snd.start(); roll.id = e.pointerId; roll.y = e.clientY; roll.t = e.timeStamp; roll.v = 0; roll.moved = performance.now(); try { rc.setPointerCapture(e.pointerId); } catch (_) { } });
  rc.addEventListener('pointermove', e => {
    if (e.pointerId !== roll.id) return; const dt = Math.max(4, e.timeStamp - roll.t) / 1000, v = (e.clientY - roll.y) / dt / 52; roll.y = e.clientY; roll.t = e.timeStamp; roll.v = lerp(roll.v, clamp(v, -17, 17), .55); roll.moved = performance.now(); if (s) s.w = roll.v;
  });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) rc.addEventListener(ev, e => { if (e.pointerId === roll.id) { roll.id = null; } });
  const flick = d => { if (s) s.w = clamp(s.w + d * 5.2, -14, 14); };
  addEventListener('wheel', e => { if (mode === 'play' && s) { s.w = clamp(s.w + e.deltaY * .018, -14, 14); } }, { passive: true });

  const local = e => { const X = (e.clientX - V.ox) / V.s - m.tx - m.px, Y = (V.oy - e.clientY) / V.s - m.ty - m.py, c = Math.cos(m.tilt), n = Math.sin(m.tilt); return [c * X - n * Y + m.px, n * X + c * Y + m.py]; };
  gl.addEventListener('pointerdown', e => { snd.start(); closeJars(); if (mode !== 'play' || lost) return; e.preventDefault(); const [x] = local(e), L = s.x[N - 1]; touch.id = e.pointerId; touch.tool = x > L - .10 ? 'paddle' : 'jack'; touch.x = x; try { gl.setPointerCapture(e.pointerId); } catch (_) { } });
  gl.addEventListener('pointermove', e => { if (e.pointerId === touch.id) touch.x = local(e)[0]; });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) gl.addEventListener(ev, e => { if (e.pointerId === touch.id) touch.id = null; });
  addEventListener('blur', letGo); document.addEventListener('visibilitychange', () => { if (document.hidden) letGo(); last = 0; });
  document.addEventListener('contextmenu', e => e.preventDefault()); document.addEventListener('gesturestart', e => e.preventDefault());

  const KEY = { h: 'heat', b: 'blow', ' ': 'blow', j: 'hang' };
  addEventListener('keydown', e => {
    if (mode !== 'play') return; const k = e.key.toLowerCase();
    if (k === 'arrowdown' || k === 's') { if (!e.repeat) flick(1); e.preventDefault(); } else if (k === 'arrowup' || k === 'w') { if (!e.repeat) flick(-1); e.preventDefault(); }
    else if (KEY[k]) { hold[KEY[k]] = true; e.preventDefault(); snd.start(); }
  });
  addEventListener('keyup', e => { const k = KEY[e.key.toLowerCase()]; if (k) hold[k] = false; });

  // ---- colour jars ----
  $('jars').innerHTML = COLORS.map(c => `<button data-c="${c.id}" aria-label="${c.name}: hold to dip" style="background:${c.css}"></button>`).join('');
  const closeJars = () => { if (!jar) $('jars').hidden = true; }, dropJar = () => { jar = null; document.querySelectorAll('#jars .on').forEach(x => x.classList.remove('on')); };
  $('jars').querySelectorAll('button').forEach(b => {
    b.addEventListener('pointerdown', e => { e.preventDefault(); snd.start(); jar = COLORS.find(c => c.id === b.dataset.c); dip = 0; b.classList.add('on'); try { b.setPointerCapture(e.pointerId); } catch (_) { } });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, dropJar);
  });
  $('bColor').onclick = () => { const j = $('jars'); j.hidden = !j.hidden; if (!j.hidden) say(s && GS.meanT(s) < .5 ? 'Color only sticks to hot glass. Heat it first.' : 'Hold a jar. Color creeps up from the tip, so a short hold only dips the end.', 4); };

  // ---- screens ----
  const outlineIcon = o => { const k = 46 / Math.max(2.25, o.len), p = o.line, y0 = (52 - o.len * k) / 2; const a = p.map(q => `${(18 + q[1] * k).toFixed(1)},${(y0 + q[0] * k).toFixed(1)}`), b = p.map(q => `${(18 - q[1] * k).toFixed(1)},${(y0 + q[0] * k).toFixed(1)}`).reverse(); const c = COLORS.find(c => c.id === o.color).css; return `<svg viewBox="0 0 36 52" aria-hidden="true"><polygon points="${a.concat(b).join(' ')}" fill="${c}"/></svg>`; };
  const star = on => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.800l3.100 6.600 7.200.9-5.300 5 1.400 7.100L12 17.900l-6.400 3.500L7 14.300l-5.300-5 7.200-.9z" fill="${on ? '#d8942a' : 'none'}" stroke="${on ? '#d8942a' : '#1c171255'}" stroke-width="1.600"/></svg>`.replace(/(\.\d)00/g, '$1');
  function menu() {
    mode = 'menu'; lost = ''; order = null; m.pm = null; $('menu').hidden = false; $('play').hidden = $('done').hidden = $('shelf').hidden = true; m.scene = 0; bits.length = 0;
    $('list').innerHTML = GS.ORDERS.map(o => `<button class="ord" data-o="${o.id}">${outlineIcon(o)}<span><b>${o.name}</b><small>${store.best[o.id] ? '★'.repeat(store.best[o.id]) + '☆'.repeat(3 - store.best[o.id]) : o.who}</small></span></button>`).join('');
    $('list').querySelectorAll('button').forEach(b => b.onclick = () => { snd.start(); begin(GS.ORDERS.find(o => o.id === b.dataset.o)); });
    $('bHelp').textContent = 'Apprentice: ' + (store.help ? 'on' : 'off'); $('bSound').textContent = 'Sound: ' + (store.sound ? 'on' : 'off'); $('bQual').textContent = 'Quality: ' + store.qual;
    layout();
  }
  function begin(o) {
    order = o; s = GS.make(); s.w = 5; mode = 'play'; lost = ''; fallV = 0; sc = null; hint = ''; coachT = 0; lesson = 0; bits.length = 0; letGo();
    Object.assign(m, { tilt: 0, tx: 0, ty: 0, px: .3, py: 0, pan: 0, scene: 0, cut: null, pipe: true, glass: true, pm: null, cx: 1.1, cy: 0 });
    $('menu').hidden = $('done').hidden = $('shelf').hidden = true; $('play').hidden = false; $('deck').hidden = false; $('jars').hidden = true;
    $('ticket').hidden = $('match').hidden = !o; if (o) { $('tName').textContent = o.name; $('tNote').innerHTML = ''; $('tNote').textContent = `${o.who}: “${o.note}”`; }
    layout();
  }
  function finish() {
    if (mode !== 'play' || lost) return; letGo(); sc = GS.score(s, order); snd.clink(); $('flash').style.opacity = 1; const at = GS;
    mode = 'wait';
    setTimeout(() => {
      mode = 'done'; $('flash').style.opacity = 0; for (let i = 0; i < N; i++) s.T[i] = 0; const L = s.x[N - 1]; m.cut = .15;
      Object.assign(m, { scene: 1, tilt: Math.PI / 2, px: 0, py: 0, tx: 0, ty: L, cx: 0, cy: L / 2, pipe: false, furn: 0, glow: 0, pan: 0 });
      let t = [0, 0, 0], w = 0, R = 0; for (let i = 0; i < N; i++) { for (let c = 0; c < 3; c++) t[c] += s.col[i * 3 + c] * s.g[i]; w += s.g[i]; R = Math.max(R, s.r[i]); } m.tint = t.map(v => v / w * .75); m.wide = R; m.at = [0, 0];
      const hang = order && order.id === 'bauble'; m.sill = hang ? -.62 : -.03; if (hang) m.cut = .10;
      const key = order ? order.id : null; if (key) { store.best[key] = Math.max(store.best[key] || 0, sc.stars); store.learned = true; }
      $('play').hidden = true; $('done').hidden = false; $('dBars').hidden = false; $('stars').hidden = false;
      $('dHead').textContent = order ? order.name : 'One of a kind';
      const worst = [['shape', sc.shape], ['centre', sc.centre], ['wall', sc.wall]].sort((a, b) => a[1] - b[1])[0][0];
      $('dSay').textContent = sc.stars === 3 ? (order ? `${order.who.split(',')[0]} cried a little. In a good way.` : 'That one stays with you.') : sc.color < .15 && sc.shape > .7 ? 'Lovely lines. A dip in the color jar would finish it.' : { shape: order ? 'It has character. It was supposed to have the outline.' : 'A bit lumpy. Lumpy is a style.', centre: 'It leans. Keep the pipe moving while it’s soft.', wall: 'One side of it is tissue paper. Heat it through before you blow.' }[worst];
      $('stars').innerHTML = [0, 1, 2].map(i => star(i < sc.stars)).join(''); for (let i = 0; i < sc.stars; i++) setTimeout(() => snd.star(i), 250 + i * 190);
      $('dBars').innerHTML = [[order ? 'Outline' : 'Smooth', sc.shape], ['Straight', sc.centre], ['Even walls', sc.wall], ['Color', sc.color]].map(([a, v]) => `<div class="bar"><span>${a}</span><i><b style="width:${Math.round(v * 100)}%"></b></i></div>`).join('');
      $('dMenu').textContent = 'Next order'; layout(); snapAt = time + .12;
    }, 300);
  }
  let snapAt = 0;
  function snap() { // a small picture for the shelf, taken right after a frame is drawn
    const L = s.x[N - 1], h = (L + .55) * V.s, w = h * .72, k = document.createElement('canvas'); k.width = 150; k.height = 208; const d = V.dpr;
    k.getContext('2d').drawImage(gl, (V.ox - w / 2) * d, (V.oy - (L + .35) * V.s) * d, w * d, h * d, 0, 0, 150, 208);
    try { store.shelf.unshift({ n: order ? order.name : 'Free blow', s: sc.stars, i: k.toDataURL('image/jpeg', .82) }); store.shelf.length = Math.min(store.shelf.length, 18); save(); } catch (e) { }
  }
  function lose(why) {
    lost = why; letGo(); const L = s.x[N - 1];
    if (why === 'drop') { snd.plop(); fallV = .2; m.pm = { ...m }; } else { snd.smash(why === 'pop' ? 16 : 8); shatter(); m.glass = false; }
    setTimeout(() => {
      if (mode !== 'play') return; mode = 'lost'; $('play').hidden = true; $('done').hidden = false; $('dBars').hidden = $('stars').hidden = true;
      $('dHead').textContent = { pop: 'Pop.', drop: 'It’s on the floor.', crack: 'Crack.' }[why];
      $('dSay').textContent = { pop: 'The walls got too thin. Thick, hot glass takes a breath better than thin glass.', drop: 'It sagged off the pipe. Keep it turning, most of all when it glows yellow.', crack: 'Cold glass won’t bend, it breaks. Heat it before you squeeze.' }[why];
      $('dMenu').textContent = 'Orders'; layout();
    }, 1150);
  }
  $('bDone').onclick = finish; $('bMenu').onclick = () => { letGo(); menu(); }; $('dAgain').onclick = () => begin(order); $('dMenu').onclick = () => menu(); $('bFree').onclick = () => { snd.start(); begin(null); };
  $('bHelp').onclick = () => { store.help = !store.help; save(); menu(); }; $('bSound').onclick = () => { store.sound = !store.sound; snd.start(); snd.on(store.sound); save(); menu(); }; $('bQual').onclick = () => { store.qual = { low: 'high', high: 'max', max: 'low' }[store.qual] || 'high'; store.picked = true; save(); menu(); };
  $('bShelf').onclick = () => { $('shelf').hidden = false; $('sEmpty').hidden = store.shelf.length > 0; const p = $('pieces'); p.textContent = ''; for (const q of store.shelf) { const f = document.createElement('figure'), i = new Image(), c = document.createElement('figcaption'); i.src = q.i; i.alt = q.n; c.textContent = q.n + ' ' + '★'.repeat(q.s); f.append(i, c); p.append(f); } }; $('sClose').onclick = () => { $('shelf').hidden = true; };
  const say = (t, d = 2.5) => { hint = t; hintAt = time + d; };

  // ---- layout ----
  let safeT = 0;
  function layout() {
    const w = innerWidth, h = innerHeight, land = w > h, q = store.qual, dpr = Math.min(devicePixelRatio || 1, q === 'low' ? 1 : q === 'max' ? 3 : 2); let s0, ox, oy;
    ov.width = w * dpr; ov.height = h * dpr;
    if (mode === 'done') {
      const card = $('done').getBoundingClientRect(), L = s.x[N - 1], room = land ? h : card.top, top = 24, hang = m.sill < -.3; s0 = Math.min((land ? card.left : w) / 2.3, (room - top) / (L + (hang ? 1.35 : .95))); ox = land ? card.left / 2 : w / 2; oy = room - (hang ? .95 : .5) * s0;
    } else if (mode === 'menu') { const o = $('orders').getBoundingClientRect(), hd = $('menu').querySelector('header p').getBoundingClientRect(); if (land) { s0 = Math.min(o.left / 3.1, h / 3.4); ox = o.left * .24; oy = h * .60; } else { s0 = Math.min(w / 3.1, (o.top - hd.bottom) / 1.9); ox = w * .5 - .80 * s0; oy = (hd.bottom + o.top) / 2; } }
    else {
      const d = $('play').hidden ? { top: h * .66 } : $('pads').getBoundingClientRect(), t = $('ticket').hidden ? 60 : $('ticket').getBoundingClientRect().bottom;
      if (land) { s0 = Math.min(w / 5.2, h / 2.9); ox = w * .5 - 1.05 * s0; oy = h * .52; } else { const c = d.top - 34; s0 = Math.min(w / 3.25, (c - t) / 2.05); ox = w * .5 - 1.13 * s0; oy = (t + c) / 2; }
    }
    base.s = s0; base.ox = ox; base.oy = oy; V.s = s0; V.ox = ox; V.oy = oy; GR.size(w, h, dpr, q === 'low' ? 1 : 4);
    const r = rc.getBoundingClientRect(); rc.width = Math.max(2, r.width * dpr); rc.height = Math.max(2, r.height * dpr);
  }
  const base = { s: 100, ox: 0, oy: 0 };
  addEventListener('resize', layout); if (document.fonts && document.fonts.ready) document.fonts.ready.then(layout);

  // ---- overlay ----
  const scr = (X, Y) => { const c = Math.cos(m.tilt), n = Math.sin(m.tilt), x = X - m.px, y = Y - m.py; return [V.ox + (c * x + n * y + m.px + m.tx) * V.s, V.oy - (-n * x + c * y + m.py + m.ty) * V.s]; };
  function shatter() {
    for (let k = 0; k < 90; k++) { const i = 4 + Math.floor(Math.random() * (N - 6)), a = Math.random() * 6.283, y = s.r[i] * Math.cos(a), p = scr(s.x[i], y), v = 90 + Math.random() * 330, d = Math.atan2(-(y), s.x[i] - s.x[N - 1] / 2) + (Math.random() - .5); bits.push({ k: 'shard', x: p[0], y: p[1], vx: Math.cos(d) * v, vy: Math.sin(d) * v - 90, r: 4 + Math.random() * 13, a: Math.random() * 6, va: (Math.random() - .5) * 14, t: 0, life: 1.3 + Math.random() * .7, hot: s.T[i], c: Math.random() }); }
  }
  function puff(x, y, k, css) { bits.push({ k, x, y, vx: (Math.random() - .5) * 26, vy: k === 'dust' ? -10 - Math.random() * 60 : -26 - Math.random() * 30, r: k === 'dust' ? 1 + Math.random() * 2.2 : 7 + Math.random() * 9, t: 0, life: k === 'dust' ? .8 : 1.2, css }); }
  function overlay(dt) {
    const d = V.dpr, c = c2; c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, V.w, V.h);
    if (mode === 'done' && m.sill < -.3) { // the bauble hangs from a ribbon
      const [x, y] = scr(m.cut, 0), q = V.s; c.strokeStyle = '#b3242f'; c.lineWidth = q * .035; c.beginPath(); c.moveTo(x, y - q * .16); c.quadraticCurveTo(x - 4, y * .5, x + 2, -10); c.stroke();
      const g = c.createLinearGradient(x - q * .2, 0, x + q * .2, 0); g.addColorStop(0, '#8a6320'); g.addColorStop(.3, '#f6dc93'); g.addColorStop(.55, '#c89636'); g.addColorStop(1, '#6d4a14'); c.fillStyle = g; c.beginPath(); c.roundRect(x - q * .19, y - q * .10, q * .38, q * .17, q * .03); c.fill(); c.lineWidth = q * .022; c.strokeStyle = '#d2a548'; c.beginPath(); c.arc(x, y - q * .145, q * .055, 0, 7); c.stroke();
    }
    if (mode === 'play' && s && !lost) {
      if (order) { // dotted outline; dots turn gold where the glass fits
        let acc2 = 0; const L = s.x[N - 1]; for (let i = 1; i < order.line.length; i++) {
          const a = order.line[i - 1], b = order.line[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); acc2 += l; if (acc2 < .072 || b[0] < .05) continue; acc2 = 0;
          let near = 9; for (let j = 0; j < N; j++) { const e = (s.x[j] - b[0]) ** 2 + (s.r[j] - b[1]) ** 2; if (e < near) near = e; } const fit = near < .0036 && Math.abs(L - order.len) < .8;
          for (const sg of [1, -1]) { const p = scr(b[0], b[1] * sg); c.beginPath(); c.arc(p[0], p[1], fit ? 3.4 : 2.5, 0, 7); c.fillStyle = fit ? '#ffd54a' : '#fff4dcd0'; c.shadowColor = '#000b'; c.shadowBlur = 3; c.fill(); if (b[1] === 0) break; }
        } c.shadowBlur = 0;
      }
      if (jar) { // a heap of ground glass
        const L = s.x[N - 1], front = L - (L - .05) * clamp(dip, 0, 1), a = scr(front - .1, -s.r[N >> 1] * .55), b = scr(L + .12, -.3); c.fillStyle = jar.css; c.beginPath(); c.moveTo(a[0], a[1] + 40); for (let i = 0; i <= 14; i++) { const u = i / 14; c.lineTo(lerp(a[0], b[0], u), lerp(a[1], b[1], u) + 26 - 20 * Math.sin(u * Math.PI) + 3 * Math.sin(i * 9.1)); } c.lineTo(b[0], b[1] + 40); c.quadraticCurveTo((a[0] + b[0]) / 2, a[1] + 74, a[0], a[1] + 40); c.fill(); if (Math.random() < .8) puff(lerp(a[0], b[0], Math.random()), a[1] + 14, 'dust', jar.css);
      }
      const T = GS.meanT(s);
      if (s.jack) { const y = Math.max(GS.radOf(s, s.jack.x), s.jack.r); for (const g of [1, -1]) blade(s.jack.x, y * g, g, T); if (s.jack.bite && Math.random() < .10) { const p = scr(s.jack.x, y); puff(p[0], p[1], 'smoke'); } }
      if (s.paddle) { const p = scr(s.paddle.x, 0), q = V.s; c.save(); c.translate(p[0], p[1]); c.rotate(m.tilt); const g = c.createLinearGradient(0, 0, q * .2, 0); g.addColorStop(0, '#2a1409'); g.addColorStop(.35, '#8a4f28'); g.addColorStop(1, '#5a2f15'); c.fillStyle = g; c.beginPath(); c.roundRect(1, -q * .92, q * .17, q * 1.84, 5); c.fill(); c.fillStyle = '#6d3c1c'; c.beginPath(); c.roundRect(q * .15, -q * .12, q * 1.6, q * .24, 8); c.fill(); c.restore(); if (s.paddle.bite && Math.random() < .3) puff(p[0] + 6, p[1] - q * .3 + Math.random() * q * .6, 'smoke'); }
    }
    for (let i = bits.length - 1; i >= 0; i--) {
      const b = bits[i]; b.t += dt; if (b.t > b.life) { bits.splice(i, 1); continue; } b.x += b.vx * dt; b.y += b.vy * dt; const f = 1 - b.t / b.life;
      if (b.k === 'shard') { b.vy += 760 * dt; b.a += b.va * dt; c.save(); c.translate(b.x, b.y); c.rotate(b.a); c.globalAlpha = Math.min(1, f * 2); c.fillStyle = b.hot > .45 ? `rgb(255,${110 + b.c * 110 | 0},${40 + b.c * 60 | 0})` : `rgba(${200 + b.c * 55 | 0},245,238,.75)`; c.beginPath(); c.moveTo(-b.r, b.r * .3); c.lineTo(b.r * .4, -b.r * .6); c.lineTo(b.r, b.r * .5); c.fill(); c.restore(); }
      else if (b.k === 'dust') { c.globalAlpha = f; c.fillStyle = b.css; c.beginPath(); c.arc(b.x, b.y, b.r, 0, 7); c.fill(); }
      else { c.globalAlpha = f * .16; c.fillStyle = '#e9e4da'; c.beginPath(); c.arc(b.x, b.y, b.r * (1.8 - f), 0, 7); c.fill(); } c.globalAlpha = 1;
    }
  }
  function blade(X, Y, g, T) {
    const c = c2, q = V.s, p = scr(X, Y); c.save(); c.translate(p[0], p[1]); c.rotate(m.tilt); c.scale(1, -g); // tip at the origin, handle away from the glass
    const w = q * .075, l = q * 1.05, gr = c.createLinearGradient(-w, 0, w, 0); gr.addColorStop(0, '#3a3e40'); gr.addColorStop(.35, '#d9dcd8'); gr.addColorStop(.6, '#8b9192'); gr.addColorStop(1, '#2c2f31');
    c.fillStyle = gr; c.beginPath(); c.moveTo(-w * .55, 3); c.quadraticCurveTo(0, -2, w * .55, 3); c.lineTo(w, l); c.lineTo(-w, l); c.fill();
    const h = c.createLinearGradient(0, 0, 0, q * .34); h.addColorStop(0, `rgba(255,110,30,${.85 * clamp(T * 1.3, 0, 1)})`); h.addColorStop(1, 'rgba(255,90,20,0)'); c.fillStyle = h; c.fillRect(-w, 0, w * 2, q * .34);
    c.fillStyle = '#5a2f15'; c.beginPath(); c.roundRect(-w * 1.5, l, w * 3, q * .9, 6); c.fill(); c.restore();
  }
  function drawRoll() { // the pipe under your thumb
    const c = rc.getContext('2d'), w = rc.width, h = rc.height, d = V.dpr, ph = s ? s.phi : 0; const g = c.createLinearGradient(0, 0, 0, h);
    for (const [a, b] of [[0, '#15191a'], [.10, '#5c6263'], [.27, '#eef0ea'], [.38, '#a9afad'], [.68, '#565c5d'], [.92, '#23282a'], [1, '#101415']]) g.addColorStop(a, b); c.fillStyle = g; c.fillRect(0, 0, w, h);
    const R = h / 2; for (let k = 0; k < 14; k++) { const a = ph + k * Math.PI / 7, z = Math.sin(a), y = Math.cos(a); if (z < .04) continue; const yy = R - R * y * .985; // same sense as the glass
      c.globalAlpha = Math.min(1, z * 1.4); if (k % 7 === 0) { c.fillStyle = '#7e2417'; const t = R * .30 * z; c.fillRect(0, yy - t / 2, w, t); c.fillStyle = '#e9a13a'; c.fillRect(0, yy - t * .06, w, Math.max(1, t * .12)); } else { c.fillStyle = '#0d1112a0'; c.fillRect(w * .06, yy - 1.4 * d * z, w * .88, 2.8 * d * z); c.fillStyle = '#ffffff50'; c.fillRect(w * .06, yy + 1.4 * d * z, w * .88, 1 * d); } } c.globalAlpha = 1;
    $('gNeedle').style.left = clamp(Math.abs(s ? s.w : 0) / 12, 0, .985) * 100 + '%';
  }

  // ---- the coach ----
  const TIP = { vase: 'Stretch it long first, then blow the hot end.', onion: 'Blow it wide, then push the end flat with the paddle.', gourd: 'Stretch, blow, then squeeze a waist in the middle.' };
  function coach(T) {
    const el = $('coach'); let t = '';
    if (lost) t = ''; else if (time < hintAt) t = hint;
    else if (s.tipOff > .30 && T > .4) t = 'It’s sagging! Turn the sag to the top and let it fall back.';
    else if (s.minH < .019 && hold.blow) t = 'Walls are thin. Easy!';
    else if (Math.abs(s.w) > 9.5) t = 'Too fast, it’ll fling itself crooked.';
    else if ((hold.blow || hold.hang) && T < .47) t = 'Too stiff. Hold Heat first.';
    else if ((s.jack && !s.jack.bite) || (s.paddle && !s.paddle.bite)) t = 'That’s cold glass. It’ll crack!';
    else if (T < .48) t = 'It’s going stiff. Hold Heat.';
    else if (order && !store.learned && order.id === 'bauble') {
      const V0 = GS.volume(s); if (lesson === 0 && s.turned > 14) lesson = 1; if (lesson === 1 && T > .80) lesson = 2; if (lesson === 2 && V0 > .95) lesson = 3; if (lesson === 3 && GS.radOf(s, .22) < .27) lesson = 4;
      t = ['Flick the pipe up or down so the glass never stops turning', 'Hold Heat until it glows yellow', 'Hold Blow to fill the outline', 'Touch the glass near the pipe to squeeze a neck', 'Heat, blow, squeeze. Dots turn gold where it fits.'][lesson];
    } else if (order && s.t < 9 && TIP[order.id]) t = TIP[order.id];
    else if (!order && s.t < 8) t = 'No order, no outline. Touch the glass to squeeze it, or push the end in.';
    if (!t && sc && sc.shape > .86) t = 'That’s the shape. Knock it off the pipe!';
    if (el.textContent !== t) el.textContent = t;
  }

  // ---- loop ----
  const inp = { heat: 0, blow: 0, hang: 0, jackX: null, paddleX: null, dipRGB: null, dip: 0 }; let tickA = 0, scoreT = 0;
  const ease = (k, v, r, dt) => { m[k] += (v - m[k]) * (1 - Math.exp(-r * dt)); };
  function update(dt) {
    time += dt; m.time = time;
    if (mode === 'menu' || !s) { demo.phi += dt * 2.1; m.phi = demo.phi; m.glow = .75; m.furn = .15; m.at = [.9, 0]; return; }
    if (mode === 'done') { s.phi += dt * .5; m.phi = s.phi; return; }
    if (mode === 'play' && !lost) {
      if (store.help) s.w += (5 - s.w) * Math.min(1, dt * 5); else if (roll.id != null && performance.now() - roll.moved > 70) s.w *= Math.exp(-dt * 16);
      const tool = touch.id != null && !hold.heat && !hold.blow && !hold.hang;
      ease('tx', hold.heat ? 2.3 : hold.hang ? .72 : 0, 5.5, dt); ease('pan', hold.heat ? 1.95 : 0, 5.5, dt); ease('tilt', hold.hang ? 1.36 : 0, 6, dt); ease('ty', hold.hang ? .66 : jar ? .28 : 0, 6, dt); ease('furn', hold.heat ? 1 : .15, 4, dt);
      inp.heat = clamp((m.tx - 1.2) / .9, 0, 1); inp.blow += ((hold.blow ? 1 : 0) - inp.blow) * Math.min(1, dt * 9); if (!hold.blow && inp.blow < .02) inp.blow = 0; inp.hang = clamp((m.tilt - .3) / .9, 0, 1);
      inp.jackX = tool && touch.tool === 'jack' ? touch.x : null; inp.paddleX = tool && touch.tool === 'paddle' ? touch.x - .06 : null;
      if (jar) { dip += dt * .62; inp.dipRGB = jar.a; inp.dip = clamp(dip, 0, 1); } else inp.dipRGB = null;
      GS.step(s, inp, dt); m.phi = s.phi; if (s.dead) lose(s.dead);
      const a = Math.floor(s.phi / .9); if (a !== tickA) { tickA = a; snd.roll(clamp(Math.abs(s.w) / 6, .2, 1)); }
      if (time > scoreT) { scoreT = time + .15; sc = GS.score(s, order); $('mPct').textContent = Math.round(sc.shape * 100) + '%'; }
    } else if (lost === 'drop') { fallV += dt * 9; m.ty -= fallV * dt; m.tx += dt * .3; m.tilt += dt * 1.2; if (m.ty < -6) m.glass = false; }
    V.ox = base.ox - m.pan * base.s; const L = s.x[N - 1], T = GS.meanT(s); m.glow = m.glass ? clamp((T - .3) / .6, 0, 1.1) ** 1.6 : 0; const c = scr(L * .55, 0); m.at = [(c[0] - V.ox) / V.s, (V.oy - c[1]) / V.s];
    if (mode === 'play') coach(T);
    snd.tick({ play: true, heat: hold.heat ? 1 : 0, blow: hold.blow && s.flow > 0 ? inp.blow : 0, tool: (s.jack && s.jack.bite) || (s.paddle && s.paddle.bite) ? clamp(Math.abs(s.w) / 5, 0, 1) : 0 });
  }
  function render(dt) {
    if (!$('shelf').hidden) return; const p = mode === 'menu' ? demo : s;
    if (mode === 'menu') Object.assign(m, { tilt: 0, tx: 0, ty: 0, pan: 0, cut: null, glass: true, pipe: true, cx: 1, cy: 0, px: .3, py: 0 }); else if (mode !== 'done') { m.cx = 1.1 + m.pan; m.cy = 0; }
    GR.draw(p, m); overlay(dt); if (mode === 'play') drawRoll(); if (snapAt && time > snapAt && mode === 'done') { snapAt = 0; snap(); }
  }
  // if nobody has picked a quality and the device can't keep up, drop to LOW once and say so
  let slow = 0, seen = 0;
  function pace(ms) { if (store.picked || store.qual === 'low' || ms > 400) return; seen++; if (seen > 20 && ms > 45) slow++; if (seen > 110) { if (slow > 55) { store.qual = 'low'; layout(); say('Quality set to low so this runs smoothly. You can change it on the first screen.', 4); $('bQual').textContent = 'Quality: low'; } seen = slow = 0; } }
  function frame(t) { if (!auto) return; requestAnimationFrame(frame); const dt = last ? Math.min(.05, (t - last) / 1000) : 1 / 60; if (last) pace(t - last); last = t; update(dt); render(dt); }
  let auto = true;
  // the glass on the title screen: a real piece, blown at load
  function makeDemo() {
    const q = GS.make(), I = { heat: 0, blow: 0, hang: 0, jackX: null, paddleX: null, dipRGB: null, dip: 0 }, go = (sec, o) => { for (let i = 0; i < sec * 60; i++) { q.w = 5; GS.step(q, { ...I, ...o }, 1 / 60); } };
    go(.5, { hang: 1 }); go(1.2, { blow: 1 }); go(1.2, { jackX: .3 }); go(.5, { heat: 1 }); go(1.1, { blow: 1 }); go(.7, { jackX: .32 }); for (let i = 0; i < N; i++) { q.T[i] = .46 + .40 * GS.clamp(q.x[i] / 1.2, 0, 1) ** 1.3; q.ku[i] = q.kv[i] = q.du[i] = q.dv[i] = 0; } return q;
  }
  if (!GR.init(gl)) { $('nogl').hidden = false; $('menu').hidden = true; }
  else { demo = makeDemo(); menu(); requestAnimationFrame(frame); }
  window.GF = { get s() { return s; }, get mode() { return mode; }, get lost() { return lost; }, get sc() { return sc; }, get inp() { return inp; }, m, V, hold, touch, store, begin, finish, menu, flick, scr, GS, manual() { auto = false; }, step(n = 1, dt = 1 / 60) { for (let i = 0; i < n; i++) update(dt); }, render: () => render(1 / 60), order: id => begin(GS.ORDERS.find(o => o.id === id) || null) };
}

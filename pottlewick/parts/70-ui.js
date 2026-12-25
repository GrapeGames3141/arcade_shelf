// Screens, touch, and the loop that ties rules, pictures and sound together.
const Game = (() => {
  'use strict';
  const C = PWCore, $ = id => document.getElementById(id);
  let g = null, mode = 'load', level = 'easy', last = 0, seed = 1, endT = 0, usedRiddles = [];
  const pics = {};
  const save = { best: {}, muted: false };
  try { const s = JSON.parse(localStorage.getItem('pottlewick') || '{}'); if (s && s.best) Object.assign(save, s); } catch (e) { /* private window: play on without saving */ }
  const store = () => { try { localStorage.setItem('pottlewick', JSON.stringify(save)); } catch (e) { /* same */ } };

  // ---------- small pictures for the page ----------
  function makePics() {
    const A = Art, p = (n, fn, w, h, ax, ay, k) => { pics[n] = A.pic(fn, w, h, ax, ay, k); };
    for (const n in A.PIC) p(n, A.PIC[n], 76, 82, 38, 74, 2);
    p('heart', A.heart, 46, 46, 23, 43, 2); for (const [n, f] of [['star1', 1], ['star5', 0.5], ['star0', 0]]) p(n, c => A.starShape(c, f), 60, 60, 30, 56, 3);
    p('key', A.key, 72, 56, 38, 42, 2); p('scarf', c => { c.translate(0, 34); A.scarfIcon(c); }, 60, 48, 30, 22, 2);
    for (const k of ['easy', 'medium', 'hard']) p('bun-' + k, c => A.rabbit(c, k, 'd', 0, true), 104, 128, 52, 122, 1.6);
    p('man', c => A.gardener(c, 'd', 0, false), 130, 180, 62, 172, 1); p('cat', c => A.cat(c, 'sleep'), 100, 66, 50, 56, 1.5); p('can', A.wateringCan, 124, 84, 66, 78, 1.2); p('hide', A.cabbages, 110, 80, 55, 68, 1.2); p('pots', A.pots, 110, 70, 55, 62, 1.2);
    p('gate', c => A.gate(c, false, true), 116, 94, 58, 86, 1.2); p('snowman', c => A.snowman(c, true), 128, 148, 64, 138, 1); p('robin', c => A.robinBird(c, 1.5), 104, 74, 52, 66, 2);
    p('tap', c => { c.strokeStyle = '#c2363a'; c.lineWidth = 4; c.beginPath(); c.ellipse(0, -14, 27, 14, 0, 0, 7); c.stroke(); c.save(); c.translate(-2, -16); c.scale(0.44, 0.44); A.rabbit(c, 'easy', 's', 1, true); c.restore(); }, 72, 74, 36, 66, 2);
    p('gravel', c => { Paint.seed(3); Paint.wash(c, Paint.el(0, -20, 34, 18), '#a9a3ae', {}); Paint.dabs(c, Paint.el(0, -20, 34, 18), 50, [-34, -38, 68, 36], ['#8b8594', '#c9c3cc', '#746c7d', '#b79f90'], [4, 7], { asp: 0.7, a0: 0.8, a1: 1 }); }, 76, 50, 38, 45, 2);
    p('light', c => { Art.lantern(c, 0, -26, 1.5); }, 76, 80, 38, 58, 2);
    const t = Paint.canvas(256, 256); Paint.finish(t, { over: true, grain: 0.16, bloom: 0.14 }); document.documentElement.style.setProperty('--tex', 'url(' + t.toDataURL() + ')');
  }

  // ---------- layout ----------
  function resize() {
    const w = innerWidth, h = innerHeight, side = w > h && h < 520, big = !side && w >= 640;
    document.body.classList.toggle('side', side); document.body.classList.toggle('big', big);
    Scene.size();
    if (mode === 'load') return;
    if (g) place(); else titleLayout();
  }
  // Messages sit on the garden wall, where they cover nothing that matters.
  function place() { const q = Scene.layout(g, area()), e = $('toast'); e.style.left = q.x + 'px'; e.style.top = q.y + 'px'; e.style.maxWidth = Math.max(180, q.w) + 'px'; }
  function area() {
    const cs = getComputedStyle($('hearts')), px = v => parseFloat(v) || 0, st = px(cs.top) - 8, w = innerWidth, h = innerHeight, side = document.body.classList.contains('side'), tr = getComputedStyle($('tools')), sr = px(tr.right) - 10, sl = px(cs.left) - 12;
    if (side) return { x: 92 + sl, y: 4, w: w - 92 - 66 - sl - sr, h: h - 8 };
    const top = (document.body.classList.contains('big') ? 60 : 100) + Math.max(0, st); return { x: 3, y: top, w: w - 6, h: h - top - 6 };
  }
  function titleLayout() {
    const p = $('pick').getBoundingClientRect(), h1 = document.querySelector('#menu h1').getBoundingClientRect(), row = getComputedStyle($('menu')).flexDirection === 'row';
    Scene.layoutTitle(row ? { x: 0, y: 0, w: p.left, h: innerHeight - Math.max(6, innerHeight * 0.05) } : { x: 0, y: h1.bottom - 40, w: innerWidth, h: Math.max(96, p.top - h1.bottom + 44) });
  }

  // ---------- pages ----------
  function page(html, wire) { const v = $('veil'); v.innerHTML = '<section class="page" role="dialog" aria-modal="true">' + html + '</section>'; v.hidden = false; v.scrollTop = 0; for (const b of v.querySelectorAll('[data-do]')) b.addEventListener('click', () => { Sound.start(); Sound.play('tap'); wire[b.dataset.do](b); }); const f = v.querySelector('.go'); if (f) f.focus({ preventScroll: true }); }
  const shut = () => { $('veil').hidden = true; $('veil').innerHTML = ''; };
  const li = (p, t) => '<li><img src="' + pics[p] + '" alt=""><span>' + t + '</span></li>';

  function menu() {
    mode = 'menu'; g = null; shut(); $('hud').hidden = true; $('menu').hidden = false; Scene.reset();
    for (const b of document.querySelectorAll('.lv')) { const k = b.dataset.lv, t = save.best[k]; b.querySelector('.por').src = pics['bun-' + k]; b.querySelector('.got').innerHTML = t ? t.s.map(v => '<img alt="" src="' + pics[v >= 1 ? 'star1' : v > 0 ? 'star5' : 'star0'] + '">').join('') : ''; b.setAttribute('aria-label', C.LEVELS[k].name + ', ' + C.LEVELS[k].label + (t ? ', best ' + t.s.reduce((a, c) => a + c, 0) + ' of 3 stars' : '')); }
    sync(); titleLayout(); Sound.music(true, false);
  }
  function howTo(back) {
    page('<h2>How to play</h2><ul>' + li('tap', 'Tap a square to hop there. Or swipe!') + li('apple', 'Get all the apples.') + li('light', 'Keep out of his lantern light.') + li('hide', 'Hide in the watering can, pots or cabbages.') + li('robin', 'Find Holly the robin. Her riddle wins a heart.') + li('gate', 'Hop home under the gate.').replace(pics.gate, pics['bun-easy']) + '</ul><div class="btns"><button class="go" data-do="ok">Got it!</button></div>', { ok: back });
  }
  const TIPS = {
    easy: () => li('apple', 'Get 3 apples.') + li('light', 'Stay out of the yellow light.') + li('hide', 'Hide if he comes near.') + li('tap', 'Then hop back to the gate.'),
    medium: () => li('apple', 'Get 5 apples.') + li('key', 'Find the key. It opens the gates.') + li('cat', 'Shh! Do not wake Figgy the cat.') + li('man', 'Watch which way he looks.'),
    hard: () => li('apple', 'Get 7 apples in 90 seconds.') + li('snowman', 'Take your scarf back from the snowman.') + li('gravel', 'Gravel goes crunch! He will hear.') + li('cat', 'Shh! Figgy is asleep.')
  };
  function begin(k) {
    level = k; $('menu').hidden = true; fresh(); mode = 'intro';
    page('<h2>' + C.LEVELS[k].garden + '</h2><ul>' + TIPS[k]() + '</ul><div class="btns"><button class="go" data-do="go">Hop in!</button><button class="go alt" data-do="back">Back</button></div>', { go: () => { shut(); mode = 'play'; Sound.restart(); toast('Tap a square, or swipe!', 2.6); }, back: menu });
  }
  function fresh() {
    seed = (Date.now() & 0xffffff) || 1; g = C.newGame(level, seed); g.robin.fly = 0; endT = 0; Scene.reset(); $('hud').hidden = false; hudKey = ''; toastT = 0; $('toast').classList.remove('on'); hud(true); place(); Sound.music(true, false);
  }
  function restart() { shut(); fresh(); mode = 'play'; Sound.restart(); toast('Off you hop!', 1.6); }
  function pause() {
    if (mode !== 'play') return; mode = 'paused'; toastT = 0.01; $('toast').classList.remove('on'); Scene.setRing(null); C.release(g); Sound.music(false);
    page('<h2>Paused</h2><p>Mr. Pottlewick is having some tea.</p><button class="go" data-do="go">Keep playing</button><button class="go alt" data-do="again">Start again</button><button class="go alt" data-do="how">How to play</button><button class="go alt" data-do="home">Choose a rabbit</button>', { go: resume, again: restart, how: () => howTo(() => { mode = 'play'; pause(); }), home: menu });
  }
  function resume() { shut(); mode = 'play'; Sound.music(true, g.man.mode === 'chase'); }
  function askRestart() {
    if (mode !== 'play') return; mode = 'paused'; toastT = 0.01; $('toast').classList.remove('on'); Scene.setRing(null); C.release(g);
    page('<h2>Start again?</h2><p>The apples will roll back.</p><div class="two"><button class="go" data-do="yes">Yes</button><button class="go alt" data-do="no">No</button></div>', { yes: restart, no: resume });
  }
  function riddle() {
    mode = 'riddle'; Scene.setRing(null); Sound.play('chirp');
    if (usedRiddles.length >= C.RIDDLES.length) usedRiddles = [];
    let n; do n = Math.floor(Math.random() * C.RIDDLES.length); while (usedRiddles.includes(n)); usedRiddles.push(n);
    const r = C.RIDDLES[n], opts = [r.a].concat(r.no).sort(() => Math.random() - 0.5); let tries = 0, done = false;
    const finish = ok => { shut(); mode = 'play'; C.answerRiddle(g, ok); g.robin.fly = 0; if (!ok) toast('Bye, Holly! Next time!', 2.4); };
    page('<img class="friend" src="' + pics.robin + '" alt="Holly the robin"><h2>Holly’s riddle</h2><div id="q"></div><div class="ans">' + opts.map(o => '<button data-do="pick" data-o="' + o + '"><img alt="" src="' + pics[o] + '">' + ({ tree: 'fir tree' }[o] || (o === 'mitten' ? 'mittens' : o)) + '</button>').join('') + '</div><p id="hint" aria-live="polite" style="margin:12px 0 0;min-height:26px">Guess right to win a heart!</p>', {
      pick: b => {
        if (done || b.classList.contains('no')) return;
        if (b.dataset.o === r.a) { done = true; b.classList.add('yes'); $('hint').textContent = 'Yes! You win a heart!'; Sound.play('bonus'); setTimeout(() => finish(true), 1100); }
        else { b.classList.add('no'); Sound.play('wrong'); if (++tries >= 2) { done = true; $('hint').textContent = 'It was the ' + ({ tree: 'fir tree', mitten: 'mittens' }[r.a] || r.a) + '!'; setTimeout(() => finish(false), 1500); } else $('hint').textContent = 'Try once more. ' + r.hint; }
      }
    });
    $('q').textContent = r.q;
  }
  const mmss = t => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
  function end() {
    const won = g.phase === 'win', s = C.stars(g), arr = [s.apples, s.lives, s.time]; mode = 'end'; Sound.music(false); let isBest = false;
    if (won) { const old = save.best[level]; if (!old || s.total > old.s.reduce((a, b) => a + b, 0) || (s.total === old.s.reduce((a, b) => a + b, 0) && g.time < old.t)) { isBest = !!old; save.best[level] = { s: arr, t: +g.time.toFixed(1) }; store(); } }
    const next = { easy: 'medium', medium: 'hard' }[level], title = won ? (s.total === 3 ? 'A perfect Christmas Eve!' : 'Home for Christmas!') : g.why === 'time' ? 'Time is up!' : 'Oh, crumbs!';
    const line = won ? 'The stocking is full again.' + (isBest ? ' Your best yet!' : '') : g.why === 'time' ? 'The gate is shut for the night.' : 'Mr. Pottlewick sent you home.';
    const used = g.L.limit && won ? mmss(g.L.limit - g.time) + ' left' : mmss(g.time);
    page('<h2>' + title + '</h2><div class="stars" role="img" aria-label="' + s.total + ' of 3 stars">' + arr.map(v => '<img alt="" src="' + pics[v >= 1 ? 'star1' : v > 0 ? 'star5' : 'star0'] + '">').join('') + '</div><div class="score"><span><b>' + g.apples + ' of ' + g.applesNeeded + '</b>apples</span><span><b>' + g.lives + '</b>' + (g.lives === 1 ? 'heart left' : 'hearts left') + '</span><span><b>' + used + '</b>time</span></div><p>' + line + '</p><div class="btns">' + (won && next ? '<button class="go" data-do="next">Play as ' + C.LEVELS[next].name + '</button><button class="go alt" data-do="again">Play again</button>' : '<button class="go" data-do="again">' + (won ? 'Play again' : 'Try again') + '</button>') + '<button class="go alt" data-do="home">Choose a rabbit</button></div>', { next: () => begin(next), again: restart, home: menu });
    if (won) arr.forEach((v, i) => { if (v) setTimeout(() => Sound.play('star'), 200 + i * 260); });
  }

  // ---------- strip of hearts and tags ----------
  let hudKey = '', toastT = 0;
  const pop = e => { e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); };
  function hud(first) {
    const left = g.L.limit ? Math.max(0, Math.ceil(g.L.limit - g.time)) : Math.floor(g.time), k = [g.lives, g.apples, g.hasKey, g.scarf, left].join();
    if (k === hudKey) return; hudKey = k;
    const n = Math.max(3, g.lives); $('hearts').innerHTML = Array.from({ length: n }, (_, i) => '<img alt="" src="' + pics.heart + '"' + (i >= g.lives ? ' class="gone"' : '') + '>').join(''); $('hearts').setAttribute('aria-label', g.lives + ' lives');
    $('tApple').querySelector('b').textContent = g.apples + '/' + g.applesNeeded; $('tApple').classList.toggle('done', g.apples >= g.applesNeeded);
    $('tKey').hidden = !g.items.some(i => i.type === 'key'); $('tKey').classList.toggle('want', !g.hasKey); $('tKey').classList.toggle('done', g.hasKey);
    $('tScarf').hidden = !g.L.scarf; $('tScarf').classList.toggle('want', !g.scarf); $('tScarf').classList.toggle('done', g.scarf);
    $('tClock').hidden = !g.L.limit; $('tClock').querySelector('b').textContent = mmss(left); $('tClock').classList.toggle('late', !!g.L.limit && left <= 15);
    if (first) { $('tApple').querySelector('img').src = pics.apple; $('tKey').querySelector('img').src = pics.key; $('tScarf').querySelector('img').src = pics.scarf; }
  }
  function toast(t, s) { const e = $('toast'); e.textContent = t; e.classList.add('on'); toastT = s || 2; }
  const SPK = (d, x) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.300" stroke-linecap="round" stroke-linejoin="round"><path fill="currentColor" d="M3.500 9.500h3.700L12 5.200v13.600L7.200 14.500H3.500z"/>' + (x ? '<path d="M16 9.500l5 5M21 9.500l-5 5"/>' : '<path d="M15.500 9.200q2 2.800 0 5.600M18.300 6.700q4 5.300 0 10.600"/>') + '</svg>';
  function sync() { $('bMute').innerHTML = SPK(0, save.muted); $('bMute').setAttribute('aria-label', save.muted ? 'Turn sound on' : 'Turn sound off'); $('bMute').setAttribute('aria-pressed', save.muted); $('bSound').textContent = save.muted ? 'Sound is off' : 'Sound is on'; Sound.mute(save.muted); }
  function toggleMute() { save.muted = !save.muted; store(); Sound.start(); sync(); }

  // ---------- what just happened ----------
  function events() {
    const E = g.events; if (!E.length) return; g.events = [];
    for (const e of E) switch (e.type) {
      case 'hop': Sound.play('hop'); break;
      case 'thud': Sound.play('thud'); Scene.puff(e.x, e.y, 3); break;
      case 'apple': Sound.play('apple', e.n); Scene.sparkle(e.x, e.y, 12); Scene.say(e.x, e.y, e.n + '!', '#ffe08a'); hud(); pop($('tApple')); break;
      case 'key': Sound.play('key'); Scene.sparkle(e.x, e.y, 14); hud(); pop($('tKey')); toast('You have the key!'); break;
      case 'unlock': Sound.play('unlock'); Scene.sparkle(e.x, e.y, 10); Scene.say(e.x, e.y, 'Click!'); break;
      case 'locked': Sound.play('locked'); toast('Locked! Find the key.'); break;
      case 'scarf': Sound.play('bonus'); Scene.sparkle(e.x, e.y, 16); hud(); pop($('tScarf')); toast('Your warm scarf is back!'); break;
      case 'riddle': riddle(); break;
      case 'bonus': Scene.say(g.hero.x, g.hero.y, '+1 heart!', '#ffc2b8', 150); hud(); { const h = $('hearts').lastElementChild; if (h) h.classList.add('pop'); } break;
      case 'hide': Sound.play('hide'); Scene.puff(e.x, e.y, 5); if (!save.hid) { save.hid = 1; toast('Safe! He cannot see you here.', 2.6); } break;
      case 'crunch': Sound.play('crunch'); Scene.wave(e.x, e.y); Scene.say(e.x, e.y, 'crunch', '#f3e3d0', 104); break;
      case 'hm': Sound.play('hm'); break;
      case 'heard': Sound.play('heard'); break;
      case 'spotted': Sound.play('spotted'); Sound.music(true, true); toast('He sees you! Hop and hide!', 1.8); break;
      case 'lost': Sound.play('lost'); Sound.music(true, false); break;
      case 'giveup': Sound.music(true, false); break;
      case 'stir': Sound.play('stir'); break;
      case 'meow': Sound.play('meow'); Scene.say(e.x, e.y, 'Meow!', '#ffd7a8', 110); break;
      case 'caught': Sound.play('caught'); Sound.music(true, false); Scene.puff(g.hero.x, g.hero.y, 9); toast(e.by === 'cat' ? 'Figgy got you!' : 'Got you!', 1.6); hud(); break;
      case 'respawn': if (g.lives > 0) toast(g.lives === 1 ? 'Last heart. Take care!' : 'You kept your apples!', 2.4); break;
      case 'ready': toast('Back to the gate!', 3); Sound.play('bonus'); break;
      case 'notyet': toast(e.left ? e.left + (e.left === 1 ? ' more apple!' : ' more apples!') : 'Get your scarf first!'); break;
      case 'tick': Sound.play('tick'); if (e.left === 15) toast('15 seconds! Hurry!'); break;
      case 'win': Sound.play('win'); Sound.music(true, false); Scene.sparkle(0, 0, 20); toast('Hooray!', 1.4); break;
      case 'over': Sound.play('over'); break;
    }
  }

  // ---------- loop ----------
  let lh = -1, lm = -1;
  function frame(now) {
    requestAnimationFrame(frame); const dt = Math.max(0, Math.min(0.05, (now - last) / 1000 || 0)); last = now; run(dt);
  }
  function run(dt) {
    if (mode === 'load') return;
    Scene.tick(dt);
    if (!g) { if (Scene.hasTitle) Scene.drawTitle(dt); return; }
    if (mode === 'play') {
      for (let t = dt; t > 1e-4; t -= 1 / 60) { C.update(g, Math.min(t, 1 / 60)); trail(); if (g.phase !== 'play') continue; }
      events(); hud();
      if (g.phase === 'win' && g.phaseT > 1.9) end();
      if (g.phase === 'over') { endT += dt; if (endT > 0.35) end(); }
    }
    if (toastT > 0 && (toastT -= dt) <= 0) $('toast').classList.remove('on');
    Scene.drawGame(dt, mode === 'play');
  }
  function trail() {
    const h = g.hero, m = g.man; if (h.hops !== lh) { if (lh >= 0 && h.hops > lh && g.phase === 'play' && !C.isHide(g, h.x, h.y)) { Scene.step(h.x, h.y, h.dir, false, 0); Scene.puff(h.x, h.y, 2); } lh = h.hops; }
    if (m.steps !== lm) { if (lm >= 0 && m.steps > lm) Scene.step(m.x, m.y, m.dir, true, m.steps); lm = m.steps; }
  }

  // ---------- touch, mouse, keys ----------
  const SW = 20;
  let pt = null;
  function drop() { if (pt) { pt = null; if (g) C.release(g); Scene.setRing(null); } }
  function bind() {
    const st = $('stage');
    st.addEventListener('pointerdown', e => { Sound.start(); if (mode !== 'play' || !g) return; e.preventDefault(); if (pt) drop(); pt = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now(), sw: false }; try { st.setPointerCapture(e.pointerId); } catch (x) { /* old browser */ } });
    st.addEventListener('pointermove', e => {
      if (!pt || e.pointerId !== pt.id || mode !== 'play') return; const dx = e.clientX - pt.x, dy = e.clientY - pt.y, ax = Math.abs(dx), ay = Math.abs(dy);
      if (Math.max(ax, ay) < SW) return;
      const d = ax > ay ? [Math.sign(dx), 0] : [0, Math.sign(dy)], key = d.join();
      if (key !== pt.key) { if (pt.key && Math.max(ax, ay) < Math.min(ax, ay) * 1.25) return; pt.key = key; pt.sw = true; C.swipe(g, Scene.dirView(d), true); }
      // the ring follows the thumb, so a new direction is always one short push away
      const L = Math.hypot(dx, dy); if (L > 26) { pt.x += dx * (1 - 26 / L); pt.y += dy * (1 - 26 / L); }
      Scene.setRing({ x: pt.x, y: pt.y, dx: d[0], dy: d[1] });
    });
    const up = e => {
      if (!pt || e.pointerId !== pt.id) return; const p = pt; drop(); Sound.start();
      if (e.type === 'pointerup' && !p.sw && mode === 'play') { const q = Scene.cellAt(e.clientX, e.clientY); if (q) { const r = C.tapTo(g, q[0], q[1]); if (r) Scene.setMark({ x: r.x, y: r.y, t: 0 }); } }
    };
    st.addEventListener('pointerup', up); st.addEventListener('pointercancel', up); st.addEventListener('lostpointercapture', e => { if (pt && e.pointerId === pt.id) drop(); });
    for (const n of ['touchstart', 'touchmove']) st.addEventListener(n, e => e.preventDefault(), { passive: false });
    addEventListener('contextmenu', e => e.preventDefault()); addEventListener('dblclick', e => e.preventDefault()); addEventListener('gesturestart', e => e.preventDefault());
    addEventListener('blur', drop); addEventListener('pagehide', drop);
    document.addEventListener('visibilitychange', () => { if (document.hidden) { drop(); pause(); Sound.sleep(true); } else { Sound.sleep(false); last = performance.now(); } });
    const K = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0] }; let held = '';
    addEventListener('keydown', e => {
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key; if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (K[k] && mode === 'play') { e.preventDefault(); if (!e.repeat) { Sound.start(); held = k; C.swipe(g, Scene.dirView(K[k]), true); } }
      else if (k === 'm') toggleMute(); else if (k === 'p' || k === 'Escape') { if (mode === 'play') pause(); else if (mode === 'paused') resume(); } else if (k === 'r') askRestart();
    });
    addEventListener('keyup', e => { const k = e.key.length === 1 ? e.key.toLowerCase() : e.key; if (k === held) { held = ''; if (g) C.release(g); } });
    for (const b of document.querySelectorAll('.lv')) b.addEventListener('click', () => { Sound.start(); Sound.play('tap'); begin(b.dataset.lv); });
    $('bHow').addEventListener('click', () => { Sound.start(); Sound.play('tap'); howTo(shut); }); $('bSound').addEventListener('click', toggleMute);
    $('bMute').addEventListener('click', toggleMute); $('bPause').addEventListener('click', () => { Sound.play('tap'); pause(); }); $('bAgain').addEventListener('click', () => { Sound.play('tap'); askRestart(); });
    let rt = 0; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(resize, 120); });
  }

  async function boot() {
    Scene.init($('stage')); bind(); const nap = () => new Promise(r => setTimeout(r, 0));
    await nap(); for (const _ of Art.build()) await nap();
    Scene.helpers(); makePics(); await nap();
    try { await Promise.race([Promise.all([document.fonts.load('30px PWStory'), document.fonts.load('18px PWReader')]), new Promise(r => setTimeout(r, 1500))]); } catch (e) { /* fall back to plain letters */ }
    mode = 'menu'; $('menu').hidden = false; $('hud').hidden = true; g = null; { const w = innerWidth, h = innerHeight, side = w > h && h < 520; document.body.classList.toggle('side', side); document.body.classList.toggle('big', !side && w >= 640); } Scene.size(); menu(); $('wait').remove(); last = performance.now(); requestAnimationFrame(frame);
  }
  boot();
  return { get g() { return g; }, get mode() { return mode; }, begin, restart, menu, pause, resume, run, end, save, pics, set(k, v) { g[k] = v; }, core: C, scene: Scene, sound: Sound };
})();
window.PW = Game;

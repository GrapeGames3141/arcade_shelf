// ---------- game: journal, input, camera, HUD, loop, boot ----------
const QS = new URLSearchParams(location.search), TEST = QS.has('test');
const SET = { quality: 1, sound: 1, music: 1 };
try { Object.assign(SET, JSON.parse(localStorage.getItem('bramblebear.settings') || '{}')); } catch (e) { }
function saveSet() { try { localStorage.setItem('bramblebear.settings', JSON.stringify(SET)); } catch (e) { } }
const GAME = { mode: 'title', belly: 0.45, stats: { fish: 0, scared: 0, berries: 0, snacks: 0, photos: 0 }, done: {}, t: 0, toastQ: [], toastT: 0 };

// ---------- the journal ----------
const GOALS = [
  { id: 'falls', icon: '🌊', t: 'Find the waterfall' },
  { id: 'fish', icon: '🐟', t: 'Catch salmon', n: 5 },
  { id: 'leap', icon: '🎣', t: 'Catch a leaping salmon' },
  { id: 'angler', icon: '🪝', t: 'Snatch a fisherman\u2019s catch' },
  { id: 'bin', icon: '🗑️', t: 'Open the bin a tourist couldn\u2019t' },
  { id: 'sneak', icon: '🤫', t: 'Steal a picnic basket unseen' },
  { id: 'picnic', icon: '🧺', t: 'Eat a whole picnic' },
  { id: 'photobomb', icon: '🤳', t: 'Photobomb a selfie' },
  { id: 'photo', icon: '📸', t: 'Pose for a photo' },
  { id: 'scare', icon: '😱', t: 'Spook hikers', n: 6 },
  { id: 'honey', icon: '🍯', t: 'Shake down a beehive' },
  { id: 'bees', icon: '🐝', t: 'Lose the bees in the water' },
  { id: 'scratch', icon: '🌲', t: 'Scratch your back on a tree' },
  { id: 'berries', icon: '🫐', t: 'Eat berries', n: 20 },
  { id: 'nap', icon: '💤', t: 'Nap with a full belly' },
  { id: 'lake', icon: '🏊', t: 'Swim across the lake' },
  { id: 'shower', icon: '🚿', t: 'Shower under the falls' },
  { id: 'clifftop', icon: '⛰️', t: 'Roar from the clifftop' }
];
function journalLoad() {
  try { const j = JSON.parse(localStorage.getItem('bramblebear.day') || 'null'); if (j) { GAME.done = j.done || {}; Object.assign(GAME.stats, j.stats || {}); GAME.belly = j.belly ?? GAME.belly; } } catch (e) { }
}
let saveT = 0;
function journalSave() { try { localStorage.setItem('bramblebear.day', JSON.stringify({ done: GAME.done, stats: GAME.stats, belly: +GAME.belly.toFixed(3) })); } catch (e) { } }
function journalDone(id) {
  if (GAME.done[id]) return;
  GAME.done[id] = 1; journalSave(); journalRender();
  const g = GOALS.find(g => g.id === id);
  const n = GOALS.filter(g => GAME.done[g.id]).length;
  GAME.toastQ.push([g.icon + ' ' + g.t, n === GOALS.length ? 'Bear of the year!' : n + ' / ' + GOALS.length]);
  AUD.chime();
  const li = document.querySelector('#jList li[data-id="' + id + '"]'); if (li) { li.animate([{ background: 'rgba(168,224,124,.35)' }, { background: 'transparent' }], { duration: 1400 }); }
}
function journalCount(id, n) { const g = GOALS.find(g => g.id === id); if (g && n >= g.n) journalDone(id); journalRender(); }
function journalRender() {
  const st = { fish: GAME.stats.fish, scare: GAME.stats.scared, berries: GAME.stats.berries };
  const li = (g, d) => `<li data-id="${g.id}" class="${d ? 'done' : ''}"><i>${d ? '✓' : g.icon}</i><span>${g.t}</span>${g.n && !d ? `<b>${Math.min(g.n, st[g.id] || 0)}/${g.n}</b>` : ''}</li>`;
  const open = GOALS.filter(g => !GAME.done[g.id]), done = GOALS.filter(g => GAME.done[g.id]);
  document.getElementById('jList').innerHTML = open.map(g => li(g, 0)).join('') + (open.length && done.length ? '<li class="sep"></li>' : '') + done.map(g => li(g, 1)).join('');
  document.getElementById('jCount').textContent = done.length + '/' + GOALS.length;
}
function drawer(id, btn) {
  for (const [d, bt] of [['how', 'bHow'], ['settings', 'bSet']]) {
    const el = document.getElementById(d), show = d === id && (el.classList.contains('hidden') || el.parentNode.id === 'pauseSlot');
    if (d === 'settings' && el.parentNode.id === 'pauseSlot') document.querySelector('#title .tcol').append(el);
    el.classList.toggle('hidden', !show); document.getElementById(bt).classList.toggle('on', show);
  }
}
function toast(a, b) { GAME.toastQ.push([a, b]); if (GAME.toastQ.length > 3) GAME.toastQ.splice(0, GAME.toastQ.length - 3); }

// ---------- input ----------
const KEYS = new Set();
const INP = { mx: 0, mz: 0, run: false, jump: false, lookX: 0, lookY: 0, lastLook: -9, joy: null, look: null, runT: false, test: null };
function initInput() {
  addEventListener('keydown', e => {
    if (e.repeat && !['KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(e.code)) { }
    KEYS.add(e.code);
    if (GAME.mode === 'play') {
      if (e.code === 'KeyE' && !e.repeat) bearSwipe();
      if (e.code === 'KeyR' && !e.repeat) bearRoar();
      if (e.code === 'KeyJ' && !e.repeat) document.getElementById('journal').classList.toggle('open');
      if (e.code === 'Space') e.preventDefault();
      if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat && !document.pointerLockElement) pauseGame(true);
    } else if (GAME.mode === 'paused' && (e.code === 'Escape' || e.code === 'KeyP') && !e.repeat) pauseGame(false);
    else if (GAME.mode === 'title' && e.code === 'Enter') startGame();
    if (e.code === 'KeyM' && !e.repeat) setSound(SET.sound ? 0 : 1);
    if (e.code.startsWith('Arrow')) e.preventDefault();
  });
  addEventListener('keyup', e => KEYS.delete(e.code));
  addEventListener('blur', () => KEYS.clear());
  const cv = document.getElementById('gl');
  let drag = null;
  cv.addEventListener('mousedown', e => { if (GAME.mode !== 'play') return; AUD.init(); if (document.pointerLockElement) { if (e.button === 0) bearSwipe(); return; } drag = { x: e.clientX, y: e.clientY, moved: 0 }; });
  addEventListener('mousemove', e => {
    if (document.pointerLockElement) { INP.lookX += e.movementX; INP.lookY += e.movementY; INP.lastLook = GAME.t; return; }
    if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.moved += Math.abs(dx) + Math.abs(dy);
    INP.lookX += dx * 1.3; INP.lookY += dy * 1.3; INP.lastLook = GAME.t;
  });
  addEventListener('mouseup', e => { if (drag && drag.moved < 6 && GAME.mode === 'play' && e.button === 0 && !TEST) { cv.requestPointerLock?.(); } drag = null; });
  addEventListener('wheel', e => { if (GAME.mode === 'play') CAM.dist = clamp(CAM.dist * (1 + Math.sign(e.deltaY) * 0.1), 3.5, 14); }, { passive: true });
  document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && GAME.mode === 'play') { } });
  // touch: left stick, drag anywhere else to look, buttons
  const joy = document.getElementById('joy'), knob = joy.querySelector('i');
  const joyMove = (t) => { const r = joy.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2; let dx = (t.clientX - cx) / (r.width / 2), dy = (t.clientY - cy) / (r.height / 2); const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; } INP.joy.dx = dx; INP.joy.dy = dy; knob.style.transform = `translate(${dx * 38}px,${dy * 38}px)`; };
  joy.addEventListener('touchstart', e => { e.preventDefault(); AUD.init(); const t = e.changedTouches[0]; INP.joy = { id: t.identifier, dx: 0, dy: 0 }; joyMove(t); document.getElementById('journal').classList.remove('open'); }, { passive: false });
  cv.addEventListener('touchstart', e => { AUD.init(); for (const t of e.changedTouches) if (!INP.look) INP.look = { id: t.identifier, x: t.clientX, y: t.clientY }; }, { passive: true });
  addEventListener('touchmove', e => {
    for (const t of e.changedTouches) {
      if (INP.joy && t.identifier === INP.joy.id) joyMove(t);
      else if (INP.look && t.identifier === INP.look.id) { INP.lookX += (t.clientX - INP.look.x) * 1.6; INP.lookY += (t.clientY - INP.look.y) * 1.6; INP.look.x = t.clientX; INP.look.y = t.clientY; INP.lastLook = GAME.t; }
    }
  }, { passive: true });
  const tEnd = e => { for (const t of e.changedTouches) { if (INP.joy && t.identifier === INP.joy.id) { INP.joy = null; knob.style.transform = ''; } if (INP.look && t.identifier === INP.look.id) INP.look = null; } };
  addEventListener('touchend', tEnd); addEventListener('touchcancel', tEnd);
  const joyReset = () => { INP.joy = null; INP.look = null; knob.style.transform = ''; INP.tJump = false; };   // a lost touch-up must never latch the stick
  addEventListener('blur', joyReset); addEventListener('pagehide', joyReset); document.addEventListener('visibilitychange', () => { if (document.hidden) joyReset(); });
  document.getElementById('touch').addEventListener('contextmenu', e => e.preventDefault());
  const tb = (id, fn) => { const el = document.getElementById(id); el.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); AUD.init(); fn(true, el); }, { passive: false }); el.addEventListener('touchend', e => { e.preventDefault(); fn(false, el); }); el.addEventListener('click', () => fn(true, el)); };
  tb('tRoar', d => { if (d) bearRoar(); });
  tb('tSwipe', d => { if (d) bearSwipe(); });
  tb('tJump', d => { INP.tJump = d; });
  tb('tRun', (d, el) => { if (d) { INP.runT = !INP.runT; el.classList.toggle('on', INP.runT); } });
  if ('ontouchstart' in window || navigator.maxTouchPoints > 0 && matchMedia('(pointer: coarse)').matches) document.body.classList.add('touch');
}
function pollInput() {
  if (INP.test) return Object.assign({ mx: 0, mz: 0, run: false, jump: false }, INP.test);
  let mx = 0, mz = 0;
  if (KEYS.has('KeyW') || KEYS.has('ArrowUp')) mz += 1;
  if (KEYS.has('KeyS') || KEYS.has('ArrowDown')) mz -= 1;
  if (KEYS.has('KeyD') || KEYS.has('ArrowRight')) mx += 1;
  if (KEYS.has('KeyA') || KEYS.has('ArrowLeft')) mx -= 1;
  let run = KEYS.has('ShiftLeft') || KEYS.has('ShiftRight');
  if (INP.joy) { mx = INP.joy.dx; mz = -INP.joy.dy; if (Math.hypot(mx, mz) > 0.92) run = true; }
  if (INP.runT) run = true;
  return { mx, mz, run, jump: KEYS.has('Space') || !!INP.tJump };
}

// ---------- camera ----------
const CAM = { lk: [0, 0, 0, 0], yaw: 0, pitch: 0.32, dist: 6.5, pos: [0, 10, 0], tgt: [0, 0, 0], fov: 1.0, fixed: null };
function updateCamera(dt) {
  const sens = 0.0042, L = CAM.lk;
  // look through two cascaded low-pass stages: uneven mouse and touch events become one smooth, steady turn
  const kq = 1 - Math.exp(-dt * 30); L[0] += INP.lookX; L[1] += INP.lookY; INP.lookX = INP.lookY = 0;
  const ax = L[0] * kq, ay = L[1] * kq; L[0] -= ax; L[1] -= ay; L[2] += ax; L[3] += ay;
  const lx = L[2] * kq, ly = L[3] * kq; L[2] -= lx; L[3] -= ly;
  CAM.yaw -= lx * sens; CAM.pitch = clamp(CAM.pitch + ly * sens * 0.8, -0.25, 1.2);
  // on a touch stick only (no free hand for the view while walking), drift back behind the bear when nobody is steering the camera
  if (INP.joy && GAME.t - INP.lastLook > 1.6 && BR.speed > 1.5) CAM.yaw += wrapA(BR.yaw - CAM.yaw) * (1 - Math.exp(-dt * 0.9));
  const tgt = [BR.x, BR.y + 1.45 + BR.stand * 0.6, BR.z];
  for (let i = 0; i < 3; i++) CAM.tgt[i] = damp(CAM.tgt[i], tgt[i], 12, dt);
  const want = CAM.dist * (BR.run ? 1.12 : 1);
  const aim = pitch => [-Math.sin(CAM.yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(CAM.yaw) * Math.cos(pitch)];
  // how far back the lens can sit before the hillside is in the way
  const room = v => { for (let k = 1; k <= 10; k++) { const t = want * k / 10; if (CAM.tgt[1] + v[1] * t < groundH(CAM.tgt[0] + v[0] * t, CAM.tgt[2] + v[2] * t) + 0.4) return Math.max(1.6, t - want * 0.1); } return want; };
  // if that would put the lens against the bear's back, lift the view over the slope instead
  let lift = 0;
  for (let a = 0, best = room(aim(CAM.pitch)); best < 3.8 && a < 0.8;) { a += 0.16; const r = room(aim(Math.min(1.2, CAM.pitch + a))); if (r > best + 0.2) { best = r; lift = a; } }
  CAM.lift = CAM.curD === undefined ? lift : damp(CAM.lift || 0, lift, 5, dt);
  const dir = aim(Math.min(1.2, CAM.pitch + CAM.lift)), d = room(dir);
  CAM.curD = CAM.curD === undefined ? d : (d < CAM.curD ? d : damp(CAM.curD, d, 3, dt));
  const p = [CAM.tgt[0] + dir[0] * CAM.curD, CAM.tgt[1] + dir[1] * CAM.curD, CAM.tgt[2] + dir[2] * CAM.curD];
  { const q = [p[0], 0, p[2]]; if (colPush(q, 2.0)) { p[0] = q[0]; p[2] = q[2]; } }   // keep the lens out of tree trunks
  p[1] = Math.max(p[1], groundH(p[0], p[2]) + 0.45);
  const wh = waterH(p[0], p[2]); if (wh > -1e8 && p[1] < wh + 0.3) p[1] = wh + 0.3;
  CAM.pos = p; CAM.fov = damp(CAM.fov, BR.run ? 1.08 : 1.0, 3, dt);
}
function titleCamera() {
  const fb = SCENERY.fallsBottom, a = RND.time * 0.05;
  const c = [fb[0] + 2, fb[1] + 5, fb[2] + 2];
  CAM.pos = [c[0] + Math.sin(a + 0.4) * 30, c[1] + 6 + Math.sin(a * 0.7) * 2, c[2] + Math.cos(a + 0.4) * 30 + 8];
  CAM.pos[1] = Math.max(CAM.pos[1], groundH(CAM.pos[0], CAM.pos[2]) + 3);
  CAM.tgt = [c[0], c[1] + 1, c[2] - 4]; CAM.fov = 0.95;
}

// ---------- HUD ----------
function hudUpdate(dt) {
  document.getElementById('bellyFill').style.width = (GAME.belly * 100).toFixed(1) + '%';
  // toasts
  const tEl = document.getElementById('toast');
  GAME.toastT -= dt;
  if (GAME.toastT <= 0) {
    if (GAME.toastQ.length) { const [a, b] = GAME.toastQ.shift(); tEl.innerHTML = ''; tEl.append(a); if (b) { const s = document.createElement('small'); s.textContent = b; tEl.append(s); } tEl.classList.add('on'); GAME.toastT = 2.4; }
    else tEl.classList.remove('on');
  }
  // what's in reach
  const pr = document.getElementById('prompt');
  const r = GAME.mode === 'play' && BR.carry !== 'fish' && !BR.sleep && BR.scratchT <= 0 ? reachable() : null;
  const key = document.body.classList.contains('touch') ? '' : '<kbd>E</kbd>';
  const names = { fish: 'Grab the salmon', afish: 'Snatch his fish!', berry: 'Eat berries', snack: 'Eat it', basket: 'Raid the basket', steal: 'Steal the basket', carry: 'Eat the picnic', bin: 'Pry the bin open', honey: 'Eat the honey', hive: 'Shake the tree', creel: 'Raid the creel', scratch: 'Scratch your back' };
  let msg = r ? key + (r.kind === 'bin' && r.b.state === 'open' ? 'Eat the trash' : names[r.kind]) : '';
  if (!msg && GAME.mode === 'play') {
    const g = groupNear();
    if (BR.sleep) msg = 'Zzz\u2026 move to wake up';
    else if (g) msg = g.sus < 0.15 ? '🤫 Unseen \u2014 creep in from the end of the table' : g.sus < 0.6 ? '👀 They\u2019re getting suspicious\u2026' : '😳 They\u2019re about to see you!';
    else if (BEES.on) msg = '🐝 Find water!';
    else if (GAME.belly < 0.12) msg = 'Hungry';
  }
  if (pr.innerHTML !== msg) pr.innerHTML = msg;
  pr.classList.toggle('on', !!msg);
  bubblesUpdate(dt);
}

// ---------- quality ----------
const QUAL = { particles: 1 };
function applyQuality() {
  const dpr = window.devicePixelRatio || 1;
  // shadow map, soft taps, pixel ratio, particles, antialias samples, occlusion, water reflections, sun shafts, fur shells, draw distance
  const dense = dpr >= 1.5;   // phone screens: Low starts sharper and gives resolution back if frames run slow
  const t = [[1024, 0, dense ? 1.2 : Math.min(dpr, 1) * 0.75, 0.5, 0, false, false, false, 8, 0.65], [2048, 0, Math.min(dpr, 1.1), 0.8, 2, true, true, true, 12, 0.85], [2048, 1, Math.min(dpr, 1.5), 1, 4, true, true, true, 18, 1]][SET.quality] || [2048, 0, 1, 0.8, 2, true, true, true, 12, 0.85];
  if (gl && RND.shadowSize !== t[0]) glMakeShadow(t[0]);
  RND.pcf = t[1]; RND.pixelRatio = t[2]; QUAL.particles = t[3]; [RND.samples, RND.ao, RND.ssr, RND.rays, RND.shells, RND.lod] = t.slice(4); RND.adaptive = SET.quality === 2 || SET.quality === 0 && dense; if (!RND.adaptive) RND.scale = 1;
  document.querySelectorAll('#segQ button').forEach(b => b.classList.toggle('on', +b.dataset.v === SET.quality));
  resize();
}
function resize() {
  const cv = document.getElementById('gl');
  const pr = RND.pixelRatio * (RND.adaptive ? RND.scale : 1);
  const w = Math.max(320, Math.floor(innerWidth * pr)), h = Math.max(200, Math.floor(innerHeight * pr));
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  RND.w = w; RND.h = h;
}
function setSound(v) { SET.sound = v; saveSet(); AUD.apply(); document.getElementById('bSound').textContent = v ? '🔊' : '🔇'; document.querySelectorAll('#segS button').forEach(b => b.classList.toggle('on', +b.dataset.v === v)); document.querySelectorAll('#segM button').forEach(b => b.classList.toggle('on', +b.dataset.v === SET.music)); }

// ---------- flow ----------
function startGame() {
  AUD.init();
  document.getElementById('title').classList.add('hidden'); document.getElementById('pause').classList.add('hidden');
  document.getElementById('hud').classList.remove('hidden');
  if (GAME.mode === 'title') { CAM.yaw = BR.yaw; CAM.curD = undefined; }
  GAME.mode = 'play'; document.body.classList.add('playing'); document.body.classList.remove('paused');
  if (!GAME.greeted) { GAME.greeted = true; toast('Good morning, bear', document.body.classList.contains('touch') ? 'Tap 📖 for things to try today' : 'Press J for things to try today'); }
}
function pauseGame(on) {
  if (on && GAME.mode !== 'play') return;
  GAME.mode = on ? 'paused' : 'play'; document.body.classList.toggle('paused', on); document.body.classList.toggle('playing', !on);
  document.getElementById('pause').classList.toggle('hidden', !on);
  if (on) {
    if (document.pointerLockElement) document.exitPointerLock();
    const s = GAME.stats, n = GOALS.filter(g => GAME.done[g.id]).length;
    document.getElementById('pauseStats').innerHTML = `<span title="Salmon">🐟 ${s.fish}</span><span title="Berries">🫐 ${s.berries}</span><span title="Snacks and trash">🥪 ${s.snacks}</span><span title="Hikers spooked">😱 ${s.scared}</span><span title="Journal">📖 ${n}/${GOALS.length}</span>`;
  }
}
function newDay() {
  GAME.done = {}; GAME.stats = { fish: 0, scared: 0, berries: 0, snacks: 0, photos: 0 }; GAME.belly = 0.45; BR.sleep = false; journalSave(); journalRender();
  bearSpawn(...START); CAM.yaw = BR.yaw; CAM.curD = undefined;
  for (const b of SCENERY.berries) b.left = b.pts.length; for (const k of SCENERY.baskets) k.full = true; SNACKS.length = 0;
  for (const b of SCENERY.bins) { b.state = 'shut'; b.rattles = 0; } for (const h of SCENERY.hives) { h.state = 'hang'; h.hy = 0; } BEES.on = false; if (SCENERY.angler) SCENERY.angler.creel = 0;
  spawnHikers(SET.quality === 0 ? 7 : 10); pauseGame(false); toast('A new day', '');
}

// ---------- simulation ----------
function worldStep(dt) {
  for (const h of HIKERS) hikerStep(h, dt);
  groupsStep(dt); binsStep(dt); hivesStep(dt);
  for (const f of FISH) fishStep(f, dt);
  for (const b of SCENERY.berries) if (b.left < b.pts.length) { b.regrow -= dt; if (b.regrow <= 0) { b.left = Math.min(b.pts.length, b.left + 1); b.regrow = 6; } }
  for (const k of SCENERY.baskets) if (!k.full) { k.refill -= dt; if (k.refill <= 0 && Math.hypot(BR.x - k.x, BR.z - k.z) > 40) k.full = true; }
  for (const s of SNACKS) s.t += dt;
  fxStep(dt);
}
function tick(dt) {
  GAME.t += dt; RND.time += dt;
  if (GAME.mode === 'paused') { AUD.update(dt); return; }
  if (GAME.mode === 'play') {
    bearStep(dt, pollInput(), CAM.yaw);
    GAME.belly = Math.max(0, GAME.belly - dt / 420);
    saveT += dt; if (saveT > 5) { saveT = 0; journalSave(); }
  }
  worldStep(dt);
  if (GAME.mode === 'play') updateCamera(dt); else titleCamera();
  hudUpdate(dt);
  AUD.update(dt);
}

// ---------- drawing ----------
function drawScene() {
  glResetQueue(true);
  const M = new Float32Array(16);
  drawBear();
  for (const h of HIKERS) { const dx = h.x - RND.cam[0], dz = h.z - RND.cam[2], d = Math.hypot(dx, dz); if (d < 130 * RND.lod && (d < 14 || dx * RND.fwd[0] + dz * RND.fwd[2] > -d * 0.2)) drawHiker(h); }
  for (const f of FISH) if (Math.hypot(f.x - RND.cam[0], f.z - RND.cam[2]) < 90) drawFish(f);
  for (const b of SCENERY.berries) { if (Math.hypot(b.x - RND.cam[0], b.z - RND.cam[2]) > 90) continue; for (let q = 0; q < b.left; q++) { const p = b.pts[q]; m4basis(M, r3Y(0), p[0], p[1], p[2], 1, 1, 1); glPush(MESH.berry, M); } }
  for (const k of SCENERY.baskets) if (k.full) { m4basis(M, r3Y(0.4), k.x, k.y, k.z, 1, 1, 1); glPush(MESH.basket, M); }
  drawSnacks(); drawBins(); drawHives(); drawCreel(); drawBees();
  fxDraw();
}
function renderFrame() {
  resize();
  if (!CAM.fixed) glSetCamera(CAM.pos, CAM.tgt, CAM.fov, RND.w / RND.h); else glSetCamera(CAM.fixed.pos, CAM.fixed.tgt, 0.9, RND.w / RND.h);
  RND.bear[0] = BR.x; RND.bear[1] = BR.y; RND.bear[2] = BR.z;
  if (GAME.mode === 'play' && !CAM.fixed) { RND.occ[0] = BR.x; RND.occ[1] = BR.y + 1.0; RND.occ[2] = BR.z; RND.occ[3] = 1; } else RND.occ[3] = 0;
  if (SCENERY.fallsBottom) { RND.falls[0] = SCENERY.fallsBottom[0]; RND.falls[1] = SCENERY.fallsBottom[1]; RND.falls[2] = SCENERY.fallsBottom[2]; }
  glSetLight(GAME.mode === 'play' && !CAM.fixed ? [BR.x, BR.y, BR.z] : (CAM.fixed ? CAM.fixed.tgt : CAM.tgt));
  grassUpdate(RND.cam[0] * 0.4 + BR.x * 0.6, RND.cam[2] * 0.4 + BR.z * 0.6);
  drawScene();
  scatterBuild(RND.shadowC, SHADOW_FAR);
  glRender(RND.w, RND.h, SCENERY.waters);
}
let lastTS = 0, frameAvg = 16;
function frame(ts) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, Math.max(0.001, (ts - (lastTS || ts)) / 1000)); lastTS = ts;
  if (!TEST || QS.has('run')) tick(dt);
  renderFrame();
  frameAvg = lerp(frameAvg, dt * 1000, 0.05);
  if (RND.adaptive && !TEST) {
    if (frameAvg > 21 && RND.scale > 0.6) { RND.scale = Math.max(0.6, RND.scale - 0.05); frameAvg = 16; resize(); }
    else if (frameAvg < 14 && RND.scale < 1) { RND.scale = Math.min(1, RND.scale + 0.05); frameAvg = 16; resize(); }
  }
}

// ---------- boot ----------
const START = [33, -2, 0];
function boot() {
  try {
    const cv = document.getElementById('gl');
    glInit(cv, TEST);
    const s = [-0.62, 0.56, 0.48], l = Math.hypot(...s); RND.sun = s.map(v => v / l);
    RND.sunCol = [4.1, 3.55, 2.8]; RND.exposure = 0.74;
    buildTextures();
    glUploadAtlas(buildAtlas());
    buildModels();
    buildWorld();
    // start in the open: nudge the spawn until no trunk is within 9 m behind the bear
    { const clear = (x, z) => !SCENERY.trunks.some(t => Math.hypot(t[0] - x, t[1] - z) < 7.5); let best = [START[0], START[1]];
      for (let r = 0; r < 30 && !clear(...best); r += 1.5) for (let a = 0; a < TAU; a += 0.5) { const x = START[0] + Math.cos(a) * r, z = START[1] + Math.sin(a) * r; if (clear(x, z) && waterH(x, z) < groundH(x, z)) { best = [x, z]; r = 99; break; } }
      START[0] = best[0]; START[1] = best[1]; }
    START[2] = Math.atan2(SCENERY.fallsBottom[0] - START[0], SCENERY.fallsBottom[2] - START[1]);
    bearSpawn(...START);
    journalLoad(); journalRender();
    spawnHikers(SET.quality === 0 ? 7 : 10);
    spawnFish(SET.quality === 0 ? 18 : 26);
    initInput();
    // menus
    document.getElementById('bPlay').onclick = startGame;
    document.getElementById('bHow').onclick = () => drawer('how', 'bHow');
    document.getElementById('bSet').onclick = () => drawer('settings', 'bSet');
    document.getElementById('bSet2').onclick = () => { const st = document.getElementById('settings'), slot = document.getElementById('pauseSlot'); if (st.parentNode !== slot) { slot.append(st); st.classList.remove('hidden'); } else st.classList.toggle('hidden'); document.getElementById('bSet2').classList.toggle('on', !st.classList.contains('hidden')); };
    document.getElementById('bResume').onclick = () => pauseGame(false);
    document.getElementById('bNewDay').onclick = newDay;
    document.getElementById('bPause').onclick = () => pauseGame(true);
    document.getElementById('bSound').onclick = () => setSound(SET.sound ? 0 : 1);
    document.getElementById('jBtn').onclick = () => document.getElementById('journal').classList.toggle('open');
    document.getElementById('bJournal2').onclick = () => { pauseGame(false); document.getElementById('journal').classList.add('open'); };
    document.querySelectorAll('#segQ button').forEach(b => b.onclick = () => { SET.quality = +b.dataset.v; saveSet(); applyQuality(); });
    document.querySelectorAll('#segS button').forEach(b => b.onclick = () => { AUD.init(); setSound(+b.dataset.v); });
    document.querySelectorAll('#segM button').forEach(b => b.onclick = () => { AUD.init(); SET.music = +b.dataset.v; saveSet(); AUD.apply(); setSound(SET.sound); });
    if (!localStorage.getItem('bramblebear.settings') && document.body.classList.contains('touch')) SET.quality = 0;
    applyQuality(); setSound(SET.sound);
    addEventListener('resize', resize);
    titleCamera(); tick(0.016);
    document.getElementById('loading').remove();
    if (QS.has('play')) startGame();
    requestAnimationFrame(frame);
    window.__ready = true;
  } catch (e) {
    console.error(e);
    document.getElementById('err').textContent = 'Error: ' + e.message;
    window.__bootError = e.message;
  }
}
setTimeout(boot, 30);

// Interface: tools, panels, the species picker, taps and gestures, the journal.
const UI = { arm: null, panel: null, speed: 1, paused: false, toastN: 0, pick: null, lastUpd: 0 };
const $ = (id) => document.getElementById(id);
const SPEEDS = [1, 4, 12];
const TASK_NAME = { dig: 'Digging', forage: 'Foraging', nurse: 'Nursing the brood', court: 'Tending the queen', midden: 'Taking out the refuse', garden: 'Gardening the fungus', guard: 'Guarding the entrance', rest: 'Resting', water: 'Drinking', replete: 'Living honey store', queen: 'Queen', ride: 'Riding a leaf piece' };
const CASTE_NAME = { worker: 'Worker', minima: 'Minima', major: 'Major', queen: 'Queen' };
const CARRY_NAME = { pellet: 'a pellet of the nest', crumb: 'a bit of food', leafbit: 'a leaf piece', seed: 'a seed', brood: 'brood', dead: 'a dead nestmate', trash: 'refuse', item: 'something' };

function uiInit() {
  for (const b of document.querySelectorAll('#tools button')) b.addEventListener('click', () => tool(b.dataset.tool));
  $('bSpeed').addEventListener('click', () => { UI.speed = SPEEDS[(SPEEDS.indexOf(UI.speed) + 1) % SPEEDS.length]; UI.paused = false; uiUpdate(true); });
  $('bPause').addEventListener('click', () => { UI.paused = !UI.paused; uiUpdate(true); });
  $('bMenu').addEventListener('click', () => openMenu());
  $('pClose').addEventListener('click', () => closePanel());
  $('mResume').addEventListener('click', () => $('menu').classList.add('hidden'));
  $('mNew').addEventListener('click', () => { $('menu').classList.add('hidden'); showStart(true); });
  $('mHelp').addEventListener('click', () => { $('menu').classList.add('hidden'); openPanel('help'); });
  $('bStart').addEventListener('click', () => beginFarm());
  const qs = $('mQual');
  for (const q of ['low', 'medium', 'high', 'max']) {
    const b = document.createElement('button'); b.textContent = q.toUpperCase(); b.dataset.q = q;
    b.addEventListener('click', () => { setQuality(q); store.set('quality', q); refreshQual(); });
    qs.appendChild(b);
  }
  inputInit();
  window.addEventListener('keydown', onKey);
}
function refreshQual() { for (const b of document.querySelectorAll('#mQual button')) b.classList.toggle('on', b.dataset.q === R.q); }
function openMenu() { refreshQual(); $('mFps').textContent = Math.round(1000 / Math.max(1, R.msPerFrame)) + ' fps at ' + R.w + 'x' + R.h; $('menu').classList.remove('hidden'); }

// ---- toasts and hints ----
function toast(html, ms) {
  const el = document.createElement('div'); el.className = 'toast'; el.innerHTML = html;
  const box = $('toasts'); box.appendChild(el);
  while (box.children.length > 3) box.removeChild(box.firstChild);
  setTimeout(() => el.remove(), ms || 4200);
}
function hint(text) { const h = $('hint'); if (text) { h.textContent = text; h.classList.remove('hidden'); } else h.classList.add('hidden'); }

// ---- tools ----
function tool(t) {
  if (t === 'feed') {
    if (UI.arm && UI.arm.startsWith('feed')) { disarm(); return; }
    showTray();
  } else if (t === 'mist') {
    if (UI.arm === 'mist') { disarm(); return; }
    hideTray(); UI.arm = 'mist'; hint('Tap the farm to mist the sand there');
  } else if (t === 'light') {
    C.light = C.light === 'red' ? 'lamp' : 'red';
    toast(C.light === 'red' ? 'Red lamp on. <b>The ants cannot see it</b>, so they act as if it were dark.' : 'Desk lamp on.');
    uiUpdate(true);
  } else if (t === 'colony') togglePanel('colony');
  else if (t === 'journal') togglePanel('journal');
  else if (t === 'view') viewCycle();
  markTools();
}
function markTools() {
  for (const b of document.querySelectorAll('#tools button')) {
    const t = b.dataset.tool;
    b.classList.toggle('on', (t === 'feed' && UI.arm && UI.arm.startsWith('feed')) || (t === 'mist' && UI.arm === 'mist') || (t === UI.panel) || (t === 'light' && C.light === 'red'));
  }
}
function disarm() { UI.arm = null; hideTray(); hint(null); markTools(); }
function showTray() {
  const tr = $('tray'); tr.innerHTML = '';
  for (const k of W.sp.foods) {
    const f = FOODS[k], b = document.createElement('button');
    b.innerHTML = '<b>' + f.name + '</b><small>' + ((f.noteBy && f.noteBy[C.sp]) || f.note) + '</small>';
    b.addEventListener('click', () => { UI.arm = 'feed:' + k; for (const o of tr.children) o.classList.toggle('on', o === b); hint('Tap the sand to drop the ' + f.name.toLowerCase()); markTools(); });
    tr.appendChild(b);
  }
  tr.classList.remove('hidden');
  UI.arm = 'feed'; hint('Pick a food'); markTools();
}
function hideTray() { $('tray').classList.add('hidden'); }
function applyTool(x, y) {
  if (!UI.arm) return false;
  if (x < 4 || x > FW - 4) return true;
  if (UI.arm.startsWith('feed:')) {
    const k = UI.arm.slice(5);
    const n = ITEMS.filter((it) => !it.gone && it.kind === IK.FOOD).length;
    if (n >= 6) { toast('There is plenty of food out already. Let them finish some first.'); return true; }
    placeFood(k, x);
    toast('Dropped the <b>' + FOODS[k].name.toLowerCase() + '</b> on the surface.', 2600);
    disarm();
    saveSoon();
    return true;
  }
  if (UI.arm === 'mist') {
    mistAt(x, 1); addDrops(x); addGlassDrops(x);
    toast('Misted. The water soaks down over the next few hours.', 2600);
    disarm();
    saveSoon();
    return true;
  }
  if (UI.arm === 'feed') return true;
  return false;
}
// view button: overview, then a close look at the nest, then back
function viewCycle() {
  const lim = camLimits();
  CAM.follow = 0;
  if (CAM.d > lim.fit * 0.7) {
    const qc = queenChamber();
    CAM.tx = qc ? qc.cx : FW / 2; CAM.ty = qc ? qc.cy : FH / 2; CAM.d = 95;
  } else { CAM.d = lim.fit; CAM.tx = FW / 2; CAM.ty = FH / 2; }
}

// ---- panels ----
function togglePanel(name) { if (UI.panel === name) closePanel(); else openPanel(name); }
function openPanel(name) { UI.panel = name; $('panel').classList.remove('hidden'); renderPanel(); markTools(); }
function closePanel() { UI.panel = null; $('panel').classList.add('hidden'); markTools(); }
function bar(v) { return '<div class="bar"><i style="width:' + Math.round(clamp(v, 0, 1) * 100) + '%"></i></div>'; }
function renderPanel() {
  const body = $('pBody');
  if (UI.panel === 'colony') {
    $('pTitle').textContent = W.sp.name;
    const castes = {}; let callows = 0;
    for (const a of ANTS) { if (a.caste === 'queen') continue; castes[a.caste] = (castes[a.caste] || 0) + 1; if (a.callow > 0.3) callows++; }
    let eggs = 0, larvae = 0, pupae = 0;
    for (const it of ITEMS) { if (it.gone) continue; if (it.kind === IK.EGG) eggs++; else if (it.kind === IK.LARVA) larvae++; else if (it.kind === IK.PUPA || it.kind === IK.COCOON) pupae++; }
    const reps = ANTS.filter((a) => a.task === 'replete');
    const chambers = EL.filter((e) => e.kind === 'chamber' && elDugFrac(e) > 0.5).length;
    const n = workers();
    let h = '';
    h += '<div class="stat"><span>Day</span><b>' + (C.day + 1) + ' &middot; ' + clockText() + '</b></div>';
    h += '<div class="stat"><span>Queen</span><b>' + (C.queen ? 'Laying' : '-') + '</b></div>';
    h += '<div class="stat"><span>Workers</span><b>' + n + (callows ? ' (' + callows + ' callow)' : '') + '</b></div>';
    const cs = Object.keys(castes).filter((k) => k !== 'worker');
    if (cs.length) h += '<div class="stat"><span>Castes</span><b>' + Object.keys(castes).map((k) => castes[k] + ' ' + CASTE_NAME[k].toLowerCase() + (castes[k] > 1 ? 's' : '')).join(', ') + '</b></div>';
    h += '<div class="stat"><span>Brood</span><b>' + eggs + ' eggs &middot; ' + larvae + ' larvae &middot; ' + pupae + ' ' + (W.sp.cocoon ? 'cocoons' : 'pupae') + '</b></div>';
    h += '<div class="stat"><span>Sugar</span><b>' + Math.round(C.sugar) + '</b></div>' + bar(C.sugar / 60);
    if (W.sp.id === 'leafcutter') h += '<div class="stat"><span>Fungus garden</span><b>' + Math.round(C.fungus * CS * CS) + ' mm&sup2;</b></div>' + bar((C.fungusFood || 0) / 30);
    else h += '<div class="stat"><span>Protein</span><b>' + Math.round(C.protein) + '</b></div>' + bar(C.protein / 20);
    if (W.sp.id === 'harvester') h += '<div class="stat"><span>Seeds in the granaries</span><b>' + C.seeds + '</b></div>';
    if (W.sp.id === 'honeypot') h += '<div class="stat"><span>Repletes</span><b>' + reps.length + (reps.length ? ' (' + Math.round(reps.reduce((s, a) => s + a.swell, 0) / reps.length * 100) + '% full)' : '') + '</b></div>';
    h += '<div class="stat"><span>Damp</span><b>' + Math.round(C.water * 100) + '%</b></div>' + bar(C.water / 0.7);
    h += '<div class="stat"><span>Chambers</span><b>' + chambers + '</b></div>';
    h += '<div class="stat"><span>Grains moved</span><b>' + C.stats.dug.toLocaleString() + '</b></div>';
    h += '<div class="stat"><span>Born / died</span><b>' + C.stats.born + ' / ' + C.stats.died + '</b></div>';
    h += '<div class="tip">' + adviceText() + '</div>';
    body.innerHTML = h;
  } else if (UI.panel === 'journal') {
    const list = JOURNAL.filter(journalFor);
    const seen = list.filter((j) => C.journal[j.id] !== undefined).length;
    $('pTitle').textContent = 'Journal ' + seen + '/' + list.length;
    let h = '<p class="sub">Zoom in close to the nest to log what the ants do.</p>';
    for (const j of list) {
      const d = C.journal[j.id];
      h += d !== undefined ? '<div class="je"><b>' + j.name + '</b> <small>day ' + (d + 1) + '</small><p>' + j.txt + '</p></div>' : '<div class="je no"><b>Not seen yet</b><p>' + teaser(j) + '</p></div>';
    }
    body.innerHTML = h;
  } else if (UI.panel === 'help') {
    $('pTitle').textContent = 'Keeping ants';
    body.innerHTML = '<div class="help">' +
      '<p><b>Watch.</b> Drag to look around, pinch or scroll to zoom. Zoom right in to see what the ants are doing, and tap an ant to follow it.</p>' +
      '<p><b>Feed.</b> Workers live on sugar; the queen and the larvae need protein. Drop food on the surface and the colony will find it.</p>' +
      '<p><b>Water.</b> Mist the sand when it looks pale and dry. Damp sand digs well and keeps the brood healthy; soaked sand is no good either.</p>' +
      '<p><b>Light.</b> The red lamp lets you watch without disturbing them.</p>' +
      '<p><b>Time.</b> A day passes in three minutes at 1&times;. Speed it up to watch the nest grow.</p>' +
      '<p><b>Journal.</b> Every behaviour you catch on screen is written down.</p></div>';
  }
}
function teaser(j) {
  const t = { dig: 'Watch a digger at work.', spoil: 'Where does all that sand go?', troph: 'Watch two ants meet at home after a meal.', court: 'Look at the queen.', lay: 'Watch the queen for a while.', nurse: 'Watch the brood chamber.', feedlarva: 'Larvae get hungry.', sort: 'Look closely at the brood piles.', eclose: 'Pupae do not stay pupae.', callow: 'Look for a pale ant.', groom: 'Resting ants keep clean.', antennate: 'Watch two ants meet.', trail: 'Drop food and watch them come.', undertaker: 'Ants do not live forever.', midden: 'Where does the waste go?', drink: 'Mist the sand and watch.', redlight: 'Try the other lamp.' };
  return t[j.id] || 'Keep watching.';
}
const journalFor = (j) => !j.sp || j.sp === W.sp.id || (Array.isArray(j.sp) && j.sp.includes(W.sp.id));
function adviceText() {
  const tips = [];
  if (C.sugar < 6) tips.push('They are low on sugar. ' + (W.sp.id === 'leafcutter' ? 'An apple slice helps the workers.' : 'Try the ' + (W.sp.id === 'honeypot' ? 'sugar water' : 'honey drop') + '.'));
  if (W.sp.id === 'leafcutter') { if ((C.fungusFood || 0) < 4) tips.push('The garden needs leaves to grow, and the larvae eat the garden.'); }
  else if (C.protein < 3) tips.push('The queen and larvae need protein. ' + (W.sp.id === 'harvester' ? 'Seeds or a cricket will do.' : 'A cricket will do.'));
  if (C.water < 0.25) tips.push('The sand is drying out. Mist the surface.');
  if (C.water > 0.82) tips.push('Very wet down there. Hold off misting for a while.');
  if (!tips.length) tips.push('All is well. Zoom in close and watch them work.');
  return tips.join('<br>');
}
function clockText() { const h = Math.floor(C.min / 60), m = Math.floor(C.min % 60); return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0'); }

// ---- HUD refresh (a few times a second) ----
function uiUpdate(force) {
  const now = performance.now();
  if (!force && now - UI.lastUpd < 250) return;
  UI.lastUpd = now;
  $('clock').textContent = 'Day ' + (C.day + 1) + ' \u00b7 ' + clockText();
  $('bSpeed').innerHTML = UI.paused ? 'Paused' : UI.speed + '&times;';
  $('bPause').innerHTML = UI.paused ? '<svg viewBox="0 0 24 24"><path d="M8 5l11 7-11 7z"/></svg>' : '<svg viewBox="0 0 24 24"><path d="M9 6v12M15 6v12"/></svg>';
  $('lightLbl').textContent = C.light === 'red' ? 'Red lamp' : 'Lamp';
  const list = JOURNAL.filter(journalFor);
  const unseen = list.filter((j) => C.journal[j.id] === undefined).length;
  $('jCount').textContent = UI.newJ ? UI.newJ : '';
  if (UI.panel === 'colony' || (UI.panel === 'journal' && UI.jDirty)) { renderPanel(); UI.jDirty = false; }
  // followed ant
  const card = $('antCard');
  const a = CAM.follow ? antById.get(CAM.follow) : null;
  if (a) {
    const cn = a.task === 'replete' ? 'Replete' : CASTE_NAME[a.caste] || 'Worker';
    let t = TASK_NAME[a.task] || 'Busy';
    if (a.carry) t += ', carrying ' + (CARRY_NAME[a.carry.k] || 'something');
    else if (a.crop > 0.5) t += ', crop full of sugar';
    card.innerHTML = '<b>' + cn + '</b> &middot; ' + (a.caste === 'queen' ? 'mother of the colony' : Math.floor(a.age) + ' days old' + (a.callow > 0.3 ? ', still pale' : '')) + '<br>' + t + '<br><button id="unfollow">Stop following</button>';
    card.classList.remove('hidden');
    $('unfollow').onclick = () => { CAM.follow = 0; card.classList.add('hidden'); };
  } else card.classList.add('hidden');
  void unseen;
}

// ---- journal: behaviours seen on screen while zoomed in ----
function processEvents() {
  if (!EVENTS.length) return;
  const zoomed = CAM.d < 260;
  for (const e of EVENTS) {
    const j = JOURNAL.find((q) => q.id === e.type);
    if (!j || !journalFor(j) || C.journal[j.id] !== undefined) continue;
    let ok = e.type === 'redlight';
    if (!ok && zoomed) {
      const s = worldToScreen(e.x, e.y, -2);
      ok = s[2] > 0 && s[0] > 0 && s[1] > 0 && s[0] < GL.canvas.clientWidth && s[1] < GL.canvas.clientHeight;
    }
    if (ok) {
      C.journal[j.id] = C.day;
      UI.newJ = (UI.newJ || 0) + 1; UI.jDirty = true;
      toast('New in the journal: <b>' + j.name + '</b>', 5000);
    }
  }
  EVENTS.length = 0;
  // the recruitment trail: several foragers heading for the same food
  if (zoomed && C.journal.trail === undefined) {
    const by = {};
    for (const a of ANTS) if (a.task === 'forage' && (a.st === 'seek' || a.st === 'home') && a.target) by[a.target] = (by[a.target] || 0) + 1;
    for (const k in by) if (by[k] >= 4) { const f = itemById.get(+k); if (f) { const s = worldToScreen(f.x, f.y, -2); if (s[0] > 0 && s[0] < GL.canvas.clientWidth && s[1] > 0 && s[1] < GL.canvas.clientHeight) { C.journal.trail = C.day; UI.newJ = (UI.newJ || 0) + 1; UI.jDirty = true; toast('New in the journal: <b>Recruitment trail</b>', 5000); } } }
  }
}

// ---- pointer input: drag to pan, pinch or wheel to zoom, tap to use a tool or follow an ant ----
const PTR = new Map();
let gesture = null;
function inputInit() {
  const cv = GL.canvas || $('cv');
  cv.addEventListener('pointerdown', (e) => {
    cv.setPointerCapture && cv.setPointerCapture(e.pointerId);
    PTR.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t0: performance.now() });
    if (PTR.size === 2) gesture = pinchState();
  });
  cv.addEventListener('pointermove', (e) => {
    const p = PTR.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    if (PTR.size === 1) {
      if (Math.hypot(p.x - p.x0, p.y - p.y0) > 6) { p.moved = true; if (CAM.follow) CAM.follow = 0; }
      if (p.moved) { const k = 1 / Math.max(0.01, R.pxPerMm || 1); CAM.tx -= dx * k; CAM.ty += dy * k; }
    } else if (PTR.size === 2 && gesture) {
      const g = pinchState();
      if (g.d > 0 && gesture.d > 0) zoomAt(g.cx, g.cy, gesture.d / g.d);
      const k = 1 / Math.max(0.01, R.pxPerMm || 1);
      CAM.tx -= (g.cx - gesture.cx) * k; CAM.ty += (g.cy - gesture.cy) * k;
      gesture = g;
      for (const q of PTR.values()) q.moved = true;
    }
  });
  const end = (e) => {
    const p = PTR.get(e.pointerId);
    PTR.delete(e.pointerId);
    if (PTR.size < 2) gesture = null;
    if (!p || p.moved || e.type === 'pointercancel') return;
    if (performance.now() - p.t0 > 600) return;
    onTap(e.clientX, e.clientY);
  };
  cv.addEventListener('pointerup', end);
  cv.addEventListener('pointercancel', end);
  cv.addEventListener('lostpointercapture', (e) => { PTR.delete(e.pointerId); if (PTR.size < 2) gesture = null; });
  window.addEventListener('blur', () => { PTR.clear(); gesture = null; });
  cv.addEventListener('wheel', (e) => { e.preventDefault(); zoomAt(e.clientX, e.clientY, Math.exp(e.deltaY * 0.0015)); }, { passive: false });
  cv.addEventListener('contextmenu', (e) => e.preventDefault());
}
function pinchState() {
  const ps = [...PTR.values()];
  if (ps.length < 2) return { d: 0, cx: 0, cy: 0 };
  return { d: Math.hypot(ps[0].x - ps[1].x, ps[0].y - ps[1].y), cx: (ps[0].x + ps[1].x) / 2, cy: (ps[0].y + ps[1].y) / 2 };
}
// zoom keeping the farm point under (sx, sy) where it is
function zoomAt(sx, sy, k) {
  const cw = GL.canvas.clientWidth, ch = GL.canvas.clientHeight;
  const before = rayToGlass(sx / cw, sy / ch);
  const lim = camLimits();
  CAM.d = clamp(CAM.d * k, lim.min, lim.max);
  updateCamera(0);
  const after = rayToGlass(sx / cw, sy / ch);
  if (before && after && !CAM.follow) { CAM.tx += before[0] - after[0]; CAM.ty += before[1] - after[1]; }
}
let _lastTap = 0;
function onTap(sx, sy) {
  const cw = GL.canvas.clientWidth, ch = GL.canvas.clientHeight;
  const hit = rayToGlass(sx / cw, sy / ch);
  if (!hit) return;
  if (UI.arm && applyTool(hit[0], hit[1])) return;
  // nearest ant on screen
  let best = null, bd = 30;
  for (const a of ANTS) {
    const P = surfacePose(a.x, a.y, a.h, a.lane, a.len, _Q);
    const s = worldToScreen(P.x, P.y, P.z);
    const d = Math.hypot(s[0] - sx, s[1] - sy);
    if (d < bd + a.len * R.pxPerMm * 0.3) { bd = d; best = a; }
  }
  const now = performance.now();
  if (best && R.pxPerMm > 2) { CAM.follow = best.id; if (CAM.d > 120) CAM.d = 90; uiUpdate(true); return; }
  if (now - _lastTap < 350) { zoomAt(sx, sy, 0.4); _lastTap = 0; return; }
  _lastTap = now;
}
function onKey(e) {
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
  const k = e.key;
  if (k === ' ') { UI.paused = !UI.paused; uiUpdate(true); e.preventDefault(); }
  else if (k === '1' || k === '2' || k === '3') { UI.speed = SPEEDS[+k - 1]; UI.paused = false; uiUpdate(true); }
  else if (k === 'f' || k === 'F') tool('feed');
  else if (k === 'm' || k === 'M') tool('mist');
  else if (k === 'l' || k === 'L') tool('light');
  else if (k === 'c' || k === 'C') tool('colony');
  else if (k === 'j' || k === 'J') tool('journal');
  else if (k === 'v' || k === 'V' || k === 'r' || k === 'R') viewCycle();
  else if (k === 'Escape') { if (UI.arm) disarm(); else if (UI.panel) closePanel(); else openMenu(); }
  else if (k === '+' || k === '=') zoomAt(GL.canvas.clientWidth / 2, GL.canvas.clientHeight / 2, 0.8);
  else if (k === '-' || k === '_') zoomAt(GL.canvas.clientWidth / 2, GL.canvas.clientHeight / 2, 1.25);
  else if (k.startsWith('Arrow')) { const s = 40 / Math.max(0.2, R.pxPerMm); if (k === 'ArrowLeft') CAM.tx -= s; if (k === 'ArrowRight') CAM.tx += s; if (k === 'ArrowUp') CAM.ty += s; if (k === 'ArrowDown') CAM.ty -= s; CAM.follow = 0; }
}

// ---- start screen ----
function showStart(fromMenu) {
  const box = $('species'); box.innerHTML = '';
  for (const id of SPECIES_LIST) {
    const sp = SPECIES[id];
    const b = document.createElement('button'); b.className = 'sp'; b.dataset.sp = id;
    const cv = document.createElement('canvas'); cv.width = 360; cv.height = 168;
    b.appendChild(cv);
    b.insertAdjacentHTML('beforeend', '<b>' + sp.name + '</b><i>' + sp.sci + '</i><p>' + sp.pitch + '</p><small>' + sp.show + ' &middot; ' + sp.subName + '</small>');
    b.addEventListener('click', () => pickSpecies(id));
    box.appendChild(b);
    drawPortrait(cv, sp);
  }
  const cont = $('cont');
  const sv = savedSummary();
  if (sv && fromMenu !== 'fresh') {
    cont.innerHTML = '<span>Your <b>' + SPECIES[sv.sp].name.toLowerCase().replace(/s$/, '') + '</b> farm, day ' + (sv.day + 1) + ', ' + sv.workers + ' workers.</span><button class="big" id="bCont">Continue</button>';
    cont.classList.remove('hidden');
    $('bCont').onclick = () => { $('start').classList.add('hidden'); if (W.sp && W.sp.id === sv.sp && C.started) { showHud(); return; } if (loadGame()) showHud(); };
  } else cont.classList.add('hidden');
  if (fromMenu === true) cont.insertAdjacentHTML('beforeend', '');
  $('bStart').disabled = true; UI.pick = null;
  $('start').classList.remove('hidden');
  $('hud').classList.add('hidden');
}
function pickSpecies(id) {
  UI.pick = id;
  for (const b of document.querySelectorAll('.sp')) b.classList.toggle('on', b.dataset.sp === id);
  $('bStart').disabled = false;
  $('bStart').textContent = 'Start a ' + SPECIES[id].name.toLowerCase().replace(/s$/, '') + ' farm';
}
function beginFarm() {
  if (!UI.pick) return;
  if (savedSummary() && !confirm('Start a new farm? Your current farm will be replaced.')) return;
  startFarm(UI.pick, (Date.now() ^ (Math.random() * 1e9)) >>> 0);
  $('start').classList.add('hidden');
  showHud();
  toast('A queen and her first workers move in. <b>Drag</b> to look around, <b>pinch</b> to zoom.', 6000);
  setTimeout(() => toast('Feed them and keep the sand damp. Everything you catch them doing goes in the <b>Journal</b>.', 6000), 5000);
}
function showHud() { $('hud').classList.remove('hidden'); uiUpdate(true); markTools(); }
// a little ant drawn in 2D for each species card
function drawPortrait(cv, sp) {
  const x = cv.getContext('2d'), w = cv.width, h = cv.height;
  const g = x.createLinearGradient(0, 0, 0, h);
  const sub = { sand: ['#c9a982', '#9c7a55'], loam: ['#4a3324', '#2b1d14'], desert: ['#c47a48', '#8e4f2c'], wood: ['#c9925c', '#8a5a33'] }[sp.substrate];
  g.addColorStop(0, sub[0]); g.addColorStop(1, sub[1]);
  x.fillStyle = g; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) { x.fillStyle = 'rgba(' + (i % 2 ? '255,255,255' : '0,0,0') + ',' + (0.04 + Math.random() * 0.06) + ')'; x.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
  if (sp.substrate === 'wood') for (let y = 8; y < h; y += 14) { x.strokeStyle = 'rgba(90,50,20,.35)'; x.lineWidth = 3; x.beginPath(); for (let xx = 0; xx <= w; xx += 12) x.lineTo(xx, y + Math.sin(xx * 0.03 + y) * 3); x.stroke(); }
  // tunnel
  x.fillStyle = 'rgba(20,12,8,.75)';
  x.beginPath(); x.ellipse(w / 2, h * 0.62, w * 0.42, h * 0.2, 0, 0, TAU); x.fill();
  const col = (c) => 'rgb(' + c.map((v) => Math.round(Math.pow(v, 1 / 2.2) * 255)).join(',') + ')';
  const L = sp.castes.worker.len * 22, cx = w / 2, cy = h * 0.6;
  x.save(); x.translate(cx, cy);
  x.strokeStyle = col(sp.leg); x.lineWidth = 2.4; x.lineCap = 'round';
  for (const [hx, kx, fx] of [[0.12, 0.25, 0.32], [0, 0.02, 0.05], [-0.1, -0.22, -0.36]]) {
    x.beginPath(); x.moveTo(hx * L, 0); x.lineTo(kx * L, -L * 0.12); x.lineTo(fx * L, L * 0.13); x.stroke();
  }
  x.fillStyle = col(sp.gaster); x.beginPath(); x.ellipse(-L * 0.36, -L * 0.02, L * 0.17 * (sp.castes.worker.gas || 1), L * 0.12, -0.1, 0, TAU); x.fill();
  x.fillStyle = col(sp.body);
  x.beginPath(); x.ellipse(-L * 0.15, -L * 0.03, L * 0.05, L * 0.05, 0, 0, TAU); x.fill();
  x.beginPath(); x.ellipse(L * 0.04, -L * 0.04, L * 0.16, L * 0.065, -0.1, 0, TAU); x.fill();
  x.beginPath(); x.ellipse(L * 0.3, -L * 0.07, L * 0.11 * (sp.castes.worker.head || 1), L * 0.085, 0.1, 0, TAU); x.fill();
  x.strokeStyle = col(sp.leg); x.lineWidth = 2;
  x.beginPath(); x.moveTo(L * 0.36, -L * 0.13); x.lineTo(L * 0.42, -L * 0.27); x.lineTo(L * 0.56, -L * 0.2); x.stroke();
  x.fillStyle = '#080605'; x.beginPath(); x.ellipse(L * 0.32, -L * 0.09, L * 0.03 * (sp.castes.worker.eye || 1), L * 0.025, 0, 0, TAU); x.fill();
  x.fillStyle = 'rgba(255,255,255,.35)'; x.beginPath(); x.ellipse(L * 0.02, -L * 0.08, L * 0.07, L * 0.015, -0.1, 0, TAU); x.fill();
  x.restore();
}

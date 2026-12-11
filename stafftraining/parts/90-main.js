// ---------- main: settings, HUD, labels, menus, camera, loop, test API ----------
const SETTINGS = { quality: SAVE.get('quality', matchMedia('(pointer:coarse)').matches ? 1 : 2), sound: SAVE.get('sound', true), coat: SAVE.get('coat', 0), ctl: SAVE.get('ctl', 'free') };
const PROG = SAVE.get('prog', { unlocked: 1, grades: {} });
if (!PROG.grades) PROG.grades = {};
// Saves before 2026-12-06 counted unlocked lessons by position (6 Basic + the Advanced Course). Lessons 7-18 were inserted after Basic
// Training, so keep whatever was open by id instead: a lesson is open if it is the first, was open before, or the one before it was passed.
if (!PROG.v) { const old = LESSONS.filter(L => !L.story).map(L => L.id); PROG.open = old.slice(0, Math.max(1, PROG.unlocked || 1)); if (PROG.grades.bed) PROG.open.push(old[6]); PROG.v = 2; SAVE.set('prog', PROG); }
function isOpen(i) { const L = LESSONS[i]; return !!L && (i === 0 || PROG.all || !!PROG.grades[L.id] || (PROG.open || []).includes(L.id) || (i > 0 && !!PROG.grades[LESSONS[i - 1].id])); }
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const _txt = new Map();
function setText(el, s) { if (_txt.get(el) !== s) { _txt.set(el, s); el.textContent = s; } }
function setCls(el, c, on) { if (el.classList.contains(c) !== !!on) el.classList.toggle(c, !!on); }
let toastT = 0;
function toast(title, text) { const t = $('toast'); t.innerHTML = '<b>' + esc(title) + '</b>' + esc(text); t.style.display = 'block'; toastT = 5; }

// ---------- lesson flow ----------
function startLesson(i) {
  if (netBlocks()) return;
  G.li = i; LESSON = LESSONS[i]; setScene(LESSON.scene); CAT.carry = null; VIS_ID = 2; [G.boxAt.x, G.boxAt.z] = P(-0.3, 1.3); G.attempt = (G.attempt || 0) + 1; rnd = mulberry(977 + i * 131 + (TEST ? 0 : G.attempt * 17));
  resetHumans(); propsReset(); BOWL.food = 0;
  for (const k in DOORS) { const d = DOORS[k]; d.open = d.tgt = k === 'bed' ? 1 : 0; d.propped = false; d.keepClosed = false; d.hold = false; d.by = null; }
  G.time = 0; G.clock = LESSON.start; G.lamps = {}; for (const k of LESSON.lampsOn) G.lamps[k] = true; G.tvOn = false; G.laptop = 'call'; G.laptopOpen = true;
  G.narr = []; G.pops = []; G.later = []; G.canFinish = false; G.groomT = 0; G.meowN = 0; G.slow = 0; G.objFlash = 0; G.paused = false;
  G.stats = { incidents: 0, indignities: 0, meows: 0, knocks: 0, zooms: 0, trips: 0, traps: 0 }; hackReset();
  LESSON.setup(); if (CAT.mode === 'free' && CAT.y < 0.1 && !navFree(CAT.x, CAT.z)) [CAT.x, CAT.z] = navNearestFree(CAT.x, CAT.z);   // never start inside a piece of furniture
  CAT.coat = SETTINGS.coat; G.tod = LESSON.tod(G.clock); buildChips();
  G.phase = 'play'; for (const id of ['menu', 'brief', 'pause', 'report']) $(id).classList.add('hidden'); $('hud').classList.remove('hidden');
  setText($('lessonTitle'), (i + 1) + '. ' + LESSON.title); _objKey = ''; AU.startMusic(); camSnap(); netStart(i);
}
function showBrief(i) {
  if (netBlocks()) return;
  i = clamp(i | 0, 0, LESSONS.length - 1); const L = LESSONS[i]; G.li = i; AU.init();
  $('bNum').textContent = 'LESSON ' + (i + 1) + ' OF ' + LESSONS.length; $('bTitle').textContent = L.title; $('bRule').textContent = L.rule;
  $('bTips').innerHTML = L.tips.map(t => '<li>' + esc(t) + '</li>').join('');
  // objectives are built in setup(); peek at them without starting
  const keep = LESSON; LESSON = L; setScene(L.scene); resetHumans(); L.setup(); $('bObj').innerHTML = L.obj.map(o => '<li>' + esc(o.text) + (o.of ? ' (' + o.of + ')' : '') + '</li>').join('') + L.extra.map(e => '<li class="miss">Extra credit: ' + esc(e.text) + '</li>').join(''); LESSON = keep; G.narr = []; menuScene();
  $('bBegin').textContent = 'BEGIN LESSON'; $('bBegin').onclick = () => startLesson(i);
  for (const id of ['menu', 'report', 'pause', 'hud']) $(id).classList.add('hidden'); $('brief').classList.remove('hidden'); G.phase = 'brief';
}
function showMenu() {
  if (NET.role) netQuit();
  G.phase = 'menu'; for (const id of ['brief', 'pause', 'report', 'hud']) $(id).classList.add('hidden'); $('menu').classList.remove('hidden'); AU.stopMusic(); menuScene(); buildMenu();
}
function menuScene() {
  LESSON = LESSONS[2]; setScene(LESSON.scene); CAT.carry = null; resetHumans(); propsReset(); for (const k in DOORS) { DOORS[k].open = DOORS[k].tgt = k === 'front' ? 0 : 1; DOORS[k].propped = false; }
  placeHuman(HUM[0], { spot: 'chair', kind: 'seat', pose: 'type' }); placeHuman(HUM[1], { spot: 'sofaD', kind: 'seat', pose: 'read', carry: 'book' });
  catReset(...P(-3.2, 2.0), 0.6, 0.42); catSit('loaf', null); CAT.pose.loaf = 1; CAT.coat = SETTINGS.coat; G.clock = 600; G.tod = TOD.day; G.lamps = {}; G.tvOn = false; G.laptopOpen = true; G.narr = []; G.pops = []; BOWL.food = 1;
}
function gradeRank(g) { return ['', 'C', 'B', 'A', 'A+'].indexOf(g || ''); }
function finishLesson(win, why) {
  if (G.phase !== 'play') return; netEnd(win, why); G.phase = 'report'; const L = LESSON;
  if (win) L.finishExtras();
  const ex = L.extra.filter(e => e.done).length, pat = (HUM[0].patience + HUM[1].patience) / 2;
  let grade = '';
  if (win) {
    const score = 62 + ex * 10 + CAT.dignity / 100 * 4 + pat / 100 * 4 - G.stats.incidents * 4; grade = score >= 96 ? 'A+' : score >= 86 ? 'A' : score >= 76 ? 'B' : 'C';
    if (LESSONS[G.li + 1] && !(PROG.open || []).includes(LESSONS[G.li + 1].id)) (PROG.open = PROG.open || []).push(LESSONS[G.li + 1].id); if (gradeRank(grade) > gradeRank(PROG.grades[L.id])) PROG.grades[L.id] = grade; SAVE.set('prog', PROG);
    const tr = SAVE.get('train', {}), a = tr[L.train] || [0, 0]; for (const h of HUM) if (h.stats.caves + h.stats.fetch + h.stats.doors > 0) a[h.id] = Math.min(1, a[h.id] + 0.5); tr[L.train] = a; SAVE.set('train', tr);
  }
  G.result = { win, grade, why };
  $('rTitle').textContent = 'LESSON ' + (G.li + 1) + ': ' + L.title;
  const st = $('stamp'); st.textContent = win ? grade : 'SEE ME'; st.className = win ? '' : 'fail';
  $('rText').textContent = win ? L.winText : why === 'dignity' ? 'You ran out of dignity. You will be under the bed until tomorrow, thinking about nothing.' : L.failMsg ? L.failMsg() : L.failText;
  $('rObj').innerHTML = L.obj.map(o => '<li class="' + (o.done ? 'done' : 'miss') + '">' + esc(o.text) + (o.of ? ' (' + (o.n || 0) + '/' + o.of + ')' : '') + '</li>').join('');
  $('rExtra').innerHTML = L.extra.map(e => '<li class="' + (e.done ? 'done' : 'miss') + '">' + esc(e.text) + '</li>').join('');
  $('rStaff').innerHTML = HUM.map(h => '<div><b>' + h.name.toUpperCase() + ' (' + h.look.nick + ').</b> ' + esc(evalStaff(h)) + '</div>').join('');
  $('rStats').textContent = 'Meows ' + G.stats.meows + '  ·  Things knocked ' + G.stats.knocks + '  ·  Zoomies ' + G.stats.zooms + (G.stats.pukes ? '  ·  Hairballs ' + G.stats.pukes : '') + (G.stats.notes ? '  ·  Piano notes ' + G.stats.notes : '') + '  ·  Staff meltdowns ' + G.stats.incidents + '  ·  Dignity ' + Math.round(CAT.dignity) + '%';
  const ci = CHAPTER_END.indexOf(G.li), last = ci >= 0 || G.li === LESSONS.length - 1; $('rNext').classList.toggle('hidden', !win); $('rNext').textContent = last ? 'GRADUATE' : 'NEXT LESSON';
  $('rNext').onclick = () => last ? showDiploma(ci >= 0 ? ci : 'master') : showBrief(G.li + 1);
  $('hud').classList.add('hidden'); $('report').classList.remove('hidden'); AU.stopMusic(); if (win) AU.win(); else AU.lose();
}
function evalStaff(h) {
  const s = h.stats, out = [];
  if (s.caves > 0) out.push(pick(['Gave in on request.', 'Folded under pressure. Promising.', 'Complied. Eventually.']));
  if (s.fetch > 0) out.push('Fetched ' + s.fetch + (s.fetch === 1 ? ' item.' : ' items.') + (s.fetch > 2 ? ' Excellent retrieval drive.' : ''));
  if (s.doors > 0) out.push('Held ' + s.doors + ' door' + (s.doors > 1 ? 's' : '') + ' for nobody.');
  if (s.incidents > 0) out.push('Lost composure ' + s.incidents + (s.incidents > 1 ? ' times' : ' time') + '. Needs firmer handling.');
  if (!out.length) out.push(pick(['Contributed nothing. Typical.', 'Slept through most of it. Enviable.', 'Present. Barely.']));
  out.push(h.patience > 75 ? 'Mood: suspiciously cheerful.' : h.patience > 40 ? 'Mood: frayed but functional.' : 'Mood: one meow from the edge.');
  return out.join(' ');
}
function showDiploma(which) {
  const master = which === 'master', ch = master ? null : CHAPTERS[which], next = master ? -1 : CHAPTER_END[which] + 1;
  $('report').classList.add('hidden'); $('brief').classList.remove('hidden'); G.phase = 'brief'; menuScene();
  $('bNum').textContent = master ? 'CERTIFICATE OF ADVANCED STAFF MASTERY' : ch.cert; $('bTitle').textContent = 'MARCUS & DANA';
  $('bRule').textContent = (master ? 'have survived all fifty lessons of the Advanced Course and are hereby declared Fully Trained. They are not to be told this.' : ch.line) + ' Signed, with one inky paw, MANAGEMENT.';
  $('bTips').innerHTML = (master ? ['Breakfast is at 3 AM, and they set the alarm themselves.', 'Every door in the house is open.', 'They fetch before things land.', 'The bed is 80% yours, and they thank you for the other 20.'] : ch.tips).map(t => '<li>' + t + '</li>').join('');
  if (master || next >= LESSONS.length) { $('bObj').innerHTML = '<li class="done">Advanced Course complete. Nothing left to teach them.</li>'; $('bBegin').textContent = 'BACK TO THE MANUAL'; $('bBegin').onclick = showMenu; return; }
  const nc = CHAPTERS[which + 1];
  $('bObj').innerHTML = nc ? '<li>Next chapter: ' + nc.title + '.</li>' : '<li>Next: the Advanced Course. Fifty lessons, tougher staff every time.</li>';
  $('bBegin').textContent = nc ? 'START ' + nc.title : 'START THE ADVANCED COURSE'; $('bBegin').onclick = () => showBrief(next);
}
function togglePause() {
  if (G.phase !== 'play') return; G.paused = !G.paused; $('pause').classList.toggle('hidden', !G.paused); if (G.paused) unlockMouse();
  if (G.paused) { $('pRule').textContent = LESSON.rule; $('pTips').innerHTML = LESSON.tips.map(t => '<li>' + esc(t) + '</li>').join('') + LESSON.extra.map(e => '<li><i>Extra credit' + (e.done ? ' (done)' : '') + ': ' + esc(e.text) + '</i></li>').join(''); syncButtons(); }
}
const HOW_CLASSIC = '<b>MOVE</b> W/S walk, A/D turn. Or click a spot and the cat walks there; click furniture to jump onto it. On a phone, use the joystick in the bottom-left corner: push up to walk, lean it left or right to curve, pull it back to turn around. Drag anywhere else to peek around.<br><b>JUMP</b> (Space) hops onto whatever is in front of you. At the edge of furniture, keep pushing to hop down.<br><b>MEOW</b> (Q) gets louder if you repeat it. <b>ZOOM</b> (Shift) is zoomies.<br><b>HAIRBALL</b> (hold H) starts the hacking, and everyone drops what they are doing to watch. Let go in time. Hold it too long and it comes up for real: no dignity, no patience, and somebody has to clean it.<br>The <b>PIANO</b> by the desk plays when you walk on the keys. It is noise, and noise gets results.<br><b>MISCHIEF</b> (E) and <b>CHARM</b> (F) change with what is nearby. The buttons always say what they will do.<br><br>Each staff member has three bars. <b>PATIENCE</b> is their mood. Above 75 % (green) they let you on the counters, fetch what you knock down, and welcome a lap or a leg rub. From 45 to 75 % (gold) they walk over, warn you and lift you down, and knocks cost more. Under 45 % (red) mischief they see gets you sprayed, which means zoomies and lost dignity. Mischief, loud meowing, breaking things and hairballs they have to clean all cost patience. Charm wins it back.<br><b>RESOLVE</b> is their will to say no. Empty it and they give in. A single meow, a slow blink, showing your belly and up to 8 seconds of staring all wear it down, and so do leg rubs and laps while they are in a good mood. Try a lap when they are not and you get pushed off.<br><b>GUILT</b> multiplies every cute move. It grows a little with a slow blink or a single meow, when you hide for more than 15 seconds, and when you stare at an empty food bowl for more than 10 seconds. Run out of dignity and you lose.';
const HOW_FREE = HOW_CLASSIC.replace(/<b>MOVE<\/b>.*?(?=<b>)/, '<b>MOVE</b> Click the game to look around with the mouse (Esc lets go). W, A, S and D move the way the camera faces, and the cat turns to go there. On a phone, the joystick in the bottom-left corner moves the same way; drag anywhere else to look around. A gamepad\'s right stick looks. Prefer tank controls and click-to-walk? Switch CONTROLS to CLASSIC in Settings. ');
function syncButtons() { document.body.classList.toggle('free', FREE()); for (const id of ['ctlBtn', 'pCtl']) $(id).textContent = 'CONTROLS: ' + (FREE() ? 'FREE LOOK' : 'CLASSIC'); for (const id of ['sndBtn', 'pSnd']) $(id).textContent = 'SOUND: ' + (SETTINGS.sound ? 'ON' : 'OFF'); for (const id of ['qBtn', 'pQ']) $(id).textContent = 'QUALITY: ' + QUALITY[SETTINGS.quality].name; }
// the manual's front page fits one screen: CONTINUE, chapter tabs, one page of lessons (swipe or arrows), and a dock of sheets
const MENU = { tab: -1, page: 0 };
const ADV_PER = 20;
function menuTabs() { const t = CHAPTERS.map((ch, c) => ({ name: ch.title.replace(' TRAINING', '').replace(' LIFE', ''), from: c ? CHAPTER_END[c - 1] + 1 : 0, to: CHAPTER_END[c] })); t.push({ name: 'ADVANCED', from: ADV_START, to: LESSONS.length - 1, adv: true }); return t; }
function menuNext() { for (let i = 0; i < LESSONS.length; i++) if (isOpen(i) && !PROG.grades[LESSONS[i].id]) return i; let last = 0; for (let i = 0; i < LESSONS.length; i++) if (isOpen(i)) last = i; return last; }
function menuPages(T) { return T.adv ? Math.ceil((T.to - T.from + 1) / ADV_PER) : 1; }
function buildMenu() {
  const tabs = menuTabs(), next = menuNext();
  if (MENU.tab < 0) { MENU.tab = tabs.findIndex(t => next >= t.from && next <= t.to); MENU.page = tabs[MENU.tab].adv ? Math.floor((next - tabs[MENU.tab].from) / ADV_PER) : 0; }
  const T = tabs[MENU.tab], np = menuPages(T); MENU.page = clamp(MENU.page, 0, np - 1);
  const anyDone = LESSONS.some(L => PROG.grades[L.id]);
  $('contBtn').querySelector('.k').textContent = (anyDone || next ? 'CONTINUE' : 'START') + ' · LESSON ' + (next + 1);
  $('contBtn').querySelector('.t').textContent = LESSONS[next].title; $('contBtn').onclick = () => showBrief(next);
  $('chTabs').innerHTML = tabs.map((t, k) => { const n = t.to - t.from + 1, d = LESSONS.slice(t.from, t.to + 1).filter(L => PROG.grades[L.id]).length, open = isOpen(t.from);
    return '<button role="tab" data-k="' + k + '" class="' + (k === MENU.tab ? 'on' : '') + (open ? '' : ' locked') + '">' + t.name + '<small>' + (open ? d + '/' + n : '&#128274;') + '</small></button>'; }).join('');
  for (const b of $('chTabs').children) b.onclick = () => { MENU.tab = +b.dataset.k; MENU.page = 0; buildMenu(); };
  const ids = []; for (let i = T.from; i <= T.to; i++) ids.push(i);
  const show = T.adv ? ids.slice(MENU.page * ADV_PER, MENU.page * ADV_PER + ADV_PER) : ids;
  const card = i => { const L = LESSONS[i], open = isOpen(i), g = PROG.grades[L.id];
    return '<button data-i="' + i + '" title="' + esc(L.title) + '" class="' + (T.adv ? 'tile' : 'card') + (open ? '' : ' locked') + (g ? ' done' : '') + (i === next ? ' next' : '') + '"><span class="n">' + (i + 1) + '</span>' + (T.adv ? '' : '<span class="t">' + esc(L.title) + '</span>') + (g ? '<span class="g">' + g + '</span>' : open ? '' : '<span class="lk">&#128274;</span>') + '</button>'; };
  $('toc').className = 'toc ' + (T.adv ? 'grid' : 'cards' + (show.length <= 3 ? ' few' : ''));
  $('toc').innerHTML = show.map(card).join('') + (T.adv ? '' : '<div class="chNote">' + esc(CHAPTERS[MENU.tab].title) + ' · ' + (T.to - T.from + 1) + ' lessons</div>');
  for (const b of $('toc').querySelectorAll('button[data-i]')) b.onclick = () => { if (Date.now() - (MENU.swiped || 0) < 350) return; const i = +b.dataset.i; if (isOpen(i)) showBrief(i); else toast('LOCKED', 'Pass lesson ' + i + ' to open this one.'); };
  $('pager').classList.toggle('hidden', np < 2);
  $('pgDots').innerHTML = Array.from({ length: np }, (_, k) => '<i class="' + (k === MENU.page ? 'on' : '') + '"></i>').join('');
  const hex = a => '#' + a.slice(0, 3).map(v => ('0' + Math.round(v * 255).toString(16)).slice(-2)).join('');
  $('coats').innerHTML = COATS.map((c, i) => '<button data-i="' + i + '" title="' + c.name + '" class="' + (i === SETTINGS.coat ? 'on' : '') + '" style="background:' + hex(c.body) + '"><i style="background:' + hex(c.chest) + '"></i></button>').join('');
  for (const b of $('coats').children) b.onclick = () => { SETTINGS.coat = +b.dataset.i; SAVE.set('coat', SETTINGS.coat); CAT.coat = SETTINGS.coat; buildMenu(); };
  const co = COATS[SETTINGS.coat]; $('catSw').style.background = 'linear-gradient(180deg,' + hex(co.body) + ' 58%,' + hex(co.chest) + ' 58%)'; $('coatName').textContent = co.name;
  $('unlockBtn').classList.toggle('hidden', !!PROG.all); syncButtons();
}
function menuFlip(d) {   // swipe or arrow: the next page of the Advanced Course, else the next chapter
  const tabs = menuTabs(), np = menuPages(tabs[MENU.tab]);
  if (MENU.page + d >= 0 && MENU.page + d < np) MENU.page += d;
  else { const t = MENU.tab + d; if (t < 0 || t >= tabs.length) return; MENU.tab = t; MENU.page = d > 0 ? 0 : menuPages(tabs[t]) - 1; }
  buildMenu(); const el = $('toc'); el.classList.remove('in-l', 'in-r'); void el.offsetWidth; el.classList.add(d > 0 ? 'in-r' : 'in-l');
}
function openSheet(id) { for (const s of ['sheetCat', 'net', 'sheetSet']) $(s).classList.toggle('hidden', s !== id || !$(s).classList.contains('hidden')); }
{
  $('pgPrev').onclick = () => menuFlip(-1); $('pgNext').onclick = () => menuFlip(1);
  $('catBtn').onclick = () => openSheet('sheetCat'); $('setBtn').onclick = () => openSheet('sheetSet');
  for (const b of document.querySelectorAll('[data-close]')) b.onclick = () => b.closest('.sheet').classList.add('hidden');
  // a tap anywhere outside an open sheet closes it (the dock buttons switch sheets instead)
  $('menu').addEventListener('pointerdown', e => { if (e.target.closest('.sheet') || e.target.closest('.dock')) return; for (const s of document.querySelectorAll('#menu .sheet')) s.classList.add('hidden'); }, true);
  let sx = 0, sy = 0, down = false; const toc = $('toc');
  toc.addEventListener('pointerdown', e => { down = true; sx = e.clientX; sy = e.clientY; });
  addEventListener('pointerup', e => { if (!down) return; down = false; const dx = e.clientX - sx, dy = e.clientY - sy; if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.3) { MENU.swiped = Date.now(); menuFlip(dx < 0 ? 1 : -1); } });
  addEventListener('keydown', e => { if (G.phase !== 'menu' || e.target.tagName === 'INPUT') return; if (e.key === 'ArrowRight') menuFlip(1); else if (e.key === 'ArrowLeft') menuFlip(-1); else if (e.key === 'Enter') $('contBtn').click(); });
}
{
  const snd = () => { SETTINGS.sound = !SETTINGS.sound; SAVE.set('sound', SETTINGS.sound); AU.init(); AU.setOn(SETTINGS.sound); syncButtons(); };
  const q = () => { SETTINGS.quality = (SETTINGS.quality + 1) % QUALITY.length; SAVE.set('quality', SETTINGS.quality); syncButtons(); };
  const ctl = () => { SETTINGS.ctl = FREE() ? 'classic' : 'free'; SAVE.set('ctl', SETTINGS.ctl); if (!FREE()) unlockMouse(); IN.dir = null; syncButtons(); setHow(); };
  $('ctlBtn').onclick = ctl; $('pCtl').onclick = ctl;
  $('sndBtn').onclick = snd; $('pSnd').onclick = snd; $('qBtn').onclick = q; $('pQ').onclick = q;
  $('unlockBtn').onclick = () => { PROG.all = true; SAVE.set('prog', PROG); buildMenu(); };
  const setHow = () => { $('how').innerHTML = (FREE() ? HOW_FREE : HOW_CLASSIC); }; setHow();
  $('bBack').onclick = showMenu; $('pauseBtn').onclick = togglePause; $('pResume').onclick = togglePause;
  $('pRestart').onclick = () => startLesson(G.li); $('pQuit').onclick = showMenu; $('rRetry').onclick = () => startLesson(G.li); $('rMenu').onclick = showMenu;
  $('finishBtn').onclick = () => { if (!G.canFinish) return; if (NET.role === 'guest') netAct('finish'); else finishLesson(true, 'done'); };
  netInit();
}
function buildChips() {
  $('staff').innerHTML = [0, 1].map(i => '<div class="chip" id="chip' + i + '"><div class="hd"><b>' + LOOKS[i].name.toUpperCase() + '</b><span class="st"></span></div><div class="ln"><span>PATIENCE</span><div class="bar b1"><i></i></div></div><div class="ln"><span class="l2">RESOLVE</span><div class="bar b2"><i></i></div></div><div class="ln"><span>GUILT</span><div class="bar b3"><i></i></div></div></div>').join('')
    + VIS.filter(v => !v.noChip).map(v => '<div class="chip vchip" id="chip' + v.id + '"><div class="hd"><b>' + v.name.toUpperCase() + '</b><span class="st"></span></div><div class="ln"><span class="l1">PATIENCE</span><div class="bar b1"><i></i></div></div></div>').join('');
  ensureLabels(2 + VIS.length);
}

// ---------- HUD ----------
const LBL = { bub: [], zz: [], pops: [] };
function ensureLabels(n) { const root = $('labels'); while (LBL.bub.length < n) { const b = document.createElement('div'); b.className = 'bub'; b.style.display = 'none'; root.appendChild(b); LBL.bub.push(b); const z = document.createElement('div'); z.className = 'zz'; z.textContent = 'z Z z'; z.style.display = 'none'; root.appendChild(z); LBL.zz.push(z); } }
{ const root = $('labels'); ensureLabels(2);
  for (let i = 0; i < 12; i++) { const p = document.createElement('div'); p.className = 'pop'; p.style.display = 'none'; root.appendChild(p); LBL.pops.push(p); } }
let _objKey = '';
const _pr = [0, 0, 0];
function staffStatus(h) {
  if (LESSON && LESSON.staffStatus) { const s = LESSON.staffStatus(h); if (s) return s; }
  if (h.pinned) return 'PINNED'; if (h.pillow > 0) return 'under a pillow';
  const m = { sleep: 'asleep', awakeBed: 'pretending to sleep', settle: 'trying to sleep', resettle: 'trying to sleep', feed: 'feeding you', fetch: 'fetching', spray: 'ARMED', carry: 'removing you', door: 'on door duty', talk: 'comparing notes', shower: 'in the shower', work: 'working', read: 'reading', tv: 'watching TV', cook: 'cooking', pet: 'petting you', remove: 'removing you', couch: 'on the couch', bedread: 'reading in bed', phone: 'on the phone' };
  if (!h.awake) return 'asleep'; if (m[h.planName]) return m[h.planName];
  return ({ type: 'working', phone: 'on the phone', cook: 'making coffee', reach: 'busy', reachHi: 'getting dressed', sip: 'drinking coffee' })[h.pose] || (h.moving ? 'walking' : 'around');
}
function hudUpdate(dt) {
  const W = innerWidth, Hh = innerHeight, play = G.phase === 'play';
  // world labels
  for (let i = 2 + VIS.length; i < LBL.bub.length; i++) { LBL.bub[i].style.display = 'none'; LBL.zz[i].style.display = 'none'; }
  for (const h of HUM.concat(VIS)) {
    const b = LBL.bub[h.id], z = LBL.zz[h.id], hd = humanHead(h); if (!b) continue;
    if (h.bubble && (play || G.phase === 'report') && !h.hidden) {
      if (b._t !== h.bubble.text) { b._t = h.bubble.text; b.innerHTML = '<b>' + h.name.toUpperCase() + '</b>' + esc(h.bubble.text); }
      let ok = project(hd[0], hd[1] + 0.3, hd[2], _pr), x = _pr[0], y = _pr[1];
      const off = !ok || x < 40 || x > W - 40 || y < 150 || y > Hh - 150;
      if (!ok) { x = W * (h.id ? 0.7 : 0.3); y = 190; }
      b.style.display = 'block'; b.style.left = clamp(x, 110, W - 110) + 'px'; b.style.top = clamp(y, 215, Hh - 230) + 'px'; setCls(b, 'off', off);
    } else if (b.style.display !== 'none') { b.style.display = 'none'; b._t = ''; }
    if (!h.awake && play && h.zz <= 0 && project(hd[0], hd[1] + 0.25, hd[2], _pr) && _pr[2] < 9 && losClear(CAM.pos[0], CAM.pos[2], hd[0], hd[2])) { z.style.display = 'block'; z.style.left = _pr[0] + 'px'; z.style.top = _pr[1] + 'px'; } else if (z.style.display !== 'none') z.style.display = 'none';
  }
  for (let i = 0; i < LBL.pops.length; i++) {
    const el = LBL.pops[i], p = G.pops[i];
    if (p && project(p.x, p.y + (1.5 - p.t) * 0.35, p.z, _pr)) { if (el._p !== p) { el._p = p; el.textContent = p.text; el.className = 'pop ' + p.cls; } el.style.display = 'block'; el.style.left = _pr[0] + 'px'; el.style.top = _pr[1] + 'px'; el.style.opacity = clamp(p.t * 2, 0, 1); }
    else if (el.style.display !== 'none') { el.style.display = 'none'; el._p = null; }
  }
  if (toastT > 0) { toastT -= dt; if (toastT <= 0) $('toast').style.display = 'none'; }
  if (!play) return;
  setText($('clock'), fmtClock(G.clock)); setCls($('clock'), 'late', LESSON.end - G.clock < 15);
  $('digBar').style.width = CAT.dignity + '%';
  for (const h of HUM) {
    const c = $('chip' + h.id), st = c.querySelector('.st'), b1 = c.querySelector('.b1 i'), b2 = c.querySelector('.b2 i'), b3 = c.querySelector('.b3 i'), l2 = c.querySelector('.l2');
    // patience (ticks at 45 and 75 %), resolve (sleep while asleep; full and faded while nothing is being asked), guilt
    setText(st, staffStatus(h)); b1.style.width = clamp(h.patience, 0, 100) + '%'; b1.style.background = h.patience > PAT_HI ? 'var(--green)' : h.patience >= PAT_LO ? 'var(--gold)' : 'var(--red)';
    const mode = !h.awake ? 'sleep' : h.demand ? 'res' : 'idle';
    setText(l2, mode === 'sleep' ? 'SLEEP' : 'RESOLVE'); b2.style.width = (mode === 'sleep' ? h.sleep : mode === 'res' ? h.demand.will / h.demand.max * 100 : 100) + '%'; b3.style.width = clamp(h.guilt, 0, 100) + '%';
    setCls(c, 'sleep', mode === 'sleep'); setCls(c, 'idle', mode === 'idle'); setCls(c, 'hot', h.awake && h.patience < 22);
  }
  for (const v of VIS) { const c = $('chip' + v.id); if (!c) continue; const m = LESSON.visChip ? LESSON.visChip(v) : { label: 'PATIENCE', val: v.patience, status: '' };
    setText(c.querySelector('.st'), m.status || (v.awake ? (v.moving ? 'walking' : 'around') : 'asleep')); setText(c.querySelector('.l1'), m.label); const b = c.querySelector('.b1 i'); b.style.width = clamp(m.val, 0, 100) + '%'; b.style.background = m.color || 'var(--blue)'; }
  const L = LESSON, key = L.obj.map(o => (o.done ? 1 : 0) + ':' + (o.n || 0)).join() + '|' + L.extra.map(e => e.done ? 1 : 0).join() + '|' + L.status();
  if (key !== _objKey) {
    _objKey = key; const s = L.status();
    $('objList').innerHTML = L.obj.map(o => '<div class="' + (o.done ? 'done' : '') + '">' + esc(o.text) + (o.of ? ' ' + (o.n || 0) + '/' + o.of : '') + '</div>').join('') + L.extra.map(e => '<div class="x ' + (e.done ? 'done' : '') + '">' + esc(e.text) + '</div>').join('') + '<div class="xs">Extra credit ' + L.extra.filter(e => e.done).length + '/' + L.extra.length + '</div>' + (s ? '<div class="stat">' + esc(s) + '</div>' : '');
  }
  if (G.objFlash > 0) { G.objFlash -= dt; } setCls($('objs'), 'flash', G.objFlash > 0);
  setCls($('finishBtn'), 'hidden', !G.canFinish);
  const bm = $('bMis'), bc = $('bCharm'); setText(bm.querySelector('span'), CTX.mis ? CTX.mis.label : '...'); setCls(bm, 'off', !CTX.mis || catBusy()); setText(bc.querySelector('span'), CTX.charm ? CTX.charm.label : '...'); setCls(bc, 'off', !CTX.charm || catBusy());
  setCls($('bZoom'), 'cd', CAT.zoomCd > 0);
  { const b = $('bHack'), k = G.hack ? clamp(G.hack.t / HACK.max, 0, 1) : 0; b.style.setProperty('--k', k.toFixed(3)); b.style.setProperty('--hc', k < 0.55 ? '#8fd17f' : k < 0.8 ? '#f0b43c' : '#e5533d'); setCls(b, 'cd', !G.hack && (G.hackCd > 0 || !hackCan())); setCls(b, 'on', !!G.hack); }
  netHud();
  const nk = G.narr.map(n => n.text).join('\n'); if ($('narr')._k !== nk) { $('narr')._k = nk; $('narr').innerHTML = G.narr.slice(0, 2).map(n => '<div>' + esc(n.text) + '</div>').join(''); }
}

// ---------- camera ----------
const CAMS = { h: 0, p: 0, lk: [0, 0, 0, 0], snap: true, off: 0, offS: 0 };
function camSnap() { CAMS.snap = true; CAMS.h = CAT.h; }
function camUpdate(dt) {
  if (G.phase === 'menu' || G.phase === 'brief') {
    const t = performance.now() / 1000 * (TEST ? 0 : 1), a = 0.55 + Math.sin(t * 0.07) * 0.5, wide = innerWidth > innerHeight;
    const kx = (APT.x1 - APT.x0) / hk(12), kz = (APT.z1 - APT.z0) / hk(9), k = Math.max(kx, kz);   // frame the whole apartment, whatever its size
    CAM.pos = [hk(Math.sin(a) * (wide ? 7.5 : 10) * k + (wide ? -5.5 * kx : 0)), (wide ? 11.5 : 12.5) * HK * k, hk(Math.cos(a) * (wide ? 11 : 13) * k)]; CAM.tgt = [hk(wide ? -5.2 * kx : 0), 0.2, hk(0.6)]; return;
  }
  // a hidden cat is inside furniture: frame the hiding place from its entrance instead
  const c = CAT.mode === 'hidden' && CAT.hideAt ? Object.assign({}, CAT, CAT.hideAt) : CAT, port = innerHeight > innerWidth * 1.1;
  // the view always swings round behind the cat (a touch drag elsewhere holds it off while the finger is down: a peek)
  if (IN.look && (G.phase !== 'play' || performance.now() - IN.look.t > 2500)) IN.look = null;   // a stuck peek never freezes the view
  let follow = IN.look && IN.look.on ? 0 : c.mode === 'held' ? 2 : 5.5;
  if (FREE()) {
    // free look: mouse, touch drag and right stick turn the view through two cascaded low-pass stages (smooth even when the
    // input arrives in uneven bursts). The view only swings back behind the cat on the touch stick, when nobody has looked lately.
    const L = CAMS.lk, kq = 1 - Math.exp(-dt * 30); L[0] += IN.lookX; L[1] += IN.lookY; IN.lookX = IN.lookY = 0;
    const ax = L[0] * kq, ay = L[1] * kq; L[0] -= ax; L[1] -= ay; L[2] += ax; L[3] += ay;
    const lx = L[2] * kq, ly = L[3] * kq; L[2] -= lx; L[3] -= ly;
    CAMS.h -= lx * 0.0036; CAMS.p = clamp(CAMS.p + ly * 0.0028, -0.32, 0.75);
    follow = IN.joy.id !== null && IN.touch && G.time - IN.lastLook > 1.5 && CAT.speed > 0.6 ? 1.2 : 0;
    if (CAMS.snap) CAMS.p = 0;
  }
  CAMS.h += angWrap(c.h - CAMS.h) * (CAMS.snap && !FREE() ? 1 : CAMS.snap ? 1 : 1 - Math.exp(-follow * dt));
  // under a table: drop the view below the top so the cat stays in sight
  const over = FURN.find(f => f.base > c.y + 0.3 && f.base < c.y + 1.2 && c.x > f.x0 && c.x < f.x1 && c.z > f.z0 && c.z < f.z1);
  let dist = (port ? 2.35 : 2.05) * (over ? 0.8 : 1), hgt = over ? Math.max(0.2, over.base - 0.16 - c.y) : port ? 1.2 : 1.02;
  if (!over && CAMS.p) { const r = hyp(dist, hgt), e = clamp(Math.atan2(hgt, dist) + CAMS.p, 0.06, 1.25); dist = r * Math.cos(e); hgt = r * Math.sin(e); }   // free look: tilt the view
  const skip = supportAt(c.x, c.z, c.y + 0.05).f, ox = c.x, oy = c.y + 0.42, oz = c.z;
  const clear = a => camRay(ox, oy, oz, c.x - Math.sin(a) * dist, c.y + hgt, c.z - Math.cos(a) * dist, skip);
  // when the view from behind is blocked (back against a wall), swing round to the clearest side
  let bo = 0, bs = -9; const k0 = clear(CAMS.h);
  if (k0 < (over ? 0.7 : CAMS.off === 0 ? 0.3 : 0.42)) for (const o of [0, 0.7, -0.7, 1.4, -1.4, 2.1, -2.1]) { const sc = Math.min(o === 0 ? k0 : clear(CAMS.h + o), 0.85) - Math.abs(o) * 0.05 + (o === CAMS.off ? 0.1 : 0); if (sc > bs) { bs = sc; bo = o; } }
  CAMS.off = bo; CAMS.offS = CAMS.snap ? bo : damp(CAMS.offS || 0, bo, 4.5, dt);
  const ca = CAMS.h + CAMS.offS, fx = Math.sin(CAMS.h), fz = Math.cos(CAMS.h);
  const tx = c.x + fx * 0.5 * Math.cos(CAMS.offS), ty = c.y + (over ? Math.min(0.44, hgt * 0.6) : 0.44) + (c.mode === 'held' ? 0.5 : 0), tz = c.z + fz * 0.5 * Math.cos(CAMS.offS);
  let px = c.x - Math.sin(ca) * dist, py = c.y + hgt, pz = c.z - Math.cos(ca) * dist;
  const k = clear(ca);
  if (k < 1) { const kk = Math.max(0.16, k - 0.07); px = ox + (px - ox) * kk; pz = oz + (pz - oz) * kk; py = oy + (py - oy) * kk + (1 - kk) * 0.45; }
  py = Math.min(py, over ? over.base - 0.08 : APT.H - 0.12);
  const s = CAMS.snap ? 1 : 1 - Math.exp(-9 * dt); CAMS.snap = false;
  CAM.pos = [lerp(CAM.pos[0], px, s), lerp(CAM.pos[1], py, s), lerp(CAM.pos[2], pz, s)]; CAM.tgt = [lerp(CAM.tgt[0], tx, s), lerp(CAM.tgt[1], ty, s), lerp(CAM.tgt[2], tz, s)];
  // the smoothed camera can swing through a wall or a wardrobe on its way round: never leave it behind something
  const kc = camRay(ox, oy, oz, CAM.pos[0], CAM.pos[1], CAM.pos[2], skip);
  if (kc < 1) { const kk = Math.max(0.16, kc - 0.07); CAM.pos = [ox + (CAM.pos[0] - ox) * kk, oy + (CAM.pos[1] - oy) * kk + (1 - kk) * 0.3, oz + (CAM.pos[2] - oz) * kk]; }
}

// ---------- per-frame scene ----------
function buildScene() {
  for (const p of PRIMS) { SET.dyn[p].clear(); SET.dynN[p].clear(); SET.glass[p].clear(); }
  PARENT = null; msp = 0;
  const tod = G.tod || TOD.day;
  TGT = SET.dynN; drawWindows(tod);
  pushPlan();   // hand-placed world details below are in plan coordinates
  if (CAM.pos[1] < APT.H - 0.05) stretchBox(WX(-6) - 0.15, APT.H, WZ(-4.5) - 0.15, WX(6) + 0.15, APT.H + 0.1, WZ(4.5) + 0.15, C('#f4efe4'));
  put('quad', -4.4, 0.95, -0.365, 0, 0, 0, 1.14, 0.68, 1, G.tvOn ? C('#ffffff', 0.85) : C('#15171c'), G.tvOn ? ATLAS.rects.tvon : undefined);
  popXf(); TGT = SET.dyn; drawDoors(); drawProps(); drawPukes(); pushPlan();
  // laptop
  box(5.5, 0.762, 1.3, 0.26, 0.02, 0.36, C('#c9ced6'));
  if (G.laptopOpen) { box(5.535, 0.773, 1.3, 0.13, 0.003, 0.31, C('#2a2e36')); box(5.42, 0.773, 1.3, 0.07, 0.002, 0.11, C('#b4bac3')); }   // keys and trackpad
  if (G.laptopOpen) { put('box', 5.64, 0.89, 1.3, 0, 0, -0.18, 0.016, 0.25, 0.36, C('#c9ced6')); TGT = SET.dynN; put('quad', 5.628, 0.892, 1.3, -Math.PI / 2, -0.18, 0, 0.33, 0.22, 1, C('#ffffff', 0.8), ATLAS.rects[G.laptop]); TGT = SET.dyn; }
  else box(5.5, 0.782, 1.3, 0.26, 0.016, 0.36, C('#b9c0c6'));
  popXf();
  // bowls, spray bottle, box
  put('cyl', BOWL.x, 0.03, BOWL.z, 0, 0, 0, 0.24, 0.06, 0.24, C('#d9442e')); if (BOWL.food > 0) put('cyl', BOWL.x, 0.055, BOWL.z, 0, 0, 0, 0.19, 0.03, 0.19, C('#8a5a34'));
  put('cyl', BOWL.water.x, 0.03, BOWL.water.z, 0, 0, 0, 0.24, 0.06, 0.24, C('#3f7fc4')); put('cyl', BOWL.water.x, 0.052, BOWL.water.z, 0, 0, 0, 0.19, 0.02, 0.19, C('#9fd0f0'));
  pushPlan();
  if (!HUM.some(h => h.carry === 'spray')) { cyl(2.05, 0.99, -4.15, 0.035, 0.14, C('#4fb0d8')); box(2.05, 1.08, -4.12, 0.04, 0.05, 0.09, C('#e04040')); }
  popXf();
  { const b = G.boxAt, cc = COLS.card; box(b.x, 0.015, b.z, 0.56, 0.03, 0.46, shade(cc, 0.9)); box(b.x - 0.28, 0.15, b.z, 0.02, 0.3, 0.46, cc); box(b.x + 0.28, 0.15, b.z, 0.02, 0.3, 0.46, cc); box(b.x, 0.15, b.z - 0.23, 0.56, 0.3, 0.02, cc); box(b.x, 0.15, b.z + 0.23, 0.56, 0.3, 0.02, cc); }
  pushPlan();
  // cat bed nobody uses, by the desk
  put('cyl', 4.35, 0.04, 2.55, 0, 0, 0, 0.6, 0.08, 0.5, C('#7f9ac4')); put('cyl', 4.35, 0.07, 2.55, 0, 0, 0, 0.44, 0.06, 0.36, C('#e9eef5'));
  for (const [k, x] of [['nsW', -5.43], ['nsE', -2.57]]) put('cyl', x, 0.86, -4.28, 0, 0, 0, 0.17, 0.13, 0.17, G.lamps[k] ? C('#ffe2a0', 1) : C('#d8c9a8'));
  popXf();
  if (IN.auto) { const a = IN.auto, k = (G.time - a.t0) % 1.2 / 1.2, r = 0.16 + 0.12 * k; TGT = SET.dynN; put('cyl', a.x, a.y + 0.012, a.z, 0, 0, 0, r * 2, 0.008, r * 2, C('#ffd36b', 1.2 - k)); put('cyl', a.x, a.y + 0.014, a.z, 0, 0, 0, 0.07, 0.008, 0.07, C('#fff3c4', 1)); TGT = SET.dyn; }
  if (CAT.mode !== 'hidden') drawCat(CAT);
  netDrawCats();
  for (const h of HUM) drawHuman(h);
  for (const v of VIS) drawHuman(v);
  if (LESSON && LESSON.draw) { TGT = SET.dyn; LESSON.draw(); TGT = SET.dyn; }
  if (HUM.some(h => h.seat === 'shower')) { pushPlan(); box(4.7, 2.06, -3.7, 2.4, 0.03, 0.03, C('#c9ccd2')); for (let i = 0; i < 12; i++) box(3.6 + i * 0.2, 1.08, -3.7 + (i % 2 ? 0.035 : 0), 0.2, 1.94, 0.025, C(i % 2 ? '#bfe3ea' : '#f4fbfc')); popXf(); }   // an opaque, closed shower curtain
  // lights
  LIGHT.key = tod.key; LIGHT.sky = tod.sky; LIGHT.gnd = tod.gnd; LIGHT.fog = tod.fog; setLightDir(tod.dir[0], tod.dir[1], tod.dir[2]);
  NPL = 0; G.lamps.tv = G.tvOn; for (const k in LAMPS) if (G.lamps[k]) for (const l of LAMPS[k]) addPL(l[0], l[1], l[2], l[3], l[4], l[5], l[6]);
  if (LESSON && LESSON.lights) LESSON.lights();
  if (G.laptopOpen && tod.dark) addPL(...[P(5.3, 1.3)].map(p => [p[0], 1.0, p[1]])[0], 1.8, 0.3, 0.4, 0.6);
}

// ---------- loop ----------
function stepSim(dt) {
  if (NET.role === 'guest') { guestStep(dt); return; }   // co-op: a guest steers its own cat and mirrors the house (85-net.js)
  G.time += dt; IN.update(); if (LESSON.inputHook) LESSON.inputHook(IN, dt);
  const t0 = G.time;
  if (IN.take('jump')) catJump(); if (IN.take('meow')) { doMeow(); NET.hostActT = t0; } if (IN.take('zoom')) catZoom();
  buildContext();
  if (IN.take('mis') && CTX.mis && !catBusy()) { CTX.mis.fn(); NET.hostActT = t0; }
  if (IN.take('charm') && CTX.charm && !catBusy()) { CTX.charm.fn(); NET.hostActT = t0; }
  if (IN.take('finish') && G.canFinish) { finishLesson(true, 'done'); return; }
  hackUpdate(dt); catUpdate(dt); pianoUpdate(dt); simCat(dt); netCatsStep(dt);
  // the staff, the house and the lesson see one cat: in co-op, the one acting up (netWithLead)
  netWithLead(() => {
    simHumans(dt); propsUpdate(dt); doorsUpdate(dt); LESSON.update(dt);
    for (let i = G.later.length - 1; i >= 0; i--) { const l = G.later[i]; l.t -= dt; if (l.t <= 0) { G.later.splice(i, 1); l.f(); } }
  });
  G.clock += clockRate() * dt; G.tod = LESSON.tod(G.clock);
  for (let i = G.narr.length - 1; i >= 0; i--) { if (i < 2) G.narr[i].t -= dt; if (G.narr[i].t <= 0) G.narr.splice(i, 1); }
  for (let i = G.pops.length - 1; i >= 0; i--) { G.pops[i].t -= dt; if (G.pops[i].t <= 0) G.pops.splice(i, 1); }
  if (G.pops.length > 12) G.pops.splice(0, G.pops.length - 12);
  if (G.phase !== 'play') return;
  if (netMinDignity() <= 0) finishLesson(false, 'dignity'); else if (G.clock >= LESSON.end) LESSON.onDeadline();
  netAfterStep(dt);
}
function idleStep(dt) { G.time += dt; for (const h of HUM.concat(VIS)) { humanPoseUpdate(h, dt); h.talkT -= dt; if (h.bubble) { h.bubble.t -= dt; if (h.bubble.t <= 0) h.bubble = null; } } const P = CAT.pose; if (G.phase === 'menu' || G.phase === 'brief') { P.loaf = 1; P.eye = 0.35 + (Math.sin(G.time * 0.7) > 0.96 ? -0.3 : 0); } }
let _last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - _last) / 1000); _last = now; RSTAT.fps = lerp(RSTAT.fps, 1 / Math.max(dt, 1e-3), 0.05);
  // one bad frame must not freeze the game: log the first error and keep going
  try {
    if (!TEST) { if (G.phase === 'play' && !G.paused) { if (G.slow > 0) G.slow -= dt; stepSim(dt * (G.slow > 0 ? 0.4 : 1)); } else if (!G.paused) idleStep(dt); }
  } catch (e) { if (!frame.err) { frame.err = e; console.error('sim step failed', e); } }
  camUpdate(dt); buildScene(); renderFrame(SETTINGS.quality); hudUpdate(dt);
  window.ST_DRAWN = true;
  const why = TEST ? null : gfxCheck(SETTINGS.quality);
  if (why) {
    if (SETTINGS.quality > 0) {
      console.warn('graphics', QUALITY[SETTINGS.quality].name, why, '-> LOW');
      SETTINGS.quality = 0; SAVE.set('quality', 0); syncButtons();
      toast('SIMPLER GRAPHICS', ' This device had trouble with the fancy graphics, so the game switched to LOW quality.');
    } else { $('gfxfail').style.display = 'block'; }
  }
}

// ---------- boot ----------
buildAtlas(); setScene({}); showMenu();
requestAnimationFrame(frame);

// ---------- test API ----------
window.ST = {
  G, CAT, HUM, IN, CTX, PROPS, DOORS, BOWL, RSTAT, LESSONS, SAVE,
  start(i) { startLesson(i); }, lesson: () => LESSON,
  step(sec) { const n = Math.round(sec * 60); for (let i = 0; i < n && G.phase === 'play'; i++) { stepSim(1 / 60); camUpdate(1 / 60); } },
  render() { camUpdate(0.0001); buildScene(); renderFrame(SETTINGS.quality); hudUpdate(0.016); },
  input(o) { IN.override = o; }, press(n) { IN.press(n); }, hack(on) { IN.hk.test = !!on; },
  tp(x, z, h, y) { [x, z] = P(x, z); this.tpw(x, z, h, y); },   // test API takes plan coordinates (laid out per lesson); tpw takes world ones
  tpw(x, z, h, y) { CAT.x = x; CAT.z = z;
 if (h !== undefined) CAT.h = h; CAT.y = y !== undefined ? y : topAt(x, z).y; CAT.vy = 0; CAT.vx = CAT.vz = 0; CAT.mode = 'free'; CAT.sit = null; CAT.act = null; CAT.jump = null; camSnap(); },
  setQuality(q) { SETTINGS.quality = q; }, navFree, navPath, supportAt, topAt, humanSees, finish(w) { finishLesson(w !== false, 'done'); },
  state() { return { phase: G.phase, clock: fmtClock(G.clock), cat: { x: +CAT.x.toFixed(2), z: +CAT.z.toFixed(2), y: +CAT.y.toFixed(2), h: +CAT.h.toFixed(2), mode: CAT.mode, sit: CAT.sit && CAT.sit.kind, dignity: Math.round(CAT.dignity), meals: CAT.meals }, mis: CTX.mis && CTX.mis.label, charm: CTX.charm && CTX.charm.label,
    staff: HUM.map(h => ({ n: h.name, x: +h.x.toFixed(2), z: +h.z.toFixed(2), plan: h.planName, pose: h.pose, awake: h.awake, sleep: Math.round(h.sleep), pat: Math.round(h.patience), guilt: Math.round(h.guilt), will: h.demand ? Math.round(h.demand.will) : null, say: h.bubble && h.bubble.text, seat: h.seat })),
    vis: VIS.map(v => ({ n: v.name, x: +v.x.toFixed(2), z: +v.z.toFixed(2), plan: v.planName, pose: v.pose, mood: v.mood, meter: Math.round(v.meter), awake: v.awake, say: v.bubble && v.bubble.text })), carry: CAT.carry && CAT.carry.item.name,
    obj: LESSON.obj.map(o => o.id + ':' + (o.done ? 'Y' : o.n || 0)), extra: LESSON.extra.filter(e => e.done).map(e => e.id), bowl: BOWL.food, canFinish: G.canFinish, result: G.result, status: LESSON.status() }; }
};

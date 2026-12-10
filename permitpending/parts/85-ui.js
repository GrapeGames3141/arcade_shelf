// ---------- lesson flow, HUD, menu / briefing / report pages (shared) ----------
// A game defines GAME (hooks) and LESSONS. Each lesson: { id, title, time:{start,end,rate}, rule, tips[], obj:[{id,text,need}], extra:[{id,text,need}],
//   setup(), tick(dt), bonus()?, endText(win)?, finishOnDone? }. Objective text may hold {n}, replaced by "have/need".
const SETTINGS = { sound: true, quality: 2 };
Object.assign(SETTINGS, SAVE.get('settings', {}));
if (!SAVE.get('settings', null)) SETTINGS.quality = matchMedia('(pointer:coarse)').matches ? 1 : 2;
const saveSettings = () => SAVE.set('settings', SETTINGS);
const PROG = Object.assign({ open: {}, grade: {} }, SAVE.get('prog', {}));
const saveProg = () => SAVE.set('prog', PROG);
const G = { phase: 'menu', li: 0, time: 0, clock: 0, lesson: null, obj: [], won: null, failWhy: '', pen: 0, stats: {}, log: [], paused: false, narrQ: [], pops: [], toastT: 0 };
let LESSON = null;
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);

// ----- objectives -----
const OBJ = {
  get(id) { return G.obj.find(o => o.id === id); },
  inc(id, n = 1) { const o = this.get(id); if (!o || o.done) return; o.have = Math.min(o.need, o.have + n); if (o.have >= o.need) this.done(id); else hudObjs(); },
  set(id, v) { const o = this.get(id); if (!o || o.done) return; o.have = clamp(v, 0, o.need); if (o.have >= o.need) this.done(id); else hudObjs(); },
  done(id) {
    const o = this.get(id); if (!o || o.done) return; o.have = o.need; o.done = true; o.t = G.time;
    AU.sfx('ding'); toast(o.extra ? 'EXTRA CREDIT' : 'OBJECTIVE', o.text.replace('{n}', '').replace(/\s*\(\s*\)/, ''));
    $('objs').classList.remove('flash'); void $('objs').offsetWidth; $('objs').classList.add('flash');
    hudObjs(); if (!o.extra && OBJ.mainDone()) { $('finishBtn').classList.remove('hidden'); narr(GAME.doneLine || 'Objectives complete. Stay on for extra credit, or finish now.'); if (LESSON.finishOnDone) later(1.2, () => endLesson(true)); }
  },
  fail(id) { const o = this.get(id); if (!o || o.done) return; o.failed = true; hudObjs(); },
  isDone(id) { const o = this.get(id); return !!(o && o.done); },
  have(id) { const o = this.get(id); return o ? o.have : 0; },
  mainDone() { return G.obj.filter(o => !o.extra).every(o => o.done); }
};
const objText = o => o.text.replace('{n}', o.need > 1 ? `${Math.floor(o.have)}/${o.need}` : '');

// ----- timers on game time (deterministic when stepped headless) -----
const LATER = [];
function later(sec, fn) { LATER.push({ t: G.time + sec, fn }); }
function runLater() { for (let i = LATER.length - 1; i >= 0; i--) if (G.time >= LATER[i].t) { const f = LATER[i].fn; LATER.splice(i, 1); f(); } }

// ----- narration, toasts, pops -----
function narr(text, dur) { G.narrQ.push({ text, t: dur || clamp(2.5 + text.length * 0.05, 3, 7) }); if (G.narrQ.length > 3) G.narrQ.shift(); G.log.push('> ' + text); drawNarr(); }
function drawNarr() { $('narr').innerHTML = G.narrQ.map(n => `<div>${esc(n.text)}</div>`).join(''); }
function toast(title, text) { const t = $('toast'); t.innerHTML = `<b>${esc(title)}</b>${esc(text)}`; t.style.display = 'block'; G.toastT = 2.6; }
function pop(x, y, z, text, cls = '') { G.pops.push({ x, y, z, text, cls, t: 0 }); }

// ----- HUD -----
function hudObjs() {
  if (!LESSON) return;
  let h = '';
  for (const o of G.obj) h += `<div class="${o.extra ? 'x' : ''} ${o.done ? 'done' : ''} ${o.failed ? 'failed' : ''}">${esc(objText(o))}</div>`;
  const nx = G.obj.filter(o => o.extra).length, dx = G.obj.filter(o => o.extra && o.done).length;
  if (nx) h += `<div class="xs">+${dx}/${nx} extra credit</div>`;
  if (GAME.statLine) h += `<div class="stat">${GAME.statLine()}</div>`;
  $('objs').innerHTML = h;
}
let _chipKey = '';
function hudFrame(dt) {
  $('clock').textContent = fmtClock(G.clock); $('clock').classList.toggle('late', LESSON && LESSON.time.end - G.clock < 15);
  const m = GAME.meter(); $('meterLbl').textContent = m.label; $('meterBar').style.width = (clamp(m.v, 0, 1) * 100).toFixed(1) + '%'; $('meterTxt').textContent = m.text || '';
  const chips = GAME.chips(); let h = '';
  for (const c of chips) {
    h += `<div class="chip ${c.cls || ''}"><div class="hd"><b>${esc(c.name)}</b><span class="st">${esc(c.st || '')}</span></div>`;
    for (const b of c.bars || []) h += `<div class="ln"><span>${esc(b[0])}</span><div class="bar ${b[2] || ''}"><i style="width:${(clamp(b[1], 0, 1) * 100).toFixed(0)}%"></i></div></div>`;
    h += '</div>';
  }
  if (h !== _chipKey) { $('staff').innerHTML = h; _chipKey = h; }
  const cx = GAME.context ? GAME.context() : {};
  for (const [id, k] of [['bA', 'a'], ['bB', 'b']]) { const c = cx[k]; $(id).querySelector('span').textContent = c ? c.label : '—'; $(id).classList.toggle('off', !c); }
  if (GAME.buttonState) GAME.buttonState();
  G.toastT -= dt; if (G.toastT <= 0) $('toast').style.display = 'none';
  let ch = false; for (const n of G.narrQ) { n.t -= dt; if (n.t <= 0) ch = true; } if (ch) { G.narrQ = G.narrQ.filter(n => n.t > 0); drawNarr(); }
  if (GAME.statLine && (G._statT = (G._statT || 0) + dt) > 0.4) { G._statT = 0; hudObjs(); }
}
// world labels: speech bubbles, pops, game labels
const _pp = [0, 0, 0];
function drawLabels(dt) {
  let h = '';
  if (G.phase === 'play' || G.phase === 'report') {
    for (const p of HUMS) if (p.bub && p.visible) { if (project(p.x, p.y + 2.05 * p.scale, p.z, _pp) && _pp[2] < 40) h += `<div class="bub" style="left:${_pp[0].toFixed(0)}px;top:${_pp[1].toFixed(0)}px"><b>${esc(p.name.toUpperCase())}</b>${esc(p.bub)}</div>`; }
    if (GAME.labels) GAME.labels((x, y, z, html, cls = 'bub') => { if (project(x, y, z, _pp) && _pp[2] < 45) h += `<div class="${cls}" style="left:${_pp[0].toFixed(0)}px;top:${_pp[1].toFixed(0)}px">${html}</div>`; });
    for (let i = G.pops.length - 1; i >= 0; i--) { const p = G.pops[i]; p.t += dt; if (p.t > 1.6) { G.pops.splice(i, 1); continue; } if (project(p.x, p.y + p.t * 0.8, p.z, _pp)) h += `<div class="pop ${p.cls}" style="left:${_pp[0].toFixed(0)}px;top:${_pp[1].toFixed(0)}px;opacity:${(1 - Math.max(0, p.t - 1.1) * 2).toFixed(2)}">${esc(p.text)}</div>`; }
  }
  $('labels').innerHTML = h;
}

// ----- pages -----
function lessonOpen(i) { return i === 0 || PROG.open[LESSONS[i].id] || PROG.open.all; }
function buildMenu() {
  let h = '';
  let sec = '';
  LESSONS.forEach((L, i) => {
    if (L.section && L.section !== sec) { sec = L.section; h += `<div class="sec">${esc(L.section)}</div>`; }
    const g = PROG.grade[L.id], op = lessonOpen(i);
    h += `<button data-i="${i}" class="${op ? '' : 'locked'}"><span class="n">${i + 1}</span><span class="t">${esc(L.title)}</span>${g ? `<span class="g">${g}</span>` : op ? '' : '<span class="lk">&#128274;</span>'}</button>`;
  });
  $('toc').innerHTML = h;
  for (const b of $('toc').querySelectorAll('button')) b.onclick = () => { const i = +b.dataset.i; if (lessonOpen(i)) showBrief(i); };
  $('sndBtn').textContent = 'SOUND: ' + (SETTINGS.sound ? 'ON' : 'OFF'); $('qBtn').textContent = 'QUALITY: ' + QUALITY[SETTINGS.quality].name;
  $('pSnd').textContent = $('sndBtn').textContent; $('pQ').textContent = $('qBtn').textContent;
}
function showPage(id) { for (const p of ['menu', 'brief', 'pause', 'report']) $(p).classList.toggle('hidden', p !== id); $('hud').classList.toggle('hidden', !(id === null || id === 'pause')); }
function showMenu() { G.phase = 'menu'; LESSON = null; buildMenu(); showPage('menu'); if (GAME.menuScene) GAME.menuScene(); }
function showBrief(i) {
  G.li = i; const L = LESSONS[i]; G.phase = 'brief';
  $('bNum').textContent = (GAME.lessonWord || 'LESSON') + ' ' + (i + 1) + (L.section ? ' · ' + L.section : '');
  $('bTitle').textContent = L.title; $('bRule').textContent = L.rule; $('bTips').innerHTML = (L.tips || []).map(t => `<li>${esc(t)}</li>`).join('');
  $('bObj').innerHTML = L.obj.map(o => `<li>${esc(o.text.replace('{n}', o.need > 1 ? '(' + o.need + ')' : '').replace('(()', '(').replace(/\(\s*\)/, ''))}</li>`).join('') + (L.extra || []).map(o => `<li class="miss">${esc(o.text.replace('{n}', o.need > 1 ? '(' + o.need + ')' : '').replace(/\(\s*\)/, ''))} <i>(extra credit)</i></li>`).join('');
  showPage('brief'); $('report').classList.add('hidden');
}
function startLesson(i) {
  G.li = i; LESSON = LESSONS[i]; G.lesson = LESSON;
  G.time = 0; G.clock = LESSON.time.start; G.won = null; G.failWhy = ''; G.pen = 0; G.stats = {}; G.log = []; G.narrQ = []; G.pops = []; LATER.length = 0;
  G.obj = LESSON.obj.map(o => ({ id: o.id, text: o.text, need: o.need || 1, have: 0, done: false, extra: false }))
    .concat((LESSON.extra || []).map(o => ({ id: o.id, text: o.text, need: o.need || 1, have: 0, done: false, extra: true })));
  rnd = mulberry(1234 + i * 77);
  $('finishBtn').classList.add('hidden'); $('toast').style.display = 'none'; G.toastT = 0;
  GAME.start(LESSON);
  if (LESSON.setup) LESSON.setup();
  G.phase = 'play'; showPage(null); hudObjs(); drawNarr(); camSnap = true; $('lessonTitle').textContent = (i + 1) + '. ' + LESSON.title.toUpperCase();
  if (LESSON.intro) later(0.6, () => narr(LESSON.intro));
  AU.startMusic();
}
function gradeOf(score) { return score >= 96 ? 'A+' : score >= 86 ? 'A' : score >= 76 ? 'B' : score >= 66 ? 'C' : 'D'; }
function endLesson(win, why) {
  if (G.phase !== 'play') return;
  if (LESSON.beforeEnd) LESSON.beforeEnd(win);
  if (GAME.beforeEnd) GAME.beforeEnd(win);
  G.phase = 'report'; G.won = win; G.failWhy = why || '';
  const extras = G.obj.filter(o => o.extra), xd = extras.filter(o => o.done).length;
  let score = 62 + 10 * xd + (LESSON.bonus ? LESSON.bonus() : 0) - 4 * G.pen; score = clamp(Math.round(score), 40, 100);
  const grade = gradeOf(score);
  if (win) {
    const old = PROG.grade[LESSON.id], rank = g => ['D', 'C', 'B', 'A', 'A+'].indexOf(g);
    if (!old || rank(grade) > rank(old)) PROG.grade[LESSON.id] = grade;
    if (LESSONS[G.li + 1]) PROG.open[LESSONS[G.li + 1].id] = true;
    saveProg(); AU.sfx('win');
  } else AU.sfx('lose');
  const R = GAME.report(win, grade);
  $('rTitle').textContent = LESSON.title;
  $('stamp').textContent = win ? (R.stamp || grade) : (R.failStamp || 'FAILED'); $('stamp').className = win ? (R.stamp && R.stamp.length > 3 ? 'long' : '') : 'fail';
  $('rText').textContent = win ? R.text : (why || R.text);
  $('rHead').textContent = GAME.reportHead || 'REPORT CARD';
  $('rObj').innerHTML = G.obj.filter(o => !o.extra).map(o => `<li class="${o.done ? 'done' : 'miss'}">${esc(objText(o))}</li>`).join('');
  $('rExtra').innerHTML = extras.map(o => `<li class="${o.done ? 'done' : 'miss'}">${esc(objText(o))}</li>`).join('') || '<li class="miss">None this time.</li>';
  $('rEvalHd').textContent = R.evalHead || 'EVALUATIONS'; $('rStaff').innerHTML = R.evals || '';
  $('rStats').innerHTML = (R.stats || '') + (win ? ` &middot; Grade <b>${grade}</b> (${score})` : '');
  $('rNext').classList.toggle('hidden', !(win && LESSONS[G.li + 1])); $('rNext').textContent = GAME.nextWord || 'NEXT LESSON';
  showPage('report');
}
function togglePause() {
  if (G.phase === 'play') { G.phase = 'pause'; $('pRule').textContent = LESSON.rule; $('pTips').innerHTML = (LESSON.tips || []).map(t => `<li>${esc(t)}</li>`).join(''); buildMenu(); showPage('pause'); }
  else if (G.phase === 'pause') { G.phase = 'play'; showPage(null); }
}
function wireUI() {
  $('bBegin').onclick = () => { AU.init(); startLesson(G.li); };
  $('bBack').onclick = showMenu;
  $('pauseBtn').onclick = togglePause; $('pResume').onclick = togglePause;
  $('pRestart').onclick = () => { G.phase = 'menu'; startLesson(G.li); };
  $('pQuit').onclick = showMenu;
  $('finishBtn').onclick = () => endLesson(true);
  $('rNext').onclick = () => showBrief(G.li + 1); $('rRetry').onclick = () => startLesson(G.li); $('rMenu').onclick = showMenu;
  const snd = () => { SETTINGS.sound = !SETTINGS.sound; AU.init(); AU.setOn(SETTINGS.sound); saveSettings(); buildMenu(); };
  const q = () => { SETTINGS.quality = (SETTINGS.quality + 1) % QUALITY.length; saveSettings(); buildMenu(); };
  $('sndBtn').onclick = snd; $('pSnd').onclick = snd; $('qBtn').onclick = q; $('pQ').onclick = q;
  $('howBtn').onclick = () => $('how').classList.toggle('hidden');
  $('unlockBtn').onclick = () => { PROG.open.all = true; saveProg(); buildMenu(); };
  $('how').innerHTML = GAME.howTo;
  for (const [id, k] of [['bJump', 'jump'], ['bVoice', 'voice'], ['bZoom', 'zoom']]) $(id).firstChild.textContent = GAME.buttons[k];
  $('bA').querySelector('small').firstChild.textContent = GAME.buttons.a + ' '; $('bB').querySelector('small').firstChild.textContent = GAME.buttons.b + ' ';
}

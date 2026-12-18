// Boot, the frame loop, saving, and the test API (window.FC).
const QS = new URLSearchParams(location.search);
const TEST = QS.has('test');
let RUN = false, _acc = 0, _lastFrame = 0, _saveT = 0, _saveSoon = 0, _perfT = 0, _perfN = 0, _perfSum = 0;

function startFarm(spId, seed) {
  newFarm(spId, seed);
  setSpeciesRender(W.sp);
  uploadSim(true);
  R.glassDrops = [];
  CAM.follow = 0; CAM.d = camLimits().fit; CAM.tx = FW / 2; CAM.ty = FH / 2;
  RUN = true;
  saveGame();
}

// ---- saving ----
function varints(arr) { // arr of non-negative ints
  const out = [];
  for (let v of arr) { while (v > 127) { out.push((v & 127) | 128); v >>>= 7; } out.push(v); }
  return Uint8Array.from(out);
}
function unvarints(u8) { const out = []; let v = 0, s = 0; for (const b of u8) { v |= (b & 127) << s; if (b & 128) s += 7; else { out.push(v >>> 0); v = 0; s = 0; } } return out; }
function saveGame() {
  if (!W.sp || !RUN) return;
  try {
    // tints only for cells the colony made (spoil, frass, refuse, garden); the rest regrows from the seed
    const tl = []; let last = 0;
    for (let k = 0; k < GN; k++) { const m = mat[k]; if (m === M_LOOSE || m === M_FRASS || m === M_REFUSE || m === M_FUNGUS) { tl.push(k - last, tint[k]); last = k; } }
    const wl = new Uint8Array(150 * 100);
    for (let j = 0; j < 100; j++) for (let i = 0; i < 150; i++) { let s = 0; for (let b = 0; b < 4; b++) for (let a = 0; a < 4; a++) s += wet[(j * 4 + b) * GW + i * 4 + a]; wl[j * 150 + i] = Math.round(s / 16 * 255); }
    const s = {
      v: FC_VERSION, sp: W.sp.id, seed: C.seed, t: Date.now(),
      C: { day: C.day, min: C.min, sugar: C.sugar, protein: C.protein, seeds: C.seeds, fungus: C.fungus, fungusFood: C.fungusFood, eggDue: C.eggDue, stats: C.stats, journal: C.journal, light: C.light, starve: C.starve, redSeen: C.redSeen, water: C.water },
      W: { entranceX: W.entranceX, middenX: W.middenX },
      mat: b64(rle(mat)), tint: b64(varints(tl)), wet: b64(wl),
      el: EL.map((e) => (e.active ? 1 : 0) | (e.done ? 2 : 0)), fung: EL.map((e) => e.fung || 0),
      ants: ANTS.filter((a) => !a.dead).map((a) => [a.caste, +a.x.toFixed(2), +a.y.toFixed(2), +a.h.toFixed(2), a.task, +a.age.toFixed(2), +a.life.toFixed(1), +a.callow.toFixed(2), +a.swell.toFixed(2), +a.lane.toFixed(2), a.spot ? a.spot.map((v) => +v.toFixed(1)) : 0, a.st === 'hang' ? 1 : 0]),
      items: ITEMS.filter((it) => !it.gone).map((it) => [it.kind, +it.x.toFixed(2), +it.y.toFixed(2), +it.z.toFixed(2), +it.size.toFixed(2), +it.age.toFixed(3), +it.prog.toFixed(3), +it.hunger.toFixed(2), it.caste, it.loc === 'held' ? 'floor' : it.loc, it.ch, +it.amt.toFixed(2), it.max, it.food, it.col, it.cuts || 0, it.zl || 0, +it.rot.toFixed(2), it.found ? 1 : 0, +(it.mold || 0).toFixed(2)]),
    };
    store.set('save', JSON.stringify(s));
    store.set('meta', JSON.stringify({ sp: s.sp, day: C.day, workers: workers(), t: s.t }));
  } catch (e) { sayOnce('save', 'save failed', e); }
}
function saveSoon() { _saveSoon = 1; }
function savedSummary() { try { const m = JSON.parse(store.get('meta') || 'null'); return m && SPECIES[m.sp] ? m : null; } catch (e) { return null; } }
function loadGame() {
  let s;
  try { s = JSON.parse(store.get('save') || 'null'); } catch (e) { s = null; }
  if (!s || !SPECIES[s.sp]) return false;
  try {
    const sp = SPECIES[s.sp];
    W.sp = sp; C.sp = s.sp; C.seed = s.seed;
    ANTS = []; antById.clear(); ITEMS = []; itemById.clear(); FIELDS.clear(); EVENTS.length = 0; antSeq = 1; itemSeq = 1; simClock = 0;
    genWorld(sp, s.seed);
    genPlan(sp);
    const m2 = unrle(unb64(s.mat), GN);
    mat.set(m2);
    const tl = unvarints(unb64(s.tint));
    let k = 0;
    for (let i = 0; i + 1 < tl.length; i += 2) { k += tl[i]; tint[k] = tl[i + 1]; }
    const wl = unb64(s.wet);
    for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) wet[j * GW + i] = wl[Math.min(99, j >> 2) * 150 + Math.min(149, i >> 2)] / 255;
    Object.assign(W, s.W);
    // plan progress follows from what is dug
    dugF.fill(0);
    for (const e of EL) { e.dug = 0; e.active = false; e.done = false; }
    for (let q = 0; q < GN; q++) if (plan[q] && mat[q] === 0) { dugF[q] = 1; EL[plan[q] - 1].dug++; }
    s.el.forEach((f, i) => { if (EL[i]) { EL[i].active = !!(f & 1); EL[i].done = !!(f & 2); EL[i].fung = s.fung[i] || 0; } });
    groundDirty = true; updateGround();
    updateDistRect(0, 0, GW - 1, GH - 1);
    activeQ = []; activeF.fill(0);
    frontier = []; frontF.fill(0);
    for (const e of EL) if (e.active && !e.done) for (const c of e.cells) addFrontier(c);
    navAll(); topoVer++; gridVer++;
    Object.assign(C, s.C);
    C.started = s.t;
    for (const r of s.ants) {
      const a = makeAnt(r[0], r[1], r[2], { h: r[3], task: r[4], age: r[5], life: r[6], callow: r[7], swell: r[8], lane: r[9] });
      if (r[4] === 'queen') { C.queen = a; a.life = 1e9; }
      if (r[4] === 'replete') { a.spot = r[10] || null; a.st = r[11] ? 'hang' : ''; }
      else if (r[4] !== 'queen') { a.task = 'rest'; a.retask = rr(1, 10); }
    }
    if (!C.queen) { const q = ANTS.find((a) => a.caste === 'queen'); if (q) { C.queen = q; q.task = 'queen'; } }
    for (const r of s.items) {
      const it = addItem(r[0], r[1], r[2], { z: r[3], size: r[4], age: r[5], prog: r[6], hunger: r[7], caste: r[8], loc: r[9], ch: r[10], amt: r[11], max: r[12], food: r[13], col: r[14], cuts: r[15] || [], zl: r[16] || undefined, rot: r[17], found: !!r[18], mold: r[19] || 0 });
      if (it.kind === IK.FOOD) it.foundT = 5;
    }
    recountTasks(); computeNeeds();
    setSpeciesRender(sp);
    uploadSim(true);
    CAM.follow = 0; CAM.d = camLimits().fit; CAM.tx = FW / 2; CAM.ty = FH / 2;
    RUN = true;
    return true;
  } catch (e) { sayOnce('load', 'load failed', e); return false; }
}

// ---- the loop ----
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - (_lastFrame || now)) / 1000);
  _lastFrame = now;
  if (RUN && !UI.paused && document.visibilityState !== 'hidden') {
    _acc += dt * UI.speed;
    let n = 0;
    const maxSteps = UI.speed > 4 ? 12 : 8;
    while (_acc >= SIM_DT && n < maxSteps) { simStep(); _acc -= SIM_DT; n++; }
    if (n >= maxSteps) _acc = 0;
    tickGlassDrops(n * SIM_DT * MIN_PER_SEC);
  }
  if (RUN) processEvents();
  const t0 = performance.now();
  if (W.sp) renderFrame(now);
  const ft = performance.now() - t0;
  if (RUN) uiUpdate(false);
  // frame time and dynamic resolution on the HIGH tier
  _perfSum += dt * 1000; _perfN++;
  if (now - _perfT > 2000) {
    R.msPerFrame = _perfSum / Math.max(1, _perfN);
    if (R.q === 'high') {
      const ds = R.dynScale || 1;
      if (R.msPerFrame > 26 && ds > 0.62) R.dynScale = ds * 0.88;
      else if (R.msPerFrame < 17 && ds < 1) R.dynScale = Math.min(1, ds * 1.08);
    }
    _perfT = now; _perfN = 0; _perfSum = 0;
  }
  void ft;
  if (RUN && (now - _saveT > 20000 || _saveSoon)) { _saveT = now; _saveSoon = 0; saveGame(); }
}

function boot() {
  const cv = $('cv');
  if (!renderInit(cv)) { $('nogl').classList.remove('hidden'); return; }
  const q = store.get('quality');
  const phone = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) || Math.min(screen.width, screen.height) < 700;
  setQuality(QUALITY[q] ? q : (TEST ? (QS.get('q') || 'medium') : phone ? 'medium' : 'high'));
  if (TEST && QS.get('q')) setQuality(QS.get('q'));
  uiInit();
  window.addEventListener('pagehide', () => saveGame());
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') saveGame(); });
  window.addEventListener('resize', () => { R.w = 0; });
  if (TEST) {
    const sp = QS.get('species') || 'harvester', seed = +(QS.get('seed') || 7);
    startFarm(sp, seed);
    showHud();
    window.FC.ready = true;
    return;
  }
  // a farm behind the picker: the saved one, or a fresh harvester farm to look at
  const sv = savedSummary();
  if (!(sv && loadGame())) { newFarm('harvester', 12345); setSpeciesRender(W.sp); uploadSim(true); CAM.d = camLimits().fit; for (let i = 0; i < 300; i++) simStep(); }
  showStart(false);
  requestAnimationFrame(frame);
}

// ---- test API ----
window.FC = {
  ready: false,
  start(sp, seed) { startFarm(sp, seed || 7); return true; },
  step(sec) { const n = Math.round(sec / SIM_DT); for (let i = 0; i < n; i++) simStep(); processEvents(); return C.day + ':' + Math.round(C.min); },
  render(n) { for (let i = 0; i < (n || 1); i++) { _fakeNow += 16.7; renderFrame(_fakeNow); } GL.gl.finish(); return R.w + 'x' + R.h; },
  cam(o) { Object.assign(CAM, o); updateCamera(1); return { tx: CAM.tx, ty: CAM.ty, d: CAM.d }; },
  state() {
    let eggs = 0, larvae = 0, pupae = 0; for (const it of ITEMS) { if (it.gone) continue; if (it.kind === IK.EGG) eggs++; else if (it.kind === IK.LARVA) larvae++; else if (it.kind === IK.PUPA || it.kind === IK.COCOON) pupae++; }
    return { sp: W.sp.id, day: C.day, min: Math.round(C.min), workers: workers(), eggs, larvae, pupae, sugar: +C.sugar.toFixed(1), protein: +C.protein.toFixed(1), seeds: C.seeds, fungus: C.fungus, water: +C.water.toFixed(2), dug: C.stats.dug, born: C.stats.born, died: C.stats.died, journal: Object.keys(C.journal), open: openEls().length, fields: FIELDS.size, nan: ANTS.filter((a) => !isFinite(a.x + a.y)).length };
  },
  feed(k, x) { placeFood(k, x); return true; },
  mist(x) { mistAt(x, 1); addDrops(x); addGlassDrops(x); return true; },
  light(m) { C.light = m; return m; },
  quality(q) { setQuality(q); return q; },
  speed(s) { UI.speed = s; return s; },
  ants() { return ANTS.map((a) => ({ id: a.id, caste: a.caste, task: a.task, st: a.st, x: +a.x.toFixed(1), y: +a.y.toFixed(1) })); },
  chambers() { return EL.filter((e) => e.kind === 'chamber').map((e) => ({ id: e.id, role: e.role, cx: +e.cx.toFixed(0), cy: +e.cy.toFixed(0), rx: +e.rx.toFixed(0), dug: +elDugFrac(e).toFixed(2) })); },
  follow(id) { CAM.follow = id; return id; },
  save() { saveGame(); return (store.get('save') || '').length; },
  load() { return loadGame(); },
  ui(v) { $('hud').classList.toggle('hidden', !v); return v; },
  panel(n) { if (n) openPanel(n); else closePanel(); return n; },
  journal() { return C.journal; },
  model(o) { R.debugModel = o; if (o) { CAM.follow = 0; CAM.tx = FW / 2; CAM.ty = FH - 22; CAM.d = o.d || 22; CAM.yaw = o.yaw || 0; CAM.pitch = o.pitch || 0; } else { CAM.yaw = 0; CAM.pitch = -0.035; } return !!o; },
};
let _fakeNow = 1000;
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();

// The colony: game clock, the queen's laying, brood development, ageing and death, the needs that drive
// task choice, food upkeep, nest growth, and the fixed-step simulation loop.
const MIN_PER_SEC = 8;            // game minutes per simulated second at 1x (a game day is 3 minutes)
const SIM_DT = 1 / 30;
const DEV = { egg: 1.0, larva: 2.2, pupa: 1.4 }; // game days per stage when well fed
const AREA_PER_ANT = 15;          // mm^2 of chamber floor-space each worker wants
let MAXANTS = 420;

const C = {
  sp: 'harvester', seed: 1, day: 0, min: 540, sugar: 30, protein: 14, seeds: 0, fungus: 0, fungusFood: 6,
  queen: null, stats: { dug: 0, born: 0, died: 0, laid: 0 }, journal: {}, light: 'lamp', speed: 1,
  eggDue: 0, acc: 0, acc5: 0, water: 0.5, starve: 0, lastEvent: '', started: 0, redSeen: false,
};
const hourNow = () => C.min / 60;
function inForageHours() {
  const f = W.sp.forage, h = hourNow();
  return f.from < f.to ? h >= f.from && h < f.to : h >= f.from || h < f.to;
}
function workers() { let n = 0; for (const a of ANTS) if (!a.dead && a.caste !== 'queen') n++; return n; }

function pickCaste() {
  const sp = W.sp.id, n = workers();
  if (sp === 'leafcutter') { const r = rnd(); return r < 0.4 ? 'minima' : r < (n > 40 ? 0.88 : 0.97) ? 'worker' : 'major'; }
  if (sp === 'honeypot') return rnd() < 0.25 ? 'major' : 'worker';
  if (sp === 'carpenter') return n > 22 && rnd() < 0.2 ? 'major' : 'worker';
  return 'worker';
}
function floorBelow(x, y) {
  let yy = y;
  while (yy > 0.5 && !solidXY(x, yy - 0.3)) yy -= 0.25;
  return yy;
}

// ---- a new farm ----
function newFarm(spId, seed) {
  const sp = SPECIES[spId];
  W.sp = sp; C.sp = spId; C.seed = seed >>> 0;
  ANTS = []; antById.clear(); ITEMS = []; itemById.clear(); FIELDS.clear(); EVENTS.length = 0;
  antSeq = 1; itemSeq = 1; simClock = 0;
  for (const k in TASKN) delete TASKN[k];
  genWorld(sp, C.seed);
  genPlan(sp);
  navAll();
  Object.assign(C, { day: 0, min: 9 * 60, sugar: 30, protein: 14, seeds: 0, fungus: 0, fungusFood: 6, eggDue: 0, acc: 0, acc5: 0,
    stats: { dug: 0, born: 0, died: 0, laid: 0 }, journal: {}, starve: 0, started: Date.now(), redSeen: false });
  const qc = queenChamber();
  if (sp.id === 'leafcutter') growFungusInit(qc, 300);
  const f = chamberFloor(qc);
  const mid = f.length ? f[Math.floor(f.length / 2)] : [qc.cx, qc.cy];
  C.queen = makeAnt('queen', mid[0], mid[1] + 1, { task: 'queen', age: 200, life: 1e9, h: chance(0.5) ? 0 : Math.PI });
  // workers spread through the starter nest
  const st = sp.start;
  for (let n = 0; n < st.workers; n++) {
    const p = f.length ? pick(f) : mid;
    const caste = sp.id === 'leafcutter' ? (n % 3 === 0 ? 'minima' : n === 5 ? 'major' : 'worker') : sp.id === 'carpenter' ? (n === 3 ? 'major' : 'worker') : sp.id === 'honeypot' ? (n % 4 === 0 ? 'major' : 'worker') : 'worker';
    const a = makeAnt(caste, p[0] + rr(-1, 1), p[1] + 0.8, { age: rr(3, 25) });
    if (n < 3) a.age = a.life - rr(1.5, 6); // a few old foragers near the end of their lives
  }
  // brood with staggered ages so the first workers hatch soon
  const bc = qc;
  for (let n = 0; n < st.eggs; n++) { const it = addItem(IK.EGG, 0, 0, { caste: pickCaste(), prog: rnd() * 0.9 }); placeIn(it, bc, 'eggs'); }
  for (let n = 0; n < st.larvae; n++) { const it = addItem(IK.LARVA, 0, 0, { caste: pickCaste(), prog: rnd() * 0.9, hunger: rr(0.4, 1) }); placeIn(it, bc, 'larvae'); }
  for (let n = 0; n < st.pupae; n++) { const it = addItem(sp.cocoon ? IK.COCOON : IK.PUPA, 0, 0, { caste: pickCaste(), prog: 0.3 + rnd() * 0.65 }); placeIn(it, bc, 'pupae'); }
  if (sp.id === 'harvester') for (let n = 0; n < 7; n++) { const it = addItem(IK.SEED, 0, 0, { size: rr(0.75, 1.05), col: rnd() }); placeIn(it, bc, 'store2'); it.loc = 'granary'; C.seeds++; }
  for (let n = 0; n < Math.min(12, Math.ceil(C.protein / 2)); n++) { const it = addItem(IK.CRUMB, 0, 0, { size: rr(0.8, 1.1), col: sp.id === 'leafcutter' ? [0.8, 0.8, 0.75] : [0.32, 0.2, 0.1] }); placeIn(it, bc, 'store'); }
  // the first parts of the plan to dig
  const nx = nextEl(); if (nx) activateEl(nx);
  computeNeeds();
  for (const a of ANTS) if (a.task !== 'queen') retask(a);
  for (const a of ANTS) if (a.task !== 'queen') a.retask = rr(5, 40);
}
function growFungusInit(e, n) {
  // seed garden: fill the chamber floor up to about a third of its height
  const top = e.cy - e.ry * 0.25;
  let grown = 0;
  for (const k of e.cells) {
    if (mat[k] !== 0) continue;
    const y = (((k / GW) | 0) + 0.5) * CS;
    const x = ((k % GW) + 0.5) * CS;
    const wav = 1.2 * Math.sin(x * 0.7) + 0.8 * Math.sin(x * 1.9 + 1);
    if (y < top + wav && grown < n * 4) { mat[k] = M_FUNGUS; tint[k] = Math.floor(rnd() * 255); wet[k] = 0.8; grown++; }
  }
  e.fung = grown; C.fungus = grown;
  groundDirty = true; updateGround();
  updateDistRect(0, 0, GW - 1, GH - 1);
  navAll(); gpuDirty.add(0, 0, GW - 1, GH - 1); topoVer++; gridVer++;
}

// ---- queen, brood, adults ----
function queenLay() {
  const q = C.queen; if (!q || q.dead) return;
  const x = q.x - Math.cos(q.h) * q.len * 0.5, y = q.y;
  const it = addItem(IK.EGG, x, y, { caste: pickCaste(), prog: 0 });
  settleOn(it, x, floorBelow(x, y), queenChamber());
  it.loc = 'queen';
  emit('lay', x, y);
  C.stats.laid++;
}
function eclose(it, helped) {
  if (it.gone) return;
  const a = makeAnt(it.caste, it.x, it.y + 0.4, { callow: 1, age: 0, life: rr(55, 95) });
  a.task = 'rest'; TASKN.rest = (TASKN.rest || 0) + 1; a.retask = rr(2, 6);
  if (it.kind === IK.COCOON) {
    const sh = addItem(IK.SHELL, it.x, it.y, { size: it.size * 0.85, col: rnd() });
    settleOn(sh, it.x + 0.6, floorBelow(it.x + 0.6, it.y), EL[(it.ch || 1) - 1]);
    sh.loc = 'trash';
  }
  removeItem(it);
  C.stats.born++;
  emit('eclose', a.x, a.y);
}
function antDies(a) {
  if (a === C.queen) return;
  removeAnt(a);
  if (a.carry && a.carry.item) a.carry.item.held = 0;
  if (a.rider) { const m = antById.get(a.rider); if (m) { m.hitch = 0; m.task = 'rest'; } }
  const it = addItem(IK.DEAD, a.x, a.y, { caste: a.caste, size: a.len, h: a.h, col: a.seed });
  if (isOutside(a.x, a.y)) { it.zl = a.lane; placeSurface(it, a.x); }
  else settleOn(it, a.x, floorBelow(a.x, a.y), EL[(plan[cellOf(a.x, a.y)] || 1) - 1]);
  it.loc = it.loc === 'surface' ? 'surface' : 'trash';
  C.stats.died++;
}

function broodCount() { let n = 0; for (const it of ITEMS) if (!it.gone && IK_BROOD(it.kind)) n++; return n; }
function computeNeeds() {
  const n = workers();
  let brood = 0, refuse = 0, drops = 0, majors = 0, food = 0, foodAmt = 0;
  for (const it of ITEMS) {
    if (it.gone) continue;
    if (IK_BROOD(it.kind)) brood++;
    else if (IK_REFUSE(it.kind) && it.loc !== 'midden' && !it.held) refuse++;
    else if (it.kind === IK.DROP) drops++;
    else if (it.kind === IK.FOOD && it.found && foodLeft(it)) { food++; foodAmt += it.amt; }
  }
  for (const a of ANTS) if (a.caste === 'major') majors++;
  const open = openEls().length > 0;
  const fh = inForageHours() ? 1 : 0.3;
  NEED.dig = open ? clamp(Math.round(n * 0.26), 2, 48) : 0;
  NEED.forage = food ? clamp(Math.round(Math.min(n * 0.34, 3 + foodAmt * 0.6) * fh), 2, 80) : (inForageHours() ? Math.max(1, Math.round(n * 0.05)) : 0);
  NEED.nurse = brood ? clamp(Math.round(2 + brood * 0.28), 2, Math.max(2, n * 0.35)) : 1;
  NEED.court = clamp(Math.round(n * 0.07), 1, 4);
  NEED.midden = refuse ? clamp(Math.ceil(refuse / 3), 1, 6) : 0;
  NEED.garden = W.sp.id === 'leafcutter' ? clamp(Math.round(n * 0.22), 2, 60) : 0;
  NEED.guard = majors ? Math.max(1, Math.round(majors * 0.45)) : 0;
  NEED.water = drops ? clamp(Math.round(n * 0.12), 1, 16) : 0;
}
function recountTasks() {
  for (const k in TASKN) TASKN[k] = 0;
  for (const a of ANTS) TASKN[a.task] = (TASKN[a.task] || 0) + 1;
}

// once per simulated second
function colonySecond() {
  const d = MIN_PER_SEC / 1440; // game days per simulated second
  const n = workers();
  // sugar: workers burn it; honeypot repletes give it back when the store runs low
  C.sugar -= n * 0.35 * d;
  if (W.sp.id === 'honeypot' && C.sugar < 4) {
    for (const a of ANTS) if (a.task === 'replete' && a.st === 'hang' && a.swell > 0.05) { a.swell -= 0.015; C.sugar += 0.1; }
  }
  if (C.sugar < 0) { C.sugar = 0; C.starve += d; } else C.starve = Math.max(0, C.starve - d * 2);
  if (W.sp.id === 'leafcutter') {
    C.fungusFood = Math.min(60, (C.fungusFood || 0) + C.fungus * 0.00035 * MIN_PER_SEC / 8);
    // the workers live on sap from cutting and on the garden itself
    if (C.sugar < 20 && C.fungusFood > 1) { const t = Math.min(0.25, C.fungusFood - 1); C.fungusFood -= t; C.sugar += t * 1.6; }
  }
  // the queen lays when there is protein and room
  const brood = broodCount();
  const cap = Math.max(22, n * 1.25);
  const prot = W.sp.id === 'leafcutter' ? (C.fungusFood || 0) > 1 : C.protein > 0.3;
  if (brood < cap && n + brood < MAXANTS) {
    C.eggDue += (prot ? 1 : 0.12) * Math.min(42, 6 + n * 0.22) * d;
    while (C.eggDue >= 1) { C.eggDue -= 1; queenLay(); if (W.sp.id !== 'leafcutter') C.protein = Math.max(0, C.protein - 0.3); else C.fungusFood = Math.max(0, C.fungusFood - 0.3); }
  }
  // brood
  for (const it of ITEMS) {
    if (it.gone || it.held && !IK_BROOD(it.kind)) continue;
    if (it.kind === IK.EGG) {
      it.prog += d / DEV.egg;
      if (it.prog >= 1) { it.kind = IK.LARVA; it.prog = 0; it.hunger = 0.7; it.size = broodSize(it); }
    } else if (it.kind === IK.LARVA) {
      it.hunger = Math.max(0, it.hunger - d * 1.3);
      const w = C.water < 0.15 ? 0.5 : 1;
      it.prog += (d / DEV.larva) * (it.hunger > 0.15 ? 1 : 0.12) * w;
      it.size = broodSize(it);
      if (it.prog >= 1) { it.kind = W.sp.cocoon ? IK.COCOON : IK.PUPA; it.prog = 0; it.size = broodSize(it); }
    } else if (it.kind === IK.PUPA || it.kind === IK.COCOON) {
      it.prog += d / DEV.pupa;
      if (it.kind === IK.PUPA && it.prog >= 1 && !it.held) eclose(it, false);
      else if (it.kind === IK.COCOON && it.prog >= 1.15 && !it.held) eclose(it, false);
    } else if (it.kind === IK.FOOD) {
      it.age += d;
      if (!it.found) {
        it.foundT -= 1;
        if (it.foundT <= 0 || nearAnts(it.x, it.y, 30, (b) => b.y > groundAt(b.x) - 0.5)) { it.found = true; emit('found', it.x, it.y); }
      }
      if ((it.food === 'cricket' || it.food === 'apple') && it.age > 3) it.mold = Math.min(1, it.mold + d * 0.5);
      if (!foodLeft(it)) {
        if (it.food === 'cricket' || it.food === 'apple') { const s = addItem(IK.SCRAP, it.x, it.y, { size: it.food === 'cricket' ? 3.2 : 2.4, food: it.food, col: rnd() }); s.zl = it.zl; placeSurface(s, it.x); s.loc = 'surface'; }
        removeItem(it);
      }
    } else if (it.kind === IK.DROP) {
      it.age += d;
      if (it.age > 0.35) it.amt -= d * 2;
      if (it.amt <= 0) removeItem(it);
    }
  }
  // adults age; starving ages them faster; callows darken over two days
  for (const a of ANTS) {
    if (a.dead || a === C.queen) continue;
    a.age += d * (C.starve > 0.5 ? 3 : 1);
    if (a.callow > 0) a.callow = Math.max(0, a.callow - d / 2);
    if ((a.age > a.life || (a.task !== 'replete' && rnd() < 0.004 * d)) && !a.carry && !a.hitch && !a.rider) antDies(a);
    if (a.crop > 0 && a.task !== 'forage') a.crop = Math.max(0, a.crop - d * 3);
  }
  ANTS = ANTS.filter((a) => !a.dead);
  // honeypot: young workers become repletes when sugar is plentiful
  if (W.sp.id === 'honeypot' && n >= 16 && C.sugar > 10 && chamberFor('replete')) {
    const reps = ANTS.filter((a) => a.task === 'replete').length;
    if (reps < Math.max(2, n * 0.12)) {
      const c = ANTS.find((a) => a.task !== 'queen' && a.task !== 'replete' && !a.carry && a.callow < 0.3 && a.age < 20 && (a.caste === 'major' || chance(0.3)));
      if (c) { TASKN[c.task] = Math.max(0, (TASKN[c.task] || 1) - 1); c.task = 'replete'; c.st = ''; c.spot = null; c.fk = null; c.goal = null; c.swell = 0.15; C.sugar -= 1; }
    }
  }
  if (C.light === 'red' && !C.redSeen) { C.redSeen = true; emit('redlight', 0, 0); }
  computeNeeds();
  C.acc5 += 1;
  if (C.acc5 >= 5) { C.acc5 = 0; growPlan(); recountTasks(); compactItems(); compactFrontier(); C.water = nestWater(); trimCrumbs(); callowEvent(); }
}
function callowEvent() {
  const c = ANTS.find((a) => a.callow > 0.4);
  if (c) emit('callow', c.x, c.y);
  if (W.sp.id === 'honeypot' && inForageHours()) {
    const f = ANTS.find((a) => a.task === 'forage' && a.y > groundAt(a.x) - 0.3);
    if (f && (hourNow() >= 18 || hourNow() < 7)) emit('nocturnal', f.x, f.y);
  }
  if (W.sp.id === 'carpenter') { const g = EL.find((e) => e.gallery && elDugFrac(e) > 0.6); if (g) emit('gallery', g.cx, g.cy); }
}
function nestWater() {
  // average damp of the substrate right next to the tunnels
  let s = 0, n = 0;
  for (let k = GW * 2 + 1; k < GN - GW * 2; k += 37) {
    if (mat[k] !== 0) continue;
    const i = k % GW, j = (k / GW) | 0;
    if ((j + 0.5) * CS > groundEff[i] - 2) continue;
    for (const q of [k - 2, k + 2, k - GW * 2, k + GW * 2]) { const m = mat[q]; if (m !== 0 && m !== M_STONE && m !== M_FUNGUS) { s += wet[q]; n++; } }
  }
  return n ? s / n : 0.5;
}
function chamberArea() {
  let a = 0;
  for (const e of EL) if (e.kind === 'chamber') a += e.dug * CS * CS;
  return a;
}
function growPlan() {
  // the plan is dug in order: the next element opens once the one before it is mostly dug, so it always
  // starts from open space. An element nobody can reach for several minutes is skipped.
  for (const e of openEls()) {
    let face = false;
    for (let n = 0; n < e.cells.length && !face; n++) if (frontF[e.cells[n]]) face = true;
    e.stall = face ? 0 : (e.stall || 0) + 1;
    if (e.stall > 60 || (e.stall > 12 && elDugFrac(e) > 0.6)) e.done = true;
  }
  const open = openEls();
  const n = workers();
  const demand = (n + broodCount() * 0.25) * AREA_PER_ANT;
  const last = EL.filter((e) => e.active).pop();
  const ready = !last || last.done || elDugFrac(last) > 0.6;
  if (ready && (open.length === 0 || (open.length < 2 && demand > chamberArea() * 0.9))) {
    const e = nextEl();
    if (e) activateEl(e);
  }
}

// ---- the fixed-step loop ----
let simSteps = 0;
function simStep() {
  simClock += SIM_DT; simSteps++;
  buildHash();
  for (let i = 0; i < ANTS.length; i++) { const a = ANTS[i]; if (!a.dead) antStep(a, SIM_DT); }
  fallStep();
  wetStep(SIM_DT * MIN_PER_SEC);
  C.min += SIM_DT * MIN_PER_SEC;
  if (C.min >= 1440) { C.min -= 1440; C.day++; }
  C.acc += SIM_DT;
  if (C.acc >= 1) { C.acc -= 1; colonySecond(); }
  flushDist();
  updateGround();
  flushNav();
  fieldTick();
  settleItems(30);
}

// ---------- phase helpers (objectives, doors, base lesson) ----------
const NEVER = () => false;
function resetHumans() { VIS.length = 0; HUM.length = 0; HUM.push(makeHuman(0), makeHuman(1)); }
function placeHuman(h, o) {
  const sp = o.spot ? SPOT[o.spot] : null;
  if (sp && o.kind === 'lie') { h.x = sp.x; h.z = sp.z; h.y = 0.68; h.h = 0; h.seat = o.spot; h.lying = true; }
  else if (sp && o.kind === 'seat') { h.x = sp.x; h.z = sp.z; h.y = 0; h.h = sp.h; h.seat = o.spot; }
  else if (sp) { h.x = sp.x; h.z = sp.z; h.h = sp.h || 0; } else { h.x = o.x; h.z = o.z; h.h = o.h || 0; }
  h.pose = o.pose || 'stand'; h.awake = o.awake !== false; h.sleep = h.awake ? 0 : 100; h.outfit = o.outfit || 'day'; h.carry = o.carry || null; humanPoseUpdate(h, 0, true);
}
function objDone(id) { const o = LESSON.obj.find(o => o.id === id); if (o && !o.done) { o.done = true; if (o.of) o.n = o.of; G.objFlash = 1.5; AU.objective(); if (LESSON.obj.every(o => o.done) && !G.canFinish) { G.canFinish = true; narr('CDS: Phase objectives met. Press PHASE COMPLETE, or stay for commendations.', null, 6); } } }
function objCount(id, n) { const o = LESSON.obj.find(o => o.id === id); if (!o || o.done) return; o.n = Math.min(o.of, n); G.objFlash = 0.8; if (o.n >= o.of) objDone(id); }
function extraDone(id) { const e = LESSON.extra.find(e => e.id === id); if (e && !e.done) { e.done = true; pop('COMMENDATION!', CAT.x, CAT.y + 0.85, CAT.z, 'good'); AU.ding(); G.objFlash = 1; } }
const allDone = () => LESSON.obj.every(o => o.done);
function closedDoorNearCat(front) { for (const k of front ? ['bed', 'bath', 'front'] : ['bed', 'bath']) { const d = DOORS[k]; if (d.open < 0.3 && !d.propped && Math.abs(CAT.z - d.z) < 1.3 && CAT.x > d.x0 - 0.5 && CAT.x < d.x1 + 0.5) return d; } return null; }
function doorSide(h, d) { return roomOf(h.x, h.z) === d.id ? [d.inX, d.inZ] : [d.outX, d.outZ]; }
function planDoorOpen(h, d) {
  const [x, z] = doorSide(h, d);
  setPlan(h, 'door', [stepSay(line(h, 'doorGo')), stepGo(x, z), { k: 'faceTo', x: (d.x0 + d.x1) / 2, z: d.z }, stepPose('door', 0.35), stepDo(() => { d.tgt = 1; d.by = null; d.keepClosed = false; AU.door(); h.stats.doors++; LESSON.onEvent('doorOpened', { h, d }); }), stepSay(line(h, 'doorOpen')), stepWait(0.8, 'stand')], 2);
}
function genericDoorDemand(h, type, m) {
  if (type !== 'paw' && !type.startsWith('meow')) return null;
  const d = (m && m.door) || closedDoorNearCat(); if (!d || d.id === 'front') return null;
  if (!h.awake || h.pinned || h.pri >= 2 || HUM.some(o => o.planName === 'door')) return null;
  return { id: 'door:' + d.id, train: 'door', will: h.id ? 70 : 55, comply: hh => planDoorOpen(hh, d) };
}
function baseLesson(o) {
  return Object.assign({
    sleepy: false, lampsOn: [], tod() { return TOD.day; }, schedule(h) { setPlan(h, 'idle', [stepWait(2, 'stand')]); }, demandFor(h, t, m) { return genericDoorDemand(h, t, m); },
    onStim() { }, onEvent() { }, onWake(h) { humanSay(h, line(h, 'wake')); }, update() { }, context() { return null; }, status() { return ''; }, finishExtras() { },
    onDeadline() { finishLesson(allDone(), 'time'); }
  }, o);
}
const bedSpot = h => h.id ? 'bedD' : 'bedM';


// ---------- Operation Blackout: the grid, gnawing, the feeder, Gary, the neighbours, Duke ----------
const S = { chaos: 0, cut: 0, zaps: 0, soaks: 0, seeds: 0, stashed: 0, chits: 0, outside: new Set(), events: [] };
// ===== climbables =====
const CLIMB = [];
function buildClimb() { CLIMB.length = 0; for (const p of POLES) CLIMB.push(p); for (const t of TREES) CLIMB.push(t); CLIMB.push(FEEDERPOLE); }
const FEEDERPOLE = { id: 'feeder', x: FEEDER.x, z: FEEDER.z, top: FEEDER.top, r: 0.06, kind: 'pole', feeder: true };
// ===== wires and the grid =====
const WIRES = [];
const XF = { P2: ['gary'], P3: ['kow'], P4: ['hen'], P5: ['aber', 'shah'] };
function buildWires() {
  WIRES.length = 0;
  const top = p => [p.x, p.top, p.z];
  const span = (id, a, b, ea, eb, o) => { const w = Object.assign({ id, a, b, ea, eb, L: hyp(b[0] - a[0], b[1] - a[1], b[2] - a[2]), sag: 0.55, primary: true, cut: false, cutT: 0, guard: false }, o); WIRES.push(w); return w; };
  span('S0', [-2, 7.2, 46], top(POLES[0]), null, POLES[0]);
  for (let i = 1; i < POLES.length; i++) span('S' + i, top(POLES[i - 1]), top(POLES[i]), POLES[i - 1], POLES[i]);
  for (const pid in XF) {
    const p = POLES.find(q => q.id === pid); p.xf = true;
    for (const hk of XF[pid]) {
      const h = HOUSES[hk], [lx, lz] = toLocal(h, p.x, p.z), cx = clamp(lx, -h.w / 2 + 0.6, h.w / 2 - 0.6), cz = clamp(lz, -h.d / 2, h.d / 2);
      const ex = Math.abs(lx) - h.w / 2 > Math.abs(lz) - h.d / 2 ? Math.sign(lx) * (h.w / 2) : cx, ez = Math.abs(lx) - h.w / 2 > Math.abs(lz) - h.d / 2 ? cz * 0.5 : Math.sign(lz) * (h.d / 2);
      const wpt = toWorld(h, ex, ez);
      span('D_' + hk, [p.x, p.top - 1.0, p.z], [wpt[0], EAVE + 0.35, wpt[1]], p, h, { primary: false, sag: 0.45, house: hk });
    }
  }
  for (const k in HOUSES) { HOUSES[k].house = true; }
}
const poleIndex = p => POLES.indexOf(p);
function polePowered(p) { const i = poleIndex(p); for (let k = 0; k <= i; k++) if (WIRES[k].cut) return false; return true; }
function housePowered(h) { const d = WIRES.find(w => w.house === h.key); return polePowered(d.ea) && !d.cut; }
function gridUpdate() {
  for (const k in HOUSES) {
    const h = HOUSES[k], on = housePowered(h);
    if (h.power && !on) { h.power = false; h.offT = G.time; houseLost(h); }
    else if (!h.power && on) h.power = true;
  }
}
const darkCount = () => Object.values(HOUSES).filter(h => !h.power).length;
function chaos(n, label, x, y, z) { S.chaos += n; if (label) { pop(x, y, z, label + ' +' + n, 'good'); S.events.push(label); } }
const OFFLINES = {
  gary: ['Not AGAIN.', 'Is it the squirrels? It\'s the squirrels.', 'I pay my bill!'],
  kow: ['MOM! THE WIFI!', 'Is the internet out for everyone?', 'Honey, did you pay the electric?'],
  hen: ['Oh, come on.', 'The freezer! The FREEZER!', 'Is it just us?'],
  aber: ['My stories!', 'Hello? Hello? Is anyone there?', 'This never happened in 1974.'],
  shah: ['Did a fuse go?', 'The fridge is beeping.', 'Everyone keep calm, the brisket is fine.']
};
function houseLost(h) {
  AU.sfx('powerdown', h.x, h.z); chaos(10, 'LIGHTS OUT: ' + h.short, h.x, EAVE + 1.5, h.z);
  if (LESSON.onHouseOff) LESSON.onHouseOff(h);
  const r = RES[h.key]; if (!r) return;
  later(rr(2.5, 5), () => { if (G.phase !== 'play' || r.planName === 'chase' || r.planName === 'soak') return; residentOut(r, h); });
}
function residentOut(r, h) {
  r.visible = true; r.active = true; r.x = h.door[0]; r.z = h.door[1]; r.y = 0; r.h = h.ang;
  if (!S.outside.has(h.key)) { S.outside.add(h.key); chaos(5, h.short + ' IS OUTSIDE', r.x, 2, r.z); if (LESSON.onOutside) LESSON.onOutside(h); }
  const wire = WIRES.find(w => w.house === h.key);
  setPlan(r, 'check', [st.go(h.yard[0], h.yard[1]), st.face(wire.a[0], wire.a[2]), st.say(pick(OFFLINES[h.key])), st.pose('look', 3), st.pose(rnd() < 0.5 ? 'phone' : 'shrug', 4), st.say(h.power ? 'Oh, it\'s back.' : 'Unbelievable.'), st.pose('stand', 4), st.go(h.door[0], h.door[1]), st.do(hh => { hh.visible = false; hh.active = false; })], 2);
}
// ===== gnawing =====
function gnawLabel() { const w = SQ.wire; if (!w) return null; return w.guard ? 'ARMOURED LINE' : w.primary ? 'GNAW THE MAIN LINE' : 'GNAW THE WIRE'; }
function startGnaw() {
  const w = SQ.wire; if (!w || SQ.act) return;
  if (w.guard) { pop(SQ.x, SQ.y + 0.4, SQ.z, 'ARMOURED. FIND ANOTHER WAY.', 'bad'); AU.sfx('clank'); return; }
  sqAct('gnaw', w.primary ? 2.4 : 1.6, () => cutWire(w));
  AU.sfx('gnaw', SQ.x, SQ.z);
}
function cutWire(w) {
  w.cut = true; w.cutT = G.time; w.cutS = SQ.s; S.cut++;
  for (let i = 0; i < 26; i++) SPARKS.push({ x: SQ.x, y: SQ.y, z: SQ.z, vx: rr(-3, 3), vy: rr(0, 4), vz: rr(-3, 3), t: 0 });
  AU.sfx('snapwire', SQ.x, SQ.z);
  if (w.primary) { S.zaps++; SQ.crisp = 18; sqFall(); SQ.vy = 2; SQ.act = { kind: 'stun', t: 0, d: 1.5 }; pop(SQ.x, SQ.y + 0.6, SQ.z, 'ZAP!', 'bad'); AU.sfx('zap', SQ.x, SQ.z); narr(pick(['Main line severed. Agent Hazel is now slightly crispy.', 'ZAP. The fur will grow back. Probably.'])); }
  else { sqFall(); pop(SQ.x, SQ.y + 0.6, SQ.z, 'SNIP', 'good'); }
  chaos(w.primary ? 15 : 5, w.primary ? 'MAIN LINE DOWN' : 'LINE CUT', SQ.x, SQ.y + 0.8, SQ.z);
  gridUpdate();
  if (LESSON.onCut) LESSON.onCut(w);
}
const SPARKS = [];
function sparksUpdate(dt) { for (let i = SPARKS.length - 1; i >= 0; i--) { const p = SPARKS[i]; p.t += dt; p.vy -= 9.8 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.t > 0.8 || p.y < 0) SPARKS.splice(i, 1); } }
function drawWires() {
  const col = COL.wire;
  for (const w of WIRES) {
    if (!w.cut) {
      const n = w.primary ? 12 : 10; let prev = wirePt(w, 0, [0, 0, 0]);
      for (let i = 1; i <= n; i++) { const p = wirePt(w, w.L * i / n, [0, 0, 0]); limb(prev[0], prev[1], prev[2], p[0], p[1], p[2], w.guard ? 0.05 : 0.025, w.guard ? C('#3a5a8a') : col); prev = p; }
    } else {
      // dangling ends swing from each anchor
      const sw = Math.sin((G.time - w.cutT) * 3) * Math.exp(-(G.time - w.cutT) * 0.5) * 0.6;
      for (const [P, s] of [[w.a, w.cutS], [w.b, w.L - w.cutS]]) { if (!P) continue; const len = Math.min(s, P[1] - 0.2); limb(P[0], P[1], P[2], P[0] + sw * 0.6, P[1] - len, P[2] + sw * 0.3, 0.025, col); }
    }
  }
  TGT = SET.dynN; for (const p of SPARKS) sph(p.x, p.y, p.z, 0.04, C('#ffe27a', 1.4)); TGT = SET.dyn;
}
// ===== the feeder and the stash =====
function drawFeeder() {
  const F = FEEDER, spin = F.spinner && HOUSES.gary.power ? CLOCK.t * 9 : 0;
  cyl(F.x, F.top / 2, F.z, 0.05, F.top, C('#3a3a3a'));
  if (F.baffle) put('cone', F.x, 1.2, F.z, 0, Math.PI, 0, 0.9, 0.35, 0.9, C('#7a8590'));
  pushXf(F.x, F.top, F.z, spin);
  box(0, 0.08, 0, 0.42, 0.16, 0.42, C('#c94a3a')); box(0, 0.2, 0, 0.34, 0.12, 0.34, C('#e6d27a')); put('cone', 0, 0.36, 0, 0, 0, 0, 0.6, 0.18, 0.6, C('#2f6a3a'));
  if (F.spinner) { for (let i = 0; i < 4; i++) box(Math.sin(i * 1.57) * 0.3, 0.04, Math.cos(i * 1.57) * 0.3, 0.06, 0.02, 0.2, C('#9aa0a6')); }
  popXf();
  // the sign is strapped to the pole with two clamps, facing the street
  signBoard(F.x + 0.1, 1.0, F.z, Math.PI / 2, 0.36, 0.36, ATLAS.rects.sign_PROOF, C('#ffffff'), 0.03);
  for (const y of [0.88, 1.12]) { cyl(F.x, y, F.z, 0.065, 0.03, C('#8a8f96')); box(F.x + 0.06, y, F.z, 0.08, 0.03, 0.05, C('#8a8f96')); }
}
function stealSeed() { if (SQ.act) return; if (SQ.cheeks >= 6) { pop(SQ.x, SQ.y + 0.5, SQ.z, 'CHEEKS FULL', 'bad'); return; } sqAct('steal', 0.45, () => { SQ.cheeks++; S.seeds++; chaos(2, null); pop(SQ.x, SQ.y + 0.5, SQ.z, 'SEED ' + SQ.cheeks + '/6', 'good'); AU.sfx('nom', SQ.x, SQ.z); if (LESSON.onSeed) LESSON.onSeed(); }); }
const atHollow = () => SQ.mode === 'climb' && SQ.on === HQ && Math.abs(SQ.y - HOLLOW_Y) < 0.7;
function stash() { if (SQ.act || !SQ.cheeks) return; sqAct('stash', 0.8, () => { S.stashed += SQ.cheeks; pop(SQ.x, SQ.y + 0.5, SQ.z, 'STASHED ' + SQ.cheeks, 'good'); SQ.cheeks = 0; AU.sfx('stash', SQ.x, SQ.z); if (LESSON.onStash) LESSON.onStash(); }); }
// ===== people =====
const RES = {};
const GARY = makeHuman({ name: 'Gary', skin: C('#efc2a0'), hair: C('#6a5a4a'), hairStyle: 'bald', top: C('#3f6f4f'), bottom: C('#c9b88a'), mustache: true, glasses: true, voice: 0.85, visible: false, active: false, runSpd: 3.2, outside: true });
GARY.hold = h => { if (h.soaker) { const w = h.handW; pushXf(w[0], w[1], w[2], h.h); box(0, 0, 0.1, 0.1, 0.12, 0.5, C('#3fae5a')); cyl(0, 0.12, 0.05, 0.08, 0.12, C('#f2a33a')); cyl(0, 0, 0.38, 0.03, 0.1, C('#f2a33a'), Math.PI / 2); popXf(); } if (h.flash) { const w = h.handW; cyl(w[0], w[1], w[2], 0.04, 0.2, C('#333'), Math.PI / 2, 0, h.h); } };
RES.gary = GARY;
RES.kow = makeHuman({ name: 'Mr. Kowalski', skin: C('#f0c4a2'), hair: C('#7a5a3c'), hairStyle: 'short', top: C('#4a7bb5'), bottom: C('#3b3f52'), visible: false, active: false, outside: true });
RES.hen = makeHuman({ name: 'Mr. Henderson', skin: C('#c98a64'), hair: C('#2a1d18'), hairStyle: 'short', top: C('#b23a3a'), bottom: C('#2f3a44'), visible: false, active: false, outside: true, voice: 0.9 });
RES.aber = makeHuman({ name: 'Mrs. Abernathy', skin: C('#f0d0b8'), hair: C('#e8e4dc'), hairStyle: 'curly', top: C('#9a6a9a'), bottom: C('#6a4a6a'), visible: false, active: false, outside: true, voice: 1.4, walkSpd: 0.9, glasses: true });
RES.shah = makeHuman({ name: 'Mr. Shah', skin: C('#a8704c'), hair: C('#1e1612'), hairStyle: 'short', top: C('#e8e0c8'), bottom: C('#3a4a5e'), visible: false, active: false, outside: true, voice: 1.0, mustache: true });
for (const k in RES) RES[k].schedule = h => { if (h.visible && !h.stay) setPlan(h, 'idle', [st.pose('stand', 2)], 0); };
const GUESTS = [];
for (let i = 0; i < 4; i++) GUESTS.push(makeHuman({ name: 'Guest', skin: pick([C('#f0c4a2'), C('#c98a64'), C('#8a5a3c')]), hair: pick([C('#2a1d18'), C('#7a5a3c'), C('#d8c48a')]), hairStyle: pick(['short', 'long', 'bun', 'curly', 'pony']), top: pick([C('#4a7bb5'), C('#c96f4a'), C('#5f8f4e'), C('#d8b45a')]), bottom: C('#3b3f52'), visible: false, active: false, outside: true }));
// ===== Gary and his super soaker =====
const DROPS = [];
function garyUpdate(dt) {
  const g = GARY, q = SQ;
  const nearFeeder = d2(q.x, q.z, FEEDER.x, FEEDER.z) < 2.2 && (q.mode === 'feeder' || q.on === FEEDERPOLE || q.mode === 'ground');
  if (!g.visible) {
    // a chitter from somewhere else sends him to the front window for a while: the feeder goes unwatched
    g.distract = Math.max(0, (g.distract || 0) - dt);
    g.watch = nearFeeder && !LESSON.garyAway && g.distract <= 0 ? (g.watch || 0) + dt : Math.max(0, (g.watch || 0) - dt * 0.6);
    if (g.watch > (LESSON.garyWatch || 4.5)) { g.watch = 0; garyOut('soak'); }
    return;
  }
  // outside: spray the squirrel if close and visible
  g.sprayT = Math.max(0, (g.sprayT || 0) - dt);
  const d = d2(g.x, g.z, q.x, q.z), seen = sees(g, q.x, q.z, 14, 1.6);
  if (g.planName === 'soak' && seen && d < 7.5 && q.y < 5 && g.sprayT <= 0) {
    g.h = angAppr(g.h, angTo(g.x, g.z, q.x, q.z), dt * 8); g.pose = 'spray';
    for (let k = 0; k < 2; k++) { const w = g.handW, tx = q.x + rr(-0.2, 0.2), ty = q.y + 0.15, tz = q.z + rr(-0.2, 0.2), T = Math.max(0.25, d / 9); DROPS.push({ x: w[0], y: w[1], z: w[2], vx: (tx - w[0]) / T, vy: (ty - w[1]) / T + 4.9 * T, vz: (tz - w[2]) / T, t: 0 }); }
    AU.loop('soaker', 0.08, 2600, 1);
  } else AU.loop('soaker', 0);
  for (let i = DROPS.length - 1; i >= 0; i--) {
    const p = DROPS[i]; p.t += dt; p.vy -= 9.8 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    if (hyp(p.x - q.x, p.y - q.y - 0.15, p.z - q.z) < 0.3) { DROPS.splice(i, 1); if (q.soak <= 0) soaked(); else q.soak = 5; continue; }
    if (p.y < 0 || p.t > 1.6) DROPS.splice(i, 1);
  }
}
function soaked() {
  const q = SQ; q.soak = 5; S.soaks++; const lost = Math.min(2, q.cheeks); q.cheeks -= lost;
  pop(q.x, q.y + 0.6, q.z, lost ? 'SOAKED! DROPPED ' + lost : 'SOAKED!', 'bad'); AU.sfx('splat', q.x, q.z);
  hsay(GARY, pick(['HA! Take THAT!', 'Not today, rodent!', 'Squirrel-proof, my foot. GARY-proof!', 'Back to the woods with you!']));
  if (q.mode === 'feeder' || q.mode === 'climb' && q.on === FEEDERPOLE) sqFall();
  if (LESSON.onSoak) LESSON.onSoak();
}
function garyOut(why) {
  const g = GARY, h = HOUSES.gary; g.visible = true; g.active = true; g.x = h.door[0]; g.z = h.door[1]; g.y = 0; g.h = h.ang; g.soaker = why === 'soak'; g.flash = why === 'check' && NIGHT;
  if (why === 'soak') {
    hsay(g, pick(['THERE you are.', 'I SEE you!', 'Not my feeder. NOT MY FEEDER.']));
    setPlan(g, 'soak', [st.go(FEEDER.x + 1.5, FEEDER.z + 1.2, { run: true }), st.until((hh, dt) => { hh.t2 = (hh.t2 || 0) + dt; const q = SQ; if (d2(hh.x, hh.z, q.x, q.z) > 6 && q.y < 4 && hh.t2 < 14) { hh.h = angAppr(hh.h, angTo(hh.x, hh.z, q.x, q.z), dt * 6); const nx = hh.x + Math.sin(hh.h) * hh.runSpd * 0.8 * dt, nz = hh.z + Math.cos(hh.h) * hh.runSpd * 0.8 * dt; if (navFree(...navCell(nx, nz))) { hh.x = nx; hh.z = nz; } hh.spd = 2.4; humanCollide(hh); } return hh.t2 > 15; }, 'spray', 30),
      st.do(hh => { hh.t2 = 0; hsay(hh, 'And STAY out.'); }), st.go(h.door[0], h.door[1]), st.do(hh => { hh.visible = false; hh.active = false; hh.soaker = false; })], 5);
    narr('Gary has the super soaker. Get high, get gone.');
    if (!S.outside.has('gary')) { S.outside.add('gary'); chaos(5, 'GARY IS OUTSIDE', g.x, 2, g.z); if (LESSON.onOutside) LESSON.onOutside(h); }
  } else residentOut(g, h);
}
// ===== Duke, the Shahs' boxer =====
const DUKE = { on: false, x: 22, z: 6, h: 0, ph: 0, state: 'garage', t: 0, barkT: 0, tx: 0, tz: 0 };
function dukeUpdate(dt) {
  const d = DUKE; if (!d.on || d.state === 'garage') return; d.t += dt; d.barkT -= dt;
  const q = SQ, dq = d2(d.x, d.z, q.x, q.z);
  let tx = d.tx, tz = d.tz, sp = 2.2;
  if (dq < 16) { tx = q.x; tz = q.z; sp = q.mode === 'ground' ? 6.0 : 3.0; if (q.mode !== 'ground' && dq < 3 && d.barkT <= 0) { d.barkT = 0.6; AU.sfx('woof', d.x, d.z); pop(d.x, 1.0, d.z, 'WOOF', 'bad'); } }
  else if (d.t > 3) { d.t = 0; d.tx = rr(-12, 24); d.tz = rr(-20, 14); }
  if (q.mode !== 'ground' && dq < 1.6) sp = 0;
  const a = angTo(d.x, d.z, tx, tz); d.h = angAppr(d.h, a, dt * 6);
  if (sp > 0 && d2(d.x, d.z, tx, tz) > 0.6) { const p = { x: d.x + Math.sin(d.h) * sp * dt, z: d.z + Math.cos(d.h) * sp * dt }; collideGround(p, 0.35); d.x = p.x; d.z = p.z; d.ph += dt * sp * 3.2; }
  if (q.mode === 'ground' && dq < 0.55 && !q.act) { q.act = { kind: 'stun', t: 0, d: 1.0 }; pop(q.x, 0.8, q.z, 'SLOBBERED', 'bad'); AU.sfx('woof', d.x, d.z); q.cheeks = Math.max(0, q.cheeks - 1); q.x += Math.sin(d.h) * 1.2; q.z += Math.cos(d.h) * 1.2; }
  if (LESSON.onDuke) LESSON.onDuke(d, dt);
}
function drawDuke() {
  const d = DUKE; if (!d.on || d.state === 'garage') return; const mv = true;
  pushXf(d.x, 0, d.z, d.h); const col = C('#b8783e');
  put('sph', 0, 0.55, 0, 0, 0, 0, 0.42, 0.42, 0.85, col); sph(0, 0.58, 0.3, 0.24, col);
  for (const [lx, lz, o] of [[0.14, 0.28, 0], [-0.14, 0.28, Math.PI], [0.14, -0.28, Math.PI], [-0.14, -0.28, 0]]) { const s = Math.sin(d.ph + o) * 0.35; limb(lx, 0.5, lz, lx, 0.04, lz + s * 0.2, 0.06, col); sph(lx, 0.04, lz + s * 0.2, 0.065, C('#f2ead8')); }
  sph(0, 0.85, 0.5, 0.17, col); put('sph', 0, 0.8, 0.66, 0, 0, 0, 0.16, 0.13, 0.12, C('#2a1d18')); for (const s of [-1, 1]) { put('box', s * 0.13, 0.95, 0.45, 0, 0, s * 0.4, 0.04, 0.12, 0.08, C('#8a5a2e')); sph(s * 0.06, 0.9, 0.62, 0.025, C('#111')); }
  limb(0, 0.65, -0.4, 0, 0.8 + Math.sin(CLOCK.t * 14) * 0.05, -0.55, 0.035, col);
  popXf();
}
// ===== chitter =====
function chitter() {
  if (SQ.chitT > 0 || SQ.act) return; SQ.chitT = 0.9; S.chits++;
  AU.sfx('chitter', SQ.x, SQ.z); pop(SQ.x, SQ.y + 0.55, SQ.z, pick(['CHK-CHK-CHK', 'chitter!', 'KUK-KUK', 'NYAH']), 'cat');
  for (const h of HUMS) if (h.visible && h.active !== false && d2(h.x, h.z, SQ.x, SQ.z) < 12) { h.look = { x: SQ.x, z: SQ.z }; later(2, () => h.look = null); }
  const awayFromFeeder = d2(SQ.x, SQ.z, FEEDER.x, FEEDER.z) > 6;
  if (!GARY.visible && awayFromFeeder && !LESSON.garyAway) {
    // decoy: he goes to the front window to glare at you instead of watching the feeder
    const first = !GARY.distractUsed; GARY.distract = 8; GARY.watch = 0; GARY.distractUsed = true;
    if (first) narr('Gary is glaring out of his front window at you. The feeder is unwatched for a few seconds.');
  } else if (GARY.visible && d2(GARY.x, GARY.z, SQ.x, SQ.z) < 18) {
    if (rnd() < 0.6) hsay(GARY, pick(['Are you MOCKING me?', 'Oh, you think that\'s funny?', 'I\'ll get you, you little—']));
    if (awayFromFeeder && GARY.soaker) {
      // decoy while he's outside: he stomps off after the noise and leaves the feeder alone
      const tx = SQ.x, tz = SQ.z, hd = HOUSES.gary;
      setPlan(GARY, 'decoy', [st.go(tx + rr(-1, 1), tz + rr(-1, 1), { run: true, near: 1.5 }), st.pose('look', 3), st.say(pick(['Where did it GO?', 'I know you\'re up there.', 'Show yourself!'])), st.pose('angry', 2), st.go(hd.door[0], hd.door[1]), st.do(hh => { hh.visible = false; hh.active = false; hh.soaker = false; })], 5);
      if (!GARY.decoyUsed) { GARY.decoyUsed = true; narr('Gary is chasing the noise. The feeder is all yours.'); }
    } else if (GARY.planName !== 'soak' && GARY.planName !== 'decoy') { setPlan(GARY, '', [], 0); garyOut('soak'); }
  }
  if (DUKE.on && DUKE.state === 'loose' && d2(DUKE.x, DUKE.z, SQ.x, SQ.z) < 22) { DUKE.tx = SQ.x; DUKE.tz = SQ.z; DUKE.t = 0; }
  if (LESSON.onChitter) LESSON.onChitter();
}

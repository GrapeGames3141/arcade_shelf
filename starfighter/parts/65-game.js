// The run of a mission: stages, checkpoints, radio, upgrade picks, losing the turret, results.
const PROG = Object.assign({ open: 0, best: {}, start: {}, done: 0 }, SAVE.get('prog', {}));
if (!PROG.v) { PROG.v = 2; if (PROG.open > 1) PROG.open++; for (const k of ['best', 'start']) for (let i = 4; i > 2; i--) { if (PROG[k][i - 1]) PROG[k][i] = PROG[k][i - 1]; delete PROG[k][i - 1]; } for (const i of [3, 4]) if (PROG.start[i]) PROG.start[i].m = i; }   // progress from before the ring mission: what came after the Shoals moves up one place
let CAMP = SAVE.get('camp', null); if (CAMP && !CAMP.v && CAMP.m > 1) CAMP.m++;            // where CONTINUE goes: { m, s, score, have, n, hull, heavy, stats }
const RADIO = { q: [], cur: null };
function SAY(who, text) { RADIO.q.push({ who, text, t: 0, T: 2.1 + text.length * .050 }); if (RADIO.q.length > 4) RADIO.q.shift(); }
function radioStep(dt) { const R = RADIO; if (R.cur) { R.cur.t += dt; if (R.cur.t > (R.q.length ? R.cur.T * .72 : R.cur.T)) R.cur = null; } if (!R.cur && R.q.length) { R.cur = R.q.shift(); SND.play('radio'); } }
const freshStats = () => ({ hits: 0, crits: 0, shots: 0, heavy: 0, ports: 0, back: 0, stops: 0, kills: 0, blocks: 0, hurt: 0, gens: 0, dmg: 0, time: 0, falls: 0 });

function clearWorld() {
  for (const L of [SHIPS, TG, ES, SHOTS, SEEK, HOLES, ARCS, LANCES, TIMERS, PROPS, BELTS]) L.length = 0; fxClear(); fieldSetup(null); bgSetup([]); RADIO.q.length = 0; RADIO.cur = null; WEP.beam = null; PULSE.t = -1; WEP.heat = WEP.lock = 0; BR.on = false; BR.broken = 0; BR.k = 0; G.co = G.wait = G.pick = null; G.side = []; G.beams = []; G.cam = null; G.flag = G.flagT = G.ally = null; G.cold = false; G.ended = false; HUD.clear();
}
function setEnv(m) { const M = MISSIONS[m], E = M.env, D = SKIES[M.sky]; Object.assign(ENVR, { sun: D.sun, sunC: E.sunC, exp: E.exp || 1, plD: E.plD, plC: E.plC, haze: E.haze, hazeD: E.hazeD, lift: E.lift, gain: E.gain, dust: E.dust, gas: E.gas || null, ice: E.ice ? Object.assign({}, E.ice) : null, ambU: E.ambU || [.012, .014, .020], ambD: E.ambD || [.008, .008, .012], envK: 1, sunK: 1 }); }
// which hulls a mission needs, and at what detail; everything is built behind the loading screen, never during a fight
const NEED = { ringrun: ['gorge0', 'gorge1', 'gorge2', 'gorge3', 'arch0', 'arch1', 'arch2', 'needle0', 'needle1', 'needle2', 'rig', 'moon', 'corvette', 'courier'], light: ['dock', 'harbor', 'corvette', 'frigate', 'cruiser'], shoals: ['hulk', 'gut0', 'gut1', 'gut2', 'frigate', 'corvette', 'carrier'], yards: ['ring', 'hulk', 'corvette', 'frigate', 'monitor', 'petal', 'lens2'], demand: ['corvette', 'harbor', 'cruiser', 'demand', 'bore0', 'bore1', 'bore2', 'coil', 'tgun', 'blade', 'collar', 'lens2'] };
const LODS = { bore0: [1, 0], bore1: [1, 0], bore2: [1, 0], coil: [0], tgun: [0], gorge0: [1, 0], gorge1: [1, 0], gorge2: [1, 0], gorge3: [1, 0], arch0: [1, 0], arch1: [1, 0], arch2: [1, 0], needle0: [1, 0], needle1: [1, 0], needle2: [1, 0], rig: [0], moon: [0], dock: [1, 0], ring: [0], hulk: [1, 0], gut0: [1, 0], gut1: [1, 0], gut2: [1, 0], petal: [0], lens2: [0], blade: [0], collar: [0] };
async function loadMission(m, step) {
  const M = MISSIONS[m], L = []; setEnv(m); for (const k of ['odds', 'canopy', 'barrel', 'lancer', 'cryo', 'lens', 'lock']) L.push([k, 0]); for (const c of new Set([...NEED[M.id], ...M.bg.map(b => b[0])])) for (const l of LODS[c] || (NEED[M.id].includes(c) ? [2, 1, 0] : [2])) L.push([c, l]);
  const keep = new Set(L.map(([c]) => c)); keep.add('fighter'); for (const k of Object.keys(GEOM)) { const c = k.split(':')[0]; if (!keep.has(c) && FLEET[c].r > 60) { dropMesh(k); } }
  const n = L.length + 14; let k = 0; await bakeSky(SKIES[M.sky], Math.min(QUALITY[QI].sky, gl.getParameter(gl.MAX_CUBE_MAP_TEXTURE_SIZE)), async (i, N) => { await gpuDone(); await step(14 / n * i / N, 'Charting the sky'); }); k = 14; if (M.env.ice) paintIce(); propsInit(); for (const [c, l] of L) { meshOf(c, l); k++; await step(k / n, 'Building the fleet'); }
}
let loadId = 0;
async function startMission(m, s, st, o) { // st: the state to begin with (score, upgrades, hull); o.quick skips the briefing card
  o = o || {}; const id = ++loadId; SND.music(0); G.state = 'load'; clearWorld(); HUD.screen('brief'); HUD.brief(m, !o.quick); POST.fade = 0; POST.fadeTo = 0; await pause0();
  await loadMission(m, async (k, t) => { HUD.load(k, t); await pause0(); }); if (id !== loadId) return; G.m = m; restore(st); G.mission = MISSIONS[m];
  if (!TEST) { G.state = 'warm'; resetScene(s); for (let i = 0; i < 2; i++) { gather(); render(.016); await gpuDone(); } G.state = 'load'; }
  if (id !== loadId) return; if (o.quick || TEST) beginStage(s); else { HUD.ready(() => beginStage(s)); }
}
const pause0 = () => new Promise(r => TEST ? r() : setTimeout(r, 8));
function restore(st) { st = st || { score: 0, have: {}, n: 0, hull: 100 }; G.score = st.score || 0; UP.have = Object.assign({}, st.have); UP.n = st.n || 0; WEP.heavy = st.heavy && (st.heavy === 'lance' || UP.have[st.heavy]) ? st.heavy : 'lance'; WEP.drones.length = 0; calcStats(); OWN.hull = Math.max(st.hull || 100, 60); OWN.sh = OWN.shMax; OWN.shT = 0; OWN.hits = []; OWN.rec = [0, 0, 0, 0]; OWN.lrec = 0; WEP.en = 100; WEP.pulseT = 0; G.stats = Object.assign(freshStats(), st.stats); G.mult = 1; G.chain = 0; G.chainT = 0; }
function resetScene(s) { clearWorld(); railReset(); const M = MISSIONS[G.m]; bgSetup(M.bg); G.slow = 1; if (M.init) M.init(); AIM.x = AIM.y = 0; AIM.tgt = null; OWN.aimP = null; POST.hurt = POST.shield = POST.flash = POST.grey = POST.white = POST.whiteTo = 0; ICE.glow = null; G.lamp = null; G.wave = null; setEnv(G.m); POST.crack = 0; camPlace(); }
function beginStage(s, keep) { // keep: walk straight on from the stage before
  if (!keep) resetScene(s); G.s = s; G.st = 0; G.taught = G.taught || {}; if (!keep) G.vents = undefined; G.safe = keep ? 0 : 3; G.state = 'play'; if (!keep) { HUD.screen('play'); G.shown = 0; } const M = MISSIONS[G.m]; CAMP = { m: G.m, s, score: G.score, have: Object.assign({}, UP.have), n: UP.n, hull: Math.round(Math.max(OWN.hull, 70)), heavy: WEP.heavy, stats: Object.assign({}, G.stats), v: 2 }; if (keep) { OWN.hull = Math.min(100, OWN.hull + 18); HUD.stage(M.stages[s].id); } SAVE.set('camp', CAMP); if (s === 0) { PROG.start[G.m] = CAMP; PROG.open = Math.max(PROG.open, G.m); SAVE.set('prog', PROG); } if (!keep && s) HUD.stage(M.stages[s].id); if (G.lastTry !== G.m + '.' + s) { G.lastTry = G.m + '.' + s; G.tries = 0; } G.mercy = [1, .84, .70, .58, .48, .40][Math.min(5, G.tries)]; G.side = []; G.co = { g: M.stages[s].run(), w: null };
}
// a mission opened without playing the ones before it: the score and upgrades someone would usually bring
const KIT = ['quad', 'swarm', 'cyc', 'shield', 'lens', 'pulse', 'regen', 'cap', 'cyc', 'cryo', 'sing', 'drone', 'lens', 'shield', 'ion', 'arc', 'mirror', 'cap', 'swarm', 'burn', 'phase', 'crew'];
function skipAhead(m) { const score = [0, 84000, 158000, 206000, 302000][m] || 0; let n = 0; while (NEXT(n) <= score) n++; const have = {}; for (const k of KIT.slice(0, n)) have[k] = (have[k] || 0) + 1; return { m, s: 0, score, have, n, hull: 100, heavy: 'swarm', stats: null, v: 2 }; }
const waitOf = (v) => typeof v === 'number' ? { t: 0, max: v } : typeof v === 'function' ? { t: 0, f: v, max: 240 } : { t: 0, f: v[0], max: v[1] };
function runOne(c, dt) { const w = c.w; if (w) { w.t += dt; if ((w.f && w.f()) || w.t >= w.max) c.w = null; else return false; } const r = c.g.next(); if (r.done) return true; c.w = waitOf(r.value); return false; }
function runStage(dt) { if (!G.co) return; G.st += dt; for (const c of G.side.slice()) if (runOne(c, dt)) G.side = G.side.filter(x => x !== c); const c = G.co; if (runOne(c, dt) && G.co === c) stageDone(); }
function stageDone() { const M = MISSIONS[G.m]; G.co = null; if (G.s + 1 < M.stages.length) beginStage(G.s + 1, true); else missionDone(); }
function rating(st) { const acc = st.shots ? Math.min(1, st.hits / st.shots) : 0, crit = st.hits ? st.crits / st.hits : 0; return clamp(acc / .60, 0, 1) * 28 + clamp(crit / .5, 0, 1) * 24 + clamp(1 - st.hurt / 160, 0, 1) * 30 + Math.max(0, 18 - st.falls * 7); }
const RANK = (v) => v >= 94 ? 'S' : v >= 78 ? 'A' : v >= 58 ? 'B' : 'C';
function missionDone() {
  const m = G.m, last = m === MISSIONS.length - 1, v = rating(G.stats), rk = RANK(v), b = PROG.best[m], st0 = PROG.start[m] || { score: 0 }, got = G.score - (st0.score || 0); G.state = 'results'; if (!b || got > b.score) PROG.best[m] = { score: got, rank: rk }; else if ('SABC'.indexOf(rk) < 'SABC'.indexOf(b.rank)) b.rank = rk; const tot = Object.assign({}, G.stats);
  if (!last) { PROG.open = Math.max(PROG.open, m + 1); CAMP = { m: m + 1, s: 0, score: G.score, have: Object.assign({}, UP.have), n: UP.n, hull: 100, heavy: WEP.heavy, stats: null, v: 2 }; PROG.start[m + 1] = CAMP; } else { PROG.done++; CAMP = null; PROG.total = Math.max(PROG.total || 0, G.score); } SAVE.set('prog', PROG); SAVE.set('camp', CAMP); SND.music(0); SND.play('stage'); HUD.results(m, tot, rk, got, last);
}
function ownDead() { if (G.state !== 'play') return; G.state = 'dead'; G.deadT = 0; G.pick = null; HUD.cards(null); G.stats.falls++; G.tries = (G.tries || 0) + 1; SND.play('boomXL'); SND.play('ownhull'); SND.music(0); POST.hurt = 1; CAM.shk = 1.5; for (let i = 0; i < 26; i++) part({ p: fpt(CAM.F, frr(-1.2, 1.2), frr(-.8, .7), 1.2), v: V.scl(rdir(), 2.2), life: frr(.5, 1.4), s0: .02, s1: .004, c0: [9, 4, 1.4], cell: SP_STREAK, add: 1, st: .04, near: 1, fr: 1 }); }
function retry() { const c = CAMP; if (!c) { HUD.toMenu(); return; } const t = { falls: (c.stats ? c.stats.falls : 0) + 1 }; c.stats = Object.assign(freshStats(), c.stats, t); restore(c); beginStage(c.s); }

// ---------- upgrade picks ----------
function openPick() { const L = drawCards(); if (!L.length) { UP.n++; healOwn(15); return; } G.pick = L; G.pickT = 0; HUD.cards(L); SND.play('pick'); }
function choosePick(i) { const L = G.pick; if (!L || !L[i] || G.pickT < .35) return false; G.pick = null; takeUpgrade(L[i].id); G.safe = Math.max(G.safe, 1.6); HUD.cards(null, i); G.calm = 0; return true; }

// ---------- one step of the whole game ----------
function step(dt) {
  const sl = G.pick ? .04 : G.state === 'dead' ? .30 : 1; G.slow = damp(G.slow, sl, G.pick ? 12 : 8, dt); const d = dt * G.slow; G.time += d; if (G.pick) G.pickT += dt; if (G.state === 'play') { G.stats.time += d; G.safe = Math.max(0, (G.safe || 0) - d); G.calm = (G.calm || 0) + dt; radioStep(d); }
  if (G.state === 'play') runStage(d); if (G.state !== 'play' && G.state !== 'dead') return; railStep(d); skyMove(d); viewStep(d); camPlace(); propsStep(d); shipsStep(d); for (const s of SHIPS) if (s.smoke.length) fireStep(s, d); shotsStep(d); lancesStep(d); aimStep(); weaponsStep(d); bgStep(d); fieldStep(d); iceLight(d); fxStep(d); sweepTargets(); postStep(d, dt); HUD.age(d);
  if (G.state === 'play' && !G.pick && !G.cold && G.calm > .5 && !LANCES.length && !G.ended && upgradeDue()) openPick(); if (G.state === 'dead') { G.deadT += dt; if (G.deadT > 2.4 && !G.deadShown) { G.deadShown = 1; HUD.screen('dead'); } } else G.deadShown = 0;
}
function postStep(d, dt) { const P = POST; P.hurt = Math.max(0, P.hurt - d * 1.5); P.shield = Math.max(0, (P.shield || 0) - d * 3); P.flash = Math.max(0, P.flash - d * 1.6); P.white = damp(P.white || 0, P.whiteTo || 0, P.whiteTo ? 7 : 1.7, d); P.fade = damp(P.fade, P.fadeTo || 0, 3.4, dt); if (Math.abs(P.fade - (P.fadeTo || 0)) < .01) P.fade = P.fadeTo || 0; P.crack = damp(P.crack, G.state === 'dead' ? 1 : smooth(48, 8, OWN.hull) * .8, 5, dt); P.grey = damp(P.grey, G.state === 'dead' ? .75 : OWN.hull < 25 ? .18 : 0, 2, dt); }

// ---------- everything the renderer needs for one frame ----------
function ownGather() {
  const F = OWN.F, burn = smooth(62, 8, OWN.hull) * .5, out = !!G.cam; DRAW.items.push({ m: meshOf('odds', 0), F, ext: [1, .4, burn, 0], near: 1, r: 110 }); const th = clamp(RAIL.sp / 60, .08, 1.5); for (const [i, [x, y, z, r]] of FLEET.odds.engines.entries()) { plume(fpt(F, x, y, z - .2), r * .9, V.neg(F.z), r * (5 + 6 * th), V.scl([.34, .70, 1], .35 + .75 * th), i * .3); if (i < 2) DRAW.lights.push({ p: fpt(F, x, y, z - r * 2.4), c: V.scl([.34, .70, 1], 5 * th), r: r * 9 }); }
  if (out) { DRAW.items.push({ m: meshOf('canopy', 0), F: { p: fpv(F, OWN.eye), x: fdir(F, [0, 0, -1]), y: F.y, z: fdir(F, [1, 0, 0]) }, ext: [1, 0, 0, 0], near: 1, r: 4 }); return; }
  const k = [CAM.tx / .985, CAM.ty / .5543, 1]; DRAW.items.push({ m: meshOf('canopy', 0), F: CAM.F, s: k, ext: [1, 0, burn * .6, 0], near: 1, r: 4 }); const n = STATS.barrels || 2, L2 = upN('lens'), cr = upN('cryo'); for (let i = 0; i < n; i++) { const g = gunFrame(i), P = { p: V.mad(g.p, g.z, -(OWN.rec[i] || 0) * .34), x: g.x, y: g.y, z: g.z }, e = [1, .1 + WEP.hot * 1.5, 0, 0]; DRAW.items.push({ m: meshOf('barrel', 0), F: P, ext: e, near: 1, r: 6 }); if (cr) DRAW.items.push({ m: meshOf('cryo', 0), F: P, ext: [1, 0, 0, 0], near: 1, r: 6 }); if (L2) DRAW.items.push({ m: meshOf('lens', 0), F: P, ext: [1, 0, 0, 0], near: 1, r: 6 }); }
  const l = lanceFrame(), e = clamp(WEP.en / 100, 0, 1), on = WEP.beam ? 2.2 : .25 + e * .9; DRAW.items.push({ m: meshOf('lancer', 0), F: { p: V.mad(l.p, l.z, -OWN.lrec * .4), x: l.x, y: l.y, z: l.z }, tint: [1, 1, 1, on], ext: [on, .1 + (WEP.beam ? 1 : 0), 0, 0], near: 1, r: 6 });
}
function gather() {
  const D = DRAW; D.items.length = 0; D.lights.length = 0; D.batches.length = 0; const LB = [...PROP.chunk, ...PROP.rock, ...PROP.rockS, ...Object.values(PROP.pm)]; for (const b of LB) b.clear(); bgGather(); propsGather(); shipsGather(); for (const s of SHIPS) { if (s.cls === 'monitor') monGather(s); else if (s.cls === 'demand') heartGather(s); } shotsGather(); lancesGather(); weaponsGather(); fieldGather(); if (!G.cam) dustGather(); if (G.beams) { for (const b of G.beams) b.step(b); G.beams = G.beams.filter(b => !b.gone); } ownGather(); if (G.lamp) for (const [x, z, k] of [[34, 95, 1], [18, 210, .8]]) DRAW.lights.push({ p: fpt(OWN.F, x, 12, z), c: V.scl(G.lamp, k), r: 190 }); fxGather(); for (const b of LB) if (b.n) { b.noSh = b.mesh.tris > 9000 && b.n > 10; D.batches.push(b); }
  // the shadow box follows whatever big thing fills the view
  let f = null, best = 0; for (const it of D.items) { if (it.near || it.far || !it.r || it.r < 60 || it.noSh) continue; const c = it.mid || it.F.p, d = V.dist(c, CAM.p), w = it.r / (d + it.r * .3) * (V.dot(V.sub(c, CAM.p), CAM.F.z) > -it.r * .4 ? 1 : .1); if (w > best) { best = w; f = it; } } D.focus = TRK.on ? { p: trackAt(TRK.s + 170).p, r: 235 } : f ? focusBox(f) : null;
}
function focusBox(it) { const d = V.dist(it.F.p, CAM.p), r = Math.min(it.r * 1.06, 430); if (it.r <= 430) return { p: it.F.p, r }; const h = finv(it.F, V.mad(CAM.p, CAM.F.z, 300)), z = clamp(h[2], -it.r + r * .8, it.r - r * .8); return { p: fpt(it.F, 0, 0, z), r }; }
// resolves once the graphics card has finished everything asked of it so far
const gpuDone = () => new Promise(r => { if (TEST || gl.isContextLost()) { r(); return; } const s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), t0 = performance.now(); gl.flush(); const q = () => { if (gl.isContextLost()) { r(); return; } if (gl.clientWaitSync(s, 0, 0) === gl.TIMEOUT_EXPIRED && performance.now() - t0 < 15000) setTimeout(q, 4); else { gl.deleteSync(s); r(); } }; setTimeout(q, 0); });

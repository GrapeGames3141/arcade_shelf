// Rules: the run, the player, the two weapons, fire damage, roots, townsfolk, explosives and pickups.
const DIFF = [ // take: damage to you; gap: how long they wind up and wait; cap: how many; waves: per root; shut: from this many dead roots on, a root closes up again at half; grip, near: how fast burnt and cut ground round a root comes back; heal: husk regrown a second
  { name: 'EASY', take: .5, hp: .8, cap: .75, grow: .5, gap: 1.35, boss: .75, waves: 2, shut: 9, calm: 9, grip: .5, near: .5, heal: 0 },
  { name: 'NORMAL', take: .85, hp: .95, cap: 1, grow: .62, gap: 1.1, boss: 1, waves: 2, shut: 2, calm: 7, grip: 1, near: .6, heal: 0 },
  { name: 'HARD', take: 1.45, hp: 1.1, cap: 1.45, grow: 1.15, gap: .85, boss: 1.35, waves: 3, shut: 0, calm: 5, grip: 2.5, near: 1.3, heal: 5 },
];
const baseMod = () => ({ grow: 1, dry: 1, spread: 1, burnT: 1, reach: 1, cut: 1, swing: 1, whirl: 0, blade: 0, harvest: 0, napalm: 0, flameR: 1, flame: 1, push: 0, tank: 100, pilot: 35, pilotR: 2.6, backdraft: 0, ashHurt: 0, firebreak: 0, burnTake: 1, burnDeal: 1, hp: 100, dashCd: 1, dashes: 1, picks: 1, magnet: 1 });
const G = { mode: 'menu', t: 0, diff: DIFF[1], di: 1, mod: baseMod(), cards: {}, roots: [], mobs: [], puffs: [], lobs: [], puddles: [], clouds: [], spikes: [], thorns: [], items: [], people: [], cars: [], grills: [], boss: null, pl: null, loop: 0, cp: null, queue: [], stats: null, wave: null };
const newStats = () => ({ time: 0, kills: {}, cut: 0, burnt: 0, freed: 0, lost: 0, taken: 0, deaths: 0, picks: [], booms: 0 });

function newPlayer() { return { x: LEVEL.start[0], z: LEVEL.start[1], a: LEVEL.start[2], y: 0, vx: 0, vz: 0, hp: G.mod.hp, fuel: 0, gun: false, sw: null, combo: 0, comboT: 0, fire: 0, fireT: 0, dash: 0, dashD: [0, 0], dashN: 1, dashT: 0, inv: 0, hurtT: 9, flash: 0, grab: null, kx: 0, kz: 0, lit: 0, step: 0, hot: 0, slow: 1, aim: PI, spd: 0, dead: 0, wet: 0 }; }
function startRun(o = {}) {
  RND = mulberry(o.seed || (TEST ? 5 : (Date.now() & 0xffffff) + 1)); G.di = o.diff === undefined ? G.di : o.diff; G.diff = DIFF[G.di]; const cp = o.cp || null; G.cp = cp; G.loop = cp ? cp.loop : o.loop || 0;
  G.cards = Object.assign({}, cp ? cp.cards : o.cards || {}); G.mod = cardMods(); G.stats = cp ? Object.assign(newStats(), cp.stats, { deaths: (cp.stats.deaths || 0) + (o.died ? 1 : 0) }) : newStats(); if (cp) { cp.stats = Object.assign({}, G.stats); cp.tries = (cp.tries || 0) + (o.died ? 1 : 0); } G.mercy = cp && G.di < 2 ? 1 - .12 * clamp(cp.tries, 0, 3) : 1; // dying at the same spot softens the next try
  levelBuild(); groundReset(); for (const k of ['mobs', 'puffs', 'lobs', 'puddles', 'clouds', 'spikes', 'thorns', 'items', 'queue']) G[k].length = 0; G.boss = null; G.t = 0; G.wave = null; G.lesT = 5; G.les = 0; G.tier = 0; G.bonus = 0; G.navT = 0; G.over = 0; G.slowmo = 0; G.quiet = 0; G.pickN = 0; G.winT = 0; G.intro = null; BOSS.clear();
  G.roots = GR.roots = LEVEL.roots.map((r, i) => ({ i, x: r.x, z: r.z, name: r.name, guard: r.guard, max: 440 * G.diff.hp * (1 + G.loop * .3), hp: 0, husk: 1, huskHp: 135, open: 0, dead: false, reach: 25, near: 0, surge: rnd(10, 18), spikeT: 2, last: 9, half: false, flash: 0, deadT: 0, cut: 0, wave: 0 }));
  for (const r of G.roots) r.hp = r.max;
  G.cars = LEVEL.cars.map((c, i) => ({ car: 1, i, x: c[0], z: c[1], a: c[2], heat: 0, st: 0, t: 0, o: LEVEL.carO[i] })); G.grills = LEVEL.grills.map((c, i) => ({ i, x: c[0], z: c[1], a: hash2(i, 5) * 6, heat: 0, st: 0, t: 0, o: LEVEL.grillO[i] }));
  for (const c of LEVEL.cans) G.items.push({ k: 'fuel', x: c[0], z: c[1], home: 1, on: 1, t: 0 }); LEVEL.coffee.forEach(c => G.items.push({ k: 'coffee', x: c[0], z: c[1], on: 1, t: 0 }));
  G.people = LEVEL.people.map((p, i) => ({ i, x: p.x, z: p.z, name: p.name, look: p.look, st: 'wait', done: 0 }));
  const pl = G.pl = newPlayer();
  greenStart();
  if (cp) {
    pl.gun = true; pl.fuel = G.mod.tank; G.tier = cp.dead.length; G.people.forEach((p, i) => { if (cp.gone[i]) { p.st = 'gone'; p.done = 1; } }); if (cp.items) G.items.forEach((it, i) => { if (cp.items[i] === 0) it.on = 0; });
    if (cp.waves) G.roots.forEach((r, i) => { r.wave = cp.waves[i] || 0; }); for (const i of cp.dead) { const r = G.roots[i]; r.dead = true; r.deadT = 99; r.hp = 0; r.husk = 0; r.open = 1; } for (let k = 0; k < GCELLS; k++) if (G.roots[GR.own[k]].dead && GR.surf[k] !== S_SOLID && GR.surf[k] !== S_WATER) { GR.ash[k] = GR.noise[k] < .62 ? 1 : 0; GR.g[k] = GR.ash[k] ? 0 : GR.g[k] * .5; GR.wilt[k] = 1; }
    pl.x = 0; pl.z = cp.dead.length > 3 ? 12 : 30; pl.a = pl.aim = PI; pushOut2(pl, .42);
  } else { G.items.push({ k: 'burner', x: LEVEL.burner[0], z: LEVEL.burner[1], on: 1, t: 0 }); if (G.loop || o.quick) { pl.gun = true; pl.fuel = G.mod.tank; G.items[G.items.length - 1].on = 0; } }
  for (const p of G.people) if (!p.done) spawnPerson(p);
  for (const r of G.roots) if (!r.dead) garrison(r, G.tier);
  navFlow(pl.x, pl.z); G.mode = 'play'; G.step = pl.gun ? (G.tier > 3 ? 3 : 2) : 0; objective();
}
function greenStart() { // how far it has already come when you arrive
  for (let k = 0; k < GCELLS; k++) {
    if (GR.surf[k] === S_SOLID) continue; const x = gx(k), z = gz(k), n = GR.noise[k], s = GR.surf[k], d = GR.dist[k]; let v = smooth(.18, .62, n + (s === S_LAWN || s === S_DIRT ? .22 : -.06) + (d < 9 ? .4 : 0) - (hyp(x - BULB.x, z - BULB.z) < 10 ? .12 : 0));
    if (d > 27) v *= .55; const sd = hyp(x - LEVEL.start[0], z - LEVEL.start[1]); v *= smooth(4, 9, sd); if (Math.abs(x) < 6.5 && z > 28 && z < 33.5) v = Math.max(v, .9); if (s === S_WATER) v *= .35; GR.g[k] = sat(v);
  }
}
const pushOut2 = (p, r) => { const a = [p.x, p.z], h = pushOut(a, r); p.x = a[0]; p.z = a[1]; return h; };
const canPlay = () => G.mode === 'play';

// ---------- one step of the whole game ----------
const INP = { mx: 0, mz: 0, aim: null, cut: false, burn: false, dash: false, auto: false };
function step(dt) {
  if (G.mode !== 'play') return; if (G.slowmo > 0) { G.slowmo -= dt; dt *= .35; }
  G.t += dt; G.stats.time += dt; const pl = G.pl; if (G.navT-- <= 0) { G.navT = 14; navFlow(pl.x, pl.z); }
  playerStep(dt); puffStep(dt); groundStep(dt); mobStep(dt); shotStep(dt); rootStep(dt); peopleStep(dt); boomStep(dt); itemStep(dt); director(dt); if (G.boss) BOSS.step(dt); else if (G.step === 3) BOSS.wait(dt);
  while (G.queue.length && G.queue[0].t <= G.t) G.queue.shift().f();
  if (G.step === 1 && GR.burntCells > 45) { G.step = 2; G.quiet = 4; objective(); checkpoint(); }
}
const later = (s, f) => { const t = G.t + s; let i = G.queue.length; while (i && G.queue[i - 1].t > t) i--; G.queue.splice(i, 0, { t, f }); };
function objective() { const n = G.roots.filter(r => r.dead).length; HUD.objective(G.boss ? (BOSS.hint || 'KILL THE HEDGE') : G.step === 0 ? 'CUT A PATH TO THE WEED BURNER' : G.step === 1 ? 'CUTTINGS DRY IN SECONDS. LIGHT THEM' : G.step === 2 ? 'KILL THE ROOTS' : 'GO TO THE HEDGE IN THE TURNING CIRCLE', G.step === 2 ? n + ' / 4' : ''); }

// ---------- player ----------
const DASH_T = .24, DASH_V = 19;
function playerStep(dt) {
  const p = G.pl, M = G.mod; p.hurtT += dt; p.flash = Math.max(0, p.flash - dt * 4); p.inv = Math.max(0, p.inv - dt); p.lit = Math.max(0, p.lit - dt); p.comboT -= dt; if (p.comboT <= 0) p.combo = 0;
  if (p.dashN < M.dashes) { p.dashT += dt; if (p.dashT > 1.5 * M.dashCd) { p.dashT = 0; p.dashN++; SND.play('ready'); } } else p.dashT = 0;
  if (p.dead) { p.dead += dt; return; }
  let mx = INP.mx, mz = INP.mz; const ml = hyp(mx, mz); if (ml > 1) { mx /= ml; mz /= ml; }
  if (INP.aim !== null) p.aim = INP.aim; else if (ml > .2) p.aim = Math.atan2(mx, mz);
  const busy = p.sw || p.fire; p.a += angD(p.a, busy || ml < .2 || INP.face ? p.aim : Math.atan2(mx, mz)) * Math.min(1, dt * (busy ? 26 : 15));
  if (INP.dash && p.dashN > 0 && p.dash <= 0) { p.dashN--; p.dash = DASH_T; p.inv = DASH_T + .1; const l = hyp(mx, mz); p.dashD = l > .2 ? [mx / l, mz / l] : [sin(p.aim), cos(p.aim)]; if (p.grab) { p.grab.st = 'rest'; p.grab.t = 1.8; p.grab = null; } p.sw = null; SND.play('dash'); FX.dash(p); }
  INP.dash = false;
  const k = gi(p.x, p.z), g = k < 0 ? 0 : GR.g[k]; let v = 6.3 * (1 - .4 * smooth(.2, 1, g)) * (p.fire ? .74 : 1) * (p.sw ? .86 : 1) * p.slow; p.slow = 1; p.deep = g;
  if (p.dash > 0) { p.dash -= dt; p.vx = p.dashD[0] * DASH_V; p.vz = p.dashD[1] * DASH_V; if (M.firebreak) cellsIn(p.x, p.z, 1.05, ashCell); }
  else { const tx = mx * v, tz = mz * v; p.vx = damp(p.vx, tx, ml > .1 ? 16 : 20, dt); p.vz = damp(p.vz, tz, ml > .1 ? 16 : 20, dt); }
  if (p.grab) { const m = p.grab; const dx = m.x - p.x, dz = m.z - p.z, d = hyp(dx, dz) || 1; p.vx = p.vx * .25 + dx / d * (d > 1.3 ? 2.3 : 0); p.vz = p.vz * .25 + dz / d * (d > 1.3 ? 2.3 : 0); }
  p.x += (p.vx + p.kx) * dt; p.z += (p.vz + p.kz) * dt; p.kx = damp(p.kx, 0, 7, dt); p.kz = damp(p.kz, 0, 7, dt); pushOut2(p, .42); if (G.boss) BOSS.keepIn(p, .5);
  p.spd = hyp(p.vx, p.vz); p.step += p.spd * dt;
  // standing in fire: a blink of grace, then it hurts
  const f = p.dash > 0 ? 0 : fireAt(p.x, p.z); if (f > .25) { p.hot += dt * f; if (p.hot > .34) { p.burning = .5; hurtPlayer(10 * f * dt * M.burnTake * (M.burnDeal > 1 ? 1.6 : 1), 'fire', true); } if (M.blade) p.lit = Math.max(p.lit, .1); } else { p.hot = Math.max(0, p.hot - dt * 2); p.burning = Math.max(0, (p.burning || 0) - dt); }
  // blade
  if (INP.cut && !p.sw && p.dash <= 0) { const heavy = p.combo === 2, dur = (heavy ? .5 : .37) / M.swing; p.sw = { t: 0, dur, dir: p.combo % 2 ? -1 : 1, heavy, half: heavy && M.whirl ? PI : heavy ? 1.75 : 1.32, r: 2.75 * M.reach * (heavy ? 1.12 : 1), hit: new Set(), last: 0, cut: 0 }; p.combo = (p.combo + 1) % 3; p.comboT = .9; p.a = p.aim; SND.play(heavy ? 'swingH' : 'swing'); }
  if (p.sw) swingStep(p, dt);
  // burner
  const want = INP.burn && p.gun && !p.sw && p.dash <= 0; if (want && p.fuel > 0) {
    if (!p.fire) SND.play('ignite'); p.fire = 1; p.fuel = Math.max(0, p.fuel - 13 * dt); p.fireT += dt; const gap = 1 / 27; p.em = (p.em || 0) + dt; while (p.em > gap) { p.em -= gap; const a = p.a + rnd(-.09, .09), sp = 14.5 * M.flameR ** .6 * rnd(.93, 1.07), o = .95; G.puffs.push({ x: p.x + sin(a) * o + cos(p.a) * -.12, z: p.z + cos(a) * o + sin(p.a) * .12, vx: sin(a) * sp + p.vx * .5, vz: cos(a) * sp + p.vz * .5, t: 0, life: .47 * M.flameR ** .5, s: vr() }); }
    if (p.fuel <= 0) SND.play('empty');
  } else { if (want && !p.dry) { p.dry = 1; SND.play('empty'); HUD.toast('OUT OF FUEL', 'The pilot light refills a little on its own'); } p.fire = 0; p.fireT = 0; if (p.gun && p.fuel < M.pilot) p.fuel = Math.min(M.pilot, p.fuel + M.pilotR * dt); }
  if (!INP.burn) p.dry = 0;
}
function swingStep(p, dt) {
  const s = p.sw, M = G.mod; s.t += dt; const e = sat((s.t / s.dur - .14) / .56), q = e * e * (3 - 2 * e), from = s.dir > 0 ? -s.half : s.half, a0 = lerp(from, -from, s.last), a1 = lerp(from, -from, q); s.ang = a1; s.on = e > 0 && e < 1;
  if (q > s.last) {
    const mid = p.a + (a0 + a1) / 2, half = Math.abs(a1 - a0) / 2 + .1, lit = p.lit > 0 && M.blade; let n = 0;
    cellsIn(p.x, p.z, s.r, (k) => { if (M.blade && GR.fire[k] > .3) p.lit = 6; const v = cutCell(k, lit); if (v) { n++; if (vr() < .5) FX.leaf(gx(k), gz(k), v, p.a + s.dir * 1.5, GR.wilt[k]); } }, mid, half);
    s.cut += n; if (n) { if (!s.snd && s.cut > 3) { s.snd = 1; SND.play('cut', p.x, p.z, sat(s.cut / 20)); } G.stats.cut += n; }
    const D = 22 * M.cut * (s.heavy ? 1.5 : 1) * (lit ? 1.5 : 1);
    for (const m of G.mobs) { if (m.dead || s.hit.has(m) || m.spawn < .35) continue; const h = mobReach(m, p, s.r, p.a, a0, a1, s.half); if (!h) continue; s.hit.add(m); const dir = p.a + s.dir * .9; hurtMob(m, D, 'cut', sin(dir), cos(dir)); if (lit) m.burn = Math.max(m.burn, 3); }
    for (const r of G.roots) if (!r.dead && !s.hit.has(r)) { const d = hyp(r.x - p.x, r.z - p.z); if (d < s.r + 1.35 && inArc(p, r.x, r.z, p.a, a0, a1, .5)) { s.hit.add(r); hurtRoot(r, D, 'cut'); } }
    if (G.boss) BOSS.cut(p, s, D, a0, a1, lit);
    for (const b of G.cars.concat(G.grills)) if (!s.hit.has(b) && b.st === 0) { const d = hyp(b.x - p.x, b.z - p.z); if (d < (b.car ? 2.6 : 1.8) && inArc(p, b.x, b.z, p.a, a0, a1, .4)) { s.hit.add(b); SND.play('clank', b.x, b.z); FX.sparks(lerp(p.x, b.x, .7), .8, lerp(p.z, b.z, .7), 6); if (!b.car) b.heat += .34; } }
    s.last = q;
  }
  if (s.t >= s.dur) p.sw = null;
}
const inArc = (p, x, z, a, a0, a1, pad) => { const r = angD(a, Math.atan2(x - p.x, z - p.z)), lo = Math.min(a0, a1) - pad, hi = Math.max(a0, a1) + pad; return (r >= lo && r <= hi) || hyp(x - p.x, z - p.z) < .5; };
function hurtPlayer(n, kind, soft) {
  const p = G.pl; if (p.dead || G.god || (p.inv > 0 && !soft)) return false; n *= G.diff.take * (G.mercy || 1); p.hp -= n; G.stats.taken += n; G.stats.by = G.stats.by || {}; G.stats.by[kind] = (G.stats.by[kind] || 0) + n; if (!soft) { p.flash = 1; p.inv = .55; p.hurtT = 0; SND.play('hurt'); FX.shake(.35 + n * .012); FX.hurt(n); } else { p.hurtT = Math.min(p.hurtT, .3); }
  if (p.hp <= 0) { p.hp = 0; p.dead = .001; p.grab = null; p.sw = null; p.fire = 0; p.killer = kind; G.stats.deathsNow = 1; SND.play('die'); FX.die(p); later(2.1, () => { G.mode = 'dead'; HUD.dead(kind); }); } return true;
}
const knock = (p, dx, dz, f) => { const l = hyp(dx, dz) || 1; p.kx += dx / l * f; p.kz += dz / l * f; };
function heal(n) { const p = G.pl; if (p.dead) return; p.hp = Math.min(G.mod.hp, p.hp + n); }

// ---------- flames in flight ----------
function puffStep(dt) {
  const M = G.mod, P = G.puffs;
  for (let i = P.length - 1; i >= 0; i--) {
    const f = P[i]; f.t += dt; const u = f.t / f.life; if (u >= 1) { P[i] = P[P.length - 1]; P.pop(); continue; }
    f.vx *= 1 - dt * 1.1; f.vz *= 1 - dt * 1.1; f.x += f.vx * dt; f.z += f.vz * dt; const r = f.r = .3 + u * .62; const b = blockedAt(f.x, f.z, .8); if (b) { f.vx *= -.12; f.vz *= -.12; f.x += f.vx * dt * 3; f.z += f.vz * dt * 3; f.t += dt * 2.5; if (b.blk) BOSS.heat(b.blk, dt * 3.2); }
    cellsIn(f.x, f.z, r + .15, (k) => { heatCell(k, 2.1 * dt); if (M.napalm && u > .35 && GR.clip[k] < .1 && GR.g[k] < .1 && RND() < dt * 5) gel(k, .42); });
    for (const m of G.mobs) if (!m.dead && m.spawn > .3 && hyp(m.x - f.x, m.z - f.z) < r + m.r + .1) { hurtMob(m, 16 * dt * M.flame, 'fire', f.vx, f.vz); m.warm = (m.warm || 0) + dt * 2.4; if (m.warm > .3) m.burn = Math.max(m.burn, 2.6 * M.burnT); if (M.push && m.sp) { m.kx += f.vx * dt * M.push; m.kz += f.vz * dt * M.push; } }
    for (const q of G.roots) if (!q.dead && hyp(q.x - f.x, q.z - f.z) < r + 1.4) hurtRoot(q, 20 * dt * M.flame, 'fire');
    for (const c of G.clouds) if (hyp(c.x - f.x, c.z - f.z) < c.r) c.lit = 1; if (G.boss) BOSS.flame(f, r, dt);
    for (const c of G.cars) if (c.st === 0 && hyp(c.x - f.x, c.z - f.z) < r + 1.4) c.heat += dt * .35; for (const c of G.grills) if (c.st === 0 && hyp(c.x - f.x, c.z - f.z) < r + .5) c.heat += dt * .9;
  }
}

// ---------- roots ----------
function hurtRoot(r, d, kind) {
  if (r.dead) return; r.last = 0;
  if (r.husk) { const k = kind === 'fire' ? 1 : kind === 'blast' ? 1.1 : .06; r.huskHp -= d * k; if (kind === 'cut') { SND.play('clank', r.x, r.z); FX.chips(r.x, 1.1, r.z, 5); if (!r.tip) { r.tip = 1; HUD.toast('THE HUSK TURNS THE BLADE', 'Burn it off first'); } } if (r.huskHp <= 0) { r.husk = 0; r.openT = 0; SND.play('husk', r.x, r.z); FX.husk(r); HUD.toast('HUSK GONE', 'Cut out the heart'); if (!r.stand) { r.stand = 1; rootGuards(r, 2 + (G.tier > 1)); } } return; }
  const k = kind === 'fire' ? .35 : 1; r.hp -= d * k; if (kind !== 'fire') { r.flash = 1; r.cut = 1; SND.play('heart', r.x, r.z); FX.sap(r.x, 1.2, r.z, 9, 1); }
  if (!r.half && r.hp < r.max * .5 && G.tier >= G.diff.shut) { r.half = true; r.husk = 1; r.huskHp = 90; rootGuards(r, 3); FX.shake(.4); SND.play('roar', r.x, r.z); const p = G.pl; if (hyp(p.x - r.x, p.z - r.z) < 4.5) knock(p, p.x - r.x, p.z - r.z, 13); HUD.toast('IT CLOSES UP AGAIN', 'Burn it open once more'); }
  if (r.hp <= 0) killRoot(r);
}
function rootGuards(r, n) { for (let i = 0; i < Math.round(n * G.diff.cap); i++) { const a = rnd(TAU), d = rnd(3, 5.5), x = r.x + sin(a) * d, z = r.z + cos(a) * d; if (!NAV.block[ni(x, z)]) spawnMob('snap', x, z); } } // the last stand round an open heart
function rootStep(dt) {
  const p = G.pl;
  for (const r of G.roots) {
    r.flash = Math.max(0, r.flash - dt * 5); r.open = damp(r.open, r.husk ? 0 : 1, 5, dt); if (r.dead) { r.deadT += dt; continue; }
    const d = hyp(p.x - r.x, p.z - r.z); r.near = damp(r.near, d < 15 ? 1 : 0, 2, dt); r.last += dt; r.reach = Math.min(48, r.reach + dt * .05);
    if (r.husk) { // fire lying around it eats the husk
      let f = 0, n = 0; cellsIn(r.x, r.z, 2.5, (k) => { f += Math.min(1.5, GR.fire[k]); n++; }); if (f > .5) hurtRoot(r, f / Math.max(12, n * .55) * 40 * dt, 'fire'); if (r.last > 6 && G.diff.heal) r.huskHp = Math.min(135, r.huskHp + dt * G.diff.heal);
    } else if (r.last > (G.di > 1 ? 11 : 25)) { r.husk = 1; r.huskHp = 60; r.last = 0; SND.play('creak', r.x, r.z); }
    if (d < 8.5 && !p.dead) { r.spikeT -= dt; if (r.spikeT <= 0) { r.spikeT = (r.half ? 2.3 : 3.1) * G.diff.gap; const n = r.half ? (G.di > 1 ? 3 : 2) : 1; for (let i = 0; i < n; i++) G.spikes.push({ x: p.x + p.vx * .35 + (i ? rnd(-2.2, 2.2) : 0), z: p.z + p.vz * .35 + (i ? rnd(-2.2, 2.2) : 0), t: -i * .12, r: 1.15, s: vr() }); } }
    if (G.step >= 2 && d < 32 && r.wave < G.diff.waves) { r.surge -= dt; if (r.surge <= 0) { r.surge = rnd(16, 22) * G.diff.gap * (1 - Math.min(3, G.tier) * .1); for (let n = 0; n < Math.min(3, 1 + G.tier); n++) { const a = rnd(TAU), q = rnd(8, 18), x = clamp(r.x + sin(a) * q, -40, 40), z = clamp(r.z + cos(a) * q, -40, 40); if (GR.surf[gi(x, z)] === S_SOLID || GR.g[gi(x, z)] > .4) continue; G.lobs.push({ k: 'seed', x0: r.x, z0: r.z, x: r.x, z: r.z, y: 1, tx: x, tz: z, t: 0, dur: 1.5 + n * .12, h: 7 }); if (!n) SND.play('seed', r.x, r.z); } } }
  }
}
function killRoot(r) {
  r.dead = true; r.deadT = 0; G.tier++; G.step = Math.max(G.step, 2); G.slowmo = .7; SND.play('rootdie', r.x, r.z); FX.rootDie(r); FX.shake(1.1);
  for (const m of G.mobs) if (!m.dead && m.type !== 'wrap' && GR.own[Math.max(0, gi(m.x, m.z))] === r.i) later(rnd(.1, .8), () => { if (!m.dead) killMob(m, 'root'); });
  heal(40); G.pl.fuel = Math.max(G.pl.fuel, G.mod.tank * .8); G.quiet = 9; G.wave = null; for (const q of G.roots) if (!q.dead) garrison(q, G.tier, 1); const left = G.roots.filter(q => !q.dead).length; HUD.toast(r.name + ' IS DEAD', left ? 'Its patch is withering. Dead vines burn like paper' : 'The street is yours. Almost');
  HUD.queen(G.tier); objective(); later(2.3, () => { if (!G.pl.dead) offerCards(); });
}
function checkpoint() { G.cp = { loop: G.loop, waves: G.roots.map(r => r.wave), cards: Object.assign({}, G.cards), dead: G.roots.filter(r => r.dead).map(r => r.i), gone: G.people.map(p => p.st === 'gone' || p.st === 'lost' || p.st === 'free' ? 1 : 0), items: G.items.map(i => i.k === 'coffee' ? i.on : 1), stats: JSON.parse(JSON.stringify(G.stats)), diff: G.di }; HUD.saved(G.cp); }

// ---------- townsfolk wrapped in vines ----------
function peopleStep(dt) {
  for (const p of G.people) {
    if (p.st !== 'free') continue; p.t += dt; if (p.t < 1.5) continue; const c = ni(p.x, p.z), D = EXITF; let bx = 0, bz = 1; if (c >= 0) { let best = D[c]; const i = c % NAVN, j = (c / NAVN) | 0; for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { const a = i + dx, b = j + dz; if (a < 0 || b < 0 || a >= NAVN || b >= NAVN) continue; const o = b * NAVN + a; if (NAV.block[o] || (dx && dz && (NAV.block[j * NAVN + a] || NAV.block[b * NAVN + i]))) continue; const v = D[o] + (dx && dz ? .2 : 0); if (v < best) { best = v; bx = a + .5 - HALF - p.x; bz = b + .5 - HALF - p.z; } } }
    const l = hyp(bx, bz) || 1, v = 4.6; p.a += angD(p.a, Math.atan2(bx, bz)) * Math.min(1, dt * 9); p.x += bx / l * v * dt; p.z += bz / l * v * dt; pushOut2(p, .3); p.step = (p.step || 0) + v * dt; if (p.z > 40.5 || p.t > 40) { p.st = 'gone'; p.done = 1; }
  }
}
const EXITF = new Float32Array(NAVN * NAVN);
function exitFlow() { navFlow(0, 41); EXITF.set(NAV.d); }
function freePerson(m) { const p = m.person; p.st = 'free'; p.t = 0; p.x = m.x; p.z = m.z; p.a = m.a; G.stats.freed++; G.bonus++; SND.play('free'); FX.sap(m.x, 1.1, m.z, 14, 0); HUD.toast(p.name.toUpperCase() + ' IS FREE', 'Your next draw has an extra card'); HUD.count(); later(1.6, () => { if (RND() < .8) G.items.push({ k: 'coffee', x: m.x, z: m.z, on: 1, t: 0 }); }); }
function losePerson(m) { const p = m.person; p.st = 'lost'; p.done = 1; p.x = m.x; p.z = m.z; G.stats.lost++; HUD.toast('YOU LOST ' + p.name.toUpperCase(), 'Cut the vines. Never burn them'); SND.play('lost'); HUD.count(); }

// ---------- things that blow up ----------
function boomStep(dt) {
  for (const L of [G.cars, G.grills]) for (const b of L) {
    if (b.st === 0) { let f = 0; cellsIn(b.x, b.z, b.car ? 1.9 : 1, (k) => { f += GR.fire[k]; }); if (f > .8) b.heat += dt * Math.min(1, f * .12) * (b.car ? .42 : .8); else b.heat = Math.max(0, b.heat - dt * .05); if (b.heat >= 1) { b.st = 1; b.t = 0; SND.play('hiss', b.x, b.z); } }
    else if (b.st === 1) { b.t += dt; if (b.t > 1.7) { b.st = 2; b.t = 0; blast(b.x, b.z, b.car ? 6 : 5, b.car ? 110 : 90, b.car ? 34 : 28); } } else b.t += dt;
  }
  for (let i = G.clouds.length - 1; i >= 0; i--) { const c = G.clouds[i]; c.t += dt; c.r = 3.3 * smooth(0, .5, c.t); if (!c.lit && c.t > .1) { if (((GR.tick + i) & 1) === 0) cellsIn(c.x, c.z, c.r * .92, (k) => { if (GR.fire[k] > .3) c.lit = 1; }); for (const m of G.mobs) if (m.burn > 0 && hyp(m.x - c.x, m.z - c.z) < c.r) c.lit = 1; }
    if (c.lit) { c.lt = (c.lt || 0) + dt; if (c.lt > .16) { G.clouds.splice(i, 1); blast(c.x, c.z, 4.3, 75, 20, 1); continue; } } if (c.t > 7) { G.clouds.splice(i, 1); continue; }
    const p = G.pl; if (hyp(p.x - c.x, p.z - c.z) < c.r) { p.slow = .72; hurtPlayer(3.2 * dt, 'pollen', true); } }
}
function blast(x, z, r, d, pd, dust) {
  G.stats.booms++; SND.play(dust ? 'dust' : 'boom', x, z); FX.boom(x, z, r, dust); FX.shake(clamp(1.5 - hyp(x - G.pl.x, z - G.pl.z) * .06, .2, 1.3)); igniteArea(x, z, r); const M = G.mod;
  for (const m of G.mobs.slice()) { const q = hyp(m.x - x, m.z - z); if (!m.dead && q < r + m.r) { hurtMob(m, d * (1 - q / (r + m.r) * .5), 'blast', m.x - x, m.z - z); m.burn = Math.max(m.burn, 2); m.kx += (m.x - x) / (q + .4) * 7; m.kz += (m.z - z) / (q + .4) * 7; } }
  for (const o of G.roots) if (!o.dead && hyp(o.x - x, o.z - z) < r + 1.2) hurtRoot(o, d * .9, 'blast'); for (const L of [G.cars, G.grills]) for (const b of L) if (b.st === 0 && hyp(b.x - x, b.z - z) < r + .4) b.heat += .75; for (const c of G.clouds) if (hyp(c.x - x, c.z - z) < r + c.r) c.lit = 1; if (G.boss) BOSS.blast(x, z, r, d);
  const p = G.pl, q = hyp(p.x - x, p.z - z); if (q < r * .82 && pd) { if (hurtPlayer(pd * (1 - q / r * .5) * (M.burnTake < 1 ? .7 : 1), dust ? 'dust' : 'blast')) knock(p, p.x - x, p.z - z, 11); }
}

// ---------- pickups ----------
const ITEM = { fuel: { r: 1.2 }, coffee: { r: 1.2 }, burner: { r: 1.5 }, splash: { r: 1.2 } };
function itemStep(dt) {
  const p = G.pl; for (let i = G.items.length - 1; i >= 0; i--) {
    const it = G.items[i]; it.t += dt; if (!it.on) { if (it.home && it.t > 38 && it.k === 'fuel') { it.on = 1; it.t = 0; } continue; } if (p.dead) continue; const d = hyp(it.x - p.x, it.z - p.z); if (it.life && it.t > it.life) { G.items.splice(i, 1); continue; }
    if (d > ITEM[it.k].r + .3) continue;
    if (it.k === 'fuel' || it.k === 'splash') { if (!p.gun || p.fuel > G.mod.tank - 4) continue; p.fuel = Math.min(G.mod.tank, p.fuel + (it.k === 'fuel' ? 60 : 24)); SND.play('fuel'); HUD.pop('+FUEL', it.x, it.z); }
    else if (it.k === 'coffee') { if (p.hp > G.mod.hp - 3) continue; heal(40); SND.play('coffee'); HUD.pop('+40', it.x, it.z); }
    else { p.gun = true; p.fuel = G.mod.tank; G.step = 1; SND.play('gotgun'); HUD.toast('COUNTY WEED BURNER', HUD.burnTip ? HUD.burnTip() || '' : ''); objective(); HUD.gotGun(); }
    FX.got(it); if (it.home) { it.on = 0; it.t = 0; } else if (it.k === 'coffee' && i < 40) { it.on = 0; it.t = 0; } else it.on = 0;
  }
}

// ---------- waves ----------
// Each root has a set number of waves. A wave has a set size, the next one waits until this one is dead, and after the last one nothing more comes up.
// Plants that stand still (creepers, pods, pitchers) are not in the waves: they guard the roots from the start (garrison) and never come back.
const WAKE = 19, KEEP = 29, waveLeft = () => G.wave ? G.wave.list.length + G.mobs.reduce((n, m) => n + (m.wv && !m.dead ? 1 : 0), 0) : 0;
function patchGreen(r) { let n = 0, g = 0; for (let k = 0; k < GCELLS; k++) if (GR.own[k] === r.i && GR.dist[k] < 24 && GR.surf[k] !== S_SOLID) { n++; if (GR.g[k] > .3) g++; } return n ? g / n : 0; }
function garrison(r, tier, more) { // more: what is left gets a little angrier when a root dies
  const ty = r.guard, n = more ? 1 : ty === 'snap' ? 1 + (tier > 1) : { creep: 3, pod: 3, pitch: 2 }[ty] + (tier > 1 ? 1 : 0); if (more && (ty === 'pitch' || tier > 2)) return;
  for (let i = 0; i < Math.max(1, Math.round(n * G.diff.cap)); i++) for (let t = 0; t < 30; t++) { const a = rnd(TAU), d = rnd(4.2, 10), x = r.x + sin(a) * d, z = r.z + cos(a) * d, c = ni(x, z), k = gi(x, z); if (c < 0 || NAV.block[c] || GR.surf[k] === S_WATER || GR.fire[k] > 0 || G.mobs.some(m => !m.sp && hyp(m.x - x, m.z - z) < 3.4) || hyp(x - LEVEL.burner[0], z - LEVEL.burner[1]) < 8 || hyp(x - G.pl.x, z - G.pl.z) < 7) continue; spawnMob(ty === 'snap' ? 'creep' : ty, x, z, more ? {} : { spawn: 1 }); break; }
}
function waveList(r, n) { // n: 0 for the first wave. A burnt patch sends fewer
  const T = Math.min(3, G.tier), c = (5 + T * .7 + n * 1.5 + G.loop * 2) * G.diff.cap * lerp(.6, 1, smooth(.05, .5, patchGreen(r))), L = Array(Math.max(3, Math.round(c))).fill('snap'), tum = T + n < 1 ? 0 : n ? 1 + (T > 1) : T > 1 ? 1 : 0;
  for (let i = 0; i < tum + (r.guard === 'snap' && n > 0 ? 1 : 0); i++) L.splice(1 + Math.floor(rnd(L.length)), 0, 'tumble'); return L;
}
function sproutSpot() { // somewhere green near you, out of arm's reach; failing that, round the root
  const p = G.pl, r = G.wave && G.wave.r; for (let t = 0; t < 60; t++) { const root = t > 40 && r, a = rnd(TAU), d = root ? rnd(3, 7) : rnd(8, 14 + t * .1), x = (root ? r.x : p.x) + sin(a) * d, z = (root ? r.z : p.z) + cos(a) * d, k = gi(x, z), c = ni(x, z); if (k < 0 || c < 0 || NAV.block[c] || NAV.d[c] > 45 || GR.fire[k] > .05 || hyp(x - p.x, z - p.z) < 6) continue; if (t < 34 && (GR.g[k] < .45 || GR.wilt[k] > .3)) continue; return [x, z]; } return null;
}
function director(dt) {
  if (G.quiet > 0) { G.quiet -= dt; return; } const p = G.pl; if (G.boss || p.dead || G.step === 3) return;
  if (G.step < 2) { // the lesson: four snapjaws in all, one after the other
    G.lesT -= dt; if (G.lesT <= 0 && G.les < (G.step ? 4 : 2) && !G.mobs.some(m => m.type === 'snap' && !m.dead)) { const q = sproutSpot(); if (q) { spawnMob('snap', q[0], q[1]); G.les++; G.lesT = 7; } } return;
  }
  let W = G.wave; if (W && (W.r.dead || (W.st !== 'on' && hyp(W.r.x - p.x, W.r.z - p.z) > KEEP))) W = G.wave = null; const N = G.diff.waves;
  if (!W) { let r = null, bd = WAKE; for (const q of G.roots) if (!q.dead) { const d = hyp(q.x - p.x, q.z - p.z); if (d < bd) { bd = d; r = q; } } if (!r) return; W = G.wave = { r, st: r.wave >= N ? 'done' : 'calm', t: r.wave ? 3 : .6, list: [], size: 0, gap: 0 }; HUD.wave(W, 'wake'); return; }
  W.t -= dt; if (W.st === 'done') return;
  if (W.st === 'calm') { if (W.t > 0) return; W.st = 'on'; W.list = waveList(W.r, W.r.wave); W.size = W.list.length; W.gap = 0; W.t = 0; SND.play('wave', W.r.x, W.r.z); HUD.wave(W, 'on'); return; }
  const live = G.mobs.filter(m => m.wv && !m.dead);
  if (hyp(W.r.x - p.x, W.r.z - p.z) > KEEP && live.every(m => m.d > 15)) { W.away = (W.away || 0) + dt; if (W.away > 3) { for (const m of live) killMob(m, 'root'); G.wave = null; HUD.wave(W, 'fled'); } return; } W.away = 0; // you got away: they wither, and the wave starts over when you come back
  if (W.list.length) { W.gap -= dt; const cap = (4.8 + G.tier * .6 + G.loop) * G.diff.cap - (G.lite ? .5 : 0); if (W.gap <= 0 && live.length < cap) { const q = sproutSpot(); W.gap = .5; if (q) { W.gap = 2.7 * G.diff.gap; const n = Math.min(W.list.length, Math.ceil(cap - live.length), 2 + (G.tier > 1)); for (let i = 0; i < n; i++) spawnMob(W.list.shift(), q[0] + (i ? rnd(-1.8, 1.8) : 0), q[1] + (i ? rnd(-1.8, 1.8) : 0), { wv: 1 }); } else if ((W.miss = (W.miss || 0) + 1) > 12) W.list.length = 0; } return; }
  if (live.length) return;
  W.r.wave++; const last = W.r.wave >= N; W.st = last ? 'done' : 'calm'; W.t = G.diff.calm; heal(10); p.fuel = Math.min(G.mod.tank, Math.max(p.fuel, Math.min(G.mod.tank, p.fuel + 25))); SND.play(last ? 'clear2' : 'clear', p.x, p.z); HUD.wave(W, last ? 'last' : 'clear'); checkpoint();
}

// ---------- help for thumbs (and for the stand-in player in the tests) ----------
function autoAim(kind) { // the nearest thing worth hitting
  const p = G.pl, R = kind === 'cut' ? 4.6 : 8.2; let best = null, bs = 1e9; const try1 = (x, z, r, w) => { const d = hyp(x - p.x, z - p.z) - r; if (d > R) return; const a = Math.atan2(x - p.x, z - p.z), s = d + Math.abs(angD(p.aim, a)) * .9 + w; if (s < bs) { bs = s; best = a; } };
  for (const m of G.mobs) if (!m.dead && m.spawn > .4) { if (m.type === 'wrap' && kind === 'burn') continue; if (m.type === 'pitch' && kind === 'burn') continue; if (m.type === 'creep' && m.st === 'hold') { try1(m.x, m.z, 9, -3); continue; } try1(m.x, m.z, m.r, m.type === 'pod' ? 1.5 : 0); } for (const r of G.roots) if (!r.dead) try1(r.x, r.z, 1.4, (kind === 'cut') === !r.husk ? -.5 : 2.5); if (G.boss) { const b = G.boss; if (BOSS.bullOut()) try1(b.x, b.z, 1.3, -2); else if (BOSS.blocks) for (const k of BOSS.blocks) if (k.up > .6 && !k.fire) try1(k.x, k.z, 1, 1); } return best;
}
function autoSwing(mx, mz) { // on a phone the scythe swings by itself: the direction worth swinging in, or null
  const p = G.pl, R = 2.75 * G.mod.reach; if (p.dead) return null; if (p.grab) return Math.atan2(p.grab.x - p.x, p.grab.z - p.z); let best = null, bs = 1e9; const see = (x, z, r, w) => { const d = hyp(x - p.x, z - p.z) - r; if (d > R + .1) return; const a = Math.atan2(x - p.x, z - p.z), s = d + Math.abs(angD(p.a, a)) * .5 + w; if (s < bs) { bs = s; best = a; } };
  for (const m of G.mobs) if (!m.dead && m.spawn > .5 && m.type !== 'pod') see(m.x, m.z, m.r, m.type === 'creep' ? .6 : 0); for (const r of G.roots) if (!r.dead && !r.husk) see(r.x, r.z, 1.2, .5); const ml = hyp(mx, mz), wa = ml > .3 ? Math.atan2(mx, mz) : null;
  if (G.boss) { const b = G.boss; if (BOSS.bullOut()) see(b.x, b.z, 1.2, -.5); else if (b.st === 'maze') { if (b.face >= 0) see(b.fx, b.fz, 1, 0); if (wa !== null && best === null) for (const k of BOSS.blocks) if (k.up > .6 && !k.fire && hyp(k.x - p.x, k.z - p.z) < 2.3 && Math.abs(angD(wa, Math.atan2(k.x - p.x, k.z - p.z))) < .5) return wa; } }
  if (best !== null || wa === null) return best; let g = 0; for (const d of [1, 1.7, 2.4]) g += greenAt(p.x + sin(wa) * d, p.z + cos(wa) * d); return g > 1.15 ? wa : null;   // walking into the green mows it
}

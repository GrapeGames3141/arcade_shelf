// The plants that fight back.
const TY = {
  snap: { hp: 30, r: .5, sp: 3.7, fire: 1, cut: 1, name: 'Snapjaw' }, creep: { hp: 30, r: .4, sp: 0, fire: 1, cut: 1, name: 'Creeper' }, tumble: { hp: 28, r: .75, sp: 7.4, fire: .55, cut: 1, name: 'Tumblethorn' },
  pod: { hp: 12, r: .5, sp: 0, fire: 1, cut: 1, name: 'Pollen pod' }, pitch: { hp: 62, r: .55, sp: 0, fire: .1, cut: 1, name: 'Pitcher' }, wrap: { hp: 46, r: .45, sp: 2.1, fire: 0, cut: 1, name: 'The Wrapped' },
};
let mobId = 0;
function spawnMob(type, x, z, o) {
  const T = TY[type], hp = T.hp * G.diff.hp * (1 + G.loop * .35) * (type === 'wrap' ? 1 : 1 + G.tier * .06), m = Object.assign({ id: ++mobId, type, T, x, z, a: rnd(TAU), hp, max: hp, r: T.r, sp: T.sp, st: 'idle', t: rnd(.2, .8), age: 0, spawn: 0, burn: 0, warm: 0, flash: 0, kx: 0, kz: 0, vx: 0, vz: 0, stag: 0, dead: false, seed: vr(), step: 0, jaw: 0, cool: 0 }, o);
  G.mobs.push(m); if (type !== 'wrap') { SND.play('sprout', x, z); FX.sprout(x, z, T.r); } return m;
}
function spawnPerson(p) { const m = spawnMob('wrap', p.x, p.z, { person: p, php: 42, spawn: 1, a: rnd(TAU), st: 'sleep' }); p.st = 'wrapped'; p.mob = m; }
function mobReach(m, p, r, a, a0, a1) { // is any part of it under this slice of the swing?
  if (hyp(m.x - p.x, m.z - p.z) < r + m.r && inArc(p, m.x, m.z, a, a0, a1, .28)) return true;
  if (m.type === 'creep' && (m.st === 'lash' || m.st === 'hold' || m.st === 'flop')) { if (m.st === 'hold') return true; for (let i = 1; i <= 5; i++) { const x = m.x + m.dx * i, z = m.z + m.dz * i; if (hyp(x - p.x, z - p.z) < r && inArc(p, x, z, a, a0, a1, .2)) return true; } } return false;
}
function hurtMob(m, d, kind, dx, dz) {
  if (m.dead) return; if (m.type === 'wrap') { if (kind === 'cut') { m.hp -= d; m.flash = 1; m.stag = .3; m.kx += dx * 1.5; m.kz += dz * 1.5; SND.play('vine', m.x, m.z); FX.sap(m.x, 1.1, m.z, 7, 0); if (m.st === 'sleep') m.st = 'idle'; if (m.hp <= 0) { m.dead = true; m.gone = 1; freePerson(m); } } else { m.php -= d * (kind === 'blast' ? .35 : .8); m.hurtF = .5; if (m.php <= 0) { m.dead = true; m.gone = 1; losePerson(m); } } return; }
  const k = kind === 'fire' ? m.T.fire * G.mod.burnDeal : kind === 'cut' ? m.T.cut : m.T.fire < .2 ? .7 : 1; m.hp -= d * k; if (kind !== 'fire') { m.flash = 1; FX.sap(m.x, .9, m.z, 6, m.type === 'pitch' ? 2 : 0); SND.play('hit', m.x, m.z); if (kind === 'cut') FX.stop(.028); }
  if (kind === 'cut' && m.hp > 0) { const l = hyp(dx, dz) || 1; if (m.type === 'tumble') { m.vx = dx / l * 9; m.vz = dz / l * 9; m.bat = .8; m.stag = .5; } else if (m.sp) { m.kx += dx / l * 4.5; m.kz += dz / l * 4.5; m.stag = Math.max(m.stag, .28); if (m.st === 'crouch') { m.st = 'chase'; m.cool = .35; } } if (m.st === 'hold') { m.held = (m.held || 0) + d; if (m.held > 12) { m.st = 'rest'; m.t = 1.6; if (G.pl.grab === m) G.pl.grab = null; } } }
  if (m.hp <= 0) killMob(m, kind);
}
function killMob(m, kind) {
  m.dead = true; m.dt = 0; if (G.pl.grab === m) G.pl.grab = null; G.stats.kills[m.type] = (G.stats.kills[m.type] || 0) + 1; SND.play('mobdie', m.x, m.z); FX.mobDie(m, kind); const M = G.mod;
  if (kind === 'cut' && M.harvest) heal(M.harvest); if (m.type === 'pod') puff(m); if (m.type === 'pitch' && kind !== 'root') { G.puddles.push({ x: m.x, z: m.z, r: 2, t: 0, life: 4, own: 1 }); for (const o of G.mobs) if (!o.dead && o !== m && hyp(o.x - m.x, o.z - m.z) < 2.4) hurtMob(o, 30, 'blast', 0, 0); }
  if (M.backdraft && (m.burn > 0 || kind === 'fire') && m.type !== 'pitch') { const x = m.x, z = m.z; later(.12, () => { FX.flare(x, z, 2.6); SND.play('whoomp', x, z); igniteArea(x, z, 2.2); for (const o of G.mobs) if (!o.dead && hyp(o.x - x, o.z - z) < 2.8) { hurtMob(o, 20, 'fire', o.x - x, o.z - z); o.burn = Math.max(o.burn, 2.6); } }); }
  if (m.burn > 0) igniteArea(m.x, m.z, .9); if (kind !== 'root' && RND() < .13 && G.pl.gun) G.items.push({ k: 'splash', x: m.x, z: m.z, on: 1, t: 0, life: 22 });
}
const puff = (m) => { if (m.popped) return; m.popped = 1; G.clouds.push({ x: m.x, z: m.z, t: 0, r: .1, lit: 0, s: vr() }); SND.play('puff', m.x, m.z); FX.pollen(m.x, m.z); };
const ND = [0, 0];
function mobStep(dt) {
  const p = G.pl, L = G.mobs, M = G.mod;
  for (let i = L.length - 1; i >= 0; i--) {
    const m = L[i]; if (m.dead) { m.dt = (m.dt || 0) + dt; if (m.gone || m.dt > .55) L.splice(i, 1); continue; }
    m.age += dt; m.flash = Math.max(0, m.flash - dt * 6); m.warm = Math.max(0, m.warm - dt * .5); m.stag = Math.max(0, m.stag - dt); m.cool -= dt; m.hurtF = Math.max(0, (m.hurtF || 0) - dt); if (m.spawn < 1) { m.spawn = Math.min(1, m.spawn + dt / 1.05); if (m.spawn < .8) continue; }
    const f = fireAt(m.x, m.z); if (f > .25) { hurtMob(m, 24 * f * dt, 'fire', 0, 0); if (m.dead) continue; m.warm += dt * 1.6; if (m.warm > .3 && m.type !== 'pitch' && m.type !== 'wrap') m.burn = Math.max(m.burn, 2.4 * M.burnT); } else if (M.ashHurt && ashAt(m.x, m.z) > .5 && m.type !== 'wrap') { hurtMob(m, 7 * dt, 'fire', 0, 0); if (m.dead) continue; }
    if (m.burn > 0) { m.burn -= dt; if (m.type !== 'wrap') { hurtMob(m, 8.5 * dt, 'fire', 0, 0); if (m.dead) continue; } const k = gi(m.x, m.z); if (k >= 0 && RND() < dt * 7) heatCell(k, .7); }
    if (m.out) { if (G.boss) { m.st = 'sleep'; m.vx = m.vz = 0; continue; } m.out = 0; } m.dx0 = p.x - m.x; m.dz0 = p.z - m.z; m.d = hyp(m.dx0, m.dz0); AI[m.type](m, dt, p);
    if (m.sp && !m.dead) { m.x += (m.vx + m.kx) * dt; m.z += (m.vz + m.kz) * dt; m.kx = damp(m.kx, 0, 8, dt); m.kz = damp(m.kz, 0, 8, dt); for (const o of L) if (o !== m && !o.dead && o.sp) { const dx = m.x - o.x, dz = m.z - o.z, d2 = dx * dx + dz * dz, r = m.r + o.r; if (d2 < r * r && d2 > 1e-4) { const d = Math.sqrt(d2), s = (r - d) * .5; m.x += dx / d * s; m.z += dz / d * s; if (m.type === 'tumble' && m.burn > 0 && o.type !== 'tumble' && o.type !== 'wrap') { o.burn = Math.max(o.burn, 2.5); if (m.cool <= 0) { hurtMob(o, 14, 'blast', -dx, -dz); m.cool = .2; } } } } m.hitO = pushOut2(m, m.r * .85); m.step += hyp(m.vx, m.vz) * dt; if (G.boss && !m.out) BOSS.keepIn(m, m.r); }
  }
}
const go = (m, dx, dz, v, k, dt) => { m.vx = damp(m.vx, dx * v, k, dt); m.vz = damp(m.vz, dz * v, k, dt); };
const face = (m, a, k, dt) => { m.a += angD(m.a, a) * Math.min(1, dt * k); };
function chase(m, v, dt) { const p = G.pl; if (m.d < 5 && sightLine(m.x, m.z, p.x, p.z, .5)) { ND[0] = m.dx0 / m.d; ND[1] = m.dz0 / m.d; } else if (!navDir(m.x, m.z, ND)) { ND[0] = m.dx0 / (m.d || 1); ND[1] = m.dz0 / (m.d || 1); } const s = m.stag > 0 ? .15 : 1; go(m, ND[0], ND[1], v * s, 8, dt); face(m, Math.atan2(ND[0], ND[1]), 8, dt); }
const AI = {
  snap(m, dt, p) {
    m.t -= dt; const hot = m.burn > 0 ? 1.25 : 1;
    if (m.st === 'crouch') { go(m, 0, 0, 0, 12, dt); face(m, Math.atan2(m.dx0, m.dz0), 10, dt); m.jaw = damp(m.jaw, 1, 10, dt); if (m.t <= 0) { m.st = 'lunge'; m.t = .34; const l = m.d || 1; m.lx = m.dx0 / l; m.lz = m.dz0 / l; m.bit = 0; SND.play('snap', m.x, m.z); } return; }
    if (m.st === 'lunge') { m.vx = m.lx * 11; m.vz = m.lz * 11; if (!m.bit && m.d < m.r + .75) { m.bit = 1; if (hurtPlayer(9, 'snap')) knock(p, m.lx, m.lz, 5); } m.jaw = m.bit ? damp(m.jaw, 0, 30, dt) : 1; if (m.t <= 0) { m.st = 'rest'; m.t = rnd(.6, 1); } return; }
    if (m.st === 'rest') { go(m, 0, 0, 0, 9, dt); m.jaw = damp(m.jaw, .1, 20, dt); if (m.t <= 0) m.st = 'chase'; return; }
    m.st = 'chase'; m.jaw = damp(m.jaw, .35 + .2 * sin(m.age * 5 + m.seed * 9), 6, dt); if (m.d > 26) { go(m, 0, 0, 0, 4, dt); return; } chase(m, m.sp * hot * (1 + G.tier * .04), dt); if (m.d < 3.5 && m.cool <= 0 && m.stag <= 0 && !p.dead && sightLine(m.x, m.z, p.x, p.z, .5)) { m.st = 'crouch'; m.t = .46 * G.diff.gap; m.cool = 1.2; SND.play('rattle', m.x, m.z); }
  },
  creep(m, dt, p) {
    m.t -= dt; const R = 5.4;
    if (m.st === 'wind') { if (m.t > .18) { const l = m.d || 1; m.dx = m.dx0 / l; m.dz = m.dz0 / l; m.a = Math.atan2(m.dx, m.dz); } if (m.t <= 0) { m.st = 'lash'; m.t = .16; SND.play('whip', m.x, m.z); } return; }
    if (m.st === 'lash') { if (m.t <= 0) { const u = m.dx0 * m.dx + m.dz0 * m.dz, v = Math.abs(m.dx0 * m.dz - m.dz0 * m.dx); if (u > 0 && u < R + .3 && v < .85 && p.dash <= 0 && p.inv <= 0 && !p.dead && !p.grab) { m.st = 'hold'; m.t = 4; m.held = 0; p.grab = m; hurtPlayer(6, 'creep'); if (!G.tipG) { G.tipG = 1; HUD.toast('IT HAS YOUR LEG', 'Cut it, or dash free'); } } else { m.st = 'flop'; m.t = .75; } } return; }
    if (m.st === 'hold') { if (p.grab !== m || m.t <= 0) { if (p.grab === m) p.grab = null; m.st = 'rest'; m.t = 1.6; return; } const l = m.d || 1; m.dx = m.dx0 / l; m.dz = m.dz0 / l; m.a = Math.atan2(m.dx, m.dz); hurtPlayer(7 * dt, 'creep', true); return; }
    if (m.st === 'flop' || m.st === 'rest') { if (m.t <= 0) { m.st = 'idle'; m.t = .5; } return; }
    m.st = 'idle'; face(m, Math.atan2(m.dx0, m.dz0), 3, dt); if (m.d < R - .3 && m.t <= 0 && !p.dead && !p.grab) { m.st = 'wind'; m.t = .72 * G.diff.gap; SND.play('creak', m.x, m.z); }
  },
  tumble(m, dt, p) {
    const lit = m.burn > 0; if (lit) { m.burn = Math.max(m.burn, .5); const k = gi(m.x, m.z); if (k >= 0) { heatCell(k, 8 * dt); } } m.bat = Math.max(0, (m.bat || 0) - dt);
    const sp = m.sp * (lit ? 1.2 : 1), v = hyp(m.vx, m.vz) || .01; if (m.stag <= 0) { let tx = m.dx0 / (m.d || 1), tz = m.dz0 / (m.d || 1); if (m.d > 7 && navDir(m.x, m.z, ND)) { tx = ND[0]; tz = ND[1]; } const a = Math.atan2(m.vx, m.vz), d = angD(a, Math.atan2(tx, tz)), na = a + clamp(d, -1.9 * dt, 1.9 * dt) * (v < 1.5 ? 6 : 1), nv = damp(v, sp * (Math.abs(d) > 1.6 ? .55 : 1), 1.6, dt); m.vx = sin(na) * nv; m.vz = cos(na) * nv; m.a = na; }
    if (m.hitO) { const o = m.hitO, dx = o.edge ? -m.x : m.x - o.x, dz = o.edge ? -m.z : m.z - o.z, l = hyp(dx, dz) || 1, n = (m.vx * dx + m.vz * dz) / l; if (n < 0) { m.vx -= 1.6 * n * dx / l; m.vz -= 1.6 * n * dz / l; SND.play('bump', m.x, m.z); } }
    if (m.bat > 0) { for (const o of G.mobs) if (o !== m && !o.dead && o.type !== 'wrap' && hyp(o.x - m.x, o.z - m.z) < m.r + o.r + .2) { hurtMob(o, 26, 'blast', m.vx, m.vz); m.bat = 0; } }
    else if (m.d < m.r + .5 && m.cool <= 0 && !p.dead) { if (hurtPlayer(lit ? 15 : 11, 'tumble')) { knock(p, m.vx, m.vz, 8); } m.cool = .9; m.vx *= -.4; m.vz *= -.4; }
  },
  pod(m, dt, p) { m.jaw = damp(m.jaw, m.d < 5 ? 1 : 0, 3, dt); if (m.d < 2.5 && !p.dead) { m.t2 = (m.t2 || 0) + dt; if (m.t2 > .55) { m.hp = 0; killMob(m, 'pop'); } } },
  pitch(m, dt, p) {
    m.t -= dt; face(m, Math.atan2(m.dx0, m.dz0), 2.5, dt); m.jaw = damp(m.jaw, m.st === 'wind' ? 1 : 0, 6, dt);
    if (m.st === 'wind') { if (m.t <= 0) { m.st = 'idle'; m.t = rnd(2.6, 3.4) * G.diff.gap; const lead = .55; G.lobs.push({ k: 'acid', x0: m.x, z0: m.z, x: m.x, z: m.z, y: 1.9, tx: p.x + p.vx * lead + rnd(-.5, .5), tz: p.z + p.vz * lead + rnd(-.5, .5), t: 0, dur: 1.05, h: 4 }); SND.play('spit', m.x, m.z); } } else if (m.t <= 0 && m.d < 13 && m.d > 2 && !p.dead) { m.st = 'wind'; m.t = .7; SND.play('gurgle', m.x, m.z); }
  },
  wrap(m, dt, p) {
    m.t -= dt; if (m.st === 'sleep') { m.vx = m.vz = 0; if (m.d < 11) { m.st = 'idle'; SND.play('moan', m.x, m.z); if (!G.tipW) { G.tipW = 1; HUD.toast('THERE IS A PERSON IN THERE', 'Cut the vines. Do not burn'); } } return; }
    if (m.st === 'wind') { go(m, 0, 0, 0, 10, dt); face(m, Math.atan2(m.dx0, m.dz0), 5, dt); if (m.stag > 0) { m.st = 'idle'; m.t = .5; return; } if (m.t <= 0) { m.st = 'rest'; m.t = .8; SND.play('swipe', m.x, m.z); if (m.d < 2 && Math.abs(angD(m.a, Math.atan2(m.dx0, m.dz0))) < 1.1 && hurtPlayer(9, 'wrap')) knock(p, m.dx0, m.dz0, 5); } return; }
    if (m.st === 'rest') { go(m, 0, 0, 0, 8, dt); if (m.t <= 0) m.st = 'idle'; return; } m.st = 'idle';
    if (m.d > 17) { go(m, 0, 0, 0, 4, dt); return; } chase(m, m.sp, dt); if (m.d < 1.65 && m.t <= 0 && !p.dead) { m.st = 'wind'; m.t = .55 * G.diff.gap; }
  },
};

// ---------- lobbed acid and seeds, puddles, spikes out of the ground, thorns ----------
function shotStep(dt) {
  const p = G.pl;
  for (let i = G.lobs.length - 1; i >= 0; i--) { const s = G.lobs[i]; s.t += dt; const u = s.t / s.dur; s.x = lerp(s.x0, s.tx, u); s.z = lerp(s.z0, s.tz, u); s.y = 1.6 * (1 - u) + s.h * 4 * u * (1 - u); if (u < 1) continue; G.lobs.splice(i, 1);
    if (s.k === 'seed') { seedAt(s.tx, s.tz, 2.6 + G.tier * .35, .85); FX.sprout(s.tx, s.tz, 1.6); SND.play('sprout', s.tx, s.tz); } else { SND.play('splat', s.tx, s.tz); FX.splat(s.tx, s.tz); G.puddles.push({ x: s.tx, z: s.tz, r: 1.35, t: 0, life: 5 }); if (hyp(p.x - s.tx, p.z - s.tz) < 1.25) hurtPlayer(9, 'acid'); } }
  for (let i = G.puddles.length - 1; i >= 0; i--) { const s = G.puddles[i]; s.t += dt; if (s.t > s.life) { G.puddles.splice(i, 1); continue; } if (!s.own && p.dash <= 0 && hyp(p.x - s.x, p.z - s.z) < s.r * .9) { hurtPlayer(8 * dt, 'acid', true); p.slow = Math.min(p.slow, .8); } if (s.own) for (const m of G.mobs) if (!m.dead && m.type !== 'wrap' && m.type !== 'pitch' && hyp(m.x - s.x, m.z - s.z) < s.r) hurtMob(m, 14 * dt, 'fire', 0, 0); }
  for (let i = G.spikes.length - 1; i >= 0; i--) { const s = G.spikes[i], was = s.t; s.t += dt; const T = .82 * G.diff.gap; if (was < T && s.t >= T) { SND.play('spike', s.x, s.z); FX.spike(s.x, s.z); if (hyp(p.x - s.x, p.z - s.z) < s.r + .15 && p.dash <= 0) { if (hurtPlayer(s.d || 13, 'spike')) knock(p, p.x - s.x, p.z - s.z, 6); } } if (s.t > T + .8) G.spikes.splice(i, 1); }
  for (let i = G.thorns.length - 1; i >= 0; i--) { const s = G.thorns[i]; s.t += dt; s.x += s.vx * dt; s.z += s.vz * dt; const b = blockedAt(s.x, s.z, .8); if (s.t > 2.4 || (b && b.blk !== s.from)) { G.thorns.splice(i, 1); FX.chips(s.x, .9, s.z, 2); continue; } if (hyp(p.x - s.x, p.z - s.z) < .55 && p.dash <= 0) { if (hurtPlayer(8, 'thorn')) knock(p, s.vx, s.vz, 3); G.thorns.splice(i, 1); } }
}

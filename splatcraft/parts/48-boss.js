/* =========================================================================
   Rules, part 5: the three elders, the Heartwarden, and the old stones that
   mark their places.
   ========================================================================= */
const ELDER = {
  clay: { mob: 'eldclay', name: 'The Clay Elder', seal: 'sealclay', place: 'the red canyon', hint: 'A shovel cuts clay best.' },
  root: { mob: 'eldroot', name: 'The Root Elder', seal: 'sealroot', place: 'the fen', hint: 'Axes and fire hurt roots most.' },
  stone: { mob: 'eldstone', name: 'The Stone Elder', seal: 'sealstone', place: 'the highlands', hint: 'Knock off its plates with a pickaxe, then hit what glows.' },
};
const nextMove = (m, list) => { let s = 0; for (const [k, w] of list) if (k !== m.last) s += w; let r = G.rnd() * s; for (const [k, w] of list) { if (k === m.last) continue; r -= w; if (r <= 0) { m.last = k; setSt(m, k); return k; } } setSt(m, list[0][0]); return list[0][0]; };
const minions = (type) => G.mobs.filter(o => !o.dead && o.type === type && o.minion).length;
function callUp(m, type, n, cap) { for (let k = 0; k < n && minions(type) < cap; k++) { const a = G.rnd() * TAU, r = 7 + G.rnd() * 5, x = m.home[0] + Math.sin(a) * r, z = m.home[1] + Math.cos(a) * r, f = floorAt(x, m.y, z, 3, 6); if (f !== null) riseMob(type, x, f, z, { minion: true, night: false, awake: true }); } }
const spikesAt = (x, z, r, warn, dmg, src) => { const f = floorAt(x, src.y + 1, z, 2.5, 6); if (f === null) return {}; const h = { kind: 'snare', x, y: f, z, r, t: 0, warn, dmg, src }; G.haz.push(h); return h; };
function rocksAt(m, n, spread, dmg, warn) { const P = G.P; for (let k = 0; k < n; k++) { const a = G.rnd() * TAU, r = k ? Math.sqrt(G.rnd()) * spread : 0, x = P.x + P.vx * .4 + Math.sin(a) * r, z = P.z + P.vz * .4 + Math.cos(a) * r, f = floorAt(x, P.y, z, 2, 6); if (f === null) continue; G.haz.push({ kind: 'fall', x, y: f, z, r: 1.7, t: -k * .16, warn: warn || 1.25, dmg, src: m, step(h, dt) { if (h.t > h.warn && !h.did) { h.did = true; HOOK.snd('rockhit', h.x, h.y, h.z, 1); HOOK.fx('dig', h.x, h.y, h.z, 1.8, MATS[h.mat || MT.STONE].col, [0, 1, 0], MT.STONE); HOOK.shake(.12, h.x, h.y, h.z); if (hyp2(G.P.x - h.x, G.P.z - h.z) < h.r && Math.abs(G.P.y - h.y) < 2.4) hurtPlayer(h.dmg, h.src); } return h.t > h.warn + .5; } }); } }
const leash = (m) => { const P = G.P, d = hyp2(P.x - m.home[0], P.z - m.home[1]); return P.dead || d > (m.T.leash || 58); };
const stepTo = (m, dt, sp, stop) => { const [x, z] = toP(m), l = hyp2(x, z); if (l > (stop || 3)) walkMob(m, x, z, sp, dt, true); else { m.spd = damp(m.spd, 0, 6, dt); faceP(m, dt, 3); } const s = Math.floor(m.gait / (1.9 * m.s)); if (s !== m.stp) { m.stp = s; HOOK.snd('stomp', m.x, m.y, m.z, 1); HOOK.shake(.12, m.x, m.y, m.z); HOOK.fx('dust', m.x, m.y, m.z, .8); } return l; };
function bossRest(m) { m.hp = m.max; m.st = 'sleep'; m.t = 0; m.x = m.home[0]; m.z = m.home[1]; m.y = m.home[2]; m.plates = m.T.plates || 0; m.pl = null; m.phase = 1; m.s = m.T.size; m.cyc = 0; if (G.boss === m) { G.boss = null; HOOK.music(''); } for (const o of G.mobs) if (o.minion && !o.dead) setSt(o, 'sink'); }
function wakeBoss(m) { if (m.st !== 'sleep') return; setSt(m, 'wake'); G.boss = m; m.plates = m.T.plates || 0; m.pl = null; HOOK.snd('bosswake', m.x, m.y, m.z, 1, m.type); HOOK.shake(.6, m.x, m.y, m.z); HOOK.music('boss'); HOOK.toast(m.T.name); if (m.T.pitR) editLand(egg([m.x, m.y - .3, m.z], frameOf([0, 1, 0]), [m.T.pitR, m.T.pitR, 1.1]), 'dig', 0, 4, { only: q => q !== MT.SEALROCK && q !== MT.HEARTROCK }); }

const boss = (key, o) => { MOBS[key] = Object.assign({ key, boss: 1, land: 1, loot: {}, balls: [], walk: 1.4, run: 2.6, dmg: 28, size: 1, heavy: 1, pit: [2.4, 1.2], weak: {}, deadFor: 6 }, o); };
const B4 = (m, L) => { const s = Math.sin(m.yaw), c = Math.cos(m.yaw); return L.map(([x, y, f, r, p]) => [m.x + (s * f + c * x) * m.s, m.y + y * m.s, m.z + (c * f - s * x) * m.s, r * m.s, p || 0]); };

boss('eldclay', {
  name: 'The Clay Elder', hp: 1150, size: 1.3, r: 1.5, h: 3.7, mat: 'CLAY', pitR: 3, run: 2.9, weak: { shovel: 2.1, blade: 1, axe: .9, pick: .9, arrow: .75, torch: .4, hand: .4 },
  hits: m => m.st === 'roll' ? B4(m, [[0, 1.2, 0, 1.45]]) : B4(m, [[0, 1.3, 0, 1.4], [0, 2.7, .2, .95]]),
  think(m, dt) {
    const P = G.P; m.s = damp(m.s, 1.30 - .32 * (1 - m.hp / m.max), 2, dt); if (m.st !== 'sleep' && m.st !== 'wake' && leash(m)) { bossRest(m); return; } const d = distP(m), p2 = m.hp < m.max * .55; if (p2 && m.phase === 1) { m.phase = 2; setSt(m, 'roar'); callUp(m, 'mudkin', 2, 3); }
    switch (m.st) {
      case 'sleep': return; case 'wake': if (m.t > 3) setSt(m, 'walk'); return; case 'roar': if (m.t > 1.7) setSt(m, 'walk'); break;
      case 'walk': { stepTo(m, dt, m.T.run, 3); if (m.cd <= 0) { if (d < 5.2) nextMove(m, [['slam', 5], ['volley', 1], ['curl', 1.4]]); else nextMove(m, [['volley', 3], ['curl', 3.4], ['pillars', p2 ? 2.4 : 0]]); } break; }
      case 'slam': if (m.t < .8) faceP(m, dt, 2.2); if (!m.did && m.t > 1.05) { m.did = true; quake(m.x + Math.sin(m.yaw) * 2, m.y, m.z + Math.cos(m.yaw) * 2, 5.2, 30, m, .7); } if (m.t > 2.3) { setSt(m, 'walk'); m.cd = p2 ? .5 : 1; } break;
      case 'volley': faceP(m, dt, 3); { const n = Math.floor((m.t - .6) / .22); if (n >= 0 && n < (p2 ? 7 : 5) && n !== m.vn) { m.vn = n; const o = [m.x + Math.sin(m.yaw) * .8, m.y + 3.2 * m.s, m.z + Math.cos(m.yaw) * .8], v = lob(o, P.x + P.vx * .7 + (G.rnd() - .5) * 2.4, P.y + .8, P.z + P.vz * .7 + (G.rnd() - .5) * 2.4, 14, 14); throwAt('mud', o, v, 11, m, { r: .32 }); HOOK.snd('spit', ...o, .9); } if (m.t > 2.5) { m.vn = -1; setSt(m, 'walk'); m.cd = 1; } } break;
      case 'curl': faceP(m, dt, 3); if (m.t > .95) { const [x, z] = toP(m), l = hyp2(x, z) || 1; m.cx = x / l; m.cz = z / l; setSt(m, 'roll'); HOOK.snd('rumble', m.x, m.y, m.z, 1); } break;
      case 'roll': { const sp = 10.5, [x, z] = toP(m), l = hyp2(x, z) || 1, k = dt * .75; m.cx += (x / l - m.cx) * k; m.cz += (z / l - m.cz) * k; const q = hyp2(m.cx, m.cz) || 1; m.cx /= q; m.cz /= q; const f = tryStep(m, m.cx, m.cz, sp * dt, true), out = hyp2(m.x - m.home[0], m.z - m.home[1]) > 25; if (f === null || out && m.t > .4 && (m.cx * (m.x - m.home[0]) + m.cz * (m.z - m.home[1])) > 0) { setSt(m, 'dazed'); HOOK.snd('slam', m.x, m.y, m.z, 1); HOOK.shake(.45, m.x, m.y, m.z); HOOK.fx('ring', m.x, m.y, m.z, 3); break; } m.x += m.cx * sp * dt; m.z += m.cz * sp * dt; m.y = damp(m.y, f, 14, dt); m.yaw = Math.atan2(m.cx, m.cz); m.gait += sp * dt; m.spd = sp; if (!m.did && d < 2.3) { m.did = true; if (hurtPlayer(27, m) > 0) { P.vx += m.cx * 11; P.vz += m.cz * 11; P.vy = 5; } } if (Math.floor(m.gait / 1.6) !== m.gr) { m.gr = Math.floor(m.gait / 1.6); editLand(egg([m.x, m.y + .1, m.z], frameOf([0, 1, 0]), [1.1, 1.1, .45]), 'dig', 0, 2, { only: isEarth }); } if (m.t > 2.6) { setSt(m, 'walk'); m.cd = .8; } break; }
      case 'dazed': if (m.t > 2.8) { setSt(m, 'walk'); m.cd = .4; } break;
      case 'pillars': if (!m.did && m.t > .5) { m.did = true; for (let k = 0; k < 5; k++) { const a = k / 5 * TAU + G.rnd(), x = P.x + Math.sin(a) * 3.1, z = P.z + Math.cos(a) * 3.1; spikesAt(x, z, 1.0, 1.0 + k * .08, 10, m).grow = MT.CLAY; } HOOK.snd('rumble', P.x, P.y, P.z, .8); } if (m.t > 1.8) { setSt(m, 'walk'); m.cd = 1; } break;
    } settle(m, dt);
  },
  onHit: (m, it, p, dir, d) => m.st === 'sleep' ? (wakeBoss(m), d) : m.st === 'dazed' ? d * 1.5 : m.st === 'wake' ? d * .2 : d,
});
boss('eldroot', {
  name: 'The Root Elder', hp: 1000, size: 1.35, r: 1.4, h: 4, mat: 'DIRT', pitR: 2.6, weak: { axe: 2.0, torch: 3, blade: .95, pick: .8, shovel: .8, arrow: .8, hand: .4 },
  hits: m => m.st === 'under' ? [] : B4(m, [[0, 1.1, 0, 1.35], [0, 2.7, 0, 1.0]]),
  think(m, dt) {
    const P = G.P, p2 = m.hp < m.max * .5; if (m.st !== 'sleep' && m.st !== 'wake' && leash(m)) { bossRest(m); return; } const d = distP(m); if (p2 && m.phase === 1) { m.phase = 2; callUp(m, 'rootling', 2, 2); setSt(m, 'roar'); }
    if (m.st !== 'under' && m.st !== 'dive' && m.st !== 'burst' && m.st !== 'sleep' && m.st !== 'wake' && (m.lastDive === undefined ? m.max : m.lastDive) - m.hp > m.max * .15) { m.lastDive = m.hp; setSt(m, 'dive'); HOOK.snd('roots', m.x, m.y, m.z, 1); }
    switch (m.st) {
      case 'sleep': m.lastDive = m.max; return; case 'wake': if (m.t > 3) setSt(m, 'watch'); return; case 'roar': if (m.t > 1.6) setSt(m, 'watch'); break;
      case 'watch': faceP(m, dt, 2.4); if (m.cd <= 0) { if (d < 6.2) nextMove(m, [['sweep', 4], ['ring', 1.6], ['line', 1.4]]); else if (d > 15 && G.rnd() < .5) { m.last = 'dive'; setSt(m, 'dive'); } else nextMove(m, [['line', 3], ['ring', 2.6], ['lob', 2]]); } break;
      case 'sweep': if (m.t < .75) faceP(m, dt, 2); if (!m.did && m.t > .95) { m.did = true; HOOK.snd('lash', m.x, m.y + 1, m.z, 1); if (d < 6.4 && P.air < .10 && Math.abs(P.y - m.y) < 2) { if (hurtPlayer(26, m) > 0) { const [x, z] = toP(m), l = hyp2(x, z) || 1; P.vx += x / l * 10; P.vz += z / l * 10; P.vy = 4; } } HOOK.fx('sweep', m.x, m.y + .4, m.z, 6.2); } if (m.t > 1.0 && p2 && !m.twice && m.t > 1.5) { m.twice = true; m.t = .35; m.did = false; } if (m.t > 1.9) { m.twice = false; setSt(m, 'watch'); m.cd = .9; } break;
      case 'line': if (!m.did && m.t > .4) { m.did = true; const a0 = Math.atan2(P.x - m.x, P.z - m.z); for (const off of p2 ? [-.35, 0, .35] : [0]) for (let k = 0; k < 8; k++) { const r = 2.4 + k * 1.9; spikesAt(m.x + Math.sin(a0 + off) * r, m.z + Math.cos(a0 + off) * r, 1.15, .75 + k * .12, 16, m); } HOOK.snd('roots', m.x, m.y, m.z, .9); } faceP(m, dt, 1); if (m.t > 2.1) { setSt(m, 'watch'); m.cd = .8; } break;
      case 'ring': if (!m.did && m.t > .35) { m.did = true; spikesAt(P.x, P.z, 1.35, 1.0, 15, m); const a = G.rnd() * TAU, n = p2 ? 7 : 5; for (let k = 0; k < n; k++) if (k !== 1) spikesAt(P.x + Math.sin(a + k / n * TAU) * 2.7, P.z + Math.cos(a + k / n * TAU) * 2.7, 1.2, 1.0, 15, m); } faceP(m, dt, 2); if (m.t > 1.9) { setSt(m, 'watch'); m.cd = 1; } break;
      case 'lob': faceP(m, dt, 3); if (!m.did && m.t > .7) { m.did = true; for (let k = -1; k <= 1; k++) { const o = [m.x, m.y + 3.6, m.z], v = lob(o, P.x + P.vx * .6 + k * 2.2, P.y, P.z + P.vz * .6 - k * 1.4, 13, 14); throwAt('mud', o, v, 9, m, { r: .3 }); } HOOK.snd('spit', m.x, m.y + 3, m.z, 1); } if (m.t > 1.5) { setSt(m, 'watch'); m.cd = .7; } break;
      case 'dive': if (m.t > 1.0) { setSt(m, 'under'); const a = G.rnd() * TAU, r = 3 + G.rnd() * 4; let x = P.x + Math.sin(a) * r, z = P.z + Math.cos(a) * r; const q = hyp2(x - m.home[0], z - m.home[1]); if (q > 20) { x = m.home[0] + (x - m.home[0]) * 20 / q; z = m.home[1] + (z - m.home[1]) * 20 / q; } const f = floorAt(x, m.home[2] + 1.5, z, 3, 7); m.x = x; m.z = z; m.y = f === null ? m.home[2] : f; G.haz.push({ kind: 'mound', x: m.x, y: m.y, z: m.z, r: 2.2, t: 0, warn: 1.25, dmg: 20, src: m }); } break;
      case 'under': if (m.t > 1.25) { setSt(m, 'burst'); HOOK.snd('slam', m.x, m.y, m.z, .8); HOOK.fx('rise', m.x, m.y, m.z, 2, MATS[MT.DIRT].col); HOOK.shake(.3, m.x, m.y, m.z); } break; case 'burst': if (m.t > .9) { setSt(m, 'watch'); m.cd = .8; } break;
    }
  },
  onHit: (m, it, p, dir, d) => m.st === 'sleep' ? (wakeBoss(m), d) : m.st === 'wake' ? d * .2 : d,
});
/* plates: how many cover it. While any are left only a pickaxe does real work, and each few bites knock one off */
function plateHit(m, it, d, tier, each) {
  if (m.plates <= 0) return d; if (it.tool !== 'pick' || it.tier < tier) { HOOK.snd('clink', m.x, m.y + 2, m.z, .8); HOOK.fx('spark', m.x + Math.sin(m.yaw) * 1.2, m.y + 2, m.z + Math.cos(m.yaw) * 1.2, 1); if (G.t - (G.plT || -9) > 5) { G.plT = G.t; HOOK.toast(tier > 3 ? 'Its shell is heartrock. Only an ember pickaxe bites it' : 'Its plates turn that aside. Use a pickaxe'); } return d * .08; }
  m.pl = (m.pl === null || m.pl === undefined ? each : m.pl) - it.dmg * (tier > 3 ? 1 : 1.2); if (m.pl <= 0) { m.pl = each; m.plates--; HOOK.snd('platebreak', m.x, m.y + 2, m.z, 1); HOOK.fx('plate', m.x, m.y + 2.2 * m.s, m.z, 1, MATS[MT[m.T.mat]].col); HOOK.shake(.2, m.x, m.y, m.z); drop(tier > 3 ? 'heartrock' : 'stone', 3, m.x, m.y + 2, m.z); if (m.plates === 0) { setSt(m, 'kneel'); HOOK.snd('stoneroar', m.x, m.y, m.z, 1); } } return d * .12;
}
boss('eldstone', {
  name: 'The Stone Elder', hp: 850, size: 1.2, r: 1.6, h: 5, mat: 'STONE', plates: 6, pitR: 3.2, run: 2.5, weak: { pick: 1.0, blade: 1.0, axe: .9, shovel: .6, arrow: .9, torch: .3, hand: .3 },
  hits: m => m.st === 'kneel' ? B4(m, [[0, 1.6, .3, 1.5], [0, 2.4, .9, .9, 1]]) : B4(m, [[0, 2.5, 0, 1.55], [0, 4.1, .3, .8], [-.8, .8, 0, .8], [.8, .8, 0, .8]]),
  think(m, dt) {
    const P = G.P; if (m.st !== 'sleep' && m.st !== 'wake' && leash(m)) { bossRest(m); return; } const d = distP(m), p2 = m.hp < m.max * .5;
    switch (m.st) {
      case 'sleep': return; case 'wake': if (m.t > 3.4) setSt(m, 'walk'); return;
      case 'walk': stepTo(m, dt, m.T.run, 3.4); if (m.cd <= 0) { if (d < 6) nextMove(m, [['slam', 4], ['stomp', 3], ['swing', 3]]); else nextMove(m, [['throw', 3], ['stomp', 1.6], ['quarry', 2.6]]); } break;
      case 'slam': if (m.t < .85) faceP(m, dt, 1.8); if (!m.did && m.t > 1.15) { m.did = true; quake(m.x + Math.sin(m.yaw) * 2.6, m.y, m.z + Math.cos(m.yaw) * 2.6, 5.4, 34, m, .8); } if (m.t > 2.5) { setSt(m, 'walk'); m.cd = .9; } break;
      case 'swing': if (m.t < .6) faceP(m, dt, 2.6); if (!m.did && m.t > .8) { m.did = true; HOOK.snd('swipe', m.x, m.y + 2, m.z, 1); biteP(m, 5.2, 27, 1.2); } if (m.t > 1.6) { setSt(m, 'walk'); m.cd = .6; } break;
      case 'stomp': { faceP(m, dt, 1.4); const n = Math.floor((m.t - .7) / .62); if (n >= 0 && n < (p2 ? 4 : 3) && n !== m.vn) { m.vn = n; wave(m.x, m.y, m.z, m, 20, 15); } if (m.t > (p2 ? 3.6 : 3)) { m.vn = -1; setSt(m, 'walk'); m.cd = 1.1; } break; }
      case 'throw': faceP(m, dt, 3); if (!m.did && m.t > 1.1) { m.did = true; const o = [m.x, m.y + 5.2, m.z]; for (let k = 0; k < (p2 ? 3 : 1); k++) throwAt('rock', o, lob(o, P.x + P.vx * .7 + (k ? (G.rnd() - .5) * 6 : 0), P.y + .5, P.z + P.vz * .7 + (k ? (G.rnd() - .5) * 6 : 0), 15 - k * 2, 14), 25, m, { r: .6, lump: .8 }); HOOK.snd('heave', m.x, m.y + 3, m.z, 1); } if (m.t > 1.9) { setSt(m, 'walk'); m.cd = .7; } break;
      case 'quarry': if (!m.did && m.t > .8) { m.did = true; HOOK.snd('stoneroar', m.x, m.y + 3, m.z, 1); rocksAt(m, p2 ? 11 : 8, 6.5, 22); } if (m.t > 2.3) { setSt(m, 'walk'); m.cd = .9; } break;
      case 'kneel': m.spd = 0; if (m.t > 11) { setSt(m, 'mend'); } break; case 'mend': if (m.t > 1.6) { m.plates = 4; setSt(m, 'walk'); m.cd = .4; } break;
    } settle(m, dt);
  },
  onHit: (m, it, p, dir, d, part) => { if (m.st === 'sleep') { wakeBoss(m); return d; } if (m.st === 'wake') return d * .1; if (m.st === 'kneel') return d * 1.35; return plateHit(m, it, d, 2, 38); },
});
/* a ring that runs outward along the ground; jump it */
function wave(x, y, z, src, dmg, far) { HOOK.snd('slam', x, y, z, .8); HOOK.shake(.25, x, y, z); G.haz.push({ kind: 'wave', x, y, z, r: 1.5, t: 0, warn: 0, src, far, step(h, dt) { h.r += 9.5 * dt; const d = hyp2(G.P.x - h.x, G.P.z - h.z); if (!h.did && Math.abs(d - h.r) < .7 && G.P.air < .08 && Math.abs(G.P.y - h.y) < 2.2) { h.did = true; if (hurtPlayer(dmg, src) > 0) G.P.vy = 5; } return h.r > far; } }); }
boss('warden', {
  name: 'The Heartwarden', hp: 2100, size: 1.12, r: 1.9, h: 6.4, mat: 'HEARTROCK', plates: 7, leash: 90, run: 3.0, weak: { pick: 1, blade: 1, axe: .95, shovel: .7, arrow: .9, torch: .2, hand: .2 }, deadFor: 9,
  hits: m => m.st === 'kneel' ? B4(m, [[0, 2.0, 1.2, 1.25, 1], [0, 2.4, -.2, 1.8]]) : B4(m, [[0, 3.3, 0, 2.0], [0, 5.2, .5, 1.0], [-1.0, 1.1, 0, 1.0], [1.0, 1.1, 0, 1.0]]),
  think(m, dt) {
    const P = G.P; if (m.st !== 'sleep' && P.dead) { bossRest(m); return; } const d = distP(m), k = m.cyc || 0;
    switch (m.st) {
      case 'sleep': if (d < 17 && !G.ride && P.y < HALL.y + 3 && !P.dead) wakeBoss(m); return; case 'wake': if (m.t > 4.2) setSt(m, 'walk'); return;
      case 'walk': stepTo(m, dt, m.T.run + k * .4, 4); if (m.cd <= 0) { if (d < 7) nextMove(m, [['slam', 4], ['swing', 4], ['stomp', 2 + k]]); else nextMove(m, [['stomp', 2], ['embers', 2.4 + k], ['columns', 2.2], ['throw', 2], ['call', k ? 1.6 : 0]]); } break;
      case 'slam': if (m.t < .85) faceP(m, dt, 2); if (!m.did && m.t > 1.15) { m.did = true; quake(m.x + Math.sin(m.yaw) * 3.2, m.y, m.z + Math.cos(m.yaw) * 3.2, 6.2, 38, m, 0); wave(m.x + Math.sin(m.yaw) * 3.2, m.y, m.z + Math.cos(m.yaw) * 3.2, m, 18, 13); } if (m.t > 2.4) { setSt(m, 'walk'); m.cd = .9 - k * .2; } break;
      case 'swing': if (m.t < .55) faceP(m, dt, 3); if (!m.did && m.t > .75) { m.did = true; HOOK.snd('swipe', m.x, m.y + 2, m.z, 1); biteP(m, 6.4, 30, 1.25); } if (m.t > 1.5) { if (k && !m.twice) { m.twice = true; setSt(m, 'swing'); m.twice = true; } else { m.twice = false; setSt(m, 'walk'); m.cd = .6; } } break;
      case 'stomp': { faceP(m, dt, 1.4); const n = Math.floor((m.t - .7) / .6); if (n >= 0 && n < 3 + k && n !== m.vn) { m.vn = n; wave(m.x, m.y, m.z, m, 22, 24); } if (m.t > 2.6 + k * .6) { m.vn = -1; setSt(m, 'walk'); m.cd = 1; } break; }
      case 'throw': faceP(m, dt, 3); if (!m.did && m.t > 1.05) { m.did = true; const o = [m.x, m.y + 6.4, m.z]; for (let q = 0; q < 2 + k; q++) throwAt('rock', o, lob(o, P.x + P.vx * .7 + (q ? (G.rnd() - .5) * 7 : 0), P.y + .5, P.z + P.vz * .7 + (q ? (G.rnd() - .5) * 7 : 0), 16 - q * 2, 14), 26, m, { r: .65, lump: .7 }); HOOK.snd('heave', m.x, m.y + 4, m.z, 1); } if (m.t > 1.8) { setSt(m, 'walk'); m.cd = .7; } break;
      case 'embers': if (!m.did && m.t > .7) { m.did = true; HOOK.snd('stoneroar', m.x, m.y + 3, m.z, 1); rocksAt(m, 10 + k * 3, 8, 22, 1.2); for (const h of G.haz) if (h.kind === 'fall') h.mat = MT.EMBER; } if (m.t > 2.4) { setSt(m, 'walk'); m.cd = .8; } break;
      case 'columns': if (!m.did && m.t > .5) { m.did = true; const a0 = Math.atan2(P.x - m.x, P.z - m.z); for (let q = 0; q < 7; q++) { const r = 4 + q * 2.4; const h = spikesAt(m.x + Math.sin(a0) * r, m.z + Math.cos(a0) * r, 1.25, .8 + q * .13, 22, m); if (q === 2 || q === 5) h.grow = MT.BASALT; } HOOK.snd('rumble', m.x, m.y, m.z, 1); } if (m.t > 2.1) { setSt(m, 'walk'); m.cd = .9; } break;
      case 'call': if (!m.did && m.t > .8) { m.did = true; HOOK.snd('stoneroar', m.x, m.y + 3, m.z, 1); callUp(m, ['mudkin', 'rootling', 'shardling'][Math.floor(G.rnd() * 3)], 2, 3); } if (m.t > 1.8) { setSt(m, 'walk'); m.cd = 1; } break;
      case 'kneel': m.spd = 0; if (m.t > 10.5 || (m.hp < m.max * (1 - (k + 1) / 3) && k < 2)) { m.cyc = Math.min(2, k + 1); setSt(m, 'mend'); HOOK.snd('stoneroar', m.x, m.y + 2, m.z, 1); } break;
      case 'mend': if (!m.did && m.t > .6) { m.did = true; HOOK.fx('rise', m.x, m.y, m.z, 2.4, MATS[MT.HEARTROCK].col); for (let q = 0; q < 3; q++) { const a = q * 2.1 + G.rnd(), x = m.x + Math.sin(a) * 5, z = m.z + Math.cos(a) * 5; editLand(egg([x, HALL.floor, z], frameOf([0, 1, 0]), [1.5, 1.5, .8]), 'dig', 0, 4, { only: q2 => q2 === MT.HEARTROCK }); } } if (m.t > 2.2) { m.plates = 5 + (m.cyc || 0); m.pl = null; setSt(m, 'walk'); m.cd = .3; } break;
    } settle(m, dt);
  },
  onHit: (m, it, p, dir, d) => m.st === 'sleep' || m.st === 'wake' ? 0 : m.st === 'kneel' ? d * 1.5 : plateHit(m, it, d * .5, 4, 42),
  dying(m) { if (m.dead > 1 && Math.floor(m.dead * 3) !== m.dk) { m.dk = Math.floor(m.dead * 3); HOOK.fx('crumble', m.x + (G.rnd() - .5) * 3, m.y + G.rnd() * 4, m.z + (G.rnd() - .5) * 3, 1.3, MATS[MT.HEARTROCK].col); HOOK.snd('rockhit', m.x, m.y + 2, m.z, .7); HOOK.shake(.2, m.x, m.y, m.z); } },
});
function bossDead(m) {
  G.boss = null; HOOK.music(''); HOOK.snd('bossdie', m.x, m.y + 2, m.z, 1, m.type); HOOK.shake(.7, m.x, m.y, m.z); for (const o of G.mobs) if (o.minion && !o.dead) setSt(o, 'sink'); G.haz.length = 0; G.kills[m.type] = 1;
  for (const k in ELDER) if (ELDER[k].mob === m.type) { drop(ELDER[k].seal, 1, m.x, m.y + 2, m.z); if (k === 'clay') drop('livingclay', 4, m.x, m.y + 2, m.z); if (k === 'root') drop('heartroot', 3, m.x, m.y + 2, m.z); if (k === 'stone') drop('corestone', 3, m.x, m.y + 2, m.z); m.heapT = 2; G.lairs[k].done = true; HOOK.toast(m.T.name + ' is still'); } if (m.type === 'warden') { G.wardenDead = true; HOOK.quest('warden'); } questTick();
}

/* ---- old stones: things that belong to the world and can be touched ---- */
const boxAt = (x, y, z, yaw, hx, hy, hz) => { const c = Math.cos(yaw), s = Math.sin(yaw); return { c: [x, y, z], h: [hx, hy, hz], ax: [[c, 0, -s], [0, 1, 0], [s, 0, c]], R: hyp3(hx, hy, hz) }; };
const SOCK = ['clay', 'root', 'stone'];
function placeStones() {
  const A = G.gen, F = G.fixtures = [], S = G.solids = [], o = A.mkInfo(); const y0 = A.ringH;
  for (let k = 0; k < 9; k++) { const a = k / 9 * TAU + .35, x = Math.sin(a) * 10.4, z = Math.cos(a) * 10.4, y = A.surface(x, z, o).h - .1, q = k % 3 === 0 ? SOCK[k / 3] : null, h = q ? 3.1 : 2.3 + h01(k, 3, G.seed) * 1.3; F.push({ key: q ? 'socket' : 'menhir', seal: q, x, y, z, yaw: a + PI, h, r: 1.0, s: h / 3, v: k }); S.push(boxAt(x, y + h / 2, z, a, .55, h / 2, .32)); }
  G.disc = { x: 0, y: y0, z: 0, home: y0, low: HALL.floor + .05, v: 0 }; F.push(G.discF = { key: 'disc', x: 0, y: y0, z: 0, yaw: 0, h: .3, r: 1.6 });
  G.discBoxes = [0, PI / 4].map(a => boxAt(0, y0, 0, a, SHAFT_R * .90, .20, SHAFT_R * .90)); S.push(...G.discBoxes);
  G.lairs = {}; for (const L of A.LAIRS) { const e = ELDER[L.key]; G.lairs[L.key] = { x: L.x, y: L.y, z: L.z, done: false, key: L.key }; for (let k = 0; k < 9; k++) { const q = h01(k, 4, G.seed + L.b), a = (k + (q - .5) * .4) / 9 * TAU + .2, r = 22.5 + q * 4, x = L.x + Math.sin(a) * r, z = L.z + Math.cos(a) * r, y = A.surface(x, z, o).h - .3, s = .85 + h01(k, 5, G.seed + L.b) * .55; F.push({ key: 'guard' + L.key, x, y, z, yaw: a + PI, h: 3 * s, r: 1.2, s, v: k, lair: L.key }); S.push(boxAt(x, y + 1.5 * s, z, a, .75 * s, 1.5 * s, .6 * s)); } const x = L.x, z = L.z + 7; F.push({ key: 'cairn', lair: L.key, x, y: A.surface(x, z, o).h - .05, z, yaw: PI, h: 1.7, r: .9, s: 1, v: 0 }); }
  for (let k = 0; k < 7; k++) { const q = k / 7 * TAU, r = k & 1 ? 10 : 17; lampOn(A.hall.x + Math.sin(q) * r, HALL.floor + 4.5, A.hall.z + Math.cos(q) * r, 2, 225); }
  const hx = A.hall.x * 1.85, hz = A.hall.z * 1.85; F.push(G.heartF = { key: 'heart', x: hx, y: HALL.floor + 1.2, z: hz, yaw: 0, h: 3.4, r: 1.7, s: 1, v: 0 });
}
const sealsSet = () => SOCK.filter(k => G.seals[k]).length;
function fixPrompt(f) {
  switch (f.key) {
    case 'socket': return G.seals[f.seal] ? 'The ' + f.seal + ' seal is set' : hasItem('seal' + f.seal) ? 'Set the ' + f.seal + ' seal' : G.flags.ring ? 'A hollow the shape of ' + f.seal : 'Touch the old stone';
    case 'guardclay': case 'guardroot': case 'guardstone': return ''; case 'menhir': return f.lair ? '' : G.flags.ring ? '' : 'Touch the old stone'; case 'disc': return sealsSet() < 3 ? (G.flags.ring ? 'Sealed: ' + sealsSet() + ' of 3 seals set' : '') : G.ride ? '' : G.disc.y > G.disc.home - 5 ? 'Go down to the Heart' : 'Go back up';
    case 'cairn': { const L = G.lairs[f.lair], e = ELDER[f.lair]; if (L.done) return ''; const m = G.mobs.find(q => q.type === e.mob); return m && m.st !== 'sleep' ? '' : 'Wake ' + e.name.toLowerCase().replace('the', 'the'); }
    case 'heart': return G.wardenDead ? (G.ended ? '' : 'Touch the Heart') : '';
  } return '';
}
function useFixture(f) {
  switch (f.key) {
    case 'socket': if (!G.seals[f.seal] && takeSeal('seal' + f.seal)) { G.seals[f.seal] = true; HOOK.snd('sealset', f.x, f.y + 1.5, f.z, 1); HOOK.fx('seal', f.x, f.y + 1.8, f.z, 1); HOOK.shake(.3, f.x, f.y, f.z); if (sealsSet() === 3) { HOOK.toast('The way down is open'); HOOK.snd('bosswake', 0, G.disc.y, 0, .8); HOOK.shake(.8, 0, G.disc.y, 0); } questTick(); return true; } if (!G.flags.ring) return touchRing(f); if (!G.seals[f.seal]) HOOK.toast('It waits for the ' + f.seal + ' seal'); return true;
    case 'menhir': if (!f.lair && !G.flags.ring) return touchRing(f); return false; case 'disc': if (sealsSet() === 3 && !G.ride) { if (hyp2(G.P.x, G.P.z) > 2.9) { HOOK.toast('Stand on the stone'); return true; } G.ride = { dir: G.disc.y > G.disc.home - 5 ? -1 : 1, t: 0 }; HOOK.snd('grind', 0, G.disc.y, 0, 1); return true; } return false;
    case 'cairn': { const e = ELDER[f.lair]; if (G.lairs[f.lair].done) return false; const m = G.mobs.find(q => q.type === e.mob); if (m && m.st === 'sleep') { HOOK.snd('horn', f.x, f.y, f.z, 1); wakeBoss(m); return true; } return false; }
    case 'heart': if (G.wardenDead && !G.ended) { G.ended = 1; G.calm = true; HOOK.ending(); return true; } return false;
  } return false;
}
function takeSeal(k) { for (let i = 0; i < 32; i++) { const s = G.P.slots[i]; if (s && s.k === k) { return true; } } return false; }   // the seal's gift stays with you
function touchRing(f) { G.flags.ring = true; HOOK.snd('sealset', f.x, f.y + 1.5, f.z, .8); HOOK.fx('seal', f.x, f.y + 1.6, f.z, 1); HOOK.say('ring'); questTick(); return true; }
function hitFixture(f, it, p) { if (f.key === 'cairn') { useFixture(f); return; } HOOK.snd('clink', p[0], p[1], p[2], .6); HOOK.fx('spark', p[0], p[1], p[2], .6); }
function rideStep(dt) {                                  // the old stone carries you down through every layer of the world
  const R = G.ride, D = G.disc, P = G.P; R.t += dt; const to = R.dir < 0 ? D.low : D.home, left = Math.abs(to - D.y), sp = Math.min(6.2, .6 + R.t * 2.2, .5 + left * 1.3); const mv = Math.min(left, sp * dt) * R.dir; D.y += mv; if (Math.floor(R.t / 1.1) !== R.k) { R.k = Math.floor(R.t / 1.1); HOOK.snd('grind', 0, D.y, 0, .8); HOOK.shake(.05, 0, D.y, 0); }
  const fx = Math.sin(P.yaw), fz = Math.cos(P.yaw); P.x += (fx * IN.mz - fz * IN.mx) * 2.5 * dt; P.z += (fz * IN.mz + fx * IN.mx) * 2.5 * dt; const l = hyp2(P.x, P.z); if (l > 2.9) { P.x *= 2.9 / l; P.z *= 2.9 / l; } P.y = D.y + .21; P.vx = P.vy = P.vz = 0; P.ground = true; syncDisc(); if (left < .01) { D.y = to; syncDisc(); G.ride = null; HOOK.snd('slam', 0, D.y, 0, .7); HOOK.shake(.3, 0, D.y, 0); }
}
function syncDisc() { const y = G.disc.y; for (const b of G.discBoxes) b.c[1] = y; G.discF.y = y; }

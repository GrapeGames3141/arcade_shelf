/* =========================================================================
   Rules, part 4: animals, and creatures made of the land. They sense, steer,
   wind up before they hit, and leave things behind.
   ========================================================================= */
const MOBS = {
  deer: { name: 'Deer', hp: 26, r: .42, h: 1.5, walk: 1.2, run: 8.4, shy: 15, loot: { hide: [2, 3], meat: [2, 3] }, balls: [[.95, 0, .44], [1.0, -.4, .38], [1.55, .75, .26]], animal: 1 },
  rabbit: { name: 'Rabbit', hp: 7, r: .2, h: .4, walk: .9, run: 7, shy: 8, loot: { hide: [1, 1], meat: [1, 1] }, balls: [[.2, 0, .27]], animal: 1 },
  sheep: { name: 'Sheep', hp: 28, r: .45, h: 1.1, walk: .8, run: 4.6, shy: 0, loot: { wool: [2, 3], meat: [2, 2] }, balls: [[.75, 0, .52], [.95, .6, .28]], animal: 1 },
  boar: { name: 'Boar', hp: 54, r: .45, h: 1.0, walk: 1.1, run: 5, dmg: 15, loot: { hide: [2, 2], meat: [3, 4] }, balls: [[.62, 0, .48], [.6, .65, .34]], animal: 1, wild: 1 },
  wolf: { name: 'Wolf', hp: 44, r: .38, h: 1.0, walk: 1.5, run: 6.9, dmg: 10, loot: { hide: [2, 2], meat: [1, 1] }, balls: [[.7, 0, .42], [.82, .62, .28]], animal: 1, wild: 1 },
  bear: { name: 'Bear', hp: 130, r: .7, h: 1.7, walk: 1.2, run: 6.6, dmg: 25, loot: { hide: [5, 6], meat: [5, 6] }, balls: [[1.0, 0, .72], [1.05, -.6, .6], [1.1, .95, .42]], animal: 1, wild: 1 },
  spider: { name: 'Cave spider', hp: 32, r: .45, h: .6, walk: 1.6, run: 4.9, dmg: 8, loot: { silk: [1, 2] }, balls: [[.35, 0, .46]], animal: 1, wild: 1, crawl: 1, dark: 1 },
  mudkin: { name: 'Mudkin', hp: 38, r: .42, h: 1.0, walk: 1.6, run: 3.4, dmg: 10, loot: { livingclay: [1, 2], clay: [2, 4] }, balls: [[.5, 0, .5]], land: 1, mat: 'CLAY', pit: [.8, .5], weak: { shovel: 2.2, blade: .85, pick: 1 } },
  rootling: { name: 'Rootling', hp: 52, r: .5, h: 1.0, walk: 1.9, run: 5.3, dmg: 12, loot: { heartroot: [1, 1], stick: [2, 4], fibre: [1, 3] }, balls: [[.55, 0, .55]], land: 1, mat: 'DIRT', pit: [.95, .55], weak: { axe: 2.2, torch: 2.5, blade: 1, pick: .8 } },
  cragback: { name: 'Cragback', hp: 140, r: .85, h: 2.5, walk: 1.5, run: 2.3, dmg: 25, loot: { corestone: [1, 1], stone: [6, 10] }, balls: [[1.35, 0, .85], [2.15, .25, .45], [.6, 0, .6]], land: 1, mat: 'STONE', pit: [1.5, .9], weak: { pick: 2.5, blade: .5, axe: .6, shovel: .5, arrow: .4, torch: .3, hand: .3 }, heavy: 1 },
  shardling: { name: 'Shardling', hp: 44, r: .4, h: 1.2, walk: 2, run: 4.6, dmg: 10, loot: { shard: [1, 1], crystal: [1, 3] }, balls: [[.7, 0, .55]], land: 1, mat: 'SLATE', pit: [.7, .4], weak: { pick: 1.9, blade: .9, arrow: 1.1 }, hover: 1, dark: 1 },
};
function hitBalls(m) { const T = m.T, out = [], s = Math.sin(m.yaw) * m.s, c = Math.cos(m.yaw) * m.s; if (T.hits) return T.hits(m); if (T.crawl && m.up) { const u = m.up; return [[m.x + u[0] * .3, m.y + u[1] * .3, m.z + u[2] * .3, .48 * m.s, 0]]; } for (const [y, f, r] of T.balls) out.push([m.x + s * f, m.y + y * m.s * (m.sq || 1), m.z + c * f, r * m.s, 0]); return out; }
function addMob(type, x, y, z, o) { const T = MOBS[type]; const m = Object.assign({ id: G.nextId++, type, T, x, y, z, vx: 0, vy: 0, vz: 0, yaw: G.rnd() * TAU, s: 1, hp: T.hp, max: T.hp, st: 'idle', t: 0, cd: 0, cd2: 2 + G.rnd() * 3, stagger: 0, flash: 0, gait: 0, spd: 0, side: G.rnd() < .5 ? 1 : -1, sideT: 0, age: 0, anger: 0, dead: 0, seed: G.rnd(), burn: 0, sq: 1 }, o); if (G.diff === 2 && !T.boss) { m.hp = m.max = m.max * 1.2; } if (o && o.s && !o.hp) m.hp = m.max = T.hp * o.s; G.mobs.push(m); return m; }
const setSt = (m, st) => { m.st = st; m.t = 0; m.did = false; };
const P_ = () => G.P;

/* ---- the floor under a point, land or building ---- */
function floorAt(x, y, z, up, down) {
  const sx = solid(x, y + up, z); let f = null; if (!sx) { const h = castLand([x, y + up, z], [0, -1, 0], up + down); if (h) f = h.p[1]; } else if (!solid(x, y + up + .8, z)) { const h = castLand([x, y + up + .8, z], [0, -1, 0], up + down + .8); if (h) f = h.p[1]; }
  const c = colOf(x, z); if (c && c.K) for (let q = up; q > -down; q -= .5) if (blockedAt(x, y + q, z)) { const t = Math.round((y + q - YMIN) * 2) / 2 + YMIN + .1; if (f === null || t > f) f = t; break; } return f;
}
const bodyBlocked = (x, y, z, h) => solid(x, y + h * .55, z) || solid(x, y + h * .95, z) || blockedAt(x, y + h * .5, z) || blockedAt(x, y + h * .9, z);
function tryStep(m, dx, dz, d, brave) {
  const T = m.T, x = m.x + dx * d, z = m.z + dz * d, h = Math.min(T.h * m.s, 2), ax = m.x + dx * (d + T.r * m.s), az = m.z + dz * (d + T.r * m.s), f = floorAt(x, m.y, z, 1.0, brave ? 7 : 2.2); if (f === null) return null; if (f - m.y > (T.heavy ? 1.25 : 1.0)) return null; if (bodyBlocked(ax, Math.max(f, m.y), az, h)) return null; const w = fluidAt(x, f + .5, z); if (w && (w[1] || (w[0] - f > 1.0 && !brave && !T.swim))) return null; return f;
}
const TURNS = [0, .5, -.5, 1.0, -1.0, 1.6, -1.6, 2.3, -2.3];
function walkMob(m, dx, dz, sp, dt, brave) {              // steer along a direction, slipping round what is in the way; true if it moved
  const l = hyp2(dx, dz); if (l < 1e-3 || sp <= 0) { m.spd = damp(m.spd, 0, 8, dt); return false; } dx /= l; dz /= l; m.sideT -= dt; const d = Math.max(.02, sp * dt); let ok = null, ux = dx, uz = dz, n = 0;
  for (const a0 of TURNS) { const a = a0 * m.side, c = Math.cos(a), s = Math.sin(a), ex = dx * c + dz * s, ez = -dx * s + dz * c; ok = tryStep(m, ex, ez, d, brave); if (ok !== null) { ux = ex; uz = ez; if (n && m.sideT <= 0) m.sideT = 1.2; break; } n++; }
  if (ok === null) { m.spd = damp(m.spd, 0, 8, dt); if (m.sideT <= 0) { m.side = -m.side; m.sideT = .8; } m.jam = (m.jam || 0) + dt; return false; } m.jam = Math.max(0, (m.jam || 0) - dt * (n < 3 ? 1 : -.3));
  m.x += ux * d; m.z += uz * d; m.spd = damp(m.spd, sp, 8, dt); m.fy = ok; const want = Math.atan2(ux, uz); m.yaw += clamp(angDiff(m.yaw, want), -dt * 7, dt * 7); m.gait += sp * dt; return true;
}
function settle(m, dt) {                                 // gravity and standing on things
  if (m.T.hover) return; const f = floorAt(m.x, m.y, m.z, 1.1, 1.2), w = m.T.animal ? fluidAt(m.x, m.y + .5 * m.s, m.z) : null;
  if (w && !w[1]) { m.vy = 0; m.y = damp(m.y, w[0] - .75 * m.s, 5, dt); m.swim = 1; m.air = false; return; } m.swim = 0;
  if (m.vy > 0 || f === null || m.y > f + .28) { m.vy -= 20 * dt; m.y += m.vy * dt; m.air = true; if (f !== null && m.y <= f && m.vy <= 0) { m.y = f; m.vy = 0; m.air = false; m.landed = 1; } if (m.y < YMIN) m.gone = true; } else { m.air = false; m.vy = 0; m.y = damp(m.y, f, f > m.y ? 14 : 18, dt); if (Math.abs(m.y - f) < .01) m.y = f; }
}
function shoveMob(m, dt) { if (Math.abs(m.vx) + Math.abs(m.vz) > .05) { const l = hyp2(m.vx, m.vz), f = tryStep(m, m.vx / l, m.vz / l, l * dt, true); if (f !== null) { m.x += m.vx * dt; m.z += m.vz * dt; } else { m.vx *= -.2; m.vz *= -.2; } const k = Math.exp(-(m.air ? 1.2 : 6) * dt); m.vx *= k; m.vz *= k; } }
function sees(m, far) { const P = G.P, d = hyp3(P.x - m.x, P.y - m.y, P.z - m.z); if (d > far || P.dead) return false; const o = [m.x, m.y + Math.min(1.6, m.T.h * m.s * .8), m.z], e = [P.x, P.y + 1.2, P.z], v = vsub(e, o), l = vlen(v); if (l < 1.5) return true; const u = vmul(v, 1 / l); if (castLand(o, u, l - .4)) return false; for (let t = 1; t < l - .5; t += .5) if (blockedAt(o[0] + u[0] * t, o[1] + u[1] * t, o[2] + u[2] * t)) return false; return true; }
const toP = m => [G.P.x - m.x, G.P.z - m.z], distP = m => hyp3(G.P.x - m.x, (G.P.y - m.y) * .8, G.P.z - m.z);
const faceP = (m, dt, k) => { const [x, z] = toP(m); m.yaw += clamp(angDiff(m.yaw, Math.atan2(x, z)), -dt * (k || 6), dt * (k || 6)); };
function biteP(m, reach, dmg, arc) { const d = distP(m), [x, z] = toP(m); if (d < reach && Math.abs(angDiff(m.yaw, Math.atan2(x, z))) < (arc || 1.0) && Math.abs(G.P.y - m.y) < 2) { const h = hurtPlayer(dmg * (m.dmgK || 1), m); if (h > 0) { const l = hyp2(x, z) || 1; G.P.vx += x / l * 5; G.P.vz += z / l * 5; } return true; } return false; }

/* ---- hurting them ---- */
function hitMob(m, it, p, dir, k, part) {
  if (m.dead || m.st === 'sink') return; const T = m.T; let w = T.weak ? (T.weak[it.tool] === undefined ? .7 : T.weak[it.tool]) : it.tool === 'blade' ? 1 : it.tool === 'axe' ? .95 : .8; let d = it.dmg * w * (k || 1); if (G.P.vy < -2.5 && !G.P.ground) d *= 1.3; if (T.onHit) { const r = T.onHit(m, it, p, dir, d, part); if (r === false) return; d = r; }
  if (it.fire && T.key !== 'cragback') m.burn = Math.max(m.burn, 2.5); harmMob(m, d, it.tool, dir, p, w > 1.5);
}
function harmMob(m, d, how, dir, p, good) {
  if (m.dead) return; if (m.hot && how !== 'fire') d *= 1.35; m.hp -= d; m.flash = 1; m.anger = 12; m.seen = 1; p = p || [m.x, m.y + m.T.h * .6, m.z]; HOOK.snd(m.T.land ? 'hitland' : 'hitflesh', p[0], p[1], p[2], good ? 1 : .7, m.type); HOOK.fx('hit', p[0], p[1], p[2], good ? 1.4 : .9, m.T.land ? MATS[MT[m.T.mat]].col : [.55, .10, .08], dir, m.type); HOOK.fx('num', p[0], p[1] + .3, p[2], Math.max(1, Math.round(d)), good);
  if (dir && !m.T.boss) { const kb = (m.T.heavy ? .8 : how === 'blade' ? 3.4 : how === 'arrow' ? 2.6 : 4.2) * (good ? 1.3 : 1) * (m.poise > 0 && m.stagger <= 0 ? .4 : 1); m.vx += dir[0] * kb; m.vz += dir[2] * kb; } if (!m.T.boss && (d > m.max * .22 || how === 'tree') && !m.T.heavy && !(m.poise > 0)) { m.stagger = Math.max(m.stagger, .42); m.poise = 2.1; } if (m.T.flock) for (const o of G.mobs) if (o.type === m.type && !o.tame && hyp2(o.x - m.x, o.z - m.z) < 26) { o.anger = Math.max(o.anger, 8); }
  if (m.type === 'wolf' && !m.tame) for (const o of G.mobs) if (o.type === 'wolf' && !o.tame && hyp2(o.x - m.x, o.z - m.z) < 30) o.anger = Math.max(o.anger, 9); if (m.hp <= 0) killMob(m, how, dir);
}
function killMob(m, how, dir) {
  if (m.dead) return; m.dead = .001; m.dir = dir || [0, 0, 1]; if (m.T.boss) { bossDead(m); return; } G.kills[m.type] = (G.kills[m.type] || 0) + 1; HOOK.snd('die', m.x, m.y + .6, m.z, 1, m.type); const rn = (a, b) => a + Math.floor(G.rnd() * (b - a + 1)); if (!m.noLoot) for (const k in m.T.loot) { const n = rn(...m.T.loot[k]) * (m.s < .8 ? .5 : 1); if (n >= 1) drop(k, Math.floor(n), m.x, m.y + .7, m.z); }
  if (m.T.land) { crumble(m); if (m.type === 'mudkin' && how === 'blade' && m.s >= 1 && G.diff > 0) for (let q = 0; q < 2; q++) { const a = m.yaw + (q ? 1.6 : -1.6); addMob('mudkin', m.x + Math.sin(a) * .6, m.y + .3, m.z + Math.cos(a) * .6, { s: .62, noLoot: true, anger: 20, vy: 4, vx: Math.sin(a) * 3, vz: Math.cos(a) * 3, night: m.night, st: 'chase' }); } } if (m.region) { m.region.left--; m.region.live--; } questTick();
}
/* a land creature falls apart, and its body becomes a real heap of what it was made of */
function crumble(m) { m.heapT = .55; HOOK.fx('crumble', m.x, m.y, m.z, m.s, MATS[MT[m.T.mat]].col, null, m); }
function heap(m) { const [r, h] = m.T.pit, s = m.s * .82; const f = floorAt(m.x, m.y, m.z, 1, 3); if (f === null) return; for (const p of piecesNear(m.x, m.z)) if (!p.gone && hyp3(p.x - m.x, p.y - m.y, p.z - m.z) < r + 1.2) return; if (hyp3(G.P.x - m.x, G.P.y - f, G.P.z - m.z) < r * s + .5) { drop(ITEMS[MATS[MT[m.T.mat]].item].key, Math.max(2, Math.round(6 * s)), m.x, f + .5, m.z); return; } const e = egg([m.x, f + h * .12 * s, m.z], frameOf([0, 1, 0]), [r * s, r * s, h * .8 * s]); editLand(e, 'add', MT[m.T.mat], 0); HOOK.snd('heap', m.x, f, m.z, .7); HOOK.fx('dust', m.x, f + .3, m.z, 1.2 * s); }
function pit(m) { const [r, h] = m.T.pit; const f = floorAt(m.x, m.y, m.z, 1.5, 3); if (f === null) return false; m.y = f; editLand(egg([m.x, f - h * .05, m.z], frameOf([0, 1, 0]), [r * m.s, r * m.s, h * m.s]), 'dig', 0, 4, { only: q => q !== MT.SEALROCK && q !== MT.HEARTROCK }); return true; }
/* night: something gets up out of the ground */
function riseMob(type, x, y, z, o) { const m = addMob(type, x, y, z, Object.assign({ st: 'rise', night: true, anger: 30 }, o)); HOOK.snd('rumble', x, y, z, m.T.heavy ? 1 : .6, type); HOOK.fx('rise', x, y, z, m.s * (m.T.heavy ? 1.6 : 1), MATS[MT[m.T.mat]].col, null, m); return m; }

/* ---- things in the air ---- */
function throwAt(kind, o, v, dmg, from, e) { G.shots.push(Object.assign({ kind, x: o[0], y: o[1], z: o[2], vx: v[0], vy: v[1], vz: v[2], dmg, from, t: 0, g: 14, r: .18, seed: G.rnd() }, e)); }
function lob(o, tx, ty, tz, sp, g) { const dx = tx - o[0], dy = ty - o[1], dz = tz - o[2], d = hyp2(dx, dz), t = Math.max(.25, d / sp); return [dx / t, dy / t + .5 * g * t, dz / t]; }
function shoot(k) { const P = G.P, ember = slotN('emberarrow') > 0; if (G.mode !== 'build' && !takeItem(ember ? 'emberarrow' : 'arrow', 1)) return; const o = eyeOf(P), d = lookOf(P), sp = 18 + 32 * k, r = P.right || [-Math.cos(P.yaw), 0, Math.sin(P.yaw)]; throwAt('arrow', vadd(vmad(o, d, .5), [r[0] * -.0, -.08, r[2] * -.0]), vmul(d, sp), (9 + 17 * k * k) + (ember ? 14 : 0), P, { g: 9, r: .06, mine: 1, fire: ember, k }); HOOK.snd('bow', P.x, P.y + 1.4, P.z, .4 + k * .5); G.stat.shots++; }
function stepShots(dt) {
  const P = G.P; for (let i = G.shots.length - 1; i >= 0; i--) {
    const s = G.shots[i]; s.t += dt; if (s.stuck !== undefined) { s.stuck += dt; if (s.stuck > 40 || !solid(s.x + s.vx * .1, s.y + s.vy * .1, s.z + s.vz * .1) && !s.hold) { G.shots.splice(i, 1); continue; } if (s.keep && hyp3(P.x - s.x, P.y + .8 - s.y, P.z - s.z) < 1.5) { giveItem(s.fire ? 'emberarrow' : 'arrow', 1); HOOK.snd('pick', s.x, s.y, s.z, .4); G.shots.splice(i, 1); } continue; }
    s.vy -= s.g * dt; const v = [s.vx, s.vy, s.vz], l = vlen(v) * dt, d = vnorm(v), o = [s.x, s.y, s.z]; let end = l, what = null, who = null; const h = castLand(o, d, l + .05); if (h && h.t < end) { end = h.t; what = 'land'; } else if (solid(s.x, s.y, s.z) && s.t > .05) { end = 0; what = 'land'; }
    for (const p of piecesNear(s.x, s.z)) if (!p.gone && !p.open) for (const b of p.boxes) { const q = rayBox(o, d, b); if (q && q.t < end) { end = q.t; what = 'piece'; } }
    if (s.mine) { for (const m of G.mobs) { if (m.dead || (s.hits && s.hits.has(m))) continue; for (const b of hitBalls(m)) { const t = rayBall(o, d, b[0], b[1], b[2], b[3] + s.r + .05); if (t !== null && t < end) { end = t; what = 'mob'; who = m; s.part = b[4]; } } } }
    else if (!P.dead) for (const [oy, r] of BODY) { const t = rayBall(o, d, P.x, P.y + oy, P.z, r + s.r); if (t !== null && t < end) { end = t; what = 'player'; } }
    s.x += d[0] * end; s.y += d[1] * end; s.z += d[2] * end; if (!what) { if (s.t > 8 || s.y < YMIN) G.shots.splice(i, 1); continue; }
    if (s.kind === 'arrow') {
      if (what === 'mob') { const w = who.T.weak ? (who.T.weak.arrow === undefined ? .8 : who.T.weak.arrow) : 1; hitMob(who, { tool: 'arrow', dmg: s.dmg * (who.T.weak && who.T.weak.arrow === undefined ? 1 : 1), fire: s.fire }, [s.x, s.y, s.z], d, 1, s.part); if (G.rnd() < .5) drop(s.fire ? 'emberarrow' : 'arrow', 1, s.x, s.y, s.z); G.shots.splice(i, 1); G.stat.hits++; } else { s.stuck = 0; s.keep = G.rnd() < .75; s.hold = what === 'piece'; s.vx = d[0]; s.vy = d[1]; s.vz = d[2]; HOOK.snd('thunk', s.x, s.y, s.z, .6); }
      continue;
    }
    if (what === 'player') { const hurt = hurtPlayer(s.dmg, s.from || { x: s.x - d[0] * 3, y: s.y, z: s.z - d[2] * 3 }); if (hurt > 0 && s.kind === 'mud') { P.slow = 2.2; HOOK.fx('mudface', 0, 0, 0, 1); } if (hurt > 0 && s.kind === 'rock') { P.vx += d[0] * 7; P.vz += d[2] * 7; P.vy = Math.max(P.vy, 2); } }
    HOOK.snd(s.kind === 'mud' ? 'splat' : s.kind === 'shard' ? 'shatter' : 'rockhit', s.x, s.y, s.z, .8); HOOK.fx(s.kind === 'mud' ? 'mud' : s.kind === 'shard' ? 'shards' : 'dig', s.x, s.y, s.z, s.kind === 'rock' ? 1.2 : .7, s.kind === 'mud' ? MATS[MT.CLAY].col : s.kind === 'shard' ? [.6, .9, 1] : MATS[MT.STONE].col, [0, 1, 0], MT.STONE);
    if (s.kind === 'rock' && what !== 'player' && s.lump && !piecesNear(s.x, s.z).some(p => hyp3(p.x - s.x, p.y - s.y, p.z - s.z) < 3)) editLand(egg([s.x, s.y - .05, s.z], frameOf([0, 1, 0]), [s.lump, s.lump, s.lump * .8]), 'add', MT.STONE, 0); if (s.boom) s.boom(s); G.shots.splice(i, 1);
  }
}

/* ---- minds ---- */
function wander(m, dt, sp) { m.wt = (m.wt || 0) - dt; if (m.wt <= 0) { m.wt = 2 + G.rnd() * 5; const a = G.rnd() * TAU; m.wd = G.rnd() < .55 ? null : [Math.sin(a), Math.cos(a)]; if (m.home && hyp2(m.home[0] - m.x, m.home[1] - m.z) > 22) m.wd = [m.home[0] - m.x, m.home[1] - m.z]; } if (m.wd) { if (!walkMob(m, m.wd[0], m.wd[1], sp || m.T.walk, dt)) m.wt = Math.min(m.wt, .4); } else m.spd = damp(m.spd, 0, 6, dt); }
const AI = {
  shy(m, dt) {                                           // deer, rabbits, sheep
    const P = G.P, d = distP(m), scare = m.anger > 0 || (m.T.shy && d < m.T.shy * (IN.sprint ? 1.25 : .8) && sees(m, m.T.shy * 1.4)); let foe = null; for (const o of G.mobs) if (o.type === 'wolf' && !o.tame && !o.dead && hyp2(o.x - m.x, o.z - m.z) < 11) foe = o; if (scare || foe) m.flee = Math.max(m.flee || 0, 2.6);
    if (m.flee > 0) { m.flee -= dt; const f = foe || P; let dx = m.x - f.x, dz = m.z - f.z; const l = hyp2(dx, dz) || 1, w = Math.sin(m.age * 1.7 + m.seed * 9) * .5; dx /= l; dz /= l; walkMob(m, dx + dz * w, dz - dx * w, m.T.run, dt); m.st = 'flee'; } else { m.st = 'graze'; wander(m, dt); }
  },
  boar(m, dt) {
    const d = distP(m); switch (m.st) {
      case 'paw': faceP(m, dt, 5); m.spd = 0; if (m.t > .75) { const [x, z] = toP(m), l = hyp2(x, z) || 1; m.cx = x / l; m.cz = z / l; setSt(m, 'charge'); HOOK.snd('boar', m.x, m.y, m.z, .9); } break;
      case 'charge': { const f = tryStep(m, m.cx, m.cz, 9 * dt, true); if (f === null) { setSt(m, 'dazed'); HOOK.snd('thud', m.x, m.y, m.z, .8); HOOK.shake(.12, m.x, m.y, m.z); break; } m.x += m.cx * 9 * dt; m.z += m.cz * 9 * dt; m.yaw = Math.atan2(m.cx, m.cz); m.spd = 9; m.gait += 9 * dt; if (!m.did && d < 1.5) { m.did = true; if (hurtPlayer(m.T.dmg, m) > 0) { G.P.vx += m.cx * 9; G.P.vz += m.cz * 9; G.P.vy = 3; } } if (m.t > 1.35) { setSt(m, 'recover'); } break; }
      case 'dazed': m.spd = 0; if (m.t > 1.9) setSt(m, 'idle'); break; case 'recover': m.spd = damp(m.spd, 0, 4, dt); if (m.t > .8) { setSt(m, 'idle'); m.cd = 1 + G.rnd(); } break;
      default: if ((m.anger > 0 || (d < 4.6 && G.diff > 0)) && d < 22 && m.cd <= 0) { m.anger = Math.max(m.anger, 6); if (d < 10 && sees(m, 12)) { setSt(m, 'paw'); HOOK.snd('snort', m.x, m.y, m.z, .8); } else { const [x, z] = toP(m); walkMob(m, x, z, m.T.run, dt); } } else wander(m, dt);
    }
  },
  wolf(m, dt) {
    if (m.tame) { AI.pet(m, dt); return; } const P = G.P, d = distP(m), night = SKYN() > .5, bold = m.anger > 0 || (G.diff > 0 && (night || P.hp < P.max * .35)) || (G.diff > 0 && d < 5.5), torch = heldItem().fire ? 1 : 0, safe = G.fireP && m.anger <= 0; switch (m.st) {   // safe: you stand in firelight and have not hurt them
      case 'circle': { if (!bold || d > 34 || P.dead) { setSt(m, 'idle'); break; } const [x, z] = toP(m), l = hyp2(x, z) || 1, want = safe ? 14 : torch ? 9.5 : 7, k = clamp((l - want) / 3, -1, 1), sx = -z / l * m.side, sz = x / l * m.side; walkMob(m, x / l * k + sx * .9, z / l * k + sz * .9, l > 15 ? m.T.run : 3.8, dt, true); let busy = 0; for (const o of G.mobs) if (o !== m && o.type === 'wolf' && (o.st === 'rush' || o.st === 'bite')) busy++; if (safe) { if (m.t > 8 + m.seed * 6) { setSt(m, 'idle'); m.cd = 16; } } else if (m.t > (torch ? 4 : 1.6) + m.seed * 2.2 && busy < (G.diff === 2 ? 2 : 1) && l < 14) { setSt(m, 'rush'); HOOK.snd('growl', m.x, m.y, m.z, .8); } break; }
      case 'rush': { const [x, z] = toP(m); walkMob(m, x, z, m.T.run, dt, true); if (safe) setSt(m, 'circle'); else if (d < 2.3) setSt(m, 'bite'); else if (m.t > 3) setSt(m, 'circle'); break; }
      case 'bite': faceP(m, dt, 9); m.spd = damp(m.spd, 2, 6, dt); if (!m.did && m.t > .36) { m.did = true; const [x, z] = toP(m), l = hyp2(x, z) || 1; m.vx += x / l * 5; m.vz += z / l * 5; HOOK.snd('bite', m.x, m.y + .6, m.z, .8); biteP(m, 2.35, m.T.dmg, .9); } if (m.t > .75) { setSt(m, 'back'); m.side = -m.side; } break;
      case 'back': { const [x, z] = toP(m); walkMob(m, -x + z * m.side * .6, -z - x * m.side * .6, 5, dt, true); if (m.t > 1.1) setSt(m, 'circle'); break; }
      default: if (bold && !(safe && (m.cd > 0 || d > 16)) && d < 26 && sees(m, 28)) { if (!m.howled) { m.howled = 1; HOOK.snd('howl', m.x, m.y, m.z, 1); } setSt(m, 'circle'); } else if (d < 10 && !bold) { const [x, z] = toP(m); walkMob(m, -x, -z, 2.6, dt); } else wander(m, dt);
    }
  },
  pet(m, dt) {                                           // a wolf that trusts you
    const P = G.P, d = distP(m); m.hp = Math.min(m.max, m.hp + dt * .8); if (m.sit) { m.st = 'sit'; m.spd = damp(m.spd, 0, 8, dt); if (d < 8) faceP(m, dt, 2); return; } let foe = null, fd = 13; for (const o of G.mobs) if (!o.dead && !o.tame && (o.T.land || (o.T.wild && o.anger > 0)) && o.st !== 'rise' && o.st !== 'sleep') { const q = hyp3(o.x - m.x, o.y - m.y, o.z - m.z); if (q < fd && hyp2(o.x - P.x, o.z - P.z) < 16) { fd = q; foe = o; } }
    if (foe) { if (fd < 1.6 + foe.T.r * foe.s) { m.yaw += angDiff(m.yaw, Math.atan2(foe.x - m.x, foe.z - m.z)) * Math.min(1, dt * 10); m.spd = 0; if (m.cd <= 0) { m.cd = 1.05; setSt(m, 'bite'); harmMob(foe, 9, 'pet', vnorm([foe.x - m.x, 0, foe.z - m.z])); HOOK.snd('bite', m.x, m.y, m.z, .6); } } else walkMob(m, foe.x - m.x, foe.z - m.z, m.T.run, dt, true); if (m.st !== 'bite' || m.t > .5) m.st = 'rush'; return; }
    m.st = 'follow'; if (d > 34) { const a = P.yaw + PI + (m.seed - .5), x = P.x + Math.sin(a) * 3, z = P.z + Math.cos(a) * 3, f = floorAt(x, P.y, z, 2, 4); if (f !== null) { m.x = x; m.y = f; m.z = z; } return; } if (d > 4.5 + m.seed * 2) { const [x, z] = toP(m); walkMob(m, x, z, d > 9 ? m.T.run : 3.4, dt, true); } else { m.spd = damp(m.spd, 0, 6, dt); if (m.t > 4 && G.rnd() < dt * .15) m.t = 0; }
  },
  bear(m, dt) {
    const d = distP(m); switch (m.st) {
      case 'warn': faceP(m, dt, 4); m.spd = 0; if (m.anger > 0 || d < 7.5) setSt(m, 'chase'); else if (m.t > 2.4) { if (d < 10) setSt(m, 'chase'); else { setSt(m, 'idle'); m.cd = 6; } } break;
      case 'chase': { const [x, z] = toP(m); m.anger = Math.max(m.anger, .5); walkMob(m, x, z, m.T.run, dt, true); if (d < 2.7) setSt(m, 'swipe'); else if (d > 30 || m.t > 14) { setSt(m, 'idle'); m.anger = 0; m.cd = 5; } break; }
      case 'swipe': faceP(m, dt, 4); m.spd = damp(m.spd, 0, 6, dt); if (!m.did && m.t > .52) { m.did = true; HOOK.snd('swipe', m.x, m.y + 1, m.z, 1); biteP(m, 3.0, m.T.dmg, 1.0); } if (m.t > 1.15) { if (d < 3 && G.rnd() < .6) setSt(m, 'swipe'); else setSt(m, 'chase'); } break;
      default: if (G.diff > 0 && m.cd <= 0 && (m.anger > 0 || (d < 12 && sees(m, 13)))) { setSt(m, m.anger > 0 ? 'chase' : 'warn'); HOOK.snd('roar', m.x, m.y + 1, m.z, 1); } else wander(m, dt);
    }
  },
  spider(m, dt) {                                        // walks on any surface: floor, wall or roof
    const P = G.P, d = distP(m), u = m.up || (m.up = [0, 1, 0]); let dir = null, sp = 0; if (m.st === 'leap') { m.x += m.vx * dt; m.y += m.vy * dt; m.z += m.vz * dt; m.vy -= 16 * dt; if (!m.did && d < 1.35) { m.did = true; hurtPlayer(m.T.dmg, m); P.slow = Math.max(P.slow, .8); } if (m.t > .12 && sampleS(m.x, m.y, m.z) > 96) { setSt(m, 'idle'); m.cd = .8 + G.rnd(); m.vx = m.vy = m.vz = 0; } if (m.t > 2.5) setSt(m, 'idle'); return; }
    const hunt = G.diff > 0 && (m.anger > 0 || d < 13) && !P.dead && (m.anger > 0 || sees(m, 14)); if (m.st === 'crouch') { sp = 0; if (m.t > .38) { const v = lob([m.x, m.y, m.z], P.x, P.y + .8, P.z, 9, 16); m.vx = v[0]; m.vy = v[1]; m.vz = v[2]; setSt(m, 'leap'); HOOK.snd('hiss', m.x, m.y, m.z, .7); } }
    else if (hunt) { m.anger = Math.max(m.anger, 1.5); dir = [P.x - m.x, P.y + .5 - m.y, P.z - m.z]; sp = m.T.run; m.st = 'chase'; if (d < 4.6 && m.cd <= 0 && sees(m, 6)) setSt(m, 'crouch'); else if (d < 1.4) sp = 0; } else { m.wt = (m.wt || 0) - dt; if (m.wt <= 0) { m.wt = 1.5 + G.rnd() * 4; m.wd = G.rnd() < .5 ? null : [G.rnd() - .5, G.rnd() - .5, G.rnd() - .5]; } dir = m.wd; sp = m.T.walk; m.st = 'idle'; }
    if (dir && sp) { const k = vdot(dir, u); let t = vsub(dir, vmul(u, k)); if (vlen(t) < .15) t = frameOf(u)[0]; t = vnorm(t); for (const o of G.mobs) if (o !== m && o.T.crawl && !o.dead) { const q = [m.x - o.x, m.y - o.y, m.z - o.z], l = vlen(q); if (l < .9 && l > .01) t = vadd(t, vmul(q, .8 / l)); } m.x += t[0] * sp * dt; m.y += t[1] * sp * dt; m.z += t[2] * sp * dt; m.fw = m.fw ? vnorm(vlerp(m.fw, t, Math.min(1, dt * 8))) : t; m.spd = sp; m.gait += sp * dt; } else m.spd = damp(m.spd, 0, 8, dt);
    const s = sampleS(m.x, m.y, m.z), g = gradS(m.x, m.y, m.z, .35); if (s < 8) { m.vy = (m.vy || 0) - 18 * dt; m.y += m.vy * dt; if (m.y < YMIN) m.gone = true; } else { m.vy = 0; const e = (128 - s) / 128 / clamp(g, .5, 1.5) - .10; if (Math.abs(e) < 1) { m.x -= GR[0] * e; m.y -= GR[1] * e; m.z -= GR[2] * e; } const k = Math.min(1, dt * 9); m.up = vnorm([u[0] + (GR[0] - u[0]) * k, u[1] + (GR[1] - u[1]) * k, u[2] + (GR[2] - u[2]) * k]); } if (m.fw) m.yaw = Math.atan2(m.fw[0], m.fw[2]);
  },
  mudkin(m, dt) {
    const P = G.P, d = distP(m); switch (m.st) {
      case 'aim': faceP(m, dt, 7); if (!m.did && m.t > .55) { m.did = true; const o = [m.x, m.y + .95 * m.s, m.z], t = hyp3(P.x - m.x, P.y - m.y, P.z - m.z) / 13, v = lob(o, P.x + P.vx * t * .5, P.y + 1, P.z + P.vz * t * .5, 13, 14); throwAt('mud', o, v, 6 * m.s, m, { r: .22 }); HOOK.snd('spit', o[0], o[1], o[2], .8); } if (m.t > .95) { setSt(m, 'chase'); m.cd2 = 3.2 + G.rnd() * 2.5; } break;
      case 'slap': if (m.t < .42) faceP(m, dt, 7); else if (!m.did) { m.did = true; const [x, z] = toP(m), l = hyp2(x, z) || 1; m.vy = 4.2; m.vx = x / l * 5; m.vz = z / l * 5; m.air = true; HOOK.snd('slap', m.x, m.y, m.z, .7); m.bit = false; } if (m.t > .5 && !m.bit && d < 1.45 + .3 * m.s) { m.bit = true; biteP(m, 2, m.T.dmg * (m.s < 1 ? .6 : 1), 1.6); } if (m.t > 1.35) { setSt(m, 'chase'); m.cd = .7 + G.rnd() * .6; } break;
      default: { const [x, z] = toP(m), l = hyp2(x, z); m.hop = (m.hop || 0) + dt; const on = !m.air && m.hop > .62; if (on && (l > 1.3 || d > 2)) { m.hop = 0; m.vy = 3.4; m.air = true; m.y += .06; HOOK.snd('hop', m.x, m.y, m.z, .35 * m.s); } if (m.air) walkMob(m, x, z, m.T.run * 1.35, dt, true); else { m.spd = 0; faceP(m, dt, 5); } if (d < 2.6 && m.cd <= 0 && !m.air) setSt(m, 'slap'); else if (m.s >= 1 && d > 5 && d < 15 && m.cd2 <= 0 && !m.air && sees(m, 16)) setSt(m, 'aim'); }
    } m.sq = damp(m.sq, m.air ? 1.16 : m.st === 'slap' && m.t < .42 ? .7 : m.st === 'aim' ? 1.12 : 1, 14, dt);
  },
  rootling(m, dt) {
    const P = G.P, d = distP(m); switch (m.st) {
      case 'coil': faceP(m, dt, 8); m.spd = 0; if (m.t > .5) { const [x, z] = toP(m), l = hyp2(x, z) || 1; m.vx = x / l * 8.5; m.vz = z / l * 8.5; m.vy = 4.6; m.y += .06; m.air = true; setSt(m, 'spring'); HOOK.snd('lash', m.x, m.y, m.z, .8); } break;
      case 'spring': if (!m.did && d < 1.6) { m.did = true; biteP(m, 2.1, m.T.dmg, 2); } if (m.t > .25 && !m.air) { setSt(m, 'recover'); } if (m.t > 2) setSt(m, 'recover'); break; case 'recover': m.spd = 0; if (m.t > .95) { setSt(m, 'chase'); m.cd = .5 + G.rnd() * .8; } break;
      case 'snare': faceP(m, dt, 3); m.spd = 0; if (!m.did && m.t > .25) { m.did = true; const f = floorAt(P.x, P.y, P.z, .8, 3); if (f !== null) G.haz.push({ kind: 'snare', x: P.x, y: f, z: P.z, r: 1.15, t: 0, warn: .95, dmg: 7, src: m }); HOOK.snd('roots', m.x, m.y, m.z, .7); } if (m.t > 1.1) { setSt(m, 'chase'); m.cd2 = 5 + G.rnd() * 4; } break;
      default: { const [x, z] = toP(m); walkMob(m, x, z, d > 4 ? m.T.run : 3.2, dt, true); if (d < 4.4 && m.cd <= 0 && sees(m, 7)) setSt(m, 'coil'); else if (d > 5 && d < 11 && m.cd2 <= 0 && sees(m, 12)) setSt(m, 'snare'); }
    }
  },
  cragback(m, dt) {
    const P = G.P, d = distP(m); switch (m.st) {
      case 'slam': if (m.t < .7) faceP(m, dt, 2.2); m.spd = 0; if (!m.did && m.t > .98) { m.did = true; const x = m.x + Math.sin(m.yaw) * 1.5 * m.s, z = m.z + Math.cos(m.yaw) * 1.5 * m.s; quake(x, m.y, z, 3.4 * m.s, m.T.dmg * (m.dmgK || 1), m, .55 * m.s); } if (m.t > 2.3) { setSt(m, 'chase'); m.cd = .8 + G.rnd(); } break;
      case 'throw': faceP(m, dt, 4); m.spd = 0; if (!m.did && m.t > 1.05) { m.did = true; const o = [m.x + Math.sin(m.yaw) * .7, m.y + 2.7 * m.s, m.z + Math.cos(m.yaw) * .7], v = lob(o, P.x + P.vx * .5, P.y + .6, P.z + P.vz * .5, 15, 14); throwAt('rock', o, v, 17 * (m.dmgK || 1), m, { r: .38 * m.s, lump: .55 * m.s }); HOOK.snd('heave', m.x, m.y + 2, m.z, .9); } if (m.t > 1.7) { setSt(m, 'chase'); m.cd2 = 5 + G.rnd() * 4; } break;
      default: { const [x, z] = toP(m); if (d > 2.4) walkMob(m, x, z, m.T.run, dt, true); else { m.spd = 0; faceP(m, dt, 2.5); } const s = Math.floor(m.gait / 1.5); if (s !== m.stp) { m.stp = s; HOOK.snd('stomp', m.x, m.y, m.z, .6); HOOK.shake(.06, m.x, m.y, m.z); } if (d < 3.6 && m.cd <= 0) setSt(m, 'slam'); else if (d > 7 && d < 20 && m.cd2 <= 0 && sees(m, 21)) setSt(m, 'throw'); }
    }
  },
  shardling(m, dt) {
    const P = G.P, d = distP(m), [x, z] = toP(m), l = hyp2(x, z) || 1; const f = floorAt(m.x, m.y, m.z, .5, 5), want = (f === null ? m.y - .3 : f + .9 + .25 * Math.sin(m.age * 2 + m.seed * 9)); m.y = damp(m.y, want, 2.5, dt); faceP(m, dt, 5); const go = (dx, dz, s) => { const ax = m.x + dx * s * dt, az = m.z + dz * s * dt; if (!bodyBlocked(ax + dx * .5, m.y, az + dz * .5, 1.1)) { m.x = ax; m.z = az; m.spd = s; return true; } m.side = -m.side; return false; };
    if (m.st === 'charge') { m.spd = 0; if (!m.did && m.t > .7) { m.did = true; const n = G.diff === 2 ? 5 : 3, o = [m.x, m.y + .75, m.z], a0 = Math.atan2(P.x - m.x, P.z - m.z), e = Math.atan2(P.y + 1 - o[1], l); for (let k = 0; k < n; k++) { const a = a0 + (k - (n - 1) / 2) * .16; throwAt('shard', o, [Math.sin(a) * Math.cos(e) * 15, Math.sin(e) * 15, Math.cos(a) * Math.cos(e) * 15], m.T.dmg, m, { g: 0, r: .12 }); } HOOK.snd('chime', m.x, m.y, m.z, .9); } if (m.t > 1.1) { setSt(m, 'chase'); m.cd = 1.8 + G.rnd() * 1.4; } return; }
    const k = d > 8.5 ? 1 : d < 4.8 ? -1 : 0; if (k) go(x / l * k, z / l * k, k > 0 ? m.T.run : 2.6); else go(-z / l * m.side, x / l * m.side, 2.4); if (m.cd <= 0 && d < 16 && sees(m, 17)) { setSt(m, 'charge'); HOOK.snd('hum', m.x, m.y, m.z, .6); }
  },
};
AI.deer = AI.rabbit = AI.sheep = AI.shy; for (const k in MOBS) MOBS[k].key = k;
/* a blow to the ground: whoever stands on it is hurt, a jump clears it, and it leaves a dent */
function quake(x, y, z, r, dmg, src, dent) { const P = G.P, d = hyp2(P.x - x, P.z - z); HOOK.snd('slam', x, y, z, 1); HOOK.shake(.35, x, y, z); HOOK.fx('ring', x, y + .1, z, r); if (d < r && Math.abs(P.y - y) < 1.6 && P.air < .12) { if (hurtPlayer(dmg * (d < r * .55 ? 1 : .7), src) > 0) { P.vy = 5; const l = d || 1; P.vx += (P.x - x) / l * 6; P.vz += (P.z - z) / l * 6; } } if (dent && !piecesNear(x, z).some(p => hyp3(p.x - x, p.y - y, p.z - z) < r + 1)) editLand(egg([x, y + dent * .15, z], frameOf([0, 1, 0]), [r * .42, r * .42, dent]), 'dig', 0, 3, { only: q => q !== MT.SEALROCK && q !== MT.HEARTROCK }); }
function stepHaz(dt) { const P = G.P; for (let i = G.haz.length - 1; i >= 0; i--) { const h = G.haz[i]; h.t += dt; if (h.step) { if (h.step(h, dt)) G.haz.splice(i, 1); continue; } if (h.t > h.warn && !h.did) { h.did = true; HOOK.snd('snare', h.x, h.y, h.z, .9); HOOK.fx('spikes', h.x, h.y, h.z, h.r); if (hyp2(P.x - h.x, P.z - h.z) < h.r && Math.abs(P.y - h.y) < 1.3) { if (hurtPlayer(h.dmg, h.src) > 0) P.stuck = .9; } } if (h.t > h.warn + 1.1) G.haz.splice(i, 1); } }

const FIRELIT = 150;                                     // about six metres from a torch
let SKYN = () => 0;                                      // how dark the night is; the clock sets it
function stepMobs(dt) {
  const P = G.P; G.fireP = lightAt(P.x, P.y + 1, P.z)[0] > FIRELIT; for (let i = G.mobs.length - 1; i >= 0; i--) {
    const m = G.mobs[i], T = m.T, sl = m.hot ? .62 : 1; m.age += dt; m.t += dt * sl; m.cd -= dt * sl; m.cd2 -= dt * sl;   // sl: dried out by firelight, everything it does takes longer
    m.flash = Math.max(0, m.flash - dt * 5); if (m.poise > 0) m.poise -= dt; m.anger = Math.max(0, m.anger - dt); if (m.gone) { G.mobs.splice(i, 1); continue; } const far = hyp2(m.x - P.x, m.z - P.z);
    if (m.dead) { m.dead += dt; if (T.boss) { if (T.dying) T.dying(m, dt); if (m.dead > (T.deadFor || 5)) G.mobs.splice(i, 1); continue; } if (T.land) { if (m.heapT > 0 && (m.heapT -= dt) <= 0) heap(m); if (m.dead > 3) G.mobs.splice(i, 1); } else { settle(m, dt); shoveMob(m, dt); if (m.dead > 2.6) G.mobs.splice(i, 1); } continue; }
    if (!colOf(m.x, m.z)) { if (!m.tame && !T.boss) G.mobs.splice(i, 1); continue; } if (!m.tame && !T.boss && far > (T.dark ? 60 : 105)) { if (m.region) m.region.live--; G.mobs.splice(i, 1); continue; } if (far > 78 && !T.boss) continue;
    if (m.burn > 0) { m.burn -= dt; m.bt = (m.bt || 0) + dt; if (m.bt > .5) { m.bt = 0; harmMob(m, 3 * (T.key === 'rootling' ? 2 : 1), 'fire'); if (m.dead) continue; } }
    if (m.st === 'rise') { if (!m.did && m.t > .5) { m.did = true; pit(m); } if (m.t > 1.9) { setSt(m, 'chase'); if (T.heavy) { HOOK.snd('stoneroar', m.x, m.y, m.z, 1); } } continue; }
    if (m.st === 'sink') { if (!m.did && m.t > 1.0) { m.did = true; heap(m); } if (m.t > 1.7) G.mobs.splice(i, 1); continue; }
    if (T.boss) { T.think(m, dt); shoveMob(m, dt); continue; }
    if (T.land && m.night && (G.calm || (G.dayPart < DAY_PART - .02 && G.dayPart > .02 && lightAt(m.x, m.y + 1, m.z)[3] > 120))) { setSt(m, 'sink'); HOOK.snd('rumble', m.x, m.y, m.z, .4); continue; }
    if (T.land && (m.ht = (m.ht || 0) - dt) <= 0) { m.ht = .3; const was = m.hot; m.hot = lightAt(m.x, m.y + 1, m.z)[0] > FIRELIT || (heldItem().fire && heldItem().type === 'lamp' && far < 4.5); if (m.hot && far < 24) { HOOK.fx('dry', m.x, m.y, m.z, m.s, null, null, m); if (!was && !G.flags.dry) { G.flags.dry = 1; HOOK.toast('Firelight dries it out: it is slow in here, and brittle'); } } }
    if (m.stagger > 0) { m.stagger -= dt * sl; m.spd = 0; if (m.stagger <= 0 && T.land) setSt(m, 'chase'); } else if (T.land && (P.dead || G.calm || (G.diff === 0 && m.anger <= 0))) wander(m, dt); else if (T.land && !m.awake && !m.night) { if (distP(m) < 15 && sees(m, 16) || m.anger > 0) { m.awake = true; HOOK.snd('wake', m.x, m.y, m.z, .7, m.type); } else wander(m, dt, T.walk * .5); } else AI[m.type](m, dt * sl);
    if (!T.crawl) { shoveMob(m, dt); settle(m, dt); } for (let j = i - 1; j >= 0; j--) { const o = G.mobs[j]; if (o.dead) continue; const dx = m.x - o.x, dz = m.z - o.z, R = (T.r * m.s + o.T.r * o.s) * .95, d2 = dx * dx + dz * dz; if (d2 < R * R && Math.abs(m.y - o.y) < 1.4) { const d = Math.sqrt(d2) || .01, q = (R - d) * .5; if (!T.boss) { m.x += dx / d * q; m.z += dz / d * q; } if (!o.T.boss) { o.x -= dx / d * q; o.z -= dz / d * q; } } }
    const R = T.r * m.s + .34, dx = P.x - m.x, dz = P.z - m.z, d2 = dx * dx + dz * dz; if (d2 < R * R && Math.abs(P.y - m.y) < T.h * m.s && !P.dead && m.type !== 'rabbit') { const d = Math.sqrt(d2) || .01, q = (R - d) * .6; const o = [P.x + dx / d * q, P.y + .9, P.z + dz / d * q]; if (!solid(...o)) { P.x = o[0]; P.z = o[2]; } }
  }
}
/* offering meat to a wolf */
function feedAnimal() {
  const P = G.P, o = eyeOf(P), d = lookOf(P); let best = null, bs = .8; for (const m of G.mobs) { if (m.type !== 'wolf' || m.dead) continue; const v = [m.x - o[0], m.y + .6 - o[1], m.z - o[2]], l = vlen(v); if (l > 13) continue; const k = vdot(v, d) / l; if (k > bs) { bs = k; best = m; } } if (!best) { HOOK.toast('Nobody here to feed. Cook it at a campfire'); return; }
  if (best.anger > 4 && !best.tame) { HOOK.toast('It is too angry to eat'); return; } if (!takeItem('meat', 1)) return; HOOK.snd('munch', best.x, best.y, best.z, .8); if (best.tame) { best.hp = best.max; HOOK.fx('hearts', best.x, best.y + 1.2, best.z, 1); return; } best.fed = (best.fed || 0) + 1; best.anger = 0; best.st = 'idle'; best.cd = 3; HOOK.fx('hearts', best.x, best.y + 1.2, best.z, best.fed / 3); if (best.fed >= 3) { best.tame = true; best.hp = best.max = 60; G.made.wolf = (G.made.wolf || 0) + 1; HOOK.toast('The wolf is yours. Press F to tell it to stay or follow'); HOOK.snd('howl', best.x, best.y, best.z, .7); questTick(); } else HOOK.toast(best.fed === 1 ? 'It eats, and keeps an eye on you' : 'It is starting to trust you');
}

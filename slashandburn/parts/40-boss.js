// The Hedge: a maze that is one living thing, and the topiary bull that lives in it. Burn the walls until it has nowhere to hide, then fight it in the open.
const BB = 2.2, BR = 13.1, HEDGE_HP = 1080;
const MAZES = [
  (i, j) => { const c = Math.max(Math.abs(i), Math.abs(j)); if (c === 2) return !(i === 0 && j === 2) && !(i === 0 && j === -2); if (c === 4) return !(j === 0) && !(Math.abs(i) === 4 && Math.abs(j) === 4); return (i === 3 && j === -2) || (i === -3 && j === 2) || (i === 3 && Math.abs(j) === 3) || (i === -3 && Math.abs(j) === 3); },
  (i, j) => { if (j % 2 === 0) { const s = (j / 2 & 1) ? 1 : -1; return i * s < 3 && !(j === 0 && i === 0); } const up = (((j - 1) / 2) & 1) ? 1 : -1; return i === up * -4 && Math.abs(j) < 4; },
  (i, j) => (Math.abs(i) === 3 && Math.abs(j) === 1) || (Math.abs(i) === 1 && Math.abs(j) === 3) || (Math.abs(i) === 4 && Math.abs(j) === 3) || (i === 0 && Math.abs(j) === 5),
];
const BOSS = {
  blocks: null, hint: '', near: 0,
  clear() { this.blocks = null; this.hint = ''; this.near = 0; this.armed = 0; },
  wait(dt) { // every root is dead: the statue on the island is waiting for company
    const p = G.pl, d = hyp(p.x - BULB.x, p.z - BULB.z); this.near = damp(this.near, d < 16 ? 1 : 0, 2, dt); if (d < 9.5 && !p.dead && G.quiet <= 0) this.start();
  },
  start() {
    const b = G.boss = { hp: HEDGE_HP * G.diff.boss * (1 + G.loop * .35), phase: 0, st: 'intro', t: 0, ring: 0, x: BULB.x, z: BULB.z, a: 0, y: 1.2, vx: 0, vz: 0, face: -1, fx: 0, fz: 0, look: 0, atk: 2.5, burn: 0, flash: 0, step: 0, mt: 0, bt: 0, sup: 7, hurtN: 0, up: 1, lean: 0 }; b.max = b.hp;
    LEVEL.isle.off = true; this.blocks = []; for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) { const x = BULB.x + i * BB, z = BULB.z + j * BB; if (hyp(i, j) * BB > 11.4) continue; const k = { i, j, x, z, up: 0, want: 0, hp: 0, heat: 0, fire: 0, ash: 0, s: hash2(i + 9, j + 20), hit: 0, wake: 0 }; k.o = boxO(x, z, BB / 2 - .06, BB / 2 - .06, 0, 2.1, { blk: k, soft: 1 }); k.o.off = true; this.blocks.push(k); }
    this.at = new Map(this.blocks.map(k => [k.i * 32 + k.j, k])); navBuild(); this.base = NAV.block.slice(); this.nav();
    for (const m of G.mobs) if (!m.dead) { if (m.type !== 'wrap') killMob(m, 'root'); else { m.out = 1; const dx = m.x - b.x, dz = m.z - b.z, q = hyp(dx, dz) || 1; if (q < 17.5) { m.x = b.x + dx / q * 17.5; m.z = b.z + dz / q * 17.5; pushOut2(m, m.r); } if (G.pl.grab === m) G.pl.grab = null; } } G.items = G.items.filter(i => !i.arena); this.hint = 'KILL THE HEDGE'; objective(); HUD.boss(true); SND.play('bossrise', b.x, b.z); FX.shake(1); HUD.toast('THE HEDGE', 'Best Kept Lawn, eleven years running');
  },
  nav() { const N = NAV.block; if (!this.base) return; N.set(this.base); for (const k of this.blocks) if (!k.o.off) for (let z = k.z - .7; z <= k.z + .8; z += .7) for (let x = k.x - .7; x <= k.x + .8; x += .7) { const c = ni(x, z); if (c >= 0) N[c] = 1; } },
  keepIn(p, r) { const dx = p.x - BULB.x, dz = p.z - BULB.z, d = hyp(dx, dz), m = BR - r; if (d > m) { p.x = BULB.x + dx / d * m; p.z = BULB.z + dz / d * m; return true; } return false; },
  maze(n) {
    const f = MAZES[n], p = G.pl; for (const k of this.blocks) { k.want = f(k.i, k.j) ? 1 : 0; k.heat = 0; k.fire = 0; k.hp = 40; k.ash = 0; k.wake = hyp(k.i, k.j) * .13 + .1; if (k.want) seedAt(k.x, k.z, 1.7, .85); } seedAt(BULB.x, BULB.z, 5, .5);
  },
  comp(k0) { const seen = new Set([k0]), q = [k0]; while (q.length) { const k = q.pop(); for (const o of this.nb(k)) if (!seen.has(o) && o.up > .6 && !o.fire) { seen.add(o); q.push(o); } } return seen; },
  nb(k) { const r = []; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const o = this.at.get((k.i + a) * 32 + k.j + b); if (o) r.push(o); } return r; },
  heat(k, h) { if (k.up > .5 && !k.fire) k.heat += h; },
  flame(f, r, dt) { const b = G.boss; if (this.bullOut() && hyp(b.x - f.x, b.z - f.z) < r + 1.2) this.hurt(15 * dt * G.mod.flame, 'fire'); for (const k of this.blocks) if (k.up > .5 && !k.fire && Math.abs(k.x - f.x) < r + 1.1 && Math.abs(k.z - f.z) < r + 1.1) k.heat += dt * .75; },
  cut(p, s, D, a0, a1, lit) {
    const b = G.boss; if (this.bullOut() && !s.hit.has(b) && hyp(b.x - p.x, b.z - p.z) < s.r + 1.25 && inArc(p, b.x, b.z, p.a, a0, a1, .5)) { s.hit.add(b); this.hurt(D * (b.st === 'stun' ? 1.5 : 1), 'cut'); if (lit) b.burn = Math.max(b.burn, 3); }
    for (const k of this.blocks) if (k.up > .5 && !s.hit.has(k)) { const qx = clamp(p.x, k.x - 1, k.x + 1), qz = clamp(p.z, k.z - 1, k.z + 1); if (hyp(qx - p.x, qz - p.z) < s.r - .5 && inArc(p, k.x, k.z, p.a, a0, a1, .25)) { s.hit.add(k); k.hp -= D; k.hit = 1; if (lit) k.heat += .8; SND.play('cut', k.x, k.z, .8); for (let i = 0; i < 6; i++) FX.leaf(qx + vr(-.4, .4), qz + vr(-.4, .4), 1, p.a, 0, vr(.5, 1.9)); if (b.face >= 0 && this.blocks[b.face] === k) this.hurt(D * .4, 'cut'); if (k.hp <= 0) this.drop(k, 0); } }
  },
  blast(x, z, r, d) { const b = G.boss; if (this.bullOut() && hyp(b.x - x, b.z - z) < r + 1) this.hurt(d * .6, 'blast'); for (const k of this.blocks) if (k.up > .5 && hyp(k.x - x, k.z - z) < r + .6) k.heat += 1.2; },
  drop(k, ash) { k.want = 0; k.wake = 0; k.fire = 0; k.o.off = true; k.ash = ash; if (!ash) cellsIn(k.x, k.z, 1.3, (c) => { GR.clip[c] = Math.min(1.4, GR.clip[c] + .7); }); else igniteArea(k.x, k.z, 1.7); FX.blockGone(k, ash); SND.play('crumble', k.x, k.z); this.nav(); },
  bullOut() { return G.boss.up && (G.boss.st === 'bull' || G.boss.st === 'stun' || G.boss.st === 'tear'); },
  hurt(d, kind) { const b = G.boss; if (b.st === 'dead' || b.st === 'intro') return; b.hp -= d; if (kind !== 'fire') { b.flash = 1; SND.play('hit', b.x, b.z); FX.sap(b.x, 1.5, b.z, 10, 0); }
    const floor = b.phase < 2 ? b.max * (1 - (b.phase + 1) / 3) : 0; if (b.hp <= floor) { if (b.phase === 2) { b.hp = 0; this.die(); return; } b.hp = floor; if (b.st === 'maze') this.tear(); if (b.st !== 'dive') { b.st = 'dive'; b.t = 0; b.phase++; SND.play('roar', b.x, b.z); FX.shake(.8); FX.burstLeaves(b.x, b.z, 60); this.drops(1); } } },
  drops(big) { const spots = this.blocks.filter(k => k.up < .1 && hyp(k.x - G.pl.x, k.z - G.pl.z) > 4); if (!spots.length) return; const k = pick(spots); G.items.push({ k: 'fuel', x: k.x, z: k.z, on: 1, t: 0, arena: 1, life: 40 }); if (big) { const q = pick(spots); G.items.push({ k: 'coffee', x: q.x + .6, z: q.z + .4, on: 1, t: 0, arena: 1, life: 60 }); } },
  tear() { const b = G.boss, k = this.blocks[b.face] || this.blocks[0]; b.st = 'tear'; b.t = 0; b.up = 1; b.x = k.x; b.z = k.z; b.face = -1; b.y = 0; b.a = Math.atan2(G.pl.x - b.x, G.pl.z - b.z); if (!k.o.off) this.drop(k, 0); SND.play('roar', b.x, b.z); FX.shake(1); FX.burstLeaves(b.x, b.z, 70); HUD.toast('NOWHERE LEFT TO HIDE', 'It is out in the open'); },
  die() { const b = G.boss; b.st = 'dead'; b.t = 0; G.slowmo = 2.2; SND.play('bossdie', b.x, b.z); FX.bossDie(b); FX.shake(1.6); HUD.boss(false); HUD.objective('IT IS OVER. FOR THIS STREET', ''); for (const k of this.blocks) { k.want = 0; k.wake = rnd(.2, 1.4); k.o.off = true; } this.nav(); for (const m of G.mobs) if (!m.dead && m.type !== 'wrap') killMob(m, 'root'); G.thorns.length = G.spikes.length = 0; for (let k = 0; k < GCELLS; k++) GR.wilt[k] = Math.max(GR.wilt[k], .8); later(4.6, () => { G.mode = 'won'; HUD.won(); }); },
  step(dt) {
    const b = G.boss, p = G.pl, B = this.blocks; b.t += dt; b.flash = Math.max(0, b.flash - dt * 6); this.near = 1; b.ring = damp(b.ring, b.st === 'dead' ? 0 : 1, 2.4, dt); let moved = false, burning = 0;
    for (const k of B) {
      k.hit = Math.max(0, k.hit - dt * 5); if (k.wake > 0) { k.wake -= dt; if (k.wake <= 0 && k.want) { if (Math.abs(p.x - k.x) < 1.4 && Math.abs(p.z - k.z) < 1.4) { hurtPlayer(6, 'hedge'); knock(p, p.x - k.x + .01, p.z - k.z, 7); } k.o.off = false; moved = true; SND.play('rise', k.x, k.z); FX.sprout(k.x, k.z, 1.2); } }
      const tgt = k.want && k.wake <= 0 ? 1 : 0; if (k.up !== tgt) k.up = tgt ? Math.min(1, k.up + dt * 2.6) : Math.max(0, k.up - dt * 2.2); if (!k.want && !k.o.off && k.up < .5) { k.o.off = true; moved = true; }
      if (k.up > .5 && k.want) {
        if (!k.fire) { if ((GR.tick + k.i) % 3 === 0) { let f = 0; cellsIn(k.x, k.z, 1.55, (c) => { f += GR.fire[c]; }); if (f > 1.5) k.heat += dt * 3 * Math.min(.42, f * .04); } for (const o of this.nb(k)) if (o.fire > 0) k.heat += dt * .5 * G.mod.spread; if (k.heat > 0) k.heat -= dt * .06; if (k.heat > .95) { k.fire = .001; SND.play('whoomp', k.x, k.z); } }
        else { k.fire += dt; burning++; if (k.fire > .6 && k.fire < .6 + dt * 1.5) igniteArea(k.x, k.z, 1.75); if (k.fire > 3.4) this.drop(k, 1); }
      }
    }
    b.burning = burning; if (moved) this.nav(); b.sup -= dt; if (b.sup <= 0) { b.sup = 13; if (G.items.filter(i => i.arena && i.k === 'fuel' && i.on).length < 2) this.drops(0); }
    if (b.st === 'intro') { b.y = 1.2; if (b.t > 1.6 && !b.go) { b.go = 1; b.st = 'dive'; b.t = 0; SND.play('roar', b.x, b.z); } return; }
    if (b.st === 'dead') { b.y = 0; return; }
    if (b.st === 'dive') { b.up = Math.max(0, 1 - b.t * 1.4); if (b.t > 1.1) { if (b.phase === 2) { b.st = 'tear'; b.t = 0; b.up = 1; this.maze(2); b.x = BULB.x; b.z = BULB.z; if (hyp(p.x - b.x, p.z - b.z) < 3) b.z -= 5; HUD.toast('THE LAST OF IT', 'Make it hit the pillars'); SND.play('roar', b.x, b.z); } else { this.maze(b.phase); b.st = 'maze'; b.t = 0; b.mt = 0; b.atk = 3; b.face = -1; HUD.toast(b.phase ? 'IT GROWS BACK' : 'IT IS IN THE WALLS', 'Burn them down around it'); } } return; }
    if (b.st === 'maze') return this.mazeStep(dt); this.bullStep(dt);
  },
  mazeStep(dt) {
    const b = G.boss, p = G.pl, B = this.blocks; b.mt += dt; if (b.t < 2) return; const live = B.filter(k => k.up > .6 && !k.fire && k.want);
    if (b.face < 0 || B[b.face].up < .5 || !B[b.face].want) { if (!live.length) { this.tear(); return; } let best = null, bd = 1e9; for (const k of live) { const d = b.face < 0 ? hyp(k.x - p.x, k.z - p.z) : hyp(k.x - b.fx, k.z - b.fz); if (d < bd) { bd = d; best = k; } } b.face = B.indexOf(best); if (!b.fx) { b.fx = best.x; b.fz = best.z; } }
    const cur = B[b.face], C = this.comp(cur); let size = 0; for (const k of C) if (!k.fire) size++;
    if (size <= 4 || (cur.fire > .5) || b.mt > 38) { if (cur.fire > .5) this.hurt(40, 'blast'); if (b.st === 'maze') this.tear(); return; }
    b.x = b.fx; b.z = b.fz; const busy = b.wind > 0; b.hop = (b.hop || 0) - dt;
    if (!busy && b.hop <= 0) { // choose where to go: away from fire first, then towards the player
      const hot = B.filter(k => k.fire > 0); let best = cur, bs = -1e9; for (const k of C) { let s = -hyp(k.x - p.x, k.z - p.z); for (const h of hot) { const d = hyp(k.x - h.x, k.z - h.z); if (d < 5.5) s -= (5.5 - d) * 4; } if (s > bs) { bs = s; best = k; } }
      if (best !== cur) { const prev = new Map([[cur, null]]), q = [cur]; while (q.length) { const k = q.shift(); if (k === best) break; for (const o of this.nb(k)) if (C.has(o) && !prev.has(o)) { prev.set(o, k); q.push(o); } } let k = best; while (prev.get(k) && prev.get(k) !== cur) k = prev.get(k); if (k !== cur && C.has(k)) { b.face = B.indexOf(k); b.hop = .27; k.hit = .6; SND.play('rustle', k.x, k.z); } }
    }
    const f = B[b.face]; b.fx = damp(b.fx, f.x, 12, dt); b.fz = damp(b.fz, f.z, 12, dt); const dx = p.x - b.fx, dz = p.z - b.fz, d = hyp(dx, dz); b.look += angD(b.look, Math.atan2(dx, dz)) * Math.min(1, dt * 7);
    b.atk -= dt; if (b.wind > 0) { b.wind -= dt; if (b.wind <= 0) { if (b.kind === 'bite') { SND.play('snap', b.fx, b.fz); b.bite = 1; FX.shake(.3); if (d < 3.3 && Math.abs(angD(b.look, Math.atan2(dx, dz))) < .95) { if (hurtPlayer(15, 'hedge')) knock(p, dx, dz, 10); } } else { SND.play('thorns', b.fx, b.fz); const n = 5 + b.phase * 2; for (let i = 0; i < n; i++) { const a = b.look + (i - (n - 1) / 2) * .2; G.thorns.push({ x: b.fx + sin(a) * 1.3, z: b.fz + cos(a) * 1.3, vx: sin(a) * 10, vz: cos(a) * 10, t: 0, from: f }); } } b.atk = (b.phase ? 1.7 : 2.2) * G.diff.gap; } }
    else { b.bite = Math.max(0, (b.bite || 0) - dt * 3.5); if (b.atk <= 0 && !p.dead) { if (d < 3.4) { b.kind = 'bite'; b.wind = .62 * G.diff.gap; SND.play('rattle', b.fx, b.fz); } else if (d < 13) { b.kind = 'thorn'; b.wind = .7 * G.diff.gap; SND.play('creak', b.fx, b.fz); } } }
    b.grow = (b.grow || 0) + dt; if (b.grow > (b.phase ? 3.2 : 4.2) * G.diff.gap) { b.grow = 0; const f2 = MAZES[b.phase], c = B.filter(k => !k.want && !k.ash && f2(k.i, k.j) && k.up <= 0 && hyp(k.x - p.x, k.z - p.z) > 2.4); if (c.length) { const k = pick(c); k.want = 1; k.wake = .3; k.hp = 40; k.heat = 0; } }
    if (b.phase && (b.spw = (b.spw || 6) - dt) <= 0) { b.spw = 9 * G.diff.gap; if ((b.mn = (b.mn || 0) + 1) <= 5 && G.mobs.filter(m => !m.dead && m.type !== 'wrap').length < 3 * G.diff.cap) { const k = pick(live); this.minion(k.x, k.z); } }
  },
  minion(x, z) { const a = Math.atan2(G.pl.x - x, G.pl.z - z), q = [x + sin(a) * 1.8, z + cos(a) * 1.8]; spawnMob('snap', q[0], q[1]); },
  bullStep(dt) {
    const b = G.boss, p = G.pl, B = this.blocks, dx = p.x - b.x, dz = p.z - b.z, d = hyp(dx, dz) || .01, want = Math.atan2(dx, dz), last = b.phase === 2, gap = G.diff.gap; b.y = 0; b.bt += dt;
    if (last) b.burn = 1; if (b.burn > 0) { if (!last) { b.burn -= dt; this.hurt(9 * dt * G.mod.burnDeal, 'fire'); if (b.st === 'dive' || b.st === 'dead') return; } const k = gi(b.x, b.z); if (k >= 0) cellsIn(b.x, b.z, .9, (c) => { if (last && RND() < dt * 2.2 && GR.clip[c] < .1 && GR.fire[c] < .1) gel(c, .3); else heatCell(c, dt * 3); }); }
    const f = fireAt(b.x, b.z); if (f > .3 && !last) { b.burn = Math.max(b.burn, 1.5); }
    if (b.st === 'tear') { b.a += angD(b.a, want) * Math.min(1, dt * 4); if (b.t > 1) { b.st = 'bull'; b.m = 'stalk'; b.mt2 = .5; b.bt = 0; } return; }
    if (b.st === 'stun') { b.vx = damp(b.vx, 0, 10, dt); b.vz = damp(b.vz, 0, 10, dt); if (b.t > 2) { b.st = 'bull'; b.m = 'stalk'; b.mt2 = .4; } return; }
    b.mt2 -= dt; let sp = 0;
    if (b.m === 'stalk') {
      if (navDir(b.x, b.z, ND) && d > 3) { b.a += angD(b.a, Math.atan2(ND[0], ND[1])) * Math.min(1, dt * 5); sp = 3.6; } else { b.a += angD(b.a, want) * Math.min(1, dt * 5); sp = d > 2.4 ? 3 : 0; } b.orb = d < 4 ? (b.orb || 0) + dt : 0;
      if (b.mt2 <= 0 && !p.dead) { if (b.orb > 2.6) { b.m = 'stomp'; b.mt2 = .5; b.orb = 0; SND.play('roar', b.x, b.z); } else if (d < 3 && Math.abs(angD(b.a, want)) < .8) { b.m = 'horn'; b.mt2 = .5 * gap; SND.play('snort', b.x, b.z); } else if (d > 3.2) { b.m = 'paw'; b.mt2 = (last ? .72 : .92) * gap; SND.play('snort', b.x, b.z); } }
    } else if (b.m === 'paw') { if (b.mt2 > .2) b.a += angD(b.a, Math.atan2(dx + p.vx * .3, dz + p.vz * .3)) * Math.min(1, dt * 7); if (b.mt2 <= 0) { b.m = 'charge'; b.mt2 = 1.5; b.hitP = 0; SND.play('charge', b.x, b.z); } }
    else if (b.m === 'charge') {
      b.vx = sin(b.a) * 14; b.vz = cos(b.a) * 14; b.x += b.vx * dt; b.z += b.vz * dt; b.step += 14 * dt; if (!b.hitP && d < 1.85 && p.dash <= 0) { b.hitP = 1; if (hurtPlayer(last ? 22 : 19, 'bull')) knock(p, dx + sin(b.a) * 1.5, dz + cos(b.a) * 1.5, 14); }
      for (const m of G.mobs) if (!m.dead && m.sp && m.type !== 'wrap' && hyp(m.x - b.x, m.z - b.z) < 1.7) hurtMob(m, 50, 'blast', b.vx, b.vz);
      let hit = null; for (const k of B) if (!k.o.off && Math.abs(k.x - b.x - sin(b.a) * .8) < 1.7 && Math.abs(k.z - b.z - cos(b.a) * .8) < 1.7) hit = k; const wall = this.keepIn(b, 1.2);
      if (hit || wall) { if (hit) this.drop(hit, 0); b.st = 'stun'; b.t = 0; b.x -= sin(b.a) * .6; b.z -= cos(b.a) * .6; b.vx = b.vz = 0; SND.play('crash', b.x, b.z); FX.shake(1.1); FX.burstLeaves(b.x + sin(b.a), b.z + cos(b.a), 40); if (!G.tipB) { G.tipB = 1; HUD.toast('IT IS STUNNED', 'Get in there'); } return; }
      if (b.mt2 <= 0) { b.m = 'stalk'; b.mt2 = .7; } return;
    } else if (b.m === 'horn') { b.a += angD(b.a, want) * Math.min(1, dt * 2.5); if (b.mt2 <= 0) { b.m = 'stalk'; b.mt2 = 1; b.toss = 1; SND.play('swingH', b.x, b.z); if (d < 3.1 && Math.abs(angD(b.a, want)) < 1.05) { if (hurtPlayer(14, 'bull')) knock(p, dx, dz, 12); } } }
    else if (b.m === 'stomp') { if (b.mt2 <= 0) { b.m = 'stalk'; b.mt2 = 1.1; FX.shake(.7); SND.play('stomp', b.x, b.z); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + rnd(.3); G.spikes.push({ x: b.x + sin(a) * 2.7, z: b.z + cos(a) * 2.7, t: 0, r: 1, s: vr(), d: 11 }); if (last) G.spikes.push({ x: b.x + sin(a + .3) * 5, z: b.z + cos(a + .3) * 5, t: -.25, r: 1, s: vr(), d: 11 }); } } }
    b.toss = Math.max(0, (b.toss || 0) - dt * 3); b.vx = damp(b.vx, sin(b.a) * sp, 6, dt); b.vz = damp(b.vz, cos(b.a) * sp, 6, dt); b.x += b.vx * dt; b.z += b.vz * dt; b.step += hyp(b.vx, b.vz) * dt; const q = [b.x, b.z]; pushOut(q, .95); b.x = q[0]; b.z = q[1]; this.keepIn(b, 1.2); if (d < 1.5 && !p.dead) { const l = 1.5 - d; p.x += dx / d * l; p.z += dz / d * l; }
    if (!last && b.bt > 17) { b.st = 'dive'; b.t = 0; b.bt = 0; SND.play('roar', b.x, b.z); FX.burstLeaves(b.x, b.z, 50); }
    if (last && (b.spw = (b.spw || 8) - dt) <= 0) { b.spw = 11 * gap; const a = rnd(TAU); if (G.mobs.length < 3 * G.diff.cap) spawnMob('snap', BULB.x + sin(a) * 11.5, BULB.z + cos(a) * 11.5); }
  },
};

// A stand-in player: sees things late, aims with a wobble, dodges some of the time. Runs in Node (test/sim.js) and in the page (SB.eval).
const BOT = {
  skill: .6, cards: 'random', f: new Float32Array(NAVN * NAVN), goal: null, gt: 0, hist: [], wob: 0, dodge: new Map(), stuck: 0, last: [0, 0, 0],
  reset(o = {}) { Object.assign(this, { skill: .6, cards: 'random', goal: null, gt: 0, hist: [], dodge: new Map(), stuck: 0, last: [0, 0, 0], esc: 0, sd: 1, patient: 0, phone: 0 }, o); this.R = mulberry(o.seed || 3); },
  flow(x, z) { const keep = NAV.d.slice(); navFlow(x, z); this.f.set(NAV.d); NAV.d.set(keep); },
  dirTo(p, x, z, dt) { this.gt -= dt; if (!this.goal || hyp(this.goal[0] - x, this.goal[1] - z) > 1.2 || this.gt <= 0) { this.goal = [x, z]; this.gt = 1.2; this.flow(x, z); }
    const keep = NAV.d; NAV.d = this.f; const o = [0, 0], ok = navDir(p.x, p.z, o); NAV.d = keep; if (!ok || hyp(x - p.x, z - p.z) < 1.6) { const l = hyp(x - p.x, z - p.z) || 1; o[0] = (x - p.x) / l; o[1] = (z - p.z) / l; } return o; },
  act(dt) {
    const p = G.pl, I = INP, s = this.skill, b = G.boss; I.cut = I.burn = I.dash = false; I.mx = I.mz = 0; I.face = true; if (G.mode === 'card') { this.pick(); return; } if (G.mode !== 'play' || p.dead) return;
    this.wob += dt; const err = (1 - s) * .32 * Math.sin(this.wob * 2.3) + (1 - s) * .16 * Math.sin(this.wob * 7.1), late = .1 + (1 - s) * .25;
    // threats, remembered a moment late
    const seen = G.mobs.filter(m => !m.dead && m.age > late && m.spawn > .4); let near = null, nd = 1e9, crowd = 0; for (const m of seen) { const d = hyp(m.x - p.x, m.z - p.z); if (m.type === 'pod' && d < 4.2) { crowd += .2; } if (d < nd && !(m.type === 'pod')) { nd = d; near = m; } if (d < 7) crowd++; }
    let mv = [0, 0], aim = null, act = '';
    const goTo = (x, z) => { mv = this.dirTo(p, x, z, dt); }, away = (x, z, k = 1) => { const l = hyp(p.x - x, p.z - z) || 1; mv = [mv[0] + (p.x - x) / l * k, mv[1] + (p.z - z) / l * k]; };
    if (b && b.st !== 'dead') this.boss(p, b, dt, goTo, (a, w) => { aim = a; act = w; }, away);
    else {
      const it = this.want(p); let gx1 = p.x, gz1 = p.z, stop = 0;
      if (it) { goTo(it.x, it.z); }
      else if (G.step === 0) { goTo(LEVEL.burner[0], LEVEL.burner[1]); }
      else if (G.step === 1) { if (p.combo === 0 && this.R() < .5 || greenAt(p.x + sin(p.a) * 2, p.z + cos(p.a) * 2) > .3) { aim = p.a; act = 'cut'; } if (GR.clip.some(v => v > .3)) { act = 'burn'; aim = Math.atan2(this.sx || .1, -1); } }
      else if (G.step === 3) { goTo(BULB.x, BULB.z + 3); }
      else {
        let r = null, bd = 1e9; for (const q of G.roots) if (!q.dead) { const d = hyp(q.x - p.x, q.z - p.z) + (q === this.root ? -12 : 0); if (d < bd) { bd = d; r = q; } } this.root = r; const W = G.wave;
        if (r && this.patient && W && W.r === r && W.st !== 'done') { const d = hyp(r.x - p.x, r.z - p.z); if (d > 12) goTo(r.x, r.z); else if (d < 9) away(r.x, r.z); this.root = null; } // most people beat the waves first
        else if (r) { const d = hyp(r.x - p.x, r.z - p.z), a = Math.atan2(r.x - p.x, r.z - p.z); if (d > (r.husk ? 5 : 3.3)) goTo(r.x, r.z); else if (r.husk && d < 3) away(r.x, r.z); if (d < 6.6 && r.husk && p.fuel > 3) { aim = a; act = 'burn'; } else if (!r.husk && d < 4) { aim = a; act = 'cut'; } else if (r.husk && p.fuel <= 3 && d < 7) { away(r.x, r.z, 1); } this.orb = (this.orb || 1); if (d < 5) { mv[0] += cos(a) * .7 * this.orb; mv[1] -= sin(a) * .7 * this.orb; if (this.R() < dt * .3) this.orb *= -1; } }
      }
      if (near && nd < 7.5) { // fight what is close
        const a = Math.atan2(near.x - p.x, near.z - p.z); if (nd < 3 || (near.type === 'creep' && nd < 5.6 && p.grab)) { if (act !== 'burn' || nd < 2.6 || near.type === 'wrap') { aim = a; act = 'cut'; } if (near.type === 'creep' || near.type === 'pitch') { goTo(near.x, near.z); } else if (nd < 1.6) away(near.x, near.z, .7); }
        else if (near.type !== 'wrap' && near.type !== 'pitch' && p.gun && p.fuel > 25 && nd < 6 && (crowd >= 2 || nd < 4)) { if (!seen.some(m => m.type === 'wrap' && hyp(m.x - p.x, m.z - p.z) < 7.5 && Math.abs(angD(a, Math.atan2(m.x - p.x, m.z - p.z))) < .5)) { aim = a; act = 'burn'; } }
        else if (near.type === 'wrap' && nd < 7 && !this.root) goTo(near.x, near.z);
      }
      if (!act && greenAt(p.x + mv[0] * 1.8, p.z + mv[1] * 1.8) > .45) { aim = Math.atan2(mv[0], mv[1]); act = 'cut'; }
    }
    // dodge what is winding up, some of the time
    for (const m of seen) { const d = hyp(m.x - p.x, m.z - p.z); if ((m.st === 'crouch' && d < 3.8) || (m.type === 'creep' && m.st === 'wind' && d < 5.4 && m.t < .3) || (m.type === 'tumble' && d < 2.6) || (m.type === 'wrap' && m.st === 'wind' && d < 2.2)) { if (!this.dodge.has(m.id + m.st + Math.floor(m.age))) { const y = this.R() < s * .62; this.dodge.set(m.id + m.st + Math.floor(m.age), y); if (y && p.dashN > 0) { const a = Math.atan2(m.x - p.x, m.z - p.z) + (this.R() < .5 ? 1.5 : -1.5); mv = [sin(a), cos(a)]; I.dash = true; } } } }
    for (const q of G.spikes) if (q.t > late && q.t < .8 && hyp(q.x - p.x, q.z - p.z) < q.r + .5) { away(q.x + .01, q.z, 2.2 * s + .4); }
    for (const q of G.lobs) if (q.k === 'acid' && hyp(q.tx - p.x, q.tz - p.z) < 1.6) away(q.tx + .01, q.tz, 1.5 * s); for (const q of G.puddles) if (!q.own && hyp(q.x - p.x, q.z - p.z) < q.r) away(q.x + .01, q.z, 1.5); for (const q of G.clouds) if (hyp(q.x - p.x, q.z - p.z) < q.r + .8) away(q.x + .01, q.z, 1.6);
    if (p.grab && this.R() < dt * 3 * s && p.dashN > 0) I.dash = true;
    // fire underfoot or right ahead: step to where it is not burning
    let fx = 0, fz = 0, fh = 0; for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; for (const r of [.7, 1.5]) { const f = fireAt(p.x + sin(a) * r, p.z + cos(a) * r); if (f > .25) { fx -= sin(a) * f / r; fz -= cos(a) * f / r; fh += f; } } } if (fireAt(p.x, p.z) > .2 || fh > .8) { const l = hyp(fx, fz) || 1, k = fireAt(p.x, p.z) > .2 ? 3 : 1.35; mv = [mv[0] + fx / l * k, mv[1] + fz / l * k]; if (fireAt(p.x, p.z) > .4 && l < .5 && p.dashN > 0 && this.R() < dt * 4 * s) I.dash = true; }
    if (act === 'burn' && fh > 3) act = '';
    // not getting anywhere: wander off for a moment
    this.last[2] += dt; if (this.last[2] > 1.6) { if (hyp(p.x - this.last[0], p.z - this.last[1]) < .7 && !b && !(this.root && hyp(this.root.x - p.x, this.root.z - p.z) < 6)) { this.esc = .9; this.ea = this.R() * TAU; } this.last = [p.x, p.z, 0]; } if (this.esc > 0) { this.esc -= dt; mv = [sin(this.ea), cos(this.ea)]; }
    const l = hyp(mv[0], mv[1]); if (l > .15) { I.mx = mv[0] / Math.max(1, l); I.mz = mv[1] / Math.max(1, l); } if (aim !== null) I.aim = aim + err; else I.aim = l > .15 ? Math.atan2(mv[0], mv[1]) : p.a; I.cut = act === 'cut'; I.burn = act === 'burn';
    if (this.phone) { // two thumbs: the scythe swings by itself, the burner aims by itself, and dashing is something you mostly forget
      if (I.dash && this.R() < .6) I.dash = false; I.cut = false; I.face = false; const a = I.burn && !p.grab ? null : autoSwing(I.mx, I.mz); if (a !== null) { I.cut = true; I.burn = false; I.aim = a; } else if (I.burn) { const q = autoAim('burn'); I.aim = q === null ? (l > .15 ? Math.atan2(mv[0], mv[1]) : p.a) : q; } else I.aim = null; }
  },
  want(p) { let best = null, bd = 1e9; for (const it of G.items) { if (!it.on || it.k === 'burner') continue; const d = hyp(it.x - p.x, it.z - p.z), need = it.k === 'coffee' ? p.hp < G.mod.hp * .6 : p.gun && p.fuel < 30; if (need && d < (it.k === 'coffee' ? 22 : 16) && d < bd) { bd = d; best = it; } } return best; },
  boss(p, b, dt, goTo, set, away) {
    const s = this.skill, it = this.want(p); if (it && b.st !== 'stun') goTo(it.x, it.z);
    if (BOSS.bullOut()) {
      const d = hyp(b.x - p.x, b.z - p.z), a = Math.atan2(b.x - p.x, b.z - p.z); if (b.m === 'paw' && b.mt2 < .3 || b.m === 'charge' && d < 7) { const side = angD(b.a, Math.atan2(p.x - b.x, p.z - b.z)) > 0 ? 1 : -1, q = b.a + side * 1.5; const k = 'c' + Math.floor(b.step) + b.m; if (!this.dodge.has(k)) this.dodge.set(k, this.R() < .35 + s * .55); if (this.dodge.get(k)) { away(b.x, b.z, 0); this.mv2 = [sin(q), cos(q)]; const l = this.mv2; goTo(p.x + l[0] * 3, p.z + l[1] * 3); if (b.m === 'charge' && d < 4.5 && p.dashN > 0) INP.dash = true; } return; }
      if (b.st === 'stun') { if (d > 2.6) goTo(b.x, b.z); if (d < 4) set(a, 'cut'); return; } if (d < 3.6 && b.m !== 'horn' && b.m !== 'stomp') { set(a, 'cut'); if (d < 2.4) away(b.x, b.z, .6); } else if (b.m === 'horn' || b.m === 'stomp') away(b.x, b.z, 1.4); else if (d < 6.8 && p.fuel > 10) { set(a, 'burn'); } else if (!it) goTo(b.x, b.z); if (d < 4.5 && b.m === 'stalk') away(b.x, b.z, .5); return;
    }
    if (b.st === 'maze' && BOSS.blocks) { const face = BOSS.blocks[b.face]; if (face && b.wind > 0 && b.kind === 'bite' && hyp(b.fx - p.x, b.fz - p.z) < 3.6) { away(b.fx, b.fz, 2 * s); return; } for (const t of G.thorns) { const dx = p.x - t.x, dz = p.z - t.z, l = hyp(dx, dz); if (l < 4 && (dx * t.vx + dz * t.vz) > 0) { away(t.x - t.vz * .2, t.z + t.vx * .2, .8 * s); break; } }
      let best = null, bd = 1e9; for (const k of BOSS.blocks) if (k.up > .6 && !k.fire && k.want) { const d = hyp(k.x - p.x, k.z - p.z) + (k === face ? 3 : 0); if (d < bd) { bd = d; best = k; } } if (best) { const d = hyp(best.x - p.x, best.z - p.z), a = Math.atan2(best.x - p.x, best.z - p.z); if (p.fuel > 4) { if (d < 5.5) set(a, 'burn'); else if (!it) goTo(best.x, best.z); if (d < 3) away(best.x, best.z, .8); } else { if (d < 2.9) set(a, 'cut'); else if (!it) goTo(best.x, best.z); } } }
    const m = G.mobs.find(m => !m.dead && hyp(m.x - p.x, m.z - p.z) < 3); if (m) set(Math.atan2(m.x - p.x, m.z - p.z), 'cut');
  },
  pick() { if (this.wait === undefined || this.wait <= 0) this.wait = 1; const D = G.draw; let i = Math.floor(this.R() * D.length); if (Array.isArray(this.cards)) { const q = D.findIndex(id => this.cards.includes(id)); if (q >= 0) i = q; } this.wait = 0; takeCard(i); },
};
function botRun(o) { // one whole game, retrying from the checkpoint after each death
  BOT.reset(o); startRun({ seed: o.seed, diff: o.diff, loop: o.loop || 0, cards: o.start || {} }); let t = 0, deaths = 0, dt = 1 / 30, log = [], tier = 0, tt = 0; const lim = o.max || 2400, cause = {};
  while (t < lim) { BOT.act(dt); if (o.nocards && G.mode === 'card') { G.left = 0; afterCards(); } step(dt); t += dt; if (G.tier !== tier) { log.push(Math.round(t - tt)); tier = G.tier; tt = t; } if (G.boss && !log.boss) log.boss = t;
    if (G.mode === 'dead') { deaths++; cause[G.pl.killer] = (cause[G.pl.killer] || 0) + 1; log.push('x' + (G.boss ? 'B' + G.boss.phase : G.tier)); if (o.once || deaths > 14) return { win: 0, t, deaths, log: log.join(' '), cause, by: G.stats.by }; startRun({ cp: G.cp, died: 1, diff: o.diff, seed: (o.seed || 1) + deaths * 77 }); tier = G.tier; } if (G.mode === 'won') return { win: 1, t, deaths, log: log.join(' '), boss: Math.round(t - log.boss), cause, by: G.stats.by, taken: Math.round(G.stats.taken), freed: G.stats.freed, lost: G.stats.lost, kills: G.stats.kills, cover: GR.cover };
  } return { win: 0, t, deaths, log: log.join(' ') + ' TIMEOUT step' + G.step + ' tier' + G.tier + ' at ' + G.pl.x.toFixed(1) + ',' + G.pl.z.toFixed(1), cause, by: G.stats.by };
}

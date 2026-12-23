// The last boss, measured. window.FIN = {sets: [[skill or 'shaky', diff, rounds]], kit: 'thin' | 'half', cap: seconds, ms: time limit}
// Prints wins, time, how long each opening lasts (a face you can hurt is above the snow), damage per point of damage fired, ammunition found, and how empty the bag got.
(() => {
  const o = Object.assign({ sets: [['low', 1, 4], ['mid', 1, 4]], kit: 'half', cap: 420, ms: 240000 }, window.FIN), T0 = performance.now(), W2 = [5, 26, 2.6, 45, 2], worth = () => { let s = 0; for (let i = 0; i < 5; i++) if (KIT.own[i]) s += (KIT.mag[i] + KIT.res[i]) * W2[i]; return s; };
  const SHAKY = { s: .75, e: .42, r: .45, d: .75, t: 4 };   // moves well enough to stay alive, but sprays: most shots miss
  for (const [sk, df, n] of o.sets) {
    const R = { won: 0, t: [], open: [], found: [], low: [], dry: [], deaths: 0, hp: [], raw: [], took: [] };
    for (let k = 0; k < n && performance.now() - T0 < o.ms; k++) {
      MD.start(4, { diff: df }); const L = LEVELS[4]; Object.assign(G.flags, { mast: 1, mastOn: 1 }); L.restore(G.flags); G.flags.pre = 1; clearActors(); for (const z of G.zones) z.st = z.id === 'boss' ? 'idle' : 'done';
      KIT.up = { pistolA: 1, shotgunA: 1, armor: 2, arcA: 1, lamp: 1, spikeB: 1, torchB: 1 }; PL.max = 150; PL.hp = 150; for (let g = 0; g < 5; g++) { KIT.own[g] = true; KIT.mag[g] = wst(g).mag; KIT.res[g] = o.kit === 'thin' ? [24, 4, 0, 2, 0][g] : Math.round(wst(g).max * .5); } PL.p = [108, floorY(108, 38), 38]; BOT.i = 9; BOT.F = null; checkpoint(); MD.bot(sk === 'shaky' ? SHAKY : sk);
      const z = G.zones.find(q => q.id === 'boss'); let t = 0, up = 0, low = 1e9, dry = 0, prev = null, got = 0, res = 'time', raw = 0, seen = false;
      while (t < o.cap) { const before = worth(), hp0 = PL.hp; const s = MD.step(.1); t += .1; const now = worth(); if (now > before) got += now - before; else raw += before - now; low = Math.min(low, now); if (now < 40) dry += .1;
        const B = BOSSES[0], cv = roomAt(118, 30).cave; if (B && B.seg) { const live = B.seg.filter(g => !g.dead), can = live.some(g => (g.i > 0 || live.length === 1) && g.p[1] > cv.floor(g.p[0], g.p[2]) - .2); if (can && B.st !== 'mound' && B.st !== 'rise' && B.st !== 'dying') { up += .1; seen = true; } else if (up > 0) { if (B.st !== 'dying') R.open.push(up); up = 0; } if (B.st === 'dying' || B.st === 'dead') { res = 'WON'; break; } }
        if (z.st === 'done') { res = 'WON'; break; } if (s.st === 'dead') { res = 'lost'; R.deaths++; break; } }
      if (res === 'WON') { R.won++; R.t.push(t); R.hp.push(PL.hp); } R.found.push(got); R.low.push(low); R.dry.push(dry); R.raw.push(raw);
    }
    const av = (a) => a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN, q = (a, p) => { const b = a.slice().sort((x, y) => x - y); return b.length ? b[Math.floor((b.length - 1) * p)] : NaN; };
    console.log(`${sk} ${DIFF[df].name} ${o.kit}: won ${R.won}/${R.raw.length}, ${av(R.t).toFixed(0)} s, hp left ${av(R.hp).toFixed(0)} | openings: ${R.open.length}, shortest ${q(R.open, 0).toFixed(1)}, typical ${q(R.open, .5).toFixed(1)}, average ${av(R.open).toFixed(1)} s | ammunition: fired ${av(R.raw).toFixed(0)}, found ${av(R.found).toFixed(0)}, lowest ${av(R.low).toFixed(0)}, empty for ${av(R.dry).toFixed(0)} s`);
  }
})();

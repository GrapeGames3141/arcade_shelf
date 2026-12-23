// The first boss, measured. window.FST = {sets: [[skill or 'shaky', diff, rounds]], cap: seconds, ms}
// Prints wins, time, how long the knot stays open when it is not broken, knots cracked per collapse, ammunition found, and how low the bag got.
(() => {
  const o = Object.assign({ sets: [['shaky', 1, 6], ['low', 1, 6]], cap: 300, ms: 240000 }, window.FST), T0 = performance.now(), SHAKY = { s: .75, e: .42, r: .45, d: .75, t: 4 }, worth = () => (KIT.mag[0] + KIT.res[0]) * 5 + (KIT.mag[1] + KIT.res[1]) * 26, av = (a) => a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN;
  for (const [sk, df, n] of o.sets) { const R = { won: 0, n: 0, t: [], open: [], downs: 0, knots: 0, got: [], low: [], dry: [], hp: [] };
    for (let k = 0; k < n && performance.now() - T0 < o.ms; k++) {
      MD.start(0, { power: true, diff: df }); clearActors(); for (const z of G.zones) z.st = z.id === 'boss' ? 'idle' : 'done'; KIT.up = { shotgunA: 1 }; KIT.own[1] = true; KIT.mag[0] = wst(0).mag; KIT.mag[1] = wst(1).mag; KIT.res[0] = 24; KIT.res[1] = 6; const r = W.by.deck; PL.p = [10.6, r.y, -7]; BOT.i = 14; BOT.F = null; checkpoint(); MD.bot(sk === 'shaky' ? SHAKY : sk);
      const z = G.zones.find(q => q.id === 'boss'); let t = 0, up = 0, st0 = 0, low = 1e9, got = 0, dry = 0, res = 'time'; R.n++;
      while (t < o.cap) { const a = worth(), s = MD.step(.1), b = worth(), m = z.lord; t += .1; if (b > a) got += b - a; low = Math.min(low, b); if (b < 30) dry += .1; if (m) { const d = m.st === 'down' && m.khp < 900 && !m.dead; if (d) { if (!up) { R.downs++; st0 = m.stage; } up += .1; } else if (up) { if (m.stage === st0 && !m.dead) R.open.push(up); up = 0; } if (m.stage >= 3 || m.dead) { res = 'won'; break; } } if (s.st === 'dead') { res = 'lost'; break; } }
      R.knots += z.lord ? z.lord.stage : 0; R.got.push(got); R.low.push(low); R.dry.push(dry); if (res === 'won') { R.won++; R.t.push(t); R.hp.push(PL.hp); } }
    console.log(`${sk} ${DIFF[df].name}: won ${R.won}/${R.n}, ${av(R.t).toFixed(0)} s, hp ${av(R.hp).toFixed(0)} | knot open ${av(R.open).toFixed(1)} s when missed (${R.open.length}), ${R.knots} cracked in ${R.downs} collapses | ammunition found ${av(R.got).toFixed(0)}, lowest ${av(R.low).toFixed(0)}, nearly empty ${av(R.dry).toFixed(0)} s`); }
})();

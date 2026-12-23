// All five boss fights on the same terms, to see the climb. window.BSS = {lv: [0..4], sets: [[skill or 'shaky', diff, rounds]], cap, ms}
// Every fight starts with the loadout the level list gives. shaky moves well and misses a lot: closest to a person.
(() => {
  const o = Object.assign({ lv: [0, 1, 2, 3, 4], sets: [['shaky', 1, 6]], cap: 360, ms: 540000 }, window.BSS), T0 = performance.now(), SHAKY = { s: .75, e: .42, r: .45, d: .75, t: 4 }, P = [[10.6, -7, 14], [40, 34.6, 13], [62, 68, 13], [76, 68, 10], [108, 38, 9]], F = [{ power: 1 }, { zap: 1, pump: 1 }, { landed: 1, drilled: 1 }, {}, { mast: 1, mastOn: 1 }], av = (a) => a.length ? (a.reduce((x, y) => x + y, 0) / a.length).toFixed(0) : '-';
  for (const lv of o.lv) for (const [sk, df, n] of o.sets) { const R = { w: 0, n: 0, t: [], hp: [], low: [], got: [], left: [] };
    for (let k = 0; k < n && performance.now() - T0 < o.ms; k++) {
      MD.start(lv, { diff: df }); Object.assign(G.flags, F[lv]); LEVELS[lv].restore(G.flags); if (lv === 4) G.flags.pre = 1; clearActors(); for (const z of G.zones) z.st = z.id === 'boss' ? 'idle' : 'done'; if (!lv) { KIT.own[1] = true; KIT.mag[1] = 6; KIT.res[1] = 6; KIT.res[0] = 24; }
      const [x, y, i] = P[lv]; PL.p = [x, floorY(x, y), y]; BOT.i = i; BOT.F = null; checkpoint(); MD.bot(sk === 'shaky' ? SHAKY : sk); const z = G.zones.find(q => q.id === 'boss'); let t = 0, low = 1e9, got = 0, res = ''; R.n++;
      while (t < o.cap) { const a = bag(), s = MD.step(.2), b = bag(); t += .2; if (b > a) got += b - a; low = Math.min(low, b); if (z.st === 'done' || s.st === 'trans' || G.level !== lv) { res = 'w'; break; } if (s.st === 'dead') break; }
      if (res) { R.w++; R.t.push(t); R.hp.push(PL.hp / PL.max * 100); } else { const b = lv ? BOSSES[0] : z.lord; if (b && b.bf) R.left.push(b.bf() * 100); } R.low.push(low); R.got.push(got); }
    console.log(`boss ${lv + 1} ${sk} ${DIFF[df].name}: won ${R.w}/${R.n}, ${av(R.t)} s, health left ${av(R.hp)}% | boss left when lost ${av(R.left)}% | ammunition found ${av(R.got)}, lowest ${av(R.low)}`); }
})();

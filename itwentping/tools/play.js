// Plays every machine by its own hints, with the functions the player's taps use, and says what happened.
// Serve the repository, open /itwentping/itwentping.html?test&hold&q=0 and run this in the console:
//   (await import('./tools/play.js')).default()
// Every line should say "home" and as many hops as "par". Nothing is drawn, so it is quick.
// default(undefined, 1, true) presses nothing but the lamp. It should end the same way.
export default async function play(ids = window.IWP.ORDER, times = 1, lamp = false) {
  const { G, BOD, VW, V, tp, PZ, save, enter, update, marks, hop, pull, turn, hint, ringAt } = window.IWP, rows = [];
  const step = n => { while (n--) { G.fr = (G.fr || 0) + 1; update(1 / 30); marks(1 / 30); } };
  const near = (r, e) => { let b = null; for (let i = 0; i < r.length; i += 2) { const w = Math.min(.02, (r[i + 1] - r[i]) * .4), v = Math.min(Math.max(e, r[i] + w), r[i + 1] - w); if (b === null || Math.abs(v - e) < Math.abs(b - e)) b = v; } return b; };
  const kept = JSON.stringify(save.done), keptHelp = JSON.stringify(save.help);
  for (const id of ids) for (let k = 0; k < times; k++) {
    save.done = k ? { [id]: PZ[id].par } : {}; save.help = {}; // from the second time on it starts from a new place
    enter('play', id); step(90);
    const J = G.job, row = { machine: id, par: J.par, hops: 0, turns: 0, result: 'gave up', trouble: '' };
    for (let g = 0; g < 900; g++) {
      if (G.mode !== 'play') { row.result = 'home'; break; }
      if (G.intro || BOD.h || G.turning || G.tr || G.won) { step(3); continue; }
      if (lamp) { // light it, then let it do the step; look at the ring just before he hops
        const L = G.lamp;
        if (!L || !L.auto) { hint(); step(2); row.presses = (row.presses || 0) + 1; continue; }
        if (L.k === 'tap' && J.e === J.tg && L.t > 1) { const s = G.m.at(G.m.spots[L.s.j]), p = VW.px(tp(VW.root(), V.mad(s.p, s.n, .05))); if (ringAt(p[0], p[1]) !== L.s.j) row.trouble += ' tap misses ' + G.m.spots[L.s.j].part.name; }
        if (L.k === 'turn' && !L.counted) { L.counted = 1; row.turns += L.s.n; }
        if (L.k !== 'turn') L.counted = 0;
        step(2); continue;
      }
      if (J.home) { pull(0); step(4); continue; }
      const q = J.hint(), r = q.runs, e = J.e;
      if (!q.kind) { row.result = 'no hint'; break; }
      let inside = false; for (let i = 0; i < r.length; i += 2) if (e >= r[i] - .002 && e <= r[i + 1] + .002) inside = true;
      if (!inside) { pull(near(r, e)); step(3); continue; }
      if (q.kind > 1) { row.turns++; turn(q.kind === 2 ? 1 : -1); step(3); continue; }
      const l = J.lk.find(l => l[0] === q.to); if (!l) { row.result = 'the hinted ring is not there'; break; }
      step(20); // let the view settle, then see whether a tap on the ring would hit it
      const s = G.m.at(G.m.spots[l[1]]), p = VW.px(tp(VW.root(), V.mad(s.p, s.n, .05)));
      if (ringAt(p[0], p[1]) !== l[1]) row.trouble += ' tap misses ' + G.m.spots[l[1]].part.name;
      if (p[0] < 0 || p[1] < 0 || p[0] > G.W || p[1] > G.H) row.trouble += ' off screen ' + G.m.spots[l[1]].part.name;
      hop(l[1]); step(4);
    }
    row.hops = J.hops; rows.push(row); step(30);
    if (G.job) enter('page', id);
  }
  save.done = JSON.parse(kept); save.help = JSON.parse(keptHelp || '{}');
  const ok = rows.every(r => r.result === 'home' && r.hops === r.par && !r.trouble);
  console.table(rows); console.log(ok ? 'all fine' : 'SOMETHING IS WRONG');
  return { ok, rows };
}

// Whole series with a stand-in for the player: node test/sim.js cup.js [cups] [difficulty] [skill .86..1.0]
const [, , , n = '3', diff = 'mid', sk = '.95'] = process.argv; const tot = [0, 0, 0, 0, 0, 0, 0, 0], pl = [];
for (let c = 0; c < +n; c++) {
  CR.start(RACERS[c % 8].id, diff); CAR.seed = 1000 + c * 77; CR.stock(); const line = [];
  for (let r = 0; r < CUP.length; r++) {
    const q = CUP[r], g = CR.grid(); startRace(q.id, q.o, g, diff, 0, CAR.seed + r); const y = RC.you; RC.you = null; y.you = true; y.ai = { skill: +sk, off: 0, to: 0, tt: 0, t: 0, hold: 0, cord: 0, wob: 1, nerve: .9, rev: 0 }; RC.phase = 'count'; RC.count = 1; while (RC.t < 420 && !(y.done && RC.t > (y.dT = y.dT || RC.t) + 1)) { stepRace(DT); RC.ev.length = 0; }
    const res = results(); res.forEach((x) => { x.you = x.m === y; }); const s = CR.finish(res); pl.push(s.place); line.push(`#${s.place} +$${s.total} (hits ${y.hits}) dmg ${SYS.map((k) => CAR.dmg[k].toFixed(2)).join('/')}`);
    if (CAR.race < CUP.length) { const b = []; const o = CAR.shelf.map((x, i) => [x, i]).filter(([x]) => x.p <= CAR.cash - 40 && x.p > PARTS[x.s][CAR.kit[x.s]].p).sort((a, b) => b[0].p - a[0].p); if (o[0]) { CR.buy(o[0][1]); b.push(o[0][0].k + ' $' + o[0][0].p); } for (const k of SYS) if (CAR.dmg[k] > .2) { if (CR.mendCost(k) < CAR.cash * .5) CR.mend(k); else CR.tape(k); } line.push('[' + b.join(',') + ' left $' + CAR.cash + ']'); }
  }
  const T = CR.table(), me = T.findIndex((t) => t.you); tot[me]++; console.log(RACERS[c % 8].id, line.join('  '), '=> cup', me + 1);
}
console.log(diff, 'skill', sk, 'mean place', (pl.reduce((a, b) => a + b, 0) / pl.length).toFixed(2), 'cups by place', tot.join(' '));

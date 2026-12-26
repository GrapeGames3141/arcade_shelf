// How often does a stand-in have to turn back a wave before a tale is won? node test/tries.cjs [games] [page|all] [level|all] [stubborn|rebuild]
// "stubborn" only ever adds words; "rebuild" takes every word back after a second loss on the same wave, as a person can.
const C = require('../parts/10-core.js'), P = require('../parts/15-pages.js'), { BOTS } = require('./bots.cjs');
const [, , n = 40, pick = 'all', lvl = 'normal', how = 'stubborn'] = process.argv, CAP = 25;
const play = (page, bot, level, seed) => { let g = C.make(page, { level, seed }), snap = null, r = C.rng(seed * 31 + 5), next = 0, t = 0, back = 0; const at = {}, B = BOTS[bot];
  while (g.phase !== 'won' && t < 9000) {
    if (g.phase === 'lost') { at[g.wave + 1] = (at[g.wave + 1] || 0) + 1; if (++back >= CAP) return { back, at, stuck: 1 }; g = C.restore(C.make(page, { level, seed: seed * 97 + back }), C.rewind(snap)); if (how === 'rebuild' && at[g.wave + 1] >= 2) for (const T of g.towers.slice()) if (T) { for (const a of T.adjs.slice().reverse()) C.back(g, a.id); C.back(g, T.id); } next = 0; continue; }
    if (g.phase === 'plan') { let k = 0; while (k++ < 14 && B.act(g, r)); snap = C.keep(g); C.send(g); next = g.t + B.think; }
    if (g.t >= next) { B.act(g, r); next = g.t + B.think * (.6 + r() * .8); } C.step(g); t += C.DT; g.ev.length = 0; }
  return { back, at, end: g.end }; };
module.exports = { play };
if (require.main === module) for (const L of lvl === 'all' ? ['easy', 'normal', 'hard'] : [lvl]) { console.log(`\n== ${L}, ${how}: won first time % | waves turned back: average, 9 in 10 need at most, worst | where`);
  for (const p of P.filter((q) => pick === 'all' || pick.split(',').includes(q.id))) for (const b of ['careless', 'learner']) { const q = Array.from({ length: +n }, (_, i) => play(p, b, L, i + 1)), s = q.map((x) => x.back).sort((a, c) => a - c), at = {}; for (const x of q) for (const k in x.at) at[k] = (at[k] || 0) + x.at[k]; console.log(p.id.padEnd(10), b.padEnd(9), String(Math.round(100 * s.filter((x) => !x).length / n)).padStart(4) + '%', (s.reduce((a, c) => a + c, 0) / n).toFixed(1).padStart(5), String(s[Math.floor(n * .9)]).padStart(4), String(s[n - 1]).padStart(4), ' ', Object.entries(at).map(([k, v]) => `wave ${k}: ${v}`).join(', '), q.some((x) => x.stuck) ? `  STUCK ${q.filter((x) => x.stuck).length}` : ''); } }

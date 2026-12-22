// Node: bots against bots. usage: node test/sim.js [arena|all] [skillA] [skillB] [matches] [size] [ffa]
const Core = require('./load.js'); const [, , arena = 'all', sa = '1', sb = '1', N = '3', size = '3', ffa] = process.argv;
for (const a of arena === 'all' ? Object.keys(Core.ARENAS) : [arena]) {
  const tot = { win: [0, 0], len: 0, kills: 0, self: 0, how: {}, shots: 0, hits: 0, moon: 0, jets: 0, n: 0, sp: 0, spn: 0, ms: 0, glass: 0 };
  for (let k = 0; k < +N; k++) {
    const g = new Core.Game({ arena: a, teams: 2, size: +size, skill: 1, seed: 11 + k * 7, countdown: 0, ffa: !!ffa }); const t0 = Date.now(); g.fillBots(); if (k === 0) console.log(a, 'nav', g.nav.nodes.length, 'on', g.nav.size, 'build', Date.now() - t0 + 'ms');
    for (const t of g.tanks) if (t.bot) { const s = +(t.team === (k & 1) ? sa : sb); t.bot.s = Core.Bot.SKILL[s]; t.bot.skill = s; }
    const c0 = Date.now(); let i = 0; for (; i < 120 * 500 && !g.over; i++) { if (i % 2 === 0) g.think(1 / 60); g.step(); for (const e of g.events) { if (e.type === 'kill') { tot.kills++; if (e.by < 0) tot.self++; tot.how[e.how + (e.by < 0 ? '-alone' : '')] = (tot.how[e.how + (e.by < 0 ? '-alone' : '')] || 0) + 1; } if (e.type === 'moon') tot.moon++; if (e.type === 'jets') tot.jets++; if (e.type === 'glass') tot.glass++; } g.events.length = 0; if (i % 60 === 0) for (const t of g.tanks) if (t.alive) { tot.sp += Math.hypot(...t.v); tot.spn++; } }
    tot.ms += Date.now() - c0; tot.len += g.t; tot.n++; if (g.winner >= 0 && !ffa) { tot.win[g.winner === (k & 1) ? 0 : 1]++; const A = g.score[k & 1], B = g.score[1 - (k & 1)]; tot.pa = (tot.pa || 0) + A; tot.pb = (tot.pb || 0) + B; tot.t0 = (tot.t0 || 0) + g.score[0]; tot.t1 = (tot.t1 || 0) + g.score[1]; } for (const t of g.tanks) { tot.shots += t.shots; tot.hits += t.hits; }
  }
  console.log(' wins A/B', tot.win.join('/'), 'points', tot.pa + ':' + tot.pb, 'red:blue', tot.t0 + ':' + tot.t1, 'length', (tot.len / tot.n).toFixed(0) + 's', 'kills/min', (tot.kills / tot.len * 60).toFixed(1), 'unforced', (100 * tot.self / tot.kills).toFixed(0) + '%', 'accuracy', (100 * tot.hits / tot.shots).toFixed(0) + '%', 'moonshots', tot.moon, 'jets', tot.jets, 'glass', tot.glass, 'avg speed', (tot.sp / tot.spn).toFixed(1), JSON.stringify(tot.how), 'cost', (tot.ms / tot.len / 10).toFixed(1) + '% of a core');
}

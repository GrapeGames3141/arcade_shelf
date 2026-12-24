// Solves every room, puts the coin somewhere worth a detour, writes source/25-rooms.js. Run: node make-rooms.js  (needs ./solve, built with gcc -O3 -o solve solve.c)
const fs = require('fs'), { execFileSync } = require('child_process'), C = require('../source/20-core.js'), S = require('./rooms-src.js');
const solve = (rows, less, tips) => execFileSync('./solve', ['9000000', String(less), String(tips)], { input: rows.join('\n') + '\n', maxBuffer: 1e9 }).toString().trim().split('\n');
const F = l => { const g = k => (l.match(new RegExp(k + '=([^ ]+)')) || [])[1]; return { T: +g('T'), lin: +g('lin'), lT: +g('lT') || 0, lt: (g('ltapes') || '').split(','), tapes: (g('tapes') || '').split(','), fewer: g('fewer'), tip: (l.match(/tip=(\S*)/) || [])[1] || '' }; };
const est = T => T + (T < 12 ? 2 : T < 20 ? 3 : 4), out = [], rows = S.map(r => [r.k, r.r || '', r.map].join('|')), res = solve(rows, 1, 13); let bad = 0;
res.forEach((l, q) => {
  const r = S[q]; if (!l.startsWith('T=')) { console.log('NOT SOLVED', r.n, l); bad++; return; } const s = F(l); if (r.k > 1 && s.fewer !== 'no') { console.log('TOO EASY', r.n, s.fewer); bad++; }
  const w = r.map.split('/')[0].length, st = [...r.map.replace(/\//g, '')].indexOf('S'); let best = -1, bs = -1; for (const t of s.tip.split(',').filter(Boolean)) { const [i, T] = t.split(':').map(Number), ex = T - s.T; if (ex < 1) continue; const d = Math.abs(i % w - st % w) + Math.abs((i / w | 0) - (st / w | 0)), sc = Math.min(ex, 6) + d * .35 - Math.max(0, ex - 8); if (sc > bs) { bs = sc; best = i; } }
  let map = r.map; if (best >= 0) { const a = [...map.replace(/\//g, '')]; a[best] = '$'; map = a.join('').match(new RegExp(`.{${w}}`, 'g')).join('/'); } else console.log('no coin spot in', r.n);
  const R = C.parse({ map, round: r.r, k: r.k }); let sol = s.tapes, lin = s.lin, T = s.T; if (!lin && s.lT) { sol = s.lt; lin = 12; T = s.lT; } const e = C.run(R, sol); if (!e.done || e.caught || e.t !== T) { console.log('REPLAY FAILS', r.n, e.t, s.T); bad++; }
  out.push({ f: r.f, n: r.n, k: r.k, map, ...(r.r ? { round: r.r } : {}), best: s.T, est: est(T), sol, lin, note: r.note, after: r.after });
});
// Overtime: the rooms already in the pack stay as they are (found with gen.c); each is replayed again. New finds: add them to BANK by hand.
const bank = require('../source/25-rooms.js').BANK; for (const r of bank) { const e = C.run(C.parse({ map: r.map, round: r.round || '', k: r.k }), r.sol); if (!e.done || e.caught) { console.log('REPLAY FAILS in Overtime', r.map); bad++; } }
bank.sort((a, b) => a.best - b.best);
const js = o => JSON.stringify(o).replace(/"(\w+)":/g, '$1:');
fs.writeFileSync('../source/25-rooms.js', '// Written by tools/make-rooms.js from tools/rooms-src.js: do not edit by hand.\n// best: fewest beats the solver found, est: Grimshaw\'s estimate, sol: one tape per porter, lin: an order they can be recorded in\nconst ROOMS = [\n' + out.map(r => '  ' + js(r)).join(',\n') + '\n];\nconst BANK = [\n' + bank.map(r => '  ' + js(r)).join(',\n') + '\n];\nif (typeof module !== \'undefined\') module.exports = { ROOMS, BANK };\n');
console.log('campaign', out.length, 'overtime', bank.length, 'by floor', [0, 1, 2, 3, 4, 5].map(f => bank.filter(r => r.f === f).length).join(' '), 'problems', bad);
console.log('lengths', out.map(r => r.best).join(' ')); console.log('coins', out.map(r => r.map.includes('$') ? 1 : 0).join(''));

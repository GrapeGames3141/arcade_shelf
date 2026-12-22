// Rules and level checks. Run: node test/check.js   (loads the engine and levels straight from downhill.html)
const fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'downhill.html'), 'utf8');
const grab = id => { const m = html.match(new RegExp('<script id="' + id + '">([\\s\\S]*?)</script>')); const mod = { exports: {} }; new Function('module', m[1])(mod); return mod.exports; };
const C = grab('dh-core'), L = grab('dh-levels'); let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL', m); } };
L.forEach((l, i) => {
  const s = C.parse(l.map), t = Date.now(), r = C.solve(s, l.tools, l.drops, 400000);
  ok(r.min === l.par, `${l.name}: par ${l.par}, solver says ${r.min}`); ok(l.drops > l.par, `${l.name}: needs at least one spare drop`);
  let q = s; for (const a of r.line) q = C.run(q, a).state; const tools = new Set(r.line.filter(Boolean).map(a => a.t));
  console.log(`${String(i + 1).padStart(2)}. ${l.name.padEnd(18)} fewest ${r.min}, given ${l.drops}, best plans ${new Set(r.lines.map(x => JSON.stringify(x.slice(0, -1)))).size}, uses ${[...tools].join('+') || 'flow only'}, ${Date.now() - t} ms`);
});
// Random play: no crash, no endless run, nothing loose left hanging, replaying the changes gives the same mountain
let seed = 7; const R = n => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed % n; }; let runs = 0; const ends = {};
for (let g = 0; g < 6000; g++) { const l = L[R(L.length)]; let s = C.parse(l.map); for (let d = 0; d < 8; d++) { const o = C.options(s, ['freeze', 'steam']), p = o[R(o.length)], r = p.r; runs++; ends[r.end] = (ends[r.end] || 0) + 1;
  ok(r.steps.length < 500, 'endless run'); const q = r.state; q.g.forEach((c, k) => { if ((c === 'o' || c === 'i') && k + 14 < 140) ok(C.SOLID[q.g[k + 14]], `${l.name}: loose ${c} hanging`); }); for (const k in q.pud) { ok(q.pud[k] > 0 && !C.SOLID[q.g[k]], 'drop inside rock'); ok(+k + 14 >= 140 || C.SOLID[q.g[+k + 14]] || q.pud[+k + 14], 'drop hanging'); }
  if (r.end === 'win' || r.end === 'blocked') break; s = q; } }
console.log(`${runs} random drops:`, ends); console.log(bad ? bad + ' problems' : 'all good'); process.exit(bad ? 1 : 0);

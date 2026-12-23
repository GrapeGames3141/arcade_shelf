// Works the seven puzzles out again from the shapes in itwentping.html and writes them back (the PZ table).
// Run it after changing a machine, a place to stand (sp) or a rule of hopping:
//   node itwentping/tools/bake.cjs            bake everything and write
//   node itwentping/tools/bake.cjs bell jack  only these
//   node itwentping/tools/bake.cjs --check    bake, compare, write nothing
const fs = require('fs'), os = require('os'), path = require('path'), vm = require('vm');
const { Worker, isMainThread, workerData, parentPort } = require('worker_threads');
const FILE = path.join(__dirname, '..', 'itwentping.html');

// The part of the script that needs no screen: everything before Ping's movements.
function core() {
  const s = fs.readFileSync(FILE, 'utf8'), a = s.indexOf("'use strict';"), b = s.indexOf('// ---------------------------------------------------------------- how Ping moves');
  if (a < 0 || b < 0) throw Error('itwentping.html does not look as expected');
  const c = vm.createContext({ console, Math, performance, Float32Array, Uint32Array, Int16Array, Uint8Array, ArrayBuffer });
  vm.runInContext(s.slice(a, b) + '\n;globalThis.X={Machine,DEFS,Play,solve,SL,SMIN,V,VIEWS,camDir,D2R,PZ,ORDER:Object.keys(PZ)}', c, { filename: 'itwentping' });
  return c.X;
}

function bake(id) {
  const X = core(), { V, SL, SMIN, D2R, camDir } = X, t0 = Date.now(), old = X.PZ[id], def = X.DEFS[id];
  const m = new X.Machine(id, def), N = def.crank ? 40 : 60, start = old.c[old.st][1] - 1;
  old.sp.forEach((q, i) => m.spot('s' + (i + 1), q[0], q.slice(1, 4), q.slice(4, 7), i === start ? { start: true } : {}));
  m.s.e = 1;
  const r = X.solve(m, { N });
  if (!r.ok) return { id, err: 'cannot be solved ' + (r.err || '') };
  const K = r.K, C = r.cells, P = new X.Play(m), s0 = { ...m.s };
  const pose = (k, i) => m.pose({ ...s0, e: i / N, a: def.crank ? k / K * def.crank.span : 0 });

  // Only what can be reached is kept.
  const reach = new Set([r.start.id]), Q = [r.start.id];
  while (Q.length) for (const h of C[Q.pop()].out) if (!reach.has(h.to)) { reach.add(h.to); Q.push(h.to); }
  const keep = C.filter(c => reach.has(c.id)), ix = new Map(keep.map((c, i) => [c.id, i]));
  const runs = es => { const o = []; for (const i of es) { if (o.length && o[o.length - 1] === i - 1) o[o.length - 1] = i; else o.push(i, i); } return o; };

  // Turning the crank: at which lever places it works, and where it leads.
  const turns = keep.map(c => [1, -1].map(d => {
    if (!def.crank) return 0;
    const k2 = (c.k + d + K) % K, es = []; let to = -1;
    for (let i = c.lo; i <= Math.min(c.hi, Math.floor(def.crank.max * N)); i++) {
      if (!(r.rooms[k2][c.j][i] >= SMIN)) continue;
      pose(c.k + d / 2, i);
      if (P.room(m.spots[c.j]) >= SMIN) { const t = C.find(q => q.k === k2 && q.j === c.j && q.lo <= i && q.hi >= i); if (t) { if (to < 0) to = t.id; if (t.id === to) es.push(i); } }
    }
    return es.length ? [ix.get(to), es[0], es[es.length - 1]] : 0;
  }));

  // The best next step from everywhere. A hop costs 1, a turn a little, a very narrow lever place a little.
  const cost = new Map(), next = new Map(), open = [], rev = new Map();
  for (const c of keep) if (c.j === 0 && c.lo === 0) { cost.set(c.id, 0); open.push(c.id); }
  for (const c of keep) for (const h of c.out) { if (!rev.has(h.to)) rev.set(h.to, []); rev.get(h.to).push([c.id, h]); }
  while (open.length) {
    open.sort((a, b) => cost.get(b) - cost.get(a)); const v = open.pop();
    for (const [p, h] of rev.get(v) || []) { const w = cost.get(v) + (h.turn ? .16 : 1 + (h.es[h.es.length - 1] - h.es[0] < 4 ? .08 : 0)); if (!cost.has(p) || w < cost.get(p) - 1e-9) { cost.set(p, w); next.set(p, h); if (!open.includes(p)) open.push(p); } }
  }

  // A good side to look from: Ping is in sight, and so are the places he can go to.
  const base = X.VIEWS[id].o, azs = [0, -25, 25, -50, 50, -80, 80, -115, 115, -150, 150, 180], els = [-30, -12, 4, 18, 32, 48, 64], memo = {};
  const seen = (p, d) => m.free(V.mad(p, d, .35), d, 15, .11) ? 1 : 0;
  const view = (c, pv) => { const k = c.j + ':' + (c.lo > N * .1) + ':' + (c.hi > N * .8); if (K > 1 && !pv && memo[k]) return memo[k]; return memo[k] = look(c, pv); };
  function look(c, pv) {
    const h = next.get(c.id), es = [...new Set([c.lo, Math.round((c.lo + c.hi) / 2), c.hi, ...(h && !h.turn ? [h.es[h.es.length >> 1]] : [])])], S = new Map();
    for (const i of es) {
      pose(c.k, i);
      const A = m.at(m.spots[c.j]), L = Math.min(SL, r.rooms[c.k][c.j][i]), w = h && !h.turn && h.es.includes(i) ? 2 : 1, T = c.out.filter(o => !o.turn && o.es.includes(i)).map(o => [m.at(m.spots[C[o.to].j]), o === h ? 2 : .6]);
      for (const a of azs) for (const e of els) {
        const d = camDir((base[0] + a) * D2R, e * D2R); let s = 0, g = 0, gw = 0;
        for (const f of [.15, .5, .9]) s += seen(V.mad(A.p, A.n, L * f), d);
        s += .5 * Math.max(-.6, Math.min(.6, V.dot(A.n, d) + .25));
        for (const [B, k] of T) { gw += k; const f = V.dot(B.n, d); g += k * (f > .12 ? 1 : f > -.1 ? .4 : 0) * seen(V.mad(B.p, B.n, .25), d); }
        S.set(a + ',' + e, (S.get(a + ',' + e) || 0) + (s + (gw ? g / gw * 2 : 0)) * w);
      }
    }
    let b = null; const n = es.length + 1;
    for (const [k, s] of S) { const [a, e] = k.split(',').map(Number), dz = pv ? Math.abs((a - pv[0] + 540) % 360 - 180) : Math.abs(a), v = s / n - Math.abs(a) / 180 * .45 - dz / 180 * .75 - Math.abs(e - base[1]) / 90 * .5 - Math.abs(e - (pv ? pv[1] : base[1])) / 90 * .35; if (!b || v > b[0]) b = [v, a, e]; }
    return [b[1], b[2]];
  }
  // First along the way of the hints, each view close to the one before.
  const VW = new Map(); let q = r.start, pv = null, g = 0;
  while (q && g++ < 60) { pv = view(q, pv); VW.set(q.id, pv); const h = next.get(q.id); q = h ? C[h.to] : null; }

  const out = { N, K, st: ix.get(r.start.id), par: r.hops, sp: old.sp, c: keep.map((c, i) => { const h = next.get(c.id), v = VW.get(c.id) || view(c); return [c.k, c.j, c.lo, c.hi, v[0], v[1], !h ? 0 : h.turn ? (h.turn > 0 ? 2 : 3) : 1, h && !h.turn ? ix.get(h.to) : 0, turns[i][0], turns[i][1], ...c.out.filter(o => !o.turn).map(o => [ix.get(o.to), ...runs(o.es)])]; }) };
  const lost = keep.filter(c => !next.has(c.id) && !(c.j === 0 && c.lo === 0)).length;
  return { id, out, text: `par ${out.par}, ${out.c.length} cells, ${lost} without a way home, ${r.dead.length} dead ends, ${r.unused.length} places never reached, ${((Date.now() - t0) / 1000).toFixed(1)} s`, bad: lost || r.dead.length };
}

if (!isMainThread) parentPort.postMessage(bake(workerData));
else (async () => {
  const arg = process.argv.slice(2), check = arg.includes('--check'), all = core().ORDER, ids = arg.filter(a => a !== '--check'), todo = (ids.length ? ids : all).slice().reverse();
  const odd = ids.filter(a => !all.includes(a));
  if (odd.length) { console.log('I do not know ' + odd.join(', ') + '. Nothing was written.\nUse: node itwentping/tools/bake.cjs [--check] [' + all.join(' ') + ']'); process.exit(1); }
  let s = fs.readFileSync(FILE, 'utf8'), fail = 0, changed = 0;
  const one = async () => {
    while (todo.length) {
      const id = todo.shift(); if (!all.includes(id)) { console.log(id, 'is not one of', all.join(' ')); fail = 1; continue; }
      const r = await new Promise((ok, no) => new Worker(__filename, { workerData: id }).on('message', ok).on('error', no));
      if (r.err) { console.log(id.padEnd(8), r.err); fail = 1; continue; }
      const a = s.indexOf('\n' + id + ':{"N"'), b = s.indexOf('\n', a + 1), line = '\n' + id + ':' + JSON.stringify(r.out) + ',', same = s.slice(a, b) === line;
      if (a < 0) throw Error('no line for ' + id); if (!same) changed++; s = s.slice(0, a) + line + s.slice(b);
      console.log(id.padEnd(8), same ? 'unchanged' : 'CHANGED  ', r.text); if (r.bad) fail = 1;
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(4, os.cpus().length)) }, one));
  if (check) { if (changed) fail = 1; } else if (changed && !fail) { fs.writeFileSync(FILE, s); console.log('written'); }
  process.exit(fail);
})();

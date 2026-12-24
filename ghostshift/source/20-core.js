// Ghost Shift rules. No page code in here: Node plays every room through this file.
// One beat: everybody acts at once. An echo repeats what you did, not where you were.
// The night manager may see the porter who is being recorded (live). He must never see an echo.
const CORE = (() => {
  const DX = { U: 0, D: 0, L: -1, R: 1, W: 0 }, DY = { U: -1, D: 1, L: 0, R: 0, W: 0 }, FLIP = { U: 'U', D: 'D', L: 'R', R: 'L', W: 'W' };
  const SIGHT = 6, MAXT = 99;
  // Map letters: # wall, . floor, o furniture, S staff door, s where the reflection starts, a b c plates, A B C gates,
  // L lift, 1 2 3 lift that needs plate a b c, x rotten board, $ tip, p upright piano, q crate, r trolley, R laundry cart (goal),
  // G grand piano (2 cells), D bed (2 x 2), m night manager (first cell of his round).
  const KIND = { p: { n: 'upright', goal: 1 }, q: { n: 'crate' }, r: { n: 'trolley', roll: 1 }, R: { n: 'laundry', roll: 1, goal: 1 }, G: { n: 'grand', goal: 1 }, D: { n: 'bed', goal: 1 } };
  function parse(def) {
    const rows = def.map.split('/'), h = rows.length, w = Math.max(...rows.map(r => r.length)), g = [], R = { ...def, w, h, g, objs: [], plates: [[], [], []], boards: [], gates: [], lifts: [], start: null, rstart: null, tip: null, patrol: null, k: def.k || 2 };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let c = rows[y][x] || ' '; const i = y * w + x;
      if (KIND[c]) { const seen = R.objs.find(o => o.c === c && x >= o.x && x < o.x + o.w && y >= o.y && y < o.y + o.h); if (!seen) { let ow = 1, oh = 1; if (c === 'G') { if (rows[y][x + 1] === 'G') ow = 2; else oh = 2; } if (c === 'D') ow = oh = 2; R.objs.push({ c, kind: KIND[c].n, goal: !!KIND[c].goal, roll: !!KIND[c].roll, x, y, w: ow, h: oh }); } c = '.'; }
      if (c === 'S') { R.start = i; c = '.'; } if (c === 's') { R.rstart = i; c = '.'; } if (c === '$') { R.tip = i; c = '.'; } if (c === 'm') { R.man = i; c = '.'; }
      const pl = 'abc'.indexOf(c); if (pl >= 0) R.plates[pl].push(i); if ('ABC'.includes(c)) R.gates.push({ i, c: 'ABC'.indexOf(c) }); if ('L123'.includes(c)) R.lifts.push({ i, c: '123'.indexOf(c) }); if (c === 'x') R.boards.push(i); g.push(c);
    }
    if (R.man !== undefined && def.round) { // his round as moves, e.g. R4D2; a round that does not come back to its start is walked there and back
      const mv = def.round.replace(/([UDLR])(\d+)/g, (_, d, n) => d.repeat(+n)), cells = [R.man], dirs = []; let x = R.man % w, y = R.man / w | 0; for (const d of mv) { x += DX[d]; y += DY[d]; cells.push(y * w + x); dirs.push(d); }
      if (cells[cells.length - 1] === cells[0]) { cells.pop(); R.patrol = cells.map((c, i) => ({ c, d: dirs[i] })); } else { const back = { U: 'D', D: 'U', L: 'R', R: 'L' }, P = []; for (let i = 0; i < dirs.length; i++) P.push({ c: cells[i], d: dirs[i] }); for (let i = dirs.length; i > 0; i--) P.push({ c: cells[i], d: back[dirs[i - 1]] }); R.patrol = P; }
    }
    R.mirror = R.rstart !== null; R.goals = R.objs.filter(o => o.goal).length; return R;
  }
  // bodies: porter 0, (its reflection), porter 1, (its reflection) ...
  function init(R, n, live = n - 1) { const b = []; for (let i = 0; i < n; i++) { b.push({ i: R.start, who: i, f: 'D' }); if (R.mirror) b.push({ i: R.rstart, who: i, ref: true, f: 'D' }); } return { t: 0, live, b, o: R.objs.map(o => ({ x: o.x, y: o.y, up: false })), holes: [], m: 0, tip: false, caught: null, done: false, open: pressed(R, b, R.objs.map(o => ({ x: o.x, y: o.y, up: false }))) }; }
  const cellsOf = (R, k, x, y) => { const o = R.objs[k], a = []; for (let j = 0; j < o.h; j++) for (let i = 0; i < o.w; i++) a.push((y + j) * R.w + x + i); return a; };
  function pressed(R, b, o) { return R.plates.map(pl => pl.length > 0 && pl.every(c => b.some(p => p.i === c) || o.some((q, k) => !q.up && cellsOf(R, k, q.x, q.y).includes(c)))); }
  function occupancy(R, s) { const O = new Int8Array(R.w * R.h).fill(-1), P = new Uint8Array(R.w * R.h); s.o.forEach((q, k) => { if (!q.up) for (const c of cellsOf(R, k, q.x, q.y)) O[c] = k; }); for (const p of s.b) P[p.i]++; return { O, P }; }
  // what: 0 a person, 1 a load that is not on the ticket, 2 a load on the ticket
  function solid(R, c, open, occ, holes, what) { const g = R.g[c]; if (g === undefined || g === '#' || g === ' ' || g === 'o') return true; if (g === 'x' && holes.includes(c)) return true; const G = 'ABC'.indexOf(g); if (G >= 0) return !open[G] && occ.O[c] < 0 && !occ.P[c]; if (g === 'L') return what < 2; const Lk = '123'.indexOf(g); if (Lk >= 0) return what < 2 || (!open[Lk] && occ.O[c] < 0); return false; }
  function sight(R, s) { // the cells in his lamplight
    if (!R.patrol) return []; const { c, d } = R.patrol[s.m], out = [c], occ = occupancy(R, s); let x = c % R.w, y = c / R.w | 0; for (let n = 0; n < SIGHT; n++) { x += DX[d]; y += DY[d]; if (x < 0 || y < 0 || x >= R.w || y >= R.h) break; const i = y * R.w + x, g = R.g[i]; if ('# oL123'.includes(g) || occ.O[i] >= 0) break; const G = 'ABC'.indexOf(g); if (G >= 0 && !s.open[G] && !occ.P[i]) break; out.push(i); } return out;
  }
  function step(R, s, acts) { // acts: one of U D L R W per porter
    const n = { t: s.t + 1, live: s.live, b: s.b.map(p => ({ ...p, bump: null, push: false })), o: s.o.map(q => ({ ...q, slid: 0 })), holes: s.holes.slice(), m: s.m, tip: s.tip, caught: null, done: false, ev: [] }, occ = occupancy(R, s), W = R.w, open = s.open;
    const dir = n.b.map(p => { const a = acts[p.who] || 'W'; return p.ref ? FLIP[a] : a; }), want = n.b.map((p, i) => p.i + DX[dir[i]] + DY[dir[i]] * W), pushAt = new Map();
    n.b.forEach((p, i) => { if (dir[i] === 'W') return; p.f = dir[i]; const k = occ.O[want[i]]; if (k >= 0) { if (!pushAt.has(k)) pushAt.set(k, {}); const e = pushAt.get(k); (e[dir[i]] = e[dir[i]] || new Set()).add(want[i]); } });
    const moved = new Set(); for (let k = 0; k < n.o.length; k++) {
      const e = pushAt.get(k); if (!e || n.o[k].up) continue; const q = n.o[k], ob = R.objs[k], full = [];
      for (const d of 'UDLR') if (e[d]) { const side = cellsOf(R, k, q.x, q.y).filter(c => { const x = c % W, y = c / W | 0; return d === 'R' ? x === q.x : d === 'L' ? x === q.x + ob.w - 1 : d === 'D' ? y === q.y : y === q.y + ob.h - 1; }); if (side.every(c => e[d].has(c))) full.push(d); else n.ev.push({ k: 'hands', o: k, need: side.length, have: e[d].size, d }); }
      if (full.length !== 1) { if (full.length > 1) n.ev.push({ k: 'tug', o: k }); continue; } const d = full[0], what = ob.goal ? 2 : 1, own = new Set(cellsOf(R, k, q.x, q.y));
      const free = (x, y) => cellsOf(R, k, x, y).every(c => own.has(c) || (!solid(R, c, open, occ, n.holes, what) && occ.O[c] < 0 && !occ.P[c]));
      let x = q.x, y = q.y, m = 0; const path = []; while (free(x + DX[d], y + DY[d])) { x += DX[d]; y += DY[d]; m++; path.push(cellsOf(R, k, x, y)); if (ob.goal && cellsOf(R, k, x, y).every(c => 'L123'.includes(R.g[c]))) break; if (!ob.roll) break; }
      if (!m) { n.ev.push({ k: 'stuck', o: k, d }); continue; } moved.add(k); for (const c of own) occ.O[c] = -1; q.x = x; q.y = y; q.slid = m; q.d = d; const now = cellsOf(R, k, x, y); for (const c of now) occ.O[c] = k; n.ev.push({ k: ob.roll ? 'roll' : 'push', o: k, d, m, hands: e[d].size });
      if (ob.roll && m) { const c = (y + DY[d]) * W + x + DX[d]; if (occ.P[c]) n.ev.push({ k: 'caughtcart', o: k, c }); }
      for (const c of new Set([...own, ...path.flat()])) if (R.g[c] === 'x' && !now.includes(c) && !occ.P[c] && !n.holes.includes(c)) { n.holes.push(c); n.ev.push({ k: 'crack', c }); }
      if (ob.goal && now.every(c => 'L123'.includes(R.g[c]))) { q.up = true; for (const c of now) occ.O[c] = -1; n.ev.push({ k: 'deliver', o: k, c: now[0] }); }
    }
    n.b.forEach((p, i) => { if (dir[i] === 'W') return; const c = want[i]; if (solid(R, c, open, occ, n.holes, 0) || occ.O[c] >= 0) { p.bump = dir[i]; return; } p.i = c; for (const e of pushAt.values()) if (e[dir[i]] && e[dir[i]].has(c)) p.push = true; });
    for (const c of R.boards) if (occ.P[c] && !n.holes.includes(c) && !n.b.some(p => p.i === c) && !n.o.some((q, k) => !q.up && cellsOf(R, k, q.x, q.y).includes(c))) { n.holes.push(c); n.ev.push({ k: 'crack', c }); }
    n.open = pressed(R, n.b, n.o); n.open.forEach((v, i) => { if (v !== open[i]) n.ev.push({ k: v ? 'open' : 'shut', c: i }); });
    if (R.patrol) { const nx = R.patrol[(s.m + 1) % R.patrol.length], o2 = occupancy(R, n), G = 'ABC'.indexOf(R.g[nx.c]); if (o2.O[nx.c] < 0 && !(G >= 0 && !open[G] && !occ.P[nx.c])) n.m = (s.m + 1) % R.patrol.length; else n.ev.push({ k: 'held' }); const v = sight(R, n), seen = n.b.map((p, i) => v.includes(p.i) ? i : -1).filter(i => i >= 0), bad = seen.filter(i => n.b[i].who !== s.live); if (bad.length) { n.caught = bad; n.ev.push({ k: 'caught', who: bad }); } else if (seen.length) n.ev.push({ k: 'seen', who: seen[0] }); }
    if (R.tip !== null && !n.tip && n.b.some(p => p.i === R.tip)) { n.tip = true; n.ev.push({ k: 'tip' }); }
    n.done = n.o.every((q, k) => q.up || !R.objs[k].goal); if (n.done) n.ev.push({ k: 'done' }); return n;
  }
  const actAt = (tape, t) => tape[t] || 'W';
  function run(R, tapes, stop, live) { let s = init(R, tapes.length, live); const T = Math.max(...tapes.map(t => t.length)); for (let t = 0; t < T; t++) { s = step(R, s, tapes.map(tp => actAt(tp, t))); if (s.caught || (s.done && stop !== false)) break; } return s; }
  const key = (s) => s.b.map(p => p.i).join(',') + '|' + s.o.map(q => q.up ? 'u' : q.x + '.' + q.y).join(',') + '|' + s.holes.slice().sort((a, b) => a - b).join('.') + '|' + s.m + '|' + (s.caught ? 'C' : '') + (s.done ? 'D' : '') + '|' + s.open.map(Number).join('');
  return { parse, init, step, run, sight, cellsOf, occupancy, solid, key, actAt, DX, DY, FLIP, SIGHT, MAXT, KIND };
})();
if (typeof module !== 'undefined') module.exports = CORE;

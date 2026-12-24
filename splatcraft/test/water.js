/* Lakes and rivers without holes: open space under the water line that has water beside it must have water in it, unless it is a real cave.
   node test/rules.js test/water.js [seeds, comma separated] */
const seeds = (process.argv[3] || '1337,42,7,3,99').split(','); let bad = 0;
for (const sd of seeds) {
  const G_ = makeGen(+sd), C = new Map(), col = (x, z) => { const k = x + ',' + z; let c = C.get(k); if (!c) C.set(k, c = G_.column(x, z)); return c; }, o = G_.mkInfo(); let wet = 0, dry = 0, n = 0; const ex = [];
  for (let k = 0; k < 9000 && n < 90; k++) {
    const x = Math.floor((h01(k, 1, +sd) - .5) * 160), z = Math.floor((h01(k, 2, +sd) - .5) * 160); let lo = 99, hi = -99; for (const [a, b] of [[0, 0], [8, 0], [0, 8], [8, 8], [4, 4]]) { G_.surface(x * 8 + a, z * 8 + b, o); if (o.h < lo) lo = o.h; if (o.h > hi) hi = o.h; } if (lo > -1.2 || hi < 1) continue; n++;
    const c = col(x, z), at = (X, y, Z) => { const e = col(X >> 3, Z >> 3), i = (y - YMIN) * 64 + (Z & 7) * 8 + (X & 7); return [e.W[i], e.S[((y - YMIN) * 2 + 1) * 256 + (((Z & 7) * 2 + 1) * 16) + (X & 7) * 2 + 1] < 128]; };
    for (let y = -14; y < 0; y++) for (let q = 0; q < 64; q++) { const X = x * 8 + (q & 7), Z = z * 8 + (q >> 3), [w, open] = at(X, y, Z); if (w) { wet++; continue; } if (!open) continue; if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => at(X + a, y, Z + b)[0])) { dry++; if (ex.length < 4) ex.push([X, y, Z]); } }
  }
  console.log('world', sd, 'shore columns', n, 'water cells', wet, 'dry holes beside water', dry, JSON.stringify(ex)); if (dry > wet * .002) bad++;
}
console.log(bad ? 'FAIL' : 'PASS');

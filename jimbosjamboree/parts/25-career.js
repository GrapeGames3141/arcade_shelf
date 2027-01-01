// The series: four races, prize money, Jimbo's shelf, repairs, and rivals who go shopping too. No page calls.
const CUP = [
  { id: 'hay', o: {}, env: 'gold', n: 'THE BACK FORTY', sub: 'Early morning. Tall hay. Nobody asked the farmer.' },
  { id: 'yard', o: {}, env: 'noon', n: 'PICK-N-PRAY SALVAGE', sub: 'High noon. Hot scrap. There is a bus. Go through it.' },
  { id: 'hay', o: { rev: 1, wet: 1 }, env: 'storm', n: 'THE BACK FORTY, BACKWARDS', sub: 'It rained. The arrows got turned around. So did Jimbo.' },
  { id: 'yard', o: { rev: 1, night: 1 }, env: 'night', n: 'SALVAGE AFTER DARK', sub: 'Last race. Barrel fires, floodlights, no insurance.' }
];
let CAR = null;
const HITPAY = 15;
const CR = {
  start(who, diff) { CAR = { v: 2, who, diff, race: 0, cash: 90, kit: DEFKIT(), dmg: { eng: 0, tir: 0, frm: 0, exh: 0 }, tape: {}, own: { eng: ['stock'], tire: ['stock'], frame: ['stock'], exh: ['stock'], seat: ['stock'], odd: ['none'] }, q: {}, pts: {}, riv: {}, seed: Math.random() * 1e9 | 0, last: null, hist: [], shelf: [], bin: 2, wins: 0 }; for (const r of RACERS) { CAR.pts[r.id] = 0; if (r.id !== who) CAR.riv[r.id] = { kit: DEFKIT(), cash: 30, dmg: 0 }; } CR.stock(); CR.save(); return CAR; },
  save() { SAVE.set('cup', CAR); }, load() { const c = SAVE.get('cup', null); if (c && c.v === 2 && c.race < CUP.length && RACERS.some((r) => r.id === c.who)) { CAR = c; return c; } return null; }, clear() { SAVE.del('cup'); },
  rng() { return rng((CAR.seed ^ (CAR.race + 1) * 7919) >>> 0); },
  // what is on the shelf this time: a mix you can and cannot afford, never something you already have
  stock() { const R = CR.rng(), all = []; for (const s of SLOTS) for (const k in PARTS[s]) if (PARTS[s][k].p > 0 && !CAR.own[s].includes(k)) all.push([s, k, PARTS[s][k].p]); const L = [], pick = (f) => { const c = R.shuffle(all.filter((a) => f(a) && !L.some((b) => b[0] === a[0] && b[1] === a[1]) && L.filter((b) => b[0] === a[0]).length < 2)); if (c.length) L.push(c[0]); }, m = Math.max(90, CAR.cash); pick((a) => a[2] <= m); pick((a) => a[2] <= m); pick((a) => a[2] <= m * 1.25 && a[2] > m * .4); pick((a) => a[2] > m * .7 && a[2] <= m * 2); pick((a) => a[2] > 250); pick(() => true); while (L.length < 6 && L.length < all.length) pick(() => true); CAR.shelf = L.map(([s, k]) => ({ s, k, p: Math.round(PARTS[s][k].p * R.r(.88, 1.10) / 5) * 5 })); CAR.bin = 2; },
  buy(i) { const it = CAR.shelf[i]; if (!it || it.sold) return 'gone'; if (CAR.cash < it.p) return 'poor'; CAR.cash -= it.p; it.sold = 1; CAR.own[it.s].push(it.k); CR.fit(it.s, it.k); CR.save(); return 'ok'; },
  fit(s, k) { if (!CAR.own[s].includes(k)) return false; CAR.kit[s] = k; CR.save(); return true; },
  kit() { const k = { ...CAR.kit, q: {}, loose: {} }; for (const s of SLOTS) { const q = CAR.q[s + ':' + k[s]]; if (q) { k.q[s] = q.q; if (q.loose) k.loose[s] = 1; } } if (!Object.keys(k.loose).length) delete k.loose; return k; },
  // reach into the "ran when parked" bin
  dig() { const price = 45; if (CAR.bin <= 0) return { r: 'gone' }; if (CAR.cash < price) return { r: 'poor' }; const R = rng((CAR.seed ^ CAR.race * 977 ^ CAR.bin * 31337) >>> 0), all = []; for (const s of SLOTS) for (const k in PARTS[s]) if (PARTS[s][k].p > 0 && !CAR.own[s].includes(k)) all.push([s, k]); if (!all.length) return { r: 'gone' }; CAR.cash -= price; CAR.bin--; const w = all.map(([s, k]) => 1 / Math.pow(PARTS[s][k].p, .55)); let t = w.reduce((a, b) => a + b, 0) * R(), i = 0; while ((t -= w[i]) > 0 && i < all.length - 1) i++; const [s, k] = all[i], u = R(), q = u < .34 ? { q: .93, loose: R() < .75 } : u < .74 ? { q: 1 } : { q: 1.09 }; CAR.own[s].push(k); if (q.q !== 1 || q.loose) CAR.q[s + ':' + k] = q; CR.fit(s, k); CR.save(); return { r: 'ok', s, k, q }; },
  mendCost(k) { const d = CAR.dmg[k]; return d < .03 ? 0 : Math.max(5, Math.round(d * 95 * MEND[k] / 5) * 5); },
  mend(k) { const c = CR.mendCost(k); if (!c) return 'fine'; if (CAR.cash < c) return 'poor'; CAR.cash -= c; CAR.dmg[k] = 0; delete CAR.tape[k]; CR.save(); return 'ok'; },
  tape(k) { if (CAR.dmg[k] < .03 || CAR.tape[k]) return 'fine'; if (CAR.cash < TAPE$) return 'poor'; CAR.cash -= TAPE$; CAR.tape[k] = 1; CR.save(); return 'ok'; },
  // the eight on the grid: leaders start at the back
  grid() { const L = RACERS.map((rc) => rc.id === CAR.who ? { rc, you: true, kit: CR.kit(), dmg: { ...CAR.dmg }, tape: { ...CAR.tape } } : { rc, kit: { ...CAR.riv[rc.id].kit }, dmg: { eng: CAR.riv[rc.id].dmg * .5, tir: CAR.riv[rc.id].dmg * .5, frm: CAR.riv[rc.id].dmg, exh: 0 } }); const R = CR.rng(); if (!CAR.race) { const o = R.shuffle(L.filter((l) => !l.you)); o.splice(5, 0, L.find((l) => l.you)); return o; } return L.sort((a, b) => CAR.pts[a.rc.id] - CAR.pts[b.rc.id] || (a.rc.id < b.rc.id ? -1 : 1)); },
  // after the flag: money, points, wear, and the rivals' own shopping
  finish(res) {
    const D = DIFFS[CAR.diff], me = res.find((r) => r.you), sum = { place: me.place, lines: [], total: 0, res: res.map((r) => ({ id: r.id, place: r.place, time: r.time, pts: POINTS[r.place - 1] })) }, add = (n, v) => { v = Math.round(v); if (v > 0) { sum.lines.push([n, v]); sum.total += v; } };
    add('PRIZE MONEY', PRIZE[me.place - 1] * D.cash); add(`HITS LANDED (${me.hits})`, me.hits * HITPAY); add('HAY YOU CUT', Math.min(40, me.cut / 260)); const dt = SYS.reduce((a, k) => a + me.m.dmg[k] - CAR.dmg[k], 0); if (dt < .22) add('BARELY A SCRATCH', 30); if (me.place > 6 && CAR.diff !== 'hard') add('JIMBO FELT BAD', 60);
    for (const r of res) CAR.pts[r.id] += POINTS[r.place - 1]; if (me.place === 1) CAR.wins++; CAR.cash += sum.total; for (const k of SYS) CAR.dmg[k] = clamp(me.m.dmg[k] + (CAR.tape[k] ? .05 : 0), 0, 1); CAR.tape = {}; for (const k of SYS) if (CAR.dmg[k] > D.keep) { CAR.dmg[k] = D.keep; sum.ham = 1; } // the worst of it gets hammered straight for free
    for (const s of SLOTS) if (CAR.kit[s] !== me.m.kit[s]) { const lost = CAR.kit[s]; CAR.own[s] = CAR.own[s].filter((k) => k !== lost); delete CAR.q[s + ':' + lost]; CAR.kit[s] = me.m.kit[s]; sum.lost = PARTS[s][lost].n; }
    const R = CR.rng(); for (const r of res) { const v = CAR.riv[r.id]; if (!v) continue; v.dmg = clamp((r.m.dmg.frm + r.m.dmg.eng) * .25, 0, .3); v.cash += PRIZE[r.place - 1] * (CAR.diff === 'easy' ? .55 : CAR.diff === 'hard' ? 1.1 : .75) + 45; for (let i = 0; i < 6; i++) { const s = R.pick(SLOTS), k = R.pick(Object.keys(PARTS[s])), p = PARTS[s][k].p, have = PARTS[s][v.kit[s]].p; if (p > have && p - have * .5 <= v.cash) { v.cash -= p - have * .5; v.kit[s] = k; } } }
    CAR.last = sum; CAR.hist.push(me.place); CAR.race++; if (CAR.race < CUP.length) CR.stock(); CR.save(); return sum;
  },
  table() { return RACERS.map((r) => ({ r, pts: CAR.pts[r.id], you: r.id === CAR.who })).sort((a, b) => b.pts - a.pts || (a.you ? -1 : b.you ? 1 : 0)); }
};
// bars on the shop screen, 0..1
function bars(kit, tr, dmg, tape) { const s = statsOf(kit, tr, dmg, tape), f = (v, a, b) => clamp((v - a) / (b - a), .04, 1); return { SPEED: f(s.V, 12, 23), PULL: f(s.A, 4.2, 11.5), GRIP: f(s.grip * (1 + s.wing * .08), .7, 1.5), FIELD: f(s.mud, .75, 1.75), TOUGH: f(s.tough, .7, 2.1), COOL: f(s.cool, .5, 2.0) }; }

// Thousands of bouts without a page. node test/bots.cjs [bouts] [foe|all] [level|all]
const fs = require('fs'), path = require('path');
eval(fs.readFileSync(path.join(__dirname, '../parts/10-core.js'), 'utf8'));
const C = globalThis.KNCore, N = +(process.argv[2] || 800);

// o.aim(b, r, seen) -> height wanted, asked again once his lid is readable (seen = 'high' | 'low' | 'open' | null)
// o.sd: release error in m. o.react: s to read the lid. o.wrong: chance of misreading it. o.lidP, o.lidSd, o.lidAt, o.read
function player(o) {
  return () => {
    let p = null, pass = 0;
    return (b, r) => {
      const mul = b.level.sink;
      if (b.pass !== pass) { pass = b.pass; p = { to: o.aim(b, r, null) + r.n() * o.sd, lock: o.lockT ? o.lockT(r) : 1.05, seen: null, lidT: r() < o.lidP ? b.F.lead + (o.lidAt || 0.18) + r.n() * o.lidSd : -1, react: (o.react || 9) * r.r(0.8, 1.35), hold: false }; p.start = Math.min(b.T0 - 0.35, C.holdFor(Math.min(2.4, p.to), mul) + p.lock); }
      if (!p.seen && b.stanceOn && b.T <= b.level.stanceT - p.react) { p.seen = r() < (o.wrong || 0) ? r.pick(['high', 'low', 'open']) : b.stance; const z = o.aim(b, r, p.seen); if (z != null) p.to = z + r.n() * o.sd; }
      const h = C.heightAt(b.you.a), out = { hold: b.T <= p.start && h > p.to && p.to < 2.8, lid: null };
      if (p.lidT > 0 && !p.done && b.T <= p.lidT) { p.done = true; let pos = 'high';
        if (o.read) { const see = (d) => { const hs = d.hist, i = hs.length - 1 - 15; return i >= 0 ? hs[i] + r.n() * 0.12 : 3; }; let t = see(b.foe); if (b.foe2) { const u = see(b.foe2); t = b.ai.quitT > b.T + 0.25 ? (b.act === 'foe2' ? u : t) : r() < 0.5 ? t : u; } pos = t < 1.06 ? 'low' : 'high'; }
        out.lid = pos; }
      return out;
    };
  };
}
// Someone new, reacting rather than predicting: starts lowering early, lets go late, taps when the ring looks closed.
function reactor(o) {
  return () => { let p = null, pass = 0; return (b, r) => {
    const ring = (b.level.ring == null ? 0.19 : b.level.ring) + b.F.lead;
    if (b.pass !== pass) { pass = b.pass; p = { start: b.T0 - r.r(0.3, 1.3), to: b.F.aimAt.high, over: r.r(...o.over), react: r.r(...o.react), lidT: r() < o.lidP ? ring - r.r(...o.tap) : -9, seen: null, t: 0 }; }
    if (!p.seen && b.stanceOn) { p.t += 1 / 120; if (p.t > p.react) { p.seen = r() < o.wrong ? r.pick(['high', 'low', 'open']) : b.stance; if (p.seen === 'high') { p.to = b.F.aimAt.low; p.over = r.r(...o.over); p.done = 0; } } }
    const h = C.heightAt(b.you.a); let hold = false;
    if (b.T <= p.start && !p.done) { if (h > p.to) hold = true; else if (p.over > 0) { p.over -= 1 / 120; hold = true; } else p.done = 1; }
    const out = { hold, lid: null }; if (!p.tapped && b.T <= p.lidT) { p.tapped = 1; const a = b.act === 'foe2' ? b.foe2 : b.foe; out.lid = C.tipOf(b, a) < 1.03 && r() < o.low ? 'low' : 'high'; }
    return out; }; };
}
const smart = (b, r, s) => s == null ? b.F.aimAt.high : s === 'high' ? b.F.aimAt.low : b.foe.w >= 60 && s === 'open' ? b.F.aimAt.low : b.F.aimAt.high;
const once = (f) => (b, r, s) => s == null ? f(b, r) : null;
const mid = { kevin: 1.14, dot: 1.13, penny: 1.0, tandem: 1.14 };
const H = { sd: 0.10, lidP: 0.9, lidSd: 0.085, read: true }, G = { sd: 0.06, lidP: 0.96, lidSd: 0.05, read: true };
const BOTS = {
  'new player':      reactor({ over: [0.12, 0.38], react: [0.5, 1.1], tap: [0.08, 0.32], wrong: 0.3, lidP: 0.85, low: 0.4 }),
  'after a few':     reactor({ over: [0.06, 0.24], react: [0.35, 0.8], tap: [0.02, 0.22], wrong: 0.15, lidP: 0.92, low: 0.75 }),
  'first-timer':     player({ aim: once((b, r) => r.r(0.4, 1.9)), sd: 0.2, lockT: (r) => r.r(0.1, 2), lidP: 0.6, lidSd: 0.16, lidAt: 0.25 }),
  'learner':         player({ aim: smart, react: 0.55, wrong: 0.3, sd: 0.16, lidP: 0.8, lidSd: 0.12, read: true }),
  'human, reads lid': player({ ...H, aim: smart, react: 0.38, wrong: 0.08 }),
  'good human':      player({ ...G, aim: smart, react: 0.30, wrong: 0.03 }),
  'human, random aim': player({ ...H, aim: once((b, r) => r() < 0.5 ? b.F.aimAt.high : b.F.aimAt.low), lockT: (r) => r.r(0.12, 0.9) }),
  'always high':     player({ ...H, aim: once((b) => b.F.aimAt.high), lockT: (r) => r.r(0.12, 0.9) }),
  'always middle':   player({ ...H, aim: once((b) => mid[b.foeId]), lockT: (r) => r.r(0.12, 0.9) }),
  'always low':      player({ ...H, aim: once((b) => b.F.aimAt.low), lockT: (r) => r.r(0.12, 0.9) }),
  'lid always high': player({ ...H, aim: smart, react: 0.38, wrong: 0.08, read: false }),
  'reads, never lid': player({ ...H, aim: smart, react: 0.38, wrong: 0.08, lidP: 0 }),
  'lid only':        player({ ...H, aim: once(() => 3) }),
  'masher':          () => { let h = false, n = 0; return (b, r) => { if (--n < 0) { n = 12 + r() * 50; h = !h; } return { hold: h, lid: r() < 0.016 ? (r() < 0.7 ? 'high' : 'low') : null }; }; }
};
function bout(mk, level, foe, seed) {
  const b = C.create({ level, foe, seed }), r = C.rng(seed * 7 + 3), f = mk(); let g = 0;
  while (!(b.result && b.after > 0.1) && g++ < 120 * 260) C.step(b, 1 / 120, b.phase === 'ride' ? f(b, r) : {});
  return b;
}
const some = process.env.BOTS && process.env.BOTS.split(',');
const pickF = process.argv[3] && process.argv[3] !== 'all' ? [process.argv[3]] : Object.keys(C.FOES), pickL = process.argv[4] && process.argv[4] !== 'all' ? [process.argv[4]] : ['easy', 'normal', 'hard'];
for (const foe of pickF) {
  console.log('\n' + foe + '   win% (draw%) passes CLANGs   ' + pickL.join(' | '));
  for (const k in BOTS) if (!some || some.includes(k)) console.log('  ' + k.padEnd(18) + pickL.map((lv) => {
    let w = 0, d = 0, p = 0, c = 0, stuck = 0, v = 0, h = 0; const miss = {};
    for (let i = 0; i < N; i++) { const b = bout(BOTS[k], lv, foe, i + 1); if (!b.result) stuck++; w += b.result === 'win'; v += b.you.down === 'vault'; for (const e of b.log) { h++; miss[e.foe.split(':')[0]] = (miss[e.foe.split(':')[0]] || 0) + 1; } d += b.result === 'draw'; p += b.pass; c += b.you.clangs; }
    if (process.env.WHY) console.log('    ', k, lv, 'dug into the road', (100 * v / N).toFixed(0) + '%', 'his swings:', Object.entries(miss).map(([a, n]) => a + ' ' + (100 * n / h).toFixed(0) + '%').join(', '));
    return `${(100 * w / N).toFixed(0).padStart(4)} (${(100 * d / N).toFixed(0).padStart(2)}) ${(p / N).toFixed(1)} ${(c / N).toFixed(1)}${stuck ? ' STUCK' + stuck : ''}`; }).join('  |'));
}

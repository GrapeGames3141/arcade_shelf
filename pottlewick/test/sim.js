// Checks the maps and plays whole games with stand-in players. Usage: node test/sim.js [games]
const fs = require('fs'), path = require('path');
const built = path.join(__dirname, '..', 'pottlewick.html');
let src;
if (fs.existsSync(built) && !process.argv.includes('--parts')) src = fs.readFileSync(built, 'utf8').match(/<script id="pw-core">([\s\S]*?)<\/script>/)[1];
else src = fs.readFileSync(path.join(__dirname, '..', 'parts', '20-core.js'), 'utf8');
(0, eval)(src);
const C = globalThis.PWCore, N = +process.argv[2] || 200;

function checkMap(k) {
  const g = C.newGame(k), L = g.L, bad = [];
  L.map.forEach((r, i) => { if (r.length !== g.w) bad.push('row ' + i + ' has ' + r.length); });
  g.hasKey = true;
  const reach = (x, y) => C.route(g, g.home.x, g.home.y, (a, b) => a === x && b === y, (a, b) => (a === x && b === y) ? 1 : (C.solidHero(g, a, b) && C.at(g, a, b) !== 'L') ? Infinity : 1);
  for (const i of g.items) if (!reach(i.x, i.y)) bad.push(i.type + ' at ' + i.x + ',' + i.y + ' unreachable');
  for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) if ('.,WPCRNL'.includes(C.at(g, x, y)) && !reach(x, y)) bad.push(C.at(g, x, y) + ' square ' + x + ',' + y + ' unreachable');
  g.hasKey = false;
  const key = g.items.find(i => i.type === 'key');
  if (key && !C.route(g, 0, 0, (a, b) => a === key.x && b === key.y, (a, b) => C.solidHero(g, a, b) ? Infinity : 1)) bad.push('key is behind a gate');
  let steps = 0;
  L.patrol.forEach((p, i) => {
    if (C.solidMan(g, p[0], p[1])) bad.push('patrol point ' + i + ' is solid (' + C.at(g, p[0], p[1]) + ')');
    const q = L.patrol[(i + 1) % L.patrol.length];
    const r = C.route(g, p[0], p[1], (a, b) => a === q[0] && b === q[1], (a, b) => C.solidMan(g, a, b) ? Infinity : 1);
    if (!r) bad.push('patrol leg ' + i + ' has no route'); else { steps += r.length; for (const c of r) if (C.at(g, c[0], c[1]) === 'L') bad.push('patrol leg ' + i + ' uses a locked gate'); }
  });
  console.log(k, g.w + 'x' + g.h, 'apples', g.applesNeeded, 'patrol lap', steps, 'squares', (steps / L.walk).toFixed(0) + 's', bad.length ? 'PROBLEMS: ' + bad.join('; ') : 'ok');
  return bad.length;
}

// A stand-in player: looks every `think` seconds, keeps away from Mr. Pottlewick with some care, sometimes careless.
function play(k, seed, skill) {
  const g = C.newGame(k, seed), r = C.rngFrom(seed * 31 + 5);
  let think = 0; const dt = 1 / 30; let t = 0;
  let careless = 0;
  while (g.phase !== 'win' && g.phase !== 'over' && t < 400) {
    t += dt; think -= dt;
    for (const e of g.events) if (e.type === 'riddle') C.answerRiddle(g, r() < 0.7);
    g.events.length = 0;
    if (think <= 0 && g.phase === 'play' && !g.hero.moving) {
      think = skill.think * (0.6 + r() * 0.8);
      careless = r() < skill.careless ? 1 : 0;
      const h = g.hero, m = C.near(g.man), see = careless ? [] : C.sight(g), gd = {};
      for (const s of see) gd[s] = 40;
      const danger = (x, y) => {
        if (careless) return 0;
        let d = gd[[x, y]] || 0; const q = Math.abs(m.x - x) + Math.abs(m.y - y);
        if (q <= skill.fear) d += (skill.fear + 1 - q) * 14;
        if (g.cat) { const c = C.near(g.cat), qc = Math.max(Math.abs(c.x - x), Math.abs(c.y - y)); if (qc <= 1) d += 5; if (g.cat.mode === 'awake' && qc <= 3) d += 30; }
        if (C.at(g, x, y) === ',') d += 4;
        return d;
      };
      const cost = goal => (x, y) => (goal(x, y)) ? 1 + danger(x, y) : (C.solidHero(g, x, y) && !(C.at(g, x, y) === 'L' && g.hasKey)) ? Infinity : 1 + danger(x, y) + (C.isHide(g, x, y) ? 0.5 : 0);
      let targets = [];
      for (const i of g.items) if (!i.got) targets.push([i.x, i.y]);
      if (!g.scarf) targets.push([g.snowman.x, g.snowman.y]);
      if (g.robin && !g.robin.done && skill.robin) targets.push([g.robin.x, g.robin.y]);
      if (C.ready(g)) targets = [[0, 0]];
      const isT = (x, y) => targets.some(q => q[0] === x && q[1] === y);
      let p = C.route(g, h.x, h.y, isT, cost(isT));
      const chased = g.man.mode === 'chase' || (g.cat && g.cat.mode === 'awake');
      const dn = p && p[0] ? danger(p[0][0], p[0][1]) : 99;
      if (!careless && (chased || dn > 20)) {
        if (C.heroHidden(g)) p = null;
        else { const isH = (x, y) => C.isHide(g, x, y) || C.at(g, x, y) === 'G'; p = C.route(g, h.x, h.y, isH, cost(isH)) || p; }
      }
      if (p && p.length) { const n = p[0]; C.swipe(g, [n[0] - h.x, n[1] - h.y], false); if (p.length > 1 && !chased) { h.path = null; } }
    }
    C.update(g, dt);
  }
  return g;
}

let fail = 0;
for (const k of Object.keys(C.LEVELS)) fail += checkMap(k);
if (fail) process.exit(1);
const SK = {
  careful: { think: 0.12, careless: 0.02, fear: 3, robin: true },
  child: { think: 0.4, careless: 0.18, fear: 2, robin: true },
  wild: { think: 0.3, careless: 0.6, fear: 1, robin: false }
};
for (const k of Object.keys(C.LEVELS)) for (const s of Object.keys(SK)) {
  let win = 0, ts = [], c = 0, st = 0, why = {};
  for (let i = 1; i <= N; i++) { const g = play(k, i, SK[s]); if (g.phase === 'win') { win++; ts.push(g.time); st += C.stars(g).total; } else { const w = g.why || 'stuck'; why[w] = (why[w] || 0) + 1; } c += g.caught; }
  ts.sort((a, b) => a - b);
  console.log(k.padEnd(7), s.padEnd(8), 'wins', (100 * win / N).toFixed(0) + '%', 'time', ts.length ? ts[0].toFixed(0) + '/' + ts[ts.length >> 1].toFixed(0) + '/' + ts[ts.length - 1].toFixed(0) : '-', 'caught/game', (c / N).toFixed(2), 'stars', win ? (st / win).toFixed(2) : '-', JSON.stringify(why));
}

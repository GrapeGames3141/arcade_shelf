/* Makes hundreds of puzzles for every level and checks each one:
   right answers, one solution where there must be one, and no broken wording.
   Run:  node test/check-puzzles.js [runs per level] [first level] [last level]          */
const path = require('path'), root = path.join(__dirname, '..');
global.window = global;
/* Hints can be small page elements, so a stand-in collects their words. */
global.document = { createElement: () => ({ text: '', style: {}, setAttribute() {}, append(...k) { this.text += ' ' + k.map(x => (x && x.text) || x).join(' '); } }) };
require(path.join(root, 'js/core/util.js'));
require(path.join(root, 'js/core/registry.js'));
require(path.join(root, 'js/quests/mine-cart-division.js'));

const runs = +process.argv[2] || 200, from = +process.argv[3] || 1, to = +process.argv[4] || 50;
const broken = /undefined|NaN|null|\[object|Infinity/;
let bad = 0, made = 0;
const fail = (...m) => { if (bad++ < 30) console.log('FAIL', ...m); };
const text = x => (x && x.text !== undefined ? x.text : String(x));

for (const quest of BQ.quests) for (let level = from; level <= Math.min(to, quest.levels.length); level++) {
  const L = quest.levels[level - 1], kinds = new Set(), seen = new Set(), t = Date.now();
  const heavy = String(L.make).includes('burnt') || JSON.stringify((Array.isArray(L.make) ? L.make : [L.make]).map(String)).includes('burn');
  const n = heavy ? Math.min(runs, 25) : runs;
  let slow = 0;
  if (!L.unlock) fail(level, 'level has no block to unlock');
  for (let run = 0; run < n; run++) {
    const rng = BQ.rng(level * 100003 + run), earlier = [];
    for (let i = 0; i < L.problems; i++) {
      const t0 = Date.now();
      let p;
      try { p = quest.generate(level, i, rng, earlier); } catch (e) { fail(level, i, 'generator failed:', e.message); continue; }
      slow = Math.max(slow, Date.now() - t0);
      kinds.add(p.kind + (p.mode ? '.' + p.mode : '') + (p.type ? '.' + p.type : '') + (p.job ? '.' + p.job : '') + (p.estimate ? '.estimate' : ''));
      if (earlier.some(e => JSON.stringify(e) === JSON.stringify(p))) fail(level, 'repeat in one run', JSON.stringify(p));
      earlier.push(p); made++; seen.add(JSON.stringify(p));
      quest.check(p).forEach(m => fail(level, i, m, JSON.stringify(p)));
      if (L.explainAt === i) {
        let e;
        try { e = quest.explain(level, p, rng); } catch (x) { fail(level, 'explain crashed', x.message, JSON.stringify(p)); continue; }
        const words = JSON.stringify(e);
        if (!e || e.options.filter(o => o.right).length !== 1) fail(level, 'Explain It needs exactly one right reason');
        if (broken.test(words)) fail(level, 'broken Explain It words', words);
        if (new Set(e.options.map(o => o.text)).size !== 3) fail(level, 'Explain It repeats an option', words);
        if (run === 0) console.log('   ', e.ask, '\n       +', e.options.find(o => o.right).text);
      }
      /* Read every prompt, hint and slip message of the long-division steps. */
      if (p.kind === 'long' || p.kind === 'fix') {
        const T = quest._test, w = T.workOut(p.n, p.d), steps = T.stepsFor(w, p.estimate);
        steps.forEach((s, k) => {
          const x = s.round, h = T.hintsFor(s, w, k === steps.length - 1, () => {});
          const words = [T.promptFor(s, w), h.nudge, h.bigger, text(h.show.text)];
          const want = { divide: x.q, multiply: x.m, subtract: x.r }[s.type];
          if (want !== undefined) for (const v of new Set([want + 1, want - 1, want + 10, x.p + x.m, x.q + p.d, want + p.d])) if (v >= 0 && v !== want && (s.type !== 'divide' || v < 10)) words.push(T.slip(s, w, v));
          words.forEach(m => { if (!m || broken.test(text(m))) fail(level, s.type, 'broken words:', text(m), JSON.stringify(p)); });
        });
      }
    }
  }
  console.log(`level ${String(level).padStart(2)} ${L.biome.padEnd(6)} ${L.title.padEnd(26)} ${String(seen.size).padStart(4)} different from ${n} runs, ${Date.now() - t} ms, slowest ${slow} ms  [${[...kinds].join(' ')}]`);
}
console.log(bad ? `${bad} problems found` : `All ${made} puzzles are sound.`);
process.exit(bad ? 1 : 0);

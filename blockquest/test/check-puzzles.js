/* Makes hundreds of puzzles for every level and checks each one.
   Run:  node test/check-puzzles.js [how many per slot]                      */
const path = require('path'), root = path.join(__dirname, '..');
global.window = global;
/* Hints can be small page elements, so a stand-in collects their words. */
global.document = { createElement: () => ({ text: '', style: {}, setAttribute() {}, append(...k) { this.text += ' ' + k.map(x => x.text || x).join(' '); } }) };
require(path.join(root, 'js/core/util.js'));
require(path.join(root, 'js/core/registry.js'));
require(path.join(root, 'js/quests/mine-cart-division.js'));

const runs = +process.argv[2] || 300;
let bad = 0, made = 0;
const fail = (...m) => { if (bad++ < 20) console.log('FAIL', ...m); };

for (const quest of BQ.quests) for (let level = 1; level <= quest.levels.length; level++) {
  const seen = new Set(), n = level === 9 ? Math.min(runs, 40) : runs, t = Date.now(); let slow = 0;
  for (let run = 0; run < n; run++) {
    const rng = BQ.rng(level * 100003 + run), earlier = [];
    for (let i = 0; i < quest.levels[level - 1].problems; i++) {
      const t0 = Date.now(), p = quest.generate(level, i, rng, earlier);
      slow = Math.max(slow, Date.now() - t0);
      if (earlier.some(e => JSON.stringify(e) === JSON.stringify(p))) fail(level, 'repeat in one run', JSON.stringify(p));
      earlier.push(p); made++; seen.add(JSON.stringify(p));
      quest.check(p).forEach(m => fail(level, m, JSON.stringify(p)));
      if (quest.levels[level - 1].explainAt === i) {
        const e = quest.explain(level, p, rng), text = JSON.stringify(e);
        if (e.options.filter(o => o.right).length !== 1) fail(level, 'needs one right reason');
        if (/undefined|NaN|null/.test(text)) fail(level, 'broken words', text);
        if (run === 0) console.log('   ', e.ask, '\n       +', e.options.find(o => o.right).text);
      }
      /* Read every prompt, hint and wrong-answer message for this pile. */
      if (p.kind === 'long') {
        const T = quest._test, w = T.workOut(p.n, p.d), k0 = w.rounds.length - 1;
        w.rounds.forEach((round, k) => ['start', 'divide', 'multiply', 'subtract', 'bring'].forEach(type => {
          if (type === 'start' && (k || !w.start) || type === 'bring' && k === k0 || !round.q && (type === 'multiply' || type === 'subtract')) return;
          const s = { type, k, round }, h = T.hintsFor(s, w, type === 'subtract' && k === k0, () => {});
          const show = h.show.text.text || h.show.text, want = { divide: round.q, multiply: round.m, subtract: round.r }[type];
          const words = [T.promptFor(s, w), h.nudge, h.bigger, show];
          if (want !== undefined) for (const v of new Set([want + 1, want - 1, want + 10, round.p + round.m, round.q + p.d, want + p.d])) if (v >= 0 && v !== want && (type !== 'divide' || v < 10)) words.push(T.slip(s, w, v));
          words.forEach(x => { if (!x || /undefined|NaN|null|\[object/.test(x)) fail(level, type, 'broken words', x, JSON.stringify(p)); });
        }));
      }
    }
  }
  console.log(`level ${level}: ${seen.size} different puzzles from ${n} runs, ${Date.now() - t} ms, slowest ${slow} ms`);
}
console.log(bad ? `${bad} problems found` : `All ${made} puzzles are sound.`);
process.exit(bad ? 1 : 0);

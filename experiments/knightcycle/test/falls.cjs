// Ways to come off a bike against each opponent. node test/falls.cjs [tall|wide]
const path = require('path'), { chromium } = require(process.env.PW || '/home/claude/.npm-global/lib/node_modules/playwright');
const n = process.argv[2] || 'tall', [w, h] = n === 'wide' ? [844, 390] : [390, 664];
(async () => {
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const p = await (await br.newContext({ viewport: { width: w, height: h } })).newPage(); let bad = 0; p.on('pageerror', e => { bad++; console.log('ERR', e.message, (e.stack || '').split('\n')[1]); });
  await p.goto('file://' + path.join(__dirname, '../knightcycle.html')); await p.waitForTimeout(300);
  for (const foe of ['kevin', 'dot', 'penny', 'tandem']) for (const kind of ['vaultLate', 'you', 'clang']) {
    const r = await p.evaluate(([foe, k]) => { KN.manual(); KN.level = 'normal'; KN.start({ seed: 5, quick: true, foe }); const b = KN.b; b.ai.guard = false; b.ai.feint = false; b.ai.aim = 1.64; b.ai.start = KNCore.holdFor(1.64, b.F.sink) + 0.6 + b.F.lead; if (b.ai.aims) { b.ai.aims = [1.64, 0.5]; b.ai.win = 0; b.ai.agree = false; }
      let g = 0; const go = (f) => { while (!f() && g++ < 2400) { KN.run(1 / 60); if (g % 2) KN.render(); } }; window.go = go;
      if (k === 'vaultLate') { go(() => b.T < 2.55); KN.inp.hold = true; go(() => b.result); } else if (k === 'you') { b.you.w = 92; go(() => b.result); } else { b.foe.w = 94; go(() => b.T < 0.2 + b.F.lead); KN.inp.lid = 'high'; go(() => b.result); }
      KN.inp.hold = false; return b.result + ' ' + b.you.down + '/' + b.foe.down + ' ' + JSON.stringify(b.log); }, [foe, kind]);
    for (let i = 0; i < 4; i++) { await p.evaluate((d) => { const e = KN.b.after + d; let g = 0; while (KN.b.after < e && g++ < 500) { KN.run(1 / 60); KN.render(); } }, [0.35, 0.6, 0.9, 1.9][i]); await p.screenshot({ path: path.join(__dirname, `../shots/f-${n}-${foe}-${kind}-${i}.png`) }); }
    console.log(foe.padEnd(7), kind.padEnd(10), r);
  } console.log(n, 'errors', bad); await br.close();
})();

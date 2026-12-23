// A bout's key moments for one opponent. node test/shot.cjs kevin|dot|penny|tandem [phone|small|side|desk]
const path = require('path'), { chromium } = require(process.env.PW || '/home/claude/.npm-global/lib/node_modules/playwright');
const SIZES = { phone: [390, 664, 1], small: [360, 560, 1], side: [844, 390, 1], desk: [1280, 720, 1] };
const foe = process.argv[2] || 'kevin', names = process.argv[3] ? process.argv[3].split(',') : ['phone', 'side'];
(async () => {
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  for (const n of names) {
    const [w, h, d] = SIZES[n], p = await (await br.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: d, hasTouch: n !== 'desk', isMobile: n !== 'desk' })).newPage(); let bad = 0;
    p.on('pageerror', e => { bad++; console.log(n, 'ERR', e.message, (e.stack || '').split('\n')[1]); });
    await p.goto('file://' + path.join(__dirname, '../knightcycle.html')); await p.waitForTimeout(300);
    let k = 0; const shot = async () => { await p.evaluate(() => KN.render()); await p.screenshot({ path: path.join(__dirname, `../shots/${foe}-${n}-${String(k++).padStart(2, '0')}.png`) }); };
    await p.evaluate((f) => { KN.manual(); KN.choose(f); KN.run(0.3); window.until = (f, cap) => { let g = 0; while (!f() && g++ < (cap || 1500)) { KN.run(1 / 60); if (g % 3 === 0) KN.render(); } }; window.lower = (to) => { KN.inp.hold = true; until(() => KNCore.heightAt(KN.b.you.a) < to); KN.inp.hold = false; }; }, foe); await shot();
    await p.evaluate((f) => { KN.level = 'normal'; KN.start({ seed: 21, foe: f }); KN.run(1.1); }, foe); await shot();
    // pass 1: his lid is high, you go low, both hit
    await p.evaluate(() => { const b = KN.b; until(() => KN.intro <= 0); b.stance = b.ai.stance = 'high'; b.ai.guard = false; if (b.ai.quitT) { b.ai.win = 0; b.ai.agree = false; b.ai.quitT = 0.9; } until(() => b.T < 2.4); KN.inp.hold = true; until(() => b.T < 1.55); }); await shot();
    await p.evaluate(() => { const b = KN.b; lower(b.F.aimAt.low + 0.08); until(() => b.T < 0.62); }); await shot();
    await p.evaluate(() => { const b = KN.b; until(() => b.T < 0.19 + b.F.lead); KN.inp.lid = 'high'; until(() => b.phase !== 'ride'); KN.run(0.16); }); await shot();
    // pass 2: into the middle, and his swing lands
    await p.evaluate(() => { const b = KN.b; until(() => b.pass === 2 && b.phase === 'ride'); b.stance = b.ai.stance = 'low'; b.ai.guard = false; if (b.ai.quitT) { b.ai.win = 1; b.ai.agree = false; } until(() => b.T < 2.6); lower({ dot: 1.13, penny: 1.0 }[b.foeId] || 1.7); until(() => b.T < 0.45); }); await shot();
    await p.evaluate(() => { const b = KN.b; until(() => b.phase !== 'ride'); KN.run(0.2); }); await shot();
    await p.evaluate(() => { KN.run(1.6); }); await shot();
    // pass 3: he goes
    await p.evaluate(() => { const b = KN.b; until(() => b.pass === 3 && b.phase === 'ride'); b.stance = b.ai.stance = 'high'; b.ai.guard = false; b.foe.w = 88; b.you.w = 10; b.ai.aim = 2.3; until(() => b.T < 2.6); lower(b.F.aimAt.low + 0.08); until(() => b.T < 0.19 + b.F.lead); KN.inp.lid = 'high'; until(() => b.phase !== 'ride'); });
    for (const s of [0.9, 0.5, 0.5, 0.7, 1.0, 1.4]) { await p.evaluate((s) => { for (let i = 0; i < s * 60; i++) { KN.run(1 / 60); KN.render(); } }, s); await shot(); }
    await p.evaluate(() => until(() => document.getElementById('news').classList.contains('on'), 900)); await p.waitForTimeout(700); await shot();
    console.log(foe, n, 'errors', bad, await p.evaluate(() => JSON.stringify({ r: KN.b.result, log: KN.b.log.map(l => l.you + '/' + l.foe), next: document.getElementById('next').hidden ? null : document.getElementById('next').textContent }))); await p.close();
  }
  await br.close();
})();

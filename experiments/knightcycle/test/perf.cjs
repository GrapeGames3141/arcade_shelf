// How long one frame takes to draw (software canvas here, so only compare sizes and changes). node test/perf.cjs
const path = require('path'), { chromium } = require(process.env.PW || '/home/claude/.npm-global/lib/node_modules/playwright');
(async () => {
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  for (const [n, w, h, d] of [['phone', 390, 664, 1], ['phone@2', 390, 664, 2], ['side', 844, 390, 1], ['side@2', 844, 390, 2], ['desk', 1280, 720, 1]]) {
    const p = await (await br.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: d })).newPage(); await p.goto('file://' + path.join(__dirname, '../knightcycle.html')); await p.waitForTimeout(400);
    const r = await p.evaluate(() => { KN.manual(); KN.start({ seed: 2, quick: true }); const px = () => SC.ctx.getImageData(1, 1, 1, 1); const time = (N, f) => { const t = performance.now(); for (let i = 0; i < N; i++) f(); px(); return ((performance.now() - t) / N).toFixed(1); }; KN.run(1); const js = (() => { const t = performance.now(); for (let i = 0; i < 20; i++) KN.render(); return ((performance.now() - t) / 20).toFixed(1); })(); px();
      const split = time(20, () => { KN.run(1 / 60); KN.render(); }); while (KN.b.T > 0.7) KN.run(1 / 60); const near = time(12, () => KN.render()); const V = SC.V; const parts = { world: time(12, () => SC.world(0, 1, { rowdy: 0 }, 0, V.W)), lawn: time(12, () => SC.nearLawn(0, 0, V.W)), sky: time(12, () => SC.ctx.drawImage(SC.baked.sky, 0, 0, V.W, V.H)) }; return JSON.stringify({ js, split, near, parts, dpr: V.dpr, S: V.S | 0 }); });
    console.log(n.padEnd(8), r); await p.close();
  } await br.close();
})();

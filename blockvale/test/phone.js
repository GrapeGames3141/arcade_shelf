const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.goto('http://127.0.0.1:' + (process.env.BV_PORT || 8790) + '/blockvale/blockvale.html?test&play&seed=4242&mode=survival', { waitUntil: 'load' });
  await pg.waitForFunction(() => window.BV && BV.G.ready && !BV.G.loading, null, { timeout: 60000 });
  const out = (process.argv[2] || '/tmp');
  await pg.evaluate(() => { const { P, I, B, setB } = BV; BV.G.spawnT = 1e9; const x0 = Math.floor(P.x), y0 = Math.floor(P.y), z0 = Math.floor(P.z);
    for (let x = -10; x < 10; x++) for (let z = -30; z < 6; z++) { for (let y = 0; y < 12; y++) setB(x0 + x, y0 + y, z0 + z, 0); setB(x0 + x, y0 - 1, z0 + z, x === 0 || x === 1 ? B.road : B.grass); }
    P.inv.fill(null); BV.give(I.fuel, 8, true); BV.placeEnt('car', { x: x0, y: y0 - 1, z: z0 - 3, n: [0, 1, 0] }); BV.mount(BV.WORLD.ents[0]); P.pitch = -0.15; });
  await pg.waitForTimeout(1500); await pg.screenshot({ path: out + '/phone-car.png' });
  for (const cat of ['tools', 'build', 'farm', 'move', 'fun']) { await pg.evaluate(c => { BV.G.craftCat = c; BV.openPanel('craft', { bench: true }); }, cat); await pg.waitForTimeout(250); await pg.screenshot({ path: out + '/phone-' + cat + '.png' }); }
  console.log('ERR', errs); await b.close();
})();

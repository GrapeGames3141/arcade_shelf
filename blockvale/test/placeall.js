const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
  const pg = await b.newPage({ viewport: { width: 1000, height: 640 } });
  const errs = []; pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await pg.goto('http://127.0.0.1:' + (process.env.BV_PORT || 8790) + '/blockvale/blockvale.html?test&play&seed=4242&mode=survival', { waitUntil: 'load' });
  await pg.waitForFunction(() => window.BV && BV.G.ready && !BV.G.loading, null, { timeout: 60000 });
  const r = await pg.evaluate(() => {
    const { P, I, B, ITEMS, BL, give, setB, getB, useItem } = BV; const bad = []; let ok = 0;
    BV.G.spawnT = 1e9; BV.MOBS.length = 0; const x0 = Math.floor(P.x) - 12, y0 = Math.floor(P.y), z0 = Math.floor(P.z) - 14;
    for (let x = -2; x < 30; x++) for (let z = -2; z < 20; z++) { for (let y = 0; y < 10; y++) setB(x0 + x, y0 + y, z0 + z, 0); setB(x0 + x, y0 - 1, z0 + z, B.stone); }
    const items = BV.ITEMS.filter(it => it && (it.block || it.plant));
    items.forEach((it, k) => {
      const x = x0 + (k % 14) * 2, z = z0 + Math.floor(k / 14) * 2; P.inv.fill(null); P.inv[0] = { id: it.id, n: 2 }; P.sel = 0;
      const floor = it.plant || it.key === 'farmland' ? B.farmland : it.key === 'sapling' ? B.grass : B.stone; setB(x, y0 - 1, z, floor);
      P.x = x + 0.5; P.z = z + 3.5; P.y = y0; P.yaw = 0;
      const res = useItem({ x, y: y0 - 1, z, n: [0, 1, 0], id: floor, t: 2 });
      const got = getB(x, y0, z), want = it.plant || it.block;
      if (!res || (got !== want && !(it.key === 'road' && got === B.road2))) bad.push(it.key + ' -> ' + (got ? BL[got].key : 'nothing') + (res ? '' : ' (refused)'));
      else ok++;
      if (P.inv[0] && P.inv[0].n !== 1) bad.push(it.key + ' not used up');
    });
    P.x = x0 + 13; P.z = z0 + 24; P.y = y0 + 6; P.fly = true; P.yaw = 0; P.pitch = -0.45;
    return { tried: items.length, ok, bad };
  });
  await pg.waitForTimeout(2500); await pg.screenshot({ path: (process.argv[2] || '/tmp') + '/gallery.png' });
  console.log(JSON.stringify(r, null, 1), '\nERR', errs); await b.close();
})();

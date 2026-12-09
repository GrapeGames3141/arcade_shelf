const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
  const pg = await b.newPage({ viewport: { width: 900, height: 640 } });
  const errs = []; pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await pg.goto('http://127.0.0.1:' + (process.env.BV_PORT || 8790) + '/blockvale/blockvale.html?test&play&seed=4242&mode=survival', { waitUntil: 'load' });
  await pg.waitForFunction(() => window.BV && BV.G.ready && !BV.G.loading, null, { timeout: 60000 });
  const r = await pg.evaluate(() => {
    const { P, I, B, ITEMS, RECIPES, give, setB } = BV; const bad = []; let ok = 0;
    BV.G.spawnT = 1e9; BV.MOBS.length = 0; const x0 = Math.floor(P.x), y0 = Math.floor(P.y), z0 = Math.floor(P.z);
    const count = id => P.inv.filter(s => s && s.id === id).reduce((a, s) => a + s.n, 0);
    const station = st => { for (const [x, z] of [[-2, 0], [0, -2]]) setB(x0 + x, y0, z0 + z, 0); if (st === 'bench') setB(x0 - 2, y0, z0, B.bench); if (st === 'factory') setB(x0, y0, z0 - 2, B.assembler); };
    // 1) every recipe, through the real book, with exactly its ingredients
    RECIPES.forEach((r, i) => {
      P.inv.fill(null); for (const [ids, c] of r.ins) give(ids[0], c, true); station(r.st);
      BV.G.craftCat = r.cat; BV.openPanel('craft'); const btn = document.querySelector(`[data-r="${i}"]`);
      if (!btn) { bad.push('no button: ' + ITEMS[r.out].key); BV.closePanel(); return; }
      if (btn.classList.contains('no')) bad.push('shown as unavailable: ' + ITEMS[r.out].key);
      btn.click(); const n = count(r.out); BV.closePanel();
      if (n < r.n) bad.push('did not make ' + ITEMS[r.out].key + ' (' + n + ')'); else ok++;
      if (r.back) for (const [k, c] of r.back) if (count(I[k]) < c) bad.push('no ' + k + ' back from ' + ITEMS[r.out].key);
      const left = P.inv.filter(s => s && s.id !== r.out && !(r.back || []).some(([k]) => I[k] === s.id)); if (left.length) bad.push('leftovers after ' + ITEMS[r.out].key + ': ' + left.map(s => ITEMS[s.id].key).join(','));
    });
    // 2) stations are enforced
    const rb = RECIPES.findIndex(r => r.st === 'bench'), rf = RECIPES.findIndex(r => r.st === 'factory'); station('none');
    for (const i of [rb, rf]) { const r = RECIPES[i]; P.inv.fill(null); for (const [ids, c] of r.ins) give(ids[0], c, true); BV.G.craftCat = r.cat; BV.openPanel('craft'); document.querySelector(`[data-r="${i}"]`).click(); BV.closePanel(); if (count(r.out)) bad.push('made ' + ITEMS[r.out].key + ' with no station'); }
    // 3) a full bag keeps the ingredients
    P.inv.fill(null); for (let i = 0; i < 32; i++) P.inv[i] = { id: I.flint, n: 64 }; P.inv[31] = { id: B.log, n: 2 }; P.inv[30] = { id: I.feather, n: 64 }; BV.G.craftCat = 'materials'; BV.openPanel('craft');
    const ip = RECIPES.findIndex(r => ITEMS[r.out].key === 'planks'); document.querySelector(`[data-r="${ip}"]`).click(); BV.closePanel();
    if (count(B.log) !== 2) bad.push('full bag ate the log');
    // 4) tool history shows exactly one next step per line
    P.inv.fill(null); give(I.pick2, 1); BV.G.craftCat = 'tools'; BV.openPanel('craft'); const nexts = [...document.querySelectorAll('.era span.next')].map(e => e.textContent); BV.closePanel();
    return { recipes: RECIPES.length, ok, bad, nexts };
  });
  console.log(JSON.stringify(r, null, 1), '\nERR', errs); await b.close();
})();

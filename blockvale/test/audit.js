const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
  const pg = await b.newPage({ viewport: { width: 600, height: 400 } });
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.goto('http://127.0.0.1:' + (process.env.BV_PORT || 8790) + '/blockvale/blockvale.html?test', { waitUntil: 'load' });
  await pg.waitForFunction(() => window.BV);
  const r = await pg.evaluate(() => {
    const { ITEMS, I, B, BLOCKS, RECIPES, SMELT, MOB } = BV; const have = new Set(), why = {};
    const add = (id, w) => { if (id && !have.has(id)) { have.add(id); why[id] = w; return true; } return false; };
    // natural blocks you can mine (worldgen), and what they drop
    const natural = 'grass dirt stone cobble sand clay log leaves birch pine pine_leaves coal_ore copper_ore iron_ore gold_ore glow_ore snow ice spine flower_red flower_yellow flower_blue tallgrass berrybush water'.split(' ');
    for (const k of natural) { const bd = BLOCKS[B[k]]; if (bd.dropId) add(bd.dropId, 'mine ' + k); }
    for (const k of ['sapling', 'apple', 'fibre', 'seeds', 'carrot', 'potato', 'cotton_seeds', 'berries', 'snowball']) add(I[k], 'gather');
    for (const k in MOB) for (const [d] of MOB[k].drops) add(I[d], 'mob ' + k);
    add(I.egg, 'hens'); add(I.milk_bucket, 'cow+bucket?'); add(I.water_bucket, 'bucket?'); add(I.wheat, 'crop'); add(I.cotton, 'crop'); add(B.snowblock, 'mine'); add(B.glass, '?');
    have.delete(I.milk_bucket); have.delete(I.water_bucket); have.delete(B.glass);
    let ch = true; while (ch) { ch = false;
      for (const [a, o] of SMELT) if (have.has(a) && add(o, 'smelt ' + ITEMS[a].key)) ch = true;
      for (const rc of RECIPES) if (rc.ins.every(([ids]) => ids.some(i => have.has(i))) && add(rc.out, 'craft')) ch = true;
      if (have.has(I.bucket)) { if (add(I.milk_bucket, 'milk')) ch = true; if (add(I.water_bucket, 'scoop')) ch = true; } }
    const missing = ITEMS.filter(it => it && !have.has(it.id)).map(it => it.key);
    const noTile = ITEMS.filter(it => it && (it.tile === undefined || it.tile === null)).map(it => it.key);
    const noUse = ITEMS.filter(it => it && !it.block && !it.food && !it.tool && !it.ent && !it.plant && !it.glider && !RECIPES.some(rc => rc.ins.some(([ids]) => ids.includes(it.id))) && !SMELT.has(it.id) && !it.fuel).map(it => it.key);
    return { total: ITEMS.filter(Boolean).length, missing, noTile, noUse };
  });
  console.log(JSON.stringify(r, null, 1), errs); await b.close();
})();

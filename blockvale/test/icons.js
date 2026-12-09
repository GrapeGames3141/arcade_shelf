const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
  const pg = await b.newPage({ viewport: { width: 1100, height: 1400 } });
  await pg.goto('http://127.0.0.1:' + (process.env.BV_PORT || 8790) + '/blockvale/blockvale.html?test', { waitUntil: 'load' });
  await pg.waitForFunction(() => window.BV);
  // a labelled sheet of every item's icon, the way the bag shows it
  await pg.evaluate(() => { const d = document.createElement('div'); d.style.cssText = 'position:fixed;inset:0;background:#f6efe2;z-index:99999;display:grid;grid-template-columns:repeat(10,1fr);gap:4px;padding:6px;font:10px sans-serif;overflow:auto';
    for (const it of BV.ITEMS) if (it) d.innerHTML += `<div style="text-align:center"><img src="${BV.iconURL(it.id)}" style="width:40px;height:40px;image-rendering:pixelated;background:#e8dcc4;border-radius:6px"><br>${it.name}</div>`; document.body.appendChild(d); });
  await pg.waitForTimeout(500); await pg.screenshot({ path: (process.argv[2] || '/tmp') + '/icons.png', fullPage: false }); await b.close();
})();

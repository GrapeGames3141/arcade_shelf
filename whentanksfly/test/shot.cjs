// Headless screenshots. usage: node test/shot.cjs <plan.json|-> [w] [h] [query]
// plan: [{js, shot}] ; js runs in the page with WTF in scope
let pw; try { pw = require('playwright'); } catch (e) { pw = require('/home/claude/.npm-global/lib/node_modules/playwright'); }
const fs = require('fs'), path = require('path');
(async () => {
  const [, , plan, w = '960', h = '540', q = ''] = process.argv, steps = JSON.parse(plan === '-' ? fs.readFileSync(0, 'utf8') : fs.readFileSync(plan, 'utf8'));
  const b = await pw.chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: +w, height: +h }, hasTouch: /touch/.test(q), deviceScaleFactor: +(process.env.DPR || 1) }); p.on('console', m => console.log('[' + m.type() + ']', m.text().slice(0, 700))); p.on('pageerror', e => console.log('PAGEERROR', e.message));
  const t0 = Date.now(); await p.goto('file://' + path.resolve(__dirname, '..', 'whentanksfly.html') + '?test&' + q); await p.waitForFunction('window.WTF&&WTF.ready||document.getElementById("err")', null, { timeout: 280000 }); const er = await p.evaluate('document.getElementById("err")?.textContent'); if (er) console.log('ERR', er); console.log('loaded', Date.now() - t0 + 'ms');
  for (const s of steps) { const t = Date.now(); if (s.js) { const r = await p.evaluate(s.js); if (r !== undefined && r !== null) console.log(typeof r === 'string' ? r : JSON.stringify(r)); } if (s.shot) { await p.screenshot({ path: s.shot, timeout: 120000 }); } console.log(' step', Date.now() - t + 'ms', s.shot || ''); }
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });

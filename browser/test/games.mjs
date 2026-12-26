// Every game under the play layer: does it start without new errors, does the pause really stop it, does it go on again? And has its link home the name of the app?
// node browser/test/games.mjs [part/of] [name,name...]    Four parts at once take about two minutes.
import { chromium, shelf, LAYER, ARGS, serveGame, config, address, pack, versionOf } from './shell.mjs';
import { NAME } from './sites.mjs';
const [part, of] = (process.argv[2] || '1/1').split('/').map(Number), only = (process.argv[3] || '').split(',').filter(Boolean);
const games = shelf.games.filter(g => g.p && (!only.length || only.includes(g.id))).filter((_, i) => i % of === part - 1);
const browser = await chromium.launch({ args: ARGS });
const NOISE = /navigator\.vibrate|ERR_FAILED|404|net::|favicon|AudioContext|GPU stall|GL Driver|Service ?Worker|ERR_BLOCKED|ERR_TUNNEL|ERR_NAME|ERR_INTERNET|WebSocket connection|Failed to load resource|CORS/i;
const sizes = page => page.evaluate(() => [...document.querySelectorAll('canvas')].map(c => c.width * c.height).sort((a, b) => b - a)[0] || 0);
let bad = 0; const out = [];
async function open(game, layered) {
  const context = await browser.newContext({ viewport: { width: 412, height: 823 }, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  const missing = [], errors = []; await serveGame(context, game, missing);
  await context.route(/^https:\/\/(?!thearcadeshelf\.com)/, r => r.abort());
  if (layered) await context.addInitScript(config(game, { sharp: 'sharp' }) + LAYER);
  const page = await context.newPage();
  page.on('pageerror', e => errors.push(e.message.split('\n')[0])); page.on('console', m => { if (m.type() === 'error' && !NOISE.test(m.text())) errors.push(m.text().split('\n')[0].slice(0, 160)); }); page.on('dialog', d => d.dismiss().catch(() => {}));
  await page.goto(address(game), { waitUntil: 'load', timeout: 45000 }); await page.waitForTimeout(1300);
  return { context, page, errors, missing };
}
for (const game of games) {
  const r = { id: game.id }, t = Date.now();
  try {
    if (versionOf(pack(game)) !== game.v) throw new Error('the pack does not have the version it says');
    const { context, page, errors, missing } = await open(game, true);
    const state = () => page.evaluate(() => window.__shelfPlay && window.__shelfPlay.state());
    const check = async () => {
    // Slash & Burn starts again with a lighter picture on a slow computer, or when the graphics reset. Check again after that.
    let s0, s1, loads = 0, seen; page.on('framenavigated', f => { if (f === page.mainFrame()) loads++; });
    for (let round = 0; round < 4 && loads !== seen; round++) {
    if (round) { await page.waitForLoadState('load'); await page.waitForTimeout(1300); } seen = loads;
    s0 = await state(); if (!s0) throw new Error('no play layer');
    const home = await page.evaluate(() => [...document.querySelectorAll('#arcade-home,[data-arcade-home]')].map(e => e.textContent).join(' ')); r.home = home.toLowerCase().includes(NAME.toLowerCase()); if (/arcade\s+shelf/i.test(home)) throw new Error('the link home still leads to the website: ' + home.replace(/\s+/g, ' ').slice(0, 120));
    await page.waitForTimeout(500); s1 = await state(); if (!s1) continue; r.moves = s1.frames > s0.frames;
    await page.evaluate(() => window.__shelfPlay.menu()); await page.waitForTimeout(150); const p0 = await state(); await page.waitForTimeout(500); const p1 = await state(); if (!p0 || !p1) continue;
    r.stops = p1.open && p1.paused && p1.frames === p0.frames;
    await page.keyboard.press('Escape'); let p2; for (let i = 0; i < 25; i++) { await page.waitForTimeout(250); p2 = await state(); if (p2 && !p2.paused && (!r.moves || p2.frames > p1.frames)) break; } if (!p2) continue;
    r.goes = !p2.paused && (!r.moves || p2.frames > p1.frames); if (!r.stops) r.why = [p0, p1].map(x => [x.open, x.paused, x.frames]); else delete r.why;
    }
    const big = await sizes(page);
    await page.evaluate(() => { window.__shelfPlay.menu(); }); await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter'); await page.keyboard.press('Escape');
    await page.waitForTimeout(700); const s3 = await state(), small = await sizes(page); r.fast = s3.sharp; r.px = big ? +(small / big).toFixed(2) : 0; r.shown = s3.shown;
    r.errors = [...new Set(errors)]; r.missing = [...new Set(missing.map(u => new URL(u).pathname))].filter(p => !/^\/(sw\.js|site\.webmanifest|favicon|icon-|apple-touch)/.test(p));
    };
    // A game may load itself anew while it starts. Then the page is gone in the middle of a question, and all questions are asked again.
    for (let tries = 1; ; tries++) try { await check(); break; } catch (e) { if (tries > 4 || !/context was destroyed|because of a navigation/i.test(e.message)) throw e; await page.waitForLoadState('load'); await page.waitForTimeout(1500); }
    await context.close();
    if (r.errors.length) { const plain = await open(game, false); const known = new Set(plain.errors); await plain.context.close(); r.errors = r.errors.filter(e => !known.has(e)); }
  } catch (e) { r.failed = e.message.split('\n')[0]; }
  r.ms = Date.now() - t; const ok = !r.failed && r.stops && r.goes && !r.errors.length && !r.missing.length; if (!ok) bad++;
  out.push(r); console.log(ok ? 'ok  ' : 'BAD ', JSON.stringify(r));
}
await browser.close();
console.log(`part ${part}/${of}: ${out.length} games, ${bad} bad, ${out.filter(r => r.moves).length} moving, ${out.filter(r => r.px && r.px < .95).length} lower their picture at once, ${out.filter(r => r.home).length} with the name of the app on their link home`);
process.exit(bad ? 1 : 0);

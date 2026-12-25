// The library screen with a stand-in app: downloads, playing, coming back, offline, updates, kid mode, web games, keys.
// node browser/test/library.mjs        about 40 seconds
import assert from 'node:assert/strict';
import { chromium, ARGS, FakeApp, shelf } from './shell.mjs';
const browser = await chromium.launch({ args: ARGS });
const small = [...shelf.games].filter(g => g.z).sort((a, b) => a.z - b.z), names = (...ids) => ids;
const tests = {
  async 'first start, play, leave and go on'(open) {
    const app = await open({ slow: 150 }), p = app.page;
    assert.equal(await p.locator('#device b').textContent(), 'Tap a game to play.');
    assert.equal(await p.locator('.chip').first().textContent(), 'All games' + shelf.games.length);
    await p.fill('#search', 'floppy'); assert.equal(await p.locator('.card').count(), 1);
    await p.keyboard.press('Enter'); assert.equal(await p.evaluate(() => document.activeElement.dataset.id), 'floppybird', 'Enter goes to the first result'); assert.equal(app.log.filter(m => m.cmd === 'get' && m.id !== '_app').length, 0, 'and does not start it yet');
    await p.click('.card'); await p.waitForSelector('.load'); assert.match(await p.locator('.load').textContent(), /Starting/);
    await p.waitForFunction(() => !document.querySelector('.load')); for (let i = 0; !app.game && i < 40; i++) await p.waitForTimeout(100);
    const game = app.game; await game.waitForFunction(() => window.__shelfPlay && document.readyState === 'complete'); assert.equal(game.url(), 'https://thearcadeshelf.com/floppybird/floppybird');
    assert.ok(await game.evaluate(() => !!window.__shelf && !document.body.innerHTML.includes('copied without permission')), 'the copy protection accepts the app');
    await game.evaluate(() => { window.mark = 7; localStorage.setItem('mine', 'yes'); window.__shelfPlay.menu(); });
    for (let i = 0; i < 5; i++) await game.keyboard.press('ArrowDown'); await game.keyboard.press('Enter'); await p.waitForTimeout(300);
    assert.equal(app.log.at(-1).cmd, 'leave'); assert.ok(await game.evaluate(() => window.__shelfPlay.state().paused), 'the game sleeps');
    await p.fill('#search', ''); assert.equal(await p.locator('.over').textContent(), 'STILL OPEN'); await p.click('.go'); await p.waitForTimeout(300);
    assert.equal(app.game, game); assert.equal(await game.evaluate(() => window.mark), 7); assert.ok(!(await game.evaluate(() => window.__shelfPlay.state().paused)), 'and goes on where it was');
    assert.deepEqual(app.lib.recent, ['floppybird']);
  },
  async 'get everything, then work without internet, then update one game'(open) {
    const app = await open({}), p = app.page; await p.click('#device .soft'); await p.waitForFunction(() => /All 117 games|All \d+ games/.test(document.querySelector('#device').textContent), null, { timeout: 30000 });
    const real = shelf.games.filter(g => g.v); assert.equal(Object.keys(app.have).filter(k => k !== '_app').length, real.length);
    assert.equal(app.log.filter(m => m.cmd === 'get' && m.id !== '_app').length, real.length, 'one request per game');
    assert.ok(app.log.filter(m => m.cmd === 'keep').length >= 6, 'fonts and libraries from other sites are kept too');
    // the same device a day later: no internet at first, then a changed game
    const again = await open({ have: { ...app.have }, lib: app.lib, last: app.last, net: false }), q = again.page;
    await q.waitForSelector('.card'); assert.equal(await q.locator('.card .away').count(), 0); await q.fill('#search', 'dice'); await q.click('.card'); await q.waitForTimeout(700); assert.equal(again.game.url(), 'https://thearcadeshelf.com/dicebag/dicebag');
    const list = JSON.parse(JSON.stringify(shelf)); again.list = list; list.games.find(g => g.id === 'nailit').v = 'feedfeedfeedfeed'; again.net = true; again.log.length = 0;
    await q.bringToFront(); await q.evaluate(() => dispatchEvent(new Event('online'))); await q.waitForTimeout(900);
    assert.deepEqual([...new Set(again.log.filter(m => m.cmd === 'get').map(m => m.id))], ['nailit'], 'only the changed game is fetched');
  },
  async 'a game moves to another address while its old pack is still here'(open) {
    const list = JSON.parse(JSON.stringify(shelf)), g = list.games.find(g => g.id === 'floppybird'), old = { v: g.v, p: g.p }; Object.assign(g, { v: 'feedfeedfeedfeed', p: 'soggy/pancake' });
    const tap = async app => { await app.page.fill('#search', 'floppy'); await app.page.click('.card'); await app.page.waitForTimeout(500); return app.log.filter(m => m.cmd === 'play').at(-1); };
    const app = await open({ have: { floppybird: old.v }, last: shelf, list, lib: { set: { auto: false } } }), first = await tap(app); assert.deepEqual([first.v, first.p], [old.v, old.p]);
    const again = await open({ have: { ...app.have }, lib: app.lib, last: app.last, net: false }), second = await tap(again); assert.deepEqual([second.v, second.p], [old.v, old.p], 'the same without internet'); assert.ok(await again.game.evaluate(() => !!window.__shelfPlay && document.title.length > 0), 'and it starts');
    const later = await open({ have: { floppybird: g.v }, lib: again.lib, last: list, list }), third = await tap(later); assert.deepEqual([third.v, third.p], [g.v, g.p], 'the new pack at the new address');
  },
  async 'the list of games takes a while'(open) {
    const app = await open({ late: 1500, first: '.wait' }), p = app.page; assert.equal(await p.locator('.note').count(), 0, 'no word about a missing connection'); assert.ok(await p.locator('#none').isHidden());
    await p.waitForSelector('.card'); assert.equal(await p.locator('.wait').count(), 0);
  },
  async 'no internet and a lost connection'(open) {
    const app = await open({ net: false }), p = app.page; assert.match(await p.locator('.note').textContent(), /No connection/);
    app.net = true; await p.click('.note button'); await p.waitForSelector('.card'); app.net = false;
    await p.fill('#search', 'gecko'); await p.click('.card'); await p.waitForFunction(() => !document.querySelector('#toast').hidden, null, { timeout: 15000 }); assert.match(await p.locator('#toast').textContent(), /download did not work/);
    assert.equal(app.log.filter(m => m.cmd === 'get' && m.id === 'gecko').length, 4, 'three more tries'); app.net = true; await p.click('.card'); await p.waitForTimeout(900); assert.ok(app.have.gecko);
  },
  async 'kid mode'(open) {
    const app = await open({}), p = app.page; await p.click('#settings'); await p.click('.set:has-text("Kid mode")');
    // The button that turns it on is always in view, however long the list and with the keyboard open.
    const size = p.viewportSize(), seen = () => p.locator('.go:has-text("Turn on")').evaluate(b => { const r = b.getBoundingClientRect(); return b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); });
    for (const [width, height] of [[412, 823], [412, 520], [823, 380], [961, 300], [1280, 750]]) { await p.setViewportSize({ width, height }); await p.waitForTimeout(150); assert.ok(await seen(), `the button at ${width}x${height}`); } await p.setViewportSize(size);
    await p.fill('input[placeholder^="New PIN"]', '12'); await p.click('.go:has-text("Turn on")'); assert.match(await p.locator('.bad').textContent(), /4 to 8/);
    // Typed on a keyboard: Enter goes to the second field, and there it only puts the keyboard away.
    const field = () => p.evaluate(() => document.activeElement.placeholder || ''); await p.fill('input[placeholder^="New PIN"]', ''); await p.keyboard.type('2468'); await p.keyboard.press('Enter'); assert.match(await field(), /The same/); await p.keyboard.type('2468'); await p.keyboard.press('Enter'); assert.equal(await field(), ''); await p.click('.soft:has-text("None")'); await p.click('.go:has-text("Turn on")'); assert.match(await p.locator('.bad').textContent(), /at least one/);
    for (const g of ['waggle', 'nailit', 'barncount']) await p.locator(`.picks input[data-g=${g}]`).check(); await p.locator('.set input').check(); await p.click('.go:has-text("Turn on")');
    await p.waitForFunction(() => document.querySelectorAll('#grid .card').length === 3); assert.ok(await p.locator('#settings').isHidden() && await p.locator('#search-box').isHidden());
    await p.waitForTimeout(700); assert.deepEqual(Object.keys(app.have).filter(k => k !== '_app').sort(), ['barncount', 'nailit', 'waggle'], 'the allowed games are saved at once'); assert.deepEqual(app.log.filter(m => m.cmd === 'stay').at(-1), { cmd: 'stay', on: true });
    const { createHash } = await import('node:crypto'); assert.equal(app.lib.kid.pin.hash, createHash('sha256').update(app.lib.kid.pin.salt + ':2468').digest('hex')); assert.ok(!JSON.stringify(app.lib).includes('2468'));
    app.log.length = 0; await p.evaluate(() => window.shelf.on({ ev: 'backkey' })); await p.evaluate(() => window.shelf.on({ ev: 'shared', text: 'https://example.com' })); assert.equal(app.log.length, 0, 'back and shared links do nothing'); assert.ok(!(await p.locator('#sheet').isVisible()));
    const later = await open({ have: app.have, lib: app.lib, last: app.last }), q = later.page; assert.equal(await q.locator('#grid .card').count(), 3, 'still on after a restart');
    await q.click('#parents'); await q.fill('#sheet input', '1111'); await q.click('.go:has-text("Unlock")'); assert.match(await q.locator('.bad').textContent(), /not right/); await q.fill('#sheet input', '2468'); await q.click('.go:has-text("Unlock")'); assert.match(await q.locator('.bad').textContent(), /Wait/);
    await q.waitForTimeout(2100); await q.focus('#sheet input'); await q.keyboard.press('Enter'); await q.waitForTimeout(300); assert.ok(await q.locator('.soft:has-text("Turn off")').isVisible(), 'the key press does not close the next sheet'); await q.click('.soft:has-text("Turn off")'); await q.waitForFunction(() => document.querySelectorAll('.card').length > 20); assert.equal(later.lib.kid.on, false);
  },
  async 'a game from the web, details, settings and removing'(open) {
    const app = await open({ have: { hooked: shelf.games.find(g => g.id === 'hooked').v } }), p = app.page; await app.context.route('https://example.com/**', r => r.fulfill({ contentType: 'text/html', body: '<title>Moon</title><canvas></canvas><script>addEventListener("keydown",()=>{window.hit=1})</script>' }));
    await p.click('#settings'); await p.click('.set:has-text("from the web")'); await p.fill('#sheet input >> nth=0', 'javascript:alert(1)'); await p.click('.go:has-text("Add")'); assert.match(await p.locator('.bad').textContent(), /address/);
    await p.fill('#sheet input >> nth=0', 'example.com/moon'); await p.fill('#sheet input >> nth=1', 'Moon Miner'); await p.keyboard.press('Enter'); await p.waitForTimeout(700);
    assert.equal(app.game.url(), 'https://example.com/moon'); const sent = app.log.find(m => m.cmd === 'open'); assert.equal(sent.cfg.own, false); await app.game.evaluate(() => window.__shelfPlay.menu()); await app.game.keyboard.press('KeyA'); assert.equal(await app.game.evaluate(() => window.hit), undefined, 'the menu keeps keys from the game');
    await p.bringToFront(); await p.click('.chip:has-text("From the web")'); assert.equal(await p.locator('.card h3').textContent(), 'Moon Miner'); await p.click('.more'); await p.click('.soft:has-text("Remove")'); assert.equal(app.lib.web.length, 0);
    await p.click('.chip >> nth=0'); await p.fill('#search', 'hooked'); await p.click('.more'); await p.waitForSelector('#sheet ol li'); assert.match(await p.locator('#sheet').textContent(), /How to play[\s\S]*Controls[\s\S]*Tips/); await p.click('.soft:has-text("Remove from")'); assert.ok(!app.have.hooked); assert.equal(app.log.at(-1).cmd, 'drop');
    await p.click('#settings'); await p.click('.set:has-text("Picture")'); await p.click('.set:has-text("Screen speed")'); await p.click('.set:has-text("Speed counter")'); assert.deepEqual({ ...app.lib.set }, { sharp: 'sharp', fps: true, rate: 60, auto: true }); await p.click('.x');
    await app.hear({ cmd: 'pref', key: 'sharp', value: 'fast' }); await p.waitForTimeout(100); assert.equal(app.lib.set.sharp, 'fast', 'changes from the game menu are kept');
  },
  async 'arrow keys, a new app version, a crash'(open) {
    const list = JSON.parse(JSON.stringify(shelf)); list.shells = { android: { code: 2, url: 'https://example.com/app.apk' } }; const app = await open({ list }), p = app.page;
    await p.click('.note .soft'); assert.deepEqual(app.log.at(-1), { cmd: 'link', url: 'https://example.com/app.apk' }); await p.click('.note .round'); assert.equal(await p.locator('.note').count(), 0);
    await p.evaluate(() => document.activeElement.blur()); await p.keyboard.press('ArrowDown'); assert.match(await p.evaluate(() => document.activeElement.textContent), /Play/); await p.keyboard.press('ArrowRight'); assert.match(await p.evaluate(() => document.activeElement.textContent), /Surprise/);
    for (let i = 0; i < 12; i++) await p.keyboard.press('ArrowDown'); assert.equal(await p.evaluate(() => document.activeElement.className), 'card'); await p.waitForFunction(() => scrollY > 300, null, { timeout: 5000 });
    await p.keyboard.press('Enter'); await p.waitForTimeout(1200); assert.equal(app.log.filter(m => m.cmd === 'play').length, 1); const [id, y] = [app.live, await p.evaluate(() => scrollY)]; await app.say({ ev: 'back', id, live: false, why: 'crash' }); assert.match(await p.locator('#toast').textContent(), /stopped by itself/);
    assert.equal(await p.evaluate(() => document.activeElement.dataset.id), id, 'the same card is chosen'); assert.ok(Math.abs(await p.evaluate(() => scrollY) - y) < 150, 'at the same place');
    await app.say({ ev: 'backkey' }); await p.waitForTimeout(50); assert.equal(app.log.at(-1).cmd, 'quit');
  },
};
let bad = 0; const only = process.argv[2];
await Promise.all(Object.entries(tests).filter(([n]) => !only || n.includes(only)).map(async ([name, run]) => {
  const contexts = [], apps = [], t = Date.now();
  const open = async options => { const c = await browser.newContext({ viewport: { width: 412, height: 823 }, serviceWorkers: 'block' }); contexts.push(c); const a = new FakeApp(c, options); apps.push(a); await a.start(); await a.page.waitForTimeout(250); return a; };
  try { await run(open); const e = apps.flatMap(a => a.errors); assert.deepEqual(e, []); console.log(`ok   ${name} (${Date.now() - t} ms)`); } catch (e) { bad++; console.log(`BAD  ${name}\n     ${String(e.message).split('\n').slice(0, 9).join('\n     ')}\n     ${(e.stack || '').split('\n').find(l => l.includes('library.mjs')) || ''}`); }
  await Promise.all(contexts.map(c => c.close()));
}));
await browser.close(); console.log(bad ? `${bad} bad` : 'all fine'); process.exit(bad ? 1 : 0);

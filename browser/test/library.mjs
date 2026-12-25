// The library screen with a stand-in app: downloads, playing, coming back, offline, updates, kid mode, web games, keys.
// node browser/test/library.mjs        about 40 seconds
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { chromium, ARGS, FakeApp, shelf } from './shell.mjs';
const browser = await chromium.launch({ args: ARGS });
const hash = text => createHash('sha256').update(text).digest('hex'), lock = code => ({ salt: 'ab', hash: hash('ab:' + code), n: code.length });
/** What a parent has set, with the PIN 2468. */
const kid = more => ({ on: true, allow: [], pin: lock('2468'), rescue: lock('123412341234'), ...more });
const enter = async p => { await p.click('#settings'); await p.click('.set:has-text("Parental controls")'); };
const keys = async (p, text) => { for (const k of text.match(/OK|\d/g)) await p.click(`.pad button:text-is("${k}")`); };
const unlock = async (p, pin, right = true) => { await p.click('#parents'); await keys(p, pin); if (right) assert.match(await p.locator('#sheet h2').textContent(), /Parents/); };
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
    const app = await open({ hold: { held: false, home: false, owner: false, secure: true, ways: [], sdk: 34 } }), p = app.page, opened = async (n, ...want) => { for (let i = 0; app.log.filter(m => m.cmd === 'play').length < n && i < 40; i++) await p.waitForTimeout(50); const m = app.log.filter(m => m.cmd === 'play'); assert.equal(m.length, n); assert.deepEqual([m.at(-1).fresh, m.at(-1).cfg.kids], want); await p.waitForTimeout(300); await app.leave(true, ''); };
    await app.say({ ev: 'launch', id: 'nailit' }); await opened(1, false, false); await enter(p); await p.click('.go:has-text("Choose a PIN")');
    await keys(p, '12OK'); assert.match(await p.locator('.bad').textContent(), /4 to 8/); await keys(p, '2468OK'); await keys(p, '2469'); assert.match(await p.locator('.bad').textContent(), /not the same/);
    for (const k of ['2', '4', '7', 'Backspace', '6', '8']) await p.keyboard.press(k); const code = (await p.locator('.code').textContent()).replace(/\s/g, ''); assert.match(code, /^\d{12}$/, 'a keyboard works too, and the recovery code follows'); await p.click('.go:has-text("I wrote")');
    // The button that turns it on is in view on every size of screen.
    const size = p.viewportSize(), seen = () => p.locator('.go:has-text("Turn on")').evaluate(b => { b.scrollIntoView(); const r = b.getBoundingClientRect(); return b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); });
    for (const [width, height] of [[412, 823], [412, 520], [823, 380], [961, 300], [1280, 750]]) { await p.setViewportSize({ width, height }); await p.waitForTimeout(150); assert.ok(await seen(), `the button at ${width}x${height}`); } await p.setViewportSize(size);
    await p.click('.set:has-text("Games")'); await p.click('.soft:has-text("None")'); for (const g of ['waggle', 'nailit', 'barncount']) await p.locator(`.picks input[data-g=${g}]`).check(); assert.match(await p.locator('#sheet h3').first().textContent(), /3 games/); await p.click('.back');
    await p.click('.set:has-text("Lock this")'); await p.click('label:has-text("Stay in this app")'); await p.click('.back'); await p.click('.go:has-text("Turn on kid mode")');
    await p.waitForFunction(() => document.querySelectorAll('#grid .card').length === 3); assert.ok(await p.locator('#settings').isHidden() && await p.locator('#search-box').isHidden());
    await p.waitForTimeout(700); assert.deepEqual(Object.keys(app.have).filter(k => k !== '_app').sort(), ['barncount', 'nailit', 'waggle'], 'the allowed games are saved at once'); assert.deepEqual(app.log.filter(m => m.cmd === 'stay').at(-1), { cmd: 'stay', on: true });
    assert.equal(app.lib.kid.pin.hash, hash(app.lib.kid.pin.salt + ':2468')); assert.ok(!/2468/.test(JSON.stringify(app.lib)) && !JSON.stringify(app.lib).includes(code), 'neither the PIN nor the code is written down');
    assert.match(await p.locator('#hero .go').textContent(), /Play/, 'a game of before kid mode does not go on'); await p.click('#hero .go'); await opened(2, true, true); assert.match(await p.locator('#hero .go').textContent(), /Continue/); await p.click('#hero .go'); await opened(3, false, true);
    app.log.length = 0; await app.say({ ev: 'backkey' }); await app.say({ ev: 'shared', text: 'https://example.com' }); await app.say({ ev: 'launch', id: 'hooked' }); assert.equal(app.log.length, 0, 'back, shared links and icons of other games do nothing'); assert.ok(!(await p.locator('#sheet').isVisible()));
    const later = await open({ have: app.have, lib: app.lib, last: app.last }), q = later.page; assert.equal(await q.locator('#grid .card').count(), 3, 'still on after a restart');
    await unlock(q, '1111', false); assert.match(await q.locator('.bad').textContent(), /not right/); await keys(q, '2468'); await q.click('label:has-text("Kid mode")'); await q.waitForFunction(() => document.querySelectorAll('.card').length > 20); assert.equal(later.lib.kid.on, false); assert.deepEqual(later.log.filter(m => m.cmd === 'stay').at(-1), { cmd: 'stay', on: false });
    await enter(q); assert.equal(await q.locator('.pad').count(), 1, 'without kid mode the parents area still wants the PIN'); await keys(q, '2468'); assert.ok(await q.locator('.go:has-text("Turn on")').isVisible());
  },
  async 'wrong PINs, the recovery code and other ways to unlock'(open) {
    const app = await open({ lib: { kid: kid({ allow: ['nailit'] }) }, hold: { held: true, home: false, owner: false, secure: true, ways: ['device', 'parents'], sdk: 37 } }), p = app.page, bad = () => p.locator('.bad').textContent();
    await p.click('#parents'); for (let i = 0; i < 4; i++) { await keys(p, '1111'); assert.match(await bad(), /not right/); } await keys(p, '1111'); assert.match(await bad(), /Wait 1 minute\./); await keys(p, '2468'); assert.match(await bad(), /Wait/, 'now even the right one has to wait');
    const again = await open({ lib: app.lib, last: app.last }), q = again.page; await unlock(q, '2468', false); assert.match(await q.locator('.bad').textContent(), /Wait/, 'a restart does not help'); await q.click('.x');
    await again.say({ ev: 'tick', ms: 0, id: '', now: Date.now() + 61000 }); await unlock(q, '1111', false); assert.match(await q.locator('.bad').textContent(), /Wait 2 minutes/, 'and the next wait is longer');
    // The code opens the area at any time and leads to a new PIN and a new code.
    await q.click('.all:has-text("Forgot")'); await keys(q, '111122223333'); assert.match(await q.locator('.bad').textContent(), /not right/); await keys(q, '123412341234'); assert.match(await q.locator('#sheet h2').textContent(), /Choose a PIN/); await keys(q, '97531OK'); await keys(q, '97531'); assert.equal(await q.locator('.code').count(), 1); await q.click('.go:has-text("I wrote")');
    assert.match(await q.locator('#sheet h2').textContent(), /Parents/); await q.click('.x'); await unlock(q, '97531'); assert.equal(again.lib.kid.pin.hash, hash(again.lib.kid.pin.salt + ':97531')); assert.equal(again.lib.kid.tries, 0);
    // Other ways are offered only after a parent has shown that they work.
    const third = await open({ lib: { kid: kid({ allow: ['nailit'] }) }, hold: app.hold }), r = third.page; await r.click('#parents'); assert.equal(await r.locator('.under .soft').count(), 0); await keys(r, '2468'); await r.click('button.set:has-text("PIN")');
    third.unlocks = false; await r.click('label:has-text("screen lock")'); await r.waitForTimeout(100); assert.deepEqual(third.lib.kid.ways, []); assert.match(await r.locator('.bad').textContent(), /did not work/); third.unlocks = true; await r.click('label:has-text("parental controls")'); await r.waitForTimeout(100); assert.deepEqual(third.lib.kid.ways, ['parents']); await r.click('.x');
    await r.click('#parents'); third.unlocks = false; await r.click('.under .soft:has-text("parental controls")'); await r.waitForTimeout(100); assert.match(await r.locator('.bad').textContent(), /Use the PIN/); third.unlocks = true; await r.click('.under .soft:has-text("parental controls")'); await r.waitForTimeout(100); assert.match(await r.locator('#sheet h2').textContent(), /Parents/);
    await r.click('.x'); await third.say({ ev: 'unlocked', how: 'parents', ok: true }); await r.waitForTimeout(100); assert.ok(!(await r.locator('#sheet').isVisible()), 'an answer nobody asked for opens nothing');
  },
  async 'only websites that parents allow'(open) {
    const app = await open({ lib: { kid: kid({ on: false }) } }), p = app.page, c = app.context, html = (body, more = {}) => ({ contentType: 'text/html', body, ...more });
    const icon = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
    const world = async c => { await c.route('https://birds.example/**', r => { const path = new URL(r.request().url()).pathname; return r.fulfill(path === '/icon.png' ? { contentType: 'image/png', body: icon } : html(`<title>Birds - all about them</title><link rel=icon href=/icon.png><h1>${path}</h1><a id=in href=/owls>owls</a> <a id=out href=https://chat.example/room>chat</a><form method=post action=https://chat.example/post><button id=post>post</button></form><iframe id=foreign width=300 height=200 src=https://video.example/v></iframe><iframe id=mine width=300 height=200 src=https://www.birds.example/part></iframe>`)); });
    for (const h of ['chat', 'video', 'deep.woods', 'www.birds']) await c.route(`https://${h}.example/**`, r => r.fulfill(html(`<title>${h}</title><h1 id=here>${h}</h1><script>window.ran=1</script>`))); }; await world(c);
    await enter(p); await keys(p, '2468'); await p.click('.set:has-text("Websites")'); const add = async a => { await p.fill('.field input', a); await p.click('.field .go'); };
    await add('not an address'); assert.match(await p.locator('.bad').textContent(), /does not look/); await add('birds.example/'); await add('www.birds.example'); assert.match(await p.locator('.bad').textContent(), /already/); await p.click('.soft:has-text("PBS KIDS")'); assert.deepEqual(app.lib.kid.hosts, ['birds.example', 'pbskids.org']); await p.click('[aria-label="Remove PBS KIDS"]'); assert.deepEqual(app.lib.kid.hosts, ['birds.example']);
    await p.click('.back'); await p.click('.go:has-text("Turn on")'); assert.deepEqual(await p.locator('#grid .card h3').allTextContents(), ['birds.example']); await p.click('#grid .card'); await p.waitForTimeout(900);
    const sent = app.log.findLast(m => m.cmd === 'open'), w = app.game; assert.deepEqual([sent.url, sent.cfg.site, sent.cfg.own, sent.cfg.only], ['https://birds.example/', 'https://birds.example/', false, ['birds.example']]); await p.waitForTimeout(700); assert.deepEqual([app.lib.kid.sites[0].n, app.lib.kid.sites[0].pic.slice(0, 22)], ['Birds', 'data:image/png;base64,'], 'the site gives its own name and icon');
    // A part from another site stays empty, a part of the site itself is there.
    const part = id => w.frames().find(f => f.url().includes(id)), shown = f => f.evaluate(() => [document.body.innerText, window.ran || 0]); assert.deepEqual(await shown(part('video.example')), ['This part comes from video.example. A parent has to allow it first.', 0]); assert.deepEqual(await shown(part('www.birds.example')), ['www.birds', 1]); assert.deepEqual(app.lib.kid.asked.map(a => [a.url, a.part]), [['https://video.example/', true]]);
    // Links inside work. Links, forms and redirects to other sites do not, and the page stays where it is.
    await w.click('#in'); await w.waitForURL('**/owls'); for (const way of ['#out', '#post']) { await w.click(way); await w.waitForTimeout(400); assert.equal(w.url(), 'https://birds.example/owls', way); assert.ok(await w.evaluate(() => window.__shelfPlay.state().open)); await w.keyboard.press('Enter'); assert.ok(!(await w.evaluate(() => window.__shelfPlay.state().open)), 'OK goes on'); }
    // A tap on the button at the side opens the menu: go on, one page back, load again, first page, shelf.
    await w.mouse.click(12, 823 * .58 + 29); assert.ok(await w.evaluate(() => window.__shelfPlay.state().open)); await w.keyboard.press('ArrowDown'); await w.keyboard.press('Enter'); await w.waitForURL('https://birds.example/'); assert.ok(!(await w.evaluate(() => window.__shelfPlay.state().open)));
    // "Ask a parent" leads to the PIN, then to the page.
    await w.click('#out'); await w.waitForTimeout(400); await w.keyboard.press('ArrowDown'); await w.keyboard.press('Enter'); await p.waitForSelector('.pad'); assert.match(await p.locator('.mid').textContent(), /chat\.example/); await keys(p, '2468'); assert.equal(await p.locator('.code').textContent(), 'chat.example'); await p.click('.soft:has-text("Only today")'); await w.waitForURL('https://chat.example/room'); assert.deepEqual(app.lib.kid.hosts, ['birds.example', 'chat.example']); assert.equal(app.lib.kid.sites.length, 1);
    await app.leave(true, ''); const later = await open({ lib: app.lib, last: app.last }), q = later.page; await q.waitForTimeout(100); assert.deepEqual(later.lib.kid.hosts, ['birds.example', 'chat.example'], 'still today, after a restart'); await later.say({ ev: 'tick', ms: 0, id: '', now: Date.now() + 864e5 }); await q.waitForTimeout(100); assert.deepEqual(later.lib.kid.hosts, ['birds.example'], '“only today” ends with the day');
    // What was blocked can be allowed with one tap. A part of a page gets no card of its own. A first page that leads to another site says so on the shelf.
    await unlock(q, '2468'); await q.click('.set:has-text("Websites")'); assert.match(await q.locator('#sheet').textContent(), /Blocked lately[\s\S]*video\.example/); await q.click('.site:has-text("video.example") .soft'); assert.match(await q.locator('.site:has-text("video.example")').textContent(), /Only as a part/); await q.click('.x'); assert.equal(await q.locator('#grid .card').count(), 1); assert.deepEqual(later.lib.kid.hosts, ['birds.example', 'video.example']);
    later.lib.kid.sites[0].url = 'https://chat.example/'; const last = await open({ lib: later.lib, last: app.last }), r = last.page; await world(last.context); await r.click('#grid .card'); await r.waitForSelector('#sheet:has-text("Not on your list")'); assert.match(await r.locator('#sheet').textContent(), /chat\.example/); assert.equal(await r.locator('.over').textContent(), 'LAST PLAYED', 'nothing stays open');
    await r.click('.soft:has-text("Ask a parent")'); await keys(r, '2468'); await r.click('.go:has-text("Allow")'); await r.waitForTimeout(700); assert.equal(last.game.url(), 'https://chat.example/'); assert.equal(await r.locator('#grid .card').count(), 2);
  },
  async 'time limits, bedtime and more time'(open) {
    const day = '2026-03-04T', app = await open({ lib: { kid: kid({ allow: ['nailit', 'waggle', 'hooked'], free: ['waggle'], time: { week: 30, end: 60, bed: true, from: 1200, to: 420, late: 60 } }) } }), p = app.page, left = () => p.locator('#left').textContent(), tips = () => app.log.filter(m => m.cmd === 'tip').map(m => m.text), title = () => p.locator('.stop h1').textContent();
    await app.pass(1, day + '15:00'); assert.equal(await left(), '29 min left'); const start = async id => { await p.click(`#grid .card[data-id=${id}]`); for (let i = 0; !(app.live === id && app.game) && i < 40; i++) await p.waitForTimeout(50); await app.game.waitForFunction(() => !!window.__shelfPlay); };
    await start('waggle'); await app.pass(60, day + '15:01'); assert.equal(await left(), '29 min left', 'a game that is always allowed uses up no time'); await app.leave(true, ''); await start('nailit'); await app.pass(23, day + '16:05'); assert.deepEqual(tips(), []); await app.pass(2, day + '16:28'); assert.deepEqual(tips(), ['5 minutes left']); await app.pass(3, day + '16:30'); assert.deepEqual(tips(), ['5 minutes left', '1 minute left']);
    assert.ok(app.front); await app.pass(1, day + '16:33'); await p.waitForTimeout(100); assert.ok(!app.front, 'the shelf comes to the front'); assert.ok(await app.game.evaluate(() => window.__shelfPlay.state().paused), 'and the game sleeps'); assert.match(await title(), /Time is up/); assert.deepEqual(await p.locator('.card').evaluateAll(c => c.map(x => x.dataset.id)), ['waggle'], 'only what is always allowed is left'); assert.ok(await p.locator('#left').isHidden());
    await app.say({ ev: 'launch', id: 'nailit' }); await p.waitForTimeout(100); assert.ok(!app.front, 'an icon on the home screen does not help'); const again = await open({ lib: app.lib, last: app.last, have: app.have }), q = again.page; await again.pass(1, day + '16:40'); assert.match(await q.locator('.stop h1').textContent(), /Time is up/, 'nor does a restart');
    // A parent gives a quarter of an hour, and the game goes on where it was.
    await p.click('.go:has-text("Ask a parent")'); await keys(p, '2468'); await p.click('.soft:has-text("15 minutes")'); assert.equal(await left(), '15 min left'); await p.click('.go:has-text("Continue")'); await p.waitForTimeout(100); await app.pass(15, day + '16:41'); await p.waitForTimeout(100); assert.match(await title(), /Time is up/);
    await app.pass(1, '2026-03-05T07:30'); assert.equal(await left(), '29 min left', 'a new day'); await app.pass(1, '2026-03-05T06:30'); assert.match(await title(), /bedtime/); assert.match(await p.locator('.stop p').textContent(), /7:00/); await app.pass(1, '2026-03-05T19:59'); assert.match(await title(), /bedtime/); assert.match(await p.locator('.stop').textContent(), /again at/);
    await p.click('.go:has-text("Ask a parent")'); await keys(p, '2468'); assert.match(await p.locator('#sheet').textContent(), /Bedtime until 7:00/); await p.click('.soft:has-text("30 minutes")'); assert.equal(await left(), '30 min left'); await app.pass(31, '2026-03-05T20:00'); assert.match(await title(), /bedtime/);
    await app.pass(1, '2026-03-06T20:30'); assert.equal(await left(), '29 min left', 'later on a Friday'); await app.pass(1, '2026-03-06T21:00'); assert.match(await title(), /bedtime/); await p.click('.go:has-text("Ask a parent")'); await keys(p, '2468'); await p.click('.soft:has-text("Until the morning")'); assert.ok(await p.locator('.stop').count() === 0);
    // A lock by hand stops everything until a parent opens it.
    await app.pass(1, '2026-03-07T10:00'); await start('nailit'); await app.leave(true, ''); await unlock(p, '2468'); await p.click('.soft:has-text("Lock now")'); assert.equal(await title(), 'Locked'); assert.equal(await p.locator('.card').count(), 0); await app.say({ ev: 'launch', id: 'waggle' }); await p.waitForTimeout(100); assert.ok(!app.front); await p.click('.go:has-text("Ask a parent")'); await keys(p, '2468'); assert.equal(await p.locator('.card').count(), 3 + (await p.locator('.recent .card').count()));
    // Nothing is counted for a parent, and nothing without kid mode.
    const spent = () => JSON.stringify(app.lib.kid.log['2026-03-07'] || {}); await unlock(p, '2468'); await app.pass(5, '2026-03-07T11:00'); const was = spent(); await p.click('label:has-text("Kid mode")'); await app.pass(5, '2026-03-07T11:10'); assert.equal(spent(), was);
    await enter(p); await keys(p, '2468'); await p.click('.set:has-text("Activity")'); assert.equal(await p.locator('.chart button').count(), 7); await p.click('.chart button >> nth=3'); assert.match(await p.locator('.figure').textContent(), /1 h 45 min|1 h 4\d min/); assert.match(await p.locator('.site').first().textContent(), /Waggle.*does not count.*1 h/);
  },
  async 'locking the tablet, and an older app'(open) {
    const app = await open({ lib: { kid: kid({ allow: ['nailit'] }) }, hold: { held: false, home: false, owner: false, secure: false, ways: [], sdk: 34 } }), p = app.page, page = () => p.locator('#sheet').textContent(); await unlock(p, '2468'); await p.click('.set:has-text("Lock this")');
    assert.match(await page(), /No screen lock yet/); await p.click('.soft:has-text("Set a screen lock")'); assert.deepEqual(app.log.at(-1), { cmd: 'page', name: 'security' }); await p.click('label:has-text("Stay in this app")'); await p.waitForTimeout(100); assert.equal(app.hold.held, true); await p.click('label:has-text("Home button")'); await p.waitForTimeout(100); assert.ok(await p.locator('label:has-text("Home button") input').isChecked());
    await app.say({ ev: 'hold', ...app.hold, secure: true, owner: true }); assert.match(await page(), /Full lock is ready.*this (phone|tablet) belongs to your organization/); assert.doesNotMatch(await page(), /adb/); app.hold.owner = true; await p.click('.soft:has-text("Remove the full lock")'); await p.click('.go:has-text("Remove")'); await p.waitForTimeout(100); assert.equal(app.hold.owner, false); assert.match(await page(), /adb shell dpm/);
    await p.click('.set:has-text("Leave for a moment")'); assert.deepEqual(app.log.at(-1), { cmd: 'page', name: 'leave' }); assert.equal(app.lib.kid.on, true);
    // The app of the first version gets the same screens, without what it cannot do.
    const old = await open({ guard: undefined, lib: { kid: { on: true, allow: ['nailit', 'waggle'], pin: { salt: 'aa', hash: hash('aa:2468') }, stay: true } } }), q = old.page; assert.equal(await q.locator('#grid .card').count(), 2); await q.click('#parents'); await keys(q, '2468OK'); const text = await q.locator('#sheet').textContent(); assert.match(text, /need the newest version/); assert.doesNotMatch(text, /Bedtime|Activity›|No limits/); assert.equal(old.lib.kid.pin.n, 4, 'from now on the PIN needs no OK');
    await q.click('.set:has-text("Lock this")'); assert.ok(await q.locator('label:has-text("Stay in this app") input').isChecked()); assert.equal(await q.locator('#sheet label').count(), 1); await q.click('.back'); await q.click('label:has-text("Kid mode")'); assert.deepEqual(old.log.at(-1), { cmd: 'stay', on: false });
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
let bad = 0; const only = process.argv[2], chosen = Object.entries(tests).filter(([n]) => !only || n.includes(only)); if (!chosen.length) { bad++; console.log(`BAD  no test has “${only}” in its name`); }
await Promise.all(chosen.map(async ([name, run]) => {
  const contexts = [], apps = [], t = Date.now();
  const open = async options => { const c = await browser.newContext({ viewport: { width: 412, height: 823 }, serviceWorkers: 'block' }); c.setDefaultTimeout(8000); contexts.push(c); const a = new FakeApp(c, options); apps.push(a); await a.start(); await a.page.waitForTimeout(250); return a; };
  try { await run(open); const e = apps.flatMap(a => a.errors); assert.deepEqual(e, []); console.log(`ok   ${name} (${Date.now() - t} ms)`); } catch (e) { bad++; console.log(`BAD  ${name}\n     ${String(e.message).split('\n').slice(0, 9).join('\n     ')}\n     ${(e.stack || '').split('\n').filter(l => l.includes('library.mjs')).map(l => l.trim()).join('\n     ')}`); }
  await Promise.all(contexts.map(c => c.close()));
}));
await browser.close(); console.log(bad ? `${bad} bad` : 'all fine'); process.exit(bad ? 1 : 0);

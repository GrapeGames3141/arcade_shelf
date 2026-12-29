// The web outside of the shelf on Windows, Mac and Linux: the search, what kids may open, and the gate that every connection leads through.
// The same steps as on Android (android-web.mjs), with the same pretended sites and services (world.mjs). The last ones ask the real ones.
//   node browser/test/desktop.mjs path/to/arcade-shelf web
import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { pin, PIN, press, title } from './sites.mjs';
import { answers, OTHERS, reads, signedIn, signIn, STAYS, TRAPS, white, world } from './world.mjs';

export default async function web({ lib, game, home, WIN, MAC, programs, asked, wait, until, shot, step: one, start, stop, key, click, state, front, games, saved }) {
  const w = await world(), run = code => lib.run(code), knob = text => run(press(text)), sheet = text => lib.until(title(text), `“${text}”`), q = id => `document.querySelector('#${id}')`, down = join(home, 'Downloads'), files = () => existsSync(down) ? readdirSync(down).length : 0;
  const on = (url, what = url) => game.until(`location.href===${JSON.stringify(url)}&&document.readyState==='complete'&&!!window.__shelfPlay`, 'the page ' + what, 40000), go = id => game.run(`(${q(id)}.click(),1)`), to = url => game.run(`(location.href='${url}',1)`), back = async url => { await game.run('(history.back(),1)'); await on(url); };
  const shut = () => run(`document.querySelector('#sheet').close()`), leave = async () => { await game.run(`ipc.postMessage('{"cmd":"leave"}')`); await front(); }, kids = yes => lib.until(`document.body.classList.contains('kids')===${yes}`, 'kid mode ' + (yes ? 'on' : 'off'));
  const search = async words => { await shut(); await run(`(()=>{const s=${q('search')};s.value=${JSON.stringify(words)};s.dispatchEvent(new Event('input',{bubbles:true}));s.focus()})()`); await lib.until(`!${q('web')}.hidden`, 'the row for the web'); }, enter = () => key('Return');
  const found = words => w.url('find.example', 's?q=' + words.replace(/ /g, '%20')), find = async words => { await search(words); enter(); await on(found(words)); };
  const says = what => until(async () => (await state()).says === what, `“${what}”`), off = async () => { await game.run('__shelfPlay.menu()'); assert.equal((await state()).open, false); }, second = async () => { key('Down'); await wait(150); key('Return'); };
  /** This link leads nowhere: the page with the results stays, with a notice in front of it. */
  const stays = async (id, what = STAYS[id], here = found('owls')) => { await go(id); await says(what).catch(e => { throw new Error(`${id}: ${e.message}`); }); assert.equal(await game.run('location.href'), here, id); };
  // Every step finds its own way to the place where it begins, so that one that fails does not take the others with it.
  const step = (name, f) => one(name, async () => { w.slipped(); w.dead.clear(); return f(); }), away = async () => { if (await run('document.hidden')) await leave(); await shut(); }, goOn = async () => { await run('document.querySelector(".note .soft").click()'); await lib.until('document.hidden', 'the page again'); };
  const at = async id => {
    if (await run('!document.hidden')) await find('owls'); if ((await state()).open) await off(); const url = id ? w.url(id + '.example', 'page') : found('owls'), here = await game.run('location.href'); if (here === url) return;
    if (here !== found('owls')) { await to(found('owls')); await on(found('owls')); } if (id) { await go(id); await on(url); }
  };
  /** A picture of the shelf. Without a graphics card it needs a moment until it is drawn again. */
  const look = async name => { await wait(1500); shot(name); };
  const parent = async () => { await run(`${q('parents')}.click()`); await sheet('Enter the PIN'); await run(pin(PIN)); await sheet('Parents'); }, again = async () => { await stop(); start(); await lib.until('document.querySelectorAll(".card").length>3', 'the shelf', 40000); };

  // ---------- a parent ----------
  await step('a search from the shelf', async () => {
    await games(); await run(w.pretend); await search('owls'); await wait(500); shot('typed'); enter(); await on(found('owls')); await wait(700); await white(shot('found'), game); assert.equal(await run('document.hidden'), true);
    await go('birds'); await on(w.url('birds.example', 'page')); await back(found('owls')); await game.run(q('window') + '.scrollIntoView()'); await wait(300); await click(game, q('window')); await on(w.url('birds.example', 'page'), 'birds, instead of a window'); await back(found('owls')); assert.deepEqual(w.slipped(), []);
    await go('owls'); await on(w.url('owls.example', 'page')); await game.run(signIn('parent')); await back(found('owls'));
  });
  await step('what is dangerous stays closed for a parent too, until they say so', async () => {
    await at(); for (const id of ['evil', 'sly', 'turn', 'form']) { await stays(id); if (id === 'evil') { await wait(400); shot('dangerous'); } await off(); } assert.deepEqual(w.slipped(), [], 'nothing was fetched');
    await go('grown'); await on(w.url('grown.example', 'page')); await back(found('owls')); await stays('evil'); await second(); await sheet('Open it anyway?'); await look('open-anyway'); await knob('Open it anyway'); await on(w.url('evil.example', 'page')); assert.deepEqual(saved().trust, ['evil.example']);
    await back(found('owls')); await leave(); await look('still-open'); await goOn(); assert.equal(await game.run('location.href'), found('owls'));
    await game.run(`ipc.postMessage('{"cmd":"pref","key":"guard","value":false}')`); await leave(); await wait(500); assert.equal(saved().set.guard, true, 'no page switches the protection off'); w.slipped();
  });
  await step('a page that does not open leaves the one before it', async () => {
    await at(); await go('gone'); await wait(1500); await on(found('owls')); shot('no-page'); await go('birds'); await on(w.url('birds.example', 'page')); await back(found('owls'));
  });

  // ---------- kids: a parent opens each new site ----------
  await step('a parent chooses what the kids may open', async () => {
    await away(); await run(`${q('settings')}.click()`); await knob('Parental controls'); await knob('Choose a PIN'); await run(pin(PIN)); await run(pin(PIN)); await sheet('Your recovery code'); await knob('I wrote it down'); await sheet('Parents');
    await knob('Websites and search'); await sheet('Websites and search'); await look('levels'); await knob('Search, but ask you'); await lib.until('!!document.querySelector("#sheet .many [aria-pressed=true]")', 'the search engines'); await knob('‹'); await sheet('Parents'); await knob('Games'); await sheet('Games');
    await knob('Kids games'); await knob('‹'); await knob('Turn on kid mode'); await kids(true); await look('kids-shelf'); await until(() => saved().gate.reach === 1, 'the rules');
  });
  await step('kids search, and ask for each new website', async () => {
    await at(); for (const id of Object.keys(STAYS)) { await stays(id, 'Not on your list'); await off(); } assert.deepEqual(w.slipped(), []);
    await stays('owls', 'Not on your list'); await wait(400); shot('not-on-your-list'); await second(); await sheet('Enter the PIN'); await run(pin(PIN)); await sheet('Allow this site?'); await lib.until('/knows nothing bad about it/.test(document.querySelector("#sheet").innerText)', 'the word of the safety check'); await look('allow');
    await knob('Allow'); await on(w.url('owls.example', 'page')); await wait(700); shot('allowed'); assert.ok(saved().kid.hosts.includes('owls.example')); await wait(1200); assert.deepEqual(w.slipped(), [], 'nothing of the dangerous parts'); await back(found('owls'));
  });

  // ---------- kids: what passes the check opens ----------
  await step('kids open what passes the safety check, and nothing else', async () => {
    await away(); await parent(); await knob('Websites and search'); await sheet('Websites and search'); await knob('Search, and open'); await until(() => saved().gate.reach === 2, 'the rules');
    await run(`(()=>{const b=document.querySelector('[aria-label^="Remove owls"]');if(b)b.click()})()`); await until(() => !saved().kid.hosts.includes('owls.example'), 'owls.example off the list'); await find('owls'); for (const [id, what] of Object.entries(STAYS)) { await stays(id, what); if (/grown|ads/.test(id)) { await wait(300); shot('stays-' + id); } await off(); }
    assert.deepEqual(w.slipped(), [], 'nothing was fetched'); await go('owls'); await on(w.url('owls.example', 'page'));
  });
  await step('no part of a page gets around the check', async () => {
    await at('owls'); await game.until('told.length>0', 'the part from a good site'); await wait(2500); assert.deepEqual(await game.run('told'), ['birds.example runs']); assert.deepEqual(w.slipped(), [], 'scripts, pictures, frames, sockets, workers'); assert.equal(await game.run('document.querySelector("#good").naturalWidth>0'), true, 'the good picture'); assert.equal(await game.run('typeof ran'), 'undefined');
    assert.equal(await game.run('typeof RTCPeerConnection'), 'undefined'); assert.equal(await game.run('(()=>{const f=document.createElement("iframe");document.body.append(f);const t=typeof f.contentWindow.RTCPeerConnection;f.remove();return t})()'), 'undefined', 'not even in an empty frame');
    await until(() => saved().kid.asked.some(a => a.part && /youtube/.test(a.url) && a.why === 'video'), 'the word about the part with the film'); await game.run(`document.querySelector('#film').scrollIntoView()`); await wait(700); shot('parts'); await game.run('scrollTo(0,0)');
    await leave(); await wait(300); await run(`shelf.on({ev:'pref',key:'fps',value:false})`); await until(() => { const d = Object.values(saved().kid.stops).at(-1) || {}; return d.bad && d.ad && d.video; }, 'what was stopped, for the parents'); return JSON.stringify(Object.values(saved().kid.stops).at(-1));
  });
  await step('kids type no password on a site that nobody has allowed', async () => {
    await at('owls'); await click(game, q('pass')); await says('Keep that to yourself'); await wait(400); shot('secret'); await off(); const type = (id, text) => game.run(`(()=>{const f=${q(id)};f.focus();document.execCommand('insertText',false,'${text}');return f.value})()`);
    assert.equal(await type('nick', 'Olga'), 'Olga'); assert.equal(await type('pass', '1234'), ''); if ((await state()).open) await off();
  });
  await step('a website gets no files and not the clipboard, and starts no program', async () => {
    await at('owls'); await game.run(TRAPS); for (const id of ['photo', 'send']) { await click(game, q(id)); await says('Keep that to yourself').catch(e => { throw new Error(`${id}: ${e.message}`); }); if (id === 'photo') { await wait(400); shot('no-files'); } await off(); }
    await click(game, q('robot')); await game.until('got.length===4', 'what the page gets'); assert.deepEqual(await game.run('got'), ['copy no', 'paste no', 'write no', 'read no']);
    if (!WIN) return; const before = programs(), stopped = [];
    for (const next of ['ms-settings:privacy', 'microsoft-edge:https://example.com/', 'search-ms:query=owls', 'mailto:owl@owls.example']) { await game.run(`(window.next='${next}',1)`); await click(game, q('out')); await wait(1200); if (asked().some(l => l.includes('no program for ' + next))) stopped.push(next); }
    shot('no-program'); const more = programs().filter(p => !before.includes(p)); assert.ok(stopped.length, 'nobody has stopped any of them, and these are new: ' + more); assert.deepEqual(more.filter(p => /settings|msedge$|explorer|mail|outlook/i.test(p)), []); return 'stopped: ' + stopped.join(' ');
  });
  await step('where a parent has signed in, the kids are not', async () => {
    const at2 = async who => { await at('owls'); assert.equal(await game.run(signedIn), who); }; await at2('nobody nobody'); await game.run(signIn('kid'));
    await away(); await parent(); await knob('Kid mode'); await kids(false); await until(() => saved().gate.reach === 3, 'the rules'); await at2('parent parent');
    await away(); await parent(); await knob('Turn on kid mode'); await kids(true); await until(() => saved().gate.reach === 2, 'the rules'); await at2('kid kid');
  });
  await step('nothing is saved on the device', async () => { await at(); const before = files(); await go('file'); await wait(2000); shot('no-download'); assert.equal(files(), before); assert.equal(await game.run('location.href'), found('owls')); });
  await step('when nobody answers, new websites stay closed', async () => { await at(); w.dead.add('a').add('b'); await stays('fresh', 'Not checked yet'); await wait(300); shot('not-checked'); w.dead.clear(); await second(); await on(w.url('fresh.example', 'page')); await back(found('owls')); });
  await step('parents see what was open, and close it', async () => {
    await at('birds'); await leave(); await parent(); await knob('Activity'); await sheet('Activity'); await look('activity'); const seen = await run('[...document.querySelectorAll("#sheet .went")].map(r=>r.innerText).join("\\n")'), text = await run('document.querySelector("#sheet").innerText');
    for (const t of [/🔍 owls/, /birds\.example/, /owls\.example/]) assert.match(seen, t); assert.doesNotMatch(seen, /evil|sly|grown|ads\.|tiktok|youtube|croxy/, 'what was stopped was not open'); assert.match(text, /advertisement/);
    await run(`document.querySelector('[aria-label="Close birds.example"]').click()`); await shut(); await at(); await stays('birds', 'A parent has closed this'); await off();
  });
  await step('the safety check', async () => {
    await away(); await parent(); await knob('Safety check'); await sheet('Safety check'); await lib.until('!/Trying it now/.test(document.querySelector("#sheet").innerText)', 'the answers', 40000); await look('safety'); const text = await run('document.querySelector("#sheet").innerText');
    assert.deepEqual((await run('[...document.querySelectorAll("#sheet .check>b")].map(b=>b.textContent)')).slice(0, 5), ['✓', '✓', '✓', '✓', '✓'], text); return text.replace(/\s+/g, ' ').match(/ON THIS.*/i)?.[0].slice(0, 200) || 'nothing about the computer itself';
  });
  await step('the games of the shelf need no gate', async () => { await away(); w.dead.add('a').add('b').add('c'); await run('document.querySelector("#grid .card").click()'); await game.until(`location.hostname==='thearcadeshelf.com'&&!!window.__shelfPlay&&document.readyState==='complete'`, 'the game', 60000); await wait(1000); await leave(); });

  // ---------- the real web ----------
  const real = async (words, site) => { await away(); await search(words); enter(); await game.until(`${site}.test(location.href)&&document.readyState==='complete'&&!!window.__shelfPlay`, String(site), 60000); };
  await step('the real services answer', async () => {
    await again(); assert.equal(await run('typeof shelfTest'), 'undefined'); await parent(); await until(() => /cloudflare/.test(JSON.stringify(saved().gate.ask)), 'the real rules'); await knob('Safety check'); await sheet('Safety check'); await lib.until('!/Trying it now/.test(document.querySelector("#sheet").innerText)', 'the answers', 40000);
    assert.deepEqual((await run('[...document.querySelectorAll("#sheet .check>b")].map(b=>b.textContent)')).slice(0, 3), ['✓', '✓', '✓'], await run('document.querySelector("#sheet").innerText'));
  });
  await step('a real search', async () => {
    const t0 = Date.now(); await real('volcano', '/^https:\\/\\/(www|m)\\.kiddle\\.co\\/s\\.php\\?q=volcano/'); const s = ((Date.now() - t0) / 1000).toFixed(1); await game.until('/volcan/i.test(document.body.innerText)', 'something about volcanoes'); await wait(3000); shot('kiddle');
    await to('https://malware.testcategory.com/'); await says('This site is dangerous'); await off(); await to('http://nudity.testcategory.com/'); await says('Not for children'); await off(); assert.match(await game.run('location.hostname'), /kiddle/); return `${s} s until the page is there`;
  });
  await step('real websites', async () => { await real('spaceplace.nasa.gov', '/^https:\\/\\/spaceplace\\.nasa\\.gov\\//'); await wait(2000); shot('nasa'); assert.match(await game.run('document.title'), /NASA/i); await to('http://example.com/'); await on('https://example.com/', 'example.com, with https although nobody has typed that'); });
  await step('the other search engines, made safe for kids', async () => {
    const all = []; for (const [name, site] of Object.entries(OTHERS)) {
      await away(); await parent(); await knob('Websites and search'); await sheet('Websites and search'); await knob(name); await until(() => saved().gate.ok.some(h => h.includes(name.toLowerCase())), 'the rules'); try { await real('volcano', String(site)); } catch (e) { if (await answers(name)) throw e; all.push(`${name} does not answer this computer`); continue; } await until(async () => { const r = await game.run(reads); return r.found || r.robot; }, 'the results', 15000).catch(() => {}); await wait(1500); shot('kids-' + name.toLowerCase());        // Bing shows them only after some seconds to a browser it does not know
      const r = await game.run(reads); all.push(`${name}: ${JSON.stringify(r)}`); if (r.robot || !r.found) continue; if (name === 'DuckDuckGo') { assert.doesNotMatch(r.safe, /moderate|off/, all.at(-1)); assert.doesNotMatch(r.ai, /assist/, all.at(-1)); await to('https://duck.ai/'); await says('AI chats are closed'); await off(); }
      const chat = { DuckDuckGo: '/?q=volcano&ia=chat', Google: '/search?q=volcano&udm=50', Bing: '/copilotsearch?q=volcano' }[name]; await game.run('(window.before=1)'); await to(chat); const where = await game.until(`!window.before&&document.readyState!=='loading'&&!!window.__shelfPlay&&location.href`, 'the chat', 30000);
      if (name === 'Google' && !where.includes('udm=50')) { all.push('Google has no chat for this browser, and leads to ' + where); continue; }
      await says('AI chats are closed'); await wait(500); shot('no-chat-' + name.toLowerCase()); key('Return'); await until(async () => !(await state()).says, 'the results again', 20000);
    }
    return all.join(' · ');
  });
  await step('without kid mode only what is dangerous is closed', async () => {
    await away(); await parent(); await knob('Kid mode'); await kids(false); await until(() => saved().gate.reach === 3, 'the rules'); await search('malware.testcategory.com'); enter(); await sheet('This site is dangerous'); await look('parent-dangerous'); await knob('OK');
    let silent = ''; try { await real('pages in the web', '/^https:\\/\\/(\\w+\\.)?duckduckgo\\.com\\//'); await wait(1500); shot('duck'); } catch (e) { if (await answers('DuckDuckGo')) throw e; silent = 'DuckDuckGo does not answer this computer. '; }
    await real('example.com', '/^https:\\/\\/example\\.com\\//'); await game.run(TRAPS); await click(game, q('robot')); await wait(1500); if (MAC) for (let i = 0; i < 3; i++) { if (!i) shot('paste'); key('Escape'); await wait(700); } const got = await game.run('got'); assert.ok(got.length > 1 && !got.includes('paste') && !got.includes('read'), 'nobody has allowed it to look at the clipboard: ' + got); return silent + got.join(', ');
  });
  w.close();
}

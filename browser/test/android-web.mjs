// The web outside of the shelf on a real Android: the search, what kids may open, and the gate that every connection leads through. The
// sites are pretended ones on this computer (world.mjs), and so are the services that know them. The last steps ask the real ones.
//   node browser/test/android.mjs app.apk web
import assert from 'node:assert/strict';
import { tools } from './kid.mjs';
import { pin, PIN, press as knob } from './sites.mjs';
import { answers, OTHERS, reads, signedIn, signIn, STAYS, TRAPS, white, world } from './world.mjs';

export default async function web(phone) {
  const { Page, adb, sh, quiet, wait, until, shot, still, start, back, state, touch, keys } = phone, w = await world(), t = tools(phone), { run, when, sheet, kids, press, finger, mine, saved, open, again, parent } = t;
  for (const port of w.ports) adb('reverse', `tcp:${port}`, `tcp:${port}`); quiet(() => sh('settings put secure immersive_mode_confirmations confirmed'));
  let game; const pretend = () => run(w.pretend), shelf = () => when('!document.hidden', 'the shelf'), q = id => `document.querySelector('#${id}')`;
  phone.recover = async () => { phone.gone(); await again().catch(() => {}); await pretend().catch(() => {}); };
  const on = (url, what = url) => game.until(`location.href===${JSON.stringify(url)}&&document.readyState==='complete'&&!!window.__shelfPlay`, 'the page ' + what, 40000), go = id => game.run(`(${q(id)}.click(),1)`);
  /** Words in the search field, with the keyboard of Android. */
  const search = async words => {
    await run('document.querySelector("#sheet").close()').catch(() => {}); if (await run('!!document.querySelector("#clear")&&document.querySelector("#search").value')) await run('(()=>{const s=document.querySelector("#search");s.value="";s.dispatchEvent(new Event("input",{bubbles:true}))})()');
    await press('document.querySelector("#search")'); await until(keys, 'the keyboard', 40000); sh('input text ' + words.replace(/ /g, '%s')); await when(`document.querySelector('#search').value===${JSON.stringify(words)}&&!document.querySelector('#web').hidden`, 'the row for the web');
  }, enter = () => sh('input keyevent ENTER'), found = words => w.url('find.example', 's?q=' + words.replace(/ /g, '%20'));
  const find = async words => { await search(words); enter(); game = await Page.at(w.url('find.example')); await on(found(words)); };
  const says = (what, page = game) => until(async () => (await state(page)).says === what, `“${what}”`), off = async () => { await game.run('__shelfPlay.menu()'); assert.equal((await state(game)).open, false); };
  /** This link leads nowhere: the page with the results stays, with a notice in front of it. */
  const stays = async (id, what = STAYS[id], here = found('owls')) => { await go(id); await says(what).catch(e => { throw new Error(`${id}: ${e.message}`); }); assert.equal(await game.run('location.href'), here, id); };
  // Every step finds its own way to the place where it begins, so that one that fails does not take the others with it.
  const step = (name, f) => phone.step(name, async () => { w.slipped(); w.dead.clear(); return f(); }), away = async () => { if (await run('document.hidden')) await game.run('shelfHost.postMessage(\'{"cmd":"leave"}\')'); await shelf(); await run('document.querySelector("#sheet").close()'); };
  const at = async id => { if (await run('!document.hidden')) { await run('document.querySelector("#sheet").close()'); await find('owls'); } const url = id ? w.url(id + '.example', 'page') : found('owls'), here = await game.run('location.href'); if (here === url) return; if (here !== found('owls')) { await game.run(`(location.href='${found('owls')}',1)`); await on(found('owls')); } if (id) { await go(id); await on(url); } };
  /** From the shelf back to the page that is still open. */
  const goOn = async () => { await press('document.querySelector(".note .soft")'); await when('document.hidden', 'the page again'); };

  // ---------- a parent ----------
  await step('a search from the shelf', async () => {
    start(); await open(); await pretend(); await search('owls'); await wait(500); shot('typed'); enter(); game = await Page.at(w.url('find.example')); await on(found('owls')); await wait(900); await white(shot('found'), game); assert.ok(!keys(), 'the keyboard is gone');
    assert.equal(await run('document.hidden'), true); await go('birds'); await on(w.url('birds.example', 'page')); back(); await on(found('owls')); assert.equal((await state(game)).open, false, 'the back key goes back one page'); await go('window'); await on(w.url('birds.example', 'page'), 'birds, instead of a window'); back(); await on(found('owls')); assert.deepEqual(w.slipped(), []);
    await go('owls'); await on(w.url('owls.example', 'page')); await game.run(signIn('parent')); back(); await on(found('owls'));
  });
  await step('what is dangerous stays closed for a parent too, until they say so', async () => {
    await at(); for (const id of ['evil', 'sly', 'turn', 'form']) { await stays(id); if (id === 'evil') { await wait(500); shot('dangerous'); } await off(); } assert.deepEqual(w.slipped(), [], 'nothing was fetched');
    await go('grown'); await on(w.url('grown.example', 'page')); back(); await on(found('owls')); await stays('evil'); sh('input keyevent DPAD_DOWN'); await wait(200); enter(); await sheet('Open it anyway?'); await still('open-anyway'); await finger('Open it anyway'); await on(w.url('evil.example', 'page')); assert.deepEqual(saved().trust, ['evil.example']);
    back(); await on(found('owls')); await game.run('shelfHost.postMessage(\'{"cmd":"leave"}\')'); await shelf(); await still('still-open'); await goOn(); assert.equal(await game.run('location.href'), found('owls'));
    await game.run(`shelfHost.postMessage('{"cmd":"pref","key":"guard","value":false}')`); await game.run('shelfHost.postMessage(\'{"cmd":"leave"}\')'); await shelf(); await wait(500); assert.equal(saved().set.guard, true, 'no page switches the protection off'); w.slipped();
  });

  await step('a page that does not open leaves the one before it', async () => {
    await at(); await go('gone'); await wait(3000); await on(found('owls')); shot('no-page'); assert.equal((await state(game)).open, false); await go('birds'); await on(w.url('birds.example', 'page')); back(); await on(found('owls'));
  });

  // ---------- kids: a parent opens each new site ----------
  await step('a parent chooses what the kids may open', async () => {
    await away(); await run('document.querySelector("#settings").click()'); await run(knob('Parental controls')); await run(knob('Choose a PIN')); await run(pin(PIN)); await run(pin(PIN)); await sheet('Your recovery code'); await run(knob('I wrote it down')); await sheet('Parents');
    await finger('Websites and search'); await sheet('Websites and search'); await still('levels'); await finger('Search, but ask you'); await when('!!document.querySelector("#sheet .many [aria-pressed=true]")', 'the search engines'); await still('level-ask'); await run(knob('‹')); await sheet('Parents'); await run(knob('Games')); await sheet('Games');
    await run(knob('Kids games')); await run(knob('‹')); await finger('Turn on kid mode'); await kids(true); await still('kids-shelf'); await until(() => saved().gate.reach === 1, 'the rules');
  });
  await step('kids search, and ask for each new website', async () => {
    await at(); await wait(700); shot('kids-found'); for (const id of Object.keys(STAYS)) { await stays(id, 'Not on your list'); await off(); } assert.deepEqual(w.slipped(), []);
    await stays('owls', 'Not on your list'); await wait(500); shot('not-on-your-list'); sh('input keyevent DPAD_DOWN'); await wait(200); enter(); await sheet('Enter the PIN'); await run(pin(PIN)); await sheet('Allow this site?'); await when('/knows nothing bad about it/.test(document.querySelector("#sheet").innerText)', 'the word of the safety check'); await still('allow');
    await finger('Allow'); await on(w.url('owls.example', 'page')); await wait(900); shot('allowed'); assert.ok(saved().kid.hosts.includes('owls.example')); await wait(1500); assert.deepEqual(w.slipped(), [], 'nothing of the dangerous parts');
  });

  // ---------- kids: what passes the check opens ----------
  await step('kids open what passes the safety check, and nothing else', async () => {
    await away(); await parent(); await finger('Websites and search'); await sheet('Websites and search'); await finger('Search, and open'); await until(() => saved().gate.reach === 2, 'the rules'); await still('level-check');
    await run(`(()=>{const b=document.querySelector('[aria-label^="Remove owls"]');if(b)b.click()})()`); await until(() => !saved().kid.hosts.includes('owls.example'), 'owls.example off the list'); await run('document.querySelector("#sheet").close()'); await find('owls'); for (const [id, what] of Object.entries(STAYS)) { await stays(id, what); if (/evil|grown|tiktok|ads/.test(id)) { await wait(400); shot('stays-' + id); } await off(); }
    assert.deepEqual(w.slipped(), [], 'nothing was fetched'); await go('owls'); await on(w.url('owls.example', 'page'));
  });
  await step('no part of a page gets around the check', async () => {
    await at('owls'); await game.until('told.length>0', 'the part from a good site'); await wait(2500); assert.deepEqual(await game.run('told'), ['birds.example runs']); assert.deepEqual(w.slipped(), [], 'scripts, pictures, frames, sockets, workers'); assert.equal(await game.run('document.querySelector("#good").naturalWidth>0'), true, 'the good picture'); assert.equal(await game.run('typeof ran'), 'undefined');
    assert.equal(await game.run('typeof RTCPeerConnection'), 'undefined'); assert.equal(await game.run('(()=>{const f=document.createElement("iframe");document.body.append(f);const t=typeof f.contentWindow.RTCPeerConnection;f.remove();return t})()'), 'undefined', 'not even in an empty frame');
    await until(() => saved().kid.asked.some(a => a.part && /youtube/.test(a.url) && a.why === 'video'), 'the word about the part with the film'); await game.run(`document.querySelector('#film').scrollIntoView()`); await wait(900); shot('parts'); await game.run('scrollTo(0,0)'); await game.run('shelfHost.postMessage(\'{"cmd":"leave"}\')'); await shelf(); await wait(500); await run(`shelf.on({ev:'pref',key:'fps',value:false})`); await until(() => { const d = Object.values(saved().kid.stops).at(-1) || {}; return d.bad && d.ad && d.video; }, 'what was stopped, for the parents'); return JSON.stringify(Object.values(saved().kid.stops).at(-1));
  });
  await step('kids type no password on a site that nobody has allowed', async () => {
    if (await run('!!document.querySelector(".note .soft")')) await goOn(); await at('owls'); await touch(q('pass'), 'the field for the password', game); await says('Keep that to yourself'); await wait(600); shot('secret'); assert.ok(!keys(), 'no keyboard'); await off(); await wait(500);
    await touch(q('nick'), 'the field for the name', game); await until(keys, 'the keyboard'); sh('input text Olga'); await game.until(`${q('nick')}.value==='Olga'`, 'the name'); back(); await wait(900);
  });
  await step('a website gets no files and not the clipboard', async () => {
    await at('owls'); await game.run(TRAPS); for (const id of ['photo', 'send']) { await touch(q(id), 'the way to a file, ' + id, game); await says('Keep that to yourself').catch(e => { throw new Error(`${id}: ${e.message}`); }); if (id === 'photo') { await wait(600); shot('no-files'); } await off(); await wait(400); }
    await touch(q('robot'), 'the button for robots', game); await game.until('got.length===4', 'what the page gets'); assert.deepEqual(await game.run('got'), ['copy no', 'paste no', 'write no', 'read no']); assert.ok(mine());
  });
  await step('where a parent has signed in, the kids are not', async () => {
    if (await run('+/Chrome.(\\d+)/.exec(navigator.userAgent)[1]') < 118) return 'this web engine is too old for that';
    const at2 = async who => { await at('owls'); assert.equal(await game.run(signedIn), who); }; await at2('nobody nobody'); await game.run(signIn('kid'));
    await away(); await parent(); await finger('Kid mode'); await kids(false); await until(() => saved().gate.reach === 3, 'the rules'); await at2('parent parent');
    await away(); await parent(); await finger('Turn on kid mode'); await kids(true); await until(() => saved().gate.reach === 2, 'the rules'); await at2('kid kid');
  });
  await step('nothing is saved on the device', async () => {
    await at('owls'); await go('on'); await on(w.url('birds.example', 'page')); await game.run(`(location.href='${found('owls')}',1)`); await on(found('owls')); const files = () => sh('ls -R /sdcard/Download 2>/dev/null | grep -c apk || true'); const before = files(); await go('file'); await wait(2500); shot('no-download'); assert.equal(files(), before); assert.equal(await game.run('location.href'), found('owls')); assert.ok(mine());
  });
  await step('when nobody answers, new websites stay closed', async () => {
    await at(); w.dead.add('a').add('b'); await stays('fresh', 'Not checked yet'); await wait(400); shot('not-checked'); w.dead.clear(); sh('input keyevent DPAD_DOWN'); await wait(200); enter(); await on(w.url('fresh.example', 'page')); back(); await on(found('owls'));
  });
  await step('parents see what was open, and close it', async () => {
    await at(); await game.run('shelfHost.postMessage(\'{"cmd":"leave"}\')'); await shelf(); await wait(1500); await parent(); await finger('Activity'); await sheet('Activity'); await run('document.querySelector("#sheet .went").scrollIntoView()'); await still('activity'); const seen = await run('[...document.querySelectorAll("#sheet .went")].map(r=>r.innerText).join("\\n")'), text = await run('document.querySelector("#sheet").innerText');
    for (const t of [/🔍 owls/, /birds\.example/, /owls\.example/]) assert.match(seen, t); assert.doesNotMatch(seen, /evil|sly|grown|ads\.|tiktok|youtube|croxy/, 'what was stopped was not open'); assert.match(text, /advertisement/);
    await run(`document.querySelector('[aria-label="Close birds.example"]').click()`); await run(knob('‹')); await run('document.querySelector("#sheet").close()'); await goOn(); await stays('birds', 'A parent has closed this'); await off();
  });
  await step('the safety check', async () => {
    await away(); await parent(); await finger('Safety check'); await sheet('Safety check'); await when('!/Trying it now/.test(document.querySelector("#sheet").innerText)', 'the answers', 40000); await still('safety'); const text = await run('document.querySelector("#sheet").innerText'); assert.deepEqual((await run('[...document.querySelectorAll("#sheet .check>b")].map(b=>b.textContent)')).slice(0, 5), ['✓', '✓', '✓', '✓', '✓'], text);
    await run('document.querySelector("#sheet").scrollTo(0,9999)'); await still('safety-more'); return text.replace(/\s+/g, ' ').match(/ON THIS.*?(?=IN ALL OTHER)|ON THIS.*/)?.[0].slice(0, 300);
  });
  await step('the games of the shelf need no gate', async () => {
    await away(); w.dead.add('a').add('b').add('c'); await press('document.querySelector("#grid .card")'); game = await Page.at('https://thearcadeshelf.com/'); await game.until('!!window.__shelfPlay&&document.readyState==="complete"', 'the game', 40000); await wait(1500); shot('game'); await game.run('shelfHost.postMessage(\'{"cmd":"leave"}\')'); await shelf(); w.dead.clear();
  });

  // ---------- the real web ----------
  phone.recover = async () => { phone.gone(); await again().catch(() => {}); };      // no more pretend services, also after a step that failed
  // The web engine lists a page under its new address before that is there. So the page itself has to say where it is, or a slow search is taken for the page before it.
  const real = async (words, url) => { await away(); await search(words); enter(); game = await Page.at(url); await game.until(`${url.test ? `${url}.test(location.href)` : `location.href.startsWith(${JSON.stringify(url)})`}&&document.readyState==="complete"&&!!window.__shelfPlay`, String(url), 60000); };
  await step('the real services answer', async () => {
    await again(); await run(`shelf.on({ev:'pref',key:'fps',value:false})`); assert.equal(await run('typeof shelfTest'), 'undefined'); await until(() => /cloudflare/.test(JSON.stringify(saved().gate.ask)), 'the real rules'); await parent(); await finger('Safety check'); await sheet('Safety check'); await when('!/Trying it now/.test(document.querySelector("#sheet").innerText)', 'the answers', 40000); await still('safety-real');
    const marks = (await run('[...document.querySelectorAll("#sheet .check>b")].map(b=>b.textContent)')).slice(0, 3); assert.deepEqual(marks, ['✓', '✓', '✓'], await run('document.querySelector("#sheet").innerText')); await run('document.querySelector("#sheet").close()');
  });
  await step('a real search', async () => {
    const t0 = Date.now(); await real('volcano', /^https:\/\/(www|m)\.kiddle\.co\//); const s = ((Date.now() - t0) / 1000).toFixed(1); await wait(4000); shot('kiddle'); assert.match(await game.run('location.href'), /^https:\/\/(www|m)\.kiddle\.co\/s\.php\?q=volcano/); const text = await game.run('document.body.innerText'); assert.match(text, /volcan/i);
    await game.run(`(location.href='https://malware.testcategory.com/',1)`); await says('This site is dangerous'); await off(); await game.run(`(location.href='http://nudity.testcategory.com/',1)`); await says('Not for children'); await wait(400); shot('kiddle-stays'); await off(); assert.match(await game.run('location.hostname'), /kiddle/);
    await game.run('shelfHost.postMessage(\'{"cmd":"leave"}\')'); await shelf(); return `${s} s from the first letter to the page. Stopped: ${JSON.stringify(Object.values(saved().kid.stops).at(-1))}`;
  });
  await step('real websites, and what Google itself knows as dangerous', async () => {
    await real('spaceplace.nasa.gov', 'https://spaceplace.nasa.gov/'); await wait(3000); shot('nasa'); assert.match(await game.run('document.title'), /NASA/i); await game.run(`(location.href='http://example.com/',1)`); await on('https://example.com/', 'example.com, with https although nobody has typed that');
    // An address that is built into every web engine for tests like this one, and a page of Google's own for the same. Without Google's services on the device they may do nothing. Where one was stopped, the page before it is still there.
    const said = []; for (const url of ['chrome://safe-browsing/match?type=malware', 'https://testsafebrowsing.appspot.com/s/malware.html']) {
      await game.send('Page.navigate', { url }).catch(() => {}); await wait(5000); shot('safe-browsing'); assert.equal(await run('document.hidden'), true, 'the page, and not the shelf');
      const past = await game.send('Page.getNavigationHistory'), now = past.entries[past.currentIndex].url, words = (await state(game).catch(() => ({}))).says; if (now !== url) assert.equal(now, 'https://example.com/', 'the page before stays'); said.push(`${new URL(url).hostname}: ${now === url ? 'opened' : words || 'stopped'}`); if (words) await off();
    }
    return said.join(', ');
  });
  await step('the other search engines, made safe for kids', async () => {
    const all = []; for (const [name, site] of Object.entries(OTHERS)) {
      await away(); await parent(); await finger('Websites and search'); await sheet('Websites and search'); await run(knob(name)); await until(() => saved().gate.ok.some(h => h.includes(name.toLowerCase())), 'the rules'); if (name === 'Google') await still('level-google'); const at = await real('volcano', site).then(() => game.run('location.href')).catch(e => e.message); if (!site.test(at)) { shot('silent-' + name.toLowerCase()); if (await answers(name)) throw new Error(`${name} does not open: ${at}`); all.push(`${name} does not answer this computer`); continue; } await until(async () => { const r = await game.run(reads); return r.found || r.robot; }, 'the results', 15000).catch(() => {}); await wait(1500); shot('kids-' + name.toLowerCase());
      const r = await game.run(reads); all.push(`${name}: ${JSON.stringify(r)}`); if (r.robot || !r.found) continue; if (name === 'DuckDuckGo') { assert.doesNotMatch(r.safe, /moderate|off/, all.at(-1)); assert.doesNotMatch(r.ai, /assist/, all.at(-1)); await game.run(`(location.href='https://duck.ai/',1)`); await says('AI chats are closed'); await off(); }
      const chat = { DuckDuckGo: '/?q=volcano&ia=chat', Google: '/search?q=volcano&udm=50', Bing: '/copilotsearch?q=volcano' }[name]; await game.run(`(window.before=1,location.href='${chat}',1)`); const where = await game.until(`!window.before&&document.readyState!=='loading'&&!!window.__shelfPlay&&location.href`, 'the chat', 30000);
      if (name === 'Google' && !where.includes('udm=50')) { all.push('Google has no chat for this browser, and leads to ' + where); continue; }
      await says('AI chats are closed'); await wait(600); shot('no-chat-' + name.toLowerCase()); enter(); await until(async () => !(await state(game).catch(() => ({ says: 1 }))).says, 'the results again', 20000);
    }
    return all.join(' · ');
  });
  await step('without kid mode only what is dangerous is closed', async () => {
    await again(); await parent(); await finger('Kid mode'); await kids(false); await until(() => saved().gate.reach === 3, 'the rules'); await run('document.querySelector("#sheet").close()'); await search('malware.testcategory.com'); enter(); await sheet('This site is dangerous'); await still('parent-dangerous'); await run(knob('OK'));
    let silent = ''; try { await real('pages in the web', 'https://duckduckgo.com/'); await wait(3000); shot('duck'); } catch (e) { if (await answers('DuckDuckGo')) throw e; silent = 'DuckDuckGo does not answer this computer. '; }
    await real('example.com', 'https://example.com/'); await game.run(TRAPS); await touch(q('robot'), 'the button for robots', game); await wait(2000); const got = await game.run('got'); assert.ok(got.length > 1 && !got.includes('paste') && !got.includes('read'), 'nobody has allowed it to look at the clipboard: ' + got); return silent + got.join(', ');
  });
  w.close();
}

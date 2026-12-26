// One try, no part of the rounds: version 1.3 the way a family uses it, then the new app over it. NEW_APK names the new one.
import assert from 'node:assert/strict';
import { tools } from './kid.mjs';
import { pin, PIN, press as knob, sites, type } from './sites.mjs';

export default async function update(phone) {
  const { ID, API, Page, adb, sh, quiet, wait, until, shot, still, start, tap, back, front, step } = phone, NEW = process.env.NEW_APK;
  const site = await sites(), t = tools(phone), { run, when, sheet, kids, press, finger, mode, mine, home, out, saved, open, parent, gotIt, homeApp, homeStays, leadHere, exit, enter, native, tapOn, tryOut, reboot, settled } = t;
  const about = () => sh(`dumpsys package ${ID}`), version = () => about().match(/versionName=(\S+)/)[1], since = () => about().match(/firstInstallTime=(.*)/)[1].trim(), packs = () => sh(`ls /data/data/${ID}/no_backup/packs`).split(/\s+/).filter(Boolean).sort();
  const said = () => run('document.querySelector(".brand").textContent.replace(/\\s+/g,"")+" | "+document.title'), leave = async () => { await game.run('(shelfHost.postMessage(\'{"cmd":"leave"}\'),1)').catch(() => {}); game.close(); await when('!document.hidden', 'the shelf'); };
  const card = id => `[...document.querySelectorAll('.card')].find(c=>c.dataset.id===${JSON.stringify(id)})`, look = word => run(`(()=>{const s=document.querySelector('#search');s.value=${JSON.stringify(word)};s.dispatchEvent(new Event('input',{bubbles:true}));return 1})()`);
  const play = async () => { game = await Page.at('https://thearcadeshelf.com/nailit'); await game.until('!!window.__shelfPlay&&document.readyState==="complete"', 'the game', 40000); await wait(1200); };
  const website = async () => { await press('document.querySelector("[data-c=site] .card")'); game = await Page.at(site.good); await game.until(`!!document.querySelector('#one')&&!!window.__shelfPlay&&document.readyState==='complete'`, 'the website', 30000); await wait(800); };
  const choices = k => { const { log, asked, ...rest } = k; return rest; };       // what a parent has chosen. The time that was played goes on, of course
  const drawer = async name => { sh('am start -W -a android.intent.action.MAIN -c android.intent.category.HOME ' + (homeApp().includes(ID) ? '-n ' + launcher : '')); await wait(1500); sh('input swipe 360 1400 360 300 250'); await wait(1800); shot(name); };
  let game, code, before, had, born, launcher;

  await step('version 1.3: a game with something saved, a PIN, a website, the search, the lock', async () => {
    adb('reverse', `tcp:${site.port}`, `tcp:${site.port}`); sh('settings put secure immersive_mode_confirmations confirmed'); launcher = homeApp(); await drawer('old-name'); home(); start(); await open(); assert.equal(version(), '1.3'); assert.match(await said(), /ARCADESHELF \| Arcade Shelf$/i); born = since(); shot('old-shelf');
    await look('nail it'); await when('!!' + card('nailit'), 'the card'); await press(card('nailit')); await play(); await game.run(`(localStorage.setItem('from-1.3','42'),1)`); await leave(); await look('');
    await press('document.querySelector("#lock")'); await sheet('Parental controls'); await run(knob('Choose a PIN')); await run(pin(PIN)); await run(pin(PIN)); await sheet('Your recovery code'); code = (await run('document.querySelector("#sheet .code").textContent')).replace(/\D/g, ''); await run(knob('I wrote it down')); await sheet('Parents');
    await run(knob('Games')); await sheet('Games'); await run(knob('None')); await run(`(document.querySelector('#sheet input[data-g=nailit]').click(),1)`); await run(knob('‹')); await sheet('Parents');
    await run(knob('Websites')); await run(type(site.good)); await run(knob('Allow')); await when('/All its pages/.test(document.querySelector("#sheet").innerText)', 'the site on the list'); await finger('Search, and open what passes'); await until(() => saved().kid.reach === 2, 'the search'); await run(knob('‹')); await sheet('Parents');
    await finger('Lock and ways out'); await sheet('Lock and ways out'); await leadHere(() => shot('old-home-question')); await run(knob('‹')); await sheet('Parents');
    await finger('Lock this'); await tryOut(); await sheet('Parents'); await finger('🔒 Lock this'); await kids(true); await gotIt(); await wait(500); shot('old-kids');
    await website(); await game.run(`(localStorage.setItem('from-1.3','7'),1)`); await leave(); await wait(8000); await until(() => saved().kid.on && saved().kid.sites[0].n === 'Little Bird', 'the saved settings');
    before = saved(); had = packs(); return `allowed: ${before.kid.allow} and ${before.kid.sites.map(s => s.h)}. Stored: ${had.map(p => p.replace(/-[0-9a-f]+\.zip$/, '')).join(', ')}. Home: ${homeApp()}`;
  });
  await step('a parent unlocks it, and the new app goes over the old one', async () => {
    await exit(); await enter(PIN); await native('What would you like to do?'); shot('old-unlock'); await tapOn('Unlock this phone'); await until(() => mode() === 'NONE' && out(), 'the home screen'); before = saved(); assert.equal(before.kid.on, false);
    phone.gone(); const word = adb('install', '-r', NEW); assert.match(word, /Success/); assert.equal(version(), '1.4'); assert.equal(since(), born, 'the same installation'); assert.ok(homeApp().includes(ID), 'the home button: ' + homeApp()); await drawer('new-name'); return word.split('\n').pop();
  });
  await step('the new name and gator, and everything else as it was', async () => {
    start(); await open(); assert.match(await said(), /^KIDIGATOR \| Kidigator$/); assert.equal(await run('document.querySelector(".mark img").naturalWidth'), 102); await still('new-shelf');
    assert.deepEqual(choices(saved().kid), choices(before.kid)); for (const p of had.filter(p => !p.startsWith('_app'))) assert.ok(packs().includes(p), 'gone: ' + p);
    const others = Object.keys(before).filter(k => k !== 'kid' && JSON.stringify(before[k]) !== JSON.stringify(saved()[k])); return `packs: ${packs().join(' ')}. Other fields that changed: ${others.join(' ') || 'none'}`;
  });
  await step('one tap locks it again, with the old PIN', async () => { await press('document.querySelector("#lock")'); await kids(true); await gotIt(); await homeStays(); await wait(500); await still('new-kids'); });
  await step('the game goes on where it was, without internet', async () => {
    quiet(() => sh('cmd connectivity airplane-mode enable')); await wait(2500);
    try { await press(card('nailit')); await play(); assert.equal(await game.run(`localStorage.getItem('from-1.3')`), '42'); shot('new-game'); await leave(); } finally { quiet(() => sh('cmd connectivity airplane-mode disable')); await wait(4000); }
  });
  await step('the website still knows its visitor', async () => { adb('reverse', `tcp:${site.port}`, `tcp:${site.port}`); await website(); assert.equal(await game.run(`localStorage.getItem('from-1.3')`), '7'); shot('new-website'); await leave(); });
  await step('the old PIN opens the parents area, the old code the number pad', async () => {
    await parent(); await still('new-parents'); await run('(document.querySelector("#sheet").close(),1)'); await exit(); await enter(code); await native('What would you like to do?'); shot('new-code'); await tapOn('Unlock this phone'); await until(() => mode() === 'NONE' && out(), 'the home screen');
    start(); await open(); await kids(false); await press('document.querySelector("#lock")'); await kids(true); await gotIt();
  });
  await step('an update while the device is locked leaves nobody outside', async () => {
    const was = saved(); phone.gone(); assert.match(adb('install', '-r', NEW), /Success/); await wait(4000); const first = `${front()} ${mode()}`; shot('locked-update'); if (!mine()) { home(); await wait(2500); } shot('locked-update-home');
    let more = ''; if (!mine() && mode() === 'PINNED') { more = '. Android 11 has pinned its own home screen, and starts nothing until a restart'; await reboot(() => adb('reverse', `tcp:${site.port}`, `tcp:${site.port}`)); await settled(); shot('locked-update-restarted'); } if (!mine()) start(); await open(); await kids(true); if (mode() !== 'PINNED') await gotIt(); await homeStays(); assert.deepEqual(choices(saved().kid), choices(was.kid)); await parent(); shot('locked-update-parents'); return 'first: ' + first + more;
  });
}

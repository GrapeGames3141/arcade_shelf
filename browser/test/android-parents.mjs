// Kid mode on a real Android, the way a family uses it: no Chrome, the PIN under a finger, the websites, the time, a device that is
// held, a restart, the full lock, Android's own questions for a parent, and no web engine.
//   node browser/test/android.mjs app.apk parents
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { boxes } from './png.mjs';
import { pin, PIN, press as knob, sites, title, type } from './sites.mjs';

export default async function parents(phone) {
  const { ID, APP, API, Page, adb, sh, quiet, wait, until, shot, still, start, stop, back, state, button, tap, front, calm, step, touch } = phone;
  const site = await sites(), reach = () => adb('reverse', `tcp:${site.port}`, `tcp:${site.port}`);
  const run = code => phone.lib.run(code), when = (code, what, ms) => phone.lib.until(code, what, ms), sheet = text => when(title(text), `“${text}”`), kids = on => when(`document.body.classList.contains("kids")===${on}`, 'kid mode ' + (on ? 'on' : 'off'));
  // On a slow emulator a tap can hit nothing while a window of Android goes away, or a notice that the app "isn't responding". So the page counts what arrives.
  const press = async (what, name = what) => { for (let i = 1; ; i++) {
    calm(); const before = await run('window.taps??(addEventListener("click",()=>{taps++},true),window.taps=0)'); await touch(what, name);
    if (await until(async () => await run('taps') !== before, 'the tap', 2500).catch(() => false) || i > 2) return; console.log(`     the tap on ${name} did not arrive. In front: ${front()}`);
  } };
  const finger = text => press(`[...document.querySelectorAll('#sheet button,#sheet label')].find(b=>b.innerText.trim().startsWith(${JSON.stringify(text)}))`, `“${text}”`), fingers = async digits => { for (const d of digits) await press(`[...document.querySelectorAll('#sheet .pad button')].find(b=>b.textContent===${JSON.stringify(d)})`, 'the key ' + d); };
  const mode = () => quiet(() => sh('dumpsys activity activities | grep -m1 mLockTaskModeState')).match(/mLockTaskModeState=(\w+)/)?.[1] || '?', mine = () => front().includes(ID + '/'), home = () => sh('input keyevent HOME');
  const file = `/data/data/${ID}/files/state.json`, saved = () => JSON.parse(sh('cat ' + file));
  const open = async () => { await until(async () => { if (phone.lib) phone.lib.close(); phone.lib = await Page.at(APP); await wait(600); return run('document.querySelectorAll(".card").length>3||!!document.querySelector(".stop")||!!document.querySelector("[data-c=site] .card")'); }, 'the shelf', 60000); };
  // A device with a screen lock shows it as soon as a pinned app ends. After "force stop" that takes Android five seconds, and until then it starts nothing.
  const LOCK = '1234', locked = () => /KeyguardShowing=true/.test(quiet(() => sh('dumpsys activity activities | grep KeyguardShowing'))); let secured = false;
  // A slow emulator can lose digits that come while its PIN pad still opens. Then once more: half a PIN only empties the pad, and only the fifth wrong one shuts it.
  const typed = async (digits, done, what, pad = () => {}) => { for (let i = 1; ; i++) { calm(); await pad(); sh('input text ' + digits); await wait(500); sh('input keyevent ENTER'); try { return await until(done, what, 8000); } catch (e) { if (i > 3) throw e; } } };
  const unlock = async () => { if (locked()) await typed(LOCK, () => !locked(), 'the end of the lock screen', async () => { sh('input keyevent WAKEUP'); sh('wm dismiss-keyguard'); await wait(2000); }); };
  const ended = async () => { await until(() => mode() === 'NONE', 'the end of the pin', 30000); if (secured) await until(locked, 'the lock screen', 15000); await wait(700); await unlock(); };
  const again = async () => { const held = mode() === 'PINNED'; stop(); if (held) await ended(); else await wait(700); start(); await open(); }, parent = async () => { await run('document.querySelector("#parents").click()'); await sheet('Enter the PIN'); await run(pin(PIN)); await sheet('Parents'); };
  // Android's own questions are windows of the system. After a restart it puts the one about pinning up twice. Looking for its button takes seconds, and a tap after it has gone would start a game behind it.
  const asking = () => [...new Set(quiet(() => sh('dumpsys window windows')).match(/Window\{\w+ u\d+ ScreenPinningConfirmation\}/g))].sort().join();
  const press2 = async (what, name = what, ms = 40000) => tap(await until(() => { const old = asking(), at = button(what, '--windows'); return at && asking() === old && at; }, name, ms));
  const PINNING = 'com.android.systemui:id/screen_pinning_', gotIt = async () => { for (let i = 0, open = true; open; i++) { await press2(PINNING + 'ok_button', 'the question of Android'); if (await until(() => mode() === 'PINNED', 'the pin', 8000).catch(() => false)) return; open = i < 2 && button(PINNING + 'ok_button', '--windows'); } await until(() => mode() === 'PINNED', 'the pin'); };
  const reboot = async () => {
    phone.gone(); quiet(() => adb('reboot')); await wait(10000); adb('wait-for-device'); await until(() => sh('getprop sys.boot_completed') === '1', 'Android after the restart', 240000);
    quiet(() => adb('root')); await wait(1500); adb('wait-for-device'); reach(); console.log(`     after the restart: patience ${sh('getprop ro.hw_timeout_multiplier') || 1}`); sh('input keyevent WAKEUP'); quiet(() => sh('wm dismiss-keyguard'));
  };
  const settled = () => wait(9000);                 // a few seconds after a restart, Android starts every screen again, because its colours have come
  phone.recover = async () => { phone.gone(); await again().catch(() => {}); await unlock(); start(); await open(); await wait(2500); const go = button(PINNING + 'ok_button', '--windows'); if (go) tap(go); await wait(1500); };
  const homeApp = () => quiet(() => sh('cmd package resolve-activity --brief -a android.intent.action.MAIN -c android.intent.category.HOME')).split('\n').pop();
  let game;

  await step('Chrome is switched off, and the app does not need it', async () => {
    const all = sh('pm list packages') + '\n', there = all.includes('package:com.android.chrome\n'); for (const p of ['com.android.chrome', 'org.chromium.webview_shell']) if (all.includes(`package:${p}\n`)) sh('pm disable-user --user 0 ' + p); reach();
    sh('settings put secure immersive_mode_confirmations confirmed');         // the notice about the full screen has its place in the ordinary round
    start(); await open();
    if (/No activity/.test(quiet(() => sh('cmd package resolve-activity --brief -a android.intent.action.VIEW -c android.intent.category.BROWSABLE -d https://thearcadeshelf.com/')))) { await press('document.querySelector("#settings")'); await finger('Website'); await when('/no other browser/.test(document.querySelector("#toast").textContent)', 'the word about other browsers'); assert.ok(mine()); await run('document.querySelector("#sheet").close()'); }
    return `${there ? 'Chrome is off' : 'this Android has no Chrome'}. ${quiet(() => sh('dumpsys webviewupdate')).match(/Current WebView package[^:]*: *(.*)/)?.[1]} shows the pages`;
  });

  // ---------- a parent sets it up ----------
  let code = '';
  await step('a parent chooses a PIN with a finger, and one website', async () => {
    await press('document.querySelector("#settings")'); await finger('Parental controls'); await still('begin'); await finger('Choose a PIN');
    await sheet('Choose a PIN'); await fingers([...PIN, 'OK']); await sheet('The same PIN again'); await fingers(PIN); await sheet('Your recovery code'); await still('recovery-code');
    code = (await run('document.querySelector("#sheet .code").textContent')).replace(/\D/g, ''); assert.equal(code.length, 12); await finger('I wrote it down'); await sheet('Parents'); await still('parents');
    await finger('Websites'); await sheet('Websites'); await run(type(site.good)); await finger('Allow'); await when('/All its pages/.test(document.querySelector("#sheet").innerText)', 'the site on the list'); await still('websites');
    await run(knob('‹')); await sheet('Parents'); await finger('Turn on kid mode'); await kids(true); await when('!!document.querySelector("[data-c=site] .card")', 'the website on the shelf'); await still('kids-shelf');
    await until(() => saved().kid.on && saved().kid.hosts.includes('localhost'), 'the saved settings');
  });

  // ---------- websites ----------
  const on = (id, what = id) => game.until(`!!document.querySelector('#${id}')&&!!window.__shelfPlay&&document.readyState==='complete'`, 'the page ' + what, 30000), go = id => game.run(`(document.querySelector('#${id}').click(),1)`);
  const says = (what = 'Not on your list') => until(async () => (await state(game)).says === what, `“${what}”`), off = async () => { await game.run('__shelfPlay.menu()'); assert.equal((await state(game)).open, false); await wait(300); };
  const stays = async (id, by = go) => { await by(id); await says().catch(e => { throw new Error(`${id}: ${e.message}`); }); assert.equal(await game.run('location.hostname'), 'localhost', id); if (id === 'away') { await wait(500); shot('blocked'); } await off(); };
  await step('only the website that parents allow, on every way', async () => {
    await press('document.querySelector("[data-c=site] .card")'); game = await Page.at(site.good); await on('one'); await wait(1200); shot('website'); await until(() => { const s = saved().kid.sites[0]; return s.n === 'Little Bird' && /^data:image/.test(s.pic || ''); }, 'its name and icon');
    await go('next'); await on('two'); back(); await on('one'); assert.equal((await state(game)).open, false, 'the back key goes back in a website');
    for (const id of ['away', 'turn', 'script', 'send', 'window']) await stays(id);
    await game.run(`(location.href='/meta',1)`); await on('soon'); await says(); await off(); assert.equal(await game.run('location.pathname'), '/meta'); await game.run('(history.back(),1)'); await on('next', 'one');
    await go('window2'); await on('two', 'two, instead of a window'); await go('one'); await on('next', 'one'); await go('send2'); await on('sent'); await game.run('(history.back(),1)'); await on('next', 'one');
    assert.deepEqual(site.asked.filter(a => /^127/.test(a)), [], 'nothing was fetched from the other site');
  });
  await step('a part from another site is not even fetched', async () => {
    await game.run(`(location.href='/parts',1)`); await on('parts'); await until(() => saved().kid.asked.some(a => a.part), 'the word about the part'); await wait(900); const drawn = boxes(shot('part')); assert.ok(drawn > 60000, `the page does not show why the part is missing (${drawn})`);
    assert.deepEqual(await game.run('told'), [], 'it ran'); assert.equal((await state(game)).open, false, 'no card for a part'); assert.deepEqual(site.asked.filter(a => /^127/.test(a)), [], 'it was fetched');
    await game.run(`(location.href='/late',1)`); await on('late', 'late, although its forbidden part comes last'); await game.run('(history.back(),1)'); await on('parts'); await game.run('(history.back(),1)'); await on('next', 'one');
  });
  await step('a form that a page sends on to another site ends the visit', async () => {
    await go('send3').catch(() => {}); await when('!document.hidden', 'the shelf'); await sheet('Not on your list'); await still('sent-on'); await run(knob('OK'));
    await press('document.querySelector("[data-c=site] .card")'); game = await Page.at(site.good); await on('one');
  });
  await step('no way into other apps', async () => {
    for (const url of ['intent://x#Intent;action=android.settings.SETTINGS;end', 'intent://example.com/#Intent;scheme=https;end', 'tel:123', 'mailto:a@example.com', 'market://details?id=com.android.chrome', 'sms:123', 'file:///sdcard/', 'content://settings/system']) {
      await game.run(`(location.href=${JSON.stringify(url)},1)`).catch(() => {}); await wait(500); assert.ok(mine(), `${url} opened ${front()}`); assert.equal(await game.run('location.hostname'), 'localhost', url); if ((await state(game)).open) await off();
    }
    await game.run(`(()=>{const f=document.createElement('input');f.type='file';document.body.append(f);f.click()})()`); await wait(1500); assert.ok(mine(), 'a file chooser: ' + front());
    // A question of the page has a text field of Android itself. A long press there chooses a word, without the menu that leads to other apps.
    await game.run(`(setTimeout(()=>{window.said=prompt('What is this?','elephant')},50),1)`); const [x, y] = await until(() => button('elephant'), 'the question of the page', 40000); sh(`input swipe ${x >> 1} ${y} ${x >> 1} ${y} 900`); await wait(1500); shot('question-of-a-page');
    assert.ok(!['Share', 'Copy', 'Select all'].some(t => button(t, '--windows')), 'a menu over the chosen word'); await press2('android:id/button1'); await game.until('window.said', 'the answer'); assert.equal(await game.run('window.said'), 'elephant');
  });
  await step('a page that is broken does not end the visit', async () => { await go('next'); await on('two'); await go('one'); await on('dead', 'one'); await go('dead'); await wait(1500); await on('one'); shot('broken'); assert.equal(await game.run('location.hostname'), 'localhost'); assert.ok(await run('document.hidden')); });
  await step('“Ask a parent” opens the page', async () => {
    await go('away'); await says(); sh('input keyevent DPAD_DOWN'); await wait(200); sh('input keyevent ENTER'); await sheet('Enter the PIN'); await still('ask'); await run(pin(PIN)); await sheet('Allow this site?'); await still('allow'); await run(knob('Only today'));
    await on('else', 'that was asked for'); assert.equal(await game.run('location.hostname'), '127.0.0.1'); await game.run(`(location.href='${site.good}parts',1)`); await on('parts'); await game.until('told.includes("it runs")', 'the part, now that it is allowed');
    await game.run('shelfHost.postMessage(\'{"cmd":"leave"}\')'); await when('!document.hidden', 'the shelf');
    stop(); start(); await open(); assert.ok(saved().kid.hosts.includes('127.0.0.1'), 'it is still today');
  });

  // ---------- the time ----------
  const change = how => { const s = saved(), here = join(tmpdir(), 'state.json'); how(s); writeFileSync(here, JSON.stringify(s)); adb('push', here, '/data/local/tmp/state.json'); sh(`cat /data/local/tmp/state.json > ${file}`); };
  await step('the time is up in the middle of a website', async () => {
    stop(); await wait(500); const day = sh('date +%Y-%m-%d'); change(s => { Object.assign(s.kid.time, { week: 15, end: 15 }); s.kid.log = { [day]: { 'site:localhost': 15 * 60 - 45 } }; s.kid.today.day = '2026-01-01'; });
    start(); await open(); await until(() => !saved().kid.hosts.includes('127.0.0.1'), 'the end of “only today”'); assert.match(await run('document.querySelector("#left").innerText'), /^1 min left/); await still('one-minute'); await press('document.querySelector("[data-c=site] .card")'); game = await Page.at(site.good); await on('one'); const t = Date.now();
    await when('/Time is up for today/.test(document.body.innerText)&&!document.hidden', 'the end', 90000); const s = Math.round((Date.now() - t) / 1000); await still('time-up'); assert.equal(await run('document.querySelectorAll(".card").length'), 0);
    start('-a play --es id popquiz'); await wait(1000); assert.equal(await run('document.hidden'), false, 'no game starts now');
    await press('document.querySelector(".stop button")'); await sheet('Enter the PIN'); await fingers(PIN); await sheet('More time'); await still('more-time'); await finger('15 minutes'); await when('!!document.querySelector("[data-c=site] .card")', 'the shelf again'); return `after ${s} s`;
  });

  // ---------- the PIN ----------
  await step('five wrong PINs, and the recovery code', async () => {
    await press('document.querySelector("#parents")'); await sheet('Enter the PIN');
    for (let i = 0; i < 5; i++) { await run(pin('1357', false)); await when(i < 4 ? '/not right/.test(document.querySelector("#sheet .bad").textContent)' : '/Wait 1 minute/.test(document.querySelector("#sheet .bad").textContent)', 'the refusal'); } await still('wrong');
    await run(pin(PIN)); assert.equal(await run(title('Enter the PIN')), true, 'not even the right one for a minute'); await again(); await run('document.querySelector("#parents").click()'); await run(pin(PIN)); assert.equal(await run(title('Enter the PIN')), true, 'a restart does not help');
    await run(knob('Forgot the PIN?')); await sheet('Recovery code'); await run(pin('000000000000', false)); await when('/not right/.test(document.querySelector("#sheet .bad").textContent)', 'the refusal of a wrong code'); await run(pin(code, false)); await sheet('Choose a PIN'); await run(pin(PIN)); await run(pin(PIN)); await sheet('Your recovery code');
    code = (await run('document.querySelector("#sheet .code").textContent')).replace(/\D/g, ''); await run(knob('I wrote it down')); back(); await when('!document.querySelector("#sheet").open', 'the back key closes the sheet');
  });

  // ---------- holding the device ----------
  await step('the device is held in the app', async () => {
    await parent(); await finger('Lock this'); await sheet('Lock this'); await still('lock'); await finger('Stay in this app');
    await until(() => button(PINNING + 'ok_button', '--windows'), 'the question of Android', 40000); shot('pin-question'); await press2(PINNING + 'cancel_button', '“No thanks”'); await wait(1500); await gotIt();            // "No thanks" is not up to the children
    await run('document.querySelector("#sheet").close()'); await still('held'); for (const k of ['HOME', 'APP_SWITCH', 'BACK']) { sh('input keyevent ' + k); await wait(1200); assert.ok(mine(), `${k} leads to ${front()}`); }
    quiet(() => sh('am start -n com.android.settings/.Settings')); await wait(1500); assert.ok(mine(), 'another app came in front: ' + front());
    await press('document.querySelector("[data-c=site] .card")'); game = await Page.at(site.good); await on('one'); home(); await wait(1000); assert.ok(mine(), 'the home button in a website'); await game.run('shelfHost.postMessage(\'{"cmd":"leave"}\')'); await when('!document.hidden', 'the shelf');
  });
  // Family Link and other parental controls pause an app that is blocked or out of time. Android itself does the rest.
  const paused = on => sh(`pm ${on ? 'suspend' : 'unsuspend'} ${ID} 2>&1`);
  await step('other parental controls can pause a pinned app', async () => {
    phone.gone(); const said = paused(true); assert.match(said, /state: true/, said); await until(() => mode() === 'NONE' && !mine(), 'the end of the pin'); const t = Date.now(); await until(() => !quiet(() => sh('dumpsys window windows | grep "Window #"')).includes(ID + '/'), 'the end of its window'); const s = ((Date.now() - t) / 1000).toFixed(1); await wait(1500); shot('paused');
    quiet(() => sh(`am start -n ${ID}/.Main`)); await wait(4000); shot('paused-start'); const now = front(); assert.ok(!mine(), 'in front: ' + now); assert.equal(mode(), 'NONE'); back(); paused(false); start(); await open(); await kids(true); await gotIt(); return `its window is gone ${s} s after the pin, and a start leads to ${now.slice(-70)}`;
  });
  await step('the home button leads here', async () => {
    const before = homeApp(); await parent(); await finger('Lock this'); await finger('Home button leads here'); await until(() => button('Arcade Shelf', '--windows'), 'the question for a home screen', 40000); shot('home-question'); await press2('Arcade Shelf'); await wait(700); await press2('android:id/button1', '“Set as default”');
    await until(() => homeApp().includes(ID), 'the new home screen'); await gotIt(); assert.match(paused(true), /state: false/, 'Android never pauses the home screen'); await still('lock-home'); await finger('Leave for a moment'); await until(() => !mine() && /[Ll]auncher/.test(front()), 'the other home screen'); await wait(800); shot('left'); assert.equal(mode(), 'NONE');
    home(); await until(mine, 'the shelf, from the home button'); await gotIt(); return `${before} before, ${homeApp()} now`;
  });
  await step('after a restart the shelf is there by itself, and holds the device', async () => {
    const t = Date.now(); await reboot(); await until(mine, 'the app in front', 120000); const s = Math.round((Date.now() - t) / 1000); await settled(); await open(); await kids(true); await gotIt(); await still('restarted'); home(); await wait(1000); assert.ok(mine()); return `${s} s`;
  });

  // The app ends, without a word: too little memory, or a new version of the web engine. SEGV: it crashes.
  const pid = () => quiet(() => sh('pidof ' + ID)).split(' ')[0], end = how => { const old = pid(); phone.gone(); sh(`kill -${how} ${old}`); return old; };
  const back2 = async old => { const t = Date.now(); await until(() => { const now = pid(); return now && now !== old && mine(); }, 'the app, by itself', 40000); const s = ((Date.now() - t) / 1000).toFixed(1); await open(); await kids(true); return s; };
  const out = () => /[Ll]auncher/.test(front()), leaves = async (when = '') => { for (let i = 0; i < 4 && !out(); i++) { home(); await wait(1500); } const other = front(); assert.ok(out(), `stuck${when}: ${other}`); await until(() => mode() === 'NONE', 'the end of the lock', 5000); return other.slice(-70); };
  const loop = async () => { for (let i = 0; i < 5; i++) { quiet(() => sh(`am start -n ${ID}/.Main; sleep 1; kill -9 $(pidof ${ID})`)); await wait(900); await unlock(); } return leaves(); };
  await step('an app that Android ends is back by itself, and still holds the device', async () => {
    await press('document.querySelector("[data-c=site] .card")'); game = await Page.at(site.good); await on('one'); const s = await back2(end(9)); assert.equal(mode(), 'PINNED'); await wait(1500); shot('back-by-itself'); assert.ok(!button(PINNING + 'ok_button', '--windows'), 'no question'); home(); await wait(1000); assert.ok(mine()); return `after ${s} s`;
  });

  // ---------- Android's own questions ----------
  const asks = () => { calm(); return !mine() || /BiometricPrompt|ConfirmDevice|ConfirmLock|Supervision/.test(front()); }, field = async () => { await until(asks, 'the question of Android'); await wait(2500); };
  const cancel = async () => { for (let i = 0; i < 4 && asks(); i++) { back(); await wait(1500); } };            // the first press may only close the keyboard
  const answer = async digits => { await field(); shot('question'); await typed(digits, () => !asks(), 'the end of the question'); };
  await step('the screen lock of the device is a second key', async () => {
    await run('document.querySelector("#sheet").close()').catch(() => {}); sh('locksettings set-pin ' + LOCK); secured = true; await again(); await gotIt(); await parent(); await finger('PIN'); await sheet('PIN'); await still('pin-page'); await finger('The phone’s screen lock'); await answer(LOCK); await until(() => saved().kid.ways.includes('device'), 'the proof'); await wait(800); assert.equal(mode(), 'PINNED');
    await again(); await gotIt(); await run('document.querySelector("#parents").click()'); await finger('Use the phone’s screen lock'); await field(); await cancel(); await when('/did not work/.test(document.querySelector("#sheet .bad").textContent)', 'the refusal'); await still('second-key'); await finger('Use the phone’s screen lock'); await answer(LOCK); await sheet('Parents');
  });
  // The children must not need a parent each time the screen goes dark.
  const nap = async how => { if (phone.nagged) { await again(); if (how === 'PINNED') await gotIt(); else await until(() => mode() === how, how); } sh('input keyevent SLEEP'); await until(() => /mWakefulness=(Asleep|Dozing)/.test(quiet(() => sh('dumpsys power | grep mWakefulness='))), 'the dark screen'); await wait(9000); sh('input keyevent WAKEUP'); await wait(3000); shot('awake-' + how); assert.ok(!locked(), 'a lock screen'); assert.ok(mine(), 'in front: ' + front()); assert.equal(mode(), how); };
  await step('a pinned device sleeps and wakes up without a lock screen', async () => { await run('document.querySelector("#sheet").close()'); await nap('PINNED'); });
  await step('who unpins the app ends at the lock screen', async () => {
    sh('am task lock stop'); await until(locked, 'the lock screen'); await wait(1200); shot('unpinned');
    await unlock(); await until(mine, 'the app after the lock screen', 30000); await gotIt();
  });
  await step('a shelf that keeps crashing lets go of a pinned device', async () => {
    const other = await loop(); shot('let-go-pinned'); phone.gone(); start(); await open(); await gotIt(); await wait(1500); assert.ok(mine()); return other;
  });
  await step('neither an end nor a crash of the app leads past the screen lock', async () => {
    await back2(end(9)); assert.equal(mode(), 'PINNED'); assert.ok(!locked(), 'still held, so there is nothing to lock');
    sh('settings put global hide_error_dialogs 1'); end('SEGV'); await until(locked, 'the lock screen', 40000); shot('crashed'); await wait(3000); assert.ok(locked(), 'the lock screen stays'); await unlock(); await wait(2500); const now = front(), still = homeApp().includes(ID); start(); await open(); await gotIt(); sh('settings put global hide_error_dialogs 0'); return `behind it ${now.slice(-60)}, home button ${still ? 'still' : 'no longer'} here`;
  });

  // ---------- the full lock ----------
  await step('the full lock needs no question, and nothing gets past it', async () => {
    const said = sh(`dpm set-device-owner ${ID}/.Guard 2>&1`); assert.match(said, /Success/, said); home(); await until(() => mode() === 'LOCKED', 'the full lock', 40000); await again(); await until(() => mode() === 'LOCKED', 'the full lock after a start'); assert.ok(!button(PINNING + 'ok_button', '--windows'), 'no question');
    for (const k of ['HOME', 'APP_SWITCH', 'BACK', 'ALL_APPS', 'NOTIFICATION']) { sh('input keyevent ' + k); await wait(900); assert.ok(mine(), `${k} leads to ${front()}`); } sh('cmd statusbar expand-notifications'); await wait(900); shot('full-lock'); assert.ok(mine(), 'the notifications');
    quiet(() => sh('am start -n com.android.settings/.Settings')); await wait(1500); assert.ok(mine() || /BlockedApp/.test(front()), 'another app came in front: ' + front()); if (!mine()) back(); await parent(); await finger('Lock this'); await still('full-lock-page');
    // The device has a screen lock now, and it has been dark in the meantime. So Android shows that first.
    await finger('Leave for a moment'); await until(() => mode() === 'NONE' && !mine(), 'the end of the lock'); await wait(1500); shot('left-full-lock'); await unlock(); await until(out, 'the other home screen'); await wait(1500); assert.ok(out(), 'in front: ' + front()); home(); await until(() => mine() && mode() === 'LOCKED', 'the full lock, from the home button'); await kids(true); return said.split('\n')[0].slice(0, 90);
  });
  await step('the second key works under the full lock too', async () => { await run('document.querySelector("#sheet").close()').catch(() => {}); await run('document.querySelector("#parents").click()'); await finger('Use the phone’s screen lock'); await answer(LOCK); await sheet('Parents'); assert.equal(mode(), 'LOCKED'); quiet(() => sh('am start -n com.android.settings/.Settings')); await wait(1500); assert.ok(!/settings\.Settings/.test(front()), 'the settings are shut again: ' + front()); if (!mine()) back(); await nap('LOCKED'); });
  await step('the full lock after a restart, without a single tap', async () => {
    quiet(() => sh('locksettings clear --old ' + LOCK)); secured = false; await reboot(); await until(() => mine() && mode() === 'LOCKED', 'the full lock', 120000); await settled(); await open(); await kids(true); assert.equal(mode(), 'LOCKED'); await still('full-lock-restarted');
  });
  await step('a parent switches kid mode off, and the device is free', async () => {
    await parent(); await finger('Kid mode'); await kids(false); await until(() => mode() === 'NONE', 'the end of the lock'); home(); await until(() => !mine(), 'the other home screen'); await wait(800); shot('free'); start(); await open();
    await run('document.querySelector("#settings").click()'); await run(knob('Parental controls')); await sheet('Enter the PIN'); await run(pin(PIN)); await sheet('Parents'); await finger('Turn on kid mode'); await kids(true); await until(() => mode() === 'LOCKED', 'the full lock again');
  });
  await step('the full lock holds an app that ends, and lets go of one that keeps crashing', async () => {
    const s = await back2(end(9)); assert.equal(mode(), 'LOCKED'); await wait(11000); const other = await loop(); shot('let-go');
    // Android sets its own lock a moment after a start, and the app may have looked before that. The home button in that moment must not lead to an empty screen that nobody gets away from.
    for (const ms of [0, 250, 500, 1000]) { quiet(() => sh(`kill -9 $(pidof ${ID}); am start -n ${ID}/.Main`)); await wait(ms); home(); await wait(2500); await leaves(`, ${ms} ms after a start`); }
    phone.gone(); start(); await open(); await until(() => mode() === 'LOCKED', 'the lock, once it works again', 40000); home(); await wait(1000); assert.ok(mine()); return `back after ${s} s, let go: ${other}`;
  });
  await step('the home button never ends in front of an empty screen', async () => {
    // As if it had crashed often, but Android still holds the device: the new home screen comes before the shelf that could let go.
    const notes = `/data/data/${ID}/shared_prefs/guard.xml`, copy = '/data/local/tmp/guard.xml'; await wait(2000); phone.gone();
    assert.equal(sh(`sed 's/name="starts" value="[0-9]*"/name="starts" value="9"/' ${notes} > ${copy}; cat ${copy} > ${notes}; grep -c 'name="starts" value="9"' ${notes}; kill -9 $(pidof ${ID}); input keyevent HOME`), '1'); await wait(700); const first = front(); shot('home-held');
    const t = Date.now(); await until(() => mine() && !/\.Home\}/.test(front()) || out(), 'a way out', 15000); const s = ((Date.now() - t) / 1000).toFixed(1), then = front(); start(); await open(); await until(() => mode() === 'LOCKED', 'the lock, once it works again', 40000); return `${first.slice(-30)}, ${s} s later ${then.slice(-30)}`;
  });
  if (API < 35) await step('the full lock does not keep a parent from switching the web engine on', async () => { const engine = await engineOff(); await until(() => mode() === 'LOCKED', 'the lock again', 40000); return engine; });
  await step('the full lock can be removed again', async () => {
    await parent(); await finger('Lock this'); await finger('Remove the full lock'); await finger('Remove'); await until(() => !quiet(() => sh('dumpsys device_policy | grep -A3 "Device Owner"')).includes(ID), 'the end of the full lock'); await gotIt(); await still('no-full-lock');
    await run('document.querySelector("#sheet").close()'); await parent(); await finger('Kid mode'); await kids(false); return homeApp();
  });

  // ---------- Android's own parental controls ----------
  if (API >= 37) await step('the PIN of Android’s own parental controls opens this area too', async () => {
    await run('document.querySelector("#settings").click()'); await run(knob('Parental controls')); await run(pin(PIN)); await sheet('Parents'); await finger('PIN'); await sheet('PIN'); await still('android-ways'); await finger('The phone’s parental controls'); await when('/did not work/.test(document.querySelector("#sheet .bad").textContent)', 'the refusal without such controls', 30000).catch(async e => { shot('no-controls'); throw e; });
    const made = sh('pm create-user --user-type android.os.usertype.profile.SUPERVISING Parent 2>&1'), id = made.match(/id (\d+)/)?.[1]; console.log('     ' + made); assert.ok(id, made); console.log('     ' + quiet(() => sh(`locksettings set-pin --user ${id} 4321 2>&1; cmd supervision enable 0 2>&1; dumpsys supervision | head -20`)).replace(/\n/g, '\n     '));
    await finger('The phone’s parental controls'); await answer('4321'); await until(() => saved().kid.ways.includes('parents'), 'the proof'); await run('document.querySelector("#sheet").close()'); await run('document.querySelector("#settings").click()'); await run(knob('Parental controls')); await finger('Use the phone’s parental controls'); await answer('4321'); await sheet('Parents'); await still('opened-by-android');
  });

  // ---------- no web engine ----------
  async function engineOff() {
    const engine = quiet(() => sh('dumpsys webviewupdate')).match(/Current WebView package[^:]*: *\(?([\w.]+)/)?.[1] || 'com.google.android.webview'; stop(); sh(`pm disable-user --user 0 ${engine}`); await wait(3000);
    if (!sh('pm list packages -d').includes(engine)) { phone.gone(); start(); await open(); return `Android has switched ${engine} on again by itself`; }        // Android 15 and newer
    try { start(); const go = await until(() => button('Switch it on', '--windows'), 'the notice', 40000); shot('no-engine'); tap(go); await until(() => /settings/i.test(front()), 'the page of the settings'); await wait(1500); shot('switch-it-on'); } finally { sh(`pm enable ${engine}`); phone.gone(); }
    await wait(1500); back(); await until(mine, 'the app again'); await open(); return engine;
  }
  await step('without Android’s web engine the app says what to do, and goes on by itself', engineOff);
  site.close();
}

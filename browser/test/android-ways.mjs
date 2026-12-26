// The ways out of kid mode on a real Android: whoever locks a device must always get it back. A finger that holds a volume button, over
// a page that hangs and one that is stopped, the codes, the shelf that hangs, the computer, safe mode, and all that under the full lock too.
// And what the lock takes from the children: the home screen and the volume.
//   node browser/test/android.mjs app.apk ways
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { tools } from './kid.mjs';
import { painted } from './png.mjs';
import { NAME, pin, PIN, press as knob, sites, type } from './sites.mjs';

export default async function ways(phone) {
  const { ID, API, Page, adb, sh, quiet, wait, until, shot, still, start, stop, back, state, button, tap, front, step, stands, keys, touch, veiled } = phone;
  const site = await sites(), reach = () => adb('reverse', `tcp:${site.port}`, `tcp:${site.port}`), t = tools(phone), reboot = () => t.reboot(reach);
  const { LOCK, run, when, sheet, kids, press, finger, mode, mine, home, out, saved, open, locked, unlock, again, parent, press2, gotIt, settled, homeApp, homeStays, leadHere, holding, natives, native, tapOn, exit, enter, tryOut } = t;
  const RIGHT = 'What would you like to do?', UNLOCK = 'Unlock this phone', AREA = 'Open the parents area', computer = 'am broadcast -n com.thearcadeshelf.app/.Free';
  // As a computer sends it. This test itself is "root" on the device, and may do more than any parent.
  const plain = c => sh(`su shell sh -c '${c}' 2>&1`);
  phone.recover = async () => { phone.gone(); if (sh('getprop ro.sys.safemode') === '1') { await reboot(); await settled(); } quiet(() => sh('settings delete system font_scale; settings put system user_rotation 0; wm size reset; wm density reset')); if (mode() !== 'LOCKED') await again().catch(() => {}); else start(); await unlock(); start(); await open(); const k = saved().kid; if (k && k.pin && !k.on) await press('document.querySelector("#lock")'); await wait(2500); const go = button(t.PINNING + 'ok_button', '--windows'); if (go) tap(go); await wait(1500); };
  // Before Android 11 the command has another name, and that of Android 11 can set the volume but does not say it.
  const media = (API < 30 ? 'media' : 'cmd media_session') + ' volume --stream 3 ', sound = () => {
    const said = quiet(() => sh(media + '--get')).match(/volume is (\d+) in range \[\d+\.\.(\d+)\]/); if (said) return [Number(said[1]), Number(said[2])];
    const all = sh('dumpsys audio').split('- STREAM_MUSIC:')[1]; return [Number((all.match(/streamVolume:(\d+)/) || all.match(/\(speaker\): (\d+)/))[1]), Number(all.match(/Max: (\d+)/)[1])];
  }, volume = () => sound()[0], set = n => sh(media + '--set ' + n), MOST = sound()[1];
  /** The number pad is really on the screen: its keys have this colour, and nothing else has. 11 keys and the buttons below. */
  const seen = name => { const file = shot(name), keys = painted(file, [41, 49, 42]) || painted(file, veiled([41, 49, 42])); assert.ok(keys > 90000, `the number pad is not to be seen (${keys})`); return keys; };
  const website = async () => { await press('document.querySelector("[data-c=site] .card")'); game = await Page.at(site.good); await game.until(`!!document.querySelector('#one')&&!!window.__shelfPlay&&document.readyState==='complete'`, 'the website', 30000); await wait(800); };
  const awake = () => game.run('__shelfPlay.state().open&&__shelfPlay.menu()');          // the number pad has opened the menu of the page, and leaves it open
  const hang = async page => { await page.run('(setTimeout(()=>{for(;;);},60),1)'); await wait(1500); };
  const relock = async () => { await until(() => mode() === 'NONE' && out(), 'the home screen'); assert.equal(saved().kid.on, false); phone.gone(); start(); await open(); await kids(false); await press('document.querySelector("#lock")'); await kids(true); await gotIt(); };
  const engine = () => quiet(() => sh('ps -A -o PID,NAME')).split('\n').filter(l => /sandboxed_process|webview_renderer/.test(l) && /webview|chrom/i.test(l)).map(l => l.trim().split(/\s+/)[0]);
  /** The list of a drop-down field is open. On a big screen it is only a small window beside the field, and Android 10 says nothing about the words in there. */
  const listed = () => natives().get('Blue') || API < 30 && /PopupWindow/.test(quiet(() => sh('dumpsys window windows')));
  let game;
  if (API < 30) sh('settings put global heads_up_notifications_enabled 0');              // with another home screen, Android 10 changes its bar and says so, on top of the first button

  await step('a parent sets it up, and has to try the way out before anything is locked', async () => {
    reach(); sh('settings put secure immersive_mode_confirmations confirmed'); set(Math.round(MOST * .6)); start(); await open();
    await press('document.querySelector("#lock")'); await sheet('Parental controls'); await run(knob('Choose a PIN')); await run(pin(PIN)); await run(pin(PIN)); await sheet('Your recovery code'); t.code = (await run('document.querySelector("#sheet .code").textContent')).replace(/\D/g, ''); await run(knob('I wrote it down')); await sheet('Parents');
    await run(knob('Websites')); await run(type(site.good)); await run(knob('Allow')); await when('/All its pages/.test(document.querySelector("#sheet").innerText)', 'the site on the list'); await run(knob('‹')); await finger('Lock this'); await sheet('Try the way out first'); await still('try');
    await holding(1500); await wait(700); assert.ok(!natives().get('For parents'), 'half the time is not enough'); assert.equal(saved().kid.stay, false);
    await holding(3600, async () => { await wait(1600); shot('keep-holding'); }); await native('Now enter your PIN, then OK.'); seen('pad-trial'); await enter('1111'); assert.ok(natives().get('That is not right.'), [...natives().keys()].join(' | ')); for (const k of [...PIN, 'OK']) await tapOn(k); await sheet('Parents'); assert.equal(saved().kid.stay, true); await still('tried');
    await finger('🔒 Lock this'); await kids(true); await gotIt(); await wait(500); await still('locked'); const { keys, vol } = saved().kid; assert.deepEqual([keys, vol], [false, Math.round(100 * Math.round(MOST * .6) / MOST)]);
    for (const k of ['HOME', 'APP_SWITCH', 'BACK']) { sh('input keyevent ' + k); await wait(1000); assert.ok(mine(), `${k} leads to ${front()}`); } sh('cmd statusbar expand-notifications'); await wait(900); shot('no-notifications'); quiet(() => sh('am start -n com.android.settings/.Settings')); await wait(1200); assert.ok(mine(), 'in front: ' + front());
  });

  // ---------- the volume ----------
  await step('the volume buttons do nothing, and every other change is undone', async () => {
    const was = volume(); for (const k of ['VOLUME_UP', 'VOLUME_DOWN', 'VOLUME_MUTE']) for (let i = 0; i < 3; i++) { sh('input keyevent ' + k); await wait(150); assert.equal(volume(), was, k); } shot('buttons-off');
    await website(); for (const k of ['VOLUME_UP', 'VOLUME_DOWN']) { sh('input keyevent ' + k); await wait(300); assert.equal(volume(), was, k + ' in a website'); } shot('buttons-off-website');
    for (const n of [MOST, 0, 1]) { set(n); await until(() => volume() === was, `the volume from ${n} back to ${was}`, 6000); } return `${was} of ${MOST}`;
  });
  await step('parents can allow the buttons, up to a limit', async () => {
    await game.run('shelfHost.postMessage(\'{"cmd":"leave"}\')'); await when('!document.hidden', 'the shelf'); await parent(); await finger('Volume and screen'); await still('volume-off'); await finger('Volume buttons'); const less = `[...document.querySelectorAll('#sheet .set')].find(r=>/Not louder/.test(r.innerText)).querySelector('button')`; for (let i = 0; i < 5; i++) await press(less, 'less'); await wait(600); await still('volume-limit');
    const top = Math.round(MOST * .5); assert.equal(saved().kid.loud, 50); assert.equal(volume(), top, 'a parent hears the loudest'); await run('document.querySelector("#sheet").close()'); await wait(400);
    for (let i = 0; i < MOST + 2; i++) sh('input keyevent VOLUME_UP'); await wait(300); shot('limit'); assert.equal(volume(), top, 'up to the limit'); sh('input keyevent VOLUME_DOWN'); await wait(300); assert.equal(volume(), top - 1); set(MOST); await until(() => volume() === top, 'the limit again', 6000);
    await holding(700, undefined, 115); await wait(300); assert.equal(volume(), top); await parent(); await finger('Volume and screen'); await finger('Volume buttons'); await until(() => saved().kid.keys === false, 'the buttons are off again'); await run('document.querySelector("#sheet").close()'); return `at most ${top} of ${MOST}`;
  });
  await step('the screen gets as dark as parents want', async () => {
    const light = () => quiet(() => sh('dumpsys window windows')).match(/sbrt=([\d.]+)/)?.[1]; assert.equal(light(), undefined); await parent(); await finger('Volume and screen'); for (let i = 0; i < 7; i++) await run(`[...document.querySelectorAll('#sheet .set')].find(r=>/Brightness/.test(r.innerText)).querySelector('button').click()`); await until(() => /^0\.4/.test(light() || ''), '40 %'); await run('document.querySelector("#sheet").close()'); await wait(300); assert.match(light(), /^0\.4/);
    await parent(); await finger('Volume and screen'); for (let i = 0; i < 7; i++) await run(`[...document.querySelectorAll('#sheet .set')].find(r=>/Brightness/.test(r.innerText)).querySelectorAll('button')[1].click()`); await until(() => !light(), 'as the device has it'); await run('document.querySelector("#sheet").close()');
  });

  // ---------- the number pad of the app itself ----------
  await step('the way out opens over a website, and closes again', async () => {
    await website(); await exit(); seen('pad'); assert.equal((await state(game)).paused, true, 'the page stands still'); await tapOn('Back'); await until(() => !natives().get('For parents'), 'the end of the pad'); assert.ok(mine() && mode() === 'PINNED'); await exit(undefined, 115); back(); await until(() => !natives().get('For parents'), 'the back key closes it'); assert.equal(await game.run('location.hostname'), 'localhost');
    // Somebody is writing: then the keyboard gets every key first.
    await awake(); await touch('document.querySelector("#field")', 'the field', game); await until(keys, 'the keyboard'); await wait(1500); shot('typing'); await exit(); seen('pad-typing'); assert.ok(!keys(), 'the keyboard is still there'); await tapOn('Back'); await until(() => !natives().get('For parents'), 'the end of the pad'); assert.equal(await game.run('document.querySelector("#field").value'), 'some words');
    // The list of a drop-down field is a window of the web engine, which gets every key while it is open. A question of the page has a window of its own too.
    const closed = async () => { await tapOn('Back'); await until(() => !natives().get('For parents'), 'the end of the pad'); };
    await awake(); await touch('document.querySelector("#list")', 'the list', game); await until(listed, 'the open list'); await wait(800); shot('list'); await exit(); seen('pad-list'); await closed(); assert.ok(!listed(), 'the list is still open');
    await awake(); await game.run('(setTimeout(()=>{window.said=String(prompt("What is your name?"))},60),1)'); await native('What is your name?'); await exit(); seen('pad-question'); await closed(); assert.equal(await game.run('window.said'), 'null'); assert.equal(mode(), 'PINNED');
  });
  await step('a device that is busy hears of the button late, and the way out opens all the same', async () => {
    const app = sh('pidof ' + ID).split(' ')[0], busy = on => sh(`kill -${on ? 'STOP' : 'CONT'} ${app}`), closed = async () => { await native('PIN or recovery code, then OK.'); await tapOn('Back'); await until(() => !natives().get('For parents'), 'the end of the pad'); assert.equal(mode(), 'PINNED'); };
    try { await holding(3600, async () => { busy(true); await wait(2500); busy(false); }); await closed(); busy(true); await holding(3600); busy(false); await closed(); } finally { quiet(() => busy(false)); }
    busy(true); try { await holding(1500); } finally { busy(false); } await wait(2500); assert.ok(!natives().get('For parents'), 'a short press opens the pad'); assert.ok(mine());
    await game.run('shelfHost.postMessage(\'{"cmd":"leave"}\')'); await when('!document.hidden', 'the shelf');
  });
  await step('out of a website that asks something without end', async () => {
    // A page may ask as often as it likes, but not again and again without a break: after three questions in a row nobody sees the next ones.
    await website(); for (let i = 1; i < 5; i++) { await game.run(`(setTimeout(()=>{alert("Number ${i}")},60),1)`); await native('Number ' + i); await tapOn('OK'); await wait(3300); }
    const asks = async () => { await game.run('(setTimeout(()=>{for(;;)alert("Hello")},60),1)'); for (let i = 0; i < 2; i++) { await native('Hello'); await tapOn('OK'); } await native('Hello'); }, none = async () => { await wait(3000); assert.ok(!natives().get('Hello'), 'a fourth question'); };
    // Children get back to the shelf by themselves, and no question of the page takes the place of that one. (An older web engine has one process for all pages. Then it is a new shelf.)
    await asks(); await tapOn('OK'); await none(); back(); await native('There is no answer.'); await none(); shot('no-more-questions'); assert.ok(natives().get('There is no answer.'), [...natives().keys()].join(' | ')); await press2('android:id/button2', '“Back to the shelf”'); await wait(1500); await open(); await kids(true); assert.equal(mode(), 'PINNED');
    // And for their parents the number pad opens over everything.
    await website(); await asks(); await exit(); await wait(1500); seen('pad-asking'); assert.ok(!natives().get('Hello'), 'a question covers the pad'); await tapOn('Back'); await none();
    await exit(); await enter(PIN); await native(RIGHT); await tapOn(UNLOCK); await until(() => mode() === 'NONE' && out(), 'the home screen'); await relock();
  });
  await step('wrong PINs shut the pad for a while, but not the recovery code', async () => {
    await exit(); assert.ok(!keys(), 'the keyboard is back'); for (let i = 0; i < 5; i++) await enter('1357'); const words = () => [...natives().keys()].join(' | '); assert.match(words(), /Wait 1 minute, or use the recovery code/); await enter(PIN); assert.match(words(), /Wait 1 minute/, 'now even the right PIN has to wait'); seen('pad-shut'); await enter(t.code); await native(RIGHT); shot('pad-open'); await tapOn(AREA); await when('!document.hidden', 'the shelf'); await sheet('Parents'); assert.equal(mode(), 'PINNED'); await run('document.querySelector("#sheet").close()');
  });
  await step('on a screen that lies on its side, and with a huge font, every key can be reached', async () => {
    const all = async name => { const k = natives(), [w, h] = [720, 1600]; seen(name); for (const key of [...'1234567890', 'OK', 'Back']) { const n = k.get(key); assert.ok(n && n.box[3] - n.box[1] > 40, `${key} is not there`); assert.ok(n.box[0] >= 0 && n.box[1] >= 0 && n.box[2] <= Math.max(w, h) && n.box[3] <= Math.max(w, h), `${key} is outside`); } };
    sh('settings put system accelerometer_rotation 0; settings put system user_rotation 1'); await wait(2500); await exit(); await all('pad-side'); await enter(PIN); await native(RIGHT); shot('pad-side-open'); await tapOn('Back'); sh('settings put system user_rotation 0'); await wait(1500);
    sh('settings put system font_scale 2.0'); await wait(3000); await open(); await wait(1000); if (button(t.PINNING + 'ok_button', '--windows')) await gotIt(); await exit(); shot('pad-huge'); for (const k of [...PIN, 'OK']) await tapOn(k); await native(RIGHT); shot('pad-huge-open'); await tapOn('Back'); sh('settings put system font_scale 1.0'); await wait(3000); await open(); if (button(t.PINNING + 'ok_button', '--windows')) await gotIt();
  });
  await step('on a tablet too, upright and on its side', async () => {
    sh('wm size 1200x1920; wm density 240'); await wait(4000); phone.gone(); await open(); if (button(t.PINNING + 'ok_button', '--windows')) await gotIt(); await still('tablet-shelf'); await parent(); await sheet('Parents'); assert.match(await run('document.querySelector("#sheet").innerText'), /Lock this tablet/); await still('tablet-parents'); await run('document.querySelector("#sheet").close()');
    try { for (const [side, name] of [[0, 'tablet-pad'], [1, 'tablet-pad-side']]) { sh('settings put system user_rotation ' + side); await wait(3000); await exit(); seen(name); await enter(PIN); await native('Unlock this tablet'); shot(name + '-open'); await tapOn('Back'); }
      const close = () => run('document.querySelector("#sheet").close()'); await until(() => !natives().get('For parents'), 'the end of the pad'); await parent(); await still('tablet-side-parents'); await finger('Volume and screen'); await still('tablet-side-sound'); await close(); await parent(); await finger('Lock and ways out'); await still('tablet-side-lock'); await finger('The way out'); await sheet('Try the way out first'); await still('tablet-side-try'); await close(); await still('tablet-side-shelf');
      await website(); await touch('document.querySelector("#list")', 'the list', game); await until(listed, 'the open list'); await wait(800); shot('tablet-list'); await exit(); seen('tablet-pad-list'); await tapOn('Back'); await until(() => !natives().get('For parents'), 'the end of the pad'); assert.ok(!listed(), 'the list is still open'); await game.run('shelfHost.postMessage(\'{"cmd":"leave"}\')'); await when('!document.hidden', 'the shelf');
    } finally { sh('settings put system user_rotation 0; wm size reset; wm density reset'); }
    await wait(4000); phone.gone(); await open(); if (button(t.PINNING + 'ok_button', '--windows')) await gotIt(); assert.equal(mode(), 'PINNED');
  });
  await step('out of a page that hangs, back to the home screen, and locked again with one tap', async () => {
    await website(); await hang(game); await exit(); seen('pad-hanging'); await enter(PIN); await native(RIGHT); shot('unlock'); await tapOn(UNLOCK); await until(() => mode() === 'NONE' && out(), 'the home screen'); shot('unlocked'); home(); await wait(1000); assert.ok(out()); await relock(); await still('locked-again');
  });
  await step('out of a web engine that is stopped completely', async () => {
    // Then the app itself stands still too, because the engine holds it up. It ends itself as soon as Android notices, and Android brings it back in the same place.
    const id = () => quiet(() => sh('pidof ' + ID)); await website(); const all = engine(), was = id(); assert.ok(all.length, 'no web engine found'); sh('kill -STOP ' + all.join(' ')); await wait(1000); const at = Date.now();
    await holding(3600, async () => { await wait(1500); shot('stopped-holding'); }); const [, where] = await stands(), how = await until(() => id() && id() !== was ? 'after a new start of the app' : natives().get('For parents') ? 'at once' : '', 'a way out', 90000), after = Math.round((Date.now() - at) / 1000);
    writeFileSync('shots/log-stopped.txt', quiet(() => sh('logcat -b all -d -t 6000'))); if (how !== 'at once') { phone.gone(); await until(() => mine() && mode() === 'PINNED', 'the app, still held', 30000); await open(); await kids(true); await still('back-by-itself'); await exit(); } seen('pad-stopped'); await enter(PIN); await native(RIGHT); await tapOn(UNLOCK); await until(() => mode() === 'NONE' && out(), 'the home screen'); quiet(() => sh('kill -CONT ' + all.join(' ')));
    await relock(); return `${all.length} processes stopped, a way out ${how}, ${after} s. Until then the app stood at ${where}`;
  });
  await step('a shelf that hangs says so, and leads to the pad and to a new shelf', async () => {
    const stuck = async () => { await hang(phone.lib); back(); await native('There is no answer.'); }, fresh = async () => { await open(); await kids(true); assert.equal(mode(), 'PINNED'); };
    await stuck(); shot('no-answer'); await press2('android:id/button2', '“Open the shelf again”'); await fresh();
    await stuck(); await press2('android:id/button3', '“For parents”'); await native('For parents'); seen('pad-hanging-shelf'); await enter(PIN); await native(RIGHT); await tapOn(AREA); await fresh(); await sheet('Parents'); await still('new-shelf'); await run('document.querySelector("#sheet").close()');
  });

  await step('on a device whose storage is full, the way out works, and stays open', async () => {
    const files = `/data/data/${ID}/files`, uid = sh('stat -c %u ' + files), as = c => quiet(() => sh(`su ${uid} sh -c 'cd ${files}; ${c}' 2>&1`)), room = () => /yes/.test(as('head -c 9000 /dev/zero > probe && echo yes; rm -f probe')), size = sh('df -h /data | tail -1').split(/\s+/)[1];
    // While it is being filled, other apps on the phone may delete something. Then once more.
    const fill = () => { for (let i = 0; i < 9; i++) { as('n=$(ls | grep -c full); for s in 1073741824 134217728 16777216 1048576 131072 16384 4096; do while fallocate -l $s full$n 2>/dev/null; do n=$((n+1)); done; rm -f full$n; done'); if (!room()) return; } assert.fail('there is still room'); };
    try {
      fill(); await exit(); await enter(PIN); await native(RIGHT); const { x, y } = await native(UNLOCK); fill(); tap([x, y]); await until(() => mode() === 'NONE' && out(), 'the home screen'); assert.equal(saved().kid.on, false, 'it is not saved');
      const starts = () => sh(`xxd -p -c 32 ${files}/starts`), was = starts(); fill(); stop(); start(); await open(); await kids(false); assert.notEqual(starts(), was, 'the start is not noted'); shot('full-storage');
    } finally { sh(`rm -f ${files}/full* ${files}/probe`); }
    assert.ok(room()); await press('document.querySelector("#lock")'); await kids(true); await gotIt(); return `${size} and not a byte left`;
  });

  // ---------- without any code ----------
  await step('a restart ends the lock, as long as the home button does not lead here', async () => {
    assert.equal(mode(), 'PINNED'); const other = homeApp(); assert.ok(!other.includes(ID), other); await reboot(); await until(out, 'the other home screen', 120000); await settled(); await until(out, 'the other home screen', 60000); assert.equal(mode(), 'NONE'); shot('restarted');
    quiet(() => sh('am start -n com.android.settings/.Settings')); await until(() => /settings/i.test(front()), 'the settings', 40000); assert.equal(saved().kid.on, true); start(); await open(); await kids(true); await gotIt(); return `it starts with ${other}, and the app locks again when somebody opens it`;
  });
  await step('a computer frees the device, and no app can', async () => {
    const other = quiet(() => sh('pm list packages -U com.android.providers.calendar')).match(/uid:(\d+)/)?.[1]; if (other) { const said = quiet(() => sh(`su ${other} ${computer} 2>&1`)); await wait(1000); assert.ok(mine() && mode() === 'PINNED' && saved().kid.on, 'another app has ended the lock: ' + said); }
    await parent(); await finger('Lock and ways out'); await leadHere();
    const said = plain(computer); assert.match(said, /Free\. Kid mode is off/, said); await until(() => mode() === 'NONE' && out(), 'the home screen'); await until(() => !homeApp().includes(ID), 'the old home screen'); shot('free'); const { on, pin: code, rescue, stay } = saved().kid; assert.deepEqual([on, code, rescue, stay], [false, null, null, false]); home(); await wait(1000); assert.ok(out()); return said.split('\n').pop().slice(0, 100);
  });
  const prepare = async (firm, first = () => {}) => {
    phone.gone(); start(); await open(); await press('document.querySelector("#lock")'); await sheet('Parental controls'); await run(knob('Choose a PIN')); await run(pin(PIN)); await run(pin(PIN)); await run(knob('I wrote it down')); await sheet('Parents'); await finger('Lock this'); await first(); await finger('🔒 Lock this'); await kids(true); if (!firm) await gotIt();
  };
  await step('safe mode leads to the other home screen, and the lock is back afterwards', async () => {
    // This time a parent chooses the home screen before kid mode is on. Android has forgotten the choice of the last step by then.
    await until(() => !quiet(() => sh('dumpsys role')).includes(ID), 'the end of the last choice', 20000).catch(() => {}); if (API < 30) { sh('cmd overlay enable-exclusive --category com.android.internal.systemui.navbar.gestural'); await wait(3000); }
    await prepare(false, async () => { await finger('Lock and ways out'); await leadHere(); await finger('‹'); }); await homeStays(); await wait(1500);
    sh('setprop persist.sys.safemode 1'); await reboot(); assert.equal(sh('getprop ro.sys.safemode'), '1', 'this is not safe mode'); await until(out, 'the other home screen', 120000); await settled(); await until(out, 'the other home screen', 60000); shot('safe-mode'); assert.equal(mode(), 'NONE'); assert.equal(quiet(() => sh('pidof ' + ID)), '', 'the app runs'); quiet(() => sh('am start -n com.android.settings/.Settings')); await until(() => /settings/i.test(front()), 'the settings', 40000); await wait(1000); shot('safe-mode-settings');
    // Now it is back, or Android has gone back to its own home screen, or it asks (13 and 14). The question names one app at the top, with two buttons, and the others below. Which one is at the top can still change.
    const asks = () => /Resolver/.test(front()), choose = async () => { for (let i = 0; i < 6 && asks(); i++) { const at = button(`Use ${NAME} as Home`, '--windows') ? button('android:id/button_always', '--windows') : button(NAME, '--windows'); if (at) tap(at); await until(mine, 'the app', 8000).catch(() => {}); } await until(mine, 'the app'); };
    await reboot(); await until(() => out() || mine() || asks(), 'a home screen', 120000); await settled(); const now = asks() ? 'a question of Android' : homeApp(); if (asks()) { shot('safe-mode-over'); await choose(); } else if (!mine()) start(); await open(); await kids(true); await gotIt(); return `afterwards the home button leads to ${now}`;
  });

  // ---------- the full lock ----------
  await step('under the full lock the pad opens too, and the codes work', async () => {
    const said = sh(`dpm set-device-owner ${ID}/.Guard 2>&1`); assert.match(said, /Success/, said); home(); await until(() => mode() === 'LOCKED', 'the full lock', 40000); await again(); await until(() => mode() === 'LOCKED', 'the full lock after a start'); const was = volume(); sh('input keyevent VOLUME_UP'); await wait(300); assert.equal(volume(), was);
    await hang(phone.lib); await exit(); seen('pad-full-lock'); await enter(PIN); await native(RIGHT); await tapOn(UNLOCK); await until(() => mode() === 'NONE' && out(), 'the home screen'); shot('full-lock-free');
    phone.gone(); const t = Date.now(); start(); await open(); const s = Math.round((Date.now() - t) / 1000); await press('document.querySelector("#lock")'); await kids(true); await until(() => mode() === 'LOCKED', 'the full lock again'); return `the shelf that hung was new after ${s} s`;
  });
  await step('a computer that the device does not know yet can ask to be let in', async () => {
    quiet(() => plain('am start -n com.android.settings/.Settings')); await wait(1500); assert.ok(!/settings\.Settings/.test(front()), 'the settings opened'); if (!mine()) back();
    // As Android itself does it. Android 11 closes the question at once if no cable is plugged in, and this phone has none: there it is told that the computer comes through the network.
    if (API === 30) sh('setprop service.adb.tcp.port 5555'); sh('am start -n com.android.systemui/.usb.UsbDebuggingActivity --es key test --es fingerprints AA:BB:CC'); await until(() => /UsbDebugging/.test(front()), 'the question of Android', 20000); await wait(1200); shot('computer-asks'); assert.match(front(), /UsbDebugging/, 'the question has gone again'); if (API === 30) sh('setprop service.adb.tcp.port 0'); back(); await until(mine, 'the app again'); assert.equal(mode(), 'LOCKED');
  });
  await step('the full lock allows no safe mode', async () => {
    sh('setprop persist.sys.safemode 1'); await reboot(); assert.notEqual(sh('getprop ro.sys.safemode'), '1', 'safe mode'); await until(() => mine() && mode() === 'LOCKED', 'the full lock', 120000); await settled(); await open(); await kids(true); assert.equal(mode(), 'LOCKED'); await exit(); await tapOn('Back');
  });
  await step('a computer ends the full lock too', async () => {
    const said = plain(computer); assert.match(said, /Free\. Kid mode is off/, said); await until(() => mode() === 'NONE' && out(), 'the home screen'); await until(() => !quiet(() => sh('dumpsys device_policy | grep -A3 "Device Owner"')).includes(ID), 'the end of the full lock'); shot('all-free'); quiet(() => sh('am start -n com.android.settings/.Settings')); await until(() => /settings/i.test(front()), 'the settings', 40000);
    phone.gone(); start(); await open(); await kids(false); await still('fresh'); assert.ok(saved().kid.allow.length > 3, 'the games that parents have allowed are still on the list');
  });
  await step('an update keeps the lock, but settings from another device lock nothing here', async () => {
    const notes = `/data/data/${ID}/shared_prefs/guard.xml`, copy = '/data/local/tmp/guard.xml', off = async () => { stop(); await until(() => mode() === 'NONE', 'the end of the pin', 30000); await wait(1000); };
    await prepare(); await off(); sh(`sed '/name="tried"/d; s#</map>#<long name="wait" value="99999999999999" /></map>#' ${notes} > ${copy}; cat ${copy} > ${notes}`);        // the version before did not know the trial. And the clock has been set back after some wrong PINs
    start(); await open(); await kids(true); await gotIt(); assert.equal(saved().kid.stay, true);
    await exit(); await enter(PIN); assert.match([...natives().keys()].join(' | '), /Wait 15 minutes/); await wait(500); const wait15 = Number(sh('cat ' + notes).match(/name="wait" value="(\d+)"/)[1]) / 1000 - Number(sh('date +%s')); assert.ok(wait15 > 800 && wait15 <= 900, `it has to wait for ${wait15} s`);
    await off(); sh('rm ' + notes); start(); await open(); await kids(true); await wait(2500); shot('from-another-device'); assert.equal(mode(), 'NONE'); assert.ok(!button(t.PINNING + 'ok_button', '--windows'), 'Android asks'); assert.equal(saved().kid.stay, false);
  });
  site.close();
}

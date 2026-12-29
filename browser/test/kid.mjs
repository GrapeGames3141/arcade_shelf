// What both rounds of kid mode on a real Android share (android-parents.mjs, android-ways.mjs): the shelf under a finger, the lock
// and the questions of Android, a volume button that is really held down, the number pad of the app itself, and a restart.
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { NAME, pin, PIN, press as knob, title } from './sites.mjs';

export function tools(phone) {
  const { ID, API, APP, Page, adb, root, sh, quiet, wait, until, start, stop, button, tap, front, calm, touch } = phone;
  const run = code => phone.lib.run(code), when = (code, what, ms) => phone.lib.until(code, what, ms), sheet = text => when(title(text), `“${text}”`), kids = on => when(`document.body.classList.contains("kids")===${on}`, 'kid mode ' + (on ? 'on' : 'off'));
  // On a slow emulator a tap can hit nothing while a window of Android goes away, or a notice that the app "isn't responding". So the page counts what arrives, except on the glass that only finds out where the page is.
  const press = async (what, name = what) => { for (let i = 1; ; i++) {
    calm(); const before = await run('window.taps??(addEventListener("click",e=>{if(e.target.id!=="glass")taps++},true),window.taps=0)'); await touch(what, name);
    if (await until(async () => await run('taps') !== before, 'the tap', 2500).catch(() => false) || i > 2) return; console.log(`     the tap on ${name} did not arrive. In front: ${front()}`);
  } };
  const finger = text => press(`[...document.querySelectorAll('#sheet button,#sheet label')].find(b=>b.innerText.trim().startsWith(${JSON.stringify(text)}))`, `“${text}”`), fingers = async digits => { for (const d of digits) await press(`[...document.querySelectorAll('#sheet .pad button')].find(b=>b.textContent===${JSON.stringify(d)})`, 'the key ' + d); };
  const mode = () => quiet(() => sh('dumpsys activity activities | grep -m1 mLockTaskModeState')).match(/mLockTaskModeState=(\w+)/)?.[1] || '?', mine = () => front().includes(ID + '/'), home = () => sh('input keyevent HOME'), out = () => /[Ll]auncher/.test(front());
  const file = `/data/data/${ID}/files/state.json`, saved = () => JSON.parse(sh('cat ' + file));
  /** Change what the app has saved. It must not run then. */
  const change = how => { const s = saved(), here = join(tmpdir(), 'state.json'); how(s); writeFileSync(here, JSON.stringify(s)); adb('push', here, '/data/local/tmp/state.json'); sh(`cat /data/local/tmp/state.json > ${file}`); };
  const open = async () => { await until(async () => { if (phone.lib) phone.lib.close(); phone.lib = await Page.at(APP); await wait(600); return run('document.querySelectorAll(".card").length>3||!!document.querySelector(".stop")||!!document.querySelector("[data-c=site] .card")'); }, 'the shelf', 60000); };
  // A device with a screen lock shows it as soon as a pinned app ends. After "force stop" that takes Android five seconds, and until then it starts nothing.
  // Android 17 has gone on saying "KeyguardShowing" after its lock screen had left (its own log said "mShowing=false"). So it also matters who has the keys.
  const LOCK = '1234', locked = () => /KeyguardShowing=true/.test(quiet(() => sh('dumpsys activity activities | grep KeyguardShowing'))) && !mine();
  // A slow emulator can lose digits that come while its PIN pad still opens. Then once more: half a PIN only empties the pad, and only the fifth wrong one shuts it.
  const typed = async (digits, done, what, pad = () => {}) => { for (let i = 1; ; i++) { calm(); await pad(); sh('input text ' + digits); await wait(500); sh('input keyevent ENTER'); try { return await until(done, what, 8000); } catch (e) { if (i > 3) throw e; } } };
  const unlock = async () => { if (locked()) await typed(LOCK, () => !locked(), 'the end of the lock screen', async () => { sh('input keyevent WAKEUP'); sh('wm dismiss-keyguard'); await wait(2000); }); };
  const ended = async () => { await until(() => mode() === 'NONE', 'the end of the pin', 30000); if (t.secured) await until(locked, 'the lock screen', 15000); await wait(700); await unlock(); };
  const again = async () => { const held = mode() === 'PINNED'; stop(); if (held) await ended(); else await wait(700); start(); await open(); }, parent = async () => { await run('document.querySelector("#parents").click()'); await sheet('Enter the PIN'); await run(pin(PIN)); await sheet('Parents'); };
  // Android's own questions are windows of the system. After a restart it puts the one about pinning up twice. Looking for its button takes seconds, and a tap after it has gone would start a game behind it.
  const asking = () => [...new Set(quiet(() => sh('dumpsys window windows')).match(/Window\{\w+ u\d+ ScreenPinningConfirmation\}/g))].sort().join();
  const press2 = async (what, name = what, ms = 40000) => tap(await until(() => { const old = asking(), at = button(what, '--windows'); return at && asking() === old && at; }, name, ms));
  const PINNING = 'com.android.systemui:id/screen_pinning_', gotIt = async () => { for (let i = 0, open = true; open; i++) { await press2(PINNING + 'ok_button', 'the question of Android'); if (await until(() => mode() === 'PINNED', 'the pin', 8000).catch(() => false)) return; open = i < 2 && button(PINNING + 'ok_button', '--windows'); } await until(() => mode() === 'PINNED', 'the pin'); };
  // "back": what has to work again after the restart, before anything else.
  const reboot = async (back = () => {}) => {
    phone.gone(); buttons = ''; quiet(() => adb('reboot')); await wait(10000); adb('wait-for-device'); await until(() => sh('getprop sys.boot_completed') === '1', 'Android after the restart', 240000);
    await root(); back(); console.log(`     after the restart: patience ${sh('getprop ro.hw_timeout_multiplier') || 1}`); sh('input keyevent WAKEUP'); quiet(() => sh('wm dismiss-keyguard'));
  };
  // A few seconds after a restart, Android starts every screen again, because its colours have come. And under the full lock its own home screen may
  // have wanted to open the list of open apps by then. Android refuses that with a notice of its own in front of the shelf, and a tap on OK closes it.
  // On a slow emulator the colours can take half a minute, and the page is a new one after them. So their coming is looked up in Android's own log.
  const births = () => Number(quiet(() => sh(`logcat -b events -d -s wm_on_create_called | grep -c ${ID}.Main`)));
  const settled = async () => { await wait(9000); if (API > 30 && mine()) { await until(() => births() > 1, 'the colours of Android', 25000).catch(() => {}); await wait(1500); } if (/BlockedAppActivity/.test(front())) { console.log('     Android has put a notice in front: ' + [...natives().keys()].join(' | ').slice(0, 200)); await tapOn('OK'); await until(mine, 'the shelf behind the notice'); } };
  const homeApp = () => quiet(() => sh('cmd package resolve-activity --brief -a android.intent.action.MAIN -c android.intent.category.HOME')).split('\n').pop();

  /** The device is pinned: its home button leads nowhere. */
  const homeStays = async () => { for (let i = 0; i < 2; i++) { home(); await wait(1200); assert.ok(mine(), 'the home button leads to ' + front()); assert.equal(mode(), 'PINNED'); } };
  /**
   * "Home button leads here", on the page about the lock or that about other apps. Android asks, unless this app was its home screen until a few seconds ago.
   * Then it opens the new home screen at once, also without kid mode, and that has to lead back to the same page.
   */
  const leadHere = async (seen, listed, page = 'Lock and ways out') => {
    const held = mode() === 'PINNED', flip = `[...document.querySelectorAll('#sheet label')].find(l=>l.innerText.trim().startsWith('Home button leads here')).querySelector('input').checked`, question = () => button('android:id/button1', '--windows') && button(NAME, '--windows');
    const back2 = async () => { await wait(2000); await until(mine, 'the app again', 5000); if (held && mode() !== 'PINNED') await gotIt(); };
    await finger('Home button leads here');
    if (await until(() => homeApp().includes(ID) ? 'known' : question() && 'asks', 'the question for a home screen', 40000) === 'asks') {
      if (seen) seen();
      if (listed) {                                 // first "Cancel": all is as before. After that, the switch leads to the list in the settings, because Android can be told not to ask again
        await press2('android:id/button2', '“Cancel”'); await back2(); await sheet(page); await when('!' + flip, 'the switch, still off'); assert.ok(!homeApp().includes(ID), homeApp());
        await finger('Home button leads here'); await until(() => !mine() && !question() && button(NAME), 'the list of home screens', 40000); listed(); await press2(NAME);
        if (await until(() => homeApp().includes(ID) ? 'done' : button('android:id/button1', '--windows') && 'asks', 'the new home screen', 40000) === 'asks') await press2('android:id/button1', '“Change”');          // Android 17 asks once more
      } else { await press2(NAME); await wait(700); await press2('android:id/button1', '“Set as default”'); }
      await until(() => homeApp().includes(ID), 'the new home screen');
    }
    await back2();
    // If its bar changes with the home screen, Android 10 starts every window anew. Then the app opens the parents area by itself.
    if (API < 30 && await run('1').catch(() => 0) !== 1) { await open(); await sheet('Parents'); await finger('Lock and ways out'); }
    await sheet(page); await when(flip, 'the switch for the home button');
    if (held) await homeStays();
  };

  // ---------- the volume buttons, and the number pad of the app itself ----------
  // "input" presses a key only for a moment. So this is a finger on the real button: 114 is "volume down" in Linux, 115 is "up". After a restart its device can have another number.
  let buttons = '';
  const holding = async (ms, meanwhile = () => {}, key = 114) => {
    buttons ||= quiet(() => sh('timeout 5 getevent -p')).split(/add device \d+: /).find(d => /^\s+KEY \(0001\):[\s\S]*?\b0072\b/m.test(d))?.split('\n')[0].trim(); assert.ok(buttons, 'this device has no volume buttons'); const turn = on => sh(`sendevent ${buttons} 1 ${key} ${on}; sendevent ${buttons} 0 0 0`), t = Date.now();
    turn(1); try { await meanwhile(); await wait(ms - (Date.now() - t)); } finally { turn(0); }
  };
  /** Everything of Android's own kind on the screen, by its text: where it is and which box it fills. The pages of the web engine say nothing there while they hang. */
  const natives = () => new Map([...quiet(() => sh('uiautomator dump --windows /sdcard/ui.xml | grep -q dumped && cat /sdcard/ui.xml')).matchAll(/<node [^>]*?text="([^"]*)"[^>]*?content-desc="([^"]*)"[^>]*?bounds="\[(-?\d+),(-?\d+)\]\[(-?\d+),(-?\d+)\]/g)].filter(m => m[1] || m[2]).map(([, text, name, ...at]) => { const [l, u, r, d] = at.map(Number); return [text || name, { x: (l + r) >> 1, y: (u + d) >> 1, box: [l, u, r, d] }]; }));
  const native = (text, ms = 40000) => until(() => natives().get(text), `“${text}”`, ms), tapOn = async text => { const n = await native(text); tap([n.x, n.y]); await wait(500); };
  const exit = async (meanwhile, key) => { await holding(3600, meanwhile, key); return native('PIN or recovery code, then OK.'); };
  const enter = async code => { sh('input text ' + code); await wait(400); sh('input keyevent ENTER'); await wait(700); };
  /** The first lock of a device starts with a trial of the way out. */
  const tryOut = async () => { await sheet('Try the way out first'); await holding(3600); await native('Now enter your PIN, then OK.'); await enter(PIN); };

  const t = { secured: false, LOCK, PINNING, run, when, sheet, kids, press, finger, fingers, mode, mine, home, out, file, saved, change, open, locked, typed, unlock, ended, again, parent, press2, gotIt, reboot, settled, homeApp, homeStays, leadHere, holding, natives, native, tapOn, exit, enter, tryOut, knob };
  return t;
}

// Other apps in kid mode on a real Android. Parents choose them, children open them from the shelf, and wherever they try to go from
// there, they land on the shelf again. First with the ordinary lock (from Android 12 on), then with the full one (all versions).
// Two small apps are made for this, a movie player and a game (guests/). Their buttons try to lead somewhere else, as real apps do.
//   node browser/test/android.mjs app.apk apps
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { tools } from './kid.mjs';
import { NAME, pin, PIN, press as knob } from './sites.mjs';

export default async function apps(phone) {
  const { ID, API, adb, sh, quiet, wait, until, shot, still, start, stop, back, button, tap, front } = phone, t = tools(phone);
  /** "[only: beside|itself ends]" in the commit message: after the first two steps, only those with such words in their names. */
  const only = (process.env.MESSAGE || '').match(/\[only: ([^\]]+)\]/)?.[1]; let steps = 0; const step = (name, f) => only && ++steps > 2 && !RegExp(only).test(name) ? null : phone.step(name, f);
  const { LOCK, run, when, sheet, kids, press, finger, mode, mine, home, out, saved, change, open, locked, unlock, again, parent, press2, gotIt, reboot, settled, homeApp, leadHere, natives, native, tapOn, exit, enter, tryOut } = t;
  const FILM = 'test.guest.film', GAME = 'test.guest.game', ordinary = API > 30, SETTINGS = 'am start -n com.android.settings/.Settings', PERMIT = 'Permit (?:usage access|access to app usage data)';      // Android 16 has a new name for it
  const at = (app, page = 'Room') => front().endsWith(`${app}/test.guest.${page}}`), within = app => front().includes(app + '/'), card = app => `document.querySelector('#grid .card[data-id="app:${app}"]')`, close = () => run('document.querySelector("#sheet").close()');
  const watching = () => /ServiceRecord\{[^}]*\.Watch/.test(quiet(() => sh('dumpsys activity services ' + ID))), today = () => sh('date +%Y-%m-%d'), seconds = app => (saved().kid.log[today()] || {})['app:' + app] || 0;
  /** Open an app from the shelf, and look whether it really stays. */
  const go = async (app, page = 'Room') => { await when('!document.hidden&&!!' + card(app), 'the card of ' + app); await listen(); await press(card(app), 'the card of ' + app); await until(() => at(app, page), app + ' in front', 20000); };
  /** What the shelf has said last. On a slow phone its words are gone before the test asks. */
  const listen = () => run('window.said??(window.said="",new MutationObserver(()=>{const t=document.querySelector("#toast");if(!t.hidden)said=t.textContent}).observe(document.querySelector("#toast"),{attributes:true,childList:true})),window.said=""'), toast = () => run('window.said||""');
  // While Android goes from one screen to the next, nobody is in front for a moment. So whatever is wrong has to be wrong twice.
  const stays = async (test, what, ms = 3000) => { for (const end = Date.now() + ms; Date.now() < end; await wait(300)) { if (test()) continue; await wait(300); assert.ok(test(), `${what}, but in front: ${front()}`); } };
  /** Something happens in there, or behind the back of the shelf, and it has to be in front again soon. Returns how long the children saw something else. */
  const led = async (what, act, ms = 12000) => {
    const here = mine(); await act(); const was = Date.now(); let away = 0, strange = 0;
    await until(() => { const now = front(), me = now.includes(ID + '/'); if (!me) away ||= Date.now(); if (!me && !/test\.guest\.|=null$/.test(now)) strange ||= Date.now(); return me && (!here || away || Date.now() - was > 2000); }, `the shelf after ${what}`, ms);
    const back = Date.now(), s = strange ? back - strange : 0; await stays(() => mine() || /=null$/.test(front()), `the shelf after ${what}`, 1200); /* on the way, Android may show the empty home screen once more, for a moment */ await until(mine, `the shelf after ${what}`, 8000); await when('!document.hidden', 'the shelf itself', 15000); console.log(`     ${what}: back after ${back - was} ms${s ? `, something else was there for ${s} ms` : ''}`); return s;
  };
  /** What is in front in the end, whatever comes before. Returns how long that took. */
  const holds = async (test, what, ms, most) => { const was = Date.now(); let last = was; await until(() => { if (!test()) last = Date.now(); return Date.now() - last > ms; }, what, most); return last - was; };
  /** The same for an app that opens itself once more, as many do when they start. The shelf has to have the last word. */
  const calms = async (what, act, ms = 15000) => { await act(); const n = await holds(mine, `the shelf, and nothing else, after ${what}`, 3500, ms); await when('!document.hidden', 'the shelf itself', 15000); console.log(`     ${what}: the shelf stays after ${n} ms`); return n; };
  const inside = text => async () => { const n = await native(text); tap([n.x, n.y]); };
  // A browser that starts for the first time is one of those.
  const lead = async (app, text) => { await go(app); await wait(600); const s = await (text === 'Website' ? calms : led)('“' + text + '”', inside(text)); shot('back-from-' + text.replace(/\W+/g, '-')); return s; };
  /** Under the full lock, Android does not end this app for a computer. So it falls over, right after what it has saved was changed. */
  const full = () => mode() === 'LOCKED', swap = async how => { phone.gone(); change(how); sh(`kill -9 $(pidof ${ID})`); await until(() => mine() && full(), 'the app again, held as before', 40000); await open(); await until(watching, 'the one who counts the time'); };
  /** Change what is saved, with the app closed, and go on with that. */
  const anew = async how => { if (full()) return swap(how); stop(); await wait(700); change(how); start(); await open(); await kids(true); await until(watching, 'the one who looks after them'); };
  /** As it was after the parents had chosen both apps, without limits. */
  const plain = s => { Object.assign(s.kid, { on: true, shut: false, stay: true, apps: [{ p: FILM, n: 'Movie Box' }, { p: GAME, n: 'Block Town' }], free: [], log: {}, more: { day: '', min: 0, until: 0 } }); Object.assign(s.kid.time, { week: 0, end: 0 }); Object.assign(s.kid.out, { apps: [FILM, GAME], free: [] }); };
  phone.recover = async () => {
    phone.gone(); quiet(() => sh('cmd statusbar collapse')); back(); await wait(500); if (!mine()) home(); await wait(1500); if (!mine()) start(); await unlock(); if (saved().kid.out) { for (const a of ['film', 'game']) if (!quiet(() => sh('pm path test.guest.' + a))) adb('install', `guests/${a}.apk`); return anew(plain); }
    await open(); await close().catch(() => {}); if (!saved().kid.on) await press('document.querySelector("#lock")'); await wait(1500);
  };

  const choosePin = async () => { await press('document.querySelector("#lock")'); await sheet('Parental controls'); await run(knob('Choose a PIN')); await run(pin(PIN)); await run(pin(PIN)); await sheet('Your recovery code'); await run(knob('I wrote it down')); await sheet('Parents'); };

  // ---------- parents choose ----------
  const tick = async () => {
    await when('document.querySelectorAll("#sheet .picks label").length>3', 'the apps of this device', 30000); const all = JSON.parse(await run('JSON.stringify([...document.querySelectorAll("#sheet .picks>*")].map(x=>x.tagName==="H4"?"# "+x.textContent:x.querySelector("span").innerText.replace(/\\n/g," – ")))'));
    const group = name => all.slice(0, all.findIndex(x => x.startsWith(name))).findLast(x => x.startsWith('# ')); assert.deepEqual([group('Movie Box'), group('Block Town')], ['# Movies and videos', '# Games'], all.join(' | ')); assert.ok(!all.some(x => /^(Settings|Kidigator)/.test(x)), all.join(' | '));
    await when('[...document.querySelectorAll("#sheet .picks img")].every(i=>i.naturalWidth>0||i.getBoundingClientRect().top>innerHeight)', 'the icons'); await still('choose'); await finger('Movie Box'); await finger('Block Town'); await until(() => saved().kid.apps.length === 2, 'the choice'); assert.deepEqual([...saved().kid.out.apps].sort(), [FILM, GAME]); console.log('     ' + all.join(' | '));
  };
  await step('a parent opens the page about other apps', async () => {
    execFileSync('bash', [fileURLToPath(new URL('guests/build.sh', import.meta.url)), 'guests'], { stdio: ['ignore', 'ignore', 'inherit'] }); for (const a of ['film', 'game']) { quiet(() => adb('uninstall', 'test.guest.' + a)); adb('install', `guests/${a}.apk`); }
    sh('settings put secure immersive_mode_confirmations confirmed'); start(); await open(); await choosePin(); await still('parents'); await finger('Other apps'); await sheet('Other apps');
    if (ordinary) await tick(); else { await when('/needs the full lock for it/.test(document.querySelector("#sheet").innerText)', 'what it takes'); await still('needs-the-full-lock'); }
  });
  if (ordinary) {
    await step('three things are missing, and each of them is done from here', async () => {
      await finger('Lock this'); await tryOut(); await sheet('Other apps'); await leadHere(() => shot('home-question'), undefined, 'Other apps'); await still('one-step-left');
      const page = async () => { await finger('See which app is open'); await until(() => /settings/.test(front()), 'the page of Android'); await wait(1500); };
      if (API > 34) {                                // as on a device where this app came as a file, and not from a store
        sh(`appops set ${ID} ACCESS_RESTRICTED_SETTINGS deny`); await page(); shot('usage-access-restricted'); await press2(PERMIT, 'the switch'); await wait(2500); shot('restricted-setting'); console.log('     Android says: ' + [...natives().keys()].join(' | ')); assert.ok(!/allow/.test(sh(`appops get ${ID} GET_USAGE_STATS`)), 'it is not restricted');
        for (let i = 0; i < 4 && !mine(); i++) { back(); await wait(1500); } await sheet('Other apps'); await still('restricted-help'); await finger('Open that page'); await until(() => /settings/.test(front()), 'the page about this app'); await wait(1500); shot('page-of-this-app'); await tapOn('More options'); await wait(1000); shot('its-menu'); await press2('Allow restricted settings'); await wait(2000); shot('restricted-allowed'); console.log('     ' + sh(`appops get ${ID} ACCESS_RESTRICTED_SETTINGS`).split('\n').join(' ')); for (let i = 0; i < 4 && !mine(); i++) { back(); await wait(1500); } await sheet('Other apps');
      }
      await page(); shot('usage-access'); await press2(PERMIT, 'the switch'); await until(() => /allow/.test(sh(`appops get ${ID} GET_USAGE_STATS`)), 'the permission'); await wait(700); shot('usage-access-given'); back(); await until(mine, 'the app again', 8000).catch(() => back()); await until(mine, 'the app again');
      await when('!/First, once/i.test(document.querySelector("#sheet").innerText)', 'nothing is missing any more'); await sheet('Other apps'); await still('ready');
      if (API > 32) { await finger('Say “5 minutes left”'); await until(() => button('Allow', '--windows'), 'the question about messages', 30000); shot('messages-question'); await press2('Allow'); await when('!/Say “5 minutes/.test(document.querySelector("#sheet").innerText)', 'the messages'); }
      await finger('‹'); await sheet('Parents'); await still('parents-ready'); await finger('🔒 Lock this'); await kids(true); await until(watching, 'the one who looks after them'); await wait(1500); assert.equal(mode(), 'NONE', 'nothing is pinned'); assert.ok(!button(t.PINNING + 'ok_button', '--windows')); await when(`!!${card(FILM)}&&!!${card(GAME)}`, 'the cards'); await still('kids-shelf');
    });

    // ---------- children ----------
    await step('an app from the shelf stays in front, and its own pages and questions too', async () => {
      await go(FILM); await stays(() => at(FILM), 'the movie player', 5000); shot('movie-player'); await tapOn('Next page'); await until(() => at(FILM, 'Room$Side'), 'its next page'); await stays(() => at(FILM, 'Room$Side'), 'its next page'); back(); await until(() => at(FILM), 'its first page'); await wait(500);
      await tapOn('Camera'); await until(() => /GrantPermissions/.test(front()), 'the question for the camera'); await stays(() => /GrantPermissions/.test(front()), 'the question', 4000); shot('question-for-a-permission'); await until(async () => { for (const id of ['com.android.permissioncontroller:id/permission_deny_button', 'com.android.permissioncontroller:id/permission_deny_and_dont_ask_again_button']) { const b = button(id); if (b) { tap(b); return true; } } return false; }, 'its button', 30000); await until(() => at(FILM), 'the movie player again'); await stays(() => at(FILM), 'the movie player');
      await tapOn('Other app'); await until(() => at(GAME), 'the game, which is allowed too'); await stays(() => at(GAME), 'the game');
    });
    await step('leaving an app leads to the shelf', async () => {
      await led('the home button', home); assert.ok(seconds(FILM) > 5 && seconds(GAME) > 2, JSON.stringify(saved().kid.log)); await go(FILM); await wait(500); await led('the back key', () => { back(); }); await go(FILM); await wait(500); const s = await led('the list of open apps', () => sh('input keyevent APP_SWITCH')); await still('back-again');
      await go(GAME); sh('cmd statusbar expand-notifications'); await wait(1500); shot('notifications'); sh('cmd statusbar collapse'); await wait(500); await led('the settings, opened from above', () => sh(SETTINGS)); assert.match(await toast(), /is closed in kid mode/); await still('closed-in-kid-mode'); await until(() => (saved().kid.stops[today()] || {}).app > 0, 'the count of what was closed', 80000); return `the open apps were there for ${s} ms`;
    });
    await step('whatever an app opens, the shelf comes back', async () => {
      const all = {}; for (const what of ['Settings', 'Settings apart', 'Website', 'Fall over']) { all[what] = await lead(FILM, what); await go(FILM); await stays(() => at(FILM), `the movie player after “${what}”`, 2500); await led('the home button', home); }
      await run('document.querySelector("#sheet").open&&document.querySelector("#sheet").close()'); return JSON.stringify(all);
    });
    await step('an app in a small picture', async () => { await go(FILM); await wait(500); await led('“Small picture”', inside('Small picture')); await wait(1500); shot('small-picture'); await stays(mine, 'the shelf', 3000); await go(GAME); await stays(() => at(GAME), 'the game under it'); await led('the home button', home); await go(FILM); await stays(() => at(FILM), 'the movie player in full'); await led('the home button', home); });
    await step('one that parents have not allowed is closed', async () => {
      await parent(); await finger('Other apps'); await when('document.querySelectorAll("#sheet .picks label").length>3', 'the apps'); await finger('Block Town'); await until(() => saved().kid.out.apps.length === 1, 'one app less'); await close(); await when('!' + card(GAME), 'its card is gone'); await lead(FILM, 'Other app'); assert.match(await toast(), /Block Town/);
      await parent(); await finger('Other apps'); await when('document.querySelectorAll("#sheet .picks label").length>3', 'the apps'); await finger('Block Town'); await until(() => saved().kid.out.apps.length === 2, 'both apps'); await close();
    });
    const stream = (API < 30 ? 'media' : 'cmd media_session') + ' volume --stream 3 ', loud = () => Number((quiet(() => sh(stream + '--get')).match(/volume is (\d+)/) || [])[1]);
    await step('the volume stays where parents want it, in other apps too', async () => { const was = loud(); await go(FILM); await wait(500); for (let i = 0; i < 4; i++) sh('input keyevent VOLUME_UP'); const high = loud(); await wait(400); shot('volume'); await until(() => loud() === was, `the volume from ${high} back to ${was}`, 8000); await stays(() => at(FILM), 'the movie player'); await led('the home button', home); return `from ${high} back to ${was}`; });

    // ---------- the time ----------
    const playing = () => /state=PlaybackState \{state=(?:PLAYING\()?3/.test(quiet(() => sh('dumpsys media_session')));
    await step('the time is up in the middle of a movie', async () => {
      stop(); await wait(700); change(s => { Object.assign(s.kid.time, { week: 15, end: 15 }); s.kid.log = { [today()]: { ['app:' + FILM]: 15 * 60 - 80 } }; }); start(); await open(); assert.match(await run('document.querySelector("#left").innerText'), /^2 min left/); await go(FILM); const was = Date.now(); await tapOn('Music'); await until(playing, 'the music'); let told = 0;
      for (let i = 0; i < 40 && !told; i++) { if (/ Toast\}|com\.thearcadeshelf\.app.*Toast/.test(quiet(() => sh('dumpsys window windows')))) told = Date.now(); else await wait(400); } shot('a-minute-left'); await stays(() => at(FILM), 'the movie player', 2000);
      await until(mine, 'the shelf', 100000); const s = Math.round((Date.now() - was) / 1000); await when('/Time is up for today/.test(document.body.innerText)&&!document.hidden', 'the end'); await until(() => !playing(), 'silence', 6000); await still('time-up'); assert.equal(await run('document.querySelectorAll(".card").length'), 0);
      await calms('the movie player, opened from somewhere else', () => sh(`am start -n '${FILM}/test.guest.Room$Door'`)); await wait(1000); await calms('its first page, opened from the list of open apps', () => sh(`am start -n ${FILM}/test.guest.Room 2>&1 || am start -n '${FILM}/test.guest.Room$Door'`));
      await press('document.querySelector(".stop button")'); await sheet('Enter the PIN'); await run(pin(PIN)); await sheet('More time'); await finger('15 minutes'); await when('!!' + card(FILM), 'the shelf again'); await go(FILM); await stays(() => at(FILM), 'the movie player'); await led('the home button', home); return `after ${s} s, ${told ? 'with a word about it before' : 'WITHOUT a word before'}`;
    });

    await step('music that goes on behind the shelf ends with the time, and what is always allowed goes on', async () => {
      await anew(s => { plain(s); s.kid.time.week = s.kid.time.end = 15; s.kid.log = { [today()]: { ['app:' + FILM]: 15 * 60 - 45 } }; });
      await go(FILM); await tapOn('Music'); await until(playing, 'the music'); await led('the home button', home); assert.ok(playing(), 'music goes on behind the shelf'); await when('/Time is up for today/.test(document.body.innerText)', 'the end', 90000); await until(() => !playing(), 'silence', 8000);
      await anew(s => { s.kid.log = { [today()]: { ['app:' + GAME]: 15 * 60 } }; }); await when('/Time is up for today/.test(document.body.innerText)', 'the end'); await parent(); await finger('Time'); /* what is always allowed uses up no time, so another app has done that */ await sheet('Time'); await finger('Always allowed'); await sheet('Always allowed'); await finger('Movie Box'); await until(() => saved().kid.out.free.includes(FILM), 'the choice'); await still('always-allowed'); await close(); await when('!!' + card(FILM), 'its card'); assert.equal(await run('document.querySelectorAll("#grid .card").length'), 1); await still('time-up-but-one');
      await go(FILM); await tapOn('Music'); await until(playing, 'the music'); await stays(() => at(FILM), 'the movie player, which is always allowed', 20000); assert.ok(playing(), 'its music goes on'); await tapOn('Other app'); await until(mine, 'the shelf, because the time of the other app is up', 20000); await wait(1200); assert.ok(mine()); assert.ok(playing(), 'its music still goes on');
      try { sh('cmd media_session dispatch pause'); } catch { sh('input keyevent 127'); } /* Android 12 knows the command, but fails at it */ await anew(plain);
    });
    await step('an app that is not on the device any more', async () => {
      await listen(); adb('uninstall', GAME); if (await run('!!' + card(GAME)) && await press(card(GAME), 'the card of an app that has gone').then(() => true, () => false)) { await when('!' + card(GAME), 'the end of its card', 15000); assert.match(await toast(), /^$|is not on this phone any more/); await still('app-has-gone'); }
      await parent(); await finger('Other apps'); await when('/Not on this phone/i.test(document.querySelector("#sheet").innerText)', 'what is missing', 30000); await run('[...document.querySelectorAll("#sheet .picks h4")].at(-1).scrollIntoView({block:"center"})'); await still('app-has-gone-parents'); await close(); adb('install', 'guests/game.apk'); await go(FILM); await led('the home button', home); await when('!!' + card(GAME), 'its card again', 15000); await go(GAME); await led('the home button', home);
    });
    /** Every screen that Android counts as "in front". With a split display there are two. */
    const all = () => quiet(() => sh('dumpsys activity activities | grep ResumedActivity')), task = app => (quiet(() => sh('dumpsys activity activities')).match(new RegExp(`Task\\{\\w+ #(\\d+) [^}]*\\bA=\\d+:${app}`)) || [])[1];
    /** What was in front while something happens. The phone itself looks, many times a second. Which of these was there, and when, in ms after that? The log of a phone where one stays too long is worth a look. */
    const seen = async (what, act, ms = 8000) => {
      const time = () => Number(sh('cat /proc/uptime').split(' ')[0]) * 1000; quiet(() => sh(`nohup sh -c 'e=$(($(cut -d. -f1 /proc/uptime)+${ms / 1000 + 5})); while [ $(cut -d. -f1 /proc/uptime) -lt $e ]; do echo "$(cut -d" " -f1 /proc/uptime) $(dumpsys activity activities | grep ResumedActivity | tr "\\n" " ")"; done' > /data/local/tmp/seen.txt 2>&1 < /dev/null &`));
      await wait(500); const was = time(); await act(); const end = Math.round(time() - was), rows = []; await wait(ms);
      for (const r of sh('cat /data/local/tmp/seen.txt').split('\n')) {
        const t = Math.round(parseFloat(r) * 1000 - was), who = [...new Set((r.match(/[\w.]+\/[\w.$]+/g) || []).filter(x => what.test(x)).map(x => x.split('/')[0].split('.').at(-1)))].join('+'), last = rows.at(-1);
        if (t > 0 && who) { if (last && last.who === who && t - last.to < 600) last.to = t; else rows.push({ who, from: t, to: t }); }
      }
      if (rows.some(r => r.to - Math.max(r.from, end) > 2000)) phone.evidence('LONG-' + end);
      return (rows.map(r => `${r.who} from ${r.from} to ${r.to} ms`).join(' and ') || 'never there') + ` (${end} ms for that itself)`;
    };
    const other = /com\.android\.settings/, beside = () => other.test(all());
    /** Android remembers two apps that share the display. If the children open one of them again, the other one must not come back with it, or the shelf has to separate them at once. */
    const alone = async what => { shot('beside-' + what.replace(/\W+/g, '-')); assert.ok(!beside(), 'the settings are still there: ' + all()); if (!mine()) await led('the home button', home); const s = await seen(other, () => go(FILM), 6000); await holds(() => at(FILM) && !beside(), 'the movie player alone', 2000, 20000); await led('the home button', home); return ', and with the next tap ' + s; };
    if (API > 31) await step('a second app beside the first one, or beside the shelf', async () => {
      await go(FILM); await wait(500); const says = ['opened by the movie player: ' + await seen(other, inside('Settings beside')) + await alone('opened by the movie player')];
      // The home button while Android still opens both. Android then may not notice that they are gone.
      for (const s of ['0', '.4', '.8']) { await go(FILM); await wait(500); const { x, y } = await native('Settings beside'); await calms(`the home button ${s} s after that`, () => sh(`input tap ${x} ${y}; sleep ${s}; input keyevent HOME`)); says.push(`home button ${s} s after that` + await alone('home button ' + s)); }
      if (/moveToSideStage/.test(quiet(() => sh('wm shell splitscreen help 2>&1')))) for (const what of ['the movie player', 'the shelf']) {
        if (!task('com.android.settings')) { quiet(() => sh(SETTINGS)); await until(() => task('com.android.settings'), 'the settings, somewhere'); await until(mine, 'the shelf again', 15000); }
        if (what === 'the movie player') await go(FILM); else if (!mine()) await led('the home button', home); const id = task('com.android.settings'); let said = ''; says.push(`beside ${what}: ` + await seen(other, () => { said = sh(`wm shell splitscreen moveToSideStage ${id} 1 2>&1`); })); if (said) console.log('     ' + said.split('\n')[0]); says[says.length - 1] += await alone(what);
      }
      return says.join(', ');
    });

    // ---------- a tablet ----------
    // On a large screen Android has a bar with apps at the bottom, over other apps too. Children can tap one of them, or pull it beside the app that is open.
    if (API > 31) await step('on a tablet, with a bar of apps at the bottom', async () => {
      const size = async (...how) => { phone.gone(); for (const c of how) sh(c); await wait(9000); if (!mine()) home(); await until(mine, 'the shelf', 60000); await open(); await kids(true); await when('!!' + card(FILM), 'the cards', 30000); await until(watching, 'the one who looks after them', 20000); }, says = [];
      const bar = all => [...all].filter(([name, n]) => n.y > 715 && n.box[3] - n.box[1] < 90 && /^(Phone|Messages|Chrome|Camera|Play Store|YouTube|Gmail|Photos|Maps|Clock|Calendar|Files|Settings|Contacts|Messaging|WebView Browser Tester)$/.test(name));
      /** A menu or a hint of the bar has the keys as long as it is open. A tap beside it closes it, where neither the shelf nor the movie player has a button. */
      const clear = async () => { for (let i = 0; i < 6 && !mine() && !within('test.guest.film'); i++) { if (/Taskbar|[Ll]auncher/.test(front())) tap([900, 100]); await wait(900); } };
      /** The movie player, and nothing else. A finger that came too late for the bar may have opened a game on the shelf, so the home button first. */
      const film = async () => { for (let i = 0; i < 3; i++) { await clear(); if (!at(FILM)) { await until(mine, 'the shelf'); home(); await wait(1500); await until(mine, 'the shelf'); await go(FILM); } await wait(1500); if (at(FILM)) break; } await stays(() => at(FILM), 'the movie player', 1500); };
      /** The bar over the movie player. Android 15 and newer show it only after a short swipe, and the first time with a hint. */
      const up = API > 34 ? 'input swipe 640 798 640 735 350; sleep 0.6; ' : '';
      const show = async () => { for (let i = 0; ; i++) { await film(); if (up) sh(up); let all = natives(); const done = all.get('Done'); if (done) { shot('tablet-hint'); tap([done.x, done.y]); await wait(700); all = natives(); } const icons = bar(all); if (icons.length || i === 3) return icons; } };
      const strange = { test: r => (r.match(/[\w.]+\/[\w.$]+/g) || []).some(x => !/^(test\.guest|com\.thearcadeshelf\.app)/.test(x)) };
      /** One app out of the bar. Then the shelf is back, or Android has taken the finger for something else, and the movie player is still there alone. */
      const out = async (name, what, how) => { await film(); says.push(`“${name}” ${what}: ` + await seen(strange, () => sh(up + how), 5000)); shot('tablet-' + what.split(' ')[0]); await clear(); if (at(FILM) && !strange.test(all())) return; const why = `the shelf after “${name}” was ${what}`; await until(mine, why); await stays(mine, why); await when('innerWidth>1200', 'the shelf over the whole screen', 6000); await still('tablet-after-' + what.split(' ')[0]); };
      try {
        await size('wm size 1280x800', 'wm density 160'); await until(() => !bar(natives()).length, 'the shelf without the bar of apps', 15000); shot('tablet-shelf');
        const icons = await show(); shot('tablet-bar'); says.push('in the bar: ' + (icons.map(i => i[0]).join(', ') || 'nothing')); const [name, { x, y } = {}] = icons.find(i => /Chrome|Messages|Messaging|Camera/.test(i[0])) || icons[0] || [];
        if (name) { await out(name, 'tapped', `input tap ${x} ${y}`); for (const [where, to] of [['to the right of the movie', 1180], ['to its left', 100], ['to the right again', 1180]]) await out(name, 'pulled ' + where, `input draganddrop ${x} ${y} ${to} 380 2500`); }
        await film(); says.push('opened beside: ' + await seen(other, inside('Settings beside')) + await alone('on a tablet')); await go(FILM); await led('the list of open apps', () => sh('input keyevent APP_SWITCH')); await lead(FILM, 'Settings');
      } finally { await size('wm size reset', 'wm density reset'); }
      return says.join(', ');
    });

    // ---------- the screen lock of the device ----------
    await step('the screen lock of the device comes after a pause, and can open the parents area', async () => {
      const dark = () => /mWakefulness=(Asleep|Dozing)/.test(quiet(() => sh('dumpsys power | grep mWakefulness='))), asks = () => { phone.calm(); return !mine() || /BiometricPrompt|ConfirmDevice|ConfirmLock/.test(front()); }; sh('locksettings set-pin ' + LOCK); t.secured = true;
      try {
        await go(FILM); sh('input keyevent SLEEP'); await until(dark, 'the dark screen'); await wait(9000); sh('input keyevent WAKEUP'); await wait(3000); assert.ok(locked(), 'the lock screen'); shot('lock-screen'); await wait(3000); assert.ok(locked(), 'the lock screen stays'); await unlock(); await until(() => at(FILM), 'the movie player behind it'); await stays(() => at(FILM), 'the movie player'); await led('“Settings”', inside('Settings'));
        await parent(); await finger('PIN'); await sheet('PIN'); await finger('The phone’s screen lock'); await until(asks, 'the question of Android'); await wait(1500); await stays(asks, 'the question of Android', 5000); shot('screen-lock-question'); await t.typed(LOCK, () => !asks(), 'the end of the question'); await until(() => saved().kid.ways.includes('device'), 'the proof'); await close().catch(() => {});
        await go(FILM); await led('the home button', home); await exit(); await tapOn('Use the screen lock'); await until(asks, 'the question of Android'); await wait(2500); await t.typed(LOCK, () => !asks(), 'the end of the question'); await native('What would you like to do?'); await tapOn('Open the parents area'); await sheet('Parents'); await close(); assert.ok(watching()); await go(FILM); await led('the settings', () => sh(SETTINGS));
      } finally { quiet(() => sh('locksettings clear --old ' + LOCK)); t.secured = false; }
    });

    // ---------- if something ends the one who looks after them ----------
    await step('after a restart, the shelf looks after them again', async () => {
      const was = Date.now(); await reboot(); await until(mine, 'the app in front', 120000); const s = Math.round((Date.now() - was) / 1000); await settled(); await open(); await kids(true); await until(watching, 'the one who looks after them'); assert.equal(mode(), 'NONE', 'nothing is pinned'); await still('restarted'); await go(FILM); await stays(() => at(FILM), 'the movie player', 4000); await led('“Settings”', inside('Settings')); return s + ' s';
    });
    await step('if the app itself ends, it comes back over the other one', async () => {
      /** A new process has a new page. */
      const ends = async (what, act) => { phone.gone(); await act(); const was = Date.now(); await until(() => !mine(), 'the end of the app', 3000).catch(() => {}); await until(mine, 'the shelf after ' + what, 90000); await stays(() => mine() || /=null$/.test(front()), 'the shelf after ' + what, 1200); await until(mine, 'the shelf after ' + what, 8000); const ms = Date.now() - was; console.log(`     ${what}: back after ${ms} ms`); return ms; };
      await go(FILM); await wait(1000); const pid = sh('pidof ' + ID).split(' ')[0], s = await ends('its end', () => sh('kill -9 ' + pid)); await open(); await kids(true); await until(watching, 'the one who looks after them'); await go(FILM); await stays(() => at(FILM), 'the movie player'); await led('the settings', () => sh(SETTINGS));
      if (API > 32) { await go(FILM); await wait(12000); const ms = await ends('“Stop” in the list of active apps', () => sh('am stop-app ' + ID)); assert.ok(ms < 30000, 'nobody has looked after them for ' + ms + ' ms'); await open(); await kids(true); await until(watching, 'the one who looks after them'); } return s + ' ms';
    });
    await step('without the permission, the device is pinned as before', async () => {
      await go(FILM); await wait(500); await led('the end of the permission', () => sh(`appops set ${ID} GET_USAGE_STATS ignore`), 20000); await gotIt(); await open(); await when('!' + card(FILM), 'the cards are gone'); await parent(); await finger('Other apps'); await when('/First, once/i.test(document.querySelector("#sheet").innerText)', 'the missing step'); await still('missing-again');
      sh(`appops set ${ID} GET_USAGE_STATS allow`); if (await run('/See which app is open/.test(document.querySelector("#sheet").innerText)')) { await finger('See which app is open').catch(() => {}); if (await until(() => !mine(), 'the page of Android', 6000).catch(() => false)) { await wait(1000); start(); } } await until(mine, 'the app again'); await until(() => watching() && mode() === 'NONE', 'the other way of holding'); await close().catch(() => {}); await when('!!' + card(FILM), 'the cards again'); await lead(FILM, 'Settings');
    });

    // ---------- the ways out ----------
    await step('a parent leaves for a moment, and nothing leads back', async () => {
      await parent(); await finger('Leave for a moment'); await until(() => !mine(), 'the end of the lock'); await wait(2000); shot('left'); const where = front(); sh(SETTINGS); await until(() => /settings/.test(front()), 'the settings'); await stays(() => /settings/.test(front()), 'the settings', 6000); assert.ok(!watching()); home(); await until(mine, 'the shelf'); await open().catch(() => {}); await kids(true); await until(watching, 'the one who looks after them', 15000); await lead(FILM, 'Settings'); return where;
    });
    await step('the number pad ends all of it, and one tap locks again', async () => {
      await exit(); await enter(PIN); await native('What would you like to do?'); await tapOn('Unlock this phone'); await until(() => !mine(), 'the end of the lock'); assert.equal(saved().kid.on, false); await until(() => !watching(), 'nobody looks after them any more'); sh(SETTINGS); await until(() => /settings/.test(front()), 'the settings'); await stays(() => /settings/.test(front()), 'the settings', 5000);
      phone.gone(); start(); await open(); await kids(false); await press('document.querySelector("#lock")'); await kids(true); await until(watching, 'the one who looks after them'); await lead(FILM, 'Settings');
    });
    await step('a computer ends it too, in the middle of an app', async () => {
      await go(FILM); await wait(500); const said = sh(`su shell sh -c 'am broadcast -n ${ID}/.Free' 2>&1`); assert.match(said, /Kid mode is off/, said); await until(() => !watching(), 'nobody looks after them any more'); await wait(1500); sh(SETTINGS); await until(() => /settings/.test(front()), 'the settings'); await stays(() => /settings/.test(front()), 'the settings', 5000); shot('free');
    });
  }

  // ---------- the full lock ----------
  /** Android itself keeps the other apps out. So nothing foreign may be seen, not even for a moment. (From Android 12 on, it says so in a window of its own.) */
  const shut = async (what, act, app = FILM) => { await act(); for (const end = Date.now() + 3000; Date.now() < end; await wait(250)) assert.ok(mine() || within(app) || /BlockedApp|ActionDisabled|=null$/.test(front()), `${what} leads to ${front()}`); shot('shut-' + what.replace(/\W+/g, '-')); for (let i = 0; i < 3 && /BlockedApp|ActionDisabled/.test(front()); i++) { back(); await wait(900); } assert.equal(mode(), 'LOCKED'); };
  /** Android 10 keeps some of them out, and lets an app open others inside of itself. Then the shelf comes. In any case, nothing foreign stays. Returns how long it was there. */
  const soon = async (what, act, app = FILM) => {
    await act(); const was = Date.now(); let seen = 0; for (; Date.now() - was < 15000; await wait(250)) if (!mine() && !within(app) && !/=null$/.test(front())) seen = Date.now(); else if (Date.now() - Math.max(seen, was) > 3000) break;
    shot('soon-' + what.replace(/\W+/g, '-')); assert.ok(mine() || within(app), `${what} leads to ${front()}`); assert.equal(mode(), 'LOCKED'); return seen ? seen - was : 0;
  };
  await step('the full lock takes other apps with it', async () => {
    const said = sh(`dpm set-device-owner ${ID}/.Guard 2>&1`); assert.match(said, /Success/, said); phone.gone(); if (ordinary) { start(); await open(); if (!saved().kid.pin) await choosePin(); else { await press('document.querySelector("#settings")'); await finger('Parental controls'); await sheet('Enter the PIN'); await run(pin(PIN)); await sheet('Parents'); } await finger('Other apps'); if (!saved().kid.apps.length) await tick(); }
    else { home(); await wait(800); start(); await open(); if (!await run('document.querySelector("#sheet").open')) { await press('document.querySelector("#settings")'); await finger('Parental controls'); await sheet('Enter the PIN'); await run(pin(PIN)); await sheet('Parents'); await finger('Other apps'); } await tick(); }
    if (!saved().kid.stay) { await finger('Lock this'); if (!ordinary) await tryOut(); await sheet('Other apps'); }
    if (API < 30) { await finger('See which app is open'); await until(() => /settings/.test(front()), 'the page of Android'); await wait(1500); shot('usage-access'); await press2(PERMIT, 'the switch'); await wait(700); back(); await until(mine, 'the app again'); }
    await when('!/First, once/i.test(document.querySelector("#sheet").innerText)', 'nothing is missing'); await still('other-apps-full-lock'); await finger('‹'); await finger('🔒 Lock this'); await until(() => mode() === 'LOCKED', 'the full lock', 40000); await wait(1500); await open(); await kids(true); await when(`!!${card(FILM)}&&!!${card(GAME)}`, 'the cards'); await until(watching, 'the one who counts the time'); await still('kids-shelf-full-lock');
  });
  await step('under the full lock an app opens, and nothing else does', async () => {
    await go(FILM); await stays(() => at(FILM), 'the movie player', 4000); assert.equal(mode(), 'LOCKED'); shot('movie-player-full-lock'); await tapOn('Next page'); await until(() => at(FILM, 'Room$Side'), 'its next page'); back(); await until(() => at(FILM), 'its first page'); await tapOn('Camera'); if (await until(() => /GrantPermissions/.test(front()), 'the question for the camera', 6000).catch(() => false)) { await stays(() => /GrantPermissions/.test(front()), 'the question'); shot('question-full-lock'); back(); await wait(700); if (/GrantPermissions/.test(front())) await until(async () => { for (const id of ['com.android.permissioncontroller:id/permission_deny_button', 'com.android.permissioncontroller:id/permission_deny_and_dont_ask_again_button']) { const b = button(id); if (b) { tap(b); return true; } } return false; }, 'its button', 30000); await until(() => at(FILM), 'the movie player'); }
    await tapOn('Other app'); await until(() => at(GAME), 'the game'); await stays(() => at(GAME), 'the game'); await led('the home button', home); const all = [];
    for (const what of ['Settings', 'Settings apart', 'Settings beside', 'Website']) { await go(FILM); await wait(500); if (API < 30) all.push(`${what} was there for ${await soon(what, inside(what))} ms`); else await shut(what, inside(what)); if (within(FILM)) await led('the home button', home); }
    await go(FILM); await shut('the settings from above', () => quiet(() => sh(SETTINGS))); if (!within(FILM)) { home(); await go(FILM); } await shut('the open apps', () => sh('input keyevent APP_SWITCH')); home(); await until(mine, 'the shelf after the open apps'); await wait(1500); await go(FILM); await shut('the notifications', () => sh('cmd statusbar expand-notifications')); quiet(() => sh('cmd statusbar collapse')); if (mine()) await go(FILM); await led('“Fall over”', inside('Fall over')); return all.join(', ');
  });
  await step('the time is up under the full lock', async () => {
    await swap(s => { plain(s); s.kid.time.week = s.kid.time.end = 15; s.kid.log = { [today()]: { ['app:' + FILM]: 15 * 60 - 35 } }; }); await go(FILM); const was = Date.now(); await until(mine, 'the shelf', 70000); await when('/Time is up for today/.test(document.body.innerText)&&!document.hidden', 'the end'); const s = Math.round((Date.now() - was) / 1000); await wait(1500); assert.ok(mine()); await calms('the movie player, opened from somewhere else', () => quiet(() => sh(`am start -n '${FILM}/test.guest.Room$Door'`)));
    await press('document.querySelector(".stop button")'); await sheet('Enter the PIN'); await run(pin(PIN)); await sheet('More time'); await finger('15 minutes'); await when('!!' + card(FILM), 'the shelf again'); return `after ${s} s`;
  });
  await step('under the full lock, an app that parents take back is closed', async () => { await go(GAME); await led('the home button', home); await parent(); await finger('Other apps'); await when('document.querySelectorAll("#sheet .picks label").length>3', 'the apps'); await finger('Block Town'); await until(() => saved().kid.out.apps.length === 1, 'one app less'); await close(); await wait(1500); await go(FILM); await shut('the game that was taken back', inside('Other app')); await led('the home button', home); });
  await step('after a restart, without a single tap', async () => {
    await reboot(); await until(() => mine() && mode() === 'LOCKED', 'the full lock', 120000); await settled(); await open(); await kids(true); await go(FILM); await stays(() => at(FILM), 'the movie player', 4000); if (API > 29) await shut('Settings', inside('Settings')); if (!mine()) await led('the home button', home);
  });
  await step('a parent leaves for a moment, and ends the full lock', async () => {
    await parent(); await finger('Leave for a moment'); await until(() => mode() === 'NONE' && !mine(), 'the end of the lock'); await wait(1500); sh('wm dismiss-keyguard'); /* after a restart, the lock screen comes now that nothing holds it back */ await wait(1000); sh(SETTINGS); await until(() => /settings/.test(front()), 'the settings'); await stays(() => /settings/.test(front()), 'the settings', 5000); assert.ok(!watching()); home(); await until(() => mine() && mode() === 'LOCKED', 'the full lock, from the home button'); await open(); await kids(true); await go(FILM); await wait(500);
    const said = sh(`su shell sh -c 'am broadcast -n ${ID}/.Free' 2>&1`); assert.match(said, /Kid mode is off/, said); await until(() => mode() === 'NONE', 'the end of the lock'); await wait(1500); sh(SETTINGS); await until(() => /settings/.test(front()), 'the settings'); await stays(() => /settings/.test(front()), 'the settings', 4000); assert.ok(!quiet(() => sh('dumpsys device_policy | grep -A3 "Device Owner"')).includes(ID), 'the full lock is still there');
  });
}

// The real app on a real Android (an emulator in the workflow, or a phone with USB debugging): real taps, the back key, real packs
// from the site, no internet, crashes.    node browser/test/android.mjs app.apk [every part/of | often starts/returns | parents | ways | web | apps | upto 'name of a step']
// Pictures of every step land in the folder "shots".
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { differ, find, pixels } from './png.mjs';
import { NAME, pin, PIN, press as knob } from './sites.mjs';
const [apk, every, share] = process.argv.slice(2), ID = 'com.thearcadeshelf.app', PORT = 9333, long = every === 'every' || every === 'often', kid = /^(parents|ways|web|apps)$/.test(every || ''), PATIENCE = long ? 60000 : 15000;
const adb = (...a) => execFileSync('adb', a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1e8 }).trim(), sh = c => adb('shell', c), quiet = f => { try { return f(); } catch (_) { return ''; } };
const wait = ms => new Promise(r => setTimeout(r, ms)), until = async (f, what, ms = 20000) => { const end = Date.now() + ms; let look = Date.now() + 3000; for (let last; ;) { try { last = await f(); if (last) return last; } catch (e) { last = e.message; } if (Date.now() > end) throw new Error(`waited for ${what} (${String(last).slice(0, 200)})`); if (Date.now() > look) { calm(); look = Date.now() + 3000; } await wait(200); } };
mkdirSync('shots', { recursive: true });
let shots = 0; const grab = () => quiet(() => execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1e8 }).toString('latin1')), shot = (name, picture = grab()) => { const file = `shots/${String(++shots).padStart(2, '0')}-${name}.png`; quiet(() => writeFileSync(file, picture, 'latin1')); return file; };
const steady = async () => { let now = grab(); for (let i = 0, before; i < 6 && now !== before; i++) { await wait(400); before = now; now = grab(); } return now; };
/**
 * The library, once the phone really shows what the page has drawn. Without a graphics card that can take seconds.
 * Then the same page is painted anew without its drawings, and around them everything has to look the same. A web engine can leave old parts
 * standing, and the curves of a drawing once made Android's show a strip of the page twice: the header again, words cut off. No script notices that.
 */
async function still(name) {
  await lib.until('[...document.images].every(i=>i.complete||!i.offsetParent||i.getBoundingClientRect().top>innerHeight)', 'the pictures in view'); await lib.run('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
  shot(name, await steady()); const passing = async () => await lib.run('!document.querySelector("#toast").hidden') || / Toast\}/.test(quiet(() => sh('dumpsys window windows')));
  for (let more = 2; ; more--) {                                               // a word that passes by may end between the two pictures. A fault stays
    await until(async () => !await passing(), 'the end of a word that passes by', 12000).catch(() => {}); /* Android 12 can keep one in its list long after it has gone */ const { count, box, plain, dark } = await compare(await steady());
    // Without a finger on the glass, Android can take a page for a button that somebody has chosen, and lays a white veil over all of it. Its dark ground is nowhere then.
    assert.ok(dark > 20000, `“${name}” lies under a veil: only ${dark} pixels are as dark as the shelf`); if (count < 200) return;
    if (!more) { shot(name + '-plain', plain); throw new Error(`“${name}” does not show what was drawn: ${count} pixels between ${box.slice(0, 2)} and ${box.slice(2)}`); }
  }
}
const paint = (colour, see) => lib.run(`new Promise(done=>{for(const e of [document.body,document.querySelector('dialog[open]')])if(e)e.style.backgroundColor='${colour}';for(const e of document.querySelectorAll('svg'))e.style.visibility='${see}';let n=4;const next=()=>n--?requestAnimationFrame(next):done();next()})`);
async function compare(now) {
  await paint('#345', 'hidden'); await paint('', 'hidden'); const plain = await steady(), [a, b] = [now, plain].map(p => pixels(Buffer.from(p, 'latin1')));
  const [size, wide, high, drawings] = await lib.run('[devicePixelRatio,innerWidth,innerHeight,[...document.querySelectorAll("svg")].map(e=>e.getBoundingClientRect()).filter(r=>r.width).map(r=>[r.left,r.top,r.right,r.bottom])]'); await paint('', '');
  // What the page does not fill belongs to the phone, with bars and a clock. It can be on any side, so a drawing is somewhere in a box that is bigger by that.
  const rest = [a.width - wide * size, a.height - high * size].map(v => Math.max(0, Math.round(v)));
  return { plain, dark: find(a, [20, 26, 21], 12).count, ...differ(a, b, rest[1], drawings.map(d => d.map((v, i) => v * size + (i < 2 ? -3 : 3 + rest[i % 2])))) };
}

// ---------- the pages inside the app, through Chrome's own developer connection ----------
class Page {
  constructor(ws) { this.ws = ws; this.n = 0; this.open = new Map(); ws.onmessage = m => { const d = JSON.parse(m.data), f = this.open.get(d.id); if (f) { this.open.delete(d.id); f(d); } }; ws.onclose = () => { for (const f of this.open.values()) f({ error: { message: 'the page is gone' } }); }; }
  static async at(match) {
    return until(async () => {
      const pid = sh(`pidof ${ID}`).split(' ')[0]; adb('forward', `tcp:${PORT}`, `localabstract:webview_devtools_remote_${pid}`);
      const t = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).find(x => x.type === 'page' && (match.test ? match.test(x.url) : x.url.startsWith(match))); if (!t) return null;
      const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; }); return new Page(ws);
    }, 'the page ' + match, 30000);
  }
  send(method, params = {}) { return new Promise((ok, no) => { if (this.ws.readyState !== 1) return no(new Error('the page is gone')); const id = ++this.n; this.open.set(id, d => d.error ? no(new Error(d.error.message)) : ok(d.result)); this.ws.send(JSON.stringify({ id, method, params })); setTimeout(() => { if (this.open.delete(id)) no(new Error(method + ' did not answer')); }, PATIENCE); }); }
  async run(code) { const r = await this.send('Runtime.evaluate', { expression: code, awaitPromise: true, returnByValue: true, userGesture: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; }
  until(code, what = code, ms) { return until(() => this.run(code), what, ms); }
  close() { this.ws.close(); }
}
const APP = 'https://app.thearcadeshelf.com/', SITE = 'https://thearcadeshelf.com/', API = Number(sh('getprop ro.build.version.sdk'));
// "stop": if a pinned app is the home screen as well, Android 11 forgets to end the pin together with the app, and then starts nothing at all until a restart. Only a computer can end an app like this.
const start = (...more) => { sh(['am start -W -n', `${ID}/.Main`, ...(more.length ? more : ['-a android.intent.action.MAIN -c android.intent.category.LAUNCHER'])].join(' ')); pid ||= quiet(() => sh(`pidof ${ID}`)).split(' ')[0]; }, back = () => sh('input keyevent BACK'), stop = () => { pid = ''; nagged = false; return sh(`${API === 30 ? 'am task lock stop; ' : ''}am force-stop ${ID}`); };
const state = g => g.run('JSON.stringify(__shelfPlay.state())').then(JSON.parse), pick = 'const card=n=>[...document.querySelectorAll(".card")].find(c=>c.dataset.id===n);';
// The middle of a button in a notice, by its text or its name in Android (android:id/button1). While a picture moves, "uiautomator dump" gives up and leaves the old file; a notice itself never moves.
const button = (what, where = '') => { if (API < 30 && what.endsWith('screen_pinning_ok_button')) return pinning(); const n = quiet(() => sh(`uiautomator dump ${where} /sdcard/ui.xml | grep -q dumped && cat /sdcard/ui.xml`)).match(new RegExp(`(?:text|resource-id)="${what}"[^>]*bounds="\\[(\\d+),(\\d+)\\]\\[(\\d+),(\\d+)\\]`)); return n && [(+n[1] + +n[3]) >> 1, (+n[2] + +n[4]) >> 1]; }, tap = ([x, y]) => sh(`input tap ${Math.round(x)} ${Math.round(y)}`);
// Android 10 says nothing about a window that is not the one in front, and its question about the pinning is none. So there it is found by its colour: "Got it" is 84 dp from the right side of the box, and 28 dp from its bottom,
// or 103 dp if the bar with the three buttons is a part of it. (That Android leaves the gestures to its own home screen: with any other one, the buttons are back.)
// (A change of the screen size leaves a white veil over everything on that phone, so every colour can also be a lighter one.)
const veiled = c => c.map(v => Math.round(v * .7 + 76.5)), pinning = () => {
  if (!/ScreenPinningConfirmation/.test(quiet(() => sh('dumpsys window windows')))) return null; const file = 'shots/.question.png'; writeFileSync(file, grab(), 'latin1');
  for (const colour of [[0, 133, 119], veiled([0, 133, 119])]) { const { count, box } = find(file, colour, 6), dp = Number(sh('wm density').match(/(\d+)\s*$/)[1]) / 160; if (count > 40000) return [Math.round(box[2] - 84 * dp), Math.round(box[3] - (sh('settings get secure navigation_mode') === '2' ? 28 : 103) * dp)]; } return null;
};
const search = (lib, word) => lib.run(`(()=>{const s=document.querySelector('#search');s.value=${JSON.stringify(word)};s.dispatchEvent(new Event('input',{bubbles:true}))})()`);
// Is a question of the app in front of the game? It is a second window of the same name. The list of windows comes at once, "uiautomator dump" can take ten seconds.
const asked = () => (quiet(() => sh('dumpsys window windows')).match(/Window #\d+ Window\{\S+ u\d+ com\.thearcadeshelf\.app\/com\.thearcadeshelf\.app\.Main\}/g) || []).length > 1;
const front = () => quiet(() => sh('dumpsys window | grep mCurrentFocus | tail -1')).trim().replace(/\s+/g, ' ');        // the last one: after an app was "not responding", its old window stands above
// Without a graphics card, a heavy 3D game lets the app wait for seconds. Android then shows that it "isn't responding", and that notice takes
// every key. Another notice may come up at any moment, with "Close app" in the place of "Wait".
// If the app goes on before the notice is there, Android misses that and asks every five seconds from then on. In the dark it cannot ask, and ends the app. Only a new start stops it.
// On a busy emulator, Android's own home screen gets such a notice as well.
let nagged = false;
const calm = () => { const f = front(), who = f.match(/Not Responding: ([\w.]+)/)?.[1]; if (!who) return; console.log('     ' + f); if (/launcher/.test(who)) { quiet(() => sh('am force-stop ' + who)); return; } if (who === ID) nagged = true; const go = button('Wait'); if (go && front() === f) tap(go); };
// One press of the back key that did nothing. Android cancels a key when the app waits for the graphics for 5 seconds. Any other reason is a fault.
const clock = () => sh("date '+%m-%d %H:%M:%S.000'"), lost = (id, since) => {
  const all = quiet(() => sh(`logcat -b all -t '${since}'`)).split('\n'), why = all.find(l => /is not responding\. Waited|isCanceled=true|GPU hang/.test(l)), now = front();
  if (why || /Not Responding/.test(now)) return console.log(`     ${id}: Android took the back key: ${(why || now).slice(0, 260)}`);
  bad++; console.log(`BAD  ${id}: the back key got lost. In front: ${now}\n` + all.filter(l => /KEYCODE_BACK|[Cc]ancel|Dropping|input_focus|wm_on|am_anr|am_crash|Back(Invoked|Nav|Anim)|InputDispatcher|ViewRootImpl|InputMethod|ImeTracker/.test(l)).slice(-40).map(l => '     ' + l.slice(0, 260)).join('\n'));
};
const online = async on => { quiet(() => sh(`cmd connectivity airplane-mode ${on ? 'disable' : 'enable'}`)); await until(() => { let r = 'no'; try { r = sh('ping -c1 -W2 1.1.1.1 >/dev/null 2>&1 && echo yes || echo no'); } catch (_) { /* no */ } const seen = /mNetworkCapabilities|NOT_SUSPENDED|VALIDATED/.test(sh('dumpsys connectivity | grep -m1 "Active default network"')) || !/none/i.test(sh('dumpsys connectivity | grep -m1 "Active default network"')); return on ? seen : !seen || r === 'no'; }, on ? 'the network' : 'no network', 40000); await wait(1500); };
const results = []; let bad = 0, row = 0, pid = '', recover = null;       // recover: after a step that failed, back to where the next one begins
// The phone's own log as a file, and the lines that say why something went away.
function evidence(name) {
  const all = quiet(() => sh('logcat -b all -d')); writeFileSync(`shots/log-${name.replace(/\W+/g, '-')}.txt`, all);
  console.log(all.split('\n').filter(l => /FATAL|Fatal signal|DEBUG   :|am_crash|am_anr|am_proc_died|am_kill|am_low_memory|lowmemorykiller|lmkd|has died|Killing |tombstone|chromium: \[|Renderer process|ANR in|JNI DETECTED|Abort message/.test(l)).slice(-70).map(l => '     ' + l.slice(0, 260)).join('\n')); return all;
}
// The app must never go away by itself. If it does, the phone's log says why.
function alive(name) {
  const now = quiet(() => sh(`pidof ${ID}`)).split(' ')[0]; if (pid && now !== pid) {
    bad++; const play = new RegExp(`Killing ${pid}:.* depends on provider com.google.android.gms`).test(evidence(name));
    console.log(play ? `BAD  Google Play services restarted, and Android ended the app with them. Not a fault of the app, try again: ${name}` : `BAD  the app went away by itself: ${name}`);
  }
  pid = now;
}
async function step(name, f) { const t = Date.now(); try { const say = await f(); row = 0; results.push(name); console.log(`ok   ${name}${say ? ': ' + say : ''} (${((Date.now() - t) / 1000).toFixed(1)} s)`); } catch (e) { bad++; shot('BAD-' + name.replace(/\W+/g, '-')); console.log(`BAD  ${name}: ${String(e.message).split('\n').slice(0, 6).join(' | ')} ${(e.stack || '').split('\n').find(l => l.includes('android.mjs'))?.trim() || ''}`); quiet(() => writeFileSync(`shots/log-BAD-${name.replace(/\W+/g, '-')}.txt`, sh('logcat -b all -d -t 9000'))); if (recover) { await recover().catch(e => console.log('     and then: ' + e.message)); } else if (/page is gone/.test(e.message) && !long) { evidence(name); lib = await Page.at(APP).catch(() => lib); } if (bad > 4 && !long && !kid || ++row > 5) { console.log('That is enough.'); process.exit(1); } } alive(name); if (every === 'upto' && name === share) { console.log(`${bad} bad`); process.exit(bad ? 1 : 0); } }

console.log(`Android ${sh('getprop ro.build.version.release')} (API ${API}), web engine ${quiet(() => sh('dumpsys webviewupdate')).match(/Current WebView package[^:]*: \(([^)]*)\)/)?.[1] || '?'}, patience ${sh('getprop ro.hw_timeout_multiplier') || 1}`);
// An emulator lets the test do everything. Right after a start it may only close the connection, so ask again.
const root = async () => { for (let i = 0; i < 6; i++) { quiet(() => adb('root')); await wait(1500); adb('wait-for-device'); if (quiet(() => sh('id -u')) === '0') return; } };
quiet(() => adb('uninstall', ID)); adb('install', apk); await root(); quiet(() => sh('logcat -b all -c'));
// An emulator is set up for the test. Somebody's own phone stays as it is.
if (/1/.test(sh('getprop ro.boot.qemu; getprop ro.kernel.qemu'))) for (const c of [
  'settings put global window_animation_scale 0', 'cmd overlay enable com.android.internal.systemui.navbar.gestural',
  'am start -W -n com.android.provision/.DefaultActivity',            // a plain Android ends its first start with this home screen, which then switches itself off. Sometimes that has not happened yet
  ...(long ? [
    'settings put secure immersive_mode_confirmations confirmed',        // Android's notice about the full screen would take the back key; the ordinary test tries that
    // On a new phone, Google Play services restart while they set themselves up. Android then ends every app that is just using them, and
    // the web engine asks them for fonts at each start. Without them, other apps complain with notices.
    'pm disable-user --user 0 com.google.android.gms', 'settings put global heads_up_notifications_enabled 0',
  ] : []),
  // It has no graphics card either: one picture of a heavy 3D game can take a minute. A small screen helps. And no notice that the app
  // "isn't responding", because that takes every key, and no watchdog that restarts Android.
  ...(every === 'every' ? ['wm size 360x800', 'wm density 140', `am set-debug-app --persistent ${ID}`, 'settings put global system_server_watchdog_timeout_ms 1800000'] : []),
]) quiet(() => sh(c));
// A new phone sets itself up after its first start. An emulator then has no time left for anything else, so wait for it.
/** Where the app stands while it does not answer: waiting for the web engine or the graphics, or in our own code. */
const stands = async () => {
  const last = () => quiet(() => sh('ls -t /data/anr | head -1')), before = last(); quiet(() => sh(`kill -3 ${sh('pidof ' + ID).split(' ')[0]}`)); const file = await until(() => last() !== before && last(), 'where it stands', 30000).catch(() => ''); if (!file) return ['', 'it does not even say where'];
  await wait(1000); const all = quiet(() => sh(`cat /data/anr/${file}`)), main = all.slice(all.indexOf('"main" prio=')).split('\n\n')[0].split('\n').filter(l => /^\s+(at|- waiting) /.test(l)).slice(0, 7).map(l => l.trim().replace(/^at /, '').replace(/\(.*/, '')); return [all, main.join(' < ')];
};
const work = async () => { const at = () => sh('cat /proc/stat').split('\n')[0].trim().split(/\s+/).slice(1, 9).map(Number), a = at(); await wait(2000); const d = at().map((v, i) => v - a[i]); return 1 - (d[3] + d[4]) / d.reduce((x, y) => x + y); };
{ const t = Date.now(); let busy = 1; for (let quietly = 0; quietly < 3 && Date.now() - t < 90000;) { busy = await work().catch(() => 1); quietly = busy < .4 ? quietly + 1 : 0; } console.log(`     Android has set itself up after ${Math.round((Date.now() - t) / 1000)} s, ${Math.round(busy * 100)} % busy`); }
const disk = what => Number(quiet(() => sh(`du -sk /data/data/${ID}/${what}`)).split(/\s/)[0]) || 0;
let lib, game;
const keys = () => /mInputShown=true/.test(quiet(() => sh('dumpsys input_method | grep mInputShown')));
// Where the page is on the screen: a finger on a glass over it finds out. ("uiautomator dump" knows it too, but gives up while a picture moves.)
const place = (wide, page) => until(async () => {
  const [a, b] = sh('wm size').match(/(\d+)x(\d+)\s*$/).slice(1).map(n => n >> 1), [x, y] = wide ? [b, a] : [a, b];
  await page.run(`(()=>{document.querySelector('#glass')?.remove();window.hit=null;const g=document.createElement('div');g.id='glass';g.style='position:fixed;inset:0;z-index:99999';g.addEventListener('pointerdown',e=>{hit=[e.clientX,e.clientY].map(v=>v*devicePixelRatio)});(document.querySelector('dialog[open]')||document.body).append(g)})()`);
  await wait(300); tap([x, y]); await wait(700); const hit = await page.run('(document.querySelector("#glass")?.remove(),window.hit)'); return hit && [x - hit[0], y - hit[1]];
}, 'the place of the page', 40000);
// A finger on something in the library, or in the page of a game: where it is on the page, plus where the page is on the screen. It has to be in view and stand still,
// because a sheet moves up when the keyboard opens. Returns the time of the tap.
let corner = {};                                  // measured again after the app ended: an emulator can have another bar at the top after a restart
const press = async (what, name = what, page = lib) => {
  let last = ''; const look = () => until(async () => {
    const now = await page.run(`(()=>{const e=${what};if(!e||!e.getClientRects().length)return '';e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return JSON.stringify([r.x+r.width/2,r.y+r.height/2,devicePixelRatio,innerWidth>innerHeight])})()`), same = now && now === last; last = now; return same;
  }, name);
  await look(); const wide = JSON.parse(last)[3], at = (page === lib ? 'shelf ' : 'game ') + wide; if (!corner[at]) { corner[at] = await place(wide, page); await look(); }
  const [x, y, r] = JSON.parse(last), [left, top] = corner[at], t = Date.now(); tap([left + x * r, top + y * r]); return t;
};
const done = () => {
  const crash = quiet(() => sh('logcat -d')).match(/FATAL EXCEPTION[\s\S]{0,1500}/g) || []; for (const c of crash) if (c.includes(ID)) { bad++; console.log('BAD  the app itself crashed:\n' + c); }
  console.log(bad ? `${bad} bad` : `all ${results.length} fine`); process.exit(bad ? 1 : 0);
};
if (kid) {
  const { default: round } = await import(`./android-${every}.mjs`);
  await round({ ID, APP, API, apk, Page, adb, root, sh, quiet, wait, until, shot, still, start, stop, back, state, button, tap, front, calm, step, evidence, stands, keys, touch: press, gone: () => { pid = ''; corner = {}; }, set recover(f) { recover = f; }, get nagged() { return nagged; }, get lib() { return lib; }, set lib(p) { lib = p; } }); done();
}
start();
if (API < 33) {          // the web engine of an old emulator image never gets updates
  await step('says so when the web engine is too old', async () => { await until(() => /too old/.test(sh('uiautomator dump /sdcard/ui.xml >/dev/null; cat /sdcard/ui.xml')), 'the notice', 40000); shot('too-old'); });
  process.exit(bad ? 1 : 0);
}

if (every === 'every') {
  // Every game: get it, start it, see it move, pause it, go back.
  const open = async () => { if (lib) { stop(); start(); } lib = await Page.at(APP); await lib.until('document.querySelectorAll(".card").length>10', 'the games', 60000); }; await open();
  // Waiting for the graphics is fine on this phone, standing in our own code is a fault.
  const doing = async id => { const [all, main] = await stands(); quiet(() => writeFileSync(`shots/stands-${id}.txt`, all)); console.log(`     ${id} stands at: ${main}`); };
  const [part, of] = (share || '1/1').split('/').map(Number), all = JSON.parse(await lib.run(`fetch('last/shelf.json').then(r=>r.text())`)).games.filter(g => g.p).filter((_, i) => i % of === part - 1), moving = new Set();
  const look = async g => {
    await search(lib, g.n.toLowerCase()); await lib.until(`(()=>{${pick}const c=card(${JSON.stringify(g.id)});if(!c)return false;c.click();return true})()`, 'its card');
    game = await Page.at(SITE + g.p); await game.until('!!window.__shelfPlay && document.readyState==="complete"', 'the page', 90000); await wait(1500);
    const s = await state(game); if (s.frames > 0) moving.add(g.id); if (await game.run('/copied without permission|play the real one/i.test(document.body.innerText)')) throw new Error('the copy protection does not know the app');
    for (let tries = 1; ; tries++) { calm(); const t = clock(); back(); try { await until(async () => (await state(game)).open, 'its menu', 15000); break; } catch (e) { if (tries === 1) await doing(g.id); lost(g.id, t); if (tries > 5) throw e; } }
    const a = await state(game); await wait(300); const b = await state(game); assert.equal(b.frames, a.frames, 'pause');
    await game.run('__shelfPlay.menu(),window.shelfHost.postMessage(JSON.stringify({cmd:"leave"}))').catch(() => {}); game.close(); await lib.until('document.querySelector(".over")||document.querySelector(".card")', 'the library');
    return `${s.frames} pictures`;
  };
  // A game that is too much for this phone gets a second try, and must not take the next one with it.
  for (const g of all) await step(g.id, async () => { try { return await look(g); } catch (e) { console.log(`     ${g.id}, once more: ${e.message}`); calm(); alive(g.id); await open(); try { return await look(g) + ', second try'; } catch (x) { calm(); alive(g.id); await open(); throw x; } } });
  console.log(`${all.length} games, ${bad} bad, ${moving.size} draw by themselves`); process.exit(bad ? 1 : 0);
}

if (every === 'often') {
  // The app and a game from nothing, again and again and without internet: some faults only come now and then.
  lib = await Page.at(APP); await lib.until('(()=>{const b=[...document.querySelectorAll("#device button")].find(b=>/Get all/.test(b.textContent));if(b)b.click();return !!b})()', 'the button', 40000);
  await lib.until('/^All \\d+ games/.test(document.querySelector("#device").textContent)', 'all games', 240000); await online(false); const all = JSON.parse(await lib.run(`fetch('last/shelf.json').then(r=>r.text())`)).games, some = ['shatter', 'floppybird', 'starfighter', 'buzzwords', 'gamenight'];      // the heavy 3D games have their turn in the round with every game
  // The back key has to open the menu at the first press, also in the first moments of a game.
  const light = ['mathtricks', 'glowtrace', 'floppybird', 'dicebag', 'buzzwords', 'pourpuzzle', 'gamenight']; let pressed = 0, worked = 0;
  const key = async (id, ms) => {
    await lib.run(`shelf.on({ev:'launch',id:'${id}'})`); game = await Page.at(SITE + all.find(g => g.id === id).p); await game.until('!!window.__shelfPlay', 'the game', 40000); await wait(ms);
    calm(); const t = clock(); pressed++; back();
    try { await until(async () => (await state(game)).open, 'the menu', 8000); worked++; } catch (_) { lost(id, t); }
  };
  const [starts, returns] = (share || '20/40').split('/').map(Number);
  for (let i = 0; i < starts; i++) await step(`${i + 1}: ${some[i % some.length]}`, async () => {
    const id = some[i % some.length]; stop(); start(); lib = await Page.at(APP); await lib.until('document.querySelectorAll(".card").length>10', 'the games', 40000); await wait(700); await lib.run(`shelf.on({ev:'launch',id:'${id}'})`);
    game = await Page.at(SITE + all.find(g => g.id === id).p); await game.until('!!window.__shelfPlay&&document.readyState==="complete"', 'the game', 40000); await wait(3500); const frames = (await state(game)).frames;
    for (const n of [2 * i, 2 * i + 1]) { game.close(); await key(light[n % light.length], n * 377 % 1500); } return frames + ' pictures';
  });
  // Back to the shelf, again and again. It must still be the same page, not one that had to start anew.
  await lib.run('window.mark=1'); let backs = 0;
  for (let i = 0; i < returns; i++) {
    const g = all.find(g => g.id === light[i % light.length]);
    try {
      await lib.run(`shelf.on({ev:'launch',id:'${g.id}'})`); game = await Page.at(SITE + g.p); await game.until('!!window.__shelfPlay', 'the game', 40000); await wait(i * 277 % 1200); await game.run('shelfHost.postMessage(JSON.stringify({cmd:"leave"}))'); game.close();
      await lib.until('!document.hidden&&[...document.images].every(i=>i.complete||!i.offsetParent||i.getBoundingClientRect().top>innerHeight)', 'the pictures in view'); assert.equal(await lib.run('window.mark'), 1, 'the same page'); backs++;
    } catch (e) { bad++; console.log(`BAD  back from ${g.id}: ${e.message}`); evidence('back-' + i); lib = await Page.at(APP); await lib.until('document.querySelectorAll(".card").length>3', 'the library'); await lib.run('window.mark=1'); if (++row > 5) break; }
  }
  console.log(`${bad} bad, the back key opened the menu ${worked} of ${pressed} times, back to the same shelf ${backs} of ${returns} times`); process.exit(bad ? 1 : 0);
}

await step('first start shows the games', async () => { lib = await Page.at(APP); await lib.until('document.querySelectorAll(".card").length>10', 'the games', 40000); await still('library'); return lib.run('[...document.querySelectorAll(".chip")].length+" chips, "+navigator.userAgent.match(/Chrome.[0-9.]+/)[0]'); });
await step('search with the keyboard, a tap gets the game and starts it', async () => {
  await press('document.querySelector("#search")'); await until(keys, 'the keyboard'); await wait(1500); /* it starts for the first time */ sh('input text floppy'); await lib.until('document.querySelector("#search").value==="floppy"&&document.querySelector("#grid .card")?.dataset.id==="floppybird"', 'the search'); await wait(700); shot('search');
  const t = await press('document.querySelector("#grid .card")'); game = await Page.at(SITE + 'floppybird/floppybird'); await game.until('!!window.__shelfPlay&&__shelfPlay.state().frames>5', 'moving pictures'); const ms = Date.now() - t; await wait(1200); shot('game');
  assert.ok(!/copied without/.test(await game.run('document.body.innerText'))); await until(() => !keys(), 'the keyboard to go', 5000); assert.equal(await game.run('innerHeight*devicePixelRatio>screen.height*devicePixelRatio*.9'), true, 'it fills the screen'); return `${ms} ms from the tap to moving pictures, download included`;
});
// The first full screen of a new app comes with a notice from Android: "Viewing full screen", "Got it".
await step('the first notice about the full screen does no harm', async () => {
  if (!button('Got it')) return 'none came';
  back(); await wait(1500); const stays = button('Got it'); if (stays) { tap(stays); await until(() => !button('Got it'), 'the notice to go'); }
  if ((await state(game)).open) { back(); await until(async () => !(await state(game)).open, 'the menu to close'); }
  const a = await state(game); await until(async () => (await state(game)).frames > a.frames, 'the game to go on'); return stays ? 'it waits for "Got it"' : 'the back key closes it';
});
// The back key opens and closes the menu. A slow emulator can lose a key, and it can say that the app "isn't responding". Then once more.
const menu = async open => { for (let i = 1; ; i++) { calm(); const t = clock(); back(); try { return await until(async () => (await state(game)).open === open, open ? 'the menu' : 'the menu to close', 12000); } catch (e) { if (i > 3) throw e; lost('the menu', t); } } };
await step('the back key opens the menu and the game stands still', async () => {
  await game.run('window.mark=7'); await menu(true); await wait(400); shot('menu'); const a = await state(game); await wait(700); assert.equal((await state(game)).frames, a.frames);
  await menu(false); await until(async () => (await state(game)).frames > a.frames, 'the game to go on');
});
await step('back to the shelf and on again, as it was', async () => {
  await menu(true); sh('input keyevent DPAD_UP'); await wait(150); sh('input keyevent ENTER');       // up from the first line is the last one: Back to the shelf
  await until(async () => (await state(game)).paused && !(await state(game)).open, 'leaving'); await search(lib, ''); await lib.until('document.querySelector(".over")?.textContent==="STILL OPEN"', 'the library'); await still('still-open'); assert.ok((await state(game)).paused); assert.notEqual(await lib.run('document.activeElement.id'), 'search', 'no keyboard');
  await lib.run('document.querySelector(".go").click()'); await until(async () => !(await state(game)).paused, 'the game to go on'); assert.equal(await game.run('window.mark'), 7);
});
await step('another app in front: the game waits with its menu', async () => { sh('input keyevent HOME'); await wait(1500); start(); await until(async () => (await state(game)).open, 'the menu'); await menu(false); });
await step('turning the phone: the same game goes on, menu and shelf fit', async () => {
  const turn = n => sh(`settings put system accelerometer_rotation 0; settings put system user_rotation ${n}`);
  try {
    turn(1); await game.until('innerWidth>innerHeight', 'the game sideways'); await wait(1000); const a = await state(game); await until(async () => (await state(game)).frames > a.frames, 'the game to go on'); shot('sideways');
    await menu(true); await wait(400); shot('sideways-menu'); sh('input keyevent DPAD_UP'); await wait(150); sh('input keyevent ENTER');
    await lib.until('!document.hidden&&innerWidth>innerHeight', 'the library'); await still('sideways-shelf'); assert.equal(await lib.run('document.documentElement.scrollWidth<=innerWidth'), true, 'nothing sticks out');
  } finally { turn(0); }
  await lib.until('innerHeight>innerWidth', 'upright again'); await press('document.querySelector(".go")'); await until(async () => !(await state(game)).paused, 'the game to go on'); assert.equal(await game.run('window.mark'), 7, 'the same game');
});
await step('a picture the game makes lands in the gallery', async () => {
  await game.run('(()=>{const c=document.createElement("canvas");c.width=c.height=64;c.getContext("2d").fillRect(9,9,40,40);const a=document.createElement("a");a.href=c.toDataURL();a.download="shelf test.png";a.click()})()');
  await until(() => /shelf test/.test(quiet(() => sh(`ls "/sdcard/Pictures/${NAME}/"`))), 'the file'); shot('saved');
});
await step('the home link of a game leads to the library', async () => { assert.match(await game.run('document.querySelector("#arcade-home,[data-arcade-home]").textContent'), new RegExp(NAME, 'i'), 'the name of the app'); await game.run('location.href="../index.html"').catch(() => {}); await lib.until('!document.hidden||document.querySelector(".over")?.textContent==="STILL OPEN"', 'the library'); await wait(400); assert.equal(await game.run('location.pathname'), '/floppybird/floppybird'); });
await step("the keyboard's search key shows the results", async () => {
  const [w, h] = sh('wm size').match(/(\d+)x(\d+)\s*$/).slice(1).map(Number); await press('document.querySelector("#search")'); await until(keys, 'the keyboard'); await wait(700); sh('input text dice'); await lib.until('document.querySelector("#grid .card")?.dataset.id==="dicebag"', 'the result'); await wait(500);
  tap([w * .919, h * .9075]); await until(() => !keys(), 'the keyboard to go', 5000); assert.equal(await lib.run('document.activeElement.dataset.id'), 'dicebag'); await still('search-done'); await search(lib, '');
});
await step('get every game', async () => {
  await search(lib, ''); await lib.run('scrollTo(0,0)'); const t = Date.now(); await lib.until('(()=>{const b=[...document.querySelectorAll("#device button")].find(b=>/Get all/.test(b.textContent));if(b)b.click();return !!b})()', 'the button'); await wait(2500); shot('saving');
  // Somebody plays while the rest arrives.
  const here = () => Number(sh(`ls /data/data/${ID}/no_backup/packs | grep -c zip`)), before = here(); await lib.run(`shelf.on({ev:'launch',id:'floppybird'})`); await until(async () => !(await state(game)).paused, 'the game');
  await until(() => here() >= 117, 'the games to arrive behind the running one', 240000); const s = (Date.now() - t) / 1000, n = here(); assert.equal((await state(game)).paused, false, 'the game runs'); await game.run('shelfHost.postMessage(JSON.stringify({cmd:"leave"}))');
  await lib.until('/^All \\d+ games/.test(document.querySelector("#device").textContent)', 'all games', 30000); await still('all-here'); return `${n} packs in ${s.toFixed(0)} s (${n - before} of them behind a running game), ${(disk('no_backup/packs') / 1024).toFixed(1)} MB on disk, ${sh(`ls /data/data/${ID}/no_backup/kept | wc -l`)} files from other sites`;
});
const launch = async id => { await lib.run(`shelf.on({ev:'launch',id:'${id}'})`); game = await Page.at(`${SITE}${id}/${id}`); await game.until('!!window.__shelfPlay&&document.readyState==="complete"&&!__shelfPlay.state().paused', 'the game ' + id, 40000); };
await step('requests that a game gives up halfway', async () => {
  await launch('floppybird'); const got = await game.run(`(async()=>{let got=0;await Promise.all([...Array(400)].map((_,i)=>{const c=new AbortController();setTimeout(()=>c.abort(),i*2+(i%20)**2/2);return new Promise(r=>setTimeout(r,i*2)).then(()=>fetch('floppybird?'+i,{signal:c.signal})).then(r=>r.text()).then(()=>got++,()=>{})}));return got})()`);
  await wait(1000); assert.ok(await game.run(`fetch('floppybird').then(r=>r.text()).then(t=>t.length)`) > 9999); return `${got} of 400 were faster`;
});
await step('a game is closed while it still loads', async () => {
  for (const ms of [0, 60, 200]) { await launch('buzzwords'); await game.run(`([...Array(12)].map((_,i)=>fetch('buzzwords?'+i).catch(()=>{})),1)`); await wait(ms); await launch('floppybird'); }
  await wait(1000); await game.run('shelfHost.postMessage(JSON.stringify({cmd:"leave"}))'); await lib.until('!document.hidden', 'the library');
});
await step('without internet, after a restart', async () => {
  await online(false); stop(); start(); lib = await Page.at(APP); await lib.until('document.querySelectorAll(".card").length>10', 'the games'); assert.equal(await lib.run('navigator.onLine'), false); await still('offline');
  assert.equal(await lib.run('[...document.querySelectorAll(".card img")].filter(i=>i.complete&&!i.naturalWidth).length'), 0, 'pictures'); await search(lib, 'shatter'); await wait(300); await lib.run('document.querySelector(".card").click()');
  game = await Page.at(SITE + 'shatter/shatter'); await game.until('!!window.__shelfPlay&&document.readyState==="complete"', 'the game'); await wait(2500); shot('offline-game');
  return game.run('document.fonts.ready.then(()=>[...document.fonts].filter(f=>f.status==="loaded").length+" fonts loaded, "+__shelfPlay.state().frames+" pictures")');
});
await step('a crash of the web engine brings the library back', async () => { game.send('Page.crash').catch(() => {}); await wait(2500); lib = await Page.at(APP); await lib.until('document.querySelectorAll(".card").length>3', 'the library'); await wait(600); shot('after-crash'); const said = await lib.run('document.querySelector("#toast").textContent'); assert.match(said, /stopped by itself/); await online(true); });
await step('a busy game: the question goes away as soon as it answers', async () => {
  await launch('floppybird'); await wait(800); const busy = game.run('(()=>{const t=Date.now();while(Date.now()-t<9000);return 1})()'); await wait(400); back(); back();      // somebody impatient
  await until(asked, 'the question', 8000); shot('no-answer'); await busy; await until(async () => (await state(game)).open, 'the menu'); await until(() => !asked(), 'the question to go', 3000);
  await until(() => /app\.Main\}/.test(front()), 'the game in front', 5000); await wait(400); back(); await until(async () => !(await state(game)).open, 'the menu to close');
});
await step('a game in an endless loop can be left', async () => {
  game.run('for(;;);').catch(() => {}); await wait(400); back(); tap(await until(() => button('android:id/button2'), 'the question'));      // the game's own menu has a "Back to the shelf" as well
  await wait(1500);
  lib = await Page.at(APP); await lib.until('document.querySelectorAll(".card").length>3&&!document.hidden', 'the library'); await launch('floppybird'); await until(async () => (await state(game)).frames > 3, 'the next game'); await game.run('shelfHost.postMessage(JSON.stringify({cmd:"leave"}))'); await lib.until('!document.hidden', 'the library again');
});
await step('an address shared from another browser becomes a game', async () => {
  start(`-a android.intent.action.SEND -t text/plain --es android.intent.extra.TEXT 'https://example.com/'`); await lib.until('document.querySelector("#sheet").open', 'the sheet'); assert.equal(await lib.run('document.querySelector("#sheet input").value'), 'https://example.com/'); await still('add'); await lib.run('[...document.querySelectorAll("#sheet button")].find(b=>/Add and play/.test(b.textContent)).click()');
  game = await Page.at('https://example.com/'); await game.until('!!window.__shelfPlay', 'the play layer');
  await until(() => !keys(), 'the keyboard to go', 5000); await wait(400);     // or it would take the back key
  const t = clock(); back(); try { await until(async () => (await state(game)).open, 'the menu', 9000); } catch (e) { lost('a game from another site', t); throw e; } await wait(300); shot('web-game');
  await game.run('shelfHost.postMessage(JSON.stringify({cmd:"file",name:"evil.png",type:"image/png",data:"AAAA"}))'); await wait(800); assert.ok(!/evil/.test(quiet(() => sh(`ls "/sdcard/Pictures/${NAME}/"`))), 'other sites cannot store files'); await game.run('shelfHost.postMessage(JSON.stringify({cmd:"leave"}))');
});
await step('kid mode', async () => {
  await lib.until('!document.hidden'); await lib.run('document.querySelector("#settings").click()'); for (const code of [knob('Parental controls'), knob('Choose a PIN'), pin(PIN), pin(PIN), knob('I wrote it down'), knob('Turn on kid mode')]) await lib.run(code);
  await lib.until('document.body.classList.contains("kids")', 'kid mode'); assert.equal(await lib.run('document.querySelector("#sheet").open'), false, 'the sheet closes'); await still('kid-mode');
  stop(); start(`-a android.intent.action.SEND -t text/plain --es android.intent.extra.TEXT 'https://example.com/'`); lib = await Page.at(APP); await lib.until('document.querySelectorAll(".card").length>3', 'the games'); await wait(500); assert.equal(await lib.run('document.querySelector("#sheet").open'), false, 'nothing can be added'); assert.ok(await lib.run('document.body.classList.contains("kids")'), 'still on');
  const n = await lib.run('document.querySelectorAll("#grid .card").length'); start('-a play --es id hooked'); await wait(1200); assert.equal(await lib.run('document.querySelector("#sheet").open||document.hidden'), false, 'a game that is not allowed does not start'); return `${n} games`;
});
await step('swipes: near the top they open the menu, lower they belong to the game', async () => {
  await lib.run('document.querySelector("#grid .card").click()'); await wait(3500); const id = await lib.run('document.querySelector("#grid .card").dataset.id'); game = await Page.at(SITE); await game.until('!!window.__shelfPlay', 'the game ' + id); await wait(1500);
  const [w, h] = sh('wm size').match(/(\d+)x(\d+)\s*$/).slice(1).map(Number), swipe = y => sh(`input swipe 2 ${Math.round(h * y)} ${Math.round(w * .6)} ${Math.round(h * y)} 250`);
  swipe(.7); await wait(2500); assert.equal((await state(game)).open, false, 'a swipe lower down stays with the game');
  // "input swipe" waits for the app after every step. On a slow phone it takes longer than the 0.7 seconds that count as a swipe; a finger does not wait.
  const timed = f => { const t = Date.now(); f(); return Date.now() - t; }, begin = Math.min(...[1, 2, 3].map(() => timed(() => quiet(() => sh('input')))));       // how long "input" alone takes to begin
  let tries = 0, ms; do { ms = timed(() => swipe(.2)) - begin; await until(async () => (await state(game)).open, 'the menu', 5000).catch(e => { if (ms < 600 || tries > 7) throw new Error(`${e.message}, a swipe of ${ms} ms`); }); } while (!(await state(game)).open && ++tries);
  await wait(400); shot('swipe'); await wait(1500); assert.equal((await state(game)).open, true, 'it stays open'); return `${ms} ms, after ${tries} that were too slow`;
});
done();

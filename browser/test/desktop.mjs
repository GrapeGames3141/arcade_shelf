// The real program on Windows, Mac or Linux: real keys, real clicks, real packs from the site, no internet, crashes, kid mode.
//   node browser/test/desktop.mjs path/to/arcade-shelf [every part/of | web]        ONLY='kid mode|first start' before it: only these steps
// The program runs scripts that it gets on its standard input (SHELF_TEST in browser/desktop/src/main.rs). Its data lands in
// a new empty folder, pictures of every step in the folder "shots".
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { boxes } from './png.mjs';
import { NAME, pin, PIN, press, sites, title, type } from './sites.mjs';
const [program, every, share] = process.argv.slice(2), WIN = process.platform === 'win32', MAC = process.platform === 'darwin', LINUX = !WIN && !MAC;
const home = mkdtempSync(join(tmpdir(), 'shelf-')), data = join(home, 'data'), quiet = f => { try { return f(); } catch (_) { return ''; } }, wait = ms => new Promise(r => setTimeout(r, ms));
const sh = (cmd, ...a) => execFileSync(cmd, a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim(), power = code => sh('powershell', '-NoProfile', '-Command', code);
const until = async (f, what, ms = 20000) => { const end = Date.now() + ms; for (let last; ;) { try { last = await f(); if (last) return last; } catch (e) { last = e.message; } if (Date.now() > end) throw new Error(`waited for ${what} (${String(last).slice(0, 200)})`); await wait(100); } };
mkdirSync('shots', { recursive: true });
let shots = 0; const shot = name => {        // gives back the name of the file
  const file = join('shots', `${String(++shots).padStart(2, '0')}-${name}.png`);
  try { if (LINUX) sh('import', '-window', 'root', file); else if (MAC) sh('screencapture', '-x', file); else power(`Add-Type -A System.Windows.Forms,System.Drawing;$b=[Windows.Forms.Screen]::PrimaryScreen.Bounds;$i=New-Object Drawing.Bitmap $b.Width,$b.Height;[Drawing.Graphics]::FromImage($i).CopyFromScreen(0,0,0,0,$i.Size);$i.Save('${join(process.cwd(), file)}')`); } catch (e) { console.log('no picture: ' + String(e.message).split('\n')[0]); }
  return file;
};

// ---------- the program, and the pages inside it ----------
let app = null, seen = [], n = 0; const asked = new Map();
function start(more = {}, ...args) {
  const env = { ...process.env, SHELF_TEST: '1', SHELF_DATA: data, ...more }; env[WIN ? 'USERPROFILE' : 'HOME'] = home; if (WIN) env.LOCALAPPDATA ||= home;
  const p = app = spawn(program, args, { env, stdio: ['pipe', 'pipe', 'inherit'] }); p.on('exit', code => { p.over = code ?? 'killed'; }); p.stdin.on('error', () => {});
  createInterface({ input: p.stdout }).on('line', line => {
    seen.push(line); const m = line.match(/^(library|game) (\{.*)$/); if (!m || process.env.SHOW && console.log('     ' + line.slice(0, 200))) return;
    const d = quiet(() => JSON.parse(m[2])); if (d && d.cmd === 'test' && asked.has(d.n)) { asked.get(d.n)(d); asked.delete(d.n); }
  });
}
// Close the window as a person would. "Hard" is a power cut.
const stop = async hard => {
  const p = app; if (!p || p.over !== undefined) return; hard ? p.kill('SIGKILL') : p.stdin.write('close\n');
  await until(() => p.over !== undefined, 'the end of the program', 10000).catch(e => { p.kill('SIGKILL'); throw e; }); await wait(WIN ? 1500 : 300);
};
class Page {
  constructor(which) { this.which = which; }
  run(code, ms = 15000) {
    return new Promise((ok, no) => {
      const id = ++n; asked.set(id, d => d.bad ? no(new Error(d.bad)) : ok(d.v)); setTimeout(() => { if (asked.delete(id)) no(new Error(this.which + ' did not answer')); }, ms);
      app.stdin.write(`${this.which} (async()=>(${code}))().then(v=>ipc.postMessage(JSON.stringify({cmd:'test',n:${id},v:v===undefined?null:v})),e=>ipc.postMessage(JSON.stringify({cmd:'test',n:${id},bad:e&&e.message?e.message+' '+e.stack:String(e)})))\n`.replace(/\n(?=.)/g, ' '));
    });
  }
  // A page that has just been left never answers, so ask again soon. But without a graphics card a heavy game needs long for every answer.
  until(code, what = code, ms) { let patience = 2000; return until(() => this.run(code, patience = Math.min(patience * 1.5, 30000)), what, ms); }
}
const lib = new Page('library'), game = new Page('game');
const at = path => game.until(`location.pathname.startsWith(${JSON.stringify(path)})&&!!window.__shelfPlay&&document.readyState==='complete'`, 'the page ' + path, 120000);       // the machines of GitHub have no graphics card
const state = () => game.run('__shelfPlay.state()'), search = word => lib.run(`(()=>{const s=document.querySelector('#search');s.value=${JSON.stringify(word)};s.dispatchEvent(new Event('input',{bubbles:true}))})()`);
const games = () => lib.until('document.querySelectorAll(".card").length>10', 'the games', 40000), front = () => lib.until('!document.hidden', 'the library in front');

// ---------- a real keyboard and mouse ----------
const KEYS = { F10: [0x79, 109], F11: [0x7A, 103], Escape: [0x1B, 53], Up: [0x26, 126], Down: [0x28, 125], Return: [0x0D, 36] };
// On a Mac, a few lines of C are the hand: AppleScript has no real mouse, and WebKit does not tell a page where its window is.
const HAND = join(home, 'hand');
if (MAC) {
  writeFileSync(HAND + '.c', `
#include <ApplicationServices/ApplicationServices.h>
#include <unistd.h>
static void post(CGEventRef e, int ms) { CGEventPost(kCGHIDEventTap, e); CFRelease(e); usleep(ms * 1000); }
int main(int n, char **a) {
  if (a[1][0] == 'w' || a[1][0] == 'l') {                          /* where <pid>: x y width height of its window;  list: every window, front to back */
    CFArrayRef all = CGWindowListCopyWindowInfo(kCGWindowListOptionOnScreenOnly, kCGNullWindowID);
    for (CFIndex i = 0; i < CFArrayGetCount(all); i++) {
      CFDictionaryRef w = CFArrayGetValueAtIndex(all, i); int pid = 0, layer = 1; CGRect r = CGRectZero;
      CFNumberGetValue(CFDictionaryGetValue(w, kCGWindowOwnerPID), kCFNumberIntType, &pid);
      CFNumberGetValue(CFDictionaryGetValue(w, kCGWindowLayer), kCFNumberIntType, &layer);
      CGRectMakeWithDictionaryRepresentation(CFDictionaryGetValue(w, kCGWindowBounds), &r);
      if (a[1][0] == 'l') { char who[99] = "?"; CFStringRef s = CFDictionaryGetValue(w, kCGWindowOwnerName); if (s) CFStringGetCString(s, who, 99, kCFStringEncodingUTF8); printf("%s layer %d at %g %g size %g %g; ", who, layer, r.origin.x, r.origin.y, r.size.width, r.size.height); continue; }
      if (pid == atoi(a[2]) && layer == 0 && r.size.height > 200) { printf("%g %g %g %g", r.origin.x, r.origin.y, r.size.width, r.size.height); return 0; }
    }
    return a[1][0] == 'l' ? 0 : 1;
  }
  if (!CGPreflightPostEventAccess()) printf("macOS does not let this test press anything");
  if (a[1][0] == 'c') {                                           /* click <x> <y> */
    CGPoint p = CGPointMake(atof(a[2]), atof(a[3])); CGEventType t[] = {kCGEventMouseMoved, kCGEventLeftMouseDown, kCGEventLeftMouseUp};
    for (int i = 0; i < 3; i++) { CGEventRef e = CGEventCreateMouseEvent(NULL, t[i], p, kCGMouseButtonLeft); CGEventSetFlags(e, 0); if (i) CGEventSetIntegerValueField(e, kCGMouseEventClickState, 1); post(e, 60); }
  } else for (int d = 1; d >= 0; d--) {                           /* key <code> <ms> [with control and command] */
    CGEventRef e = CGEventCreateKeyboardEvent(NULL, atoi(a[2]), d); CGEventSetFlags(e, n > 4 ? kCGEventFlagMaskControl | kCGEventFlagMaskCommand : 0); post(e, d ? atoi(a[3]) : 20);
  }
  return 0;
}`);
  sh('clang', '-framework', 'ApplicationServices', '-o', HAND, HAND + '.c');
}
const hand = (...a) => { const said = sh(HAND, ...a.map(String)); if (/does not let/.test(said)) console.log('     ' + said); return said; };
const USER32 = `$u=Add-Type -PassThru -Name U -Namespace W -MemberDefinition '[DllImport("user32.dll")] public static extern void keybd_event(byte k,byte s,uint f,System.UIntPtr e);[DllImport("user32.dll")] public static extern bool SetCursorPos(int x,int y);[DllImport("user32.dll")] public static extern void mouse_event(uint f,int x,int y,uint d,System.UIntPtr e);[DllImport("user32.dll")] public static extern bool SetProcessDPIAware();';[void]$u::SetProcessDPIAware();$z=[UIntPtr]::Zero;`;
function key(name, hold = 40) {
  const [win, mac] = KEYS[name];
  if (LINUX) { sh('xdotool', 'keydown', name); execFileSync('sleep', [String(hold / 1000)]); sh('xdotool', 'keyup', name); }
  else if (WIN) power(`${USER32}$u::keybd_event(${win},0,0,$z);Start-Sleep -Milliseconds ${hold};$u::keybd_event(${win},0,2,$z)`);
  else if (name === 'F11') hand('key', 3, hold, 'both');          // control, command and F
  else hand('key', mac, hold);
}
// A Mac moves its windows slowly. Its page has its new size long before the window has: wait until only the title bar is left between them.
const still = async page => { let last = ''; return until(async () => { const now = hand('where', app.pid), tall = await page.run('innerHeight'), gap = now.split(' ')[3] - tall, good = now === last && gap >= 0 && gap < 60; last = now; return good && now; }, 'the window to stand still'); };
async function click(page, code) {
  const spot = 'const r=(' + code + ').getBoundingClientRect(),v=[r.x+r.width/2,r.y+r.height/3];';
  if (MAC) { const [x, y, tall] = await page.run(`(()=>{${spot}return [...v,innerHeight]})()`), [left, top, , height] = (await still(page)).split(' ').map(Number); hand('click', left + x, top + height - tall + y); return; }
  // On Linux, WebKit does not know where its window is. With a window manager, the mouse goes to a place in the window that is active.
  const own = LINUX && quiet(() => sh('xdotool', 'getactivewindow')).trim(), put = own ? 'const left=0,top=0;' : 'const left=screenX+(outerWidth-innerWidth)/2,top=screenY+outerHeight-innerHeight;';
  const [x, y] = await page.run(`(()=>{${spot}${put}return v.map((v,i)=>Math.round((v+(i?top:left))*(window.__shelfPlay?__shelfPlay.state().real:devicePixelRatio)))})()`);     // a game may see a lower ratio
  if (LINUX) sh('xdotool', 'mousemove', ...(own ? ['--window', own] : []), String(x), String(y), 'click', '1');
  else power(`${USER32}[void]$u::SetCursorPos(${x},${y});Start-Sleep -Milliseconds 60;$u::mouse_event(2,0,0,0,$z);Start-Sleep -Milliseconds 40;$u::mouse_event(4,0,0,0,$z)`);
}
// Red, green and blue on the screen of a Mac, near the upper edge of something in a page.
async function colour(page, code) {
  const [x, y, tall] = await page.run(`(()=>{const r=(${code}).getBoundingClientRect();return [r.x+r.width/2,r.y+6,innerHeight]})()`), [left, top, , height] = (await still(page)).split(' ').map(Number), file = join(home, 'dot.bmp');
  sh('screencapture', '-x', '-t', 'bmp', '-R', `${left + x},${top + height - tall + y},4,4`, file); const b = readFileSync(file), at = b.readUInt32LE(10); return [b[at + 2], b[at + 1], b[at]];
}
// The processes of the web engine that belong to the program, with their memory in MB.
function engines() {
  if (WIN) return JSON.parse(power(`$all=Get-CimInstance Win32_Process;$ids=@(${app.pid});do{$n=$ids.Count;$ids+=@($all|?{$ids -contains $_.ParentProcessId -and $ids -notcontains $_.ProcessId}|%{$_.ProcessId})}while($ids.Count -gt $n);ConvertTo-Json @($all|?{$ids -contains $_.ProcessId}|%{@{pid=$_.ProcessId;name=$_.Name;kind=[string]($_.CommandLine -replace '.*--type=([a-z-]+).*','$1');mb=[math]::Round($_.WorkingSetSize/1MB);born=$_.CreationDate.Ticks}})`) || '[]');
  const all = sh('ps', '-axo', 'pid=,ppid=,rss=,comm=').split('\n').map(l => l.trim().match(/^(\d+)\s+(\d+)\s+(\d+)\s+(.*)$/)).filter(Boolean).map(m => ({ pid: +m[1], parent: +m[2], mb: Math.round(m[3] / 1024), name: m[4] }));
  const mine = new Set([app.pid]); for (let more = true; more;) { more = false; for (const p of all) if (mine.has(p.parent) && !mine.has(p.pid)) { mine.add(p.pid); more = true; } }
  return all.filter(p => mine.has(p.pid) || MAC && /com\.apple\.WebKit/.test(p.name)).map(p => ({ ...p, kind: /WebProc|WebContent/.test(p.name) ? 'renderer' : '', born: p.pid }));
}

const results = [], only = new RegExp(process.env.ONLY || ''); let bad = 0, row = 0;
async function step(name, f) { if (!only.test(name)) return; const t = Date.now(); try { const say = await f(); row = 0; results.push(name); console.log(`ok   ${name}${say ? ': ' + say : ''} (${((Date.now() - t) / 1000).toFixed(1)} s)`); } catch (e) { bad++; shot('BAD-' + name.replace(/\W+/g, '-')); console.log(`BAD  ${name}: ${app.over === undefined ? '' : `THE PROGRAM IS GONE (${app.over}). `}${String(e.message).split('\n').slice(0, 6).join(' | ')} ${(e.stack || '').split('\n').find(l => l.includes('desktop.mjs'))?.trim() || ''}\n     last messages: ${seen.slice(-6).map(l => l.slice(0, 160)).join('\n                    ')}${MAC ? '\n     the screen: ' + quiet(() => sh('sh', '-c', 'pmset -g log | grep -i "display is turned" | tail -4; uptime; date')).replace(/\n/g, '\n                 ') : ''}`); if (bad > 4 && !every || ++row > 5) { app.kill('SIGKILL'); console.log('That is enough.'); process.exit(1); } } }
const end = async () => { await stop(); console.log(bad ? `${bad} bad` : `all ${results.length} fine`); process.exit(bad ? 1 : 0); };
const began = Date.now();
if (MAC) spawn('caffeinate', ['-dimsu', '-w', String(process.pid)], { stdio: 'ignore' });         // the screen of a test machine must not go to sleep by itself
start();

if (every === 'every') {
  // Every game: get it, start it, see it move, pause it, go back.
  const [part, of] = (share || '1/1').split('/').map(Number); await games();
  const all = JSON.parse(await lib.run(`fetch('last/shelf.json').then(r=>r.text())`)).games.filter(g => g.p).filter((_, i) => i % of === part - 1); let moving = 0;
  for (const g of all) await step(g.id, async () => {
    if (app.over !== undefined) { start(); await games(); }
    await lib.run(`shelf.on({ev:'launch',id:${JSON.stringify(g.id)}})`); await at('/' + g.p); await wait(1500);
    const look = async () => {
      const s = await until(() => game.run('__shelfPlay.state()', 5000), 'an answer', 60000);       // without a graphics card, some need long
      if (await game.run('/copied without permission|play the real one/i.test(document.body.innerText)')) throw new Error('the copy protection does not know the app');
      if (!s.open) await game.run('__shelfPlay.menu()'); const a = await state(); await wait(300); const b = await state(); assert.ok(b.open, 'the menu'); assert.equal(b.frames, a.frames, 'pause'); return s;
    };
    let s; for (let tries = 1; !s; tries++) try { s = await look(); } catch (e) { if (tries > 2) throw e; await wait(2500); }         // Slash & Burn loads itself anew while it starts
    if (s.frames > 0) moving++; await game.run(`(__shelfPlay.menu(),ipc.postMessage('{"cmd":"leave"}'))`); await front(); return `${s.frames} pictures`;
  });
  console.log(`${all.length} games, ${moving} draw by themselves`); await end();
}

const saved = () => JSON.parse(readFileSync(join(data, 'state.json'), 'utf8'));
if (every === 'web') { await (await import('./desktop-web.mjs')).default({ lib, game, home, WIN, MAC, LINUX, wait, until, shot, step, start, stop, key, click, state, front, games, saved, asked: () => seen, programs: () => power('Get-Process | Select-Object -ExpandProperty ProcessName -Unique').split(/\s+/).filter(Boolean) }); await end(); }

const called = name => assert.ok(!LINUX || quiet(() => sh('xdotool', 'search', '--onlyvisible', '--name', `^${name}$`)).trim(), `no window is called “${name}”`);
await step('first start shows the games', async () => { await games(); const ms = Date.now() - began; await wait(3000); shot('library'); called(NAME); return `${ms} ms, ${await lib.run('navigator.userAgent')}`; });
await step('a click gets the game and starts it', async () => {
  await search('floppy'); await wait(600); const t = Date.now(); await click(lib, 'document.querySelector(".card")'); await at('/floppybird/floppybird'); await game.until('__shelfPlay.state().frames>5', 'moving pictures'); const ms = Date.now() - t; await wait(1200); shot('game'); called('Floppy Bird .* ' + NAME);
  assert.ok(!/copied without/.test(await game.run('document.body.innerText'))); return `${ms} ms from the click to moving pictures, download included; ${await game.run('location.origin+", secure "+isSecureContext')}`;
});
await step('F10 opens the menu and the game stands still', async () => {
  await game.run('window.mark=7'); key('F10'); await until(async () => (await state()).open, 'the menu'); await wait(300); shot('menu'); const a = await state(); await wait(700); assert.equal((await state()).frames, a.frames);
  key('F10'); await until(async () => !(await state()).open, 'the menu to close'); await until(async () => (await state()).frames > a.frames, 'the game to go on');
});
await step('holding Escape does the same', async () => { key('Escape', 1000); await until(async () => (await state()).open, 'the menu'); key('Escape'); await until(async () => !(await state()).open, 'closing'); });
const FILLED = MAC ? 'innerWidth>=screen.width-1&&innerHeight>=screen.height-60' : 'innerWidth>=screen.width-1&&innerHeight>=screen.height-1';      // a Mac may keep the strip beside its camera
await step(MAC ? 'control, command and F fill the screen' : 'F11 fills the screen', async () => {
  const small = await game.run('[innerWidth,innerHeight]'); key('F11'); await game.until(FILLED, 'the full screen'); await wait(MAC ? 1500 : 800); shot('full');
  key('Escape'); await wait(MAC ? 1500 : 500); assert.ok(await game.run(FILLED), 'Escape belongs to the game'); if ((await state()).open) { key('Escape'); await wait(300); } key('F11'); await game.until(`innerHeight<=${small[1] + 2}`, 'the window'); return small.join('×');
});
// A button of our own in the game, and everything that happened to it, in case a step fails.
const button = (id, what) => game.run(`(()=>{const b=document.createElement('button'),say=window.told=[];b.id='${id}';b.style='position:fixed;left:40%;top:40%;width:20%;height:20%;z-index:99999';b.onclick=()=>{say.push('clicked');Promise.resolve((${what})(b)).then(()=>say.push('done'),e=>say.push(String(e)))};for(const t of ['pointerdown','fullscreenchange','fullscreenerror','pointerlockchange','pointerlockerror','blur','focus','resize'])addEventListener(t,e=>say.push(t+(e.clientX?' '+Math.round(e.clientX)+' '+Math.round(e.clientY):'')),true);document.body.append(b)})()`);
const told = async (f) => { try { return await f(); } catch (e) { const say = await game.run('told.join(", ")+"; focus "+document.hasFocus()+", "+document.visibilityState+", "+innerWidth+"×"+innerHeight').catch(x => x.message); throw new Error(`${e.message}; the page: ${say}${MAC ? '; windows: ' + quiet(() => hand('list', app.pid)) : ''}`); } };
await step('a click reaches the game', () => told(async () => {
  await button('tryclick', '()=>{}'); await wait(300); await click(game, 'document.querySelector("#tryclick")'); await game.until('told.includes("clicked")', 'the click', 5000); await game.run('document.querySelector("#tryclick").remove()');
}));
await step('the full screen button of a game', () => told(async () => {
  await button('tryfull', '()=>document.documentElement.requestFullscreen()'); const small = await game.run('innerHeight');
  await click(game, 'document.querySelector("#tryfull")'); await game.until('!!document.fullscreenElement&&' + FILLED, 'the full screen'); await wait(MAC ? 1500 : 800); await game.run('document.exitFullscreen()'); await game.until(`!document.fullscreenElement&&innerHeight<=${small + 2}`, 'the window again');
  // One part of the page in full screen, and F11 to leave it.
  await game.run('document.querySelector("#tryfull").onclick=e=>e.target.requestFullscreen()'); await wait(MAC ? 1500 : 300); await click(game, 'document.querySelector("#tryfull")'); await game.until('document.fullscreenElement?.id==="tryfull"&&' + FILLED + '&&document.querySelector("#tryfull").getBoundingClientRect().height>=innerHeight-1', 'the part in full screen'); await wait(MAC ? 1500 : 800);
  key(MAC ? 'Escape' : 'F11'); await game.until(`!document.fullscreenElement&&innerHeight<=${small + 2}`, 'the window after F11'); await game.run('document.querySelector("#tryfull").remove()');
}));
await step('a game can catch the mouse, and Escape gives it back', () => told(async () => {
  await button('trylock', 'b=>b.requestPointerLock()'); await wait(500);
  await click(game, 'document.querySelector("#trylock")'); await game.until('!!document.pointerLockElement', 'the mouse', 5000); await wait(300);
  key('Escape'); await game.until('!document.pointerLockElement', 'the mouse to come back', 5000); assert.equal((await state()).open, false, 'a short Escape is no menu'); await game.run('document.querySelector("#trylock").remove()');
}));
await step('back to the shelf and on again, as it was', async () => {
  await wait(300); key('F10'); await until(async () => (await state()).open, 'the menu'); key('Up'); await wait(150); key('Return');       // up from the first line is the last one: Back to the shelf
  await front(); await search(''); await lib.until('document.querySelector(".over")?.textContent==="STILL OPEN"', 'the library'); await wait(500); shot('still-open'); assert.ok((await state()).paused);
  await lib.run('document.querySelector(".go").click()'); await until(async () => !(await state()).paused, 'the game to go on'); assert.equal(await game.run('window.mark'), 7);
});
await step('a picture the game makes lands in Downloads', async () => {
  await game.run('(()=>{const c=document.createElement("canvas");c.width=c.height=64;c.getContext("2d").fillRect(9,9,40,40);const a=document.createElement("a");a.href=c.toDataURL();a.download="shelf test.png";document.body.append(a);a.click()})()');
  const file = join(home, 'Downloads', 'shelf test.png'); await until(() => existsSync(file) && statSync(file).size > 60, 'the file', 8000);
});
await step('the home link of a game leads to the library', async () => { assert.match(await game.run('document.querySelector("#arcade-home,[data-arcade-home]").textContent'), new RegExp(NAME, 'i'), 'the name of the app'); await game.run('(location.href="../index.html",1)').catch(() => {}); await front(); await wait(400); assert.equal(await game.run('location.pathname'), '/floppybird/floppybird'); });
await step('get every game, while somebody plays', async () => {
  const here = () => readdirSync(join(data, 'packs')).filter(f => f.endsWith('.zip')), frames = async () => (await state()).frames; await lib.run(`shelf.on({ev:'launch',id:'floppybird'})`); await until(async () => !(await state()).paused, 'the game');
  const t = Date.now(), was = await frames(); await lib.until('(()=>{const b=[...document.querySelectorAll("#device button")].find(b=>/Get all/.test(b.textContent));if(b)b.click();return !!b})()', 'the button');
  await until(() => here().length >= 117, 'the games to arrive behind the running one', 240000); const s = (Date.now() - t) / 1000, packs = here(); await until(async () => await frames() > was, 'the game to go on'); await game.run(`ipc.postMessage('{"cmd":"leave"}')`); await front();
  await lib.until('/^All \\d+ games/.test(document.querySelector("#device").textContent)', 'all games', 30000); shot('all-here');
  return `${packs.length} packs in ${s.toFixed(0)} s, ${(packs.reduce((sum, f) => sum + statSync(join(data, 'packs', f)).size, 0) / 1048576).toFixed(1)} MB on disk, ${readdirSync(join(data, 'kept')).length} files from other sites`;
});
const launch = async id => { if (app.over !== undefined) { start(); await games(); } await lib.run(`shelf.on({ev:'launch',id:'${id}'})`); await at('/' + id); await until(async () => !(await state()).paused, 'the game ' + id); };
await step('requests that a game gives up halfway', async () => {
  await launch('floppybird'); const got = await game.run(`(async()=>{let got=0;await Promise.all([...Array(400)].map((_,i)=>{const c=new AbortController();setTimeout(()=>c.abort(),i*2+(i%20)**2/2);return new Promise(r=>setTimeout(r,i*2)).then(()=>fetch('floppybird?'+i,{signal:c.signal})).then(r=>r.text()).then(()=>got++,()=>{})}));return got})()`, 60000);
  await wait(1000); assert.ok(await game.run(`fetch('floppybird').then(r=>r.text()).then(t=>t.length)`) > 9999); return `${got} of 400 were faster`;
});
await step('a game is closed while it still loads', async () => {
  await launch('floppybird'); for (const id of ['shatter', 'floppybird', 'shatter']) { await game.run(`([...Array(12)].map((_,i)=>fetch('/robots.txt?${id}'+i).catch(()=>{})),1)`); await launch(id); await wait(1200); }
  await game.run(`ipc.postMessage('{"cmd":"leave"}')`); await front();
});
const away = { HTTPS_PROXY: 'http://127.0.0.1:9', https_proxy: 'http://127.0.0.1:9', ALL_PROXY: 'http://127.0.0.1:9', all_proxy: 'http://127.0.0.1:9', NO_PROXY: '', no_proxy: '' };
await step('after a restart, with the site out of reach', async () => {
  await stop(); start(away, 'shatter'); await at('/shatter/shatter'); await wait(2500); shot('offline-game');
  const said = await game.run('document.fonts.ready.then(()=>[...document.fonts].filter(f=>f.status==="loaded").length+" fonts loaded, "+__shelfPlay.state().frames+" pictures")'); await game.run(`ipc.postMessage('{"cmd":"leave"}')`); await front(); await lib.run('document.querySelector("#search").blur()'); await wait(800); shot('offline');
  assert.equal(await lib.run('[...document.querySelectorAll(".card img")].filter(i=>i.complete&&!i.naturalWidth).length'), 0, 'pictures'); return said;
});
// WebKit on a Mac sometimes fills a whole box with its inner shadow, after a restart. So shelf.css has none, and the button stays lime green.
if (MAC) await step('the colour of the big button, after every restart', async () => {
  const seen = []; for (let i = 0; i < 4; i++) { if (i) { await stop(); start(away, 'shatter'); await at('/shatter/shatter'); await game.run(`ipc.postMessage('{"cmd":"leave"}')`); await front(); await wait(800); } seen.push(await colour(lib, 'document.querySelector(".go")')); }
  assert.ok(seen.every(c => c[2] < 150), 'it was ' + seen.join(' / ')); return seen.join(' / ');
});
await step('memory', async () => { await lib.run(`shelf.on({ev:'launch',id:'floppybird'})`); await at('/floppybird'); await wait(3000); const all = engines(); return `${all.reduce((s, p) => s + p.mb, 0)} MB in ${all.length} processes: ${all.map(p => `${p.name.split(/[\\/]/).pop()}${p.kind && WIN ? ' ' + p.kind : ''} ${p.mb}`).join(', ')}`; });
if (MAC) await step('the screen sleeps and wakes up', async () => {
  const sleep = async () => { sh('pmset', 'displaysleepnow'); await wait(6000); }, wake = async () => { sh('caffeinate', '-u', '-t', '1'); await wait(3000); };
  await at('/floppybird'); const a = await state(); await sleep(); shot('asleep'); const b = await state().catch(e => e.message); await wake(); shot('awake'); if ((await state()).open) await game.run('__shelfPlay.menu()');
  const c = await state(); await until(async () => (await state()).frames > c.frames, 'the game to go on'); await sleep(); const t = Date.now(); await stop().finally(wake); const ms = Date.now() - t; start({}, 'floppybird'); await at('/floppybird');
  return `pictures ${a.frames}, asleep ${b.frames ?? b}, awake ${c.frames}; closed in the dark after ${ms} ms`;
});
await step('a crash of the web engine brings the library back', async () => {
  const last = engines().filter(p => p.kind === 'renderer').sort((a, b) => a.born - b.born).pop(); assert.ok(last, 'a process of the web engine'); process.kill(last.pid, 'SIGKILL');
  await front(); await lib.until('/stopped by itself/.test(document.querySelector("#toast").textContent)', 'the notice'); await wait(300); shot('after-crash');
});
await step('saves survive a restart', async () => {
  await stop(); start({}, 'floppybird'); await at('/floppybird'); await game.run('(localStorage.setItem("shelf-test","42"),1)'); await wait(1500); await stop(); start({}, 'floppybird'); await at('/floppybird'); assert.equal(await game.run('localStorage.getItem("shelf-test")'), '42'); await game.run(`ipc.postMessage('{"cmd":"leave"}')`); await front();
});
await step('a game from another site', async () => {
  await lib.run(`document.querySelector('#settings').click()`); await lib.run(`[...document.querySelectorAll('.set')].find(b=>/Add a game/.test(b.textContent)).click()`); await lib.run(`(()=>{document.querySelector('#sheet input').value='https://example.com/';[...document.querySelectorAll('#sheet button')].find(b=>/Add and play/.test(b.textContent)).click()})()`);
  await game.until(`location.hostname==='example.com'&&!!window.__shelfPlay`, 'the page', 30000); await wait(500); key('F10'); await until(async () => (await state()).open, 'the menu'); await wait(300); shot('web-game'); await game.run(`(__shelfPlay.menu(),ipc.postMessage('{"cmd":"leave"}'))`); await front();
});
if (WIN) await step('what a game from another site has saved moves out of the place where version 1.2 kept it', async () => {
  const place = f => join(data, f, 'EBWebView', 'WV2Profile_web'), id = saved().web[0].id, open = async () => { await lib.run(`shelf.on({ev:'launch',id:'${id}'})`); await game.until(`location.hostname==='example.com'&&!!window.__shelfPlay`, 'the page', 30000); };
  await open(); await game.run('(localStorage.setItem("kept","7"),1)'); await wait(1500); await stop(); assert.ok(existsSync(place('web-other')), 'the place of the profile'); assert.ok(!existsSync(place('web')));
  await until(() => { renameSync(place('web-other'), place('web')); return true; }, 'the end of the web engine', 15000); rmSync(join(data, 'web-other'), { recursive: true, force: true }); start(); await games(); await open(); assert.equal(await game.run('localStorage.getItem("kept")'), '7'); await game.run(`ipc.postMessage('{"cmd":"leave"}')`); await front();
});
// ---------- kid mode ----------
const site = await sites(), on = (page, what = page) => game.until(`!!document.querySelector('#${page}')&&!!window.__shelfPlay&&document.readyState==='complete'`, 'the page ' + what, 30000);
const says = (what = 'Not on your list') => until(async () => (await state()).says === what, `“${what}”`), sheet = text => lib.until(title(text), `“${text}”`), go = id => game.run(`(document.querySelector('#${id}').click(),1)`);
// Every way out of an allowed page. The page stays, a card says why, and "OK" goes on.
const stays = async (id, by = go) => { await by(id); await says().catch(e => { throw new Error(`${id}: ${e.message}`); }); assert.equal(await game.run('location.hostname'), 'localhost', id); if (id === 'away') { await wait(300); shot('kid-blocked'); } await game.run('__shelfPlay.menu()'); assert.equal((await state()).open, false); await wait(200); };
await step('kid mode: a parent chooses a PIN and one website', async () => {
  if (await lib.run('document.querySelector("#sheet").open')) await lib.run('document.querySelector("#sheet").close()');
  await lib.run(`document.querySelector('#settings').click()`); await lib.run(press('Parental controls')); await lib.run(press('Choose a PIN')); await lib.run(pin(PIN)); await lib.run(pin(PIN)); await sheet('Your recovery code'); await lib.run(press('I wrote it down')); await sheet('Parents');
  await lib.run(press('Websites')); await lib.run(type(site.good)); await lib.run(press('Allow')); await lib.until('/All its pages/.test(document.querySelector("#sheet").innerText)', 'the site'); await wait(500); shot('kid-sites');
  await lib.run(press('‹')); await sheet('Parents'); await lib.run(press('Turn on kid mode')); await lib.until('document.body.classList.contains("kids")&&!!document.querySelector("[data-c=site] .card")', 'the website on the shelf'); await wait(500); shot('kid-shelf');
  await until(() => saved().kid.on && saved().kid.hosts.includes('localhost'), 'the saved settings');
});
await step('kid mode: only the website that parents allow, on every way', async () => {
  await click(lib, 'document.querySelector("[data-c=site] .card")'); await on('one'); await wait(800); const plain = shot('kid-site'); await until(() => { const s = saved().kid.sites[0]; return s.n === 'Little Bird' && /^data:image/.test(s.pic || ''); }, 'its name and icon');
  await go('next'); await on('two', 'two'); await go('one'); await on('next', 'one');                        // its own pages are fine
  for (const id of ['away', 'turn', 'script']) await stays(id);
  await stays('send'); await stays('send3'); await game.run(`(location.href='/meta',1)`); await says(); assert.equal(await game.run('location.pathname'), '/meta'); await game.run('__shelfPlay.menu()'); await game.run('(history.back(),1)'); await on('next', 'one');
  await stays('window', id => click(game, `document.querySelector('#${id}')`));
  await click(game, `document.querySelector('#window2')`); await on('two', 'two, instead of a window'); await go('one'); await on('next', 'one'); await go('send2'); await on('sent'); await game.run('(history.back(),1)'); await on('next', 'one');
  // A part from another site: nothing of it is shown or runs, and the parents hear of it.
  await game.run(`(location.href='/parts',1)`); await on('parts'); await until(() => saved().kid.asked.some(a => a.part), 'the word about the part'); await wait(700); const drawn = boxes(shot('kid-part'), MAC) - boxes(plain, MAC); assert.ok(drawn > 30000, `the page does not show why the part is missing (${drawn})`); if (WIN) assert.deepEqual(site.asked.filter(a => /^127.*(part|box)/.test(a)), [], 'the parts were fetched'); assert.deepEqual(await game.run('told'), [], 'the part from the other site ran'); assert.equal((await state()).open, false, 'no card for a part');
  await game.run(`(location.href='/late',1)`); await on('late', 'late, although its forbidden part comes last'); await game.run('(history.back(),1)'); await on('parts'); await game.run('(history.back(),1)'); await on('next', 'one');
});
await step('kid mode: “Ask a parent” opens the page', async () => {
  await go('away'); await says(); key('Down'); await wait(150); key('Return'); await sheet('Enter the PIN'); await lib.run(pin(PIN)); await sheet('Allow this site?'); shot('kid-ask'); await lib.run(press('Only today')); await on('else', 'that was asked for'); assert.equal(await game.run('location.hostname'), '127.0.0.1');
  await game.run(`(location.href='${site.good}parts',1)`); await on('parts'); await game.until('told.includes("it runs")', 'the part, now that it is allowed'); await game.run(`ipc.postMessage('{"cmd":"leave"}')`); await front();
});
await step('kid mode: the time is up in the middle of a page', async () => {
  await stop(); const s = saved(), d = new Date(), day = [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-'); assert.ok(!s.kid.hosts.includes('127.0.0.1') || s.kid.hosts.length > 1); Object.assign(s.kid.time, { week: 15, end: 15 }); s.kid.log = { [day]: { 'site:localhost': 15 * 60 - 20 } }; writeFileSync(join(data, 'state.json'), JSON.stringify(s));
  const t = Date.now(); start(); await lib.until('!!document.querySelector("[data-c=site] .card")', 'the shelf', 40000); assert.match(await lib.run('document.querySelector("#left").innerText'), /^1 min left/); await click(lib, 'document.querySelector("[data-c=site] .card")'); await on('one'); await lib.until('/Time is up for today/.test(document.body.innerText)', 'the end', 60000); await front(); await wait(1500); shot('kid-time');       // without a graphics card, the picture comes later than the page
  assert.equal(await lib.run('document.querySelectorAll(".card").length'), 0); await lib.run(`document.querySelector('.stop button').click()`); await lib.run(pin(PIN)); await sheet('More time'); await lib.run(press('15 minutes')); await lib.until('!!document.querySelector("[data-c=site] .card")', 'the shelf again'); return `after ${Math.round((Date.now() - t) / 1000)} s`;
});
await step('kid mode: off again with the PIN', async () => {
  await lib.run(`document.querySelector('#parents').click()`); await lib.run(pin('1357', false)); await lib.until('/not right/.test(document.querySelector("#sheet .bad").textContent)', 'the refusal'); await lib.run(pin(PIN)); await sheet('Parents'); await lib.run(press('Kid mode')); await lib.until('!document.body.classList.contains("kids")', 'everything again'); await until(() => !saved().kid.on, 'the saved settings');
});
site.close();
await step('what the web engine offers', async () => game.until('document.readyState==="complete"').then(() => lib.run(`shelf.on({ev:'launch',id:'shatter'})`)).then(() => at('/shatter')).then(() => game.run(`(async()=>{const g=document.createElement('canvas').getContext('webgl2'),d=g&&g.getExtension('WEBGL_debug_renderer_info');return ['WebGL2 '+(g?g.getParameter(d?d.UNMASKED_RENDERER_WEBGL:g.RENDERER):'no'),'WebGPU '+(navigator.gpu?!!(await navigator.gpu.requestAdapter()):'no'),'controllers '+!!navigator.getGamepads,'sound '+!!window.AudioContext,'dot '+devicePixelRatio].join(', ')})()`)));
await end();

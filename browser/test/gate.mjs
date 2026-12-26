// The gate: which connection of a web page is let through, and where it leads. With pretend services and websites, without internet.
//   node browser/test/gate.mjs                       the one of the Android app (needs Java)
//   node browser/test/gate.mjs path/to/arcade-shelf  the one of the desktop app
//   node browser/test/gate.mjs [program] real        asks the real services and opens real websites. That says whether they still are what web.js takes them for
import assert from 'node:assert/strict';
import { execFile, execFileSync, spawn } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { connect } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { names } from './names.mjs';
const REAL = process.argv.includes('real'), program = process.argv.slice(2).find(a => a !== 'real'), root = fileURLToPath(new URL('../../', import.meta.url)), wait = ms => new Promise(r => setTimeout(r, ms));
const window = {}; vm.runInNewContext(readFileSync(root + 'browser/shelf/web.js', 'utf8'), { window, URL }); const web = window.shelfWeb;

// ---------- the gate, in a program of its own ----------
const service = a => `ask=${a.u}|${a.main ? 'main' : ''} ${a.h2 ? 'h2' : ''}|${Object.entries(a.s).map(x => x.join(':')).join('|')}`;
let classes = '';
if (!program) { classes = mkdtempSync(join(tmpdir(), 'gate-')); execFileSync('javac', ['-d', classes, '--release', '17', root + 'browser/android/src/main/java/com/thearcadeshelf/app/Gate.java', root + 'browser/test/GateRun.java'], { stdio: ['ignore', 'inherit', 'pipe'] }); }
function start(env = {}) {
  const { JAVA_TOOL_OPTIONS, HTTPS_PROXY, https_proxy, ...clean } = process.env;       // where these tests are written, the only way out is a proxy
  const p = spawn(program || 'java', program ? [] : ['-cp', classes, 'com.thearcadeshelf.app.GateRun'], { env: { ...(REAL ? process.env : clean), SHELF_TEST: 'gate', ...env }, stdio: ['pipe', 'pipe', 'ignore'] }), waiting = new Map(), dials = []; let n = 0;
  createInterface({ input: p.stdout }).on('line', l => { const [what, id, ...rest] = l.split('\t'); if (what === 'answer') { waiting.get(id)(rest.join('\t')); waiting.delete(id); } else if (what === 'dial') dials.push([id, ...rest].join(' ')); });
  const ask = (...m) => new Promise((ok, no) => { const id = String(++n); waiting.set(id, a => a.startsWith('ERROR') ? no(new Error(m.slice(0, 2).join(' ') + ': ' + a)) : ok(a)); setTimeout(() => waiting.has(id) && no(new Error(m[0] + ' did not answer')), 20000).unref(); p.stdin.write([id, ...m].join('\t') + '\n'); });
  /** The desktop reads the rules as the shelf sends them. For the one in Java, a test would need Android to read them, so it gets them in pieces. */
  const rules = (kid, hosts, g) => ask('rules', JSON.stringify({ kid, hosts, gate: g }), 'kid=' + +kid, 'hosts=' + hosts.join('|'), 'reach=' + g.reach, 'home=' + +!!g.home, 'plain=' + +!!g.plain, 'ok=' + g.ok.join('|'), 'trust=' + g.trust.join('|'), ...Object.entries(g.no).map(([k, v]) => `no.${k}=${v.join('|')}`), 'to=' + g.to.map(t => t.join('>')).join('|'), ...g.ask.map(a => service(a)));
  return { ask, rules, dials, end: () => { p.stdin.end(); p.kill(); } };
}
/** What the shelf tells the gate, if parents have decided this. */
const gate = more => web.gate({ kid: { on: true, reach: 2, engine: 'kiddle', open: [], never: [], trust: [], ...more }, set: {}, trust: [] });

// ---------- a browser, as far as a proxy can tell ----------
/** Sends this to the gate and gives back all it answers until it closes the connection, or until "until" is there. */
const talk = (port, text, until, then = '') => new Promise((ok, no) => { let all = ''; const s = connect(port, '127.0.0.1', () => s.write(text)); s.on('data', d => { all += d; if (until && all.includes(until)) { if (then) { s.write(then); then = ''; until = 'bye'; } else { s.destroy(); ok(all); } } }); s.on('close', () => ok(all)); s.on('error', () => ok(all)); s.setTimeout(15000, () => { s.destroy(); no(new Error(`no end of ${text.slice(0, 60)} after: ${all.slice(0, 200)}`)); }); });
const tunnel = (port, to) => talk(port, `CONNECT ${to} HTTP/1.1\r\nHost: ${to}\r\n\r\n`, '\r\n\r\n', 'GET /secret HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n'), code = answer => +answer.split(' ')[1];

const tests = {
  async 'what the services say'(g, n) {
    await g.rules(true, ['mine.example', 'mybad.example'], { ...gate({ never: ['closed.example'], trust: ['trusted.example'] }), ask: n.mine(web.FAMILY) });
    const say = async (host, want) => assert.equal(await g.ask('decide', host), want, host);
    assert.equal(await g.ask('page', 'good.example'), 'null', 'nobody has asked yet'); await say('good.example', ''); assert.equal(await g.ask('page', 'GOOD.example.'), '', 'now it is known');
    for (const [host, want] of Object.entries({ 'bad-a.example': 'bad', 'bad-b.example': 'bad', 'bad-c.example': 'bad', 'adult-a.example': 'adult', 'adult-b.example': 'adult', 'ad-b.example': 'ad', 'adult-a.bad-c.example': 'bad', 'none.example': '' })) await say(host, want);
    // The list of the parents comes first, and only a dangerous site needs more than that.
    n.asked.length = 0; await say('adult-ab.mine.example', ''); await say('mybad.example', 'bad'); await say('bad-abc.trusted.example', ''); assert.ok(!n.asked.some(a => /trusted/.test(a)), 'nobody is asked about a site that parents have opened anyway');
    // The kinds that no service sorts out. Nobody is asked about them either.
    const kinds = Object.entries({ 'www.youtube.com': 'video', 'tiktok.com': 'social', 'www.pinterest.de': 'social', 'pinterest.co.uk': 'social', 'notpinterest.example.com': '', 'chatgpt.com': 'ai', 'yandex.ru': 'search', 'a-b.translate.goog': 'way', 'closed.example': 'never', 'www.closed.example': 'never' }); for (const [host, want] of kinds) await say(host, want);
    assert.deepEqual(kinds.map(k => k[0]).filter(h => n.asked.some(a => a.slice(2) === h)), ['notpinterest.example.com']);
    for (const host of ['192.168.1.1', '127.0.0.1', '[::1]', '::1', 'localhost', 'router', 'printer.local', 'x.home']) await say(host, 'home');
    // The rules decide which kinds are open, and a change is there at once.
    await g.rules(true, [], { ...gate({ open: ['video', 'ad'] }), ask: n.mine(gate({ open: ['ad'] }).ask) }); await say('www.youtube.com', ''); await say('ad-b.example', ''); await say('bad-b.example', 'bad'); await say('tiktok.com', 'social');
    // Only the list, or the list and the search engine: then nothing else may fill the screen, and parts of pages are still looked at.
    for (const reach of [0, 1]) { await g.rules(true, ['mine.example'], { ...gate({ reach }), ask: n.mine(web.FAMILY) }); assert.equal(await g.ask('page', 'good.example'), 'list'); assert.equal(await g.ask('page', '127.0.0.1'), 'list'); assert.equal(await g.ask('decide', 'www.mine.example'), ''); assert.equal(await g.ask('decide', 'm.kiddle.co'), reach ? '' : 'list'); }
    // A parent: only what is dangerous.
    await g.rules(false, [], { ...gate({ on: false }), ask: n.mine(gate({ on: false }).ask) }); for (const [host, want] of Object.entries({ 'bad-a.example': 'bad', 'bad-c.example': 'bad', 'adult-b.example': '', 'www.youtube.com': '', '192.168.1.1': '', localhost: '' })) await say(host, want);
    assert.equal(await g.ask('look', 'adult-a.example', JSON.stringify(n.mine(web.FAMILY)), ...n.mine(web.FAMILY).map(a => service(a))), 'adult', 'before parents allow a site they can see what the services say');
    await g.ask('bad', 'good.example'); assert.equal(await g.ask('page', 'good.example'), 'bad', 'the web engine has found something');
  },
  async 'services that do not answer'(g, n) {
    const set = (on, reach = 2) => g.rules(on, ['mine.example'], { ...gate({ on, reach }), key: Math.random(), ask: n.mine(web.FAMILY) }), decide = h => g.ask('decide', h);
    n.dead.add('a').add('b').add('c'); await set(true); assert.equal(await decide('one.example'), 'net', 'for kids it stays closed'); assert.equal(await decide('mine.example'), '', 'but not what parents have allowed'); await set(true, 0); assert.equal(await decide('mine.example'), ''); await set(false); assert.equal(await decide('one.example'), '', 'and not for a parent');
    // "Try again" asks once more, even a service that has a rest by now. The other connections of a page do not.
    await set(true); for (let i = 0; i < 4; i++) await decide(`out${i}.example`); n.dead.clear(); assert.equal(await g.ask('page', 'out3.example'), 'net'); assert.equal(await decide('out3.example'), 'net'); assert.equal(await decide('new.example'), 'net', 'all of them have a rest'); assert.equal(await g.ask('begin', 'out3.example'), 'null'); assert.equal(await decide('out3.example'), ''); assert.equal(await g.ask('begin', 'out3.example'), '');
    await set(true); n.dead.add('a'); let t = Date.now(); assert.equal(await decide('two.example'), '', 'one of the two that know everything is enough'); assert.equal(await decide('bad-b.example'), 'bad');
    n.dead.clear(); n.dead.add('b').add('c'); await set(true); assert.equal(await decide('three.example'), ''); n.dead.add('a'); n.dead.delete('c'); await set(true); assert.equal(await decide('four.example'), 'net', 'the third one knows nothing about adult sites');
    // A slow one must not hold up every page. What it says later counts from then on.
    n.dead.clear(); const slow = start(); try {
      await slow.rules(true, [], { ...gate(), ask: n.mine(web.FAMILY) }); await slow.ask('decide', 'warm.example'); t = Date.now(); assert.equal(await slow.ask('decide', 'bad-c.slow.example'), ''); assert.ok(Date.now() - t < 1500, `${Date.now() - t} ms`); await wait(1600); assert.equal(await slow.ask('page', 'bad-c.slow.example'), 'bad');
      // But a parent who asks about a site gets the answer of all of them.
      const look = h => slow.ask('look', h, JSON.stringify(n.mine(web.FAMILY)), ...n.mine(web.FAMILY).map(a => service(a))); assert.deepEqual(await Promise.all(['bad-c.slow2.example', 'adult-a.bad-c.slow3.example', 'good.slow4.example'].map(look)), ['bad', 'bad', '']);
      assert.equal(n.lines.size, 2, 'one connection for all questions, for each gate'); n.cut(); t = Date.now(); assert.equal(await slow.ask('decide', 'adult-a.after.example'), 'adult'); assert.equal(await slow.ask('decide', 'bad-c.after.example'), 'bad', 'after the network has changed'); assert.ok(Date.now() - t < 1000, `${Date.now() - t} ms`);
      // One that never answers gets a rest.
      n.dead.add('c'); for (let i = 0; i < 4; i++) await slow.ask('decide', `rest${i}.example`); n.asked.length = 0; await slow.ask('decide', 'rested.example'); assert.ok(!n.asked.some(a => a.startsWith('c ')), 'it is not asked for a while');
    } finally { slow.end(); }
  },
  async 'a network with a proxy of its own'(g, n) {
    const seen = [], up = createServer().on('connect', (q, s) => { seen.push(q.url); s.end(q.url.startsWith('closed') ? 'HTTP/1.1 407 No\r\n\r\n' : 'HTTP/1.1 200 OK\r\nX: y\r\n\r\nHTTP/1.1 200 OK\r\n\r\nyou asked for GET /secret'); }); await new Promise(ok => up.listen(0, '127.0.0.1', ok));
    const there = up.address().port, mine = start({ JAVA_TOOL_OPTIONS: `-Dhttps.proxyHost=127.0.0.1 -Dhttps.proxyPort=${there}`, HTTPS_PROXY: `http://127.0.0.1:${there}` }); try {
      await mine.rules(true, [], { ...gate({ open: ['way'] }), ask: n.mine(web.FAMILY) }); const port = +await mine.ask('port');
      assert.match(await tunnel(port, 'good.example:443'), /200 OK\r\n\r\nHTTP[\s\S]*GET \/secret/); await tunnel(port, 'www.google.com:443'); assert.equal(code(await tunnel(port, 'home.example:443')), 403); assert.equal(code(await tunnel(port, 'closed.example:443')), 502); assert.deepEqual(seen, ['good.example:443', 'forcesafesearch.google.com:443', 'closed.example:443']);
    } finally { mine.end(); up.closeAllConnections(); up.close(); }
  },
  async 'connections'(g, n, site) {
    const g0 = { ...gate(), ask: n.mine(web.FAMILY) }; await g.rules(true, ['mine.example'], g0); const port = +await g.ask('port'); assert.equal(+await g.ask('port'), port, 'one door');
    assert.match(await tunnel(port, 'good.example:443'), /^HTTP\/1\.1 200 .*\r\n\r\nHTTP\/1\.1 200 OK[\s\S]*you asked for GET \/secret/); assert.equal(g.dials.at(-1), 'good.example 203.0.113.7 443', 'it leads to where the service says');
    for (const h of ['bad-a.example', 'adult-b.example', 'ad-b.example', 'ad-b.example', 'www.tiktok.com', '192.168.1.1', 'home.example']) assert.equal(code(await tunnel(port, h + ':443')), 403, h);
    assert.deepEqual(Object.fromEntries((await g.ask('stopped')).replace(/[{} "]/g, '').split(',').map(x => x.split(/[=:]/))), { bad: '1', adult: '1', ad: '1', social: '1', home: '2' }, 'counted once for each site'); assert.match(await g.ask('stopped'), /^\{\}$/);
    await tunnel(port, 'ad-b.example:443'); assert.match(await g.ask('stopped'), /^\{\}$/, 'the same page'); await g.ask('next'); await tunnel(port, 'ad-b.example:443'); assert.match(await g.ask('stopped'), /ad/, 'the next page');
    assert.equal(await g.ask('page', 'home.example'), 'home', 'a name in the internet that leads to a box at home'); assert.equal(code(await tunnel(port, 'spare.example:443')), 200, 'the second address works'); assert.equal(code(await tunnel(port, 'gone.example:443')), 502);
    // Search engines, at the address where their safe search cannot be switched off.
    for (const [host, to] of Object.entries({ 'www.google.com': 'forcesafesearch.google.com', 'www.google.de': 'forcesafesearch.google.com', 'www.bing.com': 'strict.bing.com', 'duckduckgo.com': 'safe.duckduckgo.com' })) { await tunnel(port, host + ':443'); assert.equal(g.dials.at(-1).split(' ')[0], to); }
    // Plain http: it becomes https, except on a site that parents have allowed.
    const plain = (url, how = 'GET', more = '', body = '') => talk(port, `${how} ${url} HTTP/1.1\r\nHost: ${new URL(url).host}\r\nProxy-Connection: keep-alive\r\nCookie: a=b\r\nConnection: keep-alive\r\n${more}\r\n${body}`);
    assert.match(await plain('http://good.example/a?b=1'), /^HTTP\/1\.1 307 .*\r\nLocation: https:\/\/good\.example\/a\?b=1\r\n/); for (const h of ['bad-a', 'home']) assert.equal(await plain(`http://${h}.example/`), '', 'a page of the gate would look like one of the site'); assert.match(await plain('http://mine.example/a?b=1'), /200 OK[\s\S]*you asked for GET \/a\?b=1/);
    assert.equal(code(await tunnel(port, 'good.example:80')), 403, 'nor on the way that a Mac takes'); assert.equal(code(await tunnel(port, 'mine.example:80')), 200);
    assert.match(await plain('http://mine.example:8080'), /you asked for GET \/ /); assert.equal(g.dials.at(-1), 'mine.example 203.0.113.7 8080'); assert.match(await plain('http://mine.example/form', 'POST', 'Content-Length: 11\r\n', 'hello=world'), /you asked for POST \/form with hello=world/);
    const head = site.last.rawHeaders.join('|'); assert.match(head, /Cookie\|a=b/); assert.match(head, /Connection\|close/i); assert.ok(!/proxy|keep-alive/i.test(head), head);
    for (const junk of ['hello\r\n\r\n', '\r\n\r\n', 'GET / HTTP/1.1\r\n\r\n', 'CONNECT  HTTP/1.1\r\n\r\n', 'CONNECT good.example:x HTTP/1.1\r\n\r\n', 'CONNECT ..:443 HTTP/1.1\r\n\r\n', 'CONNECT a..b.example:443 HTTP/1.1\r\n\r\n', `CONNECT ${'a'.repeat(70)}.example:443 HTTP/1.1\r\n\r\n`, 'GET http:// HTTP/1.1\r\n\r\n']) assert.ok(!/ 200 /.test(await talk(port, junk)), junk.slice(0, 40));
    assert.ok(!/ 200 /.test(await talk(port, 'A'.repeat(70000)))); assert.equal(code(await tunnel(port, 'good.example:443')), 200, 'it goes on after all of that');
    // Many at once, as on a page full of pictures. Every name is asked for only once.
    n.asked.length = 0; let t = Date.now(); const all = await Promise.all(Array.from({ length: 160 }, (_, i) => tunnel(port, `many${i % 20}.example:443`))); assert.ok(all.every(a => /secret/.test(a))); assert.ok(Date.now() - t < 6000, `${Date.now() - t} ms`); assert.equal(n.asked.length, 60);
    // Other rules: what is still open under the old ones ends.
    const ends = new Promise(ok => { const s = connect(port, '127.0.0.1', () => s.write('CONNECT good.example:443 HTTP/1.1\r\n\r\n')); s.once('data', d => { assert.match(String(d), / 200 /); s.on('close', () => ok(true)); s.resume(); g.rules(true, ['mine.example'], { ...g0, no: { ...g0.no, never: ['good.example'] } }); }); s.on('error', () => {}); });
    assert.ok(await Promise.race([ends, wait(5000).then(() => false)])); assert.equal(code(await tunnel(port, 'good.example:443')), 403); await g.rules(true, ['mine.example'], { ...g0, plain: true, home: true }); assert.match(await plain('http://good.example/a'), /you asked for GET \/a/); assert.equal(await plain('http://gone.example:1/a'), '', 'nobody is there'); assert.equal(code(await tunnel(port, 'home.example:443')), 200, 'only for tests');
  },
};

/** The real ones. A service that is down for a moment is no reason to stop a build, but one that answers in another way than before is. */
const real = {
  async 'the real services'(g) {
    await g.rules(true, [], gate()); for (const [host, want] of Object.entries({ 'malware.testcategory.com': 'bad', 'phishing.testcategory.com': 'bad', 'nudity.testcategory.com': 'adult', 'pornhub.com': 'adult', 'pagead2.googlesyndication.com': 'ad', 'www.kiddle.co': '', 'pbskids.org': '', 'www.nasa.gov': '', 'simple.wikipedia.org': '', 'scratch.mit.edu': '', 'www.google.com': '' })) assert.equal(await g.ask('decide', host), want, host);
    for (const s of web.FAMILY) assert.equal(await g.ask('look', 'www.nasa.gov', JSON.stringify([{ ...s, main: true }]), service({ ...s, main: true })), '', s.u + ' does not answer');
  },
  async 'real pages, and safe search'(g) {
    await g.rules(true, [], gate({ open: ['video'] })); const port = await g.ask('port'), get = url => new Promise(ok => execFile('curl', ['-s', '-m', '20', '-w', '\n%{http_code}', '-A', 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/143.0.0.0 Mobile Safari/537.36', '--noproxy', '', '-x', 'http://127.0.0.1:' + port, url], { encoding: 'utf8', maxBuffer: 1e8 }, (e, out) => ok(out || String(e))));
    assert.match(await get('https://m.kiddle.co/s.php?q=volcano'), /\n200$/); assert.match(await get('https://spaceplace.nasa.gov/'), /\n200$/); assert.match(await get('https://malware.testcategory.com/'), /\n000$/);
    // Kiddle needs two files from www.google.com, and gets them from where the safe search is.
    if (process.env.HTTPS_PROXY) { console.log('     safe search is not tested here: this network has a proxy of its own'); return; }
    for (const path of ['generate_204', 'cse/static/style/look/v6/default.css']) assert.match(await get('https://www.google.com/' + path), /\n20[04]$/, path); assert.match(g.dials.join('\n'), /forcesafesearch\.google\.com 216\.239\.38\.\d+ 443/); await get('https://www.youtube.com/'); assert.match(g.dials.at(-1), /^restrict\.youtube\.com/);
    // "kp=1" is the strict setting of DuckDuckGo. At the address for schools its page has it by itself, with and without AI. It may take a test for a robot.
    for (const host of ['duckduckgo.com', 'noai.duckduckgo.com']) { const page = await get(`https://${host}/?q=volcano`); assert.match(g.dials.at(-1), /^safe\.duckduckgo\.com/); if (/\n200$/.test(page)) assert.match(page, /kp=1/, host); console.log(`     ${host}: ${page.slice(-3)}, ${page.length} letters`); }
  },
};

const site = { last: null }, server = createServer((q, r) => { let body = ''; q.on('data', d => { body += d; }).on('end', () => { site.last = q; r.writeHead(200, { connection: 'close' }); r.end(`you asked for ${q.method} ${q.url} ${body && 'with ' + body} bye`); }); }); await new Promise(ok => server.listen(0, '127.0.0.1', ok));
const kinds = name => Object.fromEntries([...name.matchAll(/(bad|adult|ad)-([abc]+)/g)].map(m => [m[1], m[2]])), about = name => ({ ...kinds(name), ...(name === 'mybad.example' ? { bad: 'a' } : {}), ...(name === 'none.example' ? { none: true, at: [] } : {}), ...(name === 'home.example' ? { at: ['192.168.1.1'] } : {}), ...(name === 'spare.example' ? { at: ['203.0.113.99', '203.0.113.8'] } : {}), ...(name === 'gone.example' ? { at: ['203.0.113.99'] } : {}), ...(/slow/.test(name) ? { wait: { c: 2000 } } : {}) });
let bad = 0; await Promise.all(Object.entries(REAL ? real : tests).map(async ([name, test]) => {
  const n = await names(about), g = start(REAL ? {} : { GATE_TO: String(server.address().port) }), t = Date.now(); try { await test(g, n, site); console.log(`ok   ${name} (${Date.now() - t} ms)`); } catch (e) { bad++; console.log(`FAIL ${name}: ${e.stack}`); } finally { g.end(); n.close(); }
}));
server.close(); process.exit(bad ? 1 : 0);

// A stand-in for the real app, for tests in Chromium: it serves the finished packs (work/pages/packs) at the real
// addresses, puts the play layer in front of every game and answers the same messages as the Android and desktop apps.
import { readFileSync, existsSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { NAME } from './sites.mjs';
const require = createRequire(import.meta.url);
export const { chromium } = require('playwright');

export const SITE = 'https://thearcadeshelf.com', APP = 'https://app.thearcadeshelf.com';
const root = new URL('../../', import.meta.url), packs = new URL('work/pages/packs/', root);
export const shelf = JSON.parse(readFileSync(new URL('shelf.json', packs)));
export const LAYER = readFileSync(new URL('browser/shelf/play.js', root), 'utf8');
export const ARGS = ['--no-proxy-server', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'];
const TYPES = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', json: 'application/json', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', svg: 'image/svg+xml', webp: 'image/webp', avif: 'image/avif', ico: 'image/x-icon', mp3: 'audio/mpeg', ogg: 'audio/ogg', wav: 'audio/wav', mp4: 'video/mp4', webm: 'video/webm', woff: 'font/woff', woff2: 'font/woff2', ttf: 'font/ttf', otf: 'font/otf', wasm: 'application/wasm', txt: 'text/plain' };
export const typeOf = name => TYPES[name.slice(name.lastIndexOf('.') + 1).toLowerCase()] || 'application/octet-stream';

/** Reads a pack the way the apps do: by the list at the end of the zip. */
export function readPack(data) {
  let end = data.length - 22; while (end >= 0 && data.readUInt32LE(end) !== 0x06054b50) end--;
  if (end < 0) throw new Error('not a pack');
  const files = new Map(); let at = data.readUInt32LE(end + 16);
  for (let n = data.readUInt16LE(end + 10); n > 0; n--) {
    const how = data.readUInt16LE(at + 10), size = data.readUInt32LE(at + 20), len = data.readUInt16LE(at + 28), extra = data.readUInt16LE(at + 30), note = data.readUInt16LE(at + 32), local = data.readUInt32LE(at + 42);
    const name = data.toString('utf8', at + 46, at + 46 + len), start = local + 30 + data.readUInt16LE(local + 26) + data.readUInt16LE(local + 28);
    files.set(name, () => how ? inflateRawSync(data.subarray(start, start + size)) : data.subarray(start, start + size));
    at += 46 + len + extra + note;
  }
  return files;
}
/** The same content hash as tools/build-packs.py. */
export function versionOf(files) {
  const all = createHash('sha256');
  for (const name of [...files.keys()].sort((a, b) => Buffer.compare(Buffer.from(a), Buffer.from(b)))) all.update(name + '\0').update(createHash('sha256').update(files.get(name)()).digest());
  return all.digest('hex').slice(0, 16);
}
const cache = new Map();
export function pack(game) {
  if (!cache.has(game.id)) cache.set(game.id, readPack(readFileSync(new URL(`${game.id}-${game.v}.zip`, packs))));
  return cache.get(game.id);
}
/** The file behind an address of a game, or null. */
export function find(files, path) {
  const name = decodeURIComponent(path).replace(/^\//, '');
  for (const n of [name, name + '.html']) if (files.has(n)) return n;
  return null;
}
export async function serveGame(context, game, missing = []) {
  const files = pack(game);
  await context.route(SITE + '/**', route => {
    const name = find(files, new URL(route.request().url()).pathname);
    if (!name) { missing.push(route.request().url()); return route.fulfill({ status: 404, body: '' }); }
    return route.fulfill({ status: 200, body: files.get(name)(), contentType: typeOf(name) + (/^(text|application\/json)/.test(typeOf(name)) ? '; charset=' + (game.cs || 'utf-8') : '') });
  });
}
export const config = (game, more = {}) => `self.__shelfCfg=${JSON.stringify({ name: game.n, app: NAME, kind: 'android', keys: game.k || [], move: game.mv || 0, pad: !!game.pad, own: true, ...more })};\n`;
export const address = game => `${SITE}/${game.p}`;

/** Other apps of a device: "k" is what they say about themselves, "w" a browser, "s" a store. */
export const APPS = [['com.netflix.mediaclient', 'Netflix', -1], ['com.google.android.apps.youtube.kids', 'YouTube Kids', 2], ['org.videolan.vlc', 'VLC', 2], ['com.google.android.youtube', 'YouTube', 2], ['com.mojang.minecraftpe', 'Minecraft', 0], ['com.example.blocks', 'Block Garden', 0], ['com.spotify.music', 'Spotify', 1], ['com.example.chat', 'Chatter', 4], ['com.example.surf', 'Surf', -1, { w: true }], ['com.example.store', 'App Market', -1, { s: true }], ['com.example.clock', 'Clock', 7]].map(([p, n, k, more]) => ({ p, n, k, w: false, s: false, ...more }));
const icon = app => { let h = 0; for (const c of app) h = (h * 31 + c.charCodeAt(0)) % 360; return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96" rx="24" fill="hsl(${h} 70% 52%)"/><circle cx="48" cy="48" r="22" fill="#fff"/></svg>`; };

/** A stand-in app around the library screen. It keeps its state in memory, like the real ones keep it on disk. */
export class FakeApp {
  constructor(context, options = {}) { Object.assign(this, { context, have: {}, lib: null, last: null, log: [], live: null, game: null, net: true, slow: 0, kind: 'android', name: NAME, engine: 'Chromium test', hz: 120, guard: 2, gate: 1, apart: 1, apps: 2, installed: APPS, outside: '', about: () => '', device: { patch: '2026-11-05', dns: '', sdk: 34 }, hold: null, unlocks: true, list: shelf, errors: [], stopped: {} }, options); }
  async start() {
    await this.context.route(APP + '/**', route => this.serve(route));
    this.page = await this.context.newPage(); this.watch(this.page, 'library');
    await this.page.exposeFunction('__toApp', text => this.hear(JSON.parse(text), this.page));
    await this.page.addInitScript(() => { window.ipc = { postMessage: t => window.__toApp(t) }; });
    await this.page.goto(APP + '/shelf.html'); await this.page.waitForFunction(s => document.querySelector(s), this.first || '.card,.note'); return this.page;
  }
  /** What the gate of the real apps says (Gate.java), with the rules that the shelf has sent. "about" stands for the services that know a site: 'bad', 'adult', 'ad' or 'net'. */
  stops(host, page) {
    const { kid, gate } = this.lib, inside = some => some.some(h => h.endsWith('.*') ? ('.' + host).includes('.' + h.slice(0, -1)) : host === h || host.endsWith('.' + h)), listed = kid.on && inside(kid.hosts);
    if (!this.gate) return kid.on && page && !listed ? 'list' : '';
    if (page && kid.on && gate.reach < 2 && !listed && !inside(gate.ok)) return 'list';
    const no = !listed && Object.keys(gate.no).find(why => inside(gate.no[why])); if (no) return no; const why = gate.ask.length ? this.about(host.replace(/^www\./, '')) : '';
    return why === 'bad' ? inside(gate.trust) ? '' : why : listed || !kid.on || why === 'ad' && !gate.ask.some(a => Object.values(a.s).includes('ad')) ? '' : why;
  }
  watch(page, who) { page.on('pageerror', e => this.errors.push(who + ': ' + e.message.split('\n')[0])); }
  say(message) { return this.page.evaluate(m => window.shelf.on(m), message).catch(() => {}); }
  async serve(route) {
    const url = new URL(route.request().url()), path = decodeURIComponent(url.pathname.slice(1)), send = (body, name) => route.fulfill({ status: 200, body, contentType: typeOf(name) });
    try {
      if (path === 'last/shelf.json') return this.last ? send(JSON.stringify(this.last), path) : route.fulfill({ status: 404, body: '' });
      if (path.startsWith('net/')) {
        if (!this.net) return route.abort();
        if (path === 'net/packs/shelf.json') { if (this.late) await new Promise(r => setTimeout(r, this.late)); this.last = this.list; return send(JSON.stringify(this.list), path); }
        return send(readFileSync(new URL('work/pages/' + path.slice(4), root)), path);
      }
      if (path.startsWith('apps/')) return this.installed.some(a => 'apps/' + a.p === path) ? route.fulfill({ status: 200, body: icon(path), contentType: 'image/svg+xml' }) : route.fulfill({ status: 404, body: '' });
      if (path.startsWith('pack/')) { const [, id, ...rest] = path.split('/'), g = shelf.games.find(x => x.id === id), f = this.have[id] && pack(g).get(rest.join('/')); return f ? send(f(), path) : route.fulfill({ status: 404, body: '' }); }
      return send(readFileSync(new URL('browser/shelf/' + (path || 'shelf.html'), root)), path);
    } catch (_) { return route.fulfill({ status: 404, body: '' }); }
  }
  async hear(m, from) {
    this.log.push(m); const wait = ms => new Promise(r => setTimeout(r, ms));
    const hold = more => { if (this.hold) { Object.assign(this.hold, more); return this.say({ ev: 'hold', ...this.hold }); } };
    if (m.cmd === 'hello') { await this.say({ ev: 'state', kind: this.kind, name: this.name, ver: '1.0', code: 1, needs: 1, engine: this.engine, hz: this.hz, app: '', have: { ...this.have }, lib: this.lib, live: this.live, guard: this.guard, gate: this.gate, apart: this.apart, apps: this.apps }); return hold({}); }
    if (m.cmd === 'stay') return hold({ held: m.on });
    if (m.cmd === 'home') return hold({ home: m.on });
    if (m.cmd === 'free') return hold({ owner: false });
    if (m.cmd === 'try') { this.trying = m.on; return m.none && hold({ tried: 2 }); }
    if (m.cmd === 'unlock') { await this.say({ ev: 'unlocked', how: m.how, ok: this.unlocks }); if (!this.hold) return; const held = this.hold.held; await hold({ held: !held }); return hold({ held }); }      // back from its own question, Android tells everything again
    if (m.cmd === 'save') this.lib = JSON.parse(JSON.stringify(m.lib));
    if (m.cmd === 'get') {
      const file = m.id === '_app' ? null : new URL(`${m.id}-${m.v}.zip`, packs);
      for (let i = 1; i <= 3 && this.slow; i++) { await wait(this.slow / 3); await this.say({ ev: 'part', id: m.id, n: m.z * i / 3 }); }
      if (!this.net) return this.say({ ev: 'miss', id: m.id, v: m.v, why: 'net' });
      if (file && !existsSync(file)) return this.say({ ev: 'miss', id: m.id, v: m.v, why: 'gone' });
      this.have[m.id] = m.v; return this.say({ ev: 'got', id: m.id, v: m.v });
    }
    if (m.cmd === 'drop') { delete this.have[m.id]; return this.say({ ev: 'dropped', id: m.id }); }
    if (m.cmd === 'keep') return this.say({ ev: 'kept', url: m.url, text: /css/.test(m.url) ? '/* latin */ @font-face{src:url(https://fonts.gstatic.com/x.woff2)}' : '' });
    if (m.cmd === 'play' || m.cmd === 'open') {
      if (this.game && this.live === m.id && !m.fresh) { this.front = true; await this.game.bringToFront(); if (m.to) await this.game.goto(m.url).catch(() => {}); else await this.game.evaluate(() => window.__shelfPlay.wake()); return; }
      const before = this.made; let made; this.made = new Promise(ok => { made = ok; }); await before;          // a page that is closed while it is still being made ends Playwright itself
      if (this.game) { const old = this.game; this.game = null; await old.close(); }
      this.front = true; this.live = m.id; const g = shelf.games.find(x => x.id === m.id), page = this.game = await this.context.newPage(); this.watch(page, m.id);
      if (g) { await page.route(SITE + '/**', route => { const f = pack(g), name = find(f, new URL(route.request().url()).pathname); return name ? route.fulfill({ status: 200, body: f.get(name)(), contentType: typeOf(name) + '; charset=' + (m.cs || 'utf-8') }) : route.fulfill({ status: 404, body: '' }); }); }
      await page.exposeFunction('__toApp', text => this.hear(JSON.parse(text), page));
      // The real apps do this in their web engine and in the gate.
      if (!g) await page.route(() => true, route => {
        const r = route.request(), url = r.url(), nav = r.isNavigationRequest(), main = nav && r.frame() === page.mainFrame(), why = this.stops(new URL(url).hostname, nav);
        if (!why || nav && !main && !this.gate) return route.fallback();
        if (!main) { this.stopped[why] = (this.stopped[why] || 0) + 1; return nav ? route.fulfill({ status: 200, contentType: 'text/html', body: `<!DOCTYPE html><html data-shelf="${why}">` }) : route.abort('failed'); }
        this.blocked = url; const gone = page.url() === 'about:blank'; route.abort('aborted'); this.say({ ev: 'blocked', id: m.id, url, why, gone });
        return gone ? this.leave(false, '') : page.evaluate(([u, w]) => { window.__shelfPlay.blocked(u, w); }, [url, why]);
      });
      if (!g && this.gate) page.on('load', async () => { const title = await page.title().catch(() => ''); if (/^http/.test(page.url())) this.say({ ev: 'went', id: m.id, url: page.url(), title }); });
      await page.addInitScript(() => { window.ipc = { postMessage: t => window.__toApp(t) }; });
      await page.addInitScript(`self.__shelfCfg=${JSON.stringify(m.cfg)};\n` + LAYER);
      made(); await page.goto(g ? `${SITE}/${m.p}` : m.url).catch(() => this.live === m.id && this.say({ ev: 'back', id: m.id, live: false, why: 'web' })); return;
    }
    // Other apps. Android's own screens for the parents say yes at once.
    if (m.cmd === 'apps') return this.say({ ev: 'installed', list: this.installed });
    if (m.cmd === 'app') { if (!this.installed.some(a => a.p === m.p)) return this.say({ ev: 'noapp', p: m.p, gone: true }); this.outside = m.p; return; }
    if (m.cmd === 'page' && m.name === 'seen') return hold({ seen: true });
    if (m.cmd === 'page' && m.name === 'notes') return hold({ notes: true });
    if (m.cmd === 'front' && this.outside) { this.outside = ''; return this.page.bringToFront(); }
    if (m.cmd === 'leave' || m.cmd === 'front') return this.leave(true, '');
    if (m.cmd === 'pref') return this.say({ ev: 'pref', key: m.key, value: m.value });
    if (m.cmd === 'tip') return this.game && this.game.evaluate(t => window.__shelfPlay.tip(t), m.text);
    const why = url => this.stops(new URL(url).hostname, true);
    if (m.cmd === 'ask') { const url = m.here ? this.game.url() : this.blocked; await this.leave(true, ''); return this.say({ ev: 'ask', id: this.live, url, why: why(url) }); }
    if (m.cmd === 'frame') return this.say({ ev: 'blocked', id: this.live, url: m.url, why: why(m.url), part: true });
    if (m.cmd === 'check') return this.say({ ev: 'checked', url: m.url, why: this.about(new URL(m.url).hostname.replace(/^www\./, '')) });
    if (m.cmd === 'safety') return this.say({ ev: 'safety', ...this.device });
    if (m.cmd === 'about') return this.say({ ev: 'about', id: this.live, title: m.title, pic: m.pic });
  }
  async leave(live, why) {
    this.front = false; const id = this.live, game = this.game; if (!live) this.live = this.game = null;
    if (game && live) await game.evaluate(() => { window.__shelfPlay.sleep(); }).catch(() => {}); await this.page.bringToFront(); if (game && !live) { await this.made; await game.close().catch(() => {}); }
    return this.say({ ev: 'back', id, live, why });
  }
  /** A parent holds a volume button and enters the PIN on the number pad of the app itself. In the trial, that is all. */
  async tries() { if (!this.trying) return; this.trying = false; await this.say({ ev: 'tried' }); if (this.hold) { this.hold.tried = 1; await this.say({ ev: 'hold', ...this.hold }); } }
  /** Some time goes by, as the real apps report it. "now" is a time of the day, like '2026-03-02T19:30', or left out. */
  async pass(minutes, now) { if (Object.keys(this.stopped).length) await this.say({ ev: 'stopped', n: this.stopped }); this.stopped = {}; for (let left = minutes * 60000; left > 0; left -= 60000) await this.say({ ev: 'tick', ms: Math.min(60000, left), id: this.outside ? 'app:' + this.outside : this.front ? this.live : '', ...(now ? { now: +new Date(now) + minutes * 60000 - left + 60000 } : {}) }); }
}

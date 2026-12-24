// A stand-in for the real app, for tests in Chromium: it serves the finished packs (work/pages/packs) at the real
// addresses, puts the play layer in front of every game and answers the same messages as the Android and desktop apps.
import { readFileSync, existsSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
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
export const config = (game, more = {}) => `self.__shelfCfg=${JSON.stringify({ name: game.n, kind: 'android', keys: game.k || [], move: game.mv || 0, pad: !!game.pad, own: true, ...more })};\n`;
export const address = game => `${SITE}/${game.p}`;

/** A stand-in app around the library screen. It keeps its state in memory, like the real ones keep it on disk. */
export class FakeApp {
  constructor(context, options = {}) { Object.assign(this, { context, have: {}, lib: null, last: null, log: [], live: null, game: null, net: true, slow: 0, kind: 'android', hz: 120, list: shelf, errors: [] }, options); }
  async start() {
    await this.context.route(APP + '/**', route => this.serve(route));
    this.page = await this.context.newPage(); this.watch(this.page, 'library');
    await this.page.exposeFunction('__toApp', text => this.hear(JSON.parse(text), this.page));
    await this.page.addInitScript(() => { window.ipc = { postMessage: t => window.__toApp(t) }; });
    await this.page.goto(APP + '/shelf.html'); await this.page.waitForFunction(s => document.querySelector(s), this.first || '.card,.note'); return this.page;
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
      if (path.startsWith('pack/')) { const [, id, ...rest] = path.split('/'), g = shelf.games.find(x => x.id === id), f = this.have[id] && pack(g).get(rest.join('/')); return f ? send(f(), path) : route.fulfill({ status: 404, body: '' }); }
      return send(readFileSync(new URL('browser/shelf/' + (path || 'shelf.html'), root)), path);
    } catch (_) { return route.fulfill({ status: 404, body: '' }); }
  }
  async hear(m, from) {
    this.log.push(m); const wait = ms => new Promise(r => setTimeout(r, ms));
    if (m.cmd === 'hello') return this.say({ ev: 'state', kind: this.kind, ver: '1.0', code: 1, needs: 1, engine: 'Chromium test', hz: this.hz, app: '', have: { ...this.have }, lib: this.lib, live: this.live });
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
      if (this.game && this.live === m.id && !m.fresh) { await this.game.bringToFront(); await this.game.evaluate(() => window.__shelfPlay.wake()); return; }
      if (this.game) await this.game.close();
      this.live = m.id; const g = shelf.games.find(x => x.id === m.id), page = this.game = await this.context.newPage(); this.watch(page, m.id);
      if (g) { await page.route(SITE + '/**', route => { const f = pack(g), name = find(f, new URL(route.request().url()).pathname); return name ? route.fulfill({ status: 200, body: f.get(name)(), contentType: typeOf(name) + '; charset=' + (m.cs || 'utf-8') }) : route.fulfill({ status: 404, body: '' }); }); }
      await page.exposeFunction('__toApp', text => this.hear(JSON.parse(text), page));
      await page.addInitScript(() => { window.ipc = { postMessage: t => window.__toApp(t) }; });
      await page.addInitScript(`self.__shelfCfg=${JSON.stringify(m.cfg)};\n` + LAYER);
      await page.goto(g ? `${SITE}/${m.p}` : m.url).catch(() => this.say({ ev: 'back', id: m.id, live: false, why: 'web' })); return;
    }
    if (m.cmd === 'leave') { await this.page.bringToFront(); return this.say({ ev: 'back', id: this.live, live: true }); }
    if (m.cmd === 'pref') return this.say({ ev: 'pref', key: m.key, value: m.value });
  }
}

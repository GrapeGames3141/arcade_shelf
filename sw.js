// The Arcade Shelf service worker: makes the site playable offline.
//
// * Every same-origin page and file a visitor loads is kept in the cache (network first, so updates show at once), and
//   served from the cache when the network is down.
// * When the site is installed (or the player asks), the whole shelf is downloaded: every file listed in MANIFEST.
//   tools/build-pages.py writes that list, with a short content hash per file, into the packaged copy of this file, so
//   each later deploy changes this script, the browser installs the new version, and only files whose hash changed are
//   downloaded again.
// * The host serves pages without ".html" (it redirects /game/game.html to /game/game), so cache keys use that form.
//
// The source copy has an empty manifest; runtime caching still works when it is served locally.
const MANIFEST = /*OFFLINE-MANIFEST*/{"version": "dev", "files": [], "external": []}/*END-OFFLINE-MANIFEST*/;
const CACHE = 'arcade-shelf-files';
const STATE_URL = '/__arcade-offline-state';
const CORE = ['', 'index.html', 'arcade.css', 'arcade.js', 'site.webmanifest', 'favicon.svg', 'icon-192.png', 'icon-512.png'];
const EXTERNAL_HOSTS = new Set(['fonts.googleapis.com', 'fonts.gstatic.com', 'cdnjs.cloudflare.com', 'cdn.tailwindcss.com', 'cdn.jsdelivr.net', 'unpkg.com']);
const BASE = new URL('./', self.location.href);

// "/a/b.html" and "/a/b" are the same page; "/a/index.html" is "/a/"; the query string never matters for the cache.
function cacheKey(url) {
  const u = new URL(url, BASE);
  if (u.origin !== BASE.origin) return u.href;
  let p = u.pathname;
  if (p.endsWith('/index.html')) p = p.slice(0, -10);
  else if (p.endsWith('.html')) p = p.slice(0, -5);
  return u.origin + p;
}
// a stored copy is a plain 200 response, never a redirect, so it can answer any request for the page
async function storable(res) {
  const headers = new Headers();
  for (const h of ['content-type', 'last-modified', 'etag']) if (res.headers.get(h)) headers.set(h, res.headers.get(h));
  return new Response(await res.blob(), { status: 200, statusText: 'OK', headers });
}

// ---------- state: whether the full shelf is wanted, and the hash of each file downloaded for it ----------
async function readState() {
  try { const r = await (await caches.open(CACHE)).match(STATE_URL); if (r) return await r.json(); } catch (e) { }
  return { pack: false, hashes: {} };
}
async function writeState(st) {
  await (await caches.open(CACHE)).put(STATE_URL, new Response(JSON.stringify(st), { headers: { 'content-type': 'application/json' } }));
}

// ---------- progress reporting to every open page ----------
let progress = { running: false, done: 0, total: 0, bytes: 0, totalBytes: 0, failed: 0 };
async function broadcast(extra) {
  const st = await readState();
  const msg = Object.assign({ type: 'arcade-offline', pack: st.pack, version: MANIFEST.version, files: MANIFEST.files.length }, progress, extra || {});
  msg.ready = st.pack && !progress.running && MANIFEST.files.length > 0 && MANIFEST.files.every(f => st.hashes[f.p] === f.h);
  for (const c of await self.clients.matchAll({ includeUncontrolled: true })) c.postMessage(msg);
}

// ---------- download the whole shelf (only what changed since last time) ----------
let syncing = null;
function sync() { if (!syncing) syncing = doSync().finally(() => { syncing = null; }); return syncing; }
async function doSync() {
  const st = await readState();
  if (!st.pack || !MANIFEST.files.length) return broadcast();
  const cache = await caches.open(CACHE);
  const todo = MANIFEST.files.filter(f => st.hashes[f.p] !== f.h);
  const ext = [];
  for (const url of MANIFEST.external || []) if (!(await cache.match(url))) ext.push(url);
  if (!todo.length && !ext.length) return broadcast();   // already up to date: nothing to show
  progress = { running: true, done: 0, total: todo.length, bytes: 0, totalBytes: todo.reduce((a, f) => a + f.s, 0), failed: 0 };
  await broadcast();
  let next = 0, sinceSave = 0, lastNote = 0;
  async function worker() {
    while (next < todo.length) {
      const f = todo[next++];
      try {
        const res = await fetch(new URL(f.p, BASE), { cache: 'no-cache' });
        if (!res.ok) throw new Error(res.status);
        await cache.put(cacheKey(new URL(f.p, BASE)), await storable(res));
        st.hashes[f.p] = f.h;
        if (++sinceSave >= 12) { sinceSave = 0; await writeState(st); }
      } catch (e) { progress.failed++; }
      progress.done++; progress.bytes += f.s;
      if (Date.now() - lastNote > 250) { lastNote = Date.now(); broadcast(); }
    }
  }
  await Promise.all([worker(), worker(), worker(), worker()]);
  // files that left the shelf are dropped
  const wanted = new Set(MANIFEST.files.map(f => f.p));
  for (const p of Object.keys(st.hashes)) if (!wanted.has(p)) { delete st.hashes[p]; await cache.delete(cacheKey(new URL(p, BASE))); }
  await writeState(st);
  // fonts and library scripts some games load from CDNs; a stylesheet also brings the font files it names
  for (const url of ext) {
    try {
      const res = await fetch(url, { mode: 'cors' });
      if (!res.ok) continue;
      if (/text\/css/.test(res.headers.get('content-type') || '')) {
        const css = await res.clone().text();
        for (const m of css.matchAll(/url\((['"]?)(https:[^'")]+)\1\)/g)) {
          try { const fr = await fetch(m[2], { mode: 'cors' }); if (fr.ok) await cache.put(m[2], fr); } catch (e) { }
        }
      }
      await cache.put(url, res);
    } catch (e) {
      try { const res = await fetch(url, { mode: 'no-cors' }); await cache.put(url, res); } catch (e2) { }
    }
  }
  progress.running = false;
  await broadcast({ finished: true });
}

// ---------- lifecycle ----------
self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await Promise.all(CORE.map(async p => {
      try { const res = await fetch(new URL(p, BASE), { cache: 'no-cache' }); if (res.ok) await cache.put(cacheKey(new URL(p, BASE)), await storable(res)); } catch (e) { }
    }));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE && k.startsWith('arcade-shelf')) await caches.delete(k);
    await self.clients.claim();
    const st = await readState();
    if (st.pack) sync();   // a new deploy: fetch whatever changed
  })());
});
self.addEventListener('message', e => {
  const d = e.data || {};
  if (d.type === 'arcade-offline-pack') {
    e.waitUntil((async () => { const st = await readState(); if (!st.pack) { st.pack = true; await writeState(st); } await sync(); })());
  } else if (d.type === 'arcade-offline-status') {
    e.waitUntil(broadcast());
  }
});

// ---------- requests ----------
const OFFLINE_PAGE = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Offline</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#151a17;color:#f2ead8;font:17px/1.5 system-ui,sans-serif;text-align:center;padding:24px;box-sizing:border-box}a{color:#e9c46a;font-weight:700}</style>
<div><h1>You're offline</h1><p>This page hasn't been saved on this device yet.<br>Connect to the internet once to play it, or open games that are already saved.</p><p><a href="${BASE.href}">Back to The Arcade Shelf</a></p></div>`;

function timeout(ms) { return new Promise(r => setTimeout(r, ms)); }
async function sameOrigin(e) {
  const req = e.request, cache = await caches.open(CACHE), key = cacheKey(req.url);
  const net = fetch(req).then(res => {
    // only whole, successful same-origin answers are kept (a redirect is handed back for the browser to follow; a 206
    // range answer for audio or video is partial), and saving never holds up the page
    if (res.status === 200 && res.type === 'basic') e.waitUntil(storable(res.clone()).then(r => cache.put(res.redirected ? cacheKey(res.url) : key, r)).catch(() => { }));
    return res;
  });
  const cached = await cache.match(key);
  if (cached) {
    // online: the fresh copy, unless the network is so slow that the saved one is better
    return Promise.race([net.catch(() => cached), timeout(req.mode === 'navigate' ? 4000 : 6000).then(() => cached)]);
  }
  try { return await net; } catch (err) {
    if (req.mode === 'navigate') return new Response(OFFLINE_PAGE, { headers: { 'content-type': 'text/html; charset=utf-8' } });
    return Response.error();
  }
}
async function external(req) {
  const cache = await caches.open(CACHE), hit = await cache.match(req.url);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok || res.type === 'opaque') cache.put(req.url, res.clone()).catch(() => { });
  return res;
}
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (u.origin === BASE.origin) {
    if (u.pathname === new URL('sw.js', BASE).pathname || u.pathname === STATE_URL) return;
    e.respondWith(sameOrigin(e));
  } else if (EXTERNAL_HOSTS.has(u.host)) {
    e.respondWith(external(req));
  }
});

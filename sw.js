// The Arcade Shelf service worker saves the small app shell and resources people
// actually visit. Existing caches are kept across updates, including older saves.
const BUILD_VERSION = /*OFFLINE-VERSION*/"dev"/*END-OFFLINE-VERSION*/;
const CACHE = 'arcade-shelf-files';
const CORE = ['', 'index.html', 'arcade.css', 'arcade.js', 'site.webmanifest', 'favicon.svg', 'icon-192.png', 'icon-512.png'];
const EXTERNAL_HOSTS = new Set(['fonts.googleapis.com', 'fonts.gstatic.com', 'cdnjs.cloudflare.com', 'cdn.tailwindcss.com', 'cdn.jsdelivr.net', 'unpkg.com']);
const BASE = new URL('./', self.location.href);

// The host redirects .html pages to extensionless URLs. Preserve the legacy keys
// so previously visited pages remain available after this worker is installed.
function cacheKey(url) {
  const u = new URL(url, BASE);
  if (u.origin !== BASE.origin) return u.href;
  let p = u.pathname;
  if (p.endsWith('/index.html')) p = p.slice(0, -10);
  else if (p.endsWith('.html')) p = p.slice(0, -5);
  return u.origin + p;
}

// A cached response is synthesized, so it must retain the origin's security
// headers. Add the site's frame and resource restrictions to older cached pages
// too, whose headers may have been stripped by an earlier worker.
function secured(res) {
  const headers = new Headers(res.headers);
  headers.delete('content-length');
  headers.delete('content-encoding');
  headers.delete('transfer-encoding');
  headers.delete('Access-Control-Allow-Origin');
  if (!/frame-ancestors\b/i.test(headers.get('Content-Security-Policy') || '')) {
    headers.append('Content-Security-Policy', "frame-ancestors 'self'");
  }
  headers.set('X-Frame-Options', 'SAMEORIGIN');
  headers.set('Cross-Origin-Resource-Policy', 'same-origin');
  return new Response(res.body, {status: res.status, statusText: res.statusText, headers});
}
async function save(url, res) {
  if (res.status !== 200 || res.type !== 'basic' || /\bno-store\b/i.test(res.headers.get('Cache-Control'))) return;
  const finalURL = new URL(res.url || url, BASE);
  if (finalURL.origin !== BASE.origin) return;
  const cache = await caches.open(CACHE);
  await cache.put(cacheKey(finalURL), secured(res));
}
async function cached(url) {
  try {
    const cache = await caches.open(CACHE);
    const response = await cache.match(cacheKey(url));
    return response ? secured(response) : null;
  } catch (_) { return null; }
}

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    await Promise.all(CORE.map(async path => {
      try {
        const url = new URL(path, BASE);
        const response = await fetch(url, {cache: 'no-cache'});
        await save(url, response);
      } catch (_) { /* A storage or network failure must not block installation. */ }
    }));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  // Do not delete older caches or touch any game storage.
  event.waitUntil(self.clients.claim());
});
self.addEventListener('message', event => {
  const data = event.data || {};
  // Stale bulk messages from old pages are deliberately ignored.
  // On a first direct visit, save only the page that sent this message; its
  // initial navigation occurred before the service worker controlled it.
  if (data.type !== 'arcade-cache-visit' || !event.source || !event.source.url) return;
  try {
    const url = new URL(data.url, BASE), source = new URL(event.source.url);
    if (url.origin !== BASE.origin || url.href !== source.href) return;
    event.waitUntil((async () => {
      try {
        const response = await fetch(url.href, {mode:'same-origin', headers:{Accept:'text/html'}});
        await save(url.href, response);
      } catch (_) { /* The live page continues to work if caching fails. */ }
    })());
  } catch (_) { /* Ignore malformed messages. */ }
});

const OFFLINE_PAGE = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Offline</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#151a17;color:#f2ead8;font:17px/1.5 system-ui,sans-serif;text-align:center;padding:24px;box-sizing:border-box}a{color:#e9c46a;font-weight:700}</style>
<div><h1>You're offline</h1><p>This page hasn't been saved on this device yet.<br>Connect to the internet once to play it, or open games that are already saved.</p><p><a href="${BASE.href}">Back to The Arcade Shelf</a></p></div>`;

function sameOrigin(event) {
  const request = event.request;
  const network = fetch(request);
  // Saving is independent of the response: quota and storage errors cannot
  // prevent a successful network load. Never store errors or partial content.
  event.waitUntil(network.then(response => save(request.url, response.clone())).catch(() => {}));
  return network.catch(async () => {
    const response = await cached(request.url);
    if (response) return response;
    if (request.mode === 'navigate') return secured(new Response(OFFLINE_PAGE, {headers: {'content-type':'text/html; charset=utf-8'}}));
    return Response.error();
  });
}
function external(event) {
  const request = event.request;
  let fromNetwork = false;
  const response = (async () => {
    try {
      const cache = await caches.open(CACHE);
      const hit = await cache.match(request.url);
      if (hit) return hit;
    } catch (_) { /* Network still works when storage is unavailable. */ }
    fromNetwork = true;
    return fetch(request);
  })();
  // A classic script or stylesheet may have an opaque response. Only persist
  // a verified, readable copy from the same allowlisted CDN in that case.
  event.waitUntil(response.then(async res => {
    if (!fromNetwork) return;
    const copy = res.type === 'opaque'
      ? await fetch(request.url, {mode: 'cors', credentials: 'omit'})
      : res.clone();
    if (copy.status !== 200 || /\bno-store\b/i.test(copy.headers.get('Cache-Control'))) return;
    const cache = await caches.open(CACHE);
    await cache.put(request.url, copy);
  }).catch(() => {}));
  return response;
}
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin === BASE.origin) {
    if (url.pathname === new URL('sw.js', BASE).pathname || url.pathname === '/__arcade-offline-state') return;
    event.respondWith(sameOrigin(event));
  } else if (EXTERNAL_HOSTS.has(url.host)) {
    event.respondWith(external(event));
  }
});

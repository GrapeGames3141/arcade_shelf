// Cloudflare Pages advanced mode. The build supplies the actual game entries.
// Only game documents use the launch policy. Keep assets and guides static.
const games = new Set(/*GAME_PATHS*/[]);
const MAX_TITLES = 24;
const encoder = new TextEncoder();

function documentRequest(request) {
  const h = request.headers;
  const dest = h.get('Sec-Fetch-Dest');
  const mode = h.get('Sec-Fetch-Mode');
  const site = h.get('Sec-Fetch-Site');
  // A link, bookmark or address-bar visit can come from any site.
  if (dest === 'document') return true;
  if (dest === 'iframe' || dest === 'frame') return site === 'same-origin';
  if (mode === 'navigate' && !dest) return true;
  if (dest && dest !== 'empty') return false;
  if (site === 'cross-site' || site === 'same-site') return false;
  const origin = h.get('Origin');
  if (origin && origin !== new URL(request.url).origin) return false;
  // Older browsers and the first-visit offline cache request HTML explicitly.
  return /\b(?:text\/html|application\/xhtml\+xml)\b/i.test(h.get('Accept') || '');
}

async function keyFor(value) {
  const bytes = await crypto.subtle.digest('SHA-256', encoder.encode(value));
  return Array.from(new Uint8Array(bytes, 0, 16), b => b.toString(16).padStart(2, '0')).join('');
}

// Best-effort burst control, local to each Cloudflare location. A cold isolate
// consults the edge cache. A bounded in-memory set covers overlapping requests
// while cache writes propagate. Never retain an IP, URL or visitor identifier.
let currentMinute = -1;
const recent = new Map();
async function cooldown(request, path, ctx) {
  const ip = request.headers.get('CF-Connecting-IP');
  if (!ip) return 0;
  const now = Math.floor(Date.now() / 1000), minute = Math.floor(now / 60);
  const ttl = 60 - now % 60;
  const network = await keyFor(minute + '/' + ip);
  const game = await keyFor(network + '/' + path);
  if (minute !== currentMinute) {
    recent.clear();
    currentMinute = minute;
  }
  let seen = recent.get(network);
  if (!seen) {
    if (recent.size >= 1024) recent.delete(recent.keys().next().value);
    seen = new Set();
    recent.set(network, seen);
  }
  if (seen.has(game)) return 0;

  let cache;
  const key = new URL('/.launch-count/' + network, request.url).href;
  try {
    cache = await caches.open('arcade-launches-v1');
    const hit = await cache.match(key);
    if (hit) for (const id of await hit.json()) seen.add(id);
  } catch { /* The local burst check also works without the cache. */ }

  if (seen.has(game)) return 0;
  if (seen.size >= MAX_TITLES) return ttl;
  seen.add(game);
  if (cache) {
    const snapshot = new Response(JSON.stringify([...seen]), {
      headers: { 'Cache-Control': 'public, max-age=' + ttl, 'Content-Type': 'application/json' }
    });
    ctx.waitUntil(cache.put(key, snapshot).catch(() => {}));
  }
  return 0;
}

function protect(response) {
  const out = new Response(response.body, response);
  const headers = out.headers;
  headers.delete('Access-Control-Allow-Origin');
  headers.set('Cross-Origin-Resource-Policy', 'same-origin');
  headers.set('X-Frame-Options', 'SAMEORIGIN');
  if (!headers.has('Content-Security-Policy')) headers.set('Content-Security-Policy', "frame-ancestors 'self'");
  return out;
}

function refusal(seconds) {
  const message = seconds ? 'Lots of games were opened on this network. Try again in ' + seconds + ' seconds.'
    : 'Open this game directly in a browser to play.';
  const headers = new Headers({'Cache-Control':'no-store', 'Content-Type':'text/html; charset=utf-8'});
  if (seconds) headers.set('Retry-After', String(seconds));
  return protect(new Response('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<title>The Arcade Shelf</title><style>body{background:#151a17;color:#fff;font:18px/1.5 system-ui;' +
    'max-width:30em;margin:18vh auto;padding:24px}a{color:#d8f56b}</style><h1>The Arcade Shelf</h1><p>' +
    message + '</p><a href="/" target="_top">Back to the games</a>', { status: seconds ? 429 : 403, headers }));
}

// Whole games in one file, for the gaming browser (browser/README.md). It names itself in a header, which a plain
// download link or a page on another site does not. A pack that is gone must read as gone, never as the lobby.
async function pack(request, env, path) {
  if (request.headers.get('X-Shelf-App') !== '1') return refusal(0);
  const response = protect(await env.ASSETS.fetch(request));
  if (!response.ok || /text\/html/i.test(response.headers.get('Content-Type') || '')) {
    return protect(new Response('', { status: 404, headers: { 'Cache-Control': 'no-store' } }));
  }
  response.headers.set('Cache-Control', path.endsWith('.zip') ? 'public, max-age=31536000, immutable' : 'no-cache');
  return response;
}

export default {
  async fetch(request, env, ctx) {
    let path;
    try {
      path = decodeURIComponent(new URL(request.url).pathname).replace(/\/+$/, '').replace(/\.html$/, '');
    } catch { return env.ASSETS.fetch(request); }
    if (path.startsWith('/packs/')) return pack(request, env, path);
    if (!games.has(path)) return env.ASSETS.fetch(request);
    if (request.method === 'GET' && !request.cf?.botManagement?.verifiedBot) {
      if (!documentRequest(request)) return refusal(0);
      // A failed counter must never stop a real navigation.
      const wait = await cooldown(request, path, ctx).catch(() => 0);
      if (wait) return refusal(wait);
    }
    // Stream the unmodified body, including the byte-exact experiments.
    return protect(await env.ASSETS.fetch(request));
  }
};

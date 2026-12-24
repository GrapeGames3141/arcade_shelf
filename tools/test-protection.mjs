// Run after tools/build-pages.py. All requests here use a local, fake origin.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext, Script } from 'node:vm';

const read = path => readFileSync(new URL('../work/pages/' + path, import.meta.url));
const origin = 'https://shelf.example';
const games = [...read('index.html').toString().matchAll(/<a class="play-link"[^>]* href="([^"]+)"/g)]
  .map(m => new URL(m[1], origin)).filter(u => u.origin === origin).map(u => u.pathname);
const worker = read('_worker.js').toString();
const edge = (await import('data:text/javascript;base64,' + Buffer.from(worker).toString('base64'))).default;
const routes = JSON.parse(read('_routes.json'));
const match = (rules, path) => rules.some(r => r.endsWith('*') ? path.startsWith(r.slice(0, -1)) : path === r);
const short = path => path.replace(/\.html$/, '');
const navigation = {'Sec-Fetch-Dest':'document', 'Sec-Fetch-Mode':'navigate', 'Sec-Fetch-Site':'cross-site'};
function fakeCache() {
  const entries = new Map();
  const cache = { match:async k => entries.get(k)?.clone(), put:async (k,v) => entries.set(k,v.clone()) };
  return { entries, open:async () => cache };
}
const counts = fakeCache();
globalThis.caches = counts;
async function visit(path, headers = {}, body = 'game', type = '', status = 200) {
  const tasks = [];
  const response = await edge.fetch(new Request(origin + path, {headers}), {ASSETS: {
    fetch:async () => new Response(body, {status, headers:{'Access-Control-Allow-Origin':'*', ...(type ? {'Content-Type':type} : {})}})
  }}, {waitUntil:job => tasks.push(job)});
  await Promise.all(tasks);
  return response;
}

test('every local card and clean URL serves the original document and rejects raw bulk requests', async () => {
  assert.ok(games.length > 0);
  assert.ok(routes.include.length + routes.exclude.length <= 100);
  for (const file of games) {
    const body = read(decodeURIComponent(file.slice(1)));
    for (const path of [file, short(file)]) {
      assert.ok(match(routes.include,path) && !match(routes.exclude,path), path);
      const response = await visit(path + '?level=2', navigation, body);
      assert.equal(response.status, 200, file);
      assert.equal(response.headers.get('access-control-allow-origin'), null);
      assert.equal(response.headers.get('cross-origin-resource-policy'), 'same-origin');
      assert.match(response.headers.get('content-security-policy'), /frame-ancestors 'self'/);
      assert.deepEqual(Buffer.from(await response.arrayBuffer()), body);
      assert.equal((await visit(path, {Accept:'*/*'})).status, 403, path);
    }
    if (file.endsWith('/fable.html') || file.endsWith('/aurora-slipway.html')) continue;
    const html = body.toString();
    const script = id => html.match(new RegExp('<script id="' + id + '">([\\s\\S]*?)</script>'))[1];
    const window = {};
    window.top = window.self = window;
    const document = {documentElement:{}};
    const run = hostname => runInNewContext(script('asg'), {window,document,location:{hostname,pathname:file}});
    run('thearcadeshelf.com');
    assert.ok(window.__shelf?.includes('ArcadeShelfWM'));
    assert.equal(document.documentElement.innerHTML, undefined);
    run('unrelated.example');
    assert.match(document.documentElement.innerHTML, /thearcadeshelf\.com/);
    new Script(script('arcade-offline'));
    assert.ok(!html.includes('arcade-offline-pack'));
  }
});

test('direct links, same-origin offline registration and runtime resources stay accessible', async () => {
  const path = games[0];
  for (const h of [{Accept:'text/html'}, {'Sec-Fetch-Mode':'navigate'}, {'Sec-Fetch-Dest':'empty',
    'Sec-Fetch-Site':'same-origin', Accept:'text/html'}, {'Sec-Fetch-Dest':'iframe','Sec-Fetch-Site':'same-origin'}]) {
    assert.equal((await visit(path,h)).status,200);
  }
  for (const dest of ['script','iframe','empty','object']) {
    const response = await visit(path, {'Sec-Fetch-Dest':dest, 'Sec-Fetch-Site':'cross-site', Accept:'text/html'});
    assert.equal(response.status,403);
    assert.equal(response.headers.get('cache-control'),'no-store');
  }
  for (const asset of ['/','/guides.html','/sw.js','/kindred-crossing/art/water.png','/ridiculous-wars/js/main.js']) {
    assert.equal((await visit(asset)).status,200);
  }
});

test('game packs are for the gaming browser, are kept for good, and are never mistaken for a page', async () => {
  const app = {'X-Shelf-App':'1'}, zip = '/packs/hooked-0123456789abcdef.zip';
  assert.ok(match(routes.include,zip) && !match(routes.exclude,zip));
  for (const headers of [{}, navigation, {Accept:'text/html'}, {'Sec-Fetch-Site':'same-origin'}]) {
    assert.equal((await visit(zip,headers,'PK','application/zip')).status,403);
    assert.equal((await visit('/packs/shelf.json',headers,'{}','application/json')).status,403);
  }
  const response = await visit(zip,app,'PK','application/zip');
  assert.equal(response.status,200);
  assert.equal(await response.text(),'PK');
  assert.match(response.headers.get('cache-control'),/immutable/);
  assert.equal(response.headers.get('access-control-allow-origin'),null);
  assert.equal((await visit('/packs/shelf.json',app,'{}','application/json')).headers.get('cache-control'),'no-cache');
  assert.equal((await visit(zip,app,'<!doctype html>','text/html; charset=utf-8')).status,404);
  assert.equal((await visit(zip,app,'',''  ,404)).status,404);
  assert.match(read('robots.txt').toString(),/User-agent: \*\r?\nAllow: \/\r?\nDisallow: \/packs\//);
});

test('bursts slow down, replays, separate networks and the next minute still work', async () => {
  const headers = {...navigation,'CF-Connecting-IP':'192.0.2.1'};
  const now = Date.now;
  try {
    Date.now = () => 600001;
    const result = await Promise.all(games.slice(0,30).map(path => visit(path,headers)));
    const ok = result.findIndex(r => r.status===200), slow = result.findIndex(r => r.status===429);
    assert.equal(result.filter(r => r.status===200).length,24);
    assert.equal(result[slow].headers.get('cache-control'),'no-store');
    assert.ok(Number(result[slow].headers.get('retry-after')) <= 60);
    assert.equal((await visit(short(games[ok])+'?retry',headers)).status,200);
    assert.equal((await visit(games[slow],{...headers,'CF-Connecting-IP':'192.0.2.2'})).status,200);
    for (const [k,v] of counts.entries) {
      assert.ok(!k.includes('192.0.2.'));
      assert.ok((await v.json()).every(id => /^[0-9a-f]{32}$/.test(id)));
    }
    Date.now = () => 660001;
    assert.equal((await visit(games[slow],headers)).status,200);
  } finally { Date.now = now; }
});

test('the offline worker installs only the shell, ignores old pack requests and preserves saved games', async () => {
  const handlers = {}, requests = [], store = fakeCache();
  let offline = false, status = 200;
  const self = { location:{href:origin + '/sw.js'}, addEventListener:(k,f)=>handlers[k]=f,
    skipWaiting:async()=>{}, clients:{claim:async()=>{}} };
  const fetch = async (req,options) => {
    if (offline) throw Error('offline');
    const url = String(req.url || req);
    requests.push({url,options});
    const r = new Response('online',{status});
    Object.defineProperties(r,{type:{value:'basic'},url:{value:url},clone:{value:()=>r}});
    return r;
  };
  runInNewContext(read('sw.js').toString(),{self,fetch,caches:store,URL,Headers,Response,setTimeout,clearTimeout});
  async function send(type, init={}) {
    let pending = [], response;
    handlers[type]({...init,waitUntil:p=>pending.push(p),respondWith:p=>response=p});
    await Promise.all(pending);
    return response;
  }
  const saved = origin+short(games[0]);
  store.entries.set(saved,new Response('legacy',{headers:{'Access-Control-Allow-Origin':'*'}}));
  await send('install'); await send('activate');
  const installed = requests.length;
  assert.ok(installed > 0 && installed <= 8 && requests.every(r=>!new URL(r.url).pathname.slice(1).includes('/')));
  const source = {url:origin+short(games[1])};
  for (const data of [{type:'arcade-offline-pack'}, {type:'arcade-cache-visit',url:saved}]) {
    await send('message',{source,data});
  }
  assert.equal(requests.length,installed);
  await send('message',{source,data:{type:'arcade-cache-visit',url:source.url}});
  assert.equal(requests.length,installed+1);
  assert.equal(requests.at(-1).url,source.url);
  assert.equal(requests.at(-1).options.headers.Accept,'text/html');
  const get = url => send('fetch',{request:{method:'GET',mode:'navigate',url}});
  status = 429;
  assert.equal((await get(saved)).status,429);
  offline = true;
  const legacy = await get(saved);
  assert.equal(await legacy.text(),'legacy');
  assert.equal(legacy.headers.get('access-control-allow-origin'),null);
  assert.equal(legacy.headers.get('x-frame-options'),'SAMEORIGIN');
  assert.equal(await (await get(source.url)).text(),'online');
  offline = false; status = 200;
  store.open = async () => { throw Error('storage disabled'); };
  assert.equal(await (await get(saved)).text(),'online');
});

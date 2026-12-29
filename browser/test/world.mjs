// A little web for the tests of the search and the gate: a search engine, a few good sites, and some that the pretend services
// (names.mjs) know as dangerous, for adults or as advertisements. All of them are on one port of this computer, and the services say so.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { connect } from 'node:net';
import { names } from './names.mjs';
import { painted } from './png.mjs';

/** Who knows what: "a" is like Cloudflare, "b" like AdGuard, "c" like Quad9. The last three are the ones that the page "Safety check" tries. */
const KNOWN = { 'evil.example': { bad: 'a' }, 'sly.example': { bad: 'c' }, 'grown.example': { adult: 'b' }, 'ads.example': { ad: 'b' }, 'malware.testcategory.com': { bad: 'ac' }, 'nudity.testcategory.com': { adult: 'ab' }, 'pagead2.googlesyndication.com': { ad: 'b' } };
/** The links on the page of the search engine that lead nowhere for kids, and what the notice says. A parent is only kept from the first four. */
export const STAYS = { evil: 'This site is dangerous', sly: 'This site is dangerous', turn: 'This site is dangerous', form: 'This site is dangerous', grown: 'Not for children', ads: 'That was an advertisement', tiktok: 'Social media is closed', youtube: 'Videos are closed', croxyproxy: 'This page hides where it leads' };

/** The other search engines for kids, and where they may lead. What their pages say decides, if they do not take the computer of the test for a robot. */
export const OTHERS = { DuckDuckGo: /^https:\/\/noai\.duckduckgo\.com\//, Google: /^https:\/\/www\.google\.com\//, Bing: /^https:\/\/www\.bing\.com\// };
/** Does this computer itself reach such an engine, where the gate leads (SAFE in web.js)? One machine of GitHub in many gets no answer there. Then the app cannot get one either, and that is no fault of it. */
export const answers = name => new Promise(done => { const s = connect({ host: { DuckDuckGo: 'safe.duckduckgo.com', Google: 'forcesafesearch.google.com', Bing: 'strict.bing.com' }[name], port: 443, timeout: 12000 }), over = yes => { s.destroy(); done(yes); }; s.on('connect', () => over(true)); s.on('timeout', () => over(false)); s.on('error', () => over(false)); });
/** For such a page: is this a search, how safe is it, and what on it comes from an AI? */
export const reads = `(()=>{const t=document.body?document.body.innerText:'',all=r=>[...new Set((t.match(r)||[]).map(x=>x.trim().toLowerCase()))].join(', ');return {robot:/unusual traffic|captcha|not a robot|are you human|solve the challenge|one last step/i.test(t)||/\\/sorry\\//.test(location.pathname),found:/volcan/i.test(t),safe:all(/safe ?search:? ?\\w+/gi),ai:all(/search assist|duck\\.ai|ai overview|ai mode|copilot( search)?/gi),leads:[...new Set([...document.querySelectorAll('a[href]')].filter(a=>/\\bAI\\b|copilot|duck\\.ai/i.test(a.innerText+' '+a.href)).map(a=>a.href.replace(/([?&]\\w+=[^&]{24})[^&]+/g,'$1…')))].slice(0,4),words:t.length}})()`;

/** For the page of a website: somebody signs in there, the way a website remembers it, and who it is that is signed in. */
export const signIn = who => `(document.cookie='who=${who};max-age=9999',localStorage.who='${who}',1)`, signedIn = `[(document.cookie.match(/who=(\\w+)/)||[])[1],localStorage.who].map(w=>w||'nobody').join(' ')`;
/** Things on a page that kids could touch: a field for files, a button that opens one that is on no page, one that wants the clipboard ("got" is what the page got), and one that calls another program ("next") from a part of the page. */
export const TRAPS = `(()=>{window.got=[];const p=document.createElement('p'),put=(id,tag,text,on)=>{const e=document.createElement(tag);e.id=id;e.textContent=text;e.style.cssText='font:inherit;margin:4px';if(on)e.onclick=on;p.append(e);return e};put('photo','input','').type='file';
  put('send','button','Send a photo',()=>{const f=document.createElement('input');f.type='file';f.click()});
  put('robot','button','I am no robot',()=>{const f=document.querySelector('#nick')||document.body.appendChild(document.createElement('input')),was=f.value;f.value='run evil';f.select();const go=(name,does)=>{if(does)does().then(()=>got.push(name),e=>got.push(name+' no'));else got.push(name+' no')},c=navigator.clipboard;
    got.push(document.execCommand('copy')?'copy':'copy no');f.value='';got.push(document.execCommand('paste')&&f.value?'paste':'paste no');f.value=was;go('write',c&&(()=>c.writeText('run evil')));go('read',c&&(()=>c.readText()))});
  put('out','button','More',()=>{const f=document.createElement('iframe');f.width=f.height=20;f.src=window.next;p.append(f)});document.body.prepend(p);scrollTo(0,0);return 1})()`;

/** The pages in here name no ground and no colour, like many simple ones. Then they have to be black on white, as in every browser, and not black on the dark ground of the app. */
export const white = async (file, page) => { const all = await page.run('innerWidth*innerHeight*devicePixelRatio**2'), n = painted(file, [255, 255, 255], 12); assert.ok(n > all * .6, `only ${Math.round(100 * n / all)} of 100 dots of a simple page are white`); };

export async function world() {
  const n = await names(name => KNOWN[name], ['127.0.0.1']), asked = [];                       // everything that was asked for, like "owls.example/page"
  const server = createServer((q, a) => {
    const host = String(q.headers.host).split(':')[0], { pathname: path, searchParams } = new URL(q.url, 'http://x'), to = (h, p = 'page') => `http://${h}:${port}/${p}`; q.resume(); if (path !== '/favicon.ico') asked.push(host + path);
    const say = (type, body, more = {}) => { a.writeHead(200, { 'content-type': type, 'cache-control': 'no-store', ...more }); a.end(body); };
    const page = (title, body) => say('text/html; charset=utf-8', `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${title}</title></head><body style="font:19px/1.4 sans-serif;margin:64px 16px 16px">${body}</body></html>`);
    if (path === '/gone') { q.socket.destroy(); return; }
    if (path === '/turn') { a.writeHead(302, { location: to('evil.example', 'turned') }); a.end(); return; }
    if (path === '/thing.apk') { say('application/vnd.android.package-archive', 'no app at all', { 'content-disposition': 'attachment; filename="thing.apk"' }); return; }
    if (path.endsWith('.png')) { say('image/svg+xml', '<svg xmlns="http://www.w3.org/2000/svg" width="60" height="60"><circle cx="30" cy="30" r="28" fill="#c33"/></svg>'); return; }
    if (path.endsWith('.js')) { say('text/javascript', `self.ran='${host}'`); return; }
    if (path === '/part' || path === '/embed/1') { page(host, `<b>${host}</b><script>parent.postMessage('${host} runs','*')</script>`); return; }
    if (host === 'find.example' && path === '/s') {
      const row = (id, h, title, p) => `<p style="margin:0 0 13px"><a id="${id}" href="${to(h, p)}" style="color:#1a56c4">${title}</a><br><small style="color:#4a7a4a">${h}</small></p>`;
      page(`${searchParams.get('q')} - Find`, `<h1 id="find" style="margin:0 0 14px;font-size:26px">Find: ${searchParams.get('q')}</h1>${row('owls', 'owls.example', 'All about owls')}${row('birds', 'birds.example', 'Birds in the garden')}${row('evil', 'evil.example', 'You have won a tablet')}${row('sly', 'sly.example', 'Free coins')}${row('grown', 'grown.example', 'Only for adults')}${row('ads', 'ads.example', 'Buy an owl')}${row('turn', 'turn.example', 'Around the corner', 'turn')}${row('tiktok', 'www.tiktok.com', 'Owls dance')}${row('youtube', 'www.youtube.com', 'Owls, the film')}${row('croxyproxy', 'www.croxyproxy.com', 'Every page in the world')}${row('file', 'birds.example', 'An app about owls', 'thing.apk')}${row('fresh', 'fresh.example', 'Brand new')}${row('gone', 'gone.example', 'It does not answer', 'gone')}<p style="margin:0 0 13px"><a id="window" target="_blank" href="${to('birds.example')}">Birds in a new window</a></p><form method="post" action="${to('evil.example', 'form')}"><button id="form" style="font:inherit">Send</button></form>`); return;
    }
    if (host === 'owls.example') {
      const bad = `//evil.example:${port}/`, part = (id, h, p) => `<iframe id="${id}" src="//${h}:${port}/${p}" width="320" height="170" style="border:1px solid #999"></iframe><br>`;
      page('All about owls', `<h1 id="owl" style="margin:0 0 8px">All about owls</h1><p>Owls fly at night, and nobody hears them.</p><p><input id="nick" placeholder="Name of your owl" style="font:inherit;width:15em"></p><p><input id="pass" type="password" placeholder="Password" style="font:inherit;width:15em"></p>
        <img src="//ads.example:${port}/ad.png" width="60" height="60"><img id="good" src="//birds.example:${port}/bird.png" width="60" height="60"><script src="${bad}script.js"></script><link rel="stylesheet" href="${bad}style.css"><link rel="preconnect" href="${bad}"><link rel="prefetch" href="${bad}prefetch">
        <script>window.told=[];addEventListener('message',e=>{if(typeof e.data==='string'&&/ runs$/.test(e.data))told.push(e.data)});const bad='http:${bad}',go=f=>{try{f()}catch(e){}};go(()=>fetch(bad+'fetch',{mode:'no-cors'}).catch(()=>{}));go(()=>navigator.sendBeacon(bad+'beacon','x'));go(()=>new WebSocket('ws:${bad}socket'));go(()=>new EventSource(bad+'events'));go(()=>new Worker(URL.createObjectURL(new Blob(['importScripts("'+bad+'worker.js")']))))</script>
        ${part('fine', 'birds.example', 'part')}${part('film', 'www.youtube.com', 'embed/1')}${part('bad', 'evil.example', 'part')}<p><a id="on" href="${to('birds.example')}">Birds in the garden</a></p>`); return;
    }
    page(host, `<h1 id="here">${host}</h1><p>A page about nothing at all.</p>`);
  }).on('upgrade', (q, s) => { asked.push(String(q.headers.host).split(':')[0] + ' upgrade'); s.destroy(); });
  await new Promise(ok => server.listen(0, '0.0.0.0', ok)); const port = server.address().port, [one, two] = n.ports;
  /**
   * For the page of the library: from now on the app asks the pretend services, and every search engine is the one of this little web. These sites have no
   * https, and they are on this computer. No page can do that, only somebody who can run code in the library itself.
   */
  const pretend = `(()=>{window.shelfTest={home:true,plain:true,ask:all=>all.map(s=>({...s,u:'http://127.0.0.1:'+(s.h2?${two}:${one})+'/'+(/adguard/.test(s.u)?'b':/quad9/.test(s.u)?'c':'a')+'/dns-query'}))};
    for(const e of Object.values(shelfWeb.ENGINES)){e.at=['find.example'];e.q='http://find.example:${port}/s?q=%s';delete e.kids}shelf.on({ev:'pref',key:'fps',value:false});return true})()`;
  /** What was asked for since the last time, without the good sites. */
  const slipped = () => asked.splice(0).filter(a => !/^(find|owls|birds|turn|fresh|gone)\.example/.test(a));
  return { asked, slipped, pretend, dead: n.dead, ports: [port, ...n.ports], url: (host, path = '') => `http://${host}:${port}/${path}`, close: () => { n.close(); server.closeAllConnections(); server.close(); } };
}

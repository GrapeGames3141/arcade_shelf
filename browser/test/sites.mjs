// A small website for the tests of kid mode. It answers on two names, so for a web engine it is two sites: "localhost", which the
// parents allow, and "127.0.0.1", which they do not. Its first page has every way to leave it: a link, a redirect, forms, a new
// window, a script, a page that moves on by itself, a part (a frame) and a page that is broken.
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';

export const PIN = '2468';
/** What the app is called, on every system. */
export const NAME = JSON.parse(readFileSync(new URL('../shelf/app.json', import.meta.url))).name;
const PIC = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAIAAACQkWg2AAAAFklEQVR42mNk+M9AEmAiTfmohlENQ0kDANNLAR/SgvEXAAAAAElFTkSuQmCC', 'base64');

export async function sites() {
  const asked = [];                                 // everything that was asked for, like "127.0.0.1 GET /part"
  const server = createServer((q, a) => {
    const host = String(q.headers.host).split(':')[0], path = q.url.split('?')[0]; asked.push(`${host} ${q.method} ${path}`);
    const page = (title, body, code = 200, more = {}) => { a.writeHead(code, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', ...more }); a.end(`<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${title}</title><link rel="icon" href="/bird.png"></head><body style="font:20px sans-serif;margin:70px 16px 16px;background:#fff">${body}</body></html>`); };
    if (path === '/bird.png') { a.writeHead(200, { 'content-type': 'image/png' }); a.end(PIC); return; }
    if (path === '/turn') { a.writeHead(302, { location: `${bad}turned` }); a.end(); return; }
    if (path === '/turnform') { q.resume(); a.writeHead(307, { location: `${bad}turnedform` }); a.end(); return; }
    if (path === '/meta') { page('Soon', `<h1 id="soon">Soon</h1><meta http-equiv="refresh" content="0;url=${bad}meta">`); return; }
    if (path === '/dead') { q.socket.destroy(); return; }
    if (path === '/slow' && !q.url.includes('now')) { setTimeout(() => { a.writeHead(302, { location: '/slow?now' }); a.end(); }, 500); return; }
    if (host !== 'localhost') { page('Somewhere else', `<h1 id="else">Somewhere else</h1><script>document.title='It runs';parent.postMessage('it runs','*')</script>`); return; }
    if (path === '/two') { page('Page two', '<h1 id="two">Page two</h1><a id="one" href="/">Page one</a>'); return; }
    if (path === '/parts') { page('Parts', `<h1 id="parts">Parts</h1><script>window.told=[];addEventListener('message',e=>told.push(e.data))</script><iframe id="bad" src="${bad}part" width="300" height="180"></iframe><iframe id="good" src="/two" width="300" height="180"></iframe><iframe id="box" sandbox src="${bad}box" width="300" height="180"></iframe>`); return; }
    if (path === '/late') { page('Late', `<h1 id="late">Late</h1><script>window.ends=[];addEventListener('load',()=>ends.push(performance.now()|0))</script><iframe src="${bad}slow" width="300" height="180"></iframe>`); return; }       // nothing on the page ends later than its forbidden part
    if (path === '/form') { page('Sent', '<h1 id="sent">Sent</h1>'); return; }
    const row = (id, html) => `<p style="margin:0 0 18px">${html.replace(/^<(\w+)/, `<$1 id="${id}" style="display:inline-block;padding:8px"`)}</p>`;
    page('Little Bird | Songs for kids', `<h1 id="one">Little Bird</h1>${row('next', '<a href="/two">Page two</a>')}${row('away', `<a href="${bad}away">Away</a>`)}${row('turn', '<a href="/turn">Around the corner</a>')}${row('window', `<a target="_blank" href="${bad}window">A window</a>`)}${row('window2', '<a target="_blank" href="/two">Page two in a window</a>')}
      <form method="post" action="${bad}form">${row('send', '<button>Send away</button>')}</form><form method="post" action="/turnform">${row('send3', '<button>Send around the corner</button>')}</form><form method="post" action="/form">${row('send2', '<button>Send</button>')}</form>${row('script', `<button onclick="location.href='${bad}script'">Script</button>`)}${row('dead', '<a href="/dead">Broken</a>')}<input id="field" value="some words"><p><select id="list" style="font-size:20px;padding:8px"><option>Red</option><option>Blue</option></select></p>`);
  });
  await new Promise(ok => server.listen(0, '0.0.0.0', ok));
  const port = server.address().port, good = `http://localhost:${port}/`, bad = `http://127.0.0.1:${port}/`;
  return { asked, port, good, bad, close: () => server.close() };
}

// Code for the page of the library: the same buttons that a parent presses.
const inSheet = code => `(()=>{const all=[...document.querySelectorAll('#sheet button,#sheet label')],b=${code};if(!b)throw new Error('not there: ${code.replace(/'/g, '')} in: '+document.querySelector('#sheet').innerText.slice(0,300));b.click();return true})()`;
/** Press the button or switch that begins with this text. */
export const press = text => inSheet(`all.find(b=>b.innerText.trim().startsWith(${JSON.stringify(text)}))`);
/** Type a PIN with the keys on the screen. */
export const pin = (digits, ok = true) => `(()=>{const keys=[...document.querySelectorAll('#sheet .pad button')];if(!keys.length)throw new Error('no keys: '+document.querySelector('#sheet').innerText.slice(0,200));for(const d of ${JSON.stringify([...digits, ...(ok ? ['OK'] : [])])}){const k=[...document.querySelectorAll('#sheet .pad button')].find(b=>b.textContent===d);if(k)k.click()}return true})()`;
export const type = text => `(()=>{const f=document.querySelector('#sheet input:not([type=checkbox],[type=radio])');f.value=${JSON.stringify(text)};return true})()`;
export const title = text => `document.querySelector('#sheet').open&&document.querySelector('#sheet h2').textContent.includes(${JSON.stringify(text)})`;

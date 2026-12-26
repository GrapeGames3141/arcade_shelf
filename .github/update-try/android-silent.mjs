// One try, no part of the rounds: a search engine that does not answer. What does the app do then, and with the next page?
import assert from 'node:assert/strict';
import { resolve4 } from 'node:dns/promises';
import { tools } from './kid.mjs';
import { pin, PIN, press as knob } from './sites.mjs';

export default async function silent(phone) {
  const { Page, sh, quiet, wait, until, shot, start, state, touch, keys, step } = phone, t = tools(phone), { run, when, sheet, kids, press, finger, saved, open, parent } = t;
  let game, t0 = Date.now(); const log = s => console.log(`     ${((Date.now() - t0) / 1000).toFixed(2)} ${s}`), short = u => String(u).slice(0, 110);
  const search = async words => {
    await run('document.querySelector("#sheet").close()').catch(() => {}); if (await run('!!document.querySelector("#clear")&&document.querySelector("#search").value')) await run('(()=>{const s=document.querySelector("#search");s.value="";s.dispatchEvent(new Event("input",{bubbles:true}))})()');
    await press('document.querySelector("#search")'); await until(keys, 'the keyboard', 40000); sh('input text ' + words.replace(/ /g, '%s')); await when(`document.querySelector('#search').value===${JSON.stringify(words)}&&!document.querySelector('#web').hidden`, 'the row for the web'); sh('input keyevent ENTER');
  };
  const shelf = () => when('!document.hidden', 'the shelf'), away = async () => { if (await run('document.hidden')) await game.run('shelfHost.postMessage(\'{"cmd":"leave"}\')'); await shelf(); await run('document.querySelector("#sheet").close()'); };
  /** Everything that the web engine says about where it goes. */
  const listen = async g => {
    g.ws.addEventListener('message', m => {
      const d = JSON.parse(m.data), p = d.params || {}; if (!d.method) return;
      if (d.method === 'Page.frameNavigated' && !p.frame.parentId) log(`at ${short(p.frame.url)} (${p.type || '?'})${p.frame.unreachableUrl ? ' FAILED ' + short(p.frame.unreachableUrl) : ''}`);
      else if (d.method === 'Page.navigatedWithinDocument') log('inside the page: ' + short(p.url));
      else if (d.method === 'Page.frameRequestedNavigation') log(`the page asks for ${short(p.url)}: ${p.reason}, ${p.disposition}`);
      else if (d.method === 'Network.requestWillBeSent' && p.type === 'Document' && p.frameId === g.main) log(`request ${p.request.method} ${short(p.request.url)}${p.redirectResponse ? ' after ' + p.redirectResponse.status : ''}`);
      else if (d.method === 'Network.loadingFailed' && p.type === 'Document') log(`request failed: ${p.errorText} ${p.canceled ? 'canceled' : ''}`);
    });
    await g.send('Page.enable'); await g.send('Network.enable'); g.main = (await g.send('Page.getFrameTree')).frameTree.frame.id; return g;
  };
  const past = async what => { const h = await game.send('Page.getNavigationHistory'); log(`${what}: ${h.entries.map((e, i) => (i === h.currentIndex ? '>>' : '') + short(e.url)).join('  |  ')}`); };
  /** What the page shows, each time it changes. */
  const watch = async ms => { for (let last, end = Date.now() + ms; Date.now() < end; await wait(120)) { const now = await game.run('[location.href.slice(0,90),document.readyState,JSON.stringify((window.__shelfPlay?__shelfPlay.state():{}).says),(document.activeElement||{}).tagName,navigator.userActivation&&navigator.userActivation.hasBeenActive].join(" · ")').catch(e => 'no answer: ' + e.message); if (now !== last) log('   shows ' + now); last = now; } };
  const real = async (words, site) => { await away(); await search(words); game = await Page.at(site); await listen(game); await game.until('document.readyState==="complete"&&!!window.__shelfPlay', String(site), 60000); await wait(2500); };
  const engine = async name => { await away(); await parent(); await finger('Websites and search'); await sheet('Websites and search'); await run(knob(name)); await until(() => saved().gate.ok.some(h => h.includes(name.toLowerCase())), 'the rules'); }, KIDDLE = /^https:\/\/(www|m)\.kiddle\.co\//;
  const link = async (id, url) => { await game.run(`(()=>{const a=document.createElement('a');a.id='${id}';a.href='${url}';a.textContent='${id}';a.style.cssText='position:fixed;left:30%;top:40%;padding:24px;background:#fff;font-size:24px;z-index:99999';document.body.append(a)})()`); await touch(`document.querySelector('#${id}')`, 'the link', game); };
  let shut = []; const cut = async on => { if (on) { const here = quiet(() => sh('ping -c1 -W3 safe.duckduckgo.com')).match(/\((\d+\.\d+\.\d+\.\d+)\)/)?.[1]; shut = [...new Set([...(await Promise.all(['safe.duckduckgo.com', 'duckduckgo.com', 'noai.duckduckgo.com'].map(h => resolve4(h).catch(() => [])))).flat(), here].filter(Boolean))]; } for (const ip of shut) sh(`iptables ${on ? '-I' : '-D'} OUTPUT -d ${ip} -j DROP`); log(`${on ? 'cut off' : 'back'}: ${shut}`); };

  await step('kid mode with the search', async () => {
    quiet(() => sh('settings put secure immersive_mode_confirmations confirmed')); start(); await open(); await run('document.querySelector("#settings").click()'); await run(knob('Parental controls')); await run(knob('Choose a PIN')); await run(pin(PIN)); await run(pin(PIN)); await sheet('Your recovery code'); await run(knob('I wrote it down')); await sheet('Parents');
    await finger('Websites and search'); await sheet('Websites and search'); await finger('Search, and open what passes'); await until(() => saved().kid.reach === 2, 'the search'); await run(knob('‹')); await sheet('Parents'); await run(knob('Games')); await sheet('Games'); await run(knob('Kids games')); await run(knob('‹')); await finger('Turn on kid mode'); await kids(true);
  });
  await step('Kiddle, and a closed page that nobody has touched', async () => { await real('volcano', KIDDLE); await past('the past'); await watch(1500); await game.run(`(location.href='https://duck.ai/',1)`); await watch(4000); await past('then'); shot('kiddle-no-touch'); return (await state(game)).says; });
  await step('Kiddle, and a closed page under a finger', async () => { await real('volcano', KIDDLE); await link('robot', 'https://duck.ai/'); await watch(4000); await past('then'); shot('kiddle-touch'); return (await state(game)).says; });
  await step('NASA, example.com, and what Google knows as dangerous', async () => { await real('spaceplace.nasa.gov', 'https://spaceplace.nasa.gov/'); await past('the past'); await game.run(`(location.href='http://example.com/',1)`); await watch(3500); await past('then'); await game.send('Page.navigate', { url: 'chrome://safe-browsing/match?type=malware' }).catch(e => log(e.message)); await watch(4000); await past('then'); shot('safe-browsing'); });
  await step('DuckDuckGo does not answer, and then a closed page that nobody has touched', async () => {
    await engine('DuckDuckGo'); await cut(true); await away(); await search('volcano'); game = await Page.at('https://'); await listen(game); log('looks for volcano'); await watch(22000); await past('then'); shot('silent'); await game.run(`(location.href='https://duck.ai/',1)`); await watch(6000); await past('then'); shot('silent-no-touch'); return (await state(game)).says;
  });
  await step('DuckDuckGo does not answer, and then a closed page under a finger', async () => {
    await away(); await search('volcano'); game = await Page.at('https://'); await listen(game); await watch(22000); await past('then'); await link('robot', 'https://duck.ai/'); await watch(5000); await past('then'); shot('silent-touch'); return (await state(game)).says;
  });
  await step('DuckDuckGo does not answer as the very first page', async () => {
    await away(); quiet(() => sh(`am force-stop ${phone.ID}`)); await wait(1500); start(); await open(); await search('volcano'); await wait(1500); shot('first-waits'); await until(async () => !await run('document.hidden'), 'the shelf again', 60000); await wait(400); shot('first-silent'); return run('document.querySelector("#toast").textContent');
  });
  await cut(false).catch(() => {});
}

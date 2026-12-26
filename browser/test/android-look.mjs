// Why did the screen show old parts when the time was up? The real way there, with the gator as a drawing (as before) and as a picture.
//   node browser/test/android.mjs app.apk look drawing|picture
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { tools } from './kid.mjs';
import { PIN, sites } from './sites.mjs';

const svg = readFileSync(new URL('../icon/gator.svg', import.meta.url), 'utf8');
const [, shade] = svg.match(/(<linearGradient[\s\S]*?<\/linearGradient>)/), rest = svg.split('</linearGradient>')[1].replace('</svg>', '');
export const drawing = more => `(()=>{document.body.insertAdjacentHTML('afterbegin',${JSON.stringify(`<svg id="parts" aria-hidden="true">${shade}<symbol id="gator" viewBox="0 0 100 100">${rest}</symbol></svg><style>#parts{position:absolute;width:0;height:0}.awake{display:var(--awake,inline)}.asleep{display:var(--asleep,none)}.mark svg{width:34px;height:34px}.sign{--awake:none;--asleep:inline}.sign svg{display:block;width:150px;height:150px}${more}</style>`)});
  const mark=document.querySelector('.mark'),turn=()=>{const i=document.querySelector('.sign img');if(i)i.replaceWith(mark.firstElementChild.cloneNode(true))};mark.innerHTML='<svg><use href="#gator"/></svg>';new MutationObserver(turn).observe(document.querySelector('#hero'),{childList:true,subtree:true});turn()})()`;

export default async function look(phone) {
  const { Page, adb, sh, quiet, wait, until, shot, steady, compare, start, stop, step, share } = phone, site = await sites(), t = tools(phone), { run, when, saved, open, file, press } = t;
  adb('reverse', `tcp:${site.port}`, `tcp:${site.port}`); quiet(() => sh('settings put secure immersive_mode_confirmations confirmed'));
  const seal = code => ({ salt: 'ab', hash: createHash('sha256').update('ab:' + code).digest('hex'), n: code.length });
  let allow;
  await step('the games', async () => { start(); await open(); await run(`shelf.on({ev:'pref',key:'fps',value:false})`); await until(() => saved().set, 'the saved settings'); allow = [...new Set(await run('[...document.querySelectorAll(".card")].map(c=>c.dataset.id)'))].slice(0, 24); });
  const trial = (label, { code = '', flags = '', left = 55 } = {}) => step(label, async () => {
    stop(); await wait(700); const s = saved(), here = join(tmpdir(), 'state.json'), day = sh('date +%Y-%m-%d');
    s.kid = { ...s.kid, on: true, allow, pin: seal(PIN), rescue: seal('123412341234'), sites: [{ h: 'localhost', n: 'Little Bird', url: site.good }], hosts: ['localhost'], time: { week: 15, end: 15, bed: false, from: 1200, to: 420, late: 0 }, more: { day: '', min: 0, until: 0 }, log: { [day]: { 'site:localhost': 15 * 60 - left } } };
    writeFileSync(here, JSON.stringify(s)); adb('push', here, '/data/local/tmp/state.json'); sh(`cat /data/local/tmp/state.json > ${file}`);
    if (flags) sh(`echo '_ ${flags} --js-flags=--expose-gc' > /data/local/tmp/webview-command-line; chmod 644 /data/local/tmp/webview-command-line`); else sh('rm -f /data/local/tmp/webview-command-line');
    start(); await open(); if (code) await run(code); await wait(1000); const on = await run('typeof gc') === 'function'; await press('document.querySelector("[data-c=site] .card")'); const game = await Page.at(site.good); await game.until('document.readyState==="complete"', 'the website'); const from = Date.now(), y = await run('scrollY');
    await when('/Time is up for today/.test(document.body.innerText)&&!document.hidden', 'the end', 90000); const hidden = Math.round((Date.now() - from) / 1000); await wait(1200); const name = label.replace(/\W+/g, '-'), now = await steady(); shot(name, now);
    const { count, box, plain } = await compare(now); shot(name + '-plain', plain); assert.equal(count > 200, share === 'drawing', `${count} pixels at ${box}`); return `${count > 200 ? 'OLD PARTS' : 'whole'}, ${count} pixels${count ? ' at ' + box : ''}. Behind the website for ${hidden} s, scrolled to ${y}, switches ${on ? 'on' : 'off'}, page ${await run('[innerHeight,devicePixelRatio,screen.height].join(" ")')}`;
  });
  if (share === 'drawing') for (const n of [1, 2]) await trial('drawing ' + n, { code: drawing(''), left: 22 });
  if (share === 'picture') for (const n of [1, 2]) await trial('picture ' + n, { left: 22 });
}

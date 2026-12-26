// Does the screen show the page as it is now? A web engine can leave old parts standing, and no script notices.
//   node browser/test/android.mjs app.apk look
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { tools } from './kid.mjs';
import { PIN, sites } from './sites.mjs';

export default async function look(phone) {
  const { Page, adb, sh, quiet, wait, until, shot, steady, fresh, changed, start, stop, step } = phone, site = await sites(), t = tools(phone), { run, when, saved, open, file } = t;
  adb('reverse', `tcp:${site.port}`, `tcp:${site.port}`); quiet(() => sh('settings put secure immersive_mode_confirmations confirmed'));
  const seal = code => ({ salt: 'ab', hash: createHash('sha256').update('ab:' + code).digest('hex'), n: code.length }), minute = (d => d.getHours() * 60 + d.getMinutes())(new Date(sh('date +%Y-%m-%dT%H:%M:%S')));
  console.log('     ' + quiet(() => sh('dumpsys SurfaceFlinger | grep -m1 GLES:')).trim().slice(0, 200) + ' · ' + [...new Set(quiet(() => sh('dumpsys SurfaceFlinger')).match(/GL_\w*multisampl\w*/gi) || [])].join(' '));
  // The bedtime begins in six hours. The test sets the clock of the shelf seven hours ahead, and back again.
  await step('kid mode, without a finger', async () => {
    start(); await open(); await run(`shelf.on({ev:'pref',key:'fps',value:false})`); await until(() => saved().set, 'the saved settings'); const allow = [...new Set(await run('[...document.querySelectorAll(".card")].map(c=>c.dataset.id)'))].slice(0, 24); stop(); await wait(700); const s = saved(), here = join(tmpdir(), 'state.json');
    Object.assign(s.kid ||= {}, { on: true, allow, pin: seal(PIN), rescue: seal('123412341234'), sites: [{ h: 'localhost', n: 'Little Bird', url: site.good }], hosts: ['localhost'], time: { week: 0, end: 0, bed: true, from: (minute + 360) % 1440, to: (minute + 480) % 1440, late: 0 } });
    writeFileSync(here, JSON.stringify(s)); adb('push', here, '/data/local/tmp/state.json'); sh(`cat /data/local/tmp/state.json > ${file}`);
  });
  const GATOR = `(async()=>{const t='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="450" height="450">'+document.querySelector('#skin').outerHTML+document.querySelector('#gator').innerHTML.replace('class="asleep"','style="display:none"')+'</svg>',i=new Image();i.src='data:image/svg+xml,'+encodeURIComponent(t);await i.decode();const c=document.createElement('canvas');c.width=c.height=450;c.getContext('2d').drawImage(i,0,0);document.querySelector('.mark svg').innerHTML='<image width="100%" height="100%" href="'+c.toDataURL()+'"/>'})()`;
  const begin = async (flags = '') => {
    stop(); await wait(700); if (flags) { sh(`echo '_ ${flags} --js-flags=--expose-gc' > /data/local/tmp/webview-command-line; chmod 644 /data/local/tmp/webview-command-line`); } else sh('rm -f /data/local/tmp/webview-command-line');
    start(); await open(); await when('!!document.querySelector("[data-c=site] .card")', 'the shelf'); await run(`(()=>{const real=shelf.on;shelf.on=m=>m.ev==='tick'&&!m.mine||real(m);document.head.append(Object.assign(document.createElement('style'),{id:'probe'}))})()`); return `the switches are ${await run('typeof gc') === 'function' ? 'on' : 'off'}`;
  };
  const tick = (id, hours) => run(`shelf.on({ev:'tick',mine:1,ms:0,id:'${id}',now:Date.now()+${hours * 3600e3}})`);
  const trial = async (label, { css = '', y = 219, web = true, times = 3 } = {}) => {
    const say = [];
    for (let i = 0; i < times; i++) {
      await tick('', 0); await when('!!document.querySelector("[data-c=site] .card")', 'the shelf'); await run(`(document.querySelector('#probe').textContent=${JSON.stringify(css)},scrollTo(0,${y}))`); await wait(500);
      if (web) { await run('document.querySelector("[data-c=site] .card").click()'); await until(() => run('document.hidden'), 'the website'); await wait(1300); }
      await tick(web ? 'site:localhost' : '', 7); await when('!document.hidden&&!!document.querySelector(".stop")', 'the end'); await wait(700);
      const now = await steady(), anew = await fresh(), { count, box } = await changed(now, anew); say.push(count ? `${count} at ${box}` : 'whole'); if (count && i === 0) { const name = label.replace(/\W+/g, '-'); shot(name, now); shot(name + '-anew', anew); }
    }
    console.log(`     ${label}: ${say.join(' | ')}`); return say.filter(s => s !== 'whole').length;
  };
  await step('as it is', async () => {
    await begin(); await trial('a website, scrolled down'); await trial('a website, at the top', { y: 0, times: 2 }); await trial('no website, scrolled down', { web: false, times: 2 }); await trial('no website, at the top', { web: false, y: 0, times: 2 });
  });
  await step('smaller, or without it', async () => {
    await trial('140 px', { css: '.sign svg{width:140px;height:140px}', times: 2 }); await trial('100 px', { css: '.sign svg{width:100px;height:100px}' }); await trial('200 px', { css: '.sign svg{width:200px;height:200px}', times: 2 }); await trial('no gator', { css: '.sign svg{display:none}', times: 2 }); await trial('no hourglass', { css: '.sign i{display:none}', times: 2 });
  });
  await step('a picture of the gator', async () => { await run(GATOR); await trial('as a picture', { times: 4 }); await trial('as a picture, 200 px', { css: '.sign svg{width:200px;height:200px}', times: 2 }); });
  await step('without repainting parts of a tile', async () => { const say = await begin('--disable-partial-raster'); await trial('whole tiles'); return say; });
  await step('without the special smoothing', async () => { const say = await begin('--disable-features=UseDMSAAForTiles'); await trial('no smoothing'); return say; });
}

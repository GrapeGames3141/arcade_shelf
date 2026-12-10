// Headless checks for Beat Feet: every chart is playable with two thumbs, judging behaves, and a real autoplay run clears a track.
// Usage (repo root): NODE_PATH=$(npm root -g) node beatfeet/test/check.js [shot-folder]   (needs a server on BV_PORT, default 8790)
const { chromium } = require('playwright');
const PORT = process.env.BV_PORT || 8790, OUT = process.argv[2] || '/tmp';
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), errs = [];
  const pg = await b.newPage({ viewport: { width: 390, height: 844 } });
  pg.on('pageerror', e => errs.push(String(e))); pg.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await pg.goto(`http://127.0.0.1:${PORT}/beatfeet/beatfeet.html?test`);
  const charts = await pg.evaluate(() => {
    const rows = [], bad = [];
    BF.TRACKS.forEach((T, i) => { BF.songOf(i); T.charts.forEach((c, d) => {
      const N = c.notes; let holds = 0, chords = 0, holdTap = 0, maxAct = 0, minHold = 9, maxHold = 0;
      for (const n of N) {
        if (n.hold) { holds++; minHold = Math.min(minHold, n.end - n.t); maxHold = Math.max(maxHold, n.end - n.t); }
        const act = N.filter(o => o !== n && ((o.hold && o.t < n.t - 1e-6 && o.end > n.t + 1e-6) || Math.abs(o.t - n.t) < 1e-6)).length + 1; maxAct = Math.max(maxAct, act);
        if (N.some(o => o.hold && o.t < n.t - 1e-6 && o.end > n.t + 1e-6)) holdTap++;
        if (N.some(o => o !== n && o.lane === n.lane && o.t >= n.t - 1e-6 && o.t < (n.hold ? n.end : n.t) + 0.08)) bad.push(T.name + ' ' + d + ' lane overlap at ' + n.t.toFixed(2));
        if (n.t < 1) bad.push(T.name + ' ' + d + ' too early');
      }
      chords = N.filter(n => n.chord && n.chord[0] === n).length;
      if (maxAct > 2) bad.push(T.name + ' ' + d + ' needs ' + maxAct + ' fingers');
      if (!holds || !chords) bad.push(T.name + ' ' + d + ' missing holds or chords');
      const gaps = []; for (let k = 1; k < N.length; k++) if (N[k].t > N[k - 1].t) gaps.push(N[k].t - N[k - 1].t);
      rows.push([T.name, ['E', 'N', 'H'][d], 'lv' + c.level, N.length + ' lines', holds + ' long', chords + ' pairs', holdTap + ' hold+tap', 'minGap ' + Math.min(...gaps).toFixed(3), 'hold ' + minHold.toFixed(2) + '-' + maxHold.toFixed(2) + 's'].join(' '));
    }); });
    return { rows, bad };
  });
  console.log(charts.rows.join('\n')); console.log('CHART PROBLEMS', charts.bad.slice(0, 20), charts.bad.length);
  const sim = await pg.evaluate(() => {
    const out = {}, c = BF.TRACKS[3].charts[1];
    const play = (fn) => { const J = new BF.Judge(c, {}); J.spb = 0.47; const ev = [];
      for (const n of J.notes) fn(n, ev); ev.sort((a, b) => a.t - b.t);
      for (const e of ev) { J.update(e.t); if (e.k === 'p') J.press(e.l, e.t); else J.release(e.l, e.t); } J.update(999); return J; };
    let J = play((n, ev) => { ev.push({ t: n.t, k: 'p', l: n.lane }); ev.push({ t: n.hold ? n.end + 0.01 : n.t + 0.05, k: 'r', l: n.lane }); });
    out.perfect = { acc: J.accuracy(), cnt: J.cnt, combo: J.maxCombo, n: J.notes.length, failed: J.failed, done: J.done() };
    J = play((n, ev) => { const d = (Math.random() - 0.5) * 0.16; ev.push({ t: n.t + d, k: 'p', l: n.lane }); ev.push({ t: n.hold ? n.end : n.t + d + 0.05, k: 'r', l: n.lane }); });
    out.sloppy = { acc: +J.accuracy().toFixed(3), cnt: J.cnt, grade: BF.gradeOf(J.accuracy()), failed: J.failed };
    J = play((n, ev) => { ev.push({ t: n.t, k: 'p', l: n.lane }); ev.push({ t: n.hold ? n.t + 0.1 : n.t + 0.05, k: 'r', l: n.lane }); });
    out.letGo = { cnt: J.cnt, acc: +J.accuracy().toFixed(3) };
    J = play(() => { }); out.idle = { failed: J.failed, cnt: J.cnt };
    J = play((n, ev) => { ev.push({ t: n.t + 0.3, k: 'p', l: n.lane }); ev.push({ t: n.t + 0.35, k: 'r', l: n.lane }); }); out.late = { failed: J.failed, miss: J.cnt.miss };
    return out;
  });
  console.log('SIM', JSON.stringify(sim));
  // a real run: autoplay with audio on the phone layout, started part way through to see the drop
  const ap = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  ap.on('pageerror', e => errs.push(String(e)));
  await ap.goto(`http://127.0.0.1:${PORT}/beatfeet/beatfeet.html?test&auto&track=3&diff=2&at=26`);
  await ap.waitForTimeout(4000); await ap.screenshot({ path: OUT + '/bf-drop.png' });
  await ap.goto(`http://127.0.0.1:${PORT}/beatfeet/beatfeet.html?test&auto&track=1&diff=1&at=58`);
  await ap.waitForTimeout(3500); await ap.screenshot({ path: OUT + '/bf-break.png' });
  const st = await ap.evaluate(() => ({ t: BF.songTime(), cnt: BF.G.J.cnt, combo: BF.G.J.combo, mode: BF.G.mode }));
  console.log('AUTO', JSON.stringify(st));
  // the whole of the shortest track to the result screen, autoplayed
  const full = await b.newPage({ viewport: { width: 800, height: 600 } }); full.on('pageerror', e => errs.push(String(e)));
  await full.goto(`http://127.0.0.1:${PORT}/beatfeet/beatfeet.html?test&auto&track=7&diff=2&at=60`);
  await full.waitForFunction(() => BF.G.mode === 'result', null, { timeout: 120000 });
  const res = await full.evaluate(() => ({ grade: document.getElementById('r-grade').textContent, tag: document.getElementById('r-tag').textContent, stats: document.getElementById('r-stats').innerText.replace(/\n/g, ' '), best: BF.SAVE.best }));
  console.log('RESULT', JSON.stringify(res)); await full.screenshot({ path: OUT + '/bf-result.png' });
  // menus
  const m = await b.newPage({ viewport: { width: 390, height: 844 } }); m.on('pageerror', e => errs.push(String(e)));
  await m.goto(`http://127.0.0.1:${PORT}/beatfeet/beatfeet.html`); await m.waitForTimeout(500); await m.screenshot({ path: OUT + '/bf-title.png' });
  await m.click('#b-play'); await m.waitForTimeout(300); await m.screenshot({ path: OUT + '/bf-tracks.png' });
  // touch play: tap a column via real pointer events and pause/resume
  await m.click('.trk'); await m.waitForTimeout(2500);
  const tp = await m.evaluate(() => ({ mode: document.querySelector('#s-title.on') ? 'title' : 'play' }));
  await m.mouse.move(60, 780); await m.mouse.down(); await m.waitForTimeout(100); const dn = await m.evaluate(() => (window.BF ? 0 : 1)); await m.mouse.up();
  await m.click('#pausebtn'); await m.waitForTimeout(200); const paused = await m.isVisible('#s-pause');
  await m.click('#b-resume'); await m.waitForTimeout(2200); const resumed = !(await m.isVisible('#s-pause'));
  await m.click('#pausebtn'); await m.click('#b-quit'); await m.waitForTimeout(200); const back = await m.isVisible('#s-tracks');
  console.log('MENUS', JSON.stringify({ tp, paused, resumed, back }));
  console.log('ERR', errs);
  await b.close();
})();

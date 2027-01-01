// Every place, every hour, the shop and all quality tiers, one picture each. Use with run.sh and the query "test&q=high".
(async () => {
  const W8 = (ms) => new Promise((r) => setTimeout(r, ms)), E = (s) => JJ.eval(s); while (!(window.JJ && JJ.ready && !JJ.G.loading && !JJ.G.busy)) await W8(200); __L('READY');
  const snap = async (n) => { const t = performance.now(); JJ.step(1 / 30); const d = document.getElementById('gl').toDataURL('image/jpeg', .8); await fetch('/img?n=' + n, { method: 'POST', body: d }); __L('snap', n, ((performance.now() - t) / 1000).toFixed(1) + ' s', 'gl error', E('gl.getError()'), 'lost', E('gl.isContextLost()')); }, idle = async () => { do await W8(120); while (JJ.G.loading || JJ.G.busy); };
  const T = async (n, f) => { try { __L('begin', n); await f(); await snap(n); } catch (e) { __L('FAIL', n, e.message); } };
  await T('menu', async () => { JJ.step(.2); }); const Q = (location.search.match(/tiers=(\d+)/) || [0, '2'])[1].split('').map(Number);
  for (const q of Q) { if (E('QI') !== q) { JJ.G.quality(q); await idle(); }
    for (let t = 0; t < (q === Q[0] ? 4 : 1); t++) await T('q' + q + '_track' + t, async () => { E(`UI.q={who:'earl',trk:${t},lvl:${1 + t % 3}};G.quick();0`); await idle(); E('G.lineup();0'); JJ.bot(1); JJ.run(9); E("afflict(RC.M[0],'hen',RC.you);afflict(RC.M[1],'tater',RC.you);RC.you.items=['oil'];useJunk(RC.you,-1);0"); JJ.run(2.2); });
    await T('q' + q + '_shop', async () => { E("CR.start('mabel','mid');CAR.cash=500;CAR.last={place:2};G.shop();0"); await idle(); JJ.step(.3); }); await T('q' + q + '_weld', async () => { E('CAR.cash=2000;UI.acts.buy(0);0'); JJ.step(.3); }); E('G.st="menu";0'); }
  __L('DONE');
})();

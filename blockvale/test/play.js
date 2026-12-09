const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
  const pg = await b.newPage({ viewport: { width: 900, height: 640 } });
  const errs = []; pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => m.type() === 'error' && errs.push(m.text()));
  const toasts = []; await pg.exposeFunction('noteToast', t => toasts.push(t));
  await pg.goto('http://127.0.0.1:' + (process.env.BV_PORT || 8790) + '/blockvale/blockvale.html?test&play&seed=4242&mode=survival', { waitUntil: 'load' });
  await pg.waitForFunction(() => window.BV && BV.G.ready && !BV.G.loading, null, { timeout: 60000 });
  await pg.evaluate(() => { new MutationObserver(() => noteToast(document.getElementById('toast').textContent)).observe(document.getElementById('toast'), { childList: true, characterData: true, subtree: true }); });
  const r = await pg.evaluate(() => {
    const { P, I, B, ITEMS, give, setB, getB } = BV; const bad = [], note = [];
    BV.G.spawnT = 1e9; BV.MOBS.length = 0; const x0 = Math.floor(P.x), y0 = Math.floor(P.y), z0 = Math.floor(P.z);
    for (let x = -30; x < 30; x++) for (let z = -40; z < 12; z++) { for (let y = 0; y < 24; y++) setB(x0 + x, y0 + y, z0 + z, 0); setB(x0 + x, y0 - 1, z0 + z, B.grass); }
    const aimAt = (tx, ty, tz) => { const e = BV.eye(), dx = tx - e[0], dy = ty - e[1], dz = tz - e[2]; P.yaw = Math.atan2(-dx, -dz); P.pitch = Math.atan2(dy, Math.hypot(dx, dz)); };
    const steps = (sec) => { for (let i = 0; i < sec * 30; i++) BV.step(1 / 30); };
    // vehicles and rides: from the belt, aim, tap
    for (const k of ['cart', 'buggy', 'car', 'rocket', 'carousel', 'ferris', 'droptower']) {
      BV.WORLD.ents.length = 0; P.inv.fill(null); P.inv[0] = { id: I[k], n: 1 }; give(I.fuel, 5, true); P.sel = 0; P.x = x0 + 0.5; P.y = y0; P.z = z0 + 0.5; P.vx = P.vz = 0;
      aimAt(x0 + 0.5, y0 - 0.5, z0 - 3.5); BV.doUse();
      const m = BV.WORLD.ents[0]; if (!m) { bad.push(k + ': not placed'); continue; } if (P.inv[0]) bad.push(k + ': item not used');
      aimAt(m.x, m.y + 0.6, m.z); BV.tapUse(); if (P.ride !== m) { bad.push(k + ': could not get in by tapping'); continue; }
      const sx = m.x, sz = m.z, sy = m.y; const VK = BV.VEH[k].kind;
      if (VK === 'land') { BV.G.keys.KeyW = true; steps(2); BV.G.keys.KeyW = false; BV.G.keys.KeyA = true; BV.G.keys.KeyW = true; steps(1); BV.G.keys.KeyA = false; BV.G.keys.KeyW = false; steps(1);
        const d = Math.hypot(m.x - sx, m.z - sz); note.push(k + ' drove ' + d.toFixed(1) + 'm'); if (d < 3) bad.push(k + ': barely moved'); if (Math.hypot(P.x - m.x, P.z - m.z) > 2) bad.push(k + ': camera left the seat'); }
      if (VK === 'air') { BV.G.jump = true; steps(3); BV.G.jump = false; note.push('rocket climbed ' + (m.y - sy).toFixed(0)); if (m.y - sy < 20) bad.push('rocket did not climb'); BV.G.down = true; steps(25); BV.G.down = false; steps(2); if (!m.ground) bad.push('rocket did not land'); }
      if (VK === 'ride') { steps(6); note.push(k + ' seat moved to ' + P.x.toFixed(1) + ',' + P.y.toFixed(1)); }
      BV.tapUse(); if (P.ride) bad.push(k + ': could not get out');
      if (!BV.boxFree(P.x, P.y + 0.01, P.z, 0.3, 1.8)) bad.push(k + ': dismounted inside something');
      // pick it back up by mining it
      aimAt(m.x, m.y + 0.6, m.z); let n = 0; while (BV.WORLD.ents.length && n++ < 12) { BV.P.attackCd = 0; BV.G.mineHeld = true; BV.step(1 / 30); BV.G.mineHeld = false; } 
      if (BV.WORLD.ents.length) bad.push(k + ': could not pick up'); else if (!P.inv.some(s => s && s.id === I[k])) bad.push(k + ': picked up but not in bag');
    }
    // boat and raft on water
    let w = null; setB(x0 + 6, y0 - 1, z0 - 6, 0); for (let x = 0; x < 8; x++) for (let z = 0; z < 12; z++) { setB(x0 + 4 + x, y0 - 1, z0 - 8 - z, B.water); setB(x0 + 4 + x, y0 - 2, z0 - 8 - z, B.water); setB(x0 + 4 + x, y0 - 3, z0 - 8 - z, B.sand); }
    for (const k of ['raft', 'boat']) { BV.WORLD.ents.length = 0; P.inv.fill(null); P.inv[0] = { id: I[k], n: 1 }; give(I.fuel, 5, true); P.sel = 0; P.x = x0 + 8; P.y = y0; P.z = z0 - 5; aimAt(x0 + 8, y0 - 1, z0 - 10); BV.doUse();
      const m = BV.WORLD.ents[0]; if (!m) { bad.push(k + ': not placed on water'); continue; } aimAt(m.x, m.y + 0.3, m.z); BV.tapUse(); if (P.ride !== m) { bad.push(k + ': no mount'); continue; }
      const sz = m.z; BV.G.keys.KeyW = true; P.yaw = 0; steps(2); BV.G.keys.KeyW = false; note.push(k + ' sailed ' + Math.hypot(m.x - x0 - 8, m.z - sz).toFixed(1)); BV.tapUse(); if (P.ride) bad.push(k + ': no dismount'); }
    // foods
    for (const it of ITEMS.filter(it => it && it.food)) { P.inv.fill(null); P.inv[0] = { id: it.id, n: 1 }; P.sel = 0; P.food = 2; P.eatCd = 0; BV.useItem(null); if (P.food <= 2) bad.push('could not eat ' + it.key); if (it.leaves && !P.inv.some(s => s && s.id === I[it.leaves])) bad.push(it.key + ' did not give back ' + it.leaves); }
    // the bucket: scoop and pour
    P.inv.fill(null); P.inv[0] = { id: I.bucket, n: 1 }; P.x = x0 + 8; P.z = z0 - 6; P.y = y0; aimAt(x0 + 8.5, y0 - 0.5, z0 - 9.5); BV.doUse(); if (!P.inv[0] || P.inv[0].id !== I.water_bucket) bad.push('bucket did not scoop'); else { P.x = x0 + 4.5; P.z = z0 - 1.5; aimAt(x0 + 2.5, y0 - 0.5, z0 - 2.5); BV.doUse(); if (getB(x0 + 2, y0, z0 - 3) !== B.water) bad.push('water not poured at ' + (BV.BL[getB(x0 + 2, y0, z0 - 3)]?.key)); }
    // every tool mines what it is for
    const target = { pick: B.stone, axe: B.log, shovel: B.dirt, sword: B.leaves, hoe: B.grass };
    for (const tl of ['pick', 'axe', 'shovel', 'sword']) for (let t = 0; t < 5; t++) { P.inv.fill(null); P.inv[0] = { id: I[tl + t], n: 1, d: ITEMS[I[tl + t]].dur }; P.sel = 0; setB(x0 + 3, y0, z0 + 3, target[tl]); BV.breakBlock(x0 + 3, y0, z0 + 3); if (getB(x0 + 3, y0, z0 + 3)) bad.push(tl + t + ' could not break'); }
    for (let t = 0; t < 5; t++) { P.inv.fill(null); P.inv[0] = { id: I['hoe' + t], n: 1, d: 60 }; P.sel = 0; P.x = x0 + 0.5; P.z = z0 + 0.5; P.y = y0; setB(x0, y0 - 1, z0 - 2, B.grass); aimAt(x0 + 0.5, y0 - 0.1, z0 - 1.5); BV.doUse(); if (getB(x0, y0 - 1, z0 - 2) !== B.farmland) bad.push('hoe' + t + ' did not till'); }
    // save the world and load it again: vehicles and tame animals come back
    BV.WORLD.ents.length = 0; BV.placeEnt('car', { x: x0, y: y0 - 1, z: z0 - 3, n: [0, 1, 0] }); BV.MOBS.length = 0; BV.spawnMob('cow', x0 + 5, y0, z0 + 5, { tame: 1, baby: 100 });
    return { bad, note, rec: BV.worldRecord() };
  });
  // reload from the saved record
  const back = await pg.evaluate(async (rec) => { await BV.flush(); await BV.startWorld(rec); return { ents: BV.WORLD.ents.map(e => e.kind), pets: BV.MOBS.filter(m => m.tame).map(m => m.kind + (m.baby ? '(baby)' : '')) }; }, r.rec);
  delete r.rec; r.reload = back; r.toasts = [...new Set(toasts)].filter(Boolean);
  console.log(JSON.stringify(r, null, 1), '\nERR', errs); await b.close();
})();

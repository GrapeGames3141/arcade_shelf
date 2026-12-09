const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
  const pg = await b.newPage({ viewport: { width: 900, height: 640 } });
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.goto('http://127.0.0.1:' + (process.env.BV_PORT || 8790) + '/blockvale/blockvale.html?test&play&seed=4242&mode=survival', { waitUntil: 'load' });
  await pg.waitForFunction(() => window.BV && BV.G.ready && !BV.G.loading, null, { timeout: 60000 });
  const r = await pg.evaluate(() => {
    const { P, I, B, setB, MOBS, spawnMob } = BV; const out = [];
    BV.G.spawnT = 1e9; MOBS.length = 0; const x0 = Math.floor(P.x), y0 = Math.floor(P.y), z0 = Math.floor(P.z);
    for (let x = -12; x < 12; x++) for (let z = -16; z < 8; z++) { for (let y = 0; y < 10; y++) setB(x0 + x, y0 + y, z0 + z, 0); setB(x0 + x, y0 - 1, z0 + z, B.grass); }
    const px = x0 - 4, pz = z0 - 10; const pen = []; for (let i = 0; i <= 7; i++) pen.push([px + i, pz], [px + i, pz + 6]); for (let i = 1; i < 6; i++) pen.push([px, pz + i], [px + 7, pz + i]);
    for (const [x, z] of pen) setB(x, y0, z, B.fence); for (const [x, z] of pen) BV.fenceFix(x, y0, z); setB(px + 3, y0, pz + 6, B.gate, 0);
    const kinds = ['cow', 'cow', 'sheep', 'sheep', 'pig', 'pig', 'puffhen', 'puffhen'];
    kinds.forEach((k, i) => spawnMob(k, px + 1.5 + (i % 4) * 1.5, y0, pz + 1.5 + Math.floor(i / 4) * 3, { tame: 1 }));
    // the player stands outside holding wheat: animals crowd the fence, but stay in
    P.x = px + 3.5; P.z = pz + 9; P.y = y0; P.inv.fill(null); P.inv[0] = { id: I.wheat, n: 32 }; P.sel = 0;
    for (let i = 0; i < 60 * 30; i++) BV.mobsUpdate(1 / 30);
    const inside = m => m.x > px + 0.4 && m.x < px + 7.6 && m.z > pz + 0.4 && m.z < pz + 6.6;
    out.push('inside after 60s: ' + MOBS.filter(inside).length + '/' + MOBS.length);
    // open the gate and walk away: they follow you out
    BV.interact({ x: px + 3, y: y0, z: pz + 6, id: B.gate }); P.z = pz + 11;
    for (let i = 0; i < 25 * 30; i++) BV.mobsUpdate(1 / 30);
    out.push('came out through the gate: ' + MOBS.filter(m => !inside(m)).length + ' ' + MOBS.map(m => (m.x - px).toFixed(1) + ',' + (m.z - pz).toFixed(1) + (m.detour > 0 ? 'd' : '')).join(' ') + ' gate ' + BV.getM(px + 3, y0, pz + 6));
    // breed two of each with taps
    P.z = pz + 13; for (const k of ['cow', 'sheep', 'pig', 'puffhen']) { P.x += 4; const two = MOBS.filter(m => m.kind === k && !m.baby).slice(0, 2); P.inv[0] = { id: I[BV.MOB[k].feed[0]], n: 5 };
      for (const [j, m] of two.entries()) { m.x = P.x - 0.7 + j * 1.6; m.z = P.z - 2; m.y = y0; const e = BV.eye(); const dx = m.x - e[0], dz = m.z - e[2], dy = m.y + 0.4 - e[1]; P.yaw = Math.atan2(-dx, -dz); P.pitch = Math.atan2(dy, Math.hypot(dx, dz)); BV.tapUse(); }
      out.push(k + ' love ' + two.map(m => m.love.toFixed(0) + '@' + (m.x - P.x).toFixed(1) + ',' + (m.z - P.z).toFixed(1) + ',' + (m.y - P.y).toFixed(1)).join(' ')); const before = MOBS.length; for (let i = 0; i < 60; i++) BV.mobsUpdate(1 / 30); out.push(k + ' babies: ' + (MOBS.length - before)); }
    out.push('hp intact: ' + MOBS.every(m => m.hp === BV.MOB[m.kind].hp));
    return out;
  });
  console.log(r.join('\n'), '\nERR', errs); await b.close();
})();

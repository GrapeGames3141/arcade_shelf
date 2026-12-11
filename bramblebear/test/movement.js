// Movement feel checks for Bramble Bear, old file vs new: response to a sideways and a backward push, camera smoothness
// under uneven mouse events, and sliding along a cliff. Usage (repo root, server on BV_PORT, default 8790):
//   NODE_PATH=$(npm root -g) node bramblebear/test/movement.js [page ...]
const { chromium } = require('playwright');
const PORT = process.env.BV_PORT || 8790, pages = process.argv.slice(2).length ? process.argv.slice(2) : ['bramblebear/bramblebear.html'];
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const page of pages) {
    const pg = await b.newPage({ viewport: { width: 640, height: 400 } }), errs = [];
    pg.on('pageerror', e => errs.push(String(e)));
    await pg.goto(`http://127.0.0.1:${PORT}/${page}?test`); await pg.waitForFunction(() => { try { return window.BB && isFinite(BB.ground(0, 0)); } catch (e) { return false; } }, null, { timeout: 90000 });
    const r = await pg.evaluate(() => {
      BB.start(); const out = {}, s0 = BB.state().bear, sx = s0.x, sz = s0.z;
      const reset = () => { BB.teleport(sx, sz, 0); BB.input({}); BB.advance(0.5); };
      // time until the bear is moving the way it was pushed (within 15 degrees, at 2 m/s or more), camera fixed at yaw 0
      const respond = (inp, wx, wz) => { reset(); BB.cam(0); BB.input(inp); let t = 0, p0 = BB.state().bear;
        for (; t < 3; t += 1 / 60) { const a = BB.advance(1 / 60).bear, vx = (a.x - p0.x) * 60, vz = (a.z - p0.z) * 60; p0 = a; const sp = Math.hypot(vx, vz);
          if (sp > 2 && (vx * wx + vz * wz) / sp > Math.cos(0.26)) break; } return +t.toFixed(2); };
      // the camera at yaw 0 looks along -z... ask the game which way 'right' and 'back' are
      const f = [Math.sin(0), Math.cos(0)], rgt = [-f[1], f[0]];
      out.right_s = respond({ mx: 1 }, rgt[0], rgt[1]); out.back_s = respond({ mz: -1 }, -f[0], -f[1]); out.fwd_s = respond({ mz: 1 }, f[0], f[1]);
      // camera smoothness: a mouse that reports in uneven bursts (0, 30, 0, 0, 45, 0 ...) while the frame rate is steady
      reset(); const ys = []; const burst = [0, 30, 0, 0, 45, 0, 15, 0];
      for (let i = 0; i < 120; i++) { INP.lookX += burst[i % burst.length]; BB.advance(1 / 60); ys.push(CAM.yaw); }
      const d = ys.slice(1).map((y, i) => y - ys[i]).slice(20), mean = d.reduce((a, b) => a + b, 0) / d.length;
      out.turn_jitter = +(Math.sqrt(d.reduce((a, b) => a + (b - mean) ** 2, 0) / d.length) / Math.abs(mean)).toFixed(3);
      // cliffs: steep steps facing +x; push diagonally into each and see how far the bear gets along it in two seconds
      const cl = [];
      for (let x = -W.HALF + 20; x < W.HALF - 20 && cl.length < 12; x += 3) for (let z = -W.HALF + 20; z < W.HALF - 20 && cl.length < 12; z += 3) {
        const h = BB.ground(x, z), hx = BB.ground(x + 0.6, z); if (hx - h > 0.85 && BB.water(x, z) < -1e8 && BB.water(x + 0.6, z) < -1e8) cl.push([x, z]); }
      const dists = cl.map(([x, z]) => { BB.teleport(x - 0.3, z, Math.PI / 4); BB.cam(Math.PI / 4); BB.input({ mz: 1 }); const a = BB.state().bear; BB.advance(2); const c = BB.state().bear; BB.input({}); return Math.hypot(c.x - a.x, c.z - a.z); });
      out.cliffs = cl.length; out.cliff_avg_m = +(dists.reduce((a, b) => a + b, 0) / (dists.length || 1)).toFixed(2); out.cliff_stuck = dists.filter(d => d < 0.6).length;
      BB.input({}); return out;
    });
    console.log(page, JSON.stringify(r), 'ERR', errs);
    await pg.close();
  }
  await b.close();
})();

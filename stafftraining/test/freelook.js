// Free-look checks: keys and the touch stick move relative to the camera, the view turns smoothly from uneven mouse input,
// tilts, and Classic mode still uses tank controls. Run with test/shot.py js:  python test/shot.py js "$(cat test/freelook.js)"
(() => {
  const out = {}, c = ST.CAT, step = s => ST.step(s);
  const cy = () => Math.atan2(CAM.tgt[0] - CAM.pos[0], CAM.tgt[2] - CAM.pos[2]);
  const ang = (a) => +(((a + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI).toFixed(2);
  SETTINGS.ctl = 'free'; ST.start(0); step(1);
  // move with one key for a moment: which way did the cat go, measured against the camera's heading
  const go = (keys, t = 0.8) => { ST.tp(0.5, 1.2, 0); step(0.6); IN.k = {}; for (const k of keys) IN.k[k] = true; const h0 = cy(), x0 = c.x, z0 = c.z; step(t); IN.k = {}; const dx = c.x - x0, dz = c.z - z0; step(0.4); return { dir: ang(Math.atan2(dx, dz) - h0), m: +Math.hypot(dx, dz).toFixed(2), camTurn: ang(cy() - h0) }; };
  out.W = go(['KeyW']); out.D = go(['KeyD']); out.A = go(['KeyA']); out.S = go(['KeyS'], 1.2); out.WD = go(['KeyW', 'KeyD']);
  // the view: uneven mouse bursts at a steady frame rate
  ST.tp(0.5, 1.2, 0); step(0.5); const hs = []; const burst = [0, 30, 0, 0, 45, 0, 15, 0];
  for (let i = 0; i < 90; i++) { IN.lookX += burst[i % 8]; step(1 / 60); hs.push(CAMS.h); }
  const d = hs.slice(1).map((h, i) => h - hs[i]).slice(15), mean = d.reduce((a, b) => a + b, 0) / d.length;
  out.lookTurn = +(hs[hs.length - 1] - hs[0]).toFixed(2); out.lookJitter = +(Math.sqrt(d.reduce((a, b) => a + (b - mean) ** 2, 0) / d.length) / Math.abs(mean)).toFixed(3);
  const y0 = CAM.pos[1]; IN.lookY += 200; step(0.5); out.tiltUp_m = +(CAM.pos[1] - y0).toFixed(2); IN.lookY -= 400; step(0.5); out.tiltDown_m = +(CAM.pos[1] - y0).toFixed(2);
  // after turning the view, W goes the new way
  out.W_afterLook = go(['KeyW']);
  // touch stick pushed right
  IN.touch = true; ST.tp(0.5, 1.2, 0); step(0.5); IN.joy.id = 99; IN.joy.ox = 100; IN.joy.oy = 700; IN.joy.x = 152; IN.joy.y = 700; { const h0 = cy(), x0 = c.x, z0 = c.z; step(0.8); out.stickRight = { dir: ang(Math.atan2(c.x - x0, c.z - z0) - h0), m: +Math.hypot(c.x - x0, c.z - z0).toFixed(2) }; } IN.joy.id = null; IN.touch = false; step(0.3);
  // classic: D turns the cat in place (tank controls)
  SETTINGS.ctl = 'classic'; ST.tp(0.5, 1.2, 0); step(0.5); { const h0 = c.h, x0 = c.x, z0 = c.z; IN.k = { KeyD: true }; step(0.5); IN.k = {}; out.classicD = { turned: +ang(c.h - h0), moved: +Math.hypot(c.x - x0, c.z - z0).toFixed(2) }; }
  SETTINGS.ctl = 'free'; return out;
})()

// Node: basic physics checks
const Core = require('./load.js'); const { Game } = Core;
for (const a of Object.keys(Core.ARENAS)) {
  const g = new Game({ arena: a, teams: 4, size: 1, countdown: 0 }); for (let i = 0; i < 4; i++) g.addTank(i, 'b' + i);
  let t0 = Date.now(); for (let i = 0; i < 360; i++) g.step(); const t = g.tanks[0];
  console.log(a, 'boxes', g.world.boxes.length, 'panels', g.world.panels.length, 'rest y', t.p[1].toFixed(2), 'wheels', t.wheels, 'up', t.R[4].toFixed(3), 'v', Math.hypot(...t.v).toFixed(3), 'sus', [...t.sus].map(x => x.toFixed(2)).join(' '), (Date.now() - t0) + 'ms/3s');
  const p0 = t.p.slice(); t.in.th = 1; for (let i = 0; i < 120; i++) g.step(); console.log('  drive 1s', Core.dist(p0, t.p).toFixed(1), 'v', Math.hypot(...t.v).toFixed(1), 'fwd', t.fwd().map(x => x.toFixed(2)).join());
  t.in.th = 0; for (let i = 0; i < 120; i++) g.step(); const y0 = t.yaw(); t.in.st = 1; for (let i = 0; i < 60; i++) g.step(); console.log('  pivot .5s turned', Core.wrap(t.yaw() - y0).toFixed(2), 'wy', t.w[1].toFixed(2)); t.in.st = 0; for (let i = 0; i < 60; i++) g.step(); console.log('  after', Math.hypot(...t.w).toFixed(3), Math.hypot(...t.v).toFixed(3));
}
{ // shove on flat ground
  const g = new Game({ arena: 'skyhook', teams: 2, countdown: 0 }); const a = g.addTank(0, 'a'), b = g.addTank(1, 'b'); const put = (t, x, y, z, yaw) => { g.place(t, { p: [x, y, z], yaw }); t.shield = 0; };
  put(a, -3, 1, 10, Math.PI / 2); put(b, 9, 1, 10, 0); for (let i = 0; i < 120; i++) g.step(); b.shield = 0; a.in.ay = Math.PI / 2; a.in.fire = 1; g.step(); a.in.fire = 0; let mx = 0, my = 0; const x0 = b.p[0];
  for (let i = 0; i < 300; i++) { g.step(); my = Math.max(my, b.p[1]); if (i % 30 === 0) console.log('  t', (i / 120).toFixed(2), 'b', b.p.map(v => v.toFixed(1)).join(), 'v', b.v.map(v => v.toFixed(1)).join(), 'up', b.R[4].toFixed(2), 'alive', b.alive); }
  console.log('slid', (b.p[0] - x0).toFixed(1), 'peak', my.toFixed(1), g.events.map(e => e.type).join(' '));
  // shoved up a ramp
  put(b, 14, 2.2, 14, Math.PI * 1.25); put(a, 26.5, 2.6, 26.5, Math.PI * 1.25); for (let i = 0; i < 100; i++) g.step(); b.shield = 0; a.ammo = 4; a.in.ay = Math.PI * 1.25; a.in.ap = 0.02; my = 0; g.events.length = 0; for (let i = 0; i < 480; i++) { a.in.fire = i < 60 ? 1 : 0; g.step(); my = Math.max(my, b.p[1]); if (i % 40 === 0) console.log('  ramp', b.p.map(v => v.toFixed(1)).join(), 'hp', b.hp.toFixed(0), b.alive); } console.log('ramp peak', my.toFixed(1), g.events.map(e => e.type + (e.v ? e.v.toFixed?.(0) : '')).join(' '));
}

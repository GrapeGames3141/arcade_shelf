// Node: how far one, two and splash hits push a tank on open ground, up a ramp, and off a kicker
const Core = require('./load.js'); const { Game } = Core;
Core.ARENAS.flat = { name: 'flat', g: 16, killY: -90, bounds: 40, build(w) { w.plat(0, 0, 0, 160, 160); w.ramp(0, 0, 20, 0, 8, 36, 7); w.spawn(0, 0, 1, 0, 0); w.spawn(2, 0, 1, 10, 0); } };
const run = (label, bpos, byaw, apos, ay, ap, shots, drive = 0) => {
  const g = new Game({ arena: 'flat', teams: 2, countdown: 0 }), a = g.addTank(0, 'a'), b = g.addTank(1, 'b'); g.place(a, { p: apos, yaw: ay }); g.place(b, { p: bpos, yaw: byaw }); a.in.ay = ay; b.in.ay = byaw; for (let i = 0; i < 90; i++) g.step(); b.shield = 0; b.in.th = drive; const p0 = b.p.slice(); let my = 0, minUp = 1, out = []; g.events.length = 0;
  for (let i = 0; i < 700; i++) { a.in.ap = ap; if (shots > 1 && i > 40) { const t = a.turretPos(); a.in.ay = Math.atan2(b.p[0] - t[0], b.p[2] - t[2]); a.in.ap = Math.atan2(b.p[1] - t[1], Math.hypot(b.p[0] - t[0], b.p[2] - t[2])); } a.in.fire = a.shots < shots ? 1 : 0; g.step(); my = Math.max(my, b.p[1]); minUp = Math.min(minUp, b.R[4]); }
  console.log(label.padEnd(26), 'moved', Core.dist([p0[0], 0, p0[2]], [b.p[0], 0, b.p[2]]).toFixed(1), 'peak', my.toFixed(1), 'tilt', minUp.toFixed(2), 'hp', b.hp.toFixed(0), 'alive', b.alive, g.events.filter(e => /land|kill|moon|jets|hurt/.test(e.type)).map(e => e.type + (e.v && e.v.toFixed ? e.v.toFixed(0) : '')).join(' '));
};
run('side hit', [0, 1, 0], Math.PI / 2, [0, 1, -15], 0, -0.03, 1);
run('rear hit', [0, 1, 0], 0, [0, 1, -15], 0, -0.03, 1);
run('two hits', [0, 1, 0], 0, [0, 1, -15], 0, -0.03, 2);
run('four hits', [0, 1, 0], 0, [0, 1, -15], 0, -0.03, 4);
run('ground splash beside', [0, 1, 0], 0, [0, 1, -15], 0.18, -0.09, 1);
run('ramp middle 1 hit', [0, 4.6, 27], 0, [0, 1, 0], 0, 0.12, 1);
run('ramp foot 1 hit', [0, 1.6, 21], 0, [0, 1, 0], 0, 0.0, 1);
run('ramp foot 2 hits', [0, 1.6, 21], 0, [0, 1, 0], 0, 0.0, 2);
run('ramp climbing 1 hit', [0, 1.6, 21], 0, [0, 1, 0], 0, 0.02, 1, 1);
run('ramp climbing 2 hits', [0, 1.6, 21], 0, [0, 1, 0], 0, 0.02, 2, 1);
{ const g = new Game({ arena: 'flat', teams: 2, countdown: 0 }), a = g.addTank(0, 'a'); for (const y of [4, 6, 8, 10, 12, 14]) for (const roll of [0, Math.PI]) { g.place(a, { p: [0, y + 0.7, -30], yaw: 0 }); a.q = Core.qaxis(0, 0, 1, roll); a.sync(); a.shield = 0; g.events.length = 0; for (let i = 0; i < 400; i++) { a.boost = 0; g.step(); } console.log('drop', y, roll ? 'upside down' : 'on tracks', 'hp', a.hp.toFixed(0), a.alive, 'up', a.R[4].toFixed(2)); a.alive = true; } }
// ramps: parked at the foot, a gap away, part way up, and pressed against it; flight distance should be most of a map
Core.ARENAS.slope = { name: 'slope', g: 16, killY: -90, bounds: 40, build(w) { w.plat(0, 0, 0, 400, 400); w.ramp(0, 0, 20, 0, +(process.env.RISE || 7), 34, 14); w.spawn(0, 0, 1, 0, 0); w.spawn(2, 0, 1, 10, 0); } };
const launch = (label, z, y, yaw, shots = 1, side = 0) => { const g = new Game({ arena: 'slope', teams: 2, countdown: 0 }), a = g.addTank(0, 'a'), b = g.addTank(1, 'b'); g.place(a, { p: [side, 1, -12], yaw: 0 }); g.place(b, { p: [0, y, z], yaw }); for (let i = 0; i < 120; i++) g.step(); b.shield = 0; const p0 = b.p.slice(); let my = 0, k = 0, vmax = 0; g.events.length = 0; for (let i = 0; i < 900; i++) { const t = a.turretPos(); a.in.ay = Math.atan2(b.p[0] - t[0], b.p[2] - t[2]); a.in.ap = Math.atan2(b.p[1] + 0.2 - t[1], Math.hypot(b.p[0] - t[0], b.p[2] - t[2])); a.in.fire = a.shots < shots && i > 40 ? 1 : 0; g.step(); if (b.alive) { my = Math.max(my, b.p[1]); vmax = Math.max(vmax, Math.hypot(...b.v)); } } for (const e of g.events) if (e.type === 'launch') k = e.k; const f = g.events.find(e => e.type === 'flew' || e.type === 'kill'); console.log(label.padEnd(30), 'launch', k.toFixed(2), 'speed', vmax.toFixed(0), 'peak', my.toFixed(1), 'flew', f ? (f.d || f.fd || 0).toFixed(0) : Core.dist([p0[0], 0, p0[2]], [b.p[0], 0, b.p[2]]).toFixed(0) + '*', 'hp', b.hp.toFixed(0)); };
console.log('--- ramps'); launch('nose touching', 17.7, 1, 0); launch('side touching', 18.3, 1, Math.PI / 2); launch('1 m gap', 16.7, 1, 0); launch('2 m gap', 15.7, 1, 0); launch('4 m gap', 13.7, 1, 0); launch('part way up', 24, 3.4, 0); launch('near the top', 31, 6.6, 0); launch('touching, angled shot', 17.7, 1, 0, 1, -14); launch('two missiles from 6 m away', 11, 1, 0, 2);

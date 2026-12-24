// Runs the game's rules (parts 00 to 50, no page) in Node. Usage: require('./rules')(code, argv) or node test/rules.js file.js
const fs = require('fs'), path = require('path'), P = path.join(__dirname, '..', 'parts') + '/';
const files = ['00-util.js', '05-land.js', '10-gen.js', '12-mesh.js', '14-world.js', '40-items.js', '42-player.js', '44-build.js', '46-mobs.js', '48-boss.js', '50-game.js'], src = files.map(f => fs.readFileSync(P + f, 'utf8')).join('\n');
const HELP = `
const DT = 1 / 60; let TOASTS = []; HOOK.toast = t => { TOASTS.push(t); if (TOASTS.length > 200) TOASTS.shift(); };
function world(seed, o) { WORLD.seed = seed; for (const c of [...WORLD.cols.values()]) dropColumn(c); WORLD.cols.clear(); GRID.fill(null); WORLD.dirty.clear(); WORLD.late.clear(); WORLD.lightDirty.clear(); WORLD.waterDirty.clear(); WORLD.flow.clear(); WORLD.gen = makeGen(seed); startGame(blankGame(Object.assign({ seed }, o))); let s = seed; G.rnd = mulberry32(seed * 7 + 3); return G; }
function at(x, z, R) { ensureWorld(x, z, R || 3); G.P.x = x; G.P.z = z; const f = floorBelow(x, 60, z, 124); G.P.y = (f === null ? 20 : f) + .05; G.P.vx = G.P.vy = G.P.vz = 0; }
function follow(R) { const cx = Math.floor(G.P.x / 8), cz = Math.floor(G.P.z / 8); if (follow.x !== cx || follow.z !== cz) { follow.x = cx; follow.z = cz; ensureWorld(G.P.x, G.P.z, R || 4); } }
function release() { IN.mx = IN.mz = 0; IN.jump = IN.sprint = IN.use = IN.alt = IN.dodge = IN.down = IN.held = false; }
function run(secs, f) { for (let t = 0; t < secs; t += DT) { if (f && f(t) === false) return t; stepGame(DT); follow(); } return secs; }
function lookTo(x, y, z, k) { const P = G.P, dx = x - P.x, dy = y - (P.y + EYE_H), dz = z - P.z, a = Math.atan2(dx, dz), b = Math.atan2(dy, hyp2(dx, dz)); if (k) { P.yaw += clamp(angDiff(P.yaw, a), -k * DT, k * DT); P.pitch += clamp(b - P.pitch, -k * DT, k * DT); } else { P.yaw = a; P.pitch = clamp(b, -1.54, 1.54); } return Math.abs(angDiff(P.yaw, a)) + Math.abs(P.pitch - b); }
/* walk there as a person would: straight on, hop at steps, slide round what will not move */
function walkTo(x, z, near, secs, o) { o = o || {}; const P = G.P; let best = 1e9, stuck = 0, side = 1, t = 0; for (; t < (secs || 60); t += DT) { const d = hyp2(x - P.x, z - P.z); if (d < (near || 1.2)) break; if (d < best - .05) { best = d; stuck = 0; } else stuck += DT; const a = Math.atan2(x - P.x, z - P.z) + (stuck > .8 ? side * (.9 + (stuck % 3) * .3) : 0); if (stuck > 3.5) { side = -side; stuck = .8; best = d + 2; } P.yaw = a; P.pitch = -.1; IN.mz = 1; IN.sprint = !o.slow; IN.jump = (stuck > .15 && Math.floor(t * 3) % 2 === 0) || P.water === 2; if (o.f && o.f() === false) break; stepGame(DT); follow(); if (P.dead) break; } release(); return hyp2(x - P.x, z - P.z) < (near || 1.2) + .3 ? t : -1; }
const gear = (o) => { const P = G.P; P.slots.fill(null); (o.slots || []).forEach((s, i) => { P.slots[i] = typeof s === 'string' ? { k: s, n: 1 } : { k: s[0], n: s[1] }; }); P.armour = o.armour ? { k: o.armour, n: 1 } : null; P.lamp = o.lamp ? { k: o.lamp, n: 1 } : null; P.max = 100 + (hasItem('sealstone') ? 25 : 0); P.hp = P.max; };
`;
module.exports = (code, args) => new Function('require', 'args', src + HELP + ';(() => {' + code + '\n})();')(require, args || []);
if (require.main === module) module.exports(fs.readFileSync(process.argv[2], 'utf8'), process.argv.slice(3));

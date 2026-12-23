// The last minute: the lander's belly camera on the way up, three lines, then the score.
const END = { t: 0, fly: 0, n: 0, done: true, LINES: ['The storm closes over Marrow Station. Nobody calls you back.', 'There are eight suits on this lander. You are wearing one of them.', 'You count eight on the hooks.'] };
function endGame() {
  G.state = 'ending'; SAVE.del('cp'); SAVE.set('won', Math.max(SAVE.get('won', -1), G.diff)); Object.assign(END, { t: 0, fly: 0, n: 0, done: false }); G.fadeTo = 1; INPUT.release(); HUD.show(false); document.body.classList.remove('play'); SND.door({ x: PL.p[0], y: PL.p[1], z: PL.p[2] }, 1); SND.rumble(.5);
}
function endFlight() {
  const c = L5.ship, [cx, cz] = L5.pad, up = (x, z) => { if (!freeAt(x, z, .3)) return; const m = spawnMob('husk', [x, floorY(x, z), z], { alert: false, yaw: Math.atan2(cx - x, cz - z) + rr(-.15, .15), set: { wake: -1, tint: [.86, .96, 1.08, .4], ice: 1 } }); m.nod = -.95; m.look = 0; }; if (c) c.mesh = null; MOBS.length = 0;
  for (let i = 0; i < 15; i++) { const a = i / 15 * TAU + rr(-.12, .12), R0 = 7.0 + (i % 3) * 1.7 + rr(-.4, .4); up(cx + Math.sin(a) * R0, cz + Math.cos(a) * R0); } for (const [x, z] of [[103.5, 46], [101, 51.5], [97, 54], [90, 58], [83, 59], [74, 57]]) up(x, z);
  END.fly = END.t; G.fadeTo = 0; Object.assign(PL, { dim: 0, shake: 0, hp: PL.max }); POST.hurt = POST.low = POST.blind = 0; CAM.room = W.by.ice; LAMP.k = 1; HUD.end(0); SND.rumble(1);
}
function endCam(dt) {
  const q = END.t - END.fly, [cx, cz] = L5.pad, h = 2.4 + .76 * Math.pow(q, 1.55), s = smooth(3.2, 13.5, q) * 50, gy = 1.2, j = .010 * Math.exp(-q * .22), C = CAM, t = G.time; C.p = [cx - s + Math.sin(t * .9) * .25, gy + h, cz + s * .14 + Math.cos(t * .7) * .25];
  const at = [cx - s * .74 - .01, gy, cz + s * .13]; C.f = V.norm(V.add(V.sub(at, C.p), [Math.sin(t * 61) * j * h, 0, Math.sin(t * 47) * j * h])); const ro = .25 + q * .035, u0 = [Math.sin(ro) * -.3, 0, 1]; C.r = V.norm(V.cross(C.f, u0)); C.u = V.cross(C.r, C.f); C.fov = (C.asp < 1 ? 80 : 66) * DEG;
  LAMP.p = V.add(C.p, [.6, 0, .4]); LAMP.d = V.norm([-.12, -1, .04]); LAMP.k = 1; LAMP.I = lerp(5, 24, smooth(0, 4, q)) * (1 + h * h * .008) * (1 - .9 * smooth(5, 9.5, q)); LAMP.cone = 30 * DEG; LAMP.col = [1, .95, .88]; POST.den = lerp(.034, .013, smooth(2, 10, q)); POST.mist = lerp(.03, .012, smooth(2, 10, q)); POST.vein = -smooth(4.6, 12, q); AIR.v = [6.5, -2 - 5 * smooth(0, 3, q), 2.6];
  if (q < 5) { const n = Math.random() < dt * 60 * (1 - q / 5) ? 2 : 0; for (let i = 0; i < n; i++) { const a = Math.random() * TAU, r = rr(1.5, 5), x = cx + Math.sin(a) * r, z = cz + Math.cos(a) * r; FX.dust([x, floorY(x, z) + .1, z], 1, [Math.sin(a) * 6, .7, Math.cos(a) * 6], 1.2); } }
  for (const m of MOBS) poseMob(m, dt); HUD.endAlt(h - 2.4);
}
// the snow goes on past the part you can walk on
function endDraw() { if (!PROP.plain) { const m = new MB(false, 64); m.m(L_SNOW, [.60, .68, .76], { fl: F_NOINF | F_TRI }); m.box(IDF(), 340, .2, 300, 0); PROP.plain = m.build(); } SCN.dyn.push({ mesh: PROP.plain, F: IDF([68, -1.4, 35]), rad: 260, cast: false }); }
function endUpdate(dt) {
  END.t += dt; const t = END.t; if (END.done) return; if (!END.fly) { if (t > 1.5) endFlight(); return; } const q = t - END.fly; if (q > 13.2) G.fadeTo = 1; if (q > 13.4) SND.rumble(Math.max(0, 1 - (q - 13.4) / 9));
  const at = [15.2, 19.4, 23.8]; while (END.n < 3 && q > at[END.n]) { END.n++; HUD.end(END.n); SND.say(); if (END.n === 3) { SND.rumble(0); setTimeout(() => SND.sting(2), TEST ? 0 : 900); } } if (q > 29.5) endSkip();
}
function endSkip() { if (END.done) return; END.done = true; G.fadeTo = 1; SND.rumble(0); HUD.end(-1); HUD.results(); }
function endPress() { if (G.state === 'ending' && !END.done && END.fly && END.t - END.fly > 2.5) endSkip(); }
window.addEventListener('pointerdown', endPress); window.addEventListener('keydown', (e) => { if (!e.repeat && ['Space', 'Enter', 'Escape', 'KeyE'].includes(e.code)) endPress(); });

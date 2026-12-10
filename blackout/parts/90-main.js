// ---------- camera, main loop, test API (shared) ----------
let camSnap = true;
const CAMS = { yaw: 0, dist: 5, h: 2.2, lx: 0, ly: 0, lz: 0, px: 0, py: 3, pz: 5 };
// ray from the focus to the wanted camera spot vs the game's camera blockers ({x0,x1,y0,y1,z0,z1}); returns the clear fraction
function camRayFrac(ax, ay, az, bx, by, bz, boxes) {
  let tmin = 1; const dx = bx - ax, dy = by - ay, dz = bz - az;
  for (const b of boxes) {
    let t0 = 0, t1 = 1, ok = true;
    for (const [o, d, lo, hi] of [[ax, dx, b.x0, b.x1], [ay, dy, b.y0, b.y1], [az, dz, b.z0, b.z1]]) {
      if (Math.abs(d) < 1e-9) { if (o < lo || o > hi) { ok = false; break; } continue; }
      let u = (lo - o) / d, v = (hi - o) / d; if (u > v) [u, v] = [v, u]; t0 = Math.max(t0, u); t1 = Math.min(t1, v); if (t0 > t1) { ok = false; break; }
    }
    if (ok && t0 > 0.02 && t0 < tmin) tmin = t0;
  }
  return tmin;
}
function camUpdate(dt) {
  const f = GAME.focus(), o = GAME.camOpts ? GAME.camOpts() : {};
  if (o.fixed) { const F = o.fixed; CAM.pos[0] = CAMS.px = F[0]; CAM.pos[1] = CAMS.py = F[1]; CAM.pos[2] = CAMS.pz = F[2]; CAM.tgt[0] = CAMS.lx = F[3]; CAM.tgt[1] = CAMS.ly = F[4]; CAM.tgt[2] = CAMS.lz = F[5]; CAM.fov = (o.fov || 50) * Math.PI / 180; LIGHT.center[0] = F[3]; LIGHT.center[2] = F[5]; camSnap = false; return; }   // test shots
  const portrait = innerHeight > innerWidth * 1.1;
  const dist = (o.dist || 5) * (portrait ? 1.15 : 1), hgt = o.height || 2.2, look = o.look || 0.6;
  const wantYaw = o.yaw !== undefined ? o.yaw : f.h;
  if (camSnap) { CAMS.yaw = wantYaw; }
  CAMS.yaw = camSnap ? wantYaw : angAppr(CAMS.yaw, wantYaw, dt * (o.turn || 2.6) * (0.4 + Math.abs(angWrap(wantYaw - CAMS.yaw))));
  const lx = f.x + Math.sin(f.h) * (o.lead || 0), lz = f.z + Math.cos(f.h) * (o.lead || 0), ly = f.y + look;
  let px = lx - Math.sin(CAMS.yaw) * dist, pz = lz - Math.cos(CAMS.yaw) * dist, py = f.y + hgt;
  const boxes = GAME.camBoxes ? GAME.camBoxes() : [];
  const fr = camRayFrac(lx, ly, lz, px, py, pz, boxes);
  if (fr < 1) { const k = Math.max(0.12, fr - 0.06); px = lx + (px - lx) * k; py = ly + (py - ly) * k + (1 - k) * 0.6; pz = lz + (pz - lz) * k; }
  if (GAME.camGround) py = Math.max(py, GAME.camGround(px, pz) + 0.35);
  const k = camSnap ? 1 : 1 - Math.exp(-dt * 7), kl = camSnap ? 1 : 1 - Math.exp(-dt * 12);
  CAMS.px = lerp(CAMS.px, px, k); CAMS.py = lerp(CAMS.py, py, k); CAMS.pz = lerp(CAMS.pz, pz, k);
  CAMS.lx = lerp(CAMS.lx, lx, kl); CAMS.ly = lerp(CAMS.ly, ly, kl); CAMS.lz = lerp(CAMS.lz, lz, kl);
  CAM.pos[0] = CAMS.px; CAM.pos[1] = CAMS.py; CAM.pos[2] = CAMS.pz; CAM.tgt[0] = CAMS.lx; CAM.tgt[1] = CAMS.ly; CAM.tgt[2] = CAMS.lz;
  CAM.fov = (o.fov || 58) * Math.PI / 180;
  LIGHT.center[0] = f.x + Math.sin(f.h) * 3; LIGHT.center[1] = 0; LIGHT.center[2] = f.z + Math.cos(f.h) * 3;
  camSnap = false;
}
// ----- one simulation step -----
function simStep(dt) {
  CLOCK.t += dt;
  IN.update();
  if (G.phase !== 'play') { if (GAME.idle) GAME.idle(dt); return; }
  G.time += dt; G.clock = LESSON.time.start + G.time * LESSON.time.rate;
  runLater();
  if (IN.take('a')) { const c = GAME.context(); if (c.a) c.a.fn(); }
  if (IN.take('b')) { const c = GAME.context(); if (c.b) c.b.fn(); }
  for (const n of ['jump', 'voice', 'zoom']) if (IN.take(n)) GAME.press(n);
  if (IN.take('finish') && OBJ.mainDone()) { endLesson(true); return; }
  GAME.update(dt);
  if (LESSON.tick) LESSON.tick(dt);
  for (const h of HUMS) if (h.active !== false) updateHuman(h, dt);
  if (G.phase === 'play' && G.clock >= LESSON.time.end) { if (OBJ.mainDone()) endLesson(true); else endLesson(false, LESSON.timeUp || GAME.timeUp || "Time's up."); }
}
function renderAll(dt) {
  for (const p of PRIMS) { SET.dyn[p].clear(); SET.dynN[p].clear(); SET.glass[p].clear(); }
  NPL = 0;
  if (GAME.lights) GAME.lights();
  camUpdate(dt);
  GAME.draw(dt);
  for (const h of HUMS) if (h.active !== false) drawHuman(h);
  renderFrame(SETTINGS.quality);
  if (G.phase === 'play' || G.phase === 'pause') hudFrame(dt);
  drawLabels(dt);
}
let _last = 0, _acc = 0, _fpsT = 0, _fpsN = 0;
function frame(ts) {
  requestAnimationFrame(frame);
  const now = ts / 1000, dt = Math.min(0.05, Math.max(0.001, now - (_last || now))); _last = now;
  try { simStep(dt); } catch (e) { console.error(e); }
  renderAll(dt);
  _fpsN++; _fpsT += dt; if (_fpsT > 1) { RSTAT.fps = _fpsN / _fpsT; _fpsN = 0; _fpsT = 0; }
}
function boot() {
  wireUI(); GAME.init(); atlasUpload(); showMenu();
  if (!TEST) requestAnimationFrame(frame); else { renderAll(0.016); }
}
// ----- test API (window[GAME.api]) -----
const API = {
  start(i) { startLesson(i); renderAll(0.016); return true; },
  step(sec, dt = 1 / 30) { for (let t = 0; t < sec; t += dt) { simStep(dt); if (G.phase !== 'play') break; } return G.phase; },
  render() { renderAll(1 / 30); return RSTAT; },
  input(o) { IN.override = o; },
  press(n) { if (n === 'finish') { if (OBJ.mainDone()) endLesson(true); return; } IN.press(n); },
  hold(n, on) { IN.held[n] = on; },
  state() { return { phase: G.phase, li: G.li, time: +G.time.toFixed(2), clock: fmtClock(G.clock), obj: G.obj.map(o => `${o.done ? 'X' : '-'} ${objText(o)}`), won: G.won, why: G.failWhy, ...(GAME.state ? GAME.state() : {}) }; },
  log() { return G.log.slice(-40); },
  finish(win) { endLesson(win); },
  setQuality(q) { SETTINGS.quality = q; },
  menu() { showMenu(); }
};

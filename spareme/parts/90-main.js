// ---------- camera, main loop, test API ----------
let camSnap = true;
const CAMS = { px: 0, py: 3, pz: 6, lx: 0, ly: 0.6, lz: 0, fov: 58, fx: 0, fs: 0, fixed: null, res: null };
const _cw = { p: [0, 0, 0], t: [0, 0, 0], fov: 58, fx: 0, fs: 0, hold: false };
function camWant(w) {
  const b = BALL, F = G.fr, k = innerHeight > innerWidth * 1.1 ? 1.18 : 1;
  const aim = () => { w.p[0] = b.x * 0.9; w.p[1] = 2.45 * k; w.p[2] = -(b.s - 5.4 * k); w.t[0] = b.x; w.t[1] = 0.5; w.t[2] = -(b.s + 9); w.fov = 56; w.fx = b.x; w.fs = b.s + 6; };
  switch (G.phase) {
    case 'menu': { const a = 0.5 + Math.sin(CLOCK.t * 0.11) * 0.55, cs = F.rack + 1.3; w.p[0] = Math.sin(a) * 5.4 - 1.4; w.p[1] = 1.55; w.p[2] = -(cs - Math.cos(a) * 5.4); w.t[0] = -1.2; w.t[1] = 0.85; w.t[2] = -cs; w.fov = 50; w.fx = 0; w.fs = cs; break; }
    case 'intro': {   // start on the pins, then pull back to the ball
      aim(); const u = smooth(0.5, 0.98, G.pt / INTRO_T), cs = F.rack + 1.3, sw = Math.sin(G.pt * 0.7) * 0.8;
      // (aimed above their heads, so the pins sit in the lower half of the screen, clear of the frame card)
      w.p[0] = lerp(1.5 + sw, w.p[0], u); w.p[1] = lerp(1.7, w.p[1], u); w.p[2] = lerp(-(cs - 5.6 * k), w.p[2], u);
      w.t[0] = lerp(0, w.t[0], u); w.t[1] = lerp(k > 1 ? 1.5 : 2.0, w.t[1], u); w.t[2] = lerp(-cs, w.t[2], u); w.fov = lerp(48, 56, u); w.fx = 0; w.fs = lerp(cs, b.s + 6, u); break; }
    case 'aim': aim(); break;
    case 'roll': case 'settle':
      if (b.inPit || b.done) { w.hold = true; break; }
      w.p[0] = b.x * 0.84; w.p[1] = (2.6 + b.y * 0.45) * k; w.p[2] = -(b.s - 4.9 * k); w.t[0] = b.x + b.vx * 0.25; w.t[1] = 0.45 + b.y * 0.35; w.t[2] = -(b.s + 8.5);
      w.fov = 57 + clamp(b.vs - VCRUISE, -3, 6) * 1.25; w.fx = b.x; w.fs = b.s + 7; break;
    case 'result': case 'over': {   // look back up the lane at whoever is left
      const r = CAMS.res || (CAMS.res = { f: resultFocus(), side: Math.random() < 0.5 ? -1 : 1 }), f = r.f, u = Math.min(1, G.pt / 3.5), cs = Math.min(f[1] + 7.4 - u, F.L + 0.4);
      w.p[0] = f[0] + r.side * (3.0 - u * 0.6); w.p[1] = 2.3 - u * 0.25; w.p[2] = -cs; w.t[0] = f[0]; w.t[1] = 0.85; w.t[2] = -f[1]; w.fov = 48; w.fx = f[0]; w.fs = f[1]; break; }
  }
}
function camUpdate(dt) {
  if (CAMS.fixed) { const F = CAMS.fixed; CAM.pos = [F[0], F[1], F[2]]; CAM.tgt = [F[3], F[4], F[5]]; CAM.fov = (F[6] || 55) * Math.PI / 180; LIGHT.center[0] = F[3]; LIGHT.center[2] = F[5]; CAMS.fx = F[3]; CAMS.fs = -F[5]; return; }
  const w = _cw; w.hold = false; if (G.phase !== 'result' && G.phase !== 'over') CAMS.res = null; camWant(w);
  if (!w.hold) {
    const k = camSnap ? 1 : 1 - Math.exp(-dt * 8), kl = camSnap ? 1 : 1 - Math.exp(-dt * 11);
    CAMS.px = lerp(CAMS.px, w.p[0], k); CAMS.py = lerp(CAMS.py, w.p[1], k); CAMS.pz = lerp(CAMS.pz, w.p[2], k);
    CAMS.lx = lerp(CAMS.lx, w.t[0], kl); CAMS.ly = lerp(CAMS.ly, w.t[1], kl); CAMS.lz = lerp(CAMS.lz, w.t[2], kl);
    CAMS.fov = lerp(CAMS.fov, w.fov, camSnap ? 1 : 1 - Math.exp(-dt * 4)); CAMS.fx = w.fx; CAMS.fs = w.fs;
    camSnap = false;
  }
  CAM.pos[0] = CAMS.px; CAM.pos[1] = CAMS.py; CAM.pos[2] = CAMS.pz; CAM.tgt[0] = CAMS.lx; CAM.tgt[1] = CAMS.ly; CAM.tgt[2] = CAMS.lz;
  CAM.fov = (CAMS.fov + FXS.kick) * Math.PI / 180;
  if (FXS.shake > 0.003) { const sh = FXS.shake; CAM.pos[0] += (Math.random() - 0.5) * sh; CAM.pos[1] += (Math.random() - 0.5) * sh * 0.6; CAM.pos[2] += (Math.random() - 0.5) * sh; }
  LIGHT.center[0] = CAMS.fx; LIGHT.center[1] = 0; LIGHT.center[2] = -CAMS.fs;
}
// ----- one simulation step -----
function simStep(dt) {
  CLOCK.t += dt;
  const inp = IN.read(); let gdt = dt;
  if (G.slowT > 0) { G.slowT -= dt; gdt = dt * 0.25; }   // a beat of slow motion on the first big hit
  gameStep(gdt, inp);
  // camera, particles and HUD timers run on simulation time, so a headless run looks exactly like real play
  camUpdate(dt); fxStep(G.paused ? 0 : dt); UI.tick(dt);
}
function renderAll(dt) {
  for (const p of PRIMS) { SET.dyn[p].clear(); SET.dynN[p].clear(); SET.glass[p].clear(); }
  alleyLights(CAMS.fx, CAMS.fs);
  TGT = SET.dyn; const b = BALL;
  const chase = G.phase === 'roll' || G.phase === 'settle', camS = -CAM.pos[2];
  for (const p of G.pins) if (p.st !== 'out') {
    // a pin standing between the camera and the ball is drawn as a ghost, so the ball is never hidden
    const u = chase ? (p.s - camS) / Math.max(0.5, b.s - camS) : -1;
    TGT = (u > -0.25 && u < 0.86 && Math.abs(p.x - lerp(CAM.pos[0], b.x, clamp(u, 0, 1))) < 1.15) ? SET.glass : SET.dyn; drawPin(p);
  }
  TGT = SET.dyn;
  for (const o of G.props) drawProp(o);
  for (const o of G.hballs) drawProp(o);
  if (!b.done) { drawBall(b, BALLS[SETTINGS.ball]); if (LIGHT.cosmic) { const c = C(BALLS[SETTINGS.ball].col); addPL(b.x, b.y + 0.7, -b.s, 5, c[0] * 1.3 + 0.2, c[1] * 1.3 + 0.2, c[2] * 1.3 + 0.2); } }
  if (G.phase === 'aim') drawAimLine(b.x);
  // where a hop would land, when steering at an edge: green on a lane, red in a gutter
  // (it also shows on the way to a barrier, so the hop can be timed to come down on the pins hiding behind it)
  const st = IN.out.steer;
  if (G.phase === 'roll' && b.launched && !b.air && !b.gutter && !b.inPit && b.s > 0) {
    const sd = Math.sign(st), gap = HALF - sd * (b.x - laneOf(b.x) * PITCH), edge = Math.abs(st) > 0.3 && gap < 2.3;
    const wall = G.props.some(o => o.standing && (o.hard || o.kind === 'box') && o.s > b.s && o.s - b.s < 20 && Math.abs(o.x - b.x) < (o.hw || 0.4) + 0.6);
    if (edge || wall) { const [x, ok] = hopLanding(st), s = b.s + b.vs * HOP_T; if (s < G.fr.L) { const c = ok ? [0.3, 1, 0.45, 1] : [1, 0.25, 0.2, 1], y = floorAt(x, s) + 0.04, pu = 1 + 0.08 * Math.sin(CLOCK.t * 9); TGT = SET.dynN; put('ring', x, y, -s, 0, 0, 0, 1.5 * pu, 1, 1.5 * pu, c); put('cyl', x, y, -s, 0, 0, 0, 0.22, 0.01, 0.22, c); TGT = SET.dyn; } }
  }
  FX.draw();
  renderFrame(SETTINGS.quality);
  UI.frame(); UI.labels();
}
let _last = 0, _fpsT = 0, _fpsN = 0;
function frame(ts) {
  requestAnimationFrame(frame);
  const now = ts / 1000, raw = Math.max(0.001, now - (_last || now)), dt = Math.min(0.05, raw); _last = now;
  try { simStep(dt); } catch (e) { console.error(e); }
  renderAll(dt); AU.update();
  _fpsN++; _fpsT += raw; if (_fpsT > 1) { RSTAT.fps = _fpsN / _fpsT; _fpsN = 0; _fpsT = 0; }   // real frames per second (the step itself is capped at 50 ms)
}
// ----- test API (window.SM) -----
const API = {
  G, BALL, IN, BOT, FRAMES,
  start(fi) { BOT._q.length = 0; startGame(fi); camUpdate(0.016); renderAll(0.016); return this.state(); },
  step(sec, dt = 1 / 60) { for (let t = 0; t < sec - 1e-9; t += dt) simStep(dt); return G.phase; },
  until(phase, max = 120, dt = 1 / 60) { let t = 0; while (G.phase !== phase && t < max) { simStep(dt); t += dt; } return +t.toFixed(2); },
  render() { renderAll(1 / 30); return RSTAT; },
  input(o) { IN.override = o; },
  press() { IN.press(); },
  bot(on, o) { BOT.on = !!on; if (o) Object.assign(BOT, o); BOT._q.length = 0; },
  state() {
    const b = BALL;
    return { phase: G.phase, frame: G.fi + 1, ball: G.sheet[G.fi] ? G.sheet[G.fi].length + 1 : 0, score: sheetScore(G.sheet), sheet: G.sheet.map(r => r.slice()), totals: sheetTotals(G.sheet),
      b: { x: +b.x.toFixed(2), s: +b.s.toFixed(2), y: +b.y.toFixed(2), vx: +b.vx.toFixed(2), vs: +b.vs.toFixed(2), air: b.air, gutter: b.gutter, pit: b.inPit, done: b.done },
      up: G.pins.filter(p => p.st === 'up').map(p => p.n), down: G.pins.filter(p => p.st === 'down').map(p => p.n), rollT: +G.roll.t.toFixed(2), why: G.roll.why, paused: G.paused, last: G.last, stats: G.stats };
  },
  pins() { return G.pins.map(p => ({ n: p.n, st: p.st, x: +p.x.toFixed(2), s: +p.s.toFixed(2), y: +(p.y + (p.hopY || 0)).toFixed(2), lane: p.lane, role: p.role, pose: p.pose, cause: p.cause })); },
  // a whole game (or one practice frame) on the autopilot, with no rendering: returns the sheet and what ended each roll
  playGame(o = {}) {
    SETTINGS.diff = o.diff === undefined ? 1 : o.diff; G.seed = o.seed || 1; Object.assign(BOT, { on: true, err: 0.35, lag: 0.12 }, o.bot || {}); BOT._q.length = 0; G.log = [];
    startGame(o.frame); let t = 0; const dt = o.dt || 1 / 60;
    while (G.phase !== 'over' && t < 2400) { simStep(dt); t += dt; }
    BOT.on = false; const bad = [BALL.x, BALL.s, BALL.vs, ...G.pins.map(p => p.x + p.s)].some(v => !isFinite(v));
    return { score: sheetScore(G.sheet), sheet: G.sheet.map(r => r.join(',')).join(' | '), marks: G.sheet.map((r, i) => sheetMarks(i, r).join('')).join(' '), time: Math.round(t), stats: G.stats, log: G.log, nan: bad, phase: G.phase };
  },
  // test helper: end the current roll at once with n of the standing pins knocked over (for checking the scoring flow)
  force(n) { if (G.phase === 'intro') beginAim(); if (G.phase === 'aim') launch(); let k = 0; for (const p of G.pins) if (p.st === 'up' && k < n) { knockPin(p, 0, 2, 2, 'test'); k++; } G.roll.endT = G.roll.t; G.roll.why = 'test'; G.phase = 'settle'; G.pt = 0; this.until('result', 6); const r = G.last; this.step(RESULT_T + 0.1); return [r.kind, r.n, G.phase, G.fi + 1]; },
  setQuality(q) { SETTINGS.quality = q; }, setDiff(d) { SETTINGS.diff = d; }, setBall(i) { SETTINGS.ball = i; },
  menu() { showMenuScene(); camUpdate(0.016); renderAll(0.016); },
  cam(a) { CAMS.fixed = a || null; camSnap = true; camUpdate(0.016); },
  hud(on) { document.body.classList.toggle('shot', !on); },   // hide every overlay for card art
  rstat() { return RSTAT; }
};
window.SM = API;
function boot() {
  buildArt(); atlasUpload(); UI.wire(); makePins(); showMenuScene();
  camUpdate(0.016);
  if (!TEST) requestAnimationFrame(frame); else renderAll(0.016);
}
boot();

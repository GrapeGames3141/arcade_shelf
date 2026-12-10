// Scripted bots for Operation Blackout.
function _w(t) { OB.step(t); }
function _until(fn, max = 120, dt = 0.25) { let t = 0; while (t < max && G.phase === 'play') { if (fn()) return true; OB.step(dt); t += dt; } return false; }
function _climbFeeder() { OB.tp(FEEDER.x + 0.5, FEEDER.z, -Math.PI / 2); OB.input({ thr: 1, steer: 0 }); _until(() => OB.SQ.mode === 'feeder', 4, 0.1); OB.input(null); return OB.SQ.mode; }
function _steal(n) { for (let k = 0; k < n && OB.SQ.mode === 'feeder'; k++) { OB.doB(); _w(0.55); } }
function _stash() {
  OB.tp(HQ.x, HQ.z + HQ.r + 0.35, Math.PI); OB.input({ thr: 1, steer: 0 }); _until(() => OB.SQ.mode === 'climb' && OB.SQ.y > HOLLOW_Y - 0.1, 3, 0.05); OB.input(null);
  const l = OB.doB(); _w(0.9); OB.press('jump'); _w(1.0); return l;
}
function _rep(i, x) { return Object.assign({ lesson: i, won: G.won, phase: G.phase, clock: fmtClock(G.clock), obj: OB.state().obj, dark: darkCount(), chaos: OB.S.chaos, soaks: OB.S.soaks, zaps: OB.S.zaps, log: G.log.slice(-5) }, x || {}); }
function _gnawOn(id, s) { OB.onWire(id, s); _w(0.05); const l = OB.doA(); _w(OB.WIRES.find(w => w.id === id).primary ? 2.6 : 1.8); return l; }
function runBot(i) {
  OB.start(i); OB.input(null);
  if (i === 0) {
    const m = _climbFeeder(); _steal(3); OB.press('jump'); _w(1.2); const st1 = _stash();
    _climbFeeder(); _steal(3); OB.press('jump'); _w(1.2); _stash();
    const gl = _gnawOn('D_gary'); _w(3);
    // mock Gary from his roof: he comes out after the power cut
    _until(() => OB.GARY.visible, 8); OB.onWire('D_gary', OB.WIRES.find(w => w.id === 'D_gary').L - 0.3, 1); _w(0.5);
    const r = _rep(i, { climbed: m, stashLabel: st1, gnawLabel: gl }); OB.press('finish'); return Object.assign(r, { after: G.phase, won: G.won });
  }
  if (i === 1) {
    // cut early: the 4:00 and 4:15 bonuses should still count when the time comes
    const gl = _gnawOn('S2'); _w(4); _until(() => G.clock >= 16 * 60 + 16, 400, 0.5);
    const r = _rep(i, { gnawLabel: gl }); OB.press('finish'); return Object.assign(r, { after: G.phase, won: G.won });
  }
  if (i === 2) {
    const climbTry = _climbFeeder();   // the baffle should stop this
    OB.input(null); _w(0.3);
    const gl = _gnawOn('S2'); _w(3);
    // leap from Gary's roof onto the feeder
    const H = OB.HOUSES.gary, [rx, rz] = toWorld(H, 0, H.d / 2 - 0.3); Object.assign(OB.SQ, { x: rx, z: rz, y: roofY(H, rx, rz), mode: 'roof', roof: H, act: null }); OB.SQ.h = angTo(rx, rz, FEEDER.x, FEEDER.z); OB.step(0.05);
    const dd = d2(rx, rz, FEEDER.x, FEEDER.z); OB.press('jump'); _until(() => OB.SQ.mode !== 'air', 3, 0.05); const landed = OB.SQ.mode;
    let guard = 0; while (OB.S.stashed < 10 && guard++ < 6 && G.phase === 'play') { Object.assign(OB.SQ, { x: FEEDER.x, z: FEEDER.z, y: FEEDER.top + 0.28, mode: 'feeder', act: null }); _steal(5); OB.press('jump'); _w(1.2); _stash(); }
    const r = _rep(i, { baffled: climbTry, gnawLabel: gl, roofToFeeder: dd.toFixed(1), landed, stashed: OB.S.stashed }); OB.press('finish'); return Object.assign(r, { after: G.phase, won: G.won });
  }
  if (i === 3) {
    _until(() => OB.DOOR.open > 0.6, 120, 0.25); const opened = OB.DOOR.open;
    const gl = _gnawOn('D_shah'); _until(() => OB.DUKE.state === 'loose', 5);
    const [gx, gz] = OB.PARTY.grill; let guard = 0;
    while (!OBJ.isDone('grill') && guard++ < 40 && G.phase === 'play') { const D = OB.DUKE, a = angTo(D.x, D.z, gx, gz); OB.tp(gx + Math.sin(a) * 1.5, gz + Math.cos(a) * 1.5, a); OB.SQ.act = null; _w(0.6); }
    const [tx, tz] = OB.PARTY.table; OB.tp(tx - 1.0, tz, Math.PI / 2); _w(0.05); const cl = OB.doB(); _w(0.8);
    const r = _rep(i, { opened, gnawLabel: gl, duke: OB.DUKE.state, cornLabel: cl }); OB.press('finish'); return Object.assign(r, { after: G.phase, won: G.won });
  }
  if (i === 4) {
    // cut early (the objective), then let the switch-on fizzle play out
    _w(2); OB.onWire('S4'); const gl = OB.doA(); _w(3.5); const t0 = G.time;
    _until(() => OB.XMAS.lit || G.phase !== 'play', 60, 0.25); _w(5);
    return _rep(i, { gnawLabel: gl, lit: OB.XMAS.lit, secsToSwitchOn: Math.round(G.time - t0) });
  }
}

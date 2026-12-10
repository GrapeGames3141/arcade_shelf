// ---------- Gus, Chief Engineer (unlicensed) ----------
const GUSK = { R: 0.28, walk: 1.75, back: 0.9, turn: 2.8, swim: 3.0, dive: 3.6, scurry: 3.5, zoomT: 1.8, zoomCd: 3.2, heavyK: 0.62, diveT: 3.5 };
const GUS = { x: 0, z: 0, y: 0, h: 0, spd: 0, ph: 0, mode: 'walk', modeT: 0, modeD: 0, onDone: null, carry: null, swim: false, dive: 0, zoomT: 0, zoomCd: 0, hop: null, stun: 0, slapT: 0, wl: null, bob: 0, gnaw: null, sel: null };
const GCOL = { fur: C('#7a5436'), furD: C('#5e3f28'), belly: C('#a07a55'), tail: C('#3b2c24'), teeth: C('#f0a23a'), nose: C('#1f1612'), foot: C('#3b2c24') };
function gusReset(x, z, h) { Object.assign(GUS, { x, z, h, y: supportAt(x, z, 1), spd: 0, mode: 'walk', modeT: 0, modeD: 0, onDone: null, carry: null, swim: false, dive: 0, zoomT: 0, zoomCd: 0, hop: null, stun: 0, gnaw: null }); }
const gusBusy = () => GUS.mode !== 'walk';
function gusSetMode(m, dur, onDone) { GUS.mode = m; GUS.modeT = 0; GUS.modeD = dur || 0; GUS.onDone = onDone || null; }
function gusMouth(out = [0, 0, 0]) { const r = 0.5; out[0] = GUS.x + Math.sin(GUS.h) * r; out[1] = GUS.y + (GUS.swim ? 0.12 : 0.22); out[2] = GUS.z + Math.cos(GUS.h) * r; return out; }
function gusAhead(d) { return [GUS.x + Math.sin(GUS.h) * d, GUS.z + Math.cos(GUS.h) * d]; }
function gusUpdate(dt) {
  const g = GUS; g.modeT += dt; g.zoomCd = Math.max(0, g.zoomCd - dt); g.slapT = Math.max(0, g.slapT - dt); g.bob += dt;
  g.dive = Math.max(0, g.dive - dt);
  if (g.mode === 'stun') { g.spd = 0; if (g.modeT > g.modeD) g.mode = 'walk'; return; }
  if (g.mode === 'hop') {
    const j = g.hop, t = clamp(g.modeT / 0.45, 0, 1);
    g.x = lerp(j.x0, j.x1, t); g.z = lerp(j.z0, j.z1, t); g.y = lerp(j.y0, j.y1, t) + Math.sin(t * Math.PI) * 0.45;
    if (t >= 1) { g.mode = 'walk'; settleGus(); if (j.land) j.land(); }
    return;
  }
  if (g.modeD && g.modeT >= g.modeD) { const f = g.onDone; g.mode = 'walk'; g.onDone = null; if (f) f(); }
  let thr = IN.thr, steer = IN.steer;
  if (g.mode === 'gnaw') { if (Math.abs(thr) > 0.4 && g.modeT > 0.3) { g.mode = 'walk'; g.gnaw = null; pop(g.x, g.y + 0.6, g.z, 'stopped gnawing', 'cat'); } else { thr = 0; steer = 0; } }
  else if (g.mode !== 'walk') { thr = 0; steer = 0; }
  if (g.zoomT > 0) { g.zoomT -= dt; thr = Math.max(thr, 0.85); }
  const wl = waterLevelAt(g.x, g.z), ground = supportAt(g.x, g.z, g.y + 0.05, g.swim ? 0.5 : 0.32);
  const depth = wl !== null ? wl - ground : 0;
  g.wl = wl; g.swim = depth > 0.26;
  if (!g.swim) g.dive = 0;
  const heavy = g.carry && g.carry.heavy ? GUSK.heavyK : 1;
  let top = g.swim ? (g.dive > 0 ? GUSK.dive : GUSK.swim) * heavy : (g.zoomT > 0 ? GUSK.scurry : GUSK.walk * heavy);
  if (thr < 0) top = GUSK.back;
  g.spd = damp(g.spd, thr * top, thr === 0 ? 7 : 5, dt);
  g.h = angWrap(g.h + steerTurn(GUSK.turn * (g.swim ? 0.85 : 1), steer, g.spd, 3) * dt);
  const p = { x: g.x + Math.sin(g.h) * g.spd * dt, z: g.z + Math.cos(g.h) * g.spd * dt };
  collideCircle(p, GUSK.R, g.y, g.swim ? 0.5 : 0.32, treeSolids());
  // pool rim: getting out of the pool needs a hop
  const inP = (x, z) => x > POOL.x0 && x < POOL.x1 && z > POOL.z0 && z < POOL.z1;
  if (inP(g.x, g.z) && !inP(p.x, p.z) && g.swim) { p.x = clamp(p.x, POOL.x0 + 0.05, POOL.x1 - 0.05); p.z = clamp(p.z, POOL.z0 + 0.05, POOL.z1 - 0.05); g.edge = true; } else g.edge = false;
  g.x = p.x; g.z = p.z;
  settleGus(dt);
  g.ph += dt * Math.abs(g.spd) * (g.swim ? 2.2 : 5.5);
  if (g.zoomT > 0 && rnd() < dt * 5) pop(g.x, g.y + 0.6, g.z, pick(['scurry', 'SCURRY', 'pitter']), 'cat');
}
function settleGus(dt = 0.016) {
  const g = GUS, wl = waterLevelAt(g.x, g.z), ground = supportAt(g.x, g.z, g.y + 0.05, g.swim ? 0.5 : 0.32);
  if (wl !== null && wl - ground > 0.26) { const want = g.dive > 0 ? Math.max(ground + 0.12, wl - 0.5) : wl - 0.14; g.y = damp(g.y, want, 8, dt); g.swim = true; }
  else { g.y = ground > g.y ? ground : Math.max(ground, g.y - dt * 4); g.swim = false; }
}
function gusZoom() { if (GUS.zoomCd > 0 || gusBusy() || GUS.swim) return false; GUS.zoomT = GUSK.zoomT; GUS.zoomCd = GUSK.zoomCd; AU.sfx('zoom'); return true; }
function gusHop(land) {
  if (gusBusy()) return false;
  const g = GUS;
  if (g.swim && !g.edge && !(g.carry && g.carry.heavy)) {   // in open water JUMP dives
    if (g.dive > 0) { g.dive = 0; return true; }
    g.dive = GUSK.diveT; AU.sfx('dive', g.x, g.z); pop(g.x, g.y + 0.5, g.z, 'DIVE', 'cat'); return true;
  }
  let x1 = g.x + Math.sin(g.h) * 0.95, z1 = g.z + Math.cos(g.h) * 0.95;
  const p = { x: x1, z: z1 }; collideCircle(p, GUSK.R, g.y + 0.5, 0.0); x1 = p.x; z1 = p.z;
  g.hop = { x0: g.x, z0: g.z, y0: g.y, x1, z1, y1: supportAt(x1, z1, g.y + 0.55, 0), land };
  gusSetMode('hop', 0); AU.sfx('hop', g.x, g.z); return true;
}
// ---------- model ----------
function drawGus() {
  const g = GUS, sw = g.swim, dv = g.dive > 0, mv = Math.abs(g.spd) > 0.15;
  if (g.mode === 'stun' && Math.floor(CLOCK.t * 10) % 2) return;
  const wob = !sw && mv ? Math.sin(g.ph) * 0.06 : 0, bob = sw ? Math.sin(g.bob * 3) * 0.015 : 0;
  pushXf(g.x, g.y + bob, g.z, g.h, sw ? -0.05 : 0, wob, 1);
  const gnaw = g.mode === 'gnaw', build = g.mode === 'build' || g.mode === 'scoop';
  // body: pear-shaped, heavy at the hips, a lighter belly and chest
  const fur = dv ? shade(GCOL.fur, 0.6) : GCOL.fur;
  put('sph', 0, 0.25, -0.1, 0, 0, 0, 0.54, 0.46, 0.56, fur);            // hips
  put('sph', 0, 0.24, 0.1, 0, 0.25, 0, 0.42, 0.38, 0.44, fur);          // chest
  put('sph', 0, 0.36, -0.06, 0, 0, 0, 0.36, 0.14, 0.42, shade(fur, 1.08));   // a lighter back where the sun hits
  put('sph', 0, 0.15, 0.06, 0, 0, 0, 0.36, 0.26, 0.46, GCOL.belly);
  // tail: a fur base, then the scaly oval paddle with a crosshatch
  const ts = g.mode === 'slap' ? Math.sin(Math.min(1, g.modeT * 6) * Math.PI) * 1.1 : (sw ? Math.sin(g.ph) * 0.18 : 0.05);
  put('sph', 0, 0.13, -0.34, 0, 0, 0, 0.22, 0.14, 0.2, fur);
  pushXf(0, 0.11, -0.38, 0, -ts, 0, 1);
  put('sph', 0, 0, -0.26, 0, 0, 0, 0.32, 0.055, 0.56, GCOL.tail);
  for (let k = 0; k < 4; k++) { box(0, 0.029, -0.08 - k * 0.1, 0.24 - Math.abs(k - 1.5) * 0.04, 0.004, 0.008, shade(GCOL.tail, 0.7)); }
  for (const sx of [-0.06, 0, 0.06]) box(sx, 0.029, -0.24, 0.006, 0.004, 0.36, shade(GCOL.tail, 0.7));
  popXf();
  // feet: small front paws, big webbed back feet with toes
  for (const [fx, fz, o] of [[0.15, 0.2, 0], [-0.15, 0.2, Math.PI], [0.19, -0.18, Math.PI], [-0.19, -0.18, 0]]) {
    const s = mv ? Math.sin(g.ph + o) * 0.08 : 0, front = fz > 0, up = gnaw && front ? 0.16 : build && front ? 0.1 : 0;
    if (front) put('sph', fx, 0.05 + up, fz + s, 0, 0, 0, 0.09, 0.07, 0.1, GCOL.foot);
    else { put('sph', fx, 0.035, fz + s + 0.03, 0, 0, 0, 0.16, 0.05, 0.24, GCOL.foot); for (let t = -1; t <= 1; t++) sph(fx + t * 0.05, 0.03, fz + s + 0.15, 0.025, shade(GCOL.foot, 0.8)); put('sph', fx, 0.1, fz + s - 0.04, 0, 0, 0, 0.16, 0.16, 0.18, fur); }
  }
  for (const sd of [-1, 1]) { const up = gnaw ? 0.12 : g.carry ? 0.08 : 0; sph(sd * 0.1, 0.17 + up, 0.27, 0.045, GCOL.furD); put('sph', sd * 0.09, 0.14 + up, 0.31, 0, 0, 0, 0.06, 0.04, 0.05, GCOL.foot); }
  // head: rounder, with big eyes (two highlights), cheeks, whiskers and the famous teeth
  pushXf(0, 0.3, 0.3, 0, gnaw ? 0.25 + Math.sin(CLOCK.t * 30) * 0.08 : sw ? -0.2 : 0, 0, 1);
  sph(0, 0.01, 0.01, 0.165, GCOL.fur);
  for (const sd of [-1, 1]) put('sph', sd * 0.055, -0.045, 0.12, 0, 0, 0, 0.12, 0.1, 0.11, GCOL.belly);
  put('sph', 0, 0.0, 0.18, 0, 0, 0, 0.075, 0.05, 0.05, GCOL.nose); sph(0.012, 0.012, 0.2, 0.01, C('#ffffff', 0.6));
  const blink = (CLOCK.t % 3.7) < 0.09;
  for (const s2 of [-1, 1]) {
    if (blink) put('box', s2 * 0.072, 0.065, 0.13, 0, 0, 0, 0.05, 0.008, 0.01, C('#140e0a'));
    else { put('sph', s2 * 0.072, 0.065, 0.12, 0, s2 * 0.3, 0, 0.055, 0.062, 0.04, C('#140e0a')); sph(s2 * 0.072 + 0.014, 0.08, 0.14, 0.013, C('#ffffff', 0.9)); sph(s2 * 0.072 - 0.008, 0.052, 0.142, 0.006, C('#ffffff', 0.8)); }
    put('box', s2 * 0.072, 0.115, 0.125, 0, 0, s2 * 0.15, 0.05, 0.01, 0.012, GCOL.furD);
    sph(s2 * 0.12, 0.13, -0.02, 0.04, GCOL.furD); sph(s2 * 0.12, 0.13, -0.005, 0.022, C('#c48a7a'));
    for (let k = 0; k < 2; k++) put('box', s2 * 0.13, -0.03 + k * 0.025, 0.14, 0, s2 * 0.35, s2 * (k ? -0.1 : 0.12), 0.1, 0.004, 0.004, C('#f0e6d6'));
  }
  box(-0.02, -0.105, 0.165, 0.035, 0.07, 0.022, GCOL.teeth); box(0.02, -0.105, 0.165, 0.035, 0.07, 0.022, GCOL.teeth);
  box(0, -0.105, 0.177, 0.004, 0.07, 0.004, shade(GCOL.teeth, 0.7));
  if (g.hat) { put('sph', 0, 0.13, -0.01, 0, 0, 0, 0.27, 0.17, 0.27, C('#f2c230')); cyl(0, 0.115, 0.05, 0.15, 0.015, C('#f2c230')); box(0, 0.2, -0.01, 0.03, 0.04, 0.24, shade(C('#f2c230'), 0.88)); }
  popXf();
  popXf();
  if (g.carry) { const m = gusMouth(); g.carry.drawAt(m[0], m[1], m[2], g.h + Math.PI / 2, true); }
}

// ---------- Tucker, a golden retriever who is helping ----------
const DOGK = { R: 0.36, walk: 2.5, back: 1.3, turn: 3.0, zoom: 6.4, zoomT: 2.2, zoomCd: 3.6, jumpT: 0.55, jumpD: 2.1, jumpH: 0.75 };
const DOG = { x: 0, z: 0, y: 0, h: 0, spd: 0, ph: 0, mode: 'walk', modeT: 0, modeD: 0, carry: null, wet: 0, stink: 0, mud: 0, zoomT: 0, zoomCd: 0, wag: 0, jump: null, sitWhy: '', headYaw: 0, look: null, timeout: 0, onDone: null, tongue: 0, barkT: 0, roll: 0 };
const DOGCOL = { fur: C('#dba54a'), furL: C('#f0cf86'), nose: C('#2a1d18'), collar: C('#c8332f'), tongue: C('#e9798a'), mud: C('#6a4a2c'), stink: C('#7fae3a') };
function dogReset(x, z, h) { Object.assign(DOG, { x, z, y: 0, h, spd: 0, mode: 'walk', modeT: 0, carry: null, wet: 0, stink: 0, mud: 0, zoomT: 0, zoomCd: 0, jump: null, timeout: 0, onDone: null, roll: 0 }); }
const dogBusy = () => DOG.mode !== 'walk' && DOG.mode !== 'sit';
function dogMouth(out = [0, 0, 0]) { const r = DOG.mode === 'dig' ? 0.66 : 0.78, y = DOG.mode === 'dig' ? 0.36 : DOG.mode === 'sit' ? 0.82 : 0.7; out[0] = DOG.x + Math.sin(DOG.h) * r; out[1] = DOG.y + y; out[2] = DOG.z + Math.cos(DOG.h) * r; return out; }
function dogAhead(d) { return [DOG.x + Math.sin(DOG.h) * d, DOG.z + Math.cos(DOG.h) * d]; }
function dogSetMode(m, dur, onDone) { DOG.mode = m; DOG.modeT = 0; DOG.modeD = dur || 0; DOG.onDone = onDone || null; }
function dogUpdate(dt) {
  const d = DOG; d.modeT += dt; d.zoomCd = Math.max(0, d.zoomCd - dt); d.barkT = Math.max(0, d.barkT - dt);
  d.wet = Math.max(0, d.wet - dt * 0.035); d.stink = Math.max(0, d.stink - dt * 0.006); d.mud = Math.max(0, d.mud - dt * 0.004);
  d.wag += dt * (d.mode === 'timeout' ? 3 : 14);
  d.tongue = damp(d.tongue, d.spd > 3 || d.mode === 'sit' ? 1 : 0.3, 4, dt);
  if (d.mode === 'timeout') { d.timeout -= dt; d.spd = 0; if (d.timeout <= 0) { d.mode = 'walk'; narr('Released from the porch. Back to work.'); } return; }
  if (d.mode === 'jump') {
    const j = d.jump, t = clamp(d.modeT / DOGK.jumpT, 0, 1);
    d.x = lerp(j.x0, j.x1, t); d.z = lerp(j.z0, j.z1, t); d.y = lerp(j.y0, j.y1, t) + Math.sin(t * Math.PI) * DOGK.jumpH;
    const p = { x: d.x, z: d.z }; collideCircle(p, DOGK.R, d.y + 0.3, 0.9); d.x = p.x; d.z = p.z;
    if (t >= 1) { d.y = supportAt(d.x, d.z, d.y + 0.1); d.mode = 'walk'; if (j.land) j.land(); AU.sfx('land', d.x, d.z); }
    return;
  }
  if (d.modeD && d.modeT >= d.modeD && d.mode !== 'sit') { const f = d.onDone; d.mode = 'walk'; d.onDone = null; if (f) f(); }
  let thr = IN.thr, steer = IN.steer;
  if (d.mode === 'sit') { if (Math.abs(thr) > 0.25 && d.modeT > 0.35) { const f = d.onDone; d.mode = 'walk'; d.onDone = null; if (f) f('stand'); } else { thr = 0; steer *= 0.0; } }
  else if (d.mode !== 'walk') { thr = 0; steer = 0; }
  if (d.zoomT > 0) { d.zoomT -= dt; thr = Math.max(thr, 0.85); }
  const heavy = d.carry && d.carry.heavy ? 0.62 : 1;
  const top = d.zoomT > 0 ? DOGK.zoom : thr >= 0 ? DOGK.walk * heavy : DOGK.back;
  const want = thr * top;
  d.spd = damp(d.spd, want, thr === 0 ? 10 : 6, dt);
  d.h = angWrap(d.h + steerTurn(d.zoomT > 0 ? 2.4 : DOGK.turn, steer, d.spd, 3.5) * dt);
  const p = { x: d.x + Math.sin(d.h) * d.spd * dt, z: d.z + Math.cos(d.h) * d.spd * dt };
  collideCircle(p, DOGK.R, d.y);
  // the head sticks out past the body circle: keep it out of fences and walls too
  { const hx = p.x + Math.sin(d.h) * 0.62, hz = p.z + Math.cos(d.h) * 0.62, hq = { x: hx, z: hz }; collideCircle(hq, 0.28, d.y); p.x += hq.x - hx; p.z += hq.z - hz; collideCircle(p, DOGK.R, d.y); }
  d.x = p.x; d.z = p.z;
  const sup = supportAt(d.x, d.z, d.y);
  d.y = sup > d.y ? sup : Math.max(sup, d.y - dt * 4);
  d.ph += dt * Math.abs(d.spd) * 3.4;
  if (d.zoomT > 0 && rnd() < dt * 6) pop(d.x, d.y + 0.9, d.z, pick(['ZOOM', 'NYOOM', 'zoom!']), 'cat');
  // head looks at the nearest interesting thing
  let yaw = 0; if (d.look) yaw = clamp(angWrap(angTo(d.x, d.z, d.look[0], d.look[1]) - d.h), -1.0, 1.0);
  d.headYaw = damp(d.headYaw, yaw, 6, dt);
}
function dogZoom() { if (DOG.zoomCd > 0 || dogBusy()) return false; DOG.zoomT = DOGK.zoomT; DOG.zoomCd = DOGK.zoomCd; AU.sfx('zoom'); return true; }
// jump: forward hop; a person in front makes it a greeting (handled by the game)
function dogJump(land) {
  if (dogBusy() && DOG.mode !== 'sit') return false;
  const d = DOG; let dist = DOGK.jumpD * (d.spd > 3 ? 1.35 : 1);
  let x1 = d.x + Math.sin(d.h) * dist, z1 = d.z + Math.cos(d.h) * dist;
  const p = { x: x1, z: z1 }; collideCircle(p, DOGK.R, 0.9, 0.0); x1 = p.x; z1 = p.z;
  d.jump = { x0: d.x, z0: d.z, y0: d.y, x1, z1, y1: supportAt(x1, z1, 0.95, 0.0), land };
  dogSetMode('jump', 0); AU.sfx('jump', d.x, d.z); return true;
}
// ---------- model (Staff Training pet rules: big head, big eyes with highlights, muzzle puff, chubby legs, round parts drawn smooth) ----------
function drawDog() {
  const d = DOG, wetK = clamp(1 - d.wet * 0.35, 0.65, 1);
  let fur = shade(DOGCOL.fur, wetK), furL = shade(DOGCOL.furL, wetK), furD = shade(DOGCOL.fur, 0.82 * wetK);
  if (d.stink > 0.3) fur = [lerp(fur[0], 0.55, 0.25), lerp(fur[1], 0.55, 0.2), lerp(fur[2], 0.25, 0.25), 0];
  const m = d.mode, t = d.modeT, sit = m === 'sit' || m === 'timeout', dig = m === 'dig', eat = m === 'eat';
  const moving = Math.abs(d.spd) > 0.2, ph = d.ph, gal = d.spd > 3.5;
  let bodyRx = 0, bodyRz = 0, bob = moving ? Math.abs(Math.sin(ph)) * (gal ? 0.06 : 0.025) : 0;
  if (sit) bodyRx = -0.5; if (dig) bodyRx = 0.3; if (eat) bodyRx = 0.22;
  if (m === 'shake') bodyRz = Math.sin(t * 40) * 0.35 * (1 - t);
  if (m === 'roll') bodyRz = t / d.modeD * TAU * 2;
  if (m === 'bath') bodyRz = Math.sin(t * 9) * 0.1;
  pushXf(d.x, d.y + bob + (m === 'roll' ? 0.15 : 0), d.z, d.h, 0, 0, 1);
  pushXf(0, 0.42, 0, 0, bodyRx, bodyRz, 1);
  // one soft body: chest, belly and rump blended
  put('sph', 0, 0.04, -0.02, 0, 0, 0, 0.5, 0.44, 0.86, fur);
  sph(0, 0.07, 0.24, 0.235, fur); sph(0, 0.06, -0.27, 0.22, fur);
  put('sph', 0, -0.03, 0.2, 0, 0, 0, 0.32, 0.3, 0.34, furL);   // chest fluff
  if (d.mud > 0.15) { sph(0.17, 0.12, 0.05, 0.11, DOGCOL.mud, 0.6); sph(-0.15, 0.03, -0.24, 0.09, DOGCOL.mud, 0.6); sph(0.04, 0.24, -0.1, 0.08, DOGCOL.mud, 0.5); }
  // chubby legs: a ball at each shoulder and hip, a tapered leg, an oval paw
  TGT = SET.dynN;
  const legs = [[0.14, 0.24, 0], [-0.14, 0.24, Math.PI], [0.15, -0.26, Math.PI + (gal ? 0.6 : 0)], [-0.15, -0.26, gal ? 0.6 : 0]];
  for (let i = 0; i < 4; i++) {
    const [lx, lz, off] = legs[i], front = lz > 0;
    let sw = moving ? Math.sin(ph + off) * (gal ? 0.7 : 0.42) : 0;
    if (dig && front) sw = Math.sin(t * 22 + off) * 0.9;
    let fx = lx * 0.95, fy = -0.4, fz = lz + Math.sin(sw) * 0.28, lift = moving ? Math.max(0, Math.sin(ph + off + 1.2)) * 0.05 : 0;
    if (sit && !front) { fx = lx * 1.25; fy = -0.12; fz = lz + 0.3; }
    if (sit && front) { fy = -0.56; fz = lz + 0.14; }
    if (m === 'roll') fy = 0.35;
    sph(lx, -0.02, lz, front ? 0.1 : 0.115, fur);
    limb(lx, -0.02, lz, fx, fy + 0.06 + lift, fz, front ? 0.075 : 0.082, fur);
    put('sph', fx, fy + 0.035 + lift, fz + 0.04, 0, 0, 0, 0.11, 0.07, 0.14, furL);
  }
  // tail: a smooth plume curling up from the rump
  const wag = Math.sin(d.wag) * (sit ? 0.35 : 0.55), down = m === 'timeout' ? -0.35 : 0;
  const tp = [[0, 0.12, -0.42], [wag * 0.12, 0.2 + down * 0.5, -0.56], [wag * 0.28, 0.34 + down, -0.66], [wag * 0.4, 0.47 + down, -0.62]];
  for (let i = 0; i < 3; i++) { const a = tp[i], b = tp[i + 1]; limb(a[0], a[1], a[2], b[0], b[1], b[2], 0.06 - i * 0.006, i ? furL : fur); sph(b[0], b[1], b[2], 0.06 - i * 0.006, i ? furL : fur); }
  TGT = SET.dyn;
  // neck + head (bigger, friendlier)
  pushXf(0, 0.17, 0.36, d.headYaw, dig ? 0.5 : eat ? 0.7 : sit ? 0.45 : -0.08, 0, 1);
  sph(0, 0.04, -0.02, 0.15, fur);
  cyl(0, 0.0, 0.01, 0.138, 0.035, DOGCOL.collar, 0.45); sph(0, -0.05, 0.13, 0.025, C('#e8c45a'));
  if (DOG.ribbon) { put('cyl', 0, -0.06, 0.15, 0, Math.PI / 2, 0, 0.13, 0.02, 0.13, C('#2c5fc7')); box(0, -0.15, 0.155, 0.06, 0.14, 0.01, C('#2c5fc7')); }
  pushXf(0, 0.25, 0.12, 0, 0, 0, 1);
  sph(0, 0, 0, 0.205, fur);
  put('sph', 0, 0.075, 0.03, 0, 0, 0, 0.3, 0.16, 0.3, furL);   // forehead blaze
  // muzzle puffs, nose, mouth
  for (const sd of [-1, 1]) put('sph', sd * 0.05, -0.07, 0.17, 0, 0, 0, 0.12, 0.1, 0.11, furL);
  put('sph', 0, -0.035, 0.235, 0, 0, 0, 0.075, 0.055, 0.05, DOGCOL.nose); sph(0.015, -0.02, 0.26, 0.012, C('#ffffff', 0.6));
  if (!d.carry && d.tongue > 0.5) put('sph', 0.01, -0.13, 0.19, 0, -0.3, 0, 0.06, 0.03, 0.08, DOGCOL.tongue);
  // big eyes with two highlights, brows
  const blink = (CLOCK.t * 0.7 % 4) < 0.08;
  for (const sd of [-1, 1]) {
    if (blink) put('box', sd * 0.085, 0.04, 0.175, 0, 0, 0, 0.06, 0.008, 0.01, C('#1f1612'));
    else { put('sph', sd * 0.085, 0.04, 0.165, 0, sd * 0.25, 0, 0.068, 0.078, 0.05, C('#2a1a12')); sph(sd * 0.085 + 0.016, 0.06, 0.188, 0.016, C('#ffffff', 0.9)); sph(sd * 0.085 - 0.01, 0.025, 0.19, 0.008, C('#ffffff', 0.8)); }
    put('box', sd * 0.085, 0.105, 0.17, 0, 0, sd * (m === 'timeout' ? -0.3 : 0.12), 0.06, 0.012, 0.014, furD);
    put('sph', sd * 0.13, -0.03, 0.14, 0, 0, 0, 0.05, 0.028, 0.02, C('#f08a8a', 0.15));
  }
  // floppy ears with round tips
  for (const sd of [-1, 1]) { const fl = moving ? Math.sin(ph * 2) * 0.15 : 0; pushXf(sd * 0.17, 0.06, -0.02, 0, 0.1, sd * (0.32 + fl), 1); put('sph', 0, -0.11, 0, 0, 0, 0, 0.09, 0.24, 0.15, furD); popXf(); }
  popXf(); popXf(); popXf(); popXf();
  // stink lines and drips
  if (d.stink > 0.25 && Math.floor(CLOCK.t * 8) % 2 === 0) for (let i = 0; i < 3; i++) { const a = CLOCK.t * 1.5 + i * 2.1; sph(d.x + Math.sin(a) * 0.3, d.y + 0.9 + ((CLOCK.t * 0.6 + i * 0.33) % 1) * 0.6, d.z + Math.cos(a) * 0.3, 0.035, DOGCOL.stink); }
  if (d.wet > 0.3) for (let i = 0; i < 2; i++) sph(d.x + Math.sin(i * 3 + CLOCK.t) * 0.25, d.y + 0.2 + ((CLOCK.t * 1.4 + i * 0.5) % 1) * -0.2 + 0.2, d.z + Math.cos(i * 3) * 0.25, 0.025, C('#9fd0f0'));
  if (d.carry && d.carry.drawAt) { const mo = dogMouth(); d.carry.drawAt(mo[0], mo[1], mo[2], d.h + Math.PI / 2); }
}

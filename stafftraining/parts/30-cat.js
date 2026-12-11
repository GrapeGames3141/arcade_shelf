// ---------- the cat: movement, jumping, platforms, drawing ----------
const COATS = [
  { name: 'Orange tabby', body: C('#f29a48'), chest: C('#fff3e1'), head: C('#f3a04c'), muzzle: C('#fff6ea'), ear: C('#eb9442'), paw: C('#fff3e1'), tail: C('#e88f3e'), eye: '#7fcf4f', stripe: C('#df8636'), tip: C('#fff3e1') },
  { name: 'Tuxedo', body: C('#2c2c38'), chest: C('#f7f7f2'), head: C('#2c2c38'), muzzle: C('#f7f7f2'), ear: C('#2c2c38'), paw: C('#f7f7f2'), tail: C('#2c2c38'), eye: '#f2cf3a', tip: C('#f7f7f2') },
  { name: 'Gray', body: C('#9aa1ab'), chest: C('#d4d8de'), head: C('#9aa1ab'), muzzle: C('#e4e7eb'), ear: C('#8a919b'), paw: C('#d4d8de'), tail: C('#8a919b'), eye: '#f2a83a', stripe: C('#858c96') },
  { name: 'Siamese', body: C('#efe4cf'), chest: C('#f7f0e2'), head: C('#e8dbc2'), muzzle: C('#6b5444'), ear: C('#6b5444'), paw: C('#6b5444'), tail: C('#6b5444'), eye: '#5ab4ec' }
];
const CATK = { R: 0.15, S: 1.18, walk: 1.25, trot: 2.7, back: 0.9, zoom: 5.8, turn: 3.3, zoomDur: 3.6, zoomCd: 5, jumpRise: 1.36 };
const CAT = {
  x: 0, z: 0, y: 0, vy: 0, h: 0, vx: 0, vz: 0, speed: 0, mode: 'free', coat: 0,
  zoomT: 0, zoomCd: 0, edgeT: 0, gait: 0, idleT: 0, bump: 0, headYaw: 0, headPitch: 0, blink: 0, lookAt: null,
  act: null, jump: null, sit: null, heldBy: null, flee: null, fur: null,
  pose: { sit: 0, loaf: 0, crouch: 0, belly: 0, long: 0, arch: 0, ears: 0, tailUp: 0.5, puff: 0, eye: 1, pupil: 0.4, paw: 0, pawSide: 1, lean: 0, wig: 0, hack: 0 },
  dignity: 100, meals: 0, lastMove: 0
};
function catReset(x, z, h, y = 0) {
  Object.assign(CAT, { x, z, y, vy: 0, h, vx: 0, vz: 0, speed: 0, mode: 'free', zoomT: 0, zoomCd: 0, edgeT: 0, idleT: 0, bump: 0, act: null, jump: null, sit: null, heldBy: null, flee: null, dignity: 100, meals: 0, lookAt: null, hideAt: null });
  for (const k in CAT.pose) CAT.pose[k] = 0; CAT.pose.tailUp = 0.5; CAT.pose.eye = 1; CAT.pose.pupil = 0.4; CAT.pose.pawSide = 1;
}
const catFwd = () => [Math.sin(CAT.h), Math.cos(CAT.h)];
function catBusy() { return CAT.mode === 'jump' || CAT.mode === 'act' || CAT.mode === 'held' || CAT.mode === 'flee' || CAT.mode === 'hack'; }

function startJump(tx, ty, tz, wiggle) {
  const c = CAT, d = d2(c.x, c.z, tx, tz), rise = ty - c.y;
  c.jump = { t: -(wiggle ? 0.22 : 0), dur: 0.36 + 0.1 * Math.max(0, rise) + 0.08 * d, x0: c.x, y0: c.y, z0: c.z, x1: tx, y1: ty, z1: tz, apex: Math.max(c.y, ty) + 0.18 + 0.14 * d };
  c.mode = 'jump'; c.sit = null; c.vx = c.vz = 0; c.vy = 0; if (d > 0.05) c.h = angTo(c.x, c.z, tx, tz);
  if (!wiggle) AU.hop();
}
function catJump() {
  const c = CAT; if (c.mode === 'held' && LESSON && LESSON.onWriggle) { LESSON.onWriggle(); return false; }   // squirm free (55-systems.js)
  if (catBusy() || c.mode === 'hidden') return false;
  if (c.sit) catRelease();
  // straight ahead first, then a little to either side: a narrow wall shelf is easy to miss by a few degrees
  for (const off of [0, 0.2, -0.2, 0.4, -0.4]) { const fx = Math.sin(c.h + off), fz = Math.cos(c.h + off);
  for (const dist of [0.3, 0.5, 0.7, 0.9, 1.1, 1.3]) {
    const px = c.x + fx * dist, pz = c.z + fz * dist; const t = topAt(px, pz, c.y + CATK.jumpRise);
    if (t.f && t.y > c.y + 0.12) {
      if (off && t.f.top < 0.3) continue;   /* only aim off to the side for something worth climbing */
      const b = t.f, mx = Math.min(0.14, (b.x1 - b.x0) / 2), mz = Math.min(0.14, (b.z1 - b.z0) / 2);
      const lx = clamp(px + fx * 0.16, b.x0 + mx, b.x1 - mx), lz = clamp(pz + fz * 0.16, b.z0 + mz, b.z1 - mz);
      if (!pathClear(c.x, c.z, lx, lz)) break;   // that furniture is on the far side of a wall or a closed door
      const tt = topAt(lx, lz, c.y + CATK.jumpRise);
      startJump(lx, tt.y, lz, true); return true;
    }
  } }
  const [fx, fz] = catFwd();
  // nothing to climb: pounce forward
  let hop = 0.9; while (hop > 0.05 && !pathClear(c.x, c.z, c.x + fx * (hop + CATK.R), c.z + fz * (hop + CATK.R))) hop -= 0.15;   // shorten the pounce to stop short of a wall
  hop = Math.max(0, hop);
  const p = { x: c.x + fx * hop, z: c.z + fz * hop }; const s = supportAt(p.x, p.z, c.y); collideCat(p, CATK.R, s.y);
  if (!pathClear(c.x, c.z, p.x, p.z)) { p.x = c.x; p.z = c.z; }
  startJump(p.x, supportAt(p.x, p.z, c.y).y, p.z, false); return true;
}
function catSit(kind, ref, x, z, y, h) {
  const c = CAT; c.mode = 'sit'; c.sit = { kind, ref, t: 0 }; c.vx = c.vz = 0; c.zoomT = 0;
  if (x !== undefined) { c.x = x; c.z = z; c.y = y; if (h !== undefined) c.h = h; }
}
function catRelease() { const c = CAT; if (c.mode !== 'sit') return; const s = c.sit; c.sit = null; c.mode = 'free'; if (s && s.kind === 'lap') { const g = supportAt(c.x, c.z, c.y + 0.3); c.y = g.y; } onCatLeftSit(s); }
function catAct(name, dur, hitAt, hitFn, doneFn) { const c = CAT; if (c.sit) { c.sit = null; } c.mode = 'act'; c.act = { name, t: 0, dur, hitAt, hitFn, doneFn, hit: false }; c.vx = c.vz = 0; }
function catZoom() {
  const c = CAT; if (catBusy() || c.mode === 'hidden' || c.zoomCd > 0 || c.zoomT > 0) return false;
  if (c.sit) catRelease(); c.zoomT = CATK.zoomDur; c.zoomCd = CATK.zoomDur + CATK.zoomCd; AU.zoom(); onZoomStart(); return true;
}

function catUpdate(dt) {
  const c = CAT, P = c.pose; c.zoomCd = Math.max(0, c.zoomCd - dt); c.blink -= dt; if (c.blink < -0.12) c.blink = rr(2, 6);
  let thr = IN.thr, steer = IN.steer; const moving = Math.abs(thr) > 0.25 || Math.abs(steer) > 0.45;
  if (c.mode === 'sit') { c.sit.t += dt; if (moving && c.sit.t > 0.25) catRelease(); }
  if (c.mode === 'act') {
    const a = c.act; a.t += dt; if (!a.hit && a.t >= a.hitAt) { a.hit = true; if (a.hitFn) a.hitFn(); }
    if (c.mode === 'act' && a.t >= a.dur) { c.mode = 'free'; c.act = null; if (a.doneFn) a.doneFn(); }
  } else if (c.mode === 'jump') {
    const j = c.jump; j.t += dt;
    if (j.t >= 0) {
      if (j.t - dt < 0) AU.hop();
      const k = clamp(j.t / j.dur, 0, 1); c.x = lerp(j.x0, j.x1, k); c.z = lerp(j.z0, j.z1, k);
      const base = lerp(j.y0, j.y1, k), bulge = (j.apex - Math.max(j.y0, j.y1)) + Math.abs(j.y1 - j.y0) * 0.15; c.y = base + 4 * k * (1 - k) * bulge;
      if (k >= 1) { c.y = j.y1; c.mode = 'free'; c.jump = null; AU.land(Math.abs(j.y1 - j.y0)); onCatLanded(); }
    }
  } else if (c.mode === 'flee') {
    const f = c.flee; f.t -= dt; const a = angTo(c.x, c.z, f.x, f.z) + Math.PI; c.h = angAppr(c.h, a, 9 * dt);
    const p = { x: c.x, z: c.z }; for (let i = 0, n = Math.max(1, Math.ceil(5 * dt / 0.06)); i < n; i++) { p.x += Math.sin(c.h) * 5 * dt / n; p.z += Math.cos(c.h) * 5 * dt / n; collideCat(p, CATK.R, c.y); } c.x = p.x; c.z = p.z; c.speed = 5; c.gait += dt * 26;
    const g = supportAt(c.x, c.z, c.y); if (c.y > g.y) { c.vy -= 12 * dt; c.y = Math.max(g.y, c.y + c.vy * dt); } else c.vy = 0;
    if (f.t <= 0) { c.mode = 'free'; c.flee = null; }
  } else if (c.mode === 'free') {
    if (c.zoomT > 0) { c.zoomT -= dt; if (thr < -0.6) c.zoomT = 0; if (c.zoomT <= 0) onZoomEnd(); }
    const zoom = c.zoomT > 0;
    let sp;
    if (IN.dir && IN.dir.w !== undefined) {
      // free look: turn quickly toward the pushed direction (eased, like a cat leaning into it) and set off slower while facing away
      const m = IN.dir.m, diff = angWrap(IN.dir.w - c.h); c.uTurn = null;
      c.yawV = damp(c.yawV || 0, -clamp(diff * (zoom ? 4 : 11), zoom ? -2.6 : -9, zoom ? 2.6 : 9), zoom ? 8 : 16, dt); c.h -= c.yawV * dt;
      sp = (zoom ? CATK.zoom : m < 0.6 ? CATK.walk * (0.35 + 0.65 * m / 0.6) : lerp(CATK.walk, CATK.trot, (m - 0.6) / 0.4)) * (zoom ? 1 : clamp(Math.cos(diff), 0.15, 1));
    } else if (IN.dir) {
      // stick: lean it to curve (the turn eases in and out, like a cat leaning into it), pull it back to turn round once
      const a = IN.dir.a, m = IN.dir.m, back = Math.abs(a) > 2.3; let want, k;
      if (back) {
        if (c.uTurn === null || c.uTurn === undefined) { c.uTurn = Math.PI; c.uDir = Math.sign(a) || 1; }   // radians still to turn
        c.uTurn = Math.max(0, c.uTurn - Math.abs((c.yawV || 0) * dt)); want = c.uDir * Math.min(5.5, c.uTurn * 6); k = c.uTurn > 0.6 ? 0.3 : 1;
      } else { c.uTurn = null; const u = clamp(a / (Math.PI / 2), -1, 1); want = Math.sign(u) * Math.pow(Math.abs(u), 1.3) * (zoom ? 2.4 : 3.2); k = 1 - 0.35 * Math.abs(u); }
      c.yawV = damp(c.yawV || 0, want, zoom ? 6 : 9, dt); c.h -= c.yawV * dt;
      sp = (zoom ? CATK.zoom : m < 0.6 ? CATK.walk * (0.35 + 0.65 * m / 0.6) : lerp(CATK.walk, CATK.trot, (m - 0.6) / 0.4)) * k;
    } else {
      c.yawV = 0; c.uTurn = null;
      c.h -= steer * (zoom ? 2.6 : CATK.turn * (0.55 + 0.45 * (1 - Math.min(1, Math.abs(c.speed) / 3)))) * dt;
      sp = zoom ? CATK.zoom : thr > 0 ? lerp(CATK.walk, CATK.trot, clamp((thr - 0.3) / 0.6, 0, 1)) * Math.min(1, thr * 3) : thr * CATK.back;
    }
    const fx = Math.sin(c.h), fz = Math.cos(c.h), grip = zoom ? 3.2 : 14;
    c.vx = damp(c.vx, fx * sp, grip, dt); c.vz = damp(c.vz, fz * sp, grip, dt);
    const g0 = supportAt(c.x, c.z, c.y);
    let nx = c.x + c.vx * dt, nz = c.z + c.vz * dt;
    const onPlat = c.y <= g0.y + 0.01 && g0.y > 0.2;
    if (onPlat) {
      // edge guard: stay on the furniture unless the stick is pushed at the edge for a moment
      const g1 = supportAt(nx, nz, c.y);
      if (g1.y < c.y - 0.13) {
        if (thr > 0.5 || zoom) c.edgeT += dt; else c.edgeT = 0;
        if (c.edgeT > (zoom ? 0.05 : 0.32)) {
          c.edgeT = 0; const l = hyp(c.vx, c.vz) || 1, ux = c.vx / l, uz = c.vz / l; const p = { x: c.x + ux * 0.6, z: c.z + uz * 0.6 };
          const gy = supportAt(p.x, p.z, c.y).y; collideCat(p, CATK.R, gy);
          if (pathClear(c.x, c.z, p.x, p.z)) { const z2 = c.zoomT; startJump(p.x, supportAt(p.x, p.z, c.y).y, p.z, false); c.zoomT = z2; return; }
          nx = c.x; nz = c.z; c.vx = c.vz = 0;   // a wall is in the way: stay on the furniture
        }
        if (supportAt(nx, c.z, c.y).y >= c.y - 0.13) nz = c.z; else if (supportAt(c.x, nz, c.y).y >= c.y - 0.13) nx = c.x; else { nx = c.x; nz = c.z; }
        c.vx *= 0.5; c.vz *= 0.5;
      } else c.edgeT = 0;
    }
    const p = { x: nx, z: nz };
    if (c.y < 0.3) for (const h of HUM.concat(VIS)) if (!h.lying && !h.seat && !h.hidden) { const dx = p.x - h.x, dz = p.z - h.z, d = hyp(dx, dz); if (d < 0.27 && d > 1e-4) { p.x = h.x + dx / d * 0.27; p.z = h.z + dz / d * 0.27; } }
    const bx = p.x, bz = p.z;
    { const mx = p.x - c.x, mz = p.z - c.z, n = Math.max(1, Math.ceil(hyp(mx, mz) / 0.06)), q = { x: c.x, z: c.z }; for (let i = 0; i < n; i++) { q.x += mx / n; q.z += mz / n; collideCat(q, CATK.R, c.y); } p.x = q.x; p.z = q.z; }
    if (zoom && d2(bx, bz, p.x, p.z) > 0.03 && hyp(c.vx, c.vz) > 3.5) { onCatBonk(); c.vx *= -0.3; c.vz *= -0.3; }
    c.x = p.x; c.z = p.z;
    const g = supportAt(c.x, c.z, c.y);
    if (c.y > g.y + 0.001) { c.vy -= 12 * dt; c.y += c.vy * dt; if (c.y <= g.y) { c.y = g.y; if (c.vy < -2) AU.land(0.5); c.vy = 0; } }
    else { c.y = g.y; c.vy = 0; }
    c.speed = hyp(c.vx, c.vz) * (c.vx * fx + c.vz * fz < 0 ? -1 : 1);
    c.gait += Math.abs(c.speed) * dt * (zoom ? 5.2 : 9.5);
    if (Math.abs(c.speed) > 0.2) { c.idleT = 0; c.lastMove = G.time; } else c.idleT += dt;
  }
  if (c.mode === 'held' && c.heldBy) { const hp = humanHand(c.heldBy, 0); c.x = hp[0]; c.y = hp[1] - 0.42; c.z = hp[2]; c.h = c.heldBy.h + Math.PI; c.vx = c.vz = 0; c.speed = 0; }
  // pose targets
  const T = { sit: 0, loaf: 0, crouch: 0, belly: 0, long: 0, arch: 0, ears: 0, tailUp: 0.55, puff: 0, eye: 1, pupil: 0.35, paw: 0, lean: 0, wig: 0, hack: 0 };
  const night = G.tod && G.tod.dark;
  if (night) T.pupil = 0.8;
  if (c.mode === 'sit') {
    const k = c.sit.kind;
    if (k === 'stare') { T.sit = 1; T.pupil = 0.95; T.tailUp = 0.05; T.eye = 1.15; }
    else if (k === 'bowl') { T.sit = 1; T.pupil = 1; T.tailUp = 0; T.eye = 1.25; T.ears = 0.3; }   // big sad eyes at the empty bowl
    else if (k === 'loaf' || k === 'lap' || k === 'box' || k === 'laptop' || k === 'bed') { T.loaf = 1; T.eye = 0.35; T.tailUp = 0; }
    else if (k === 'belly') { T.belly = 1; T.eye = 0.6; }
    else if (k === 'eat') { T.crouch = 1; T.tailUp = 0.2; }
    else T.sit = 1;
  } else if (c.mode === 'act') {
    const n = c.act.name, u = c.act.t / c.act.dur;
    if (n === 'swipe' || n === 'tap' || n === 'push') { T.sit = 0.7; T.paw = u < 0.75 ? 1 : 0; T.pupil = 0.9; T.ears = n === 'push' ? 0 : 0.2; }
    else if (n === 'meow') { T.sit = 0.5; T.eye = 0.5; }
    else if (n === 'rub') { T.lean = Math.sin(u * Math.PI) * 1; T.tailUp = 1; T.eye = 0.4; }
    else if (n === 'headbutt') { T.crouch = 0.4; T.eye = 0.2; T.tailUp = 0.9; }
    else if (n === 'blink') { T.sit = 1; T.eye = u > 0.2 && u < 0.8 ? 0.05 : 0.6; }
    else if (n === 'scratch' || n === 'knead') { T.sit = n === 'scratch' ? 0.9 : 0.3; T.paw = 1; T.ears = 0.3; }
    else if (n === 'groom') { T.sit = 1; T.eye = 0.2; T.paw = 0.6; }
    else if (n === 'spooked') { T.arch = 1; T.puff = 1; T.ears = 1; T.pupil = 1; }
    else if (n === 'stretch') { T.crouch = 1; T.eye = 0.2; T.tailUp = 0.9; }
    else if (n === 'eat') { T.crouch = 1; T.tailUp = 0.2; }
    else if (n === 'trap') { T.belly = 1; T.pupil = 1; T.ears = 0.6; }
  } else if (c.mode === 'jump') { T.wig = c.jump.t < 0 ? 1 : 0; T.crouch = c.jump.t < 0 ? 0.8 : 0; T.pupil = 0.9; T.tailUp = 0.3; }
  else if (c.mode === 'held') { T.long = 1; T.ears = 0.7; T.eye = 0.7; T.tailUp = -0.4; }
  else if (c.mode === 'flee') { T.puff = 1; T.ears = 1; T.pupil = 1; T.tailUp = 0.2; }
  else if (c.mode === 'hack') { T.crouch = 1; T.hack = 1; T.ears = 0.45; T.eye = 0.45; T.tailUp = 0; T.puff = 0.25; }
  else {
    if (c.zoomT > 0) { T.puff = 0.7; T.pupil = 1; T.ears = 0.5; T.tailUp = 0.3; }
    else if (c.idleT > 2.5) { T.sit = 1; T.tailUp = 0.05; }
    else if (Math.abs(c.speed) > 0.2) T.tailUp = 0.8;
  }
  if (c.blink < 0) T.eye = 0.05;
  for (const k in T) P[k] = damp(P[k], T[k], k === 'eye' ? 22 : k === 'paw' ? 16 : 9, dt);
  // head tracks the nearest interesting human
  let ty = 0, tp = 0; const tg = c.lookAt;
  if (tg && c.mode !== 'held') { const a = angWrap(angTo(c.x, c.z, tg.x, tg.z) - c.h); if (Math.abs(a) < 1.9) { ty = clamp(a, -1.1, 1.1); tp = -clamp(Math.atan2(tg.y - (c.y + 0.3), d2(c.x, c.z, tg.x, tg.z) + 0.01), -0.3, 0.75); } }
  c.headYaw = damp(c.headYaw, ty, 7, dt); c.headPitch = damp(c.headPitch, tp, 7, dt);
}

// ---------- cat model ----------
function drawCat(c) {
  const P = c.pose, co = COATS[c.coat], t = G.time, S = CATK.S;
  const run = c.zoomT > 0 || c.mode === 'flee', sp = Math.abs(c.speed), mov = clamp(sp / 1.2, 0, 1) * (c.mode === 'free' || c.mode === 'flee' ? 1 : 0);
  const ph = c.gait, low = Math.max(P.loaf, P.belly);
  let by = lerp(0.2, 0.105, P.loaf); by = lerp(by, 0.1, P.belly); by += P.arch * 0.05 + (run ? Math.abs(Math.sin(ph)) * 0.035 : Math.sin(ph * 2) * 0.006 * mov);
  const heave = P.hack * Math.pow(Math.max(0, Math.sin(t * 12.5)), 3);   // hairball retching
  by += heave * 0.035 + P.hack * 0.02;
  let pitch = -P.sit * 0.62 + P.crouch * 0.3 - P.long * 1.45 + (run ? Math.sin(ph) * 0.2 : 0) + P.hack * 0.12 + heave * 0.1;
  if (c.mode === 'jump' && c.jump.t >= 0) { const k = c.jump.t / c.jump.dur; pitch = lerp(-0.7, 0.55, k) * clamp((c.jump.apex - Math.min(c.jump.y0, c.jump.y1)) * 2, 0.4, 1); }
  const wig = P.wig * Math.sin(t * 38) * 0.12;
  pushXf(c.x, c.y + c.bump, c.z, c.h + wig * 0.4, 0, P.lean * 0.3, S);
  const hipY = by - P.sit * 0.085, hipZ = -0.13 + wig * 0.05;
  const cp = Math.cos(pitch), sn = Math.sin(pitch);
  const bp = (x, y, z) => [x, hipY + y * cp - z * sn, hipZ + y * sn + z * cp];   // body space -> root space (pitch about the hips)
  // legs (root space) unless loafing / belly up
  if (low < 0.6 && P.long < 0.5) {
    const k = 1 - low;
    for (let i = 0; i < 4; i++) {
      const front = i < 2, sd = i % 2 ? 1 : -1; const sh = front ? bp(sd * 0.055, -0.03, 0.25) : bp(sd * 0.068, -0.03, 0.0);
      let off = (front ? 0 : Math.PI) + (sd > 0 ? 0 : Math.PI); if (run) off = front ? 0 : 2.2;
      const stride = (run ? 0.17 : 0.075) * mov * Math.sign(c.speed || 1), sw = Math.sin(ph + off), lift = Math.max(0, Math.cos(ph + off)) * (run ? 0.07 : 0.035) * mov;
      let px = sh[0] + (front ? 0 : sd * 0.01), py = 0.02 + lift, pz = (front ? 0.1 + P.sit * 0.02 : -0.1 + P.sit * 0.09) + sw * stride + (run ? (front ? 0.06 : -0.02) : 0);
      if (front && P.paw > 0.05 && sd === P.pawSide) { const w = c.act && (c.act.name === 'scratch' || c.act.name === 'knead') ? Math.sin(t * 22) * 0.04 : 0; px += sd * 0.02; py = lerp(py, sh[1] + 0.03 + w, P.paw); pz = lerp(pz, sh[2] + 0.17, P.paw); }
      else if (front && c.act && (c.act.name === 'scratch' || c.act.name === 'knead')) { py = lerp(py, sh[1] + 0.03 - Math.sin(t * 22) * 0.04, P.paw); pz = lerp(pz, sh[2] + 0.17, P.paw); }
      limb(sh[0], sh[1], sh[2], px, py + 0.02, pz, 0.031 * k + 0.004, co.body); sph(sh[0], sh[1], sh[2], 0.034 * k + 0.004, co.body);
      put('sph', px, py + 0.012, pz + 0.01, 0, 0, 0, 0.078 * k, 0.06 * k, 0.088 * k, co.paw);
      if (!front) sph(sh[0] * 0.8, sh[1] - 0.015, sh[2] + 0.03, 0.058, co.body);
    }
  }
  // tail (drawn into the no-shadow set: a thin round tail self-shadows into stripes)
  { const tgt0 = TGT; TGT = SET.dynN;
    const b = bp(0, 0.03, -0.09); let x = b[0], y = b[1], z = b[2], el = lerp(-0.5, 1.35, clamp(P.tailUp, -0.4, 1)) - P.long * 1.2, yaw = 0;
    const wag = (P.sit > 0.5 || low > 0.5 ? 0.25 : 0.12) + P.wig * 0.5, curl = P.tailUp > 0.7 ? -0.22 : P.sit > 0.5 || low > 0.5 ? 0.0 : 0.16, wrap = Math.max(P.sit, low) * (P.tailUp < 0.2 ? 1 : 0);
    for (let i = 0; i < 7; i++) {
      const L = 0.062; yaw = Math.sin(t * 2.2 + i * 0.7) * wag * (i / 6) + wrap * (0.55 * i);
      const e = el + curl * i - wrap * el * 0.9, nx = x + Math.sin(yaw) * Math.cos(e) * L * (wrap ? 1 : 0) + (wrap ? 0 : Math.sin(yaw) * 0.02), ny = Math.max(0.02, y + Math.sin(e) * L), nz = z - Math.cos(e) * L * Math.cos(yaw);
      const tr = (0.025 - i * 0.0012) * (1 + P.puff * 0.8), tc = co.stripe && i % 2 === 1 ? co.stripe : i >= 5 ? co.tail : co.body;
      limb(x, y, z, nx, ny, nz, tr, tc); sph(nx, ny, nz, tr, tc); if (i === 0) sph(x, y, z, tr, co.body); x = nx; y = ny; z = nz;
    }
    TGT = tgt0;
  }
  // body, in body space: one soft bean, a fluffy chest, a round bottom
  pushXf(0, hipY, hipZ, 0, pitch, P.belly * 3.05, 1);
  const fat = 1 + P.puff * 0.12 + low * 0.14;
  put('sph', 0, P.arch * 0.03, 0.12, 0, 0, 0, 0.2 * fat, 0.19 + P.arch * 0.05, 0.4, co.body);
  sph(0, -0.008, 0.005, 0.104 * fat, co.body, 0.96);
  put('sph', 0, -0.012, 0.245, 0, 0, 0, 0.17, 0.17, 0.13, co.chest);
  put('sph', 0, -0.05, 0.13, 0, 0, 0, 0.15, 0.11, 0.32, co.chest);
  if (P.belly > 0.5 || P.long > 0.5) for (let i = 0; i < 4; i++) { const front = i < 2, sd = i % 2 ? 1 : -1, w = Math.sin(t * (P.belly > 0.5 ? 9 : 2) + i * 1.7) * (P.belly > 0.5 ? 0.05 : 0.015); const z0 = front ? 0.24 : 0.0; limb(sd * 0.06, -0.04, z0, sd * 0.07, -0.19 + (P.long > 0.5 ? 0 : 0.02), z0 + 0.03 + w, 0.03, co.body); put('sph', sd * 0.07, -0.2, z0 + 0.04 + w, 0, 0, 0, 0.07, 0.06, 0.07, co.paw); }
  // head: big and round (kitten proportions); counter-rotate so it stays roughly level
  pushXf(0, 0.1 - P.hack * 0.05, 0.33 + P.hack * 0.05 + heave * 0.03, c.headYaw, -pitch * 0.85 + c.headPitch + P.crouch * 0.35 - P.belly * 0.4 + P.hack * 0.35, 0, 1);
  put('sph', 0, 0, 0, 0, 0, 0, 0.232, 0.212, 0.2, co.head);
  for (const sd of [-1, 1]) put('sph', sd * 0.058, -0.03, 0.008, 0, 0, sd * 0.4, 0.11, 0.092, 0.12, co.head);   // cheek fluff
  for (const sd of [-1, 1]) put('sph', sd * 0.02, -0.034, 0.086, 0, 0, 0, 0.046, 0.036, 0.034, co.muzzle);    // muzzle puffs
  put('sph', 0, -0.055, 0.078, 0, 0, 0, 0.032, 0.024, 0.03, co.muzzle);                                        // chin
  for (const sd of [-1, 1]) put('sph', sd * 0.0075, -0.007, 0.104, 0, 0.15, -sd * 0.72, 0.018, 0.027, 0.016, C('#f58fa0', 0.18));   // heart nose: two tilted lobes meeting in a point
  const night = G.tod && G.tod.dark, eyeC = C(co.eye, night ? 0.75 : 0.18), eo = clamp(P.eye, 0.04, 1.2);
  for (const sd of [-1, 1]) {
    const ex = sd * 0.046, ey = 0.01, et = -0.1 - P.ears * 0.8, ez = sd * (-0.28 - P.ears * 0.7);
    // ears: round-tipped triangles with pink insides
    put('sph', sd * 0.062, 0.08, -0.012, 0, et, ez, 0.074, 0.108, 0.036, co.ear);
    put('sph', sd * 0.061, 0.077, 0.0, 0, et, ez, 0.044, 0.07, 0.02, C('#ffb3bd', 0.1));
    // big shiny eyes: coloured iris, round pupil, two highlights
    put('sph', ex, ey, 0.083, 0, 0, sd * 0.08, 0.05, 0.058 * eo, 0.026, eyeC);
    put('sph', ex, ey - 0.003 * eo, 0.089, 0, 0, 0, 0.028 + 0.014 * P.pupil, 0.044 * eo, 0.02, C('#1a1420'));
    if (eo > 0.45) { put('sph', ex + 0.01, ey + 0.013 * eo, 0.098, 0, 0, 0, 0.016, 0.016 * eo, 0.008, C('#ffffff', 0.9)); put('sph', ex - 0.009, ey - 0.011 * eo, 0.098, 0, 0, 0, 0.008, 0.008 * eo, 0.005, C('#ffffff', 0.8)); }
    else put('box', ex, ey - 0.004, 0.094, 0, 0, sd * 0.05, 0.042, 0.005, 0.006, C('#3a2a30'));   // closed: a sleepy line
    put('sph', sd * 0.07, -0.026, 0.072, 0, -sd * 0.6, 0, 0.032, 0.017, 0.012, C('#ff9fb0', 0.35));          // blush
    put('box', sd * 0.088, -0.026, 0.07, 0, -sd * 0.25, sd * 0.1, 0.07, 0.0025, 0.0025, C('#fffaf2')); put('box', sd * 0.088, -0.036, 0.07, 0, -sd * 0.25, -sd * 0.08, 0.066, 0.0025, 0.0025, C('#fffaf2'));
  }
  if (c.carry && c.carry.drawMouth) { pushXf(0, -0.07, 0.13, 0, 0, 0, 1); c.carry.drawMouth(); popXf(); }   // something held in the mouth (55-systems.js)
  // little "w" mouth, or an open meow
  if (c.meowT > 0) put('sph', 0, -0.048, 0.09, 0, 0, 0, 0.032, 0.036, 0.02, C('#a8323e'));
  else for (const sd of [-1, 1]) put('box', sd * 0.0075, -0.039, 0.1, 0, 0, sd * 0.5, 0.014, 0.0028, 0.003, C('#7a4a4a'));
  popXf(); popXf(); popXf();
}

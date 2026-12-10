// ---------- people: one simple rig for every human in these games (poses, walk cycle, plans of steps, speech) ----------
// A plan is a list of steps run in order: go / wait / pose / face / say / do / until. setPlan() replaces it (interrupts);
// when a plan runs out, h.schedule(h) supplies the next one.
const HUMS = [];
function makeHuman(o) {
  const h = Object.assign({
    name: 'Person', x: 0, z: 0, y: 0, h: 0, spd: 0, walkPh: 0, pose: 'stand', poseT: 0, plan: [], planName: '', prio: 0, step: null,
    skin: C('#e8b48f'), hair: C('#5a3a22'), hairStyle: 'short', top: C('#4a7bb5'), bottom: C('#3b3f52'), shoes: C('#2b2b2b'), hat: null, hatCol: C('#d8c48a'),
    scale: 1, walkSpd: 1.35, runSpd: 3.1, bub: null, bubT: 0, voice: 1, look: null, headYaw: 0, hand: null, soak: 0, alpha: 1, visible: true,
    hold: null, extra: null, schedule: null, onArrive: null, path: null, pathT: -9, stuck: 0, bestD: 1e9, bestT: 0, kneelK: 0, sitK: 0, crouchK: 0, lieK: 0,
    blend: {}, armL: [0, 0.08, 0.15], armR: [0, 0.08, 0.15], lean: 0, headTilt: 0, handW: [0, 0, 0], handLW: [0, 0, 0], waveT: 0
  }, o);
  HUMS.push(h); return h;
}
// ----- poses: arms [forward swing, outward, elbow bend], lean, kneel/crouch/sit/lie amounts, head tilt -----
function poseOf(h, t) {
  const p = { aL: [0.04, 0.09, 0.15], aR: [0.04, 0.09, 0.15], lean: 0, kneel: 0, crouch: 0, sit: 0, lie: 0, tilt: 0 };
  const w = Math.sin(t * 6);
  switch (h.pose) {
    case 'point': p.aR = [1.5, 0.05, 0.05]; break;
    case 'shrug': p.aL = [0.3, 0.55, 1.35]; p.aR = [0.3, 0.55, 1.35]; p.tilt = 0.18; break;
    case 'facepalm': p.aR = [1.15, -0.4, 1.7]; p.tilt = 0.35; p.lean = 0.08; break;
    case 'angry': p.aL = [0.55 + 0.15 * w, 0.3, 1.6]; p.aR = [0.55 - 0.15 * w, 0.3, 1.6]; p.lean = 0.1; break;
    case 'kneel': p.kneel = 1; p.aL = [0.95 + 0.25 * Math.sin(t * 4), 0.12, 0.5]; p.aR = [1.05 + 0.25 * Math.sin(t * 4 + 2), 0.12, 0.45]; p.lean = 0.35; p.tilt = 0.3; break;
    case 'crouch': p.crouch = 1; p.aL = [0.8, 0.12, 0.3]; p.aR = [0.9, 0.12, 0.3]; p.lean = 0.45; p.tilt = 0.2; break;
    case 'water': p.aR = [1.05, 0.05, 0.25]; p.aL = [0.25, 0.1, 0.6]; break;
    case 'carry': p.aL = [0.55, 0.12, 0.95]; p.aR = [0.55, 0.12, 0.95]; break;
    case 'hold': p.aR = [0.5, 0.05, 1.0]; break;
    case 'clap': { const c = Math.abs(Math.sin(t * 9)); p.aL = [1.2, -0.05 + 0.35 * c, 1.4]; p.aR = [1.2, -0.05 + 0.35 * c, 1.4]; break; }
    case 'wave': p.aR = [2.7, 0.35 + 0.35 * Math.sin(t * 9), 0.5]; break;
    case 'cheer': p.aL = [2.9, 0.4, 0.3 + 0.2 * w]; p.aR = [2.9, 0.4, 0.3 - 0.2 * w]; break;
    case 'soaked': p.aL = [0.35, 1.0, 0.3]; p.aR = [0.35, 1.0, 0.3]; p.tilt = 0.25; p.lean = -0.05; break;
    case 'clipboard': p.aL = [0.4, 0.12, 1.2]; p.aR = [0.45 + 0.05 * Math.sin(t * 13), -0.05, 1.15]; p.tilt = 0.25; break;
    case 'look': p.aR = [1.3, -0.25, 1.8]; p.tilt = -0.1; break;
    case 'talk': p.aL = [0.35 + 0.15 * Math.sin(t * 3), 0.22, 1.0]; p.aR = [0.4 + 0.2 * Math.sin(t * 3.7 + 1), 0.22, 0.95]; break;
    case 'sit': p.sit = 1; p.aL = [0.35, 0.15, 0.8]; p.aR = [0.35, 0.15, 0.8]; break;
    case 'lie': p.lie = 1; break;
    case 'spray': p.aR = [1.35, 0.0, 0.1]; p.aL = [1.25, -0.25, 0.5]; p.lean = 0.12; break;
    case 'scissors': p.aR = [1.2, 0.0, 0.6]; p.aL = [0.3, 0.15, 0.3]; break;
    case 'broom': p.aL = [1.2 + 0.5 * Math.sin(t * 7), 0.0, 0.8]; p.aR = [1.0 + 0.5 * Math.sin(t * 7), 0.15, 0.8]; p.lean = 0.15; break;
    case 'flashlight': p.aR = [1.25, 0.0, 0.15]; break;
    case 'phone': p.aR = [0.55, -0.15, 1.35]; p.tilt = 0.35; break;
    case 'stomp': p.aL = [0.2, 0.6, 1.3]; p.aR = [0.2, 0.6, 1.3]; p.lean = 0.1; break;
  }
  return p;
}
function humanPoseUpdate(h, dt, snap) {
  const p = poseOf(h, CLOCK.t + h.x * 0.37), moving = h.spd > 0.15, k = snap ? 1 : 1 - Math.exp(-dt * 9);
  let aL = p.aL, aR = p.aR;
  if (moving && h.pose !== 'carry' && h.pose !== 'water' && h.pose !== 'hold' && h.pose !== 'spray' && h.pose !== 'clipboard' && h.pose !== 'flashlight' && h.pose !== 'phone' && h.pose !== 'broom') {
    const run = h.spd > 2.2, sw = Math.sin(h.walkPh) * (run ? 0.85 : 0.45);
    aL = [sw, 0.1, run ? 1.3 : 0.25]; aR = [-sw, 0.1, run ? 1.3 : 0.25];
  }
  for (let i = 0; i < 3; i++) { h.armL[i] = lerp(h.armL[i], aL[i], k); h.armR[i] = lerp(h.armR[i], aR[i], k); }
  h.lean = lerp(h.lean, p.lean + (h.spd > 2.2 ? 0.18 : 0), k); h.headTilt = lerp(h.headTilt, p.tilt, k);
  h.kneelK = lerp(h.kneelK, moving ? 0 : p.kneel, k); h.crouchK = lerp(h.crouchK, moving ? 0 : p.crouch, k);
  h.sitK = lerp(h.sitK, moving ? 0 : p.sit, k); h.lieK = lerp(h.lieK, moving ? 0 : p.lie, k);
}
// ----- model -----
const _hv = [0, 0, 0];
function armPts(sx, sy, sz, a, side) {
  // shoulder -> elbow -> hand, in body space (x right, y up, z forward)
  const L1 = 0.29, L2 = 0.27, f = a[0], o = a[1] * side, b = a[2];
  const ux = Math.sin(o), uy = -Math.cos(f) * Math.cos(o), uz = Math.sin(f) * Math.cos(o);
  const ex = sx + ux * L1, ey = sy + uy * L1, ez = sz + uz * L1;
  const f2 = f + b, vx = Math.sin(o) * 0.5, vy = -Math.cos(f2), vz = Math.sin(f2), vl = hyp(vx, vy, vz);
  return [ex, ey, ez, ex + vx / vl * L2, ey + vy / vl * L2, ez + vz / vl * L2];
}
function toWorldH(h, lx, ly, lz, out) {
  const c = Math.cos(h.h), s = Math.sin(h.h), S = h.scale;
  out[0] = h.x + (lx * c + lz * s) * S; out[1] = h.y + ly * S; out[2] = h.z + (-lx * s + lz * c) * S; return out;
}
function humanHands(h) {
  const hipY = 0.92 - h.kneelK * 0.42 - h.crouchK * 0.35 - h.sitK * 0.45, c = Math.cos(h.lean), s = Math.sin(h.lean);
  for (const [side, a, out] of [[-1, h.armL, h.handLW], [1, h.armR, h.handW]]) {
    const p = armPts(side * 0.21, 0.56, 0, a, side), ly = hipY + p[4] * c - p[5] * s, lz = p[4] * s + p[5] * c;
    toWorldH(h, p[3], ly, lz, out);
  }
}
function drawHuman(h) {
  if (!h.visible) return;
  const S = h.scale, sk = h.skin, tp = h.soak > 0.3 ? shade(h.top, 0.72) : h.top, bt = h.soak > 0.3 ? shade(h.bottom, 0.75) : h.bottom;
  const kn = h.kneelK, cr = h.crouchK, si = h.sitK, li = h.lieK;
  const hipY = 0.92 - kn * 0.42 - cr * 0.35 - si * 0.45;
  pushXf(h.x, h.y + (li * 0.12), h.z, h.h, -li * Math.PI / 2, 0, S);
  // legs
  const sw = h.spd > 0.15 ? Math.sin(h.walkPh) * (h.spd > 2.2 ? 0.75 : 0.42) : 0;
  for (const side of [-1, 1]) {
    const hx = side * 0.1, a = sw * side;
    let kx, ky, kz, ax, ay, az;
    if (si > 0.5) { kx = hx; ky = hipY; kz = 0.42; ax = hx; ay = 0.06; az = 0.48; }
    else if (kn > 0.5 && side < 0) { kx = hx; ky = 0.08; kz = 0.05; ax = hx; ay = 0.08; az = -0.4; }
    else if (kn > 0.5) { kx = hx; ky = 0.48; kz = 0.38; ax = hx; ay = 0.06; az = 0.36; }
    else if (cr > 0.5) { kx = hx; ky = 0.48; kz = 0.32; ax = hx; ay = 0.06; az = 0.02; }
    else { kx = hx; ky = hipY - 0.44 * Math.cos(a); kz = 0.44 * Math.sin(a) + 0.02; const b = Math.max(0, -Math.sin(h.walkPh * 1 + (side > 0 ? Math.PI : 0))) * (h.spd > 0.15 ? 0.5 : 0) + 0.02; ax = kx; ay = ky - 0.44 * Math.cos(a - b); az = kz + 0.44 * Math.sin(a - b); }
    limb(hx, hipY, 0, kx, ky, kz, 0.072, bt); sph(kx, ky, kz, 0.072, bt);
    limb(kx, ky, kz, ax, Math.max(0.06, ay), az, 0.06, bt);
    put('sph', ax, Math.max(0.05, ay), az + 0.05, 0, 0, 0, 0.115, 0.08, 0.23, h.shoes);
  }
  // torso
  pushXf(0, hipY, 0, 0, h.lean, 0, 1);
  put('cyl', 0, 0.06, 0, 0, 0, 0, 0.36, 0.2, 0.24, bt);
  put('cyl', 0, 0.33, 0, 0, 0, 0, 0.38, 0.52, 0.25, tp);
  sph(0, 0.58, 0, 0.19, tp, 0.55);
  if (h.extra && h.extra.torso) h.extra.torso(h);
  // arms
  const shY = 0.56;
  for (const [side, a] of [[-1, h.armL], [1, h.armR]]) {
    const sx = side * 0.21, p = armPts(sx, shY, 0, a, side);
    sph(sx, shY, 0, 0.068, tp);
    limb(sx, shY, 0, p[0], p[1], p[2], 0.058, h.sleeve || tp); sph(p[0], p[1], p[2], 0.056, h.sleeve || tp);
    limb(p[0], p[1], p[2], p[3], p[4], p[5], 0.048, h.glove || sk); sph(p[3], p[4], p[5], 0.055, h.glove || sk);
    // hand position in world (for held items)
    const c = Math.cos(h.lean), s = Math.sin(h.lean), ly = hipY + p[4] * c - p[5] * s, lz = p[4] * s + p[5] * c;
    if (side > 0) toWorldH(h, p[3], ly, lz, h.handW); else toWorldH(h, p[3], ly, lz, h.handLW);
  }
  // head (Staff Training proportions: a slightly big head reads friendlier)
  pushXf(0, 0.68, 0, h.headYaw, h.headTilt, 0, 1);
  cyl(0, 0.03, 0, 0.055, 0.1, sk);
  pushXf(0, 0.16, 0.0, 0, 0, 0, 1.16);
  const blink = ((CLOCK.t + h.x * 0.3) % 4.3) < 0.1, talking = h.bubT > 0 && h.bub, mad = h.pose === 'angry' || h.pose === 'stomp';
  sph(0, 0, 0, 0.118, sk); sph(0, -0.02, 0.118, 0.022, shade(sk, 0.88));
  for (const sd of [-1, 1]) {
    if (blink) put('box', sd * 0.045, 0.02, 0.105, 0, 0, 0, 0.035, 0.006, 0.01, C('#1a1412'));
    else { put('sph', sd * 0.045, 0.022, 0.1, 0, 0, 0, 0.042, 0.05, 0.03, C('#1a1412')); put('sph', sd * 0.045 + 0.008, 0.032, 0.113, 0, 0, 0, 0.013, 0.013, 0.006, C('#ffffff', 0.8)); }
    put('sph', sd * 0.07, -0.03, 0.09, 0, -sd * 0.6, 0, 0.04, 0.022, 0.014, C('#f08a8a', 0.15));
    put('box', sd * 0.046, 0.058 - (mad ? 0.012 : 0), 0.105, 0, 0, sd * (mad ? -0.42 : 0.08), 0.045, 0.008, 0.01, h.hairStyle === 'bald' ? shade(sk, 0.7) : h.hair);
    sph(sd * 0.118, 0, 0, 0.022, sk);
  }
  const tk = talking ? 0.5 + 0.5 * Math.sin(CLOCK.t * 24) : 0;
  if (tk > 0.05 || mad) put('box', 0, -0.058, 0.103, 0, 0, 0, 0.045, 0.008 + tk * 0.03, 0.01, C('#5a1f1f'));
  else for (const sd of [-1, 1]) put('box', sd * 0.016, -0.06, 0.103, 0, 0, -sd * 0.35, 0.032, 0.008, 0.01, C('#5a1f1f'));
  const hr = h.hair;
  if (h.hairStyle === 'bald') put('sph', 0, 0.0, -0.035, 0, 0, 0, 0.25, 0.15, 0.2, hr);
  else if (h.hairStyle === 'bun') { put('sph', 0, 0.04, -0.02, 0, 0, 0, 0.25, 0.215, 0.245, hr); sph(0, 0.15, -0.05, 0.062, hr); put('sph', 0, -0.03, -0.07, 0, 0, 0, 0.22, 0.2, 0.14, hr); }
  else if (h.hairStyle === 'long') { put('sph', 0, 0.045, -0.015, 0, 0, 0, 0.25, 0.215, 0.245, hr); put('sph', 0, -0.07, -0.06, 0, 0, 0, 0.24, 0.26, 0.14, hr); }
  else if (h.hairStyle === 'curly') { put('sph', 0, 0.05, -0.015, 0, 0, 0, 0.25, 0.21, 0.245, hr); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; sph(Math.sin(a) * 0.1, 0.08 + Math.cos(a * 2) * 0.01, Math.cos(a) * 0.09 - 0.03, 0.052, hr); } }
  else if (h.hairStyle === 'pony') { put('sph', 0, 0.045, -0.015, 0, 0, 0, 0.25, 0.215, 0.245, hr); put('sph', 0, -0.01, -0.15, 0.4, 0, 0, 0.07, 0.16, 0.07, hr); }
  else { put('sph', 0, 0.05, -0.012, 0, 0, 0, 0.245, 0.19, 0.24, hr); put('sph', 0, 0.098, 0.04, 0.2, 0, 0, 0.2, 0.08, 0.16, hr); }
  if (h.glasses) { for (const sd of [-1, 1]) { put('box', sd * 0.046, 0.022, 0.104, 0, 0, 0, 0.066, 0.05, 0.004, C('#20242c')); put('box', sd * 0.046, 0.022, 0.107, 0, 0, 0, 0.054, 0.038, 0.004, C('#e6eef2')); } put('box', 0, 0.03, 0.105, 0, 0, 0, 0.03, 0.008, 0.004, C('#20242c')); }
  if (h.mustache) put('sph', 0, -0.035, 0.11, 0, 0, 0, 0.09, 0.025, 0.03, h.hairStyle === 'bald' ? C('#7a6a5a') : h.hair);
  popXf();
  pushXf(0, 0.16, 0, 0, 0, 0, 1.16); pushXf(0, -0.16, 0, 0, 0, 0, 1);
  if (h.hat === 'sun') { cyl(0, 0.27, 0, 0.27, 0.025, h.hatCol); cyl(0, 0.33, 0, 0.12, 0.11, h.hatCol); cyl(0, 0.3, 0, 0.125, 0.035, C('#c0533e')); }
  else if (h.hat === 'hard') { sph(0, 0.27, 0, 0.145, h.hatCol, 0.7); cyl(0, 0.25, 0.04, 0.15, 0.02, h.hatCol); }
  else if (h.hat === 'cap') { sph(0, 0.26, -0.01, 0.135, h.hatCol, 0.65); put('box', 0, 0.25, 0.13, 0, 0.12, 0, 0.17, 0.02, 0.12, h.hatCol); }
  else if (h.hat === 'top') { cyl(0, 0.28, 0, 0.2, 0.02, h.hatCol); cyl(0, 0.4, 0, 0.11, 0.24, h.hatCol); }
  else if (h.hat === 'beanie') { sph(0, 0.25, -0.01, 0.138, h.hatCol, 0.8); sph(0, 0.37, -0.01, 0.04, C('#f4f0e6')); }
  else if (h.hat === 'santa') { sph(0, 0.25, -0.01, 0.138, C('#c8302a'), 0.75); limb(0, 0.3, -0.02, 0, 0.42, -0.14, 0.06, C('#c8302a')); sph(0, 0.42, -0.15, 0.04, C('#f4f0e6')); cyl(0, 0.24, -0.01, 0.142, 0.05, C('#f4f0e6')); }
  popXf(); popXf();
  popXf();
  popXf();
  popXf();
  if (h.hold) h.hold(h);
}
// ----- speech -----
function hsay(h, text, dur) { h.bub = text; h.bubT = dur || clamp(1.6 + text.length * 0.055, 2, 5.5); if (typeof G !== 'undefined' && G.log) G.log.push(h.name + ': ' + text); if (typeof AU !== 'undefined') AU.talk(h.voice, text.length); }
// ----- plans -----
const st = {
  go: (x, z, o = {}) => ({ k: 'go', x, z, run: !!o.run, near: o.near || 0.35, pose: o.pose }),
  wait: (d, pose) => ({ k: 'wait', d, pose }),
  pose: (pose, d) => ({ k: 'wait', d, pose }),
  face: (x, z) => ({ k: 'face', x, z }),
  say: (s, d) => ({ k: 'say', s, d }),
  do: fn => ({ k: 'do', fn }),
  until: (fn, pose, max = 999) => ({ k: 'until', fn, pose, max })
};
function setPlan(h, name, steps, prio = 1) { h.plan = steps.slice(); h.planName = name; h.prio = prio; h.step = null; h.path = null; }
function planBusy(h, prio) { return h.plan.length > 0 && h.prio >= prio; }
function updateHuman(h, dt) {
  h.bubT -= dt; if (h.bubT <= 0) h.bub = null;
  h.soak = Math.max(0, h.soak - dt * 0.04);
  if (!h.plan.length && !h.step) { h.prio = 0; if (h.schedule) h.schedule(h); }
  if (!h.step && h.plan.length) { h.step = h.plan.shift(); h.step.t = 0; h.path = null; h.bestD = 1e9; h.bestT = 0; h.stuck = 0; }
  const s = h.step; let moving = false;
  if (s) {
    s.t += dt;
    if (s.k === 'go') {
      const dd = d2(h.x, h.z, s.x, s.z);
      if (dd < s.near) h.step = null;
      else {
        if (!h.path || s.t - h.pathT > 2.5) { h.path = navPath(h.x, h.z, s.x, s.z); h.pathT = s.t; }
        while (h.path.length > 1 && d2(h.x, h.z, h.path[0][0], h.path[0][1]) < 0.35) h.path.shift();
        const wp = h.path.length ? h.path[0] : [s.x, s.z];
        const ang = angTo(h.x, h.z, wp[0], wp[1]); h.h = angAppr(h.h, ang, dt * 7);
        const sp = (s.run ? h.runSpd : h.walkSpd) * (h.slow || 1) * clamp(1.2 - Math.abs(angWrap(ang - h.h)), 0.15, 1);
        h.x += Math.sin(h.h) * sp * dt; h.z += Math.cos(h.h) * sp * dt; h.spd = sp; moving = true;
        if (typeof humanCollide === 'function') humanCollide(h);
        if (dd < h.bestD - 0.1) { h.bestD = dd; h.bestT = s.t; } else if (s.t - h.bestT > 3) { h.path = null; h.bestT = s.t; if (++h.stuck > 3) { h.x = s.x; h.z = s.z; h.step = null; } }
        h.pose = s.pose || h.pose;
      }
    } else if (s.k === 'wait') { if (s.pose) h.pose = s.pose; if (s.t >= s.d) h.step = null; }
    else if (s.k === 'face') { const a = angTo(h.x, h.z, s.x, s.z); h.h = angAppr(h.h, a, dt * 8); if (Math.abs(angWrap(a - h.h)) < 0.05 || s.t > 1) h.step = null; }
    else if (s.k === 'say') { hsay(h, typeof s.s === 'function' ? s.s(h) : s.s, s.d); h.step = null; }
    else if (s.k === 'do') { h.step = null; s.fn(h); }
    else if (s.k === 'until') { if (s.pose) h.pose = s.pose; if (s.fn(h, dt) || s.t > s.max) h.step = null; }
  }
  if (!moving) h.spd = damp(h.spd, 0, 10, dt);
  h.walkPh += dt * (h.spd > 2.2 ? 11 : 7.2) * (h.spd > 0.15 ? 1 : 0);
  if (moving && !s.pose && !['carry', 'water', 'hold', 'spray', 'clipboard', 'flashlight', 'phone', 'broom'].includes(h.pose)) h.pose = 'stand';
  // head turns toward a look target
  let yaw = 0; if (h.look) { yaw = clamp(angWrap(angTo(h.x, h.z, h.look.x, h.look.z) - h.h), -1.2, 1.2); }
  h.headYaw = damp(h.headYaw, yaw, 8, dt);
  humanPoseUpdate(h, dt);
  if (!h.lieK || h.lieK < 0.1) humanHands(h);
}
// can h see point (x,z)? cone + range + line of sight (game supplies losClear)
function sees(h, x, z, range = 12, cone = 1.25) {
  if (!h.visible) return false;
  const d = d2(h.x, h.z, x, z); if (d > range) return false;
  if (d > 1.2 && Math.abs(angWrap(angTo(h.x, h.z, x, z) - h.h - h.headYaw)) > cone) return false;
  return typeof losClear === 'function' ? losClear(h.x, h.z, x, z) : true;
}

// ---------- nav grid + A* (8-way, then string-pulled with line-of-sight) ----------
const NAV = { x0: 0, z0: 0, cs: 0.5, nx: 1, nz: 1, blk: new Uint8Array(1) };
function navBuild(x0, z0, x1, z1, cs, blocked) {
  NAV.x0 = x0; NAV.z0 = z0; NAV.cs = cs; NAV.nx = Math.ceil((x1 - x0) / cs); NAV.nz = Math.ceil((z1 - z0) / cs);
  NAV.blk = new Uint8Array(NAV.nx * NAV.nz);
  for (let j = 0; j < NAV.nz; j++) for (let i = 0; i < NAV.nx; i++) NAV.blk[j * NAV.nx + i] = blocked(x0 + (i + 0.5) * cs, z0 + (j + 0.5) * cs) ? 1 : 0;
}
const navCell = (x, z) => [clamp(Math.floor((x - NAV.x0) / NAV.cs), 0, NAV.nx - 1), clamp(Math.floor((z - NAV.z0) / NAV.cs), 0, NAV.nz - 1)];
const navFree = (i, j) => i >= 0 && j >= 0 && i < NAV.nx && j < NAV.nz && !NAV.blk[j * NAV.nx + i];
function navLine(ax, az, bx, bz) {
  const d = d2(ax, az, bx, bz), n = Math.ceil(d / (NAV.cs * 0.5));
  for (let i = 1; i < n; i++) { const t = i / n, [ci, cj] = navCell(lerp(ax, bx, t), lerp(az, bz, t)); if (!navFree(ci, cj)) return false; }
  return true;
}
function navNearestFree(i, j) {
  if (navFree(i, j)) return [i, j];
  for (let r = 1; r < 12; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) if ((Math.abs(di) === r || Math.abs(dj) === r) && navFree(i + di, j + dj)) return [i + di, j + dj];
  return [i, j];
}
function navPath(ax, az, bx, bz) {
  if (navLine(ax, az, bx, bz)) return [[bx, bz]];
  let [si, sj] = navNearestFree(...navCell(ax, az)); const [ti, tj] = navNearestFree(...navCell(bx, bz));
  const N = NAV.nx * NAV.nz, gS = new Float32Array(N).fill(1e9), from = new Int32Array(N).fill(-1), open = [], closed = new Uint8Array(N);
  const s0 = sj * NAV.nx + si, t0 = tj * NAV.nx + ti; gS[s0] = 0; open.push([hyp(ti - si, tj - sj), s0]);
  let found = false, iter = 0;
  while (open.length && iter++ < 6000) {
    let bi = 0; for (let k = 1; k < open.length; k++) if (open[k][0] < open[bi][0]) bi = k;
    const [, c] = open[bi]; open[bi] = open[open.length - 1]; open.pop();
    if (closed[c]) continue; closed[c] = 1; if (c === t0) { found = true; break; }
    const ci = c % NAV.nx, cj = (c / NAV.nx) | 0;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      if (!di && !dj) continue; const ni = ci + di, nj = cj + dj; if (!navFree(ni, nj)) continue;
      if (di && dj && (!navFree(ci + di, cj) || !navFree(ci, cj + dj))) continue;
      const n = nj * NAV.nx + ni, g = gS[c] + (di && dj ? 1.414 : 1);
      if (g < gS[n]) { gS[n] = g; from[n] = c; open.push([g + hyp(ti - ni, tj - nj), n]); }
    }
  }
  if (!found) return [[bx, bz]];
  const pts = []; for (let c = t0; c !== -1 && c !== s0; c = from[c]) pts.push([NAV.x0 + (c % NAV.nx + 0.5) * NAV.cs, NAV.z0 + (((c / NAV.nx) | 0) + 0.5) * NAV.cs]);
  pts.reverse(); pts.push([bx, bz]);
  // string pulling
  const out = []; let cx = ax, cz = az, k = 0;
  while (k < pts.length) { let far = k; for (let m = pts.length - 1; m > k; m--) if (navLine(cx, cz, pts[m][0], pts[m][1])) { far = m; break; } out.push(pts[far]); cx = pts[far][0]; cz = pts[far][1]; k = far + 1; }
  return out;
}

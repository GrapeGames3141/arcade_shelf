// ---------- input: keyboard, gamepad, mouse (click to walk, floating stick), touch (fixed joystick + buttons) ----------
const IN = {
  lookX: 0, lookY: 0, lastLook: -9, lockLostT: -9,
  k: {}, thr: 0, steer: 0, q: {}, touch: false, joy: { id: null, ox: 0, oy: 0, x: 0, y: 0 }, override: null, pad: {}, auto: null, click: null, fixed: false, dir: null, look: null, hk: {}, hackHeld: false, hackLatch: false,
  press(n) { this.q[n] = true; },
  take(n) { const v = this.q[n]; this.q[n] = false; return v; },
  update() {
    this.dir = null; this.hackHeld = !!(this.hk.key || this.hk.btn || this.hk.pad || this.hk.test);
    if (this.override) { this.thr = this.override.thr || 0; this.steer = this.override.steer || 0; return; }
    let t = 0, s = 0;
    if (G.phase !== 'play') { this.auto = null; }
    if (this.playing !== (G.phase === 'play')) { this.playing = G.phase === 'play'; document.body.classList.toggle('playing', this.playing); }
    if (this.k.KeyW || this.k.ArrowUp) t += 1; if (this.k.KeyS || this.k.ArrowDown) t -= 1;
    if (this.k.KeyA || this.k.ArrowLeft) s -= 1; if (this.k.KeyD || this.k.ArrowRight) s += 1;
    // sandboxed frames (previews, embeds) can forbid the Gamepad API: ask once, and never again after a refusal
    let pads = []; if (this.padOk !== false && navigator.getGamepads) { try { pads = navigator.getGamepads() || []; } catch (e) { this.padOk = false; } }
    for (const p of pads) {
      if (!p) continue; const ax = p.axes[0] || 0, ay = p.axes[1] || 0;
      if (Math.abs(ax) > 0.18) s += ax; if (Math.abs(ay) > 0.2) t -= ay;
      if (FREE()) { const rx = p.axes[2] || 0, ry = p.axes[3] || 0; if (Math.abs(rx) > 0.15 || Math.abs(ry) > 0.15) { this.lookX += rx * 11; this.lookY += ry * 7; this.lastLook = G.time; } }   // right stick looks around
      const map = { 0: 'jump', 2: 'mis', 1: 'charm', 3: 'meow', 5: 'zoom', 7: 'zoom' };
      for (const b in map) { const on = !!(p.buttons[b] && p.buttons[b].pressed); if (on && !this.pad[b]) this.press(map[b]); this.pad[b] = on; }
      this.hk.pad = !!(p.buttons[4] && p.buttons[4].pressed);   // left bumper: hairball (held)
      const st = !!(p.buttons[9] && p.buttons[9].pressed); if (st && !this.pad.st) togglePause(); this.pad.st = st;
    }
    if (this.auto) { const r = autoDrive(this.auto); t += r[0]; s += r[1]; }
    if (FREE()) {
      // free look: keys, the left stick and the touch stick all push relative to the camera; the cat turns to go that way
      let mx = s, mz = t;
      if (this.joy.id !== null) { const R = 52; let dx = (this.joy.x - this.joy.ox) / R, dy = (this.joy.y - this.joy.oy) / R; const l = hyp(dx, dy); if (l > 1) { dx /= l; dy /= l; } const dz = 0.16, m = l < dz ? 0 : (Math.min(1, l) - dz) / (1 - dz); mx = l ? dx / l * m : 0; mz = l ? -dy / l * m : 0; }
      const m = Math.min(1, hyp(mx, mz));
      if (m > 0.12) { this.dir = { w: camYaw() - Math.atan2(mx, mz), m }; this.thr = m; this.steer = 0; return; }
      if (!this.auto) { this.thr = 0; this.steer = 0; return; }
    }
    if (this.joy.id !== null) {
      const R = 52; let dx = (this.joy.x - this.joy.ox) / R, dy = (this.joy.y - this.joy.oy) / R; const l = hyp(dx, dy); if (l > 1) { dx /= l; dy /= l; }
      // analog steering: how far the stick leans off "up" sets how hard the cat curves (a = 0 straight on, +-PI/2 a tight turn,
      // pulled back = turn around); how far it is pushed sets the speed. The camera stays behind the cat (camUpdate).
      const dz = 0.16, l2 = hyp(dx, dy), m = l2 < dz ? 0 : (l2 - dz) / (1 - dz);
      if (m > 0) { this.dir = { a: Math.atan2(dx, -dy), m }; t = Math.max(t, m); }
    }
    this.thr = clamp(t, -1, 1); this.steer = clamp(s, -1, 1);
  }
};
addEventListener('keydown', e => {
  const map = { KeyE: 'mis', KeyF: 'charm', KeyR: 'charm', KeyQ: 'meow', KeyM: 'meow', Space: 'jump', ShiftLeft: 'zoom', ShiftRight: 'zoom', KeyZ: 'zoom', Enter: 'finish' };
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  IN.k[e.code] = true; IN.auto = null; if (e.code === 'KeyH') IN.hk.key = true; if (map[e.code]) IN.press(map[e.code]);
  if ((e.code === 'Escape' || e.code === 'KeyP') && !(e.code === 'Escape' && performance.now() - IN.lockLostT < 400)) togglePause();   // the Esc that let go of the mouse already paused
  AU.init();
});
addEventListener('keyup', e => { IN.k[e.code] = false; if (e.code === 'KeyH') IN.hk.key = false; });
addEventListener('blur', () => { IN.k = {}; IN.hk.key = IN.hk.btn = false; });
{
  const T = document.getElementById('touch'), base = document.getElementById('joyBase'), knob = document.getElementById('joyKnob');
  const showTouch = () => { if (IN.touch) return; IN.touch = true; document.body.classList.add('touch'); };
  if (matchMedia('(pointer:coarse)').matches) showTouch();
  addEventListener('pointerdown', e => { if (e.pointerType === 'touch') showTouch(); }, true);
  // touch: one joystick that never moves (bottom left, beside the buttons); its knob follows the thumb. No tap-to-walk on touch.
  // mouse: a click walks to the spot; on the left half, holding and dragging works a floating stick
  const R = 52, fixedCentre = () => { const r = base.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  const joyMove = (x, y) => {
    IN.joy.x = x; IN.joy.y = y; let dx = x - IN.joy.ox, dy = y - IN.joy.oy; const l = hyp(dx, dy);
    if (!IN.joy.fixed && l > R * 1.6) { IN.joy.ox += dx * (1 - R * 1.6 / l); IN.joy.oy += dy * (1 - R * 1.6 / l); base.style.left = IN.joy.ox + 'px'; base.style.top = IN.joy.oy + 'px'; dx = x - IN.joy.ox; dy = y - IN.joy.oy; }
    const k = Math.min(1, R / (hyp(dx, dy) || 1)); knob.style.transform = `translate(${dx * k}px,${dy * k}px)`;
  };
  T.addEventListener('pointerdown', e => {
    e.preventDefault(); AU.init();
    if (G.phase !== 'play') return;
    if (e.pointerType === 'mouse') {
      if (FREE()) { if (!document.pointerLockElement) lockMouse(); return; }
      if (e.button !== 0) return;
      IN.click = { id: e.pointerId, x: e.clientX, y: e.clientY, t0: performance.now(), moved: false };
      if (IN.joy.id === null && e.clientX <= innerWidth * 0.55 && !IN.touch) {
        IN.joy.id = e.pointerId; IN.joy.fixed = false; IN.joy.ox = IN.joy.x = e.clientX; IN.joy.oy = IN.joy.y = e.clientY;
        base.style.left = e.clientX + 'px'; base.style.top = e.clientY + 'px'; knob.style.transform = '';
      }
    } else {
      const [cx, cy] = fixedCentre();
      if (IN.joy.id !== null || hyp(e.clientX - cx, e.clientY - cy) > R * 2.1) {
        // anywhere else: drag sideways to turn the cat and the view with it (sitting, held or mid-jump it is only a peek that swings back on release) (the buttons stop their own touches)
        // a peek only starts once the finger really moves sideways, and lets go on its own if the release is ever missed
        if (!IN.look) { IN.look = { id: e.pointerId, x: e.clientX, x0: e.clientX, y: e.clientY, y0: e.clientY, on: false, t: performance.now() }; try { T.setPointerCapture(e.pointerId); } catch (err) { } }
        return;
      }
      IN.joy.id = e.pointerId; IN.joy.fixed = true; IN.joy.ox = cx; IN.joy.oy = cy; IN.auto = null; base.classList.add('held'); joyMove(e.clientX, e.clientY);
    }
    try { T.setPointerCapture(e.pointerId); } catch (err) { }
  });
  T.addEventListener('pointermove', e => {
    const ck = IN.click; if (ck && e.pointerId === ck.id && !ck.moved && hyp(e.clientX - ck.x, e.clientY - ck.y) > 6) { ck.moved = true; if (IN.joy.id === ck.id) { IN.auto = null; base.style.display = 'block'; } }
    if (IN.look && e.pointerId === IN.look.id && FREE()) { const L = IN.look; L.t = performance.now(); if (!L.on && hyp(e.clientX - L.x0, e.clientY - L.y0) > 10) { L.on = true; L.x = e.clientX; L.y = e.clientY; } if (L.on) { IN.lookX += (e.clientX - L.x) * 1.5; IN.lookY += (e.clientY - L.y) * 1.5; IN.lastLook = G.time; L.x = e.clientX; L.y = e.clientY; } e.preventDefault(); return; }
    if (IN.look && e.pointerId === IN.look.id) { const L = IN.look; L.t = performance.now(); if (!L.on && Math.abs(e.clientX - L.x0) > 12) { L.on = true; L.x = e.clientX; } if (L.on) { const d = (e.clientX - L.x) * 0.0085; CAMS.h -= d; if (CAT.mode === 'free') CAT.h -= d; L.x = e.clientX; }   /* the drag turns the cat too, so the view stays where you leave it */ e.preventDefault(); return; }
    if (e.pointerId !== IN.joy.id) return; e.preventDefault(); joyMove(e.clientX, e.clientY);
  });
  const end = e => {
    if (IN.look && e.pointerId === IN.look.id) IN.look = null;
    const ck = IN.click;
    if (ck && e.pointerId === ck.id) { IN.click = null; if (!ck.moved && e.type === 'pointerup' && performance.now() - ck.t0 < 600 && G.phase === 'play') tapWalk(ck.x, ck.y); }
    if (e.pointerId !== IN.joy.id) return; IN.joy.id = null; knob.style.transform = ''; base.classList.remove('held');
    if (!IN.joy.fixed) { base.style.display = ''; base.style.left = base.style.top = ''; }
  };
  T.addEventListener('pointerup', end); T.addEventListener('pointercancel', end); T.addEventListener('lostpointercapture', e => { if (IN.look && e.pointerId === IN.look.id) IN.look = null; });
  addEventListener('pointerup', e => { if (IN.look && e.pointerId === IN.look.id) IN.look = null; }, true); addEventListener('blur', () => { IN.look = null; });
  { // hairball: a hold button
    const b = document.getElementById('bHack'), up = e => { IN.hk.btn = false; b.classList.remove('down'); };
    b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); AU.init(); IN.hk.btn = true; b.classList.add('down'); try { b.setPointerCapture(e.pointerId); } catch (err) { } });
    b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('lostpointercapture', up);
    b.addEventListener('contextmenu', e => e.preventDefault());
  }
  for (const [id, n] of [['bMis', 'mis'], ['bCharm', 'charm'], ['bMeow', 'meow'], ['bZoom', 'zoom'], ['bJump', 'jump']]) {
    const b = document.getElementById(id);
    b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); AU.init(); IN.press(n); b.classList.add('down'); setTimeout(() => b.classList.remove('down'), 120); });
  }
}

// ---------- free look: the mouse turns the view (pointer lock), keys and sticks move relative to it ----------
const FREE = () => SETTINGS.ctl !== 'classic';
function lockMouse() { const el = document.getElementById('touch'); try { const p = el.requestPointerLock({ unadjustedMovement: true }); if (p && p.catch) p.catch(() => { try { el.requestPointerLock(); } catch (e) { } }); } catch (e) { try { el.requestPointerLock(); } catch (e2) { } } }
function unlockMouse() { if (document.pointerLockElement && document.exitPointerLock) document.exitPointerLock(); }
addEventListener('mousemove', e => { if (document.pointerLockElement && G.phase === 'play' && !G.paused) { IN.lookX += e.movementX; IN.lookY += e.movementY; IN.lastLook = G.time; } });
// losing the lock (Esc) pauses, like any other way out of the game
document.addEventListener('pointerlockchange', () => { const on = !!document.pointerLockElement; document.body.classList.toggle('locked', on); if (!on) { IN.lockLostT = performance.now(); if (G.phase === 'play' && !G.paused && FREE()) togglePause(); } });

// ---------- touch helpers: camera-relative steering, tap picking, walk-to autopilot ----------
function camYaw() { return Math.atan2(CAM.tgt[0] - CAM.pos[0], CAM.tgt[2] - CAM.pos[2]); }
// throttle and steer that turn the cat toward world heading `ang` and walk at `mag` (tank controls underneath)
function steerTo(ang, mag) {
  const diff = angWrap(CAT.h - ang), steer = clamp(diff * 3, -1, 1);
  const thr = Math.abs(diff) < 1.1 ? mag * clamp(Math.cos(diff), 0, 1) : 0;
  return [thr, steer];
}
// screen point -> the floor or furniture top it lands on, stopping at walls
function pickWorld(sx, sy) {
  const W = canvas.clientWidth || innerWidth, H = canvas.clientHeight || innerHeight, x = sx / W * 2 - 1, y = 1 - sy / H * 2, m = CAM.IVP;
  const un = z => { const X = m[0] * x + m[4] * y + m[8] * z + m[12], Y = m[1] * x + m[5] * y + m[9] * z + m[13], Z = m[2] * x + m[6] * y + m[10] * z + m[14], Wv = m[3] * x + m[7] * y + m[11] * z + m[15]; return [X / Wv, Y / Wv, Z / Wv]; };
  const a = un(-1), b = un(1), d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = hyp(d[0], d[1], d[2]); d[0] /= L; d[1] /= L; d[2] /= L;
  const at = t => [a[0] + d[0] * t, a[1] + d[1] * t, a[2] + d[2] * t];
  // nearest wall or closed door the ray enters
  let tw = 1e9;
  const slab = (x0, x1, y0, y1, z0, z1) => { let t0 = 0, t1 = 1e9; for (const [o, dd, lo, hi] of [[a[0], d[0], x0, x1], [a[1], d[1], y0, y1], [a[2], d[2], z0, z1]]) { if (Math.abs(dd) < 1e-9) { if (o < lo || o > hi) return 1e9; continue; } let u = (lo - o) / dd, v = (hi - o) / dd; if (u > v) [u, v] = [v, u]; t0 = Math.max(t0, u); t1 = Math.min(t1, v); if (t0 > t1) return 1e9; } return t0; };
  for (const w of WALLS) tw = Math.min(tw, slab(w.x0, w.x1, 0, APT.H, w.z0, w.z1));
  for (const k in DOORS) { const dr = DOORS[k]; if (doorBlocks(dr)) tw = Math.min(tw, slab(dr.x0, dr.x1, 0, 2.1, dr.z - 0.06, dr.z + 0.06)); }
  let best = null, bt = tw;
  // a tap on the top or the side of a piece of furniture means "go up there"
  for (const f of FURN) { if (f.top < 0.12) continue; const t = slab(f.x0, f.x1, f.base > 0.3 ? f.base : 0, f.top, f.z0, f.z1); if (t < bt) { const p = at(t), mx = Math.min(0.12, (f.x1 - f.x0) / 2), mz = Math.min(0.12, (f.z1 - f.z0) / 2); bt = t; best = { x: clamp(p[0], f.x0 + mx, f.x1 - mx), y: f.top, z: clamp(p[2], f.z0 + mz, f.z1 - mz), f }; } }
  if (!best && d[1] < 0) { const t = -a[1] / d[1]; if (t > 0 && t < tw) { const p = at(t); best = { x: p[0], y: 0, z: p[2], f: null }; } }
  if (!best && tw < 1e9) { const p = at(Math.max(0, tw - 0.25)); best = { x: p[0], y: 0, z: p[2], f: null }; }   // tapped a wall: walk to its foot
  if (best) { best.x = clamp(best.x, APT.x0 + 0.2, APT.x1 - 0.2); best.z = clamp(best.z, APT.z0 + 0.2, APT.z1 - 0.2); }
  return best;
}
function tapWalk(sx, sy) {
  const p = pickWorld(sx, sy); if (!p) return;
  if (p.f && p.f.top - CAT.y > CATK.jumpRise + 0.05 && !(CAT.y > 0.05 && supportAt(CAT.x, CAT.z, CAT.y).f === p.f)) {
    // too high for one jump: aim for whatever lower furniture overlaps it (a counter under a shelf), or its foot
    const lo = topAt(p.x, p.z, CAT.y + CATK.jumpRise); if (lo.f) { p.y = lo.y; p.f = lo.f; } else { p.y = 0; p.f = null; }
  }
  if (!p.f) { const q = { x: p.x, z: p.z }; collideCat(q, CATK.R + 0.02, 0); p.x = q.x; p.z = q.z; }
  IN.auto = { x: p.x, y: p.y, z: p.z, f: p.f, t0: G.time, path: null, plan: -9, best: 1e9, bestT: G.time, stuck: 0, jumps: 0 };
}
// walk-to: route on the floor, hop up onto the tapped furniture, or walk off a counter toward a lower spot
function autoDrive(a) {
  const c = CAT;
  if (catBusy() || c.mode === 'sit' && c.sit.t < 0.3) return [0, 0];
  const here = supportAt(c.x, c.z, c.y + 0.02), onTarget = a.f ? here.f === a.f && Math.abs(c.y - a.y) < 0.08 : c.y < 0.05;
  const up = !onTarget && a.y > c.y + 0.12;
  let gx = a.x, gz = a.z;
  if (up) {
    // step to the side of that furniture nearest the cat, face it, jump
    const f = a.f, qx = clamp(c.x, f.x0, f.x1), qz = clamp(c.z, f.z0, f.z1), dq = d2(c.x, c.z, qx, qz);
    if (dq < 0.75 || (dq < 1.1 && G.time - a.bestT > 0.6)) {
      const tx = clamp(a.x, f.x0 + 0.12, f.x1 - 0.12), tz = clamp(a.z, f.z0 + 0.12, f.z1 - 0.12), ang = angTo(c.x, c.z, inBox(f, c.x, c.z) ? tx : qx, inBox(f, c.x, c.z) ? tz : qz);
      if (Math.abs(angWrap(c.h - ang)) < 0.2) { a.jumps++; if (a.jumps > 4) IN.auto = null; catJump(); a.bestT = G.time; a.best = 1e9; return [0, 0]; }
      return [0, clamp(angWrap(c.h - ang) * 3, -1, 1)];
    }
    const ox = c.x - qx, oz = c.z - qz, ol = hyp(ox, oz) || 1; gx = qx + ox / ol * 0.45; gz = qz + oz / ol * 0.45;
  }
  const dGoal = d2(c.x, c.z, gx, gz);
  if (!up && onTarget && dGoal < 0.2) { IN.auto = null; return [0, 0]; }
  // floor routing around furniture and through doorways
  let wx = gx, wz = gz;
  if (c.y < 0.05) {
    if (!a.path || G.time - a.plan > 1.5) { a.path = navPath(c.x, c.z, gx, gz); a.plan = G.time; }
    while (a.path.length > 1 && d2(c.x, c.z, a.path[0][0], a.path[0][1]) < 0.3) a.path.shift();
    if (a.path.length) { wx = a.path[0][0]; wz = a.path[0][1]; }
    if (a.path.length <= 1) { wx = gx; wz = gz; }
  } else a.path = null;
  // stuck: no progress for a while -> re-plan, then give up
  if (dGoal < a.best - 0.08) { a.best = dGoal; a.bestT = G.time; }
  else if (G.time - a.bestT > 1.6) { a.stuck++; a.path = null; a.best = 1e9; a.bestT = G.time; if (a.stuck > 3) { IN.auto = null; return [0, 0]; } }
  const r = steerTo(angTo(c.x, c.z, wx, wz), c.y > 0.05 && a.y < c.y - 0.1 ? 0.85 : clamp(dGoal * 1.4 + 0.3, 0, 0.85));
  return r;
}

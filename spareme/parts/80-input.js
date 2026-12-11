// ---------- input: keyboard, gamepad, and touch (a floating joystick under the left thumb plus HOP on the right) ----------
// Stick up = push (W), down = brake (S), left / right steer. The stick self-heals when a lift-off is lost (app switch, notification shade).
const IN = {
  k: {}, hopQ: false, touch: false, joy: { id: null, ox: 0, oy: 0, x: 0, y: 0 }, override: null, pad: {}, padOk: true, out: { steer: 0, thr: 0, hop: false },
  press() { this.hopQ = true; },
  read() {
    const o = this.out;
    if (BOT.on) { botInput(o); this.hopQ = false; return o; }
    if (this.override) { o.steer = this.override.steer || 0; o.thr = this.override.thr || 0; o.hop = this.hopQ; this.hopQ = false; return o; }
    let t = 0, s = 0;
    if (this.k.KeyW || this.k.ArrowUp) t += 1; if (this.k.KeyS || this.k.ArrowDown) t -= 1;
    if (this.k.KeyA || this.k.ArrowLeft) s -= 1; if (this.k.KeyD || this.k.ArrowRight) s += 1;
    let pads = []; if (this.padOk && navigator.getGamepads) { try { pads = navigator.getGamepads() || []; } catch (e) { this.padOk = false; } }
    for (const p of pads) {
      if (!p) continue; const ax = p.axes[0] || 0, ay = p.axes[1] || 0;
      if (Math.abs(ax) > 0.16) s += ax; if (Math.abs(ay) > 0.22) t -= ay;
      if (p.buttons[7] && p.buttons[7].value > 0.2) t += p.buttons[7].value; if (p.buttons[6] && p.buttons[6].value > 0.2) t -= p.buttons[6].value;
      const a = !!(p.buttons[0] && p.buttons[0].pressed) || !!(p.buttons[2] && p.buttons[2].pressed); if (a && !this.pad.a) this.hopQ = true; this.pad.a = a;
      const st = !!(p.buttons[9] && p.buttons[9].pressed); if (st && !this.pad.st) togglePause(); this.pad.st = st;
    }
    if (this.joy.id !== null) {
      const R = 56; let dx = (this.joy.x - this.joy.ox) / R, dy = (this.joy.y - this.joy.oy) / R; const l = hyp(dx, dy); if (l > 1) { dx /= l; dy /= l; }
      const dz = 0.14, f = v => Math.abs(v) < dz ? 0 : Math.sign(v) * (Math.abs(v) - dz) / (1 - dz);
      s += f(dx); const up = f(-dy); t += Math.abs(up) > 0.25 ? Math.sign(up) * (Math.abs(up) - 0.25) / 0.75 : 0;   // a wider dead band up and down, so steering alone does not push or brake
    }
    o.steer = clamp(s, -1, 1); o.thr = clamp(t, -1, 1); o.hop = this.hopQ; this.hopQ = false; return o;
  },
  resetJoy() { this.joy.id = null; const b = $('joyBase'), k = $('joyKnob'); if (b) b.style.display = 'none'; if (k) k.style.transform = ''; }
};
addEventListener('keydown', e => {
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  IN.k[e.code] = true; AU.init();
  if (e.code === 'Space' || e.code === 'Enter') { if (G.phase === 'menu' && e.code === 'Enter') { startGame(); return; } IN.press(); }
  if (e.code === 'Escape' || e.code === 'KeyP') togglePause();
});
addEventListener('keyup', e => { IN.k[e.code] = false; });
addEventListener('blur', () => { IN.k = {}; IN.resetJoy(); });
addEventListener('pagehide', () => IN.resetJoy());
document.addEventListener('visibilitychange', () => { if (document.hidden) { IN.resetJoy(); if (G.phase === 'roll' || G.phase === 'aim') togglePause(true); } });
{
  const T = $('touch'), base = $('joyBase'), knob = $('joyKnob'), hopB = $('hopBtn'), R = 56;
  const playing = () => !G.paused && ['intro', 'aim', 'roll', 'settle', 'result'].includes(G.phase);
  const showTouch = () => { if (IN.touch) return; IN.touch = true; document.body.classList.add('touch'); };
  if (matchMedia('(pointer:coarse)').matches) showTouch();
  addEventListener('pointerdown', e => { if (e.pointerType === 'touch') showTouch(); }, true);
  T.addEventListener('pointerdown', e => {
    e.preventDefault(); AU.init();
    if (!playing()) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (G.phase === 'intro' || G.phase === 'result') { IN.press(); return; }   // any tap skips a card or a replay
    if (e.clientX < innerWidth * 0.5) {
      // a new touch on the left always takes the stick, even if an old pointer never sent its pointerup
      IN.joy.id = e.pointerId; IN.joy.ox = IN.joy.x = e.clientX; IN.joy.oy = IN.joy.y = e.clientY;
      base.style.display = 'block'; base.style.left = e.clientX + 'px'; base.style.top = e.clientY + 'px'; knob.style.transform = '';
      try { T.setPointerCapture(e.pointerId); } catch (err) { }
    } else { IN.press(); hopB.classList.add('down'); setTimeout(() => hopB.classList.remove('down'), 110); }
  });
  T.addEventListener('pointermove', e => {
    if (e.pointerId !== IN.joy.id) return; e.preventDefault();
    IN.joy.x = e.clientX; IN.joy.y = e.clientY;
    let dx = e.clientX - IN.joy.ox, dy = e.clientY - IN.joy.oy; const l = hyp(dx, dy);
    if (l > R * 1.6) { IN.joy.ox += dx * (1 - R * 1.6 / l); IN.joy.oy += dy * (1 - R * 1.6 / l); base.style.left = IN.joy.ox + 'px'; base.style.top = IN.joy.oy + 'px'; dx = e.clientX - IN.joy.ox; dy = e.clientY - IN.joy.oy; }
    const k = Math.min(1, R / (hyp(dx, dy) || 1)); knob.style.transform = `translate(${dx * k}px,${dy * k}px)`;
  });
  const end = e => { if (e.pointerId !== IN.joy.id) return; IN.resetJoy(); };
  T.addEventListener('pointerup', end); T.addEventListener('pointercancel', end); T.addEventListener('lostpointercapture', end);
  addEventListener('pointerup', end, true); addEventListener('pointercancel', end, true);
  T.addEventListener('contextmenu', e => e.preventDefault()); T.addEventListener('selectstart', e => e.preventDefault());
  hopB.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); AU.init(); if (playing()) IN.press(); hopB.classList.add('down'); });
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave', 'lostpointercapture']) hopB.addEventListener(ev, () => hopB.classList.remove('down'));
  hopB.addEventListener('contextmenu', e => e.preventDefault());
}

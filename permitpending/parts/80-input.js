// ---------- input (shared): keyboard, gamepad, one fixed touch joystick bottom-left, five buttons ----------
// Buttons: 'jump' (Space, big), 'a' (E, context), 'b' (F, context), 'voice' (Q, round), 'zoom' (Shift, round).
// Tank steering like Staff Training: up = forward, down = back, left/right turn. The touch stick self-heals when a lift-off is lost.
const IN = {
  k: {}, thr: 0, steer: 0, q: {}, held: {}, touch: false, joy: { id: null, ox: 0, oy: 0, x: 0, y: 0 }, override: null, pad: {},
  press(n) { this.q[n] = true; },
  take(n) { const v = this.q[n]; this.q[n] = false; return v; },
  isHeld(n) { return !!this.held[n]; },
  update() {
    if (this.playing !== (G.phase === 'play')) { this.playing = G.phase === 'play'; document.body.classList.toggle('playing', this.playing); if (!this.playing) this.resetJoy(); }
    if (this.override) { this.thr = this.override.thr || 0; this.steer = this.override.steer || 0; return; }
    let t = 0, s = 0;
    if (this.k.KeyW || this.k.ArrowUp) t += 1; if (this.k.KeyS || this.k.ArrowDown) t -= 1;
    if (this.k.KeyA || this.k.ArrowLeft) s -= 1; if (this.k.KeyD || this.k.ArrowRight) s += 1;
    let pads = []; if (this.padOk !== false && navigator.getGamepads) { try { pads = navigator.getGamepads() || []; } catch (e) { this.padOk = false; } }
    for (const p of pads) {
      if (!p) continue; const ax = p.axes[0] || 0, ay = p.axes[1] || 0;
      if (Math.abs(ax) > 0.18) s += ax; if (Math.abs(ay) > 0.2) t -= ay;
      const map = { 0: 'jump', 2: 'a', 1: 'b', 3: 'voice', 5: 'zoom', 7: 'zoom', 4: 'a' };
      for (const b in map) { const on = !!(p.buttons[b] && p.buttons[b].pressed); if (on && !this.pad[b]) this.press(map[b]); if (on) this.held[map[b]] = true; else if (this.pad[b]) this.held[map[b]] = false; this.pad[b] = on; }
      const stb = !!(p.buttons[9] && p.buttons[9].pressed); if (stb && !this.pad.st) togglePause(); this.pad.st = stb;
    }
    if (this.joy.id !== null) {
      const R = 52; let dx = (this.joy.x - this.joy.ox) / R, dy = (this.joy.y - this.joy.oy) / R; const l = hyp(dx, dy); if (l > 1) { dx /= l; dy /= l; }
      const dz = 0.16, f = v => Math.abs(v) < dz ? 0 : Math.sign(v) * (Math.abs(v) - dz) / (1 - dz);
      s += f(dx); t += f(-dy);
    }
    this.thr = clamp(t, -1, 1); this.steer = clamp(s, -1, 1);
  },
  resetJoy() { this.joy.id = null; const k = document.getElementById('joyKnob'), b = document.getElementById('joyBase'); if (k) k.style.transform = ''; if (b) b.classList.remove('held'); }
};
// Staff Training's turning feel: small sideways pushes turn gently (response curve), and the faster you move the slower you turn
// heading h faces (sin h, cos h); with x east and z south a rising h turns LEFT on screen, so right (D, stick right) must lower it
function steerTurn(base, steer, spd, full = 3) { const c = Math.sign(steer) * Math.pow(Math.abs(steer), 1.5); return -c * base * (0.55 + 0.45 * (1 - Math.min(1, Math.abs(spd) / full))); }
const KEYMAP = { KeyE: 'a', KeyF: 'b', KeyR: 'b', KeyQ: 'voice', Space: 'jump', ShiftLeft: 'zoom', ShiftRight: 'zoom', KeyZ: 'zoom', Enter: 'finish' };
addEventListener('keydown', e => {
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  const n = KEYMAP[e.code]; if (n) IN.held[n] = true;
  if (e.repeat) return;
  IN.k[e.code] = true; if (n) IN.press(n);
  if (e.code === 'Escape' || e.code === 'KeyP') togglePause();
  AU.init();
});
addEventListener('keyup', e => { IN.k[e.code] = false; const n = KEYMAP[e.code]; if (n) IN.held[n] = false; });
addEventListener('blur', () => { IN.k = {}; IN.held = {}; IN.resetJoy(); });
addEventListener('pagehide', () => IN.resetJoy());
document.addEventListener('visibilitychange', () => { if (document.hidden) { IN.resetJoy(); IN.held = {}; } });
{
  const T = document.getElementById('touch'), base = document.getElementById('joyBase'), knob = document.getElementById('joyKnob');
  const showTouch = () => { if (IN.touch) return; IN.touch = true; document.body.classList.add('touch'); };
  if (matchMedia('(pointer:coarse)').matches) showTouch();
  addEventListener('pointerdown', e => { if (e.pointerType === 'touch') showTouch(); }, true);
  T.addEventListener('contextmenu', e => e.preventDefault());
  const R = 52, fixedCentre = () => { const r = base.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  const joyMove = (x, y) => {
    IN.joy.x = x; IN.joy.y = y; let dx = x - IN.joy.ox, dy = y - IN.joy.oy;
    if (!IN.joy.fixed) { const l = hyp(dx, dy); if (l > R * 1.6) { IN.joy.ox += dx * (1 - R * 1.6 / l); IN.joy.oy += dy * (1 - R * 1.6 / l); base.style.left = IN.joy.ox + 'px'; base.style.top = IN.joy.oy + 'px'; dx = x - IN.joy.ox; dy = y - IN.joy.oy; } }
    const k = Math.min(1, R / (hyp(dx, dy) || 1)); knob.style.transform = `translate(${dx * k}px,${dy * k}px)`;
  };
  T.addEventListener('pointerdown', e => {
    e.preventDefault(); AU.init();
    if (G.phase !== 'play') return;
    if (e.pointerType === 'mouse') {
      if (e.button !== 0 || IN.touch) return;
      if (e.clientX > innerWidth * 0.55) return;
      IN.joy.id = e.pointerId; IN.joy.fixed = false; IN.joy.ox = IN.joy.x = e.clientX; IN.joy.oy = IN.joy.y = e.clientY;
      base.style.display = 'block'; base.style.left = e.clientX + 'px'; base.style.top = e.clientY + 'px'; knob.style.transform = '';
    } else {
      const [cx, cy] = fixedCentre(); if (hyp(e.clientX - cx, e.clientY - cy) > R * 2.3) return;
      IN.joy.id = e.pointerId; IN.joy.fixed = true; IN.joy.ox = cx; IN.joy.oy = cy; base.classList.add('held'); joyMove(e.clientX, e.clientY);   // a new touch always takes the stick
    }
    try { T.setPointerCapture(e.pointerId); } catch (err) { }
  });
  T.addEventListener('pointermove', e => { if (e.pointerId !== IN.joy.id) return; e.preventDefault(); joyMove(e.clientX, e.clientY); });
  const end = e => {
    if (e.pointerId !== IN.joy.id) return; IN.joy.id = null; knob.style.transform = ''; base.classList.remove('held');
    if (!IN.joy.fixed) { base.style.display = ''; base.style.left = base.style.top = ''; }
  };
  T.addEventListener('pointerup', end); T.addEventListener('pointercancel', end); T.addEventListener('lostpointercapture', end);
  addEventListener('pointerup', end); addEventListener('pointercancel', end);
  for (const [id, n] of [['bA', 'a'], ['bB', 'b'], ['bVoice', 'voice'], ['bZoom', 'zoom'], ['bJump', 'jump']]) {
    const b = document.getElementById(id); if (!b) continue;
    b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); AU.init(); IN.press(n); IN.held[n] = true; IN.held[n + 'K'] = true; b.classList.add('down'); });
    const up = () => { IN.held[n] = false; IN.held[n + 'K'] = false; b.classList.remove('down'); };
    b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('pointerleave', up); b.addEventListener('lostpointercapture', up);
    b.addEventListener('contextmenu', e => e.preventDefault());
  }
}

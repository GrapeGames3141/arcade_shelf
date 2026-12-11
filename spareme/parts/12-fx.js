// ---------- particles (from the shared kit, trimmed) ----------
// Particles draw as 'p*' prims: same shapes as the normal ones but in the NOINK group (no outlines, no shadows, no depth write).
{
  const s = geoSph(8, 12), b = geoBox(), q = geoQuad();
  addGeo('psph', s.P, s.I); addGeo('pbox', b.P, b.I); addGeo('pquad', q.P, q.I);
  for (const n of ['psph', 'pbox', 'pquad']) NOINK.add(n);
  // flat ring (shockwaves): outer radius 0.5 (scale 2r), inner 0.39
  const P = [], I = [], N = 28;
  for (let i = 0; i < N; i++) { const a = i / N * TAU, c = Math.cos(a), sn = Math.sin(a); P.push(c * 0.5, 0, sn * 0.5, 0, 1, 0, 0, 0, c * 0.39, 0, sn * 0.39, 0, 1, 0, 0, 1); }
  for (let i = 0; i < N; i++) { const a = i * 2, b2 = ((i + 1) % N) * 2; I.push(a, a + 1, b2, a + 1, b2 + 1, b2); }
  addGeo('ring', P, I);
}
const FX = {
  P: [], max: 700,
  add(o) { if (this.P.length >= this.max) this.P.shift(); o.t = 0; this.P.push(o); return o; },
  // dust / smoke puffs: n pale blobs that swell, drift up and shrink away
  puff(x, y, z, n = 4, o = {}) {
    const col = o.col || [0.92, 0.88, 0.8];
    for (let i = 0; i < n; i++) { const a = Math.random() * TAU, sp = (0.2 + Math.random() * 0.8) * (o.spread || 1.1);
      this.add({ k: 'psph', x: x + Math.cos(a) * 0.1, y: y + Math.random() * 0.1, z: z + Math.sin(a) * 0.1, vx: Math.cos(a) * sp, vy: (0.15 + Math.random() * 0.55) * (o.rise || 1), vz: Math.sin(a) * sp + (o.vz || 0), life: (0.45 + Math.random() * 0.4) * (o.life || 1), size: (0.18 + Math.random() * 0.16) * (o.size || 1), col: shade(col, 0.92 + Math.random() * 0.14), g: -0.1, drag: 2.6, grow: 1 }); }
  },
  // wood chips / splinters that fly out, tumble, bounce once and settle
  chips(x, y, z, n = 8, o = {}) {
    const cols = o.cols || [C('#f4efe2'), C('#e9dfc8'), C('#d9442e'), C('#fbf8f0')];
    for (let i = 0; i < n; i++) { const a = Math.random() * TAU, sp = (0.8 + Math.random() * 2.4) * (o.power || 1);
      this.add({ k: 'pbox', x, y, z, vx: Math.cos(a) * sp + (o.vx || 0), vy: (1.6 + Math.random() * 2.6) * (o.power || 1), vz: Math.sin(a) * sp + (o.vz || 0), life: 0.7 + Math.random() * 0.6, size: 0.04 + Math.random() * 0.06, sy: 0.4, col: cols[Math.floor(Math.random() * cols.length)], g: 11, bounce: 0.35, spin: (Math.random() - 0.5) * 28, shrink: 0.6 }); }
  },
  sparks(x, y, z, n = 14, o = {}) {
    const cols = o.cols || [[1, 0.85, 0.3, 1], [1, 0.55, 0.15, 1], [1, 1, 0.8, 1]];
    for (let i = 0; i < n; i++) { const a = Math.random() * TAU, sp = 1.2 + Math.random() * 3;
      this.add({ k: 'psph', x, y, z, vx: Math.cos(a) * sp, vy: 0.8 + Math.random() * 3.2, vz: Math.sin(a) * sp + (o.vz || 0), life: 0.3 + Math.random() * 0.45, size: 0.03 + Math.random() * 0.04, col: cols[Math.floor(Math.random() * cols.length)], g: 9, drag: 0.5, shrink: 1 }); }
    this.add({ k: 'psph', x, y, z, vx: 0, vy: 0, vz: 0, life: 0.14, size: 0.5 * (o.flash || 1), col: [1, 0.95, 0.7, 1], shrink: 1 });
  },
  // stars for a clean hit, confetti for a strike
  stars(x, y, z, n = 6, col = [1, 0.9, 0.35, 1]) {
    for (let i = 0; i < n; i++) { const a = Math.random() * TAU, sp = 0.6 + Math.random() * 1.6;
      this.add({ k: 'star', x: x + (Math.random() - 0.5) * 0.3, y: y + Math.random() * 0.3, z: z + (Math.random() - 0.5) * 0.3, vx: Math.cos(a) * sp * 1.6, vy: 1.5 + Math.random() * 2.5, vz: Math.sin(a) * sp * 1.6, life: 0.45 + Math.random() * 0.4, size: 0.1 + Math.random() * 0.08, col, g: 4, drag: 1.2, shrink: 0.8, rot: Math.random() * 3 }); }
  },
  confetti(x, y, z, n = 60, spread = 4) {
    const cols = [[1, 0.25, 0.5, 0.6], [0.2, 0.9, 0.85, 0.6], [1, 0.85, 0.2, 0.6], [0.6, 0.4, 1, 0.6], [1, 1, 1, 0.5]];
    for (let i = 0; i < n; i++) { const a = Math.random() * TAU, sp = Math.random() * spread;
      this.add({ k: 'pquad', x: x + Math.cos(a) * 0.4, y: y + Math.random() * 0.5, z: z + Math.sin(a) * 0.4, vx: Math.cos(a) * sp, vy: 3 + Math.random() * 5, vz: Math.sin(a) * sp, life: 1.8 + Math.random() * 1.4, size: 0.09 + Math.random() * 0.08, col: cols[i % cols.length], g: 5.5, drag: 1.1, flutter: 2 + Math.random() * 2, rot: Math.random() * TAU, spin: (Math.random() - 0.5) * 10, shrink: 0.25 }); }
  },
  ring(x, y, z, r0, r1, life = 0.5, col = [1, 1, 1, 0.6]) { this.add({ k: 'ring', x, y, z, vx: 0, vy: 0, vz: 0, life, size: r0, size1: r1, col, g: 0 }); },
  clear() { this.P.length = 0; },
  update(dt) {
    const P = this.P;
    for (let i = P.length - 1; i >= 0; i--) {
      const p = P[i]; p.t += dt; if (p.t >= p.life) { P[i] = P[P.length - 1]; P.pop(); continue; }
      if (p.drag) { const k = Math.exp(-p.drag * dt); p.vx *= k; p.vz *= k; if (p.grow) p.vy *= k; }
      p.vy -= (p.g === undefined ? 0 : p.g) * dt;
      if (p.flutter) { p.vx += Math.sin(p.t * p.flutter * 2.3 + p.rot) * 1.4 * dt; p.vz += Math.cos(p.t * p.flutter * 1.9 + p.rot) * 1.4 * dt; p.vy = Math.max(p.vy, -1.4); }
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.bounce !== undefined) { const gy = p.size * 0.5; if (p.y < gy) { p.y = gy; if (p.vy < -0.8) { p.vy *= -p.bounce; p.vx *= 0.5; p.vz *= 0.5; } else { p.vy = 0; p.vx *= 0.8; p.vz *= 0.8; p.spin *= 0.8; } } }
      if (p.flutter && p.y < 0.02) { p.y = 0.02; p.vx = p.vz = p.vy = 0; p.spin = 0; p.flutter = 0.001; }
      if (p.spin) p.rot = (p.rot || 0) + p.spin * dt;
    }
  },
  draw() {
    const old = TGT, P = this.P;
    for (const p of P) {
      const u = p.t / p.life; let sc = p.size;
      if (p.grow) sc *= (0.35 + 0.65 * Math.min(1, u * 3)) * (1 - smooth(0.45, 1, u) * 0.95);
      else if (p.shrink) sc *= 1 - smooth(1 - p.shrink, 1, u) * 0.98;
      if (p.twinkle) sc *= 0.55 + 0.45 * Math.sin(p.t * 30 + p.x * 9);
      if (p.k === 'ring') { TGT = SET.glass; const r = lerp(p.size, p.size1, 1 - (1 - u) * (1 - u)) * 2; put('ring', p.x, p.y, p.z, 0, 0, 0, r, 1, r, p.col); continue; }
      TGT = SET.dyn;
      if (p.k === 'star') { const yw = Math.atan2(CAM.pos[0] - p.x, CAM.pos[2] - p.z); put('pquad', p.x, p.y, p.z, yw, 0, 0.785 + p.rot + p.t * 6, sc, sc, 1, p.col); put('pquad', p.x, p.y, p.z, yw, 0, p.rot + p.t * 6, sc * 0.75, sc * 0.75, 1, [1, 1, 0.9, 1]); }
      else if (p.k === 'pbox') put('pbox', p.x, p.y, p.z, p.rot || 0, (p.rot || 0) * 0.7, 0, sc, sc * (p.sy || 1), sc, p.col);
      else if (p.k === 'pquad') put('pquad', p.x, p.y, p.z, p.rot, 1.2 + Math.sin(p.t * 6 + p.rot) * 0.5, 0, sc, sc * 1.3, 1, p.col);
      else put('psph', p.x, p.y, p.z, 0, 0, 0, sc * 2, sc * 2, sc * 2, p.col);
    }
    TGT = old;
  }
};
// per-frame step for FX and the camera / screen effects
function fxStep(dt) {
  FX.update(dt);
  FXS.kick *= Math.exp(-dt * 6); if (FXS.kick < 0.02) FXS.kick = 0; FXS.shake *= Math.exp(-dt * 7); if (FXS.shake < 0.003) FXS.shake = 0;
  if (FXS.flash[3] > 0) FXS.flash[3] = Math.max(0, FXS.flash[3] - dt * 1.2 / FXS.flashDur);
}

// ===================== sound: everything is synthesized =====================
const Snd = {
  ctx: null, on: true, music: true, vol: 0.8,
  start() {
    if (this.ctx || !this.want) { this.ctx?.resume?.(); return; } let c; try { c = this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    const o = this.out = c.createDynamicsCompressor(); o.threshold.value = -16; o.ratio.value = 5; this.master = c.createGain(); this.master.gain.value = this.on ? this.vol : 0; o.connect(this.master).connect(c.destination);
    const n = this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const rv = this.rev = c.createConvolver(), L = c.sampleRate * 1.7, ir = c.createBuffer(2, L, c.sampleRate); for (let k = 0; k < 2; k++) { const q = ir.getChannelData(k); for (let i = 0; i < L; i++) q[i] = (Math.random() * 2 - 1) * (1 - i / L) ** 3.2; } rv.buffer = ir; const rg = c.createGain(); rg.gain.value = 0.35; rv.connect(rg).connect(o);
    // the player's engine: two detuned saws, a turbine whine and track rumble
    const e = this.eng = { g: c.createGain(), f: c.createBiquadFilter(), a: c.createOscillator(), b: c.createOscillator(), w: c.createOscillator(), wg: c.createGain(), r: c.createBufferSource(), rf: c.createBiquadFilter(), rg: c.createGain(), t: c.createBufferSource(), tf: c.createBiquadFilter(), tg: c.createGain() }; e.a.type = 'sawtooth'; e.b.type = 'square'; e.w.type = 'triangle'; e.g.gain.value = 0; e.wg.gain.value = 0; e.rg.gain.value = 0; e.tg.gain.value = 0; e.f.type = 'lowpass'; e.f.frequency.value = 260; e.rf.type = 'bandpass'; e.rf.frequency.value = 180; e.rf.Q.value = 0.8; e.tf.type = 'bandpass'; e.tf.frequency.value = 900; e.tf.Q.value = 0.5; e.r.buffer = e.t.buffer = n; e.r.loop = e.t.loop = true;
    e.a.connect(e.f); e.b.connect(e.f); e.f.connect(e.g).connect(o); e.w.connect(e.wg).connect(o); e.r.connect(e.rf).connect(e.rg).connect(o); e.t.connect(e.tf).connect(e.tg).connect(o); for (const k of [e.a, e.b, e.w, e.r, e.t]) k.start();
    this.mg = c.createGain(); this.mg.gain.value = this.music ? 0.32 : 0; this.mg.connect(o); this.next = c.currentTime + 0.1; this.beat = 0;
  },
  engine(sp, th, boost, alive, air) { const e = this.eng; if (!e) return; const t = this.ctx.currentTime, s = (p, v, k = 0.08) => p.setTargetAtTime(v, t, k), r = Math.min(1, sp / 15), f = 34 + r * 34 + Math.abs(th) * 14 + (air ? 16 : 0); s(e.a.frequency, f); s(e.b.frequency, f * 0.502); s(e.f.frequency, 190 + r * 420 + Math.abs(th) * 240); s(e.g.gain, alive ? 0.075 + Math.abs(th) * 0.035 : 0); s(e.w.frequency, 420 + r * 620 + boost * 700); s(e.wg.gain, alive ? 0.006 + r * 0.008 + boost * 0.02 : 0); s(e.rg.gain, alive && !air ? r * 0.16 : 0); s(e.rf.frequency, 120 + r * 170); s(e.tg.gain, alive ? boost * 0.24 : 0, 0.05); s(e.tf.frequency, 500 + boost * 900); },
  at(p) { // volume and pan from the camera
    if (!p) return { v: 1, n: 0 }; const d = [p[0] - cam.p[0], p[1] - cam.p[1], p[2] - cam.p[2]], l = Math.hypot(...d); return { v: 1 / (1 + (l / 16) ** 1.5), n: clamp(dot(d, cam.r) / Math.max(l, 3), -0.85, 0.85), l }; },
  chan(p, g, wet = 0.4) { const c = this.ctx, a = this.at(p), o = c.createGain(), q = c.createStereoPanner ? c.createStereoPanner() : c.createGain(); if (q.pan) q.pan.value = a.n; o.gain.value = g * a.v; o.connect(q); q.connect(this.out); if (wet) { const w = c.createGain(); w.gain.value = wet; q.connect(w).connect(this.rev); } return o; },
  tone(o, type, f0, f1, t, g, dl = 0, curve = 0.004) { const c = this.ctx, k = c.currentTime + dl, s = c.createOscillator(), e = c.createGain(); s.type = type; s.frequency.setValueAtTime(f0, k); s.frequency.exponentialRampToValueAtTime(Math.max(12, f1), k + t); e.gain.setValueAtTime(0.0001, k); e.gain.exponentialRampToValueAtTime(g, k + curve); e.gain.exponentialRampToValueAtTime(0.0001, k + t); s.connect(e).connect(o); s.start(k); s.stop(k + t + 0.03); },
  hiss(o, type, f0, f1, q, t, g, dl = 0, a = 0.003) { const c = this.ctx, k = c.currentTime + dl, s = c.createBufferSource(), f = c.createBiquadFilter(), e = c.createGain(); s.buffer = this.noise; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, k); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), k + t); e.gain.setValueAtTime(0.0001, k); e.gain.exponentialRampToValueAtTime(g, k + a); e.gain.exponentialRampToValueAtTime(0.0001, k + t); s.connect(f).connect(e).connect(o); s.start(k, Math.random()); s.stop(k + t + 0.03); },
  play(n, p, x = 1) {
    if (!this.ctx || !this.on || this.ctx.state !== 'running') return; if (p && this.at(p).l > 130) return; const T = (...a) => this.tone(...a), H = (...a) => this.hiss(...a); let o;
    switch (n) {
      case 'fire': o = this.chan(p, 0.9); H(o, 'bandpass', 2600, 500, 0.8, 0.34, 0.8); T(o, 'sine', 210, 48, 0.2, 0.8); H(o, 'highpass', 3000, 6000, 0.5, 0.5, 0.16, 0.02); break;
      case 'boom': o = this.chan(p, 1.5, 0.7); T(o, 'sine', 170, 26, 0.75, 1.3); T(o, 'triangle', 420, 60, 0.18, 0.7); H(o, 'lowpass', 3400, 130, 0.7, 0.7, 1.1); H(o, 'bandpass', 900, 3800, 3, 0.35, 0.22, 0.03, 0.12); break; // the rising tail is the shove
      case 'hit': o = this.chan(p, 1.2, 0.5); T(o, 'square', 330, 90, 0.12, 0.35); T(o, 'sine', 95, 30, 0.6, 1.3); break;
      case 'mark': o = this.chan(null, 0.3, 0); T(o, 'triangle', 1250, 1250, 0.05, 0.5); T(o, 'triangle', 1870, 1870, 0.07, 0.4, 0.045); break;
      case 'clank': o = this.chan(p, clamp(x / 16, 0.1, 1) * 0.9, 0.6); for (const f of [173, 311, 487, 742, 1130]) T(o, 'square', f * (0.95 + Math.random() * 0.1), f * 0.93, 0.16 + 60 / f, 0.12); H(o, 'lowpass', 1400, 200, 1, 0.18, 0.7); break;
      case 'land': o = this.chan(p, clamp(x / 13, 0.12, 1)); T(o, 'sine', 95, 34, 0.24, 1.1); H(o, 'lowpass', 700, 120, 1, 0.22, 0.8); break;
      case 'glass': o = this.chan(p, 0.75, 0.6); H(o, 'highpass', 4200, 7000, 0.7, 0.5, 0.6); for (let i = 0; i < 11; i++) T(o, 'sine', 2100 + Math.random() * 4300, 1900 + Math.random() * 3600, 0.08 + Math.random() * 0.24, 0.12, Math.random() * 0.32); break;
      case 'death': o = this.chan(p, 1.7, 0.9); T(o, 'sine', 130, 20, 1.3, 1.4); H(o, 'lowpass', 2600, 70, 0.7, 1.5, 1.2); H(o, 'bandpass', 500, 120, 1, 0.9, 0.7, 0.08); for (let i = 0; i < 6; i++) T(o, 'square', 140 + Math.random() * 600, 90, 0.2, 0.09, 0.15 + Math.random() * 0.8); break;
      case 'lava': o = this.chan(p, 1.4, 0.8); H(o, 'lowpass', 900, 90, 0.8, 1.6, 1.1); H(o, 'highpass', 5200, 2200, 0.5, 2.2, 0.35, 0.15, 0.2); T(o, 'sine', 90, 24, 0.9, 1); break;
      case 'fall': o = this.chan(null, 0.3); T(o, 'sine', 900, 130, 1.5, 0.5); break;
      case 'turbo': o = this.chan(p, 0.6, 0.3); H(o, 'bandpass', 400, 2600, 1.4, 0.4, 0.7, 0, 0.08); T(o, 'sawtooth', 90, 210, 0.3, 0.2); break;
      case 'jump': o = this.chan(p, 0.9, 0.4); T(o, 'sawtooth', 110, 640, 0.32, 0.4); H(o, 'bandpass', 700, 3600, 1, 0.4, 0.7); T(o, 'sine', 80, 40, 0.2, 1); break;
      case 'launch': o = this.chan(p, 1.3, 0.6); H(o, 'bandpass', 380, 2900, 1.1, 0.75, 1, 0.02, 0.12); T(o, 'sawtooth', 70, 300, 0.42, 0.3); T(o, 'sine', 120, 34, 0.5, 1.2); break;
      case 'gust': o = this.chan(null, 0.55, 0.5); H(o, 'bandpass', 260, 520, 1.6, 4.6, 0.8, 0, 1.4); H(o, 'bandpass', 900, 1300, 5, 4.2, 0.16, 0.3, 1.6); break;
      case 'thunder': o = this.chan(null, 0.7, 0.9); H(o, 'lowpass', 420, 60, 0.8, 3.2, 1.2, 0, 0.05); H(o, 'lowpass', 1800, 200, 0.8, 0.5, 0.5); break;
      case 'jets': o = this.chan(p, 0.8); H(o, 'bandpass', 1600, 300, 0.7, 0.5, 0.9); break;
      case 'load': o = this.chan(null, 0.2, 0); T(o, 'square', 620, 420, 0.035, 0.4); T(o, 'square', 930, 880, 0.05, 0.4, 0.06); break;
      case 'refill': o = this.chan(null, 0.25, 0.2); [523, 659, 784, 1046].forEach((f, i) => T(o, 'triangle', f, f, 0.12, 0.4, i * 0.05)); break;
      case 'dry': o = this.chan(null, 0.25, 0); T(o, 'square', 190, 140, 0.06, 0.5); break;
      case 'count': o = this.chan(null, 0.4, 0.3); T(o, 'triangle', 440, 440, 0.14, 0.7); break;
      case 'go': o = this.chan(null, 0.5, 0.5); T(o, 'triangle', 880, 880, 0.5, 0.7); T(o, 'triangle', 1320, 1320, 0.5, 0.4); break;
      case 'kill': o = this.chan(null, 0.42, 0.4); [392, 523, 784].forEach((f, i) => T(o, 'sawtooth', f, f, 0.2, 0.28, i * 0.065)); break;
      case 'moon': o = this.chan(null, 0.45, 0.6); [523, 784, 1046, 1568].forEach((f, i) => T(o, 'triangle', f, f * 1.01, 0.34, 0.5, i * 0.075)); break;
      case 'dead': o = this.chan(null, 0.4, 0.5); [330, 262, 196].forEach((f, i) => T(o, 'sawtooth', f, f * 0.97, 0.3, 0.3, i * 0.12)); break;
      case 'win': o = this.chan(null, 0.5, 0.6); [523, 659, 784, 1046, 1318].forEach((f, i) => T(o, 'sawtooth', f, f, 0.55, 0.24, i * 0.12)); break;
      case 'lose': o = this.chan(null, 0.5, 0.6); [392, 370, 330, 262].forEach((f, i) => T(o, 'sawtooth', f, f, 0.55, 0.24, i * 0.17)); break;
      case 'ui': o = this.chan(null, 0.16, 0); T(o, 'triangle', 740, 980, 0.05, 0.6); break;
    }
  },
  tick(heat) { // a small driving loop that opens up as the match gets busier
    const c = this.ctx; if (!c || c.state !== 'running' || !this.music || !this.on) { if (c) this.next = c.currentTime + 0.1; return; } const S = 60 / 124 / 4; if (this.next < c.currentTime - 0.5) this.next = c.currentTime + 0.05;
    while (this.next < c.currentTime + 0.18) { const b = this.beat++, s = b % 16, bar = (b >> 4) % 8, dl = Math.max(0, this.next - c.currentTime), root = [55, 55, 65.4, 49, 55, 55, 73.4, 82.4][bar], o = this.mg; if (s % 4 === 0) { this.tone(o, 'sine', 130, 38, 0.2, 0.75, dl); } if (s % 8 === 4 && heat > 0.15) this.hiss(o, 'bandpass', 1900, 1300, 0.8, 0.16, 0.42, dl); if (heat > 0.3 && s % 2) this.hiss(o, 'highpass', 8000, 9000, 0.7, 0.035, 0.13, dl);
      if ([0, 3, 6, 8, 11, 14].includes(s)) { const e = c.createBiquadFilter(); e.type = 'lowpass'; e.Q.value = 7; e.frequency.setValueAtTime(260 + heat * 1300, this.next); e.frequency.exponentialRampToValueAtTime(120, this.next + 0.17); e.connect(o); this.tone(e, 'sawtooth', root, root, 0.19, 0.5, dl); }
      if (heat > 0.5 && s % 2 === 0) this.tone(o, 'square', root * [4, 6, 8, 9.5, 8, 6, 12, 8][s >> 1], root * 4, 0.09, 0.05, dl); if (s === 0 && bar % 2 === 0) for (const k of [2, 3, 4.76]) this.tone(o, 'triangle', root * k, root * k, S * 30, 0.075, dl, 0.5); this.next += S; }
  },
  set(on, music) { this.on = on; this.music = music; if (this.ctx) { this.master.gain.setTargetAtTime(on ? this.vol : 0, this.ctx.currentTime, 0.05); this.mg.gain.setTargetAtTime(music ? 0.32 : 0, this.ctx.currentTime, 0.2); } },
};

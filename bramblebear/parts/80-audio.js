// ---------- synthesized sound: forest air, birds, rushing water, roars, splashes, hikers ----------
const AUD = {
  ctx: null,
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    let ctx; try { ctx = new AC(); } catch (e) { return; }
    this.ctx = ctx;
    this.master = ctx.createGain(); this.master.gain.value = 0;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -12; comp.ratio.value = 5;
    this.master.connect(comp); comp.connect(ctx.destination);
    const len = ctx.sampleRate * 2; this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noise.getChannelData(0); let b = 0;
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.brown = ctx.createBuffer(1, len, ctx.sampleRate); const e = this.brown.getChannelData(0);
    for (let i = 0; i < len; i++) { b = (b + 0.02 * (Math.random() * 2 - 1)) / 1.02; e[i] = b * 3.5; }
    // beds: wind in the trees, near water, the waterfall roar
    this.wind = this.bed(this.brown, 'lowpass', 500, 0.0);
    this.creek = this.bed(this.noise, 'bandpass', 1400, 0.0, 0.6);
    this.falls = this.bed(this.brown, 'lowpass', 900, 0.0);
    this.fallsHi = this.bed(this.noise, 'highpass', 2500, 0.0);
    // bees: a buzzing saw with a wobble, gated by distance to a hive or the swarm
    { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 215; const o2 = ctx.createOscillator(); o2.type = 'sawtooth'; o2.frequency.value = 228;
      const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = 9; lg.gain.value = 14; l.connect(lg); lg.connect(o.frequency); lg.connect(o2.frequency);
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 1.2;
      const g = ctx.createGain(); g.gain.value = 0; o.connect(f); o2.connect(f); f.connect(g); g.connect(this.master); o.start(); o2.start(); l.start(); this.bees = { g }; }
    // waveshaper for a gritty roar
    this.grit = ctx.createWaveShaper(); { const n = 1024, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; c[i] = Math.tanh(x * 3.5); } this.grit.curve = c; }
    this.musicBus = ctx.createGain(); this.musicBus.gain.value = 0; const mf = ctx.createBiquadFilter(); mf.type = 'lowpass'; mf.frequency.value = 3200; this.musicBus.connect(mf); mf.connect(this.master);
    this.music = { next: ctx.currentTime + 1.5, bar: 0 }; this.plucks = {};
    this.birdT = 1; this.peckT = 8; this.apply();
  },
  bed(buf, type, f, vol, q = 0.7) {
    const s = this.ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.playbackRate.value = 0.8 + Math.random() * 0.4;
    const fl = this.ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
    const g = this.ctx.createGain(); g.gain.value = vol; s.connect(fl); fl.connect(g); g.connect(this.master); s.start();
    return { g, fl };
  },
  apply() { if (!this.ctx) return; this.master.gain.setTargetAtTime(SET.sound ? 0.9 : 0, this.ctx.currentTime, 0.08); this.musicBus.gain.setTargetAtTime(SET.music ? 0.32 : 0, this.ctx.currentTime, 0.3); },
  sp(x, z) {
    if (x === undefined) return { v: 1, p: 0 };
    const dx = x - RND.cam[0], dz = z - RND.cam[2], d = Math.hypot(dx, dz) || 1, v = RND.view;
    return { v: 1 / (1 + d / 10), p: clamp((dx * v[0] + dz * v[8]) / d, -1, 1) * 0.7 };
  },
  out(vol, pan = 0) {
    const g = this.ctx.createGain(); g.gain.value = vol;
    if (this.ctx.createStereoPanner) { const p = this.ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(this.master); } else g.connect(this.master);
    return g;
  },
  tone(f0, f1, dur, type, vol, pan = 0, delay = 0, attack = 0.01) {
    if (!this.ctx) return; const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = this.out(0, pan); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g); o.start(t); o.stop(t + dur + 0.05); return o;
  },
  hiss(dur, type, f0, f1, vol, pan = 0, delay = 0, q = 1, buf) {
    if (!this.ctx) return; const t = this.ctx.currentTime + delay;
    const s = this.ctx.createBufferSource(); s.buffer = buf || this.noise; s.playbackRate.value = 0.7 + Math.random() * 0.6;
    const fl = this.ctx.createBiquadFilter(); fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f0, t); fl.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    const g = this.out(0, pan); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(0.02, dur * 0.2)); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    s.connect(fl); fl.connect(g); s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05);
  },
  // a bear roar: two detuned growling saws through a moving vowel, driven into soft clipping, over a sub and breath
  roar() {
    if (!this.ctx) return; const t = this.ctx.currentTime, dur = 1.6, ctx = this.ctx;
    const pre = ctx.createGain(); pre.gain.value = 1.6;
    const f1 = ctx.createBiquadFilter(); f1.type = 'bandpass'; f1.Q.value = 2.5; f1.frequency.setValueAtTime(320, t); f1.frequency.linearRampToValueAtTime(720, t + 0.35); f1.frequency.linearRampToValueAtTime(380, t + dur);
    const f2 = ctx.createBiquadFilter(); f2.type = 'bandpass'; f2.Q.value = 4; f2.frequency.setValueAtTime(1100, t); f2.frequency.linearRampToValueAtTime(1500, t + 0.4); f2.frequency.linearRampToValueAtTime(900, t + dur);
    const g = this.out(0); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.75, t + 0.12); g.gain.setValueAtTime(0.75, t + dur * 0.55); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 31; lg.gain.value = 16; lfo.connect(lg);
    for (const [base, det] of [[66, 0], [69, 7]]) {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.detune.value = det;
      o.frequency.setValueAtTime(base, t); o.frequency.linearRampToValueAtTime(base * 1.65, t + 0.32); o.frequency.linearRampToValueAtTime(base * 1.1, t + dur);
      lg.connect(o.frequency); o.connect(pre); o.start(t); o.stop(t + dur + 0.1);
    }
    pre.connect(this.grit); this.grit.connect(f1); this.grit.connect(f2); f1.connect(g); const g2 = ctx.createGain(); g2.gain.value = 0.35; f2.connect(g2); g2.connect(g);
    lfo.start(t); lfo.stop(t + dur + 0.1);
    this.hiss(dur, 'bandpass', 800, 380, 0.4, 0, 0, 1.0, this.brown);
    this.tone(48, 38, dur, 'sine', 0.5);
  },
  huff() { this.hiss(0.25, 'bandpass', 500, 300, 0.2, 0, 0, 1.5); },
  thud(v) { this.tone(90, 40, 0.25, 'sine', 0.5 * v); this.hiss(0.2, 'lowpass', 400, 100, 0.3 * v); },
  step(run, wet) {
    if (!this.ctx) return;
    if (wet) this.hiss(0.18, 'bandpass', 1800, 800, run ? 0.16 : 0.09, 0, 0, 1);
    else this.hiss(0.09, 'lowpass', 300, 120, run ? 0.18 : 0.09, 0, 0, 1, this.brown);
  },
  splash(x, z, s = 1) { const q = this.sp(x, z); this.hiss(0.5 + s * 0.4, 'bandpass', 2400, 600, 0.55 * s * q.v, q.p, 0, 0.8); this.tone(260, 90, 0.18, 'sine', 0.15 * s * q.v, q.p); },
  shake() { for (let i = 0; i < 7; i++) this.hiss(0.12, 'bandpass', 2200, 1500, 0.12, i % 2 ? 0.4 : -0.4, i * 0.13, 1.2); },
  swish() { this.hiss(0.2, 'bandpass', 900, 2500, 0.18, 0, 0, 2); },
  munch(delay = 0) { for (let i = 0; i < 3; i++) this.hiss(0.07, 'bandpass', 1100 + Math.random() * 600, 500, 0.22, 0, delay + i * 0.11, 2); },
  catchFish() { this.tone(520, 780, 0.12, 'triangle', 0.18); this.tone(780, 1040, 0.16, 'triangle', 0.16, 0, 0.1); },
  chime() { [659, 784, 988, 1319].forEach((f, i) => this.tone(f, f, 0.5, 'sine', 0.12, 0, i * 0.08)); },
  click(x, z) { const q = this.sp(x, z); this.hiss(0.04, 'highpass', 3000, 3000, 0.3 * q.v, q.p); this.hiss(0.05, 'highpass', 2500, 2500, 0.2 * q.v, q.p, 0.07); },
  // a startled shout: a pitch-swooping voiced tone with two formants
  yelp(x, z, scale = 1) {
    if (!this.ctx) return; const q = this.sp(x, z), t = this.ctx.currentTime, f = (200 + Math.random() * 160) / scale, dur = 0.5;
    const o = this.ctx.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * 1.8, t + 0.12); o.frequency.exponentialRampToValueAtTime(f * 1.1, t + dur);
    const g = this.out(0, q.p); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.4 * q.v, t + 0.04); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    for (const [ff, qq] of [[800, 5], [1250, 6]]) { const b = this.ctx.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = ff; b.Q.value = qq; o.connect(b); b.connect(g); }
    o.start(t); o.stop(t + dur + 0.05);
  },
  // gibberish voice for speech bubbles: one formant syllable per couple of letters, pitch per person
  babble(h, text) {
    if (!this.ctx || !h) return; const q = this.sp(h.x, h.z); if (q.v < 0.12) return;
    const n = clamp(Math.round(String(text).replace(/[^a-z]/gi, '').length / 2.6), 1, 9), t0 = this.ctx.currentTime, base = 165 * (h.voice || 1) * (h.scale < 0.95 ? 1.25 : 1);
    const vowels = [[730, 1090], [270, 2290], [530, 1840], [570, 840], [300, 870], [660, 1720]];
    const shout = /!|[A-Z]{3}/.test(text) ? 1.25 : 1, ask = /\?\s*$/.test(text);
    for (let i = 0; i < n; i++) {
      const t = t0 + i * 0.085 + Math.random() * 0.015, dur = 0.07 + Math.random() * 0.03, v = vowels[Math.floor(Math.random() * vowels.length)];
      const f = base * shout * (1 + (Math.random() - 0.5) * 0.25) * (ask && i === n - 1 ? 1.35 : 1);
      const o = this.ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * (0.9 + Math.random() * 0.2), t + dur);
      const g = this.out(0, q.p); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.16 * q.v * shout, t + 0.012); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      for (const [ff, qq] of [[v[0], 6], [v[1], 9]]) { const b = this.ctx.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = ff; b.Q.value = qq; o.connect(b); b.connect(g); }
      o.start(t); o.stop(t + dur + 0.02);
    }
  },
  rattle(x, z, s = 1) { const q = this.sp(x, z); for (let i = 0; i < 4; i++) { this.tone(420 + Math.random() * 300, 300, 0.06, 'square', 0.05 * s * q.v, q.p, i * 0.06); this.hiss(0.05, 'bandpass', 3000, 2000, 0.12 * s * q.v, q.p, i * 0.06, 3); } },
  clang(x, z) { const q = this.sp(x, z); for (const [f, v] of [[520, 0.25], [780, 0.15], [1210, 0.1], [1670, 0.06]]) this.tone(f, f * 0.98, 0.9, 'sine', v * q.v, q.p, 0, 0.002); this.hiss(0.12, 'highpass', 2000, 2000, 0.2 * q.v, q.p); },
  rustle(x, z) { const q = this.sp(x, z); for (let i = 0; i < 6; i++) this.hiss(0.09, 'bandpass', 2500 + Math.random() * 2500, 1800, 0.12 * q.v, q.p, i * 0.07 + Math.random() * 0.03, 1.5); },
  buzzBurst() { for (let i = 0; i < 3; i++) this.tone(240 + i * 30, 300, 0.5, 'sawtooth', 0.04, 0, i * 0.08); },
  sting() { this.tone(1400, 2600, 0.08, 'sawtooth', 0.06); this.tone(180, 120, 0.25, 'sawtooth', 0.12, 0, 0.05); this.hiss(0.2, 'bandpass', 600, 400, 0.15, 0, 0.05, 2, this.brown); },
  snore() { const t = 0; this.hiss(1.1, 'lowpass', 300, 180, 0.22, 0, t, 1, this.brown); this.tone(60, 52, 1.0, 'sawtooth', 0.05, 0, t, 0.4); this.hiss(0.9, 'bandpass', 900, 500, 0.06, 0, 1.3, 1); },
  scratch() { for (let i = 0; i < 14; i++) this.hiss(0.14, 'bandpass', 900 + (i % 2) * 400, 600, 0.12, 0, i * 0.22, 1.2, this.brown); this.tone(95, 80, 0.8, 'sawtooth', 0.06, 0, 0.3, 0.2); this.tone(110, 85, 0.9, 'sawtooth', 0.05, 0, 1.8, 0.2); },
  reel(x, z) { const q = this.sp(x, z); for (let i = 0; i < 16; i++) this.hiss(0.025, 'highpass', 4000, 4000, 0.08 * q.v, q.p, i * 0.09); },
  plop(x, z) { const q = this.sp(x, z); this.tone(700, 250, 0.12, 'sine', 0.12 * q.v, q.p); },
  basket() { this.hiss(0.2, 'bandpass', 1500, 900, 0.15, 0, 0, 1.5); this.tone(300, 420, 0.15, 'triangle', 0.08, 0, 0.05); },
  // folk guitar: Karplus-Strong plucks, a lazy fingerpicked loop
  pluck(f) {
    const k = Math.round(f); if (this.plucks[k]) return this.plucks[k];
    const sr = this.ctx.sampleRate, n = Math.floor(sr * 2.2), buf = this.ctx.createBuffer(1, n, sr), d = buf.getChannelData(0), P = Math.max(2, Math.round(sr / f));
    const ring = new Float32Array(P); for (let i = 0; i < P; i++) ring[i] = Math.random() * 2 - 1;
    let idx = 0, prev = 0; for (let i = 0; i < n; i++) { const v = ring[idx]; const nv = 0.996 * 0.5 * (v + ring[(idx + 1) % P]); ring[idx] = nv; idx = (idx + 1) % P; prev = prev * 0.35 + v * 0.65; d[i] = prev * Math.min(1, i / 40); }
    return (this.plucks[k] = buf);
  },
  musicStep() {
    const m = this.music, ctx = this.ctx; if (!SET.music || !SET.sound) { m.next = ctx.currentTime + 0.5; return; }
    const beat = 60 / 84 / 2;   // eighth notes at 84 bpm
    const N = s => 196 * Math.pow(2, s / 12);   // semitones from G3
    const chords = [[0, 4, 7, 12, 16], [5, 9, 12, 17, 21], [-5, 2, 7, 11, 14], [0, 4, 7, 12, 16], [-3, 4, 9, 12, 16], [5, 9, 12, 17, 21], [-5, 2, 7, 11, 14], [0, 7, 12, 16, 19]];
    const pat = [0, 2, 1, 3, 2, 4, 1, 3];
    while (m.next < ctx.currentTime + 0.25) {
      const bar = Math.floor(m.bar / 8) % chords.length, step = m.bar % 8, ch = chords[bar];
      const tone = step === 0 ? ch[0] - 12 : ch[pat[step]];
      const s = ctx.createBufferSource(); s.buffer = this.pluck(N(tone)); const g = ctx.createGain(); g.gain.value = step === 0 ? 0.5 : 0.28 + Math.random() * 0.08;
      s.connect(g); g.connect(this.musicBus); s.start(m.next + (step % 2 ? 0.02 : 0)); s.stop(m.next + 2.2);
      // a whistled tune now and then
      if (bar % 4 === 2 && step % 2 === 0 && Math.random() < 0.7) { const mel = ch[1 + Math.floor(Math.random() * 4)] + 12; const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = N(mel); const vg = ctx.createGain(); vg.gain.setValueAtTime(0, m.next); vg.gain.linearRampToValueAtTime(0.05, m.next + 0.05); vg.gain.exponentialRampToValueAtTime(0.001, m.next + beat * 1.8); const vib = ctx.createOscillator(), vbg = ctx.createGain(); vib.frequency.value = 5.5; vbg.gain.value = 6; vib.connect(vbg); vbg.connect(o.frequency); o.connect(vg); vg.connect(this.musicBus); o.start(m.next); vib.start(m.next); o.stop(m.next + beat * 2); vib.stop(m.next + beat * 2); }
      m.next += beat; m.bar++;
      if (m.bar % 64 === 0) m.next += beat * 8;   // breathe between rounds
    }
  },
  woodpecker() { const p = (Math.random() * 2 - 1) * 0.8; for (let i = 0; i < 12; i++) this.tone(900, 500, 0.03, 'square', 0.025 * (1 - i / 14), p, i * 0.055); },
  bird() {
    const p = (Math.random() * 2 - 1) * 0.8, kind = Math.random(), v = 0.05 + Math.random() * 0.04;
    if (kind < 0.4) { const f = 2600 + Math.random() * 1400; for (let i = 0; i < 3 + Math.floor(Math.random() * 4); i++) this.tone(f, f * 1.3, 0.07, 'sine', v, p, i * 0.11); }
    else if (kind < 0.75) { const f = 1800 + Math.random() * 600; this.tone(f * 1.4, f, 0.35, 'sine', v, p); this.tone(f, f * 0.8, 0.4, 'sine', v * 0.9, p, 0.45); }
    else { const f = 3200 + Math.random() * 900; for (let i = 0; i < 8; i++) this.tone(f, f * 0.85, 0.035, 'triangle', v * 0.8, p, i * 0.05); }
  },
  update(dt) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, c = RND.cam;
    const [ri, rd] = riverNear(c[0], c[2]); const lakeD = Math.max(0, Math.hypot(c[0] - LAKE.x, c[2] - LAKE.z) - LAKE.r);
    const creek = clamp(1 - (rd - RIVER.w[ri]) / 30, 0, 1) * 0.12 + clamp(1 - lakeD / 25, 0, 1) * 0.03;
    const fb = SCENERY.fallsBottom, fd = Math.hypot(c[0] - fb[0], c[2] - fb[2]);
    this.creek.g.gain.setTargetAtTime(creek, t, 0.3);
    this.falls.g.gain.setTargetAtTime(0.7 / (1 + (fd / 18) ** 2), t, 0.3);
    this.fallsHi.g.gain.setTargetAtTime(0.18 / (1 + (fd / 12) ** 2), t, 0.3);
    let bd = 1e9; for (const h of SCENERY.hives) if (h.state === 'hang' || h.state === 'ground') bd = Math.min(bd, Math.hypot(c[0] - h.x, c[2] - h.z));
    const swarm = BEES.on ? 0.09 * (BR.swim ? 0.3 : 1) : 0;
    this.bees.g.gain.setTargetAtTime(Math.max(swarm, 0.05 / (1 + (bd / 5) ** 2)), t, 0.15);
    this.peckT -= dt; if (this.peckT <= 0 && GAME.mode !== 'paused') { this.peckT = 15 + Math.random() * 25; this.woodpecker(); }
    this.musicStep();
    this.wind.g.gain.setTargetAtTime(0.12 + 0.08 * Math.sin(RND.time * 0.13) + (c[1] > 25 ? 0.08 : 0), t, 1.0);
    this.birdT -= dt; if (this.birdT <= 0 && GAME.mode !== 'paused') { this.birdT = 1.5 + Math.random() * 5; this.bird(); }
  }
};

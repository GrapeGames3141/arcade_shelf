// ---------- procedural audio: noise + tone helpers (from the shared kit), the rolling rumble, pin clatter, two music loops ----------
const SFX = {};
const MUSIC = { bpm: 96, prog: [], mel: [], bass: 'triangle', lead: 'sine', swing: 0.16, tick: false };
const TUNES = {
  house: { bpm: 98, swing: 0.17, bass: 'triangle', lead: 'triangle', tick: false, prog: [[48, 52, 55, 59], [45, 48, 52, 55], [50, 53, 57, 60], [43, 47, 50, 53]], mel: [72, 0, 0, 76, 0, 74, 0, 0, 72, 0, 67, 0, 69, 0, 0, 0, 72, 0, 0, 77, 0, 76, 0, 72, 74, 0, 0, 0, 0, 0, 0, 0] },
  cosmic: { bpm: 124, swing: 0, bass: 'sawtooth', lead: 'square', tick: true, prog: [[45, 48, 52, 57], [45, 48, 52, 57], [41, 45, 48, 53], [43, 47, 50, 55]], mel: [69, 0, 72, 0, 76, 0, 72, 0, 69, 0, 72, 0, 77, 76, 0, 0, 69, 0, 72, 0, 76, 0, 79, 0, 77, 0, 76, 0, 72, 0, 0, 0] }
};
const AU = {
  ctx: null, master: null, sfxG: null, music: null, noiseBuf: null, nextNote: 0, step: 0, musicOn: false, roll: null,
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') { try { const r = this.ctx.resume(); if (r && r.catch) r.catch(() => { }); } catch (e) { } } return; }
    try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    const c = this.ctx;
    this.master = c.createGain(); this.master.gain.value = SETTINGS.sound ? 0.85 : 0; this.master.connect(c.destination);
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4; comp.connect(this.master);
    this.sfxG = c.createGain(); this.sfxG.gain.value = 0.9; this.sfxG.connect(comp);
    this.music = c.createGain(); this.music.gain.value = 0.11; this.music.connect(comp);
    const len = c.sampleRate * 2; this.noiseBuf = c.createBuffer(1, len, c.sampleRate); const d = this.noiseBuf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    // the ball's rumble: looping noise through a low-pass, opened up by speed
    const s = c.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true; const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 200; lp.Q.value = 1.2;
    const g = c.createGain(); g.gain.value = 0; s.connect(lp); lp.connect(g); g.connect(this.sfxG); s.start(); this.roll = { g, lp };
    setInterval(() => this.tick(), 90);
    if (this.wantMusic) this.startMusic();
  },
  setOn(on) { if (this.master) this.master.gain.value = on ? 0.85 : 0; },
  noise(dur, f0, f1, q, vol, type = 'bandpass', at = 0) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime + at;
    const s = c.createBufferSource(); s.buffer = this.noiseBuf; s.playbackRate.value = 0.8 + Math.random() * 0.4;
    const f = c.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.sfxG); s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05);
  },
  tone(f, dur, type, vol, f1, at = 0, attack = 0.008) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime + at;
    const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.sfxG); o.start(t); o.stop(t + dur + 0.05);
  },
  // a formant-ish vowel blip: the pins' little voices
  blip(f0, f1, dur, formant, vol, at = 0, type = 'sawtooth') {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime + at;
    const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = formant; bp.Q.value = 3;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = formant * 2.2;
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(bp); bp.connect(lp); lp.connect(g); g.connect(this.sfxG); o.start(t); o.stop(t + dur + 0.05);
  },
  _last: {},
  sfx(name, a) { if (!this.ctx || !SFX[name]) return; const now = this.ctx.currentTime; if (now - (this._last[name] || -1) < 0.035) return; this._last[name] = now; try { SFX[name](a); } catch (e) { } },
  mode(cosmic) { Object.assign(MUSIC, cosmic ? TUNES.cosmic : TUNES.house); },
  startMusic() { this.wantMusic = true; if (!this.ctx) return; if (!this.musicOn) { this.musicOn = true; this.nextNote = this.ctx.currentTime + 0.1; this.step = 0; } },
  stopMusic() { this.musicOn = false; this.wantMusic = false; },
  // called every frame: the rumble follows the ball
  update() {
    if (!this.ctx || !this.roll) return; const b = BALL, on = (G.phase === 'roll' || G.phase === 'settle') && b.launched && !b.air && !b.done && !G.paused, sp = hyp(b.vx, b.vs);
    const t = this.ctx.currentTime; this.roll.g.gain.setTargetAtTime(on ? clamp(sp / 16, 0, 1) * (b.gutter ? 0.5 : 0.3) : 0, t, 0.05); this.roll.lp.frequency.setTargetAtTime(b.gutter ? 520 : 150 + sp * 22, t, 0.08);
  },
  tick() {
    if (!this.ctx || !this.musicOn || !MUSIC.prog.length) return; const c = this.ctx;
    const M = MUSIC, spb = 60 / M.bpm / 2, hz = m => 440 * Math.pow(2, (m - 69) / 12);
    if (this.nextNote < c.currentTime - 0.5) this.nextNote = c.currentTime + 0.05;
    while (this.nextNote < c.currentTime + 0.25) {
      const sw = (this.step % 2) ? spb * M.swing : 0, t = this.nextNote + sw, s = this.step, ch = M.prog[Math.floor(s / 8) % M.prog.length];
      const note = (f, d, type, vol) => { const o = c.createOscillator(); o.type = type; o.frequency.value = f; const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g); g.connect(this.music); o.start(t); o.stop(t + d + 0.05); };
      if (M.tick) { if (s % 2 === 0) note(hz(ch[0] - 12), spb * 0.9, M.bass, 0.42); else note(hz(ch[0]), spb * 0.5, M.bass, 0.2); }
      else if (s % 4 === 0) note(hz(ch[(s / 4) % 2 ? 2 : 0] - 12), spb * 1.7, M.bass, 0.6); else if (s % 4 === 2) note(hz(ch[1] - 12), spb * 0.8, M.bass, 0.3);
      if (s % 8 === 3 || s % 8 === 6) note(hz(ch[1 + (s % 3)] + 12), spb * 0.9, 'sine', 0.13);
      if (M.tick) { const sr = c.createBufferSource(); sr.buffer = this.noiseBuf; const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 7000; const g = c.createGain(); g.gain.setValueAtTime(s % 4 === 2 ? 0.16 : 0.06, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.04); sr.connect(hp); hp.connect(g); g.connect(this.music); sr.start(t, Math.random()); sr.stop(t + 0.06);
        if (s % 4 === 0) { const o = c.createOscillator(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12); const g2 = c.createGain(); g2.gain.setValueAtTime(0.9, t); g2.gain.exponentialRampToValueAtTime(0.001, t + 0.16); o.connect(g2); g2.connect(this.music); o.start(t); o.stop(t + 0.2); } }
      const m = M.mel.length ? M.mel[s % M.mel.length] : 0; if (m > 0) { note(hz(m), spb * 1.5, M.lead, M.tick ? 0.1 : 0.22); note(hz(m + 12), spb * 0.5, 'sine', 0.04); }
      this.nextNote += spb; this.step++;
    }
  }
};
// the sounds. v is usually an impact speed.
{
  const A = AU, vv = (v, lo, hi) => clamp(((v || 8) - lo) / (hi - lo), 0.15, 1);
  // a pin being struck: a bright hollow knock, two wooden partials and a rattle
  const knock = (v, k) => { const p = 0.9 + Math.random() * 0.25; A.noise(0.05, 3200 * p, 1400, 1.2, 0.5 * v * k, 'bandpass'); A.tone(1250 * p, 0.07, 'triangle', 0.3 * v * k, 900 * p); A.tone(2100 * p, 0.045, 'sine', 0.16 * v * k, 1700 * p); A.noise(0.13, 900, 400, 0.8, 0.16 * v * k, 'bandpass', 0.02); };
  SFX.crack = v => knock(vv(v, 2, 13), 1); SFX.clack = v => knock(vv(v, 2, 13), 0.7); SFX.clackS = v => knock(vv(v, 2, 12), 0.35);
  SFX.launch = () => { A.noise(0.5, 180, 420, 0.8, 0.4, 'lowpass'); A.tone(70, 0.4, 'sine', 0.35, 110); };
  SFX.hop = () => { A.tone(220, 0.2, 'sine', 0.3, 560); A.noise(0.16, 900, 2400, 0.8, 0.1); };
  SFX.land = v => { const k = vv(v, 2, 9); A.tone(110, 0.16, 'sine', 0.5 * k, 55); A.noise(0.12, 500, 150, 0.7, 0.4 * k, 'lowpass'); };
  SFX.stomp = () => { A.tone(90, 0.3, 'sine', 0.6, 40); A.noise(0.2, 700, 120, 0.7, 0.5, 'lowpass'); };
  SFX.gutter = () => { A.tone(160, 0.25, 'triangle', 0.4, 70); A.noise(0.35, 420, 200, 2, 0.45, 'bandpass'); A.tone(98, 0.5, 'sawtooth', 0.12, 62, 0.15); };
  SFX.gutterPin = () => { A.noise(0.1, 600, 300, 2, 0.25); };
  SFX.pit = () => { A.tone(130, 0.2, 'sine', 0.45, 50); A.noise(0.3, 300, 90, 0.8, 0.4, 'lowpass', 0.05); };
  SFX.boing = () => { A.tone(190, 0.22, 'sine', 0.35, 520); A.tone(280, 0.18, 'triangle', 0.12, 640, 0.03); };
  SFX.boing2 = () => { A.tone(420, 0.16, 'sine', 0.14, 880); };
  SFX.gasp = ph => { const f = 520 + ((ph || 0) % 1) * 380; A.blip(f, f * 1.7, 0.13, 1500, 0.14, Math.random() * 0.08, 'triangle'); };
  SFX.taunt = ph => { const f = 600 + ((ph || 0) % 1) * 300; A.blip(f, f * 0.8, 0.09, 1400, 0.11, 0, 'square'); A.blip(f * 1.2, f, 0.09, 1400, 0.11, 0.11, 'square'); A.blip(f * 0.9, f * 0.7, 0.14, 1200, 0.11, 0.22, 'square'); };
  SFX.crash = () => { A.noise(0.45, 1400, 180, 0.6, 0.7, 'bandpass'); A.tone(140, 0.3, 'square', 0.25, 50); for (let i = 0; i < 4; i++) A.noise(0.08, 1800 + Math.random() * 1500, 700, 2, 0.3, 'bandpass', 0.05 + i * 0.06); };
  SFX.whoosh = () => { A.noise(0.3, 600, 3200, 0.9, 0.2); };
  SFX.thud = v => { const k = vv(v, 2, 12); A.noise(0.1, 420, 180, 0.9, 0.45 * k, 'lowpass'); A.tone(180, 0.08, 'triangle', 0.2 * k, 110); };
  SFX.clonk = () => { A.tone(300, 0.2, 'sine', 0.6, 120); A.tone(760, 0.08, 'triangle', 0.3, 420); A.noise(0.1, 1800, 600, 1.4, 0.35); };
  SFX.incoming = () => { A.noise(0.9, 140, 380, 1.5, 0.3, 'bandpass'); A.tone(880, 0.09, 'square', 0.07); A.tone(880, 0.09, 'square', 0.07, 0, 0.16); };
  SFX.wobble = () => { A.tone(500, 0.2, 'sine', 0.1, 380); };
  SFX.slip = () => { A.tone(1300, 0.32, 'sine', 0.16, 300); };
  SFX.split = () => { A.tone(392, 0.3, 'square', 0.1); A.tone(415, 0.3, 'square', 0.1, 0, 0.02); };
  SFX.strike = () => { [523, 659, 784, 1047, 1319, 1047, 1319, 1568].forEach((f, i) => A.tone(f, 0.3, 'triangle', 0.22, 0, i * 0.085)); A.noise(0.7, 5000, 9000, 0.6, 0.12, 'highpass', 0.1); };
  SFX.spare = () => { [523, 659, 784, 1047].forEach((f, i) => A.tone(f, 0.28, 'triangle', 0.2, 0, i * 0.1)); };
  SFX.count = () => { A.tone(660, 0.2, 'triangle', 0.14); A.tone(880, 0.25, 'triangle', 0.12, 0, 0.12); };
  SFX.sad = () => { [311, 294, 277, 262].forEach((f, i) => A.tone(f, 0.42, 'sawtooth', 0.12, f * 0.94, i * 0.3, 0.04)); };
  SFX.win = () => { [523, 659, 784, 659, 784, 1047, 1319].forEach((f, i) => A.tone(f, 0.34, 'triangle', 0.2, 0, i * 0.13)); };
  SFX.done = () => { [392, 494, 587, 784].forEach((f, i) => A.tone(f, 0.3, 'triangle', 0.18, 0, i * 0.14)); };
  SFX.ui = () => { A.tone(700, 0.06, 'triangle', 0.1); };
}

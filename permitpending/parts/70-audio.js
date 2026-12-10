// ---------- procedural audio (shared): noise + tone helpers, people's gibberish voices, a small music loop ----------
// Each game fills SFX with named sounds and MUSIC with a progression; AU.sfx(name, x, z) plays one at a distance.
const SFX = {};
const MUSIC = { bpm: 104, prog: [[48, 52, 55, 59], [45, 49, 52, 55], [50, 53, 57, 60], [43, 47, 50, 53]], mel: [], bass: 'triangle', lead: 'sine', swing: 0 };
const AU = {
  ctx: null, master: null, sfxG: null, music: null, noiseBuf: null, nextNote: 0, step: 0, musicOn: false, loops: {},
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    const c = this.ctx;
    this.master = c.createGain(); this.master.gain.value = SETTINGS.sound ? 0.85 : 0; this.master.connect(c.destination);
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4; comp.connect(this.master);
    this.sfxG = c.createGain(); this.sfxG.gain.value = 0.9; this.sfxG.connect(comp);
    this.music = c.createGain(); this.music.gain.value = 0.12; this.music.connect(comp);
    const len = c.sampleRate * 2; this.noiseBuf = c.createBuffer(1, len, c.sampleRate); const d = this.noiseBuf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    setInterval(() => this.tick(), 90);
    if (this.wantMusic) this.startMusic();
  },
  setOn(on) { if (this.master) this.master.gain.value = on ? 0.85 : 0; },
  vol(x, z) { if (x === undefined) return 1; return clamp(1.6 / (1 + d2(x, z, CAM.pos[0], CAM.pos[2]) * 0.16), 0.06, 1); },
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
  // a formant-ish vowel blip (used for animal voices): pitch sweep through one bandpass
  blip(f0, f1, dur, formant, vol, at = 0, type = 'sawtooth') {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime + at;
    const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = formant; bp.Q.value = 3;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = formant * 2.2;
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(bp); bp.connect(lp); lp.connect(g); g.connect(this.sfxG); o.start(t); o.stop(t + dur + 0.05);
  },
  sfx(name, x, z) { if (!this.ctx || !SFX[name]) return; try { SFX[name](this.vol(x, z)); } catch (e) { } },
  // people talk in short syllables, pitch by voice (0.6 deep .. 1.6 high)
  talk(v = 1, n = 12) {
    if (!this.ctx) return; const syl = clamp(Math.round(n / 7), 2, 7);
    for (let i = 0; i < syl; i++) { const f = (150 + Math.random() * 60) * v; this.blip(f, f * (0.8 + Math.random() * 0.4), 0.09 + Math.random() * 0.05, 700 + Math.random() * 900, 0.16, i * 0.12, 'triangle'); }
  },
  // a continuous looping noise bed (water, sprinkler); level 0 stops it
  loop(name, level, f = 900, q = 0.8) {
    if (!this.ctx) return; let L = this.loops[name];
    if (!L) {
      if (level <= 0) return; const c = this.ctx, s = c.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
      const bf = c.createBiquadFilter(); bf.type = 'bandpass'; bf.frequency.value = f; bf.Q.value = q; const g = c.createGain(); g.gain.value = 0;
      s.connect(bf); bf.connect(g); g.connect(this.sfxG); s.start(); L = this.loops[name] = { g, bf };
    }
    L.g.gain.setTargetAtTime(level, this.ctx.currentTime, 0.12);
  },
  startMusic() { this.wantMusic = true; if (!this.ctx) return; if (!this.musicOn) { this.musicOn = true; this.nextNote = this.ctx.currentTime + 0.1; this.step = 0; } },
  stopMusic() { this.musicOn = false; this.wantMusic = false; },
  tick() {
    if (!this.ctx || !this.musicOn) return; const c = this.ctx;
    const M = MUSIC, spb = 60 / M.bpm / 2, hz = m => 440 * Math.pow(2, (m - 69) / 12);
    while (this.nextNote < c.currentTime + 0.25) {
      const sw = (this.step % 2) ? spb * M.swing : 0, t = this.nextNote + sw, s = this.step, ch = M.prog[Math.floor(s / 8) % M.prog.length];
      const note = (f, d, type, vol) => { const o = c.createOscillator(); o.type = type; o.frequency.value = f; const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g); g.connect(this.music); o.start(t); o.stop(t + d + 0.05); };
      if (s % 4 === 0) note(hz(ch[(s / 4) % 2 ? 2 : 0] - 12), spb * 1.7, M.bass, 0.6);
      if (s % 8 === 3 || s % 8 === 6) note(hz(ch[1 + (s % 3)] + 12), spb * 0.9, 'sine', 0.13);
      if (M.tick && s % 2 === 0) { const sr = c.createBufferSource(); sr.buffer = this.noiseBuf; const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 7000; const g = c.createGain(); g.gain.setValueAtTime(s % 4 ? 0.06 : 0.12, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.04); sr.connect(hp); hp.connect(g); g.connect(this.music); sr.start(t, Math.random()); sr.stop(t + 0.06); }
      const m = M.mel.length ? M.mel[s % M.mel.length] : -1; if (m > 0) { note(hz(m), spb * 1.5, M.lead, 0.24); note(hz(m + 12), spb * 0.5, 'sine', 0.04); }
      this.nextNote += spb; this.step++;
    }
  }
};

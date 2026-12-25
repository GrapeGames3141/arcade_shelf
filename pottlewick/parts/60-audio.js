// Music box, hops and meows, all made with Web Audio.
const Sound = (() => {
  'use strict';
  let ac = null, out = null, mus = null, muted = false, on = false, next = 0, i = 0, tense = false, timer = 0;
  // "Good King Wenceslas" (a spring carol printed in 1582), in G: [semitones from G4, beats]
  const A = [[0, 1], [0, 1], [0, 1], [2, 1], [0, 1], [0, 1], [-5, 2]], B = [[-3, 1], [-5, 1], [-3, 1], [-1, 1], [0, 2], [0, 2]];
  const TUNE = [].concat(A, B, A, B, [[7, 1], [5, 1], [4, 1], [2, 1], [4, 1], [2, 1], [0, 2]], B, [[-5, 1], [-5, 1], [-3, 1], [-1, 1], [0, 1], [0, 1], [2, 2]], [[7, 1], [5, 1], [4, 1], [2, 1], [0, 2], [5, 2], [0, 4]], [[null, 4]]);
  const BASS = [0, 0, -7, -5, 5, -3, -5, 0];
  const hz = n => 392 * Math.pow(2, n / 12);

  function start() {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      try { ac = new AC(); } catch (e) { return; }
      out = ac.createGain(); out.gain.value = muted ? 0 : 0.9; const cp = ac.createDynamicsCompressor(); out.connect(cp); cp.connect(ac.destination);
      mus = ac.createGain(); mus.gain.value = 0.34; const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3600; mus.connect(lp); lp.connect(out);
      const d = ac.createDelay(0.6), fb = ac.createGain(); d.delayTime.value = 0.27; fb.gain.value = 0.22; lp.connect(d); d.connect(fb); fb.connect(d); fb.connect(out);
    }
    if (ac.state !== 'running') ac.resume().catch(() => {});
  }
  function bell(t, f, v, len, to) { for (const [m, a, l] of [[1, 1, 1], [2, 0.32, 0.6], [4.1, 0.1, 0.25]]) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f * m; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * a, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0004, t + len * l); o.connect(g); g.connect(to || out); o.start(t); o.stop(t + len * l + 0.05); } }
  function tone(type, f0, f1, len, v, when, to) { const t = (when || 0) + ac.currentTime, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + Math.min(0.02, len * 0.2)); g.gain.exponentialRampToValueAtTime(0.0004, t + len); o.connect(g); g.connect(to || out); o.start(t); o.stop(t + len + 0.03); }
  let nb = null;
  function noise(len, f, q, v, when, type) { if (!nb) { nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = nb.getChannelData(0); for (let k = 0; k < d.length; k++) d[k] = Math.random() * 2 - 1; } const t = (when || 0) + ac.currentTime, s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = nb; b.type = type || 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0004, t + len); s.connect(b); b.connect(g); g.connect(out); s.start(t, Math.random() * 0.5, len + 0.05); }
  let beatN = 0;
  function pump() {
    if (!ac || !on || ac.state !== 'running') return;
    const beat = 60 / (tense ? 132 : 100);
    if (next < ac.currentTime) next = ac.currentTime + 0.05;
    while (next < ac.currentTime + 0.35) {
      const [n, b] = TUNE[i];
      if (n != null) { bell(next, hz(n + 12), 0.2, 1.5, mus); if (b >= 2) bell(next + beat * 0.02, hz(n + 12 - (n % 12 === 0 ? 5 : 3)), 0.07, 1.2, mus); }
      for (let k = 0; k < b; k++) { const bar = Math.floor(beatN / 8) % 8, rt = BASS[bar]; if (beatN % 4 === 0) bell(next + k * beat, hz(rt - 12), 0.13, 1.8, mus); else if (beatN % 2 === 0) bell(next + k * beat, hz(rt - 5), 0.06, 1, mus); if (tense) bell(next + k * beat + beat / 2, hz(-17), 0.1, 0.25, mus); beatN++; }
      next += b * beat; i = (i + 1) % TUNE.length; if (i === 0) beatN = 0;
    }
  }
  const FX = {
    hop: () => noise(0.09, 900, 0.8, 0.05), thud: () => { noise(0.1, 420, 1, 0.12); },
    tap: () => bell(ac.currentTime, 880, 0.1, 0.25),
    apple: n => { [0, 4, 7, 12].forEach((s, k) => bell(ac.currentTime + k * 0.06, hz(s + 5 + (n || 0) % 3), 0.17, 0.7)); },
    key: () => { [19, 24, 21, 26].forEach((s, k) => bell(ac.currentTime + k * 0.07, hz(s), 0.12, 0.6)); },
    unlock: () => { noise(0.05, 2400, 4, 0.3); noise(0.05, 1700, 4, 0.3, 0.1); tone('triangle', 180, 120, 0.4, 0.14, 0.14); },
    locked: () => { noise(0.06, 1100, 4, 0.3); noise(0.06, 1000, 4, 0.3, 0.12); },
    hide: () => { noise(0.22, 2600, 0.7, 0.1); tone('sine', 420, 620, 0.16, 0.09); },
    crunch: () => { for (let k = 0; k < 5; k++) noise(0.05, 1500 + Math.random() * 1800, 1.4, 0.26, k * 0.035); },
    hm: () => tone('triangle', 170, 230, 0.26, 0.2), heard: () => tone('triangle', 165, 240, 0.3, 0.2),
    spotted: () => { tone('triangle', 260, 520, 0.16, 0.24); tone('triangle', 390, 780, 0.24, 0.24, 0.15); },
    lost: () => tone('triangle', 260, 170, 0.4, 0.15), stir: () => tone('sawtooth', 70, 95, 0.4, 0.05),
    meow: () => { const t = ac.currentTime, o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(420, t); o.frequency.linearRampToValueAtTime(760, t + 0.18); o.frequency.linearRampToValueAtTime(430, t + 0.62); f.type = 'bandpass'; f.Q.value = 3; f.frequency.setValueAtTime(800, t); f.frequency.linearRampToValueAtTime(2100, t + 0.2); f.frequency.linearRampToValueAtTime(700, t + 0.62); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.32, t + 0.06); g.gain.linearRampToValueAtTime(0.0001, t + 0.66); o.connect(f); f.connect(g); g.connect(out); o.start(t); o.stop(t + 0.7); },
    caught: () => { [7, 4, 0, -5].forEach((s, k) => tone('triangle', hz(s), hz(s) * 0.96, 0.22, 0.2, k * 0.16)); },
    bonus: () => { [0, 4, 7, 12, 16, 19].forEach((s, k) => bell(ac.currentTime + k * 0.08, hz(s + 5), 0.15, 0.9)); },
    wrong: () => { tone('triangle', 240, 200, 0.2, 0.14); tone('triangle', 200, 160, 0.26, 0.14, 0.18); },
    chirp: () => { for (let k = 0; k < 4; k++) tone('sine', 2300 + k * 180, 3100, 0.07, 0.09, k * 0.1); },
    tick: () => bell(ac.currentTime, 1175, 0.13, 0.18),
    win: () => { [0, 0, 7, 7, 12, 7, 12, 16].forEach((s, k) => bell(ac.currentTime + k * 0.13, hz(s), 0.2, 1.2)); },
    star: () => bell(ac.currentTime, 1568, 0.16, 0.8),
    over: () => { [4, 2, 0, -5].forEach((s, k) => bell(ac.currentTime + k * 0.22, hz(s - 5), 0.18, 1)); }
  };
  function play(n, a) { if (!ac || muted || ac.state !== 'running') return; try { FX[n](a); } catch (e) { /* a missed sound must never stop the game */ } }
  function music(v, tn) { on = v; tense = !!tn; if (v && !timer) timer = setInterval(pump, 90); }
  function restart() { i = 0; beatN = 0; next = 0; }
  function mute(v) { muted = v; if (out) out.gain.setTargetAtTime(v ? 0 : 0.9, ac.currentTime, 0.03); }
  function sleep(v) { if (!ac) return; if (v) ac.suspend().catch(() => {}); else ac.resume().catch(() => {}); }
  return { start, play, music, restart, mute, sleep, get muted() { return muted; }, get state() { return ac ? ac.state : 'none'; } };
})();

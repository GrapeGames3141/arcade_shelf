// All sounds are made here; there are no audio files.
const SND = (() => {
let ac = null, out = null, noise = null, on = true, crick = null;
const T = () => ac.currentTime;
function start() {
  if (ac) { if (ac.state !== 'running') ac.resume().catch(() => {}); return; }
  const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
  try { ac = new A(); } catch (e) { return; }
  out = ac.createGain(); out.gain.value = on ? 0.8 : 0; const cp = ac.createDynamicsCompressor(); cp.threshold.value = -14; cp.ratio.value = 5; out.connect(cp); cp.connect(ac.destination);
  noise = ac.createBuffer(1, ac.sampleRate * 1.5, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  crickets();
}
const ok = () => ac && on && ac.state === 'running';
function env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
function tone(f, d, o) { o = o || {}; const t = T() + (o.at || 0), q = ac.createOscillator(), g = ac.createGain(); q.type = o.type || 'sine'; q.frequency.setValueAtTime(f, t); if (o.to) q.frequency.exponentialRampToValueAtTime(o.to, t + (o.slide || d)); env(g, t, o.a || 0.004, o.v || 0.3, d); q.connect(g); g.connect(o.dest || out); q.start(t); q.stop(t + d + 0.1); return q; }
function hiss(d, o) { o = o || {}; const t = T() + (o.at || 0), s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; s.loop = true; f.type = o.type || 'bandpass'; f.frequency.setValueAtTime(o.f || 1200, t); if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + d); f.Q.value = o.q || 0.8; env(g, t, o.a || 0.004, o.v || 0.3, d); s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random()); s.stop(t + d + 0.1); }
function crickets() { const g = ac.createGain(); g.gain.value = 0.012; g.connect(out); const q = ac.createOscillator(); q.type = 'triangle'; q.frequency.value = 4300; const m = ac.createGain(); m.gain.value = 0; const l = ac.createOscillator(); l.type = 'square'; l.frequency.value = 17; const lg = ac.createGain(); lg.gain.value = 0.5; const s = ac.createOscillator(); s.type = 'square'; s.frequency.value = 0.9; const sg = ac.createGain(); sg.gain.value = 0.5; const m2 = ac.createGain(); m2.gain.value = 0.5; l.connect(lg); lg.connect(m.gain); s.connect(sg); sg.connect(m2.gain); q.connect(m); m.connect(m2); m2.connect(g); q.start(); l.start(); s.start(); crick = g; }
// a crowd "ooh": three buzzy voices through a vowel filter
function voices(notes, d, v, open) { const t = T(), f = ac.createBiquadFilter(), g = ac.createGain(); f.type = 'bandpass'; f.Q.value = 2.2; f.frequency.setValueAtTime(open ? 900 : 420, t); f.frequency.exponentialRampToValueAtTime(open ? 700 : 340, t + d); env(g, t, 0.08, v, d); f.connect(g); g.connect(out); for (const n of notes) { const q = ac.createOscillator(); q.type = 'sawtooth'; q.frequency.setValueAtTime(n * 1.06, t); q.frequency.exponentialRampToValueAtTime(n * 0.88, t + d); q.connect(f); q.start(t); q.stop(t + d + 0.2); } }
const S = {
  beat(n) { tone(n === 1 ? 104 : 84, 0.26, { to: 46, v: 0.34 + 0.09 * (5 - Math.min(5, n)) }); hiss(0.05, { f: 900, v: 0.10 }); },
  bell() { for (const d of [0, 0.13]) { tone(2350, 0.5, { v: 0.09, at: d }); tone(3530, 0.35, { v: 0.05, at: d }); } },
  lower() { hiss(0.22, { f: 500, to: 260, v: 0.06 }); },
  lock() { tone(300, 0.05, { type: 'square', v: 0.05 }); tone(190, 0.07, { v: 0.12 }); },
  lid() { hiss(0.10, { f: 1500, to: 2600, v: 0.12 }); tone(820, 0.12, { v: 0.03 }); },
  clang() { for (const [f, v, d] of [[523, 0.30, 1.3], [787, 0.20, 1.1], [1245, 0.17, 0.9], [1870, 0.12, 0.7], [2790, 0.08, 0.5]]) tone(f * (1 + (Math.random() - 0.5) * 0.02), d, { v }); hiss(0.07, { f: 3500, v: 0.4 }); tone(130, 0.2, { to: 60, v: 0.4 }); },
  tonk() { tone(410, 0.22, { v: 0.22 }); tone(655, 0.16, { v: 0.12 }); hiss(0.05, { f: 1800, v: 0.16 }); },
  bonk() { tone(520, 0.16, { to: 260, v: 0.42, type: 'triangle' }); tone(1040, 0.08, { to: 500, v: 0.14 }); hiss(0.08, { f: 2400, v: 0.22 }); tone(110, 0.2, { to: 55, v: 0.35 }); },
  thwack() { hiss(0.11, { f: 1300, to: 500, v: 0.5 }); tone(150, 0.2, { to: 60, v: 0.5 }); },
  sproing() { const q = tone(170, 0.8, { type: 'triangle', v: 0.26 }), l = ac.createOscillator(), g = ac.createGain(); l.frequency.setValueAtTime(26, T()); l.frequency.linearRampToValueAtTime(11, T() + 0.8); g.gain.value = 70; l.connect(g); g.connect(q.frequency); l.start(); l.stop(T() + 0.9); hiss(0.12, { f: 3000, v: 0.2 }); },
  whiff() { hiss(0.30, { f: 600, to: 2200, v: 0.18, a: 0.08 }); },
  scrape() { hiss(0.30, { f: 2600, to: 1500, v: 0.22, q: 2 }); },
  vault() { tone(180, 0.75, { to: 900, v: 0.20, type: 'triangle', a: 0.05 }); hiss(0.1, { f: 700, v: 0.3 }); },
  fallwhistle() { tone(1250, 0.55, { to: 330, v: 0.12, a: 0.03 }); },
  thud(v) { tone(95, 0.18, { to: 42, v: Math.min(0.5, 0.18 + v * 0.05) }); hiss(0.08, { f: 420, v: Math.min(0.35, 0.1 + v * 0.03) }); },
  crash() { hiss(0.5, { f: 1700, to: 600, v: 0.32 }); for (let i = 0; i < 7; i++) tone(500 + Math.random() * 1900, 0.25, { at: i * 0.055 + Math.random() * 0.03, v: 0.09, type: 'triangle' }); tone(80, 0.3, { to: 40, v: 0.35 }); },
  cat() { const q = tone(520, 0.55, { type: 'sawtooth', v: 0.05, a: 0.05 }), t = T(); q.frequency.cancelScheduledValues(t); q.frequency.setValueAtTime(430, t); q.frequency.linearRampToValueAtTime(860, t + 0.18); q.frequency.linearRampToValueAtTime(360, t + 0.55); },
  growl() { const q = tone(95, 0.7, { type: 'sawtooth', v: 0.13, a: 0.05 }), l = ac.createOscillator(), g = ac.createGain(); l.frequency.value = 31; g.gain.value = 34; l.connect(g); g.connect(q.frequency); l.start(); l.stop(T() + 0.8); hiss(0.6, { f: 480, v: 0.10, a: 0.05 }); },
  bark() { for (const at of [0, 0.17]) { tone(620, 0.09, { type: 'sawtooth', to: 340, v: 0.12, at }); hiss(0.06, { f: 1400, v: 0.12, at }); } },
  boot() { tone(170, 0.14, { to: 70, v: 0.45 }); hiss(0.07, { f: 900, v: 0.3 }); tone(1250, 0.2, { v: 0.06, at: 0.02 }); },
  creak() { const q = tone(140, 1.0, { type: 'sawtooth', v: 0.09, a: 0.1 }), t = T(); q.frequency.cancelScheduledValues(t); q.frequency.setValueAtTime(120, t); for (let i = 1; i < 9; i++) q.frequency.linearRampToValueAtTime(120 + i * 22 + (i % 2 ? 40 : -10), t + i * 0.11); },
  pop() { tone(300, 0.10, { to: 900, v: 0.25, type: 'triangle' }); hiss(0.16, { f: 1500, to: 600, v: 0.22 }); },
  float() { [659, 784, 880, 1047, 880, 1175].forEach((f, i) => tone(f, 0.5, { v: 0.06, at: 0.15 + i * 0.16 })); },
  huff() { voices([220, 262], 0.28, 0.12, true); },
  slosh() { hiss(0.22, { f: 700, to: 1600, v: 0.42 }); hiss(0.3, { f: 2600, to: 900, v: 0.16, at: 0.05 }); tone(150, 0.16, { to: 70, v: 0.3 }); },
  lidspin(f) { tone(f, 0.05, { v: 0.05 }); tone(f * 2.4, 0.03, { v: 0.02 }); },
  ooh() { voices([147, 185, 233, 294], 0.85, 0.16, false); },
  cheer() { voices([196, 247, 311, 392], 1.1, 0.20, true); for (let i = 0; i < 16; i++) hiss(0.03, { f: 1500 + Math.random() * 1200, v: 0.12, at: 0.1 + Math.random() * 1.2 }); },
  tick() { hiss(0.012, { f: 3200, v: 0.035 }); },
  tap() { tone(620, 0.05, { v: 0.09, type: 'triangle' }); },
  sweep() { hiss(0.36, { f: 900, to: 3200, v: 0.16, a: 0.12 }); },
  // kazoo fanfare
  fanfare(win) { const N = win ? [[392, 0, 0.14], [392, 0.16, 0.10], [392, 0.28, 0.10], [523, 0.40, 0.22], [494, 0.64, 0.12], [523, 0.78, 0.12], [659, 0.92, 0.6]] : [[330, 0, 0.22], [311, 0.26, 0.22], [294, 0.52, 0.22], [262, 0.78, 0.75]]; for (const [f, at, d] of N) { const q = tone(f, d, { type: 'sawtooth', v: 0.10, at, a: 0.02 }), l = ac.createOscillator(), g = ac.createGain(); l.frequency.value = win ? 7 : 5; g.gain.value = win ? 5 : 11; l.connect(g); g.connect(q.frequency); l.start(T() + at); l.stop(T() + at + d + 0.1); tone(f * 2.01, d, { type: 'square', v: 0.018, at, a: 0.02 }); } }
};
const api = { start, get on() { return on; }, set(v) { on = v; if (out) out.gain.value = v ? 0.8 : 0; }, quiet(q) { if (ac) q ? ac.suspend().catch(() => {}) : ac.resume().catch(() => {}); }, count: 0, errors: [] };
for (const k in S) api[k] = (...a) => { api.count++; if (!ok()) return; try { S[k](...a); } catch (e) { api.errors.push(k + ': ' + e.message); } };
return api;
})();

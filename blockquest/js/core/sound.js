/* Every sound is made on the spot with Web Audio: no files. */
(function () {
  let ctx = null, out = null;

  /* iPads only allow sound after a touch, so the context starts on the first one. */
  function wake() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!ctx) {
      ctx = new AC();
      out = ctx.createGain();
      out.gain.value = BQ.save.data.muted ? 0 : 0.5;
      out.connect(ctx.destination);
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
  }
  ['pointerdown', 'touchend', 'keydown'].forEach(e => window.addEventListener(e, wake, { passive: true }));

  function tone(freq, at, len, vol, type, slideTo) {
    const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'square';
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + len);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(out);
    o.start(t); o.stop(t + len + 0.02);
  }
  let grit = null;
  function noise(at, len, vol, cutoff) {
    if (!grit) {
      grit = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = grit.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const t = ctx.currentTime + at, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = grit; f.type = 'lowpass'; f.frequency.value = cutoff;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(f).connect(g).connect(out);
    s.start(t, Math.random() * 0.5, len + 0.02);
  }

  const sounds = {
    tap()   { tone(330, 0, 0.05, 0.12, 'triangle'); },
    right() { tone(523, 0, 0.12, 0.16, 'triangle'); tone(784, 0.08, 0.2, 0.16, 'triangle'); },
    think() { tone(220, 0, 0.16, 0.16, 'sine', 180); },                  // a soft "hmm", never a buzzer
    hint()  { tone(659, 0, 0.1, 0.1, 'sine'); tone(880, 0.09, 0.22, 0.1, 'sine'); },
    load()  { for (let i = 0; i < 6; i++) { noise(0.15 + i * 0.07, 0.07, 0.35, 1400 - i * 90); } },
    split() { noise(0, 0.12, 0.5, 2600); tone(180, 0, 0.1, 0.16, 'square', 90); },
    place() { noise(0, 0.08, 0.6, 900); tone(140, 0, 0.09, 0.3, 'sine', 80); },
    dig()   { noise(0, 0.06, 0.5, 2400); noise(0.07, 0.08, 0.4, 1500); },
    roll()  { for (let i = 0; i < 10; i++) noise(i * 0.11, 0.05, 0.28, 700); },
    solve() { [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.09, 0.24, 0.14, 'triangle')); },
    unlock() { [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, i * 0.07, 0.35, 0.12, 'triangle')); [2093, 2637].forEach((f, i) => tone(f, 0.45 + i * 0.1, 0.3, 0.06, 'sine')); noise(0, 0.25, 0.25, 700); },
    chest() { [392, 523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.085, 0.3, 0.12, 'square')); noise(0, 0.2, 0.3, 600); }
  };

  BQ.sound = {
    play(name) {
      if (!ctx || ctx.state !== 'running' || BQ.save.data.muted) return;
      try { sounds[name](); } catch (e) { /* a missing sound never stops the game */ }
    },
    get muted() { return BQ.save.data.muted; },
    toggle() {
      BQ.save.data.muted = !BQ.save.data.muted;
      BQ.save.write();
      if (out) out.gain.value = BQ.save.data.muted ? 0 : 0.5;
      BQ.sound.play('right');
    },
    names: Object.keys(sounds)
  };
})();

// Measures every sound off line and works out the GAIN table that evens them out: node test/sound.cjs [write]
const L = require('./lib.cjs'), fs = require('fs'), path = require('path'), F = path.join(__dirname, '../parts/50-audio.js');
// how loud the loudest twentieth of a second should be
const WANT = { lift: .035, cancel: .03, no: .04, tick: .025, noun: .1, adj: .065, very: .075, phrase: .075, back: .05, hen: .045, splat: .045, knight: .04, clang: .05, tink: .03, goose: .085, thump: .1, witch: .045, cup: .045, cat: .055, sulk: .05, fling: .04, drop: .04, crash: .19, tale: .05, dragon: .12, burn: .03, gulp: .07, boo: .05, pop: .065, popbig: .13, letter: .035, thanks: .035, munch: .11, wave: .085, rest: .055, strike: .11, editor: .15, turn: .07, rise: .05, word: .02, win: .09, lose: .085,
  cannon: .12, cannonball: .08, squawk: .05, whale: .06, cry: .055, baa: .045, moo: .055, chime: .035, whoosh: .075, blast: .16, stomp: .075, woof: .05, mark: .045, spook: .07, fwoosh: .045, page: .04, shh: .07, boing: .045, wake: .03, again: .085, dive: .05, home: .05, swap: .05, review: .06, drama: .1, ticktock: .07 };
(async () => {
  const p = await L.open('phone');
  const run = (gain) => p.evaluate(async (G) => {
    const out = [], meter = (b) => { const d = b.getChannelData(0); let pk = 0, last = 0, mx = 0; for (let i = 0; i < d.length; i++) { const v = Math.abs(d[i]); if (v > pk) pk = v; if (v > .003) last = i; } for (let i = 0; i < d.length - 2205; i += 551) { let q = 0; for (let k = 0; k < 2205; k++) q += d[i + k] * d[i + k]; mx = Math.max(mx, Math.sqrt(q / 2205)); } return [pk, mx, last / b.sampleRate]; };
    Object.assign(SND.GAIN, G); const real = SND.play; void real;
    for (const n in SND.FX) { let a = [0, 0, 0]; for (let k = 0; k < 3; k++) { const c = new OfflineAudioContext(1, 44100 * 2.4, 44100); SND.start(c); SND.play(n, { d: .02 + (window.q = (window.q || 0) + .0001), fresh: 1 }); const m = meter(await c.startRendering()); a = a.map((v, i) => Math.max(v, m[i])); } out.push([n, ...a]); } return out; }, gain);
  let G = Object.fromEntries(Object.keys(WANT).map((n) => [n, 1])), r;
  for (let k = 0; k < 5; k++) { r = await run(G); for (const [n, , m] of r) if (WANT[n] && m > 0) G[n] = Math.min(40, G[n] * Math.pow(WANT[n] / m, .9)); }
  r = await run(G); for (const [n, a, b, c] of r) console.log(n.padEnd(9), 'gain', (G[n] || 0).toFixed(2).padStart(5), 'peak', a.toFixed(2), 'loudest', b.toFixed(3), 'length', c.toFixed(2), a < .015 ? '!! silent' : a > .95 ? '!! clips' : '');
  const music = await p.evaluate(async () => { const out = {}; for (const id in SND.SONGS) { const c = new OfflineAudioContext(1, 44100 * 14, 44100); Object.defineProperty(c, 'state', { value: 'running' }); let now = 0; Object.defineProperty(c, 'currentTime', { get: () => now }); SND.start(c); SND.music(null); SND.music(id); for (now = 0; now < 13; now += .1) SND.tick(); const d = (await c.startRendering()).getChannelData(0); let s = 0, pk = 0; for (const v of d) { s += v * v; pk = Math.max(pk, Math.abs(v)); } out[id] = [+Math.sqrt(s / d.length).toFixed(4), +pk.toFixed(2)]; } return out; });
  console.log('music [loudness, peak]', JSON.stringify(music));
  if (process.argv[2] === 'write') { let s = fs.readFileSync(F, 'utf8'); s = s.replace(/const GAIN = \{.*?\};/, 'const GAIN = { ' + Object.keys(WANT).map((n) => `${n}: ${+G[n].toFixed(2)}`).join(', ') + ' };'); fs.writeFileSync(F, s); console.log('GAIN written'); }
  console.log('errors', p.bad); await p.br.close();
})();

// ---------------------------------------------------------------------------
// MEADOW SIMULATION (no DOM: the Node tests load this block too)
// Angles are degrees clockwise from the top of the map. The top of the map is
// where the noon sun stands. Distance 1 is 1000 metres. On the comb, straight
// up means "toward the sun", so: flower angle = sun angle + dance angle.
// ---------------------------------------------------------------------------
const WS = (() => {
  const R = Math.PI / 180, norm = a => ((a + 180) % 360 + 360) % 360 - 180;
  const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const KINDS = ['clover', 'poppy', 'daisy', 'lavender', 'sunflower', 'bluebell', 'primrose'];
  // p: [kind, angle, distance, nectar, opens, closes, hidden until (share of the day)]
  const DAYS = [
    { name: 'First flight', sun: [-14, 14], T: 70, bees: 10, find: .17, line: true, p: [['clover', 2, .42, 14], ['poppy', 58, .62, 18], ['daisy', -72, .70, 18]] },
    { name: 'Low sun', sun: [-100, -52], T: 80, bees: 12, find: .15, p: [['daisy', -40, .55, 16], ['lavender', 35, .66, 18], ['clover', -150, .60, 18], ['poppy', 118, .45, 12]] },
    { name: 'Scout’s news', sun: [-62, 30], T: 95, bees: 12, find: .14, p: [['clover', 100, .40, 10], ['lavender', -35, .72, 22, 0, 1, .12], ['poppy', 165, .62, 22, 0, 1, .42]] },
    { name: 'The long day', sun: [-95, 95], T: 115, bees: 14, find: .13, p: [['daisy', -20, .50, 18, 0, .42], ['poppy', 80, .68, 20, .12, .66], ['sunflower', -120, .74, 24, .30, .85], ['lavender', 150, .45, 14, .45, 1], ['primrose', 25, .80, 26, .66, 1]] },
    { name: 'Weather coming', sun: [-90, 85], T: 120, bees: 15, find: .125, cloud: 1, p: [['clover', -65, .48, 16, 0, .55], ['bluebell', 45, .78, 24, 0, 1, .10], ['poppy', 130, .60, 20, .25, .9], ['sunflower', -160, .70, 24, .40, 1, .46], ['primrose', 5, .55, 20, .66, 1]] }
  ];
  function wild(n) { // endless meadows, a little harder each time
    const r = rng(n * 7919 + 13), k = Math.min(1, (n - 5) / 12), p = [], used = []; let guard = 0;
    while (p.length < 6 && guard++ < 400) {
      const a = Math.round(r() * 360 - 180), d = .38 + r() * .46; if (used.some(u => Math.hypot(u[1] * Math.sin(u[0] * R) - d * Math.sin(a * R), u[1] * Math.cos(u[0] * R) - d * Math.cos(a * R)) < .34)) continue;
      const i = p.length, o = i < 2 ? 0 : r() * .5, c = i === 0 ? .6 : Math.min(1, o + .42 + r() * .3); used.push([a, d]); p.push([KINDS[(n * 3 + i * 2 + (r() * 2 | 0)) % 7], a, +d.toFixed(2), 14 + (r() * 12 | 0), o, c > .9 ? 1 : c, i > 1 && r() < .35 + .25 * k ? Math.max(.08, o) : 0]);
    }
    const s = -100 + r() * 30; return { name: 'Wild meadow ' + (n - 5), sun: [s, s + 130 + r() * 60], T: 120, bees: 15, find: .125 - .02 * k, cloud: r() < .5 + .4 * k ? 1 : 0, p, wild: true };
  }
  const day = n => n < DAYS.length ? DAYS[n] : wild(n + 1);
  function make(n) {
    const D = day(n), r = rng(n * 101 + 5);
    const s = { n, D, r, t: 0, T: D.T, honey: 0, over: false, ev: [], dance: null, scout: null, sent: 0, lost: 0, shadow: null, marks: [],
      patches: D.p.map((q, i) => ({ i, kind: q[0], a: q[1], d: q[2], x: q[2] * Math.sin(q[1] * R), y: -q[2] * Math.cos(q[1] * R), n: Math.round(q[3] * 1.5), n0: Math.round(q[3] * 1.5), o: q[4] || 0, c: q[5] || 1, hid: q[6] || 0, known: !q[6], told: false, bloom: 0, seen: 0 })),
      bees: Array.from({ length: D.bees }, (_, i) => ({ i, st: 'home', x: 0, y: 0, tx: 0, ty: 0, p: -1, load: 0, w: 0, h: 0, wob: r() * 6 })) };
    if (D.cloud) s.cloud = { x: -1.6, y: -.2 + r() * .5, r: .30, v: .032, a: (r() - .5) * .5 };
    return s;
  }
  const sun = (s, t = s.t) => s.D.sun[0] + (s.D.sun[1] - s.D.sun[0]) * Math.min(1, t / s.T);
  const open = (s, p) => { const f = s.t / s.T; return f >= p.o && f < p.c && p.n > 0; };
  const gauss = r => { let a = 0; for (let i = 0; i < 6; i++) a += r(); return (a - 3) / .707; };
  // the player danced: ang is degrees right of straight up, len is distance
  function dance(s, ang, len) { if (s.over || s.scout) return false; const az = sun(s) + ang; s.dance = { az, len, ang, k: 0, n: 0, per: 1.0 + .55 * len, told: false }; return true; }
  const stop = s => { s.dance = null; };
  function read(s, x, y) { // the player tapped the map where she thinks the scout is pointing
    if (!s.scout) return null; const p = s.patches[s.scout.p], e = Math.hypot(p.x - x, p.y - y);
    if (e < .15) { p.known = true; p.bloom = 0; s.scout = null; s.ev.push({ k: 'found', p }); return true; }
    s.scout.tries++; s.ev.push({ k: 'notthere', x, y }); if (s.scout.tries >= 4) { s.ev.push({ k: 'scoutleft' }); s.scout = null; p.told = false; p.hid = s.t / s.T + .12; } return false;
  }
  function step(s, dt) {
    if (s.over) return; s.t += dt; const f = s.t / s.T, V = .17;
    if (s.t >= s.T) { s.over = true; s.dance = null; s.scout = null; s.ev.push({ k: 'night' }); return; }
    if (s.cloud) { const c = s.cloud; c.x += c.v * dt * Math.cos(c.a); c.y += c.v * dt * Math.sin(c.a); if (c.x > 1.6) c.x = -1.6; }
    for (const p of s.patches) {
      p.bloom += ((p.known && open(s, p) ? 1 : 0) - p.bloom) * Math.min(1, dt * 2.5);
      if (!p.known && !p.told && !s.scout && f >= p.hid && open(s, p)) { p.told = true; s.dance = null; s.scout = { p: p.i, tries: 0, t: 0 }; s.ev.push({ k: 'scout' }); }
    }
    if (s.scout) { s.scout.t += dt; if (!open(s, s.patches[s.scout.p])) { s.scout = null; s.ev.push({ k: 'scoutleft' }); } }
    const D = s.dance;
    if (D) {
      D.k += dt / D.per;
      if (D.k >= 1) {
        D.k -= 1; D.n++; let k = D.n === 1 ? 3 : 2; for (const b of s.bees) if (k && b.st === 'home' && b.p < 0) {
          k--; s.sent++; const a = (D.az + gauss(s.r) * 2.6) * R, l = D.len * (1 + gauss(s.r) * .04); b.st = 'out'; b.trips = 2; b.tx = l * Math.sin(a); b.ty = -l * Math.cos(a); b.D = D; b.x = b.y = 0;
        }
        if (k === (D.n === 1 ? 3 : 2)) s.ev.push({ k: 'nobees' }); else s.ev.push({ k: 'go' });
        if (D.n >= 5) { s.dance = null; s.ev.push({ k: 'rest' }); }
      }
    }
    for (const b of s.bees) {
      const go = (x, y) => { const dx = x - b.x, dy = y - b.y, l = Math.hypot(dx, dy), m = V * dt; b.h = Math.atan2(dx, -dy); if (l <= m) { b.x = x; b.y = y; return true; } b.x += dx / l * m; b.y += dy / l * m; return false; };
      if (s.cloud && (b.st === 'out' || b.st === 'back' && b.load) && !b.wet && Math.hypot(b.x - s.cloud.x, (b.y - s.cloud.y) * 1.25) < s.cloud.r * .82) { b.wet = 1; if (b.load) { b.load = 0; } b.st = 'back'; s.lost++; s.ev.push({ k: 'wet' }); }
      if (b.st === 'out') {
        const p = b.p >= 0 ? s.patches[b.p] : null;
        if (p && !open(s, p)) { b.st = 'search'; b.w = 1.2; b.p = -1; continue; }
        if (go(p ? p.x + .05 * Math.sin(b.i * 2.4) : b.tx, p ? p.y + .05 * Math.cos(b.i * 2.4) : b.ty)) { if (p) { b.st = 'sip'; b.w = 1.1; } else { b.st = 'search'; b.w = 1.7; b.sx = b.x; b.sy = b.y; } }
      } else if (b.st === 'search') {
        b.w -= dt; b.x += Math.cos(b.w * 9 + b.wob) * .16 * dt; b.y += Math.sin(b.w * 7 + b.wob) * .16 * dt; b.h += dt * 7;
        if (b.w < 1.3) { let best = -1, bd = s.D.find; for (const p of s.patches) if (open(s, p)) { const e = Math.hypot(p.x - b.x, p.y - b.y); if (e < bd) { bd = e; best = p.i; } }
          if (best >= 0) { const p = s.patches[best]; b.p = best; b.st = 'out'; if (!p.known) { p.known = true; s.ev.push({ k: 'stumble', p }); if (s.scout && s.scout.p === best) s.scout = null; } if (b.D && !b.D.told) { b.D.told = true; s.ev.push({ k: 'hit', p }); } } }
        if (b.st === 'search' && b.w <= 0) { b.st = 'back'; if (b.D && !b.D.told) { b.D.told = true; let near = null, nd = 9; for (const p of s.patches) if (p.known && open(s, p)) { const e = Math.hypot(p.x - b.tx, p.y - b.ty); if (e < nd) { nd = e; near = p; } } s.marks.push({ x: b.D.len * Math.sin(b.D.az * R), y: -b.D.len * Math.cos(b.D.az * R), t: 0 }); s.ev.push({ k: 'miss', az: b.D.az, len: b.D.len, near }); } }
      } else if (b.st === 'sip') {
        const p = s.patches[b.p]; b.w -= dt; if (!open(s, p)) { b.st = 'back'; b.p = -1; continue; } if (b.w <= 0) { p.n--; b.load = 1; b.st = 'back'; if (p.n <= 0) s.ev.push({ k: 'dry', p }); }
      } else if (b.st === 'back') {
        if (go(0, 0)) { if (b.load) { s.honey++; b.load = 0; s.ev.push({ k: 'honey' }); } b.wet = 0; const p = b.p >= 0 ? s.patches[b.p] : null; if (p && open(s, p) && --b.trips > 0) { b.st = 'out'; } else { b.p = -1; b.st = 'home'; } }
      }
    }
    for (const m of s.marks) m.t += dt; s.marks = s.marks.filter(m => m.t < 7);
  }
  // A stand-in player sets the bar: it reads the map with some error and needs thinking time.
  // One star is about what a learner manages, three is about what a careful player manages.
  function play(n, { err = 5, derr = .06, think = 2.5, readErr = .09, seed = 1 } = {}) {
    const s = make(n), r = rng(seed * 31 + n), g = () => (r() + r() + r() + r() - 2) / .58; let next = think, miss = 0, dances = 0;
    while (!s.over) {
      step(s, 1 / 20); for (const e of s.ev) if (e.k === 'miss') miss++; s.ev.length = 0; if (s.t < next) continue;
      if (s.scout) { const p = s.patches[s.scout.p]; if (s.scout.t > think) { read(s, p.x + g() * readErr, p.y + g() * readErr); next = s.t + think; } continue; }
      const idle = s.bees.filter(b => b.st === 'home').length; if (!idle || s.dance) continue;
      const on = p => s.bees.filter(b => b.p === p.i).length, c = s.patches.filter(p => p.known && open(s, p) && p.n > on(p)).sort((a, b) => (b.n - on(b) * 2 - b.d * 10) - (a.n - on(a) * 2 - a.d * 10))[0];
      if (c) { dance(s, norm(c.a - sun(s)) + g() * err, c.d * (1 + g() * derr)); dances++; next = s.t + think; }
    }
    return { honey: s.honey, miss, dances };
  }
  const bars = {};
  function goals(n) {
    if (bars[n]) return bars[n]; let a = 0, b = 0; for (let k = 1; k <= 5; k++) { a += play(n, { err: 11, derr: .12, think: 4.5, readErr: .14, seed: k }).honey / 5; b += play(n, { seed: k }).honey / 5; }
    const g = Math.max(8, Math.round(Math.min(a * .72, b * .6))); return bars[n] = [g, Math.max(g + 3, Math.round(b * .8)), Math.max(g + 6, Math.round(b * .95))];
  }
  const stars = s => goals(s.n).filter(g => s.honey >= g).length;
  return { R, norm, rng, DAYS, goals, play, day, make, sun, open, dance, stop, read, step, stars, KINDS };
})();
if (typeof module !== 'undefined') module.exports = WS;

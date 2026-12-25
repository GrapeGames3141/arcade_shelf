// Plot Armor rules. No page code in here, so node test/bots.cjs can play thousands of pages.
// Units: the map page is 8 wide (x -4..4) and 9 deep (v 0 at the spine, 9 at the far edge). Seconds.
const PACore = (() => {
  'use strict';
  const clamp = (x, a, b) => x < a ? a : x > b ? b : x, hyp = Math.hypot;
  const rng = (seed) => { let s = seed >>> 0 || 1; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  const DT = 1 / 30, ENDING = 'HAPPILY EVER AFTER', LIVES = 16, MAXADJ = 3;

  // ---- Nouns are towers. A word costs its letters, so the numbers here are the only balance knob.
  const NOUNS = {
    hen: { kind: 'lob', range: 2.05, period: 1.2, dmg: 5, splash: .45, fly: .55, air: 1, say: 'Throws eggs at worms.' },
    knight: { kind: 'melee', range: 1.35, period: 1.1, dmg: 11, splash: .42, say: 'Whacks whatever crawls past. Can’t reach moths.' },
    goose: { kind: 'honk', range: 1.8, period: 2.6, dmg: 3, push: 1.0, air: 1, say: 'Honks so hard that worms go backwards.' },
    turnip: { kind: 'slam', range: 1.35, period: 1.9, dmg: 4, twice: 1, say: 'Does almost nothing. But adjectives count double on a turnip.' },
    witch: { kind: 'hex', range: 2.1, period: 3.0, dmg: 3, hex: 2.4, air: 1, say: 'Turns worms into teacups. Teacups stand still and break easily.' },
    cat: { kind: 'swat', range: 1.65, period: 2.3, dmg: 30, air: 1, say: 'Knocks worms off the page when it feels like it. For moths, it always feels like it.' },
    king: { kind: 'aura', range: 2.0, period: 9, dmg: 0, say: 'Fights nobody. Towers near him get his adjectives too.' },
    grandmother: { kind: 'tale', range: 1.95, period: 4.6, dmg: 0, tale: 2.8, air: 1, say: 'Worms stop to hear her story. It’s a long story.' },
    piano: { kind: 'drop', range: 2.7, period: 4.8, dmg: 30, splash: .95, fly: .95, say: 'Falls on worms. Climbs back up. Falls again.' },
    dragon: { kind: 'fire', range: 2.6, period: 3.4, dmg: 9, burn: 4, air: 1, say: 'Sneezes fire in a straight line. Has a cold.' },
  };
  // ---- Adjectives change any tower. k is how strongly: 1, doubled by "very", doubled again on a turnip.
  const many = (n) => ({ n, say: `${n === 2 ? 'Two' : n === 3 ? 'Three' : 'Seven'} of it.`, up: (s, k) => { s.n = Math.min(12, Math.round(s.n * (1 + (n - 1) * (k > 1 ? .8 * Math.sqrt(k) + .35 : 1)))); } });
  const ADJS = {
    enormous: { say: 'Bigger, hits harder, reaches farther.', up: (s, k) => { s.dmg *= 1 + 1.35 * k; s.time *= 1 + .5 * k; s.range *= 1 + .2 * Math.pow(k, .7); s.splash *= 1 + .3 * k; s.push *= 1 + .5 * k; s.size *= [1, 1.5, 1.95, 2.2, 2.45][Math.min(4, Math.round(k))]; } },
    tiny: { say: 'Smaller, but much quicker.', up: (s, k) => { s.period *= Math.pow(.52, Math.pow(k, .8)); s.dmg *= Math.pow(.88, k); s.size *= [1, .66, .5, .42, .36][Math.min(4, Math.round(k))]; } },
    hot: { say: 'Worms it hits smolder.', up: (s, k) => { s.burn += 3 * k; } },
    flaming: { say: 'Worms it hits burn, and pass it on.', up: (s, k) => { s.burn += 8 * k; s.spread = 1; } },
    icy: { say: 'Worms it hits slow down.', up: (s, k) => { s.slow = 1 - (1 - s.slow) * Math.pow(.68, k); } },
    frozen: { say: 'Worms it hits slow to a crawl.', up: (s, k) => { s.slow = 1 - (1 - s.slow) * Math.pow(.48, k); } },
    angry: { say: 'Attacks faster.', up: (s, k) => { s.period *= Math.pow(.66, k); } },
    furious: { say: 'Attacks much faster.', up: (s, k) => { s.period *= Math.pow(.54, k); } },
    golden: { say: 'Worms it squashes often drop an extra letter.', up: (s, k) => { s.gold += k; } },
    loud: { say: 'Every hit shoves worms back a little.', up: (s, k) => { s.push += .3 * k; } },
    polite: { say: 'Worms it hits stop to say thank you.', up: (s, k) => { s.thank += .6 * k; } },
    hungry: { say: 'Swallows weakened worms whole.', up: (s, k) => { s.eat = Math.max(s.eat, [0, .34, .55, .65, .75][Math.min(4, Math.round(k))]); } },
    haunted: { say: 'Worms it squashes come back as ghosts, on your side.', up: (s, k) => { s.ghost += .5 * k; } },
    suspicious: { say: 'Sees farther, and hits harder.', up: (s, k) => { s.range *= 1 + .32 * k; s.dmg *= 1 + .75 * k; s.time *= 1 + .35 * k; } },
    invisible: { say: 'Its first hit on any worm is a surprise: triple damage.', up: (s, k) => { s.first += 2 * k; s.unseen = 1; } },
    two: many(2), three: many(3), seven: many(7),
  };
  const VERY = { say: 'Doubles the adjective it lands on.' };
  const about = (w) => w === 'very' ? VERY.say : (NOUNS[w] || ADJS[w]).say;

  // ---- Real phrases do a little extra. Finding them is the joke. Each one can be made from the words of a single tale (test/rules.cjs checks).
  const PHRASES = {
    'hot hen': ['Now that’s breakfast. Burns harder.', (s) => { s.burn += 3; }], 'angry hen': ['Mad as a wet one. Bigger splats.', (s) => { s.splash *= 1.6; }], 'angry goose': ['As if there were any other kind. Honks harder.', (s) => { s.push *= 1.35; }],
    'three witch': ['Double, double. Teacups last longer.', (s) => { s.hex *= 1.35; }], 'loud cat': ['At four in the morning. Shoves harder.', (s) => { s.push += .5; }], 'golden goose': ['It lays a letter now and then.', (s) => { s.lay = 7; }],
    'haunted piano': ['It plays itself, so it falls twice as often.', (s) => { s.period *= .55; }], 'haunted grandmother': ['She’s fine. She has always been like this. Longer stories.', (s) => { s.tale *= 1.4; }], 'hungry cat': ['Suddenly it always feels like it.', (s) => { s.sure = 1; }],
    'suspicious cat': ['That’s just its face. Sees even farther.', (s) => { s.range *= 1.25; }], 'frozen dragon': ['Now it really has a cold. Freezes harder.', (s) => { s.slow = Math.max(s.slow, .75); }], 'invisible king': ['Everyone agrees his new clothes are marvelous. A longer reach.', (s) => { s.range *= 1.4; }],
    'flaming dragon': ['The usual kind. Burns harder.', (s) => { s.burn += 8; }], 'furious turnip': ['Nobody saw this coming, least of all the turnip. A longer reach.', (s) => { s.range *= 1.3; }],
  };

  // ---- Worms
  const WORMS = {
    worm: { name: 'Bookworm', plural: 'bookworms', hp: 10, v: .72, bite: 1, seg: 5, r: .185, mass: 1, tip: 'Hungry, slow, everywhere.' },
    speedy: { name: 'Speed Reader', plural: 'speed readers', hp: 7, v: 1.3, bite: 1, seg: 5, r: .16, mass: .8, tip: 'Skims straight to the ending.' },
    heavy: { name: 'Heavy Reader', plural: 'heavy readers', hp: 52, v: .47, bite: 3, seg: 7, r: .32, mass: 2.4, tip: 'Slow and hard to finish. Eats 3 letters.' },
    hard: { name: 'Hardcover', plural: 'hardcovers', hp: 26, v: .56, bite: 2, armor: 4, seg: 5, r: .23, mass: 1.6, tip: 'Small hits bounce off the cover. Big hits and fire don’t.' },
    moth: { name: 'Paper Moth', plural: 'paper moths', hp: 10, v: .8, bite: 1, air: 1, mass: .5, tip: 'Flies straight over everything.' },
    dust: { name: 'Dust Bunny', plural: 'dust bunnies', hp: 18, v: .6, bite: 1, mass: 1, split: 3, tip: 'Pop one and get three.' },
    dustlet: { name: 'Smaller Dust Bunny', plural: 'smaller dust bunnies', hp: 6, v: .95, bite: 1, mass: .5, tip: 'One third of a problem.' },
    club: { name: 'Book Club', plural: 'book club hosts', hp: 24, v: .6, bite: 1, heal: 4, seg: 6, r: .22, mass: 1, tip: 'Brings snacks. Heals the worms around it.' },
    long: { name: 'The Unabridged', plural: 'The Unabridged', hp: 210, v: .42, bite: 8, seg: 22, r: .25, mass: 6, boss: 1, tip: 'Very, very long. Shorten it.' },
    editor: { name: 'The Editor', plural: 'The Editor', hp: 420, v: .36, bite: 10, seg: 7, r: .4, mass: 9, boss: 1, tip: 'Crosses out your adjectives. Put them back.' },
  };
  const LEVELS = { easy: { hp: .72, v: .92, start: 3 }, normal: { hp: 1, v: 1, start: 0 }, hard: { hp: 1.38, v: 1.06, start: 0 } };

  // ---- Paths: a smooth curve through the points, measured once
  const trail = (pts) => {
    const P = []; const q = [pts[0], ...pts, pts[pts.length - 1]];
    for (let i = 1; i < q.length - 2; i++) for (let j = 0; j < 14; j++) { const t = j / 14, a = q[i - 1], b = q[i], c = q[i + 1], d = q[i + 2], f = (k) => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t); P.push([f(0), f(1)]); }
    P.push(pts[pts.length - 1].slice(0, 2)); const L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + hyp(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    return { P, L, len: L[L.length - 1] };
  };
  const at = (T, s) => { // position and direction at distance s; runs straight on past both ends
    const { P, L } = T; let lo = 0, hi = L.length - 1; if (s <= 0) hi = 1; else if (s >= T.len) lo = hi - 1; else while (hi - lo > 1) { const m = (lo + hi) >> 1; if (L[m] <= s) lo = m; else hi = m; }
    const d = L[hi] - L[lo] || 1, t = (s - L[lo]) / d, a = P[lo], b = P[hi]; return { x: a[0] + (b[0] - a[0]) * t, v: a[1] + (b[1] - a[1]) * t, dx: (b[0] - a[0]) / d, dv: (b[1] - a[1]) / d };
  };

  // ---- Story text: [noun] (adjective) {very}
  const parse = (txt) => { const out = [], re = /\[(\w+)\]|\((\w+)\)|\{(\w+)\}/g; let i = 0, m, id = 0; while ((m = re.exec(txt))) { if (m.index > i) out.push({ t: txt.slice(i, m.index) }); out.push({ id: id++, w: m[1] || m[2] || m[3], k: m[1] ? 'noun' : m[2] ? 'adj' : 'very' }); i = re.lastIndex; } if (i < txt.length) out.push({ t: txt.slice(i) }); return out; };

  const make = (page, o = {}) => {
    const lv = LEVELS[o.level || 'normal'], toks = parse(page.text);
    const g = { page, level: o.level || 'normal', lv, toks, words: toks.filter((t) => t.w).map((t) => ({ id: t.id, w: t.w, k: t.k, cost: t.w.length, on: -1 })), trails: page.paths.map(trail), slots: page.slots.map((s, i) => ({ i, x: s[0], v: s[1], up: s[2] || 0 })), towers: page.slots.map(() => null), letters: page.start + lv.start, end: LIVES, eaten: [], wave: 0, waves: page.waves.length, phase: 'plan', t: 0, wt: 0, queue: [], worms: [], shots: [], ghosts: [], ev: [], uid: 1, rnd: rng(o.seed || 7), pops: 0, spent: 0, found: {}, struck: 0 };
    g.trails.forEach((T) => { T.air = trail([[T.P[0][0], T.P[0][1]], [T.P[0][0] * .55 + T.P[T.P.length - 1][0] * .45, T.P[0][1] * .5 + .5], T.P[T.P.length - 1]]); });
    return g;
  };
  const word = (g, id) => g.words[id];

  // ---- Numbers for one tower, with everything it and any king beside it has been called
  const own = (g, t) => t.adjs.map((a) => [word(g, a.id).w, 1 + a.very.length]);
  const near = (g, t, u, r) => hyp(g.slots[t.slot].x - g.slots[u.slot].x, g.slots[t.slot].v - g.slots[u.slot].v) <= r;
  const statOf = (g, t, noKing) => {
    const N = NOUNS[t.w], s = { kind: N.kind, range: N.range, period: N.period, dmg: N.dmg, splash: N.splash || 0, fly: N.fly || 0, air: N.air || 0, push: N.push || 0, time: 1, hex: N.hex || 0, tale: N.tale || 0, burn: N.burn || 0, spread: 0, slow: 0, thank: 0, eat: 0, ghost: 0, gold: 0, first: 0, unseen: 0, sure: 0, lay: 0, n: 1, size: 1, names: [], gifts: [] };
    const say = (list, gift) => { for (const [w, k0] of list) { const k = Math.min(4, (k0 > 1 ? Math.pow(2, k0 - 1) : 1) * (N.twice ? 2 : 1)); ADJS[w].up(s, k); (gift ? s.gifts : s.names).push(w); } };
    say(own(g, t)); if (g.slots[t.slot].up) s.range *= 1.22;
    for (const w of s.names) { const p = w + ' ' + t.w; if (PHRASES[p]) { PHRASES[p][1](s); s.phrase = p; } }
    if (!noKing && t.w !== 'king') for (const u of g.towers) if (u && u.w === 'king' && u !== t && near(g, t, u, statOf(g, u, 1).range)) say(own(g, u), 1);
    if (s.n > 1) { const f = Math.pow(s.n, -.45); s.dmg *= f; s.time *= f; s.push *= Math.pow(s.n, -.6); s.size *= Math.pow(s.n, -.3); }
    return s;
  };
  const refresh = (g) => { for (const t of g.towers) if (t) { t.s = statOf(g, t); while (t.heads.length < t.s.n) t.heads.push({ cd: .25 + g.rnd() * .5 * t.s.period, sulk: 0 }); t.heads.length = t.s.n; if (t.s.phrase && !g.found[t.s.phrase]) { g.found[t.s.phrase] = 1; g.ev.push({ e: 'phrase', slot: t.slot, p: t.s.phrase, say: PHRASES[t.s.phrase][0] }); } } };

  // ---- What a player can do
  const why = (g, id, slot) => { // '' when the word can go there
    const w = word(g, id), t = g.towers[slot]; if (!w || w.on >= 0) return 'gone'; if (g.phase === 'won' || g.phase === 'lost') return 'over'; if (w.cost > g.letters) return 'poor';
    if (w.k === 'noun') return t ? 'taken' : ''; if (!t) return 'empty'; if (w.k === 'adj') return t.adjs.length >= MAXADJ ? 'full' : ''; return t.adjs.some((a) => a.very.length < 2) ? '' : 'verywhat';
  };
  const put = (g, id, slot) => {
    if (why(g, id, slot)) return false; const w = word(g, id); g.letters -= w.cost; g.spent += w.cost; w.on = slot;
    if (w.k === 'noun') g.towers[slot] = { w: w.w, id, slot, adjs: [], heads: [], born: g.t, face: g.slots[slot].x > 0 ? -1 : 1 };
    else if (w.k === 'adj') g.towers[slot].adjs.push({ id, very: [] });
    else { const A = g.towers[slot].adjs; let a = null; for (let i = A.length - 1; i >= 0 && !a; i--) if (!A[i].very.length) a = A[i]; (a || A[A.length - 1]).very.push(id); }
    refresh(g); g.ev.push({ e: 'put', slot, id, k: w.k }); return true;
  };
  const free = (g, id) => { const w = word(g, id); w.on = -1; g.letters += w.cost; g.spent -= w.cost; };
  const back = (g, id) => { // words come off for their full price, but only between waves
    const w = word(g, id), t = w && g.towers[w.on]; if (!t || g.phase !== 'plan') return false; const slot = w.on;
    if (w.k === 'noun') { for (const a of t.adjs) { a.very.forEach((v) => free(g, v)); free(g, a.id); } free(g, id); g.towers[slot] = null; }
    else if (w.k === 'adj') { const i = t.adjs.findIndex((a) => a.id === id); t.adjs[i].very.forEach((v) => free(g, v)); t.adjs.splice(i, 1); free(g, id); }
    else { for (const a of t.adjs) { const i = a.very.indexOf(id); if (i >= 0) a.very.splice(i, 1); } free(g, id); }
    refresh(g); g.ev.push({ e: 'back', slot, id, k: w.k }); return true;
  };
  const move = (g, a, b) => { if (g.phase !== 'plan' || a === b || !g.towers[a]) return false; const t = g.towers[a], u = g.towers[b]; g.towers[b] = t; g.towers[a] = u; for (const [s, q] of [[b, t], [a, u]]) if (q) { q.slot = s; word(g, q.id).on = s; q.adjs.forEach((d) => { word(g, d.id).on = s; d.very.forEach((v) => { word(g, v).on = s; }); }); } refresh(g); g.ev.push({ e: 'move', a, b }); return true; };
  const PLURAL = { goose: 'geese', witch: 'witches' }, plural = (w) => PLURAL[w] || w + 's', isMany = (w) => w === 'two' || w === 'three' || w === 'seven';
  const inOrder = (g, t) => [...t.adjs.filter((a) => isMany(word(g, a.id).w)), ...t.adjs.filter((a) => !isMany(word(g, a.id).w))]; // "seven flaming hens", never "flaming seven hen"
  const called = (g, t) => t.adjs.some((a) => isMany(word(g, a.id).w)) ? plural(t.w) : t.w;
  const phrase = (g, t) => [...inOrder(g, t).flatMap((a) => [...a.very.map((v) => word(g, v).w), word(g, a.id).w]), called(g, t)].join(' ');

  const send = (g) => {
    if (g.phase !== 'plan') return false; g.phase = 'wave'; g.wt = 0; g.queue = [];
    for (const [type, n, gap, wait, carry, path] of g.page.waves[g.wave]) for (let i = 0; i < n; i++) g.queue.push({ type, at: (wait || 0) + i * gap, carry: carry && Math.floor((i + 1) * carry / n) > Math.floor(i * carry / n) ? Math.max(1, Math.floor((i + 1) * carry / n) - Math.floor(i * carry / n)) : 0, path: path === 'alt' ? i % g.trails.length : path || 0 });
    g.queue.sort((a, b) => a.at - b.at); g.ev.push({ e: 'wave', n: g.wave }); return true;
  };
  const left = (g) => g.queue.length + g.worms.length;
  const spawn = (g, type, path, s, carry, scale = 1) => { const W = WORMS[type], hp = W.hp * g.page.hp * (1 + (g.page.grow || .06) * g.wave) * g.lv.hp * scale, w = { id: g.uid++, type, W, path, s, hp, max: hp, carry, slow: 0, slowT: 0, burn: 0, burnT: 0, stop: 0, why: '', kick: 0, seen: {}, thankT: 0, heard: 0, x: 0, v: 0, dx: 0, dv: 1, gait: g.rnd() * 6, cut: 0, act: 1.6 }; g.worms.push(w); place(g, w); return w; };
  const place = (g, w) => { const T = g.trails[w.path], p = at(w.W.air ? T.air : T, w.s); w.x = p.x; w.v = p.v; w.dx = p.dx; w.dv = p.dv; };

  const pop = (g, w, s, how, slot) => {
    if (w.dead) return; w.dead = 1; g.pops++; let n = w.carry; if (s && s.gold) { n += Math.min(3, Math.floor(s.gold)) * (g.rnd() < .5 || w.W.boss ? 1 : 0); }
    if (n) { g.letters += n; } g.ev.push({ e: 'pop', id: w.id, type: w.type, x: w.x, v: w.v, n, how, slot, air: w.W.air });
    if (w.W.split && how !== 'swat' && how !== 'eat') for (let i = 0; i < w.W.split; i++) { const k = spawn(g, 'dustlet', w.path, Math.max(0, w.s - .15 + i * .22), 0); k.kick = -.4 + i * .3; }
    if (s && s.ghost && !w.W.boss) g.ghosts.push({ id: g.uid++, path: w.path, s: w.s, air: w.W.air, hp: w.max * Math.min(1.5, s.ghost), t: 0, type: w.type, x: w.x, v: w.v });
  };
  const hit = (g, w, dmg, s, slot, how) => {
    if (w.dead || w.out) return; let d = dmg; if (s.first && !w.seen[slot]) { d *= 1 + s.first; w.seen[slot] = 1; g.ev.push({ e: 'boo', x: w.x, v: w.v }); }
    if (w.why === 'cup' && w.stop > 0) d *= 2; if (w.W.armor && d > 0) { const was = d; d = Math.max(d * .2, d - w.W.armor * g.lv.hp); if (d < was * .4) g.ev.push({ e: 'tink', id: w.id, x: w.x, v: w.v }); }
    w.hp -= d; if (d > 0) g.ev.push({ e: 'hurt', id: w.id, d, how, x: w.x, v: w.v });
    if (s.burn) { w.burn = Math.max(w.burn, s.burn * (w.W.armor ? 1.6 : 1)); w.burnT = 3; w.burnBy = [s, slot]; w.spread = s.spread; }
    if (s.slow) { w.slow = Math.max(w.slowT > 0 ? w.slow : 0, s.slow * (w.W.boss ? .6 : 1)); w.slowT = 2; }
    if (s.push) shove(g, w, s.push);
    if (s.thank && g.t > w.thankT && w.stop <= 0) { w.stop = s.thank * (w.W.boss ? .5 : 1); w.why = 'thanks'; w.thankT = g.t + s.thank + 1.6; g.ev.push({ e: 'thanks', id: w.id }); }
    if (w.hp <= 0) pop(g, w, s, how, slot); else if (s.eat && w.hp < w.max * s.eat && !w.W.boss) { g.ev.push({ e: 'gulp', slot, id: w.id }); pop(g, w, s, 'eat', slot); }
  };
  const shove = (g, w, d) => { w.kick -= d / w.W.mass * 2.6 * (g.t < (w.shoved || 0) ? .55 : 1); w.shoved = g.t + 1.5; };
  const inRange = (g, t, w, r) => !w.dead && !w.out && w.s > .1 && hyp(w.x - g.slots[t.slot].x, w.v - g.slots[t.slot].v) <= (r || t.s.range);
  const first = (g, t, ok) => { let b = null, m = -1; for (const w of g.worms) if (inRange(g, t, w) && (t.s.air || !w.W.air) && (!ok || ok(w))) { const p = w.s / (w.W.air ? g.trails[w.path].air.len : g.trails[w.path].len); if (p > m) { m = p; b = w; } } return b; };
  const ahead = (g, w, dt) => { const T = g.trails[w.path], v = w.stop > 0 ? 0 : speed(g, w); return at(w.W.air ? T.air : T, w.s + v * dt); };
  const speed = (g, w) => w.W.v * g.lv.v * (g.page.v || 1) * (w.slowT > 0 ? 1 - w.slow : 1);

  // ---- Each kind of tower takes its turn
  const ACT = {
    lob(g, t, h, i) { const w = first(g, t); if (!w) return 0; const p = ahead(g, w, t.s.fly); g.shots.push({ kind: 'egg', slot: t.slot, i, t: 0, fly: t.s.fly, x: p.x, v: p.v, s: t.s, air: w.W.air }); g.ev.push({ e: 'act', slot: t.slot, i, x: p.x, v: p.v, fly: t.s.fly, air: w.W.air }); return 1; },
    melee(g, t, h, i) { const w = first(g, t); if (!w) return 0; g.ev.push({ e: 'act', slot: t.slot, i, x: w.x, v: w.v }); g.shots.push({ kind: 'whack', slot: t.slot, i, t: 0, fly: .16, id: w.id, x: w.x, v: w.v, s: t.s }); return 1; },
    honk(g, t, h, i) { const w = first(g, t); if (!w) return 0; const S = g.slots[t.slot], a = Math.atan2(w.v - S.v, w.x - S.x); g.ev.push({ e: 'act', slot: t.slot, i, x: w.x, v: w.v }); for (const q of g.worms.slice()) if (inRange(g, t, q)) { const b = Math.atan2(q.v - S.v, q.x - S.x); let d = Math.abs(a - b); if (d > Math.PI) d = 2 * Math.PI - d; if (d < 1.25) hit(g, q, t.s.dmg, t.s, t.slot, 'honk'); } return 1; },
    slam(g, t, h, i) { if (!first(g, t)) return 0; g.ev.push({ e: 'act', slot: t.slot, i }); g.shots.push({ kind: 'thump', slot: t.slot, i, t: 0, fly: .34, s: t.s }); return 1; },
    hex(g, t, h, i) { const w = first(g, t, (q) => q.why !== 'cup' || q.stop <= 0); if (!w) return 0; g.ev.push({ e: 'act', slot: t.slot, i, x: w.x, v: w.v, id: w.id }); w.stop = t.s.hex * Math.min(2.2, t.s.time) * (w.W.boss ? .35 : 1); w.why = 'cup'; g.ev.push({ e: 'cup', id: w.id, x: w.x, v: w.v }); hit(g, w, t.s.dmg, t.s, t.slot, 'hex'); return 1; },
    swat(g, t, h, i) {
      const moth = first(g, t, (q) => q.W.air), w = moth || first(g, t); if (!w) return 0;
      if (!moth && !t.s.sure && h.sulk < 2 && g.rnd() < .5) { h.sulk++; g.ev.push({ e: 'sulk', slot: t.slot, i }); return 1; } h.sulk = 0; g.ev.push({ e: 'act', slot: t.slot, i, x: w.x, v: w.v, id: w.id });
      let n = Math.max(1, Math.round(Math.sqrt(t.s.dmg / 30) * 1.4 - .4)); for (const q of [w, ...g.worms.filter((q) => q !== w && inRange(g, t, q) && hyp(q.x - w.x, q.v - w.v) < 1.1)]) { if (n-- <= 0) break; if (q.W.mass > 2 || q.W.split === undefined && q.hp > t.s.dmg * 2.2 * g.page.hp) hit(g, q, t.s.dmg * g.page.hp, { ...t.s, push: t.s.push + .8 }, t.slot, 'swat'); else { hit(g, q, .01, t.s, t.slot, 'swat'); pop(g, q, t.s, 'swat', t.slot); } } return 1;
    },
    aura() { return 1; },
    tale(g, t, h, i) { let n = 0; for (const q of g.worms) if (n < 4 && inRange(g, t, q) && g.t > q.heard && q.stop <= 0) { n++; q.stop = t.s.tale * Math.min(2.2, t.s.time) * (q.W.boss ? .4 : 1); q.why = 'tale'; q.heard = g.t + q.stop + 5; hit(g, q, .01, t.s, t.slot, 'tale'); } if (!n) return 0; g.ev.push({ e: 'act', slot: t.slot, i, n }); return 1; },
    drop(g, t, h, i) { let b = null, m = 0; for (const w of g.worms) if (inRange(g, t, w) && !w.W.air) { const p = ahead(g, w, t.s.fly); let k = 0; for (const q of g.worms) if (!q.W.air && !q.dead) { const z = ahead(g, q, t.s.fly); if (hyp(z.x - p.x, z.v - p.v) < t.s.splash) k += Math.min(q.hp, t.s.dmg); } if (k > m) { m = k; b = p; } } if (!b) return 0; g.shots.push({ kind: 'piano', slot: t.slot, i, t: 0, fly: t.s.fly, x: b.x, v: b.v, s: t.s }); g.ev.push({ e: 'act', slot: t.slot, i, x: b.x, v: b.v, fly: t.s.fly }); return 1; },
    fire(g, t, h, i) { const w = first(g, t); if (!w) return 0; g.shots.push({ kind: 'breath', slot: t.slot, i, t: 0, fly: .95, x: w.x, v: w.v, s: t.s, id: w.id, got: {} }); g.ev.push({ e: 'act', slot: t.slot, i, x: w.x, v: w.v, id: w.id }); return 1; },
  };
  const LAND = {
    egg(g, q) { g.ev.push({ e: 'splat', x: q.x, v: q.v, r: q.s.splash, air: q.air, slot: q.slot }); for (const w of g.worms.slice()) if (!!w.W.air === !!q.air && hyp(w.x - q.x, w.v - q.v) <= q.s.splash + (w.W.r || .2)) hit(g, w, q.s.dmg, q.s, q.slot, 'egg'); },
    whack(g, q) { const w = g.worms.find((z) => z.id === q.id), x = w ? w.x : q.x, v = w ? w.v : q.v; g.ev.push({ e: 'clang', x, v, slot: q.slot }); for (const z of g.worms.slice()) if (!z.W.air && hyp(z.x - x, z.v - v) <= q.s.splash) hit(g, z, z === w ? q.s.dmg : q.s.dmg * .6, q.s, q.slot, 'whack'); },
    thump(g, q) { const t = g.towers[q.slot], S = g.slots[q.slot]; g.ev.push({ e: 'thump', x: S.x, v: S.v, r: q.s.range, slot: q.slot }); if (t) for (const z of g.worms.slice()) if (!z.W.air && inRange(g, t, z)) hit(g, z, q.s.dmg, q.s, q.slot, 'thump'); },
    piano(g, q) { g.ev.push({ e: 'crash', x: q.x, v: q.v, r: q.s.splash, slot: q.slot, i: q.i }); for (const z of g.worms.slice()) if (!z.W.air && hyp(z.x - q.x, z.v - q.v) <= q.s.splash + .1) hit(g, z, q.s.dmg, q.s, q.slot, 'crash'); },
    breath() { },
  };
  const breathe = (g, q) => { const S = g.slots[q.slot], tw = g.worms.find((w) => w.id === q.id); if (tw) { q.x += (tw.x - q.x) * .2; q.v += (tw.v - q.v) * .2; } if (q.t < .3) return; const a = Math.atan2(q.v - S.v, q.x - S.x), c = Math.cos(a), n = Math.sin(a), R = q.s.range * 1.08; for (const w of g.worms.slice()) { if (q.got[w.id] || w.dead || w.out) continue; const x = w.x - S.x, v = w.v - S.v, f = x * c + v * n, d = Math.abs(-x * n + v * c); if (f > 0 && f < R * Math.min(1, (q.t - .3) / .3) && d < .3 + f * .13) { q.got[w.id] = 1; hit(g, w, q.s.dmg, q.s, q.slot, 'breath'); } } };

  const strike = (g, w) => { // the Editor crosses out an adjective; it goes back on the page, with its letters
    const T = g.towers.filter((t) => t && t.adjs.length && !t.s.unseen && hyp(g.slots[t.slot].x - w.x, g.slots[t.slot].v - w.v) < 4.2); if (!T.length) return false;
    const t = T.reduce((a, b) => b.adjs.length + g.rnd() * .5 > a.adjs.length ? b : a), a = t.adjs.pop(); a.very.forEach((v) => free(g, v)); free(g, a.id); refresh(g); g.struck++; g.ev.push({ e: 'strike', slot: t.slot, id: a.id, w: word(g, a.id).w }); return true;
  };
  const bite = (g, w) => { // it reached the ending
    w.out = 1; const n = Math.min(g.end, w.type === 'long' ? Math.max(1, Math.ceil(w.W.bite * w.hp / w.max)) : w.W.bite), got = []; const x = clamp(w.x, -3.6, 3.6);
    for (let k = 0; k < n; k++) { let b = -1, m = 1e9; for (let i = 0; i < LIVES; i++) if (!g.eaten.includes(i)) { const d = Math.abs(letterX(i) - x); if (d < m) { m = d; b = i; } } g.eaten.push(b); got.push(b); }
    g.end -= n; g.ev.push({ e: 'bite', id: w.id, type: w.type, got, x: w.x, v: w.v }); if (g.end <= 0 && g.phase !== 'lost') { g.phase = 'lost'; g.ev.push({ e: 'lost' }); }
  };
  const letterX = (i) => { const c = i < 7 ? i : i < 11 ? i + .8 : i + 1.6; return (c - 8.3) * .42; }; // the 16 letters along the spine

  const step = (g) => {
    g.t += DT; const dt = DT; if (g.phase !== 'wave') { return; } g.wt += dt;
    while (g.queue.length && g.queue[0].at <= g.wt) { const q = g.queue.shift(), w = spawn(g, q.type, q.path, -.2, q.carry); g.ev.push({ e: 'in', id: w.id, type: q.type }); }
    for (const w of g.worms) {
      if (w.dead) continue; w.slowT -= dt; if (w.burnT > 0) { w.burnT -= dt; w.hp -= w.burn * dt; if (w.hp <= 0) { pop(g, w, w.burnBy[0], 'burn', w.burnBy[1]); continue; } if (w.spread && g.rnd() < dt * 1.6) for (const z of g.worms) if (z !== w && !z.dead && !(z.burnT > 0) && hyp(z.x - w.x, z.v - w.v) < .7) { z.burn = w.burn; z.burnT = 3; z.burnBy = w.burnBy; z.spread = 1; break; } }
      if (w.W.heal) for (const z of g.worms) if (z !== w && !z.dead && z.hp < z.max && !z.W.boss && hyp(z.x - w.x, z.v - w.v) < 1.3) z.hp = Math.min(z.max, z.hp + w.W.heal * g.page.hp * g.lv.hp * dt);
      if (w.type === 'editor') { w.act -= dt; if (w.act <= 0) { w.act = strike(g, w) ? 4.6 : .8; } }
      if (w.kick) { w.s = Math.max(-.2, w.s + w.kick * dt); w.kick *= Math.pow(.012, dt); if (Math.abs(w.kick) < .02) w.kick = 0; }
      if (w.stop > 0) { w.stop -= dt; } else { const v = speed(g, w); w.s += v * dt; w.gait += v * dt * 7; }
      place(g, w); if (w.s >= (w.W.air ? g.trails[w.path].air : g.trails[w.path]).len) bite(g, w);
    }
    for (const q of g.ghosts) { q.t += dt; q.s -= .75 * dt; const T = g.trails[q.path], p = at(q.air ? T.air : T, q.s); q.x = p.x; q.v = p.v; for (const w of g.worms) if (!w.dead && !w.out && q.hp > 0 && hyp(w.x - q.x, w.v - q.v) < .42) { const d = Math.min(q.hp, 16 * g.page.hp * dt); q.hp -= d; w.hp -= d; if (g.rnd() < dt * 3) g.ev.push({ e: 'hurt', id: w.id, d: 2, how: 'ghost', x: w.x, v: w.v }); if (w.hp <= 0) pop(g, w, null, 'ghost'); } if (q.s < 0 || q.t > 9) q.hp = 0; }
    for (const t of g.towers) if (t) { if (t.s.lay) { t.lay = (t.lay || t.s.lay) - dt; if (t.lay <= 0) { t.lay = t.s.lay; g.letters++; g.ev.push({ e: 'lay', slot: t.slot }); } } t.heads.forEach((h, i) => { h.cd -= dt; if (h.cd <= 0) h.cd = ACT[t.s.kind](g, t, h, i) ? t.s.period * (.94 + g.rnd() * .12) : .12; }); }
    for (const q of g.shots) { q.t += dt; if (q.kind === 'breath') breathe(g, q); if (q.t >= q.fly) { LAND[q.kind](g, q); q.done = 1; } }
    g.shots = g.shots.filter((q) => !q.done); g.ghosts = g.ghosts.filter((q) => q.hp > 0); g.worms = g.worms.filter((w) => !w.dead && !w.out);
    if (g.phase === 'wave' && !g.queue.length && !g.worms.length) { g.wave++; g.shots = []; g.ghosts = []; if (g.wave >= g.waves) { g.phase = 'won'; g.ev.push({ e: 'won' }); } else { g.phase = 'plan'; const b = g.page.bonus || 0; g.letters += b; g.ev.push({ e: 'rest', n: g.wave, bonus: b }); } }
  };

  // ---- The story as the player left it: every adjective sits where it was put, and a/an follows
  const story = (g) => {
    const out = [], tower = {}; for (const t of g.towers) if (t) tower[t.id] = t;
    const push = (t, x) => { const p = out[out.length - 1]; if (/^ /.test(t) && (!p || / $/.test(p.t))) t = t.slice(1); if (t) out.push({ t, ...x }); };
    for (const k of g.toks) {
      if (k.t != null) push(k.t, {}); else if (k.k !== 'noun') { if (word(g, k.id).on < 0) push(k.w, { kind: k.k, id: k.id }); }
      else { const t = tower[k.id]; if (t) for (const a of inOrder(g, t)) { a.very.forEach((v) => push(word(g, v).w + ' ', { kind: 'very', moved: 1, slot: t.slot })); push(word(g, a.id).w + ' ', { kind: 'adj', moved: 1, slot: t.slot }); } push(t ? called(g, t) : k.w, { kind: 'noun', id: k.id, slot: t ? t.slot : -1 }); }
    }
    for (let i = 0; i < out.length - 1; i++) { const m = /(^|[\s“])([Aa])n? $/.exec(out[i].t); if (!m) continue; const n = out[i + 1], w = out.slice(i + 1).map((o) => o.t).join('').trimStart(), lone = n.moved && (isMany(n.t.trim()) || n.kind === 'very' && isMany((out[i + 2] || {}).t && out[i + 2].t.trim())); if (lone) { out[i].t = out[i].t.replace(/[Aa]n? $/, ''); if (m[2] === 'A') n.t = n.t[0].toUpperCase() + n.t.slice(1); } else out[i].t = out[i].t.replace(/([Aa])n? $/, (z, a) => a + (/^[aeiou]/i.test(w) ? 'n ' : ' ')); }
    return out.filter((o) => o.t);
  };
  const ending = (g) => { let i = 0; return [...ENDING].map((c) => c === ' ' ? ' ' : g.eaten.includes(i++) ? '\u00b7' : c.toLowerCase()).join(''); };
  const events = (g) => { const e = g.ev; g.ev = []; return e; };
  return { NOUNS, ADJS, WORMS, LEVELS, PHRASES, ENDING, LIVES, MAXADJ, DT, rng, trail, at, parse, make, word, statOf, why, put, back, move, phrase, called, plural, send, left, step, story, ending, events, about, letterX, refresh, inRange, spawn };
})();
if (typeof module !== 'undefined') module.exports = PACore;

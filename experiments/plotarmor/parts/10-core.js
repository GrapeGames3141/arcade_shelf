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
    // Part Two
    pirate: { kind: 'shot', range: 3.1, near: 1.0, period: 2.8, dmg: 17, splash: .5, fly: .6, loot: 3, say: 'Fires a cannon at worms a long way off. Keeps a letter from every third one.' },
    parrot: { kind: 'echo', range: 2.3, period: 3, dmg: 0, echo: .8, say: 'Copies whatever the nearest tower does, nearly as well.' },
    whale: { kind: 'gulp', range: 1.75, period: 6, dmg: 46, say: 'Swallows one worm whole, even a big one. Then it has to digest.' },
    baby: { kind: 'cry', range: 2.5, period: 1.7, dmg: 2.7, air: 1, say: 'Cries at everything at once.' },
    sheep: { kind: 'nap', range: 2.1, period: 2.7, dmg: 0, nap: 2.6, air: 1, say: 'Worms count it and nod off. The next hit on a sleeper counts triple, and wakes it.' },
    cow: { kind: 'leap', range: 2.3, period: 3, dmg: 6, hops: 3, fly: .42, air: 1, say: 'Jumps on a worm, then on the next one, then on the next one. Moths too.' },
    moon: { kind: 'glow', range: 1.95, period: 1.3, dmg: .9, slow: .36, air: 1, say: 'Not much gravity. Everything near it floats, and floating is slow.' },
    rocket: { kind: 'boom', range: 12, period: 6.6, dmg: 24, splash: 1, fly: 1.3, air: 1, say: 'Goes up. Comes down anywhere on the page, wherever the crowd is.' },
    dog: { kind: 'grab', range: 1.7, period: 1.4, dmg: 5.4, hold: 2.5, air: 1, say: 'Grabs a worm, shakes it, and will not let go. Snaps at bees too.' },
    teacher: { kind: 'mark', range: 2.3, period: 1.5, dmg: 9, mark: .5, air: 1, say: 'Marks worms wrong. Everything hurts a marked worm half as much again.' },
    ghost: { kind: 'scare', range: 1.75, period: 6.4, dmg: 3, flee: 1.5, air: 1, say: 'Says boo. Every worm nearby turns round and runs.' },
    candle: { kind: 'light', range: 1.75, period: 1.3, dmg: 1, burn: 5, spread: 1, air: 1, say: 'Sets fire to worms that come close, and fire spreads. Also, you can see by it.' },
    worm: { kind: 'read', range: 1.9, period: 8.5, dmg: 30, air: 1, say: 'Reads aloud. Now and then a worm goes home and tells the others. Bosses well up.' },
    librarian: { kind: 'hush', range: 2.3, period: 4.2, dmg: 15, hush: 1.5, air: 1, say: 'Says shh. Everything nearby stops, and regrets it.' },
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
    suspicious: { say: 'Sees farther, and hits harder.', up: (s, k) => { s.range *= 1 + .32 * k; s.dmg *= 1 + .75 * k; s.time *= 1 + .35 * k; s.keen = 1; } },
    invisible: { say: 'Its first hit on any worm is a surprise: triple damage.', up: (s, k) => { s.first += 2 * k; s.unseen = 1; } },
    two: many(2), three: many(3), seven: many(7),
    // Part Two
    lonely: { say: 'Twice as strong, as long as no other tower stands close by.', up: (s, k) => { s.alone += k; } },
    sleepy: { say: 'Now and then a worm it hits nods off. The next hit counts triple.', up: (s, k) => { s.doze += .3 * k; } },
    bouncy: { say: 'Its hits bounce on to the next worm.', up: (s, k) => { s.hop += k; } },
    sharp: { say: 'Goes straight through hard covers, and hits harder.', up: (s, k) => { s.pierce = 1; s.dmg *= 1 + .45 * k; } },
    dramatic: { say: 'Every fourth hit is a big scene: four times the damage.', up: (s, k) => { s.drama += k; } },
    brave: { say: 'Hits harder for every letter the worms have eaten. Never sulks.', up: (s, k) => { s.brave += k; } },
  };
  // The Thesaurus swaps an adjective for a weaker one. He doesn't do numbers.
  const SYN = { enormous: 'biggish', tiny: 'smallish', hot: 'tepid', flaming: 'lukewarm', icy: 'coolish', frozen: 'nippy', angry: 'cross', furious: 'miffed', golden: 'yellowish', loud: 'audible', polite: 'civil', hungry: 'peckish', haunted: 'drafty', suspicious: 'curious', invisible: 'pale', lonely: 'solo', sleepy: 'yawny', bouncy: 'springy', sharp: 'pointy', dramatic: 'theatrical', brave: 'plucky' };
  const VERY = { say: 'Doubles the adjective it lands on.' };
  const helper = (w) => ['king', 'grandmother', 'witch', 'sheep', 'moon', 'ghost', 'parrot'].includes(w); // can't squash anything alone
  const about = (w) => w === 'very' ? VERY.say : (NOUNS[w] || ADJS[w]).say;

  // ---- Real phrases do a little extra. Finding them is the joke. Each one can be made from the words of a single tale (test/rules.cjs checks).
  const PHRASES = {
    'hot hen': ['Now that’s breakfast. Burns harder.', (s) => { s.burn += 3; }], 'angry hen': ['Mad as a wet one. Bigger splats.', (s) => { s.splash *= 1.6; }], 'angry goose': ['As if there were any other kind. Honks harder.', (s) => { s.push *= 1.35; }],
    'three witch': ['Double, double. Teacups last longer.', (s) => { s.hex *= 1.35; }], 'loud cat': ['At four in the morning. Shoves harder.', (s) => { s.push += .5; }], 'golden goose': ['It lays a letter now and then.', (s) => { s.lay = 7; }],
    'haunted piano': ['It plays itself, so it falls twice as often.', (s) => { s.period *= .55; }], 'haunted grandmother': ['She’s fine. She has always been like this. Longer stories.', (s) => { s.tale *= 1.4; }], 'hungry cat': ['Suddenly it always feels like it.', (s) => { s.sure = 1; }],
    'suspicious cat': ['That’s just its face. Sees even farther.', (s) => { s.range *= 1.25; }], 'frozen dragon': ['Now it really has a cold. Freezes harder.', (s) => { s.slow = Math.max(s.slow, .75); }], 'invisible king': ['Everyone agrees his new clothes are marvelous. A longer reach.', (s) => { s.range *= 1.4; }],
    'flaming dragon': ['The usual kind. Burns harder.', (s) => { s.burn += 8; }], 'furious turnip': ['Nobody saw this coming, least of all the turnip. A longer reach.', (s) => { s.range *= 1.3; }],
    'lonely whale': ['It sings, and somebody far away sings back. A longer reach.', (s) => { s.range *= 1.4; }], 'loud parrot': ['It has opinions about the neighbors. Copies them better.', (s) => { s.dmg *= 1.35; }], 'tiny pirate': ['The hat is full size. Reloads faster.', (s) => { s.period *= .75; }],
    'loud baby': ['There is no other kind. Cries harder.', (s) => { s.dmg *= 1.5; }], 'loud piano': ['The neighbors have written a letter. Falls harder.', (s) => { s.dmg *= 1.35; }], 'sleepy sheep': ['It has started counting you. Worms sleep longer.', (s) => { s.nap *= 1.5; }],
    'bouncy cow': ['Milkshake. Two more jumps.', (s) => { s.hops += 2; }], 'golden moon': ['A harvest moon. Drops a letter now and then.', (s) => { s.lay = 8; }], 'tiny rocket': ['A firework. Smaller, prettier, and much more often.', (s) => { s.period *= .7; }],
    'hungry dog': ['It has never been fed in its life, it says. Swallows more.', (s) => { s.eat = Math.max(s.eat, .5); }], 'sharp teacher': ['She saw that. Marks hurt more.', (s) => { s.mark += .3; }], 'dramatic piano': ['A grand piano, then. Falls harder.', (s) => { s.dmg *= 1.4; }],
    'haunted ghost': ['A ghost with a ghost. Worms run farther.', (s) => { s.flee *= 1.4; }], 'tiny candle': ['A birthday candle. Make a wish. Burns brighter.', (s) => { s.burn += 5; }], 'dramatic cat': ['It was only a closed door. Swats more often.', (s) => { s.period *= .7; }],
    'brave knight': ['As advertised. Hits harder.', (s) => { s.dmg *= 1.35; }], 'brave worm': ['It has heard what the others say about it. Reads faster.', (s) => { s.period *= .75; }], 'furious librarian': ['It was a first edition. Hits harder.', (s) => { s.dmg *= 1.35; }],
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
    // Part Two
    sequel: { name: 'The Sequel', plural: 'sequels', hp: 15, v: .66, bite: 1, seg: 5, r: .2, mass: 1, again: .6, tip: 'Comes back after you finish it. It’s never as good the second time.' },
    print: { name: 'Fine Print', plural: 'fine print', hp: 3.4, v: .95, bite: 1, seg: 3, r: .115, mass: .4, tip: 'Small, and there’s a lot of it. Nobody reads it until it’s too late.' },
    hole: { name: 'Plot Hole', plural: 'plot holes', hp: 24, v: .6, bite: 2, seg: 5, r: .22, mass: 1.2, dive: 3.2, tip: 'Halfway through, it’s suddenly somewhere else. Nobody can explain it.' },
    bee: { name: 'Spelling Bee', plural: 'spelling bees', hp: 7, v: 1.05, bite: 1, air: 1, track: 1, mass: .4, tip: 'They fly along the line, tracing it. Every one of them carries a letter.' },
    writer: { name: 'Ghost Writer', plural: 'ghost writers', hp: 17, v: .62, bite: 1, seg: 5, r: .2, mass: 1, faint: 1, tip: 'You only see it up close, or by candlelight.' },
    spoiler: { name: 'Spoiler', plural: 'spoilers', hp: 14, v: 1.12, bite: 3, seg: 5, r: .18, mass: .8, tip: 'Runs ahead and gives away the ending. Eats 3 letters.' },
    thesaurus: { name: 'The Thesaurus', plural: 'The Thesaurus', hp: 260, v: .4, bite: 8, seg: 9, r: .36, mass: 8, boss: 1, tip: 'Extinct, defunct, no more. Swaps your adjectives for weaker ones.' },
    deadline: { name: 'The Deadline', plural: 'The Deadline', hp: 300, v: .42, bite: 10, seg: 10, r: .3, mass: 9, boss: 1, steady: 1, rush: .9, tip: 'Can’t be slowed, stopped, shoved or scared. Speeds up as it gets close.' },
    critic: { name: 'The Critic', plural: 'The Critic', hp: 400, v: .36, bite: 10, seg: 7, r: .4, mass: 9, boss: 1, tip: 'Reviews your towers. A bad review stops one for a while.' },
  };
  const LEVELS = { easy: { hp: .72, v: .92, start: 3 }, normal: { hp: 1, v: 1, start: 0 }, hard: { hp: 1.38, v: 1.06, start: 0 } };

  // ---- Paths: a smooth curve through the points, measured once
  // A third number on a point hides the stretch up to the next point (inside a house, under the floor). { sq, pts } walks square corners.
  const square = ({ sq, pts }) => { const P = [pts[0].slice(0, 2)], to = (b) => { const a = P[P.length - 1], n = Math.max(1, Math.ceil(hyp(b[0] - a[0], b[1] - a[1]) / .3)); for (let i = 1; i <= n; i++) P.push([a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]); }; for (let i = 1; i < pts.length - 1; i++) { const [a, b, c] = [pts[i - 1], pts[i], pts[i + 1]], u = hyp(a[0] - b[0], a[1] - b[1]), w = hyp(c[0] - b[0], c[1] - b[1]), p = [b[0] + (a[0] - b[0]) / u * sq, b[1] + (a[1] - b[1]) / u * sq], q = [b[0] + (c[0] - b[0]) / w * sq, b[1] + (c[1] - b[1]) / w * sq]; to(p); for (let k = 1; k <= 6; k++) { const t = k / 6, m = 1 - t; P.push([m * m * p[0] + 2 * m * t * b[0] + t * t * q[0], m * m * p[1] + 2 * m * t * b[1] + t * t * q[1]]); } } to(pts[pts.length - 1]); const L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + hyp(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); return { P, L, len: L[L.length - 1], hid: [], sq: 1 }; };
  const trail = (pts) => {
    if (pts.sq) return square(pts); const P = [], H = []; const q = [pts[0], ...pts, pts[pts.length - 1]];
    for (let i = 1; i < q.length - 2; i++) if (q[i][2]) { const e = H[H.length - 1]; if (e && e[1] === (i - 1) * 14) e[1] = i * 14; else H.push([(i - 1) * 14, i * 14]); }
    for (let i = 1; i < q.length - 2; i++) for (let j = 0; j < 14; j++) { const t = j / 14, a = q[i - 1], b = q[i], c = q[i + 1], d = q[i + 2], f = (k) => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t); P.push([f(0), f(1)]); }
    P.push(pts[pts.length - 1].slice(0, 2)); const L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + hyp(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    return { P, L, len: L[L.length - 1], hid: H.map(([a, b]) => [L[a], L[b]]) };
  };
  const at = (T, s) => { // position and direction at distance s; runs straight on past both ends
    const { P, L } = T; let lo = 0, hi = L.length - 1; if (s <= 0) hi = 1; else if (s >= T.len) lo = hi - 1; else while (hi - lo > 1) { const m = (lo + hi) >> 1; if (L[m] <= s) lo = m; else hi = m; }
    const d = L[hi] - L[lo] || 1, t = (s - L[lo]) / d, a = P[lo], b = P[hi]; return { x: a[0] + (b[0] - a[0]) * t, v: a[1] + (b[1] - a[1]) * t, dx: (b[0] - a[0]) / d, dv: (b[1] - a[1]) / d };
  };

  // ---- Story text: [noun] (adjective) {very}
  const parse = (txt) => { const out = [], re = /\[(\w+)\]|\((\w+)\)|\{(\w+)\}/g; let i = 0, m, id = 0; while ((m = re.exec(txt))) { if (m.index > i) out.push({ t: txt.slice(i, m.index) }); out.push({ id: id++, w: m[1] || m[2] || m[3], k: m[1] ? 'noun' : m[2] ? 'adj' : 'very' }); i = re.lastIndex; } if (i < txt.length) out.push({ t: txt.slice(i) }); return out; };

  const make = (page, o = {}) => {
    const lv = LEVELS[o.level || 'normal'], toks = parse(page.text);
    const g = { page, level: o.level || 'normal', lv, toks, words: toks.filter((t) => t.w).map((t) => ({ id: t.id, w: t.w, k: t.k, cost: t.w.length, on: -1 })), trails: page.paths.map(trail), slots: page.slots.map((s, i) => ({ i, x: s[0], v: s[1], up: s[2] || 0 })), towers: page.slots.map(() => null), letters: page.start + lv.start, end: LIVES, eaten: [], wave: 0, waves: page.waves.length, phase: 'plan', t: 0, wt: 0, queue: [], worms: [], shots: [], ghosts: [], ev: [], uid: 1, rnd: rng(o.seed || 7), pops: 0, spent: 0, found: {}, struck: 0, friends: [], reviews: 0, tries: 0 };
    g.trails.forEach((T, i) => { T.hole = !!(page.holes && page.holes.includes(i)); T.air = trail([[T.P[0][0], T.P[0][1]], [T.P[0][0] * .55 + T.P[T.P.length - 1][0] * .45, T.P[0][1] * .5 + .5], T.P[T.P.length - 1]]); });
    return g;
  };
  const lane = (g, w) => { const T = g.trails[w.path]; return w.W.air && !w.W.track ? T.air : T; }; // moths fly straight, bees follow the trail
  const word = (g, id) => g.words[id];

  // ---- Numbers for one tower, with everything it and any king beside it has been called
  const own = (g, t) => t.adjs.map((a) => [word(g, a.id).w, 1 + a.very.length, a.weak]);
  const near = (g, t, u, r) => hyp(g.slots[t.slot].x - g.slots[u.slot].x, g.slots[t.slot].v - g.slots[u.slot].v) <= r;
  const statOf = (g, t, noKing) => {
    let N = NOUNS[t.w], as = ''; if (N.echo) { let b = null, m = N.range * (g.slots[t.slot].up ? 1.22 : 1); for (const u of g.towers) if (u && u !== t && u.w !== 'king' && !NOUNS[u.w].echo) { const d = hyp(g.slots[t.slot].x - g.slots[u.slot].x, g.slots[t.slot].v - g.slots[u.slot].v); if (d <= m) { m = d; b = u; } } if (b) { as = b.w; const M = NOUNS[b.w], e = N.echo; N = { ...M, dmg: M.dmg * e, hex: (M.hex || 0) * e, tale: (M.tale || 0) * e, nap: (M.nap || 0) * e, hold: (M.hold || 0) * e, flee: (M.flee || 0) * e, hush: (M.hush || 0) * e, mark: (M.mark || 0) * e, period: M.period * (M.dmg > 0 ? 1 : 1 / e) }; } }
    const s = { kind: as || !N.echo ? N.kind : 'aura', as, near: N.near || 0, loot: N.loot || 0, hops: N.hops || 0, nap: N.nap || 0, hold: N.hold || 0, mark: N.mark || 0, flee: N.flee || 0, hush: N.hush || 0, doze: 0, hop: 0, pierce: 0, drama: 0, alone: 0, brave: 0, keen: 0, range: N.range, period: N.period, dmg: N.dmg, splash: N.splash || 0, fly: N.fly || 0, air: N.air || 0, push: N.push || 0, time: 1, hex: N.hex || 0, tale: N.tale || 0, burn: N.burn || 0, spread: N.spread || 0, slow: N.slow || 0, thank: 0, eat: 0, ghost: 0, gold: 0, first: 0, unseen: 0, sure: 0, lay: 0, n: 1, size: 1, names: [], gifts: [] };
    const say = (list, gift) => { for (const [w, k0, weak] of list) { const k = Math.min(4, (k0 > 1 ? Math.pow(2, k0 - 1) : 1) * (N.twice ? 2 : 1)) * (weak ? .35 : 1); ADJS[w].up(s, k); if (!weak) (gift ? s.gifts : s.names).push(w); } };
    say(own(g, t)); if (g.slots[t.slot].up) s.range *= 1.22;
    for (const w of s.names) { const p = w + ' ' + t.w; if (PHRASES[p]) { PHRASES[p][1](s); s.phrase = p; } }
    if (!noKing && t.w !== 'king') for (const u of g.towers) if (u && u.w === 'king' && u !== t && near(g, t, u, statOf(g, u, 1).range)) say(own(g, u), 1);
    if (s.alone) { s.solo = !g.towers.some((u) => u && u !== t && near(g, t, u, 1.9)); if (s.solo) { s.dmg *= 1 + .6 * s.alone; s.time *= 1 + .3 * s.alone; s.period *= Math.pow(.78, s.alone); } }
    if (s.brave) s.dmg *= 1 + s.brave * (.3 + .07 * (LIVES - g.end)); if (s.kind === 'leap') { s.hops += Math.round(s.hop * 1.5); s.hop = 0; }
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
  const PLURAL = { goose: 'geese', witch: 'witches', baby: 'babies', sheep: 'sheep' }, plural = (w) => PLURAL[w] || w + 's', isMany = (w) => w === 'two' || w === 'three' || w === 'seven';
  const inOrder = (g, t) => [...t.adjs.filter((a) => isMany(word(g, a.id).w)), ...t.adjs.filter((a) => !isMany(word(g, a.id).w))]; // "seven flaming hens", never "flaming seven hen"
  const called = (g, t) => t.adjs.some((a) => isMany(word(g, a.id).w)) ? plural(t.w) : t.w;
  const nameOf = (g, a) => a.weak ? SYN[word(g, a.id).w] : word(g, a.id).w;
  const phrase = (g, t) => [...inOrder(g, t).flatMap((a) => [...a.very.map((v) => word(g, v).w), nameOf(g, a)]), called(g, t)].join(' ');

  // Losing: the page as it stood before the wave, 3 letters more, and worms still full from last time. Every turn back makes the same wave softer, so no build is ever a dead end.
  const SOFT = [1, .86, .72, .58, .45, .34, .25, .18, .13, .1], full = (g) => Math.min(SOFT.length - 1, Math.max(0, g.tries - (g.level === 'hard' ? 1 : 0)));
  const keep = (g) => ({ letters: g.letters, words: g.words.map((w) => w.on), towers: g.towers.map((t) => t && { w: t.w, id: t.id, adjs: t.adjs.map((a) => ({ id: a.id, very: a.very.slice() })), face: t.face }), eaten: g.eaten.slice(), end: g.end, wave: g.wave, found: { ...g.found }, spent: g.spent, tries: g.tries });
  const restore = (g, s) => { g.letters = s.letters; g.spent = s.spent; g.words.forEach((w, i) => { w.on = s.words[i]; }); g.towers = s.towers.map((t, i) => t && { ...t, adjs: t.adjs.map((a) => ({ id: a.id, very: a.very.slice() })), slot: i, heads: [], born: 0 }); g.eaten = s.eaten.slice(); g.end = s.end; g.wave = s.wave; g.found = { ...s.found }; g.tries = s.tries; g.phase = 'plan'; refresh(g); g.ev = []; return g; };
  const rewind = (s) => { s.end = Math.max(s.end, 8); while (s.eaten.length > LIVES - s.end) s.eaten.shift(); s.letters += 3; s.tries++; return s; };
  const send = (g) => {
    if (g.phase !== 'plan') return false; g.phase = 'wave'; g.wt = 0; g.queue = [];
    for (const [type, n, gap, wait, carry, path] of g.page.waves[g.wave]) for (let i = 0; i < n; i++) g.queue.push({ type, at: (wait || 0) + i * gap, carry: carry && Math.floor((i + 1) * carry / n) > Math.floor(i * carry / n) ? Math.max(1, Math.floor((i + 1) * carry / n) - Math.floor(i * carry / n)) : 0, path: path === 'alt' ? i % g.trails.length : path || 0 });
    g.queue.sort((a, b) => a.at - b.at); g.ev.push({ e: 'wave', n: g.wave }); return true;
  };
  const left = (g) => g.queue.length + g.worms.length;
  const spawn = (g, type, path, s, carry, scale = 1) => { const W = WORMS[type], hp = W.hp * g.page.hp * (1 + (g.page.grow || .06) * g.wave) * g.lv.hp * scale * SOFT[full(g)], w = { id: g.uid++, type, W, path, s, hp, max: hp, carry, slow: 0, slowT: 0, burn: 0, burnT: 0, stop: 0, why: '', kick: 0, seen: {}, thankT: 0, heard: 0, x: 0, v: 0, dx: 0, dv: 1, gait: g.rnd() * 6, cut: 0, act: 1.6 }; g.worms.push(w); place(g, w); return w; };
  const place = (g, w) => { const T = g.trails[w.path], p = at(lane(g, w), w.s); w.x = p.x; w.v = p.v; w.dx = p.dx; w.dv = p.dv; if (T.hid.length && !w.W.air) w.hid = T.hid.some(([a, b]) => w.s > a && w.s < b); };

  const pop = (g, w, s, how, slot) => {
    if (w.dead) return; w.dead = 1; g.pops++; let n = w.carry; if (s && s.gold) { n += Math.min(3, Math.floor(s.gold)) * (g.rnd() < .5 || w.W.boss ? 1 : 0); }
    if (s && s.loot && g.towers[slot]) { const t = g.towers[slot]; t.loot = (t.loot || 0) + 1; if (t.loot >= s.loot) { t.loot = 0; n++; } }
    if (n) { g.letters += n; } g.ev.push({ e: 'pop', id: w.id, type: w.type, x: w.x, v: w.v, n, how, slot, air: w.W.air });
    if (w.W.split && how !== 'swat' && how !== 'eat') for (let i = 0; i < w.W.split; i++) { const k = spawn(g, 'dustlet', w.path, Math.max(0, w.s - .15 + i * .22), 0); k.kick = -.4 + i * .3; }
    if (w.W.again && !w.second && how !== 'swat' && how !== 'eat') { const k = spawn(g, w.type, w.path, w.s, 0, w.W.again); k.second = 1; k.stop = .9; k.why = 'rise'; g.ev.push({ e: 'again', id: k.id, x: w.x, v: w.v }); }
    if (w.type === 'thesaurus') { let any = 0; for (const t of g.towers) if (t) for (const a of t.adjs) if (a.weak) { a.weak = 0; any = 1; } if (any) { refresh(g); g.ev.push({ e: 'restore' }); } }
    if (s && s.ghost && !w.W.boss) g.ghosts.push({ id: g.uid++, path: w.path, s: w.s, air: w.W.air && !w.W.track, hp: w.max * Math.min(1.5, s.ghost), t: 0, type: w.type, x: w.x, v: w.v });
  };
  const halt = (g, w, sec, why) => { if (w.W.steady) { g.ev.push({ e: 'nope', id: w.id, x: w.x, v: w.v }); return false; } if (w.W.boss) { if (g.t < (w.haltT || 0)) return false; w.haltT = g.t + sec + 1.6; } w.stop = sec; w.why = why; return true; }; // every stop wears off, so nothing can hold a wave still for ever
  const dive = (g, w) => { w.jumped = 1; w.under = .85; w.stop = 0; g.ev.push({ e: 'dive', id: w.id, x: w.x, v: w.v }); };
  const hit = (g, w, dmg, s, slot, how) => {
    if (w.dead || w.out || w.under > 0) return; let d = dmg; if (s.first && !w.seen[slot]) { d *= 1 + s.first; w.seen[slot] = 1; g.ev.push({ e: 'boo', x: w.x, v: w.v }); }
    if (w.why === 'cup' && w.stop > 0) d *= 2; if (w.why === 'nap' && w.stop > 0 && d > 1.5) { d *= 3; w.stop = 0; w.napT = g.t + 1.4; g.ev.push({ e: 'wake', id: w.id, x: w.x, v: w.v }); } if (w.markT > 0) d *= 1 + w.mark; if (w.W.armor && d > 0 && !s.pierce) { const was = d; d = Math.max(d * .2, d - w.W.armor * g.lv.hp); if (d < was * .4) g.ev.push({ e: 'tink', id: w.id, x: w.x, v: w.v }); }
    w.hp -= d; if (d > 0) g.ev.push({ e: 'hurt', id: w.id, d, how, x: w.x, v: w.v });
    if (s.burn) { w.burn = Math.max(w.burn, s.burn * (w.W.armor ? 1.6 : 1)); w.burnT = 3; w.burnBy = [s, slot]; w.spread = s.spread; }
    if (s.slow && !w.W.steady) { w.slow = Math.max(w.slowT > 0 ? w.slow : 0, s.slow * (w.W.boss ? .6 : 1)); w.slowT = 2; }
    if (s.push) shove(g, w, s.push);
    if (s.thank && g.t > w.thankT && w.stop <= 0 && !w.W.steady) { w.stop = s.thank * (w.W.boss ? .5 : 1); w.why = 'thanks'; w.thankT = g.t + s.thank + 1.6; g.ev.push({ e: 'thanks', id: w.id }); }
    if (w.hp <= 0) pop(g, w, s, how, slot); else if (s.eat && w.hp < w.max * s.eat && !w.W.boss) { g.ev.push({ e: 'gulp', slot, id: w.id }); pop(g, w, s, 'eat', slot); }
    else { if (s.doze && w.stop <= 0 && g.t > (w.napT || 0) && !w.W.steady && g.rnd() < s.doze) { w.stop = 1.8 * (w.W.boss ? .4 : 1); w.why = 'nap'; w.napT = g.t + 4; } if (w.W.dive && !w.jumped && w.hp < w.max * .5) dive(g, w); }
    if (s.hop && how !== 'hop') { const t = g.towers[slot]; if (t && g.t > (t.hopT || 0)) { t.hopT = g.t + .2; g.shots.push({ kind: 'hop', slot, t: 0, fly: .17, x: w.x, v: w.v, air: w.W.air, dmg: Math.max(1, dmg * .65), left: Math.max(1, Math.round(s.hop)), s: { ...s, hop: 0, first: 0 }, got: { [w.id]: 1 } }); } }
  };
  const shove = (g, w, d) => { if (w.W.steady) return; w.kick -= d / w.W.mass * 2.6 * (g.t < (w.shoved || 0) ? .55 : 1); w.shoved = g.t + 1.5; };
  const there = (w) => !w.dead && !w.out && !(w.under > 0) && !w.hid;
  const inRange = (g, t, w, r) => { if (!there(w) || !(w.s > .1)) return false; const d = hyp(w.x - g.slots[t.slot].x, w.v - g.slots[t.slot].v); return d <= (r || t.s.range) && !(d < t.s.near) && (!w.W.faint || w.litT > 0 || !!t.s.keen || d <= 1.25); };
  const front = (g, t, ok) => g.worms.filter((w) => inRange(g, t, w) && (t.s.air || !w.W.air) && (!ok || ok(w))).sort((a, b) => b.s / lane(g, b).len - a.s / lane(g, a).len);
  const first = (g, t, ok) => { let b = null, m = -1; for (const w of g.worms) if (inRange(g, t, w) && (t.s.air || !w.W.air) && (!ok || ok(w))) { const p = w.s / lane(g, w).len; if (p > m) { m = p; b = w; } } return b; };
  const ahead = (g, w, dt) => at(lane(g, w), w.s + (w.stop > 0 ? 0 : speed(g, w)) * dt);
  const speed = (g, w) => w.W.v * g.lv.v * (g.page.v || 1) * (w.slowT > 0 ? 1 - w.slow : 1) * (w.W.rush ? 1 + w.W.rush * clamp(w.s / g.trails[w.path].len, 0, 1) : 1);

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
    // Part Two
    shot(g, t, h, i) { const w = first(g, t); if (!w) return 0; const p = ahead(g, w, t.s.fly); g.shots.push({ kind: 'ball', slot: t.slot, i, t: 0, fly: t.s.fly, x: p.x, v: p.v, s: t.s }); g.ev.push({ e: 'act', slot: t.slot, i, x: p.x, v: p.v, fly: t.s.fly }); return 1; },
    gulp(g, t, h, i) { const L = front(g, t); if (!L.length) return 0; g.ev.push({ e: 'act', slot: t.slot, i, x: L[0].x, v: L[0].v, id: L[0].id }); for (const w of L.slice(0, Math.max(1, Math.round(t.s.dmg / 46 * .8 + .2)))) { hit(g, w, w.W.boss ? t.s.dmg * g.page.hp : .01, t.s, t.slot, 'gulp'); if (!w.W.boss && !w.dead) pop(g, w, t.s, 'eat', t.slot); } return 1; },
    cry(g, t, h, i) { return all(g, t, i, 'cry'); },
    glow(g, t, h, i) { return all(g, t, i, 'glow'); },
    nap(g, t, h, i) { const L = front(g, t, (w) => w.stop <= 0 && g.t > (w.napT || 0) && !w.W.steady); if (!L.length) return 0; g.ev.push({ e: 'act', slot: t.slot, i, x: L[0].x, v: L[0].v, id: L[0].id }); for (const w of L.slice(0, Math.max(1, Math.round(t.s.time * .9)))) { const sec = t.s.nap * Math.min(2, t.s.time) * (w.W.boss ? .4 : 1); if (halt(g, w, sec, 'nap')) w.napT = g.t + sec + 2.4; hit(g, w, .01, t.s, t.slot, 'count'); } return 1; },
    leap(g, t, h, i) { const w = first(g, t); if (!w) return 0; const p = ahead(g, w, t.s.fly); g.ev.push({ e: 'act', slot: t.slot, i, x: p.x, v: p.v, fly: t.s.fly, air: w.W.air }); g.shots.push({ kind: 'stomp', slot: t.slot, i, t: 0, fly: t.s.fly, id: w.id, x: p.x, v: p.v, s: t.s, left: t.s.hops, got: {} }); return 1 + t.s.hops * .4; },
    boom(g, t, h, i) { let b = null, m = 0; for (const w of g.worms) if (inRange(g, t, w)) { const p = ahead(g, w, t.s.fly); let k = 0; for (const q of g.worms) if (there(q)) { const z = ahead(g, q, t.s.fly); if (hyp(z.x - p.x, z.v - p.v) < t.s.splash) k += Math.min(q.hp, t.s.dmg); } if (k > m) { m = k; b = p; } } if (!b) return 0; g.shots.push({ kind: 'blast', slot: t.slot, i, t: 0, fly: t.s.fly, x: b.x, v: b.v, s: t.s }); g.ev.push({ e: 'act', slot: t.slot, i, x: b.x, v: b.v, fly: t.s.fly }); return 1; },
    grab(g, t, h, i) { const w = first(g, t, (q) => !(q.stop > 0 && q.why === 'held')); if (!w) return 0; const sec = t.s.hold * Math.min(2, t.s.time); halt(g, w, w.W.boss ? sec * .3 : sec, 'held'); g.ev.push({ e: 'act', slot: t.slot, i, x: w.x, v: w.v, id: w.id, sec }); g.shots.push({ kind: 'gnaw', slot: t.slot, i, t: 0, fly: sec, next: .15, id: w.id, x: w.x, v: w.v, s: t.s }); return 1 + sec; },
    mark(g, t, h, i) { const w = first(g, t, (q) => !(q.markT > 1)) || first(g, t); if (!w) return 0; w.mark = Math.max(w.markT > 0 ? w.mark : 0, t.s.mark); w.markT = 5 * Math.min(2, t.s.time); g.ev.push({ e: 'act', slot: t.slot, i, x: w.x, v: w.v, id: w.id }); hit(g, w, t.s.dmg, t.s, t.slot, 'mark'); return 1; },
    scare(g, t, h, i) { const L = front(g, t, (w) => !w.W.steady && g.t > (w.scareT || 0)); if (!L.length) return 0; g.ev.push({ e: 'act', slot: t.slot, i, r: t.s.range }); for (const w of L) { w.flee = t.s.flee * Math.min(2, t.s.time) * (w.W.boss ? .4 : 1) * Math.pow(.75, w.scares || 0); w.scares = (w.scares || 0) + 1; w.scareT = g.t + w.flee + 2.5; w.stop = 0; hit(g, w, t.s.dmg, t.s, t.slot, 'scare'); } return 1; },
    light(g, t, h, i) { const w = first(g, t, (q) => !(q.burnT > .6)); if (!w) return 0; g.ev.push({ e: 'act', slot: t.slot, i, x: w.x, v: w.v, id: w.id }); hit(g, w, t.s.dmg, t.s, t.slot, 'light'); return 1; },
    read(g, t, h, i) { const L = front(g, t); if (!L.length) return 0; g.ev.push({ e: 'act', slot: t.slot, i, x: L[0].x, v: L[0].v, id: L[0].id }); for (const w of L.slice(0, Math.max(1, Math.round(t.s.time * .8)))) { if (w.W.boss) { halt(g, w, .5, 'told'); g.ev.push({ e: 'tears', id: w.id, type: w.type, x: w.x, v: w.v }); hit(g, w, t.s.dmg, t.s, t.slot, 'read'); continue; } const n = w.carry + (t.s.gold && g.rnd() < .5 ? 1 : 0); w.out = 1; g.pops++; g.letters += n; g.friends.push({ id: w.id, type: w.type, path: w.path, air: w.W.air && !w.W.track, s: w.s, x: w.x, v: w.v, told: {} }); g.ev.push({ e: 'home', id: w.id, type: w.type, x: w.x, v: w.v, n, slot: t.slot }); } return 1; },
    hush(g, t, h, i) { const L = front(g, t); if (!L.length) return 0; g.ev.push({ e: 'act', slot: t.slot, i, r: t.s.range }); for (const w of L) { if (!w.W.steady && w.why !== 'nap' && g.t > (w.hushT || 0)) { const sec = t.s.hush * Math.min(2, t.s.time) * (w.W.boss ? .4 : 1); halt(g, w, sec, 'hush'); w.hushT = g.t + sec + 1.4; } hit(g, w, t.s.dmg, t.s, t.slot, 'stamp'); } return 1; },
  };
  const all = (g, t, i, how) => { const L = front(g, t); if (!L.length) return 0; g.ev.push({ e: 'act', slot: t.slot, i, r: t.s.range }); for (const w of L) hit(g, w, t.s.dmg, t.s, t.slot, how); return 1; };
  // "dramatic": every fourth turn the tower acts with a bigger set of numbers
  const act = (g, t, h, i) => { if (!t.s.drama) return ACT[t.s.kind](g, t, h, i); const s = t.s, big = (h.turn || 0) % 4 === 3; if (big) t.s = { ...s, dmg: s.dmg * (1 + 3 * s.drama), time: s.time * (1 + .6 * s.drama), burn: s.burn * 2, splash: s.splash * 1.3 }; const r = ACT[s.kind](g, t, h, i); t.s = s; if (r) { h.turn = (h.turn || 0) + 1; if (big) g.ev.push({ e: 'drama', slot: t.slot, i }); } return r; };
  const LAND = {
    egg(g, q) { g.ev.push({ e: 'splat', x: q.x, v: q.v, r: q.s.splash, air: q.air, slot: q.slot }); for (const w of g.worms.slice()) if (!!w.W.air === !!q.air && hyp(w.x - q.x, w.v - q.v) <= q.s.splash + (w.W.r || .2)) hit(g, w, q.s.dmg, q.s, q.slot, 'egg'); },
    whack(g, q) { const w = g.worms.find((z) => z.id === q.id), x = w ? w.x : q.x, v = w ? w.v : q.v; g.ev.push({ e: 'clang', x, v, slot: q.slot }); for (const z of g.worms.slice()) if (!z.W.air && hyp(z.x - x, z.v - v) <= q.s.splash) hit(g, z, z === w ? q.s.dmg : q.s.dmg * .6, q.s, q.slot, 'whack'); },
    thump(g, q) { const t = g.towers[q.slot], S = g.slots[q.slot]; g.ev.push({ e: 'thump', x: S.x, v: S.v, r: q.s.range, slot: q.slot }); if (t) for (const z of g.worms.slice()) if (!z.W.air && inRange(g, t, z)) hit(g, z, q.s.dmg, q.s, q.slot, 'thump'); },
    piano(g, q) { g.ev.push({ e: 'crash', x: q.x, v: q.v, r: q.s.splash, slot: q.slot, i: q.i }); for (const z of g.worms.slice()) if (!z.W.air && hyp(z.x - q.x, z.v - q.v) <= q.s.splash + .1) hit(g, z, q.s.dmg, q.s, q.slot, 'crash'); },
    breath() { },
    ball(g, q) { g.ev.push({ e: 'boom', x: q.x, v: q.v, r: q.s.splash, slot: q.slot }); for (const w of g.worms.slice()) if (!w.W.air && there(w) && hyp(w.x - q.x, w.v - q.v) <= q.s.splash + (w.W.r || .2)) hit(g, w, q.s.dmg, q.s, q.slot, 'ball'); },
    blast(g, q) { g.ev.push({ e: 'blast', x: q.x, v: q.v, r: q.s.splash, slot: q.slot, i: q.i }); for (const w of g.worms.slice()) if (there(w) && hyp(w.x - q.x, w.v - q.v) <= q.s.splash + .1) hit(g, w, q.s.dmg, q.s, q.slot, 'blast'); },
    stomp(g, q) { const w = g.worms.find((z) => z.id === q.id && there(z)), x = w ? w.x : q.x, v = w ? w.v : q.v; let next = null, m = 1.7; for (const z of g.worms.slice()) if ((q.s.air || !z.W.air) && there(z) && hyp(z.x - x, z.v - v) <= .5) { q.got[z.id] = 1; hit(g, z, q.s.dmg, q.s, q.slot, 'stomp'); } if (q.left > 1) for (const z of g.worms) if ((q.s.air || !z.W.air) && there(z) && !q.got[z.id]) { const d = hyp(z.x - x, z.v - v); if (d < m) { m = d; next = z; } } const fly = .36, p = next ? ahead(g, next, fly) : null; if (p) g.shots.push({ ...q, t: 0, fly, id: next.id, x: p.x, v: p.v, left: q.left - 1 }); g.ev.push({ e: 'stomp', slot: q.slot, i: q.i, x, v, to: p ? [p.x, p.v] : null, air: w && w.W.air, next: next && next.W.air, fly }); },
    gnaw() { },
    hop(g, q) { let b = null, m = 1.5; for (const z of g.worms) if (there(z) && !!z.W.air === !!q.air && !q.got[z.id]) { const d = hyp(z.x - q.x, z.v - q.v); if (d < m) { m = d; b = z; } } if (!b) return; const { x, v } = b; g.ev.push({ e: 'hop', x0: q.x, v0: q.v, x, v, slot: q.slot }); q.got[b.id] = 1; hit(g, b, q.dmg, q.s, q.slot, 'hop'); if (q.left > 1) g.shots.push({ ...q, t: 0, x, v, dmg: q.dmg * .85, left: q.left - 1 }); },
  };
  const gnaw = (g, q) => { const w = g.worms.find((z) => z.id === q.id && there(z)); if (!w) { const t = g.towers[q.slot]; if (t && t.heads[q.i]) t.heads[q.i].cd = Math.min(t.heads[q.i].cd, t.s.period * .5); g.ev.push({ e: 'drop', slot: q.slot, i: q.i }); q.t = q.fly; return; } q.x = w.x; q.v = w.v; if (q.t >= q.next) { q.next += .6; hit(g, w, q.s.dmg, q.s, q.slot, 'bite'); } };
  const walkHome = (g, dt) => { for (const q of g.friends) { q.s -= 1.5 * dt; const p = at(q.air ? g.trails[q.path].air : g.trails[q.path], q.s); q.x = p.x; q.v = p.v; q.hid = g.trails[q.path].hid.some(([a, b]) => q.s > a && q.s < b); if (g.phase === 'wave') for (const w of g.worms) if (there(w) && !w.W.air && !w.W.steady && !q.told[w.id] && hyp(w.x - q.x, w.v - q.v) < .45) { q.told[w.id] = 1; halt(g, w, w.W.boss ? .4 : 1.1, 'told'); g.ev.push({ e: 'told', id: w.id, x: w.x, v: w.v }); } } g.friends = g.friends.filter((q) => q.s > -.1); };
  const breathe = (g, q) => { const S = g.slots[q.slot], tw = g.worms.find((w) => w.id === q.id); if (tw) { q.x += (tw.x - q.x) * .2; q.v += (tw.v - q.v) * .2; } if (q.t < .3) return; const a = Math.atan2(q.v - S.v, q.x - S.x), c = Math.cos(a), n = Math.sin(a), R = q.s.range * 1.08; for (const w of g.worms.slice()) { if (q.got[w.id] || w.dead || w.out) continue; const x = w.x - S.x, v = w.v - S.v, f = x * c + v * n, d = Math.abs(-x * n + v * c); if (f > 0 && f < R * Math.min(1, (q.t - .3) / .3) && d < .3 + f * .13) { q.got[w.id] = 1; hit(g, w, q.s.dmg, q.s, q.slot, 'breath'); } } };

  const strike = (g, w) => { // the Editor crosses out an adjective; it goes back on the page, with its letters
    const T = g.towers.filter((t) => t && t.adjs.length && !t.s.unseen && hyp(g.slots[t.slot].x - w.x, g.slots[t.slot].v - w.v) < 4.2); if (!T.length) return false;
    const t = T.reduce((a, b) => b.adjs.length + g.rnd() * .5 > a.adjs.length ? b : a), a = t.adjs.pop(); a.very.forEach((v) => free(g, v)); free(g, a.id); refresh(g); g.struck++; g.ev.push({ e: 'strike', slot: t.slot, id: a.id, w: word(g, a.id).w }); return true;
  };
  const swap = (g, w) => { // the Thesaurus finds a weaker word for something
    const T = []; for (const t of g.towers) if (t && !t.s.unseen && hyp(g.slots[t.slot].x - w.x, g.slots[t.slot].v - w.v) < 4.4) for (const a of t.adjs) if (!a.weak && SYN[word(g, a.id).w]) T.push([t, a]); if (!T.length) return false;
    const [t, a] = T[Math.floor(g.rnd() * T.length)]; a.weak = 1; refresh(g); g.ev.push({ e: 'swap', slot: t.slot, id: a.id, w: word(g, a.id).w, to: SYN[word(g, a.id).w] }); return true;
  };
  const review = (g, w) => { // the Critic doesn't care for a tower, and it takes this personally
    const T = g.towers.filter((t) => t && !t.s.unseen && !t.s.brave && !(t.sulk > 0) && t.w !== 'king' && hyp(g.slots[t.slot].x - w.x, g.slots[t.slot].v - w.v) < 4.4); if (!T.length) return false;
    const t = T[Math.floor(g.rnd() * T.length)]; t.sulk = 4; g.reviews++; g.ev.push({ e: 'review', slot: t.slot, n: g.reviews }); return true;
  };
  const TRICK = { critic: [review, 3.6], thesaurus: [swap, 3.4] };
  const bite = (g, w) => { // it reached the ending
    w.out = 1; const n = Math.min(g.end, w.type === 'long' ? Math.max(1, Math.ceil(w.W.bite * w.hp / w.max)) : w.W.bite), got = []; const x = clamp(w.x, -3.6, 3.6);
    for (let k = 0; k < n; k++) { let b = -1, m = 1e9; for (let i = 0; i < LIVES; i++) if (!g.eaten.includes(i)) { const d = Math.abs(letterX(i) - x); if (d < m) { m = d; b = i; } } g.eaten.push(b); got.push(b); }
    g.end -= n; if (g.towers.some((t) => t && t.s.brave)) refresh(g); g.ev.push({ e: 'bite', id: w.id, type: w.type, got, x: w.x, v: w.v }); if (g.end <= 0 && g.phase !== 'lost') { g.phase = 'lost'; g.ev.push({ e: 'lost' }); }
  };
  const letterX = (i) => { const c = i < 7 ? i : i < 11 ? i + .8 : i + 1.6; return (c - 8.3) * .42; }; // the 16 letters along the spine

  const step = (g) => {
    g.t += DT; const dt = DT; if (g.friends.length) walkHome(g, dt); if (g.phase !== 'wave') { return; } g.wt += dt;
    while (g.queue.length && g.queue[0].at <= g.wt) { const q = g.queue.shift(), w = spawn(g, q.type, q.path, -.2, q.carry); g.ev.push({ e: 'in', id: w.id, type: q.type }); }
    for (const w of g.worms) {
      if (w.dead) continue; if (w.under > 0) { w.under -= dt; if (w.under <= 0) { w.s = Math.max(w.s, Math.min(w.s + w.W.dive, g.trails[w.path].len - 1.6)); place(g, w); g.ev.push({ e: 'surface', id: w.id, x: w.x, v: w.v }); } continue; }
      if (w.markT > 0) w.markT -= dt; if (w.W.faint) w.litT = w.burnT > 0 || g.towers.some((t) => t && t.s.kind === 'light' && hyp(w.x - g.slots[t.slot].x, w.v - g.slots[t.slot].v) < 2.7) ? .3 : (w.litT || 0) - dt;
      w.slowT -= dt; if (w.burnT > 0) { w.burnT -= dt; w.hp -= w.markT > 0 ? w.burn * dt * (1 + w.mark) : w.burn * dt; if (w.W.dive && !w.jumped && w.hp > 0 && w.hp < w.max * .5) { dive(g, w); continue; } if (w.hp <= 0) { pop(g, w, w.burnBy[0], 'burn', w.burnBy[1]); continue; } if (w.spread && g.rnd() < dt * 1.6) for (const z of g.worms) if (z !== w && !z.dead && !(z.burnT > 0) && hyp(z.x - w.x, z.v - w.v) < .7) { z.burn = w.burn; z.burnT = 3; z.burnBy = w.burnBy; z.spread = 1; break; } }
      if (w.W.heal) for (const z of g.worms) if (z !== w && !z.dead && z.hp < z.max && !z.W.boss && hyp(z.x - w.x, z.v - w.v) < 1.3) z.hp = Math.min(z.max, z.hp + w.W.heal * g.page.hp * g.lv.hp * dt);
      if (w.type === 'editor') { w.act -= dt; if (w.act <= 0) { w.act = strike(g, w) ? 4.6 : .8; } }
      if (TRICK[w.type]) { w.act -= dt; if (w.act <= 0) { const [f, wait] = TRICK[w.type]; w.act = f(g, w) ? wait : .8; } }
      if (w.kick) { w.s = Math.max(-.2, w.s + w.kick * dt); w.kick *= Math.pow(.012, dt); if (Math.abs(w.kick) < .02) w.kick = 0; }
      if (w.flee > 0) { w.flee -= dt; const v = speed(g, w) * 1.6; w.s = Math.max(.12, w.s - v * dt); w.gait -= v * dt * 7; } else if (w.stop > 0) { w.stop -= dt; } else { const v = speed(g, w); w.s += v * dt; w.gait += v * dt * 7; }
      place(g, w); if (w.s >= lane(g, w).len) bite(g, w);
    }
    for (const q of g.ghosts) { q.t += dt; q.s -= .75 * dt; const T = g.trails[q.path], p = at(q.air ? T.air : T, q.s); q.x = p.x; q.v = p.v; for (const w of g.worms) if (!w.dead && !w.out && q.hp > 0 && hyp(w.x - q.x, w.v - q.v) < .42) { const d = Math.min(q.hp, 16 * g.page.hp * dt); q.hp -= d; w.hp -= d; if (g.rnd() < dt * 3) g.ev.push({ e: 'hurt', id: w.id, d: 2, how: 'ghost', x: w.x, v: w.v }); if (w.hp <= 0) pop(g, w, null, 'ghost'); } if (q.s < 0 || q.t > 9) q.hp = 0; }
    for (const t of g.towers) if (t) { if (t.s.lay) { t.lay = (t.lay || t.s.lay) - dt; if (t.lay <= 0) { t.lay = t.s.lay; g.letters++; g.ev.push({ e: 'lay', slot: t.slot }); } } if (t.sulk > 0) { t.sulk -= dt; if (t.sulk <= 0) g.ev.push({ e: 'cheerup', slot: t.slot }); continue; } t.heads.forEach((h, i) => { h.cd -= dt; if (h.cd <= 0) { const r = act(g, t, h, i); h.cd = r ? t.s.period * (.94 + g.rnd() * .12) + (r - 1) : .12; } }); }
    for (const q of g.shots) { q.t += dt; if (q.kind === 'breath') breathe(g, q); else if (q.kind === 'gnaw') gnaw(g, q); if (q.t >= q.fly) { LAND[q.kind](g, q); q.done = 1; } }
    g.shots = g.shots.filter((q) => !q.done); g.ghosts = g.ghosts.filter((q) => q.hp > 0); g.worms = g.worms.filter((w) => !w.dead && !w.out);
    if (g.phase === 'wave' && !g.queue.length && !g.worms.length) { g.wave++; g.tries = 0; g.shots = []; g.ghosts = []; if (g.wave >= g.waves) { g.phase = 'won'; g.ev.push({ e: 'won' }); } else { g.phase = 'plan'; const b = g.page.bonus || 0; g.letters += b; g.ev.push({ e: 'rest', n: g.wave, bonus: b }); } }
  };

  // ---- The story as the player left it: every adjective sits where it was put, and a/an follows
  const story = (g) => {
    const out = [], tower = {}; for (const t of g.towers) if (t) tower[t.id] = t;
    const push = (t, x) => { const p = out[out.length - 1]; if (/^ /.test(t) && (!p || / $/.test(p.t))) t = t.slice(1); if (t) out.push({ t, ...x }); };
    g.toks.forEach((k, at) => {
      const next = g.toks[at + 2]; // "a very whale" won't do: a "very" whose adjective has gone is left out
      if (k.t != null) push(k.t, {}); else if (k.k !== 'noun') { if (word(g, k.id).on < 0 && !(k.k === 'very' && next && next.k === 'adj' && word(g, next.id).on >= 0)) push(k.w, { kind: k.k, id: k.id }); }
      else { const t = tower[k.id]; let first = out.length; while (first > 0 && !out[first - 1].moved && (out[first - 1].kind === 'adj' || out[first - 1].kind === 'very' || out[first - 1].t === ' ')) first--; // "seven sleepy sheep", never "sleepy seven sheep"
        if (t && first < out.length) for (const a of inOrder(g, t)) if (isMany(word(g, a.id).w)) { const n = [...a.very.map((v) => ({ t: word(g, v).w + ' ', kind: 'very', moved: 1, slot: t.slot })), { t: word(g, a.id).w + ' ', kind: 'adj', moved: 1, slot: t.slot }]; if (out[first].t === ' ') first++; out.splice(first, 0, ...n); }
        if (t) for (const a of inOrder(g, t)) { if (first < out.length && isMany(word(g, a.id).w)) continue; a.very.forEach((v) => push(word(g, v).w + ' ', { kind: 'very', moved: 1, slot: t.slot })); push(nameOf(g, a) + ' ', { kind: 'adj', moved: 1, slot: t.slot }); } push(t ? called(g, t) : k.w, { kind: 'noun', id: k.id, slot: t ? t.slot : -1 }); }
    });
    for (let i = 0; i < out.length - 1; i++) { const m = /(^|[\s“])([Aa])n? $/.exec(out[i].t); if (!m) continue; const n = out[i + 1], w = out.slice(i + 1).map((o) => o.t).join('').trimStart(), lone = n.moved && (isMany(n.t.trim()) || n.kind === 'very' && isMany((out[i + 2] || {}).t && out[i + 2].t.trim())); if (lone) { out[i].t = out[i].t.replace(/[Aa]n? $/, ''); if (m[2] === 'A') n.t = n.t[0].toUpperCase() + n.t.slice(1); } else out[i].t = out[i].t.replace(/([Aa])n? $/, (z, a) => a + (/^[aeiou]/i.test(w) ? 'n ' : ' ')); }
    return out.filter((o) => o.t);
  };
  const ending = (g) => { let i = 0; return [...ENDING].map((c) => c === ' ' ? ' ' : g.eaten.includes(i++) ? '\u00b7' : c.toLowerCase()).join(''); };
  const events = (g) => { const e = g.ev; g.ev = []; return e; };
  return { helper, lane, NOUNS, ADJS, SYN, WORMS, LEVELS, PHRASES, ENDING, LIVES, MAXADJ, DT, rng, trail, at, parse, make, word, statOf, why, put, back, move, phrase, called, plural, send, left, step, story, ending, events, about, letterX, refresh, inRange, spawn, keep, restore, rewind, full };
})();
if (typeof module !== 'undefined') module.exports = PACore;

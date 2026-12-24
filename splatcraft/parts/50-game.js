/* =========================================================================
   Rules, part 6: the game itself. Clock, what turns up when, the journal,
   sleeping, dying, saving.
   ========================================================================= */
const DIFFS = ['Peaceful', 'Normal', 'Hard'], SAVE_V = 1;
function blankGame(o) {
  return Object.assign({ v: SAVE_V, id: 'w' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36), name: 'New world', seed: 1337, mode: 'survival', diff: 1, day: .055, t: 0, P: newPlayer(), mobs: [], drops: [], shots: [], haz: [], falls: [], pieces: new Map(), stations: [], fixtures: [], solids: [], treeHp: new Map(), regions: new Map(), seals: {}, lairs: {}, flags: {}, kills: {}, made: {}, found: {}, bed: null, home: null, grave: null, stat: { walk: 0, dug: 0, placed: 0, trees: 0, picked: 0, built: 0, deaths: 0, shots: 0, hits: 0, parry: 0, bites: 0, ate: 0, deep: 0, nights: 0, secs: 0 }, q: 0, qdone: {}, ended: 0, calm: false, wardenDead: false, boss: null, ride: null, ui: null, build: null, nextId: 1, pver: 0, sleepT: 0, spawnT: 0, night: { n: 0, left: 0, t: 20 }, seen: new Set(), marks: [], rnd: Math.random }, o);
}
WORLD.hooks.added = c => {                                // glowing plants light their cave; plants picked a while ago have grown back
  if (!G) return; const p = c.props, g = WORLD.gone.get(c.key); if (g) for (const [k, v] of g) if (v[1] < G.day) { g.delete(k); if (k < c.np) c.off[k] = 0; } else if (k < c.np) c.off[k] = v[0];
  for (let k = 0, i = 0; k < c.np; k++, i += 8) if (PROPS[p[i + 3]].light && !c.off[k]) (c.lampK = c.lampK || {})[k] = lampOn(p[i], p[i + 1] + .3, p[i + 2], 1, p[i + 3] === PR.CRYSTAL ? 185 : 150); const L = PGRID.get(c.key); if (L) for (const q of L) { q.marked = false; markPiece(q, true); }
};
WORLD.hooks.dropped = c => { if (c.lampK) for (const k in c.lampK) if (c.lampK[k]) { const l = WORLD.lamps.get(c.lampK[k]); if (l && --l.n <= 0) WORLD.lamps.delete(c.lampK[k]); } const L = PGRID.get(c.key); if (L) for (const q of L) q.marked = false; };
WORLD.hooks.land = b => { if (G) propsLoose(b); };

function startGame(g, sv) {                              // g from blankGame; sv = a saved world
  G = g; PGRID.clear(); WORLD.edits.clear(); WORLD.gone.clear(); WORLD.lamps.clear(); G.gen = WORLD.gen; G.rnd = mulberry32((G.seed ^ (Date.now() & 0xffffff)) >>> 0);
  if (sv) { for (const [k, e] of sv.edits) WORLD.edits.set(k, e); for (const [k, l] of sv.gone) WORLD.gone.set(k, new Map(l)); }
  placeStones(); if (sv) for (const k in sv.lairsDone) if (G.lairs[k]) G.lairs[k].done = sv.lairsDone[k];
  if (sv) for (const q of sv.pieces) { const p = addPiece(q[0], q[1], q[2], q[3], q[4], { open: !!q[5], items: q[6] || undefined, ripe: !!q[7], t0: q[8], wall: q[9] }); if (p && sv.bedAt && p.d.bed && hyp3(p.x - sv.bedAt[0], p.y - sv.bedAt[1], p.z - sv.bedAt[2]) < .1) G.bed = { id: p.id, x: p.x, y: p.y, z: p.z }; }
  if (!sv) { const s = findStart(); Object.assign(G.P, s); G.home = [s.x, s.y, s.z]; if (G.mode === 'build') { G.P.slots[0] = { k: 'pick4', n: 1 }; G.P.slots[1] = { k: 'axe4', n: 1 }; G.P.slots[2] = { k: 'shovel3', n: 1 }; G.P.slots[3] = { k: 'torchitem', n: 60 }; G.P.lamp = { k: 'lantern', n: 1 }; } }
  if (sv && sv.pets) for (const q of sv.pets) addMob('wolf', q[0], q[1], q[2], { tame: true, sit: q[3], hp: q[4], max: 60, fed: 3 }); for (const L of G.gen.LAIRS) { if (G.lairs[L.key].done) continue; addElder(L.key); } if (!G.wardenDead) { const A = G.gen.hall; const m = addMob('warden', A.x * 1.15, HALL.floor + .1, A.z * 1.15, { st: 'sleep', home: [A.x * 1.15, A.z * 1.15, HALL.floor + .1], plates: 7, phase: 1, s: MOBS.warden.size, yaw: Math.atan2(-A.x, -A.z) }); m.y = HALL.floor + .1; } if (sealsSet() === 3 && sv && sv.discDown) { G.disc.y = G.disc.low; syncDisc(); }
  questTick(true);
}
function addElder(k) { const L = G.lairs[k], e = ELDER[k]; addMob(e.mob, L.x, L.y, L.z, { st: 'sleep', home: [L.x, L.z, L.y], s: MOBS[e.mob].size, plates: MOBS[e.mob].plates || 0, phase: 1, yaw: 0 }); }
function findStart() {                                   // a dry, gentle spot in the first meadow that looks toward the old stones
  const A = G.gen, o = A.mkInfo(), r = mulberry32(G.seed + 91), T = []; let best = null; for (let k = 0; k < 90; k++) { const a = r() * TAU, d = 36 + r() * 34, x = Math.sin(a) * d, z = Math.cos(a) * d, h = A.surface(x, z, o).h; if (h < 1.6 || o.riv > .1) continue; const s = hyp2(A.surface(x + 2, z, o).h - A.surface(x - 2, z, o).h, A.surface(x, z + 2, o).h - A.surface(x, z - 2, o).h) / 4; let tr = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) for (const t of A.treesIn(Math.floor(x / 8) + i, Math.floor(z / 8) + j, T)) if (hyp2(t[0] - x, t[1] - z) < 3.4) tr++; const m = A.mouthPrims(0, 0).mouth, q = m && hyp2(m[0] - x, m[2] - z) < 14 ? 3 : 0, v = s * 2 + tr + q + Math.abs(h - 7) * .05; if (!best || v < best.v) best = { v, x, z, h }; }
  best = best || { x: 40, z: 0, h: A.surface(40, 0, o).h }; return { x: best.x, z: best.z, y: best.h + 1.2, yaw: Math.atan2(-best.x, -best.z), pitch: 0 };
}
/* the ground under the player once the land is there */
function dropIn() { const P = G.P; let f = floorBelow(P.x, 60, P.z, 130); if (f === null) f = P.y; P.y = f + .05; if (G.home && !G.home[3]) G.home = [P.x, P.y, P.z, 1]; }

/* ---- the journal: always one next step, and everything already done ---- */
const have = k => (G.found[k] || 0) + (G.made[k] || 0) > 0, got = (k, n) => (G.found[k] || 0) >= n, madeAny = (...a) => a.some(k => G.made[k]);
const QUESTS = [
  { key: 'gather', t: 'Pick up flint and sticks', d: 'Flint is dark and shiny and lies on open ground. Sticks lie under trees. Look at one and press {use}.', ok: () => (got('flint', 5) || have('pick1')) && (got('stick', 4) || have('pick1')), p: () => [Math.min(5, G.found.flint || 0) + Math.min(4, G.found.stick || 0), 9] },
  { key: 'pick', t: 'Make a flint pickaxe', d: 'Open your bag with {bag}. What you can make is on the right.', ok: () => madeAny('pick1', 'pick2') },
  { key: 'axe', t: 'Make an axe and fell a tree', d: 'Keep hitting the same trunk. Stand clear when it creaks.', ok: () => G.stat.trees > 0 },
  { key: 'bench', t: 'Build a workbench', d: 'Press {build} to build. The workbench is under Home and takes 8 wood.', ok: () => G.made.workbench },
  { key: 'light', t: 'Make torches', d: 'Two sticks and two fibre. Pull up ferns, bushes or reeds for fibre. Nothing gets up out of ground that is lit, and firelight makes what does get up slow and brittle.', ok: () => madeAny('torchitem') },
  { key: 'bed', t: 'Build a bed, with walls round it', d: 'After dark the land itself gets up. A bed lets you sleep through the night, and it is where you wake if you fall.', ok: () => G.made.bed },
  { key: 'night', t: 'See your first morning', d: 'Sleep in the bed once it is dark, or sit the night out by a fire.', ok: () => G.stat.nights > 0 },
  { key: 'kiln', t: 'Build a kiln', d: 'Sixteen clay and eight stone. Clay is the paler, orange earth under the soil, and it shows in river banks.', ok: () => G.made.kiln },
  { key: 'copper', t: 'Smelt a copper bar', d: 'Look for green lumps in cliffs and caves, and black lumps for coal. There is a cave mouth on your compass.', ok: () => madeAny('copperbar'), mark: 'cave' },
  { key: 'pick2', t: 'Make a copper pickaxe', d: 'At the workbench. It bites slate, and slate is where the iron is.', ok: () => madeAny('pick2', 'pick3', 'pick4') },
  { key: 'ring', t: 'Touch the old stones', d: 'The ring of standing stones near where you woke. Your compass shows it.', ok: () => G.flags.ring, mark: 'ring' },
  { key: 'anvil', t: 'Build an anvil', d: 'Five copper bars and eight stone. Iron and ember are worked on it.', ok: () => G.made.anvil },
  { key: 'iron', t: 'Make an iron pickaxe', d: 'Iron is rusty red and sits in the blue-grey slate, below about 15 m, and high in the mountains.', ok: () => madeAny('pick3', 'pick4') },
  { key: 'elders', t: 'Bring back three seals', d: 'Three lights stand over the land, one for each elder. Wake it at the cairn when you are ready: armour, food, and the right tool.', ok: () => sealsSet() === 3 || (have('sealclay') && have('sealroot') && have('sealstone')), p: () => [['sealclay', 'sealroot', 'sealstone'].filter(have).length, 3], mark: 'elders' },
  { key: 'ember', t: 'Make an ember pickaxe', d: 'Ember ore glows in the black basalt, below about 35 m. You also need a core stone: the Stone Elder leaves some, and so does any cragback, on highland nights or deep in the caves. What waits at the bottom has a shell only ember can bite.', ok: () => madeAny('pick4') },
  { key: 'seals', t: 'Set the seals in the old stones', d: 'Three of the stones in the ring have a hollow in them.', ok: () => sealsSet() === 3, p: () => [sealsSet(), 3], mark: 'ring' },
  { key: 'down', t: 'Go down to the Heart', d: 'Stand on the great stone in the middle of the ring.', ok: () => G.flags.hall, mark: 'ring' },
  { key: 'warden', t: 'Break the Heartwarden open', d: 'Dig through its shell with the ember pickaxe. When it falls to its knees, hit what glows. Jump the rings it sends along the ground.', ok: () => G.wardenDead },
  { key: 'heart', t: 'Touch the Heart', d: 'It is quiet now.', ok: () => G.ended > 0 },
  { key: 'free', t: 'The land is calm', d: 'Nothing gets up at night any more, and shaping the land costs you nothing. It is yours.', ok: () => false },
];
function questTick(quiet) { if (!G) return; if (G.mode === 'build') { G.q = QUESTS.length - 1; return; } for (const q of QUESTS) if (!G.qdone[q.key] && q.ok()) { G.qdone[q.key] = G.day; if (!quiet) HOOK.quest(q.key); } let i = 0; while (i < QUESTS.length - 1 && (G.qdone[QUESTS[i].key] || G.ended)) i++; if (i !== G.q) { G.q = i; if (!quiet) HOOK.journal(QUESTS[i]); } }

/* ---- who turns up ---- */
const WILD = [[['deer', 3, 2, 3], ['rabbit', 4, 1, 2], ['sheep', 4, 3, 5], ['boar', .5, 1, 1], ['wolf', .35, 1, 2]], [['deer', 3, 2, 3], ['rabbit', 2, 1, 2], ['boar', 2, 1, 2], ['wolf', 1.3, 2, 3], ['bear', .6, 1, 1]], [['deer', 1.2, 1, 2], ['sheep', 3, 3, 4], ['wolf', 1.5, 2, 3], ['bear', 1.2, 1, 1]], [['rabbit', 3, 1, 2], ['boar', 1.5, 1, 1], ['wolf', .6, 1, 2]], [['boar', 2.4, 1, 2], ['rabbit', 1, 1, 1], ['deer', 1, 1, 2]], [['deer', 2, 1, 3], ['rabbit', 3, 1, 2], ['sheep', 2, 2, 4]]];
const RISE = [[['mudkin', 5], ['rootling', 1.5]], [['rootling', 5], ['mudkin', 2]], [['cragback', 1.6], ['mudkin', 2], ['rootling', 2]], [['mudkin', 5], ['cragback', 1.2]], [['rootling', 4], ['mudkin', 4]], [['mudkin', 4], ['rootling', 2]]];
const pickW = L => { let s = 0; for (const e of L) s += e[1]; let r = G.rnd() * s; for (const e of L) if ((r -= e[1]) <= 0) return e; return L[0]; };
function spotNear(r0, r1, ok) { const P = G.P; for (let k = 0; k < 9; k++) { const a = G.rnd() * TAU, r = r0 + G.rnd() * (r1 - r0), x = P.x + Math.sin(a) * r, z = P.z + Math.cos(a) * r, c = colOf(x, z); if (!c || !c.lit) continue; const f = floorBelow(x, 60, z, 124); if (f === null || f < .15) continue; if (ok(x, f, z, c)) return [x, f, z, c]; } return null; }
function spawnTick(dt) {
  G.spawnT -= dt; if (G.spawnT > 0 || G.P.dead) return; G.spawnT = 1.5; const P = G.P, dp = fract(G.day), dark = SKYN() > .6; let calm = 0, wild = 0, land = 0; for (const m of G.mobs) { if (m.dead || m.tame || m.T.boss) continue; if (m.T.land) { if (m.night) land++; } else if (m.T.wild && m.type !== 'spider') wild++; else if (!m.T.dark) calm++; }
  const up = P.y > -6 && lightAt(P.x, P.y + 1, P.z)[3] > 40 || P.y > G.gen.surface(P.x, P.z, G.si || (G.si = G.gen.mkInfo())).h - 5;
  if (up && calm + wild < 11 && !G.boss) { const s = spotNear(G.t < 20 ? 24 : 46, 76, (x, y, z, c) => !c.K && y > .4 && !fluidAt(x, y + .3, z) && hyp2(x, z) > 16 && !G.gen.LAIRS.some(L => hyp2(x - L.x, z - L.z) < 40)); if (s) { const L = WILD[s[3].b].filter(e => { const w = MOBS[e[0]].wild; return w ? wild < (dark ? 4 : 3) && G.day > .5 : calm < 8; }).map(e => [e[0], e[1] * (e[0] === 'wolf' && dark ? 3 : 1), e[2], e[3]]); if (L.length) { const e = pickW(L), n = e[2] + Math.floor(G.rnd() * (e[3] - e[2] + 1)); for (let k = 0; k < n; k++) { const x = s[0] + (G.rnd() - .5) * 6, z = s[2] + (G.rnd() - .5) * 6, f = floorAt(x, s[1], z, 2, 3); if (f !== null && f > .2) addMob(e[0], x, f, z, { home: [s[0], s[2]], s: e[0] === 'rabbit' ? 1 : .9 + G.rnd() * .2 }); } } } }
  /* the night's share: a set number, spread out, and the morning ends it */
  const N = G.night, idx = Math.floor(G.day + .001); if (dark && N.n !== idx + 1) { N.n = idx + 1; const k = G.stat.nights; N.left = G.calm || G.diff === 0 ? 0 : Math.round(Math.min(18, 4 + k * 2.2) * (G.diff === 2 ? 1.5 : 1)); N.t = 14; } if (dp < DAY_PART && dp > .02) N.left = 0;
  N.t -= 1.5; if (dark && up && N.left > 0 && N.t <= 0 && !G.boss && land < Math.min(5, 2 + Math.floor(G.stat.nights * .7)) * (G.diff === 2 ? 1.4 : 1)) { const s = spotNear(13, 28, (x, y, z, c) => { const l = lightAt(x, y + .6, z); return l[0] < 52 && l[1] < 90 && y > .3 && !fluidAt(x, y + .3, z) && !piecesNear(x, z).some(p => hyp3(p.x - x, p.y - y, p.z - z) < 5) && hyp2(x, z) > 13 && Math.abs(y - P.y) < 14; }); if (s) { let L = RISE[s[3].b]; if (G.stat.nights < 1) L = L.filter(e => e[0] !== 'cragback'); const e = pickW(L); riseMob(e[0], s[0], s[1], s[2]); N.left--; N.t = 9 + G.rnd() * 13; } }
  caveTick();
}
/* every 24 m of cave holds a few creatures; clear them and it stays clear for three days */
function caveTick() {
  const P = G.P, h = G.gen.surface(P.x, P.z, G.si || (G.si = G.gen.mkInfo())).h; if (P.y > h - 3.5 || G.diff === 0 && G.rnd() < .7 || G.ride || (hyp2(P.x - G.gen.hall.x, P.z - G.gen.hall.z) < 34 && P.y < -34)) return; let live = 0; for (const m of G.mobs) if (m.region) live++; if (live >= 5) return; const S = 24, rx = Math.floor(P.x / S), ry = Math.floor(P.y / S), rz = Math.floor(P.z / S);
  for (let k = 0; k < 5; k++) { const ax = rx + Math.floor(G.rnd() * 3) - 1, ay = ry + Math.floor(G.rnd() * 3) - 1, az = rz + Math.floor(G.rnd() * 3) - 1, key = ax + ',' + ay + ',' + az; let R = G.regions.get(key); if (!R || (R.left <= 0 && G.day - R.day > 3)) { const q = h01(ax, ay, az + G.seed + Math.floor(R ? G.day : 0)); R = { left: q < .30 ? 0 : q < .68 ? 1 : q < .92 ? 2 : 3, live: 0, day: G.day }; if (G.diff === 2) R.left = Math.ceil(R.left * 1.4); G.regions.set(key, R); } if (R.live >= R.left) continue; const x = (ax + G.rnd()) * S, y = (ay + G.rnd()) * S, z = (az + G.rnd()) * S, d = hyp3(x - P.x, y - P.y, z - P.z); if (d < 11 || d > 34 || !colOf(x, z)) continue; if (solid(x, y, z) || y > G.gen.surface(x, z, G.si).h - 4) continue; const f = floorAt(x, y, z, .2, 7); if (f === null || fluidAt(x, f + .4, z)) continue; const l = lightAt(x, f + .6, z); if (l[0] > 45 || l[3] > 60) continue; const L = f > -14 ? [['spider', 6], ['mudkin', 2.5], ['rootling', 1.5]] : f > -34 ? [['spider', 4], ['rootling', 2], ['cragback', 1.2], ['shardling', 2.8]] : [['shardling', 4.5], ['cragback', 2.2], ['spider', 3.3]]; const e = pickW(L); if (e[0] === 'cragback' && solid(x, f + 2.4, z)) continue; addMob(e[0], x, f + .05, z, { region: R, home: [x, z] }); R.live++; R.day = G.day; return; }
}

/* ---- one step of everything ---- */
function stepGame(dt) {
  if (!G) return; G.t += dt; G.stat.secs += dt; const P = G.P; if (G.sleepT > 0) { sleepStep(dt); return; }
  const d0 = Math.floor(G.day); G.day += dt / DAY_SECS; G.dayPart = fract(G.day); if (Math.floor(G.day) !== d0) { newMorning(); }
  stepPlayer(dt); stepMobs(dt); stepShots(dt); stepHaz(dt); stepDrops(dt); stepFalls(dt); spawnTick(dt); G.wt = (G.wt || 0) + dt; if (G.wt > .16) { G.wt = 0; stepWater(260); } G.gt = (G.gt || 0) + dt; if (G.gt > 4) { G.gt = 0; growPieces(); regrow(); }
  if (G.shakeTree && (G.shakeTree.t -= dt) <= 0) G.shakeTree = null; if (!G.flags.hall && P.y < HALL.y + 4 && hyp2(P.x - G.gen.hall.x, P.z - G.gen.hall.z) < 26) { G.flags.hall = true; questTick(); }
  if (G.grown) { for (const h of G.grown) editLand(h, 'add', h.mat, 0); G.grown = null; } for (const h of G.haz) if (h.did && h.grow) { const m = h.grow; h.grow = 0; if (hyp2(P.x - h.x, P.z - h.z) > .95) editLand({ min: [h.x - 2, h.y - 2, h.z - 2], max: [h.x + 2, h.y + 4, h.z + 2], sdf: (x, y, z) => Math.max(Math.hypot(x - h.x, z - h.z) - .52 + (y - h.y) * .07, Math.abs(y - h.y - .9) - 1.5) }, 'add', m, 0); }
  if (P.dead > 4.2) respawn();
}
SKYN = () => { if (!G) return 0; const d = fract(G.day); return smooth(DAY_PART + .005, DAY_PART + .05, d) * (1 - smooth(.955, .99, d)); };
function newMorning() { G.stat.nights++; HOOK.say('morning'); questTick(); }
function regrow() { for (const [ck, g] of WORLD.gone) { const c = WORLD.cols.get(ck); for (const [k, v] of g) if (v[1] < G.day) { g.delete(k); if (c && k < c.np) { const i = k * 8; if (sampleS(c.props[i], c.props[i + 1] - .3, c.props[i + 2]) < 110) { g.set(k, [1, 1e9]); continue; } c.off[k] = 0; c.posts = null; const D = PROPS[c.props[i + 3]]; if (D.light) (c.lampK = c.lampK || {})[k] = lampOn(c.props[i], c.props[i + 1] + .3, c.props[i + 2], 1, 150); } } if (!g.size) WORLD.gone.delete(ck); } }

/* ---- sleeping, falling, waking ---- */
function trySleep(p) {
  const P = G.P; G.bed = { id: p.id, x: p.x, y: p.y, z: p.z }; const dp = fract(G.day); if (dp < DAY_PART - .035 && dp > .03) { HOOK.toast('You will wake here. You can sleep when it gets dark'); return false; } for (const m of G.mobs) if (!m.dead && !m.tame && (m.T.land || m.T.wild) && m.st !== 'sleep' && hyp3(m.x - P.x, m.y - P.y, m.z - P.z) < 15) { HOOK.toast('Something is too close to sleep'); return false; }
  if (G.boss) return false; G.sleepT = .001; HOOK.snd('sleep', P.x, P.y, P.z, .6); return true;
}
function sleepStep(dt) { G.sleepT += dt; if (G.sleepT > 1.6 && !G.slept) { G.slept = true; const m = Math.floor(G.day) + 1.035; if (fract(G.day) >= .03) { G.day = m; newMorning(); } G.dayPart = fract(G.day); G.P.hp = G.P.max; G.night.left = 0; for (const q of G.mobs) if (q.night && !q.dead) q.gone = true; growPieces(); regrow(); HOOK.changed(); } if (G.sleepT > 3) { G.sleepT = 0; G.slept = false; HOOK.say('wake'); } }
function killPlayer(src, how) {
  const P = G.P; if (P.dead) return; P.dead = .001; P.hp = 0; G.stat.deaths++; G.ui = null; G.build = null; P.swing = null; P.draw = 0; HOOK.snd('fall', P.x, P.y, P.z, 1); HOOK.say('dead', src ? src.T ? src.T.name : '' : how);
  if (G.diff > 0 && G.mode !== 'build') { const lost = []; for (let i = 0; i < 32; i++) { const s = P.slots[i]; if (!s) continue; const t = ITEMS[s.k].type; if (t === 'seal' || (G.diff < 2 && (t === 'tool' || t === 'lamp' || t === 'food'))) continue; lost.push(s); P.slots[i] = null; } if (G.diff === 2 && P.armour) { lost.push(P.armour); P.armour = null; } if (lost.length) { const f = floorAt(P.x, P.y, P.z, 1.5, 20); G.grave = { x: P.x, y: how === 'lava' ? P.y + 1.5 : f === null ? P.y : f, z: P.z, items: lost, day: G.day }; } } HOOK.changed();
}
function respawn() { const P = G.P; let s = null; if (G.bed && G.pieces.has(G.bed.id)) s = [G.bed.x, G.bed.y + .6, G.bed.z]; else s = [G.home[0], G.home[1] + .3, G.home[2]]; P.dead = 0; P.hp = P.max * .7; P.vx = P.vy = P.vz = 0; P.x = s[0]; P.y = s[1]; P.z = s[2]; P.slow = P.stuck = 0; P.buffs = {}; P.regen = 0; P.hurtT = 99; G.ride = null; G.haz.length = 0; G.shots = G.shots.filter(q => q.stuck !== undefined); for (const m of G.mobs) if (!m.dead && m.T.land && !m.T.boss) m.gone = true; else m.anger = 0; if (sealsSet() === 3) { G.disc.y = G.disc.home; syncDisc(); } G.justWoke = true; HOOK.say('respawn'); HOOK.changed(); }
function openGrave() { const g = G.grave; if (!g) return; const keep = []; for (const s of g.items) { const left = giveItem(s.k, s.n, true); if (left > 0) keep.push({ k: s.k, n: left }); } HOOK.snd('pick', g.x, g.y, g.z, .8); G.grave = keep.length ? Object.assign(g, { items: keep }) : null; HOOK.toast(keep.length ? 'Your bag is full. The rest stays here' : 'You have your things back'); HOOK.changed(); }

/* ---- the one key that does what is in front of you ---- */
function lookedAt() {
  const P = G.P; if (P.dead || G.ride) return null; if (G.grave && hyp3(G.grave.x - P.x, G.grave.y - P.y, G.grave.z - P.z) < 2.4) return { txt: 'Take your things back', go: openGrave }; if (sealsSet() === 3 && hyp2(P.x, P.z) < 2.9 && Math.abs(P.y - G.disc.y) < .8) return { txt: fixPrompt(G.discF), go: () => useFixture(G.discF) };
  const h = lookAt(3.7); if (!h) return null; if (h.kind === 'fix') { const t = fixPrompt(h.fix); return t ? { txt: t, go: () => useFixture(h.fix) } : null; }
  if (h.kind === 'mob' && h.mob.tame) return { txt: h.mob.sit ? 'Tell it to follow' : 'Tell it to stay', go: () => { h.mob.sit = !h.mob.sit; HOOK.snd('wolfhuff', h.mob.x, h.mob.y, h.mob.z, .6); } };
  if (h.kind === 'piece') { const p = h.piece, d = p.d; if (d.door) return { txt: p.open ? 'Shut' : 'Open', go: () => toggleDoor(p) }; if (d.chest) return { txt: 'Open the chest', go: () => { G.chest = p; G.ui = 'chest'; HOOK.snd('chest', p.x, p.y, p.z, .7); HOOK.changed(); } }; if (d.bed) return { txt: 'Sleep', go: () => trySleep(p) }; if (d.at) return { txt: 'Use the ' + d.name.toLowerCase(), go: () => { G.ui = 'bag'; HOOK.changed(); } }; if (d.grow > 1 && p.ripe) return { txt: d.grow === 2 ? 'Pick berries' : 'Pick mendwort', go: () => { p.ripe = false; p.t0 = G.day; G.pver++; giveItem(d.grow === 2 ? 'berries' : 'herb', d.grow === 2 ? 5 : 3); HOOK.snd('pluck', p.x, p.y, p.z, .7); } }; if (d.key === 'torch') return { txt: 'Take the torch', go: () => { removePiece(p, true); HOOK.snd('pick', p.x, p.y, p.z, .5); } }; return null; }
  if (h.kind === 'prop') { const D = PROPS[h.id]; if (D.tree) return null; const n = PNAME[D.key]; return n ? { txt: n, go: () => { harvest(h.c, h.k, heldItem()); G.P.swing = G.P.swing || { t: 0, dur: .4, it: HAND, done: true, side: 1 }; } } : null; } return null;
}

/* ---- saving ---- */
function packGame() {
  for (const c of WORLD.cols.values()) keepEdits(c); const P = G.P, out = { v: SAVE_V, id: G.id, name: G.name, seed: G.seed, gen: GEN_VERSION, mode: G.mode, diff: G.diff, day: G.day, saved: Date.now(), seals: G.seals, flags: G.flags, kills: G.kills, made: G.made, found: G.found, stat: G.stat, qdone: G.qdone, ended: G.ended ? 2 : 0, calm: G.calm, wardenDead: G.wardenDead, home: G.home, grave: G.grave, marks: G.marks, seen: [...G.seen], lairsDone: {}, bedAt: G.bed ? [G.bed.x, G.bed.y, G.bed.z] : null, discDown: G.disc && G.disc.y < G.disc.home - 5 };
  for (const k in G.lairs) out.lairsDone[k] = G.lairs[k].done; out.P = { x: P.x, y: P.y, z: P.z, yaw: P.yaw, pitch: P.pitch, hp: P.hp, max: P.max, sel: P.sel, slots: P.slots, armour: P.armour, lamp: P.lamp, frac: P.frac, fly: P.fly, buffs: P.buffs };
  out.pieces = [...G.pieces.values()].map(p => [p.key, p.x, p.y, p.z, p.yaw, p.open ? 1 : 0, p.items || 0, p.ripe ? 1 : 0, p.t0, p.wall ? 1 : 0]); out.edits = [...WORLD.edits.entries()]; out.gone = [...WORLD.gone.entries()].map(([k, m]) => [k, [...m.entries()]]); out.pets = G.mobs.filter(m => m.tame && !m.dead).map(m => [m.x, m.y, m.z, !!m.sit, m.hp]); return out;
}
function unpackGame(s) { const g = blankGame({ id: s.id, name: s.name, seed: s.seed, mode: s.mode, diff: s.diff, day: s.day, seals: s.seals || {}, flags: s.flags || {}, kills: s.kills || {}, made: s.made || {}, found: s.found || {}, qdone: s.qdone || {}, ended: s.ended || 0, calm: !!s.calm, wardenDead: !!s.wardenDead, home: s.home, grave: s.grave || null, marks: s.marks || [], seen: new Set(s.seen || []) }); Object.assign(g.stat, s.stat || {}); Object.assign(g.P, s.P); g.P.slots = (s.P.slots || []).slice(0, 32); while (g.P.slots.length < 32) g.P.slots.push(null); for (let i = 0; i < 32; i++) if (g.P.slots[i] && !ITEMS[g.P.slots[i].k]) g.P.slots[i] = null; return g; }

/* loading everything at once, for tests and for the page when it has no workers */
function ensureWorld(x, z, R) { const cx = Math.floor(x / CW), cz = Math.floor(z / CW); for (let j = -R - 1; j <= R + 1; j++) for (let i = -R - 1; i <= R + 1; i++) if (!colAt(cx + i, cz + j)) addColumn(WORLD.gen.column(cx + i, cz + j)); for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const c = colAt(cx + i, cz + j); if (!c.lit) lightColumn(c); } }

// Knightcycle rules. No page code in here, so Node bots can play it.
// Both riders use the same broom, lid and wobble rules; the opponents only send inputs.
// The one extra: an opponent carries his lid high, low or hanging open before he raises it (his stance), and you can see it.
(function (root) {
'use strict';
const RAD = Math.PI / 180;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const smooth = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };

const TUNE = {
  L: 1.8,            // broom length in front of the hand, m
  grip: 1.15,        // height of the hand, m
  up: 80,            // starting angle, degrees above level
  sink: [44, 58],    // how fast it tips down, deg/s: at first, after 1.5 s
  road: 0.07,        // bristles on the road
  scrape: 0.17,      // sparks from here down
  grace: 0.20,       // seconds of scraping before it digs in
  steady: 1.0,       // a locked broom stays put this long, then the arm tires
  droop: [5, 15],    // deg/s once tired
  lidHigh: 1.45, lidLow: 0.72, lidR: 0.44,
  lidUp: 0.08, lidStay: 0.50, lidEnd: 0.58, lidCool: 0.32,
  perfect: 0.27,     // lid raised this recently at contact: a CLANG (his; yours is in LEVELS)
  late: 0.42,        // locked this recently at contact: hits harder
  lateBonus: 1.3, limp: 0.55,
  glance: 0.25,      // hitting the lid he is only carrying
  clang: 11, block: 6, blockBack: 4, lidCost: 2, whiff: 6,
  spoke: 60,         // a wheel hit at this wobble or more throws the rider
  recover: 10,
  after: 2.3
};

// ring: when the timing ring closes, seconds before contact. People tap when they SEE it close, about 0.1 to 0.3 s late,
// so it closes early and your lid (up, stay, perfect) is still in time for a tap that late. null: no ring.
// settle: his broom has stopped moving by then, so high or low can be read. kind: passes before he starts guarding and swinging low.
const LEVELS = {
  easy:   { name: 'Easy',   pass: 6.0, quick: 0.03, sink: 0.88, perfect: 0.50, dmgIn: 0.55, up: 0.03, stay: 0.86, ring: 0.42, stanceT: 3.0, settle: 0.95, grace: 1.3, steady: 9, sway: 0.5, lidCost: 0, kind: 2, clang: 8, snag: 5, dmgOut: 1.2,
            guard: 0.45, guardSd: 0.13, see: 0.30, aimSd: 0.12, low: 0.04, learn: 0.10, feint: 0.0, lateP: 0.0, open: 0.40, keep: 1, reveal: 1.25 },
  normal: { name: 'Normal', pass: 5.4, quick: 0.06, sink: 0.94, perfect: 0.38, dmgIn: 0.80, up: 0.04, stay: 0.70, ring: 0.36, stanceT: 2.6, settle: 0.75, grace: 0.7, steady: 2, sway: 0.7, lidCost: 1, kind: 1, clang: 8, snag: 9, dmgOut: 1.12,
            guard: 0.60, guardSd: 0.11, see: 0.28, aimSd: 0.12, low: 0.12, learn: 0.3, feint: 0.0, lateP: 0.0, open: 0.26, keep: 0.96, reveal: 1.05 },
  hard:   { name: 'Hard',   pass: 4.2, quick: 0.12, sink: 1.06, perfect: 0.27, dmgIn: 0.95, up: 0.07, stay: 0.52, ring: null, stanceT: 2.05, settle: 0, grace: 0.2, steady: 1, sway: 1, lidCost: 2, kind: 0, clang: 11, snag: 14, dmgOut: 1,
            guard: 0.86, guardSd: 0.08, see: 0.22, aimSd: 0.10, low: 0.22, learn: 0.5, feint: 0.2, lateP: 0.5, open: 0.12, keep: 0.80, reveal: 0.76 }
};

// Who is on the other bike. zones: [name, from this height up, wobble], highest first; wobble 0 is a miss, a string is a snag.
// lid: where the high and low lids sit. lead: his broom arrives this long before yours.
const FOES = {
  kevin:  { order: 0, zones: [['sky', 1.98, 0], ['head', 1.50, 31], ['chest', 0.82, 23], ['wheel', -1, 19]], lid: [1.45, 0.72], pass: 0, sink: 1, dmg: 1, hurt: 1, lead: 0, aims: null, aimAt: { high: 1.72, low: 0.55 } },
  dot:    { order: 1, zones: [['sky', 1.84, 0], ['head', 1.26, 30], ['dog', 0.92, 'dog'], ['wheel', -1, 21]], lid: [1.52, 0.56], pass: 0.7, sink: 0.84, dmg: 0.82, hurt: 0.94, lead: 0, aims: [['head', 0.5], ['wheel', 0.5]], aimAt: { high: 1.60, low: 0.48 } },
  penny:  { order: 2, zones: [['sky', 1.94, 0], ['top wheel', 1.12, 25], ['boots', 0.84, 'boot'], ['low wheel', -1, 27]], lid: [1.52, 0.46], pass: 0.3, sink: 1, dmg: 1.05, hurt: 0.92, lead: 0.34, aims: [['head', 0.8], ['chest', 0.2]], aimAt: { high: 1.55, low: 0.44 } },
  tandem: { order: 3, zones: [['sky', 1.98, 0], ['head', 1.50, 31], ['chest', 0.82, 23], ['wheel', -1, 19]], lid: [1.45, 0.72], pass: 0.4, sink: 1, dmg: 1.08, hurt: 0.80, lead: 0, two: true, aimAt: { high: 1.72, low: 0.55 } }
};
const zoneIn = (F, h) => { for (const z of F.zones) if (h > z[1]) return z; return F.zones[F.zones.length - 1]; };

function rng(seed) {
  let s = (seed >>> 0) || 1;
  const f = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  f.n = () => Math.sqrt(-2 * Math.log(1 - f() * 0.9999)) * Math.cos(6.28318 * f());
  f.r = (a, b) => a + (b - a) * f();
  f.pick = (a) => a[Math.floor(f() * a.length)];
  return f;
}

const heightAt = (deg) => TUNE.grip + TUNE.L * Math.sin(deg * RAD);
const degFor = (h) => Math.asin(clamp((h - TUNE.grip) / TUNE.L, -1, 1)) / RAD;

// seconds of holding needed to bring the broom from angle a to height h
function holdFor(h, sinkMul, a, s) {
  let d = a == null ? TUNE.up : a, t = 0; s = s || 0; const to = degFor(h);
  while (d > to && t < 6) { d -= pace(s, t) * sinkMul / 240; s += 1 / 240; t += 1 / 240; }
  return t;
}
function pace(s, press) { // s: total time held this pass, press: this press only
  const base = TUNE.sink[0] + (TUNE.sink[1] - TUNE.sink[0]) * clamp(s / 1.5, 0, 1);
  return base * clamp(0.35 + press / 0.16, 0, 1);
}

function rider(name, r) {
  return { name, w: 0, a: TUNE.up, held: 0, press: 0, hold: false, locked: false, lockAge: 9, moved: false,
    scrape: 0, dug: false, lid: { t: -1, pos: 'high', cool: 0 }, ph: [r() * 6.28, r() * 6.28], hits: 0, clangs: 0, down: null, hist: [] };
}
function resetPass(d) {
  d.a = TUNE.up; d.held = 0; d.press = 0; d.hold = false; d.locked = false; d.lockAge = 9; d.moved = false;
  d.scrape = 0; d.dug = false; d.lid.t = -1; d.lid.cool = 0; d.hist.length = 0; d.quit = false; d.scraping = false;
}
const bobOf = (d, t) => {
  const k = d.w / 100, A = 0.012 + 0.25 * (d.sway || 1) * Math.pow(k, 1.4);
  return A * (Math.sin(5.4 * t + d.ph[0]) + 0.5 * Math.sin(10.1 * t + d.ph[1])) / 1.3;
};
function tipOf(b, d) {
  const h = heightAt(d.a) + bobOf(d, b.time) * clamp((TUNE.up - d.a) / 30, 0, 1);
  return Math.max(TUNE.road, h);
}
const lidHeight = (d) => d.lids ? d.lids[d.lid.pos === 'low' ? 1 : 0] : d.lid.pos === 'low' ? TUNE.lidLow : TUNE.lidHigh;
const upAt = (d) => d.up || TUNE.lidUp, stayTo = (d) => d.stay || TUNE.lidStay, endAt = (d) => stayTo(d) + TUNE.lidEnd - TUNE.lidStay;
const lidOut = (d) => d.lid.t < 0 ? 0 : d.lid.t < stayTo(d) ? smooth(d.lid.t / Math.max(0.06, upAt(d))) : 1 - smooth((d.lid.t - stayTo(d)) / (endAt(d) - stayTo(d)));

function create(o) {
  o = o || {};
  const r = rng(o.seed || (Math.random() * 1e9) | 0);
  const b = { level: LEVELS[o.level || 'normal'], levelId: o.level || 'normal', r, time: 0, pass: 0, phase: 'wait', T: 0, T0: 0,
    you: rider('you', r), foe: rider('foe', r), ev: [], after: 0, result: null, beat: 0.6, teach: !!o.teach, ai: null,
    foeInput: null, log: [], habit: [], foeId: o.foe || 'kevin', F: FOES[o.foe || 'kevin'], stance: null, act: 'foe' };
  const L = b.level; Object.assign(b.you, { up: L.up, stay: L.stay, grace: L.grace, steady: L.steady, sway: L.sway, lidCost: L.lidCost });
  b.foe.lids = b.F.lid; if (b.F.two) b.foe2 = rider('foe2', r);
  startPass(b);
  return b;
}

function startPass(b) {
  const L = b.level;
  b.pass++;
  if (b.pass > 1) for (const d of [b.you, b.foe]) d.w = Math.max(0, d.w - (b.pass > 7 ? 0 : TUNE.recover));
  resetPass(b.you); resetPass(b.foe); if (b.foe2) resetPass(b.foe2);
  b.T0 = b.T = Math.max(3.1, L.pass + b.F.pass - L.quick * (b.pass - 1) + (b.teach ? 0.6 : b.r.r(-0.25, 0.35)));
  b.beat = b.teach ? 0.6 : clamp(b.T0 / 7.5, 0.44, 0.62);
  b.phase = 'ride'; b.after = 0; b.contact = null; b.early = null; b.act = 'foe'; b.stanceOn = false;
  b.ai = planFoe(b);
  b.ev.push({ k: 'pass', n: b.pass });
}

// Each opponent picks where to swing, when to lock, and how to carry the lid.
function planFoe(b) {
  const L = b.level, F = b.F, r = b.r, mul = L.sink * F.sink;
  let zone = 'head';
  if (F.aims) { let q = r(); for (const [z, p] of F.aims) { if (q < p) { zone = z; break; } q -= p; } }
  else { // Kevin: the head, until that stops working
    const low = L.low + (b.pass > 3 ? L.learn * 0.4 : 0) + (b.levelId === 'hard' ? Math.min(0.3, 0.1 * b.you.clangs) : 0);
    if (b.pass > L.kind * 2 && r() < low) zone = r() < 0.5 ? 'chest' : 'wheel';
    if (b.you.w >= TUNE.spoke && b.levelId === 'hard' && r() < L.learn) zone = 'wheel';
  }
  if (b.teach) zone = 'head';
  const mid = { head: 1.64, chest: 1.14, wheel: 0.5 };
  const aim = clamp(mid[zone] + r.n() * L.aimSd * (b.teach ? 0 : 1), 0.24, 2.3);
  const lockT = F.lead + Math.max(L.settle, b.teach ? 1.4 : F.two ? r.r(0.95, 1.3) + L.reveal - 0.76 : r() < L.lateP ? r.r(0.12, 0.40) : r.r(0.45, 1.3));
  const feint = !b.teach && !F.two && !F.lead && zone !== 'head' && r() < L.feint * 2;
  const p = { zone, aim, lockT, step: 0, guard: !b.teach && b.pass > L.kind && r() < L.guard, guardT: 0.175 + r.n() * L.guardSd, pos: null, feint, mul };
  if (feint) { p.stopAt = 1.7; p.start = holdFor(1.7, mul) + 0.9; p.again = holdFor(aim, mul, degFor(1.7), 1) + 0.16; }
  else p.start = holdFor(aim, mul) + lockT;
  p.start = Math.min(p.start, b.T0 - 0.25);
  // How he carries the lid. A CLANG numbs his arm, and hitting him in one place makes him cover it.
  const last = b.habit.length ? b.habit[b.habit.length - 1] : null, n = b.habit.length;
  const mid2 = (b.F.lid[0] + b.F.lid[1]) / 2, same = n > 1 && (b.habit[n - 1] > mid2) === (b.habit[n - 2] > mid2);
  if (b.teach) p.stance = 'low';
  else if (r() < L.open + (b.numb ? 0.45 : 0) + (b.pass <= L.kind ? 0.25 : 0)) p.stance = 'open';
  else if (last != null && r() < 0.5 + L.learn * (same ? 1.15 : 0.6)) p.stance = last > mid2 ? 'high' : 'low';
  else p.stance = r() < 0.5 ? 'high' : 'low';
  if (p.stance === 'open') p.guard = false;
  p.follow = r() < L.keep; b.numb = false; b.stance = p.stance;
  if (F.two) { // one high, one low, and an argument about it
    const up = r() < 0.5; p.aims = [mid.head, mid.wheel].map((v) => clamp(v + r.n() * L.aimSd, 0.24, 1.9)); if (up) p.aims.reverse();
    p.agree = b.levelId !== 'easy' && b.pass > 2 && r() < 0.16; if (p.agree) p.aims[1] = p.aims[0];
    p.win = r() < 0.5 ? 0 : 1; p.quitT = L.reveal + r.r(-0.08, 0.08); p.starts = p.aims.map((v) => Math.min(b.T0 - 0.25, holdFor(v, mul) + lockT));
  }
  return p;
}
function foeThink(b) {
  const p = b.ai, f = b.foe, L = b.level, r = b.r, out = { hold: false, lid: null };
  if (p.aims) { out.hold = b.T <= p.starts[0] && heightAt(f.a) > p.aims[0] && !f.quit; }
  else {
    const nominal = heightAt(f.a);
    if (p.feint) {
      if (p.step === 0 && b.T <= p.start) p.step = 1;
      if (p.step === 1) { if (nominal > p.stopAt) out.hold = true; else p.step = 2; }
      if (p.step === 2 && b.T <= p.again) p.step = 3;
      if (p.step === 3) { if (nominal > p.aim) out.hold = true; else p.step = 4; }
    } else {
      if (p.step === 0 && b.T <= p.start) p.step = 1;
      if (p.step === 1) { if (nominal > p.aim) out.hold = true; else p.step = 2; }
    }
  }
  if (p.guard && !p.pos && b.T <= Math.max(0.05, p.guardT) + 0.12) {
    // usually where he already has it; sometimes he moves it to where your broom was a moment ago
    if (p.follow) p.pos = p.stance;
    else { const h = b.you.hist, i = h.length - 1 - Math.round((L.see - 0.12) * 60); p.pos = (i >= 0 ? h[i] : 3) + r.n() * 0.1 < (b.F.lid[0] + b.F.lid[1]) / 2 ? 'low' : 'high'; }
  }
  if (p.guard && p.pos && !p.done && b.T <= p.guardT) { p.done = true; out.lid = p.pos; }
  return out;
}
// the tandem's argument: at quitT one of them gives up and yanks his broom out of the way
function bicker(b, dt, mul) {
  const p = b.ai, f = b.foe, g = b.foe2, R = [f, g];
  control(b, g, { hold: b.T <= p.starts[1] && heightAt(g.a) > p.aims[1] && !g.quit, lid: null }, dt, mul);
  for (const d of R) if (d.lockAge > 0.8) d.lockAge = 0.8; // nobody's arm gets tired, they're too busy
  if (!p.quit && b.T <= p.quitT) { p.quit = true; b.act = p.win ? 'foe2' : 'foe'; if (!p.agree) { R[1 - p.win].quit = true; b.ev.push({ k: 'giveup', who: R[1 - p.win].name, T: b.T }); } else b.ev.push({ k: 'agree' }); }
  for (const d of R) if (d.quit) d.a = Math.min(TUNE.up, d.a + 175 * dt);
}

function control(b, d, inp, dt, mul) {
  const was = d.hold;
  d.hold = !!inp.hold && !d.dug;
  if (d.hold && !was) { d.press = 0; b.ev.push({ k: 'lower', who: d.name }); }
  if (d.hold) {
    d.a -= pace(d.held, d.press) * mul * dt; d.held += dt; d.press += dt; d.moved = true; d.locked = false;
  } else if (was) { d.locked = true; d.lockAge = 0; b.ev.push({ k: 'lock', who: d.name, h: heightAt(d.a) }); }
  else if (d.locked) {
    d.lockAge += dt;
    const st = d.steady || TUNE.steady; if (d.lockAge > st) {
      const k = clamp((d.lockAge - st) / 1.5, 0, 1);
      d.a -= (TUNE.droop[0] + (TUNE.droop[1] - TUNE.droop[0]) * k) * dt;
    }
  }
  const floor = degFor(TUNE.road);
  if (d.a < floor) d.a = floor;
  const h = heightAt(d.a);
  if (h <= TUNE.scrape) {
    if (!d.scraping) { d.scraping = true; b.ev.push({ k: 'scrape', who: d.name }); }
    if (d.hold && h <= TUNE.road + 0.001) d.scrape += dt;
    if (d.scrape >= (d.grace || TUNE.grace) && !d.dug) d.dug = true;
  } else d.scraping = false;
  // lid
  const l = d.lid;
  if (l.cool > 0) l.cool -= dt;
  if (l.t >= 0) { l.t += dt; if (l.t > endAt(d)) { l.t = -1; l.cool = TUNE.lidCool; } }
  if (inp.lid) {
    if (l.t < 0 && l.cool <= 0) { l.t = 0; l.pos = inp.lid; d.w = Math.min(99, Math.max(d.w, 0) + (d.lidCost == null ? TUNE.lidCost : d.lidCost)); b.ev.push({ k: 'lid', who: d.name, pos: inp.lid }); }
    else if (l.t >= 0 && l.t < 0.2 && l.pos !== inp.lid) { l.pos = inp.lid; b.ev.push({ k: 'lidswap', who: d.name, pos: inp.lid }); }
  }
}

function judge(b, atk, def, perfectWin, mul) {
  const foeDef = def === b.foe, F = foeDef ? b.F : FOES.kevin, tip = tipOf(b, atk), Z = zoneIn(F, tip), z = Z[0], l = def.lid;
  const o = { who: atk.name, tip, zone: z, dmg: 0, late: false, limp: false, kind: 'hit' };
  if (!atk.moved || Z[2] === 0) { o.kind = 'whiff'; return o; }
  const up = l.t >= upAt(def) && l.t <= stayTo(def);
  if (up && Math.abs(tip - lidHeight(def)) <= TUNE.lidR) { o.kind = l.t <= perfectWin ? 'clang' : 'block'; return o; }
  if (typeof Z[2] === 'string') { o.kind = 'snag'; o.by = Z[2]; return o; }
  // lid was tried but not there in time or in the wrong place
  o.missLid = l.t >= 0 ? (up ? 'place' : l.t < upAt(def) ? 'late' : 'early') : l.cool > 0 ? 'early' : null;
  let d = foeDef ? Z[2] * F.hurt : { head: 33, chest: 24, wheel: 13 }[z];
  if (atk.hold) { d *= TUNE.limp; o.limp = true; }
  else if (atk.lockAge <= TUNE.late) { d *= TUNE.lateBonus; o.late = true; }
  if (foeDef && b.stance !== 'open' && !up && Math.abs(tip - F.lid[b.stance === 'low' ? 1 : 0]) <= TUNE.lidR) { d *= TUNE.glance; o.glance = true; }
  o.dmg = d * mul;
  if (!o.glance && def.w >= TUNE.spoke && /wheel/.test(z)) o.throw = true;
  return o;
}
const add = (d, v) => { d.w = clamp(d.w + v, 0, 120); };
function apply(b, o, atk, def) {
  if (o.kind === 'hit') { add(def, o.dmg); atk.hits++; }
  else if (o.kind === 'clang') { add(atk, def === b.you ? b.level.clang : TUNE.clang); def.clangs++; if (def === b.you) b.numb = true; }
  else if (o.kind === 'block') { add(def, TUNE.block); add(atk, TUNE.blockBack); }
  else if (o.kind === 'snag') add(atk, b.level.snag);
  else add(atk, TUNE.whiff);
}
function tumble(o, def, atk) {
  if (o.throw) def.down = 'over';
  else if (def.w >= 100 && !def.down) def.down = o.kind === 'hit' ? (/wheel/.test(o.zone) ? 'over' : 'back') : 'tip';
  if (atk.w >= 100 && !atk.down) atk.down = 'tip';
}
// his swing; the wobble always belongs to the bike (b.foe), whichever of them is swinging
function foeStrike(b) {
  const at = b.act === 'foe2' ? b.foe2 : b.foe; at.w = b.foe.w;
  const c = judge(b, at, b.you, b.level.perfect, b.level.dmgIn * b.F.dmg * (b.ai.agree ? 1.35 : 1));
  c.rider = at.name; c.who = 'foe'; if (b.ai.agree) c.agree = true;
  apply(b, c, b.foe, b.you); return c;
}
function resolve(b) {
  const y = b.you, f = b.foe;
  let c = b.early; if (!c) c = foeStrike(b);
  const a = judge(b, y, f, TUNE.perfect, b.level.dmgOut); apply(b, a, y, f);
  if (!b.early) tumble(c, y, f); tumble(a, f, y);
  for (const d of [y, f]) if (d.down) d.w = Math.max(100, d.w);
  if (a.kind !== 'whiff') { b.habit.push(a.tip); if (b.habit.length > 4) b.habit.shift(); }
  b.contact = { you: a, foe: c, early: !!b.early };
  b.log.push({ pass: b.pass, you: a.kind + ':' + a.zone, foe: c.kind + ':' + c.zone });
  b.ev.push({ k: 'contact', you: a, foe: c, early: !!b.early });
  finish(b);
}
function finish(b) {
  b.endT = Math.max(0, b.T); b.phase = 'after'; b.after = 0; b.T = 0;
  const y = b.you.down, f = b.foe.down;
  if (y || f) { b.result = y && f ? 'draw' : y ? 'lose' : 'win'; b.ev.push({ k: 'fall', you: y, foe: f, result: b.result }); }
}

function step(b, dt, inp) {
  b.time += dt;
  if (b.phase === 'ride') {
    const before = b.T;
    b.T -= dt;
    const L = b.level, ld = b.F.lead;
    // the last drumbeat lands when the ring closes, so tapping along is in time (on Hard it lands on the hit)
    const cue = L.ring || 0, n0 = Math.floor((before - ld - cue) / b.beat), n1 = Math.floor((b.T - ld - cue) / b.beat);
    if (n1 < n0 && b.T > ld && n0 >= (cue ? 0 : 1) && n0 <= 5) b.ev.push({ k: 'beat', n: n0 + (cue ? 1 : 0) });
    if (!b.stanceOn && (b.teach || b.T <= L.stanceT)) { b.stanceOn = true; b.ev.push({ k: 'stance', pos: b.stance }); }
    control(b, b.you, inp || {}, dt, L.sink);
    control(b, b.foe, b.foeInput ? b.foeInput(b) : foeThink(b), dt, L.sink * b.F.sink);
    if (b.foe2) bicker(b, dt, L.sink * b.F.sink);
    b._h = (b._h || 0) + dt;
    while (b._h >= 1 / 60) { b._h -= 1 / 60; b.you.hist.push(tipOf(b, b.you)); b.foe.hist.push(tipOf(b, b.foe)); if (b.foe2) { b.foe2.w = b.foe.w; b.foe2.hist.push(tipOf(b, b.foe2)); } }
    if (b.you.dug || b.foe.dug) {
      const d = b.you.dug ? b.you : b.foe, o = b.you.dug ? b.foe : b.you;
      d.down = 'vault'; d.w = 100;
      // a vault at the very end lands on the other rider
      if (b.T < 0.62) { o.down = 'back'; o.w = 100; b.ev.push({ k: 'vaulthit', who: d.name }); }
      b.vaultT = b.T;
      b.ev.push({ k: 'vault', who: d.name, T: b.T });
      finish(b); return;
    }
    if (ld > 0 && !b.early && b.T <= ld) { // his longer broom gets there first
      const c = b.early = foeStrike(b); tumble(c, b.you, b.foe);
      b.ev.push({ k: 'early', foe: c });
      if (b.you.down || b.foe.down) { for (const d of [b.you, b.foe]) if (d.down) d.w = Math.max(100, d.w); b.contact = { you: null, foe: c, early: true }; b.log.push({ pass: b.pass, you: 'none', foe: c.kind + ':' + c.zone }); finish(b); return; }
    }
    if (b.T <= 0) resolve(b);
  } else if (b.phase === 'after') {
    b.after += dt;
    for (const d of [b.you, b.foe]) { const l = d.lid; if (l.t >= 0) { l.t += dt; if (l.t > endAt(d)) l.t = -1; } }
    if (b.after >= TUNE.after && !b.result) startPass(b);
  }
}

root.KNCore = { TUNE, LEVELS, FOES, zoneIn, create, step, startPass, tipOf, heightAt, degFor, holdFor, lidOut, lidHeight, bobOf, rng, clamp, smooth };
})(typeof window !== 'undefined' ? window : globalThis);

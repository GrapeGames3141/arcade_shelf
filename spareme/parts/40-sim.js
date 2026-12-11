// ---------- simulation: the ball, the pins (while they run and after they fall), loose props, and how everything collides ----------
// Gameplay randomness uses the seeded rnd(); Math.random() is only for looks. EV(name, ...) reports events to 50-game.js (sound, sparks, stats).
const G = {
  phase: 'menu', pt: 0, t: 0, paused: false, diff: 1, practice: false, fi: 0, ri: 0, fr: FRAMES[0],
  sheet: [], pins: [], props: [], hballs: [], walls: [], bubs: [], pops: [], aimX: 0.35, rack: [],
  roll: { t: 0, fallen: [], startUp: [], gutter: false, hops: 0, stomps: 0, action: 0, debris: 0, slips: 0, endT: -1, why: '' },
  stats: {}, strikesRun: 0, bot: false, seed: 1, herd: [], slowT: 0, log: null
};
const VCRUISE = 10.5, VMAX = 16, VMIN = 6.2, STEER = 15, HOPV = 6.6, LAUNCHV = 11.5, KNOCK = 2.1;
const BALL = { x: 0, s: -3, y: 0, vx: 0, vs: 0, vy: 0, air: false, gutter: false, gx: 0, hopCd: 0, R: new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]), inPit: false, done: false, launched: false, sq: 0, hitT: 9 };
function resetBall(x) { Object.assign(BALL, { x, s: -3, y: 0, vx: 0, vs: 0, vy: 0, air: false, gutter: false, gx: 0, hopCd: 0, inPit: false, done: false, launched: false, sq: 0, hitT: 9 }); }

// ----- the ball -----
function ballStep(dt, inp) {
  const b = BALL, D = DIFFS[G.diff], L = G.fr.L;
  if (b.done || !b.launched) return;
  b.hopCd = Math.max(0, b.hopCd - dt); b.sq = damp(b.sq, 0, 14, dt); b.hitT += dt;
  if (b.inPit) { b.vy -= GRAV * dt; b.y += b.vy * dt; b.s += b.vs * dt * 0.6; b.x += b.vx * dt * 0.3; rotBall(b.R, -1, 0, 0, b.vs * dt / BR); if (b.y < -2.6) b.done = true; return; }
  const steer = inp.steer, thr = inp.thr;
  if (b.gutter) {
    b.x = damp(b.x, b.gx, 14, dt); b.vx = 0; b.y = damp(b.y, -0.3, 16, dt); b.vs = appr(b.vs, 12.5, 4 * dt); b.s += b.vs * dt;
  } else {
    if (!b.air) {
      const oil = slickAt(b.x, b.s);
      const tgt = thr > 0.05 ? lerp(VCRUISE, VMAX, thr) : thr < -0.05 ? lerp(VCRUISE, VMIN, -thr) : VCRUISE;
      const acc = b.vs < tgt ? (thr > 0.05 ? 5.5 : 3.2) * (oil ? 0.5 : 1) : (thr < -0.05 ? 9 : 1.3) * (oil ? 0.4 : 1);
      b.vs = appr(b.vs, tgt, acc * dt);
      const grip = (oil ? 0.26 : 1) * (1 - 0.3 * clamp((b.vs - VCRUISE) / (VMAX - VCRUISE), 0, 1));
      b.vx += steer * STEER * grip * dt; b.vx *= Math.exp(-(oil ? 0.3 : 2.1) * dt);
      // a little help near the edge, unless the player is pushing outward on purpose (that is how you line up a lane hop)
      if (D.assist && b.s > 0) { const lx = b.x - laneOf(b.x) * PITCH, sd = Math.sign(lx), near = (Math.abs(lx) - (HALF - 0.85)) / 0.85;
        if (near > 0 && steer * sd < 0.45) { b.vx -= sd * 10 * near * dt; if (b.vx * sd > 0) b.vx *= Math.exp(-6 * near * dt); } }
      if (inp.hop && b.hopCd <= 0) { b.air = true; b.vy = HOPV; b.hopCd = 0.3; b.vx = hopVx(b.vx, steer); G.roll.hops++; EV('hop'); }
    } else { b.vy -= GRAV * dt; b.vx += steer * STEER * 0.2 * dt; }
    b.x += b.vx * dt; b.s += b.vs * dt;
    if (b.air) { b.y += b.vy * dt; if (b.y <= 0 && b.vy < 0) ballLand(); } else ballEdge();
    const wx = WALLX - BR; if (Math.abs(b.x) > wx) { b.x = Math.sign(b.x) * wx; b.vx *= -0.4; }
  }
  const wvx = b.vx, wvz = -b.vs, sp = hyp(wvx, wvz); if (sp > 0.01) rotBall(b.R, wvz / sp, 0, -wvx / sp, sp * dt / BR);
  if (b.s > L + 0.15 && b.y <= 0.35 && !b.inPit) { b.inPit = true; b.air = true; EV('pit'); }
}
// a hop is a leap in the steered direction, capped so its length is predictable (about half a lane at most)
const HOP_T = 2 * HOPV / GRAV;
function hopVx(vx, steer) { return Math.abs(steer) > 0.3 ? clamp(vx + Math.sign(steer) * 2.4, -5.2, 5.2) : clamp(vx, -5.2, 5.2); }
// where a hop started now would come down: [x, ok] (ok = on a lane, not in a gutter)
function hopLanding(steer) {
  const b = BALL, x = b.x + hopVx(b.vx, steer) * HOP_T + 0.5 * steer * STEER * 0.2 * HOP_T * HOP_T, lx = x - laneOf(x) * PITCH;
  return [x, Math.abs(lx) < HALF - 0.05 || DIFFS[G.diff].bumpers || b.s + b.vs * HOP_T > G.fr.L];
}
function ballEdge() {
  const b = BALL; if (b.s < 0 || b.s > G.fr.L) return;
  const cx = laneOf(b.x) * PITCH, lx = b.x - cx, sd = Math.sign(lx);
  if (DIFFS[G.diff].bumpers) { const lim = HALF - BR - 0.12; if (Math.abs(lx) > lim) { b.x = cx + sd * lim; if (b.vx * sd > 0) { EV('bumper', b.x + sd * BR, b.s, Math.abs(b.vx)); b.vx = -b.vx * 0.6 - sd * 0.8; } } return; }
  if (Math.abs(lx) > HALF + 0.04) { b.gutter = true; b.gx = cx + sd * (HALF + GUT / 2); G.roll.gutter = true; EV('gutter'); }
}
function ballLand() {
  const b = BALL, imp = -b.vy; b.y = 0; b.vy = 0; b.air = false; b.sq = clamp(imp / 16, 0, 0.42); b.vx *= 0.45;   // the landing bites: sideways speed is mostly lost
  if (b.s > 0 && b.s < G.fr.L) {
    const cx = laneOf(b.x) * PITCH, lx = b.x - cx, sd = Math.sign(lx);
    if (Math.abs(lx) > HALF - 0.02) {
      if (DIFFS[G.diff].bumpers) { b.air = true; b.vy = 4.6; b.vx = -sd * 3.4; EV('bumper', b.x, b.s, 4); return; }   // gutter guards bounce the ball back
      b.gutter = true; b.gx = cx + sd * (HALF + GUT / 2); G.roll.gutter = true; EV('gutter'); return;
    }
  }
  EV('land', imp);
  if (imp > 4) {   // coming down hard flattens whoever is underneath
    let n = 0;
    for (const p of G.pins) if (p.st === 'up') { const dx = p.x - b.x, ds = p.s - b.s, d = hyp(dx, ds);
      if (d < 1.5) { const k = 1 / (d || 0.01); knockPin(p, dx * k * 4.5 + b.vx * 0.5, ds * k * 4.5 + b.vs * 0.6, 3.6, 'stomp'); n++; }
      else if (d < 2.8 && p.stagger <= 0) { p.stagger = 0.5; p.vx *= 0.3; p.vs *= 0.3; }   // the shock leaves the ones nearby wobbling
    }
    for (const o of G.props) { const dx = o.x - b.x, ds = o.s - b.s, d = hyp(dx, ds); if (d < 1.15 && !(o.hard && o.standing)) { const k = 1 / (d || 0.01); o.vx += dx * k * 4; o.vs += ds * k * 4 + b.vs * 0.4; o.vy = 3.5; wakeBody(o); } }
    if (n) { G.roll.stomps += n; EV('stomp', n); }
  }
}

// ----- pins -----
const LINES = {
  wake: ['?!', 'WAIT', 'IT IS REAL?!', 'UH OH', 'NOT THE BALL'], flee: ['RUN!', 'AAAH!', 'SCATTER!', 'NOT AGAIN!', 'USE THE LEGS!', 'SPARE ME!', 'GO GO GO', 'EVERY PIN FOR HIMSELF'],
  safe: ['MISSED ME!', 'TOO SLOW!', 'HA!', 'BYE NOW', 'NICE HOOK'], hop: ['EXCUSE ME', 'NEW LANE!', 'COMING THROUGH'], sneak: ['shh', 'act natural', 'tiptoe'],
  caught: ['IT SAW US!', 'ABORT!', 'PLAN B!'], slip: ['WHOA', 'WET FLOOR?!', 'WHO MOPPED?!'], hide: ['it cannot see us', 'stay down', 'shh'],
  ko: ['oof', 'ow', 'my neck', 'worth it', 'tell the rack'], cheer: ['STILL STANDING!', 'WE LIVE!', 'UNDEFEATED', 'SPARED!'], ball: ['FIRE!', 'RETURN TO SENDER', 'HEADS UP!']
};
function say(p, kind, force) {
  if (!force && (G.bubs.length >= 3 || G.bubs.some(q => q.p === p))) return;
  const L = LINES[kind]; G.bubs = G.bubs.filter(q => q.p !== p); G.bubs.push({ p, text: L[Math.floor(Math.random() * L.length)], t: 1.5, kind });
}
function sayText(p, text, dur = 1.7) { G.bubs = G.bubs.filter(q => q.p !== p); G.bubs.push({ p, text, t: dur, kind: 'chat' }); }
function makePins() {
  G.pins = [];
  for (let n = 1; n <= 10; n++) { const row = n === 1 ? 0 : n <= 3 ? 1 : n <= 6 ? 2 : 3, i = n - [1, 2, 4, 7][row];
    G.pins.push({ n, row, sx0: (i - row / 2) * PIN_SP, ss0: row * PIN_SP * 0.866, st: 'out', x: 0, s: 0, y: 0, vx: 0, vs: 0, vy: 0, ph: n * 2.399 % TAU }); }
}
// stand the pins whose flag is set on their spots
function rackPins(up) {
  const F = G.fr;
  for (const p of G.pins) {
    const on = up[p.n - 1];
    Object.assign(p, { st: on ? 'up' : 'out', x: p.sx0, s: F.rack + p.ss0, y: 0, vx: 0, vs: 0, vy: 0, lane: 0, fa: Math.PI, ma: 0, run: 0, legs: F.ai.freeze ? 0 : 1, expr: F.ai.freeze ? 'sleep' : 'calm', pose: 'idle',
      alarm: false, alarmT: 0, safe: false, role: 'pack', side: 0, hop: null, hopY: 0, jT: 0, stagger: 0, slipT: 0, sq: 0, wob: 0, lookX: 0, lookY: 0, dT: 0, dS: 0, king: !!(F.king && p.n === 1),
      sneaking: false, hopped: false, sneakAt: 0, hid: false, hx: 0, hs: 0, wall: -1, fleeV: 0, jx: 0, rest: false, restT: 0, tum: 0, tumV: 0, spin: 0, spinV: 0, cause: '',
      spd: 0.94 + 0.13 * rnd(), nerve: 0.8 + 0.45 * rnd() });
    if (p.king) { p.spd = 1.1; p.nerve = 1.3; }
  }
}
// roles for this roll: who splits, who sneaks, who hides
function assignRoles() {
  const A = G.fr.ai, ups = G.pins.filter(p => p.st === 'up');
  for (const p of ups) { p.role = 'pack'; p.fleeV = A.flee || 0; p.alarmT = A.freeze ? 0 : 0.12 + 0.5 * rnd(); }
  if (A.split) for (const p of ups) { p.role = 'split'; p.side = (p.sx0 < -0.01 || p.n === 1) ? -1 : 1; p.fleeV = p.side < 0 ? A.split[0] : A.split[1]; p.jx = (rnd() - 0.5) * 0.9; }
  if (A.sneak) {
    const side = A.sneak.side === 'alt' ? ((G.ri + G.fi) % 2 ? 1 : -1) : A.sneak.side;
    const c = ups.filter(p => !p.king).sort((a, b) => (b.sx0 - a.sx0) * side || b.ss0 - a.ss0).slice(0, A.sneak.n);
    c.forEach((p, i) => { p.role = 'sneak'; p.side = side; p.sneakAt = A.sneak.at + i * 0.16; });
  }
  if (A.hide && G.walls.length) for (const p of ups) { p.role = 'hide'; p.fleeV = A.flee * 1.1; }
}
// frames with barricades: the pins start the roll already crouched behind them (called after rackPins)
function hidePins() {
  if (!G.fr.ai.hide || !G.walls.length) return;
  const by = G.pins.filter(p => p.st === 'up').sort((a, b) => a.n - b.n), per = Math.ceil(by.length / G.walls.length);
  // a huddle one hop behind each barricade: three in front, two behind, so one good landing flattens most of them
  const SPOT = [[0, 2.6], [-1.1, 2.75], [1.1, 2.75], [-0.55, 3.75], [0.55, 3.75], [0, 4.7]];
  by.forEach((p, i) => { const wi = Math.min(G.walls.length - 1, Math.floor(i / per)), w = G.walls[wi], k = (i - wi * per) % SPOT.length;
    p.wall = wi; p.hx = SPOT[k][0]; p.hs = w.s + SPOT[k][1]; p.x = p.hx; p.s = p.hs; p.hid = true; p.pose = 'cower'; p.expr = 'cower'; });
}
const pinBottom = p => p.y + (p.hopY || 0);
function knockPin(p, vx, vs, vy, cause) {
  if (p.st !== 'up') return;
  p.st = 'down'; p.y = Math.max(0, pinBottom(p)); p.hopY = 0; p.hop = null; p.vx = vx; p.vs = vs; p.vy = vy; p.rest = false; p.restT = 0;
  const sp = hyp(vx, vs); if (sp > 0.5) p.fa = Math.atan2(vx, vs);
  p.tum = 0; p.tumV = clamp(sp * 1.5, 3.5, 15); p.spin = 0; p.spinV = (rnd() - 0.5) * 14; p.expr = 'ko'; p.legs = 1; p.cause = cause; p.wob = 0; p.sq = 0;
  G.roll.fallen.push(p.n); G.roll.lastFall = G.roll.t;
  if (cause === 'pin') G.roll.action++; else if (['box', 'sign', 'bucket', 'horse', 'hball'].includes(cause)) G.roll.debris++;
  if (Math.random() < 0.3) say(p, cause === 'slip' ? 'slip' : 'ko');
  EV('pindown', p, cause);
}
function pinHopStart(p, side) {
  const cx2 = (p.lane + side) * PITCH; p.hop = { t: 0, dur: 0.62, x0: p.x, x1: cx2 - side * (HALF - 0.8 - rnd() * 0.9), lane1: p.lane + side }; p.sq = -0.2; say(p, 'hop'); EV('pinhop', p);
}
function pinUp(p, dt) {
  const b = BALL, F = G.fr, A = F.ai, D = DIFFS[G.diff], L = F.L, roll = G.phase === 'roll';
  p.legs = appr(p.legs, (p.alarm || !A.freeze) ? 1 : 0, dt * 7); p.sq = damp(p.sq, 0, 12, dt); p.dT -= dt;
  if (p.jT > 0) { p.jT -= dt; const u = clamp(1 - p.jT / 0.5, 0, 1); p.hopY = 4 * 1.25 * u * (1 - u); if (p.jT <= 0) { p.hopY = 0; p.sq = 0.25; } }
  if (p.stagger > 0) {
    p.stagger -= dt; p.wob = Math.sin(p.stagger * 30) * 0.28 * Math.min(1, p.stagger * 3); const k = Math.exp(-5 * dt); p.vx *= k; p.vs *= k; p.x += p.vx * dt; p.s += p.vs * dt; p.run += dt * 9;
    if (floorAt(p.x, p.s) < -0.1) knockPin(p, p.vx, p.vs, 0, 'gutter'); return;
  }
  p.wob = damp(p.wob, 0, 8, dt);
  if (p.hop) {
    const h = p.hop; h.t += dt; const u = Math.min(1, h.t / h.dur); p.x = lerp(h.x0, h.x1, u); p.hopY = 4 * 0.95 * u * (1 - u); p.s += p.vs * dt * 0.7; p.run += dt * 16; p.ma = Math.atan2(h.x1 - h.x0, 2);
    if (u >= 1) { p.lane = h.lane1; p.hop = null; p.hopY = 0; p.sq = 0.3; p.hopped = true; p.vx = 0; if (p.role === 'sneak') { p.sneaking = true; say(p, 'sneak'); } }
    return;
  }
  const live = roll && b.launched && !b.done && !b.inPit && !b.gutter, ds = p.s - b.s, ahead = ds > -0.9;
  if (roll && !p.alarm) {
    if (A.freeze) { if (b.launched && ds < 16) { p.alarm = true; p.expr = 'scared'; p.pose = 'panic'; p.sq = 0.3; say(p, 'wake'); EV('wake', p); } }
    else if ((p.alarmT -= dt) <= 0) { p.alarm = true; p.expr = 'scared'; p.pose = 'panic'; p.sq = 0.22; if (rnd() < 0.3) say(p, 'flee'); EV('wake', p); }
  }
  let dvx = 0, dvs = 0;
  const oil = slickAt(p.x, p.s);
  if (p.alarm && live && ahead) {
    let fleeV = (p.fleeV || 0) * p.spd * D.spd;
    const sameLane = laneOf(b.x) === p.lane;
    if (p.role === 'sneak') {
      if (!p.hopped && G.roll.t >= p.sneakAt && LANES.includes(p.lane + p.side)) { pinHopStart(p, p.side); return; }
      if (p.sneaking) { if (sameLane && ds < 8.5) { p.sneaking = false; p.role = 'pack'; p.pose = 'panic'; p.expr = 'scared'; say(p, 'caught', true); } else { fleeV = A.sneak.speed; p.pose = 'sneak'; p.expr = 'sneak'; } }
    }
    if (p.role === 'hide') {
      const w = G.walls[p.wall];
      if (w.broken || b.s > w.s - 0.2) { p.role = 'pack'; p.pose = 'panic'; p.expr = 'scared'; p.hid = false; if (rnd() < 0.5) say(p, 'caught'); }
      else if (!p.hid) { const tx = p.hx - p.x, ts = p.hs - p.s, d = hyp(tx, ts); if (d < 0.25) { p.hid = true; p.pose = 'cower'; p.expr = 'cower'; if (rnd() < 0.3) say(p, 'hide'); } else { dvx = tx / d * fleeV; dvs = ts / d * fleeV; } fleeV = 0; }
      else { fleeV = 0; p.pose = 'cower'; if (b.air && ds < 7) { p.expr = 'scared'; p.lookY = 1; } else p.expr = 'cower'; }
    }
    if (p.role !== 'hide') dvs = fleeV;
    // sidestep when the ball is nearly on them
    const rel = Math.max(2, b.vs - p.vs), tti = ds / rel;
    if (A.dodgeT && p.role !== 'hide' && (sameLane || Math.abs(b.x - p.x) < 2.4) && ds > 0 && tti < A.dodgeT * p.nerve * D.dodge) {
      const bx = b.x + b.vx * Math.min(tti, 0.45), off = p.x - bx;
      if (Math.abs(off) < BR + PIN_R + 0.4) {
        if (p.dT <= 0) {   // decide once per scare: most step aside, some freeze, a few go the wrong way
          let sd = off >= 0 ? 1 : -1; if (Math.abs(off) < 0.12) sd = p.ph > Math.PI ? 1 : -1;
          const cx = p.lane * PITCH, room = sd > 0 ? cx + HALF - p.x : p.x - (cx - HALF); if (room < 0.75) sd = -sd;
          const u = rnd(), pd = (A.dodgeP || 0.8) * (0.85 + 0.15 * D.dodge); p.dS = u > pd ? 0 : u < 0.1 ? -sd : sd; p.dT = 0.45 + 0.3 * rnd(); if (p.dS) p.sq = -0.15;
        }
        dvx += p.dS * A.dodgeV * p.spd * D.dodge; if (p.pose !== 'panic') { p.pose = 'panic'; p.expr = 'scared'; }
      }
    }
    if (p.role === 'split') { const tx = p.lane * PITCH + p.side * (HALF - 0.9) + p.jx * 0.6; dvx += clamp((tx - p.x) * 2.4, -3.2, 3.2); }
    if (A.zig && p.role === 'pack' && dvs > 3) dvx += Math.sin(G.roll.t * 2.6 + p.ph) * A.zig;
    if (p.role === 'pack' && dvs > 3 && G.herd[p.lane + 2] !== undefined) dvx += clamp((G.herd[p.lane + 2] - p.x) * 0.4, -1, 1);   // frightened pins bunch together
    // vault anything in the way: barricades ahead, house balls coming back
    if (p.jT <= 0) {
      for (const o of G.props) if (o.standing && (o.kind === 'box' || o.kind === 'horse') && o.s - p.s > 0 && o.s - p.s < 0.3 + dvs * 0.22 && Math.abs(o.x - p.x) < (o.hw || 0.45) + 0.2) { p.jT = 0.5; p.sq = -0.2; break; }
      for (const h of G.hballs) { const d = p.s - h.s; if (h.vs < 0 && d < 0 && -d < (p.vs - h.vs) * 0.26 && Math.abs(h.x - p.x) < 0.8) { if (!h.tried || !h.tried.includes(p.n)) { (h.tried = h.tried || []).push(p.n); if (rnd() < 0.9) { p.jT = 0.5; p.sq = -0.2; } } break; } }
    }
    if (p.s > L - 1.4 && dvs > 0) dvs = Math.min(dvs, (L - 0.75 - p.s) * 5);
  } else if (p.alarm && roll && (!ahead || b.gutter || b.inPit || b.done)) {
    if (!p.safe) { p.safe = true; p.pose = b.gutter ? 'cheer' : 'taunt'; p.expr = 'smug'; if (rnd() < 0.45) say(p, 'safe'); EV('safe', p); }
  }
  // keep apart from the others
  for (const q of G.pins) if (q !== p && q.st === 'up') { const dx = p.x - q.x, dss = p.s - q.s, d = dx * dx + dss * dss; if (d < 0.42 && d > 1e-6) { const dd = Math.sqrt(d), k = (0.65 - dd) / dd * 6; dvx += dx * k; dvs += dss * k; } }
  // standing props are in the way
  for (const o of G.props) if (o.standing && !o.hard) { const dx = p.x - o.x, dss = p.s - o.s, rs = PIN_R + o.r; if (Math.abs(dx) < rs && Math.abs(dss) < rs && pinBottom(p) < o.h) { const d = hyp(dx, dss) || 0.01; if (d < rs) { p.x = o.x + dx / d * rs; p.s = o.s + dss / d * rs; } } }
  // move, with far less grip on oil (and a fall for anyone who tries to turn sharply there)
  const ax = dvx - p.vx, as = dvs - p.vs, al = hyp(ax, as), mx = (oil ? 3.5 : 22) * dt;
  if (al > mx) { p.vx += ax / al * mx; p.vs += as / al * mx; } else { p.vx = dvx; p.vs = dvs; }
  const sp = hyp(p.vx, p.vs);
  if (oil && al > 3.2 && sp > 3.2 && pinBottom(p) < 0.05) { p.slipT += dt; p.wob = Math.sin(G.t * 24 + p.ph) * 0.3; if (p.slipT > 0.28) { if (rnd() < 0.62) { G.roll.slips++; knockPin(p, p.vx * 1.05, p.vs * 1.05, 1.6, 'slip'); return; } p.slipT = -0.7; } } else p.slipT = Math.max(0, p.slipT - dt * 2);
  p.x += p.vx * dt; p.s += p.vs * dt;
  const cx = p.lane * PITCH, lim = HALF - PIN_R - 0.06; if (p.x > cx + lim) { p.x = cx + lim; p.vx = Math.min(0, p.vx); } if (p.x < cx - lim) { p.x = cx - lim; p.vx = Math.max(0, p.vx); }
  if (p.s > L - 0.55) { p.s = L - 0.55; p.vs = Math.min(0, p.vs); } if (p.s < 0.6) p.s = 0.6;
  // which way they face and what the legs do
  if (sp > 0.4) p.ma = angAppr(p.ma, Math.atan2(p.vx, p.vs), dt * 14);
  p.run += dt * (p.pose === 'sneak' ? 7.5 : sp > 0.3 ? 7 + sp * 3.1 : 0);
  let want = Math.PI;
  if (p.alarm) {
    if (live && ahead) { const back = p.pose !== 'sneak' && Math.sin(G.t * 1.7 + p.ph * 3) > -0.5; want = (back || sp < 0.5) ? Math.atan2(b.x - p.x, b.s - p.s) : p.ma; }
    else if (roll || G.phase === 'settle' || G.phase === 'result') want = roll && !p.safe ? Math.PI : 0;
  }
  p.fa = angAppr(p.fa, want, dt * 13);
  if (live && ahead && p.alarm) { p.lookX = damp(p.lookX, clamp((b.x - p.x) * 0.4, -1, 1) * (Math.cos(p.fa) > 0 ? -1 : 1), 8, dt); if (!(p.role === 'hide' && b.air)) p.lookY = damp(p.lookY, 0, 6, dt); }
  else { p.lookX = damp(p.lookX, p.alarm ? 0 : Math.sin(G.t * 0.7 + p.ph) * 0.6, 4, dt); p.lookY = damp(p.lookY, 0, 4, dt); }
}

// ----- loose bodies: fallen pins, props, house balls -----
function wakeBody(o) { o.rest = false; o.restT = 0; if (o.standing) { o.standing = false; if (o.wall >= 0 && G.walls[o.wall]) G.walls[o.wall].hit++; } if (!o.tumV) o.tumV = 5 + Math.random() * 5; }
function bodyStep(o, dt, isPin) {
  if (o.rest) { if (o.on && !o.on.rest) wakeBody(o); return; }
  const fl = floorAt(o.x, o.s);
  if (o.y > fl + 0.001 || o.vy > 0) {
    o.vy -= GRAV * dt; o.y += o.vy * dt;
    if (o.y <= fl) { o.y = fl; if (o.vy < -2.6) { EV('bounce', o, -o.vy); o.vy *= -0.3; } else o.vy = 0; }
  } else {
    o.y = fl; const sp = hyp(o.vx, o.vs), fr = (o.kind === 'hball' ? 0.6 : o.kind === 'bucket' ? 3 : 6.5) * (slickAt(o.x, o.s) ? 0.25 : 1) * dt;
    if (sp > fr) { const k = (sp - fr) / sp; o.vx *= k; o.vs *= k; } else { o.vx = 0; o.vs = 0; }
    if (fl < -0.1 && fl > -1) { o.vx *= Math.exp(-8 * dt); }   // in a gutter: it only slides along
  }
  o.x += o.vx * dt; o.s += o.vs * dt;
  const wx = WALLX - 0.3; if (Math.abs(o.x) > wx) { o.x = Math.sign(o.x) * wx; o.vx *= -0.45; }
  if (o.s < -APP + 0.4) { o.s = -APP + 0.4; o.vs = Math.abs(o.vs) * 0.3; }
  const sp = hyp(o.vx, o.vs);
  if (o.kind === 'hball') { if (sp > 0.01) rotBall(o.R, -o.vs / sp, 0, -o.vx / sp, sp * dt / BR); if (o.s < -5 || o.s > G.fr.L + 1 || o.y < -1) o.gone = true; return; }
  // tumble while moving, then settle lying down
  const air = o.y > fl + 0.02;
  if (air || sp > 1.4) { o.tum += o.tumV * dt; o.tumV = damp(o.tumV, clamp(sp * 1.5, 2, 15) * Math.sign(o.tumV || 1), 2, dt); if (isPin) o.spin += o.spinV * dt; else o.yaw += (o.yawV || 0) * dt; }
  else { const lie = isPin || o.kind === 'sign' ? Math.PI / 2 : 0, step = isPin || o.kind === 'sign' ? Math.PI : Math.PI / 2; const k = Math.round((o.tum - lie) / step); o.tum = damp(o.tum, lie + k * step, 12, dt); if (isPin && sp > 0.3) o.spin += sp * 3 * dt; }
  if (sp < 0.15 && !air) { o.restT += dt; if (o.restT > 0.35) { o.rest = true; o.vx = o.vs = 0; } } else o.restT = 0;
}
// generic circle bodies in the lane plane; returns the closing speed if they touched
function hitBodies(a, b, ra, rb, ma, mb, e) {
  const dx = b.x - a.x, ds = b.s - a.s, rs = ra + rb, d2s = dx * dx + ds * ds; if (d2s > rs * rs) return 0;
  const d = Math.sqrt(d2s) || 1e-4, nx = dx / d, ns = ds / d, ov = rs - d, ia = 1 / ma, ib = 1 / mb;
  a.x -= nx * ov * ia / (ia + ib); a.s -= ns * ov * ia / (ia + ib); b.x += nx * ov * ib / (ia + ib); b.s += ns * ov * ib / (ia + ib);
  const vn = (b.vx - a.vx) * nx + (b.vs - a.vs) * ns; if (vn >= 0) return 0.001;
  const j = -(1 + e) * vn / (ia + ib); a.vx -= j * ia * nx; a.vs -= j * ia * ns; b.vx += j * ib * nx; b.vs += j * ib * ns;
  return -vn;
}
const yOverlap = (y0, h0, y1, h1) => y0 < y1 + h1 && y1 < y0 + h0;
function collideAll() {
  const b = BALL, bLive = b.launched && !b.done && !b.inPit && !b.gutter;
  // ball against pins
  if (bLive) for (const p of G.pins) {
    if (p.st === 'out') continue; const up = p.st === 'up', yb = up ? pinBottom(p) : p.y, ph = up ? LEG + PIN_H - 0.1 : 0.5;
    if (!yOverlap(b.y, 2 * BR, yb, ph)) continue;
    const rp = up ? PIN_R + 0.05 : 0.28, dx = p.x - b.x, ds = p.s - b.s, rs = BR + rp, dd = dx * dx + ds * ds; if (dd > rs * rs) continue;
    const d = Math.sqrt(dd) || 1e-4, nx = dx / d, ns = ds / d, vn = (p.vx - b.vx) * nx + (p.vs - b.vs) * ns;
    p.x = b.x + nx * rs; p.s = b.s + ns * rs;
    if (vn >= 0) continue;
    const e = 0.7, j = -(1 + e) * vn / (1 / 7 + 1 / 1.5), pvx = p.vx + j / 1.5 * nx, pvs = p.vs + j / 1.5 * ns;
    b.vx -= j / 7 * nx * 0.35; b.vs -= j / 7 * ns * 0.35; b.hitT = 0;
    if (up) { knockPin(p, pvx, pvs, clamp(-vn * 0.22, 1.2, 5.5), b.air ? 'stomp' : 'ball'); EV('pinhit', p, -vn); }
    else { p.vx = pvx; p.vs = pvs; p.vy = Math.max(p.vy, -vn * 0.15); p.rest = false; p.restT = 0; p.tumV = clamp(-vn * 1.5, 3, 15); EV('clack', p, -vn); }
  }
  // ball against props and house balls
  if (bLive) {
    for (const o of G.props) {
      if (o.hard && o.standing) {
        if (Math.abs(b.s - o.s) < BR + 0.22 && Math.abs(b.x - o.x) < o.hw + 0.25) {
          if (b.y < 0.78) { const v = b.vs; b.vs *= 0.36; b.vx *= 0.5; wakeBody(o); o.vs = v * 0.8 + 3; o.vy = 4.2; o.vx = (o.x - b.x) * 1.5; o.tumV = 9; o.yawV = (Math.random() - 0.5) * 6; b.hitT = 0; EV('crash', o, v); }
          else if (!o.cleared) { o.cleared = true; EV('cleared', o); }
        }
        continue;
      }
      if (!yOverlap(b.y, 2 * BR, o.y, o.h)) continue;
      const v0x = b.vx, v0s = b.vs, was = o.standing, vn = hitBodies(b, o, BR, o.r, 7, o.m, 0.5);
      if (vn > 0.01) { b.vx = v0x + (b.vx - v0x) * 0.7; b.vs = v0s + (b.vs - v0s) * 0.7; wakeBody(o); o.vy = Math.max(o.vy, vn * 0.25); o.yawV = (Math.random() - 0.5) * 10; b.hitT = 0; EV('prophit', o, vn, was); }
    }
    for (const h of G.hballs) {
      if (!yOverlap(b.y, 2 * BR, h.y, 2 * BR)) continue;
      const vn = hitBodies(b, h, BR, BR, 7, 3, 0.5); if (vn > 0.5) { h.vy = 2.5; b.hitT = 0; EV('clonk', h, vn); }
    }
  }
  // flying things against standing pins, and against each other
  const movers = [];
  for (const p of G.pins) if (p.st === 'down') movers.push(p);
  for (const o of G.props) movers.push(o);
  for (const h of G.hballs) movers.push(h);
  for (const o of movers) {
    const isPin = o.n !== undefined, osp = hyp(o.vx, o.vs), mo = isPin ? 1.5 : o.m, ho = isPin ? (osp > 2.5 ? 1.0 : 0.5) : o.h;
    if (o.rest) continue;
    if (o.hard && o.standing) continue;
    const ro = isPin ? (osp > 2.5 ? 0.46 : 0.28) : o.r;   // a pin tumbling end over end sweeps a wide circle
    const moving = osp > 0.5;
    if (moving) for (const p of G.pins) {
      if (p.st !== 'up' || !yOverlap(o.y, ho, pinBottom(p), LEG + PIN_H - 0.1)) continue;
      const dx = p.x - o.x, ds = p.s - o.s, rs = ro + PIN_R, dd = dx * dx + ds * ds; if (dd > rs * rs) continue;
      const d = Math.sqrt(dd) || 1e-4, nx = dx / d, ns = ds / d, vn = (p.vx - o.vx) * nx + (p.vs - o.vs) * ns;
      p.x = o.x + nx * rs; p.s = o.s + ns * rs;
      if (vn > -0.4) continue;
      if (-vn > KNOCK) { const j = -(1.6) * vn / (1 / mo + 1 / 1.5); o.vx -= j / mo * nx; o.vs -= j / mo * ns; knockPin(p, p.vx + j / 1.5 * nx, p.vs + j / 1.5 * ns, clamp(-vn * 0.2, 1, 4), isPin ? 'pin' : o.kind); EV('pinpin', p, -vn); }
      else { p.stagger = 0.45; p.vx -= vn * nx * 0.6; p.vs -= vn * ns * 0.6; o.vx *= 0.6; o.vs *= 0.6; EV('nudge', p); }
    }
  }
  for (const o of G.props) if (o.kind === 'horse' && !o.standing && !o.rest && o.vs > 3 && o.y < 1.2) for (const p of G.pins) {
    if (p.st === 'up' && Math.abs(p.s - o.s) < 0.5 && Math.abs(p.x - o.x) < o.hw + 0.25) { knockPin(p, o.vx + (p.x - o.x) * 0.8, o.vs * 1.05, 2.6, 'horse'); o.vs *= 0.9; EV('pinpin', p, o.vs); } }
  for (let i = 0; i < movers.length; i++) { const a = movers[i]; if (a.hard && a.standing) continue;
    for (let k = i + 1; k < movers.length; k++) { const c = movers[k]; if (c.hard && c.standing) continue; if (a.rest && c.rest) continue;
      const pa = a.n !== undefined, pc = c.n !== undefined;
      if (!yOverlap(a.y, pa ? 0.5 : a.h, c.y, pc ? 0.5 : c.h)) continue;
      const vn = hitBodies(a, c, pa ? 0.28 : a.r, pc ? 0.28 : c.r, pa ? 1.5 : a.m, pc ? 1.5 : c.m, 0.45);
      if (vn > 0.6) { if (a.rest || a.standing) wakeBody(a); if (c.rest || c.standing) wakeBody(c); if (vn > 2.5) EV('clack', a, vn); }
    } }
}

// ----- props for the frame -----
function makeProp(kind, x, s, extra) {
  const K = { sign: { r: 0.3, h: 0.86, m: 0.9, cy: 0.43 }, bucket: { r: 0.36, h: 0.55, m: 3, cy: 0.29 }, box: { r: 0.36, h: 0.46, m: 1.0, cy: 0.23 }, horse: { r: 0.4, h: 0.84, m: 5, cy: 0.36, hard: true, hw: 1.5 } }[kind];
  return Object.assign({ kind, x, s, y: 0, vx: 0, vs: 0, vy: 0, rest: true, restT: 0, standing: true, tum: 0, tumV: 0, yaw: kind === 'sign' ? (rnd() - 0.5) * 0.8 : 0, yawV: 0, roll: 0, wall: -1 }, K, extra || {});
}
function spawnProps() {
  const F = G.fr; G.props = []; G.hballs = []; G.walls = [];
  for (const [kind, x, s] of (F.props || [])) G.props.push(makeProp(kind, x, s));
  (F.walls || []).forEach((w, wi) => {
    G.walls.push({ kind: w.kind, s: w.s, broken: false, hit: 0 });
    if (w.kind === 'horse') for (const x of [-1.5, 1.5]) G.props.push(makeProp('horse', x, w.s, { wall: wi }));
    else for (let i = 0; i < 8; i++) { const x = -2.6 + i * 0.743, lo = makeProp('box', x, w.s, { wall: wi }); G.props.push(lo); G.props.push(makeProp('box', x, w.s + (i % 2 ? 0.05 : -0.05), { wall: wi, y: 0.46, on: lo })); }
  });
}
function hballSpawn() {
  const b = BALL, F = G.fr, li = laneOf(b.x), cx = li * PITCH;
  const h = { kind: 'hball', x: clamp(b.x + (rnd() - 0.5) * 2.4, cx - HALF + 0.6, cx + HALF - 0.6), s: Math.min(F.L - 1.5, b.s + 78), y: 0, vx: 0, vs: -9.5, vy: 0, r: BR, h: 2 * BR, m: 3, R: new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]), sq: 0, rest: false, restT: 0,
    col: BALLS[Math.floor(rnd() * 6)].col, seed: rnd() * 9 };
  G.hballs.push(h); EV('hball', h);
}

// one step of everything that moves during a roll (and while the pins settle)
function simWorld(dt, inp) {
  const n = Math.max(1, Math.ceil(dt / (1 / 120))), h = dt / n;
  { const sx = [0, 0, 0, 0, 0], c = [0, 0, 0, 0, 0]; for (const p of G.pins) if (p.st === 'up' && p.role === 'pack' && !p.safe) { sx[p.lane + 2] += p.x; c[p.lane + 2]++; } G.herd = sx.map((v, i) => c[i] > 1 ? v / c[i] : undefined); }
  for (let i = 0; i < n; i++) {
    if (G.phase === 'roll' || G.phase === 'settle' || G.phase === 'result') ballStep(h, inp);
    for (const p of G.pins) { if (p.st === 'up') pinUp(p, h); else if (p.st === 'down') bodyStep(p, h, true); }
    for (const o of G.props) bodyStep(o, h, false);
    for (const o of G.hballs) bodyStep(o, h, false);
    collideAll();
    for (const w of G.walls) if (!w.broken && w.hit >= (w.kind === 'horse' ? 1 : 3)) w.broken = true;
    inp.hop = false;
  }
  if (G.hballs.some(o => o.gone)) G.hballs = G.hballs.filter(o => !o.gone);
  for (const q of G.bubs) q.t -= dt; if (G.bubs.some(q => q.t <= 0)) G.bubs = G.bubs.filter(q => q.t > 0);
}

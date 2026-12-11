// ---------- rules and flow: ten-pin scoring, the phases of a frame, and what every event looks and sounds like ----------
const INTRO_T = 3.4, RESULT_T = 3.3;
const NOINP = { steer: 0, thr: 0, hop: false };
const SETTINGS = Object.assign({ sound: true, quality: matchMedia('(pointer:coarse)').matches ? 1 : 2, diff: 1, ball: 0 }, SAVE.get('settings', {}));
const saveSettings = () => SAVE.set('settings', SETTINGS);
const BEST = Object.assign({ 0: 0, 1: 0, 2: 0 }, SAVE.get('best', {}));

// ----- scoring (regulation ten-pin) -----
const newSheet = () => Array.from({ length: 10 }, () => []);
function frameComplete(fi, r) { if (fi < 9) return r[0] === 10 || r.length >= 2; if (r.length < 2) return false; if (r[0] === 10 || r[0] + r[1] === 10) return r.length >= 3; return true; }
// running total after each frame; null while a strike or spare is still waiting for its bonus balls
function sheetTotals(sheet) {
  const flat = [], start = []; sheet.forEach((r, i) => { start[i] = flat.length; for (const v of r) flat.push(v); });
  const out = []; let run = 0, ok = true;
  for (let i = 0; i < 10; i++) {
    const r = sheet[i]; let v = null;
    if (ok && r.length) {
      if (i === 9) { if (frameComplete(9, r)) v = r.reduce((a, c) => a + c, 0); }
      else if (r[0] === 10) { const a = flat[start[i] + 1], c = flat[start[i] + 2]; if (a !== undefined && c !== undefined) v = 10 + a + c; }
      else if (r.length === 2) { if (r[0] + r[1] === 10) { const a = flat[start[i] + 2]; if (a !== undefined) v = 10 + a; } else v = r[0] + r[1]; }
    }
    if (v === null) ok = false; else run += v;
    out.push(v === null ? null : run);
  }
  return out;
}
// the marks a scorer would write: X, /, -, digits
function sheetMarks(fi, r) {
  const m = [];
  if (fi < 9) { if (r[0] === 10) return ['', 'X']; if (r.length > 0) m.push(r[0] ? String(r[0]) : '-'); if (r.length > 1) m.push(r[0] + r[1] === 10 ? '/' : r[1] ? String(r[1]) : '-'); return m; }
  let fresh = true, prev = 0;
  r.forEach(v => { if (fresh && v === 10) { m.push('X'); fresh = true; prev = 0; } else if (!fresh && prev + v === 10) { m.push('/'); fresh = true; prev = 0; } else { m.push(v ? String(v) : '-'); fresh = false; prev = v; } });
  return m;
}
const sheetScore = sheet => { const t = sheetTotals(sheet); for (let i = 9; i >= 0; i--) if (t[i] !== null) return t[i]; return 0; };
// a split: the head pin is down and the pins left standing are not neighbours
function isSplit(up) {
  if (up[0]) return false; const st = G.pins.filter(p => up[p.n - 1]); if (st.length < 2) return false;
  const seen = new Set([st[0].n]), q = [st[0]];
  while (q.length) { const a = q.pop(); for (const b of st) if (!seen.has(b.n) && hyp(a.sx0 - b.sx0, a.ss0 - b.ss0) < PIN_SP * 1.15) { seen.add(b.n); q.push(b); } }
  return seen.size < st.length;
}

// ----- flow -----
function startGame(practice) {
  G.practice = practice !== undefined && practice !== null; G.fi = G.practice ? practice : 0; G.sheet = newSheet(); G.diff = SETTINGS.diff;
  G.stats = { strikes: 0, spares: 0, gutters: 0, pins: 0, action: 0, debris: 0, stomps: 0, slips: 0, hops: 0, turkeys: 0, clonks: 0, crashes: 0, opens: 0, splits: 0, splitsMade: 0 };
  G.strikesRun = 0; G.t = 0; G.paused = false; G.aimX = 0.35; UI.hideStamp();
  if (!TEST && !BOT.on) G.seed = (Math.random() * 1e6) | 0;   // a different crowd of pins every game (tests keep their seed) rnd = mulberry(G.seed * 7919 + G.diff * 13 + 5);
  startFrame();
}
function startFrame() {
  G.fr = FRAMES[G.fi]; G.ri = 0; PINGLOW = G.fr.cosmic ? 0.5 : 0; buildAlley(G.fr); G.rack = Array(10).fill(true); if (!G.pins.length) makePins();
  setupRoll(); G.phase = 'intro'; G.pt = 0; camSnap = true; UI.show('hud'); UI.card(G.fi); UI.sheet(); UI.deck(); AU.mode(!!G.fr.cosmic); AU.startMusic();
}
function setupRoll() {
  spawnProps(); rackPins(G.rack); hidePins(); resetBall(G.aimX); BALL.R.set([1, 0, 0, 0, 1, 0, 0, 0, 1]);
  G.roll = { t: 0, fallen: [], startUp: G.rack.slice(), gutter: false, hops: 0, stomps: 0, action: 0, debris: 0, slips: 0, endT: -1, why: '', lastFall: -9, ballT: 1.2, over: 0, burst: 0, burstT: -9, fresh: G.rack.every(Boolean), split: false, latch: true };
  G.bubs = []; G.pops = []; FX.clear(); G.slowT = 0;
}
function beginAim() {
  G.phase = 'aim'; G.pt = 0; UI.hideCard(); UI.deck(); UI.hint(true);
  if (!G.roll.fresh && isSplit(G.rack)) { G.roll.split = true; G.stats.splits++; UI.stamp('SPLIT!', 'warn', 'The hard way, then.'); AU.sfx('split'); }
}
function launch() {
  if (G.phase !== 'aim') return; assignRoles(); BALL.launched = true; BALL.vs = LAUNCHV; BALL.x = G.aimX; G.phase = 'roll'; G.pt = 0; UI.hint(false); EV('launch');
}
function allRest() { return G.pins.every(p => p.st !== 'down' || p.rest || (hyp(p.vx, p.vs) < 0.5 && p.y <= floorAt(p.x, p.s) + 0.03)) && G.pins.every(p => p.st !== 'up' || p.stagger <= 0); }
function rollWatch(dt) {
  const b = BALL, R = G.roll, A = G.fr.ai;
  const ups = G.pins.filter(p => p.st === 'up');
  const reachable = !b.gutter && !b.inPit && !b.done && ups.some(p => p.s - b.s > -0.9);
  if (A.balls && reachable && b.s > 6) { R.ballT -= dt; if (R.ballT <= 0) { R.ballT = A.balls * (G.diff === 2 ? 0.8 : G.diff === 0 ? 1.35 : 1); hballSpawn(); } }
  if (b.done) { R.endT = R.t; R.why = b.gutter ? 'gutter' : 'pit'; }
  else if (!reachable) { R.over += dt; if (R.over > (b.gutter ? 1.6 : 1.15)) { R.endT = R.t; R.why = b.gutter ? 'gutter' : !ups.length ? 'clear' : 'passed'; } }
  else if (R.t > 80) { R.endT = R.t; R.why = 'time'; }
  if (R.endT >= 0) { G.phase = 'settle'; G.pt = 0; }
}
function scoreRoll() {
  const R = G.roll, S = G.stats, r = G.sheet[G.fi]; let n = 0, stood = 0;
  for (let i = 0; i < 10; i++) if (R.startUp[i]) { stood++; if (G.pins[i].st !== 'up') n++; }
  const left = stood - n; r.push(n); S.pins += n; S.action += R.action; S.debris += R.debris; S.stomps += R.stomps; S.slips += R.slips; S.hops += R.hops;
  let kind = 'count';
  if (left === 0) kind = R.fresh ? 'strike' : 'spare'; else if (R.gutter && n === 0) kind = 'gutter'; else if (n === 0) kind = 'miss';
  if (kind === 'strike') { S.strikes++; G.strikesRun++; if (G.strikesRun === 3) S.turkeys++; } else G.strikesRun = 0;
  if (kind === 'spare') { S.spares++; if (R.split) S.splitsMade++; }
  if (R.gutter) S.gutters++;
  G.rack = G.pins.map(p => p.st === 'up');
  const done = frameComplete(G.fi, r);
  if (done && left > 0) S.opens++;
  if (!done && left === 0) G.rack = Array(10).fill(true);   // tenth frame: a strike or spare earns a fresh rack
  G.next = !done ? 'roll' : (G.practice || G.fi === 9) ? 'over' : 'frame';
  G.last = { kind, n, left };
  if (G.log) { const cz = {}; for (const p of G.pins) if (R.startUp[p.n - 1] && p.st !== 'up') cz[p.cause] = (cz[p.cause] || 0) + 1; G.log.push({ f: G.fi + 1, r: r.length, n, kind, why: R.why, t: +R.t.toFixed(1), hops: R.hops, cz }); }
  for (const p of G.pins) if (p.st === 'up') { p.pose = (kind === 'gutter' || kind === 'miss') ? 'cheer' : 'taunt'; p.expr = 'smug'; p.safe = true; if (Math.random() < 0.4) say(p, 'cheer', true); }
  G.phase = 'result'; G.pt = 0; camSnap = true; UI.sheet(); UI.deck();
  const turkey = kind === 'strike' && G.strikesRun >= 3;
  if (turkey) UI.stamp(G.strikesRun === 3 ? 'TURKEY!' : G.strikesRun + ' IN A ROW!', 'gold', 'Gobble gobble.');
  else if (kind === 'strike') UI.stamp('STRIKE!', 'gold', pick2(['All ten. No survivors.', 'The pins would like a word with management.', 'Clean sweep.', 'That is what the legs were for?']));
  else if (kind === 'spare') UI.stamp(R.split ? 'SPLIT CONVERTED!' : 'SPARE!', 'good', pick2(['Nobody was spared.', 'Got the stragglers.', 'Picked it clean.']));
  else if (kind === 'gutter') UI.stamp('GUTTER BALL', 'bad', pick2(['The pins are doing a little dance.', 'The gutter was not the target.', 'They will be talking about that one.']));
  else if (kind === 'miss') UI.stamp('CLEAN MISS', 'bad', pick2(['Ten pins, zero contact.', 'They saw you coming.']));
  else UI.stamp(n + ' DOWN', '', left + (left === 1 ? ' pin is' : ' pins are') + ' feeling very pleased.');
  EV('result', kind, n);
}
const pick2 = a => a[Math.floor(Math.random() * a.length)];
function nextAfterResult() {
  UI.wipe(); UI.hideStamp();
  if (G.next === 'roll') { G.ri++; setupRoll(); camSnap = true; beginAim(); }
  else if (G.next === 'frame') { G.fi++; startFrame(); }
  else gameOver();
}
function gameOver() {
  G.phase = 'over'; G.pt = 0; let best = false;
  // a practice frame has no bonus balls to wait for: its score is simply the pins that went down
  const score = G.practice ? G.sheet[G.fi].reduce((a, c) => a + c, 0) : sheetScore(G.sheet);
  if (!G.practice) { if (score > (BEST[G.diff] || 0)) { BEST[G.diff] = score; SAVE.set('best', BEST); best = true; } }
  UI.over(score, best); AU.sfx(score >= 150 ? 'win' : 'done');
}
function showMenuScene() {
  G.phase = 'menu'; G.pt = 0; G.paused = false; G.diff = SETTINGS.diff; G.fr = FRAMES[0]; G.fi = 0; PINGLOW = 0; buildAlley(G.fr); if (!G.pins.length) makePins(); G.rack = Array(10).fill(true);
  rnd = mulberry(99); setupRoll(); for (const p of G.pins) { p.legs = 1; p.expr = 'calm'; } camSnap = true; UI.menu(); AU.mode(false);
}
function togglePause(force) {
  if (!['intro', 'aim', 'roll', 'settle', 'result'].includes(G.phase)) return;
  G.paused = force === undefined ? !G.paused : force; IN.resetJoy(); UI.pause(G.paused);
}

// one step of the game. dt is game time (already slowed during hit-stop).
function gameStep(dt, inp) {
  if (G.paused) return;
  G.t += dt; G.pt += dt;
  switch (G.phase) {
    case 'menu': simWorld(dt, NOINP); break;
    case 'intro': {   // a word from the pins while the card is up
      const ch = G.fr.chat, ups = G.pins.filter(p => p.st === 'up').sort((a, b) => a.s - b.s || a.x - b.x);
      if (ch && G.ri === 0 && ups.length > 1) { if (G.pt >= 0.5 && G.pt - dt < 0.5) sayText(ups[0], ch[0]); if (G.pt >= 1.7 && G.pt - dt < 1.7) sayText(ups[Math.min(2, ups.length - 1)], ch[1]); }
      simWorld(dt, NOINP); if (G.pt > INTRO_T || (G.pt > 0.45 && inp.hop)) beginAim(); break; }
    case 'aim': G.aimX = clamp(G.aimX + inp.steer * 3.0 * dt, -2.1, 2.1); BALL.x = G.aimX; { const h = inp.hop || inp.thr > 0.75; simWorld(dt, NOINP); if ((h && G.pt > 0.25) || G.pt > 14) launch(); } break;
    case 'roll': G.roll.t += dt;
      // the stick was being used to aim a moment ago: ignore it until it has come back to the middle (or half a second has passed)
      if (G.roll.latch) { if (Math.abs(inp.steer) < 0.25 || G.roll.t > 0.5) G.roll.latch = false; else inp.steer = 0; }
      simWorld(dt, inp); rollWatch(dt); break;
    case 'settle': simWorld(dt, NOINP); if (G.pt > 0.55 && (allRest() || G.pt > 2.4)) scoreRoll(); break;
    case 'result': simWorld(dt, NOINP); if (G.pt > RESULT_T || (G.pt > 1.1 && inp.hop)) nextAfterResult(); break;
    case 'over': simWorld(dt, NOINP); break;
  }
  inp.hop = false;
}

// ----- events from the simulation: sound, sparks, shake, pops -----
function pop(x, y, s, text, cls = '') { G.pops.push({ x, y, z: -s, text, cls, t: 0 }); if (G.pops.length > 6) G.pops.shift(); }
const BUZZ = { pinhit: 12, stomp: 35, gutter: 45, clonk: 45, crash: 50, bumper: 15, land: 10 };
function buzz(ms) { if (IN.touch && SETTINGS.sound && navigator.vibrate) { try { navigator.vibrate(ms); } catch (e) { } } }
function EV(name, a, b, c) {
  const B = BALL; if (BUZZ[name]) buzz(BUZZ[name]);
  switch (name) {
    case 'launch': AU.sfx('launch'); break;
    case 'hop': AU.sfx('hop'); break;
    case 'land': AU.sfx('land', a); FX.puff(B.x, 0.05, -B.s, 3, { size: 0.45, vz: -B.vs * 0.2 }); if (a > 4) { FX.ring(B.x, 0.03, -B.s, 0.3, 1.4, 0.35); camShake(0.07); } break;
    case 'stomp': pop(B.x, 1.4, B.s, a > 1 ? 'STOMP x' + a : 'STOMP!', 'good'); camShake(0.22); camKick(3); AU.sfx('stomp'); FX.stars(B.x, 0.6, -B.s, 8); break;
    case 'gutter': AU.sfx('gutter'); camShake(0.12); FX.puff(B.x, 0, -B.s, 4, { col: [0.5, 0.5, 0.56] }); break;
    case 'pit': AU.sfx('pit'); break;
    case 'bumper': AU.sfx('boing'); FX.sparks(a, 0.36, -b, 6, { cols: [[1, 0.9, 0.3, 1], [1, 1, 0.8, 1]] }); break;
    case 'pinhit': AU.sfx('crack', b); FX.chips(a.x, 0.7, -a.s, 6, { vz: -B.vs * 0.25 }); FX.stars(a.x, 1.0, -a.s, 3); camShake(0.05 + b * 0.007); if (b > 8 && G.slowT <= 0 && G.roll.fallen.length <= 1) G.slowT = 0.07; break;
    case 'pinpin': AU.sfx('clack', b); FX.chips(a.x, 0.7, -a.s, 3); break;
    case 'pindown': {
      const R = G.roll; R.burst = R.t - R.burstT < 0.9 ? R.burst + 1 : 1; R.burstT = R.t; UI.deck();
      if (R.burst === 3) pop(a.x, 1.9, a.s, 'PIN ACTION!', 'good'); else if (R.burst === 6) pop(a.x, 1.9, a.s, 'PILE-UP!', 'good'); else if (R.burst === 9) pop(a.x, 1.9, a.s, 'CARNAGE!', 'gold');
      if (b === 'slip') { pop(a.x, 1.7, a.s, 'WHOOPS', ''); AU.sfx('slip'); } else if (b === 'gutter') AU.sfx('gutterPin');
      break;
    }
    case 'clack': if (b > 2) AU.sfx('clackS', b); break;
    case 'bounce': if (b > 4) AU.sfx('clackS', b * 0.6); break;
    case 'wake': AU.sfx('gasp', a.ph); break;
    case 'pinhop': AU.sfx('boing2'); break;
    case 'safe': if (Math.random() < 0.35) AU.sfx('taunt', a.ph); break;
    case 'crash': AU.sfx('crash'); camShake(0.4); camKick(4); FX.chips(a.x, 0.8, -a.s, 16, { cols: [C('#e2572b'), C('#f4f1e8'), C('#8a5a30')], power: 1.5 }); pop(a.x, 1.6, a.s, 'CRASH!', 'bad'); G.stats.crashes++; break;
    case 'cleared': pop(a.x, 1.9, a.s, 'CLEARED!', 'good'); AU.sfx('whoosh'); break;
    case 'prophit': AU.sfx('thud', b); FX.puff(a.x, 0.3, -a.s, 3, { size: 0.8 }); if (a.kind === 'bucket' && c) { FX.puff(a.x, 0.4, -a.s, 7, { col: [0.6, 0.8, 0.95], size: 0.9, spread: 2 }); pop(a.x, 1.5, a.s, 'SPLOSH', ''); } break;
    case 'clonk': AU.sfx('clonk'); camShake(0.32); screenFlash(1, 1, 1, 0.5, 0.25); pop(B.x, 1.5, B.s, 'CLONK!', 'bad'); G.stats.clonks++; break;
    case 'hball': { AU.sfx('incoming'); const far = G.pins.filter(p => p.st === 'up').sort((x, y) => y.s - x.s)[0]; if (far) say(far, 'ball', true); break; }
    case 'nudge': AU.sfx('wobble'); break;
    case 'result': AU.sfx(a === 'strike' ? 'strike' : a === 'spare' ? 'spare' : a === 'gutter' || a === 'miss' ? 'sad' : 'count'); if (a === 'strike') buzz([20, 40, 20, 40, 60]);
      if (a === 'strike' || a === 'spare') { const f = resultFocus(); FX.confetti(f[0], 1.2, -f[1], a === 'strike' ? 90 : 45, 5); } break;
  }
}
// where the result camera looks: the biggest huddle of survivors, else the wreckage
function resultFocus() {
  const up = G.pins.filter(p => p.st === 'up'), dn = G.pins.filter(p => p.st === 'down' && G.roll.fallen.includes(p.n) && floorAt(p.x, p.s) > -1);
  const set = up.length ? up : dn; if (!set.length) return [BALL.x, Math.min(BALL.s, G.fr.L - 4)];
  let best = null, bn = -1; for (const a of set) { const n = set.filter(q => hyp(q.x - a.x, q.s - a.s) < 7).length; if (n > bn) { bn = n; best = a; } }
  const near = set.filter(q => hyp(q.x - best.x, q.s - best.s) < 7); let x = 0, s = 0; for (const q of near) { x += q.x; s += q.s; } return [x / near.length, s / near.length];
}

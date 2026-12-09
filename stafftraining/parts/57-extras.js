// ---------- the piano and the hairball ----------

// ---- piano: walking along the keys plays them, one note per paw; landing on them plays a cluster. It is noise: it wakes,
// annoys a little and counts as asking (5 AM piano is a real breakfast tactic) ----
const PIANO = { on: false, ph: 0, t: 0 };
MOVES.piano = { press: 5, annoy: 2.2, wake: 9, loud: 12 };
// semitone above the lowest C under a paw at (x,z), or -1 off the keys; the back of the keys reaches the black ones
function pianoKeyAt(x, z) {
  const K = PIANO_PLAN, c = FCL.pianoKeys || { dx: 0, dz: 0 }, z0 = hk(K.z0 + c.dz), z1 = hk(K.z1 + c.dz), x0 = hk(K.x0 + c.dx), x1 = hk(5.36 + c.dx);
  if (x < x0 - 0.03 || x > x1 + 0.04 || z < z0 || z > z1) return -1;
  const w = (z1 - z0) / K.n, u = (z - z0) / w, i = Math.min(K.n - 1, Math.floor(u)), f = u - i, m = i % 7;
  const s = [0, 2, 4, 5, 7, 9, 11][m] + 12 * Math.floor(i / 7);
  if (x > x0 + (x1 - x0) * 0.42) { if (f > 0.65 && [0, 1, 3, 4, 5].includes(m) && i < K.n - 1) return s + 1; if (f < 0.35 && [1, 2, 4, 5, 6].includes(m)) return s - 1; }
  return s;
}
function pianoNote(s, v) {
  AU.piano(s, v, CAT.x, CAT.z); G.stats.notes = (G.stats.notes || 0) + 1;
  if (rnd() < 0.35) pop(pick(['♪', '♫', '♩']), CAT.x + rr(-0.15, 0.15), CAT.y + 0.5, CAT.z + rr(-0.15, 0.15), 'cat');
  if (PIANO.t > 0) return;
  PIANO.t = 0.8; stimArea('piano');
  for (const h of HUM) if (h.awake && !h.hidden && humanHears(h, CAT.x, CAT.z) > 0.4 && d2(h.x, h.z, CAT.x, CAT.z) < 11) { h.lookCat = 2.5; say(h, ['Is he... playing the piano?', 'Off the KEYS, maestro.', 'Beethoven. At this hour.', 'That was almost a song.', 'Somebody record this. No. Get him OFF.'], 'piano', 14); }
  LESSON.onEvent('piano', {});
}
function pianoUpdate(dt) {
  const c = CAT, f = FBY.pianoKeys; PIANO.t = Math.max(0, PIANO.t - dt); if (!f) return;
  const on = c.mode === 'free' && Math.abs(c.y - f.top) < 0.04 && inBox(f, c.x, c.z), ph = Math.floor(c.gait / Math.PI);
  if (on && !PIANO.on) { const k = pianoKeyAt(c.x, c.z); if (k >= 0) for (const d of [-2, 0, 1, 3]) pianoNote(clamp(k + d, 0, 60), 0.9); }   // landed on the keys: a crash
  else if (on && ph !== PIANO.ph && Math.abs(c.speed) > 0.15) {
    // a paw lands every half stride: front and back pairs alternate, left and right too
    const [fx, fz] = catFwd(), front = ph % 2 === 0, sd = (ph >> 1) % 2 ? 1 : -1, a = front ? 0.15 : -0.12, sx = -fz * sd * 0.06, sz = fx * sd * 0.06;
    const k = pianoKeyAt(c.x + fx * a + sx, c.z + fz * a + sz); if (k >= 0) pianoNote(k, 0.55 + rnd() * 0.35);
  }
  PIANO.on = on; PIANO.ph = ph;
}

// ---- hairball: hold the button. The hacking is a show the staff cannot ignore (they drop what they are doing and come to
// watch); let go in time and it was nothing. Hold too long and it comes up: dignity, patience and a mess someone must clean ----
const HACK = { wind: 0.45, max: 3.4, cd: 7 };
MOVES.hack = { press: 0, annoy: 0, wake: 7, loud: 11 };
function hackReset() { G.hack = null; G.hackCd = 0; G.hackFalse = 0; G.pukes = []; PIANO.on = false; }
function hackCan() { const c = CAT; return G.phase === 'play' && !(G.hackCd > 0) && (c.mode === 'free' || (c.mode === 'sit' && !(c.sit && c.sit.kind === 'lap'))) && !c.carry; }
function hackUpdate(dt) {
  const c = CAT; G.hackCd = Math.max(0, (G.hackCd || 0) - dt);
  if (!G.hack) {
    if (IN.hackHeld && !IN.hackLatch && hackCan()) {
      IN.hackLatch = true; if (c.sit) catRelease(); c.mode = 'hack'; c.vx = c.vz = 0; c.speed = 0; c.zoomT = 0;
      G.hack = { t: 0, beat: 0, called: new Set() }; AU.hackStart();
    }
    if (!IN.hackHeld) IN.hackLatch = false;
  } else {
    const H = G.hack;
    if (c.mode !== 'hack') { G.hack = null; G.hackCd = HACK.cd * 0.5; }   // grabbed or sprayed mid-hack
    else {
      H.t += dt;
      if (!IN.hackHeld) hackEnd(false);
      else {
        if (H.t > HACK.wind) {
          H.beat -= dt;
          if (H.beat <= 0) { const k = clamp((H.t - HACK.wind) / (HACK.max - HACK.wind), 0, 1); H.beat = 0.8 - 0.3 * k + rr(-0.05, 0.1); AU.hack(k); c.meowT = 0.2; pop(pick(['hk', 'HKK', 'hrk', 'hk-hk', 'HURK']), c.x, c.y + 0.5, c.z, 'cat'); hackCall(); }
        }
        if (H.t >= HACK.max) hackEnd(true);
      }
    }
  }
  // a mess nobody has picked up yet: the nearest free staffer comes for it
  for (const p of G.pukes) {
    p.t += dt; if (p.cleaner || p.t < 2) continue;
    let best = null, bd = 1e9; for (const h of HUM) { if (!h.awake || h.hidden || h.pri >= 2 || h.pinned || h.lying) continue; const d = d2(h.x, h.z, p.x, p.z); if (d < bd) { bd = d; best = h; } }
    if (best) { const o = partner(best), both = hairballCanHelp(o) && o.pri < 2 && d2(o.x, o.z, p.x, p.z) < 7 && humanHears(o, p.x, p.z) > 0.4; hairballResponse(p, both ? [best, o] : [best]); }
  }
}
// staff who hear it come over and hover, unless they have been fooled three times running
function hackCall() {
  const c = CAT, H = G.hack; stimArea('hack');
  for (const h of HUM.concat(VIS)) {
    if (H.called.has(h) || !h.awake || h.hidden || h.kind === 'dog' || h.pri >= 3 || h.pinned) continue;
    if (d2(h.x, h.z, c.x, c.z) > 11 || humanHears(h, c.x, c.z) < 0.45) continue;
    H.called.add(h); h.lookCat = 4;
    if (G.hackFalse >= 3) { say(h, ['He is faking. He does this.', 'Nice try, buddy.', 'Again? I am not falling for it.'], 'hackNo', 8); continue; }
    setPlan(h, 'hairball', [stepSay(pick(['Oh no. Oh no no no.', 'Is he gonna puke?!', 'NOT on the rug. Not on the rug!', 'Buddy? Buddy, are you okay?', 'Hairball! Hairball alert!'])),
      stepChase(1.0, 6, 2.0), stepFaceCat(), stepUntil(() => !G.hack, 'bend', 10), stepDo(() => hackAfter(h))], 3);
  }
}
function hackEnd(puke) {
  const c = CAT, H = G.hack; G.hack = null; G.hackCd = HACK.cd; if (c.mode === 'hack') c.mode = 'free';
  if (H.t < HACK.wind) { G.hackCd = 0.8; return; }
  G.stats.hacks = (G.stats.hacks || 0) + 1;
  if (!puke) { G.hackFalse++; pop('...nothing', c.x, c.y + 0.55, c.z, 'cat'); if (H.called.size) narr('MANUAL: The hack is the show. Stop before the finale and they will still come running. A few times.', 'hack'); LESSON.onEvent('hairball', { puke: false, watchers: H.called.size }); return; }
  G.hackFalse = 0; G.stats.pukes = (G.stats.pukes || 0) + 1;
  const [fx, fz] = catFwd(); let x = c.x + fx * 0.24, z = c.z + fz * 0.24; if (supportAt(x, z, c.y + 0.02).y < c.y - 0.05) { x = c.x; z = c.z; }
  const p = { x, z, y: supportAt(x, z, c.y + 0.02).y, t: 0, rot: rr(0, TAU), cleaner: null }; G.pukes.push(p);
  AU.blech(); pop('BLEGH', c.x, c.y + 0.6, c.z, 'bad'); indignity(14);
  narr('MANUAL: Too far. The hack is the act. The hairball itself is a confession.', 'puke');
  for (const h of HUM.concat(VIS)) if (h.awake && !h.hidden && (H.called.has(h) || humanSees(h))) { h.lookCat = 3; if (HUM.includes(h)) applyStim(h, 'tap', 1, { annoy: 15, press: 0, wake: 0 }); }
  LESSON.onEvent('hairball', { puke: true });
  const near = HUM.filter(h => hairballCanHelp(h) && (H.called.has(h) || humanSees(h) || (d2(h.x, h.z, p.x, p.z) < 4.5 && humanHears(h, p.x, p.z) > 0.4)));
  if (near.length) hairballResponse(p, near);
}
// a watcher's verdict once the hacking stops
function hackAfter(h) {
  const p = G.pukes.find(q => !q.cleaner && q.t < 1);
  if (p && HUM.includes(h)) { planCleanup(h, p, true); return; }
  if (G.pukes.some(q => q.t < 1.5)) return;   // already squabbling over it (hairballResponse)
  if (p) { humanSay(h, pick(['EW.', 'Oh, gross.'])); return; }
  humanSay(h, G.hackFalse >= 2 ? pick(['Again?! Nothing. AGAIN.', 'You are doing this on purpose.']) : pick(['...false alarm.', 'Okay. You are fine. You are FINE?', 'Huh. Nothing. Okay.']));
  if (G.hackFalse >= 2) h.patience -= 3;
}
// Who cleans it up? With both staff in earshot it is a scene, and a scene is a distraction: either they argue about whose turn
// it is (the loser cleans while the winner supervises) or each sees the other going for it and they both end up on their knees
// over it, being polite at each other. While they are at it (priority 3) they ignore the cat.
function hairballCanHelp(h) { return !!h && h.awake && !h.hidden && !h.pinned && !h.lying && (h.pri < 3 || h.planName === 'hairball'); }   // the one watching the hack counts
function hairballResponse(p, staff) {
  if (p.cleaner) return; staff = staff.filter(hairballCanHelp);
  if (!staff.length) return;
  if (staff.length < 2) { planCleanup(staff[0], p, true); return; }
  const [A, B] = staff; p.cleaner = A; G.stats.squabbles = (G.stats.squabbles || 0) + 1;
  // two places to stand, one each, on this side of any wall
  const spots = []; for (let a = 0; a < 16; a++) for (const r of [0.5, 0.65, 0.85]) { const x = p.x + Math.sin(a / 16 * TAU) * r, z = p.z + Math.cos(a / 16 * TAU) * r; if (navFree(x, z) && losClear(x, z, p.x, p.z)) spots.push([x, z]); }
  const pickNear = (h, not) => { let best = null, bd = 1e9; for (const s of spots) { if (not && d2(s[0], s[1], not[0], not[1]) < 0.55) continue; const d = d2(s[0], s[1], h.x, h.z); if (d < bd) { bd = d; best = s; } } return best || fetchStand({ x: p.x, z: p.z }); };
  const sA = pickNear(A), sB = pickNear(B, sA), low = p.y > 0.3 ? 'reach' : 'kneel';
  const gone = () => G.pukes.indexOf(p) < 0, take = () => { const i = G.pukes.indexOf(p); if (i >= 0) G.pukes.splice(i, 1); };
  narr('MANUAL: A hairball is a team-building exercise. While they discuss it, nothing else in this house is being watched.', 'squabble');
  if (rnd() < 0.55) {
    // the argument: who did it last time. The more patient one gives in.
    const loser = A.patience >= B.patience ? A : B, winner = partner(loser), S = { t: 0, over: false };
    const lines = pick([
      [[A, 'Your turn.'], [B, 'I did the LAST one!'], [A, 'You did the one in the hallway. That was MONTHS ago.'], [B, 'It still counts!']],
      [[A, "I'm not touching that."], [B, "Well, I'm not touching it."], [A, "He's YOUR cat."], [B, 'Oh, he is my cat NOW?']],
      [[A, 'Paper towels are under the sink.'], [B, 'I know where they are. Do YOU?'], [A, 'Wow. Okay.'], [B, 'Rock paper scissors?']]]);
    lines.forEach(([h, t], i) => later(0.9 + i * 1.5, () => { if (!S.over && h.planName === 'squabble') humanSay(h, t); }));
    const done = 0.9 + lines.length * 1.5 + 0.4;
    later(done, () => { S.over = true; if (loser.planName === 'squabble') humanSay(loser, pick(['FINE. Fine. I will do it.', 'Ugh. Fine. But you owe me.', 'Every. Single. Time.'])); });
    for (const [h, sp, other] of [[A, sA, sB], [B, sB, sA]]) setPlan(h, 'squabble', [stepGo(sp[0], sp[1]), { k: 'faceTo', x: other[0], z: other[1] }, stepUntil(() => S.over || gone(), h === A ? 'point' : 'hips', done + 6)].concat(h === loser
      ? [{ k: 'faceTo', x: p.x, z: p.z }, stepPose(low, 2.6), stepDo(() => { take(); humanSay(h, pick(['There. Done. Happy?', 'Like it never happened.'])); })]
      : [stepWait(1.2, 'arms'), stepSay(pick(['Thank you!', 'You missed a bit.', 'See? Teamwork.']))]), 3);
  } else {
    // each saw the other heading for it: they meet over it and insist
    const S = { a: 0 }, arrived = () => S.a >= 2;
    const lines = pick([[["I've got it."], ['No no, I have got it.'], ['Honestly, I have it.'], ['We both have it, then.']],
      [['Oh! You are doing it?'], ['I thought YOU were doing it.'], ['I can do it.'], ['Let us just... both do it.']]]);
    for (const [h, sp] of [[A, sA], [B, sB]]) setPlan(h, 'squabble', [stepSay(pick(['On it.', 'I got it, I got it.', 'Paper towels!'])), stepGo(sp[0], sp[1]), { k: 'faceTo', x: p.x, z: p.z }, stepDo(() => { S.a++; }), stepUntil(() => arrived() || gone(), low, 6),
      stepDo(() => { if (h === A) lines.forEach((t, i) => later(i * 1.3, () => { const who = i % 2 ? B : A; if (who.planName === 'squabble') humanSay(who, t[0]); })); }),
      stepPose(low, 1.3 * lines.length + 1.2), stepDo(() => { if (h === A) { take(); humanSay(B, pick(['Teamwork.', 'That took two adults.', 'We are so good at this.'])); } })], 3);
  }
}
function planCleanup(h, p, sayEw) {
  // a real chore: find it (unless they watched it happen), get paper towels and spray from the kitchen, scrub it out of the floor
  // (it shrinks as they work), then take the mess to the bin. All of it at priority 2, so the cat has a while to get up to things.
  p.cleaner = h; h.patience -= 20; h.calmT = 0; pop('-PATIENCE', h.x, 2.0, h.z, 'bad');   // nobody likes this job
  const st = fetchStand({ x: p.x, z: p.z }), low = p.y > 0.3 ? 'reach' : 'kneel', steps = [];
  steps.push(stepSay(pick(sayEw ? ['EW. Okay. Paper towels.', 'On the RUG. Why is it always the rug.', 'Gross. I got it. I GOT it.'] : ['What is that smell?', 'Did the cat... where IS it?', 'I can smell it. Where did you DO it?'])));
  if (!sayEw) { const a = rr(0, TAU), [sx, sz] = navNearestFree(p.x + Math.sin(a) * 1.7, p.z + Math.cos(a) * 1.7);
    steps.push(stepGo(sx, sz), stepWait(1.4, 'hips'), stepDo(() => humanSay(h, pick(['Not here...', 'Where...', 'I KNOW you did something.']))), stepWait(1.0, 'hips'),
      stepGo(st[0], st[1]), { k: 'faceTo', x: p.x, z: p.z }, stepDo(() => humanSay(h, pick(['Oh, there it is. Gross.', 'FOUND it. Ugh.', 'Why is it always somewhere you step.']))), stepPose('bend', 0.8)); }
  steps.push(stepSpot('sink'), stepPose('reach', 1.2), stepDo(() => humanSay(h, pick(['Paper towels. Spray. Gloves?', 'Where are the good paper towels.', 'Okay. Supplies.']))), stepPose('reach', 0.8),
    stepGo(st[0], st[1]), { k: 'faceTo', x: p.x, z: p.z },
    stepUntil((hh, t) => { p.clean = Math.min(1, t / 6.5); if (t > 3 && !p.said) { p.said = true; humanSay(hh, pick(['It is IN the fibres.', 'Why is it so... sticky.', 'Scrub, scrub, scrub. My life.'])); } return t >= 6.5 || G.pukes.indexOf(p) < 0; }, low),
    stepDo(() => { const i = G.pukes.indexOf(p); if (i >= 0) G.pukes.splice(i, 1); }), stepPose('bend', 0.6),
    stepSpot('cabinet'), stepPose('bend', 0.9), stepDo(() => humanSay(h, pick(['There. Like it never happened.', 'Done. Disgusting. Done.', 'And THAT is why we have hard floors. We do not have hard floors.']))));
  setPlan(h, 'cleanup', steps, 2);
}
function drawPukes() {
  for (const p of G.pukes || []) {
    const y = p.y + 0.004, cs = Math.cos(p.rot), sn = Math.sin(p.rot), k = 1 - 0.8 * (p.clean || 0);   // it shrinks as it is scrubbed
    put('sph', p.x, y, p.z, p.rot, 0, 0, 0.2 * k, 0.016, 0.15 * k, C('#b7a06a'));
    put('sph', p.x + cs * 0.06 * k, y + 0.002, p.z - sn * 0.05 * k, p.rot + 0.7, 0, 0, 0.1 * k, 0.014, 0.08 * k, C('#c9b47e'));
    if ((p.clean || 0) < 0.5) put('sph', p.x - cs * 0.02, y + 0.012, p.z + sn * 0.02, p.rot, 0, 0, 0.085, 0.032, 0.036, C('#6e5538'));   // the hairball itself goes first
  }
}

// ---------- the piano and the hairball ----------

// ---- piano: walking along the keys plays them, one note per paw; landing on them plays a cluster. It is noise: it wakes,
// annoys a little and counts as asking (5 AM piano is a real breakfast tactic) ----
const PIANO = { on: false, ph: 0, t: 0 };
MOVES.piano = { press: 5, annoy: 2.2, wake: 9, loud: 12 };
// semitone above the lowest C under a paw at (x,z), or -1 off the keys; the back of the keys reaches the black ones
function pianoKeyAt(x, z) {
  const K = PIANO_PLAN, z0 = hk(K.z0), z1 = hk(K.z1), x0 = hk(K.x0), x1 = hk(5.36);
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
          if (H.beat <= 0) { const k = clamp((H.t - HACK.wind) / (HACK.max - HACK.wind), 0, 1); H.beat = 0.95 - 0.15 * k + rr(-0.04, 0.08); AU.hack(k); c.meowT = 0.2; pop(pick(['hk', 'HKK', 'hrk', 'hk-hk', 'HURK']), c.x, c.y + 0.5, c.z, 'cat'); hackCall(); }
        }
        if (H.t >= HACK.max) hackEnd(true);
      }
    }
  }
  // a mess nobody has picked up yet: the nearest free staffer comes for it
  for (const p of G.pukes) {
    p.t += dt; if (p.cleaner || p.t < 2) continue;
    let best = null, bd = 1e9; for (const h of HUM) { if (!h.awake || h.hidden || h.pri >= 2 || h.pinned || h.lying) continue; const d = d2(h.x, h.z, p.x, p.z); if (d < bd) { bd = d; best = h; } }
    if (best) planCleanup(best, p);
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
}
// a watcher's verdict once the hacking stops
function hackAfter(h) {
  const p = G.pukes.find(q => !q.cleaner && q.t < 1);
  if (p && HUM.includes(h)) { planCleanup(h, p, true); return; }
  if (p) { humanSay(h, pick(['EW.', 'Oh, gross.'])); return; }
  humanSay(h, G.hackFalse >= 2 ? pick(['Again?! Nothing. AGAIN.', 'You are doing this on purpose.']) : pick(['...false alarm.', 'Okay. You are fine. You are FINE?', 'Huh. Nothing. Okay.']));
  if (G.hackFalse >= 2) h.patience -= 3;
}
function planCleanup(h, p, sayEw) {
  p.cleaner = h; const st = fetchStand({ x: p.x, z: p.z });
  setPlan(h, 'cleanup', [stepSay(pick(sayEw ? ['EW. Okay. Paper towels.', 'On the RUG. Why is it always the rug.', 'Gross. I got it. I GOT it.'] : ['Who left this? Ugh. Fine.', 'Is that... a hairball? Great.'])),
    stepGo(st[0], st[1]), { k: 'faceTo', x: p.x, z: p.z }, stepPose(p.y > 0.3 ? 'reach' : 'kneel', 2.4),
    stepDo(() => { const i = G.pukes.indexOf(p); if (i >= 0) G.pukes.splice(i, 1); humanSay(h, pick(['There. Like it never happened.', 'Done. Disgusting. Done.'])); })], 2);
}
function drawPukes() {
  for (const p of G.pukes || []) {
    const y = p.y + 0.004, cs = Math.cos(p.rot), sn = Math.sin(p.rot);
    put('sph', p.x, y, p.z, p.rot, 0, 0, 0.2, 0.016, 0.15, C('#b7a06a'));
    put('sph', p.x + cs * 0.06, y + 0.002, p.z - sn * 0.05, p.rot + 0.7, 0, 0, 0.1, 0.014, 0.08, C('#c9b47e'));
    put('sph', p.x - cs * 0.02, y + 0.012, p.z + sn * 0.02, p.rot, 0, 0, 0.085, 0.032, 0.036, C('#6e5538'));   // the hairball itself
  }
}

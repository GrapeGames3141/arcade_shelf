// ---------- Cat Distribution System: shared rules for every phase ----------
// The household did not ask for a cat. Each recipient has RESISTANCE (h.resist, 100 -> 0); at 0 they are "won over" (h.accepted).
// Being seen indoors by a recipient who still resists gets the cat carried to the landing (planEvict). Coming back wears them down.
function say(h, s, key, cd) { if (!h || !h.awake) return false; if (key) { if (h.cd[key] > 0) return false; h.cd[key] = cd || 6; } humanSay(h, Array.isArray(s) ? pick(s) : s); return true; }
const catNear = (x, z, r) => d2(CAT.x, CAT.z, x, z) < r;
const busy = h => h.pri >= 2 || h.planName === 'carry';
const catOutside = () => CAT.z > INZ1 + 0.02;
const OUTP = { x: hk(2.9), z: hk(5.3) };                    // the doormat
const ANSWER = { x: hk(3.2), z: hk(3.78) };                // where someone stands to open the front door (latch side, so the gap stays clear)
DOORS.front.max = 0.95;
const CHAPTERS = [{ id: 'case', title: 'CASE 4B' }];

Object.assign(LINES, {
  evictGo: [['Okay, buddy. Out you go.', 'Nope. Not our cat. Come here.', 'Alright, little guy. Field trip.', 'Come on. You have a home. Somewhere. Probably.'], ['Out. OUT.', 'No. Absolutely not. Come here.', 'We do not HAVE a cat.', 'Marcus! It is in the apartment AGAIN.']],
  evictHold: [['Oof. You are very relaxed about this.', 'Do not look at me like that.', 'It is nothing personal.'], ['Do not purr at me. It will not work.', 'You are someone else\'s problem.', 'Why are you so SOFT.']],
  evictDone: [['Go home, buddy.', 'There. Go find your people.', 'Bye. ...Bye.'], ['Go HOME.', 'And stay out.', 'Shoo. Please. Shoo.']],
  evictMiss: [['Where did it go?', 'It was RIGHT here.', 'He is fast. It. IT is fast.'], ['Where is it. WHERE is it.', 'It is in the walls now. Great.', 'I am not crawling under there.']],
  itsBack: [['...It is back.', 'Oh. Hello again.', 'How do you keep doing that?'], ['It is BACK?', 'HOW is it back?', 'Marcus. MARCUS. It is back.', 'I JUST put you out.']],
  upHigh: [['How did it get up THERE?', 'Okay. That is impressive.'], ['Get DOWN from there.', 'That is not for cats. Nothing here is for cats.']],
  doorWho: [['Did you hear that? At the door?', 'Is somebody out there?', 'Hang on, I will look.'], ['What is that NOISE?', 'Somebody is at the door.', 'I will get it. Again.']],
  doorCat: [['...It is a cat.', 'Oh. Hey. It is just a cat.', 'Hi. You are not a package.'], ['It is a cat. Why is it a cat?', 'No. No thank you.', 'Whose cat is this?']],
  scratch: [['NOT the couch!', 'Hey! HEY. That is a real couch.'], ['The COUCH! That couch was eight hundred dollars!', 'Whose cat IS this?']],
  box: [['It likes the box.', 'He came in a box. Now he is in the box.'], ['Do not look at it. Looking is how it gets you.', 'It is in the box again.']],
  pet: [['See, you CAN be sweet.', 'Aww. Hi, cat.', 'Who is a good... visitor.'], ['Okay. One pat. ONE.', 'Hi, baby. I mean cat. Hi, CAT.', 'This means nothing.']],
  hello: [['Hey, cat.', 'Oh, hi, buddy.'], ['Hello, not-our-cat.', 'Hi. Do not get comfortable.']],
  pinned: [["I can't move. There is a cat on me.", 'Dana? Can you bring me... everything?'], ["I can't get up. The cat is on me.", 'Marcus? I am pinned. Bring snacks.']],
  counter: [['Off the counter, bud.', 'Paws. Floor.'], ['Off.', 'We EAT there.', 'That is a counter. You are a stranger.']],
  sprayGo: [['Okay. That is it.'], ['Okay. That is it. Where is the plant mister.', 'You have earned the plant mister.']],
  tunaGo: [['Okay. Okay okay okay. Do NOT tell Dana.', 'Just a little tuna. So it has strength. To leave.', 'She is not looking. Quick.'], ['...Fine. A tiny bit. TINY.', 'Do not tell Marcus.']],
  feedPour: [['There. You did not get this from me.', 'Eat fast.', 'This is a one-time thing.'], ['There. Happy?', 'One saucer. That is it.']],
  bowlFull: [['You HAVE tuna. Right there.', 'Eat the evidence, buddy.'], ['There is already... Marcus. MARCUS. Did you FEED it?']]
});

// ---- hiding places ----
const HIDES = [
  { id: 'sofa', name: 'UNDER THE SOFA', ex: hk(-1.95), ez: hk(3.5), ey: 0, hx: hk(-3.0), hz: hk(3.62), low: true, look: [hk(-3.5), hk(2.8)], lx: hk(-3.5), lz: hk(3.6) },
  { id: 'bed', name: 'UNDER THE BED', ex: hk(-4.0), ez: hk(-2.1), ey: 0, hx: hk(-4.0), hz: hk(-2.8), low: true, look: [hk(-4.0), hk(-1.8)] },
  { id: 'basket', name: 'IN THE LAUNDRY', ex: hk(-5.36), ez: hk(-1.3), ey: 0.44, hx: hk(-5.36), hz: hk(-1.3), low: true, look: [hk(-4.8), hk(-1.3)] },
  { id: 'tub', name: 'IN THE BATHTUB', ex: hk(4.7), ez: hk(-4.07), ey: 0.56, hx: hk(4.7), hz: hk(-4.07), low: true, look: [hk(4.7), hk(-3.35)] }
];
const hideById = id => HIDES.find(s => s.id === id);
function hideCtx(L) {
  const c = CAT, S = L.S;
  if (S.hid) return { mis: { label: 'COME OUT', fn: () => L.unhide() }, charm: { label: 'KEEP STILL', first: true, fn: () => { } } };
  if (c.mode === 'free' || c.mode === 'sit') for (const s of HIDES) if (catNear(s.ex, s.ez, 0.7) && Math.abs(c.y - s.ey) < 0.15 && !catOutside()) return { charm: { label: 'HIDE ' + s.name, first: true, fn: () => L.hide(s) } };
  return null;
}
// steps for one person to look in one hiding place; found(h, s) runs if the cat is in it
function stepsCheck(h, s, L, found) {
  return [stepGo(s.look[0], s.look[1]), { k: 'faceTo', x: s.lx !== undefined ? s.lx : s.ex, z: s.lz !== undefined ? s.lz : s.ez }, stepDo(() => { h.checking = s.id; }), stepPose(s.id === 'tub' || s.id === 'basket' ? 'reach' : 'crouch', 1.7),
    stepDo(() => { h.checking = null; L.S.checks[s.id] = G.time; if (L.S.left && L.S.left[s.id] && G.time - L.S.left[s.id] < 14) { L.S.left[s.id] = 0; L.S.justMissed = (L.S.justMissed || 0) + 1; pop('JUST MISSED YOU', s.ex, 1.4, s.ez, 'good'); } if (L.S.hid === s) found(h, s); })];
}

function lowerResist(h, amt, quiet) {
  if (!LESSON.resist || h.accepted || !h.awake || amt <= 0) return;
  h.resist -= amt; h.lookCat = 2;
  if (h.resist <= 0) { h.resist = 0; h.accepted = true; h.patience = Math.max(h.patience, 70); pop('WON OVER!', h.x, 2.0, h.z, 'good'); AU.ding(); h.stats.caves++; if (LESSON.onAccept) LESSON.onAccept(h); }
}

// ---- the front door ----
// someone goes to the door, opens it and looks out for o.hold seconds. o.blind: they are busy with their hands and see nothing at their feet.
function planAnswerDoor(h, o) {
  o = o || {}; const d = DOORS.front, S = LESSON.S;
  setPlan(h, o.name || 'answer', [o.sayGo ? stepSay(o.sayGo) : stepWait(0.05), stepGo(ANSWER.x, ANSWER.z, { face: 0.35 }), stepPose('door', 0.35),
    stepDo(() => { d.tgt = 1; d.hold = true; AU.door(); S.doorBy = h; h.blind = !!o.blind; S.doorOpenT = G.time; if (o.onOpen) o.onOpen(h); }),
    ...(o.mid || [stepUntil((hh, t) => t > (o.hold || 4.5), 'stand')]),
    stepDo(() => { h.blind = false; if (o.onClose) o.onClose(h); d.tgt = 0; d.hold = false; S.doorBy = null; }), stepWait(0.4, 'stand')], o.pri || 2);
}
// carry the cat to the landing and shut the door on it
function planEvict(h, o) {
  o = o || {}; const d = DOORS.front, L = LESSON, S = L.S;
  if (catOutside()) { say(h, h.id ? ['GO. HOME.', 'I can HEAR you out there.'] : ['Go home, buddy!', 'Please stop yelling at our door.'], 'yellOut', 6); setPlan(h, 'huff', [stepPose('hips', 1.2)], 1); return; }
  h.cd.notice = 9;
  setPlan(h, 'carry', [stepSay(o.sayGo || line(h, 'evictGo')), stepChase(1.4, o.chaseMax || 7, 1.95), stepFaceCat(), stepPose('reach', 0.25), stepDo(() => {
    if (!h.chaseOk || !catReachable() || CAT.mode === 'hidden' || catOutside() || d2(h.x, h.z, CAT.x, CAT.z) > 1.8) { humanSay(h, line(h, 'evictMiss')); h.plan.length = 0; if (L.onEvictMiss) L.onEvictMiss(h); return; }
    if (CAT.sit) { const s = CAT.sit; CAT.sit = null; onCatLeftSit(s); } CAT.mode = 'held'; CAT.heldBy = h; CAT.act = null; CAT.jump = null; CAT.zoomT = 0; h.carry = 'cat'; AU.mrow();
    humanSay(h, line(h, 'evictHold')); indignity(o.indignity === undefined ? 7 : o.indignity); narr('CDS: You are being removed. Press JUMP over and over to squirm free. Or allow it, and simply come back.', 'grabbed');
    h.plan.unshift(stepGo(SPOT.door.x, SPOT.door.z, { sp: 1.6, face: 0 }));
  }), stepDo(() => { if (CAT.heldBy !== h) { h.plan.length = 0; return; } d.tgt = 1; d.hold = true; S.doorBy = h; AU.door(); }), stepWait(0.75, 'carry'), stepPose('bend', 0.4),
  stepDo(() => {
    if (CAT.heldBy !== h) return;
    CAT.x = OUTP.x; CAT.z = OUTP.z; CAT.y = 0; CAT.h = Math.PI; CAT.mode = 'free'; CAT.heldBy = null; h.carry = null; S.out = true; camSnap();
    humanSay(h, line(h, 'evictDone')); h.stats.evict++; S.evictions = (S.evictions || 0) + 1; h.owes = true; pop('PUT OUT', OUTP.x, 0.9, OUTP.z, 'bad');
    narr('CDS: You have been placed on the landing. This is a scheduling error on their part. PAW AT DOOR, or wait for it to open.', 'putout'); if (L.onEvicted) L.onEvicted(h);
  }), stepWait(0.7, 'stand'), stepDo(() => { d.tgt = 0; d.hold = false; S.doorBy = null; })], 3);
}

// phase(o): a story lesson with the shared CDS rules
function phase(o) {
  const L = story(Object.assign({ chapter: 0, resist: false, wriggleNeed: 5, noticeT: 0.9 }, o));
  L.tick = function (dt) {
    const S = this.S, d = DOORS.front;
    if (d.tgt === 1 && (!S.doorBy || !['answer', 'carry', 'deliver', 'trash', 'leave'].includes(S.doorBy.planName))) { if (S.doorBy) S.doorBy.blind = false; d.tgt = 0; d.hold = false; S.doorBy = null; }
    const out = catOutside(); if (S.out === undefined) S.out = out;
    if (CAT.mode !== 'held' && out !== S.out) { S.out = out; if (!out) { S.entries = (S.entries || 0) + 1; if (this.onEnter) this.onEnter(); } else if (this.onExit) this.onExit(); }
    for (const h of everyone()) {
      if (h.kind === 'dog') continue;
      const sees = h.awake && !busy(h) && !out && CAT.mode !== 'held' && humanSees(h);
      h.seeT = sees ? (h.seeT || 0) + dt : Math.max(0, (h.seeT || 0) - dt * 2);
      if (h.seeT > this.noticeT && !(h.cd.notice > 0)) { h.seeT = 0; if (this.noticed) this.noticed(h); }
    }
    if (o.tick) o.tick.call(this, dt);
  };
  L.onStim = function (h, type, m, k) { if (this.resist && m.cute && h.awake) lowerResist(h, m.cute * k * (type === 'boxCute' ? 0.45 : 0.9)); if (o.onStim) o.onStim.call(this, h, type, m, k); };
  L.hiddenFrom = function (h) { if (h.blind) return true; const s = this.S && this.S.hid; if (s && h.checking !== s.id) return true; return o.hiddenFrom ? o.hiddenFrom.call(this, h) : false; };
  L.hide = function (s) { const S = this.S; S.hid = s; S.used = S.used || {}; if (!S.used[s.id]) { S.used[s.id] = true; S.nUsed = (S.nUsed || 0) + 1; } if (CAT.sit) { const k = CAT.sit; CAT.sit = null; onCatLeftSit(k); } CAT.mode = 'hidden'; CAT.x = s.hx; CAT.z = s.hz; CAT.y = s.ey > 0.3 ? s.ey - 0.25 : 0; AU.pat(); pop('hidden', s.ex, 0.6, s.ez, 'cat'); narr('CDS: Hidden. Nobody can see you until they look right in here. COME OUT when the coast is clear.', 'hid'); if (this.onHide) this.onHide(s); };
  L.unhide = function () { const S = this.S, s = S.hid; if (!s) return; S.hid = null; (S.left = S.left || {})[s.id] = G.time; CAT.mode = 'free'; CAT.x = s.ex; CAT.z = s.ez; CAT.y = s.ey; CAT.vy = 0; CAT.sit = null; };
  const setup = L.setup;
  L.setup = function () { setup.call(this); const S = this.S; S.checks = S.checks || {}; S.left = {}; S.evictions = 0; S.entries = 0; };
  const draw = L.drawScene;
  L.drawScene = function () { const s = this.S && this.S.hid; if (s && s.low && s.ey < 0.3) { const ax = lerp(s.ex, s.hx, 0.45), az = lerp(s.ez, s.hz, 0.45), a = angTo(s.hx, s.hz, s.ex, s.ez), px = Math.cos(a) * 0.045, pz = -Math.sin(a) * 0.045; TGT = SET.dynN; sph(ax + px, 0.1, az + pz, 0.022, C('#d8ff8a', 1.6)); sph(ax - px, 0.1, az - pz, 0.022, C('#d8ff8a', 1.6)); TGT = SET.dyn; } if (draw) draw.call(this); };
  L.draw = function () { for (const it of this.items) if (it.st === 'world') it.draw(it.x, it.y, it.z, it.h || 0); this.drawScene(); };
  return L;
}

// ---- extra art ----
ATLAS_EXTRA.push(() => {
  atlasRect('cdslabel', 176, 88, (g, w, h) => { g.fillStyle = '#fffdf2'; g.fillRect(0, 0, w, h); g.strokeStyle = '#222'; g.lineWidth = 3; g.strokeRect(3, 3, w - 6, h - 6); g.fillStyle = '#c0392b'; g.font = 'bold 30px sans-serif'; g.textAlign = 'center'; g.fillText('C.D.S.', w / 2, 36);
    g.fillStyle = '#222'; g.font = 'bold 12px sans-serif'; g.fillText('DELIVER TO: 4B', w / 2, 56); g.font = 'bold 13px sans-serif'; g.fillStyle = '#c0392b'; g.fillText('NO RETURNS', w / 2, 76); });
  atlasRect('flyer', 96, 128, (g, w, h) => { g.fillStyle = '#fffbe8'; g.fillRect(0, 0, w, h); g.fillStyle = '#c0392b'; g.fillRect(0, 0, w, 30); g.fillStyle = '#fff'; g.font = 'bold 17px sans-serif'; g.textAlign = 'center'; g.fillText('FOUND CAT', w / 2, 22);
    g.fillStyle = '#b8b0a0'; g.fillRect(18, 38, 60, 46); g.fillStyle = '#e8943a'; g.beginPath(); g.ellipse(52, 62, 22, 12, 0.4, 0, TAU); g.fill(); g.fillStyle = '#333'; g.font = '9px sans-serif'; g.fillText('very friendly', w / 2, 98); g.fillText('(too friendly)', w / 2, 110); g.fillText('PLEASE CLAIM', w / 2, 122); });
  atlasRect('clip', 64, 96, (g, w, h) => { g.fillStyle = '#8a6a44'; g.fillRect(0, 0, w, h); g.fillStyle = '#fbf8ee'; g.fillRect(6, 12, w - 12, h - 18); g.fillStyle = '#9aa0a6'; g.fillRect(20, 4, 24, 12); g.fillStyle = '#333'; g.font = 'bold 9px sans-serif'; g.textAlign = 'center'; g.fillText('LEASE', 32, 28); g.fillText('p.4: NO PETS', 32, 42); g.fillStyle = '#999'; for (let i = 0; i < 5; i++) g.fillRect(12, 50 + i * 8, 40, 3); });
});
VLOOKS.okafor = { name: 'Mr. Okafor', nick: 'THE LEASE', s: 1.0, wide: 1.1, skin: C('#6b4630'), hair: C('#c9c9cf'), short: true, specs: true, voice: 96,
  day: { top: C('#7a5a3a'), pants: C('#3a3f4a'), shoe: C('#2a221c'), mat: 0 } };

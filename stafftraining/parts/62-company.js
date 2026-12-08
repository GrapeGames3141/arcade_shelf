// ---------- Chapter 3, COMPANY: lessons 13-15 ----------

// ===== 13. THE HOUSEGUEST (dog-sitting Waffles) =====
const DOGBED = planned({ x: 4.3, z: 3.45 }), DOGBOWL = planned({ x: 3.6, z: 3.1 });
const L_DOG = story({
  id: 'dog', chapter: 2, title: 'THE HOUSEGUEST', start: T(16, 0), end: T(17, 30), rate: 0.5,
  rule: 'A dog in the house is not a threat. A dog in the house is an alibi.',
  tips: ['They are dog-sitting Waffles. Knock something over when nobody can see you but Waffles is nearby, and Waffles gets the blame.', 'If a staff member sees you do it, you get the blame. Check who is looking.', 'His bowl is by the front door. So is his bed. Both are now yours.', 'Waffles will try to play. He means well. He means well very loudly.'],
  failText: 'Waffles was a perfect guest. Nobody suspected a thing, because nothing happened.', winText: 'Waffles went home with a reputation and a bag of treats. You went home with his bed. You were already home.',
  tod(c) { return todMix('day', 'dusk', clamp((c - T(16, 30)) / 60, 0, 1)); },
  setup() {
    placeHuman(HUM[0], { spot: 'sofaM', kind: 'seat', pose: 'tv' }); placeHuman(HUM[1], { spot: 'chair', kind: 'seat', pose: 'type' });
    catReset(...P(-0.4, -1.2), Math.PI); G.tvOn = true;
    this.dog = addVisitor('dog', { ...PO(-2.4, 2.7), h: Math.PI }); this.dog.meter = 100; this.dog.noChip = false;
    this.S = { blames: 0, bowl: 1, bedT: 0, catBlamed: false, danaBlames: 0, lastP: null, lickCd: 6, tailCd: 30, bathDog: false };
    this.obj = [{ id: 'blame', text: 'Get Waffles blamed', n: 0, of: 3 }, { id: 'bowl', text: 'Eat from his bowl' }];
    this.extra = [{ id: 'bed', text: 'Sleep in his bed for 8 seconds' }, { id: 'bath', text: 'Get him shut in the bathroom' }, { id: 'clean', text: 'Never get blamed yourself' }];
    this.events = [[T(16, 1), function () { humanSay(HUM[0], 'Who is a good boy? Waffles is a good boy.'); later(2, () => humanSay(HUM[1], 'Biscuit is ALSO a good boy. Allegedly.')); }],
      [T(16, 45), function () { if (this.S.bowl === 0) setPlan(HUM[0], 'refill', [stepGo(DOGBOWL.x - 0.5, DOGBOWL.z - 0.4), stepPose('pour', 1.2), stepDo(() => { this.S.bowl = 1; humanSay(HUM[0], 'Who ate all your food, Waffles? Did you?'); })], 2); }],
      [T(17, 20), function () { AU.doorbell(); const p = addVisitor('priya', { ...PO(2.9, 3.7), h: Math.PI }); p.noChip = true; humanSay(p, 'Hi! Was he good?'); later(2, () => humanSay(HUM[0], 'He was PERFECT.')); later(4, () => humanSay(HUM[1], '...Mostly.')); setPlan(this.dog, 'greet', [stepGo(...P(2.9, 3.1)), stepDo(() => { this.dog.mood = 'excited'; humanSay(this.dog, 'WOOF WOOF'); }), stepUntil(NEVER, 'stand')], 3); }]];
    narr('MANUAL: The staff are dog-sitting. This is not a crisis. This is an opportunity.', null, 5);
  },
  visChip(v) { return v.kind === 'dog' ? { label: 'HAPPINESS', val: v.meter, status: { happy: 'happy', excited: 'VERY happy', bow: 'wants to play', sad: 'in trouble', sleep: 'asleep' }[v.mood] || '' , color: 'var(--gold)' } : { label: 'PATIENCE', val: 100, status: 'here for Waffles' }; },
  schedule(h) {
    const S = this.S;
    if (h.kind === 'dog') {
      h.mood = 'happy'; const c = CAT, r = rnd(), sees = d2(h.x, h.z, c.x, c.z) < 6 && c.y < 0.3 && losClear(h.x, h.z, c.x, c.z);
      if (S.bathDog) { setPlan(h, 'bath', [stepSpot('vanity'), stepUntil(() => !S.bathDog, 'stand')]); return; }
      if (sees && r < 0.35) { setPlan(h, 'play', [stepChase(1.1, 5, 1.8), stepFaceCat(), stepDo(() => { h.mood = 'bow'; humanSay(h, 'WOOF!'); }), stepWait(2, 'stand'), stepDo(() => { h.mood = 'happy'; })]); return; }
      if (r < 0.55 && !S.bedTaken) { setPlan(h, 'nap', [stepGo(DOGBED.x, DOGBED.z), stepDo(() => { h.mood = 'sleep'; }), stepUntil((hh, t) => t > 14 || S.bedTaken, 'stand'), stepDo(() => { h.mood = 'happy'; })]); return; }
      if (r < 0.7 && S.bowl > 0) { setPlan(h, 'eat', [stepGo(DOGBOWL.x - 0.15, DOGBOWL.z - 0.3), stepWait(3, 'stand'), stepDo(() => { S.bowl = 0; })]); return; }
      const M = HUM[0], spots = [[M.x + 0.7, M.z - 0.6], P(-3.4, 1.4), P(-4.2, 0.4), P(0.6, -1.4), P(2.2, 2.6)], p = pick(spots), [nx, nz] = navNearestFree(p[0], p[1]);
      setPlan(h, 'wander', [stepGo(nx, nz, { sp: 1.6 }), stepWait(2 + rnd() * 3, 'stand')]); return;
    }
    if (h.kind === 'guest') { setPlan(h, 'visit', [stepUntil(NEVER, 'stand')]); return; }
    if (h.id === 0) { setPlan(h, 'tv', [stepSeat('sofaM', 'tv'), stepUntil(NEVER, 'tv')]); return; }
    if (G.clock >= T(16, 50) && G.clock < T(17, 5)) { setPlan(h, 'cook', [stepSpot('stove'), stepUntil(() => G.clock >= T(17, 5), 'cook')]); return; }
    setPlan(h, 'work', [stepSeat('chair', 'type'), stepUntil(() => G.clock >= T(16, 50) && G.clock < T(17, 5), 'type', 30)]);
  },
  blameFor(h, p) {
    const d = this.dog; if (!d || this.S.bathDog) return null; if (p.by === -99) return d;   // his tail did it
    if (G.time - p.by > 4) return null;
    return (d2(d.x, d.z, p.x, p.z) < 2.8 || (roomOf(d.x, d.z) === roomOf(p.x, p.z) && d2(d.x, d.z, p.x, p.z) < 5)) ? d : null;
  },
  onBlame(h, d, p) {
    const S = this.S; h.lookCat = 0;
    if (S.lastP === p) return; S.lastP = p;
    if (p.by === -99) { humanSay(h, h.id ? 'Waffles, your TAIL.' : 'Ha. Tail of destruction.'); return; }
    S.blames++; objCount('blame', S.blames); pop('WAFFLES DID IT', d.x, 1.3, d.z, 'good'); AU.ding();
    humanSay(h, h.id ? pick(['WAFFLES. No.', 'Waffles! Really?', 'Bad dog. BAD.']) : pick(['Waffles, buddy, no...', 'Aw, Waffles. Come on.', 'Did you do that, Waffles?']));
    d.mood = 'sad'; d.meter = Math.max(20, d.meter - 25); setPlan(d, 'sad', [stepWait(3.5, 'stand'), stepDo(() => { AU.whine(d); })], 3);
    if (h.id === 1) S.danaBlames++;
    if (h.id === 1 && S.danaBlames >= 2 && !S.bathDone) { S.bathDone = true; later(2.5, () => this.dogTimeout(h)); }
    else later(3, () => { humanSay(h, h.id ? 'Okay. Fine. One treat. Do not look at me like that.' : 'I am sorry, buddy. Here. Treat.'); d.mood = 'excited'; d.meter = 100; });
  },
  dogTimeout(h) {
    const S = this.S, d = this.dog; humanSay(h, 'Okay. Waffles. Bathroom. Time-out.');
    setPlan(h, 'dogout', [stepGo(DOORS.bath.outX, DOORS.bath.outZ), stepDo(() => { S.bathDog = true; DOORS.bath.tgt = 1; setPlan(d, 'bath', [stepGo(SPOT.vanity.x - 0.75, SPOT.vanity.z, { sp: 1.2, face: SPOT.vanity.h }), stepDo(() => { d.mood = 'sad'; }), stepUntil(() => !S.bathDog, 'stand'), stepDo(() => { d.mood = 'happy'; })], 4); /* nose to the corner, sulking */ }),
      // hold the door until he is all the way in, not just his nose
      stepUntil(() => roomOf(d.x, d.z) === 'bath' && d.z < DOORS.bath.z - 0.7, 'point', 25), stepDo(() => {
        if (!(roomOf(d.x, d.z) === 'bath' && d.z < DOORS.bath.z - 0.5)) { S.bathDog = false; h.plan.length = 0; humanSay(h, 'Fine. FINE. Stay out here, then.'); return; }
        DOORS.bath.keepClosed = true; DOORS.bath.tgt = 0; extraDone('bath'); pop('DOG IN TIME-OUT', d.x, 1.2, d.z, 'good'); }), stepWait(1.5), stepSay('Twenty minutes. Think about what you did.'),
      stepDo(() => later(22, () => { S.bathDog = false; DOORS.bath.keepClosed = false; DOORS.bath.tgt = 1; humanSay(HUM[0], 'Is Waffles in the BATHROOM? Aw. Come here, buddy.'); }))], 3);
  },
  onStim(h, type, m) { if (type === 'knock' && m.saw) this.S.catBlamed = true; },
  context() {
    const S = this.S, c = CAT, d = this.dog;
    if (c.y < 0.2 && S.bowl > 0 && catNear(DOGBOWL.x, DOGBOWL.z, 0.55)) return { charm: { label: 'EAT HIS FOOD', fn: () => { c.h = angTo(c.x, c.z, DOGBOWL.x, DOGBOWL.z); catAct('eat', 2.2, 2.0, () => { S.bowl = 0; objDone('bowl'); pop('DOG FOOD. TASTES LIKE VICTORY', DOGBOWL.x, 0.6, DOGBOWL.z, 'good'); if (d2(d.x, d.z, c.x, c.z) < 4) { d.mood = 'sad'; humanSay(d, '...woof?'); } for (const h of HUM) if (humanSees(h)) say(h, ['Is he eating the DOG FOOD?', 'Biscuit, that is not your food. Not that you care.'], 'dogfood', 9); }); AU.crunch(); } } };
    if (c.y < 0.2 && catNear(DOGBED.x, DOGBED.z, 0.55) && !(catSitting(['loaf']) && S.bedTaken)) return { charm: { label: 'TAKE HIS BED', fn: () => { catSit('loaf', null, DOGBED.x, DOGBED.z, 0.06, c.h); S.bedTaken = true; if (d.mood === 'sleep') { d.mood = 'sad'; setPlan(d, 'evicted', [stepGo(DOGBED.x - 0.7, DOGBED.z), stepFaceCat(), stepDo(() => AU.whine(d)), stepWait(5, 'stand')], 3); } } } };
    return null;
  },
  tick(dt) {
    const S = this.S, c = CAT, d = this.dog;
    if (S.bedTaken && !(catSitting(['loaf']) && catNear(DOGBED.x, DOGBED.z, 0.4))) S.bedTaken = false;
    if (S.bedTaken) { S.bedT += dt; if (S.bedT > 8) extraDone('bed'); } else S.bedT = 0;
    // Waffles is affectionate: he licks the cat if it stays on the floor next to him
    S.lickCd -= dt; if (S.lickCd <= 0 && c.y < 0.2 && c.mode !== 'hidden' && d2(d.x, d.z, c.x, c.z) < 0.6 && d.mood !== 'sleep') { S.lickCd = 9; pop('SLOBBERED', c.x, c.y + 0.6, c.z, 'bad'); indignity(3); humanSay(d, 'woof'); narr('MANUAL: You have been licked by a dog. Groom. Immediately.', 'lick'); }
    // and his tail clears low tables on its own, now and then (free chaos, not counted)
    S.tailCd -= dt; if (S.tailCd <= 0 && d.moving) for (const p of PROPS) if (p.st === 'home' && (p.def.surf === 'ctable' || p.def.surf === 'tvstand') && d2(d.x, d.z, p.x, p.z) < 0.7) { S.tailCd = 40; knockProp(p, false); p.by = -99; pop('tail swipe', d.x, 0.9, d.z, 'cat'); break; }
  },
  finishExtras() { if (!this.S.catBlamed) extraDone('clean'); },
  draw() {
    put('cyl', DOGBED.x, 0.05, DOGBED.z, 0, 0, 0, 0.8, 0.1, 0.62, C('#9a5a3a')); put('cyl', DOGBED.x, 0.09, DOGBED.z, 0, 0, 0, 0.6, 0.06, 0.46, C('#e8d8b8'));
    put('cyl', DOGBOWL.x, 0.03, DOGBOWL.z, 0, 0, 0, 0.3, 0.06, 0.3, C('#3f6fb0')); if (this.S.bowl > 0) put('cyl', DOGBOWL.x, 0.055, DOGBOWL.z, 0, 0, 0, 0.24, 0.03, 0.24, C('#7a4a2a'));
  },
  staffStatus(h) { return h.planName === 'dogout' ? 'dog discipline' : null; },
  status() { return 'WAFFLES BLAMED ' + this.S.blames + (this.S.catBlamed ? '  ·  you were seen once' : ''); }
});

// ===== 14. THE SMALL HUMAN =====
const L_NIECE = story({
  id: 'niece', chapter: 2, title: 'THE SMALL HUMAN', start: T(12, 0), end: T(14, 0), rate: 0.65,
  // the treat bag on the kitchen counter: knock it down and Junie, who knows exactly what that crinkle means, runs over and tears it open
  props: [{ id: 'treats', name: 'TREAT BAG', surf: 'counter', px: 1.0, pz: -3.98, shape: 'treats', frag: 0, annoy: 4, loud: 0.4 }],
  rule: 'The small human cannot be trained. It can only be outlasted. Also it has snacks.',
  tips: ['Dana\'s niece Junie wants to hold you. A lot. High places and the box are safe; on the floor she will catch you.', 'If she catches you, press JUMP over and over to squirm free, or wait for Dana to say "gently".', 'Running around wears her out. When her ENERGY runs out, she falls asleep on the couch.', 'She shares her crackers if you ask: go up to her and MEOW, or ASK FOR A CRACKER. Sharing makes her want you more.', 'There is a bag of treats on the kitchen counter. KNOCK it off while she is around and she will open it for you.'],
  failText: 'The small human did not nap. She is still awake. She may never sleep again.', winText: 'She fell asleep on the couch with crackers in her hand. She asked if she can come back tomorrow. You have filed a complaint.',
  setup() {
    placeHuman(HUM[0], { spot: 'stove', pose: 'cook' }); placeHuman(HUM[1], { spot: 'sofaD', kind: 'seat', pose: 'read', carry: 'book' });
    catReset(...P(-1.0, 0.6), Math.PI);
    this.j = addVisitor('junie', { ...PO(-2.0, 2.5), h: Math.PI }); this.j.meter = 100; this.j.status = 'looking for kitty';
    this.S = { carried: 0, snack: true, ate: false, gameDone: false, curlT: 0, callT: 0, drawer: false, napping: false, treats: null };
    this.obj = [{ id: 'snack', text: 'Get her to share her snack' }, { id: 'nap', text: 'Outlast her: she falls asleep' }];
    this.extra = [{ id: 'never', text: 'Never get carried' }, { id: 'curl', text: 'Curl up on her while she naps' }, { id: 'drawer', text: 'Knock the treat bag down so she opens it' }];
    later(0.8, () => humanSay(this.j, 'KITTY! Hi kitty! Can I hold him?'));
    later(2.6, () => humanSay(HUM[1], 'Gentle hands, Junie. Gentle.'));
  },
  wriggleNeed() { return CAT.heldBy === this.j ? 5 : 0; },
  visChip(v) { return { label: 'ENERGY', val: v.meter, status: this.S.napping ? 'ASLEEP · RECHARGING' : v.status || '', color: 'var(--pink)' }; },
  safe() { const c = CAT; return c.y > 0.7 || (c.sit && c.sit.kind === 'box') || c.mode === 'hidden'; },
  schedule(h) {
    const S = this.S, j = this.j;
    if (h === j) {
      if (S.napping) { setPlan(j, 'nap', [stepUntil(NEVER, 'lie')]); return; }
      if (G.clock >= T(12, 30) && G.clock < T(12, 50) && !S.gameDone) { j.status = 'playing a board game'; setPlan(j, 'game', [stepGo(...P(-3.5, 1.45), { face: 0 }), stepUntil(() => G.clock >= T(12, 50), 'boardgame'), stepDo(() => { S.gameDone = true; humanSay(j, 'I WON. Kitty? KITTY?'); })]); return; }
      const sees = humanSees(j);
      if (sees && !this.safe() && CAT.mode !== 'held') { j.status = 'CHASING YOU'; setPlan(j, 'chase', [stepSay(pick(['KITTY!', 'Come here, kitty!', 'I just want to HUG him!'])), stepChase(0.62, 5, 1.7), stepDo(() => this.tryGrab())]); return; }
      if (sees && this.safe()) { j.status = 'waiting for you'; const [x, z] = navNearestFree(CAT.x + 0.5, CAT.z + 0.5); setPlan(j, 'call', [stepGo(x, z), stepFaceCat(), stepSay(pick(['Kitty come DOWN!', 'I can SEE you, kitty.', 'Why is he up there?'])), stepWait(3, 'point')]); return; }
      j.status = 'looking for kitty'; const [x, z] = navNearestFree(...P(rr(-4.5, 2.5), rr(-1.2, 3.2), -1)); setPlan(j, 'search', [stepGo(x, z, { sp: 1.2 }), stepSay(pick(['Kitty?', 'Where did kitty GO?', 'Kiiiitty...'])), stepWait(1.5, 'stand')]); return;
    }
    if (h.id === 0) {
      if (G.clock < T(12, 30)) { setPlan(h, 'cook', [stepSpot('stove'), stepUntil(() => G.clock >= T(12, 30), 'cook')]); return; }
      if (G.clock < T(12, 50)) { setPlan(h, 'game', [stepSay('Junie! Board game! Come on.'), stepGo(...P(-3.5, 2.6), { face: Math.PI }), stepUntil(() => G.clock >= T(12, 50), 'boardgame')]); return; }
      if (S.napping) { setPlan(h, 'tv', [stepSay('I will sit over here, then.'), stepSeat('chair', 'tv'), stepUntil(NEVER, 'tv')]); return; }
      setPlan(h, 'tv', [stepSeat('sofaM', 'tv'), stepUntil(NEVER, 'tv')]); return;
    }
    setPlan(h, 'watch', [stepSeat('sofaD', 'read'), stepDo(() => { h.carry = 'book'; }), stepUntil(NEVER, 'read')]);
  },
  tryGrab() {
    const j = this.j, S = this.S, c = CAT; if (!j.chaseOk || this.safe() || c.mode === 'held' || c.y > 0.5 || d2(j.x, j.z, c.x, c.z) > 0.9) return;
    S.carried++; j.meter = Math.min(100, j.meter + 8);   // catching you is the best thing that ever happened to her: it recharges her
    planCarryCat(j, null, { reach: 0.9, hold: 5, sayHold: pick(['I GOT HIM!', 'He is my BABY now.', 'You are SO soft!']), indignity: 6, pri: 3,
      onGrab: () => { later(1.2, () => humanSay(HUM[1], 'Gentle hands, Junie!')); narr('MANUAL: You are being held like a baby. Press JUMP over and over. Or wait. Mostly wait.', 'babyhold'); later(4.2, () => { if (CAT.heldBy === j) humanSay(HUM[1], 'Okay, put him down. Gently.'); }); },
      onDown: () => humanSay(j, 'Bye kitty! ...Come back.') });
  },
  // the treat bag: Junie claims it before the staff can tidy it away
  fetchOk(h, p) { return !p.def || p.def.id !== 'treats' || this.S.drawer || this.S.napping; },
  onEvent(n, d) {
    const S = this.S, j = this.j;
    if (n !== 'knock' || !d.p || !d.p.def || d.p.def.id !== 'treats' || S.drawer) return;
    if (S.napping || CAT.heldBy === j) { narr('MANUAL: Nobody was around to open it. The staff will put it back. Try again when the small human is awake and nearby.', 'bagnobody'); return; }
    const p = d.p; p.fetcher = j;
    later(0.6, () => {
      if (p.st !== 'floor' || S.napping || CAT.heldBy === j) { p.fetcher = null; return; }
      j.status = 'OPENING THE TREATS';
      setPlan(j, 'treats', [stepSay(pick(['The TREATS fell! Kitty, I got them!', 'TREATS! I know what those are!'])), stepGo(...navNearestFree(p.x, p.z + 0.35), { sp: 1.3 }), { k: 'faceTo', x: p.x, z: p.z }, stepPose('crouch', 1.2),
        stepDo(() => { S.drawer = true; extraDone('drawer'); AU.crunch(); S.treats = { x: p.x, z: p.z + 0.12 }; p.fetcher = null; p.t = 6; pop('TREATS!', p.x, 0.5, p.z, 'good'); humanSay(j, 'Here kitty! Treats! I am the BEST at treats.'); later(1.8, () => humanSay(HUM[1], 'Junie, those are for SPECIAL. ...Okay, it is special.')); }),
        stepWait(4.5, 'stand')], 3);
    });
  },
  onEscape() { humanSay(this.j, 'He went all WIGGLY!'); },
  cracker() {
    const S = this.S, j = this.j, c = CAT; S.snack = false; humanSay(j, 'Kitty wants a cracker! Here, kitty!'); pop('CRACKER!', c.x, c.y + 0.6, c.z, 'good');
    catAct('eat', 1.4, 1.3, () => { objDone('snack'); }); AU.crunch(); j.meter = Math.min(100, j.meter + 10); later(1.6, () => humanSay(HUM[1], 'Junie, kitty does not eat crackers. ...Apparently he does.'));
  },
  failMsg() {
    const nap = this.S.napping, snack = !this.S.snack;
    if (nap && !snack) return 'She napped. She never shared a single cracker. You have been out-negotiated by a small human.';
    if (!nap && snack) return 'You got a cracker. She did not nap. She is still awake. She may never sleep again.';
    return this.failText;
  },
  mid() { const j = this.j; return [j.x - Math.sin(j.h) * 0.45, j.z - Math.cos(j.h) * 0.45]; },   // the middle of her, lying down
  context() {
    const S = this.S, j = this.j, c = CAT;
    if (S.treats && c.y < 0.2 && catNear(S.treats.x, S.treats.z, 0.5) && c.mode !== 'held') return { charm: { label: 'EAT THE TREATS', fn: () => { const t = S.treats; c.h = angTo(c.x, c.z, t.x, t.z); catAct('eat', 1.8, 1.7, () => { S.treats = null; pop('NOM', t.x, 0.4, t.z, 'good'); }); AU.crunch(); } } };
    if (S.napping && c.y > 0.3 && catOn(['sofa', 'armW', 'armE']) && d2(c.x, c.z, ...this.mid()) < 0.75 && !catSitting()) return { charm: { label: 'CURL UP ON HER', fn: () => catSit('loaf', null) } };
    if (S.snack && !S.napping && c.mode !== 'held' && !catBusy() && d2(c.x, c.z, j.x, j.z) < 1.6) return { charm: { label: 'ASK FOR A CRACKER', fn: () => doMeow() } };   // the meow check in tick hands it over
    return null;
  },
  tick(dt) {
    const S = this.S, j = this.j, c = CAT;
    if (S.napping) {
      j.meter = Math.min(100, j.meter + 2 * dt);   // recharging, unfortunately
      if (catSitting(['loaf', 'lap']) && d2(c.x, c.z, ...this.mid()) < 0.8 && c.y > 0.3) { S.curlT += dt; if (S.curlT > 4 && !S.curl) { S.curl = true; extraDone('curl'); humanSay(HUM[1], 'Aww. Marcus. Get the camera.'); } }
      return;
    }
    // energy: running drains it, waiting for a cat who will not come down drains it, playing a board game does not
    const drain = j.planName === 'game' ? 0 : j.moving ? (j.planName === 'chase' ? 2.1 : 1.1) : j.planName === 'call' ? 1.0 : 0.35;
    j.meter = Math.max(0, j.meter - drain * dt);
    // meowing at her gets crackers, and more enthusiasm
    if (G.stats.meows > (S.meows || 0) && S.snack && d2(c.x, c.z, j.x, j.z) < 2.8 && CAT.mode !== 'held') this.cracker();
    S.meows = G.stats.meows;
    if (j.meter <= 0 && CAT.heldBy !== j) {
      S.napping = true; j.status = 'ASLEEP'; humanSay(j, '...I am not... tired...');
      setPlan(j, 'nap', [stepWait(1.2, 'yawn'), stepGo(...P(-2.9, 2.85), { face: 0 }), stepDo(() => { [j.x, j.z] = P(-2.62, 3.62); j.y = 0.56; j.h = Math.PI / 2; j.seat = 'sofaNap'; j.lying = true; j.awake = false; j.pose = 'lie'; objDone('nap'); pop('NAP TIME', j.x, 1.1, j.z - 0.5, 'good');
        if (HUM[0].seat === 'sofaM') this.schedule(HUM[0]); later(1.5, () => humanSay(HUM[1], 'She is out. Blanket. Quiet.')); }), stepUntil(NEVER, 'lie')], 4);
    }
  },
  finishExtras() { if (!this.S.carried) extraDone('never'); },
  draw() {
    // the board game on the coffee table while they play (and left out afterwards)
    if (G.clock >= T(12, 30)) { const t = FBY.ctable; if (HUM[0].planName === 'game' && this.j.planName === 'game') this.S.boardX = clamp((HUM[0].x + this.j.x) / 2, t.x0 + 0.3, t.x1 - 0.3); const cx = this.S.boardX || (t.x0 + t.x1) / 2, cz = (t.z0 + t.z1) / 2, y = t.top, q = 0.105, cols = [C('#f2e6c8'), C('#d9534f'), C('#4a90d9'), C('#f0c040')];
      put('box', cx, y + 0.008, cz, 0, 0, 0, 0.5, 0.016, 0.5, C('#3d6b4f'));
      for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) put('box', cx + (a - 1.5) * q, y + 0.018, cz + (b - 1.5) * q, 0, 0, 0, q - 0.012, 0.006, q - 0.012, cols[(a + b) % 2 ? 0 : 1 + ((a * 3 + b) % 3)]);
      const mv = Math.floor(G.clock / 2) % 4;   // the pawns hop along as the game goes on
      [[-1.5, -1.5], [0.5, 1.5], [1.5, -0.5]].forEach(([a, b], i) => { const aa = G.clock < T(12, 50) ? ((a + 1.5 + (i === 0 ? mv : 0)) % 4) - 1.5 : a; put('cyl', cx + aa * q, y + 0.05, cz + b * q, 0, 0, 0, 0.04, 0.06, 0.04, cols[1 + i]); put('sph', cx + aa * q, y + 0.09, cz + b * q, 0, 0, 0, 0.035, 0.035, 0.035, cols[1 + i]); });
      put('box', cx + 0.33, y + 0.02, cz - 0.05, 0.4, 0, 0, 0.04, 0.04, 0.04, C('#ffffff')); }
    if (this.S.treats) for (let i = 0; i < 6; i++) put('sph', this.S.treats.x + Math.sin(i * 2.4) * 0.09 * (i % 3 + 1) / 2, 0.015, this.S.treats.z + Math.cos(i * 2.4) * 0.07 * (i % 3 + 1) / 2, 0, 0, 0, 0.035, 0.025, 0.035, C('#9a5b2e'));
    const j = this.j; if (this.S.snack && !this.S.napping && j.carry !== 'cat') { const p = humanHand(j, 1); put('cyl', p[0], p[1], p[2], 0, 0, 0, 0.12, 0.05, 0.12, C('#f0c040')); } },
  staffStatus(h) { return h.planName === 'game' ? 'board game' : h.id === 1 ? 'supervising' : null; },
  status() { return 'HER ENERGY ' + Math.round(this.j.meter) + '%  ·  CARRIED ' + this.S.carried + 'x'; }
});

// ===== 15. NOT A CAT PERSON =====
const L_GREG = story({
  id: 'greg', chapter: 2, title: 'NOT A CAT PERSON', start: T(19, 0), end: T(20, 45), rate: 0.5, scene: { longTable: true },
  rule: 'Every room contains one person who does not want you. That is your person.',
  tips: ["Greg is allergic and not a cat person. Rushing at him, staring at him or meowing at him raises his GUARD.", 'Work your way closer. Loaf just outside his PERSONAL SPACE (the ring on the floor) with your back turned. Every few sneezes he gives up a little ground and moves away, less each time.', 'Inside the ring before he is ready, he likes you less. After four moves he lets you close: CLAIM GREG\'S LAP.', 'The staff will carry you off to the bedroom if you pester their guest. Paw at the door to get back out.'],
  failText: 'Greg remained not a cat person. He sneezed politely and left early.', winText: 'Greg has adopted two cats. He sends photos. Daily.',
  tod(c) { return TOD.eve; }, lampsOn: ['pend', 'floor', 'hall'],
  setup() {
    placeHuman(HUM[0], { spot: 'sofaM', kind: 'seat', pose: 'sit', carry: 'mug' }); placeHuman(HUM[1], { spot: 'stove', pose: 'cook' });
    catReset(...P(-1.2, 0.8), Math.PI);
    this.g = addVisitor('greg', { ...PO(2.9, 3.7), h: Math.PI }); this.g.meter = 100;
    this.S = { lapT: 0, petted: false, sneeze: 0, sneezeT: 4, cd: [5, 5], said: {}, fine: false, photo: false, meows: 0, stage: 0, near: 0, closeCd: 0 };
    this.obj = [{ id: 'lap', text: "Loaf on Greg's lap for 10 seconds", n: 0, of: 10 }, { id: 'pet', text: 'Greg pets you without being asked' }];
    this.extra = [{ id: 'photo', text: 'Greg asks for a photo with you' }, { id: 'fine', text: '"No, no. He\'s fine."' }, { id: 'sneeze', text: 'Ten sneezes' }];
    later(0.4, () => { AU.doorbell(); humanSay(this.g, 'Hey! Thanks for having me. Just so you know, I am allergic. And honestly? Not a cat person.'); });
    later(4.5, () => humanSay(HUM[0], 'Totally fine! He will keep his distance. Right, Biscuit?'));
  },
  seatOf(h) { const c = G.clock; if (h === this.g) return c < T(19, 20) ? 'sofaD' : c < T(19, 55) ? 'tN1' : 'sofaD'; if (h.id === 0) return c < T(19, 20) ? 'sofaM' : c < T(19, 55) ? 'tS1' : 'sofaM'; return c < T(19, 20) ? null : c < T(19, 55) ? 'tS0' : 'chair'; },
  schedule(h) {
    const seat = this.seatOf(h), next = G.clock < T(19, 20) ? T(19, 20) : G.clock < T(19, 55) ? T(19, 55) : 9999;
    if (!seat) { setPlan(h, 'cook', [stepSpot('stove'), stepUntil(() => G.clock >= next, 'cook')]); return; }
    if (h === this.g && !this.S.said[seat]) { this.S.said[seat] = true; if (seat === 'tN1') later(0.5, () => humanSay(HUM[1], 'Dinner! Sit, sit.')); }
    setPlan(h, 'sit', [stepSeat(seat, 'sit'), stepUntil(() => G.clock >= next, 'sit')]);
  },
  visChip(v) { return { label: 'GUARD', val: v.meter, status: this.S.stage >= 4 ? (v.meter > 22 ? 'almost' : 'smitten') : v.meter > 70 ? 'not a cat person' : v.meter > 40 ? 'wavering' : 'curious', color: 'var(--red)' }; },
  // working closer: his personal space shrinks with each retreat, and so does the retreat
  space() { return [2.2, 1.7, 1.25, 0.85, 0][Math.min(4, this.S.stage)]; },
  lapOK() { return this.S.stage >= 4 && this.g.meter < 22; },
  retreat() {
    const S = this.S, g = this.g, c = CAT, dist = [2.4, 1.7, 1.1, 0.6][S.stage]; S.stage++; S.near = 0;
    const lines = [['Okay. I am just gonna... move. Over here.', 'Personal space, buddy.'], ['Again? Fine. A little over.', 'You are persistent. I will give you that.'], ['...I am running out of room here.', 'Okay. Okay. A bit.'], ['Fine. FINE. You can come over. Do not tell anyone.', 'I give up. Come here, then.']][S.stage - 1];
    humanSay(g, pick(lines)); pop(S.stage >= 4 ? 'HE IS READY' : 'GAVE UP GROUND', g.x, 1.6, g.z, 'good');
    if (S.stage >= 4) { g.meter = Math.min(g.meter, 30); narr("MANUAL: He has run out of places to retreat to. Ignore him a moment longer, then CLAIM GREG'S LAP.", 'gregready', 5); return; }
    narr('MANUAL: He moved away. Less far this time. Follow, slowly, and loaf at the edge of his space again.', 'gregmove');
    const dx = g.x - c.x, dz = g.z - c.z, l = Math.hypot(dx, dz) || 1; const [tx, tz] = navNearestFree(g.x + dx / l * dist, g.z + dz / l * dist);
    setPlan(g, 'retreat', [stepGo(tx, tz), stepFaceCat(), stepWait(7 - S.stage, 'stand')], 2);
  },
  context() {
    const g = this.g, c = CAT;
    if (g.seat && c.y > 0.3 && d2(c.x, c.z, g.x, g.z) < 1.0 && !(c.sit && c.sit.kind === 'lap')) return { charm: { label: "CLAIM GREG'S LAP", fn: () => { if (this.lapOK()) doLap(g); else { g.meter = Math.min(100, g.meter + 18); humanSay(g, pick(['Nope. Nope nope nope.', 'Whoa, no, buddy. Allergic.'])); AU.sneeze(g); pop('TOO SOON', g.x, 1.5, g.z, 'bad'); } } } };
    return null;
  },
  tick(dt) {
    const S = this.S, g = this.g, c = CAT, d = d2(c.x, c.z, g.x, g.z), face = Math.abs(angWrap(angTo(c.x, c.z, g.x, g.z) - c.h));
    // Greg's guard: attention raises it, indifference near him lowers it
    if (c.mode !== 'held' && c.mode !== 'hidden') {
      if (d < 2.4 && face < 0.8 && Math.abs(c.speed) > 0.3) g.meter += 9 * dt;
      if (c.sit && c.sit.kind === 'stare') g.meter += 18 * dt;
      if (G.stats.meows > S.meows && d < 3.5) { g.meter += 12; say(g, ['Why is it yelling at me?', 'Is it... talking to me?'], 'meow', 5); }
      const ignoring = d < 2.6 && face > 1.7 && (catSitting(['loaf', 'sit', 'box']) || (c.act && c.act.name === 'groom') || c.idleT > 1.5);
      const R = this.space(), floor = [62, 46, 32, 20, 0][Math.min(4, S.stage)];
      if (ignoring && d >= R) g.meter = Math.max(Math.min(g.meter, floor), g.meter - (d < R + 0.6 && catSitting(['loaf']) ? 10 : 6) * dt);
      if (d > 4.5) g.meter += 0.8 * dt;
      // too close before he is ready: he likes you less
      S.closeCd -= dt;
      if (S.stage < 4 && d < R && c.y < 1.3 && c.mode !== 'act') { g.meter += 14 * dt; S.near = Math.max(0, S.near - dt * 0.5); if (S.closeCd <= 0) { S.closeCd = 4; humanSay(g, pick(['Too close. Too close.', 'Whoa. Back up, buddy.', 'Nope. That is my space.'])); pop('TOO CLOSE', g.x, 1.5, g.z, 'bad'); narr('MANUAL: Too close, too soon. Back off to the edge of his space and loaf with your back to him.', 'gregclose', 6); } }
    }
    S.meows = G.stats.meows;
    if (c.sit && c.sit.kind === 'lap' && c.sit.ref === g) { g.meter = Math.max(0, g.meter - 3 * dt); S.lapT += dt; objCount('lap', Math.floor(S.lapT)); if (S.lapT > 6 && g.meter < 12 && !S.photo) { S.photo = true; extraDone('photo'); humanSay(g, 'Can I... get a picture with him? For my mom.'); } }
    g.meter = clamp(g.meter, 0, 100);
    const said = k => S.said[k] ? false : (S.said[k] = true);
    if (g.meter < 60 && said('g60')) humanSay(g, '...Huh. He is kind of... no. No.');
    if (g.meter < 35 && said('g35')) humanSay(g, 'Pss pss pss? ...Why did I just do that.');
    if (g.meter < 22 && said('g22')) { humanSay(g, 'Okay, he is a little cute. A LITTLE.'); narr("MANUAL: Greg's guard is down. Claim his lap.", null, 4); }
    if (!S.petted && g.meter < 15 && (d < 0.85 || (c.sit && c.sit.ref === g))) { S.petT = (S.petT || 0) + dt; if (S.petT > 1.5) { S.petted = true; objDone('pet'); humanSay(g, '...Okay. He is soft. That is just a fact.'); pop('PETTED BY GREG', c.x, c.y + 0.7, c.z, 'good'); AU.purr(2); } }
    // sneezing near the cat
    // sneezing near the cat; sneezes at the edge of his space, while you ignore him, wear him down until he moves away
    const R = this.space(), edge = S.stage < 4 && d >= R && d < R + 0.8 && catSitting(['loaf', 'sit', 'box']) && face > 1.7 && g.planName !== 'retreat';
    S.sneezeT -= dt; if (d < Math.max(1.9, R + 0.8) && S.sneezeT <= 0) { S.sneezeT = edge ? rr(2, 3) : rr(2.5, 4); S.sneeze++; AU.sneeze(g); humanSay(g, pick(['ACHOO!', 'AH-CHOO!', 'Hhh-CHOO. Sorry.'])); if (S.sneeze >= 10) extraDone('sneeze');
      if (edge) { const need = 2; S.near++; pop('sneeze ' + S.near + '/' + need, g.x, 1.45, g.z, 'cat'); if (S.near >= need) this.retreat(); } }
    // the mortified staff carry you away from their guest
    for (const h of HUM) {
      S.cd[h.id] -= dt; if (S.cd[h.id] > 0 || busy(h) || !humanSees(h)) continue;
      const onLap = c.sit && c.sit.kind === 'lap' && c.sit.ref === g;
      if (onLap && !S.fine) { S.fine = true; S.cd[h.id] = 15; humanSay(h, 'Biscuit, leave Greg alone--'); later(1.4, () => { humanSay(g, 'No, no. He is fine.'); extraDone('fine'); }); continue; }
      if (!onLap && d < Math.min(1.4, this.space()) && g.meter > 32 && c.y < 1.3) { S.cd[h.id] = 22; DOORS.bed.keepClosed = true;
        planCarryCat(h, { ...PO(-3.5, -1.6) }, { sayGo: pick(['Sorry, Greg. Biscuit, come here.', 'Okay, mister. Bedroom.']), sayDone: 'Stay. Be nice.', reach: 1.4, indignity: 6, onDown: () => narr('MANUAL: Banished for pestering the guest. PAW AT DOOR. Then ignore him harder.', 'banished') }); break; }
    }
  },
  draw() {   // his personal space, a faint ring on the floor that shrinks as he gives ground
    const S = this.S, g = this.g, R = this.space(); if (S.stage >= 4 || CAT.sit && CAT.sit.kind === 'lap') return;
    for (let i = 0; i < 40; i++) { const a = i / 40 * TAU; put('box', g.x + Math.sin(a) * R, 0.03, g.z + Math.cos(a) * R, a, 0, 0, 0.12, 0.012, 0.035, C(S.closeCd > 2.5 ? '#d9534f' : '#f0c040')); }
  },
  status() { return "GREG'S GUARD " + Math.round(this.g.meter) + '%  ·  CLOSER ' + Math.min(4, this.S.stage) + '/4'; }
});

const STORY_COMPANY = [L_DOG, L_NIECE, L_GREG];

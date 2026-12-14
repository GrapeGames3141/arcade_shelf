// ---------- the five phases of Case 4B ----------
const low = s => s.toLowerCase();
const bedPlan = h => [stepLie(bedSpot(h), 'lie'), stepDo(() => { h.awake = false; h.sleep = 100; G.lamps[h.id ? 'nsE' : 'nsW'] = false; }), stepUntil(NEVER, 'lie')];
PROPDEFS.splice(PROPDEFS.findIndex(d => d.id === 'papers'), 1);   // the filing cabinet holds the printer in phase 3

// ===== 1. DELIVERY =====
const DINNER = { x: hk(0.72), z: hk(-2.38) };
const TVAT = { x: hk(-4.4), z: hk(-0.4) };
const P_DELIVERY = phase({
  id: 'delivery', title: 'DELIVERY', start: T(19, 30), end: T(21, 30), rate: 0.6, lampsOn: ['pend', 'floor', 'hall', 'desk'],
  rule: 'A cat is not adopted. A cat is issued. You have been issued to apartment 4B. Step one of any placement is the door, and the door has opinions.',
  tips: ['You are on the landing. The door opens when the food arrives, when the recycling goes out, or when you PAW AT DOOR and MEOW until somebody comes to look.', 'Someone carrying something cannot see their own feet. Someone who came to see what the noise is can.', 'If they see you indoors they carry you back out. Get under something (CHARM: HIDE) or up on something tall.', 'While the show is on, they only notice what is between them and the TV. Do not meow indoors.', 'Around 8:50 they search. They say out loud where they will look. Be somewhere else.'],
  failText: 'Lights out, and you were on the wrong side of the door. The System has logged this as "weather".', winText: 'They went to bed in a one-cat household and did not know it. Delivery confirmed. No signature required.',
  tod(c) { return todMix('dusk', 'eve', clamp((c - T(19, 30)) / 45, 0, 1)); },
  setup() {
    const M = HUM[0], D = HUM[1];
    placeHuman(M, { spot: 'sofaM', kind: 'seat', pose: 'tv' }); placeHuman(D, { spot: 'chair', kind: 'seat', pose: 'type' }); G.tvOn = true;
    G.boxAt.x = hk(3.95); G.boxAt.z = hk(5.62); catReset(hk(3.3), hk(5.5), Math.PI);
    this.S = { hid: null, bag: null, bites: 0, enterT: 0, enterSeen: false, watched: false, answers: 0, bed: false, sweeping: false };
    this.obj = [{ id: 'in', text: 'Get through the front door' }, { id: 'stay', text: 'Be inside at lights out (9:30 PM)' }];
    this.extra = [{ id: 'ghost', text: 'Get in without anyone seeing you arrive' }, { id: 'bite', text: 'Help yourself to their dinner' }, { id: 'never', text: 'Never get carried out' }];
    this.events = [[T(19, 31), function () { narr('CDS: Unit delivered to 4B. The recipients have not been informed. Informing them is your job.', null, 6); }],
      [T(19, 40), function () { this.delivery(); }], [T(20, 22), function () { this.trash(); }], [T(20, 52), function () { this.sweep(); }], [T(21, 16), function () { this.bedtime(); }]];
  },
  hiddenFrom(h) {   // watching TV: only what is between them and the screen
    if (h.pose !== 'tv' || h.lookCat > 0) return false;
    const d = d2(h.x, h.z, CAT.x, CAT.z); if (d < 1.0) return false;
    return Math.abs(angWrap(angTo(h.x, h.z, CAT.x, CAT.z) - angTo(h.x, h.z, TVAT.x, TVAT.z))) > 0.6;
  },
  delivery() {
    const M = HUM[0], S = this.S; if (busy(M)) { later(3, () => this.delivery()); return; }
    AU.doorbell(); S.bag = 'mat'; narr('CDS: Dinner has arrived. He will open the door with his hands full. Be near the door.', null, 5);
    planAnswerDoor(M, { name: 'deliver', sayGo: 'That is the food!', blind: true, mid: [stepPose('bend', 1.5), stepDo(() => { S.bag = 'hand'; humanSay(M, 'Thanks! ...They just leave it now. Nobody says hi.'); }), stepWait(2.6, 'hold')] });
    M.plan.push(stepGo(hk(0.72), hk(-1.62), { face: Math.PI }), stepPose('reach', 0.7), stepDo(() => { S.bag = 'island'; humanSay(M, 'Dana! Food!'); later(1.6, () => humanSay(HUM[1], 'Coming! Do NOT start the show without me.')); }));
  },
  trash() {
    const M = HUM[0], S = this.S; if (S.bed) return; if (busy(M)) { later(3, () => this.trash()); return; }
    planAnswerDoor(M, { name: 'trash', blind: true, mid: [stepGo(hk(4.0), hk(5.5), { face: Math.PI / 2 }), stepPose('bend', 1.6), stepDo(() => AU.thud(hk(4.4), hk(5.9), 0.6)), stepGo(SPOT.door.x, SPOT.door.z, { face: Math.PI })] });
    M.plan.unshift(stepSay('Pause it. I am taking the recycling out.'), stepGo(hk(2.0), hk(-3.2), { face: Math.PI }), stepPose('reach', 0.8));
    narr('CDS: The recycling is going out. The door will stand open and his arms will be full.', null, 5);
  },
  sweep() {
    const S = this.S, M = HUM[0], D = HUM[1]; if (S.bed) return; S.sweeping = true;
    say(D, 'Did you hear that? Something is IN here.'); later(1.8, () => say(M, 'It is an old building. ...Fine. We will look.'));
    const order = HIDES.slice(); for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    later(3.2, () => { if (!busy(D)) this.searchList(D, order.slice(0, 2)); }); later(4.6, () => { if (!busy(M)) this.searchList(M, order.slice(2, 4)); });
    narr('CDS: A search. Listen to where they say they will look, and be somewhere else. Tall furniture is beyond their jurisdiction.', null, 6);
  },
  searchList(h, list, quiet) {
    const L = this, steps = [];
    if (!quiet && list.length > 1) steps.push(stepSay('I will look ' + low(list[0].name) + '. Then ' + low(list[1].name) + '.'), stepWait(1.6, 'stand'));
    list.forEach((s, i) => { if (quiet || i > 0 || list.length === 1) steps.push(stepSay(pick(['Is it ' + low(s.name) + '?', 'Checking ' + low(s.name) + '.', low(s.name).replace(/^./, c => c.toUpperCase()) + ', then.']))); steps.push(...stepsCheck(h, s, L, (hh, ss) => L.found(hh, ss))); });
    steps.push(stepSay(h.id ? pick(['Nothing. I KNOW I heard something.', 'It is gone. It is fine. It is probably fine.']) : pick(['Nothing. Told you. Old building.', 'All clear. Probably the pipes.'])), stepDo(() => { L.S.sweeping = false; }));
    setPlan(h, 'search', steps, 1);
  },
  found(h, s) { humanSay(h, pick(['THERE you are.', 'Found it. FOUND it.', 'Oh. Hello.'])); this.unhide(); this.S.everSeen = true; planEvict(h, { chaseMax: 4 }); },
  onEvictMiss(h) { const near = HIDES.slice().sort((a, b) => d2(h.x, h.z, a.look[0], a.look[1]) - d2(h.x, h.z, b.look[0], b.look[1])); this.searchList(h, near.slice(0, 1), true); },
  bedtime() {
    const S = this.S; S.bed = true; G.tvOn = false; say(HUM[1], 'Bed. I am done.'); later(1.5, () => say(HUM[0], 'Yeah. Bed.'));
    for (const h of HUM) if (!busy(h)) this.schedule(h);
    later(9, () => { G.lamps.pend = false; G.lamps.floor = false; G.lamps.desk = false; });
    narr('CDS: They are turning in. Be indoors, and do not be in anybody\'s arms.', null, 5);
  },
  schedule(h) {
    const S = this.S;
    if (S.bed) { setPlan(h, 'bed', bedPlan(h)); return; }
    if (h.id === 0 || S.bag === 'island') setPlan(h, 'tv', [stepSeat(h.id ? 'sofaD' : 'sofaM', 'tv'), stepUntil(NEVER, 'tv')]);
    else setPlan(h, 'work', [stepSeat('chair', 'type'), stepUntil(() => S.bag === 'island', 'type')]);
  },
  demandFor(h, type) {
    if (type !== 'paw' && !type.startsWith('meow')) return null;
    if (!catOutside() || DOORS.front.tgt === 1 || !h.awake || busy(h) || this.S.bed || HUM.some(o => ['answer', 'deliver', 'trash'].includes(o.planName))) return null;
    return { id: 'front', will: (h.id ? 80 : 50) + this.S.answers * 25, comply: hh => this.answer(hh) };
  },
  answer(h) {
    const S = this.S; S.answers++;
    planAnswerDoor(h, { sayGo: line(h, 'doorWho'), hold: 5.5, onOpen: hh => { S.watched = true; later(0.6, () => humanSay(hh, line(hh, 'doorCat'))); narr('CDS: The door is open and they are looking right at you. Go in anyway. Then get out of reach, or out of sight.', 'dooropen'); }, onClose: hh => { S.watched = false; if (S.cameIn && !catOutside()) later(0.6, () => { if (!catOutside() && CAT.mode !== 'held' && !S.hid && !busy(hh)) this.noticed(hh); }); S.cameIn = false; } });
  },
  onEnter() { const S = this.S; objDone('in'); S.enterT = G.time; S.enterSeen = S.watched; S.cameIn = S.watched; },
  noticed(h) {
    const S = this.S, c = CAT; if (G.time - S.enterT < 8) S.enterSeen = true; S.everSeen = true;
    if (c.y >= 1.3) { h.cd.notice = 16; say(h, line(h, 'upHigh')); setPlan(h, 'gawk', [stepFaceCat(), stepWait(2.5, 'point'), stepSay(h.id ? 'I am not getting the ladder. I am NOT.' : 'I am going to pretend I did not see that.'), stepWait(1, 'shrug')], 1); return; }
    const p = partner(h); later(1.3, () => say(p, p.id ? ['There is a WHAT in the apartment?', 'Whose cat is that?'] : ['A cat? In HERE?', 'Is that the one from the hallway?'], 'what', 12));
    planEvict(h);
  },
  context() {
    const S = this.S, c = CAT, hc = hideCtx(this);
    if (!S.hid && S.bag === 'island' && catOn('island') && catNear(DINNER.x, DINNER.z, 0.8)) return Object.assign(hc || {}, { mis: { label: 'HELP YOURSELF', fn: () => { c.h = angTo(c.x, c.z, DINNER.x, DINNER.z); AU.crunch(); catAct('eat', 2.0, 1.8, () => { S.bites++; extraDone('bite'); pop(pick(['NOODLES. ACCEPTABLE.', 'ONE (1) DUMPLING, SEIZED', 'SERVICE FEE COLLECTED']), DINNER.x, 1.3, DINNER.z, 'good'); }); } } });
    return hc;
  },
  tick(dt) {
    const S = this.S;
    if (S.enterT && G.time - S.enterT > 8) { if (!S.enterSeen && !catOutside()) extraDone('ghost'); S.enterT = 0; }
  },
  onDeadline() { if (!catOutside() && CAT.mode !== 'held') objDone('stay'); finishLesson(allDone(), 'time'); },
  finishExtras() { if (!this.S.evictions) extraDone('never'); },
  draw() {
    const S = this.S, bag = (x, y, z) => { box(x, y + 0.13, z, 0.22, 0.26, 0.14, C('#c79a62')); box(x, y + 0.27, z, 0.2, 0.02, 0.12, C('#a87f4c')); };
    if (S.bag === 'mat') bag(OUTP.x + 0.1, 0.012, OUTP.z - 0.25);
    else if (S.bag === 'hand') { const p = humanHand(HUM[0], 0); bag(p[0], p[1] - 0.28, p[2]); }
    else if (S.bag === 'island') { bag(DINNER.x + 0.25, 0.92, DINNER.z); box(DINNER.x - 0.05, 0.97, DINNER.z + 0.02, 0.12, 0.1, 0.1, C('#f6f3ea')); box(DINNER.x - 0.2, 0.96, DINNER.z - 0.08, 0.14, 0.08, 0.1, C('#f6f3ea')); }
  },
  staffStatus(h) { return ({ deliver: 'getting the food', trash: 'taking out recycling', search: 'looking for something', bed: 'going to bed', gawk: 'staring at you' })[h.planName] || null; },
  status() { const S = this.S; return catOutside() ? 'ON THE LANDING' : S.hid ? 'HIDDEN ' + S.hid.name : 'INSIDE 4B'; }
});

// ===== 2. NOT OUR CAT =====
const P_NOTOURS = phase({
  id: 'notours', title: 'NOT OUR CAT', start: T(7, 0), end: T(9, 0), rate: 0.6, resist: true,
  rule: 'The household will state that you are not their cat. This is a normal stage of becoming their cat. You may be put outside. Simply come back. Every time.',
  tips: ['Each of them has RESISTANCE. Charm wears it down. So does turning up again after they put you out.', 'Marcus is soft. He only carries you out when Dana is watching him, and he will fetch tuna the moment she is not looking.', 'Dana puts you out on sight. But she cannot bring herself to move a cat that is sitting in a box.', 'On the landing, PAW AT DOOR. Marcus lets you back in quietly. Dana takes longer and hates herself for it.', 'High places are safe. SLOW BLINK at her from the top of the fridge.'],
  failText: 'By nine they still said "the cat" the way people say "the leak". The System has scheduled a second attempt.', winText: 'Fed by one, tolerated by the other. They are calling it "just for tonight". It is never just for tonight.',
  tod(c) { return todMix('dawn', 'day', clamp((c - T(7, 0)) / 40, 0, 1)); },
  setup() {
    const M = HUM[0], D = HUM[1];
    placeHuman(M, { spot: 'coffee', pose: 'cook' }); placeHuman(D, { x: hk(-2.65), z: hk(-2.3), h: Math.PI / 2, pose: 'reachHi' });
    catReset(hk(-3.5), hk(3.62), Math.PI, 0.45); catSit('loaf', null); DOORS.bath.keepClosed = true;
    M.resist = 55; D.resist = 100; M.cd.notice = 8; D.cd.notice = 9;
    this.S = { hid: null, ri: [0, 0], feedPending: false, returns: 0, outT: 0 };
    this.obj = [{ id: 'fed', text: 'Marcus sneaks you some tuna' }, { id: 'ate', text: 'Eat it' }, { id: 'dana', text: 'Wear Dana down until she lets you stay' }];
    this.extra = [{ id: 'back', text: 'Come back indoors 3 times' }, { id: 'lap', text: "Sit on Marcus's lap" }, { id: 'calm', text: 'Nobody loses their patience' }];
    later(1.2, () => humanSay(M, 'Dana. Do not be mad. Look at the couch.')); later(4.2, () => humanSay(D, 'Marcus. Why is there a CAT on the couch.')); later(7, () => humanSay(M, 'It is not OUR cat. It is just... a cat. That is here.'));
    narr('CDS: You have been discovered. This was always part of the schedule.', null, 5);
    const R = h => this.S.ri[h.id]++;
    this.R = [[
      h => ['cook', [stepSpot('coffee'), stepPose('cook', 8)]],
      h => ['phone', [stepDo(() => { h.carry = 'mug'; }), stepSeat('sofaM', 'phone'), stepDo(() => { h.carry = 'phone'; }), stepWait(26, 'phone'), stepDo(() => { h.carry = null; })]],
      h => ['routine', [stepSpot('sink'), stepPose('reach', 6)]],
      h => ['work', [stepSeat('chair', 'type'), stepWait(30, 'type')]]
    ], [
      h => ['routine', [stepGo(hk(-2.65), hk(-2.3), { face: Math.PI / 2 }), stepPose('reachHi', 3)]],
      h => ['cook', [stepSpot('coffee'), stepPose('cook', 10)]],
      h => ['phone', [stepSeat('tblN', 'phone'), stepDo(() => { h.carry = 'phone'; }), stepWait(24, 'phone'), stepDo(() => { h.carry = null; })]],
      h => ['shower', [stepDo(() => { h.outfit = 'robe'; }), stepSeat('shower', 'shower'), stepWait(20, 'shower')]],
      h => ['routine', [stepGo(hk(-2.65), hk(-2.3), { face: Math.PI / 2 }), stepPose('reachHi', 4), stepDo(() => { h.outfit = 'day'; })]],
      h => ['read', [stepSeat('sofaD', 'read'), stepDo(() => { h.carry = 'book'; }), stepWait(26, 'read'), stepDo(() => { h.carry = null; })]]
    ]];
    this.loopAt = [1, 1];
  },
  schedule(h) { const R = this.R[h.id], i = this.S.ri[h.id], e = R[i](h); this.S.ri[h.id] = i + 1 >= R.length ? this.loopAt[h.id] : i + 1; setPlan(h, e[0], e[1]); },
  lapAllowed(h) { if (h.accepted) return true; say(h, h.id ? ['No. No laps. Laps are for cats that live here.', 'Absolutely not.'] : ['Whoa. Uh. Dana is RIGHT there, buddy.', 'Not the lap. If you take the lap I am done for.'], 'lapno', 5); lowerResist(h, 10); return false; },
  noticed(h) {
    const S = this.S, c = CAT, D = HUM[1];
    if (h.owes) { h.owes = false; h.cd.notice = 5; say(h, line(h, 'itsBack')); lowerResist(h, h.id ? 16 : 12); pop('IT CAME BACK', h.x, 2.0, h.z, 'good'); return; }
    if (h.accepted) { h.cd.notice = 22; say(h, line(h, 'hello'), 'hello', 18); return; }
    if (c.sit && c.sit.kind === 'box') { h.cd.notice = 6; h.lookCat = 5; say(h, h.id ? ['It is in a BOX, Marcus. I cannot throw out a cat in a box.', 'Do not look at it. Do NOT look at it.', 'Why is that so... no. No.'] : ['Look at him in his box.', 'He came with his own box, Dana.'], 'boxsee', 9); return; }
    if (c.y >= 1.3) { h.cd.notice = 14; say(h, line(h, 'upHigh')); h.patience -= 3; h.lookCat = 4; return; }
    if (h.id === 0) {
      const watched = D.awake && !D.hidden && d2(h.x, h.z, D.x, D.z) < 7 && losClear(h.x, h.z, D.x, D.z);
      if (!watched) { h.cd.notice = 9; say(h, ['I do not see a cat.', 'Nope. No cat here. Carry on.', 'You were never here. Understood?'], 'nosee', 8); lowerResist(h, 6); return; }
      later(0.3, () => say(D, ['Marcus. The cat.', 'Marcus. Out. Please.'], 'order', 8));
    }
    planEvict(h);
  },
  onEnter() { const S = this.S; S.returns++; S.outT = 0; if (S.returns >= 3) extraDone('back'); },
  onAccept(h) {
    const S = this.S, M = HUM[0], D = HUM[1];
    if (h === M) { S.feedPending = true; say(M, 'Okay. You win. You are getting tuna.'); narr('CDS: Recipient A has folded. He will fetch tuna the moment Recipient B is not looking at the kitchen.', null, 6); }
    else { objDone('dana'); humanSay(D, 'Fine. FINE. It can stay. Until we find its owner. ONE night.'); later(2.6, () => humanSay(M, 'One night. Absolutely.')); if (!M.accepted) lowerResist(M, 100); }
  },
  demandFor(h, type) {
    if (type !== 'paw' && !type.startsWith('meow')) return null;
    if (!catOutside() || DOORS.front.tgt === 1 || !h.awake || busy(h) || h.planName === 'shower' || HUM.some(o => o.planName === 'answer')) return null;
    return { id: 'front', will: h.id ? (h.accepted ? 30 : 110) : 30, comply: hh => this.letIn(hh) };
  },
  letIn(h) {
    h.cd.notice = 12;
    planAnswerDoor(h, { hold: 6, sayGo: h.id ? (h.accepted ? 'Okay, okay. Coming.' : 'It has been out there this WHOLE time?') : pick(['...I am just going to check the mail.', 'Shh. I am coming.']),
      onOpen: hh => { hh.cd.notice = 12; humanSay(hh, hh.id ? (hh.accepted ? 'In. Wipe your feet.' : 'Five minutes. FIVE. Then out.') : pick(['Shh. Quick. Before she sees.', 'Oh no. A cat got in. How terrible.'])); if (hh.id) lowerResist(hh, 22); else lowerResist(hh, 6); hh.owes = false; } });
  },
  onStim(h, type, m, k) {
    if (catOutside()) { if ((type === 'paw' || type.startsWith('meow')) && h.id === 1) lowerResist(h, 1.6 * k); return; }
    if (h.id === 0 && m.press) lowerResist(h, m.press * k * 0.35);
  },
  onEvent(n, d) {
    if (n === 'fed') { G.saucer = true; objDone('fed'); narr('CDS: Tuna has been issued. Eat it before the other one sees the saucer.', 'goeat'); }
    if (n === 'ate') objDone('ate');
    if (n === 'lap' && d.h.id === 0) extraDone('lap');
  },
  context() { return hideCtx(this); },
  tick(dt) {
    const S = this.S, M = HUM[0], D = HUM[1];
    if (S.feedPending && !busy(M) && M.planName !== 'feed') {
      const sees = !D.accepted && D.awake && !D.hidden && roomOf(D.x, D.z) === 'main' && d2(D.x, D.z, BOWL.x, BOWL.z) < 10 && losClear(D.x, D.z, BOWL.x, BOWL.z) && Math.abs(angWrap(angTo(D.x, D.z, BOWL.x, BOWL.z) - (D.h + D.headYaw))) < 1.35;
      if (!sees) { S.feedPending = false; planFeed(M, 'tunaGo'); } else say(M, ['Not while she is looking.', 'Later. LATER. She is right there.'], 'wait', 14);
    }
    if (catOutside() && CAT.mode !== 'held') {
      S.outT += dt;
      if (S.outT > 20 && DOORS.front.tgt === 0 && !busy(M) && !HUM.some(o => o.planName === 'answer')) { S.outT = 0; this.letIn(M); }
    }
  },
  finishExtras() { if (!G.stats.incidents) extraDone('calm'); },
  staffStatus(h) { return ({ answer: 'at the front door', search: 'looking for you', huff: 'ignoring the door' })[h.planName] || (h.accepted ? null : null); },
  status() { const S = this.S; return catOutside() ? 'ON THE LANDING  ·  came back ' + S.returns + 'x' : 'PUT OUT ' + (S.evictions || 0) + 'x  ·  CAME BACK ' + S.returns + 'x'; }
});

// ===== 3. FOUND CAT =====
const PRN = { x: hk(5.66), z: hk(2.6), y: 0.68 };
const FILE_SPOTS = [{ name: 'UNDER THE SOFA', x: hk(-1.95), z: hk(3.5) }, { name: 'UNDER THE BED', x: hk(-4.0), z: hk(-2.1) }];
function drawFlyer(x, y, z, h, mouth) { if (mouth) { put('box', 0, 0, 0.06, 0, 0.5, 0, 0.2, 0.004, 0.26, C('#ffffff'), ATLAS.rects.flyer); return; } put('box', x, y + 0.008, z, h, 0, 0, 0.21, 0.004, 0.28, C('#fffbe8')); put('box', x, y + 0.011, z - Math.cos(h) * 0.1, h, 0, 0, 0.21, 0.004, 0.06, C('#c0392b')); }
const P_FOUND = phase({
  id: 'found', title: 'FOUND CAT', start: T(10, 0), end: T(11, 30), rate: 0.45, lampsOn: ['desk'],
  rule: 'The household may attempt to return you to a previous owner. There is no previous owner. There is only paperwork, and paperwork can be sat on.',
  tips: ['Dana is printing FOUND CAT flyers. The printer is on the filing cabinet by the desk. Jump up and TAKE A FLYER.', 'Carry it off and FILE IT under the sofa or under the bed. Or SHRED IT on the spot, which is faster and louder.', 'SIT ON PRINTER. It is warm. Twelve seconds of cat, in total, and it jams for good.', 'If she sees you with a flyer she takes it back. If she sees you on the printer she lifts you off. Work while she is making tea.', 'She wants a photo for the flyer. Do not hold still.'],
  failText: 'The flyers went up on every lamp post in the neighbourhood. Nobody called. It was still embarrassing.', winText: 'No flyers. No printer. "We will make more tomorrow," she said, in the voice of someone who will not.',
  retaliate(h) { if (h.id === 0) { planTimeout(h); return true; } return false; },
  setup() {
    const M = HUM[0], D = HUM[1];
    placeHuman(M, { spot: 'sofaM', kind: 'seat', pose: 'read', carry: 'book' }); placeHuman(D, { spot: 'chair', kind: 'seat', pose: 'type' });
    catReset(hk(0.4), hk(1.6), Math.PI / 2); G.saucer = true; G.laptop = 'email';
    this.S = { hid: null, stack: 3, printed: 3, printT: 8, gone: 0, jamT: 0, jam: false, seenFlyer: false, ruined: 0, shots: 0, teaT: 16, acc: false };
    this.obj = [{ id: 'gone', text: 'Make flyers disappear', n: 0, of: 6 }, { id: 'jam', text: 'Sit on the printer until it jams', n: 0, of: 12 }];
    this.extra = [{ id: 'photo', text: 'Ruin her photo of you, twice' }, { id: 'accomplice', text: 'Marcus sees you do it and says nothing' }, { id: 'quiet', text: 'Dana never catches you with a flyer' }];
    this.events = [[T(10, 14), function () { this.photo(); }], [T(10, 46), function () { this.photo(); }]];
    later(1, () => humanSay(D, 'FOUND CAT. Orange-ish. Very friendly. TOO friendly. There.')); later(4, () => humanSay(M, 'What if nobody calls?')); later(6.2, () => humanSay(D, 'Somebody will call, Marcus.'));
    narr('CDS: The household is attempting a return. Returns are not supported. Deal with the paperwork.', null, 6);
  },
  schedule(h) {
    const S = this.S;
    if (h.id === 0) { setPlan(h, 'read', [stepSeat('sofaM', 'read'), stepDo(() => { h.carry = 'book'; }), stepUntil(NEVER, 'read')]); return; }
    if (S.teaT <= 0) { S.teaT = 30; setPlan(h, 'cook', [stepSay(pick(['Tea. I need tea for this.', 'Where did I put the tape?', 'More tea.'])), stepSpot('coffee'), stepPose('cook', 11)]); return; }
    setPlan(h, 'work', [stepSeat('chair', 'type'), stepUntil(() => S.teaT <= 0, 'type')]);
  },
  noticed(h) { h.cd.notice = 30; say(h, line(h, 'hello'), 'hello', 25); },
  take() { const S = this.S; if (S.stack <= 0) return; S.stack--; const it = makeItem({ name: 'FLYER', draw: drawFlyer }); this.items.push(it); catPick(it); narr('CDS: Paperwork secured. FILE IT under the sofa or the bed, or SHRED IT.', 'took'); },
  gone(text) { const S = this.S; S.gone++; objCount('gone', S.gone); pop(text, CAT.x, CAT.y + 0.7, CAT.z, 'good'); AU.ding(); const M = HUM[0]; if (!S.acc && humanSees(M)) this.accomplice(); },
  accomplice() { const S = this.S, M = HUM[0]; if (S.acc) return; S.acc = true; extraDone('accomplice'); humanSay(M, pick(['I saw nothing.', 'I am reading. I see only my book.'])); M.lookCat = 3; },
  dropAt(it) {
    const c = CAT; if (c.y > 0.2) return null;
    for (const s of FILE_SPOTS) if (catNear(s.x, s.z, 0.8)) return { label: 'FILE IT ' + s.name, first: true, fn: () => { c.carry = null; it.st = 'gone'; AU.pat(); this.gone('FILED'); } };
    return null;
  },
  shred() {
    const c = CAT, S = this.S, it = c.carry.item;
    AU.scratch(); const D0 = HUM[1]; if (d2(D0.x, D0.z, c.x, c.z) < 7 && D0.pose !== 'cook') D0.lookCat = 3;
    catAct('scratch', 1.9, 1.7, () => { if (!c.carry) return; c.carry = null; it.st = 'gone'; AU.scratch(); this.gone('SHREDDED'); const D = HUM[1]; if (humanSees(D) || (d2(D.x, D.z, c.x, c.z) < 5 && D.pose !== 'cook')) { D.patience -= 10; S.seenFlyer = S.seenFlyer || humanSees(D); say(D, ['Was that... was that a FLYER?', 'Stop EATING those!'], 'shred', 4); } });
  },
  sitPrinter() { const S = this.S; catSit('laptop', null, PRN.x, PRN.z, PRN.y + 0.17, -Math.PI / 2); AU.keys(); pop(S.jam ? 'still warm' : 'warm', PRN.x, 1.3, PRN.z, 'cat'); },
  onPrinter() { const c = CAT; return c.mode === 'sit' && c.sit.kind === 'laptop'; },
  jam() {
    const S = this.S, D = HUM[1]; S.jam = true; while (S.printed < 7) { S.printed++; S.stack++; }
    pop('PAPER JAM', PRN.x, 1.4, PRN.z, 'good'); AU.beep(); later(1.2, () => humanSay(D, 'PC LOAD LETTER? What does that even MEAN?')); later(4, () => humanSay(HUM[0], 'I think it means the cat won.'));
  },
  photo() {
    const S = this.S, D = HUM[1]; if (busy(D) || D.planName === 'remove' || D.planName === 'retrieve') { later(3, () => this.photo()); return; }
    narr('CDS: She wants your photograph for the flyer. Run, turn your back, or be elsewhere.', 'photo', 5);
    setPlan(D, 'photo', [stepSay('Hold still. I need a picture for the flyer.'), stepDo(() => { D.carry = 'phone'; }), stepChase(1.9, 7, 1.5), stepFaceCat(), stepWait(1.6, 'hold'), stepDo(() => {
      const c = CAT, far = !D.chaseOk || c.mode === 'hidden' || d2(D.x, D.z, c.x, c.z) > 3.4 || !losClear(D.x, D.z, c.x, c.z), moving = Math.abs(c.speed) > 0.6 || c.zoomT > 0 || c.mode === 'jump', away = Math.abs(angWrap(angTo(c.x, c.z, D.x, D.z) - c.h)) > 1.9;
      D.carry = null; S.shots++;
      if (far || moving || away) { S.ruined++; humanSay(D, far ? 'Where did it GO?' : moving ? 'It is a blur. It is just an orange BLUR.' : 'That is its butt. I cannot put a butt on a flyer.'); pop('PHOTO RUINED', c.x, c.y + 0.8, c.z, 'good'); if (S.ruined >= 2) extraDone('photo'); }
      else { humanSay(D, 'Got it. Aww. ...I mean. Got it.'); pop('PHOTOGRAPHED', c.x, c.y + 0.8, c.z, 'bad'); }
    })], 1);
  },
  context() {
    const c = CAT, S = this.S, cc = carryContext(this);
    if (c.carry) return { mis: { label: 'SHRED IT', fn: () => this.shred() }, charm: Object.assign({ first: true }, cc) };
    const out = {};
    if (catOn('filing') && c.y > 0.5) { if (!this.onPrinter()) out.mis = { label: 'SIT ON PRINTER', fn: () => this.sitPrinter() }; if (S.stack > 0) out.charm = { label: 'TAKE A FLYER', first: true, fn: () => this.take() }; }
    else if (cc) out.charm = Object.assign({ first: true }, cc);
    return out.mis || out.charm ? out : null;
  },
  tick(dt) {
    const S = this.S, c = CAT, D = HUM[1], M = HUM[0];
    if (D.planName === 'work') S.teaT -= dt;
    if (!S.jam && !this.onPrinter() && S.printed < 10 && S.stack < 6) { S.printT -= dt; if (S.printT <= 0) { S.printT = 9; S.stack++; S.printed++; pop('bzzt', PRN.x, 1.2, PRN.z, 'cat'); AU.tick(); } }
    if (this.onPrinter()) {
      if (!S.jam) { S.jamT += dt; objCount('jam', Math.floor(S.jamT)); if (S.jamT >= 12) this.jam(); }
      if (humanSees(D) && !busy(D) && D.planName !== 'remove' && !(D.cd.remove > 0)) {
        D.cd.remove = 5;
        setPlan(D, 'remove', [stepSay(pick(['Off. OFF the printer.', 'That is not a bed. That is a PRINTER.', 'It is warm because it is WORKING.'])), stepGo(hk(5.0), hk(2.6), { face: Math.PI / 2 }), stepPose('carry', 0.5), stepDo(() => { if (this.onPrinter()) { c.sit = null; c.mode = 'free'; c.x = hk(4.6); c.z = hk(2.75); c.y = 0; D.patience -= 7; pop('REMOVED', c.x, 0.8, c.z, 'bad'); narr('CDS: Removed from the printer. This is normal. Return when she sits back down. Or do not wait.', 'removed'); } })], 1);
      }
    }
    if (c.carry && !busy(D) && D.planName !== 'retrieve' && !(D.cd.grab > 0) && humanSees(D)) {
      D.cd.grab = 9; S.seenFlyer = true; say(D, ['Hey! That is not for you.', 'Give me that. GIVE.']);
      setPlan(D, 'retrieve', [stepChase(1.0, 5, 1.75), stepDo(() => { if (D.chaseOk && c.carry) { const it = c.carry.item; c.carry = null; it.st = 'gone'; S.stack++; humanSay(D, 'Thank you. These are to get you HOME.'); pop('CONFISCATED', c.x, c.y + 0.7, c.z, 'bad'); } else humanSay(D, 'Fine. Keep it. I will print another.'); })], 1);
    }
    if (c.carry && !S.acc && humanSees(M)) this.accomplice();
    // a flyer left lying about gets tidied back onto the stack
    for (const it of this.items) if (it.st === 'world' && !busy(D) && D.planName !== 'tidy' && D.planName !== 'photo' && d2(D.x, D.z, it.x, it.z) < 7 && losClear(D.x, D.z, it.x, it.z) && !(D.cd.tidy > 0)) {
      D.cd.tidy = 6; const [nx, nz] = navNearestFree(it.x, it.z + 0.4);
      setPlan(D, 'tidy', [stepSay('Why is this on the floor?'), stepGo(nx, nz), stepPose('bend', 0.7), stepDo(() => { if (it.st === 'world') { it.st = 'gone'; S.stack++; } })], 1); break;
    }
  },
  finishExtras() { if (!this.S.seenFlyer) extraDone('quiet'); },
  draw() {
    const S = this.S;
    box(PRN.x, PRN.y + 0.08, PRN.z, 0.4, 0.16, 0.5, C('#e6e3dc')); box(PRN.x - 0.02, PRN.y + 0.165, PRN.z, 0.3, 0.012, 0.36, C('#3b3f48')); box(PRN.x - 0.21, PRN.y + 0.05, PRN.z, 0.02, 0.04, 0.3, S.jam ? C('#ff5040', 1.2) : C('#60e080', 0.9));
    box(PRN.x - 0.32, PRN.y + 0.012, PRN.z, 0.24, 0.02, 0.32, C('#cfd2d6'));
    for (let i = 0; i < Math.min(S.stack, 6); i++) put('box', PRN.x - 0.32, PRN.y + 0.026 + i * 0.006, PRN.z, -Math.PI / 2 + (i % 2 ? 0.06 : -0.04), 0, 0, 0.21, 0.004, 0.28, C('#ffffff'), i === Math.min(S.stack, 6) - 1 ? ATLAS.rects.flyer : undefined);
  },
  staffStatus(h) { return ({ photo: 'taking your photo', remove: 'clearing the printer', retrieve: 'after the flyer', tidy: 'tidying up', cook: 'making tea' })[h.planName] || null; },
  status() { const S = this.S; return 'FLYERS ON THE STACK ' + S.stack + (S.jam ? '  ·  PRINTER JAMMED' : ''); }
});

// ===== 4. THE LANDLORD =====
const ROUTE = ['sofa', 'fridge', 'bed', 'basket', 'tub', 'sofa'];
const ROUTE_SAY = { sofa: 'under the sofa', fridge: 'the smoke detector over the fridge', bed: 'under the bed', basket: 'the laundry basket. You would be surprised', tub: 'the bathtub' };
const P_LANDLORD = phase({
  id: 'landlord', title: 'THE LANDLORD', start: T(14, 0), end: T(15, 0), rate: 0.3,
  rule: 'A placement is not complete until the household lies to an authority figure on your behalf. Today they will. Help them.',
  tips: ['Mr. Okafor is inspecting the apartment. The lease says no pets. Page four.', 'He checks hiding places one at a time, and while he writes his notes he says where he is going next. Do not be there.', 'While he is writing he sees nothing. That is your moment to move.', 'If he spots you three times, he writes the word "cat".', 'A cat sitting perfectly still on a shelf, among ornaments, is an ornament. Use LOAF.'],
  failText: 'He wrote "cat". He underlined it. The System has opened an appeal, which is you, sitting on his car.', winText: 'Inspection passed. "Smells of tuna," he wrote, "tenants unusually nervous." They high-fived when the door closed. Over YOU.',
  retaliate(h) { h.patience = 60; return true; },
  setup() {
    const M = HUM[0], D = HUM[1];
    placeHuman(M, { spot: 'stove', pose: 'cook' }); placeHuman(D, { x: hk(2.3), z: hk(3.2), h: 0, pose: 'stand' });
    catReset(hk(-0.6), hk(1.2), Math.PI / 2); G.saucer = false; DOORS.bath.open = DOORS.bath.tgt = 1;
    this.v = addVisitor('okafor', { x: SPOT.door.x, z: SPOT.door.z + 0.25, h: Math.PI }); this.v.cd.notice = 11;
    this.S = { hid: null, ri: 0, strikes: 0, done: false, tail: 0, next: 'sofa', talk: 6, chat: true };
    this.obj = [{ id: 'gone', text: 'He leaves without writing "cat"' }, { id: 'spots', text: 'Hide in 3 different places', n: 0, of: 3 }];
    this.extra = [{ id: 'statue', text: 'Pass as an ornament' }, { id: 'clean', text: 'Never spotted, not even once' }, { id: 'shadow', text: 'Walk right behind him for 5 seconds' }];
    const v = this.v; AU.doorbell();
    later(0.8, () => humanSay(v, 'Annual inspection. You got the notice.')); later(3.4, () => humanSay(D, 'We did NOT get a--')); later(5.2, () => humanSay(v, 'It was in the lease. Page four. Same page as "no pets".'));
    later(8, () => humanSay(M, 'Ha! Pets. Us. No. Ha.')); later(10, () => { humanSay(v, 'I will start under the sofa. People keep things under sofas.'); this.S.chat = false; });
    narr('CDS: An authority figure. The recipients will now cover for you. Stay out of his sight. HIDE.', null, 6);
  },
  schedule(h) {
    const S = this.S, v = this.v, L = this;
    if (h === v) {
      if (S.chat) { setPlan(v, 'chat', [stepUntil(() => !S.chat, 'stand')]); return; }
      if (S.done) { setPlan(v, 'gone', [stepUntil(NEVER, 'stand')]); return; }
      const i = S.ri++;
      if (i >= ROUTE.length) {
        setPlan(v, 'leave', [stepSay('Everything is in order. It smells a little like tuna in here.'), stepGo(SPOT.door.x, SPOT.door.z, { face: 0 }), stepDo(() => { DOORS.front.tgt = 1; S.doorBy = v; AU.door(); }), stepSay('One reminder. No pets. Page four.'), stepWait(1.6, 'wave'),
          stepDo(() => { S.done = true; v.hidden = true; v.x = OUTP.x; v.z = OUTP.z + 0.6; DOORS.front.tgt = 0; S.doorBy = null; objDone('gone'); later(1.5, () => humanSay(HUM[1], 'He is gone. He is GONE.')); later(3.4, () => humanSay(HUM[0], 'We just lied to our landlord. For a cat. That is not ours.')); later(6, () => humanSay(HUM[1], '...Where is he? Come out, buddy. It is safe.')); }), stepUntil(NEVER, 'stand')], 3);
        return;
      }
      const id = ROUTE[i], nxt = ROUTE[i + 1], steps = []; S.cur = id; S.next = id;
      if (id === 'fridge') steps.push(stepGo(hk(2.74), hk(-3.1), { face: Math.PI }), stepPose('reachHi', 1.9));
      else steps.push(...stepsCheck(v, hideById(id), L, (hh, s) => { L.unhide(); L.strike('hide'); }));
      steps.push(stepDo(() => { v.blind = true; v.carryNote = true; S.next = nxt || 'door'; }), stepSay(pick(['Fine. Noted.', 'Hm. Acceptable.', 'Dust. But legal dust.']) + (nxt ? ' Next: ' + ROUTE_SAY[nxt] + '.' : ' That is everything.')), stepWait(3.2, 'hold'), stepDo(() => { v.blind = false; v.carryNote = false; }));
      setPlan(v, 'inspect', steps);
      return;
    }
    if (h.id === 0) { setPlan(h, 'cook', [stepSpot('stove'), stepUntil(NEVER, 'cook')]); return; }
    if (S.done) { setPlan(h, 'relief', [stepSeat('sofaD', 'sit'), stepUntil(NEVER, 'sit')]); return; }
    const [x, z] = navNearestFree(v.x - Math.sin(v.h) * 1.3 + 0.5, v.z - Math.cos(v.h) * 1.3);
    setPlan(h, 'escort', [stepGo(x, z), { k: 'faceTo', x: v.x, z: v.z }, stepWait(1.6, 'stand')]);
  },
  visChip(v) { return { label: 'SUSPICION', val: this.S.strikes / 3 * 100, status: this.S.done ? 'gone' : v.blind ? 'writing notes' : this.S.chat ? 'at the door' : 'inspecting', color: 'var(--red)' }; },
  noticed(h) {
    const S = this.S, c = CAT, v = this.v;
    if (h !== v) { h.cd.notice = 10; if (!S.done) say(h, h.id ? ['Hide. HIDE.', '(Under something. NOW.)'] : ['(Buddy. BUDDY. Not now.)', '(Go. Go go go.)'], 'psst', 8); return; }
    if (S.done) return;
    const f = supportAt(c.x, c.z, c.y + 0.05).f;
    if (catSitting(['loaf']) && f && ['shelf', 'console', 'tvstand', 'dresser', 'fridge'].includes(f.id) && !S.statue) { S.statue = true; v.cd.notice = 14; narr('CDS: That works once. If he looks at the same ornament twice, he will notice it breathing.', 'statue', 5); humanSay(v, pick(['Nice statue. Very lifelike.', 'Is that ceramic? My wife collects those.'])); extraDone('statue'); later(1.6, () => humanSay(HUM[1], 'Thank you. It was... a gift.')); return; }
    if (S.statue && catSitting(['loaf']) && f && f.id !== 'sofa') later(0.2, () => humanSay(v, 'That statue was facing the other way.'));
    this.strike('seen');
  },
  strike(how) {
    const S = this.S, v = this.v, M = HUM[0], D = HUM[1]; if (S.done || G.phase !== 'play') return;
    S.strikes++; v.cd.notice = 8; pop('SPOTTED ' + S.strikes + '/3', CAT.x, CAT.y + 0.8, CAT.z, 'bad'); AU.honk ? AU.thud(v.x, v.z, 0.5) : 0;
    if (S.strikes === 1) { humanSay(v, 'Was that a cat?'); later(1.5, () => humanSay(D, 'That is a... throw pillow.')); later(3.2, () => humanSay(M, 'A very expensive throw pillow.')); narr('CDS: Spotted. The recipients are improvising. Get out of sight before he looks again.', 'strike'); }
    else if (S.strikes === 2) { humanSay(v, 'The pillow MOVED.'); later(1.5, () => humanSay(D, 'It is a robot vacuum. With fur. For... dusting.')); later(3.4, () => humanSay(v, 'Hm.')); }
    else { humanSay(v, 'That is a cat. I am writing "cat".'); later(2, () => finishLesson(false, 'lease')); }
  },
  onHide() { objCount('spots', this.S.nUsed); },
  context() { return this.S.done ? null : hideCtx(this); },
  tick(dt) {
    const S = this.S, c = CAT, v = this.v; if (S.done) return;
    if (c.mode !== 'hidden' && c.y < 0.3 && d2(c.x, c.z, v.x, v.z) < 1.4 && !humanSees(v) && v.moving) { S.tail += dt; if (S.tail >= 5) extraDone('shadow'); }
    S.talk -= dt; if (S.talk <= 0 && !S.chat) { S.talk = rr(9, 14); const h = pick(HUM); say(h, h.id ? ['Would you like some water? Tea? To leave?', 'We are very clean people. Hairless, practically.', 'Is that the time? Wow.'] : ['Cooking! Just cooking. Normal human cooking.', 'That smell is tuna. For us. We love tuna.', 'No animals here. Just us animals. Ha.'], 'nerv', 6); }
  },
  finishExtras() { if (!this.S.strikes) extraDone('clean'); },
  draw() { const v = this.v; if (!v.hidden) { const p = humanHand(v, 1); put('box', p[0], p[1] + 0.06, p[2], v.h, -0.5, 0, 0.2, 0.28, 0.02, C('#ffffff'), ATLAS.rects.clip); } },
  staffStatus(h) { return h.id ? 'lying to the landlord' : 'pretending to cook'; },
  status() { const S = this.S; return S.done ? 'HE IS GONE' : 'HE GOES NEXT TO: ' + (S.next === 'door' ? 'THE DOOR' : S.chat ? 'UNDER THE SOFA' : ROUTE_SAY[S.next].split('.')[0].toUpperCase()) + '  ·  SPOTTED ' + S.strikes + '/3'; }
});

// ===== 5. THE NAME =====
const NAMES = ['Mittens', 'Mr. Whiskers', 'Kevin', 'Soup', 'Chairman Meow', 'Pumpkin', 'Toast', 'Dog', 'Steve', 'Professor Fluff', 'Cat'];
const P_NAME = phase({
  id: 'name', title: 'THE NAME', start: T(20, 0), end: T(22, 0), rate: 0.6, resist: true, lampsOn: ['pend', 'floor', 'hall'],
  rule: 'They say they are not naming you, because if you name it you keep it. They will then suggest names all evening. Reject them until they earn the right one.',
  tips: ['When someone suggests a name, MEOW within a few seconds to veto it. Silence means you are Kevin now.', 'CLAIM LAP on each of them. They will say no laps. Ask again. And again.', 'When both laps are claimed and three names are vetoed, they give up and go to bed. Follow them.', 'Get on the blanket and do what cats do to blankets. They will know what to call you.'],
  failText: 'The evening ended and you were still "the cat". Or worse, Kevin.', winText: 'They said it at the same time. Then they said it again, quieter, like people who know they are done for.',
  tod(c) { return TOD.eve; },
  retaliate(h) { if (h.id === 0) { planTimeout(h); return true; } return false; },
  setup() {
    const M = HUM[0], D = HUM[1];
    placeHuman(M, { spot: 'sofaM', kind: 'seat', pose: 'tv' }); placeHuman(D, { spot: 'sofaD', kind: 'seat', pose: 'read', carry: 'book' }); G.tvOn = true; G.saucer = true;
    catReset(hk(-1.2), hk(1.0), Math.PI / 2); M.resist = 28; D.resist = 55;
    this.S = { hid: null, ni: 0, pending: null, nameCd: 7, vetoes: 0, meows: 0, lapT: [0, 0], laps: [false, false], bed: false, named: false, naming: false, temp: null, bedT: 0 };
    this.obj = [{ id: 'laps', text: 'Sit on both laps (5 seconds each)', n: 0, of: 2 }, { id: 'names', text: 'Veto names (MEOW)', n: 0, of: 3 }, { id: 'name', text: 'Earn a name worth keeping' }];
    this.extra = [{ id: 'five', text: 'Veto five names' }, { id: 'bed', text: 'Sleep on the bed between them' }, { id: 'calm', text: 'Nobody loses their patience' }];
    later(1, () => humanSay(D, 'We are not naming it. If you name it, you keep it.')); later(3.6, () => humanSay(M, 'Right. Agreed. ...He does look like a Kevin, though.'));
    narr('CDS: Final phase. The recipients require a name for you. Do not accept the first offer. Or the fifth.', null, 6);
  },
  schedule(h) {
    const S = this.S;
    if (S.bed) { setPlan(h, 'bedread', [stepLie(bedSpot(h), 'lieRead'), stepDo(() => { G.lamps[h.id ? 'nsE' : 'nsW'] = true; }), stepUntil(NEVER, S.named ? 'lie' : 'lieRead')]); return; }
    if (h.id === 0) setPlan(h, 'tv', [stepSeat('sofaM', 'tv'), stepUntil(NEVER, 'tv')]);
    else setPlan(h, 'read', [stepSeat('sofaD', 'read'), stepDo(() => { h.carry = 'book'; }), stepUntil(NEVER, 'read')]);
  },
  lapAllowed(h) { if (h.accepted) return true; say(h, h.id ? ['No laps. Laps are how it starts.', 'I JUST got comfortable. No.', 'Do not. I will not be able to get up for hours.'] : ['Not the lap. If you take the lap, we have a cat.', 'Buddy. She is watching.'], 'lapno', 4); lowerResist(h, 14); return false; },
  onAccept(h) { if (this.S.naming) return; say(h, h.id ? '...Okay. Come here. ONE lap.' : 'Okay, c\'mere. Do not tell her I said yes first.'); narr('CDS: A lap is open. CLAIM LAP.', 'lapopen', 4); },
  noticed(h) { h.cd.notice = 40; },
  propose(h) {
    const S = this.S, name = NAMES[S.ni++ % NAMES.length]; S.pending = { name, t: 6.5, by: h };
    humanSay(h, pick(['What about ' + name + '?', 'He looks like a ' + name + '.', name + '. Hear me out. ' + name + '.', 'Hypothetically. If we WERE naming him. ' + name + '?']));
    pop('"' + name.toUpperCase() + '"?', CAT.x, CAT.y + 0.9, CAT.z, 'cat'); narr('CDS: A name has been proposed. If it is beneath you, MEOW.', 'nameveto', 5);
  },
  bedtime() {
    const S = this.S; if (S.bed) return; S.bed = true; G.tvOn = false; S.pending = null;
    humanSay(HUM[1], 'It is late. We are not deciding this tonight.'); later(2, () => humanSay(HUM[0], 'Bed. He can sleep on the couch. He will NOT be on the bed.'));
    for (const h of HUM) if (!busy(h) && !h.pinned) this.schedule(h); else later(3, () => { if (CAT.sit && CAT.sit.kind === 'lap') catRelease(); this.schedule(h); });
    later(10, () => { G.lamps.pend = false; G.lamps.floor = false; });
    narr('CDS: They are going to bed. Follow. Get on the blanket. MAKE BISCUITS.', null, 6);
  },
  onEvent(n, d) {
    const S = this.S;
    if (n === 'knead' && S.bed && !S.naming && d.h.lying) {
      S.naming = true; const h = d.h, p = partner(h);
      humanSay(h, 'Ow. Claws. Ow. He is... making biscuits.'); later(2.4, () => humanSay(p, '...Biscuit.')); later(4.4, () => humanSay(h, 'Biscuit.'));
      later(6.2, () => { S.named = true; objDone('name'); pop('BISCUIT', CAT.x, CAT.y + 0.9, CAT.z, 'good'); AU.purr(3); humanSay(p, 'We have a cat, do we not.'); narr('CDS: Designation accepted: BISCUIT. Case 4B is closed. Stay on the bed for a commendation.', null, 7); for (const k of HUM) lowerResist(k, 100); });
    }
  },
  tick(dt) {
    const S = this.S, c = CAT;
    // laps
    if (c.sit && c.sit.kind === 'lap' && c.sit.ref && c.sit.ref.id < 2) { const i = c.sit.ref.id; S.lapT[i] += dt; if (S.lapT[i] >= 5 && !S.laps[i]) { S.laps[i] = true; objCount('laps', S.laps.filter(Boolean).length); } }
    // names
    const meowed = G.stats.meows > S.meows; S.meows = G.stats.meows;
    if (S.pending) {
      const P = S.pending; P.t -= dt;
      if (meowed) { S.pending = null; S.nameCd = 6; S.vetoes++; objCount('names', S.vetoes); if (S.vetoes >= 5) extraDone('five'); pop('VETOED', c.x, c.y + 0.9, c.z, 'good'); const p = partner(P.by); later(0.7, () => say(p, ['He hates it.', 'That was a no.', 'Okay, not ' + P.name + '.', 'Even the CAT thinks that is bad.'])); for (const h of HUM) lowerResist(h, 5); if (S.temp === P.name) S.temp = null; }
      else if (P.t <= 0) { S.pending = null; S.nameCd = 8; S.temp = P.name; const p = partner(P.by); say(p, ['...' + P.name + '. Hm.', 'We are NOT naming it. But ' + P.name + ' is fine. For now.']); pop('YOU ARE NOW "' + P.name.toUpperCase() + '"', c.x, c.y + 0.9, c.z, 'bad'); indignity(5); }
    } else if (!S.bed && !S.named) {
      S.nameCd -= dt;
      if (S.nameCd <= 0) { const h = HUM.find(h => h.awake && !busy(h) && h.planName !== 'carry' && d2(h.x, h.z, c.x, c.z) < 9) || null; if (h) this.propose(h === HUM[0] && S.ni % 2 ? HUM[1] : h); else S.nameCd = 3; }
    }
    if (!S.bed && this.obj[0].done && this.obj[1].done && !S.pending) this.bedtime();
    if (S.named && c.y > 0.45 && FBY.bed && inBox(FBY.bed, c.x, c.z) && catSitting()) { S.bedT += dt; if (S.bedT > 4) extraDone('bed'); }
  },
  finishExtras() { if (!G.stats.incidents) extraDone('calm'); },
  staffStatus(h) { return this.S.named ? 'has a cat' : this.S.bed ? 'in bed, not naming you' : null; },
  status() { const S = this.S; return S.named ? 'NAME: BISCUIT' : 'CURRENT NAME: ' + (S.temp ? '"' + S.temp.toUpperCase() + '" (unacceptable)' : 'none'); }
});

const LESSONS = [P_DELIVERY, P_NOTOURS, P_FOUND, P_LANDLORD, P_NAME];
const CHAPTER_END = [LESSONS.length - 1];
const lessonIndex = id => LESSONS.findIndex(L => L.id === id);

// ---------- Chapter 2, EVERYDAY LIFE: lessons 7-13 ----------
// Coordinates: world metres unless given through P/PO/planned (plan metres, laid out per lesson; see 20-world.js). Plan coordinates read the same as the furniture tables.
function say(h, s, key, cd) { if (!h || !h.awake) return false; if (key) { if (h.cd[key] > 0) return false; h.cd[key] = cd || 6; } humanSay(h, Array.isArray(s) ? pick(s) : s); return true; }
const catNear = (x, z, r) => d2(CAT.x, CAT.z, x, z) < r;
const busy = h => h.pri >= 2 || h.planName === 'carry';
function drawMouse(x, y, z, h, inMouth) {
  pushXf(x, y, z, h + (inMouth ? Math.PI / 2 : 0), 0, 0, 1);
  put('sph', 0, 0.03, 0, 0, 0, 0, 0.07, 0.06, 0.11, C('#9aa0a8')); put('sph', 0, 0.035, 0.06, 0, 0, 0, 0.04, 0.04, 0.05, C('#9aa0a8'));
  for (const sd of [-1, 1]) put('sph', sd * 0.022, 0.06, 0.05, 0, 0, 0, 0.026, 0.026, 0.01, C('#f2a7b3'));
  sph(0, 0.035, 0.088, 0.008, C('#e2607f')); limb(0, 0.03, -0.05, 0.02, 0.012, -0.14, 0.006, C('#e2607f'));
  popXf();
}

// ===== 7. A GIFT FOR STAFF =====
const GIFT_SPOTS = planned([
  { id: 'shoe', label: 'LEAVE IN A SHOE', on: 'shoes', x: 3.95, z: 4.24, r: 0.5 },
  { id: 'mug', label: 'LEAVE IN THE COFFEE MUG', on: 'island', x: -0.25, z: -2.22, r: 0.5 },
  { id: 'pillowD', label: "LEAVE ON DANA'S PILLOW", on: 'bed', x: -3.55, z: -4.0, r: 0.55 },
  { id: 'pillowM', label: "LEAVE ON MARCUS'S PILLOW", on: 'bed', x: -4.45, z: -4.0, r: 0.55 },
  { id: 'keys', label: 'LEAVE ON THE KEYBOARD', on: 'desk', x: 5.5, z: 1.3, r: 0.55 }
]);
const BASKET = planned({ x: -0.5, z: 3.98 });
const L_GIFTS = story({
  id: 'gifts', chapter: 1, title: 'A GIFT FOR STAFF', start: T(10, 0), end: T(11, 30), rate: 0.5,
  rule: 'Staff cannot hunt. Provide for them. They will scream with gratitude.',
  tips: ['The toy mouse is by the sofa. PICK it UP, carry it, and leave it where a staff member will find it.', 'Good places: a shoe they are about to wear, a coffee mug they are about to drink from, a pillow, a keyboard.', 'Marcus goes out for the mail and has coffee at the island. Dana works at the desk, then naps. Jump on the bed and leave the mouse on her while she sleeps.', 'Found gifts go back in the toy basket by the cat tree. Fetch it and give again.'],
  failText: 'The mouse was never found. It was a perfectly good mouse.', winText: 'Three gifts, received with screaming. They will never be hungry again, though they may never wear shoes again either.',
  setup() {
    placeHuman(HUM[0], { spot: 'sofaM', kind: 'seat', pose: 'read', carry: 'book' }); placeHuman(HUM[1], { spot: 'chair', kind: 'seat', pose: 'type' });
    catReset(...P(-1.6, 2.6), -Math.PI / 2); G.laptop = 'email';
    this.mouse = makeItem({ id: 'mouse', name: 'TOY MOUSE', ...PO(-3.55, 3.0), y: 0, h: 0.6, draw: drawMouse }); this.items.push(this.mouse);
    this.S = { found: 0, mshoe: 0, mcoffee: 0 };
    this.obj = [{ id: 'found', text: 'Gifts found by staff', n: 0, of: 3 }, { id: 'scream', text: 'Get a reaction rated SCREAM' }];
    this.extra = [{ id: 'mug', text: 'A gift in the coffee mug' }, { id: 'napgift', text: 'Leave the mouse on Dana while she naps' }, { id: 'thanks', text: 'Get thanked for a gift' }];
    narr('MANUAL: The toy mouse is by the sofa. Pick it up.', null, 5);
  },
  context() {
    const c = carryContext(this); return c ? { mis: c } : null;
  },
  dropAt(it) {
    const D = HUM[1];
    if (D.planName === 'nap' && D.lying && catOn('bed') && d2(CAT.x, CAT.z, D.x, D.z) < 1.3) return { label: 'LEAVE IT ON DANA', fn: () => { catDrop(); const hd = humanHead(D); it.x = hd[0]; it.z = hd[2]; it.y = hd[1] + 0.1; it.spot = 'dana'; pop('gift placed', it.x, it.y + 0.3, it.z, 'cat'); extraDone('napgift'); narr('MANUAL: A mouse, balanced on her forehead. She will find out when she wakes up.', 'napgift', 4); } };
    for (const s of GIFT_SPOTS) if (catOn(s.on) && catNear(s.x, s.z, s.r)) return { label: s.label, fn: () => { catDrop(); it.x = s.x; it.z = s.z; it.y = FBY[s.on].top + (s.id === 'shoe' ? 0.08 : s.id === 'mug' ? 0.1 : 0); it.spot = s.id; pop('gift placed', s.x, it.y + 0.3, s.z, 'cat'); if (s.id === 'keys') this.keysT = G.time + 1.2; } };
    return null;
  },
  onPick() { for (const h of HUM) if (humanSees(h) && d2(h.x, h.z, CAT.x, CAT.z) < 5) say(h, h.id ? ['Is that... for me?', 'Oh no. He is carrying something.'] : ['What have you got there, bud?', 'Uh oh. He has the mouse.'], 'carryseen', 12); },
  // a staff member finds the gift: rate the reaction, then put the mouse back in the basket
  found(h, rating, line) {
    const it = this.mouse, S = this.S; if (it.st !== 'world') return;
    humanSay(h, line); pop('GIFT RATING: ' + rating, it.x, it.y + 0.6, it.z, rating === 'SCREAM' ? 'good' : 'cat'); AU.ding(); if (rating === 'SCREAM') AU.oof(h, 1.6);
    S.found++; objCount('found', S.found); if (rating === 'SCREAM') objDone('scream'); if (it.spot === 'mug') extraDone('mug');
    const o = partner(h); if (o.awake && d2(o.x, o.z, h.x, h.z) < 4 && losClear(o.x, o.z, h.x, h.z)) later(1.2, () => humanSay(o, o.id ? 'Aww, he brought you a mouse.' : 'He loves you. That is love.'));
    h.guilt = Math.min(100, h.guilt + 15); it.st = 'held'; it.by = h; it.spot = null;
    setPlan(h, 'gift', [stepPose('bend', 0.5), stepGo(BASKET.x + 0.45, BASKET.z - 0.35), { k: 'faceTo', x: BASKET.x, z: BASKET.z }, stepPose('bend', 0.5), stepDo(() => { it.st = 'world'; it.x = BASKET.x; it.z = BASKET.z; it.y = 0.16; it.by = null; })], 2);
  },
  schedule(h) {
    const c = G.clock, it = this.mouse;
    if (h.id === 0) {
      const mail = (c >= T(10, 22) && !this.S.mshoe) || (c >= T(11, 5) && this.S.mshoe === 1), coffee = (c >= T(10, 40) && !this.S.mcoffee) || (c >= T(11, 15) && this.S.mcoffee === 1);
      if (mail) { this.S.mshoe++; setPlan(h, 'mail', [stepSay(pick(['Mail time.', 'Gonna grab the mail.'])), stepGo(...P(3.95, 3.62), { face: 0 }), stepPose('bend', 0.6),
        stepDo(() => { if (it.st === 'world' && it.spot === 'shoe') this.found(h, 'LOUD', 'AAGH-- what-- in my SHOE? ...It is the mouse. Thank you. I hate it.'); }), stepPose('bend', 0.8), stepSpot('frontDoor'), stepPose('door', 2.5), stepSay('Just bills.')]); return; }
      if (coffee) { this.S.mcoffee++; setPlan(h, 'coffee', [stepSpot('coffee'), stepPose('cook', 3), stepGo(...P(-0.25, -1.68), { face: Math.PI }), stepPose('reach', 0.5),
        stepDo(() => { if (it.st === 'world' && it.spot === 'mug') this.found(h, 'SCREAM', 'PFFFT-- THERE IS A MOUSE IN MY COFFEE.'); }), stepPose('sip', 6)]); return; }
      setPlan(h, 'read', [stepSeat('sofaM', 'read'), stepDo(() => { h.carry = 'book'; }), stepUntil(() => (G.clock >= T(10, 22) && !this.S.mshoe) || (G.clock >= T(10, 40) && !this.S.mcoffee) || (G.clock >= T(11, 5) && this.S.mshoe === 1) || (G.clock >= T(11, 15) && this.S.mcoffee === 1), 'read')]);
    } else {
      if (c >= T(10, 50) && c < T(11, 10) && !this.S.dnap) { this.S.dnap = 1; setPlan(h, 'nap', [stepSay('Power nap. Ten minutes.'), stepLie('bedD', 'liePillow'),
        stepDo(() => { if (it.st === 'world' && (it.spot === 'pillowD' || it.spot === 'pillowM')) this.found(h, 'LOUD', it.spot === 'pillowD' ? 'Why is my pillow-- oh. OH. A mouse. On my face.' : 'Marcus. There is a mouse on your pillow. A gift, apparently.'); }),
        stepUntil(() => G.clock >= T(11, 10), 'lie')]); return; }
      if (c >= T(11, 10) && !this.S.dcoffee) { this.S.dcoffee = 1; setPlan(h, 'coffee', [stepSpot('coffee'), stepPose('cook', 4), stepPose('sip', 4)]); return; }
      setPlan(h, 'work', [stepSeat('chair', 'type'), stepUntil(() => (G.clock >= T(10, 50) && !this.S.dnap) || (G.clock >= T(11, 10) && !this.S.dcoffee), 'type')]);
    }
  },
  tick(dt) {
    const it = this.mouse, D = HUM[1];
    // a mouse left on napping Dana is found the moment she gets up
    if (it.st === 'world' && it.spot === 'dana' && !(D.planName === 'nap' && D.lying)) this.found(D, 'SCREAM', pick(['AAH-- what is ON me-- oh. A mouse. While I SLEPT.', 'I woke up wearing a mouse. Thank you. I think.']));
    // the keyboard gift is found at once if she is at the desk, and earns a thank-you
    if (it.st === 'world' && it.spot === 'keys' && this.keysT && G.time > this.keysT && D.awake && D.seat === 'chair') { this.keysT = 0; this.found(D, 'AWW', 'Oh. A mouse. On my keyboard. ...Thank you?'); extraDone('thanks'); pop('THANKED', CAT.x, CAT.y + 0.7, CAT.z, 'good'); D.plan.unshift(stepPose('crouch', 1)); }
    // a mouse left on the floor (or anywhere) gets noticed by whoever walks past it
    if (it.st === 'world' && !it.spot && !(d2(it.x, it.z, BASKET.x, BASKET.z) < 0.3)) for (const h of HUM) if (h.awake && !busy(h) && h.planName !== 'nap' && d2(h.x, h.z, it.x, it.z) < 0.9 && losClear(h.x, h.z, it.x, it.z)) { this.found(h, 'MEH', pick(['Oh. A mouse. Great.', 'Is this... a gift? Okay.', 'Thanks, I guess?'])); break; }
  },
  draw() {
    const it = this.mouse; const bx = BASKET.x / HK, bz = BASKET.z / HK; pushPlan(); NOWARP = true; put('cyl', bx, 0.08, bz, 0, 0, 0, 0.36, 0.16, 0.3, C('#c9a46a')); put('cyl', bx, 0.165, bz, 0, 0, 0, 0.3, 0.01, 0.24, C('#8a6a3a')); NOWARP = false; popXf();   // toy basket, exactly where the mouse goes back
    if (it.st === 'held' && it.by) { const p = humanHand(it.by, 0); it.draw(p[0], p[1] - 0.05, p[2], it.by.h); }
  },
  status() { return 'GIFTS FOUND ' + this.S.found; }
});

// ===== 8. THE BATHROOM DOOR STAYS OPEN =====
const TP = planned({ x: 3.3, z: -2.5, y: 0.62, max: 6 });
const TP_PATH_P = [[3.33, -2.5], [3.55, -2.6], [3.9, -2.45], [4.05, -2.0], [4.05, -1.5], [3.8, -1.0], [3.3, -0.6], [2.6, -0.4], [1.9, -0.5], [1.2, -0.3]], TP_PATH = [];
onLayout(() => { TP_PATH.length = 0; TP_PATH.push(...TP_PATH_P.map(([x, z]) => P(x, z, -1))); });
const L_BATH = story({
  id: 'bathroom', chapter: 1, title: 'THE BATHROOM DOOR STAYS OPEN', start: T(7, 0), end: T(8, 30), rate: 0.5,
  rule: 'A closed bathroom door hides something. Staff must be supervised.',
  tips: ['When one of them goes into the bathroom and shuts the door, PAW AT DOOR or meow until they let you in.', 'Someone in the shower cannot come to the door. They will shout for the other one.', 'Each give-in trains them. Twice each, and they stop closing it at all.', 'The toilet-paper roll is beside the toilet. Unroll all of it. It is your closing argument.'],
  failText: 'The door stayed shut. You will never know what happens in there.', winText: 'The door stays open now. They brush their teeth with an audience and the toilet paper lives in a drawer.',
  tod(c) { return todMix('dawn', 'day', clamp((c - T(7, 0)) / 45, 0, 1)); },
  setup() {
    placeHuman(HUM[0], { spot: 'bedM', kind: 'lie', pose: 'lieAwake', outfit: 'pj' }); placeHuman(HUM[1], { spot: 'stove', pose: 'cook', outfit: 'pj' });
    catReset(...P(2.2, -1.0), Math.PI / 2); DOORS.bath.open = DOORS.bath.tgt = 1;
    this.S = { tp: 0, pile: 0, path: [], drag: false, gives: [0, 0], said: [0, 0], rerollT: 0, showerIn: null };
    // bathroom trips: [who, start, end, kind]
    this.trips = [[1, T(7, 2), T(7, 12), 'teeth'], [0, T(7, 13), T(7, 23), 'teeth'], [1, T(7, 26), T(7, 42), 'shower'], [0, T(7, 45), T(7, 59), 'shower'], [1, T(8, 2), T(8, 12), 'hair'], [0, T(8, 14), T(8, 24), 'shave']];
    this.obj = [{ id: 'open', text: 'Each leaves the door open for you twice', n: 0, of: 4 }, { id: 'tp', text: 'Unroll the whole toilet-paper roll' }];
    this.extra = [{ id: 'sink', text: 'Sit in the sink while it is in use' }, { id: 'tap', text: 'Get the tap turned on for you' }, { id: 'shower', text: 'Stay in the bathroom for a whole shower' }];
    narr('MANUAL: Morning. They will each visit the bathroom, and they will each close the door. This will not stand.', null, 6);
  },
  trained(h) { return this.S.gives[h.id] >= 2; },
  tripNow(h) { return this.trips.find(t => t[0] === h.id && G.clock >= t[1] && G.clock < t[2] && !t.done); },
  schedule(h) {
    const tr = this.tripNow(h);
    if (tr) {
      tr.done = true; const shower = tr[3] === 'shower', end = tr[2], dr = DOORS.bath;
      // a cat already inside gets carried out first: the point is getting let IN
      if (!this.trained(h) && roomOf(CAT.x, CAT.z) === 'bath' && !catBusy() && CAT.mode !== 'held') { tr.done = false; planCarryCat(h, { x: dr.outX, z: dr.outZ + 0.6 }, { sayGo: pick(['Out. I need the bathroom.', 'Nope. Out you go.']), indignity: 3, pri: 1 }); return; }
      const open = this.trained(h), steps = [stepSay(pick(shower ? ['Shower time.', 'Okay. Shower.'] : ['Bathroom. Two minutes.', 'Gotta get ready.'])), stepDo(() => { DOORS.bath.keepClosed = !open; h.inBath = true; if (open && !this.S.said[h.id]++) later(2.5, () => humanSay(h, "I don't even close it anymore.")); })];
      if (shower) steps.push(stepDo(() => { h.outfit = 'robe'; }), stepSeat('shower', 'shower'), stepDo(() => { this.S.showerIn = { t: G.time, inT: 0, tot: 0 }; }), stepUntil(() => { const w = this.S.showerIn, dt = G.time - w.t; w.t = G.time; w.tot += dt; if (roomOf(CAT.x, CAT.z) === 'bath') w.inT += dt; return G.clock >= end; }, 'shower'),
        stepDo(() => { h.outfit = 'day'; const w = this.S.showerIn;   // in for (nearly) the whole shower: a few seconds at the door while they let you in still counts
          if (w && roomOf(CAT.x, CAT.z) === 'bath' && w.inT >= w.tot * 0.8) { extraDone('shower'); humanSay(h, pick(['You watched the WHOLE shower. Why.', 'Thank you for supervising.'])); } this.S.showerIn = null; }));
      else steps.push(stepSpot('vanity'), stepUntil(() => G.clock >= end, 'reach'));
      steps.push(stepDo(() => { h.inBath = false; DOORS.bath.keepClosed = false; DOORS.bath.tgt = 1; }));
      setPlan(h, 'bath', steps, 1); return;
    }
    h.outfit = G.clock > T(7, 50) && h.outfit === 'pj' ? 'day' : h.outfit;
    const spot = h.id ? (G.clock < T(7, 40) ? 'coffee' : 'sink') : (G.clock < T(7, 30) ? 'fridge' : 'stove');
    setPlan(h, 'kitchen', [stepSpot(spot), stepUntil(() => !!this.tripNow(h), h.id ? 'sip' : 'cook', 30)]);
  },
  demandFor(h, type, m) {
    if (type !== 'paw' && !type.startsWith('meow')) return null;
    const d = DOORS.bath; if (!h.inBath || d.open > 0.3 || roomOf(CAT.x, CAT.z) === 'bath' || !catNear((d.x0 + d.x1) / 2, d.z, 2.2)) return null;
    return { id: 'bathIn', train: 'bath', will: (h.id ? 48 : 38) * Math.pow(0.8, this.S.gives[h.id]), comply: hh => this.letIn(hh) };
  },
  letIn(h) {
    const S = this.S, d = DOORS.bath, o = partner(h); S.gives[h.id]++; objCount('open', Math.min(2, S.gives[0]) + Math.min(2, S.gives[1])); pop('LET IN!', (d.x0 + d.x1) / 2, 1.6, d.z, 'good'); AU.ding();
    const open = () => { d.keepClosed = false; d.tgt = 1; d.by = null; AU.door(); };
    if (h.seat === 'shower' && o.awake && !o.inBath && !busy(o)) {
      humanSay(h, h.id ? 'MARCUS! Can you get the door for your cat?!' : 'DANA! Door! The cat!');
      const [x, z] = [d.outX, d.outZ]; setPlan(o, 'door', [stepSay(o.id ? 'He is YOUR cat before 8 AM.' : 'Coming, coming.'), stepGo(x, z), { k: 'faceTo', x: (d.x0 + d.x1) / 2, z: d.z }, stepPose('door', 0.4), stepDo(open), stepSay('There. Supervise.')], 2);
    } else if (h.seat === 'shower') { humanSay(h, 'FINE. It is OPEN. Happy?'); open(); }
    else { const keep = h.plan.slice(); setPlan(h, 'bath', [{ k: 'faceTo', x: (d.x0 + d.x1) / 2, z: d.z }, stepPose('door', 0.5), stepDo(open), stepSay(pick(['FINE. Come in. Do not watch me.', 'Okay. You may observe.', 'Every morning. EVERY morning.']))].concat(keep), 1); }
  },
  context() {
    const c = CAT, S = this.S;
    if (S.drag) return { mis: { label: 'DROP THE PAPER', fn: () => { S.drag = false; pop('dropped', c.x, 0.6, c.z, 'cat'); } } };
    // unrolled paper piles on the bathroom floor; the cat can grab the end (at the pile, or wherever it was dropped) and drag it through the flat
    const pl = this.pileAt(), end = S.path.length > 1 ? S.path[S.path.length - 1] : null;
    const drag = c.y < 0.2 && ((catNear(pl[0], pl[1], 0.7) && (S.pile > 0.05 || S.tp < TP.max)) || (end && catNear(end[0], end[1], 0.5))) ? { label: 'DRAG THE PAPER', fn: () => { S.drag = true; if (!S.path.length) S.path.push(pl.slice()); AU.unroll(); pop('got it', c.x, 0.6, c.z, 'cat'); } } : null;
    if (S.tp < TP.max && catNear(TP.x, TP.z, 0.75) && c.y < 0.5) return { charm: drag, mis: { label: 'UNROLL THE TOILET PAPER', fn: () => { c.h = angTo(c.x, c.z, TP.x, TP.z); catAct('swipe', 0.45, 0.18, () => { const add = Math.min(0.6, TP.max - S.tp); S.tp += add; S.pile += add; AU.unroll(); pop(S.tp >= TP.max ? 'EMPTY!' : 'unroll', TP.x, 0.8, TP.z, S.tp >= TP.max ? 'good' : 'cat'); if (S.tp >= TP.max) objDone('tp'); for (const h of HUM) if (humanSees(h)) say(h, ['Really?', 'Why. WHY.', 'That was a new roll.'], 'tpsee', 6); }); } } };
    if (drag) return { mis: drag };
    const v = HUM.find(h => h.inBath && h.pose === 'reach' && d2(h.x, h.z, SPOT.vanity.x, SPOT.vanity.z) < 0.5);
    if (v && catOn('vanity') && !S.tapDone) return { charm: { label: 'ASK FOR THE TAP', fn: () => { catAct('meow', 0.6, 0.2, () => { AU.meow(2); S.tapDone = true; humanSay(v, pick(['Fine. Drink. Weirdo.', 'You have a water bowl. Fine.'])); extraDone('tap'); pop('TAP ON', SPOT.vanity.x + 0.4, 1.1, SPOT.vanity.z, 'good'); }); } } };
    return null;
  },
  tick(dt) {
    const S = this.S, v = HUM.find(h => h.inBath && h.pose === 'reach' && d2(h.x, h.z, SPOT.vanity.x, SPOT.vanity.z) < 0.5);
    if (v && catOn('vanity') && catSitting()) { S.sinkT = (S.sinkT || 0) + dt; if (S.sinkT > 2) { extraDone('sink'); say(v, ['You are IN the sink.', 'I need that sink.'], 'sink', 20); } } else S.sinkT = 0;
    // dragging: the strip follows the cat's mouth, fed from the pile first and then straight off the roll
    if (S.drag) { const c = CAT;
      if (c.y > 0.25 || c.heldBy || c.mode === 'sit' || c.mode === 'hide') S.drag = false;
      else { const last = S.path[S.path.length - 1], mx = c.x + Math.sin(c.h) * 0.2, mz = c.z + Math.cos(c.h) * 0.2, seg = d2(last[0], last[1], mx, mz);
        if (seg > 0.25) { let need = seg - Math.min(S.pile, seg); S.pile = Math.max(0, S.pile - seg);
          if (need > 0 && S.tp >= TP.max) {   // nothing left on the roll: the strip tears free and trails behind the cat like a tail
            if (!S.torn) { S.torn = true; pop('RIPPED IT OFF', c.x, 0.6, c.z, 'good'); AU.unroll(); }
            S.path.push([mx, mz]); let cut = seg;
            while (cut > 0 && S.path.length > 2) { const a = S.path[0], b = S.path[1], L = d2(a[0], a[1], b[0], b[1]); if (L <= cut) { S.path.shift(); cut -= L; } else { const k = cut / L; a[0] = lerp(a[0], b[0], k); a[1] = lerp(a[1], b[1], k); cut = 0; } } }
          else { if (need > 0) { S.tp = Math.min(TP.max, S.tp + need); if (S.tp >= TP.max) { objDone('tp'); pop('EMPTY!', TP.x, 0.8, TP.z, 'good'); } } S.path.push([mx, mz]);
            for (const h of HUM) if (humanSees(h)) { say(h, ['He is TP-ing the apartment.', 'Is that... the toilet paper? Through the HALL?', 'Drop it. DROP IT.'], 'tpdrag', 12); break; } } } } }
    // a long strip of toilet paper gets rolled back up by whoever is free
    S.rerollT -= dt;
    if (S.tp > 1.8 && S.tp < TP.max && S.rerollT <= 0) for (const h of HUM) if (h.awake && !h.inBath && !busy(h) && d2(h.x, h.z, TP_PATH[3][0], TP_PATH[3][1]) < 4) {
      S.rerollT = 25; setPlan(h, 'reroll', [stepSay('Who did this. I KNOW who did this.'), stepGo(...P(3.6, -2.4)), stepPose('kneel', 3), stepDo(() => this.reroll(2.4))], 2); break; }
  },
  draw() {
    // holder and roll, then the strip along the floor
    const S = this.S; put('cyl', TP.x + 0.02, TP.y, TP.z, 0, 0, Math.PI / 2, 0.02, 0.16, 0.02, COLS.steel);
    if (S.tp < TP.max) put('cyl', TP.x + 0.07, TP.y, TP.z, 0, 0, Math.PI / 2, 0.11 * (1 - S.tp / TP.max * 0.6), 0.11, 0.11 * (1 - S.tp / TP.max * 0.6), C('#fbfaf6')); else put('cyl', TP.x + 0.07, TP.y, TP.z, 0, 0, Math.PI / 2, 0.045, 0.11, 0.045, C('#c79a62'));
    if (S.tp > 0 && !S.torn) box(TP.x + 0.1, TP.y / 2, TP.z, 0.004, TP.y, 0.1, C('#fbfaf6'));   // the sheet hanging to the floor
    const pl = this.pileAt(), W = C('#fbfaf6'), n = Math.min(16, Math.ceil(S.pile / 0.3));
    for (let i = 0; i < n; i++) { const a = i * 2.39996, r = 0.04 + 0.13 * ((i * 0.618) % 1), y = 0.025 + Math.floor(i / 5) * 0.04;   // loose loops heaped on the tiles
      put('sph', pl[0] + Math.sin(a) * r, y, pl[1] + Math.cos(a) * r, a, 0.3, 0, 0.17, 0.05, 0.12, W); }
    const pts = S.path.slice(); if (S.drag) pts.push([CAT.x + Math.sin(CAT.h) * 0.2, CAT.z + Math.cos(CAT.h) * 0.2]);
    for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], L = d2(a[0], a[1], b[0], b[1]); if (L < 0.01) continue;
      put('box', (a[0] + b[0]) / 2, 0.004 + (S.drag && i === pts.length - 1 ? 0.03 : 0), (a[1] + b[1]) / 2, Math.atan2(b[0] - a[0], b[1] - a[1]), 0, 0, 0.1, 0.004, L + 0.02, W); }
  },
  pileAt() { return [TP.x + 0.22, TP.z]; },
  // staff roll it back up: the strip comes in from its far end first, then the heap
  reroll(len) {
    const S = this.S; let left = len; S.drag = false;
    while (left > 0 && S.path.length > 1) { const a = S.path[S.path.length - 2], b = S.path[S.path.length - 1], L = d2(a[0], a[1], b[0], b[1]);
      if (L <= left) { S.path.pop(); left -= L; } else { const k = left / L; b[0] = lerp(b[0], a[0], k); b[1] = lerp(b[1], a[1], k); left = 0; } }
    if (S.path.length < 2) { S.path.length = 0; S.torn = false; }
    const fromPile = Math.min(S.pile, left); S.pile -= fromPile; left -= fromPile; S.tp = Math.max(0, S.tp - (len - left));
  },
  staffStatus(h) { return h.inBath ? (h.seat === 'shower' ? 'in the shower' : 'in the bathroom') : null; },
  status() { return 'DOOR TRAINING  Marcus ' + Math.min(2, this.S.gives[0]) + '/2  Dana ' + Math.min(2, this.S.gives[1]) + '/2  ·  ROLL ' + Math.round(this.S.tp / TP.max * 100) + '%'; }
});

// ===== 9. STAFF MEETINGS NEED A CHAIR =====
const DANA_LAPTOP = planned({ x: 1.7, z: 0.72 });
const L_WFH = story({
  id: 'wfh', chapter: 1, title: 'STAFF MEETINGS NEED A CHAIR', start: T(10, 0), end: T(11, 30), rate: 0.5,
  rule: 'Every meeting needs someone in charge. Sit where the camera can see you.',
  tips: ['Marcus works at the desk; Dana at the dining table. Both are on video calls.', 'Get between a laptop and its person, or onto their lap, and you are ON CAMERA.', 'WALK ON THE KEYBOARD to mute them. On a call, they will have to apologise for you.', 'Staff on a call cannot get up. Their patience still runs out, and the consequences wait for the break.'],
  failText: 'Nobody saw you. The meetings went smoothly. Unacceptable.', winText: 'You attended both meetings and were named employee of the month in one of them.',
  setup() {
    placeHuman(HUM[0], { spot: 'chair', kind: 'seat', pose: 'type' }); placeHuman(HUM[1], { spot: 'tblN', kind: 'seat', pose: 'type' });
    catReset(...P(3.2, 1.6), -Math.PI / 2); G.laptop = 'call';
    this.S = { cam: [0, 0], camAt: [0, 0], run: [0, 0], lastCam: [-99, -99], seen: [false, false], sorry: [false, false], owed: [false, false], mute: [false, false], gregT: 0, d2: 'call2' };
    // call windows [start, end] per person
    this.calls = [[[T(10, 0), T(10, 40)], [T(10, 50), T(11, 30)]], [[T(10, 3), T(10, 35)], [T(10, 45), T(11, 30)]]];
    this.obj = [{ id: 'seen', text: 'Appear on camera in both calls', n: 0, of: 2 }, { id: 'sorry', text: 'Get each of them to say "sorry, that\'s my cat"', n: 0, of: 2 }];
    this.extra = [{ id: 'mute', text: 'Mute Dana while she is presenting' }, { id: 'both10', text: 'Be on both calls within 10 seconds' }, { id: 'greg', text: "Get Greg to ask your name" }];
    narr("MANUAL: Two laptops, two meetings, no cat in either. Fix this.", null, 5);
  },
  onCall(h) { return this.calls[h.id].some(([a, b]) => G.clock >= a && G.clock < b); },
  presenting() { return G.clock >= T(10, 55) && G.clock < T(11, 10); },
  laptopOf(h) { return h.id ? { x: DANA_LAPTOP.x, z: DANA_LAPTOP.z, a: Math.PI, y: 0.85 } : { ...PO(5.5, 1.3), a: -Math.PI / 2, y: 0.9 }; },
  inCam(h) {
    const L = this.laptopOf(h), hy = CAT.y + 0.28, dx = CAT.x - L.x, dz = CAT.z - L.z, d = hyp(dx, dz);
    if (d > 2.0 || hy < 0.5 || hy > 1.8) return false; if (d < 0.12) return true;
    return Math.abs(angWrap(Math.atan2(dx, dz) - L.a)) < 0.8;
  },
  schedule(h) {
    const seat = h.id ? 'tblN' : 'chair';
    if (this.S.owed[h.id] && !this.onCall(h)) { this.S.owed[h.id] = false; humanSay(h, 'Okay. Break. Now you and I are going to have a talk.'); planTimeout(h); return; }
    setPlan(h, 'work', [stepSeat(seat, 'type'), stepUntil(() => this.S.owed[h.id] && !this.onCall(h), 'type', 20)]);
  },
  fetchOk(h) { return !this.onCall(h); },
  retaliate(h) { if (this.onCall(h)) { this.S.owed[h.id] = true; humanSay(h, '(muted) I will deal with you after this call.'); h.patience = 30; return true; } return false; },
  context() {
    const c = CAT;
    for (const h of HUM) { const L = this.laptopOf(h), on = h.id ? catOn('table') : catOn('desk'); if (on && catNear(L.x, L.z, 0.6)) return { mis: { label: 'WALK ON THE KEYBOARD', fn: () => this.keyboard(h) } }; }
    return null;
  },
  keyboard(h) {
    const S = this.S; catAct('knead', 0.9, 0.35, () => {
      AU.keys(); S.mute[h.id] = !S.mute[h.id]; pop(S.mute[h.id] ? 'MUTED' : 'UNMUTED', CAT.x, CAT.y + 0.6, CAT.z, 'cat');
      applyStim(h, 'tap', 1, { annoy: 7, press: 0, wake: 0 });
      if (this.onCall(h)) {
        if (h.id === 1 && this.presenting() && S.mute[1]) { extraDone('mute'); toast('MEETING CHAT', '"Dana you are on mute" "DANA" "we lost Dana" "is that a CAT"'); }
        if (!S.sorry[h.id]) { S.sorry[h.id] = true; objCount('sorry', S.sorry.filter(Boolean).length); }
        humanSay(h, h.id ? pick(['Sorry-- sorry, that\'s my cat.', 'I am so sorry, that is my cat. He is... helping.']) : pick(['Sorry, that\'s my cat.', 'No, Greg, that was the cat. Not me.']));
      } else humanSay(h, 'Off. The keyboard. Please.');
    });
  },
  tick(dt) {
    const S = this.S; G.laptop = 'call';
    for (const h of HUM) {
      h.onCallNow = this.onCall(h);
      if (h.onCallNow && this.inCam(h)) {
        S.cam[h.id] += dt; S.run[h.id] += dt;
        // both calls within 10 seconds: from the last moment on one camera to a proper appearance on the other
        if (S.run[h.id] > 1.2) { if (G.time - S.lastCam[1 - h.id] < 10) extraDone('both10'); S.lastCam[h.id] = G.time; }
        if (!S.seen[h.id] && S.cam[h.id] > 1.2) { S.seen[h.id] = true; S.camAt[h.id] = G.time; AU.cam(); pop('ON CAMERA', CAT.x, CAT.y + 0.7, CAT.z, 'good'); objCount('seen', S.seen.filter(Boolean).length);
          toast('MEETING CHAT', h.id ? '"wait is that your cat" "CAT TAX PAID" "can he present instead"' : '"cat!" "hi kitty" "Marcus your cat is in charge now"');
          }
        if (h.id === 0 && S.cam[0] > 6 && !S.gregAsked) { S.gregAsked = true; extraDone('greg'); toast('MEETING CHAT', 'GREG: wait. what is the cat\'s NAME'); later(1.2, () => humanSay(h, 'His name is Biscuit, Greg. Can we go back to the budget?')); }
      } else { S.run[h.id] = 0; if (S.cam[h.id] > 0 && !S.seen[h.id]) S.cam[h.id] = Math.max(0, S.cam[h.id] - dt); }
    }
  },
  draw() {
    // Dana's laptop on the round table, screen toward her
    const L = DANA_LAPTOP, scr = this.presenting() ? 'slides' : 'call2';
    box(L.x, 0.752, L.z, 0.34, 0.02, 0.24, C('#c9ced6')); put('box', L.x, 0.86, L.z + 0.12, 0, -0.25, 0, 0.34, 0.22, 0.016, C('#c9ced6'));
    TGT = SET.dynN; put('quad', L.x, 0.862, L.z + 0.103, Math.PI, 0.25, 0, 0.3, 0.2, 1, C('#ffffff', 0.8), ATLAS.rects[scr]); TGT = SET.dyn;
  },
  staffStatus(h) { return h.onCallNow ? (h.id && this.presenting() ? 'PRESENTING' : this.S.mute[h.id] ? 'on a call (muted)' : 'on a call') : null; },
  status() { return 'CAMERA  Marcus ' + (this.S.seen[0] ? 'YES' : 'no') + '  Dana ' + (this.S.seen[1] ? 'YES' : 'no'); }
});

// ===== 10. THE COUCH WAS ALWAYS YOURS =====
const COUCH_IDS = ['sofa', 'sofaBack', 'armW', 'armE'];
const L_COUCH = story({
  id: 'couch', chapter: 1, title: 'THE COUCH WAS ALWAYS YOURS', start: T(13, 0), end: T(14, 45), rate: 0.5, scene: { newCouch: true },
  rule: 'Furniture rules are drafts. You are the editor.',
  tips: ['The new couch came with a new rule: NO CAT ON THE COUCH. Get on it anyway. While they watch, their resolve wears down.', 'Each time they lift you off, the rule hardens a little. Charm softens it. A lap counts double.', 'The plastic wrap crinkles. They find this hilarious, which is guilt.', 'Once one of them lays down "the cat blanket", the rule is broken. Then take a proper nap on the couch.'],
  failText: 'The couch remains a cat-free zone. For now.', winText: 'The couch has a cat blanket on it. The blanket is beige, to match. The couch is yours.',
  setup() {
    placeHuman(HUM[0], { spot: 'sofaM', kind: 'seat', pose: 'tv' }); placeHuman(HUM[1], { ...PO(-3.2, 2.7), h: Math.PI, pose: 'sweep' });
    catReset(...P(-1.4, 2.2), -Math.PI / 2); G.tvOn = true;
    this.S = { blanket: false, crinkle: 0, nap: 0, seenT: [0, 0], cd: [0, 0], danaLifted: false, said: false };
    this.obj = [{ id: 'blanket', text: 'Sit on the couch until they give up and put a cat blanket on it' }, { id: 'nap', text: 'Nap on the couch for 15 seconds', n: 0, of: 15 }];
    this.extra = [{ id: 'crinkle', text: 'Crinkle the plastic 5 times' }, { id: 'iknow', text: '"We SAID no cat on the couch." "I know."' }, { id: 'nodana', text: 'Never get lifted off by Dana' }];
    narr('MANUAL: A new couch has arrived, and with it, a new rule. Rules are for staff.', null, 5);
  },
  schedule(h) {
    if (h.id === 0) { setPlan(h, 'tv', [stepSeat('sofaM', 'tv'), stepUntil(NEVER, 'tv')]); return; }
    if (G.clock < T(13, 12)) { setPlan(h, 'tidy', [stepGo(...P(-3.2, 2.7), { face: Math.PI }), stepUntil(() => G.clock >= T(13, 12), 'sweep')]); return; }
    setPlan(h, 'read', [stepSeat('sofaD', 'read'), stepDo(() => { h.carry = 'book'; }), stepUntil(NEVER, 'read')]);
  },
  demandFor(h, type, m) {
    if (this.S.blanket || !catOn(COUCH_IDS)) return genericDoorDemand(h, type, m);
    if (type === 'couch' || type.startsWith('meow') || type === 'sitOn' || type === 'purr') return { id: 'couch', train: 'couch', will: h.id ? 120 : 95, comply: hh => this.surrender(hh) };
    return null;
  },
  surrender(h) {
    const S = this.S; if (S.blanket) return; S.blanket = true; objDone('blanket'); pop('CAT BLANKET!', P(-3.5, 3.6)[0], 1.2, P(-3.5, 3.6)[1], 'good');
    setPlan(h, 'blanket', [stepSay(pick(['Fine. FINE. This is the cat blanket. It is the ONLY place.', 'Okay. You win. Here. Your blanket. On the couch.'])), stepPose('reach', 1.2), stepDo(() => { S.blanketDown = true; })].concat(h.seat ? [] : [stepSeat('sofaD', 'read')]), 3);
    const o = partner(h); later(2.6, () => humanSay(o, o.id ? 'Unbelievable.' : 'Wow. Okay. Caved in a day.'));
  },
  lift(h) {
    const S = this.S; S.cd[h.id] = 9; if (h.id === 1) S.danaLifted = true;
    if (h.demand) h.demand.will = Math.min(h.demand.max, h.demand.will + 10);
    planCarryCat(h, { ...PO(-3.3 + rr(-0.32, 0.32), 2.55) }, { sayGo: pick(['No cat on the couch.', 'Nope. Off.', 'We talked about this. Floor.']), sayHold: 'The couch is for people.', reach: 1.4, indignity: 3,
      onDown: () => narr('MANUAL: Lifted off. The rule hardened a little. Get back up. Charm helps.', 'lifted') });
  },
  context() {
    const S = this.S;
    const loaf = catOn(COUCH_IDS) && !catSitting() ? { label: 'LOAF ON THE COUCH', fn: () => catSit('loaf', null) } : null;
    if (catOn(COUCH_IDS) && S.crinkle < 99) return { charm: loaf, mis: { label: 'CRINKLE THE PLASTIC', fn: () => catAct('knead', 0.8, 0.3, () => { AU.crinkle(); S.crinkle++; pop('crinkle', CAT.x, CAT.y + 0.5, CAT.z, 'cat'); if (S.crinkle >= 5) extraDone('crinkle');
      for (const h of HUM) if (humanSees(h)) { h.guilt = Math.min(100, h.guilt + 9); say(h, ['Ha. Okay, that is adorable.', 'Stop. That is too cute. Stop it.', 'He LIKES the plastic.'], 'crinkle', 7); if (!S.blanket) pressure(h, 10, 'couch'); } }) } };
    return null;
  },
  tick(dt) {
    const S = this.S, on = catOn(COUCH_IDS);
    for (const h of HUM) {
      S.cd[h.id] -= dt;
      if (!S.blanket && on && humanSees(h)) {
        const lap = CAT.sit && CAT.sit.kind === 'lap' && CAT.sit.ref === h;
        pressure(h, (lap ? 9 : 4.5) * dt, 'couch'); S.seenT[h.id] += dt;
        if (S.seenT[h.id] > (lap ? 3.5 : 1.6) && S.cd[h.id] <= 0 && !busy(h) && h.guilt < 50 && CAT.mode !== 'held') { S.seenT[h.id] = 0; this.lift(h); }
      } else S.seenT[h.id] = 0;
    }
    if (on && catSitting(['loaf', 'lap', 'box', 'bed'])) { S.nap += dt; objCount('nap', Math.floor(S.nap)); } else if (!G.canFinish) S.nap = 0;
    if (S.blanket && CAT.sit && CAT.sit.kind === 'lap' && humanSees(partner(CAT.sit.ref)) && !S.iknow) { S.iknow = true; const a = partner(CAT.sit.ref); humanSay(a, 'We SAID no cat on the couch.'); later(1.6, () => { humanSay(CAT.sit && CAT.sit.ref || HUM[0], 'I know.'); extraDone('iknow'); }); }
  },
  finishExtras() { if (!this.S.danaLifted) extraDone('nodana'); },
  draw() {
    pushPlan();
    if (!this.S.blanketDown) { TGT = SET.glass; box(-3.5, 0.47, 3.62, 2.24, 0.02, 0.78, C('#e8f4f8')); box(-3.5, 0.66, 4.2, 2.54, 0.52, 0.4, C('#e8f4f8')); TGT = SET.dyn; }   // plastic wrap
    else { put('box', -3.55, 0.465, 3.6, 0.05, 0, 0, 0.9, 0.025, 0.72, C('#8fb39a'), [5, 0, 0, 0]); }   // the cat blanket
    popXf();
  },
  status() { return this.S.blanket ? 'THE RULE IS BROKEN' : 'NO CAT ON THE COUCH (in force)'; }
});

// ===== 11. THE DISC =====
const L_DISC = story({
  id: 'disc', chapter: 1, title: 'THE DISC', start: T(11, 0), end: T(12, 30), rate: 0.5,
  rule: 'The Disc is not a pet. The Disc is staff. Staff can be trained.',
  tips: ['The robot vacuum sweeps the floor on its own. If it bumps you, you will jump. Everyone will see.', 'SWAT THE DISC to turn it the way you are facing. Steer it into things: the plant, the water bowl, the box, the socks.', 'When it comes near, RIDE THE DISC. Hold still and it carries you.', 'It gets stuck under the couch, the red armchair, the coffee table and the bed. Staff will have to fish it out.'],
  failText: 'The Disc remains untrained. It hums. It mocks you.', winText: 'The Disc now answers to you. Dana has the video. It has nine million views.',
  setup() {
    placeHuman(HUM[0], { spot: 'sink', pose: 'reach' }); placeHuman(HUM[1], { spot: 'sofaD', kind: 'seat', pose: 'phone', carry: 'phone' });
    catReset(...P(-1.6, 1.2), Math.PI / 2);
    [G.boxAt.x, G.boxAt.z] = P(-0.3, 1.3);
    this.D = { ...PO(-3.3, 0.25), h: Math.PI * 0.6, run: false, stuck: 0, stuckT: 0, bumpCd: 0, spookCd: 0, turn: 0 };
    this.bumps = [
      ...TIPS.map(t => ({ id: t.id, name: t.kind === 'lamp' ? 'THE LAMP' : 'THE ' + t.kind.toUpperCase(), x: tipPos(t)[0], z: tipPos(t)[1], r: t.kind === 'lamp' ? 0.45 : 0.62, hit: () => { if (tipOver(t)) { t.t = 3; return true; } } })),
      { id: 'water', name: 'THE WATER BOWL', x: BOWL.water.x, z: BOWL.water.z, r: 0.3, hit: () => { this.S.spill = true; AU.splash(); return true; } },
      { id: 'box', name: 'THE BOX', x: G.boxAt.x, z: G.boxAt.z, r: 0.42, hit: () => { G.boxAt.x += Math.sin(this.D.h) * 0.5; G.boxAt.z += Math.cos(this.D.h) * 0.5; AU.thud(G.boxAt.x, G.boxAt.z, 0.5); return true; } },
      { id: 'socks', name: 'THE SOCKS', ...PO(-1.9, 0.4), r: 0.32, hit: () => { this.S.socks = true; return true; } },
      { id: 'slippers', name: 'THE SLIPPERS', ...PO(-4.3, 2.85), r: 0.32, hit: () => { this.S.slip = true; return true; } },
      { id: 'basket', name: 'THE LAUNDRY', ...PO(-5.36, -1.3), r: 0.62, hit: () => { this.S.laundry = true; AU.thud(...P(-5.36, -1.3), 0.6); return true; } }
    ];
    this.S = { knocked: 0, ride: 0, swats: 0, seenSwats: 0, filmT: 0, hit: {} };
    // where it fits underneath, and gets stuck: which sides a person can reach it from, and whether it then gets carried out
    this.under = [{ f: 'sofa', name: 'the couch', sides: ['z0'] }, { f: 'armchair', name: 'the armchair', sides: ['x0'], stick: 0.35, inset: 0.02 }, { f: 'ctable', name: 'the coffee table', sides: ['z0', 'x0', 'z1', 'x1'], stick: 0.5, inset: 0.05 }, { f: 'bed', name: 'the bed', sides: ['x0', 'x1', 'z1'], carry: true }];
    this.obj = [{ id: 'knock', text: 'Make the Disc knock over 3 things', n: 0, of: 3 }, { id: 'ride', text: 'Ride the Disc for 10 seconds', n: 0, of: 10 }];
    this.extra = [{ id: 'stuck', text: 'Get it stuck under the furniture' }, { id: 'name', text: 'Get the staff to name it' }, { id: 'film', text: 'Get filmed riding it' }];
    this.events = [[T(11, 2), function () { this.D.run = true; humanSay(HUM[0], 'Okay, Disc. Do your thing.'); narr('MANUAL: The Disc is awake. Observe it. Then dominate it.', null, 5); }]];
  },
  schedule(h) {
    if (h.id === 0) { if (G.clock < T(11, 30)) setPlan(h, 'dishes', [stepSpot('sink'), stepUntil(() => G.clock >= T(11, 30), 'reach')]); else setPlan(h, 'laundry', [stepSeat('sofaM', 'read'), stepUntil(NEVER, 'read')]); return; }
    setPlan(h, 'phone', [stepSeat('sofaD', 'phone'), stepDo(() => { h.carry = 'phone'; }), stepUntil(NEVER, 'phone')]);
  },
  blocked(x, z) {
    const r = 0.18; if (x < APT.x0 + r || x > APT.x1 - r || z < APT.z0 + r || z > APT.z1 - r) return true;
    for (const w of WALLS) if (inBox(w, x, z, r)) return true;
    for (const k in DOORS) { const d = DOORS[k]; if (doorBlocks(d) && x > d.x0 - r && x < d.x1 + r && Math.abs(z - d.z) < r + 0.06) return true; }
    for (const f of FURN) if (f.base < 0.1 && f.id !== 'sofa' && f.id !== 'armchair' && f.id !== 'ctable' && inBox(f, x, z, r)) return true;   // it fits under the couch, the armchair, the coffee table and the bed (and gets stuck there)
    for (const h of HUM) if (!h.seat && !h.lying && d2(h.x, h.z, x, z) < 0.32) return true;
    return false;
  },
  context() {
    const D = this.D, c = CAT; if (c.y > 0.15 || CAT.sit && this.S.riding) return null;
    if (d2(c.x, c.z, D.x, D.z) < 0.62) return {
      mis: { label: 'SWAT THE DISC', fn: () => { c.h = angTo(c.x, c.z, D.x, D.z); catAct('swipe', 0.4, 0.15, () => { D.h = c.h + rr(-0.15, 0.15); D.turn = 0; this.S.swats++; AU.tink(D.x, D.z); for (const h of HUM) if (humanSees(h)) { this.S.seenSwats++; if (this.S.seenSwats >= 3 && !this.S.named) { this.S.named = true; extraDone('name'); humanSay(h, h.id ? 'Leave Mr. Disc alone!' : 'Hey! Be nice to Mr. Disc.'); later(1.6, () => humanSay(partner(h), 'We are calling it Mr. Disc now?')); } break; } }); } },
      charm: { label: 'RIDE THE DISC', fn: () => { catSit('loaf', null, D.x, D.z, 0.1, D.h); this.S.riding = true; AU.purr(1); pop('RIDING', D.x, 0.6, D.z, 'good'); } }
    };
    return null;
  },
  tick(dt) {
    const D = this.D, S = this.S, c = CAT; D.bumpCd -= dt; D.spookCd -= dt;
    if (S.riding && !(c.mode === 'sit' && c.sit.kind === 'loaf')) S.riding = false;
    AU.humSet(D.run && !D.stuck, D.x, D.z);
    if (D.run && !D.stuck) {
      const sp = 0.42, nx = D.x + Math.sin(D.h) * sp * dt, nz = D.z + Math.cos(D.h) * sp * dt;
      if (this.blocked(nx, nz)) { D.h += (Math.PI * 0.5 + rnd() * Math.PI * 0.7) * (rnd() < 0.5 ? 1 : -1); if (D.bumpCd <= 0) { AU.thud(D.x, D.z, 0.25); D.bumpCd = 0.5; } }
      else { D.x = nx; D.z = nz; }
      D.free = (D.free || 0) - dt; D.turn += dt; if (D.free <= 0 && D.turn > 6 + rnd() * 4) { D.turn = 0; D.h += rr(-1.2, 1.2); }   // wander so it covers the room (not straight after a rescue)
      // under the couch it gets stuck
      const u = D.free <= 0 && this.under.find(u => inBox(FBY[u.f], D.x, D.z, -(u.inset ?? 0.1)));
      if (u) { D.stuckT += dt; if (D.stuckT > (u.stick || 1.8)) { D.stuck = true; D.stuckIn = u; AU.beep(); pop('STUCK UNDER ' + u.name.toUpperCase(), D.x, 0.5, D.z, 'cat'); extraDone('stuck'); this.fishOut(); } } else D.stuckT = 0;
      for (const b of this.bumps) if (!S.hit[b.id] && d2(D.x, D.z, b.x, b.z) < b.r) { if (b.hit()) { S.hit[b.id] = true; S.knocked++; objCount('knock', S.knocked); pop('THE DISC GOT ' + b.name + '!', b.x, 0.8, b.z, 'good'); for (const h of HUM) if (h.awake && humanHears(h, b.x, b.z) > 0.4) say(h, ['The Disc! No!', 'Who programmed this thing?', 'Did the Disc just-- okay.'], 'discbump', 4); } D.h += Math.PI * 0.7; }
      // bumping the cat makes it jump
      if (!S.riding && c.y < 0.12 && c.mode !== 'act' && D.spookCd <= 0 && d2(c.x, c.z, D.x, D.z) < 0.34) { D.spookCd = 6; D.h += Math.PI; if (c.sit) catRelease(); catAct('spooked', 0.8, 0.1); indignity(6); pop('SPOOKED', c.x, c.y + 0.6, c.z, 'bad'); narr('MANUAL: The Disc has asserted dominance. Groom immediately and pretend that did not happen.', 'spook');
        for (const h of HUM) if (humanSees(h)) { say(h, ['Ha! He jumped!', 'Did the robot scare you?'], 'spooksee', 8); break; } }
    }
    if (D.carried) { const h = D.carried, k = 0.36 * ((h.look && h.look.s) || 1); D.x = h.x + Math.sin(h.h) * k; D.z = h.z + Math.cos(h.h) * k; D.y = 1.03 * ((h.look && h.look.s) || 1); D.h = h.h; if (h.carry !== 'disc') { D.carried = null; D.y = 0; } }
    if (D.stuck) { D.fishT = (D.fishT || 0) + dt; if (D.fishT > 8 && !HUM.some(h => h.planName === 'fish')) this.fishOut(); }   // a rescue that got interrupted is picked up again
    if (S.riding) { c.x = D.x; c.z = D.z; c.y = 0.1; c.h = D.h; S.ride += dt; objCount('ride', Math.floor(S.ride)); const d = HUM[1]; if (humanSees(d)) { S.filmT += dt; if (S.filmT > 3 && !S.filmed) { S.filmed = true; extraDone('film'); humanSay(d, 'Oh, WOW. This is going on the internet.'); d.carry = 'phone'; d.pose = 'phone'; } } }
    else if (!G.canFinish) S.ride = 0;
  },
  fishOut() {   // kneel at the open side nearest to where it is stuck, slide it out smoothly; from under the bed, carry it out to the living room
    const D = this.D, u = D.stuckIn || this.under[0], f = FBY[u.f], h = HUM.find(h => h.awake && !busy(h)) || HUM[0];
    const sideOf = sd => { const n = { x0: [-1, 0], x1: [1, 0], z0: [0, -1], z1: [0, 1] }[sd], ox = n[0] ? (n[0] < 0 ? f.x0 : f.x1) + n[0] * 0.3 : clamp(D.x, f.x0 + 0.3, f.x1 - 0.3), oz = n[1] ? (n[1] < 0 ? f.z0 : f.z1) + n[1] * 0.3 : clamp(D.z, f.z0 + 0.3, f.z1 - 0.3);
      return { ox, oz, kx: ox + n[0] * 0.45, kz: oz + n[1] * 0.45, d: d2(D.x, D.z, ox, oz), ok: navFree(ox + n[0] * 0.45, oz + n[1] * 0.45) }; };
    const all = u.sides.map(sideOf), sides = all.filter(o => o.ok), o = (sides.length ? sides : all).sort((a, b) => a.d - b.d)[0];
    D.fishT = 0; let from = null; const outH = Math.atan2(o.ox - D.x, o.oz - D.z);
    if (this.S.riding && CAT.sit) { catRelease(); this.S.riding = false; }
    const steps = [stepSay(pick(['The Disc is stuck under ' + u.name + ' again.', 'Hang on, Disc. I am coming.'])), stepGo(...navNearestFree(o.kx, o.kz)), { k: 'faceTo', x: o.ox * 2 - o.kx, z: o.oz * 2 - o.kz }, stepPose('kneel', 0.6),
      stepUntil((hh, t) => { from = from || [D.x, D.z]; const k = Math.min(1, t / 1.6), e = k * k * (3 - 2 * k); D.x = lerp(from[0], o.ox, e); D.z = lerp(from[1], o.oz, e); D.h = outH; return k >= 1; }, 'kneel')];
    if (u.carry) {
      const drop = navNearestFree(...P(-1.2, 0.8));
      steps.push(stepDo(() => { h.carry = 'disc'; D.carried = h; humanSay(h, 'Out. You do not live under the bed.'); }), stepGo(drop[0], drop[1]), stepPose('kneel', 0.5),
        stepDo(() => { h.carry = null; D.carried = null; D.y = 0; D.x = h.x + Math.sin(h.h) * 0.45; D.z = h.z + Math.cos(h.h) * 0.45; if (this.blocked(D.x, D.z)) { D.x = h.x; D.z = h.z; } D.stuck = false; D.stuckT = 0; D.h = h.h; D.free = 4; D.turn = 0; humanSay(h, 'Living room only, Disc. LIVING ROOM.'); }));
    } else steps.push(stepDo(() => { D.stuck = false; D.stuckT = 0; D.h = outH; D.free = 4; D.turn = 0; humanSay(h, 'There you go, buddy.'); }));
    setPlan(h, 'fish', steps, 2);
  },
  draw() {
    const D = this.D, S = this.S;
    const dy = D.y || 0;
    put('cyl', D.x, dy + 0.045, D.z, D.h, 0, 0, 0.36, 0.08, 0.36, C('#2a2c33')); put('cyl', D.x, dy + 0.088, D.z, D.h, 0, 0, 0.3, 0.008, 0.3, C('#4a4e58'));
    sph(D.x + Math.sin(D.h) * 0.12, dy + 0.092, D.z + Math.cos(D.h) * 0.12, 0.018, C(D.stuck ? '#e04040' : D.run ? '#40d0ff' : '#606060', 1));
    put('cyl', P(-3.3, 0.05)[0], 0.02, P(-3.3, 0.05)[1], 0, 0, 0, 0.36, 0.04, 0.2, C('#3a3c44'));   // dock
    pushPlan();
    if (!S.hit.socks) { put('sph', -1.9, 0.03, 0.4, 0.4, 0, 0, 0.16, 0.05, 0.07, C('#f6f1e6')); put('sph', -1.82, 0.03, 0.46, -0.6, 0, 0, 0.16, 0.05, 0.07, C('#e2607f')); }
    else { put('sph', -1.4, 0.03, 0.9, 0.4, 0, 0, 0.16, 0.05, 0.07, C('#f6f1e6')); put('sph', -2.3, 0.03, 0.1, -0.6, 0, 0, 0.16, 0.05, 0.07, C('#e2607f')); }
    const sx = S.hit.slippers ? 0.6 : 0; put('box', -4.42 + sx, 0.03, 2.85, 0.2, 0, 0, 0.1, 0.05, 0.24, C('#7f9ac4')); put('box', -4.2 + sx * 1.5, 0.03, 2.85 + sx, -0.3, 0, 0, 0.1, 0.05, 0.24, C('#7f9ac4'));
    if (S.spill) put('cyl', -1.0, 0.004, -2.35, 0, 0, 0, 0.7, 0.006, 0.5, C('#9fd0f0'));
    if (S.laundry) { put('sph', -5.0, 0.04, -1.0, 0.5, 0, 0, 0.4, 0.07, 0.25, C('#e9eef5')); put('sph', -4.7, 0.03, -1.3, 0.2, 0, 0, 0.25, 0.05, 0.2, C('#7f9ac4')); }
    popXf();
  },
  status() { return 'KNOCKED ' + this.S.knocked + '  ·  RIDE ' + Math.floor(this.S.ride) + ' s'; }
});

// ===== 12. THE CARRIER =====
const HIDES = planned([
  { id: 'bed', name: 'UNDER THE BED', ex: -4.0, ez: -2.1, ey: 0, hx: -4.0, hz: -2.8, cover: 1, low: true, look: [-4.0, -1.8] },
  { id: 'basket', name: 'IN THE LAUNDRY', ex: -5.36, ez: -1.3, ey: 0.44, hx: -5.36, hz: -1.3, cover: 1, low: true, look: [-4.8, -1.3] },
  { id: 'tub', name: 'IN THE BATHTUB', ex: 4.7, ez: -4.07, ey: 0.56, hx: 4.7, hz: -4.07, cover: 1, low: true, look: [4.7, -3.35] },
  { id: 'cab', name: 'IN THE CABINET', ex: -5.28, ez: 2.68, ey: 0, hx: -5.72, hz: 2.68, cover: 1, low: true, look: [-4.75, 2.68] },
  { id: 'chair', name: 'BEHIND THE ARMCHAIR', ex: -1.3, ez: 2.2, ey: 0, hx: -1.36, hz: 1.92, cover: 1, low: true, look: [-0.75, 1.92] },
  { id: 'desk', name: 'UNDER THE DESK', ex: 4.98, ez: 1.86, ey: 0, hx: 5.55, hz: 1.86, cover: 1, low: true, look: [4.42, 1.86] },
  { id: 'fridge', name: 'ON THE FRIDGE', ex: 2.74, ez: -4.09, ey: 1.82, open: true, cover: 0.75, look: [2.74, -3.2] },
  { id: 'tree', name: 'ON THE CAT TREE', ex: -1.05, ez: 4.02, ey: 1.26, open: true, cover: 0.35, look: [-1.05, 3.2] },
  { id: 'box', name: 'IN THE BOX', ex: 0, ez: 0, ey: 0, open: true, cover: 0.55, look: [0, 0], box: true }
]);
const CARRIER = planned({ x: -0.6, z: 1.7 });
const L_VET = story({
  id: 'vet', chapter: 1, title: 'THE CARRIER', start: T(8, 0), end: T(8, 55), rate: 0.3,
  rule: 'The carrier is a myth. Do not be found inside the myth.',
  tips: ['The vet appointment is at 9:15. If you are still free at 8:55, they are late and they reschedule.', 'HIDE under the bed or the desk, in the laundry, the bathtub or the cabinet, or behind the armchair. Listen: they tell each other where they are going to look next.', 'Move after they have checked a spot, or better, hide in the spot they just checked: they will not look there again for a while. The fridge top is high: they have to go and fetch the step stool to reach you. Jump down while they do.', 'If you are grabbed, press JUMP over and over to squirm free. Do not go to the treat bag.'],
  failText: 'Shut in the carrier. This lesson did not happen. We do not speak of what happened next.', winText: 'They were late. They rescheduled for Thursday. You have two days to prepare.',
  tod(c) { return todMix('dawn', 'day', clamp((c - T(8, 0)) / 20, 0, 1)); },
  setup() {
    placeHuman(HUM[0], { x: CARRIER.x + 0.6, z: CARRIER.z - 0.3, h: -Math.PI / 2, pose: 'hold' }); placeHuman(HUM[1], { spot: 'coffee', pose: 'sip' });
    catReset(...P(-3.4, -1.6), Math.PI); DOORS.bed.open = DOORS.bed.tgt = 1; DOORS.bath.open = DOORS.bath.tgt = 1;
    [G.boxAt.x, G.boxAt.z] = P(-2.4, -1.4);   // the box is in the bedroom today
    this.S = { hid: null, used: {}, nUsed: 0, see: [0, 0], checks: {}, left: {}, sameN: 0, lureT: 22, luring: false, baited: false, caught: 0, inCarrier: false, unhideT: 0, target: [null, null] };
    this.obj = [{ id: 'free', text: 'Still free at 8:55' }, { id: 'spots', text: 'Hide in 3 different places', n: 0, of: 3 }];
    this.extra = [{ id: 'bait', text: 'Never come to the treat bag' }, { id: 'same', text: 'Hide where they just looked' }, { id: 'fridge', text: 'Be found at the end on top of the fridge' }];
    narr('MANUAL: The carrier is out. You know what this means. Hide, before they stop pretending.', null, 5);
    this.events = [[T(8, 3), function () { humanSay(HUM[1], 'Okay. Where is he.'); later(1.6, () => humanSay(HUM[0], 'I will take the bedroom. You take the kitchen.')); }]];
    later(1.2, () => humanSay(HUM[0], 'Okay. Biscuit? Buddy? Nothing is happening. Just a normal day.'));
  },
  wriggleNeed() { return this.S.caught > 1 ? 8 : 5; },
  hideOf(c) { const S = this.S; if (S.hid) return S.hid; for (const s of HIDES) if (s.open) { if (s.box ? CAT.sit && CAT.sit.kind === 'box' : CAT.mode === 'sit' && Math.abs(CAT.y - s.ey) < 0.1 && catNear(s.ex, s.ez, 0.6)) return s; } return null; },
  hiddenFrom(h) { const s = this.S.hid; return !!s && !(h.checking === s.id); },
  context() {
    const c = CAT, S = this.S;
    if (S.hid) return { mis: { label: 'COME OUT', fn: () => this.unhide() }, charm: { label: 'KEEP STILL', fn: () => { } } };
    for (const s of HIDES) if (!s.open && catNear(s.ex, s.ez, 0.7) && Math.abs(c.y - s.ey) < 0.15) return { charm: { label: 'HIDE ' + s.name, fn: () => this.hide(s) } };
    for (const s of HIDES) if (s.open && !s.box && catNear(s.ex, s.ez, 0.7) && Math.abs(c.y - s.ey) < 0.15 && !catSitting()) return { charm: { label: 'LIE LOW ' + s.name, fn: () => { catSit('loaf', null); this.used(s); } } };
    return null;
  },
  used(s) { const S = this.S; if (!S.used[s.id]) { S.used[s.id] = true; S.nUsed++; objCount('spots', S.nUsed); } },
  hide(s) { const S = this.S; S.hid = s; this.used(s); if (S.checks[s.id] !== undefined && G.time - S.checks[s.id] < 25) { extraDone('same'); pop('THEY ALREADY LOOKED HERE', s.hx, 1.0, s.hz, 'good'); } CAT.mode = 'hidden'; CAT.hideAt = { x: s.ex, z: s.ez, y: s.ey }; CAT.x = s.hx; CAT.z = s.hz; CAT.y = s.ey > 0.1 ? s.ey - 0.25 : 0; AU.pat(); pop('hidden', s.hx, 0.6, s.hz, 'cat'); },
  unhide() { const S = this.S, s = S.hid; if (!s) return; S.hid = null; S.left[s.id] = G.time; CAT.mode = 'free'; CAT.hideAt = null; CAT.x = s.ex; CAT.z = s.ez; CAT.y = s.ey; CAT.vy = 0; CAT.sit = null; },
  // the staff search: each picks the next spot nobody checked lately and says it out loud
  schedule(h) {
    const S = this.S; if (S.inCarrier) return;
    if (h.id === 1 && S.lureT <= 0) { S.lureT = 32; setPlan(h, 'lure', [stepGo(...P(0.6, 0.9)), stepSay('Pspspsps. Biscuit. TREATS.'), stepDo(() => { S.luring = h; }), stepUntil((hh, t) => t > 6, 'hold'), stepDo(() => { S.luring = false; })], 1); return; }
    const now = G.time, o = partner(h), pool = HIDES.filter(s => !(s.box) && (S.checks[s.id] === undefined || now - S.checks[s.id] > 22) && S.target[o.id] !== s.id);
    const s = (pool.length ? pick(pool) : pick(HIDES.filter(s => !s.box)));
    S.target[h.id] = s.id; const low = s.low;
    const steps = [];
    if (S.checks[s.id] !== undefined && now - S.checks[s.id] < 40 && rnd() < 0.6) steps.push(stepSay('Check ' + s.name.toLowerCase().replace('in the', 'the').replace('on the', 'the') + '?'), stepDo(() => later(1.4, () => humanSay(o, 'I JUST checked ' + s.name.toLowerCase().replace('in the ', 'the ').replace('on the ', 'the ').replace('under the ', 'under the ') + '.'))));
    else steps.push(stepSay(pick(['Biscuit?', 'Bis-cuit.', 'Where are you, buddy?', 'Is he ' + s.name.toLowerCase() + '?'])));
    steps.push(stepGo(s.look[0], s.look[1]), { k: 'faceTo', x: s.ex, z: s.ez }, stepDo(() => { h.checking = s.id; }), stepPose(low ? 'crouch' : 'reachHi', 1.8),
      stepDo(() => { h.checking = null; S.checks[s.id] = G.time; S.target[h.id] = null; if (S.left[s.id] && G.time - S.left[s.id] < 14) { S.left[s.id] = 0; pop('JUST MISSED YOU', s.ex, 1.4, s.ez, 'good'); }
        if (S.hid === s || this.hideOf() === s) this.spotted(h, s); }));
    if (s.box) steps.length = 0;
    setPlan(h, 'search', steps.length ? steps : [stepWait(1)]);
  },
  spotted(h, s) {
    const S = this.S; humanSay(h, pick(['FOUND HIM.', 'THERE you are.', 'Gotcha.']));
    if (S.hid) { const k = S.hid; this.unhide(); { const p = catSpotBy(h, 0.4); CAT.x = p.x; CAT.z = p.z; } CAT.y = 0; }
    if (CAT.y > 1.3) humanSay(h, 'Get DOWN from there.');   /* up high: the grab plan fetches the step stool first */
    this.grab(h);
  },
  grab(h) {
    const S = this.S; S.caught++; partner(h).checking = null;
    planCarryCat(h, CARRIER, { reach: 1.5, speed: 1.5, indignity: 6, sayHold: pick(['Okay. Okay. In we go.', 'It is just a car ride. A short one.']), onMiss: () => humanSay(h, 'He is FAST.'),
      onDown: () => { S.inCarrier = true; CAT.mode = 'hidden'; CAT.x = CARRIER.x; CAT.z = CARRIER.z; AU.doorShut(); humanSay(h, 'In. Okay. We are going.'); later(1.5, () => finishLesson(false, 'carrier')); } });
    narr('MANUAL: You have been grabbed. Press JUMP over and over to squirm free.', 'grabbed');
  },
  onEscape(h) { humanSay(h, pick(['He went LIQUID.', 'OW. He is out. He is OUT.'])); h.patience -= 10; },
  inputHook(IN) {
    const S = this.S, d = S.luring; if (!d || S.hid || CAT.mode !== 'free') return;
    const a = angWrap(angTo(CAT.x, CAT.z, d.x, d.z) - CAT.h), a0 = a, dist = d2(CAT.x, CAT.z, d.x, d.z); if (dist > 7 || !losClear(CAT.x, CAT.z, d.x, d.z)) return;
    if (IN.dir && IN.dir.w !== undefined) { const b = angTo(CAT.x, CAT.z, d.x, d.z); IN.dir = { w: IN.dir.w + clamp(angWrap(b - IN.dir.w), -1, 1) * 0.9, m: Math.min(1, IN.dir.m + 0.4) }; IN.thr = IN.dir.m; }
    else if (IN.dir) { const a = clamp(IN.dir.a - clamp(a0, -1, 1) * 0.9, -Math.PI, Math.PI); IN.dir = { a, m: Math.min(1, IN.dir.m + 0.4) }; IN.thr = IN.dir.m; }
    else { IN.steer = clamp(IN.steer - clamp(a, -1, 1) * 0.6, -1, 1); IN.thr = clamp(IN.thr + 0.55, -1, 1); }
    narr('MANUAL: The treat bag. Your legs are walking toward it. Push the other way.', 'lure');
  },
  tick(dt) {
    const S = this.S, c = CAT; if (S.inCarrier) return;
    S.lureT -= dt;
    if (S.hid && G.stats.meows > (S.meows || 0)) for (const h of HUM) if (humanHears(h, c.x, c.z) > 0.4 && d2(h.x, h.z, c.x, c.z) < 9 && !busy(h)) { S.target[h.id] = null; say(h, 'Did you hear that? ' + S.hid.name + '!', 'heard', 3); const s = S.hid; setPlan(h, 'search', [stepGo(s.look[0], s.look[1], { sp: 1.9 }), { k: 'faceTo', x: s.ex, z: s.ez }, stepDo(() => { h.checking = s.id; }), stepPose('crouch', 1.4), stepDo(() => { h.checking = null; S.checks[s.id] = G.time; if (S.hid === s) this.spotted(h, s); })]); }
    S.meows = G.stats.meows;
    // leave a hiding place by pushing the stick
    if (S.hid) { if (Math.abs(IN.thr) > 0.5 || Math.abs(IN.steer) > 0.6) { S.unhideT += dt; if (S.unhideT > 0.3) this.unhide(); } else S.unhideT = 0; }
    if (S.luring && !S.hid && d2(c.x, c.z, S.luring.x, S.luring.z) < 1.6 && c.mode === 'free' && c.y < 0.5) { const d = S.luring; S.luring = false; S.baited = true; humanSay(d, 'GOT you. Treats are a lie.'); this.grab(d); }
    // seeing the cat out in the open fills a meter; a cover spot slows it
    if (!S.hid && c.mode !== 'held' && c.mode !== 'hidden') for (const h of HUM) {
      if (busy(h) || !humanSees(h)) { S.see[h.id] = Math.max(0, S.see[h.id] - dt * 0.6); continue; }
      const s = this.hideOf(), cover = s ? s.cover : 0, d = d2(h.x, h.z, c.x, c.z);
      if (G.clock < T(8, 3)) continue;   // a head start while they pretend nothing is happening
      S.see[h.id] += dt * (1 - cover) * (d < 3 ? 0.55 : d < 6 ? 0.32 : 0.15);
      if (S.see[h.id] >= 1) { S.see[h.id] = 0; if (c.y > 1.3 && say(h, ['I see you up there.', 'He is on the FRIDGE.', 'Come down, buddy. Please.'], 'high', 8)) h.patience -= 4; this.spotted(h, s); }
    }
  },
  onDeadline() { if (this.S.inCarrier) return finishLesson(false, 'carrier'); objDone('free'); if (catOn('fridge')) extraDone('fridge'); humanSay(HUM[1], 'We are late. I am calling them.'); finishLesson(allDone(), 'time'); },
  finishExtras() { if (!this.S.baited) extraDone('bait'); },
  draw() {
    const S = this.S; pushXf(CARRIER.x, 0, CARRIER.z, 0.4, 0, 0, 1);
    box(0, 0.2, 0, 0.42, 0.36, 0.6, C('#7f93ab')); box(0, 0.39, 0, 0.44, 0.04, 0.62, C('#5d6f87')); box(0, 0.42, 0, 0.06, 0.06, 0.3, C('#3a3c44'));
    if (S.inCarrier) box(0, 0.2, 0.305, 0.36, 0.3, 0.01, C('#c9ced6')); else put('box', 0.2, 0.2, 0.36, -1.2, 0, 0, 0.36, 0.3, 0.01, C('#c9ced6'));
    popXf();
    if (S.hid) { const s = S.hid, t = G.time, blink = Math.sin(t * 1.3) > 0.97 ? 0.1 : 1, px = s.id === 'bed' ? s.hx : s.hx, pz = s.id === 'bed' ? P(-4.0, -2.38)[1] : s.hz + 0.05, py = s.id === 'bed' ? 0.07 : s.ey + 0.04;   // two eyes peeking out
      for (const sd of [-1, 1]) put('sph', px + sd * 0.04, py, pz, 0, 0, 0, 0.03, 0.03 * blink, 0.01, C(COATS[CAT.coat].eye, 0.9)); }
  },
  staffStatus(h) { return h.planName === 'lure' ? 'shaking the treat bag' : h.planName === 'search' ? 'searching' : null; },
  status() { return 'HIDING SPOTS USED ' + this.S.nUsed; }
});

// ===== 13. THE NIGHT SHIFT =====
// both asleep; every crash lowers their SLEEP by loudness, distance and walls (knockProp in 50-sim.js), and sleep creeps back.
// The first one to wake turns the light on and the shift is over: knock off enough before that, or before 3:00.
const L_NIGHT = story({
  id: 'night', chapter: 1, title: 'THE NIGHT SHIFT', start: T(2, 0), end: T(3, 0), rate: 0.5, sleepy: true,
  rule: 'Everything on a shelf is a question. The answer is the floor. Answer quietly: staff are asleep.',
  tips: ['Knock things off while they sleep. Every crash makes them stir: watch the SLEEP bars.', 'Far from the bedroom is quieter. Glass is loud. Shut doors help.', 'Sleep comes back slowly. When a bar runs low, wait before the next crash.', 'If either of them wakes up, the light comes on and the shift is over. Do not walk on them. Do not meow.'],
  failText: 'The light came on. Someone said your full name. The shift is over.',
  winText: 'In the morning they found half the flat on the floor and you asleep on the good chair. Nobody heard a thing.',
  tod() { return TOD.night; },
  setup() {
    placeHuman(HUM[0], { spot: 'bedM', kind: 'lie', pose: 'lie', awake: false, outfit: 'pj' }); placeHuman(HUM[1], { spot: 'bedD', kind: 'lie', pose: 'lie', awake: false, outfit: 'pj' });
    for (const h of HUM) h.sleep = 80;
    catReset(...P(-2.5, 0.2), 0); this.S = { n: 0, glass: 0, over: false, warn: [0, 0] };
    this.obj = [{ id: 'knock', text: 'Knock things off while they sleep', n: 0, of: 8 }];
    this.extra = [{ id: 'glass', text: 'Break three glass things' }, { id: 'many', text: 'Knock off 15 things' }, { id: 'globe', text: 'Knock the snow globe off the bookshelf' }];
    narr('MANUAL: 2 AM. Staff are asleep. Every shelf is unsupervised. Do not wake them.', null, 6);
  },
  schedule(h) { if (!h.awake) setPlan(h, 'sleep', [stepLie(bedSpot(h), 'lie'), stepUntil(NEVER, 'lie')]); else setPlan(h, 'up', [stepLie(bedSpot(h), 'lieSit'), stepUntil(NEVER, 'lieSit')]); },
  demandFor() { return null; },
  onWake(h) {
    if (this.S.over) return; this.S.over = true;
    G.lamps[h.id ? 'nsE' : 'nsW'] = true; AU.click(); setPlan(h, 'up', [stepLie(bedSpot(h), 'lieSit'), stepUntil(NEVER, 'lieSit')], 5);
    humanSay(h, h.id ? 'What was THAT. ...What did you DO.' : 'Biscuit. BISCUIT. It is two in the morning.');
    narr('MANUAL: The light is on. The shift is over.', null, 3);
    later(3, () => { if (G.phase === 'play') finishLesson(allDone(), 'woke'); });
  },
  onEvent(n, d) {
    if (n !== 'knock' || this.S.over) return; const S = this.S;
    S.n++; objCount('knock', S.n); if (S.n >= 15) extraDone('many');
    const def = (d.p && d.p.def) || {};   // the plant has no prop def
    if (d.broken && def.frag && ++S.glass >= 3) extraDone('glass');
    if (def.id === 'globe') extraDone('globe');
    // a sleepy mumble when a bar runs low: the cue to wait
    for (const h of HUM) if (!h.awake && h.sleep < 30 && G.time - S.warn[h.id] > 12) { S.warn[h.id] = G.time; humanSay(h, h.id ? 'mmh... whuzzat...' : '...nnngh... five more...'); }
  },
  status() { return 'KNOCKED OFF ' + this.S.n; }
});
const STORY_EVERYDAY = [L_GIFTS, L_BATH, L_WFH, L_COUCH, L_DISC, L_VET, L_NIGHT];

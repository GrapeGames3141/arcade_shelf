// ---------- Chapter 4, HOLIDAYS: lessons 16-18 ----------

// ===== 16. THE BIRD (Thanksgiving) =====
const PIEK = planned({ x: 1.55, z: -4.12 });   // the pie cools on the counter where the turkey used to be
const TURKEY = planned({ x: 0.215, z: -2.16, y: 0.92 });   // on the kitchen island
function drawDrumstick(x, y, z, h, inMouth) { pushXf(x, y, z, h + (inMouth ? Math.PI / 2 : 0), 0, 0, 1); put('sph', 0, 0.035, 0.03, 0, 0, 0, 0.09, 0.07, 0.12, C('#b8682a')); limb(0, 0.03, -0.03, 0, 0.03, -0.11, 0.014, C('#f3e8d6')); sph(0, 0.03, -0.12, 0.02, C('#f3e8d6')); popXf(); }
// the pie: a crust, a filling, a lattice and (n of 8) slices left
function drawPie(x, y, z, cut) { put('cyl', x, y + 0.025, z, 0, 0, 0, 0.3, 0.05, 0.3, C('#d9a15c')); put('cyl', x, y + 0.052, z, 0, 0, 0, 0.26, 0.012, 0.26, C('#c98a3a'));
  for (let i = -1; i <= 1; i++) { put('box', x + i * 0.07, y + 0.06, z, 0, 0, 0, 0.022, 0.012, 0.24, C('#e6b673')); put('box', x, y + 0.06, z + i * 0.07, 0, 0, 0, 0.24, 0.012, 0.022, C('#e6b673')); }
}
function drawScrap(x, y, z) { put('sph', x, y + 0.02, z, 0, 0, 0, 0.07, 0.03, 0.05, C('#d9a26a')); }
const L_BIRD = story({
  id: 'bird', chapter: 3, title: 'THE BIRD', start: T(14, 0), end: T(16, 0), rate: 0.65, scene: { longTable: true },
  rule: 'Some staff are family. Family is weaker.',
  tips: ['Before dinner, win over the guests: go to Grandma Rose and Grandpa Lou and RUB on them. Lou is easy. Rose takes patience: do not rush her.', 'A guest you have not won over gives no scraps and will not share a chair.', 'At dinner, get under the table. Nobody can see you there. BEG at each pair of knees.', 'The turkey rests on the kitchen island. When Dana brings out the pie, every eye is on the pie: STEAL A DRUMSTICK and run.'],
  failText: 'Not a single scrap. Thanksgiving was something that happened to other cats.', winText: 'Grandpa Lou has been banned from the kitchen. He winked at you on the way out.',
  props: [{ id: 'gravy', name: 'GRAVY BOAT', surf: 'table', px: 1.7, pz: 0.64, shape: 'gravy', frag: 1, annoy: 18, loud: 0.8 }],
  hideProps: ['cmug', 'or1', 'or2', 'or3', 'keys', 'mail', 'vase', 'puzzle', 'mag', 'tcandle', 'shaker'],   // the island holds the turkey, the table holds dinner
  tod(c) { return todMix('day', 'dusk', clamp((c - T(15, 0)) / 60, 0, 1)); }, lampsOn: ['pend'],
  setup() {
    { const isl = FBY.island; TURKEY.x = (isl.x0 + isl.x1) / 2 + 0.2; TURKEY.z = (isl.z0 + isl.z1) / 2; TURKEY.y = isl.top; }   // the island moves with the scene, so centre the bird on it here
    placeHuman(HUM[0], { spot: 'stove', pose: 'cook' }); placeHuman(HUM[1], { spot: 'tS0', kind: 'seat', pose: 'sit' });
    catReset(...P(-0.15, -0.75), Math.PI);   // clear of the sideboard, facing the turkey
    this.rose = addVisitor('rose', { spot: 'sofaD', kind: 'seat', pose: 'read' }); this.lou = addVisitor('lou', { spot: 'sofaM', kind: 'seat', pose: 'tv' }); G.tvOn = true;
    this.drum = makeItem({ id: 'drum', name: 'DRUMSTICK', x: TURKEY.x - 0.12, z: TURKEY.z + 0.1, y: TURKEY.y + 0.05, h: 0.4, draw: drawDrumstick, pick: false }); this.items.push(this.drum);
    // resolve per person against begging, and who has given a scrap
    this.res = { 0: 24, 1: 32, rose: 52, lou: 14 }; this.base = Object.assign({}, this.res);
    this.S = { scraps: 0, gave: {}, roseBegs: 0, turkey: false, chased: null, chairT: 0, blockT: {}, roseCd: 0, like: { rose: 0, lou: 0 }, rubAt: { rose: -9, lou: -9 }, pie: 'kitchen', pieT: -99 };
    this.obj = [{ id: 'guests', text: 'Win over both guests before dinner', n: 0, of: 2 }, { id: 'scraps', text: 'Eat 3 scraps from under the table', n: 0, of: 3 }, { id: 'turkey', text: 'Steal a drumstick from the turkey' }];
    this.extra = [{ id: 'all', text: 'A scrap from every person at the table' }, { id: 'chair', text: 'Sit in an empty chair at dinner' }, { id: 'gravy', text: 'Knock over the gravy boat' }];
    this.events = [[T(14, 1), function () { humanSay(this.rose, 'Somebody keep an eye on that bird. The CAT is circling.'); later(2.2, () => humanSay(this.lou, 'He is fine, Rose. Look at that face.')); }],
      [T(14, 40), function () { humanSay(HUM[1], 'Dinner! Everybody sit!'); this.drum.pick = false; const L = this.S.like;
        if (L.rose < 100) later(1.5, () => humanSay(this.rose, 'Keep that cat away from my plate.')); if (L.lou < 100) later(3.2, () => humanSay(this.lou, 'I do not know him well enough to share.'));
        if (L.rose < 100 || L.lou < 100) narr('MANUAL: A guest you did not win over will not feed you or share a chair. There is always the pie.', 'cold', 6); }],
      [T(15, 30), function () { humanSay(HUM[1], 'Who wants PIE? Stay sitting, I will bring it.'); }]];
    narr('MANUAL: Guests! Win them over before dinner. Then there is a bird on the island the size of a dog.', null, 5);
  },
  phase() { return G.clock < T(14, 40) ? 'cook' : G.clock < T(15, 30) ? 'dinner' : 'pie'; },
  seat(h) { const ph = this.phase(), k = h.key || h.id; if (ph === 'dinner' || (ph === 'pie' && (k !== 1 || this.S.pie === 'table'))) return { 0: 'tS1', 1: 'tS0', rose: 'tN0', lou: 'tN2' }[k]; return { rose: 'sofaD', lou: 'sofaM' }[k] || null; },
  won(k) { return this.S.like[k] >= 100; },
  // while the pie comes out, and for a while after it lands, nobody looks at the kitchen
  pieWindow() { const S = this.S; return S.pie === 'carried' || (S.pie === 'table' && G.time - S.pieT < 16); },
  schedule(h) {
    const ph = this.phase(), seat = this.seat(h), until = () => this.phase() !== ph;
    if (h === this.lou && ph === 'cook' && G.clock >= T(14, 18) && !this.S.louTaste) { this.S.louTaste = true; setPlan(h, 'taste', [stepSay('Just gonna... check on the gravy.'), stepSpot('stove'), stepPose('cook', 5), stepSay('Needs salt. Do not tell Rose.')]); return; }
    if (seat) { setPlan(h, 'sit', [stepSeat(seat, seat === 'sofaM' ? 'tv' : seat === 'sofaD' ? 'read' : 'sit'), stepUntil(until, seat === 'sofaM' ? 'tv' : seat === 'sofaD' ? 'read' : 'sit', 25)]); return; }
    if (h.id === 0) { // Marcus cooks, with breaks that leave the bird alone
      const away = (G.clock > T(14, 14) && G.clock < T(14, 19)) || (G.clock > T(14, 27) && G.clock < T(14, 32));
      if (away) setPlan(h, 'away', [stepGo(...P(2.0, -0.3)), stepPose('reach', 3), stepUntil(() => !((G.clock > T(14, 14) && G.clock < T(14, 19)) || (G.clock > T(14, 27) && G.clock < T(14, 32))), 'stand', 8)]);
      else setPlan(h, 'cook', [stepSpot('stove'), stepUntil(() => (G.clock > T(14, 14) && G.clock < T(14, 19)) || (G.clock > T(14, 27) && G.clock < T(14, 32)) || until(), 'cook', 12)]);
      return;
    }
    // Dana: sets the table, then brings the pie from the kitchen and serves it
    if (ph === 'pie' && this.S.pie === 'kitchen') { const S = this.S, t = FBY.table, cx = (t.x0 + t.x1) / 2 + 0.25, cz = (t.z0 + t.z1) / 2;
      setPlan(h, 'pie', [stepGo(...navNearestFree(PIEK.x, PIEK.z + 0.7)), { k: 'faceTo', x: PIEK.x, z: PIEK.z }, stepPose('reach', 1.2), stepDo(() => { h.carry = 'pie'; S.pie = 'carried'; narr('MANUAL: PIE. Every eye in the house is on the pie. Nobody is watching the bird.', 'pie', 6); }),
        stepGo(...navNearestFree(cx, t.z0 - 0.45)), { k: 'faceTo', x: cx, z: cz }, stepPose('reach', 1.0),
        stepDo(() => { h.carry = null; S.pie = 'table'; S.pieT = G.time; AU.click(); pop('PIE!', cx, 1.1, cz, 'good'); humanSay(h, 'Apple pie! Pass your plates.'); later(2, () => humanSay(this.lou, 'Biggest piece for me.')); }), stepPose('reach', 2.5), stepSay('There. Everybody has pie.')], 2); return; }
    const p = pick([P(1.7, -0.3), P(2.4, 2.0), P(0.5, -1.6)]);
    setPlan(h, 'host', [stepGo(p[0], p[1]), stepPose('reach', 2.5), stepWait(1.5, 'stand')]);
  },
  hiddenFrom(h) { return this.phase() === 'dinner' && CAT.y < 0.2 && inBox(FBY.table, CAT.x, CAT.z, 0.05); },
  knees(h) { const sp = SPOT[h.seat]; return sp ? [sp.x + Math.sin(sp.h) * 0.3, sp.z + Math.cos(sp.h) * 0.3] : [h.x, h.z]; },
  diners() { return HUM.concat([this.rose, this.lou]).filter(h => h.seat && h.seat[0] === 't'); },
  context() {
    const S = this.S, c = CAT, it = this.drum;
    if (c.carry) { if (!S.chased || d2(S.chased.x, S.chased.z, c.x, c.z) > 2.2) return { charm: { label: 'EAT THE DRUMSTICK', fn: () => { catDrop(true); it.st = 'gone'; catAct('eat', 2.2, 2.1, () => { if (!S.turkey) { S.turkey = true; objDone('turkey'); pop('TURKEY!', c.x, c.y + 0.6, c.z, 'good'); } }); AU.crunch(); } } }; return null; }
    if (it.st === 'world' && !S.turkey && catOn('island') && catNear(it.x, it.z, 0.55)) return { mis: { label: 'STEAL A DRUMSTICK', fn: () => { catPick(it); this.onSteal(); } } };
    if (this.phase() === 'cook' && !c.carry) for (const k of ['rose', 'lou']) { const g = this[k]; if (!this.won(k) && g.seat && d2(c.x, c.z, g.x, g.z) < 1.15 && g.planName !== 'taste') return { charm: { label: 'RUB ON ' + g.name.toUpperCase(), fn: () => this.rub(k) } }; }
    if (S.scrap && catNear(S.scrap.x, S.scrap.z, 0.5) && c.y < 0.2) return { charm: { label: 'EAT THE SCRAP', fn: () => { const sc = S.scrap; S.scrap = null; catAct('eat', 1.4, 1.3, () => { S.scraps++; objCount('scraps', S.scraps); S.gave[sc.from] = true; if (['0', '1', 'rose', 'lou'].every(k => S.gave[k])) extraDone('all'); }); AU.crunch(); } } };
    if (this.phase() === 'dinner' && c.y < 0.2) {
      let best = null, bd = 0.85; for (const h of this.diners()) { const k = this.knees(h), d = d2(c.x, c.z, k[0], k[1]); if (d < bd && !(S.blockT[h.key || h.id] > G.time)) { bd = d; best = h; } }
      if (best) return { charm: { label: 'BEG FROM ' + best.name.toUpperCase(), fn: () => this.beg(best) } };
    }
    return null;
  },
  // winning over the guests: Lou melts, Rose needs a slow, polite campaign (rubbing again too soon sets her back)
  rub(k) {
    const S = this.S, g = this[k], c = CAT; c.h = angTo(c.x, c.z, g.x, g.z);
    catAct('rub', 0.9, 0.4, () => {
      AU.purr(0.8); const since = G.time - S.rubAt[k]; S.rubAt[k] = G.time;
      if (k === 'rose' && since < 3) { S.like.rose = Math.max(0, S.like.rose - 10); say(g, ['Too much. Shoo.', 'Personal space, mister.', 'Do not push your luck.'], 'roseRush', 2); pop('TOO PUSHY', g.x, 1.4, g.z, 'bad'); narr('MANUAL: Grandma Rose does not like to be rushed. Rub, wait a few seconds, rub again.', 'roserush', 5); return; }
      S.like[k] = Math.min(100, S.like[k] + (k === 'lou' ? 40 : 21)); pop('♥', c.x, c.y + 0.5, c.z, 'good');
      if (this.won(k)) { humanSay(g, k === 'lou' ? 'Oh, I like this guy. He can sit with me any time.' : 'Well. ...You have nice manners. For a cat.'); pop('WON OVER', g.x, 1.5, g.z, 'good'); objCount('guests', ['rose', 'lou'].filter(q => this.won(q)).length); }
      else say(g, k === 'lou' ? ['Hey there, little guy.', 'Look at you!'] : ['Hmph.', '...That is a soft cat.', 'Do not get fur on my slacks.'], 'rub' + k, 2);
    });
  },
  beg(h) {
    const S = this.S, k = String(h.key || h.id); CAT.h = angTo(CAT.x, CAT.z, h.x, h.z);
    if ((k === 'rose' || k === 'lou') && !this.won(k)) { catAct('rub', 0.9, 0.4, () => { say(h, k === 'rose' ? ['I do not feed strange cats.', 'Absolutely not. We have not been introduced.'] : ['Sorry, pal. I do not know you.', 'Who is THAT under there?'], 'begCold', 3); pop('NOT WON OVER', CAT.x, 0.6, CAT.z, 'bad'); }); return; }
    catAct('rub', 0.9, 0.4, () => {
      AU.purr(0.8); if (k === 'rose') S.roseBegs++;
      const amt = { lou: 7, 0: 8, 1: 7, rose: S.roseBegs > 5 ? 14 : 3 }[k]; this.res[k] -= amt; pop('♥', CAT.x, CAT.y + 0.5, CAT.z, 'good');
      if (this.res[k] > 0) { say(h, k === 'rose' ? ['Absolutely not.', 'Do not even look at me.', 'Shoo.'] : k === 'lou' ? ['Who is that under there?', 'Hello, little guy.'] : ['Not at the table, bud.', 'We do not feed you from the table.'], 'beg', 3); return; }
      this.res[k] = this.base[k] + 6;
      const kn = this.knees(h); S.scrap = { x: kn[0] + rr(-0.1, 0.1), z: kn[1] + rr(-0.1, 0.1), from: k };
      humanSay(h, k === 'rose' ? 'Fine. ONE. Do not tell anyone.' : k === 'lou' ? 'Here you go, little guy. Shh.' : 'Okay. One piece. Do not tell your grandmother.');
      pop('SCRAP!', S.scrap.x, 0.4, S.scrap.z, 'good');
      const r = this.rose; if (k !== 'rose' && r.seat && r.seat[0] === 't' && G.time > S.roseCd) { S.roseCd = G.time + 6; S.blockT[k] = G.time + 8; later(1.3, () => { humanSay(r, k === 'lou' ? 'LOU. Do NOT feed the cat.' : h.name + '! Do not feed the cat at the table!'); later(1.6, () => humanSay(h, k === 'lou' ? 'I did not do anything.' : 'I did not! ...Okay, I did.')); }); }
    });
  },
  onSteal() {
    const S = this.S; S.stoleAt = G.time;
    if (this.pieWindow()) { narr('MANUAL: Clean getaway. They are busy with pie. Find somewhere quiet and EAT THE DRUMSTICK.', 'pieSteal', 5); return; }
    for (const h of HUM.concat([this.rose])) if (h.awake && d2(h.x, h.z, CAT.x, CAT.z) < 7 && losClear(h.x, h.z, CAT.x, CAT.z)) { this.chase(h); break; }
  },
  chase(h) {
    const S = this.S; if (S.chased) return; S.chased = h; humanSay(h, 'THE CAT HAS THE TURKEY!'); if (h === this.rose) S.like.rose = Math.max(0, S.like.rose - 30);
    setPlan(h, 'chase', [stepChase(0.8, 7, 2.2), stepDo(() => { S.chased = null; if (h.chaseOk && CAT.carry && CAT.carry.item === this.drum) { const it = catDrop(true); it.st = 'held'; it.by = h; humanSay(h, 'GIVE me that. Thank you.'); h.plan.unshift(stepGo(TURKEY.x - 0.2, TURKEY.z + 0.75), stepPose('reach', 0.8), stepDo(() => { it.st = 'world'; it.by = null; it.x = TURKEY.x - 0.12; it.z = TURKEY.z + 0.1; it.y = TURKEY.y + 0.05; })); } else humanSay(h, 'He is GONE. With the DRUMSTICK.'); })], 3);
  },
  onEvent(n, d) { if (n === 'knock' && d.p && d.p.def && d.p.def.id === 'gravy') { extraDone('gravy'); later(0.8, () => humanSay(this.rose, 'The GRAVY. That was my mother\'s boat.')); } },
  tick(dt) {
    const S = this.S, it = this.drum, c = CAT;
    // the bird can be taken whenever nobody who would stop you is looking at the kitchen
    if (it.st === 'world' && !S.turkey) it.pick = this.pieWindow() || (!HUM.concat([this.rose]).some(h => humanSees(h) && d2(h.x, h.z, c.x, c.z) < 6) && this.phase() === 'cook');
    if (c.carry && c.carry.item === it && !S.chased && !this.pieWindow()) for (const h of HUM.concat([this.rose])) if (humanSees(h) && d2(h.x, h.z, c.x, c.z) < 6 && !busy(h)) { this.chase(h); break; }
    // an empty chair at dinner
    if (this.phase() !== 'cook' && (catOn('chairN1') || catOn('chairS2')) && catSitting()) { if (!this.won('rose') || !this.won('lou')) { S.chairT = 0; if (!S.chairNo) { S.chairNo = true; const who = this.won('lou') ? this.rose : this.lou; humanSay(who, 'Down. That chair is not for cats.'); pop('NOT WON OVER', CAT.x, 1.2, CAT.z, 'bad'); later(8, () => { S.chairNo = false; }); } } else S.chairT += dt; if (S.chairT > 3 && !S.chair) { S.chair = true; extraDone('chair'); humanSay(this.lou, 'Should we set a place for him?'); later(1.5, () => humanSay(this.rose, 'No.')); } } else S.chairT = 0;
    // a scrap left too long gets picked up
    if (S.scrap && !S.scrap.t) S.scrap.t = G.time; if (S.scrap && G.time - S.scrap.t > 14) { S.scrap = null; humanSay(HUM[1], 'Who dropped food under here?'); }
  },
  visChip(v) { if (this.phase() === 'cook' || !this.won(v.key)) return { label: 'LIKES YOU', val: this.S.like[v.key], status: this.won(v.key) ? 'won over' : this.phase() === 'cook' ? (v.key === 'lou' ? 'easy to charm' : 'do not rush her') : 'not won over', color: 'var(--pink)' };
    return { label: 'RESOLVE', val: clamp(this.res[v.key] / this.base[v.key] * 100, 0, 100), status: v.key === 'lou' ? 'soft touch' : 'watching the bird', color: v.key === 'lou' ? 'var(--gold)' : 'var(--red)' }; },
  draw() {
    const S = this.S;
    // the turkey on its platter (minus whatever was stolen)
    put('cyl', TURKEY.x, TURKEY.y + 0.012, TURKEY.z, 0, 0, 0, 0.5, 0.02, 0.36, C('#f3ecdd')); put('sph', TURKEY.x, TURKEY.y + 0.1, TURKEY.z, 0, 0, 0, 0.3, 0.18, 0.24, C('#c7782f'));
    if (this.drum.st === 'held' && this.drum.by) { const p = humanHand(this.drum.by, 0); this.drum.draw(p[0], p[1] - 0.03, p[2], 0); }
    put('sph', TURKEY.x + 0.13, TURKEY.y + 0.1, TURKEY.z - 0.08, 0.4, 0, 0, 0.1, 0.07, 0.12, C('#b8682a'));
    if (S.scrap) drawScrap(S.scrap.x, 0, S.scrap.z);
    // plates: dinner on them, then pie once it has been served
    const ph = this.phase(), t = FBY.table, ty = t.top;
    if (ph !== 'cook') for (const k of ['tS0', 'tS1', 'tN0', 'tN2']) { const sp = SPOT[k], px = sp.x + Math.sin(sp.h) * 0.42, pz = sp.z + Math.cos(sp.h) * 0.42, f = Math.sin(sp.h) , g = Math.cos(sp.h);
      put('cyl', px, ty + 0.008, pz, 0, 0, 0, 0.26, 0.012, 0.26, C('#f6f3ea'));
      if (ph === 'dinner') { put('sph', px - 0.05, ty + 0.03, pz + 0.02 * g, 0.3, 0, 0, 0.11, 0.035, 0.07, C('#c98a52')); put('sph', px + 0.05, ty + 0.035, pz - 0.03 * g, 0, 0, 0, 0.08, 0.05, 0.08, C('#f2ead2')); put('sph', px + 0.055, ty + 0.06, pz - 0.03 * g, 0, 0, 0, 0.03, 0.012, 0.03, C('#8a5a34'));
        for (let i = 0; i < 4; i++) put('box', px + 0.01 + i * 0.015, ty + 0.022, pz + 0.07 * g, 0.4 + i * 0.2, 0, 0, 0.09, 0.012, 0.014, C('#4f8a3a')); }
      else if (S.pie === 'table') put('box', px, ty + 0.03, pz, sp.h + 0.785, 0, 0, 0.09, 0.04, 0.09, C('#d9a15c')); }
    if (ph !== 'cook') { put('cyl', (t.x0 + t.x1) / 2 - 0.2, ty + 0.03, (t.z0 + t.z1) / 2, 0, 0, 0, 0.2, 0.06, 0.2, C('#f2ead2')); put('sph', (t.x0 + t.x1) / 2 - 0.2, ty + 0.07, (t.z0 + t.z1) / 2, 0, 0, 0, 0.16, 0.06, 0.16, C('#f7f1dc')); }   // the mashed potatoes
    if (S.pie === 'table') drawPie((t.x0 + t.x1) / 2 + 0.25, ty, (t.z0 + t.z1) / 2, true);
    else if (S.pie === 'kitchen') drawPie(PIEK.x, FBY.counter.top, PIEK.z, false);
  },
  staffStatus(h) { return h.planName === 'chase' ? 'CHASING THE TURKEY' : this.phase() === 'dinner' && h.seat ? 'eating' : null; },
  status() { return 'SCRAPS ' + this.S.scraps + (this.S.turkey ? '  ·  TURKEY: YES' : ''); }
});

// ===== 17. THE INDOOR TREE =====
const ORN_COLS = ['#d9442e', '#e0a82e', '#3f7fc4', '#3f8f5a', '#c76ad9', '#f0f0f0'];
const ORN_DEFS = (() => { const out = [], tiers = [[1, 0.44, 6], [2, 0.3, 5], [3, 0.19, 3]]; let n = 0;
  for (const [t, r, k] of tiers) for (let i = 0; i < k; i++) { const a = (i + t * 0.37) / k * TAU, glass = n === 4 || n === 9;
    out.push({ id: 'orn' + n, name: glass ? 'GLASS ORNAMENT' : 'ORNAMENT', surf: 'tree' + t, px: TREE.x + Math.sin(a) * r, pz: TREE.z + Math.cos(a) * r, shape: 'ornament', frag: glass ? 1 : 0, annoy: glass ? 30 : 5, loud: 0.4, col: glass ? '#bfe3ff' : ORN_COLS[n % 6] }); n++; }
  return out; })();
const L_TREE = story({
  id: 'tree', chapter: 3, title: 'THE INDOOR TREE', start: T(18, 0), end: T(19, 30), rate: 0.5, scene: { tree: true },
  rule: 'Staff have brought a tree indoors and hung toys on it. This is clearly for you.',
  tips: ['Jump onto the tree and climb it tier by tier. Knock the ornaments off; the staff will hang them back. That is fetch.', 'Two ornaments are glass heirlooms. Breaking those costs a LOT of patience.', 'Reach the very top and stay there. At the top, ROCK THE TREE and see what happens.', 'There are presents underneath. One box is open.'],
  failText: 'The tree stands, fully decorated, unclimbed. Untouched. Wrong.', winText: 'The tree now stands in the bathtub. It is safer there. For it.',
  props: ORN_DEFS, tod() { return TOD.eve; }, lampsOn: ['floor', 'hall'],
  setup() {
    placeHuman(HUM[0], { spot: 'sofaM', kind: 'seat', pose: 'read' }); placeHuman(HUM[1], { ...PO(TREE.x + 0.9, TREE.z - 0.8), h: -0.8, pose: 'reachHi' });
    catReset(...P(-1.6, 1.6), 0.6);
    [G.boxAt.x, G.boxAt.z] = P(1.05, 2.75);
    this.S = { orn: 0, topT: 0, rock: 0, tipped: false, tipT: 0, presT: 0, sway: 0, heir: 0 };
    this.obj = [{ id: 'orn', text: 'Knock off 8 ornaments', n: 0, of: 8 }, { id: 'top', text: 'Spend 8 seconds on top of the tree', n: 0, of: 8 }];
    this.extra = [{ id: 'tip', text: 'Tip over the whole tree' }, { id: 'presents', text: 'Nap under the tree among the presents' }, { id: 'box', text: 'Get inside a present box' }];
    narr('MANUAL: There is a tree. Indoors. With toys on it. Climb.', null, 4);
  },
  schedule(h) {
    if (this.S.tipped) return;
    if (h.id === 0) { if (G.clock > T(18, 45) && !this.S.cocoa) { this.S.cocoa = true; setPlan(h, 'cocoa', [stepSpot('stove'), stepPose('cook', 4), stepSeat('sofaM', 'sip')]); return; } setPlan(h, 'lights', [stepSeat('sofaM', 'read'), stepUntil((hh, t) => t > 25, 'read')]); return; }
    const a = rr(-2.6, -0.4), [x, z] = navNearestFree(TW()[0] + Math.sin(a) * 1.15, TW()[1] + Math.cos(a) * 1.15);
    setPlan(h, 'decorate', [stepGo(x, z), { k: 'faceTo', ...PO(TREE.x, TREE.z) }, stepPose('reachHi', 3.5), stepWait(1.5, 'hips')]);
  },
  context() {
    const S = this.S, c = CAT;
    if (!S.tipped && c.y > 1.85 && catOn('tree4')) return { mis: { label: S.rock < 2 ? 'ROCK THE TREE' : 'ROCK THE TREE (it is going...)', fn: () => catAct('stretch', 0.8, 0.4, () => { S.rock++; S.sway = 1; AU.jingle(c.x, c.z); for (const h of HUM) if (humanSees(h)) say(h, ['Is the tree MOVING?', 'Biscuit. BISCUIT. Get down from--', 'The tree is swaying. Why is the tree swaying.'], 'sway', 3); if (S.rock >= 3) this.tip(); }) } };
    return null;
  },
  tip() {
    const S = this.S; S.tipped = true; S.tipT = 0; extraDone('tip'); AU.shatter(TW()[0], TW()[1]); AU.jingle(TW()[0], TW()[1]); pop('TIMBER!', TW()[0] + 0.8, 1.4, TW()[1], 'good');
    for (const id of ['tree1', 'tree2', 'tree3', 'tree4', 'trunk']) { const f = FBY[id]; f.top0 = f.top; f.top = -1; }
    for (const p of PROPS) if (p.def.shape === 'ornament' && p.st === 'home') { p.st = 'fall'; p.vx = rr(0.4, 1.6); p.vz = rr(-0.8, 0.8); p.vy = rr(0, 1); p.spin = rr(-6, 6); p.by = G.time; }
    const c = CAT; c.mode = 'flee'; c.flee = { t: 1.0, ...PO(TREE.x, TREE.z) }; c.y = 0; c.x = TW()[0] + 0.9; c.z = TW()[1] - 0.4; c.sit = null; c.act = null;
    for (const h of HUM) { humanSay(h, h.id ? 'THE TREE!' : 'NO NO NO NO--'); setPlan(h, 'tree', [stepGo(...navNearestFree(TW()[0] + (h.id ? 1.0 : -1.0), TW()[1] - 0.9), { sp: 2 }), { k: 'faceTo', ...PO(TREE.x, TREE.z) }, stepPose('reach', 3.5), stepDo(() => this.raise(h))], 4); }
  },
  raise(h) { const S = this.S; if (!S.tipped) return; S.tipped = false; S.rock = 0; for (const id of ['tree1', 'tree2', 'tree3', 'tree4', 'trunk']) FBY[id].top = FBY[id].top0; humanSay(h, 'Okay. It is up. Nobody touch it.'); later(1.5, () => humanSay(partner(h), 'It is going in the bathtub next year.')); },
  onEvent(n, d) {
    if (n !== 'knock' || !d.p || !d.p.def || d.p.def.shape !== 'ornament') return;
    const S = this.S; S.orn++; objCount('orn', S.orn);
    if (d.broken && d.p.def.frag) { S.heir++; HUM[1].patience -= 25; later(0.6, () => humanSay(HUM[1], 'That was my GRANDMOTHER\'S.')); later(2.4, () => humanSay(HUM[0], '...We do not have to tell her.')); }
  },
  tick(dt) {
    const S = this.S, c = CAT; S.sway = Math.max(0, S.sway - dt * 0.4);
    if (!S.tipped && c.y > 1.85 && catOn('tree4') && c.mode !== 'jump') { S.topT += dt; objCount('top', Math.floor(S.topT)); if (S.topT > 1 && !S.saidTop) { S.saidTop = true; for (const h of HUM) if (humanSees(h)) { humanSay(h, 'He is on the TOP. He is the STAR now.'); break; } } }   // time on top adds up across climbs
    if (!S.tipped && c.y < 0.1 && catSitting(['loaf']) && inBox(FBY.tree1, c.x, c.z)) { S.presT += dt; if (S.presT > 4) extraDone('presents'); } else S.presT = 0;
    if (c.sit && c.sit.kind === 'box') extraDone('box');
  },
  fetchOk() { return !this.S.tipped; },
  draw() {
    const S = this.S, t = G.time, x = TW()[0], z = TW()[1], sw = Math.sin(t * 7) * S.sway * 0.06;
    // presents underneath
    for (const [dx, dz, w, col] of [[-0.45, 0.25, 0.3, '#d9442e'], [0.4, 0.35, 0.26, '#3f7fc4'], [0.15, -0.5, 0.34, '#3f8f5a'], [-0.35, -0.35, 0.22, '#e0a82e']]) { box(x + dx, w * 0.35, z + dz, w, w * 0.7, w, C(col)); box(x + dx, w * 0.35, z + dz, w + 0.004, w * 0.7 + 0.004, 0.04, C('#f6f1e6')); }
    pushXf(x, 0, z, 0, 0, S.tipped ? 1.45 : sw, 1);
    cyl(0, 0.2, 0, 0.07, 0.4, C('#7a4e2d')); put('cyl', 0, 0.08, 0, 0, 0, 0, 0.5, 0.16, 0.5, C('#c44b4b'));
    const tiers = [[0.88, 0.5, 0.42], [0.66, 1.0, 0.42], [0.46, 1.5, 0.4], [0.24, 1.92, 0.34]];
    // fir boughs: overlapping cones, each tier's flat top is where a cat can stand
    tiers.forEach(([r, top, hgt], i) => { const R = r * 2 * HK; put('cone', 0, top - 0.02 + hgt * 0.15, 0, i * 0.7, 0, 0, R, hgt * 1.5, R, C(i % 2 ? '#2f7a45' : '#3a8a4f')); put('cyl', 0, top - 0.03, 0, 0, 0, 0, R * 0.62, 0.035, R * 0.62, C('#357f49')); });
    put('sph', 0, 2.08, 0, t * 0.6, 0, 0, 0.16, 0.16, 0.05, C('#ffd84a', 1));   // star
    TGT = SET.dynN; for (let i = 0; i < 26; i++) { const k = i / 26, a = i * 2.4, r = (0.85 - k * 0.65) * HK, y = 0.2 + k * 1.7, on = (Math.sin(t * 2.2 + i * 1.7) > -0.2); sph(Math.sin(a) * r, y, Math.cos(a) * r, 0.022, C(['#ff6a5a', '#ffd84a', '#7ac4ff', '#9aff9a'][i % 4], on ? 1 : 0.2)); } TGT = SET.dyn;
    popXf();
  },
  lights() { const t = G.time; addPL(TW()[0], 1.0, TW()[1] - 0.4, 3.2, 0.9 + Math.sin(t * 2.2) * 0.15, 0.55, 0.4); },
  staffStatus(h) { return h.planName === 'decorate' ? 'decorating' : h.planName === 'tree' ? 'SAVING THE TREE' : null; },
  status() { return 'ORNAMENTS DOWN ' + this.S.orn; }
});

// ===== 18. STAFF DO NOT TAKE VACATIONS (finale) =====
function drawSock(x, y, z, h, inMouth) { pushXf(x, y, z, h + (inMouth ? Math.PI / 2 : 0), 0, 0, 1); put('box', 0, 0.015, 0, 0, 0, 0, 0.07, 0.03, 0.18, C('#e2607f')); put('box', 0, 0.015, 0.1, 0.5, 0, 0, 0.07, 0.03, 0.07, C('#e2607f')); popXf(); }
function drawPassport(x, y, z, h, inMouth) { pushXf(x, y, z, h + (inMouth ? Math.PI / 2 : 0), 0, 0, 1); put('box', 0, 0.008, 0, 0, 0, 0, 0.09, 0.016, 0.13, C('#1f3a6a')); put('box', 0, 0.017, 0, 0, 0, 0, 0.04, 0.002, 0.04, C('#d9b24a')); popXf(); }
const TW = () => P(TREE.x, TREE.z);   // the Christmas tree in world metres
const SUIT = { suitM: { x: -4.42, z: -3.27, who: 0 }, suitD: { x: -3.57, z: -3.27, who: 1 } }; planned([SUIT.suitM, SUIT.suitD]);
const PASS_HIDES = planned([
  { id: 'fridge', label: 'HIDE IT UNDER THE FRIDGE', x: 2.74, z: -3.62, look: [2.74, -3.15] },
  { id: 'sofa', label: 'HIDE IT UNDER THE COUCH', x: -3.5, z: 3.18, look: [-3.5, 2.7] },
  { id: 'bed', label: 'HIDE IT UNDER THE BED', x: -4.0, z: -2.2, look: [-4.0, -1.8] }
]);
const SEARCH_SPOTS_P = [[-1.95, -2.4], [-5.2, -3.6], [0.6, -2.4], [-2.7, -3.6], [5.3, 1.8], [-3.4, 2.4]], SEARCH_SPOTS = [];
onLayout(() => { SEARCH_SPOTS.length = 0; SEARCH_SPOTS.push(...SEARCH_SPOTS_P.map(([x, z]) => P(x, z, -1))); });
const L_VACATION = story({
  id: 'vacation', chapter: 3, title: 'STAFF DO NOT TAKE VACATIONS', start: T(6, 0), end: T(8, 40), rate: 0.85, scene: { suitcases: true },
  rule: 'Staff occasionally attempt to leave. Staff do not take vacations.',
  tips: ['The taxi comes at 8:30 and leaves at 8:35. Make sure they are not ready.', 'Sit in a suitcase so they have to lift you out. Carry their socks out of it and drop them somewhere else.', 'The passports are on the dresser. Carry one off and hide it under something. They will have to search.', 'Rub against someone carrying a suitcase and it ends up all over the floor.'],
  failText: 'They left. The cat-sitter is a teenager named Kyle who calls you "little dude".', winText: 'They missed the taxi. They are staying home for the holidays. With you. As it should be.',
  tod(c) { return todMix('dawn', 'day', clamp((c - T(6, 30)) / 80, 0, 1)); },
  setup() {
    placeHuman(HUM[0], { spot: 'shower', kind: 'seat', pose: 'shower', outfit: 'robe' }); placeHuman(HUM[1], { spot: 'coffee', pose: 'sip', outfit: 'pj' });
    catReset(...P(-3.0, -1.4), Math.PI); DOORS.bed.open = DOORS.bed.tgt = 1;
    this.socks = []; for (const k of ['suitM', 'suitM', 'suitM', 'suitD', 'suitD', 'suitD']) { const s = SUIT[k], it = makeItem({ name: 'SOCK', x: s.x + rr(-0.15, 0.15), z: s.z + rr(-0.12, 0.12), y: 0.64, h: rr(0, 6), draw: drawSock, home: k }); this.socks.push(it); this.items.push(it); }
    this.passes = [0, 1].map(i => makeItem({ name: 'PASSPORT', ...PO(-1.95, -2.45 + i * 0.25), y: 0.95, h: 0.2, draw: drawPassport, home: 'dresser' })); this.items.push(...this.passes);
    this.S = { tasks: [['shower', 'dress', 'pack', 'passports', 'close', 'carry', 'lock'], ['breakfast', 'dress', 'pack', 'note', 'close', 'carry', 'wait']], ready: [false, false], open: { suitM: true, suitD: true }, stolen: 0, search: false, hidden: null, checkN: 0, left: false, missed: false, inSuit: null, carryCase: [null, null] };
    this.obj = [{ id: 'missed', text: 'They miss the taxi (it leaves at 8:35)' }, { id: 'passport', text: 'Hide a passport so they have to search' }];
    this.extra = [{ id: 'packed', text: 'They find you packed inside a suitcase' }, { id: 'both', text: 'Both of them search for the passport at once' }, { id: 'home', text: '"Maybe we should just stay home."' }];
    this.events = [[T(8, 30), function () { AU.honk(); humanSay(HUM[1], 'TAXI IS HERE!'); }], [T(8, 35), function () { this.taxiGo(); }]];
    narr('MANUAL: Suitcases. On the bed. They are trying to leave. Staff do not take vacations.', null, 6);
  },
  task(h) { return this.S.tasks[h.id][0]; },
  done(h) { this.S.tasks[h.id].shift(); if (!this.S.tasks[h.id].length) { this.S.ready[h.id] = true; humanSay(h, 'I am ready! Are you ready?'); } },
  suitOf(h) { return h.id ? 'suitD' : 'suitM'; },
  catInSuit(k) { return CAT.sit && CAT.sit.kind === 'box' && catNear(SUIT[k].x, SUIT[k].z, 0.35) && CAT.y > 0.5; },
  liftOut(h, k, packed) {
    if (packed) { humanSay(h, 'WHY IS THE SUITCASE MEOWING.'); extraDone('packed'); } else humanSay(h, pick(['Biscuit. OUT.', 'You are not coming. Out.', 'That is MY suitcase.']));
    planCarryCat(h, { ...PO(-4.0, -1.9) }, { reach: 1.4, indignity: 3, sayDone: 'Stay out of the suitcase.' });
  },
  schedule(h) {
    const S = this.S; if (S.left) return;
    if (S.search && !S.hidden) S.search = false;
    if (S.search) { // passport hunt: check spots until someone checks the right one
      const hid = PASS_HIDES.find(p => p.id === S.hidden.spot), p = S.checkN >= 4 ? hid.look : SEARCH_SPOTS[(S.checkN + h.id * 3) % SEARCH_SPOTS.length]; S.checkN++;
      setPlan(h, 'search', [stepSay(pick(['Where ARE they?', 'Did you check the drawer?', 'Passports, passports, passports...'])), stepGo(...navNearestFree(p[0], p[1])), stepPose('crouch', 2.2), stepDo(() => {
        if (S.search && d2(p[0], p[1], hid.look[0], hid.look[1]) < 0.3) { S.search = false; const it = S.hidden.it; it.st = 'world'; it.x = hid.x; it.z = hid.z; it.y = 0; it.pick = true; S.hidden = null; humanSay(h, 'FOUND IT. Under the ' + hid.id.toUpperCase() + '?!'); later(1.5, () => humanSay(partner(h), 'How did it get under the ' + hid.id + '?')); h.plan.push(stepGo(...navNearestFree(hid.x, hid.z + 0.4)), stepPose('bend', 0.6), stepDo(() => { it.st = 'gone'; })); } })], 2);
      if (HUM.every(o => o.planName === 'search')) extraDone('both'); return;
    }
    const k = this.suitOf(h), s = SUIT[k], t = this.task(h);
    if (!t) { setPlan(h, 'wait', [stepGo(...navNearestFree(...P(2.9 + (h.id ? 0.6 : -0.6), 3.4))), stepUntil(() => S.left, 'hips')]); return; }
    const end = (f) => stepDo(() => { if (f === undefined || f()) this.done(h); });
    // they are not in a hurry: left alone, they are ready at about 8:20, ten minutes before the taxi
    const gate = { passports: T(8, 0), note: T(8, 0), close: T(8, 8), lock: T(8, 14), wait: T(8, 14) }[t];
    if (gate && G.clock < gate) { const c = h.id ? ['coffee', 'sip'] : ['sofaM', 'phone']; setPlan(h, 'dawdle', [h.id ? stepSpot(c[0]) : stepSeat(c[0], c[1]), stepUntil(() => G.clock >= gate || S.search, c[1], 40)]); return; }
    const bedPt = navNearestFree(s.x, P(-4.0, -2.0)[1]);
    switch (t) {
      case 'shower': setPlan(h, 'shower', [stepSeat('shower', 'shower'), stepUntil(() => G.clock >= T(6, 40), 'shower'), stepDo(() => { h.outfit = 'pj'; }), end()]); break;
      case 'breakfast': setPlan(h, 'breakfast', [stepSpot('coffee'), stepUntil(() => G.clock >= T(6, 45), 'sip'), end()]); break;
      case 'dress': setPlan(h, 'dress', [stepGo(...P(-2.65, -2.6), { face: Math.PI / 2 }), stepPose('reachHi', 3), stepDo(() => { h.outfit = 'day'; }), stepUntil(() => G.clock >= T(7, 10), 'reach'), end()]); break;
      case 'pack': setPlan(h, 'pack', [stepGo(...bedPt), { k: 'faceTo', x: s.x, z: s.z }, stepDo(() => { if (this.catInSuit(k)) { this.liftOut(h, k); } }), stepPose('reach', 5), stepUntil(() => G.clock >= T(7, 45) || this.catInSuit(k), 'reach', 60), end(() => !this.catInSuit(k) && G.clock >= T(7, 45))]); break;
      case 'passports': setPlan(h, 'passports', [stepGo(...P(-2.5, -2.45), { face: Math.PI / 2 }), stepPose('reach', 1.0), stepDo(() => {
        const here = this.passes.filter(p => p.st === 'world' && p.home === 'dresser' && d2(p.x, p.z, ...P(-1.95, -2.3)) < 0.5);
        if (here.length === 2) { for (const p of here) p.st = 'gone'; humanSay(h, 'Passports: got them.'); this.done(h); return; }
        if (S.hidden) { humanSay(h, 'Where are the PASSPORTS?!'); later(1.5, () => humanSay(partner(h), 'They were on the DRESSER.')); S.search = true; S.checkN = 0; objDone('passport'); for (const o of HUM) if (o !== h && !busy(o) && o.planName !== 'carry') { o.plan.length = 0; o.cur = null; o.moving = false; } return; }
        // one is lying around somewhere visible: go and get it
        const lost = this.passes.find(p => p.st === 'world' && !(d2(p.x, p.z, ...P(-1.95, -2.3)) < 0.5));
        if (lost) { humanSay(h, 'Why is my passport on the FLOOR?'); h.plan.push(stepGo(...navNearestFree(lost.x, lost.z)), stepPose('bend', 0.6), stepDo(() => { [lost.x, lost.z] = P(-1.95, -2.3); lost.y = 0.95; })); }
        else if (CAT.carry && CAT.carry.item.name === 'PASSPORT') { humanSay(h, 'Is the CAT holding my PASSPORT?'); }
      })]); break;
      case 'note': setPlan(h, 'note', [stepSpot('fridge'), stepPose('reach', 3), stepSay('Note for Kyle. "Do NOT believe him about breakfast."'), end()]); break;
      case 'close': setPlan(h, 'close', [stepGo(...bedPt), { k: 'faceTo', x: s.x, z: s.z }, stepPose('reach', 1.2), stepDo(() => {
        if (this.catInSuit(k)) { this.liftOut(h, k, true); return; }
        const mine = this.socks.filter(it => it.home === k), gone = mine.filter(it => !(it.st === 'world' && d2(it.x, it.z, s.x, s.z) < 0.45 && it.y > 0.5) && it.st !== 'packed');
        if (gone.length) { humanSay(h, 'Where are my SOCKS?'); for (const it of gone) { if (it.st === 'cat') continue; h.plan.push(stepGo(...navNearestFree(it.x, it.z)), stepPose('bend', 0.6), stepDo(() => { if (it.st === 'world') { it.st = 'held'; it.by = h; } })); } h.plan.push(stepGo(...bedPt), stepPose('reach', 0.8), stepDo(() => { for (const it of mine) if (it.st === 'held') { it.st = 'world'; it.x = s.x + rr(-0.12, 0.12); it.z = s.z + rr(-0.1, 0.1); it.y = 0.64; it.by = null; } })); return; }
        for (const it of mine) it.st = 'packed'; S.open[k] = false; AU.doorShut(); humanSay(h, 'Packed. Closed.'); this.done(h); })]); break;
      case 'carry': setPlan(h, 'carry', [stepGo(...bedPt), stepPose('reach', 0.6), stepDo(() => { S.carryCase[h.id] = k; }), stepGo(...navNearestFree(...P(2.9 + (h.id ? 0.6 : -0.6), 3.6))), stepPose('bend', 0.6), stepDo(() => { S.carryCase[h.id] = null; SUIT[k].atDoor = true; this.done(h); })]); break;
      case 'lock': setPlan(h, 'lock', [stepSpot('frontDoor'), stepPose('door', 2.5), stepSay('Keys, wallet, phone. Okay.'), end()]); break;
      case 'wait': setPlan(h, 'wait', [stepGo(...navNearestFree(...P(3.5, 3.4))), stepPose('hips', 2), end()]); break;
    }
  },
  onEvent(n, d) {
    // a trip while carrying a suitcase: it bursts open, socks everywhere, and it must be repacked
    if (n === 'trip' && this.S.carryCase[d.h.id]) {
      const S = this.S, h = d.h, k = S.carryCase[h.id]; S.carryCase[h.id] = null; S.open[k] = true; SUIT[k].atDoor = false;
      for (const it of this.socks.filter(s => s.home === k)) { it.st = 'world'; it.x = h.x + rr(-0.8, 0.8); it.z = h.z + rr(-0.8, 0.8); it.y = 0; it.pick = true; }
      pop('SUITCASE EXPLOSION', h.x, 1.4, h.z, 'good'); later(1.2, () => humanSay(h, 'NOOO. Everything is EVERYWHERE.'));
      h.plan = h.plan.slice(0, 2); S.tasks[h.id].unshift('close');   // keep the stumble, drop the rest of the walk: repack first
    }
  },
  taxiGo() {
    const S = this.S; if (S.left) return;
    if (S.ready[0] && S.ready[1]) { S.left = true; for (const h of HUM) { setPlan(h, 'leave', [stepSpot('frontDoor'), stepDo(() => { h.hidden = true; })], 5); } humanSay(HUM[0], 'Bye, buddy! Kyle will be here at noon!'); later(3.5, () => finishLesson(false, 'left')); return; }
    S.missed = true; objDone('missed'); AU.honk(); pop('THE TAXI LEFT', P(2.9, 3.8)[0], 2.0, P(2.9, 3.8)[1], 'good');
    humanSay(HUM[1], 'The taxi... LEFT?!'); later(2, () => humanSay(HUM[0], 'We could get another one... in an hour... and miss the flight...'));
    later(4.2, () => { const g = HUM.find(h => h.guilt >= 30) || (CAT.sit && CAT.sit.kind === 'lap' ? CAT.sit.ref : null); if (g) { humanSay(g, 'Maybe we should just stay home.'); extraDone('home'); } else humanSay(HUM[1], 'Unbelievable. Okay. We rebook.'); });
    later(7.5, () => finishLesson(allDone(), 'time'));
  },
  onDeadline() { if (!this.S.missed && !this.S.left) this.taxiGo(); },
  context() {
    const c = CAT, S = this.S;
    if (c.carry && c.carry.item.name === 'PASSPORT') for (const p of PASS_HIDES) if (c.y < 0.1 && catNear(p.x, p.z, 0.6)) return { mis: { label: p.label, fn: () => { const it = catDrop(); it.st = 'hidden'; it.pick = false; S.hidden = { it, spot: p.id }; pop('HIDDEN', p.x, 0.4, p.z, 'good'); narr('MANUAL: Passport hidden. Now wait for someone to need it.', 'hidpass'); } } };
    const cc = carryContext(this); if (cc) return { mis: cc, charm: null };
    for (const k in SUIT) if (S.open[k] && !SUIT[k].atDoor && catNear(SUIT[k].x, SUIT[k].z, 0.6) && c.y > 0.5 && !this.catInSuit(k)) return { charm: { label: 'GET IN THE SUITCASE', fn: () => { catSit('box', null, SUIT[k].x, SUIT[k].z, 0.62, c.h); pop('PACKED', SUIT[k].x, 1.1, SUIT[k].z, 'cat'); for (const h of HUM) if (humanSees(h)) say(h, ['He is in the suitcase.', 'Do NOT get in the-- he is in the suitcase.'], 'insuit', 6); } } };
    return null;
  },
  onPick(it) { if (it.name === 'SOCK') { this.S.stolen++; } },
  draw() {
    const S = this.S;
    for (const k in SUIT) { const s = SUIT[k], open = S.open[k], col = C(k === 'suitM' ? '#3f6fb0' : '#c9546a');
      const carrier = HUM.find(h => S.carryCase[h.id] === k);
      if (carrier) { const p = humanHand(carrier, 0); box(p[0], p[1] - 0.2, p[2], 0.2, 0.42, 0.55, col); continue; }
      if (s.atDoor) { const [dx0, dz0] = P(2.9, 3.8), x = dx0 + (k === 'suitD' ? 0.75 : -0.75); box(x, 0.28, dz0, 0.24, 0.5, 0.6, col); continue; }
      box(s.x, 0.6, s.z, 0.78, 0.1, 0.84, col); if (open) { put('box', s.x, 0.85, s.z - 0.45, 0, 1.3, 0, 0.78, 0.04, 0.5, col); box(s.x, 0.655, s.z, 0.68, 0.01, 0.74, C('#e9e4d8')); } else box(s.x, 0.68, s.z, 0.8, 0.06, 0.86, shade(col, 0.85)); }
    for (const it of this.items) if (it.st === 'held' && it.by) { const p = humanHand(it.by, 0); it.draw(p[0], p[1] - 0.03, p[2], 0); }
    if (S.hidden) { const p = PASS_HIDES.find(q => q.id === S.hidden.spot); put('box', p.x, 0.008, p.z + (p.id === 'fridge' ? -0.08 : 0), 0.3, 0, 0, 0.09, 0.016, 0.06, C('#1f3a6a')); }   // a corner sticking out
    TGT = SET.dynN; put('quad', P(2.74, -3.735)[0], 1.3, P(2.74, -3.735)[1], 0, 0, 0, 0.16, 0.16, 1, C('#ffffff', 0.4), ATLAS.rects.note); TGT = SET.dyn;   // the cat-sitter note on the fridge
  },
  staffStatus(h) { const t = this.task(h); return h.planName === 'dawdle' ? 'dawdling' : this.S.search ? 'SEARCHING' : this.S.ready[h.id] ? 'READY TO LEAVE' : t ? { shower: 'in the shower', breakfast: 'breakfast', dress: 'getting dressed', pack: 'packing', passports: 'getting passports', note: 'writing a note', close: 'closing the suitcase', carry: 'carrying the suitcase', lock: 'locking up', wait: 'waiting by the door' }[t] : null; },
  status() { const S = this.S; return S.missed ? 'THEY MISSED THE TAXI' : (S.ready[0] && S.ready[1]) ? 'BOTH READY TO LEAVE' : 'TASKS LEFT  Marcus ' + S.tasks[0].length + '  Dana ' + S.tasks[1].length; }
});

const STORY_HOLIDAYS = [L_BIRD, L_TREE, L_VACATION];

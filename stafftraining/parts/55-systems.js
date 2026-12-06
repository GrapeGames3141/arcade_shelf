// ---------- shared systems for lessons 7-18: story lessons, clock events, carrying things, squirming free, chapters ----------
const CHAPTERS = [
  { id: 'basic', title: 'BASIC TRAINING', cert: 'CERTIFICATE OF STAFF COMPETENCE', line: 'have completed Basic Training and may continue in their positions, pending weekly review.',
    tips: ['Breakfast is now at 5.', 'Laptops are furniture.', 'Doors are a suggestion.', 'Fetch is their favourite game.', 'The bed is 70% yours. The other 30% is under negotiation.'] },
  { id: 'everyday', title: 'EVERYDAY LIFE', cert: 'CERTIFICATE OF DOMESTIC ORDER', line: 'have accepted gifts, bathroom supervision, meeting attendance, the couch arrangement, the Disc and the myth of the carrier.',
    tips: ['Gifts are received with screaming, as is proper.', 'The bathroom door is now a formality.', 'You attend all meetings.', 'The couch has a cat blanket. It is yours.', 'They no longer say the word "vet" out loud.'] },
  { id: 'company', title: 'COMPANY', cert: 'CERTIFICATE OF HOSPITALITY', line: 'have hosted a dog, a small human and a man who was not a cat person, and every one of them left loving you.',
    tips: ['The dog took the blame. The dog was happy to.', 'The small human fell asleep first.', 'Greg sends photos.'] },
  { id: 'holidays', title: 'HOLIDAYS', cert: 'CERTIFICATE OF HOLIDAY SPIRIT', line: 'cooked a bird, raised a tree and tried to leave. They will not try to leave again.',
    tips: ['Grandpa Lou is on your side.', 'The tree is in the bathtub.', 'Staff do not take vacations.'] }
];
const T = (h, m) => h * 60 + m;   // clock minutes

// story(o): a lesson for chapters 2-4. Adds clock events, carried items, visitor chips, a draw hook and squirming free.
function story(o) {
  const L = baseLesson(Object.assign({
    story: true, scene: {}, events: [], items: [], wriggleNeed: 0,
    update(dt) {
      while (this.evI < this.events.length && G.clock >= this.events[this.evI][0]) { const e = this.events[this.evI++]; e[1].call(this); }
      for (const it of this.items) if (it.st === 'cat' && (CAT.mode === 'held' || CAT.mode === 'flee')) catDrop(true);   // dropped when grabbed or spooked
      if (this.wrig && CAT.mode !== 'held') this.wrig = null;
      if (this.tick) this.tick(dt);
    },
    onWriggle() {
      const need = typeof this.wriggleNeed === 'function' ? this.wriggleNeed() : this.wriggleNeed; if (!need) return;
      if (!this.wrig || this.wrig.by !== CAT.heldBy) this.wrig = { n: 0, by: CAT.heldBy };
      this.wrig.n++; pop(this.wrig.n >= need ? 'SQUIRMED FREE!' : 'squirm', CAT.x, CAT.y + 0.5, CAT.z, this.wrig.n >= need ? 'good' : 'cat'); AU.mrow();
      if (this.wrig.by && this.wrig.by.awake) this.wrig.by.patience -= 3;
      narr('MANUAL: Held against your will? Press JUMP over and over. Become liquid.', 'wriggle');
      if (this.wrig.n >= need) { const h = this.wrig.by; catEscape(h); this.wrig = null; if (this.onEscape) this.onEscape(h); }
    },
    draw() { for (const it of this.items) if (it.st === 'world') it.draw(it.x, it.y, it.z, it.h || 0); if (this.drawScene) this.drawScene(); },
    visChip(v) { return { label: 'PATIENCE', val: v.patience, status: v.status || '' }; }
  }, o));
  if (o.draw) { L.drawScene = o.draw; L.draw = function () { for (const it of this.items) if (it.st === 'world') it.draw(it.x, it.y, it.z, it.h || 0); this.drawScene(); }; }   // carried items always draw
  const setup = L.setup;
  L.setup = function () { this.evI = 0; this.items = []; this.wrig = null; setup.call(this); };
  return L;
}

// ---- carrying things in the mouth ----
function makeItem(o) { return Object.assign({ st: 'world', x: 0, y: 0, z: 0, h: 0, name: 'THING', pick: true }, o); }
function catMouth() { return [CAT.x + Math.sin(CAT.h) * 0.42, CAT.y + 0.24, CAT.z + Math.cos(CAT.h) * 0.42]; }
function catPick(it) { it.st = 'cat'; CAT.carry = { item: it, drawMouth: () => it.draw(0, -0.03, 0, 0, true) }; AU.pat(); pop(it.name.toLowerCase(), CAT.x, CAT.y + 0.5, CAT.z, 'cat'); }
// drop where the mouth is, onto whatever is under it (or the floor); returns the item
function catDrop(quiet) {
  if (!CAT.carry) return null; const it = CAT.carry.item, m = catMouth(); CAT.carry = null;
  const p = { x: m[0], z: m[2] }; if (!pathClear(CAT.x, CAT.z, p.x, p.z)) { p.x = CAT.x; p.z = CAT.z; }
  it.st = 'world'; it.x = p.x; it.z = p.z; it.y = supportAt(p.x, p.z, CAT.y + 0.05).y; it.h = CAT.h; it.spot = null;
  if (!quiet) AU.pat(); return it;
}
// a context entry for picking up the nearest item, or dropping the one carried (label from the lesson)
function carryContext(L) {
  const c = CAT;
  if (c.carry) { const it = c.carry.item, d = L.dropAt ? L.dropAt(it) : null; return d || { label: 'DROP ' + it.name, fn: () => { const x = catDrop(); if (L.onDrop) L.onDrop(x, null); } }; }
  const m = catMouth(); let best = null, bd = 0.55;
  for (const it of L.items) { if (it.st !== 'world' || !it.pick || Math.abs(it.y - c.y) > 0.35) continue; const d = Math.min(d2(m[0], m[2], it.x, it.z), d2(c.x, c.z, it.x, it.z)); if (d < bd) { bd = d; best = it; } }
  if (best) return { label: 'PICK UP ' + best.name, fn: () => { catPick(best); if (L.onPick) L.onPick(best); } };
  return null;
}

// ---- squirming free from whoever holds the cat ----
function catEscape(h) {
  if (!h || CAT.heldBy !== h) return; const p = { x: h.x + Math.sin(h.h) * 0.45, z: h.z + Math.cos(h.h) * 0.45 }; collideCat(p, CATK.R, 0);
  CAT.x = p.x; CAT.z = p.z; CAT.y = 0; CAT.heldBy = null; h.carry = null; CAT.mode = 'flee'; CAT.flee = { t: 1.0, x: h.x, z: h.z };
  setPlan(h, 'escaped', [stepPose('shrug', 1.0)], 1);
}
// carry the cat somewhere (a visitor or a staffer); onDown runs after it is set down. Returns false if the cat cannot be reached.
function planCarryCat(h, dest, o) {
  o = o || {};
  setPlan(h, 'carry', [o.sayGo ? stepSay(o.sayGo) : stepWait(0.1), stepChase(o.reach || 1.3, o.chaseMax || 8, o.speed || 1.9), stepFaceCat(), stepPose('reach', 0.25), stepDo(() => {
    if (!h.chaseOk || !catReachable() || d2(h.x, h.z, CAT.x, CAT.z) > (o.reach || 1.3) + 0.4) { if (o.onMiss) o.onMiss(); h.plan.length = 0; return; }
    if (CAT.sit) { const s = CAT.sit; CAT.sit = null; onCatLeftSit(s); } CAT.mode = 'held'; CAT.heldBy = h; CAT.act = null; CAT.jump = null; CAT.zoomT = 0; h.carry = 'cat'; AU.mrow();
    if (o.sayHold) humanSay(h, o.sayHold); if (o.indignity) indignity(o.indignity); if (o.onGrab) o.onGrab();
    h.plan.unshift(dest ? stepGo(dest.x, dest.z, { sp: o.walk || 1.6 }) : stepWait(o.hold || 4, 'carry'));
  }), stepPose('bend', 0.4), stepDo(() => { if (CAT.heldBy !== h) return; const p = { x: h.x + Math.sin(h.h) * 0.5, z: h.z + Math.cos(h.h) * 0.5 }; collideCat(p, CATK.R, 0); CAT.x = p.x; CAT.z = p.z; CAT.y = 0; CAT.mode = 'free'; CAT.heldBy = null; h.carry = null; if (o.sayDone) humanSay(h, o.sayDone); if (o.onDown) o.onDown(); })], o.pri || 3);
  return true;
}
// people near a point who could see it happen (staff and visitors)
function witnesses(x, z, r) { return HUM.concat(VIS).filter(h => h.awake && !h.hidden && h.kind !== 'dog' && d2(h.x, h.z, x, z) < r && losClear(h.x, h.z, x, z)); }
const everyone = () => HUM.concat(VIS);
function catOn(id) { const f = supportAt(CAT.x, CAT.z, CAT.y + 0.05).f; return f && (Array.isArray(id) ? id.includes(f.id) : f.id === id) && CAT.mode !== 'jump'; }
function catSitting(kinds) { return CAT.mode === 'sit' && (!kinds || kinds.includes(CAT.sit.kind)); }

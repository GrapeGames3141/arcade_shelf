// ---------- Good Help: the five lessons ----------
// Shared helpers for Gail's routines
const bedSide = (x, k = 'bulb', side = -1) => { const b = BEDS[k]; return [clamp(x, b.x0 + 0.3, b.x1 - 0.3), side < 0 ? b.z0 - 0.5 : b.z1 + 0.5]; };
function gailBase(x, z, h) {
  Object.assign(GAIL, { x, z, y: 0, h, pat: 80, request: null, task: '', handItem: null, stinky: 0, chase: 0, visible: true, active: true, hat: 'sun', soak: 0, bub: null, look: null, pose: 'stand', slow: 1, noCollide: false });
  setPlan(GAIL, '', [], 0); S.hatOff = false;
}
function plantSlot(slot) { slot.state = 'planted'; if (slot.item) { slot.item.gone = true; if (GAIL.handItem === slot.item) GAIL.handItem = null; slot.item = null; } AU.sfx('pat', slot.x, slot.z); }
// Gail's bulb routine: plant empty slots, pick up dug bulbs lying around and replant them
function bulbRoutine(h) {
  const empty = BULBS.find(b => b.state === 'empty');
  if (empty) {
    const [x, z] = bedSide(empty.x); h.task = 'Planting bulbs';
    setPlan(h, 'plant', [st.go(x, z), st.face(empty.x, empty.z), st.pose('kneel', 2.6), st.do(() => { if (empty.state === 'empty') plantSlot(empty); })], 1);
    return true;
  }
  const lost = BULBS.find(b => b.state === 'dug' && b.item && !b.item.holder && !b.item.gone);
  if (lost) {
    const it = lost.item; h.task = 'Replanting. Again.';
    setPlan(h, 'fetchbulb', [st.say(pick(['Who dug this up?', 'Tucker...', 'Unbelievable.'])), st.go(it.x, it.z, { near: 0.6 }), st.pose('crouch', 0.7),
      st.do(() => { if (!it.holder && !it.gone) { handTo(h, it); lost.state = 'empty'; lost.item = it; } })], 1);
    return true;
  }
  return false;
}
function idleWeeding(h, k) {
  const keys = k ? [k] : ['veg1', 'veg2', 'veg3', 'bulb'], key = pick(keys), b = BEDS[key], x = rr(b.x0 + 0.5, b.x1 - 0.5), side = rnd() < 0.5 ? -1 : 1, [px, pz] = bedSide(x, key, side);
  h.task = 'Weeding ' + b.name;
  setPlan(h, 'weed', [st.go(px, pz), st.face(x, (b.z0 + b.z1) / 2), st.pose('kneel', rr(4, 7)), st.pose('stand', 0.6)], 0);
}
function coffeeBreak(h, then) {
  h.task = 'Coffee'; setPlan(h, 'coffee', [st.say('Coffee. Stay out of trouble.'), st.go(SPOT.door[0], -11.2), st.do(() => { h.visible = false; h.planName = 'coffeeIn'; }), st.wait(9), st.do(() => { h.visible = true; h.x = SPOT.door[0]; h.z = -11.0; }), st.go(SPOT.bench[0], SPOT.bench[1] + 0.2), st.face(0, 0), st.pose('sit', 6), st.do(() => then && then(h))], 2);
}
const noPorchExtra = { id: 'noporch', text: 'Never sent to the porch' };
const noPorchCheck = win => { if (win && S.porch === 0) OBJ.done('noporch'); };
const patBonus = () => clamp(GAIL.pat / 25, 0, 4);

const LESSONS = [
  // ---------------------------------------------------------------- 1
  {
    id: 'bulbs', title: 'Bulb Planting', section: 'SPRING',
    time: { start: 8 * 60, end: 8 * 60 + 40, rate: 0.18 },
    rule: 'Gail is planting tulip bulbs. She will put them in the ground. You will check that they are still there. It is a system.',
    tips: ['PAWS digs. Dig right where a bulb went in and it comes up for inspection.', 'MOUTH picks things up. Bring a bulb back to Gail and she will plant it again. Teamwork.', 'If Gail runs out of patience she marches you to the porch. Dogs are faster than gardeners.', 'PUPPY EYES (MOUTH, next to Gail) buys back patience, about once every twelve seconds.'],
    obj: [{ id: 'inspect', text: 'Inspect her bulbs {n}', need: 6 }, { id: 'return', text: 'Return bulbs to Gail {n}', need: 3 }],
    extra: [{ id: 'trowel', text: 'Fetch the trowel when she asks' }, { id: 'aerate', text: 'Aerate the lawn: dig holes {n}', need: 8 }, noPorchExtra],
    intro: 'Gail has a bag of bulbs and a plan. You have a nose and no plan. Perfect.',
    setup() {
      setSky('morning'); resetPlants(0);
      dogReset(-2, -8, 0.15); gailBase(-10, 7.2, Math.PI);
      makeItem('trowel', -9.0, 3.6); makeItem('ball', 3, -4); makeItem('stick', -5.8, -2.0);
      this.asked = false; this.coffee = false;
      GAIL.schedule = h => {
        if (bulbRoutine(h)) return;
        if (!this.coffee && G.clock > 8 * 60 + 12) { this.coffee = true; coffeeBreak(h); return; }
        idleWeeding(h, 'bulb');
      };
    },
    tick(dt) {
      if (!this.asked && G.clock > 8 * 60 + 8 && GAIL.visible && GAIL.chase <= 0) {
        this.asked = true; GAIL.request = { kind: 'trowel' }; hsay(GAIL, 'Now where is my trowel? Tucker! Fetch the trowel!'); narr('A request. Gail wants the trowel. It is by the shed, probably.');
      }
    },
    onDugBulb() { OBJ.inc('inspect'); },
    onDig(x, z, bed) { if (!bed) { OBJ.inc('aerate'); S.holesAsked += 0; } },
    onGive(it, h) {
      if (h === GAIL && it.kind === 'bulb' && it.slot) {
        handTo(GAIL, it); it.slot.state = 'empty'; it.slot.item = it; OBJ.inc('return'); S.help += 30;
        hsay(GAIL, pick(['...Thank you? I just planted that.', 'Oh. Yes. That one. Thank you.', 'You are returning my own bulb. To me.', 'Good boy...? I think?']));
        GAIL.pat = clamp(GAIL.pat + 4, 0, 100); setPlan(GAIL, '', [], 0); return true;
      }
      return false;
    },
    onFetched(it) { if (it.kind === 'trowel') OBJ.done('trowel'); },
    beforeEnd: noPorchCheck, bonus: patBonus,
    endText: 'Bulbs inspected and returned. Gail planted 8 bulbs and then planted several of them again, which is practice.'
  },
  // ---------------------------------------------------------------- 2
  {
    id: 'water', title: 'Watering Day', section: 'SUMMER',
    time: { start: 18 * 60 + 30, end: 19 * 60 + 10, rate: 0.17 },
    rule: 'Gail waters the garden every evening with a hose. The hose has water in it. You have a mouth. Somebody should take charge.',
    tips: ['TUG THE HOSE (MOUTH, close to the hose while Gail holds it) makes her drop the nozzle.', 'Hold the nozzle in your mouth and the water goes where you look.', 'SIT ON THE HOSE while she waters. She will look into the nozzle to see what is wrong. Then stand up.', 'Mr. Pruitt is grilling next door. The fence is tall. Water arcs.'],
    obj: [{ id: 'grab', text: 'Take over the hose (grab the nozzle)' }, { id: 'kink', text: 'Kink the hose, then let her check the nozzle' }, { id: 'things', text: 'Water things {n}', need: 3 }],
    extra: [{ id: 'pruitt', text: 'Water Mr. Pruitt over the fence' }, { id: 'veg', text: 'Water all three vegetable beds yourself' }, noPorchExtra],
    intro: 'The hose is on. Gail thinks she is in charge of it. Let us see.',
    setup() {
      setSky('evening'); resetPlants(8);
      dogReset(-1, -7, 0.1); gailBase(-5.4, -10.6, Math.PI);
      hoseReset(true); const nz = makeItem('nozzle', -5.4, -10.4, { noGrab: false }); HOSE.nozzle = nz; handTo(GAIL, nz); nz.keep = true;
      this.kinkT = 0; this.peered = false; this.things = new Set(); this.vegHit = {};
      makeItem('ball', 2, 3); makeItem('gnome', SPOT.gnome[0], SPOT.gnome[1]); ITEMS[ITEMS.length - 1].noGrab = true;
      const L = this;
      WTARGETS.length = 0;
      const tg = (id, label, pos, r, need, done) => WTARGETS.push({ id, label, pos, r, need, done, wet: 0 });
      tg('gail', 'GAIL', () => GAIL.visible ? [GAIL.x, 1.7, GAIL.z] : null, 0.55, 6, () => { });
      tg('gnome', 'THE GNOME', () => [SPOT.gnome[0], 0.3, SPOT.gnome[1]], 0.45, 5);
      tg('bath', 'THE BIRD BATH', () => [SPOT.birdbath[0], 0.95, SPOT.birdbath[1]], 0.6, 5);
      tg('window', 'THE KITCHEN WINDOW', () => [3.6, 1.9, -12.0], 1.0, 6);
      tg('pruitt', 'MR. PRUITT', () => [PRUITT.x, 1.15, PRUITT.z], 0.8, 4);
      tg('grill', 'THE GRILL', () => [SPOT.grill[0], 1.0, SPOT.grill[1]], 0.7, 5);
      PRUITT.visible = true; PRUITT.active = true; PRUITT.x = SPOT.pruitt[0]; PRUITT.z = SPOT.pruitt[1]; PRUITT.h = Math.PI * 1.1; setPlan(PRUITT, '', [], 0); PRUITT.soak = 0;
      const beds = ['veg1', 'veg2', 'veg3', 'bulb']; this.bi = 0;
      GAIL.schedule = h => {
        const nz = HOSE.nozzle;
        if (nz.holder !== h) {
          h.task = 'Wants the hose back'; HOSE.squeeze = false;
          if (!nz.holder) { setPlan(h, 'getnz', [st.go(nz.x, nz.z, { near: 0.7 }), st.pose('crouch', 0.5), st.do(() => { if (!nz.holder) { handTo(h, nz); hsay(h, 'Mine.'); } })], 1); return; }
          setPlan(h, 'chasenz', [st.say(pick(['Give. Give it.', 'Tucker, drop it.', 'That is not a toy!'])), st.until((hh, dt) => {
            if (nz.holder !== 'dog') return true;
            const d = d2(hh.x, hh.z, DOG.x, DOG.z); if (d < 1.0) { handTo(hh, nz); DOG.carry = null; hsay(hh, 'Thank you.'); AU.sfx('grab', hh.x, hh.z); return true; }
            hh.h = angAppr(hh.h, angTo(hh.x, hh.z, DOG.x, DOG.z), dt * 6); const sp = hh.walkSpd * 1.5; hh.x += Math.sin(hh.h) * sp * dt; hh.z += Math.cos(hh.h) * sp * dt; hh.spd = sp; humanCollide(hh); return false;
          }, 'stand', 8), st.pose('shrug', 1)], 1);
          return;
        }
        if (!HOSE.on) { setPlan(h, 'spigot', [st.go(SPOT.spigot[0], -11.0), st.face(SPOT.spigot[0], -12), st.pose('crouch', 0.8), st.do(() => { HOSE.on = true; AU.sfx('squeak2'); })], 1); return; }
        const k = beds[L.bi++ % beds.length], b = BEDS[k], cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2, side = k === 'bulb' ? -1 : 1, [px, pz] = [cx + rr(-1, 1), side < 0 ? b.z0 - 1.6 : b.z1 + 1.6];
        h.task = 'Watering ' + b.name;
        setPlan(h, 'water', [st.go(px, pz), st.face(cx, cz), st.do(hh => { HOSE.squeeze = true; hh.wt = 0; }), st.until((hh, dt) => { hh.pose = HOSE.peer > 0 ? 'look' : 'water'; if (!HOSE.kinked && HOSE.peer <= 0) hh.wt += dt; return hh.wt > 7; }, 'water', 40), st.do(() => { HOSE.squeeze = false; })], 1);
      };
    },
    tick(dt) {
      // kink -> Gail checks the nozzle
      if (HOSE.kinked && HOSE.nozzle.holder === GAIL && HOSE.squeeze && HOSE.peer <= 0) {
        this.kinkT += dt;
        if (this.kinkT > 1.1) { HOSE.peer = 4.5; hsay(GAIL, pick(['Huh? Where did the water go?', 'Hm? Is it clogged?', 'What on earth...?'])); narr('She is looking into the nozzle. Now would be a good time to stand up.'); }
      } else if (!HOSE.kinked) this.kinkT = 0;
      if (HOSE.peer > 0) { HOSE.peer -= dt; GAIL.pose = 'look'; if (HOSE.peer <= 0 && !this.splashed) { hsay(GAIL, 'Tucker. Off the hose.'); if (DOG.mode === 'sit' && DOG.sitWhy === 'hose') { DOG.mode = 'walk'; DOG.sitWhy = ''; } } }
      if (PRUITT.soak > 0.5 && !this.pr) { }
    },
    onSoak(id) {
      if (id === 'gail') {
        if (HOSE.peer > 0 || HOSE.nozzle.holder === GAIL) {
          this.splashed = true; OBJ.done('kink'); GAIL.soak = 1;
          // a face full of water: she drops it and spends a good while spluttering and wringing out her hat
          this.dropNozzle(rr(0.8, 1.3), [st.pose('soaked', 1.6), st.say('PFFT! TUCKER!'), st.pose('soaked', 2.2), st.say(pick(['I am DRENCHED.', 'Up my NOSE, Tucker.', 'My good hat!'])), st.pose('facepalm', 2.2)]);
          gailReact('splash', { silent: true }); narr('Classic. The oldest trick in the book, and you wrote it. The hose is all yours for a bit.'); later(2.5, () => this.splashed = false);
        }
        else { GAIL.soak = 1; gailReact('soaked'); }
        this.things.add('gail');
      } else if (HOSE.nozzle.holder === 'dog') {
        this.things.add(id);
        if (id === 'pruitt') { OBJ.done('pruitt'); PRUITT.soak = 1; hsay(PRUITT, 'HEY! GAIL! YOUR DOG!'); later(1.6, () => hsay(GAIL, 'Sorry, Walt! He\'s... helping!')); gailReact('pruitt', { silent: true }); }
        if (id === 'window') later(0.6, () => narr('The kitchen window is now very clean on the outside. You are welcome.'));
      }
      OBJ.set('things', this.things.size);
      // re-arm targets so they can be watered again (only first soaks count)
      const t = WTARGETS.find(t => t.id === id); if (t) t.wet = -999;
    },
    onBedWater(b) { if (['veg1', 'veg2', 'veg3'].every(k => (S.soaked['bed:' + k] || 0) >= 15)) { if (!OBJ.isDone('veg')) { OBJ.done('veg'); later(0.5, () => hsay(GAIL, '...Did he just water the vegetables? Properly?')); } } },
    onGrab(it) { if (it.kind === 'nozzle') { OBJ.done('grab'); hsay(GAIL, 'Tucker! That is not yours!'); } },
    onStand(why) { if (why === 'hose' && HOSE.peer > 0) { /* water returns; the drops do the rest */ } },
    context(cx) {
      // hose actions
      if (!DOG.carry && HOSE.nozzle.holder === GAIL && !dogBusy()) {
        let near = 1e9, ni = 0; for (let i = 2; i < HOSE.n - 3; i++) { const p = HOSE.P[i], dd = d2(p[0], p[2], DOG.x, DOG.z); if (dd < near) { near = dd; ni = i; } }
        if (near < 0.55 && HOSE.squeeze) cx.b = { label: 'SIT ON THE HOSE', fn: () => dogSit('hose') };
        else if (near < 0.8) cx.b = { label: 'TUG THE HOSE', fn: () => this.tug() };
      }
      return cx;
    },
    // Gail loses the nozzle for a while: it lands away from her, thrashes, and she needs a few seconds before she goes after it
    dropNozzle(fling, plan) {
      const nz = HOSE.nozzle; if (nz.holder !== GAIL) return;
      const a = angTo(GAIL.x, GAIL.z, DOG.x, DOG.z) + rr(-0.5, 0.5);
      nz.holder = null; GAIL.handItem = null; nz.x = GAIL.x + Math.sin(a) * fling; nz.z = GAIL.z + Math.cos(a) * fling; nz.y = 0; HOSE.squeeze = false; HOSE.wild = Math.max(HOSE.wild, 3);
      HOSE.peer = 0; setPlan(GAIL, 'lost', plan, 3);
    },
    tug() {
      if (HOSE.nozzle.holder !== GAIL) return;
      this.dropNozzle(rr(1.6, 2.4), [st.pose('shrug', 1.5), st.say(pick(['Whoa! TUCKER!', 'HEY!', 'Tucker, LET GO!'])), st.pose('stomp', 1.3), st.pose('angry', 2.0)]);
      AU.sfx('tug'); S.help += 10; gailReact('tug', { silent: true });
      narr('The hose is loose and it has opinions. Grab the nozzle while she is busy being upset.');
    },
    beforeEnd(win) { noPorchCheck(win); },
    bonus: patBonus,
    endText: 'Everything that needed watering was watered, plus several things that did not. Gail took a shower with her clothes on, outdoors, at your suggestion.'
  },
  // ---------------------------------------------------------------- 3
  {
    id: 'pests', title: 'Pest Control', section: 'SUMMER',
    time: { start: 9 * 60, end: 9 * 60 + 45, rate: 0.19 },
    rule: 'There is a mole under the lawn and rabbits at the lettuce. Gail has put you in charge of security. She may regret the wording.',
    tips: ['A molehill that rumbles and puffs dirt is where the mole is about to pop up. Get there, and DIG (PAWS) on it while its head is up. Barking near it makes it duck.', 'Bark at rabbits, or run at them, and they leave.', 'The gnome has been watching you for years. Carry it somewhere quiet and bury it (PAWS while carrying).', 'Digging the lawn is allowed today. Gail said "whatever it takes". You heard her.'],
    obj: [{ id: 'mole', text: 'Catch the mole {n}', need: 3 }, { id: 'rabbit', text: 'Chase off rabbits {n}', need: 4 }, { id: 'gnome', text: 'Neutralise the gnome (bury it)' }],
    extra: [{ id: 'lettuce', text: 'Save the lettuce (over half left)' }, { id: 'glove', text: 'Bury Gail\'s glove too' }, noPorchExtra],
    intro: 'Gail: "Tucker, you\'re on pest duty. Whatever it takes." Whatever. It. Takes.',
    digOk: true,
    setup() {
      setSky('morning'); resetPlants(8); moleReset(true); RABBITS.length = 0;
      dogReset(0, -7, 0); gailBase(7, -3.2, 0);
      makeItem('gnome', SPOT.gnome[0], SPOT.gnome[1], { h: Math.PI }); makeItem('ball', -3, -5); makeItem('stick', -6.5, -1.9);
      this.rT = 4; this.gloveDone = false;
      GAIL.schedule = h => {
        if (!this.gloveDone && G.clock > 9 * 60 + 14) { this.gloveDone = true; setPlan(h, 'glove', [st.go(SPOT.birdbath[0] + 0.8, SPOT.birdbath[1] + 0.3), st.say('Too hot for gloves.'), st.pose('crouch', 0.6), st.do(() => { makeItem('glove', SPOT.birdbath[0] + 0.45, SPOT.birdbath[1] + 0.55); h.glove = null; narr('Gail took her gloves off. One is on the ground. Just saying.'); })], 1); return; }
        idleWeeding(h, pick(['veg1', 'veg2', 'veg3']));
      };
    },
    tick(dt) {
      this.rT -= dt;
      if (this.rT <= 0) { this.rT = rr(9, 14); if (RABBITS.filter(r => r.state !== 'flee').length < 2) { spawnRabbit(); narr(pick(['Rabbit at the lettuce.', 'Another rabbit. They are organised.', 'Rabbit inbound.'])); } }
      if (rnd() < dt * 0.05 && RABBITS.some(r => r.state === 'eat')) hsay(GAIL, pick(['Tucker! The rabbits!', 'My lettuce!']));
    },
    onMole() { OBJ.inc('mole'); }, onRabbit() { OBJ.inc('rabbit'); },
    onBury(it) {
      if (it.kind === 'gnome') { OBJ.done('gnome'); narr('The gnome has been neutralised. A tiny red hat marks the spot.'); if (gailSees(16)) later(1, () => hsay(GAIL, 'Was that my mother\'s gnome?')); }
      if (it.kind === 'glove') OBJ.done('glove');
    },
    beforeEnd(win) { noPorchCheck(win); if (win && lettuceLeft() > 0.5) OBJ.done('lettuce'); },
    bonus: patBonus,
    statLine: () => `LETTUCE ${Math.round(lettuceLeft() * 100)}%`,
    endText: 'The mole has been caught three times and released three times, which is called a relationship. The lawn now has drainage.'
  },
  // ---------------------------------------------------------------- 4
  {
    id: 'compost', title: 'Compost Day', section: 'AUTUMN',
    time: { start: 14 * 60, end: 14 * 60 + 40, rate: 0.18 },
    rule: 'Gail is turning the compost. Compost is a buffet, a spa and a perfume counter. She calls it "for the garden". So selfish.',
    tips: ['Stand in the compost bin: PAWS rolls in it. MOUTH eats a treasure.', 'JUMP at Gail while you smell like that to share the fragrance.', 'If Gail sees you stinky she will try to give you a bath. She has to catch you first.', 'After a bath you are wet. SHAKE OFF next to Gail is only fair.'],
    obj: [{ id: 'roll', text: 'Roll in the compost' }, { id: 'share', text: 'Share the fragrance with Gail {n}', need: 2 }, { id: 'eat', text: 'Eat compost treasures {n}', need: 3 }],
    extra: [{ id: 'nobath', text: 'Avoid the bath entirely' }, { id: 'shake', text: 'Shake off next to Gail after a bath' }, noPorchExtra],
    intro: 'The compost is open. The compost is ripe. The compost is calling your name.',
    compost: true,
    setup() {
      setSky('noon'); resetPlants(8);
      dogReset(-3, -6, -Math.PI / 2); gailBase(-11.8, -4.6, Math.PI);
      makeItem('stick', -6.6, -2.0); makeItem('ball', 4, 6);
      this.baths = 0; this.bathCd = 0; this.treasures = ['a banana peel', 'eggshells', 'some old cheese', 'coffee grounds', 'a mystery', 'an apple core', 'tea bags'];
      TUB.on = false;
      GAIL.schedule = h => {
        if (G.clock < 14 * 60 + 9) { h.task = 'Turning the compost'; setPlan(h, 'fork', [st.go(-11.8, -4.7), st.face(-11.8, -6.6), st.pose('broom', 6), st.pose('stand', 1)], 0); return; }
        idleWeeding(h);
      };
    },
    inCompost() { return DOG.x > COMPOST.x0 + 0.1 && DOG.x < COMPOST.x1 - 0.1 && DOG.z > COMPOST.z0 + 0.1 && DOG.z < COMPOST.z1 + 0.5; },
    context(cx) {
      if (this.inCompost() && !dogBusy()) {
        cx.a = { label: 'ROLL IN IT', fn: () => this.roll() };
        if (!DOG.carry) cx.b = { label: 'EAT A TREASURE', fn: () => this.eat() };
      }
      return cx;
    },
    roll() {
      dogSetMode('roll', 1.6, () => { DOG.stink = 1; DOG.mud = 1; DOG.wet = 0; OBJ.done('roll'); S.help += 25; pop(DOG.x, DOG.y + 1.1, DOG.z, 'FRAGRANT', 'cat'); });
      AU.sfx('roll', DOG.x, DOG.z); if (gailSees()) hsay(GAIL, 'No. No no no. Not the compost.');
    },
    eat() {
      const t = this.treasures[OBJ.have('eat') % this.treasures.length];
      dogSetMode('eat', 1.1, () => { OBJ.inc('eat'); S.help += 12; pop(DOG.x, DOG.y + 1.0, DOG.z, 'ATE ' + t.toUpperCase(), 'cat'); AU.sfx('chomp', DOG.x, DOG.z); if (gailSees()) gailReact('eat'); });
    },
    onFragrance() { OBJ.inc('share'); narr(pick(['Fragrance shared. Gail is now a little bit compost, too.', 'Sharing is caring.'])); },
    onShakeGail() { if (this.baths > 0) OBJ.done('shake'); },
    tick(dt) {
      this.bathCd -= dt;
      if (DOG.stink > 0.35 && GAIL.chase <= 0 && this.bathCd <= 0 && GAIL.planName !== 'bath' && gailSees(9)) this.startBath();
    },
    startBath() {
      const L = this; L.bathCd = 6; hsay(GAIL, 'Oh no. No no no. BATH. NOW.'); narr('Gail has smelled you. She is getting the tub.'); GAIL.task = 'Bath time';
      setPlan(GAIL, 'bath', [st.go(SPOT.spigot[0] + 1.2, -10.4, { run: true }), st.do(() => { TUB.on = true; }), st.say('Tucker! Come here. Good boy. Come here.'),
        st.until((h, dt) => {
          h.chaseT = (h.chaseT || 0) + dt;
          if (DOG.stink < 0.2) { h.chaseT = 0; return true; }
          const d = d2(h.x, h.z, DOG.x, DOG.z);
          if (d < 1.1 && DOG.y < 0.5) { h.chaseT = 0; L.bath(); return true; }
          if (h.chaseT > 15) { h.chaseT = 0; hsay(h, 'Fine. You live outside now.'); GAIL.pat = clamp(GAIL.pat - 8, 0, 100); L.bathCd = 25; return true; }
          h.h = angAppr(h.h, angTo(h.x, h.z, DOG.x, DOG.z), dt * 6); const sp = h.runSpd * 0.9; h.x += Math.sin(h.h) * sp * dt; h.z += Math.cos(h.h) * sp * dt; h.spd = sp; humanCollide(h); return false;
        }, 'stand', 30)], 6);
    },
    bath() {
      this.baths++; OBJ.fail('nobath');
      if (DOG.carry) dropItem(true);
      DOG.x = TUB.x; DOG.z = TUB.z; DOG.y = 0.25; DOG.h = 0; DOG.spd = 0; dogSetMode('bath', 4.5, () => { DOG.y = 0; DOG.stink = 0; DOG.mud = 0; DOG.wet = 1; DOG.x = TUB.x + 1.0; TUB.on = false; hsay(GAIL, 'There. A clean dog. Briefly.'); narr('Clean and wet. You know what wet dogs do.'); GAIL.stinky = 0; });
      hsay(GAIL, 'In you go. In. IN.'); AU.sfx('splash', TUB.x, TUB.z);
      setPlan(GAIL, 'scrub', [st.go(TUB.x - 0.8, TUB.z, { near: 0.3 }), st.face(TUB.x, TUB.z), st.pose('crouch', 4.4)], 7);
      camSnap = true;
    },
    beforeEnd(win) { noPorchCheck(win); if (win && this.baths === 0) OBJ.done('nobath'); },
    bonus: patBonus,
    endText: 'You rolled, you ate, you shared. Gail smells faintly of banana peel and has stopped asking why.'
  },
  // ---------------------------------------------------------------- 5
  {
    id: 'pumpkin', title: 'Prize Pumpkin Day', section: 'AUTUMN',
    time: { start: 10 * 60, end: 11 * 60, rate: 0.22 },
    rule: 'Gail\'s pumpkin is entered in the county fair. The judge visits at half past ten. Pickles, the goat next door, has entered it in lunch.',
    tips: ['Bark at Pickles from the side away from the fence gap and she runs home through it. From the other side she just scatters.', 'The judge accepts gifts. Find some. Anything counts if you carry it like it matters.', 'While the judge inspects the pumpkin, SIT PRETTY near him (MOUTH).', 'If the pumpkin gets eaten, the lesson is over.'],
    obj: [{ id: 'protect', text: 'Protect the pumpkin until judging' }, { id: 'gifts', text: 'Give the judge gifts {n}', need: 3 }, { id: 'sit', text: 'Sit pretty while the judge inspects' }],
    extra: [{ id: 'blue', text: 'Blue ribbon (pumpkin over 80% at judging)' }, { id: 'herd', text: 'Herd Pickles home through the gap {n}', need: 3 }, noPorchExtra],
    intro: 'Big day. The pumpkin is enormous. Pickles is aware of this.',
    setup() {
      setSky('noon'); resetPlants(8); PUMPKIN.on = true; PUMPKIN.hp = 1; PUMPKIN.bites = []; PUMPKIN.ribbon = false; goatReset(true); GOAT.wait = 14;
      dogReset(6, 4, 0.8); gailBase(9.2, 7.6, Math.PI / 2);
      makeItem('stick', -6.4, -1.8); makeItem('stick', 11.4, -8.4); makeItem('ball', -3.2, -6.0); makeItem('shoe', 2.6, -11.2); makeItem('trowel', -9.4, 3.8); makeItem('glove', 4.2, -0.4);
      JUDGE.visible = false; JUDGE.active = true; JUDGE.x = -17; JUDGE.z = 10.5; setPlan(JUDGE, '', [], 0); JUDGE.got = []; JUDGE.inspecting = false; JUDGE.schedule = null;
      this.judged = false; this.arrived = false; this.sitT = 0; DOG.ribbon = false;
      GAIL.schedule = h => {
        if (JUDGE.visible && !this.judged) { h.task = 'Nervous'; setPlan(h, 'stand', [st.go(PUMPKIN.x - 1.4, PUMPKIN.z - 1.4), st.face(JUDGE.x, JUDGE.z), st.pose(pick(['talk', 'clap', 'stand']), 3)], 0); return; }
        h.task = 'Polishing the pumpkin'; const a = rr(0, TAU); setPlan(h, 'polish', [st.go(PUMPKIN.x + Math.sin(a) * 1.4, PUMPKIN.z + Math.cos(a) * 1.4), st.face(PUMPKIN.x, PUMPKIN.z), st.pose('broom', 4)], 0);
      };
    },
    jumpTargets: () => JUDGE.visible ? [JUDGE] : [],
    context(cx) {
      const jd = JUDGE.visible ? d2(JUDGE.x, JUDGE.z, DOG.x, DOG.z) : 99;
      if (DOG.carry && jd < 2.0) cx.b = { label: 'GIFT ' + DOG.carry.name.toUpperCase(), fn: () => giveTo(JUDGE) };
      else if (!DOG.carry && jd < 3.0 && JUDGE.inspecting) cx.b = { label: 'SIT PRETTY', fn: () => dogSit('pretty') };
      return cx;
    },
    onGive(it, h) {
      if (h !== JUDGE) return false;
      handTo(JUDGE, it); JUDGE.got.push(it.kind); OBJ.inc('gifts'); S.help += 35; AU.sfx('aww', JUDGE.x, JUDGE.z);
      const L = { stick: 'A stick. Thank you. I suppose.', ball: 'Wet. Splendid.', shoe: 'Is this... someone\'s shoe?', trowel: 'Ah. A trowel. For judging, presumably.', glove: 'One glove. How mysterious.', gnome: 'Is this a bribe?', sunhat: 'I already have a hat, but thank you.', clipboard: 'That is MY clipboard.' };
      hsay(JUDGE, L[it.kind] || 'For me? How unusual.');
      later(1.8, () => { if (JUDGE.handItem === it) { JUDGE.handItem = null; it.gone = true; } });
      if (gailSees(14)) later(1.2, () => hsay(GAIL, pick(['Tucker! Leave the man alone!', 'I am so sorry, Mr. Bramwell.', 'He likes you!'])));
      return true;
    },
    onGreet(h) { if (h === JUDGE) { hsay(JUDGE, 'Good HEAVENS.'); GAIL.pat = clamp(GAIL.pat - 6, 0, 100); later(1, () => hsay(GAIL, 'TUCKER! Down!')); } },
    onHerd() { OBJ.inc('herd'); },
    chips: () => [{ name: 'PUMPKIN', st: GOAT.state === 'eat' ? 'Being eaten' : 'Enormous', bars: [['INTACT', PUMPKIN.hp, '']] }],
    tick(dt) {
      const L = this;
      if (GOAT.state === 'eat' && rnd() < dt * 0.25 && GAIL.chase <= 0) hsay(GAIL, pick(['Tucker! The GOAT!', 'Pickles! Shoo!', 'Not the pumpkin!']));
      if (PUMPKIN.hp <= 0) { endLesson(false, 'Pickles ate the entry. The judge wrote "goat" on his clipboard and left.'); return; }
      if (!L.arrived && G.clock >= 10 * 60 + 28) {
        L.arrived = true; JUDGE.visible = true; JUDGE.noCollide = true; narr('The judge has arrived. Mr. Bramwell. He has a clipboard and a hat.');
        setPlan(JUDGE, 'arrive', [st.go(-13.8, 10.5), st.do(h => h.noCollide = false), st.say('Mrs. Okafor! The pumpkin, I presume?'), st.go(PUMPKIN.x - 1.8, PUMPKIN.z + 0.4),
          st.do(h => { h.inspecting = true; narr('Inspection has begun. Posture matters.'); }),
          st.pose('clipboard', 4), st.go(PUMPKIN.x + 0.4, PUMPKIN.z + 1.8), st.face(PUMPKIN.x, PUMPKIN.z), st.pose('clipboard', 4), st.say('Hmm. HMM.'), st.go(PUMPKIN.x + 1.9, PUMPKIN.z), st.face(PUMPKIN.x, PUMPKIN.z), st.pose('clipboard', 5),
          st.go(PUMPKIN.x - 1.8, PUMPKIN.z + 0.4), st.face(PUMPKIN.x, PUMPKIN.z), st.until(() => G.clock >= 10 * 60 + 42, 'clipboard', 60),
          st.do(() => L.judge()), st.pose('talk', 4), st.until(() => G.clock >= 10 * 60 + 49, 'stand', 40), st.say('Good day to you both.'), st.go(-13.8, 10.5), st.do(h => h.noCollide = true), st.go(-17, 10.5), st.do(h => { h.visible = false; })], 3);
        JUDGE.schedule = h => setPlan(h, 'wait', [st.pose('stand', 2)], 0);
      }
      // sit pretty while inspected
      if (JUDGE.inspecting && DOG.mode === 'sit' && DOG.sitWhy === 'pretty' && d2(DOG.x, DOG.z, JUDGE.x, JUDGE.z) < 3.2) { L.sitT += dt; if (L.sitT > 3 && !OBJ.isDone('sit')) { OBJ.done('sit'); hsay(JUDGE, 'And what impeccable posture.'); JUDGE.look = { x: DOG.x, z: DOG.z }; } } else L.sitT = 0;
    },
    judge() {
      this.judged = true; JUDGE.inspecting = false;
      const hp = PUMPKIN.hp;
      if (hp > 0.4) OBJ.done('protect');
      if (hp > 0.8) { OBJ.done('blue'); PUMPKIN.ribbon = true; hsay(JUDGE, 'First prize, Mrs. Okafor! A blue ribbon!'); later(2.5, () => hsay(GAIL, 'Oh! OH! Thank you!')); }
      else if (hp > 0.4) { hsay(JUDGE, 'Third place. Partially eaten, but plucky.'); later(2.5, () => hsay(GAIL, 'Third! Well. Third is lovely.')); }
      else hsay(JUDGE, 'I am afraid this is mostly goat now.');
      later(5, () => { if (OBJ.get('gifts').have >= 2) { DOG.ribbon = true; hsay(JUDGE, 'And a special ribbon. For the dog. "Most Helpful."'); narr('Most Helpful. It is official. It is on a ribbon.'); } });
    },
    beforeEnd(win) { noPorchCheck(win); },
    bonus: () => patBonus() + (DOG.ribbon ? 2 : 0),
    endText: 'The pumpkin was judged. The goat was herded. The dog wore a ribbon for the rest of the day and slept in it.'
  }
];
// people who only appear in some lessons
const PRUITT = makeHuman({ name: 'Mr. Pruitt', skin: C('#d9a07a'), hair: C('#7a6a5a'), hairStyle: 'bald', top: C('#d24f4f'), bottom: C('#3a4d6b'), voice: 0.75, outside: true, visible: false, active: false, mustache: true });
PRUITT.schedule = h => setPlan(h, 'grill', [st.face(SPOT.grill[0], SPOT.grill[1]), st.pose(h.soak > 0.4 ? 'soaked' : 'hold', 4)], 0);
const JUDGE = makeHuman({ name: 'Mr. Bramwell', skin: C('#efc6a4'), hair: C('#ddd8cf'), hairStyle: 'short', top: C('#8a6a4a'), bottom: C('#5a4a3a'), hat: 'top', hatCol: C('#2a2a2e'), glasses: true, mustache: true, voice: 0.8, visible: false, active: false, outside: true });
JUDGE.hold = h => { if (h.handItem) { const w = h.handW; h.handItem.drawAt(w[0], w[1] - 0.04, w[2], h.h + Math.PI / 2); } else if (h.pose === 'clipboard' || h.inspecting) { const w = h.handLW; ITEMDEF.clipboard.draw(w[0], w[1] + 0.05, w[2], h.h); } };
const TUB = { on: false, x: SPOT.spigot[0] + 2.2, z: -10.0 };
function drawTub() { if (!TUB.on) return; cyl(TUB.x, 0.22, TUB.z, 0.62, 0.44, C('#a9b3bb')); cyl(TUB.x, 0.42, TUB.z, 0.56, 0.04, C('#9ad0f0')); for (let i = 0; i < 5; i++) sph(TUB.x + Math.sin(i * 1.3 + CLOCK.t) * 0.35, 0.47, TUB.z + Math.cos(i * 1.7) * 0.35, 0.09, C('#ffffff')); }

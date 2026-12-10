// ---------- Operation Blackout: the five missions ----------
function resetCourt() {
  for (const w of WIRES) { w.cut = false; w.guard = false; }
  for (const k in HOUSES) { HOUSES[k].power = true; HOUSES[k].switched = false; }
  for (const k in RES) { const r = RES[k]; r.visible = false; r.active = false; r.bub = null; r.stay = false; setPlan(r, '', [], 0); r.soaker = false; r.flash = false; r.watch = 0; }
  for (const g of GUESTS) { g.visible = false; g.active = false; g.bub = null; setPlan(g, '', [], 0); }
  FEEDER.baffle = false; FEEDER.spinner = false; DROPS.length = 0; SPARKS.length = 0;
  DUKE.on = false; DUKE.state = 'garage'; DOOR.open = 0; DOOR.target = 0; DOOR.stuck = false; PARTY.on = false; PARTY.brisket = true; XMAS.on = false; XMAS.lit = false; XMAS.santa = 1;
}
const W = id => WIRES.find(w => w.id === id);
const noSoakExtra = { id: 'nosoak', text: 'Never get soaked' };
const noSoakCheck = win => { if (win && S.soaks === 0) OBJ.done('nosoak'); };
const missionBonus = () => Math.min(4, S.chaos / 40) - S.zaps * 0.5;
// the Shahs' garage door and party (mission 4); the Henderson display (mission 5)
const DOOR = { open: 0, target: 0, stuck: false };
const PARTY = { on: false, brisket: true, grill: [20.2, 8.6], table: [23.4, 9.2] };
const XMAS = { on: false, lit: false, santa: 1, onAt: 0 };
const LESSONS = [
  // ---------------------------------------------------------------- 1
  {
    id: 'orientation', title: 'Orientation', section: 'FIELD TRAINING',
    time: { start: 15 * 60, end: 15 * 60 + 40, rate: 0.17 },
    rule: 'TARGET: Gary Pemberton. ASSETS: one bird feeder, labelled "squirrel-proof". OBJECTIVE: demonstrate that it is not. Then make his life slightly worse.',
    tips: ['Gary watches his feeder. CHITTER (Q) from somewhere else and he goes to glare out of the front window instead, or chases the noise if he is outside.', 'Run into a tree or pole to climb it. At the top, face a wire and push forward to walk it.', 'On a wire, TEETH gnaws through it. The thin wires to houses are safe. The main line between poles bites back.', 'MOUTH at the feeder takes a seed (six fit in your cheeks). Stash them in the hollow of the big oak at HQ (climb it, MOUTH at the hole).', 'If Gary sees you at his feeder for long, he comes out with a super soaker. Up is safe.'],
    obj: [{ id: 'cut', text: 'Cut Gary\'s power line' }, { id: 'stash', text: 'Stash seeds at HQ {n}', need: 6 }],
    extra: [noSoakExtra, { id: 'nozap', text: 'Never get zapped' }, { id: 'mock', text: 'Chitter at Gary from his own roof' }],
    intro: 'Agent Hazel. Welcome to Maple Court. HQ is the big oak. Gary is the house with the feeder. Begin.',
    garyWatch: 6,
    setup() {
      setSky('day'); resetCourt();
      sqReset(HQ.x + 1.4, HQ.z - 2.6, 2.95);
    },
    tick() { if (W('D_gary').cut) OBJ.done('cut'); OBJ.set('stash', S.stashed); },
    onChitter() { if (SQ.mode === 'roof' && SQ.roof === HOUSES.gary && GARY.visible) OBJ.done('mock'); },
    beforeEnd(win) { noSoakCheck(win); if (win && S.zaps === 0) OBJ.done('nozap'); },
    bonus: missionBonus,
    endText: 'Feeder compromised. Gary\'s lights went out and he blamed the power company for forty minutes on the phone. Excellent work, agent.'
  },
  // ---------------------------------------------------------------- 2
  {
    id: 'cascade', title: 'Cascade', section: 'FIELD TRAINING',
    time: { start: 15 * 60 + 57, end: 16 * 60 + 25, rate: 0.4 },
    rule: 'INTEL: the Kowalski boy streams video games at 4 PM sharp. Mrs. Abernathy\'s programme starts at 4:15. The houses share a main line. One cut, many outcomes.',
    tips: ['Power flows from the south, pole to pole. Cut a main line and every house past it goes dark.', 'Main lines zap. You will be crispy for a while. It is cosmetic. Mostly.', 'Dark before the stream (4:00) or during it both count. Same for the 4:15 programme.'],
    obj: [{ id: 'three', text: 'Three houses dark at the same time' }],
    extra: [{ id: 'stream', text: 'No stream for the Kowalski boy (4:00)' }, { id: 'stories', text: 'Mrs. Abernathy misses her stories (4:15)' }, { id: 'five', text: 'The whole court dark at once' }, noSoakExtra],
    intro: 'Today you learn how electricity works. It goes in a line. Lines can be shortened.',
    setup() { setSky('day'); resetCourt(); sqReset(HQ.x + 1.4, HQ.z - 2.6, 2.95); this.streamLine = false; this.s0 = false; this.a0 = false; },
    tick() {
      const n = darkCount(); if (n >= 3) OBJ.done('three'); if (n >= 5) OBJ.done('five');
      // already dark when the time comes counts too
      if (!this.s0 && G.clock >= 16 * 60) { this.s0 = true;
        if (!HOUSES.kow.power) { OBJ.done('stream'); narr('4:00. The Kowalski stream is cancelled due to a total lack of electricity.'); chaos(20, 'STREAM CANCELLED', HOUSES.kow.x, EAVE + 2, HOUSES.kow.z); }
        else narr('The stream has begun. Somewhere, a boy is saying "smash that subscribe button".'); }
      if (!this.a0 && G.clock >= 16 * 60 + 15) { this.a0 = true;
        if (!HOUSES.aber.power) { OBJ.done('stories'); narr('4:15. Mrs. Abernathy stares at a dark television. Brock\'s choice will remain a mystery.'); } }
    },
    onHouseOff(h) {
      if (h.key === 'kow' && G.clock >= 16 * 60) { OBJ.done('stream'); later(0.6, () => narr('From the Kowalski house, a long and genuine "NOOOOOOO".')); chaos(20, 'STREAM ENDED', h.x, EAVE + 2, h.z); }
      if (h.key === 'aber' && G.clock >= 16 * 60 + 15) { OBJ.done('stories'); later(1.2, () => narr('Mrs. Abernathy will never know if Brock chose Felicia.')); }
    },
    beforeEnd: noSoakCheck, bonus: missionBonus,
    endText: 'Five houses, one cut. The power company has opened a file called "Maple Court (again)". HQ is very pleased.'
  },
  // ---------------------------------------------------------------- 3
  {
    id: 'spin', title: 'Spin Cycle', section: 'ESCALATION',
    time: { start: 14 * 60, end: 14 * 60 + 40, rate: 0.17 },
    rule: 'Gary has upgraded. The feeder now spins when anything lands on it, the pole has a baffle, and his power line has been armoured. He is very proud. He has told everyone.',
    tips: ['The baffle stops climbing. Leap onto the feeder from above: Gary\'s roof is close enough.', 'The spinner runs on electricity. His own line is armoured, so cut his power further up the main line.', 'His drop wire is armoured, but you can still walk it to reach his roof.'],
    obj: [{ id: 'spinner', text: 'Stop the spinner (black out Gary\'s house)' }, { id: 'stash', text: 'Stash seeds at HQ {n}', need: 10 }],
    extra: [{ id: 'checking', text: 'Steal a seed while Gary is outside checking the wires' }, { id: 'stash15', text: 'Stash 15 seeds' }, noSoakExtra],
    intro: 'Gary has bought "the Feedmaster 3000". Gary has made a mistake.',
    garyWatch: 4,
    setup() { setSky('day'); resetCourt(); FEEDER.baffle = true; FEEDER.spinner = true; W('D_gary').guard = true; sqReset(HQ.x + 1.4, HQ.z - 2.6, 2.95); this.spinT = 0; },
    tick(dt) {
      if (!HOUSES.gary.power) OBJ.done('spinner'); OBJ.set('stash', S.stashed); if (S.stashed >= 15) OBJ.done('stash15');
      if (SQ.mode === 'feeder' && HOUSES.gary.power) { this.spinT += dt; if (this.spinT > 0.9) { this.spinT = 0; const a = rr(0, TAU); SQ.mode = 'air'; SQ.vx = Math.sin(a) * 7; SQ.vz = Math.cos(a) * 7; SQ.vy = 4; SQ.h = a; pop(SQ.x, SQ.y + 0.5, SQ.z, 'WHEEEEE', 'bad'); AU.sfx('whir', SQ.x, SQ.z); if (rnd() < 0.5) hsay(GARY.visible ? GARY : RES.kow, 'Ha! The Feedmaster!'); } } else this.spinT = 0;
    },
    onSeed() { if (GARY.visible && GARY.planName === 'check') OBJ.done('checking'); },
    beforeEnd: noSoakCheck, bonus: missionBonus,
    endText: 'The Feedmaster 3000 is now the Feedmaster 0. Gary is writing a one-star review. It is very long.'
  },
  // ---------------------------------------------------------------- 4
  {
    id: 'garage', title: 'Garage Door Protocol', section: 'ESCALATION',
    time: { start: 17 * 60, end: 17 * 60 + 40, rate: 0.17 },
    rule: 'The Shahs are hosting a barbecue. Their boxer, Duke, is shut in the garage. Mr. Shah keeps opening the garage for drinks. The door is electric. Duke is not a fan of squirrels.',
    tips: ['Cut the Shahs\' power while the garage door is open and it stays open.', 'Duke chases anything on the ground. Run him past the grill. CHITTER brings him running.', 'Get high when he gets close. He cannot climb, but he can wait.'],
    obj: [{ id: 'jam', text: 'Jam the garage door open' }, { id: 'grill', text: 'Lure Duke to the barbecue' }],
    extra: [{ id: 'corn', text: 'Steal corn from the party table' }, { id: 'garychase', text: 'Lead Duke to Gary' }, { id: 'nozap', text: 'Never get zapped' }],
    intro: 'Barbecue at the Shahs\'. Smells like brisket. Smells like opportunity.',
    setup() {
      setSky('dusk'); resetCourt(); sqReset(HQ.x + 1.4, HQ.z - 2.6, 2.95);
      PARTY.on = true; DUKE.on = true; DUKE.state = 'garage';
      const pos = [[19, 7.4], [21.8, 10.6], [24.2, 7.8], [22.6, 6.2]];
      GUESTS.forEach((g, i) => { g.visible = g.active = true; g.x = pos[i][0]; g.z = pos[i][1]; g.y = 0; g.h = angTo(g.x, g.z, PARTY.grill[0], PARTY.grill[1]); g.schedule = hh => setPlan(hh, 'party', [st.pose(pick(['talk', 'stand', 'hold', 'clap']), rr(2, 4))], 0); });
      const S2 = RES.shah; S2.visible = S2.active = true; S2.stay = true; S2.x = PARTY.grill[0] - 0.9; S2.z = PARTY.grill[1]; S2.y = 0; this.cycle = 8;
      S2.schedule = h => {
        const L = this, H = HOUSES.shah, gd = toWorld(H, H.w / 2 - 2, H.d / 2 + 1.0);
        if (!H.power || DOOR.stuck) { setPlan(h, 'fuss', [st.go(PARTY.grill[0] - 0.9, PARTY.grill[1]), st.face(PARTY.grill[0], PARTY.grill[1]), st.pose('broom', 4)], 0); return; }
        setPlan(h, 'drinks', [st.go(PARTY.grill[0] - 0.9, PARTY.grill[1]), st.face(PARTY.grill[0], PARTY.grill[1]), st.pose('broom', rr(10, 16)), st.say('Who needs a drink?'), st.go(gd[0], gd[1]), st.do(() => { DOOR.target = 1; }), st.pose('stand', 4), st.say('Duke, STAY.'), st.pose('stand', 3), st.do(() => { DOOR.target = 0; })], 0);
      };
      this.loose = false;
    },
    tick(dt) {
      const H = HOUSES.shah;
      if (H.power && !DOOR.stuck) DOOR.open = appr(DOOR.open, DOOR.target, dt / 3.5);
      if (!H.power && DOOR.open > 0.3 && !DOOR.stuck) { DOOR.stuck = true; OBJ.done('jam'); narr('The garage door is stuck open. Somewhere inside, a boxer has noticed.'); later(2, () => { DUKE.state = 'loose'; const gd = toWorld(H, H.w / 2 - 2, H.d / 2 + 0.8); DUKE.x = gd[0]; DUKE.z = gd[1]; AU.sfx('woof'); hsay(RES.shah, 'DUKE! NO!'); narr('Duke is loose.'); }); }
      if (GARY.visible && DUKE.state === 'loose' && d2(DUKE.x, DUKE.z, GARY.x, GARY.z) < 2.2 && !OBJ.isDone('garychase')) { OBJ.done('garychase'); hsay(GARY, 'GET THIS DOG OFF ME!'); chaos(15, 'GARY VS DUKE', GARY.x, 2, GARY.z); }
    },
    onDuke(d) {
      if (PARTY.brisket && d2(d.x, d.z, PARTY.grill[0], PARTY.grill[1]) < 1.7) {
        PARTY.brisket = false; OBJ.done('grill'); chaos(30, 'BRISKET HEIST', PARTY.grill[0], 1.5, PARTY.grill[1]); AU.sfx('crash');
        hsay(RES.shah, 'THE BRISKET!'); for (const g of GUESTS) { hsay(g, pick(['NO!', 'Duke!', 'Oh my god.', 'Grab him!'])); g.pose = 'soaked'; }
        narr('Duke has taken the brisket, the tongs and a paper plate. The party is now a search party.');
        d.tx = 30; d.tz = 20; d.t = -6;
      }
    },
    context(cx) { if (SQ.mode === 'ground' && !SQ.act && d2(SQ.x, SQ.z, PARTY.table[0], PARTY.table[1]) < 1.4) cx.b = { label: 'STEAL THE CORN', fn: () => sqAct('steal', 0.6, () => { OBJ.done('corn'); SQ.cheeks = Math.min(6, SQ.cheeks + 2); pop(SQ.x, 0.8, SQ.z, 'CORN ACQUIRED', 'good'); hsay(GUESTS[0], 'Did a squirrel just take the corn?'); chaos(8, 'CORN'); }) }; return cx; },
    draw() {
      const H = HOUSES.shah, gd = toWorld(H, H.w / 2 - 2, H.d / 2 + 0.05), o = DOOR.open;
      put('box', gd[0], 2.3 - (1 - o) * 1.15 - o * 0.0, gd[1], H.ang, 0, 0, 3.0, 2.3 * (1 - o) + 0.06, 0.08, C('#e8e4da'), [14, 0, 0, 0]);
      const [gx, gz] = PARTY.grill; box(gx, 0.45, gz, 0.9, 0.9, 0.6, C('#2a2a2e')); sph(gx, 0.95, gz, 0.46, C('#2a2a2e'), 0.55); if (PARTY.brisket) box(gx, 1.0, gz, 0.4, 0.12, 0.25, C('#6a3a22'));
      for (let i = 0; i < 3; i++) if (rnd() < 0.5) sph(gx + rr(-0.2, 0.2), 1.3 + rnd() * 0.6, gz, 0.1, C('#d8d8d8', 0.2));
      const [tx, tz] = PARTY.table; box(tx, 0.72, tz, 2.0, 0.06, 0.9, C('#c8302a')); for (const [dx, dz] of [[-0.9, -0.35], [0.9, -0.35], [-0.9, 0.35], [0.9, 0.35]]) box(tx + dx, 0.36, tz + dz, 0.06, 0.72, 0.06, C('#8a6038'));
      if (!OBJ.isDone('corn')) for (let i = 0; i < 3; i++) put('cyl', tx - 0.4 + i * 0.25, 0.8, tz, 0, 0, Math.PI / 2, 0.08, 0.3, 0.08, C('#f0d24a'));
    },
    beforeEnd(win) { if (win && S.zaps === 0) OBJ.done('nozap'); },
    bonus: missionBonus,
    endText: 'The garage is open, the brisket is gone and Duke is sleeping it off under a hedge. The Shahs have ordered pizza. Mission accomplished.'
  },
  // ---------------------------------------------------------------- 5
  {
    id: 'lights', title: 'Lights On', section: 'THE BIG ONE',
    time: { start: 17 * 60 + 53, end: 18 * 60 + 6, rate: 0.12 },
    rule: 'December. The Hendersons switch on forty thousand Christmas lights at 6:00 PM in front of the whole street. Make sure there is nothing to switch on.',
    tips: ['Black out the Henderson house before 6:00. Their own line is armoured: cut the main line that feeds their pole.', 'Cut it after the countdown starts (5:59) for extra credit. Nerve is a skill.', 'Gary has an inflatable Santa. It also runs on electricity.'],
    obj: [{ id: 'kill', text: 'Black out the Hendersons before the 6:00 switch-on' }],
    extra: [{ id: 'last', text: 'Cut it during the countdown' }, { id: 'santa', text: 'Deflate Gary\'s inflatable Santa' }, { id: 'all', text: 'The whole court dark at once' }, noSoakExtra],
    intro: 'Seven minutes to switch-on. The whole street is coming out. So are you.',
    setup() {
      setSky('night'); resetCourt(); W('D_hen').guard = true; XMAS.on = true; XMAS.lit = false; sqReset(HQ.x + 1.4, HQ.z - 2.6, 2.95);
      this.gathered = false; this.count = false; this.onAt = 0;
      for (const k in RES) { const r = RES[k]; r.hat = k === 'hen' ? 'santa' : 'beanie'; r.hatCol = pick([C('#c8302a'), C('#2f6a3a'), C('#3a5a9a')]); }
    },
    tick() {
      const L = this, H = HOUSES.hen;
      if (!L.gathered && G.clock >= 17 * 60 + 54) {
        L.gathered = true; narr('The neighbours are gathering on the street.');
        const spots = [[-3, -14], [0, -13], [3, -14], [6, -13.5], [-6, -13]]; let i = 0;
        for (const k of ['gary', 'kow', 'aber', 'shah']) { const r = RES[k], h = HOUSES[k]; r.visible = r.active = true; r.stay = true; r.x = h.door[0]; r.z = h.door[1]; const sp = spots[i++]; setPlan(r, 'gather', [st.go(sp[0], sp[1]), st.face(H.x, H.z), st.pose('stand', 999)], 3); }
        const hn = RES.hen; hn.visible = hn.active = true; hn.stay = true; hn.x = H.door[0]; hn.z = H.door[1]; setPlan(hn, 'host', [st.go(H.door[0] + 1.5, H.door[1] + 1.5), st.face(0, -13), st.say('Thank you all for coming!'), st.pose('talk', 999)], 3);
      }
      // done early: skip ahead to the countdown so the payoff plays straight away
      if (!H.power && !OBJ.isDone('kill') && !XMAS.lit) {
        OBJ.done('kill'); if (L.count) OBJ.done('last'); chaos(50, 'DISPLAY DOWN', H.x, 6, H.z);
        if (G.clock < 17 * 60 + 58.7) { G.time = (17 * 60 + 58.7 - LESSON.time.start) / LESSON.time.rate; G.clock = 17 * 60 + 58.7; narr('The Henderson house is dark. Nobody has noticed. Yet.'); }
      }
      if (G.clock >= 17 * 60 + 59 && !L.count) { L.count = true; hsay(RES.hen, 'Ten! Nine! Eight...'); narr('Countdown. Ten... nine... eight...'); }
      if (!XMAS.lit && L.count && G.clock >= 18 * 60) {
        XMAS.lit = true; L.onAt = G.time;
        if (!H.power) {
          hsay(RES.hen, 'LET THERE BE... ...LIGHT? ...HELLO?'); for (const k of ['gary', 'kow', 'aber', 'shah']) RES[k].pose = 'shrug';
          later(2.2, () => hsay(RES.kow, 'Is that it?')); later(4, () => narr('Forty thousand lights. Zero of them on. Maple Court will remember this.'));
        } else { AU.sfx('xmas'); hsay(RES.hen, 'LET THERE BE LIGHT!'); for (const k of ['gary', 'kow', 'aber', 'shah']) RES[k].pose = 'clap'; narr('Too late! Kill it NOW, before anyone gets a photo.'); }
      }
      // a few seconds of grace after the switch-on
      if (XMAS.lit && !OBJ.isDone('kill') && L.onAt) {
        if (!H.power) { OBJ.done('kill'); hsay(RES.hen, 'NO! NO NO NO!'); chaos(40, 'DISPLAY DOWN', H.x, 6, H.z); for (const k of ['gary', 'kow', 'aber', 'shah']) RES[k].pose = 'shrug'; }
        else if (G.time - L.onAt >= 6) { endLesson(false, 'The display stayed on. Forty thousand lights. Maple Court can be seen from space. HQ is disappointed.'); return; }
      }
      if (!HOUSES.gary.power) { if (XMAS.santa > 0.3 && !OBJ.isDone('santa')) { OBJ.done('santa'); hsay(GARY.visible ? GARY : RES.kow, 'Santa! SANTA!'); } }
      XMAS.santa = HOUSES.gary.power ? Math.min(1, XMAS.santa + 0.01) : Math.max(0.15, XMAS.santa - 0.01);
      if (darkCount() >= 5) OBJ.done('all');
    },
    garyAway: true,
    beforeEnd: noSoakCheck, bonus: missionBonus,
    endText: 'The display ran for four seconds. The Hendersons have vowed to do it again next year. So has HQ.'
  }
];
// Christmas display, Santa, window light, street lamp
function displayOn() { return XMAS.lit && HOUSES.hen.power; }
function drawXmas() {
  if (!XMAS.on) return; const H = HOUSES.hen, on = displayOn();

  const cols = [C('#ff4a4a', 1.5), C('#4aff6a', 1.5), C('#4a8aff', 1.5), C('#ffd84a', 1.5)], off = C('#3a3a3a');
  TGT = SET.dynN;
  for (const [lz, sgn] of [[H.d / 2 + 0.5, 1], [-H.d / 2 - 0.5, -1]]) for (let i = 0; i <= 24; i++) { const lx = -H.w / 2 - 0.4 + i * (H.w + 0.8) / 24; const [x, z] = toWorld(H, lx, lz); sph(x, EAVE, z, 0.06, on ? cols[(i + Math.floor(CLOCK.t * 3)) % 4] : off); }
  for (let i = 0; i <= 12; i++) { const lz = -H.d / 2 - 0.5 + i * (H.d + 1) / 12, [x, z] = toWorld(H, 0, lz); sph(x, roofY(H, x, z) + 0.12, z, 0.06, on ? cols[i % 4] : off); }
  const [tx, tz] = toWorld(H, -H.w / 2 + 1.5, H.d / 2 + 3.5);
  TGT = SET.dyn; put('cone', tx, 1.4, tz, 0, 0, 0, 1.8, 2.8, 1.8, C('#2f5a32')); TGT = SET.dynN;
  for (let i = 0; i < 24; i++) { const a = i * 2.4, y = 0.3 + (i / 24) * 2.4, r = 0.85 * (1 - (y - 0.3) / 2.8); sph(tx + Math.sin(a) * r, y, tz + Math.cos(a) * r, 0.07, on ? cols[i % 4] : off); }
  sph(tx, 2.95, tz, 0.16, on ? C('#ffe27a', 2) : off);
  TGT = SET.dyn;
  if (on) { addPL(H.x, 3, H.z + 4, 14, 1.4, 0.9, 0.7); addPL(tx, 2, tz, 6, 0.6, 1.0, 0.6); }
  // Gary's inflatable Santa
  const G2 = HOUSES.gary, [sx, sz] = toWorld(G2, 3, G2.d / 2 + 2.5), k = XMAS.santa;
  pushXf(sx, 0, sz, G2.ang, (1 - k) * 1.2, 0, 1);
  put('sph', 0, 0.8 * k + 0.2, 0, 0, 0, 0, 1.2, 1.6 * k + 0.2, 1.0, C('#d23b2f')); sph(0, 1.9 * k + 0.25, 0.05, 0.4 * Math.max(0.4, k), C('#f0c8a8')); sph(0, 1.75 * k + 0.2, 0.25, 0.3 * Math.max(0.4, k), C('#f4f2ec'));
  put('cone', 0, 2.4 * k + 0.25, 0, 0, 0, 0, 0.7, 0.6 * k + 0.1, 0.7, C('#d23b2f'));
  popXf();
}
function drawWindows() {
  for (const k in HOUSES) {
    const h = HOUSES[k], lit = h.power;
    const col = lit ? (NIGHT || LESSON && LESSON.id === 'garage' ? C('#ffe39a', 1.1) : C('#cfe0ee', 0.15)) : C('#2c3440');
    TGT = lit && NIGHT ? SET.dynN : SET.dyn;
    for (const lx of [-h.w / 2 + 1.5, h.w / 2 - 1.5]) { if (h.garage && lx > 0) continue; const [x, z] = toWorld(h, lx, h.d / 2 + 0.03); put('box', x, 1.7, z, h.ang, 0, 0, 1.3, 1.1, 0.05, col); }
    TGT = SET.dyn;
    if (lit && NIGHT) { const [x, z] = toWorld(h, 0, h.d / 2 + 1.2); addPL(x, 1.8, z, 7, 0.9, 0.7, 0.4); }
  }
  // street lamp in the circle (city power, never goes out)
  cyl(0, 2.2, -6, 0.07, 4.4, C('#2f3a44')); sph(0, 4.45, -6, 0.22, NIGHT ? C('#fff2c4', 1.4) : C('#e8e8e8'));
  if (NIGHT) addPL(0, 4.2, -6, 14, 0.9, 0.85, 0.65);
}

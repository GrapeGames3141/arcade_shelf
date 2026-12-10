// ---------- Good Help: game hooks, sounds, boot ----------
Object.assign(SFX, {
  ding: v => { AU.tone(880, 0.12, 'sine', 0.25 * v); AU.tone(1320, 0.2, 'sine', 0.2 * v, 0, 0.08); },
  win: v => { [523, 659, 784, 1046].forEach((f, i) => AU.tone(f, 0.3, 'triangle', 0.28 * v, 0, i * 0.11)); },
  lose: v => { [392, 330, 262].forEach((f, i) => AU.tone(f, 0.35, 'triangle', 0.25 * v, 0, i * 0.16)); },
  bark: v => { AU.blip(260, 170, 0.13, 650, 0.55 * v); AU.noise(0.08, 1200, 500, 1.2, 0.18 * v); AU.blip(240, 160, 0.11, 600, 0.45 * v, 0.17); },
  dig: v => { for (let i = 0; i < 6; i++) AU.noise(0.07, 900, 300, 0.9, 0.22 * v, 'bandpass', i * 0.12); },
  grab: v => AU.tone(520, 0.08, 'triangle', 0.2 * v, 680), drop: v => AU.noise(0.1, 500, 200, 1, 0.2 * v),
  jump: v => AU.tone(300, 0.18, 'sine', 0.18 * v, 520), land: v => AU.noise(0.08, 300, 120, 1, 0.25 * v),
  zoom: v => { AU.noise(0.5, 400, 2400, 2, 0.15 * v); AU.blip(500, 900, 0.15, 900, 0.2 * v); },
  oof: v => { AU.blip(220, 140, 0.18, 500, 0.35 * v, 0, 'triangle'); },
  huff: v => AU.noise(0.25, 900, 500, 0.8, 0.12 * v),
  aww: v => { AU.tone(660, 0.15, 'sine', 0.15 * v, 880); AU.tone(880, 0.2, 'sine', 0.12 * v, 990, 0.12); },
  shake: v => { for (let i = 0; i < 10; i++) AU.noise(0.05, 2500, 1500, 1, 0.12 * v, 'bandpass', i * 0.07); },
  squeak: v => AU.tone(1500, 0.08, 'sine', 0.12 * v, 2100), squeak2: v => AU.tone(900, 0.2, 'square', 0.05 * v, 1300),
  boing: v => { AU.tone(200, 0.35, 'sine', 0.3 * v, 600); }, bleat: v => { for (let i = 0; i < 4; i++) AU.blip(420 + (i % 2) * 40, 400, 0.09, 900, 0.3 * v, i * 0.08); },
  chomp: v => { AU.noise(0.06, 700, 300, 1.5, 0.25 * v); AU.noise(0.06, 700, 300, 1.5, 0.2 * v, 'bandpass', 0.14); },
  sit: v => AU.tone(380, 0.08, 'sine', 0.08 * v, 300), pat: v => AU.noise(0.06, 400, 200, 1, 0.12 * v),
  roll: v => { for (let i = 0; i < 8; i++) AU.noise(0.12, 300, 150, 0.7, 0.18 * v, 'bandpass', i * 0.18); },
  splash: v => AU.noise(0.6, 2000, 400, 0.6, 0.3 * v), tug: v => AU.noise(0.2, 800, 2000, 1, 0.2 * v)
});
Object.assign(MUSIC, { bpm: 112, prog: [[43, 47, 50, 55], [48, 52, 55, 60], [50, 54, 57, 62], [52, 55, 59, 64]], mel: [74, -1, 76, 79, -1, 76, 74, -1, 71, -1, 74, -1, 72, 71, 69, -1, 67, -1, 71, 74, -1, 79, 78, -1, 76, -1, 74, -1, 71, -1, -1, -1], bass: 'triangle', lead: 'triangle', swing: 0.18, tick: true });

const GAME = {
  api: 'GH', lessonWord: 'LESSON', nextWord: 'NEXT LESSON', reportHead: 'PERFORMANCE REVIEW',
  buttons: { jump: 'JUMP', voice: 'BARK', zoom: 'ZOOM', a: 'PAWS', b: 'MOUTH' },
  doneLine: 'Objectives complete. Stay out here for extra credit, or call it a day.',
  timeUp: 'Gail went inside. The objectives were not finished, but the yard certainly was.',
  howTo: `<b>Move</b> W/S forward and back, A/D turn (phone: the stick, bottom left). <b>JUMP</b> Space: hop, or greet whoever is in front of you.
  <b>PAWS</b> E: dig, bury, roll, shake. <b>MOUTH</b> F: grab, drop, give, sit, puppy eyes. <b>BARK</b> Q scares critters. <b>ZOOM</b> Shift: zoomies.<br>
  Gail has <b>patience</b>. Mischief she sees costs some; bringing her what she asked for and puppy eyes buy it back. At zero she marches you to the porch for a time out.
  Your <b>helpfulness</b> only goes up. You grade yourself.`,
  init() {
    buildSolids(); buildNav(); buildStatic();
    setSky('morning'); dogReset(0, -6, Math.PI);
    camSnap = true;
  },
  start(L) {
    ITEMS.length = 0; HOLES.length = 0; RABBITS.length = 0; WTARGETS.length = 0;
    Object.assign(S, { help: 100, holes: 0, holesAsked: 0, barks: 0, carried: 0, gifts: 0, soaked: {}, porch: 0, puppyCd: 0, barkTimes: [], hatOff: false, lastLine: {} });
    hoseReset(false); moleReset(false); goatReset(false); PUMPKIN.on = false; TUB.on = false; DOG.ribbon = false;
    for (const h of [PRUITT, JUDGE]) { h.visible = false; h.active = false; h.bub = null; h.handItem = null; }
    GAIL.glove = C('#5c9e4a');
    AU.loop('hose', 0);
  },
  update(dt) {
    dogUpdate(dt); hoseUpdate(dt); rabbitsUpdate(dt); moleUpdate(dt); goatUpdate(dt); gailInspect();
    // the dog stays out of people (and out of the goat)
    for (const h of HUMS) if (h.visible && h.active !== false) { const d = d2(h.x, h.z, DOG.x, DOG.z); if (d < 0.55 && d > 1e-4 && DOG.mode !== 'jump' && DOG.mode !== 'bath' && DOG.mode !== 'timeout') { DOG.x = h.x + (DOG.x - h.x) / d * 0.55; DOG.z = h.z + (DOG.z - h.z) / d * 0.55; } }
    // look at the nearest interesting thing
    let best = null, bd = 4; for (const it of itemsFree()) { const d = d2(it.x, it.z, DOG.x, DOG.z); if (d < bd) { bd = d; best = [it.x, it.z]; } }
    if (GAIL.visible && d2(GAIL.x, GAIL.z, DOG.x, DOG.z) < 3) best = [GAIL.x, GAIL.z]; DOG.look = best;
    if (DOG.carry && !DOG.carry.heavy && rnd() < dt * 0.15) pop(DOG.x, DOG.y + 1.0, DOG.z, pick(['(proud)', '(important)', '(carrying)']), 'cat');
  },
  draw() {
    drawDog(); drawItems(); drawHoles(); drawPlants(); drawHose(); drawRabbits(); drawMole(); drawGoat(); drawPumpkin(); drawTub();
  },
  context() {
    const d = DOG; if (d.mode === 'timeout' || d.mode === 'jump' || d.mode === 'bath') return {};
    let cx = { a: null, b: null };
    const gNear = GAIL.visible && d2(d.x, d.z, GAIL.x, GAIL.z) < 2.0;
    const humNear = HUMS.some(h => h.visible && h.active !== false && d2(d.x, d.z, h.x, h.z) < 2.3);
    if (d.wet > 0.4 && humNear) cx.a = { label: 'SHAKE OFF', fn: doShake };
    else if (d.carry && canDig() && d.carry.kind !== 'nozzle') cx.a = { label: 'BURY THE ' + d.carry.name.toUpperCase(), fn: doBury };
    else if (canDig()) cx.a = { label: digLabel(), fn: doDig };
    const near = !d.carry && nearestItem(1.05);
    if (d.mode === 'sit') cx.b = { label: 'STAND UP', fn: () => { const f = d.onDone; d.mode = 'walk'; d.onDone = null; if (f) f('stand'); } };
    else if (d.carry) cx.b = gNear ? { label: 'GIVE THE ' + d.carry.name.toUpperCase(), fn: () => giveTo(GAIL) } : { label: 'DROP THE ' + d.carry.name.toUpperCase(), fn: () => dropItem() };
    else if (near) cx.b = { label: 'GRAB THE ' + near.name.toUpperCase(), fn: () => grab(near) };
    else if (gNear) cx.b = { label: 'PUPPY EYES', fn: puppyEyes };
    else cx.b = { label: 'SIT', fn: () => dogSit('') };
    if (LESSON.context && d.mode !== 'sit') cx = LESSON.context(cx) || cx;
    return cx;
  },
  press(n) {
    if (DOG.mode === 'timeout') { if (n === 'voice') { AU.sfx('bark'); pop(DOG.x, DOG.y + 1, DOG.z, 'whine', 'cat'); } return; }
    if (n === 'jump') doJump(); else if (n === 'voice') doBark(); else if (n === 'zoom') { if (dogZoom()) S.help += 5; }
  },
  focus() { return { x: DOG.x, y: DOG.y, z: DOG.z, h: DOG.h }; },
  camOpts() { return { dist: 4.6, height: 2.3, look: 0.55, lead: 0.6, fov: 58 }; },
  camBoxes() { return CAMBOX; },
  chips() {
    const g = GAIL, req = g.request ? 'Wants: the ' + ITEMDEF[g.request.kind].name : g.chase > 0 ? 'CHASING YOU' : g.visible ? g.task : 'Inside';
    const list = [{ name: 'GAIL', st: req, bars: [['PATIENCE', g.pat / 100, '']], cls: g.chase > 0 ? 'hot' : '' }];
    if (LESSON.chips) list.push(...LESSON.chips());
    return list;
  },
  meter() { return { label: 'HELPFULNESS', v: (S.help % 100) / 100, text: Math.round(S.help) + '%' }; },
  labels(add) {
    if (DOG.mode === 'timeout') add(DOG.x, DOG.y + 1.3, DOG.z, `TIME OUT ${Math.ceil(DOG.timeout)}`, 'tag2 warn');
    if (GAIL.request) { const it = itemsFree().find(i => i.kind === GAIL.request.kind); if (it) add(it.x, it.y + 0.6, it.z, ITEMDEF[it.kind].name.toUpperCase() + ' ▼', 'tag2'); }
    if (MOLE.on && (MOLE.up > 0 || MOLE.warn > 0)) { const s = MOLE.spots[MOLE.cur]; add(s[0], 0.8, s[1], MOLE.up > 0 ? `MOLE! DIG ${Math.ceil(MOLE.up)}` : 'SOMETHING STIRS ▼', MOLE.up > 0 ? 'tag2 warn' : 'tag2'); }
    for (const r of RABBITS) if (r.state === 'eat') add(r.x, 0.75, r.z, 'RABBIT', 'tag2 warn');
    if (GOAT.on && GOAT.state === 'eat') add(GOAT.x, 1.5, GOAT.z, 'PICKLES IS EATING', 'tag2 warn');
    if (GAIL.chase > 0) add(GAIL.x, 2.35, GAIL.z, 'RUN!', 'tag2 warn');
    if (DOG.mode === 'dig') add(DOG.x, DOG.y + 1.2, DOG.z, `<i style="width:${Math.min(100, DOG.modeT / DOG.modeD * 100)}%"></i>`, 'prog');
  },
  report(win, grade) {
    const L = LESSON, self = [];
    if (S.holes) self.push(`Dug ${S.holes} hole${S.holes > 1 ? 's' : ''}. Every one of them perfect.`);
    if (S.carried) self.push(`Carried ${S.carried} thing${S.carried > 1 ? 's' : ''} to where they were needed (near me).`);
    if (S.barks) self.push(`Barked ${S.barks} time${S.barks > 1 ? 's' : ''}, mostly at threats.`);
    if (S.porch) self.push(`Attended ${S.porch} porch meeting${S.porch > 1 ? 's' : ''}.`);
    if (!self.length) self.push('Supervised.');
    const p = GAIL.pat, note = p > 75 ? 'He really does mean well.' : p > 50 ? 'I love him. I need a minute.' : p > 25 ? 'I have hidden the spade.' : 'Please send help. Different help.';
    return {
      stamp: win ? grade : null, failStamp: 'NOT YET',
      text: win ? (L.endText || 'Lesson complete.') + ' Self-assessment: A+++.' : (G.failWhy || 'Not finished.'),
      evalHead: 'EVALUATIONS', evals: `<b>Tucker (self-review):</b> ${self.join(' ')} Would hire again. <b>A+++</b><br><b>Gail (small print):</b> ${note}`,
      stats: `Holes requested: 0. Holes delivered: ${S.holes}. Helpfulness: ${Math.round(S.help)}%.`
    };
  },
  state() { return { dog: [+DOG.x.toFixed(2), +DOG.z.toFixed(2), +DOG.y.toFixed(2), +DOG.h.toFixed(2)], mode: DOG.mode, carry: DOG.carry && DOG.carry.kind, gail: [+GAIL.x.toFixed(1), +GAIL.z.toFixed(1)], pat: Math.round(GAIL.pat), help: Math.round(S.help), holes: S.holes, porch: S.porch, ctx: (() => { const c = GAME.context(); return [c.a && c.a.label, c.b && c.b.label]; })() }; },
  menuScene() { setSky('morning'); dogReset(-1, 2, Math.PI * 0.75); gailBase(-4, 7.2, Math.PI); resetPlants(8); GAIL.schedule = h => idleWeeding(h, 'bulb'); },
  idle(dt) { if (G.phase === 'menu') { DOG.wag += dt * 10; for (const h of HUMS) if (h.visible && h.active !== false && h === GAIL) updateHuman(h, dt); } },
  camOptsMenu: null
};
window.GH = Object.assign(API, { DOG, GAIL, ITEMS, HOLES, BULBS, HOSE, GOAT, PUMPKIN, MOLE, RABBITS, JUDGE, S, OBJ, G, SET, RSTAT, tp(x, z, h) { DOG.x = x; DOG.z = z; if (h !== undefined) DOG.h = h; DOG.y = supportAt(x, z, 0.5); camSnap = true; }, ctx: () => GAME.context(), doA: () => { const c = GAME.context(); if (c.a) c.a.fn(); return c.a && c.a.label; }, doB: () => { const c = GAME.context(); if (c.b) c.b.fn(); return c.b && c.b.label; } });
boot();

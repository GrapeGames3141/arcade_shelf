// ---------- Operation Blackout: game hooks, sounds, boot ----------
Object.assign(SFX, {
  ding: v => { AU.tone(660, 0.1, 'square', 0.1 * v); AU.tone(990, 0.18, 'square', 0.09 * v, 0, 0.08); },
  win: v => { [330, 392, 494, 659].forEach((f, i) => AU.tone(f, 0.3, 'sawtooth', 0.07 * v, 0, i * 0.12)); },
  lose: v => { [330, 311, 294, 247].forEach((f, i) => AU.tone(f, 0.35, 'sawtooth', 0.07 * v, 0, i * 0.18)); },
  gnaw: v => { for (let i = 0; i < 16; i++) AU.noise(0.035, 4200, 2600, 2.5, 0.14 * v, 'bandpass', i * 0.08); },
  snapwire: v => { AU.noise(0.12, 5000, 1200, 1, 0.4 * v); AU.tone(180, 0.3, 'sawtooth', 0.12 * v, 60); },
  zap: v => { for (let i = 0; i < 6; i++) AU.tone(rr(800, 2400), 0.05, 'square', 0.12 * v, rr(200, 600), i * 0.04); AU.noise(0.4, 3000, 800, 1, 0.3 * v); },
  powerdown: v => AU.tone(440, 0.8, 'sawtooth', 0.06 * v, 55), clank: v => AU.tone(900, 0.12, 'square', 0.1 * v, 600),
  scrabble: v => { for (let i = 0; i < 4; i++) AU.noise(0.03, 3000, 2000, 2, 0.08 * v, 'bandpass', i * 0.05); },
  wire: v => AU.tone(1200, 0.06, 'sine', 0.05 * v, 900), leap: v => AU.tone(500, 0.15, 'sine', 0.1 * v, 900), land: v => AU.noise(0.05, 1200, 600, 1, 0.12 * v),
  leaves: v => AU.noise(0.3, 2500, 1500, 0.6, 0.15 * v), zoom: v => AU.noise(0.35, 800, 3000, 2, 0.1 * v),
  nom: v => { AU.noise(0.05, 2400, 1600, 2, 0.15 * v); AU.noise(0.05, 2400, 1600, 2, 0.12 * v, 'bandpass', 0.09); }, stash: v => { AU.tone(700, 0.08, 'triangle', 0.12 * v, 900); AU.tone(900, 0.1, 'triangle', 0.1 * v, 1200, 0.08); },
  splat: v => AU.noise(0.4, 2500, 600, 0.7, 0.3 * v), whir: v => AU.tone(300, 0.6, 'sawtooth', 0.06 * v, 900),
  chitter: v => { for (let i = 0; i < 6; i++) AU.blip(1800 + rr(-200, 200), 1300, 0.05, 2600, 0.18 * v, i * 0.065, 'square'); },
  woof: v => { AU.blip(180, 120, 0.15, 500, 0.5 * v); AU.blip(170, 110, 0.13, 480, 0.4 * v, 0.18); },
  crash: v => { AU.noise(0.5, 1800, 300, 0.6, 0.4 * v); AU.tone(220, 0.2, 'square', 0.08 * v, 90); },
  xmas: v => { [784, 988, 1175, 1568].forEach((f, i) => AU.tone(f, 0.5, 'sine', 0.12 * v, 0, i * 0.09)); }
});
Object.assign(MUSIC, { bpm: 96, prog: [[40, 43, 47, 52], [40, 43, 47, 52], [36, 40, 43, 48], [38, 42, 45, 50]], mel: [64, -1, 67, -1, 64, 63, -1, 64, 66, -1, 64, -1, 59, -1, -1, -1, 64, -1, 67, -1, 71, 70, -1, 67, 66, -1, 63, -1, 64, -1, -1, -1], bass: 'triangle', lead: 'square', swing: 0.22, tick: true });

const GAME = {
  api: 'OB', lessonWord: 'MISSION', nextWord: 'NEXT MISSION', reportHead: 'MISSION DEBRIEF',
  buttons: { jump: 'LEAP', voice: 'CHITTER', zoom: 'DASH', a: 'TEETH', b: 'PAWS' },
  doneLine: 'Objectives secured. Cause more chaos for extra credit, or exfiltrate.',
  timeUp: 'Mission window closed. Objectives incomplete. HQ is "reviewing your file".',
  howTo: `<b>Move</b> W/S forward and back, A/D turn (phone: the stick, bottom left). Run into a tree or pole to <b>climb</b>; at the top face a wire and push forward to walk it; hold a hard left or right on a wire to turn around.
  <b>LEAP</b> Space: jump to roofs, branches, wires and feeders. <b>TEETH</b> E: gnaw the wire you are on. <b>PAWS</b> F: steal seeds, stash them, climb down.
  <b>CHITTER</b> Q: taunt (people look, dogs come). <b>DASH</b> Shift: a burst of speed.<br>
  Power flows pole to pole from the south. Cut a <b>house wire</b> to black out one house; cut a <b>main line</b> between poles to black out every house past it, at the cost of being zapped.`,
  init() {
    buildAtlas(); buildSolids(); buildClimb(); buildWires(); buildNav(); buildStatic();
    setSky('day'); for (const k in HOUSES) HOUSES[k].power = true; sqReset(HQ.x + 1.2, HQ.z - 1.2, 0);
    camSnap = true;
  },
  start(L) { Object.assign(S, { chaos: 0, cut: 0, zaps: 0, soaks: 0, seeds: 0, stashed: 0, chits: 0, outside: new Set(), events: [] }); GARY.watch = 0; GARY.distract = 0; GARY.distractUsed = false; GARY.decoyUsed = false; GARY.hat = null; for (const k in RES) RES[k].hat = null; },
  update(dt) { sqUpdate(dt); gridUpdate(); garyUpdate(dt); dukeUpdate(dt); sparksUpdate(dt); },
  draw() {
    drawTrees(); drawWires(); drawFeeder(); drawSquirrel(); drawDuke(); drawWindows(); drawXmas();
    TGT = SET.dynN; for (const p of DROPS) sph(p.x, p.y, p.z, 0.05, C('#8fd0f6', 0.3)); TGT = SET.dyn;
    if (LESSON && LESSON.draw) LESSON.draw();
  },
  context() {
    const q = SQ; if (q.act || q.mode === 'air') return {};
    let cx = { a: null, b: null };
    if (q.mode === 'wire') cx.a = { label: gnawLabel(), fn: startGnaw };
    if (q.mode === 'feeder') cx.b = { label: q.cheeks >= 6 ? 'CHEEKS FULL' : 'STEAL A SEED', fn: stealSeed };
    else if (atHollow() && q.cheeks) cx.b = { label: 'STASH SEEDS (' + q.cheeks + ')', fn: stash };
    else if (q.mode === 'canopy') cx.b = { label: 'CLIMB DOWN', fn: () => { const t = q.tree; q.mode = 'climb'; q.on = t; q.ca = angTo(t.x, t.z, q.x, q.z); q.y = t.top - 0.3; q.tree = null; } };
    else if (q.mode === 'perch') cx.b = { label: 'CLIMB DOWN', fn: () => { q.mode = 'climb'; q.ca = angWrap(q.h + Math.PI); q.y = q.on.top - 0.3; } };
    else if (q.mode === 'climb' && q.on === HQ && Math.abs(q.y - HOLLOW_Y) < 0.7) cx.b = { label: 'HQ: NOTHING TO STASH', fn: () => { } };
    if (LESSON.context) cx = LESSON.context(cx) || cx;
    return cx;
  },
  press(n) { if (SQ.act && SQ.act.kind === 'stun') return; if (n === 'jump') sqLeap(); else if (n === 'voice') chitter(); else if (n === 'zoom') sqZoom(); },
  focus() { return { x: SQ.x, y: SQ.y, z: SQ.z, h: SQ.mode === 'climb' ? SQ.ca + Math.PI : SQ.h }; },
  camOpts() { const el = SQ.mode !== 'ground'; return { dist: el ? 3.6 : 3.2, height: el ? 1.7 : 1.4, look: 0.25, lead: 0.5, fov: 60 }; },
  camBoxes() { return CAMBOX; },
  chips() {
    const g = GARY, st2 = g.visible ? (g.planName === 'soak' ? 'ARMED. SOAKING.' : g.planName === 'decoy' ? 'Chasing a noise' : 'Outside, grumbling') : (g.distract || 0) > 0 ? 'At the front window (distracted)' : (g.watch || 0) > 0.3 ? 'Watching the feeder...' : 'Inside';
    const list = [{ name: 'GARY', st: st2, bars: [['ALERT', g.visible && g.planName === 'soak' ? 1 : (g.watch || 0) / (LESSON.garyWatch || 4.5), 'b2']], cls: g.visible && g.planName === 'soak' ? 'hot' : '' }];
    const dark = darkCount(); list.push({ name: 'THE GRID', st: dark ? dark + ' of 5 houses dark' : 'All houses powered', bars: [['DARK', dark / 5, '']], cls: 'vchip' });
    if (DUKE.on) list.push({ name: 'DUKE', st: DUKE.state === 'garage' ? 'Shut in the garage' : 'LOOSE', bars: [], cls: 'vchip' });
    return list;
  },
  meter() { return { label: 'CHAOS', v: (S.chaos % 100) / 100, text: S.chaos + ' pts' }; },
  statLine() { return `SEEDS ${SQ.cheeks}/6 · STASHED ${S.stashed}`; },
  labels(add) {
    const q = SQ;
    if (q.act && q.act.kind !== 'stun') add(q.x, q.y + 0.7, q.z, `<i style="width:${Math.min(100, q.act.t / q.act.d * 100)}%"></i>`, 'prog');
    if (d2(q.x, q.z, HQ.x, HQ.z) < 14 && q.cheeks) add(HQ.x, HOLLOW_Y + 0.5, HQ.z + HQ.r, 'HQ ▼', 'tag2 good');
    if (LESSON.id === 'orientation' || LESSON.id === 'spin') add(FEEDER.x, FEEDER.top + 0.9, FEEDER.z, FEEDER.spinner && HOUSES.gary.power ? 'FEEDMASTER 3000' : 'FEEDER', 'tag2');
    for (const w of WIRES) { if (w.cut) continue; const m = wirePt(w, w.L / 2), d = d2(m[0], m[2], q.x, q.z); if (d < 9 && (q.mode === 'perch' || q.mode === 'wire' || q.mode === 'roof')) add(m[0], m[1] + 0.5, m[2], w.guard ? 'ARMOURED' : w.primary ? 'MAIN LINE' : 'TO ' + HOUSES[w.house].short, w.guard ? 'tag2' : w.primary ? 'tag2 warn' : 'tag2 good'); }
    if (DUKE.on && DUKE.state === 'loose') add(DUKE.x, 1.4, DUKE.z, 'DUKE', 'tag2 warn');
    if (LESSON.id === 'lights' && LESSON.count && !XMAS.lit) add(HOUSES.hen.x, 6.5, HOUSES.hen.z, Math.max(0, Math.ceil((18 * 60 - G.clock) / LESSON.time.rate / 60 * 60 / 6)) + '...', 'tag2 warn');
  },
  report(win, grade) {
    const ev = [...new Set(S.events)].slice(0, 6).join(', ') || 'none';
    const gl = S.soaks ? `Soaked the rodent ${S.soaks} time${S.soaks > 1 ? 's' : ''}. Victory is near.` : 'Saw nothing. Felt watched.';
    return {
      stamp: win ? 'COMPLETE ' + grade : null, failStamp: 'COMPROMISED',
      text: win ? (LESSON.endText || 'Mission complete.') : (G.failWhy || 'Mission incomplete.'),
      evalHead: 'FILE NOTES', evals: `<b>HQ assessment:</b> ${S.cut} line${S.cut === 1 ? '' : 's'} cut, ${darkCount()} house${darkCount() === 1 ? '' : 's'} dark at exfiltration. Incidents logged: ${ev}.${S.zaps ? ' Agent was zapped ' + S.zaps + ' time' + (S.zaps > 1 ? 's' : '') + '; fur expected to recover.' : ''}<br><b>Gary\'s incident log:</b> ${gl}`,
      stats: `Chaos: ${S.chaos} pts. Seeds stolen: ${S.seeds}, stashed: ${S.stashed}. Chitters: ${S.chits}.`
    };
  },
  state() { return { sq: [+SQ.x.toFixed(2), +SQ.z.toFixed(2), +SQ.y.toFixed(2), +SQ.h.toFixed(2)], mode: SQ.mode, wire: SQ.wire && SQ.wire.id, cheeks: SQ.cheeks, stashed: S.stashed, dark: darkCount(), chaos: S.chaos, soaks: S.soaks, zaps: S.zaps, gary: [GARY.visible, GARY.planName], ctx: (() => { const c = GAME.context(); return [c.a && c.a.label, c.b && c.b.label]; })() }; },
  menuScene() { setSky('dusk'); resetCourt(); sqReset(-11.5, 5, 0); SQ.mode = 'perch'; SQ.on = POLES[2]; SQ.h = 0.6; },
  idle(dt) { }
};
function buildAtlas() { atlasRect('sign_PROOF', 160, 160, (c, W, H) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, W, H); c.strokeStyle = '#c23b2e'; c.lineWidth = 6; c.strokeRect(8, 8, W - 16, H - 16); c.fillStyle = '#c23b2e'; fitText(c, 'SQUIRREL', W, H, 34, 'Georgia, serif', 'bold', H * 0.4); fitText(c, 'PROOF', W, H, 40, 'Georgia, serif', 'bold', H * 0.66); }); }
window.OB = Object.assign(API, { SQ, GARY, WIRES, HOUSES, POLES, TREES, FEEDER, DUKE, DOOR, PARTY, XMAS, RES, S, OBJ, G, SET, RSTAT,
  tp(x, z, h) { Object.assign(SQ, { x, z, y: 0, mode: 'ground', wire: null, on: null, roof: null, tree: null, act: null }); if (h !== undefined) SQ.h = h; camSnap = true; },
  onWire(id, s, dir = 1) { const w = WIRES.find(w => w.id === id); sqOnWire(w, s === undefined ? w.L / 2 : s, dir); wirePt(w, SQ.s, _wp); SQ.x = _wp[0]; SQ.y = _wp[1]; SQ.z = _wp[2]; camSnap = true; },
  ctx: () => GAME.context(), doA: () => { const c = GAME.context(); if (c.a) c.a.fn(); return c.a && c.a.label; }, doB: () => { const c = GAME.context(); if (c.b) c.b.fn(); return c.b && c.b.label; } });
boot();

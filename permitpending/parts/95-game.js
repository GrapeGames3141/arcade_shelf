// ---------- Permit Pending: game hooks, sounds, boot ----------
Object.assign(SFX, {
  ding: v => { AU.tone(784, 0.12, 'square', 0.12 * v); AU.tone(1175, 0.2, 'square', 0.1 * v, 0, 0.08); },
  win: v => { [392, 523, 659, 784, 1046].forEach((f, i) => AU.tone(f, 0.28, 'square', 0.12 * v, 0, i * 0.1)); },
  lose: v => { [392, 349, 294, 262].forEach((f, i) => AU.tone(f, 0.32, 'square', 0.1 * v, 0, i * 0.16)); },
  gnaw: v => { for (let i = 0; i < 14; i++) AU.noise(0.04, 3200, 1800, 2, 0.16 * v, 'bandpass', i * 0.075); },
  creak: v => { AU.tone(140, 0.9, 'sawtooth', 0.06 * v, 90); AU.noise(0.9, 400, 200, 4, 0.08 * v); },
  thud: v => { AU.tone(90, 0.4, 'sine', 0.5 * v, 40); AU.noise(0.3, 600, 150, 0.8, 0.3 * v); },
  slap: v => { AU.noise(0.05, 1800, 900, 0.6, 0.6 * v); AU.noise(0.7, 2500, 400, 0.5, 0.35 * v, 'bandpass', 0.03); },
  thwack: v => AU.noise(0.08, 900, 500, 1, 0.4 * v),
  splash: v => AU.noise(0.8, 2200, 400, 0.6, 0.35 * v), dive: v => { AU.tone(500, 0.18, 'sine', 0.2 * v, 160); AU.noise(0.3, 1500, 500, 0.8, 0.15 * v); },
  whistle: v => { AU.tone(2600, 0.12, 'sine', 0.18 * v); AU.tone(2600, 0.3, 'sine', 0.18 * v, 2500, 0.16); },
  stamp: v => { AU.noise(0.08, 300, 120, 1, 0.5 * v); AU.tone(110, 0.15, 'square', 0.15 * v); },
  build: v => { AU.noise(0.07, 700, 300, 1.4, 0.35 * v); AU.noise(0.07, 500, 250, 1.4, 0.3 * v, 'bandpass', 0.12); },
  mud: v => { AU.noise(0.25, 300, 120, 1.2, 0.3 * v); }, snap: v => AU.noise(0.06, 3000, 1500, 1, 0.3 * v),
  grab: v => AU.tone(420, 0.08, 'triangle', 0.15 * v, 560), drop: v => AU.noise(0.1, 500, 200, 1, 0.2 * v),
  hop: v => AU.tone(260, 0.15, 'sine', 0.15 * v, 420), zoom: v => AU.noise(0.4, 600, 2600, 2, 0.12 * v)
});
Object.assign(MUSIC, { bpm: 118, prog: [[41, 45, 48, 53], [46, 50, 53, 58], [48, 52, 55, 60], [41, 45, 48, 53]], mel: [72, -1, 72, 74, 77, -1, 74, -1, 72, -1, 69, -1, 70, -1, 72, -1, 77, -1, 79, 77, 76, -1, 74, -1, 72, 74, 72, -1, 69, -1, -1, -1], bass: 'square', lead: 'triangle', swing: 0.1, tick: true });

const GAME = {
  api: 'PP', lessonWord: 'PROJECT', nextWord: 'NEXT PROJECT', reportHead: 'COMPLETION REPORT',
  buttons: { jump: 'HOP/DIVE', voice: 'TAIL SLAP', zoom: 'SCURRY', a: 'TEETH', b: 'PAWS' },
  doneLine: 'Brief complete. Keep building for extra credit, or file the report.',
  timeUp: 'Close of business. The project was not finished. Public Works is calling it a "win". Unacceptable.',
  howTo: `<b>Move</b> W/S forward and back, A/D turn (phone: the stick, bottom left). <b>HOP/DIVE</b> Space: hop on land; in deep water, dive out of sight.
  <b>TEETH</b> E: gnaw trees and town property, build into a dam. <b>PAWS</b> F: pick up, drop, scoop mud in the water.
  <b>TAIL SLAP</b> Q: a loud splash that sends Inspector Pratt to look. <b>SCURRY</b> Shift: a burst of speed on land.<br>
  A dam raises the water upstream. Higher dams flood more: logs add most, mud seals leaks. Inspector Pratt grows <b>suspicious</b> when she sees you working;
  at full she writes a citation and takes what you carry. Three citations and you are relocated.`,
  init() {
    buildAtlas(); buildSolids(); buildNav(); buildTerrain(); buildStatic();
    setSky('day'); resetTrees(); floodFill(); gusReset(creekX(-6) + 2.6, -6, 0);
    camSnap = true;
  },
  start(L) {
    Object.assign(S, { cites: 0, used: 0, gnawed: 0, built: 0, maxDam: 0, wet: 0, wetMax: 0, slaps: 0, logs: 0 });
    for (let i = SOLIDS.length - 1; i >= 0; i--) if (SOLIDS[i].board) SOLIDS.splice(i, 1);
    LIFEGUARD.visible = false; LIFEGUARD.active = false; GUS.hat = true;
  },
  update(dt) {
    waterUpdate(dt); gusUpdate(dt); matsUpdate(dt); treesUpdate(dt); prattUpdate(dt); splashUpdate(dt);
    for (const h of HUMS) if (h.visible && h.active !== false) { const d = d2(h.x, h.z, GUS.x, GUS.z); if (d < 0.5 && d > 1e-4 && GUS.mode !== 'hop' && Math.abs(h.y - GUS.y) < 1) { GUS.x = h.x + (GUS.x - h.x) / d * 0.5; GUS.z = h.z + (GUS.z - h.z) / d * 0.5; } }
    AU.loop('creek', 0.035, 1200, 0.5);
  },
  draw() {
    drawTrees(); drawGus(); drawMats(); drawDams(); drawWater(); drawSplash();
    for (const g of GNAW) if (g.alive && g.kind === 'nobeav') { const ty = terrH(g.x, g.z); cyl(g.x, ty + 0.75, g.z, 0.045, 1.5, C('#8a8f96')); signBoard(g.x, ty + 1.3, g.z + 0.05, 0, 0.9, 0.32, ATLAS.rects.sign_NOBEAV, C('#ffffff'), 0.04); }
    for (const g of GNAW) if (g.alive && g.kind === 'ribbon') { box(g.x, BRIDGE.deck + 0.7, 2, 0.04, 0.12, 4.3, C('#d22f2f')); put('sph', g.x, BRIDGE.deck + 0.7, 2, 0, 0, 0, 0.12, 0.25, 0.4, C('#d22f2f')); }
    if (LESSON && LESSON.draw) LESSON.draw();
  },
  context() {
    const g = GUS; if (g.mode !== 'walk') return {};
    let cx = { a: null, b: null };
    const bh = buildHere();
    if (bh) cx.a = bh; else if (!g.carry) { const t = gnawTarget(); if (t) cx.a = { label: t.label, fn: () => startGnaw(t) }; }
    const near = !g.carry && nearestMat(0.9);
    if (g.carry) cx.b = { label: 'DROP THE ' + g.carry.name.toUpperCase(), fn: dropMat };
    else if (near) cx.b = { label: 'PICK UP THE ' + near.name.toUpperCase(), fn: () => grabMat(near) };
    else if (g.swim && !inPool(g.x, g.z)) cx.b = { label: 'SCOOP MUD', fn: scoopMud };
    if (LESSON.context) cx = LESSON.context(cx) || cx;
    return cx;
  },
  press(n) { if (GUS.mode === 'stun') return; if (n === 'jump') gusHop(); else if (n === 'voice') tailSlap(); else if (n === 'zoom') gusZoom(); },
  focus() { return { x: GUS.x, y: Math.max(GUS.y, GUS.wl !== null && GUS.swim ? GUS.wl - 0.2 : GUS.y), z: GUS.z, h: GUS.h }; },
  camOpts() { return { dist: 4.4, height: 2.1, look: 0.35, lead: 0.8, fov: 58 }; },
  camBoxes() { return CAMBOX; },
  camGround(x, z) { const w = waterLevelAt(x, z); return Math.max(terrH(x, z), w === null ? -9 : w); },
  chips() {
    const P = PRATT, st2 = P.chase > 0 ? 'COMING FOR YOU' : P.planName === 'dam' ? 'Taking a dam apart' : P.planName === 'investigate' ? 'Investigating a noise' : P.sus > 60 ? 'Very suspicious' : P.task || 'Patrolling';
    const list = [{ name: 'PRATT', st: st2, bars: [['SUSPICION', P.sus / 100, 'b2'], ['CITATIONS', S.cites / 3, '']], cls: P.chase > 0 ? 'hot' : '' }];
    if (LIFEGUARD.visible) list.push({ name: 'TYLER', st: LIFEGUARD.pose === 'phone' ? 'On his phone' : LIFEGUARD.onChair ? 'In the chair' : 'Patrolling the pool', bars: [], cls: 'vchip' });
    return list;
  },
  meter() { const goal = LESSON.wetGoal || 200; return { label: 'WETLAND', v: FLOOD.area / goal, text: FLOOD.area + ' m²' }; },
  statLine() { let h = 0; for (const s of SEG) h = Math.max(h, damHeight(s)); return (LESSON.statLine ? LESSON.statLine() + ' · ' : '') + `TALLEST DAM ${Math.round(h * 100)} cm`; },
  labels(add) {
    const g = GUS;
    if (g.mode === 'gnaw') add(g.x, g.y + 0.9, g.z, `<i style="width:${Math.min(100, g.modeT / g.modeD * 100)}%"></i>`, 'prog');
    if (PRATT.visible && (PRATT.sus > 55 || PRATT.chase > 0)) add(PRATT.x, PRATT.y + 2.4, PRATT.z, PRATT.chase > 0 ? 'CITATION!' : '?!', 'tag2 warn');
    for (const s of SEG) if (s.items.length && d2(s.x, s.z, g.x, g.z) < 9) add(s.x, Math.max(s.crest, s.bed + 0.4) + 0.6, s.z, (s.i === CULVERT_SEG && (s.plug || 0) < 1 ? `PLUG ${Math.round((s.plug || 0) * 100)}%` : `DAM ${Math.round(damHeight(s) * 100)} cm`) + (s.seal > 0.3 ? ' · SEALED' : ''), 'tag2');
    if (LESSON.id === 'culvert' && !OBJ.isDone('plug')) add(creekX(CULVERT.z), 0.9, CULVERT.z - 1.3, 'CULVERT ▼', 'tag2 good');
    if (g.dive > 0) add(g.x, g.y + 0.9, g.z, 'UNDERWATER ' + Math.ceil(g.dive), 'tag2');
    if (LESSON.labels) LESSON.labels(add);
  },
  report(win, grade) {
    let h = 0; for (const s of SEG) h = Math.max(h, damHeight(s));
    const P = S.cites === 0 ? 'No violations observed. That is what worries me.' : S.cites === 1 ? 'One citation issued. He ate the carbon copy.' : 'Multiple citations. He is building something with them.';
    return {
      stamp: win ? 'APPROVED ' + grade : null, failStamp: 'DENIED',
      text: win ? (LESSON.endText || 'Project complete.') : (G.failWhy || 'Not finished.'),
      evalHead: 'SIGN-OFF', evals: `<b>Gus, Chief Engineer:</b> Wetland reclaimed: ${S.wetMax} m². Tallest dam: ${Math.round(h * 100)} cm. Materials sourced locally (from the town). Ahead of schedule. Under budget (no budget).<br><b>Inspector Pratt, Public Works:</b> ${P}`,
      stats: `Materials used: ${S.used}. Things gnawed: ${S.gnawed}. Tail slaps: ${S.slaps}. Citations: ${S.cites}/3.`
    };
  },
  state() { return { gus: [+GUS.x.toFixed(2), +GUS.z.toFixed(2), +GUS.y.toFixed(2), +GUS.h.toFixed(2)], swim: GUS.swim, dive: +GUS.dive.toFixed(1), mode: GUS.mode, carry: GUS.carry && GUS.carry.kind, area: FLOOD.area, by: FLOOD.areaBy, sus: Math.round(PRATT.sus), cites: S.cites, pratt: [+PRATT.x.toFixed(1), +PRATT.z.toFixed(1), PRATT.planName], ctx: (() => { const c = GAME.context(); return [c.a && c.a.label, c.b && c.b.label]; })() }; },
  menuScene() { setSky('day'); resetWorld(); gusReset(creekX(-3), -3, Math.PI * 0.15); PRATT.x = creekX(-1) + 4; PRATT.z = 0; PRATT.y = 0.12; PRATT.route = []; },
  idle(dt) { if (G.phase === 'menu') waterUpdate(dt); }
};
window.PP = Object.assign(API, { GUS, PRATT, SEG, FLOOD, MATS, TREES, GNAW, S, OBJ, G, SET, RSTAT, MAYOR, LIFEGUARD,
  tp(x, z, h) { GUS.x = x; GUS.z = z; if (h !== undefined) GUS.h = h; GUS.y = supportAt(x, z, 5, 9); settleGus(1); camSnap = true; },
  ctx: () => GAME.context(), doA: () => { const c = GAME.context(); if (c.a) c.a.fn(); return c.a && c.a.label; }, doB: () => { const c = GAME.context(); if (c.b) c.b.fn(); return c.b && c.b.label; } });
boot();

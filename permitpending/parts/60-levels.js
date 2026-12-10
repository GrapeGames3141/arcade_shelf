// ---------- Permit Pending: the five projects ----------
function resetWorld() {
  for (const s of SEG) Object.assign(s, { crest: -99, seal: 0, items: [], logs: 0, plug: 0, W: s.bed + 0.3, target: s.bed + 0.3 });
  MATS.length = 0; GNAW.length = 0; SPLASH.length = 0; resetTrees(); hideTown(); floodFill();
  Object.assign(PRATT, { visible: true, active: true, off: false, sus: 0, chase: 0, ri: 0, damCd: {}, bub: null, look: null, lost: 0, slow: 1 });
  setPlan(PRATT, '', [], 0); PRATT.schedule = patrolSchedule;
}
function scatterSticks(list) { for (const [x, z, k] of list) makeMat(k || 'stick', x, z); }
const noCiteExtra = { id: 'nocite', text: 'No citations' };
const noCiteCheck = win => { if (win && S.cites === 0) OBJ.done('nocite'); };
const citeBonus = () => Math.max(0, 3 - S.cites) + Math.min(2, S.maxDam);
const LESSONS = [
  // ---------------------------------------------------------------- 1
  {
    id: 'culvert', title: 'The Culvert', section: 'PHASE ONE',
    time: { start: 7 * 60, end: 7 * 60 + 45, rate: 0.17 },
    rule: 'Public Works has put a pipe under the park path so the creek can "drain". Drain. As if water should simply leave. Fix it.',
    tips: ['Carry sticks, logs or mud to the culvert (the pipe under the path) and PLUG it. Four loads does it.', 'Gnaw a tree for a log and two sticks. In the water, MOUTH scoops mud.', 'Inspector Pratt gets suspicious if she sees you carrying or gnawing. JUMP in deep water to dive out of sight.', 'She takes dams apart when she walks past. SLAP your tail in the water somewhere else to send her to look.'],
    obj: [{ id: 'plug', text: 'Plug the culvert' }, { id: 'wet', text: 'Reclaim wetland: {n} m²', need: 90 }],
    extra: [{ id: 'sign', text: 'Gnaw down the NO BEAVERS sign' }, { id: 'path', text: 'Put the park path under water' }, noCiteExtra],
    intro: 'A pipe. Under a perfectly good berm. Somebody went to college for this.',
    wetGoal: 90,
    setup() {
      setSky('dawn'); resetWorld();
      gusReset(creekX(-24), -24, 0); GUS.hat = true;
      scatterSticks([[creekX(-20) - 2.6, -20], [creekX(-18) + 2.8, -18], [creekX(-12) - 3, -11.5], [creekX(-26) + 2.5, -26.5], [creekX(-9) + 2.8, -9], [-8, -16.5]]);
      makeMat('log', creekX(-22) + 3.2, -22.4);
      const cvx = creekX(CULVERT.z);
      GNAW.push({ x: cvx - 3.6, z: CULVERT.z - 1.6, r: 0.9, t: 1.8, label: 'GNAW THE SIGN', alive: true, kind: 'nobeav', solid: { x0: cvx - 3.7, x1: cvx - 3.5, z0: CULVERT.z - 1.7, z1: CULVERT.z - 1.5, top: 2, base: 0 },
        fn: g => { OBJ.done('sign'); makeMat('sign', g.x, g.z + 0.4); pop(g.x, 1.2, g.z, 'SIGN: REMOVED', 'good'); if (sees(PRATT, g.x, g.z, 16)) suspicion(25, 'Was that... my sign?'); } });
      PRATT.x = -12; PRATT.z = -16; PRATT.y = groundHuman(-12, -16);
      PRATT.route = [[-12, -16.4], [cvx - 3.2, -15.6, 'clipboard', 2.5], [cvx + 4, -15.4], [9, -18], [6, -24], [-2, -26.5], [-10, -24], [-16, -19]];
    },
    tick() {
      if ((SEG[CULVERT_SEG].plug || 0) >= 1 && !OBJ.isDone('plug')) { OBJ.done('plug'); narr('The culvert is plugged. The creek is thinking about it.'); }
      OBJ.set('wet', Math.max(OBJ.have('wet'), FLOOD.areaBy.meadow + Math.max(0, FLOOD.area - FLOOD.areaBy.meadow) * 0.5));
      if (SEG[CULVERT_SEG].W > CULVERT.top + 0.05) OBJ.done('path');
    },
    beforeEnd: noCiteCheck, bonus: citeBonus,
    endText: 'The meadow is now a wetland. The ducks have moved in. Public Works has been informed and is "drafting a response".'
  },
  // ---------------------------------------------------------------- 2
  {
    id: 'bridge', title: 'Main Street Bridge', section: 'PHASE ONE',
    time: { start: 10 * 60, end: 10 * 60 + 45, rate: 0.17 },
    rule: 'The town has built a new bridge on Main Street. It stands on two legs and nothing else. It needs reinforcing. Logs, specifically. Many.',
    tips: ['Logs count when you build them into the dam under the bridge (or within a few metres of it).', 'Logs are heavy on land. They float: drop one in the creek upstream and it drifts down to the bridge.', 'Mud seals a dam so less water leaks through.', 'The ribbon-cutting is at 10:30. The ribbon is gnawable. Just saying.'],
    obj: [{ id: 'logs', text: 'Reinforce the bridge with logs {n}', need: 6 }, { id: 'deck', text: 'Raise the water to the bridge beams' }],
    extra: [{ id: 'ribbon', text: 'Cut the ribbon before the mayor does' }, { id: 'ceremony', text: 'Flood the ceremony (water at the beams during the speech)' }, noCiteExtra],
    intro: 'Ten o\'clock. Bunting on the bridge. The mayor is due at half past. Plenty of time.',
    wetGoal: 200,
    setup() {
      setSky('day'); resetWorld();
      gusReset(creekX(-6), -6, 0);
      scatterSticks([[creekX(-3) - 2.8, -3], [creekX(6) + 2.8, 6.5], [creekX(-10) + 2.6, -10.5]]);
      makeMat('log', creekX(-12) - 3, -12); makeMat('log', creekX(10) + 3.2, 11);
      const bx = creekX(BRIDGE.z);
      GNAW.push({ x: bx, z: 2, y: BRIDGE.deck, r: 1.1, t: 1.0, label: 'GNAW THE RIBBON', alive: true, kind: 'ribbon', fn: g => { OBJ.done('ribbon'); makeMat('ribbon', g.x + 0.6, 2.6); narr('The ribbon has been cut. Unofficially. By an engineer.'); this.ribbonCut = true; } });
      PRATT.x = 10; PRATT.z = 3.5; PRATT.y = groundHuman(10, 3.5);
      PRATT.route = [[10, 5.3], [bx + 4.2, 5.2, 'look', 2], [bx - 4.2, 5.2], [-10, 5.3], [-10, -0.8], [bx - 4.2, -0.8, 'clipboard', 2], [bx + 4.2, -0.8], [8, -0.8]];
      this.ribbonCut = false; this.cer = 0;
    },
    tick() {
      const L = this, bx = creekX(BRIDGE.z);
      let logs = 0; for (let k = -3; k <= 3; k++) logs += SEG[BRIDGE_SEG + k].logs; OBJ.set('logs', logs);
      let bw = -9; for (let k = -3; k <= 1; k++) bw = Math.max(bw, SEG[BRIDGE_SEG + k].W); L.bw = bw;
      if (bw >= BRIDGE.deck - 0.3) { OBJ.done('deck'); if (L.cer === 1) OBJ.done('ceremony'); }
      if (L.cer === 0 && G.clock >= 10 * 60 + 26) {
        L.cer = 1; MAYOR.visible = MAYOR.active = true; MAYOR.x = bx + 1.2; MAYOR.z = 1.2; MAYOR.y = BRIDGE.deck; MAYOR.h = Math.PI / 2 + 0.3; placeCrowd(5, bx + 6, 2, 2.2, bx, 2);
        setPlan(MAYOR, 'speech', [st.say('Citizens of Fennick Falls! Welcome!'), st.pose('talk', 4), st.say('This bridge will stand for a hundred years!'), st.pose('talk', 4), st.say(() => L.ribbonCut ? '...Somebody has already cut the ribbon.' : 'And now, the ribbon!'), st.pose(L.ribbonCut ? 'shrug' : 'scissors', 3),
          st.do(() => { if (!L.ribbonCut) { const g = GNAW.find(g => g.kind === 'ribbon'); if (g) g.alive = false; L.ribbonCut = 'mayor'; } }), st.say('I declare this bridge OPEN!'), st.pose('cheer', 3), st.do(() => { L.cer = 2; })], 3);
        MAYOR.schedule = h => setPlan(h, 'wave', [st.pose('wave', 3)], 0);
        narr('The ribbon-cutting has started on the bridge.');
      }
      if (L.cer >= 1 && (L.bw || -9) > BRIDGE.deck - 0.28 && !L.wetLine) { L.wetLine = true; hsay(pick(CROWD.filter(c => c.visible)) || MAYOR, 'Is it supposed to do that?'); }
    },
    labels(add) { const bx = creekX(BRIDGE.z); add(bx, BRIDGE.deck + 1.2, 2, `WATER ${Math.max(0, Math.round((BRIDGE.deck - 0.3 - (this.bw || -9)) * 100))} cm BELOW THE BEAMS`, 'tag2'); },
    beforeEnd: noCiteCheck, bonus: citeBonus,
    endText: 'The bridge is reinforced and partly submerged. The mayor called it "a water feature" on local radio.'
  },
  // ---------------------------------------------------------------- 3
  {
    id: 'pool', title: 'The Splash Pad', section: 'PHASE TWO',
    time: { start: 13 * 60, end: 13 * 60 + 40, rate: 0.17 },
    rule: 'The town pool is a large body of still water with no dam, no lodge and no beavers. Three planning failures in one.',
    tips: ['Carry building material into the pool and ADD TO THE LODGE. Getting out of the pool takes a hop (JUMP at the edge).', 'Tyler the lifeguard hauls you out if he can reach you. He checks his phone a lot.', 'The lifeguard chair is gnawable when he is not sitting in it.', 'The diving board: stand on the end and JUMP.'],
    obj: [{ id: 'lodge', text: 'Build a lodge in the pool {n}', need: 8 }, { id: 'chair', text: 'Topple the lifeguard chair' }],
    extra: [{ id: 'noodle', text: 'Build the pool noodle into the lodge' }, { id: 'dive', text: 'Perfect dive off the board' }, noCiteExtra],
    intro: 'Still water. Chlorinated, but still. This is a building site.',
    lodge: true, wetGoal: 200,
    setup() {
      setSky('day'); resetWorld();
      gusReset(creekX(-9) + 2.6, -9, Math.PI / 2);
      scatterSticks([[creekX(-12) + 3, -12], [creekX(-6) + 3.2, -6.5], [creekX(-14) + 2.7, -14.5], [creekX(-3) + 3, -2.5], [6, -9], [7.5, -13.5], [creekX(-18) + 2.8, -18]]);
      makeMat('noodle', 12.5, -9, { h: 0.4 });
      this.lodgeN = 0; this.noodle = false;
      // lifeguard chair (gnawable) on the west side of the pool
      const cx = POOL.x0 - 1.0, cz = (POOL.z0 + POOL.z1) / 2; this.chair = { x: cx, z: cz, fall: 0, up: true };
      GNAW.push({ x: cx, z: cz, r: 0.9, t: 3.0, label: 'GNAW THE LIFEGUARD CHAIR', alive: true, kind: 'chair', solid: { x0: cx - 0.35, x1: cx + 0.35, z0: cz - 0.35, z1: cz + 0.35, top: GR + 2.2, base: 0 },
        fn: g => { this.chair.fall = 0.001; g.solid = null; OBJ.done('chair'); AU.sfx('creak', g.x, g.z); later(1, () => { AU.sfx('splash', g.x, g.z); hsay(LIFEGUARD, 'MY CHAIR!'); }); } });
      SOLIDS.push(this.board = { x0: POOL.x1 - 0.85, x1: POOL.x1 - 0.35, z0: POOL.z0 - 2.1, z1: POOL.z0 + 0.1, top: GR + 0.48, base: GR + 0.3, board: true });
      const LG = LIFEGUARD; Object.assign(LG, { visible: true, active: true, x: cx, z: cz, y: GR + 1.4, h: Math.PI / 2, onChair: true, bub: null });
      const L = this;
      LG.schedule = h => {
        if (L.chair.fall === 0 && h.onChair) { h.y = GR + 1.4; h.h = Math.PI / 2; setPlan(h, 'sit', [st.pose(rnd() < 0.45 ? 'phone' : 'sit', rr(4, 8))], 0); return; }
        h.onChair = false; h.y = groundHuman(h.x, h.z);
        setPlan(h, 'walk', [st.go(POOL.x0 - 1.2, rr(POOL.z0, POOL.z1)), st.pose(rnd() < 0.5 ? 'phone' : 'stand', rr(4, 7))], 0);
      };
      PRATT.x = -4; PRATT.z = 5.2; PRATT.y = groundHuman(-4, 5.2);
      PRATT.route = [[-4, 5.3], [8, 5.3], [8.5, -0.8, 'look', 2], [8.6, -14.6], [17.6, -14.6, 'clipboard', 2], [17.6, -3.6], [8.6, -3.6], [2, -0.8]];
    },
    tick(dt) {
      const L = this, LG = LIFEGUARD, g = GUS;
      if (L.chair.fall > 0 && L.chair.fall < 1) { L.chair.fall = Math.min(1, L.chair.fall + dt * 1.4); if (LG.onChair) { LG.onChair = false; LG.y = GR + 0.16; LG.x = L.chair.x - 0.8; setPlan(LG, '', [], 0); } }
      // lifeguard: whistle when Gus is in the pool, haul him out if he can reach
      const inP = inPool(g.x, g.z), sees2 = sees(LG, g.x, g.z, 14, 1.6) || LG.onChair && inP && LG.pose !== 'phone';
      if (inP && sees2 && LG.planName !== 'haul' && LG.pose !== 'phone') {
        if (rnd() < dt * 0.6) { hsay(LG, pick(['OUT OF THE POOL!', 'HEY! NO BEAVERS!', 'That is NOT a swimmer!'])); AU.sfx('whistle', LG.x, LG.z); }
        const ex = clamp(g.x, POOL.x0 - 0.8, POOL.x1 + 0.8), ez = clamp(g.z, POOL.z0 - 0.8, POOL.z1 + 0.8), edgeD = Math.min(g.x - POOL.x0, POOL.x1 - g.x, g.z - POOL.z0, POOL.z1 - g.z);
        if (edgeD < 1.4) {
          LG.onChair = false; LG.y = GR + 0.16;
          setPlan(LG, 'haul', [st.go(g.x < (POOL.x0 + POOL.x1) / 2 ? POOL.x0 - 0.7 : POOL.x1 + 0.7, clamp(g.z, POOL.z0, POOL.z1), { run: true, near: 0.5 }), st.until(h => {
            const d = Math.min(GUS.x - POOL.x0, POOL.x1 - GUS.x, GUS.z - POOL.z0, POOL.z1 - GUS.z);
            if (inPool(GUS.x, GUS.z) && d < 1.3 && d2(h.x, h.z, GUS.x, GUS.z) < 2.2) { L.haul(); return true; }
            return true;
          }, 'crouch', 1), st.pose('stand', 1)], 5);
        }
      }
      if (inP && LG.pose === 'phone' && rnd() < dt * 0.05) hsay(LG, pick(['...one sec...', 'lol', '...']));
      // diving board
      if (g.mode === 'hop' && g.hop && g.hop.fromBoard && inPool(g.x, g.z) && !OBJ.isDone('dive')) { }
    },
    haul() {
      const g = GUS; if (g.carry) { g.carry.held = false; g.carry.x = POOL.x0 - 2.5; g.carry.z = g.z; g.carry.y = matGround(g.carry.x, g.carry.z); g.carry = null; }
      g.x = POOL.x0 - 2.6; g.z = clamp(g.z, POOL.z0 - 1.5, POOL.z1 + 1.5); g.y = supportAt(g.x, g.z, 3); g.swim = false; gusSetMode('stun', 1.0);
      hsay(LIFEGUARD, 'OUT. And STAY out.'); AU.sfx('whistle'); narr('Hauled out of the pool by a teenager. Undignified. Temporary.'); camSnap = true;
    },
    addLodge() {
      const it = GUS.carry; if (!it || gusBusy()) return;
      gusSetMode('build', 0.7, () => { it.held = false; it.gone = true; GUS.carry = null; this.lodgeN++; OBJ.inc('lodge'); S.built++; S.used++; AU.sfx('build', GUS.x, GUS.z); pop(GUS.x, 0.9, GUS.z, 'LODGE +1', 'good'); if (it.kind === 'noodle') { OBJ.done('noodle'); narr('The noodle is load-bearing now.'); } });
    },
    context(cx) {
      const g = GUS, b = this.board;
      if (!gusBusy() && g.y > GR + 0.4 && g.x > b.x0 && g.x < b.x1 && g.z > POOL.z0 - 0.8 && g.z < b.z1) cx.a = { label: 'DIVE!', fn: () => this.dive() };
      return cx;
    },
    dive() {
      const g = GUS; g.h = 0; g.hop = { x0: g.x, z0: g.z, y0: g.y, x1: g.x, z1: POOL.z0 + 1.8, y1: POOL.level - 0.1, land: () => { AU.sfx('splash', g.x, g.z); for (let i = 0; i < 16; i++) SPLASH.push({ x: g.x, y: 0.1, z: g.z, vx: rr(-2, 2), vy: rr(2, 5), vz: rr(-2, 2), t: 0 }); OBJ.done('dive'); pop(g.x, 1.5, g.z, 'PERFECT 10', 'good'); for (const h of HUMS) if (h.visible && h !== PRATT && d2(h.x, h.z, g.x, g.z) < 14) hsay(h, pick(['...Ten.', 'Nine point five.', 'Show-off.'])); } };
      gusSetMode('hop', 0); AU.sfx('hop');
    },
    draw() {
      const c = this.chair; if (!c) return;
      pushXf(c.x, GR + 0.16, c.z, Math.PI / 2, -c.fall * c.fall * 1.45, 0, 1);
      for (const [dx, dz] of [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]]) limb(dx, 0, dz, dx * 0.6, 1.3, dz * 0.6, 0.04, COL.white);
      box(0, 1.35, 0, 0.6, 0.06, 0.6, C('#e8e2d0')); box(0, 1.7, -0.3, 0.6, 0.6, 0.05, C('#e8e2d0')); cyl(0, 2.3, 0, 0.6, 0.05, C('#d23b2f'));
      popXf();
      // the lodge
      const n = this.lodgeN; if (n > 0) { const px = (POOL.x0 + POOL.x1) / 2, pz = (POOL.z0 + POOL.z1) / 2, k = Math.min(1, n / 8); put('sph', px, POOL.level - 0.2, pz, 0, 0, 0, 1.0 + 1.6 * k, 0.4 + 1.3 * k, 1.0 + 1.6 * k, C('#7a5a3a')); for (let i = 0; i < n * 3; i++) { const a = i * 2.39, r = (0.3 + (i % 5) * 0.12) * (0.6 + k); put('cyl', px + Math.sin(a) * r, POOL.level + 0.1 + (i % 4) * 0.12 * k, pz + Math.cos(a) * r, a, 1.2, 0, 0.06, 1.1, 0.06, C('#8a6a48')); } }
    },
    beforeEnd: noCiteCheck, bonus: citeBonus,
    endText: 'The pool now contains one lodge, zero swimmers and a very confused lifeguard. Attendance is "down".'
  },
  // ---------------------------------------------------------------- 4
  {
    id: 'arbor', title: 'Arbor Day', section: 'PHASE TWO',
    time: { start: 14 * 60, end: 14 * 60 + 45, rate: 0.17 },
    rule: 'For Arbor Day the town has planted eight young trees along Main Street, in pots, with ribbons. Pre-cut. Pre-delivered. Practically a gift.',
    tips: ['Saplings gnaw in a second. Townsfolk who see it will shout for the inspector.', 'Build them into a dam. A metre high is the brief.', 'The mayor\'s speech is at the gazebo at half past two. The podium is wood.'],
    obj: [{ id: 'sap', text: 'Harvest the ceremonial saplings {n}', need: 8 }, { id: 'dam', text: 'Build a dam 1 metre high' }],
    extra: [{ id: 'podium', text: 'Gnaw the podium during the speech' }, { id: 'sapdam', text: 'Build all 8 saplings into a dam {n}', need: 8 }, noCiteExtra],
    intro: 'Arbor Day. A day to celebrate trees. Celebrated.',
    wetGoal: 200,
    setup() {
      setSky('day'); resetWorld();
      gusReset(creekX(8), 8, Math.PI);
      scatterSticks([[creekX(12) + 2.8, 12], [creekX(6) - 2.8, 6.5]]);
      this.saps = 0; this.speech = 0;
      const xs = [-17, -13, -9, -5.5, 6, 9.5, 13, 17];
      for (const x of xs) GNAW.push({ x, z: 5.7, r: 0.9, t: 1.1, label: 'GNAW THE SAPLING', alive: true, kind: 'sapling', solid: { x0: x - 0.3, x1: x + 0.3, z0: 5.4, z1: 6.0, top: GR + 0.6, base: 0 },
        fn: g => { OBJ.inc('sap'); makeMat('sapling', g.x, g.z + 0.8, { h: 0 }); AU.sfx('snap', g.x, g.z);
          const w = HUMS.find(h => h !== PRATT && h.visible && h.active !== false && sees(h, g.x, g.z, 12, 1.5)); if (w) { hsay(w, pick(['HEY! That beaver!', 'Inspector! The trees!', 'Is he allowed to do that?'])); suspicion(18); PRATT.look = { x: g.x, z: g.z }; } } });
      GNAW.push({ x: -12, z: 11.6, y: GR - 0.6, r: 1.0, t: 2.2, label: 'GNAW THE PODIUM', alive: true, kind: 'podium', solid: { x0: -12.4, x1: -11.6, z0: 11.3, z1: 11.9, top: GR + 0.7, base: 0 },
        fn: g => { this.podium = false; makeMat('plank', g.x, g.z + 0.8); if (this.speech === 1) { OBJ.done('podium'); hsay(MAYOR, 'And so— oh. Oh dear.'); narr('The podium has been repurposed. The speech continues, freestanding.'); } } });
      this.podium = true;
      PRATT.x = 0; PRATT.z = 5.3; PRATT.y = groundHuman(0, 5.3);
      PRATT.route = [[-18, 5.4], [-2, 5.4, 'look', 1.5], [creekX(2) + 4, 5.3], [18, 5.4], [18, -0.8], [creekX(2) + 4, -0.8, 'look', 1.5], [-18, -0.8]];
      for (let i = 0; i < 2; i++) { const h = CROWD[i]; h.visible = h.active = true; h.x = i ? 11 : -11; h.z = 5.6; h.y = groundHuman(h.x, 5.6); h.h = 0; h.schedule = hh => setPlan(hh, 'stroll', [st.go(rr(-18, 18) + (rnd() < 0.5 ? 0 : 0), rnd() < 0.5 ? 5.4 : -0.8), st.pose('stand', rr(2, 5))], 0); }
    },
    tick() {
      const L = this;
      let saps = 0, h = 0; for (const s of SEG) { h = Math.max(h, damHeight(s)); for (const it of s.items) if (it.kind === 'sapling') saps++; }
      OBJ.set('sapdam', saps); if (h >= 1.0) OBJ.done('dam');
      if (L.speech === 0 && G.clock >= 14 * 60 + 27) {
        L.speech = 1; MAYOR.visible = MAYOR.active = true; MAYOR.x = -12; MAYOR.z = 11.0; MAYOR.y = GR - 0.6; MAYOR.h = 0; placeCrowd(6, -12, 15.5, 1.8, -12, 11);
        setPlan(MAYOR, 'speech', [st.say('Friends! Today we honour the TREE.'), st.pose('talk', 5), st.say('Eight young trees, planted for our children.'), st.pose('talk', 5), st.say('May they grow tall and strong and—'), st.pose('talk', 4), st.say(() => OBJ.have('sap') >= 6 ? '...Has anyone seen the trees?' : 'Thank you!'), st.pose('shrug', 3), st.do(() => L.speech = 2)], 3);
        MAYOR.schedule = h => setPlan(h, 'idle', [st.pose('wave', 3)], 0);
        narr('The Arbor Day speech has started at the gazebo.');
      }
    },
    draw() {
      for (const g of GNAW) {
        if (g.kind === 'sapling') { pushXf(0, GR + 0.12, 0, 0); box(g.x, 0.2, g.z, 0.5, 0.4, 0.5, C('#b5603a')); if (g.alive) { cyl(g.x, 1.0, g.z, 0.03, 1.3, C('#8a7a5a')); for (let i = 0; i < 5; i++) sph(g.x + Math.sin(i * 1.3) * 0.22, 1.45 + (i % 2) * 0.25, g.z + Math.cos(i * 1.3) * 0.22, 0.22, COL.aspen); box(g.x, 0.9, g.z + 0.04, 0.2, 0.05, 0.02, C('#d22f2f')); } else put('cyl', g.x, 0.42, g.z, 0, 0, 0, 0.06, 0.02, 0.06, C('#d9b98a')); popXf(); }
        if (g.kind === 'podium' && g.alive) { box(g.x, GR - 0.6 + 0.6, g.z, 0.7, 1.2, 0.5, C('#8a6038'), 0, [16, 0, 0, 0]); box(g.x, GR - 0.6 + 1.24, g.z, 0.8, 0.06, 0.6, C('#6a4828')); }
      }
      signBoard(-12, GR + 0.35, 10.0, Math.PI, 2.2, 0.5, ATLAS.rects.sign_ARBOR, C('#3f8f5a')); for (const sd of [-1, 1]) cyl(-12 + sd * 1.2, GR - 0.2, 10.0, 0.04, 1.6, C('#6a4828'));
    },
    beforeEnd: noCiteCheck, bonus: citeBonus,
    endText: 'Arbor Day was a success: eight trees are now part of a working wetland, which is what trees are for.'
  },
  // ---------------------------------------------------------------- 5
  {
    id: 'hearing', title: 'The Dam Hearing', section: 'FINAL PHASE',
    time: { start: 16 * 60, end: 17 * 60, rate: 0.2 },
    rule: 'At 5 PM the council meets in the gazebo to vote on "the beaver problem". The gazebo is in the sunken town square. The square is lower than the creek could be.',
    tips: ['Build a dam downstream of Main Street (south). The pond backs up the whole creek.', 'The square floods when the water upstream of your dam rises past street level minus a bit. About a metre of dam, sealed with mud.', 'Inspector Pratt is patrolling every dam today. Slap your tail to pull her away.', 'If the square is under 30 cm of water before 5 PM, the hearing is moved to a boat.'],
    obj: [{ id: 'square', text: 'Flood the town square (30 cm) before the vote' }],
    extra: [{ id: 'yard', text: 'Flood the Public Works yard' }, { id: 'big', text: 'Build a dam 1.5 metres high' }, noCiteExtra],
    intro: 'Final hearing. Everything you have learned. Plus a council.',
    wetGoal: 300, finishOnDone: true, susK: 1.15,
    setup() {
      setSky('late'); resetWorld();
      gusReset(creekX(20), 20, Math.PI);
      scatterSticks([[creekX(16) + 2.8, 16], [creekX(24) - 2.8, 24.5], [creekX(18) - 3, 18.5], [creekX(26) + 2.6, 26], [creekX(12) - 2.8, 12.5]]);
      makeMat('log', creekX(14) + 3.4, 14.6); makeMat('log', creekX(27) - 3.2, 27.6);
      PRATT.x = 6; PRATT.z = 14; PRATT.y = groundHuman(6, 14);
      PRATT.route = [[creekX(26) + 3.2, 26], [creekX(20) + 3.2, 20, 'look', 1.5], [creekX(14) + 3.2, 14], [creekX(8) + 3.5, 8.5], [creekX(8) - 3.5, 8.5], [creekX(14) - 3.4, 14, 'look', 1.5], [creekX(20) - 3.2, 20], [creekX(26) - 3.2, 26]];
      this.council = false;
    },
    tick() {
      const by = FLOOD.areaBy; let h = 0; for (const s of SEG) h = Math.max(h, damHeight(s));
      if (h >= 1.5) OBJ.done('big'); if (by.yard >= 15) OBJ.done('yard');
      if (!this.council && G.clock >= 16 * 60 + 40) { this.council = true; placeCrowd(5, -12, 13, 1.6, -12, 13); MAYOR.visible = MAYOR.active = true; MAYOR.x = -12; MAYOR.z = 11.4; MAYOR.y = GR - 0.3; MAYOR.h = Math.PI; MAYOR.schedule = hh => setPlan(hh, 'm', [st.pose('talk', 3)], 0); hsay(MAYOR, 'The council will come to order. Item one: the beaver.'); }
      if (by.square >= 20 && !OBJ.isDone('square')) { OBJ.done('square'); const w = CROWD.find(c => c.visible) || MAYOR; hsay(w, 'Um. Madam Mayor. My shoes.'); later(1.0, () => narr('The hearing has been moved to a boat. The motion is tabled. Permanently.')); }
    },
    statLine: () => `SQUARE ${Math.min(100, Math.round(FLOOD.areaBy.square / 20 * 100))}%`,
    beforeEnd: noCiteCheck, bonus: citeBonus,
    endText: 'The town square is a reflecting pool. The council voted, by boat, to "revisit the matter in spring". Gus considers this approval.'
  }
];

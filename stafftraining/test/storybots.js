// Headless bots for the story lessons (7-19). Each plays its lesson the way a player could (teleporting stands in for walking)
// and returns what it reached. Loaded by test/shot.py story.
window.B = {
  go(x, z, y, h) { ST.tpw(x, z, h || 0, y); ST.step(0.15); },   // world coordinates; plan ones go through P()
  act(re) { const s = ST.state(); if (s.mis && re.test(s.mis)) { ST.press('mis'); return true; } if (s.charm && re.test(s.charm)) { ST.press('charm'); return true; } return false; },
  run(cond, mx, fn, dt) { dt = dt || 0.5; for (let t = 0; t < mx; t += dt) { if (ST.G.phase !== 'play' || cond()) return +t.toFixed(1); if (fn) fn(); ST.step(dt); } return -1; },
  clock() { return G.clock; }, at(h, m) { return h * 60 + m; },
  out(extra) { const s = ST.state(); return Object.assign({ phase: s.phase, clock: s.clock, obj: s.obj, extra: s.extra, canFinish: ST.G.canFinish, status: s.status, log: (ST.G.log || []).slice(-5) }, extra || {}); },
  squirm() { return B.run(() => CAT.mode !== 'held', 12, () => ST.press('jump'), 0.25); }
};
window.BOTS = {
  gifts() { const L = LESSON, m = L.mouse, t = {};
    for (const id of ['mug', 'dana', 'mug', 'keys']) {
      const sp = GIFT_SPOTS.find(s => s.id === id), f0 = L.S.found, D = HUM[1];
      B.run(() => m.st === 'world' && !m.spot, 120);
      B.go(m.x, m.z, m.y > 0.05 ? m.y : undefined); B.act(/PICK UP/); ST.step(0.4);
      if (id === 'dana') { t.dana_wait = B.run(() => D.planName === 'nap' && D.lying, 160); B.go(D.x - 0.45, D.z, FBY.bed.top); }
      else B.go(sp.x, sp.z, FBY[sp.on].top); t[id + '_ctx'] = ST.state().mis + '/' + ST.state().charm; B.act(/LEAVE/); ST.step(0.3);
      B.go(...P(0.5, 1.0)); t[id] = B.run(() => L.S.found > f0, 160);
      if (ST.G.canFinish) break;
    }
    return B.out(t); },
  bathroom() {
    const L = LESSON;
    const doorX = (DOORS.bath.x0 + DOORS.bath.x1) / 2;
    const doorZ = DOORS.bath.z + 0.45;
    B.go(doorX, doorZ, undefined, Math.PI);

    for (let step = 0; step < 450 && ST.G.phase === 'play' && !ST.G.canFinish; step++) {
      if (!catBusy()) {
        if (L.S.gives.some(count => count < 2)) {
          if (!catNear(doorX, doorZ, 0.3)) B.go(doorX, doorZ, undefined, Math.PI);
          if (HUM.some(h => h.inBath && !L.trained(h)) && DOORS.bath.open < 0.3 && !B.act(/PAW/)) ST.press('meow');
        } else if (L.S.tp < TP.max) {
          if (!catNear(TP.x - 0.35, TP.z, 0.22)) B.go(TP.x - 0.35, TP.z, undefined, Math.PI / 2);
          B.act(/UNROLL/);
        }
      }
      ST.step(0.6);
    }
    return B.out(); },
  wfh() { const L = LESSON, t = {};
    t.seen = B.run(() => ST.state().obj.includes('seen:Y') && ST.G.canFinish, 200, () => { const h = HUM[(Math.floor(G.time / 20)) % 2], lap = L.laptopOf(h); B.go(lap.x, lap.z + (h.id ? -0.25 : 0), FBY[h.id ? 'table' : 'desk'].top, 0); B.act(/KEYBOARD/); }, 3);
    // both calls within 10 seconds: two seconds on Dana's camera, a few seconds' walk, then Marcus's
    const cam = h => { const lap = L.laptopOf(h); B.go(lap.x, lap.z + (h.id ? -0.25 : 0), FBY[h.id ? 'table' : 'desk'].top, 0); };
    if (HUM.every(h => L.onCall(h))) { cam(HUM[1]); B.run(() => false, 2, null, 0.25); B.go(...P(3.2, 1.6), 0); B.run(() => false, 5, null, 0.5); cam(HUM[0]); t.both10 = B.run(() => ST.state().extra.includes('both10'), 4, null, 0.25); }
    return B.out(t); },
  couch() { const L = LESSON, t = {}, sp = SPOT.sofaM;
    t.blanket = B.run(() => L.S.blanket, 200, () => { if (CAT.mode === 'held') { B.squirm(); return; } if (!catOn(COUCH_IDS)) B.go(sp.x, sp.z - 0.1, FBY.sofa.top, Math.PI); B.act(/LOAF/); }, 2);
    t.nap = B.run(() => ST.G.canFinish, 80, () => { if (!catOn(COUCH_IDS) || !catSitting()) { B.go(sp.x, sp.z - 0.1, FBY.sofa.top, Math.PI); B.act(/LOAF/); } }, 1);
    return B.out(t); },
  disc() { const L = LESSON, D = L.D, t = {};
    B.run(() => D.run, 40);
    const steer = (tx, tz) => { const a = angTo(D.x, D.z, tx, tz); B.go(D.x - Math.sin(a) * 0.45, D.z - Math.cos(a) * 0.45, undefined, a); B.act(/SWAT/); };
    for (const b of L.bumps.slice()) { if (L.S.knocked >= 3) break; t[b.id] = B.run(() => L.S.hit[b.id] || L.S.knocked >= 3, 40, () => steer(b.x, b.z), 1.2); }
    t.ride = B.run(() => ST.state().obj.includes('ride:Y'), 90, () => { if (!L.S.riding) { const a = D.h + Math.PI / 2; B.go(D.x + Math.sin(a) * 0.45, D.z + Math.cos(a) * 0.45, 0); B.act(/RIDE/); } }, 1);
    // steer it under the coffee table, then under the red armchair
    for (const f of ['ctable', 'armchair']) { const F = FBY[f], tx = f === 'armchair' ? F.x0 + 0.25 : (F.x0 + F.x1) / 2, tz = (F.z0 + F.z1) / 2;
      t['stuck_' + f] = B.run(() => D.stuck && D.stuckIn && D.stuckIn.f === f, 60, () => { if (!D.stuck) steer(tx, tz); }, 0.8);
      t['free_' + f] = B.run(() => !D.stuck && D.free > 0, 40); }
    return B.out(t); },
  night() { const L = LESSON, t = { waits: 0 };
    // far from the bedroom first; wait whenever a sleeper is low; stop at 10 or when the props run out
    const bed = [SPOT.bedM.x, SPOT.bedM.z], todo = PROPS.filter(p => p.st === 'home').sort((a, b) => d2(b.x, b.z, ...bed) - d2(a.x, a.z, ...bed));
    for (const p of todo) {
      if (ST.G.phase !== 'play' || L.S.n >= 10) break;
      if (HUM.some(h => h.sleep < 50)) { t.waits++; B.run(() => HUM.every(h => h.sleep >= 70), 90); }
      const f = FBY[p.def.surf], cx = (f.x0 + f.x1) / 2, cz = (f.z0 + f.z1) / 2, a = angTo(cx, cz, p.x, p.z), r = 0.3;
      const x = clamp(p.x - Math.sin(a) * r, f.x0 + 0.08, f.x1 - 0.08), z = clamp(p.z - Math.cos(a) * r, f.z0 + 0.08, f.z1 - 0.08);
      B.go(x, z, f.top, angTo(x, z, p.x, p.z)); if (B.act(/^KNOCK/)) ST.step(1.2);
    }
    t.knocked = L.S.n; t.sleep = HUM.map(h => Math.round(h.sleep)); return B.out(t); },
  vet() { const L = LESSON, t = { used: [] };
    const order = ['bed', 'cab', 'tub', 'chair', 'fridge', 'desk', 'basket', 'tree'];
    let i = 0;
    t.end = B.run(() => false, 400, () => {
      if (!L.S.hid && CAT.mode !== 'held') { const just = HIDES.find(s => !s.open && L.S.checks[s.id] !== undefined && G.time - L.S.checks[s.id] < 20 && !HUM.some(h => d2(h.x, h.z, s.ex, s.ez) < 2.2)); if (just && !t.sameAt) { B.go(just.ex, just.ez, just.ey || undefined); if (B.act(/HIDE|LIE LOW/)) { t.sameAt = just.id; t.used.push(just.id); return; } } }
      if (CAT.mode === 'held') { t.grabbed = (t.grabbed || 0) + 1; B.squirm(); return; }
      if (L.S.hid && !HUM.some(h => L.S.target[h.id] === L.S.hid.id)) return;   // move when someone heads for this spot
      if (L.S.hid) { L.unhide(); t.moved = (t.moved || 0) + 1; }
      const s = HIDES.find(h => h.id === order[i % order.length]); i++;
      B.go(s.ex, s.ez, s.ey || undefined); if (B.act(/HIDE|LIE LOW/)) t.used.push(s.id);
    }, 1);
    return B.out(t); },
  dog() { const L = LESSON, t = {}, d = L.dog;
    t.bowl = B.run(() => ST.state().obj.includes('bowl:Y'), 120, () => { if (L.S.bowl > 0 && !catBusy()) { B.go(DOGBOWL.x - 0.4, DOGBOWL.z, undefined, Math.PI / 2); B.act(/EAT HIS/); } }, 2);
    // knock things off while the dog is close by and nobody is looking
    t.blame = B.run(() => ST.state().obj.some(o => o === 'blame:Y'), 300, () => {
      if (catBusy()) return;
      const p = PROPS.filter(p => p.st === 'home' && d2(p.x, p.z, d.x, d.z) < 2.6 && p.y > 0.3).sort((a, b) => d2(a.x, a.z, d.x, d.z) - d2(b.x, b.z, d.x, d.z))[0];
      if (!p || HUM.some(h => humanSees(h))) return;
      B.go(p.x - 0.3, p.z, p.y, Math.PI / 2); B.act(/KNOCK|TIP/); ST.step(1); B.go(...P(-4.0, -3.0), undefined);
    }, 1.5);
    return B.out(Object.assign(t, { blames: L.S.blames })); },
  niece() { const L = LESSON, S = L.S, j = L.j, t = {};
    // ask for the cracker once, then keep her chasing you around the floor until she drops
    t.all = B.run(() => ST.G.canFinish, 500, () => {
      if (CAT.mode === 'held') { B.squirm(); return; }
      if (B.act(/CURL|SNACK/) || catBusy()) return;
      if (S.snack) { if (d2(CAT.x, CAT.z, j.x, j.z) > 2) { const p = navNearestFree(j.x + 1.4, j.z); B.go(p[0], p[1]); } ST.press('meow'); return; }
      if (S.napping || j.planName === 'game') return;
      const dd = d2(CAT.x, CAT.z, j.x, j.z);
      if (dd < 1.3 || dd > 4) { const a = rr(0, TAU); const p = navNearestFree(j.x + Math.sin(a) * 3, j.z + Math.cos(a) * 3); B.go(p[0], p[1], undefined, a); }
    }, 1);
    return B.out(Object.assign(t, { energy: j.meter, carried: S.carried })); },
  greg() { const L = LESSON, g = L.g, t = {};
    // loaf near him with your back turned
    // work closer: loaf at the edge of his personal space, back turned, until he has retreated four times
    t.guard = B.run(() => L.S.stage >= 4 && g.meter < 20, 400, () => { if (catBusy() || CAT.mode === 'held' || g.planName === 'retreat') return; const R = L.space(), dd = d2(CAT.x, CAT.z, g.x, g.z);
      if (dd < R || dd > R + 0.75 || !catSitting()) { for (let k = 0; k < 24; k++) { const a = rr(0, TAU); const x = g.x + Math.sin(a) * (R + 0.35), z = g.z + Math.cos(a) * (R + 0.35); let p = navNearestFree(x, z), y; const pd = d2(p[0], p[1], g.x, g.z);
        if (pd < R + 0.05 || pd > R + 0.7) { const sp = supportAt(x, z, 1.0); if (k < 12 || !sp.f || sp.y > 0.7) continue; p = [x, z]; y = sp.y; }   /* on the sofa beside him, as a player would */
        B.go(p[0], p[1], y, angTo(g.x, g.z, p[0], p[1])); ST.press('charm'); break; } } }, 1);
    t.lap = B.run(() => ST.state().obj.includes('lap:Y'), 120, () => { if (CAT.sit && CAT.sit.kind === 'lap') return; const sp = SPOT[g.seat] || { x: g.x, z: g.z }; B.go(g.x + 0.45, g.z, sp.y || 0.45, -Math.PI / 2); B.act(/GREG/); }, 1.5);
    t.pet = B.run(() => ST.G.canFinish, 60);
    return B.out(Object.assign(t, { meter: g.meter, stage: L.S.stage, sneezes: L.S.sneeze })); },
  bird() { const L = LESSON, t = {}, it = L.drum;
    // win over the guests on the sofa first (Rose needs a few seconds between rubs)
    t.guests = B.run(() => L.won('rose') && L.won('lou'), 300, () => { if (catBusy()) return; const k = L.won('lou') ? 'rose' : 'lou', g = L[k]; if (!g.seat) return;
      const p = navNearestFree(g.x + Math.sin(g.h) * 0.8, g.z + Math.cos(g.h) * 0.8); B.go(p[0], p[1], undefined, angTo(p[0], p[1], g.x, g.z)); B.act(/RUB ON/); ST.step(3.4); }, 0.5);
    B.run(() => L.phase() === 'dinner' && L.diners().length === 4, 400);
    t.scraps = B.run(() => ST.state().obj.some(o => o === 'scraps:Y'), 500, () => {
      if (L.S.scrap) { B.go(L.S.scrap.x - 0.25, L.S.scrap.z, undefined, Math.PI / 2); B.act(/EAT THE SCRAP/); ST.step(1.5); return; }
      const ds = L.diners().filter(h => !(L.S.blockT[h.key || h.id] > G.time)).sort((a, b) => L.res[a.key || a.id] - L.res[b.key || b.id]);
      if (!ds.length) return; const k = L.knees(ds[0]); B.go(k[0], k[1], undefined); B.act(/BEG/);
    }, 1.1);
    t.hidden = HUM.map(h => L.hiddenFrom(h));
    // dessert: when the pie comes out nobody watches the island
    t.window = B.run(() => it.pick, 600);
    B.go(TURKEY.x - 0.45, TURKEY.z + 0.2, 0.92, Math.PI / 2); t.ctx = ST.state().mis; B.act(/STEAL/); ST.step(0.4);
    B.go(...P(-4.4, -3.3), undefined); ST.step(0.5); t.eatCtx = ST.state().charm; B.act(/EAT THE DRUM/); ST.step(3);
    return B.out(Object.assign(t, { like: L.S.like, pie: L.S.pie })); },
  tree() { const L = LESSON, t = {};
    t.orn = B.run(() => ST.state().obj.includes('orn:Y'), 400, () => {
      if (catBusy()) return; const p = PROPS.find(p => p.def.shape === 'ornament' && p.st === 'home'); if (!p) return;
      const a = angTo(...TW(), p.x, p.z); B.go(p.x + Math.sin(a) * -0.05, p.z + Math.cos(a) * -0.05, p.y, a); if (!B.act(/ORNAMENT/)) t.miss = (t.miss || 0) + 1; }, 1.5);
    const up = () => { if (!catBusy() && !(catOn('tree4') && CAT.y > 1.85)) B.go(...TW(), FBY.tree4.top, 0); };
    t.top = B.run(() => ST.state().obj.includes('top:Y'), 40, up, 1); t.topY = CAT.y;
    t.tip = B.run(() => L.S.tipped, 40, () => { up(); B.act(/ROCK/); }, 1.5);
    t.raised = B.run(() => !L.S.tipped, 60);
    return B.out(t); },
  vacation() { const L = LESSON, S = L.S, t = {};
    // a passport from the dresser to under the fridge
    const p = L.passes[0]; B.go(p.x + 0.3, p.z, 0.95, -Math.PI / 2); B.act(/PICK UP/); ST.step(0.4); t.carry = CAT.carry && CAT.carry.item.name;
    const hd = PASS_HIDES[0]; B.go(hd.x, hd.z + 0.3, undefined, Math.PI); t.hideCtx = ST.state().mis; B.act(/HIDE IT/); ST.step(0.3);
    // then keep sitting in the open suitcases and moving socks
    t.end = B.run(() => S.missed || S.left, 900, () => {
      if (CAT.mode === 'held') { B.squirm(); return; }
      if (catBusy()) return;
      for (const k of ['suitM', 'suitD']) if (S.open[k] && !SUIT[k].atDoor) { B.go(SUIT[k].x + 0.3, SUIT[k].z + 0.3, 0.74); if (B.act(/SUITCASE/)) return; }
      for (const it of L.socks) if (it.st === 'world' && it.y > 0.5) { B.go(it.x + 0.25, it.z, 0.74); if (B.act(/PICK UP SOCK/)) { ST.step(0.3); B.go(...P(3.5, 1.0), undefined); B.act(/DROP/); } return; }
    }, 3);
    B.run(() => false, 12);
    return B.out(Object.assign(t, { search: S.checkN, ready: S.ready, tasks: S.tasks.map(q => q.join(' ')) })); }
};

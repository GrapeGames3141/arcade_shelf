// Headless bots, one per phase. Each plays its phase the way a player could (teleporting stands in for most walking)
// and returns what it reached. Loaded by test/shot.py bots.
window.B = {
  go(x, z, y, h) { ST.tp(x / HK, z / HK, h || 0, y); ST.step(0.15); },
  act(re) { const s = ST.state(); if (s.mis && re.test(s.mis)) { ST.press('mis'); return true; } if (s.charm && re.test(s.charm)) { ST.press('charm'); return true; } return false; },
  run(cond, mx, fn, dt) { dt = dt || 0.5; for (let t = 0; t < mx; t += dt) { if (ST.G.phase !== 'play' || cond()) return +t.toFixed(1); if (fn) fn(); ST.step(dt); } return -1; },
  out(extra) { const s = ST.state(); return Object.assign({ phase: s.phase, clock: s.clock, obj: s.obj, extra: s.extra, canFinish: ST.G.canFinish, status: s.status, resist: s.resist, dignity: s.cat.dignity, log: (ST.G.log || []).slice(window.LOGN ? -window.LOGN : -6) }, extra || {}); },
  squirm() { return B.run(() => CAT.mode !== 'held', 12, () => ST.press('jump'), 0.25); },
  hide(id) { const L = LESSON, s = hideById(id); if (L.S.hid === s) return true; if (L.S.hid) { B.act(/COME OUT/); ST.step(0.2); } B.go(s.ex, s.ez, s.ey); const ok = B.act(/^HIDE/); ST.step(0.2); return ok && L.S.hid === s; },
  // walk in through the open front door on real controls
  walkIn() { ST.tp(2.9, 5.2, Math.PI); ST.input({ thr: 1, steer: 0 }); const t = B.run(() => !catOutside() && CAT.z < hk(4.2), 6, null, 0.1); ST.input(null); return t; }
};
window.BOTS = {
  delivery() { const L = LESSON, S = L.S, t = {};
    t.doorOpen = B.run(() => DOORS.front.open > 0.6, 60); t.walkIn = B.walkIn(); t.inObj = ST.state().obj[0];
    t.hid = B.hide('sofa'); ST.step(10); t.ghost = ST.state().extra.includes('ghost');
    t.bothTv = B.run(() => HUM.every(h => h.pose === 'tv'), 60); B.act(/COME OUT/); ST.step(0.2); B.go(DINNER.x - 0.5, DINNER.z + 0.05, 0.92, Math.PI / 2); t.ctx = ST.state().mis; B.act(/HELP/); ST.step(2.6); t.bite = ST.state().extra.includes('bite'); t.seenAfterBite = !!S.everSeen;
    B.hide('sofa');
    t.trash = B.run(() => HUM[0].planName === 'trash', 120); t.sweep = B.run(() => S.sweeping, 120);
    // the search: go up on the fridge, come back down when they give up
    B.act(/COME OUT/); ST.step(0.2); B.go(hk(2.74), hk(-4.09), 1.82); B.act(/LOAF/); t.swept = B.run(() => !HUM.some(h => h.planName === 'search' || h.planName === 'gawk') && G.time > 150, 90);
    t.evictionsAfterSweep = S.evictions; B.hide('tub'); t.end = B.run(() => false, 120, null, 1);
    return B.out(t); },
  // a clumsier player: meows at the door, gets seen, gets carried out, comes back in with the recycling
  delivery2() { const L = LESSON, S = L.S, t = {};
    ST.step(40); B.go(hk(2.9), hk(4.95), 0, Math.PI); t.ctx = ST.state().mis;
    t.answered = B.run(() => HUM.some(h => h.planName === 'answer'), 60, () => { if (!B.act(/PAW/)) ST.press('meow'); }, 0.8); t.will = HUM.map(h => h.demand && Math.round(h.demand.will));
    t.open = B.run(() => DOORS.front.open > 0.6, 20); t.walkIn = B.walkIn(); ST.step(0.5); t.evicted = B.run(() => S.evictions > 0, 30, null, 0.25); t.out = catOutside(); t.door = B.run(() => DOORS.front.open < 0.05, 10);
    t.trash = B.run(() => HUM[0].planName === 'trash' && DOORS.front.open > 0.6, 120); t.walkIn2 = B.walkIn(); B.hide('bed'); t.end = B.run(() => false, 200, () => { if (S.sweeping && !S.fr) { S.fr = 1; B.act(/COME OUT/); ST.step(0.2); B.go(hk(2.74), hk(-4.09), 1.82); } if (!S.sweeping && S.fr === 1 && G.time > 165) { S.fr = 2; B.hide('bed'); } }, 1);
    return B.out(t); },
  notours() { const L = LESSON, S = L.S, M = HUM[0], D = HUM[1], t = {};
    // get put out by Dana, three times, and come back each time
    for (let i = 0; i < 3; i++) {
      t['evict' + i] = B.run(() => S.evictions > i, 80, () => { if (CAT.mode === 'held' || catOutside()) return; if (D.planName === 'shower') { B.go(hk(0.5), hk(0.5)); return; } const x = D.x + Math.sin(D.h) * 1.2, z = D.z + Math.cos(D.h) * 1.2, p = navNearestFree(x, z); B.go(p[0], p[1], 0); }, 0.5);
      ST.step(2); t['back' + i] = B.run(() => DOORS.front.open > 0.6, 60, () => { B.go(hk(2.9), hk(4.95), 0, Math.PI); if (!B.act(/PAW/)) ST.press('meow'); }, 0.8); B.walkIn(); ST.step(0.3);
      if (D.accepted) break;
    }
    t.resistAfter = HUM.map(h => Math.round(h.resist));
    // up on the fridge: blink at Dana, meow at Marcus
    t.won = B.run(() => M.accepted && D.accepted, 260, () => { if (CAT.mode === 'held') return; if (catOutside()) { B.go(hk(2.9), hk(4.95), 0, Math.PI); if (!B.act(/PAW/)) ST.press('meow'); if (DOORS.front.open > 0.6) B.walkIn(); return; }
      if (BOWL.food > 0 && !S.ate) { B.go(BOWL.x + 0.4, BOWL.z, 0, -Math.PI / 2); if (B.act(/^EAT/)) { ST.step(2.8); S.ate = 1; } return; }
      if (!(CAT.y > 1.5)) B.go(hk(2.74), hk(-4.09), 1.82); if (!B.act(/BLINK/)) ST.press('meow'); }, 1.2);
    t.fed = B.run(() => BOWL.food > 0 || ST.state().obj.includes('ate:Y'), 120, null, 1);
    if (!ST.state().obj.includes('ate:Y')) { B.go(BOWL.x + 0.4, BOWL.z, 0, -Math.PI / 2); t.eatCtx = ST.state().charm; B.act(/^EAT/); ST.step(3); }
    // extra: Marcus's lap
    t.lap = B.run(() => CAT.sit && CAT.sit.kind === 'lap', 90, () => { if (M.seat && M.seat.startsWith('sofa')) { B.go(M.x + 0.55, M.z, 0.45, -Math.PI / 2); B.act(/LAP/); } }, 1);
    return B.out(t); },
  found() { const L = LESSON, S = L.S, D = HUM[1], t = { ctx: [] };
    t.done = B.run(() => ST.G.canFinish, 190, () => {
      if (catBusy()) return;
      if (D.planName === 'photo') { B.go(hk(4.7), hk(-3.0)); return; }
      const away = D.planName === 'cook' || D.planName === 'tidy';
      if (CAT.carry) { B.go(FILE_SPOTS[0].x, FILE_SPOTS[0].z, 0); if (!B.act(/FILE IT/)) B.act(/SHRED/); return; }
      if (S.gone < 6 && S.stack > 0 && away) { B.go(hk(5.6), hk(2.42), 0.68); if (t.ctx.length < 2) t.ctx.push(ST.state().mis + '/' + ST.state().charm); B.act(/TAKE/); return; }
      if (!S.jam && !L.onPrinter()) { B.go(hk(5.6), hk(2.42), 0.68); B.act(/SIT ON PRINTER/); return; }
      if (S.jam && S.gone < 6 && S.stack > 0) { B.go(hk(5.6), hk(2.42), 0.68); B.act(/TAKE/); ST.step(0.3); if (CAT.carry) B.act(/SHRED/); }
    }, 0.7);
    t.stats = { gone: S.gone, jamT: +S.jamT.toFixed(1), ruined: S.ruined, shots: S.shots, seenFlyer: S.seenFlyer, printed: S.printed };
    return B.out(t); },
  landlord() { const L = LESSON, S = L.S, v = L.v, t = { moves: [] };
    t.done = B.run(() => S.done, 190, () => {
      if (!(v.blind || S.chat)) return;
      const cur = S.hid && S.hid.id, avoid = S.chat ? 'sofa' : S.next, order = ['bed', 'basket', 'tub', 'sofa'];
      if (cur && cur !== avoid && (S.nUsed >= 3 || t.moved === S.ri)) return;
      const pickId = order.find(id => id !== avoid && id !== cur && !(S.used && S.used[id])) || order.find(id => id !== avoid && id !== cur);
      if (B.hide(pickId)) { t.moves.push(pickId); t.moved = S.ri; }
    }, 0.4);
    t.strikes = S.strikes; ST.step(1);
    return B.out(t); },
  name() { const L = LESSON, S = L.S, t = {};
    const veto = () => { if (S.pending) ST.press('meow'); };
    for (const i of [0, 1]) { const h = HUM[i];
      t['lap' + i] = B.run(() => S.laps[i], 90, () => { veto(); if (CAT.sit && CAT.sit.kind === 'lap') { if (CAT.sit.ref === h) return; catRelease(); } B.go(h.x + (i ? -0.55 : 0.55), h.z, 0.45, i ? Math.PI / 2 : -Math.PI / 2); B.act(/LAP/); }, 0.8); }
    t.vetoes = B.run(() => S.vetoes >= 5 || S.bed, 120, veto, 0.5); t.nVeto = S.vetoes; t.temp = S.temp;
    t.bed = B.run(() => HUM.every(h => h.lying), 120, null, 1);
    const M = HUM[0]; B.go(M.x + 0.32, M.z - 0.75, 0.56, -Math.PI / 2); t.ctx = ST.state().charm; B.act(/BISCUITS/); t.named = B.run(() => S.named, 20);
    B.go(hk(-4.0), hk(-3.0), 0.56, 0); B.act(/LOAF/); ST.step(6);
    return B.out(t); }
};

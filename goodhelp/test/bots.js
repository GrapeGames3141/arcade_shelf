// Scripted bots for Good Help: each plays one lesson through the real context actions (teleporting between stops) and reports.
function _face(x, z) { const D = GH.DOG; D.h = Math.atan2(x - D.x, z - D.z); }
function _near(x, z, d = 0.9, side) { const D = GH.DOG; let a = side !== undefined ? side : Math.atan2(D.x - x, D.z - z); GH.tp(x + Math.sin(a) * d, z + Math.cos(a) * d); _face(x, z); }
function _until(fn, max = 60, dt = 0.25) { let t = 0; while (t < max && G.phase === 'play') { if (fn()) return true; GH.step(dt); t += dt; } return false; }
function _grab(it) { _near(it.x, it.z, 0.55); const l = GH.doB(); GH.step(0.1); return l; }
function _give(h) { _near(h.x, h.z, 1.2); const l = GH.doB(); GH.step(0.2); return l; }
function _report(i, extra) { return Object.assign({ lesson: i, phase: G.phase, won: G.won, clock: fmtClock(G.clock), obj: GH.state().obj, pat: Math.round(GH.GAIL.pat), porch: GH.S.porch, log: G.log.slice(-6) }, extra || {}); }
function runBot(i) {
  GH.start(i); GH.input(null);
  const D = GH.DOG, Gl = GH.GAIL;
  if (i === 0) {
    let guard = 0;
    while (!OBJ.mainDone() && G.phase === 'play' && guard++ < 60) {
      if (Gl.request && Gl.request.kind === 'trowel' && !D.carry) { const t = GH.ITEMS.find(x => x.kind === 'trowel' && !x.holder); if (t) { _grab(t); _give(Gl); continue; } }
      const b = GH.BULBS.find(b => b.state === 'planted');
      if (b && OBJ.have('inspect') < 6) { GH.tp(b.x, b.z - 0.55, 0); GH.step(0.05); GH.doA(); GH.step(1.0); continue; }
      const lying = GH.ITEMS.find(x => x.kind === 'bulb' && !x.holder && !x.gone);
      if (lying && !D.carry) { _grab(lying); _give(Gl); GH.step(0.5); continue; }
      GH.step(1.5);
    }
    // aerate the lawn
    for (let k = 0; k < 8 && G.phase === 'play'; k++) { GH.tp(-8 + k * 2.2, -4 + (k % 2) * 3, 0); GH.step(0.05); GH.doA(); GH.step(1.0); }
    _until(() => Gl.request, 40); if (Gl.request) { const t = GH.ITEMS.find(x => x.kind === 'trowel' && !x.holder); _grab(t); _give(Gl); }
    const r = _report(i); GH.press('finish'); return Object.assign(r, { after: G.phase, won: G.won });
  }
  if (i === 1) {
    const H = GH.HOSE;
    _until(() => H.squeeze, 40);
    // tug: stand 0.7 m from a hose node
    let l1 = null; for (let k = 4; k < 18 && l1 !== 'TUG THE HOSE'; k++) { const a = H.P[k], c = H.P[k + 1], dx = c[0] - a[0], dz = c[2] - a[2], L = Math.hypot(dx, dz) || 1; GH.tp(a[0] - dz / L * 0.7, a[2] + dx / L * 0.7, 0); _face(a[0], a[2]); GH.step(0.02); l1 = GH.ctx().b && GH.ctx().b.label; }
    GH.doB(); GH.step(0.3);
    _until(() => !H.nozzle.holder, 3); _grab(H.nozzle); const grabbed = D.carry === H.nozzle;
    // water: gnome, bird bath, Gail
    const spray = (x, y, z, d = 2.6, t = 2.2) => { _near(x, z, d); GH.step(t); };
    spray(SPOT.gnome[0], 0, SPOT.gnome[1]); spray(SPOT.birdbath[0], 0, SPOT.birdbath[1]); spray(3.6, 0, -12, 1.6, 2.5);
    // Pruitt over the fence
    GH.tp(14.5, -3.4, Math.PI / 2); _face(PRUITT.x, PRUITT.z); GH.step(2.5);
    const things = OBJ.have('things');
    GH.doB(); GH.step(0.5);   // drop the nozzle; Gail takes it back
    GH.tp(-6, 4, 0); _until(() => H.nozzle.holder === Gl && H.squeeze, 40);
    // kink: sit on a hose node
    let ok = false;
    for (let k = 0; k < 4 && !ok; k++) {
      _until(() => H.nozzle.holder === Gl && H.squeeze, 30);
      const n = H.P[6]; GH.tp(n[0], n[2] + 0.2, 0); GH.step(0.05); const c = GH.ctx().b; if (c && c.label === 'SIT ON THE HOSE') { c.fn(); }
      _until(() => H.peer > 0, 4); GH.step(0.6); GH.doB(); GH.step(2.0); ok = OBJ.isDone('kink');
    }
    const r = _report(i, { tugLabel: l1, grabbed, things, kinked: ok }); GH.press('finish'); return Object.assign(r, { after: G.phase, won: G.won });
  }
  if (i === 2) {
    let guard = 0;
    while (!OBJ.mainDone() && G.phase === 'play' && guard++ < 400) {
      if (!OBJ.isDone('gnome')) { const g = GH.ITEMS.find(x => x.kind === 'gnome'); if (!D.carry) _grab(g); GH.tp(-8, 4, 0); GH.step(0.1); GH.doA(); GH.step(1.4); continue; }
      if (GH.MOLE.up > 0.6 && OBJ.have('mole') < 3) { const s = GH.MOLE.spots[GH.MOLE.cur]; GH.tp(s[0], s[1] - 0.55, 0); GH.step(0.02); GH.doA(); GH.step(1.0); continue; }
      const rb = GH.RABBITS.find(r => r.state !== 'flee');
      if (rb && OBJ.have('rabbit') < 4) { _near(rb.x, rb.z, 3.0); GH.press('voice'); GH.step(0.5); continue; }
      GH.step(0.3);
    }
    const r = _report(i, { lettuce: lettuceLeft().toFixed(2) }); GH.press('finish'); return Object.assign(r, { after: G.phase, won: G.won });
  }
  if (i === 3) {
    const L = LESSON; GH.tp(-11.9, -6.4, 0); GH.step(0.05); const ca = GH.ctx(); GH.doA(); GH.step(1.8);
    for (let k = 0; k < 3; k++) { GH.tp(-11.9, -6.4, 0); GH.step(0.05); GH.doB(); GH.step(1.3); }
    let guard = 0;
    while (OBJ.have('share') < 2 && G.phase === 'play' && guard++ < 20) {
      if (D.stink < 0.4) { GH.tp(-11.9, -6.4, 0); GH.step(0.05); GH.doA(); GH.step(1.8); }
      if (D.mode !== 'walk') { GH.step(0.5); continue; }
      _near(Gl.x, Gl.z, 1.4); GH.press('jump'); GH.step(1.2);
    }
    const r = _report(i, { ctxA: ca.a && ca.a.label, ctxB: ca.b && ca.b.label, baths: L.baths }); GH.press('finish'); return Object.assign(r, { after: G.phase, won: G.won });
  }
  if (i === 4) {
    const J = GH.JUDGE, Gt = GH.GOAT, P = GH.PUMPKIN; let guard = 0;
    while (G.phase === 'play' && guard++ < 2000) {
      if (Gt.state === 'eat' || Gt.state === 'seek' && d2(Gt.x, Gt.z, P.x, P.z) < 3) { GH.tp(Gt.x - 2.5, Gt.z, Math.PI / 2); GH.press('voice'); GH.step(0.6); continue; }
      if (J.visible && OBJ.have('gifts') < 3 && J.planName === 'arrive') {
        if (!D.carry) { const it = GH.ITEMS.find(x => !x.holder && !x.gone && ['stick', 'ball', 'shoe', 'glove', 'trowel'].includes(x.kind)); if (it) _grab(it); }
        if (D.carry) { _near(J.x, J.z, 1.3); GH.doB(); GH.step(0.3); }
        continue;
      }
      if (J.inspecting && !OBJ.isDone('sit')) { if (D.mode !== 'sit') { if (D.carry) GH.doB(); _near(J.x, J.z, 1.6); GH.step(0.05); const c = GH.ctx().b; if (c && c.label === 'SIT PRETTY') c.fn(); } GH.step(0.5); continue; }
      if (OBJ.mainDone() && G.clock > 10 * 60 + 50) break;
      GH.step(0.4);
    }
    const r = _report(i, { pumpkin: P.hp.toFixed(2), gifts: J.got, herds: OBJ.have('herd'), ribbon: D.ribbon }); GH.press('finish'); return Object.assign(r, { after: G.phase, won: G.won });
  }
}

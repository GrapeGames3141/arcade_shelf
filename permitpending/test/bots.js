// Scripted bots for Permit Pending: gather, gnaw, build through the real context actions.
function _face(x, z) { const g = PP.GUS; g.h = Math.atan2(x - g.x, z - g.z); }
function _near(x, z, d = 0.6) { const g = PP.GUS; const a = Math.atan2(g.x - x, g.z - z); PP.tp(x + Math.sin(a) * d, z + Math.cos(a) * d); _face(x, z); }
function _w(t) { PP.step(t); }
function _mat(kinds, nearZ) {
  const ok = m => !m.held && !m.gone && (!kinds || kinds.includes(m.kind));
  let list = PP.MATS.filter(ok); if (nearZ !== undefined) list.sort((a, b) => Math.abs(a.z - nearZ) - Math.abs(b.z - nearZ));
  if (list.length) return list[0];
  if (kinds && !kinds.includes('log') && !kinds.includes('stick')) return null;
  const t = PP.TREES.filter(t => t.alive && !t.fall).sort((a, b) => Math.abs(a.z - (nearZ || 0)) - Math.abs(b.z - (nearZ || 0)))[0];
  if (!t) return null;
  _near(t.x, t.z, 0.7); PP.step(0.02); PP.doA(); _w(3.5); _w(2.0);
  list = PP.MATS.filter(ok); return list[0] || null;
}
function _pick(m) { _near(m.x, m.z, 0.45); PP.step(0.02); const l = PP.doB(); PP.step(0.1); return PP.GUS.carry === m; }
function _build(seg) { const s = PP.SEG[seg]; PP.tp(s.x, s.z - 0.15, 0); PP.step(0.05); const l = PP.doA(); _w(0.85); return l; }
function _mud(seg) { const s = PP.SEG[seg]; PP.tp(s.x, s.z - 1.6, 0); PP.step(0.05); PP.doB(); _w(0.9); return _build(seg); }
function _rep(i, x) { return Object.assign({ lesson: i, won: G.won, phase: G.phase, clock: fmtClock(G.clock), obj: PP.state().obj, area: PP.FLOOD.area, by: PP.FLOOD.areaBy, cites: PP.S.cites, log: G.log.slice(-5) }, x || {}); }
function runBot(i) {
  PP.start(i); PP.input(null); let guard = 0;
  if (i === 0) {
    while (!OBJ.isDone('plug') && guard++ < 30 && G.phase === 'play') { const m = _mat(null, CULVERT.z); if (!m) break; if (_pick(m)) _build(CULVERT_SEG - 1); }
    for (let k = 0; k < 6 && G.phase === 'play'; k++) _mud(CULVERT_SEG - 1);
    while (!OBJ.mainDone() && G.phase === 'play' && guard++ < 80) { PP.tp(creekX(-20), -20, 0); _w(2); if ((PP.SEG[CULVERT_SEG].plug || 0) < 1) _mud(CULVERT_SEG - 1); }
    const g = PP.GNAW.find(g => g.kind === 'nobeav'); _near(g.x, g.z, 0.7); PP.step(0.02); const la = PP.doA(); _w(2.2);
    const r = _rep(i, { signLabel: la }); PP.press('finish'); return Object.assign(r, { after: G.phase, won: G.won });
  }
  if (i === 1) {
    let logs = 0;
    while (OBJ.have('logs') < 6 && guard++ < 40 && G.phase === 'play') { const m = _mat(['log'], 2); if (!m) { const t = PP.TREES.filter(t => t.alive && !t.fall)[0]; if (!t) break; _near(t.x, t.z, 0.7); PP.step(0.02); PP.doA(); _w(5.5); continue; } if (_pick(m)) _build(BRIDGE_SEG - 2); }
    for (let k = 0; k < 10 && !OBJ.isDone('deck') && G.phase === 'play'; k++) _mud(BRIDGE_SEG - 2);
    _w(15);
    const r = _rep(i, { W: PP.SEG[BRIDGE_SEG].W.toFixed(2) }); PP.press('finish'); return Object.assign(r, { after: G.phase, won: G.won });
  }
  if (i === 2) {
    const px = (POOL.x0 + POOL.x1) / 2, pz = (POOL.z0 + POOL.z1) / 2;
    while (OBJ.have('lodge') < 8 && guard++ < 40 && G.phase === 'play') { const m = _mat(['stick', 'log', 'noodle']); if (!m) break; if (_pick(m)) { PP.tp(px + 1.2, pz, 0); PP.step(0.05); PP.doA(); _w(0.9); } }
    const g = PP.GNAW.find(g => g.kind === 'chair'); PP.tp(g.x - 0.9, g.z, Math.PI / 2); PP.step(0.02); const la = PP.doA(); _w(3.3); _w(1.5);
    const r = _rep(i, { chairLabel: la }); PP.press('finish'); return Object.assign(r, { after: G.phase, won: G.won });
  }
  if (i === 3) {
    for (const g of PP.GNAW.filter(g => g.kind === 'sapling')) { PP.tp(g.x, g.z + 0.85, Math.PI); PP.step(0.02); PP.doA(); _w(1.3); }
    const seg = segAt(14);
    while (!OBJ.isDone('dam') && guard++ < 40 && G.phase === 'play') { const m = _mat(['sapling', 'stick', 'log'], 14); if (!m) { _mud(seg); continue; } if (_pick(m)) _build(seg); }
    const r = _rep(i, { sapdam: OBJ.have('sapdam') }); PP.press('finish'); return Object.assign(r, { after: G.phase, won: G.won });
  }
  if (i === 4) {
    const seg = segAt(23);
    while (G.phase === 'play' && guard++ < 160) {
      const m = _mat(['log'], 23); if (m && _pick(m)) _build(seg); else _mud(seg);
      if (guard % 6 === 0) { PP.tp(creekX(10), 10, 0); _w(3); }
    }
    return _rep(i, { dam: PP.SEG[seg].crest - PP.SEG[seg].bed, W: PP.SEG[segAt(13)].W.toFixed(2) });
  }
}

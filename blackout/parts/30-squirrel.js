// ---------- Agent Hazel (squirrel): ground, climbing, wires, roofs, canopies, leaps ----------
const SQK = { R: 0.18, run: 4.2, back: 1.6, turn: 3.4, climb: 2.8, wire: 2.8, zoom: 7.5, zoomT: 1.6, zoomCd: 3.0, leapH: 5.4, leapV: 3.7, hopH: 2.6, hopV: 3.0 };
const SQ = { x: 0, y: 0, z: 0, h: 0, mode: 'ground', spd: 0, ph: 0, on: null, ca: 0, wire: null, s: 0, dir: 1, roof: null, tree: null, vx: 0, vy: 0, vz: 0, act: null, cheeks: 0, soak: 0, crisp: 0, zoomT: 0, zoomCd: 0, turnT: 0, chitT: 0, tail: 0, lastGround: 0 };
const SQC = { fur: C('#9a7356'), furD: C('#7a563e'), belly: C('#e9dcc8'), shades: C('#141418'), nose: C('#2a1d18'), crisp: C('#3a2e28') };
function sqReset(x, z, h) { Object.assign(SQ, { x, z, y: 0, h, mode: 'ground', spd: 0, on: null, wire: null, roof: null, tree: null, vx: 0, vy: 0, vz: 0, act: null, cheeks: 0, soak: 0, crisp: 0, zoomT: 0, zoomCd: 0, turnT: 0 }); }
const sqElevated = () => SQ.mode !== 'ground' && SQ.mode !== 'climb';
function sqAct(kind, d, fn, o = {}) { if (SQ.act) return false; SQ.act = Object.assign({ kind, t: 0, d, fn }, o); return true; }
function wirePt(w, s, out = [0, 0, 0]) { const t = clamp(s / w.L, 0, 1); out[0] = lerp(w.a[0], w.b[0], t); out[1] = lerp(w.a[1], w.b[1], t) - w.sag * 4 * t * (1 - t); out[2] = lerp(w.a[2], w.b[2], t); return out; }
const _wp = [0, 0, 0], _wq = [0, 0, 0];
function sqUpdate(dt) {
  const q = SQ; q.zoomCd = Math.max(0, q.zoomCd - dt); q.soak = Math.max(0, q.soak - dt); q.crisp = Math.max(0, q.crisp - dt); q.chitT = Math.max(0, q.chitT - dt); q.tail += dt;
  if (q.act) {
    q.act.t += dt;
    if (q.act.kind === 'stun') { if (q.act.t >= q.act.d) q.act = null; return; }
    if (Math.abs(IN.thr) > 0.5 && q.act.t > 0.3 && q.act.cancel !== false) { q.act = null; pop(q.x, q.y + 0.5, q.z, 'aborted', 'cat'); }
    else if (q.act.t >= q.act.d) { const f = q.act.fn; q.act = null; f && f(); }
    else return;
  }
  let thr = IN.thr, steer = IN.steer;
  if (q.zoomT > 0) { q.zoomT -= dt; thr = Math.max(thr, 0.9); }
  const slow = q.soak > 0 ? 0.55 : 1;
  switch (q.mode) {
    case 'ground': case 'roof': case 'canopy': case 'feeder': {
      const top = (q.zoomT > 0 ? SQK.zoom : thr >= 0 ? SQK.run : SQK.back) * slow * (q.mode === 'feeder' ? 0.5 : 1);
      q.spd = damp(q.spd, thr * top, thr === 0 ? 12 : 7, dt);
      q.h = angWrap(q.h + steerTurn(SQK.turn, steer, q.spd, 4) * dt);
      const nx = q.x + Math.sin(q.h) * q.spd * dt, nz = q.z + Math.cos(q.h) * q.spd * dt;
      if (q.mode === 'ground') {
        const p = { x: nx, z: nz }; collideGround(p, SQK.R); q.x = p.x; q.z = p.z; q.y = 0;
        // climb whatever is in front
        if (thr > 0.3) { const c = climbableAhead(); if (c && !(c.feeder && FEEDER.baffle && false)) { q.mode = 'climb'; q.on = c; q.ca = angTo(c.x, c.z, q.x, q.z); q.y = 0.15; AU.sfx('scrabble', q.x, q.z); } }
      } else if (q.mode === 'roof') {
        const h = q.roof; q.x = nx; q.z = nz;
        if (!inHouse(h, q.x, q.z, 0.35)) { sqFall(); break; }
        q.y = roofY(h, q.x, q.z);
        const w = wireFromRoof(); if (w && thr > 0.3) sqOnWire(w.w, w.s, w.dir);
      } else if (q.mode === 'canopy') {
        const t = q.tree; q.x = nx; q.z = nz;
        if (d2(q.x, q.z, t.x, t.z) > t.canopy * 0.95) { sqFall(); break; }
        q.y = t.top + 0.2;
      } else if (q.mode === 'feeder') {
        q.x = nx; q.z = nz; if (d2(q.x, q.z, FEEDER.x, FEEDER.z) > 0.42) { sqFall(); break; } q.y = FEEDER.top + 0.28;
      }
      q.ph += dt * Math.abs(q.spd) * 4.5;
      break;
    }
    case 'climb': {
      const c = q.on; q.spd = 0;
      q.ca = angWrap(q.ca + steer * dt * 2.2);
      q.y += thr * SQK.climb * slow * dt;
      const cap = c.feeder && FEEDER.baffle ? 1.15 : c.top;
      if (c.feeder && FEEDER.baffle && q.y >= cap) { q.y = cap; if (rnd() < dt * 2) pop(q.x, q.y + 0.4, q.z, 'BAFFLED', 'bad'); }
      q.x = c.x + Math.sin(q.ca) * (c.r + 0.12); q.z = c.z + Math.cos(q.ca) * (c.r + 0.12); q.h = angWrap(q.ca + Math.PI);
      if (q.y <= 0.05) { q.mode = 'ground'; q.y = 0; q.x = c.x + Math.sin(q.ca) * (c.r + 0.4); q.z = c.z + Math.cos(q.ca) * (c.r + 0.4); q.h = q.ca; }
      else if (q.y >= cap - 0.01 && !(c.feeder && FEEDER.baffle)) {
        if (c.kind === 'tree') { q.mode = 'canopy'; q.tree = c; q.y = c.top + 0.2; q.x = c.x + Math.sin(q.ca) * 0.5; q.z = c.z + Math.cos(q.ca) * 0.5; q.h = q.ca; }
        else if (c.feeder) { q.mode = 'feeder'; q.x = FEEDER.x; q.z = FEEDER.z; q.y = FEEDER.top + 0.28; }
        else { q.mode = 'perch'; q.y = c.top; q.x = c.x; q.z = c.z; }
      }
      q.ph += dt * Math.abs(thr) * 6;
      break;
    }
    case 'perch': {
      const c = q.on; q.x = c.x; q.z = c.z; q.y = c.top + 0.05; q.spd = 0;
      q.h = angWrap(q.h + steerTurn(SQK.turn, steer, 0) * dt);
      if (thr > 0.3) { const w = wireFromPole(c); if (w) sqOnWire(w.w, w.s, w.dir); }
      else if (thr < -0.3) { q.mode = 'climb'; q.ca = angWrap(q.h + Math.PI); q.y = c.top - 0.2; }
      break;
    }
    case 'wire': {
      const w = q.wire; if (w.cut) { sqFall(); break; }
      if (Math.abs(steer) > 0.75) { q.turnT += dt; if (q.turnT > 0.22) { q.dir = -q.dir; q.turnT = -0.4; AU.sfx('scrabble'); } } else q.turnT = Math.min(0, q.turnT + dt);
      q.spd = damp(q.spd, Math.max(0, thr) * SQK.wire * slow * (q.zoomT > 0 ? 1.6 : 1) - Math.max(0, -thr) * SQK.wire * 0.5, 8, dt);
      q.s += q.spd * q.dir * dt;
      wirePt(w, q.s, _wp); wirePt(w, q.s + q.dir * 0.1, _wq);
      q.x = _wp[0]; q.y = _wp[1] + 0.06; q.z = _wp[2]; q.h = Math.atan2(_wq[0] - _wp[0], _wq[2] - _wp[2]); q.pitch = Math.atan2(_wq[1] - _wp[1], hyp(_wq[0] - _wp[0], _wq[2] - _wp[2]));
      q.ph += dt * Math.abs(q.spd) * 5;
      if (q.s <= 0 || q.s >= w.L) { const end = q.s <= 0 ? w.ea : w.eb; q.s = clamp(q.s, 0, w.L); sqArrive(end, w); }
      break;
    }
    case 'air': {
      q.vy -= 9.8 * dt; const px = q.x, py = q.y, pz = q.z;
      q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
      sqLand(px, py, pz);
      break;
    }
  }
}
function climbableAhead() {
  const q = SQ; let best = null, bd = 1e9;
  for (const c of CLIMB) { const d = d2(q.x, q.z, c.x, c.z); if (d < c.r + 0.42 && Math.abs(angWrap(angTo(q.x, q.z, c.x, c.z) - q.h)) < 0.9 && d < bd) { bd = d; best = c; } }
  return best;
}
function wireFromPole(c) {
  let best = null, bd = 0.75;
  for (const w of WIRES) { if (w.cut) continue; for (const [end, s, dir] of [[w.ea, 0, 1], [w.eb, w.L, -1]]) { if (end !== c) continue; wirePt(w, s + dir * 1.0, _wq); const a = angTo(c.x, c.z, _wq[0], _wq[2]), da = Math.abs(angWrap(a - SQ.h)); if (da < bd) { bd = da; best = { w, s: s + dir * 0.05, dir }; } } }
  return best;
}
function wireFromRoof() {
  const q = SQ; let best = null;
  for (const w of WIRES) { if (w.cut || w.eb !== q.roof) continue; const d = d2(q.x, q.z, w.b[0], w.b[2]); if (d < 0.8) { wirePt(w, w.L - 1, _wq); if (Math.abs(angWrap(angTo(q.x, q.z, _wq[0], _wq[2]) - q.h)) < 0.9) best = { w, s: w.L - 0.05, dir: -1 }; } }
  return best;
}
function sqOnWire(w, s, dir) { const q = SQ; q.mode = 'wire'; q.wire = w; q.s = s; q.dir = dir; q.spd = 0; q.on = null; q.roof = null; q.tree = null; AU.sfx('wire'); if (LESSON.onWire) LESSON.onWire(w); }
function sqArrive(end, w) {
  const q = SQ;
  if (end.kind === 'pole') { q.mode = 'perch'; q.on = end; q.wire = null; q.h = angTo(end.x, end.z, q.x, q.z) + Math.PI; }
  else if (end.house) { q.mode = 'roof'; q.roof = end; q.wire = null; const [lx, lz] = toLocal(end, q.x, q.z); const p = toWorld(end, clamp(lx, -end.w / 2 + 0.3, end.w / 2 - 0.3), clamp(lz * 0.8, -end.d / 2 + 0.3, end.d / 2 - 0.3)); q.x = p[0]; q.z = p[1]; q.y = roofY(end, q.x, q.z); }
  else sqFall();
}
function sqFall() { const q = SQ; q.mode = 'air'; q.vx = Math.sin(q.h) * Math.max(0.5, q.spd * 0.5); q.vz = Math.cos(q.h) * Math.max(0.5, q.spd * 0.5); q.vy = 0.5; q.wire = null; q.roof = null; q.tree = null; q.on = null; }
// tail centre line, u 0 (base) to 1 (tip)
function tailCurve(u, sw, up) { const a = u * 2.6; return [sw * u * 1.4, 0.13 + Math.sin(a) * 0.26 + u * 0.1 + up * u, -0.12 - Math.sin(a * 0.6) * 0.17 + (u > 0.7 ? (u - 0.7) * 0.35 : 0)]; }
const _TP = new Float32Array(17 * 12 * 8), _TI = []; { const NR = 17, NS = 12; for (let i = 0; i < NR - 1; i++) for (let j = 0; j < NS; j++) { const a = i * NS + j, b = i * NS + (j + 1) % NS, c = a + NS, d = b + NS; _TI.push(a, b, c, b, d, c); } }
function tailMesh(sw, up, t) {
  const NR = 17, NS = 12, P = _TP;
  for (let i = 0; i < NR; i++) {
    const u = i / (NR - 1), c = tailCurve(u, sw, up), c2 = tailCurve(Math.min(1, u + 0.02), sw, up), c1 = tailCurve(Math.max(0, u - 0.02), sw, up);
    let tx = c2[0] - c1[0], ty = c2[1] - c1[1], tz = c2[2] - c1[2]; const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
    // frame: side = x axis, other = tangent x side
    let sx = 1, sy = 0, sz = 0; const d = sx * tx; sx -= d * tx; sy -= d * ty; sz -= d * tz; const sl = Math.hypot(sx, sy, sz) || 1; sx /= sl; sy /= sl; sz /= sl;
    const ox = ty * sz - tz * sy, oy = tz * sx - tx * sz, oz = tx * sy - ty * sx;
    const R = (0.045 + 0.105 * Math.sin(Math.PI * Math.pow(u, 0.75))) * (u > 0.94 ? Math.sqrt(Math.max(0, 1 - (u - 0.94) / 0.06)) * 0.9 + 0.1 : 1);
    for (let j = 0; j < NS; j++) {
      const th = j / NS * TAU, fl = 1 + 0.1 * Math.sin(th * 5 + u * 9 + t * 2) * Math.sin(Math.PI * u);
      const cx = Math.cos(th) * 0.8, cy = Math.sin(th);   // a little flatter side to side
      const nx = sx * cx + ox * cy, ny = sy * cx + oy * cy, nz = sz * cx + oz * cy, k = (i * NS + j) * 8;
      P[k] = c[0] + nx * R * fl; P[k + 1] = c[1] + ny * R * fl; P[k + 2] = c[2] + nz * R * fl;
      const nl = Math.hypot(nx, ny, nz) || 1; P[k + 3] = nx / nl; P[k + 4] = ny / nl; P[k + 5] = nz / nl; P[k + 6] = 0; P[k + 7] = 0;
    }
  }
  addGeo('sqTail', P, _TI, true);
}
function sqLeap() {
  const q = SQ; if (q.act || q.mode === 'air') return false;   // no leaping again in mid-air
  if (q.mode === 'climb') { const c = q.on; q.mode = 'air'; q.vx = Math.sin(q.ca) * 3.0; q.vz = Math.cos(q.ca) * 3.0; q.vy = 2.0; q.h = q.ca; q.on = null; AU.sfx('leap'); return true; }
  const elev = q.mode !== 'ground', H = (elev ? SQK.leapH : SQK.hopH) * (q.soak > 0 ? 0.6 : 1) * (q.zoomT > 0 ? 1.2 : 1), V = elev ? SQK.leapV : SQK.hopV;
  // leap targeting: aim for a feeder, pole top, branch or roof ahead and tune the arc to land on it
  let best = null, bs = 1e9;
  const consider = (tx, ty, tz, r, kind) => {
    const d = d2(q.x, q.z, tx, tz); if (d < 0.6 || d > 6.6 || ty > q.y + 1.1) return;
    const da = Math.abs(angWrap(angTo(q.x, q.z, tx, tz) - q.h)); if (da > 0.45) return;
    const sc = d + da * 4; if (sc < bs) { bs = sc; best = { tx, ty, tz, kind }; }
  };
  consider(FEEDER.x, FEEDER.top + 0.28, FEEDER.z, 0.4, 'feeder');
  for (const p of POLES) if (p !== q.on) consider(p.x, p.top, p.z, 0.4, 'pole');
  for (const t of TREES) if (t !== q.tree) consider(t.x + Math.sin(angTo(t.x, t.z, q.x, q.z)) * t.canopy * 0.5, t.top + 0.2, t.z + Math.cos(angTo(t.x, t.z, q.x, q.z)) * t.canopy * 0.5, 0.8, 'tree');
  let hx = Math.sin(q.h) * H, hz = Math.cos(q.h) * H;
  if (best && elev) {
    const dy = best.ty - q.y, disc = V * V + 2 * 9.8 * (-dy) * -1 * -1;   // y(t) = y + V t - 4.9 t^2 = ty  ->  t = (V + sqrt(V^2 - 19.6 dy)) / 9.8
    const sq2 = V * V - 19.6 * dy;
    if (sq2 > 0) { const t = (V + Math.sqrt(sq2)) / 9.8, d = d2(q.x, q.z, best.tx, best.tz), sp = clamp(d / t, 1.0, H * 1.35), a = angTo(q.x, q.z, best.tx, best.tz); hx = Math.sin(a) * sp; hz = Math.cos(a) * sp; q.h = a; }
  }
  q.mode = 'air'; q.vx = hx; q.vz = hz; q.vy = V; q.wire = null; q.roof = null; q.tree = null; q.on = null; q.y += 0.05;
  AU.sfx('leap', q.x, q.z); return true;
}
// landing tests while airborne, in order of what a squirrel would grab first
function sqLand(px, py, pz) {
  const q = SQ;
  if (q.vy < 1.5) for (const w of WIRES) {
    if (w.cut) continue; const n = 24;
    for (let i = 1; i < n; i++) { wirePt(w, w.L * i / n, _wp); if (hyp(_wp[0] - q.x, _wp[1] - q.y, _wp[2] - q.z) < 0.42) { wirePt(w, w.L * (i + 1) / n, _wq); const tx = _wq[0] - _wp[0], tz = _wq[2] - _wp[2]; sqOnWire(w, w.L * i / n, tx * q.vx + tz * q.vz >= 0 ? 1 : -1); pop(q.x, q.y + 0.4, q.z, 'NAILED IT', 'cat'); return; } }
  }
  if (q.vy <= 0) {
    for (const c of POLES) if (d2(q.x, q.z, c.x, c.z) < 0.55 && py >= c.top && q.y <= c.top + 0.05) { q.mode = 'perch'; q.on = c; return; }
    if (d2(q.x, q.z, FEEDER.x, FEEDER.z) < 0.7 && py >= FEEDER.top + 0.2 && q.y <= FEEDER.top + 0.3) { q.mode = 'feeder'; q.y = FEEDER.top + 0.28; q.spd = 0; AU.sfx('land'); if (LESSON.onFeeder) LESSON.onFeeder(); return; }
    for (const t of TREES) if (d2(q.x, q.z, t.x, t.z) < t.canopy * 0.9 && py >= t.top + 0.2 && q.y <= t.top + 0.2) { q.mode = 'canopy'; q.tree = t; q.y = t.top + 0.2; q.spd = 0; AU.sfx('leaves', q.x, q.z); return; }
    for (const k in HOUSES) { const h = HOUSES[k]; if (inHouse(h, q.x, q.z, 0.3)) { const ry = roofY(h, q.x, q.z); if (py >= ry - 0.05 && q.y <= ry) { q.mode = 'roof'; q.roof = h; q.y = ry; q.spd = 0; AU.sfx('land', q.x, q.z); return; } } }
    // trunks: grab on the way down
    for (const c of CLIMB) if (d2(q.x, q.z, c.x, c.z) < c.r + 0.25 && q.y > 0.4 && q.y < c.top) { q.mode = 'climb'; q.on = c; q.ca = angTo(c.x, c.z, px, pz); return; }
    if (q.y <= 0) { q.y = 0; q.mode = 'ground'; q.spd = 0; const p = { x: q.x, z: q.z }; collideGround(p, SQK.R); q.x = p.x; q.z = p.z; AU.sfx('land', q.x, q.z); if (py > 2.2) pop(q.x, 0.6, q.z, 'plop', 'cat'); }
  }
  // don't fly through walls
  const hh = houseAt(q.x, q.z, 0.1); if (hh && q.y < roofY(hh, q.x, q.z) - 0.2) { q.x = px; q.z = pz; q.vx *= -0.2; q.vz *= -0.2; }
}
function sqZoom() { if (SQ.zoomCd > 0 || SQ.act || SQ.mode === 'climb' || SQ.mode === 'air') return false; SQ.zoomT = SQK.zoomT; SQ.zoomCd = SQK.zoomCd; AU.sfx('zoom'); return true; }
// ---------- model ----------
function drawSquirrel() {
  const q = SQ; if (q.act && q.act.kind === 'stun' && Math.floor(CLOCK.t * 12) % 2) return;
  const climbing = q.mode === 'climb', mv = Math.abs(q.spd) > 0.2 || climbing && Math.abs(IN.thr) > 0.1, ph = q.ph;
  const fur = q.crisp > 0 ? SQC.crisp : q.soak > 0 ? shade(SQC.fur, 0.7) : SQC.fur;
  const hop = (q.mode === 'ground' || q.mode === 'roof' || q.mode === 'canopy') && mv ? Math.abs(Math.sin(ph)) * 0.08 : 0;
  pushXf(q.x, q.y + hop, q.z, q.h, climbing ? -Math.PI / 2 + 0.15 : q.mode === 'wire' ? -(q.pitch || 0) : q.mode === 'air' ? clamp(-q.vy * 0.08, -0.5, 0.5) : 0, 0, 1);
  const gnaw = q.act && q.act.kind === 'gnaw';
  // body: a pear with a pale belly
  put('sph', 0, 0.13, -0.02, 0, gnaw ? -0.3 : 0, 0, 0.19, 0.19, 0.27, fur);
  put('sph', 0, 0.12, 0.05, 0, 0, 0, 0.13, 0.13, 0.16, SQC.belly);
  // legs: big back haunches, small front paws
  for (const sd of [-1, 1]) {
    const s1 = mv ? Math.sin(ph) * 0.05 : 0, s2 = mv ? Math.sin(ph + Math.PI) * 0.05 : 0;
    put('sph', sd * 0.075, 0.08, -0.08, 0, 0, 0, 0.09, 0.11, 0.13, fur);
    put('sph', sd * 0.07, 0.02, -0.03 + s1, 0, 0, 0, 0.055, 0.035, 0.11, SQC.furD);
    put('sph', sd * 0.05, 0.03 + (gnaw ? 0.08 : 0), 0.11 + s2, 0, 0, 0, 0.04, 0.035, 0.06, SQC.furD);
  }
  // head: round, big eyes with highlights, cheeks that puff with seeds, tufted ears, shades worn on the brow
  pushXf(0, 0.23, 0.14, 0, gnaw ? 0.6 + Math.sin(CLOCK.t * 34) * 0.12 : -0.12, 0, 1);
  sph(0, 0, 0, 0.085, fur);
  const ck = q.cheeks * 0.012; for (const sd of [-1, 1]) put('sph', sd * 0.045, -0.03, 0.045, 0, 0, 0, 0.065 + ck, 0.055 + ck, 0.06 + ck, SQC.belly);
  put('sph', 0, -0.012, 0.085, 0, 0, 0, 0.035, 0.025, 0.025, SQC.nose);
  const blink = (CLOCK.t % 3.3) < 0.08;
  for (const sd of [-1, 1]) {
    if (blink) put('box', sd * 0.04, 0.018, 0.072, 0, 0, 0, 0.03, 0.005, 0.006, SQC.shades);
    else { put('sph', sd * 0.04, 0.018, 0.068, 0, sd * 0.35, 0, 0.034, 0.04, 0.026, C('#140e0a')); sph(sd * 0.04 + 0.009, 0.028, 0.08, 0.009, C('#ffffff', 0.9)); }
    // rounded upright ears with pink insides and a little wisp of a tuft
    put('sph', sd * 0.052, 0.088, -0.018, 0, 0, sd * -0.32, 0.052, 0.085, 0.026, fur); put('sph', sd * 0.053, 0.086, -0.006, 0, 0, sd * -0.32, 0.03, 0.055, 0.01, C('#e8b8a8'));
    put('cone', sd * 0.066, 0.13, -0.02, 0, 0, sd * -0.45, 0.022, 0.045, 0.012, SQC.furD);
    put('box', sd * 0.034, 0.06, 0.06, 0, 0, sd * 0.1, 0.05, 0.022, 0.008, SQC.shades);   // shades pushed up on the brow
  }
  box(0, 0.062, 0.062, 0.02, 0.006, 0.006, SQC.shades);
  popXf();
  // the tail: one smooth bushy plume, a swept tube along an S-curve, widest in the middle, with a soft fluffy edge
  const sw = Math.sin(q.tail * 3.2) * 0.06, up = climbing ? 0.15 : 0;
  tailMesh(sw, up, q.tail);
  TGT = SET.dynN;
  put('sqTail', 0, 0, 0, 0, 0, 0, 1, 1, 1, fur);
  { const c = tailCurve(1, sw, up); sph(c[0], c[1] + 0.02, c[2], 0.07, shade(fur, 1.12)); }
  TGT = SET.dyn;
  popXf();
  if (q.crisp > 0 && Math.floor(CLOCK.t * 6) % 2) for (let i = 0; i < 3; i++) sph(q.x + Math.sin(i * 2 + CLOCK.t) * 0.12, q.y + 0.5 + ((CLOCK.t * 0.5 + i / 3) % 1) * 0.6, q.z, 0.05, C('#8a8a8a'));
  if (q.soak > 0) sph(q.x, q.y + 0.1 + ((CLOCK.t * 2) % 1) * -0.1, q.z, 0.02, C('#9fd0f0'));
}

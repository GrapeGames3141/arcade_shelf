// ---------- Good Help: items, holes, the hose and its water, Gail's patience, critters ----------
const S = { help: 100, holes: 0, holesAsked: 0, barks: 0, carried: 0, gifts: 0, soaked: {}, porch: 0, puppyCd: 0, barkTimes: [], hatOff: false, lastLine: {} };

// ===== items =====
const ITEMS = [];
const ITEMDEF = {
  trowel: { name: 'trowel', draw(x, y, z, h) { pushXf(x, y, z, h); box(0, 0, -0.1, 0.035, 0.035, 0.16, C('#b5452f')); box(0, -0.005, 0.07, 0.07, 0.012, 0.16, C('#b9bec4')); popXf(); } },
  bulb: { name: 'bulb', draw(x, y, z) { sph(x, y + 0.02, z, 0.055, C('#c9a26b'), 0.85); cone(x, y + 0.08, z, 0.03, 0.06, C('#a8834e')); } },
  nozzle: { name: 'nozzle', draw(x, y, z, h) { pushXf(x, y, z, h); box(0, 0, 0, 0.05, 0.05, 0.22, C('#2f8a46')); box(0, -0.07, -0.06, 0.04, 0.12, 0.04, C('#2f8a46')); cyl(0, 0, 0.13, 0.03, 0.05, C('#b9bec4'), Math.PI / 2); popXf(); } },
  gnome: { name: 'gnome', heavy: true, draw(x, y, z, h) { pushXf(x, y, z, h);
    // chubby: boots, round coat with a belt and buckle, mitten hands, a big beard, round nose, a floppy pointed hat
    for (const sd of [-1, 1]) put('sph', sd * 0.045, 0.025, 0.02, 0, 0, 0, 0.07, 0.05, 0.1, C('#4a3020'));
    put('sph', 0, 0.13, 0, 0, 0, 0, 0.21, 0.24, 0.19, COL.gnomeCoat); box(0, 0.1, 0, 0.215, 0.03, 0.195, C('#3a2a1e')); box(0, 0.1, 0.098, 0.04, 0.035, 0.01, C('#d8b45a'));
    for (const sd of [-1, 1]) sph(sd * 0.1, 0.16, 0.04, 0.03, C('#5c9e4a'));
    sph(0, 0.29, 0, 0.075, C('#f0c9a0'));
    put('cone', 0, 0.25, 0.045, 0, -0.35, 0, 0.13, 0.14, 0.07, COL.gnomeBeard); put('cone', 0, 0.165, 0.07, 0, -3.1, 0, 0.11, 0.07, 0.05, COL.gnomeBeard);
    sph(0, 0.29, 0.07, 0.022, C('#e88a7a')); for (const sd of [-1, 1]) sph(sd * 0.027, 0.315, 0.06, 0.009, C('#1a1410'));
    put('sph', 0, 0.33, 0, 0, 0, 0, 0.16, 0.05, 0.16, COL.gnomeHat); put('cone', 0, 0.35, -0.005, 0, -0.18, 0, 0.15, 0.2, 0.15, COL.gnomeHat); put('cone', 0, 0.535, -0.04, 0, -0.9, 0, 0.06, 0.09, 0.06, COL.gnomeHat);
    popXf(); } },
  ball: { name: 'tennis ball', draw(x, y, z) { sph(x, y + 0.035, z, 0.04, C('#d7ec3c')); } },
  stick: { name: 'stick', draw(x, y, z, h) { pushXf(x, y, z, h); limb(-0.32, 0, 0, 0.32, 0.02, 0, 0.022, C('#7a5a3c')); limb(0.1, 0.01, 0, 0.22, 0.03, 0.1, 0.014, C('#7a5a3c')); popXf(); } },
  glove: { name: 'glove', draw(x, y, z, h) { pushXf(x, y, z, h); box(0, 0.015, 0, 0.1, 0.03, 0.16, C('#5c9e4a')); for (let i = 0; i < 4; i++) box(-0.035 + i * 0.023, 0.015, 0.1, 0.018, 0.025, 0.06, C('#5c9e4a')); popXf(); } },
  shoe: { name: 'garden clog', draw(x, y, z, h) { pushXf(x, y, z, h); box(0, 0.04, 0, 0.1, 0.08, 0.24, C('#e2a33a')); sph(0, 0.05, 0.1, 0.06, C('#e2a33a'), 0.8); popXf(); } },
  sunhat: { name: 'sun hat', draw(x, y, z) { cyl(x, y + 0.02, z, 0.27, 0.025, COL_GAIL.hat); cyl(x, y + 0.08, z, 0.12, 0.11, COL_GAIL.hat); cyl(x, y + 0.05, z, 0.125, 0.035, C('#c0533e')); } },
  clipboard: { name: 'clipboard', draw(x, y, z, h) { pushXf(x, y, z, h); box(0, 0, 0, 0.22, 0.015, 0.3, C('#8a6038')); box(0, 0.01, -0.01, 0.19, 0.01, 0.25, C('#f6f2e6')); box(0, 0.015, 0.12, 0.07, 0.02, 0.03, C('#9aa0a6')); popXf(); } }
};
function makeItem(kind, x, z, o = {}) {
  const def = ITEMDEF[kind];
  const it = Object.assign({ kind, name: def.name, x, z, y: supportAt(x, z, 0.5), h: rr(0, TAU), holder: null, buried: false, gone: false, heavy: !!def.heavy, drawAt: (px, py, pz, h) => def.draw(px, py, pz, h) }, o);
  ITEMS.push(it); return it;
}
function itemsFree() { return ITEMS.filter(i => !i.holder && !i.buried && !i.gone); }
function nearestItem(r) { const m = dogMouth(); let best = null, bd = r; for (const i of itemsFree()) { if (i.noGrab) continue; const d = hyp(i.x - m[0], i.z - m[2]); if (d < bd && Math.abs(i.y - DOG.y) < 0.7) { bd = d; best = i; } } return best; }
function drawItems() {
  for (const it of ITEMS) {
    if (it.buried || it.gone) continue;
    if (it.holder === 'dog') continue;
    if (it.holder && it.holder.handW) { const w = it.holder.handW; it.drawAt(w[0], w[1] - 0.05, w[2], it.holder.h + Math.PI / 2); continue; }
    if (!it.holder) it.drawAt(it.x, it.y, it.z, it.h);
  }
}
function grab(it) {
  if (DOG.carry || dogBusy()) return;
  if (it.holder && it.holder !== 'dog') { if (it.holder.handItem === it) it.holder.handItem = null; }
  it.holder = 'dog'; DOG.carry = it; S.carried++; S.help += 4; AU.sfx('grab', DOG.x, DOG.z);
  pop(DOG.x, DOG.y + 1, DOG.z, 'GOT IT', 'cat');
  if (LESSON.onGrab) LESSON.onGrab(it);
}
function dropItem(silent) {
  const it = DOG.carry; if (!it) return null;
  const m = dogMouth(); it.holder = null; it.x = m[0]; it.z = m[2]; it.y = supportAt(m[0], m[2], DOG.y + 0.2); it.h = DOG.h + Math.PI / 2; DOG.carry = null;
  if (!silent) AU.sfx('drop', it.x, it.z);
  if (LESSON.onDrop) LESSON.onDrop(it);
  return it;
}
function handTo(h, it) { it.holder = h; h.handItem = it; if (DOG.carry === it) DOG.carry = null; }

// ===== holes =====
const HOLES = [];
function canDig() {
  const d = DOG; if (dogBusy() || d.y > BED_H + 0.05) return false;
  if (d.x > COMPOST.x0 - 0.2 && d.x < COMPOST.x1 + 0.2 && d.z > COMPOST.z0 - 0.2 && d.z < COMPOST.z1 + 0.2) return false;
  const [x, z] = dogAhead(0.55); if (!inYard(x, z) || z < -10.4) return false;
  for (const s of SOLIDS) if (!s.bed && !s.far && x > s.x0 - 0.1 && x < s.x1 + 0.1 && z > s.z0 - 0.1 && z < s.z1 + 0.1) return false;
  return true;
}
function digLabel() { const [x, z] = dogAhead(0.55); const b = BULBS.find(b => b.state === 'planted' && d2(b.x, b.z, x, z) < 0.5); if (b) return 'DIG UP A BULB'; const mo = MOLE.on && moleNear(x, z); if (mo) return 'DIG FOR THE MOLE'; return bedAt(x, z) ? 'DIG IN THE BED' : 'DIG A HOLE'; }
function doDig() {
  if (!canDig()) return;
  const [x, z] = dogAhead(0.55);
  // digging at the mole while its head is up grabs it: it can't duck once the paws are in (it has no time to)
  const mo = MOLE.on && moleNear(x, z); if (mo) MOLE.held = true;
  dogSetMode('dig', 0.8, () => finishDig(x, z, mo));
  AU.sfx('dig', x, z);
}
function finishDig(x, z, mo) {
  S.help += 7; S.holes++;
  const bed = bedAt(x, z), seen = gailSees();
  // a bulb under the paws comes up for inspection
  const b = BULBS.find(b => b.state === 'planted' && d2(b.x, b.z, x, z) < 0.55);
  if (b) {
    b.state = 'dug'; const it = makeItem('bulb', x + Math.sin(DOG.h + 2) * 0.35, z + Math.cos(DOG.h + 2) * 0.35, { slot: b }); b.item = it;
    addHole(x, z, bed, seen, true); pop(x, 0.8, z, 'INSPECTED', 'cat'); S.help += 12;
    if (seen) gailReact('dugbulb'); if (LESSON.onDugBulb) LESSON.onDugBulb(b); return;
  }
  if (MOLE.on) { const m = mo || moleNear(x, z); MOLE.held = false; if (m) { moleCaught(m); addHole(x, z, bed, true, true); return; } }
  addHole(x, z, bed, seen);
  if (seen && !LESSON.digOk) gailReact(bed ? 'bedhole' : 'lawnhole');
  if (LESSON.onDig) LESSON.onDig(x, z, bed);
}
function addHole(x, z, bed, seen, quiet) {
  if (HOLES.length > 60) HOLES.shift();
  const r = rr(0.22, 0.28);
  // keep a hole wholly inside its bed, or wholly on the lawn (never hanging over a plank edge)
  for (const k in BEDS) { const b = BEDS[k]; if (bed === k) { x = clamp(x, b.x0 + r + 0.12, b.x1 - r - 0.12); z = clamp(z, b.z0 + r + 0.12, b.z1 - r - 0.12); } }
  const top = bed ? BED_H - 0.01 : 0;
  HOLES.push({ x, z, bed, seen: !!seen || !!quiet, age: 0, y: top, r, mound: rr(0, TAU) });
}
function drawHoles() {
  for (const hl of HOLES) {
    // a dark pit and a darker centre, both lifted clear of the ground so they never flicker; a raised rim of loose soil
    put('cyl', hl.x, hl.y + 0.012, hl.z, hl.mound, 0, 0, hl.r * 2.25, 0.012, hl.r * 1.95, C('#5a3c26'));
    put('cyl', hl.x, hl.y + 0.02, hl.z, hl.mound, 0, 0, hl.r * 1.7, 0.012, hl.r * 1.45, C('#2e1f14'));
    put('cyl', hl.x, hl.y + 0.026, hl.z, hl.mound, 0, 0, hl.r * 1.0, 0.01, hl.r * 0.85, C('#1c120b'));
    // the dug-out pile sits on whatever ground is beside the hole
    let mx = hl.x + Math.sin(hl.mound) * (hl.r + 0.1), mz = hl.z + Math.cos(hl.mound) * (hl.r + 0.1);
    const gy = hl.bed && bedAt(mx, mz) === hl.bed ? hl.y : supportAt(mx, mz, 0.05, 0.1);
    if (hl.bed && bedAt(mx, mz) !== hl.bed) { mx = hl.x - Math.sin(hl.mound) * 0.02; mz = hl.z; }
    put('sph', mx, (hl.bed && bedAt(mx, mz) === hl.bed ? hl.y : gy) + 0.01, mz, hl.mound, 0, 0, 0.42, 0.16, 0.32, C('#6b4a31'));
    if (hl.buried) hl.buried.drawAt(hl.x, hl.y - 0.28, hl.z, hl.mound);
  }
}
// ===== bulbs and lettuce =====
const BULBS = [];   // {x, z, state: empty | planted | dug, item}
const LETTUCE = [];
function resetPlants(bulbsPlanted) {
  BULBS.length = 0; const b = BEDS.bulb;
  for (let i = 0; i < 8; i++) BULBS.push({ i, x: b.x0 + 0.9 + i * 1.45, z: (b.z0 + b.z1) / 2, state: i < bulbsPlanted ? 'planted' : 'empty', item: null, flower: bulbsPlanted >= 8 });
  LETTUCE.length = 0; for (let i = 0; i < 7; i++) LETTUCE.push({ x: 5.5 + i * 0.62, z: -1.7 + (i % 2) * 0.25, hp: 1 });
}
function drawPlants() {
  for (const b of BULBS) {
    if (b.state === 'planted') {
      put('sph', b.x, BED_H - 0.02, b.z, 0, 0, 0, 0.3, 0.1, 0.3, C('#5a3c26'));
      if (b.flower) {
        // a tulip: stem, two long curved leaves, a cup of four petals with the tips flared
        const col = b.i % 2 ? COL.tulip : COL.tulip2; limb(b.x, BED_H, b.z, b.x + 0.01, 0.7, b.z, 0.011, COL.carrot);
        for (const sd of [-1, 1]) put('sph', b.x + sd * 0.05, BED_H + 0.13, b.z, 0, 0, sd * 0.35, 0.05, 0.28, 0.025, shade(COL.carrot, 1.1));
        for (let p = 0; p < 4; p++) { const a = p / 4 * TAU + b.i; put('sph', b.x + Math.sin(a) * 0.028, 0.75, b.z + Math.cos(a) * 0.028, a, 0.18, 0, 0.065, 0.13, 0.04, p % 2 ? col : shade(col, 0.88)); }
      }
      else cone(b.x, 0.33, b.z, 0.018, 0.06, COL.carrot);
    }
  }
  // lettuce: a rosette of ruffled leaves cupping outward, paler in the heart; it shrinks as the rabbits eat it
  for (const l of LETTUCE) { if (l.hp <= 0.05) continue; const s = 0.35 + 0.65 * l.hp, n = Math.max(3, Math.round(8 * l.hp));
    for (let k = 0; k < n; k++) { const a = k / n * TAU + l.x; put('sph', l.x + Math.sin(a) * 0.1 * s, BED_H + 0.06 * s, l.z + Math.cos(a) * 0.1 * s, a, -0.6, 0, 0.16 * s, 0.05 * s, 0.2 * s, shade(COL.lettuce, 0.9 + (k % 2) * 0.08)); }
    for (let k = 0; k < 4; k++) { const a = k / 4 * TAU + l.z; put('sph', l.x + Math.sin(a) * 0.04 * s, BED_H + 0.1 * s, l.z + Math.cos(a) * 0.04 * s, a, -0.25, 0, 0.1 * s, 0.07 * s, 0.12 * s, shade(COL.lettuce, 1.15)); }
    sph(l.x, BED_H + 0.12 * s, l.z, 0.05 * s, shade(COL.lettuce, 1.3)); }
}
const lettuceLeft = () => LETTUCE.reduce((a, l) => a + l.hp, 0) / LETTUCE.length;

// ===== the hose: a verlet rope from the spigot to the nozzle =====
const HOSE = { on: false, n: 33, seg: 0.78, P: [], Q: [], nozzle: null, squeeze: false, kinked: false, flowK: 0, wild: 0, drops: [], sprayAcc: 0, peer: 0 };
function hoseReset(active) {
  HOSE.active = active; HOSE.P = []; HOSE.Q = []; HOSE.on = false; HOSE.squeeze = false; HOSE.kinked = false; HOSE.flowK = 0; HOSE.wild = 0; HOSE.drops = []; HOSE.peer = 0;
  const [sx, sz] = SPOT.spigot;
  for (let i = 0; i < HOSE.n; i++) { const p = [sx - 1.0 + Math.sin(i * 0.5) * 0.25, 0.05, sz + 0.3 + i * 0.12]; HOSE.P.push(p); HOSE.Q.push(p.slice()); }
}
function nozzlePos(out) {
  const nz = HOSE.nozzle; if (!nz) return null;
  if (nz.holder === 'dog') return dogMouth(out);
  if (nz.holder && nz.holder.handW) { out[0] = nz.holder.handW[0]; out[1] = nz.holder.handW[1]; out[2] = nz.holder.handW[2]; return out; }
  out[0] = nz.x; out[1] = nz.y + 0.04; out[2] = nz.z; return out;
}
const _np = [0, 0, 0];
// Tucker aims the spray: a lob onto a target he is facing (Mr. Pruitt over the fence), a high arc when a fence is just ahead, else level-ish
function dogSprayPitch(np, ang) {
  const v = 7.2, g = 9.8;
  for (const t of WTARGETS) {
    if (t.id === 'gail') continue; const p = t.pos(); if (!p) continue;
    const dx = p[0] - np[0], dz = p[2] - np[2], d = hyp(dx, dz); if (d < 1 || d > 9) continue;
    if (Math.abs(angWrap(Math.atan2(dx, dz) - ang)) > 0.35) continue;
    const dy = p[1] - np[1], disc = v ** 4 - g * (g * d * d + 2 * dy * v * v); if (disc < 0) continue;
    const lo = Math.atan((v * v - Math.sqrt(disc)) / (g * d)), hi = Math.atan((v * v + Math.sqrt(disc)) / (g * d));
    // over a fence: the low arc must clear 1.9 m where it crosses; otherwise lob
    const blocked = fenceBetween(np[0], np[2], p[0], p[2]);
    if (!blocked) return lo;
    const fd = blocked * d, yAt = th => np[1] + Math.tan(th) * fd - g * fd * fd / (2 * v * v * Math.cos(th) ** 2);
    return yAt(lo) > 2.0 ? lo : hi;
  }
  return fenceBetween(np[0], np[2], np[0] + Math.sin(ang) * 2.5, np[2] + Math.cos(ang) * 2.5) ? 1.0 : 0.5;
}
// fraction along a segment where it first crosses a fence (0 if it doesn't)
function fenceBetween(ax, az, bx, bz) { for (let i = 1; i <= 24; i++) { const t = i / 24, x = lerp(ax, bx, t), z = lerp(az, bz, t); for (const s of SOLIDS) if (s.fence && x > s.x0 - 0.05 && x < s.x1 && z > s.z0 && z < s.z1) return t; } return 0; }
function hoseUpdate(dt) {
  if (!HOSE.active) return;
  const P = HOSE.P, Q = HOSE.Q, n = HOSE.n;
  for (let i = 1; i < n; i++) { const p = P[i], q = Q[i]; const vx = (p[0] - q[0]) * 0.94, vy = (p[1] - q[1]) * 0.9, vz = (p[2] - q[2]) * 0.94; q[0] = p[0]; q[1] = p[1]; q[2] = p[2]; p[0] += vx; p[1] += vy - 9.8 * dt * dt; p[2] += vz; }
  P[0][0] = SPOT.spigot[0]; P[0][1] = 0.55; P[0][2] = -11.75;
  const np = nozzlePos(_np);
  for (let it = 0; it < 8; it++) {
    for (let i = 0; i < n - 1; i++) {
      const a = P[i], b = P[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = hyp(dx, dy, dz) || 1e-5;
      if (L < HOSE.seg) continue;   // a hose can slacken but not stretch
      const k = (L - HOSE.seg) / L * 0.5;
      if (i > 0) { a[0] += dx * k; a[1] += dy * k; a[2] += dz * k; } else { b[0] -= dx * k; b[1] -= dy * k; b[2] -= dz * k; }
      b[0] -= dx * k; b[1] -= dy * k; b[2] -= dz * k;
    }
    if (np) { const e = P[n - 1]; e[0] = np[0]; e[1] = np[1]; e[2] = np[2]; }
    for (let i = 1; i < n; i++) { const p = P[i]; const g = supportAt(p[0], p[2], p[1] + 0.05, 0.1) + 0.04; if (p[1] < g) p[1] = g; }
  }
  // the end can't go further than the hose reaches: pull the holder back
  if (np && HOSE.nozzle.holder) {
    const sx = SPOT.spigot[0], sz = SPOT.spigot[1], reach = HOSE.seg * (n - 1) * 0.98, d = d2(sx, sz, np[0], np[2]);
    if (d > reach) { const hd = HOSE.nozzle.holder === 'dog' ? DOG : HOSE.nozzle.holder; const k = reach / d; hd.x = sx + (hd.x - sx) * k; hd.z = sz + (hd.z - sz) * k; }
  }
  // kink: Tucker sitting on the hose
  HOSE.kinked = DOG.mode === 'sit' && DOG.sitWhy === 'hose';
  const flowing = HOSE.on && !HOSE.kinked && (HOSE.squeeze || HOSE.nozzle && HOSE.nozzle.holder === 'dog' || HOSE.wild > 0);
  HOSE.flowK = damp(HOSE.flowK, flowing ? 1 : 0, 12, dt);
  HOSE.wild = Math.max(0, HOSE.wild - dt);
  if (HOSE.wild > 0 && HOSE.nozzle && !HOSE.nozzle.holder) { const nz = HOSE.nozzle, t = CLOCK.t * 60; nz.x += Math.sin(t * 0.21) * dt * 0.9 * HOSE.wild / 3; nz.z += Math.cos(t * 0.17) * dt * 0.9 * HOSE.wild / 3; }
  AU.loop('hose', HOSE.flowK * 0.12, 2400, 0.7);
  if (HOSE.flowK > 0.3 && np) {
    // spray direction: the holder's facing, a little up
    let ang, pitch = 0.5;
    if (HOSE.nozzle.holder === 'dog') { ang = DOG.h; pitch = dogSprayPitch(np, ang); }
    else if (HOSE.nozzle.holder) { ang = HOSE.nozzle.holder.h; pitch = HOSE.peer > 0 ? 2.6 : 0.15; }
    else { ang = CLOCK.t * 7.3 + Math.sin(CLOCK.t * 3.1) * 2; pitch = 0.5 + Math.sin(CLOCK.t * 5) * 0.4; }
    HOSE.sprayAcc += dt * 45 * HOSE.flowK;
    while (HOSE.sprayAcc > 1) {
      HOSE.sprayAcc--;
      const sp = 7.2 + rr(-0.6, 0.6), a = ang + rr(-0.06, 0.06), pt = pitch + rr(-0.05, 0.05);
      const hd = HOSE.nozzle.holder;
      if (HOSE.peer > 0 && hd && hd.handW) {   // she is looking straight down the nozzle: the water goes straight into her face
        const fx = hd.x + Math.sin(hd.h) * 0.12 - np[0], fy = 1.72 - np[1], fz = hd.z + Math.cos(hd.h) * 0.12 - np[2], fl = hyp(fx, fy, fz) || 1;
        HOSE.drops.push({ x: np[0], y: np[1], z: np[2], vx: fx / fl * 4 + rr(-0.4, 0.4), vy: fy / fl * 4 + rr(-0.2, 0.6), vz: fz / fl * 4 + rr(-0.4, 0.4), t: 0, face: true });
      } else
      HOSE.drops.push({ x: np[0], y: np[1], z: np[2], vx: Math.sin(a) * Math.cos(pt) * sp, vy: Math.sin(pt) * sp, vz: Math.cos(a) * Math.cos(pt) * sp, t: 0 });
    }
  }
  for (let i = HOSE.drops.length - 1; i >= 0; i--) {
    const dr = HOSE.drops[i]; dr.t += dt; dr.vy -= 9.8 * dt; dr.x += dr.vx * dt; dr.y += dr.vy * dt; dr.z += dr.vz * dt;
    if (dr.t > 0.12 || dr.face) waterHit(dr);
    if (dr.y < 0 || dr.t > 2 || dr.hit) { if (dr.y < 0.05 && !dr.hit) waterGround(dr.x, dr.z); HOSE.drops.splice(i, 1); }
  }
}
function drawHose() {
  if (!HOSE.active) return;
  const P = HOSE.P, col = C('#2f8a46');
  for (let i = 0; i < HOSE.n - 1; i++) { const a = P[i], b = P[i + 1]; limb(a[0], a[1], a[2], b[0], b[1], b[2], 0.03, col); }
  TGT = SET.dynN; for (const dr of HOSE.drops) { const sp = hyp(dr.vx, dr.vy, dr.vz) || 1; put('sph', dr.x, dr.y, dr.z, Math.atan2(dr.vx, dr.vz), -Math.asin(clamp(dr.vy / sp, -1, 1)) + Math.PI / 2, 0, 0.05, 0.13, 0.05, C('#6fbff0', 0.25)); } TGT = SET.dyn;
}
// who or what a drop hits (targets are registered per lesson)
const WTARGETS = [];
function waterHit(dr) {
  for (const t of WTARGETS) {
    const p = t.pos(); if (!p) continue;
    if (hyp(dr.x - p[0], dr.y - p[1], dr.z - p[2]) < t.r) { dr.hit = true; t.wet = (t.wet || 0) + 1; if (t.wet === t.need) soakDone(t); if (t.onDrop) t.onDrop(); return; }
  }
}
function waterGround(x, z) { const b = bedAt(x, z); if (b && HOSE.nozzle && HOSE.nozzle.holder === 'dog') { S.soaked['bed:' + b] = (S.soaked['bed:' + b] || 0) + 1; if (LESSON.onBedWater) LESSON.onBedWater(b); } }
function soakDone(t) { S.help += 15; pop(t.pos()[0], t.pos()[1] + 0.4, t.pos()[2], 'WATERED: ' + t.label, 'cat'); if (t.done) t.done(); if (LESSON.onSoak) LESSON.onSoak(t.id); }

// ===== Gail =====
const COL_GAIL = { hat: C('#e8d39a') };
const GAIL = makeHuman({ name: 'Gail', skin: C('#e9b892'), hair: C('#c9c4bb'), hairStyle: 'bun', top: C('#5f8f4e'), bottom: C('#5f8f4e'), shoes: C('#6a4a2c'), hat: 'sun', hatCol: COL_GAIL.hat, sleeve: C('#e7dfcf'), glove: C('#5c9e4a'), voice: 1.35 });
GAIL.pat = 80; GAIL.request = null; GAIL.task = ''; GAIL.handItem = null; GAIL.stinky = 0; GAIL.chase = 0;
GAIL.extra = { torso(h) { box(0, 0.42, 0.12, 0.26, 0.22, 0.04, h.top); box(-0.1, 0.565, 0.115, 0.04, 0.09, 0.025, h.top); box(0.1, 0.565, 0.115, 0.04, 0.09, 0.025, h.top); box(0, 0.32, 0.13, 0.12, 0.08, 0.02, shade(h.top, 0.85)); } };
GAIL.hold = h => { if (h.handItem) { const w = h.handW; h.handItem.drawAt(w[0], w[1] - 0.04, w[2], h.h + Math.PI / 2); } if (h.stinky > 0.2 && Math.floor(CLOCK.t * 8) % 2) for (let i = 0; i < 3; i++) { const a = CLOCK.t * 1.3 + i * 2.1; sph(h.x + Math.sin(a) * 0.35, 1.9 + ((CLOCK.t * 0.5 + i * 0.33) % 1) * 0.6, h.z + Math.cos(a) * 0.35, 0.035, DOGCOL.stink); } };
function gailSees(range = 13) { return GAIL.visible && GAIL.planName !== 'coffeeIn' && sees(GAIL, DOG.x, DOG.z, range, 1.35); }
const LINES = {
  lawnhole: ['Tucker! The LAWN.', 'Not the lawn, sweetheart.', 'Why. Why there.', 'That is not where we dig.', 'I can see that, Tucker.'],
  bedhole: ['Out of the bed!', 'Tucker, that bed is FINISHED.', 'I just raked that.', 'No digging in my beds!'],
  dugbulb: ['That was a BULB.', 'I planted that thirty seconds ago!', 'Tucker. Put. It. Back.', 'Those were forty dollars a dozen!'],
  foundbed: ['Who has been in my bed?', 'Tucker... why is there a hole here?', 'Oh, for heaven\'s sake.'],
  foundlawn: ['Another hole. Wonderful.', 'Is that a new one?', 'The lawn looks like the moon.'],
  jump: ['Down! DOWN!', 'Oof! Hello. Down.', 'Paws OFF, mister.', 'I know, I know. Down.'],
  jumpStink: ['OH. Oh no. Oh, that is RANK.', 'What did you ROLL in?!', 'My overalls! Tucker!'],
  barkspam: ['Indoor voice!', 'Tucker, ENOUGH.', 'The neighbours, Tucker.'],
  soaked: ['TUCKER!', 'Oh, that\'s COLD!', 'I am wearing that now. Thank you.'],
  eat: ['Drop it. DROP IT.', 'That is compost, not lunch!', 'Do not eat that. Tucker. Tucker!'],
  give: ['...Thank you?', 'For me? How... thoughtful.', 'Where did you even find this?', 'Oh! A present. Lovely.'],
  wanted: ['Good boy! Thank you!', 'That\'s it! Clever dog!', 'See? You CAN help.'],
  puppy: ['Oh, don\'t look at me like that.', 'Fine. Who\'s a good boy.', 'Those eyes. Fine.', 'Yes, yes. You\'re forgiven.'],
  puppyNo: ['Nice try.', 'That face won\'t work twice.', 'I see you.'],
  porch: ['PORCH. NOW.', 'That\'s it. On the porch!', 'Time out, mister!'],
  giveup: ['Fine. FINE.', 'I am too old to chase you.', 'You win. I\'m getting coffee.'],
  bury: ['Was that my...?', 'Tucker, what are you burying?', 'I am not going to ask.']
};
function gailSay(kind, extra) { const L = LINES[kind]; if (!L) return; let s = pick(L); if (S.lastLine[kind] === s && L.length > 1) s = pick(L); S.lastLine[kind] = s; hsay(GAIL, extra || s); }
// Gail reacts: patience change + a line; at zero she marches Tucker to the porch
const PAT = { lawnhole: -6, bedhole: -9, dugbulb: -10, foundbed: -5, foundlawn: -3, jump: -6, jumpStink: -12, barkspam: -4, soaked: -12, eat: -6, tug: -7, splash: -10, pruitt: -6, give: 3, wanted: 16, puppy: 10, bury: -5 };
function gailReact(kind, o = {}) {
  let dp = (o.dp !== undefined ? o.dp : PAT[kind] || 0) * (dpScale(kind));
  const before = GAIL.pat;
  GAIL.pat = clamp(GAIL.pat + dp, 0, 100);
  if (!o.silent) gailSay(kind);
  // patience has stages: a warning when it gets low, then the porch at zero
  if (before > 35 && GAIL.pat <= 35 && GAIL.chase <= 0) { later(1.2, () => { hsay(GAIL, pick(['Tucker. I am counting.', 'One more, mister. ONE more.', 'Do NOT test me today.'])); narr('Gail is running out of patience. At zero she marches you to the porch.'); }); }
  if (dp < 0) { GAIL.look = { x: DOG.x, z: DOG.z }; later(1.5, () => GAIL.look = null); AU.sfx('huff', GAIL.x, GAIL.z); }
  if (GAIL.pat <= 0 && GAIL.chase <= 0 && !LESSON.noPorch) startPorchChase();
}
function dpScale(kind) { return LESSON.patK && LESSON.patK[kind] !== undefined ? LESSON.patK[kind] : 1; }
function startPorchChase() {
  GAIL.chase = 12; gailSay('porch'); narr('Gail has had enough. Run, or accept the porch.');
  const held = GAIL.handItem; if (held && held.kind === 'nozzle') { held.holder = null; held.x = GAIL.handW[0]; held.z = GAIL.handW[2]; held.y = 0; GAIL.handItem = null; HOSE.squeeze = false; }
  setPlan(GAIL, 'porch', [st.until((h, dt) => {
    GAIL.chase -= dt;
    const d = d2(h.x, h.z, DOG.x, DOG.z);
    if (d < 1.15 && DOG.y < 0.5) { sendToPorch(); return true; }
    if (GAIL.chase <= 0) { gailSay('giveup'); GAIL.pat = 30; return true; }
    const a = angTo(h.x, h.z, DOG.x, DOG.z); h.h = angAppr(h.h, a, dt * 6); const sp = h.runSpd * 0.95; h.x += Math.sin(h.h) * sp * dt; h.z += Math.cos(h.h) * sp * dt; h.spd = sp; humanCollide(h);
    return false;
  }, 'angry', 30)], 9);
}
function sendToPorch() {
  GAIL.chase = 0; S.porch++; G.pen++;
  if (DOG.carry) dropItem(true);
  DOG.x = SPOT.porch[0]; DOG.z = SPOT.porch[1]; DOG.y = 0.36; DOG.h = Math.PI; DOG.spd = 0; DOG.zoomT = 0; DOG.mode = 'timeout'; DOG.timeout = 9;
  hsay(GAIL, 'Sit. Stay. Think about what you did.'); GAIL.pat = 55; narr('On the porch for nine seconds. Gail calls it a time out. You call it a sabbatical.');
  if (LESSON.onPorch) LESSON.onPorch();
  camSnap = true;
}
// Gail discovers holes she did not see being dug
function gailInspect() {
  if (GAIL.chase > 0) return;
  for (const hl of HOLES) if (!hl.seen && d2(GAIL.x, GAIL.z, hl.x, hl.z) < 3.2 && sees(GAIL, hl.x, hl.z, 3.2, 1.2)) { hl.seen = true; if (!LESSON.digOk) gailReact(hl.bed ? 'foundbed' : 'foundlawn'); break; }
}
// ===== Tucker's actions =====
function doBark() {
  if (DOG.barkT > 0 || DOG.mode === 'timeout') return; DOG.barkT = 0.35; S.barks++; S.help += 2;
  AU.sfx('bark', DOG.x, DOG.z); pop(DOG.x, DOG.y + 1.05, DOG.z, pick(['WOOF!', 'BORK!', 'WOOF', 'ARF!']), 'cat');
  scareCritters(DOG.x, DOG.z, 8);
  const now = G.time; S.barkTimes = S.barkTimes.filter(t => now - t < 5); S.barkTimes.push(now);
  if (GAIL.visible && d2(GAIL.x, GAIL.z, DOG.x, DOG.z) < 16) { GAIL.look = { x: DOG.x, z: DOG.z }; later(1.2, () => GAIL.look = null); if (S.barkTimes.length >= 4 && !LESSON.barkOk) { gailReact('barkspam'); S.barkTimes = []; } }
  if (LESSON.onBark) LESSON.onBark();
}
function doJump() {
  const g = GAIL, d = DOG;
  if (d.mode === 'timeout' || d.mode === 'jump') return;   // no jumping again in mid-air
  const near = (h, r) => h && h.visible && d2(d.x, d.z, h.x, h.z) < r && Math.abs(angWrap(angTo(d.x, d.z, h.x, h.z) - d.h)) < 0.7;
  const target = near(g, 1.9) ? g : LESSON.jumpTargets ? LESSON.jumpTargets().find(h => near(h, 1.9)) : null;
  if (target) {
    dogSetMode('jump', 0); d.jump = { x0: d.x, z0: d.z, y0: d.y, x1: lerp(d.x, target.x, 0.55), z1: lerp(d.z, target.z, 0.55), y1: 0, land: () => greet(target) }; AU.sfx('jump', d.x, d.z);
    return;
  }
  dogJump();
}
function greet(h) {
  S.help += 10; pop(h.x, 2.1, h.z, 'HUG', 'cat'); AU.sfx('oof', h.x, h.z);
  h.pose = 'soaked'; later(0.6, () => { if (h.pose === 'soaked') h.pose = 'stand'; });
  if (h === GAIL) {
    if (DOG.stink > 0.3) { GAIL.stinky = 1; gailReact('jumpStink'); if (GAIL.chase <= 0) setPlan(GAIL, 'gag', [st.pose('facepalm', 2.8), st.say('I need a minute.')], 8); if (LESSON.onFragrance) LESSON.onFragrance(); }
    else if (DOG.mud > 0.3) { gailReact('jump', { dp: -8 }); }
    else gailReact('jump');
    if (!S.hatOff && GAIL.hat && rnd() < 0.5 && GAIL.chase <= 0) { S.hatOff = true; GAIL.hat = null; makeItem('sunhat', GAIL.x + Math.sin(GAIL.h + Math.PI) * 0.6, GAIL.z + Math.cos(GAIL.h + Math.PI) * 0.6); later(0.8, () => hsay(GAIL, 'My HAT.')); }
  }
  if (LESSON.onGreet) LESSON.onGreet(h);
}
function puppyEyes() {
  dogSit('puppy');
  later(1.0, () => {
    if (DOG.mode !== 'sit' || !gailSees(5)) return;
    if (S.puppyCd > G.time) { gailSay('puppyNo'); return; }
    S.puppyCd = G.time + 12; gailReact('puppy'); S.help += 5; pop(DOG.x, DOG.y + 1.1, DOG.z, '♥', 'good'); AU.sfx('aww', DOG.x, DOG.z);
  });
}
function dogSit(why) { if (dogBusy()) return; DOG.sitWhy = why || ''; dogSetMode('sit', 0, () => { DOG.sitWhy = ''; if (LESSON.onStand) LESSON.onStand(why); }); DOG.spd = 0; AU.sfx('sit', DOG.x, DOG.z); }
function giveTo(h) {
  const it = DOG.carry; if (!it) return;
  if (LESSON.onGive && LESSON.onGive(it, h)) return;
  if (h === GAIL) {
    if (it.kind === 'sunhat') { it.gone = true; DOG.carry = null; GAIL.hat = 'sun'; S.help += 20; gailReact('wanted', { dp: 8, silent: true }); hsay(GAIL, 'My hat! ...You knocked it off, but thank you.'); return; }
    if (GAIL.request && GAIL.request.kind === it.kind) {
      handTo(GAIL, it); GAIL.request = null; S.help += 40; gailReact('wanted'); pop(GAIL.x, 2.2, GAIL.z, 'GOOD BOY', 'good'); AU.sfx('aww', GAIL.x, GAIL.z);
      if (LESSON.onFetched) LESSON.onFetched(it);
      later(2.5, () => { if (GAIL.handItem === it && !it.keep) { GAIL.handItem = null; it.holder = null; it.x = GAIL.x + 0.5; it.z = GAIL.z; it.y = 0; } });
      return;
    }
    handTo(GAIL, it); S.help += 25; gailReact('give'); S.gifts++;
    later(2.2, () => { if (GAIL.handItem === it) { GAIL.handItem = null; it.holder = null; it.x = GAIL.x + Math.sin(GAIL.h + 1.6) * 0.6; it.z = GAIL.z + Math.cos(GAIL.h + 1.6) * 0.6; it.y = supportAt(it.x, it.z, 0.4); } });
  }
}
function doShake() {
  if (dogBusy()) return;
  dogSetMode('shake', 1.0); AU.sfx('shake', DOG.x, DOG.z); S.help += 8;
  const wet = DOG.wet; DOG.wet = 0;
  for (const h of HUMS) if (h.visible && d2(h.x, h.z, DOG.x, DOG.z) < 2.4 && wet > 0.3) { h.soak = 1; if (h === GAIL) { gailReact('soaked', { dp: -8 }); if (LESSON.onShakeGail) LESSON.onShakeGail(); } else hsay(h, 'HEY!'); }
}
function doBury() {
  const it = DOG.carry; if (!it || !canDig()) return;
  const [x, z] = dogAhead(0.55);
  dogSetMode('dig', 1.2, () => {
    it.holder = null; it.buried = true; DOG.carry = null; S.help += 15;
    addHole(x, z, bedAt(x, z), true); const hl = HOLES[HOLES.length - 1]; hl.buried = it; hl.r = 0.2;
    pop(x, 0.8, z, 'BURIED (FOR LATER)', 'cat');
    if (gailSees()) gailReact('bury');
    if (LESSON.onBury) LESSON.onBury(it, x, z);
  });
  AU.sfx('dig', x, z);
}

// ===== critters =====
const RABBITS = [];
function spawnRabbit() { const side = rnd() < 0.5; RABBITS.push({ x: side ? -14.2 : 14.2, z: side ? rr(-2, 6) : rr(-8, -3), h: 0, state: 'enter', t: 0, target: pick(LETTUCE), hop: 0, id: rnd() }); }
function rabbitsUpdate(dt) {
  for (let i = RABBITS.length - 1; i >= 0; i--) {
    const r = RABBITS[i]; r.t += dt; r.hop += dt * 9;
    if (r.state === 'enter') { const tx = r.target.x, tz = r.target.z + 0.9; r.h = angTo(r.x, r.z, tx, tz); const sp = 2.0; r.x += Math.sin(r.h) * sp * dt; r.z += Math.cos(r.h) * sp * dt; if (d2(r.x, r.z, tx, tz) < 0.4) { r.state = 'eat'; r.t = 0; } }
    else if (r.state === 'eat') { r.h = angTo(r.x, r.z, r.target.x, r.target.z); r.target.hp = Math.max(0, r.target.hp - dt * 0.035); if (r.target.hp <= 0.05) { const alive = LETTUCE.filter(l => l.hp > 0.05); if (alive.length) { r.target = pick(alive); r.state = 'enter'; } } }
    else if (r.state === 'flee') { const sp = 6.5; r.x += Math.sin(r.h) * sp * dt; r.z += Math.cos(r.h) * sp * dt; if (Math.abs(r.x) > 15.5 || r.z > 12.5 || r.z < -12) { RABBITS.splice(i, 1); continue; } r.x = clamp(r.x, -16, 16); }
    if (r.state !== 'flee' && d2(r.x, r.z, DOG.x, DOG.z) < (DOG.spd > 3 ? 3.2 : 1.8)) fleeRabbit(r);
  }
}
function fleeRabbit(r) { if (r.state === 'flee') return; r.state = 'flee'; const ex = r.x < 0 ? -16 : 16; r.h = angTo(r.x, r.z, ex, r.z + rr(-2, 2)); pop(r.x, 0.6, r.z, 'SCRAM', 'cat'); S.help += 10; AU.sfx('squeak', r.x, r.z); if (LESSON.onRabbit) LESSON.onRabbit(); }
function drawRabbits() {
  for (const r of RABBITS) {
    const hy = r.state !== 'eat' ? Math.abs(Math.sin(r.hop)) * 0.12 : 0;
    pushXf(r.x, hy, r.z, r.h); put('sph', 0, 0.13, 0, 0, 0, 0, 0.22, 0.2, 0.3, C('#a39282')); sph(0, 0.2, 0.15, 0.08, C('#a39282')); sph(0, 0.14, -0.14, 0.05, C('#f4efe6'));
    for (const s of [-1, 1]) put('box', s * 0.03, 0.32, 0.12, 0, -0.2, s * 0.15, 0.03, 0.16, 0.05, C('#a39282')); sph(0, 0.2, 0.23, 0.015, C('#e88a9a')); popXf();
  }
}
function scareCritters(x, z, r) {
  for (const rb of RABBITS) if (d2(rb.x, rb.z, x, z) < r) fleeRabbit(rb);
  if (MOLE.on && MOLE.up > 0 && d2(MOLE.spots[MOLE.cur][0], MOLE.spots[MOLE.cur][1], x, z) < r) { MOLE.up = 0; MOLE.wait = rr(3, 5); pop(MOLE.spots[MOLE.cur][0], 0.5, MOLE.spots[MOLE.cur][1], 'ducked!', 'bad'); }
  if (GOAT.on && GOAT.state !== 'out' && d2(GOAT.x, GOAT.z, x, z) < r) goatScare(x, z);
}
// the mole: pops up at one of its molehills; dig at it while its head is up
const MOLE = { on: false, spots: [], cur: 0, up: 0, wait: 3, caught: 0, warn: 0, held: false, told: false };
const MOLE_UP = 4.0, MOLE_WARN = 2.0;
function moleReset(on) { Object.assign(MOLE, { on, spots: [], up: 0, wait: 3, caught: 0, warn: 0, held: false, told: false }); if (!on) return; for (const [x, z] of [[-6, 5], [-1, 3.5], [3, 6], [-9, 0], [1.5, -2], [-3, -6.5], [11, 0.5], [-10, 6.5]]) MOLE.spots.push([x, z]); }
function moleUpdate(dt) {
  if (!MOLE.on) return;
  if (MOLE.up > 0) { if (!MOLE.held) MOLE.up -= dt; if (MOLE.up <= 0) MOLE.wait = rr(2.5, 4); return; }
  // the molehill it's about to use rumbles first (dirt puffs, a squeak), so there's time to get there
  if (MOLE.warn > 0) { MOLE.warn -= dt; if (MOLE.warn <= 0) { MOLE.up = MOLE_UP; const [x, z] = MOLE.spots[MOLE.cur]; AU.sfx('squeak', x, z); if (!MOLE.told) { MOLE.told = true; narr('The mole is up! Get to it and DIG (PAWS) on the molehill before it ducks.'); } } return; }
  MOLE.wait -= dt;
  if (MOLE.wait <= 0) {
    // prefer a molehill within reach of Tucker (2.5–8 m away)
    const near = MOLE.spots.map((s, i) => [i, d2(s[0], s[1], DOG.x, DOG.z)]).filter(([i, d]) => i !== MOLE.cur && d > 2.5 && d < 8).map(([i]) => i);
    let n; if (near.length) n = near[Math.floor(rnd() * near.length)]; else do n = Math.floor(rnd() * MOLE.spots.length); while (n === MOLE.cur && MOLE.spots.length > 1);
    MOLE.cur = n; MOLE.warn = MOLE_WARN; AU.sfx('dig', MOLE.spots[n][0], MOLE.spots[n][1]);
  }
}
function moleNear(x, z) { if (MOLE.up <= 0) return null; const s = MOLE.spots[MOLE.cur]; return d2(s[0], s[1], x, z) < 1.3 ? s : null; }
function moleCaught(s) {
  MOLE.caught++; MOLE.up = 0; MOLE.wait = 4.5; S.help += 30; pop(s[0], 0.8, s[1], 'GOT HIM! (he left)', 'good'); AU.sfx('boing', s[0], s[1]);
  if (gailSees(16)) { hsay(GAIL, pick(['Good boy! Get him!', 'That\'s it, Tucker!', 'Yes! The mole!'])); GAIL.pat = clamp(GAIL.pat + 6, 0, 100); }
  if (LESSON.onMole) LESSON.onMole();
}
function drawMole() {
  if (!MOLE.on) return;
  for (let i = 0; i < MOLE.spots.length; i++) { const [x, z] = MOLE.spots[i]; put('sph', x, 0.0, z, 0, 0, 0, 0.6, 0.28, 0.6, C('#6b4a31')); }
  if (MOLE.warn > 0) { const [x, z] = MOLE.spots[MOLE.cur], j = Math.sin(CLOCK.t * 40) * 0.04; put('sph', x + j, 0.02, z, 0, 0, 0, 0.62, 0.3 + Math.abs(j), 0.62, C('#6b4a31')); for (let i = 0; i < 4; i++) { const ph = (CLOCK.t * 2.2 + i / 4) % 1, a = i * 1.7; sph(x + Math.sin(a) * 0.25 * ph, 0.15 + ph * 0.35, z + Math.cos(a) * 0.25 * ph, 0.05 * (1 - ph) + 0.02, C('#7a5638')); } }
  if (MOLE.up > 0) { const [x, z] = MOLE.spots[MOLE.cur], k = Math.min(1, (MOLE_UP - MOLE.up) * 5, MOLE.up * 5); sph(x, 0.08 + k * 0.1, z, 0.1, C('#3c3a40')); sph(x, 0.12 + k * 0.1, z + 0.08, 0.035, C('#e9a0a8')); for (const s of [-1, 1]) box(x + s * 0.09, 0.08 + k * 0.08, z + 0.05, 0.05, 0.02, 0.06, C('#e9a0a8')); }
}
// Pickles the goat (lesson 5): comes through the gap, eats what it likes best (the pumpkin), flees from barking, returns
const GOAT = { on: false, x: 20, z: 6.5, h: 0, state: 'out', t: 0, ph: 0, out: 0, target: null, chew: 0 };
const PUMPKIN = { on: false, hp: 1, x: 10.5, z: 8.5, bites: [] };
function goatReset(on) { Object.assign(GOAT, { on, x: 19, z: 6.5, h: -Math.PI / 2, state: 'out', t: 0, out: 0, wait: 12, chew: 0 }); }
function goatUpdate(dt) {
  const g = GOAT; if (!g.on) return; g.t += dt;
  let tx = g.x, tz = g.z, sp = 0;
  if (g.state === 'out') { g.wait -= dt; tx = 19; tz = 6.5; sp = 1; if (g.wait <= 0) { g.state = 'in'; narr('Pickles is through the gap. Pickles has opinions about pumpkins.'); AU.sfx('bleat', g.x, g.z); } }
  else if (g.state === 'in') { tx = 13.6; tz = 6.5; sp = 1.6; if (d2(g.x, g.z, tx, tz) < 0.5) { g.state = 'seek'; g.target = 'pumpkin'; } }
  else if (g.state === 'seek') { tx = PUMPKIN.x + 0.9; tz = PUMPKIN.z - 0.6; sp = 1.3; if (d2(g.x, g.z, tx, tz) < 0.5) { g.state = 'eat'; } }
  else if (g.state === 'eat') { g.h = angTo(g.x, g.z, PUMPKIN.x, PUMPKIN.z); g.chew += dt; PUMPKIN.hp = Math.max(0, PUMPKIN.hp - dt * 0.0065); if (g.chew > 1.2) { g.chew = 0; PUMPKIN.bites.push(rr(0, TAU)); AU.sfx('chomp', g.x, g.z); } }
  else if (g.state === 'flee') { tx = 17.5; tz = 6.5; sp = 3.2; if (g.x > 14.6) { g.state = 'out'; g.wait = 22; if (LESSON.onHerd) LESSON.onHerd(); pop(g.x, 1.2, g.z, 'HERDED', 'good'); } else if (g.t > 4 && d2(g.x, g.z, DOG.x, DOG.z) > 6) { g.state = 'seek'; } }
  else if (g.state === 'scatter') { sp = 2.6; tx = g.x + Math.sin(g.fh) * 3; tz = g.z + Math.cos(g.fh) * 3; if (g.t > 2) g.state = 'seek'; }
  if (sp > 0) {
    // to the gap through the right path: go to its yard-side mouth first
    if (g.state === 'flee' && g.x < 13.5 && d2(g.x, g.z, 13.6, 6.5) > 0.6) { tx = 13.6; tz = 6.5; }
    if (g.state === 'out' && g.x < 14.8) { tx = 16.5; tz = 6.5; }
    const a = angTo(g.x, g.z, tx, tz); g.h = angAppr(g.h, a, dt * 5);
    const p = { x: g.x + Math.sin(g.h) * sp * dt, z: g.z + Math.cos(g.h) * sp * dt };
    if (g.x < 14.4 || p.x < 14.4) collideCircle(p, 0.35, 0.3); g.x = p.x; g.z = p.z; g.ph += dt * sp * 4;
  }
}
function goatScare(x, z) {
  const g = GOAT; if (g.state === 'out' || g.state === 'flee') return;
  // herd toward the gap when Tucker is on the far side from it, otherwise scatter away from him
  const toGap = angTo(g.x, g.z, 15, 6.5), fromDog = angTo(x, z, g.x, g.z);
  if (Math.abs(angWrap(toGap - fromDog)) < 1.3) { g.state = 'flee'; g.t = 0; } else { g.state = 'scatter'; g.t = 0; g.fh = fromDog; }
  AU.sfx('bleat', g.x, g.z); pop(g.x, 1.2, g.z, 'MEHHH', 'bad');
}
function drawGoat() {
  const g = GOAT; if (!g.on) return; const mv = g.state !== 'eat' && g.state !== 'out' || g.state === 'out' && g.x < 18.8;
  pushXf(g.x, 0, g.z, g.h); put('sph', 0, 0.62, 0, 0, 0, 0, 0.42, 0.42, 0.85, C('#efe9df'));
  for (const [lx, lz, o] of [[0.13, 0.27, 0], [-0.13, 0.27, Math.PI], [0.13, -0.27, Math.PI], [-0.13, -0.27, 0]]) { const s = mv ? Math.sin(g.ph + o) * 0.3 : 0; limb(lx, 0.55, lz, lx, 0.04, lz + s * 0.25, 0.045, C('#d9d2c4')); sph(lx, 0.04, lz + s * 0.25, 0.045, C('#3a3330')); }
  const eat = g.state === 'eat', hy = eat ? 0.45 + Math.sin(CLOCK.t * 9) * 0.03 : 0.9;
  limb(0, 0.7, 0.32, 0, hy, 0.5, 0.1, C('#efe9df')); put('sph', 0, hy, 0.58, 0, eat ? 0.6 : -0.2, 0, 0.17, 0.17, 0.3, C('#efe9df'));
  cone(0, hy - 0.12, 0.64, 0.035, 0.12, C('#bdb3a2'), Math.PI); for (const s of [-1, 1]) { cone(s * 0.06, hy + 0.12, 0.5, 0.025, 0.16, C('#8f857a'), -0.6); put('box', s * 0.12, hy + 0.02, 0.5, 0, 0, s * 0.9, 0.03, 0.1, 0.06, C('#e3dbcc')); sph(s * 0.06, hy + 0.04, 0.68, 0.018, C('#2a2420')); }
  limb(0, 0.72, -0.4, 0, 0.88, -0.5, 0.035, C('#efe9df'));
  popXf();
}
function drawPumpkin() {
  if (!PUMPKIN.on) return; const p = PUMPKIN, s = 0.55 + 0.45 * p.hp;
  box(p.x, 0.06, p.z, 2, 0.12, 2, C('#b98858'), 0, [16, 0, 0, 0]);
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; put('sph', p.x + Math.sin(a) * 0.34 * s, 0.12 + 0.55 * s, p.z + Math.cos(a) * 0.34 * s, a, 0, 0, 0.75 * s, 1.0 * s, 0.75 * s, shade(COL.pumpkin, 0.92 + 0.08 * (i % 2))); }
  cyl(p.x, 0.12 + 1.1 * s, p.z, 0.07, 0.22, C('#6b7a2e'));
  for (const b of p.bites) put('sph', p.x + Math.sin(b) * 0.62 * s, 0.12 + 0.6 * s, p.z + Math.cos(b) * 0.62 * s, 0, 0, 0, 0.25, 0.25, 0.25, C('#f6d38a'));
  if (p.ribbon) { put('cyl', p.x + 0.3, 0.12 + 1.0 * s, p.z + 0.65 * s, 0, Math.PI / 2, 0, 0.3, 0.03, 0.3, C('#2c5fc7')); box(p.x + 0.3, 0.12 + 0.8 * s, p.z + 0.67 * s, 0.1, 0.3, 0.02, C('#2c5fc7')); }
}

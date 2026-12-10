// ---------- interactive props: bear-proof bins, beehives and the bee swarm, the angler's creel ----------
const BEES = { on: false, t: 0, x: 0, y: 0, z: 0, stingT: 1.5, swimT: 0, pts: [] };
for (let i = 0; i < 34; i++) BEES.pts.push({ a: Math.random() * TAU, b: Math.random() * TAU, r: 0.4 + Math.random() * 1.1, s: 2 + Math.random() * 4, h: Math.random() * 1.6 });

function binsStep(dt) {
  for (const b of SCENERY.bins) {
    b.lid = damp(b.lid, b.state === 'shut' ? 0 : 1, b.state === 'shut' ? 3 : 9, dt);
    b.shake = Math.max(0, (b.shake || 0) - dt);
    if (b.state === 'empty') { b.t -= dt; if (b.t <= 0 && Math.hypot(BR.x - b.x, BR.z - b.z) > 25) { b.state = 'shut'; b.rattles = 0; } }
  }
}
function binFumbler(b) { return HIKERS.find(h => h.role === 'fumbler' && SCENERY.bins[h.bin] === b && (h.state === 'walk' || h.state === 'toss')); }
// the bear works the bin: two good shoves and the lid pops, then it's a trash buffet
function binSwipe(b) {
  const f = binFumbler(b), say = (l, d = 2.4) => { if (f) { bubble(f, l, d); AUD.babble(f, l); } };
  if (b.state === 'shut') {
    b.rattles++; b.shake = 0.5; AUD.rattle(b.x, b.z, 1);
    if (b.rattles < 2) { say(pick(['Ha! Good luck, it’s bear-pr—', 'See? Even YOU can’t—', 'It’s bear-PROOF, buddy.'])); if (!f) toast('Rattle rattle…', 'It’s holding. For now.'); }
    else {
      b.state = 'open'; AUD.clang(b.x, b.z); splashBits(b.x, b.y + 1.0, b.z, 6);
      if (f) { journalDone('bin'); say(pick(['…oh, come ON.', 'It took you ONE try?!', 'It literally says BEAR-PROOF!', 'I’ve been here forty minutes!']), 2.8); f.lookT = 0; toast('Bear-proof?', 'Bear: 1 · Tourist: 0'); }
      else toast('So much for bear-proof', '');
    }
  } else if (b.state === 'open') {
    b.state = 'empty'; b.t = 70; BR.eatT = 1.8; feed(0.15); GAME.stats.snacks++; AUD.rustle(b.x, b.z); AUD.munch(0.2); AUD.munch(0.6);
    toast(pick(['Trash buffet!', 'Half a burrito!', 'Mmm, wrappers.']), '');
    if (f) say(pick(['That’s disgusting.', 'Are you… enjoying that?', 'This is my life now.']));
  }
}
function drawBins() {
  const M = new Float32Array(16);
  for (const b of SCENERY.bins) {
    if (Math.hypot(b.x - RND.cam[0], b.z - RND.cam[2]) > 120) continue;
    const sh = b.shake > 0 ? Math.sin(b.shake * 60) * 0.04 * b.shake : 0;
    m4basis(M, r3YPR(b.yaw + sh, 0, sh * 0.5), b.x, b.y, b.z, 1, 1, 1); glPush(MESH.bin, M);
    // lid hinged at the back top edge
    const lid = mm(M, mm(m4trans(0, 1.0, -0.32), m4rotX(-b.lid * 1.9 - (b.shake > 0 ? Math.abs(sh) * 2 : 0))));
    glPush(MESH.binLid, lid);
    if (b.state === 'open') glPush(MESH.trash, M);
  }
}

// ---------- beehives ----------
function hivesStep(dt) {
  for (const h of SCENERY.hives) {
    if (h.state === 'fall') {
      h.vy -= 18 * dt; h.hy += h.vy * dt;
      const g = groundH(h.x, h.z);
      if (h.y + h.hy <= g + 0.05) { h.hy = g + 0.05 - h.y; h.state = 'ground'; AUD.thud(0.5); dustPuff(h.x, g, h.z, 8); beesOn(h.x, g + 0.5, h.z); toast('BEES!', 'Eat fast, or find water'); }
    } else if (h.state === 'gone') { h.t -= dt; if (h.t <= 0 && Math.hypot(BR.x - h.x, BR.z - h.z) > 50) { h.state = 'hang'; h.hy = 0; } }
  }
  beesStep(dt);
}
function hiveTreeNear() {   // a hanging hive whose tree the bear is standing at
  for (const h of SCENERY.hives) if (h.state === 'hang' && Math.hypot(BR.x - h.tx, BR.z - h.tz) < 2.4) return h;
  return null;
}
function hiveShake(h) { h.state = 'fall'; h.vy = 0; h.shook = 0.6; AUD.rustle(h.x, h.z); AUD.buzzBurst(); for (let i = 0; i < 14 * QUAL.particles; i++) FX.push({ x: h.x + F1(-1.5, 1.5), y: h.y + F1(0, 2), z: h.z + F1(-1.5, 1.5), vx: F1(-0.5, 0.5), vy: F1(-0.5, 0), vz: F1(-0.5, 0.5), t: 0, life: F1(1.5, 2.5), s: F1(0.06, 0.1), k: 'leaf' }); }
function honeyEat(h) { h.state = 'gone'; h.t = 180; BR.eatT = 2.4; feed(0.35); journalDone('honey'); AUD.munch(); AUD.munch(0.4); AUD.munch(0.9); toast(BEES.on ? 'Worth it.' : 'Honey!', BEES.on ? '🍯 Ow. Ow. Worth it.' : '🍯'); }
function drawHives() {
  const M = new Float32Array(16);
  for (const h of SCENERY.hives) {
    if (h.state === 'gone' || Math.hypot(h.x - RND.cam[0], h.z - RND.cam[2]) > 110) continue;
    if (h.state === 'ground') { m4basis(M, r3Y(h.tx), h.x, h.y + h.hy, h.z, 1.2, 1.2, 1.2); glPush(MESH.honey, M); }
    else { const sw = h.state === 'hang' ? Math.sin(RND.time * 1.3 + h.x) * 0.04 : h.vy * 0.05; m4basis(M, r3YPR(Math.atan2(h.x - h.tx, h.z - h.tz), 0, sw), h.x, h.y + h.hy, h.z, h.s, h.s, h.s); glPush(MESH.hive, M); }
    // a few bees always buzz around a hive
    if (h.state === 'hang' && Math.hypot(h.x - RND.cam[0], h.z - RND.cam[2]) < 30) for (let i = 0; i < 6; i++) { const a = RND.time * (2 + i * 0.4) + i * 2; glPart(PART.alpha, h.x + Math.cos(a) * 0.5, h.y + 0.1 + Math.sin(a * 1.7) * 0.25, h.z + Math.sin(a) * 0.5, 0.035, 0.12, 0.09, 0.02, 1, 0, 2); }
  }
}
// ---------- the swarm: chases the bear until it jumps in the water or they get bored ----------
function beesOn(x, y, z) { BEES.on = true; BEES.t = 0; BEES.x = x; BEES.y = y; BEES.z = z; BEES.stingT = 1.2; BEES.swimT = 0; }
function beesStep(dt) {
  if (!BEES.on) return;
  BEES.t += dt;
  const ty = BR.y + (BR.swim ? 1.6 : 1.4), k = BR.swim ? 0.5 : 2.2;
  BEES.x = damp(BEES.x, BR.x, k, dt); BEES.y = damp(BEES.y, ty, k, dt); BEES.z = damp(BEES.z, BR.z, k, dt);
  const close = Math.hypot(BEES.x - BR.x, BEES.z - BR.z) < 2;
  if (close && !BR.swim) { BEES.stingT -= dt; if (BEES.stingT <= 0) { BEES.stingT = R1(1.1, 2.3); BR.flinchT = 0.35; AUD.sting(); if (grng() < 0.4) toast(pick(['OW!', 'Not the nose!', 'Ow ow ow!', 'Why the NOSE?']), ''); } }
  if (BR.swim) { BEES.swimT += dt; if (BEES.swimT > 1.4) { BEES.on = false; journalDone('bees'); toast('The bees gave up', '🐝 Water: works every time'); } }
  else BEES.swimT = Math.max(0, BEES.swimT - dt * 0.5);
  if (BEES.t > 32) { BEES.on = false; toast('The bees lost interest', ''); }
}
function drawBees() {
  if (!BEES.on) return;
  const t = RND.time, spread = BR.swim ? 2.2 : 1;
  for (const p of BEES.pts) {
    const a = p.a + t * p.s, b = p.b + t * p.s * 0.7, r = p.r * spread;
    glPart(PART.alpha, BEES.x + Math.cos(a) * r, BEES.y + p.h * 0.6 - 0.4 + Math.sin(b) * 0.4, BEES.z + Math.sin(a) * r, 0.065, 0.1, 0.07, 0.01, 1, 0, 2);
    if ((p.s * 10 | 0) % 3 === 0) glPart(PART.alpha, BEES.x + Math.cos(a) * r + 0.03, BEES.y + p.h * 0.6 - 0.4 + Math.sin(b) * 0.4, BEES.z + Math.sin(a) * r, 0.045, 0.95, 0.75, 0.1, 1, 0, 2);
  }
}

// ---------- angler's creel (left behind if he runs) ----------
function drawCreel() {
  const a = SCENERY.angler; if (!a) return;
  const M = new Float32Array(16), [ox, , oz] = r3apply(r3Y(a.yaw), 0.7, 0, -0.5);
  a.cx = a.x + ox; a.cz = a.z + oz; a.cy = groundH(a.cx, a.cz);
  m4basis(M, r3Y(a.yaw + 0.4), a.cx, a.cy, a.cz, 1, 1, 1); glPush(MESH.creel, M);
}
function drawSnacks() {
  const M = new Float32Array(16);
  for (const s of SNACKS) {
    if (s.mesh === 'pack') m4basis(M, r3YPR(s.yaw, 0, 1.3), s.x, s.y + 0.12, s.z, 1, 1, 1);
    else m4basis(M, r3Y(s.yaw), s.x, s.y, s.z, 1, 1, 1);
    glPush(MESH[s.mesh] || MESH.pack, M);
  }
}

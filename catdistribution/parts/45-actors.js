// ---------- visitors (lessons 13-16): looks, the dog model, the small human ----------
// Visitors live in VIS, not HUM: they use the same rig, plans, nav and perception as the staff, but the generic systems (fetching,
// retaliation, stimuli, the report card) only ever look at Marcus and Dana. Each lesson decides how its visitors react.
const VLOOKS = {
  junie: { name: 'Junie', nick: 'THE SMALL HUMAN', s: 0.6, wide: 1.0, head: 1.55, skin: C('#c98f6a'), hair: C('#2b1d16'), pig: true, voice: 340,
    day: { top: C('#e2607f'), pants: C('#f6c7d6'), shoe: C('#f0c040'), mat: 0 },
    lines: { carryGo: ['KITTY!', 'Come here, kitty!', 'I want to HOLD him!'], carry: ['I got him! I GOT him!', 'He is SO soft.', 'You are my BABY.'], carryDone: ['Bye kitty!', 'Okay. Gentle.'], sprayMiss: ['Kitty come BACK!'] } },
  greg: { name: 'Greg', nick: 'NOT A CAT PERSON', s: 1.0, wide: 1.02, skin: C('#f0c8a8'), hair: C('#b8925c'), short: true, voice: 140,
    day: { top: C('#7f93ab'), pants: C('#3b3f4a'), shoe: C('#2a2c33'), mat: 0 } },
  rose: { name: 'Rose', nick: 'GRANDMA', s: 0.93, wide: 0.98, skin: C('#e8c0a0'), hair: C('#d4d4dc'), bun: true, specs: true, voice: 250,
    day: { top: C('#8a5aa8'), pants: C('#3f3a4a'), shoe: C('#2a2c33'), mat: 0 } },
  lou: { name: 'Lou', nick: 'GRANDPA', s: 0.98, wide: 1.12, skin: C('#d7a882'), hair: C('#e6e6ea'), bald: true, specs: true, voice: 100,
    day: { top: C('#c9a36a'), pants: C('#5a4a3a'), shoe: C('#3a2c22'), mat: 0 } },
  priya: { name: 'Priya', nick: 'THE OWNER', s: 0.97, wide: 0.96, skin: C('#b5835e'), hair: C('#1a1412'), bun: true, voice: 225,
    day: { top: C('#3f8f8f'), pants: C('#2f3340'), shoe: C('#c9546a'), mat: 0 } },
  dog: { name: 'Waffles', nick: 'THE ALIBI', s: 1, wide: 1, bark: true, noDoors: true, voice: 0, draw: h => drawDog(h), headAt: h => dogHead(h),
    day: { top: C('#d9a24a'), pants: C('#d9a24a'), shoe: C('#d9a24a'), mat: 0 } }
};
let VIS_ID = 2;
function addVisitor(key, o) {
  const v = makeHuman(0); v.id = VIS_ID++; v.look = VLOOKS[key]; v.name = v.look.name; v.key = key; v.kind = key === 'dog' ? 'dog' : key === 'junie' ? 'child' : 'guest';
  v.pers = { annoy: 1, push: 1, sleepK: 1, cute: 1 }; v.meter = 100; v.mood = 'happy';
  VIS.push(v); placeHuman(v, o || { x: hk(2.9), z: hk(3.6) }); return v;
}

// ---- the dog: a golden retriever built from round parts ----
const DOGC = { coat: C('#d9a24a'), dark: C('#b9822f'), light: C('#f0c98a'), nose: C('#1e1a18'), tongue: C('#e8737f') };
function dogHead(h) { const s = h.mood === 'sleep' ? 0.3 : 0.78; return [h.x + Math.sin(h.h) * 0.5, h.y + s, h.z + Math.cos(h.h) * 0.5]; }
function drawDog(h) {
  const t = G.time, mov = h.moving ? 1 : 0, ph = h.walkPh * 1.4, sleep = h.mood === 'sleep', sad = h.mood === 'sad', bow = h.mood === 'bow';
  const wagK = sad ? 0.1 : sleep ? 0.05 : h.mood === 'excited' || bow ? 1.6 : 0.8, wag = Math.sin(t * (sad ? 2 : 14)) * 0.55 * wagK;
  const by = sleep ? 0.2 : 0.46 + Math.abs(Math.sin(ph)) * 0.02 * mov, pitch = bow ? 0.28 : 0;
  pushXf(h.x, h.y, h.z, h.h, 0, 0, 1);
  // legs
  if (!sleep) for (let i = 0; i < 4; i++) {
    const front = i < 2, sd = i % 2 ? 1 : -1, z0 = front ? 0.24 : -0.24, sw = Math.sin(ph + (front ? 0 : Math.PI) + (sd > 0 ? 0 : Math.PI)) * 0.13 * mov;
    const hy = by - 0.06 - (front && bow ? 0.18 : 0), fy = 0.04 + Math.max(0, Math.cos(ph + i)) * 0.05 * mov;
    limb(sd * 0.11, hy, z0, sd * 0.11, fy, z0 + sw + (front && bow ? 0.12 : 0), 0.055, DOGC.coat); put('sph', sd * 0.11, fy - 0.01, z0 + sw + 0.03 + (front && bow ? 0.12 : 0), 0, 0, 0, 0.12, 0.07, 0.14, DOGC.light);
  } else for (const [x, z] of [[-0.14, 0.38], [0.14, 0.38], [-0.16, -0.2], [0.16, -0.2]]) put('sph', x, 0.07, z, 0, 0, 0, 0.12, 0.09, 0.2, DOGC.coat);
  // body
  pushXf(0, by, 0, 0, pitch, sleep ? 0.12 : 0, 1);
  put('sph', 0, 0, 0, 0, 0, 0, 0.34, 0.32, 0.72, DOGC.coat); put('sph', 0, -0.06, 0.24, 0, 0, 0, 0.27, 0.26, 0.3, DOGC.light);
  put('sph', 0, 0.04, -0.06, 0, 0, 0, 0.3, 0.25, 0.5, DOGC.dark);
  // tail: a plume
  { let x = 0, y = 0.05, z = -0.34, el = sad ? -0.9 : sleep ? -1.2 : 0.35, yaw = 0;
    for (let i = 0; i < 5; i++) { yaw = wag * (0.4 + i * 0.2); const L = 0.08, nx = x + Math.sin(yaw) * L, ny = y + Math.sin(el - i * 0.15) * L, nz = z - Math.cos(yaw) * Math.cos(el) * L; limb(x, y, z, nx, ny, nz, 0.05 - i * 0.006, i > 2 ? DOGC.light : DOGC.coat); x = nx; y = ny; z = nz; } }
  // head
  const hp = sleep ? -0.15 : sad ? 0.35 : bow ? 0.1 : -0.12 + Math.sin(t * 2) * 0.03;
  pushXf(0, sleep ? 0.0 : 0.22, sleep ? 0.46 : 0.42, h.headYaw * 0.5, hp, sleep ? 0.3 : 0, 1);
  put('sph', 0, 0, 0, 0, 0, 0, 0.3, 0.28, 0.3, DOGC.coat);
  put('sph', 0, -0.05, 0.17, 0, 0, 0, 0.17, 0.13, 0.22, DOGC.light); put('sph', 0, -0.01, 0.28, 0, 0, 0, 0.07, 0.05, 0.05, DOGC.nose);
  for (const sd of [-1, 1]) {
    put('sph', sd * 0.13, -0.02 - (sad ? 0.04 : 0), 0.0, 0, 0, sd * (sad ? 0.15 : 0.35), 0.08, 0.22, 0.14, DOGC.dark);   // floppy ears
    if (sleep) put('box', sd * 0.065, 0.05, 0.13, 0, 0, 0, 0.05, 0.008, 0.01, C('#2a1e18'));
    else { put('sph', sd * 0.065, 0.05, 0.13, 0, 0, 0, 0.05, 0.055, 0.03, C('#2a1e18')); put('sph', sd * 0.065 + 0.012, 0.064, 0.145, 0, 0, 0, 0.016, 0.016, 0.008, C('#ffffff', 0.8)); }
    if (sad) put('box', sd * 0.07, 0.1, 0.13, 0, 0, sd * 0.4, 0.06, 0.01, 0.01, C('#7a5a2a'));   // worried brows
  }
  if (!sleep && !sad) put('sph', 0, -0.12, 0.22, 0.3, 0, 0, 0.06, 0.02, 0.09, DOGC.tongue);   // happy tongue
  popXf(); popXf(); popXf();
}

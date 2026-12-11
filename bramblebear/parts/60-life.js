// ---------- living things: people, salmon in the water, effects ----------
// Every person has a role: 'hiker' walks the trails, 'fumbler' battles a bear-proof bin, 'picnic' sits at a table,
// 'angler' fishes the river. Alert / flee / leave / gone are shared; everything else is the role's own little play.
const HIKERS = [], FISH = [], SNACKS = [], GROUPS = [];
const SHIRTS = [0xa2402c, 0x3a628a, 0xc0943a, 0x4a744e, 0x70486a, 0xb86430, 0x2c7274, 0x843640, 0xd2cec2], PANTS = [0x49535d, 0x665a42, 0x323335, 0x746850, 0x2b364a, 0x948668];
const SKINS = [0xe0b496, 0xcc9c7c, 0xb07c58, 0x8a5a3c, 0x5e3a26], HAIRS = [0x2a1a12, 0x5a3a1a, 0xc8a050, 0x8a2a10, 0x1a1a1a, 0xb0b0b0, 0xe0d0a0];
const YELLS = ['BEAR!', 'Run!!', 'AAAH!', 'Not again!', 'Every hiker for themselves!', 'Nope nope nope', 'Mom!!', 'My sandwich!', 'Play dead! No, RUN!', 'It’s HUGE!', 'I’m too young!'];
const PHOTO = ['Ooh, a bear!', 'Hold still, buddy…', 'Get its good side!', 'Nobody move.', 'Is it smiling?', 'He’s so fluffy!', 'For the group chat…'];
const SELFIE = ['Bear selfie! Don’t move…', 'Me and the bear!', 'Gotta get it in the shot…', 'Say "nature"!'];
const HEYBEAR = ['Hey bear! HEY BEAR!', '*clap clap* Hey bear!', 'Hey bear! We’re hiking here!', 'Making noise for bears!'];
const FUMBLE = ['How does this OPEN?', 'Push… then lift?', 'There’s a button? WHERE?', 'Who designed this?!', 'I have a PhD.', 'Maybe if I hold it like… no.', 'Slide? It says slide.', 'It’s mocking me.', 'OK. Deep breaths.', 'I just want to throw this away.'];
const CHAT = ['Pass the potato salad.', 'This is the life.', 'Did you pack the napkins?', 'Kevin, put the phone away.', 'Nature is so peaceful.', 'Who made this pie?', 'Bears can smell food for miles, you know.', 'Relax, they’re scared of us.', 'Is it just me or is it quiet?', 'Best picnic spot in the park.', 'More lemonade?', 'I love the outdoors.'];

function trailPoint(t, s) {
  s = t.closed ? ((s % t.total) + t.total) % t.total : clamp(s, 0, t.total);
  let lo = 0, hi = t.len.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (t.len[m] <= s) lo = m; else hi = m; }
  const a = t.path[lo], b = t.path[hi], u = (s - t.len[lo]) / ((t.len[hi] - t.len[lo]) || 1);
  return [lerp(a[0], b[0], u), lerp(a[1], b[1], u), Math.atan2(b[0] - a[0], b[1] - a[1])];
}
function hikerColors(h) {
  h.shirt = hexLin(pick(SHIRTS)); h.pant = hexLin(pick(PANTS)); h.hat = hexLin(pick([0xa8905c, 0x2e4a34, 0x943826, 0x34363a, 0xc6bea8, 0xb89a34]));
  h.pack = hexLin(pick([0x2a5274, 0x84382a, 0x405a2c, 0xa87422, 0x48365c])); h.hasPack = grng() < 0.75; h.hasHat = grng() < 0.6;
  h.skin = hexLin(pick(SKINS)); h.hair = hexLin(pick(HAIRS)); h.shades = grng() < 0.3; h.fanny = grng() < 0.25; h.camera = grng() < 0.35;
  h.scale = R1(0.86, 1.08); h.voice = R1(0.8, 1.35) / h.scale; h.look = 0; h.lookT = 0; h.selfie = false;
}
function newPerson(role) { const h = { role, phase: R1(0, TAU), speed: R1(1.15, 1.5), yaw: 0, y: 0, bub: null, photoT: 0, flash: 0, t: 0, state: 'walk', vx: 0, vz: 0, dropT: 0, saw: false, off: 0 }; hikerColors(h); return h; }
function hikerPlace(h, farFrom) {
  const keys = Object.keys(TRAILS);
  for (let tries = 0; tries < 40; tries++) {
    const k = pick(keys), t = TRAILS[k], s = R1(0, t.total), [x, z] = trailPoint(t, s);
    if (farFrom && Math.hypot(x - farFrom[0], z - farFrom[1]) < 60) continue;
    Object.assign(h, { trail: k, s, dir: grng() < 0.5 ? 1 : -1, x, z, state: 'walk', t: 0, off: R1(-0.5, 0.5), vx: 0, vz: 0, dropT: 0, saw: false, selfie: false });
    return;
  }
}
function spawnHikers(n) {
  for (const h of HIKERS) if (h.bub) h.bub.el.remove();
  HIKERS.length = 0; GROUPS.length = 0;
  for (let i = 0; i < n; i++) { const h = newPerson('hiker'); hikerPlace(h, [BR.x, BR.z]); HIKERS.push(h); }
  // a tourist losing a battle with a bin, at the picnic area and below the falls
  for (const bi of [0, 1]) { const h = newPerson('fumbler'); h.bin = bi; fumblerPlace(h); HIKERS.push(h); }
  // picnics at two of the three tables (the third holds an unattended basket)
  for (const ti of [0, 2]) { const g = { table: ti, sus: 0, asked: 0, alarm: false, stolenT: -1, members: [], chatT: R1(1, 4), away: 0 }; GROUPS.push(g); groupSeat(g); }
  if (SCENERY.angler) { const h = newPerson('angler'); anglerPlace(h); HIKERS.push(h); }
}
function scareAll(x, z, r, roar) { for (const h of HIKERS) if (h.state !== 'gone' && h.state !== 'flee' && Math.hypot(h.x - x, h.z - z) < r) hikerScare(h, roar); }
function hikerScare(h, roar) {
  if (h.state === 'flee' || h.state === 'alert' || h.state === 'gone') return;
  h.state = 'alert'; h.t = roar ? 0.25 : 0.5; h.selfie = false;
  bubble(h, pick(YELLS), 1.8); AUD.yelp(h.x, h.z, h.voice);
  if (h.role === 'picnic') { const g = GROUPS[h.group]; if (g && !g.alarm) groupAlarm(g); }
}
function faceBear(h, k, dt) { h.yaw = damp(h.yaw, h.yaw + wrapA(Math.atan2(BR.x - h.x, BR.z - h.z) - h.yaw), k, dt); }
// what a calm onlooker says, depending on what the bear is up to
function reactLine() {
  if (BEES.on) return pick(['Is that bear being chased by BEES?', 'Run, bear, run!', 'Bees! He found the bees!']);
  if (BR.scratchT > 0) return pick(['Is he… dancing?', 'Get the video!', 'Little to the left, buddy.', 'Same, bear. Same.']);
  if (BR.carry === 'basket') return pick(['Is that a picnic basket?!', 'Somebody’s lunch is gone.', 'He looks so proud.']);
  if (BR.swim) return pick(['Do bears… swim?!', 'Look at him paddle!', 'Bear in the water!']);
  if (BR.eatT > 0 || BR.carry === 'fish') return pick(['He’s eating!', 'Look at him chew.', 'Nom nom nom.']);
  return pick(PHOTO);
}
function hikerStep(h, dt) {
  const dB = Math.hypot(BR.x - h.x, BR.z - h.z);
  h.phase += dt * (h.state === 'flee' ? 11 : (h.state === 'walk' && h.role === 'hiker') || h.state === 'leave' ? 5.2 * h.speed / 1.3 * (h.tiptoe ? 0.5 : 1) : h.state === 'backoff' ? 3 : 0);
  if (h.flash > 0) h.flash -= dt;
  h.look = damp(h.look, h.lookT || 0, 5, dt);
  if (h.state === 'alert') {
    faceBear(h, 12, dt); h.t -= dt;
    if (h.t <= 0) {
      h.state = 'flee'; h.t = 0; h.dropT = h.hasPack && h.role === 'hiker' && grng() < 0.55 ? R1(0.6, 1.6) : -1;
      GAME.stats.scared++; journalCount('scare', GAME.stats.scared);
    }
  } else if (h.state === 'flee') {
    h.t += dt;
    // run directly away from the bear, sliding around trees, water and steep ground
    let a = Math.atan2(h.x - BR.x, h.z - BR.z);
    for (const da of [0, 0.5, -0.5, 1.0, -1.0, 1.6, -1.6, 2.4, -2.4]) {
      const aa = a + da, nx = h.x + Math.sin(aa) * 3, nz = h.z + Math.cos(aa) * 3;
      const wet = waterH(nx, nz) > groundH(nx, nz) + 0.3, steep = Math.abs(groundH(nx, nz) - groundH(h.x, h.z)) > 3.3;
      if (!wet && !steep && Math.abs(nx) < W.HALF - 12 && Math.abs(nz) < W.HALF - 12) { a = aa; break; }
    }
    h.yaw = damp(h.yaw, h.yaw + wrapA(a - h.yaw), 9, dt);
    const sp = 5.4 * h.scale;
    h.x += Math.sin(h.yaw) * sp * dt; h.z += Math.cos(h.yaw) * sp * dt;
    const p = [h.x, 0, h.z]; colPush(p, 0.3); h.x = p[0]; h.z = p[2];
    if (h.dropT > 0) { h.dropT -= dt; if (h.dropT <= 0) { h.hasPack = false; SNACKS.push({ x: h.x, z: h.z, y: groundH(h.x, h.z), yaw: h.yaw, t: 0, mesh: 'pack', feed: 0.14 }); if (SNACKS.length > 12) SNACKS.shift(); } }
    if (h.t > 3 && grng() < dt * 0.4 && !h.bub) bubble(h, pick(['Keep running!', 'Is it still there?', 'I left my lunch!', 'Bear!!', 'Don’t look back!']), 1.4);
    if ((dB > 48 && h.t > 4) || h.t > 14) { h.state = 'gone'; h.t = R1(8, 16); }
  } else if (h.state === 'leave' || h.state === 'backoff') {
    // backoff: shuffle backwards, hands up; leave: walk calmly away
    h.t -= dt; const back = h.state === 'backoff' ? -1 : 1, sp = back < 0 ? 0.7 : 1.3;
    if (back < 0) faceBear(h, 4, dt);
    h.x += Math.sin(h.yaw) * sp * back * dt; h.z += Math.cos(h.yaw) * sp * back * dt;
    const p = [h.x, 0, h.z]; colPush(p, 0.3); h.x = p[0]; h.z = p[2];
    if (dB < 3 && BR.speed > 3) hikerScare(h, false);
    if (h.t <= 0) { if (h.state === 'backoff') { h.state = 'leave'; h.t = 7; h.yaw += Math.PI; if (h.after) { bubble(h, h.after, 2.2); AUD.babble(h, h.after); h.after = null; } } else { h.state = 'gone'; h.t = R1(20, 40); } }
  } else if (h.state === 'gone') {
    h.t -= dt;
    if (h.t <= 0) respawnPerson(h);
  } else ROLE[h.role](h, dt, dB);
  h.y = groundH(h.x, h.z);
  const wh = waterH(h.x, h.z); if (wh > h.y) h.y = Math.max(h.y, wh - 0.5);
}
function respawnPerson(h) {
  if (h.role === 'hiker') { hikerColors(h); hikerPlace(h, [BR.x, BR.z]); }
  else if (h.role === 'fumbler') { const b = SCENERY.bins[h.bin]; if (Math.hypot(BR.x - b.x, BR.z - b.z) < 35 || b.state !== 'shut') { h.t = 5; return; } hikerColors(h); fumblerPlace(h); }
  else if (h.role === 'angler') { const a = SCENERY.angler; if (Math.hypot(BR.x - a.x, BR.z - a.z) < 35) { h.t = 5; return; } hikerColors(h); anglerPlace(h); }
  else if (h.role === 'picnic') { h.t = 1e9; const g = GROUPS[h.group]; if (g && g.members.every(m => m.state === 'gone')) g.away = 1; }
}
const ROLE = {
  hiker(h, dt, dB) {
    const t = TRAILS[h.trail];
    const calm = BR.speed < 4.5 && BR.roarT <= 0;
    h.tiptoe = BR.sleep && dB < 22;
    if (h.state === 'walk' || h.state === 'photo') {
      if (h.selfie && h.state === 'photo') { if (dB < 1.8 || (dB < 7 && BR.speed > 5)) hikerScare(h, false); }   // back turned: only hears a charge
      else if (h.tiptoe) { if (dB < 3.5) hikerScare(h, false); else if (!h.saw) { h.saw = true; bubble(h, pick(['Shhh… it’s sleeping.', 'Tiptoe. TIPTOE.', 'Aww, he’s napping.']), 2.4); AUD.babble(h, 'shh'); } }
      else if ((dB < 13 && !calm) || dB < 5.5) hikerScare(h, false);
      else if (h.state === 'walk' && dB < 24 && calm && !h.saw && !BEES.on) {
        h.saw = true; h.state = 'photo'; h.selfie = !BR.swim && grng() < 0.45;
        h.t = h.selfie ? R1(5.5, 7) : R1(2.8, 4); const line = h.selfie ? pick(SELFIE) : reactLine(); bubble(h, line, 2.2); AUD.babble(h, line);
      } else if (h.state === 'walk' && dB < 24 && BEES.on && !h.saw) { h.saw = true; bubble(h, reactLine(), 2); hikerScare(h, false); }
      else if (h.state === 'walk' && dB > 26 && dB < 50 && grng() < dt * 0.05 && GAME.t - (GAME.heyT || -99) > 14) { GAME.heyT = GAME.t; const l = pick(HEYBEAR); bubble(h, l, 2.2); AUD.babble(h, l); }
    }
    if (h.state === 'photo') {
      // a selfie means turning your back on the bear and holding the phone up
      const want = Math.atan2(BR.x - h.x, BR.z - h.z) + (h.selfie ? Math.PI : 0);
      h.yaw = damp(h.yaw, h.yaw + wrapA(want - h.yaw), 6, dt);
      h.t -= dt;
      if (h.t < 1.2 && h.photoT === 0) {
        h.photoT = 1; h.flash = 0.18; AUD.click(h.x, h.z);
        if (dB < 26) { journalDone('photo'); GAME.stats.photos++; }
        if (h.selfie && dB < 6.5) {   // the bear made it into the selfie
          journalDone('photobomb'); toast('Photobomb!', '📸 They have no idea'); bubble(h, 'Perfect! Let me just che—', 1.4); AUD.babble(h, 'perfect let me check');
          h.bombT = 1.5;
        } else if (h.selfie) { const l = pick(['#nature #bearsighting', 'So many likes.', 'Posting this.']); bubble(h, l, 1.8); AUD.babble(h, l); }
      }
      if (h.bombT > 0) { h.bombT -= dt; if (h.bombT <= 0) { h.bombT = 0; h.selfie = false; bubble(h, '…wait.', 0.9); hikerScare(h, false); h.t = 0.7; return; } }
      if (h.t <= 0 && !(h.bombT > 0)) { h.state = 'walk'; h.photoT = 0; h.selfie = false; }
    } else if (h.state === 'walk') {
      h.s += h.dir * h.speed * dt * (h.tiptoe ? 0.45 : 1);
      if (!t.closed && (h.s <= 0 || h.s >= t.total)) { h.dir *= -1; h.s = clamp(h.s, 0, t.total); }
      const [x, z, a] = trailPoint(t, h.s), sx = Math.cos(a) * h.off, sz = -Math.sin(a) * h.off;
      h.x = x + sx; h.z = z + sz; h.yaw = damp(h.yaw, h.yaw + wrapA(a + (h.dir < 0 ? Math.PI : 0) - h.yaw), 5, dt);
      if (grng() < dt * 0.01) h.saw = false;   // forget the bear after a while
    }
  },
  // ---------- the bin fumbler ----------
  fumbler(h, dt, dB) {
    const b = SCENERY.bins[h.bin];
    if (h.state === 'walk') {   // working the latch
      const want = b.yaw + Math.PI; h.yaw = damp(h.yaw, h.yaw + wrapA(want - h.yaw), 6, dt);
      h.t -= dt;
      if (dB < 7) {
        if (!h.noticed) { h.noticed = true; const l = pick(['…', 'Uh. Hi.', 'Nice bear. Good bear.', 'Don’t mind me.']); bubble(h, l, 2); AUD.babble(h, l); h.t = 3; }
        h.lookT = wrapA(Math.atan2(BR.x - h.x, BR.z - h.z) - h.yaw); h.lookT = clamp(h.lookT, -1.3, 1.3);
        if (dB < 3.2 && BR.speed > 4) hikerScare(h, false);
      } else { h.noticed = false; h.lookT = 0; }
      if (h.t <= 0 && dB < 60) { h.t = R1(3.2, 4.6); if (!h.noticed) { const l = pick(FUMBLE); bubble(h, l, 2.4); AUD.babble(h, l); AUD.rattle(b.x, b.z, 0.35); b.shake = 0.3; } }
      // after the bear has opened it and wandered off, sheepishly use it
      if (b.state !== 'shut' && dB > 6 && h.hasBag) { h.state = 'toss'; h.t = 1.2; }
    } else if (h.state === 'toss') {
      h.t -= dt; if (h.t <= 0) { h.hasBag = false; if (b.state === 'empty') b.state = 'open'; AUD.rustle(b.x, b.z); const l = '…thanks, I guess.'; bubble(h, l, 2.4); AUD.babble(h, l); h.state = 'leave'; h.t = 7; h.yaw = b.yaw; h.lookT = 0; }
    }
  },
  // ---------- picnickers: seated, chatting, slowly growing suspicious ----------
  picnic(h, dt, dB) { h.lookT = h.lookT || 0; },
  // ---------- the angler ----------
  angler(h, dt, dB) {
    const a = SCENERY.angler;
    h.yaw = damp(h.yaw, h.yaw + wrapA(a.yaw - h.yaw), 4, dt);
    h.t -= dt;
    if (dB < 8 && !h.warned) { h.warned = true; const l = pick(['Easy, buddy…', 'Shoo! Go catch your own!', 'These are MY fish.', 'Nice bear… stay over there.']); bubble(h, l, 2.2); AUD.babble(h, l); }
    if (dB > 14) h.warned = false;
    h.lookT = dB < 10 ? clamp(wrapA(Math.atan2(BR.x - h.x, BR.z - h.z) - h.yaw), -1.4, 1.4) : 0;
    if (h.fs === 'cast' && h.t <= 0) { h.fs = 'wait'; h.t = R1(6, 11); AUD.plop(a.bobX, a.bobZ); addRipple(a.bobX, a.bobZ, 0.5); }
    else if (h.fs === 'wait' && h.t <= 0) { h.fs = 'bite'; h.t = 1.1; bigSplash(a.bobX, RIVER.s[a.ri], a.bobZ, 0.35); AUD.splash(a.bobX, a.bobZ, 0.35); const l = pick(['Fish on!', 'Whoa whoa whoa!', 'Got one!']); bubble(h, l, 1.5); AUD.babble(h, l); }
    else if (h.fs === 'bite' && h.t <= 0) { h.fs = 'reel'; h.t = 1.6; AUD.reel(h.x, h.z); }
    else if (h.fs === 'reel' && h.t <= 0) { h.fs = 'show'; h.t = 4.2; h.fishOn = true; const l = pick(['Look at this beauty!', 'Dinner!', 'Biggest one all week!']); bubble(h, l, 2); AUD.babble(h, l); }
    else if (h.fs === 'show' && h.t <= 0) { h.fs = 'cast'; h.t = 1.4; h.fishOn = false; a.creel = Math.min(6, (a.creel || 0) + 1); }
    else if (h.fs === 'robbed' && h.t <= 0) { h.fs = 'cast'; h.t = 2; const l = pick(['…I’m telling the ranger.', 'Fine. FINE.', 'Unbelievable.']); bubble(h, l, 2.4); AUD.babble(h, l); }
  }
};
function fumblerPlace(h) {
  const b = SCENERY.bins[h.bin], [ox, , oz] = r3apply(r3Y(b.yaw), 0, 0, 0.85);
  Object.assign(h, { x: b.x + ox, z: b.z + oz, yaw: b.yaw + Math.PI, state: 'walk', t: R1(0.5, 2), hasBag: true, noticed: false, lookT: 0, hasPack: false });
}
function anglerPlace(h) {
  const a = SCENERY.angler; Object.assign(h, { x: a.x, z: a.z, yaw: a.yaw, state: 'walk', fs: 'cast', t: 1, fishOn: false, hasPack: false, hasHat: true, warned: false });
  h.hat = hexLin(0x66744a); h.shirt = hexLin(0x727e58); h.sleeves = true;
}
// fish dangling from the angler's line (world position), when there is one
function anglerFishPos(h) {
  const tip = anglerRodTip(h); return [tip[0], tip[1] - 0.75, tip[2]];
}
function anglerRodTip(h) {
  const a = SCENERY.angler, up = h.fs === 'bite' ? 0.35 : h.fs === 'reel' ? 1.05 : h.fs === 'show' ? 1.2 : 0.62, len = 2.6;
  const fx = Math.sin(h.yaw), fz = Math.cos(h.yaw), bx = h.x + fx * 0.35, by = h.y + 1.1 * h.scale, bz = h.z + fz * 0.35;
  return [bx + fx * Math.cos(up) * len, by + Math.sin(up) * len, bz + fz * Math.cos(up) * len, bx, by, bz];
}

// ---------- picnic groups ----------
function groupSeat(g) {
  const T = SCENERY.tables[g.table], B = r3Y(T.yaw);
  for (const m of g.members) { const i = HIKERS.indexOf(m); if (m.bub) m.bub.el.remove(); if (i >= 0) HIKERS.splice(i, 1); }
  g.members = []; g.sus = 0; g.asked = 0; g.alarm = false; g.stolenT = -1; g.away = 0; g.spread = false;
  const seats = [[-0.45, 0.68, Math.PI], [0.5, 0.68, Math.PI], [0.1, -0.68, 0]].slice(0, grng() < 0.5 ? 2 : 3);
  for (const [sx, sz, sy] of seats) {
    const h = newPerson('picnic'); h.group = GROUPS.indexOf(g); h.hasPack = false;
    const [ox, , oz] = r3apply(B, sx, 0, sz); Object.assign(h, { x: T.x + ox, z: T.z + oz, yaw: T.yaw + sy, seatYaw: T.yaw + sy, state: 'sit', t: 0 });
    g.members.push(h); HIKERS.push(h);
  }
  const k = SCENERY.baskets.find(k => k.table === g.table); if (k) k.full = true;
}
function groupAlarm(g) {
  if (g.alarm) return; g.alarm = true;
  for (const m of g.members) if (m.state === 'sit') { m.state = 'alert'; m.t = R1(0.2, 0.6); if (!m.bub || grng() < 0.5) bubble(m, pick(['BEAR!', 'The PIE!', 'Leave it! Just leave it!', 'Not the potato salad!']), 1.8); AUD.yelp(m.x, m.z, m.voice); }
  // they leave the whole spread behind
  const T = SCENERY.tables[g.table], B = r3Y(T.yaw);
  if (!g.spread) {
    g.spread = true;
    for (const [mx, mz, mesh, f] of [[-0.45, 0.1, 'pie', 0.12], [0.55, -0.12, 'melon', 0.1]]) { const [ox, , oz] = r3apply(B, mx, 0, mz); SNACKS.push({ x: T.x + ox, z: T.z + oz, y: T.y + 0.8, yaw: T.yaw, t: 0, mesh, feed: f, onTable: true }); }
    toast('They left the whole spread!', '🥧 Help yourself');
  }
}
function groupsStep(dt) {
  for (const g of GROUPS) {
    const T = SCENERY.tables[g.table], dT = Math.hypot(BR.x - T.x, BR.z - T.z);
    if (g.away) { if (dT > 45 && !SNACKS.some(s => s.onTable && Math.hypot(s.x - T.x, s.z - T.z) < 2)) { g.away += dt; if (g.away > 25) groupSeat(g); } continue; }
    const seated = g.members.filter(m => m.state === 'sit');
    if (!seated.length) { if (g.members.every(m => m.state === 'gone')) g.away = 1; continue; }
    // chatter
    g.chatT -= dt;
    if (g.chatT <= 0 && !g.alarm) { g.chatT = R1(3.5, 6); if (dT < 60 && g.sus < 0.4 && g.stolenT < 0) { const m = pick(seated), l = pick(CHAT); bubble(m, l, 2.6); AUD.babble(m, l); } }
    // the basket thief: they notice a little later
    if (g.stolenT >= 0) {
      g.stolenT += dt;
      if (g.asked === 0 && g.stolenT > 2.2) { g.asked = 1; const m = seated[0], l = pick(['Honey, have you seen the basket?', 'Wait. Where’s the basket?', 'Who moved the basket?']); bubble(m, l, 2.4); AUD.babble(m, l); }
      if (g.asked === 1 && g.stolenT > 4.6) {
        g.asked = 2; const m = seated[seated.length - 1];
        if (dT < 30) { bubble(m, '…THE BEAR HAS OUR BASKET!', 2); AUD.yelp(m.x, m.z, m.voice); groupAlarm(g); }
        else { const l = 'It’s gone. It’s just… gone.'; bubble(m, l, 2.6); AUD.babble(m, l); for (const q of seated) { q.state = 'leave'; q.t = 8; q.yaw = q.seatYaw + Math.PI; } }
      }
      continue;
    }
    // suspicion: they see what's in front of them, and hear a bear that runs close
    let rate = 0;
    for (const m of seated) {
      const dx = BR.x - m.x, dz = BR.z - m.z, d = Math.hypot(dx, dz); if (d > 14) continue;
      const fy = m.seatYaw + m.look, dot = (Math.sin(fy) * dx + Math.cos(fy) * dz) / (d || 1);
      if (dot > 0.25) rate += (BR.run ? 1.8 : BR.speed > 0.4 ? 0.55 : 0.25) * (1.4 - d / 14) * (BR.carry === 'basket' ? 6 : 1);
      if (d < 3.6) rate += BR.run ? 1.5 : BR.speed > 2 ? 0.18 : 0.04;
    }
    if (BR.roarT > 0 && dT < 26) rate += 10;
    g.sus = clamp(g.sus + (rate - 0.1) * dt, 0, 1);
    if (g.sus > 0.42 && g.asked === 0) {
      g.asked = -1; const m = seated.reduce((a, b) => Math.hypot(a.x - BR.x, a.z - BR.z) < Math.hypot(b.x - BR.x, b.z - BR.z) ? a : b);
      const l = pick(['Did you hear something?', 'What was that?', 'Hmm?', 'Something’s watching us.']); bubble(m, l, 2.2); AUD.babble(m, l);
      m.lookT = clamp(wrapA(Math.atan2(BR.x - m.x, BR.z - m.z) - m.seatYaw), -1.5, 1.5);
      setTimeout(() => { m.lookT = 0; }, 2200);
    }
    if (g.sus < 0.2 && g.asked === -1) g.asked = 0;
    if (g.sus >= 1) { for (const m of seated) faceBear(m, 50, 1); groupAlarm(g); }
  }
}
function groupNear() {   // the seated picnic the bear is creeping up on, if any
  let best = null, bd = 13;
  for (const g of GROUPS) { if (g.away || g.alarm || g.stolenT >= 0 || !g.members.some(m => m.state === 'sit')) continue; const T = SCENERY.tables[g.table], d = Math.hypot(BR.x - T.x, BR.z - T.z); if (d < bd) { bd = d; best = g; } }
  return best;
}

const BOOT = hexLin(0x46301f), BELT = hexLin(0x2a1e16), EYEWHITE = hexLin(0xd8d4cc), IRIS = hexLin(0x2e1c10);
// ten palette slots for the shared skinned body
function hikerPalette(h) {
  const P = h.palArr || (h.palArr = new Float32Array(30));
  if (h.sleeves === undefined) h.sleeves = (h.shirt[0] * 977 + h.hair[1] * 533 + h.scale * 31) % 1 > 0.45;
  [h.skin, h.shirt, h.pant, BOOT, h.hair, BELT, EYEWHITE, IRIS, h.sleeves ? h.shirt : h.skin].forEach((c, i) => P.set(c, i * 3));
  return P;
}
function drawHiker(h) {
  if (h.state === 'gone') return;
  const s = h.scale, M = new Float32Array(16); m4basis(M, r3Y(h.yaw), h.x, h.y, h.z, s, s, s);
  const flee = h.state === 'flee', sit = h.state === 'sit', back = h.state === 'backoff';
  const walk = (h.state === 'walk' && h.role === 'hiker') || flee || h.state === 'leave' || back, amp = flee ? 0.95 : walk ? (h.tiptoe ? 0.25 : back ? 0.3 : 0.45) : 0;
  const bob = walk ? Math.abs(Math.sin(h.phase)) * (flee ? 0.07 : 0.03) : 0;
  const lean = flee ? 0.22 : h.role === 'fumbler' && h.state === 'walk' ? 0.18 : h.tiptoe ? 0.1 : back ? -0.12 : 0;
  const body = mm(M, mm(m4trans(0, bob + (sit ? -0.45 : 0), 0), m4rotX(lean)));
  const bones = h.bones || (h.bones = new Float32Array(256));
  setBone(bones, 0, body, 0, 0, 0); setBone(bones, 1, body, 0, 0, 0);
  if (h.fanny) glPush(MESH.hFanny, body, h.pack[0] * 0.8, h.pack[1] * 0.8, h.pack[2] * 0.8, 1);
  if (h.camera && !flee) glPush(MESH.camera, mm(body, m4trans(0, 1.18, 0.142)));
  const grow = m4(); grow[0] = grow[5] = grow[10] = 1.08;   // heads read small on the new bodies without this
  const head = mm(body, mm(m4trans(0, 1.5, 0), mm(m4rotY(h.look || 0), grow)));
  setBone(bones, 2, head, 0, 1.5, 0);
  if (h.hasHat) { glPush(MESH.hHat, head, h.hat[0], h.hat[1], h.hat[2], 1); glPush(MESH.hHairLow, head, h.hair[0], h.hair[1], h.hair[2], 1); }
  else glPush(MESH.hHair, head, h.hair[0], h.hair[1], h.hair[2], 1);
  if (h.shades) glPush(MESH.hShades, head);
  if (h.hasPack) glPush(MESH.hPack, body, h.pack[0], h.pack[1], h.pack[2], 1);
  const t = RND.time;
  for (const sd of [-1, 1]) {
    const side = sd < 0 ? 0 : 1, ph = h.phase + (sd > 0 ? 0 : Math.PI);
    let tx = -Math.sin(ph) * amp, kx = Math.max(0, Math.cos(ph)) * amp * 1.2;
    if (sit) { tx = -1.5; kx = 1.45; }
    const th = mm(body, mm(m4trans(HUMAN.hipX * sd, HUMAN.hipY, 0), m4rotX(tx)));
    setBone(bones, 3 + side * 2, th, HUMAN.hipX * sd, HUMAN.hipY, 0);
    setBone(bones, 4 + side * 2, mm(th, mm(m4trans(0, -HUMAN.knee, 0), m4rotX(kx))), HUMAN.hipX * sd, HUMAN.hipY - HUMAN.knee, 0);
    // arms tell the story: swing, flail, camera, latch, rod, picnic gestures, hands up. el = elbow bend
    let ax = Math.sin(ph) * amp * 0.8, az = 0.08 * sd, el = flee ? 0.5 : walk ? 0.25 : 0.12;
    if (flee) { ax = -2.4 + Math.sin(h.phase * 1.7 + sd) * 0.5; az = 0.35 * sd; el = 0.6 + Math.sin(h.phase * 1.7) * 0.3; }
    else if (h.state === 'photo' && h.selfie) { if (sd > 0) { ax = -2.4; az = -0.2; el = 0.25; } }
    else if (h.state === 'photo') { ax = -0.75; az = -0.12 * sd; el = 1.75; }
    else if (h.state === 'alert') { ax = -2.4; az = 0.3 * sd; el = 0.8; }
    else if (back) { ax = -1.9 + Math.sin(t * 3 + sd) * 0.1; az = 0.45 * sd; el = 1.05; }
    else if (h.role === 'fumbler' && h.state === 'walk') { if (h.noticed) { ax = -0.4; az = 0.12 * sd; el = 0.5; } else { ax = -0.75 + Math.sin(t * (sd > 0 ? 7 : 5.3)) * 0.2; az = -0.15 * sd + Math.sin(t * 4 + sd) * 0.08; el = 0.85 + Math.sin(t * 6 + sd) * 0.15; } }
    else if (h.role === 'fumbler' && h.state === 'toss' && sd < 0) { ax = -1.6 + (1.2 - h.t) * 1.2; el = 0.3; }
    else if (h.role === 'angler' && h.state === 'walk') { ax = -0.5 - (h.fs === 'reel' ? Math.sin(t * 12) * 0.12 : 0); az = -0.2 * sd; el = 1.05; }
    else if (sit) { const talking = h.bub && h.bub.t > 0.5; ax = talking ? -0.6 + Math.sin(t * 6 + sd * 2) * 0.3 : -0.35; az = -0.1 * sd; el = talking ? 1.3 : 1.15; }
    const arm = mm(body, mm(m4trans(HUMAN.shoulderX * sd, HUMAN.shoulderY, 0), mm(m4rotZ(az), m4rotX(ax))));
    setBone(bones, 7 + side * 2, arm, HUMAN.shoulderX * sd, HUMAN.shoulderY, 0);
    const fore = mm(arm, mm(m4trans(0, -HUMAN.elbow, 0), m4rotX(-el)));
    setBone(bones, 8 + side * 2, fore, HUMAN.shoulderX * sd, HUMAN.shoulderY - HUMAN.elbow, 0);
    const hand = mm(fore, m4trans(0, -HUMAN.hand, 0));
    if (sd > 0 && h.state === 'photo' && h.selfie) glPush(MESH.stick, mm(hand, m4rotX(Math.PI)));
    if (sd < 0 && h.role === 'fumbler' && h.hasBag && (h.state === 'walk' || h.state === 'toss' || back)) glPush(MESH.trashbag, hand);
  }
  // plaid shirts on some (uses the creature shader's spare channel): 1 = shirt, 2 = shirt and long sleeves
  if (h.plaid === undefined) h.plaid = (h.pant[1] * 613 + h.skin[0] * 191 + h.voice * 7) % 1 < 0.4 ? 1 : 0;
  hikerPalette(h);
  glSkin(MESH.hiker, bones, h.palArr, 0, h.plaid ? (h.sleeves ? 2 : 1) : 0);
  if (h.role === 'angler' && h.state === 'walk') {
    const [tx, ty, tz, bx, by, bz] = anglerRodTip(h), R = new Float32Array(16);
    m4between(R, bx, by, bz, tx, ty, tz, 1); glPush(MESH.rod, R);
    const a = SCENERY.angler;
    let ex = a.bobX, ey = RIVER.s[a.ri] + (h.fs === 'bite' ? -0.12 + Math.sin(t * 25) * 0.05 : 0.02), ez = a.bobZ;
    if (h.fs === 'reel') { const k = 1 - h.t / 1.6; ex = lerp(a.bobX, tx, k); ez = lerp(a.bobZ, tz, k); ey = lerp(ey, ty - 0.75, k); }
    if (h.fishOn) { [ex, ey, ez] = anglerFishPos(h); ex += Math.sin(t * 9) * 0.06; }
    if (h.fs !== 'cast' && h.fs !== 'robbed' || h.fs === 'cast' && h.t < 0.6) { m4between(R, tx, ty, tz, ex, ey + (h.fishOn ? 0.3 : 0), ez, 0.006); glPush(MESH.line, R); }
    if (h.fishOn) { m4basis(R, r3YPR(h.yaw + Math.PI / 2, -1.45 + Math.sin(t * 13) * 0.25, 0), ex, ey, ez, 1, 1, 1); glPush(MESH.fish, R); glPush(MESH.tail, mm(R, mm(m4trans(0, 0, -0.32), m4rotY(Math.sin(t * 22) * 0.6)))); }
    else if (h.fs === 'wait' || h.fs === 'bite') { m4basis(R, r3Y(0), ex, ey, ez, 1, 1, 1); glPush(MESH.bob, R); }
  }
  if (h.flash > 0) glPart(PART.add, ...r3apply(r3Y(h.yaw + (h.selfie ? Math.PI : 0)), 0, 1.5 * s + (h.selfie ? 0.8 : 0), 0.45).map((v, i) => v + [h.x, h.y, h.z][i]), 0.9, 1, 1, 0.95, 1, 0, 1);
}

// ---------- fish ----------
function spawnFish(n) {
  FISH.length = 0;
  for (let i = 0; i < n; i++) { const f = { alive: true }; fishPlace(f, i < n * 0.6 ? 'river' : 'lake'); FISH.push(f); }
}
function fishPlace(f, where) {
  Object.assign(f, { alive: true, leap: false, spooked: 0, dart: 0, wig: R1(0, TAU), respawn: 0, speed: R1(0.4, 0.9), where });
  if (where === 'lake') {
    for (let k = 0; k < 20; k++) { const a = R1(0, TAU), r = R1(4, LAKE.r - 5); f.x = LAKE.x + Math.cos(a) * r; f.z = LAKE.z + Math.sin(a) * r; if (Math.hypot(f.x - BR.x, f.z - BR.z) > 15) break; }
    f.heading = R1(0, TAU);
  } else {
    // most river salmon gather in the pool below the falls; the rest hold in the deeper runs
    const n = RIVER.pts.length, pool = grng() < 0.55;
    f.ri = pool ? RIVER.falls + 1 + Math.floor(R1(0, 7)) : Math.floor(R1(RIVER.falls + 8, n - 20));
    const p = RIVER.pts[f.ri]; f.lat = R1(-0.5, 0.5) * RIVER.w[f.ri];
    f.x = p[0]; f.z = p[1]; f.heading = 0; f.home = f.ri;
  }
  f.y = (f.where === 'lake' ? LAKE.y : RIVER.s[f.ri]) - R1(0.25, 0.55);
}
function fishStep(f, dt) {
  if (!f.alive) { f.respawn -= dt; if (f.respawn <= 0) fishPlace(f, f.where); return; }
  f.wig += dt * (f.dart > 0 ? 22 : 9);
  f.spooked = Math.max(0, f.spooked - dt); f.dart = Math.max(0, f.dart - dt);
  if (f.leap) {   // a salmon jumping at the falls
    f.vy -= 9.8 * dt; f.x += f.vx * dt; f.z += f.vz * dt; f.y += f.vy * dt; f.pitch = Math.atan2(f.vy, Math.hypot(f.vx, f.vz));
    const top = SCENERY.fallsTop;
    if (f.vy < 0 && f.y < RIVER.s[RIVER.falls + 1] - 0.2) { f.leap = false; bigSplash(f.x, RIVER.s[RIVER.falls + 1], f.z, 0.5); f.ri = RIVER.falls + 2; f.lat = 0; }
    else if (f.vy < 0 && Math.hypot(f.x - top[0], f.z - top[2]) < 1.5 && f.y < top[1] + 0.2 && f.y > top[1] - 0.6) { f.leap = false; f.ri = RIVER.falls - 4; f.lat = R1(-1, 1); bigSplash(f.x, top[1], f.z, 0.3); }
    return;
  }
  f.pitch = 0;
  const dB = Math.hypot(f.x - BR.x, f.z - BR.z);
  if (dB < 3.2 && (BR.speed > 3.6 || BR.vy < -3) && f.dart <= 0) { f.dart = 0.9; f.spooked = 2; f.heading = Math.atan2(f.x - BR.x, f.z - BR.z); }
  if (f.where === 'lake') {
    if (f.dart <= 0 && grng() < dt * 0.4) f.heading += R1(-1.2, 1.2);
    const sp = f.dart > 0 ? 4 : f.speed;
    let nx = f.x + Math.sin(f.heading) * sp * dt, nz = f.z + Math.cos(f.heading) * sp * dt;
    if (Math.hypot(nx - LAKE.x, nz - LAKE.z) > LAKE.r - 3 || LAKE.y - groundH(nx, nz) < 0.7) { f.heading = Math.atan2(LAKE.x - f.x, LAKE.z - f.z) + R1(-0.6, 0.6); return; }
    f.x = nx; f.z = nz; f.y = damp(f.y, LAKE.y - 0.4, 2, dt);
  } else {
    // hold station against the current, drifting up and down the run; dart sideways when spooked
    const n = RIVER.pts.length;
    if (f.dart > 0) { f.lat += Math.sign(f.lat || 1) * 3 * dt; f.ri = clamp(f.ri + (grng() < 0.5 ? -1 : 1), RIVER.falls + 1, n - 2); }
    else if (grng() < dt * 0.5) f.ri = clamp(f.ri + (grng() < 0.55 ? -1 : 1), Math.max(RIVER.falls + 1, f.home - 6), Math.min(n - 2, f.home + 6));
    f.lat = clamp(f.lat, -RIVER.w[f.ri] * 0.6, RIVER.w[f.ri] * 0.6);
    const p = RIVER.pts[f.ri], q = RIVER.pts[Math.max(0, f.ri - 1)], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, ux = (q[0] - p[0]) / l, uz = (q[1] - p[1]) / l;
    const tx = p[0] - uz * f.lat, tz = p[1] + ux * f.lat;
    f.x = damp(f.x, tx, f.dart > 0 ? 4 : 0.8, dt); f.z = damp(f.z, tz, f.dart > 0 ? 4 : 0.8, dt);
    f.heading = Math.atan2(ux, uz) + Math.sin(f.wig * 0.13) * 0.25; // face upstream
    f.y = damp(f.y, RIVER.s[f.ri] - 0.35, 2, dt);
    // salmon in the plunge pool try to leap the falls
    if (f.ri <= RIVER.falls + 4 && f.dart <= 0 && grng() < dt * 0.09) {
      const top = SCENERY.fallsTop, T = 1.1;
      f.leap = true; f.y = RIVER.s[f.ri] - 0.1;
      f.vx = (top[0] + R1(-1.2, 1.2) - f.x) / T; f.vz = (top[2] - f.z) / T; f.vy = (top[1] + R1(-0.8, 0.5) - f.y + 0.5 * 9.8 * T * T) / T;
      bigSplash(f.x, f.y + 0.1, f.z, 0.4); addRipple(f.x, f.z, 0.8);
      if (Math.hypot(BR.x - f.x, BR.z - f.z) < 30) AUD.splash(f.x, f.z, 0.4);
    }
  }
}
function drawFish(f) {
  if (!f.alive) return;
  const B = r3YPR(f.heading, f.pitch || 0, Math.sin(f.wig) * 0.08), M = new Float32Array(16);
  m4basis(M, B, f.x, f.y, f.z, 1.1, 1.1, 1.1);
  glPush(MESH.fish, M);
  glPush(MESH.tail, mm(M, mm(m4trans(0, 0, -0.32), m4rotY(Math.sin(f.wig) * 0.5))));
}

// ---------- effects ----------
const FX = [];   // simple ballistic droplets & dust
function addRipple(x, z, s) {
  const i = RND.rippleN < 12 ? RND.rippleN++ : (RND.ripI = ((RND.ripI || 0) + 1) % 12);
  RND.ripples[i * 4] = x; RND.ripples[i * 4 + 1] = z; RND.ripples[i * 4 + 2] = RND.time; RND.ripples[i * 4 + 3] = s;
}
function splashBits(x, y, z, n) {
  for (let i = 0; i < n * QUAL.particles; i++) FX.push({ x: x + F1(-0.4, 0.4), y, z: z + F1(-0.4, 0.4), vx: F1(-1.5, 1.5), vy: F1(1.5, 3.5), vz: F1(-1.5, 1.5), t: 0, life: F1(0.5, 0.9), s: F1(0.04, 0.08), k: 'drop' });
}
function bigSplash(x, y, z, s) {
  splashBits(x, y, z, Math.round(16 * s));
  for (let i = 0; i < 6 * s * QUAL.particles; i++) FX.push({ x: x + F1(-0.5, 0.5), y: y + 0.1, z: z + F1(-0.5, 0.5), vx: F1(-0.6, 0.6), vy: F1(0.4, 1.2), vz: F1(-0.6, 0.6), t: 0, life: F1(0.6, 1.1), s: F1(0.3, 0.6) * s, k: 'mist' });
  addRipple(x, z, s);
}
function dustPuff(x, y, z, n) { for (let i = 0; i < n * QUAL.particles; i++) FX.push({ x: x + F1(-0.6, 0.6), y: y + 0.1, z: z + F1(-0.6, 0.6), vx: F1(-1, 1), vy: F1(0.3, 1), vz: F1(-1, 1), t: 0, life: F1(0.7, 1.3), s: F1(0.3, 0.6), k: 'dust' }); }
function fxStep(dt) {
  for (let i = FX.length - 1; i >= 0; i--) {
    const p = FX[i]; p.t += dt; if (p.t > p.life) { FX.splice(i, 1); continue; }
    if (p.k === 'drop') p.vy -= 9.8 * dt; else if (p.k === 'leaf') { p.vy = -0.5; p.vx += Math.sin(p.t * 3 + p.y) * dt * 1.5; } else { p.vy *= 1 - dt; p.vx *= 1 - dt * 2; p.vz *= 1 - dt * 2; }
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
  }
  if (FX.length > 900) FX.splice(0, FX.length - 900);
}
function fxDraw() {
  for (const p of FX) {
    const a = 1 - p.t / p.life;
    if (p.k === 'drop') glPart(PART.alpha, p.x, p.y, p.z, p.s, 0.75, 0.85, 0.92, 0.85 * a, 0, 2);
    else if (p.k === 'mist') glPart(PART.alpha, p.x, p.y, p.z, p.s * (1 + p.t), 0.85, 0.9, 0.95, 0.4 * a, p.t, 0);
    else if (p.k === 'leaf') glPart(PART.alpha, p.x, p.y, p.z, p.s, 0.25, 0.4, 0.1, Math.min(1, a * 3), p.t * 4, 3);
    else glPart(PART.alpha, p.x, p.y, p.z, p.s * (1 + p.t * 1.5), 0.42, 0.36, 0.28, 0.35 * a, p.t, 0);
  }
  // mist and spray rising off the plunge pool
  const fb = SCENERY.fallsBottom; if (!fb) return;
  if (Math.hypot(RND.cam[0] - fb[0], RND.cam[2] - fb[2]) < 140) {
    const [dx, dz] = SCENERY.fallsDir, half = SCENERY.fallsHalf;
    for (let i = 0; i < 16 * QUAL.particles; i++) {
      const u = F1(-1, 1) * half, k = (RND.time * 0.35 + i * 0.137) % 1;
      glPart(PART.alpha, fb[0] - dz * u + dx * F1(0, 2), fb[1] + k * 4, fb[2] + dx * u + dz * F1(0, 2), 0.9 + k * 2.2, 0.88, 0.92, 0.96, 0.22 * (1 - k), k * 3 + i, 0);
    }
  }
}

// ---------- speech bubbles (DOM, projected) ----------
function bubble(h, text, dur) {
  if (h.bub) h.bub.el.remove();
  const el = document.createElement('div'); el.className = 'bub'; el.textContent = text; document.getElementById('hud').appendChild(el);
  h.bub = { el, t: dur };
}
function bubblesUpdate(dt) {
  const v = RND.vp;
  for (const h of HIKERS.concat([BR])) {
    if (!h.bub) continue;
    h.bub.t -= dt; if (h.bub.t <= 0 || h.state === 'gone') { h.bub.el.remove(); h.bub = null; continue; }
    const x = h.x, y = h.y + (h.bubH || 2.15 * h.scale), z = h.z;
    const cx = v[0] * x + v[4] * y + v[8] * z + v[12], cy = v[1] * x + v[5] * y + v[9] * z + v[13], cw = v[3] * x + v[7] * y + v[11] * z + v[15];
    if (cw < 0.1) { h.bub.el.style.display = 'none'; continue; }
    let sx = (cx / cw * 0.5 + 0.5) * innerWidth; const sy = (1 - (cy / cw * 0.5 + 0.5)) * innerHeight;
    const d = Math.hypot(x - RND.cam[0], z - RND.cam[2]);
    h.bub.el.style.display = d > 70 ? 'none' : '';
    // keep a speaker's words on the screen while the speaker is on it
    const half = (h.bub.w ||= h.bub.el.offsetWidth) * clamp(14 / d, 0.6, 1.1) / 2 + 6;
    if (sx > 0 && sx < innerWidth && half * 2 < innerWidth) sx = clamp(sx, half, innerWidth - half);
    h.bub.el.style.transform = `translate(${sx.toFixed(0)}px,${sy.toFixed(0)}px) translate(-50%,-100%) scale(${clamp(14 / d, 0.6, 1.1).toFixed(2)})`;
    h.bub.el.style.opacity = Math.min(1, h.bub.t * 3);
  }
}

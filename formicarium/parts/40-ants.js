// Ants. Each one walks on the nest's surfaces (floors, walls, ceilings, the back of the channel, the sand
// above ground), follows flow fields to places, and works through a small task machine.
let ANTS = [];
let antSeq = 1;
const antById = new Map();
const EVENTS = [];
const _lastEmit = {};
function emit(type, x, y, extra) {
  // the journal only needs the odd example of each behaviour; skip repeats within a tenth of a second
  const t = _lastEmit[type];
  if (t !== undefined && simClock - t < 0.1 && simClock >= t) return;
  _lastEmit[type] = simClock;
  if (EVENTS.length < 400) EVENTS.push({ type, x, y, extra });
}
const NEED = {}, TASKN = {};

function makeAnt(caste, x, y, o) {
  const sp = W.sp, cs = sp.castes[caste] || sp.castes.worker;
  const len = cs.len * (1 + (cs.vary || 0) * (rnd() * 2 - 1));
  const base = sp.castes.worker.len;
  const a = {
    id: antSeq++, caste, len, scale: len / cs.len, x, y, h: rnd() * TAU,
    speed: sp.speed * rr(0.85, 1.12) * Math.pow(len / base, caste === 'queen' ? 0.1 : 0.3),
    v: 0, phase: rnd(), task: 'rest', st: '', t: 0, retask: rr(1, 8), fk: null, goal: null, target: null,
    carry: null, crop: 0, age: rr(4, 30), life: rr(55, 95), callow: 0, swell: 0, act: 'walk', actT: 0,
    free: false, lane: -rr(1.6, TH - 1.6), seed: rnd() * 1000, wn: 0, fd: INF, best: INF, stT: 0, cool: 0,
    dead: false, held: 0, mand: 0, hitch: 0, rider: 0, loads: 0, spot: null,
  };
  Object.assign(a, o || {});
  ANTS.push(a); antById.set(a.id, a);
  return a;
}
function removeAnt(a) { a.dead = true; antById.delete(a.id); }

// ---- spatial hash (5 mm cells) for meeting other ants ----
const HS = 5, HW = Math.ceil(FW / HS), HH = Math.ceil(FH / HS);
const hHead = new Int32Array(HW * HH);
let hNext = new Int32Array(1024);
function buildHash() {
  hHead.fill(-1);
  if (hNext.length < ANTS.length) hNext = new Int32Array(ANTS.length * 2);
  for (let n = 0; n < ANTS.length; n++) {
    const a = ANTS[n];
    const c = clamp(Math.floor(a.y / HS), 0, HH - 1) * HW + clamp(Math.floor(a.x / HS), 0, HW - 1);
    hNext[n] = hHead[c]; hHead[c] = n;
  }
}
function nearAnts(x, y, r, fn) {
  const i0 = clamp(Math.floor((x - r) / HS), 0, HW - 1), i1 = clamp(Math.floor((x + r) / HS), 0, HW - 1);
  const j0 = clamp(Math.floor((y - r) / HS), 0, HH - 1), j1 = clamp(Math.floor((y + r) / HS), 0, HH - 1);
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    for (let n = hHead[j * HW + i]; n >= 0; n = hNext[n]) {
      const b = ANTS[n];
      if (!b || b.dead) continue;
      const dx = b.x - x, dy = b.y - y;
      if (dx * dx + dy * dy <= r * r && fn(b) === true) return b;
    }
  }
  return null;
}

// ---- walking ----
const G2 = [0, 0], FD = [0, 0, 0];
function speedMul(a) {
  let m = 1;
  if (a.carry) m *= a.carry.k === 'leafbit' ? 0.72 : a.carry.k === 'dead' ? 0.65 : 0.82;
  if (a.callow > 0.5) m *= 0.72;
  if (a.crop > 0.5) m *= 0.92;
  return m;
}
function locomote(a, dt, vt) {
  let dx = 0, dy = 0, have = false;
  a.fd = INF;
  if (a.fk) {
    fieldDir(getField(a.fk), a.x, a.y, FD);
    dx = FD[0]; dy = FD[1]; a.fd = FD[2]; have = dx !== 0 || dy !== 0;
  } else if (a.goal) {
    dx = a.goal.x - a.x; dy = a.goal.y - a.y;
    const l = Math.hypot(dx, dy); a.fd = l * 5;
    if (l > 1e-6) { dx /= l; dy /= l; have = true; }
  }
  if (!have) { dx = Math.cos(a.h); dy = Math.sin(a.h); }
  a.wn = a.wn * 0.95 + (rnd() - 0.5) * 0.5;
  const wa = a.wn * (have ? 0.55 : 1.6), cw = Math.cos(wa), sw = Math.sin(wa);
  let ux = dx * cw - dy * sw, uy = dx * sw + dy * cw;
  const s = sdf(a.x, a.y);
  sdfGrad(a.x, a.y, G2);
  const gTop = groundRawAt(a.x), out = a.y > groundAt(a.x) - 0.25;
  let hug = out;
  if (!out && s < 3.0) hug = !a.free && (ux * G2[0] + uy * G2[1]) < 0.5;
  if (hug) {
    let tx = -G2[1], ty = G2[0];
    if (tx * ux + ty * uy < 0) { tx = -tx; ty = -ty; }
    const along = Math.abs(tx * ux + ty * uy);
    const target = 0.28 + a.len * 0.055;
    const corr = clamp((target - s) * 2.4, -1.2, 1.2);
    ux = tx * Math.max(along, 0.4) + G2[0] * corr;
    uy = ty * Math.max(along, 0.4) + G2[1] * corr;
  } else if (!out && s >= 3.0) uy -= 0.12;
  if (out && a.y - gTop > 2.0) uy -= 2.0; // never climb the frame or float above the sand
  const want = Math.atan2(uy, ux);
  const turn = (a.v < 0.3 ? 9 : 6) * dt;
  a.h += clamp(angDiff(a.h, want), -turn, turn);
  const target = vt === undefined ? 1 : vt;
  a.v += (target - a.v) * Math.min(1, dt * 7);
  const step = a.speed * a.v * dt * speedMul(a);
  if (step < 1e-4) return 0;
  let nx = a.x + Math.cos(a.h) * step, ny = a.y + Math.sin(a.h) * step;
  const minS = 0.2 + a.len * 0.012;
  if (sdf(nx, ny) < minS) {
    let tx = -G2[1], ty = G2[0];
    if (tx * Math.cos(a.h) + ty * Math.sin(a.h) < 0) { tx = -tx; ty = -ty; }
    nx = a.x + tx * step; ny = a.y + ty * step;
    if (sdf(nx, ny) < minS) { nx = a.x + G2[0] * step * 0.4; ny = a.y + G2[1] * step * 0.4; a.h += (rnd() - 0.5) * 1.2; }
  }
  if (nx < 0.5 || nx > FW - 0.5) { a.h = Math.PI - a.h; nx = clamp(nx, 0.5, FW - 0.5); }
  if (ny > FH - 1) ny = FH - 1;
  const moved = Math.hypot(nx - a.x, ny - a.y);
  a.x = nx; a.y = ny;
  a.phase += moved / (a.len * 0.42);
  a.act = 'walk';
  return moved;
}
function halt(a, act, dt) { a.v += (0 - a.v) * Math.min(1, dt * 9); a.act = act; }
function faceTo(a, x, y, dt) {
  const want = Math.atan2(y - a.y, x - a.x);
  a.h += clamp(angDiff(a.h, want), -8 * dt, 8 * dt);
}
const headX = (a) => a.x + Math.cos(a.h) * a.len * 0.44;
const headY = (a) => a.y + Math.sin(a.h) * a.len * 0.44;
function unbury(a) {
  if (sdf(a.x, a.y) > 0.05) return;
  for (let s = 0; s < 8; s++) {
    sdfGrad(a.x, a.y, G2);
    const d = sdf(a.x, a.y);
    if (d > 0.25) break;
    a.x += G2[0] * (0.35 - d); a.y += G2[1] * (0.35 - d);
  }
  if (sdf(a.x, a.y) < 0.05) { // still stuck: hop to the nearest walkable cell
    let best = null, bd = 1e9;
    for (let r = 1; r <= 8 && !best; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const x = a.x + dx, y = a.y + dy;
      if (navOK(x, y) && sdf(x, y) > 0.3) { const d = dx * dx + dy * dy; if (d < bd) { bd = d; best = [x, y]; } }
    }
    if (best) { a.x = best[0]; a.y = best[1]; }
  }
}
// unstick ants that stop making progress on a field
function progress(a, dt) {
  if (a.fd < a.best - 4) { a.best = a.fd; a.stT = 0; if (a.free && a.freeT <= 0) a.free = false; return; }
  a.stT += dt;
  if (a.freeT > 0) { a.freeT -= dt; if (a.freeT <= 0) a.free = false; }
  if (a.stT > 4.5) { a.stT = 0; a.best = INF; a.free = !a.free; a.freeT = 2.5; a.wn += (rnd() - 0.5) * 6; }
}
function goField(a, key) { if (a.fk !== key) { a.fk = key; a.best = INF; a.stT = 0; } a.goal = null; }
function goPoint(a, x, y) { a.fk = null; a.goal = { x, y }; }
function los(x0, y0, x1, y1) {
  const L = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(L / 0.6);
  for (let i = 1; i < n; i++) { const t = i / n; if (sdf(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t) < 0.15) return false; }
  return true;
}
// walk to a point: straight there when it is close and in sight, otherwise on a shared coarse flow field
function seek(a, x, y, dt, vt) {
  const d = Math.hypot(x - a.x, y - a.y);
  a.losT = (a.losT || 0) - dt;
  if (a.losT <= 0) { a.losT = 0.35; a.losOK = d < 24 && los(a.x, a.y, x, y); }
  if (a.losOK) goPoint(a, x, y);
  else goField(a, 'pt:' + Math.round(x / 3) * 3 + ',' + Math.round(y / 3) * 3 + ',3');
  locomote(a, dt, vt); progress(a, dt);
  return d;
}

// ---- task choice ----
function chooseTask(a) {
  if (a.callow > 0.35) return chance(0.8) ? 'nurse' : 'rest';
  const c = a.caste, opts = [];
  const add = (t, w) => { const def = (NEED[t] || 0) - (TASKN[t] || 0); if (def > 0 && w > 0) opts.push([t, def * w]); };
  const young = a.age < 14, old = a.age > 32;
  if (c === 'minima') { add('garden', 3); add('nurse', 2); add('forage', 0.5); add('court', 1); add('midden', 0.5); }
  else if (c === 'major') { add('guard', 2.2); add('dig', 1.3); add('forage', 1.2); add('rest', 0.4); }
  else {
    add('nurse', young ? 2.4 : 0.5); add('court', young ? 1.2 : 0.3); add('dig', 1.3); add('forage', old ? 2.4 : 0.9);
    add('midden', old ? 1.6 : 0.6); add('garden', 0.9); add('water', 1.2);
  }
  if (!opts.length) return 'rest';
  let tot = 0; for (const o of opts) tot += o[1];
  let r = rnd() * tot;
  for (const o of opts) { r -= o[1]; if (r <= 0) return o[0]; }
  return opts[0][0];
}
const TASK_TIME = { dig: [70, 150], forage: [80, 170], nurse: [50, 120], court: [40, 90], midden: [40, 90], garden: [60, 130], guard: [70, 150], rest: [20, 60], water: [20, 40] };
function retask(a) {
  if (a.carry) return; // finish the current load first
  a.st = ''; a.fk = null; a.goal = null; a.target = null; a.t = 0; a.free = false;
  TASKN[a.task] = Math.max(0, (TASKN[a.task] || 0) - 1);
  a.task = chooseTask(a);
  TASKN[a.task] = (TASKN[a.task] || 0) + 1;
  const tt = TASK_TIME[a.task] || [40, 90];
  a.retask = rr(tt[0], tt[1]);
}

// ---- carrying ----
function pickUp(a, it, k) { it.held = a.id; a.carry = { k: k || 'item', item: it }; it.loc = 'held'; }
function dropItem(a) {
  const c = a.carry; if (!c) return null;
  a.carry = null;
  if (c.item) { c.item.held = 0; return c.item; }
  return null;
}
// deposit a carried pellet as loose cells at the jaws; they fall and pile up
function deposit(a, m, n, t, w) {
  const hx = headX(a), hy = headY(a) + 0.4;
  const cand = [];
  for (let y = hy - 2; y <= hy + 2; y += CS) for (let x = hx - 2; x <= hx + 2; x += CS) {
    const k = cellOf(x, y);
    if (k >= 0 && mat[k] === 0) cand.push([k, (x - hx) ** 2 + (y - hy) ** 2 * 1.5]);
  }
  cand.sort((p, q) => p[1] - q[1]);
  for (let i = 0; i < Math.min(n, cand.length); i++) { const k = cand[i][0]; setCell(k, m, (t + ((i * 37) % 9) - 4) & 255); wet[k] = w; }
}

// ---- digging ----
function reachFrontier(a, r, maxN) {
  const hx = headX(a), hy = headY(a);
  const out = [];
  const i0 = Math.max(0, Math.floor((hx - r) / CS)), i1 = Math.min(GW - 1, Math.floor((hx + r) / CS));
  const j0 = Math.max(0, Math.floor((hy - r) / CS)), j1 = Math.min(GH - 1, Math.floor((hy + r) / CS));
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const k = j * GW + i;
    if (!frontF[k]) continue;
    const dx = (i + 0.5) * CS - hx, dy = (j + 0.5) * CS - hy, d = dx * dx + dy * dy;
    if (d <= r * r && isFrontier(k)) out.push([k, d]);
  }
  out.sort((p, q) => p[1] - q[1]);
  return out.slice(0, maxN).map((p) => p[0]);
}
function stepDig(a, dt) {
  if (a.st === '' || a.st === 'go') {
    if (a.carry) { a.st = 'up'; return; }
    a.st = 'go';
    goField(a, 'dig');
    const F = getField('dig');
    if (F.nsrc === 0) { a.retask = 0; locomote(a, dt, 0.5); return; }
    locomote(a, dt); progress(a, dt);
    a.chk = (a.chk || 0) + dt;
    if (a.fd <= 12 && a.chk > 0.2) {
      a.chk = 0;
      const cells = reachFrontier(a, 1.9 + a.len * 0.05, 1);
      if (cells.length) {
        const k = cells[0];
        a.tk = k; a.st = 'work';
        a.t = 1.7 * hardness(k) / W.sp.dig * rr(0.8, 1.2) * (a.caste === 'major' ? 0.75 : a.caste === 'minima' ? 1.6 : 1);
      }
    }
  } else if (a.st === 'work') {
    const k = a.tk;
    faceTo(a, ((k % GW) + 0.5) * CS, (((k / GW) | 0) + 0.5) * CS, dt);
    halt(a, 'dig', dt);
    if ((a.t -= dt) <= 0) {
      const K = W.sp.substrate === 'wood' ? 5 : 8;
      const cells = reachFrontier(a, 2.0 + a.len * 0.05, a.caste === 'minima' ? 2 : a.caste === 'major' ? K + 3 : K);
      let ts = 0, n = 0, m0 = M_SOIL, ws = 0;
      for (const c of cells) { if (!isFrontier(c)) continue; ts += tint[c]; ws += wet[c]; n++; m0 = mat[c]; setCell(c, 0); }
      if (n) {
        const frass = W.sp.substrate === 'wood' && (m0 === M_WOOD || m0 === M_FRASS);
        a.carry = { k: 'pellet', m: frass ? M_FRASS : M_LOOSE, n, tint: Math.round(ts / n), wet: ws / n };
        C.stats.dug += n;
        emit('dig', a.x, a.y);
        if (frass) emit('frass', a.x, a.y);
        a.st = 'up'; a.best = INF;
      } else a.st = 'go';
    }
  } else if (a.st === 'up') {
    goField(a, 'surf'); locomote(a, dt); progress(a, dt);
    if (a.y > groundAt(a.x) - 0.2) {
      a.st = 'dump';
      const side = a.x < W.entranceX ? -1 : 1;
      let tx = W.entranceX + (chance(0.78) ? side : -side) * (10 + Math.abs(rr(-1, 1) + rr(-1, 1)) * 34);
      if (Math.abs(tx - W.middenX) < 10) tx += tx < W.middenX ? -10 : 10;
      a.tx = clamp(tx, 5, FW - 5); a.t = 25;
    }
  } else if (a.st === 'dump') {
    goPoint(a, a.tx, groundRawAt(a.tx) + 0.5); locomote(a, dt);
    a.t -= dt;
    if (Math.abs(a.x - a.tx) < 1.1 || a.t <= 0) {
      if (Math.abs(a.x - W.entranceX) > 5.5) {
        const c = a.carry;
        if (c) { deposit(a, c.m, c.n, c.tint, c.m === M_FRASS ? 0.3 : Math.min(c.wet, 0.6)); emit('spoil', a.x, a.y); }
        a.carry = null; a.st = 'go';
        a.loads++;
      } else a.tx += a.tx < W.entranceX ? -6 : 6;
    }
  }
}

// ---- foraging ----
function pickFood(a) {
  let best = null, bs = 1e9;
  for (const it of ITEMS) {
    if (it.gone || it.kind !== IK.FOOD || !it.found || !foodLeft(it)) continue;
    const s = Math.abs(it.x - a.x) + (it.crowd || 0) * 8;
    if (s < bs) { bs = s; best = it; }
  }
  return best;
}
function sugarDest() {
  if (W.sp.id === 'honeypot') { const r = chamberFor('replete'); if (r && ANTS.some((b) => b.task === 'replete' && b.st === 'hang' && b.swell < 0.98)) return r; }
  return broodChamber();
}
function stepForage(a, dt) {
  if (a.st === '') a.st = 'out';
  if (a.st === 'out') {
    goField(a, 'surf'); locomote(a, dt); progress(a, dt);
    if (a.y > groundAt(a.x) - 0.2) {
      const f = pickFood(a);
      if (f) { a.target = f.id; a.st = 'seek'; f.crowd = (f.crowd || 0) + 1; }
      else { a.st = 'patrol'; a.t = rr(15, 35); a.tx = rr(10, FW - 10); }
    }
  } else if (a.st === 'patrol') {
    goPoint(a, a.tx, groundRawAt(a.tx) + 0.5); locomote(a, dt, 0.8);
    if (Math.abs(a.x - a.tx) < 2) a.tx = clamp(a.x + rr(-60, 60), 8, FW - 8);
    const f = pickFood(a);
    if (f) { a.target = f.id; a.st = 'seek'; f.crowd = (f.crowd || 0) + 1; }
    else if ((a.t -= dt) <= 0) { a.st = 'homeidle'; }
  } else if (a.st === 'homeidle') {
    goField(a, 'el:' + (queenChamber() || EL[0]).id); locomote(a, dt); progress(a, dt);
    if (a.fd <= 6) { a.retask = 0; a.st = ''; }
  } else if (a.st === 'seek') {
    const f = itemById.get(a.target);
    if (!f || !foodLeft(f)) { a.st = 'out'; a.target = null; return; }
    seek(a, f.x, f.y + 0.5, dt);
    if (Math.abs(a.x - f.x) < f.size * 0.9 + 1.2 && a.y > groundAt(a.x) - 0.3) {
      a.st = 'take';
      const fk = f.food;
      a.t = fk === 'leaf' || fk === 'petals' ? rr(3.5, 5.5) : fk === 'seeds' ? rr(0.8, 1.4) : fk === 'cricket' ? rr(2.5, 4) : rr(1.6, 2.6);
      if (fk === 'apple' && W.sp.id === 'leafcutter') a.t = rr(3, 4.5);
    }
  } else if (a.st === 'take') {
    const f = itemById.get(a.target);
    if (!f || !foodLeft(f)) { a.st = 'out'; return; }
    faceTo(a, f.x, f.y, dt);
    const fk = f.food;
    const cut = fk === 'leaf' || fk === 'petals' || (fk === 'apple' && W.sp.id === 'leafcutter');
    halt(a, cut ? 'cut' : FOODS[fk].kind === 'sugar' ? 'drink' : 'bite', dt);
    if (cut && a.actT > 0.5) emit('cut', a.x, a.y);
    if ((a.t -= dt) > 0) return;
    f.crowd = Math.max(0, (f.crowd || 1) - 1);
    if (fk === 'seeds') {
      let s = null, sd = 1e9;
      for (const it of ITEMS) if (!it.gone && it.kind === IK.SEED && it.loc === 'surface' && !it.held) { const d = Math.abs(it.x - a.x); if (d < sd) { sd = d; s = it; } }
      if (!s) { f.amt = 0; a.st = 'out'; return; }
      pickUp(a, s, 'seed'); f.amt = Math.max(0, f.amt - 1);
      a.dest = (chamberFor('granary') || broodChamber()).id; emit('seedcarry', a.x, a.y);
    } else if (cut) {
      f.amt = Math.max(0, f.amt - 1);
      const r = leafCut(f, a);
      C.sugar += 0.15; // sap
      const col = foodColor(fk);
      a.carry = { k: 'leafbit', col, r, food: fk };
      const g = gardenChamber();
      a.dest = (g || broodChamber()).id;
      // the smallest workers hitch a ride on leaf pieces
      if (W.sp.id === 'leafcutter' && chance(0.35)) {
        const m = nearAnts(a.x, a.y, 14, (b) => b.caste === 'minima' && !b.carry && !b.hitch && b.task !== 'queen' && b.y > groundAt(b.x) - 0.5);
        if (m) { m.hitch = a.id; a.rider = m.id; m.task = 'ride'; m.st = ''; emit('hitch', a.x, a.y); }
      }
    } else if (FOODS[fk].kind === 'protein') {
      f.amt = Math.max(0, f.amt - 1);
      a.carry = { k: 'crumb', col: foodColor(fk) };
      a.dest = broodChamber().id;
    } else {
      f.amt = Math.max(0, f.amt - 1);
      a.crop = 1;
      a.dest = sugarDest().id;
    }
    a.st = 'home';
    if (a.carry && a.carry.k === 'leafbit') emit('parade', a.x, a.y);
  } else if (a.st === 'home') {
    goField(a, 'el:' + a.dest); locomote(a, dt); progress(a, dt);
    if (a.carry && a.carry.k === 'leafbit') a.lb = (a.lb || 0) + dt, a.lb > 1 && emit('parade', a.x, a.y);
    if (a.fd <= 6) arriveHome(a, dt);
  } else if (a.st === 'give') {
    const b = antById.get(a.partner);
    if (!b || b.dead) { a.st = 'out'; C.sugar += 1; a.crop = 0; return; }
    faceTo(a, b.x, b.y, dt); halt(a, 'troph', dt);
    if (b.task === 'replete') { if (a.actT > 1.8) { b.swell = Math.min(1, b.swell + 0.09); C.sugar += 0.4; a.crop = 0; emit('fillreplete', a.x, a.y); a.st = 'out'; } return; }
    b.lock = 0.3; faceTo(b, a.x, a.y, dt); b.act = 'troph'; b.v = 0;
    if (a.actT > 1.7) { C.sugar += 1; a.crop = 0; b.crop = Math.min(1, b.crop + 0.6); emit('troph', a.x, a.y); a.st = 'out'; }
  } else if (a.st === 'togo') {
    const b = antById.get(a.partner);
    if (!b || b.dead) { a.st = 'give'; return; }
    goPoint(a, b.x - Math.cos(b.h) * 0, b.y); locomote(a, dt, 0.7);
    if (Math.hypot(b.x - a.x, b.y - a.y) < b.len * 0.9 + a.len * 0.5 || (a.t -= dt) <= 0) { a.st = 'give'; a.actT = 0; }
  }
}
// bite a half-moon out of the leaf edge nearest the ant; later bites eat further in
function leafCut(f, a) {
  const rx = f.food === 'leaf' ? 9 : f.food === 'petals' ? 7.5 : 6, rz = f.food === 'leaf' ? 5.2 : f.food === 'petals' ? 4.2 : 5;
  const th = Math.atan2((a.lane - f.z) / rz, (a.x - f.x) / rx) + rr(-0.4, 0.4);
  const r = rr(1.1, 1.6);
  let cx = 0, cz = 0;
  for (let k = 1.05; k > 0.05; k -= 0.06) {
    cx = Math.cos(th) * rx * k; cz = Math.sin(th) * rz * k;
    if (!f.cuts.some((c) => Math.hypot(c[0] - cx, c[1] - cz) < c[2] * 0.8)) break;
  }
  f.cuts.push([cx, cz, r]);
  if (f.cuts.length > 24) f.cuts.shift();
  return r;
}
function arriveHome(a, dt) {
  const e = EL[a.dest - 1];
  if (a.crop > 0.5) {
    // pass it on mouth to mouth: a replete if this is a honeypot colony, otherwise any worker at home
    let b = null;
    if (W.sp.id === 'honeypot') {
      let bd = 1e9;
      for (const r of ANTS) if (r.task === 'replete' && r.st === 'hang' && r.swell < 0.98) { const d = Math.hypot(r.x - a.x, r.y - a.y); if (d < bd) { bd = d; b = r; } }
      if (b && bd > 40) b = null;
    }
    if (!b) b = nearAnts(a.x, a.y, 9, (o) => o !== a && o.task !== 'forage' && o.task !== 'queen' && o.task !== 'ride' && !o.carry && o.act !== 'troph' && !o.held);
    if (b) { a.partner = b.id; a.st = 'togo'; a.t = 6; a.actT = 0; }
    else { C.sugar += 1; a.crop = 0; a.st = 'out'; }
    return;
  }
  const c = a.carry;
  if (!c) { a.st = 'out'; return; }
  if (c.k === 'seed') {
    const it = dropItem(a);
    if (it) { const g = EL[a.dest - 1]; placeIn(it, g, g.role === 'granary' ? 'all' : 'store2'); it.loc = 'granary'; C.seeds++; emit('granary', it.x, it.y); }
  } else if (c.k === 'crumb') {
    a.carry = null;
    const it = addItem(IK.CRUMB, a.x, a.y, { size: rr(0.8, 1.2), col: c.col, amt: 1 });
    placeIn(it, e, 'store'); C.protein += 1;
  } else if (c.k === 'leafbit') {
    a.carry = null;
    const it = addItem(IK.LEAFBIT, a.x, a.y, { size: c.r * 1.4, col: c.col, food: c.food, amt: 1 });
    placeIn(it, e, 'mid'); it.loc = 'garden';
    if (a.rider) { const m = antById.get(a.rider); if (m) { m.hitch = 0; m.task = 'garden'; m.st = ''; m.x = a.x; m.y = a.y + 0.5; } a.rider = 0; }
  } else a.carry = null;
  a.st = 'out'; a.lb = 0;
}
function gardenChamber() {
  let best = null, bs = -1;
  for (const e of EL) if (e.kind === 'chamber' && (e.role === 'fungus' || e.role === 'queen') && elDugFrac(e) > 0.5) {
    const room = 1 - (e.fung || 0) / Math.max(1, e.total * 0.55);
    if (room > bs) { bs = room; best = e; }
  }
  return best;
}
function broodChamber() {
  if (W.sp.id === 'leafcutter') return queenChamber();
  const b = chamberFor('brood');
  return b && elDugFrac(b) > 0.85 ? b : queenChamber();
}

// ---- nursing ----
function findItem(test) {
  let best = null, bd = 1e9;
  for (const it of ITEMS) { if (it.gone || it.held) continue; const s = test(it); if (s !== false && s < bd) { bd = s; best = it; } }
  return best;
}
function stepNurse(a, dt) {
  const bc = broodChamber();
  if (a.st === '') {
    // choose a job
    const egg = findItem((it) => (it.kind === IK.EGG && it.loc === 'queen') ? Math.hypot(it.x - a.x, it.y - a.y) : false);
    if (egg) { a.target = egg.id; a.st = 'fetch'; a.job = 'egg'; return; }
    // brood in the wrong chamber, or in the wrong pile after hatching or pupating
    const stray = findItem((it) => {
      if (!IK_BROOD(it.kind) || it.loc === 'queen') return false;
      const want = it.kind === IK.EGG ? 'eggs' : it.kind === IK.LARVA ? 'larvae' : 'pupae';
      if (it.ch === bc.id && it.loc === want) return false;
      return Math.hypot(it.x - a.x, it.y - a.y) + (it.ch === bc.id ? 0 : 15);
    });
    if (stray && chance(0.7)) { a.target = stray.id; a.st = 'fetch'; a.job = 'move'; return; }
    const hungry = findItem((it) => (it.kind === IK.LARVA && it.hunger < 0.55 && !it.claim) ? it.hunger * 30 + Math.hypot(it.x - a.x, it.y - a.y) * 0.2 : false);
    const food = W.sp.id === 'leafcutter' ? C.fungus > 20 : C.protein >= 0.25;
    if (hungry && food) { hungry.claim = a.id; a.target = hungry.id; a.st = 'getfood'; a.t = 0; return; }
    const ready = findItem((it) => (it.kind === IK.COCOON && it.prog > 0.97 && !it.claim) ? 1 : false);
    if (ready) { ready.claim = a.id; a.target = ready.id; a.st = 'helpout'; return; }
    if (W.sp.id === 'harvester' && C.seeds > 0 && (C.protein < 6 || C.sugar < 8) && chance(0.5)) {
      const s = findItem((it) => it.kind === IK.SEED && it.loc === 'granary' ? Math.hypot(it.x - a.x, it.y - a.y) : false);
      if (s) { a.target = s.id; a.st = 'fetch'; a.job = 'husk'; return; }
    }
    a.st = 'tend'; a.t = rr(4, 10);
    const pts = floorRegion(bc, 'mid'); const p = pts.length ? pick(pts) : [bc.cx, bc.cy];
    a.spot = [p[0], p[1] + 0.6];
    return;
  }
  if (a.st === 'fetch') {
    const it = itemById.get(a.target);
    if (!it || it.held) { a.st = ''; return; }
    seek(a, it.x, it.y, dt);
    if (Math.hypot(it.x - headX(a), it.y - headY(a)) < 1.6 + it.size * 0.4 || Math.hypot(it.x - a.x, it.y - a.y) < 1.3) {
      pickUp(a, it, IK_BROOD(it.kind) ? 'brood' : 'item');
      if (a.job === 'husk') { a.st = 'husk'; a.t = rr(2, 3.2); }
      else { a.st = 'carry'; emit('nurse', a.x, a.y); }
    }
  } else if (a.st === 'carry') {
    goField(a, 'el:' + bc.id); locomote(a, dt); progress(a, dt);
    if (a.fd <= 7) {
      const it = dropItem(a);
      if (it) {
        const reg = it.kind === IK.EGG ? 'eggs' : it.kind === IK.LARVA ? 'larvae' : 'pupae';
        placeIn(it, bc, reg);
        if (sortedPile(bc)) emit('sort', it.x, it.y);
      }
      a.st = '';
    }
  } else if (a.st === 'husk') {
    halt(a, 'feed', dt);
    if ((a.t -= dt) <= 0) {
      const it = dropItem(a);
      if (it) { removeItem(it); C.seeds = Math.max(0, C.seeds - 1); C.protein += 0.55; C.sugar += 0.35; }
      const h = addItem(IK.HUSK, a.x, a.y, { size: rr(0.8, 1.0), col: rnd() });
      settleOn(h, a.x, a.y - 0.5, EL[(plan[cellOf(a.x, a.y)] || 1) - 1]);
      h.loc = 'trash';
      a.st = '';
    }
  } else if (a.st === 'getfood') {
    // leafcutters pluck fungus; the others take a bite of the protein stored by the brood
    let tx, ty;
    if (W.sp.id === 'leafcutter') { const g = gardenChamber() || bc; const f = chamberFloor(g); const p = f.length ? f[Math.floor(f.length * 0.5)] : [g.cx, g.cy]; tx = p[0]; ty = p[1] + 0.5; }
    else { const cr = findItem((it) => it.kind === IK.CRUMB && it.ch === bc.id ? Math.hypot(it.x - a.x, it.y - a.y) : false); if (cr) { tx = cr.x; ty = cr.y; } else { const f = floorRegion(bc, 'store'); const p = f.length ? f[0] : [bc.cx, bc.cy]; tx = p[0]; ty = p[1] + 0.5; } }
    if (a.t <= 0 && a.t > -100) { seek(a, tx, ty, dt); if (Math.hypot(tx - a.x, ty - a.y) < 2.2) a.t = -101 - rr(0.8, 1.4); }
    else { halt(a, 'feed', dt); a.t += dt; if (a.t >= -101) { a.st = 'feed'; a.t = 0; a.food = 1; } }
  } else if (a.st === 'feed') {
    const it = itemById.get(a.target);
    if (!it || it.kind !== IK.LARVA) { a.st = ''; a.food = 0; return; }
    if (a.t === 0) {
      seek(a, it.x, it.y, dt);
      if (Math.hypot(it.x - headX(a), it.y - headY(a)) < 1.8 || Math.hypot(it.x - a.x, it.y - a.y) < 1.4) a.t = rr(1.2, 1.8);
    } else {
      faceTo(a, it.x, it.y, dt); halt(a, 'feed', dt);
      if ((a.t -= dt) <= 0.001) {
        it.hunger = 1; it.claim = 0; a.food = 0;
        if (W.sp.id === 'leafcutter') C.fungusFood = Math.max(0, (C.fungusFood || 0) - 0.2); else { C.protein = Math.max(0, C.protein - 0.25); trimCrumbs(); }
        emit('feedlarva', it.x, it.y);
        a.st = '';
      }
    }
  } else if (a.st === 'helpout') {
    const it = itemById.get(a.target);
    if (!it) { a.st = ''; return; }
    seek(a, it.x, it.y, dt);
    if (Math.hypot(it.x - a.x, it.y - a.y) < 2.2) { a.st = 'tearing'; a.t = rr(1.5, 2.4); }
  } else if (a.st === 'tearing') {
    const it = itemById.get(a.target);
    halt(a, 'feed', dt);
    if (!it) { a.st = ''; return; }
    faceTo(a, it.x, it.y, dt);
    if ((a.t -= dt) <= 0) { eclose(it, true); emit('cocoon', it.x, it.y); a.st = ''; }
  } else if (a.st === 'tend') {
    if (a.spot) { goPoint(a, a.spot[0], a.spot[1]); if (Math.hypot(a.spot[0] - a.x, a.spot[1] - a.y) > 1.5) { locomote(a, dt, 0.7); return; } }
    halt(a, a.actT % 5 < 2.5 ? 'groom' : 'idle', dt);
    if (a.act === 'groom' && a.actT > 1) emit('groom', a.x, a.y);
    if ((a.t -= dt) <= 0) a.st = '';
  }
}
function sortedPile(e) {
  let ex = 0, en = 0, lx = 0, ln = 0, px = 0, pn = 0;
  for (const it of ITEMS) {
    if (it.gone || it.held || it.ch !== e.id) continue;
    if (it.kind === IK.EGG) { ex += it.x; en++; } else if (it.kind === IK.LARVA) { lx += it.x; ln++; } else if (it.kind === IK.PUPA || it.kind === IK.COCOON) { px += it.x; pn++; }
  }
  return en > 2 && ln > 2 && pn > 1;
}
function trimCrumbs() {
  // the crumbs lying in the brood chamber show the protein store
  const want = Math.min(14, Math.ceil(C.protein));
  const crumbs = ITEMS.filter((it) => !it.gone && it.kind === IK.CRUMB && !it.held);
  for (let n = crumbs.length - 1; n >= want && n >= 0; n--) removeItem(crumbs[n]);
}

// ---- the queen and her court ----
function stepQueen(a, dt) {
  const qc = queenChamber();
  if (!a.spot) { const f = floorRegion(qc, 'mid'); const p = f.length ? f[Math.floor(f.length / 2)] : [qc.cx, qc.cy]; a.spot = [p[0], p[1] + 0.8]; }
  const d = Math.hypot(a.spot[0] - a.x, a.spot[1] - a.y);
  if (d > 2.5) { goPoint(a, a.spot[0], a.spot[1]); locomote(a, dt, 0.5); }
  else {
    halt(a, a.actT % 14 < 3 ? 'groom' : 'idle', dt);
    if (rnd() < dt * 0.15) a.h += rr(-0.6, 0.6);
    if (rnd() < dt * 0.05) a.spot = [clamp(a.spot[0] + rr(-3, 3), qc.bx0 + 4, qc.bx1 - 4), a.spot[1]];
  }
}
function stepCourt(a, dt) {
  const q = C.queen;
  if (!q || q.dead) { a.retask = 0; return; }
  if (!a.cang) a.cang = rnd() < 0.5 ? 0 : Math.PI;
  const ox = Math.cos(q.h + a.cang + 0.4 * Math.sin(simClock * 0.1 + a.seed)) * q.len * 0.75;
  const tx = q.x + ox, ty = q.y + 0.3;
  if (Math.hypot(tx - a.x, ty - a.y) > 1.6) seek(a, tx, ty, dt, 0.7);
  else {
    faceTo(a, q.x, q.y, dt);
    halt(a, a.actT % 6 < 2 ? 'antennate' : a.actT % 6 < 4 ? 'groom' : 'troph', dt);
    if (a.actT > 2) emit('court', q.x, q.y);
  }
}

// ---- refuse, the dead, droplets, gardens, guards, rest ----
function middenPt() { return [W.middenX, groundRawAt(W.middenX) + 0.6]; }
function stepMidden(a, dt) {
  if (a.st === '') {
    const it = findItem((o) => (IK_REFUSE(o.kind) && o.loc !== 'midden') ? Math.hypot(o.x - a.x, o.y - a.y) : false);
    if (!it) { a.retask = 0; a.task = 'rest'; return; }
    a.target = it.id; a.st = 'fetch'; it.claimT = simClock;
    return;
  }
  if (a.st === 'fetch') {
    const it = itemById.get(a.target);
    if (!it || it.held) { a.st = ''; return; }
    seek(a, it.x, it.y, dt);
    if (Math.hypot(it.x - headX(a), it.y - headY(a)) < 2 || Math.hypot(it.x - a.x, it.y - a.y) < 1.5) { pickUp(a, it, it.kind === IK.DEAD ? 'dead' : 'trash'); a.st = 'out'; if (it.kind === IK.DEAD) emit('undertaker', a.x, a.y); if (it.kind === IK.HUSK) emit('husk', a.x, a.y); }
  } else if (a.st === 'out') {
    const [mx, my] = middenPt();
    seek(a, mx, my, dt);
    if (a.carry && a.carry.k === 'dead') emit('undertaker', a.x, a.y);
    if (Math.abs(a.x - mx) < 3.5 && a.y > groundAt(a.x) - 0.3) {
      const it = dropItem(a);
      if (it) { it.zl = -rr(1.5, TH - 1.5); placeSurface(it, a.x + rr(-2.5, 2.5)); it.loc = 'midden'; emit('midden', a.x, a.y); }
      a.st = '';
    }
  }
}
function stepWater(a, dt) {
  if (a.st === '') {
    const d = findItem((o) => o.kind === IK.DROP ? Math.abs(o.x - a.x) + (o.crowd || 0) * 10 : false);
    if (!d) { a.retask = 0; a.task = 'rest'; return; }
    a.target = d.id; a.st = 'go'; d.crowd = (d.crowd || 0) + 1;
  }
  const d = itemById.get(a.target);
  if (!d) { a.st = ''; a.retask = 0; return; }
  if (a.st === 'go') {
    seek(a, d.x, d.y + 0.4, dt);
    if (Math.abs(a.x - d.x) < d.size + 1 && a.y > groundAt(a.x) - 0.3) { a.st = 'drink'; a.t = rr(2, 3.5); }
  } else if (a.st === 'drink') {
    faceTo(a, d.x, d.y, dt); halt(a, 'drink', dt);
    if (a.actT > 0.8) emit('drink', a.x, a.y);
    if ((a.t -= dt) <= 0) { d.amt -= 0.25; d.crowd = Math.max(0, (d.crowd || 1) - 1); if (d.amt <= 0) removeItem(d); a.st = ''; a.retask = 0; }
  }
}
function growFungus(e, n) {
  // the garden grows from the floor up and leaves headroom under the ceiling
  const cand = [];
  const top = e.cy + e.ry * 0.15;
  for (let k of e.cells) {
    if (mat[k] !== 0) continue;
    const i = k % GW, j = (k / GW) | 0, y = (j + 0.5) * CS;
    if (y > top) continue;
    const nb = (i > 0 && mat[k - 1] === M_FUNGUS) || (i < GW - 1 && mat[k + 1] === M_FUNGUS) || (j > 0 && (mat[k - GW] === M_FUNGUS || (mat[k - GW] !== 0 && !e.fung)));
    if (nb && nearOtherEl(k, e.id)) continue;
    if (nb) cand.push([k, y + rnd() * 1.5]);
  }
  cand.sort((p, q) => p[1] - q[1]);
  let grown = 0;
  for (let i = 0; i < Math.min(n, cand.length); i++) {
    const k = cand[i][0];
    // never seal an ant inside the garden
    if (antNearCell(k, 0.9)) continue;
    setCell(k, M_FUNGUS, Math.floor(rnd() * 255)); wet[k] = 0.8; grown++;
  }
  e.fung = (e.fung || 0) + grown;
  C.fungus += grown;
  return grown;
}
function nearOtherEl(k, id) {
  // within 3 mm of a tunnel or chamber that is not this garden: keep it open
  const i = k % GW, j = (k / GW) | 0;
  for (let dj = -6; dj <= 6; dj += 2) for (let di = -6; di <= 6; di += 2) {
    const ii = i + di, jj = j + dj;
    if (ii < 0 || jj < 0 || ii >= GW || jj >= GH) continue;
    const p = plan[jj * GW + ii];
    if (p && p !== id) return true;
  }
  return false;
}
function antNearCell(k, r) {
  const x = ((k % GW) + 0.5) * CS, y = (((k / GW) | 0) + 0.5) * CS;
  return !!nearAnts(x, y, r + 1.2, (b) => Math.hypot(b.x - x, b.y - y) < r + b.len * 0.18);
}
function stepGarden(a, dt) {
  if (W.sp.id !== 'leafcutter') { a.retask = 0; a.task = 'rest'; return; }
  if (a.st === '') {
    const lb = findItem((o) => o.kind === IK.LEAFBIT && o.loc === 'garden' && !o.claim ? Math.hypot(o.x - a.x, o.y - a.y) : false);
    if (lb) { lb.claim = a.id; a.target = lb.id; a.st = 'go'; return; }
    if (C.fungus > 900 && chance(0.25)) { a.st = 'spent'; return; }
    const g = gardenChamber() || queenChamber(); const f = chamberFloor(g); const p = f.length ? pick(f) : [g.cx, g.cy];
    a.spot = [p[0], p[1] + 0.5]; a.st = 'tend'; a.t = rr(5, 12);
    return;
  }
  if (a.st === 'go') {
    const it = itemById.get(a.target);
    if (!it) { a.st = ''; return; }
    seek(a, it.x, it.y, dt);
    if (Math.hypot(it.x - a.x, it.y - a.y) < 2) { a.st = 'chew'; a.t = rr(2.5, 4); }
  } else if (a.st === 'chew') {
    const it = itemById.get(a.target);
    halt(a, 'cut', dt);
    if (!it) { a.st = ''; return; }
    faceTo(a, it.x, it.y, dt);
    if ((a.t -= dt) <= 0) {
      const e = EL[(it.ch || 1) - 1] || gardenChamber() || queenChamber();
      removeItem(it);
      growFungus(e.kind === 'chamber' ? e : queenChamber(), ri(5, 9));
      C.fungusFood = (C.fungusFood || 0) + 1.2;
      emit('garden', a.x, a.y);
      a.st = '';
    }
  } else if (a.st === 'spent') {
    // carry a bite of old garden out to the refuse dump
    let k = -1;
    for (const e of EL) { if (!e.fung) continue; for (const c of e.cells) { if (mat[c] === M_FUNGUS && mat[c + GW] === 0 && hash2(c, simClock | 0) < 0.02) { k = c; break; } } if (k >= 0) break; }
    if (k < 0) { a.st = ''; return; }
    const e = elOf(k); if (e) e.fung = Math.max(0, (e.fung || 0) - 1);
    setCell(k, 0); C.fungus = Math.max(0, C.fungus - 1);
    a.carry = { k: 'pellet', m: M_REFUSE, n: 3, tint: 60, wet: 0.4 }; a.st = 'dumpout';
  } else if (a.st === 'dumpout') {
    const [mx, my] = middenPt();
    seek(a, mx, my, dt);
    if (Math.abs(a.x - mx) < 4 && a.y > groundAt(a.x) - 0.3) { deposit(a, M_REFUSE, 3, 60 + ri(0, 40), 0.4); a.carry = null; emit('refuse', a.x, a.y); a.st = ''; }
  } else if (a.st === 'tend') {
    if (a.spot && Math.hypot(a.spot[0] - a.x, a.spot[1] - a.y) > 1.5) seek(a, a.spot[0], a.spot[1], dt, 0.6);
    else halt(a, a.actT % 4 < 2 ? 'groom' : 'idle', dt);
    if ((a.t -= dt) <= 0) a.st = '';
  }
}
function stepRide(a, dt) {
  const c = antById.get(a.hitch);
  if (!c || c.dead || !c.carry || c.carry.k !== 'leafbit') { a.hitch = 0; a.task = 'garden'; a.st = ''; if (c) c.rider = 0; return; }
  a.x = c.x; a.y = c.y; a.h = c.h; a.v = 0; a.act = 'ride';
}
function stepGuard(a, dt) {
  if (!a.spot || a.st === '') {
    const ex = W.entranceX, gy = groundAt(ex);
    a.spot = chance(0.6) ? [ex + rr(-6, 6), groundRawAt(ex + 4) + 0.6] : [ex + rr(-1, 1), gy - rr(4, 9)];
    a.st = 'go'; a.t = rr(10, 25);
  }
  if (Math.hypot(a.spot[0] - a.x, a.spot[1] - a.y) > 2) seek(a, a.spot[0], a.spot[1], dt, 0.8);
  else { halt(a, a.actT % 7 < 2 ? 'antennate' : 'idle', dt); if (W.sp.id === 'carpenter' && a.caste === 'major') emit('major', a.x, a.y); }
  if ((a.t -= dt) <= 0) a.st = '';
}
function restSpot(a) {
  const pool = EL.filter((e) => e.kind === 'chamber' && elDugFrac(e) > 0.6 && e.role !== 'granary');
  const e = pool.length ? pick(pool) : queenChamber();
  const f = chamberFloor(e);
  const p = f.length ? pick(f) : [e.cx, e.cy];
  return [p[0], p[1] + 0.6];
}
function stepRest(a, dt) {
  if (!a.spot || a.st === '') { a.spot = restSpot(a); a.st = 'go'; a.t = rr(8, 25); }
  if (a.st === 'go') {
    seek(a, a.spot[0], a.spot[1], dt, 0.75);
    if (Math.hypot(a.spot[0] - a.x, a.spot[1] - a.y) < 2.5) a.st = 'still';
  } else {
    halt(a, a.actT % 9 < 2.4 ? 'groom' : 'idle', dt);
    if (a.act === 'groom' && a.actT % 9 > 1) emit('groom', a.x, a.y);
    if (rnd() < dt * 0.1) a.h += rr(-0.8, 0.8);
    if ((a.t -= dt) <= 0) a.st = '';
  }
}
function stepReplete(a, dt) {
  const rc = chamberFor('replete');
  if (!rc) { a.task = 'rest'; a.st = ''; return; }
  if (a.st === '' || a.st === 'go') {
    if (!a.spot) {
      const ceil = chamberCeil(rc).filter((p) => !ANTS.some((b) => b !== a && b.task === 'replete' && b.spot && Math.abs(b.spot[0] - p[0]) < 3.2));
      if (!ceil.length) { a.task = 'rest'; a.st = ''; return; }
      const p = ceil[Math.floor(rnd() * ceil.length)];
      a.spot = [p[0], p[1] - 0.6];
    }
    a.st = 'go';
    seek(a, a.spot[0], a.spot[1], dt, 0.6);
    if (Math.hypot(a.spot[0] - a.x, a.spot[1] - a.y) < 1.2) { a.st = 'hang'; emit('replete', a.x, a.y); }
  } else {
    // hanging: holds still under the ceiling; swells as foragers fill it, shrinks when the colony draws on it
    a.v = 0; a.act = 'hang';
    a.x += (a.spot[0] - a.x) * Math.min(1, dt * 2); a.y += (a.spot[1] - a.y) * Math.min(1, dt * 2);
    if (a.swell > 0.25) emit('replete', a.x, a.y);
  }
}

// ---- meeting ----
function meet(a, dt) {
  if (a.cool > 0) { a.cool -= dt; return; }
  if (a.act !== 'walk' || a.v < 0.5 || a.carry || a.task === 'queen') return;
  const b = nearAnts(a.x, a.y, Math.max(1.4, a.len * 0.45), (o) => o !== a && o.act === 'walk' && o.cool <= 0 && !o.carry && o.task !== 'queen' && Math.cos(o.h - a.h) < -0.3);
  if (b && chance(0.06)) {
    a.cool = b.cool = rr(6, 14);
    a.lock = b.lock = rr(0.7, 1.2); a.lockAct = b.lockAct = 'antennate';
    emit('antennate', a.x, a.y);
  } else a.cool = 0.4;
}

function antStep(a, dt) {
  a.actT += dt;
  if (a.hitch) { stepRide(a, dt); return; }
  if (a.lock > 0) { // brief stops (meeting, being fed) override the task
    a.lock -= dt;
    if (a.lockAct) { halt(a, a.lockAct, dt); if (a.lock <= 0) a.lockAct = null; return; }
  }
  const prevAct = a.act;
  if (a.task !== 'queen' && a.task !== 'replete' && a.task !== 'ride') { a.retask -= dt; if (a.retask <= 0 && !a.carry && (a.st === '' || a.st === 'still' || a.st === 'tend' || a.st === 'out' || a.st === 'patrol' || a.st === 'go')) retask(a); }
  switch (a.task) {
    case 'queen': stepQueen(a, dt); break;
    case 'replete': stepReplete(a, dt); break;
    case 'dig': stepDig(a, dt); break;
    case 'forage': stepForage(a, dt); break;
    case 'nurse': stepNurse(a, dt); break;
    case 'court': stepCourt(a, dt); break;
    case 'midden': stepMidden(a, dt); break;
    case 'garden': stepGarden(a, dt); break;
    case 'guard': stepGuard(a, dt); break;
    case 'water': stepWater(a, dt); break;
    case 'ride': stepRide(a, dt); break;
    default: stepRest(a, dt);
  }
  if (a.act !== prevAct) a.actT = 0;
  unbury(a);
  meet(a, dt);
  // mandibles open while working, gaster swells a little with a full crop
  const mt = a.act === 'dig' || a.act === 'cut' || a.act === 'bite' ? 0.5 + 0.5 * Math.sin(a.actT * 13) : a.carry ? 0.55 : a.act === 'feed' || a.act === 'troph' ? 0.35 : 0.05;
  a.mand += (mt - a.mand) * Math.min(1, dt * 10);
}

// rendering frame for an ant: position on the channel surface, forward and up vectors
const _P = { x: 0, y: 0, z: 0, fx: 1, fy: 0, fz: 0, ux: 0, uy: 0, uz: 1 };
function surfacePose(x, y, h, lane, len, P) {
  const o = smooth(-2.5, 0.5, y - groundAt(x));
  const d = depthAt(x, y), e = 0.3;
  const ddx = (depthAt(x + e, y) - depthAt(x - e, y)) / (2 * e), ddy = (depthAt(x, y + e) - depthAt(x, y - e)) / (2 * e);
  let nx = ddx * (1 - o), ny = ddy * (1 - o), nz = 1 - o;
  if (o > 0) { sdfGrad(x, y, G2); nx += G2[0] * o; ny += G2[1] * o; }
  let l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
  const z = lerp(-d, lane, o), clr = len * 0.11;
  // never let the body poke through the front glass: a dorsal-view ant is as thick as its gaster
  const front = 0.25 + len * (0.07 + 0.11 * Math.max(nz, 0));
  P.x = x + nx * clr; P.y = y + ny * clr; P.z = Math.min(-front, z + nz * clr);
  let fx = Math.cos(h), fy = Math.sin(h), fz = -(ddx * fx + ddy * fy) * (1 - o);
  const dp = fx * nx + fy * ny + fz * nz; fx -= nx * dp; fy -= ny * dp; fz -= nz * dp;
  l = Math.hypot(fx, fy, fz);
  if (l < 1e-4) { fx = -ny; fy = nx; fz = 0; l = Math.hypot(fx, fy) || 1; }
  P.fx = fx / l; P.fy = fy / l; P.fz = fz / l; P.ux = nx; P.uy = ny; P.uz = nz;
  return P;
}

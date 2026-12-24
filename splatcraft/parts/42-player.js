/* =========================================================================
   Rules, part 2: the player. Moving through a smooth world, hitting, digging,
   chopping, eating, carrying.
   ========================================================================= */
let G = null;                                            // the running game
const IN = { mx: 0, mz: 0, jump: false, sprint: false, use: false, alt: false, dodge: false, down: false };
const EYE_H = 1.62, BODY = [[.34, .33], [.92, .33], [1.46, .31]];
const newPlayer = () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, hp: 100, max: 100, ground: false, water: 0, lava: false, fly: false, air: 0, jumps: 0, coy: 0, slots: new Array(32).fill(null), sel: 0, armour: null, lamp: null, cool: 0, swing: null, draw: 0, eat: 0, block: 0, hurtT: 99, dodge: 0, dodgeCd: 0, buffs: {}, frac: {}, bob: 0, step: 0, climb: 0, dead: 0, stuck: 0, slow: 0, land: 0, look: null });

/* ---- pushing a ball out of everything solid ---- */
const PV = [0, 0, 0];
/* the ball is tested at fourteen points on its skin: in a narrow hole the field's own distance is too blunt to trust */
const SKIN = []; for (const v of [[0, -1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0], [1, -1, 1], [-1, -1, 1], [1, -1, -1], [-1, -1, -1], [1, 1, 1], [-1, 1, 1], [1, 1, -1], [-1, 1, -1]]) SKIN.push(vnorm(v));
function pushLand(o, r, cb) {
  const s0 = sampleS(o[0], o[1], o[2]); if (s0 < 8) return false; let best = 128, bi = -1; if (s0 > 200) { o[1] += .12; cb(0, 1, 0); return true; }
  for (let i = 0; i < 14; i++) { const d = SKIN[i], s = sampleS(o[0] + d[0] * r, o[1] + d[1] * r, o[2] + d[2] * r); if (s > best) { best = s; bi = i; } } if (bi < 0) return false;
  const d = SKIN[bi], g = gradS(o[0] + d[0] * r, o[1] + d[1] * r, o[2] + d[2] * r, .22); let nx = GR[0], ny = GR[1], nz = GR[2]; if (g < .06 || nx * d[0] + ny * d[1] + nz * d[2] > .25) { nx = -d[0]; ny = -d[1]; nz = -d[2]; } const p = Math.min((best - 128) / 128 / clamp(g, .4, 1.6), .3); o[0] += nx * p; o[1] += ny * p; o[2] += nz * p; cb(nx, ny, nz); return true;
}
function pushBox(o, r, b, cb) {
  const dx = o[0] - b.c[0], dy = o[1] - b.c[1], dz = o[2] - b.c[2]; if (dx * dx + dy * dy + dz * dz > (b.R + r) * (b.R + r)) return false; const L = [0, 0, 0], C = [0, 0, 0]; let inside = true;
  for (let k = 0; k < 3; k++) { const a = b.ax[k]; L[k] = dx * a[0] + dy * a[1] + dz * a[2]; C[k] = clamp(L[k], -b.h[k], b.h[k]); if (C[k] !== L[k]) inside = false; }
  let n; if (inside) { let m = 1e9, w = 0; for (let k = 0; k < 3; k++) { const q = b.h[k] - Math.abs(L[k]); if (q < m) { m = q; w = k; } } const s = L[w] < 0 ? -1 : 1; n = vmul(b.ax[w], s); const p = Math.min(.4, m + r); o[0] += n[0] * p; o[1] += n[1] * p; o[2] += n[2] * p; cb(n[0], n[1], n[2]); return true; }
  const e = [L[0] - C[0], L[1] - C[1], L[2] - C[2]], l = hyp3(e[0], e[1], e[2]); if (l >= r) return false; n = [0, 0, 0]; for (let k = 0; k < 3; k++) for (let q = 0; q < 3; q++) n[q] += b.ax[k][q] * e[k] / l; const p = r - l; o[0] += n[0] * p; o[1] += n[1] * p; o[2] += n[2] * p; cb(n[0], n[1], n[2]); return true;
}
/* standing trunks and stones as upright posts, listed once per column */
function solidsOf(c) { if (c.posts) return c.posts; const L = c.posts = []; for (let k = 0; k < c.np; k++) { const i = k * 8, D = PROPS[c.props[i + 3]]; if (c.off[k] || !D.rad) continue; L.push([c.props[i], c.props[i + 1], c.props[i + 2], D.rad * c.props[i + 5], D.tree ? 4.5 : D.key === 'CACTUS' ? 2 : .8, k]); } return L; }
function pushPosts(o, r, cb) {
  const cx = Math.floor(o[0] / CW), cz = Math.floor(o[2] / CW); let any = false;
  for (let z = cz - 1; z <= cz + 1; z++) for (let x = cx - 1; x <= cx + 1; x++) { const c = colAt(x, z); if (!c || !c.np) continue; for (const p of solidsOf(c)) { const dx = o[0] - p[0], dz = o[2] - p[2], R = p[3] + r, d2 = dx * dx + dz * dz; if (d2 >= R * R || o[1] < p[1] - .3 || o[1] > p[1] + p[4]) continue; const d = Math.sqrt(d2) || .01, q = R - d; o[0] += dx / d * q; o[2] += dz / d * q; cb(dx / d, 0, dz / d); any = true; } } return any;
}
const collideAll = (o, r, cb) => { pushLand(o, r, cb); pushPosts(o, r, cb); if (G) { for (const p of piecesNear(o[0], o[2])) { if (p.open || p.gone) continue; for (const b of p.boxes) pushBox(o, r, b, cb); } for (const m of G.solids) pushBox(o, r, m, cb); } };

function moveBody(P, dt, wx, wz) {                       // P has x y z vx vy vz; spheres from BODY
  const was = P.ground, n = Math.max(1, Math.ceil(Math.max(Math.abs(P.vx), Math.abs(P.vy), Math.abs(P.vz)) * dt / .14)), h = dt / n; let ground = false, gn = [0, 1, 0], wall = null;
  if (was && !wx && !wz && Math.abs(P.vx) + Math.abs(P.vz) < .35 && P.vy <= 0) {                 // standing still stays still, on any slope a foot can hold
    const o = [P.x, P.y + BODY[0][0] - .05, P.z]; let hit = false; collideAll(o, BODY[0][1], (x, y) => { if (y > .5) hit = true; }); if (hit) { const q = [P.x, P.y + BODY[1][0], P.z], x0 = q[0], z0 = q[2]; collideAll(q, BODY[1][1], () => { }); P.x += q[0] - x0; P.z += q[2] - z0; P.vx = P.vz = 0; P.vy = 0; return null; }
  }
  for (let s = 0; s < n; s++) {
    P.x += P.vx * h; P.y += P.vy * h; P.z += P.vz * h;
    for (let it = 0; it < 3; it++) { let any = false; for (const [oy, r] of BODY) { const o = [P.x, P.y + oy, P.z]; collideAll(o, r, (nx, ny, nz) => { any = true; if (ny > .55) { ground = true; gn = [nx, ny, nz]; } else if (ny > -.3) wall = [nx, ny, nz]; const v = P.vx * nx + P.vy * ny + P.vz * nz; if (v < 0) { if (ny > .55) { P.vy -= v * ny; if (P.vy < 0 && !G.flat) P.vy = Math.max(P.vy, -.5); } else { P.vx -= v * nx; P.vy -= v * ny * (ny < 0 ? 1 : .6); P.vz -= v * nz; } } }); P.x = o[0]; P.y = o[1] - oy; P.z = o[2]; } if (!any) break; }
  }
  if (was && !ground && P.vy <= 0.01 && !P.water) {         // keep the feet on ground that falls away
    for (let d = .06; d <= .42; d += .06) { const o = [P.x, P.y + BODY[0][0] - d, P.z]; let hit = false; collideAll(o, BODY[0][1], (x, y) => { if (y > .55) hit = true; }); if (hit) { P.y -= d - .04; ground = true; break; } }
  }
  if (ground && !was) { P.landV = -P.vy; } P.ground = ground; P.gn = gn; return wall;
}

/* ---- each step of the player ---- */
const eyeOf = P => [P.x, P.y + EYE_H + (P.eyeOff || 0), P.z];
const lookOf = P => [Math.sin(P.yaw) * Math.cos(P.pitch), Math.sin(P.pitch), Math.cos(P.yaw) * Math.cos(P.pitch)];
function speedOf(P) { let v = IN.sprint ? 6.7 : 4.4; if (P.buffs.swift > 0) v *= 1.22; if (P.slow > 0) v *= .45; if (P.draw > .1 || P.eat > 0) v *= .6; if (P.block > 0) v *= .55; return v; }
function stepPlayer(dt) {
  const P = G.P; P.hurtT += dt; P.cool -= dt; P.dodgeCd -= dt; P.slow = Math.max(0, P.slow - dt); P.land = Math.max(0, P.land - dt * 3); for (const k in P.buffs) if ((P.buffs[k] -= dt) <= 0) delete P.buffs[k];
  if (P.dead > 0) { P.dead += dt; return; } if (G.ride) { rideStep(dt); handsStep(dt); return; }
  const fx = Math.sin(P.yaw), fz = Math.cos(P.yaw), rx = -fz, rz = fx; let mx = IN.mx, mz = IN.mz; const l = hyp2(mx, mz); if (l > 1) { mx /= l; mz /= l; } if (P.stuck > 0) { P.stuck -= dt; mx = mz = 0; }
  const wx = fx * mz + rx * mx, wz = fz * mz + rz * mx;                 // mx right, mz forward
  const chest = fluidAt(P.x, P.y + .95, P.z), feet = chest || fluidAt(P.x, P.y + .25, P.z), wasW = P.water; P.water = chest ? 2 : feet ? 1 : 0; P.lava = !!(feet && feet[1]); if (P.water === 2 && wasW < 2 && P.vy < -3) { HOOK.snd('splash', P.x, P.y, P.z, clamp(-P.vy / 10, .3, 1)); HOOK.fx('splash', P.x, feet[0], P.z, 1); }
  if (P.lava) { hurtPlayer(26 * dt, null, 'lava', true); P.vy = Math.max(P.vy, 2.5); }
  if (P.fly) {
    const sp = IN.sprint ? 22 : 10, k = Math.min(1, dt * 9); P.vx += (wx * sp - P.vx) * k; P.vz += (wz * sp - P.vz) * k; P.vy += (((IN.jump ? 1 : 0) - (IN.down ? 1 : 0)) * sp * .75 - P.vy) * k; P.ground = false; if (IN.ghost) { P.x += P.vx * dt; P.y += P.vy * dt; P.z += P.vz * dt; } else moveBody(P, dt, 1, 1); P.y = clamp(P.y, YMIN + 2, 62); P.ground = false; stepBob(P, dt); handsStep(dt); return;
  }
  if (P.dodge > 0) { P.dodge -= dt; }
  else {
    const sp = speedOf(P) * (P.water === 2 ? .62 : P.water ? .82 : 1), a = P.ground ? 11 : P.water === 2 ? 4 : 3.2, k = Math.min(1, a * dt); P.vx += (wx * sp - P.vx) * k; P.vz += (wz * sp - P.vz) * k;
    if (IN.dodge && P.dodgeCd <= 0 && P.water < 2) { const d = hyp2(wx, wz) > .2 ? [wx / hyp2(wx, wz), wz / hyp2(wx, wz)] : [-fx, -fz]; P.dodge = .26; P.dodgeCd = .85; P.vx = d[0] * 11.5; P.vz = d[1] * 11.5; if (P.ground) P.vy = 1.2; HOOK.snd('dodge', P.x, P.y, P.z, .6); } IN.dodge = false;
  }
  /* ladders */
  let lad = false; for (const p of piecesNear(P.x, P.z)) if (p.d.climb) { const b = p.boxes[0], dx = P.x - b.c[0], dz = P.z - b.c[2]; if (hyp2(dx, dz) < .75 && P.y > p.y - .4 && P.y < p.y + 2.1) lad = true; }
  if (lad && (mz > .2 || IN.jump) && !IN.down) { P.vy = 3.1; P.ground = false; P.climb = .2; } else if (lad) { P.vy = Math.max(P.vy, IN.down ? -3 : -.6); P.climb = .2; }
  else if (P.water === 2) { const top = chest[0], want = top - .92 - P.y; P.vy += (-1.2 + (IN.jump ? 9 : 0) - (IN.down ? 9 : 0) + clamp(want * 3, -2, 2) + lookOf(P)[1] * mz * 9 - P.vy * 2.6) * dt; if (IN.jump && want < .25) { P.vy = Math.max(P.vy, 1.2); if (nearLedge(P, wx, wz)) P.vy = 5.2; } }
  else P.vy = Math.max(P.vy - 21 * dt, -38);
  P.climb = Math.max(0, P.climb - dt); P.coy = P.ground ? .12 : P.coy - dt; if (P.ground) P.jumps = 0; if (!IN.jump) P.jheld = false;
  if (IN.jump && !P.jheld && P.water < 2 && !lad) { if (P.coy > 0) { P.vy = 7.5; P.ground = false; P.coy = 0; P.jheld = true; P.jumps = 1; HOOK.snd('jump', P.x, P.y, P.z, .4); } else if (P.jumps === 1 && hasItem('sealroot')) { P.vy = 7.8; P.jumps = 2; P.jheld = true; HOOK.snd('roots', P.x, P.y, P.z, .5); HOOK.fx('roots', P.x, P.y, P.z, 1); } }
  const vy0 = P.vy, was = P.ground; moveBody(P, dt, wx, wz); if (P.ground && !was && P.air > .25) { P.land = clamp(-vy0 / 14, .1, 1); HOOK.snd('land', P.x, P.y, P.z, clamp(-vy0 / 16, .15, 1), matNear(P.x, P.y - .1, P.z)); if (vy0 < -12) HOOK.fx('dust', P.x, P.y, P.z, clamp(-vy0 / 20, .4, 1.2)); } P.air = P.ground ? 0 : P.air + dt;
  if (P.y < YMIN - 5) { P.y = 30; } stepBob(P, dt);
  if (P.hurtT > 9 && P.hp < P.max) P.hp = Math.min(P.max, P.hp + dt * 1.3); if (P.regen > 0) { const q = Math.min(P.regen, 42 * dt); P.regen -= q; P.hp = Math.min(P.max, P.hp + q); }
  G.stat.walk += hyp2(P.vx, P.vz) * dt; if (P.y < G.stat.deep) G.stat.deep = P.y; handsStep(dt);
}
function nearLedge(P, wx, wz) { const x = P.x + wx * .7, z = P.z + wz * .7; return hyp2(wx, wz) > .2 && solid(x, P.y + .6, z) && !solid(x, P.y + 1.9, z); }
function stepBob(P, dt) { const v = hyp2(P.vx, P.vz); if (P.ground && v > .6) { P.bob += v * dt; if (P.bob - P.step > (v > 5.4 ? 2.15 : 1.55)) { P.step = P.bob; HOOK.snd('step', P.x, P.y, P.z, v > 5.4 ? .5 : .3, onPiece(P) || matNear(P.x, P.y - .1, P.z)); } } else if (P.water === 2 && v > 1 && (P.bob += v * dt * .6) - P.step > 2) { P.step = P.bob; HOOK.snd('swim', P.x, P.y, P.z, .3); } }
function onPiece(P) { for (const p of piecesNear(P.x, P.z)) for (const b of p.boxes) if (Math.abs(P.y - (b.c[1] + b.h[1])) < .25 && hyp2(P.x - b.c[0], P.z - b.c[2]) < b.R) return /stone|brick|battle/.test(p.d.key) ? MT.STONE : -1; return 0; }

/* ---- harm and healing ---- */
function hurtPlayer(d, src, how, quiet) {
  const P = G.P; if (P.dead || G.mode === 'build' || P.god || G.ended === 1) return 0; if (!quiet && P.dodge > .02) { HOOK.fx('miss', P.x, P.y + 1, P.z, 1); return 0; } let a = d * (how === 'lava' ? 1 : G.diff === 0 ? .4 : G.diff === 2 ? 1.35 : 1);
  if (src && P.block > 0) { const v = vnorm([src.x - P.x, 0, src.z - P.z]), f = lookOf(P); if (v[0] * f[0] + v[2] * f[2] > .25) { const perfect = P.block < .26; a *= perfect ? 0 : .3; HOOK.snd('block', P.x, P.y + 1, P.z, perfect ? 1 : .7); HOOK.fx('spark', P.x + f[0] * .7, P.y + 1.3, P.z + f[2] * .7, perfect ? 2 : 1); if (perfect && src.stagger !== undefined) { src.stagger = 1.6; G.stat.parry++; } } }
  if (how !== 'lava') { const ar = P.armour ? ITEMS[P.armour.k].cut : 0; a *= 1 - ar; if (P.buffs.tough > 0) a *= .67; if (hasItem('sealstone')) a *= .8; } if (a <= 0) return 0;
  P.hp -= a; P.hurtT = 0; P.eat = 0; HOOK.hurt(a, src, how); if (P.hp <= 0) killPlayer(src, how); return a;
}
function healPlayer(n, fast) { const P = G.P; P.regen = Math.min(P.max, (P.regen || 0) + n); }

/* ---- the bag ---- */
const slotN = (k) => { let n = 0; for (const s of G.P.slots) if (s && s.k === k) n += s.n; return n; };
const hasItem = k => { if (!G) return false; const P = G.P; if (P.armour && P.armour.k === k) return true; if (P.lamp && P.lamp.k === k) return true; for (const s of P.slots) if (s && s.k === k) return true; return false; };
const heldItem = () => { const s = G.P.slots[G.P.sel]; return s ? ITEMS[s.k] : HAND; };
function giveItem(k, n, quiet) {                         // returns what did not fit
  const it = ITEMS[k], P = G.P; let left = n; if (n <= 0) return 0; if (it.type === 'armour' && !P.armour) { P.armour = { k, n: 1 }; left--; } else if (it.worn && !P.lamp) { P.lamp = { k, n: 1 }; left--; }
  for (const s of P.slots) if (left > 0 && s && s.k === k && s.n < it.max) { const q = Math.min(left, it.max - s.n); s.n += q; left -= q; }
  const tool = it.type === 'tool' || it.type === 'lamp' || it.type === 'food'; for (let i = tool ? 0 : 8; i < 32 && left > 0; i++) if (!P.slots[i]) { const q = Math.min(left, it.max); P.slots[i] = { k, n: q }; left -= q; } for (let i = 0; i < 32 && left > 0; i++) if (!P.slots[i]) { const q = Math.min(left, it.max); P.slots[i] = { k, n: q }; left -= q; }
  const got = n - left; if (got > 0) { G.found[k] = (G.found[k] || 0) + got; if (!quiet) HOOK.gain(k, got); HOOK.changed(); questTick(); } if (left > 0 && !(G.t - G.fullT < 5)) { G.fullT = G.t; HOOK.toast('Your bag is full'); } return left;
}
function takeItem(k, n) { if (G.mode === 'build') return true; if (slotN(k) < n) return false; let left = n; const S = G.P.slots; for (let i = 31; i >= 0 && left > 0; i--) if (S[i] && S[i].k === k) { const q = Math.min(left, S[i].n); S[i].n -= q; left -= q; if (!S[i].n) S[i] = null; } HOOK.changed(); return true; }
const canPay = need => { if (G.mode === 'build') return true; for (const k in need) if (slotN(k) < need[k]) return false; return true; };
const pay = need => { if (!canPay(need)) return false; for (const k in need) takeItem(k, need[k]); return true; };
function gainVol(gain, x, y, z) {                        // cubic metres dug -> whole pieces in the bag, the rest is remembered
  const P = G.P; for (let m = 1; m < MATS.length; m++) { if (gain[m] <= 0) continue; const k = MATS[m].item; if (!ITEMS[k]) continue; const v = (P.frac[k] || 0) + gain[m] / UNIT, n = Math.floor(v + 1e-6); P.frac[k] = v - n; G.stat.dug += gain[m]; if (n > 0) { const left = giveItem(k, n); if (left > 0 && MATS[m].ore && x !== undefined) drop(k, left, x, y, z); if (m === MT.GRAVEL && G.rnd() < .10 * n) giveItem('flint', 1); } }
}
function craft(r, times) { if (!r) return false; if (r.at && !nearStation(r.at) && G.mode !== 'build') { HOOK.toast('You need ' + STATION[r.at]); return false; } let n = 0; for (let i = 0; i < (times || 1); i++) { if (!pay(r.need)) break; giveItem(r.out, r.n); G.made[r.out] = (G.made[r.out] || 0) + r.n; n++; } if (n) { HOOK.snd(r.at === 'anvil' ? 'forge' : r.at === 'fire' ? 'sizzle' : r.at === 'kiln' ? 'smelt' : 'craft', G.P.x, G.P.y, G.P.z, .7); questTick(); } else HOOK.toast('Not enough material'); return n > 0; }
function nearStation(at) { const P = G.P; for (const p of G.stations) if (p.d.at === at && !p.gone && hyp3(p.x - P.x, p.y - P.y, p.z - P.z) < 5.5) return p; return null; }

/* ---- what the crosshair is on ---- */
function rayBall(o, d, x, y, z, r) { const ex = x - o[0], ey = y - o[1], ez = z - o[2], t = ex * d[0] + ey * d[1] + ez * d[2]; if (t < 0) return null; const q = ex * ex + ey * ey + ez * ez - t * t; if (q > r * r) return null; return Math.max(0, t - Math.sqrt(r * r - q)); }
function rayBox(o, d, b) { let t0 = 0, t1 = 1e9, ax = 0, sg = 1; const e = [o[0] - b.c[0], o[1] - b.c[1], o[2] - b.c[2]]; for (let k = 0; k < 3; k++) { const a = b.ax[k], p = e[0] * a[0] + e[1] * a[1] + e[2] * a[2], v = d[0] * a[0] + d[1] * a[1] + d[2] * a[2], h = b.h[k]; if (Math.abs(v) < 1e-6) { if (Math.abs(p) > h) return null; continue; } let a0 = (-h - p) / v, a1 = (h - p) / v, s = -1; if (a0 > a1) { const q = a0; a0 = a1; a1 = q; s = 1; } if (a0 > t0) { t0 = a0; ax = k; sg = s; } if (a1 < t1) t1 = a1; if (t0 > t1) return null; } return { t: t0, n: vmul(b.ax[ax], sg) }; }
function rayPost(o, d, p, extra) { const r = p[3] + (extra || 0), ex = o[0] - p[0], ez = o[2] - p[2], a = d[0] * d[0] + d[2] * d[2]; if (a < 1e-6) return null; const b = ex * d[0] + ez * d[2], c = ex * ex + ez * ez - r * r, q = b * b - a * c; if (q < 0) return null; const t = (-b - Math.sqrt(q)) / a; if (t < 0) return null; const y = o[1] + d[1] * t; return y > p[1] - .2 && y < p[1] + p[4] ? t : null; }
function lookAt(reach, o, d, skipMobs) {
  const P = G.P; o = o || eyeOf(P); d = d || lookOf(P); let best = null; const put = (t, x) => { if (t !== null && t <= reach && (!best || t < best.t)) { x.t = t; x.p = vmad(o, d, t); best = x; } };
  const h = castLand(o, d, reach); if (h) best = { kind: 'land', t: h.t, p: h.p, n: h.n };
  const cx = Math.floor(o[0] / CW), cz = Math.floor(o[2] / CW), R = reach > 9 ? 0 : 1;
  if (R) for (let z = cz - 1; z <= cz + 1; z++) for (let x = cx - 1; x <= cx + 1; x++) { const c = colAt(x, z); if (!c || !c.np) continue; const p = c.props; for (let k = 0, i = 0; k < c.np; k++, i += 8) { if (c.off[k] === 1) continue; const D = PROPS[p[i + 3]], dx = p[i] - o[0], dz = p[i + 2] - o[2]; if (dx * dx + dz * dz > (reach + 1.5) * (reach + 1.5)) continue; if (D.tree) put(rayPost(o, d, [p[i], p[i + 1], p[i + 2], D.rad * p[i + 5], 4.5], .06), { kind: 'prop', c, k, id: p[i + 3] }); else if (p[i + 3] !== PR.STALAG && p[i + 3] !== PR.ROOTS && c.off[k] !== 2) { const s = p[i + 5], big = p[i + 3] === PR.BUSH || p[i + 3] === PR.BERRY || p[i + 3] === PR.LOG ? .46 : p[i + 3] === PR.CACTUS ? .4 : .27; put(rayBall(o, d, p[i], p[i + 1] + (big > .4 ? .38 : .16) * s, p[i + 2], big * s), { kind: 'prop', c, k, id: p[i + 3] }); } } }
  for (const p of piecesNear(o[0], o[2], reach > 9 ? 0 : 2)) { if (p.gone) continue; if (!p.boxes.length || p.open) put(rayBall(o, d, p.x, p.y + (p.d.key === 'torch' ? .9 : p.d.door ? 1 : .15), p.z, p.d.key === 'torch' ? .3 : .5), { kind: 'piece', piece: p, n: [0, 1, 0] }); else for (const b of p.boxes) { const q = rayBox(o, d, b); if (q) put(q.t, { kind: 'piece', piece: p, n: q.n }); } }
  if (!skipMobs) for (const m of G.mobs) { if (m.dead) continue; for (const s of hitBalls(m)) put(rayBall(o, d, s[0], s[1], s[2], s[3]), { kind: 'mob', mob: m, part: s[4] }); }
  for (const f of G.fixtures) if (Math.abs(f.x - o[0]) < reach + 4 && Math.abs(f.z - o[2]) < reach + 4) put(rayBall(o, d, f.x, f.y + f.h * .5, f.z, f.r), { kind: 'fix', fix: f }); return best;
}

/* ---- hands: swinging, drawing, eating, blocking ---- */
function handsStep(dt) {
  const P = G.P, it = heldItem(), T = it.type; if (G.ui) { P.draw = 0; P.eat = 0; P.block = 0; return; }
  if (P.swing) { const s = P.swing; s.t += dt; if (!s.done && s.t >= s.dur * .42) { s.done = true; strike(s.it); } if (s.t >= s.dur) P.swing = null; }
  if (G.build) return;
  if (it.tool === 'bow') { if (IN.use && (slotN('arrow') || slotN('emberarrow') || G.mode === 'build')) { if (!P.draw) HOOK.snd('draw', P.x, P.y, P.z, .5); P.draw = Math.min(1, P.draw + dt / .75); } else if (P.draw > 0) { if (P.draw > .22) shoot(P.draw); P.draw = 0; } P.block = 0; return; } P.draw = 0;
  if (T === 'food') { if (IN.use && (P.hp < P.max - 1 || it.buff) && slotN(it.key)) { P.eat += dt; if (P.eat > it.eat) { P.eat = 0; takeItem(it.key, 1); healPlayer(it.heal); if (it.buff) P.buffs[it.buff] = it.secs; HOOK.snd('gulp', P.x, P.y, P.z, .7); G.stat.ate++; IN.use = IN.held; } else if (Math.floor(P.eat * 5) !== Math.floor((P.eat - dt) * 5)) HOOK.snd('munch', P.x, P.y, P.z, .4); } else P.eat = 0; P.block = 0; return; } P.eat = 0;
  const canBlock = it.tool === 'blade'; if (canBlock && IN.alt && !P.swing) P.block += dt; else P.block = 0;
  if (IN.alt && !P.altHeld) { P.altHeld = true; if (it.key === 'torchitem') plantTorch(); else if (it.use === 'feed') feedAnimal(); } if (!IN.alt) P.altHeld = false;
  if (IN.use && !P.swing && P.cool <= 0 && P.block <= 0) { const w = it.tool ? it : HAND; P.swing = { t: 0, dur: w.rate, it: w, done: false, side: P.lastSide = -(P.lastSide || 1) }; P.cool = w.rate; HOOK.snd('swing', P.x, P.y + 1.3, P.z, w.tool === 'hand' ? .15 : .35, w.tool); }
}
const seg = (a, b, r) => ({ a, b, r });
function strike(it) {
  const P = G.P, o = eyeOf(P), d = lookOf(P), reach = it.tool === 'blade' ? 3.1 : 3.4, h = lookAt(reach + (it.tool === 'pick' || it.tool === 'shovel' ? .5 : 0));
  /* creatures first: a little forgiveness round the crosshair */
  let hits = []; if (h && h.kind === 'mob' && h.t <= reach) hits.push([h.mob, h.p, h.part]); const wide = it.tool === 'blade' ? .62 : .82; for (const m of G.mobs) { if (m.dead || hits.some(q => q[0] === m)) continue; let b = null, bd = 1e9; for (const s of hitBalls(m)) { const v = [s[0] - o[0], s[1] - o[1], s[2] - o[2]], l = vlen(v); if (l - s[3] < reach - .15 && (v[0] * d[0] + v[1] * d[1] + v[2] * d[2]) / l > wide && l < bd) { bd = l; b = s; } } if (b && (!h || h.t > bd - b[3] - .25)) hits.push([m, [b[0] - d[0] * b[3] * .7, b[1], b[2] - d[2] * b[3] * .7], b[4]]); }
  if (hits.length) { hits.sort((a, b) => hyp3(a[0].x - P.x, a[0].y - P.y, a[0].z - P.z) - hyp3(b[0].x - P.x, b[0].y - P.y, b[0].z - P.z)); const n = it.tool === 'blade' ? 3 : 1; hits.slice(0, n).forEach((q, i) => hitMob(q[0], it, q[1], d, i ? .6 : 1, q[2])); return; }
  const fish = HOOK.fish ? HOOK.fish(o, d, h ? Math.min(h.t, reach) : reach) : 0; if (fish) { giveItem('meat', fish); HOOK.snd('splash', o[0] + d[0], o[1] + d[1], o[2] + d[2], .5); return; }
  if (!h) return;
  if (h.kind === 'prop') { hitProp(h, it); return; } if (h.kind === 'fix') { hitFixture(h.fix, it, h.p); return; }
  if (h.kind === 'mob') return; if (h.kind === 'piece') { HOOK.snd('knock', h.p[0], h.p[1], h.p[2], .5, /stone|brick|kiln|anvil|battle/.test(h.piece.d.key) ? 'stone' : 'wood'); HOOK.fx('chip', h.p[0], h.p[1], h.p[2], .4, [.5, .4, .3]); return; }
  if (it.tool === 'blade' || it.tool === 'axe' || it.tool === 'torch') { const m = matNear(h.p[0], h.p[1], h.p[2]); HOOK.snd('dig', h.p[0], h.p[1], h.p[2], .35, m); HOOK.fx('chip', h.p[0], h.p[1], h.p[2], .5, MATS[m].col, h.n); return; }
  digLand(h, it, d);
}
/* looking straight down, a bite opens under your own feet so you sink with the hole */
const egg = (c, fr, r) => { const [u, v, w] = fr, R = Math.max(r[0], r[1], r[2]) + 1; return { min: [c[0] - R, c[1] - R, c[2] - R], max: [c[0] + R, c[1] + R, c[2] + R], sdf(x, y, z) { const px = x - c[0], py = y - c[1], pz = z - c[2], a = (px * u[0] + py * u[1] + pz * u[2]) / r[0], b = (px * v[0] + py * v[1] + pz * v[2]) / r[1], g = (px * w[0] + py * w[1] + pz * w[2]) / r[2], k0 = Math.sqrt(a * a + b * b + g * g), a2 = a / r[0], b2 = b / r[1], g2 = g / r[2], k1 = Math.sqrt(a2 * a2 + b2 * b2 + g2 * g2); return k1 > 1e-6 ? k0 * (k0 - 1) / k1 : -Math.min(r[0], r[1], r[2]); } }; };
function digLand(h, it, d) {
  const m = matNear(h.p[0], h.p[1], h.p[2]), earth = isEarth(m); let b = it.bite || .4, tier = it.tool === 'pick' ? it.tier : 0; if (hasItem('sealclay')) b *= 1.1; let sh;
  if (it.tool === 'shovel') sh = egg(vmad(h.p, h.n, -b * .16), frameOf(h.n), [b, b, b * .50]); else { if (it.tool === 'pick' && earth) b *= .96; const c = vmad(h.p, d, b * .42); if (d[1] < -.82) { const k = smooth(-.82, -.96, d[1]) * .85, w = Math.max(b, .60); c[0] = lerp(c[0], G.P.x, k); c[2] = lerp(c[2], G.P.z, k); sh = egg(c, frameOf(d), [lerp(b, w, k), lerp(b, w, k), b * 1.05]); } else sh = egg(c, frameOf(d), [b, b, b * 1.12]); }
  if (G.mode === 'build') tier = 8; const e = editLand(sh, 'dig', 0, tier); const did = e.n > 0 && GAIN.some(v => v > .004);
  if (did) { let bm = m, bv = 0; for (let k = 1; k < 32; k++) if (GAIN[k] > bv) { bv = GAIN[k]; bm = k; } HOOK.snd('dig', h.p[0], h.p[1], h.p[2], .8, bm); HOOK.fx('dig', h.p[0], h.p[1], h.p[2], b, MATS[bm].col, h.n, bm); if (G.mode !== 'build') gainVol(GAIN.slice(), h.p[0], h.p[1], h.p[2]); G.stat.bites++; }
  if (e.hard > .05 && (!did || e.hard > .2)) { HOOK.snd('clink', h.p[0], h.p[1], h.p[2], .7); HOOK.fx('spark', h.p[0], h.p[1], h.p[2], 1); if (G.t - (G.hardT || -9) > 3) { G.hardT = G.t; const H = MATS[e.hm].hard; HOOK.toast(H > 8 ? 'Nothing bites ' + MATS[e.hm].name.toLowerCase() : it.tool === 'shovel' ? 'Too hard for a shovel: ' + MATS[e.hm].name.toLowerCase() + ' needs a pickaxe' : MATS[e.hm].name + ' needs ' + TIER_NAMES[H]); } }
  return did;
}

/* ---- trees and plants ---- */
const HARVEST = {}; (function () { const h = (k, need, o) => { HARVEST[PR[k]] = Object.assign({ need, back: 2 }, o); }; h('BUSH', { fibre: 2, stick: 1 }); h('BERRY', { berries: 4 }, { back: 1.2, keep: 1 }); h('FERN', { fibre: 2 }); h('REED', { fibre: 3 }); h('HERB', { herb: 2 }, { back: 2 }); h('MUSHROOM', { mushroom: 2 }); h('GLOWCAP', { mushroom: 1 }, { back: 3 }); h('STICKS', { stick: 3 }, { back: 1.5 }); h('FLINT', { flint: 3 }, { back: 3 }); h('PEBBLES', { stone: 2 }, { back: 4 }); h('CRYSTAL', { crystal: 3 }, { back: 6, tool: 'pick', tier: 2 }); h('LOG', { wood: 4 }, { back: 6, tool: 'axe', tier: 1 }); h('STUMP', { wood: 2 }, { back: 9, tool: 'axe', tier: 1 }); h('CACTUS', { fibre: 4 }, { back: 4 }); h('BONES', { flint: 1 }, { back: 9 }); h('SAPLING', { stick: 1 }); })();
const PNAME = { BUSH: 'Pull up the bush', BERRY: 'Pick berries', FERN: 'Pull up the fern', REED: 'Cut reeds', HERB: 'Pick mendwort', MUSHROOM: 'Pick mushrooms', GLOWCAP: 'Pick glowcaps', STICKS: 'Pick up sticks', FLINT: 'Pick up flint', PEBBLES: 'Pick up stones', CRYSTAL: 'Crystal: copper pickaxe or better', LOG: 'Log: chop it', STUMP: 'Stump: chop it', CACTUS: 'Cut the cactus', BONES: 'Search the bones', SAPLING: 'Pull up the sapling' };
function propGone(c, k, days) { c.off[k] = days === -1 ? 2 : 1; c.posts = null; let g = WORLD.gone.get(c.key); if (!g) WORLD.gone.set(c.key, g = new Map()); g.set(k, [c.off[k], G.day + (days === -1 ? HARVEST[PR.BERRY].back : days)]); const D = PROPS[c.props[k * 8 + 3]]; if (D.light && c.lampK && c.lampK[k]) { lampOff(c.lampK[k]); c.lampK[k] = 0; } }
function harvest(c, k, it) {
  const i = k * 8, kind = c.props[i + 3], H = HARVEST[kind]; if (!H || c.off[k]) return false; const x = c.props[i], y = c.props[i + 1], z = c.props[i + 2]; it = it || HAND;
  if (H.tool && !(it.tool === H.tool && it.tier >= H.tier) && G.mode !== 'build') { HOOK.toast(kind === PR.CRYSTAL ? 'Crystal needs a copper pickaxe or better' : 'You need an axe for that'); HOOK.snd('clink', x, y, z, .5); return false; }
  propGone(c, k, H.keep ? -1 : H.back); for (const q in H.need) giveItem(q, H.need[q]); HOOK.snd(H.tool === 'pick' ? 'crystal' : H.tool === 'axe' ? 'chop' : kind === PR.FLINT || kind === PR.PEBBLES ? 'pebble' : 'pluck', x, y, z, .7); HOOK.fx(H.tool ? 'chip' : 'leaves', x, y + .3, z, .8, kind === PR.CRYSTAL ? [.5, .9, 1] : [.35, .45, .18]); G.stat.picked++; return true;
}
function hitProp(h, it) {
  const c = h.c, k = h.k, i = k * 8, D = PROPS[h.id]; if (!D.tree) { harvest(c, k, it); return; }
  const x = c.props[i], y = c.props[i + 1], z = c.props[i + 2], s = c.props[i + 5]; const key = c.key * 64 + k, dmg = it.tool === 'axe' ? it.chop : it.tool === 'pick' || it.tool === 'blade' ? .25 : .12; let hp = G.treeHp.get(key); if (hp === undefined) hp = D.hp * s; hp -= dmg; G.treeHp.set(key, hp);
  HOOK.snd('chop', h.p[0], h.p[1], h.p[2], .9, it.tool === 'axe' ? 1 : .4); HOOK.fx('chip', h.p[0], h.p[1], h.p[2], it.tool === 'axe' ? 1.1 : .4, h.id === PR.BIRCH ? [.8, .74, .62] : [.62, .46, .30], [h.p[0] - x, .3, h.p[2] - z]); if (it.tool === 'axe') HOOK.fx('leafrain', x, y + 4 * s, z, .5, h.id); G.shakeTree = { key, t: .3 };
  if (it.tool !== 'axe' && G.t - (G.axeT || -9) > 6) { G.axeT = G.t; HOOK.toast('An axe would fell this tree quickly'); }
  if (hp <= 0) { G.treeHp.delete(key); fellTree(c, k, Math.atan2(x - G.P.x, z - G.P.z)); }
}
function fellTree(c, k, dir) {
  const i = k * 8, p = c.props, D = PROPS[p[i + 3]]; propGone(c, k, 1e9); G.falls.push({ kind: p[i + 3], seed: p[i + 6], x: p[i], y: p[i + 1], z: p[i + 2], rot: p[i + 4], s: p[i + 5], dir, a: .02, v: .25, t: 0, wood: Math.round(D.wood * p[i + 5]), tk: c.ptint ? [c.ptint[k * 3], c.ptint[k * 3 + 1], c.ptint[k * 3 + 2]] : [1, 1, 1] }); HOOK.snd('creak', p[i], p[i + 1], p[i + 2], 1); G.stat.trees++; questTick();
}
function stepFalls(dt) {
  for (let i = G.falls.length - 1; i >= 0; i--) {
    const f = G.falls[i]; f.t += dt; f.v += Math.sin(f.a) * 1.9 * dt; f.a += f.v * dt; const H = f.s * (f.kind === PR.PINE ? 9 : f.kind === PR.JUNIPER || f.kind === PR.DEADTREE ? 3.2 : 5.5), q = H * .7, tx = f.x + Math.sin(f.dir) * Math.sin(f.a) * q, tz = f.z + Math.cos(f.dir) * Math.sin(f.a) * q, ty = f.y + Math.cos(f.a) * q;
    if (f.a > .35 && !f.hit) for (const m of G.mobs) if (!m.dead && !f.hits?.has(m) && hyp2(m.x - tx, m.z - tz) < 1.9 && Math.abs(m.y - ty) < 2.4) { (f.hits = f.hits || new Set()).add(m); harmMob(m, 40, 'tree', [Math.sin(f.dir), .3, Math.cos(f.dir)]); }
    if (f.a > 1.72 || (f.a > .5 && solid(tx, ty, tz)) || f.t > 6) {
      G.falls.splice(i, 1); HOOK.snd('treefall', tx, ty, tz, 1); HOOK.shake(.35, f.x, f.y, f.z); for (let n = 0; n < 5; n++) { const e = H * (.15 + n * .17), x = f.x + Math.sin(f.dir) * Math.sin(f.a) * e, z = f.z + Math.cos(f.dir) * Math.sin(f.a) * e, y = f.y + Math.cos(f.a) * e; HOOK.fx('dust', x, y, z, .7); HOOK.fx('leafrain', x, y + .6, z, 1.4, f.kind); }
      let w = f.wood; for (let n = 0; n < 4 && w > 0; n++) { const e = H * (.2 + n * .2), c = Math.ceil(w / (4 - n)); w -= c; drop('wood', c, f.x + Math.sin(f.dir) * Math.sin(f.a) * e, f.y + Math.cos(f.a) * e + .5, f.z + Math.cos(f.dir) * Math.sin(f.a) * e); } drop('stick', 2 + Math.floor(G.rnd() * 3), tx, ty + .4, tz);
    }
  }
}
/* ---- things lying about, on their way to your bag ---- */
function drop(k, n, x, y, z, vx, vy, vz) { if (G.drops.length > 140) G.drops.shift(); for (let q = 0; q < 12 && solid(x, y, z); q++) y += .25; G.drops.push({ k, n, x, y, z, vx: vx === undefined ? (G.rnd() - .5) * 2.4 : vx, vy: vy === undefined ? 2.2 + G.rnd() * 1.4 : vy, vz: vz === undefined ? (G.rnd() - .5) * 2.4 : vz, t: 0, r: G.rnd() * TAU }); }
function stepDrops(dt) {
  const P = G.P; for (let i = G.drops.length - 1; i >= 0; i--) {
    const d = G.drops[i]; d.t += dt; const ex = P.x - d.x, ey = P.y + .9 - d.y, ez = P.z - d.z, l = hyp3(ex, ey, ez); if (d.t > .55 && l < 3.2 && !P.dead) { const s = Math.min(14, 3 + (3.2 - l) * 5) * dt; if (l < .55) { const left = giveItem(d.k, d.n); if (left < d.n) HOOK.snd('pick', P.x, P.y + 1, P.z, .5); if (left) { d.n = left; d.t = -3; d.vy = 2; } else { G.drops.splice(i, 1); } continue; } d.x += ex / l * s; d.y += ey / l * s; d.z += ez / l * s; continue; }
    if (d.rest) { if (!((d.chk = (d.chk || 0) + dt) > .5)) continue; d.chk = 0; if (solid(d.x, d.y - .16, d.z) || blockedAt(d.x, d.y - .2, d.z)) continue; d.rest = false; }
    const w = fluidAt(d.x, d.y, d.z); d.vy += (w ? (w[1] ? 0 : 5 - d.vy * 3) : -16) * dt; if (w && w[1]) { G.drops.splice(i, 1); HOOK.fx('ember', d.x, d.y, d.z, 1); continue; } const nx = d.x + d.vx * dt, ny = d.y + d.vy * dt, nz = d.z + d.vz * dt; if (solid(nx, ny - .12, nz) || blockedAt(nx, ny - .12, nz)) { d.vx *= .4; d.vz *= .4; d.vy = Math.abs(d.vy) > 2 ? -d.vy * .3 : 0; if (!d.vy) { d.rest = true; } } else { d.x = nx; d.y = ny; d.z = nz; } if (d.t > 420) G.drops.splice(i, 1);
  }
}
/* the land changed: plants whose ground is gone come loose */
function propsLoose(b) {
  for (let cz = Math.floor((b[2] - 1) / CW); cz <= Math.floor((b[5] + 1) / CW); cz++) for (let cx = Math.floor((b[0] - 1) / CW); cx <= Math.floor((b[3] + 1) / CW); cx++) { const c = colAt(cx, cz); if (!c) continue; const p = c.props; for (let k = 0, i = 0; k < c.np; k++, i += 8) { if (c.off[k] === 1) continue; const x = p[i], y = p[i + 1], z = p[i + 2]; if (x < b[0] - .8 || x > b[3] + .8 || z < b[2] - .8 || z > b[5] + .8 || y < b[1] - 1.2 || y > b[4] + 1.2) continue; const D = PROPS[p[i + 3]], up = p[i + 3] === PR.ROOTS || (p[i + 3] === PR.STALAG && p[i + 6] < 0) ? .35 : -.3; if (sampleS(x, y + up, z) > 100) { if (!D.tree && sampleS(x, y + .5, z) > 150 && up < 0) propGone(c, k, 4); continue; } if (D.tree) { fellTree(c, k, G.rnd() * TAU); continue; } const H = HARVEST[p[i + 3]]; propGone(c, k, H ? H.back : 4); if (H && !H.tool) for (const q in H.need) drop(q, H.need[q], x, y + .3, z); } }
}

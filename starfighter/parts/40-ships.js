// Everything that can be shot: ships with parts, their shields, damage, death, and how they are drawn.
const G = { time: 0, state: 'menu', score: 0, mult: 1, chain: 0, chainT: 0, slow: 1, stats: {}, bot: null };
const SHIPS = [], TG = [];      // ships alive or dying; every live target
let SID = 0;
// rail frame -> ship frame through a timed path of [t, x, y, z, yaw, pitch, roll] in degrees, relative to the Long Odds
function pathAt(P, t) {
  if (t <= P[0][0]) return P[0]; const n = P.length; if (t >= P[n - 1][0]) return P[n - 1]; let i = 0; while (t > P[i + 1][0]) i++; const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(n - 1, i + 2)], h = c[0] - b[0], u = (t - b[0]) / h, u2 = u * u, u3 = u2 * u, o = [t];
  for (let k = 1; k < 7; k++) { const B = b[k] || 0, C = c[k] || 0, m0 = i ? (C - (a[k] || 0)) / (c[0] - a[0]) * h : 0, m1 = i + 2 < n ? ((d[k] || 0) - B) / (d[0] - b[0]) * h : 0; o[k] = (2 * u3 - 3 * u2 + 1) * B + (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) * C + (u3 - u2) * m1; } return o;
}
class Ship {
  constructor(cls, o) {
    o = o || {}; const D = FLEET[cls]; Object.assign(this, { id: ++SID, cls, D, name: D.name, len: D.len || D.r * 2, side: 1, F: IDF([0, 0, 0]), v: [0, 0, 0], t: 0, parts: [], ext: [1, .3, 0, 1], hull: 100, r: D.r, big: true, power: 1, bob: rr(0, 9), hits: [], smoke: [], seen: 0 }, o); if (!this.side) this.ext[3] = 0; this.max = this.hull; SHIPS.push(this);
  }
  part(o) { const q = Object.assign({ ship: this, hp: 10, r: 4, kind: 'part', label: '', pts: 100, weak: 1, big: this.big, id: ++SID, p: [0, 0, 0], v: [0, 0, 0], hitT: 0 }, o); q.max = q.hp; q.p = fpv(this.F, q.lp || [0, 0, 0]); this.parts.push(q); TG.push(q); return q; }
  secAt(p) { let k = 0; for (const c of this.D.cuts || []) if (p[2] > c) k++; return k; }
  place(dt) { // follow the path, then drift gently
    if (this.free) { this.F = { p: V.mad(this.F.p, this.v, dt), x: this.F.x, y: this.F.y, z: this.F.z }; return; } const old = this.F.p; if (this.path) { const q = pathAt(this.path, this.t), b = this.big ? 1 : 0, w = this.t * .23 + this.bob; const J = this.jostle === undefined ? 1 : this.jostle, m = b * J; const L = eulF([q[1] + (Math.sin(w * 1.1) * 13 + Math.sin(w * .47 + 4) * 9) * m, q[2] + (Math.sin(w * 1.3 + 1) * 8 + Math.sin(w * .61) * 7) * m, q[3] + (Math.sin(w * .83 + 2) * 26 + Math.sin(w * .39 + this.bob) * 24) * m], (q[4] || 0) * DEG + Math.sin(w * .74 + 1) * .034 * m, (q[5] || 0) * DEG + Math.sin(w * .9) * .022 * m, (q[6] || 0) * DEG + (Math.sin(w * 1.1) * .045 + Math.sin(w * .53 + 3) * .03) * m); this.F = fmul(RAIL.F, L); } else if (this.wat) this.F = this.wat(this.t, dt); else if (this.at) this.F = fmul(RAIL.F, this.at(this.t, dt)); if (dt > 0 && this.t > dt) { const nv = V.scl(V.sub(this.F.p, old), 1 / dt); this.v = this.v0 ? V.lerp(this.v, nv, .5) : nv; this.v0 = 1; }
  }
}
const alive = (s) => s && !s.dead && !s.gone && !s.dying;
function dropParts(s) { for (const q of s.parts) q.dead = true; }
function sweepTargets() { let j = 0; for (let i = 0; i < TG.length; i++) if (!TG[i].dead) TG[j++] = TG[i]; TG.length = j; }

// ---------- big ships ----------
// arms a hull with everything its class lists. o.sides: which side's guns are manned (-1 port, 1 starboard, 0 both)
const PARTHP = { port: 38, gen: 78, vent: 190, engine: 100, bay: 115, bridge: 120, pod: 44 };
// your guns grow through the campaign, and so do the hulls they meet
const TOUGH = () => [1, 1.35, 1.55, 1.8, 2.2][G.m || 0];
function capital(cls, o) {
  o = Object.assign({ hull: 300, big: true, sides: 0, shield: 0 }, o); const s = new Ship(cls, o), D = s.D, hk = DIFF().hp * TOUGH(); s.hull *= hk; s.max = s.hull; s.solids = solidsOf(cls); s.portT = 2;
  for (const [x, y, z, sd] of D.ports || []) { if (o.sides && sd !== o.sides) continue; const k = cls === 'frigate' ? .56 : 1; s.part({ kind: 'port', label: 'GUNPORT', lp: [x + sd * 7 * k, y, z], n: [sd, 0, 0], k, r: 7.6 * k, hp: PARTHP.port * hk * (cls === 'frigate' ? .8 : 1), pts: 400, st: 'shut', open: 0, ch: 0, t: rr(0, 2), hullK: .05, recoil: 0, sec: s.secAt([x, y, z]) }); }
  for (const [x, y, z] of D.gens || []) { const k = cls === 'frigate' ? .55 : 1; s.part({ kind: 'gen', label: 'SHIELD GENERATOR', lp: [x, y, z], r: 6.4 * k, k, hp: PARTHP.gen * hk * (cls === 'frigate' ? .7 : 1), pts: 800, weak: 1, outside: true, hullK: .06, sec: s.secAt([x, y, z]) }); }
  for (const [x, y, z, sd] of D.vents || []) { if (o.sides && sd !== o.sides) continue; const k = cls === 'frigate' ? .62 : 1; s.part({ kind: 'vent', label: 'REACTOR VENT', lp: [x, y, z], n: [sd, 0, 0], k, r: 10 * k, hp: PARTHP.vent * hk * (cls === 'frigate' ? .6 : 1), pts: 1500, weak: 1.6, hullK: .3, sec: 0, shut: true, open: 0 }); }
  for (const [x, y, z, sd] of D.bays || []) { if (o.sides && sd !== o.sides) continue; s.part({ kind: 'bay', label: 'HANGAR BAY', lp: [x - sd * 6, y, z], n: [sd, 0, 0], r: 17, hp: PARTHP.bay * hk, pts: 1500, weak: 1, hullK: .14, sec: s.secAt([x, y, z]) }); }
  if (D.bridge) s.part({ kind: 'bridge', label: 'BRIDGE', lp: D.bridge, r: 13, hp: PARTHP.bridge * hk, pts: 800, hullK: .1, sec: 0 });
  if (o.engines !== 0) for (const [x, y, z, r] of D.engines || []) s.part({ kind: 'engine', label: 'ENGINE', lp: [x, y, z + r * .4], r: r * 1.05, er: r, hp: PARTHP.engine * hk * (r < 8 ? .6 : 1), pts: 600, weak: 1.2, hullK: .07, sec: 0 });
  if (o.shield) { s.sh = { hp: o.shield * hk, max: o.shield * hk, t: 0, down: false }; const b = D.box || [-s.r * .2, s.r * .2, -s.r * .2, s.r * .2, -s.r, s.r]; s.bub = { c: [(b[0] + b[1]) / 2, (b[2] + b[3]) / 2, (b[4] + b[5]) / 2], s: [(b[1] - b[0]) * .66, (b[3] - b[2]) * .72, (b[5] - b[4]) * .60] }; }
  return s;
}
// Once nothing that can fight back is left where you can hit it, the armour stops counting: every hit on the body then does real harm,
// the shield stays down, and if she is left alone her own fires finish her. No fight may hang on an engine hidden behind the hull.
const ARMS = { port: 1, bay: 1, core: 1, pod: 1, petal: 1, coil: 1 };
function canHit(s, q) { if (q.hid) return false; if (q.n && facing(s, q) < .06) return false; const o = CAM.p, d = V.sub(q.p, o), l = V.len(d); if (l > 2600) return false; const h = rayShips(o, V.scl(d, 1 / l), l); return !h || h.t > l - q.r * 1.7 || (h.s === s && V.dist(h.p, q.p) < q.r * 1.9) || h.s !== s; }
function openStep(s, dt) {
  if (s.immortal || s.quiet || s.t < 6) return; if (s.open) { s.openT += dt; if (s.openT > 13) { s.hull -= s.max * .055 * dt; if (fr() < dt * 2.4) { const b = s.D.box || [-s.r * .16, s.r * .16, -s.r * .14, s.r * .14, -s.len / 2, s.len / 2], p = fpv(s.F, [Math.sign(finv(s.F, CAM.p)[0]) * b[1] * .7, lerp(b[2], b[3], fr()), lerp(b[4], b[5], fr())]); boom(p, frr(.02, .035) * s.len + 4, { v: s.v, ring: 0 }); SND.play('boomM', p); } if (s.hull <= s.max * .04) killShip(s); } return; }
  s.lookT = (s.lookT || 0) - dt; if (s.lookT > 0) return; s.lookT = .25; const up = shieldUp(s), arms = s.parts.some(q => !q.dead && !q.sub && (ARMS[q.kind] || (up && q.kind === 'gen')) && (s.circled || canHit(s, q))); s.noArms = arms ? 0 : (s.noArms || 0) + .25; if (s.noArms < 1) return;
  s.open = true; s.openT = 0; if (s.sh) { s.shOff = true; dropShield(s, 1e9); } s.ext[2] = Math.max(s.ext[2], .42); HUD.note('HULL OPEN', 'Hit her anywhere'); if (!G.saidOpen || G.time - G.saidOpen > 70) { G.saidOpen = G.time; SAY('ODUYA', ['Her guns are gone and her plating is open. Hit her anywhere.', 'She cannot fight back. Anywhere on the hull, Nine.'][G.openN = ((G.openN || 0) + 1) % 2]); } SND.play('groan', s.F.p);
}
// how much of her whole strength one point of damage takes off, once she is open: a few seconds of steady fire for any ship
const openK = (s) => s.max * lerp(.013, .0056, clamp((s.len - 76) / 560, 0, 1)) / (DIFF().hp * TOUGH());
const partsOf = (s, k) => s.parts.filter(q => q.kind === k && !q.dead);
const shieldUp = (s) => !!(s.sh && !s.sh.down && s.sh.hp > 0);

// ---------- damage ----------
// h: { src, p, n, dir, pow } returns true when the thing took the hit
function hurt(q, d, h) {
  const s = q.ship; if (q.dead || (s && (s.dead || s.dying))) return false; h = h || {}; const UPG_ = STATS;
  if (s && shieldUp(s) && !q.outside) { shieldHit(s, h.p || q.p, d * (h.src === 'lance' ? 3.2 : h.src === 'ion' ? 3 : 1)); return true; }
  let k = 1, crit = false; if (q.armor) k *= q.armor(h); if (q.kind === 'port') { if (q.open < .35) k *= Math.max(.14, UPG_.phase * .5); else if (q.st === 'charge') { k *= 1.9; crit = true; } } if (q.kind === 'vent' && q.open < .4) k *= Math.max(.12, UPG_.phase * .35); if (q.weak > 1) { k *= q.weak; crit = true; } if (q.kind === 'gen' || q.kind === 'engine' || q.kind === 'bay' || q.kind === 'pod' || q.kind === 'bridge' || q.kind === 'core') crit = true; if (k > .3 && crit) k *= UPG_.weak; k *= 1 + (1 - (G.mercy || 1)) * 1.1; if (s && s.big && s.soft > 1) k *= s.soft; d *= k; q.hp -= d; q.hitT = 1; G.stats.dmg = (G.stats.dmg || 0) + d; if (h.src === 'laser') { G.stats.hits++; if (crit) G.stats.crits++; }
  if (s && s.big) { s.hull -= s.open ? Math.max(d * .10, d / k * openK(s)) : d * .10; s.seen = G.time; } HUD.hitMark(crit && k > .3, q.hp <= 0, k < .3); if (h.src !== 'burn') SND.hit(crit && k > .3, k < .3, h.p || q.p); if (q.onHit) q.onHit(d, h); if (q.hp <= 0) killPart(q, h); else if (s && s.big && !s.immortal && s.hull <= s.max * .04) killShip(s); return true;
}
function hullHit(s, d, p, n, h) { // plain plating: little harm, but it marks
  if (shieldUp(s)) { shieldHit(s, p, d * (h && h.src === 'lance' ? 3.2 : 1)); return; } if (s.open) { s.hull -= d * openK(s) * (h && h.src === 'lance' ? .5 : 1); if (fr() < (h && h.src === 'lance' ? .10 : .16)) { boom(V.mad(p, n, 2), frr(3, 6), { v: s.v, ring: 0, shake: 0 }); SND.play('boomS', p); } } else s.hull -= d * .16 * (s.soft || 1); s.seen = G.time; HUD.hitMark(!!s.open, false, !s.open); SND.hit(!!s.open, !s.open, p); if (fr() < (h && h.src === 'lance' ? .5 : .6)) scorch(s, p, n, h && h.src === 'lance' ? frr(2.4, 4.4) : frr(1.1, 2.2), h && h.src === 'lance' ? 1.6 : .9, .9); if (s.hull <= s.max * .04 && !s.immortal) killShip(s);
}
function shieldHit(s, p, d) { const c = fpv(s.F, s.bub.c), l = finv(s.F, p), e = V.sub(l, s.bub.c), k = 1 / Math.max(.2, Math.hypot(e[0] / s.bub.s[0], e[1] / s.bub.s[1], e[2] / s.bub.s[2])), q = fpv(s.F, V.add(s.bub.c, V.scl(e, k))); if (s.hits.length > 7) s.hits.shift(); s.hits.push({ l: finv(s.F, q), k: 1 }); s.sh.hp -= d; s.sh.t = 0; s.seen = G.time; HUD.hitMark(false, false, true, true); SND.play('shieldhit', q); if (s.sh.hp <= 0) dropShield(s, 8); }
function dropShield(s, back) { if (!s.sh || s.sh.down) return; s.sh.hp = 0; s.sh.down = true; s.sh.back = back; s.sh.fall = .001; SND.play('shielddown', s.F.p); HUD.note('SHIELD DOWN', s.name); s.portT = Math.min(s.portT || 0, .8); if (s.onShield) s.onShield(); }

const CHAIN = [0, 8, 20, 36, 56]; const multOf = (n) => { let m = 1; while (m < CHAIN.length && n >= CHAIN[m]) m++; return m; };
function award(pts, p, label, o) { // points with the running multiplier, shown where it happened
  o = o || {}; G.chain++; G.chainT = STATS.chainT; const m = multOf(G.chain); if (m > G.mult) { HUD.mult(m); SND.play('mult'); } G.mult = m; const v = Math.round(pts * (o.flat ? 1 : m) * DIFF().score); G.score += v; if (p) HUD.pop(p, v, label, o.big); return v;
}
function killPart(q, h) {
  if (q.dead) return; q.dead = true; const s = q.ship; h = h || {}; const p = q.p, v = s ? s.v : q.v || [0, 0, 0]; if (q.onKill) { q.onKill(h); if (q.custom) return; }
  if (!s || !s.big) return; const n = q.n ? fdir(s.F, q.n) : V.norm(V.sub(CAM.p, p)); s.wounds = (s.wounds || 0) + 1; s.hull -= s.max * (q.hullK || .05); s.ext[2] = Math.max(s.ext[2], Math.min(s.burnMax || .55, s.wounds * .045)); let lab = q.label + ' DESTROYED';
  if (q.kind === 'port') { G.stats.ports++; const back = q.st === 'charge' || q.st === 'fire'; boom(V.mad(p, n, 3 * q.k), (back ? 17 : 11) * q.k, { v }); s.smoke.push({ lp: q.lp, n: q.n, r: 3.4 * q.k, t: 0, sec: q.sec }); scorch(s, V.mad(p, n, -2 * q.k), n, 13 * q.k, 2.2, 1); if (back) { lab = 'BACKFIRE'; G.stats.back++; for (const o of s.parts) if (!o.dead && o !== q && o.kind === 'port' && V.dist(o.lp, q.lp) < 56 * q.k) { o.st = 'stun'; o.t = 4.5; const d = o.max * .55; setT(.18 + fr() * .2, () => { if (!o.dead) { boom(V.mad(o.p, n, 3), 6 * q.k, { v, debris: 0, ring: 0 }); o.hp -= d; if (o.hp <= 0) killPart(o, { src: 'chain' }); } }); } } SND.play(back ? 'boomL' : 'boomM', p); }
  else if (q.kind === 'gen') { boom(p, 15 * q.k, { v, tint: [1, .7, .9] }); part({ p, v, life: .7, s0: 5, s1: 60 * q.k, c0: [2.4, .5, .8], c1: [.2, 0, .1], cell: SP_RING, add: 1 }); SND.play('boomM', p); G.stats.gens = (G.stats.gens || 0) + 1; if (!partsOf(s, 'gen').length) { s.shOff = true; dropShield(s, 1e9); lab = 'LAST GENERATOR DOWN'; } else if (s.sh) { s.sh.max *= .72; s.sh.hp = Math.min(s.sh.hp, s.sh.max); } s.smoke.push({ lp: V.add(q.lp, [0, q.lp[1] > 0 ? -5 * q.k : 5 * q.k, 0]), n: [0, q.lp[1] > 0 ? 1 : -1, 0], r: 2.6 * q.k, t: 0, sec: q.sec }); }
  else if (q.kind === 'engine') { boom(p, q.er * 1.7, { v }); s.smoke.push({ lp: q.lp, n: [0, 0, -1], r: q.er * .6, t: 0, sec: 0 }); SND.play('boomL', p); }
  else if (q.kind === 'vent') { boom(V.mad(p, n, 5), 26 * q.k, { v }); for (let i = 0; i < 5; i++) setT(.15 + i * .16, () => boom(V.add(fpv(s.F, q.lp), V.scl(rdir(), 16 * q.k)), 9 * q.k, { v, ring: 0 })); s.smoke.push({ lp: q.lp, n: q.n, r: 7 * q.k, t: 0, sec: 0 }); SND.play('boomL', p); }
  else if (q.kind === 'bay') { boom(V.mad(p, n, 10), 30, { v }); for (let i = 0; i < 7; i++) setT(.1 + i * .13, () => boom(fpv(s.F, V.add(q.lp, [q.n[0] * frr(0, 14), frr(-8, 8), frr(-26, 26)])), frr(8, 15), { v, ring: 0 })); s.smoke.push({ lp: V.add(q.lp, [0, 0, -14]), n: q.n, r: 6, t: 0, sec: q.sec }, { lp: V.add(q.lp, [0, 0, 14]), n: q.n, r: 6, t: 0, sec: q.sec }); SND.play('boomL', p); }
  else { boom(p, (q.r || 8) * 1.4, { v }); s.smoke.push({ lp: q.lp, n: [0, 1, 0], r: 4, t: 0, sec: q.sec || 0 }); SND.play('boomL', p); }
  award(q.pts, p, lab, { big: q.pts >= 800 }); if (s.onPart) s.onPart(q, h); if (!s.immortal && (s.hull <= s.max * .05 || !s.parts.some(o => !o.dead && !o.sub))) killShip(s);
}
// a big ship dies slowly: fires walk along it, the lights fail, it breaks its back, and the pieces drift
function killShip(s, quiet) {
  if (s.dying || s.dead) return; s.dying = true; s.dt = 0; s.hull = 0; if (s.sh) { s.sh.down = true; s.sh.back = 1e9; } dropParts(s); G.stats.kills++; s.len = s.D.len; s.booms = 0; s.dur = s.dur || clamp(s.len / 110, 1.6, 5.2); if (!quiet && s.side) { award(s.pts || Math.round(s.len * 8), s.F.p, s.name.toUpperCase() + ' DESTROYED', { big: 1, flat: 1 }); if (STATS.salvage) healOwn(STATS.salvage); } if (s.onKill) s.onKill();
}
function dieStep(s, dt) {
  s.dt += dt; const k = s.dt / s.dur, b = s.D.box || [-s.r * .16, s.r * .16, -s.r * .14, s.r * .14, -s.len / 2, s.len / 2];
  if (!s.broken) { s.ext[2] = Math.max(s.ext[2], Math.min(.95, .35 + k * .6)); s.ext[1] = Math.min(1.6, s.ext[1] + dt); s.power = k < .3 ? 1 : (fr() < k ? .15 + fr() * .5 : 1 - k * .7); while (s.booms < k * clamp(s.len / 26, 5, 24)) { s.booms++; const z = lerp(b[4], b[5], fr()), sd = fr() < .75 ? Math.sign(finv(s.F, CAM.p)[0]) || 1 : fr() < .5 ? -1 : 1, lp = [sd * Math.abs(b[1]) * frr(.5, .85), lerp(b[2], b[3], frr(.15, .75)), z]; const p = fpv(s.F, lp); boom(p, frr(.022, .05) * s.len + 5, { v: s.v, ring: 0, shake: 1 }); s.smoke.push({ lp, n: [sd, 0, 0], r: s.len * .008 + 1.5, t: 0, sec: s.secAt(lp) }); if (s.booms % 2) SND.play('boomM', p); }
    if (k >= 1) { s.broken = true; s.bt = 0; s.power = 0; const c = s.F.p; boom(c, Math.min(105, s.len * .17), { v: s.v, debris: 26, ring: 1 }); part({ p: c, v: s.v, life: 1.7, s0: s.len * .1, s1: s.len * 1.5, c0: [3, 2, 1.4], c1: [.1, .03, .02], cell: SP_RING, add: 1, soft: 30 }); flash(c, [60, 32, 14], s.len * 2.4, 1.1); SND.play('boomXL', c); CAM.shk = Math.min(1.6, (CAM.shk || 0) + 1.1 * clamp(500 / (V.dist(c, CAM.p) + 1), .2, 1)); POST.flash = OPT.calm ? .1 : .5; const n = (s.D.cuts || []).length + 1; s.secF = []; s.secV = []; for (let i = 0; i < n; i++) { const f = n > 1 ? (i / (n - 1) - .5) * 2 : 0; s.secF.push({ p: s.F.p, x: s.F.x, y: s.F.y, z: s.F.z }); s.secV.push({ v: V.add(s.v, V.add(V.scl(s.F.z, f * s.len * .034), V.add(V.scl(s.F.y, frr(-.018, .018) * s.len), V.scl(s.F.x, frr(-.016, .016) * s.len)))), ax: V.norm(V.add(V.scl(s.F.x, frr(.5, 1) * (f || 1)), V.scl(rdir(), .5))), w: frr(.05, .11) * (n > 1 ? 1 : 1.5) }); } if (s.onBroken) s.onBroken(); } }
  else { s.bt += dt; const cz = [-(s.len) / 2, ...(s.D.cuts || []), s.len / 2]; for (let i = 0; i < s.secF.length; i++) { const F = s.secF[i], S = s.secV[i], mid = [0, 0, (cz[i] + cz[i + 1]) / 2], c = fpv(F, mid), nx = rotAxis(F.x, S.ax, S.w * dt), ny = rotAxis(F.y, S.ax, S.w * dt), nz = rotAxis(F.z, S.ax, S.w * dt), c2 = V.mad(c, S.v, dt); s.secF[i] = { x: nx, y: ny, z: nz, p: V.sub(c2, V.scl(nz, mid[2])) }; } s.ext[1] = Math.max(.35, 1.6 - s.bt * .10); if (fr() < dt * 2.2 && s.bt < ((s.linger || 0) > 30 ? 30 : 7)) { const i = (fr() * s.secF.length) | 0, p = fpv(s.secF[i], [frr(b[0], b[1]) * .6, frr(b[2], b[3]) * .6, frr(cz[i], cz[i + 1])]); boom(p, frr(5, 12) * clamp(s.len / 500, 1, 4.5), { v: s.secV[i].v, ring: 0 }); SND.play(s.len > 1000 ? 'boomL' : 'boomS', p); } if (s.bt > (s.linger || 26)) { s.gone = true; s.dead = true; } }
}

// ---------- each step, each frame ----------
const TIMERS = []; function setT(t, f) { TIMERS.push({ t, f }); }
function shipsStep(dt) {
  for (let i = TIMERS.length - 1; i >= 0; i--) { TIMERS[i].t -= dt; if (TIMERS[i].t <= 0) { const f = TIMERS[i].f; TIMERS.splice(i, 1); f(); } }
  for (const s of SHIPS) { s.t += dt; s.place(dt); if (s.dying) { dieStep(s, dt); continue; } if (s.think) s.think(s, dt); if (s.big && s.side) openStep(s, dt); if (s.sh) { const S = s.sh; S.t += dt; for (const h of s.hits) h.k -= dt * 1.5; while (s.hits.length && s.hits[0].k <= 0) s.hits.shift(); if (S.fall) { S.fall += dt * 1.2; if (S.fall > 1) S.fall = 0; } if (S.down) { S.back -= dt; if (S.back <= 0 && !s.shOff) { S.down = false; S.hp = S.max * .6; SND.play('shieldup', s.F.p); } } else if (S.t > 3) S.hp = Math.min(S.max, S.hp + S.max * .05 * dt * (s.big ? clamp(1.45 - s.t / 70, .12, 1) : 1)); } if (s.big) s.ext[1] = lerp(s.ext[1], .3 + (s.wounds || 0) * .05, dt * .5); }
  for (const q of TG) { const s = q.ship; if (s && q.lp) { q.p = fpv(s.F, q.lp); q.v = s.v; } q.hitT = Math.max(0, q.hitT - dt * 6); }
  for (let i = SHIPS.length - 1; i >= 0; i--) if (SHIPS[i].gone) { SHIPS[i].dead = true; dropParts(SHIPS[i]); SHIPS.splice(i, 1); } sweepTargets();
}
function shipGather(s) { // hand the renderer this ship's hull, moving parts, exhaust and fires
  if (s.ghost) return;
  const d = V.dist(s.F.p, CAM.p), D = s.D, V_ = V.dot(V.sub(s.F.p, CAM.p), CAM.F.z) > -s.r * 1.2; if (!V_ && !s.broken) return; if (s.small) { smallGather(s, d); return; } const lodK = QUALITY[QI].lod, lod = d < s.r * 2.6 * lodK + 260 * lodK ? 0 : d < s.r * 14 * lodK ? 1 : 2, m = meshOf(s.cls, s.lodMin ? Math.max(lod, s.lodMin) : lod), n = (D.cuts || []).length + 1, ext = [s.power * (s.dim || 1), s.ext[1], s.ext[2], s.ext[3]]; s.extNow = ext; let secs;
  if (s.broken && s.secF) { secs = []; for (let i = 0; i < n; i++) if (m.secs[i]) secs.push({ a: m.secs[i][0], n: m.secs[i][1], F: s.secF[i], i }); for (let k = 0; k < n - 1; k++) for (const [j, w] of [[n + k * 2, k], [n + 1 + k * 2, k + 1]]) if (m.secs[j]) secs.push({ a: m.secs[j][0], n: m.secs[j][1], F: s.secF[w], i: j, ext: [1, ext[1], .3, 1] }); } else secs = m.secs.slice(0, n).map((q, i) => ({ a: q[0], n: q[1], i }));
  DRAW.items.push({ m, shm: lod === 0 ? meshOf(s.cls, 1) : null, F: s.F, ext, secs: lod === 2 && !s.broken ? null : secs, dead: s.broken, r: s.r, far: lod === 2, noSh: lod === 2 || d > 2600 }); if (s.broken) return;
  if (s.glow) s.glow(s.F);
  // engines: exhaust and a light on the stern
  const th = (s.thrust === undefined ? 1 : s.thrust) * s.power, ec = s.side ? [1, .30, .10] : [.38, .70, 1]; if (th > .03) { let k = 0; for (const [x, y, z, r] of D.engines || []) { k++; const q = s.parts.find(a => a.kind === 'engine' && a.lp[0] === x && a.lp[1] === y); if (q && q.dead) continue; plume(fpt(s.F, x, y, z - .2), r * .92, V.neg(s.F.z), r * (6 + 5 * th), V.scl(ec, th), s.id * .37 + k * .21); if (k === 1 && d < 1400) DRAW.lights.push({ p: fpt(s.F, 0, y, z - r * 2.6), c: V.scl(ec, 6 * th), r: r * 11 }); } }
  if (d < 1700 * lodK || lod === 0) for (const q of s.parts) partGather(s, q, ext); if (shieldUp(s) || (s.sh && s.sh.fall)) { const f = s.sh.fall || 0, F = { p: fpv(s.F, s.bub.c), x: s.F.x, y: s.F.y, z: s.F.z }; FX.shells.push({ m: PROP.bell, F, s: s.bub.s, hits: s.hits.map(h => [fpv(s.F, h.l), h.k]), col: [1, .20, .30], a: .85, cell: clamp(s.r * .055, 5, 17), reach: clamp(s.r * .20, 24, 80), base: .10 + f * .4, gone: f }); }
}
const Fk = (F, lp, n, k) => { const p = fpv(F, lp), z = fdir(F, n), y = F.y, x = V.cross(y, z); return { p, x, y, z }; };
function partGather(s, q, ext) {
  const pm = PROP.pm, w = q.hitT, tint = [1 + w * 1.4, 1 + w * 1.2, 1 + w, 1], F = s.F;
  if (q.kind === 'port') { if (q.dead) return; const k = q.k, B = Fk(F, V.mad(q.lp, q.n, -7 * k), q.n), o = smooth(0, 1, q.open), sh = (s_) => ({ p: fpt(B, 0, s_ * (o * 5.1) * k, 5.2 * k), x: s_ > 0 ? B.x : V.neg(B.x), y: s_ > 0 ? B.y : V.neg(B.y), z: B.z }); if (o < .97) { pm.shutter.add(sh(1), k, tint, ext); pm.shutter.add(sh(-1), k, tint, ext); } if (o > .03) { const c = q.ch, rc = q.recoil * 3; pm.gun.add({ p: fpt(B, 0, 0, (-1 + o * 3.4 - rc) * k), x: B.x, y: B.y, z: B.z }, k, tint, [ext[0], .3 + c * 3, ext[2], ext[3]]); if (c > .02) { const mp = fpt(B, 0, 0, (12 + o * 3.4) * k); pm.charge.add({ p: mp, x: B.x, y: B.y, z: B.z }, (.5 + c * 1.3) * k * (1 + Math.sin(G.time * 40) * .06), [1, 1, 1, .4 + c * 1.6], [1, 0, 0, 1]); glowSpr(mp, (5 + 15 * c) * k, V.scl([1, .16, .10], .7 + c * 4.5), c * 2, 6); if (c > .3) DRAW.lights.push({ p: V.mad(mp, B.z, 4), c: V.scl([1, .2, .1], c * 9), r: 42 * k }); } } }
  else if (q.kind === 'gen') { if (q.dead) return; const up = shieldUp(s) ? 1 : .25, e = .75 + .25 * Math.sin(G.time * 5 + q.id); pm.gen.add({ p: q.p, x: F.x, y: F.y, z: F.z }, q.k, tint, [up * e + .1, .4, ext[2], 1]); glowSpr(q.p, 17 * q.k, V.scl([1, .10, .16], up * e * .8), 0, 8); }
  else if (q.kind === 'vent') { const B = Fk(F, q.lp, q.n); pm.vent.add(B, q.k, tint, [1, q.dead ? .2 : .25 + q.open * 2.6, q.dead ? .9 : ext[2], 1]); if (!q.dead && q.open > .1) { glowSpr(fpt(B, 0, 0, 4 * q.k), 24 * q.k, V.scl([1, .34, .08], q.open * 1.1), 0, 9); DRAW.lights.push({ p: fpt(B, 0, 0, 9 * q.k), c: V.scl([1, .4, .12], q.open * 9), r: 60 * q.k }); } }
  else if (q.kind === 'bay' && !q.dead) DRAW.lights.push({ p: fpv(F, V.add(q.lp, [q.n[0] * 4, 5, 0])), c: V.scl([1, .52, .24], 9 * ext[0]), r: 62 });
}
function fireStep(s, dt) { // what is burning keeps burning
  for (const f of s.smoke) { f.t += dt; const F = s.secF ? s.secF[f.sec] || s.F : s.F, d = V.dist(s.F.p, CAM.p); if (d > 2400) continue; const k = Math.max(.15, 1 - f.t * .03); if (fr() < dt * 7 * k * QUALITY[QI].fleet) { const p = fpv(F, V.add(f.lp, V.scl(rdir(), f.r * .6))), n = fdir(F, f.n), v = V.add(s.v, V.mad(V.scl(rdir(), f.r * .5), n, f.r * frr(.6, 1.6))); if (fr() < .5) part({ p, v, life: frr(.5, 1), s0: f.r * .6, s1: f.r * 1.7, c0: [2.6 * k, .74 * k, .15 * k], c1: [.12, .02, .01], a0: .8, a1: 0, cell: SP_SMOKE + ((fr() * 4) | 0), add: 1, rot: fr() * 6, vr: frr(-1, 1), drag: .4, soft: f.r }); else smokePuff(p, v, f.r * .7, f.r * 3.4, frr(1.6, 3.4), .13, { a0: .40 }); if (fr() < .2) sparks(p, 3, 26, [6, 2.4, .7], { v: s.v, n }); } }
}
function shipsGather() { for (const s of SHIPS) shipGather(s); for (const s of SHIPS) if (s.smoke.length && s.broken) for (const f of s.smoke) if (f.t < 9) { const F = s.secF[f.sec] || s.F; DRAW.lights.push({ p: fpv(F, f.lp), c: [4, 1.5, .4], r: f.r * 9 }); } }

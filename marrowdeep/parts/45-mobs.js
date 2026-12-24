// Creatures in play: stats, movement, stepping legs, poses, attacks, dismemberment, ragdolls.
const TY = {
  skitter: { hp: 5, r: .19, spd: 4.3, dmg: 8, pts: 40, goo: ICHOR, mass: .3 },
  husk: { hp: 32, r: .30, spd: 1.15, run: 3.6, dmg: 15, pts: 100, goo: ICHOR, mass: 1 },
  lurker: { hp: 28, r: .34, spd: 5.0, dmg: 15, pts: 160, goo: ICHOR, mass: 1 },
  spitter: { hp: 24, r: .36, spd: 2.1, dmg: 11, pts: 140, goo: BILE, mass: 1.2 },
  stitcher: { hp: 36, r: .34, spd: 2.35, dmg: 15, pts: 220, goo: ICHOR, mass: 1.1 },
  stitchlord: { hp: 110, r: .5, spd: 2.4, dmg: 18, pts: 1500, goo: ICHOR, mass: 3, boss: true },
  hulk: { hp: 150, r: .72, spd: 1.7, run: 8.2, dmg: 27, pts: 500, goo: ICHOR, mass: 5 },
};
const MARROW_HULK = { ...TY.hulk, hp: TY.hulk.hp * .9, dmg: TY.hulk.dmg * .9, spikeSlow: 1.5 };
const MOBS = [], CORPSES = [], LIMBS = [];
// lil: the small ones. They stay fast; what makes them fair is a swerve you can follow, a short stop between dashes, a visible crouch before the leap,
// and a body that counts as a little wider than it looks (spd: share of full speed, wind: how fast the crouch is over, stop: seconds, hit: extra metres, n: how many come in a wave, compared with the level script)
const DIFF = [{ name: 'EASY', dmg: .6, hp: .85, sup: 1.35, agg: 1.25, lil: { spd: .88, wind: 2.3, stop: .45, hit: .13, n: 1 } }, { name: 'NORMAL', dmg: 1, hp: 1, sup: 1, agg: 1, lil: { spd: 1, wind: 2.8, stop: .30, hit: .09, n: 1.3 } }, { name: 'HARD', dmg: 1.35, hp: 1.15, sup: .8, agg: .82, lil: { spd: 1.14, wind: 3.5, stop: .20, hit: .05, n: 1.6 } }];
// repeated deaths at the same checkpoint soften the next try (not on HARD): up to 32% less damage taken and 20% less creature health
const MERCY = DIFF.map((d, i) => [0, 1, 2, 3, 4].map(m => i === 2 ? d : Object.assign({}, d, { dmg: d.dmg * (1 - .08 * m), hp: d.hp * (1 - .05 * m), agg: d.agg * (1 + .06 * m) })));
const dif = () => MERCY[G.diff === undefined ? 1 : G.diff][G.mercy || 0];

function spawnMob(type, p, o) {
  const T = type === 'hulk' && LEVELS[G.level].id === 'marrow' ? MARROW_HULK : TY[type];
  o = o || {}; const M = model(type), s = o.s || (type === 'stitchlord' ? 1.42 : type === 'skitter' ? 1.22 : 1), m = { type, M, T, s, p: [p[0], p[1], p[2]], v: [0, 0, 0], yaw: o.yaw === undefined ? rr(0, TAU) : o.yaw, up: 1, hp: T.hp * dif().hp * (o.hp || 1), st: o.st || 'chase', t: 0, cd: rr(.3, 1.2) * dif().agg, ph: Math.random() * TAU, seed: Math.random() * 100, flash: 0, burn: 0, stun: 0, part: {}, pd: {}, alert: o.alert !== false, P: mkPose(M), legs: null, born: G.time, zone: o.zone, air: false, open: 0, hits: M.hits.map(() => [0, 0, 0]), spd: 0, wet: 0, fade: 1, row: -1, snd: rr(1, 4), ext: [0, 0, 0, 0] };
  m.max = m.hp; Object.assign(m, o.set); initLegs(m); MOBS.push(m); poseMob(m, 0); return m;
}
const mobF = (m) => { const F = yawF(m.p, m.yaw); if (m.up < 0) return { p: F.p, x: V.scl(F.x, -1), y: [0, -1, 0], z: F.z }; if (m.tilt) return frot(F, 'x', m.tilt); return F; };

// ---------- legs that take steps ----------
const GAIT = {
  skitter: { homes: [[.23, .19], [.25, 0], [.23, -.19]], len: .11, dur: .075, lift: .06, trip: 1 }, husk: { homes: [[.13, .04]], len: .34, dur: .34, lift: .09 }, lurker: { homes: [[.58, .62], [.52, -.52]], len: .42, dur: .17, lift: .26, trip: 1 },
  spitter: { homes: [[.46, .36], [.48, -.44]], len: .26, dur: .22, lift: .14, trip: 1 }, stitcher: { homes: [[.19, .05]], len: .40, dur: .28, lift: .13 }, hulk: { homes: [[.72, .60], [.41, -.46]], len: .55, dur: .32, lift: .26, trip: 1 }, stitchlord: { homes: [[.19, .05]], len: .44, dur: .32, lift: .13 },
};
function initLegs(m) { const g = GAIT[m.type]; if (!g) return; m.legs = []; const F = mobF(m); g.homes.forEach((h, i) => { for (const s of [1, -1]) { const w = fpt(F, s * h[0] * m.s, 0, h[1] * m.s); m.legs.push({ h: [s * h[0], h[1]], s, i, w, a: w.slice(), b: w.slice(), t: 1, g: g.trip ? (i + (s > 0 ? 0 : 1)) % 2 : s > 0 ? 0 : 1 }); } }); }
function stepLegs(m, dt) {
  const g = GAIT[m.type]; if (!m.legs) return; const F = mobF(m), sp = Math.hypot(m.v[0], m.v[2]), L = g.len * m.s, busy = [0, 0]; for (const l of m.legs) if (l.t < 1) busy[l.g]++;
  for (const l of m.legs) {
    const k = Math.min(1, L / (sp + .3) * .5), home = fpt(F, l.h[0] * m.s, 0, l.h[1] * m.s); home[0] += m.v[0] * k; home[2] += m.v[2] * k; const y = m.up > 0 ? floorY(home[0], home[2]) : m.p[1]; home[1] = m.air ? m.p[1] - .02 : y;
    if (m.air) { l.t = 1; l.w = V.lerp(l.w, home, Math.min(1, dt * 14)); continue; }
    if (l.t < 1) { l.t = Math.min(1, l.t + dt / (g.dur * clamp(1.7 / (sp + .4), .5, 1.15))); const e = l.t * l.t * (3 - 2 * l.t); l.b = V.lerp(l.b, home, Math.min(1, dt * 8)); l.w = V.lerp(l.a, l.b, e); l.w[1] += Math.sin(l.t * PI) * g.lift * m.s * m.up * Math.min(1, .35 + sp * .5); if (l.t >= 1) footfall(m, l); }
    else { const d = Math.hypot(l.w[0] - home[0], l.w[2] - home[2]); if ((d > L * .55 && !busy[1 - l.g]) || d > L * 2.6) { l.t = 0; l.a = l.w.slice(); l.b = home; busy[l.g]++; } }
  }
}
function footfall(m, l) { if (m.type === 'hulk') { SND.mob('stomp', l.w); const d = V.dist(l.w, PL.p); if (d < 9) PL.shake = Math.max(PL.shake, .22 * (1 - d / 9)); if (Math.random() < .5) FX.dust(l.w, 2, [0, 1, 0], .4); } else if (m.type !== 'skitter' && V.dist2(l.w, PL.p) < 144) SND.mob(m.type === 'husk' ? 'bootstep' : m.type === 'lurker' ? 'claw' : 'wetstep', l.w); }

// ---------- poses: every bone is placed by its two ends, in the creature's own space ----------
const R2 = (v, ax, az) => { let [x, y, z] = v; if (ax) { const c = Math.cos(ax), s = Math.sin(ax); [y, z] = [y * c - z * s, y * s + z * c]; } if (az) { const c = Math.cos(az), s = Math.sin(az); [x, y] = [x * c - y * s, x * s + y * c]; } return v.length ? [x, y, z] : 0; };
function setB(P, i, a, b, u) { P.a[i] = a; P.b[i] = b; if (u) P.u[i] = u; }
const POSE = {
  husk(m, F, I, P, t) { return biped(m, F, I, P, t, { hip: .95, thigh: .44, shin: .42, arm: .315, fore: .295, hand: .18, sh: .23, hw: .11, sp1: .22, sp2: .24, nk: .05, hd: .31, ank: .10 }); },
  stitcher(m, F, I, P, t) { return biped(m, F, I, P, t, { hip: 1.02, thigh: .475, shin: .48, arm: .43, fore: .49, hand: .34, sh: .27, hw: .13, sp1: .26, sp2: .30, nk: .04, hd: .31, ank: .10, st: 1 }); },
  stitchlord(m, F, I, P, t) { return biped(m, F, I, P, t, { hip: 1.02, thigh: .475, shin: .48, arm: .43, fore: .49, hand: .34, sh: .27, hw: .13, sp1: .26, sp2: .30, nk: .04, hd: .31, ank: .10, st: 1, four: 1 }); },
  skitter(m, F, I, P, t) {
    const air = m.air ? 1 : 0, y = .125 + Math.sin(t * 13 + m.seed) * .004 - (m.wind || 0) * .045, pit = -(m.wind || 0) * .5 + (m.air ? clamp(-m.v[1] * .16, -.7, .7) : 0), r = (v) => { const q = R2([v[0], v[1] - .125, v[2]], pit, 0); return [q[0], q[1] + y, q[2]]; }, wob = Math.sin(t * 9 + m.seed) * .02;
    setB(P, I.bodyA, r([0, .115, -.10]), r([0, .125, .08])); setB(P, I.head, r([0, .125, .08]), r([wob, .11, .17])); setB(P, I.tail, r([0, .125, -.10]), r([-wob * 2.4, .19 + Math.sin(t * 7 + m.seed) * .02 + (m.wind || 0) * .06, -.27]));
    for (const l of m.legs) { const n = (l.s > 0 ? 'L' : 'R') + l.i, a = r([l.s * .05, .12, [.07, 0, -.075][l.i]]), e = m.air ? r([l.s * .20, .05 + .05 * Math.sin(t * 30 + l.i), l.h[1] * 1.4]) : V.scl(finv(F, l.w), 1 / m.s), [k, q] = ik2(a, e, .13, .215, [l.s * .55, 1, 0]); setB(P, I['fem' + n], a, k, [0, 1, 0]); setB(P, I['tib' + n], k, q, [0, 1, 0]); }
  },
  lurker(m, F, I, P, t) {
    const fold = m.fold || 0, op = m.open, wi = m.wind || 0, br = Math.sin(t * 2.2 + m.seed) * .012, y = lerp(1.0, .28, fold) - wi * .28 + br + (m.air ? .1 : 0), pit = (m.air ? clamp(-m.v[1] * .09, -.6, .5) : -wi * .35) + m.spd * .02, r = (v) => { const q = R2([v[0], v[1] - 1.02, v[2] + .02], pit, Math.sin(t * 1.1 + m.seed) * .04); return [q[0], q[1] + y + .02, q[2] - .02]; };
    const hl = clamp(m.look || 0, -1.1, 1.1), tw = m.twitch || 0; setB(P, I.pelvis, r([0, .92, -.34]), r([0, .96, -.20])); setB(P, I.spine, r([0, .96, -.20]), r([0, 1.02, .02])); setB(P, I.chest, r([0, 1.02, .02]), r([0, 1.10, .28])); const nb = r([Math.sin(hl) * .16, 1.20 - op * .05, .28 + Math.cos(hl) * .22]); setB(P, I.neck, r([0, 1.10, .28]), nb); setB(P, I.head, nb, V.add(nb, [Math.sin(hl + tw) * .22, -.04 + tw * .05, Math.cos(hl + tw) * .22]));
    for (const s of [1, -1]) { const n = s > 0 ? 'L' : 'R', o = op * 1.15; const a = r([s * .05, 1.10, .10]), d = [s * (.05 + Math.sin(o) * .25), -.26 * Math.cos(o), .10]; setB(P, I['rib' + n], a, r([s * .05 + d[0], 1.10 + d[1], .10 + d[2]]), [s, 0, 0]); }
    for (const l of m.legs) { const n = l.s > 0 ? 'L' : 'R', fr = l.i === 0; let e = V.scl(finv(F, l.w), 1 / m.s); const a = r(fr ? [l.s * .14, 1.08, .24] : [l.s * .09, .92, -.30]); if (m.air || (fr && op > .3)) { const k = m.air ? 1 : op; e = V.lerp(e, r(fr ? [l.s * lerp(.62, .35, op), lerp(.5, 1.0, op), 1.05] : [l.s * .5, .35, -.75]), k); } const up = (fr ? .50 : .46) * (1 - fold * .75), wr = V.add(e, V.add([l.s * -.02, up, fr ? -.07 : -.13], [0, 0, 0])), [k, w] = ik2(a, wr, fr ? .39 : .41, fr ? .73 : .69, [l.s * 1.2, 1 - fold * .8, fr ? .25 : -.35]); setB(P, I[(fr ? 'arm' : 'thigh') + n], a, k, [0, 1, 0]); setB(P, I[(fr ? 'fore' : 'shin') + n], k, w, [0, 0, 1]); setB(P, I[(fr ? 'hand' : 'foot') + n], w, e, [0, 0, 1]); }
  },
  spitter(m, F, I, P, t) {
    const wi = m.wind || 0, sp = m.spit || 0, br = Math.sin(t * 2.6 + m.seed) * .015, y = br - wi * .06, r = (v) => { const q = R2([v[0], v[1] - .54, v[2]], -wi * .22 + sp * .18, Math.sin(t * 1.7 + m.seed) * .03); return [q[0], q[1] + .54 + y, q[2]]; }; setB(P, I.bodyA, r([0, .52, -.18]), r([0, .56, .16])); setB(P, I.sac, r([0, .74, -.16]), r([Math.sin(t * 2.1 + m.seed) * .02, 1.02 + wi * .07, -.24])); P.w[I.sac] = 1 + br * 2 + wi * .16 - sp * .22;
    const hy = clamp(m.look || 0, -.9, .9), n1 = r([Math.sin(hy) * .10, .92 + wi * .10, .36 - wi * .20 + sp * .1]), n2 = r([Math.sin(hy) * .24, 1.10 + wi * .12 - sp * .10, .52 - wi * .32 + sp * .22]), hd = V.norm([Math.sin(hy), (m.aimP || 0) - .1 + wi * .4, Math.cos(hy)]); setB(P, I.neck, r([0, .62, .20]), n1); setB(P, I.neck2, n1, n2); setB(P, I.head, n2, V.mad(n2, hd, .20)); P.w[I.neck] = 1 + wi * .5; P.w[I.head] = 1 + sp * .35 - wi * .1;
    for (const l of m.legs) { const n = (l.s > 0 ? 'L' : 'R') + l.i, a = r([l.s * .16, .51, l.i ? -.18 : .12]), e = V.scl(finv(F, l.w), 1 / m.s), [k, q] = ik2(a, e, .30, .62, [l.s, 1.1, l.i ? -.3 : .3]); setB(P, I['fem' + n], a, k, [0, 1, 0]); setB(P, I['tib' + n], k, q, [0, 1, 0]); }
  },
  hulk(m, F, I, P, t) {
    const wi = m.wind || 0, br = Math.sin(t * 1.6 + m.seed) * .02, run = m.st === 'charge' ? 1 : 0, y = br - wi * .16 - (m.stun > 0 ? .25 : 0) + run * Math.abs(Math.sin(t * 9)) * .10, pit = run * .12 - (m.roar || 0) * .38 + (m.stun > 0 ? .16 : 0), r = (v) => { const q = R2([v[0], v[1] - 1.2, v[2] + .4], pit, Math.sin(t * 1.3 + m.seed) * .025 + (m.stun > 0 ? Math.sin(t * 8) * .05 : 0)); return [q[0], q[1] + 1.2 + y, q[2] - .4]; }; setB(P, I.pelvis, r([0, 1.06, -.62]), r([0, 1.16, -.40])); setB(P, I.spine, r([0, 1.16, -.40]), r([0, 1.42, 0])); setB(P, I.chest, r([0, 1.42, 0]), r([0, 1.58, .40])); const lk = clamp(m.look || 0, -.6, .6), dn = run * .22 + wi * .16 - (m.roar || 0) * .1; setB(P, I.head, r([0, 1.42, .52]), r([Math.sin(lk) * .4, 1.24 - dn, .52 + Math.cos(lk) * .38])); const jo = .05 + (m.roar || 0) * .5 + Math.max(0, Math.sin(t * 1.9 + m.seed)) * .05; setB(P, I.jaw, r([Math.sin(lk) * .04, 1.24 - dn * .5, .56]), r([Math.sin(lk) * .36, 1.06 - dn - jo * .35, .84 - jo * .2]));
    for (const l of m.legs) { const n = l.s > 0 ? 'L' : 'R', fr = l.i === 0; let e = V.scl(finv(F, l.w), 1 / m.s); if (fr) { const sl = m.slam || 0; if (sl > 0) e = V.lerp(e, r([l.s * .45, 2.1, .75]), sl); const a = r([l.s * .46, 1.50, .28]), wr = V.add(e, [0, .40, -.08]), [k, w] = ik2(a, wr, .54, .62, [l.s * .8, .1, -1]); setB(P, I['arm' + n], a, k, [0, 0, 1]); setB(P, I['fore' + n], k, w, [0, 0, 1]); setB(P, I['hand' + n], w, e, [0, 0, 1]); } else { const a = r([l.s * .26, 1.02, -.56]), wr = V.add(e, [0, .20, -.20]), [k, w] = ik2(a, wr, .48, .46, [l.s * .3, .2, 1]); setB(P, I['thigh' + n], a, k, [0, 0, 1]); setB(P, I['shin' + n], k, w, [0, 0, 1]); setB(P, I['foot' + n], w, V.add(e, [0, .04, .10]), [0, 1, 0]); } }
  },
};
// two-legged walkers share one skeleton recipe
function biped(m, F, I, P, t, d) {
  const cr = m.crawl || 0, wi = m.wind || 0, sw = m.swing || 0, st = d.st, limp = Math.sin(t * 2.1 + m.seed), run = m.st === 'lunge' ? 1 : 0, sx = limp * .035 + (m.legs ? (m.legs[0].t < 1 ? -.03 : m.legs[1].t < 1 ? .03 : 0) : 0), stag = m.stag || 0;
  const hy = lerp(d.hip - .05 - run * .06 + Math.abs(limp) * .012 - wi * .04, .22, cr), lean = lerp(.16 + run * .34 + sw * .30 - wi * .14 - stag * .5 + (st ? .08 : 0), 1.28, cr), roll = limp * .06 + (m.rollS || 0) + stag * .2 * Math.sin(m.seed), hip = [sx, hy, lerp(0, -.35, cr)];
  const up = (len, k) => R2([0, len, 0], lean * k, roll * k); const p1 = V.add(hip, up(.12, .5)), s1 = V.add(p1, up(d.sp1, .8)), c1 = V.add(s1, up(d.sp2, 1)); setB(P, I.pelvis, V.add(hip, [0, 0, 0]), p1); setB(P, I.spine, p1, s1); setB(P, I.chest, s1, c1);
  const tw = m.twitch || 0, hp = lerp(lean * .55 - .15 + (m.nod || 0), .2, cr), hr = roll + Math.sin(t * .9 + m.seed) * .14 + tw, h0 = V.add(c1, up(d.nk, 1)), lk = clamp(m.look || 0, -.9, .9); const hd = R2([Math.sin(lk) * .05, d.hd, .03], hp, hr); setB(P, I.head, h0, V.add(h0, hd), [Math.sin(lk), 0, Math.cos(lk)]);
  const cd = V.norm(V.sub(c1, s1)); for (const s of [1, -1]) {
    const n = s > 0 ? 'L' : 'R', a = V.add(c1, V.add(V.scl(cd, -.07), [s * d.sh * Math.cos(roll), s * d.sh * Math.sin(roll), 0])), ph = Math.sin(m.ph + (s > 0 ? 0 : PI)), L = d.arm + d.fore; let h = [a[0] + s * (.09 + .03 * limp), a[1] - L * .93, a[2] + .10 + ph * .13 * Math.min(1, m.spd) + (run ? .32 : 0)]; if (run) h[1] += .22 + ph * .1; let hd2 = V.norm([s * .04, -1, .25]);
    if (cr) { const q = ph * .28; h = [a[0] + s * .26, .10 + Math.max(0, ph) * .12, a[2] + .30 + q]; hd2 = [0, -.35, 1]; }
    const lead = m.arm === undefined ? -1 : m.arm; if (wi > 0 && (s === lead || st)) { h = V.lerp(h, [a[0] + s * .30, a[1] + .34, a[2] - .12], wi); hd2 = V.norm([s * .2, 1, -.2]); } if (sw > 0 && (s === lead || st)) { const q = sw, rch = (st ? 1.35 : 1) * L; h = V.lerp([a[0] + s * .30, a[1] + .34, a[2] - .1], [a[0] - s * .22, a[1] - .30, a[2] + rch * .92], q); hd2 = V.norm([-s * .4, -.5, 1]); }
    const long = st && sw > 0 ? 1 + sw * (1 - sw) * 2.4 : 1, [k, w] = ik2(a, h, d.arm * long, d.fore * long, cr ? [s, .7, -.3] : [s * .7, -.1, -1]); setB(P, I['arm' + n], a, k); setB(P, I['fore' + n], k, w); setB(P, I['hand' + n], w, V.mad(w, hd2, d.hand * long));
    if (d.four) { const a2 = V.add(c1, V.add(V.scl(cd, -.26), [s * .22, 0, -.10])), w2 = Math.sin(t * 1.7 + s + m.seed) * .12, h2 = sw > 0 ? [a2[0] + s * .1, a2[1] + .1, a2[2] + .95] : V.add(a2, [s * (.62 + w2), .15 + w2 + wi * .5, .10 + wi * .1]), [k2, q2] = ik2(a2, h2, .39 * long, .53 * long, [s * .5, 1, -.6]); setB(P, I['arm' + n + '2'], a2, k2); setB(P, I['fore' + n + '2'], k2, q2); setB(P, I['hand' + n + '2'], q2, V.add(q2, V.scl(V.norm([s * .2, -.6, .7]), .36 * long))); }
    const l = m.legs[s > 0 ? 0 : 1], ha = V.add(hip, [s * d.hw, -.01, 0]); if (cr) { const kn = V.add(ha, [s * .05, -.08, -.38]), an = V.add(kn, [0, -.05, -.38]); setB(P, I['thigh' + n], ha, kn); setB(P, I['shin' + n], kn, an); setB(P, I['foot' + n], an, V.add(an, [0, -.04, -.18])); }
    else { const e = V.add(V.scl(finv(F, l.w), 1 / m.s), [0, d.ank, -.04]), [k2, w2] = ik2(ha, e, d.thigh, d.shin, [s * .12, 0, 1]); setB(P, I['thigh' + n], ha, k2); setB(P, I['shin' + n], k2, w2); const lf = l.t < 1 ? Math.sin(l.t * PI) * .10 : 0; setB(P, I['foot' + n], V.add(w2, [0, -.03, -.03]), V.add(w2, [s * .01, -.05 - lf, .19])); }
  }
  if (I.knot !== undefined) { const k = V.add(V.lerp(s1, c1, .12), [0, .02, .10]); setB(P, I.knot, k, V.add(k, [0, .14, 0])); P.w[I.knot] = 1 + .10 * Math.sin(t * 5 + m.seed); }
}
function poseMob(m, dt) {
  const F = mobF(m), P = m.P, I = m.M.rig.i, n = P.a.length; if (m.rag) { ragPose(m); hitsOf(m); return; }
  for (let i = 0; i < n; i++) P.u[i] = m.M.rig.u[i];   // facing starts from the rest pose every frame, or it would turn a little more each time
  POSE[m.type] ? POSE[m.type](m, F, I, P, G.time) : m.pose(m, F, I, P, G.time);
  for (let i = 0; i < n; i++) { P.a[i] = fpt(F, P.a[i][0] * m.s, P.a[i][1] * m.s, P.a[i][2] * m.s); P.b[i] = fpt(F, P.b[i][0] * m.s, P.b[i][1] * m.s, P.b[i][2] * m.s); P.u[i] = fdir(F, P.u[i][0], P.u[i][1], P.u[i][2]); P.w[i] = (P.w[i] || 1); }
  if (m.s !== 1) for (let i = 0; i < n; i++) P.s[i] = P.s[i] < .01 ? P.s[i] : m.s;
  if (m.reform > 0 && m.ragFrom) { const k = 1 - m.reform; for (let i = 0; i < n; i++) { const e = smooth(i / n * .4, i / n * .4 + .6, k), w = Math.sin(e * PI) * .25; P.a[i] = V.lerp(m.ragFrom.a[i], P.a[i], e); P.b[i] = V.lerp(m.ragFrom.b[i], P.b[i], e); P.a[i][1] += w * .3; P.b[i][1] += w * .3; } }
  for (const k in m.part) if (m.part[k]) for (const b of m.M.parts[k]) { P.s[I[b]] = .0001; P.a[I[b]] = P.a[I[m.M.parts[k][0]]].slice(); P.b[I[b]] = V.add(P.a[I[b]], [0, .001, 0]); }
  hitsOf(m);
}
function hitsOf(m) { const P = m.P, I = m.M.rig.i, H = m.M.hits; for (let i = 0; i < H.length; i++) { const h = H[i], b = I[h.b]; const q = V.lerp(P.a[b], P.b[b], h.t); if (h.off) { q[0] += h.off[0]; q[1] += h.off[1] * m.s; q[2] += h.off[2]; } m.hits[i] = q; } }

// ---------- ragdolls: joints as points, bones as sticks ----------
function ragBuild(M) {
  if (M.rd) return M.rd; const J = [], jt = (p) => { for (let i = 0; i < J.length; i++) if (V.dist(J[i], p) < .02) return i; J.push(p.slice()); return J.length - 1; }, rg = M.rig, B = rg.n.map((_, i) => [jt(rg.a[i]), jt(rg.b[i])]), C = [], has = new Set(), link = (a, b, s) => { const k = Math.min(a, b) + '_' + Math.max(a, b); if (a === b || has.has(k)) return; has.add(k); C.push([a, b, V.dist(J[a], J[b]), s]); };
  B.forEach(([a, b]) => link(a, b, 1)); const isB = new Set(B.map(b => b[1])); B.forEach(([a], i) => { if (isB.has(a)) return; let best = -1, bd = 1e9; B.forEach(([c, d], k) => { if (k === i || c === a) return; const A0 = rg.a[k], ab = V.sub(rg.b[k], A0), t = clamp(V.dot(V.sub(rg.a[i], A0), ab) / (V.dot(ab, ab) || 1), 0, 1), ds = V.dist(rg.a[i], V.mad(A0, ab, t)); if (ds < bd) { bd = ds; best = k; } }); if (best >= 0) { link(a, B[best][0], .9); link(a, B[best][1], .9); } B.forEach(([c], k) => { if (k !== i && !isB.has(c) && rg.n[k].slice(0, 3) === rg.n[i].slice(0, 3) && V.dist(rg.a[i], rg.a[k]) < .7) link(a, c, .9); }); });
  // keep knees and elbows from folding flat
  B.forEach(([a, b]) => { B.forEach(([c, d]) => { if (c === b) C.push([a, d, V.dist(J[a], J[d]) * .55, .5, 1]); }); }); return M.rd = { J, B, C };
}
function ragStart(m, imp, at, pow, loose) {
  const rd = ragBuild(m.M), P = m.P, X = rd.J.map(() => null); rd.B.forEach(([a, b], i) => { X[a] = X[a] || P.a[i].slice(); X[b] = P.b[i].slice(); }); const O = X.map(p => { const d = at ? V.dist(p, at) : 1, k = pow * (.35 + .65 * Math.exp(-d * 2.2)), v = V.add(V.scl(m.v, .012), V.add(V.scl(imp, k * .016), rv3(loose ? .055 : .008))); if (loose) v[1] += .035 * Math.random(); return V.sub(p, v); }); m.rag = { X, O, t: 0, still: 0, loose, u: P.u.map(u => u.slice()) };
}
function ragStep(m, dt) {
  const r = m.rag, rd = m.M.rd; if (r.still > 1.2 && !r.loose) return; r.t += dt; const n = Math.max(1, Math.min(3, Math.round(dt / .0125))), h = dt / n, fr = .02 * m.s; let mv = 0;
  for (let q = 0; q < n; q++) { const X = r.X, O = r.O; for (let i = 0; i < X.length; i++) { const p = X[i], o = O[i], vx = (p[0] - o[0]) * .985, vy = (p[1] - o[1]) * .985 - 11 * h * h, vz = (p[2] - o[2]) * .985; O[i] = p.slice(); p[0] += vx; p[1] += vy; p[2] += vz; mv = Math.max(mv, Math.abs(vx) + Math.abs(vz) + Math.abs(vy)); const y = floorY(p[0], p[2]) + .045 * m.s + fr; if (p[1] < y) { p[1] = y; O[i][0] += (p[0] - O[i][0]) * .55; O[i][2] += (p[2] - O[i][2]) * .55; O[i][1] = y + vy * .25; } if (!inRoomFast(p[0], p[2])) { p[0] = O[i][0]; p[2] = O[i][2]; } }
    for (let k = 0; k < 5; k++) for (const [a, b, L0, s, mn] of rd.C) { const A = X[a], B = X[b], dx = B[0] - A[0], dy = B[1] - A[1], dz = B[2] - A[2], d = Math.hypot(dx, dy, dz) || 1e-5, L = L0 * m.s; if (mn && d > L) continue; if (r.loose && s < 1) continue; const f = (d - L) / d * .5 * s; A[0] += dx * f; A[1] += dy * f; A[2] += dz * f; B[0] -= dx * f; B[1] -= dy * f; B[2] -= dz * f; } }
  if (mv < .004 && r.t > .6) r.still += dt; else r.still = 0;
}
function ragPose(m) { const r = m.rag, B = m.M.rd.B, P = m.P; for (let i = 0; i < B.length; i++) { P.a[i] = r.X[B[i][0]].slice(); P.b[i] = r.X[B[i][1]].slice(); P.u[i] = r.u[i]; } for (const k in m.part) if (m.part[k]) for (const b of m.M.parts[k]) { const I = m.M.rig.i; P.s[I[b]] = .0001; P.a[I[b]] = P.a[I[m.M.parts[k][0]]].slice(); P.b[I[b]] = V.add(P.a[I[b]], [0, .001, 0]); } }

// ---------- taking damage ----------
const KMUL = { weak: 2.4, body: 1, knot: 1, maw: 2.2, plate: .14, back: 2.2 };
// o: {p hit point, d direction, k hit kind, w weapon id, limb damage bonus, silent}
function damageMob(m, dmg, o) {
  if (m.dead) return 0; const k = o.k || 'body', limb = /^(arm|leg)[LR]$/.test(k); let mul = limb ? .72 : KMUL[k] || 1; if (k === 'maw' && m.open < .4 && !(m.roar > .3)) mul = 1; if (m.fold > .5) mul *= 2.2; if (o.pierce && k === 'plate') mul = .55; if (o.w === 'torch' && k === 'plate') mul = .5; if (o.w === 'arc') mul = k === 'plate' ? .5 : 1; if (k === 'weak' && o.weakMul) mul *= o.weakMul; if (k === 'knot' && o.weakMul) mul *= o.weakMul;
  if (m.onHit && m.onHit(m, dmg * mul, o) === false) return 0; const d = dmg * mul; m.flash = 1; m.alert = true; m.lastHurt = G.time; G.stats.dealt += Math.min(d, Math.max(0, m.hp));
  if (o.p && !o.silent) { const back = o.d ? V.scl(o.d, -1) : [0, 1, 0]; if (k === 'plate' && mul < .5) { FX.sparks(o.p, 5, back, 4, [6, 4.6, 3]); SND.hit('plate', o.p); } else { FX.goo(o.p, back, Math.min(9, 2 + Math.round(d * .7)), 2.6, m.T.goo); FX.mist(o.p, 1, .16, m.T.goo, .35); SND.hit(k === 'weak' || k === 'knot' ? 'weak' : 'flesh', o.p); } }
  if (m.type === 'stitcher' || m.type === 'stitchlord') return stitchHit(m, d, k, o);
  m.hp -= d; if (limb && m.M.parts && m.M.parts[k]) { m.pd[k] = (m.pd[k] || 0) + dmg * (o.limb || 1); const need = m.type === 'husk' ? 13 : 12; if (m.pd[k] >= need && !m.part[k]) sever(m, k, o); }
  if (k === 'weak' && m.type === 'husk' && m.hp <= 0) sever(m, 'head', o);
  if (m.hp <= 0) { killMob(m, o); return d; }
  if (o.w === 'spike' && m.T.spikeSlow) m.chill = Math.max(m.chill || 0, m.T.spikeSlow);
  if (d >= 6 || Math.random() < .3) { m.stag = Math.min(1, (m.stag || 0) + d * .035 / m.T.mass); if (d > 13 && m.T.mass < 2 && m.wind > 0 && m.type !== 'lurker') { m.wind = 0; m.st = 'chase'; m.cd = .5; } }
  if (m.type === 'husk' && m.st !== 'lunge' && m.cd < 9 && !m.crawl && Math.random() < .25) m.rage = 2; return d;
}
function sever(m, k, o) {
  if (!m.M.parts || !m.M.parts[k] || m.part[k]) return; const I = m.M.rig.i, bs = m.M.parts[k].map(b => I[b]), p = m.P.a[bs[0]].slice(), d = o.d || [0, 0, 1]; LIMBS.push({ m, M: m.M, bs, t: 14, p: p.slice(), v: V.add(V.scl(d, rr(1.5, 3.2)), [rr(-1, 1), rr(1.6, 3.2), rr(-1, 1)]), ax: V.norm(rv3(1)), a: 0, w: rr(5, 11), P: { a: m.P.a.map(v => v.slice()), b: m.P.b.map(v => v.slice()), u: m.P.u.map(v => v.slice()), s: m.P.s.slice(), w: m.P.w.slice() }, c: p.slice(), row: -1, tint: m.tint, sc: m.s }); while (LIMBS.length > 10) LIMBS.shift();
  m.part[k] = 1; SND.hit('sever', p); FX.goo(p, V.add(V.scl(d, .6), [0, .8, 0]), 16, 3.4, m.T.goo); FX.mist(p, 3, .3, m.T.goo, .5); gib('flesh', p, V.add(V.scl(d, 2), rv3(1.5)), .09); G.stats.limbs++;
  if (k[0] === 'l') { if (m.type === 'husk') { m.crawl = .001; m.st = 'chase'; m.wind = 0; } else m.lame = (m.lame || 0) + 1; }
}
function killMob(m, o) {
  if (m.dead) return; o = o || {}; m.dead = true; m.hp = 0; m.deadT = 0; G.stats.kills++; G.stats.by[m.type] = (G.stats.by[m.type] || 0) + 1; G.score += m.T.pts * (o.k === 'weak' || o.k === 'knot' ? 1.5 : 1); const d = o.d || rv3(1), c = V.add(m.p, [0, m.M.h * .5 * m.up, 0]);
  if (m.up < 0) { m.up = 1; } if (m.onDie) m.onDie(m, o); loot(m);
  if (m.type === 'skitter') { FX.goo(c, V.add(V.scl(d, .7), [0, .6, 0]), 9, 3, m.T.goo); FX.mist(c, 2, .24, m.T.goo, .5); for (let i = 0; i < 3; i++) gib('chitin', c, V.add(V.scl(d, rr(1, 4)), [rr(-1, 1), rr(1.5, 3.5), rr(-1, 1)]), rr(.035, .07)); }
  else { FX.goo(o.p || c, V.add(V.scl(d, .5), [0, .5, 0]), 14, 3, m.T.goo); }
  if (m.type === 'spitter') { const s = m.hits[0]; FX.goo(s, [0, 1, 0], 26, 4, BILE); FX.mist(s, 5, .8, [.38, .55, .06], .6); flash(s, LCOL.bile, 9, 6, .3); SND.hit('burst', s); for (const e of MOBS) if (e !== m && !e.dead && V.dist(e.p, m.p) < 2.6) damageMob(e, 12, { p: e.hits[0].slice(), d: V.norm(V.sub(e.p, m.p)), k: 'body', w: 'bile' }); if (V.dist(PL.p, m.p) < 2.0) hurtPlayer(8, m.p); stainAt([m.p[0], floorY(m.p[0], m.p[2]), m.p[2]], [0, 1, 0], 1.7, 'bile'); addPool(m.p, 1.1, 3, 6); }
  SND.mob('die_' + m.type, c); ragStart(m, d, o.p, (o.pow || 5) / Math.sqrt(m.T.mass)); if (m.type === 'husk' && !m.part.head && o.w !== 'torch' && Math.random() < (G.level >= 1 ? .4 : .22)) { m.release = .7; }
  if (o.w === 'torch' || m.burn > 0) m.char = .001;
}
// things that rebuild themselves
function stitchHit(m, d, k, o) {
  if (m.st === 'down') { if (k !== 'knot') return 0; m.khp -= d * (m.take || 1); m.flash = 1; if (m.khp <= 0) stitchEnd(m, o); return d; }
  if (k === 'knot') { m.khp -= d; G.score += 10; if (m.khp <= 0) { stitchEnd(m, o); return d; } } if (m.reform > 0) return 0;
  m.hp -= d * (o.w === 'torch' ? 1.3 : 1); if (m.hp > 0) { m.stag = Math.min(1, (m.stag || 0) + d * .02); return d; }
  m.downs = (m.downs || 0) + 1; m.st = 'down'; m.t = 0; m.wind = m.swing = 0; m.downT = Math.max(m.open0 || 0, m.T.boss ? m.open0 ? 0 : 5.2 : o.w === 'torch' || m.burn > 0 ? 7 : 3.6); ragStart(m, o.d || [0, 0, 1], o.p, 7, true); SND.mob('unravel', m.p); FX.goo(V.add(m.p, [0, 1.2, 0]), [0, .6, 0], 24, 4, ICHOR); FX.mist(V.add(m.p, [0, 1, 0]), 4, .7, ICHOR, .5); if (!G.seen.knot) { G.seen.knot = 1; HUD.say('It is pulling itself back together. <b>Shoot the glowing knot.</b>', 5); } if (m.onDown) m.onDown(m); return d;
}
function stitchEnd(m, o) { if (m.onKnot && m.onKnot(m, o) === false) return; const I = m.M.rig.i, p = V.lerp(m.P.a[I.knot], m.P.b[I.knot], .5); flash(p, [1, .7, .3], 26, 9, .5); FX.sparks(p, 24, [0, 1, 0], 5, [8, 5, 1.6]); FX.ember(p, 18, 2.4); SND.hit('knot', p); m.knotOut = true; m.P.w[I.knot] = .01; m.st = 'x'; if (m.rag) { const r = m.rag; r.loose = false; killMob(m, Object.assign({}, o, { k: 'knot', pow: 1 })); } else killMob(m, Object.assign({}, o, { k: 'knot', pow: 7 })); }

// ---------- thinking ----------
const toPl = (m) => [PL.p[0] - m.p[0], PL.p[2] - m.p[2]];
function moveMob(m, dx, dz, sp, dt, o) {
  o = o || {}; const T = m.T, l = Math.hypot(dx, dz); if (l > 1e-3) { dx /= l; dz /= l; } let sx = 0, sz = 0; for (const e of MOBS) { if (e === m || e.dead || e.up !== m.up) continue; const ex = m.p[0] - e.p[0], ez = m.p[2] - e.p[2], q = ex * ex + ez * ez, R1 = (T.r + e.T.r) * 1.15 + .05; if (q < R1 * R1 && q > 1e-6) { const d = Math.sqrt(q), k = (R1 - d) / R1; sx += ex / d * k; sz += ez / d * k; } }
  const slow = (m.stun > 0 ? 0 : 1) * (1 - Math.min(.7, m.stag || 0)) * (m.lame ? .62 : 1) * (m.chill > 0 ? .55 : 1), tx = dx * sp * slow * (l > 1e-3 ? 1 : 0) + sx * 2.4, tz = dz * sp * slow * (l > 1e-3 ? 1 : 0) + sz * 2.4, k = 1 - Math.exp(-(o.acc || 9) * dt); m.v[0] += (tx - m.v[0]) * k; m.v[2] += (tz - m.v[2]) * k; const st = Math.max(Math.abs(m.v[0]), Math.abs(m.v[2])) * dt, n = Math.max(1, Math.ceil(st / .2)); m.bump = null;
  for (let i = 0; i < n; i++) { const q = collide([m.p[0] + m.v[0] * dt / n, m.p[1], m.p[2] + m.v[2] * dt / n], T.r * m.s * (m.type === 'hulk' ? .9 : 1), { noBox: m.up < 0 || m.free > 0 }); m.p[0] = q[0]; m.p[2] = q[2]; if (q[3]) m.bump = q[3]; } if (m.leash) { const L = m.leash; m.p[0] = clamp(m.p[0], L[0], L[2]); m.p[2] = clamp(m.p[2], L[1], L[3]); } m.spd = Math.hypot(m.v[0], m.v[2]); m.ph += dt * (2.5 + m.spd * 2.6);
  // wedged behind something: after a moment it squeezes past
  if (m.free > 0) m.free -= dt; if (sp > .5 && l > 1e-3 && slow > .4) { m.wx = m.wx || m.p.slice(); m.wt = (m.wt || 0) + dt; if (m.wt > 1.6) { if (V.dist(m.wx, m.p) < .35 && !m.T.boss && V.dist(m.p, PL.p) > 2.2) m.free = 1.2; m.wx = m.p.slice(); m.wt = 0; } }
}
// while the player is shut in a safe room the creatures lose interest and drift off
function wander(m) {
  if (!m.wp || (m.wpT = (m.wpT || 0) - 1 / 60) < 0 || Math.hypot(m.wp[0] - m.p[0], m.wp[1] - m.p[2]) < .8) { m.wp = null; for (let k = 0; k < 14; k++) { const a = rnd() * TAU, l = rr(2.5, 9), x = m.p[0] + Math.sin(a) * l, z = m.p[2] + Math.cos(a) * l, nd = navDist(x, z); if (nd < 1e5 && nd > 7 && (nd > navDist(m.p[0], m.p[2]) - 1 || nd > 13) && freeAt(x, z, m.T.r + .05) && sight(m.p[0], m.p[2], x, z)) { m.wp = [x, z]; m.wpT = rr(2, 6); break; } } if (!m.wp) { m.wp = [m.p[0], m.p[2]]; m.wpT = rr(1, 3); } }
  const dx = m.wp[0] - m.p[0], dz = m.wp[1] - m.p[2], l = Math.hypot(dx, dz) || 1; return l < .5 ? [0, 0, 60, false] : [dx / l * .6, dz / l * .6, 60, false];
}
function chaseDir(m) { if (G.hideT > 2.5) return wander(m); const [dx, dz] = toPl(m), d = Math.hypot(dx, dz) || 1; if (d < 1.2 || (d < 12 && sight(m.p[0], m.p[2], PL.p[0], PL.p[2]) && sight(m.p[0] + dz / d * m.T.r, m.p[2] - dx / d * m.T.r, PL.p[0] + dz / d * m.T.r, PL.p[2] - dx / d * m.T.r) && sight(m.p[0] - dz / d * m.T.r, m.p[2] + dx / d * m.T.r, PL.p[0] - dz / d * m.T.r, PL.p[2] + dx / d * m.T.r))) return [dx / d, dz / d, d, true]; const n = navDir(m.p[0], m.p[2]); if (!n[0] && !n[1]) return [dx / d, dz / d, d, false]; return [n[0], n[1], d, false]; }
function faceTo(m, dx, dz, k, dt) { const a = Math.atan2(dx, dz), d = angDiff(m.yaw, a); m.yaw += clamp(d, -k * dt, k * dt); return Math.abs(d); }
const canSee = (m) => sight(m.p[0], m.p[2], PL.p[0], PL.p[2]);
const THINK = {
  skitter(m, dt) {
    if (m.air) { m.v[1] -= 13 * dt; m.p[1] += m.v[1] * dt; const q = collide([m.p[0] + m.v[0] * dt, m.p[1], m.p[2] + m.v[2] * dt], .12); m.p[0] = q[0]; m.p[2] = q[2]; if (m.bite && V.dist(V.add(m.p, [0, .1, 0]), [PL.p[0], PL.eye - .25, PL.p[2]]) < .62) { m.bite = false; hurtPlayer(m.T.dmg, m.p); m.v[0] *= -.5; m.v[2] *= -.5; m.v[1] = 1.5; SND.mob('bite', m.p); } const y = floorY(m.p[0], m.p[2]); if (m.p[1] <= y && m.v[1] < 0) { m.p[1] = y; m.air = false; m.v[1] = 0; m.cd = rr(.7, 1.6) * dif().agg; } return; }
    const [dx, dz, d, los] = chaseDir(m); m.cd -= dt; const D = dif().lil; if (m.wind > 0) { m.wind -= dt * D.wind; faceTo(m, ...toPl(m), 14, dt); moveMob(m, 0, 0, 0, dt); if (m.wind <= .05) { m.wind = 0; const T1 = .37 + d * .06, e = [PL.p[0] + PL.v[0] * .25 - m.p[0], 0, PL.p[2] + PL.v[2] * .25 - m.p[2]]; m.air = true; m.bite = true; m.v = [e[0] / T1, (PL.eye - .3 - m.p[1]) / T1 + 6.5 * T1, e[2] / T1]; SND.mob('leap', m.p); } return; }
    if (d < 2.9 && d > .5 && m.cd < 0 && los && G.time - (G.lastLeap || 0) > .28) { G.lastLeap = G.time; m.wind = 1; SND.mob('chitter', m.p); return; }
    m.dart = (m.dart || 0) - dt; if (m.dart < -D.stop) m.dart = rr(.6, 1.5); const w = Math.sin(G.time * 3.1 + m.seed) * .72, go = m.dart > 0 || d > 6 ? 1 : .06, back = d < 1.7 && m.cd > .2 ? -1 : 1, c = Math.cos(w * .8), s = Math.sin(w * .8), X = (dx * c - dz * s) * back, Z = (dx * s + dz * c) * back; moveMob(m, X, Z, m.T.spd * D.spd * go * (back < 0 ? .7 : 1), dt, { acc: 13 }); if (m.spd > .4) faceTo(m, m.v[0] * back, m.v[2] * back, 16, dt); else faceTo(m, dx, dz, 9, dt);
  },
  husk(m, dt) {
    const [dx, dz, d, los] = chaseDir(m); m.cd -= dt; m.twT = (m.twT || rr(1, 4)) - dt; if (m.twT < 0) { m.twT = rr(.8, 4.5); m.tw2 = rr(-.7, .7); m.twE = .16; SND.mob('click', m.p); } m.twE = (m.twE || 0) - dt; m.twitch = damp(m.twitch || 0, m.twE > 0 ? m.tw2 : 0, 34, dt); m.look = damp(m.look || 0, clamp(angDiff(m.yaw, Math.atan2(PL.p[0] - m.p[0], PL.p[2] - m.p[2])), -.9, .9), 5, dt); m.rage = (m.rage || 0) - dt;
    if (m.crawl) { m.crawl = Math.min(1, m.crawl + dt * 2.2); if (m.swing > 0) { m.swing -= dt * 2.6; moveMob(m, 0, 0, 0, dt); return; } if (d < 1.15 && m.cd < 0) { m.cd = 1.5; m.swing = 1; hurtPlayer(m.T.dmg * .55, m.p); SND.mob('swipe', m.p); return; } moveMob(m, dx, dz, (.55 + .75 * Math.max(0, Math.sin(m.ph))) * 1.35, dt); faceTo(m, dx, dz, 2.4, dt); return; }
    const arms = (m.part.armL ? 0 : 1) + (m.part.armR ? 0 : 1); if (m.swing > 0) { const p = m.swing; m.swing = Math.min(1, m.swing + dt * 4.2); if (p < .5 && m.swing >= .5 && d < 1.95 && Math.abs(angDiff(m.yaw, Math.atan2(PL.p[0] - m.p[0], PL.p[2] - m.p[2]))) < 1) { hurtPlayer(m.T.dmg * (arms ? 1 : .55), m.p); SND.mob('hitpl', m.p); } moveMob(m, 0, 0, 0, dt); if (m.swing >= 1) { m.swing = 0; m.cd = rr(.7, 1.4) * dif().agg; m.st = 'chase'; } return; }
    if (m.wind > 0) { m.wind = Math.min(1, m.wind + dt * 2.1); faceTo(m, ...toPl(m), 3, dt); moveMob(m, dx, dz, d > 1.3 ? 1.1 : 0, dt); if (m.wind >= 1) { m.wind = 0; m.swing = .01; SND.mob('swipe', m.p); } return; }
    if (d < 1.75 && m.cd < 0 && los) { m.wind = .01; m.arm = m.part.armR ? 1 : -1; SND.mob('growl_husk', m.p); return; }
    if (m.st === 'lunge') { m.t += dt; moveMob(m, dx, dz, m.T.run, dt, { acc: 6 }); faceTo(m, dx, dz, 4.5, dt); if (m.t > 2.0 || d < 1.5) { m.st = 'chase'; m.t = 0; m.cdL = rr(2.5, 5) * dif().agg; } return; }
    m.cdL = (m.cdL === undefined ? rr(.6, 3) : m.cdL) - dt * (m.rage > 0 ? 3 : 1); if (d < 8.5 && d > 2 && los && m.cdL < 0) { m.st = 'lunge'; m.t = 0; SND.mob('scream_husk', m.p); return; }
    moveMob(m, dx, dz, m.T.spd * (m.rage > 0 ? 1.7 : 1) * (1 + .2 * Math.sin(m.ph)), dt); faceTo(m, dx, dz, 2.6, dt);
  },
  lurker(m, dt) {
    const pd = Math.hypot(PL.p[0] - m.p[0], PL.p[2] - m.p[2]); m.look = damp(m.look || 0, clamp(angDiff(m.yaw, Math.atan2(PL.p[0] - m.p[0], PL.p[2] - m.p[2])) * m.up, -1.1, 1.1), 6, dt); m.twT = (m.twT || rr(1, 3)) - dt; if (m.twT < 0) { m.twT = rr(.6, 3); m.twitch = rr(-.5, .5); } m.twitch = damp(m.twitch || 0, 0, 12, dt);
    if (m.st === 'fold') { m.fold = 1; m.up = -1; m.p[1] = ceilY(m.p[0], m.p[2]) - .04; moveMob(m, 0, 0, 0, dt); m.snd -= dt; if (m.snd < 0) { m.snd = rr(2.5, 6); if (pd < 14) SND.mob('tick', m.p); } if (m.lastHurt || (pd < (m.near || 3.4) && Math.abs(floorY(m.p[0], m.p[2]) - PL.p[1]) < 2)) { m.st = 'drop'; m.t = 0; SND.mob('shriek', m.p); } return; }
    if (m.st === 'drop') { m.t += dt; m.fold = Math.max(0, 1 - m.t * 6); if (m.up < 0 && m.t > .16) { m.up = 1; m.air = true; m.v = [0, -2, 0]; m.p[1] -= .9; m.yaw += PI; } if (m.air) { m.v[1] -= 15 * dt; m.p[1] += m.v[1] * dt; const y = floorY(m.p[0], m.p[2]); if (m.p[1] <= y) { m.p[1] = y; m.air = false; m.v[1] = 0; m.st = 'chase'; m.t = 0; m.fold = 0; m.cd = rr(.5, .9); FX.dust(m.p, 5, [0, 1, 0], .5); SND.mob('land', m.p); PL.shake = Math.max(PL.shake, .15); } } return; }
    if (m.st === 'pounce') { m.t += dt; m.v[1] -= 13 * dt; m.p[1] += m.v[1] * dt; const q = collide([m.p[0] + m.v[0] * dt, m.p[1], m.p[2] + m.v[2] * dt], m.T.r); m.p[0] = q[0]; m.p[2] = q[2]; m.open = 1; if (m.bite && V.dist(m.p, PL.p) < 1.25) { m.bite = false; hurtPlayer(m.T.dmg, m.p, { knock: 2.5 }); SND.mob('hitpl', m.p); m.v[0] *= .2; m.v[2] *= .2; } const y = floorY(m.p[0], m.p[2]); if (m.p[1] <= y && m.v[1] < 0) { m.p[1] = y; m.v[1] = 0; m.air = false; m.st = 'flee'; m.t = 0; m.cd = rr(1.3, 2.6) * dif().agg; m.side = Math.random() < .5 ? -1 : 1; } return; }
    const [dx, dz, d, los] = chaseDir(m); m.cd -= dt; if (m.wind > 0) { m.wind = Math.min(1, m.wind + dt * 1.9); m.open = damp(m.open, 1, 9, dt); faceTo(m, ...toPl(m), 9, dt); moveMob(m, 0, 0, 0, dt); if (m.wind >= 1) { const T1 = .30 + d * .055, e = [PL.p[0] + PL.v[0] * .3 - m.p[0], PL.p[2] + PL.v[2] * .3 - m.p[2]]; m.wind = 0; m.st = 'pounce'; m.t = 0; m.air = true; m.bite = true; m.v = [e[0] / T1, 6.5 * T1 + .2, e[1] / T1]; SND.mob('shriek', m.p); } return; }
    m.open = damp(m.open, 0, 6, dt); if (m.st === 'flee') { m.t += dt; const a = Math.atan2(-dx, -dz) + m.side * (.9 + .5 * Math.sin(G.time * 2 + m.seed)); moveMob(m, Math.sin(a), Math.cos(a), m.T.spd * 1.15, dt, { acc: 12 }); if (m.spd > .5) faceTo(m, m.v[0], m.v[2], 9, dt); if (m.t > 1.1 && (d > 6.5 || m.bump || m.t > 2.2)) { m.st = 'chase'; m.t = 0; } return; }
    if (d < 5.6 && d > 1.3 && los && m.cd < 0 && G.time - (G.lastPounce || 0) > .9) { G.lastPounce = G.time; m.wind = .01; SND.mob('hiss', m.p); return; }
    if (d < 6.5 && los) { const s = m.side || (m.side = Math.random() < .5 ? -1 : 1), a = Math.atan2(dx, dz) + s * lerp(1.7, .5, smooth(3.4, 6.5, d)); if (m.bump && Math.random() < .2) m.side = -s; moveMob(m, Math.sin(a), Math.cos(a), m.T.spd * .8, dt, { acc: 10 }); faceTo(m, dx, dz, 7, dt); } else { moveMob(m, dx, dz, m.T.spd, dt, { acc: 10 }); if (m.spd > .3) faceTo(m, m.v[0], m.v[2], 8, dt); }
  },
  spitter(m, dt) {
    const [dx, dz, d, los] = chaseDir(m); m.cd -= dt; m.look = damp(m.look || 0, clamp(angDiff(m.yaw, Math.atan2(PL.p[0] - m.p[0], PL.p[2] - m.p[2])), -.9, .9), 6, dt); m.spit = Math.max(0, (m.spit || 0) - dt * 3); m.aimP = damp(m.aimP || 0, .28, 4, dt);
    if (m.wind > 0) { m.wind = Math.min(1, m.wind + dt * 1.15); faceTo(m, ...toPl(m), 3.5, dt); moveMob(m, 0, 0, 0, dt); if (m.wind >= 1) { m.wind = 0; m.spit = 1; m.cd = rr(1.7, 3.1) * dif().agg; const a = m.P.b[m.M.rig.i.head], T1 = clamp(d / 12, .45, 1.25), n = G.diff === 2 ? 2 : 1; for (let i = 0; i < n; i++) { const e = [PL.p[0] + PL.v[0] * T1 * .75 + (i ? rr(-1.4, 1.4) : 0), PL.p[1] + 1.1, PL.p[2] + PL.v[2] * T1 * .75 + (i ? rr(-1.4, 1.4) : 0)]; shoot({ kind: 'bile', p: a.slice(), v: [(e[0] - a[0]) / T1, (e[1] - a[1]) / T1 + 4.5 * T1, (e[2] - a[2]) / T1], g: 9, r: .30, dmg: m.T.dmg, t: 4 }); } SND.mob('spit', a); } return; }
    if (los && d < 15 && d > 2.2 && m.cd < 0) { m.wind = .01; SND.mob('gurgle', m.p); return; } let sx = dx, sz = dz, sp = m.T.spd; if (los) { if (d < 6.5) { sx = -dx; sz = -dz; sp *= 1.1; } else if (d < 12) { const s = Math.sin(G.time * .4 + m.seed) > 0 ? 1 : -1; sx = dz * s; sz = -dx * s; sp *= .7; } } moveMob(m, sx, sz, sp, dt); faceTo(m, PL.p[0] - m.p[0], PL.p[2] - m.p[2], 2.8, dt);
  },
  stitcher(m, dt) {
    if (m.khp === undefined) m.khp = m.T.boss ? 40 : 11; if (m.st === 'down') { m.t += dt; ragStep(m, dt); const X = m.rag.X, c = [0, 0, 0]; for (const p of X) for (let k = 0; k < 3; k++) c[k] += p[k] / X.length; m.p[0] = damp(m.p[0], c[0], 4, dt); m.p[2] = damp(m.p[2], c[2], 4, dt); const pull = smooth(m.downT * .45, m.downT, m.t); if (pull > 0) for (let i = 0; i < X.length; i++) { X[i][0] += (m.p[0] - X[i][0]) * pull * dt * 3; X[i][2] += (m.p[2] - X[i][2]) * pull * dt * 3; if (Math.random() < dt * 2) X[i][1] += .06; } if (Math.random() < dt * 5) SND.mob('squirm', m.p); if (m.t > m.downT && m.burn <= 0) { m.ragFrom = { a: m.P.a.map(v => v.slice()), b: m.P.b.map(v => v.slice()) }; m.rag = null; m.reform = 1; m.st = 'rise'; m.hp = m.max * (m.T.boss ? 1 : .7); m.khp = m.T.boss ? 40 : 11; m.p[1] = floorY(m.p[0], m.p[2]); const q = collide(m.p, m.T.r); m.p[0] = q[0]; m.p[2] = q[2]; initLegs(m); SND.mob('knit', m.p); } return; }
    if (m.reform > 0) { m.reform = Math.max(0, m.reform - dt * 1.05); moveMob(m, 0, 0, 0, dt); if (m.reform <= 0) { m.st = 'chase'; m.cd = .4; } return; }
    const [dx, dz, d, los] = chaseDir(m), rch = m.T.boss ? 4.0 : 3.0; m.cd -= dt; m.look = damp(m.look || 0, clamp(angDiff(m.yaw, Math.atan2(PL.p[0] - m.p[0], PL.p[2] - m.p[2])), -.9, .9), 5, dt); m.rollS = Math.sin(G.time * 3 + m.seed) * .06;
    if (m.swing > 0) { const p = m.swing; m.swing = Math.min(1, m.swing + dt * 2.9); if (p < .5 && m.swing >= .5 && d < rch + .35 && Math.abs(angDiff(m.yaw, Math.atan2(PL.p[0] - m.p[0], PL.p[2] - m.p[2]))) < .62 && canSee(m)) { hurtPlayer(m.T.dmg, m.p, { knock: 2 }); SND.mob('whip', PL.p); } moveMob(m, 0, 0, 0, dt); if (m.swing >= 1) { m.swing = 0; m.cd = rr(.9, 1.8) * dif().agg; if (m.T.boss && m.combo-- > 0) { m.wind = .5; } } return; }
    if (m.wind > 0) { m.wind = Math.min(1, m.wind + dt * (m.T.boss ? 1.9 : 1.7)); faceTo(m, ...toPl(m), 2.8, dt); moveMob(m, dx, dz, d > 1.6 ? 1.3 : 0, dt); if (m.wind >= 1) { m.wind = 0; m.swing = .01; SND.mob('swipe', m.p); } return; }
    if (d < rch && m.cd < 0 && los) { m.wind = .01; m.combo = m.T.boss ? (m.downs || 0) : 0; SND.mob('growl_st', m.p); return; } moveMob(m, dx, dz, m.T.spd * (m.T.boss ? 1 + .18 * (m.downs || 0) : 1) * (d > 9 ? 1.45 : 1), dt); faceTo(m, dx, dz, 3.4, dt);
  },
  hulk(m, dt) {
    const [dx, dz, d, los] = chaseDir(m); m.cd -= dt; m.look = damp(m.look || 0, clamp(angDiff(m.yaw, Math.atan2(PL.p[0] - m.p[0], PL.p[2] - m.p[2])), -.6, .6), 4, dt); m.slam = Math.max(0, (m.slam || 0));
    if (m.stun > 0) { moveMob(m, 0, 0, 0, dt); m.roar = Math.max(0, (m.roar || 0) - dt * 2); if (Math.random() < dt * 6) FX.dust(V.add(m.p, [rr(-1, 1), 1.6, rr(-1, 1)]), 1, [0, 1, 0], .3); return; }
    if (m.st === 'rear') { m.t += dt; m.roar = Math.min(1, m.t * 2.4); m.wind = m.t; faceTo(m, ...toPl(m), 2.2, dt); moveMob(m, 0, 0, 0, dt); if (m.t > 1.05 * dif().agg) { m.st = 'charge'; m.t = 0; m.roar = m.wind = 0; const [px, pz] = toPl(m), l = Math.hypot(px, pz) || 1; m.dir = [px / l, pz / l]; m.hitP = false; } return; }
    if (m.st === 'charge') { m.t += dt; const [px, pz] = toPl(m), a = Math.atan2(px, pz); if (m.t < .7) { const c = Math.atan2(m.dir[0], m.dir[1]), n = c + clamp(angDiff(c, a), -.7 * dt, .7 * dt); m.dir = [Math.sin(n), Math.cos(n)]; } moveMob(m, m.dir[0], m.dir[1], m.T.run, dt, { acc: 5 }); faceTo(m, m.dir[0], m.dir[1], 9, dt); if (!m.hitP && Math.hypot(px, pz) < 1.65) { m.hitP = true; hurtPlayer(m.T.dmg, m.p, { knock: 7 }); SND.mob('hitpl', m.p); } if (m.bump && m.t > .25 && m.spd < 5.5) { m.st = 'chase'; m.stun = 2.6; m.cd = 2; PL.shake = Math.max(PL.shake, .8); SND.mob('slam', m.p); FX.dust(fpt(mobF(m), 0, .6, 1.2), 14, V.scl([m.dir[0], .2, m.dir[1]], -1), .9); m.v = [0, 0, 0]; if (m.bump.breaks) m.bump.breaks(); } else if (m.t > 2.4) { m.st = 'chase'; m.cd = rr(1.6, 3) * dif().agg; } return; }
    if (m.st === 'slam') { m.t += dt; const up = .62 * dif().agg; m.slam = m.t < up ? smooth(0, up, m.t) : Math.max(0, 1 - (m.t - up) * 7); moveMob(m, 0, 0, 0, dt); if (m.t < up) faceTo(m, ...toPl(m), 2, dt); if (!m.done && m.t > up + .13) { m.done = true; const c = fpt(mobF(m), 0, .05, 1.2); PL.shake = Math.max(PL.shake, .9); SND.mob('slam', c); FX.ring(V.add(c, [0, .05, 0]), [0, 1, 0], 3.2, [1.5, 1.2, .9], .4); FX.dust(c, 16, [0, 1, 0], 1.0); if (Math.hypot(PL.p[0] - c[0], PL.p[2] - c[2]) < 2.7 && PL.dodge <= 0) hurtPlayer(m.T.dmg * .85, c, { knock: 5 }); } if (m.t > up + .75) { m.st = 'chase'; m.cd = rr(1, 2) * dif().agg; m.done = false; } return; }
    if (m.cd < 0 && los) { if (d < 2.9) { m.st = 'slam'; m.t = 0; m.done = false; SND.mob('growl_hulk', m.p); return; } if (d < 17 && d > 4) { m.st = 'rear'; m.t = 0; SND.mob('roar', m.p); return; } } moveMob(m, dx, dz, m.T.spd, dt, { acc: 4 }); faceTo(m, dx, dz, 1.9, dt);
  },
};
THINK.stitchlord = THINK.stitcher;

// ---------- all creatures, every step ----------
function mobsUpdate(dt) {
  NAV.t -= dt; if (NAV.t < 0) { NAV.t = .22; navUpdate(PL.p[0], PL.p[2]); }
  for (let i = MOBS.length - 1; i >= 0; i--) {
    const m = MOBS[i]; if (m.dead) { MOBS.splice(i, 1); m.deadT = 0; CORPSES.push(m); while (CORPSES.length > 12) CORPSES.shift(); continue; }
    m.flash = Math.max(0, m.flash - dt * 7); m.stag = Math.max(0, (m.stag || 0) - dt * 2.4); m.stun = Math.max(0, m.stun - dt); m.chill = Math.max(0, (m.chill || 0) - dt); m.wet = Math.max(0, m.wet - dt); m.snd -= dt; if (m.snd < 0 && m.st !== 'fold') { m.snd = rr(2.2, 6); SND.mob('idle_' + m.type, m.p); }
    if (m.burn > 0) { m.burn -= dt; m.bt = (m.bt || 0) - dt; if (m.bt < 0) { m.bt = .25; const h = m.hits[Math.floor(Math.random() * m.hits.length)]; damageMob(m, (m.burnDps || 8) * .25, { p: h, k: 'body', w: 'torch', silent: true }); if (m.dead) continue; } if (Math.random() < dt * 22) { const h = m.hits[Math.floor(Math.random() * m.hits.length)]; FX.flame(V.add(h, rv3(.12)), [0, .9, 0], rr(.12, .28), .4); } }
    if (m.climb) { const c = m.climb; c.t += dt; const k = clamp(c.t / c.d, 0, 1); m.p = [lerp(c.a[0], c.b[0], smooth(.35, 1, k)), lerp(c.a[1], c.b[1], smooth(0, .8, k)) + Math.sin(k * PI) * .18, lerp(c.a[2], c.b[2], smooth(.35, 1, k))]; m.v = [0, 0, 0]; if (k >= 1) { m.climb = null; m.p[1] = c.b[1]; } stepLegs(m, dt); poseMob(m, dt); continue; }
    if (!m.alert) { idle(m, dt); } else if (m.stun > 0 && m.type !== 'hulk') { moveMob(m, 0, 0, 0, dt); m.wind = 0; if (Math.random() < dt * 14) { const a = m.hits[Math.floor(Math.random() * m.hits.length)], b = m.hits[Math.floor(Math.random() * m.hits.length)]; if (V.dist(a, b) > .1) arc(a, b, [2, 5, 9], .006, .07); } } else (THINK[m.type] || m.think)(m, dt);
    if (m.st !== 'down' && !m.air && m.up > 0 && m.type !== 'none') m.p[1] = damp(m.p[1], floorY(m.p[0], m.p[2]), 18, dt); if (m.st !== 'down') stepLegs(m, dt); poseMob(m, dt);
  }
  for (let i = CORPSES.length - 1; i >= 0; i--) { const m = CORPSES[i]; m.deadT += dt; m.flash = Math.max(0, m.flash - dt * 7); if (m.release && (m.release -= dt) <= 0) { m.release = 0; const p = m.hits[1] || m.p; SND.mob('burst', p); FX.goo(p, [0, 1, 0], 14, 3, ICHOR); for (let k = 0; k < 2; k++) { const s = spawnMob('skitter', [p[0] + rr(-.2, .2), Math.max(p[1], floorY(p[0], p[2])), p[2] + rr(-.2, .2)], { zone: m.zone }); s.air = true; s.v = [rr(-1.6, 1.6), 3, rr(-1.6, 1.6)]; if (m.zone && m.zone.mobs) m.zone.mobs.push(s); } }
    if (m.char) { m.char = Math.min(1, m.char + dt * .8); if (Math.random() < dt * 9 && m.deadT < 4) FX.smoke(m.hits[Math.floor(Math.random() * m.hits.length)] || m.p, 1, .4, [.10, .09, .09], .4); } ragStep(m, dt); ragPose(m); hitsOf(m); m.ext[1] = m.deadT > 16 ? Math.min(1, (m.deadT - 16) * .4) : 0; if (m.deadT > 18.6) CORPSES.splice(i, 1); }
  for (let i = LIMBS.length - 1; i >= 0; i--) { const l = LIMBS[i]; l.t -= dt; if (l.t <= 0) { LIMBS.splice(i, 1); continue; } if (!l.rest) { l.v[1] -= 11 * dt; const n = V.mad(l.p, l.v, dt), y = floorY(n[0], n[2]) + .07; if (n[1] < y) { n[1] = y; if (Math.abs(l.v[1]) > 1) { SND.hit('thud', n); stainAt([n[0], y - .07, n[2]], [0, 1, 0], .3, 'splat'); } l.v[1] *= -.25; l.v[0] *= .5; l.v[2] *= .5; l.w *= .35; if (Math.abs(l.v[1]) < .4) l.rest = true; } if (inRoomFast(n[0], n[2])) l.p = n; else { l.v[0] *= -.4; l.v[2] *= -.4; } l.a += l.w * dt; } }
}
function idle(m, dt) { // unaware: stand, twitch, listen
  const d = V.dist(m.p, PL.p); moveMob(m, 0, 0, 0, dt); if (m.type === 'husk') { m.twT = (m.twT || 1) - dt; if (m.twT < 0) { m.twT = rr(1, 5); m.twitch = rr(-.6, .6); if (d < 10) SND.mob('click', m.p); } m.twitch = damp(m.twitch || 0, 0, 14, dt); m.nod = .28; }
  const f = Math.abs(angDiff(m.yaw, Math.atan2(PL.p[0] - m.p[0], PL.p[2] - m.p[2]))); if ((d < (m.wake || 4.2)) || (d < 13 && f < .9 && canSee(m)) || (PL.noise > 0 && d < PL.noise && navDist(m.p[0], m.p[2]) < PL.noise * 1.6)) { if (d < 2.4 || sight(m.p[0], m.p[2], PL.p[0], PL.p[2]) || PL.noise > d) { m.alert = true; m.nod = 0; m.cd = .6; if (m.type === 'husk') SND.mob('scream_husk', m.p); for (const e of MOBS) if (!e.alert && V.dist(e.p, m.p) < 7) e.alert = true; } }
}
function mobsDraw() { // fill bone rows and the draw list
  let row = 0; SCN.skins.length = 0; const add = (M, P, c, tint, ext, rad) => { if (row >= BONES.H) return; writeBones(row, M, P); SCN.skins.push({ mesh: M.mesh, row, c, rad, tint: tint || [1, 1, 1, 1], ext }); row++; };
  for (const m of MOBS) { const c = m.st === 'down' ? [m.p[0], m.p[1] + .4, m.p[2]] : V.add(m.p, [0, m.M.h * .5 * m.s * m.up, 0]); m.ext[0] = m.flash * .9; m.ext[2] = m.burn > 0 ? .35 : 0; if (V.dist2(c, CAM.p) < 60 * 60 && !m.hidden) add(m.M, m.P, c, m.tint ? (m.alert && m.ice ? [m.tint[0], m.tint[1], m.tint[2], 1] : m.tint) : [1, 1, 1, m.gl === undefined ? 1 : m.gl], m.ext, m.M.rad * m.s + .3); }
  for (const m of CORPSES) { m.ext[0] = m.flash * .9; m.ext[2] = m.char || 0; const c = m.hits[Math.min(1, m.hits.length - 1)]; add(m.M, m.P, c, [1, 1, 1, Math.max(.08, 1 - m.deadT * .5)], m.ext, m.M.rad * m.s + .6); }
  for (const m of W.extra) { const c = m.hits[Math.min(1, m.hits.length - 1)]; if (V.dist2(c, CAM.p) < 28 * 28) add(m.M, m.P, c, m.tint, m.ext, m.M.rad + .6); }
  for (const l of LIMBS) { const P = l.P, p0 = l.c, tr = (q) => V.add(l.p, rotAxis(V.sub(q, p0), l.ax, l.a)); const Q = { a: [], b: [], u: [], s: new Float32Array(P.s.length), w: P.w }; for (let i = 0; i < P.a.length; i++) { const on = l.bs.includes(i); Q.a.push(on ? tr(P.a[i]) : l.p.slice()); Q.b.push(on ? tr(P.b[i]) : V.add(l.p, [0, .001, 0])); Q.u.push(on ? rotAxis(P.u[i], l.ax, l.a) : [0, 0, 1]); Q.s[i] = on ? l.sc : .0001; } add(l.M, Q, l.p, null, [0, l.t < 2 ? 1 - l.t / 2 : 0, 0, 0], 1); }
  BONES.n = row;
}

// ---------- things in flight and things on the floor ----------
const SHOTS = [], POOLS = [];
function shoot(o) { SHOTS.push(o); return o; }
function addPool(p, r, t, dps) { POOLS.push({ p: [p[0], floorY(p[0], p[2]), p[2]], r, t, dps }); }
function shotsUpdate(dt) {
  for (let i = SHOTS.length - 1; i >= 0; i--) { const s = SHOTS[i]; s.t -= dt; if (s.t <= 0) { SHOTS.splice(i, 1); continue; } if (s.up) { s.up(s, dt); if (s.gone) SHOTS.splice(i, 1); continue; } s.v[1] -= (s.g || 0) * dt; const L = V.len(s.v) * dt, d = V.norm(s.v), h = rayWorld(s.p, d, L + .05);
    if (s.kind === 'bile') { if (Math.random() < .7) part(s.p, rv3(.4), .4, .05, .015, [.5, .8, .08], 1, { k: 3, g: 6, fin: 0 }); if (V.dist(s.p, [PL.p[0], clamp(s.p[1], PL.p[1] + .2, PL.eye), PL.p[2]]) < s.r + PL.r) { hurtPlayer(s.dmg, V.sub(s.p, V.scl(d, 2)), { bile: 1 }); bileBurst(s.p, .6); SHOTS.splice(i, 1); continue; } }
    if (h || s.p[1] < floorY(s.p[0], s.p[2])) { const q = h ? h.p : s.p, n = h ? h.n : [0, 1, 0]; if (s.kind === 'bile') { bileBurst(q, 1); stainAt(q, n, 1.0, 'bile'); if (n[1] > .5) addPool(q, .85, 2.6, 9); } SHOTS.splice(i, 1); continue; } s.p = V.mad(s.p, s.v, dt); }
  for (let i = POOLS.length - 1; i >= 0; i--) { const q = POOLS[i]; q.t -= dt; if (q.t <= 0) { POOLS.splice(i, 1); continue; } if (Math.random() < dt * 10) FX.mist(V.add(q.p, [rr(-q.r, q.r) * .6, .05, rr(-q.r, q.r) * .6]), 1, .3, q.col || [.38, .55, .06], .25); if (Math.hypot(PL.p[0] - q.p[0], PL.p[2] - q.p[2]) < q.r && Math.abs(PL.p[1] - q.p[1]) < .5) { q.a = (q.a || 0) + q.dps * dt; if (q.a > 3) { hurtPlayer(q.a, q.p, { soft: 1 }); q.a = 0; } } }
}
function bileBurst(p, k) { FX.goo(p, [0, 1, 0], Math.round(12 * k), 3, BILE); FX.mist(p, 3, .5 * k, [.40, .60, .08], .5); flash(p, LCOL.bile, 5 * k, 4, .25); SND.hit('burst', p); }

// ===================== computer drivers =====================
Core.Bot = (() => {
const { clamp, wrap, norm, dot, dist, T } = Core, { abs, min, max, hypot, atan2, sin, cos, sqrt, PI } = Math;
const SKILL = [
  { react: 0.75, aim: 0.1, lead: 0.3, push: 0.15, dodge: 0.05, gap: 1.7, bar: 0.22, boost: 0.2, think: 0.4, speed: 0.75 },
  { react: 0.42, aim: 0.05, lead: 0.75, push: 0.6, dodge: 0.3, gap: 0.95, bar: 0.22, boost: 0.5, think: 0.26, speed: 0.92 },
  { react: 0.13, aim: 0.014, lead: 1, push: 0.9, dodge: 0.5, gap: 0.42, bar: 0.14, boost: 0.7, think: 0.15, speed: 1 },
];
class Bot {
  constructor(g, t, skill) { this.g = g; this.t = t; this.s = SKILL[clamp(skill, 0, 2)]; this.skill = skill; this.next = 0; this.path = null; this.pi = 0; this.target = null; this.seen = 0; this.goalT = 0; this.stuck = 0; this.back = 0; this.err = [0, 0]; this.errT = [0, 0]; this.errN = 0; this.gap = 0; this.value = 0; this.los = false; this.spawnN = -1; this.wander = g.rnd() * 9; this.bold = g.rnd() * 0.5; this.dodgeT = 0; this.dth = 0; }
  // how dangerous it would be for a tank at p to be pushed along dir: open drops and up-ramps score high
  risk(p, dir) {
    const g = this.g, l = hypot(dir[0], dir[2]) || 1, dx = dir[0] / l, dz = dir[2] / l; let y = p[1], v = 0;
    for (let i = 1; i <= 6; i++) { const s = i * 2.6, x = p[0] + dx * s, z = p[2] + dz * s, h = g.world.ray([x, y + 2.2, z], [0, -1, 0], 60, true), gy = h ? y + 2.2 - h.t : -99; if (gy > y + 1.9) break; if (y - gy > 4.5) { v = max(v, (1.15 - s / 18) * (y - gy > 9 ? 1 : 0.75)); break; } if (gy - y > 0.5) v = max(v, s < 6 ? 0.95 : s < 9 ? 0.55 : 0.3); y = gy; }
    return min(1, v);
  }
  see(a, b) { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = hypot(...d); return !this.g.world.ray(a, [d[0] / l, d[1] / l, d[2] / l], l, true); }
  pickTarget() {
    const g = this.g, t = this.t, me = t.turretPos(); let best = null, bs = -1e9;
    for (const o of g.tanks) {
      if (!o.alive || !g.foes(t, o)) continue; const d = dist(t.p, o.p), los = d < 80 && this.see(me, [o.p[0], o.p[1] + 0.5, o.p[2]]);
      let s = -d * 0.9 + (los ? 26 : 0) + (o === this.target ? 9 : 0) - (o.shield > 0.4 ? 14 : 0) + (t.by === o.id ? 8 : 0); if (los) s += this.risk(o.p, [o.p[0] - t.p[0], 0, o.p[2] - t.p[2]]) * 26 * this.s.push + (o.air > 0.2 ? 10 * this.s.push : 0);
      for (const b of g.tanks) if (b !== t && b.bot && b.bot.target === o && !g.foes(b, t)) s -= 7; if (s > bs) { bs = s; best = o; this.los = los; }
    }
    if (best !== this.target) { this.target = best; this.seen = 0; }
  }
  pickGoal() {
    const g = this.g, t = this.t, nav = g.nav, here = nav.find(t.p[0], t.p[1] - 0.7, t.p[2]); if (!here) { this.path = null; return; }
    this.goalT = g.t + 1.6 + g.rnd() * 1.4; let goal = null; const o = this.target, low = t.ammo === 0 || t.hp < 34 && this.skill > 0;
    if (low) { let bd = 1e9; for (const p of g.world.pads) { const d = dist(p.p, t.p) + (g.tanks.some(o => o.alive && g.foes(o, t) && dist(o.p, p.p) < 7) ? 25 : 0); if (d < bd) { bd = d; goal = nav.find(...p.p); } } if (t.ammo === 0 && t.hp > 50 && bd > 26) goal = null; }
    if (!goal && t.ammo === 0 && this.skill > 0) { let bs = -1e9; const pool = nav.nodes; for (let i = 0; i < 40; i++) { const n = pool[(g.rnd() * pool.length) | 0]; if (!n.on || n.tight > 1) continue; nav.rate(n); const my = hypot(n.x - t.p[0], n.z - t.p[2]); if (my > 30) continue; let q = -my * 0.6 - n.danger * 40 - n.open * 14 - n.belt * 13; if (o && !this.see([n.x, n.y + 1.5, n.z], [o.p[0], o.p[1] + 0.8, o.p[2]])) q += 12; if (q > bs) { bs = q; goal = n; } } } // rack empty: get out of sight until it fills
    if (!goal && o) { // look for a spot that lines the target up with a ledge
      let bs = -1e9; const ty = o.p[1] + 0.4, pool = nav.nodes, care = min(0.65, this.s.push) * (1.1 - this.bold);
      for (let i = 0; i < 34; i++) {
        const n = pool[(g.rnd() * pool.length) | 0]; if (!n.on || n.tight > 1) continue; nav.rate(n); const d = hypot(n.x - o.p[0], n.z - o.p[2]), my = hypot(n.x - t.p[0], n.z - t.p[2]); if (d < 6 || d > 46) continue;
        let s = -abs(d - 19) * 0.7 - my * (0.42 - 0.3 * this.bold) + min(n.edge, 6) * 1.2 + (n.y - o.p[1]) * 0.3 - (n.ramp ? 7 : 0) - n.belt * 13 - n.danger * 26 * care - n.open * 5 * care - this.risk([n.x, n.y + 0.7, n.z], [n.x - o.p[0], 0, n.z - o.p[2]]) * 20 * this.s.push; if (this.see([n.x, n.y + 1.7, n.z], [o.p[0], ty, o.p[2]])) s += 20 + 16 * this.bold + this.risk(o.p, [o.p[0] - n.x, 0, o.p[2] - n.z]) * 30 * this.s.push;
        if (s > bs) { bs = s; goal = n; }
      }
      if (!goal) goal = nav.find(o.p[0], o.p[1] - 0.7, o.p[2]);
    }
    if (!goal) goal = nav.nodes[(g.rnd() * nav.nodes.length) | 0];
    this.path = nav.path(here, goal, (1.6 + this.skill) * (1.15 - this.bold * 0.7)); this.pi = 0; if (!this.path) this.goalT = g.t + 0.4;
  }
  update(dt) {
    const g = this.g, t = this.t, I = t.in, s = this.s; if (!t.alive) { I.th = I.st = I.fire = I.turbo = 0; return; }
    if (t.spawnN !== this.spawnN) { this.spawnN = t.spawnN; this.path = null; this.goalT = 0; this.target = null; this.back = 0; this.stuck = 0; }
    if (g.t >= this.next) { this.next = g.t + s.think * (0.8 + g.rnd() * 0.5); this.pickTarget(); if (g.t >= this.goalT || !this.path) this.pickGoal(); this.look(); }
    // ----- driving -----
    this.bold = clamp(this.bold + dt * (this.los && t.ammo > 0 ? -0.5 : t.ammo > 1 ? 0.34 : -0.1), 0, 1); let th = 0, st = 0, turbo = 0; const yaw = t.yaw(), f = t.fwd(), sp = dot(t.v, f), nav = g.nav, here = nav.find(t.p[0], t.p[1] - 0.7, t.p[2]);
    if (t.soft) { /* flying off a launch pad: leave it alone */ } else if (t.wheels === 0 && t.air > 0.25) { // in the air: steer the turbo toward solid ground
      if (this.airT !== t.spawnN + '|' + ((t.air < 0.4) | 0)) { this.airT = t.spawnN + '|' + ((t.air < 0.4) | 0); this.save = null; let bd = 1e9; const fall = 0.9; for (let i = 0; i < nav.nodes.length; i += 3) { const n = nav.nodes[i]; if (!n.on || n.y > t.p[1] + 1 || n.edge < 1.5) continue; const d = hypot(n.x - t.p[0] - t.v[0] * fall, n.z - t.p[2] - t.v[2] * fall) + max(0, t.p[1] - n.y - 9) * 0.8; if (d < bd) { bd = d; this.save = n; } } }
      if (this.save) { const dx = this.save.x - t.p[0] - t.v[0] * 0.5, dz = this.save.z - t.p[2] - t.v[2] * 0.5, l = hypot(dx, dz) || 1, al = (f[0] * dx + f[2] * dz) / l, e = wrap(atan2(dx, dz) - yaw); th = al >= 0 ? 1 : -1; st = clamp(-(al >= 0 ? e : wrap(e + PI)) * 2, -1, 1); if (abs(al) > 0.45 && l > 2.5 && this.skill + g.rnd() * 0.02 > 0.4) turbo = 1; }
    } else if (t.shock > 0.05 && here && here.edge < 6 && this.skill > 0) { // just got shoved: fight the slide
      th = sp > 0 ? -1 : 1; if (abs(sp) > 5 && s.boost > 0.5) turbo = 1;
    } else if (this.back > 0) { this.back -= dt; th = -0.8; st = this.backS; if (here && here.edge < 2.5) th = -0.35; }
    else if (this.path && this.path.length) {
      const P = this.path; while (this.pi < P.length - 1 && hypot(P[this.pi].x - t.p[0], P[this.pi].z - t.p[2]) < (P[this.pi].pad ? 1.5 : P[this.pi].tight || P[this.pi].wall < 2.1 ? 1.7 : P[this.pi].edge < 4.1 ? 2.1 : 3.4)) this.pi++;
      let k = this.pi; for (let j = min(P.length - 1, this.pi + 4); j > this.pi; j--) { let ok = !P.slice(this.pi, j).some(q => q.pad); const a = P[j]; for (let q = 1; q < 4 && ok; q++) { const u = q / 4, n = nav.find(t.p[0] + (a.x - t.p[0]) * u, P[this.pi].y + (a.y - P[this.pi].y) * u, t.p[2] + (a.z - t.p[2]) * u); if (!n || n.edge < 0.5 && a.edge > 1 || n.wall < 0.5 || n.tight > 0 || hypot(n.x - (t.p[0] + (a.x - t.p[0]) * u), n.z - (t.p[2] + (a.z - t.p[2]) * u)) > 1.6) ok = false; } if (ok) { k = j; break; } }
      const n = P[k], dx = n.x - t.p[0], dz = n.z - t.p[2], d = hypot(dx, dz); let e = wrap(atan2(dx, dz) - yaw); const last = k === P.length - 1;
      if (last && d < 2.6 && here && here.belt) { this.goalT = 0; th = 0.6; } else if (last && d < 2.6) { // arrived: keep rocking back and forth so shots miss
        if (this.los && this.skill > 0) { th = sin(g.t * 1.5 + this.wander) > 0 ? 0.55 : -0.55; if (here && here.edge < 4.1) { const q = nav.nodes[this.inner(here)]; const al = f[0] * (q.x - here.x) + f[2] * (q.z - here.z); th = al > 0 ? 0.6 : -0.6; } } if (g.t > this.goalT - 0.6) this.goalT = 0;
      } else {
        const rev = abs(e) > 2.3 && d < 9 && !n.ramp; if (rev) { e = wrap(e + PI); th = -1; } else th = abs(e) < 0.5 ? 1 : abs(e) < 1.1 ? 0.5 : 0.08; st = clamp(-e * 2.4, -1, 1);
        if (here && here.edge < 4.1 && abs(e) > 0.35) th *= 0.55; if (here && here.edge < 2.1 && sp > 9) th = min(th, 0.2); th *= s.speed;
        if (!rev && s.think < 0.35) { // slow down in time for the next bend
          let run = d, vmax = 99; for (let j = k; j < min(P.length - 1, k + 8); j++) { const a = P[j], b = P[j + 1], w = abs(wrap(atan2(b.x - a.x, b.z - a.z) - yaw)); if (w > 0.6 && a.edge < 6.2) vmax = min(vmax, sqrt(26 + 17 * (g.A.grip || 1) * run)); run += hypot(b.x - a.x, b.z - a.z); } if (sp > vmax) th = -0.7; }
        if (!rev && abs(e) < 0.1 && d > 7 && t.boost > 0.6 && here && here.edge > 3 && g.rnd() < s.boost * 0.05) { let good = this.pi + 7 < P.length; for (let j = this.pi; good && j < this.pi + 7; j++) if (P[j].edge < 2.1 || abs(P[j].y - here.y) > 1.2 || abs(wrap(atan2(P[j + 1].x - P[j].x, P[j + 1].z - P[j].z) - yaw)) > 0.5) good = false; if (good) this.run = g.t + 0.4; } if (this.run > g.t && abs(e) < 0.3) turbo = 1;
        if (abs(sp) < 0.8 && abs(th) > 0.3 && t.wheels > 0) { this.stuck += dt; if (this.stuck > 0.9) { this.stuck = 0; this.back = 0.7; this.backS = g.rnd() < 0.5 ? -1 : 1; this.goalT = 0; } } else this.stuck = max(0, this.stuck - dt * 2);
      }
    }
    if (this.dodgeT > g.t && t.wheels > 3) { th = this.dth; if (s.boost > 0.5 && t.boost > 0.3) turbo = 1; }
    if (t.wheels > 3 && t.shock <= 0 && abs(sp) > 2.5) { // look where the tank is headed, and brake for a drop
      const vx = t.v[0], vz = t.v[2], v = hypot(vx, vz) || 1, L = v * v / (21 * (g.A.grip || 1)) + v * (this.skill ? 0.14 : 0.06) + 1.9; let drop = false, py = t.p[1] - 0.8, pd = 0; for (const k of [0.25, 0.42, 0.6, 0.8, 1]) { const d = L * k, x = t.p[0] + vx / v * d, z = t.p[2] + vz / v * d, y = max(t.p[1], py) + 2.6 + max(0, t.v[1] / v) * d, h = g.world.ray([x, y, z], [0, -1, 0], 60, true), gy = h ? y - h.t : -99; if (py - gy > (d - pd) * 1.05 + 1.7) { drop = true; break; } py = gy; pd = d; } // a ramp down is fine, a ledge is not
      if (drop) { th = sp > 0 ? -1 : 1; turbo = 0; if (v > 9) st *= 0.3; }
    }
    if (t.wheels > 3 && Math.abs(th) > 0.05 && this.skill >= 0) { // never creep over an edge: look just past the leading corners
      const sg = th > 0 ? 1 : -1, r = [t.R[0], t.R[6]]; let open = 0; for (const s2 of [-1, 1]) { const x = t.p[0] + f[0] * sg * 2.9 + r[0] * s2 * 1.1, z = t.p[2] + f[2] * sg * 2.9 + r[1] * s2 * 1.1, y = t.p[1] + 1.8 + f[1] * sg * 2.9, h = g.world.ray([x, y, z], [0, -1, 0], 7, true); if (!h) open += s2; if (!h) this.lip = g.t; } if (this.lip === g.t) { if (sp * sg > 1.2) th = -sg; else { th = -0.35 * sg; } turbo = 0; if (!st) st = open >= 0 ? 0.8 : -0.8; }
    }
    I.th = th; I.st = st; I.turbo = turbo;
    // ----- gunnery -----
    const o = this.target; I.fire = 0; this.gap -= dt; if (g.t > this.errN) { this.errN = g.t + 0.35 + g.rnd() * 0.5; this.errT = [(g.rnd() + g.rnd() - 1) * 2 * s.aim, (g.rnd() + g.rnd() - 1) * 1.1 * s.aim]; } const ek = 1 - Math.exp(-dt * 5); this.err[0] += (this.errT[0] - this.err[0]) * ek; this.err[1] += (this.errT[1] - this.err[1]) * ek;
    if (o && o.alive) {
      const m = t.turretPos(); let tt = dist(m, o.p) / T.missileSpeed, q; for (let i = 0; i < 2; i++) { q = [o.p[0] + o.v[0] * tt * s.lead, o.p[1] + 0.3 + (o.wheels ? o.v[1] : o.v[1] - g.g * tt * 0.5) * tt * s.lead, o.p[2] + o.v[2] * tt * s.lead]; tt = dist(m, q) / T.missileSpeed; }
      const d = [q[0] - m[0], q[1] - m[1], q[2] - m[2]], h = hypot(d[0], d[2]), w = 1 + hypot(o.v[0], o.v[2]) * 0.04; I.ay = atan2(d[0], d[2]) + this.err[0] * w; I.ap = atan2(d[1], h) + this.err[1] * w;
      if (this.los) this.seen += dt; else this.seen = max(0, this.seen - dt * 2);
      if (this.los && this.seen > s.react && this.gap <= 0 && t.ammo > 0 && t.shield < T.shield - 0.5 && o.shield <= 0.05) {
        const a = t.aim(), l = hypot(...d), al = dot(a, d) / l, off = sqrt(max(0, 1 - al * al)) * l; const bar = t.ammo === T.rack ? (this.skill ? 0.1 : 0.02) : t.ammo > 1 ? s.bar * 1.1 : s.bar * 2; // save the last missiles for shots that matter
        if (al > 0 && off < 1.7 + s.aim * 10 && l < 75 && (this.value >= bar || g.rnd() < 0.004)) { const f2 = g.sight(m, a, l + 4, t); if (!f2 || f2.t > l - 5 || f2.tank && g.foes(t, f2.tank)) { if (l > 5.5) { I.fire = 1; this.gap = s.gap * (0.7 + g.rnd() * 0.7) * (this.value > 0.6 ? 0.55 : 1); } } }
      }
    } else { I.ay = yaw + sin(g.t * 0.7 + this.wander) * 0.8; I.ap = 0; }
  }
  inner(n) { let b = n.i; for (let e = 0; e < n.e.length; e += 2) if (this.g.nav.nodes[n.e[e]].edge > this.g.nav.nodes[b].edge) b = n.e[e]; return b; }
  look() { // value of the current shot, and incoming missiles
    const g = this.g, t = this.t, o = this.target; this.value = 0; if (o && this.los) { const a = [o.p[0] - t.p[0], 0, o.p[2] - t.p[2]]; const l = hypot(a[0], a[2]) || 1, sx = a[0] / l, sz = a[2] / l; if (o.air > 0.2 && !o.wheels) this.value = 0.8; else if (o.clamp >= 1 || g.braced(o, sx, sz)) this.value = 0; else { const now = this.risk(o.p, a); let next = 0; if (now < 0.5) { const n = g.nav.find(o.p[0] + sx * 9, o.p[1] - 0.7, o.p[2] + sz * 9); if (n) next = min(0.5, g.nav.rate(n).danger * 1.1); } this.value = max(now, next) * this.s.push + (1 - this.s.push) * 0.4; } }
    for (const m of g.missiles) { if (m.by === t.id || !g.foes(g.tanks[m.by], t)) continue; const r = [t.p[0] - m.p[0], t.p[1] - m.p[1], t.p[2] - m.p[2]], k = dot(r, m.d); if (k < 4 || k > 45) continue; const miss = sqrt(max(0, dot(r, r) - k * k)); if (miss < 3 && g.rnd() < this.s.dodge) { const f = t.fwd(), side = abs(f[0] * m.d[2] - f[2] * m.d[0]); if (side > 0.45) { const c = [r[0] - m.d[0] * k, 0, r[2] - m.d[2] * k], al = f[0] * c[0] + f[2] * c[2]; this.dth = al >= 0 ? 1 : -1; this.dodgeT = g.t + 0.45; } } }
  }
}
Bot.SKILL = SKILL; return Bot;
})();
const NAV = {};
Core.Game.prototype.fillBots = function (counts) { // top every team up to `size` with bots, or make room
  const o = this.o, names = Core.BOTS.slice(); for (const t of this.tanks) { const i = names.indexOf(t.name); if (i >= 0) names.splice(i, 1); } const pick = () => names.length ? names.splice((this.rnd() * names.length) | 0, 1)[0] : 'Bot ' + this.tanks.length;
  if (!this.nav) this.nav = NAV[o.arena] || (NAV[o.arena] = Core.buildNav(this.world, this.A.bounds, this.killY)); // the floor plan never changes, so one build serves every match
  const n = o.ffa ? 1 : o.teams; for (let k = 0; k < (o.ffa ? o.size : o.size); k++) for (let i = 0; i < n; i++) { const have = o.ffa ? this.tanks.length : this.tanks.filter(t => t.team === i).length; if (have < o.size) { const t = this.addTank(i, pick()); t.bot = new Core.Bot(this, t, o.skill); } }
  void counts;
};
Core.Game.prototype.think = function (dt) { for (const t of this.tanks) if (t.bot) t.bot.update(dt); };

// ===================== online play. The host runs the match; everyone else predicts it and gets corrected. =====================
const b64 = u => { let s = ''; for (let i = 0; i < u.length; i++) s += String.fromCharCode(u[i]); return btoa(s); }, unb64 = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
const REC = 40, RELAY = QS.get('relay') || 'wss://relay.thearcadeshelf.com', GAME_ID = 'whentanksfly';
const Net = {
  role: null, code: '', me: Array.from({ length: 6 }, () => 'abcdefghjkmnpqrstuvwxyz'[Math.random() * 23 | 0]).join(''), tr: null, peers: new Map(), epoch: 0, evs: [], evn: 0, seen: 0, lastSnap: 0, lastSend: 0, rtt: 0.08, hist: [], fc: 0, match: 0, hostId: '', state: '', snaps: 0, seq: 0, lobby: false, lobbyAt: 0, lobbyPeers: 0, lobbyPulseAt: 0, t0: performance.now(),
  now() { return (performance.now() - this.t0) / 1000; },
  canRoom() { return !!(window.claude && typeof window.claude.use === 'function'); },
  newCode() { return Array.from({ length: 5 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.random() * 32 | 0]).join(''); },
  async open(role, code) {
    this.close(); const seq = ++this.seq; this.role = role; this.code = code; this.epoch = role === 'host' ? 1 : 0; this.peers.clear(); this.evs = []; this.seen = 0; this.lastSnap = 0; this.hist = []; this.snaps = 0; this.lobby = true; this.lobbyAt = role === 'host' ? this.now() : 0; this.lobbyPeers = 0; this.lobbyPulseAt = 0; this.opened = this.now();
    const on = m => { if (this.seq === seq) this.recv(m); }, lost = w => { if (this.seq === seq) this.lost(w); };
    const tr = this.canRoom() ? await RoomLink(code, on, lost) : await RelayLink(code, on, lost);
    if (this.seq !== seq || !this.role) { tr.close(); throw new Error('The room was closed before it opened.'); }
    this.tr = tr; this.lobbyPeers = Math.max(0, +(tr.others || 0)); return tr;
  },
  close() { this.seq++; const tr = this.tr; this.tr = null; this.role = null; this.lobby = false; this.lobbyAt = 0; this.lobbyPeers = 0; if (tr) tr.close(); },
  lost(why) { if (this.role) UI.netLost(why); },
  pulseLobby(force) {
    if (!this.tr || !this.role || !this.lobby) return; const n = this.now(); if (!force && n - this.lobbyPulseAt < 1) return; this.lobbyPulseAt = n;
    const active = [...this.peers.values()].filter(p => n - p.at < 4).length; this.tr.send({ k: 'l', f: this.me, z: this.epoch, r: this.role, nm: cleanName(S.name || 'Player'), n: this.role === 'host' ? active : 0 });
  },
  // ---- host ----
  record(g, e) { // events the other screens need for effects and score lines
    if (this.role !== 'host') return; const r = v => Array.isArray(v) ? v.map(r) : typeof v === 'number' && !Number.isInteger(v) ? Math.round(v * 100) / 100 : v; if (/^(clank|dry|refill|land|jets|ram|turbo|muzzle|hurt|jump|gust|empty)$/.test(e.type)) return; const o = { i: ++this.evn, y: e.type, at: this.now() };
    if (e.type === 'fire') Object.assign(o, { a: [e.id, e.m, e.tube], p: r(e.p), d: e.d.map(v => Math.round(v * 1e4) / 1e4) }); else if (e.type === 'boom') Object.assign(o, { a: [e.m, e.by, e.tank], p: r(e.p), n: r(e.n), d: r(e.d), h: e.hits.map(h => [h.id, h.block | 0]) }); else if (e.type === 'kill') Object.assign(o, { a: [e.id, e.by, e.how, e.n, e.moon, e.streak, e.double, r(e.fall), r(e.hit), r(e.fd)], p: r(e.p), v: r(e.v), q: r(e.q) }); else if (e.type === 'glass') Object.assign(o, { a: [e.i, r(e.v)], p: r(e.p), d: r(e.d) }); else Object.assign(o, { x: r(Object.fromEntries(Object.entries(e).filter(([k]) => k !== 'type'))) }); this.evs.push(o);
  },
  pack(g) { const u = new Uint8Array(g.tanks.length * REC), d = new DataView(u.buffer); g.tanks.forEach((t, k) => { const o = k * REC, i16 = (q, v, s) => d.setInt16(o + q, clamp(Math.round(v * s), -32767, 32767), true); u[o] = t.id; u[o + 1] = (t.alive ? 1 : 0) | (t.boosting ? 2 : 0) | (t.in.turbo ? 4 : 0) | (t.air > 0.18 ? 8 : 0); for (let i = 0; i < 3; i++) { i16(2 + i * 2, t.p[i], 100); i16(16 + i * 2, t.v[i], 200); i16(22 + i * 2, t.w[i], 1000); } for (let i = 0; i < 4; i++) i16(8 + i * 2, t.q[i], 32767); i16(28, wrap(t.in.ay), 10000); i16(30, t.in.ap, 10000); d.setInt8(o + 32, Math.round(t.in.th * 100)); d.setInt8(o + 33, Math.round(t.in.st * 100)); u[o + 34] = clamp(Math.ceil(t.hp), 0, 100); u[o + 35] = t.ammo | t.tube << 4; u[o + 36] = t.boost * 255; u[o + 38] = clamp(t.shock, 0, 1.2) * 200; u[o + 39] = clamp(t.shield, 0, 2.5) * 100; }); return b64(u); },
  hostSend(g) {
    const n = this.now(), lossy = this.tr.lossy, o = g.o, ec = {}; this.evs = this.evs.filter(e => n - e.at < (lossy ? 1.1 : 0.3)); for (const [id, p] of this.peers) if (n - p.at < 4) ec[id] = [p.ct, Math.round((n - p.at) * 1000) / 1000];
    const m = { k: 's', f: this.me, z: this.epoch, c: [o.arena, o.ffa ? 1 : 0, o.teams, o.size, o.skill, o.limit, o.time, this.match], r: g.tanks.map(t => [t.team, t.name, t.human === 'local' ? this.me : t.human || 0, t.pts, t.kills, t.deaths, t.moons]), d: this.pack(g), g: [Math.round(g.left * 10) / 10, Math.round(Math.max(0, g.start) * 100) / 100, g.over ? 1 : 0, g.winner, g.sudden ? 1 : 0], s: o.ffa ? g.tanks.map(t => g.score[t.id] || 0) : g.score.slice(0, 4), gl: g.world.panels.map(b => b.up ? 1 : 0).join('').replace(/(.)\1*/g, q => q[0] + (q.length > 1 ? q.length + ',' : ',')), e: [], ec };
    let room = lossy ? 3850 - new TextEncoder().encode(JSON.stringify(m)).length : 1e6; for (let i = this.evs.length - 1; i >= 0; i--) { const e = this.evs[i]; if (!lossy && e.sent) break; const { at, sent, ...x } = e; void at; void sent; room -= JSON.stringify(x).length + 1; if (room < 0) break; m.e.unshift(x); e.sent = 1; } // inside claude.ai the room keeps only the newest state, so recent events repeat for a second
    this.tr.send(m);
  },
  seat(g, id, name) { // give a joining player a bot's tank, on the side with fewer people
    const open = g.tanks.filter(t => t.bot); if (!open.length) return null; const hum = k => g.tanks.filter(t => t.human && t.team === k).length; open.sort((a, b) => (g.o.ffa ? 0 : hum(a.team) - hum(b.team)) || a.id - b.id); const t = open[0]; t.bot = null; t.human = id; t.name = name; t.in.fire = 0; g.ev('join', { id: t.id, name }); return t;
  },
  seatLobby(g) { for (const [id, p] of this.peers) if (this.now() - p.at < 5) this.seat(g, id, p.name); },
  hostTick(g) { const n = this.now(); for (const [id, p] of this.peers) { let t = g.tanks.find(q => q.human === id); if (n - p.at > 5) { if (t) { g.ev('leave', { id: t.id, name: t.name }); t.human = null; t.name = Core.BOTS[(Math.random() * Core.BOTS.length) | 0]; t.bot = new Core.Bot(g, t, g.o.skill); } this.peers.delete(id); continue; } if (!t) t = this.seat(g, id, p.name); if (!t) continue; const x = p.x; t.in.th = x[0] / 100; t.in.st = x[1] / 100; t.in.ay = x[2] / 1e4; t.in.ap = x[3] / 1e4; t.in.turbo = x[5]; if (x[6] !== p.fc) { p.pend = 0.25; p.fc = x[6]; } p.pend = Math.max(0, (p.pend || 0) - 1 / 60); const want = x[4] || p.pend > 0; t.in.fire = want ? 1 : 0; if (t.cool > 0.3 && !x[4]) p.pend = 0; } },
  // ---- guest ----
  sendInput(I, fire, name) { this.tr.send({ k: 'i', f: this.me, z: this.epoch, nm: name, ct: Math.round(this.now() * 1000) / 1000, x: [Math.round(I.th * 100), Math.round(I.st * 100), Math.round(wrap(I.ay) * 1e4), Math.round(I.ap * 1e4), I.fire ? 1 : 0, I.turbo ? 1 : 0, this.fc] }); void fire; },
  recv(m) {
    if (!m || m.f === this.me) return; if (m.k === 'full') { this.lost('That room is full.'); return; }
    if (m.k === 'l') {
      if (typeof m.f !== 'string' || m.f.length > 12) return;
      if (this.role === 'host' && m.r === 'guest') { const p = this.peers.get(m.f) || { x: [0, 0, 0, 0, 0, 0, 0], fc: 0 }; p.at = this.now(); p.name = cleanName(m.nm); this.peers.set(m.f, p); }
      else if (this.role === 'guest' && m.r === 'host') { this.hostId = m.f; this.lobbyAt = this.now(); this.lobbyPeers = Math.max(0, +m.n || 0); }
      UI.lobbyUpdate?.(); return;
    }
    if (m.k === 'i' && this.role === 'host') { if (!Array.isArray(m.x) || typeof m.f !== 'string' || m.f.length > 12) return; const p = this.peers.get(m.f) || {}; if (p.ct && m.ct < p.ct) return; p.at = this.now(); p.ct = +m.ct || 0; p.x = m.x.map(Number).map(v => isFinite(v) ? v : 0); p.name = cleanName(m.nm); this.peers.set(m.f, p); return; }
    if (m.k === 's') { if (this.role === 'host') { if (m.z > this.epoch || m.z === this.epoch && m.f < this.me && this.snaps < 1 && this.now() - this.opened < 6) { this.role = 'guest'; this.epoch = m.z; } else return; } if (m.z < this.epoch) return; this.lobby = false; this.epoch = m.z; this.hostId = m.f; this.lastSnap = this.now(); this.snaps++; try { Main.onSnap(m); } catch (e) { report(e); } }
  },
  apply(g, m, my) { // copy a snapshot into the local match
    const u = unb64(m.d), d = new DataView(u.buffer); let first = this.snaps < 3;
    m.r.forEach((r, i) => { let t = g.tanks[i]; if (!t) { t = new Core.Tank(i, r[0] & 3, ''); if (g.o.ffa) t.color = Core.FFA[i % Core.FFA.length]; g.tanks.push(t); first = true; } t.name = cleanName(r[1]); t.human = r[2] || null; t.pts = r[3]; t.kills = r[4]; t.deaths = r[5]; t.moons = r[6]; t.local = r[2] === this.me; });
    for (let o = 0; o + REC <= u.length; o += REC) {
      const t = g.tanks[u[o]]; if (!t) continue; const i16 = (q, s) => d.getInt16(o + q, true) / s, fl = u[o + 1], alive = !!(fl & 1), p = [i16(2, 100), i16(4, 100), i16(6, 100)], q = Core.qnorm([i16(8, 32767), i16(10, 32767), i16(12, 32767), i16(14, 32767)]), v = [i16(16, 200), i16(18, 200), i16(20, 200)], w = [i16(22, 1000), i16(24, 1000), i16(26, 1000)];
      const born = alive && !t.alive; t.alive = alive; t.hp = u[o + 34]; t.shield = u[o + 39] / 100; const mine = t === my; if (!mine || Math.abs((u[o + 35] & 15) - t.ammo) > 0) { t.ammo = u[o + 35] & 15; t.tube = u[o + 35] >> 4; } t.shock = Math.max(u[o + 38] / 200, 0); if (!mine) { t.boost = u[o + 36] / 255; t.in.th = d.getInt8(o + 32) / 100; t.in.st = d.getInt8(o + 33) / 100; t.in.ay = i16(28, 10000); t.in.ap = i16(30, 10000); t.in.turbo = fl & 4 ? 1 : 0; } else t.boost += (u[o + 36] / 255 - t.boost) * 0.2;
      const vis = Main.vis.get(t.id), old = t.p.slice(); if (born || first || !vis) { t.p = p; t.q = q; t.v = v; t.w = w; t.sync(); if (vis) vis.off = [0, 0, 0]; if (mine) this.hist.length = 0; continue; }
      if (!alive) continue;
      if (mine && m.ec[this.me]) { // compare with where we thought we were at that moment
        const [ct, held] = m.ec[this.me], at = ct + held; this.rtt = lerp(this.rtt, clamp(this.now() - at, 0, 1), 0.1); let h = null; for (const x of this.hist) if (x.t <= at) h = x; else break; while (this.hist.length > 240) this.hist.shift(); if (!h) h = { p: t.p, v: t.v, q: t.q, w: t.w };
        const e = [p[0] - h.p[0], p[1] - h.p[1], p[2] - h.p[2]], ev = [v[0] - h.v[0], v[1] - h.v[1], v[2] - h.v[2]], ew = [w[0] - h.w[0], w[1] - h.w[1], w[2] - h.w[2]], el = Math.hypot(...e), vl = Math.hypot(...ev), kp = el > 3.5 ? 1 : 0.22, kv = vl > 3 ? 1 : 0.22, kw = Math.hypot(...ew) > 1.5 ? 0.9 : 0.2; for (let k = 0; k < 3; k++) { t.p[k] += e[k] * kp; t.v[k] += ev[k] * kv; t.w[k] += ew[k] * kw; }
        const dq = Core.qmul(q, [-h.q[0], -h.q[1], -h.q[2], h.q[3]]); t.q = qnlerp(t.q, Core.qmul(dq, t.q), vl > 3 ? 0.8 : 0.25); t.sync(); for (const x of this.hist) { for (let k = 0; k < 3; k++) { x.p[k] += e[k] * kp; x.v[k] += ev[k] * kv; x.w[k] += ew[k] * kw; } }
      } else { t.p = p; t.q = q; t.v = v; t.w = w; t.sync(); }
      const jump = [old[0] - t.p[0], old[1] - t.p[1], old[2] - t.p[2]]; if (Math.hypot(...jump) < 6) for (let k = 0; k < 3; k++) vis.off[k] += jump[k]; vis.dq = 1;
    }
    let i = 0; for (const r of (m.gl || '').matchAll(/([01])(\d*),/g)) { const n = r[2] ? +r[2] : 1; for (let k = 0; k < n && i < g.world.panels.length; k++, i++) if (first || r[1] === '1') g.world.panels[i].up = r[1] === '1'; } // breaking comes from events, so the shards fly
    m.s.forEach((v, k) => { g.score[k] = v; }); g.left = m.g[0]; if (Math.abs(g.start - m.g[1]) > 0.3) g.start = m.g[1]; g.over = !!m.g[2]; g.winner = m.g[3]; g.sudden = !!m.g[4];
    const out = []; for (const e of m.e || []) { if (e.i <= this.seen) continue; this.seen = e.i; if (first) continue; const a = e.a || []; if (e.y === 'fire') out.push({ type: 'fire', id: a[0], m: a[1], tube: a[2], p: e.p, d: e.d }); else if (e.y === 'boom') out.push({ type: 'boom', m: a[0], by: a[1], tank: a[2], p: e.p, n: e.n, d: e.d, hits: e.h.map(h => ({ id: h[0], block: h[1], dv: [0, 0, 0] })) }); else if (e.y === 'kill') out.push({ type: 'kill', id: a[0], by: a[1], how: a[2], n: a[3], moon: a[4], streak: a[5], double: a[6], fall: a[7], hit: a[8], fd: a[9] || 0, p: e.p, v: e.v, q: e.q }); else if (e.y === 'glass') { const b = g.world.panels[a[0]]; if (b) b.up = false; out.push({ type: 'glass', i: a[0], v: a[1], p: e.p, d: e.d }); } else out.push({ type: e.y, ...(e.x || {}) }); }
    return out;
  },
  takeOver(g) { // the host left: the first remaining player carries the match on
    const hum = g.tanks.filter(t => t.human && t.human !== this.hostId).map(t => t.human), k = hum.indexOf(this.me); if (k < 0 || this.now() - this.lastSnap < 2.6 + k * 1.8) return false; this.role = 'host'; this.epoch++; this.evn = this.seen + 100; g.authority = true; g.nav = g.nav || Core.buildNav(g.world, g.A.bounds, g.killY); for (const t of g.tanks) { if (t.human === this.me) { t.human = 'local'; continue; } if (t.human && t.human !== this.hostId) this.peers.set(t.human, { at: this.now(), ct: 0, x: [0, 0, 0, 0, 0, 0, 0], name: t.name, fc: 0 }); else { if (t.human) { t.human = null; } t.bot = new Core.Bot(g, t, g.o.skill); } if (!t.alive) t.wait = 1.5; } return true;
  },
};
const T0 = Core.T, cleanName = s => String(s ?? '').replace(/[^\p{L}\p{N} _.'\-]/gu, '').trim().slice(0, 14) || 'Tank';
async function RelayLink(code, on, lost) { // Arcade Shelf relay: passes each message to everyone else in the room
  return new Promise((ok, no) => { let ws, done = false; try { ws = new WebSocket(`${RELAY.replace(/^http/, 'ws')}/ws?game=${GAME_ID}&room=${code}`); } catch (e) { no(new Error('Could not reach the game server.')); return; } const L = { lossy: false, hz: 20, send(m) { if (ws.readyState === 1 && ws.bufferedAmount < 65536) ws.send(JSON.stringify(m)); }, close() { L.shut = true; ws.close(); } }; const to = setTimeout(() => { if (!done) { L.shut = true; ws.close(); no(new Error('The game server did not answer.')); } }, 9000);
    ws.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch (x) { return; } if (m.k === 'hello') { done = true; clearTimeout(to); L.seat = m.seat; L.others = m.peers; ok(L); } else if (m.k === 'full') { done = true; clearTimeout(to); L.shut = true; no(new Error('That room is full.')); } else if (m.k !== 'peer') on(m); }; ws.onclose = () => { clearTimeout(to); if (!done) no(new Error('Could not reach the game server.')); else if (!L.shut) lost('The connection dropped.'); }; ws.onerror = () => {}; });
}
async function RoomLink(code, on, lost) { // inside claude.ai: a named room for everyone with this page open
  const ns = await Promise.race([window.claude.use('room'), new Promise(r => setTimeout(r, 15000, null))]); if (!ns) throw new Error('Online rooms are not available in this view. Sign in to claude.ai and open the page there.'); const rm = await ns.join('wtf-' + code.toLowerCase()); const L = { lossy: true, hz: 20, send(m) { rm.presence(m.k === 's' ? { s: m, i: null, l: null } : m.k === 'i' ? { i: m, s: null, l: null } : { l: m, s: null, i: null }).catch(() => {}); }, close() { off(); rm.leave().catch(() => {}); }, get others() { return Math.max(0, rm.peers().length - 1); } }; const off = rm.onPeers(c => { for (const p of [...c.joined, ...c.updated]) { if (p.sameTab) continue; const m = p.presence.s || p.presence.i || p.presence.l; if (m && typeof m === 'object') on(m); } }, () => lost('The room closed.')); return L;
}

// ---------- online co-op: 2-4 cats, one house, over the Arcade Shelf relay (the Blindfire method) ----------
// Everyone opens wss://relay.thearcadeshelf.com/ws?game=stafftraining&room=CODE; the relay passes every message to the rest of
// the room. The player who made the room hosts: their page runs the staff, doors, props, lesson and clock, and sends a
// snapshot 12 times a second. Every player moves their own cat locally (no lag on the stick) and sends it 20 times a second.
// Whatever a cat DOES (meow, mischief, charm, landing on someone, hairball) is sent to the host, who runs the real lesson
// code with that cat swapped into CAT for the call (netSwapIn/Out). While the house has hold of a cat (sitting, acting,
// carried, hacking) the host moves it and the owner follows ('ha' + epoch 'ep' hand authority back and forth).
// The staff pay attention to one cat at a time, the lead (netLead): the one being held, sitting on something, or acting up.
// Harder with more cats: every stimulus is worth NET.k = 1 / (1 + 0.4 (n - 1)) of a solo cat's (x0.71, x0.56, x0.45).
const NET_Q = new URLSearchParams(location.search);
const RELAY = NET_Q.get('relay') || (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? 'http://127.0.0.1:8787' : 'https://relay.thearcadeshelf.com');
const NET_ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', NET_MAX = 4, NET_HA = new Set(['sit', 'act', 'held', 'flee', 'hack', 'hidden']);
const NET = { role: null, k: 1, n: 1, ws: null, seat: -1, code: '', present: new Set(), pidOf: new Map(), names: new Map(), coats: new Map(), pid: SAVE.get('pid', ''), owner: '', want: false,
  slots: new Map(), others: new Map(), roster: [], lead: null, hostActT: -9, snapT: 0, catT: 0, last: {}, full: true, ep: 0, locked: false, popQ: [], auQ: [], toastQ: [], au: 0, popId: 0, lastSnap: 0 };
if (!NET.pid) { NET.pid = Math.random().toString(36).slice(2, 10); SAVE.set('pid', NET.pid); }
const netName = () => SAVE.get('name', '') || '';
const netCleanName = s => String(s || '').replace(/[^\w ' .-]/g, '').trim().slice(0, 12);
const netStatus = h => { const e = $('netStatus'); if (e) e.innerHTML = h; };
function netSend(o) { if (NET.ws && NET.ws.readyState === 1) NET.ws.send(JSON.stringify(o)); }
const netRoomPids = () => [...NET.present].map(netSeatPid);
const netSeatPid = s => s === NET.seat ? NET.pid : (NET.pidOf.get(s) || 's' + s);
const netKnownSeats = () => [...NET.present].filter(s => s === NET.seat || NET.pidOf.has(s));
function netIsHost() { return NET.seat >= 0 && (NET.owner && netRoomPids().includes(NET.owner) ? NET.owner === NET.pid : NET.seat === Math.min(...netKnownSeats())); }
const netHostPid = () => NET.owner && netRoomPids().includes(NET.owner) ? NET.owner : netSeatPid(Math.min(...netKnownSeats()));
const netOrder = () => [...NET.present].sort((a, b) => (netSeatPid(b) === NET.owner) - (netSeatPid(a) === NET.owner) || a - b).map(netSeatPid);
const netNameOf = (pid, i) => (pid === NET.pid ? netName() : NET.names.get(pid)) || ['Biscuit', 'Pickles', 'Mochi', 'Noodle'][i % 4];
// each cat in the room wears its player's coat; a coat someone earlier in the roster already wears moves to the next free one
function netCoat(pid) {
  const used = new Set(); let mine = 0;
  for (const q of NET.roster) { let c = q === NET.pid ? SETTINGS.coat : (NET.coats.get(q) || 0); while (used.has(c % COATS.length) && used.size < COATS.length) c++; c %= COATS.length; used.add(c); if (q === pid) mine = c; }
  return mine;
}
function netScale(n) { NET.n = n; NET.k = 1 / (1 + 0.4 * (n - 1)); }

// ---------- connection and lobby ----------
function netConnect(code) {
  netLeave(true); NET.code = code; NET.want = true; if (code !== NET.ownRoom) NET.owner = '';
  let ws; try { ws = new WebSocket(RELAY.replace(/^http/, 'ws') + '/ws?game=stafftraining&room=' + code); } catch (e) { netStatus('Could not reach the game server.'); return; }
  NET.ws = ws; netStatus('Connecting to <b>' + code + '</b>…');
  ws.onmessage = ev => { let m; try { m = JSON.parse(ev.data); } catch (e) { return; } try { netMsg(m); } catch (e) { console.error('net message failed', m.k, e); } };
  ws.onerror = () => netStatus('Could not reach the game server. Try again in a moment.');
  ws.onclose = () => {
    NET.ws = null; NET.seat = -1; NET.present.clear(); netLobby();
    if (NET.want) { netStatus('Reconnecting to <b>' + NET.code + '</b>…'); clearTimeout(NET.retryT); NET.retryT = setTimeout(() => { if (NET.want && !NET.ws) netConnect(NET.code); }, document.hidden ? 4000 : 1500); }
  };
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && NET.want && !NET.ws && NET.code) netConnect(NET.code); });
function netLeave(quiet) {
  NET.want = false; clearTimeout(NET.retryT); if (NET.ws) { NET.ws.onclose = null; try { NET.ws.close(); } catch (e) { } }
  NET.ws = null; NET.seat = -1; NET.present.clear(); NET.pidOf.clear(); NET.slots.clear(); NET.others.clear(); NET.lead = null;
  if (NET.role === 'guest' && G.phase !== 'menu') showMenu();
  NET.role = null; NET.locked = false; netScale(1); if (!quiet) netStatus(''); netLobby();
}
function netLobby() {
  const on = NET.seat >= 0, el = $('netRoom'); if (!el) return;
  el.classList.toggle('hidden', !on); $('netJoin').classList.toggle('hidden', on);
  if (!on) return;
  const order = netOrder(), host = netHostPid();
  $('netRoomCode').textContent = NET.code;
  $('netList').innerHTML = order.map((pid, i) => '<span class="cat c' + i + '">' + (pid === NET.pid ? 'You (' + esc(netNameOf(pid, i)) + ')' : esc(netNameOf(pid, i))) + (pid === host ? ' · host' : '') + '</span>').join('');
  const n = Math.min(NET_MAX, order.length);
  netStatus(n < 2 ? 'Send a friend the link or code. Up to 4 cats.' : netIsHost() ? n + ' cats. Pick a lesson to start everyone. The staff are ' + (1 / (1 / (1 + 0.4 * (n - 1)))).toFixed(1) + '× tougher.' : 'Waiting for the host to pick a lesson…');
}
function netMsg(m) {
  if (m.k === 'full') { NET.want = false; netStatus('That room is full.'); return; }
  if (m.k === 'hello') { NET.seat = m.seat; NET.present = new Set([m.seat, ...(m.seats || [])]); netSend({ k: 'here', seat: m.seat, pid: NET.pid, own: NET.owner, nm: netName(), coat: SETTINGS.coat }); netLobby(); return; }
  if (m.k === 'here') {
    const isNew = !NET.present.has(m.seat); NET.present.add(m.seat); if (m.pid) { NET.pidOf.set(m.seat, m.pid); NET.names.set(m.pid, netCleanName(m.nm)); NET.coats.set(m.pid, m.coat | 0); }
    if (m.own && !NET.owner) NET.owner = m.own;
    if (isNew || !m.re) netSend({ k: 'here', seat: NET.seat, pid: NET.pid, re: 1, own: NET.owner, nm: netName(), coat: SETTINGS.coat });
    netLobby();
    // someone arrived (or came back) while the host is mid-lesson: bring them in
    if (NET.role === 'host' && G.phase === 'play' && m.pid && m.pid !== NET.pid && !m.re) netHostAdd(m.pid);
    return;
  }
  if (m.k === 'peer') {
    if (m.on) NET.present.add(m.seat);
    else { NET.present.delete(m.seat); const pid = NET.pidOf.get(m.seat); NET.pidOf.delete(m.seat); if (pid) netGone(pid); }
    netLobby(); return;
  }
  if (m.k === 'nm') { if (m.pid) { NET.names.set(m.pid, netCleanName(m.nm)); if (m.coat !== undefined) NET.coats.set(m.pid, m.coat | 0); } netLobby(); return; }
  if (m.k === 'start') { if (m.roster && m.roster.includes(NET.pid) && (!m.to || m.to === NET.pid)) netGuestStart(m); return; }
  if (m.k === 'snap') { if (NET.role === 'guest') netApplySnap(m); return; }
  if (m.k === 'end') { if (NET.role === 'guest' && G.phase === 'play') { if (m.snap) netApplySnap(m.snap); NET.ending = true; finishLesson(m.win, m.why); NET.ending = false; } return; }
  if (m.k === 'quit') { if (NET.role === 'guest') { NET.role = null; showMenu(); netStatus('The host went back to the manual.'); } return; }
  if (NET.role !== 'host') return;
  const s = NET.slots.get(m.pid); if (!s) return;
  if (m.k === 'cat') {
    s.inp = m.in || {}; s.seen = G.time;
    if (!s.ha && m.ep === s.ep) { const pose = s.c.pose, u = netUnpack(m.s); for (const k of ['pid', 'ha', 'ep', 'dignity', 'meals', 'sit', 'act', 'heldBy', 'carry', 'pose']) delete u[k]; Object.assign(s.c, u); Object.assign(pose, m.s.pose || {}); }
  } else if (m.k === 'act') s.acts.push(m);
  else if (m.k === 'bye') netGone(m.pid);
}
function netGone(pid) {
  if (NET.role === 'host') { NET.slots.delete(pid); if (NET.lead && NET.lead.pid === pid) NET.lead = null; netScale(1 + NET.slots.size); }
  if (NET.role === 'guest') { NET.others.delete(pid); if (pid === NET.hostPid && G.phase === 'play') { NET.role = null; showMenu(); netStatus('The host left the room.'); } }
}

// ---------- packing world state for the wire: humans, visitors, props and the cat become references ----------
const NET_SKIP = new Set(['look', 'P', 'plan', 'cur', 'path', 'pers', 'def', 'fn', 'hitFn', 'doneFn', 'f']);
function netPack(v, d = 0) {
  if (v === null || v === undefined) return null;
  const t = typeof v;
  if (t === 'number') return Number.isFinite(v) ? Math.round(v * 1000) / 1000 : 0;
  if (t === 'string' || t === 'boolean') return v;
  if (t !== 'object' || d > 5) return undefined;
  let i = HUM.indexOf(v); if (i >= 0 && d > 0) return { $h: i };
  i = VIS.indexOf(v); if (i >= 0 && d > 0) return { $v: i };
  i = PROPS.indexOf(v); if (i >= 0 && d > 0) return { $p: i };
  if (v === CAT) return { $c: 1 };
  if (Array.isArray(v)) return v.map(x => { const r = netPack(x, d + 1); return r === undefined ? null : r; });
  if (v instanceof Set) return { $s: [...v].map(x => netPack(x, d + 1)) };
  if (Object.getPrototypeOf(v) !== Object.prototype) return undefined;
  const o = {}; for (const k in v) { if (NET_SKIP.has(k)) continue; const r = netPack(v[k], d + 1); if (r !== undefined) o[k] = r; } return o;
}
function netUnpack(v) {
  if (v === null || typeof v !== 'object') return v;
  if (Array.isArray(v)) return v.map(netUnpack);
  if ('$h' in v) return HUM[v.$h]; if ('$v' in v) return VIS[v.$v]; if ('$p' in v) return PROPS[v.$p]; if ('$c' in v) return CAT; if ('$s' in v) return new Set(v.$s.map(netUnpack));
  const o = {}; for (const k in v) o[k] = netUnpack(v[k]); return o;
}
// a cat as the others need to see it
function netCatState(c, ha, ep, pid) {
  const o = { pid, ha, ep, pose: Object.assign({}, c.pose) };
  for (const k in c) { const v = c[k]; if (typeof v === 'number') o[k] = Math.round(v * 1000) / 1000; else if (typeof v === 'string' || typeof v === 'boolean') o[k] = v; }
  if (c.sit) o.sit = { kind: c.sit.kind, t: c.sit.t }; if (c.act) o.act = { name: c.act.name, t: c.act.t, dur: c.act.dur }; if (c.jump) o.jump = netPack(c.jump, 1); if (c.lookAt) o.lookAt = netPack(c.lookAt, 1);
  if (c.heldBy) o.heldBy = netPack(c.heldBy, 1); if (c.carry) o.carry = netPack(c.carry, 1); return o;
}

// ---------- host: one slot per remote cat; swap a cat into CAT to run the lesson's code for it ----------
const netCatClone = c => Object.assign({}, c, { pose: Object.assign({}, c.pose) });
function netCatCopy(dst, src) { const pose = dst.pose; for (const k of new Set([...Object.keys(dst), ...Object.keys(src)])) if (k !== 'pose') dst[k] = src[k]; Object.assign(pose, src.pose); }
const netExt = () => ({ hack: G.hack, hackCd: G.hackCd, hackFalse: G.hackFalse, meowN: G.meowN, meowT: G.meowT, groomT: G.groomT, groomAmt: G.groomAmt, zoomAcc: G.zoomAcc, pOn: PIANO.on, pPh: PIANO.ph, pT: PIANO.t, dir: IN.dir, thr: IN.thr, steer: IN.steer, hkH: IN.hackHeld, hkL: IN.hackLatch });
function netExtSet(e) { Object.assign(G, { hack: e.hack, hackCd: e.hackCd, hackFalse: e.hackFalse, meowN: e.meowN, meowT: e.meowT, groomT: e.groomT, groomAmt: e.groomAmt, zoomAcc: e.zoomAcc }); PIANO.on = e.pOn; PIANO.ph = e.pPh; PIANO.t = e.pT; IN.dir = e.dir; IN.thr = e.thr; IN.steer = e.steer; IN.hackHeld = e.hkH; IN.hackLatch = e.hkL; }
let _netStash = null;
function netSwapIn(s) { _netStash = { c: netCatClone(CAT), e: netExt() }; netCatCopy(CAT, s.c); netExtSet(s.e); }
function netSwapOut(s) { netCatCopy(s.c, CAT); s.e = netExt(); netCatCopy(CAT, _netStash.c); netExtSet(_netStash.e); _netStash = null; }
function netSpawn(k) {   // roster place k > 0 starts beside the first cat, on the same floor and on this side of any wall
  const c = CAT, a = c.h + [0, 1.57, -1.57, 3.14, 0.8][k % 5], r = 0.42;
  for (const rr of [r, r * 0.6, r * 1.5]) { const x = c.x + Math.sin(a) * rr, z = c.z + Math.cos(a) * rr; if (pathClear(c.x, c.z, x, z) && Math.abs(supportAt(x, z, c.y + 0.05).y - c.y) < 0.05) return { x, z }; }
  return { x: c.x, z: c.z };
}
function netHostAdd(pid) {
  const k = NET.roster.indexOf(pid) >= 0 ? NET.roster.indexOf(pid) : NET.roster.push(pid) - 1;
  const p = netSpawn(k), c = netCatClone(CAT); Object.assign(c, { x: p.x, z: p.z, coat: netCoat(pid), sit: null, act: null, jump: null, heldBy: null, mode: c.mode === 'sit' ? 'free' : c.mode, dignity: 100, meals: 0, carry: null });
  NET.slots.set(pid, { pid, c, e: Object.assign(netExt(), { hack: null, hackCd: 0, hackFalse: 0, meowN: 0, meowT: -9, groomT: 0, zoomAcc: 0, pOn: false, dir: null, thr: 0, steer: 0, hkH: false, hkL: false }), inp: {}, acts: [], ha: false, ep: 1, actT: -9, draw: null, seen: G.time });
  netScale(1 + NET.slots.size); NET.full = true;
  netSend({ k: 'start', to: pid, li: G.li, roster: NET.roster.filter(q => q === pid || NET.slots.has(q) || q === NET.pid), host: NET.pid, n: NET.n, att: G.attempt });
}
// called by startLesson on the host page
function netStart(i) {
  if (NET.role === 'guest') return;
  NET.slots.clear(); NET.lead = null; NET.full = true; NET.last = {};
  if (NET.seat < 0 || !netIsHost() || NET.present.size < 2) { NET.role = null; netScale(1); return; }
  NET.role = 'host'; NET.roster = netOrder().slice(0, NET_MAX);
  CAT.coat = netCoat(NET.pid); for (const pid of NET.roster) if (pid !== NET.pid) netHostAdd(pid);
  netSend({ k: 'start', li: i, roster: NET.roster, host: NET.pid, n: NET.n, att: G.attempt });
}
function netAct(a, label) { if (NET.role === 'guest') netSend({ k: 'act', pid: NET.pid, a, label }); }
function netRunAct(s, m) {
  s.actT = G.time;
  switch (m.a) {
    case 'meow': doMeow(); break;
    case 'mis': case 'charm': { buildContext(); const e = CTX[m.a]; if (e && !catBusy()) e.fn(); buildContext(); break; }
    case 'jump': catJump(); break;
    case 'landed': _netLanded(); s.actT = -9; break;
    case 'bonk': _netBonk(); break;
    case 'zoom': _netZoom(); break;
    case 'finish': NET.finishReq = true; break;
  }
}
// each remote cat's turn: its queued actions, then whatever runs every frame for a cat
function netCatsStep(dt) {
  if (NET.role !== 'host') return;
  for (const s of NET.slots.values()) {
    netSwapIn(s);
    try {
      const i = s.inp || {}; IN.dir = i.dir || null; IN.thr = i.thr || 0; IN.steer = i.steer || 0; IN.hackHeld = !!i.hk;
      const acts = s.acts.splice(0); for (const m of acts) netRunAct(s, m);
      if (IN.hackHeld && !G.hack) s.actT = G.time;
      hackUpdate(dt); if (NET_HA.has(CAT.mode)) catUpdate(dt); pianoUpdate(dt); simCat(dt);
    } finally { netSwapOut(s); }
    const ha = NET_HA.has(s.c.mode); if (ha !== s.ha) { s.ha = ha; s.ep++; }
  }
}
// the staff deal with one cat at a time
function netScore(c, actT) { return c.mode === 'held' ? 100 : c.mode === 'hack' ? 70 : c.mode === 'act' ? 60 : c.mode === 'sit' && c.sit && c.sit.kind !== 'loaf' ? 50 : G.time - actT < 4 ? 30 : c.zoomT > 0 ? 25 : 0; }
function netWithLead(f) {
  if (NET.role !== 'host' || !NET.slots.size) { f(); return; }
  const cur = NET.lead ? NET.slots.get(NET.lead.pid) : null; if (NET.lead && !cur) NET.lead = null;
  let best = NET.lead, bs = cur ? netScore(cur.c, cur.actT) : netScore(CAT, NET.hostActT);
  if (bs < 60) {
    const hs = netScore(CAT, NET.hostActT); if (hs > bs) { best = null; bs = hs; }
    for (const s of NET.slots.values()) { const sc = netScore(s.c, s.actT); if (sc > bs) { best = s; bs = sc; } }
  }
  NET.lead = best;
  if (!best) { f(); return; }
  netSwapIn(best); try { f(); } finally { netSwapOut(best); const ha = NET_HA.has(best.c.mode); if (ha !== best.ha) { best.ha = ha; best.ep++; } }
}
function netMinDignity() { let d = CAT.dignity; if (NET.role === 'host') for (const s of NET.slots.values()) d = Math.min(d, s.c.dignity); return d; }
function netAfterStep(dt) {
  if (NET.role !== 'host') return;
  if (NET.finishReq) { NET.finishReq = false; if (G.canFinish && G.phase === 'play') finishLesson(true, 'done'); }
  NET.snapT -= dt; if (NET.snapT <= 0) { NET.snapT = 1 / 12; netSendSnap(); }
}
function netSendSnap(extra) {
  const full = NET.full || G.time - NET.lastFull > 2; if (full) { NET.full = false; NET.lastFull = G.time; NET.last = {}; }
  const ch = (key, val) => { const j = JSON.stringify(val); if (NET.last[key] === j) return undefined; NET.last[key] = j; return val; };
  const packEnt = h => { const o = {}; for (const k in h) { if (NET_SKIP.has(k) || k === 'stats' && !full) continue; const r = netPack(h[k], 1); if (r !== undefined) o[k] = r; } return o; };
  const hum = HUM.map((h, i) => ch('h' + i, packEnt(h))), vis = VIS.map((h, i) => ch('v' + i, packEnt(h)));
  const props = {}; PROPS.forEach((p, i) => { const r = ch('p' + i, packEnt(p)); if (r) props[i] = r; });
  const doors = {}; for (const k in DOORS) { const r = ch('d' + k, packEnt(DOORS[k])); if (r) doors[k] = r; }
  const cats = [netCatState(CAT, false, 0, NET.pid)]; for (const s of NET.slots.values()) { const st = netCatState(s.c, s.ha, s.ep, s.pid); st.hk = s.e.hack ? s.e.hack.t : 0; st.hkc = s.e.hackCd || 0; cats.push(st); }
  const g = ch('g', { clock: G.clock, lamps: G.lamps, tvOn: G.tvOn, laptop: G.laptop, laptopOpen: G.laptopOpen, canFinish: G.canFinish, boxAt: netPack(G.boxAt, 1), stats: netPack(G.stats, 1), pukes: netPack(G.pukes, 1), food: BOWL.food, plant: netPack(PLANT, 1), stool: netPack(STOOL, 1), seen: G.seen });
  // lesson state kept on the lesson itself besides S (the robot vacuum's this.D, and the like) travels too
  const lx = {}; for (const k in LESSON) { if (k === 'S' || k === 'obj' || k === 'extra') continue; const v = LESSON[k]; if (v && typeof v === 'object' && !Array.isArray(v) && Object.getPrototypeOf(v) === Object.prototype) lx[k] = netPack(v, 1); }
  const narr = ch('narr', G.narr.map(n => n.text)), les = ch('les', { obj: LESSON.obj.map(o => [o.done ? 1 : 0, o.n || 0]), extra: LESSON.extra.map(e => e.done ? 1 : 0), S: netPack(LESSON.S || {}, 1), X: lx });
  const m = { k: 'snap', t: G.time, full, hum, vis, props, doors, cats, g, narr, les, pops: NET.popQ.splice(0), au: NET.auQ.splice(0), toasts: NET.toastQ.splice(0), lead: NET.lead ? NET.lead.pid : NET.pid, n: NET.n };
  if (extra) return m; netSend(m); NET.lastSnap = G.time;
}

// ---------- guest: start when the host does, steer your own cat, mirror the house ----------
function netGuestStart(m) {
  NET.role = 'guest'; NET.hostPid = m.host; NET.roster = m.roster; NET.others.clear(); NET.locked = false; NET.ep = 1; netScale(m.n || m.roster.length);
  G.attempt = (m.att || 1) - 1; NET.starting = true; try { startLesson(m.li); } finally { NET.starting = false; }
  const p = netSpawn(Math.max(0, m.roster.indexOf(NET.pid))); CAT.x = p.x; CAT.z = p.z; CAT.coat = netCoat(NET.pid); if (CAT.mode === 'sit') { CAT.sit = null; CAT.mode = 'free'; } camSnap();
  toast('CO-OP', m.roster.length + ' cats in the house. The staff are ' + (1 / NET.k).toFixed(1) + '× tougher.');
}
function netApplySnap(m) {
  const ent = (h, o, smooth) => { if (!o) return; const cx = h.x, cz = h.z, ch = h.h; for (const k in o) h[k] = netUnpack(o[k]); if (smooth && cx !== undefined) { h.net = { x: h.x, z: h.z, h: h.h }; h.x = cx; h.z = cz; h.h = ch; } };
  if (m.full) { NET.lastFull = G.time; }
  (m.vis || []).forEach((o, i) => { if (o && !VIS[i] && o.key) addVisitor(o.key); });
  (m.hum || []).forEach((o, i) => HUM[i] && ent(HUM[i], o, true)); (m.vis || []).forEach((o, i) => VIS[i] && ent(VIS[i], o, true));
  for (const i in m.props || {}) if (PROPS[i]) ent(PROPS[i], m.props[i]); for (const k in m.doors || {}) if (DOORS[k]) ent(DOORS[k], m.doors[k]);
  if (m.g) { const g = netUnpack(m.g); Object.assign(G, { clock: g.clock, lamps: g.lamps, tvOn: g.tvOn, laptop: g.laptop, laptopOpen: g.laptopOpen, canFinish: g.canFinish, stats: g.stats, pukes: g.pukes || [], seen: g.seen || {} }); Object.assign(G.boxAt, g.boxAt || {}); BOWL.food = g.food; Object.assign(PLANT, g.plant || {}); if (g.stool) Object.assign(STOOL, g.stool); }
  if (m.narr) G.narr = m.narr.map(text => ({ text, t: clamp(2.6 + text.length * 0.045, 3, 7) }));
  if (m.les) { m.les.obj.forEach((o, i) => { const L = LESSON.obj[i]; if (L) { if (o[0] && !L.done) G.objFlash = 1.2; L.done = !!o[0]; L.n = o[1]; } }); m.les.extra.forEach((e, i) => { if (LESSON.extra[i]) LESSON.extra[i].done = !!e; }); if (m.les.S) LESSON.S = Object.assign(LESSON.S || {}, netUnpack(m.les.S)); for (const k in m.les.X || {}) LESSON[k] = Object.assign(LESSON[k] || {}, netUnpack(m.les.X[k])); }
  for (const p of m.pops || []) G.pops.push(p);
  for (const [name, args] of m.au || []) if (AU[name]) { NET.replay = true; try { AU[name](...netUnpack(args)); } catch (e) { } NET.replay = false; }
  for (const t of m.toasts || []) _netToast(t[0], t[1]);
  NET.n = m.n || NET.n; NET.leadPid = m.lead;
  const seen = new Set();
  for (const st of m.cats || []) {
    seen.add(st.pid); const c = netUnpack(st);
    if (st.pid === NET.pid) {
      CAT.dignity = c.dignity; CAT.meals = c.meals; G.hackCdNet = st.hkc; G.hackT = st.hk;
      CAT.carry = c.carry || null;
      if (st.ha) { NET.locked = true; NET.ep = st.ep; netOwnFromHost(c); }
      else if (NET.locked) { NET.locked = false; NET.ep = st.ep; netOwnFromHost(c); CAT.mode = c.mode === 'jump' && c.jump ? 'jump' : 'free'; CAT.sit = null; CAT.act = null; CAT.heldBy = null; CAT.jump = c.mode === 'jump' ? c.jump : null; }
      else NET.ep = st.ep;
    } else { let o = NET.others.get(st.pid); if (!o) { o = netCatClone(CAT); NET.others.set(st.pid, o); o.x = c.x; o.z = c.z; o.y = c.y; o.h = c.h; } o.tgt = c; }
  }
  for (const pid of [...NET.others.keys()]) if (!seen.has(pid)) NET.others.delete(pid);
}
function netOwnFromHost(c) { const pose = CAT.pose; for (const k of ['x', 'z', 'y', 'h', 'mode', 'speed', 'gait', 'zoomT', 'vx', 'vz', 'vy', 'headYaw', 'headPitch']) if (c[k] !== undefined) CAT[k] = c[k]; Object.assign(pose, c.pose); CAT.sit = c.sit || null; CAT.act = c.act || null; CAT.heldBy = c.heldBy || null; CAT.carry = c.carry || null; }
function guestStep(dt) {
  G.time += dt; IN.update();
  if (IN.take('meow')) netAct('meow');
  if (IN.take('zoom') && !NET.locked) catZoom();
  if (IN.take('jump')) { if (NET.locked) netAct('jump'); else catJump(); }
  buildContext();
  if (IN.take('mis') && CTX.mis && !catBusy()) netAct('mis', CTX.mis.label);
  if (IN.take('charm') && CTX.charm && !catBusy()) netAct('charm', CTX.charm.label);
  if (IN.take('finish') && G.canFinish) netAct('finish');
  if (!NET.locked) catUpdate(dt); else if (CAT.mode === 'held' && CAT.heldBy) { const hp = humanHand(CAT.heldBy, 0); CAT.x = hp[0]; CAT.y = hp[1] - 0.42; CAT.z = hp[2]; }
  if (CAT.sit && CAT.sit.kind === 'lap') AU.purrHold();
  // the house, eased toward the last snapshot
  const e = 1 - Math.exp(-14 * dt);
  for (const h of HUM.concat(VIS)) {
    if (h.net) { if (d2(h.x, h.z, h.net.x, h.net.z) > 2) { h.x = h.net.x; h.z = h.net.z; h.h = h.net.h; } else { h.x += (h.net.x - h.x) * e; h.z += (h.net.z - h.z) * e; h.h += angWrap(h.net.h - h.h) * e; } }
    humanPoseUpdate(h, dt); if (h.moving) h.walkPh += dt * 9;
  }
  G.clock += clockRate() * dt * 0.98; G.tod = LESSON.tod(G.clock);
  for (let i = G.narr.length - 1; i >= 0; i--) { if (i < 2) G.narr[i].t -= dt; if (G.narr[i].t <= 0) G.narr.splice(i, 1); }
  for (let i = G.pops.length - 1; i >= 0; i--) { G.pops[i].t -= dt; if (G.pops[i].t <= 0) G.pops.splice(i, 1); }
  if (G.pops.length > 12) G.pops.splice(0, G.pops.length - 12);
  NET.catT -= dt;
  if (NET.catT <= 0) { NET.catT = 1 / 20; const s = netCatState(CAT, false, NET.ep, NET.pid); delete s.heldBy; netSend({ k: 'cat', pid: NET.pid, ep: NET.ep, s, in: { dir: IN.dir, thr: IN.thr, steer: IN.steer, hk: IN.hackHeld } }); }
}
// the other cats, drawn eased toward where they were last reported
function netDrawCats() {
  const now = performance.now(), dt = Math.min(0.1, (now - (NET.drawT || now)) / 1000); NET.drawT = now;
  if (NET.role === 'host') for (const s of NET.slots.values()) { s.draw = netEase(s.draw, s.c, dt); if (s.c.mode !== 'hidden') drawCat(s.draw); }
  if (NET.role === 'guest') for (const o of NET.others.values()) if (o.tgt) { const d = netEase(o, o.tgt, dt); if (d.mode !== 'hidden') drawCat(d); }
}
function netEase(o, t, dt) {
  if (!o) o = netCatClone(t);
  const k = 1 - Math.exp(-16 * Math.max(dt, 1 / 60)), far = d2(o.x, o.z, t.x, t.z) > 1.5;
  for (const key in t) if (!['x', 'z', 'y', 'h', 'pose'].includes(key)) o[key] = t[key];
  if (far) { o.x = t.x; o.z = t.z; o.y = t.y; o.h = t.h; } else { o.x += (t.x - o.x) * k; o.z += (t.z - o.z) * k; o.y += (t.y - o.y) * k; o.h += angWrap(t.h - o.h) * k; }
  for (const p in t.pose) o.pose[p] = (o.pose[p] || 0) + (t.pose[p] - (o.pose[p] || 0)) * k;
  return o;
}
// names over the other cats, and the co-op tag
const NET_TAGS = [];
function netHud() {
  const list = NET.role === 'host' ? [...NET.slots.values()].map(s => [s.pid, s.draw]) : NET.role === 'guest' ? [...NET.others.entries()] : [];
  const play = G.phase === 'play';
  for (let i = 0; i < Math.max(list.length, NET_TAGS.length); i++) {
    let el = NET_TAGS[i]; if (!el) { el = document.createElement('div'); el.className = 'netTag'; document.body.appendChild(el); NET_TAGS.push(el); }
    const it = list[i];
    if (play && it && it[1] && project(it[1].x, it[1].y + 0.62, it[1].z, _pr)) { const k = NET.roster.indexOf(it[0]); setText(el, netNameOf(it[0], k < 0 ? i + 1 : k)); el.className = 'netTag c' + ((k < 0 ? i + 1 : k) % 4); el.style.display = 'block'; el.style.left = _pr[0] + 'px'; el.style.top = _pr[1] + 'px'; }
    else if (el.style.display !== 'none') el.style.display = 'none';
  }
  const t = $('netCoop'); if (t) { const on = play && (NET.role === 'host' && NET.slots.size > 0 || NET.role === 'guest'); setCls(t, 'hidden', !on); if (on) setText(t, 'CO-OP · ' + NET.n + ' CATS · STAFF ' + (1 / NET.k).toFixed(1) + '× TOUGHER'); }
}

// ---------- the hooks the rest of the game calls through ----------
// sounds, pops and toasts made on the host are replayed on every guest
const NET_AU = ['meow', 'mrow', 'purr', 'blah', 'bark', 'whine', 'sneeze', 'honk', 'doorbell', 'crinkle', 'unroll', 'jingle', 'beep', 'cam', 'humSet', 'zoom', 'skitter', 'thud', 'tink', 'shatter', 'splash', 'spray', 'pour', 'crunch', 'scratch', 'pat', 'oof', 'door', 'doorShut', 'click', 'piano', 'hackStart', 'hack', 'blech', 'ding', 'objective', 'keys', 'stretch', 'alarm'];
for (const name of NET_AU) {
  const f = AU[name]; if (typeof f !== 'function') continue;
  AU[name] = function (...args) {
    if (NET.role === 'host' && !NET.au) NET.auQ.push([name, args.map(a => { const r = netPack(a, 1); return r === undefined ? null : r; })]);
    NET.au++; try { return f.apply(this, args); } catch (e) { console.warn("audio", e); } finally { NET.au--; }   // a sound must never stop the game
  };
}
const _netPop = pop; pop = function (text, x, y, z, cls) { _netPop(text, x, y, z, cls); if (NET.role === 'host') NET.popQ.push({ text, x: Math.round(x * 100) / 100 || 0, y: Math.round(y * 100) / 100 || 0, z: Math.round(z * 100) / 100 || 0, t: 1.5, cls: cls || '' }); };
const _netToast = toast; toast = function (title, text) { _netToast(title, text); if (NET.role === 'host') NET.toastQ.push([title, text]); };
// world effects of a guest's own cat happen on the host
const _netLanded = onCatLanded, _netBonk = onCatBonk, _netZoom = onZoomStart;
onCatLanded = function () { if (NET.role === 'guest') { netAct('landed'); return; } _netLanded(); };
onCatBonk = function () { if (NET.role === 'guest') { AU.thud(CAT.x, CAT.z, 0.8); CAT.zoomT = Math.min(CAT.zoomT, 0.3); netAct('bonk'); return; } _netBonk(); };
onZoomStart = function () { if (NET.role === 'guest') { netAct('zoom'); return; } _netZoom(); };
function netEnd(win, why) { if (NET.role === 'host' && NET.slots.size) netSend({ k: 'end', win, why, snap: netSendSnap(true) }); }
function netQuit() { if (NET.role === 'host') netSend({ k: 'quit' }); if (NET.role === 'guest') { netSend({ k: 'bye', pid: NET.pid }); } NET.role = null; NET.slots.clear(); NET.others.clear(); netScale(1); netLobby(); }
// a guest cannot pick lessons; the host's pick starts everyone
function netBlocks() { if (NET.seat >= 0 && NET.present.size > 1 && !netIsHost() && !NET.starting) { toast('CO-OP', 'The host picks the lesson. Hang on.'); return true; } return false; }

// ---------- lobby wiring ----------
function netInit() {
  if (!$('netBtn')) return;
  $('netBtn').onclick = () => { AU.init(); openSheet('net'); $('netName').value = netName(); netLobby(); };
  $('netName').addEventListener('input', () => SAVE.set('name', netCleanName($('netName').value)));
  $('netName').addEventListener('change', () => { $('netName').value = netName(); netSend({ k: 'nm', pid: NET.pid, nm: netName(), coat: SETTINGS.coat }); netLobby(); });
  for (const id of ['netName', 'netCode']) $(id).addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') { if (id === 'netCode') $('netJoinBtn').click(); else $(id).blur(); } });
  $('netCreate').onclick = () => { let c = ''; for (let i = 0; i < 5; i++) c += NET_ABC[(Math.random() * NET_ABC.length) | 0]; NET.ownRoom = c; netConnect(c); NET.owner = NET.pid; };
  $('netJoinBtn').onclick = () => { const c = $('netCode').value.toUpperCase().replace(/[^A-Z2-9]/g, ''); if (c.length !== 5) { netStatus('Room codes are 5 letters.'); return; } netConnect(c); };
  $('netLeave').onclick = () => netLeave();
  $('netCopy').onclick = async () => { const link = location.origin + location.pathname + '?room=' + NET.code; let ok = false; try { await navigator.clipboard.writeText(link); ok = true; } catch (e) { } $('netCopy').textContent = ok ? 'COPIED ✓' : NET.code; setTimeout(() => { $('netCopy').textContent = 'COPY LINK'; }, 1600); };
  const r = (NET_Q.get('room') || '').toUpperCase().replace(/[^A-Z2-9]/g, '');
  if (r.length === 5) { $('net').classList.remove('hidden'); $('netName').value = netName(); netConnect(r); }
}

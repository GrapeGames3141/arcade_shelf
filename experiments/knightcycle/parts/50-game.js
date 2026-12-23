// The game around the rules: input, camera, falls, practice pass, screens.
const KN = (() => {
const C = KNCore, { clamp, smooth, TUNE } = C, V = SC.V, P = DR.P, TAU = Math.PI * 2;
const $ = (id) => document.getElementById(id);
const store = { get(k, d) { try { const v = localStorage.getItem('knightcycle.' + k); return v == null ? d : v; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('knightcycle.' + k, v); } catch (e) { /* private mode */ } } };
const LV = ['easy', 'normal', 'hard'];
let level = LV.includes(store.get('level')) ? store.get('level') : 'normal';
const ORDER = ['kevin', 'dot', 'penny', 'tandem'];
let foeId = ORDER.includes(store.get('foe')) ? store.get('foe') : 'kevin', beaten = new Set((store.get('beaten', '') || '').split(',').filter((v) => ORDER.includes(v)));
let mode = 'title', b = null, t = 0, acc = 0, seed = 0, manual = false, paused = false, reduce = false;
let vis, cam = 0, zoom = 1, slow = null, pulse = 0, wipe = -1, intro = 0, notes = [], fall = null, shout = null, rowdy = 0, teach = null, shake = 0, photoDone = false, overT = 0, tapRing = [];
let streak = +store.get('streak', 0) || 0;
const inp = { hold: false, lid: null, stale: false };
let keyMode = false;

// ---------- lines ----------
const CAST = {
  kevin: { short: 'Kevin', tag: 'Paper boy, age 34', hint: "Aim where his lid isn't.", he: 'He', his: 'his', His: 'His', him: 'him', body: 'chest',
    talk: ['You still owe me for October.', 'I have forty houses after this.', 'Extra, extra. You fall off.', 'I never miss a porch.', 'My broom has a subscription.', 'Page one. Your face.'],
    down: ['Cancel my route.', 'I let you win.', 'Tell the Hendersons... Tuesday.', 'I am still charging you.'], heckle: ['Two dollars on Kevin!', 'Kevin! My paper was WET!'] },
  dot: { short: 'Dot', tag: "Somebody's grandma, age 81", hint: "Don't poke the dog.", he: 'She', his: 'her', His: 'Her', him: 'her',
    talk: ['Hello, dear.', 'Are you eating enough?', 'Elbows in, sweetheart.', 'Biscuit, be nice.', 'I have a pie in at midnight.', 'Does your mother know?', 'I mopped with this today.'],
    down: ['Well played, dear.', 'That was refreshing.', 'Come by for pie.', 'Again next week?'], heckle: ['MOM?!', 'Go easy, she bakes for us!', 'Dot! Your stories are on!', 'Ten dollars on Dot!'] },
  penny: { short: 'Pennington', tag: 'Refuses to own a car', hint: 'His duster gets there first.', he: 'He', his: 'his', His: 'His', him: 'him',
    talk: ['I say, is that a colander?', 'Mind the duster, sir.', 'In my day this was called commuting.', 'Do keep up.', 'I can see your roof from here.', 'Have at you, and so on.'],
    down: ['A header. How traditional.', 'The view was better up there.', 'I shall write to the council.', 'My good pipe!'], heckle: ['Get a CAR!', 'Wrong CENTURY!', 'Is that thing LEGAL?', 'He is blocking the MOON!'] },
  tandem: { short: 'Barb and Doug', tag: 'Married 31 years', hint: 'Only one of them means it.', he: 'They', his: 'their', His: 'Their', him: 'them',
    talk: ['I said LEFT, Doug!', 'We are a TEAM, Barb!', 'You never listen!', 'Who packed the snacks?', 'Pedal, Doug. PEDAL.', 'This was YOUR idea!'],
    down: ['This is YOUR fault.', 'I told you to lean.', 'We are walking home.'], down2: ['I WAS leaning!', 'Same time next week?', 'I packed the snacks.'], heckle: ['Get a ROOM!', 'Just let her steer, Doug!', 'We can hear you in the BACK yard!'] }
};
const L = {
  heckle: ['Go to BED!', 'It is a SCHOOL NIGHT!', 'Is that my broom?', 'I am calling the HOA!', 'Some of us have WORK!', "That's MY trash can lid!", 'Do it again, I missed it!', 'I just swept that street!', 'Your mother is on the phone!', 'Keep it down! ...Who is winning?', 'Is that a toilet brush?', 'We have a meeting about this!', 'I can see you from the shower!', 'Harold, get the lawn chairs!', 'My tablecloth! THERE it is!'],
  downYou: ["I'm okay!", 'The road is warm.', 'Tell my horse I love him.', 'Is the brush all right?', 'I meant to do that.'],
  quit: ['FINE!', 'You do it, then!', 'I am NOT helping!', 'Have it your way!', 'Whatever!'], both: ['TOGETHER!', 'Finally!']
};
const WON = { kevin: ['Delivered.', 'Sign here, please.', 'No refunds.'], dot: ['Oh dear. Ice that.', 'Sorry, sweetheart!', 'Sit, Biscuit.'], penny: ['Good DAY, sir.', 'Dusted.', 'Jolly good.'], tandem: ['WE DID IT!', 'THAT is how you steer!', 'High five, Doug!'] };
for (const id of ORDER) { L['won_' + id] = WON[id]; L[id] = CAST[id].talk; L['down_' + id] = CAST[id].down; L['heckle_' + id] = CAST[id].heckle; } L.down_foe2 = CAST.tandem.down2;
const who4 = () => CAST[b ? b.foeId : foeId];
const bag = {};
function line(k) { if (!bag[k] || !bag[k].length) bag[k] = L[k].map((v) => [Math.random(), v]).sort((a, c) => a[0] - c[0]).map((v) => v[1]); return bag[k].pop(); }
const pick = (a) => a[Math.floor(Math.random() * a.length)];

function freshVis() { const o = () => ({ pedal: Math.random() * 6, spin: 0, jolt: 0, jv: 0, face: null, faceT: 0, bend: 0, bv: 0, splay: 0, short: 0, thrust: 0, dents: 0, rag: null, bike: null, gone: false }); return { you: o(), foe: Object.assign(o(), { ready: 0, dogT: 0 }), foe2: o(), props: [] }; }
vis = freshVis();

// ---------- flow ----------
function show(id) { for (const s of ['title', 'pause', 'news']) $(s).classList.toggle('on', s === id); $('pausebtn').style.display = mode === 'play' && !id ? 'block' : 'none'; }
function tip(txt) { const e = $('tip'); if (!txt) { e.style.display = 'none'; e.dataset.k = ''; return; } if (e.dataset.k !== txt) { e.dataset.k = txt; e.textContent = txt; } e.style.display = 'block'; e.style.top = (V.tall ? V.GY - 4.35 * V.S : 62) + 'px'; if (V.tall) e.style.top = Math.max(100, V.GY - 4.6 * V.S) + 'px'; }
function start(o) {
  o = o || {}; seed = o.seed || (Math.random() * 1e9) | 0; mode = 'play'; paused = false;
  if (o.teach) o.foe = 'kevin'; else if (o.foe) { foeId = o.foe; store.set('foe', foeId); } setFoe(o.foe || foeId);
  b = C.create({ level: o.level || level, foe: V.foe, seed, teach: !!o.teach }); b.ev.length = 0;
  vis = freshVis(); SC.clear(); fall = null; slow = null; notes = []; wipe = -1; zoom = 1; cam = 0; photoDone = false; overT = 0; shout = null; rowdy = 0; acc = 0;
  teach = o.teach ? { step: 0 } : null; intro = o.quick ? 0 : 2.4; inp.hold = false; inp.lid = null; inp.stale = false;
  show(null); tip(null); SND.bell();
}
function setFoe(id) { DR.setFoe(id); if (V.foe !== id) { V.foe = id; SC.layout($('stage')); } }
function choose(id) { foeId = id; store.set('foe', id); setFoe(id); vis = freshVis(); labels(); if (!b) SC.bubble(line(id), { who: 'foe', life: 2.4, top: V.tall ? 150 : 96, at: () => ({ x: V.W / 2 + (V.tall ? 1.72 : 2.1) * V.S, y: V.GY - (id === 'penny' ? 3.3 : 2.15) * V.S }) }); }
function goHome() { mode = 'title'; b = null; setFoe(foeId); vis = freshVis(); SC.clear(); fall = null; tip(null); show('title'); labels(); }
function pause(on) { if (mode !== 'play' || paused === on) return; if (on && (fall || (b && b.result))) return; paused = on; inp.hold = false; inp.lid = null; show(on ? 'pause' : null); }
function labels() { $('level').textContent = C.LEVELS[level].name; $('versus').innerHTML = 'vs. <b>' + DR.FOE[foeId].name + '</b>, ' + CAST[foeId].tag.charAt(0).toLowerCase() + CAST[foeId].tag.slice(1); for (const e of $('picker').children) { e.classList.toggle('sel', e.dataset.id === foeId); e.classList.toggle('won', beaten.has(e.dataset.id)); e.setAttribute('aria-pressed', e.dataset.id === foeId); } for (const i of ['sound', 'sound2']) $(i).textContent = SND.on ? 'Sound on' : 'Sound off'; }

// ---------- what the rules report ----------
const WORD = { head: ['BONK!', 'SWEPT!', 'BRISTLED!'], chest: ['THWACK!', 'OOF!', 'WALLOP!'], wheel: ['SPROING!', 'SPOKED!'], 'top wheel': ['TWANG!', 'PLINK!'], 'low wheel': ['SPROING!', 'SPOKED!'] }, TOOL = { dot: ['SPLOSH!', 'MOPPED!', 'SLOP!'], penny: ['DUSTED!', 'POMF!', 'FWUMP!'] };
function onEvents() {
  for (const e of b.ev.splice(0)) {
    const me = e.who === 'you';
    if (e.k === 'beat') { SND.beat(e.n); pulse = 1; }
    else if (e.k === 'lower' && me) SND.lower();
    else if (e.k === 'lock' && me) SND.lock();
    else if (e.k === 'lid') { SND.lid(); }
    else if (e.k === 'scrape') { SND.scrape(); }
    else if (e.k === 'pass') newPass(e.n);
    else if (e.k === 'contact' || e.k === 'early') contact(e);
    else if (e.k === 'giveup') { SND.huff(); SC.bubble(line('quit'), { who: e.who, life: 1.0, top: 60, at: () => { const T = b.T, x = SC.dist(T) / 2, cx = T > SC.TM ? x - SC.sep(T) / 2 / V.S : 0; return { x: (x - cx + (e.who === 'foe2' ? 1.0 : 0.45)) * V.S + V.W / 2, y: V.GY - 2.75 * V.S }; } }); vis[e.who].face = 'yell'; vis[e.who].faceT = 1.5; }
    else if (e.k === 'agree') { SC.bubble(line('both'), { who: 'foe', life: 0.9, top: 96 }); }
    else if (e.k === 'fall') beginFall(e);
    else if (e.k === 'vault') { SND.vault(); SND.fallwhistle(); }
  }
}
function newPass(n) {
  notes = []; shout = null; rowdy = 0; vis.you.face = vis.foe.face = null; vis.foe.ready = 0; vis.foe.dogT = 0; vis.foe2.face = null; for (const w of ['you', 'foe']) { const v = vis[w]; v.jolt = v.jv = v.bend = v.bv = v.splay = v.short = v.thrust = 0; }
  if (inp.hold) inp.stale = true;
  if (n > 1 && Math.random() < 0.6) SC.bubble(line(b.foeId), { who: b.foe2 && Math.random() < 0.5 ? 'foe2' : 'foe', life: 2.0, top: 96 });
}
function contact(e) {
  const S = SC, early = e.k === 'early', F = b.F;
  slow = early ? { t: 0, quick: true } : { t: 0 }; pulse = 1; shake = 1;
  const side = (o, atk, def, x) => { // x: where the defender is
    const d = vis[def], a = vis[atk], s = atk === 'you' ? 1 : -1, wx = x + 0.3 * s, wy = V.tall ? (def === 'you' ? -2.62 : -1.98) : def === 'you' ? -2.12 : -1.92, tool = atk === 'foe' && TOOL[b.foeId], wheel = /wheel/.test(o.zone);
    if (o.kind === 'hit' && o.glance) {
      S.say('clunk', wx, wy, { size: 0.44, col: '#cfd9ea' }); S.puff('spark', x + 0.7 * s * -1, -o.tip, 5, { v: 3, life: 0.35 }); a.bv = 5; a.short = 0.7; a.jv = 3; d.jv = 3; d.face = 'smug'; d.faceT = 1.4; SND.tonk();
    } else if (o.kind === 'hit') {
      const big = o.dmg > 28; S.say(pick(tool && !wheel ? tool : WORD[o.zone]), wx, wy, { size: big ? 0.72 : 0.58, col: atk === 'you' ? '#ffd75e' : '#ff8f8f', sub: o.late && atk === 'you' ? 'well timed' : null });
      d.jv = wheel ? 5 : 11 + o.dmg * 0.12; d.face = 'ouch'; d.faceT = 1.6; if (def === 'foe') { vis.foe2.face = 'scared'; vis.foe2.faceT = 1.6; } a.face = atk === 'you' ? 'happy' : 'smug'; a.faceT = 1.6; a.splay = 1; a.bv = 5;
      S.puff('star', x, -o.tip, big ? 9 : 6, { v: 3.2, life: 0.8 }); S.puff(tool ? (b.foeId === 'dot' ? 'spark' : 'dust') : 'straw', x, -o.tip, 10, { v: 3, life: 0.9, c: tool && b.foeId === 'dot' ? '#bfe9ff' : DR.STYLE[atk].bristle });
      if (def === 'foe' && b.foeId === 'kevin') S.puff('sheet', x + 0.2, -1.1, 7, { v: 3.4, a: -1.2, spread: 2, life: 2.2 });
      if (tool && b.foeId === 'dot') SND.slosh(); (wheel ? SND.sproing : o.zone === 'head' ? SND.bonk : SND.thwack)();
    } else if (o.kind === 'snag') {
      const dog = o.by === 'dog'; S.say(dog ? 'GRRRR!' : 'BOOT!', wx, wy, { size: 0.70, col: '#ff8f8f' }); a.bv = 10; a.jv = 8; a.face = 'scared'; a.faceT = 1.6; d.face = dog ? 'happy' : 'smug'; d.faceT = 1.6;
      if (dog) { d.dogT = 1.5; SND.growl(); a.short = 0.55; } else { SND.boot(); a.short = 0.8; S.puff('star', x - 0.3, -o.tip, 5, { v: 3, life: 0.6 }); }
    } else if (o.kind === 'clang') {
      S.say('CLANG!', x - 0.35 * s, wy, { size: 0.82, col: '#dff3ff' }); S.puff('spark', x - 0.7 * s, -o.tip, 18, { v: 6, life: 0.5 }); a.bv = 9; a.short = 0.86; a.jv = 9; a.face = 'ouch'; a.faceT = 1.6; d.face = def === 'you' ? 'happy' : 'smug'; d.faceT = 1.6; d.dents++; SND.clang();
    } else if (o.kind === 'block') {
      S.say('tonk', x - 0.35 * s, wy, { size: 0.42, col: '#cfd9ea' }); S.puff('spark', x - 0.7 * s, -o.tip, 6, { v: 3, life: 0.4 }); a.bv = 5; a.short = 0.86; a.jv = 3; d.jv = 4; d.dents++; SND.tonk();
    } else { S.say('whiff', x, wy, { size: 0.40, col: '#cfd9ea' }); a.face = 'scared'; a.faceT = 1; SND.whiff(); }
  };
  if (early) { side(e.foe, 'foe', 'you', -SC.dist(F.lead) / 2); return; }
  const x0 = SC.D0 / 2; if (!e.early) side(e.foe, 'foe', 'you', -x0); side(e.you, 'you', 'foe', x0);
  notes = explain(e.you, e.foe);
  const big = Math.max(e.you.dmg, e.foe.dmg);
  if (!b.result) { (e.you.kind === 'clang' || e.foe.kind === 'clang' || big > 30 ? SND.cheer : SND.ooh)(); setTimeout(() => { if (mode === 'play' && b && !b.result) heckle(); }, manual ? 0 : 750); }
}
function explain(y, f) {
  const N = who4(), sub = b.foe2 ? (b.act === 'foe2' ? 'Doug' : 'Barb') : N.he; let a, c;
  if (y.kind === 'whiff') a = b.you.moved ? 'You swept the sky.' : 'Your broom never came down.';
  else if (y.kind === 'snag') a = y.by === 'dog' ? 'The dog got it. Aim over or under the basket.' : 'Booted. Aim over or under his feet.';
  else if (y.kind === 'clang') a = N.he + ' got ' + N.his + ' lid up in time.'; else if (y.kind === 'block') a = N.he + ' blocked most of it.';
  else if (y.glance) a = 'Straight into ' + N.his + " lid. Aim where it isn't.";
  else a = { head: 'You swept ' + (b.foe2 ? "Barb's" : N.his) + ' head.', chest: 'Square in the chest.', wheel: 'Right in the spokes.', 'top wheel': 'Right in the big wheel.', 'low wheel': 'Low in the spokes.' }[y.zone] + (y.limp ? ' Let go first to hit harder.' : b.you.lockAge > TUNE.steady + 0.7 ? '\nYour arm got tired: the broom sank.' : '');
  if (f.kind === 'whiff') c = sub + ' missed.'; else if (f.kind === 'clang') c = 'Lovely lid.'; else if (f.kind === 'block') c = 'Lid a touch early: some got through.';
  else c = { late: 'Your lid was late.', early: 'Your lid was early.', place: f.tip < C.lidHeight(b.you) ? sub + ' went under your lid. Swipe down for a low one.' : b.you.lid.pos === 'low' ? sub + ' went over your lid. Tap for a high one.' : sub + ' got over the top of your lid.' }[f.missLid] || 'No lid!';
  if (b.F.lead && f.kind === 'hit') c = f.missLid === 'late' ? 'His duster lands first. Lid up sooner.' : c;
  return [...a.split('\n').map((v) => [v, '#ffd75e']), [c, '#dff3ff']];
}
function heckle(txt) { const n = SC.nearestNeighbor(cam); if (!n) return; shout = n; SC.bubble(txt || line(Math.random() < 0.3 ? 'heckle_' + b.foeId : 'heckle'), { who: 'n', at: n.at, life: 2.0, top: 70 }); }

// ---------- falls ----------
function poseOf(who) {
  const two = who === 'foe2', base = two ? 'foe' : who, d = b ? b[who] : null, v = vis[base], st = DR.STYLE[base], riding = b && b.phase === 'ride', T = riding ? b.T : 0, foe = base === 'foe', lead = foe && b ? b.F.lead : 0;
  const near = riding ? smooth(1 - Math.max(0, T - lead) / 0.28) * clamp(1 - (lead - T) / 0.3, 0, 1) : v.thrust;
  if (riding) v.thrust = near;
  const mean = !b || !b.foe2 || b.act === who || T > b.ai.quitT, thrust = foe && !mean ? 0 : near;
  const lid = d && !two ? C.lidOut(d) : 0, tip = d ? C.tipOf(b, d) : 2.9;
  let a = d ? d.a : 80; if (d && d.a < 75) a = C.degFor(clamp(tip, 0, 2.9));
  const o = { pedal: v.pedal, k: b ? b[base].w / 100 : 0.12, t, ph: b ? b[base].ph[0] : who === 'you' ? 1 : 3, a, thrust, lid, lidY: d ? -C.lidHeight(d) : -1.45, jolt: v.jolt, bend: mean ? v.bend : 0, splay: mean ? v.splay : 0, short: mean ? v.short : 0, hip: st.hip, torso: st.torso };
  if (foe && !two) { o.ready = v.ready; o.readyY = b ? -b.F.lid[b.stance === 'low' ? 1 : 0] : -1.45; if (st.id === 'dot') o.lidX = 0.96; }
  if (st.id === 'penny') { o.tip = tip; o.gap = b ? SC.dist(lead) : 3; return DR.pennyPose(o); }
  if (two) { o.len = 1.8 + 0.9 * smooth((76 - a) / 44); return DR.shift(DR.pose(o), -0.90); }
  const J = DR.pose(o); if (foe && st.id === 'tandem') J.J2 = poseOf('foe2'); return J;
}
const dirOf = (who) => who === 'you' ? 1 : -1;
function posOf(who) { // world x
  const s = dirOf(who); if (!b) return -s * (V.tall ? 1.72 : 2.1);
  if (who === 'foe2') who = 'foe';
  if (b.phase === 'ride') return -s * SC.dist(b.T) / 2;
  if (fall && fall.vaultX) return fall.vaultX[who] + s * 4.6 * b.after * (who === fall.vaulter ? 0 : 1);
  return -s * SC.dist(b.endT || 0) / 2 + s * 4.6 * b.after;
}
function beginFall(e) {
  fall = { t: 0, who: [], result: e.result, T: b.vaultT }; const isV = b.you.down === 'vault' || b.foe.down === 'vault';
  if (isV) { const w = b.you.down === 'vault' ? 'you' : 'foe', o = w === 'you' ? 'foe' : 'you'; fall.vaulter = w; const d = SC.dist(b.vaultT); fall.vaultX = { you: -d / 2, foe: d / 2 }; fall.camFrom = b.vaultT > SC.TM ? null : 0; startVault(w); if (b[o].down) fall.later = { who: o, x: 0.75 }; slow = { t: 0.05 }; }
  else { for (const w of ['you', 'foe']) if (b[w].down) dropRider(w, b[w].down); setTimeout(() => { if (fall) (e.result === 'lose' ? SND.ooh : SND.cheer)(); }, manual ? 0 : 350); }
  if (e.result === 'lose' && !isV) setTimeout(() => { if (fall && b) SC.bubble(line('won_' + b.foeId), { who: b.foe2 && Math.random() < 0.5 ? 'foe2' : 'foe', life: 1.5, top: 96 }); }, manual ? 0 : 420);
  rowdy = 1; shake = 1.6;
}
function dropRider(who, how, J, extra) {
  const v = vis[who]; J = J || poseOf(who); const x = posOf(who);
  if (who === 'foe' && b.foeId === 'dot') return floatOff(J, x);
  if (who === 'foe' && b.foeId === 'penny') return timber(J, x);
  if (who === 'foe' && b.foe2) dropRider('foe2', how, J.J2);
  const push = { back: (n) => [n === 'head' ? -5.4 : /neck|el|ha/.test(n) ? -4.3 : -2.4, n === 'head' ? -3.6 : /kn|ft/.test(n) ? -5.4 : -4.1], over: (n) => [/kn|ft/.test(n) ? 5.2 : 3.4, /kn|ft/.test(n) ? -6.4 : -3.7], tip: (n) => [n === 'head' ? -2.4 : -1.4, /kn|ft/.test(n) ? -3.6 : -2.4] }[how] || (() => extra || [2, -1]);
  v.rag = SC.rag(J, push); v.x0 = x; v.how = how; v.face = how === 'tip' ? 'scared' : 'ouch'; v.faceT = 9;
  if (who !== 'foe2') v.bike = how === 'over' ? { k: 'flip', x, y: 0, rot: 0, vx: 1.6, vr: 5.2, vy: -2.2, t: 0 } : { k: 'roll', x, y: 0, rot: 0, vx: 4.4, vr: 0, vy: 0, t: 0 };
  const s = dirOf(who), br = J.broom, l = J.lid;
  if (how !== 'vault') vis.props.push({ who, k: 'broom', x: x + s * br.x, y: br.y, rot: br.a, vx: s * -1.2, vy: -5.2, vr: -5, s, t: 0 });
  if (who !== 'foe2') vis.props.push({ who, k: 'lid', x: x + s * l.x, y: l.y, rot: 0, vx: s * (how === 'over' ? 2.6 : 0.8), vy: -6.4, vr: 9, s, t: 0, amp: 0 });
  if (who === 'foe' && b.foeId === 'kevin') SC.puff('sheet', x, -1.2, 20, { v: 5, a: -1.5, spread: 2.6, life: 3.4 }); SC.puff('dust', x, -0.1, 8, { v: 1.4, life: 1 });
  SND.fallwhistle(); fall.who.push(who);
}
// Dot: up, umbrella, down at her own speed, dog and all
function floatOff(J, x) {
  const v = vis.foe, s = -1; v.x0 = x; v.face = 'happy'; v.faceT = 99; v.float = { t: 0, x: 0, y: 0, vx: -1.0, vy: -6.6, open: 0 };
  v.bike = { k: 'roll', x, y: 0, rot: 0, vx: 4.0, vr: 0, vy: 0, t: 0, noDog: true };
  vis.props.push({ who: 'foe', k: 'broom', x: x + s * J.broom.x, y: J.broom.y, rot: J.broom.a, vx: 1.2, vy: -4.6, vr: -5, s, t: 0 }, { who: 'foe', k: 'lid', x: x + s * J.lid.x, y: J.lid.y, rot: 0, vx: -0.8, vy: -5.8, vr: 9, s, t: 0, amp: 0 });
  SC.puff('dust', x, -0.1, 8, { v: 1.4, life: 1 }); SND.fallwhistle(); fall.who.push('foe');
}
function stepFloat(v, dt) {
  const f = v.float; f.t += dt; if (f.landed) { f.landed += dt; f.x += f.vx * dt; f.vx *= 1 - 5 * dt; if (!f.said) { f.said = true; SC.bubble(line('down_dot'), { who: 'foe', life: 2.8, at: () => screen(v.x0 - f.x, -1.95) }); } return; }
  if (f.vy < -1.1) f.vy += 11 * dt; else { if (!f.pop) { f.pop = true; SND.pop(); SND.float(); SC.say('fwip', v.x0 - f.x, f.y - 2.9, { size: 0.42, col: '#ffd75e' }); } f.open = Math.min(1, f.open + dt * 6); f.vy += (0.92 - f.vy) * Math.min(1, dt * 5); f.vx += (0.35 * Math.sin(f.t * 2.6) - f.vx) * Math.min(1, dt * 2); }
  f.x += f.vx * dt; f.y += f.vy * dt; if (f.y >= 0 && f.vy > 0) { f.y = 0; f.landed = 0.001; SND.thud(1); SC.puff('dust', v.x0 - f.x, -0.03, 4, { v: 0.8, life: 0.8 }); }
}
function floatJ(f) { // joints for a small woman under an umbrella with a dog under one arm
  const y = f.y, w = f.landed ? 0 : 0.10 * Math.sin(f.t * 3.4), hip = P(-0.02 - w * 0.4, y - 0.86), neck = P(0.0, y - 1.27), J = { hip, neck, lean: Math.atan2(neck.x - hip.x, neck.y < hip.y ? hip.y - neck.y : 1), headRot: w * 0.5 };
  J.head = P(neck.x + 0.03, neck.y - 0.25); J.shN = P(neck.x - 0.02, neck.y + 0.08); J.shF = P(neck.x + 0.05, neck.y + 0.08);
  J.haN = P(0.17, y - 1.62); J.elN = P(0.24, y - 1.36); J.haF = P(0.26, y - 0.98); J.elF = P(0.20, y - 1.10);
  const k = f.landed ? 0 : 1; J.knN = P(0.05 - w * k, y - 0.46); J.ftN = P(0.06 - w * 2 * k, y - 0.07); J.knF = P(-0.09 - w * k, y - 0.46); J.ftF = P(-0.12 - w * 2.2 * k - 0.05 * k, y - 0.07); return J;
}
// Pennington: slowly, then all at once, over the front
function timber(J, x) {
  const v = vis.foe; v.x0 = x; v.face = 'scared'; v.faceT = 99; v.timber = { t: 0, a: 0, w: 0.30, J, x: 0, vx: 1.5 }; SND.creak(); fall.who.push('foe');
}
function stepTimber(v, dt) {
  const q = v.timber; q.t += dt; q.w += (q.a * 4.6 + 0.25) * dt; q.a += q.w * dt; q.x += q.vx * dt; q.vx *= 1 - 0.8 * dt; v.spin += q.vx * dt / 0.95;
  if (!q.said && q.a > 0.22) { q.said = true; SC.say('TIMBER!', v.x0 - q.x - 0.4, -2.5, { size: 0.8, life: 1.5 }); SND.fallwhistle(); }
  if (q.a < 1.80) return;
  const c = Math.cos(q.a), s = Math.sin(q.a), turn = (p) => P(-(p.y + 0.95) * s + p.x * c + q.x, (p.y + 0.95) * c + p.x * s - 0.95), K = {};
  for (const n in q.J) K[n] = q.J[n] && q.J[n].x != null && q.J[n].y != null ? turn(q.J[n]) : q.J[n]; for (const n in K) if (K[n] && K[n].y > -0.06) K[n].y = -0.06;
  v.timber = null; v.rag = SC.rag(K, (n, p) => [1.7 + (n === 'head' ? 0.8 : 0), -1.9]); v.face = 'ouch';
  v.bike = { k: 'tall', x: v.x0 - q.x, a: q.a, w: -1.5, vx: 0.7, t: 0, y: 0 }; SND.crash(); SND.thud(8); shake = 2.2; const hx = v.x0 - K.head.x; SC.puff('dust', hx, -0.06, 16, { v: 2.6, life: 1.3 }); SC.puff('star', hx, -0.4, 8, { v: 3, life: 0.9 });
  vis.props.push({ who: 'foe', k: 'broom', x: v.x0 - K.haN.x, y: K.haN.y, rot: 0.3, vx: -1.6, vy: -3.6, vr: 5, s: -1, t: 0, len: 2.2 }, { who: 'foe', k: 'lid', x: v.x0 - K.haF.x, y: K.haF.y - 0.2, rot: 0, vx: -1.9, vy: -4.8, vr: 9, s: -1, t: 0, amp: 0 });
}
const bodyX = (w) => { const v = vis[w]; return v.rag ? v.x0 + dirOf(w) * v.rag.p.hip.x : v.float ? v.x0 - v.float.x : v.timber ? v.x0 - v.timber.x - 0.8 * Math.sin(v.timber.a) : posOf(w); };
const settled = (w) => { const v = vis[w]; return v.rag ? v.rag.still > 0.35 : v.float ? v.float.landed > 0.5 : false; };
function startVault(who) {
  const J = poseOf(who), v = vis[who]; v.x0 = fall.vaultX[who]; v.how = 'vault'; v.face = 'scared'; v.faceT = 9;
  const hand = J.haN, pivot = P(hand.x + Math.sqrt(Math.max(0.1, 1.8 * 1.8 - hand.y * hand.y)), 0);
  v.vault = { pivot, r: 1.8, a: Math.atan2(hand.y - pivot.y, hand.x - pivot.x), t: 0 }; if (v.vault.a > 0) v.vault.a -= TAU;
  v.rag = SC.rag(J, () => [2.6, -0.5]); v.bike = { k: 'roll', x: v.x0, y: 0, rot: 0, vx: 4.2, vr: 0, vy: 0, t: 0 }; v.J0 = J; fall.who.push(who);
  SC.say('STUCK!', v.x0 + dirOf(who) * 1.4, -0.7, { size: 0.6, col: '#ff8f8f' }); SC.puff('dust', v.x0 + dirOf(who) * pivot.x, -0.05, 10, { v: 2, life: 1 }); SC.puff('spark', v.x0 + dirOf(who) * pivot.x, -0.05, 10, { v: 4, life: 0.5 });
}
function stepFall(dt) {
  fall.t += dt;
  for (const who of fall.who) {
    const v = vis[who], s = dirOf(who); let pins = null; if (v.float) stepFloat(v, dt); if (v.timber) stepTimber(v, dt);
    if (v.vault) { const q = v.vault; q.t += dt; const up = clamp((q.a + Math.PI) / (Math.PI / 2), 0, 2); // 0 level, 1 straight up
      let w = up < 0.92 ? 3.1 * (1.02 - up) + 0.35 : up < 1.06 ? 0.34 : 0.8 + (up - 1.06) * 7; q.a += w * dt; const h = P(q.pivot.x + Math.cos(q.a) * q.r, q.pivot.y + Math.sin(q.a) * q.r); pins = { haN: h, haF: P(h.x + 0.03, h.y + 0.12) }; q.hand = h;
      if (!q.top && up > 0.94) { q.top = true; SC.bubble('Uh.', { who, life: 0.7, at: () => screen(v.x0 + s * h.x, h.y - 0.75) }); }
      if (up > 1.42) { v.vault = null; vis.props.push({ who, k: 'broom', x: v.x0 + s * h.x, y: h.y, rot: Math.atan2(q.pivot.y - h.y, q.pivot.x - h.x), vx: s * 0.5, vy: -1, vr: 2, s, t: 0 }); pins = null; } }
    v.ragAcc = (v.ragAcc || 0) + dt; if (!v.rag) v.ragAcc = 0; while (v.ragAcc > 1 / 120) { v.ragAcc -= 1 / 120; SC.ragStep(v.rag, pins, (n, sp) => { if (sp > 2.2 && v.rag.t - (v.lastHit || -1) > 0.12) { v.lastHit = v.rag.t; SND.thud(sp); shake = Math.max(shake, sp * 0.12); SC.puff('dust', v.x0 + s * v.rag.p[n].x, -0.05, 5, { v: 1.3, life: 0.9 }); } }); }
    if (v.rag && v.rag.still > 0.35 && v.face !== 'dizzy') { v.face = 'dizzy'; const hd = v.rag.p.head; SC.bubble(line(who === 'you' ? 'downYou' : 'down_' + (who === 'foe2' ? 'foe2' : b.foeId)), { who, life: 2.6, at: () => screen(v.x0 + s * hd.x, hd.y - 0.45) }); }
    const k = v.bike; if (k && k.k === 'tall') { // the penny-farthing rights itself and rolls on without him
      k.t += dt; if (k.a > 0 || k.w > 0) { k.w -= 6 * dt; k.a += k.w * dt; if (k.a <= 0) { k.a = 0; k.w = k.w < -0.8 ? -k.w * 0.25 : 0; SND.lock(); SND.tonk(); } } k.x += s * k.vx * dt; k.vx *= 1 - 0.5 * dt; v.spin += k.vx * dt; }
    else if (k) { k.t += dt; if (k.k === 'roll') { k.x += s * k.vx * dt; k.rot = 0.05 * Math.sin(k.t * 9) * Math.min(3, k.t * 2); v.spin += k.vx * dt / 0.33; if (!k.crashed && k.t > 1.15) { k.crashed = true; SND.crash(); setTimeout(() => (Math.random() < 0.5 ? SND.cat : SND.bark)(), 420); shake = Math.max(shake, 0.7); vis.props.push({ who, k: 'wheel', x: k.x + s * 1.5, y: -0.33, rot: 0, vx: -s * 3.3, vy: 0, vr: 0, s, t: 0 }); } if (k.t > 1.5) v.bike = null; }
      else { k.vy += 11 * dt; k.x += s * k.vx * dt; k.y = Math.min(0, k.y + k.vy * dt); k.rot += k.vr * dt; v.spin += dt * 9; if (k.rot > 2.9) { k.rot = 2.9 + (k.rot - 2.9) * 0.2; k.vr *= -0.25; k.vx *= 0.4; if (!k.crashed) { k.crashed = true; SND.crash(); shake = 1; } } if (k.t > 1.3) { k.vr = 0; k.vx *= 0.9; k.rot += (Math.PI - 0.12 - k.rot) * 0.1; } } }
  }
  if (fall.later) { const f = fall.later, v = vis[f.who], me = vis[fall.vaulter], q = me.rag.p.hip; const d = Math.abs((fall.vaultX[fall.vaulter] + dirOf(fall.vaulter) * q.x) - posOf(f.who)); if (d < 0.8 || fall.t > 0.55) { fall.later = null; SC.say('BONK!', posOf(f.who), -2.3, { size: 0.8 }); SND.bonk(); SND.thwack(); slow = { t: 0 }; dropRider(f.who, 'back'); if (me.vault) { const h = me.vault.hand; me.vault = null; vis.props.push({ who: fall.vaulter, k: 'broom', x: me.x0 + dirOf(fall.vaulter) * h.x, y: h.y, rot: 1, vx: 0, vy: -3, vr: 6, s: dirOf(fall.vaulter), t: 0 }); } } }
  for (const p of vis.props) { p.t += dt; p.x += p.vx * dt;
    if (p.k === 'wheel') { p.rot += p.vx * dt / 0.33; p.vx *= 1 - 0.35 * dt; continue; }
    p.vy += 11 * dt; p.y += p.vy * dt; if (!p.flat) p.rot += p.vr * dt;
    const fl = p.k === 'lid' ? -0.12 : -0.08; if (p.y > fl) { p.y = fl; if (p.vy > 2 && !p.flat) { p.vy *= -0.34; p.vx *= 0.6; p.vr *= 0.6; if (p.k === 'lid') SND.tonk(); else SND.lock(); } else { p.vy = 0; p.vx *= 1 - 6 * dt; if (!p.flat) { p.flat = true; p.amp = 1; p.ph = 0; p.lk = 0; } } }
    if (p.flat && p.k === 'lid' && p.amp > 0.03) { p.amp *= 1 - 0.95 * dt; const f = 9 / Math.pow(p.amp, 0.65); p.ph += f * dt; const n = Math.floor(p.ph / Math.PI); if (n !== p.lk) { p.lk = n; SND.lidspin(620 + 500 * (1 - p.amp)); } } }
  if (!photoDone && fall.t > (fall.vaulter ? 0.62 : vis.foe.timber ? 1.25 : vis.foe.float ? 1.15 : 0.42)) { photoDone = true; fall.snap = true; }
}
const screen = (x, y) => { const px = (x - cam) * V.S, py = y * V.S, pv = V.GY - 1.15 * V.S; return { x: V.W / 2 + px * zoom, y: pv + (V.GY + py - pv) * zoom }; };

// ---------- the practice pass ----------
function teachStep() { // returns the speed of time, and shows what to do
  if (b.pass > 1) { teach = null; tip(null); b.teach = false; b.you.w = b.foe.w = 0; b.you.hits = b.foe.hits = b.you.clangs = 0; b.pass = 1; b.habit.length = 0; SC.bubble('That was practice? For ME too!', { who: 'foe', life: 2.4, top: 96 }); return 1; }
  if (b.phase === 'after') { tip(b.after < 0.25 ? null : 'Always aim where his lid isn\'t. When he swings low, swipe down.'); return b.after > 0.6 ? 0.55 : 1; }
  const h = C.heightAt(b.you.a), K = keyMode;
  if (teach.step === 0) { if (b.you.moved) teach.step = 1; else { tip(K ? 'Hold Space. The broom is heavy and tips down by itself.' : 'Hold the right side. The broom is heavy and tips down by itself.'); return b.T < 3.4 && !inp.hold ? 0 : 0.9; } } // the clock waits for you, but must run again the moment you press
  if (teach.step === 1) {
    if (inp.hold && !inp.stale) { const now = h < 1.90; tip(now ? 'Now let go!' : 'His lid is down low, so aim for his head...'); return now ? (h < 1.60 ? 0 : 0.30) : 0.75; }
    if (h < 1.97) teach.step = 2; else { tip('A bit lower. Hold again.'); return b.T < 0.9 ? 0 : 0.5; }
  }
  if (teach.step === 2) { b.you.lockAge = Math.min(b.you.lockAge, 0.6); // no tired arm in practice
    if (b.you.lid.t >= 0 && b.T < 0.38) teach.step = 3; else { const go = b.T < 0.36; tip(go ? (K ? 'Press F. Lid up!' : 'Tap the left side. Lid up!') : 'Here comes his broom. Wait for the ring...'); if (b.T < 0.16 && !inp.lid) { b.you.lid.cool = 0; return 0; } return go ? 0.45 : b.T > 1.4 ? 1.5 : 0.8; } }
  tip(null); return b.T > 0.02 && b.you.lid.t < 0.1 ? 0.5 : 0.8;
}

// ---------- each frame ----------
function update(dt) {
  t += dt; pulse = Math.max(0, pulse - dt * 4); shake = Math.max(0, shake - dt * 3.2); if (wipe >= 0) { wipe += dt / 0.62; if (wipe > 1) wipe = -1; }
  for (const r of tapRing) r.t += dt; tapRing = tapRing.filter((r) => r.t < 0.5);
  if (paused) return;
  let ts = 1; if (slow) { slow.t += dt; ts = slow.quick ? (slow.t < 0.05 ? 0 : 0.45 + 0.55 * smooth((slow.t - 0.05) / 0.28)) : slow.t < 0.10 ? 0 : slow.t < 0.62 ? 0.30 : 0.30 + 0.70 * smooth((slow.t - 0.62) / 0.5); if (slow.t > (slow.quick ? 0.33 : 1.15)) slow = null; }
  if (mode === 'play') {
    if (intro > 0) { const was = intro; intro -= dt; if (was > 1.0 && intro <= 1.0) { SND.bell(); if (!teach) SC.bubble(line(b.foeId), { who: 'foe', life: 2.0, top: 96 }); } ts = 0; ride(dt); SC.stepBits(dt); return; }
    if (teach) ts *= teachStep();
    const sd = dt * ts; acc += sd;
    while (acc >= 1 / 120) { acc -= 1 / 120; if (b.result) { b.after += 1 / 120; b.time += 1 / 120; } else { C.step(b, 1 / 120, { hold: inp.hold && !inp.stale, lid: inp.lid }); inp.lid = null; } if (b.ev.length) onEvents(); if (slow && slow.t === 0) { acc = 0; break; } }
    if (b.phase === 'after' && !b.result && b.after > TUNE.after - 0.30 && wipe < 0) { wipe = 0; SND.sweep(); }
    ride(sd); if (fall) stepFall(sd); SC.stepBits(sd);
    if (b.phase === 'ride') for (const w of ['you', 'foe']) if (C.heightAt(b[w].a) < TUNE.scrape && Math.random() < 0.7) SC.puff('spark', posOf(w) + dirOf(w) * 1.6, -0.05, 2, { v: 3, a: w === 'you' ? -2.6 : -0.5, spread: 0.8, life: 0.35 });
    if (b.result) { overT += dt * (slow ? 0.4 : 1); const calm = fall.who.every(settled), most = vis.foe.float || vis.foe.timber || b.foeId === 'penny' ? 7.5 : 5.2; if (calm) fall.calm = (fall.calm || 0) + dt; if ((overT > 3.1 && fall.calm > 1.1 || overT > most) && overT < 90) { overT = 99; news(); } }
  } else { ride(dt * 0.12); SC.stepBits(dt); }
}
function ride(dt) {
  const f = vis.foe, want = b && b.phase === 'ride' && b.stanceOn && b.stance !== 'open' ? 1 : 0; f.ready += clamp(want - f.ready, -dt * 3, dt * 4.5); f.dogT = Math.max(0, f.dogT - dt); if (vis.foe2.faceT > 0) { vis.foe2.faceT -= dt; if (vis.foe2.faceT <= 0 && !vis.foe2.rag) vis.foe2.face = null; }
  for (const w of ['you', 'foe']) { const v = vis[w], sp = 4.6; if (!v.rag && !v.timber) { v.pedal += dt * 7.4 * (w === 'foe' ? 1.25 : 1); const o = v.spin; v.spin += dt * sp / (w === 'foe' ? 0.27 : 0.335) * 0.55; if (w === 'foe' && Math.floor(o * 1.6) !== Math.floor(v.spin * 1.6) && b && b.phase === 'ride') SND.tick(); }
    v.jv += (-v.jolt * 95 - v.jv * 7) * dt; v.jolt = clamp(v.jolt + v.jv * dt, -0.8, 1.6); v.bv += (-v.bend * 160 - v.bv * 6) * dt; v.bend = clamp(v.bend + v.bv * dt, -0.5, 0.7); v.splay = Math.max(0, v.splay - dt * 1.3); v.short = Math.max(0, v.short - dt * 1.9); if (b && b.phase !== 'ride') v.thrust = Math.max(0, v.thrust - dt * 1.6); if (v.faceT > 0) { v.faceT -= dt; if (v.faceT <= 0 && !v.rag) v.face = null; } }
}
function faceOf(w) { const v = vis[w]; if (v.face) return v.face; if (!b) return w === 'you' ? 'focus' : 'smug'; const d = b[w]; if (d.w > 68) return 'scared'; if (b.foe2 && w === 'foe') return b.phase === 'ride' && b.T < 2.6 && !b.ai.quit ? 'yell' : 'smug'; return w === 'you' ? 'focus' : b.foeId === 'dot' ? 'happy' : 'smug'; }
function dogMood() { if (vis.foe.dogT > 0) return 2; if (!b || b.phase !== 'ride' || b.you.a > 72) return 0; const h = C.tipOf(b, b.you); return h < 1.62 && h > 0.74 ? 1 : 0; }

// ---------- drawing ----------
function drawRider(w, camx) {
  const v = vis[w], x = posOf(w), s = dirOf(w), sx = (x - camx) * V.S + V.W / 2; if (sx < -260 || sx > V.W + 260) return;
  const J = poseOf(w); SC.riderAt(w, sx, V.GY, J, { J2: J.J2, face2: vis.foe2.face || (b && b.phase === 'ride' && b.T < 2.6 && !b.ai.quit ? 'yell' : 'focus'), dog: w === 'foe' ? dogMood() : 0, t, spin: v.spin, face: faceOf(w), lid: b ? C.lidOut(b[w]) : 0, dents: v.dents, dim: !b ? 0.3 : w === 'foe' && b.stanceOn ? 0.60 : undefined }, !b ? 1 : SC.litAt(x));
}
function drawLoose(w) {
  const g = SC.ctx, v = vis[w], s = dirOf(w), S = V.S; if (!v.rag && !v.float && !v.timber) return;
  if (v.timber) { const q = v.timber; g.save(); g.translate((v.x0 + s * q.x - cam) * S + V.W / 2, V.GY); g.fillStyle = 'rgba(12,9,34,.4)'; g.beginPath(); g.ellipse(0, 0.02 * S, 0.9 * S, 0.09 * S, 0, 0, TAU); g.fill(); g.scale(s * S, S); g.translate(0, -0.95); g.rotate(q.a); g.translate(0, 0.95); DR.mounted(w, q.J, { t, spin: v.spin, face: v.face, lid: 0, dents: v.dents, use: DR.use(g) }); g.restore(); return; }
  if (v.bike && v.bike.k === 'tall') { const k = v.bike; g.save(); g.translate((k.x - cam) * S + V.W / 2, V.GY); g.scale(s * S, S); g.translate(0, -0.95); g.rotate(k.a); g.translate(0, 0.95); DR.use(g); DR.bike(DR.STYLE[w], { spin: v.spin, t }); g.restore(); }
  const J = v.float ? floatJ(v.float) : SC.ragPose(v.rag), sx = (v.x0 - cam) * S + V.W / 2;
  if (v.float) J.hip.x += v.float.x, 0;
  if (v.bike && v.bike.k !== 'tall') { const k = v.bike; g.save(); g.translate((k.x - cam) * S + V.W / 2, V.GY + k.y * S); g.scale(s * S, S); if (k.k === 'flip') { g.translate(0.52, -0.33); g.rotate(k.rot); g.translate(-0.52, 0.33); if (k.rot > 1.6) g.translate(0, 0); } else g.rotate(k.rot); DR.use(g); DR.bike(DR.STYLE[w], { spin: v.spin, t, fast: k.k === 'roll', noDog: k.noDog, bent: k.k === 'flip' && k.crashed }); g.restore(); }
  g.fillStyle = 'rgba(12,9,34,.4)'; g.beginPath(); g.ellipse(sx + s * J.hip.x * S, V.GY + 0.02 * S, 0.62 * S, 0.08 * S, 0, 0, TAU); g.fill();
  g.save(); g.translate(sx, V.GY); g.scale(s * S, S); DR.use(g); const air = J.hip.y < -0.5; if (v.vault && v.vault.hand) { const q = v.vault, h = q.hand; DR.broom(DR.STYLE[w], { x: h.x, y: h.y, a: Math.atan2(q.pivot.y - h.y, q.pivot.x - h.x), bend: 0.12, splay: 1 }); }
  if (v.float) { J.hip.x -= v.float.x; g.translate(v.float.x, 0); DR.umbrella(J.haN.x, J.haN.y, v.float.open); DR.dog(J.haF.x + 0.02, J.haF.y + 0.06, 0, t); }
  DR.loose(w, J, { t, face: v.face, air }); g.restore();
  if (v.face === 'dizzy') { const hx = sx + s * J.head.x * S, hy = V.GY + (J.head.y - 0.3) * S; for (let i = 0; i < 4; i++) { const a = t * 4 + i * TAU / 4; g.save(); g.translate(hx + Math.cos(a) * 0.3 * S, hy + Math.sin(a) * 0.09 * S); g.scale(S * 0.055, S * 0.055); g.beginPath(); for (let j = 0; j < 10; j++) { const q = j % 2 ? 0.45 : 1; g.lineTo(Math.cos(j * TAU / 10) * q, Math.sin(j * TAU / 10) * q); } g.closePath(); g.fillStyle = '#ffd75e'; g.fill(); g.lineWidth = 0.25; g.strokeStyle = DR.INK; g.stroke(); g.restore(); } }
}
function drawProps() {
  const g = SC.ctx, S = V.S;
  for (const p of vis.props) { g.save(); g.translate((p.x - cam) * S + V.W / 2, V.GY + p.y * S); g.scale(p.s * S, S); DR.use(g);
    if (p.k === 'wheel') DR.wheel(0, 0, w2r(p.who), p.rot * p.s, false); else if (p.k === 'broom') { g.rotate(p.flat ? 0 : p.rot); g.translate(-0.8, 0); DR.broom(DR.STYLE[p.who], { x: 0, y: 0, a: 0, splay: 0.6, len: p.len || 1.8, t }); }
    else if (p.flat) { const o = 0.13 + 0.55 * p.amp * Math.abs(Math.cos(p.ph)); g.translate(0, 0.10 - o * 0.38); g.rotate(Math.PI / 2 + 0.35 * p.amp * Math.sin(p.ph)); DR.lid(DR.STYLE[p.who], { x: 0, y: 0, open: o, dents: 3 }); } else DR.lid(DR.STYLE[p.who], { x: 0, y: 0, rot: p.rot, open: 0.25 + 0.75 * Math.abs(Math.cos(p.t * 8)), dents: 3 }); g.restore(); }
}
const w2r = (w) => DR.BIKE[DR.STYLE[w].bike].r;

function render() {
  const g = SC.ctx, { W, H, dpr, S, GY } = V; if (!g) return;
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  const riding = b && b.phase === 'ride', T = riding ? b.T : 0; let split = false, cl = 0, cr = 0;
  if (riding) { const d = SC.dist(T), s = SC.sep(T); cl = -d / 2 + s / 2 / S; cr = d / 2 - s / 2 / S; split = T > SC.TM && cr - cl > 0.02; cam = 0; }
  // camera
  let want = 0, wz = 1;
  if (riding) wz = 1 + 0.07 * smooth(1 - T / 0.6);
  else if (fall) { const you = fall.who.includes('you'), him = fall.who.includes('foe'); want = you && him ? 0 : bodyX(you ? 'you' : 'foe'); wz = vis.foe.float || vis.foe.timber ? 1.0 : fall.t < 1.2 ? 1.16 : 1.1; if (fall.camFrom === null && !fall.camSet) { cam = want; fall.camSet = 1; } }
  else if (b) wz = b.after < 0.5 ? 1.16 : 1;
  const kz = manual ? 1 : 0.12; zoom += (wz - zoom) * (slow && slow.t < 0.1 ? 0.5 : kz); if (!riding) cam += (want - cam) * (fall ? 0.10 : 1);
  SC.setCam(cam);
  const sh = reduce ? 0 : shake * 5, ox = Math.sin(t * 71) * sh, oy = Math.cos(t * 57) * sh * 0.7, pv = GY - 1.15 * S;
  const zin = () => { g.save(); g.translate(W / 2 + ox, pv + oy); g.scale(zoom, zoom); g.translate(-W / 2, -pv); };
  zin(); const m = 26 + W * (1 - 1 / zoom); g.drawImage(SC.baked.sky, -m, -m, W + 2 * m, H + 2 * m);
  const st = { shout: null, rowdy }; if (shout) st.shout = { id: shout.id, sx: shout.at().x };
  if (split) {
    const sl = W * 0.045; for (const side of [0, 1]) { g.save(); g.beginPath(); if (!side) { g.moveTo(-60, -60); g.lineTo(W / 2 + sl, -60); g.lineTo(W / 2 - sl, H + 60); g.lineTo(-60, H + 60); } else { g.moveTo(W + 60, -60); g.lineTo(W / 2 + sl, -60); g.lineTo(W / 2 - sl, H + 60); g.lineTo(W + 60, H + 60); } g.clip();
      const c = side ? cr : cl; SC.world(c, t, st, side ? W / 2 - sl : 0, side ? W : W / 2 + sl); SC.nearLawn(c, side ? W / 2 - sl : 0, side ? W : W / 2 + sl); g.restore(); }
    const open = clamp((T - SC.TM) / 1.6, 0, 1), w = 2 + 9 * open + pulse * 6; g.beginPath(); g.moveTo(W / 2 + sl, -60); g.lineTo(W / 2 - sl, H + 60); g.lineWidth = w + 5; g.strokeStyle = DR.INK; g.stroke(); g.lineWidth = w; g.strokeStyle = pulse > 0.4 ? '#ffd75e' : '#ffefcb'; g.stroke();
    drawRider('foe', cr); drawRider('you', cl);
  } else {
    SC.world(cam, t, st, -m, W + m); SC.nearLawn(cam, -m, W + m);
    for (const w of ['foe', 'you']) { if (vis[w].rag || vis[w].float || vis[w].timber) continue; drawRider(w, cam); } for (const w of ['foe2', 'foe', 'you']) drawLoose(w); if (vis.props.length) drawProps();
  }
  SC.drawBits(split ? cl : cam);
  if (riding && b.stanceOn) stanceTag(T, split ? cr : 0);
  if (riding) { aimLine(T, split ? cl : 0, split ? cr : 0); ring(T, split ? cl : 0); }
  if (fall && fall.snap) { fall.snap = false; snap(); }
  SC.drawWords(cam); g.restore();
  if (mode === 'play') hud(T, riding);
  SC.drawBubbles((q) => { const w = q.who; if (!b || vis[w] == null) return null; const c = split ? (w === 'you' ? cl : cr) : cam, x = (posOf(w) - c) * S + W / 2; if (x < -20 || x > W + 20) return null; return { x: x + (w === 'foe2' ? 0.9 * S : 0), y: GY - (w === 'foe' && b.foeId === 'penny' ? 3.35 : 2.2) * S }; });
  for (const r of tapRing) { g.globalAlpha = 1 - r.t * 2; g.lineWidth = 4; g.strokeStyle = r.lid ? '#dff3ff' : '#ffd75e'; g.beginPath(); g.arc(r.x, r.y, 26 + r.t * 70, 0, TAU); g.stroke(); g.globalAlpha = 1; }
  if (wipe >= 0) drawWipe();
}
function aimLine(T, cl, cr) { // where your broom is pointing, drawn across to him
  const g = SC.ctx, { S, GY, W } = V, d = b.you; if (d.a > 74 || mode !== 'play') return;
  const h = C.tipOf(b, d), y = GY - h * S, tx = (posOf('you') + 0.2 + 1.8 * Math.cos(d.a * Math.PI / 180) + vis.you.thrust * 0.24 - cl) * S + W / 2 + 6, fx = (posOf('foe') - cr) * S + W / 2 + 0.1 * S, z = h < 0.16 ? 'road' : C.zoneIn(b.F, h)[0], snag = z === 'dog' || z === 'boots';
  if (fx - tx > 14) { g.setLineDash([7, 7]); g.lineWidth = 3; g.strokeStyle = 'rgba(23,18,43,.55)'; g.beginPath(); g.moveTo(tx, y + 1.5); g.lineTo(fx, y + 1.5); g.stroke(); g.strokeStyle = '#fff6d6'; g.beginPath(); g.moveTo(tx, y); g.lineTo(fx, y); g.stroke(); g.setLineDash([]); }
  g.fillStyle = '#fff6d6'; g.strokeStyle = DR.INK; g.lineWidth = 2; g.beginPath(); g.moveTo(fx + 11, y); g.lineTo(fx - 4, y - 8); g.lineTo(fx - 4, y + 8); g.closePath(); g.stroke(); g.fill();
  g.font = '700 19px Grenze, Georgia, serif'; let say = z; const w0 = 18, bad = z === 'sky' || z === 'road' || snag, kind = b.levelId !== 'hard' || teach, good = kind && b.stanceOn && !bad && (b.stance === 'open' || Math.abs(h - b.F.lid[b.stance === 'low' ? 1 : 0]) > TUNE.lidR), warn = z === 'road' && d.hold;
  if (warn) say = 'road! let go!'; else if (good && d.hold && (teach || b.levelId === 'easy' || b.pass <= 3)) say = z + ': let go!';
  const w = g.measureText(say).width + w0, x = clamp((tx + fx) / 2 - w / 2, tx - w * 0.4, fx), yy = y - 34 < 4 ? y + 10 : y - 34;
  DR.use(g); DR.rr(x, yy, w, 26, 8); g.fillStyle = warn ? '#d8485a' : bad ? '#3b3670' : good ? '#ffd75e' : '#fff6d6'; g.fill(); g.lineWidth = 2; g.strokeStyle = DR.INK; g.stroke(); g.fillStyle = bad ? '#fff6d6' : DR.INK; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(say, x + w / 2, yy + 12);
}
function stanceTag(T, cr) { // spells out his lid for newer players
  if (b.levelId === 'hard' && !teach || T < 0.12) return;
  const g = SC.ctx, { S, GY, W } = V, st = b.stance, x = (posOf('foe') - cr) * S + W / 2, txt = st === 'high' ? 'lid high: aim low' : st === 'low' ? 'lid low: aim high' : 'no lid: wide open'; g.globalAlpha = clamp((b.level.stanceT - T) * 6, 0, 1); g.font = `700 ${V.tall ? 18 : 19}px Grenze, Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 5; g.strokeStyle = DR.INK; const hw = g.measureText(txt).width / 2 + 6, side = V.tall ? 0 : 184, xx = clamp(x, hw + side, W - hw - side), y = GY + 0.42 * S; g.strokeText(txt, xx, y); g.fillStyle = st === 'open' ? '#ffd75e' : '#dff3ff'; g.fillText(txt, xx, y); g.globalAlpha = 1;
}
function ring(T, cl) { // closes on your lid at the moment to raise it
  const rg = teach ? 0.36 : b.level.ring; if (rg == null) return; const ld = b.F.lead, to = rg + ld, from = to + 0.90; if (T > from || T < to - 0.08) return;
  const g = SC.ctx, { S, GY, W } = V, u = clamp((from - T) / (from - to), 0, 1), r = (1.35 - 0.93 * u) * S, x = (posOf('you') + 0.62 - cl) * S + W / 2, unsure = b.foe2 && !b.ai.quit, low = !unsure && C.tipOf(b, b.act === 'foe2' ? b.foe2 : b.foe) < 1.03, wy = unsure ? 1.1 : low ? TUNE.lidLow : TUNE.lidHigh, now = T < to + 0.09; vis.ringY = vis.ringY == null || u < 0.05 ? wy : vis.ringY + (wy - vis.ringY) * 0.25; const y = GY - vis.ringY * S;
  g.globalAlpha = 0.25 + 0.75 * u; g.lineWidth = now ? 7 : 3.5; g.strokeStyle = DR.INK; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); g.lineWidth = now ? 4.5 : 2; g.strokeStyle = now ? '#ffffff' : '#bfe9ff'; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke();
  if (low && b.pass <= 4 && u > 0.12) { const txt = keyMode ? 'low! press D' : 'low! swipe down'; g.globalAlpha = Math.min(1, u * 3); g.font = '700 19px Grenze, Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 5; g.strokeStyle = DR.INK; const hw = g.measureText(txt).width / 2 + 6, tx = clamp(x - 0.4 * S, hw + (V.tall ? 0 : 184), W - hw), ty = GY + 0.42 * S; g.strokeText(txt, tx, ty); g.fillStyle = '#ffffff'; g.fillText(txt, tx, ty); } g.globalAlpha = 1;
}
function hud(T, riding) {
  const g = SC.ctx, { W, GY, S, H } = V, m = 10, bw = Math.min(260, W / 2 - 42 - m), y = 30;
  g.textBaseline = 'alphabetic';
  for (const w of ['you', 'foe']) {
    const d = b[w], x = w === 'you' ? m : W - m - bw, k = clamp(d.w / 100, 0, 1), s = DR.STYLE[w]; vis[w].bar = vis[w].bar == null ? k : vis[w].bar + (k - vis[w].bar) * 0.12; const q = vis[w].bar, jig = Math.sin(t * 17) * 2.2 * Math.max(0, q - 0.45);
    g.save(); g.translate(x + bw / 2, y + 6); g.rotate(jig * 0.012 * (w === 'you' ? 1 : -1)); g.translate(-bw / 2, -6);
    g.font = '700 18px Grenze, Georgia, serif'; g.textAlign = w === 'you' ? 'left' : 'right'; g.lineWidth = 4; g.strokeStyle = DR.INK; g.lineJoin = 'round'; const nm = s.name; g.strokeText(nm, w === 'you' ? 2 : bw - 2, -6); g.fillStyle = '#ffefcb'; g.fillText(nm, w === 'you' ? 2 : bw - 2, -6);
    DR.use(g); DR.rr(0, 0, bw, 15, 7); g.fillStyle = '#2a2558'; g.fill(); g.save(); g.clip(); const fw = bw * q, fx = w === 'you' ? 0 : bw - fw; g.fillStyle = q > 0.6 ? '#ff7a6b' : '#ffd75e'; g.beginPath(); g.moveTo(w === 'you' ? 0 : bw, 0); for (let i = 0; i <= 12; i++) { const yy = i / 12 * 15, wx = Math.sin(i * 0.9 + t * 9) * 3.4 * Math.min(1, q * 2); g.lineTo(w === 'you' ? Math.max(0, fw + (q > 0.02 ? wx : 0)) : Math.min(bw, bw - fw - (q > 0.02 ? wx : 0)), yy); } g.lineTo(w === 'you' ? 0 : bw, 15); g.closePath(); g.fill(); g.restore();
    DR.rr(0, 0, bw, 15, 7); g.lineWidth = 2.5; g.strokeStyle = DR.INK; g.stroke();
    const tick = w === 'you' ? bw * 0.6 : bw * 0.4; g.lineWidth = 2; g.beginPath(); g.moveTo(tick, 0); g.lineTo(tick, 15); g.stroke();
    g.font = '700 15px Grenze, Georgia, serif'; g.textAlign = w === 'you' ? 'left' : 'right'; const msg = d.w >= 100 ? 'off the bike' : d.w >= 60 ? 'one spoke from disaster' : 'wobble'; g.lineWidth = 3.5; g.strokeText(msg, w === 'you' ? 2 : bw - 2, 29); g.fillStyle = d.w >= 60 ? '#ffb3a8' : '#cfc8ee'; g.fillText(msg, w === 'you' ? 2 : bw - 2, 29); g.restore();
  }
  if (riding) { // how far apart you are
    const w = Math.min(230, W * 0.46), x = W / 2, yy = V.tall ? 84 : 66, f = clamp(SC.dist(T) / SC.dist(b.T0), 0, 1) * w / 2; g.lineWidth = 5; g.strokeStyle = DR.INK; g.beginPath(); g.moveTo(x - w / 2, yy); g.lineTo(x + w / 2, yy); g.stroke(); g.lineWidth = 2; g.strokeStyle = '#8f86c4'; g.stroke();
    for (const [s, c] of [[-1, '#e9b94a'], [1, DR.STYLE.foe.frame]]) { g.beginPath(); g.arc(x + s * f, yy, 7, 0, TAU); g.fillStyle = c; g.fill(); g.lineWidth = 2.5; g.strokeStyle = DR.INK; g.stroke(); } g.fillStyle = '#ffefcb'; g.beginPath(); g.moveTo(x, yy + 5); g.lineTo(x - 5, yy + 13); g.lineTo(x + 5, yy + 13); g.fill(); }
  const by = GY + 0.74 * S;
  if (intro > 0) card(); 
  else if (notes.length && b.phase === 'after' && !b.result && !teach && b.after > 0.12) { g.textAlign = 'center'; const fs = V.tall ? 21 : 19; g.font = `700 ${fs}px Grenze, Georgia, serif`; const y0 = V.tall ? by + 0.42 * S + 44 : H - 34; notes.forEach((n, i) => { g.lineWidth = 5; g.strokeStyle = DR.INK; const yy = y0 + (V.tall ? i : i - notes.length + 2) * fs * 1.15; g.strokeText(n[0], W / 2, yy, W - 16); g.fillStyle = n[1]; g.fillText(n[0], W / 2, yy, W - 16); }); }
  if (riding || intro > 0) thumbs(by);
}
function thumbs(by) {
  const g = SC.ctx, { W, H, S } = V, few = b.pass <= 2 || teach, a = few ? 1 : 0.45; g.globalAlpha = a; const yy = V.tall ? Math.min(H - 62, by + 0.4 * S + (H - by) * 0.42) : H - 40;
  const items = keyMode ? [['F: lid high', 'D: lid low'], ['Hold Space', 'broom down']] : [['Lid', 'tap, or swipe down'], ['Broom', 'hold, then let go']];
  [0, 1].forEach((i) => { const on = i ? inp.hold && !inp.stale : b.you.lid.t >= 0, x = V.tall ? (i ? W * 0.75 : W * 0.25) : (i ? W - 92 : 92), w = V.tall ? Math.min(168, W * 0.42) : 168, h = 56; DR.use(g); DR.rr(x - w / 2, yy - h / 2, w, h, 16); g.fillStyle = on ? '#ffd75e' : 'rgba(30,26,72,.78)'; g.fill(); g.lineWidth = 2.5; g.strokeStyle = on ? DR.INK : '#8f86c4'; g.stroke(); g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = on ? DR.INK : '#ffefcb'; g.font = '700 21px Grenze, Georgia, serif'; g.fillText(items[i][0], x, yy - 4); g.font = '500 16px Grenze, Georgia, serif'; g.fillText(items[i][1], x, yy + 16); });
  g.globalAlpha = 1; if (inp.stale) { g.font = '700 19px Grenze, Georgia, serif'; g.fillStyle = '#ffd75e'; g.fillText('Let go, then hold again', W / 2, yy - 44); }
}
function card() { // who you're up against
  const g = SC.ctx, { W, S, GY } = V, k = smooth(Math.min(1, (2.4 - intro) * 4, intro * 4)), y = V.tall ? GY - 4.0 * S : GY - 1.75 * S; g.save(); g.globalAlpha = k; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  const px = Math.min(62, W * 0.13); const tx = (s, yy, f, c) => { g.font = f; g.lineWidth = 7; g.strokeStyle = DR.INK; g.strokeText(s, W / 2, yy); g.fillStyle = c; g.fillText(s, W / 2, yy); };
  const N = who4(), nm = DR.STYLE.foe.name; let np = px; g.font = `700 ${px}px "Grenze Gotisch", serif`; const nw = g.measureText(nm).width; if (nw > W * 0.86) np = px * W * 0.86 / nw;
  tx(nm, y, `700 ${np}px "Grenze Gotisch", serif`, '#ffefcb'); const q = W < 500 ? 20 : 24; tx(N.tag, y + px * 0.78, `italic 700 ${q}px Grenze, serif`, '#f4c7d3'); tx(teach ? 'First, a practice pass.' : N.hint, y + px * 0.78 + q * 1.25, `700 ${q}px Grenze, serif`, '#ffd75e'); g.restore();
}
function drawWipe() { // a broom sweeps the screen between passes
  const g = SC.ctx, { W, H } = V, k = wipe, x = -W * 1.25 + k * W * 3.1, len = W * 1.15; g.save(); g.fillStyle = '#231e4c'; g.beginPath(); g.moveTo(x, 0); const n = 18; for (let i = 0; i <= n; i++) g.lineTo(x + (i % 2 ? 26 : 0) + 20 * Math.sin(i), i / n * H); g.lineTo(x - len, H); g.lineTo(x - len, 0); g.closePath(); g.fill();
  g.lineWidth = 7; for (let i = 0; i < 46; i++) { const y = i / 45 * H, a = 34 + 22 * Math.sin(i * 7.1); g.strokeStyle = i % 3 ? '#f3d67e' : '#c99a3e'; g.beginPath(); g.moveTo(x - 60, y); g.lineTo(x + a, y + 8 * Math.sin(i * 3)); g.stroke(); } g.fillStyle = '#d8485a'; g.fillRect(x - 78, -4, 26, H + 8); g.lineWidth = 4; g.strokeStyle = DR.INK; g.strokeRect(x - 78, -4, 26, H + 8); g.restore();
}

// ---------- the morning paper ----------
function snap() { try { const p = $('photo'), g = p.getContext('2d', { willReadFrequently: true }), k = V.dpr, S = V.S, cw = Math.min(V.W, 5.2 * S), ch = cw * p.height / p.width, cy = clamp(V.GY - ch * 0.80 + (vis.foe.float ? vis.foe.float.y * S * 0.92 : vis.foe.timber ? -1.0 * S : 0), 0, V.H - ch), cx = (V.W - cw) / 2; g.drawImage($('stage'), cx * k, cy * k, cw * k, ch * k, 0, 0, p.width, p.height); const d = g.getImageData(0, 0, p.width, p.height), a = d.data, B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]; for (let y = 0; y < p.height; y++) for (let x = 0; x < p.width; x++) { const i = (y * p.width + x) * 4; let l = (a[i] * 0.35 + a[i + 1] * 0.5 + a[i + 2] * 0.15) / 255; l = clamp((l - 0.10) * 1.75, 0, 1); const q = l + (B[(y & 3) * 4 + (x & 3)] / 16 - 0.47) * 0.42, v = q > 0.75 ? 1 : q > 0.42 ? 0.62 : q > 0.2 ? 0.3 : 0; a[i] = 34 + v * 212; a[i + 1] = 28 + v * 212; a[i + 2] = 51 + v * 173; } g.putImageData(d, 0, 0); } catch (e) { /* no photo tonight */ } }
const PAPER = {
  kevin: { over: ['Paper Boy Goes Over Handlebars', 'Kevin, 34, Delivered to Pavement'], back: ['Paper Boy Swept Off Route', 'Man in Colander Wins Everything'], tip: ['Lid Beats Broom, Kevin Topples'], lose: ['Paper Boy Delivers', 'Colander Man Meets Road'], draw: 'Flying Man Lands on Paper Boy', win: 'Kevin says he let it happen. Five neighbors in bathrobes say he did not.' },
  dot: { over: ['Grandma Takes the Scenic Route'], back: ['Local Grandma Floats Off, Is Fine'], tip: ['Dot Leaves Bike, Remains Unbothered'], lose: ['Man Mopped by Grandma', 'Grandma, 81, Cleans Street With Man'], draw: 'Flying Man Interrupts Grandma', win: 'Dot landed on her feet, asked if he had eaten, and went in to check on a pie.' },
  penny: { over: ['Very Tall Man Now Regular Height', 'TIMBER, Say Witnesses'], back: ['Very Tall Man Now Regular Height'], tip: ['Gentleman Topples, Hat Smokes On'], lose: ['Man Dusted in Public', 'Colander Man Gets a Good Dusting'], draw: 'Two Men Fall From Different Heights', win: 'Mr. Pennington fell for what neighbors describe as "a while." His bicycle finished the street without him.' },
  tandem: { over: ['Couple Agrees on Something: Ouch'], back: ['Tandem Now Two Separate People'], tip: ['Argument Ends in Road'], lose: ['Couple Wins, Still Arguing', 'Teamwork Works, Couple Surprised'], draw: 'Three People, One Pile', win: 'Barb blames Doug. Doug blames Barb. The snacks were unharmed.' }
};
function news() {
  const r = b.result, y = b.you, f = b.foe, id = b.foeId, Q = PAPER[id], N = CAST[id], how = r === 'win' ? f.down : y.down; if (r === 'win') { streak++; beaten.add(id); store.set('beaten', [...beaten].join(',')); } else streak = 0; store.set('streak', streak);
  const after = ORDER[ORDER.indexOf(id) + 1], champ = r === 'win' && !after && beaten.size === 4;
  const H = r === 'draw' ? (y.down === 'vault' ? Q.draw : 'Everyone Falls Off, Neighbors Want Refund') : r === 'win' ? (champ ? 'Nobody Left to Joust, Street Goes to Bed' : pick(Q[how] || Q.back)) : how === 'vault' ? pick(['Man Pole-Vaults Off Own Bicycle', 'Road Wins Joust']) : pick(Q.lose);
  const n = b.pass, ps = n === 1 ? 'one pass' : n + ' passes', S = r === 'draw' ? `After ${ps}, everyone was found lying in the road, pointing at each other. No one has claimed the brooms.` : r === 'win' ? `It took ${ps} under the streetlights. ${Q.win}` : how === 'vault' ? `Witnesses say he dug his broom into the road and simply left. He was airborne long enough to say "uh."` : `It took ${ps} under the streetlights. The colander is dented. The rider says he is fine and would like everyone to stop looking.`;
  $('headline').textContent = H; $('story').textContent = S + (champ ? ' He now holds the title, four lids and a tablecloth.' : y.clangs > 2 ? ' The lid was described as "lovely."' : ' Several trash can lids are still missing.'); $('caption').textContent = 'Photo by a neighbor who should be asleep.';
  $('edition').textContent = streak > 1 ? streak + ' wins in a row' : b.level.name + ' joust'; $('stats').innerHTML = [['Passes', n], ['Your hits', y.hits], ['Your CLANGs', y.clangs], [N.His + ' hits', f.hits], ['Your wobble', Math.min(100, Math.round(y.w)) + '%']].map(([a, c]) => `<tr><td>${a}</td><td>${c}</td></tr>`).join('');
  const go = r === 'win' && after; $('next').hidden = !go; if (go) { $('next').textContent = 'Next: ' + CAST[after].short; $('next').dataset.id = after; } $('again').classList.toggle('quiet', !!go); $('again').textContent = go ? 'Again' : 'Joust again';
  const down = r === 'lose' && b.levelId !== 'easy' ? (b.levelId === 'hard' ? 'normal' : 'easy') : ''; $('next').dataset.lv = down; $('next').classList.toggle('quiet', !!down); if (down) { $('next').hidden = false; $('next').textContent = 'Try ' + C.LEVELS[down].name; }
  $('sheet').scrollTop = 0; show('news'); $('pausebtn').style.display = 'none'; SND.sweep(); SND.fanfare(r === 'win');
}

// ---------- input ----------
// Touch lists are the truth: every touch event says which fingers are really down, so a lost lift-off can't stick.
const side = new Map();
function touch(e) {
  const live = mode === 'play' && !paused;
  if (live && e.cancelable) e.preventDefault();
  if (e.type === 'touchstart') { SND.start(); keyMode = false; for (const q of e.changedTouches) { const right = q.clientX > V.W / 2; side.set(q.identifier, { right, x: q.clientX, y: q.clientY, used: false }); if (live) { tapRing.push({ x: q.clientX, y: q.clientY, t: 0, lid: !right }); if (right) inp.stale = false; else inp.lid = 'high'; } } }
  if (e.type === 'touchmove' && live) for (const q of e.changedTouches) { const s = side.get(q.identifier); if (s && !s.right && !s.used && q.clientY - s.y > 22) { s.used = true; inp.lid = 'low'; } }
  const down = new Set(); for (const q of e.touches) down.add(q.identifier); for (const id of side.keys()) if (!down.has(id)) side.delete(id);
  sync();
}
let mouseHold = false, keyHold = false;
function sync() { let h = mouseHold || keyHold; for (const s of side.values()) if (s.right) h = true; inp.hold = h; if (!h) inp.stale = false; }
function release() { side.clear(); mouseHold = keyHold = false; sync(); }
function wire() {
  const c = $('stage'), op = { passive: false }; for (const k of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) c.addEventListener(k, touch, op);
  let m = null; c.addEventListener('mousedown', (e) => { if (e.button) return; SND.start(); if (mode !== 'play' || paused) return; const right = e.clientX > V.W / 2; m = { right, y: e.clientY }; tapRing.push({ x: e.clientX, y: e.clientY, t: 0, lid: !right }); if (right) { inp.stale = false; mouseHold = true; sync(); } else inp.lid = 'high'; });
  addEventListener('mousemove', (e) => { if (m && !(e.buttons & 1)) { m = null; mouseHold = false; sync(); } if (m && !m.right && !m.used && e.clientY - m.y > 18) { m.used = true; inp.lid = 'low'; } }); addEventListener('mouseup', () => { m = null; mouseHold = false; sync(); });
  addEventListener('keydown', (e) => { const k = e.code; if (e.repeat) { if (k === 'Space' && mode === 'play') e.preventDefault(); return; } if (k === 'Escape' || k === 'KeyP') { if (mode === 'play') pause(!paused); return; } if (mode !== 'play' || paused || b.result && overT > 90) return; if (k === 'Space' || k === 'ArrowRight') { e.preventDefault(); SND.start(); keyMode = true; inp.stale = false; keyHold = true; sync(); } else if (k === 'KeyF' || k === 'ArrowUp') { keyMode = true; inp.lid = 'high'; } else if (k === 'KeyD' || k === 'ArrowDown') { keyMode = true; inp.lid = 'low'; } });
  addEventListener('keyup', (e) => { if (e.code === 'Space' || e.code === 'ArrowRight') { keyHold = false; sync(); } });
  addEventListener('blur', () => { release(); }); addEventListener('pagehide', () => { release(); pause(true); SND.quiet(true); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { release(); pause(true); SND.quiet(true); } else SND.quiet(false); }); document.addEventListener('contextmenu', (e) => e.preventDefault());
  const click = (id, f) => $(id).addEventListener('click', () => { SND.start(); SND.tap(); $(id).blur(); f(); });
  click('play', () => { const first = store.get('seen', '') !== '1'; store.set('seen', '1'); start({ teach: first }); }); click('learn', () => { store.set('seen', '1'); start({ teach: true }); });
  click('level', () => { level = LV[(LV.indexOf(level) + 1) % 3]; store.set('level', level); labels(); }); const snd = () => { SND.set(!SND.on); store.set('sound', SND.on ? '1' : '0'); labels(); }; click('sound', snd); click('sound2', snd);
  for (const id of ORDER) { const e = document.createElement('button'), c = document.createElement('canvas'); e.dataset.id = id; e.setAttribute('aria-label', DR.FOE[id].name); c.width = c.height = 144; DR.portrait(c.getContext('2d'), id, 144); e.appendChild(c); e.addEventListener('click', () => { SND.start(); SND.tap(); e.blur(); choose(id); }); $('picker').appendChild(e); }
  click('next', () => { const lv = $('next').dataset.lv; if (lv) { level = lv; store.set('level', lv); labels(); start({}); } else start({ foe: $('next').dataset.id }); }); click('pausebtn', () => pause(true)); click('resume', () => pause(false)); click('quit', () => { paused = false; goHome(); }); click('again', () => start({})); click('home', goHome);
  let rz = 0; const re = () => { clearTimeout(rz); rz = setTimeout(() => { SC.layout($('stage')); render(); }, 60); }; addEventListener('resize', re); if (window.ResizeObserver) new ResizeObserver(re).observe($('stage'));
}
let last = 0, slowMs = 16, heavy = false;
function loop(ms) {
  requestAnimationFrame(loop); if (manual) return; const gap = ms - last, dt = Math.min(0.05, Math.max(0, gap / 1000)); last = ms;
  if (mode === 'play' && !paused && gap < 200) slowMs += (gap - slowMs) * 0.02;
  // a struggling phone gets a softer picture, switched while the broom hides the screen
  if (slowMs > 25 && V.ease > 0.5) heavy = true; if (heavy && wipe > 0.42 && wipe < 0.6) { heavy = false; slowMs = 16; V.ease *= 0.78; SC.layout($('stage')); }
  update(dt); render();
}
function boot() {
  if (store.get('sound', '1') === '0') SND.set(false); try { reduce = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { /* fine */ }
  V.foe = foeId; DR.setFoe(foeId); SC.layout($('stage')); wire(); labels(); requestAnimationFrame(loop); if (document.fonts) { document.fonts.load('700 40px "Grenze Gotisch"').catch(() => {}); document.fonts.load('700 20px Grenze').catch(() => {}); document.fonts.load('500 20px Grenze').catch(() => {}); }
}
boot();
return { start, inp, choose, get foe() { return foeId; }, goHome, pause, update, render, news, manual(v) { manual = v !== false; }, run(sec, hz) { const n = Math.round(sec * (hz || 60)); for (let i = 0; i < n; i++) update(1 / (hz || 60)); }, get b() { return b; }, get vis() { return vis; }, get fall() { return fall; }, get mode() { return mode; }, get paused() { return paused; }, get teach() { return teach; }, get intro() { return intro; }, get cam() { return cam; }, V, set level(v) { level = v; labels(); }, get level() { return level; } };
})();
window.KN = KN;

// Drawing people, bikes, brooms and lids. Units are metres, y goes down, the ground is 0, forward is +x.
const DR = (() => {
const INK = '#17122b', TAU = Math.PI * 2;
let g = null;
const P = (x, y) => ({ x, y });
const mix = (a, b, t) => a + (b - a) * t;
const lerpP = (a, b, t) => P(mix(a.x, b.x, t), mix(a.y, b.y, t));

function use(ctx) { g = ctx; g.lineJoin = 'round'; g.lineCap = 'round'; }
function line(pts, w, col) { g.beginPath(); g.moveTo(pts[0].x, pts[0].y); for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y); g.lineWidth = w; g.strokeStyle = col; g.stroke(); }
function limb(a, j, b, w, col, ink) { line([a, j, b], w + 0.045, ink || INK); line([a, j, b], w, col); }
function blob(path, fill, w) { g.beginPath(); path(g); if (fill) { g.fillStyle = fill; g.fill(); } if (w !== 0) { g.lineWidth = w || 0.024; g.strokeStyle = INK; g.stroke(); } }
function ell(x, y, rx, ry, fill, w, rot) { g.beginPath(); g.ellipse(x, y, Math.max(0.001, rx), Math.max(0.001, ry), rot || 0, 0, TAU); if (fill) { g.fillStyle = fill; g.fill(); } if (w) { g.lineWidth = w; g.strokeStyle = INK; g.stroke(); } }
function at(x, y, rot, f) { g.save(); g.translate(x, y); if (rot) g.rotate(rot); f(); g.restore(); }
function rr(x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
// two-bone reach: a to b with lengths l1, l2, bending to side s
function ik(a, b, l1, l2, s) {
  let dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1e-4;
  const m = (l1 + l2) * 0.999; let tx = b.x, ty = b.y;
  if (d > m) { tx = a.x + dx / d * m; ty = a.y + dy / d * m; dx = tx - a.x; dy = ty - a.y; d = m; }
  const k = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - k * k));
  return { j: P(a.x + dx / d * k - dy / d * h * s, a.y + dy / d * k + dx / d * h * s), e: P(tx, ty) };
}

// ---------- riders ----------
const STYLE = {
  you: { id: 'you', name: 'Sir Cycle', bike: 'tenspeed', frame: '#e9b94a', frame2: '#b9822c', grip: '#d8485a', brow: '#7a3f22', nose: '#e89a78',
    skin: '#f0b48c', skin2: '#d58f6c', shirt: '#8fc0dd', shirt2: '#6699bd', pants: '#8fc0dd', pants2: '#5f93b8', shoe: '#f28bab', shoe2: '#ffd0dc',
    broom: '#e8b765', broomTie: '#d8485a', bristle: '#f3d67e', bristle2: '#c99a3e', lid: '#c9d3d8', lid2: '#8d9aa8' }
};
const FOE = {
  kevin: { id: 'kevin', name: 'Kevin', bike: 'bmx', frame: '#e2453c', frame2: '#a52a2e', grip: '#2f2a44', brow: '#a84f22',
    skin: '#eab28a', skin2: '#c98a63', shirt: '#7fb069', shirt2: '#5a8a4c', pants: '#b08d5b', pants2: '#8a6b40', shoe: '#f4f0e6', shoe2: '#d8485a',
    broom: '#9ac1c9', broomTie: '#2f2a44', bristle: '#5fc0b4', bristle2: '#2f8580', lid: '#57a06a', lid2: '#397a50' },
  dot: { id: 'dot', name: 'Grandma Dot', bike: 'cruiser', frame: '#8fd6c8', frame2: '#4f9a8a', grip: '#f28bab', brow: '#cfc8d8', hip: -0.90, torso: 0.41,
    skin: '#f3cfb4', skin2: '#d9a88a', shirt: '#b592d6', shirt2: '#8d6bb0', pants: '#b592d6', pants2: '#8d6bb0', shoe: '#f4f0e6', shoe2: '#cfc8ba',
    broom: '#d8a05c', broomTie: '#4f9a8a', bristle: '#f1ece0', bristle2: '#b9ae98', tool: 'mop', lid: '#f2a6bd', lid2: '#c9688a', doily: true },
  penny: { id: 'penny', name: 'Mr. Pennington', bike: 'penny', frame: '#4a4466', frame2: '#1f1a33', grip: '#d6a24e', brow: '#e9e4f0',
    skin: '#eebd9c', skin2: '#cf9474', shirt: '#8a2f48', shirt2: '#6b2238', pants: '#8b86a4', pants2: '#676282', shoe: '#2a2446', shoe2: '#f1ece0',
    broom: '#d6a24e', broomTie: '#8a2f48', bristle: '#e98f5c', bristle2: '#b0532f', tool: 'duster', lid: '#dfe5ee', lid2: '#9aa5b8' },
  tandem: { id: 'tandem', name: 'Barb and Doug', bike: 'tandem', frame: '#f28b5c', frame2: '#b8552f', grip: '#2f2a44', brow: '#2a1c22', who: 'barb',
    skin: '#a8714c', skin2: '#82543a', shirt: '#e86a9a', shirt2: '#b8487a', pants: '#3f3a63', pants2: '#2c284a', shoe: '#f4f0e6', shoe2: '#e86a9a',
    broom: '#f2b6cc', broomTie: '#b8487a', bristle: '#ff9ebc', bristle2: '#c95a84', lid: '#7fb6d6', lid2: '#4f86a8' }
};
const DOUG = { id: 'tandem', name: 'Doug', bike: 'tandem', who: 'doug', grip: '#2f2a44', brow: '#9a93a8',
  skin: '#f0c4a0', skin2: '#cf9a78', shirt: '#4fa3d1', shirt2: '#377da6', pants: '#3f3a63', pants2: '#2c284a', shoe: '#f4f0e6', shoe2: '#4fa3d1',
  broom: '#b5d6ee', broomTie: '#377da6', bristle: '#8fd0f2', bristle2: '#4f8fb8', lid: '#7fb6d6', lid2: '#4f86a8' };
STYLE.foe = FOE.kevin; STYLE.foe2 = DOUG;
function setFoe(id) { STYLE.foe = FOE[id]; }

// Joints for someone on a bike.
// o: pedal, k (wobble 0..1), t, a (broom angle, deg), thrust, lid (0..1), lidY, bend, jolt, look
function pose(o) {
  const k = o.k || 0, t = o.t || 0;
  const rock = k * (0.10 * Math.sin(5.4 * t + (o.ph || 0)) + 0.05 * Math.sin(10.1 * t + 1));
  const J = { rock, ready: Math.max(o.ready || 0, o.lid || 0) };
  const lean = 0.16 + (o.thrust || 0) * 0.30 + rock * 0.9 - (o.jolt || 0) * 0.55 + (o.lid || 0) * 0.05;
  const bounce = Math.abs(Math.sin(o.pedal || 0)) * 0.018;
  const hipY = o.hip || -0.99, tor = o.torso || 0.50;
  J.hip = P(-0.20 + rock * 0.2 - (o.jolt || 0) * 0.05, hipY - bounce);
  J.lean = lean;
  J.neck = P(J.hip.x + tor * Math.sin(lean), J.hip.y - tor * Math.cos(lean));
  const hl = lean * 0.45 + rock * 1.4 - (o.jolt || 0) * 0.5 + (o.look || 0);
  J.headRot = hl;
  J.head = P(J.neck.x + 0.25 * Math.sin(hl) + 0.03, J.neck.y - 0.25 * Math.cos(hl));
  const cr = P(-0.03, -0.29), r = 0.16, ph = o.pedal || 0;
  const fN = P(cr.x + r * Math.cos(ph), cr.y + r * Math.sin(ph)), fF = P(cr.x - r * Math.cos(ph), cr.y - r * Math.sin(ph));
  J.crank = cr;
  const lN = ik(J.hip, P(fN.x - 0.03, fN.y - 0.07), 0.44, 0.43, -1), lF = ik(J.hip, P(fF.x - 0.03, fF.y - 0.07), 0.44, 0.43, -1);
  J.pedN = fN; J.pedF = fF;
  J.knN = lN.j; J.ftN = lN.e; J.knF = lF.j; J.ftF = lF.e;
  J.shN = P(J.neck.x - 0.02, J.neck.y + 0.08); J.shF = P(J.neck.x + 0.05, J.neck.y + 0.08);
  // the lid: hanging at the hip, carried ready (his stance, readable from across the street), or up
  const L = o.lid || 0, R = o.ready || 0, lx = o.lidX || 0.74, up = P(lx - 0.10, o.lidY == null ? -1.45 : o.lidY), rest = lerpP(P(0.26, -0.86), P(lx - 0.28, o.readyY == null ? -1.45 : o.readyY), R);
  const want = lerpP(rest, up, L);
  const aF = ik(J.shF, want, 0.31, 0.31, 1); J.elF = aF.j; J.haF = aF.e;
  const grip = P(0.20 + (o.thrust || 0) * 0.24, -1.15);
  const aN = ik(J.shN, grip, 0.29, 0.29, 1); J.elN = aN.j; J.haN = grip;
  J.broom = { x: grip.x, y: grip.y, a: -(o.a == null ? 80 : o.a) * Math.PI / 180, bend: o.bend || 0, splay: o.splay || 0, short: o.short || 0, len: o.len || 1.8 };
  J.lid = { x: mix(mix(0.24, lx - 0.20, R), lx, L), y: mix(mix(-0.80, o.readyY == null ? -1.45 : o.readyY, R), up.y, L), open: mix(1 - R * 0.52, 0.20, L), rot: (1 - L) * (1 - R) * 0.15 };
  return J;
}

function wheel(x, y, r, spin, blur, bent) {
  at(x, y, 0, () => {
    if (bent) g.scale(1, 0.86);
    g.beginPath(); g.arc(0, 0, r, 0, TAU); g.lineWidth = 0.075; g.strokeStyle = INK; g.stroke();
    g.beginPath(); g.arc(0, 0, r - 0.045, 0, TAU); g.lineWidth = 0.022; g.strokeStyle = '#c8cfdb'; g.stroke();
    g.globalAlpha *= blur ? 0.45 : 0.85; g.lineWidth = 0.011; g.strokeStyle = '#c8cfdb'; g.beginPath();
    for (let i = 0; i < 10; i++) { const a = spin + i * TAU / 10; g.moveTo(0, 0); g.lineTo(Math.cos(a) * (r - 0.05), Math.sin(a) * (r - 0.05)); }
    g.stroke(); g.globalAlpha /= blur ? 0.45 : 0.85;
    ell(0, 0, 0.035, 0.035, '#c8cfdb', 0.018);
  });
}
const BIKE = {
  tenspeed: { r: 0.335, rear: -0.50, front: 0.56 },
  bmx: { r: 0.27, rear: -0.44, front: 0.52 },
  cruiser: { r: 0.335, rear: -0.52, front: 0.58 },
  tandem: { r: 0.335, rear: -1.44, front: 0.56 },
  penny: { r: 0.24, rear: -1.20, front: 0 }
};
function bike(st, o) { // o: spin, pedal, back (draw far crank only), t
  if (st.bike === 'penny') return pennyBike(st, o);
  const B = BIKE[st.bike], r = B.r, w = st.bike === 'cruiser' ? 0.066 : 0.052;
  const rear = P(B.rear, -r), front = P(B.front, -r), bb = P(-0.03, -0.29), seat = P(-0.22, -0.86), head = P(0.36, -0.86), headLow = P(0.40, -0.70);
  const tube = (a, b, c, ww) => line([a, b], ww || w, c);
  wheel(rear.x, rear.y, r, o.spin, o.fast, o.bent); wheel(front.x, front.y, r, o.spin * 1.02 + 0.3, o.fast);
  if (st.bike === 'bmx') { // playing card in the spokes
    at(rear.x + 0.10, rear.y - 0.16, 0.5 + 0.12 * Math.sin(o.spin * 9), () => { rr(-0.04, -0.055, 0.08, 0.11, 0.012); g.fillStyle = '#f6f0e0'; g.fill(); g.lineWidth = 0.012; g.strokeStyle = INK; g.stroke(); ell(0, 0, 0.016, 0.022, '#d8485a'); });
  }
  let tubes = [[rear, bb], [rear, seat], [bb, seat], [bb, headLow], [seat, head], [head, front]];
  if (st.bike === 'cruiser') { // white walls, step-through frame, mudguards
    for (const c of [rear, front]) { g.beginPath(); g.arc(c.x, c.y, r - 0.028, 0, TAU); g.lineWidth = 0.026; g.strokeStyle = '#f6f0e0'; g.stroke(); g.beginPath(); g.arc(c.x, c.y, r + 0.055, Math.PI * 1.02, Math.PI * 1.80); g.lineWidth = 0.07; g.strokeStyle = INK; g.stroke(); g.lineWidth = 0.036; g.strokeStyle = st.frame; g.stroke(); }
    const mid = P(0.10, -0.40); tubes = [[rear, bb], [rear, seat], [bb, seat], [bb, mid], [mid, headLow], [P(-0.13, -0.60), P(0.16, -0.50)], [P(0.16, -0.50), head], [head, front]];
  }
  if (st.bike === 'tandem') { const b2 = P(-0.92, -0.29), s2 = P(-1.12, -0.86); tubes = [[rear, b2], [rear, s2], [b2, s2], [b2, bb], [bb, seat], [bb, headLow], [s2, seat], [seat, head], [b2, P(-0.18, -0.70)], [head, front]];
    line([s2, P(s2.x - 0.02, -0.95)], 0.035, INK); }
  for (const [a, b] of tubes) tube(a, b, INK, w + 0.04);
  for (const [a, b] of tubes) tube(a, b, st.frame);
  g.globalAlpha *= 0.6; line([P(seat.x + 0.03, seat.y - 0.012), P(head.x - 0.02, head.y - 0.012)], 0.012, '#fff6d8'); g.globalAlpha /= 0.6;
  // chainring
  g.beginPath(); g.arc(bb.x, bb.y, 0.085, 0, TAU); g.lineWidth = 0.05; g.strokeStyle = INK; g.stroke(); g.lineWidth = 0.022; g.strokeStyle = '#aab3c4'; g.stroke();
  if (st.bike === 'tandem') { g.beginPath(); g.arc(-0.92, -0.29, 0.085, 0, TAU); g.lineWidth = 0.05; g.strokeStyle = INK; g.stroke(); g.lineWidth = 0.022; g.strokeStyle = '#aab3c4'; g.stroke();
    blob((c) => { c.moveTo(-1.27, -0.985); c.quadraticCurveTo(-1.12, -0.96, -0.96, -0.975); c.quadraticCurveTo(-1.02, -0.92, -1.14, -0.925); c.quadraticCurveTo(-1.26, -0.91, -1.27, -0.985); }, '#3a2f55');
    line([P(-0.24, -0.92), P(-0.36, -1.04), P(-0.50, -1.03)], 0.055, INK); line([P(-0.24, -0.92), P(-0.36, -1.04), P(-0.50, -1.03)], 0.028, '#c8cfdb'); }
  // saddle and post
  line([seat, P(seat.x - 0.02, -0.95)], 0.035, INK);
  blob((c) => { c.moveTo(-0.37, -0.985); c.quadraticCurveTo(-0.22, -0.96, -0.06, -0.975); c.quadraticCurveTo(-0.12, -0.92, -0.24, -0.925); c.quadraticCurveTo(-0.36, -0.91, -0.37, -0.985); }, '#3a2f55');
  // bars
  line([head, P(0.37, -0.99)], 0.05, INK); line([head, P(0.37, -0.99)], 0.022, '#c8cfdb');
  if (st.bike === 'tenspeed') {
    line([P(0.37, -0.99), P(0.50, -0.99), P(0.55, -0.90), P(0.47, -0.82)], 0.062, INK); line([P(0.37, -0.99), P(0.50, -0.99), P(0.55, -0.90), P(0.47, -0.82)], 0.036, st.grip);
    horse(o.t || 0);
  } else {
    line([P(0.37, -0.99), P(0.32, -1.07), P(0.42, -1.08)], 0.062, INK); line([P(0.37, -0.99), P(0.32, -1.07), P(0.42, -1.08)], 0.034, st.grip);
    if (st.bike === 'bmx') crate();
    if (st.bike === 'cruiser' && !o.noBasket) basket(o);
    if (st.bike === 'tandem') { ell(0.50, -0.93, 0.055, 0.06, '#fff3cf', 0.024); ell(0.40, -1.02, 0.04, 0.035, '#d8485a', 0.018); }
  }
}
// ---------- Grandma Dot's dog. mood: 0 dozing, 1 watching your broom, 2 teeth in it
function basket(o) {
  const t = o.t || 0; if (!o.noDog) dog(0.60, -0.93, o.dog || 0, t);
  blob((c) => { c.moveTo(0.36, -0.95); c.lineTo(0.88, -0.95); c.lineTo(0.82, -0.64); c.lineTo(0.42, -0.64); c.closePath(); }, '#d8a05c');
  g.lineWidth = 0.012; g.strokeStyle = '#8f6230'; g.beginPath(); for (let i = 1; i < 8; i++) { g.moveTo(0.36 + i * 0.065, -0.94); g.lineTo(0.42 + i * 0.05, -0.65); } for (const y of [-0.87, -0.79, -0.71]) { g.moveTo(0.39, y); g.lineTo(0.85, y); } g.stroke();
  line([P(0.35, -0.95), P(0.89, -0.95)], 0.055, INK); line([P(0.35, -0.95), P(0.89, -0.95)], 0.030, '#e8b97a');
}
function dog(x, y, mood, t) {
  at(x, y, mood === 2 ? 0.10 * Math.sin(t * 26) : 0.03 * Math.sin(t * 3), () => {
    const fur = '#f0e2c4', fur2 = '#c08a52', up = mood ? -0.05 : 0;
    blob((c) => { c.moveTo(-0.15, 0.06); c.quadraticCurveTo(-0.17, -0.14, -0.04, -0.20 + up); c.lineTo(0.13, -0.16 + up); c.quadraticCurveTo(0.16, -0.02, 0.13, 0.06); c.closePath(); }, fur);
    at(0.05, -0.24 + up, mood === 2 ? -0.10 : 0, () => {
      blob((c) => { c.moveTo(-0.13, 0.02); c.bezierCurveTo(-0.20, -0.21, 0.13, -0.24, 0.135, -0.07); c.quadraticCurveTo(0.225, -0.075, 0.235, 0.005); c.quadraticCurveTo(0.22, 0.085, 0.11, 0.09); c.quadraticCurveTo(-0.09, 0.14, -0.13, 0.02); }, fur);
      blob((c) => { c.moveTo(-0.03, -0.155); c.lineTo(-0.015, -0.215); c.lineTo(0.02, -0.175); c.lineTo(0.05, -0.22); c.lineTo(0.07, -0.155); }, fur, 0.018); ell(0.045, -0.045, 0.052, 0.050, fur2);
      const er = mood ? -0.055 : 0; blob((c) => { c.moveTo(-0.11, -0.08); c.quadraticCurveTo(-0.20, -0.06 + er, -0.17, 0.05 + er * 1.4); c.quadraticCurveTo(-0.09, 0.05 + er, -0.045, -0.09); c.closePath(); }, fur2, 0.02);
      ell(0.035, -0.05, mood ? 0.026 : 0.020, mood ? 0.028 : 0.008, INK); if (mood) { ell(0.043, -0.06, 0.008, 0.008, '#fff'); line([P(-0.01, -0.105), P(0.07, -0.075)], 0.02, fur2); }
      ell(0.228, -0.018, 0.030, 0.024, INK);
      if (mood === 1) { blob((c) => { c.moveTo(0.13, 0.045); c.lineTo(0.245, 0.025); c.lineTo(0.22, 0.09); c.quadraticCurveTo(0.15, 0.11, 0.13, 0.045); }, '#5a1f33', 0.014); for (const q of [0.155, 0.19, 0.222]) line([P(q, 0.042), P(q + 0.008, 0.062)], 0.012, '#fffaf0'); }
      else if (mood === 2) { line([P(0.13, 0.03), P(0.25, 0.02)], 0.03, '#fffaf0'); line([P(0.13, 0.045), P(0.25, 0.036)], 0.012, INK); }
      else { line([P(0.13, 0.05), P(0.22, 0.035)], 0.012, INK); blob((c) => { c.moveTo(0.16, 0.045); c.quadraticCurveTo(0.165, 0.10, 0.185, 0.10); c.quadraticCurveTo(0.205, 0.09, 0.198, 0.04); }, '#f28bab', 0.012); }
    });
    blob((c) => { c.moveTo(0.03, -0.10 + up); c.lineTo(-0.05, -0.16 + up); c.lineTo(-0.05, -0.05 + up); c.closePath(); c.moveTo(0.03, -0.10 + up); c.lineTo(0.11, -0.16 + up); c.lineTo(0.11, -0.05 + up); c.closePath(); }, '#d8485a', 0.018);
  });
}
// ---------- Mr. Pennington's penny-farthing
const PF = { R: 0.95, hub: -0.95 };
function pennyBike(st, o) {
  const R = PF.R, back = P(-1.20, -0.24), hs = P(-0.04, -2.02);
  wheel(back.x, back.y, 0.24, o.spin * 3, o.fast);
  const bone = (c) => { c.beginPath(); c.moveTo(hs.x, hs.y); c.bezierCurveTo(-0.62, -2.02, -1.10, -1.30, back.x, back.y); };
  bone(g); g.lineWidth = 0.095; g.strokeStyle = INK; g.stroke(); g.lineWidth = 0.052; g.strokeStyle = st.frame; g.stroke();
  at(0, PF.hub, 0, () => { // the big one
    g.beginPath(); g.arc(0, 0, R, 0, TAU); g.lineWidth = 0.085; g.strokeStyle = INK; g.stroke(); g.beginPath(); g.arc(0, 0, R - 0.052, 0, TAU); g.lineWidth = 0.024; g.strokeStyle = '#d6a24e'; g.stroke();
    g.globalAlpha *= 0.75; g.lineWidth = 0.012; g.strokeStyle = '#c8cfdb'; g.beginPath(); for (let i = 0; i < 22; i++) { const a = o.spin * 0.45 + i * TAU / 22; g.moveTo(Math.cos(a + 0.5) * 0.05, Math.sin(a + 0.5) * 0.05); g.lineTo(Math.cos(a) * (R - 0.06), Math.sin(a) * (R - 0.06)); } g.stroke(); g.globalAlpha /= 0.75;
    ell(0, 0, 0.06, 0.06, '#d6a24e', 0.024);
  });
  line([P(0, PF.hub), hs], 0.085, INK); line([P(0, PF.hub), hs], 0.044, st.frame); g.globalAlpha *= 0.6; line([P(0.008, PF.hub - 0.1), P(hs.x + 0.012, hs.y + 0.1)], 0.011, '#cfc8ee'); g.globalAlpha /= 0.6;
  blob((c) => { c.moveTo(-0.44, -2.06); c.quadraticCurveTo(-0.26, -2.05, -0.10, -2.07); c.quadraticCurveTo(-0.16, -1.99, -0.28, -2.0); c.quadraticCurveTo(-0.42, -1.97, -0.44, -2.06); }, '#8a4a2c');
  const bar = [hs, P(0.02, -2.12), P(0.14, -2.10), P(0.20, -2.00)]; line(bar, 0.065, INK); line(bar, 0.034, st.grip);
  ell(0.10, -2.17, 0.045, 0.04, '#d6a24e', 0.02); // bell
}
// o: as pose(), plus tip (height his duster is heading for) and gap (distance to you when it lands)
function pennyPose(o) {
  const k = o.k || 0, t = o.t || 0, J = { rock: k * (0.10 * Math.sin(4.2 * t + (o.ph || 0)) + 0.05 * Math.sin(8.3 * t + 1)) };
  const lean = 0.06 + (o.thrust || 0) * 0.24 + J.rock - (o.jolt || 0) * 0.35; J.lean = lean;
  J.hip = P(-0.24, -2.10); J.neck = P(J.hip.x + 0.52 * Math.sin(lean), J.hip.y - 0.52 * Math.cos(lean)); J.headRot = lean * 0.5 + J.rock + 0.10; J.head = P(J.neck.x + 0.25 * Math.sin(J.headRot) + 0.03, J.neck.y - 0.25 * Math.cos(J.headRot));
  const cr = P(0, PF.hub), r = 0.16, ph = (o.pedal || 0) * 0.62; J.crank = cr; J.pedN = P(cr.x + r * Math.cos(ph), cr.y + r * Math.sin(ph)); J.pedF = P(cr.x - r * Math.cos(ph), cr.y - r * Math.sin(ph));
  const lN = ik(J.hip, P(J.pedN.x - 0.03, J.pedN.y - 0.07), 0.66, 0.65, -1), lF = ik(J.hip, P(J.pedF.x - 0.03, J.pedF.y - 0.07), 0.66, 0.65, -1); J.knN = lN.j; J.ftN = lN.e; J.knF = lF.j; J.ftF = lF.e;
  J.shN = P(J.neck.x - 0.02, J.neck.y + 0.08); J.shF = P(J.neck.x + 0.05, J.neck.y + 0.08);
  const grip = P(0.24 + (o.thrust || 0) * 0.12, -2.30), u = Math.max(0, Math.min(1, (80 - o.a) / 46)), e = u * u * (3 - 2 * u), dx = (o.gap || 2.8) - grip.x - 0.12, dy = 2.30 - (o.tip || 1.6), full = Math.hypot(dx, dy);
  J.broom = { x: grip.x, y: grip.y, a: mix(-1.25, Math.atan2(dy, dx), e), bend: o.bend || 0, splay: o.splay || 0, short: o.short || 0, len: mix(1.35, full, e) };
  const aN = ik(J.shN, grip, 0.30, 0.30, 1); J.elN = aN.j; J.haN = grip;
  // the lid hangs from a chain
  const L = o.lid || 0, R = o.ready || 0, ry = o.readyY == null ? -1.5 : o.readyY, sw = 0.05 * Math.sin(t * 3.1) * (1 - L);
  const hand = P(mix(0.34, 0.62, Math.max(R, L)), -2.36); const aF = ik(J.shF, hand, 0.31, 0.31, 1); J.elF = aF.j; J.haF = aF.e;
  J.lid = { x: mix(mix(0.44, 1.02, R), 1.16, L) + sw, y: mix(mix(-2.02, ry, R), o.lidY == null ? ry : o.lidY, L), open: mix(1 - R * 0.52, 0.20, L), rot: sw * 2 }; J.ready = Math.max(R, L);
  return J;
}
function shift(J, dx) { const K = { ...J }; for (const n of ['hip', 'neck', 'head', 'elN', 'haN', 'elF', 'haF', 'knN', 'ftN', 'knF', 'ftF', 'crank', 'pedN', 'pedF', 'shN', 'shF']) if (J[n]) K[n] = P(J[n].x + dx, J[n].y); K.broom = { ...J.broom, x: J.broom.x + dx }; return K; }
// a hobby horse head, zip-tied to the bars
function horse(t) {
  at(0.50, -0.98, 0.10 + 0.05 * Math.sin(t * 7), () => {
    for (let i = 0; i < 5; i++) { const s = 0.03 * Math.sin(t * 9 + i); line([P(-0.03 + i * 0.012, -0.05 - i * 0.055), P(-0.12 + s, -0.02 - i * 0.05)], 0.05, INK); line([P(-0.03 + i * 0.012, -0.05 - i * 0.055), P(-0.12 + s, -0.02 - i * 0.05)], 0.028, '#d8485a'); }
    blob((c) => { c.moveTo(-0.05, 0.02); c.quadraticCurveTo(-0.07, -0.18, 0.02, -0.29); c.lineTo(0.035, -0.36); c.lineTo(0.085, -0.30); c.quadraticCurveTo(0.17, -0.24, 0.25, -0.16); c.quadraticCurveTo(0.285, -0.10, 0.23, -0.075); c.quadraticCurveTo(0.15, -0.075, 0.10, -0.12); c.quadraticCurveTo(0.06, -0.05, 0.075, 0.03); c.closePath(); }, '#f4ead2');
    line([P(0.155, -0.225), P(0.135, -0.105)], 0.02, '#b9822c'); line([P(0.03, -0.27), P(0.10, -0.13)], 0.02, '#b9822c');
    ell(0.085, -0.225, 0.024, 0.024, '#17122b'); line([P(0.07, -0.24), P(0.10, -0.21)], 0.007, '#f4ead2'); line([P(0.07, -0.21), P(0.10, -0.24)], 0.007, '#f4ead2');
    line([P(0.225, -0.105), P(0.18, -0.10)], 0.012, INK); ell(0.238, -0.145, 0.009, 0.007, INK);
  });
}
function crate() {
  at(0.53, -0.92, 0, () => {
    for (let i = 0; i < 3; i++) at(-0.05 + i * 0.075, -0.13, -0.15 + i * 0.16, () => paper(0.075, 0.2));
    blob((c) => { c.rect(-0.12, -0.12, 0.28, 0.19); }, '#c98a4b'); line([P(-0.11, -0.055), P(0.15, -0.055)], 0.014, INK); line([P(-0.11, 0.01), P(0.15, 0.01)], 0.014, INK);
  });
}
function paper(w, h) { // a rolled newspaper, standing
  rr(-w / 2, -h / 2, w, h, w * 0.3); g.fillStyle = '#f1ece0'; g.fill(); g.lineWidth = 0.016; g.strokeStyle = INK; g.stroke();
  g.lineWidth = 0.009; g.strokeStyle = '#8e889c'; g.beginPath(); for (let i = -1; i < 3; i++) { g.moveTo(-w * 0.28, i * h * 0.16); g.lineTo(w * 0.28, i * h * 0.16); } g.stroke();
}
function crankLeg(st, J, near) {
  const f = near ? J.pedN : J.pedF, kn = near ? J.knN : J.knF, ft = near ? J.ftN : J.ftF;
  if (f) { line([J.crank, f], 0.05, INK); line([J.crank, f], 0.024, '#aab3c4'); line([P(f.x - 0.06, f.y), P(f.x + 0.07, f.y)], 0.045, INK); }
  leg(st, J.hip, kn, ft, near);
}
function leg(st, hip, kn, ft, near) {
  const c = near ? st.pants : st.pants2, sk = near ? st.skin : st.skin2;
  const an = Math.atan2(ft.y - kn.y, ft.x - kn.x);
  if (st.id === 'kevin') { // cargo shorts, bare hairy shins, tall socks
    limb(hip, kn, ft, 0.095, sk);
    const m = lerpP(kn, ft, 0.12), h = lerpP(kn, ft, 0.5);
    line([hip, lerpP(hip, kn, 0.98)], 0.215, INK); line([hip, lerpP(hip, kn, 0.98)], 0.17, c);
    g.lineWidth = 0.008; g.strokeStyle = '#6b4630'; g.beginPath();
    for (let i = 0; i < 4; i++) { const q = lerpP(m, h, i / 3), s = i % 2 ? 1 : -1; g.moveTo(q.x + Math.sin(an) * 0.045 * s, q.y - Math.cos(an) * 0.045 * s); g.lineTo(q.x + Math.sin(an) * 0.075 * s + 0.01, q.y - Math.cos(an) * 0.075 * s + 0.012); } g.stroke();
    line([lerpP(kn, ft, 0.6), ft], 0.125, INK); line([lerpP(kn, ft, 0.6), ft], 0.09, '#f4f0e6'); line([lerpP(kn, ft, 0.66), lerpP(kn, ft, 0.7)], 0.09, '#d8485a');
  } else if (st.id === 'dot') { // house dress to the knee, stockings rolled down
    limb(hip, kn, ft, 0.085, near ? '#e8c9a6' : '#c9a582');
    line([lerpP(kn, ft, 0.42), lerpP(kn, ft, 0.5)], 0.135, INK); line([lerpP(kn, ft, 0.42), lerpP(kn, ft, 0.5)], 0.10, near ? '#d9ad80' : '#b98d64');
    line([hip, lerpP(hip, kn, 1.02)], 0.285, INK); line([hip, lerpP(hip, kn, 1.02)], 0.24, c);
    if (near) for (const [q, y] of [[0.15, 0.05], [0.45, -0.05], [0.72, 0.045], [0.95, -0.02]]) flower(lerpP(hip, kn, q).x, lerpP(hip, kn, q).y + y);
  } else if (st.id === 'penny') { // striped trousers and spats
    limb(hip, kn, ft, 0.115, c); g.globalAlpha *= 0.55; line([lerpP(hip, kn, 0.08), kn, lerpP(kn, ft, 0.8)], 0.016, '#e9e4f0'); g.globalAlpha /= 0.55;
    line([lerpP(kn, ft, 0.84), ft], 0.145, INK); line([lerpP(kn, ft, 0.84), ft], 0.105, near ? '#f1ece0' : '#cfc8ba');
  } else if (st.id === 'tandem') { // matching tracksuits
    limb(hip, kn, ft, 0.135, c); line([lerpP(hip, kn, 0.1), kn, lerpP(kn, ft, 0.85)], 0.022, st.shoe2);
  } else { // pyjamas
    limb(hip, kn, ft, 0.15, c);
    g.globalAlpha *= 0.55; line([lerpP(hip, kn, 0.15), kn, lerpP(kn, ft, 0.9)], 0.018, '#eaf6ff'); g.globalAlpha /= 0.55;
    // rolled-up magazine shin guard
    if (near) { const a = lerpP(kn, ft, 0.2), b = lerpP(kn, ft, 0.78); line([a, b], 0.125, INK); line([a, b], 0.09, '#d9534f'); line([lerpP(a, b, 0.15), lerpP(a, b, 0.2)], 0.09, '#f1ece0'); line([lerpP(a, b, 0.75), lerpP(a, b, 0.8)], 0.09, '#f1ece0'); }
  }
  const sr = an - Math.PI / 2;
  at(ft.x, ft.y, clampR(sr * 0.5), () => {
    if (st.id !== 'you') { blob((x) => { x.moveTo(-0.08, 0.055); x.lineTo(-0.075, -0.03); x.quadraticCurveTo(0, -0.06, 0.04, -0.02); x.quadraticCurveTo(0.17, 0, 0.165, 0.055); x.closePath(); }, st.shoe); line([P(-0.07, 0.05), P(0.155, 0.05)], 0.022, st.shoe2); }
    else { blob((x) => { x.moveTo(-0.09, 0.055); x.quadraticCurveTo(-0.11, -0.05, 0, -0.05); x.quadraticCurveTo(0.17, -0.06, 0.18, 0.055); x.closePath(); }, st.shoe); // bunny slipper
      for (const e of [0.03, 0.075]) { blob((x) => { x.moveTo(e, -0.04); x.quadraticCurveTo(e - 0.09, -0.15, e - 0.03, -0.17); x.quadraticCurveTo(e + 0.03, -0.13, e + 0.02, -0.04); }, st.shoe, 0.016); }
      ell(0.125, -0.012, 0.012, 0.012, INK); ell(0.175, 0.018, 0.013, 0.01, '#d8485a'); }
  });
}
function flower(x, y) { for (let i = 0; i < 5; i++) { const a = i * TAU / 5; ell(x + Math.cos(a) * 0.018, y + Math.sin(a) * 0.018, 0.014, 0.014, '#fff2c9'); } ell(x, y, 0.011, 0.011, '#f28b5c'); }
const clampR = (a) => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };

function torso(st, J, t) {
  at(J.hip.x, J.hip.y, J.lean, () => {
    blob((c) => { c.moveTo(-0.15, 0.09); c.quadraticCurveTo(-0.20, -0.22, -0.15, -0.46); c.quadraticCurveTo(-0.02, -0.56, 0.12, -0.46); c.quadraticCurveTo(0.21, -0.24, 0.16, 0.09); c.closePath(); }, st.shirt);
    if (st.id === 'dot') { // crocheted doily armor over the house dress
      for (const [x, y] of [[-0.09, -0.12], [0.06, -0.06], [-0.05, 0.02], [0.10, -0.20]]) flower(x, y);
      blob((c) => { for (let i = 0; i <= 14; i++) { const a = Math.PI * i / 14, r = i % 2 ? 0.185 : 0.16; c.lineTo(0.0 + Math.cos(a) * r, -0.40 + Math.sin(a) * r * 0.95); } c.closePath(); }, '#fbf6ea', 0.018); for (let i = 1; i < 6; i++) ell(Math.cos(Math.PI * i / 6) * 0.105, -0.375 + Math.sin(Math.PI * i / 6) * 0.10, 0.013, 0.013, '#b592d6');
    } else if (st.id === 'penny') { // waistcoat, watch chain, bow tie
      blob((c) => { c.moveTo(0.02, -0.47); c.lineTo(0.13, -0.45); c.lineTo(0.17, -0.26); c.closePath(); }, '#f6f0e0', 0.016); for (const y of [-0.22, -0.12, -0.02]) ell(0.13, y, 0.014, 0.014, '#ffd75e');
      g.beginPath(); g.moveTo(-0.02, -0.12); g.quadraticCurveTo(0.05, -0.03, 0.125, -0.12); g.lineWidth = 0.014; g.strokeStyle = '#ffd75e'; g.stroke();
      blob((c) => { c.moveTo(0.075, -0.47); c.lineTo(0.0, -0.52); c.lineTo(0.0, -0.42); c.closePath(); c.moveTo(0.075, -0.47); c.lineTo(0.15, -0.52); c.lineTo(0.15, -0.42); c.closePath(); }, '#2a2446', 0.014);
    } else if (st.id === 'tandem') { // zip and fanny pack
      line([P(0.10, -0.46), P(0.15, 0.04)], 0.02, '#fff6d8'); line([P(-0.16, -0.30), P(0.18, -0.30)], 0.030, st.shirt2); blob((c) => { c.moveTo(-0.02, -0.06); c.lineTo(0.17, -0.06); c.quadraticCurveTo(0.20, 0.06, 0.08, 0.07); c.quadraticCurveTo(-0.03, 0.06, -0.02, -0.06); }, '#ffd75e', 0.02);
    } else if (st.id === 'you') {
      g.globalAlpha *= 0.55; for (const x of [-0.11, -0.04]) line([P(x, 0.04), P(x * 0.95 - 0.005, -0.44)], 0.018, '#eaf6ff'); g.globalAlpha /= 0.55;
      // baking sheet breastplate and a belt
      blob((c) => { c.moveTo(0.02, -0.45); c.quadraticCurveTo(0.17, -0.46, 0.20, -0.36); c.lineTo(0.215, -0.10); c.quadraticCurveTo(0.20, -0.03, 0.05, -0.04); c.closePath(); }, '#aeb8c6'); line([P(0.06, -0.40), P(0.165, -0.37), P(0.18, -0.12), P(0.085, -0.09)], 0.012, '#e4ebf2');
      line([P(-0.17, -0.20), P(0.21, -0.20)], 0.05, INK); line([P(-0.165, -0.20), P(0.205, -0.20)], 0.026, '#8a5a34');
    } else {
      line([P(-0.13, -0.43), P(0.17, -0.02)], 0.07, INK); line([P(-0.13, -0.43), P(0.17, -0.02)], 0.042, '#e8d9a8'); // satchel strap
      blob((c) => { c.moveTo(0.0, -0.50); c.lineTo(0.10, -0.47); c.lineTo(0.05, -0.40); c.closePath(); }, '#cfe3b4', 0.014);
    }
  });
}
function satchel(J) {
  at(J.hip.x - 0.17, J.hip.y - 0.02, J.lean * 0.6 - 0.1, () => {
    for (let i = 0; i < 3; i++) at(-0.09 + i * 0.08, -0.15, -0.2 + i * 0.12, () => paper(0.07, 0.18));
    blob((c) => { c.moveTo(-0.16, -0.12); c.lineTo(0.13, -0.12); c.lineTo(0.11, 0.14); c.quadraticCurveTo(-0.02, 0.18, -0.14, 0.14); c.closePath(); }, '#e8d9a8'); line([P(-0.09, 0.0), P(0.06, 0.0)], 0.018, '#8e7a4a'); line([P(-0.09, 0.05), P(0.03, 0.05)], 0.018, '#8e7a4a');
  });
}
function cape(J, t, v) { // checked tablecloth
  const n = J.neck, e = [];
  for (let i = 0; i <= 6; i++) { const u = i / 6; e.push(P(n.x - 0.06 - u * (0.35 + 0.55 * v), n.y + 0.05 + u * (0.72 - 0.42 * v) + Math.sin(t * 9 - u * 5) * 0.055 * u * (0.4 + v))); }
  const lo = e.map((p, i) => P(p.x + 0.04 + i * 0.028, p.y + 0.12 + i * 0.055));
  for (const q of e) if (q.y > -0.10) { q.x -= (q.y + 0.10) * 0.7; q.y = -0.10; } for (const q of lo) if (q.y > -0.02) { q.x -= (q.y + 0.02) * 0.7; q.y = -0.02; } // lies on the road
  const path = (c) => { c.moveTo(e[0].x, e[0].y); for (const p of e) c.lineTo(p.x, p.y); for (let i = 6; i >= 0; i--) c.lineTo(lo[i].x, lo[i].y); c.closePath(); };
  blob(path, '#d8485a', 0.03);
  g.save(); g.beginPath(); path(g); g.clip(); g.fillStyle = '#f7e9df';
  for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) if ((i + j) % 2) { const a = lerpP(e[i], lo[i], j / 3), b = lerpP(e[i + 1], lo[i + 1], j / 3), c = lerpP(e[i + 1], lo[i + 1], (j + 1) / 3), d = lerpP(e[i], lo[i], (j + 1) / 3); g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.lineTo(c.x, c.y); g.lineTo(d.x, d.y); g.fill(); }
  g.restore();
}
// face: focus, smug, ouch, dizzy, happy, scared
function head(st, J, face, t) {
  at(J.head.x, J.head.y, J.headRot, () => {
    const you = st.id === 'you';
    line([P(0, 0.12), P(-0.02, 0.25)], 0.14, INK); line([P(0, 0.12), P(-0.02, 0.25)], 0.10, st.skin2);
    blob((c) => { c.moveTo(-0.17, -0.04); c.bezierCurveTo(-0.19, -0.26, 0.17, -0.27, 0.18, -0.05); c.bezierCurveTo(0.19, 0.10, 0.14, 0.20, 0.03, 0.20); c.bezierCurveTo(-0.10, 0.20, -0.16, 0.10, -0.17, -0.04); }, st.skin, 0.028);
    if (st.id === 'kevin') { g.save(); g.globalAlpha *= 0.28; blob((c) => { c.moveTo(-0.10, 0.10); c.quadraticCurveTo(0.03, 0.07, 0.165, 0.08); c.quadraticCurveTo(0.13, 0.19, 0.03, 0.188); c.quadraticCurveTo(-0.06, 0.18, -0.10, 0.10); }, '#4b3a4a', 0); g.restore(); }
    hairBack(st, t);
    if (st.id === 'kevin') blob((c) => { c.moveTo(-0.06, -0.06); c.quadraticCurveTo(-0.08, 0.03, -0.12, 0.05); c.quadraticCurveTo(-0.10, 0.16, -0.17, 0.27); c.quadraticCurveTo(-0.24, 0.27, -0.29, 0.22); c.quadraticCurveTo(-0.20, 0.10, -0.205, -0.08); c.closePath(); }, '#d9733a', 0.022);
    ell(-0.13, 0.03, 0.035, 0.05, st.skin2, 0.02); // ear
    // eyes
    const ex = 0.055, ey = -0.015;
    if (face === 'dizzy') { for (const x of [ex - 0.045, ex + 0.065]) { g.beginPath(); for (let i = 0; i < 22; i++) { const a = i * 0.62 + t * 8, r = i * 0.0021; g.lineTo(x + Math.cos(a) * r, ey + Math.sin(a) * r); } g.lineWidth = 0.012; g.strokeStyle = INK; g.stroke(); } }
    else if (face === 'ouch') { for (const x of [ex - 0.045, ex + 0.065]) { line([P(x - 0.03, ey - 0.025), P(x + 0.022, ey), P(x - 0.03, ey + 0.025)], 0.016, INK); } }
    else {
      const big = face === 'scared' ? 1.35 : 1;
      for (const x of [ex - 0.045, ex + 0.065]) { ell(x, ey, 0.036 * big, 0.044 * big, '#fffaf0', 0.013); ell(x + 0.012, ey + (face === 'smug' ? 0.008 : 0), 0.015, 0.018, INK); }
      if (face === 'smug') { g.fillStyle = st.skin; g.fillRect(ex - 0.09, ey - 0.055, 0.20, 0.045); line([P(ex - 0.083, ey - 0.012), P(ex + 0.105, ey - 0.012)], 0.014, INK); }
    }
    const br = face === 'focus' || face === 'yell' ? 0.028 : face === 'scared' || face === 'happy' ? -0.022 : face === 'smug' ? -0.006 : 0.02;
    line([P(ex - 0.09, ey - 0.075 - br * 0.3), P(ex - 0.01, ey - 0.075 + br)], 0.026, st.brow); line([P(ex + 0.035, ey - 0.075 + br), P(ex + 0.11, ey - 0.075 - br * 0.3)], 0.026, st.brow);
    // nose
    blob((c) => { c.moveTo(0.10, 0.0); c.quadraticCurveTo(0.22, 0.025, 0.20, 0.06); c.quadraticCurveTo(0.17, 0.09, 0.10, 0.065); }, st.nose || st.skin, 0.02);
    // mouth
    const mx = 0.07, my = 0.125;
    if (face === 'yell') { const o = 0.028 + 0.022 * Math.abs(Math.sin(t * 13 + (st.who === 'doug' ? 2 : 0))); ell(mx + 0.012, my + 0.01, 0.045, o, '#5a1f33', 0.016); line([P(mx - 0.015, my - o * 0.45), P(mx + 0.04, my - o * 0.45)], 0.013, '#fffaf0'); }
    else if (face === 'ouch' || face === 'scared') { ell(mx + 0.01, my + 0.005, 0.04, face === 'ouch' ? 0.045 : 0.03, '#5a1f33', 0.016); line([P(mx - 0.015, my - 0.022), P(mx + 0.035, my - 0.022)], 0.014, '#fffaf0'); }
    else if (face === 'happy') blob((c) => { c.moveTo(mx - 0.06, my - 0.02); c.quadraticCurveTo(mx + 0.01, my, mx + 0.075, my - 0.025); c.quadraticCurveTo(mx + 0.02, my + 0.07, mx - 0.06, my - 0.02); }, '#fffaf0', 0.016);
    else if (face === 'smug') { g.beginPath(); g.moveTo(mx - 0.05, my + 0.012); g.quadraticCurveTo(mx + 0.03, my + 0.03, mx + 0.075, my - 0.02); g.lineWidth = 0.018; g.strokeStyle = INK; g.stroke(); }
    else if (face === 'dizzy') { g.beginPath(); g.moveTo(mx - 0.05, my); for (let i = 1; i < 7; i++) g.lineTo(mx - 0.05 + i * 0.02, my + (i % 2 ? 0.014 : -0.008)); g.lineWidth = 0.016; g.strokeStyle = INK; g.stroke(); }
    else line([P(mx - 0.035, my + 0.004), P(mx + 0.055, my)], 0.018, INK);
    if (st.id === 'kevin') for (const [x, y] of [[-0.02, 0.05], [0.015, 0.068], [-0.045, 0.075], [0.05, 0.05]]) ell(x, y, 0.008, 0.008, '#c06a3e');
    // hats
    if (st.id !== 'you' && st.id !== 'kevin') { topper(st, face, t); return; }
    if (you) {
      const s = 0.10 * Math.sin(t * 8); // toilet brush plume
      at(-0.03, -0.245, -0.28 + s, () => { line([P(0, 0.02), P(0, -0.10)], 0.05, INK); line([P(0, 0.02), P(0, -0.10)], 0.024, '#fff');
        for (let i = 0; i < 9; i++) { const a = -Math.PI * (0.02 + 0.96 * i / 8); line([P(0, -0.15), P(Math.cos(a) * 0.105, -0.15 + Math.sin(a) * 0.115)], 0.052, INK); }
        for (let i = 0; i < 9; i++) { const a = -Math.PI * (0.02 + 0.96 * i / 8); line([P(0, -0.15), P(Math.cos(a) * 0.105, -0.15 + Math.sin(a) * 0.115)], 0.028, i % 2 ? '#f4f8ff' : '#cfd9ea'); } });
      blob((c) => { c.moveTo(-0.205, -0.055); c.bezierCurveTo(-0.215, -0.32, 0.215, -0.33, 0.215, -0.075); c.quadraticCurveTo(0, -0.035, -0.205, -0.055); }, '#9fd0c4', 0.028);
      g.fillStyle = '#4f8a80'; for (let r = 0; r < 3; r++) for (let i = 0; i < 6 - r; i++) { g.beginPath(); g.ellipse(-0.135 + r * 0.028 + i * 0.056, -0.10 - r * 0.052, 0.012, 0.014, 0, 0, TAU); g.fill(); }
      line([P(-0.22, -0.058), P(0.235, -0.076)], 0.052, INK); line([P(-0.215, -0.058), P(0.23, -0.076)], 0.026, '#c9efe4');
      line([P(-0.15, -0.04), P(-0.07, 0.15), P(0.0, 0.205)], 0.014, '#5a3b2a');
    } else {
      blob((c) => { c.moveTo(-0.15, -0.12); c.lineTo(0.015, -0.36); c.lineTo(0.17, -0.12); c.closePath(); }, '#f1ece0', 0.026);
      line([P(0.015, -0.34), P(0.03, -0.16)], 0.010, '#8e889c');
      blob((c) => { c.moveTo(-0.29, -0.215); c.lineTo(-0.19, -0.045); c.quadraticCurveTo(0.01, -0.02, 0.21, -0.065); c.lineTo(0.30, -0.24); c.quadraticCurveTo(0.01, -0.13, -0.29, -0.215); c.closePath(); }, '#fbf7ec', 0.028);
      line([P(-0.15, -0.105), P(-0.03, -0.095)], 0.030, INK); line([P(0.02, -0.095), P(0.16, -0.108)], 0.030, INK);
      g.lineWidth = 0.010; g.strokeStyle = '#8e889c'; g.beginPath(); for (const y of [-0.062, -0.145]) { g.moveTo(-0.15, y); g.quadraticCurveTo(0.01, y + 0.018, 0.17, y - 0.008); } g.stroke();
    }
  });
}
function hairBack(st, t) {
  if (st.id === 'dot') { for (const [x, y, r] of [[-0.19, -0.02, 0.075], [-0.20, 0.08, 0.065], [-0.15, 0.15, 0.06], [-0.13, -0.10, 0.08]]) ell(x, y, r, r, '#f4f1f8', 0.02); }
  else if (st.who === 'barb') { for (const [x, y, r] of [[-0.20, -0.02, 0.085], [-0.23, 0.09, 0.08], [-0.19, 0.19, 0.075], [-0.12, 0.12, 0.07]]) ell(x, y, r, r, '#2f1f2b', 0.02); }
}
// faces and headgear for everyone who isn't Kevin
function topper(st, face, t) {
  if (st.id === 'dot') {
    ell(0.0, 0.075, 0.035, 0.022, '#f0a0a0'); ell(0.135, 0.085, 0.022, 0.018, '#f0a0a0');
    for (const x of [0.01, 0.125]) { ell(x, -0.01, 0.058, 0.058, 'rgba(210,235,255,.28)', 0.016); } line([P(0.066, -0.015), P(0.072, -0.015)], 0.016, INK); line([P(-0.05, -0.015), P(-0.14, -0.005)], 0.014, INK);
    for (const [x, y] of [[-0.10, -0.115], [-0.02, -0.135], [0.07, -0.135], [0.145, -0.115]]) ell(x, y, 0.048, 0.042, '#f4f1f8', 0.016);
    // tea cozy helmet, spout and all
    blob((c) => { c.moveTo(0.17, -0.20); c.quadraticCurveTo(0.27, -0.21, 0.30, -0.32); c.lineTo(0.355, -0.30); c.quadraticCurveTo(0.33, -0.15, 0.19, -0.13); c.closePath(); }, '#5fc0b4', 0.024);
    g.beginPath(); g.moveTo(-0.19, -0.27); g.bezierCurveTo(-0.34, -0.30, -0.33, -0.11, -0.19, -0.145); g.lineWidth = 0.062; g.strokeStyle = INK; g.stroke(); g.lineWidth = 0.028; g.strokeStyle = '#5fc0b4'; g.stroke();
    const cozy = (c) => { c.moveTo(-0.205, -0.115); c.bezierCurveTo(-0.24, -0.38, 0.24, -0.39, 0.205, -0.135); c.quadraticCurveTo(0, -0.18, -0.205, -0.115); };
    blob(cozy, '#e86a6a', 0.028); g.save(); g.beginPath(); cozy(g); g.clip(); g.fillStyle = '#fbe7b0'; for (let i = 0; i < 7; i++) g.fillRect(-0.22 + i * 0.065, -0.262, 0.034, 0.034); g.fillStyle = '#5fc0b4'; g.fillRect(-0.25, -0.215, 0.5, 0.022); g.restore();
    ell(0.0, -0.345, 0.06, 0.055, '#fbe7b0', 0.022); for (let i = 0; i < 6; i++) { const a = i * TAU / 6; line([P(0, -0.345), P(Math.cos(a) * 0.045, -0.345 + Math.sin(a) * 0.04)], 0.010, '#d9b65a'); }
  } else if (st.id === 'penny') {
    // whiskers, a magnifying glass for a monocle, and an actual stovepipe
    blob((c) => { c.moveTo(-0.13, 0.0); c.quadraticCurveTo(-0.12, 0.12, -0.06, 0.15); c.quadraticCurveTo(-0.04, 0.08, -0.07, -0.02); c.closePath(); }, '#f1edf7', 0.018);
    const tw = 0.02 * Math.sin(t * 5); blob((c) => { c.moveTo(0.10, 0.075); c.quadraticCurveTo(0.02, 0.07, -0.03, 0.12); c.quadraticCurveTo(-0.09, 0.15, -0.10, 0.075 + tw); c.quadraticCurveTo(-0.06, 0.09, -0.01, 0.055); c.quadraticCurveTo(0.05, 0.03, 0.105, 0.06); c.quadraticCurveTo(0.16, 0.03, 0.21, 0.055); c.quadraticCurveTo(0.26, 0.08, 0.29, 0.04 - tw); c.quadraticCurveTo(0.29, 0.13, 0.22, 0.12); c.quadraticCurveTo(0.17, 0.085, 0.10, 0.075); }, '#f1edf7', 0.018);
    g.beginPath(); g.arc(0.125, -0.012, 0.066, 0, TAU); g.lineWidth = 0.034; g.strokeStyle = INK; g.stroke(); g.lineWidth = 0.016; g.strokeStyle = '#ffd75e'; g.stroke(); line([P(0.17, 0.035), P(0.23, 0.11)], 0.034, INK); line([P(0.17, 0.035), P(0.23, 0.11)], 0.016, '#ffd75e');
    blob((c) => { c.moveTo(-0.135, -0.11); c.lineTo(-0.115, -0.50); c.lineTo(0.12, -0.50); c.lineTo(0.14, -0.115); c.closePath(); }, '#7d869c', 0.028); g.fillStyle = '#a3adc2'; g.fillRect(-0.075, -0.485, 0.04, 0.35); for (const y of [-0.40, -0.23]) { line([P(-0.12, y), P(0.125, y)], 0.045, INK); line([P(-0.115, y), P(0.12, y)], 0.020, '#c3cbdb'); } ell(0.0, -0.50, 0.118, 0.030, '#2a2446', 0.022);
    const ga = g.globalAlpha; for (let i = 0; i < 3; i++) { const u = (t * 0.5 + i / 3) % 1; g.globalAlpha = ga * 0.45 * (1 - u); ell(-0.05 - u * 0.25, -0.54 - u * 0.28, 0.03 + u * 0.06, 0.028 + u * 0.05, '#cfc8ee'); } g.globalAlpha = ga;
    blob((c) => { c.moveTo(-0.24, -0.095); c.quadraticCurveTo(0, -0.175, 0.25, -0.105); c.quadraticCurveTo(0, -0.045, -0.24, -0.095); }, '#8f98ad', 0.024);
  } else { // the only two people on this street in real helmets
    const doug = st.who === 'doug', c1 = doug ? '#4fa3d1' : '#e86a9a', c2 = doug ? '#bfe3f5' : '#ffd0e0';
    if (doug) blob((c) => { c.moveTo(-0.13, 0.03); c.quadraticCurveTo(-0.08, 0.09, 0.0, 0.085); c.quadraticCurveTo(0.09, 0.055, 0.165, 0.09); c.quadraticCurveTo(0.15, 0.24, 0.05, 0.27); c.quadraticCurveTo(-0.09, 0.25, -0.13, 0.03); }, '#a8a1b8', 0.022);
    if (doug) ell(0.082, 0.135, 0.035, face === 'yell' ? 0.024 + 0.016 * Math.abs(Math.sin(t * 13 + 2)) : 0.010, '#5a1f33', 0.012);
    if (!doug) { for (const [x, y] of [[-0.11, -0.09], [-0.03, -0.115], [0.06, -0.115]]) ell(x, y, 0.05, 0.04, '#2f1f2b', 0.014); ell(-0.125, 0.095, 0.026, 0.026, '#ffd75e', 0.014); }
    blob((c) => { c.moveTo(-0.215, -0.085); c.bezierCurveTo(-0.24, -0.33, 0.20, -0.36, 0.245, -0.11); c.quadraticCurveTo(0.02, -0.15, -0.215, -0.085); }, c1, 0.028);
    for (const [a, b] of [[-0.15, -0.06], [-0.03, 0.05], [0.08, 0.15]]) { g.beginPath(); g.moveTo(a, -0.125); g.quadraticCurveTo((a + b) / 2 - 0.02, -0.26, b + 0.01, -0.235); g.lineWidth = 0.03; g.strokeStyle = c2; g.stroke(); }
    line([P(-0.10, -0.09), P(-0.045, 0.12), P(0.02, 0.195)], 0.014, INK); ell(0.225, -0.155, 0.045, 0.04, '#fff3cf', 0.022); // headlamp
  }
}
function arm(st, sh, el, ha, near) {
  if (st.id === 'dot' || st.id === 'penny' || st.id === 'tandem') {
    const c = near ? st.shirt : st.shirt2, sleeve = st.id === 'penny' ? (near ? '#f6f0e0' : '#cfc8ba') : c, glove = { dot: '#6fae6a', penny: '#f6f0e0', tandem: st.skin }[st.id];
    limb(sh, el, ha, st.id === 'dot' ? 0.105 : 0.12, sleeve);
    if (st.id === 'tandem') line([sh, el, lerpP(el, ha, 0.8)], 0.022, '#fff6d8');
    if (st.id === 'dot') { line([lerpP(el, ha, 0.55), lerpP(el, ha, 0.72)], 0.165, INK); line([lerpP(el, ha, 0.55), lerpP(el, ha, 0.72)], 0.125, '#fbf6ea'); }
    ell(ha.x, ha.y, 0.066, 0.063, glove, 0.024); return;
  }
  limb(sh, el, ha, 0.10, near ? st.skin : st.skin2);
  const c = near ? st.shirt : st.shirt2;
  line([sh, lerpP(sh, el, 0.85)], 0.185, INK); line([sh, lerpP(sh, el, 0.85)], 0.14, c);
  if (st.id === 'you') { ell(ha.x, ha.y, 0.085, 0.08, near ? '#e8745a' : '#c05a48', 0.026); line([lerpP(el, ha, 0.62), lerpP(el, ha, 0.72)], 0.13, INK); line([lerpP(el, ha, 0.62), lerpP(el, ha, 0.72)], 0.09, '#f7e9df'); } // oven mitt
  else { // newspaper forearm guard
    const a = lerpP(el, ha, 0.12), b = lerpP(el, ha, 0.74); line([a, b], 0.145, INK); line([a, b], 0.105, near ? '#f1ece0' : '#cfc8ba'); line([lerpP(a, b, 0.3), lerpP(a, b, 0.33)], 0.105, '#8e889c'); line([lerpP(a, b, 0.6), lerpP(a, b, 0.63)], 0.105, '#8e889c');
    ell(ha.x, ha.y, 0.065, 0.062, near ? st.skin : st.skin2, 0.024);
  }
}
// broom: held at x,y; a is the canvas angle; bend bows the handle; splay spreads the bristles
function broom(st, b) {
  at(b.x, b.y, b.a, () => {
    const L = (b.len || 1.8) - (b.short || 0), by = b.bend || 0, back = -0.42 - (b.short || 0), neck = L - 0.34;
    const curve = (c) => { c.beginPath(); c.moveTo(back, 0); c.quadraticCurveTo(neck * 0.55, -by * 1.3, neck, by * 0.2); };
    curve(g); g.lineWidth = 0.085; g.strokeStyle = INK; g.stroke(); curve(g); g.lineWidth = 0.046; g.strokeStyle = st.broom; g.stroke();
    g.globalAlpha *= 0.55; g.save(); g.translate(0, -0.012); curve(g); g.lineWidth = 0.01; g.strokeStyle = '#fff6d8'; g.stroke(); g.restore(); g.globalAlpha /= 0.55;
    at(neck, by * 0.2, by * 0.5, () => {
      const s = 0.13 + (b.splay || 0) * 0.17, e = 0.35 - (b.splay || 0) * 0.10;
      if (st.tool === 'mop') { // strings that hang and slosh
        const cs = Math.cos(b.a), sn = Math.sin(b.a), tt = b.t || 0; for (const [w, q] of [[0.052, INK], [0.030, st.bristle]]) for (let i = 0; i < 8; i++) { const o = -0.07 + i * 0.02, l = 0.30 + 0.04 * Math.sin(i * 2.3), sag = 0.16 + 0.03 * Math.sin(tt * 9 + i) + (b.splay || 0) * 0.10 * Math.sin(i * 1.7), fx = l + (b.splay || 0) * 0.08; g.beginPath(); g.moveTo(0.05, o); g.quadraticCurveTo(fx * 0.7, o * 1.6, fx * 0.9 + sn * sag * 0.6, o * 1.9 + cs * sag); g.lineWidth = w; g.strokeStyle = i % 3 === 1 && w < 0.05 ? st.bristle2 : q; g.stroke(); }
        line([P(0.02, -0.095), P(0.02, 0.095)], 0.085, INK); line([P(0.02, -0.09), P(0.02, 0.09)], 0.055, st.broomTie); return; }
      if (st.tool === 'duster') { // a round cobweb brush on an extending pole
        const R = 0.17 + (b.splay || 0) * 0.07; line([P(-0.62, 0), P(-0.50, 0)], 0.075, INK); line([P(-0.62, 0), P(-0.50, 0)], 0.050, '#ffd75e');
        for (const [w, q] of [[0.055, INK], [0.030, st.bristle]]) for (let i = 0; i < 16; i++) { const a = i * TAU / 16, r = R * (i % 2 ? 1 : 0.88); line([P(0.17, 0), P(0.17 + Math.cos(a) * r, Math.sin(a) * r)], w, i % 2 && w < 0.05 ? st.bristle2 : q); } ell(0.17, 0, 0.05, 0.05, st.broomTie, 0.02); return; }
      blob((c) => { c.moveTo(-0.03, -0.055); c.quadraticCurveTo(0.10, -0.09, e, -s); for (let i = 1; i < 8; i++) c.lineTo(e + (i % 2 ? 0.03 : -0.015), -s + 2 * s * i / 8); c.lineTo(e, s); c.quadraticCurveTo(0.10, 0.09, -0.03, 0.055); c.closePath(); }, st.bristle, 0.028);
      g.lineWidth = 0.012; g.strokeStyle = st.bristle2; g.beginPath(); for (let i = 1; i < 8; i++) { g.moveTo(0.06, -0.06 + 0.12 * i / 8); g.lineTo(e - 0.02, -s + 2 * s * i / 8); } g.stroke();
      line([P(0.035, -0.07), P(0.035, 0.07)], 0.05, INK); line([P(0.035, -0.066), P(0.035, 0.066)], 0.028, st.broomTie);
    });
  });
}
// open 1 = face on, 0.2 = edge on
function lid(st, l) {
  at(l.x, l.y, l.rot || 0, () => {
    const r = 0.40, o = Math.max(0.12, l.open), kx = o, edge = 0.05 * (1 - o);
    if (edge > 0.01) ell(-edge, 0, r * kx, r, st.lid2, 0.03);
    ell(edge * 0.5, 0, r * kx, r, st.lid, 0.03);
    g.lineWidth = 0.016; g.strokeStyle = st.lid2;
    for (const q of [0.78, 0.5]) { g.beginPath(); g.ellipse(edge, 0, r * kx * q, r * q, 0, 0, TAU); g.stroke(); }
    g.lineWidth = 0.018; g.strokeStyle = '#ffffff99'; g.beginPath(); g.ellipse(edge, 0, r * kx * 0.88, r * 0.88, 0, Math.PI * 1.05, Math.PI * 1.45); g.stroke();
    g.beginPath(); g.ellipse(edge + 0.055 * (1 - o), 0, 0.05 * kx + 0.05 * (1 - o), 0.10, 0, 0, TAU); g.lineWidth = 0.06; g.strokeStyle = INK; g.stroke(); g.lineWidth = 0.028; g.strokeStyle = st.lid2; g.stroke();
    if (st.doily) for (let i = 0; i < 12; i++) { const a = i * TAU / 12; ell(edge + Math.cos(a) * r * 0.64 * kx, Math.sin(a) * r * 0.64, 0.030 * kx + 0.004, 0.030, '#fff2f6'); }
    if (l.dents) { g.lineWidth = 0.014; g.strokeStyle = st.lid2; for (let i = 0; i < Math.min(5, l.dents); i++) { const a = i * 2.4 + 0.5; g.beginPath(); g.arc(Math.cos(a) * r * 0.62 * kx, Math.sin(a) * r * 0.62, 0.05, a, a + 2.2); g.stroke(); } }
  });
}
// whole mounted rider; the caller has already set the transform (mirror for the other side)
function mounted(who, J, o) {
  const st = STYLE[who], front = Math.max(o.lid, J.ready || 0) >= 0.5;
  g.save(); if (st.id === 'penny') { g.rotate(J.rock * 0.45); pennyMounted(st, J, o); g.restore(); return; }
  g.rotate(J.rock * 0.6);
  if (o.J2) { // the back seat of the tandem
    const K = o.J2, D = STYLE.foe2; crankLeg(D, K, false); if (!o.noBroom2) broom(D, { ...K.broom, t: o.t }); arm(D, K.shF, K.elF, K.haF, false);
  }
  if (who === 'you') cape(J, o.t, 0.75);
  crankLeg(st, J, false);
  if (!front) lid(st, { ...J.lid, dents: o.dents });
  if (st.id === 'kevin') satchel(J);
  if (!front) arm(st, J.shF, J.elF, J.haF, false);
  bike(st, { spin: o.spin, t: o.t, fast: true, dog: o.dog });
  if (o.J2) { const K = o.J2, D = STYLE.foe2; torso(D, K, o.t); crankLeg(D, K, true); head(D, K, o.face2 || 'focus', o.t); arm(D, K.shN, K.elN, K.haN, true); }
  torso(st, J, o.t);
  crankLeg(st, J, true);
  head(st, J, o.face, o.t);
  if (front) { arm(st, J.shF, J.elF, J.haF, false); lid(st, { ...J.lid, dents: o.dents }); }
  if (!o.noBroom) broom(st, { ...J.broom, t: o.t });
  arm(st, J.shN, J.elN, J.haN, true);
  g.restore();
}
function pennyMounted(st, J, o) {
  crankLeg(st, J, false); arm(st, J.shF, J.elF, J.haF, false);
  bike(st, { spin: o.spin, t: o.t, fast: true }); torso(st, J, o.t); crankLeg(st, J, true); head(st, J, o.face, o.t);
  const h = J.haF, l = J.lid, n = 11; line([h, P(l.x, l.y - 0.36)], 0.030, INK); for (let i = 0; i <= n; i++) { const q = lerpP(h, P(l.x, l.y - 0.36), i / n); ell(q.x, q.y, 0.026, 0.036, i % 2 ? '#c3cbdb' : '#8f98ad', 0.014); }
  lid(st, { ...l, dents: o.dents });
  if (!o.noBroom) broom(st, { ...J.broom, t: o.t }); arm(st, J.shN, J.elN, J.haN, true);
}
// off the bike: J holds the ragdoll joints
function loose(who, J, o) {
  const st = STYLE[who];
  if (who === 'you') cape(J, o.t, o.air ? 0.8 : 0.0);
  arm(st, J.shF, J.elF, J.haF, false); leg(st, J.hip, J.knF, J.ftF, false);
  if (st.id === 'kevin') satchel(J);
  torso(st, J, o.t); leg(st, J.hip, J.knN, J.ftN, true); head(st, J, o.face, o.t); arm(st, J.shN, J.elN, J.haN, true);
}
// Grandma Dot does not fall. She comes down when she is ready.
function umbrella(x, y, open) {
  at(x, y, 0.06, () => { line([P(0, 0.06), P(0, -0.86)], 0.045, INK); line([P(0, 0.06), P(0, -0.86)], 0.022, '#d8a05c'); g.beginPath(); g.arc(0.045, 0.06, 0.045, 0, Math.PI); g.lineWidth = 0.045; g.strokeStyle = INK; g.stroke(); g.lineWidth = 0.022; g.strokeStyle = '#d8a05c'; g.stroke();
    const w = 0.12 + 0.62 * open, top = -0.92 - 0.30 * open, lo = -0.92 + 0.10 * open + (1 - open) * 0.45;
    blob((c) => { c.moveTo(-w, lo); c.bezierCurveTo(-w * 0.9, top, w * 0.9, top, w, lo); for (let i = 1; i <= 4; i++) { const a = w - (2 * w) * (i - 0.5) / 4, b = w - 2 * w * i / 4; c.quadraticCurveTo(a, lo - 0.10 * open, b, lo); } c.closePath(); }, '#ffd75e', 0.03);
    g.lineWidth = 0.016; g.strokeStyle = '#c99a3e'; g.beginPath(); for (const q of [-0.5, 0, 0.5]) { g.moveTo(w * q, lo - 0.01); g.quadraticCurveTo(w * q * 0.8, (top + lo) / 2 - 0.12 * open, 0, top + 0.10); } g.stroke(); line([P(0, top + 0.06), P(0, top - 0.02)], 0.04, INK); });
}
// a head on its own, for the opponent buttons
function portrait(ctx, id, px) { ctx.save(); use(ctx); const tall = id === 'penny'; ctx.translate(px * (id === 'tandem' ? 0.40 : 0.50), px * (tall ? 0.74 : 0.66)); const k = px * (tall ? 1.18 : id === 'tandem' ? 1.10 : 1.45); ctx.scale(-k, k); const H = (dx, dy) => ({ head: P(dx, dy), headRot: 0 }); if (id === 'tandem') { head(DOUG, H(-0.26, -0.03), 'yell', 0.6); head(FOE.tandem, H(0.10, 0.02), 'yell', 0.2); } else head(FOE[id], H(0, 0), id === 'dot' ? 'happy' : 'smug', 0.3); ctx.restore(); }
// a neighbour in a bathrobe on a porch. x,y are the feet; s scale
function neighbor(n, t, mood) {
  at(n.x, n.y, 0, () => {
    g.scale(n.flip ? -1 : 1, 1);
    const up = mood ? 1 : 0, sh = Math.sin(t * 11 + n.x) * 0.05 * up;
    line([P(-0.07, -0.02), P(-0.07, -0.25)], 0.09, n.skin); line([P(0.08, -0.02), P(0.08, -0.25)], 0.09, n.skin);
    ell(-0.05, -0.02, 0.10, 0.045, '#e9a0b4', 0.016); ell(0.10, -0.02, 0.10, 0.045, '#e9a0b4', 0.016);
    blob((c) => { c.moveTo(-0.24, -0.20); c.quadraticCurveTo(-0.20, -0.80, -0.14, -1.12); c.quadraticCurveTo(0, -1.22, 0.14, -1.12); c.quadraticCurveTo(0.20, -0.80, 0.24, -0.20); c.closePath(); }, n.robe);
    line([P(0.03, -1.12), P(-0.02, -0.74), P(0.03, -0.22)], 0.018, INK); line([P(-0.19, -0.72), P(0.19, -0.72)], 0.05, n.robe2);
    const hy = -1.02; // arms: folded, or shaking a fist
    if (up) { limb(P(0.13, hy), P(0.32, hy + 0.08), P(0.36 + sh, hy - 0.26), 0.10, n.robe); ell(0.36 + sh, hy - 0.30, 0.065, 0.065, n.skin, 0.02); } else limb(P(0.13, hy), P(0.22, hy + 0.26), P(0.02, hy + 0.24), 0.10, n.robe);
    limb(P(-0.13, hy), P(-0.24, hy + 0.24), P(-0.06, hy + 0.20), 0.10, n.robe);
    if (n.mug) { blob((c) => c.rect(-0.10, hy + 0.08, 0.11, 0.12), '#f4f0e6', 0.016); }
    at(0, -1.34 + (up ? Math.abs(sh) * 0.4 : 0), 0, () => {
      ell(0, 0, 0.17, 0.185, n.skin, 0.022);
      ell(0.03, -0.01, 0.014, 0.018, INK); ell(0.115, -0.01, 0.014, 0.018, INK);
      line([P(-0.005, -0.055 + up * 0.0), P(0.05, -0.045 + up * 0.012)], 0.018, INK); line([P(0.09, -0.045 + up * 0.012), P(0.145, -0.055)], 0.018, INK);
      if (up) ell(0.075, 0.075, 0.04, 0.035 + Math.abs(sh) * 0.4, '#5a1f33', 0.012); else line([P(0.04, 0.08), P(0.11, 0.08)], 0.014, INK);
      if (n.hair === 'curlers') { for (let i = 0; i < 6; i++) { const a = Math.PI * (1.02 + i * 0.17); ell(Math.cos(a) * 0.17, Math.sin(a) * 0.17, 0.05, 0.042, i % 2 ? '#e2708c' : '#7fc4c9', 0.014); } }
      else if (n.hair === 'cap') { blob((c) => { c.moveTo(-0.18, -0.05); c.quadraticCurveTo(-0.14, -0.24, 0.04, -0.23); c.quadraticCurveTo(0.17, -0.20, 0.175, -0.06); c.quadraticCurveTo(0, -0.10, -0.18, -0.05); }, n.robe2, 0.018); line([P(-0.12, -0.17), P(-0.30, -0.02)], 0.09, INK); line([P(-0.12, -0.17), P(-0.30, -0.02)], 0.06, n.robe2); ell(-0.31, 0.0, 0.045, 0.045, '#fff', 0.014); }
      else { blob((c) => { c.moveTo(-0.18, 0.02); c.quadraticCurveTo(-0.22, -0.22, 0.02, -0.215); c.quadraticCurveTo(0.17, -0.20, 0.165, -0.07); c.quadraticCurveTo(0.02, -0.12, -0.08, -0.06); c.quadraticCurveTo(-0.12, 0.0, -0.18, 0.02); }, n.hairC || '#4a3a52', 0.018); }
      if (n.beard) blob((c) => { c.moveTo(-0.06, 0.06); c.quadraticCurveTo(0.07, 0.03, 0.165, 0.055); c.quadraticCurveTo(0.13, 0.21, 0.05, 0.215); c.quadraticCurveTo(-0.04, 0.18, -0.06, 0.06); }, '#cfc8d8', 0.016);
    });
  });
}
return { setFoe, FOE, DOUG, PF, pennyPose, shift, dog, umbrella, portrait, use, pose, mounted, loose, bike, broom, lid, wheel, paper, neighbor, STYLE, BIKE, INK, P, ell, line, blob, at, rr, limb, ik, lerpP, clampR, TAU };
})();

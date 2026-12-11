// ---------- the alley: dimensions, the ten frames, static scene, lights ----------
// Coordinates: x across the lanes (right is +x), y up, s = distance down the lane from the foul line. World z = -s.
const LW = 6, HALF = 3, GUT = 1.2, PITCH = LW + GUT, LANES = [-2, -1, 0, 1, 2];
const APP = 9;                                   // approach behind the foul line
const WALLX = 2 * PITCH + HALF + GUT + 0.25;     // inside face of the side walls
const CEIL = 7.4;
const BR = 0.36;                                 // ball radius
const PIN_H = 1.25, PIN_R = 0.24, LEG = 0.30, PIN_SP = 1.06;
const GRAV = 19;

// The ten frames. Every frame adds one idea; "ai" is read by 30-pins.js, the rest by buildAlley and the prop spawner.
//  flee: run speed (m/s)   dodgeT: how early they sidestep (s to impact)   dodgeV: sidestep speed
//  split: [left, right] run speeds of the two halves   zig: weave amplitude (m/s)
//  sneak: { side: -1 | 1 | 'alt', n, at (s after launch), speed }   pins that hop to the next lane and tiptoe
//  hide: true -> pins run to the hide spots behind this frame's walls
const FRAMES = [
  { id: 'regulation', chat: ['zzz', 'zz'], name: 'Regulation', sub: 'Ten pins. One ball. Nobody has warned the pins.',
    tip: 'Steer with the stick and roll through the pocket, just beside the head pin.', L: 48, rack: 38, ai: { freeze: 1 } },
  { id: 'noticed', chat: ['it is back', 'nobody move'], name: 'They Noticed', sub: 'The pins have seen what happened in Frame 1.',
    tip: 'They sidestep at the last moment. Commit late, or fake one way and hook back.', L: 54, rack: 42, ai: { dodgeT: 0.55, dodgeV: 1.9, dodgeP: 0.6 } },
  { id: 'runners', chat: ['on three, we run', 'three!'], name: 'Runners', sub: 'It turns out they have legs.',
    tip: 'Push the stick up to chase. Hit the back of the pack and the pins fly into each other.', L: 170, rack: 30, ai: { flee: 7.2, dodgeT: 0.5, dodgeV: 2.2, dodgeP: 0.65 } },
  { id: 'split', chat: ['you go left', 'no, YOU go left'], name: 'Split Decision', sub: 'Never put all your pins in one gutter.',
    tip: 'Two groups, two speeds. Take the slow side first, then swing across for the rest.', L: 190, rack: 30, ai: { flee: 7.2, split: [6.4, 8.0], dodgeT: 0.5, dodgeV: 2.2, dodgeP: 0.7 } },
  { id: 'wetfloor', chat: ['why is the floor shiny?', 'do not run on that'], name: 'Wet Floor', sub: 'Management has mopped. Nobody told the pins.',
    tip: 'Oil is slick for you and worse for them. Chase them across it and watch them go.', L: 190, rack: 32, ai: { flee: 7.6, dodgeT: 0.55, dodgeV: 2.4, dodgeP: 0.75 },
    slicks: [[-3, 0.6, 56, 72], [-0.6, 3, 88, 104], [-3, 3, 122, 140]],
    props: [['sign', -1.6, 53], ['sign', 1.4, 85], ['bucket', 2.2, 78], ['sign', -0.4, 118], ['sign', 2.0, 119]] },
  { id: 'lanechange', chat: ['the next lane looks nice', 'shh'], name: 'Lane Change', sub: 'That is not their lane. That is not anybody\'s lane.',
    tip: 'Some pins sneak into the next lane. Steer hard at the edge and press HOP to follow them.', L: 200, rack: 32, ai: { flee: 7.6, dodgeT: 0.5, dodgeV: 2.4, dodgeP: 0.75, sneak: { side: 'alt', n: 4, at: 0.9, speed: 2.3 } } },
  { id: 'cosmic', chat: ['it cannot see us in the dark', 'we glow, Dennis'], name: 'Cosmic Bowling', sub: 'The lights go down. The pins think this helps.', cosmic: 1,
    tip: 'They weave now. Watch the rhythm and meet them where they are going.', L: 210, rack: 32, ai: { flee: 8.2, zig: 2.2, dodgeT: 0.5, dodgeV: 2.5, dodgeP: 0.75 } },
  { id: 'barricade', chat: ['it will never get past this', 'it is one plank, Dennis'], name: 'The Barricade', sub: 'The pins have been to the supply closet.', cosmic: 1,
    tip: 'HOP over the barrier and land on whoever is hiding behind it. Boxes you can simply plough through.', L: 180, rack: 46, ai: { flee: 7.6, hide: 1, dodgeT: 0.5, dodgeV: 2.5, dodgeP: 0.75 },
    walls: [{ kind: 'horse', s: 46 }, { kind: 'box', s: 84 }] },
  { id: 'returnfire', chat: ['load the ball return', 'aim for the finger holes'], name: 'Return Fire', sub: 'The pins have found the ball return.', cosmic: 1,
    tip: 'House balls come back up the lane. Steer round them or HOP over.', L: 220, rack: 34, ai: { flee: 8.0, dodgeT: 0.5, dodgeV: 2.6, dodgeP: 0.8, balls: 2.5 } },
  { id: 'laststand', chat: ['for the rack!', 'it has been an honour, pins'], name: 'Last Stand', sub: 'Everything they have learned. Everything you have left.', cosmic: 1,
    tip: 'Sneakers, oil, boxes and incoming balls. Three rolls if you earn them.', L: 240, rack: 32, king: 1,
    ai: { flee: 8.2, zig: 1.6, dodgeT: 0.5, dodgeV: 2.6, dodgeP: 0.8, balls: 3.6, sneak: { side: 'alt', n: 3, at: 0.9, speed: 2.4 } },
    slicks: [[-3, 3, 78, 96]], props: [['sign', -1.2, 75], ['sign', 1.5, 75.5]], walls: [{ kind: 'box', s: 138 }] }
];
const DIFFS = [
  { name: 'BUMPERS', note: 'Rails up, slower pins. No gutter balls.', spd: 0.90, dodge: 0.8, assist: 1, bumpers: 1 },
  { name: 'LEAGUE', note: 'Real gutters, with a little help near the edge.', spd: 1.0, dodge: 1.0, assist: 1, bumpers: 0 },
  { name: 'PRO', note: 'Faster pins, sharper dodges, no help.', spd: 1.07, dodge: 1.18, assist: 0, bumpers: 0 }
];
const BALLS = [
  { name: 'Ocean Swirl', col: '#2f7fd6', seed: 0.1 }, { name: 'Cherry', col: '#d2303c', seed: 1.3 }, { name: 'Lime', col: '#58c23a', seed: 2.7 },
  { name: 'Grape', col: '#8a4fd8', seed: 3.9 }, { name: 'House Orange', col: '#f08a24', seed: 5.2 }, { name: 'Midnight', col: '#2b2f45', seed: 6.6 }
];

// ----- floor queries -----
const laneOf = x => clamp(Math.round(x / PITCH), -2, 2);
// height of the floor under (x, s): lanes and approach 0, gutters -0.3, the pit -1.2
function floorAt(x, s) {
  const L = G.fr ? G.fr.L : 60;
  if (s > L) return -1.2;
  if (s < 0) return 0;
  const lx = x - laneOf(x) * PITCH; return Math.abs(lx) > HALF ? -0.3 : 0;
}
function slickAt(x, s) { const S = LIGHT.slicks; for (let i = 0; i < LIGHT.nSlick; i++) if (x > S[i * 4] && x < S[i * 4 + 1] && s > S[i * 4 + 2] && s < S[i * 4 + 3]) return true; return false; }

// ----- atlas art: signs and panels (all original) -----
const ART = {};
function buildArt() {
  const neon = (c, txt, W, H, px, col, y, font = '"Arial Black", Impact, sans-serif') => { c.shadowColor = col; c.shadowBlur = px * 0.35; c.fillStyle = col; fitText(c, txt, W, H, px, font, '900', y); c.shadowBlur = px * 0.12; c.fillStyle = '#fff'; c.globalAlpha = 0.75; fitText(c, txt, W, H, px, font, '900', y); c.globalAlpha = 1; c.shadowBlur = 0; };
  for (let k = 0; k < 5; k++) ART['mask' + k] = atlasRect('mask' + k, 576, 192, (c, W, H) => {
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1b1440'); g.addColorStop(1, '#3a1560'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.strokeStyle = '#ff4fa3'; c.lineWidth = 5; for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(W * 0.16, H * 1.25, 70 + i * 34, Math.PI, TAU); c.stroke(); }
    c.strokeStyle = '#33e0d0'; c.lineWidth = 6; c.beginPath(); for (let x = W * 0.55; x <= W; x += 8) c.lineTo(x, H * 0.82 + Math.sin(x * 0.045) * 14); c.stroke();
    c.fillStyle = '#ffd23a'; for (let i = 0; i < 9; i++) { c.beginPath(); c.arc(W * 0.62 + i * 26, H * 0.16 + (i % 2) * 10, 5, 0, TAU); c.fill(); }
    neon(c, 'SPARE ME', W * 0.9, H, 64, '#ff5fb0', H * 0.36); c.save(); c.translate(W * 0.05, 0); neon(c, 'L A N E S', W * 0.9, H, 30, '#39e6d6', H * 0.68); c.restore();
    c.fillStyle = '#0c0a20'; c.beginPath(); c.arc(W - 58, H / 2, 44, 0, TAU); c.fill(); c.strokeStyle = '#ffd23a'; c.lineWidth = 5; c.stroke();
    c.fillStyle = '#ffd23a'; c.font = '900 56px "Arial Black", Impact, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(k + 1), W - 58, H / 2 + 4);
  });
  ART.snack = atlasRect('snack', 448, 128, (c, W, H) => { c.fillStyle = '#17112e'; c.fillRect(0, 0, W, H); neon(c, 'SNACK BAR', W, H, 70, '#ffd23a'); });
  ART.shoes = atlasRect('shoes', 448, 128, (c, W, H) => { c.fillStyle = '#17112e'; c.fillRect(0, 0, W, H); neon(c, 'SHOE RENTAL', W, H, 62, '#39e6d6'); });
  ART.cosmicS = atlasRect('cosmicS', 448, 128, (c, W, H) => { c.fillStyle = '#17112e'; c.fillRect(0, 0, W, H); neon(c, 'COSMIC SATURDAYS', W, H, 46, '#ff5fb0'); });
  ART.wet = atlasRect('wet', 160, 256, (c, W, H) => {
    c.fillStyle = '#f6c81e'; c.fillRect(0, 0, W, H); c.fillStyle = '#1b1b1b'; c.font = '900 30px "Arial Black", Impact, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('CAUTION', W / 2, 34); c.beginPath(); c.moveTo(W / 2, 62); c.lineTo(W - 22, 168); c.lineTo(22, 168); c.closePath(); c.lineWidth = 9; c.lineJoin = 'round'; c.stroke();
    // a pin slipping, in the triangle
    c.save(); c.translate(W / 2 + 4, 128); c.rotate(-0.6); c.beginPath(); c.ellipse(0, 6, 11, 19, 0, 0, TAU); c.fill(); c.beginPath(); c.arc(0, -19, 7, 0, TAU); c.fill(); c.restore();
    c.font = '900 26px "Arial Black", Impact, sans-serif'; c.fillText('WET', W / 2, 198); c.fillText('FLOOR', W / 2, 228);
  });
  ART.closed = atlasRect('closed', 512, 96, (c, W, H) => {
    c.fillStyle = '#f4f1e8'; c.fillRect(0, 0, W, H); c.fillStyle = '#e2572b'; for (let x = -H; x < W + H; x += 56) { c.beginPath(); c.moveTo(x, H); c.lineTo(x + 28, H); c.lineTo(x + 28 + H, 0); c.lineTo(x + H, 0); c.closePath(); c.fill(); }
    c.fillStyle = '#f4f1e8'; c.fillRect(W * 0.2, 14, W * 0.6, H - 28); c.fillStyle = '#1b1b1b'; fitText(c, 'LANE CLOSED', W * 0.6, H, 44, '"Arial Black", Impact, sans-serif', '900'); c.textAlign = 'center';
    c.fillStyle = '#f4f1e8'; });
  ART.shoebox = atlasRect('shoebox', 192, 128, (c, W, H) => {
    c.fillStyle = '#c9a36a'; c.fillRect(0, 0, W, H); c.strokeStyle = '#8a6a3c'; c.lineWidth = 6; c.strokeRect(3, 3, W - 6, H - 6);
    c.fillStyle = '#f4efe2'; c.fillRect(20, 24, W - 40, 62); c.fillStyle = '#1b1b1b'; c.font = '900 22px "Arial Black", Impact, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('RENTAL', W / 2, 44); c.fillText('SIZE 11', W / 2, 70); c.fillStyle = '#d2303c'; c.fillRect(20, 96, W - 40, 10); });
  ART.exit = atlasRect('exit', 192, 96, (c, W, H) => { c.fillStyle = '#0d2a14'; c.fillRect(0, 0, W, H); neon(c, 'EXIT', W, H, 64, '#57f07a'); });
}

// ----- static scene, rebuilt whenever the frame changes -----
let ALLEY_L = 0;
function buildAlley(F) {
  const L = F.L, cos = !!F.cosmic, D = DIFFS[G.diff];
  ALLEY_L = L;
  for (const k of ['room', 'stat', 'lane']) for (const p of PRIMS) SET[k][p].clear();
  const len = L + APP + 24, zmid = (APP + 12 - L) / 2;        // length and centre of the long room boxes (s from -(APP+18) to L+6)
  // lanes and approaches (blended over the mirror image)
  TGT = SET.lane;
  const maple = cos ? C('#6b5578') : C('#dfa863'), appC = cos ? C('#55445f') : C('#c08f52');
  for (const k of LANES) { const cx = k * PITCH;
    box(cx, -0.15, -L / 2, LW, 0.3, L, maple, 0, [1, cx, 0, 0]);
    box(cx, -0.15, APP / 2, LW, 0.3, APP, appC, 0, [1, cx, 0, 1]);
  }
  TGT = SET.room;
  // gutters, and the flat divisions beside the approaches
  const gutC = cos ? C('#1b1830') : C('#3a3d46');
  for (let k = -3; k <= 2; k++) { const gx = k * PITCH + PITCH / 2;
    box(gx, -0.45, -L / 2, GUT, 0.3, L, gutC, 0, [7, 0, 0, 0]);
    box(gx, -0.15, APP / 2, GUT, 0.3, APP, cos ? C('#2a2444') : C('#4a4d58'));
    if (cos) { const nc = k % 2 === 0 ? [1, 0.25, 0.65, 1] : [0.2, 0.95, 0.9, 1];   // neon along the gutter corners
      box(gx - GUT / 2 + 0.05, -0.27, -L / 2, 0.05, 0.05, L, nc); box(gx + GUT / 2 - 0.05, -0.27, -L / 2, 0.05, 0.05, L, nc); }
  }
  // strips of floor between the outer gutters and the walls
  for (const sx of [-1, 1]) box(sx * (WALLX + 0.4), -0.15, zmid, 1.3, 0.3, len, C('#2a2444'), 0, [2, 0, 0, 0]);
  // side walls: slats above a band of carpet
  const wallC = cos ? C('#241d4a') : C('#7a4b52'), carpC = C('#221c3e');
  for (const sx of [-1, 1]) {
    box(sx * (WALLX + 0.35), CEIL / 2, zmid, 0.5, CEIL, len, wallC, 0, [4, 0, 0, 0]);
    box(sx * (WALLX + 0.08), 0.9, zmid, 0.06, 1.8, len, carpC, 0, [2, 0, 0, 0]);
    box(sx * (WALLX + 0.06), 1.84, zmid, 0.1, 0.08, len, cos ? [1, 0.3, 0.7, 1] : C('#d9b46a'));
  }
  // ceiling, with a light panel over every lane every 9 m (they reflect in the lanes)
  box(0, CEIL + 0.15, zmid, 2 * WALLX + 2, 0.3, len, cos ? C('#0e0c1e') : C('#3b3340'), 0, [8, 0, 0, 0]);
  for (let s = -4; s < L + 2; s += 9) for (const k of LANES) {
    if (cos) { const pal = [[0.75, 0.25, 1, 1], [0.2, 0.9, 1, 1], [1, 0.25, 0.6, 1]]; const c = pal[((Math.round(s / 9) + k) % 3 + 3) % 3];
      box(k * PITCH, CEIL - 0.06, -s, 0.22, 0.1, 3.2, c); box(k * PITCH, CEIL - 0.02, -s, 0.5, 0.06, 3.5, C('#16122a')); }
    else { box(k * PITCH, CEIL - 0.05, -s, 3.0, 0.08, 0.8, [1, 0.96, 0.84, 0.85]); box(k * PITCH, CEIL - 0.02, -s, 3.3, 0.08, 1.1, C('#5a5560')); }
  }
  // the far end: pit, curtain, and the masking unit with the house graphics
  box(0, -1.35, -(L + 3), 2 * WALLX + 2, 0.3, 6, C('#0a0912'));
  box(0, 1.2, -(L + 5.4), 2 * WALLX + 2, 5.4, 0.4, C('#0a0912'));
  TGT = SET.stat;
  for (const k of LANES) { const cx = k * PITCH;
    put('box', cx, 3.45, -(L + 1.5), 0, 0, 0, PITCH + 0.02, 2.5, 0.5, C('#1a1436'));
    put('box', cx, 3.45, -(L + 1.24), 0, 0, 0, PITCH - 0.3, 2.3, 0.02, [1, 1, 1, cos ? 0.75 : 0.25], ART['mask' + (k + 2)]);
    box(cx - PITCH / 2, 1.1, -(L + 1.5), 0.3, 2.3, 0.5, C('#2b2350'));
    box(cx, 2.18, -(L + 1.4), PITCH, 0.12, 0.7, cos ? [0.2, 0.95, 0.9, 1] : C('#d9b46a'));
  }
  box(2.5 * PITCH, 1.1, -(L + 1.5), 0.3, 2.3, 0.5, C('#2b2350'));
  // bumper rails
  if (D.bumpers) for (const k of LANES) for (const sx of [-1, 1]) {
    box(k * PITCH + sx * (HALF - 0.07), 0.36, -L / 2, 0.1, 0.1, L, cos ? [1, 0.85, 0.2, 0.9] : C('#e8c33a'));
    for (let s = 2; s < L; s += 6) box(k * PITCH + sx * (HALF - 0.07), 0.16, -s, 0.07, 0.32, 0.07, C('#8a8f9a'));
  }
  // the concourse behind the approach
  TGT = SET.room;
  box(0, -0.15, APP + 9, 2 * WALLX + 2, 0.3, 18, carpC, 0, [2, 0, 0, 0]);
  box(0, CEIL / 2, APP + 18.2, 2 * WALLX + 2, CEIL, 0.5, wallC, 0, [4, 0, 0, 0]);
  TGT = SET.stat;
  signBoard(-9, 4.2, APP + 17.9, Math.PI, 6.4, 1.8, ART.snack, C('#17112e'), 0.1, 0.9);
  signBoard(7, 4.2, APP + 17.9, Math.PI, 6.4, 1.8, ART.shoes, C('#17112e'), 0.1, 0.9);
  signBoard(-1, 5.9, APP + 17.9, Math.PI, 5.2, 1.4, ART.cosmicS, C('#17112e'), 0.1, 0.9);
  for (const sx of [-1, 1]) signBoard(sx * (WALLX + 0.05), 3.4, 2, -sx * Math.PI / 2, 1.6, 0.8, ART.exit, C('#0d2a14'), 0.08, 0.9);
  // ball returns between lane pairs, benches and tables
  for (const gx of [-1.5 * PITCH, 0.5 * PITCH]) {
    box(gx, 0.32, APP - 2.2, 0.9, 0.64, 2.6, C('#5b5f6b')); put('sph', gx, 0.7, APP - 3.3, 0, 0, 0, 1.0, 0.6, 0.9, C('#454956'));
    for (let i = 0; i < 3; i++) put('sph', gx, 0.86, APP - 1.4 - i * 0.62, 0, 0, 0, 0.6, 0.6, 0.6, C(BALLS[(i + (gx > 0 ? 2 : 0)) % 6].col), [5, i * 1.7, 0, 0]);
  }
  for (const k of LANES) { const cx = k * PITCH;
    box(cx - 1.6, 0.45, APP + 3.2, 2.2, 0.12, 0.7, C('#c9463e')); box(cx - 1.6, 0.9, APP + 3.55, 2.2, 0.8, 0.1, C('#c9463e')); box(cx - 1.6, 0.22, APP + 3.2, 2.0, 0.44, 0.5, C('#3a3d46'));
    cyl(cx + 1.7, 0.42, APP + 3.3, 0.06, 0.84, C('#8a8f9a')); cyl(cx + 1.7, 0.86, APP + 3.3, 0.6, 0.06, C('#f4efe2'));
  }
  // slicks to the lane shader
  LIGHT.nSlick = 0; for (const q of (F.slicks || [])) { LIGHT.slicks.set(q, LIGHT.nSlick * 4); LIGHT.nSlick++; }
  setHouse(cos);
  TGT = SET.dyn;
}
function setHouse(cos) {
  LIGHT.cosmic = cos ? 1 : 0;
  if (cos) { LIGHT.key = [0.30, 0.24, 0.62]; LIGHT.sky = [0.20, 0.15, 0.42]; LIGHT.gnd = [0.12, 0.08, 0.26]; LIGHT.fog = [0.035, 0.02, 0.085, 0.0075]; LIGHT.bg = [0.012, 0.008, 0.03]; LIGHT.grade = [1.22, 0.24]; LIGHT.bloom = 1.25; }
  else { LIGHT.key = [1.0, 0.95, 0.84]; LIGHT.sky = [0.66, 0.62, 0.60]; LIGHT.gnd = [0.40, 0.33, 0.28]; LIGHT.fog = [0.16, 0.11, 0.10, 0.0042]; LIGHT.bg = [0.05, 0.035, 0.035]; LIGHT.grade = [1.1, 0.16]; LIGHT.bloom = 1; }
  setLightDir(0.25, 0.92, -0.28);
}
// moving coloured light in cosmic frames, a little warm fill otherwise
const COSPAL = [[1.0, 0.2, 0.6], [0.2, 0.9, 1.0], [0.7, 0.3, 1.0], [1.0, 0.8, 0.2]];
function alleyLights(fx, fs) {
  NPL = 0;
  if (LIGHT.cosmic) {
    const base = Math.floor(fs / 9) * 9;
    for (let i = -1; i < 6; i++) { const s = base + i * 9, c = COSPAL[(((Math.floor(s / 9) + Math.floor(CLOCK.t * 1.3)) % 4) + 4) % 4], sw = Math.sin(CLOCK.t * 1.1 + s * 0.4) * 2.4;
      addPL(fx * 0.6 + sw, 2.6, -s, 12, c[0] * 1.1, c[1] * 1.1, c[2] * 1.1); }
  } else addPL(fx, 3.5, -(fs + 6), 16, 0.22, 0.2, 0.16);
}

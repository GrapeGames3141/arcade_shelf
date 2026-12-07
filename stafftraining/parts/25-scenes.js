// ---------- per-lesson set dressing (lessons 7-18): scene variants, extra furniture and seats, extra atlas art ----------
// A lesson may carry `scene: { newCouch, longTable, tree, suitcases }`. setScene() rebuilds the static world (room + furniture sets,
// FURN, WALLS, nav grid) only when the scene changes, so the first six lessons and the Advanced Course keep the plain apartment.
let SCENE_KEY = '{}';
function setScene(s) {
  const lay = layoutFor(typeof LESSON !== 'undefined' ? LESSON : null), key = JSON.stringify(s || {}) + JSON.stringify(lay); if (key === SCENE_KEY) return;
  SCENE = s || {}; SCENE_KEY = key;
  WALLS.length = 0; FURN.length = 0; for (const k in FBY) delete FBY[k];
  for (const p of PRIMS) { SET.room[p].clear(); SET.stat[p].clear(); SET.room[p].uploaded = -1; SET.stat[p].uploaded = -1; }
  const kp = PARENT, km = msp, kt = TGT; PARENT = null; msp = 0;
  buildLaidOut(lay);
  PARENT = kp; msp = km; TGT = kt;
  navBuild();
}
// seats in plan coordinates (x, z, facing h, approach ax/az), scaled like SPOT
function addSpot(name, o) { SPOT_P[name] = { x: o.x, z: o.z, h: o.h || 0, ax: o.ax, az: o.az }; SPOT[name] = { h: o.h || 0 }; if (WXT) spotFromPlan(name); }
addSpot('tblN', { x: 1.7, z: 0.1, h: 0, ax: 1.7, az: -0.42 });              // Dana's work-from-home seat at the round table
// the long dinner table (lessons 15 and 16): three seats a side
const LT = { x0: 0.75, x1: 2.65, z0: 0.42, z1: 1.38, seatsX: [1.1, 1.7, 2.3] };
for (let i = 0; i < 3; i++) { addSpot('tN' + i, { x: LT.seatsX[i], z: 0.12, h: 0, ax: LT.seatsX[i], az: -0.42 }); addSpot('tS' + i, { x: LT.seatsX[i], z: 1.68, h: Math.PI, ax: LT.seatsX[i], az: 2.22 }); }   // walk up from right behind the chair
addSpot('door', { x: 2.9, z: 3.55, h: 0 });                                   // just inside the front door
addSpot('tubEdge', { x: 4.7, z: -3.4, h: Math.PI });

function buildLongTable(L) {
  F('table', LT.x0, LT.z0, LT.x1, LT.z1, 0.74, 0.68, 'TABLE');
  BX(LT.x0, LT.z0, LT.x1, LT.z1, 0.7, 0.74, L.oak); BX(LT.x0 + 0.03, LT.z0 + 0.03, LT.x1 - 0.03, LT.z1 - 0.03, 0.66, 0.7, shade(L.oak, 0.85));
  for (const [x, z] of [[LT.x0 + 0.06, LT.z0 + 0.06], [LT.x1 - 0.06, LT.z0 + 0.06], [LT.x0 + 0.06, LT.z1 - 0.06], [LT.x1 - 0.06, LT.z1 - 0.06]]) BX(x - 0.03, z - 0.03, x + 0.03, z + 0.03, 0, 0.66, L.walnut);
  BX(LT.x0 + 0.2, LT.z0 + 0.25, LT.x1 - 0.2, LT.z1 - 0.25, 0.741, 0.745, C('#c9546a'));   // table runner
  for (let i = 0; i < 3; i++) for (const [side, z, s] of [['N', 0.12, 1], ['S', 1.68, -1]]) {
    const x = LT.seatsX[i], col = C('#4f7a6c');
    F('chair' + side + i, x - 0.22, z - 0.2, x + 0.22, z + 0.2, 0.46, 0, 'CHAIR'); BX(x - 0.22, z - 0.2, x + 0.22, z + 0.2, 0.42, 0.46, col);
    for (const [dx, dz] of [[-0.19, -0.17], [0.19, -0.17], [-0.19, 0.17], [0.19, 0.17]]) BX(x + dx - 0.02, z + dz - 0.02, x + dx + 0.02, z + dz + 0.02, 0, 0.42, L.walnut);
    BX(x - 0.22, z - s * 0.2 - 0.02, x + 0.22, z - s * 0.2 + 0.02, 0.46, 0.95, col);
  }
}
// static furniture that only some lessons have. Drawn under the plan-scale parent like the rest of buildWorld.
const TREE = { x: 0.15, z: 3.8, tiers: [[0.55, 0.5], [0.4, 1.0], [0.27, 1.5], [0.14, 1.95]] };   // [half-width (plan), top]
function buildSceneExtras(L) {
  if (SCENE.tree) {
    // climbable tiers: thin platforms the cat can walk around and under (each one's base sits just below its top)
    TREE.tiers.forEach(([r, top], i) => F('tree' + (i + 1), TREE.x - r, TREE.z - r, TREE.x + r, TREE.z + r, top, top - 0.08, 'TREE'));
    F('trunk', TREE.x - 0.08, TREE.z - 0.08, TREE.x + 0.08, TREE.z + 0.08, 1.9, 0, 'TREE');
  }
  if (SCENE.suitcases) {
    F('suitM', -4.75, -3.62, -4.1, -2.92, 0.74, 0.56, 'SUITCASE'); F('suitD', -3.9, -3.62, -3.25, -2.92, 0.74, 0.56, 'SUITCASE');
  }
}

// extra atlas art
ATLAS_EXTRA.push(() => {
  atlasRect('call2', 256, 160, (g, w, h) => { g.fillStyle = '#202733'; g.fillRect(0, 0, w, h); const cs = ['#7a9ac4', '#c48a6a', '#8ac49a', '#c4b26a'];
    for (let i = 0; i < 4; i++) { const x = 8 + (i % 2) * 124, y = 8 + Math.floor(i / 2) * 74; g.fillStyle = cs[i]; g.fillRect(x, y, 116, 68); g.fillStyle = '#f0d0b0'; g.beginPath(); g.arc(x + 58, y + 30, 14, 0, TAU); g.fill(); g.fillRect(x + 38, y + 46, 40, 22); }
    g.fillStyle = '#ffffff'; g.font = 'bold 11px sans-serif'; g.fillText('Q3 PLANNING', 10, 156); });
  atlasRect('slides', 256, 160, (g, w, h) => { g.fillStyle = '#f6f6f2'; g.fillRect(0, 0, w, h); g.fillStyle = '#3f6fb0'; g.fillRect(0, 0, w, 30); g.fillStyle = '#fff'; g.font = 'bold 15px sans-serif'; g.fillText('SYNERGY', 12, 21);
    g.fillStyle = '#e0a82e'; for (let i = 0; i < 5; i++) g.fillRect(30 + i * 40, 140 - i * 18 - 20, 26, i * 18 + 20); g.fillStyle = '#d9442e'; g.font = 'bold 11px sans-serif'; g.fillText('(presenting)', 160, 152); });
  atlasRect('note', 128, 128, (g, w, h) => { g.fillStyle = '#fff6a8'; g.fillRect(0, 0, w, h); g.fillStyle = '#334'; g.font = 'bold 12px sans-serif'; g.fillText('KYLE:', 10, 22); g.font = '11px sans-serif';
    ['feed 2x a day', 'he will lie', 'about breakfast', 'do NOT open', 'the bathroom', 'door. ever.'].forEach((t, i) => g.fillText(t, 10, 42 + i * 14)); });
});

// ---------- test hooks (headless) ----------
window.BB = {
  state() {
    return {
      mode: GAME.mode, belly: +GAME.belly.toFixed(3), stats: Object.assign({}, GAME.stats), done: Object.keys(GAME.done),
      bear: { x: +BR.x.toFixed(2), y: +BR.y.toFixed(2), z: +BR.z.toFixed(2), yaw: +BR.yaw.toFixed(2), speed: +BR.speed.toFixed(2), swim: BR.swim, depth: +BR.depth.toFixed(2), ground: BR.onGround, carry: BR.carry },
      hikers: HIKERS.map(h => ({ state: h.state, x: +h.x.toFixed(1), z: +h.z.toFixed(1), d: +Math.hypot(h.x - BR.x, h.z - BR.z).toFixed(1) })),
      fish: FISH.filter(f => f.alive).length, leaping: FISH.filter(f => f.leap).length, w: RND.w, h: RND.h,
      falls: { top: SCENERY.fallsTop, bottom: SCENERY.fallsBottom, dir: SCENERY.fallsDir },
      people: HIKERS.map(h => ({ role: h.role, state: h.state, fs: h.fs, x: +h.x.toFixed(1), z: +h.z.toFixed(1), bub: h.bub ? h.bub.el.textContent : null })),
      bins: SCENERY.bins.map(b => b.state), groups: GROUPS.map(g => ({ sus: +g.sus.toFixed(2), alarm: g.alarm, stolen: g.stolenT, away: g.away })),
      hives: SCENERY.hives.map(h => h.state), bees: BEES.on, sleep: BR.sleep, scratch: +BR.scratchT.toFixed(2), reach: (reachable() || {}).kind || null
    };
  },
  start() { startGame(); },
  input(o) { INP.test = o; },
  advance(sec, step = 1 / 60) { const n = Math.round(sec / step); for (let i = 0; i < n; i++) tick(step); renderFrame(); bubblesUpdate(0); return BB.state(); },
  look(pos, tgt, fov = 0.9) { CAM.fixed = { pos, tgt }; glSetCamera(pos, tgt, fov, RND.w / RND.h); renderFrame(); bubblesUpdate(0); },
  teleport(x, z, yaw = BR.yaw) { bearSpawn(x, z, yaw); CAM.yaw = yaw; CAM.lk = [0, 0, 0, 0]; CAM.curD = undefined; for (let i = 0; i < 3; i++) CAM.tgt[i] = [BR.x, BR.y + 1.45, BR.z][i]; },
  cam(yaw, pitch, dist) { CAM.yaw = yaw; if (pitch !== undefined) CAM.pitch = pitch; if (dist !== undefined) CAM.dist = dist; },
  setCam(pos, tgt, fov = 1.0) { CAM.fixed = { pos, tgt }; glSetCamera(pos, tgt, fov, RND.w / RND.h); },
  freeCam() { CAM.fixed = null; },
  swipe() { bearSwipe(); }, roar() { bearRoar(); },
  quality(q) { SET.quality = q; applyQuality(); },
  ground(x, z) { return groundH(x, z); }, water(x, z) { return waterH(x, z); },
  perf(frames = 10) { const t0 = performance.now(); for (let i = 0; i < frames; i++) renderFrame(); gl.finish(); return (performance.now() - t0) / frames; },
  scene() { return { bins: SCENERY.bins, tables: SCENERY.tables, hives: SCENERY.hives, angler: SCENERY.angler, baskets: SCENERY.baskets }; },
  belly(v) { GAME.belly = v; },
  // the most open-standing instance of a tree mesh (far from other trunks), for close-ups
  treeAt(name, k = 0) {
    const out = [];
    for (const it of SCAT.all) { if (it.name !== name || TREE[name] && it.near !== TREE[name].near[0]) continue; const x = it.x, z = it.z; if (Math.abs(x) > 140 || Math.abs(z) > 140) continue; let near = 1e9; for (const t of SCENERY.trunks) { const d = Math.hypot(t[0] - x, t[1] - z); if (d > 0.01) near = Math.min(near, d); } out.push([near, x, it.y, z, it.s]); }
    out.sort((a, b) => b[0] - a[0]); return out[k] || null;
  },
  trees() { const r = {}; for (const n of ['pine', 'pine2', 'oak', 'oak2', 'oakAut', 'oakRed', 'birch', 'birchAut']) { r[n] = SCAT.all.filter(i => i.name === n && i.near === TREE[n].near[1]).length; r[n + '_tris'] = (TREE[n].near[0].count + TREE[n].near[1].count) / 3; } r.scatter = SCAT.all.length; r.bearVerts = MESH.bearVerts; r.hikerVerts = MESH.hikerVerts; return r; },
  selfie() { const h = HIKERS.find(h => h.role === 'hiker'); const fx = Math.sin(BR.yaw), fz = Math.cos(BR.yaw); h.x = BR.x + fx * 4; h.z = BR.z + fz * 4; h.state = 'photo'; h.selfie = true; h.t = 3; h.photoT = 0; h.saw = true; h.trail = h.trail; return HIKERS.indexOf(h); },
  counts() { const o = {}; for (const [m, q] of RND.queue) if (q.n) o[m.name] = q.n; return o; }
};

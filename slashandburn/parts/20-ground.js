// The living ground: a 176 x 176 grid of half-metre cells that grow, get cut, dry out, burn and turn to ash.
const GN = 176, CELL = .5, HALF = 44, GCELLS = GN * GN;
const S_LAWN = 0, S_ROAD = 1, S_PAVE = 2, S_DIRT = 3, S_SOLID = 4, S_WATER = 5;
const GROWK = [1, .62, .66, 1.12, 0, .35];   // how fast each surface is overgrown
const gi = (x, z) => { const i = Math.floor((x + HALF) * 2), j = Math.floor((z + HALF) * 2); return i < 0 || j < 0 || i >= GN || j >= GN ? -1 : j * GN + i; };
const gx = (i) => (i % GN + .5) * CELL - HALF, gz = (i) => (Math.floor(i / GN) + .5) * CELL - HALF;
const F32 = () => new Float32Array(GCELLS);
const GR = {
  g: F32(),        // living plants, 0 to 1
  clip: F32(),     // cuttings lying on the ground
  dry: F32(),      // how dry those cuttings are
  fire: F32(),     // flame height: about 1 on live plants, up to 2 on dry cuttings
  heat: F32(),     // warming up towards catching fire
  ash: F32(), ember: F32(),
  wilt: F32(),     // plants whose root is dead
  noise: F32(), dist: F32(), surf: new Uint8Array(GCELLS), own: new Uint8Array(GCELLS),
  acc: 0, tick: 0, cover: 0, burning: 0, open: 1, cutCells: 0, burntCells: 0,
};
const GTUNE = { grow: .088, front: .42, dryT: 3.6, spread: .77, ashHold: true };
function groundReset() { for (const k of ['g', 'clip', 'dry', 'fire', 'heat', 'ash', 'ember', 'wilt']) GR[k].fill(0); GR.acc = GR.tick = GR.cover = GR.burning = GR.cutCells = GR.burntCells = 0; }
function groundStep(dt) { GR.acc += dt; const H = 1 / 12; let n = 0; while (GR.acc >= H && n++ < 4) { GR.acc -= H; groundTick(H); } }
const LIGHTN = [1, -1, GN, -GN];
function groundTick(h) {
  const { g, clip, dry, fire, heat, ash, ember, wilt, noise, dist, surf, own } = GR, C = G.mod, roots = G.roots; let cover = 0, burning = 0; GR.tick++;
  const grow = GTUNE.grow * C.grow * G.diff.grow * (1 + Math.min(3, G.tier) * .1) * h, slow = roots.map(r => r.wave >= G.diff.waves ? .3 : 1), drySp = h / (GTUNE.dryT * C.dry), sp = GTUNE.spread * C.spread, reach = roots.map(r => r.dead ? -1 : r.reach), sleep = G.boss ? .5 : 1, grip = roots.map(r => r.dead || (r.wave >= G.diff.waves && G.di < 2) ? 0 : G.diff.grip);   // slow, grip: a root whose waves are beaten hardly grows, and never takes burnt ground back
  for (let j = 1; j < GN - 1; j++) for (let i = 1, k = j * GN + 1; i < GN - 1; i++, k++) {
    if (surf[k] === S_SOLID) continue;
    const f = fire[k];
    if (f > .02) {                                   // burning: eat the fuel, warm the neighbours, leave ash
      burning++; const hot = clip[k] * dry[k], fuel = g[k] * .8 + clip[k] * 1.5, want = Math.min(2, (g[k] > .05 ? .55 + g[k] * .5 : 0) + hot * 1.25 + (fuel > .02 ? .15 : 0));
      fire[k] = f + (want - f) * Math.min(1, h * (want > f ? 9 : 5)); g[k] = Math.max(0, g[k] - h * .52); clip[k] = Math.max(0, clip[k] - h * .34 * C.burnT);
      if (fuel <= .03) { fire[k] -= h * 1.6; if (fire[k] <= .02) { fire[k] = 0; if (surf[k] !== S_WATER) { ash[k] = 1; ember[k] = 1; GR.burntCells++; } wilt[k] = 0; g[k] = 0; clip[k] = 0; dry[k] = 0; heat[k] = 0; } }
      const give = f * h * 1.25 * sp; if (give > .002) for (let n = 0; n < 4; n++) { const o = k + LIGHTN[n]; if (fire[o] <= .02 && (g[o] > .06 || clip[o] > .06)) heat[o] += give * (.55 + noise[(o * 7 + GR.tick * 13) % GCELLS] * .9); }
      continue;
    }
    if (heat[k] > 0) {                               // live plants are damp, dry cuttings and dead vines are tinder
      const need = clip[k] * dry[k] > .12 ? .09 : wilt[k] > .5 && g[k] > .08 ? .14 : g[k] > .06 ? .82 : .9;
      if (heat[k] > need && (g[k] > .06 || clip[k] > .06)) { fire[k] = .12; heat[k] = 0; } else heat[k] = Math.max(0, heat[k] - h * .62);
    }
    if (ember[k] > 0) ember[k] = Math.max(0, ember[k] - h * .11);
    if (clip[k] > 0) { if (dry[k] < 1) dry[k] = Math.min(1, dry[k] + drySp); clip[k] = Math.max(0, clip[k] - h * .012); }
    const v = g[k], r = own[k];
    if (reach[r] < 0) { if (v > 0) { wilt[k] = Math.min(1, wilt[k] + h * .3); g[k] = Math.max(0, v - h * .006); } }
    else if (ash[k] >= .05) { if (dist[k] < 9 && ember[k] <= 0) { ash[k] -= h * .012 * grip[r]; if (ash[k] < .06) { ash[k] = 0; g[k] = .12; } } }
    else if (dist[k] < reach[r]) {
      if (v < 1) { const nb = Math.max(g[k + 1], g[k - 1], g[k + GN], g[k - GN]); if (v > .03 || nb > GTUNE.front) g[k] = Math.min(1, v + grow * slow[r] * sleep * GROWK[surf[k]] * (.4 + noise[k] * 1.1) * (dist[k] < 7 ? G.diff.near : 1)); }
    }
    if (v > .3) cover++;
  }
  GR.cover = cover / GR.open; GR.burning = burning;
}
// Everything within a radius (and optional facing arc). fn(index, distance).
function cellsIn(x, z, r, fn, a, half) {
  const i0 = Math.max(1, Math.floor((x - r + HALF) * 2)), i1 = Math.min(GN - 2, Math.floor((x + r + HALF) * 2)), j0 = Math.max(1, Math.floor((z - r + HALF) * 2)), j1 = Math.min(GN - 2, Math.floor((z + r + HALF) * 2)), r2 = r * r;
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = j * GN + i, dx = (i + .5) * CELL - HALF - x, dz = (j + .5) * CELL - HALF - z, d2 = dx * dx + dz * dz; if (d2 > r2 || GR.surf[k] === S_SOLID) continue; if (half !== undefined && d2 > .5 && Math.abs(angD(a, Math.atan2(dx, dz))) > half) continue; fn(k, Math.sqrt(d2)); }
}
function cutCell(k, lit) {
  const v = GR.g[k]; if (v < .1) return 0;
  const c = GR.clip[k], add = v * .95; GR.dry[k] = G.mod.dry < .05 || GR.wilt[k] > .5 ? 1 : (GR.dry[k] * c) / (c + add); GR.clip[k] = Math.min(1.5, c + add); GR.g[k] = .05; GR.cutCells++;
  if (lit) GR.heat[k] = 2;
  return v;
}
const heatCell = (k, h) => { if (GR.fire[k] <= .02 && GR.surf[k] !== S_SOLID) GR.heat[k] += h; };
function igniteArea(x, z, r) { cellsIn(x, z, r, (k, d) => { if (GR.g[k] > .06 || GR.clip[k] > .06) GR.heat[k] += 2 * (1 - d / r * .5); }); }
function gel(k, amt) { if (GR.surf[k] === S_SOLID || GR.surf[k] === S_WATER) return; if (GR.clip[k] < amt) { GR.clip[k] = amt; } GR.dry[k] = 1; GR.heat[k] = 2; } // napalm: burns anywhere
function ashCell(k) { if (GR.surf[k] === S_SOLID || GR.surf[k] === S_WATER) return; GR.g[k] = 0; GR.clip[k] = 0; GR.ash[k] = 1; GR.wilt[k] = 0; if (GR.fire[k] < .05) GR.ember[k] = Math.max(GR.ember[k], .6); }
function seedAt(x, z, r, v) { cellsIn(x, z, r, (k, d) => { if (GR.fire[k] > .02) return; GR.ash[k] = 0; GR.ember[k] = 0; GR.wilt[k] = 0; GR.g[k] = Math.max(GR.g[k], v * (1 - d / r * .6)); }); }
const greenAt = (x, z) => { const k = gi(x, z); return k < 0 ? 0 : GR.g[k]; }, fireAt = (x, z) => { const k = gi(x, z); return k < 0 ? 0 : GR.fire[k]; }, ashAt = (x, z) => { const k = gi(x, z); return k < 0 ? 0 : GR.ash[k]; };

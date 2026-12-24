/* =========================================================================
   Core part 3: the land. makeGen(seed) answers every question about untouched
   country: how high, what kind, what lies below, what grows where.
   Layout: a honeycomb of countries about 440 m apart. You start in a meadow;
   the six around it are always highlands, red canyon, fen, lakeland and two
   forests, in an order that depends on the seed. Further out it is random and
   never ends.
   ========================================================================= */
const GEN_VERSION = 4;
const BIOME_STEP = 440, ROW_STEP = BIOME_STEP * 0.866;
const LAVA_Y = -57;                                    // open space below this is full of lava
const HALL = { y: -47.5, rx: 27, ry: 10.5, floor: -55.5, shell: 3.2, off: 15 };   // the Heart's hall under the Old Ring
const SHAFT_R = 3.7;

function makeGen(seed) {
  const N = makeNoise(seed), n2 = N.n2, n3 = N.n3, fbm = N.fbm2;
  const R0 = mulberry32((seed ^ 0x9e3779b9) >>> 0);
  const ringRot = Math.floor(R0() * 6), ringFlip = R0() < 0.5 ? -1 : 1, hallA = R0() * TAU;
  const RING = [BIO.HIGH, BIO.FOREST, BIO.CANYON, BIO.LAKE, BIO.FEN, BIO.FOREST];
  const NBR = [[1, 0], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1]];
  const hall = { x: Math.sin(hallA) * HALL.off, z: Math.cos(hallA) * HALL.off, a: hallA };

  /* ---- the honeycomb ---- */
  const cells = new Map();
  function cellOf(i, j) {
    const k = i * 100003 + j; let c = cells.get(k); if (c) return c;
    let b = -1; const h = h01(i, j, seed);
    if (i === 0 && j === 0) b = BIO.MEADOW;
    else for (let q = 0; q < 6; q++) if (NBR[q][0] === i && NBR[q][1] === j) b = RING[(((q * ringFlip + ringRot) % 6) + 6) % 6];
    if (b < 0) b = h < .20 ? BIO.MEADOW : h < .46 ? BIO.FOREST : h < .64 ? BIO.HIGH : h < .78 ? BIO.CANYON : h < .90 ? BIO.FEN : BIO.LAKE;
    const jx = i || j ? (h01(i, j, seed + 11) - .5) * .30 : 0, jz = i || j ? (h01(i, j, seed + 12) - .5) * .30 : 0;
    c = { b, x: (i + (j & 1) * .5 + jx) * BIOME_STEP, z: j * ROW_STEP + jz * BIOME_STEP, i, j };
    if (cells.size > 4000) cells.clear();
    cells.set(k, c); return c;
  }
  /* the three elders live in the middle of their own country, one step from the start */
  const LAIRS = [];
  for (const [i, j] of NBR) { const c = cellOf(i, j); if (c.b === BIO.HIGH) LAIRS.push({ key: 'stone', x: c.x, z: c.z, b: c.b }); else if (c.b === BIO.CANYON) LAIRS.push({ key: 'clay', x: c.x, z: c.z, b: c.b }); else if (c.b === BIO.FEN) LAIRS.push({ key: 'root', x: c.x, z: c.z, b: c.b }); }
  LAIRS.sort((a, b) => a.key < b.key ? -1 : 1);

  const mkInfo = () => ({ h: 0, w: new Float64Array(NB), b: 0, riv: 0, amp: 0, rock: 0, site: 0 });
  const HB = [
    (x, z) => 6 + 4.2 * fbm(x * .0075, z * .0075, 3) + .9 * n2(x * .035, z * .035) + 5.5 * smooth(.35, .85, n2(x * .011 + 31, z * .011)),
    (x, z) => 8 + 8.5 * fbm(x * .0085 + 11, z * .0085, 4) + 1.1 * n2(x * .04, z * .04 + 5),
    (x, z) => {
      const m = smooth(-.55, .75, n2(x * .0040 + 3, z * .0040) + .35 * n2(x * .0105 + 40, z * .0105)); let r = 1 - Math.abs(n2(x * .0088 + 3, z * .0088 + 60)); r *= r;
      let h = 9 + m * (21 + 17 * r) + 7.5 * fbm(x * .015, z * .015 + 8, 4);
      const t = h / 7, f = Math.floor(t); return lerp(h, (f + smooth(.22, .78, t - f)) * 7, .6);
    },
    (x, z) => {
      const t = .5 + .5 * fbm(x * .0062 + 77, z * .0062, 4), e = .012 + .01 * n2(x * .03, z * .03);
      return 3.2 + 1.5 * fbm(x * .02, z * .02, 2) + 11 * smooth(.50 - e, .53 + e, t) + 9.5 * smooth(.605 - e, .635 + e, t) + 8 * smooth(.71 - e, .74 + e, t);
    },
    (x, z) => .55 + 1.5 * fbm(x * .016, z * .016 + 40, 3) + .7 * n2(x * .055, z * .055),
    (x, z) => -6 + 8 * fbm(x * .0075 + 5, z * .0075, 3) + 15 * smooth(.42, .8, n2(x * .0065 + 50, z * .0065)),
  ];
  const AMP = [.7, 1.3, 5.2, 3.8, .25, 1.0];
  let ringH = 0, lairH = null;
  function raw(x, z, o) {
    const wx = x + 58 * n2(x * .0039 + 9, z * .0039) + 15 * n2(x * .016, z * .016 + 3), wz = z + 58 * n2(x * .0039, z * .0039 + 21) + 15 * n2(x * .016 + 7, z * .016);
    const w = o.w; w.fill(0);
    const j0 = Math.round(wz / ROW_STEP); let dmin = 1e9; let n = 0;
    for (let j = j0 - 1; j <= j0 + 1; j++) { const i0 = Math.round(wx / BIOME_STEP - (j & 1) * .5); for (let i = i0 - 1; i <= i0 + 1; i++) { const c = cellOf(i, j), d = hyp2(wx - c.x, wz - c.z); CB[n] = c.b; CD[n++] = d; if (d < dmin) dmin = d; } }
    let sum = 0; for (let k = 0; k < n; k++) { const v = Math.exp((dmin - CD[k]) / 23); if (v > .012) { w[CB[k]] += v; sum += v; } }
    let h = 0, amp = 0, best = 0; for (let b = 0; b < NB; b++) { if (!w[b]) continue; w[b] /= sum; h += w[b] * HB[b](x, z); amp += w[b] * AMP[b]; if (w[b] > w[best]) best = b; }
    /* rivers: thin lines cut down to the water, not through high mountains */
    const rv = Math.abs(n2(x * .0021 + 70, z * .0021) + .22 * n2(x * .0075, z * .0075 + 33));
    let rs = 1 - .95 * w[BIO.HIGH]; if (h > 24) rs *= 1 - smooth(24, 34, h);
    const r1 = smooth(.060, .014, rv) * rs, r2 = smooth(.17, .05, rv) * rs;
    o.riv = 0;
    if (r2 > 0 && !o.noRiver) { const ro = smooth(45, 100, hyp2(x, z)); if (h > 2) h = lerp(h, Math.min(h, 2.2 + (h - 2.2) * .35), r2 * ro * .8); if (h > -2.8) h = lerp(h, -2.8, r1 * ro); o.riv = r1 * ro; }
    o.h = h; o.b = best; o.amp = amp; o.rock = w[BIO.HIGH] + w[BIO.CANYON]; o.site = 0;
  }
  const CB = new Int32Array(9), CD = new Float64Array(9);
  function surface(x, z, o) {
    raw(x, z, o);
    const rr = hyp2(x, z);
    if (rr < 40) { const t = 1 - smooth(13, 38, rr); o.h = lerp(o.h, ringH, t); o.amp *= 1 - t; if (rr < 20) o.site = 1; }
    for (let k = 0; k < LAIRS.length; k++) {
      const L = LAIRS[k], dx = x - L.x, dz = z - L.z; if (dx > 75 || dx < -75 || dz > 75 || dz < -75) continue;
      const d = hyp2(dx, dz), H = lairH[k]; if (d > 74) continue;
      if (L.key === 'stone') { const t = 1 - smooth(27, 64, d); o.h = lerp(o.h, H, t); }
      else if (L.key === 'clay') { const t = 1 - smooth(34, 62, d); o.h = lerp(o.h, H + 6.5 * smooth(22, 31, d), t); }
      else { const t = 1 - smooth(27, 48, d); o.h = lerp(o.h, H - 2.6 * smooth(23, 30, d) * (1 - smooth(36, 46, d)), t); }
      if (d < 26) { o.amp *= smooth(20, 27, d); o.site = 2; }
    }
    return o;
  }
  { const o = mkInfo(); raw(0, 0, o); ringH = clamp(o.h, 5.5, 8.5); lairH = LAIRS.map(L => { raw(L.x, L.z, o); return L.key === 'stone' ? clamp(o.h, 27, 38) : L.key === 'clay' ? clamp(o.h, 5, 12) : 1.6; }); }
  LAIRS.forEach((L, i) => L.y = lairH[i]);

  /* ---- what lies on top: used by the near land, the far hills and the map ---- */
  function topMat(o, slope, x, z) {
    const h = o.h, w = o.w;
    if (h < -5) return n2(x * .05, z * .05) > .2 ? MT.CLAY : MT.SAND;
    /* the water line is ragged and steep banks stay rock: with one exact height the grid shows as a row of sand teeth */
    if (h < 1.7 && w[BIO.FEN] < .5 && h < .8 + .5 * n2(x * .9 + 11, z * .9) + .4 * n2(x * .16, z * .16 + 30)) { if (slope > .85 + .25 * n2(x * .8, z * .8 + 50)) return w[BIO.CANYON] > .5 ? MT.REDROCK : MT.STONE; return o.riv > .3 && n2(x * .07 + 4, z * .07) > .05 ? MT.GRAVEL : MT.SAND; }
    if (w[BIO.FEN] >= .5 && h < .35) return MT.PEAT;
    const snow = 33 + 4 * n2(x * .02, z * .02) - 6 * (w[BIO.HIGH] - .5);
    if (h > snow && slope < 1.05) return MT.SNOW;
    if (w[BIO.CANYON] > .5) { if (slope > .75) return MT.REDROCK; return n2(x * .03, z * .03 + 60) > .12 ? MT.SAND : MT.SOIL; }
    if (slope > (w[BIO.HIGH] > .5 ? .95 : 1.25)) return MT.STONE;
    return MT.SOIL;
  }
  const TINT = [[.325, .45, .185], [.255, .36, .15], [.345, .42, .235], [.56, .50, .28], [.325, .375, .185], [.345, .45, .21]];
  function tint(x, z, out) {
    raw(x, z, TI); let r = 0, g = 0, b = 0; for (let k = 0; k < NB; k++) { const w = TI.w[k]; if (w) { r += w * TINT[k][0]; g += w * TINT[k][1]; b += w * TINT[k][2]; } }
    const q = n2(x * .013 + 5, z * .013), s = smooth(.15, .7, q), m = smooth(-.2, -.75, q);
    out[0] = lerp(lerp(r, .53, s * .5), r * .72, m * .8); out[1] = lerp(lerp(g, .50, s * .45), g * .78, m * .8); out[2] = lerp(lerp(b, .20, s * .45), b * .85, m * .8);
    out[3] = TI.w[BIO.FOREST] * smooth(.1, .5, n2(x * .0055 + 200, z * .0055));     // how autumnal the woods are here
    return out;
  }
  const TI = mkInfo(); TI.noRiver = 1;

  /* ---- caves with a mouth: a tunnel that starts on the surface and winds down ---- */
  const MG = 118, mouths = new Map();
  function mouthPrims(gx, gz) {
    const key = gx * 100003 + gz; let P = mouths.get(key); if (P) return P; P = [];
    const r = mulberry32(hash3(gx, gz, seed + 77)), o = MI;
    let x = (gx + .2 + r() * .6) * MG, z = (gz + .2 + r() * .6) * MG, go = r() < .62;
    if (gx === 0 && gz === 0) { go = true; const a = R0a * TAU; x = Math.sin(a) * 66; z = Math.cos(a) * 66; }       // one near the start, always
    else if (hyp2(x, z) < 95) go = false;
    for (const L of LAIRS) if (hyp2(x - L.x, z - L.z) < 80) go = false;
    if (go) {
      surface(x, z, o); if (o.h < 3.2 || o.w[BIO.FEN] > .5) { if (gx === 0 && gz === 0) { x *= .82; z *= .82; surface(x, z, o); } else go = false; }
      if (go) {
        let a = r() * TAU; { surface(x + Math.sin(a) * 9, z + Math.cos(a) * 9, o); const h1 = o.h; surface(x - Math.sin(a) * 9, z - Math.cos(a) * 9, o); if (h1 < o.h) a += PI; }  // go in where the hill rises
        surface(x, z, o); let p = [x, o.h + 1.4, z], rad = 2.5; P.mouth = [x, o.h, z, a];
        const nSeg = 6 + Math.floor(r() * 4);
        for (let k = 0; k < nSeg; k++) {
          const len = 8 + r() * 4, pit = k === 0 ? .42 : .30 + r() * .45, rb = 1.8 + r() * .9; let q, t = 0;
          /* turn away where the land above is thin: under a lake the tunnel would open into it */
          for (; t < 6; t++) { q = [p[0] + Math.sin(a) * Math.cos(pit) * len, p[1] - Math.sin(pit) * len, p[2] + Math.cos(a) * Math.cos(pit) * len]; if (k === 0) break; let low = 99; for (const f of [.35, .7, 1]) { surface(lerp(p[0], q[0], f), lerp(p[2], q[2], f), o); low = Math.min(low, o.h - lerp(p[1], q[1], f)); } if (low > rb + 3.5) break; a += 1.05; }
          if (t === 6) break;
          P.push([p[0], p[1], p[2], q[0], q[1], q[2], rad, rb]); p = q; rad = rb; a += (r() - .5) * 1.5; if (p[1] < -26) break;
          if (k > 1 && r() < .35) { const b = a + (r() < .5 ? 1.4 : -1.4), l2 = 9 + r() * 8; P.push([p[0], p[1], p[2], p[0] + Math.sin(b) * l2, p[1] - 2 - r() * 4, p[2] + Math.cos(b) * l2, 1.8, 2.6 + r() * 1.4]); }
        }
        P.push([p[0], p[1], p[2], p[0] + Math.sin(a) * 6, p[1] - 1, p[2] + Math.cos(a) * 6, 3.4 + r() * 1.6, 4 + r() * 2]); P.end = p;
        /* and a way further down from the end of it, half the time */
        if (r() < .6) for (let k = 0; k < 5; k++) { const len = 8 + r() * 4, pit = .6 + r() * .35, q = [p[0] + Math.sin(a) * Math.cos(pit) * len, p[1] - Math.sin(pit) * len, p[2] + Math.cos(a) * Math.cos(pit) * len], rb = 1.7 + r() * 1.3; if (q[1] < -50) break; P.push([p[0], p[1], p[2], q[0], q[1], q[2], rad, rb]); p = q; rad = rb; a += (r() - .5) * 2; }
      }
    }
    if (mouths.size > 3000) mouths.clear();
    mouths.set(key, P); return P;
  }
  const MI = mkInfo(), R0a = R0();

  /* ---- ore: one possible pocket in every 16 m cube of rock ---- */
  function pocket(ix, iy, iz, out) {
    const y = (iy + .5) * 16, h = h01(ix * 3 + 1, iy, iz * 5 + seed); let t = 0;
    if (y > 24) t = h < .15 ? MT.COAL : h < .25 ? MT.IRON : h < .37 ? MT.COPPER : 0;
    else if (y > -16) t = h < .17 ? MT.COAL : h < .37 ? MT.COPPER : 0;
    else if (y > -34) t = h < .27 ? MT.IRON : h < .34 ? MT.COAL : h < .39 ? MT.COPPER : 0;
    else t = h < .26 ? MT.EMBER : h < .36 ? MT.IRON : 0;
    if (!t) return 0;
    out[0] = (ix + .2 + .6 * h01(ix, iy + 50, iz + seed)) * 16; out[1] = (iy + .15 + .7 * h01(ix, iy + 90, iz + seed)) * 16; out[2] = (iz + .2 + .6 * h01(ix, iy + 130, iz + seed)) * 16;
    out[3] = 1.7 + 1.3 * h01(ix, iy + 170, iz + seed); return t;
  }

  /* ---- trees depend only on the surface, so far hills can show the same wood ---- */
  function treesIn(cx, cz, out) {                      // out gets [x, z, kind, size, seed]
    out.length = 0;
    for (let a = 0; a < 4; a++) {
      const gx = cx * 2 + (a & 1), gz = cz * 2 + (a >> 1), h = h01(gx, 7, gz + seed), x = (gx + .14 + .72 * h01(gx, 8, gz + seed)) * 4, z = (gz + .14 + .72 * h01(gx, 9, gz + seed)) * 4;
      const o = surface(x, z, TT); if (o.h < .8 || o.site || o.riv > .35) continue;
      let p = 0, kind = PR.OAK; const sp = n2(x * .012 + 300, z * .012), q = h01(gx, 10, gz + seed);
      switch (o.b) {
        case BIO.MEADOW: p = .035 + .5 * smooth(.38, .7, n2(x * .017 + 60, z * .017)); kind = sp > .25 ? PR.BIRCH : PR.OAK; break;
        case BIO.FOREST: p = .74 * smooth(-.75, -.35, n2(x * .02 + 90, z * .02)); kind = sp > .22 ? PR.BIRCH : sp < -.42 ? PR.PINE : q < .16 ? PR.BIRCH : q > .9 ? PR.PINE : PR.OAK; break;
        case BIO.HIGH: p = o.h < 25 ? .46 : o.h < 34 ? .20 : .05; p *= smooth(-.6, .1, n2(x * .02 + 90, z * .02)) * .7 + .3; kind = PR.PINE; break;
        case BIO.CANYON: p = .11; kind = q < .3 ? PR.DEADTREE : PR.JUNIPER; break;
        case BIO.FEN: p = o.h > .9 ? .3 : .06; kind = q < .3 ? PR.DEADTREE : PR.WILLOW; break;
        default: p = .34; kind = sp > 0 ? PR.BIRCH : PR.PINE;
      }
      if (h > p) continue;
      const s2 = surface(x + 1.2, z, TT).h - surface(x - 1.2, z, TT).h, s3 = surface(x, z + 1.2, TT).h - surface(x, z - 1.2, TT).h; if (hyp2(s2, s3) / 2.4 > .95) continue;
      out.push([x, z, kind, .78 + .5 * h01(gx, 11, gz + seed), h01(gx, 12, gz + seed)]);
    }
    return out;
  }
  const TT = mkInfo();

  /* ---- one column of land, 8 x 8 m and the whole height of the world ---- */
  const HP = 19, HH = new Float64Array(HP * HP), PO = mkInfo();
  const cA = new Float64Array(256), cK = new Float64Array(256), cR = new Float64Array(256), cW = new Uint8Array(256), cS = new Float64Array(256), cSn = new Float64Array(256), cC = new Float64Array(256), cF = new Float64Array(256), cT = new Uint8Array(256), cSoil = new Float64Array(256), cClay = new Float64Array(256), cY = new Int32Array(256), cO = new Uint8Array(64 * 64);
  const LV = 65, LN = new Float32Array(25 * LV * 4), LC = new Float64Array(LV * 4);
  function column(cx, cz) {
    const S = new Uint8Array(65536), M = new Uint8Array(65536), X0 = cx * CW, Z0 = cz * CW; cO.fill(0);
    let hmax = -99, hmin = 99;
    for (let z = -1; z < 18; z++) for (let x = -1; x < 18; x++) {
      const o = surface(X0 + x * CELL, Z0 + z * CELL, PO); HH[(z + 1) * HP + x + 1] = o.h;
      if (x >= 0 && z >= 0 && x < 16 && z < 16) { const i = z * 16 + x; cA[i] = o.amp; cR[i] = o.rock; cC[i] = o.w[BIO.CANYON]; cF[i] = o.w[BIO.FEN]; cSn[i] = o.w[BIO.HIGH]; cW[i] = o.site; cS[i] = o.riv; }
      if (o.h > hmax) hmax = o.h; if (o.h < hmin) hmin = o.h;
    }
    /* slow noise on a 2 m lattice, filled in between */
    const top = Math.min(LV - 1, Math.ceil((hmax + 9 - YMIN) / 2)), mask = n2(X0 * .006 + 120, Z0 * .006), tubeR = .034 + .030 * smooth(-.55, .15, mask);
    for (let k = 0; k <= top; k++) { const y = YMIN + k * 2; for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) {
      const x = X0 + i * 2, z = Z0 + j * 2, q = ((k * 5 + j) * 5 + i) * 4;
      LN[q] = y > hmin - 14 ? n3(x * .048, y * .058, z * .048) : 0;
      if (y < hmax) { LN[q + 1] = n3(x * .031, y * .050, z * .031); LN[q + 2] = n3(x * .031 + 31.7, y * .050 + 17.3, z * .031 + 9.1); LN[q + 3] = n3(x * .0165 + 80, y * .031, z * .0165 + 5); } else { LN[q + 1] = LN[q + 2] = 1; LN[q + 3] = -1; }
    } }
    const gx4 = cx * 16, gz4 = cz * 16;
    for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
      const i = z * 16 + x, h = HH[(z + 1) * HP + x + 1], wx = X0 + x * CELL, wz = Z0 + z * CELL;
      const sx = HH[(z + 1) * HP + x + 2] - HH[(z + 1) * HP + x], sz = HH[(z + 2) * HP + x + 1] - HH[z * HP + x + 1], sl = hyp2(sx, sz) / (2 * CELL), k1 = 1 / Math.sqrt(1 + sl * sl);
      PO.h = h; PO.riv = cS[i]; PO.w[BIO.HIGH] = cSn[i]; PO.w[BIO.CANYON] = cC[i]; PO.w[BIO.FEN] = cF[i];
      const tm = topMat(PO, sl, wx, wz); cT[i] = tm; cK[i] = sl;
      const amp = cA[i] * (.18 + .82 * smooth(.3, 1.25, sl)), rockA = (.16 + .30 * smooth(.6, 1.4, sl)) * (tm === MT.STONE || tm === MT.REDROCK ? 1 : .22), can = cC[i];
      /* the lattice, squeezed to this one line */
      const fx = x / 4, fz = z / 4, ix = fx | 0, iz = fz | 0, tx = fx - ix, tz = fz - iz, w00 = (1 - tx) * (1 - tz), w10 = tx * (1 - tz), w01 = (1 - tx) * tz, w11 = tx * tz;
      for (let k = 0; k <= top; k++) { const q = ((k * 5 + iz) * 5 + ix) * 4, r = q + 4, s = q + 20, t = q + 24; for (let c = 0; c < 4; c++) LC[k * 4 + c] = LN[q + c] * w00 + LN[r + c] * w10 + LN[s + c] * w01 + LN[t + c] * w11; }
      const n1 = n2(wx * .1, wz * .1), n5 = n2(wx * .021, wz * .021 + 90), soilD = tm === MT.SNOW ? .9 + .3 * n1 : Math.max(.55, 1.45 + .5 * n1), clayD = soilD + Math.max(0, 1.1 + 1.6 * n2(wx * .03 + 7, wz * .03)), wob = 3.2 * n5, hl = h - Math.min(sl, 9) * 2.6, roof = hl < 2 ? 8 + h - hl : 3.6;      // hl: how low the land lies a step to the side. Near a lake a cave must keep away from the bank as well as from the bed
      const yTop = Math.min(NYP - 1, Math.ceil((h + 9 - YMIN) / CELL)), mid = (x & 1) && (z & 1); cY[i] = yTop;
      for (let y = 0; y <= yTop; y++) {
        const wy = YMIN + y * CELL, dep = h - wy, p = y * 256 + i, kf = y / 4, kk = kf | 0, kt = kf - kk, a = kk * 4, b = kk < top ? a + 4 : a;
        let d = dep * k1;
        const tl = TILE[(((y & 63) << 6 | (gz4 + z & 63)) << 6) | (gx4 + x & 63)] / 127;
        if (dep < 11 && dep > -9) {
          let on = LC[a] + (LC[b] - LC[a]) * kt; on *= amp; if (dep < 0 && on > 0) on *= Math.max(0, 1 + dep / 8) * .8;
          d += on + tl * rockA;
          if (can > .3 && sl > .5) { const q = wy * .62 + n5 * .8, f = q - Math.floor(q); d += (f < .55 ? .42 : -.42) * can * smooth(.5, 1.2, sl); }
        }
        if (mid && (y & 1) && wy < 0) cO[(y >> 1) * 64 + (z >> 1) * 8 + (x >> 1)] = d < 0 ? 1 : 0;
        if (dep > 1) {
          const c1 = LC[a + 1] + (LC[b + 1] - LC[a + 1]) * kt, c2 = LC[a + 2] + (LC[b + 2] - LC[a + 2]) * kt, c3 = LC[a + 3] + (LC[b + 3] - LC[a + 3]) * kt;
          let cv = (Math.sqrt(c1 * c1 + c2 * c2) - tubeR - .022 * smooth(-5, -45, wy)) * 36;
          const cb = (.74 - .20 * smooth(-6, -46, wy) - c3) * 34; if (cb < cv) cv = cb;
          cv += tl * .55; const rf = (roof - dep) * .9; if (cv < rf) cv = rf;
          if (cv < d) d = cv;
        }
        if (d <= -1) continue;
        S[p] = d >= .992 ? 255 : Math.round(128 + d * 128);
        /* what is it made of */
        let m; const ly = wy + wob;
        if (dep < soilD && ly > -14) m = tm;
        else if (tm === MT.SNOW && dep < soilD + .8) m = MT.STONE;
        else if (dep < clayD && ly > -10 && tm !== MT.STONE && tm !== MT.REDROCK && tm !== MT.SNOW) m = MT.CLAY;
        else if (can > .5 && ly > -7) m = MT.REDROCK;
        else if (ly > -17) m = (tl > .33 && ly > -12 && BLOB[(((y & 63) << 6 | (gz4 + z + 20 & 63)) << 6) | (gx4 + x + 9 & 63)] > 55) ? MT.CLAY : MT.STONE;
        else if (ly > -35) m = MT.SLATE; else m = MT.BASALT;
        if (y <= 2) { m = MT.BEDROCK; S[p] = 255; }
        M[p] = m;
      }
    }
    carveMouths(S, cx, cz); placeOre(S, M, cx, cz); placeHall(S, M, cx, cz);
    const W = new Uint8Array(8 * 8 * YH);              // water and lava in 1 m cells: 8 = full, 16+ = lava
    for (let z = 0; z < 8; z++) for (let x = 0; x < 8; x++) {
      const i = (z * 2 + 1) * 16 + x * 2 + 1;
      /* what is open to the outside below the line is lake; what is open because of a cave is not */
      for (let y = -40; y < 0; y++) { const iy = (y - YMIN) * 2 + 1; if (S[iy * 256 + i] < 128 && (iy > cY[i] || cO[(iy >> 1) * 64 + z * 8 + x])) W[(y - YMIN) * 64 + z * 8 + x] = 8; }
      for (let y = YMIN; y < LAVA_Y; y++) { const p = ((y - YMIN) * 2 + 1) * 256 + i; if (S[p] < 128) W[(y - YMIN) * 64 + z * 8 + x] = 24; }
    }
    const H = new Float32Array(17 * 17); for (let z = 0; z < 17; z++) for (let x = 0; x < 17; x++) H[z * 17 + x] = HH[(z + 1) * HP + x + 1];
    surface(X0 + 4, Z0 + 4, PO);
    return { cx, cz, S, M, W, H, b: PO.b, props: scatter(cx, cz, S, M, W) };
  }
  function carveMouths(S, cx, cz) {
    const X0 = cx * CW, Z0 = cz * CW, gx = Math.floor((X0 + 4) / MG), gz = Math.floor((Z0 + 4) / MG);
    for (let j = gz - 1; j <= gz + 1; j++) for (let i = gx - 1; i <= gx + 1; i++) for (const P of mouthPrims(i, j)) {
      const [ax, ay, az, bx, by, bz, ra, rb] = P, R = Math.max(ra, rb) + 1.4;
      const x0 = Math.max(0, Math.ceil((Math.min(ax, bx) - R - X0) / CELL)), x1 = Math.min(15, Math.floor((Math.max(ax, bx) + R - X0) / CELL)); if (x0 > x1) continue;
      const z0 = Math.max(0, Math.ceil((Math.min(az, bz) - R - Z0) / CELL)), z1 = Math.min(15, Math.floor((Math.max(az, bz) + R - Z0) / CELL)); if (z0 > z1) continue;
      const y0 = Math.max(4, Math.ceil((Math.min(ay, by) - R - YMIN) / CELL)), y1 = Math.min(NYP - 1, Math.floor((Math.max(ay, by) + R - YMIN) / CELL));
      const ux = bx - ax, uy = by - ay, uz = bz - az, uu = ux * ux + uy * uy + uz * uz;
      for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
        const px = X0 + x * CELL - ax, py = YMIN + y * CELL - ay, pz = Z0 + z * CELL - az; let t = (px * ux + py * uy + pz * uz) / uu; t = t < 0 ? 0 : t > 1 ? 1 : t;
        const qx = px - ux * t, qy = py - uy * t, qz = pz - uz * t, d = Math.sqrt(qx * qx + qy * qy * 1.25 + qz * qz) - (ra + (rb - ra) * t) + TILE[(((y & 63) << 6 | (cz * 16 + z & 63)) << 6) | (cx * 16 + x & 63)] / 127 * .6;
        if (d < 1) { const s = d <= -1 ? 0 : Math.round(128 + d * 128), p = (y * 16 + z) * 16 + x; if (s < S[p]) S[p] = s; }
      }
    }
  }
  const PK = [0, 0, 0, 0];
  function placeOre(S, M, cx, cz) {
    const X0 = cx * CW, Z0 = cz * CW;
    for (let ix = Math.floor((X0 - 4) / 16); ix <= Math.floor((X0 + 12) / 16); ix++) for (let iz = Math.floor((Z0 - 4) / 16); iz <= Math.floor((Z0 + 12) / 16); iz++) for (let iy = -4; iy < 4; iy++) {
      const t = pocket(ix, iy, iz, PK); if (!t) continue; const [px, py, pz, r] = PK, R = r + .9;
      const x0 = Math.max(0, Math.ceil((px - R - X0) / CELL)), x1 = Math.min(15, Math.floor((px + R - X0) / CELL)), z0 = Math.max(0, Math.ceil((pz - R - Z0) / CELL)), z1 = Math.min(15, Math.floor((pz + R - Z0) / CELL)); if (x0 > x1 || z0 > z1) continue;
      const y0 = Math.max(4, Math.ceil((py - R - YMIN) / CELL)), y1 = Math.min(NYP - 1, Math.floor((py + R - YMIN) / CELL));
      for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
        const p = (y * 16 + z) * 16 + x, m = M[p]; if (m !== MT.STONE && m !== MT.SLATE && m !== MT.BASALT && m !== MT.REDROCK && m !== MT.CLAY) continue;
        const d = hyp3(X0 + x * CELL - px, (YMIN + y * CELL - py) * 1.25, Z0 + z * CELL - pz) / r; if (1 - d + BLOB[(((y & 63) << 6 | (cz * 16 + z & 63)) << 6) | (cx * 16 + x & 63)] / 127 * .75 > .34) M[p] = t;
      }
    }
  }
  /* the shaft under the Old Ring and the hall at the bottom of it, inside a shell nothing can break */
  function placeHall(S, M, cx, cz) {
    const X0 = cx * CW, Z0 = cz * CW; if (Math.abs(X0 + 4) > 56 || Math.abs(Z0 + 4) > 56) return;
    for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
      const wx = X0 + x * CELL, wz = Z0 + z * CELL, rs = hyp2(wx, wz), hx = wx - hall.x, hz = wz - hall.z, rh = hyp2(hx, hz);
      if (rs > SHAFT_R + 2.6 && rh > HALL.rx + HALL.shell + 1) continue;
      const top = Math.floor((ringH + .3 - YMIN) / CELL);
      for (let y = 3; y <= top; y++) {
        const wy = YMIN + y * CELL, p = (y * 16 + z) * 16 + x, tl = tileAt(cx * 16 + x, y, cz * 16 + z);
        const e = hyp3(hx / HALL.rx, (wy - HALL.y) / HALL.ry, hz / HALL.rx), dome = (e - 1) * HALL.ry + tl * .5;                  // minus inside
        const moat = smooth(20.5, 23, rh) * (1 - smooth(25.6, 26.6, rh)), fl = HALL.floor - 3.6 * moat + tl * .16 * (rs > 5 ? 1 : 0);
        const inHall = Math.max(dome, fl - wy), sh = wy > HALL.y ? rs - SHAFT_R + tl * .12 : 1e9, d = Math.min(inHall, sh);        // open space
        const shell = Math.min(dome - HALL.shell, rs - SHAFT_R - 1.7);
        if (shell > 0) continue;
        S[p] = d >= 1 ? 255 : d <= -1 ? 0 : Math.round(128 + d * 128);
        M[p] = inHall < 1.4 && rh > SHAFT_R ? MT.HEARTROCK : MT.SEALROCK; if (y <= 3) { S[p] = 255; M[p] = MT.BEDROCK; }
      }
    }
  }

  /* ---- ground scatter: trees, plants, loose stones, and what grows in caves ---- */
  const TL = [], SI = mkInfo();
  function groundY(S, x, z, from) {                    // height of the first solid ground going down, x and z inside the column in grid steps
    const xi = clamp(Math.round(x), 0, 15), zi = clamp(Math.round(z), 0, 15), i = zi * 16 + xi;
    for (let y = Math.min(NYP - 2, from); y > 3; y--) { const s = S[y * 256 + i]; if (s >= 128) { const u = S[(y + 1) * 256 + i]; return YMIN + (y + (s - 128) / Math.max(1, s - u)) * CELL; } }
    return -99;
  }
  function scatter(cx, cz, S, M, W) {
    const out = [], X0 = cx * CW, Z0 = cz * CW, r = mulberry32(hash3(cx, cz, seed + 5));
    const add = (kind, x, y, z, sc, sd) => out.push(x, y, z, kind, r() * TAU, sc, sd === undefined ? r() : sd, 0);
    const matAt = (x, y, z) => M[(clamp(Math.round((y - YMIN) / CELL - .6), 0, NYP - 1) * 16 + clamp(Math.round((z - Z0) / CELL), 0, 15)) * 16 + clamp(Math.round((x - X0) / CELL), 0, 15)];
    treesIn(cx, cz, TL);
    for (const [x, z, kind, sc, sd] of TL) { const y = groundY(S, (x - X0) / CELL, (z - Z0) / CELL, NYP - 2), m = matAt(x, y, z); if (y > .5 && (m === MT.SOIL || m === MT.SNOW || m === MT.SAND || m === MT.PEAT)) add(kind, x, y - .12, z, sc, sd); }
    const ntree = out.length / 8, o = surface(X0 + 4, Z0 + 4, SI), b = o.b, site = o.site;
    const tryAt = (p, kind, sc0, sc1, ok) => { let n = p; while (n > 0) { if (r() < n) { const x = X0 + .3 + r() * 7.4, z = Z0 + .3 + r() * 7.4, y = groundY(S, (x - X0) / CELL, (z - Z0) / CELL, NYP - 2), m = matAt(x, y, z), sc = sc0 + r() * (sc1 - sc0); if (y > -20 && ok(y, m, x, z)) add(kind, x, y, z, sc); } n -= 1; } };
    const dry = y => y > .25, grow = (y, m) => dry(y) && (m === MT.SOIL || m === MT.PEAT);
    if (!site) {
      const wood = b === BIO.FOREST ? 1 : b === BIO.HIGH ? .5 : b === BIO.MEADOW ? .35 : .2;
      tryAt(b === BIO.CANYON ? .12 : .30 + .75 * wood, PR.BUSH, .7, 1.4, grow);
      tryAt([.20, .26, .14, .05, .14, .22][b], PR.BERRY, .8, 1.15, grow);
      tryAt([.25, 2.6, 1.0, 0, 1.2, .5][b], PR.FERN, .7, 1.3, grow);
      tryAt([.16, .13, .12, .10, .22, .12][b], PR.HERB, .8, 1.1, grow);
      tryAt([.03, .42, .16, 0, .22, .05][b], PR.MUSHROOM, .7, 1.2, grow);
      tryAt(ntree ? .55 : [.18, .3, .12, .16, .18, .22][b], PR.STICKS, .8, 1.1, dry);
      tryAt([.26, .20, .30, .34, .12, .30][b], PR.FLINT, .8, 1.1, dry);
      tryAt([.30, .30, .9, .7, .1, .4][b], PR.PEBBLES, .7, 1.5, y => y > -1.5);
      tryAt([.02, .14, .05, .02, .07, .05][b], PR.LOG, .8, 1.2, grow);
      tryAt([.02, .10, .04, 0, .05, .03][b], PR.STUMP, .8, 1.2, grow);
      if (b === BIO.CANYON) tryAt(.34, PR.CACTUS, .7, 1.3, (y, m) => dry(y) && (m === MT.SAND || m === MT.SOIL));
      if (b === BIO.CANYON) tryAt(.035, PR.BONES, .8, 1.2, dry);
      tryAt(b === BIO.FEN ? 5.5 : 1.6, PR.REED, .7, 1.25, (y, m) => y > -1.1 && y < .35 && m !== MT.STONE && o.riv < .8);
    }
    /* below ground: look down a few lines for cave floors and roofs */
    for (let q = 0; q < 9; q++) {
      const xi = 1 + Math.floor(r() * 14), zi = 1 + Math.floor(r() * 14), i = zi * 16 + xi, hy = HH[(zi + 1) * HP + xi + 1], x = X0 + xi * CELL, z = Z0 + zi * CELL, y1 = Math.min(NYP - 6, Math.floor((hy - 4.5 - YMIN) / CELL));
      if (hyp2(x - hall.x, z - hall.z) < HALL.rx + 3 || hyp2(x, z) < SHAFT_R + 2) continue;
      for (let y = 8; y < y1; y++) {
        const s = S[y * 256 + i], u = S[(y + 1) * 256 + i]; if ((s >= 128) === (u >= 128)) continue;
        const wy = YMIN + (y + (128 - s) / (u - s)) * CELL; if (wy < LAVA_Y + 1) continue;
        const wc = W[clamp(Math.floor(wy + .5 - YMIN), 0, YH - 1) * 64 + (zi >> 1) * 8 + (xi >> 1)]; if (wc) continue;
        const e = r();
        if (s >= 128) {
          if (S[(y + 4) * 256 + i] >= 128) continue;
          if (wy > -34 && e < .13) add(PR.GLOWCAP, x, wy, z, .7 + r() * .8);
          else if (wy < -12 && e < .13 + .10 * smooth(-12, -34, wy)) add(PR.CRYSTAL, x, wy - .1, z, .7 + r() * .9);
          else if (e < .34) add(PR.STALAG, x, wy - .15, z, .5 + r() * 1.1, 1);
          else if (e < .37) add(PR.MUSHROOM, x, wy, z, .8 + r() * .5);
          else if (e < .375) add(PR.BONES, x, wy, z, .8 + r() * .4);
        } else {
          if (wy > hy - 11 && e < .5) add(PR.ROOTS, x, wy + .1, z, .7 + r() * .9);
          else if (e < .32) add(PR.STALAG, x, wy + .15, z, .5 + r() * 1.2, -1);
        }
      }
    }
    return new Float32Array(out);
  }

  return { seed, n2, n3, fbm, surface, mkInfo, topMat, tint, column, treesIn, mouthPrims, pocket, LAIRS, hall, ringH, cellOf, MG, groundY };
}

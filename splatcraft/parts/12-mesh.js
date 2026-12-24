/* =========================================================================
   Core part 4: from the field to something you can see.
   meshChunk() turns one 8 m cube of the field into
     - a smooth closed surface (surface nets), 24 bytes a corner
     - grass clumps, 16 bytes each, in three tiers (a prefix of the list is an even thinning)
     - dabs: small painted splats that lie on or stand off the surface, 20 bytes each, two tiers
   It reads a padded copy of the field, 4 grid points wider on every side.
   ========================================================================= */
const PAD = 4, PD = 24, PD2 = PD * PD, PD3 = PD * PD * PD;
const QP = 65535 / 10;                                  // positions are stored as (p + 1 m) * QP in 16 bits
const CLS = { GRASS: 0, EARTH: 1, FINE: 2, CLAY: 3, ROCK: 4, SHALE: 5, BRICK: 6, ORE: 7 };
const MCLS = new Uint8Array(32);
(function () { const C = CLS; for (const [k, c] of [['SOIL', C.EARTH], ['DIRT', C.EARTH], ['SAND', C.FINE], ['GRAVEL', C.EARTH], ['CLAY', C.CLAY], ['PEAT', C.EARTH], ['SNOW', C.FINE], ['REDROCK', C.ROCK], ['STONE', C.ROCK], ['SLATE', C.SHALE], ['BASALT', C.SHALE], ['HEARTROCK', C.SHALE], ['COAL', C.ROCK], ['COPPER', C.ROCK], ['IRON', C.SHALE], ['EMBER', C.SHALE], ['BRICK', C.BRICK], ['SEALROCK', C.ROCK], ['BEDROCK', C.SHALE], ['MOSSY', C.ROCK]]) MCLS[MT[k]] = c; })();
const MORE = new Uint8Array(32); MORE[MT.COAL] = 90; MORE[MT.COPPER] = 200; MORE[MT.IRON] = 170; MORE[MT.EMBER] = 255;

const EA = [], EB = [], CO = [];
for (let i = 0; i < 8; i++) CO.push(i & 1, (i >> 1) & 1, (i >> 2) & 1);
for (let i = 0; i < 8; i++) for (const bit of [1, 2, 4]) if (!(i & bit)) { EA.push(i); EB.push(i | bit); }
const COFF = [0, 1, PD2, PD2 + 1, PD, PD + 1, PD2 + PD, PD2 + PD + 1];    // corner bit 1 = x, 2 = y, 4 = z

const MV = 5200, vbuf = new ArrayBuffer(MV * 24), v16 = new Uint16Array(vbuf), v8 = new Uint8Array(vbuf), vs8 = new Int8Array(vbuf), ibuf = new Uint16Array(32000);
const GCAP = 6000, DCAP = 5000;
const gB = [0, 1, 2].map(() => new ArrayBuffer(GCAP * 16)), g16 = gB.map(b => new Uint16Array(b)), g8 = gB.map(b => new Uint8Array(b)), gs8 = gB.map(b => new Int8Array(b)), gN = [0, 0, 0];
const dB = [0, 1].map(() => new ArrayBuffer(DCAP * 20)), d16 = dB.map(b => new Uint16Array(b)), d8 = dB.map(b => new Uint8Array(b)), ds8 = dB.map(b => new Int8Array(b)), dN = [0, 0];
const vIdx = new Int16Array(17 * 17 * 17), cs8 = new Int32Array(8), mcol = [0, 0, 0, 0], tc = [new Float64Array(4), new Float64Array(4), new Float64Array(4), new Float64Array(4)], tt = [0, 0, 0, 0];
const b255 = v => v <= 0 ? 0 : v >= 1 ? 255 : (v * 255 + .5) | 0;
let msd = 1;
function mr() { msd = msd + 0x6D2B79F5 | 0; let t = Math.imul(msd ^ msd >>> 15, 1 | msd); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }

function putGrass(t, x, y, z, h, type, lx, lz, rot, col, k, ao) {
  const i = gN[t]; if (i >= GCAP) return; gN[t] = i + 1; const a = i * 8, b = i * 16;
  g16[t][a] = (x + 1) * QP; g16[t][a + 1] = (y + 1) * QP; g16[t][a + 2] = (z + 1) * QP; g8[t][b + 6] = b255(h / 2); g8[t][b + 7] = type;
  gs8[t][b + 8] = clamp(lx * 127, -127, 127); gs8[t][b + 9] = clamp(lz * 127, -127, 127); g8[t][b + 10] = rot * 255; g8[t][b + 11] = b255(ao);
  g8[t][b + 12] = b255(col[0] * k); g8[t][b + 13] = b255(col[1] * k); g8[t][b + 14] = b255(col[2] * k); g8[t][b + 15] = (mr() * 255) | 0;
}
/* kind: 0 flat stroke, 1 round nugget, 2 petal or leaf that sways, 3 glow */
function putDab(t, x, y, z, size, asp, nx, ny, nz, rot, r, g, b, em, kind, sway, ao) {
  const i = dN[t]; if (i >= DCAP) return; dN[t] = i + 1; const a = i * 10, q = i * 20;
  d16[t][a] = (x + 1) * QP; d16[t][a + 1] = (y + 1) * QP; d16[t][a + 2] = (z + 1) * QP; d8[t][q + 6] = b255(size / .5); d8[t][q + 7] = b255(asp);
  ds8[t][q + 8] = nx * 127; ds8[t][q + 9] = ny * 127; ds8[t][q + 10] = nz * 127; ds8[t][q + 11] = (rot * 255 - 128) | 0;
  d8[t][q + 12] = b255(r); d8[t][q + 13] = b255(g); d8[t][q + 14] = b255(b); d8[t][q + 15] = b255(em);
  d8[t][q + 16] = kind; d8[t][q + 17] = b255(sway); d8[t][q + 18] = b255(ao); d8[t][q + 19] = (mr() * 255) | 0;
}
const FLOWERS = [[.96, .94, .88], [.98, .82, .22], [.62, .45, .88], [.93, .42, .40], [.45, .58, .95], [.98, .62, .25]];

function meshChunk(P, Q, cx, sy, cz, gen) {
  const X0 = cx * CW, Y0 = YMIN + sy * CW, Z0 = cz * CW, gx0 = cx * 16, gy0 = sy * 16, gz0 = cz * 16;
  let nv = 0, ni = 0; gN[0] = gN[1] = gN[2] = 0; dN[0] = dN[1] = 0; vIdx.fill(-1);
  /* colour of the grass and height of the untouched ground at the four corners */
  const SI = meshChunk.si || (meshChunk.si = gen.mkInfo()); meshChunk.gen = gen;
  const hc = [0, 0, 0, 0], wc = [0, 0, 0, 0]; for (let k = 0; k < 4; k++) { const x = X0 + (k & 1) * CW, z = Z0 + (k >> 1) * CW; gen.surface(x, z, SI); hc[k] = SI.h; wc[k] = SI.w[BIO.FOREST]; const bio = SI.b; gen.tint(x, z, tc[k]); if (k === 0) meshChunk.b = bio; }
  const bio = meshChunk.b;
  const fs = (x, y, z) => {                             // the padded field at any point, in grid steps from the cube's corner
    x += PAD; y += PAD; z += PAD; const x0 = x | 0, y0 = y | 0, z0 = z | 0, a = x - x0, b = y - y0, c = z - z0, i = (y0 * PD + z0) * PD + x0;
    const p = P[i] + (P[i + 1] - P[i]) * a, q = P[i + PD] + (P[i + PD + 1] - P[i + PD]) * a, r = P[i + PD2] + (P[i + PD2 + 1] - P[i + PD2]) * a, s = P[i + PD2 + PD] + (P[i + PD2 + PD + 1] - P[i + PD2 + PD]) * a;
    const e = p + (q - p) * c, f = r + (s - r) * c; return e + (f - e) * b;
  };
  let bx0 = 99, by0 = 99, bz0 = 99, bx1 = -99, by1 = -99, bz1 = -99;
  for (let y = -1; y < 16; y++) for (let z = -1; z < 16; z++) {
    let i = ((y + PAD) * PD + z + PAD) * PD + PAD - 1;
    for (let x = -1; x < 16; x++, i++) {
      let mask = 0; for (let k = 0; k < 8; k++) if (P[i + COFF[k]] >= 128) mask |= 1 << k;
      if (mask === 0 || mask === 255) continue;
      for (let k = 0; k < 8; k++) cs8[k] = P[i + COFF[k]];
      let px = 0, py = 0, pz = 0, ne = 0;
      for (let e = 0; e < 12; e++) {
        const a = cs8[EA[e]], b = cs8[EB[e]]; if ((a >= 128) === (b >= 128)) continue;
        const t = (128 - a) / (b - a), ia = EA[e] * 3, ib = EB[e] * 3;
        px += CO[ia] + t * (CO[ib] - CO[ia]); py += CO[ia + 1] + t * (CO[ib + 1] - CO[ia + 1]); pz += CO[ia + 2] + t * (CO[ib + 2] - CO[ia + 2]); ne++;
      }
      px = x + px / ne; py = y + py / ne; pz = z + pz / ne;
      let nx = fs(px - .8, py, pz) - fs(px + .8, py, pz), ny = fs(px, py - .8, pz) - fs(px, py + .8, pz), nz = fs(px, py, pz - .8) - fs(px, py, pz + .8);
      let l = Math.sqrt(nx * nx + ny * ny + nz * nz);
      if (l < 6) { nx = (cs8[0] + cs8[2] + cs8[4] + cs8[6]) - (cs8[1] + cs8[3] + cs8[5] + cs8[7]); ny = (cs8[0] + cs8[1] + cs8[4] + cs8[5]) - (cs8[2] + cs8[3] + cs8[6] + cs8[7]); nz = (cs8[0] + cs8[1] + cs8[2] + cs8[3]) - (cs8[4] + cs8[5] + cs8[6] + cs8[7]); l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1; }
      nx /= l; ny /= l; nz /= l;
      /* two leading materials around this corner */
      let m1 = 0, m2 = 0, w1 = 0, w2 = 0;
      for (let k = 0; k < 8; k++) { if (cs8[k] < 128) continue; const m = Q[i + COFF[k]], w = cs8[k] - 110; if (m === m1) w1 += w; else if (m === m2) w2 += w; else if (!m1) { m1 = m; w1 = w; } else if (!m2) { m2 = m; w2 = w; } }
      if (w2 > w1) { let t = m1; m1 = m2; m2 = t; t = w1; w1 = w2; w2 = t; } const f2 = m2 ? w2 / (w1 + w2) : 0;
      /* light that the shape itself takes away */
      let tx, ty, tz; if (Math.abs(ny) < .9) { tx = nz; ty = 0; tz = -nx; } else { tx = 0; ty = -nz; tz = ny; } const tl = 1 / Math.sqrt(tx * tx + ty * ty + tz * tz); tx *= tl; ty *= tl; tz *= tl;
      const ux = ny * tz - nz * ty, uy = nz * tx - nx * tz, uz = nx * ty - ny * tx; let occ = 0;
      for (let k = 0; k < 5; k++) {
        let dx = nx, dy = ny, dz = nz; if (k === 1) { dx += tx; dy += ty; dz += tz; } else if (k === 2) { dx -= tx; dy -= ty; dz -= tz; } else if (k === 3) { dx += ux; dy += uy; dz += uz; } else if (k === 4) { dx -= ux; dy -= uy; dz -= uz; }
        const q = k ? .7071 : 1; dx *= q; dy *= q; dz *= q;
        const a = fs(px + dx * 1.5, py + dy * 1.5, pz + dz * 1.5), b = fs(px + dx * 3, py + dy * 3, pz + dz * 3);
        occ += clamp((a - 96) / 90, 0, 1) + .8 * clamp((b - 110) / 80, 0, 1);
      }
      const ao = clamp(1 - occ / 9 * 1.35, .12, 1);
      const wx = X0 + px * CELL, wy = Y0 + py * CELL, wz = Z0 + pz * CELL, u = (px * CELL) / CW, v = (pz * CELL) / CW, w00 = (1 - u) * (1 - v), w10 = u * (1 - v), w01 = (1 - u) * v, w11 = u * v;
      const hh = hc[0] * w00 + hc[1] * w10 + hc[2] * w01 + hc[3] * w11, sky = smooth(-10, -2.5, wy - hh);
      for (let k = 0; k < 4; k++) tt[k] = tc[0][k] * w00 + tc[1][k] * w10 + tc[2][k] * w01 + tc[3][k] * w11;
      const n1 = tileAt(gx0 + x, gy0 + y, gz0 + z), n2 = BLOB[(((gy0 + y >> 1) & 63) << 6 | ((gz0 + z >> 1) & 63)) << 6 | ((gx0 + x >> 1) & 63)] / 127;
      const gr = smooth(.52, .74, ny) * smooth(.12, .4, sky);
      matColor(m1, ny, wx, wy, wz, n1, n2, gr, sky); let cr = mcol[0], cg = mcol[1], cb = mcol[2], em = mcol[3];
      if (f2 > .02) { matColor(m2, ny, wx, wy, wz, n1, n2, gr, sky); cr = lerp(cr, mcol[0], f2); cg = lerp(cg, mcol[1], f2); cb = lerp(cb, mcol[2], f2); em = lerp(em, mcol[3], f2); }
      if (wy < .42 && wy > -3 && sky > .3) { const k = lerp(1, .66, smooth(.42, .05, wy)); cr *= k; cg *= k; cb *= k * 1.02; }
      const o = nv * 12, q = nv * 24; if (nv >= MV) continue;
      v16[o] = (px * CELL + 1) * QP; v16[o + 1] = (py * CELL + 1) * QP; v16[o + 2] = (pz * CELL + 1) * QP; v8[q + 6] = b255(ao); v8[q + 7] = b255(sky);
      vs8[q + 8] = nx * 127; vs8[q + 9] = ny * 127; vs8[q + 10] = nz * 127; vs8[q + 11] = 0;
      v8[q + 12] = b255(cr); v8[q + 13] = b255(cg); v8[q + 14] = b255(cb); v8[q + 15] = b255(em);
      for (let k = 16; k < 24; k++) v8[q + k] = 0;
      const c1 = (m1 === MT.SOIL) && gr > .5 ? CLS.GRASS : MCLS[m1], c2 = (m2 === MT.SOIL) && gr > .5 ? CLS.GRASS : MCLS[m2];
      if (m2 && c2 !== c1) { v8[q + 16 + c1] = b255(1 - f2); v8[q + 16 + c2] = b255(f2); } else v8[q + 16 + c1] = 255;
      if (MORE[m1]) v8[q + 23] = MORE[m1] * (1 - f2) + MORE[m2] * f2; else if (MORE[m2]) v8[q + 23] = MORE[m2] * f2;
      vIdx[((y + 1) * 17 + z + 1) * 17 + x + 1] = nv++;
      const lx = px * CELL, ly = py * CELL, lz = pz * CELL; if (lx < bx0) bx0 = lx; if (lx > bx1) bx1 = lx; if (ly < by0) by0 = ly; if (ly > by1) by1 = ly; if (lz < bz0) bz0 = lz; if (lz > bz1) bz1 = lz;
      if (x < 0 || y < 0 || z < 0) continue;
      msd = hash3(gx0 + x, gy0 + y, gz0 + z);
      dress(lx, ly, lz, wx, wy, wz, nx, ny, nz, tx, ty, tz, ux, uy, uz, m1, gr, sky, ao, cr, cg, cb, n1, n2, bio, wc[0] * w00 + wc[1] * w10 + wc[2] * w01 + wc[3] * w11, hh);
    }
  }
  if (!nv) return null;
  const at = (x, y, z) => vIdx[((y + 1) * 17 + z + 1) * 17 + x + 1];
  for (let y = 0; y < 16; y++) for (let z = 0; z < 16; z++) {
    let i = ((y + PAD) * PD + z + PAD) * PD + PAD;
    for (let x = 0; x < 16; x++, i++) {
      const s = P[i] >= 128, sx = P[i + 1] >= 128, syy = P[i + PD2] >= 128, sz = P[i + PD] >= 128;
      if (s !== sx) { const a = at(x, y - 1, z - 1), b = at(x, y, z - 1), c = at(x, y, z), d = at(x, y - 1, z); ni = quad(ni, a, b, c, d, s); }
      if (s !== syy) { const a = at(x - 1, y, z - 1), b = at(x - 1, y, z), c = at(x, y, z), d = at(x, y, z - 1); ni = quad(ni, a, b, c, d, s); }
      if (s !== sz) { const a = at(x - 1, y - 1, z), b = at(x, y - 1, z), c = at(x, y, z), d = at(x - 1, y, z); ni = quad(ni, a, b, c, d, s); }
    }
  }
  if (!ni) return null;
  const cat = (bufs, ns, st) => { const n = ns.reduce((a, b) => a + b, 0), out = new Uint8Array(n * st); let o = 0; ns.forEach((c, k) => { out.set(new Uint8Array(bufs[k], 0, c * st), o); o += c * st; }); return out.buffer; };
  return { vb: vbuf.slice(0, nv * 24), ib: ibuf.slice(0, ni).buffer, nv, ni, gb: cat(gB, gN, 16), gn: [gN[0], gN[1], gN[2]], db: cat(dB, dN, 20), dn: [dN[0], dN[1]], box: [X0 + bx0, Y0 + by0, Z0 + bz0, X0 + bx1, Y0 + by1, Z0 + bz1] };
}
function quad(n, a, b, c, d, s) {
  if (a < 0 || b < 0 || c < 0 || d < 0 || n > 31990) return n;
  if (s) { ibuf[n] = a; ibuf[n + 1] = b; ibuf[n + 2] = c; ibuf[n + 3] = a; ibuf[n + 4] = c; ibuf[n + 5] = d; } else { ibuf[n] = a; ibuf[n + 1] = c; ibuf[n + 2] = b; ibuf[n + 3] = a; ibuf[n + 4] = d; ibuf[n + 5] = c; }
  return n + 6;
}

/* the colour of a material at one point, before light (sRGB, 0..1); alpha = how much it glows */
function matColor(m, ny, x, y, z, n1, n2, gr, sky) {
  let r, g, b, e = 0; const c = MATS[m].col; r = c[0]; g = c[1]; b = c[2];
  switch (m) {
    case MT.SOIL: { const k = .92 + .2 * n1; r *= k; g *= k; b *= k; if (gr > 0) { const q = .93 + .13 * n1 + .10 * n2; r = lerp(r, tt[0] * q, gr); g = lerp(g, tt[1] * q, gr); b = lerp(b, tt[2] * q, gr); } break; }
    case MT.DIRT: case MT.PEAT: { const k = .92 + .28 * n1; r *= k; g *= k; b *= k; break; }
    case MT.SAND: { const k = .95 + .08 * n2 + .05 * n1; r *= k; g *= k; b *= k; break; }
    case MT.GRAVEL: { const k = .85 + .45 * n1; r *= k; g *= k; b *= k; break; }
    case MT.CLAY: { const q = .5 + .5 * Math.sin(y * 4.2 + n2 * 2), k = .9 + .18 * n1; r = lerp(r, .68, q * .45) * k; g = lerp(g, .52, q * .4) * k; b = lerp(b, .40, q * .4) * k; break; }
    case MT.SNOW: { const k = .97 + .05 * n2; r *= k; g *= k; break; }
    case MT.REDROCK: {
      const t = y * .62 + n2 * .35, q = fract(t), w = Math.floor(t), h = h01(w, 3, 7), k = .9 + .16 * n1;
      if (h < .3) { r = .80; g = .52; b = .33; } else if (h < .55) { r = .56; g = .25; b = .16; } else if (h < .68) { r = .86; g = .66; b = .47; }
      if (q > .86) { r *= .8; g *= .76; b *= .74; } r *= k; g *= k; b *= k; break;
    }
    case MT.STONE: case MT.MOSSY: {
      const k = .88 + .26 * n1 + .06 * Math.sin(y * 2.1 + n2 * 3); r *= k * (1.02 + .05 * n2); g *= k; b *= k * (1 - .05 * n2);
      const mo = (m === MT.MOSSY ? .75 : smooth(.1, .5, n2 + .12) * .85) * smooth(.45, .8, ny) * smooth(.2, .5, sky); r = lerp(r, .25, mo); g = lerp(g, .33, mo); b = lerp(b, .13, mo); break;
    }
    case MT.SLATE: { const k = .86 + .20 * Math.sin(y * 5.2 + n2 * 4) * .6 + .2 * n1; r *= k; g *= k; b *= k * 1.03; break; }
    case MT.BASALT: { const k = .9 + .35 * n1; r *= k; g *= k; b *= k; break; }
    case MT.HEARTROCK: { const v = smooth(.42, .0, Math.abs(n2)), q = .72 + .4 * n1; r = r * q; g = g * q; b = b * q; e = v * v * .8; break; }
    case MT.EMBER: { const v = smooth(-.3, .5, n1); r = lerp(.24, r, v); g = lerp(.12, g, v); b = lerp(.11, b, v); e = .25 + .75 * v; break; }
    case MT.COPPER: { const v = smooth(-.2, .35, n1); r = lerp(.42, .20, v); g = lerp(.44, .60, v); b = lerp(.40, .45, v); break; }
    case MT.IRON: { const v = smooth(-.2, .35, n1); r = lerp(.30, .66, v); g = lerp(.31, .36, v); b = lerp(.33, .22, v); break; }
    case MT.COAL: { const k = .7 + .5 * n1; r *= k; g *= k; b *= k; break; }
    case MT.SEALROCK: { const k = .9 + .2 * n1; r *= k; g *= k; b *= k; break; }
    default: { const k = .92 + .2 * n1; r *= k; g *= k; b *= k; }
  }
  mcol[0] = r; mcol[1] = g; mcol[2] = b; mcol[3] = e;
}

/* what grows or lies on one surface cell */
const GT = [0, 0, 0];
function dress(x, y, z, wx, wy, wz, nx, ny, nz, tx, ty, tz, ux, uy, uz, m, gr, sky, ao, r, g, b, n1, n2, bio, forest, hh) {
  const rx = (s) => { const a = (mr() - .5) * s, c = (mr() - .5) * s; return [x + tx * a + ux * c, y + ty * a + uy * c, z + tz * a + uz * c]; };
  if (m === MT.SOIL && gr > .55 && wy > .12) {
    const tall = smooth(.15, .6, n2 * .7 + tileAt(wx * .5 | 0, 9, wz * .5 | 0) * .6), dryC = bio === BIO.CANYON;
    let base = dryC ? .20 : bio === BIO.FEN ? .34 : bio === BIO.HIGH ? .17 : bio === BIO.FOREST ? .19 : .20; base *= 1 + tall * (bio === BIO.MEADOW || bio === BIO.FEN ? .75 : .4);
    if (dryC && n2 < -.05) base = 0; if (forest > .5 && n1 < -.25) base *= .4;
    if (base > 0) {
      GT[0] = r * 1.06; GT[1] = g * 1.10; GT[2] = b * .98;
      for (let k = 0; k < 4; k++) { const t = k === 0 ? 0 : k === 1 ? 1 : 2; if (k && mr() < .12) continue; const p = rx(.5); putGrass(t, p[0], p[1] - .02, p[2], base * (.72 + mr() * .62), 0, nx, nz, mr(), GT, .86 + mr() * .34, ao); }
      const fl = bio === BIO.MEADOW ? .075 : bio === BIO.FOREST ? .02 : bio === BIO.HIGH ? .04 : bio === BIO.LAKE ? .05 : .012, patch = tileAt(wx * .7 | 0, 40, wz * .7 | 0);
      if (mr() < fl * (1 + 2.4 * smooth(.0, .4, patch))) { const c = FLOWERS[(Math.floor(h01(wx * .12 | 0, 5, wz * .12 | 0) * 5.99) + (mr() < .2 ? 1 : 0)) % 6], h = base * (.95 + mr() * .5) + .05, p = rx(.45); putGrass(0, p[0], p[1], p[2], h * 1.05, 1, nx, nz, mr(), GT, .9, ao); for (let k = 0; k < 3; k++) { const a = k * 2.09 + mr(); putDab(0, p[0] + Math.cos(a) * .022, p[1] + h, p[2] + Math.sin(a) * .022, .030 + mr() * .014, .55, Math.cos(a) * .4, .85, Math.sin(a) * .4, a / TAU, c[0] * (.9 + mr() * .15), c[1] * (.9 + mr() * .15), c[2] * (.9 + mr() * .15), 0, 2, h * .9, 1); } }
    }
    if (forest > .3 && mr() < .5 * forest) { const p = rx(.5), a = tt[3], q = mr(), o = a > .3 || q < .25; putDab(mr() < .4 ? 0 : 1, p[0] + nx * .015, p[1] + .015, p[2] + nz * .015, .035 + mr() * .03, .6, nx + (mr() - .5) * .5, 1, nz + (mr() - .5) * .5, mr(), o ? .55 + mr() * .2 : .30, o ? .28 + mr() * .18 : .27, .10, 0, 0, 0, ao); }
    if (mr() < .16) { const p = rx(.5), k = .75 + mr() * .4; putDab(1, p[0], p[1] + .02, p[2], .05 + mr() * .05, .8, nx, ny, nz, mr(), r * k, g * k, b * k, 0, 0, 0, ao); }
    return;
  }
  const O = MORE[m];
  if (O) {                                             // lumps of ore stand out of the rock, so a seam can be seen from a distance
    const c = m === MT.COAL ? [.05, .05, .06] : m === MT.COPPER ? [.20, .74, .55] : m === MT.IRON ? [.82, .47, .28] : [1, .50, .12];
    const n = 2 + (mr() * 2 | 0); for (let k = 0; k < n; k++) { const p = rx(.5), s = .035 + mr() * .05, q = .75 + mr() * .5; putDab(k ? 1 : 0, p[0] + nx * s * .4, p[1] + ny * s * .4, p[2] + nz * s * .4, s, .7 + mr() * .3, nx + (mr() - .5) * .6, ny + (mr() - .5) * .6, nz + (mr() - .5) * .6, mr(), c[0] * q, c[1] * q, c[2] * q, m === MT.EMBER ? .9 : 0, 1, 0, ao); }
    return;
  }
  const cl = MCLS[m]; let n = cl === CLS.EARTH ? 1.1 : cl === CLS.FINE ? .10 : cl === CLS.CLAY ? .35 : .65; if (m === MT.GRAVEL) n = 2.6;
  while (n > 0) {
    if (mr() < n) {
      const p = rx(.52), k = .78 + mr() * .42, st = cl === CLS.EARTH; let cr = r * k, cg = g * k, cb = b * k;
      if (st && mr() < (m === MT.GRAVEL ? .9 : .22)) { const q = .36 + mr() * .3; cr = q; cg = q * .97; cb = q * .92; const s = .018 + mr() * (m === MT.GRAVEL ? .05 : .03); putDab(mr() < .5 ? 0 : 1, p[0] + nx * s * .5, p[1] + ny * s * .5, p[2] + nz * s * .5, s, .7, nx, ny, nz, mr(), cr, cg, cb, 0, 1, 0, ao); }
      else putDab(mr() < .45 ? 0 : 1, p[0] + nx * .012, p[1] + ny * .012, p[2] + nz * .012, .05 + mr() * .10, .35 + mr() * .4, nx, ny, nz, mr(), cr, cg, cb, 0, 0, 0, ao);
    }
    n -= 1;
  }
  if (cl === CLS.ROCK && sky > .5 && ny > .3 && mr() < .20) { const p = rx(.5), y2 = mr() < .5; putDab(mr() < .5 ? 0 : 1, p[0] + nx * .015, p[1] + ny * .015, p[2] + nz * .015, .04 + mr() * .06, .8, nx, ny, nz, mr(), y2 ? .55 : .34, y2 ? .52 : .42, y2 ? .28 : .24, 0, 0, 0, ao); }
  if (sky < .05 && m !== MT.SEALROCK && mr() < .010) { const p = rx(.4); putDab(0, p[0] + nx * .03, p[1] + ny * .03, p[2] + nz * .03, .018 + mr() * .016, .9, nx, ny, nz, mr(), .35, .95, .85, 1, 3, 0, 1); }
}

/* ---- far hills: a coarse sheet with the same heights and colours ---- */
function farTile(gen, lv, tx, tz) {
  const N = 16, step = lv === 0 ? 4 : 16, size = N * step, X0 = tx * size, Z0 = tz * size, n = N + 1, o = gen.mkInfo(), hs = new Float64Array((n + 2) * (n + 2)), vb = new ArrayBuffer(n * n * 20), f = new Float32Array(vb), u = new Uint8Array(vb), s = new Int8Array(vb), T = [0, 0, 0, 0], infos = [];
  for (let z = -1; z <= n; z++) for (let x = -1; x <= n; x++) { gen.surface(X0 + x * step, Z0 + z * step, o); hs[(z + 1) * (n + 2) + x + 1] = o.h; if (x >= 0 && z >= 0 && x < n && z < n) infos.push([o.h, o.riv, o.w[2], o.w[3], o.w[4], o.w[1]]); }
  let y0 = 1e9, y1 = -1e9;
  for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) {
    const i = z * n + x, h = hs[(z + 1) * (n + 2) + x + 1], sx = (hs[(z + 1) * (n + 2) + x + 2] - hs[(z + 1) * (n + 2) + x]) / (2 * step), sz = (hs[(z + 2) * (n + 2) + x + 1] - hs[z * (n + 2) + x + 1]) / (2 * step), l = 1 / Math.sqrt(1 + sx * sx + sz * sz), wx = X0 + x * step, wz = Z0 + z * step;
    const q = infos[i]; o.h = h; o.riv = q[1]; o.w[2] = q[2]; o.w[3] = q[3]; o.w[4] = q[4]; const m = gen.topMat(o, hyp2(sx, sz) * (lv ? 1.5 : 1.15), wx, wz); gen.tint(wx, wz, T); tt[0] = T[0]; tt[1] = T[1]; tt[2] = T[2];
    const a = tileAt(wx * 2 | 0, 3, wz * 2 | 0), b = BLOB[(wx & 63) | ((wz & 63) << 6)] / 127; matColor(m, l, wx, h, wz, a * .7, b * .7, 1, 1);
    let k = 1; if (lv && m === MT.SOIL) { const w = q[5]; k = 1 - .38 * smooth(.3, .8, w); }                      // woods too far for trees still look dark
    f[i * 5] = wx; f[i * 5 + 1] = h; f[i * 5 + 2] = wz; s[i * 20 + 12] = -sx * l * 127; s[i * 20 + 13] = l * 127; s[i * 20 + 14] = -sz * l * 127; s[i * 20 + 15] = MCLS[m] === CLS.ROCK ? 127 : 0;
    u[i * 20 + 16] = b255(mcol[0] * k); u[i * 20 + 17] = b255(mcol[1] * k); u[i * 20 + 18] = b255(mcol[2] * k); u[i * 20 + 19] = 255; if (h < y0) y0 = h; if (h > y1) y1 = h;
  }
  const trees = [];
  if (lv === 0) { const L = [], c0 = tx * 8, c1 = tz * 8; for (let cz = 0; cz < 8; cz++) for (let cx = 0; cx < 8; cx++) { gen.treesIn(c0 + cx, c1 + cz, L); for (const [x, z, kind, sc, sd] of L) { gen.surface(x, z, o); trees.push(x, o.h - .3, z, kind, sd * TAU, sc, sd, 0); } } }
  return { lv, tx, tz, vb, y0, y1, trees: new Float32Array(trees) };
}

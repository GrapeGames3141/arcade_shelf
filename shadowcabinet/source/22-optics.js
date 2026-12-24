// The lamp and the paper. Paper lies in z = 0, the lamp stands at z = LZ. A row's glass rods stand where the shadow is 1.4, 2.1 or 3.15 times the piece.
const OPT = (() => {
  const LZ = 8, LY = -1.5, MAG = [1.4, 2.1, 3.15], ROWZ = MAG.map(m => LZ * (1 - 1 / m)), PW = 16, PH = 10, NOTCH = 1.1; // paper runs x -8..8, y 0..10
  const lampX = n => (n || 0) * NOTCH;
  // where a rod must stand so that the middle of its piece throws its shadow at (X, Y) on the paper, with the lamp at notch n
  const rod = (X, Y, row, n = 0) => { const m = MAG[row], lx = lampX(n); return { x: (X + lx * (m - 1)) / m, y: (Y + LY * (m - 1)) / m, z: ROWZ[row], row }; };
  // turn: eighths of a circle about the rod. tip: quarters, laying the piece over in the picture plane
  const orient = (turn, tip) => { const a = turn * Math.PI / 4, b = tip * Math.PI / 2, ca = Math.cos(a), sa = Math.sin(a), cb = Math.round(Math.cos(b)), sb = Math.round(Math.sin(b)); return [ca * cb, ca * sb, -sa, -sb, cb, 0, sa * cb, sa * sb, ca]; }; // columns: where the piece's own x, y, z axes point
  function mesh(name) { // triangles of a piece, plain arrays; cached
    const S = SOLID.D[name]; if (S.mesh) return S.mesh; const m = new MB(), b = S.b, e = .04, big = Math.max(...b); m.net(S.f, [-b[0] - e, -b[1] - e, -b[2] - e], [b[0] + e, b[1] + e, b[2] + e], S.res || Math.round(clamp(big * 44, 34, 64))); S.mb = m; const P = new Float32Array(m.n * 3); for (let i = 0; i < m.n; i++) { P[i * 3] = m.f[i * 5]; P[i * 3 + 1] = m.f[i * 5 + 1]; P[i * 3 + 2] = m.f[i * 5 + 2]; } return S.mesh = { P, I: Uint32Array.from(m.i), n: m.n };
  }
  const NEWMASK = (w, h) => ({ w, h, d: new Uint8Array(w * h) });
  function cast(K, name, rodAt, turn, tip, notch, val = 1, side) { // adds one piece's shadow to mask K
    const M = mesh(name), R = orient(turn, tip), lx = lampX(notch), n = M.n, sx = new Float32Array(n), sy = new Float32Array(n), kx = K.w / PW, ky = K.h / PH; for (let i = 0; i < n; i++) { const a = M.P[i * 3], b = M.P[i * 3 + 1], c = M.P[i * 3 + 2]; let x = R[0] * a + R[3] * b + R[6] * c + rodAt.x, y = R[1] * a + R[4] * b + R[7] * c + rodAt.y, z = R[2] * a + R[5] * b + R[8] * c + rodAt.z; if (side) { const t = x; x = (z - side.z); z = side.k - t + 0; z = side.z0 + (t - side.x0) * -1; } const q = LZ / (LZ - z); sx[i] = (lx + (x - lx) * q + PW / 2) * kx; sy[i] = K.h - (LY + (y - LY) * q) * ky; }
    const I = M.I, d = K.d, W = K.w, H = K.h; for (let t = 0; t < I.length; t += 3) { let ax = sx[I[t]], ay = sy[I[t]], bx = sx[I[t + 1]], by = sy[I[t + 1]], cx = sx[I[t + 2]], cy = sy[I[t + 2]]; const A = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax); if (Math.abs(A) < 1e-7) continue; if (A < 0) { let q = bx; bx = cx; cx = q; q = by; by = cy; cy = q; } const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - .5)), x1 = Math.min(W - 1, Math.floor(Math.max(ax, bx, cx) - .5)), y0 = Math.max(0, Math.ceil(Math.min(ay, by, cy) - .5)), y1 = Math.min(H - 1, Math.floor(Math.max(ay, by, cy) - .5)); for (let y = y0; y <= y1; y++) { const py = y + .5; for (let x = x0; x <= x1; x++) { const px = x + .5; if ((bx - ax) * (py - ay) - (by - ay) * (px - ax) >= -1e-4 && (cx - bx) * (py - by) - (cy - by) * (px - bx) >= -1e-4 && (ax - cx) * (py - cy) - (ay - cy) * (px - cx) >= -1e-4) d[y * W + x] |= val; } } } return K;
  }
  const iou = (a, b) => { let i = 0, u = 0; for (let k = 0; k < a.length; k++) { const p = a[k] ? 1 : 0, q = b[k] ? 1 : 0; i += p & q; u += p | q; } return u ? i / u : 1; };
  return { LZ, LY, MAG, ROWZ, PW, PH, NOTCH, lampX, rod, orient, mesh, cast, NEWMASK, iou };
})();
if (typeof module !== 'undefined') module.exports = { SOLID, OPT };

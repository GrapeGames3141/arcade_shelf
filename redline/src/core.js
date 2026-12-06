// REDLINE 1K: readable source of the JS1024 entry. JS1024 rules: the shim provides canvas `a` and its 2D context `c`;
// only the code below counts. `python redline/tools/pack.py` minifies it with terser into redline-1k.js (must stay <= 1024 bytes)
// and pastes it into redline.html. Mouse steers (offset from centre = steering rate), click restarts after a crash.
s = Math.sin;
I = e => (Z = X = D = M = 0, V = .4);
I();
onmousemove = e => M = e.x / W - 1;
onclick = e => D && I();
S = (h, l) => c.fillStyle = `hsl(${h},90%,${l}%)`;
R = c.fillRect.bind(c);
// a car seen from behind: roof, body, a full-width tail-light bar (also used for the player)
G = (u, v, f, h) => (S(h, 40), R(u - f / 1.5, v - f * 1.3, f * 1.33, f / 2), R(u - f, v - f, f * 2, f * .7), S(0, 60), R(u - f, v - f * .8, f * 2, f / 5));
setInterval(e => {
  W = a.width / 2; H = a.height;   // W is HALF the width
  // sky bands; each band also paints its slice of the sun (width from the circle, NaN outside it draws nothing),
  // and skipping more bands toward the horizon cuts the sunset stripes
  for (i = 99; i--;) S(290 - i, i / 3), R(0, e = i * H / 198, W * 2, H / 98),
    i % 9 > i / 9 - 7 && (S(99 - i, 60), R(W - (r = (H * H / 25 - (H / 2 - e) ** 2) ** .5), e, r * 2, H / 98));
  // road rows, near to far: curve accumulates (x += w += curvature); rows hidden behind a crest are skipped
  for (y = H, P = [], x = w = 0, n = Z | 0, i = 1; i < 799; i++)
    k = n + i, d = (i - Z % 1) / 4, x += w += s(k / 160) * s(k / 360) / 1920, f = H / d,
    u = W + (x - X) * f, v = H / 2 + (1 - s(k / 240) + s(Z / 240)) * f / 2 | 0, P[i - 1] = [u, v, f],
    v < y && (S(280, 9 - d / 25), R(0, v, W * 2, y - v),                // ground
      S(k & 4 ? 300 : 180, 50 - d / 5), R(u - f * 1.08, v, f * 2.16, y - v), // neon kerbs
      S(260, 15 - d / 15), R(u - f, v, f * 2, y - v),              // asphalt
      k & 8 && (S(60, 80 - d / 3), R(u - f / 40, v, f / 20, y - v)), // centre dashes
      y = v);
  // stateless traffic: 9 slots 88 rows apart, closing at half our speed (distances in rows: 4 rows per road unit), drawn far to near; car q = slot + passes so far
  for (j = 9; j--;)
    d = 88 * j + 88 - Z / 2 % 88, q = j + (Z / 176 | 0), L = q * q % 7 % 3 - 1,
    [u, v, f] = P[d | 0], G(u + L * f / 2, v, f / 4, q * 99),
    d < 8 & (L / 2 - X) ** 2 < .12 && (D = 1);
  G(W, H, H / 5, 190);
  // drive: speed creeps up, steering, drift on curves, slow off the road
  D || (Z += V, V += (1.6 + Z / 1e5 - V) / 99, X += M * V / 80 - s(n / 160) * s(n / 360) * V / 120, X * X > 1 && (V *= .97));
  S(60, 90); c.font = '60px impact'; c.fillText(D ? 'CRASH ' + (Z >> 5) : Z >> 5, 9, 60);
}, 16)

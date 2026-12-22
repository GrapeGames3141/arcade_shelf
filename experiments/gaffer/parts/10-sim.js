// ---------------------------------------------------------------------------
// GLASS SIMULATION (no DOM: the Node tests load this block too)
//
// The piece is a skin of revolution around the pipe. Points run from the pipe
// (i=0) to the tip (i=N-1). The skin moves by surface tension and gas pressure,
// and hot glass moves much more easily than cool glass. The centre line bends
// under gravity, worked out in the pipe's own frame, so turning cancels the
// droop and holding a droop upward lets it fall back.
// ---------------------------------------------------------------------------
const GS = (() => {
  const N = 60, PIPE_R = 0.17, TAU = Math.PI * 2;
  const TUNE = {
    glass: 0.40, gas0: 0.03, gamma: 0.09, mob: 0.62, pmax: 2.2, blow: 0.62,
    grav: 2.8, spinFling: 0.09, friction: 1.55, cool: 0.047, heat: 0.36,
    hang: 1.15, creep: 0.11, jack: 0.52, paddle: 0.5, pop: 0.0115, drop: 0.8, stiff: 0.30
  };
  const fluid = T => T < TUNE.stiff ? 0 : Math.exp(6.2 * (T - 1)) * Math.min(1, (T - TUNE.stiff) / 0.12);
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

  function make() {
    const s = {
      N, x: new Float64Array(N), r: new Float64Array(N), T: new Float64Array(N), g: new Float64Array(N),
      ku: new Float64Array(N), kv: new Float64Array(N), col: new Float64Array(N * 3),
      nx: new Float64Array(N), nr: new Float64Array(N), A: new Float64Array(N), H: new Float64Array(N), h: new Float64Array(N),
      du: new Float64Array(N), dv: new Float64Array(N), ix: new Float64Array(N), ir: new Float64Array(N), m: new Float64Array(N),
      phi: 0, w: 0, gas: TUNE.gas0, t: 0, dead: '', turned: 0, minH: 1, tipOff: 0, jack: null, paddle: null, coldPress: 0, soak: 0
    };
    // a gather: a honey-coloured blob, a bit longer than it is wide
    const L = 0.98, R = 0.42;
    for (let i = 0; i < N; i++) {
      const u = i / (N - 1), a = u * Math.PI;
      s.x[i] = L * (1 - Math.cos(a)) / 2;
      s.r[i] = Math.max(PIPE_R * (1 - u) ** 2, R * Math.pow(Math.sin(a), 0.8));
      s.T[i] = 0.93 * (0.8 + 0.2 * Math.min(1, s.x[i] / 0.4));
    }
    s.r[0] = PIPE_R; s.r[N - 1] = 0;
    respace(s, true);
    geom(s);
    let tot = 0; for (let i = 0; i < N; i++) tot += s.A[i];
    for (let i = 0; i < N; i++) s.g[i] = TUNE.glass * s.A[i] / tot;
    s.gas = Math.max(0.02, volume(s) - TUNE.glass);
    geom(s);
    return s;
  }

  function volume(s) {
    let V = 0;
    for (let i = 1; i < N; i++) { const a = s.r[i - 1], b = s.r[i]; V += Math.PI / 3 * (a * a + a * b + b * b) * (s.x[i] - s.x[i - 1]); }
    return V;
  }

  function geom(s) {
    const { x, r, nx, nr, A, H, h, g } = s;
    for (let i = 0; i < N; i++) {
      const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1);
      let tx = x[b] - x[a], tr = r[b] - r[a];
      if (i === N - 1) { tx = 0; tr = -1; }
      const l = Math.hypot(tx, tr) || 1e-9;
      nx[i] = -tr / l; nr[i] = tx / l;
      const dl = Math.hypot(x[i] - x[a], r[i] - r[a]), dr = Math.hypot(x[b] - x[i], r[b] - r[i]);
      const rm1 = (r[i] + r[a]) / 2, rm2 = (r[i] + r[b]) / 2;
      A[i] = Math.PI * (rm1 * dl + rm2 * dr) + 1e-7;
      h[i] = g[i] / A[i];
    }
    for (let i = 1; i < N - 1; i++) {
      const ax = x[i] - x[i - 1], ar = r[i] - r[i - 1], bx = x[i + 1] - x[i], br = r[i + 1] - r[i];
      const la = Math.hypot(ax, ar) || 1e-9, lb = Math.hypot(bx, br) || 1e-9;
      const k1 = 2 * (ax * br - ar * bx) / (la * lb * (Math.hypot(ax + bx, ar + br) || 1e-9));
      H[i] = clamp(-k1, -14, 14) + clamp(nr[i] / Math.max(r[i], i < N * 0.8 ? 0.19 : 0.02), -14, 14);
    }
    H[N - 1] = H[N - 2]; H[0] = H[1];
  }

  // Keep the points evenly spaced along the skin; glass volume is carried exactly.
  const tmp = Array.from({ length: 9 }, () => new Float64Array(N)), cum = new Float64Array(N), cg = new Float64Array(N + 1);
  function respace(s, force) {
    const { x, r } = s; let lo = 9, hi = 0; cum[0] = 0;
    for (let i = 1; i < N; i++) { const l = Math.hypot(x[i] - x[i - 1], r[i] - r[i - 1]); cum[i] = cum[i - 1] + l; if (l < lo) lo = l; if (l > hi) hi = l; }
    if (!force && hi < lo * 1.7) return;
    const L = cum[N - 1], src = [s.x, s.r, s.T, s.ku, s.kv];
    // glass carried as a running total, defined on the edges between points
    cg[0] = 0; for (let i = 0; i < N; i++) cg[i + 1] = cg[i] + s.g[i];
    const edge = i => i <= 0 ? 0 : i >= N ? L : (cum[i - 1] + cum[i]) / 2;
    const total = d => { let k = total.k; while (k < N - 1 && edge(k + 1) < d) k++; total.k = k; const a = edge(k), b = edge(k + 1); return lerp(cg[k], cg[k + 1], clamp((d - a) / (b - a || 1e-9), 0, 1)); };
    total.k = 0;
    const ng = tmp[5]; let prev = 0;
    for (let i = 0; i < N; i++) { const d = i === N - 1 ? L : L * (i + 0.5) / (N - 1); const c = total(d); ng[i] = c - prev; prev = c; }
    let k = 0;
    for (let i = 0; i < N; i++) {
      const d = L * i / (N - 1); while (k < N - 2 && cum[k + 1] < d) k++;
      const f = clamp((d - cum[k]) / (cum[k + 1] - cum[k] || 1e-9), 0, 1);
      for (let j = 0; j < 5; j++) tmp[j][i] = lerp(src[j][k], src[j][k + 1], f);
      for (let c = 0; c < 3; c++) tmp[6 + c][i] = lerp(s.col[k * 3 + c], s.col[k * 3 + 3 + c], f);
    }
    for (let j = 0; j < 5; j++) src[j].set(tmp[j]);
    s.g.set(ng);
    for (let i = 0; i < N; i++) for (let c = 0; c < 3; c++) s.col[i * 3 + c] = tmp[6 + c][i];
    s.r[N - 1] = 0; s.r[0] = PIPE_R; s.x[0] = 0;
  }

  // One small step. inp: {heat 0..1, blow 0..1, hang 0..1, jackX|null, paddleX|null, dipRGB|null, dip 0..1, flick}
  function sub(s, inp, dt) {
    const { x, r, T, nx, nr, A, H, h, m } = s;
    s.t += dt;
    s.w *= Math.exp(-dt / TUNE.friction); s.phi += s.w * dt; s.turned += Math.abs(s.w) * dt;
    const L = x[N - 1];
    // temperature
    for (let i = 0; i < N; i++) {
      const thin = 0.16 / (h[i] + 0.09);
      T[i] -= TUNE.cool * thin * (0.25 + T[i]) * dt * (1 - inp.heat);
      if (inp.heat > 0) {
        const reach = 0.52 + 0.5 * clamp(x[i] / 0.75, 0, 1);
        T[i] += (Math.min(1.02, reach) - T[i]) * TUNE.heat * inp.heat * (0.75 + 0.5 * thin) * dt * 2.1;
      }
    }
    for (let i = 1; i < N - 1; i++) tmp[0][i] = T[i] + 0.05 * (T[i - 1] + T[i + 1] - 2 * T[i]) * dt * 60 * 0.12;
    for (let i = 1; i < N - 1; i++) T[i] = clamp(tmp[0][i], 0, 1.02);
    // skin: pressure against surface tension, with the enclosed volume steering the pressure
    let sm = 0, sh = 0;
    for (let i = 0; i < N; i++) { m[i] = TUNE.mob * fluid(T[i]) / (0.05 + h[i]); if (i === 0) m[i] = 0; sm += m[i] * A[i]; sh += m[i] * A[i] * TUNE.gamma * H[i]; }
    let P = 0; s.flow = 0;
    const vel = tmp[4];
    if (sm > 1e-7) {
      if (inp.blow > 0) {
        const room = Math.max(0, TUNE.pmax * sm - sh);
        s.flow = Math.min(TUNE.blow * inp.blow * (0.35 + 0.65 * Math.min(1, volume(s) / 1.4)), room);
        s.gas += s.flow * dt;
      }
      P = (s.flow + sh) / sm;
      // backward Euler along the skin: surface tension is far too stiff to step explicitly
      const ca = tmp[7], cd = tmp[8]; let ds = 0;
      for (let i = 1; i < N; i++) ds += Math.hypot(x[i] - x[i - 1], r[i] - r[i - 1]); ds /= N - 1;
      ca[0] = 0; cd[0] = 0;
      for (let i = 1; i < N; i++) {
        const q = dt * m[i] * TUNE.gamma / (ds * ds), v0 = m[i] * (P - TUNE.gamma * H[i]);
        if (i === N - 1) { const den = 1 + 2 * q - 2 * q * ca[i - 1]; cd[i] = (v0 + 2 * q * cd[i - 1]) / den; ca[i] = 0; }
        else { const den = 1 + 2 * q - q * ca[i - 1]; ca[i] = q / den; cd[i] = (v0 + q * cd[i - 1]) / den; }
      }
      vel[N - 1] = cd[N - 1]; for (let i = N - 2; i >= 0; i--) vel[i] = cd[i] + ca[i] * vel[i + 1];
      const lim = ds * 0.3 / dt;
      for (let i = 1; i < N; i++) { const v = clamp(vel[i], -lim, lim); x[i] += nx[i] * v * dt; if (i < N - 1) r[i] = Math.max(0.02, r[i] + nr[i] * v * dt); }
      // the very tip is a pole of the skin: keep it round instead of letting it draw to a point
      const p = N - 6, q = N - 13, bq = (x[p] - x[q]) / (r[q] * r[q] - r[p] * r[p] || 1), al = 0.35 * Math.min(1, m[p] * 9);
      if (r[q] > r[p] && bq > -0.2) { const top = x[p] + bq * r[p] * r[p]; for (let k = p + 1; k < N; k++) x[k] += al * (top - bq * r[k] * r[k] - x[k]); }
      const err = clamp(TUNE.glass + s.gas - volume(s), -0.02, 0.02);
      for (let i = 1; i < N; i++) { const d = clamp(err * m[i] / sm, -0.01, 0.01); x[i] += nx[i] * d; if (i < N - 1) r[i] += nr[i] * d; }
    }
    // hanging: the weight below each ring stretches it
    if (inp.hang > 0) {
      let W = 0; const e = tmp[1];
      for (let i = N - 1; i >= 0; i--) { W += s.g[i]; e[i] = TUNE.hang * inp.hang * W / TUNE.glass * fluid(T[i]) / (0.25 + 9 * r[i] * h[i]) * 0.9; }
      let u = 0;
      for (let i = 1; i < N; i++) { const dx = x[i] - x[i - 1] + 0; const ee = Math.min(0.5, (e[i] + e[i - 1]) / 2); u += ee * Math.max(0, dx) * dt; tmp[2][i] = u; r[i] *= 1 - 0.5 * ee * dt; }
      for (let i = 1; i < N; i++) x[i] += tmp[2][i];
    }
    // jacks: two blades closing on the spinning glass
    s.jack = null;
    if (inp.jackX != null) {
      const X = clamp(inp.jackX, 0.12, L - 0.1); let k = 1; while (k < N - 1 && x[k] < X) k++;
      const f = fluid(Math.min(1, T[k] + 0.08));
      if (s._jr == null || Math.abs((s._jx ?? X) - X) > 0.4) s._jr = r[k];
      s._jr = Math.min(Math.max(s._jr, 0.172), r[k] + 0.02);
      s._jr = Math.max(0.172, s._jr - TUNE.jack * Math.min(1, f * 2.6) * dt);
      s._jx = X;
      const bite = f > 0.02;
      if (bite) for (let i = 1; i < N - 1; i++) { const q = (x[i] - X) / 0.2, lid = s._jr + 0.34 * q * q; if (r[i] > lid && Math.abs(q) < 2.2) r[i] += (lid - r[i]) * Math.min(1, dt * 26); }
      s.jack = { x: X, r: s._jr, bite };
      s.coldPress = bite ? 0 : s.coldPress + dt;
    } else { s._jr = null; s._jx = null; if (inp.paddleX == null) s.coldPress = 0; }
    // paddle: flattens the tip
    s.paddle = null;
    if (inp.paddleX != null) {
      const f = fluid(Math.min(1, T[N - 1] + 0.05));
      if (s._px == null) s._px = L + 0.02;
      s._px = Math.max(Math.max(0.5, inp.paddleX), Math.min(s._px, L + 0.02) - TUNE.paddle * Math.min(1, f * 2.6) * dt);
      if (f > 0.02) for (let i = 1; i < N; i++) if (x[i] > s._px) x[i] = s._px + (i - N + 1) * 1e-5;
      s.paddle = { x: s._px, bite: f > 0.02 };
      s.coldPress = f > 0.02 ? 0 : s.coldPress + dt;
    } else s._px = null;
    // colour creeps from the tip toward the pipe while it is dipped
    if (inp.dipRGB) {
      const front = L - (L - 0.05) * inp.dip;
      for (let i = 0; i < N; i++) if (x[i] >= front && T[i] > 0.42) { const a = Math.min(1, dt * 7); for (let c = 0; c < 3; c++) s.col[i * 3 + c] += (inp.dipRGB[c] - s.col[i * 3 + c]) * a; }
    }
    // the air channel keeps a neck from pinching shut
    for (let i = 1; i < N - 1; i++) { const f = i < N * 0.8 && x[i] < L - 0.3 ? 0.17 : 0.03; if (r[i] < f) r[i] = f; }
    // the centre line bends: gravity in the pipe's frame, plus fling when spun too fast off-centre
    const gu = Math.sin(s.phi), gv = Math.cos(s.phi), fling = TUNE.spinFling * Math.max(0, Math.abs(s.w) - 8) ** 2;
    let mass = 0, mom = 0, ou = 0, ov = 0; // running sums from the tip inward
    const flat = 1 - inp.hang, tool = (s.jack && s.jack.bite) || (s.paddle && s.paddle.bite) ? 1 : 0;
    for (let i = N - 1; i >= 0; i--) {
      if (i < N - 1) mom += mass * Math.abs(x[i + 1] - x[i]);
      mass += s.g[i]; ou += s.g[i] * s.du[i]; ov += s.g[i] * s.dv[i];
      const soft = fluid(T[i]) / (0.085 + r[i] * r[i] * 0.5 + r[i] * r[i] * r[i] * 1.2) * 0.42;
      const G = -TUNE.grav * mom / TUNE.glass * flat;
      s.ku[i] += (G * gu + fling * ou / TUNE.glass) * soft * dt; s.kv[i] += (G * gv + fling * ov / TUNE.glass) * soft * dt;
      const heal = Math.exp(-dt * fluid(T[i]) * (0.03 + 1.6 * tool * Math.min(1, Math.abs(s.w) / 3) + 1.5 * inp.hang));
      s.ku[i] *= heal; s.kv[i] *= heal;
    }
    let su = 0, sv = 0; s.du[0] = s.dv[0] = 0;
    for (let i = 1; i < N; i++) {
      const dx = Math.max(0, x[i] - x[i - 1]); su += s.ku[i] * dx; sv += s.kv[i] * dx;
      s.du[i] = s.du[i - 1] + su * dx; s.dv[i] = s.dv[i - 1] + sv * dx;
    }
    s.tipOff = Math.hypot(s.du[N - 1], s.dv[N - 1]);
    respace(s, false); geom(s);
    // glass creeps from thick to thin along the skin while it is soft
    let fl = 0;
    for (let i = 1; i < N; i++) {
      const dl = Math.hypot(x[i] - x[i - 1], r[i] - r[i - 1]) || 1e-9, f = Math.sqrt(fluid((T[i] + T[i - 1]) / 2));
      const lim2 = 0.12 * Math.min(A[i], A[i - 1]);
      const q = Math.min(lim2, TUNE.creep * f * dt * TAU * Math.max(0.05, (r[i] + r[i - 1]) / 2) / dl) * (h[i] - h[i - 1]);
      s.g[i - 1] += q - fl; fl = q; if (i === N - 1) s.g[i] -= q;
    }
    // a ring can't hold more glass than its own radius: the rest is squeezed along to its neighbours
    let carry = 0;
    for (let i = N - 1; i > 0; i--) { const room = A[i] * 0.5 * Math.max(r[i], 0.05); s.g[i] += carry; carry = 0; if (s.g[i] > room) { carry = (s.g[i] - room) * 0.4; s.g[i] -= carry; } }
    s.g[1] += carry; carry = 0;
    for (let i = 0; i < N; i++) { const room = A[i] * 0.5 * Math.max(r[i], 0.05); s.g[i] += carry; carry = 0; if (i < N - 1 && s.g[i] > room) { carry = s.g[i] - room; s.g[i] -= carry; } }
    for (let i = 0; i < N; i++) h[i] = s.g[i] / A[i];
    let mh = 9; for (let i = 4; i < N - 4; i++) { const q = (h[i - 2] + h[i - 1] + h[i] + h[i + 1] + h[i + 2]) / 5; if (r[i] > 0.2 && q < mh) mh = q; }
    s.minH = mh;
    if (!s.dead) {
      if (mh < TUNE.pop && (inp.blow > 0 || inp.hang > 0)) s.dead = 'pop';
      else if (s.tipOff > TUNE.drop) s.dead = 'drop';
      else if (s.coldPress > 2.2) s.dead = 'crack';
    }
  }
  function step(s, inp, dt) { const n = Math.max(1, Math.ceil(dt / 0.0042)); for (let k = 0; k < n && !s.dead; k++) sub(s, inp, dt / n); }

  // Inside surface: push in from the skin by the local wall, scaled so the hollow holds the gas we blew.
  function inner(s) {
    const { x, r, nx, nr, h, ix, ir } = s; let lo = 0, hi = 6;
    const sh = tmp[3];
    for (let i = 0; i < N; i++) { let a = 0, c = 0; for (let j = -3; j <= 3; j++) { const q = clamp(i + j, 0, N - 1); a += h[q]; c++; } sh[i] = Math.min(a / c, 0.5); }
    const build = k => {
      for (let i = 0; i < N; i++) { ix[i] = x[i] - nx[i] * sh[i] * k; ir[i] = Math.max(0, r[i] - nr[i] * sh[i] * k); }
      ir[N - 1] = 0; let mx = x[N - 1] - sh[N - 1] * k; for (let i = 0; i < N; i++) { if (ix[i] > mx) ix[i] = mx; if (ix[i] < 0) ix[i] = 0; }
      for (let i = 1; i < N; i++) if (ix[i] < ix[i - 1] - 0.02) ix[i] = ix[i - 1] - 0.02;
      let V = 0; for (let i = 1; i < N; i++) { const a = ir[i - 1], b = ir[i]; V += Math.PI / 3 * (a * a + a * b + b * b) * (ix[i] - ix[i - 1]); }
      return V;
    };
    for (let q = 0; q < 14; q++) { const k = (lo + hi) / 2; build(k) > s.gas ? lo = k : hi = k; }
    build(hi);
    for (let p = 0; p < 4; p++) { let a = ix[0], b = ir[0]; for (let i = 1; i < N - 1; i++) { const c = ix[i], d = ir[i]; ix[i] = (a + 2 * c + ix[i + 1]) / 4; ir[i] = (b + 2 * d + ir[i + 1]) / 4; a = c; b = d; } ix[N - 1] = lerp(ix[N - 1], ix[N - 2], 0.5); }
    ir[0] = Math.min(ir[0], PIPE_R * 0.62);
  }
  const meanT = s => { let a = 0, b = 0; for (let i = 6; i < N; i++) { a += s.T[i] * s.A[i]; b += s.A[i]; } return a / b; };

  // Orders: outlines as [distance from the pipe, radius]
  const ORDERS = [
    { id: 'bauble', name: 'Tree bauble', who: 'Mrs. Pell', note: 'Round as you can. The cat broke the last one.', color: 'cranberry',
      pts: [[0, .17], [.12, .18], [.24, .20], [.36, .36], [.55, .60], [.80, .76], [1.06, .81], [1.32, .76], [1.57, .60], [1.76, .36], [1.86, .14], [1.88, 0]] },
    { id: 'vase', name: 'Bud vase', who: 'Otto, first date', note: 'One tulip. Long neck. Please hurry.', color: 'cobalt',
      pts: [[0, .17], [.2, .18], [.45, .18], [.70, .20], [.95, .27], [1.2, .40], [1.45, .54], [1.7, .61], [1.93, .58], [2.12, .44], [2.22, .24], [2.25, 0]] },
    { id: 'onion', name: 'Onion bottle', who: 'Captain Brill', note: 'Flat on the bottom. Ships tilt.', color: 'emerald',
      pts: [[0, .17], [.18, .18], [.34, .22], [.50, .37], [.70, .60], [.90, .76], [1.12, .83], [1.32, .80], [1.47, .67], [1.55, .50], [1.56, .28], [1.56, 0]] },
    { id: 'gourd', name: 'Gourd', who: 'The museum', note: 'Two bulges, one waist. It is very old, so make it new.', color: 'amber',
      pts: [[0, .17], [.14, .18], [.27, .28], [.42, .43], [.60, .50], [.78, .45], [.93, .33], [1.03, .29], [1.14, .36], [1.30, .57], [1.50, .71], [1.72, .72], [1.92, .58], [2.06, .33], [2.11, 0]] }
  ];
  // monotone cubic through the outline points, by arc
  for (const o of ORDERS) {
    const p = o.pts, out = [];
    for (let i = 0; i < p.length - 1; i++) {
      const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)];
      const flat = Math.abs(b[0] - c[0]) < 0.011;
      for (let k = 0; k < 8; k++) {
        const t = k / 8, t2 = t * t, t3 = t2 * t;
        const cr = j => flat ? lerp(b[j], c[j], t) : 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3);
        out.push([cr(0), Math.max(0, cr(1))]);
      }
    }
    out.push(p[p.length - 1]); o.line = out;
    let V = 0; for (let i = 1; i < out.length; i++) { const a = out[i - 1][1], b = out[i][1]; V += Math.PI / 3 * (a * a + a * b + b * b) * (out[i][0] - out[i - 1][0]); }
    o.vol = V; o.len = p[p.length - 1][0];
  }
  const radAt = (line, X) => { if (X < 0) return 0; for (let i = 1; i < line.length; i++) if (line[i][0] >= X) { const a = line[i - 1], b = line[i]; return lerp(a[1], b[1], clamp((X - a[0]) / (b[0] - a[0] || 1e-9), 0, 1)); } return 0; };
  const radOf = (s, X) => { for (let i = 1; i < N; i++) if (s.x[i] >= X) return lerp(s.r[i - 1], s.r[i], clamp((X - s.x[i - 1]) / (s.x[i] - s.x[i - 1] || 1e-9), 0, 1)); return 0; };

  function score(s, order) {
    const out = {}; const L = s.x[N - 1];
    if (order) {
      let e = 0, a = 0; const top = Math.max(L, order.len);
      for (let X = 0.02; X < top; X += 0.02) { const t = radAt(order.line, X), q = radOf(s, X); e += Math.abs(t - q); a += t; }
      out.err = e / a; out.shape = clamp(1.04 - out.err * 1.9, 0, 1);
    } else {
      let j = 0; for (let i = 2; i < N - 2; i++) j += Math.abs(s.H[i + 1] - s.H[i - 1]);
      out.shape = clamp(1.05 - j / 900, 0.4, 1);
    }
    let o = 0, w = 0; for (let i = 0; i < N; i++) { // straightness against the best straight line through the pipe
      o += Math.hypot(s.du[i], s.dv[i]) * s.g[i]; w += s.g[i]; }
    out.centre = clamp(1.05 - (o / w) / 0.2, 0, 1);
    let mean = 0, c = 0, mn = 9; for (let i = 6; i < N - 4; i++) if (s.r[i] > 0.24) { mean += s.h[i]; c++; mn = Math.min(mn, s.h[i]); }
    out.wall = c ? clamp((mn / (mean / c)) * 1.35 - 0.05, 0, 1) : 0;
    let cr = 0; for (let i = 0; i < N; i++) cr += (s.col[i * 3] + s.col[i * 3 + 1] + s.col[i * 3 + 2]) * s.g[i];
    out.color = clamp(cr / w * 0.6, 0, 1);
    out.total = out.shape * 0.6 + out.centre * 0.2 + out.wall * 0.12 + out.color * 0.08;
    out.stars = out.total > 0.84 && out.shape > 0.8 ? 3 : out.total > 0.66 ? 2 : out.total > 0.45 ? 1 : 0;
    return out;
  }
  return { N, PIPE_R, TUNE, make, step, sub, inner, volume, meanT, fluid, ORDERS, radAt, radOf, score, clamp, lerp, geom };
})();
if (typeof module !== 'undefined') module.exports = GS;

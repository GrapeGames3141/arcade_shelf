// Escape from Mr. Pottlewick's Garden: rules only. No DOM in this block, so Node tests can load it.
(function (root) {
  'use strict';

  // Map key: G gate/home  . path  , gravel  # hedge  T fir tree  I lamp post  L locked gate
  // W watering can  P flowerpots  C cabbages (hiding places)
  // A apple  a apple on gravel  K key  Z sleeping cat  R robin  N snowman (wears the scarf)
  const LEVELS = {
    easy: {
      key: 'easy', name: 'Clove', label: 'Easy', garden: 'The Little Garden',
      map: [
        'G.....A',
        '.##.I#.',
        '.#C..#.',
        '......P',
        '##.T.##',
        'A......',
        '.#.##.R',
        '.C.#W..',
        '...A..#'
      ],
      patrol: [[3, 5, 1.2], [5, 5, 0], [5, 3, 1.0], [3, 3, 0], [3, 0, 1.2], [3, 3, 0], [0, 3, 1.0], [2, 3, 0], [2, 5, 0]],
      hero: 4.0, walk: 1.05, chase: 1.9, notice: 0.75, range: 3, showSight: true,
      cat: null, noise: 0, limit: 0, par: 45, scarf: false
    },
    medium: {
      key: 'medium', name: 'Ginger', label: 'Medium', garden: 'The Kitchen Garden',
      map: [
        'G...#..A.',
        '.##.#.##.',
        '.#A.L..#C',
        '.C..#I...',
        '##.######',
        '....W....',
        '.##.#.##.',
        '.#K.#..#A',
        '.#Z.I.P#.',
        '.#..#....',
        '...R#.##L',
        'AC....#A.'
      ],
      patrol: [[4, 11, 1.0], [5, 11, 0], [5, 9, 0.6], [8, 9, 0], [8, 5, 0.9], [5, 5, 0], [5, 7, 0.9], [5, 5, 0], [8, 5, 0], [8, 9, 0], [5, 9, 0], [5, 11, 0], [2, 11, 0], [2, 10, 0], [0, 10, 0.7], [0, 5, 0], [2, 5, 0], [2, 3, 1.1], [2, 5, 0], [0, 5, 0], [0, 10, 0], [2, 10, 0], [2, 11, 0]],
      hero: 4.2, walk: 1.55, chase: 2.75, notice: 0.42, range: 3, showSight: false,
      cat: { wake: 0.95, awake: 5.5, speed: 2.5 }, noise: 0, limit: 0, par: 75, scarf: false
    },
    hard: {
      key: 'hard', name: 'Nutmeg', label: 'Hard', garden: 'The Great Maze',
      map: [
        'G..#A.....A',
        '#..#.###.I.',
        '...,.#...##',
        '.###.#.#W#.',
        'A#...,.#...',
        '.#.###.#.#.',
        '...#N..#C#.',
        '##.##,##.#.',
        '...,.,.,...',
        '.###.#.###.',
        '.#C..#...#.',
        '.#.#####.#A',
        'A..,R..,.P.',
        '##.###.Z##.',
        'AW...A.,...'
      ],
      patrol: [[6, 14, 0.8], [10, 14, 0], [10, 8, 0], [10, 4, 0.7], [10, 8, 0], [6, 8, 0], [6, 6, 0], [6, 2, 0.6], [8, 2, 0], [8, 0, 0], [4, 0, 0], [4, 4, 0.6], [2, 4, 0], [2, 8, 0], [0, 8, 0], [0, 12, 0.5], [2, 12, 0], [2, 14, 0]],
      hero: 4.4, walk: 1.95, chase: 3.35, notice: 0.3, range: 4, showSight: false,
      cat: { wake: 0.7, awake: 6, speed: 2.9 }, noise: 5, limit: 90, par: 60, scarf: true
    }
  };

  const HIDE = 'WPC';
  const DIR4 = [[0, -1], [1, 0], [0, 1], [-1, 0]];

  function rngFrom(seed) {
    let a = (seed >>> 0) || 1;
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  function newGame(levelKey, seed) {
    const L = LEVELS[levelKey];
    const h = L.map.length, w = L.map[0].length;
    const cell = [], items = [];
    let home = null, robin = null, snowman = null, bed = null;
    for (let y = 0; y < h; y++) {
      cell.push([]);
      for (let x = 0; x < w; x++) {
        let c = L.map[y][x];
        if (c === 'A' || c === 'a') { items.push({ type: 'apple', x, y, got: false }); c = c === 'a' ? ',' : '.'; }
        else if (c === 'K') { items.push({ type: 'key', x, y, got: false }); c = '.'; }
        else if (c === 'G') home = { x, y };
        else if (c === 'R') robin = { x, y, done: false };
        else if (c === 'N') snowman = { x, y };
        else if (c === 'Z') bed = { x, y };
        cell[y].push(c);
      }
    }
    const g = {
      L, w, h, cell, items, home, robin, snowman,
      rng: rngFrom(seed || 7),
      phase: 'play', phaseT: 0,
      lives: 3, caught: 0, time: 0,
      apples: 0, applesNeeded: items.filter(i => i.type === 'apple').length,
      hasKey: false, gatesOpen: {}, scarf: !L.scarf,
      events: [], by: null,
      hero: null, man: null, cat: null, last: null
    };
    g.hero = { x: home.x, y: home.y, nx: home.x, ny: home.y, t: 0, moving: false, dir: [0, 1], want: null, hold: false, used: false, path: null, inv: 1.2, bump: null, wait: 0, hops: 0 };
    g.man = { mode: 'patrol', wp: 0, wait: 0, notice: 0, path: null, goal: null, look: 0, lookT: 0, sees: false, steps: 0 };
    if (bed) g.cat = { bed, x: bed.x, y: bed.y, nx: bed.x, ny: bed.y, t: 0, moving: false, dir: [1, 0], mode: 'sleep', stir: 0, left: 0, path: null };
    placeMan(g);
    return g;
  }

  function placeMan(g) {
    const p = g.L.patrol[0], m = g.man;
    Object.assign(m, { x: p[0], y: p[1], nx: p[0], ny: p[1], t: 0, moving: false, dir: [0, 1], mode: 'patrol', wp: 0, wait: 0.8, notice: 0, path: null, goal: null, look: 0, lookT: 0, sees: false });
  }

  const emit = (g, type, o) => g.events.push(Object.assign({ type }, o));
  const inside = (g, x, y) => x >= 0 && y >= 0 && x < g.w && y < g.h;
  const at = (g, x, y) => inside(g, x, y) ? g.cell[y][x] : '#';
  const gateOpen = (g, x, y) => !!g.gatesOpen[x + ',' + y];
  const isHide = (g, x, y) => HIDE.indexOf(at(g, x, y)) >= 0;
  const pos = e => e.moving ? { x: e.x + (e.nx - e.x) * e.t, y: e.y + (e.ny - e.y) * e.t } : { x: e.x, y: e.y };
  const near = e => e.moving && e.t > 0.5 ? { x: e.nx, y: e.ny } : { x: e.x, y: e.y };

  function solidHero(g, x, y) {
    const c = at(g, x, y);
    if (c === 'L') return !gateOpen(g, x, y);
    return '#TIRNZ'.indexOf(c) >= 0;
  }
  function solidMan(g, x, y) { return '#TIRNZWPCG'.indexOf(at(g, x, y)) >= 0; }
  function solidCat(g, x, y) {
    const c = at(g, x, y);
    if (c === 'L') return !gateOpen(g, x, y);
    return '#TIRNWPCG'.indexOf(c) >= 0;
  }
  function opaque(g, x, y) {
    const c = at(g, x, y);
    if (c === 'L') return !gateOpen(g, x, y);
    return c === '#' || c === 'T' || c === 'N';
  }

  // Straight-line view between two cell centres.
  function los(g, ax, ay, bx, by) {
    const d = Math.max(Math.abs(bx - ax), Math.abs(by - ay)), n = Math.ceil(d * 8);
    for (let i = 1; i < n; i++) {
      const x = Math.round(ax + (bx - ax) * i / n), y = Math.round(ay + (by - ay) * i / n);
      if ((x === ax && y === ay) || (x === bx && y === by)) continue;
      if (opaque(g, x, y)) return false;
    }
    return !opaque(g, bx, by);
  }

  // Squares he can see: one ahead, then three wide, up to `range`.
  function sight(g) {
    const m = g.man, c = near(m), [dx, dy] = m.dir, out = [];
    for (let d = 1; d <= g.L.range; d++) {
      for (let s = -1; s <= 1; s++) {
        if (d === 1 && s) continue;
        const x = c.x + dx * d + (dx ? 0 : s), y = c.y + dy * d + (dy ? 0 : s);
        if (inside(g, x, y) && !opaque(g, x, y) && los(g, c.x, c.y, x, y)) out.push([x, y]);
      }
    }
    return out;
  }

  function heroHidden(g) {
    const h = g.hero;
    if (h.moving) return h.t > 0.6 && (isHide(g, h.nx, h.ny) || at(g, h.nx, h.ny) === 'G');
    const c = at(g, h.x, h.y);
    return c === 'G' || HIDE.indexOf(c) >= 0;
  }

  // Dijkstra on the grid. cost(x,y) returns step cost, or Infinity for solid.
  function route(g, sx, sy, goal, cost) {
    const n = g.w * g.h, dist = new Float64Array(n).fill(Infinity), prev = new Int32Array(n).fill(-1), done = new Uint8Array(n);
    dist[sy * g.w + sx] = 0;
    for (;;) {
      let u = -1, best = Infinity;
      for (let i = 0; i < n; i++) if (!done[i] && dist[i] < best) { best = dist[i]; u = i; }
      if (u < 0) return null;
      const ux = u % g.w, uy = (u / g.w) | 0;
      if (goal(ux, uy)) {
        const p = [];
        for (let i = u; i !== sy * g.w + sx; i = prev[i]) p.push([i % g.w, (i / g.w) | 0]);
        return p.reverse();
      }
      done[u] = 1;
      for (const [dx, dy] of DIR4) {
        const x = ux + dx, y = uy + dy;
        if (!inside(g, x, y)) continue;
        const i = y * g.w + x, c = cost(x, y);
        if (c < Infinity && best + c < dist[i]) { dist[i] = best + c; prev[i] = u; }
      }
    }
  }
  const manRoute = (g, sx, sy, tx, ty) => route(g, sx, sy, (x, y) => x === tx && y === ty, (x, y) => solidMan(g, x, y) ? Infinity : 1);
  // Nearest place he can stand to a square he may not be able to enter.
  function manNear(g, sx, sy, tx, ty) {
    if (!solidMan(g, tx, ty)) return manRoute(g, sx, sy, tx, ty);
    let best = null;
    for (const [dx, dy] of DIR4) {
      const x = tx + dx, y = ty + dy;
      if (!inside(g, x, y) || solidMan(g, x, y)) continue;
      const p = manRoute(g, sx, sy, x, y);
      if (p && (!best || p.length < best.length)) best = p;
    }
    return best;
  }

  // Move an actor along grid steps. next() returns the next square or null.
  function advance(e, dt, speed, next, arrive) {
    let budget = dt * speed, guard = 0;
    while (budget > 1e-6 && guard++ < 8) {
      if (!e.moving) {
        const n = next();
        if (!n) return;
        e.nx = n[0]; e.ny = n[1]; e.dir = [n[0] - e.x, n[1] - e.y]; e.moving = true; e.t = 0;
      }
      const r = 1 - e.t;
      if (budget >= r) { budget -= r; e.x = e.nx; e.y = e.ny; e.t = 0; e.moving = false; if (arrive) arrive(); }
      else { e.t += budget; budget = 0; }
    }
  }

  // ---------- player input ----------
  function swipe(g, dir, hold) {
    const h = g.hero;
    h.want = dir; h.hold = !!hold; h.used = false; h.path = null;
  }
  function release(g) {
    const h = g.hero;
    h.hold = false;
    if (h.used) h.want = null;
  }
  function tapTo(g, tx, ty) {
    const h = g.hero, sx = h.moving ? h.nx : h.x, sy = h.moving ? h.ny : h.y;
    const special = c => c === 'R' || c === 'N' || c === 'L';
    const ok = (x, y) => inside(g, x, y) && (!solidHero(g, x, y) || special(at(g, x, y)));
    if (!ok(tx, ty)) {
      let best = null, bd = 9;
      for (let y = Math.floor(ty) - 1; y <= ty + 1; y++) for (let x = Math.floor(tx) - 1; x <= tx + 1; x++) {
        const d = Math.abs(x - tx) + Math.abs(y - ty) * 1.01;
        if (ok(x, y) && d < bd) { bd = d; best = [x, y]; }
      }
      if (!best) return null;
      tx = best[0]; ty = best[1];
    }
    const cat = g.cat;
    const cost = (x, y) => {
      if (x === tx && y === ty) return 1;
      if (solidHero(g, x, y) && !(at(g, x, y) === 'L' && g.hasKey)) return Infinity;
      let c = 1;
      if (at(g, x, y) === ',') c += 4;
      if (isHide(g, x, y)) c += 5;
      if (cat && cat.mode === 'sleep' && Math.max(Math.abs(x - cat.x), Math.abs(y - cat.y)) <= 1) c += 4;
      return c;
    };
    const p = route(g, sx, sy, (x, y) => x === tx && y === ty, cost);
    if (!p) return null;
    h.want = null; h.hold = false; h.path = p;
    return { x: tx, y: ty, path: p };
  }

  function bump(g, x, y, d) {
    const h = g.hero, c = at(g, x, y);
    h.path = null; if (!h.hold) h.want = null;
    h.bump = { d, t: 0 }; h.dir = d; h.wait = 0.24;
    if (c === 'L') {
      if (g.hasKey) { g.gatesOpen[x + ',' + y] = true; h.wait = 0.3; h.path = [[x, y]]; emit(g, 'unlock', { x, y }); }
      else { h.want = null; emit(g, 'locked', { x, y }); }
    } else if (c === 'N') {
      h.want = null;
      if (!g.scarf) { g.scarf = true; emit(g, 'scarf', { x, y }); checkReady(g); }
    } else if (c === 'R') {
      h.want = null;
      if (!g.robin.done) emit(g, 'riddle', { x, y });
    } else emit(g, 'thud', { x, y });
  }

  function checkReady(g) {
    if (ready(g) && !g.toldReady) { g.toldReady = true; emit(g, 'ready'); }
  }
  const ready = g => g.apples >= g.applesNeeded && g.scarf;

  function heroArrive(g) {
    const h = g.hero, x = h.x, y = h.y, c = at(g, x, y);
    h.hops++;
    for (const it of g.items) if (!it.got && it.x === x && it.y === y) {
      it.got = true;
      if (it.type === 'apple') { g.apples++; emit(g, 'apple', { x, y, n: g.apples }); checkReady(g); }
      else { g.hasKey = true; emit(g, 'key', { x, y }); }
    }
    if (HIDE.indexOf(c) >= 0) { h.want = null; h.hold = false; emit(g, 'hide', { x, y, c }); }
    else if (c === ',' && g.L.noise) {
      emit(g, 'crunch', { x, y });
      const m = near(g.man);
      if (g.man.mode !== 'chase' && Math.abs(m.x - x) + Math.abs(m.y - y) <= g.L.noise + 1 && Math.hypot(m.x - x, m.y - y) <= g.L.noise) investigate(g, x, y, 'noise');
    } else if (c === 'G') {
      if (ready(g)) { g.phase = 'win'; g.phaseT = 0; emit(g, 'win'); }
      else if (g.time > 1) emit(g, 'notyet', { left: g.applesNeeded - g.apples, scarf: !g.scarf });
    } else emit(g, 'hop', { x, y });
  }

  function investigate(g, x, y, why) {
    const m = g.man;
    if (m.mode !== 'search' || why === 'cat') emit(g, 'heard', { why });
    m.mode = 'search'; m.goal = { x, y }; m.path = null; m.lookT = 0; m.look = 0; m.wait = 0;
  }

  function updHero(g, dt) {
    const h = g.hero;
    h.inv = Math.max(0, h.inv - dt);
    if (h.bump) { h.bump.t += dt / 0.24; if (h.bump.t >= 1) h.bump = null; }
    if (h.wait > 0) { h.wait -= dt; return; }
    advance(h, dt, g.L.hero, () => {
      if (g.phase !== 'play' || h.wait > 0) return null;
      let d = null;
      if (h.want) { d = h.want; h.used = true; if (!h.hold) h.want = null; }
      else if (h.path && h.path.length) { const n = h.path.shift(); d = [n[0] - h.x, n[1] - h.y]; }
      if (!d) return null;
      const x = h.x + d[0], y = h.y + d[1];
      if (!inside(g, x, y)) { h.dir = d; h.path = null; if (!h.hold) h.want = null; return null; }
      if (solidHero(g, x, y)) { bump(g, x, y, d); return null; }
      return [x, y];
    }, () => heroArrive(g));
  }

  function updMan(g, dt) {
    const m = g.man, L = g.L, h = g.hero, hp = near(h), mc = near(m);
    const hid = heroHidden(g) || h.inv > 0;
    let sees = false;
    if (!hid) {
      if (m.mode === 'chase') sees = Math.hypot(hp.x - mc.x, hp.y - mc.y) <= L.range + 2 && los(g, mc.x, mc.y, hp.x, hp.y);
      else sees = sight(g).some(c => c[0] === hp.x && c[1] === hp.y) || (Math.abs(hp.x - mc.x) + Math.abs(hp.y - mc.y) <= 0);
    }
    m.sees = sees;
    if (m.mode !== 'chase') {
      if (sees) { if (m.notice === 0) emit(g, 'hm'); m.notice = Math.min(1, m.notice + dt / L.notice); }
      else m.notice = Math.max(0, m.notice - dt * 0.8);
      if (m.notice >= 1) { m.mode = 'chase'; m.path = null; m.wait = 0; emit(g, 'spotted'); }
    }
    if (m.mode === 'chase') {
      if (sees) g.last = { x: hp.x, y: hp.y };
      advance(m, dt, L.chase, () => {
        const t = g.last, p = t && manNear(g, m.x, m.y, t.x, t.y);
        if (!p || !p.length) {
          if (sees && !hid) return null;
          m.mode = 'search'; m.goal = { x: m.x, y: m.y }; m.path = []; m.lookT = 0; m.look = 0; m.notice = 0;
          emit(g, 'lost');
          return null;
        }
        return p[0];
      }, () => m.steps++);
      return;
    }
    if (sees && m.notice > 0 && m.notice < 1) {           // stops for a closer look, which gives a child time to react
      if (m.moving) advance(m, dt, L.walk, () => null, () => m.steps++);
      return;
    }
    if (m.mode === 'search') {
      let looking = false;
      advance(m, dt, L.walk * 1.45, () => {
        if (!m.path) m.path = manNear(g, m.x, m.y, m.goal.x, m.goal.y) || [];
        if (m.path.length) return m.path.shift();
        looking = true; return null;
      }, () => m.steps++);
      if (looking) {
        m.lookT += dt;
        const k = Math.min(3, Math.floor(m.lookT / 0.6));
        const order = [[0, 1], [-1, 0], [0, -1], [1, 0]];
        m.dir = order[k];
        if (m.lookT > 2.4) { m.mode = 'patrol'; m.path = null; m.lookT = 0; nearestWp(g); emit(g, 'giveup'); }
      }
      return;
    }
    // patrol
    if (m.wait > 0) {
      m.wait -= dt;
      return;
    }
    advance(m, dt, L.walk, () => {
      if (m.wait > 0) return null;
      const P = L.patrol;
      for (let k = 0; k < 3; k++) {
        const p = P[m.wp];
        if (m.x === p[0] && m.y === p[1]) { const w = p[2]; m.wp = (m.wp + 1) % P.length; m.path = null; if (w && k === 0) { m.wait = w; return null; } continue; }
        break;
      }
      const p = P[m.wp];
      if (!m.path || !m.path.length) m.path = manRoute(g, m.x, m.y, p[0], p[1]);
      return m.path && m.path.length ? m.path.shift() : null;
    }, () => m.steps++);
  }
  function nearestWp(g) {
    const m = g.man; let best = 1e9;
    g.L.patrol.forEach((p, i) => {
      const r = manRoute(g, m.x, m.y, p[0], p[1]);
      if (r && r.length < best) { best = r.length; m.wp = i; }
    });
  }

  function updCat(g, dt) {
    const c = g.cat; if (!c) return;
    const S = g.L.cat, h = g.hero, hp = near(h), hid = heroHidden(g) || h.inv > 0;
    if (c.mode === 'sleep') {
      const close = !hid && Math.max(Math.abs(hp.x - c.x), Math.abs(hp.y - c.y)) <= 1;
      if (close) { if (c.stir === 0) emit(g, 'stir'); c.stir += dt / S.wake; } else c.stir = Math.max(0, c.stir - dt * 0.5);
      if (c.stir >= 1) { c.mode = 'awake'; c.left = S.awake; c.stir = 1; c.wait = 0.55; emit(g, 'meow', { x: c.x, y: c.y }); if (g.man.mode !== 'chase') investigate(g, hp.x, hp.y, 'cat'); }
      return;
    }
    if (c.wait > 0) { c.wait -= dt; return; }
    if (c.mode === 'awake') {
      c.left -= dt * (hid ? 2 : 1);
      if (c.left <= 0) c.mode = 'home';
      if (hid) { if (c.moving) advance(c, dt, S.speed, () => null); return; }
      advance(c, dt, S.speed, () => {
        const p = route(g, c.x, c.y, (x, y) => x === hp.x && y === hp.y, (x, y) => solidCat(g, x, y) ? Infinity : 1);
        return p && p.length ? p[0] : null;
      });
      return;
    }
    advance(c, dt, 1.8, () => {
      const p = route(g, c.x, c.y, (x, y) => x === c.bed.x && y === c.bed.y, (x, y) => solidCat(g, x, y) ? Infinity : 1);
      return p && p.length ? p[0] : null;
    }, () => { if (c.x === c.bed.x && c.y === c.bed.y) { c.mode = 'sleep'; c.stir = 0; c.dir = [1, 0]; emit(g, 'catsleep'); } });
  }

  function checkCaught(g) {
    const h = g.hero;
    if (h.inv > 0 || heroHidden(g)) return;
    const p = pos(h), m = pos(g.man);
    let by = null;
    if (Math.hypot(p.x - m.x, p.y - m.y) < 0.62) by = 'man';
    if (g.cat && g.cat.mode === 'awake' && !(g.cat.wait > 0)) { const c = pos(g.cat); if (Math.hypot(p.x - c.x, p.y - c.y) < 0.55) by = by || 'cat'; }
    if (by) {
      g.phase = 'caught'; g.phaseT = 0; g.by = by; g.lives--; g.caught++;
      h.want = null; h.hold = false; h.path = null;
      emit(g, 'caught', { by, lives: g.lives });
    }
  }

  function respawn(g) {
    const h = g.hero, c = g.cat;
    Object.assign(h, { x: g.home.x, y: g.home.y, nx: g.home.x, ny: g.home.y, t: 0, moving: false, dir: [0, 1], want: null, hold: false, path: null, inv: 1.5, bump: null, wait: 0 });
    placeMan(g);
    if (c) Object.assign(c, { x: c.bed.x, y: c.bed.y, nx: c.bed.x, ny: c.bed.y, t: 0, moving: false, dir: [1, 0], mode: 'sleep', stir: 0, wait: 0 });
    g.phase = 'play'; g.phaseT = 0;
    emit(g, 'respawn');
  }

  function update(g, dt) {
    g.phaseT += dt;
    if (g.phase === 'caught') {
      if (g.phaseT > 1.9) { if (g.lives <= 0) { g.phase = 'over'; g.phaseT = 0; g.why = 'lives'; emit(g, 'over'); } else respawn(g); }
      return;
    }
    if (g.phase !== 'play') return;
    const before = g.time;
    g.time += dt;
    if (g.L.limit) {
      const left = g.L.limit - g.time;
      if (left <= 15 && Math.ceil(left) !== Math.ceil(g.L.limit - before) && left > 0) emit(g, 'tick', { left: Math.ceil(left) });
      if (left <= 0) { g.time = g.L.limit; g.phase = 'over'; g.phaseT = 0; g.why = 'time'; emit(g, 'over'); return; }
    }
    updHero(g, dt);
    if (g.phase !== 'play') return;
    // Sent back to the gate with everything already gathered: that is home, so the game is won.
    if (!g.hero.moving && g.hero.inv < 0.9 && at(g, g.hero.x, g.hero.y) === 'G' && ready(g)) { g.phase = 'win'; g.phaseT = 0; emit(g, 'win'); return; }
    updMan(g, dt);
    updCat(g, dt);
    checkCaught(g);
  }

  function answerRiddle(g, right) {
    g.robin.done = true;
    if (right) { g.lives = Math.min(4, g.lives + 1); emit(g, 'bonus'); }
  }

  // Three stars, each full (1), half (0.5) or empty (0): apples, lives, time.
  function stars(g) {
    const won = g.phase === 'win', f = g.apples / g.applesNeeded;
    const apples = f >= 1 ? 1 : f >= 0.5 ? 0.5 : 0;
    const lives = !won ? 0 : g.lives >= 3 ? 1 : 0.5;
    const time = !won ? 0 : g.time <= g.L.par ? 1 : g.time <= g.L.par * 1.6 ? 0.5 : 0;
    return { apples, lives, time, total: apples + lives + time };
  }

  const RIDDLES = [
    { q: 'I ring and ring, but I have no finger. What am I?', a: 'bell', no: ['mitten', 'apple'], hint: 'Ding, dong!' },
    { q: 'I am tall when I am new and short when I am old. What am I?', a: 'candle', no: ['tree', 'snowman'], hint: 'I glow in the dark.' },
    { q: 'I am full of needles, but I cannot sew. What am I?', a: 'tree', no: ['mitten', 'cabbage'], hint: 'You can hang a star on me.' },
    { q: 'I have a head, but no nose and no toes. What am I?', a: 'cabbage', no: ['snowman', 'mitten'], hint: 'I grow in the garden.' },
    { q: 'I have a carrot, but I never eat it. Who am I?', a: 'snowman', no: ['bell', 'cabbage'], hint: 'The sun makes me sad.' },
    { q: 'We are two, and we go out only in the cold. What are we?', a: 'mitten', no: ['apple', 'bell'], hint: 'Put your hands in!' },
    { q: 'Cut me across and you will find a star. What am I?', a: 'apple', no: ['snowflake', 'cabbage'], hint: 'Crunch! I am sweet.' },
    { q: 'I fall all day, but I never get hurt. What am I?', a: 'snowflake', no: ['candle', 'tree'], hint: 'Catch me on your nose.' },
    { q: 'I hang by the fire with no foot in me. What am I?', a: 'stocking', no: ['candle', 'mitten'], hint: 'I like to be full on Christmas day.' },
    { q: 'I grow down, not up, and I drip in the sun. What am I?', a: 'icicle', no: ['tree', 'stocking'], hint: 'Look at the edge of the roof.' }
  ];

  root.PWCore = { LEVELS, RIDDLES, newGame, update, swipe, release, tapTo, sight, heroHidden, pos, near, stars, answerRiddle, ready, isHide, at, gateOpen, solidHero, solidMan, route, los, opaque, rngFrom };
})(typeof window !== 'undefined' ? window : globalThis);

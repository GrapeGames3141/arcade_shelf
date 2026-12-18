/* QUEST TYPE: Mine Cart Division
   Long division as sharing a pile of ore among mine carts. Fifty levels, ten in each biome.

   1. MATHS     pure functions: working out, puzzle makers, checks
   2. WORDS     prompts, feedback for each kind of slip, hints, Explain It
   3. SCENE     the pile and the carts
   4. SLATE     the board the player writes on
   5. PLAY      one function per kind of puzzle
   6. LEVELS    the fifty levels, and the block each one unlocks
   7. REGISTER                                                                    */
(function () {
  const el = BQ.el, num = BQ.num;

  /* ------------------------------------------------------------ 1. MATHS */

  const PLACES = [['one', 'ones'], ['ten', 'tens'], ['hundred', 'hundreds'], ['thousand', 'thousands'], ['ten thousand', 'ten thousands']];
  const units = (n, place) => num(n) + ' ' + PLACES[place][n === 1 ? 0 : 1];
  const digitsOf = n => String(n).split('').map(Number);
  const digitSum = n => digitsOf(n).reduce((a, b) => a + b, 0);
  const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
  const gcd = (a, b) => (b ? gcd(b, a % b) : a);
  const lcm = list => list.reduce((a, b) => a * b / gcd(a, b), 1);
  const words = list => list.length < 3 ? list.join(' and ') : list.slice(0, -1).join(', ') + ' and ' + list[list.length - 1];
  const was = n => (n === 1 ? 'was' : 'were');

  /* The whole long division, one round per digit of the answer.
     p: what is being shared, q: each cart's share, m: how much that uses, r: what is left. */
  function workOut(n, d) {
    const D = digitsOf(n), rounds = [];
    let start = 0, p = D[0];
    while (p < d && start < D.length - 1) p = p * 10 + D[++start];
    for (let col = start; col < D.length; col++) {
      if (col > start) p = rounds[rounds.length - 1].r * 10 + D[col];
      const q = Math.floor(p / d);
      rounds.push({ col, place: D.length - 1 - col, p, q, m: q * d, r: p - q * d });
    }
    return { n, d, D, start, rounds, q: Math.floor(n / d), r: n % d };
  }

  /* Keeps picking random piles until one fits the level's rule. */
  function findPile(rng, earlier, ds, qLo, qHi, rule) {
    for (let t = 0; t < 30000; t++) {
      const d = rng.pick(ds), q = rng.int(qLo, qHi), r = rng.int(0, d - 1), n = q * d + r;
      if (earlier.some(e => e.n === n || (e.d === d && e.q === q))) continue;
      const w = workOut(n, d);
      if (rule(w)) return w;
    }
    throw new Error('No pile fits');
  }
  const leaves = w => w.rounds.slice(0, -1).filter(x => x.r > 0).length;   // rounds that need breaking up
  const long = (w, extra) => Object.assign({ kind: 'long', n: w.n, d: w.d, q: w.q, r: w.r }, extra);

  /* Rules the levels mix and match. */
  const L2 = w => w.n > 9 && w.n < 100, L3 = w => w.n > 99 && w.n < 1000, L4 = w => w.n > 999 && w.n < 10000;
  const nz = w => !String(w.q).includes('0');
  const gap = w => String(w.q).slice(1, -1).includes('0');
  const endZero = w => w.q > 9 && String(w.q).endsWith('0');
  const fair = w => !w.rounds.some(x => !x.q && !x.p);                      // a zero spot should still have pieces waiting
  const lp = (ds, qLo, qHi, rule, extra) => (i, rng, e) => long(findPile(rng, e, ds, qLo, qHi, rule), extra);

  /* "About how much each?" is the first digit of the answer in its place. */
  const estimateOf = w => w.rounds[0].q * 10 ** w.rounds[0].place;
  const guesses = w => { const e = estimateOf(w); return [e / 10, e, e * 10]; };

  /* Burnt pages: hide digits, but only as many as can be worked out one at a time.
     Every digit on the page is a cell, and every row of the working is a rule about cells. */
  function page(n, d) {
    const w = workOut(n, d), cells = [], rules = [], dw = String(d).length;
    const write = (row, lastCol, value, role) => {
      const s = String(value);
      return s.split('').map((ch, i) => {
        cells.push({ row, col: lastCol - s.length + 1 + i, val: +ch, role, lead: i === 0 && s.length > 1 });
        return cells.length - 1;
      });
    };
    const dCells = write(1, dw - 1, d, 'divisor');
    cells[dCells[0]].lead = true;
    const nCells = write(1, dw + w.D.length - 1, n, 'dividend');
    nCells.forEach((c, i) => { cells[c].lead = i === 0; });
    let pCells = nCells.slice(0, w.start + 1);
    w.rounds.forEach((x, k) => {
      const at = dw + x.col;
      const qCell = write(0, at, x.q, 'top'), mCells = write(2 + 2 * k, at, x.m, 'used'), rCells = write(3 + 2 * k, at, x.r, 'left');
      if (k === 0) cells[qCell[0]].lead = true;
      rules.push({ type: 'times', k, parts: [qCell, dCells, mCells], ok: (q, dd, m) => q * dd === m });
      rules.push({ type: 'minus', k, parts: [pCells, mCells, rCells], ok: (p, m, r) => p - m === r });
      rules.push({ type: 'small', k, parts: [rCells, dCells], ok: (r, dd) => r < dd });
      if (k < w.rounds.length - 1) {
        const down = write(3 + 2 * k, at + 1, w.D[x.col + 1], 'down');
        rules.push({ type: 'down', k: k + 1, parts: [down, [nCells[x.col + 1]]], ok: (a, b) => a === b });
        pCells = rCells.concat(down);
      }
    });
    return { w, dw, cells, rules, rows: 2 + 2 * w.rounds.length, cols: dw + w.D.length };
  }
  /* Looks at one rule at a time and crosses off digits that cannot fit.
     Returns the order the burnt digits fall in, or null if the page gets stuck. */
  function crack(pg, burnt, known) {
    const options = pg.cells.map((c, i) => burnt.has(i) && !(known && known.has(i)) ? range(c.lead ? 1 : 0, 9) : [c.val]);
    const order = [];
    for (let moved = true; moved;) {
      moved = false;
      for (const rule of pg.rules) {
        const ids = [...new Set(rule.parts.flat())], open = ids.filter(i => options[i].length > 1);
        if (!open.length) continue;
        if (open.reduce((t, i) => t * options[i].length, 1) > 12000) continue;
        const can = new Map(open.map(i => [i, new Set()])), pick = {};
        ids.forEach(i => { pick[i] = options[i][0]; });
        const value = part => part.reduce((v, i) => v * 10 + pick[i], 0);
        (function go(k) {
          if (k === open.length) { if (rule.ok(...rule.parts.map(value))) open.forEach(i => can.get(i).add(pick[i])); return; }
          for (const v of options[open[k]]) { pick[open[k]] = v; go(k + 1); }
        })(0);
        for (const i of open) {
          const left = options[i].filter(v => can.get(i).has(v));
          if (left.length < options[i].length) {
            options[i] = left; moved = true;
            if (left.length === 1) order.push({ cell: i, rule });
          }
        }
      }
    }
    return options.every(o => o.length === 1) ? order : null;
  }
  function burn(rng, w, want) {
    const pg = page(w.n, w.d), burnt = new Set();
    for (const i of rng.shuffle(pg.cells.map((_, k) => k))) {
      if (burnt.size >= want) break;
      burnt.add(i);
      if (!crack(pg, burnt)) burnt.delete(i);
    }
    return burnt.size === want ? [...burnt].sort((a, b) => a - b) : null;
  }
  /* Three-digit piles over one-digit trains, or four-digit piles. */
  const burnt3 = counts => (i, rng, e) => {
    for (let t = 0; t < 500; t++) {
      const w = findPile(rng, e, [4, 6, 7, 8, 9], i === 0 ? 12 : 23, 98, x => L3(x) && x.start === 1 && x.q % 10 > 1 && x.rounds[0].m > 9 && x.rounds[1].m > 9 && (x.r > 0 || i === 0));
      const holes = burn(rng, w, counts[i]);
      if (holes) return { kind: 'burnt', n: w.n, d: w.d, q: w.q, r: w.r, burnt: holes };
    }
    throw new Error('No burnt page fits');
  };
  const burnt4 = counts => (i, rng, e) => {
    for (let t = 0; t < 500; t++) {
      const w = findPile(rng, e, [3, 4, 6, 7, 8, 9], 112, 999, x => L4(x) && x.start === 1 && nz(x) && x.rounds.every(r => r.m > 9));
      const holes = burn(rng, w, counts[i]);
      if (holes) return { kind: 'burnt', n: w.n, d: w.d, q: w.q, r: w.r, burnt: holes };
    }
    throw new Error('No burnt page fits');
  };

  /* Mystery piles: every number in the range that fits every clue. */
  const fits = (clue, n) => clue.by ? n % clue.by === clue.left : digitSum(n) === clue.sum;
  const pilesThatFit = (lo, hi, clues) => range(lo, hi).filter(n => clues.every(c => fits(c, n)));

  /* style 0: every train is one short. 1: three trains. 2: two trains and a digit sum. 3: every train leaves the same. */
  function makeMystery(rng, style, earlier) {
    for (let t = 0; t < 20000; t++) {
      let lo = [20, 50, 100][style], hi = [99, 150, 300][style], n, clues;
      if (style === 3) {
        const S = rng.pick([[3, 4, 5], [4, 5, 6], [2, 5, 7], [3, 4, 7], [4, 6, 7], [2, 3, 7], [2, 3, 5]]), L = lcm(S), k = rng.int(1, S[0] - 1);
        lo = 10 * rng.int(2, 12); hi = lo + L - 1;
        n = range(lo, hi).find(x => x % L === k);
        clues = S.map(b => ({ by: b, left: k }));
      } else if (style === 0) {                     // the pile is one short of sharing evenly both ways
        const a = rng.int(3, 9), b = rng.int(a + 1, 12), L = lcm([a, b]);
        if (L < 2 * b || L > 130) continue;
        lo = 10 * rng.int(2, 8); hi = lo + L - 1;
        n = range(lo, hi).find(x => (x + 1) % L === 0);
        clues = [{ by: a, left: a - 1 }, { by: b, left: b - 1 }];
      } else {
        n = rng.int(lo, hi);
        {
          const by = rng.shuffle(style === 1 ? [3, 4, 5, 6, 7, 8] : [6, 7, 8, 9, 10, 11]).slice(0, style === 1 ? 3 : 2).sort((a, b) => a - b);
          clues = by.map(b => ({ by: b, left: n % b }));
          if (style === 2) clues.push({ sum: digitSum(n) });
        }
      }
      if (earlier && earlier.some(e => e.n === n)) continue;
      if (clues.some(c => c.left === 0) || (style === 0 && n % (clues[0].by + clues[1].by) === 0)) continue;
      if (!clues.every(c => fits(c, n)) || pilesThatFit(lo, hi, clues).length !== 1) continue;
      if (clues.some((c, i) => pilesThatFit(lo, hi, clues.filter((_, j) => j !== i)).length === 1)) continue;  // every clue is needed
      return { kind: 'mystery', style, n, lo, hi, clues };
    }
    throw new Error('No mystery fits');
  }
  const mystery = style => (i, rng, e) => makeMystery(rng, style, e);

  /* What a remainder means: full boxes only, boxes for every ore, or ore still needed. */
  const JOBS = ['full', 'boxes', 'more'];
  const jobAnswer = p => p.job === 'boxes' ? p.q + 1 : p.job === 'full' ? p.q : p.d - p.r;

  /* Quick shares from times facts. mode: fact, left (with a remainder), tens or hundreds. */
  const quick = (mode, ds, lo, hi) => (i, rng, e) => {
    const t = mode === 'tens' ? 10 : mode === 'hundreds' ? 100 : 1;
    for (let k = 0; k < 5000; k++) {
      const d = rng.pick(ds), q = rng.int(lo, hi) * t, r = mode === 'left' ? rng.int(1, d - 1) : 0, n = q * d + r;
      if (n < 10 || e.some(x => x.n === n || (x.d === d && x.q === q))) continue;
      return { kind: 'quick', mode, n, d, q, r };
    }
    throw new Error('No quick share fits');
  };

  /* Story puzzles that run sharing backwards.
     pile: find the pile. carts / cartsLeft: find the number of carts. reshare: share the same pile again. */
  const story = (type, o) => (i, rng, e) => {
    for (let k = 0; k < 20000; k++) {
      const d = rng.int(o.d[0], o.d[1]), q = rng.int(o.q[0], o.q[1]), r = type === 'carts' ? 0 : rng.int(1, d - 1), n = q * d + r;
      if (n > o.max || e.some(x => x.n === n)) continue;
      if (type !== 'reshare') return { kind: 'story', type, n, d, q, r };
      const d2 = rng.int(o.d[0], o.d[1]), q2 = Math.floor(n / d2), r2 = n % d2;
      if (d2 === d || r2 === 0 || q2 < 10 || Math.abs(q2 - q) < 2) continue;
      return { kind: 'story', type, n, d, q, r, d2, q2, r2 };
    }
    throw new Error('No story fits');
  };

  /* Which trains can share a pile evenly? need(n, good) can ask for more. */
  const even = (opts, lo, hi, need) => (i, rng, e) => {
    for (let k = 0; k < 20000; k++) {
      const n = rng.int(lo, hi), good = opts.filter(d => n % d === 0);
      if (good.length < 1 || good.length > opts.length - 2 || e.some(x => x.n === n)) continue;
      if (need && !need(n, good)) continue;
      return { kind: 'even', n, opts, good };
    }
    throw new Error('No even share fits');
  };

  /* A pile with one digit rubbed out. Exactly one digit lets the train share it evenly. */
  const hidden = (ds, lens) => (i, rng, e) => {
    for (let k = 0; k < 50000; k++) {
      const d = rng.pick(ds), len = rng.pick(lens), digits = Array.from({ length: len }, (_, j) => rng.int(j ? 0 : 1, 9)), at = rng.int(0, len - 1);
      const make = x => +digits.map((v, j) => j === at ? x : v).join('');
      const works = range(at ? 0 : 1, 9).filter(x => make(x) % d === 0);
      if (works.length !== 1) continue;
      const n = make(works[0]);
      if (n / d < 10 || e.some(x => x.n === n)) continue;
      return { kind: 'digit', n, d, at, x: works[0] };
    }
    throw new Error('No hidden digit fits');
  };

  /* Pip's work: the same long division with one slip, carried on from there the way a person would.
     slip.type is divide (digit on top too small), multiply, subtract or bring (wrong digit brought down). */
  function rookie(n, d, slip) {
    const w = workOut(n, d), rows = [];
    let p = w.rounds[0].p;
    for (let k = 0; k < w.rounds.length; k++) {
      const col = w.rounds[k].col;
      let down = null;
      if (k > 0) {
        down = slip.type === 'bring' && slip.k === k - 1 ? slip.value : w.D[col];
        p = rows[k - 1].r * 10 + down;
      }
      const q = slip.type === 'divide' && slip.k === k ? slip.value : Math.floor(p / d);
      const m = slip.type === 'multiply' && slip.k === k ? slip.value : q * d;
      const r = slip.type === 'subtract' && slip.k === k ? slip.value : p - m;
      if (q < 0 || q > 9 || m < 0 || r < 0) return null;
      if (k < w.rounds.length - 1 && r >= d) return null;                     // Pip would get stuck with two digits on top
      rows.push({ col, place: w.rounds[k].place, p, q, m, r, down });
    }
    const q = +rows.map(x => x.q).join(''), r = rows[rows.length - 1].r;
    return q === w.q && r === w.r ? null : { rows, q, r };
  }
  const fix = (ds, qLo, qHi, rule, types) => (i, rng, e) => {
    for (let t = 0; t < 3000; t++) {
      const w = findPile(rng, e, ds, qLo, qHi, rule), type = rng.pick(types), last = w.rounds.length - 1;
      const k = type === 'divide' ? last : type === 'bring' ? rng.int(0, last - 1) : rng.int(0, last);
      if (k < 0) continue;
      const x = w.rounds[k];
      let options = [];
      if (type === 'divide' && x.q > 0) options = [x.q - 1];
      if (type === 'multiply' && x.q > 0) options = [x.m + 1, x.m - 1, x.m + 2, x.m - 2, x.m + 10, x.m - 10];
      if (type === 'subtract' && x.q > 0) options = [x.r + 1, x.r - 1, x.r + 2, x.r + 10];
      if (type === 'bring') options = [w.D[x.col], w.D[x.col + 2]];
      for (const value of rng.shuffle(options.filter(v => v !== undefined && v >= 0))) {
        const pip = rookie(w.n, w.d, { type, k, value });
        if (pip) return { kind: 'fix', n: w.n, d: w.d, q: w.q, r: w.r, slip: { type, k, value }, pip };
      }
    }
    throw new Error('No slip fits');
  };

  /* Used by the tests: returns a list of everything wrong with a puzzle. */
  function check(p) {
    const bad = [], need = (ok, msg) => { if (!ok) bad.push(msg); };
    switch (p.kind) {
      case 'mystery': {
        const all = pilesThatFit(p.lo, p.hi, p.clues);
        need(all.length === 1 && all[0] === p.n, 'mystery has ' + all.length + ' answers');
        need(p.clues.every((c, i) => pilesThatFit(p.lo, p.hi, p.clues.filter((_, j) => j !== i)).length > 1), 'a mystery clue is not needed');
        return bad;
      }
      case 'quick':
        need(p.q * p.d + p.r === p.n && p.r >= 0 && p.r < p.d, 'quick share does not add up');
        need((p.r > 0) === (p.mode === 'left'), 'quick share leftover does not suit its mode');
        need(p.q % (p.mode === 'tens' ? 10 : p.mode === 'hundreds' ? 100 : 1) === 0, 'quick share is not in tens or hundreds');
        return bad;
      case 'story':
        need(p.q * p.d + p.r === p.n && p.r < p.d, 'story does not add up');
        need((p.r === 0) === (p.type === 'carts'), 'story leftover does not suit its type');
        if (p.type === 'reshare') need(p.q2 * p.d2 + p.r2 === p.n && p.r2 > 0 && p.r2 < p.d2 && Math.abs(p.q2 - p.q) >= 2, 'second sharing does not add up');
        return bad;
      case 'even':
        need(p.good.join() === p.opts.filter(d => p.n % d === 0).join(), 'even list is wrong');
        need(p.good.length >= 1 && p.good.length <= p.opts.length - 2, 'even needs trains that work and trains that do not');
        return bad;
      case 'digit': {
        const s = String(p.n), works = range(p.at ? 0 : 1, 9).filter(x => +(s.slice(0, p.at) + x + s.slice(p.at + 1)) % p.d === 0);
        need(works.length === 1 && works[0] === p.x && +s[p.at] === p.x, 'hidden digit has ' + works.length + ' answers');
        need(p.n / p.d >= 10, 'hidden-digit pile is too small');
        return bad;
      }
      case 'fix': {
        const again = rookie(p.n, p.d, p.slip);
        need(!!again && JSON.stringify(again) === JSON.stringify(p.pip), 'Pip’s page does not follow from the slip');
        need(!!again && (again.q !== p.q || again.r !== p.r), 'Pip’s answer is not wrong');
        break;
      }
    }
    const w = workOut(p.n, p.d);
    need(p.q * p.d + p.r === p.n, 'q x d + r is not n');
    need(p.r >= 0 && p.r < p.d, 'remainder is not smaller than the divisor');
    need(+w.rounds.map(x => x.q).join('') === p.q, 'rounds do not spell the quotient');
    need(w.rounds[w.rounds.length - 1].r === p.r, 'last round leaves the wrong remainder');
    need(w.rounds.every(x => x.q >= 0 && x.q <= 9), 'a quotient digit is not one digit');
    if (p.estimate) { const g = estimateOf(w); need(g >= 10 && p.q >= g && p.q < g + 10 ** w.rounds[0].place, 'the estimate does not fit'); }
    if (p.job) { need(p.r > 0, 'a job needs a remainder'); if (p.job === 'more') need(p.d !== 2 * p.r, 'job answer looks like the leftover'); }
    if (p.kind === 'burnt') {
      /* Brute force: no other division of the same shape matches the digits you can see. */
      const me = page(p.n, p.d), hole = new Set(p.burnt), shape = pg => pg.cells.map(c => c.row + '.' + c.col).join(), mine = shape(me);
      const idx = role => me.cells.map((c, i) => c.role === role ? i : -1).filter(i => i >= 0), dIdx = idx('divisor'), nIdx = idx('dividend');
      const seen = (v, list) => { const s = String(v); return s.length === list.length && list.every((ci, k) => hole.has(ci) || +s[k] === me.cells[ci].val); };
      let found = 0;
      for (let d = 1; d < 10 ** dIdx.length; d++) {
        if (!seen(d, dIdx)) continue;
        for (let n = 10 ** (nIdx.length - 1); n < 10 ** nIdx.length; n++) {
          if (n < d || !seen(n, nIdx)) continue;
          const pg = page(n, d);
          if (pg.cells.length === me.cells.length && shape(pg) === mine && pg.cells.every((c, i) => hole.has(i) || c.val === me.cells[i].val)) found++;
        }
      }
      need(found === 1, 'burnt page has ' + found + ' answers');
      need(!!crack(me, hole), 'burnt page cannot be worked out step by step');
    }
    return bad;
  }

  /* ------------------------------------------------------------ 2. WORDS */

  const ACTIONS = [['divide', '÷', 'Divide'], ['multiply', '×', 'Multiply'], ['subtract', '−', 'Subtract'], ['bring', '', 'Bring down']];

  function promptFor(s, w) {
    const { d } = w, x = s.round, many = PLACES[x.place][1];
    switch (s.type) {
      case 'estimate': return `Before you divide: about how much will each of the ${d} carts get from ${num(w.n)} ore?`;
      case 'start': return `${d} carts are waiting. Which is the smallest start that gives every cart at least one?`;
      case 'divide': return `Share ${units(x.p, x.place)} with ${d} carts. How many ${many} does each cart get?`;
      case 'multiply': return `${d} carts with ${units(x.q, x.place)} each. How many ${many} did you use?`;
      case 'subtract': return `You had ${units(x.p, x.place)} and used ${num(x.m)}. How many ${many} are left?`;
      case 'bring': {
        const next = PLACES[x.place - 1][1];
        return x.r ? `Break the ${units(x.r, x.place)} into ${num(x.r * 10)} ${next}. Then bring down the ${next} digit. Tap it in the big number.`
                   : `No ${many} left. Bring down the ${next} digit. Tap it in the big number.`;
      }
    }
  }

  /* What went wrong, said kindly and exactly. */
  function slip(s, w, v) {
    const { d } = w, x = s.round, k = s.k + 1, many = PLACES[x.place][1];
    if (s.type === 'divide') {
      if (v * d > x.p) return `Check your dividing in step ${k}. ${v} each for ${d} carts needs ${num(v * d)} ${many}, and you only have ${num(x.p)}.`;
      return `Check your dividing in step ${k}. ${v} each uses ${num(v * d)}, so ${num(x.p - v * d)} would be left. That's enough to give every cart one more.`;
    }
    if (s.type === 'multiply') {
      const head = `Check your multiplication in step ${k}. `;
      if (v === x.q + d) return head + `It looks like you added ${x.q} and ${d}. You need ${d} groups of ${x.q}.`;
      if (v !== x.m && v % d === 0 && Math.abs(v - x.m) === d) return head + `That's ${v / d} groups of ${d}. You need ${x.q} groups of ${d}.`;
      if (v % 10 === x.m % 10) return head + 'Your ones digit is right. Look again at the tens.';
      return head + `${x.q} × ${d} means ${d} carts with ${x.q} in each.`;
    }
    if (s.type === 'subtract') {
      const head = `Check your subtraction in step ${k}. `;
      const a = digitsOf(x.p), b = digitsOf(x.m); while (b.length < a.length) b.unshift(0);
      const flipped = +a.map((n, i) => Math.abs(n - b[i])).join(''), pl = a.length - 1 - a.findIndex((n, i) => n < b[i]);
      if (v === x.p + x.m) return head + 'It looks like you added. Ore that went into the carts leaves the pile.';
      if (v === flipped && a.some((n, i) => n < b[i])) return head + `You can't take ${b[a.length - 1 - pl]} from ${a[a.length - 1 - pl]} yet. Trade 1 from the next digit to the left first.`;
      if (v === x.r + 10) return head + 'You traded a ten, so the tens digit should go down by 1.';
      if (Math.abs(v - x.r) === 1) return head + `So close, just one away. Count up from ${num(x.m)} to ${num(x.p)}.`;
      return head + `What is ${num(x.p)} take away ${num(x.m)}?`;
    }
  }

  const jumps = (list, tail) => el('div', { class: 'jumps' }, ...list.map(n => el('b', {}, num(n))), tail ? el('b', { class: 'past' }, num(tail)) : null);

  /* How to get from a up to b in easy jumps. */
  function countUp(a, b) {
    if (b - a <= 9) return { list: range(a + 1, b), text: `Count up from ${num(a)} to ${num(b)}, one at a time:` };
    const ten = Math.ceil((a + 1) / 10) * 10;
    return { list: [ten, b], text: `Jump from ${num(a)} up to ${num(ten)}, then from ${num(ten)} up to ${num(b)}. Add the two jumps.` };
  }

  function hintsFor(s, w, last, fill) {
    const { d, n } = w, x = s.round, many = PLACES[x.place][1], skill = 'division.' + s.type, key = s.k + s.type;
    const wrap = (nudge, bigger, text, f) => ({ key, skill, nudge, bigger, show: { text, fill: f } });
    if (s.type === 'estimate') {
      return wrap('Look at the biggest pieces. Which place will the answer start in?',
        `Try each guess: multiply it by ${d} and see which lands closest to ${num(n)}.`,
        el('div', {}, ...guesses(w).map(v => el('p', {}, `${num(v)} × ${d} = ${num(v * d)}`)), `Which one is closest to ${num(n)}?`));
    }
    if (s.type === 'start') {
      const first = w.D[0], k = w.D.length - 1;
      return wrap(`Try just the first digit. Can ${d} carts each get one from ${units(first, k)}?`,
        `If there aren't enough, trade them for the next size down. ${units(first, k)} ${first === 1 ? 'is' : 'are'} the same as ${units(first * 10, k - 1)}, plus the ${units(w.D[1], k - 1)} you already have.`,
        `${units(x.p, x.place)} is the first pile with at least ${d} in it, so that's where you start.`, fill);
    }
    if (s.type === 'divide') {
      if (x.q === 0) return wrap(`You have ${units(x.p, x.place)} and ${d} carts. Is there enough for one each?`,
        `There isn't enough for every cart to get even one. What digit means "none"?`,
        `Nobody gets any ${many} this time, but the spot on top can't stay empty. Write the digit that holds an empty place.`);
      const round = Math.round(d / 10) * 10, big = d > 10 && d % 10;
      return wrap(`Think about groups of ${d}. How many fit into ${num(x.p)} without going over?`,
        big ? `${d} is close to ${round}. How many ${round}s fit in ${num(x.p)}? Try that many ${d}s, then go up or down one if you need to.`
            : `Count up by ${d}s: ${d}, ${2 * d}, ${3 * d}… Stop before you pass ${num(x.p)}.`,
        el('div', {}, `Counting up by ${d}s:`, jumps(range(1, x.q).map(i => i * d), (x.q + 1) * d), `${num((x.q + 1) * d)} goes past ${num(x.p)}, so it doesn't count. How many jumps landed?`));
    }
    if (s.type === 'multiply') {
      const how = d > 10 && d % 10 ? `${x.q} × ${d} is ${x.q} × ${d - d % 10} and ${x.q} × ${d % 10} put together.`
        : x.q > 5 && d !== 10 ? `Start with 5 × ${d} = ${5 * d}. Then add ${BQ.count(x.q - 5, 'more group')} of ${d}.`
        : x.q === 1 ? `One group of ${d}.` : `Add ${d} together ${x.q} times.`;
      return wrap('Every cart got the same amount. What do you do with equal groups?', `Work out ${x.q} × ${d}. ${how}`,
        `${how} That makes ${num(x.m)}.`, fill);
    }
    if (s.type === 'subtract') {
      const c = countUp(x.m, x.p);
      const show = x.r === 0 ? el('div', {}, `You had ${num(x.p)} and used ${num(x.m)}: exactly the same. Think about what's left on the ground when every piece is loaded.`)
        : last ? el('div', {}, c.text, jumps(c.list), 'How far did you go?')
        : el('div', {}, c.text, jumps(c.list), `That's ${num(x.r)}.`);
      return wrap('The ore in the carts has left the pile. What do you do to find what still sits there?',
        `Work out ${num(x.p)} − ${num(x.m)}. You can count up from ${num(x.m)} to ${num(x.p)}.`, show, last ? null : fill);
    }
    const next = PLACES[x.place - 1][1];
    return wrap(`Look at ${num(n)}. Which digits have you shared already?`,
      `You just finished the ${many}. The next place to the right is the ${next}.`,
      `The ${next} digit comes down next to what was left over. Now you have ${num(x.r * 10 + w.D[x.col + 1])} ${next} to share.`, fill);
  }

  /* "Explain It": pick the reason that makes the step work. Each level names its topic. */
  function explain(level, p) {
    const topic = LEVELS[level - 1].explain, { n, d, q, r } = p;
    const w = ['long', 'burnt', 'fix'].includes(p.kind) ? workOut(n, d) : null, a = w && w.rounds[0];
    switch (topic) {
      case 'fact': return { ask: `You know ${d} × ${q} = ${num(n)}. How does that help you share ${num(n)} ore among ${d} carts?`, options: [
        { right: true, text: `${d} carts with ${q} each make ${num(n)}, so each cart gets ${q}.`, why: 'Division undoes multiplication. Every sharing problem has a times fact hiding in it.' },
        { text: `${num(n)} − ${d} = ${num(n - d)}, so each cart gets ${num(n - d)}.`, why: `That only takes away ${d} ore. ${d} carts with ${num(n - d)} each would need far more than ${num(n)}.` },
        { text: 'It doesn’t help. You have to count every piece.', why: 'Counting works, but the times fact gets there in one jump.' }] };
      case 'tens': {
        const t = p.mode === 'hundreds' ? 100 : 10, word = t === 10 ? 'tens' : 'hundreds';
        return { ask: `Why is ${num(n)} ÷ ${d} = ${num(q)}?`, options: [
          { right: true, text: `${num(n)} is ${num(n / t)} ${word}. ${num(n / t)} ${word} shared by ${d} is ${q / t} ${word}, which is ${num(q)}.`, why: `Thinking in ${word} turns a big problem into a fact you know.` },
          { text: `Take off the zeros: ${num(n / t)} ÷ ${d} = ${q / t}, and that's the answer.`, why: `Check: ${q / t} × ${d} = ${q / t * d}, not ${num(n)}. The ${word} still count.` },
          { text: `Multiply instead: ${num(n)} × ${d} = ${num(n * d)}.`, why: 'Sharing makes each part smaller than the pile, not bigger.' }] };
      }
      case 'small': return { ask: `You stopped with ${r} ore left and ${d} carts. How do you know you're really finished?`, options: [
        { right: true, text: `${r} is less than ${d}, so there isn't one more for every cart.`, why: 'That is the rule for remainders: always smaller than the number of carts.' },
        { text: 'There are always leftovers when you divide.', why: 'Some piles share perfectly, with nothing left.' },
        { text: `${r} is a small number.`, why: `Small isn't enough. If there were only 2 carts, ${r === 1 ? 'could 1 be left? What about 3' : `would you stop with ${r} left`}?` }] };
      case 'inverse': {
        if (p.type === 'pile') return { ask: `How do you know the pile was ${num(n)}?`, options: [
          { right: true, text: `${d} × ${num(q)} = ${num(q * d)} went into the carts, and ${r} more makes ${num(n)}.`, why: 'Multiplying puts the carts back together, and adding brings back the leftovers.' },
          { text: `${num(q)} + ${d} + ${r} = ${num(q + d + r)}.`, why: `That's far too small. Each of the ${d} carts holds ${num(q)} on its own.` },
          { text: `${d} × ${num(q)} × ${r} = ${num(d * q * r)}.`, why: 'The leftovers aren’t groups. They just sit on the ground, so you add them.' }] };
        const base = n - r;
        return { ask: `How can you check that ${d} carts is right?`, options: [
          { right: true, text: `${d} × ${num(q)} = ${num(base)}${r ? `, and ${r} more makes ${num(n)}` : ', the whole pile'}.`, why: 'Multiplying back is the best check for any division.' },
          { text: `${num(n)} − ${num(q)} = ${num(n - q)}.`, why: 'That only takes away one cart’s share.' },
          { text: `${d} carts sounds about right.`, why: 'A guess needs a test. Multiplying back is the test.' }] };
      }
      case 'even': {
        const last = n % 10;
        if (p.opts.includes(5) && n % 5) return { ask: `How can you tell 5 carts can't share ${num(n)} evenly, without dividing?`, options: [
          { right: true, text: `Piles that share by 5 end in 0 or 5, and ${num(n)} ends in ${last}.`, why: 'Counting by 5s always lands on a 0 or a 5.' },
          { text: `${num(n)} is too big for 5 carts.`, why: 'Big piles can share by 5 too, like 100.' },
          { text: `${num(n)} is ${n % 2 ? 'odd' : 'even'}.`, why: n % 2 ? '15 is odd, and 5 carts share it fine.' : '10 is even, and 5 carts share it fine.' }] };
        return { ask: `How can you tell 2 carts ${n % 2 ? "can't" : 'can'} share ${num(n)} evenly?`, options: [
          { right: true, text: `It ends in ${last}, ${n % 2 ? 'an odd' : 'an even'} digit. Only even numbers split into pairs.`, why: 'The ones digit decides it, because every ten already splits into pairs.' },
          { text: `${num(n)} is a ${n > 50 ? 'big' : 'small'} number.`, why: 'Size has nothing to do with it.' },
          { text: `Its digits add up to ${digitSum(n)}.`, why: 'Digit sums test 3 and 9. For 2, look at the last digit.' }] };
      }
      case 'digits': {
        const k = p.kind === 'digit' ? p.d : p.opts.includes(9) && n % 9 === 0 ? 9 : 3, s = digitSum(n);
        return { ask: `How can you tell ${k} carts can share ${num(n)} evenly, without dividing?`, options: [
          { right: true, text: `Its digits add up to ${s}, and ${s} is a multiple of ${k}.`, why: 'The digit-sum test works for 3 and 9 every time.' },
          { text: `It ends in ${n % 10}.`, why: `The last digit tests 2, 5 and 10. It can't tell you about ${k}.` },
          { text: `${num(n)} is bigger than ${k}.`, why: `Every big number is, and most of them don't share by ${k}.` }] };
      }
      case 'slip': return { ask: 'What’s a fast way to catch a slip like Pip’s?', options: [
        { right: true, text: `Multiply back: ${num(q)} × ${d}${r ? ` + ${r}` : ''} should make ${num(n)}.`, why: 'Pip’s answer fails that test, so Pip would have known to look again.' },
        { text: 'Do the whole thing again exactly the same way.', why: 'Doing the same steps again can repeat the same slip. A different check catches it.' },
        { text: 'Check that the answer is smaller than the pile.', why: 'Pip’s wrong answer was smaller than the pile too. That test can’t tell right from wrong.' }] };
      case 'same': {
        const S = p.clues.map(c => c.by), k = p.clues[0].left, prod = S.reduce((x, y) => x * y, 1);
        return { ask: `Every train left ${k} over. What's the shortcut?`, options: [
          { right: true, text: `Take ${k} away and the pile shares evenly by ${words(S)}. So the pile is ${k} more than a number they all share.`, why: `Numbers that ${words(S)} all share are multiples of ${lcm(S)}. Add ${k} and you're there.` },
          { text: `The pile is ${S.join(' × ')} = ${prod}.`, why: `${prod} shares evenly by all of them, with nothing left. The clues each say ${k} left.` },
          { text: `The pile is just ${k}.`, why: `${k} isn't between ${p.lo} and ${p.hi}.` }] };
      }
      case 'reshare': return { ask: 'Why rebuild the whole pile before sharing it again?', options: [
        { right: true, text: 'The pile never changed. Find it once, then you can share it any way you like.', why: `${d} × ${num(q)} + ${r} = ${num(n)}, and ${num(n)} is what the new train shares.` },
        { text: `${p.d2} is close to ${d}, so the shares are the same.`, why: `${d} carts got ${num(q)} each, but ${p.d2} carts get ${num(p.q2)}.` },
        { text: `Just ${p.d2 > d ? 'take 1 from' : 'add 1 to'} each share.`, why: `${p.d2 > d ? 'More carts make smaller shares' : 'Fewer carts make bigger shares'}, but not by exactly 1.` }] };
      case 'mystery': {
        const [x, y] = p.clues.map(c => c.by);
        return { ask: `Sharing by ${x} left ${x - 1}. Sharing by ${y} left ${y - 1}. What's the clever shortcut?`, options: [
          { right: true, text: `One more ore would share evenly both ways. So the pile plus 1 is a multiple of ${x} and of ${y}.`, why: 'Each clue was exactly one short. Spotting that turns two clues into one.' },
          { text: `${x} + ${y} = ${x + y}, so the pile is a multiple of ${x + y}.`, why: `Test it: ${n} isn't a multiple of ${x + y}.` },
          { text: 'The bigger the leftover, the bigger the pile.', why: `A small pile can leave a lot: ${y - 1} ore shared by ${y} leaves ${y - 1} too.` }] };
      }
      case 'burnt': return { ask: `Say ${a.q} is on top and ${a.m} is written under the pile, but the number of carts is burnt. What tells you it's ${d}?`, options: [
        { right: true, text: `${a.q} times the number of carts has to make ${a.m}.`, why: 'Yes. The number underneath is always top digit × carts, so you can run it backwards.' },
        { text: `${a.m} take away ${a.q} gives the number of carts.`, why: `${a.m} − ${a.q} is ${a.m - a.q}, and that isn't ${d}. Think about where ${a.m} came from.` },
        { text: 'You can only guess and hope.', why: `No guessing needed. ${a.m} was made by multiplying two numbers, and you can see one of them.` }] };
      case 'check': {
        const proof = r ? `${num(q)} × ${d} = ${num(q * d)}, and ${r} more makes ${num(n)}.` : `${num(q)} × ${d} = ${num(n)}.`;
        return { ask: `You got ${num(n)} ÷ ${d} = ${num(q)}${r ? ' R ' + r : ''}. How can you prove it's right?`, options: [
          { right: true, text: `Put all the carts back together: ${proof}`, why: 'Multiplying undoes sharing, so it brings back the whole pile.' },
          { text: `Add the numbers: ${num(q)} + ${d} = ${num(q + d)}.`, why: `That gives ${num(q + d)}, but the pile had ${num(n)}. Adding doesn't undo sharing.` },
          { text: `${num(q)} is smaller than ${num(n)}, so it must be right.`, why: 'Lots of wrong answers are smaller too. Find a test only the right answer can pass.' }] };
      }
      case 'regroup': {
        const left = w.rounds.find((x, i) => x.r > 0 && i < w.rounds.length - 1), after = w.rounds[w.rounds.indexOf(left) + 1];
        return { ask: `${units(left.r, left.place)} ${was(left.r)} left over, and next you shared ${num(after.p)} ${PLACES[after.place][1]}. Where did ${num(after.p)} come from?`, options: [
          { right: true, text: `${units(left.r, left.place)} = ${num(left.r * 10)} ${PLACES[after.place][1]}, and ${units(w.D[after.col], after.place)} more ${was(w.D[after.col])} waiting.`, why: 'Nothing disappears. Big pieces just break into smaller ones.' },
          { text: `${left.r} + ${w.D[after.col]}, because you add the digits.`, why: `${left.r} + ${w.D[after.col]} is only ${left.r + w.D[after.col]}. The ${left.r} is worth more than it looks.` },
          { text: `${num(after.p)} is the next number in the ${d} times table.`, why: 'That number came from the pile, before you looked at any times table.' }] };
      }
      case 'worth': {
        const piece = ['ore', 'bars of ten', 'crates of a hundred', 'vaults of a thousand'][a.place], one = ['ore', 'bar', 'crate', 'vault'][a.place];
        return { ask: `In ${num(n)} ÷ ${d} = ${num(q)}${r ? ' R ' + r : ''}, what is the first ${a.q} on top really worth?`, options: [
          { right: true, text: `${units(a.q, a.place)}: ${num(a.q * 10 ** a.place)} ore in every cart.`, why: `You were sharing ${piece}, so that digit counts ${PLACES[a.place][1]}.` },
          { text: `${a.q} ore in every cart.`, why: `${a.q} whole ${a.q === 1 ? one : one + 's'} went into each cart, and one ${one} holds ${num(10 ** a.place)} ore.` },
          { text: `${a.q} carts.`, why: `There are ${d} carts. The top number tells what each cart gets.` }] };
      }
      case 'start': return { ask: `Why did you start with ${units(a.p, a.place)} and not with ${units(w.D[0], w.D.length - 1)}?`, options: [
        { right: true, text: `${units(w.D[0], w.D.length - 1)} can't give ${d} carts one each, so you trade for ${PLACES[a.place][1]}.`, why: 'Trading early is the same move as bringing down. You just do it sooner.' },
        { text: 'You always start with two digits.', why: 'Not always. With fewer carts, one digit is often enough. It depends on the number of carts.' },
        { text: `${a.p} is closer to ${num(n)}.`, why: `Both piles hold the same ore. Ask what ${d} carts need.` }] };
      case 'zero': {
        const z = w.rounds.find(x => x.q === 0), short = +String(q).replace('0', '');
        return { ask: `${num(n)} ÷ ${d} = ${num(q)}${r ? ' R ' + r : ''}. Why does the answer need its 0?`, options: [
          { right: true, text: `${units(z.p, z.place)} couldn't be shared by ${d} carts. The 0 says "no ${PLACES[z.place][1]}" and holds the place.`, why: 'Leave it out and every digit to its left slides into the wrong place.' },
          { text: `It doesn't. ${num(short)} means the same thing.`, why: `Check: ${num(short)} × ${d} = ${num(short * d)}. That pile is much too small.` },
          { text: `Because ${num(n)} has lots of digits.`, why: 'Plenty of long numbers divide with no 0 at all. Look at what happened in that step.' }] };
      }
      case 'job':
        if (p.job === 'full') return { ask: `${num(q)} boxes were full and ${r} ore were left. Why is the answer ${num(q)}, not ${num(q + 1)}?`, options: [
          { right: true, text: `The last ${r} ore can't fill a box, and the job asked for full boxes only.`, why: 'A remainder never makes a full group. That is what makes it a remainder.' },
          { text: 'You never count the remainder.', why: 'Sometimes you do. If every ore needs a box, the remainder needs one more.' },
          { text: `${r} is less than half of ${d}.`, why: `Even ${d - 1} leftover ore can't fill a box of ${d}.` }] };
        if (p.job === 'more') return { ask: `${r} ore were left and there are ${d} carts. Why do you need ${d - r} more?`, options: [
          { right: true, text: `${r} carts can each take one leftover, so ${d - r} carts still need one.`, why: `${r} + ${d - r} = ${d}: one extra ore for every cart.` },
          { text: `You always need ${d} more.`, why: `The ${r} leftover ore are already there, so you need fewer than ${d}.` },
          { text: `You need ${r} more, the same as the leftovers.`, why: `${r} + ${r} = ${2 * r}, which is ${2 * r > d ? 'more' : 'less'} than the ${d} the carts need.` }] };
        return { ask: `${num(q)} boxes were full and ${r} ore were left. Why is the answer ${num(q + 1)} boxes?`, options: [
          { right: true, text: `The last ${r} ore still need a box, even if it isn't full.`, why: 'The job said no ore left behind, so the remainder costs one more box.' },
          { text: 'You always add 1 when there is a remainder.', why: 'Not always. If the job asked for full boxes only, you would not add 1.' },
          { text: `${r} rounds up because it's close to ${d}.`, why: 'Even 1 leftover ore would need a box here. Closeness has nothing to do with it.' }] };
      case 'estimate': {
        const g = estimateOf(w);
        return { ask: `Why guess "about ${num(g)}" before dividing ${num(n)} by ${d}?`, options: [
          { right: true, text: 'It shows how big the answer should be, so a slip that makes it ten times too big or too small stands out.', why: `Your answer, ${num(q)}, is close to ${num(g)}. Guesses catch the biggest slips for free.` },
          { text: 'It’s the exact answer.', why: `The exact answer was ${num(q)}. A guess is only close.` },
          { text: 'So you can skip the long division.', why: 'The guess only says about how much. Dividing finds exactly how much.' }] };
      }
      default: return { ask: `You needed to know how many ${d}s fit in ${num(a.p)}. What's a smart way to begin?`, options: [
        { right: true, text: `Try ${a.q}: ${a.q} × ${d} = ${num(a.m)} fits, and one more ${d} makes ${num(a.m + d)}, which is too many.`, why: 'Guess, test, adjust. That is how people divide by big numbers.' },
        { text: `Subtract: ${num(a.p)} − ${d} = ${num(a.p - d)}, so it's ${num(a.p - d)}.`, why: `That takes away one group of ${d}. How many groups can you take away?` },
        { text: `Use just the first digit of ${d} and forget the rest.`, why: 'That can help you guess, but you still have to test the guess with the whole number.' }] };
    }
  }

  /* ------------------------------------------------------------ 3. SCENE */

  const CART = ['kkkkkkkkkkkkkkkk', 'kiiiiiiiiiiiiiik', '.kccccccccccccd.', '.kcCCcccccCCcdk.', '.kccccccccccccdk', '..kccccccccccdk.', '..kkkkkkkkkkkkk.', '...kkk....kkk...', '...kwk....kwk...', '...kkk....kkk...'];
  const CART_INK = { k: '#2a2438', i: '#c9d2dc', c: '#d9574a', C: '#ffd04a', d: '#a83a36', w: '#8d97a8' };
  const PIECE = [[5, 5], [7, 13], [13, 13], [17, 17]];       // footprint of a one, ten, hundred and thousand, with its gap

  function pieceArt(place, ore, marked) {
    const [W, H] = PIECE[place], c = document.createElement('canvas'); c.width = W - 1; c.height = H - 1;
    const g = c.getContext('2d'), [mid, dark, light] = ore, box = (col, x, y, w, h) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    const w = W - 1, h = H - 1, rim = marked ? '#ffffff' : dark;
    box(rim, 0, 0, w, h);
    if (place === 0) { box(mid, 1, 1, 2, 2); box(light, 1, 1, 1, 1); if (!marked) { box(mid, 0, 1, 1, 2); box(light, 1, 0, 2, 1); } }
    if (place === 1) for (let y = 0; y < 5; y++) for (let x = 0; x < 2; x++) { box(mid, 1 + x * 2, 1 + y * 2, 2, 2); box(light, 1 + x * 2, 1 + y * 2, 1, 1); }   // ten ones
    if (place === 2) { box(mid, 1, 1, 10, 10); for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) box((x + y) % 2 ? light : mid, 1 + x * 2, 1 + y * 2, 2, 2); box(dark, 5, 1, 2, 10); }
    if (place === 3) { box('#8a5c34', 1, 1, 14, 14); box('#c49159', 1, 1, 14, 2); box(mid, 3, 4, 10, 10); box(light, 3, 4, 10, 2); box(light, 3, 4, 2, 10); box(dark, 7, 3, 2, 12); box(dark, 2, 8, 12, 2); }
    return c;
  }

  /* A small key: what one crate, bar and piece are worth. */
  function sizes(nd, biome) {
    const ore = BQ.biome(biome).ore;
    return el('div', { class: 'sizes' }, range(0, Math.min(nd, 4) - 1).reverse().map(pl => {
      const a = pieceArt(pl, ore); a.style.width = a.width * 2 + 'px'; a.style.imageRendering = 'pixelated';
      return el('div', {}, el('span', { class: 'sizes-art' }, a), el('span', {}, el('b', {}, ['Ore', 'Bar', 'Crate', 'Vault'][pl]), el('br', {}), pl ? `1 ${PLACES[pl][0]} = 10 ${PLACES[pl - 1][1]}` : '1 one'));
    }));
  }

  /* opts.covered: the pile is hidden under crates. opts.noCarts: no train yet. */
  function Scene(host, biome, d, opts) {
    const ore = BQ.biome(biome).ore, calm = BQ.calm(), covered = opts && opts.covered, noCarts = opts && opts.noCarts;
    const canvas = el('canvas', { class: 'scene-art', 'aria-hidden': 'true' });
    const pileSign = el('div', { class: 'sign sign-pile' }), cartSign = el('div', { class: 'sign sign-cart' });
    host.replaceChildren(canvas, pileSign, cartSign);
    const g = canvas.getContext('2d');
    let W = 0, H = 0, drop = null, carts = [], cm = 1, under = 24, gone = 0, loads = 0, alive = true, timer = 0;
    let main = [], later = [];                       // pieces being shared now, and digits still waiting
    const flying = [], art = {};
    const pic = (place, marked) => art[place + (marked ? 'm' : '')] || (art[place + (marked ? 'm' : '')] = pieceArt(place, ore, marked));
    const piece = (place, from) => ({ place, x: from ? from.x : -20, y: from ? from.y : 0, m: from ? from.m : 1, marked: false });

    const cartArt = document.createElement('canvas'); cartArt.width = 16; cartArt.height = CART.length;
    CART.forEach((row, y) => [...row].forEach((ch, x) => { if (CART_INK[ch]) { const q = cartArt.getContext('2d'); q.fillStyle = CART_INK[ch]; q.fillRect(x, y, 1, 1); } }));

    function send(p, x, y, m, now, wait, done) {
      p.sx = p.x; p.sy = p.y; p.sm = p.m; p.tx = x; p.ty = y; p.tm = m;
      p.t0 = performance.now() + (wait || 0); p.len = calm || now ? 0 : 420; p.done = done;
      if (!p.len) { p.x = x; p.y = y; p.m = m; p.t0 = 0; if (done) done(); p.done = null; }
    }
    function placeCarts() {
      carts = []; cm = 1; let rows = 1;
      if (noCarts) return;
      for (const m of [3, 2, 1]) if (d * 17 * m <= W * .5 && 10 * m <= H * .34) { cm = m; break; }
      while (Math.ceil(d / rows) * 17 * cm > W * .5) rows++;
      const per = Math.ceil(d / rows);
      for (let i = 0; i < d; i++) {
        const row = Math.floor(i / per), k = i % per, y = drop.ground + 1 - row * 15 * cm;
        carts.push({ x: W - 4 - (per - k) * 17 * cm, y: y - CART.length * cm, row });
      }
    }
    const cartsLeft = () => carts.length ? Math.min(...carts.map(c => c.x)) : W - 8;
    /* Fits the pile into the space left of the carts, as large as it will go. */
    function arrange(now) {
      const groups = [main, ...later].filter(a => a.length), room = cartsLeft() - 20, tall = drop.ground - under;
      if (!groups.length) return;
      const plan = m => {
        let x = 8; const spots = [];
        groups.forEach((list, gi) => {
          const [w, h] = PIECE[list[0].place], rows = Math.max(1, Math.min(gi ? 3 : 99, Math.floor(tall / (h * m))));
          const cols = Math.ceil(list.length / Math.min(rows, Math.max(1, Math.ceil(Math.sqrt(list.length * w / h)))));
          list.forEach((p, i) => spots.push([p, x + (i % cols) * w * m, drop.ground - (Math.floor(i / cols) + 1) * h * m + m, m]));
          x += cols * w * m + 8;
        });
        return { wide: x - 8, spots };
      };
      const flat = m => {                               // same thing, but using the full height
        let x = 8; const spots = [];
        groups.forEach(list => {
          const [w, h] = PIECE[list[0].place], rows = Math.max(1, Math.floor(tall / (h * m))), cols = Math.ceil(list.length / rows);
          list.forEach((p, i) => spots.push([p, x + (i % cols) * w * m, drop.ground - (Math.floor(i / cols) + 1) * h * m + m, m]));
          x += cols * w * m + 6;
        });
        return { wide: x - 6, spots };
      };
      const high = pl => Math.min(...pl.spots.map(s => s[2])) >= under - 2;
      let best = null;
      for (const m of [3, 2, 1]) { for (const f of [plan, flat]) { const pl = f(m); if (pl.wide <= room && high(pl)) { best = pl; break; } } if (best) break; }
      if (!best) { best = flat(1); const k = room / best.wide; best.spots.forEach(s => { s[1] = 8 + (s[1] - 8) * k; }); }
      best.spots.forEach(([p, x, y, m], i) => send(p, x, y, m, now, Math.min(i * 6, 260)));
    }

    function size() {
      const box = host.getBoundingClientRect(); if (box.width < 10 || box.height < 10) return;
      const s = box.width < 560 ? 1 : box.width > 1500 ? 3 : 2;
      const w = Math.ceil(box.width / s), h = Math.ceil(box.height / s);
      if (w === W && h === H) return;
      under = Math.ceil((pileSign.offsetTop + pileSign.offsetHeight + 4) / s);          // the pile stays below its sign
      W = w; H = h; canvas.width = W; canvas.height = H; g.imageSmoothingEnabled = false;
      drop = BQ.backdrop(biome, W, H);
      placeCarts(); arrange(true); frame();
    }

    function frame() {
      if (!drop) return;
      const now = performance.now(); let busy = false;
      const step = p => {
        if (!p.t0) return;
        const t = Math.max(0, Math.min(1, (now - p.t0) / p.len)), e = 1 - (1 - t) * (1 - t);
        p.x = p.sx + (p.tx - p.sx) * e; p.y = p.sy + (p.ty - p.sy) * e - Math.sin(Math.PI * t) * (p.hop || 0); p.m = t < .5 ? p.sm : p.tm;
        if (t >= 1) { p.t0 = 0; const f = p.done; p.done = null; if (f) f(); } else busy = true;
      };
      [...main, ...later.flat(), ...flying].forEach(step);
      drop.tick(g, calm ? 0 : now);

      const rows = new Set(carts.map(c => c.row));
      for (const r of [...rows].sort((a, b) => b - a)) {                     // rails, back row first
        const y = drop.ground + 1 - r * 15 * cm, x0 = r ? cartsLeft() - 4 : 0;
        if (r) { g.fillStyle = '#5c3d26'; for (let x = x0 + 4; x < W; x += 24) g.fillRect(x, y, 3, drop.ground - y + 1); }
        g.fillStyle = '#7d5230'; for (let x = x0; x < W; x += 6) g.fillRect(x, y + 1, 3, 2);
        g.fillStyle = '#dfe6ec'; g.fillRect(x0, y, W - x0, 1);
        const shift = gone ? ((now - gone) / 900) ** 2 * W * .7 : 0;
        if (gone && shift < W) busy = true;
        for (const c of carts) if (c.row === r) {
          const x = Math.round(c.x + shift);
          if (loads) {                                                       // heaped ore in the cart
            const n = Math.min(loads, 3);
            for (let k = 0; k < n; k++) { g.fillStyle = ore[k % 2 ? 2 : 0]; g.fillRect(x + (3 + k * 2) * cm, c.y - (k + 1) * cm, (10 - k * 4) * cm, cm); }
          }
          g.drawImage(cartArt, x, Math.round(c.y), 16 * cm, CART.length * cm);
        }
      }
      if (covered) {                                                         // the uncounted pile, under crates
        const s = Math.max(8, Math.floor(H * .2)), x0 = 14;
        [[0, 0], [1, 0], [2, 0], [3, 0], [.5, 1], [1.5, 1], [2.5, 1]].forEach(([x, y]) => g.drawImage(BQ.blocks.texture('planks', 'side'), x0 + x * s, drop.ground - (y + 1) * s, s - 1, s - 1));
      }
      const bob = calm ? 0 : Math.round(Math.sin(now * .006));
      const put = p => { const a = pic(p.place, p.marked); g.drawImage(a, Math.round(p.x), Math.round(p.y) + (p.marked && !p.t0 ? bob : 0), a.width * p.m, a.height * p.m); };
      later.flat().forEach(put); main.forEach(put); flying.forEach(put);
      return busy;
    }
    function loop() {
      if (!alive) return;
      const busy = document.hidden ? false : frame();
      timer = setTimeout(() => requestAnimationFrame(loop), busy ? 0 : 90);
    }

    const say = () => {
      const left = [main, ...later].filter(a => a.length).map(a => units(a.length, a[0].place));
      pileSign.textContent = left.length ? 'Pile: ' + left.join(', ') : 'Pile: empty';
    };
    const watch = new ResizeObserver(size); watch.observe(host);
    size(); requestAnimationFrame(loop);

    return {
      signs(pile, cart) { pileSign.textContent = pile; cartSign.textContent = cart; pileSign.hidden = !pile; cartSign.hidden = !cart; },
      begin(D) {
        const top = D.length - 1;
        main = Array.from({ length: D[0] }, () => piece(top));
        later = D.slice(1).map((n, i) => Array.from({ length: n }, () => piece(top - 1 - i)));
        cartSign.textContent = 'Each cart: 0'; say(); if (drop) arrange(true);
      },
      /* Leftover pieces break into ten smaller ones and join the next digit. quiet: no sound or motion. */
      breakUp(quiet) {
        const next = later.shift() || [], place = main.length ? main[0].place - 1 : next.length ? next[0].place : 0;
        main = main.flatMap(p => Array.from({ length: 10 }, () => piece(place, p))).concat(next);
        if (!quiet) BQ.sound.play('split');
        if (drop) arrange(quiet); say();
      },
      mark(n) { main.forEach((p, i) => { p.marked = i >= main.length - n; }); },
      load(each, quiet) {
        const go = main.filter(p => p.marked); main = main.filter(p => !p.marked);
        cartSign.textContent = 'Each cart: ' + num(each);
        if (quiet) { if (go.length) loads++; if (drop) arrange(true); say(); return; }
        if (go.length) BQ.sound.play('load');
        go.forEach((p, i) => {
          flying.push(p); p.hop = 22; const c = carts[i % d] || { x: W, y: 0 };
          send(p, c.x + 6 * cm, c.y - 2, 1, false, Math.min(i * 14, 420), () => flying.splice(flying.indexOf(p), 1));
        });
        if (go.length) setTimeout(() => { loads++; }, calm ? 0 : 420);
        setTimeout(() => { if (alive && drop) arrange(); }, calm ? 0 : 500); say();
      },
      fill() { loads = 2; },
      leave() { gone = performance.now(); if (carts.length) BQ.sound.play('roll'); },
      destroy() { alive = false; clearTimeout(timer); watch.disconnect(); }
    };
  }

  /* ------------------------------------------------------------ 4. SLATE */

  /* A grid of digit cells that keeps itself as large as the space allows. */
  function Board(host, rows, cols, dw, nd) {
    const grid = el('div', { class: 'working', style: { '--rows': rows } });
    host.replaceChildren(grid);
    /* On a small phone the working can be taller than the slate, so keep the live part in view. */
    let live = null;
    const look = () => { if (live) live.scrollIntoView({ block: 'nearest' }); };
    const total = cols + 1;                                                    // the last column holds the step numbers
    const fit = () => {
      const s = getComputedStyle(host), w = host.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight), h = host.clientHeight - parseFloat(s.paddingTop) - parseFloat(s.paddingBottom);
      const c = Math.max(27, Math.floor(Math.min(w / total, h / rows, 62)));
      grid.style.setProperty('--c', c + 'px');
      look();
    };
    const watch = new ResizeObserver(fit); watch.observe(host); fit();
    const put = (row, col, span, node) => { node.style.gridArea = `${row + 1} / ${col + 1} / auto / span ${span}`; grid.append(node); return node; };
    put(1, dw, nd, el('i', { class: 'roof' }));
    return {
      grid, put, look(node) { live = node; look(); },
      digit: (row, col, text, cls) => put(row, col, 1, el('span', { class: 'digit ' + (cls || '') }, String(text))),
      number(row, lastCol, value, cls) { const s = String(value); return [...s].map((ch, i) => this.digit(row, lastCol - s.length + 1 + i, ch, cls)); },
      line: (row, col, span) => put(row, col, span, el('i', { class: 'rule' })),
      minus(row, col) { if (col >= 0) this.digit(row, col, '−', 'sign-minus'); },
      tag: (row, k) => put(row, cols, 1, el('span', { class: 'step-tag', 'aria-label': 'Step ' + k }, String(k))),
      destroy() { watch.disconnect(); }
    };
  }

  /* An answer box on the slate. It shows what is being typed, or ? while it waits. */
  const slotEl = () => el('span', { class: 'slot' }, '?');
  function showSlots(slots, at, typed, values, over) {
    slots.forEach((s, i) => {
      s.textContent = i < at ? num(values[i]) : i === at && typed ? typed : '?';
      s.classList.toggle('live', i === at && !over);
      s.classList.toggle('done', i < at);
    });
  }

  /* The number pad as an answer box: digits build a number, Erase rubs one out, the check mark hands it in. */
  function numberEntry(api, max, onChange, onCheck) {
    let typed = '';
    api.keypad.listen(k => {
      if (k === 'back') typed = typed.slice(0, -1);
      else if (k !== 'check') typed = max === 1 ? k : typed.length < max ? typed + k : typed;
      else if (!typed) return api.say('think', 'Type a number first, then tap the check mark.');
      else { const v = +typed; typed = ''; onChange(''); return onCheck(v); }
      onChange(typed);
    });
  }
  /* For the automatic play test: the taps that would type a number and check it. */
  const typePlan = v => [...String(v)].map(k => ({ key: k })).concat({ key: 'check' });

  /* ------------------------------------------------------------- 5. PLAY */

  function stepsFor(w, estimate) {
    const steps = [];
    if (estimate) steps.push({ type: 'estimate', k: 0, round: w.rounds[0] });
    if (w.start > 0) steps.push({ type: 'start', k: 0, round: w.rounds[0] });
    w.rounds.forEach((round, k) => {
      steps.push({ type: 'divide', k, round });
      if (round.q > 0) steps.push({ type: 'multiply', k, round }, { type: 'subtract', k, round });
      if (k < w.rounds.length - 1) steps.push({ type: 'bring', k, round });
    });
    return steps;
  }

  /* Step-by-step long division. opts.from: steps already done (they are written in at once).
     opts.intro: a first message. opts.note: replaces the note when it is solved. */
  function mountLong(api, p, opts) {
    opts = opts || {};
    const w = workOut(p.n, p.d), dw = String(p.d).length, nd = w.D.length;
    const scene = Scene(api.scene, api.biome, p.d), board = Board(api.board, 2 + 2 * w.rounds.length, dw + nd, dw, nd);
    const steps = stepsFor(w, p.estimate), lastStep = steps[steps.length - 1];

    board.number(1, dw - 1, p.d, 'divisor');
    const pileDigits = w.D.map((v, i) => board.put(1, dw + i, 1, el('button', { class: 'digit pile-digit', type: 'button', disabled: true, onclick: () => tapDigit(i) }, String(v))));
    scene.begin(w.D);
    api.aside(sizes(nd, api.biome));

    let at = 0, typed = '', tries = 0, box = null, each = 0, over = false, guessed = 0;
    const size = x => String(x.p).length;
    const cur = () => steps[at];

    function openBox(row, lastCol, wide) {
      if (box) box.remove();
      box = board.put(row, lastCol - wide + 1, wide, el('div', { class: 'answer-box', 'aria-live': 'polite' }));
      typed = ''; drawBox();
    }
    function drawBox() {
      const s = cur(), wide = s.type === 'divide' ? 1 : size(s.round), pad = typed.padStart(wide, ' ');
      box.replaceChildren(...[...pad].map(ch => el('span', { class: 'digit' }, ch)));
    }
    const closeBox = () => { if (box) box.remove(); box = null; };

    function open() {
      const s = cur(), x = s.round, col = dw + x.col, early = s.type === 'estimate' || s.type === 'start';
      tries = 0;
      pileDigits.forEach((b, i) => {
        b.disabled = s.type !== 'bring';
        b.classList.toggle('pick', s.type === 'bring');
        b.classList.toggle('shared', !early && i < (s.type === 'divide' && s.k === 0 ? 0 : x.col + (s.type === 'divide' ? 0 : 1)));
      });
      api.step({ title: s.type === 'estimate' ? 'Guess first' : 'Step ' + (s.k + 1), actions: s.type === 'estimate' ? null : ACTIONS,
        active: early ? -1 : ACTIONS.findIndex(a => a[0] === s.type), prompt: promptFor(s, w), note: guessed ? 'Your guess: about ' + num(guessed) : '' });
      if (s.type === 'estimate') {
        api.keypad.listen(null);
        api.choices(guesses(w).map(v => ({ text: 'About ' + num(v), pick: () => guess(v) })));
      } else if (s.type === 'start') {
        api.keypad.listen(null);
        const choices = w.D.map((_, i) => ({ n: +w.D.slice(0, i + 1).join(''), place: nd - 1 - i, i }));
        api.choices(choices.map(o => ({ text: units(o.n, o.place), pick: () => startWith(o) })));
      } else if (s.type === 'bring') {
        api.choices(null); api.keypad.listen(null); closeBox(); board.look(pileDigits[0]);
      } else {
        api.choices(null);
        const row = s.type === 'divide' ? 0 : s.type === 'multiply' ? 2 + 2 * s.k : 3 + 2 * s.k;
        openBox(row, col, s.type === 'divide' ? 1 : size(x)); board.look(box);
        if (s.type === 'multiply') board.tag(row, s.k + 1);
        api.keypad.listen(key);
      }
      api.hints.sync();
    }
    function key(k) {
      if (over) return;
      const s = cur(), max = s.type === 'divide' ? 1 : size(s.round);
      if (k === 'back') typed = typed.slice(0, -1);
      else if (k === 'check') return typed ? answer(+typed) : api.say('think', 'Type a number first, then tap the check mark.');
      else typed = max === 1 ? k : typed.length < max ? typed + k : typed;
      drawBox();
    }
    function wrong(text) {
      tries++; api.wrong('division.' + cur().type, tries); api.say('think', text);
      if (box) { box.classList.remove('shake'); void box.offsetWidth; box.classList.add('shake'); typed = ''; drawBox(); }
    }
    function answer(v) {
      const s = cur(), x = s.round, want = s.type === 'divide' ? x.q : s.type === 'multiply' ? x.m : x.r;
      if (v !== want) return wrong(slip(s, w, v));
      right();
    }
    function guess(v) {
      if (over) return;
      if (v === estimateOf(w)) { guessed = v; return right(); }
      wrong(`${num(v)} × ${p.d} = ${num(v * p.d)}. That's ${v * p.d < p.n ? 'far less' : 'far more'} than ${num(p.n)}.`);
    }
    function startWith(o) {
      if (over) return;
      if (o.i === w.start) return right();
      wrong(o.i < w.start ? `${units(o.n, o.place)} can't give ${p.d} carts one each. Look for a bigger start.`
                          : `That works, but ${units(w.rounds[0].p, w.rounds[0].place)} is already enough for ${p.d} carts. Pick the smallest start that works.`);
    }
    function tapDigit(i) {
      const s = cur(); if (over || s.type !== 'bring') return;
      if (i === s.round.col + 1) return right();
      wrong(i <= s.round.col ? `The ${w.D[i]} in the ${PLACES[nd - 1 - i][1]} place has already been shared. Which digit is still waiting?`
                             : `Go one place at a time. After the ${PLACES[s.round.place][1]} come the ${PLACES[s.round.place - 1][1]}.`);
    }
    /* how: undefined (the player did it), 'shown' (a hint wrote it in) or 'quiet' (done before this puzzle began). */
    function right(how) {
      const s = cur(), x = s.round, col = dw + x.col, quiet = how === 'quiet', pop = quiet ? '' : ' pop';
      if (!how) api.right('division.' + s.type, tries === 0);
      closeBox();
      if (s.type === 'start') for (let i = 0; i < w.start; i++) scene.breakUp(quiet);
      if (s.type === 'divide') {
        board.digit(0, col, x.q, 'top' + pop);
        if (x.q === 0) {                                                      // nothing to load: write the 0 rows and move on
          board.minus(2 + 2 * s.k, col - size(x)); board.number(2 + 2 * s.k, col, 0, 'used'); board.tag(2 + 2 * s.k, s.k + 1);
          board.line(3 + 2 * s.k, col - size(x) + 1, size(x)); board.number(3 + 2 * s.k, col, x.r, 'left');
        }
      }
      if (s.type === 'multiply') {
        board.minus(2 + 2 * s.k, col - String(x.m).length); board.number(2 + 2 * s.k, col, x.m, 'used' + pop); scene.mark(x.m);
        if (quiet) board.tag(2 + 2 * s.k, s.k + 1);
      }
      if (s.type === 'subtract') {
        board.line(3 + 2 * s.k, col - size(x) + 1, size(x)); board.number(3 + 2 * s.k, col, x.r, 'left' + pop);
        each += x.q * 10 ** x.place; scene.load(each, quiet);
      }
      if (s.type === 'bring') { board.digit(3 + 2 * s.k, col + 1, w.D[x.col + 1], quiet ? 'down' : 'down fall'); scene.breakUp(quiet); }
      at++;
      if (quiet) return;
      if (at < steps.length) return open();
      finish();
    }
    function finish() {
      pileDigits.forEach(b => { b.disabled = true; b.classList.remove('pick'); b.classList.add('shared'); });
      const sum = `${num(p.n)} ÷ ${p.d} = ${num(p.q)}${p.r ? ' R ' + p.r : ''}`;
      if (p.job) return askJob(sum);
      over = true; api.keypad.listen(null); scene.leave();
      const note = opts.note || (p.r ? `${num(p.q)} in every cart, ${p.r} left on the ground.` : `${num(p.q)} in every cart, nothing left over.`);
      api.solved({ sum, note: guessed ? `${note} Your guess of about ${num(guessed)} was close.` : note });
    }

    /* What does the remainder mean for this job? */
    let job = null;
    function askJob(sum) {
      const { n, d, q, r } = p, ans = jobAnswer(p); let v = '', miss = 0;
      const story = { full: `${num(n)} ore go into boxes that hold ${d} each. How many boxes can you fill to the top?`,
        boxes: `${num(n)} ore go into boxes that hold ${d} each. How many boxes do you need so no ore is left behind?`,
        more: `${r} ore are left over. How many more would you have to dig up so all ${d} carts get one extra?` }[p.job];
      const tell = a => {
        if (p.job === 'full') return a === q + 1 ? `That last box would only have ${r} in it. Is it full to the top?` : `Your division already shows how many groups of ${d} there are. Which number is it?`;
        if (p.job === 'boxes') return a === q ? `${num(q)} full boxes hold ${num(q * d)} ore. Where will the other ${r} go?` : a === r ? `${r} is how many ore are left over. The question asks for boxes.` : `Start with the ${num(q)} full boxes, then think about the ${r} left over.`;
        return a === r ? `${r} is what you already have. How many carts would still miss out?` : a === d ? `You'd need ${d} in all, but ${r} ${r === 1 ? 'is' : 'are'} already sitting there.` : `Give out the ${r} leftover ore first, one to a cart. How many carts are still waiting?`;
      };
      const tips = { full: ['Which number in your answer counts complete groups?', `The top number counts groups of ${d}. The remainder is what didn't fill a box.`, `Your slate says ${num(p.n)} is some full groups of ${d}, with ${r} left. Those ${r} can't fill a box, so leave them out.`],
        boxes: [`Picture the last ${r} ore. Where do they go?`, `The full boxes don't hold everything. The ${r} left over still have to go somewhere.`, `The full boxes hold ${num(q * d)} ore. ${r} more ore need one box of their own. Put that box with the ${num(q)} full ones.`],
        more: [`There are ${d} carts but only ${r} leftover ore.`, `Hand out the ${r} leftover ore, one to a cart. Some carts get nothing.`, `${d} carts, and ${r} of them get a leftover ore. Take those away from ${d} to see how many still wait.`] }[p.job];
      job = { hints: () => ({ key: 'job', skill: 'division.remainder', nudge: tips[0], bigger: tips[1], show: { text: tips[2] } }) };
      api.step({ title: 'New job, same numbers', note: sum, prompt: story });
      const draw = () => api.answer(v);
      draw();
      api.keypad.listen(k => {
        if (k === 'back') v = v.slice(0, -1);
        else if (k !== 'check') v = v.length < 4 ? v + k : v;
        else if (!v) return api.say('think', 'Type a number first, then tap the check mark.');
        else if (+v !== ans) { miss++; api.wrong('division.remainder', miss); api.say('think', tell(+v)); v = ''; }
        else {
          api.right('division.remainder', miss === 0); api.keypad.listen(null); over = true; scene.leave();
          return api.solved({ sum: `${sum}`, note: { full: `${num(q)} full boxes. The last ${r} ore don't fill one.`, boxes: `${num(q)} full boxes and one more for the last ${r} ore: ${num(ans)} boxes.`, more: `${ans} more ore, and every cart gets one extra.` }[p.job] });
        }
        draw();
      });
      api.hints.sync();
    }

    const controller = {
      hints: () => over ? null : job ? job.hints() : hintsFor(cur(), w, cur() === lastStep, () => right('shown')),
      plan(wrong) {
        if (over) return null;
        if (job) return typePlan(wrong ? jobAnswer(p) + 1 : jobAnswer(p));
        const s = cur(), x = s.round;
        if (s.type === 'estimate') return [{ tap: '.btn-choice', nth: wrong ? 2 : 1 }];
        if (s.type === 'start') return [{ tap: '.btn-choice', nth: wrong ? (w.start + 1) % nd : w.start }];
        if (s.type === 'bring') return [{ tap: '.pile-digit', nth: wrong ? x.col : x.col + 1 }];
        const want = s.type === 'divide' ? x.q : s.type === 'multiply' ? x.m : x.r;
        return typePlan(wrong ? (s.type === 'divide' ? (want + 1) % 10 : want + 1) : want);
      },
      destroy() { scene.destroy(); board.destroy(); }
    };
    for (let i = 0; i < (opts.from || 0); i++) right('quiet');
    api.ready(controller); open();
    if (opts.intro) api.say('good', opts.intro);
    return controller;
  }

  const RULE_WORDS = {
    times: r => `Step ${r.k + 1}: the top digit times the number of carts makes the number written under the pile.`,
    minus: r => `Step ${r.k + 1}: the pile take away the number under it makes what's left.`,
    small: r => `Step ${r.k + 1}: what's left is always smaller than the number of carts.`,
    down: r => `Step ${r.k + 1}: the digit that came down is a copy of a digit in the big number.`
  };

  function mountBurnt(api, p) {
    const pg = page(p.n, p.d), w = pg.w, burnt = new Set(p.burnt);
    const scene = Scene(api.scene, api.biome, p.d), board = Board(api.board, pg.rows, pg.cols, pg.dw, w.D.length);
    scene.signs('', ''); scene.fill();
    const got = new Map(); let sel = null, tries = 0, over = false;

    w.rounds.forEach((x, k) => {
      const col = pg.dw + x.col, wide = String(x.p).length;
      board.minus(2 + 2 * k, col - String(x.m).length); board.line(3 + 2 * k, col - wide + 1, wide); board.tag(2 + 2 * k, k + 1);
    });
    const cls = { divisor: 'divisor', top: 'top', used: 'used', left: 'left', down: 'down', dividend: '' };
    const nodes = pg.cells.map((c, i) => burnt.has(i)
      ? board.put(c.row, c.col, 1, el('button', { class: 'digit burnt', type: 'button', 'aria-label': 'Burnt digit', onclick: () => { BQ.sound.play('tap'); choose(i); } }))
      : board.digit(c.row, c.col, c.val, cls[c.role]));

    const choose = i => { sel = i; nodes.forEach((n, k) => n.classList.toggle('chosen', k === i)); };
    const write = (i, v) => { if (v === null) got.delete(i); else got.set(i, v); nodes[i].textContent = v === null ? '' : v; nodes[i].classList.toggle('filled', v !== null); };
    const blanks = () => p.burnt.filter(i => !got.has(i));
    const value = part => part.reduce((v, i) => v * 10 + (burnt.has(i) ? got.get(i) : pg.cells[i].val), 0);
    const ready = rule => rule.parts.flat().every(i => !burnt.has(i) || got.has(i));
    const say = rule => {
      const v = rule.parts.map(value), k = rule.k + 1;
      if (rule.type === 'times') return `Check the multiplication in step ${k}. ${v[0]} × ${v[1]} isn't ${v[2]}.`;
      if (rule.type === 'minus') return `Check the subtraction in step ${k}. ${v[0]} − ${v[1]} isn't ${v[2]}.`;
      if (rule.type === 'small') return `Look at step ${k}. ${v[0]} left over is enough for ${v[1]} carts to get one more each.`;
      return `Look at step ${k}. The digit that came down should match the big number.`;
    };
    function test() {
      const left = blanks().length;
      if (left === p.burnt.length) return api.say('think', 'Tap a burnt square, then type the digit you think was there.');
      const bad = pg.rules.find(r => ready(r) && r.parts.flat().some(i => burnt.has(i)) && !r.ok(...r.parts.map(value)));
      if (bad) { tries++; api.wrong('division.missing', tries); return api.say('think', say(bad)); }
      if (left) return api.say('good', `Everything so far fits. ${BQ.count(left, 'digit')} to go.`);
      over = true; api.keypad.listen(null); nodes.forEach(n => { n.classList.remove('chosen'); if (n.matches('button')) n.disabled = true; });
      api.right('division.missing', tries === 0); scene.leave();
      api.solved({ sum: `${num(p.n)} ÷ ${p.d} = ${num(p.q)}${p.r ? ' R ' + p.r : ''}`, note: 'You rebuilt the whole page from the digits that were left.' });
    }
    function next() {
      const order = crack(pg, burnt, new Set([...got].filter(([i, v]) => pg.cells[i].val === v).map(([i]) => i)));
      return order && order.length ? order[0] : null;
    }
    const controller = {
      hints() {
        if (over) return null;
        const wrongOne = [...got].find(([i, v]) => pg.cells[i].val !== v), s = next();
        if (!s || wrongOne) return { key: 'check' + [...got].join(), skill: 'division.missing', nudge: 'Tap the check mark to test the digits you have so far.', bigger: 'One of your digits breaks a rule. The check mark will tell you which step.',
          show: { text: wrongOne ? 'One digit doesn’t fit. I rubbed it out so you can try that square again.' : 'Tap the check mark to test the page.', fill: wrongOne ? () => { write(wrongOne[0], null); choose(wrongOne[0]); api.hints.sync(); } : null } };
        const only = blanks().length === 1, about = RULE_WORDS[s.rule.type](s.rule);
        const show = v => s.rule.parts.map(part => part.map(i => burnt.has(i) && !got.has(i) && !(v && i === s.cell) ? '□' : pg.cells[i].val).join(''));
        const line = v => { const [a, b, c] = show(v); return s.rule.type === 'times' ? `${a} × ${b} = ${c}` : s.rule.type === 'minus' ? `${a} − ${b} = ${c}` : s.rule.type === 'small' ? `${a} is less than ${b}` : `${a} matches ${b}`; };
        return { key: 'cell' + s.cell + got.size, skill: 'division.missing',
          nudge: `Work on step ${s.rule.k + 1}. One of its rows is nearly complete.`, bigger: about + ` Here that says ${line(false)}.`,
          show: only ? { text: `${line(false)}. Try digits in the last square until that's true.` }
                     : { text: `${line(true)} is the only way that works, so that digit is ${pg.cells[s.cell].val}.`, fill: () => { write(s.cell, pg.cells[s.cell].val); choose(blanks()[0] ?? null); api.hints.sync(); } } };
      },
      plan(wrong) {
        if (over || wrong) return null;
        return p.burnt.flatMap((ci, k) => [{ tap: '.burnt', nth: k }, { key: String(pg.cells[ci].val) }]).concat({ key: 'check' });
      },
      destroy() { scene.destroy(); board.destroy(); }
    };
    api.ready(controller);
    api.step({ title: 'Rebuild the page', prompt: 'Tap a burnt square and type the digit that was there. Tap the check mark any time to test what you have.' });
    api.keypad.listen(k => {
      if (over) return;
      if (k === 'check') test();
      else if (sel === null) api.say('think', 'Tap a burnt square first.');
      else if (k === 'back') write(sel, null);
      else write(sel, +k);
      api.hints.sync();
    });
    choose(p.burnt[0]); api.hints.sync();
    return controller;
  }

  function mountMystery(api, p) {
    const big = p.clues.filter(c => c.by).sort((a, b) => b.by - a.by)[0];
    const scene = Scene(api.scene, api.biome, big.by, { covered: true });
    scene.signs(`Between ${p.lo} and ${p.hi}`, '');
    let v = '', tries = 0, over = false;
    const say = c => c.by ? `Shared by ${c.by} carts, ${c.left} ${c.left === 1 ? 'is' : 'are'} left over.` : `Its digits add up to ${c.sum}.`;
    const result = (c, n) => c.by ? `${n} shared by ${c.by} leaves ${n % c.by}` : `${digitsOf(n).join(' + ')} = ${digitSum(n)}`;
    const rows = p.clues.map(c => el('li', {}, el('b', {}, say(c)), el('span', { class: 'clue-test' }, '')));
    const tried = el('p', { class: 'tried' }, 'Numbers you test show up here.');
    api.board.replaceChildren(el('div', { class: 'clues' }, el('h3', {}, 'Clues'), el('ul', {}, rows), tried));
    const past = [];
    const list = range(p.lo, p.hi).filter(n => fits(big, n));
    const controller = {
      hints: () => over ? null : { key: 'mystery', skill: 'division.mystery',
        nudge: 'Start with just one clue. Which one knocks out the most numbers?',
        bigger: `Sharing by ${big.by} leaves ${big.left}. Find the first number from ${p.lo} up that does that, then keep adding ${big.by}.`,
        show: { text: el('div', {}, `These are all the piles that fit "${say(big)}"`, jumps(list), 'Now test them against the other clues.') } },
      plan(wrong) { if (over) return null; return typePlan(wrong ? (p.n === p.lo ? p.lo + 1 : p.lo) : p.n); },
      destroy() { scene.destroy(); }
    };
    api.ready(controller);
    api.step({ title: 'How big is the pile?', prompt: `Find the one number from ${p.lo} to ${p.hi} that fits every clue. Testing a number is free, so try some.` });
    const draw = () => api.answer(v); draw();
    api.keypad.listen(k => {
      if (over) return;
      if (k === 'back') v = v.slice(0, -1);
      else if (k !== 'check') v = v.length < 3 ? v + k : v;
      else if (!v) return api.say('think', 'Type a number to test, then tap the check mark.');
      else {
        const n = +v; v = '';
        if (n < p.lo || n > p.hi) { draw(); return api.say('think', `The pile is between ${p.lo} and ${p.hi}.`); }
        const ok = p.clues.map(c => fits(c, n)), good = ok.filter(Boolean).length;
        rows.forEach((row, i) => { row.className = ok[i] ? 'fits' : 'misses'; row.lastChild.textContent = result(p.clues[i], n); });
        if (good === ok.length) {
          over = true; api.keypad.listen(null); api.answer(String(n)); api.right('division.mystery', tries < 3); scene.leave();
          return api.solved({ sum: `The pile has ${n} ore`, note: tries ? `You tested ${BQ.count(tries + 1, 'number')} and let each test teach you something.` : 'Found on the very first test. Nice planning.' });
        }
        tries++; past.push(n); tried.textContent = 'Tested: ' + past.slice(-12).join(', ');
        if (tries === 4) api.hints.wiggle();
        BQ.sound.play('think');
        api.say('think', good ? `${n} fits ${good} of ${ok.length} clues. Keep the part that works and change the rest.` : `${n} doesn't fit yet. Look at how far off each clue is.`);
      }
      draw();
    });
    api.hints.sync();
    return controller;
  }

  /* Quick shares: one times fact, then the leftover if there is one. */
  function mountQuick(api, p) {
    const D = digitsOf(p.n), scene = Scene(api.scene, api.biome, p.d);
    scene.begin(D);
    const want = p.mode === 'left' ? [p.q, p.r] : [p.q], slots = want.map(slotEl);
    const parts = [el('b', {}, num(p.n)), el('i', {}, '÷'), el('b', {}, String(p.d)), el('i', {}, '='), slots[0]];
    if (slots[1]) parts.push(el('i', {}, 'R'), slots[1]);
    api.board.replaceChildren(el('div', { class: 'sum-line' + (slots[1] ? ' wide' : '') }, parts));
    const t = p.mode === 'tens' ? 10 : p.mode === 'hundreds' ? 100 : 1, word = t === 10 ? 'tens' : 'hundreds';
    let at = 0, tries = 0, over = false;
    const draw = typed => showSlots(slots, at, typed, want, over);
    function ask() {
      tries = 0;
      api.step({ title: at ? 'What’s left?' : 'Quick share', prompt: at ? `Each cart got ${num(p.q)}. How many ore are left over?` : `Share ${num(p.n)} ore among ${p.d} carts. How many does each cart get?` });
      draw(''); api.hints.sync();
    }
    function slipQ(v) {
      if (t > 1 && (v * 10 === p.q || v === p.q * 10 || v * t === p.q)) return `Check the size: ${num(v)} × ${p.d} = ${num(v * p.d)}. Is that close to ${num(p.n)}?`;
      if (v * p.d > p.n) return `${num(v)} each for ${p.d} carts needs ${num(v * p.d)}, but there are only ${num(p.n)}.`;
      return `${num(v)} each uses ${num(v * p.d)}. That leaves ${num(p.n - v * p.d)}, enough to give every cart more.`;
    }
    function slipR(v) {
      if (v >= p.d) return `${v} can't be left over: that's enough to give each of the ${p.d} carts one more.`;
      return `${p.d} carts with ${num(p.q)} each used ${num(p.q * p.d)}. Count up from ${num(p.q * p.d)} to ${num(p.n)}.`;
    }
    function loadCarts() {
      const breaks = D.length - 1 - (t === 10 ? 1 : t === 100 ? 2 : 0);
      for (let k = 0; k < breaks; k++) scene.breakUp(k > 0);
      scene.mark(p.q * p.d / t); scene.load(p.q);
    }
    numberEntry(api, 4, draw, v => {
      if (over) return;
      const skill = at ? 'division.remainder' : 'division.facts';
      if (v !== want[at]) { tries++; api.wrong(skill, tries); return api.say('think', at ? slipR(v) : slipQ(v)); }
      api.right(skill, tries === 0);
      if (at === 0) loadCarts();
      at++;
      if (at < want.length) return ask();
      over = true; draw(''); api.keypad.listen(null); scene.leave();
      api.solved({ sum: `${num(p.n)} ÷ ${p.d} = ${num(p.q)}${p.r ? ' R ' + p.r : ''}`, note: p.r ? `${num(p.q)} in every cart and ${p.r} left on the ground.` : `${num(p.q)} in every cart, nothing left over.` });
    });
    const controller = {
      hints() {
        if (over) return null;
        if (at === 1) {
          const c = countUp(p.q * p.d, p.n);
          return { key: 'r', skill: 'division.remainder', nudge: 'How much ore went into the carts?', bigger: `${p.d} carts with ${num(p.q)} each used ${num(p.q * p.d)}. What's left of ${num(p.n)}?`,
            show: { text: el('div', {}, c.text, jumps(c.list), 'How far did you go?') } };
        }
        if (t > 1) return { key: 'q', skill: 'division.facts', nudge: `${num(p.n)} is ${num(p.n / t)} ${word}. Can you share the ${word}?`,
          bigger: `Share ${num(p.n / t)} ${word} among ${p.d} carts. That's a times fact. Then remember the answer is in ${word}.`,
          show: { text: el('div', {}, `Counting up by ${p.d} ${word}:`, jumps(range(1, p.q / t).map(k => k * p.d * t)), `How many jumps? Each jump gives every cart one more ${t === 10 ? 'ten' : 'hundred'}.`) } };
        return { key: 'q', skill: 'division.facts', nudge: `Think of the ${p.d} times table. Which fact lands on ${num(p.n)}${p.r ? ' or just below it' : ''}?`,
          bigger: `Count up by ${p.d}s: ${p.d}, ${2 * p.d}, ${3 * p.d}… Stop before you go past ${num(p.n)}.`,
          show: { text: el('div', {}, `Counting up by ${p.d}s:`, jumps(range(1, p.q).map(k => k * p.d), p.r ? (p.q + 1) * p.d : null), p.r ? `${num((p.q + 1) * p.d)} goes past ${num(p.n)}. How many jumps landed?` : 'How many jumps did it take?') } };
      },
      plan(wrong) { return over ? null : typePlan(wrong ? want[at] + 1 : want[at]); },
      destroy() { scene.destroy(); }
    };
    api.ready(controller); ask();
    return controller;
  }

  /* Story puzzles that run the sharing backwards. */
  function mountStory(api, p) {
    const hidePile = p.type === 'pile' || p.type === 'reshare', findCarts = p.type === 'carts' || p.type === 'cartsLeft';
    const scene = Scene(api.scene, api.biome, p.type === 'reshare' ? p.d2 : p.d, { covered: hidePile, noCarts: findCarts });
    if (!hidePile) scene.begin(digitsOf(p.n));
    if (p.type === 'pile') scene.fill();
    scene.signs(hidePile ? 'Pile: ?' : 'Pile: ' + num(p.n), p.type === 'pile' ? `Each cart: ${num(p.q)}` : p.type === 'reshare' ? `${p.d2} carts` : 'Carts: ?');
    const want = p.type === 'pile' ? [p.n] : p.type === 'reshare' ? [p.q2, p.r2] : [p.d], slots = want.map(slotEl), cell = v => el('b', {}, v);
    api.board.replaceChildren(p.type === 'reshare'
      ? el('div', { class: 'ledger ledger-2' }, el('span', {}), el('b', { class: 'head' }, 'First'), el('b', { class: 'head' }, 'Then'),
          el('span', {}, 'Carts'), cell(String(p.d)), cell(String(p.d2)), el('span', {}, 'Each cart'), cell(num(p.q)), slots[0], el('span', {}, 'Left over'), cell(String(p.r)), slots[1])
      : el('div', { class: 'ledger' }, el('span', {}, 'Pile'), p.type === 'pile' ? slots[0] : cell(num(p.n)), el('span', {}, 'Carts'), findCarts ? slots[0] : cell(String(p.d)),
          el('span', {}, 'Each cart'), cell(num(p.q)), el('span', {}, 'Left over'), cell(p.r ? String(p.r) : 'none')));
    const prompts = {
      pile: `${p.d} carts each got ${num(p.q)} ore, and ${p.r} ${was(p.r)} left over. How big was the pile?`,
      carts: `${num(p.n)} ore were shared out evenly, with none left. Every cart got ${num(p.q)}. How many carts were there?`,
      cartsLeft: `${num(p.n)} ore were shared. Every cart got ${num(p.q)}, and ${p.r} ${was(p.r)} left over. How many carts were there?`,
      reshare: `${p.d} carts each got ${num(p.q)} ore, and ${p.r} ${was(p.r)} left over. Then ${p.d2} carts shared the same pile. How many does each cart get now?`
    };
    const titles = { pile: 'The missing pile', carts: 'Missing carts', cartsLeft: 'Missing carts', reshare: 'Share it again' };
    let at = 0, tries = 0, over = false;
    const draw = typed => showSlots(slots, at, typed, want, over);
    function ask() {
      tries = 0;
      api.step({ title: at ? 'And left over?' : titles[p.type], prompt: at ? `${p.d2} carts with ${num(p.q2)} each. How many ore are left over this time?` : prompts[p.type] });
      draw(''); api.hints.sync();
    }
    function slipFor(v) {
      const { n, d, q, r } = p;
      if (p.type === 'pile') {
        if (v === q * d) return `That's the ore in the carts. Don't forget the ${r} left over.`;
        if (v === q * d - r) return `The ${r} leftover ore were part of the pile too. Add them on.`;
        if (v === q + d + r || v === q + r || v === q + d) return `Every one of the ${d} carts holds ${num(q)}. Use multiplying for equal groups.`;
        if (Math.abs(v - n) <= 10) return 'So close. Check your multiplying and your adding.';
        return `Put the carts back together: ${d} groups of ${num(q)}, plus the leftovers.`;
      }
      if (p.type === 'reshare') {
        if (at === 0) return v * p.d2 > n ? `That's too many for this pile. ${p.d2} carts with ${num(v)} each would need ${num(v * p.d2)}.` : 'There’s still enough to give every cart more. Did you rebuild the whole pile first?';
        return v >= p.d2 ? `${v} is enough to give each of the ${p.d2} carts one more.` : `${p.d2} carts with ${num(p.q2)} each used ${num(p.q2 * p.d2)}. What's left of ${num(n)}?`;
      }
      const base = n - r;
      if (r && v * q === n) return `That uses up every ore. Set the ${r} leftovers aside first.`;
      if (v * q > base) return `${num(v)} carts with ${num(q)} each would need ${num(v * q)}. That's more than ${r ? 'went into the carts' : 'the pile'}.`;
      return `${num(v)} carts with ${num(q)} each hold only ${num(v * q)}. Where did the other ${num(base - v * q)} go?`;
    }
    const skill = () => at ? 'division.remainder' : 'division.inverse';
    numberEntry(api, 4, draw, v => {
      if (over) return;
      if (v !== want[at]) { tries++; api.wrong(skill(), tries); return api.say('think', slipFor(v)); }
      api.right(skill(), tries === 0);
      at++;
      if (at < want.length) return ask();
      over = true; draw(''); api.keypad.listen(null); scene.leave();
      const done = {
        pile: [`${p.d} × ${num(p.q)} + ${p.r} = ${num(p.n)}`, 'You put the carts back together and found the pile.'],
        carts: [`${num(p.n)} ÷ ${num(p.q)} = ${p.d} carts`, `${p.d} carts with ${num(p.q)} each make ${num(p.n)}.`],
        cartsLeft: [`${num(p.n - p.r)} ÷ ${num(p.q)} = ${p.d} carts`, `${p.d} carts with ${num(p.q)} each, plus ${p.r} left over, make ${num(p.n)}.`],
        reshare: [`${num(p.n)} ÷ ${p.d2} = ${num(p.q2)} R ${p.r2}`, `The pile was ${num(p.n)} both times.`]
      }[p.type];
      api.solved({ sum: done[0], note: done[1] });
    });
    const controller = {
      hints() {
        if (over) return null;
        const { n, d, q, r } = p;
        if (p.type === 'pile') return { key: 'pile', skill: 'division.inverse', nudge: 'Put all the ore back in one pile: what went into the carts, and what was left on the ground.',
          bigger: `Find ${d} × ${num(q)} first. Then add the ${r} left over.`, show: { text: `${d} × ${num(q)} = ${num(d * q)} went into the carts. Now add the ${r} left over.` } };
        if (p.type === 'reshare') {
          if (at === 1) { const c = countUp(p.q2 * p.d2, n); return { key: 'r2', skill: 'division.remainder', nudge: 'How much went into the carts this time?', bigger: `${p.d2} × ${num(p.q2)} = ${num(p.q2 * p.d2)}. What's left of the pile?`, show: { text: el('div', {}, c.text, jumps(c.list), 'How far did you go?') } }; }
          return { key: 'q2', skill: 'division.inverse', nudge: 'The pile didn’t change. Rebuild it first.', bigger: `The pile is ${d} × ${num(q)} + ${r}. Work that out, then share it among ${p.d2} carts.`,
            show: { text: `The pile is ${num(n)}. Now share ${num(n)} among ${p.d2} carts: how many groups of ${p.d2} fit?` } };
        }
        const base = n - r;
        return { key: 'carts', skill: 'division.inverse',
          nudge: r ? 'The leftovers never went into a cart. Set them aside first.' : `Each cart is one group of ${num(q)}. How many groups of ${num(q)} make ${num(n)}?`,
          bigger: r ? `${num(n)} − ${r} = ${num(base)} went into the carts. How many groups of ${num(q)} make ${num(base)}?` : `Count up by ${num(q)}s until you reach ${num(n)}. Or divide ${num(n)} by ${num(q)}.`,
          show: { text: el('div', {}, `Counting up by ${num(q)}s:`, jumps(range(1, d).map(k => k * q)), `How many jumps does it take to reach ${num(base)}?`) } };
      },
      plan(wrong) { return over ? null : typePlan(wrong ? want[at] + 1 : want[at]); },
      destroy() { scene.destroy(); }
    };
    api.ready(controller); ask();
    return controller;
  }

  /* Which trains can share the pile evenly? Tap them all, then check. */
  const RULES = { 2: 'the last digit is even', 3: 'the digits add up to a multiple of 3', 4: 'the last two digits make a multiple of 4', 5: 'it ends in 0 or 5',
    6: 'it passes the 2 test and the 3 test', 7: 'try dividing', 8: 'try dividing', 9: 'the digits add up to a multiple of 9' };
  function mountEven(api, p) {
    const scene = Scene(api.scene, api.biome, 1, { noCarts: true });
    scene.begin(digitsOf(p.n)); scene.signs('Pile: ' + num(p.n), '');
    const on = new Set(); let tries = 0, over = false;
    const trains = p.opts.map(d => el('button', { class: 'btn train', type: 'button', 'aria-pressed': 'false', onclick: () => flip(d) }, el('b', {}, String(d)), el('span', {}, 'carts')));
    api.board.replaceChildren(el('div', { class: 'even' }, el('p', { class: 'even-pile' }, el('span', {}, 'Pile'), el('b', {}, num(p.n))), el('div', { class: 'trains' }, trains)));
    const paint = () => trains.forEach((b, i) => { const yes = on.has(p.opts[i]); b.classList.toggle('on', yes); b.setAttribute('aria-pressed', String(yes)); });
    function flip(d) { if (over) return; if (on.has(d)) on.delete(d); else on.add(d); BQ.sound.play('tap'); paint(); api.hints.sync(); }
    const status = () => p.opts.filter(d => on.has(d) === p.good.includes(d)).length;
    function check() {
      if (over) return;
      if (!on.size) return api.say('think', 'Tap every train that can share the pile with nothing left over, then check.');
      const bad = p.opts.find(d => on.has(d) && p.n % d), miss = p.good.filter(d => !on.has(d));
      if (bad) { tries++; api.wrong('division.even', tries); return api.say('think', `${num(p.n)} shared by ${bad} leaves ${p.n % bad}, so the ${bad}-cart train doesn't work.`); }
      if (miss.length) return api.say('good', `Everything you picked works. ${miss.length === 1 ? 'One more train works too.' : miss.length + ' more trains work too.'}`);
      over = true; api.choices(null); api.keypad.listen(null); trains.forEach(b => { b.disabled = true; }); api.right('division.even', tries === 0); scene.leave();
      const no = p.opts.filter(d => p.n % d).map(d => `${d} leaves ${p.n % d}`);
      api.solved({ sum: `${num(p.n)} shares evenly by ${words(p.good)}`, note: `The others don't: ${words(no)}.` });
    }
    const controller = {
      hints() {
        if (over) return null;
        const d = p.opts.find(x => on.has(x) !== p.good.includes(x));
        return { key: 'even' + status(), skill: 'division.even', nudge: 'Test one train at a time. A train works when every cart gets the same and nothing is left.',
          bigger: el('div', {}, 'Shortcuts:', el('ul', { class: 'rules' }, p.opts.map(x => el('li', {}, `${x} carts: ${RULES[x]}`)))),
          show: d ? { text: `${num(p.n)} ÷ ${d} = ${num(Math.floor(p.n / d))} R ${p.n % d}, so the ${d}-cart train ${p.n % d ? "doesn't work" : 'works'}. I ${p.n % d ? 'took it off' : 'picked it'} for you.`, fill: () => flip(d) }
                    : { text: 'Your picks are all right. Tap the button to check them.' } };
      },
      plan(wrong) {
        if (over) return null;
        const flips = wrong ? [p.opts.find(d => p.n % d && !on.has(d))] : p.opts.filter(d => on.has(d) !== p.good.includes(d));
        return flips.filter(d => d !== undefined).map(d => ({ tap: '.train', nth: p.opts.indexOf(d) })).concat({ tap: '.btn-choice', nth: 0 });
      },
      destroy() { scene.destroy(); }
    };
    api.ready(controller);
    api.step({ title: 'Even shares', prompt: `Which trains can share ${num(p.n)} ore so every cart gets the same, with nothing left over? Tap all that work.` });
    api.keypad.listen(null);
    api.choices([{ text: 'Check my trains', pick: check }]);
    api.hints.sync();
    return controller;
  }

  /* A pile with one digit rubbed out. */
  function mountDigit(api, p) {
    const s = String(p.n), shown = s.slice(0, p.at) + '?' + s.slice(p.at + 1), make = x => +(s.slice(0, p.at) + x + s.slice(p.at + 1));
    const scene = Scene(api.scene, api.biome, p.d, { covered: true });
    scene.signs('Pile: ' + shown, `${p.d} carts`);
    const slot = slotEl();
    api.board.replaceChildren(el('div', { class: 'hidden-pile' }, el('p', {}, 'The pile'),
      el('div', { class: 'sum-line' }, [...s].map((ch, i) => i === p.at ? slot : el('b', {}, ch))), el('p', {}, `${p.d} carts share it with nothing left over.`)));
    let tries = 0, over = false;
    const draw = typed => { slot.textContent = typed || '?'; slot.classList.toggle('live', !over); };
    numberEntry(api, 1, draw, v => {
      if (over) return;
      if (p.at === 0 && v === 0) return api.say('think', 'A number can’t start with 0. Try another digit.');
      const pile = make(v);
      if (pile % p.d) { tries++; api.wrong('division.hidden', tries); return api.say('think', `With ${v}, the pile is ${num(pile)}, and ${num(pile)} ÷ ${p.d} leaves ${pile % p.d}.`); }
      over = true; draw(String(v)); slot.classList.add('done'); api.keypad.listen(null); api.right('division.hidden', tries === 0); scene.leave();
      api.solved({ sum: `${num(pile)} ÷ ${p.d} = ${num(pile / p.d)}`, note: `The hidden digit is ${v}.` });
    });
    const controller = {
      hints() {
        if (over) return null;
        const sum = [...s].reduce((t, ch, i) => i === p.at ? t : t + +ch, 0);
        if (p.d === 9) return { key: 'digit', skill: 'division.hidden', nudge: 'There are only ten digits to try, and the 9 rule knocks out all but one.',
          bigger: 'A number shares evenly by 9 when its digits add up to a multiple of 9, like 9, 18 or 27.',
          show: { text: `${[...s].map((ch, i) => i === p.at ? '□' : ch).join(' + ')} = ${sum} + □. Which digit makes that a multiple of 9?` } };
        const tryThese = range(p.at ? 0 : 1, 9).filter(x => x !== p.x).slice(0, 3);
        return { key: 'digit', skill: 'division.hidden', nudge: 'There are only ten digits to try. Each one makes a different pile.',
          bigger: `Try a digit, divide by ${p.d}, and look at what's left over. Then try the next digit and watch how the leftover changes.`,
          show: { text: el('div', {}, ...tryThese.map(x => el('p', {}, `With ${x}: ${num(make(x))} ÷ ${p.d} leaves ${make(x) % p.d}`)), 'Do you see how the leftover changes from one digit to the next?') } };
      },
      plan(wrong) { return over ? null : typePlan(wrong ? ((p.x + 1) % 10 || 2) : p.x); },
      destroy() { scene.destroy(); }
    };
    api.ready(controller);
    api.step({ title: 'Hidden digit', prompt: `One digit of the pile is rubbed out. ${p.d} carts can share the pile with none left. What is the hidden digit?` });
    draw(''); api.hints.sync();
    return controller;
  }

  /* Pip's log: find the first wrong number, then do the rest of the division properly. */
  function mountFix(api, p) {
    const w = workOut(p.n, p.d), pip = p.pip, dw = String(p.d).length, nd = w.D.length;
    const scene = Scene(api.scene, api.biome, p.d); scene.begin(w.D);
    const said = `${num(pip.q)}${pip.r ? ' R ' + pip.r : ''}`;
    scene.signs('Pile: ' + num(p.n), 'Pip says ' + said);
    const board = Board(api.board, 2 + 2 * pip.rows.length, dw + nd, dw, nd);
    board.number(1, dw - 1, p.d, 'divisor'); board.number(1, dw + nd - 1, p.n, '');
    const groups = [];
    const put = (k, type, row, last, value, cls) => {
      const i = groups.length, s = String(value);
      const node = board.put(row, last - s.length + 1, s.length, el('button', { class: 'rookie-num ' + cls, type: 'button', 'aria-label': `Pip wrote ${value}`, onclick: () => tap(i) }, [...s].map(ch => el('span', { class: 'digit' }, ch))));
      groups.push({ k, type, value, node });
    };
    pip.rows.forEach((x, k) => {
      const col = dw + x.col, wide = String(x.p).length;
      put(k, 'divide', 0, col, x.q, 'top');
      board.minus(2 + 2 * k, col - String(x.m).length); board.tag(2 + 2 * k, k + 1);
      put(k, 'multiply', 2 + 2 * k, col, x.m, 'used');
      board.line(3 + 2 * k, col - wide + 1, wide);
      put(k, 'subtract', 3 + 2 * k, col, x.r, 'left');
      if (k < pip.rows.length - 1) put(k, 'bring', 3 + 2 * k, col + 1, pip.rows[k + 1].down, 'down');
    });
    const g = groups.findIndex(x => x.k === p.slip.k && x.type === p.slip.type);
    let tries = 0, over = false;
    const fine = (gr, x) => {
      if (gr.type === 'divide') return x.q ? `${x.q} × ${p.d} = ${num(x.m)} fits in ${num(x.p)}, and one more ${p.d} won't. That digit is right.` : `${num(x.p)} is less than ${p.d}, so 0 is right.`;
      if (gr.type === 'multiply') return `${x.q} × ${p.d} = ${num(x.m)}. That one is right.`;
      if (gr.type === 'subtract') return `${num(x.p)} − ${num(x.m)} = ${num(x.r)}. That one is right.`;
      return `That ${gr.value} matches the next digit of ${num(p.n)}. That one is right.`;
    };
    function tap(i) {
      if (over) return;
      BQ.sound.play('tap');
      if (i === g) return found(false);
      tries++; api.wrong('division.check', tries);
      const gr = groups[i], x = pip.rows[gr.k];
      gr.node.classList.add('checked');
      if (i < g) return api.say('think', fine(gr, x));
      if (p.slip.type === 'divide' && gr.k === p.slip.k && gr.type === 'subtract') return api.say('think', `Good eye: ${num(x.r)} left over is too many for ${p.d} carts. But the slip started before that number. Look a little earlier.`);
      api.say('think', 'Pip worked that one out correctly from the numbers above it. The slip came earlier.');
    }
    function found(helped) {
      over = true;
      if (!helped) api.right('division.check', tries === 0);
      const from = stepsFor(w, false).findIndex(s => s.k === p.slip.k && s.type === p.slip.type);
      board.destroy(); scene.destroy();
      mountLong(api, p, { from, intro: helped ? null : `You found it: Pip's slip was in step ${p.slip.k + 1}. Now finish the job the right way from there.`, note: `Pip wrote ${said}. You fixed it.` });
    }
    const controller = {
      hints() {
        if (over) return null;
        const x = pip.rows[p.slip.k], down = pip.rows[p.slip.k + 1];
        const clue = { divide: 'Look at what was left over in that step. Is it smaller than the number of carts?', multiply: 'Check the multiplying in that step.', subtract: 'Check the subtracting in that step.', bring: 'Check the digit that came down in that step.' }[p.slip.type];
        const what = { divide: `${x.q} on top is too small, because ${num(x.r)} left over is enough for ${p.d} carts`, multiply: `${x.q} × ${p.d} isn't ${num(x.m)}`,
          subtract: `${num(x.p)} − ${num(x.m)} isn't ${num(x.r)}`, bring: `the ${down ? down.down : ''} that came down doesn't match the pile` }[p.slip.type];
        return { key: 'find', skill: 'division.check', nudge: 'Check Pip’s numbers in order, from the top. For each one ask: is this right?',
          bigger: `The slip is in step ${p.slip.k + 1}. ${clue}`, show: { text: `Here it is: ${what}. Now you fix it.`, fill: () => found(true) } };
      },
      plan(wrong) { return over ? null : [{ tap: '.rookie-num', nth: wrong ? (g + 1 < groups.length ? g + 1 : g - 1) : g }]; },
      destroy() { if (!over) { scene.destroy(); board.destroy(); } }
    };
    api.ready(controller);
    api.step({ title: 'Find Pip’s slip', prompt: `Pip says ${num(p.n)} ÷ ${p.d} = ${said}, but that's wrong. Tap the first number Pip got wrong.` });
    api.keypad.listen(null); api.choices(null);
    api.hints.sync();
    return controller;
  }

  /* ------------------------------------------------------------ 6. LEVELS */

  /* biome, title, idea, the block it unlocks, the puzzle maker (or one per pile), and [Explain It topic, which pile]. */
  const LV = (biome, title, idea, unlock, make, why) => ({ biome, title, idea, unlock, make, problems: 3, explain: why ? why[0] : null, explainAt: why ? why[1] : -1 });
  const TWO = [12, 13, 14, 15, 16, 18, 21, 22, 24, 25];
  const SLIPS = ['divide', 'bring', 'multiply', 'subtract'];
  const LEVELS = [
    /* Plains: times facts, the first long divisions, remainders */
    LV('plains', 'Quick shares', 'Share small piles so every cart gets the same, with none left over.', 'oaklog',
      quick('fact', [2, 3, 4, 5], 3, 10), ['fact', 2]),
    LV('plains', 'Times-table shares', 'Bigger piles and more carts. A times fact you know is the fastest way.', 'glass',
      quick('fact', [3, 4, 5, 6, 7, 8, 9], 4, 10)),
    LV('plains', 'Big pieces first', 'Write it the long way. Share the bars of ten first, then the ore.', 'cobble',
      lp([2, 3, 4], 11, 43, w => L2(w) && w.r === 0 && !leaves(w) && w.q % 10 > 0), ['check', 0]),
    LV('plains', 'Hundreds too', 'Crates hold a hundred. Share the crates, then the bars, then the ore.', 'door',
      lp([2, 3, 4], 111, 433, w => L3(w) && w.r === 0 && !leaves(w) && nz(w)), ['worth', 1]),
    LV('plains', 'A few left over', 'Some piles don’t share evenly. Whatever is too small to share is left over.', 'redbrick',
      quick('left', [3, 4, 5, 6, 7, 8, 9], 2, 9), ['small', 1]),
    LV('plains', 'Break a ten', 'When the bars won’t share evenly, break the extras into ore and keep going.', 'flowers',
      (i, rng, e) => long(findPile(rng, e, i === 0 ? [2, 3] : [3, 4, 5], 12, 49, w => L2(w) && w.r === 0 && leaves(w) === 1 && w.start === 0 && w.q % 10 > 1 && w.D[1] > 0)), ['regroup', 0]),
    LV('plains', 'More breaking', 'The same moves, with more carts.', 'wool_white',
      lp([4, 5, 6, 7], 12, 24, w => L2(w) && w.r === 0 && leaves(w) === 1 && w.start === 0 && w.q % 10 > 1 && w.D[1] > 0)),
    LV('plains', 'Leftover ore', 'Long division can end with a leftover too. Write it after an R.', 'hay',
      (i, rng, e) => long(findPile(rng, e, i === 0 ? [3, 4] : [4, 5, 6, 7, 8], 11, 33, w => L2(w) && w.r > 0 && w.start === 0 && w.q % 10 > 0 && leaves(w) === (i === 0 ? 0 : 1))), ['check', 2]),
    LV('plains', 'The missing pile', 'Run the sharing backwards: put the carts back together.', 'garden',
      story('pile', { d: [3, 9], q: [11, 29], max: 299 }), ['inverse', 1]),
    LV('plains', 'Harvest run', 'All of the Plains in one run. Finish it to earn a torch.', 'torch',
      [lp([5, 6, 7, 8, 9], 10, 19, w => L2(w) && w.r > 0 && leaves(w) === 1 && w.start === 0 && w.q % 10 > 0),
       quick('left', [6, 7, 8, 9], 6, 9),
       story('carts', { d: [3, 9], q: [11, 25], max: 199 })], ['small', 1]),

    /* Forest: three-digit piles, starting with two digits, tens, even shares */
    LV('forest', 'Crates of a hundred', 'The same moves work on bigger piles. There’s just one more place.', 'sprucelog',
      (i, rng, e) => long(findPile(rng, e, i < 2 ? [3, 4] : [3, 4, 5], 111, 333, w => L3(w) && w.start === 0 && leaves(w) === 2 && nz(w) && w.r === 0)), ['regroup', 1]),
    LV('forest', 'Crates and leftovers', 'Bigger piles can leave ore over too.', 'spruce',
      lp([4, 5, 6, 7, 8], 100, 249, w => L3(w) && w.start === 0 && leaves(w) >= 1 && nz(w) && w.r > 0), ['worth', 0]),
    LV('forest', 'Share by tens', '42 bars shared by 7 carts is 6 bars each. A fact you know does the hard work.', 'leaf',
      (i, rng, e) => quick(i < 2 ? 'tens' : 'hundreds', [2, 3, 4, 5, 6, 7, 8, 9], 2, 9)(i, rng, e), ['tens', 0]),
    LV('forest', 'Too few crates', 'Not enough crates to go around? Trade them for bars right at the start.', 'mossy',
      lp([4, 5, 6, 7, 8, 9], 13, 98, w => L3(w) && w.start === 1 && leaves(w) === 1 && w.q % 10 > 0 && w.r === 0), ['start', 0]),
    LV('forest', 'Too few, with leftovers', 'Start with two digits, and finish with a remainder.', 'mushroom',
      lp([4, 5, 6, 7, 8, 9], 13, 98, w => L3(w) && w.start === 1 && leaves(w) === 1 && w.q % 10 > 0 && w.r > 0)),
    LV('forest', 'Even shares', 'Which trains can share this pile with nothing left? Test each one.', 'bookshelf',
      (i, rng, e) => even(i < 2 ? [2, 3, 4, 5, 6] : [2, 3, 4, 5, 6, 7, 8, 9], 24, 99)(i, rng, e), ['even', 0]),
    LV('forest', 'Missing carts', 'You know the pile and each cart’s share. How many carts were there?', 'bricks',
      story('carts', { d: [3, 9], q: [11, 30], max: 270 }), ['inverse', 1]),
    LV('forest', 'Guess first', 'Before you divide, guess about how much each cart gets. A good guess catches big slips.', 'pine',
      lp([3, 4, 5, 6, 7, 8, 9], 12, 249, w => L3(w) && nz(w) && w.q > 9, { estimate: true }), ['estimate', 0]),
    LV('forest', 'Forest mix', 'Three-digit piles of every kind. Pick the right start each time.', 'wool_red',
      (i, rng, e) => long(findPile(rng, e, [3, 4, 5, 6, 7, 8, 9], 12, 249, w => L3(w) && nz(w) && w.r > 0 && w.start === i % 2))),
    LV('forest', 'Tree house', 'The whole forest in one run. Finish it for the mushroom block.', 'capblock',
      [lp([6, 7, 8, 9], 13, 99, w => L3(w) && w.start === 1 && nz(w) && w.r > 0),
       even([2, 3, 4, 5, 6, 7, 8, 9], 30, 99),
       story('cartsLeft', { d: [3, 9], q: [11, 25], max: 240 })], ['check', 0]),

    /* Desert: zeros in the answer, four-digit piles, what a remainder means, Pip's slips */
    LV('desert', 'The empty spot', 'Sometimes every cart gets zero of something. That zero holds the place.', 'sand',
      lp([3, 4, 5, 6, 7, 8, 9], 101, 309, w => L3(w) && w.start === 0 && gap(w) && !endZero(w) && fair(w)), ['zero', 0]),
    LV('desert', 'Zero at the end', 'When the last digit is too small to share, the answer ends in 0.', 'sandstone',
      (i, rng, e) => long(findPile(rng, e, [3, 4, 5, 6, 7, 8, 9], i < 2 ? 20 : 120, i < 2 ? 90 : 999, w => (i < 2 ? L3(w) : L4(w)) && w.start === 1 && endZero(w) && !gap(w) && w.r > 0 && fair(w)))),
    LV('desert', 'Fix the log', 'Pip the new miner made one slip. Find the first wrong number, then finish the job right.', 'carved',
      fix([3, 4, 5, 6, 7, 8, 9], 12, 199, w => L3(w) && nz(w), ['multiply', 'subtract']), ['slip', 0]),
    LV('desert', 'Vaults of a thousand', 'A vault holds a thousand ore. One more place, the same moves.', 'cactus',
      (i, rng, e) => long(findPile(rng, e, [2, 3, 4], 1000, 4999, w => L4(w) && w.start === 0 && nz(w) && leaves(w) >= 1 && (i === 0 ? w.r === 0 : w.r > 0))), ['worth', 0]),
    LV('desert', 'Four digits, two to start', 'Not enough vaults to go around? Start with two digits again.', 'terracotta',
      lp([5, 6, 7, 8, 9], 112, 999, w => L4(w) && w.start === 1 && nz(w) && w.r > 0), ['start', 1]),
    LV('desert', 'What leftovers mean', 'A remainder can mean different things. Divide first, then read the job.', 'wool_yellow',
      (i, rng, e) => long(findPile(rng, e, [6, 7, 8, 9], 120, 999, w => L4(w) && w.start === 1 && w.r > 1 && w.d - w.r > 1 && w.d !== 2 * w.r && nz(w)), { job: JOBS[i] }), ['job', 1]),
    LV('desert', 'More zeros', 'Long piles with a zero hiding in the middle of the answer.', 'tile',
      lp([3, 4, 5, 6, 7, 8, 9], 1001, 3000, w => L4(w) && w.start === 0 && gap(w) && !endZero(w) && w.r > 0 && fair(w)), ['zero', 1]),
    LV('desert', 'Fix the log II', 'Pip slipped again, in a new way this time. Check every step.', 'bush',
      fix([3, 4, 5, 6, 7, 8, 9], 12, 999, w => (L3(w) || L4(w)) && nz(w) && w.rounds.length > 1, SLIPS), ['slip', 1]),
    LV('desert', 'Desert mix', 'Zeros, four-digit piles and leftover jobs, all mixed up.', 'gold',
      [lp([6, 7, 8, 9], 120, 999, w => L4(w) && w.start === 1 && endZero(w) && w.r > 0 && fair(w)),
       (i, rng, e) => long(findPile(rng, e, [6, 7, 8, 9], 120, 999, w => L4(w) && w.start === 1 && w.r > 1 && nz(w)), { job: 'boxes' }),
       lp([3, 4, 5], 1001, 3000, w => L4(w) && w.start === 0 && gap(w) && fair(w))]),
    LV('desert', 'Oasis', 'The whole desert in one run. Finish it to find water.', 'water',
      [lp([6, 7, 8, 9], 101, 999, w => L4(w) && w.start === 1 && gap(w) && w.r > 0 && fair(w)),
       fix([3, 4, 5, 6, 7, 8, 9], 12, 999, w => (L3(w) || L4(w)) && nz(w) && w.rounds.length > 1, SLIPS),
       (i, rng, e) => long(findPile(rng, e, [6, 7, 8, 9], 120, 999, w => L4(w) && w.start === 1 && w.r > 1 && w.d - w.r > 1 && w.d !== 2 * w.r && nz(w)), { job: 'more' })], ['job', 2]),

    /* Cave: trains of more than ten carts, rounding, digit sums, burnt pages */
    LV('cave', 'Ten-plus carts', 'More than ten carts! Make a smart guess, test it, and fix it.', 'slate',
      lp([11, 12, 20], 11, 79, w => L3(w) && w.start === 1 && w.q % 10 > 0 && w.rounds[0].q > 1 && leaves(w) === 1), ['guess', 0]),
    LV('cave', 'The long train', 'Bigger trains and leftovers. Guess, test, adjust.', 'slatebrick',
      lp(TWO, 11, 79, w => L3(w) && w.start === 1 && w.q % 10 > 0 && w.rounds[0].q > 1 && leaves(w) === 1 && w.r > 0)),
    LV('cave', 'Round the train', '29 carts is about 30. Round first for a quick guess, then divide.', 'iron',
      lp([19, 21, 29, 31, 39, 41, 49, 51], 11, 49, w => L3(w) && w.start === 1 && w.q % 10 > 0 && w.rounds[0].q > 1, { estimate: true }), ['estimate', 0]),
    LV('cave', 'Digit-sum tricks', 'Add up the digits to test 3 and 9 without dividing.', 'copper',
      even([2, 3, 4, 5, 6, 9], 102, 999, (n, good) => good.includes(3) && good.length >= 2), ['digits', 0]),
    LV('cave', 'Big pile, long train', 'Four-digit piles and trains of more than ten carts.', 'wool_blue',
      lp([11, 12, 13, 14, 15, 16, 21, 22, 24, 25], 41, 899, w => L4(w) && nz(w) && w.r > 0), ['check', 1]),
    LV('cave', 'Missing carts II', 'You know each cart’s share and the leftovers. Set the leftovers aside first.', 'glowshroom',
      story('cartsLeft', { d: [3, 12], q: [12, 40], max: 499 }), ['inverse', 0]),
    LV('cave', 'Fix the log III', 'Pip tried a long train. Find the slip and fix it.', 'lantern',
      fix([11, 12, 13, 14, 15, 21, 22, 24, 25], 11, 79, w => L3(w) && w.start === 1 && w.q % 10 > 0 && w.rounds[0].q > 1, ['multiply', 'subtract', 'divide']), ['slip', 2]),
    LV('cave', 'Burnt pages', 'Lava burned holes in the work log. The digits that are left tell you the rest.', 'window',
      burnt3([4, 5, 6]), ['burnt', 0]),
    LV('cave', 'Hidden digit', 'One digit of the pile is rubbed out. The train’s rule tells you what it must be.', 'crystal',
      (i, rng, e) => hidden(i < 2 ? [9] : [7, 8], i === 1 ? [4] : [3])(i, rng, e), ['digits', 0]),
    LV('cave', 'Crystal cavern', 'The whole cave in one run. Finish it for diamonds.', 'diamond',
      [lp(TWO, 11, 79, w => L3(w) && w.start === 1 && w.q % 10 > 0 && w.rounds[0].q > 1 && w.r > 0),
       burnt3([5, 5, 5]),
       even([3, 4, 6, 7, 8, 9], 102, 999, (n, good) => good.length >= 2)]),

    /* Lava world: contest-style challenges */
    LV('lava', 'Burnt pages II', 'More holes in the log. Start where only one digit can fit.', 'basalt',
      burnt3([6, 7, 8]), ['burnt', 1]),
    LV('lava', 'Mystery pile', 'Nobody counted this pile, but the carts left clues.', 'emberbrick',
      mystery(0), ['mystery', 0]),
    LV('lava', 'Three clues', 'Three trains, three leftovers, one pile. Let each test teach you something.', 'magma',
      mystery(1)),
    LV('lava', 'Same leftover', 'Every train leaves the same amount over. That’s a big clue.', 'obsidian',
      mystery(3), ['same', 0]),
    LV('lava', 'Share it again', 'Rebuild the pile from one sharing, then share it a new way.', 'wool_black',
      story('reshare', { d: [3, 9], q: [12, 40], max: 360 }), ['reshare', 0]),
    LV('lava', 'Burnt pages III', 'Four-digit piles with holes burned through. Work one digit at a time.', 'marble',
      burnt4([6, 8, 9])),
    LV('lava', 'Fix the log IV', 'Pip took on a four-digit pile and a long train. One slip is hiding.', 'glowblock',
      fix([11, 12, 13, 14, 15, 16, 21, 22, 24, 25], 41, 899, w => L4(w) && nz(w) && w.rounds.length > 1, SLIPS), ['slip', 0]),
    LV('lava', 'Hidden digits II', 'Bigger trains this time. Try a digit and let the leftover guide you.', 'wool_purple',
      hidden([7, 11, 12, 13], [3, 4])),
    LV('lava', 'Digit-sum mystery', 'Two trains and a digit sum. Only one pile fits them all.', 'lava',
      mystery(2)),
    LV('lava', 'The final run', 'The hardest puzzles in the mine, one after another. Finish it for the beacon.', 'beacon',
      [mystery(3), burnt4([8, 8, 8]), fix([11, 12, 13, 14, 15, 16, 21, 22, 24, 25], 41, 899, w => L4(w) && nz(w) && w.rounds.length > 1, SLIPS)])
  ];

  /* --------------------------------------------------------- 7. REGISTER */

  BQ.registerQuest({
    id: 'division',
    name: 'Mine Cart Division',
    skills: {
      'division.facts': 'Quick shares from times facts', 'division.estimate': 'Guessing about how much', 'division.start': 'Choosing where to start',
      'division.divide': 'Finding how many each', 'division.multiply': 'Multiplying back', 'division.subtract': 'Subtracting what was used',
      'division.bring': 'Bringing down', 'division.remainder': 'What a remainder means', 'division.inverse': 'Working backwards',
      'division.even': 'Which trains share evenly', 'division.hidden': 'Hidden digits', 'division.check': 'Finding slips',
      'division.missing': 'Burnt digits', 'division.mystery': 'Remainder clues', 'division.explain': 'Explaining why'
    },
    levels: LEVELS,
    /* index is 0, 1 or 2 within the level. earlier holds the puzzles already used in this run. */
    generate(level, index, rng, earlier) {
      const m = LEVELS[level - 1].make;
      return (Array.isArray(m) ? m[index] : m)(index, rng, earlier || []);
    },
    mount: (api, p) => ({ long: mountLong, burnt: mountBurnt, mystery: mountMystery, quick: mountQuick, story: mountStory, even: mountEven, digit: mountDigit, fix: mountFix })[p.kind](api, p),
    explain, check,
    _test: { workOut, page, crack, pilesThatFit, slip, hintsFor, promptFor, rookie, stepsFor }
  });
})();

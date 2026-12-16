/* QUEST TYPE: Mine Cart Division
   Long division as sharing a pile of ore among mine carts.

   1. MATHS      pure functions: working out, puzzle making, checking
   2. WORDS      prompts, feedback for each kind of slip, hints, Explain It
   3. SCENE      the pile and the carts
   4. BOARD      the slate the player writes on
   5. PLAY       one function per kind of problem: long, burnt, mystery
   6. REGISTER   the ten levels                                              */
(function () {
  const el = BQ.el, num = BQ.num;

  /* ------------------------------------------------------------ 1. MATHS */

  const PLACES = [['one', 'ones'], ['ten', 'tens'], ['hundred', 'hundreds'], ['thousand', 'thousands']];
  const units = (n, place) => num(n) + ' ' + PLACES[place][n === 1 ? 0 : 1];
  const digitsOf = n => String(n).split('').map(Number);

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
    for (let t = 0; t < 20000; t++) {
      const d = rng.pick(ds), q = rng.int(qLo, qHi), r = rng.int(0, d - 1), n = q * d + r;
      if (earlier.some(e => e.n === n || (e.d === d && e.q === q))) continue;
      const w = workOut(n, d);
      if (rule(w)) return w;
    }
    throw new Error('No pile fits');
  }
  const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
  const leaves = w => w.rounds.slice(0, -1).filter(x => x.r > 0).length;   // rounds that need breaking up
  const long = (w, extra) => Object.assign({ kind: 'long', n: w.n, d: w.d, q: w.q, r: w.r }, extra);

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

  /* Mystery piles: every number in the range that fits every clue. */
  const fits = (clue, n) => clue.by ? n % clue.by === clue.left : digitsOf(n).reduce((a, b) => a + b, 0) === clue.sum;
  const pilesThatFit = (lo, hi, clues) => range(lo, hi).filter(n => clues.every(c => fits(c, n)));

  function makeMystery(rng, index) {
    const lo = [20, 50, 100][index], hi = [99, 150, 300][index];
    for (let t = 0; t < 20000; t++) {
      const n = rng.int(lo, hi);
      let clues;
      if (index === 0) {                                    // every pile here is one short of sharing evenly
        const by = rng.shuffle([4, 5, 6, 7, 8, 9]).slice(0, 2).sort((a, b) => a - b);
        clues = by.map(b => ({ by: b, left: b - 1 }));
      } else {
        const by = rng.shuffle(index === 1 ? [3, 4, 5, 6, 7, 8] : [6, 7, 8, 9, 10, 11]).slice(0, index === 1 ? 3 : 2).sort((a, b) => a - b);
        clues = by.map(b => ({ by: b, left: n % b }));
        if (index === 2) clues.push({ sum: digitsOf(n).reduce((a, b) => a + b, 0) });
      }
      if (clues.some(c => c.left === 0) || (index === 0 && n % (clues[0].by + clues[1].by) === 0)) continue;
      if (!clues.every(c => fits(c, n)) || pilesThatFit(lo, hi, clues).length !== 1) continue;
      if (clues.some((c, i) => pilesThatFit(lo, hi, clues.filter((_, j) => j !== i)).length === 1)) continue;  // every clue is needed
      return { kind: 'mystery', n, lo, hi, clues };
    }
    throw new Error('No mystery fits');
  }

  const JOBS = ['full', 'boxes', 'more'];
  const jobAnswer = p => p.job === 'boxes' ? p.q + 1 : p.job === 'full' ? p.q : p.d - p.r;

  const makers = [
    (i, rng, e) => long(i < 2 ? findPile(rng, e, [2, 3, 4], 11, 43, w => w.n < 100 && w.r === 0 && !leaves(w) && w.q % 10 > 0)
                              : findPile(rng, e, [2, 3, 4], 111, 433, w => w.n < 1000 && w.r === 0 && !leaves(w) && !String(w.q).includes('0'))),
    (i, rng, e) => long(findPile(rng, e, i === 0 ? [2, 3] : [3, 4, 5, 6, 7], 12, 49, w => w.n < 100 && w.r === 0 && leaves(w) === 1 && w.start === 0 && w.q % 10 > 1 && w.D[1] > 0)),
    (i, rng, e) => long(findPile(rng, e, i === 0 ? [3, 4] : [4, 5, 6, 7, 8], 11, 33, w => w.n < 100 && w.r > 0 && w.start === 0 && w.q % 10 > 0 && (i === 0 || leaves(w) === 1))),
    (i, rng, e) => long(findPile(rng, e, i < 2 ? [3, 4] : [4, 5, 6, 7, 8], i === 1 ? 211 : 111, 333, w => w.n < 1000 && w.start === 0 && leaves(w) === 2 && !String(w.q).includes('0') && (w.r === 0) === (i < 2))),
    (i, rng, e) => long(findPile(rng, e, i === 0 ? [4, 5, 6] : [6, 7, 8, 9], 13, 98, w => w.n > 99 && w.n < 1000 && w.start === 1 && leaves(w) === 1 && w.q % 10 > 0 && w.r > 0)),
    (i, rng, e) => long(findPile(rng, e, range(3, 9), i === 2 ? 1000 : 101, i === 2 ? 3000 : 909, w => {
      const s = String(w.q), gap = s.slice(1, -1).includes('0'), end = s.endsWith('0');
      if (w.rounds.some(x => !x.q && !x.p)) return false;                      // a zero spot should still have pieces waiting
      if (i === 0) return w.n < 1000 && gap && !end && w.start === 0;
      if (i === 1) return w.n > 999 && end && !gap && w.r > 0 && w.start === 1 && w.q < 1000;
      return w.n < 10000 && w.start === 0 && gap && !end && w.r > 0 && s.split('0').length === 2;
    })),
    (i, rng, e) => long(findPile(rng, e, [6, 7, 8, 9], 120, 999, w => w.n > 999 && w.n < 10000 && w.start === 1 && w.r > 1 && w.d - w.r > 1 && w.d !== 2 * w.r && !String(w.q).includes('0')), { job: JOBS[i] }),
    (i, rng, e) => long(findPile(rng, e, i === 0 ? [11, 12, 20] : i === 1 ? [12, 15, 21, 25] : [13, 14, 16, 18, 22, 24], 11, 79, w => w.n > 199 && w.n < 1000 && w.start === 1 && w.q % 10 > 0 && w.rounds[0].q > 1 && leaves(w) === 1 && (i === 0 || w.r > 0))),
    (i, rng, e) => {
      for (;;) {
        const w = findPile(rng, e, [4, 6, 7, 8, 9], i === 0 ? 12 : 23, 98, x => x.n > 99 && x.n < 1000 && x.start === 1 && x.q % 10 > 1 && x.rounds[0].m > 9 && x.rounds[1].m > 9 && (x.r > 0 || i === 0));
        const burnt = burn(rng, w, [4, 6, 8][i]);
        if (burnt) return { kind: 'burnt', n: w.n, d: w.d, q: w.q, r: w.r, burnt };
      }
    },
    (i, rng) => makeMystery(rng, i)
  ];

  /* Used by the tests: returns a list of everything wrong with a problem. */
  function check(p) {
    const bad = [];
    if (p.kind === 'mystery') {
      const all = pilesThatFit(p.lo, p.hi, p.clues);
      if (all.length !== 1 || all[0] !== p.n) bad.push('mystery has ' + all.length + ' answers');
      return bad;
    }
    const w = workOut(p.n, p.d);
    if (p.q * p.d + p.r !== p.n) bad.push('q x d + r is not n');
    if (p.r < 0 || p.r >= p.d) bad.push('remainder is not smaller than the divisor');
    if (+w.rounds.map(x => x.q).join('') !== p.q) bad.push('rounds do not spell the quotient');
    if (w.rounds[w.rounds.length - 1].r !== p.r) bad.push('last round leaves the wrong remainder');
    if (w.rounds.some(x => x.q > 9 || x.q < 0)) bad.push('a quotient digit is not one digit');
    if (p.kind === 'burnt') {
      /* Brute force: no other division of the same shape matches the digits you can see. */
      const me = page(p.n, p.d), hole = new Set(p.burnt);
      const shape = pg => pg.cells.map(c => c.row + '.' + c.col).join();
      const mine = shape(me); let found = 0;
      for (let d = 1; d < 10; d++) for (let n = 100; n < 1000; n++) {
        if (n < d) continue;
        const pg = page(n, d);
        if (pg.cells.length === me.cells.length && shape(pg) === mine && pg.cells.every((c, i) => hole.has(i) || c.val === me.cells[i].val)) found++;
      }
      if (found !== 1) bad.push('burnt page has ' + found + ' answers');
      if (!crack(me, hole)) bad.push('burnt page cannot be worked out step by step');
    }
    return bad;
  }

  /* ------------------------------------------------------------ 2. WORDS */

  const ACTIONS = [['divide', '÷', 'Divide'], ['multiply', '×', 'Multiply'], ['subtract', '−', 'Subtract'], ['bring', '', 'Bring down']];

  function promptFor(s, w) {
    const { d } = w, x = s.round, many = PLACES[x.place][1];
    switch (s.type) {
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

  /* "Explain It": pick the reason that makes the step work. */
  function explain(level, p, rng) {
    if (p.kind === 'mystery') {
      const [a, b] = p.clues.map(c => c.by);
      return { ask: `Sharing by ${a} left ${a - 1}. Sharing by ${b} left ${b - 1}. What's the clever shortcut?`, options: [
        { right: true, text: `One more ore would share evenly both ways. So the pile plus 1 is a multiple of ${a} and of ${b}.`, why: 'Each clue was exactly one short. Spotting that turns two clues into one.' },
        { text: `${a} + ${b} = ${a + b}, so the pile is a multiple of ${a + b}.`, why: `Test it: ${p.n} isn't a multiple of ${a + b}.` },
        { text: 'The bigger the leftover, the bigger the pile.', why: `A small pile can leave a lot: ${b - 1} ore shared by ${b} leaves ${b - 1} too.` }] };
    }
    const w = workOut(p.n, p.d), { n, d, q, r } = p, a = w.rounds[0], b = w.rounds[1];
    if (p.kind === 'burnt') return { ask: `Say ${a.q} is on top and ${a.m} is written under the pile, but the number of carts is burnt. What tells you it's ${d}?`, options: [
      { right: true, text: `${a.q} times the number of carts has to make ${a.m}.`, why: 'Yes. The number underneath is always top digit × carts, so you can run it backwards.' },
      { text: `${a.m} take away ${a.q} gives the number of carts.`, why: `${a.m} − ${a.q} is ${a.m - a.q}, and that isn't ${d}. Think about where ${a.m} came from.` },
      { text: 'You can only guess and hope.', why: `No guessing needed. ${a.m} was made by multiplying two numbers, and you can see one of them.` }] };
    const proof = q * d + r === n && r ? `${num(q)} × ${d} = ${num(q * d)}, and ${r} more makes ${num(n)}.` : `${num(q)} × ${d} = ${num(n)}.`;
    const left = w.rounds.find((x, i) => x.r > 0 && i < w.rounds.length - 1), after = left && w.rounds[w.rounds.indexOf(left) + 1];
    const topic = ['check', 'regroup', 'small', 'worth', 'start', 'zero', 'boxes', 'guess'][level - 1];
    switch (topic) {
      case 'check': return { ask: `You got ${num(n)} ÷ ${d} = ${num(q)}. How can you prove it's right?`, options: [
        { right: true, text: `Put all the carts back together: ${proof}`, why: 'Multiplying undoes sharing, so it brings back the whole pile.' },
        { text: `Add the numbers: ${num(q)} + ${d} = ${num(q + d)}.`, why: `That gives ${num(q + d)}, but the pile had ${num(n)}. Adding doesn't undo sharing.` },
        { text: `${num(q)} is smaller than ${num(n)}, so it must be right.`, why: 'Lots of wrong answers are smaller too. Find a test only the right answer can pass.' }] };
      case 'regroup': return { ask: `${units(left.r, left.place)} ${left.r === 1 ? 'was' : 'were'} left over, and next you shared ${num(after.p)} ${PLACES[after.place][1]}. Where did ${num(after.p)} come from?`, options: [
        { right: true, text: `${units(left.r, left.place)} = ${num(left.r * 10)} ${PLACES[after.place][1]}, and ${units(w.D[after.col], after.place)} more ${w.D[after.col] === 1 ? 'was' : 'were'} waiting.`, why: 'Nothing disappears. Big pieces just break into smaller ones.' },
        { text: `${left.r} + ${w.D[after.col]}, because you add the digits.`, why: `${left.r} + ${w.D[after.col]} is only ${left.r + w.D[after.col]}. The ${left.r} is worth more than it looks.` },
        { text: `${num(after.p)} is the next number in the ${d} times table.`, why: 'That number came from the pile, before you looked at any times table.' }] };
      case 'small': return { ask: `You stopped with ${r} ore left and ${d} carts. How do you know you're really finished?`, options: [
        { right: true, text: `${r} is less than ${d}, so there isn't one more for every cart.`, why: 'That is the rule for remainders: always smaller than the number of carts.' },
        { text: 'There are always leftovers when you divide.', why: 'Some piles share perfectly, like the ones in level 1.' },
        { text: `${r} is a small number.`, why: `Small isn't enough. If there were only 2 carts, ${r === 1 ? 'could 1 be left? What about 3' : `would you stop with ${r} left`}?` }] };
      case 'worth': return { ask: `In ${num(n)} ÷ ${d} = ${num(q)}, what is the first ${a.q} on top really worth?`, options: [
        { right: true, text: `${units(a.q, a.place)}: ${num(a.q * 10 ** a.place)} ore in every cart.`, why: 'You were sharing crates of a hundred, so that digit counts hundreds.' },
        { text: `${a.q} ore in every cart.`, why: `${a.q} whole crates went into each cart, and one crate holds 100 ore.` },
        { text: `${a.q} carts.`, why: `There are ${d} carts. The top number tells what each cart gets.` }] };
      case 'start': return { ask: `Why did you start with ${units(a.p, a.place)} and not with ${units(w.D[0], w.D.length - 1)}?`, options: [
        { right: true, text: `${units(w.D[0], w.D.length - 1)} can't give ${d} carts one each, so you trade for ${PLACES[a.place][1]}.`, why: 'Trading early is the same move as bringing down. You just do it sooner.' },
        { text: 'You always start with two digits.', why: 'Not always. In level 4 one digit was enough. It depends on the number of carts.' },
        { text: `${a.p} is closer to ${num(n)}.`, why: `Both piles hold the same ore. Ask what ${d} carts need.` }] };
      case 'zero': {
        const z = w.rounds.find(x => x.q === 0);
        return { ask: `${num(n)} ÷ ${d} = ${num(q)}${r ? ' R ' + r : ''}. Why does the answer need its 0?`, options: [
          { right: true, text: `${units(z.p, z.place)} couldn't be shared by ${d} carts. The 0 says "no ${PLACES[z.place][1]}" and holds the place.`, why: 'Leave it out and every digit to its left slides into the wrong place.' },
          { text: `It doesn't. ${num(+String(q).replace('0', ''))} means the same thing.`, why: `Check: ${num(+String(q).replace('0', ''))} × ${d} = ${num(+String(q).replace('0', '') * d)}. That pile is much too small.` },
          { text: `Because ${num(n)} has lots of digits.`, why: 'Plenty of long numbers divide with no 0 at all. Look at what happened in that step.' }] };
      }
      case 'boxes': return { ask: `${num(q)} boxes were full and ${r} ore were left. Why is the answer ${num(q + 1)} boxes?`, options: [
        { right: true, text: `The last ${r} ore still need a box, even if it isn't full.`, why: 'The question asked for no ore left behind, so the remainder costs one more box.' },
        { text: 'You always add 1 when there is a remainder.', why: 'Not always. If the job asked for full boxes only, you would not add 1.' },
        { text: `${r} rounds up because it's close to ${d}.`, why: 'Even 1 leftover ore would need a box here. Closeness has nothing to do with it.' }] };
      default: return { ask: `You needed to know how many ${d}s fit in ${num(a.p)}. What's a smart way to begin?`, options: [
        { right: true, text: `Try ${a.q}: ${a.q} × ${d} = ${num(a.m)} fits, and one more ${d} makes ${num(a.m + d)}, which is too many.`, why: 'Guess, test, adjust. That is how people divide by big numbers.' },
        { text: `Subtract: ${num(a.p)} − ${d} = ${num(a.p - d)}, so it's ${num(a.p - d)}.`, why: `That takes away one group of ${d}. How many groups can you take away?` },
        { text: `Use just the first digit of ${d} and forget the rest.`, why: 'That can help you guess, but you still have to test the guess with the whole number.' }] };
    }
  }

  /* ------------------------------------------------------------ 3. SCENE */

  const CART = ['kkkkkkkkkkkkkkkk', 'kiiiiiiiiiiiiiik', '.kccccccccccccd.', '.kcCCcccccCCcdk.', '.kccccccccccccd.'.replace(/d\.$/, 'dk'), '..kccccccccccdk.', '..kkkkkkkkkkkkk.', '...kkk....kkk...', '...kwk....kwk...', '...kkk....kkk...'];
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
    return el('div', { class: 'sizes' }, range(0, nd - 1).reverse().map(pl => {
      const a = pieceArt(pl, ore); a.style.width = a.width * 2 + 'px'; a.style.imageRendering = 'pixelated';
      return el('div', {}, el('span', { class: 'sizes-art' }, a), el('span', {}, el('b', {}, ['Ore', 'Bar', 'Crate', 'Vault'][pl]), el('br', {}), pl ? `1 ${PLACES[pl][0]} = 10 ${PLACES[pl - 1][1]}` : '1 one'));
    }));
  }

  function Scene(host, biome, d, opts) {
    const ore = BQ.biome(biome).ore, calm = BQ.calm();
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
      for (const m of [3, 2, 1]) if (d * 17 * m <= W * .5 && 10 * m <= H * .34) { cm = m; break; }
      while (Math.ceil(d / rows) * 17 * cm > W * .5) rows++;
      const per = Math.ceil(d / rows);
      for (let i = 0; i < d; i++) {
        const row = Math.floor(i / per), k = i % per, y = drop.ground + 1 - row * 15 * cm;
        carts.push({ x: W - 4 - (per - k) * 17 * cm, y: y - CART.length * cm, row });
      }
    }
    const cartsLeft = () => Math.min(...carts.map(c => c.x));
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
      if (opts && opts.covered) {                                            // the uncounted pile, under crates
        const s = Math.max(8, Math.floor(H * .2)), x0 = 14;
        [[0, 0], [1, 0], [2, 0], [3, 0], [.5, 1], [1.5, 1], [2.5, 1]].forEach(([x, y]) => g.drawImage(BQ.blocks.texture('plank', 'side'), x0 + x * s, drop.ground - (y + 1) * s, s - 1, s - 1));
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
      /* Leftover pieces break into ten smaller ones and join the next digit. */
      breakUp() {
        const next = later.shift() || [], place = main.length ? main[0].place - 1 : next.length ? next[0].place : 0;
        main = main.flatMap(p => Array.from({ length: 10 }, () => piece(place, p))).concat(next);
        BQ.sound.play('split'); if (drop) arrange(); say();
      },
      mark(n) { main.forEach((p, i) => { p.marked = i >= main.length - n; }); },
      load(each) {
        const go = main.filter(p => p.marked); main = main.filter(p => !p.marked);
        if (go.length) BQ.sound.play('load');
        go.forEach((p, i) => {
          flying.push(p); p.hop = 22; const c = carts[i % d] || { x: 0, y: 0 };
          send(p, c.x + 6 * cm, c.y - 2, 1, false, Math.min(i * 14, 420), () => flying.splice(flying.indexOf(p), 1));
        });
        if (go.length) setTimeout(() => { loads++; }, calm ? 0 : 420);
        cartSign.textContent = 'Each cart: ' + num(each);
        setTimeout(() => { if (alive && drop) arrange(); }, calm ? 0 : 500); say();
      },
      fill() { loads = 2; },
      leave() { gone = performance.now(); BQ.sound.play('roll'); },
      destroy() { alive = false; clearTimeout(timer); watch.disconnect(); }
    };
  }

  /* ------------------------------------------------------------ 4. BOARD */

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

  /* ------------------------------------------------------------- 5. PLAY */

  function mountLong(api, p) {
    const w = workOut(p.n, p.d), dw = String(p.d).length, nd = w.D.length;
    const scene = Scene(api.scene, api.biome, p.d), board = Board(api.board, 2 + 2 * w.rounds.length, dw + nd, dw, nd);
    const steps = [];
    if (w.start > 0) steps.push({ type: 'start', k: 0, round: w.rounds[0] });
    w.rounds.forEach((round, k) => {
      steps.push({ type: 'divide', k, round });
      if (round.q > 0) steps.push({ type: 'multiply', k, round }, { type: 'subtract', k, round });
      if (k < w.rounds.length - 1) steps.push({ type: 'bring', k, round });
    });
    const lastStep = steps[steps.length - 1];

    board.number(1, dw - 1, p.d, 'divisor');
    const pileDigits = w.D.map((v, i) => board.put(1, dw + i, 1, el('button', { class: 'digit pile-digit', type: 'button', disabled: true, onclick: () => tapDigit(i) }, String(v))));
    scene.begin(w.D);
    api.aside(sizes(nd, api.biome));

    let at = 0, typed = '', tries = 0, box = null, each = 0, over = false;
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
      const s = cur(), x = s.round, col = dw + x.col;
      tries = 0;
      pileDigits.forEach((b, i) => {
        b.disabled = s.type !== 'bring';
        b.classList.toggle('pick', s.type === 'bring');
        b.classList.toggle('shared', s.type !== 'start' && i < (s.type === 'divide' && s.k === 0 ? 0 : x.col + (s.type === 'divide' ? 0 : 1)));
      });
      api.step({ title: 'Step ' + (s.k + 1), actions: ACTIONS, active: s.type === 'start' ? -1 : ACTIONS.findIndex(a => a[0] === s.type), prompt: promptFor(s, w) });
      if (s.type === 'start') {
        api.keypad.listen(null);
        const opts = w.D.map((_, i) => ({ n: +w.D.slice(0, i + 1).join(''), place: nd - 1 - i, i }));
        api.choices(opts.map(o => ({ text: units(o.n, o.place), pick: () => startWith(o) })));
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
    function startWith(o) {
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
    function right(shown) {
      const s = cur(), x = s.round, col = dw + x.col;
      if (!shown) api.right('division.' + s.type, tries === 0);
      closeBox();
      if (s.type === 'start') for (let i = 0; i < w.start; i++) scene.breakUp();
      if (s.type === 'divide') {
        board.digit(0, col, x.q, 'top pop');
        if (x.q === 0) {                                                      // nothing to load: write the 0 rows and move on
          board.minus(2 + 2 * s.k, col - size(x)); board.number(2 + 2 * s.k, col, 0, 'used'); board.tag(2 + 2 * s.k, s.k + 1);
          board.line(3 + 2 * s.k, col - size(x) + 1, size(x)); board.number(3 + 2 * s.k, col, x.r, 'left');
        }
      }
      if (s.type === 'multiply') { board.minus(2 + 2 * s.k, col - String(x.m).length); board.number(2 + 2 * s.k, col, x.m, 'used pop'); scene.mark(x.m); }
      if (s.type === 'subtract') {
        board.line(3 + 2 * s.k, col - size(x) + 1, size(x)); board.number(3 + 2 * s.k, col, x.r, 'left pop');
        each += x.q * 10 ** x.place; scene.load(each);
      }
      if (s.type === 'bring') { board.digit(3 + 2 * s.k, col + 1, w.D[x.col + 1], 'down fall'); scene.breakUp(); }
      at++;
      if (at < steps.length) return open();
      finish();
    }
    function finish() {
      pileDigits.forEach(b => { b.disabled = true; b.classList.remove('pick'); b.classList.add('shared'); });
      const sum = `${num(p.n)} ÷ ${p.d} = ${num(p.q)}${p.r ? ' R ' + p.r : ''}`;
      if (p.job) return askJob(sum);
      over = true; api.keypad.listen(null); scene.leave();
      api.solved({ sum, note: p.r ? `${num(p.q)} in every cart, ${p.r} left on the ground.` : `${num(p.q)} in every cart, nothing left over.` });
    }

    /* Level 7: what does the remainder mean for this job? */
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
      hints: () => over ? null : job ? job.hints() : hintsFor(cur(), w, cur() === lastStep, () => right(true)),
      answerNow: () => job ? jobAnswer(p) : cur(),                            // for the automatic play test
      destroy() { scene.destroy(); board.destroy(); }
    };
    api.ready(controller); open();
    return controller;
  }

  const RULE_WORDS = {
    times: (v, r) => `Step ${r.k + 1}: the top digit times the number of carts makes the number written under the pile.`,
    minus: (v, r) => `Step ${r.k + 1}: the pile take away the number under it makes what's left.`,
    small: (v, r) => `Step ${r.k + 1}: what's left is always smaller than the number of carts.`,
    down: (v, r) => `Step ${r.k + 1}: the digit that came down is a copy of a digit in the big number.`
  };

  function mountBurnt(api, p) {
    const pg = page(p.n, p.d), w = pg.w, burnt = new Set(p.burnt);
    const scene = Scene(api.scene, api.biome, p.d), board = Board(api.board, pg.rows, pg.cols, pg.dw, w.D.length);
    scene.signs('', ''); scene.fill();
    const got = new Map(), seen = new Set(); let sel = null, tries = 0, over = false;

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
        const only = blanks().length === 1, about = RULE_WORDS[s.rule.type](null, s.rule);
        const show = v => s.rule.parts.map(part => part.map(i => burnt.has(i) && !(got.has(i)) && !(v && i === s.cell) ? '□' : pg.cells[i].val).join(''));
        const line = v => { const [a, b, c] = show(v); return s.rule.type === 'times' ? `${a} × ${b} = ${c}` : s.rule.type === 'minus' ? `${a} − ${b} = ${c}` : s.rule.type === 'small' ? `${a} is less than ${b}` : `${a} matches ${b}`; };
        return { key: 'cell' + s.cell + got.size, skill: 'division.missing',
          nudge: `Work on step ${s.rule.k + 1}. One of its rows is nearly complete.`, bigger: about + ` Here that says ${line(false)}.`,
          show: only ? { text: `${line(false)}. Try digits in the last square until that's true.` }
                     : { text: `${line(true)} is the only way that works, so that digit is ${pg.cells[s.cell].val}.`, fill: () => { write(s.cell, pg.cells[s.cell].val); seen.add(s.cell); choose(blanks()[0] ?? null); api.hints.sync(); } } };
      },
      answerNow: () => ({ type: 'burnt', cells: p.burnt.map(i => [i, pg.cells[i].val]), nodes }),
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
    const words = c => c.by ? `Shared by ${c.by} carts, ${c.left} ${c.left === 1 ? 'is' : 'are'} left over.` : `Its digits add up to ${c.sum}.`;
    const result = (c, n) => c.by ? `${n} shared by ${c.by} leaves ${n % c.by}` : `${digitsOf(n).join(' + ')} = ${digitsOf(n).reduce((a, b) => a + b, 0)}`;
    const rows = p.clues.map(c => el('li', {}, el('b', {}, words(c)), el('span', { class: 'clue-test' }, '')));
    const tried = el('p', { class: 'tried' }, 'Numbers you test show up here.');
    api.board.replaceChildren(el('div', { class: 'clues' }, el('h3', {}, 'Clues'), el('ul', {}, rows), tried));
    const past = [];
    const list = range(p.lo, p.hi).filter(n => fits(big, n));
    const controller = {
      hints: () => over ? null : { key: 'mystery', skill: 'division.mystery',
        nudge: `Start with just one clue. Which one knocks out the most numbers?`,
        bigger: `Sharing by ${big.by} leaves ${big.left}. Find the first number from ${p.lo} up that does that, then keep adding ${big.by}.`,
        show: { text: el('div', {}, `These are all the piles that fit "${words(big)}"`, jumps(list), 'Now test them against the other clues.') } },
      answerNow: () => p.n,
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

  /* --------------------------------------------------------- 6. REGISTER */

  const L = (title, idea, biome, each, chest, explainAt) => ({ title, idea, biome, problems: 3, each, chest, explainAt });
  BQ.registerQuest({
    id: 'division',
    name: 'Mine Cart Division',
    skills: {
      'division.start': 'Choosing where to start', 'division.divide': 'Finding how many each', 'division.multiply': 'Multiplying back',
      'division.subtract': 'Subtracting what was used', 'division.bring': 'Bringing down', 'division.remainder': 'What a remainder means',
      'division.missing': 'Missing digits', 'division.mystery': 'Remainder clues'
    },
    levels: [
      L('First load', 'Share each pile so every cart gets the same. Start with the biggest pieces.', 'plains', { dirt: 4 }, { stone: 4 }, 1),
      L('Break a ten', 'Some tens won’t share evenly. Break them into ones and keep going.', 'plains', { dirt: 4, stone: 1 }, { stone: 6 }, 1),
      L('Leftover ore', 'Sometimes a little ore can’t be shared. That leftover is called the remainder.', 'forest', { stone: 4 }, { iron: 2 }, 1),
      L('Crates of a hundred', 'The same moves work on bigger piles. There’s just one more place.', 'forest', { stone: 4, dirt: 2 }, { iron: 3 }, 1),
      L('Too few crates', 'Not enough hundreds to go around? Trade them for tens right at the start.', 'desert', { stone: 3, iron: 1 }, { iron: 3 }, 1),
      L('The empty spot', 'Once in a while every cart gets zero of something. That zero has a job to do.', 'desert', { iron: 2, dirt: 3 }, { gold: 2 }, 1),
      L('What leftovers mean', 'A remainder can mean different things. Divide first, then read the new job.', 'cave', { iron: 2, stone: 3 }, { gold: 3 }, 1),
      L('The long train', 'More than ten carts! Make a smart guess, test it, and fix it.', 'cave', { iron: 2, gold: 1 }, { gold: 3 }, 1),
      L('Burnt pages', 'Lava burned holes in the work log. The digits that are left can tell you the rest.', 'lava', { gold: 2, iron: 2 }, { diamond: 2 }, 1),
      L('Mystery pile', 'Nobody counted this pile, but the carts left clues.', 'lava', { gold: 2, diamond: 1 }, { diamond: 4 }, 0)
    ],
    /* index is 0, 1 or 2 within the level. earlier holds the problems already used in this run. */
    generate: (level, index, rng, earlier) => makers[level - 1](index, rng, earlier || []),
    mount: (api, p) => (p.kind === 'burnt' ? mountBurnt : p.kind === 'mystery' ? mountMystery : mountLong)(api, p),
    explain, check,
    _test: { workOut, page, crack, pilesThatFit, slip, hintsFor, promptFor }
  });
})();

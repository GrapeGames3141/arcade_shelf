/* Shared helpers. Everything in the game hangs off one global, BQ.
   Plain scripts (not ES modules) are used on purpose: browsers refuse to load
   modules from a file opened straight off the disk. */
window.BQ = { screens: {} };

/* Seeded random numbers, so a seed always makes the same puzzle. */
BQ.rng = function (seed) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.int = (lo, hi) => lo + Math.floor(next() * (hi - lo + 1));
  next.pick = list => list[Math.floor(next() * list.length)];
  next.shuffle = list => {
    const out = list.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(next() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  };
  return next;
};
BQ.newSeed = () => (Math.random() * 4294967296) >>> 0;

/* Small element builder: BQ.el('button', {class: 'key', onclick: fn}, 'Go') */
BQ.el = function (tag, attrs, ...kids) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else if (k === 'style' && typeof v === 'object') {
      for (const [p, val] of Object.entries(v)) node.style.setProperty(p, val);
    } else node.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) if (kid !== null && kid !== undefined && kid !== false) node.append(kid);
  return node;
};

/* "one ten" / "3 tens", "1 block" / "4 blocks" */
BQ.count = (n, one, many) => n + ' ' + (n === 1 ? one : many || one + 's');

/* 1234 -> "1,234" */
BQ.num = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

/* People who turn motion off in iPad settings get a still game. */
BQ.calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

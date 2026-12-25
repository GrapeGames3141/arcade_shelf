// Picks the next square to tap: nearest thing to fetch by a route that keeps clear of him, or a hiding place.
window.nextTap = () => {
  const g = PW.g, C = PW.core; if (PW.mode === 'riddle') return 'riddle'; if (PW.mode === 'end') return 'end'; if (PW.mode !== 'play' || g.phase !== 'play' || g.hero.moving) return null;
  const h = g.hero, m = C.near(g.man), see = {}; for (const s of C.sight(g)) see[s] = 1;
  const danger = (x, y) => { const q = Math.abs(m.x - x) + Math.abs(m.y - y); let d = see[[x, y]] ? 40 : 0; if (q <= 3) d += (4 - q) * 14; if (g.cat) { const c = C.near(g.cat), k = Math.max(Math.abs(c.x - x), Math.abs(c.y - y)); if (k <= 1) d += 5; if (g.cat.mode === 'awake' && k <= 3) d += 30; } if (C.at(g, x, y) === ',') d += 4; return d; };
  let T = g.items.filter(i => !i.got).map(i => [i.x, i.y]); if (!g.scarf) T.push([g.snowman.x, g.snowman.y]); if (!g.robin.done) T.push([g.robin.x, g.robin.y]); if (C.ready(g)) T = [[0, 0]];
  const go = isT => C.route(g, h.x, h.y, isT, (x, y) => isT(x, y) ? 1 + danger(x, y) : C.solidHero(g, x, y) && !(C.at(g, x, y) === 'L' && g.hasKey) ? Infinity : 1 + danger(x, y));
  let p = go((x, y) => T.some(t => t[0] === x && t[1] === y)); const chased = g.man.mode === 'chase' || (g.cat && g.cat.mode === 'awake');
  if (chased || (p && p[0] && danger(...p[0]) > 20)) { if (C.heroHidden(g)) return null; p = go((x, y) => C.isHide(g, x, y) || C.at(g, x, y) === 'G') || p; }
  return p && p.length ? p[0] : null;
};

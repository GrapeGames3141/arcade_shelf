// ---------- autopilot: plays whole games for the headless tests and for balancing the frames ----------
// BOT.err adds a wandering aiming error (metres) and BOT.lag a reaction delay, so the numbers resemble a person rather than a machine.
const BOT = { on: false, err: 0.35, lag: 0.12, _q: [] };
function botInput(out) {
  const b = BALL; out.steer = 0; out.thr = 0; out.hop = false;
  if (G.phase === 'intro' || G.phase === 'result') { out.hop = G.pt > (G.phase === 'intro' ? 0.5 : 1.15); return out; }
  if (G.phase === 'aim') { const want = 0.42; out.steer = clamp((want - G.aimX) * 3, -1, 1); if (G.pt > 0.4 && Math.abs(want - G.aimX) < 0.12) out.hop = true; return out; }
  if (G.phase !== 'roll' || b.gutter || b.inPit || b.done) return out;
  const li = laneOf(b.x), cx = li * PITCH, lx = b.x - cx;
  const ups = G.pins.filter(p => p.st === 'up' && p.s - b.s > 0.3);
  let steer = 0, thr = 1, hop = false;
  if (!ups.length) steer = clamp(-lx * 0.8 - b.vx * 0.3, -1, 1);
  else {
    ups.sort((a, c) => a.s - c.s); const lead = ups[0], tl = lead.hop ? lead.hop.lane1 : lead.lane;
    const grp = ups.filter(p => p.s - lead.s < 3.5 && (p.hop ? p.hop.lane1 : p.lane) === tl);
    const ds = lead.s - b.s, tti = ds / Math.max(2, b.vs - lead.vs);
    if (tl !== li && !b.air) {
      // get to the edge with a modest sideways speed and hop across
      const dir = Math.sign(tl - li), edge = cx + dir * HALF, gap = dir * (edge - b.x);
      steer = dir * clamp((3.2 - dir * b.vx) * 0.6, 0.5, 1);
      if (gap < 1.0 && gap > 0.05 && dir * b.vx > 1.6 && hopLanding(dir)[1]) hop = true;
      thr = ds < 14 ? -0.6 : 0.2;   // slow down rather than run past them
    } else if (tl === li) {
      // go for the nearest pin and whoever is right beside it (the pack parts around the ball, so chasing its middle hits nobody)
      const near = grp.filter(p => Math.abs(p.x - lead.x) < 1.25 && p.s - lead.s < 2.6);
      let tx = 0, tv = 0; for (const p of near) { tx += p.x; tv += p.vx; } tx /= near.length; tv /= near.length;
      tx = clamp(tx + tv * Math.min(tti, 0.5), cx - HALF + 0.5, cx + HALF - 0.5) + Math.sin(G.t * 1.9 + G.fi) * BOT.err;
      steer = clamp((tx - (b.x + b.vx * 0.3)) * 1.5, -1, 1);
      if (Math.abs(lx) > HALF - 0.8 && Math.sign(lx) === Math.sign(b.vx) && Math.sign(steer) === Math.sign(lx)) steer = -Math.sign(lx) * 0.6;
      thr = tti > 1.3 ? 1 : 0.2;
    }
  }
  // barriers: hop the hard ones
  if (!b.air) for (const o of G.props) if (o.hard && o.standing) { const d = o.s - b.s; if (d > 0 && Math.abs(o.x - b.x) < o.hw + 0.3 && (b.s + b.vs * HOP_T >= o.s + 3.1 || d < b.vs * 0.2)) { hop = true; steer *= 0.3; } }   // time the hop to come down on the huddle behind it
  // house balls coming back: step aside early, hop late
  for (const h of G.hballs) { const d = h.s - b.s; if (h.vs < 0 && d > 0 && d < 24 && Math.abs(h.x - b.x) < 0.95) { const sd = (b.x - h.x) >= 0 ? 1 : -1, room = sd > 0 ? cx + HALF - b.x : b.x - (cx - HALF); steer = (room > 1.3 ? sd : -sd); if (d < (b.vs - h.vs) * 0.3 && !b.air) hop = true; } }
  // a short reaction delay
  BOT._q.push([G.t, steer, thr, hop]); while (BOT._q.length > 1 && G.t - BOT._q[1][0] >= BOT.lag) BOT._q.shift();
  const q = BOT._q[0]; out.steer = q[1]; out.thr = q[2]; out.hop = hop || q[3]; if (q[3]) q[3] = false;
  return out;
}

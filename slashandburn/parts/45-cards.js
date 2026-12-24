// Upgrade cards. Each one changes how you play; a few cost you something.
const CARDS = {
  reach: { n: 'Long Handle', g: 'blade', max: 2, w: 10, d: ['The scythe reaches 22% further.', 'Another 22% of reach. Neighbors will talk.'], f: (M, r) => { M.reach *= 1 + .22 * r; } },
  edge: { n: 'Whetstone', g: 'blade', max: 2, w: 10, d: ['Scythe hits do 35% more damage.', 'Another 35%. You could shave with it.'], f: (M, r) => { M.cut *= 1 + .35 * r; } },
  whirl: { n: 'Full Circle', g: 'blade', max: 1, w: 8, d: ['Every third swing goes all the way around you.'], f: (M) => { M.whirl = 1; M.swing *= 1.08; } },
  blade: { n: 'Burning Blade', g: 'blade', max: 1, w: 9, d: ['Swing the scythe through fire and it stays lit for six seconds. It hits 50% harder and sets fire to all it cuts.'], f: (M) => { M.blade = 1; } },
  harvest: { n: 'Good Harvest', g: 'blade', max: 2, w: 8, d: ['Every plant you cut down gives back 3 health.', 'Every plant you cut down gives back 5 health.'], f: (M, r) => { M.harvest = r > 1 ? 5 : 3; } },
  napalm: { n: 'Napalm', g: 'fire', max: 1, w: 9, d: ['Your flames stick. They burn on bare road, on ash, anywhere they land.'], f: (M) => { M.napalm = 1; M.burnT *= .75; } },
  press: { n: 'Pressure Valve', g: 'fire', max: 2, w: 9, d: ['Flames fly 35% further and shove plants back.', 'Another 35%, and a harder shove.'], f: (M, r) => { M.flameR *= 1 + .35 * r; M.push = r * 1.6; } },
  tank: { n: 'Second Tank', g: 'fire', max: 2, w: 9, d: ['Carry 60% more fuel.', 'Another 60%. Do not trip.'], f: (M, r) => { M.tank += 60 * r; } },
  pilot: { n: 'Pilot Light', g: 'fire', max: 1, w: 8, d: ['The tank refills itself three times faster, up to three quarters full.'], f: (M) => { M.pilotR *= 3; M.pilot = M.tank * .75; } },
  back: { n: 'Backdraft', g: 'fire', max: 1, w: 9, d: ['A plant that dies burning goes up in a fireball and lights its neighbors.'], f: (M) => { M.backdraft = 1; } },
  dry: { n: 'Dry Spell', g: 'ground', max: 1, w: 9, d: ['Cuttings are tinder the moment they hit the ground.'], f: (M) => { M.dry = .001; } },
  kind: { n: 'Kindling', g: 'ground', max: 1, w: 8, d: ['Fire spreads faster through anything green and hurts plants 30% more.'], f: (M) => { M.spread *= 1.35; M.burnDeal *= 1.3; } },
  ashes: { n: 'Hot Ash', g: 'ground', max: 1, w: 8, d: ['The ground you have burned keeps burning them. Plants that cross ash take damage.'], f: (M) => { M.ashHurt = 1; } },
  brk: { n: 'Firebreak', g: 'ground', max: 1, w: 7, d: ['Your dash leaves a strip of ash. Nothing grows on it and fire cannot cross it.'], f: (M) => { M.firebreak = 1; M.dashCd *= .85; } },
  boots: { n: 'Fire Boots', g: 'body', max: 1, w: 8, d: ['Fire hurts you 65% less. Explosions 30% less.'], f: (M) => { M.burnTake *= .35; } },
  hide: { n: 'Thick Skin', g: 'body', max: 2, w: 8, d: ['35 more health, and you get it now.', 'Another 35 health.'], f: (M, r) => { M.hp += 35 * r; }, got: () => heal(35) },
  feet: { n: 'Quick Feet', g: 'body', max: 1, w: 8, d: ['Two dashes in a row, and they come back 25% sooner.'], f: (M) => { M.dashes = 2; M.dashCd *= .75; } },
  grow: { n: 'Let It Grow', g: 'deal', max: 1, w: 5, d: ['The green spreads 45% faster. From now on every root gives you two picks.'], f: (M) => { M.grow *= 1.45; M.picks = 2; } },
  fuse: { n: 'Short Fuse', g: 'deal', max: 1, w: 5, d: ['All fire does 70% more damage. To them and to you.'], f: (M) => { M.burnDeal *= 1.7; M.flame *= 1.2; } },
};
const GROUPS = { blade: 'BLADE', fire: 'FIRE', ground: 'GROUND', body: 'BODY', deal: 'BAD BARGAIN' };
function cardMods() { const M = baseMod(), late = []; for (const id in G.cards) { const c = CARDS[id], r = G.cards[id]; if (!c || !r) continue; if (id === 'pilot') late.push([c, r]); else c.f(M, r); } for (const [c, r] of late) c.f(M, r); return M; }
function drawCards(n) {
  const out = [], pool = Object.keys(CARDS).filter(id => (G.cards[id] || 0) < CARDS[id].max && !(id === 'grow' && (G.tier >= 4 || G.roots.filter(r => !r.dead).length < 2)));
  const take = (list) => { let s = 0; for (const id of list) s += CARDS[id].w * (G.cards[id] ? 1.5 : 1); let q = rnd(s); for (const id of list) { q -= CARDS[id].w * (G.cards[id] ? 1.5 : 1); if (q <= 0) { out.push(id); pool.splice(pool.indexOf(id), 1); return; } } };
  for (const g of ['blade', 'fire']) { const l = pool.filter(id => CARDS[id].g === g); if (l.length) take(l); } while (out.length < n && pool.length) { const l = pool.filter(id => CARDS[id].g !== 'deal' || !out.some(o => CARDS[o].g === 'deal')); if (!l.length) break; take(l); }
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(rnd(i + 1)); [out[i], out[j]] = [out[j], out[i]]; } return out;
}
function offerCards(extra) {
  if (G.pl.dead) return; const n = Math.min(5, 3 + G.bonus); G.bonus = 0; G.left = extra || G.mod.picks; G.draw = drawCards(n); if (!G.draw.length) { afterCards(); return; } G.mode = 'card'; SND.play('cards'); HUD.cards(G.draw);
}
function takeCard(i) {
  const id = G.draw && G.draw[i]; if (!id || G.mode !== 'card') return; G.cards[id] = (G.cards[id] || 0) + 1; G.mod = cardMods(); const pl = G.pl, c = CARDS[id]; pl.dashN = Math.max(pl.dashN, Math.min(G.mod.dashes, pl.dashN + (id === 'feet' ? 1 : 0))); if (id === 'tank') pl.fuel = G.mod.tank; if (c.got) c.got(); G.stats.picks.push(id); SND.play('pick');
  if (--G.left > 0) { G.draw = drawCards(3); if (G.draw.length) { HUD.cards(G.draw); return; } } afterCards();
}
function afterCards() {
  G.mode = 'play'; HUD.cards(null); G.pl.inv = Math.max(G.pl.inv, 1); if (G.next) { const f = G.next; G.next = null; f(); return; } if (G.roots.every(r => r.dead) && G.step < 3) { G.step = 3; G.quiet = 2.5; HUD.toast('ALL FOUR ROOTS ARE DEAD', 'So what is the hedge still standing on?'); } objective(); checkpoint();
}

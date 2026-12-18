/* What you earn and what you unlock.
   - Finishing a level for the first time unlocks one new building block (the level's `unlock`).
   - Each solved pile pays two handfuls of blocks you already own, picked more often from
     this biome and from your newest blocks.
   - Rare blocks (gold, crystal, diamond, beacon) come a few at a time. */
(function () {
  const HANDFUL = [0, 7, 4, 2];            // a usual handful of a common, uncommon and rare block
  const NEW = [0, 16, 10, 5];              // how many of a brand-new block the chest holds

  const data = () => BQ.save.data;
  const owned = id => !!data().owned[id];
  const mine = () => BQ.blocks.list.filter(b => owned(b.id));
  const biomeIndex = level => Math.max(0, BQ.biomes.findIndex(b => b.id === level.biome));
  const add = (haul, id, n) => { if (id && n > 0) haul[id] = (haul[id] || 0) + n; return haul; };

  function weight(b, level) {
    const order = data().owned[b.id], newest = Math.max(...Object.values(data().owned));
    let w = [0, 3, 1.4, 0.5][b.value];
    if (b.group === level.biome) w *= 2;
    if (order > newest - 3) w *= 2;
    return w;
  }
  function pick(rng, level, not, rare) {
    const pool = mine().filter(b => !not.includes(b.id) && (!rare || b.value > 1));
    if (!pool.length) return rare ? pick(rng, level, not) : null;
    const total = pool.reduce((t, b) => t + weight(b, level), 0);
    let r = rng() * total;
    for (const b of pool) { r -= weight(b, level); if (r <= 0) return b; }
    return pool[pool.length - 1];
  }
  /* Deeper biomes pay a little more. */
  const handful = (rng, b, level) => HANDFUL[b.value] + rng.int(0, b.value === 3 ? 1 : 2) + (b.value === 1 ? biomeIndex(level) : b.value === 2 ? biomeIndex(level) >> 1 : 0);

  function unlock(id) {
    if (owned(id)) return false;
    data().owned[id] = Math.max(0, ...Object.values(data().owned)) + 1;
    BQ.save.write();
    return true;
  }

  BQ.rewards = {
    owned, unlock,
    newest(k) { return Object.entries(data().owned).sort((a, b) => b[1] - a[1]).slice(0, k).map(e => e[0]); },
    /* The quest level that unlocks a block, as [quest, level number], or null for the starter blocks. */
    where(id) {
      for (const q of BQ.quests) { const i = q.levels.findIndex(l => l.unlock === id); if (i >= 0) return [q, i + 1]; }
      return null;
    },
    /* Two handfuls for a solved pile. */
    pile(level, rng) {
      const haul = {}, a = pick(rng, level, []);
      add(haul, a.id, handful(rng, a, level));
      const b = pick(rng, level, [a.id]);
      if (b) add(haul, b.id, handful(rng, b, level));
      return haul;
    },
    /* For fixing a slip yourself: something a little special. */
    slipBonus(level, rng) {
      const b = pick(rng, level, [], true);
      return add({}, b.id, b.value === 1 ? 4 : 2);
    },
    /* For picking the right reason in Explain It. */
    explainBonus(level, rng) {
      const b = level.unlock && owned(level.unlock) ? BQ.blocks.get(level.unlock) : pick(rng, level, []);
      return add({}, b.id, [0, 4, 3, 1][b.value]);
    },
    /* The chest at the end of a level: the level's own block (new the first time) and one more handful. */
    chest(level, rng) {
      const haul = {}, b = level.unlock && BQ.blocks.get(level.unlock), fresh = !!b && unlock(b.id);
      if (b) add(haul, b.id, fresh ? NEW[b.value] : Math.ceil(NEW[b.value] / 2));
      const extra = pick(rng, level, b ? [b.id] : []);
      if (extra) add(haul, extra.id, Math.round(handful(rng, extra, level) * 1.5));
      return { haul, unlocked: fresh ? b.id : null };
    },
    /* Every finished level owns its block, even in saves made before the block existed. */
    sync() {
      for (const q of BQ.quests) q.levels.forEach((l, i) => {
        if (l.unlock && BQ.save.timesDone(q.id, i + 1) && unlock(l.unlock)) BQ.save.addBlocks({ [l.unlock]: NEW[BQ.blocks.get(l.unlock).value] });
      });
    }
  };
})();

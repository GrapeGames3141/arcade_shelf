/* Progress, kept in this browser's localStorage under one key.
   The key keeps its old name; the data inside carries a version number.
   Version 1 had five ores and ten levels; it is converted to version 2 when it loads.
   New fields need a default in fresh(), so older saves keep loading. */
(function () {
  const KEY = 'blockQuestMath.v1';
  const STARTER = { grass: 24, stone: 16, planks: 16 };

  const fresh = () => ({
    v: 2,
    blocks: Object.assign({}, STARTER),       // how many of each block you have
    owned: { grass: 1, stone: 2, planks: 3 }, // blocks you have unlocked, in the order you got them
    base: [],                                 // [x, y, z, block] for each placed block
    levels: {},                               // levels.division[3] = { done: 2, last: '2026-12-15' }
    skills: {},                               // see BQ.save.skill, for the parent view
    muted: false
  });

  /* Version 1 ores and the two looks each one could be built as. */
  const OLD_ORES = { dirt: ['grass', 'garden'], stone: ['stone', 'bricks'], iron: ['iron', 'window'], gold: ['gold', 'lantern'], diamond: ['diamond', 'beacon'] };
  /* Version 1 had ten division levels. Each maps to the new level that teaches the same idea. */
  const OLD_LEVELS = [0, 4, 7, 8, 12, 15, 22, 26, 32, 38, 42];

  function upgrade(old) {
    const d = fresh(), own = id => { if (!d.owned[id]) d.owned[id] = Object.keys(d.owned).length + 1; };
    if (Array.isArray(old.base)) d.base = old.base.filter(b => Array.isArray(b) && b.length === 4);
    for (const [ore, looks] of Object.entries(OLD_ORES)) {
      const n = +((old.blocks || {})[ore]) || 0;
      if (n > 0) { d.blocks[looks[0]] = (d.blocks[looks[0]] || 0) + n; looks.forEach(own); }
    }
    d.base.forEach(b => own(b[3]));
    const done = (old.levels || {}).division || {};
    const top = Math.max(0, ...Object.keys(done).map(Number).filter(k => k >= 1 && k <= 10 && done[k] && done[k].done > 0));
    if (top) {
      d.levels.division = {};
      for (let n = 1; n <= OLD_LEVELS[top]; n++) d.levels.division[n] = { done: 1, last: done[top].last };
    }
    if (old.skills && typeof old.skills === 'object') d.skills = old.skills;
    d.muted = !!old.muted;
    if (old.turn) d.turn = old.turn;
    return d;
  }

  let data = fresh(), ok = true;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const old = JSON.parse(raw);
      if (!old || typeof old !== 'object') throw new Error('Not a save');
      if (!(old.v >= 2)) data = upgrade(old);
      else {
        const base = fresh();
        data = Object.assign(base, old, { blocks: Object.assign({}, old.blocks), owned: Object.assign(base.owned, old.owned) });
      }
    }
  } catch (e) { ok = false; data = fresh(); }

  const write = () => {
    try { localStorage.setItem(KEY, JSON.stringify(data)); ok = true; } catch (e) { ok = false; }
  };
  const today = () => {
    const d = new Date();
    return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-');
  };
  if (data.v === 2) write();                  // a converted save is stored straight away

  BQ.save = {
    get data() { return data; },
    get works() { return ok; },
    write,
    addBlocks(haul) {
      for (const [k, n] of Object.entries(haul)) data.blocks[k] = (data.blocks[k] || 0) + n;
      write();
    },
    levelDone(quest, n) {
      const q = data.levels[quest] || (data.levels[quest] = {});
      const l = q[n] || (q[n] = { done: 0 });
      l.done++; l.last = today();
      write();
    },
    timesDone: (quest, n) => ((data.levels[quest] || {})[n] || { done: 0 }).done,
    /* Records practice for one skill. event is 'first' (right on the first try),
       'right' (right after a slip), 'wrong', or 'hint1' / 'hint2' / 'hint3'. */
    skill(id, event) {
      const s = data.skills[id] || (data.skills[id] = { first: 0, right: 0, wrong: 0, hint1: 0, hint2: 0, hint3: 0, recent: '' });
      s[event]++;
      if (event === 'first' || event === 'right') s.recent = (s.recent + (event === 'first' ? 'F' : 'R')).slice(-20);
      s.last = today();
      write();
    },
    reset() { data = fresh(); write(); }
  };
})();

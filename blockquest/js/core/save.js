/* Progress, kept in this browser's localStorage under one key.
   New fields must have a default in fresh(), so old saves keep loading. */
(function () {
  const KEY = 'blockQuestMath.v1';

  const fresh = () => ({
    v: 1,
    blocks: { dirt: 12, stone: 6, iron: 0, gold: 0, diamond: 0 }, // a starter kit
    base: [],        // [x, y, z, look] for each placed block
    levels: {},      // levels.division[3] = { done: 2, last: '2026-12-15' }
    skills: {},      // see BQ.save.skill, for the parent view
    muted: false
  });

  let data = fresh(), ok = true;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const old = JSON.parse(raw), base = fresh();
      data = Object.assign(base, old, { blocks: Object.assign(base.blocks, old.blocks) });
    }
  } catch (e) { ok = false; }

  const write = () => {
    try { localStorage.setItem(KEY, JSON.stringify(data)); ok = true; } catch (e) { ok = false; }
  };
  const today = () => {
    const d = new Date();
    return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-');
  };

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

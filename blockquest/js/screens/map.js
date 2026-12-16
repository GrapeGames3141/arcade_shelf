/* The world map: one long strip of land that steps down from the sunny Plains to
   the lava far below, with a mine track running through all five biomes. */
(function () {
  const el = BQ.el, LONG = 50, WIDE = 7, TRACK = 3;

  /* Builds the land as a list of cubes, once. */
  let land = null;
  function build() {
    if (land) return land;
    const cubes = new Map(), decals = new Map(), r = BQ.rng(20260), key = (x, y, z) => x + ',' + y + ',' + z;
    const put = (x, y, z, look) => { if (x >= 0 && x < LONG && y >= 0 && y < WIDE) cubes.set(key(x, y, z), look); };
    const ground = { plains: ['grass', 'soil'], forest: ['moss', 'soil'], desert: ['sand', 'clay'], cave: ['cave', 'cave'], lava: ['basalt', 'basalt'] };
    const topAt = x => 5 - Math.floor(x / 10);
    for (let x = 0; x < LONG; x++) for (let y = 0; y < WIDE; y++) {
      const b = BQ.biomes[Math.floor(x / 10)].id, i = x % 10, t = topAt(x);
      let h = t;
      if (b === 'plains' && y === 0 && i > 3) h++;
      if (b === 'forest' && y === 0) h++;
      if (b === 'desert' && y < 2) h += [0, 1, 1, 2, 1, 0, 0, 1, 1, 0][i] - y > 0 ? 1 : 0;
      if (b === 'cave' && y < 2) h += y === 0 ? 3 + (i % 3 === 1 ? 1 : 0) : i % 4 === 2 ? 2 : 0;
      if (b === 'lava' && y === 0) h += [2, 3, 3, 1, 1, 2, 4, 3, 2, 2][i];
      for (let z = -1; z <= h; z++) put(x, y, z, ground[b][z === h ? 0 : 1]);
    }
    const tree = (x, y, leaf, tall) => {
      const t = topAt(x) + (y === 0 ? 1 : 0);
      for (let k = 1; k <= tall; k++) put(x, y, t + k, 'trunk');
      if (leaf === 'leaf') { for (const [a, b, c] of [[0, 0, 1], [-1, 0, 0], [1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 2], [1, 1, 0], [-1, 1, 0]]) put(x + a, y + b, t + tall + c + (c ? 0 : 0), leaf); }
      else { for (const [a, b, c] of [[-1, 0, 0], [1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, 2]]) put(x + a, y + b, t + tall + c, leaf); }
    };
    tree(2, 1, 'leaf', 3); tree(8, 1, 'leaf', 3);
    [[11, 1], [14, 0], [17, 1], [19, 0]].forEach(([x, y]) => tree(x, y, 'pine', 2));
    [[12, 6], [16, 6]].forEach(([x, y]) => { put(x, y, topAt(x) + 1, 'pine'); put(x, y, topAt(x) + 2, 'pine'); });
    [[4, 5], [5, 5], [4, 6], [5, 6], [6, 6]].forEach(([x, y]) => put(x, y, topAt(x), 'water'));
    [[1, 5], [8, 6], [7, 1]].forEach(([x, y]) => put(x, y, topAt(x), 'garden'));
    [[22, 1, 3], [28, 5, 2], [25, 6, 1]].forEach(([x, y, n]) => { for (let k = 1; k <= n; k++) put(x, y, topAt(x) + k, 'cactus'); });
    put(23, 1, topAt(23) + 2, 'cactus');
    [[31, 1, 1], [35, 1, 2], [38, 1, 1], [33, 6, 1], [37, 5, 1]].forEach(([x, y, n]) => { for (let k = 1; k <= n; k++) put(x, y, topAt(x) + k + (y === 1 && x % 4 === 2 ? 2 : 0), 'crystal'); });
    for (const x of [43, 44]) { for (let z = topAt(x); z <= topAt(x) + 1; z++) put(x, 0, z, 'lava'); put(x, 1, topAt(x), 'lava'); put(x, 2, topAt(x), 'lava'); }
    [[41, 5], [42, 5], [42, 6], [47, 5], [47, 6], [48, 6]].forEach(([x, y]) => put(x, y, topAt(x), 'lava'));
    for (let x = 0; x < LONG; x++) decals.set(key(x, TRACK, topAt(x)), 'rail');
    const list = [];
    for (const [k, look] of cubes) {
      const [x, y, z] = k.split(',').map(Number), solid = (a, b, c) => { const l = cubes.get(key(a, b, c)); return l && !BQ.blocks.looks[l].glass; };
      if (solid(x + 1, y, z) && solid(x, y + 1, z) && solid(x, y, z + 1)) continue;
      list.push({ x, y, z, look, decal: decals.get(k) });
    }
    list.sort((a, b) => a.x + a.y - b.x - b.y || a.z - b.z);
    return (land = { list, topAt });
  }

  /* Sky at the top, then soil, then the hot deep: a slice through the world. */
  function sky(g, W, H) {
    const S = 16, r = BQ.rng(5), cols = Math.ceil(W / S), bands = [[0, '#8fd6f2'], [.2, '#a9e1f5'], [.36, '#c6edf8']];
    bands.forEach(([t, c]) => { g.fillStyle = c; g.fillRect(0, H * t, W, H); });
    g.fillStyle = '#ffffff';
    for (const [u, v] of [[.04, .34], [.36, .05], [.5, .2], [.72, .37], [.93, .4]]) { const x = Math.round(u * cols) * S, y = Math.round(v * H / S) * S, w = 3 + Math.floor(r() * 4); g.fillRect(x, y + S / 2, w * S, S / 2); g.fillRect(x + S, y, (w - 2) * S, S / 2); }
    const soil = [[.5, ['#8f5b3b', '#9c6745', '#845234']], [.64, ['#6d4532', '#78503a', '#633d2c']], [.78, ['#4a3346', '#533b50', '#422d3f']], [.9, ['#341f31', '#3d2538', '#2c1a2a']]];
    let edge = 0;
    for (let x = 0; x < cols; x++) {
      edge = Math.max(-2, Math.min(2, edge + Math.round((r() - .5) * 2)));
      soil.forEach(([t, c], k) => { const top = Math.round(H * t / S) * S + (k ? Math.round((r() - .5) * 2) : edge) * S; for (let y = top; y < H; y += S) { g.fillStyle = c[Math.floor(r() * 9) % 3 * (r() < .3 ? 1 : 0)]; g.fillRect(x * S, y, S, S); } if (!k) { g.fillStyle = '#7cc142'; g.fillRect(x * S, top, S, S / 2); } });
    }
  }

  BQ.screens.map = function (app) {
    app.className = 'map';
    const quest = BQ.quest(BQ.save.data.quest) || BQ.quests[0], world = build();
    let chosen = BQ.nextLevel(quest), hw = 14;
    const back = el('canvas', { class: 'map-sky', 'aria-hidden': 'true' }), view = el('canvas', { class: 'map-land', 'aria-hidden': 'true' });
    const track = el('div', { class: 'map-track' }, view), roll = el('div', { class: 'map-roll' }, track), card = el('section', { class: 'map-card', 'aria-live': 'polite' });

    /* Each level sits on the track: two per biome, at columns 2 and 7. */
    const column = n => Math.floor((n - 1) / 2) * 10 + ((n - 1) % 2 ? 7 : 2);
    const stops = quest.levels.map((l, i) => {
      const n = i + 1, open = BQ.isOpen(quest, n), done = BQ.save.timesDone(quest.id, n) > 0;
      return el('button', { class: `stop ${done ? 'done' : open ? 'open' : 'locked'}`, type: 'button', 'aria-label': `Level ${n}, ${l.title}${done ? ', finished' : open ? '' : ', locked'}`,
        onclick: () => { BQ.sound.play('tap'); chosen = n; show(); follow(); } }, String(n));
    });
    track.append(...stops);

    const inv = el('div', { class: 'stock', 'aria-label': 'Blocks you have' }, BQ.blocks.kinds.map(k => el('span', { title: k.name }, BQ.blocks.icon(k.looks[0][0], 26), el('b', {}, String(BQ.save.data.blocks[k.id] || 0)))));
    const head = el('div', { class: 'map-head' }, el('h1', {}, 'Block Quest Math'), inv, el('div', { class: 'row' }, el('button', { class: 'btn', type: 'button', onclick: () => BQ.go('base') }, 'My base'), BQ.soundButton()));
    /* With more than one quest type, buttons under the title switch the track between them. */
    if (BQ.quests.length > 1) head.append(el('div', { class: 'row' }, BQ.quests.map(q => el('button', { class: 'btn' + (q === quest ? ' on' : ''), type: 'button', 'aria-pressed': String(q === quest),
      onclick: () => { BQ.save.data.quest = q.id; BQ.save.write(); BQ.go('map'); } }, q.name))));
    app.replaceChildren(back, roll, head, card);

    function show() {
      const l = quest.levels[chosen - 1], open = BQ.isOpen(quest, chosen), b = BQ.biome(l.biome);
      stops.forEach((s, i) => s.classList.toggle('chosen', i === chosen - 1));
      card.replaceChildren(el('p', { class: 'where' }, `${quest.name}, level ${chosen}, ${b.name}`), el('h2', {}, l.title),
        el('p', {}, open ? l.idea : `Finish level ${chosen - 1} to open this one.`),
        open ? el('button', { class: 'btn btn-main', type: 'button', onclick: () => BQ.go('play', { quest: quest.id, level: chosen }) }, 'Play')
             : el('button', { class: 'btn', type: 'button', onclick: () => { chosen = BQ.nextLevel(quest); show(); follow(); } }, `Go to level ${BQ.nextLevel(quest)}`));
    }

    function size() {
      const W = app.clientWidth, H = app.clientHeight; if (W < 20) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2), B = BQ.blocks;
      back.width = W; back.height = H; sky(back.getContext('2d'), W, H);
      const tall = H, wide = W;
      hw = Math.max(12, Math.floor(Math.min(wide / (LONG + WIDE + 1), tall / 43)));
      const w = (LONG + WIDE) * hw, up = 10.6 * hw * B.HIGH, h = up + (LONG + WIDE) * hw / 2 + 2 * hw * B.HIGH;
      view.width = w * dpr; view.height = h * dpr; view.style.width = track.style.width = w + 'px'; view.style.height = track.style.height = h + 'px';
      const g = view.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
      const ox = WIDE * hw, oy = up;
      const lit = [];
      for (const c of world.list) { B.draw(g, c.look, c.x, c.y, c.z, hw, ox, oy); if (c.decal) B.draw(g, c.decal, c.x, c.y, c.z, hw, ox, oy); if (B.looks[c.look].glow) lit.push(c); }
      lit.forEach(c => B.glow(g, c.look, c.x, c.y, c.z, hw, ox, oy, 2.4));
      stops.forEach((s, i) => { const x = column(i + 1), p = B.at(x + .5, TRACK + .5, world.topAt(x) + 1, hw); s.style.left = ox + p[0] + 'px'; s.style.top = oy + p[1] + 'px'; });
      /* On a phone the land is larger than the screen, so it scrolls between the title and the card. */
      const small = w > wide;
      roll.style.padding = small ? `${head.offsetTop + head.offsetHeight + 60}px 30px ${H - card.offsetTop + 50}px` : '0';
      follow(true);
    }
    function follow(jump) {
      const me = stops[chosen - 1], top = head.offsetTop + head.offsetHeight;
      roll.scrollTo({ left: track.offsetLeft + me.offsetLeft - roll.clientWidth / 2, top: track.offsetTop + me.offsetTop - (top + card.offsetTop) / 2 - 30, behavior: jump || BQ.calm() ? 'auto' : 'smooth' });
    }
    const watch = new ResizeObserver(size); watch.observe(app);
    show(); size();
    return () => watch.disconnect();
  };
})();

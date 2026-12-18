/* Build-your-base: an isometric 12 x 12 plot where earned blocks are stacked, ten high.
   Press to see where a block will go, drag to move it, let go to place it.
   Dig gives a block back. Night shows off the blocks that glow. */
(function () {
  const el = BQ.el, N = 12, TALL = 10, B = () => BQ.blocks;

  BQ.screens.base = function (app) {
    const data = BQ.save.data, owned = BQ.rewards.owned;
    const grid = new Map(), id = (x, y, z) => x + ',' + y + ',' + z;
    data.base.forEach(([x, y, z, look]) => { if (B().looks[look] && x < N && y < N && z < TALL) grid.set(id(x, y, z), look); });

    let look = data.pick && owned(data.pick) && B().get(data.pick) ? data.pick : 'grass';
    let tab = B().get(look).group, digging = false, turn = data.turn || 0, night = !!data.night, aim = null, hw = 30, ox = 0, oy = 0;
    const undo = [];
    app.className = 'base' + (night ? ' night' : '');
    const canvas = el('canvas', { class: 'plot', 'aria-label': 'Your base. Tap to build.' }), g = canvas.getContext('2d');
    const tip = el('p', { class: 'tip', 'aria-live': 'polite' });
    const tabs = el('div', { class: 'tabs', role: 'tablist', 'aria-label': 'Kinds of block' });
    const swatches = el('div', { class: 'swatches', role: 'group', 'aria-label': 'Blocks' });
    const picked = el('p', { class: 'picked', 'aria-live': 'polite' });
    const digBtn = el('button', { class: 'btn', type: 'button', onclick: () => { digging = !digging; aim = null; BQ.sound.play('tap'); paintTools(); draw(); } }, 'Dig');
    const undoBtn = el('button', { class: 'btn', type: 'button', onclick: stepBack }, 'Undo');
    const turnBtn = el('button', { class: 'btn', type: 'button', onclick: () => { turn = data.turn = (turn + 1) % 4; BQ.save.write(); aim = null; BQ.sound.play('tap'); draw(); } }, 'Turn');
    const nightBtn = el('button', { class: 'btn', type: 'button', onclick: () => { night = data.night = !night; BQ.save.write(); app.classList.toggle('night', night); BQ.sound.play('tap'); paintTools(); draw(); } }, 'Night');

    app.replaceChildren(
      el('header', { class: 'bar' },
        el('button', { class: 'btn', type: 'button', onclick: () => BQ.go('map') }, 'Map'),
        el('div', { class: 'bar-title' }, el('b', {}, 'My base')), BQ.soundButton()),
      el('div', { class: 'plot-wrap' }, canvas, tip),
      el('footer', { class: 'tools' },
        el('div', { class: 'tool-top' }, tabs, picked),
        el('div', { class: 'tool-row' }, swatches, el('div', { class: 'tool-buttons' }, digBtn, undoBtn, turnBtn, nightBtn))));

    /* The plot can be turned: the same cell is drawn in a different corner. */
    const real = (a, b) => [[a, b], [b, N - 1 - a], [N - 1 - a, N - 1 - b], [N - 1 - b, a]][turn];
    const at = (a, b, z) => { const [x, y] = real(a, b); return grid.get(id(x, y, z)); };

    function paintTools() {
      tabs.replaceChildren(...B().groups.map(([gid, name]) => {
        const has = B().list.some(b => b.group === gid && owned(b.id));
        return el('button', { class: 'tab' + (gid === tab ? ' on' : '') + (has ? '' : ' empty'), type: 'button', role: 'tab', 'aria-selected': String(gid === tab),
          onclick: () => { tab = gid; BQ.sound.play('tap'); paintTools(); } }, name);
      }));
      swatches.replaceChildren(...B().list.filter(b => b.group === tab).map(b => {
        const own = owned(b.id), have = data.blocks[b.id] || 0, where = BQ.rewards.where(b.id), on = !digging && look === b.id;
        return el('button', { class: 'swatch' + (own ? '' : ' locked') + (on ? ' on' : ''), type: 'button', disabled: !own, 'aria-pressed': String(on),
          'aria-label': own ? `${b.name}, ${have} left` : `${b.name}, unlocks at level ${where ? where[1] : ''}`, title: b.name,
          onclick: () => { look = b.id; data.pick = look; digging = false; BQ.sound.play('tap'); BQ.save.write(); paintTools(); draw(); } },
          B().icon(b.id, 38), el('span', { class: 'swatch-count' }, own ? String(have) : 'L' + (where ? where[1] : '')));
      }));
      digBtn.classList.toggle('on', digging); digBtn.setAttribute('aria-pressed', String(digging));
      nightBtn.classList.toggle('on', night); nightBtn.setAttribute('aria-pressed', String(night));
      undoBtn.disabled = !undo.length;
      const b = B().get(look), left = data.blocks[look] || 0;
      picked.textContent = digging ? 'Digging' : `${b.name}: ${left} left`;
      tip.textContent = digging ? (grid.size ? 'Tap a block to take it back.' : 'Nothing to dig yet.')
        : !left ? `You're out of ${b.name.toLowerCase()}. Solve a quest to mine more.`
        : grid.size ? '' : 'Tap the grass to place your first block.';
    }

    function size() {
      const box = canvas.parentElement.getBoundingClientRect(); if (box.width < 20) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = box.width * dpr; canvas.height = box.height * dpr;
      canvas.style.width = box.width + 'px'; canvas.style.height = box.height + 'px';
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      hw = Math.max(12, Math.floor(Math.min((box.width - 16) / (2 * N), (box.height - 16) / (N + 5.4))));
      ox = box.width / 2; oy = box.height - hw * (N + 1.9) - 4;
      draw();
    }

    function draw() {
      const W = canvas.clientWidth, H = canvas.clientHeight, BB = B();
      g.clearRect(0, 0, W, H);
      for (let s = 0; s <= 2 * (N - 1); s++) for (let a = Math.max(0, s - N + 1); a <= Math.min(s, N - 1); a++) BB.draw(g, 'grass', a, s - a, -1, hw, ox, oy);
      g.strokeStyle = 'rgba(20,60,20,.22)'; g.lineWidth = 1; g.beginPath();       // faint plot lines
      for (let i = 0; i <= N; i++) for (const [p, q] of [[[i, 0], [i, N]], [[0, i], [N, i]]]) {
        const a = BB.at(p[0], p[1], 0, hw), b = BB.at(q[0], q[1], 0, hw); g.moveTo(ox + a[0], oy + a[1]); g.lineTo(ox + b[0], oy + b[1]);
      }
      g.stroke();
      const ghost = aim && !digging && aim.put, lights = [];
      for (let s = 0; s <= 2 * (N - 1); s++) for (let z = 0; z < TALL; z++) for (let a = Math.max(0, s - N + 1); a <= Math.min(s, N - 1); a++) {
        const b = s - a, l = at(a, b, z);
        if (l) {
          BB.draw(g, l, a, b, z, hw, ox, oy);
          if (BB.looks[l].glow) lights.push([l, a, b, z]);
          if (digging && aim && aim.hit && aim.hit[0] === a && aim.hit[1] === b && aim.hit[2] === z) outline(a, b, z, l);
        }
        if (ghost && ghost[0] === a && ghost[1] === b && ghost[2] === z) { g.globalAlpha = .7; BB.draw(g, look, a, b, z, hw, ox, oy); g.globalAlpha = 1; outline(a, b, z, look); }
      }
      if (night) { g.save(); g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(8,12,44,.62)'; g.fillRect(0, 0, W, H); g.restore(); }
      lights.forEach(([l, a, b, z]) => BB.glow(g, l, a, b, z, hw, ox, oy, night ? 4 : 3, night ? '5a' : '40'));
    }
    const corners = (a, b, z) => {
      const p = (x, y, k) => { const [sx, sy] = B().at(x, y, k, hw); return [ox + sx, oy + sy]; };
      return { top: [p(a, b, z + 1), p(a + 1, b, z + 1), p(a + 1, b + 1, z + 1), p(a, b + 1, z + 1)],
        left: [p(a, b + 1, z + 1), p(a + 1, b + 1, z + 1), p(a + 1, b + 1, z), p(a, b + 1, z)],
        right: [p(a + 1, b + 1, z + 1), p(a + 1, b, z + 1), p(a + 1, b, z), p(a + 1, b + 1, z)] };
    };
    function outline(a, b, z, l) {
      g.strokeStyle = '#fff'; g.lineWidth = 2; g.lineJoin = 'round';
      if (B().isSprite(l)) { const r = B().spriteBox(a, b, z, hw, ox, oy); g.strokeRect(r[0], r[1], r[2] - r[0], r[3] - r[1]); return; }
      for (const f of Object.values(corners(a, b, z))) { g.beginPath(); f.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.stroke(); }
    }
    const inside = (px, py, poly) => {
      let c = false;
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > py) !== (yj > py) && px < (xj - xi) * (py - yi) / (yj - yi) + xi) c = !c; }
      return c;
    };
    /* Finds the nearest block face, decoration or ground square under a point. */
    function pick(px, py) {
      for (let s = 2 * (N - 1); s >= 0; s--) for (let z = TALL - 1; z >= 0; z--) for (let a = Math.min(s, N - 1); a >= Math.max(0, s - N + 1); a--) {
        const b = s - a, l = at(a, b, z); if (!l) continue;
        if (B().isSprite(l)) { const r = B().spriteBox(a, b, z, hw, ox, oy); if (px >= r[0] && px <= r[2] && py >= r[1] && py <= r[3]) return { hit: [a, b, z], put: null }; continue; }
        const f = corners(a, b, z);
        for (const [face, put] of [['top', [a, b, z + 1]], ['left', [a, b + 1, z]], ['right', [a + 1, b, z]]]) if (inside(px, py, f[face])) return { hit: [a, b, z], put: free(put) };
      }
      for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) if (inside(px, py, corners(a, b, -1).top)) return { put: free([a, b, 0]) };
      return null;
    }
    const free = ([a, b, z]) => a < N && b < N && z < TALL && !at(a, b, z) ? [a, b, z] : null;

    function store() { data.base = [...grid].map(([k, l]) => [...k.split(',').map(Number), l]); BQ.save.write(); paintTools(); draw(); }
    function take(x, y, z, change) {
      const l = grid.get(id(x, y, z));
      grid.delete(id(x, y, z)); data.blocks[l] = (data.blocks[l] || 0) + 1; change.push({ x, y, z, l, put: false });
    }
    function act() {
      if (!aim) return;
      if (digging) {
        if (!aim.hit) return;
        const [x, y] = real(aim.hit[0], aim.hit[1]), z = aim.hit[2], change = [], above = grid.get(id(x, y, z + 1));
        take(x, y, z, change);
        if (above && B().isSprite(above)) take(x, y, z + 1, change);             // a flower standing on it comes back too
        undo.push(change); BQ.sound.play('dig');
      } else {
        if (!aim.put) return;
        const b = B().get(look);
        if (!(data.blocks[look] > 0)) { paintTools(); return; }
        const [x, y] = real(aim.put[0], aim.put[1]), z = aim.put[2];
        if (B().isSprite(look)) {
          const below = z === 0 ? 'grass' : grid.get(id(x, y, z - 1));
          if (!below || B().isSprite(below)) { tip.textContent = `${b.name} ${b.name.endsWith('s') ? 'need a block under them' : 'needs a block under it'}.`; aim = null; draw(); return; }
        }
        grid.set(id(x, y, z), look); data.blocks[look]--; undo.push([{ x, y, z, l: look, put: true }]); BQ.sound.play('place');
      }
      if (undo.length > 100) undo.shift();
      aim = null; store();
    }
    function stepBack() {
      const u = undo.pop(); if (!u) return;
      u.slice().reverse().forEach(c => {
        const k = id(c.x, c.y, c.z);
        if (c.put) { grid.delete(k); data.blocks[c.l] = (data.blocks[c.l] || 0) + 1; } else { grid.set(k, c.l); data.blocks[c.l]--; }
      });
      BQ.sound.play(u[0].put ? 'dig' : 'place'); aim = null; store();
    }

    /* Press shows where the block will go, dragging moves it, letting go places it. */
    let down = false;
    const where = e => { const b = canvas.getBoundingClientRect(); return pick(e.clientX - b.left, e.clientY - b.top); };
    canvas.addEventListener('pointerdown', e => { down = true; try { canvas.setPointerCapture(e.pointerId); } catch (x) { /* not supported */ } aim = where(e); draw(); });
    canvas.addEventListener('pointermove', e => { if (down || e.pointerType === 'mouse') { aim = where(e); draw(); } });
    canvas.addEventListener('pointerup', e => { if (!down) return; down = false; aim = where(e); act(); draw(); });
    canvas.addEventListener('pointercancel', () => { down = false; aim = null; draw(); });
    canvas.addEventListener('pointerleave', () => { if (!down) { aim = null; draw(); } });

    const watch = new ResizeObserver(size); watch.observe(canvas.parentElement);
    paintTools(); size();
    /* For the automatic tests: the screen point at the middle of a cell's top, as the plot is turned now. */
    const middle = (face, r) => [r.left + face.reduce((t, p) => t + p[0], 0) / 4, r.top + face.reduce((t, p) => t + p[1], 0) / 4];
    BQ._base = { spot: (a, b, z) => middle(corners(a, b, z).top, canvas.getBoundingClientRect()), side: (a, b, z) => middle(corners(a, b, z).left, canvas.getBoundingClientRect()), size: () => grid.size, N };
    return () => watch.disconnect();
  };
})();

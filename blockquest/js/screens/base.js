/* Build-your-base: an isometric 10 x 10 plot where earned blocks are stacked.
   Tap a face to add a block against it. Dig gives the block back. */
(function () {
  const el = BQ.el, N = 10, TALL = 8, BL = () => BQ.blocks;

  BQ.screens.base = function (app) {
    app.className = 'base';
    const data = BQ.save.data;
    const grid = new Map(), id = (x, y, z) => x + ',' + y + ',' + z;
    data.base.forEach(([x, y, z, look]) => grid.set(id(x, y, z), look));

    let look = 'grass', digging = false, turn = data.turn || 0, aim = null, hw = 30, ox = 0, oy = 0;
    const undo = [];
    const canvas = el('canvas', { class: 'plot', 'aria-label': 'Your base. Tap to build.' }), g = canvas.getContext('2d');
    const tip = el('p', { class: 'tip', 'aria-live': 'polite' });
    const tray = el('div', { class: 'tray', role: 'group', 'aria-label': 'Blocks' });
    const digBtn = el('button', { class: 'btn', type: 'button', onclick: () => { digging = !digging; aim = null; paintTools(); draw(); } }, 'Dig');
    const undoBtn = el('button', { class: 'btn', type: 'button', onclick: stepBack }, 'Undo');

    app.replaceChildren(
      el('header', { class: 'bar' },
        el('button', { class: 'btn', type: 'button', onclick: () => BQ.go('map') }, 'Map'),
        el('div', { class: 'bar-title' }, el('b', {}, 'My base')), BQ.soundButton()),
      el('div', { class: 'plot-wrap' }, canvas, tip),
      el('footer', { class: 'tools' }, tray,
        el('div', { class: 'tool-row' }, digBtn, undoBtn,
          el('button', { class: 'btn', type: 'button', onclick: () => { turn = data.turn = (turn + 1) % 4; BQ.save.write(); aim = null; BQ.sound.play('tap'); draw(); } }, 'Turn'))));

    /* The plot can be turned: the same cell is drawn in a different corner. */
    const see = (x, y) => [[x, y], [N - 1 - y, x], [N - 1 - x, N - 1 - y], [y, N - 1 - x]][turn];
    const real = (a, b) => [[a, b], [b, N - 1 - a], [N - 1 - a, N - 1 - b], [N - 1 - b, a]][turn];
    const at = (a, b, z) => { const [x, y] = real(a, b); return grid.get(id(x, y, z)); };

    function paintTools() {
      tray.replaceChildren(...BL().kinds.map(k => el('div', { class: 'kind' },
        el('span', { class: 'kind-name' }, `${k.name} `, el('b', {}, String(data.blocks[k.id] || 0))),
        el('div', { class: 'kind-looks' }, k.looks.map(([idLook, name]) =>
          el('button', { class: 'swatch' + (!digging && look === idLook ? ' on' : ''), type: 'button', disabled: !data.blocks[k.id], 'aria-label': name, 'aria-pressed': String(!digging && look === idLook), title: name,
            onclick: () => { look = idLook; digging = false; BQ.sound.play('tap'); paintTools(); draw(); } }, BL().icon(idLook, 40)))))));
      digBtn.classList.toggle('on', digging); digBtn.setAttribute('aria-pressed', String(digging));
      undoBtn.disabled = !undo.length;
      const kind = BL().kindOf(look), left = data.blocks[kind.id];
      tip.textContent = digging ? (grid.size ? 'Tap a block to take it back.' : 'Nothing to dig yet.')
        : !left ? `You're out of ${kind.name.toLowerCase()}. Solve a quest to mine more.`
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
      const W = canvas.clientWidth, H = canvas.clientHeight, B = BL();
      g.clearRect(0, 0, W, H);
      for (let s = 0; s <= 2 * (N - 1); s++) for (let a = Math.max(0, s - N + 1); a <= Math.min(s, N - 1); a++) B.draw(g, 'grass', a, s - a, -1, hw, ox, oy);
      g.strokeStyle = 'rgba(20,60,20,.22)'; g.lineWidth = 1; g.beginPath();       // faint plot lines
      for (let i = 0; i <= N; i++) { for (const [p, q] of [[[i, 0], [i, N]], [[0, i], [N, i]]]) { const a = B.at(p[0], p[1], 0, hw), b = B.at(q[0], q[1], 0, hw); g.moveTo(ox + a[0], oy + a[1]); g.lineTo(ox + b[0], oy + b[1]); } }
      g.stroke();
      const ghost = aim && !digging && aim.put, glows = [];
      for (let s = 0; s <= 2 * (N - 1); s++) for (let z = 0; z < TALL; z++) for (let a = Math.max(0, s - N + 1); a <= Math.min(s, N - 1); a++) {
        const b = s - a, l = at(a, b, z);
        if (l) { B.draw(g, l, a, b, z, hw, ox, oy); if (B.looks[l].glow) glows.push([l, a, b, z]); if (digging && aim && aim.hit && aim.hit[0] === a && aim.hit[1] === b && aim.hit[2] === z) outline(a, b, z, '#fff'); }
        if (ghost && ghost[0] === a && ghost[1] === b && ghost[2] === z) { g.globalAlpha = .7; B.draw(g, look, a, b, z, hw, ox, oy); g.globalAlpha = 1; outline(a, b, z, '#fff'); }
      }
      glows.forEach(([l, a, b, z]) => B.glow(g, l, a, b, z, hw, ox, oy));
    }
    const corners = (a, b, z) => {
      const B = BL(), p = (x, y, k) => { const [sx, sy] = B.at(x, y, k, hw); return [ox + sx, oy + sy]; };
      return { top: [p(a, b, z + 1), p(a + 1, b, z + 1), p(a + 1, b + 1, z + 1), p(a, b + 1, z + 1)],
        left: [p(a, b + 1, z + 1), p(a + 1, b + 1, z + 1), p(a + 1, b + 1, z), p(a, b + 1, z)],
        right: [p(a + 1, b + 1, z + 1), p(a + 1, b, z + 1), p(a + 1, b, z), p(a + 1, b + 1, z)] };
    };
    function outline(a, b, z, col) {
      g.strokeStyle = col; g.lineWidth = 2; g.lineJoin = 'round';
      for (const f of Object.values(corners(a, b, z))) { g.beginPath(); f.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.stroke(); }
    }
    const inside = (px, py, poly) => {
      let c = false;
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > py) !== (yj > py) && px < (xj - xi) * (py - yi) / (yj - yi) + xi) c = !c; }
      return c;
    };
    /* Finds the nearest block face, or ground square, under a point. */
    function pick(px, py) {
      for (let s = 2 * (N - 1); s >= 0; s--) for (let z = TALL - 1; z >= 0; z--) for (let a = Math.min(s, N - 1); a >= Math.max(0, s - N + 1); a--) {
        const b = s - a; if (!at(a, b, z)) continue;
        const f = corners(a, b, z);
        for (const [face, put] of [['top', [a, b, z + 1]], ['left', [a, b + 1, z]], ['right', [a + 1, b, z]]]) if (inside(px, py, f[face])) return { hit: [a, b, z], put: free(put) };
      }
      for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) if (inside(px, py, corners(a, b, -1).top)) return { put: free([a, b, 0]) };
      return null;
    }
    const free = ([a, b, z]) => a < N && b < N && z < TALL && !at(a, b, z) ? [a, b, z] : null;

    function store() { data.base = [...grid].map(([k, l]) => [...k.split(',').map(Number), l]); BQ.save.write(); paintTools(); draw(); }
    function act() {
      const B = BL();
      if (!aim) return;
      if (digging) {
        if (!aim.hit) return;
        const [x, y] = real(aim.hit[0], aim.hit[1]), z = aim.hit[2], l = grid.get(id(x, y, z));
        grid.delete(id(x, y, z)); data.blocks[B.kindOf(l).id]++; undo.push({ x, y, z, l, put: false }); BQ.sound.play('dig');
      } else {
        const kind = B.kindOf(look);
        if (!aim.put) return;
        if (!data.blocks[kind.id]) { paintTools(); return; }
        const [x, y] = real(aim.put[0], aim.put[1]), z = aim.put[2];
        grid.set(id(x, y, z), look); data.blocks[kind.id]--; undo.push({ x, y, z, l: look, put: true }); BQ.sound.play('place');
      }
      if (undo.length > 100) undo.shift();
      aim = null; store();
    }
    function stepBack() {
      const u = undo.pop(); if (!u) return;
      const kind = BL().kindOf(u.l).id, k = id(u.x, u.y, u.z);
      if (u.put) { grid.delete(k); data.blocks[kind]++; BQ.sound.play('dig'); } else { grid.set(k, u.l); data.blocks[kind]--; BQ.sound.play('place'); }
      aim = null; store();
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
    BQ._base = { spot: (a, b, z) => { const f = corners(a, b, z).top, r = canvas.getBoundingClientRect(); return [r.left + (f[0][0] + f[2][0]) / 2, r.top + (f[0][1] + f[2][1]) / 2]; }, size: () => grid.size };
    return () => watch.disconnect();
  };
})();

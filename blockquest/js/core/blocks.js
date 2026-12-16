/* Original block textures and the isometric cube renderer.
   Every texture is an 8 x 8 grid painted by the code below: there are no image files. */
(function () {
  const T = 8;

  /* painter(x, y, noise) returns a colour for each of the 64 pixels. */
  function paint(seed, fn) {
    const c = document.createElement('canvas'); c.width = c.height = T;
    const g = c.getContext('2d'), r = BQ.rng(seed), noise = [];
    for (let i = 0; i < T * T; i++) noise.push(r());
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
      const col = fn(x, y, noise[y * T + x]);
      if (col) { g.fillStyle = col; g.fillRect(x, y, 1, 1); }
    }
    return c;
  }
  const mix = (...cols) => (x, y, n) => cols[Math.floor(n * cols.length)];
  /* Draws a picture from rows of letters. */
  const art = (rows, key) => (x, y, n) => { const k = key[rows[y][x]]; return typeof k === 'function' ? k(x, y, n) : k; };

  /* Soil in layers, darker as it goes down. */
  const strata = (a, b, c) => (x, y, n) => {
    const band = y < 3 ? a : y < 6 ? b : c;
    return band[n > 0.72 ? 1 : 0];
  };
  const soil = strata(['#a8714a', '#bb8358'], ['#8f5b3b', '#7f4e31'], ['#74452d', '#8a5638']);
  const brick = (face, line) => (x, y, n) => {
    const row = y >> 1, cut = (x + (row % 2) * 2) % 4 === 3;
    return y % 2 === 1 || cut ? line : face[n > 0.6 ? 1 : 0];
  };
  const plate = (face, edge, stud) => (x, y, n) => {
    if ((x === 1 || x === 6) && (y === 1 || y === 6)) return stud;
    if (x === 0 || y === 0) return face[2];
    if (x === 7 || y === 7) return edge;
    return face[n > 0.75 ? 1 : 0];
  };
  const facet = (a, b, c, d) => (x, y) => {
    if (x === 0 || y === 0 || x === 7 || y === 7) return d;
    if (x + y < 6) return a;
    if (x > y + 2) return b;
    return x + y > 10 ? d : c;
  };

  const GRASS = ['#7cc142', '#6bb038', '#8fd150'];
  const looks = {
    /* Ten looks for the base builder: two for each kind of block you earn. */
    grass:   { top: mix(...GRASS, GRASS[0]), side: (x, y, n) => y === 0 || (y === 1 && n > 0.45) ? GRASS[n > 0.5 ? 1 : 0] : soil(x, y, n) },
    garden:  { top: art(['ggggpggg', 'gwggggyg', 'ggggggyg', 'gggpgggg', 'gyggggwg', 'ggggpggg', 'gpgggggg', 'ggggyggw'],
                        { g: mix(...GRASS), p: '#ff6f91', w: '#ffffff', y: '#ffd84d' }),
               side: (x, y, n) => y < 2 ? GRASS[n > 0.5 ? 1 : 0] : soil(x, y, n) },
    stone:   { top: mix('#98a2b3', '#8b95a7', '#a6b0bf'), side: (x, y, n) => n > 0.82 ? '#6d778a' : (y % 4 === 3 ? '#747e91' : n > 0.4 ? '#8b95a7' : '#818b9d') },
    bricks:  { top: brick(['#a3acba', '#949eae'], '#6b7486'), side: brick(['#8d97a8', '#7f899b'], '#5a6375') },
    iron:    { top: plate(['#dfe6ec', '#d3dbe3', '#f4f8fa'], '#a3afbb', '#8593a1'), side: plate(['#c9d3dc', '#bcc7d1', '#e3eaef'], '#8e9ba8', '#7a8896') },
    window:  { glass: true, top: (x, y) => x % 7 === 0 || y % 7 === 0 ? '#c9d3dc' : 'rgba(170,225,245,.45)',
               side: (x, y) => x % 7 === 0 || y % 7 === 0 ? '#b4c0cb' : (x + y === 6 || x + y === 7 ? 'rgba(255,255,255,.75)' : 'rgba(150,212,238,.45)') },
    gold:    { top: plate(['#ffd94f', '#ffcf33', '#fff0a0'], '#d89a1a', '#b97a0e'), side: plate(['#f8c22e', '#efb41f', '#ffe27a'], '#b97a0e', '#9c640a') },
    lantern: { glow: '#ffcf5a', top: plate(['#ffe89a', '#ffdf7a', '#fff6cf'], '#c98a14', '#c98a14'),
               side: (x, y) => x === 0 || x === 7 || y === 0 || y === 7 ? '#a86c10' : (x === 3 || x === 4) && y > 1 && y < 6 ? '#ffffff' : '#ffdf7a' },
    diamond: { top: facet('#c9fff4', '#8ff0e0', '#5fdccb', '#35b3ab'), side: facet('#8ff0e0', '#5fdccb', '#3cc2b6', '#1f8f8d') },
    beacon:  { glow: '#6ff5e2', top: art(['tttttttt', 'tccccccT', 'tcwwwwcT', 'tcwwwwcT', 'tcwwwwcT', 'tcwwwwcT', 'tccccccT', 'tTTTTTTT'], { t: '#8ff0e0', T: '#1f8f8d', c: '#5fdccb', w: '#ffffff' }),
               side: art(['tttttttt', 'tcccccct', 'tcwccwct', 'tccwwcct', 'tccwwcct', 'tcwccwct', 'tcccccct', 'TTTTTTTT'], { t: '#5fdccb', T: '#1f8f8d', c: '#3cc2b6', w: '#ffffff' }) },
    /* Landscape only. */
    soil:    { top: soil, side: soil },
    clay:    { top: strata(['#ecc877', '#e2bb66'], ['#d9a957', '#cf9d4c'], ['#c48a42', '#b87f3a']), side: strata(['#dcae5c', '#d2a250'], ['#cf9d4c', '#c48f42'], ['#b87f3a', '#c48a42']) },
    sand:    { top: mix('#f6d88d', '#efcd7c', '#fbe2a0'), side: strata(['#ecc877', '#e2bb66'], ['#d9a957', '#cf9d4c'], ['#c48a42', '#b87f3a']) },
    water:   { glass: true, top: mix('#4db8e8', '#62c4ee', '#4db8e8'), side: mix('#3799c9', '#2f8cbb') },
    trunk:   { top: mix('#b98a58', '#a97a4a'), side: (x, y, n) => x % 3 === 0 ? '#6f4a2c' : n > 0.7 ? '#93653d' : '#845834' },
    leaf:    { top: mix('#4e9e3f', '#5fb04a', '#458f39'), side: mix('#3f8636', '#37782f', '#4a9440') },
    pine:    { top: mix('#2f7d5b', '#3a8d68', '#297050'), side: mix('#256449', '#1f573f', '#2d7054') },
    moss:    { top: mix('#4d9a55', '#3f8a49', '#5aa85f'), side: (x, y, n) => y === 0 || (y === 1 && n > 0.5) ? '#3f8a49' : soil(x, y, n) },
    cactus:  { top: plate(['#5aa84e', '#66b558', '#8fd07c'], '#3c7f38', '#e9f5c8'), side: (x, y) => x % 3 === 1 ? '#73c064' : (x + y) % 5 === 0 ? '#e9f5c8' : '#4a9443' },
    cave:    { top: mix('#5a5f85', '#50557a', '#656a92'), side: (x, y, n) => n > 0.85 ? '#7b80aa' : y % 4 === 3 ? '#3b3f5f' : '#4a4e70' },
    crystal: { glow: '#5fe0d0', top: facet('#eafffb', '#b5fff2', '#7df0e0', '#3cc2b6'), side: facet('#b5fff2', '#7df0e0', '#4fd3c6', '#1f9c97') },
    basalt:  { top: mix('#4a3640', '#3f2d36', '#56404a'), side: (x, y, n) => x % 4 === 3 ? '#2a1c24' : n > 0.85 ? '#7b3a35' : '#382630' },
    lava:    { glow: '#ff8c2e', top: mix('#ff9a2e', '#ffb84a', '#ff7a1f', '#ffd76a'), side: mix('#ff7a1f', '#f0591a', '#ff9a2e') },
    plank:   { top: (x, y, n) => y % 4 === 3 ? '#8a5c34' : n > 0.8 ? '#d3a36c' : '#c49159', side: (x, y, n) => y % 4 === 3 ? '#70482a' : '#a87646' },
    rail:    { top: (x, y) => y === 1 || y === 6 ? '#e3eaef' : x % 3 === 1 && y > 0 && y < 7 ? '#7d5230' : null }
  };

  const tex = {};
  function texture(look, face) {
    const key = look + '.' + face;
    if (!tex[key]) {
      let seed = 7; for (const ch of key) seed = (seed * 31 + ch.charCodeAt(0)) | 0;
      tex[key] = paint(seed, looks[look][face] || (() => null));
    }
    return tex[key];
  }

  /* One cube, drawn once per size and kept. hw is half the tile's width. */
  const HIGH = 1.12;                       // cube height compared with hw
  const cubes = {};
  function cube(look, hw) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const key = look + '@' + hw + 'x' + dpr;
    if (cubes[key]) return cubes[key];
    const h = hw * HIGH, c = document.createElement('canvas');
    c.width = Math.ceil(hw * 2 * dpr); c.height = Math.ceil((hw + h) * dpr);
    const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    const face = (name, ax, ay, bx, by, ox, oy, shade) => {
      g.setTransform(ax / T * dpr, ay / T * dpr, bx / T * dpr, by / T * dpr, ox * dpr, oy * dpr);
      g.drawImage(texture(look, name), 0, 0);
      if (shade) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = shade; g.fillRect(0, 0, T, T); g.globalCompositeOperation = 'source-over'; }
    };
    if (looks[look].side) {
      face('side', hw, hw / 2, 0, h, 0, hw / 2, looks[look].glow ? null : 'rgba(20,16,48,.10)');
      face('side', hw, -hw / 2, 0, h, hw, hw, looks[look].glow ? 'rgba(90,30,0,.10)' : 'rgba(20,16,48,.32)');
    }
    face('top', hw, hw / 2, -hw, hw / 2, hw, 0, null);
    return (cubes[key] = c);
  }

  BQ.blocks = {
    T, HIGH, looks, texture, cube,
    /* What you earn, and the two looks each one can be built as. */
    kinds: [
      { id: 'dirt',    name: 'Dirt',    looks: [['grass', 'Grass'], ['garden', 'Garden']] },
      { id: 'stone',   name: 'Stone',   looks: [['stone', 'Stone'], ['bricks', 'Bricks']] },
      { id: 'iron',    name: 'Iron',    looks: [['iron', 'Iron'], ['window', 'Window']] },
      { id: 'gold',    name: 'Gold',    looks: [['gold', 'Gold'], ['lantern', 'Lantern']] },
      { id: 'diamond', name: 'Diamond', looks: [['diamond', 'Diamond'], ['beacon', 'Beacon']] }
    ],
    kindOf(look) { return this.kinds.find(k => k.looks.some(l => l[0] === look)); },

    /* Screen position of the top corner of cell (x, y, z). */
    at: (x, y, z, hw) => [(x - y) * hw, (x + y) * hw / 2 - z * hw * HIGH],

    /* Draws the cube whose cell is (x, y, z), with (ox, oy) as the world's origin. */
    draw(g, look, x, y, z, hw, ox, oy) {
      const [sx, sy] = this.at(x, y, z + 1, hw);
      g.drawImage(cube(look, hw), ox + sx - hw, oy + sy, hw * 2, hw + hw * HIGH);
    },
    glow(g, look, x, y, z, hw, ox, oy, size) {
      const col = looks[look].glow; if (!col) return;
      const [sx, sy] = this.at(x, y, z + 1, hw), cx = ox + sx, cy = oy + sy + hw * 0.9, r = hw * (size || 3.2);
      const f = g.createRadialGradient(cx, cy, 0, cx, cy, r);
      f.addColorStop(0, col + '66'); f.addColorStop(1, col + '00');
      g.globalCompositeOperation = 'lighter'; g.fillStyle = f; g.fillRect(cx - r, cy - r, r * 2, r * 2); g.globalCompositeOperation = 'source-over';
    },

    /* A small cube picture for buttons and reward lists. */
    icon(look, size) {
      const hw = size / 2, c = document.createElement('canvas'), dpr = Math.min(window.devicePixelRatio || 1, 2);
      const h = hw + hw * HIGH;
      c.width = size * dpr; c.height = Math.ceil(h * dpr); c.className = 'cube';
      c.style.width = size + 'px'; c.style.height = Math.ceil(h) + 'px';
      c.getContext('2d').drawImage(cube(look, hw), 0, 0, c.width, c.height);
      c.setAttribute('aria-hidden', 'true');
      return c;
    }
  };
})();

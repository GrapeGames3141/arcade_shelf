/* Block textures, the list of building blocks, and the isometric renderer.
   Every texture is an 8 x 8 grid painted by the code below: there are no image files.
   A look is { top, side } for a cube, or { sprite } for a small thing that stands on a block.
   glass: you can see through it. glow: the colour it shines at night. */
(function () {
  const T = 8;

  /* painter(x, y, noise) returns a colour for each of the 64 pixels, or nothing for see-through. */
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
  /* Draws a picture from rows of letters. A letter with no colour is see-through. */
  const art = (rows, key) => (x, y, n) => { const k = key[rows[y][x]]; return typeof k === 'function' ? k(x, y, n) : k; };
  const both = f => ({ top: f, side: f });

  /* Soil in layers, darker as it goes down. */
  const strata = (a, b, c) => (x, y, n) => { const band = y < 3 ? a : y < 6 ? b : c; return band[n > 0.72 ? 1 : 0]; };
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
  /* Boards four pixels tall, with staggered joints. c = [wood, light, dark, seam] */
  const planks = c => (x, y, n) => y % 4 === 3 ? c[3] : (x + (y >> 2) * 4) % 8 === 7 ? c[2] : n > 0.82 ? c[1] : n < 0.12 ? c[2] : c[0];
  const bark = c => (x, y, n) => x % 3 === 0 ? c[2] : n > 0.7 ? c[1] : c[0];
  const rings = c => (x, y) => { const d = Math.max(Math.abs(x - 3.5), Math.abs(y - 3.5)); return d > 3 ? c[0] : Math.floor(d) % 2 ? c[1] : c[2]; };
  const wool = c => (x, y, n) => (x + 2 * y) % 4 === 0 ? (n > 0.5 ? c[2] : c[0]) : n > 0.85 ? c[1] : c[0];

  const GRASS = ['#7cc142', '#6bb038', '#8fd150'];
  const OAK = ['#c49159', '#d3a36c', '#a87646', '#8a5c34'], SPRUCE = ['#7a5232', '#8c6340', '#634228', '#4b311d'];
  const WOOL = {
    wool_white: ['#e9ecef', '#ffffff', '#cdd3da'], wool_red: ['#b83a32', '#d0574e', '#952b25'],
    wool_yellow: ['#e8bd2c', '#f7d75a', '#c69a1c'], wool_blue: ['#3456b0', '#5274cc', '#26418a'],
    wool_black: ['#2b2b34', '#3e3e4a', '#1b1b21'], wool_purple: ['#7c46b8', '#9b68d4', '#5d318f']
  };

  const COB = ['aab.cccd', 'aab.cccd', 'a..ec.dd', '.ffee.dd', 'gff.ehh.', 'gg.iihh.', 'g.jii..k', '.jj.kkkk'];
  const cobble = (x, y, n) => {
    const ch = COB[y][x], sh = ['#8f97a5', '#7d8594', '#a3aab6'], k = ch.charCodeAt(0);
    return ch === '.' ? '#5c6372' : n > 0.86 ? sh[(k + 1) % 3] : sh[k % 3];
  };
  const door = art(['FFFFFFFF', 'FpGGGGpF', 'FpGGGGpF', 'FppssppF', 'FppssphF', 'FppssppF', 'FppssppF', 'FFFFFFFF'],
    { F: '#5e3d22', p: (x, y, n) => n > 0.7 ? '#c4915a' : '#b5824c', s: '#8a5c34', G: '#bfe6f5', h: '#ffd04a' });
  const BOOKS = ['#b8433a', '#3a5fb8', '#3f8f4a', '#d9b13a', '#c9742e', '#7a4fb0'];
  const shelf = (x, y, n) => {
    if (y === 0 || y === 4 || y === 7) return n > 0.7 ? '#d3a36c' : '#b5824c';
    if ((y < 4 && (x === 3 || (x === 6 && y === 1))) || (y > 4 && (x === 1 || (x === 5 && y === 5)))) return '#3b2a1a';
    return BOOKS[(x * 5 + (y < 4 ? 0 : 3)) % BOOKS.length];
  };
  const haySide = (x, y, n) => y === 2 || y === 5 ? (x % 2 ? '#8a3b22' : '#a5482b') : x % 2 ? (n > 0.5 ? '#d6b03f' : '#e3c15a') : n > 0.6 ? '#f0d475' : '#e3c15a';
  const hayTop = (x, y, n) => x === 2 || x === 5 ? (y % 2 ? '#8a3b22' : '#a5482b') : n > 0.6 ? '#f0d475' : n < 0.2 ? '#c9a23a' : '#e3c15a';
  const stoneSide = (x, y, n) => n > 0.82 ? '#6d778a' : (y % 4 === 3 ? '#747e91' : n > 0.4 ? '#8b95a7' : '#818b9d');
  const mossy = (x, y, n) => n > 0.45 && (x * 3 + y * 5) % 7 < 3 ? (n > 0.8 ? '#7dbb5a' : '#5a9a44') : stoneSide(x, y, n);
  const sandTop = mix('#efd893', '#e8cf86', '#f3dd9b', '#e8cf86');
  const sandSide = (x, y, n) => y === 0 ? '#f6e3a6' : y === 1 ? '#ead18a' : y === 7 ? '#c9a55f' : y === 4 ? '#d6b46e' : n > 0.75 ? '#efd690' : '#e4c67c';
  const carved = art(['LLLLLLLL', 'L......L', 'L..dd..L', 'L.d..d.L', 'L.d..d.L', 'L..dd..L', 'L......L', 'LLLLLLLL'],
    { L: '#d1b06a', '.': (x, y, n) => n > 0.7 ? '#efd690' : '#e6cb82', d: '#a9843f' });
  const terra = (x, y, n) => n > 0.93 ? '#9f5230' : n > 0.6 ? '#c97447' : '#bf6a3f';
  const tile = art(['bbbwwbbb', 'bbwddwbb', 'bwdbbdwb', 'wdbwwbdw', 'wdbwwbdw', 'bwdbbdwb', 'bbwddwbb', 'bbbwwbbb'], { b: '#2f7fc4', d: '#1d4f8c', w: '#f2f6fa' });
  const slate = (x, y, n) => n > 0.92 ? '#5d6170' : y % 3 === 1 && n > 0.45 ? '#2e313b' : n > 0.5 ? '#41454f' : '#393c46';
  const copper = (x, y, n) => x === 0 || y === 0 ? '#e9a46a' : x === 7 || y === 7 ? '#8f4f26' : n > 0.92 ? '#4fb39a' : n > 0.7 ? '#d98a55' : '#c8743c';
  const magma = art(['.c....c.', '.cc..cc.', '..cCcc..', '...C....', '..cC....', 'cc..cc..', '.....cc.', '....c..c'],
    { '.': (x, y, n) => n > 0.6 ? '#5a2418' : '#45190f', c: '#ff8c2e', C: '#ffd06a' });
  const obsid = (x, y, n) => (x === 1 && y === 1) || (x === 5 && y === 4) ? '#8a6ac0' : n > 0.88 ? '#4b2b6e' : n > 0.5 ? '#24182f' : '#1b1224';
  const marble = (x, y, n) => x + y === 5 || (x + y === 6 && n > 0.5) || (x - y === 3 && n > 0.55) ? '#c4c1bb' : n > 0.8 ? '#ffffff' : '#efede6';
  const glowb = (x, y, n) => n > 0.82 ? '#fff3c2' : ((x >> 1) + (y >> 1)) % 2 ? '#ffd65a' : '#eeb23a';
  const cap = art(['rrrrrrrr', 'rwwrrrrr', 'rwwrrwwr', 'rrrrrwwr', 'rrwrrrrr', 'rwwwrrrr', 'rrwrrrwr', 'rrrrrrrr'],
    { r: (x, y, n) => x === 7 || y === 7 ? '#a52a24' : n > 0.85 ? '#d94a3f' : '#c8342c', w: '#f6efe6' });

  const looks = {
    /* Cubes you can build with */
    grass:   { top: mix(...GRASS, GRASS[0]), side: (x, y, n) => y === 0 || (y === 1 && n > 0.45) ? GRASS[n > 0.5 ? 1 : 0] : soil(x, y, n) },
    stone:   { top: mix('#98a2b3', '#8b95a7', '#a6b0bf'), side: stoneSide },
    planks:  both(planks(OAK)),
    oaklog:  { top: rings(['#6f4a2c', '#c49159', '#d9b07a']), side: bark(['#845834', '#93653d', '#6f4a2c']) },
    glass:   { glass: true, ...both((x, y) => x % 7 === 0 || y % 7 === 0 ? 'rgba(225,242,250,.9)' : (x - y === 2 || x - y === 3) && x > 1 && x < 7 ? 'rgba(255,255,255,.75)' : 'rgba(185,228,245,.28)') },
    cobble:  both(cobble),
    door:    { top: planks(OAK), side: door },
    redbrick: { top: brick(['#b5523b', '#a8472f'], '#d8c4ad'), side: brick(['#a8472f', '#9a3f29'], '#cbb59c') },
    hay:     { top: hayTop, side: haySide },
    garden:  { top: art(['ggggpggg', 'gwggggyg', 'ggggggyg', 'gggpgggg', 'gyggggwg', 'ggggpggg', 'gpgggggg', 'ggggyggw'], { g: mix(...GRASS), p: '#ff6f91', w: '#ffffff', y: '#ffd84d' }),
               side: (x, y, n) => y < 2 ? GRASS[n > 0.5 ? 1 : 0] : soil(x, y, n) },
    sprucelog: { top: rings(['#3b2819', '#7a5232', '#9a6c44']), side: bark(['#4f3523', '#5e4130', '#3b2819']) },
    spruce:  both(planks(SPRUCE)),
    leaf:    { top: mix('#4e9e3f', '#5fb04a', '#458f39'), side: mix('#3f8636', '#37782f', '#4a9440') },
    mossy:   both(mossy),
    bookshelf: { top: planks(OAK), side: shelf },
    bricks:  { top: brick(['#a3acba', '#949eae'], '#6b7486'), side: brick(['#8d97a8', '#7f899b'], '#5a6375') },
    pine:    { top: mix('#2f7d5b', '#3a8d68', '#297050'), side: mix('#256449', '#1f573f', '#2d7054') },
    capblock: both(cap),
    sand:    { top: mix('#f6d88d', '#efcd7c', '#fbe2a0'), side: strata(['#ecc877', '#e2bb66'], ['#d9a957', '#cf9d4c'], ['#c48a42', '#b87f3a']) },
    sandstone: { top: sandTop, side: sandSide },
    carved:  { top: sandTop, side: carved },
    cactus:  { top: plate(['#5aa84e', '#66b558', '#8fd07c'], '#3c7f38', '#e9f5c8'), side: (x, y) => x % 3 === 1 ? '#73c064' : (x + y) % 5 === 0 ? '#e9f5c8' : '#4a9443' },
    terracotta: both(terra),
    tile:    both(tile),
    gold:    { top: plate(['#ffd94f', '#ffcf33', '#fff0a0'], '#d89a1a', '#b97a0e'), side: plate(['#f8c22e', '#efb41f', '#ffe27a'], '#b97a0e', '#9c640a') },
    water:   { glass: true, top: mix('#4db8e8', '#62c4ee', '#4db8e8'), side: mix('#3799c9', '#2f8cbb') },
    slate:   both(slate),
    slatebrick: { top: brick(['#4a4e5c', '#434756'], '#2b2e38'), side: brick(['#434756', '#3d404e'], '#26282f') },
    iron:    { top: plate(['#dfe6ec', '#d3dbe3', '#f4f8fa'], '#a3afbb', '#8593a1'), side: plate(['#c9d3dc', '#bcc7d1', '#e3eaef'], '#8e9ba8', '#7a8896') },
    copper:  both(copper),
    lantern: { glow: '#ffcf5a', top: plate(['#ffe89a', '#ffdf7a', '#fff6cf'], '#c98a14', '#c98a14'),
               side: (x, y) => x === 0 || x === 7 || y === 0 || y === 7 ? '#a86c10' : (x === 3 || x === 4) && y > 1 && y < 6 ? '#ffffff' : '#ffdf7a' },
    window:  { glass: true, top: (x, y) => x % 7 === 0 || y % 7 === 0 ? '#c9d3dc' : 'rgba(170,225,245,.45)',
               side: (x, y) => x % 7 === 0 || y % 7 === 0 ? '#b4c0cb' : (x + y === 6 || x + y === 7 ? 'rgba(255,255,255,.75)' : 'rgba(150,212,238,.45)') },
    crystal: { glow: '#c79bff', top: facet('#f3e8ff', '#dcc4ff', '#b48cf2', '#8a5fd0'), side: facet('#dcc4ff', '#b48cf2', '#9466d8', '#6a3fae') },
    diamond: { top: facet('#c9fff4', '#8ff0e0', '#5fdccb', '#35b3ab'), side: facet('#8ff0e0', '#5fdccb', '#3cc2b6', '#1f8f8d') },
    basalt:  { top: mix('#4a3640', '#3f2d36', '#56404a'), side: (x, y, n) => x % 4 === 3 ? '#2a1c24' : n > 0.85 ? '#7b3a35' : '#382630' },
    emberbrick: { top: brick(['#6e2a2f', '#61242a'], '#2c1418'), side: brick(['#61242a', '#55202a'], '#241014') },
    magma:   { glow: '#ff6a1a', ...both(magma) },
    obsidian: both(obsid),
    marble:  both(marble),
    glowblock: { glow: '#ffd24a', ...both(glowb) },
    lava:    { glow: '#ff8c2e', top: mix('#ff9a2e', '#ffb84a', '#ff7a1f', '#ffd76a'), side: mix('#ff7a1f', '#f0591a', '#ff9a2e') },
    beacon:  { glow: '#6ff5e2', top: art(['tttttttt', 'tccccccT', 'tcwwwwcT', 'tcwwwwcT', 'tcwwwwcT', 'tcwwwwcT', 'tccccccT', 'tTTTTTTT'], { t: '#8ff0e0', T: '#1f8f8d', c: '#5fdccb', w: '#ffffff' }),
               side: art(['tttttttt', 'tcccccct', 'tcwccwct', 'tccwwcct', 'tccwwcct', 'tcwccwct', 'tcccccct', 'TTTTTTTT'], { t: '#5fdccb', T: '#1f8f8d', c: '#3cc2b6', w: '#ffffff' }) },

    /* Small things that stand on a block */
    flowers: { sprite: art(['........', '..r.....', '.rYr..w.', '..r..wYw', '..g...w.', '.gg..g..', '..g.gg..', '..ggg...'], { r: '#e8453c', Y: '#ffd84d', w: '#ffffff', g: '#4c9a3c' }) },
    torch:   { glow: '#ffb347', sprite: art(['...oo...', '..oyyo..', '..yWWy..', '...kk...', '...kk...', '...kk...', '...kk...', '...kk...'], { o: '#ff8c2e', y: '#ffd04a', W: '#fff7d0', k: '#7a5230' }) },
    mushroom: { sprite: art(['........', '..rrrr..', '.rwrrwr.', 'rrrrrrrr', '..cccc..', '...cc...', '...cc...', '..cccc..'], { r: '#d23a2f', w: '#fff4e6', c: '#eadcc0' }) },
    bush:    { sprite: art(['........', '.b...b..', '..b.b..b', 'b..bb.b.', '.b..bB..', '..B.b...', '...bb...', '...b....'], { b: '#8a6a3a', B: '#a6844a' }) },
    glowshroom: { glow: '#5fe0d0', sprite: art(['........', '.ttt....', 'tTTTt...', '..s..tt.', '..s.tTTt', '..s...s.', '.ss...s.', '..s..ss.'], { t: '#5fe0d0', T: '#c8fff6', s: '#9fd8d0' }) },

    /* Landscape only: the map and the quest scenery */
    soil:    both(soil),
    clay:    { top: strata(['#ecc877', '#e2bb66'], ['#d9a957', '#cf9d4c'], ['#c48a42', '#b87f3a']), side: strata(['#dcae5c', '#d2a250'], ['#cf9d4c', '#c48f42'], ['#b87f3a', '#c48a42']) },
    trunk:   { top: mix('#b98a58', '#a97a4a'), side: (x, y, n) => x % 3 === 0 ? '#6f4a2c' : n > 0.7 ? '#93653d' : '#845834' },
    moss:    { top: mix('#4d9a55', '#3f8a49', '#5aa85f'), side: (x, y, n) => y === 0 || (y === 1 && n > 0.5) ? '#3f8a49' : soil(x, y, n) },
    cave:    { top: mix('#5a5f85', '#50557a', '#656a92'), side: (x, y, n) => n > 0.85 ? '#7b80aa' : y % 4 === 3 ? '#3b3f5f' : '#4a4e70' },
    rail:    { top: (x, y) => y === 1 || y === 6 ? '#e3eaef' : x % 3 === 1 && y > 0 && y < 7 ? '#7d5230' : null }
  };
  for (const [id, c] of Object.entries(WOOL)) looks[id] = both(wool(c));
  looks.plank = looks.planks;

  /* Everything you can build with. value: 1 common, 2 uncommon, 3 rare (rare blocks come a few at a time).
     The level that unlocks each one is set in the quest file (each level's `unlock`). */
  const LIST = [
    ['grass', 'Grass', 'basics', 1], ['stone', 'Stone', 'basics', 1], ['planks', 'Oak planks', 'basics', 1],
    ['oaklog', 'Oak log', 'plains', 1], ['glass', 'Glass', 'plains', 1], ['cobble', 'Cobblestone', 'plains', 1], ['door', 'Oak door', 'plains', 2],
    ['redbrick', 'Red bricks', 'plains', 1], ['flowers', 'Flowers', 'plains', 1], ['wool_white', 'White wool', 'plains', 1], ['hay', 'Hay bale', 'plains', 1],
    ['garden', 'Flower grass', 'plains', 1], ['torch', 'Torch', 'plains', 2],
    ['sprucelog', 'Spruce log', 'forest', 1], ['spruce', 'Spruce planks', 'forest', 1], ['leaf', 'Leaves', 'forest', 1], ['mossy', 'Mossy stone', 'forest', 1],
    ['mushroom', 'Red mushroom', 'forest', 2], ['bookshelf', 'Bookshelf', 'forest', 2], ['bricks', 'Stone bricks', 'forest', 1], ['pine', 'Pine needles', 'forest', 1],
    ['wool_red', 'Red wool', 'forest', 1], ['capblock', 'Mushroom block', 'forest', 2],
    ['sand', 'Sand', 'desert', 1], ['sandstone', 'Sandstone', 'desert', 1], ['carved', 'Carved sandstone', 'desert', 2], ['cactus', 'Cactus', 'desert', 1],
    ['terracotta', 'Terracotta', 'desert', 1], ['wool_yellow', 'Yellow wool', 'desert', 1], ['tile', 'Blue tile', 'desert', 2], ['bush', 'Dry bush', 'desert', 1],
    ['gold', 'Gold block', 'desert', 3], ['water', 'Water', 'desert', 2],
    ['slate', 'Dark slate', 'cave', 1], ['slatebrick', 'Slate bricks', 'cave', 1], ['iron', 'Iron block', 'cave', 2], ['copper', 'Copper block', 'cave', 2],
    ['wool_blue', 'Blue wool', 'cave', 1], ['glowshroom', 'Glow mushroom', 'cave', 2], ['lantern', 'Lantern', 'cave', 2], ['window', 'Iron window', 'cave', 1],
    ['crystal', 'Crystal', 'cave', 3], ['diamond', 'Diamond block', 'cave', 3],
    ['basalt', 'Basalt', 'lava', 1], ['emberbrick', 'Ember bricks', 'lava', 1], ['magma', 'Magma', 'lava', 2], ['obsidian', 'Volcanic glass', 'lava', 2],
    ['wool_black', 'Black wool', 'lava', 1], ['marble', 'Marble', 'lava', 2], ['glowblock', 'Glow block', 'lava', 2], ['wool_purple', 'Purple wool', 'lava', 1],
    ['lava', 'Lava', 'lava', 2], ['beacon', 'Beacon', 'lava', 3]
  ].map(([id, name, group, value]) => ({ id, name, group, value }));
  const GROUPS = [['basics', 'Basics'], ['plains', 'Plains'], ['forest', 'Forest'], ['desert', 'Desert'], ['cave', 'Cave'], ['lava', 'Lava']];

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
    T, HIGH, looks, texture, cube, list: LIST, groups: GROUPS,
    get: id => LIST.find(b => b.id === id),
    isSprite: look => !!(looks[look] && looks[look].sprite),

    /* Screen position of the corner (x, y) at height z. */
    at: (x, y, z, hw) => [(x - y) * hw, (x + y) * hw / 2 - z * hw * HIGH],

    /* Where a small standing thing in cell (x, y, z) is drawn: [left, top, right, bottom]. */
    spriteBox(x, y, z, hw, ox, oy) {
      const [sx, sy] = this.at(x + 0.5, y + 0.5, z, hw), s = hw * 1.4, cx = ox + sx, base = oy + sy + hw * 0.18;
      return [cx - s / 2, base - s, cx + s / 2, base];
    },

    /* Draws whatever is in cell (x, y, z), with (ox, oy) as the world's origin. */
    draw(g, look, x, y, z, hw, ox, oy) {
      if (looks[look].sprite) {
        const r = this.spriteBox(x, y, z, hw, ox, oy);
        g.imageSmoothingEnabled = false;
        g.drawImage(texture(look, 'sprite'), r[0], r[1], r[2] - r[0], r[3] - r[1]);
        return;
      }
      const [sx, sy] = this.at(x, y, z + 1, hw);
      g.drawImage(cube(look, hw), ox + sx - hw, oy + sy, hw * 2, hw + hw * HIGH);
    },
    /* A soft light around a glowing block. strength is a two-digit hex alpha. */
    glow(g, look, x, y, z, hw, ox, oy, size, strength) {
      const col = looks[look].glow; if (!col) return;
      let cx, cy;
      if (looks[look].sprite) { const b = this.spriteBox(x, y, z, hw, ox, oy); cx = (b[0] + b[2]) / 2; cy = b[1] + (b[3] - b[1]) * 0.2; }
      else { const [sx, sy] = this.at(x, y, z + 1, hw); cx = ox + sx; cy = oy + sy + hw * 0.9; }
      const r = hw * (size || 3.2), f = g.createRadialGradient(cx, cy, 0, cx, cy, r);
      f.addColorStop(0, col + (strength || '66')); f.addColorStop(1, col + '00');
      g.globalCompositeOperation = 'lighter'; g.fillStyle = f; g.fillRect(cx - r, cy - r, r * 2, r * 2); g.globalCompositeOperation = 'source-over';
    },
    /* A texture for the little chips that fly out on a correct answer. */
    chip: look => texture(look, looks[look].sprite ? 'sprite' : 'side'),

    /* A small picture of a block for buttons and reward lists. */
    icon(look, size) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2), c = document.createElement('canvas'), g = c.getContext('2d');
      c.className = 'cube'; c.setAttribute('aria-hidden', 'true');
      if (looks[look].sprite) {
        c.width = c.height = Math.round(size * dpr); c.style.width = c.style.height = size + 'px';
        g.imageSmoothingEnabled = false; g.drawImage(texture(look, 'sprite'), 0, 0, c.width, c.height);
        return c;
      }
      const hw = size / 2, h = hw + hw * HIGH;
      c.width = Math.round(size * dpr); c.height = Math.ceil(h * dpr);
      c.style.width = size + 'px'; c.style.height = Math.ceil(h) + 'px';
      g.drawImage(cube(look, hw), 0, 0, c.width, c.height);
      return c;
    }
  };
})();

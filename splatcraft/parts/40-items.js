/* =========================================================================
   Rules, part 1: things you can hold, make and build. Parts 40 to 58 are the
   game's rules and never touch the page, so test players can run them in Node.
   HOOK is how the rules ask the page for sound, sparks and messages.
   ========================================================================= */
const DAY_PART = .66, DAY_SECS = 960;                     // a day is 16 minutes; two thirds of it is light
const HOOK = { snd() { }, fx() { }, toast() { }, gain() { }, hurt() { }, shake() { }, quest() { }, journal() { }, music() { }, changed() { }, ending() { }, say() { } };

/* type: mat (earth, by volume), res, tool, food, arrow, armour, lamp */
const ITEMS = {}, ITEM_LIST = [];
(function () {
  const def = (key, name, type, o) => { const it = Object.assign({ key, name, type, max: type === 'mat' ? 400 : type === 'tool' || type === 'armour' || type === 'lamp' ? 1 : 200 }, o); ITEMS[key] = it; ITEM_LIST.push(it); };
  for (const [k, m] of [['soil', 'DIRT'], ['sand', 'SAND'], ['gravel', 'GRAVEL'], ['clay', 'CLAY'], ['snow', 'SNOW'], ['redrock', 'REDROCK'], ['stone', 'STONE'], ['slate', 'SLATE'], ['basalt', 'BASALT'], ['heartrock', 'HEARTROCK'], ['brick', 'BRICK']]) def(k, MATS[MT[m]].name, 'mat', { mat: MT[m] });
  def('stick', 'Sticks', 'res', { tip: 'Lie about under trees. Three from a log, too.' }); def('wood', 'Wood', 'res', { tip: 'Fell a tree with an axe.' }); def('fibre', 'Fibre', 'res', { tip: 'Pull up ferns, bushes and reeds.' }); def('rope', 'Rope', 'res'); def('flint', 'Flint', 'res', { tip: 'Dark, shiny stones on the ground, and in gravel.' });
  def('coal', 'Coal', 'res', { tip: 'Black seams in stone. Or burn wood in a kiln.' }); def('copperore', 'Copper ore', 'res', { tip: 'Green lumps in stone.' }); def('ironore', 'Iron ore', 'res', { tip: 'Rusty lumps in slate, below about 15 m, and high in the mountains.' }); def('emberore', 'Ember ore', 'res', { tip: 'Glows in the black basalt, below about 35 m.' });
  def('copperbar', 'Copper bar', 'res'); def('ironbar', 'Iron bar', 'res'); def('emberbar', 'Ember bar', 'res'); def('crystal', 'Crystal', 'res', { tip: 'Grows in deep caves.' }); def('hide', 'Hide', 'res'); def('wool', 'Wool', 'res'); def('silk', 'Spider silk', 'res'); def('meat', 'Raw meat', 'res', { tip: 'Cook it. Or offer it to a wolf that is not angry.', use: 'feed' });
  def('livingclay', 'Living clay', 'res', { tip: 'Left behind by mudkins.' }); def('heartroot', 'Heartroot', 'res', { tip: 'Left behind by rootlings.' }); def('corestone', 'Core stone', 'res', { tip: 'The middle of a cragback.' }); def('shard', 'Singing shard', 'res', { tip: 'Left behind by shardlings.' });
  def('berries', 'Berries', 'food', { heal: 8, eat: .7 }); def('mushroom', 'Mushrooms', 'food', { heal: 5, eat: .7 }); def('herb', 'Mendwort', 'food', { heal: 12, eat: .9 }); def('roast', 'Roast meat', 'food', { heal: 35, eat: 1.1 }); def('stew', 'Forest stew', 'food', { heal: 55, eat: 1.3, buff: 'swift', secs: 90, tip: 'You also run faster for a while.' }); def('draught', 'Mending draught', 'food', { heal: 80, eat: .8, tip: 'Heals a lot, and quickly.' }); def('tonic', 'Stone tonic', 'food', { heal: 25, eat: .8, buff: 'tough', secs: 120, tip: 'You take a third less harm for two minutes.' });
  def('arrow', 'Arrows', 'arrow', { dmg: 0 }); def('emberarrow', 'Ember arrows', 'arrow', { dmg: 14, fire: 1 });
  const T = ['Flint', 'Copper', 'Iron', 'Ember'];
  /* bite: size of one bite (m); dmg against living things; rate: seconds a swing */
  T.forEach((t, i) => {
    def('pick' + (i + 1), t + ' pickaxe', 'tool', { tool: 'pick', tier: i + 1, dmg: [7, 10, 14, 21][i], rate: [.56, .50, .46, .40][i], bite: [.52, .60, .66, .78][i] });
    def('axe' + (i + 1), t + ' axe', 'tool', { tool: 'axe', tier: i + 1, dmg: [8, 12, 17, 25][i], rate: [.62, .56, .52, .46][i], chop: [1, 1.6, 2.3, 4][i] });
    if (i < 3) def('shovel' + (i + 1), t + ' shovel', 'tool', { tool: 'shovel', tier: i + 1, dmg: [6, 9, 13][i], rate: [.52, .46, .40][i], bite: [.86, .98, 1.12][i] });
    def('blade' + (i + 1), i ? t + ' blade' : 'Flint knife', 'tool', { tool: 'blade', tier: i + 1, dmg: [10, 15, 22, 33][i], rate: [.42, .46, .46, .44][i] });
  });
  def('bow', 'Bow', 'tool', { tool: 'bow', tier: 1, dmg: 22, rate: .3, tip: 'Hold to draw, let go to shoot. Needs arrows.' });
  def('hand', 'Hands', 'tool', { tool: 'hand', tier: 0, dmg: 4, rate: .45, bite: .42, hidden: 1 });
  def('torchitem', 'Torch', 'lamp', { max: 60, light: [1.0, .50, .20], r: 12, k: 5.2, dmg: 6, rate: .5, fire: 1, tool: 'torch', tip: 'Hold it for light, or press the right button to plant it. Nothing rises out of lit ground.' });
  def('lantern', 'Crystal lantern', 'lamp', { light: [.70, .93, 1.0], r: 28, k: 5.0, worn: 1, tip: 'Hangs from your belt and lights your way with both hands free.' });
  def('armour1', 'Hide coat', 'armour', { tier: 1, cut: .16 }); def('armour2', 'Copper mail', 'armour', { tier: 2, cut: .30 }); def('armour3', 'Iron mail', 'armour', { tier: 3, cut: .44 }); def('armour4', 'Ember mail', 'armour', { tier: 4, cut: .56 });
  for (const [k, n, tip] of [['sealclay', 'Clay seal', 'Every bite you take out of the land is a third bigger.'], ['sealroot', 'Root seal', 'You can jump again in the air.'], ['sealstone', 'Stone seal', 'You have 25 more health and take a fifth less harm.']]) def(k, n, 'seal', { max: 1, tip });
  def('heart', 'Heart of the land', 'seal', { max: 1, tip: 'Shaping the land costs you nothing now.' });
})();
const HAND = ITEMS.hand;

/* at: '' in your hands, bench, kiln, anvil, fire */
const RECIPES = [];
(function () {
  const r = (out, n, need, at, tab) => RECIPES.push({ out, n, need, at: at || '', tab });
  r('pick1', 1, { flint: 3, stick: 2 }, '', 'Tools'); r('axe1', 1, { flint: 2, stick: 2 }, '', 'Tools'); r('shovel1', 1, { flint: 2, stick: 2 }, '', 'Tools'); r('blade1', 1, { flint: 2, stick: 1 }, '', 'Fight');
  r('torchitem', 3, { stick: 2, fibre: 2 }, '', 'Tools'); r('rope', 1, { fibre: 3 }, '', 'Make'); r('stick', 3, { wood: 1 }, '', 'Make');
  r('bow', 1, { stick: 4, rope: 2 }, 'bench', 'Fight'); r('arrow', 10, { stick: 3, flint: 2 }, 'bench', 'Fight'); r('armour1', 1, { hide: 6, rope: 2 }, 'bench', 'Fight');
  r('pick2', 1, { copperbar: 4, wood: 2 }, 'bench', 'Tools'); r('axe2', 1, { copperbar: 3, wood: 2 }, 'bench', 'Tools'); r('shovel2', 1, { copperbar: 3, wood: 2 }, 'bench', 'Tools'); r('blade2', 1, { copperbar: 4, wood: 1 }, 'bench', 'Fight'); r('armour2', 1, { copperbar: 8, hide: 2 }, 'bench', 'Fight');
  r('brick', 8, { clay: 8, coal: 1 }, 'kiln', 'Smelt'); r('coal', 2, { wood: 2 }, 'kiln', 'Smelt'); r('copperbar', 1, { copperore: 2, coal: 1 }, 'kiln', 'Smelt'); r('ironbar', 1, { ironore: 2, coal: 1 }, 'kiln', 'Smelt'); r('emberbar', 1, { emberore: 2, coal: 1 }, 'kiln', 'Smelt');
  r('pick3', 1, { ironbar: 4, wood: 2 }, 'anvil', 'Tools'); r('axe3', 1, { ironbar: 3, wood: 2 }, 'anvil', 'Tools'); r('shovel3', 1, { ironbar: 3, wood: 2 }, 'anvil', 'Tools'); r('blade3', 1, { ironbar: 5, wood: 1 }, 'anvil', 'Fight'); r('armour3', 1, { ironbar: 9, hide: 2 }, 'anvil', 'Fight'); r('lantern', 1, { ironbar: 2, crystal: 3 }, 'anvil', 'Tools');
  r('pick4', 1, { emberbar: 4, ironbar: 2, corestone: 1 }, 'anvil', 'Tools'); r('axe4', 1, { emberbar: 3, ironbar: 2, heartroot: 1 }, 'anvil', 'Tools'); r('blade4', 1, { emberbar: 5, ironbar: 2, livingclay: 1 }, 'anvil', 'Fight'); r('armour4', 1, { emberbar: 7, ironbar: 4, silk: 3 }, 'anvil', 'Fight'); r('emberarrow', 10, { emberbar: 1, stick: 3 }, 'anvil', 'Fight');
  r('roast', 1, { meat: 1 }, 'fire', 'Cook'); r('stew', 1, { mushroom: 2, meat: 1, herb: 1 }, 'fire', 'Cook'); r('draught', 1, { herb: 3, berries: 3 }, 'fire', 'Cook'); r('tonic', 1, { corestone: 1, herb: 2, mushroom: 1 }, 'fire', 'Cook');
})();
const STATION = { '': 'your hands', bench: 'a workbench', kiln: 'a kiln', anvil: 'an anvil', fire: 'a campfire' };

/* ---- pieces you can build. box: [cx, cy, cz, half x, half y, half z, tilt about x]; snap: points that find each other ---- */
const PIECES = {}, PIECE_LIST = [];
(function () {
  const def = (key, name, tab, cost, o) => { const p = Object.assign({ key, name, tab, cost, box: [], snap: [], r: 2.2 }, o); PIECES[key] = p; PIECE_LIST.push(p); };
  const W = .09, S = .2, c4 = (y, z) => [[-1, y, z || 0], [1, y, z || 0]], wallSnap = [...c4(0), ...c4(2), [0, 0, 0], [0, 2, 0]], flSnap = [[-1, 0, -1], [1, 0, -1], [-1, 0, 1], [1, 0, 1], [0, 0, -1], [0, 0, 1], [-1, 0, 0], [1, 0, 0]];
  def('floor', 'Timber floor', 'Timber', { wood: 2 }, { box: [[0, .02, 0, 1, .10, 1]], snap: flSnap }); def('wall', 'Timber wall', 'Timber', { wood: 2 }, { box: [[0, 1, 0, 1, 1, W]], snap: wallSnap }); def('halfwall', 'Low wall', 'Timber', { wood: 1 }, { box: [[0, .5, 0, 1, .5, W]], snap: [...c4(0), ...c4(1), [0, 0, 0], [0, 1, 0]] });
  def('window', 'Window wall', 'Timber', { wood: 2 }, { box: [[0, .4, 0, 1, .4, W], [0, 1.8, 0, 1, .2, W], [-.8, 1.2, 0, .2, .4, W], [.8, 1.2, 0, .2, .4, W]], snap: wallSnap }); def('doorway', 'Doorway', 'Timber', { wood: 2 }, { box: [[-.78, 1, 0, .22, 1, W], [.78, 1, 0, .22, 1, W], [0, 1.97, 0, .6, .05, W]], snap: wallSnap });
  def('door', 'Door', 'Timber', { wood: 2 }, { box: [[0, .96, 0, .55, .95, .05]], snap: [[-.56, 0, 0], [.56, 0, 0], [0, 0, 0]], door: 1, dsnap: 1 }); def('gable', 'Half gable', 'Timber', { wood: 1 }, { box: [[.42, .22, 0, .58, .22, W], [.72, .66, 0, .28, .24, W]], snap: [...c4(0), [1, 1, 0], [0, 0, 0]] });
  def('roof', 'Thatched roof', 'Timber', { wood: 1, fibre: 2 }, { box: [[0, .55, 0, 1.02, .09, 1.18, -.4636]], snap: [[-1, 0, 1], [1, 0, 1], [-1, 1, -1], [1, 1, -1], [0, 0, 1], [0, 1, -1]] }); def('ridge', 'Roof ridge', 'Timber', { wood: 1, fibre: 1 }, { box: [[0, .02, 0, 1.02, .10, .35]], snap: [...c4(0), [0, 0, 0]] });
  def('post', 'Post', 'Timber', { wood: 1 }, { box: [[0, 1, 0, .11, 1, .11]], snap: [[0, 0, 0], [0, 2, 0]] }); def('beam', 'Beam', 'Timber', { wood: 1 }, { box: [[0, .02, 0, 1, .10, .10]], snap: [...c4(0), [0, 0, 0]] }); def('stairs', 'Timber stairs', 'Timber', { wood: 3 }, { box: [[0, .93, 0, .96, .10, 1.40, -.7854]], snap: [[-1, 0, 1], [1, 0, 1], [-1, 2, -1], [1, 2, -1], [0, 0, 1], [0, 2, -1]] });
  def('ladder', 'Ladder', 'Timber', { wood: 1 }, { box: [[0, 1, .02, .3, 1, .05]], snap: [[0, 0, 0], [0, 2, 0]], climb: 1 }); def('fence', 'Fence', 'Timber', { wood: 1 }, { box: [[0, .55, 0, 1, .55, .06]], snap: [...c4(0)] }); def('gate', 'Gate', 'Timber', { wood: 1 }, { box: [[0, .5, 0, .94, .5, .05]], snap: [...c4(0)], door: 1 });
  for (const [m, n, cst] of [['stone', 'Stone', 'stone'], ['brick', 'Brick', 'brick']]) {
    def(m + 'wall', n + ' wall', 'Masonry', { [cst]: 5 }, { box: [[0, 1, 0, 1, 1, S]], snap: wallSnap }); def(m + 'arch', n + ' arch', 'Masonry', { [cst]: 4 }, { box: [[-.82, 1, 0, .18, 1, S], [.82, 1, 0, .18, 1, S], [0, 1.88, 0, .64, .12, S]], snap: wallSnap }); def(m + 'floor', n + ' floor', 'Masonry', { [cst]: 4 }, { box: [[0, 0, 0, 1, .14, 1]], snap: flSnap });
    def(m + 'pillar', n + ' pillar', 'Masonry', { [cst]: 3 }, { box: [[0, 1, 0, .24, 1, .24]], snap: [[0, 0, 0], [0, 2, 0]] }); def(m + 'stairs', n + ' stairs', 'Masonry', { [cst]: 6 }, { box: [[0, .86, 0, .98, .18, 1.40, -.7854]], snap: [[-1, 0, 1], [1, 0, 1], [-1, 2, -1], [1, 2, -1], [0, 0, 1], [0, 2, -1]] });
  }
  def('battlement', 'Battlement', 'Masonry', { stone: 3 }, { box: [[0, .25, 0, 1, .25, S], [-.7, .75, 0, .3, .25, S], [.7, .75, 0, .3, .25, S]], snap: [...c4(0), [0, 0, 0]] });
  def('workbench', 'Workbench', 'Home', { wood: 8 }, { box: [[0, .45, 0, .95, .45, .45]], at: 'bench', r: 1.6 }); def('campfire', 'Campfire', 'Home', { wood: 3, stick: 3 }, { box: [[0, .1, 0, .42, .12, .42]], at: 'fire', lamp: [0, 250, .55], r: 1.4, fire: 1 }); def('kiln', 'Kiln', 'Home', { clay: 16, stone: 8 }, { box: [[0, .62, 0, .62, .62, .62], [0, 1.45, -.15, .24, .35, .24]], at: 'kiln', lamp: [0, 170, .5], r: 1.8, fire: 2 }); def('anvil', 'Anvil', 'Home', { copperbar: 5, stone: 8 }, { box: [[0, .38, 0, .5, .38, .28]], at: 'anvil', r: 1.4 });
  def('bed', 'Bed', 'Home', { wood: 6, fibre: 8 }, { box: [[0, .26, 0, .55, .26, 1.05]], bed: 1, r: 1.8 }); def('chest', 'Chest', 'Home', { wood: 6 }, { box: [[0, .34, 0, .5, .34, .32]], chest: 24, r: 1.4 }); def('torch', 'Standing torch', 'Home', { torchitem: 1 }, { box: [], lamp: [0, 255, 1.3], r: .8, fire: 3, wallish: 1 }); def('lamp', 'Crystal lamp', 'Home', { crystal: 2, ironbar: 1 }, { box: [[0, .9, 0, .1, .9, .1]], lamp: [1, 255, 1.7], r: 1 });
  def('table', 'Table', 'Home', { wood: 3 }, { box: [[0, .74, 0, .9, .05, .5]], r: 1.6 }); def('bench', 'Seat', 'Home', { wood: 2 }, { box: [[0, .22, 0, .7, .22, .2]], r: 1.4 }); def('shelf', 'Shelf', 'Home', { wood: 2 }, { box: [[0, 1.2, 0, .7, .04, .18]], r: 1.2, wallish: 2 }); def('rug', 'Rug', 'Home', { wool: 3 }, { box: [], r: 1.6 }); def('waystone', 'Marker stone', 'Home', { stone: 6 }, { box: [[0, .8, 0, .28, .8, .2]], way: 1, r: 1.2 });
  def('sapling', 'Tree sapling', 'Garden', { stick: 2 }, { grow: 1, r: .6 }); def('berrybush', 'Berry bush', 'Garden', { berries: 4 }, { grow: 2, r: .8 }); def('herbs', 'Mendwort bed', 'Garden', { herb: 2, soil: 2 }, { grow: 3, r: .6 });
})();
/* free shapes made of the land itself. ext = half sizes used for the frame round it */
const box3 = (x, y, z, a, b, c) => { const p = Math.abs(x) - a, q = Math.abs(y) - b, r = Math.abs(z) - c; return Math.hypot(Math.max(p, 0), Math.max(q, 0), Math.max(r, 0)) + Math.min(Math.max(p, q, r), 0); };
const SHAPES = [
  { key: 'lump', name: 'Lump', r: 1.2, sdf: (x, y, z) => Math.hypot(x, y - .1, z) - .7 },
  { key: 'wall', name: 'Wall', r: 2.4, sdf: (x, y, z) => box3(x, y - 1.1, z, 1.1, 1.2, .30) },
  { key: 'slab', name: 'Slab', r: 1.9, sdf: (x, y, z) => box3(x, y - .1, z, 1.15, .28, 1.15) },
  { key: 'pillar', name: 'Pillar', r: 2.7, sdf: (x, y, z) => Math.max(Math.hypot(x, z) - .42, Math.abs(y - 1.2) - 1.4) },
  { key: 'arch', name: 'Arch', r: 3.0, sdf: (x, y, z) => Math.max(box3(x, y - 1.35, z, 1.55, 1.45, .36), -Math.min(box3(x, y - .5, z, .8, .8, 2), Math.max(Math.hypot(x, y - 1.3) - .8, Math.abs(z) - 2))) },
  { key: 'ramp', name: 'Ramp', r: 2.4, sdf: (x, y, z) => Math.max(box3(x, y - .5, z, 1.1, 1.0, 1.4), (y - .25 + z * .72) * .8) },
  { key: 'dome', name: 'Dome', r: 3.6, sdf: (x, y, z) => Math.max(Math.abs(Math.hypot(x, y, z) - 2.7) - .33, -y - .3) },
  { key: 'smooth', name: 'Smooth', r: 1.8, smooth: 1, sdf: (x, y, z) => Math.hypot(x, y, z) - 1.5 },
  { key: 'cut', name: 'Cut away', r: 1.3, cut: 1, sdf: (x, y, z) => Math.hypot(x, y, z) - .8 },
];

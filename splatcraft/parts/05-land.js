/* =========================================================================
   Core part 2: the stuff the land is made of.
   hard = the tool level needed to bite it (0 hands, 1 flint, 2 copper, 3 iron, 4 ember, 9 never)
   ========================================================================= */
const CELL = 0.5, CS = 16, CW = 8;                 // grid step (m), grid steps per column, column width (m)
const YMIN = -64, YH = 128, NYP = 256;             // world floor (m), world height (m), grid points per column going up
const SEA = 0;                                     // water level (m)
const UNIT = 0.25;                                 // one piece of material = 0.25 cubic metres
const MT = {};
const MATS = [];
(function () {
  const def = (key, name, hard, col, o) => { const id = MATS.length; MT[key] = id; MATS.push(Object.assign({ id, key, name, hard, col, item: key.toLowerCase(), snd: 'stone' }, o)); };
  def('AIR', 'Air', 9, [0, 0, 0]);
  def('SOIL', 'Soil', 0, [.345, .265, .185], { snd: 'dirt' });                                   // untouched soil grows grass
  def('DIRT', 'Soil', 0, [.345, .265, .185], { item: 'soil', snd: 'dirt' });                      // soil that has been dug or placed stays bare
  def('SAND', 'Sand', 0, [.70, .60, .42], { snd: 'sand' });
  def('GRAVEL', 'Gravel', 0, [.50, .47, .43], { snd: 'gravel' });
  def('CLAY', 'Clay', 0, [.58, .42, .31], { snd: 'mud' });
  def('PEAT', 'Peat', 0, [.20, .15, .10], { item: 'soil', snd: 'mud' });
  def('SNOW', 'Snow', 0, [.90, .94, 1.0], { snd: 'snow' });
  def('REDROCK', 'Redrock', 1, [.70, .36, .21]);
  def('STONE', 'Stone', 1, [.47, .46, .44]);
  def('SLATE', 'Slate', 2, [.31, .37, .43]);
  def('BASALT', 'Basalt', 3, [.27, .255, .285]);                      // darker than this and a deep cave is only crystals in the black
  def('HEARTROCK', 'Heartrock', 4, [.38, .135, .165]);
  def('COAL', 'Coal', 1, [.07, .07, .08], { ore: 1 });
  def('COPPER', 'Copper ore', 1, [.24, .56, .42], { item: 'copperore', ore: 1 });
  def('IRON', 'Iron ore', 2, [.55, .33, .22], { item: 'ironore', ore: 1 });
  def('EMBER', 'Ember ore', 3, [1.0, .38, .10], { item: 'emberore', ore: 1 });
  def('BRICK', 'Brick', 1, [.60, .29, .20]);
  def('SEALROCK', 'Sealstone', 9, [.22, .25, .31]);                                          // nothing bites it
  def('BEDROCK', 'Bedrock', 9, [.12, .11, .13]);
  def('MOSSY', 'Mossy stone', 1, [.33, .37, .25], { item: 'stone' });
})();
const TIER_NAMES = ['bare hands', 'a flint pickaxe', 'a copper pickaxe', 'an iron pickaxe', 'an ember pickaxe'];
const isEarth = m => m >= MT.SOIL && m <= MT.SNOW;  // a shovel is right for these

/* the kinds of country */
const BIO = { MEADOW: 0, FOREST: 1, HIGH: 2, CANYON: 3, FEN: 4, LAKE: 5 };
const BIO_NAMES = ['Meadow', 'Forest', 'Highlands', 'Red Canyon', 'Fen', 'Lakeland'];
const NB = 6;
/* what the ground scatter can be */
const PR = {};
const PROPS = [];
(function () {
  const def = (key, o) => { const id = PROPS.length; PR[key] = id; PROPS.push(Object.assign({ id, key }, o)); };
  def('NONE', {});
  def('OAK', { tree: 1, rad: .34, wood: 10, hp: 5 });
  def('BIRCH', { tree: 1, rad: .22, wood: 7, hp: 4 });
  def('PINE', { tree: 1, rad: .30, wood: 11, hp: 5 });
  def('WILLOW', { tree: 1, rad: .42, wood: 11, hp: 6 });
  def('DEADTREE', { tree: 1, rad: .24, wood: 5, hp: 3 });
  def('JUNIPER', { tree: 1, rad: .24, wood: 5, hp: 3 });
  def('BUSH', { rad: 0 });
  def('BERRY', { use: 1 });
  def('FERN', {});
  def('REED', { use: 1 });
  def('HERB', { use: 1 });
  def('MUSHROOM', { use: 1 });
  def('GLOWCAP', { use: 1, light: 1 });
  def('STICKS', { use: 1 });
  def('FLINT', { use: 1 });
  def('PEBBLES', { use: 1 });
  def('CRYSTAL', { use: 1, light: 1, rad: .3 });
  def('LOG', { use: 1 });
  def('STUMP', {});
  def('CACTUS', { rad: .25 });
  def('BONES', {});
  def('SAPLING', {});
  def('ROOTS', {});
  def('STALAG', {});
})();

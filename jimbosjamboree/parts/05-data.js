// Parts, prices, junk, words. No page calls: the balance tests read this in Node.
// Every part has an upside and a downside. go = pull, top = top speed, grip, mud = pull off the track, mass, tough, cool, turn
const SLOTS = ['eng', 'tire', 'frame', 'exh', 'seat', 'odd'];
const SLOTN = { eng: 'ENGINE', tire: 'TIRES', frame: 'FRAME', exh: 'EXHAUST', seat: 'SEAT', odd: '"WHAT IS THAT?"' };
const PARTS = {
  eng: {
    stock: { n: 'Stock 12-horse', d: 'It runs. Mostly.', p: 0 },
    nogov: { n: 'No-governor 12', d: 'Coffee can for an air filter. Revs till it cries.', p: 190, go: 1.12, top: 1.07, cool: .90, up: 'Quicker', dn: 'Runs warm' },
    vtwin: { n: "Dead motorcycle's V-twin", d: 'The rest of the bike is in a pond.', p: 420, go: 1.24, top: 1.14, mass: 1.04, cool: .86, up: 'Big pull', dn: 'Runs hot' },
    saws: { n: 'Chainsaw choir', d: 'Six saws, one belt, zero hearing.', p: 360, go: 1.36, top: 1.06, cool: .98, tough: .92, up: 'Wild off the line', dn: 'Shakes itself loose' },
    v8: { n: 'Pickup V8 that barely fits', d: 'Hood not included. Hood not possible.', p: 760, go: 1.36, top: 1.27, mass: 1.24, cool: .66, turn: .94, up: 'Stupid fast', dn: 'Heavy, overheats' }
  },
  tire: {
    stock: { n: 'Bald turfs', d: 'More sidewall than tread.', p: 0 },
    snow: { n: 'Snow tires and dog chain', d: 'For snow. We do not have snow.', p: 130, grip: 1.07, mud: 1.18, top: .985, up: 'Bites in mud', dn: 'A bit slow' },
    slick: { n: 'Golf cart slicks', d: 'Borrowed. From a golf cart. That was moving.', p: 220, grip: 1.15, mud: .84, top: 1.03, up: 'Glued to dirt', dn: 'Hopeless in tall grass' },
    lugs: { n: 'Tractor lugs', d: 'Chews a shortcut wherever you point it.', p: 260, grip: 1.07, mud: 1.55, top: .975, mass: 1.04, up: 'Cuts across fields', dn: 'Lower top speed' },
    mud: { n: 'Truck mudders', d: 'Trimmed to fit with a chainsaw.', p: 380, grip: 1.15, mud: 1.38, mass: 1.08, go: .97, tough: 1.1, up: 'Grip everywhere', dn: 'Heavy' }
  },
  frame: {
    stock: { n: 'Factory frame', d: 'Rust holding hands with rust.', p: 0 },
    bed: { n: 'Bed-frame braces', d: 'Brass headboard for a bumper. Springs included.', p: 120, tough: 1.28, mass: 1.04, up: 'Takes a hit', dn: 'A little heavy' },
    skillet: { n: 'Skillet armor', d: 'Cast iron and two road signs. Seasoned.', p: 250, tough: 1.6, mass: 1.09, up: 'Very hard to hurt', dn: 'Heavy' },
    cage: { n: 'Swing-set roll cage', d: 'The kids are grown. Mostly.', p: 300, tough: 1.42, grip: 1.04, mass: 1.05, wild: 1, up: 'Recovers fast from spins', dn: 'Heavy' },
    guard: { n: 'Guardrail special', d: 'Highway 9 will not miss it.', p: 410, tough: 1.5, mass: 1.17, ram: 1.55, go: .98, up: 'Rams like a bull', dn: 'Heavy' }
  },
  exh: {
    stock: { n: 'Rusted muffler', d: 'Technically present.', p: 0 },
    stove: { n: 'Stovepipe', d: 'Straight up, out of potato reach.', p: 110, go: 1.03, tater: 1, up: 'Potato-proof', dn: 'Looks like a cabin' },
    stack: { n: 'Tractor stack', d: 'The flapper is just for show. What a show.', p: 210, go: 1.05, top: 1.03, tater: 1, mass: 1.02, up: 'Breathes better, potato-proof', dn: 'Top-heavy' },
    duals: { n: 'Downspout duals', d: 'Off the church. The church has a leak now.', p: 240, go: 1.04, top: 1.05, cool: 1.12, up: 'Faster and cooler', dn: 'Easy to stuff' },
    organ: { n: 'Organ pipes', d: 'Hits a perfect D minor at full throttle.', p: 330, go: 1.10, top: 1.03, cool: 1.05, mass: 1.02, up: 'Strong and musical', dn: 'Easy to stuff' }
  },
  seat: {
    stock: { n: 'Torn vinyl seat', d: 'Foam included, some of it original.', p: 0 },
    lawn: { n: 'Lawn chair', d: 'Folds when you least want it to.', p: 60, mass: .93, go: 1.03, turn: 1.03, tough: .93, up: 'Light and nimble', dn: 'Flimsy' },
    toilet: { n: 'The throne', d: 'Porcelain. Do not ask where the plumbing went.', p: 90, mass: 1.03, bees: .5, up: 'Bees keep their distance', dn: 'Cold' },
    bass: { n: 'Bass boat seat', d: 'Holds you in like a fish on ice.', p: 230, turn: 1.08, grip: 1.05, up: 'Corners flat', dn: 'Squeaks' },
    recliner: { n: 'Recliner', d: 'Comfy enough to forgive anything.', p: 280, calm: .6, mass: 1.10, turn: .97, up: 'Shrugs off attacks faster', dn: 'Top-heavy' }
  },
  odd: {
    none: { n: 'Nothing back there', d: 'Suspiciously normal.', p: 0 },
    iron: { n: 'Ironing board wing', d: 'Downforce, floral.', p: 160, grip: 1.07, wing: 1, top: .99, up: 'Sticks at speed', dn: 'Catches wind' },
    blower: { n: 'Leaf blower supercharger', d: 'Blows air in instead of out. Science.', p: 300, go: 1.16, cool: .94, up: 'Shoves you out of corners', dn: 'Runs warm' },
    ac: { n: 'Window AC unit', d: 'Keeps the engine at a crisp 68.', p: 270, cool: 1.8, mass: 1.07, up: 'Never overheats', dn: 'Heavy' },
    zapper: { n: 'Bug zapper', d: 'Bees hate it. So do jumper cables, somehow.', p: 240, zap: 1, up: 'Kills bees, blocks cables', dn: 'Hums at you' },
    dish: { n: 'Satellite dish', d: 'Two channels and longer throws.', p: 220, aim: 1.5, top: .99, up: 'Throws lock on farther', dn: 'Catches wind' },
    plow: { n: 'Snow plow', d: 'Moves snow, traffic and grudges.', p: 340, ram: 1.7, tough: 1.12, mass: 1.10, plow: 1, up: 'Clears oil, shoves rivals', dn: 'Heavy' },
    crate2: { n: 'Second milk crate', d: 'Double the junk. Double the trouble.', p: 200, slots: 2, up: 'Carry two items', dn: 'Rattles' }
  }
};
const DEFKIT = () => ({ eng: 'stock', tire: 'stock', frame: 'stock', exh: 'stock', seat: 'stock', odd: 'none' });
const SYS = ['eng', 'tir', 'frm', 'exh'], SYSN = { eng: 'Engine', tir: 'Tires', frm: 'Frame', exh: 'Exhaust' };
// what each wounded system costs you, full price to mend, and what a roll of tape does for one race
const MEND = { eng: 1.5, tir: 1.0, frm: 1.15, exh: .7 }, TAPE$ = 18;
const PRIZE = [420, 320, 250, 200, 160, 130, 100, 80], POINTS = [15, 12, 10, 8, 6, 4, 2, 1];
const JUNK = {
  oil: { n: 'USED OIL', hit: 'SLICKED!', tip: 'Spins out whoever drives through it.' },
  hen: { n: 'CHICKEN CRATE', hit: 'CHICKENED!', tip: 'Feathers in the face. They cannot see.' },
  jump: { n: 'JUMPER CABLES', hit: 'DEAD BATTERY!', tip: 'Kills their engine. They have to yank the cord.' },
  tater: { n: 'POTATO', hit: 'TATER\u2019D!', tip: 'Get close behind and stuff a tailpipe.' },
  hive: { n: 'BEEHIVE', hit: 'STUNG!', tip: 'Bees follow them until they bump somebody else.' },
  hooch: { n: 'MOONSHINE', hit: 'HOOCH!', tip: 'Goes in the tank, not in you. Big push.' }
};
const JK = Object.keys(JUNK);
// front of the pack finds oil and potatoes; the back finds moonshine and cables
const LUCK = { oil: [3.2, 1.0], hen: [2.0, 2.0], jump: [.5, 2.4], tater: [2.6, 1.0], hive: [1.4, 2.0], hooch: [.35, 3.4] };
const DIFFS = {
  easy: { n: 'SUNDAY DRIVE', d: 'Rivals are polite. For them.', ai: .74, spd: .90, help: 1, pull: .10, aim: .35, aggr: .4, cash: 1.2, keep: .4, hurt: .55, rb: [4.0, 0] },
  mid: { n: 'SATURDAY NIGHT', d: 'The way Jimbo intended.', ai: .825, spd: .935, help: .65, pull: .08, aim: .62, aggr: .75, cash: 1, keep: .6, hurt: .8, rb: [3.0, .7] },
  hard: { n: 'BLOOD FEUD', d: 'They know what you did.', ai: .96, spd: .99, help: .2, pull: .02, aim: .88, aggr: 1.1, cash: .9, keep: .85, hurt: 1.1, rb: [1.3, 1] }
};
// ---- Jimbo
const SAY = {
  hello: ['Welcome to the finest parts store in three counties. Other two burned down.', 'Come on in. Mind the dog. And the floor. And that shelf.', 'If it ain\u2019t nailed down it\u2019s for sale. If it is, gimme a minute.'],
  back: ['You brought it back in one piece! Well. Fewer than ten.', 'I watched the whole thing. I had my eyes shut for most of it.', 'That smell? That\u2019s victory. Or your clutch.', 'Good news: I found your other wheel. Bad news: it\u2019s mine.'],
  win: ['First place! I told everybody you\u2019d lose. Cost me forty dollars.', 'You won! Drinks are on you. They\u2019re always on you.'],
  last: ['Last place builds character. You must be a delight by now.', 'Somebody had to be last. You did it best.'],
  ham: ['I whacked the worst of it straight. No charge. Thank the hammer.', 'It came in as two mowers. I made it one again. That part\u2019s free.', 'I kicked it till it looked right. The rest costs money.'],
  buy: ['Fine choice. I found it this morning.', 'That one\u2019s guaranteed for the length of my driveway.', 'Now that is quality. I nearly kept it.', 'You won\u2019t regret it. You won\u2019t have time.', 'Tighten that before you go. Or don\u2019t. I\u2019m not a doctor.'],
  poor: ['You\u2019re a little short. In the wallet, I mean.', 'I take cash, chickens, or a real good story.', 'Come back when you\u2019ve got money or something shiny.'],
  tape: ['Tape\u2019s good for one race. Maybe two if you don\u2019t breathe on it.', 'That\u2019ll hold. Don\u2019t quote me. Don\u2019t even mention me.', 'Doctors use this stuff. Not good ones.'],
  mend: ['Good as new. Newer than new. I don\u2019t know what new looks like.', 'Replaced it with one that\u2019s broken different.', 'All mended. Had three bolts left over, so that\u2019s extra strong.'],
  bin: ['No refunds, no questions, no eye contact.', 'It ran when I parked it. I parked it in a creek.', 'Could be gold. Could be a raccoon. Reach in.'],
  dud: ['Huh. It did run when I parked it.', 'Well, now you own that.'],
  good: ['Well I\u2019ll be. I didn\u2019t know that was in there.', 'Gimme that back. No? Fine.'],
  tips: ['Brakes just slow you down.', 'If it\u2019s smoking, it\u2019s thinking.', 'Loctite is for people with commitment issues.', 'Slide it round the corner. Let go late. It\u2019ll jump.', 'Tall grass slows you down once. Then you\u2019ve cut a shortcut.', 'Stovepipe goes up high. Potatoes don\u2019t.', 'Never race a woman in a church hat.', 'Bees? Go rub up on somebody.', 'Hot engine? Lift off a second. Or don\u2019t. I sell engines.', 'Righty tighty, lefty... run.']
};
const PA = {
  start: ['Ladies, gentlemen, and Wade: pull your cords!', 'Pull \u2019em, folks! Pull like it owes you money!'],
  flood: ['Somebody flooded it! That\u2019s what you get for being early.'],
  lead: ['{a} takes the lead! I did not see that coming. I was eating.', 'New leader: {a}!'],
  oil: ['{b} found the oil!', 'That\u2019s {a}\u2019s oil. {b} is wearing it.'], hen: ['{b} is now mostly chicken.', 'Those are {a}\u2019s hens! Were.'], jump: ['{a} just unplugged {b}!', '{b} is dead in the water. There\u2019s no water. You know what I mean.'], tater: ['{a} put a potato where the sun don\u2019t shine on {b}!', 'That\u2019s a good potato, wasted on {b}.'], hive: ['Bees on {b}! Nobody touch {b}!', '{a} threw bees. BEES!'], pass: ['{b} got {a}\u2019s bees! Tag, you\u2019re it!'],
  boom: ['There goes {b}\u2019s tailpipe!'], hot: ['{b} is cooking! Somebody bring eggs!'], last: ['Last lap! For the smart ones, that means one more.'], win: ['{a} wins it! Pay up, Earl!', '{a} takes it! What a jamboree!'], part: ['That was part of {b}!', '{b} is lighter now.'], jump0: ['{b} is flying! Mowers can\u2019t fly!']
};

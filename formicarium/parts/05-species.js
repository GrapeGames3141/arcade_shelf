// Species. One species per farm, picked at the start (the owner's rule: no mixing).
// Lengths are body length in mm. Colours are linear RGB. Shape numbers feed the mesh builder in 64-meshes.js.
const SPECIES = {
  harvester: {
    id: 'harvester', row: 0, name: 'Harvester ants', sci: 'Pogonomyrmex barbatus', plate: 'POGONOMYRMEX BARBATUS',
    pitch: 'The classic ant-farm ant. Deep shafts, flat chambers, and granaries full of seeds.',
    show: 'Seed granaries', subName: 'Layered desert sand', substrate: 'sand',
    waist: 2, cocoon: false, rough: 0.42, hair: 0.25,
    body: linRGB(124, 40, 22), gaster: linRGB(92, 27, 16), leg: linRGB(136, 50, 28), callow: linRGB(210, 168, 130),
    castes: {
      worker: { len: 6.4, vary: 0.07, head: 1.0, mand: 1.15, eye: 0.85, leg: 1.0, ant: 1.0, gas: 1.0, spines: 0.45, beard: 1 },
      queen: { len: 10.6, head: 1.05, mand: 1.0, eye: 0.9, leg: 0.95, ant: 0.95, gas: 1.3, spines: 0.35, beard: 1 },
    },
    speed: 16, dig: 1.0, foods: ['seeds', 'cricket', 'honey'],
    forage: { from: 6.5, to: 18.5 }, // day foragers
    start: { workers: 20, eggs: 10, larvae: 7, pupae: 5 },
  },
  leafcutter: {
    id: 'leafcutter', row: 1, name: 'Leafcutter ants', sci: 'Atta cephalotes', plate: 'ATTA CEPHALOTES',
    pitch: 'Farmers. They cut leaves, parade the pieces home and grow a fungus garden to eat.',
    show: 'Fungus garden', subName: 'Rainforest loam', substrate: 'loam',
    waist: 2, cocoon: false, rough: 0.78, hair: 0.15,
    body: linRGB(128, 60, 30), gaster: linRGB(108, 48, 24), leg: linRGB(138, 66, 34), callow: linRGB(214, 176, 138),
    castes: {
      minima: { len: 2.5, vary: 0.08, head: 1.0, mand: 0.9, eye: 0.7, leg: 1.15, ant: 1.1, gas: 0.8, spines: 0.8 },
      worker: { len: 6.2, vary: 0.12, head: 1.15, mand: 1.0, eye: 0.7, leg: 1.2, ant: 1.1, gas: 0.85, spines: 1.0 },
      major: { len: 11.8, vary: 0.08, head: 1.75, mand: 1.3, eye: 0.55, leg: 1.05, ant: 0.9, gas: 0.85, spines: 1.2, heart: 1 },
      queen: { len: 19.5, head: 1.25, mand: 1.0, eye: 0.6, leg: 0.95, ant: 0.85, gas: 1.5, spines: 0.9 },
    },
    speed: 12, dig: 0.9, foods: ['leaf', 'petals', 'apple'],
    forage: { from: 16, to: 9 }, // mostly evening and night
    start: { workers: 22, eggs: 12, larvae: 7, pupae: 5 },
  },
  honeypot: {
    id: 'honeypot', row: 2, name: 'Honeypot ants', sci: 'Myrmecocystus mexicanus', plate: 'MYRMECOCYSTUS MEXICANUS',
    pitch: 'Desert ants. Some workers become living honey jars that hang from the ceiling.',
    show: 'Repletes', subName: 'Red desert sand and caliche', substrate: 'desert',
    waist: 1, cocoon: true, rough: 0.38, hair: 0.2,
    body: linRGB(184, 118, 52), gaster: linRGB(128, 80, 40), leg: linRGB(196, 136, 70), callow: linRGB(232, 202, 160),
    castes: {
      worker: { len: 5.6, vary: 0.1, head: 1.0, mand: 0.9, eye: 1.45, leg: 1.25, ant: 1.2, gas: 0.95, spines: 0 },
      major: { len: 7.4, vary: 0.06, head: 1.12, mand: 1.0, eye: 1.35, leg: 1.2, ant: 1.1, gas: 1.0, spines: 0 },
      queen: { len: 10.2, head: 1.05, mand: 0.9, eye: 1.2, leg: 1.05, ant: 1.0, gas: 1.35, spines: 0 },
    },
    speed: 18, dig: 0.95, foods: ['sugarwater', 'honey', 'cricket'],
    forage: { from: 18, to: 7 }, // night and dusk
    start: { workers: 20, eggs: 10, larvae: 6, pupae: 5 },
  },
  carpenter: {
    id: 'carpenter', row: 3, name: 'Carpenter ants', sci: 'Camponotus pennsylvanicus', plate: 'CAMPONOTUS PENNSYLVANICUS',
    pitch: 'Big black ants that chew galleries through wood and push the sawdust out.',
    show: 'Wood galleries', subName: 'Soft cedar block', substrate: 'wood',
    waist: 1, cocoon: true, rough: 0.24, hair: 0.55,
    body: linRGB(20, 18, 17), gaster: linRGB(17, 15, 14), leg: linRGB(34, 26, 22), callow: linRGB(150, 120, 96),
    castes: {
      worker: { len: 7.0, vary: 0.08, head: 1.05, mand: 0.95, eye: 0.85, leg: 1.15, ant: 1.15, gas: 1.1, spines: 0 },
      major: { len: 11.8, vary: 0.06, head: 1.6, mand: 1.2, eye: 0.7, leg: 1.05, ant: 1.0, gas: 1.1, spines: 0, heart: 1 },
      queen: { len: 15.5, head: 1.15, mand: 1.0, eye: 0.85, leg: 1.0, ant: 1.0, gas: 1.45, spines: 0 },
    },
    speed: 14, dig: 0.75, foods: ['honey', 'cricket', 'apple'],
    forage: { from: 19, to: 6 },
    start: { workers: 16, eggs: 9, larvae: 6, pupae: 5 },
  },
};
const SPECIES_LIST = ['harvester', 'leafcutter', 'honeypot', 'carpenter'];

// Foods the keeper can put on the surface. kind: sugar (liquid, carried in the crop), protein (pieces), seed, leaf.
const FOODS = {
  seeds: { name: 'Seed mix', icon: 'seeds', kind: 'seed', amount: 26, note: 'Millet and grass seed. Carried to the granaries.' },
  cricket: { name: 'Cricket', icon: 'cricket', kind: 'protein', amount: 34, note: 'Protein for the larvae.' },
  honey: { name: 'Honey drop', icon: 'honey', kind: 'sugar', amount: 40, note: 'Sugar for the workers.' },
  sugarwater: { name: 'Sugar water', icon: 'sugarwater', kind: 'sugar', amount: 70, note: 'A feeder tube. Fills the repletes.' },
  leaf: { name: 'Bramble leaf', icon: 'leaf', kind: 'leaf', amount: 24, note: 'Cut up and fed to the fungus.' },
  petals: { name: 'Rose petals', icon: 'petals', kind: 'leaf', amount: 16, note: 'Pink pieces for the fungus garden.' },
  apple: { name: 'Apple slice', icon: 'apple', kind: 'sugar', amount: 36, note: 'Sweet juice for the workers.', noteBy: { leafcutter: 'Juice for the workers; pieces go to the fungus.' } },
};

// Behaviours the journal can record. Each one is ticked the first time it happens on screen while zoomed in.
const JOURNAL = [
  { id: 'dig', name: 'Digging', txt: 'A worker bites a pellet of substrate loose and carries it up and out.' },
  { id: 'spoil', name: 'Spoil heap', txt: 'Every pellet dug below ends up on the surface. The heap is the nest turned inside out.' },
  { id: 'troph', name: 'Trophallaxis', txt: 'Two ants share food mouth to mouth. Liquid food moves through the colony this way.' },
  { id: 'court', name: 'Royal court', txt: 'Workers stay around the queen, cleaning and feeding her.' },
  { id: 'lay', name: 'Egg laying', txt: 'The queen lays an egg. A nurse soon carries it to the egg pile.' },
  { id: 'nurse', name: 'Carrying brood', txt: 'Nurses move eggs, larvae and pupae to wherever the temperature and damp suit them.' },
  { id: 'feedlarva', name: 'Feeding larvae', txt: 'Only larvae can digest solid protein. Nurses feed them, and the larvae grow fast.' },
  { id: 'sort', name: 'Brood sorting', txt: 'Eggs, larvae and pupae are kept in separate piles.' },
  { id: 'eclose', name: 'A new worker', txt: 'A pupa sheds its last skin and a new worker walks off.' },
  { id: 'callow', name: 'Callow worker', txt: 'New workers are pale and soft for a few days before their armour darkens.' },
  { id: 'groom', name: 'Grooming', txt: 'Ants clean their antennae with a comb on each front leg, and clean each other.' },
  { id: 'antennate', name: 'Antennation', txt: 'Ants tap antennae when they meet. Each colony has its own scent.' },
  { id: 'trail', name: 'Recruitment trail', txt: 'A scout that finds food lays a scent trail home, and others follow it out.' },
  { id: 'undertaker', name: 'Undertakers', txt: 'Dead ants are carried out to the refuse pile, away from the brood.' },
  { id: 'midden', name: 'Refuse pile', txt: 'Waste goes to one spot outside. Keeping it away from the nest keeps disease out.' },
  { id: 'drink', name: 'Drinking', txt: 'After a misting, workers drink from droplets on the surface.' },
  { id: 'seedcarry', name: 'Seed harvest', sp: 'harvester', txt: 'Foragers carry seeds home one at a time.' },
  { id: 'granary', name: 'Granary', sp: 'harvester', txt: 'Seeds are stored dry in chambers near the top, then husked and chewed into food.' },
  { id: 'husk', name: 'Husks out', sp: 'harvester', txt: 'Seed husks are carried out to the refuse pile.' },
  { id: 'cut', name: 'Leaf cutting', sp: 'leafcutter', txt: 'A worker anchors a hind leg and saws a half-moon out of the leaf with its jaws.' },
  { id: 'parade', name: 'Leaf parade', sp: 'leafcutter', txt: 'Workers carry the pieces home held high over their heads.' },
  { id: 'hitch', name: 'Hitchhikers', sp: 'leafcutter', txt: 'The smallest workers ride on the leaf pieces, guarding the carrier from parasitic flies.' },
  { id: 'garden', name: 'Fungus garden', sp: 'leafcutter', txt: 'The leaves are chewed into a paste that feeds the fungus. The ants eat the fungus.' },
  { id: 'refuse', name: 'Spent garden', sp: 'leafcutter', txt: 'Old fungus is carried out to a separate refuse dump.' },
  { id: 'replete', name: 'Repletes', sp: 'honeypot', txt: 'Some workers hang from the ceiling and are filled until their abdomen is a living honey jar.' },
  { id: 'fillreplete', name: 'Filling a replete', sp: 'honeypot', txt: 'A forager passes nectar to a replete mouth to mouth.' },
  { id: 'nocturnal', name: 'Night foragers', sp: 'honeypot', txt: 'Honeypot ants forage at dusk and at night, when the desert is cool.' },
  { id: 'frass', name: 'Frass', sp: 'carpenter', txt: 'Carpenter ants do not eat wood. They chew it out and dump the sawdust outside.' },
  { id: 'gallery', name: 'Galleries', sp: 'carpenter', txt: 'Galleries follow the soft spring wood and leave the harder rings as walls.' },
  { id: 'major', name: 'Majors', sp: 'carpenter', txt: 'Big-headed majors guard the entrance and crush tough food.' },
  { id: 'cocoon', name: 'Cocoons', sp: ['honeypot', 'carpenter'], txt: 'These larvae spin a silk cocoon before they pupate. Nurses help the new worker cut its way out.' },
  { id: 'redlight', name: 'Red light', txt: 'Most ants cannot see red light, so under the red lamp they behave as if it were dark.' },
];

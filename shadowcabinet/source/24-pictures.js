// The pictures. p: pieces as [name, X, Y, row, turn, tip, fixed?] with X -8..8 and Y 0..10 on the paper; row 0 far, 1 middle, 2 near the lamp.
// Fixed pieces are clamped and show the way. pegs: extra empty rods. spare: things that do not belong. at: lamp notch. mv: how each piece moves once the shadow wakes.
const DRAWERS = [
  { n: 'The Garden', what: 'Turn', hint: 'Turn a piece and its shadow changes shape.' },
  { n: 'The Sea', what: 'Near and far', hint: 'Closer to the lamp makes a bigger shadow.' },
  { n: 'The Hills', what: 'Tip over', hint: 'Lay a piece on its side.' },
  { n: 'The Air', what: 'The lamp', hint: 'Slide the lamp. Near things shift more than far ones.' },
  { n: 'The Window', what: 'Colored glass', hint: 'Glass lets its own color through. Two colors on top of each other mix.' },
  { n: 'The Drawer at the Back', what: 'The end', hint: '' },
];
const PICTURES = [
  // ---- The Garden ----
  { d: 0, n: 'Rabbit', t: 'A rabbit looked up one night, and the moon was not there.', p: [['pear', 0, 2.9, 2, 0, 0, 1], ['ball', .5, 6.0, 1, 0, 0, 1], ['bead', -2.2, 1.5, 2, 0, 0, 1], ['leaf', -.4, 8.0, 1, 0, 0], ['leaf', 1.5, 8.0, 1, 0, 0]] },
  { d: 0, n: 'Cat', t: 'She asked the cat, who watches the moon for a living. “It went over the wall,” said the cat.', p: [['egg', 0, 3.0, 2, 0, 0, 1], ['ball', 0, 6.8, 1, 0, 0, 1], ['cone', -1.0, 7.9, 1, 0, 0], ['cone', 1.0, 7.9, 1, 0, 0], ['cane', 2.5, 2.6, 1, 4, 0]] },
  { d: 0, n: 'Snail', t: '“I saw it leave,” said the snail. “I am still turning round to look.”', p: [['leaf', .2, 1.0, 2, 0, 1, 1], ['spoon', 3.3, 2.7, 1, 2, 0, 1], ['cog', -.8, 4.0, 2, 0, 0], ['fork', 3.5, 4.4, 1, 0, 0]] },
  { d: 0, n: 'Swan', t: 'The swan had seen it pass. “It was going to sea,” she said. “It looked pale.”', p: [['crescent', -.6, 2.4, 2, 0, 0, 1], ['cane', 2.4, 4.6, 1, 4, 0], ['fan', -1.4, 3.8, 1, 0, 0]] },
  { d: 0, n: 'Cottage', t: 'So the rabbit packed a lunch and locked her door.', p: [['block', 0, 2.2, 2, 0, 0, 1], ['cone', 0, 5.6, 2, 0, 0, 1], ['candle', 1.6, 5.8, 1, 0, 0], ['leaf', 5.2, 2.6, 1, 0, 0], ['comb', -5.0, 1.3, 1, 0, 0]] },
  { d: 0, n: 'Sailboat', t: 'She borrowed a boat, and a leaf for a sail.', p: [['crescent', 0, 2.0, 2, 0, 0, 1], ['candle', -.2, 5.4, 1, 0, 0, 1], ['leaf', 1.5, 6.0, 2, 0, 0], ['leaf', -1.9, 5.3, 1, 0, 0], ['duck', 6.2, 1.2, 0, 4, 0]] },
  // ---- The Sea ----
  { d: 1, n: 'Two Ducks', t: 'First she met a duck, who was teaching a smaller duck to be a duck.', p: [['duck', -2.2, 3.0, 2, 0, 0], ['duck', 4.6, 2.0, 0, 0, 0]] },
  { d: 1, n: 'Whale', t: 'Then an island, which turned out to be a whale.', p: [['pear', 1.0, 3.0, 2, 0, 1, 1], ['heart', -4.4, 3.9, 1, 0, 1], ['fan', 1.9, 8.3, 0, 0, 0], ['duck', -5.6, 7.6, 0, 0, 0]] },
  { d: 1, n: 'Fish', t: '“Round? Shiny?” said the fish. “I ate something like that once.”', p: [['leaf', -1.6, 5.4, 2, 0, 1], ['heart', 3.6, 5.4, 1, 0, 3], ['leaf', 4.4, 2.0, 0, 0, 1], ['heart', 6.4, 2.0, 0, 0, 3], ['bead', -6.4, 7.4, 0, 0, 0]] },
  { d: 1, n: 'Lighthouse', t: 'The lighthouse was doing the moon’s work as well as its own, and wished to be paid for both.', p: [['bottle', 0, 3.6, 2, 0, 0, 1], ['cone', 3.6, 7.8, 2, 0, 1], ['cone', -3.6, 7.8, 2, 0, 3], ['dome', 0, .9, 1, 0, 0], ['bead', 0, 7.8, 2, 0, 0]] },
  { d: 1, n: 'Crab', t: 'The crab pointed both ways.', p: [['dome', 0, 3.6, 1, 0, 0, 1], ['comb', 0, 1.6, 2, 0, 0], ['wrench', -3.3, 5.0, 1, 0, 0], ['wrench', 3.3, 5.0, 1, 0, 0], ['pawn', -1.0, 5.4, 0, 0, 0, 1], ['pawn', 1.0, 5.4, 0, 0, 0, 1]] },
  { d: 1, n: 'Last Island', t: 'Past the last island the sea stopped, and the hills began.', p: [['dome', 0, .7, 1, 0, 0, 1], ['cane', .6, 4.2, 2, 0, 0], ['crescent', -.8, 7.3, 2, 0, 2], ['duck', 5.6, 1.1, 0, 4, 0], ['bead', -1.6, 6.2, 0, 0, 0]] },
  // ---- The Hills ----
  { d: 2, n: 'Night Train', t: 'She took the night train.', p: [['bottle', .6, 3.3, 2, 0, 3], ['block', -3.6, 4.6, 1, 0, 0, 1], ['cog', -3.2, 1.4, 0, 0, 0], ['cog', 1.6, 1.4, 0, 0, 0], ['cone', 1.9, 5.9, 0, 0, 2], ['ball', 3.6, 8.0, 0, 0, 0, 1]] },
  { d: 2, n: 'Elephant', t: 'It was driven by an elephant, who never forgets a station.', p: [['dome', -1.2, 5.3, 2, 0, 0], ['ball', 2.8, 5.8, 1, 0, 0], ['cane', 4.35, 4.3, 1, 0, 2], ['bottle', -3.0, 1.9, 1, 0, 2], ['bottle', .8, 1.9, 1, 0, 2], ['fork', -5.4, 4.6, 0, 2, 0]] },
  { d: 2, n: 'Castle', t: 'At the top of the line stood a castle with all its lamps out.', p: [['rook', -4.4, 3.4, 2, 0, 0, 1], ['rook', 4.4, 3.4, 2, 0, 0, 1], ['comb', 0, 2.4, 2, 0, 2], ['cone', 0, 6.0, 1, 0, 0], ['leaf', 1.2, 8.9, 0, 0, 3]] },
  { d: 2, n: 'Dragon', t: 'The dragon at the gate had not eaten the moon. It was tired of being asked.', p: [['egg', -.6, 3.1, 2, 0, 1], ['knight', 3.0, 5.4, 2, 0, 0], ['fan', -1.6, 6.8, 1, 0, 0], ['crescent', -5.2, 3.2, 1, 0, 0], ['cup', -1.6, 1.0, 0, 2, 0], ['cup', 1.0, 1.0, 0, 2, 0]] },
  { d: 2, n: 'King', t: 'The king had not seen the moon, but he had seen a rabbit, and that was enough for one day.', p: [['bell', 0, 3.0, 2, 0, 0], ['ball', 0, 6.9, 0, 0, 0], ['comb', 0, 8.6, 1, 0, 2], ['key', 3.9, 4.6, 1, 0, 0]] },
  { d: 2, n: 'Owl', t: '“Look higher,” said the owl.', p: [['egg', 0, 4.8, 2, 0, 0], ['crescent', 0, 7.7, 1, 0, 0], ['plank', 0, 1.0, 2, 0, 0], ['leaf', -4.6, 2.9, 0, 0, 0], ['bead', 4.4, 1.9, 0, 0, 0]] },
  // ---- The Air ----
  { d: 3, n: 'Balloon', t: 'So she went up.', at: 1, p: [['ball', 0, 6.6, 2, 0, 0], ['cup', 0, 1.6, 0, 2, 0], ['cone', 0, 3.5, 0, 0, 2], ['duck', 5.4, 7.4, 0, 0, 0]] },
  { d: 3, n: 'Goose', t: 'A goose flew along with her for a while and talked about the south.', at: -1, p: [['egg', -1.2, 4.8, 1, 0, 1], ['leaf', -1.6, 7.0, 2, 0, 0], ['spoon', 2.5, 5.3, 1, 0, 3], ['cone', 5.6, 5.4, 0, 0, 3], ['fan', -4.3, 4.7, 0, 0, 1]] },
  { d: 3, n: 'Rocket', t: 'The balloon would go no further. The rocket would.', at: 2, p: [['bottle', 0, 5.6, 2, 0, 0], ['fan', 0, 2.8, 1, 0, 0], ['leaf', 0, 1.2, 1, 0, 2]] },
  { d: 3, n: 'Dragonfly', t: 'A dragonfly passed, at that height, which surprised them both.', at: -2, p: [['spoon', .6, 4.8, 2, 2, 3], ['leaf', -.6, 7.4, 2, 0, 0], ['leaf', 1.9, 6.9, 1, 0, 0], ['leaf', -.6, 2.3, 2, 0, 2], ['leaf', 1.9, 2.8, 1, 0, 2]] },
  { d: 3, n: 'Star', t: 'She asked a star. It was quite small, close up, and rather shy.', at: 1, p: [['chair', -3.4, 2.7, 2, 0, 0], ['pawn', -2.6, 6.3, 0, 0, 0], ['leaf', -2.9, 8.1, 0, 0, 0], ['star', 3.4, 7.0, 1, 0, 0]] },
  { d: 3, n: 'Umbrella Man', t: '“Try downstairs,” said a man who was falling slowly past.', at: -1, p: [['crescent', 1.9, 8.0, 2, 0, 2], ['cane', 1.9, 5.6, 1, 0, 2], ['bell', -1.6, 2.6, 1, 0, 0], ['bead', -1.6, 5.4, 1, 0, 0], ['hat', -1.6, 6.8, 0, 0, 0]] },
  // ---- The Window: the eighth entry is the glass, r y b; without it the piece is solid ----
  { d: 4, n: 'Tulip', t: 'The house downstairs had colored windows. The first showed a flower she had missed on the way up.', p: [['heart', 0, 7.0, 2, 0, 0, 0, 'r'], ['candle', 0, 3.0, 1, 0, 0, 1], ['leaf', -1.9, 2.8, 1, 0, 0, 0, 'y'], ['leaf', -1.9, 2.8, 0, 0, 0, 0, 'b'], ['leaf', 1.9, 2.8, 1, 0, 0, 0, 'b'], ['leaf', 1.9, 2.8, 0, 0, 0, 0, 'y']] },
  { d: 4, n: 'Butterfly', t: 'The second, a butterfly, folded and put away for the winter.', p: [['candle', 0, 5.0, 1, 0, 0, 1], ['heart', -2.9, 6.6, 2, 0, 1, 0, 'r'], ['heart', 2.9, 6.6, 2, 0, 3, 0, 'r'], ['heart', -2.0, 3.0, 1, 0, 1, 0, 'y'], ['heart', 2.0, 3.0, 1, 0, 3, 0, 'y'], ['fork', 0, 8.2, 0, 0, 0]] },
  { d: 4, n: 'Parrot', t: 'In the third a parrot asked where the moon was, over and over, in her own voice.', p: [['ball', 1.0, 7.4, 1, 0, 0, 0, 'r'], ['leaf', .2, 4.8, 2, 0, 0, 0, 'r'], ['leaf', -.9, 4.6, 1, 0, 0, 0, 'b'], ['cone', 2.8, 7.2, 0, 0, 3, 0, 'y'], ['leaf', -.4, 1.8, 0, 0, 0, 0, 'y'], ['plank', 1.6, 2.6, 1, 0, 0, 1]] },
  { d: 4, n: 'Goldfish', t: 'The goldfish in the fourth had known the answer a moment ago.', p: [['egg', -.8, 4.8, 2, 0, 1, 0, 'y'], ['leaf', -.8, 4.8, 1, 0, 1, 0, 'r'], ['heart', 3.6, 4.8, 1, 0, 3, 0, 'r'], ['bead', -5.2, 7.0, 1, 0, 0, 0, 'b'], ['bead', -6.2, 8.6, 0, 0, 0, 0, 'b'], ['fork', 5.8, 1.7, 0, 0, 0, 1]] },
  { d: 4, n: 'Sundown', t: 'The fifth was the sun, going home without waiting for anybody.', p: [['ball', 0, 4.6, 2, 0, 0, 0, 'y'], ['star', 0, 4.6, 2, 0, 0, 0, 'r'], ['plank', 0, 2.4, 2, 0, 0, 0, 'b'], ['crescent', 4.4, 3.4, 0, 0, 0], ['leaf', 4.6, 4.9, 0, 0, 0]] },
  { d: 4, n: 'Lamp', t: 'And in the last window there was a light.', p: [['cone', 0, 6.6, 2, 0, 0, 0, 'y'], ['bell', 0, 7.0, 1, 0, 0, 0, 'r'], ['pear', 0, 2.6, 1, 0, 0], ['plank', 0, .7, 1, 0, 0]] },
  // ---- the secret drawer ----
  { d: 5, n: 'The Moon', t: 'The moon had not gone missing. It had taken a job.', p: [['crescent', 3.0, 6.4, 2, 0, 3], ['pear', -4.0, 1.9, 1, 0, 0], ['bead', -3.8, 4.4, 1, 0, 0], ['leaf', -4.2, 6.2, 0, 0, 0], ['leaf', -3.3, 6.2, 0, 0, 0], ['star', -.6, 8.6, 0, 0, 0]] },
];
if (typeof module !== 'undefined') module.exports = { DRAWERS, PICTURES };

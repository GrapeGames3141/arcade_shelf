// The six tales. text: [noun] (adjective) {very}. Adjectives must read well when missing, nouns when crowded.
// paths and slots: x -4..4, v 0 (spine) to 9 (far edge). slots: [x, v, raised]. waves: [type, how many, gap, wait, letters carried, path]
const PAPages = (() => {
  const P = [
    { id: 'breakfast', title: 'The Hen Who Followed Breakfast', start: 6, hp: 1.3, v: 1,
      text: 'Once upon a time, a [hen] lived beside an (enormous) castle. Every morning a [knight] carried a (hot) breakfast up the hill, and every morning a second [hen] followed him, just in case.',
      paths: [[[-4.6, 7.0], [-2.4, 7.15], [1.2, 7.0], [2.9, 6.3], [2.6, 5.2], [0.4, 4.85], [-2.2, 4.6], [-3.0, 3.65], [-2.2, 2.8], [0.3, 2.75], [2.3, 2.6], [2.9, 1.75], [1.9, 1.0], [0, 0.95]]],
      slots: [[0.1, 5.95], [0.55, 3.78], [-1.5, 3.7], [0.65, 1.84], [-1.7, 5.9], [-1.0, 1.75]],
      waves: [[['worm', 5, 1.8, 0, 3]], [['worm', 9, 1.1, 0, 4]], [['worm', 7, 1.2, 0, 3], ['speedy', 6, .9, 5, 2]], [['worm', 11, .85, 0, 3], ['heavy', 2, 4, 3, 4]]] },
    { id: 'turnip', title: 'The Very Dull Turnip', start: 9, hp: 1, v: 1,
      text: 'A farmer once grew a [turnip] so {very} dull that nobody would eat it. He left it out in the (icy) rain, where an (angry) [goose] sat on it until spring. By then the [goose] had grown fond of the [turnip], and so had a passing [hen].',
      paths: [[[4.6, 7.3], [2.2, 7.3], [-1.6, 7.25], [-3.1, 6.5], [-2.8, 5.45], [-0.6, 5.2], [2.0, 5.15], [3.1, 4.3], [2.4, 3.35], [0.2, 3.25], [-2.2, 3.1], [-3.1, 2.2], [-2.2, 1.25], [0, 1.0]]],
      slots: [[-0.5, 6.22], [1.6, 6.2, 1], [0.9, 4.22], [-1.6, 4.15], [-1.0, 2.15], [1.0, 2.2], [2.9, 2.3, 1]],
      waves: [[['worm', 8, 1.2, 0, 4]], [['worm', 7, 1.1, 0, 3], ['heavy', 1, 1, 5, 3]], [['speedy', 8, .8, 0, 5], ['worm', 5, 1.2, 4, 1]], [['hard', 3, 2.2, 0, 4], ['worm', 6, 1.1, 2, 3]], [['heavy', 2, 4, 0, 4], ['worm', 9, .9, 2, 2], ['hard', 2, 2, 9, 1]]] },
    { id: 'witch', title: 'The Cat Who Did Not Care', start: 10, hp: 1.2, v: 1,
      text: 'Deep in the wood lived a [witch] with (three) (loud) sisters and a [cat]. The [cat] did not care for company. One night a (tiny) [knight] knocked at the door. The [witch] turned him into a teacup, and the [cat] pushed him off the shelf.',
      paths: [[[-4.6, 5.6], [-3.0, 6.1], [-2.0, 7.2], [-0.1, 7.55], [2.2, 7.2], [3.1, 6.0], [2.6, 4.7], [0.9, 4.35], [-0.9, 4.7], [-2.4, 4.15], [-2.9, 3.1], [-1.9, 2.35], [0.2, 2.6], [2.1, 2.8], [3.0, 2.0], [2.0, 1.1], [0, .95]]],
      slots: [[0.4, 6.35, 1], [-1.1, 6.05], [1.6, 5.72], [-1.2, 3.5], [0.6, 3.5], [2.05, 3.7, 1], [1.0, 1.86], [-0.85, 1.55]],
      waves: [[['worm', 9, 1.1, 0, 5]], [['moth', 5, 1.5, 0, 3], ['worm', 5, 1.2, 3, 2]], [['heavy', 2, 3, 0, 3], ['speedy', 7, .8, 3, 3]], [['moth', 6, 1.1, 0, 3], ['hard', 3, 2, 2, 3], ['worm', 4, 1, 6, 1]], [['worm', 5, 1, 0, 2], ['long', 1, 1, 5, 4], ['speedy', 5, .8, 16, 0]]] },
    { id: 'piano', title: 'The King Who Shared Everything', start: 12, hp: 1.25, v: 1,
      text: 'A generous [king] shared all he had with the neighbors. He gave his [grandmother] a (haunted) [piano] that played itself all night, and a (golden) [goose] that did not. She sent the [piano] back through the roof, and a (polite) [hen] apologized to everyone it landed on.',
      paths: [[[-4.6, 7.4], [-2.6, 7.35], [-1.4, 6.5], [-2.0, 5.3], [-3.1, 4.3], [-2.6, 3.1], [-1.0, 2.7], [0.9, 2.75], [2.4, 2.3], [2.4, 1.3], [1.2, .95], [0, .95]], [[4.6, 7.4], [2.7, 7.35], [1.5, 6.6], [2.1, 5.6], [1.5, 4.65], [-0.2, 4.45], [-1.5, 3.6], [-1.0, 2.75], [0.9, 2.75], [2.4, 2.3], [2.4, 1.3], [1.2, .95], [0, .95]]],
      slots: [[0.05, 7.05], [0.15, 5.4, 1], [-3.2, 6.1], [3.25, 6.25], [0.5, 3.6], [3.1, 3.7, 1], [0.6, 1.84], [-1.0, 1.7]],
      waves: [[['worm', 10, .95, 0, 5, 'alt']], [['dust', 3, 2.6, 0, 5, 'alt'], ['worm', 4, 1.2, 3, 1, 'alt']], [['club', 2, 4, 1, 2, 'alt'], ['worm', 9, .9, 0, 4, 'alt']], [['heavy', 2, 5, 0, 4, 'alt'], ['moth', 4, 1.6, 3, 2, 'alt'], ['worm', 4, 1.2, 4, 1, 'alt']], [['dust', 4, 2.2, 0, 4, 'alt'], ['hard', 4, 1.8, 2, 3, 'alt']], [['heavy', 3, 3.4, 0, 3, 'alt'], ['club', 2, 4, 1, 1, 'alt'], ['speedy', 8, .8, 6, 2, 'alt']]] },
    { id: 'dragon', title: 'The Dragon Who Had a Cold', start: 14, hp: 1.6, v: 1,
      text: 'High on a (frozen) mountain, a [dragon] had a cold. A [witch] cooked him (two) pots of (suspicious) soup, and his [grandmother] told him a long story. A (hungry) [knight] came to slay him, smelled the soup, and sat down beside the [cat] to listen.',
      paths: [[[0.2, 9.0], [0.3, 7.9], [-1.4, 7.4], [-2.9, 6.8], [-2.9, 5.8], [-1.2, 5.5], [1.2, 5.6], [2.9, 5.1], [2.9, 4.1], [1.2, 3.75], [-1.2, 3.8], [-2.9, 3.3], [-2.9, 2.3], [-1.2, 1.95], [1.2, 2.0], [2.5, 1.5], [1.6, 1.0], [0, .95]]],
      slots: [[-0.9, 6.45, 1], [1.4, 6.7], [0.1, 4.68], [-2.0, 4.65], [2.1, 2.9, 1], [0.1, 2.88], [-1.8, 1.2], [3.3, 6.3, 1]],
      waves: [[['worm', 12, .85, 0, 5]], [['heavy', 2, 3.6, 0, 3], ['speedy', 7, .8, 3, 3]], [['moth', 6, 1.1, 0, 4], ['hard', 4, 1.8, 2, 2]], [['dust', 5, 1.8, 0, 4], ['club', 3, 3, 1, 2]], [['hard', 6, 1.5, 0, 4], ['heavy', 3, 3, 2, 2]], [['worm', 12, .7, 0, 3], ['long', 1, 1, 4, 3], ['moth', 5, 1.2, 9, 1]]] },
    { id: 'wedding', title: 'The Turnip’s Wedding', start: 20, hp: .78, v: 1,
      text: 'Everyone came to the wedding of the [hen] and the [turnip]. The [king] brought (seven) (flaming) puddings, the [witch] wore an (invisible) dress, the [knight] cried, the [dragon] sneezed on the bouquet, a [piano] landed on the band, and the {very} (furious) Editor crossed out the cake.',
      paths: [[[0, 9.6], [0, 8.4], [-0.35, 7.55], [-1.6, 7.95], [-3.0, 7.3], [-3.3, 6.0], [-2.5, 4.7], [-1.2, 3.75], [0, 2.95], [1.4, 2.75], [2.7, 2.3], [2.4, 1.3], [1.0, 1.0], [0, .95]], [[0, 9.6], [0, 8.4], [0.35, 7.55], [1.6, 7.95], [3.0, 7.3], [3.3, 6.0], [2.5, 4.7], [1.2, 3.75], [0, 2.95], [-1.4, 2.75], [-2.7, 2.3], [-2.4, 1.3], [-1.0, 1.0], [0, .95]]],
      slots: [[0, 6.35, 1], [-1.75, 6.55], [1.75, 6.55], [-1.0, 5.2], [1.0, 5.2], [-3.1, 3.7, 1], [3.1, 3.7, 1], [-1.0, 1.85], [1.0, 1.85]],
      waves: [[['worm', 12, .85, 0, 6, 'alt']], [['hard', 4, 2, 0, 4, 'alt'], ['speedy', 7, .8, 2, 3, 'alt']], [['dust', 5, 1.6, 0, 4, 'alt'], ['moth', 4, 1.5, 3, 3, 'alt']], [['heavy', 4, 2.8, 0, 4, 'alt'], ['club', 3, 3, 1, 2, 'alt']], [['long', 1, 1, 0, 4], ['worm', 8, 1, 2, 2, 'alt'], ['hard', 3, 2, 6, 1, 'alt']], [['editor', 1, 1, 3, 4], ['worm', 10, 2, 0, 4, 'alt'], ['moth', 4, 3, 10, 2, 'alt']]] },
  ];
  return P;
})();
if (typeof module !== 'undefined') module.exports = PAPages;

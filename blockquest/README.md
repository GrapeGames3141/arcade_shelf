# Block Quest Math

A blocky math adventure for a 3rd grader who likes a challenge. Solve quests, unlock building blocks, build a base.
Plain HTML, CSS and JavaScript: no build step, no libraries, no network requests. All art, sounds and the pixel font are original and made in code.

## Run it

**On a computer:** double-click `blockquest.html`.

**On an iPad:** the page needs a web address, because the Files app only previews HTML and won't run the game. Either

- put this folder on any web host and open the address in Safari, or
- run `python -m http.server 8000` in this folder on a computer on the same Wi-Fi, then open `http://<computer's address>:8000` on the iPad.

Then use Share, Add to Home Screen, to play it full screen.

Progress is saved in that browser with localStorage. A different browser, device or address starts fresh, and clearing website data erases it. Safari can also clear it after about a week without a visit, unless the game was added to the Home Screen.

## What's built

| Part | State |
| --- | --- |
| Mine Cart Division, 50 levels, 10 in each of 5 biomes | done |
| 53 building blocks; every level unlocks a new one | done |
| Three-tier hints, feedback for each kind of slip, Explain It | done |
| Base builder: 12 x 12 plot, 10 high, a tab of blocks per biome, dig, undo, turn, night | done |
| Sound with a mute button, saved progress, practice log | done |
| Triangle Builder, Redstone Logic, Crafting Recipes, Balance Scales, Number Grid Dungeon | to do |
| Daily Challenge, parent view, achievements, streak, pass-the-iPad mode | to do |

The practice log already records every first try, fixed slip, mistake and hint for each skill, so the parent view will have history to show from day one.

## Files

```
blockquest.html               loads everything; the script order matters
styles.css               all styling; colours are at the top
font.css                 the "Block Quest" pixel font, stored inline
js/core/util.js          the BQ global, seeded random numbers, element builder
js/core/save.js          localStorage, the practice log, converting old saves
js/core/sound.js         Web Audio sounds
js/core/blocks.js        the 53 blocks: 8 x 8 textures, isometric cubes, glow
js/core/rewards.js       what each pile, bonus and chest pays; unlocking blocks
js/core/backdrop.js      side-on biome scenery for quest screens
js/core/registry.js      the biomes and the list of quest types
js/core/keypad.js        the on-screen number pad
js/core/hints.js         the three-tier hint button
js/quests/               one file per quest type
js/screens/map.js        the world map and each biome's ten levels
js/screens/play.js       the quest screen, rewards and Explain It
js/screens/base.js       the base builder
js/main.js               starts the game, switches screens
tools/make-font.py       rebuilds font.css if you change a letter
test/check-puzzles.js    checks thousands of generated puzzles
test/play.py             plays the levels in a headless browser
```

## Rewards

You start with grass, stone and oak planks. Each level unlocks one new block the first time you finish it, so there are 50 more to collect. In the base builder they sit in a tab for each biome, and a locked block shows the level that unlocks it.

| When | You get |
| --- | --- |
| A solved pile | two handfuls of blocks you own, picked more often from this biome and from your newest blocks; deeper biomes pay a little more |
| Fixing a slip yourself | a couple of something less common |
| The right reason in Explain It | a few extra blocks; on a replay, the level's own block |
| The chest, first time | a stack of the new block (16 common, 10 uncommon, 5 rare) and a bigger handful |
| The chest, played again | half a stack of the level's block and a bigger handful |

Rare blocks (gold, crystal, diamond, beacon) come a few at a time. The amounts are at the top of `js/core/rewards.js`.

Each block is one line in `LIST` in `js/core/blocks.js`, with its tab (`group`) and how rare it is (`value`, 1 to 3). To add a block, paint its look in `looks`, add its line, and make it some level's `unlock`.

## Mine Cart Division levels

Every tenth level is a mixed run through the whole biome. Each level has three piles to share.

**Plains:** times-table shares, then long division by one digit: two- and three-digit piles, breaking a ten, remainders, and running a division backwards.

| Level | Title | Unlocks |
| --- | --- | --- |
| 1 | Quick shares | oak log |
| 2 | Times-table shares | glass |
| 3 | Big pieces first | cobblestone |
| 4 | Hundreds too | oak door |
| 5 | A few left over | red bricks |
| 6 | Break a ten | flowers |
| 7 | More breaking | white wool |
| 8 | Leftover ore | hay bale |
| 9 | The missing pile | flower grass |
| 10 | Harvest run | torch |

**Forest:** bigger piles, sharing tens with a fact you know, starting with two digits, which trains share a pile evenly, finding the number of carts, and estimating first.

| Level | Title | Unlocks |
| --- | --- | --- |
| 11 | Crates of a hundred | spruce log |
| 12 | Crates and leftovers | spruce planks |
| 13 | Share by tens | leaves |
| 14 | Too few crates | mossy stone |
| 15 | Too few, with leftovers | red mushroom |
| 16 | Even shares | bookshelf |
| 17 | Missing carts | stone bricks |
| 18 | Guess first | pine needles |
| 19 | Forest mix | red wool |
| 20 | Tree house | mushroom block |

**Desert:** zeros in the answer, finding Pip's slip in a worked division, four-digit piles, and what a remainder means in a story.

| Level | Title | Unlocks |
| --- | --- | --- |
| 21 | The empty spot | sand |
| 22 | Zero at the end | sandstone |
| 23 | Fix the log | carved sandstone |
| 24 | Vaults of a thousand | cactus |
| 25 | Four digits, two to start | terracotta |
| 26 | What leftovers mean | yellow wool |
| 27 | More zeros | blue tile |
| 28 | Fix the log II | dry bush |
| 29 | Desert mix | gold block |
| 30 | Oasis | water |

**Cave:** trains of more than ten carts (guess, test, adjust; rounding), digit sums to test 3 and 9, divisions with burnt digits, and a hidden digit that a train's rule pins down.

| Level | Title | Unlocks |
| --- | --- | --- |
| 31 | Ten-plus carts | dark slate |
| 32 | The long train | slate bricks |
| 33 | Round the train | iron block |
| 34 | Digit-sum tricks | copper block |
| 35 | Big pile, long train | blue wool |
| 36 | Missing carts II | glow mushroom |
| 37 | Fix the log III | lantern |
| 38 | Burnt pages | iron window |
| 39 | Hidden digit | crystal |
| 40 | Crystal cavern | diamond block |

**Lava world:** contest-style puzzles: four-digit burnt pages, piles found from their remainders, the same leftover from every train, sharing a pile again a new way, and digit-sum mysteries.

| Level | Title | Unlocks |
| --- | --- | --- |
| 41 | Burnt pages II | basalt |
| 42 | Mystery pile | ember bricks |
| 43 | Three clues | magma |
| 44 | Same leftover | volcanic glass |
| 45 | Share it again | black wool |
| 46 | Burnt pages III | marble |
| 47 | Fix the log IV | glow block |
| 48 | Hidden digits II | purple wool |
| 49 | Digit-sum mystery | lava |
| 50 | The final run | beacon |

The levels are the `LV(...)` lines near the bottom of `js/quests/mine-cart-division.js`: biome, title, the idea shown before playing, the block it unlocks, the puzzle maker, and optionally which Explain It question to ask after which pile.

## Saves from the first version

The first version had five ores and ten levels. Its saves convert themselves the first time this version opens:

- each ore becomes a block, and the ore's two looks stay unlocked (dirt: grass and flower grass; stone: stone and stone bricks; iron: iron block and iron window; gold: gold block and lantern; diamond: diamond block and beacon)
- the finished levels become the new levels they cover, and those levels' blocks are unlocked
- the base, sound setting and practice log are kept

## Add a quest type

1. Create `js/quests/my-quest.js` and call `BQ.registerQuest({...})`.
2. Add a `<script>` line for it in `blockquest.html`, under "Quest types".

Buttons then appear on the map to switch between quest types, and the new one gets its own levels in each biome. Here is a complete small one:

```js
(function () {
  const L = (biome, title) => ({ biome, title, idea: 'Find the rule, then use it.', problems: 3 });
  BQ.registerQuest({
    id: 'recipes',
    name: 'Crafting Recipes',
    skills: { 'recipes.rule': 'Finding the rule' },
    levels: ['plains', 'forest', 'desert', 'cave', 'lava'].flatMap((b, i) => [
      L(b, 'Recipe ' + (2 * i + 1)), L(b, 'Recipe ' + (2 * i + 2))]),

    // Return plain data. Use rng (never Math.random) so a seed always gives the same puzzle.
    // earlier holds this level's puzzles so far, so you can avoid repeats.
    generate(level, index, rng, earlier) {
      let times, logs;
      do { times = rng.int(2, 3 + level); logs = rng.int(4, 9); }
      while (earlier.some(e => e.times === times && e.logs === logs));
      return { kind: 'recipe', times, logs, answer: times * logs };
    },
    // Return a list of everything wrong with a problem. The tests call this.
    check: p => p.times * p.logs === p.answer ? [] : ['wrong answer'],

    // Draw the problem and listen to the player.
    mount(api, p) {
      let typed = '', tries = 0, over = false;
      const controller = {
        hints: () => over ? null : {
          key: 'rule', skill: 'recipes.rule',
          nudge: 'Look at how 1 log changes.',
          bigger: `Each log makes ${p.times} planks.`,
          show: { text: `${p.logs} logs means ${p.logs} groups of ${p.times}. Count them up.` }
        },
        // The taps that answer this step, or make a slip when wrong is true; null once solved.
        // test/play.py plays with these: { key: '7' } presses a number pad key,
        // { tap: '.css-selector', nth: 0 } taps any other button.
        plan: wrong => over ? null : [...String(p.answer + (wrong ? 1 : 0))].map(key => ({ key })).concat({ key: 'check' }),
        destroy() {}                        // stop timers and observers here
      };
      api.ready(controller);
      api.scene.replaceChildren();
      api.board.replaceChildren(BQ.el('p', {}, `1 log makes ${p.times} planks. 2 logs make ${2 * p.times}.`));
      api.step({ title: 'Find the rule', prompt: `How many planks do ${p.logs} logs make?` });
      api.answer('');
      api.keypad.listen(key => {
        if (key === 'back') typed = typed.slice(0, -1);
        else if (key !== 'check') typed = (typed + key).slice(0, 4);
        else if (+typed === p.answer) {
          over = true; api.keypad.listen(null);
          api.right('recipes.rule', tries === 0);
          return api.solved({ sum: `${p.logs} logs make ${p.answer} planks`, note: `The rule is times ${p.times}.` });
        } else { tries++; typed = ''; api.wrong('recipes.rule', tries); api.say('think', 'Check the rule with 1 log first.'); }
        api.answer(typed);
      });
      api.hints.sync();
      return controller;
    }
    // Optional: explain(level, problem, rng) returns { ask, options: [{ text, right, why }] }.
    // Set explainAt (0, 1 or 2) on a level to choose which of its puzzles asks.
    // Optional: give a level unlock: 'block id' to unlock a block from blocks.js.
  });
})();
```

A level is `{ biome, title, idea, problems }`, plus `unlock` and `explainAt` if you want them. Every block in `blocks.js` is already unlocked by a Mine Cart Division level, so a new quest type that should unlock blocks needs new ones in `LIST`.

What `api` offers:

| Call | Does |
| --- | --- |
| `api.scene`, `api.board` | empty page elements to draw in |
| `api.biome` | the biome id; `BQ.backdrop(id, w, h)` draws its scenery |
| `api.ready(controller)` | hands over your controller; call it first |
| `api.step({ title, prompt, note, actions, active })` | fills the instruction card |
| `api.keypad.listen(fn or null)` | number pad: `fn` gets `'0'` to `'9'`, `'back'` or `'check'` |
| `api.choices([{ text, pick }])` | buttons in place of the number pad |
| `api.answer(text)` | shows what has been typed |
| `api.say('think' or 'good', text)` | feedback bubble |
| `api.right(skill, firstTry)`, `api.wrong(skill, tries)` | sound and practice log |
| `api.hints.sync()` | call after every step, so the hint tiers start over |
| `api.solved({ sum, note })` | ends the puzzle and pays out |

House rules for hints: the nudge says where to look, the bigger hint says how, and the third tier works one step. If that step is part of the final answer, show the working and let the player finish it. House rule for feedback: say what happened with the player's own numbers, then what to check.

## Tests

```
node test/check-puzzles.js                 every level: right answers, one solution, no broken wording
node test/check-puzzles.js 50 38 41        50 runs of levels 38 to 41
python test/play.py                        all 50 levels on a big iPad and a sample on four more
                                           screens, with slips, hints and Explain It; then the base
                                           builder and a save from the first version
ONLY=phone LEVELS=1-10 python test/play.py one screen, some levels
python test/play.py shots OUTDIR           also saves screenshots
```

`test/play.py` needs `pip install playwright`, then `playwright install chromium`.

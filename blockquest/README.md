# Block Quest Math

A blocky math adventure for a 3rd grader who likes a challenge. Solve quests, earn blocks, build a base.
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
| Mine Cart Division, 10 levels, 2 in each of 5 biomes | done |
| Three-tier hints, feedback for each kind of slip, Explain It | done |
| Base builder: 10 x 10 plot, 8 high, 5 materials with 2 looks each | done |
| Sound with a mute button, saved progress, practice log | done |
| Triangle Builder, Redstone Logic, Crafting Recipes, Balance Scales, Number Grid Dungeon | to do |
| Daily Challenge, parent view, achievements, streak, pass-the-iPad mode | to do |

The practice log already records every first try, fixed slip, mistake and hint for each skill, so the parent view will have history to show from day one.

## Files

```
blockquest.html          loads everything; the script order matters
styles.css               all styling; colours are at the top
font.css                 the "Block Quest" pixel font, stored inline
js/core/util.js          the BQ global, seeded random numbers, element builder
js/core/save.js          localStorage and the practice log
js/core/sound.js         Web Audio sounds
js/core/blocks.js        8 x 8 textures and the isometric cubes
js/core/backdrop.js      side-on biome scenery for quest screens
js/core/registry.js      the biomes and the list of quest types
js/core/keypad.js        the on-screen number pad
js/core/hints.js         the three-tier hint button
js/quests/               one file per quest type
js/screens/map.js        the world map
js/screens/play.js       the quest screen, rewards and Explain It
js/screens/base.js       the base builder
js/main.js               starts the game, switches screens
tools/make-font.py       rebuilds font.css if you change a letter
test/check-puzzles.js    checks thousands of generated puzzles
test/play.py             plays every level in a headless browser
```

## Mine Cart Division levels

| Level | Biome | New idea |
| --- | --- | --- |
| 1 | Plains | every digit shares evenly |
| 2 | Plains | break a leftover ten into ones |
| 3 | Forest | remainders |
| 4 | Forest | three-digit answers |
| 5 | Desert | first digit too small, so start with two |
| 6 | Desert | a zero in the answer |
| 7 | Cave | four-digit piles; what the remainder means in a story |
| 8 | Cave | two-digit divisors; estimate, test, adjust |
| 9 | Lava world | missing digits in a worked division |
| 10 | Lava world | find a number from its remainders |

Rewards are the two block lists on each `L(...)` line at the bottom of `mine-cart-division.js`: per pile, then for the chest at the end.

## Add a quest type

1. Create `js/quests/my-quest.js` and call `BQ.registerQuest({...})`.
2. Add a `<script>` line for it in `blockquest.html`, under "Quest types".

It then shows up on the map with its own track of 10 levels. Here is a complete small one:

```js
(function () {
  const L = (title, idea, biome, each, chest) => ({ title, idea, biome, problems: 3, each, chest });
  BQ.registerQuest({
    id: 'recipes',
    name: 'Crafting Recipes',
    skills: { 'recipes.rule': 'Finding the rule' },
    levels: ['plains', 'forest', 'desert', 'cave', 'lava'].flatMap((b, i) => [
      L('Recipe ' + (2 * i + 1), 'Find the rule, then use it.', b, { dirt: 3 }, { stone: 3 }),
      L('Recipe ' + (2 * i + 2), 'Find the rule, then use it.', b, { dirt: 3 }, { stone: 3 })]),

    // Return plain data. Use rng (never Math.random) so a seed always gives the same puzzle.
    generate(level, index, rng, earlier) {
      const times = rng.int(2, 3 + level), logs = rng.int(4, 9);
      return { times, logs, answer: times * logs };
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
        answerNow: () => p.answer,          // used by test/play.py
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
  });
})();
```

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
node test/check-puzzles.js      every level: right answers, one solution, no broken wording
python test/play.py             plays all 10 levels on 5 screen sizes, with slips and hints
                                (needs: pip install playwright, then playwright install chromium)
```

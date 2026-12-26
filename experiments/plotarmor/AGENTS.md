# Plot Armor (pop-up book tower defense, prototype)

Built 2026-12-24 in one cloud session from the owner's request for "weird tower defense ideas, 2.5d, static maps to place towers on". They picked this one from eight pitches ("I guess try plot armor"). On 2026-12-26 they asked "Add more levels", and Part Two (tales 7 to 12) was added. The question it answers: **is building towers out of the words of a story fun, and is the rewritten story worth the trouble?** The brief, the design and the unbuilt ideas are in `notes.md`.

- `plotarmor.html` is generated: edit `parts/*`, then run `python build.py` (it also embeds `fonts/*`, both SIL OFL). Never edit the HTML. The build refuses a `//` comment in the middle of a line of code.
- Local address: `http://127.0.0.1:8000/experiments/plotarmor/plotarmor.html`. It also opens straight from disk.

## Files
| Part | What it holds |
| --- | --- |
| `00-head.html` | page, styles, buttons |
| `10-core.js` | the rules, no page code (`PACore`): nouns, adjectives, phrases, worms, waves, story rewriting |
| `15-pages.js` | the twelve tales: text, map, spots, waves (`PAPages`; `part: 2` for tales 7 to 12) |
| `20-paper.js` | cut-paper drawing: `cut()` adds shadow, grain, a lit edge and a dark edge to any shape (`PAPER`) |
| `25-cast.js`, `26-cast-two.js` | the 24 nouns as puppets with pivots, eyes, hat and neck points (`CAST`) |
| `27-bits.js`, `27-bits-two.js` | worms, what adjectives add, projectiles, stickers, letters (`BITS`, shared tools in `BITS.kit`) |
| `28-places.js`, `29-places-two.js` | scenery, printed ground, light per tale (`PLACES`, shared tools in `PLACES.kit`) |
| `30-gl.js` | WebGL2 renderer (`GX`) |
| `40-view.js` | layout, book, puppet animation (`RIG`), adjective looks, worms, effects (`VIEW`) |
| `50-audio.js` | every sound and the music (`SND`) |
| `60-ui.js` | words, bar, cards, contents, narrator, menu, saving (`PA`, the test API) |

## Rules
- A word costs as many letters as it has. That is the whole economy, so **balance a word by its effect, never by its price**, and choose words whose length suits their strength.
- Nouns go on spots, up to 3 adjectives per noun, `very` doubles the newest adjective that has none (twice at most). A turnip doubles adjectives again (`k` goes up to 4).
- Words come back for full price, but only between waves. Towers can be dragged to other spots then too.
- The ending has 16 letters and those are the lives. Worms that carry a letter drop it when squashed.
- The king gives his adjectives to towers in reach. `PHRASES` are real phrases with a small bonus; each must be possible within one tale.
- The Editor crosses out the newest adjective of a tower near him every 4.6 s and pays its letters back. He can't see invisible towers.
- Losing offers "Turn back one wave": at least 8 letters of the ending, 3 more letters to spend, and worms that are "still full from last time". Their health is multiplied by `SOFT[tries]` (.86, .72, .58 and so on; it starts one try later on Hard), and the next wave starts fresh. `keep`, `restore` and `rewind` in the core do this, so the page and the tests share one version.
- Holding a word during a wave slows everything to about a quarter.
- `PACore.helper(w)` lists the nouns that can't squash anything alone (king, grandmother, witch, sheep, moon, ghost, parrot). The go button warns when only those stand.
- **Every stop must wear off.** Sleep, scare, hush and boss stops all have a cool-down per worm, because any stop that can be renewed at once lets a build freeze a wave for ever.

## Part Two's machinery
- Paths: a third number on a point hides the stretch up to the next point (inside a house); `{ sq, pts }` walks square corners; `holes: [n]` makes path n come out of the ground. `PACore.lane(g, w)` gives the line a worm follows: moths fly straight, bees follow the trail.
- The parrot takes the stats of the nearest tower (`s.as`), at 80%. Draw and sound by `s.as || w`.
- The Thesaurus sets `weak` on an adjective: 35% strength and the word from `SYN`, until he is squashed. If he gets away the words stay, and the tale is read with them.
- The Critic sets `sulk` seconds on a tower. Brave and invisible towers don't care. The Deadline (`steady`) ignores every stop, slow and shove.
- The worm tower moves a worm to `g.friends`, which walk home on their own, between waves too, so `step` runs in every phase. A boss stays, but being read to costs it health (`tears`).
- `dramatic` swaps in a bigger copy of the stats for one turn (`act`). `bouncy` and the cow chain through `shots`.

## Writing a tale
`[noun] (adjective) {very}`. Numbers move to the front ("seven sleepy sheep") and a "very" whose adjective has gone is dropped. The text is read back with adjectives moved, so every adjective must be removable, every noun must stand being called anything, and verbs must work for one hen or seven ("had grown fond", not "was fond"). Articles, plurals and capitals fix themselves (`story`). `test/rules.cjs` scrambles each tale 400 times and checks the grammar, the spacing of spots and the letter income. Keep it under 50 words or it won't fit a phone. The story should hint at what its nouns do.

## Balance (node test/bots.cjs 60 all all), won % (average letters saved)
| Stand-in, Normal | Hen | Turnip | Cat | King | Dragon | Wedding |
|---|---|---|---|---|---|---|
| careless: random words, random spots | 100 (15.5) | 93 (13.0) | 100 (12.1) | 62 (6.3) | 75 (8.7) | 82 (7.7) |
| learner: fighters first, busy spots | 100 (16.0) | 100 (14.5) | 100 (13.5) | 100 (12.4) | 100 (15.7) | 88 (8.4) |
| careful: weighs every choice | 100 (16.0) | 100 (16.0) | 100 (14.7) | 100 (14.3) | 100 (15.6) | 100 (15.7) |

| Part Two, Normal | Pirate | Baby | Cow | Dog | Ghost | Worm |
|---|---|---|---|---|---|---|
| careless | 63 (8.1) | 60 (7.8) | 97 (11.9) | 97 (12.6) | 92 (7.0) | 85 (8.2) |
| learner | 95 (14.2) | 93 (14.2) | 100 (12.2) | 100 (15.8) | 97 (8.6) | 95 (10.7) |
| careful | 100 (16.0) | 100 (16.0) | 100 (13.0) | 100 (16.0) | 100 (13.6) | 100 (15.9) |

Learner on Hard: 98, 95, 100, 73, 100, 57, then 85, 85, 97, 73, 98, 92. On Easy: all 98 or more. One try each, without turning back a wave.

**Tries matter as much as first-try wins** (`node test/tries.cjs 60 all all`). Most waves turned back before a tale was won: learner 2 on Easy, 3 on Normal, 6 on Hard; careless 6, 8, 16. Nobody is ever stuck. No stand-in ever takes a word back, so a person who does has more to work with. Health per tale is `hp` in `15-pages.js`; `node test/tune.cjs <tale> "0.8,1,1.2"` sweeps it.

## Renderer
- Everything standing is a flat quad on a hinge (`GX.frame`, `GX.sub`), drawn with alpha to coverage, so nothing is sorted. Card thickness is the same quad drawn again behind itself (`shells`).
- The atlas draws a cream cut edge at alpha .8. The shader reads that alpha to leave the edge untinted and to draw the dashed outline of "invisible".
- Worm bodies are folded rings (`GX.fold`) along the path. Segments left = health left.
- The trail is a hole: alpha .5 in the ground picture tells the shader that part lies lower.
- Three sheets: `cast` (worms, add-ons, letters, made once), `dolls` (the puppets of one tale) and `prop` (its scenery). None may pass 4096 pixels; at medium the shared one is 2048x2516, at max 4096x3288. A puppet can only be drawn in a tale whose text holds its noun, or on the title page (`PLACES.L.title.cast`).
- Pages are drawn first and marked in the stencil, then the covers and table under them, so hidden layers cost nothing.
- Worms use `GX.lane = 1`, drawn after towers, so the see-through heads appear only behind towers and scenery.
- The text page is real DOM text. Wide screens map it onto the left page with a `matrix3d`; tall screens hang it below the spine. `fit()` gives the text its room first and then looks down as steeply as the space left allows. A caption that would cover the end of the story shrinks (`trim`).
- Quality low, medium, high, max from the menu (medium on touch screens, high elsewhere). If frames stay slow the resolution drops by itself.

## Tests (run from this folder; they write to `shots/`)
`node test/rules.cjs` (rules and grammar), `test/bots.cjs`, `test/tune.cjs`, `test/peek.cjs`, `test/probe.cjs` (balance), `test/campaign.cjs <size> <level> <seed>` (the whole book with real touches; `FROM=wedding` starts later, `TO=pirate` stops early), `test/real.cjs <size>` (first tale step by step), `test/ui.cjs` (menu, keyboard, losing, lost graphics, quality, saving), `test/two.cjs` (everything Part Two added: tabs, old saves, parrot, Thesaurus, Critic, friends, the house), `test/worth.cjs` (what each noun stops for the same letters), `test/leaks.cjs <tale> <bot>` (what gets past, wave by wave), `test/tries.cjs` (how many waves must be turned back), `test/captions.cjs [sizes]` (every caption the game can show, against the story above it), `test/sizes.cjs` (nothing overflows on seven screens), `test/moment.cjs <tale> "0:very enormous hen;1:king" <wave> <seconds>` (a staged picture), `test/turn.cjs` (page turn), `test/rigs.cjs` (every attack), `test/sound.cjs [write]` (loudness, rewrites the `GAIN` table), `test/perf.cjs`, `test/live.cjs`, `test/map.cjs`, `test/snap.cjs "test/sheet.html#pirate,cow" out.png` and `"test/bits.html#h_sequel"` (art sheets).

`window.PA_MANUAL = true` stops the page's own clock, and `PA.tick(seconds, skipDrawing)` steps it. That makes slow software rendering harmless.

## Findings
- Stand-ins found what screenshots didn't: a page of only kings, witches and grandmothers can't win, so the first press of "Let the worms in" now warns.
- A win rate hides dead ends. The last tale looked fine at 90%, but half of the other 10% lost to the Critic 25 times in a row: once every word is on the page, more letters buy nothing. Count tries to win, and make every retry a little easier.
- A tower that does nothing to a boss wastes every good word it was given. In a tale where three of seven nouns are worms, reading aloud had to work on the boss too.
- Checking the caption a page opens with isn't enough. On a 360x600 phone one caption in eight covered the last line of the story. Measure the text itself: its box shrinks while the words spill out.
- A list of bonuses must be checked against the content. Six of the first ten phrases used words that never met in one tale.
- Shrinking a portrait book to make room for text makes the text column narrower, which needs more room again. Changing the camera's pitch instead breaks the loop.
- Towers that turn toward the nearest worm flicker when worms pass on both sides. A dead zone and a one second lock fix it.
- Fliers need checking per map: moths that fly straight never pass the spots inside a loop. Letting bees follow the trail fixed the handwriting tale and looks better.
- Read the finished stories, not just the checks. "Sleepy seven sheep" and "a very whale" passed every rule until someone read them; both are rules now.
- Measure sounds off line (`OfflineAudioContext`) and store a gain per sound. The first guessed levels differed by up to a hundred times.

## Not tested
Windows graphics (Direct3D), a real phone or GPU, how it sounds, play by a person. The shaders keep to the project's Windows rules: one output each, no shadow lookups in vertex shaders, shadow taps written out instead of looped.

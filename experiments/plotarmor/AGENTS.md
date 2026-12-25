# Plot Armor (pop-up book tower defense, prototype)

Built 2026-12-24 in one cloud session from the owner's request for "weird tower defense ideas, 2.5d, static maps to place towers on". They picked this one from eight pitches ("I guess try plot armor"). The question it answers: **is building towers out of the words of a story fun, and is the rewritten story worth the trouble?** The brief, the design and the unbuilt ideas are in `notes.md`.

- `plotarmor.html` is generated: edit `parts/*`, then run `python build.py` (it also embeds `fonts/*`, both SIL OFL). Never edit the HTML. The build refuses a `//` comment in the middle of a line of code.
- Local address: `http://127.0.0.1:8000/experiments/plotarmor/plotarmor.html`. It also opens straight from disk.

## Files
| Part | What it holds |
| --- | --- |
| `00-head.html` | page, styles, buttons |
| `10-core.js` | the rules, no page code (`PACore`): nouns, adjectives, phrases, worms, waves, story rewriting |
| `15-pages.js` | the six tales: text, map, spots, waves (`PAPages`) |
| `20-paper.js` | cut-paper drawing: `cut()` adds shadow, grain, a lit edge and a dark edge to any shape (`PAPER`) |
| `25-cast.js` | the ten nouns as puppets with pivots, eyes, hat and neck points (`CAST`) |
| `27-bits.js` | worms, what adjectives add, projectiles, stickers, letters (`BITS`) |
| `28-places.js` | scenery, printed ground, light per tale (`PLACES`) |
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
- Losing offers "Turn back one wave": at least 8 letters of the ending and 3 more letters to spend, every time.
- Holding a word during a wave slows everything to about a quarter.

## Writing a tale
`[noun] (adjective) {very}`. The text is read back with adjectives moved, so every adjective must be removable, every noun must stand being called anything, and verbs must work for one hen or seven ("had grown fond", not "was fond"). Articles, plurals and capitals fix themselves (`story`). `test/rules.cjs` scrambles each tale 400 times and checks the grammar, the spacing of spots and the letter income. Keep it under 50 words or it won't fit a phone. The story should hint at what its nouns do.

## Balance (node test/bots.cjs 60 all all), won % (average letters saved)
| Stand-in, Normal | Hen | Turnip | Cat | King | Dragon | Wedding |
|---|---|---|---|---|---|---|
| careless: random words, random spots | 100 (15.5) | 93 (13.0) | 100 (12.1) | 62 (6.3) | 75 (8.7) | 82 (7.7) |
| learner: fighters first, busy spots | 100 (16.0) | 100 (14.5) | 100 (13.5) | 100 (12.4) | 100 (15.7) | 88 (8.4) |
| careful: weighs every choice | 100 (16.0) | 100 (16.0) | 100 (14.7) | 100 (14.3) | 100 (15.6) | 100 (15.7) |

Learner on Hard: 98, 95, 100, 73, 100, 57. On Easy: all 100. One try each, without turning back a wave. No stand-in ever takes a word back, so a person who does has more to work with. Health per tale is `hp` in `15-pages.js`; `node test/tune.cjs <tale> "0.8,1,1.2"` sweeps it.

## Renderer
- Everything standing is a flat quad on a hinge (`GX.frame`, `GX.sub`), drawn with alpha to coverage, so nothing is sorted. Card thickness is the same quad drawn again behind itself (`shells`).
- The atlas draws a cream cut edge at alpha .8. The shader reads that alpha to leave the edge untinted and to draw the dashed outline of "invisible".
- Worm bodies are folded rings (`GX.fold`) along the path. Segments left = health left.
- The trail is a hole: alpha .5 in the ground picture tells the shader that part lies lower.
- Pages are drawn first and marked in the stencil, then the covers and table under them, so hidden layers cost nothing.
- Worms use `GX.lane = 1`, drawn after towers, so the see-through heads appear only behind towers and scenery.
- The text page is real DOM text. Wide screens map it onto the left page with a `matrix3d`; tall screens hang it below the spine. `fit()` gives the text its room first and then looks down as steeply as the space left allows.
- Quality low, medium, high, max from the menu (medium on touch screens, high elsewhere). If frames stay slow the resolution drops by itself.

## Tests (run from this folder; they write to `shots/`)
`node test/rules.cjs` (rules and grammar), `test/bots.cjs`, `test/tune.cjs`, `test/peek.cjs`, `test/probe.cjs` (balance), `test/campaign.cjs <size> <level> <seed>` (the whole book with real touches; `FROM=wedding` starts later), `test/real.cjs <size>` (first tale step by step), `test/ui.cjs` (menu, keyboard, losing, lost graphics, quality, saving), `test/sizes.cjs` (nothing overflows on seven screens), `test/moment.cjs <tale> "0:very enormous hen;1:king" <wave> <seconds>` (a staged picture), `test/turn.cjs` (page turn), `test/rigs.cjs` (every attack), `test/sound.cjs [write]` (loudness, rewrites the `GAIN` table), `test/perf.cjs`, `test/live.cjs`, `test/map.cjs`, `test/snap.cjs test/sheet.html out.png` (art sheets).

`window.PA_MANUAL = true` stops the page's own clock, and `PA.tick(seconds, skipDrawing)` steps it. That makes slow software rendering harmless.

## Findings
- Stand-ins found what screenshots didn't: a page of only kings, witches and grandmothers can't win, so the first press of "Let the worms in" now warns; and on Hard a badly built page could be stuck on one wave forever, so turning back always adds letters.
- A list of bonuses must be checked against the content. Six of the first ten phrases used words that never met in one tale.
- Shrinking a portrait book to make room for text makes the text column narrower, which needs more room again. Changing the camera's pitch instead breaks the loop.
- Towers that turn toward the nearest worm flicker when worms pass on both sides. A dead zone and a one second lock fix it.
- Measure sounds off line (`OfflineAudioContext`) and store a gain per sound. The first guessed levels differed by up to a hundred times.

## Not tested
Windows graphics (Direct3D), a real phone or GPU, how it sounds, play by a person. The shaders keep to the project's Windows rules: one output each, no shadow lookups in vertex shaders, shadow taps written out instead of looped.

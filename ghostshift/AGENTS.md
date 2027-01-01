# Ghost Shift: agent notes

Puzzle game in one HTML file. You are a night porter; every room needs two or three pairs of hands. You act out one half of the job, rewind, and do the other half beside your own echo. Overhauled 2026-12-24 from a 2D canvas game with random rooms to a lit 3D hotel with 36 made rooms.

`ghostshift.html` is generated: **edit `source/*`, then run `python build.py`.** The build joins `source/*.js` in file-name order into `shell.html` with `style.css` and `fonts.css`, and checks the syntax with Node when Node is there. No downloads at runtime. Test handle: `window.GS`.

The folders are called `source`, `tests` and `tools` (not `parts` and `test`) because `tools/build-pages.py` in the repo root already leaves those names out of the site.

## File map (`source/`)

| File | What |
|---|---|
| `00-util.js`, `10-gl.js`, `14-geo.js` | maths, saves (`gs-` keys); WebGL2 core, instancing, bloom, pacing; mesh builder. Shared word for word with `shadowcabinet/source`, only `SAVEKEY` differs |
| `05-opt.js`, `12-shaders.js`, `30-tex.js` | quality tiers and frame uniforms; all GLSL; painted textures and signs |
| `20-core.js` | **the rules**, free of page code: `parse`, `init`, `step`, `run` |
| `25-rooms.js` | the rooms, written by `tools/make-rooms.js`. Do not edit by hand |
| `32-models.js`, `40-room.js` | porter, manager, furniture; walls, lifts, gates, lamps and floor for a room and its theme |
| `50-game.js` | what is being recorded, tapes, undo, rewind, hints, walking to a clicked tile, progress |
| `55-draw.js`, `60-render.js` | poses and marks; camera that always fits the whole room; the frame |
| `70-audio.js`, `75-hud.js`, `80-input.js`, `90-main.js` | band and effects; words, buttons, first-room coaching; keys, mouse, touch, gamepad; start-up |

## The rules

- One action is one beat, and **everybody acts at once**. An echo repeats its actions, not its positions. If something blocks it, it stays put and carries on from there. When its tape ends it stands still.
- Pads: `a` amber, `b` rose, `c` blue. Gates `A B C` and lifts `1 2 3` are open while **every** pad of their letter is held. `L` is a lift that is always open. Only goods go into a lift.
- Goods: `P` piano, `T` cart (rolls until something stops it, people included), long cargo with two handles on a side, which moves only when both are pushed on the same beat.
- `m` the night manager walks a fixed round and looks straight ahead. **He may see the porter being recorded, never an echo.** (The first version of this rule, "never two of you", almost never mattered.)
- A mirror runs down the middle of some rooms: a reflection does what you do, mirrored, on the same beat, and can hold pads.
- Rotten boards hold one crossing by anyone.
- Any shift can be recorded again while the others play.
- Three marks: delivered, within Grimshaw's estimate (`est`, 2 to 4 beats over the best the solver found), and the tip (`$`) picked up on the way. Four rooms have no tip, because no spot was worth a detour: Downstairs, Upstairs; You, You and You; Hall of Porters; Six O'Clock.

## Rooms and the solver

- `tools/rooms-src.js` holds the 36 maps with their notes. After changing one: `cd tools`, `gcc -O3 -o solve solve.c`, `node make-rooms.js` (about ten minutes; it finds the shortest solution, checks that one porter fewer cannot do it, looks for a tip worth a detour, replays everything and writes `source/25-rooms.js`), then `python ../build.py`.
- `tools/gs.h` is the same rules in C for the solver. **A rule changed in `20-core.js` must change there too.** `gcc -O3 -o trace trace.c`, then `node compare-rules.js 7` plays about 3,500 random rooms in both and must print `different 0`.
- `gen.c` looks for new rooms; the 174 Overtime rooms came from it.
- A stored solution must be recordable in order (`lin`), or the hints lead into a wall.

## Checks

- `node --test ghostshift/test.cjs`: every stored room is delivered, nobody is seen, and leaving out any one shift leaves the job undone. Also fails when the page is older than `source/`.
- `python tests/flow.py solve 0 36` and `solve 1000 1174` play every room in the real page. `flow.py view W H quality d|m room:shiftsDone:beats` takes pictures, `flow.py cards` the menus. Pictures go to the temp folder.
- `tests/hands.py` (broken saves, 4,000 random moves, gamepad, quality buttons), `tests/touch.py` (real touch events), `tests/sizes.py` (twelve window sizes, finds buttons that leave the window or cover each other), `tests/sound.py ghostshift.html GS` (loudness).
- They need Python Playwright and Chrome (`CHROME=<path>` for another browser).
- Windows graphics, from a cloud session: `slashandburn/test/windows/setup.sh` once, then `slashandburn/test/windows/run.sh ghostshift/ghostshift.html "test&q=high" 150 ghostshift/tests/tour-d3d.js`. On 2026-12-24: 23 shaders, none failed, longest 0.2 s, no lost context.

## Worth knowing

- URL flags are for tests only: `?test`, `&q=low|medium|high|max`. Everything a player can set is a button in the menu.
- MAX trades nothing away (no render scaling). LOW to HIGH shrink the picture a little when frames come slowly.
- On tall phones a room lies turned by a quarter when that makes it at least 1.22 times bigger. `INPUT` turns the directions with it, and no text says "up" or "left".
- Any new finger takes the floating stick, so a lost lift-off cannot lock it.
- The page has its own link home (`data-arcade-home`), and the house button that the site build adds hides while that link can be tapped. Keep it.
- Card picture `assets/arcade/ghostshift.webp`: room 23 (Trio, in the ballroom, three porters) in play with the words hidden, 800 x 560. The `?v=` in the root `index.html` is the first 8 digits of its SHA-256.
- Fonts in `fonts.css` are subsets of Limelight, Special Elite and Josefin Sans, taken from Fontsource (licenses in those packages: SIL OFL 1.1, Special Elite Apache 2.0).

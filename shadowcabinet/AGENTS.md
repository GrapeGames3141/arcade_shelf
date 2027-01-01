# Shadow Cabinet: agent notes

Puzzle game in one HTML file. Odd things from a drawer stand on glass rods between an oil lamp and a sheet of paper, and their shadows have to make the small picture. A finished shadow wakes up in a painted scene and tells one line of a story, "The Night the Moon Went Missing". Overhauled 2026-12-24 from a flat three-piece pegboard puzzle.

`shadowcabinet.html` is generated: **edit `source/*`, then run `python build.py`.** The build joins `source/*.js` in file-name order into `shell.html` with `style.css` and `fonts.css`, and checks the syntax with Node when Node is there. No downloads at runtime. Test handle: `window.SC`.

The folders are called `source`, `tests` and `tools` (not `parts` and `test`) because `tools/build-pages.py` in the repo root already leaves those names out of the site.

## File map (`source/`)

| File | What |
|---|---|
| `00-util.js`, `10-gl.js`, `14-geo.js` | maths, saves (`sc-` keys); WebGL2 core, instancing, bloom, pacing; mesh builder. Shared word for word with `ghostshift/source`, only `SAVEKEY` differs |
| `05-opt.js`, `12-shaders.js`, `30-tex.js` | quality tiers and frame uniforms; all GLSL; painted textures |
| `20-pieces.js` | the 36 things as distance functions |
| `22-optics.js` | **lamp and paper**: rod places, turning, and `cast`, which draws a piece's shadow into a small mask |
| `24-pictures.js` | the 6 drawers and 31 pictures with their story lines |
| `25-baked.js` | written by `tools/bake.js`: fewest touches per picture, small shadows for the menu and the bench |
| `26-rules.js` | setting out a puzzle, comparing shadows, hints, inkblots, share codes |
| `32-models.js`, `34-scenes.js` | cabinet, curtains, lamp, rods, and what each piece is made of; the painted world of each picture |
| `50-game.js` | moves, undo, winning, seals, saves, how the pieces move once the shadow wakes (`MOVE`) |
| `60-render.js` | camera, shadow sheets, the frame, what is under the pointer |
| `70-audio.js`, `75-hud.js`, `80-input.js`, `90-main.js` | music box and effects; words, buttons, story player, bench; mouse, touch, keys, gamepad; start-up |

`20` to `26` are free of page code; the tools run them in Node.

## How a shadow is made

- Paper in z = 0, x -8..8, y 0..10. Lamp at z = 8, y = -1.5, on a rail with five notches. Three rows of rods, where a shadow is 1.4, 2.1 or 3.15 times the piece. A picture gives places **on the paper**, and `OPT.rod` works out where the rod must stand.
- **What you see is what is judged.** `dress()` colors the very mesh that `cast()` draws, and the page throws the shadow with the same lamp. A new piece needs only a `def` in `20-pieces.js` and a line in `SKIN`.
- Judging is a comparison of two 160 x 100 masks. It passes when no patch thicker than a hair differs, so a leaf turned by half a circle, or two equal leaves swapped, count as right.
- On the page each row has its own shadow sheet, blurred more the nearer the row is to the lamp, and the three are multiplied. Glass writes its color with `MIN` blending, so one piece never tints twice.

## Pictures

- `{ d: drawer, n: name, t: story line, at: lamp notch, p: [[piece, X, Y, row, turn, tip, fixed?, glass?], …] }`. Row 0 is far from the lamp (small shadow), 2 near. Turn 0 to 7 in eighths, tip 0 to 3 in quarters. Glass `r`, `y`, `b`. `pegs` and `spare` override the decoys.
- What each drawer adds: turning; near and far; tipping over; the lamp slides; colored glass; the end.
- After any change: `cd tools`, `node check.js` (every answer matches, no picture starts solved, lists every near miss that also counts), `node bake.js`, `python ../build.py`. `node sheet.js` prints all pictures.
- A new picture wants a scene in `34-scenes.js` (`SET`) and movement in `50-game.js` (`MOVE`); without them it gets defaults.
- Seals: found; found without the pencil line or a hint; found within the fewest possible touches plus one for every loose piece.
- The next drawer opens after four of six; the last one when all five others hold four each.
- Inkblots come from a number, so the blot of the day is the same for everybody. `RULES.blot` throws away heaps that leave the paper, are tiny or a flood, or hide a piece.
- Share codes: `SC`, five signs a piece, one check sign.

## Checks

- `node tools/check.js`, then `python tests/flow.py solve 0 31` in the real page: every picture by the shortest way and all three seals, every picture by hints alone, 120 inkblots by hints alone.
- `python tests/hands.py`: real mouse, touch and key input, broken saves, the bench and its codes, the story player, 4,000 random moves. `tests/sheet.py` prints every scene, `flow.py view W H quality d|m item…` single ones. `tests/sizes.py` opens twelve window sizes and names buttons that leave the window or cover each other. `tests/sound.py shadowcabinet.html SC` measures loudness. Pictures go to the temp folder.
- They need Python Playwright and Chrome (`CHROME=<path>` for another browser). Tests drive the game clock with `SC.run(n)`, because real time crawls without a graphics card.
- Windows graphics, from a cloud session: `slashandburn/test/windows/setup.sh` once, then `slashandburn/test/windows/run.sh shadowcabinet/shadowcabinet.html "test&q=high" 150 shadowcabinet/tests/tour-d3d.js`. On 2026-12-24: 26 shaders on LOW, HIGH and MAX, none failed, longest 0.2 s, no lost context.

## Worth knowing

- URL flags are for tests only: `?test`, `&q=low|medium|high|max`. Everything a player can set is a button in the menu.
- MAX trades nothing away (no render scaling). LOW to HIGH shrink the picture a little when frames come slowly.
- The camera is shifted, not tilted, so the paper stays a true rectangle and only the things in front of it slide when the pointer moves.
- `layout()` hands out the screen: free space for the stage, a rectangle for the case of loose pieces. Tall, wide and sideways-phone screens each have their own split.
- Loading a picture happens while the curtain is closed; meshes are built the first time a piece is needed.
- The page has its own link home (`data-arcade-home`), and the house button that the site build adds hides while that link can be tapped. Keep it.
- Card picture `assets/arcade/shadowcabinet.webp`: the Dragon, awake, words hidden, 800 x 560. The `?v=` in the root `index.html` is the first 8 digits of its SHA-256.
- Fonts in `fonts.css` are subsets of IM Fell English and IM Fell English SC, taken from Fontsource (SIL OFL 1.1).

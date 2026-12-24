# Slash & Burn: agent notes

Tilted overhead action game in one HTML file. You cut a plant invasion with a scythe, let the cuttings dry, and burn them. This is stage 1 of a planned four, a cul-de-sac.

`slashandburn.html` is generated: **edit `parts/*`, then run `python build.py`.** The build joins `parts/*.js` in file-name order into `shell.html` with `style.css`, puts the four fonts from `art/fonts` into the CSS, and checks the syntax with Node when Node is there. No downloads at runtime. Test API: `window.SB`.

The brief, the picks and the plan for stages 2 to 4 are in `notes.md`. Stage 1 is published on The Arcade Shelf.

## File map (`parts/`)

| File | What |
|---|---|
| `00-util.js` | maths, two dice (`RND` decides the game, `VR` only looks), `SAVE`, and the empty `FX`, `SND`, `HUD` hooks |
| `05-opt.js` | settings shared by looks and sound |
| `10-gl.js`, `12-shaders.js`, `60-render.js` | WebGL2 core and quality tiers; all GLSL; camera, time of day, light field, ground cover, the frame |
| `14-geo.js`, `16-models.js`, `26-paint.js` | mesh builder; every model; the painted ground picture |
| `20-ground.js` | **the living ground**: 176 x 176 cells of half a metre: grow, cut, dry, heat, burn, ash |
| `25-level.js` | the street: houses, props, roots, people, obstacles, surfaces, walking distances |
| `30-game.js` | the run, the player, both weapons, roots, neighbors, explosives, pickups, waves (`director`), `autoAim` and `autoSwing` for thumbs |
| `35-mobs.js` | snapjaw, creeper, tumblethorn, pollen pod, pitcher, the Wrapped; acid, seeds, spikes, thorns |
| `40-boss.js` | the Hedge: the maze as a graph of blocks, the face in the walls, the bull |
| `45-cards.js` | 19 cards. `cardMods()` works the numbers out from scratch after every pick |
| `50-fx.js`, `55-draw.js` | particles, vines as tubes, marks on the ground; poses and drawing of everything |
| `70-audio.js`, `75-hud.js`, `80-input.js`, `90-main.js` | sound and music; HUD, card pictures and menus; mouse, keys, touch, gamepad; start-up and loop |

## Rules worth knowing before changing anything

- **Waves are finite, on purpose** (the owner found the first build endless). Each root has `DIFF.waves` waves of a set size. The next one waits for this one to die plus a rest, and after the last nothing more comes up. Never add an unlimited spawner. Plants that stand still (`garrison`) are placed once. Running 29 m away cancels a wave. A checkpoint is saved after every wave. The HUD always shows which wave of how many, and how many plants are left.
- **Beaten ground stays beaten.** `DIFF.near` and `DIFF.grip` say how fast cut and burnt ground round a root comes back, `DIFF.heal` whether a husk heals (HARD only). Once a root's waves are beaten its patch hardly grows. Owner's words: husks were too hard because the ground vines came back too fast.
- **Phones:** left half of the screen is the stick, right half is the burner (hold to auto-aim, drag to aim, the pad comes to the thumb). The scythe swings by itself (`autoSwing`), and walking into green mows it. Settings has a CUT button instead (`OPT.acut`). The camera stands closer on small screens and lifts the hero clear of the thumbs (`CAM.up`).
- **Never put a `//` comment in the middle of a one-line statement.** It switched off the gamepad for a whole build and nobody noticed. `build.py` now refuses it. Use `/* */`.

- **00, 20, 25, 30, 35, 40, 45 are free of page and graphics calls.** `test/sim.js` runs them in Node. Keep it that way: call `FX.x()`, `SND.play()`, `HUD.x()` for anything seen, heard or read.
- **Coordinates.** North is -z, the way the camera looks. Yaw 0 faces +z; `(sin a, cos a)` is forward.
- **Fire** (`groundTick`): a burning cell warms its four neighbors. Dry cuttings light at 0.09, wilted vines at 0.14, live plants at 0.82. Whether a fire runs or dies hangs on `GTUNE.spread`; measure it before changing it (see Findings).
- **Territory.** Every cell belongs to its nearest root (`GR.own`). A dead root's patch wilts and becomes tinder. A living root shakes ash off the soil within 9 m and spits seeds that take root anywhere.
- **Roots** need both weapons: only fire opens the husk, only the blade really hurts the heart, and the husk closes again at half.
- **The Hedge** hides while its connected, unburnt piece of wall has more than four blocks (`BOSS.comp`). It comes out by itself after 48 seconds, so it can never get stuck.
- **Neighbors outside the arena** get `m.out` when the boss starts, so they are neither pulled in nor awake.
- **Mercy:** dying again at the same checkpoint takes 10% off damage per try, up to 30%. Not on HARD.
- **Drawing is driven by the ground's state.** Leaves, cuttings and ground flames are static instances; the vertex shader reads the state textures and scales them. No per-leaf work on the processor.
- **Lights:** fires, lamps and glowing roots go into one 88 x 88 texture (`lightField`: red = fire, green = lamps, blue = root glow). Any number of fires costs the same.
- **`F` flag 1** on a mesh makes it fade out (dither) in front of the player.
- **Looks:** contact shading (`occlusion()`, HIGH and MAX only), flames as cards (`flame()` in `50-fx.js`, call it every frame with a steady seed), lamp cones (`BEAMS`), a surface mask for road, pavement and lawn (`paintMask`), soot on the street mesh (mesh flag 2), nine plant patches (`clumpMeshes`). Mesh colours are squared in the shader. A tint with a minus red value tints leaves only (the bull).
- **Never `sqrt` or `pow` a varying without clamping it.** With multisampling a value can fall just outside its range at an edge. One NaN pixel becomes a white halo through the bloom.

## Tests (headless; Python Playwright and Chrome, no GPU needed)

| Command | What it checks |
|---|---|
| `node test/sim.js 8 1 .35` | eight whole games by the stand-in player: runs, difficulty (0 to 2), skill, then `patient` (beats the waves before the root) and `phone` (scythe and aim by themselves). Prints deaths, minutes, damage by source |
| `python test/real.py [mouse] [waves] [touch]` | the real page with mouse, keys, gamepad, thumbs at five sizes, waves, pause, death, save, reload, boss, second growth |
| `python test/looks.py <folder> [scene]` | seventeen fixed scenes, for before and after pictures |
| `python test/live.py [folder]` | no test flags: its own loop, a locked-down frame, a first visit on a slow machine. Writes the claude.ai copy |
| `python test/ui.py [names]` | every screen at desktop, portrait and sideways phone size |
| `python test/film.py 11 3.2 .7 1` | a contact sheet of a whole run |
| `python test/sound.py` | loudness of every sound |
| `python test/card.py` | the arcade card picture |

`python test/shot.py js "SB.start({seed:11})" "SB.step(2)" "shot:name"` takes single pictures; `SB.eval('...')` reaches everything inside.

## Balance (stand-in player that beats the waves first, 2026-12-23, evening)

| | Deaths a game | Minutes | Plants killed |
|---|---|---|---|
| EASY, skill 0 | 0 | 4.7 | about 67 |
| NORMAL, skill 0 | 0 | 5.1 | about 93 |
| NORMAL, skill 0, phone | 0 | 4.6 | about 93 |
| HARD, skill .35 | 0.5 | 7.8 | about 193 |

First build, NORMAL, skill 0: 1 death, 5 minutes, 305 plants, twice the damage taken. People explore and take about twice as long. Cut ground round a root is half green again after about 10 seconds (first build: 2), burnt ground after about 95 (first build: 38, and 22 late in the game).

HIGH draws about 2.1 million triangles in 209 calls in the street scene (first build 1.74 million in 129), MEDIUM 0.52 million, LOW 0.35 million.

## Findings
- **Fire is a tipping point, not a dial.** From one lit cell in live green, spread 0.8 burned 16 to 23 cells and 1.0 burned the whole street. A wide front travels further than a single spark, so test with a burning patch as well as a spark.
- The first version let the boss's arena wall pull every townsperson on the map into the fight. Anything that keeps things "inside" must first ask whether they were inside.
- The quietest sound in the first build was the snapjaw's warning rattle. Measure warnings against fire and music (`LIFT` in `70-audio.js`).
- Red on green reads at night, green on green does not: the statue is green, the bull that tears loose is the colour of a red hedge.

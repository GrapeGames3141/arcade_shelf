# Jimbo's Jamboree: agent notes

Riding-mower racing in one HTML file. Real 3D, no downloads at runtime. Rivals and player throw junk they grab off the track. Between races you are in Jimbo's shed, bolting on parts.

`jimbosjamboree.html` is generated: **edit `parts/*`, then run `python build.py`.** The build joins `parts/*.js` in file-name order into `shell.html` with `style.css`, puts the five fonts from `art/fonts` into the CSS, refuses `//` comments that swallow code, and checks the syntax with Node when Node is there. Test API: `window.JJ`.

The brief, the picks and the ideas for later are in `notes.md`. The game has not been published: push only after the owner has played it.

Fonts: Londrina Solid, Barlow Condensed and Saira Stencil One (SIL Open Font License), Permanent Marker (Apache 2.0), cut down to basic Latin.

## File map (`parts/`)

| File | What |
|---|---|
| `00-util.js` | maths, noise, dice (`rng`; `VR` only for looks), 12-number matrices (`A`), `SAVE` |
| `05-data.js` | every part, junk item, difficulty, prize, and everything Jimbo says (`SAY` in the shed, `PA` over the loudspeaker) |
| `10-track.js` | the two race grounds: line of the track, land, mud, tall grass map, props, obstacles, loose things. Both run backwards too |
| `20-sim.js` | **the race**: driving, springs, grip, heat, junk, damage, rivals, driving help. Events go into `RC.ev` |
| `25-career.js` | the series: money, shelf, bin, mending, tape, points, rivals' shopping, the stat bars |
| `30-gl.js`, `32-mats.js`, `34-shaders.js`, `36-tex.js`, `60-render.js` | WebGL2 core and quality tiers; 20 painted materials; all GLSL; signs, plates, leaves, particles; the frame |
| `40-geo.js` | mesh builder `MB` (boxes, lathes, tubes, bent sheets, SDF solids, corner shadow) |
| `42-mower.js`, `43-bolton.js`, `44-folks.js`, `46-props.js` | mowers and hoods; every bolt-on part; riders, the eight racers and Jimbo; scenery, wrecks, animals, junk models |
| `50-scene.js`, `55-fx.js`, `57-actors.js` | hours of the day (`ENVS`), ground and grass, batches; dust, feathers, sparks, marks; a mower with its rider in motion |
| `65-shop3d.js` | Jimbo's shed, its cameras, and `thumbs()`, which photographs parts for the cards |
| `70-audio.js`, `80-input.js`, `85-ui.js`, `90-main.js` | all sound made in code; keys, thumbs, gamepad; race display and screens; start-up, loop, cameras, what an event looks and sounds like |

## Rules worth knowing before changing anything

- **00, 05, 10, 20, 25 are free of page and graphics calls.** `test/sim.js` runs them in Node. Keep it that way.
- **Owner's rules:** the mower's chute or exhaust is never a weapon. No crop duster, no tow chain. Upgrades happen between races, in the shed.
- **Coordinates:** yaw 0 looks along +z and +x is on the *left*. `rel(x, z, yaw, left, forward)`. `TP.at(s, lat)` gives a point on the track, `TP.find(x, z)` the nearest place on it.
- **Fixed steps of 1/120 s.** The picture is carried on by the leftover time (`lean()`), otherwise movement judders. Anything new that moves needs `x/vx` style fields there.
- **A new race makes a new `W`.** `G.grid()` keeps the drawn scene when nobody has driven on it yet (`G.fresh`) and hands the breakable fences over (`p.bat`).
- **Cut grass stays cut.** `W.G` is the height map (1024 x 1024). `cutGrass()` lowers it and lists the strip in `W.dirty`; `SC.ter.cut()` sends only that strip to the card every frame.
- **Damage:** four systems (`SYS`), 0 to 1. Tape hides 70% of it for one race. `DIFFS[..].keep` caps what the player carries to the next race (Jimbo hammers the rest straight for free) so a bad race cannot ruin a series.
- **Driving help** (`helped()`): nudges the player along the road and lifts off for bends, by `DIFFS[..].help`, or the setting (`OPT.aid`: 0 by difficulty, 1 off, 2 full). Without it a beginner crashed 25 times a race.
- **Rivals** follow the quick line `T.o` at the speed `T.v`, dodge `W.haz`, slicks and each other. If you put something on the track, add it to `W.haz`, and keep the quick line free or they pile up behind it. `D.rb` = how much they wait when ahead / hurry when behind.
- **Camera framing uses a lens shift** (`cam.sx`, `cam.sy`), not a turned camera: that is how the mower sits beside the shop's cards or above the thumbs.
- **Camera and tall things:** boxes in `W.cols` carry a height `h`. Lower than 2.3 m: the camera rises over them. Taller, or no `h`: it comes in front of them. Give every new box a height.
- **`cam.fade`** makes rivals within 3 m of the camera see-through: a share of each pixel's samples (alpha to coverage), or a share of the pixels where there is no multisampling (LOW). The player's own mower has a negative seed and is exempt.
- **Near and far shapes must wear the same rust.** `MB.uo()` takes the pattern's start from the place of the part, never from the shared dice, because the simple shape leaves out bolts and welds. Keep per-vertex `wear` rows on the simple shape too (`rows: 1`). `cull()` picks the shape by the foot of the thing, so it is always exactly one of them. Rivals change shape with slack (15.5 m in, 18 m out).
- **A pattern's seed is set once.** Anything written per frame into `s1.seed` makes the paint boil.
- **Shadows use lighter shapes** (`o.sm`, `mesh.sm`, `mF`). They were most of the triangles before that.
- **`thumbs()` borrows the sky.** It puts the old one back; do not call it in the middle of a frame.
- **Saved under `jj.`:** `cup` (the running series), `opt`, `q` (quality the player chose), `qa` (quality the game stepped down to by itself).
- **URL flags are for tests only:** `?test` stops the page's own loop, `&q=low|medium|high|max`, `&nomenu`. Everything a player needs is a button.

## Tests (headless; Python Playwright and Chrome, no GPU needed)

| Command | What it checks |
|---|---|
| `node test/sim.js hay 0 4 mid 0` | rivals only: track, backwards 0/1, races, difficulty, kit level 0 to 3. Times, damage by cause, where they got stuck |
| `node test/sim.js cup.js 8 mid .92` | whole series with a stand-in player of that skill, including shopping |
| `node test/sim.js novice.js mid 3 .22` | a beginner with keys and slow hands (seconds). `BR=.34` makes them lift off in time |
| `bash test/bal.sh` | the balance table below |
| `bash test/ride.sh high 120` | **flicker:** camera bolted to the player's mower while it drives. The lower half of the picture shows what flickers; the mower must be black |
| `js:test/steady.js`, `js:test/twice.js`, `js:test/swap.js` as steps of `shot.py` | nothing moves, so two pictures must be equal; no wreck drawn in two shapes at once; detailed and simple shape side by side with the difference |
| `python test/live.py touch` / `touch 844 390` / `keys` | the real page with real taps and keys: menus, cord, driving, throwing, pause, app switch, shop, save, reload |
| `python test/series.py low` | two whole series through the real page: broken numbers, memory, GL errors |
| `python test/shot.py 960 540 high "code" shot:name page:name` | pictures. `JJ.run(s)` drives without drawing, `JJ.bot(1)` puts a stand-in at the wheel, `JJ.eval()` reaches everything |
| `python test/sound.py`, then `test/spec.py` | length, loudness and broken values of every sound, WAV files, spectrograms |
| `python test/card.py save` | the arcade card picture |
| `test/lab.py`, `place.sh`, `mats.py` | one model, one place or the material sheet without the game |
| `test/windows/setup.sh`, then `run.sh ../../jimbosjamboree.html "test&q=high&tiers=2013" 280 tour.js` | the page in Chromium for Windows on Direct3D 11 (Linux only, through Wine) |

## Balance (2026-12-29)

| Who drives | Level | Mean place of 8 |
|---|---|---|
| stand-in, skill .88, whole series | SUNDAY DRIVE | 3.2 (won 3 series of 8) |
| stand-in, skill .92, whole series | SATURDAY NIGHT | 2.8 (won 6 of 8) |
| stand-in, skill .96, whole series | BLOOD FEUD | 4.2 (won 2 of 8) |
| beginner, very slow hands (.22 s), single races | SUNDAY DRIVE | 6.4 |
| beginner, .14 s | SUNDAY DRIVE | 4.7 |
| beginner, .14 s | SATURDAY NIGHT | 6.8 |
| beginner, .14 s | BLOOD FEUD | 8.0 |

Thrown junk makes single results jump about: eight series move the mean by about half a place either way.

A race takes about 2.5 minutes on the hayfield and 2.8 in the scrapyard with stock mowers.

The beginner aims for the middle of the road and does not see obstacles, so real people do better in the scrapyard.

## Findings

- A round bale on the inside of a bend sat on the quick line and trapped rivals nose to nose. Bales now go where the line is not.
- `auto` rows in a scrolling CSS grid shrink to `min-height`. Cards need `grid-auto-rows: max-content`.
- A radial gradient with two different centers paints a cone, not a blob.
- Sky noise is not the same at both ends of the picture. `look()` blends the two ends.
- Plucked strings made by averaging are flat by half a sample. `SY.pluck` plays them back a hair faster.
- **Flickering rust (owner's first report) had five causes:** the player's seed crept by .01 every frame; near and far shapes had different patterns; near and far wrecks overlapped by their own radius, so a dozen were always drawn twice; close rivals were thinned with dots; and the corner shading read the depth picture on the border between two pixels, which drew black lines across the screen on HIGH and MAX. A half-size pass must read pixel centers (`floor(u / px) + .5`).
- Noise that is fixed to the screen (turned shadow samples, dither) swims over moving things. Shadows and corner shading now use weights that cancel exactly.
- The picture scale crept up and fell back every few seconds. `adapt()` now remembers the size that was too much and waits longer each time.
- One wrong shader variable only showed on LOW, because only LOW uses FXAA. Always open all four tiers.

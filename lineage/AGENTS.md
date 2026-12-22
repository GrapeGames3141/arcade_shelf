# Lineage (`lineage`)

A slow real-time evolution strategy game after *Evolution: The Game of Intelligent Life* (1997). You run a clade of animals on a drifting 3D world, spend evolution points through a 106-species tree, and race AI clades to the first sapient species. Mesh-based WebGL2 in linear HDR: smooth skinned creatures with fur generated per species, plants from leaf-photo cards, photo ground textures, shadow map, post-processing. No splats. One HTML file: the texture sheets in `art/` are embedded by the build (licences in `art/CREDITS.txt`). Design source and the original-mechanics list are in `notes.md`.

- Source: `parts/*` and `art/*.webp` joined by `python build.py` into `lineage.html` (about 2.6 MB, 2.2 MB of it textures). Edit the parts, never the HTML. The art folder must not be called `assets`.
- Test API: `window.LN`. Headless harnesses in `test/`: `ui.py`, `flow.py`, `look.py`, `zoo.py`, `parade.py`, `cam.py`, `events.py`, `play.py`, `worker.py`, the Node skin check `skinnode.cjs`, the Node pacing harness `pace.cjs`, and the older balance harness `simnode.cjs` with `bal.sh`.

## What the user asked for (2026-12-15, after playing version 1)
- "Stuff reproduces too fast": slow. A full game is about an hour at 1x; about 15 populations after five minutes, not a hundred after two.
- Interface: bigger to tap and read, more information on screen, fewer taps, a 1990s Windows feel.
- Graphics: keep 3D, make it richer: big detailed creatures, textured terrain, better water and plants.
- No new mechanics ("none of that, just work on UX"). Keep the 1997 mechanics.
- 2026-12-18: "Upgrade the graphics". Done as a renderer pass only (no rule changes): skinned creatures, post-processing, terrain materials, caustics, surf, foliage, ground cover, plant detail levels.

- 2026-12-21: "try again to make the graphics more realistic", then "fix anything you see on gameplay too, it's still kinda mid". Renderer rebuilt around photo textures and HDR light; a layer of things to do added (choices, feeding spots, goals, disasters you can prepare for). That second request lifts the "no new mechanics" line above for this pass; the 1997 rules underneath are unchanged.

- 2026-12-21, after playing that: creatures were nearly always "past their era", also when just evolved ("slow the time down"), and models had see-through cuts near the head and gaps in other parts. Done: slower calendar, longer eras, succession, unbroken meshes.

## File map
| Part | Holds |
| --- | --- |
| `00-util.js` | math, seeded RNG, noise, mat4, matrix stack (`mIdent mPush mPop mT mS mRX mRY mRZ mM3`) |
| `05-art.js` | decodes the embedded texture sheets (`ARTX`, layer tables `SF` ground and hide, `LEAF` foliage), wave texture; `artStub` fills in until `artLoad` is done |
| `10-gl.js` | shared shader code (`GLSL_COMMON`: `lit` GGX light, `fin` haze, `under` water absorption, `tone`), primitive meshes (BOX SPH CONE CYL TAP RING), the dynamic instance batch, shadow map, particles, texture units `TU`, `setCommon`, `bindArt` |
| `15-terrain.js` | terrain from a height texture in chunks (`terrainGrid(sub)`), control maps MA and MB choosing height-blended photo materials, triplanar cliffs, wet shore, caustics; water and sky shaders |
| `17-flora.js` | plants: leaf-card and bark-tube meshes per kind with three detail levels, per-frame culling (`floraCull`), alpha-to-coverage, the see-through circle round animals |
| `20-world.js` | 96 × 96 playable tiles at `CS=4`, regional landforms, phased terrain drift, water skirt |
| `21-climate.js` | era climate keyframes, biomes, tile food, control maps for the ground (`recolor`), world map colours |
| `22-species.js`, `23-species2.js`, `24-registry.js` | species data (`SP[]`), ancestors and kids, habitats, `speciesOk`, `speciesLate`, `eraFit`, scenarios. Load before the model parts |
| `25-models.js` | what grows on a tile (`plantTile`, `coverTile`) and colour helpers |
| `26-creatures.js` | body plan names, `speciesLook` (natural colours, hide material, fur) |
| `27-anatomy.js` | `creaturePlan(s)`: body plans (`BP`) with per-species changes (`OV`): lofted body profiles, limbs, head, and rigid extras and sheets (teeth, horns, frills, sails, wings, fins, ears) at unit size, facing +Z |
| `28-skin.js` | signed-distance blend, surface nets with a finer grid for the head, extras baked into the same mesh; three detail levels (`SKIN_R` cell sizes by quality). Meshes are built in a background worker made from this page's own source (`skinWorker`); if a page blocks or breaks it, `skinNoWorker` puts everything back on the main thread |
| `29-pose.js` | per-frame bone poses, bone texture, hide and fur shaders (`drawFur` shells), `poseCreature`, rings under each animal |
| `35-sim.js` | one population per tile: feeding, growth, movement, combat, EP rates. Pace constants `DT TS GROW SHRINK MVK KEP` |
| `36-game.js` | state `G`, `spendEP`, `evoTargets` (children plus leaps), `setTarget`, `targetFit`, `evolveInto`, milestones, score, victory, `newGame` |
| `37-events.js` | narrator, catastrophes, refuge populations, climate upkeep, drift |
| `38-ai.js` | rival clades: cost-aware target choice, scouting toward country the next species needs, hunting, attacks |
| `39-play.js` | things to do, without drawing or page access so the Node harness runs it: feeding spots, goals, new land, feeding levels, disaster warnings and `catFlee`, asteroid zone, the race and raids, refunds, `forkOptions`, `evoPer` (every time estimate the player sees), `stuckEvo` |
| `40-audio.js` | WebAudio ambience and `sfx(name)` |
| `45-render.js` | quality tiers, `VIEW` box and `resize`, camera, vegetation batch, ground cover (`buildCover`), effects, `render`, `pickTile` |
| `46-post.js` | HDR multisampled target, ambient occlusion from depth, bloom, tone map, sharpening, era colour grading |
| `47-portrait.js` | the real animal photographed offscreen for windows and choice cards (`portrait(canvas, species)`); a sketch stands in until its mesh is ready |
| `50-ui.js` | windows (Creature Command, Species, Tree of Life, Clades, Field Notes, World Map, Game, Result), menu, bars over creatures, `UI.tap`, `pickCreature` |
| `55-play-ui.js` | progress and goals panel, choice cards (`UI.fork`), the new-species scene (`UI.reveal`, `G.cine`), feeding-spot signs, the hint bar, floating text |
| `60-input.js` | mouse, touch (drag by default, joystick as an option), keyboard |
| `90-main.js` | `advance(dt)` loop, boot, test API `window.LN` |
| `shell.html`, `style.css` | page shell and the Windows 95 style (inlined by `build.py`) |

## Rules of the game
- Time: `TS = .5` simulated seconds per real second and `MYA_PS = .15` My per simulated second, so 1x is 4.5 My a minute (6 before 2026-12-22; the user asked for slower): a full game runs 70 to 85 minutes. The last 25 My run at half speed (`FINAL`, `PACE`). Sim step `DT = .1`. Every rate in the sim is per simulated second.
- Scenarios: Full 360 Mya (3 starting populations), Mesozoic 250 Mya (6), Cenozoic 65 Mya (9: about 13 minutes with a close finish; species earn 1.45 times faster there and the last step costs 2.5 times more, `SAPV`). Default starters Eucritta, Lystrosaurus, Purgatorius. The six full-game starters are not equal: Eucritta, Greererpeton and Pederpes are strong, Ichthyostega and Acanthostega weak.
- Growth: `GROW = .125`, `SHRINK = .13`. A well-fed population on good land splits about every 13 My. Movement keeps its real-time speed (`MVK = 2`). Fights are slow (`hurt = .06*r*dt*2`).
- EP: `KEP = .275` per population, times `QUICK()` (evolution speeds up through the ages), shared down as a clade grows; `COSTK = .6` scales costs, `diverse(cl)` makes them dearer beyond four species (up to 1.5 times). Three shares per species: feeding, fighting one named rival species, evolving. No fight target sends that share to feeding. A species with nothing to evolve into pools 85% of its share in `cl.pool` (cap 400); species with a target draw 30% of the pool a tick. A sapient target draws at most 6 EP a second from the pool, so the last step is a race.
- A species belongs to one clade. If a rival gets there first, the player keeps 80% of the points (`REFUND`) and chooses again. Before 2026-12-21 they were all lost, and because a rival usually took the obvious first species seconds earlier, a player who trusted the default could go a whole game without evolving anything.
- Leaps (`evoTargets`): a species may also evolve into any free species beyond children that a rival holds or whose time is over, for the summed cost of every step. This exists so a clade is never locked out by rivals holding every gateway, and so a clade that falls behind can buy its way back. The tree also has cross-links (more than one ancestor for most gateways).
- Eras: fossil ranges are often 5 to 10 My, a minute or two of play, so every species gets a working era of at least 50 My (`SPAN`; `e1` is the end used by the game, `h1` the fossil date). Bigger animals that really ended with the extinctions at 252 and 66 Mya still do. A species can be evolved up to 50 My early (`SLACK`) at no cost, sapients not before their era. Whatever a clade evolves has at least 30 My from the day it appears (`FRESH`, `eraEnd(s, cs)`: always use this, not `e1`, for a living species).
- Succession: when an era ends, herds turn into a living descendant one at a time (`heirsOf`, `succeed`), choosier about land at first; the last two stay if they are evolving or are the only way on. Without heirs they fade. Rivals follow the same rules.
- A species with no way on to a thinking animal can branch off from its ancestors for `THROW` points per step back (`o.back`), into kinds still around by fossil date. `forkPending` asks about the lineage with the best future, not the newest dead end.
- Rivals on Normal earn 1.02 times the player's rate and need 1.8 times the points for the last step (`cl.mult` in `newGame`, `specCost`).
- A new species starts as two well-fed populations near the parent (best tile within 2, fit at least .2). If nowhere near suits it, the evolution is on hold: the Species window says where it would need to be.
- Catastrophes never end a clade by themselves (two refuge populations). Famine cannot kill a clade's last two populations. AI predators attack only when hungry, less on Gentle, and leave clades of three or fewer alone below Fierce.
- The first clade to evolve a sapient species wins. In games with rivals, the player also wins by outlasting all of them. The score combines milestones, living mass, and species, with a 1.5× multiplier for sapience.

## Things to do (39-play.js, 2026-12-21)
- Choices: when a species of yours has no goal, the game pauses on a card per option (three or four, always including the shortest way to sapience) with a portrait, what changes, how the land suits it, the cost, a time estimate and which rivals want it. "Decide later" leaves a hint in the bar. "Evolution: choose for me" in the Game window turns this off. One leading lineage at a time; resting species pass their points to it.
- New species arrive with up to three herds and a five-second scene (`G.cine`; off in the Game window; skipped above 4x).
- Feeding spots: a sign on the map for just under a minute at 1x; a tap sends the nearest herd for a meal and points. Rivals can take them.
- Goals: two at a time, always reachable, paid in points. New land and won fights pay too.
- Disasters are announced 5 to 8 My ahead. Herds on good land lose half as many; the asteroid shows a red ring where nothing much survives; a tap on the hint walks the herds at risk away. Survivors grow and evolve faster for a while.
- When a rival is on its last step, the hint bar shows its progress and a tap raids it.
- An evolution that is paid for but has no suitable land offers to send two herds to the nearest place that has.

## Interface notes
- Layout is chosen in `UI.layout`: `body.phone` under 720 px wide or 560 px tall (docked panel with tabs, map between), `body.phone.land` sideways (panel on the right), otherwise floating draggable windows. Touch devices get `body.touch` (16 px text, 44 px buttons).
- The 3D view is the `#view` box, not the window. Use `VIEW.w`, `VIEW.h` and canvas-relative pointer positions (`vxy`), never `innerWidth`.
- Tap rules (`UI.tap`): creature = select (again = let go); ground with one of yours selected = move there; Attack button then a rival = attack. `pickCreature` picks the nearest creature within a generous radius. "Whole species" sends orders to every population of the species.
- Tree, Game and Result windows pause the game (`UI.modal()`). The Species window is rebuilt only when its key changes and never while a select or slider is in use.
- `narrate` reaches the interface through `typeof UI!=='undefined'` (version 1 tested `window.UI`, which is never set for a `const`, so the narrator never showed).
- Keyboard and joystick pan move `CAM.tx/tz` directly (version 1 multiplied by dt twice and barely moved).

## Renderer notes
- Light is linear and high dynamic range (RGBA16F target, tone map in `46-post.js`). Without float targets, and on LOW, `uDirect = 1` and the shaders tone-map themselves.
- Ground: control maps per height sample (MA grass, soil, litter, sand; MB mud, snow, dryness, rock) pick photo textures, blended by their height so grass grows between stones instead of cross-fading. Steep faces use a triplanar cliff texture.
- Water is drawn premultiplied over the scene: reflection, glints and foam; the colour of depth comes from absorption in `under()`. Where the line of sight through the water would leave the map before reaching the sea floor it turns opaque, otherwise the sky shows through at the edge.
- Plants are cards cut from leaf photos on bark tubes, culled and given a detail level on the CPU each frame: 25k to 155k triangles in view, where the version before drew 1.4M to 3.5M.
- The finer head grid and the body grid overlap by `LAP` cells, the body sunk a little below, and both blend bones with the same width (`hb`), or a slit opens round the neck when the animal moves. Horns, tusks and fangs are single tubes (`tubeMesh`), and thick sheets have a closed rim. `node test/gaps.cjs` looks for open edges nothing covers: run it after any change to `27-anatomy.js` or `28-skin.js`.
- Animals receive softened shadows; hard ones read as holes.
- Creatures are one skinned mesh per species, extras included. 16 floats a vertex: position, normal, colour and material (0 bare, 3 horn, 4 fur, 4.5 feather, 5 glossy, 6.x scales, 7.x wet, 8.x wrinkled hide; the fraction picks the pattern), two bones, weight, occlusion, limb, fur length. Fur is drawn as shells (`Q.fur`: 0, 6, 12, 20).
- `SKIN_R` holds cell sizes for the three levels. One level takes about 150 ms on average at HIGH, 500 ms at worst, which is why it happens in the worker.
- One animal stands for a population, with a youngster beside it above 72%. Plants in front of an animal are stippled away in a circle around it (`SEE`, `occPack`, `Q.occ`).
- On a phone the panels cover the top of the view, so the projection is shifted down (`CAM.sh`); the opening menu circles the first herd (`menuCam`).
- Quality (menu and Game window; a choice is saved as `lineage.quality`; touch starts at MEDIUM, others at HIGH). LOW no post, no fur, no ground cover. MEDIUM 4x MSAA, bloom, 6 fur layers. HIGH half-size occlusion, 12 layers, finer terrain. MAX dpr 8, 8x MSAA, full-size occlusion, 20 layers, 4096 shadow map. If nobody has chosen and the game stays under 21 frames a second for 5 s, it steps down one tier and says so (`slowTick`); a chosen tier is never changed.
- Cost against the version of 2026-12-18 on the software GPU, same scene at 960 x 540: LOW 1.4 times, MEDIUM 0.8, HIGH 2.2, MAX 1.6.

## Headless tests
- `python test/ui.py desktop|phone|land|all [seconds]`: interface screenshots (`Q=max` etc. picks the quality).
- `python test/flow.py desktop|phone`: clicks and taps through the real interface and prints what happened.
- `python test/play.py desktop|phone|land [quality]`: plays the new-species loop with real clicks or taps: choice, feeding spot, scene, next choice, asteroid.
- `MODE=idle|pass|active|smart|auto DIFF=0|1|2 V=1 node test/pace.cjs scen seeds`: what a player gets, minute by minute, without drawing: evolutions, waits, how it ends.
- `V=1 node test/gaps.cjs [cell size] [ids]`: see-through gaps in every species' skin (.026 is HIGH, .018 MAX).
- `python test/worker.py`: the background mesh builder, and the page with workers blocked, broken or silent.
- `python test/look.py scen seconds dist pitch name [quality]`: graphics shot with the interface hidden.
- `python test/zoo.py prefix "id,id,id;id,id,id" [dist] [pitch] [yaw]`: groups of species on a bare stage, one browser (`MOVE=1` walking, `HIT=1` fighting, `T` seconds of animation). `python test/parade.py` is the single-group version.
- `node test/skinnode.cjs [R] [ids]`: builds every species' skin in Node and reports vertices, triangles, time, broken values and bone ranges.
- `python test/cam.py parade id1,id2 [dist] [pitch] [name]`, `python test/events.py`: creature parade; asteroid and Result window.
- `?test` stops the frame loop: `LN.sim(sec, speed)`, `LN.frame()`, `LN.state()`, `LN.start({scen, rivals})`, `LN.auto(on)`, `LN.jump(mya)`, `LN.win()`, `LN.show(k)`, `LN.close(k)`, `LN.select(i)`, `LN.flat()` (bare stage, no plants), `LN.parade(ids)`, `LN.skinInfo()`.

Balance by harness, not by feel, with `pace.cjs`. On 2026-12-22 after the calendar change: full game 70 to 82 minutes, 40 to 58 evolutions, all of the last 24 games ended with a sapient species. A relaxed player on Normal won 3 of 6, a good one on Fierce 1 of 4. Before the change 85 to 97% of a player's herds were past their era after 20 minutes; now about 15% on average, mostly mid-succession, and nothing arrives past its era.

## Not done yet
- Not played by a person since version 1: whether it is fun now, balance against a real player, MAX tier on a real GPU, touch feel, and frame rate on a real phone (headless tests run on a software GPU, so they show correctness, not speed).
- Penguins still read as generic birds. The asteroid blast is soft sprites.
- Root `CLAUDE.md` / `README.md` table rows are added by `commit-lineage.cmd` (through `docs-rows.py`).
- Arcade lobby card and the written guide are still to do at publish time.

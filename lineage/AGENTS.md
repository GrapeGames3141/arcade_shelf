# Lineage (`lineage`)

A slow real-time evolution strategy game after *Evolution: The Game of Intelligent Life* (1997). You run a clade of animals on a drifting 3D world, spend evolution points through a 106-species tree, and race AI clades to the first sapient species. Mesh-based WebGL2: smooth skinned creatures generated per species, instanced primitives for plants and extras, shadow map, offscreen post-processing. No splats, no external files. Design source and the original-mechanics list are in `notes.md`.

- Source: `parts/*` joined by `python build.py` into `lineage.html`. Edit the parts, never the HTML.
- Test API: `window.LN`. Headless harnesses in `test/`: `ui.py`, `flow.py`, `look.py`, `zoo.py`, `parade.py`, `cam.py`, `events.py`, the Node skin check `skinnode.cjs`, and the Node balance harness `simnode.cjs` with `bal.sh`.

## What the user asked for (2026-12-15, after playing version 1)
- "Stuff reproduces too fast": slow. A full game is about an hour at 1x; about 15 populations after five minutes, not a hundred after two.
- Interface: bigger to tap and read, more information on screen, fewer taps, a 1990s Windows feel.
- Graphics: keep 3D, make it richer: big detailed creatures, textured terrain, better water and plants.
- No new mechanics ("none of that, just work on UX"). Keep the 1997 mechanics.
- 2026-12-18: "Upgrade the graphics". Done as a renderer pass only (no rule changes): skinned creatures, post-processing, terrain materials, caustics, surf, foliage, ground cover, plant detail levels.

## File map
| Part | Holds |
| --- | --- |
| `00-util.js` | math, seeded RNG, noise, mat4, matrix stack (`mIdent mPush mPop mT mS mRX mRY mRZ mM3`) |
| `10-gl.js` | shaders, primitive meshes (BOX SPH CONE CYL BALL TAP RING TUFT FROND SPHL), instance batches (`P()`: dynamic `DB`, static plants `SB`, ground cover `GB`), shadow map, particles, foliage material |
| `15-terrain.js` | terrain (tile colour + material weights + baked hollows, caustics under water), water (depth colour, surf lines, glitter) and sky shaders; terrain and water buffers |
| `20-world.js` | 96 × 96 playable tiles at `CS=4`, regional landforms, phased terrain drift, water skirt |
| `21-climate.js` | era climate keyframes, biomes, tile food, tile colours |
| `22-species.js`, `23-species2.js`, `24-registry.js` | species data (`SP[]`), ancestors and kids, habitats, `speciesOk`, `speciesLate`, `eraFit`, scenarios. Load before the model parts |
| `25-models.js` | drawing helpers (`limb`, `limbT`), plants (`Pl`, `plantFor`); `PLOD` draws far plants coarser |
| `26-creatures.js` | body plans (`FORMS`), `speciesLook` (colour and skin material; a few fixed colours: people, crows, parrots, penguin, orca) |
| `27-anatomy.js` | `creaturePlan(s)`: skeleton (bones with pivots and kinds), soft parts (ellipsoids and round cones) and rigid extras (eyes, teeth, horns, frills, sails, plates, armour, wings, flippers, tusks, ears, spear, clothing) for each species at unit size, facing +Z |
| `28-skin.js` | signed-distance blend of the soft parts, surface nets, vertices snapped to the surface; colour, material, two bone weights and occlusion per vertex; three detail levels (`SKIN_R` by quality), built on first sight through `skinQueue` |
| `29-pose.js` | per-frame bone poses (walk cycles for sprawling, erect and two-legged gaits, grazing, looking round, breathing, tail sway, swimming, wing beats, fight lunges), bone texture, skin shaders, `poseCreature`, rings under each animal |
| `35-sim.js` | one population per tile: feeding, growth, movement, combat, EP rates. Pace constants `DT TS GROW SHRINK MVK KEP` |
| `36-game.js` | state `G`, `spendEP`, `evoTargets` (children plus leaps), `setTarget`, `targetFit`, `evolveInto`, milestones, score, victory, `newGame` |
| `37-events.js` | narrator, catastrophes, refuge populations, climate upkeep, drift |
| `38-ai.js` | rival clades: cost-aware target choice, scouting toward country the next species needs, hunting, attacks |
| `40-audio.js` | WebAudio ambience and `sfx(name)` |
| `45-render.js` | quality tiers, `VIEW` box and `resize`, camera, vegetation batch, ground cover (`buildCover`), effects, `render`, `pickTile` |
| `46-post.js` | offscreen multisampled target, ambient occlusion from depth, bloom, era colour grading, vignette (`postTarget`, `postFinish`) |
| `50-ui.js` | windows (Creature Command, Species, Tree of Life, Clades, Field Notes, World Map, Game, Result), menu, bars over creatures, `UI.tap`, `pickCreature` |
| `60-input.js` | mouse, touch (drag by default, joystick as an option), keyboard |
| `90-main.js` | `advance(dt)` loop, boot, test API `window.LN` |
| `shell.html`, `style.css` | page shell and the Windows 95 style (inlined by `build.py`) |

## Rules of the game
- Time: `TS = .5` simulated seconds per real second and `MYA_PS = .2` My per simulated second, so 1x is 0.1 My a second: 60 minutes for 360 My. Sim step `DT = .1`. Every rate in the sim is per simulated second.
- Scenarios: Full 360 Mya (3 starting populations), Mesozoic 250 Mya (6), Cenozoic 65 Mya (9: an 11-minute sprint, usually settled on points). Default starters Eucritta, Lystrosaurus, Purgatorius. The six full-game starters are not equal: Eucritta, Greererpeton and Pederpes are strong, Ichthyostega and Acanthostega weak.
- Growth: `GROW = .125`, `SHRINK = .13`. A well-fed population on good land splits about every 13 My. Movement keeps its real-time speed (`MVK = 2`). Fights are slow (`hurt = .06*r*dt*2`).
- EP: `KEP = .17` per population, `COSTK = .6` scales costs. Three shares per species: feeding, fighting one named rival species, evolving. No fight target sends that share to feeding. A species with nothing to evolve into pools 85% of its share in `cl.pool` (cap 400); species with a target draw 30% of the pool a tick. A sapient target draws at most 6 EP a second from the pool, so the last step is a race.
- A species belongs to one clade. Points are wasted if a rival gets there first.
- Leaps (`evoTargets`): a species may also evolve into any free species beyond children that a rival holds or whose time is over, for the summed cost of every step. This exists so a clade is never locked out by rivals holding every gateway, and so a clade that falls behind can buy its way back. The tree also has cross-links (more than one ancestor for most gateways).
- A species can be evolved up to 35 My before its era (`SLACK`), sapients not before their era. Past its era it feeds at down to 30% (`eraFit`).
- A new species starts as two well-fed populations near the parent (best tile within 2, fit at least .2). If nowhere near suits it, the evolution is on hold: the Species window says where it would need to be.
- Catastrophes never end a clade by themselves (two refuge populations). Famine cannot kill a clade's last two populations. AI predators attack only when hungry, less on Gentle, and leave clades of three or fewer alone below Fierce.
- The first clade to evolve a sapient species wins. In games with rivals, the player also wins by outlasting all of them. The score combines milestones, living mass, and species, with a 1.5× multiplier for sapience.

## Interface notes
- Layout is chosen in `UI.layout`: `body.phone` under 720 px wide or 560 px tall (docked panel with tabs, map between), `body.phone.land` sideways (panel on the right), otherwise floating draggable windows. Touch devices get `body.touch` (16 px text, 44 px buttons).
- The 3D view is the `#view` box, not the window. Use `VIEW.w`, `VIEW.h` and canvas-relative pointer positions (`vxy`), never `innerWidth`.
- Tap rules (`UI.tap`): creature = select (again = let go); ground with one of yours selected = move there; Attack button then a rival = attack. `pickCreature` picks the nearest creature within a generous radius. "Whole species" sends orders to every population of the species.
- Tree, Game and Result windows pause the game (`UI.modal()`). The Species window is rebuilt only when its key changes and never while a select or slider is in use.
- `narrate` reaches the interface through `typeof UI!=='undefined'` (version 1 tested `window.UI`, which is never set for a `const`, so the narrator never showed).
- Keyboard and joystick pan move `CAM.tx/tz` directly (version 1 multiplied by dt twice and barely moved).

## Renderer notes
- Creatures are one smooth mesh per species (`28-skin.js`), skinned on the GPU: each animal gets a row of bone matrices (3x4, up to `MAXB = 30` bones) in a float texture; vertices blend two bones. Patterns, countershading and fur streaks are computed from the rest-pose position, so they stay on the body as it moves. Rigid extras ride on their bone and are drawn with the instanced primitives.
- Detail levels by screen size (`lodFor`): full mesh and all extras, mid mesh and big extras only, coarse mesh and no extras (fliers keep wings). LOW 34/18/11 grid cells along the longest side, MEDIUM 46/22/12, HIGH 60/28/13, MAX 84/38/15. A species' coarse level is built the first time it is drawn (a few ms); finer levels are built from a queue, one per frame. In `?test` mode `LN.frame()` finishes the queue first.
- Building the finest level of all 106 species at HIGH takes about 2.5 s in Node (`node test/skinnode.cjs 60`): 24 ms on average, up to about 70 ms for the biggest bodies. The coarse level takes 2 to 3 ms.
- One instance format for primitives: mat4 + rgb + material (0 plain, 1 snowy, 2 emissive, 3 lumpy, 4 fur or feathers, 5 glossy, 6.x patterned skin, 7.x wet patterned skin, 8.x foliage: lumpy clumps with ragged leafy edges, the shadow pass cuts the same holes). Non-uniform scale only at the leaves of the matrix stack.
- One animal stands for a population, sized to its tile (`CS*(.46+.042*size)` over the plan's length), with a youngster beside it above 72% population. A ring in the clade colour lies under each animal; the selected one gets a pulsing yellow ring and a rim glow. Hit animals flash red.
- Plants in front of an animal are stippled away in a circle around it (screen-door dither in the plant fragment shader, only where `uSway` is 1, so not on the animals' own extras), so animals stay visible in dense forest. `poseCreature` records each drawn animal in `SEE`; `occPack` turns them into screen circles and depths, selected first, then yours, then the biggest on screen, up to `Q.occ` (8, 12, 16, 24 by tier). Plants still cast their full shadows. (`OCC` is taken: it is the simulation's tile-occupancy array.)
- At most two small trees a tile (one scale tree), out at the corners; the rest is undergrowth. Far plants (`PLOD`, beyond 45 + 0.15 x camera distance; 30 + 0.1 on MEDIUM; everywhere on LOW) use a low-poly sphere and skip twigs, which halves vegetation triangles when zoomed out.
- Ground cover (`buildCover`) is a disc of grass tufts, or fern fronds before grasses (`FLORA_GRASS`), around the camera, thinner where animals have grazed (`CPL / CPLC`), rebuilt as the camera moves. Not drawn in the shadow pass, not on LOW, not beyond camera distance 150.
- Terrain: material weights per tile (sand, mud, leaf litter, snow) interpolated to vertices (`MATS`), baked hollow darkening from the height field (`TAO`, in `commitHeights`), caustics on the sea floor. Water: depth colour, light through wave crests, sky reflection, sun glitter, ragged shore foam and surf lines.
- Post (`46-post.js`): scene into a multisampled target, depth resolved by blit; occlusion from depth (radius grows with camera distance), bloom from a 13-tap bright pass and blurs at quarter and eighth size, grading warmer in hothouse eras, cooler in ice ages, greyer under ash. If any target is incomplete, post switches itself off.
- Quality (menu and Game window; saved in localStorage `lineage.q`; touch defaults to MEDIUM): LOW no post, coarse plants, no ground cover. MEDIUM 2x MSAA, bloom and grading, half ground cover. HIGH 4x MSAA, half-size occlusion. MAX dpr 8, 8x MSAA (or the GPU's maximum), full-size occlusion with 16 samples, 4096 shadow map with 9 taps, vegetation x1.4, ground cover x1.5.
- Scene load measured on 2026-12-18 at HIGH (zoomed in to zoomed out): skinned creatures 16k to 80k triangles; vegetation 1.4M to 3.5M triangles (Cenozoic forests are the heaviest); ground cover up to 1,600 tufts.

## Headless tests
- `python test/ui.py desktop|phone|land|all [seconds]`: interface screenshots (`Q=max` etc. picks the quality).
- `python test/flow.py desktop|phone`: clicks and taps through the real interface and prints what happened.
- `python test/look.py scen seconds dist pitch name [quality]`: graphics shot with the interface hidden.
- `python test/zoo.py prefix "id,id,id;id,id,id" [dist] [pitch] [yaw]`: groups of species on a bare stage, one browser (`MOVE=1` walking, `HIT=1` fighting, `T` seconds of animation). `python test/parade.py` is the single-group version.
- `node test/skinnode.cjs [R] [ids]`: builds every species' skin in Node and reports vertices, triangles, time, broken values and bone ranges.
- `python test/cam.py parade id1,id2 [dist] [pitch] [name]`, `python test/events.py`: creature parade; asteroid and Result window.
- `?test` stops the frame loop: `LN.sim(sec, speed)`, `LN.frame()`, `LN.state()`, `LN.start({scen, rivals})`, `LN.auto(on)`, `LN.jump(mya)`, `LN.win()`, `LN.show(k)`, `LN.close(k)`, `LN.select(i)`, `LN.flat()` (bare stage, no plants), `LN.parade(ids)`, `LN.skinInfo()`.

Balance by harness, not by feel: `START=eucritta test/bal.sh "1 2 3 4 5 6"` (`SCEN=1|2` for the other scenarios; `WHY=1 LOG=1 node test/simnode.cjs 1800 0 2 <seed>` shows causes of death and the log). On 2026-12-15, auto-played Eucritta, six seeds: 12 to 18 populations after 5 minutes, 35 to 88 after 10; a sapient winner at 59 to 30 Mya in five, one game ran to the present. Results swing with seed and starter.

## Not done yet
- Not played by a person since the rework: pace, balance against a real player, MAX tier on a real GPU, touch feel, and frame rate on a real phone with the new graphics (headless tests run on a software GPU, so they show correctness, not speed).
- Possible next steps for graphics: a Web Worker for skin building (a new species can cause one hitch of up to ~80 ms at HIGH), a 3D portrait of the selected species in Creature Command, ambient life (dragonflies, pterosaurs, birds).
- Root `CLAUDE.md` / `README.md` table rows are added by `commit-lineage.cmd` (through `docs-rows.py`).
- Arcade lobby card and the written guide are still to do at publish time.

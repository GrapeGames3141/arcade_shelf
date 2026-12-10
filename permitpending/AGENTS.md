# Permit Pending — agent notes

You are Gus, an unlicensed beaver civil engineer in Fennick Falls. The humour: town projects as briefs, Gus's "improvements", Inspector Pratt's
citations, and a completion report signed off by both. The user's idea of 2026-12-08 ("a beaver helping with civil engineering", the comedy
variant of Beaver Works in brainstorming.md). Built the same day as Good Help and Operation Blackout.

`permitpending.html` is generated: **edit `parts/*`, then run `python build.py`.** Test API: `window.PP`. Harness: `python test/shot.py ...`.

## File map (parts/)
| file | what |
|---|---|
| kit files | see "Shared kit" below |
| `20-world.js` | town ground `GR = 0.5` (creek bed about 1.4 m below), `terrH` (meadow, sunken square, Public Works yard, Main Street, creek channel, culvert berm), creek segments `SEG` (one per metre of z), buildings, pool, `supportAt`, `collideCircle`, nav (creek blocked except bridge and berm), terrain mesh, static scene, signs atlas, `setSky` |
| `30-beaver.js` | Gus: land/swim/dive movement, hop, scurry, the model (paddle tail, teeth, hard hat) |
| `40-sim.js` | water (pond targets, flood fill on a 64x64 grid, smooth water mesh), dams (`effCrest`, culvert plug, `addToDam`, dam drawing), materials (`MATDEF`, floating drift), gnawing (trees fall into a log and two sticks; `GNAW` list for other things), Inspector Pratt (suspicion, citations, dismantling, patrols, investigating tail slaps), townsfolk and crowds, context helpers |
| `60-levels.js` | the five projects |
| `95-game.js` | `GAME` hooks, sounds, music, `window.PP`, boot |

## How the water works
- Each segment has a dam crest. Walking upstream from the outlet, a crest higher than the water starts a pond, which holds until the bed rises
  above it. Effective crest = bed + height x (0.72 + 0.28 x seal); mud adds seal (0.34 a load). The culvert segment passes water until plugged
  (4 loads), then holds to the berm top (0.35) and more loads build on top.
- Water rises at 7.5 cm/s and falls at 16 cm/s toward the target. The flood fill (every 0.3 s) spreads from the channel to connected cells
  below their row's level; `FLOOD.area` counts cells outside the channel and `FLOOD.areaBy` the meadow, square, yard and street.
- Anything above town level (0.5) floods the whole flat town. That is intended for the bridge level (deck 0.95) and very funny.
- Material values: stick 14 cm, log 30 cm (heavy), mud 8 cm + seal, sapling 14, plank 20, cone 10, sign 15, noodle 6.

## Inspector Pratt
Suspicion rises 3/s when she sees Gus, 15/s if he carries, gnaws or builds (x1.4 within 5 m, lesson `susK`), and falls 6/s out of sight.
Diving hides Gus. At 100 she chases; within 1.3 m on land = citation (carried item confiscated, 1.4 s stun); 3 citations = fail.
She dismantles any dam she walks past (crest over bed + 0.45 or a plugged culvert), 22 s cooldown per dam. A tail slap within 22 m sends her to look.

## Projects (60-levels.js)
| # | id | core |
|---|---|---|
| 1 | `culvert` | plug the culvert (4 loads), reclaim 90 m² (meadow counts fully, other ground half); extra: gnaw the NO BEAVERS sign, water over the path, no citations |
| 2 | `bridge` | 6 logs in the dam within 3 m of the bridge, water within 15 cm of the deck (max level from 3 m upstream to 1 m downstream); ribbon-cutting at 10:26-10:31 (gnaw the ribbon first = extra), flood the ceremony = extra |
| 3 | `pool` | 8 loads into the lodge in the pool, gnaw the lifeguard chair; Tyler hauls Gus out when he can reach him (checks his phone a lot); extra: noodle in the lodge, dive off the board, no citations |
| 4 | `arbor` | gnaw the 8 planter saplings (witnesses shout for the inspector), a 1 m dam; mayor's speech at the gazebo from 2:27; extra: gnaw the podium during it, all 8 saplings in a dam |
| 5 | `hearing` | flood the sunken square 30 cm deep before 5 PM (auto-finishes); extra: Public Works yard, 1.5 m dam, no citations |

## Findings
- An under-ground grass plane at the old town height hid the creek; keep the big ground box well below the bed.
- Water as one smooth mesh (flooded cells plus a one-cell ring, vertex heights from row levels) meets the banks cleanly; boxes per row stair-stepped.
- With the town at the culvert berm height, plugging flooded everything: raising the town to 0.5 keeps floods in the low ground.

## Test recipe
```
python build.py
python test/shot.py bots 0 1 2 3 4     # test/bots.js: gather, gnaw, build through the real context actions
python test/shot.py fuzz | mobile | menu | js "PP.start(0)" "PP.step(5)" "shot:name" "PP.state()"
```
Port 8782. Tested 2026-12-08: all five bots complete their objectives; fuzz clean; phone run moved Gus by joystick, buttons and pause registered.
## Shared kit (same files in goodhelp, permitpending and blackout)
`00-util.js`, `10-gl.js`, `15-human.js`, `70-audio.js`, `80-input.js`, `85-ui.js`, `90-main.js`, `shell.html` and the first part of `style.css`
are one shared kit, copied into each of the three games (built 2026-12-08). A fix to one copy usually belongs in all three.
- `10-gl.js`: the Staff Training cartoon renderer opened up for outdoor scenes: the shadow box follows the player (`LIGHT.center`, `LIGHT.ext`),
  `LIGHT.bg` sky colour, `LIGHT.inkFar` ink distance, `LIGHT.glassA`, `uTime`, custom 32-bit meshes (`addGeo(name, P, I)` adds a prim to every SET,
  used for terrain and water), and outdoor materials by `aR.x`: 8 grass, 9 soil, 10 asphalt, 11 water (animated), 12 sidewalk, 13 terrain blend
  (`uv.x` dirt, `uv.y` mud), 14 lap siding, 15 shingles, 16 vertical planks, 17 bark, 18 brick.
- `15-human.js`: every person: a rig with named poses, a walk cycle, hands computed in update (`humanHands`, so held items work when stepped headless),
  plans of steps (`st.go/wait/pose/face/say/do/until`, `setPlan(h, name, steps, prio)`, `h.schedule(h)` supplies the next plan), `hsay`, `sees`,
  and a nav grid with A* plus string pulling (`navBuild`, `navPath`). The game supplies `humanCollide(h)` and `losClear`.
- `85-ui.js` + `90-main.js`: lesson flow (menu, briefing, play, pause, report card), objectives (`OBJ.inc/set/done/fail`, text with `{n}`),
  `later()` on game time, narration, toasts, pops, speech bubbles, chase camera with blockers, the main loop and the test API. A game defines
  `GAME` (hooks: init, start, update, draw, context, press, focus, camOpts, camBoxes, chips, meter, labels, report, state) and `LESSONS`.
  Lesson hooks: `setup`, `tick`, `context(cx)`, `beforeEnd(win)`, `bonus()`, `finishOnDone`, plus game-specific `on*` callbacks.
- `80-input.js`: tank steering (up = forward); one fixed touch joystick bottom-left that self-heals (blur, pagehide, visibility, lostpointercapture,
  window pointerup); five buttons `jump`, `a` (E), `b` (F), `voice` (Q), `zoom` (Shift). Mouse drag on the left half is a floating stick.

## Refinement pass (2026-12-09)
- Steering: phones felt clunky, so turning now follows Staff Training: `steerTurn(base, steer, spd, full)` in `80-input.js` applies a response curve
  (|steer|^1.5, so small sideways pushes turn gently) and slows turning as speed rises (x0.55 at full speed). Staff Training's final touch layout is
  the same fixed stick bottom left, so the stick itself is unchanged.
- People: Staff Training's face on every person (head x1.16, big eyes with a highlight, rosy cheeks, brows that frown when angry, a smile or a
  talking mouth, fuller hair, oval shoes). Arm poses that put the hands over the head (clipboard, carry, hold, phone, look) were re-angled.
- Camera near plane 0.12 (was 0.06), so distant ground and flat decals stop flickering.
- Gus: rounder head, big eyes with highlights, brows, cheeks, whiskers, pink-lined ears, split teeth, visible front hands, a proper hard hat.
- Steering sign (2026-12-09, user: "keyboard feels inverted for turn"): heading h faces (sin h, cos h) with x east and z south, so a rising h
  turns LEFT on screen. `steerTurn` now returns the negative, so D and stick-right turn right. Staff Training does the same (`c.h -= steer`).

## Dec 9 fixes (signs, culvert, water)
- Signs use the kit's `signBoard(x,y,z,ry,w,h,rect,board,d)`: a board plus a thin text face on the front only (a textured box shows the text mirrored on its back and stretched on its sides). Atlas text uses `fitText()` so long names shrink to fit.
- Culvert: the berm's channel section ends in a steep face hidden inside thick concrete headwalls with the pipe mouth open through them (jambs, lintel, corner fillers, rim, dark inside). The plug pile draws at the upstream mouth (z - 1.7).
- Water: a pond is capped at its spill height (`spillLevel`: minimax path round the dam on the 1 m grid, dam row blocked). When a pond is spilling, `floodFill` runs an overflow sheet from the lake edge (flat spread up to 9 cells, any downhill run continues) and fills basins it reaches to their rim (`basinGrid`, depression-filled heights), easing in about 4 cm a tick. `FLOOD.kind`: 1 lake, 2 sheet, 3 basin; `FLOOD.cur` holds levels for 2 and 3. A cascade and foam draw where water tops a crest.
- Bridge deck lowered to 0.72; level 2's goal is now "water to the bridge beams" (deck - 0.3).
- Nav only lets people cross the creek within 0.55 m of the berm centre line, where the top is flat. The park path is laid across the berm.
- Pratt's citation chase follows navPath (re-pathed every 0.8 s). If Gus is on a cell she can't walk to (the water) for 4 s, she gives up with a line. When dismantling a dam she stands 3.2 m from the channel centre.

## Dec 10 shape pass
- Trees use the kit's `cartoonTree` (root flare, tapered trunk, forking branches, clumps at branch ends, lighter tops and darker undersides).
- Terrain now spans ±75 m, with rolling country beyond 40 m. Main Street runs to ±76. The county road (`COUNTY.z` = ±31.4) crosses both ends of town, and the creek enters and leaves under it through concrete box culverts with wing walls. Beyond them is a fixed 'creekOut' water strip.
- Houses face the nearest road, each with a front path, and have gable prism roofs with wall-coloured gables, a chimney, a porch gable, steps, and framed, shuttered windows. `pavePath()` lays paths over the ground: park-path spurs at both ends to Main Street (the path now detours round the pool fence), steps down into the square, the diner forecourt and the Public Works driveway.
- Shops have false fronts with cornices and brackets, framed windows with a mullion, recessed doors, striped sloped awnings with a valance, and framed upper windows; shop heights are 5.4–6.4. The hall has a gable roof, a clock cupola, a pediment portico, steps, a double door and tall windows. The diner has rounded corners, red and chrome bands, framed windows and a porthole door. The Public Works shed has a gable roof, a ribbed roll-up door and a side door.
- The truck uses the kit `drawCar(..., 'pickup')` with an orange stripe, a light bar and cones.
- The beaver has a pear body (hips and chest), a fur tail base, an oval scaly paddle with a crosshatch, and webbed back feet.
- Placement (Dec 10): the house that sat over the creek moved to (-11, 25.2). The oaks that stood in Main Street moved to (29, -3) and (-30, -12), and the one beside a house to (17, -21). Two creek trees that were inside the diner and a house moved along the bank. A check of houses, oaks and creek trees against the creek, roads, buildings, the pool and the square comes back clear.
- Trunks (Dec 10): kit 'taper' geometry (top 0.72 of the bottom). cartoonTree draws one tapered trunk from the ground to the fork (the two-piece trunk left a ledge). The bark shader blends its noise across the UV wrap, so there's no vertical seam.

# Good Help — agent notes

You are Tucker, a golden retriever, "helping" Gail in her back garden. The humour: the dog grades himself (helpfulness only goes up), Gail's
patience is the real score, and the report card is a "performance review" with Tucker's self-review and Gail's small print.
The user's idea of 2026-12-08 ("gardening? an animal helps"), built the same day with Permit Pending and Operation Blackout.

`goodhelp.html` is generated: **edit `parts/*`, then run `python build.py`.** Test API: `window.GH`. Harness: `python test/shot.py ...`.

## File map (parts/)
| file | what |
|---|---|
| kit files | see "Shared kit" below |
| `20-world.js` | the yard: `SOLIDS` (house, deck, fences, shed, compost bin, trunks, bird bath, raised beds `BEDS`), `SPOT`, `supportAt`, `collideCircle`, `humanCollide`, `losClear`, nav, static scene, `setSky(morning/noon/evening)` |
| `30-dog.js` | Tucker: tank movement, zoomies, scripted jump arc, sit/dig/roll/shake/eat/bath/timeout modes, the dog model (floppy ears, plume tail, wet and stink effects) |
| `40-sim.js` | items (`ITEMDEF`, grab/drop/give), holes, bulbs and lettuce, the hose (verlet rope, spray drops, water targets `WTARGETS`, kink, peering), Gail (patience, `LINES`, `gailReact`, porch chase, hole discovery), Tucker's actions (bark, jump/greet, puppy eyes, shake, bury), critters (rabbits, the mole, Pickles the goat, the pumpkin) |
| `60-lessons.js` | the five lessons, Gail's routines (`bulbRoutine`, `idleWeeding`, `coffeeBreak`), Mr. Pruitt, the judge, the bath tub |
| `95-game.js` | `GAME` hooks (context buttons, HUD chips, labels, report card), sounds, music, `window.GH`, boot |

## How it plays
- Controls: W/S walk, A/D turn, Space JUMP (hop; a person within 1.9 m in front is greeted), E PAWS (dig, bury what you carry, roll, shake),
  F MOUTH (grab, drop, give, sit, puppy eyes, stand up), Q BARK (scares critters within 8 m), Shift ZOOM (2.2 s at 6.4 m/s, 3.6 s cooldown).
- Gail's patience (0-100, starts 80): `PAT` table (lawn hole -6, bed hole -9, dug bulb -10, jump -6, stinky jump -12, soaked -12, bark spam -4,
  wanted item +16, puppy eyes +10 once per 12 s). She also finds holes she did not see dug (`gailInspect`). At 0 she chases for 12 s; caught = 9 s
  porch time out and a grade penalty. Lessons can scale reactions with `patK` or turn hole anger off with `digOk`.
- Grade: 62 + 10 per extra credit + Gail's patience/25 - 4 per porch visit (A+ 96, A 86, B 76, C 66).

## Lessons (60-lessons.js)
| # | id | core |
|---|---|---|
| 1 | `bulbs` | dig up 6 bulbs she planted, return 3 (she replants); extra: fetch the trowel when asked, 8 lawn holes, no porch |
| 2 | `water` | tug the hose so she drops the nozzle, grab it (the spray goes where Tucker looks), sit on the hose while she waters until she peers into the nozzle, then stand: face splash; water 3 targets; extra: Mr. Pruitt over the fence, all three veg beds |
| 3 | `pests` | catch the mole 3 times (dig at its head while it is up), chase off 4 rabbits, bury the gnome; extra: lettuce over half, bury Gail's glove |
| 4 | `compost` | roll in the compost, jump on Gail twice while stinky, eat 3 treasures; a stinky dog she sees gets a bath if caught; extra: no bath, shake off on her after a bath |
| 5 | `pumpkin` | protect the pumpkin from Pickles until judging at 10:42 (eaten = fail), give the judge 3 gifts, sit pretty while he inspects; extra: blue ribbon (over 80 %), herd Pickles home 3 times |

## Findings
- Hands must be computed in the update, not only when drawing: headless stepping skips drawing, so the nozzle sat at a stale hand position.
- A lesson's context override must not replace STAND UP while sitting, or the second press sits again (the hose kink failed that way).
- Gail's watering timer only runs while water actually flows, so the kink gag can complete; the peering spray is aimed at her face from the hand.
- The hose reaches 25 m (33 nodes x 0.78 m); the end pulls its holder back. Dog spray pitch 0.5 rad so the kitchen window and Mr. Pruitt
  (moved to 17.4, -3.4, over the fence) can be reached.
- After a stinky greeting Gail reels for 2.8 s (`gag` plan), otherwise she catches the dog for a bath the instant he lands.

## Test recipe
```
python build.py
python test/shot.py menu
python test/shot.py bots 0 1 2 3 4     # test/bots.js plays each lesson through the real context actions and prints RESULTS
python test/shot.py fuzz               # 130 s of random input per lesson; fails on NaN, prints console errors
python test/shot.py mobile             # 390x844, real loop, CDP touch on the joystick, all five buttons, pause
python test/shot.py js "GH.start(1)" "GH.step(5)" "shot:name" "GH.state()"
```
Harness serves this folder on port 8781 with Chrome + SwiftShader; `?test` stops the real-time loop so `GH.step(sec)` drives the sim.
Tested 2026-12-08: all five bots complete their lesson objectives; fuzz ran all five with no errors; phone run moved the dog by joystick and registered all buttons and pause.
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
- Dog model rebuilt to Staff Training's pet rules: bigger head, big eyes with two highlights, brows, muzzle puffs, round floppy ears, a ball at
  each shoulder and hip with tapered legs and oval paws, a capsule tail drawn in `SET.dynN` (no self-shadow stripes), a slimmer collar with a tag.
- Holes: the user saw floating dirt and blinking holes. Hole discs now sit 1-2.6 cm above the ground in three layers (pit, darker centre, rim);
  a bed hole is clamped wholly inside its bed; the dug-out pile is placed on the real ground beside the hole.
- Steering sign (2026-12-09, user: "keyboard feels inverted for turn"): heading h faces (sin h, cos h) with x east and z south, so a rising h
  turns LEFT on screen. `steerTurn` now returns the negative, so D and stick-right turn right. Staff Training does the same (`c.h -= steer`).

## Dec 9 fixes (hose, patience, Gail)
- Watering Day: `dropNozzle(fling, plan)` flings the nozzle 1–2.4 m towards Tucker, sets `HOSE.wild` (the loose nozzle thrashes about) and gives Gail a priority-3 'lost' plan before she goes after it. A tug costs about 6 s of shrug, stomp and anger; a face full of water costs about 6 s of soaked and facepalm.
- Tug, face splash and soaking Pruitt now go through `gailReact` (PAT tug -7, splash -10, pruitt -6), so they can trigger the porch chase. Crossing 35 patience gives a warning line and a narration explaining the porch.
- Gail's overall straps are short shoulder pieces (they used to poke up past her shoulders).
- The dog has a second collider at the head (0.62 m forward, r 0.28), so his nose stops at fences and walls.
- While Tucker holds the nozzle, `dogSprayPitch` aims for him. It lobs onto a target he faces within about 20° and 9 m, using the high arc when the low one would hit a fence (Mr. Pruitt). It uses a 1.0 rad arc when a fence is just ahead, and 0.5 otherwise.
- `doJump` refuses while already jumping (the jump at a person used to restart in mid-air).
- Pest Control mole: before popping up, the next molehill rumbles for 2 s (it shakes, puffs dirt, and gets a "SOMETHING STIRS ▼" label). Then the mole stays up for 4 s with a "MOLE! DIG n" countdown, and the first appearance gets a narration line. It prefers molehills 2.5–8 m from Tucker. A dig started on the molehill while the mole is up catches it (`MOLE.held` freezes its timer), so the 0.8 s dig no longer races the mole ducking. A simulated walking player catches 3 in about 21 s.

## Dec 10 shape pass
- Trees use the kit's `cartoonTree`, and the apple tree has fruit. The bird bath has a plinth, a baluster pedestal, a bowl, a rim and water. The grill is a kettle grill (bowl, lid, legs, wheels, side table). The gnome has boots, a belted round coat, mittens, a big beard and a floppy hat.
- Note: `wideShot` (the fixed-camera test shot) doesn't frame correctly in this game; use `modelShot` with a teleported dog instead.
- Vegetables (Dec 10): tomato plants in their cages (stem, climbing leaf clumps, three trusses of ripe, ripening and green tomatoes with calyxes), carrots (orange shoulders and feathery five-frond tops), lettuce (a rosette of cupped leaves with a pale heart; leaves drop as hp falls) and tulips (stem, two leaves, four-petal cup).
- Trunks (Dec 10): kit 'taper' geometry (top 0.72 of the bottom). cartoonTree draws one tapered trunk from the ground to the fork (the two-piece trunk left a ledge). The bark shader blends its noise across the UV wrap, so there's no vertical seam.
- Porch railing: six posts with caps (corners, mid-span, either side of the step), a capped top rail, a bottom rail and balusters every 0.22 m.

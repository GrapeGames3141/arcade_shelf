# Operation Blackout — agent notes

You are Agent Hazel, a squirrel who treats every job as a covert mission, in the cul-de-sac Maple Court. The humour: thriller briefings, Gary and
his "squirrel-proof" feeder, chain reactions when houses go dark, a debrief with HQ's assessment and Gary's incident log. The user's idea of
2026-12-08 ("a squirrel destroying a neighborhood one gnawed wire at a time"), built the same day as Good Help and Permit Pending.

`blackout.html` is generated: **edit `parts/*`, then run `python build.py`.** Test API: `window.OB`. Harness: `python test/shot.py ...`.

## File map (parts/)
| file | what |
|---|---|
| kit files | see "Shared kit" below |
| `20-world.js` | `HOUSES` (gary, kow, hen, aber, shah; rotated to face the circle; `toLocal/toWorld`, gable `roofY`), `POLES`, `TREES` (HQ is the big oak with the hollow), `FEEDER`, ground collision, nav, static scene, `setSky(day/dusk/night)` |
| `30-squirrel.js` | Hazel: modes ground / climb / perch / wire / roof / canopy / feeder / air, leap targeting, landing tests, wire catenary `wirePt`, the model (shades, cheeks, S tail) |
| `40-sim.js` | climbables, wires and the grid (`buildWires`, `XF` transformers, `housePowered`, `gridUpdate`), house outages and residents coming out, gnawing (house wires snip; main lines zap), sparks, feeder, seeds and the HQ stash, Gary and his super soaker, Duke, chitter |
| `60-missions.js` | the five missions, the Shahs' garage door and party, the Henderson display, Gary's inflatable Santa, windows and the street lamp |
| `95-game.js` | `GAME` hooks, sounds, music, atlas, `window.OB`, boot |

## The grid
Power enters from the south: S0 (off map to P0), then S1..S5 pole to pole (P0..P5). Transformers: P2 feeds Gary, P3 the Kowalskis, P4 the
Hendersons, P5 Mrs. Abernathy and the Shahs; each house has its own drop wire `D_<key>`. A house is powered while every main span up to its pole
and its drop are intact. Cutting a drop is a snip (1.6 s); cutting a main span (2.4 s) blacks out everything past it and zaps Hazel (stun, falls,
crispy for 18 s). Missions can armour a wire (`guard`): it can be walked but not gnawed.

## Movement notes
Run into a pole, tree or the feeder pole to climb (forward = up, sideways circles the trunk). At a pole top face a wire and push forward to get on;
on a wire, a hard left or right for 0.22 s turns round; an end that is a house puts Hazel on its roof. Leap targeting: from anything elevated,
a feeder, pole top or branch within 6.6 m and 0.45 rad of the heading gets an arc tuned to land on it. Landing order: wires, pole tops, feeder,
canopies, roofs, trunks, ground.

## Missions (60-missions.js)
| # | id | core |
|---|---|---|
| 1 | `orientation` | cut Gary's drop, stash 6 seeds (6 fit in the cheeks); Gary comes out with a super soaker after 3.4 s at his feeder (soaked: slower, drops 2 seeds); extra: never soaked, never zapped, chitter from Gary's roof while he is outside |
| 2 | `cascade` | 3 houses dark at once; Kowalski dark after 4:00 (stream); extra: all 5, Abernathy after 4:15, never soaked |
| 3 | `spin` | baffle, motorised spinner (flings after 0.9 s while Gary has power), armoured Gary drop: cut the main line further up, leap from Gary's roof to the feeder, stash 10; extra: steal while Gary checks the wires, stash 15, never soaked |
| 4 | `garage` | Mr. Shah opens the garage for drinks; cut the Shahs' power while it is open, Duke gets loose 2 s later, lure him within 1.7 m of the grill (brisket heist); extra: corn from the table, lead Duke to Gary, never zapped |
| 5 | `lights` | night; be on a wire or pole at 5:59; the display switches on at 6:00 and must go dark within 7 s (cut too early = generator = fail); Henderson drop armoured, so cut S3 or S4; extra: deflate Gary's Santa, whole court dark, never soaked |

## Test recipe
```
python build.py
python test/shot.py bots 0 1 2 3 4     # test/bots.js plays each mission through the real actions
python test/shot.py fuzz | mobile | menu | js "OB.start(0)" "OB.onWire('S3')" "OB.step(1)" "shot:name" "OB.state()"
```
Port 8783. Tested 2026-12-08: all five bots complete their objectives; the roof-to-feeder leap lands; fuzz clean; phone run registered joystick, buttons and pause.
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
- Hazel: the tail is one bushy plume of overlapping puffs along a curve (it read as a stacked caterpillar), big eyes, tufted ears with pink
  insides, cheeks that puff with each seed, shades pushed up on the brow, big haunches and small front paws.
- Steering sign (2026-12-09, user: "keyboard feels inverted for turn"): heading h faces (sin h, cos h) with x east and z south, so a rising h
  turns LEFT on screen. `steerTurn` now returns the negative, so D and stick-right turn right. Staff Training does the same (`c.h -= steer`).
- Houses rebuilt (`drawHouseShell`, `HSTYLE`): foundation, corner boards, frieze, real triangular gable ends (`prismGeo()` in 10-gl.js),
  roof slopes with overhang, fascia, gutters and ridge cap, chimney, framed panelled door with transom, porch roof (gable, flat or wide) on posts,
  framed windows with mullions, sills and coloured shutters on all sides, panelled garage door, porch light, shrubs, flower bed; picket fences on
  two lawns. `roofY` = EAVE + 0.12 + PITCH x (d/2 + 0.55 - |lz|) to match the thicker roof.
- Cars rebuilt (`drawCar`, kinds sedan / suv / pickup): body with rounded ends, cabin with raked windscreen and rear glass, side windows and
  pillars, mirrors, headlights, tail lights, bumpers, grille, tyres with hubs in wheel arches, pickup bed. Cars block the camera now.

## Dec 9 fixes
- The SQUIRREL PROOF sign is a `signBoard` facing the street, held on the feeder pole by two clamps (it used to float beside the pole).
- Lights On (mission 5) was reworked: the main goal is to black out the Hendersons before the 6:00 switch-on, and cutting early is the point. Extra credit for cutting during the countdown. The clock runs 5:53–6:06 at 0.12 game-min/s, about a minute to switch-on. Once the house is dark, G.time jumps so the countdown and the "LET THERE BE... ...LIGHT?" fizzle play about 10 s later. If the display does come on, you still get 6 s of grace to kill it. The old generator rule and the 'pos'/'fast' objectives are gone.
- Cascade (mission 2): the only required goal is three houses dark. The stream (4:00) and the stories (4:15) are bonuses, and a house that is already dark when its time comes counts. The clock runs 3:57–4:25 at 0.4 game-min/s (about 8 s to 4:00, about 45 s to 4:15). The bot cuts early and checks both bonuses.
- `sqLeap` refuses while the squirrel is in the air (mid-air leaps used to chain into flight).
- Gary: he comes out after `garyWatch` seconds of the squirrel at the feeder (default 4.5, Orientation 6, Spin Cycle 4; it used to be 1.6, 3.4 and 2.2). Watch decays at 0.6× when you leave.
- Chitter decoy: chittering more than 6 m from the feeder while Gary is inside sends him to the front window for 8 s (`GARY.distract`), and the feeder goes unwatched. If he's outside with the soaker, he runs off to the noise, looks around and goes back in (plan 'decoy'). The HUD shows "At the front window (distracted)" and "Chasing a noise", and the first use of each gets a narration line. There's a tip in Orientation.

## Dec 10 shape pass
- Trees use the kit's `cartoonTree`. The squirrel's tail is one smooth swept tube (`tailMesh` and `tailCurve`, 17 rings by 12 segments, rebuilt each frame) instead of stacked puffs, and the ears are rounded with pink insides and a wisp of a tuft. `drawCar` moved into the kit.
- The entrance road and sidewalks run to z ≈ 95, with gaps in the hedge and tree rings for it, and the ground plane is 320 m. Pole P0 moved off the road to x = -8.2.
- Frontage (Dec 10): each house has `h.kerb` (the lot front at the circle kerb) and `h.drive` (the driveway lx, on the right). Driveways run to the kerb, with a front walk from the door to the driveway, and the mailbox stands at the kerb beside it. Cars are parked on the gary, aber and shah driveways (nose to the house), with a fourth at the circle kerb. Shrubs and the flower bed are on the left only. Flowers have stems, leaves, five petals and a centre. The picket fences stop at the driveway. Tree t7 moved off the sidewalk to (10.2, 17), and pole P5 moved out of the Abernathy driveway to (14, -9). There's an overlap checker script in the session notes: trees, poles and cars against houses, driveways, roads and sidewalks.
- Trunks (Dec 10): kit 'taper' geometry (top 0.72 of the bottom). cartoonTree draws one tapered trunk from the ground to the fork (the two-piece trunk left a ledge). The bark shader blends its noise across the UV wrap, so there's no vertical seam.
- Roads (Dec 10): the entrance road starts inside the circle (z 3–95), with kerbs along it and a gap in the circle kerb to match. Sidewalks are 1.4 m wide at x ±5.35, plus a ring sidewalk round the circle at r 12 (72 segments, open at the entrance). Pole P3 moved to (-10.7, -14.4), off the ring.

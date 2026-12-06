# Staff Training — agent notes

You are the cat. The staff are a human couple, Marcus ("Can Opener") and Dana ("The Lap"). 68 lessons in one apartment, in chapters:
Basic Training (1-6: breakfast, second breakfast, the laptop, doors, fetch, the bed), Everyday Life (7-12), Company (13-15), Holidays (16-18),
then the generated Advanced Course (19-68, harder repeats of 1-6).
Heavy on humour: the manual's smug narration, the staff's speech bubbles, and the report card carry most of it.

`stafftraining.html` is generated: **edit `parts/*`, then run `python build.py`.** No other build step.
Test API: `window.ST`. Headless harness: `python test/shot.py menu | js ... | lessons [n..] | story [n..] | fuzz [n..] | mobile`.

## File map (parts/)
| file | what |
|---|---|
| `shell.html`, `style.css` | page skeleton, HUD, manual pages (menu, briefing, pause, report card) |
| `00-util.js` | math, seeded RNG (`rnd`), `SAVE` (localStorage `stafftraining.*`, try/catch), mat4, `compose()` |
| `10-gl.js` | the Doorbusters cartoon renderer relit for a room: instanced box/cyl/sph/quad/cone, sets `room` (static, no shadow), `stat`, `dyn`, `dynN` (per-frame, no shadow), `glass`; toon bands, shadow map, MSAA MRT + ink lines; procedural materials picked by `aR.x` (1 wood floor, 2 floor tile, 3 rug, 4 wall, 5 quilt, 6 wall tile, 7 stripes); `QUALITY` tiers |
| `20-world.js` | apartment: `WALLS`, `FURN` (colliders that are also cat platforms, with `base`/`top`), `DOORS`, `SPOT` (named staff positions), static geometry, atlas art, collision (`collideCat`, `supportAt`, `topAt`), sight lines (`losClear`), camera ray, nav grid + A* for the staff |
| `25-scenes.js` | per-lesson set changes (`setScene`: long dinner table, beige couch, Christmas tree, suitcases on the bed), rebuilding the static world when the scene changes; extra spots (`tN0-2`, `tS0-2`, `tblN`, `door`, `tubEdge`) |
| `30-cat.js` | cat state `CAT`, tank movement (keys, pads, bots) and stick movement (`IN.dir`), jump targeting, edge guard on furniture, zoomies, pose blending and the cat model |
| `40-humans.js` | staff rig (two-bone IK arms and legs, named poses), plans as step lists (`go`, `seat`, `lie`, `chase`, `pose`, `say`, `do`, `until`), perception |
| `45-actors.js` | visitors (`VIS`, separate from `HUM` so the staff systems stay two-person): Junie, Greg, Rose, Lou, Priya, and Waffles the dog (own model, `drawDog`); `addVisitor(key, o)` |
| `50-sim.js` | game state `G`, time-of-day presets, all the staff lines (`LINES`), props (knock, fall, shatter, fetch), stimuli and resolve (`MOVES`, `applyStim`, `pressure`), retaliation (spray, time-out), doors, context actions (`buildContext`, `do*`) |
| `55-systems.js` | `CHAPTERS` (titles, certificates), `story(o)` (lesson base with clock events, carried items, wriggle escape), carrying in the mouth (`makeItem`, `catPick`, `catDrop`, `carryContext`), `planCarryCat`, `catEscape`, `witnesses`, `catOn`, `catSitting` |
| `57-extras.js` | the piano (paw-by-paw notes on `pianoKeys`, `MOVES.piano` noise) and the hairball hold (`hackUpdate`, staff `hairball` and `cleanup` plans, `G.pukes`) |
| `60-lessons.js` | the six Basic lessons: setup, staff schedule, what they can be talked into (`demandFor`), objectives, extra credit; the Advanced Course generator |
| `61-everyday.js` | lessons 7-12 (gifts, bathroom, wfh, couch, disc, vet) |
| `62-company.js` | lessons 13-15 (dog, niece, greg) |
| `63-holidays.js` | lessons 16-18 (bird, tree, vacation) |
| `64-chapters.js` | splices lessons 7-18 in after Basic Training (`ADV_START`, `CHAPTER_END`); lesson-only props (`LESSON.props`: ornaments, gravy boat) |
| `70-audio.js` | procedural WebAudio: meow (three levels), purr, staff gibberish voices, crashes, music loop |
| `80-input.js` | keyboard, gamepad, mouse, and touch with a fixed bottom-left joystick beside the button block (analog steering), drag elsewhere to peek; six buttons (HAIRBALL is held: `IN.hk`, `IN.hackHeld`) |
| `90-main.js` | lesson flow, report card and grades, HUD and world labels, chase camera, per-frame scene, main loop, `window.ST` |

## How it plays
- Controls: W/S walk, A/D turn, Space JUMP (hops onto the nearest furniture ahead, rise up to 1.36 m), Q MEOW (escalates over three presses),
  Shift ZOOM, E MISCHIEF, F CHARM, hold H (left bumper, the HAIRBALL button) to hack. Mischief and Charm are context buttons; `buildContext()` decides what each does and the HUD shows the label.
- Each staff member has **patience** (0-100) and, while you are demanding something, **resolve** (`h.demand.will`). Mischief lowers both.
  Charm restores patience and adds **guilt**, which multiplies pressure by `1 + guilt/100`. Resolve at 0 = they give in (`demand.def.comply`).
  Patience at 0 = retaliation: Dana fetches the spray bottle, Marcus carries you to time-out and shuts the door (lessons can override).
- Couple rules: staff within 5 m and in sight of each other halve the pressure on each other ("united front") unless the bystander has guilt >= 60;
  a bystander with guilt >= 60 blocks one retaliation ("defended"); in lesson 2 they share what they know when within 2.3 m.
- Dignity (cat, 0-100): spray -26, carried -12, bonk -4, scratching post while watched -6. GROOM within 7 s gives half back; the box restores 5/s. 0 = lesson failed.
- Asleep staff have a sleep bar; `wake` values in `MOVES` scaled by `pers.sleepK` (Marcus 0.6, Dana 1.5).
- Personalities (`makeHuman`): Marcus annoy 0.8, push 1.25 (soft touch). Dana annoy 1.2, push 0.85 (holds out, needs charm).
- Trained levels persist in `stafftraining.train` (`{feed:[m,d], door:..}`) and cut starting resolve by up to 45 %.

## Lessons (60-lessons.js)
| # | id | core | resolve values |
|---|---|---|---|
| 1 | `breakfast` | wake a sleeper (taps, stare, meow), then pressure until they feed you; eat | feed: Marcus 75, Dana 100, already fed 170 |
| 2 | `second` | get fed by both before they compare notes (within 2 m); a full bowl seen within 2.2 m is evidence | feed: 82 / 98, knows you ate 150 (eased 2026-11-26 after the user found it a tad hard; the lesson also runs 214 s, was 180) |
| 3 | `laptop` | sit on the laptop, get removed, repeat until Marcus gives up; claim a lap for 8 s | laptop 230, lap 85 |
| 4 | `doors` | paw or meow at a closed door, then do not go through: one rep; staff take turns; 3 reps props a door | 60 / 78 x 0.85^reps, occupied bathroom 50 |
| 5 | `fetch` | knock sturdy things down, staff put them back; an item is put away after its 2nd fetch | none (fetch is a reaction) |
| 6 | `bed` | STRETCH between them to push them outward, LOAF to hold; 70 % share, then stay until both sleep | none |
Lesson length is `(end - start) / rate` seconds (about 165-200 s). FINISH appears once the main objectives are done; staying on earns extra credit.
Grade: 62 + 10 per extra credit + up to 4 for dignity + up to 4 for staff patience - 4 per meltdown; A+ 96, A 86, B 76.

## Lessons 7-18 (story lessons, 2026-12-06)
Planned in `levels-plan.md`; all twelve inserted after Basic Training, before the Advanced Course. Each is `story({...})`; hooks a lesson can set:
`scene`, `events [[clock, fn]]`, `tick(dt)`, `context()`, `hiddenFrom(h)` (not seen), `blameFor/onBlame` (a knock blamed on someone else),
`inputHook(IN, dt)` (the treat lure), `visChip(v)`, `staffStatus(h)`, `lights()`, `props`, `onWriggle` (JUMP while held; `wriggleNeed`).
| # | id | core |
|---|---|---|
| 7 | `gifts` | carry the toy mouse; leave it in a shoe, the coffee mug, a pillow, the keyboard; staff find it on their routines |
| 8 | `bathroom` | get let in twice by each (paw/meow while one is inside; a showerer shouts for the partner); unroll the toilet paper. A cat already inside is carried out first |
| 9 | `wfh` | walk on a keyboard during calls: be seen on camera, make each apologise; retaliation waits until the call ends |
| 10 | `couch` | the new beige couch is off limits; keep claiming it until they give in and lay down the cat blanket; nap 15 s |
| 11 | `disc` | swat the robot vacuum into 3 things (it turns the way you face); ride it 10 s |
| 12 | `vet` | hide (bed, laundry, tub, fridge, cat tree, box) and move when someone heads your way; JUMP to squirm free; still free at 8:55 |
| 13 | `dog` | knock things over near Waffles so he gets blamed (3); eat his food |
| 14 | `niece` | outlast Junie's energy until she naps; get a cracker |
| 15 | `greg` | ignore Greg nearby (sit, back turned) to lower his guard; then his lap, then he pets you |
| 16 | `bird` | steal a drumstick when the kitchen is empty (Marcus steps away 14:14-14:19 and 14:27-14:32); beg under the table (unseen there); Lou gives fast, Rose scolds |
| 17 | `tree` | knock off 8 ornaments (re-hung = fetch); 8 s on top in total; ROCK THE TREE 3x to tip it |
| 18 | `vacation` | they dawdle and are ready about 8:20; hide a passport (search), sit in suitcases, move socks, trip a suitcase carrier; taxi leaves 8:35 |
Progress is by lesson id (`PROG.open`, migrated once from the old index-based `unlocked`). `python test/shot.py story` runs a bot per lesson
(`test/storybots.js`); 2026-12-06 all twelve reached their objectives (the bathroom bot is slow; a trace showed both trained by 7:50).

## Findings worth keeping
- Black screen on budget tablets (reported 2026-12-06 on a Lenovo Tab One 8.7, MediaTek/Mali): touch devices start on MED (MSAA + MRT + shadows + ink post), which such GPUs can accept and then draw nothing.
  `10-gl.js` now marks failed render targets (`RT.fail`) and `gfxCheck(q)` samples a 5x5 grid of the finished frame at frames 10/40/100
  after each quality change; all-dark or one flat colour twice means the tier fails, so `frame()` drops to LOW, saves it and toasts.
  Still blank on LOW, a startup error before the first frame, or a lost context shows `#gfxfail` (lost context reloads on LOW).
  All 68 lessons render with brightest sample >= 120 and spread >= 40 on LOW and MED, far above the blank test (max < 24 or spread < 8).
  Skipped under `?test`. Doorbusters shares this renderer but not the check.
- Chase camera in small rooms: when the ray behind the cat is blocked below 30 % (back against a wall, on a counter), score seven yaw offsets
  (0, +-0.7, +-1.4, +-2.1 rad) by clearance and swing to the best one with hysteresis (`camUpdate`). Pulling straight in put the camera inside cabinets.
- Staff cannot walk onto furniture, so "reach the cat" uses a larger radius when the cat is elevated (`stepChase`, 1.45 m for a pick-up).
- Edge guard: on furniture the cat stops at the edge unless the stick is held forward for 0.32 s, then hops down. Without it tank controls fall off counters.
- Staff behaviour is a plan = list of steps; interrupts replace the plan and `LESSON.schedule(h)` supplies the next default one, so every schedule starts
  with `stepSeat`/`stepLie` (no-ops when already there) to send the person back.
- Lying poses use root `rx = -PI/2`; the body extends toward `-forward`, so a sleeper with `h = 0` has feet at `(x, z)` and head 1.55 m north.
- Sandboxed frames (the Claude file preview, some embeds) throw `SecurityError` from `navigator.getGamepads()` and can throw from `localStorage`. The first build called `getGamepads` unguarded every frame, so the lesson froze on frame one in the preview. Both are now in try/catch, the gamepad is not asked again after a refusal, and the frame loop catches a failed sim step so rendering continues. `python test/shot.py mobile sandbox` imitates such a frame.
- Phone-only rendering faults found by the user's first play (none show in SwiftShader or on desktop):
  - Ink pass: `sampler2D` defaults to **lowp** in a fragment shader, and phone GPUs honour it. Sampling the depth texture at lowp bands the depth into contour lines that crawl over walls and floors as the camera moves. Declare `uniform highp sampler2D uD`.
  - The ink edge test is now a second difference of depth (`2*d0 - left - right`), which is zero on any flat surface however steeply it is viewed.
  - Procedural patterns (planks, tiles, rug and pyjama stripes, quilt) fade out by `fwidth` as they approach pixel size; hard `step()` patterns shimmer at a distance. The wall stripes were removed.
  - Two walls that meet at a corner must not share a coplanar face. The two-skin interior walls overlapped at the bedroom and bathroom corners and z-fought in flickering stripes; one wall now stops at the other and a thin cap hides the two-colour end.
- Walls (found by the user): a jump is a scripted arc, so its landing point must be checked with `pathClear()` (walls, closed doors, the front door) before it starts. The first build picked furniture or a pounce point on the far side of a wall. Ordinary movement is sub-stepped in 6 cm pieces, because zoomies at 20 fps move 29 cm a frame and a wall is 12 cm thick.
- Door requests are keyed per door (`door:bed`, `door:front`) and the demand's `def` is refreshed on every press. The first build kept the first door's `comply` closure, so pawing the front door after the bedroom door sent Marcus to the bedroom. `python test/shot.py walls` covers both.
- The cat's voice (`AU.voice` in `70-audio.js`) is a small formant synth: a PeriodicWave with every harmonic (about 6 dB an octave, weakened fundamental) through three bandpass formants whose centres move, a "mouth" lowpass that opens and closes, late vibrato, a little pitch wander, breath noise, and for the demanding meow a 30 Hz rasp at the start. `meowSpec(n)` holds the three levels as point lists (pitch, formant 1, formant 2, envelope). The first version was one swept bandpass over a sawtooth and read as a kazoo. Nobody on the building side can hear it: `python test/shot.py meow` renders the calls offline, checks level and length, and writes `test/out/meows.wav` for the owner to judge.
- `showBrief` must hide the report card. It did not, so NEXT LESSON seemed to do nothing, and repeated taps walked `G.li` past the last lesson and threw. `python test/shot.py next` taps through every lesson to the diploma.
- Delayed lines use `later(sec, fn)` on game time, not `setTimeout`, so headless stepping stays deterministic.

- Touch movement (2026-12-05, the user found the left-thumb joystick hard to use and in the way of the view on a phone): a **tap** picks the floor or a
  furniture box under the finger (`pickWorld`: walls and closed doors stop the ray; tapping a piece of furniture's side means its top) and sets `IN.auto`;
  `autoDrive` routes on the floor with `navPath`, steps beside tapped furniture, turns to face it and calls `catJump`, and holds the throttle at
  counter edges so the edge guard hops down. A **drag** that starts anywhere is an invisible copy of the old joystick (up walks, sideways turns). Camera-relative drag
  steering was tried and dropped the same day: the chase camera swings after the cat (and sideways at walls), so "right" drifted and the user saw the cat go left. Touch drags draw no ring at all (2026-12-05: the user wanted the stick fixed in place or invisible; a ring that re-anchors under the finger looked like it wandered). Keyboard is unchanged. A mouse click anywhere also walks to the spot (`IN.click`, same `tapWalk`); a mouse drag of more than 6 px on the left half still shows and drives the floating stick.
- Cat art (2026-12-05, "make the cat cuter"): kitten proportions (head 0.23 wide on a 0.2 body), big irises with a round pupil and two highlights,
  blush, a pink nose, muzzle puffs, a small "w" mouth, round-tipped ears with pink insides, chubby legs with a ball at each shoulder, oval paws, a
  capsule tail (cylinder plus a ball per joint) drawn into `SET.dynN` because a thin round tail self-shadows into stripes. Body stripes were dropped:
  any band that stands off the body reads as a ridged loaf under the ink pass. Spheres are 14x22 and cylinders 20 sides (no measurable cost);
  the ink is softer and warmer, and normal-difference seams need a sharper crease, so joints between overlapping round parts stay clean.

- House scale (2026-12-05, "make the house bigger so the people run into each other less"): every floor-plan coordinate is written in plan metres and
  built `HK = 1.25` times larger across the floor (`20-world.js`); heights, furniture tops, the cat and the staff keep their real size, and so do
  interaction distances (reach, hearing, "compare notes"). The static world is drawn under a plan-scale parent (`pushPlan()`), so its literals stay as
  written; data tables (`F`, `WALLS`, `SPOT`, `DOORS`, `BOWL`, `WINDOWS`, `PROPDEFS`, `LAMPS`) are scaled where they are defined; logic and
  per-frame drawing wrap world literals in `hk()`. The nav grid is sized from `APT`. `ST.tp(x, z)` takes plan coordinates (so the bots' positions
  still read as before); `ST.state()` reports world ones. Bed sleepers moved to plan z -2.8 so a 1.55 m sleeper's head reaches the longer bed's pillows.
  The staff still have no avoidance between them; the extra room is what keeps them apart.

- Content and controls (2026-12-06, user: "looks like the person is naked... make sure this game doesn't do anything inappropriate"): the old
  `towel` outfit (white top, skin-coloured legs and arms) read as nudity. It is now `robe`: a full-length coloured bathrobe with matching sleeves to
  the wrist and slippers, and whoever is "in the shower" stands behind an opaque striped curtain (drawn in `buildScene` when a seat is `shower`).
  Keep every outfit fully covering. Touch tap-to-walk and drag-anywhere are gone: phones get one visible joystick fixed bottom-left (beside the
  button block, `body.touch.playing #joyBase`); only touches that start on or near it steer, and the stick never moves. Mouse click-to-walk and the
  mouse floating stick on the left half are unchanged.
- Mobile-style stick and solid walls (2026-12-06, user: "make it like other mobile games. Also, the cat and people can walk through walls and doors"):
  the touch stick (and the mouse floating stick) now point the cat on screen: it turns fast to face the stick and runs at a speed set by how far it is
  pushed (`IN.dir = {a, m}`; `IN.thr = m` so sit release, edge guard and unhiding still work). The earlier camera-relative attempt drifted because
  "up" followed the swinging camera; now `IN.joy.ref` is the view yaw taken when a push starts and kept until the stick returns to centre, so a held
  direction runs dead straight. Once the stick has been used (`IN.direct`, cleared by a key or pad stick), the chase camera eases round only while
  the cat runs away from it (rate 2.2 x cos), never while it stands still or walks toward the camera. A touch that does not start on the stick drags
  sideways to turn the view (`IN.look`), and shifts `ref` by the same amount. Keys, gamepads and the bots (`ST.input`) keep tank steering.
  Collision: door panels are solid at every swing angle (`doorPanel(d)` mirrors `drawDoors`; `pushSeg` in `collideCat`, `collideHuman`,
  `pathClear`). The staff and visitors were never collided: they followed `navPath` straight through door panels. They now walk sub-stepped through
  `collideHuman` (walls, closed inner doorways, panels; radius `HUMR` 0.2), re-plan when pinned for 0.7 s, and after three re-plans get 1.2 s of
  `h.ghost` so a lesson never stalls. The nav grid blocks the fully open bed and bath panels. `collideCat` resolves furniture before walls and
  refuses any push that ends across a wall (`wallBetween`): the cat could drop into the 7 cm gap behind the fridge and get pushed into the bathroom.
  Set-down spots go through `catSpotBy(h, d)`. `python test/shot.py crossing` steps every lesson with random input and flags any step by staff,
  visitors or the cat across a wall, closed doorway or panel; the old build failed 5 of the first 16 lessons, the new one passes all 68.
- Piano, hairball, toilet (2026-12-06, user: "a piano for the cat to walk on", "a hairball option... hold the button... if you hold it too long
  then it throws up and it's actually a negative, but while you're coughing up the hairball it's a good distraction", "the toilet needs to look more realistic"):
  - Piano: an upright on the east wall between the bathroom and the desk (the south-wall spot is the Christmas tree's), with a bench (0.52) as a step up to
    the keys (`pianoKeys`, top 0.76, base 0.6 so the cat can walk under the keybed) and the lid (1.24). `PIANO_PLAN` holds the 36 white keys (plan units,
    low C at the north end). A note plays each time a paw lands (every half `gait` cycle) on the key under that paw; the back of the keys reaches the
    black ones; landing on the keys is a crash. At most every 0.8 s the playing is `stimArea('piano')` (press 5, so it can earn breakfast like a meow).
  - Hairball: holding starts `CAT.mode = 'hack'` (counts as busy). After a 0.45 s wind-up each retch calls staff who can hear it (not the dog, not
    `pri >= 3`, not pinned) into a pri-3 `hairball` plan: rush to 1 m, watch in the `bend` pose until it stops. Let go before 3.4 s: "false alarm" and
    they go back to their routine; after three false alarms in a row they stop coming. Hold to 3.4 s: a hairball on the floor (or furniture), -14 dignity,
    a 15-patience hit (can trigger retaliation) for everyone watching, and the nearest watcher, or later any free staffer, cleans it (`cleanup`).
    7 s cooldown; a hold that outlasts the cooldown does not restart until released. Sound (`AU.hack(k)`, second pass after the user sent a
    real hairball clip): each beat is a wheezy gasp (`gasp`), then two (early) or three short retches (`heave`: a 38-75 Hz sawtooth pulse train,
    so it rattles rather than hums, plus air noise, through throat formants near 500, 1200 and 2500 Hz, with a hard onset, two catches and a
    quick release) about 0.2 s apart with silence between, each followed by a wet `gurgle` (resonant lowpassed noise chopped unevenly) once
    k > 0.3. Bursts come every 0.95-0.8 s. `blech` is two big heaves, a long gurgle, a sweeping wet splat and a plop.
    `python test/shot.py meow` also renders a full hairball to `test/out/hairball.wav`. The button fills green, amber, red. `python test/shot.py hairball`.
  - Toilet: tank with lid and chrome lever, neck, narrow foot and flange, elongated bowl, rim, seat ring showing the bowl and water, lid up against the
    tank, hinges, supply line. The tank is a platform (`toiletTank`, 0.845).
- Stick steering, second pass (2026-12-06, user: "The screen doesn't turn as the cat moves. User should always be focused behind the cat.
  Turning is like straight lines. It doesn't turn like a normal cat."): the camera-relative stick above (cat snaps to face the stick, view only
  eases round) is replaced. The view always follows behind the cat (`camUpdate`, rate 5.5; only a peek drag, `IN.look`, holds it). `IN.dir.a` is
  now the stick's lean off "up" (+ = right): the cat's turn rate is proportional to it (`(a / 90deg)^1.3`, up to 3.2 rad/s, eased by `c.yawV`), so a
  slight lean is a gentle curve and full sideways a tight circle, and speed drops a little in hard turns. Pulling the stick back (|a| > 2.3) makes
  one 180-degree turn (`c.uTurn` counts the radians left), then walks straight. Keys, pads and bots keep tank steering.
- Advanced Course (2026-12-06, user: "need 50 more levels, harder as you increase"): lessons 7-56 are generated at the end of `60-lessons.js` as
  `Object.create(basicLesson)` variants, cycling through the six Basic lessons in order (so `index % 6` is the base). `k = n/49` drives
  `willK` (resolve x1.1 -> x1.6, applied in `pressure`), `annoyK` (patience loss x1.05 -> x1.35, in `applyStim`), `rate` (clock 1% -> 7% faster),
  `sleepK` for breakfast (deeper sleepers, up to x1.35), and the goals `lapGoal` 8->12 s, `repGoal` 5->6 (doors get propped for good after 3 reps, and staff take turns), `fetchGoal` 3->4 each, `shareGoal` 70->76% (settling only needs 70%).
  A steeper first curve (x1.9 resolve, x1.65 temper, 23% faster, 8 reps, 5 fetches each) beat the scripted bots on 4 of the 6 hardest levels.
  Lesson 6 couch extra: stretching against a SLEEPING staffer already at the very edge (`bedOff` at max) makes them sleepwalk to the sofa without
  waking (`sleepwalk()`), so "send one to the couch" and "never wake a sleeper" can both be earned (a player reported that they could not).
  Ids are `<base>+<n>` so grades save separately; `train` keys are shared with the base. The menu shows each chapter as a list and the Advanced
  Course as a grid of numbered tiles; winning the last lesson of a chapter shows that chapter's certificate and starts the next; winning 68 shows the mastery one.
  Since lessons 7-18 were inserted the Advanced Course starts at index 18 (`ADV_START`); its bots pick the base from `LESSONS[i].basic`, not `i % 6`.

## Test recipe
```
python build.py
python test/shot.py menu                 # menu screenshot
python test/shot.py lessons 0 1 2 3 4 5  # a scripted bot plays each Basic or Advanced lesson (LESSONS[i].basic picks the bot) and prints RESULTS (slow: a few at a time)
python test/shot.py story 6 7 8          # bots for lessons 7-18 (test/storybots.js); default all twelve (about 10 minutes)
python test/shot.py fuzz                 # 130 s of random input per lesson; fails on NaN positions, prints the context actions it saw and any console errors
python test/shot.py mobile               # 390x844, real loop, real taps and a real touch joystick drag; add `sandbox` to make the Gamepad API and localStorage throw
python test/shot.py tap                  # phone: fixed stick bottom-left clear of the buttons, taps do not walk, stick points the cat and never moves; mouse click walks, mouse drag on the left is the stick
python test/shot.py crossing             # all 68 lessons, random input: nobody steps through a wall, closed doorway or door panel (slow; pass lesson indexes)
python test/shot.py hairball             # piano notes from walking the keys; hairball: staff come, false alarm, puke, cleanup, cooldown
python test/shot.py walls                # jumps, hops, edge drops and 20 fps zoomies against walls and closed doors; front-door request opens the front door
python test/shot.py meow                 # renders the meows offline, sanity-checks them, writes test/out/meows.wav
python test/shot.py next                 # real taps: report card -> NEXT LESSON -> BEGIN for all 68 lessons and the four chapter certificates, in a locked-down frame
python test/shot.py card                 # stages and renders the arcade card (test/out/stafftraining.webp, 800x560); the lobby copy is assets/arcade/stafftraining.webp
python test/shot.py js "ST.start(2)" "ST.step(3)" "shot:name" "ST.state()"   # prefix with size:390x844 for a phone viewport
```
Screenshots go to `test/out/` (git-ignored). The harness serves this folder on port 8771 and runs Chrome with SwiftShader; `?test` stops the real-time loop so `ST.step(sec)` drives the sim.
`ST`: `start(i)`, `step(sec)`, `render()`, `input({thr,steer})`, `press('jump'|'meow'|'zoom'|'mis'|'charm'|'finish')`, `tp(x,z,h,y)`, `state()`, `finish(win)`, `setQuality(q)`, plus `G`, `CAT`, `HUM`, `PROPS`, `DOORS`, `BOWL`, `lesson()`. With `?test`, `G.log` records every spoken line and manual tip.
Measured 2026-11-26: all six lessons completed by the bots; fuzz ran all six with no errors; phone run registered joystick, all five buttons and pause.

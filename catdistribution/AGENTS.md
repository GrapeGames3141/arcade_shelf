# Cat Distribution System — agent notes

You are a cat assigned to apartment 4B by the Cat Distribution System. The occupants, Marcus and Dana (the Staff Training couple, before
they had a cat), did not ask for one. Five phases: Delivery, Not Our Cat, Found Cat, The Landlord, The Name. Heavy on humour: the System's
dry dispatches ("CDS:"), the couple's speech bubbles and the field report carry most of it. It is the prequel to `stafftraining\`.

`catdistribution.html` is generated: **edit `parts/*`, then run `python build.py`.** No other build step.
Test API: `window.CD` (also `window.ST`, which the harness uses). Headless harness: `python test/shot.py menu | bots [name..] | fuzz [n..] | mobile [sandbox] | next | views | js ...`.
Saves use the `catdistribution.` localStorage prefix. Not pushed: the owner plays first (root AGENTS.md).

## What came from Staff Training, and what changed
The folder started as a copy of `stafftraining\parts` (2026-12-13). Read `stafftraining\AGENTS.md` for the renderer, cat, staff rig, plans,
stimuli, camera, touch controls and the phone-GPU findings; all of that is unchanged here. Differences:
| file | change |
|---|---|
| `00-util.js` | save prefix |
| `20-world.js` | `APT.z1` now reaches the south wall of the **landing** (`LAND`, plan x 0.8-5.0, z 4.62-6.3); `INZ1` is the apartment's own south wall. `doorBlocks` no longer treats the front door as always shut; `roomOf` returns `'out'` on the landing. Cat tree removed (a `console` cabinet stands there), feeding mat removed, portrait and kibble art redrawn (pet-free sign, tuna can). Landing furniture: `fern`, `bin`. |
| `40-humans.js` | each person has `resist` (100 -> 0), `accepted`, `seeT`, `stats.evict`; nicknames RECIPIENT A / B |
| `50-sim.js` | "Biscuit" -> "Cat" in the stock lines; prop edge test uses `INZ1`; scratching post action removed; Marcus's default retaliation is `planEvict`; a lesson charm marked `first: true` outranks GROOM (so HIDE is never blocked); `LAMPS.landing` |
| `55-systems.js` | `story()` and carrying, unchanged; the chapter table moved to `61-cds.js` |
| `60-base.js` | `placeHuman`, `objDone`/`objCount`/`extraDone`, door helpers, `baseLesson` (the top of the old `60-lessons.js`) |
| `61-cds.js` | **the shared rules**: `phase(o)`, `planEvict`, `planAnswerDoor`, `lowerResist`, `HIDES` + `hideCtx` + `stepsCheck`, extra lines, extra atlas art (box label, flyer, clipboard), Mr. Okafor's look |
| `62-phases.js` | the five phases and `LESSONS` |
| `90-main.js` | menu is one list; PHASE / FIELD REPORT / COMMENDATION wording; placement notice (`showDiploma`); RESISTANCE bar when `LESSON.resist`; saucer instead of bowls (`G.saucer`); C.D.S. label on the box; landing ceiling and light; `LESSON.draw` runs only in play/report; `state()` adds `out`, `front`, `resist`, `S` |
The old `60-lessons.js`, `61-everyday.js`, `62-company.js`, `63-holidays.js`, `64-chapters.js` are gone. `25-scenes.js` is kept (scene variants unused so far).

## Shared rules (61-cds.js)
- `phase(o)` wraps `story(o)`. Every frame it: shuts the front door if whoever opened it has moved on (`S.doorBy`), fires `onEnter`/`onExit`
  when the cat crosses the threshold, and runs **noticing**: anyone awake, not busy (`pri < 2`, not carrying) who `humanSees` the indoor cat
  for `noticeT` (0.9 s) gets `L.noticed(h)`, then `h.cd.notice` is their cooldown. Each phase decides what noticing means.
- `planEvict(h)`: chase (1.4 m reach, 7 s), pick up, carry to the door, open it, put the cat on the doormat (`OUTP`), close. Sets `h.owes`
  (so the next sighting is "It is BACK") and counts `S.evictions`, `h.stats.evict`. JUMP x5 squirms free (`wriggleNeed`). A cat at 1.3 m or
  higher cannot be reached. `L.onEvictMiss(h)` runs when the grab fails.
- `planAnswerDoor(h, o)`: walk to `ANSWER` (latch side, so the gap stays clear; standing in the middle blocked the cat), open, wait `o.hold`
  or run `o.mid` steps, close. `o.blind` = arms full: `hiddenFrom` hides the cat from them. The door opens to `max 0.95` so the panel lies along the hinge wall.
- Hiding: `HIDES` (sofa, bed, basket, tub). `hideCtx(L)` offers HIDE / COME OUT; a hidden cat (`S.hid`, `CAT.mode 'hidden'`) is seen only by
  someone whose `checking` is that spot (`stepsCheck`). Two eyes glow under the sofa or bed.
- `lowerResist(h, amt)` only works when `LESSON.resist`; at 0 the person is `accepted` and `L.onAccept(h)` runs. Cute stimuli lower it
  automatically (`m.cute * k * 0.9`, the box 0.45).

## Phases (62-phases.js)
| # | id | core | numbers |
|---|---|---|---|
| 1 | `delivery` | start on the landing; get in when the food comes (7:40, blind), the recycling goes out (8:22, blind) or by PAW/MEOW (will 50 Marcus / 80 Dana, +25 per answer; the answerer sees you). Seen indoors = carried out. TV watchers only see within 0.6 rad of the TV. Search at 8:52 (all four hides, announced), bed 9:16, inside at 9:30 wins | 200 s; rate 0.6 |
| 2 | `notours` | RESISTANCE Marcus 55, Dana 100. Marcus only evicts when Dana can see him, otherwise "I do not see a cat" (-6); at 0 he feeds tuna when Dana is not facing the kitchen. Dana evicts on sight, but not a cat in the box or up high. Coming back: -12 / -16. Door from outside: will 30 Marcus, 110 Dana (-22 when she opens); Marcus opens on his own after 20 s | 200 s |
| 3 | `found` | printer on the filing cabinet (`PRN`). TAKE A FLYER, then FILE IT (under the sofa or bed) or SHRED IT (1.9 s, she hears); 6 to go. SIT ON PRINTER 12 s in total jams it (she lifts you off, cd 5 s). She confiscates a carried flyer on sight, tidies dropped ones, makes tea every 30 s of desk time, and tries two photos (10:14, 10:46): moving, facing away or absent ruins them | 200 s; rate 0.45 |
| 4 | `landlord` | Mr. Okafor (`VIS`) walks `ROUTE` (sofa, fridge, bed, basket, tub, sofa); while writing notes (3.2 s, blind) he says where he goes next. Seen = strike (3 = fail, 8 s apart); found in a hide = strike. A loafing cat on the shelf, cabinet, TV stand, dresser or fridge passes as a statue once. Hide in 3 places | about 90 s |
| 5 | `name` | names proposed every 6-8 s; MEOW within 6.5 s vetoes (3 needed), silence makes it your name for now (-5 dignity). Laps need `accepted` (resist 28 / 55; each refused attempt -14); 5 s on each lap. Then they go to bed; MAKE BISCUITS on someone lying there names you Biscuit | no clock-forced bedtime |
Grade and dignity work as in Staff Training. `finishLesson(false, 'lease')` is the landlord fail.

## Findings worth keeping
- A person answering the door has `pri 2`, so the noticing loop skips them; phase 1 calls `noticed` from the answer's `onClose` if the cat came in while they watched (`S.cameIn`).
- Adding an outdoor strip only needed `APT.z1`, walls, a floor and a ceiling: nav, camera rays, sight lines and collision all read `WALLS`/`APT`. Anything that meant "the south wall" must use `INZ1` (prop edges did).
- Lesson `draw()` runs in the menu too if allowed, before `setup()` has made `this.S`; it is now limited to play/report.
- A statue trick that works every time is a way to skip a phase; it works once (`S.statue`).
- Bots teleport, so their times are far shorter than a player's. Tune counts with a player's walking in mind (desk to sofa is about 12 m, 4.5 s at a trot).

## Test recipe
```
python build.py
python test/shot.py menu                    # menu + briefing screenshots
python test/shot.py bots                    # delivery, delivery2 (seen, carried out, back in), notours, found, landlord, name; prints RESULTS
python test/shot.py fuzz                    # 150 s of random input per phase; fails on NaN or console errors
python test/shot.py next                    # real taps through all five field reports to the placement notice, locked-down frame
python test/shot.py mobile                  # 390x844, real loop, joystick drag and buttons
python test/shot.py views                   # staged screenshots of each phase (test/out/v-*.png)
python test/shot.py js "ST.start(1)" "ST.step(8)" "shot:name" "ST.state()"
```
Measured 2026-12-13: all six bots win (A+, B, B, C, B, B); fuzz clean on all five; `next` reaches CASE 4B: CLOSED; phone run registers stick, buttons and pause. Nobody has played it by hand yet.

# Pigeon and Peregrine: agent notes

Two comedies, one program. **`pigeon/pigeon.html` is the source.** After any edit run `python pigeon/mirror.py`, which writes
`peregrine/peregrine.html` (only the titles and `CFG.mode` differ; `--check` says whether they match). Nothing is loaded from outside: the
pictures and four small open-licence font files are embedded, so a page is about 3.5 MB and works from disk. Test API: `window.BIRD`.

Rebuilt December 2026. The owner first got an inked cartoon version and rejected it ("Don't like the boxers or the new aesthetic. Closer in look
to original"). So: **the look is the original hand-painted sunset city with natural birds. No ink outlines, no toy look, no underwear jokes.** Then: "it moves a bit too fast, hard to
control and the human targets for the pigeon could move more natural instead of pacing around and be more variety of reaction and anger, humor etc", which
led to the flight clock, the steering, the `folk` section and Camera 2 below. Choices are in `notes.md`.

## The art
All of it comes from the owner's Godot project, `E:\AI Projects\games\Peregrine\assets\generated` (generated for that project; read only, never edit it).
`references/art-tools/build.py` cuts, joints, recolours and packs it and writes the pictures back into `pigeon.html`. New small things (food, hats,
splats, umbrella, plasters) are drawn in `mkitems.py` with the same dark edge, warm rim light and brush texture. To add a picture: make it there, use its
name in the code, run `build.py`, then `mirror.py`.

## Where things are (one `<script id="src-...">` each)
| section | what |
|---|---|
| cfg, art | mode switch; `ASSETS`: three sprite sheets, sky, skyline, ground textures, and `atlas` (rectangles, pivots, joints) |
| core | maths, seeded random `RG`, `pick` (no quick repeats), matrix stack `M` |
| gl | renderer: textured quads in perspective, sorted by `KEY` (about 10 x depth), one draw call. `spr card prop limbS warp floorQ wallQ glow castShadow mirror sign`; shader modes `MD`; `QUALITY` |
| birds | `drawBird('p' or 'f', o)`, `drawStoop` (the falcon's folded dive painting), wings, faces, hats, helmets, `heroPose` |
| signs | lettering for the painted boards, painted once into one canvas |
| people | `ROLES` (whose head, coat and legs), `person(o)` draws a pose, `reach` bends an arm to a spot, `armS`, `held` things, `dog`, `cat` |
| folk | what people do and how they take it: `HABIT` and `makePlan` (errands), `whereAt`, `ACT` (40 everyday poses), `REACT` (37 ways to react), `DUETS` (13 couples), `chooseReact`, `crowdNotice` |
| sim | rules for both games. No drawing here |
| city | `SKYS` light by episode, the five districts, decks |
| scene | camera, particles, `who` (one person of a target), `drawTarget`, `drawObs`, statue, birds in play, `drawSecond` (Camera 2) |
| words | everything said: narrator, bubbles, headlines, tips |
| audio | synth effects, mumbled speech, three tunes (Ride of the Valkyries, 1870, for burritos), optional narrator voice |
| main | bubbles and prompts (2D canvas), page screens, input, loop, `window.BIRD` |

Units: 1 = about a metre, flight on z = 0, y up. The world is 6-unit cells made on demand from the episode seed (`genCell`).
Pigeon plans a finite list of cells (`S.plan`: T targets, H hazard, F friends, S set piece, E ending). Peregrine is endless until the lunches run out.
`TT` (what can be hit) and `addHazard` (what can be flown into) hold sizes that match the painted sprites; change a sprite's size in `drawTarget` or `drawObs` and change the box too.

## Pace and steering
- **Two clocks.** Birds, drops, thieves and the falcon run on the flight clock, `PACE` times real time (relaxed .56, normal .70, lively .92: the Speed button). People, words and pictures run on real time. So the speed of the game is one number and no arc or timing window changes with it. `S.vx` is real speed; `S.pvx`, `S.vy`, `T.vx` are on the flight clock. A timer inside `updatePigeon`, `updatePeregrine` or `updatePlayer` lasts 1 / PACE longer than it says.
- **Steering is by speed, not kicks** (`FLY`). Pigeon: hold and he settles into an even climb, let go and he glides down evenly; a tap is a small hop. A stand-in with a .22 s reaction swings about 1.4 units around a height it is trying to hold; with the old flap and gravity it swung 2.8.
- **Peregrine is a one-button game: tap Space to climb, HOLD Space to dive (`HOLDDIVE`, .17 s of real time), let go to pull up.** The dive button is only a second way in. Holding was briefly turned into "climb" on 2026-12-23 and the owner noticed at once ("you broke hold down space to dive"). Four input checks guard it.
- Peregrine: at relaxed and normal a dive levels off by itself just above the ground.

## People
- An errand is a list of legs written once, when somebody comes into view (`wake`), timed so they pass their spot about when the bird does. `whereAt(t, time)` reads it for any moment, so the ring, the falling drop and the picture agree even when someone is walking. **Never move a target any other way.** After a hit, `REACT[k].go` moves only the picture.
- Steps follow ground covered (`stride`), so feet do not slide. Every pose is a target; `person` eases the joints there, so a new act needs no in-betweens.
- To add a reaction: an entry in `REACT` (mood `m`, pose `f`, optional `go`, `need`, `snd`), its name in `ANGRY` or `FUNNY`, lines in `LINES.rx` (a pair is said in two breaths). Moods take turns and the last nine reactions are not repeated.
- Camera 2 stays with whoever was hit last once they leave the left edge, because the best part of a reaction happens after the bird has gone. It draws the scene a second time in a small box (about .7 ms of script).

## Rules that must stay honest
- Pigeon's ring and dots come from `landing()`, which steps the same numbers as `updatePoo` and asks `whereAt` where people will be. Change one, change the other. A drop leaves at once on its own button.
- Peregrine's `DIVE!` comes from `computeLock()`, which steps the same `STOOP` numbers as the dive. **Any** dive that touches the thief at speed counts, prompt or not.
- A bump costs one of three hits. It shows on the bird: Kevin gets a plaster and a ragged tail, then a bandage and ragged wings; Percival loses his helmet first.
- The falcon's dotted line runs through where Kevin will be if he keeps his height. He lands dizzy and can be bombed.
- Stars: Pigeon from points (`S.goals`, a share of what the episode's targets are worth); Peregrine from the share of all food saved. One star opens the next episode.
- The old saves (`grape.*.v1`) are read once for the unlocked level; new ones are `grape.pigeon.v2` and `grape.peregrine.v2`.

## Numbers (stand-in player, 5 runs an episode at skill .2 and .6, normal speed, 2026-12-23)
Pigeon: 65 to 78 s a flight, 100 of 100 runs won over 10 episodes between 1 and 15; careless player 2 stars, good player 3. Peregrine: 74 to 144 s; 55 of 60 runs won over 6 episodes. Flown with Space alone at normal speed (tap, hold to dive), a stand-in caught 59 of 59 thieves over episodes 1 to 10.
Ring: 429 of 430 drops made the moment it lit up hit that person, including all 167 who were walking. A flight shows about 20 different reactions.
Drawing: 400 to 1500 quads and about 1 ms of script a frame, 2 with Camera 2.

## Tests (Playwright for Python, software rendering)
- `python pigeon/test/balance.py pigeon "[1,5,10]" "[0,.4,.9]" 12` plays whole episodes in well under a second each.
- `python pigeon/test/input.py` sends real keys, mouse buttons and touches (70 checks).
- `python pigeon/test/people.py` checks the ring against walking people, draws every pose on every person, and counts the reactions in ten flights. `people.py poses suit:kettle:1.3 woman:act:phone:1` makes close-ups.
- `python pigeon/test/shot.py pigeon out 1280 720 0 plan.txt` takes pictures of chosen moments.
- `?test` stops the clock (use `BIRD.step(seconds, draw)`), leaves saves alone and hides the episode title. `?q=low|medium|high|max`, `?level=N`, `?bot` also work.
- All top-level names are reachable from `page.evaluate` (`cell(8)`, `HAZ`, `drawFrame(0)`); `DBG.zoom`, `DBG.x`, `DBG.y` move the camera close.
- `BIRD.auto(true, skill)` is only as good as its flying: check the bot before changing a level.

## Findings worth keeping
- **A painted wing that beats.** Two paintings of the same bird (wing up, wing down) share one body, so the wing is cut out of each as a sheet hinged on the shoulder line. `wingPart` treats height in the painting as span x sin(raise), re-tilts it, and swaps paintings at the horizon where the sheet is edge-on, so nobody sees the swap. A lag term bends the tip.
- **Joints without a mesh editor.** `limbS` slices a limb sprite into 9 strips and turns the ones past the second joint with a smooth weight. It needs only a pivot and a joint point from the art tools. Give poses as absolute angles and subtract the angle the painter chose (`LREST`).
- **Bend an arm at the crease, not below a line.** Painted arms are already bent, so splitting at the elbow's height twists the forearm. `armS` splits along the bisector of upper arm and forearm. With that and two-bone reach, a pose is just "hand here", and one table of spots fits every body.
- **Raised arms go behind the head, hands at the face in front of it.** Otherwise the face, where the joke is, gets covered. A small open mouth and one brow stroke are enough expression on a painted profile.
- **Reactions need screen time.** In a side-scroller the victim leaves within a second or two. Put the hero nearer the middle, start reacting within a quarter of a second, let some people run after the bird, and keep a second camera on the rest.
- **Cut parts keep their neighbours' paint.** Leave the sleeve on the torso and only fill where a hand was; a filled-in patch looks smudged.
- **No depth buffer.** Soft painted edges need back-to-front order. A key per object (10 x z plus a nudge) is enough for a city of cards; ground first, then shadows on it, then things standing on it.
- **Haze replaces outlines.** Depth haze, slightly softer sampling for the building sheet, a band of haze behind the action and a faint shade behind the hero keep busy fronts from competing.
- **Solid fills far away take the haze colour** and turn orange. Continue the skyline painting instead.
- **Mouse buttons:** while one is down, the browser reports the other only as `mousedown`/`mouseup`, and only if `pointerdown` was not `preventDefault`ed for the mouse.

## Release
Not pushed: the owner plays first. Then `python pigeon/update-arcade.py` (new card pictures, `?v=` hashes, guides, README and SPLAT-GUIDE text), then the
normal Arcade Shelf steps. `pigeon/references/` holds the pictures, guide text and art tools and is not packaged.

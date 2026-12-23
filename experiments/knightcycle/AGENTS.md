# Knightcycle (bicycle jousting prototype)

Built 2026-12-23 in two cloud runs, then eased the same day after the owner's first playtest ("difficulty feels high, i was doign paper boy"). Question it answers: is the last second of a pass readable and fun on a phone? Design and the owner's words are in `notes.md`.

- `knightcycle.html` is generated: edit `parts/*`, then run `python build.py` (it also embeds `fonts/*`, both SIL OFL). Never edit the HTML.
- `parts/10-core.js`: the rules, no page code (`KNCore`). Everyone uses the same broom, lid and wobble rules; opponents only send inputs. Numbers are in `TUNE`, `LEVELS` (difficulty) and `FOES` (one entry per opponent: target zones, lid heights, speed, damage).
- `parts/20-draw.js`: people, bikes, tools, lids, dog, umbrella (`DR`). Metres, y down, ground 0, forward +x; the other rider is mirrored by the caller. Riders are joints from `DR.pose` (or `DR.pennyPose`), so ragdolls draw with the same parts. `DR.setFoe(id)` points `STYLE.foe` at the current opponent; `STYLE.foe2` is Doug.
- `parts/30-scene.js`: baked street layers, lamps, split view, ragdoll, particles, words, bubbles (`SC`). `SC.V.foe` sizes the rider layer and, sideways, shrinks the scale for the penny-farthing.
- `parts/40-audio.js`: every sound, made in code (`SND`).
- `parts/50-game.js`: cast and jokes (`CAST`, `L`, `PAPER`), input, camera, falls, practice pass, opponent picker, newspaper (`KN`, the test API).
- `parts/00-head.html`: page, styles, buttons.

## How a pass works
- `b.T` is the time to contact and drives everything. World positions are only for the picture.
- Until T = 0.95 s the screen is split, one panel per rider, so both stay large. The on-screen gap (`SC.sep`) and the world gap (`SC.dist`) are solved so both cameras are the same at T = 0.95 and the divider vanishes without a jump.
- **Stance:** at `stanceT` (3.0 s out on Easy, 2.6 Normal, 2.05 Hard) an opponent settles his lid high, low or hanging open, and usually raises it there. Hitting a lid he is only carrying does 0.25x. He covers wherever you hit him last, more so if you repeat it, and a CLANG often leaves him open on the next pass. The broom only goes down, so the play is: hover at head height, read the lid, then lock or keep sinking.
- Your lid is per level (`up`, `perfect`, `stay`): raised 0.04 to 0.38 s before contact on Normal is a CLANG, up to 0.70 s a plain block (Easy 0.50 and 0.86, Hard 0.27 and 0.52). The ring closes at `ring`, 0.36 s before contact on Normal and 0.42 on Easy, so a tap made on seeing it close is still in time. Hard has no ring.
- Locking the broom in the last 0.42 s hits 1.3x harder. A broom still being lowered hits at 0.55x. A broom locked too long sinks (tired arm: 1 s on Hard, 2 s on Normal, never on Easy). Dragging it on the road throws you after 0.2 s on Hard, 0.7 on Normal, 1.3 on Easy.
- The last drumbeat lands when the ring closes (on Hard, on the hit). The ring sits at the height the swing is coming. Except on Hard, "lid high: aim low" is spelled out, and the aim label turns gold when it points somewhere he isn't guarding and says "let go!" (on Normal for three passes).
- `kind`: passes before an opponent starts guarding. `settle`: his broom has stopped moving by then. `dmgOut`, `dmgIn`, `clang`, `snag`: wobble by level.

## Opponents
| | Targets | Twist |
|---|---|---|
| Kevin | head, chest, wheel | mostly swings high |
| Grandma Dot | head, wheel | anything at basket height is caught by the dog (`snag`); swings high or low equally, slowly |
| Mr. Pennington | top or bottom of the big wheel | his boots kick away the middle; his duster lands 0.34 s before yours (`lead`) |
| Barb and Doug | as Kevin | two brooms, one high and one low; at `reveal` one of them gives up (`b.act` is the one that counts); sometimes on Normal and Hard both agree on a height |

Falls: Kevin and the tandem are ragdolls, Dot floats down under an umbrella (`floatOff`), Pennington goes over the front wheel (`timber`) and his bike rolls on alone.

## Balance (node test/bots.cjs 600), win % on Easy / Normal / Hard
| Stand-in player | Kevin | Dot | Pennington | Barb and Doug |
|---|---|---|---|---|
| new player: reacts late to everything | 100 / 100 / 4 | 98 / 92 / 1 | 100 / 93 / 0 | 100 / 95 / 1 |
| the same after a few bouts | 100 / 100 / 51 | 100 / 96 / 11 | 100 / 99 / 15 | 100 / 100 / 35 |
| clumsy, never reads the lid | 100 / 87 / 22 | 94 / 62 / 10 | 98 / 72 / 20 | 96 / 55 / 10 |
| uses the lid, never attacks | 11 / 3 / 1 | 18 / 7 / 4 | 17 / 4 / 4 | 16 / 5 / 4 |

Before the change the new player won 12 / 3 / 2 against Kevin and was hit by 93% of his swings on Normal. Real people do worse than these stand-ins, because they are also looking around. Use `WHY=1` to see how his swings ended and `BOTS="new player,after a few"` to run only some.

## Weakest part now
- Normal to Hard is a big step (no ring, tighter lid, faster). If someone outgrows Normal quickly, put a level between them.

## Findings
- A timing cue must close early enough for people who react to it, not at the ideal moment. The first ring closed 0.19 s before contact and the lid needed 0.08 s to come up, so tapping when it closed was already too late. The bots missed it because they aimed for the ideal moment. Test timing games with a stand-in that reacts to the cue 0.1 to 0.3 s late, and put the last drumbeat on the cue, not on the hit.
- A practice pass that freezes the clock until you act must start the clock again on the press itself. The rules only see a press when they are stepped, so the first version locked up for anyone who read the prompt slowly. `test/soak.cjs` plays it with a slow reader.
- Read `e.touches` on every touch event instead of tracking lift-offs: a lost lift-off clears itself at the next touch. A press held over from the last pass doesn't count (`inp.stale`).
- In CDP, `touchEnd` lists the points that lift, not the ones that stay.
- A defence button that wins on its own makes aiming pointless. Showing where the opponent is guarding, and making a hit there nearly worthless, fixed it without touching the defence.
- `V.ease` softens the picture by 22% if frames average over 25 ms, switched while the broom wipe hides the screen.

## Tests
`node test/bots.cjs [bouts] [foe|all] [level|all]` (rules only), `test/soak.cjs [bouts]` (page fast-forward against everyone, keyboard, mouse, every sound), `test/real.cjs phone|side [foe]` (real time, real two-finger touch, practice pass, lost lift-off, pause), `test/falls.cjs tall|wide`, `test/shot.cjs <foe> [phone,small,side,desk]`, `test/contact.py <foe>-<size> <columns> <scale>` (contact sheet), `test/perf.cjs`, `test/sheet.cjs` (character sheet). They write to `shots/` (make the folder first) and find Playwright through the `PW` environment variable.

Not tested: a real phone or GPU, how it sounds, play by a person.

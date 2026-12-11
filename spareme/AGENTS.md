# Spare Me: agent notes

You are the bowling ball. The pins have legs, and they have seen you coming. Ten frames scored as regulation ten-pin bowling;
every frame the pins learn one more way to stay standing. The user's pick of 2026-12-10 from a list of "unhinged but buildable"
ideas ("you're a bowling ball and the pins have legs ... Quilt Hill's rolling with something to chase"), built the same day.

`spareme.html` is generated: **edit `parts/*`, then run `python build.py`.** Test API: `window.SM`. Harness: `python test/shot.py ...`.

## Play
- **A frame**: frame card over a close-up of the pins (3.4 s, any tap skips) → **aim** (slide left / right, then ROLL) → **roll**
  → the pins settle → a look back up the lane at whoever is left (3.3 s, tap skips) → second roll or next frame. The tenth frame
  gives fill balls and fresh racks exactly as the real game does.
- **A roll ends** when the ball drops into the pit, 1.6 s after it drops into a gutter, 1.15 s after it has passed every pin still
  standing (so nobody waits out an empty lane), or after 80 s. Pins that fall for any reason count: struck by the ball, by another
  pin, by a flying box, by slipping on oil, by stepping into a gutter.
- **Controls**: stick or A / D steer, up or W speeds up (10.5 m/s cruise, 16 max), down or S brakes (6.2 min), HOP / Space jumps
  (0.69 s in the air, about 1.15 m high). Touch: floating joystick under the left thumb, HOP button or a tap anywhere on the right
  half. Gamepad: left stick, A to hop, triggers for speed, Start to pause. In the aim phase the same button says ROLL (pushing the
  stick up also rolls).
- **Hop** is the one extra verb. It clears a barrier, crosses the gutter into the next lane (steer at the edge first: the hop leaps
  in the steered direction, capped at 5.2 m/s sideways so its length is predictable), and coming down hard flattens every pin
  within 1.5 m (STOMP) and leaves the ones within 2.8 m wobbling. A ring on the floor shows where a hop would land: green on a
  lane, red in a gutter. It appears when steering toward an edge and on the way to a barrier.
- **Modes** (menu button): BUMPERS (rails up, gutter guards bounce the ball back, pins 10 % slower, dodges 20 % weaker), LEAGUE
  (real gutters, a push back from the last 0.85 m of lane unless the stick is held outward), PRO (pins 7 % faster, dodges 18 %
  sharper, no help). Best full-game score is kept per mode. Practice tiles start any single frame; practice is not kept.
- In-page buttons: mode, ball colour (six), sound, quality (LOW / MED / HIGH / MAX; MAX trades nothing away), how to play, pause.

## The ten frames (`FRAMES` in `20-alley.js`)
| # | name | lane (m) | what the pins do | lights |
|---|---|---|---|---|
| 1 | Regulation | 48 | asleep, legs tucked away; they wake when the ball is 16 m off and freeze | house |
| 2 | They Noticed | 54 | stay on the deck and sidestep at the last moment (60 % of them, 1.9 m/s) | house |
| 3 | Runners | 170 | run at 7.2 m/s in a pack that bunches together | house |
| 4 | Split Decision | 190 | two groups hugging the gutters, left at 6.4 m/s, right at 8.0 | house |
| 5 | Wet Floor | 190 | run at 7.6 across three oil slicks; a pin that tries to turn sharply on oil falls (62 %) | house |
| 6 | Lane Change | 200 | four hop into the next lane after 0.9 s and tiptoe at 2.3 m/s; the side alternates each roll | house |
| 7 | Cosmic Bowling | 210 | run at 8.2 and weave | cosmic |
| 8 | The Barricade | 180 | start crouched one hop behind a LANE CLOSED sawhorse (46 m) and a wall of shoe boxes (84 m) | cosmic |
| 9 | Return Fire | 220 | run at 8.0 while house balls roll back up the lane every 2.5 s (the pins jump them, 90 % of the time) | cosmic |
| 10 | Last Stand | 240 | three sneakers, a slick, a box wall, house balls every 3.6 s, weaving, and a head pin with a crown | cosmic |

Pins run at `flee × (0.94 to 1.07 per pin) × mode`. Dodging: when the ball is `dodgeT × nerve` seconds from a pin and within
about 1 m of its path, the pin decides once: step aside (`dodgeP`), freeze, or (10 %) step the wrong way.

## File map (`parts/`)
| file | what |
|---|---|
| `00-util.js` | helpers and mat4, from the shared cartoon kit |
| `10-gl.js` | the kit's instanced toon renderer with ink lines, trimmed for indoors. Added: the mirror pass, lane / carpet / ball / pin materials, `geoLathe`, the cosmic switch (`LIGHT.cosmic`), oil slick rectangles as uniforms (`LIGHT.slicks`) |
| `12-fx.js` | particles (dust, chips, sparks, star flashes, confetti, rings); `fxStep` |
| `20-alley.js` | dimensions, `FRAMES`, `DIFFS`, `BALLS`, `floorAt`, `slickAt`, atlas art (`buildArt`), `buildAlley(F)` (rebuilt per frame), house and cosmic lighting |
| `30-models.js` | pin lathe from the real profile (fattened, bigger head), `drawPin` (face by expression, gloves by pose, rental shoes), the ball (rolls with a 3 x 3 rotation), props, the aim line |
| `40-sim.js` | `G`, `BALL`, `ballStep`, pin AI (`pinUp`), fallen pins and props (`bodyStep`), `collideAll`, props and house balls, `simWorld` |
| `50-game.js` | scoring (`sheetTotals`, `sheetMarks`, `frameComplete`, `isSplit`), the phases, `scoreRoll`, `EV` (what every event sounds and looks like), `resultFocus` |
| `60-bot.js` | the autopilot (`botInput`), with an aiming error and a reaction delay |
| `70-audio.js` | Web Audio: rumble loop, pin knocks, voices, two music loops (house swing, cosmic four-on-the-floor) |
| `80-input.js` | keyboard, gamepad, floating touch stick that self-heals, HOP |
| `85-ui.js` | score sheet, pin deck indicator, frame card, stamps, menu / pause / final pages, speech bubbles and pops |
| `90-main.js` | cameras per phase, `simStep`, `renderAll`, the loop, `window.SM` |

## Numbers worth knowing (`40-sim.js`)
- Units are metres. Lane 6 wide, gutter 1.2, five lanes 7.2 apart. Ball radius 0.36, pin 1.25 tall on 0.30 legs, collision radius 0.24.
- Ball: cruise 10.5, max 16, min 6.2; steering 15 m/s² with sideways damping 2.1 /s (about 7 m/s across the lane); grip drops 30 %
  at top speed and to 26 % on oil. It rolls on its own, so no input never strands it.
- Ball on pin: restitution 0.7, masses 7 and 1.5, so a pin leaves at about 1.4 × the closing speed; the ball keeps 65 % of what
  physics would take from it. Flying pin on standing pin: knocks it over above 2.1 m/s closing speed, otherwise a wobble.
- A pin tumbling faster than 2.5 m/s sweeps a 0.46 m circle against standing pins (0.28 when it has slowed). This is what makes
  pin action work; with the small radius a ten-pin pack gave two or three pins a roll.
- Fixed step: at most 1/120 s per substep, so nothing tunnels at 16 m/s.

## Test recipe
```
python build.py
python test/shot.py score            # scoring rules against known games (300, 150, 167, 200 ...)
python test/shot.py tenth            # tenth-frame fill balls, turkey, final card
python test/shot.py game 1 1 2 3     # the autopilot bowls full games (mode, seeds); prints the sheet and how each roll ended
python test/shot.py frames 1 6       # every frame as practice over 6 seeds: first-ball average, strikes, spares, roll length
python test/shot.py tour 2           # five screenshots per frame (quality 2)
python test/shot.py mobile [sandbox] # 390 x 844 with real touch events; sandbox blocks storage and gamepads
python test/shot.py live 40          # the real loop (requestAnimationFrame, audio) with the autopilot, for 40 s
python test/shot.py quality | card | menu | js "<expr>" "shot:name"
```
Port 8791. `SM.playGame({diff, seed, frame})` runs a game with no rendering; `SM.force(n)` ends the current roll with n pins down.
The camera, particles and HUD timers step with the simulation (`simStep`), so a headless screenshot is what a player would see.

Measured 2026-12-10 (autopilot with 0.35 m aiming error and 0.12 s delay; a person will score lower):
- First-ball average on LEAGUE, frames 1 to 10: 10.0, 7.0, 6.7, 8.8, 7.5, 7.0, 6.0, 8.5, 4.7, 7.0. Rolls last 4 to 10 s.
- Full games: BUMPERS 117 to 165, LEAGUE 104 to 143, PRO 86 to 125 (fifteen games, all reached the final card, no NaN).
- `score`, `tenth` and `mobile` all pass; no console errors or warnings in any scenario; all four quality tiers render.
- Frame 1 with no steering: aim within 0.4 m of centre is a strike, 0.7 m off leaves two, 2 m off hits one.

## Renderer notes
- **Mirror floor without a second render target.** Draw room, static and dynamic sets with `uMir = -1` (the vertex shader negates
  world y for the position only; lighting uses the real position and normal; the front-face test is inverted; fragments below
  y 0.03 are discarded), clear depth, draw the scene normally, then draw the lane set with `blendFunc(ONE, SRC_ALPHA)`: the lane
  writes `colour × (1 − 0.62 R)` with alpha `R`, so the mirror image is added on top of slightly dimmed wood. The normal buffer
  gets alpha 0 there, which replaces it. Nothing opaque may lie underneath a lane, or it would paint over the mirror image.
- Plain alpha blending for the lane made the wood dull, because it traded wood for a mostly dark reflection.
- The kit's rim light (`smoothstep(0.62, 0.72, 1 − N·V)`) lights a whole floor when it is seen edge-on. It is switched off for lanes.
- Anything standing between the chase camera and the ball is drawn in the glass set (a ghost), so the ball is never hidden.

## Findings
- **A dodge must be slower than the ball can follow after a reaction delay.** At 3.2 m/s over 0.75 s the pins parted around the
  ball and the autopilot scored zero on whole frames. 1.9 to 2.6 m/s over 0.5 s, with a 60 to 80 % chance of dodging at all,
  gives five to eight pins.
- **One-way chases need staggered encounters.** The ball cannot turn back, so two groups at the same distance means one of them is
  lost. Sneakers tiptoe (the ball reaches them first, then the pack), and the split halves run at different speeds.
- **Things to land on must sit one hop behind the barrier.** A hop carries 7 to 11 m. Pins crouched right behind the sawhorse were
  flown over; the huddle is now 2.6 to 3.75 m behind it and the landing ring shows where the ball will come down.
- **Aim with a stick, then ignore it at release.** The stick that was sliding the aim is still held when ROLL is pressed, and it
  steered the ball straight into the gutter. Steering is ignored until the stick has passed through the middle (or 0.5 s).
- **Do not mix Playwright `tap` with held DevTools touches** in a test: the tap replaces the touch list and the held finger's
  pointer id changes under you. `mobile` uses DevTools touch events for everything.

## State
- Written to `E:\html games\spareme` from a cloud session without a shell on the PC. `commit-spareme.cmd` commits the folder
  locally and adds the CLAUDE.md and README.md rows when those files are clean. **It does not push**: the user plays first.
- Still to do when publishing: the lobby card in the root `index.html` (art is ready at `art/spareme-card.webp`, 800 x 560) and
  the guide (drafted in `guide.json`, to be merged into `guides/part*.json` under the key `spareme`).
- The reusable findings above are not yet in the root guides.

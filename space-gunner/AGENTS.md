# Space Gunner: agent notes

Rail shooter in space, in one HTML file. You are the gunner in a turret on the starboard side of the *Long Odds*, a small escort frigate. The ship flies herself; you only aim, fire, brace and pick upgrades. Five missions, about 20 to 25 minutes.

`space-gunner.html` is generated: **edit `parts/*`, then run `python build.py`.** The build joins `parts/*.js` in file-name order into `shell.html` with `style.css` and `fonts.css`, and checks the syntax with Node when Node is there. Nothing is downloaded and nothing external is loaded at runtime. Test API: `window.SF` (Spearfish uses the same name; the two never share a page). Saves: `localStorage`, legacy-compatible prefix `starfighter.`.

The owner's brief and the decisions are in `notes.md`. The arcade card is `game.json` plus `art/starfighter-card.webp` (800x560, HUD hidden, made by `test/card.py`). Font notices: `FONT-LICENSES.txt`; keep it beside the page wherever the page goes.

## Missions (`parts/60-missions.js`, `58-ringrun.js`, `59-demand.js`)

| # | Mission | Stages |
|---|---|---|
| 1 | First Light | Dock Four, Harbor Light, Missile boats, Lien-class frigate, Collector-class cruiser (flown round in circles) |
| 2 | The Shoals | Into the wrecks, Ambush, Inside the dead ship (tunnel), Carrier Tariff |
| 3 | Ring Run | Over the ice, Under the ice, The shepherd (gorge): a pursuit of the courier *Summons* |
| 4 | Lantern Yards | Through the rings (fleeing), Tail gunner, Hold the slips, Foreclosure (a siege monitor) |
| 5 | Final Demand | The last line, The gap, Down her flank, Eleven kilometres (inside the flagship's gun), The heart of it |

A stage is a generator: `yield seconds`, or `yield [() => done, longest wait]`. `also(gen)` runs a second script beside it. Every stage is a checkpoint.

## File map (`parts/`)

| File | What |
|---|---|
| `00-util.js` | vectors, frames `{p,x,y,z}`, seeded random, `SAVE`, `QUALITY` tiers, `OPT` |
| `10-gl.js`, `14-shaders.js`, `30-render.js` | WebGL2 core, all GLSL, the frame: shadows, 4x smoothed HDR hulls, turret, contact shading, gas, ice, effects, bloom, shafts, grade |
| `12-paint.js`, `20-mesh.js`, `22-kit.js` | painted hull surfaces; mesh builder and hull "skins"; the parts bin |
| `16-sky.js`, `56-skies.js` | the sky: planet, rings, and a nebula that is a solid volume of gas, marched live so it shifts as you move; one sky per mission |
| `17-ice.js` | the rings of Osmund from close up: a field of ice blocks with real relief |
| `24-fleet.js`, `25-fleet2.js`, `26-own.js` | enemy ships; small craft and special ships; the *Long Odds*, the turret, the friendly fleet |
| `27-yards.js`, `28-gorge.js` | places you fly through. Gorge, wreck and gun barrel are pieces of 130 m that fit end to end and can be bent |
| `35-fx.js` | particles, fireballs, scorch marks, exhaust, beams, shields, wreckage, lights |
| `40-ships.js` | ships, parts, shields, damage, the open hull rule, death |
| `45-enemy.js` | difficulty table `DIFFS`, gunports, shells, missiles, beams, fighter patterns, bombers, corvettes |
| `50-weapons.js` | lasers, four heavy weapons, brace, `UPS` (17 upgrades), score steps `NEXT` |
| `55-rail.js` | the rail (three modes, below), camera, speed |
| `65-game.js` | stages, checkpoints, saves, radio, upgrade picks, results, `skipAhead` |
| `70-audio.js` | every sound and five songs, made in code |
| `80-input.js`, `85-hud.js` | mouse, keyboard, touch, gamepad; gun sight, menus, cards |
| `90-main.js` | menu scene, loop, boot, `setQuality`, the test player `BOT`, `window.SF` |

## Three ways to fly (`55-rail.js`)

1. **Free flight.** `RAIL.alt` holds a height, `RAIL.chase()` with `RAIL.off` follows a ship.
2. **A course** (`trkStart`): a curved tunnel or gorge. `trackAt(s)`, `trkIn`, `trkSees`, `trkRay`; `TRK.open = false` lets the ship out at the end.
3. **A circle round a big ship** (`circle(ship, { gap, sp, at, y })`, `rideEnd()`). This is how every big fight keeps moving. Do not go back to parking beside a warship; the owner said it felt stationary.

## Rules worth knowing before changing anything

- **A beaten ship must never drag on** (the owner's wish). Once no gun, bay, pod, vent or core can be reached, `openStep` declares the hull open: hits anywhere do real damage, the shield stays down, and after 13 s she burns up by herself. `s.soft` also raises damage in fights longer than 75 s.
- **The guns give a weak player room.** They hold fire while `DIFFS[].air` shells are already on the way, and slow down after a fall (`G.mercy`). Before this, a slow player spent whole fights shooting shells and never reached the generators. After any change to warships run `test/bal.py "low,mid" "5,8,14" 1 0 4`; a stage the low player cannot finish prints STUCK.
- **Windows builds every shader with Direct3D.** Keep them small, one output each, no shadow comparison in vertex shaders, no derivatives inside a branch (`textureGrad` with slopes taken before it). Everything is built at start-up, never during play.
- **A quad that starts at the muzzle needs a taper.** The lance's glow is wider than the screen that close to the eye, so its square end showed as a straight cut. `BEAM_FS` narrows and fades the first part.
- Positions go to the card relative to the camera. `near: 1` marks the cockpit and own hull, drawn with their own depth range.
- `uSunS` is the real sun of the sky; `ENVR.sun` is the light on the hulls and may be moved by a stage.
- A hull without `len` gives NaN damage: `Ship` sets it from the model, or twice the radius.
- Long one-line statements: a `//` comment in the middle silently cuts off the rest. Put comments on their own line.
- Touch: the sight moves by dragging anywhere, lasers fire by themselves on a target. A finger whose lift was never reported must not lock anything; any new finger takes over.
- Quality: LOW, MEDIUM, HIGH, MAX. MAX has no pixel budget and trades nothing away. The first start times a few frames and steps down if they are slow.

## Tests (`test/`, Python Playwright with Chrome, software rendering)

| Command | What |
|---|---|
| `python test/shot.py --size 1280x720 "<js>" "shot:name"` | run code in the game, save a picture in `test/out` |
| `python test/film.py <mission> <stage> <name> 5,10,15` | the test player plays; a picture at each time |
| `python test/bal.py "low,mid,high" "5,8" <difficulty> <from> <to>` | whole campaigns without drawing: time, score, falls, damage per stage |
| `python test/touch.py 390x844 844x390` | the game on a phone with real touch events, and whether every button fits |
| `python test/menus.py` | every setting, a change of quality in a fight, leaving and going on, by mouse |
| `python test/skip.py`, `python test/real0.py` | the mission page; a plain start without test hooks |
| `python test/shot.py --q low --flags "bare&snd" @test/snd.js` | peak and loudness of every sound |
| `python test/card.py 0 4 21,22,23,24,25` | card pictures; then `--save card_4.png` |

`test/shot.py` expects Chrome at `/usr/bin/google-chrome`; change `launch` on another machine. URL flags (`test`, `q`, `seed`, `scale`, `bare`, `touch`) are for tests only. Players use the buttons.

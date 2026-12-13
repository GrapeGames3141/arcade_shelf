# Yeti, Set, Roll! (`yetiroll`)

Yeti rolls a growing snowball down a ski piste, Katamari-style. Mesh-based WebGL2 (instanced primitives), no splats, no external files.

- Source: `parts/*` joined by `python build.py` into `yetiroll.html`. Edit the parts, never the HTML.
- Test API: `window.YR`. Headless harness: `test/shot.py`.

## File map
| Part | Holds |
| --- | --- |
| `00-util.js` | math, seeded RNG, value noise, mat4, the matrix stack (`mIdent mPush mPop mT mS mRX mRY mRZ mM3`) |
| `10-gl.js` | shaders, primitive meshes (BOX SPH CONE CYL BALL), instance batches (`P()` adds one), shadow map, terrain and trail buffers, particles |
| `20-world.js` | `TOD` light presets, `LEVELS`, `TYPES` (need, vol, radius, height, points), height function `H(x,z)`, models (`mPerson`, `mYeti`, `mBuilding`, `mTarget`, `drawObj`), `genLevel`, static chunk building |
| `30-game.js` | state `G`, `ball`, absorb / crash, skier behaviour, ball physics, end of run, autopilot `botSteer` |
| `40-audio.js` | WebAudio sound effects, rumble, polka loop |
| `50-ui.js` | HUD, feed, banners, speech bubbles, menus, keyboard / touch / gamepad |
| `90-main.js` | quality tiers, camera, render passes, loop, `window.YR` |

## Rules of the game
- World: downhill is +Z. World +X is screen LEFT (camera looks down +Z), so steering subtracts from `vx`.
- An object is absorbed when `ball.R >= o.need`. Volume grows by `max(o.vol, 5% of ball volume for people, 3% for things)`, so crowds always matter.
- A bigger object is a crash: below 85% of its `need` the ball loses 16% of its volume and up to 3 riders; closer than that it only bonks.
- Absorb reach is generous (`R*1.08 + r + 0.3`), crash reach is tight (`R*0.82 + r*0.85`).
- Rolling adds `0.0011 m` of radius per metre. Speed target is `(13 + 2.5R) * slope factor`, capped at 34 m/s.
- Panicking skiers dodge sideways at only 2.2 m/s, capped at 5 m; at 4.5 m/s uncapped they always escaped and a run could pass 300 m with no pickups.
- Skiers traverse in place until the ball is within 85 m, then head downhill. Without this they pile up ahead of the ball as a wave.
- Ground follow uses terrain height only (`ball.gy`); do not include the radius, or growing launches the ball.
- Goal sizes (radius): 2.2, 3.6, 5.0, 6.2, 7.4. Stars: flattened, 1.18x, 1.4x of the goal.
- In the village a funnel force pulls the ball toward the target; a player has to steer away on purpose to miss.

## Renderer notes
- One instance format: mat4 + rgb + material id (0 plain, 1 snowy foliage / rock, 2 emissive, 3 lumpy snow, 4 fur, 5 glossy). Lumps and fur displace vertices in object space, so they turn with the ball.
- Non-uniform scale only at leaves of the matrix stack: the vertex shader fixes normals by dividing by squared column lengths, which is exact for rotate x scale only.
- Do not use material 3 or 4 on boxes: faces move along their own normals and the edges open up.
- Static props are built once in 60 m z-chunks (`buildStatics`) and drawn as a contiguous range; an absorbed prop is hidden by zeroing its instances (`hideStatic`).
- The summit peak is not a shadow caster, but props placed on it are, and their shadows land on the yeti. Keep props off the peak.
- Snow on trees uses the cone's local height (`vL.y`), not the normal; normal-based snow painted whole trees white.
- Sky mountains are drawn in the sky shader by azimuth; value-noise derivatives there show as vertical stripes, so shade them with plain noise.
- Quality: LOW, MEDIUM, HIGH, MAX (button in the menu and pause). MAX is native resolution, 4096 shadow map with 9 taps, full forest. Tree density applies when the next run is built.

## Headless tests
`python test/shot.py basic|mobile|run|levels [level]` (Python Playwright; set `CHROME` to a Chrome or Edge binary; `Q=low|medium|high|max`). `?test` stops the frame loop: `YR.sim(seconds)` advances the game without drawing, `YR.frame()` draws once, `YR.state()` reports, `YR.bot(true)` turns on the autopilot, `YR.start(level)` starts a run, `YR.unlock()` opens every level.

Balance by bot, not by feel: run the bot several times per level and read `hitR`. On 2026-12-13 (five runs each) the bot finished at 2.1-4.1, 4.6-5.3, 5.6-8.6, 5.1-8.1 and 8.7-10.0 m radius on levels 1 to 5. Results swing with which big items it catches.

## Arcade Shelf release
The Action card uses `assets/arcade/yetiroll.webp`. The guide lives in `guides/part3.json`. Keep `parts` and `test` out of the Pages package.

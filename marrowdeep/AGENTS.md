# Marrowdeep: agent notes

First-person alien horror shooter in one HTML file, in the family of Ashgrove. You are the last maintenance tech on Marrow Station, a drilling outpost on an ice moon. Five levels go down through the station into the thing the drill hit, then back up to the lander.

`marrowdeep.html` is generated: **edit `parts/*`, then run `python build.py`.** The build joins `parts/*.js` in file-name order into `shell.html` with `style.css`, checks the syntax with Node when Node is there, and stops on duplicate top-level names. No downloads, no external files at runtime. Test API: `window.MD`.

Design and the owner's brief are in `notes.md`. The Arcade Shelf card is `game.json` plus `art/marrowdeep-card.webp` (800x560, HUD hidden). Update the published game only after the owner has played the current build.

## Levels

| # | File | Level | New gun | Boss |
|---|---|---|---|---|
| 1 | `61-level1.js` | Night Shift: crew deck, mess hall, med bay, generator | breach shotgun | The Stitcher (break it down, then shoot the knot, three times) |
| 2 | `62-level2.js` | The Green: hydroponics, crops that move, flooded pump way | arc welder | The Gardener (rooted; break the bulbs, then the core) |
| 3 | `63-level3.js` | The Shaft: moving drill lift, ice tunnels, the drill | spike driver | The Choir (three heads) |
| 4 | `64-level4.js` | Marrow: inside the living thing, egg nests, bone cage | thaw torch | The Heart (burn the arteries, then the heart) |
| 5 | `65-level5.js` | White Out: storm on the surface, beacons, mast, lander | none | Shift Nine (13 linked crew suits; break every faceplate, the front one last) |

`66-ending.js` is the closing flight (belly camera, veins under the ice, three lines, results).

## File map (`parts/`)

| File | What |
|---|---|
| `00-util.js` | vectors, frames, seeded RNG, noise, `SAVE` (localStorage in try/catch), `QUALITY` tiers, `OPT` (less flashing, less gore, aim help) |
| `10-gl.js`, `14-shaders.js`, `30-render.js` | WebGL2 core, all GLSL, the frame: lamp shadow, 9 room-light shadow tiles, HDR surfaces with box-projected probes, a bounce-light volume, SSAO, volumetric light, bloom, grade |
| `12-mat.js` | 18 painted surface layers (panel, steel, ice, flesh, bone, skin, leaf, snow...). Each layer has its own two small shaders, height then colour; `paintMaterials` waits for the card after each |
| `20-geo.js` | `MB` mesh builder (box, lathe, sweep, tube), signed-distance bodies meshed with surface nets, `Batch` instancing |
| `22-decals.js` | signs, labels, screens, stains |
| `25-world.js` | rooms, doors, lights, windows, collision, walk map, flow-field navigation, line of sight |
| `27-props.js`, `28-plants.js`, `29-cave.js` | furniture and machines; crops and water; ice and flesh caves, membranes, eggs |
| `35-fx.js` | particles, gore, sparks, casings, stains, arcs, flashes |
| `40-models.js`, `45-mobs.js` | the creatures: bodies, poses, legs that step, attacks, limbs that come off, ragdolls |
| `47-boss.js` | bosses that are not ordinary creatures (`BOSSES`, `HAZ`) |
| `50-weapons.js` | five guns, `UPG` (two paths of two ranks each, plus four suit picks), gun models that change with each rank |
| `60-game.js` | player, camera, doors, items, fight zones, checkpoints, level loading, `step`, `gather` |
| `70-audio.js` | every sound, made in code; `LIFT` holds the measured levels |
| `80-input.js`, `85-hud.js` | mouse, keyboard, touch, gamepad; HUD, menus, settings |
| `90-main.js` | menu backdrop, loop, boot, the test player (`BOT`), `window.MD` |

## Rules worth knowing before changing anything

- **Coordinates.** Yaw 0 looks along +z; `yawF(p, a)` local +z = (sin a, 0, cos a). Culling is off, so triangle winding must match the normal or the surface goes dark.
- **Vertex flags:** `F_TRI 1` triplanar, `F_BREATHE 2`, `F_WET 4`, `F_NOINF 8`, `F_SKIN 16`, `F_LIGHT 32`, `F_SWAY 64` (leaves: light passes through, shots too), `F_WATER 128`.
- **Level object:** `{id, title, start:[x,z,yaw], power, env, air, build(), after(), restore(flags), mobs(), zones(), route()}`. `restore` runs on load and on every return to a checkpoint. `route()` is only for the test player.
- **Fight zones:** `{id, room|box, need(), seal:[door ids], waves:[[type, count, delay, 'vent'|'ceil'|'edge'|'spot:name']], max, hold, start, think, clear, boss}`.
- **A sealed fight must never lock the player out.** `sealCheck` opens the doors again if the player steps back outside, and shuts them once they are in. The Stitcher stays in its hall (`m.leash`), backs away from the door and heals while the player is out.
- **The first boss is tuned in one place:** `STITCH` in `61-level1.js`. The owner asked for more ammunition, longer openings and more damage per hit, with the guns left alone, so `take` multiplies hits on the bare knot, not in the guns. A pickup for every gun lies round the player when it starts and each collapse drops one more, under a beam of light (`ammoNear`, `lit`).
- **The Gardener's roots:** `ROOTS` in `47-boss.js` holds warning time and damage. An attack from the floor must never land where a player who runs from it will be. The phase-two and phase-three roots once did, hitting 97 to 100 percent of players who simply stepped away. A volley hurts only once, and its floor ring shows its true reach. `test/roots.js` measures it.
- **Bosses 2 to 5 have the same help in one table:** `HELP` at the top of `47-boss.js`. It was set by measuring, not by an even taper: the Choir needed little, the Heart and Shift Nine a lot. The Heart used to close after losing a third (about 5 s in); one opening can now take half its health (`bite`), so a good fight has two rounds. The Stitcher it calls and its arteries are softer too. Shift Nine lies still after each run (`spent`), because its faces could only be hit while it ran at you. After any change here run `test/bosses.js` with 20 or more rounds: 8 rounds of the same build gave anything from 35% to 100%.
- **The small ones stay fast; the guns help** (the owner's wish). `lil` in `DIFF` holds their pace, crouch, pause, extra hit width and numbers. `bend`, `fat`, `near` and `blow` in `WEP` make pistol and shotgun shots find near misses, scaled by the Aim help setting. A shot that already hits something is never bent.
- **Never stuck for ammunition.** The pistol prints one round a second up to 36. A short bag also gets drops from creatures (`loot`), a crate during boss fights (`supply`) and a floor after a death (`fillUp`).
- **Start-up must never block the graphics process** (Windows, Direct3D). `startPrograms` and `startMaterials` only start the builds; `finishPrograms` collects them as they finish. Nothing may be built after the menu appears. A new surface goes into `12-mat.js` as its own `LAY` branch, not into a shared shader.
- **A lost graphics card is expected, not fatal.** `glTrouble` reloads one quality step lower, twice, then offers TRY ON LOW. The menu says so when the browser runs without the card (`SOFT`). On a first start `boot` times a few hidden frames and lowers the quality if they are slow.
- **`CP` must be set when a save is continued** (`startLevel(n, cp)`), or dying afterwards has nothing to return to.
- **Bone facing is reset from the rest pose every frame** in `poseMob`. Without that, torsos spin at 60 Hz, which still pictures do not show.
- Mercy rule: dying again at the same checkpoint softens the next try, up to 32% less damage taken and 20% less creature health. Not on HARD.
- Creatures drift off while the player is shut in a room with a fabricator, and bang on its doors.
- `F_WATER`, `POST.vein` (glow in flesh walls; negative = veins under snow, used by the ending), `SKY.storm`, `POST.vol` are per level through `env`.

## Difficulty

| | Damage taken | Creature health | Supplies | Pace of attacks |
|---|---|---|---|---|
| EASY | x0.6 | x0.85 | x1.35 | 25% slower |
| NORMAL | x1 | x1 | x1 | as designed |
| HARD | x1.35 | x1.15 | x0.8 | 18% faster |

Zone waves are 20% smaller on EASY and 25% bigger on HARD; the small ones have their own numbers (`lil.n`). The test player finishes a level in 3 to 7 minutes; people should take two to three times that.

## Tests (headless; Python Playwright and Chrome, no GPU needed)

| Command | What it checks |
|---|---|
| `python test/real.py` | the real page with mouse, keys and reloads: menus, settings, pause, fabricator, saving, continue, death, level change, ending |
| `python test/touch.py [shots]` | six phone and tablet sizes with real multi-touch: overlaps, thumb-sized buttons, stick + fire + aim together, lost fingers, rotation |
| `python test/nolock.py` | a viewer that never lets the page hold the mouse |
| `python test/artifact.py <folder>` | writes the claude.ai copy (no Arcade Shelf button) and plays it in a locked-down frame: no storage, no mouse capture |
| `python test/reset.py` | graphics card resets, 3D switched off, a browser running without the card: messages, buttons, automatic restart |
| `python test/bot.py <level> <low\|mid\|high> <0\|1\|2> <seconds>` | the test player on one level, with a log |
| `python test/shot.py js "window.MANY={lv:0,sets:[['mid',1,4]],cap:900,ms:80000}" "@test/many.js"` | many runs of one level; `@test/boss.js` does the same for a boss |
| `python test/shot.py js "window.FST={sets:[['shaky',1,8]]}" "@test/first.js"` | the first boss measured: wins, how long the knot stays open, ammunition. `shaky` moves well and misses a lot: it matched the owner. `@test/final.js` (`window.FIN`) does the same for the last boss |
| `python test/shot.py js "window.BSS={sets:[['shaky',1,20]],lv:[3,4]}" "@test/bosses.js"` | any or all boss fights on the same terms, to see how the difficulty climbs |
| `python test/shot.py js "@test/frozen.js"` | whether the last boss ever stops dead while it should be moving |
| `python test/shot.py js "window.HUM={w:0,diff:1}" "@test/human.js"` | how many of a person's shots hit the small ones (aim is late and shaky); `@test/little.js` does it with the test player |
| `python test/shot.py js "@test/lockout.js"` | steps out of every sealed fight as it starts |
| `python test/shot.py js "MD.start(0,{power:true})" "@test/pockets.js"` | places the player can squeeze into that creatures cannot reach, and items out of reach |
| `python test/shot.py js "@test/spin.js"`, `python test/flicker.py` | frame-to-frame twist of every creature, and flicker in nine scenes |
| `python test/sound.py [name...]` | records every sound from the page's own output and prints its loudness |
| `python test/tour.py <level> <prefix> name:x,z,yaw,pitch` / `test/scene.py` / `test/card.py` | pictures of places, staged moments, the arcade card |

URL flags are for tests only: `?test`, `&q=low|medium|high|max`, `&touch`, `&scale=1`, `&save`, `&snd`, `&lock`.

## Findings

- **Passing on Linux says nothing about Windows.** Chrome and Edge there translate every shader to Direct3D and build it with Microsoft's compiler, which the headless tests never touch. The first finished build did not start on the owner's PC: "graphics card reset", then "needs WebGL2". Two causes, both invisible here:
  - One shader held the recipes of all 18 surfaces and wrote to two textures. With two outputs it is built at the first draw, on the graphics process's main thread: 36 to 52 seconds in one go. The browser kills a graphics process that hangs that long, and after a few crashes blocks 3D for a while. Split per surface with one output each, the longest build is 2 to 4 seconds and runs in the background.
  - A shadow lookup in a vertex shader does not build at all (`X4532`). It was retried every frame. The particle shader now reads plain depth and compares by itself.
  - With the browser's hang guard on, `test/windows/run.sh` shows the old build crashing and the new one passing even at a 2 second limit.
- A test player that aims better than people hides aiming trouble. The owner found the small ones impossible to hit with the pistol while the test player needed 3 to 4 shots. Shots aimed 0.16 s late with a 2.6 degree error gave 15% hits, which matched, and were the right thing to tune against.
- Distances used to push something out of an obstacle must be measured after the step. The last boss froze against the lander because the old distance undid every move.
- Test the real page as well as the test hooks. The save bug above, clipped phone menus and the mouse-capture fallback were invisible to thousands of test-player runs.
- Test-player runs that stop making progress are worth catching with a "same step for 150 seconds" check. Both real dead ends were found that way.
- Loudness: a low hum measures quiet to a meter and still buries footsteps. Measure A-weighted, and compare each sound with the room tone.
- Consecutive frames, not stills, show flicker: compare frame n with n+1 and n+2 and look for blocks that jump back.

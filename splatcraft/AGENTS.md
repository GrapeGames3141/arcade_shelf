# Splatcraft: agent notes

First-person survival and building in an endless, smooth, hand-painted world, in one HTML file. "Minecraft-esque" with no blocks: every stroke takes a bite out of one continuous land, and what you take can be put back in any shape. There is a goal (three elders, three seals, the Heart under the Old Ring), an ending, and afterwards the same world to keep.

`splatcraft.html` is generated: **edit `parts/*`, then run `python build.py`.** Parts numbered below 20 go into the first script (`#sc-core`), whose text the page also hands to its background workers; the rest is the second script. The build checks syntax with Node when Node is there and stops on duplicate top-level names. No downloads, no outside files, no URL flags for the player. Test API: `window.SC`, only with `?test`.

The owner's brief and the design are in `notes.md`. The proof of concept this replaces is `snapshots/splatcraft-poc.html`; an older one is `snapshots/splatcraft-early.html`. Neither may be deleted. The arcade card is `game.json` plus `art/splatcraft-card.webp` (800x560, HUD hidden). **This version has not been published.** Splatcraft already has a card on the shelf and a guide entry in `guides/part1.json`, both written for the old sandbox: update them in the same check-in that publishes this, and only after the owner has played it.

## What the owner picked (2026-12-23)

- A smooth splat world. No blocks anywhere, much better graphics.
- Danger: creatures made of the land, and wild animals. **Not** hunger, cold, drowning, falls or undead. So there is no hunger bar, no fall damage and tools do not wear out. Food only heals and helps.
- A goal with an ending, then keep playing the same world.

## File map (`parts/`)

| File | What |
|---|---|
| `00-util.js` | vectors, matrices, seeded random, noise |
| `05-land.js` | materials (`MT`, hardness, colour), countries (`BIO`), what can grow (`PR`, `PROPS`) |
| `10-gen.js` | `makeGen(seed)`: height, country, caves, ores, lairs, the Old Ring, the hall. Same seed, same world |
| `12-mesh.js`, `13-paint.js` | surface nets for one column of land with splat dabs and grass; the 14 painted surface layers |
| `14-world.js` | the field: columns, edits, `carve`/`fill`, ray casts, light volume (fire, cool, lava, sky) spread cell by cell |
| `16-worker.js` | worker body. The page falls back to its own thread where workers are not allowed |
| `20-gl.js`, `22-shaders.js`, `24-tex.js` | WebGL2 core, all GLSL, painted layers and the light volume texture |
| `30-models.js`, `32-props.js` | mesh builder `MB`, instancing `Batch`; trees, bushes, stones, plants |
| `34-stream.js`, `36-render.js` | loading land round the player; `QUAL` tiers and the frame: 3 shadow cascades, HDR, shade in corners, water, rays, bloom, painted filter |
| `40-items.js` | items, tools, recipes, building pieces (`PIECES`) with their costs |
| `42-player.js` | walking, swimming, digging, gathering, felling trees, fighting, bag |
| `44-build.js` | snap pieces, ghosts, free shapes, torches, taking pieces back |
| `46-mobs.js` | animals and land creatures: hit balls, senses, states, `harmMob` |
| `48-boss.js` | the three elders, the Heartwarden, lairs, hazards |
| `50-game.js` | clock, nights, journal (`QUESTS`), seals and the disc, `packGame`/`startGame` |
| `60-rigs.js`, `61-land.js` | bodies: skinned fields for animals; clay, root, stone and crystal bodies whose loose parts each have a bone |
| `62-pieces.js`, `63-hand.js` | looks of pieces and old stones; item models, icons, the player's hands, sleeves and held things |
| `64-fx.js`, `66-scene.js` | particles, flames, rain; poses, fur, moving lights, build ghost |
| `68-life.js` | birds, butterflies, fish: looks only, never saved, though a fish can be caught (`HOOK.fish`) |
| `70-audio.js` | every sound and all music, made in code. `LVL` holds the measured levels |
| `80-input.js`, `84-map.js`, `85-ui.js` | keys, mouse, touch, gamepad; compass, clock, map; HUD and all screens |
| `88-saves.js`, `90-main.js` | worlds in IndexedDB, copy to a file and back; camera, loading, title world, ending, loop, `window.SC` |

`40` to `50` never touch the page: they call out only through `HOOK`, so Node can run the whole game (`test/rules.js`).

## Rules worth knowing before changing anything

- **One field is the truth.** Half-metre grid of density and material. What you see, stand on, dig and collect all come from it. Change land only through `editLand`/`carve`/`fill`, which also mark neighbours, light and saves.
- **Generated land is never saved, only edits are.** Changing `10-gen.js` in a way that moves land breaks saved worlds: raise `GEN_VERSION` and handle the old one, or leave it alone.
- **A gain must start silent.** Use `mute(c)` in `70-audio.js`. A gain node starts at 1, so a burst scheduled a few milliseconds ahead begins with a one-sample click otherwise.
- **`LVL` is measured, not guessed.** After changing a sound run `test/sound.py`.
- **Firelight has rules** (`FIRELIT` in `46-mobs.js`, about six metres from a torch). Nothing rises out of lit ground. Land creatures standing in firelight do everything at 62% speed and take 35% more harm. Wolves stay out of it unless you have hurt one. This is what torches are for, so keep it true when adding creatures.
- **A roof chooses its own side** (`auto` in `aimBuild`): over a floor, low edge on a wall. Once the player has pressed R it obeys the player.
- **A placed piece takes up the plants it stands on** (`clearUnder`), or bushes grow through floors.
- **`waits()` in `85-ui.js`** says which screens stop time. The fall screen must not, or you never wake up. On Hard the bag and chests do not stop time either.
- **Fingers:** the grid must not be redrawn while a finger is down on it, and button icons need `pointer-events: none`, or the lift is lost. The walking stick heals itself if a lift never arrives.
- **A finger acts when it lifts, never on the browser's click.** Browsers drop the click of a tap that comes right after a drag, so the cross of the bag stayed dead. `ate` in `85-ui.js` swallows the late click when one does come.
- **Fists are fields** (`handMesh`). Fingers have a small joining distance so they meet in a crease. With a large one they melt into a mitten.
- **Metal needs flat facets.** Blades, axes and shovels give each face its own normal. Smooth ones look like wood.
- **Creature bodies are built while loading**, one a frame (`rigI` in `90-main.js`). Building them on first sight cost up to 0.4 s.
- **Land the sky never reaches throws no sun shadow and is skipped from outside** (`c.dim`, `dimCubes` in `24-tex.js`). One cell of skin round the block counts too, because the surface can lie right at its edge, and a block with water in or just over it is never dim. Otherwise the land gets holes. Blocks that have no light of their own yet are not sent: they stay open sky.
- **Bone weights are bytes and do not add up to exactly 1.** `bp()` in `22-shaders.js` divides by their sum. Without that, fur is pulled toward the world's origin: fine at 20 m, shredded at 400 m. **Always look at creatures far from the start as well** (`test/tour.py`).
- **Lake or cave?** `cO` in `10-gen.js` marks space that is open because of the surface, not because of a cave. Only that gets water, down to any depth. Caves keep away from banks sideways too (`hl`), and tunnels turn away where the land above is thin. `test/water.js` counts dry holes beside water.
- **Where water meets a bank** the last strip runs on level (`buildWater` in `34-stream.js`). Tilted into the ground it drew white shards along every shore. `low()` adds the natural shallows between the last water cell and the real waterline.
- **Edges in front of water are repaired in a second water pass** (`uEdge`): MSAA has mixed them with the lake bed by then, so leaves had sandy rims. Each pixel belongs to the near or the far water, never both.
- **A cut bares only the soil close to it** (`rim` in `editLand`), never the whole box, or craters get a square rim.
- **What you carry lights the rock more than your hand** (`own` on a light, `dimOwn` in `drawHands`). Basalt must not be darker than it is now, or deep caves are only crystals in the black.
- **Leaves within arm's reach fade out** (`nd` in the leaf shader), or a pine wood is a screen full of green.
- **Water:** the fine ripples fade out by about 60 m (`fr`), or they shimmer. The mirrored land uses calmer slopes (`n0`) than the sun does.
- **Shaders:** small, one output each, no shadow lookups in vertex shaders, compiled in the background (`finishPrograms`). Nothing may be compiled after the title appears.
- **Narrow holes carry light, walls do not leak it.** A light cell is one metre, a pit can be narrower. A cell whose middle is solid but which holds some air (bit 16) takes light and hands it on only to other such cells (`spread` in `14-world.js`), never back into the open. Without this, dug shafts are black at noon; with a looser rule, light comes through house walls. Check both after touching it.
- **Eyes open in the dark** (`VIEW.gloom` in `90-main.js`): looking into a hole raises the exposure a little, so do not judge brightness from one frame after a jump.
- **The Heart's hall must stay dark from above.** The shaft at 0,0 counts as closed for daylight below the ring.
- **Old proof-of-concept saves** (`splatcraft.save.v1` in localStorage) are ignored on purpose. The page uses `splatcraft.cfg`, the database `splatcraft`, and `sc.back` for one visit.

## Difficulty

| | At night | Creatures |
|---|---|---|
| Peaceful | nothing gets up; elders still wait | elders only |
| Normal | up to 18 a night, growing from about 6 | as designed; you keep your tools when you fall |
| Hard | more of them | hit harder; the bag does not stop time |

## Tests (headless; Python Playwright and Chrome, no graphics card needed)

| Command | What it checks |
|---|---|
| `node test/rules.js test/story.js <seed>` | the whole game from waking to the ending, played by the rules, then saved and loaded. An all-knowing player needs about 25 minutes |
| `node test/rules.js test/fights.js` | every creature and boss against a player with human reaction times, at several skills and tool tiers |
| `node test/rules.js test/nights.js` | the first nights with and without torches: what comes, what it costs you, from whom |
| `python test/live.py` | the real page with its own clock, keys and mouse: title, new world, dig, bag, build, pause, leave |
| `python test/touch.py` | a phone with real multi-touch: stick, look, strike together, lost fingers, bag by tap and drag |
| `python test/flows.py` | save, reload, continue; the same hole, bag, chest and door; copy to a file and back; sleep; fall and wake; the ending and after |
| `node test/rules.js test/building.js` | building by looking: every piece must snap where a person would expect, from inside and outside |
| `node test/rules.js test/water.js [seeds]` | lakes and rivers without dry holes, over many shores and worlds |
| `python test/soak.py [km] [seed]` | a long flight: nothing left behind in memory, land always under you |
| `python test/monkey.py [seed] [steps] [survival or build]` | random keys, clicks, menus, creatures, falls. Only errors and broken numbers count |
| `python test/tour.py out.png [seed] [tour] [n] [quality] [under]` | random places in every country at random hours, or caves: look the sheet over for flaws |
| `python test/sound.py [name]` | every sound and mood recorded in memory: loudness, peaks, silence, errors |
| `python test/artifact.py <folder>` | writes the claude.ai copy (no Arcade Shelf button) and plays it in a locked-down frame |
| `bash test/windows/setup.sh` once, then `bash test/windows/run.sh splatcraft.html "test" 260 test/windows/first.js` | Chromium for Windows on Direct3D 11 (Linux, through Wine): every shader, then one of everything on screen |
| `python test/zoo.py out.png type:state:t:speed:view ...` | pictures of creatures in poses |
| `python test/views.py name:x,z,up,yaw,pitch,day ...` | pictures of places |
| `python test/card.py` | the arcade card |

`test/sc.py` is the helper: `P = Page(w, h, quality)`, `P.ready()`, `P.new()`, `P.g(js in the game's scope)`, `P.step(n)`, `P.shot(name)`. Call `P.settle()` after moving far, or the picture is taken before the land arrives.

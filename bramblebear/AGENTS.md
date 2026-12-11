# Bramble Bear

Free-roam bear game in a forest valley (river, waterfall, lake, trails). Mesh-based WebGL2 with a realistic look: HDR with MSAA, two shadow cascades, SSAO, bloom and sun shafts, procedural texture arrays, leaf cards, skinned SDF creatures with shell fur, and water with refraction and reflections. No splats, no image files.

`bramblebear.html` is generated: edit `parts/*`, then run `python build.py`. Test API is `window.BB` (`?test` stops the loop; `BB.advance(sec)` steps the sim).

## File map
| Part | What |
| --- | --- |
| `00-head.html` | CSS, HUD, title / pause / settings (quality, sound, music) |
| `10-util.js` | math, noise, matrices, `buildAtlas()` (gingham, bin label, trail sign painted into one canvas; `ATL.*` are UV rects) |
| `15-tex.js` | textures painted at boot: ground (6 layers), bark (3), leaf atlas (`LEAFUV`), water normals and foam |
| `20-gl.js` | renderer and shaders. Materials by `-par.z`: 1 ground, 2 bark, 4 rock, 8 timber, 9 wicker, 10 distant ranges, 11 fish. Leaf and grass cards use `FS_LEAF`; creatures use `FS_SKIN`. Culled and LOD scatter (`scatterAdd`) |
| `30-mb.js` | mesh builder (`face(..., uv)` takes an atlas rect, `loft` takes `opts.uv`) |
| `35-models.js` | trees (near and far), bushes, grass, ferns, flowers, rocks, props |
| `36-creatures.js` | bear and people: SDF shapes meshed with surface nets, bone indices and palette slots |
| `40-world.js` | terrain, river, lake, falls, cliff overlay, rim forest, mountain ranges, forest, ground AO bake, tables, bins, hives, angler spot, grass field |
| `50-bear.js` | movement, swim, swipe targets (`reachable()`), scratch, nap, carrying, bone posing |
| `60-life.js` | people by role, picnic groups, salmon, effects, speech bubbles |
| `66-props.js` | bins, beehives and the bee swarm, creel, snacks |
| `70-game.js` | journal (18 goals), input, camera, HUD prompts, quality tiers, loop, boot |
| `80-audio.js` | WebAudio: beds, bees, roar, babble voices, SFX, Karplus-Strong folk loop |
| `90-test.js` | `window.BB` hooks |

## People (roles in `60-life.js`)
Shared states are `alert`, `flee`, `backoff`, `leave` and `gone`. Everything else belongs to the role.
- `hiker`: walks trails, takes photos of a calm bear. 45% of photos are selfies, taken with the hiker's back to the bear. A bear within 6.5 m at the flash earns `photobomb`, then the hiker says "…wait." and flees. Calls "Hey bear!" from 26-50 m. Tiptoes past a sleeping bear. The photo line depends on what the bear is doing (`reactLine`).
- `fumbler`: stands at bins 0 and 1, failing at the latch. The bear opens a bin in two swipes, which earns `bin` if a fumbler is watching. Once the bear walks off, the fumbler tosses the trash bag in ("…thanks, I guess.") and leaves.
- `picnic`: groups at tables 0 and 2 (table 1 has an unattended basket). Suspicion `g.sus` rises when the bear is inside a seated person's view cone (dot > 0.25, within 14 m), and faster when running. Seated people also hear a running bear within 3.6 m. They ask at 0.42 and alarm at 1. On alarm they flee and leave a pie and a melon on the table. Swiping the basket while they're unalarmed carries it off (`sneak`). They notice the theft at 2.2 s and 4.6 s. E while carrying eats it (`picnic`). The group re-seats 25 s after everyone is gone and the bear is more than 45 m away.
- `angler`: fixed spot on the bank (`SCENERY.angler`). Cycles cast, wait, bite, reel, then shows the fish for 4.2 s, when the bear can snatch it (`angler`). He flees only from a roar or a charge and leaves the creel behind.

## Bear things
- Hives hang on 4 oaks near trails. Swiping at the trunk drops the hive and starts the swarm. Honey on the ground is edible. Swimming for 1.4 s loses the bees (`bees`), or they give up after 32 s.
- Scratch: E with nothing else in reach and a trunk (collision radius under 0.45) within 1.7 m. The bear backs onto the trunk and stands for 3.4 s.
- Nap: belly at least 0.8 and 4 s idle on dry ground. Any input or action wakes the bear.

## Art direction
- Realistic, not faceted or cartoon. Muted olive greens; exposure 0.74 with a warm sun. Higher exposure or saturation turns the foliage lime.
- Trees are trunk lofts plus leaf cards (`crown()`, `sprig()`). Foliage colour comes from the card's vertex colour times the pale leaf atlas.
- The bear is a skinned grizzly with a shoulder hump; fur length is per vertex and drawn as shells. Keep the muzzle short and boxy.
- People have natural proportions. Clothing boundaries are decided per pixel from the rest pose (palette 10-12 in `FS_SKIN`), so don't paint them per vertex. The head bone is scaled 1.08.
- The cliff is a subdivided overlay on the steep terrain cells. It follows the drawn triangles (`meshH`), not `groundH`.

## World layout traps
- The forest, flowers and berry bushes share one random sequence, and their slope tests consume from it. They test against `ter0` (heights before the falls touch-ups), so editing terrain near the falls doesn't move every berry bush and hive. Keep it that way.
- The river mesh needs vertices across its width: each carries the depth under it, which drives shore foam, water colour and caustics. With only bank vertices the whole river renders as foaming shoreline.
- Both the river and the lake can sit higher than the natural ground, so `buildTerrainData()` eases the land up into banks. Without them the water mesh hangs in the air with a blocky edge. After changing heights or water levels, check that no mesh edge is above the ground.
- Don't build narrow levees; trails cross the banks. The lake trail has a shallow ford across the lower river, and the ridge trail's ford above the falls gets no extra flat shelf.

## Rendering notes
- Occluder dissolve: things between the camera and the bear, and anything within 4 m of the lens (not the ground), fade via `uOcc`. It is off on the title screen. Skinned bodies never dissolve, so what people wear is marked `solid` and must not either.
- Grass tufts are rebuilt as the camera moves (`grassUpdate`); spacing and radius scale with quality.
- Terrain vertex colour is shore, moss, canopy AO. A negative shore marks the dark valley walls.
- River vertex colour `.gb` is the flow vector; churn foam sits under the falls (`uFalls`).
- Quality rows live in `applyQuality()`. Touch devices default to Low. On dense screens (pixel ratio 1.5 or more) Low starts at 1.2x and steps down if frames run slow.
- Never divide by a value that can be zero in a shader, even in an untaken `?:` branch. People (zero fur shells) vanished on a real Android phone while desktop drew them; the divide was the likely cause.

## Testing
Headless Edge on the real GPU (`--use-angle=d3d11`), one browser at a time. `BB.look(pos, tgt)` frames a fixed camera; `BB.freeCam()` releases it. `BB.advance()` renders once at the end. `BB.selfie()` stages a selfie in front of the bear, `BB.belly(v)` sets the belly, `BB.quality(q)` switches tiers and `BB.perf(n)` times frames.

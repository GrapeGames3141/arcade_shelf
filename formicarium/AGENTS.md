# Formicarium (ant farm keeper sim)

A realistic glass ant farm you keep. Pick one species per farm (harvester, leafcutter, honeypot or carpenter ants; the owner's rule is no mixing), feed it, mist it, switch the red lamp on, and watch the colony dig its own nest. Every behaviour caught on screen while zoomed in goes into a journal.

`formicarium.html` is generated from `parts/*` by `build.py`. Edit the parts, never the HTML. `python build.py` prints the size.

## File map

| Part | What it holds |
| --- | --- |
| `parts/shell.html`, `parts/style.css` | Markup (HUD, panels, start screen, menu) and styles. `build.py` swaps in `/*@CSS*/` and `/*@JS*/`. |
| `00-util.js` | Math, seeded RNG (`RNG`, `rnd`, `rr`), value noise, `store` (localStorage behind try/catch), base64, RLE. |
| `05-species.js` | `SPECIES` (sizes, colours, castes, foods, forage hours, start colony), `FOODS`, `JOURNAL` entries. |
| `10-world.js` | The farm grid: 300 x 200 mm at 0.5 mm cells (`mat`, `tint`, `wet`, `aux`), world generation per substrate, `setCell`, falling spoil, ground level (`groundRaw`, `groundEff`), chamfer distance fields (`distA`, `distS`), `sdf`, `depthAt`, moisture. |
| `15-nest.js` | Nest plans per species (`EL` elements: shafts, tunnels, chambers in dig order), the dig frontier, starter nest, `connectEl` for elements that do not touch open space, chamber floors and ceilings. |
| `20-nav.js` | 1 mm walkable grid (`navPass`), Dial flow fields (`FIELDS`, keys `surf`, `dig`, `el:<id>`, `pt:x,y,r`), `fieldDir`. |
| `30-items.js` | Items (brood, seeds, leaf bits, crumbs, refuse, the dead, food, droplets), resting and stacking on floors, food placement. |
| `40-ants.js` | Ants: walking on surfaces, task choice, every task's state machine, carrying, meeting, `surfacePose` for rendering. |
| `50-colony.js` | `C` colony state, game clock, laying, brood development, ageing and death, needs, plan growth, `newFarm`, `simStep`. |
| `60-gl.js` | WebGL2 helpers and small matrix maths. |
| `62-shaders.js` | All GLSL: background (desk and room), substrate ray march, mesh shader (ants skinned in the vertex shader, items, frame, food), contact blobs, glass, depth of field, bloom, composite. |
| `64-meshes.js` | Procedural geometry: ants per species and caste (lofts and tubes with bone ids), brood and item meshes, food meshes. |
| `70-render.js` | Render state `R`, quality tiers `QUALITY`, camera `CAM`, simulation-to-texture uploads, instance building, the frame. |
| `80-ui.js` | HUD, tools (feed tray, mist, light), colony / journal / help panels, journal detection, pointer and keyboard input, start screen. |
| `90-main.js` | Boot, the loop, save and load, test API `window.FC`. |

## How it works

- **Space.** Millimetres. x right, y up, the inside of the front glass is z = 0, the back glass z = -12 (`TH`). The substrate grid is the slab seen from the front.
- **Tunnels are channels.** Where the grid is air below the ground, the visible surface is a channel cut into the slab: depth 0 at the edge, rounding to `DMAX` (6 mm) over `RW` (2.3 mm). Above the ground the slab is open glass to glass. `depthAt(x, y)` (CPU) and the GLSL `depthAt` are the same formula; the GPU gets a 5x5 binomial blur of the distance fields (`blurDist`) so dug walls are round, not stepped.
- **Ants walk on that surface.** `locomote` follows a flow field or a goal point, hugs walls (floors, walls, ceilings) when the way ahead runs along them and walks on the back of the channel otherwise. `surfacePose` turns (x, y, heading) into a 3D position and frame on the channel surface; near walls that is a side view, in the middle of a chamber a top view. Bodies are kept behind the front glass.
- **Digging.** Each species has a nest plan (`planHarvester`, `planLeafcutter`, `planHoneypot`, `planCarpenter`). Elements open in order; the next one opens when the last is 60 % dug and the colony wants room (`growPlan`). Diggers bite up to 8 cells (5 in wood) off the frontier, carry the pellet up and drop it on the surface 10 to 78 mm from the entrance (most within about 40), away from the midden. Spoil falls and slumps (dry 45 degrees, damp about 2:1). Spoil never pours back down a dug tunnel: it rolls off to the side (`fallStep`). Loose cells lying in a dug tunnel are cleared again.
- **Navigation.** `navPass` allows tunnels and a 2.6 mm band above the sand surface (so foragers walk on the sand, not through the air). Short trips with line of sight steer straight (`seek`), longer ones share coarse `pt:` fields (3 mm grid). Fields refresh a few per step, most recently used first, and expire after 40 s unused.
- **Colony.** A game day is 3 minutes at 1x (`MIN_PER_SEC` 8). Workers burn sugar; the queen and larvae need protein (leafcutters: the fungus garden). Brood: egg 1.0, larva 2.2 (fed), pupa 1.4 game days. Honeypot and carpenter larvae spin cocoons; nurses help the new worker out. Workers live 55-95 game days plus a small daily risk, so undertakers have work. Honeypot repletes form from young workers when sugar is plentiful and hang from replete-chamber ceilings.
- **Rendering.** HDR (RGBA16F when float colour buffers exist; otherwise RGBA8 with `uOutK` 0.25 scaling), MSAA, then glass (reflections, smudges, misting droplets that refract), depth of field (autofocus at the screen centre; aperture grows with magnification), bloom, ACES. Ant legs and antennae are widened to at least about half a pixel so they do not shimmer.

## Quality tiers (menu button, stored per device)

LOW (0.62 render scale, no MSAA, 14 march steps, no DOF or bloom, colony capped at 260), MEDIUM (default on phones and small screens), HIGH (default elsewhere: render held under 2.6 MP with dynamic scale when frames run long), MAX (device pixels up to 3x, 40 march steps, 32 DOF taps, finest ant LOD, nothing traded away). `MAXANTS` comes from the tier, so LOW also caps the colony.

## Test recipe (headless)

- `python test/shot.py basic [species|all] [seed]`: overview, nest, macro and surface shots per species after 150 s with food and misting.
- `python test/shot.py soak [species|all]`: 16 simulated minutes with feeding, prints state each 2 minutes.
- `python test/shot.py mobile [species]`, `python test/shot.py menu`.
- `node test/simctx.js script.js args` runs a script inside the simulation scope (parts 00-59) in Node, no browser: fast for balance and logic checks.
- Page flags (tests only): `?test&species=<id>&seed=<n>&q=low|medium|high|max`. In test mode nothing runs on its own; use `FC.step(seconds)` and `FC.render(n)`.
- `window.FC`: `start(sp, seed)`, `step(sec)`, `render(n)`, `cam({tx, ty, d, yaw, pitch})`, `state()`, `feed(kind, x)`, `mist(x)`, `light('lamp'|'red')`, `quality(q)`, `speed(s)`, `ants()`, `chambers()`, `follow(id)`, `save()`, `load()`, `ui(bool)`, `panel(name)`, `journal()`, `model({caste, act, curl, move, phase, d, yaw, pitch})` (one posed ant for model checks; act 8 pupa, 9 dead).
- Playwright uses `/usr/bin/google-chrome` with `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist`. SwiftShader is slow: a 1280x800 HIGH frame takes about a second.

## Gotchas

- The walnut frame's lid hides the farm from steep top views; the model viewer works from the front.
- Plan elements must open in order. Opening one that does not touch the dug nest makes `connectEl` plan a connecting tunnel; opening several at once makes parallel tunnels.
- The fungus garden is solid (`M_FUNGUS`), grows only in the lower part of a chamber and never within 3 mm of another element's cells, so doorways stay open.
- Items stack on chamber floors but never above the local headroom (`settleOn`).
- Food meshes are drawn one by one with a model matrix; leaves and petals lean toward the glass; leaf bites are discarded in the shader from up to 24 cut circles in leaf-local x/z.
- Save: about 50-60 KB. Materials are RLE; tints are stored only for colony-made cells (spoil, frass, refuse, fungus); everything else regrows from the seed. Moisture is saved at quarter resolution. Tasks restart on load (except the queen and repletes).

# Hooked

A shoreline fishing game in one self-contained HTML file: [hooked.html](hooked.html). Normal play is an eye-level WebGL2 lake. If WebGL2 is unavailable (or with `?gl=0`), the original top-down 2D canvas view takes over with the same game. No libraries, images or network requests.

## Play loop

Choose a water and a spot on the bank → hold to wind up and release to cast → watch the bobber (nibbles twitch it; a bite plunges it) → strike inside the hook window → hold to reel and release to ease while keeping the tension needle in the green → land the fish or lose it to a snap, slack line or spat hook → catch card → journal records and water unlocks.

- **Mouse / touch:** hold on the water to charge and aim, release to cast. Tap or click to strike. Hold to reel, lift to ease, and drag sideways against a run. In the 3D view, tap the left or right of the bottom edge to walk (the 2D view keeps tap-the-bank). The top bar has Waters, Journal and Pause. Reel in sits bottom right while the line is out.
- **Keyboard:** `Space` charges, casts, strikes and reels. `←` `→` aim and steer. `A` `D` walk. `R` reels in. `M` opens Waters, `J` the Journal, `P` or `Esc` pauses. `Enter` closes the catch card.
- The game pauses when the tab loses focus. Progress (catches, best lengths, unlocked waters, settings) saves to `localStorage` key `hooked.save.v1`. Pause → *Reset all progress* clears it.

## Adapted from the Hooked Godot project

Source: `E:\AI Projects\games\haptic fish` (`project.godot` name **Hooked**). Nothing there was modified.

- **Fish catalog:** all 24 species from `src/domain/fish_definition.gd` `all_planned()`, with their rarity weights, size ranges, fight strength, bite-delay character, haptic pulse phrases, run/lull cadence, run pressure, strain, recovery, pull efficiency and near/mid/far habitat weights, copied value for value.
- **Waters:** the eight locations in `src/domain/location_definition.gd`, with their regions and water types. The habitat band names come from `habitat_name()` and the location hint strings (*Reed Edge / Open Pocket / Outer Cover*, *Root Edge / Clear Flat / Tidal Cut* and so on). Waters unlock in the source order (`docs/waters-v40.md`). The browser pacing asks for two different species per earlier water rather than every earlier species.
- **Encounters:** `select_weighted()` rarity × habitat-band selection made at the moment the line lands (8–40 m cast distance, bands at 18 m and 30 m), the per-cast bite roll, and the length roll `pow(roll, 1.85)` with its small far-water bonus.
- **Fight:** `FishingSession._tick_fight()` is ported closely: opening run, working runs and lulls with head-shakes, an optional last surge, the landing stage, held-rod strain, fish pressure, rod pressure, relief, red and slack dwell timers, startup grace, the centre reward and the pull-window efficiency. Browser-only additions: a ~100 ms load ramp, steering against a run (less pressure, slightly more gain), a 6 s minimum landing time, and a 1.25 efficiency scale.
- **Dynamic tension (`docs/dynamic-tension-v41.md`):** `FightChallenge.profile()`, `dynamic_profile()`, the 2.4 s smoothstep blend after grace, and the `MIN_GREEN_WIDTH` / `MIN_WARNING_BUFFER` floors. The meter draws the live red, orange and green bounds and the live-centre tick, with the steady hint **HOLD THE GREEN**. Relaxed, Standard and Expert are the source profiles.
- **Eyes-up feedback (GDD):** a two-pulse bite cue, a short hook confirmation, each species' own pulse phrase at the start of a run, the universal warning cadence in orange and the faster urgent cadence in red, a three-part catch lift and a single low escape cue. These play through `navigator.vibrate` where available, with matching synthesized audio, line colour, rod bend and screen shake.
- **Escape messages** follow the source wording ("spit the hook", "line snapped", "went slack").

Browser additions: procedurally generated shorelines with structure (logs, weed beds, rocks, bars, roots, dock, weed lines) that shortens waits and favours bigger fish; visible code-drawn fish that wander their home bands and swim to the bait; nibbles you have to read, with an early-strike spook; time of day and weather that shift which species feed (shown in the top bar); leaping tarpon, mahi and sailfish; side-view catch cards and a journal drawn from the same fish shape tables.

Visual techniques were informed by the lobby's code-only water work (`experiments/procedural-demo`: shoreline-following foam and a signed shore field; `aquarium` and `saltaquarium`: readable 2D fish motion). Hooked re-implements these in plain Canvas 2D; no code was copied.

## Test hooks

- `?test` exposes `window.HOOKED` (`manual`, `step`, `cast`, `strike`, `setInput`, `autoFight`, `water`, `seed` and more) for deterministic stepping.
- `?shot=cast|fight|reveal|journal|waters&water=<id>&fish=<id>[&leap]` poses a frame with the HUD hidden. These are used for the lobby card and review stills. Add `&hud&bigcatch` to `reveal` to show the catch picture full-width.

## Realistic 3D view (normal play)

The angler stands on a small plank platform at the water's edge, about 1.6 m above the water, looking out toward a real horizon:

- **Shore and lake:** a heightfield whose near shore follows the game's `shoreOff(x)` and whose side banks curve forward. There is a far shore at 200–300 m with hills behind it, and a lake bed that shelves from the shallows into deep water, with weed and the game's structure (rocks, logs, bars) raised on the bed. Photographic-style tree billboards per water (see *Scenery* below), meadow grass, pebbles and boulders on the near bank, and water lilies on the ponds and bayou.
- **Water:** a full-screen composite. Each pixel's view ray hits the water plane, and the scene behind it is refracted and absorbed according to the real water thickness from the depth buffer, so the shallows show the bed and deep water darkens. That is Fresnel-mixed with a planar reflection of the sky, shore and trees (a half-resolution mirrored pass). On top come sun or moon glitter, wind waves and capillary ripples with drifting gusts, river current, ocean chop, drizzle rings, ripple rings from nibbles, splashes and fights, and shore foam.
- **Sky:** time of day and weather pick one of four sky panoramas (summer cumulus, golden hour, overcast, starry night) and drive the sun and moon direction and colour, haze (matched to the panorama's horizon) and exposure. A procedural sky remains as the fallback.
- **Tackle:** a 3D rod (cork grip, blank, seven guides, spinning reel with spool and handle) that rises while charging, snaps forward on the cast and bends toward the line under tension. The line is projected from the rod tip, lying on the water when slack and straightening under tension. The bobber is 3D, floats, twitches on nibbles and plunges on a bite.
- **Fish:** volumetric meshes for 17 body plans, built with saltaquarium's genFish method (body rings, forked/lunate/round tails, dorsal, adipose, anal, pectoral and pelvic fins, domed eyes, catfish barbels, gar and sailfish bills). They are shaded with countershading, species patterns, overlapping scales, gill lines and translucent rayed fins, and animated with the source swim deformation. In play, each species swims and leaps as an inflated cut-out of its painting (two sheets shaped by the silhouette height map, with the same swim deformation); the meshes remain as the fallback.
- **Fallback:** if WebGL2 or a shader fails, the game falls back to the 2D renderer with no loss of play.

### Reused local source

- `saltaquarium/parts/01-core.js`: the `V` and `M4` math (perspective, lookAt, inverse, trs, basis), the `MB` mesh builder, `tube`, and the program/uniform/texture/mesh/instancing helpers.
- `saltaquarium/parts/16-genfish.js`: `genFish` body-ring, fin-grid and eye-dome construction, adapted to new freshwater and sea parameter sets.
- `saltaquarium/parts/06-shfish.js`: the swim deformation (`VS_FISH`) and the scale-rim, operculum, eye and rayed-fin shading ideas in `FS_FISH`.
- `experiments/procedural-demo/procedural-demo.html`: the `acesFit` tone map, the `fb`/`field` noise, the finite-altitude cloud-deck coordinates, and the approach of attenuating by the real water path and then applying surface Fresnel.
- `aquarium/aquarium.html` (via saltaquarium, which was built from it): the same instancing and fish-mesh lineage.

### Test hooks for the 3D view

`?shot=lineout|cast|fight|reveal|journal&water=<id>&fish=<id>[&leap][&hud][&nohud]` poses a frame. `hud` keeps the DOM HUD, and `nohud` also hides the canvas meters. `?gl=0` forces the 2D view. `window.HOOKED.gl` reports which renderer is active.

### Visual review pass (art-review.md)

- **Trees:** grown branching trees replace the cone and blob shapes. They follow `procedural-demo`'s habit model (`HAB`/`growShoot`: bole height, golden-angle lateral tiers, branch angle, plagiotropy, upturn, wander, droop, crown envelope, leafy sprays at shoot ends). Kinds are broadleaf, oak, willow, mangrove, pine and cypress, with three seeded variants of each, alpha-cut leaf-spray cards from a code-painted leaf atlas, mip-safe alpha testing, crown occlusion, backlit translucency and wind sway. Shoreline understory clothes the far and side banks.
- **Near shore and terrain:** the angler now stands on the grassy bank, 2.6 m back, with grass and sedge cards and smoothed, mossy waterline rocks. A winding fix makes the terrain normals point up, so banks are sun-lit instead of a dark wall. Grass gets slope dirt and blade detail.
- **Light:** a smaller sun disc and glow, haze leaning toward the zenith colour, and reflections blurred with distance and wind.
- **Tackle:** the rod is held in camera space, with the cork grip, spinning reel (spool, wound line, bail, handle) and guides readable at the lower right. In portrait fights it stays near the centre, and the tension meter moves to the left edge.
- **Line:** thin monofilament from the live rod tip, tied to the fish's mouth (`fishMouth()`). It is straight whenever tension is in the steady or higher bands, bellies only in the simulation's slack bands, lies on the water at rest, and is drawn fainter where it is under water.

### Catch close-up (third pass)

- **Painted species from the source project:** the 24 fish in the Godot project's atlases (`art/ui_v1/runtime_source/*-fish-atlas-*.png`, read only) are cut out, given a height map from a smoothed distance transform of each silhouette (thick body, thin fins), and embedded as WebP by `E:\html games\work\hooked-bramble-20261206\realism-qa\support\build_hooked_fish.py`.
- **The catch scene:** the landed fish lies wet on weathered dock planks beside a yellow measuring tape whose zero sits at its nose and whose centimetre ticks match the catch length. The cut-out is displaced by its height map and relit by the scene's sun, with a sharp wet highlight, a broad sheen, droplets, and a soft shadow, contact darkening and a wet patch on the boards taken from its own alpha.
- **Elsewhere:** the journal and the 2D fallback card use the same paintings. The procedural meshes still swim and leap in the lake, now with a real eye (pupil, gold iris, limbal ring), a mouth line sized per species, fin membranes with rays, glinting scales and a wet sheen. If a painting is unavailable, the catch scene falls back to the mesh on the same board.

### Textures (third pass, round two)

Photographic tileable textures painted by the Codex ImageGen worker (jobs `ga-310`/`ga-311`, `F:\game assets\packs\materials-nature\_src\hooked`, `...\props\_src\hooked`) plus the library's brushed steel are embedded as WebP by `realism-qa\support\build_hooked_tex.py`. They cover:

- **Ground:** lawn, sampled at two scales against tiling and tinted to each water.
- **Rocks:** lichen granite, projected from three directions on the shore rocks.
- **Near grass:** a keyed meadow-grass clump on the grass cards.
- **Rod:** a cork rear grip and fore-grip around a black reel seat, a graphite blank with red thread wraps at each guide and a hook keeper.
- **Reel:** gunmetal with machined rings, a gold lip, a rotor and a drag knob.
- **Bobber:** worn enamel.

Without textures the game falls back to the earlier procedural materials. `?shot=...&time=dawn|midday|dusk|night[&weather=...]` pins the lighting for review stills.

### Scenery (December 2026 realism pass)

Packed into `const HK_SCENE` by `E:\html games\work\hooked-realism-20261209\qa\build_hooked_scene.py`. It uses a Codex ImageGen photograph where one exists in `F:\game assets` and otherwise the local bakes, so photographs can be dropped in later without code changes. The shipped version uses the bakes:

- **Trees:** pine, spruce, oak, maple, willow, bald cypress with moss, red mangrove and shrub, each built from tens of thousands of individually lit leaves (`qa\gen_trees.py`), in one 2048x1024 atlas. In the game each tree is one camera-facing quad, so a forest of several thousand costs less than the previous branch meshes. Thickets line every shore; cypress and mangrove also stand in the shallows.
- **Skies:** volumetric clouds raymarched offline (`qa\gen_sky.html`). The photo is converted back through the ACES curve so it survives the final tone map, and the water mirrors it.
- **Ground:** far and steep slopes take a forest-canopy texture projected from three sides; the waterline is broken up with noise and a soft wet edge.
- **Water lilies:** pads and the odd flower lie on the surface near structure and the bank.
- **Splashes:** a burst of streaked droplets, white water and a ring when a fish jumps and when it lands; a small one when the bobber lands.

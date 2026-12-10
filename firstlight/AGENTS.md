# First Light

A painterly Gaussian-splat hunting game played from a fixed seat. Three areas: a ladder stand over an oak clearing (Hardwood Ridge), a box blind above a snowed-in meadow (Frostline Ridge), and a duck blind on a marsh (Mallard Slough). Read the root `SPLAT-GUIDE.md` first; its "Painterly look and animals" section covers the techniques used here.

## Map of `firstlight.html`

Sections are marked by `/* ===` banners, in this order:

1. **Core and splat builder**: math, mat4 helpers, `SB`, `surf`, `line`, `cyl`, `ell`, `box`, `blade`. The splat record and the tier and flag conventions are documented at the top of the script.
2. **WebGL2**: splat, depth, sky, ground, water and post shaders, render targets (`targets3d`), sun shadow maps (`shadowMaps`, `sunMatrix`). `SKY_GLSL` holds `skyCol()` (clouds and far ridges), shared by the sky pass and the water. The ground shader takes per-area brush tints (`uWash`, `uTintA`, `uTintB`). Dynamic buffer helpers `dput` and `dtpl`.
3. **Areas**: `AREAS` (each has `game: 'ground' | 'fowl'`, optional `env` palette, `paint` tints and `snow`), the height functions (`H_STAND`, `H_SNOW`, `H_BLIND`; the live one is `H`), `buildGround`, `tree`, `bush`, `rock`, `fallenLog`, `undergrowth`, `farTimber`, `hangStand` (the ladder stand), `buildStand`, `buildSnow` (includes the box blind), `buildBlind` and the ground colour functions. `trunks` collects tree trunks for shot blocking.
4. **Wildlife models**: `SPECIES`, hit `ZONES`, `PLAN` (per-species body plans: top line, belly line, width, head shape, ears, coat, head, neck and leg colours), `quadTpl`, `turkeyTpl` (tom and hen), `BIRD_COL`, `birdTpl`, `WEAPONS` and `weaponTpl` (gun-space view models with a supporting hand).
5. **Game state**: `G`, `ENV0`, `MOOD` (per-area haze, mist, light shafts, shadow box) and `setEnv(day)` for the dawn-to-morning light, synthesised sound, particles.
6. **Ground game**: `FOREST_MIX`, `SNOW_MIX`, `spawnBeast`, `beastUpdate` (walk, feed, alert, flee, woundrun, down), `beastPose` (neck, head turn, tail, hit spheres), `beastDraw` (contact shadow, two-segment legs, gaits).
7. **Waterfowl**: `spawnFlock`, `landPath`, `takeoff`, `flare`, `flockUpdate`, `birdParts`, `birdDraw`.
8. **Shooting**: `shoot`, `makeNoise`, `useCall`, `projUpdate` (hit spheres, terrain, water, trunks), `award`.
9. **Hunt flow, render (`buildDynamic` for weapon pose, snow, leaves and particles; `render` for the passes), menu (live preview behind the card), input and the `window.FL` test API.**

## Animals

- Forest: whitetail buck and doe, wild turkey (tom and hen), wild boar, coyote, cottontail, black bear.
- Snow: bull elk, bull moose, gray wolf (packs of one to three), red fox, snowshoe hare, plus the odd whitetail.
- Marsh: mallard drake and hen, green-winged teal, Canada goose, great blue heron (protected).
- Proportions and markings were checked against photos, and the dark animals against wildlife paintings. To add a quadruped: add a `SPECIES` row, point it at a `PLAN` (or derive one with `Object.assign({}, PLAN.x, {...})`), and add it to an area mix.

## Rendering

Frame order: sun shadow maps, water mirror (marsh), main pass into a 4x MSAA float target with alpha-to-coverage, resolve, half-size volumetric light and mist, bloom, composite and grade.

- Colours are display-referred, so the artist palette shows as written. Only the sun, water glints, snow sparkle and muzzle flash go above 1 and bloom.
- Two sun directions. `env.sun` is the visible low sun (sky, glints, shafts); `env.key` is higher and lights and shadows the scene, so dawn is not all shadow.
- The scenery shadow map is redrawn only when the key light moves more than 0.4 degrees or the area changes. Animals have their own map, drawn every frame (rich, ground game).
- Splats take shadow per daub in the vertex shader. Read the depth map there as a plain `sampler2D` (NEAREST, no compare) and compare with `step()`: `sampler2DShadow` in a vertex shader failed to compile on Windows (D3D11) and lost the context.
- Dynamic buffer runs: animals (cast shadows), solid bits, soft bits (contact shadows, snow, smoke, dust), then the weapon in its own buffer. Soft bits are alpha blended with depth writes off, because alpha-to-coverage has only a few alpha steps and made smoke look like stacked blobs.
- Splat flags: 1 polished metal and 4 oiled wood (shine on the held weapon only), 2 translucent, 8 sway, 16 grass blade, 32 living thing (warm rim).
- Weapon daubs are squarer and have no ragged edge. Build weapon parts from `cyl`, `box` and `ell`; a short fat `line` reads as a string of beads.
- On walls, keep `jit` low or plank seams break into dark blotches.
- Daubs on a flat face share one depth and flicker as the view sways. `SPLAT_VS` nudges each instance's depth by a fixed few steps; keep that line.
- Shader value noise hashes the lattice with integers (`lh`). A float hash drew hard-edged blocks in the sky on a phone.
- Tall phones see about 112 degrees up and down (`baseFov` holds the width). Check portrait: sleeves must run off screen and the blind needs walls and a floor below the sill. `shoot` it at 412x806.
- Graphics button (menu and pause): `rich` or `simple`, saved in `localStorage['firstlight-gfx']`. Phones (`LOW`) start on `simple`, which drops volumetrics, reflections and moving shadows and uses smaller shadow maps. Render resolution also drops if frames stay slow.
- Measured on a GTX 1070, forcing each frame to finish: rich about 7-9 ms at 1600x900 and 10-13 ms at 2560x1440.

## Design rules

- The hunter never moves. Variety comes from the spot, the weapon and what walks or flies in.
- Non-graphic: an animal that is hit drops or runs off, then fades. No blood.
- A gunshot clears the clearing and delays the next arrivals; the bow does not. Calling helps once and spooks game when overused (twice inside 16 s). Each ground area lists which species its call draws (`AREAS[..].calls`).
- Shot placement matters: heart-lung, head and neck drop the animal and score more; a weak hit loses the animal and costs points. The great blue heron is protected and costs 150.
- Any weapon can be taken to any spot. `AREAS[..].best` only sets the menu default.
- Settings and choices go on in-page buttons, never URL flags (the `?test` flags are for headless runs only).

## Tuning knobs

- Hunt length `HUNT_LEN` (360 s). Spawn pacing in `update` (`G.spawnT`), species mixes `FOREST_MIX`, `SNOW_MIX` and `MARSH_MIX`.
- Per species in `SPECIES`: `pts`, `tough`, speeds, body size (`L`, `Hh`, `Rr`), flock size, flight altitude `alt`, hit radius `hitR` (birds) or `hitK` (ground game).
- Per weapon in `WEAPONS`: muzzle speed `v`, `pellets`, `spread`, `dmg`, `mag`, `cycle`, `reload`, `noise`, `aimFov`. Pellet damage falls off with range in `projUpdate`. Carried and aimed poses are the `hip` and `ads` arrays in `buildDynamic`.
- Scene density: tree grid spacing and leaf count in the build functions and `tree`; `LOW` (phones) trims counts. Static splats on desktop: stand about 257k, snow about 283k, marsh about 200k. Meadow grass is kept under about 0.4 m so small game shows.

## Testing

Load `firstlight.html?test&area=stand&weapon=rifle` (areas `stand`, `snow`, `blind`; weapons `rifle`, `bow`, `pump`, `double`) headless. In test mode nothing spawns by itself and the sim only advances through `FL.step(seconds)`; set `FL.G.spawnT = 1` to turn the spawner on. Useful calls: `FL.spawn('buck', { at: [x, z], heading })` for a feeding animal, `FL.spawn('goose', { angle, land: false, pass: [x, y, z], n })`, `FL.spawn('mallard', { swimAt: [x, z] })`, `FL.aimAt(i)` then `FL.fire()`, `FL.state()`, `FL.setDay(t)`, `FL.aim(bool)`, `FL.draw(0..1)` for the bow, `FL.gfx('rich'|'simple')`, and `FL.cam(eye, at, fov, showGun)` for close-up screenshots. Animals stand on rolling ground, so build close-up cameras from the animal's own `x`, `y`, `z` in `FL.G.beasts`.

A full scripted session in each area (350 one-second steps with the spawner on, shooting whenever something is feeding or in range) should finish in `results` with no page errors.

## Not built yet

Stalking on foot, tracks and recovery, wind and scent, progression and unlocks, footprints in the snow.

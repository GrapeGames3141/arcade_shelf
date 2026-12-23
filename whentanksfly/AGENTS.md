# When Tanks Fly

Arena tank game in the spirit of Tanarus's Force Wars. Missiles do no damage; they shove. Only falling costs hull (owner's rule, 2026-12-22): walls, crates and other tanks never do. Points only (no flags) and one missile type, by the owner's choice. All names, arenas and art are original; keep Tanarus and Rezarus names out of the game.

## Files
- Edit `parts/*`, never `whentanksfly.html`. Build: `python build.py` (joins the parts in name order, inlines the fonts in `fonts/`, OFL).
- `parts/10-core.js`: rules, physics, arenas, walkable map. DOM-free; Node tests load it. `parts/15-ai.js`: bots, also DOM-free.
- `20-gl.js` helpers and mesh builder, `30-shaders.js` all GLSL, `40-bake.js` materials, skies and light probes, `50-models.js` arena themes, scenery and the tank, `60-render.js` the frame, `65-fx.js` particles, wreckage and tank posing, `70-audio.js`, `75-net.js` online, `80-ui.js` menus, HUD and input, `90-main.js` loop, camera, events.
- Test API: `window.WTF` with `?test` (no automatic loop; add `&live` to run it): `WTF.step(sec)`, `WTF.shot(frames)`, `WTF.state()`, `WTF.Main.freeze = [pos, dir]` pins the camera. Test flags: `q`, `sky`, `gi`, `gip`, `mat`, `sm`, `touch`, `seed`, `relay`.

## Rules and tuning (`T` in 10-core.js)
- 120 Hz fixed step. Six-degree tanks, ten sprung wheels each, separating-axis box contacts, 9 solver iterations.
- **Only falls hurt.** Damage uses the speed straight down onto a surface that faces up: starts at 10 m/s (about 3 m), kills at 19 (about 11 m) at normal gravity. `node test/rules.js` guards this and the rules below.
- **Placement decides a hit** (`boom`): any hit on a ramp, from any side, or that pushes a tank at a ramp up to about 7 m away, turns the shove into a launch (`rampAt`, `throwTank`). Straight up the slope is strongest, across it 88%, down it 75%. The speed is worked out from the map: a full launch carries `flight` (1.45) times `bounds`, about 160 m far and 35 m up (owner's ask: arcade, not realistic, and it has to be seen). In the open a hit slides a tank about 30 m (27 m side on). That push is for putting it somewhere (owner's intent, 2026-12-22): a tank pushed at a ramp from farther away rides up and stops on it, and the next hit launches it. Five missiles keep that from happening too often. With a wall right behind it (`braced`) it stays put.
- **Missiles never recharge** (owner's rule, 2026-12-22). Five in the rack, 0.8 s apart, 0.8 s of poor grip after a hit. Driving onto a reload pad fills the rack and turbo and repairs the hull at once; there is no protection there, and the pad works again only after the tank has left it, so nobody can sit on one and fire forever. Pads belong in dangerous places: beside a ramp foot, on a lip, or in the middle.
- Direct hit 24 m/s, splash 13 m/s falling off over 6.2 m. Top speed 19 m/s, 33 with turbo.
- Turbo in the air pushes forward and only a little upward (`airLift`), so it softens a fall or carries you to a ledge but does not cancel the drop.
- Credit goes to the last tank that hit you; the 9 s timer only runs while your tracks are on the ground.
- Righting jets after 0.85 s upside down; a hop after 0.9 s hung up on a lip.

## Arenas (`ARENAS`, `THEME`, `scenery`)
Design rule from the owner: the fun is strategy of placement and timing, so a tank must not be vulnerable everywhere. Most floor is safe to hold, with walls for cover; danger sits in readable places (ramp feet, crests, open crossings) that people have to pass. Ramps get their own surface color.
- Measure it: `node test/danger.js [arena|all] [map.json]`. Aim for 40 to 80% safe and 10 to 30% deadly (Rooftops and Storm Rig are riskier, at 32 and 35% safe), seen from 55 to 75% of the round. The first version was 1 to 8% safe on seven of eight maps.
- `node test/gaps.js` lists gaps too narrow for a tank (under 4.2 m) and spawn points that touch something.
- **Scale:** layouts are written in design units. Each arena's `k` (1.65 to 2.1) widens them and `ky` (1.3 to 1.5) raises them, so maps are 184 to 238 m wide. Wall, parapet and railing heights stay in real meters. `w.raw` takes real meters, `w.h(x, z)` gives ground height in design units, and scenery is stretched by the mesh builder (`m.S`). The network packs positions up to 327 m.
- `footings()` fills the wedge under every ramp that rises off a floor, so no tank gets stuck beneath one.
- Helpers: `guard: 'ac'` or `[[side, from, to], ...]` on a slab puts solid parapets on its edges; `w.wall` a free-standing blast wall; `w.ridge` a hump to drive over; `w.terrain({...}, (x, z) => height)` sculpted ground (0.5 unit grid, `wedge` gives one quarter of the map); `w.gmat` the wall material.
- Built with `sym(4, fn)`, so four teams are always fair. Skyhook, Crucible (lava hall), Low Orbit (gravity 7.2, magnetic tracks until shoved), Rooftops (launch pads: `w.jump`), Cold Shelf (`grip` 0.46), Storm Rig (`gust` every 13 s, from the match clock), Red Mesa, Scrapline (`belt` moves the floor), and four ramp maps on sculpted ground: Proving Ground (sunken pit, ridge at every gate), Quarry (streets of stone below a haul road), Earthworks (trenches and berms), Crater (gravity 9).
- A new arena needs an `ARENAS` entry, a `THEME` entry, a sky in `SKYFN` and optional `scenery`; the menu and the Next arena button pick it up. Sculpted ground also needs `THEME.land` (`style` 1 painted concrete, 2 stone, 3 grass, 4 moon). The last three material slots are baked per arena (`Bake.soil`).

## Bots
Walkable map is a 3 m grid over every surface, kept between matches. `rateSpot` works out how dangerous each spot is the first time it matters. Bots hold safe spots with a view, save missiles for shots that throw or set up a throw, get bolder the longer they wait (`bold`), and drive to a pad when the rack is empty or low and nobody is in sight. Measured 2026-12-22 (version 5), six tanks: aces beat rookies 12 of 12, 4 to 12 kills and 3 to 10 launches a minute, racks empty 10 to 28% of the time, bots falling on their own 0 to 10%.

## Renderer
Shadow cascades, G-buffer with velocity, decals, ambient occlusion, deferred light, screen-space reflections over a baked sky, volumetric light, glass, particles and weather, shockwave buffer, temporal anti-aliasing, motion blur, bloom, grade. Bounce light is a 3D grid of probes ray traced against the arena's boxes and sculpted ground (`tLand`) over the first seconds of a match. Quality Low to Max is a button in Settings; Max never lowers the render scale.
- `sampler2DArrayShadow` has no `textureLod` in GLSL ES 3.00. Use `textureGrad` with zero gradients, which also avoids gradient errors in loops on Direct3D.
- A property that may be 0 must not be read with `||` (a rotation cosine of 0 once became 1 and moved half an arena).
- Nav links need a kerb check, or bots grind against the side of a ramp.

## Online
Host runs the match and sends 20 snapshots a second (under 3 KB for ten tanks); guests simulate everything and are corrected. Guests take over bots' tanks. If the host leaves, the first remaining player takes over after about 3 s.
- Outside claude.ai it uses the Arcade Shelf relay with `game=whentanksfly`. The relay gives unlisted games 2 seats. For up to 8 players add `whentanksfly: 8` to `SEATS_BY_GAME` in `services/arcade-relay/src/worker.js` and run Deploy Arcade Relay, after the owner agrees and the Free plan is checked.
- Inside claude.ai it uses the page's `room` capability instead.

## Tests
- `node test/rules.js` (run it after any physics change), `node test/phys.js`, `node test/shove.js`, `node test/sim.js [arena|all] [skillA] [skillB] [matches] [size] [ffa]`.
- `node test/shot.cjs <plan.json> [w] [h] [query]` screenshots; `node test/input.cjs [quality]` keyboard, mouse, touch and every arena.
- `node test/relay.mjs <arcade-relay folder>` runs the real relay locally (needs miniflare), then `node test/online.cjs [page] [relay] [latency ms] [relay|room]`.
- Not tested: a real graphics card's frame rate, how it sounds through speakers, and play by a person.

# When Tanks Fly

Arena tank game in the spirit of Tanarus's Force Wars. Missiles do no damage; they shove. Only falling costs hull (owner's rule, 2026-12-22): walls, crates and other tanks never do. Points only (no flags) and one missile type, by the owner's choice. All names, arenas and art are original; keep Tanarus and Rezarus names out of the game.

## Files
- Edit `parts/*`, never `whentanksfly.html`. Build: `python build.py` (joins the parts in name order, inlines the fonts in `fonts/`, OFL).
- `parts/10-core.js`: rules, physics, arenas, walkable map. DOM-free; Node tests load it. `parts/15-ai.js`: bots, also DOM-free.
- `20-gl.js` helpers and mesh builder, `30-shaders.js` all GLSL, `40-bake.js` materials, skies and light probes, `50-models.js` arena themes, scenery and the tank, `60-render.js` the frame, `65-fx.js` particles, wreckage and tank posing, `70-audio.js`, `75-net.js` online, `80-ui.js` menus, HUD and input, `90-main.js` loop, camera, events.
- Test API: `window.WTF` with `?test` (no automatic loop; add `&live` to run it): `WTF.step(sec)`, `WTF.shot(frames)`, `WTF.state()`, `WTF.Main.freeze = [pos, dir]` pins the camera. Test flags: `q`, `sky`, `gi`, `gip`, `mat`, `sm`, `touch`, `seed`, `relay`.

## Rules and tuning (`T` in 10-core.js)
- 120 Hz fixed step. Six-degree tanks, ten sprung wheels each, separating-axis box contacts, 9 solver iterations.
- **Only falls hurt.** Damage uses the speed straight down onto a surface that faces up: starts at 9 m/s (a 2.5 m drop), kills at 15.5 (7.5 m) at normal gravity. `node test/rules.js` guards this and the rules below.
- **Placement decides a hit** (`boom`): against a ramp (`rampAhead`, full strength when the ramp starts within about 3.5 m of the tank's middle) the shove becomes a launch along the slope. How good the hit is sets the speed: touching the ramp and hit straight up it (`best`) gives 44 m/s, which is 113 m far and 24 m up, the width of a map (owner's ask: arcade, not realistic); a gap or a crooked hit fades that toward 31 m/s and 60 m; a tank that slides into a ramp is thrown too (`slideKick`). In the open it slides about 13 m. With a wall right behind it (`braced`) it stays put. Parked on a pad it is clamped (`clamp`) for up to 4 s, until it drives or fires.
- **Timing:** three missiles, 3 s to reload each, 0.8 s apart, 0.8 s of poor grip after a hit. Direct hit 14.4 m/s, splash 9.2 m/s falling off over 6.2 m.
- Turbo in the air pushes forward and only a little upward (`airLift`), so it softens a fall or carries you to a ledge but does not cancel the drop.
- Credit goes to the last tank that hit you; the 7.5 s timer only runs while your tracks are on the ground.
- Righting jets after 0.85 s upside down; a hop after 0.9 s hung up on a lip.

## Arenas (`ARENAS`, `THEME`, `scenery`)
Design rule from the owner: the fun is strategy of placement and timing, so a tank must not be vulnerable everywhere. Most floor is safe to hold, with walls for cover; danger sits in readable places (ramp feet, crests, open crossings) that people have to pass. Ramps get their own surface color.
- Measure it: `node test/danger.js [arena|all] [map.json]`. Aim for 40 to 75% safe and 7 to 25% deadly, seen from 55 to 75% of the round. The first version was 1 to 8% safe on seven of eight maps.
- `node test/gaps.js` lists gaps too narrow for a tank (under 4.2 m) and spawn points that touch something.
- Helpers: `guard: 'ac'` or `[[side, from, to], ...]` on a slab puts solid parapets on its edges; `w.wall` a free-standing blast wall; `w.ridge` a hump to drive over; `w.terrain({...}, (x, z) => height)` sculpted ground (0.5 m grid, `wedge` gives one quarter of the map); `w.gmat` the wall material.
- Built with `sym(4, fn)`, so four teams are always fair. Skyhook, Crucible (lava hall), Low Orbit (gravity 7.2, magnetic tracks until shoved), Rooftops (launch pads: `w.jump`), Cold Shelf (`grip` 0.46), Storm Rig (`gust` every 13 s, from the match clock), Red Mesa, Scrapline (`belt` moves the floor), and four ramp maps on sculpted ground: Proving Ground (sunken pit, ridge at every gate), Quarry (streets of stone below a haul road), Earthworks (trenches and berms), Crater (gravity 9).
- A new arena needs an `ARENAS` entry, a `THEME` entry, a sky in `SKYFN` and optional `scenery`; the menu and the Next arena button pick it up. Sculpted ground also needs `THEME.land` (`style` 1 painted concrete, 2 stone, 3 grass, 4 moon). The last three material slots are baked per arena (`Bake.soil`).

## Bots
Walkable map is a 2 m grid over every surface, kept between matches. `rateSpot` works out how dangerous each spot is the first time it matters. Bots hold safe spots with a view, save missiles for shots that throw or set up a throw, hide when the rack is empty, and get bolder the longer they wait (`bold`). Measured 2026-12-22 after the rework: rookies lose to aces in 12 of 12 (one match per arena); aces lead veterans on most maps; 3 to 11 kills a minute for six tanks; bots falling on their own 0 to 11%.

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

# Dust Devil

An attack-helicopter shooter in the spirit of early-90s polygon rail shooters, built from the desert-helicopter entry in the root `brainstorming.md`. The helicopter follows a fixed rail between fights and stops at every authored target area ("battle zone"), where the player can fly forward, back, sideways and up for as long as they like. Every mission runs from an ingress pad, through a mission goal, to an egress pad. The game is self-contained flat-shaded WebGL2 with no dependencies and no build step.

**Pacing rule (owner feedback, 2026-12-22):** the first build flew at 44 m/s non-stop and "generally felt too rushed on the rails", with no time to destroy anything. Keep the player in charge of the tempo: nothing worth shooting should be placed where the helicopter only flies past it, and primary targets must never be lost because the rail moved on.

## Map of `dustdevil.html`

Sections are marked with `/* ===` banners, in this order:

1. **Core**: vector and `M4` matrix helpers, seeded RNG (`RNG` for gameplay, `MR` for mesh jitter), value noise (`fbm`).
2. **WebGL**: the mesh shader (flat lighting, hemisphere ambient, distance fog), sky, point particles, and ribbons for tracers and blob shadows. `MB` is the mesh builder (`box`, `tz` tapered block, `cyl`, `rock`).
3. **Meshes**: the player helicopter (`HS` scale), enemy gunship, tank, trucks, AA, SAM, radar, depot, hangar, compound, watchtower, fuel drums, ammo dump, command bunker and resupply ring (parked gunships reuse the gunship mesh).
4. **Rail & terrain**: `buildRail` (Catmull-Rom curve resampled every 4 m), `railPos(s)`, `railY(s)` (smoothed ground maximum plus `clear`), a terrain heightfield from each level's `height(x,z,d,s,lat)`, `groundY` (matches the triangle split exactly), and static scenery (pads, rocks, poles, tunnel, roads).
5. **Entities**: `KINDS` table. Each kind has `parts` (local boxes with hp and `gunMul` armor), `update`, `draw`, and `onPart` for part-death effects (tracks immobilize, turret disarms, a fuel cargo hit chain-explodes, drums and ammo dumps set off their neighbours, a watchtower topples, a bridge pier collapses the span). `followRoute` drives convoys and the bridge column, which escape at the end of their route; it also sets `e.vel` (used to lead shots) and `e.prog` (rail distance of convoy vehicles).
6. **Levels**: `LEVELS[]` holds the palette, rail control points, height function, `setup(API)` placement (`API.add(kind, s, lat, opts)`, `API.route`, `API.span`), `zones` (below), `events` keyed on rail distance `s` (radio, `act`), and `objectives`.
7. **Player**: corridor flight, speed control, terrain and solid-entity collision, `orientHeli`, battle zones and weapons (gun heat, rockets, flares).
8. **Projectiles & FX**, **Mission logic** (objectives fail on `deadlineS`, `failEscape`, or `pass`, meaning a tagged target is left behind), **Sim** (includes `computeAim` and the `assist` magnet), **Camera & render**, **HUD**, **Audio** (WebAudio synth), **Screens** (menu, briefing with map, pause, debrief with medals saved under `localStorage['dustdevil.save']`).

## Battle zones

`LEVELS[].zones`, in rail order. `zoneDrive` runs the active one and returns the target speed.

- `hold`: rail distance to stop at. Put it 80 to 100 m short of the nearest target. The zone wakes `APPROACH` (120 m) before it and the helicopter eases in.
- `from` / `to`: rail span whose targets belong to the zone, or `tag` to pick them by tag.
- `back` / `fwd`: room to move behind and ahead of `hold` (110 / 70 m by default). Space flies forward at 17 m/s, Shift back at 13 m/s, no input hovers.
- `act`: tag to set moving on arrival. `gun: [count, 'ahead' | 'behind']`: gunships that belong to the zone. `say`: radio line.
- `chase: tag` with `at` and `lead`: keep pace `lead` metres behind the tail of the moving vehicles with that tag, so none of them ends up beside or behind the player. Space and Shift slide the station by up to 75 m.
- Leaving: automatic about a second after the last target is dealt with (`dealtWith`: destroyed, disarmed, or stalled), which also refills armor +12, rockets +8, flares +1. Flying out of the front skips an optional area. While a primary target is open, the front edge holds.

Outside zones the helicopter cruises. Shift slows to a hover and then backs up (140 m at most), Q latches a hover, Space boosts to about the old cruise speed.

## Mission three

There is no rescue in this game. It began as a winch rescue, then a low-hover pickup, and the owner had both removed (2026-12-22). Last Light is a strike on the Saqr airbase: a walled bowl with a command bunker, two hangars and three parked gunships (`bunker` and `parked` kinds; pads and wall come from the level's `scenery`, and `bare: [s0, s1, lat]` keeps random boulders out). Do not bring back survivors, crew pickups or hover objectives.

## Tuning knobs

- Flight: `L.speed` (23 to 24 m/s cruise), `L.corridor`, `L.clear`; boost x1.75 in `updatePlayer`; `FLY_FWD`, `FLY_BACK`, `APPROACH`.
- Player weapons: gun 11 rounds/s, 7 damage, heat +0.022 per shot; rockets 55 direct plus a 9 m, 40-damage blast; 38 rockets and 8 flares. Shots cancel the helicopter's own velocity and lead moving targets (`aimDir`), so they land on the reticle. Before this, a gun round missed an off-axis target by about 3 m and a rocket by 9 to 12 m. `assist` pulls the aim to a part within 22 px of the reticle (44 px on touch).
- Enemy pressure: `L.gate` scales the seconds between attack starts across all enemies (`mayAttack`); lower is harder (1.4, 0.6, 0.6). Every attack has a 0.7 to 1.0 s wind-up (`e.wind`) that the HUD draws as a closing red ring. Ranges are short on purpose (tank 330, AA 340, tower 280, SAM 620) so only the current area shoots. AA burst 8 x 2.4, shell 14, gunship 7 x 2.4, tower 6 x 1.6, missile 24.
- Camera: turns toward the reticle near the screen edge (up to 0.5 rad in a zone, 0.28 outside), and tightens and rises a little in a zone (`cam.fight`) so the helicopter does not cover the targets.

## Testing

Load `dustdevil.html?test&level=N&seed=S&manual`. The `?test` flag skips the menu and mutes audio; `manual` stops the real-time loop so tests drive it. `window.DD` provides `start(i)`, `step(sec)`, `warp(s)` (skips events and zones before `s`, including `act` triggers), `god()`, `aimAt([x,y,z])`, `kill(tag)`, `draw()` (renders one frame and returns its time in ms), `state()` (includes `zone`, `cleared`, `spd` and `src`, damage taken by projectile kind), plus `keys`, `mouse`, `G` and `P`. Hold inputs by setting `DD.keys.KeyK = true` and so on.

A test loop that aims with the mouse must call `updateCamera(1/60)` before each `sim(1/60)`, because the camera turns with `MS.x`; a cursor left at 0,0 keeps the view jammed to the left.

Balance reference (2026-12-22, 10 runs each, a bot with 0.5 to 1.6 s reaction time that aims through the real cursor):

| Mission | Time | Targets destroyed | Damage taken, weaving | Damage taken, never moving |
| --- | --- | --- | --- | --- |
| Dry Wadi | 238 to 270 s | 94 to 96% | 20 to 33 | 88 to 135 |
| Glass Canyon | 250 to 277 s | 84 to 86% | 35 to 42 | 76 to 126 |
| Last Light | 267 to 329 s | 95 to 96% | 56 to 84 | shot down in 19 of 30 runs |

All weaving runs won. Last Light is meant to punish hovering in front of the airbase without moving; a resupply ring hangs over its gate. The four tanks of the bridge column count as targets, so Glass Canyon only reaches 100% if the player waits for them to drive onto the bridge before dropping it. The same bot on the previous build destroyed 0 to 5% in the first two missions and lost every run there.

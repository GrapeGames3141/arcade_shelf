# Marrowdeep: plan

Written 2026-12-22, before building. The build starts 2026-12-23 at 6:30 am Central.

**What the owner asked for:** an alien horror game similar to Ashgrove, with good graphics, weapon upgrades, new weapons and at least 4 levels.

Everything else below was picked by Claude and can change, including the name.

## The idea

You are the last maintenance tech on Marrow Station, a drilling outpost on an ice moon. The drill broke through into something, and it was alive. The power is failing, the crew's suits are walking around with nobody in them, and the only lander is on the surface.

From Ashgrove it keeps: first person, a route through chapters, checkpoints, weak spots, found weapons, ammo pickups, a boss per level and a results screen. The tone is straight horror, not silly.

The creatures are original designs. No look-alikes of creatures from alien films or games.

## Levels

Levels 1 to 4 get finished and tested before level 5 is started.

| # | Level | Place | New weapon | Boss |
|---|---|---|---|---|
| 1 | Night Shift | Crew quarters, mess hall, med bay. Flickering lights, noises in the vents. | Breach shotgun | The Stitcher |
| 2 | The Green | Hydroponics. Violet grow lights, mist, tall crops that move when something is in them. | Arc welder | The Gardener |
| 3 | The Shaft | Drill lift and ice tunnels. Nearly black, with things climbing after the lift. | Spike driver | The Choir |
| 4 | Marrow | Inside the living thing. Bone arches, walls that breathe, egg clusters. | Thaw torch | The Heart |
| 5 | White Out | The surface in a storm, on foot to the lander. | none, everything unlocked | What followed you up |

## Weapons and upgrades

| Weapon | Job | Path A | Path B |
|---|---|---|---|
| Service pistol (start) | Precise; slowly makes its own rounds, so you can never be stuck | Marksman: weak-spot damage | Rapid: rate and magazine |
| Breach shotgun | Stops a rush up close | Wide: more pellets | Slug: tight, knocks down |
| Arc welder | Current jumps between close enemies, further if they are wet | Chain: more jumps | Overload: stuns |
| Spike driver | Hold to charge; pierces and pins to walls | Barbed: longer pin, more pierce | Pressure: faster charge |
| Thaw torch | Burns growth and eggs, stops healing | Reach: longer flame | Cling: burns on after you stop |

- Two ranks per path, and each rank changes how the gun looks.
- Upgrades come from workbenches in safe rooms. Each bench offers three and you pick one. There is no currency (the owner chose picks over currency for Bug Splatter).
- Some picks are for the suit: brighter lamp, more armor, better ping.

## Enemies

Each one has its own sound, heard before it is seen.

- **Skitter:** hand-sized, many legs, comes out of vents in groups.
- **Husk:** an empty crew suit that walks. Slow, then suddenly not.
- **Lurker:** folds flat against ceilings and pipes. The lamp catches its wet edge.
- **Spitter:** keeps its distance and hits the lamp glass, which dims it for a few seconds.
- **Stitcher:** the only kind that rebuilds itself. Any gun breaks it apart, but only a hit on its glowing knot is final. (Owner's rule from Ashgrove: only special enemies re-form.)

## What makes it scary

- Your lamp is the main light, with real moving shadows.
- **Ping:** shows movement through walls for a moment, but anything close hears it.
- Quiet stretches between fights. No constant spawning and few jump scares.
- Sound made in code: vents, footsteps overhead, breathing in the helmet.

## Graphics

- Lit 3D meshes for the station and creatures: HDR, lamp shadows, light shafts through steam, wet metal, frost, ice and flesh. Start from Deep Rail's lighting notes.
- Soft Gaussian splats for steam, spores, frost breath and gore.
- Pieces come off where you hit.
- Quality buttons LOW, MEDIUM, HIGH and MAX. MAX trades nothing away.

## Controls and settings

- Desktop: WASD, mouse, number keys or wheel to swap, R reload, E use, Q ping.
- Phone and tablet: floating left-thumb joystick (up acts like W, sides steer), drag on the right to look, FIRE, reload, swap and ping buttons. The stick must recover if a finger lift is missed (see Doorbusters).
- In-page buttons for quality, sound, brightness, look speed, difficulty, less flashing and less gore. No URL flags for players.
- Checkpoint at every bench, level select for levels you have reached.

## Checks

- Headless only, with logs and screenshots, at desktop and phone sizes. Never on the owner's screen.
- A stand-in bot with human reaction time plays every level on each difficulty, with and without upgrades. It should struggle with none and win with sensible picks.
- Look at a screenshot of every area and every enemy.
- Touch tested with real touch events.

## Delivery

- `marrowdeep\marrowdeep.html`, one self-contained file, saved here at each working milestone.
- `marrowdeep\AGENTS.md` with the file map, tuning and test steps.
- `marrowdeep\commit-marrowdeep.cmd` commits only this folder and does not push. `CLAUDE.md` says to push only after the owner has played it.
- Other games' folders stay untouched. Shared docs change only through the commit script, and only when they have no other pending edits.
- The report includes the file size.

## What was built (2026-12-23)

All five levels, all five bosses, five guns with two paths of two ranks each, and four suit picks. Changes from the plan:

- **Everything is lit meshes.** Steam, spores, breath and gore are soft particles rather than a separate splat renderer, so one set of lights and shadows covers the whole picture.
- **Bosses:** the Stitcher, the Gardener, the Choir, the Heart, and Shift Nine for level 5 (thirteen crew suits joined in a line, swimming under the snow).
- **Dodge** was added: a short step that nothing can hit.
- **Ending:** the lander's belly camera climbs over the route you walked while something lights up under the ice, then three lines, then the score.
- **Mercy rule:** dying again at the same checkpoint softens the next try a little, on EASY and NORMAL only.
- **Ammunition floor:** short bags get drops, a crate during boss fights, and a minimum after a death.

Ideas not built: a photo mode, a boss rush, a second route through level 3.

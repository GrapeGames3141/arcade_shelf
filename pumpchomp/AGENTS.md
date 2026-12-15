# Pump & Chomp (`pumpchomp`)

First-person shooter: an alligator with an endless pump shotgun against waves of dinosaurs in a misty cypress swamp. One self-contained file, raw WebGL2 (no libraries, no CDN), WebAudio sound, no external files. Edit `pumpchomp.html` directly. Without WebGL2 the `#nogl` panel shows instead.

## Rendering
- Shader programs: lit, depth (shadow map), grass, water, sky, particles and decals. The lit vertex is 13 floats: position, normal, uv, colour, pattern, aux.
- Patterns: 0 glossy (aux = spec), 1 flesh, 2-6 dinosaur skins, 7 gator scales, 8 terrain, 9 bark, 10 foliage, 11 rock; add 20 for double-sided. Skins use `vUV/9` cell noise faded by `fwidth`, derivative bump and countershading from aux.
- PCF shadows, ACES tonemap, distance fog. Quality tiers in `Q`: phones use dpr 1.5, a 1024 shadow map, fewer grass blades, trees and dinosaurs.
- Dinosaurs (`DEFS`: raptor, spitter, rex, trike) are lofted along spines with IK legs and rebuilt into one dynamic mesh each frame (`poseDino`, `drawDino`, `buildDynamic`). `d.pose.sph` holds the hit spheres.
- The viewmodel (`buildViewmodel`) is the shotgun and scaly gator arms. The gator jaws show only while `P.jawVis > 0` (finisher or snap bite).

## Rules of the game (metres)
- Shotgun: hitscan, 9 pellets in a 0.058 rad cone, 11 damage inside 8 m falling to 3 at 26 m, head ×1.5, triceratops face ×0.4, 0.62 s pump. Ammo is infinite by design; never add reloads.
- Player: walk 5.3 m/s, sprint ×1.7 (Shift / SPRINT toggle / gamepad LB), drains 30 stamina a second; empty stamina locks sprint for 1.2 s. Swims ×1.3 in ponds with the eye at 0.34 m; dinosaurs wade at ×0.6.
- Dazed: a dinosaur below `stagger × max hp` is dazed for 4.5 s (rex 6 s), once per recovery. Unfinished, it recovers to `1.6 × stagger` of its health.
- Chomp (E, right click, CHOMP button, gamepad B): on a dazed dinosaur or any compy in reach (`biteTarget`: 3.1 m, compy 2.6, trike 3.8, rex 4.6) it is a finisher: slow motion, lunge, the head flies off (`heads`), the body topples as a headless corpse, heal `t.heal`, score ×2. Otherwise it is a snap bite for 22 damage.
- Waves: `waveList(n)`; a tyrannosaurus every fifth wave, which roars in compys every 13 s. Clearing a wave heals 10. A charging triceratops that hits a tree or rock is stunned.
- Mouse look uses pointer lock; losing the lock pauses. Touch: left stick moves, dragging on the right looks.

## Test hooks
- `window.PC` exposes `G`, `P`, `dinos()`, `heads()`, `corpses()`, `newGame`, `spawnDino`, `bite`, `fire`, `update(dt)`, `draw()`, `CAM`, `biteTarget`, `poseDino`, `buildDynamic`, `buildViewmodel` for headless play.
- Headless Chromium needs `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader` for WebGL2.
- `?shot` stages the lobby card frame (HUD hidden, time frozen: a pouncing raptor, a headless raptor with its head in the air, a triceratops, a roaring rex and compys) and sets `PC.ready`. Capture it at 800×560 with device scale 1, save as `assets/arcade/pumpchomp.webp`, and update the card's `?v=` hash.

# Pump & Chomp (`pumpchomp`)

Top-down arcade shooter: an alligator with an endless pump shotgun against waves of dinosaurs. One self-contained file, Canvas 2D, WebAudio sound, no external files. Edit `pumpchomp.html` directly.

## Rules of the game
- Shotgun: 9 pellets, ±0.2 rad spread, 11 damage inside 260 px falling to 3 at 720 px, 0.62 s pump. Ammo is infinite by design; never add reloads.
- Sprint: Shift / SPRINT toggle / gamepad LB. ×1.7 speed, drains 30 stamina a second; empty stamina locks sprint for 1.2 s.
- Dazed: a dinosaur below `stagger × max hp` is dazed for 4.5 s (rex 6 s), once per recovery. Unfinished, it recovers to `1.6 × stagger` of its health.
- Chomp (E, right click, CHOMP button, gamepad B): on a dazed dinosaur or any compy within 90 px it is a finisher: slow motion, lunge, the head flies off (`heads`), the body stays as a headless corpse, heal `t.heal`, score ×2. Otherwise it is a short snap bite for 22 damage.
- Waves: `waveList(n)`; a tyrannosaurus every fifth wave, which roars in compys every 13 s. Clearing a wave heals 10.
- The gator swims ×1.3 in ponds; dinosaurs wade at ×0.6. A charging triceratops that hits a tree or rock is stunned.

## Test hooks
- `window.PC` exposes `G`, `P`, `dinos()`, `newGame`, `spawnDino`, `bite`, `fire`, `update(dt)` and `draw()` for headless play.
- `?shot` stages the lobby card frame (HUD hidden, time frozen) and sets `PC.ready`. Capture it at 800×560 with device scale 1, save as `assets/arcade/pumpchomp.webp`, and update the card's `?v=` hash.

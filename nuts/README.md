# Nuts!

A squirrel catching game in one self-contained HTML file: [nuts.html](nuts.html). Everything, including every sprite, texture and backdrop, is drawn with Canvas 2D code when the page starts. It loads no images, fonts, libraries or network resources.

## Play loop

Pick a level on the tree trail → acorns or pinecones fall down five lanes → move the squirrel under the next nut in the GOAL column's recipe order → finish the recipe to earn up to three acorns (0 mistakes = 3, 1 = 2, more = 1) → the next level unlocks.

- A wrong nut or a leaf, needle or snowflake costs a mistake and drops the last caught nut.
- A falling limb, icicle, hawk or owl that lands on the squirrel flattens it and restarts the recipe. Limbs give an INCOMING! shadow first; birds give LOOK UP!
- Levels 21-50 are in the high canopy: wind gusts push falling nuts one lane (26-30), birds swoop (31-35), the bough sways (36-40), night play where only fireflies light the nuts (41-45), and a storm finale with lightning flashes (46-50).
- **Mouse / touch:** tap or drag across the lanes. **Keyboard:** `←` `→` or `A` `D` change lane, `Esc` / `P` pauses, `Enter` continues.
- Progress saves to `localStorage` key `nuts.save.v1`. Settings (gear on the trail) toggle music, sound effects and vibration.

## Adapted from the Nuts! Godot project

Source: `E:\AI Projects\games\squirrel` (`project.godot` name **Nuts!**). Nothing there was modified.

- `scripts/level_data.gd` is ported line for line: all 50 recipes and names, the seasonal and canopy themes, event generation (targets, decoys, leaves, limbs, gusts, predators, lightning), the arrival-time safety rules, `validate()` and the continuation cycles. Godot's RandomNumberGenerator is replaced by a seeded mulberry32, so lane choices differ from the Android build while obeying the same rules.
- `scripts/game_logic.gd` (recipe progress, mistakes, ratings) and the play, recovery, gust, lightning, firefly-light and map-crossing code from `scripts/game.gd` keep the source's constants, timings and screen layout (1080 x 1920, letterboxed).
- `scripts/procedural_audio.gd`'s music loop and four cues are synthesised the same way with Web Audio.
- Browser changes: the AdMob bar is gone, haptics use `navigator.vibrate`, the game pauses when the tab is hidden, drags only steer during play, and keyboard controls were added. The source PNG art was replaced with original code-drawn art in the same sheet layouts.

## Test hooks

- `?test` exposes `window.__nuts` (`start(n)`, `step(seconds)`, `lane(i)`, `press(x, y)`, `unlockAll()`, `validate()`, `catchNext()`, `state()`) and does not run the real-time loop; add `&raf` to run it.
- `?shot=title|map|play|results&level=N&t=seconds&hud=0` poses a still for screenshots; `?shot=sheet` shows the drawn sprite sheets.

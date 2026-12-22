# Waggle (scout bee prototype)

Built 2026-12-22 in a cloud session. Question it answers: is translating a map into a dance (and back) fun, and does it stay fun as the sun moves?

- `waggle.html` is generated: edit `parts/*`, then run `python build.py` (it also embeds `fonts/*`, all SIL OFL). Never edit the HTML.
- `parts/10-sim.js`: the meadow, no DOM. Angles are degrees clockwise from the top of the map; the top is where the noon sun stands. Flower angle = sun angle + dance angle. Distance 1 is 1000 m.
- `parts/20-game.js`: canvas 2D drawing, input, words, screens, sound.
- Days are in `DAYS`; `wild(n)` makes the endless meadows. Star goals are not typed in: `goals(n)` plays each day with a stand-in learner and a careful stand-in, and sets the bars from what they bring home.
- Rules: each dance runs at most 5 loops and sends 3 then 2 bees a loop; a recruit makes 2 trips, then needs a new dance. That keeps the player re-reading the sun.
- Bees on the comb are the bees at home, and the comb fills with honey, so both double as displays.
- Test API `window.WG`: `manual()`, `run(n)`, `step(n)`, `begin(day)`.
- Tests: `node test/bot.cjs` (balance table), `test/play.cjs` (days through real touch drags and taps), `test/views.cjs` (layouts).
- Not tested: a real phone, sound through speakers, play by a person or a child.
- Ideas not built: a bee-eater or crab spider guarding a patch, a rival hive, two-player pass-the-phone (one dances, one reads), swarming to pick a new home.

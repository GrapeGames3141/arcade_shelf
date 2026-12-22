# Gaffer (glassblowing prototype)

Built 2026-12-22 in a cloud session. Question it answers: is it fun to keep hot glass turning with one thumb while the other thumb shapes it?

- `gaffer.html` is generated: edit `parts/*`, then run `python build.py` (it also embeds `fonts/*`, all SIL OFL). Never edit the HTML.
- `parts/10-sim.js`: the glass, no DOM. A skin of revolution (60 points) moved by surface tension and gas pressure, with stiffness from temperature. Surface tension is stepped with backward Euler along the skin; an explicit step blows up. The centre line bends in the pipe's own frame, so turning cancels the droop and holding a droop upward lets it fall back.
- `parts/20-render.js`: WebGL2. Room -> glass thickness, tint and heat (front faces minus back faces, added up) -> refraction, glow, reflections -> bloom. Never put a fine pattern in the thickness pass: front and back see different texels and thin walls turn to noise. The flecks are applied in the glass pass instead.
- `parts/30-game.js`: hands, orders, overlay, sound, screens, coach.
- Orders are outlines in `ORDERS` (`10-sim.js`): distance from the pipe, radius.
- Tuning is in `TUNE`. `grav` sets the droop, `friction` how long a flick lasts, `drop` when it falls off, `pop` how thin is too thin.
- Test API `window.GF`: `manual()`, `step(n)`, `render()`, `order(id)`, `hold`, `touch`, `finish()`.
- Tests: `node test/bot.cjs` (stand-in player per order), `test/play.cjs` (all orders through the page), `test/touch.cjs` (two fingers, dropping a piece), `test/misc.cjs` (other states, landscape). They expect Playwright at the path in `test/shot.cjs`.
- Controls: flick the pipe (or arrow keys, wheel), hold Heat / Blow / Stretch (H, B or space, J), hold a color jar, touch the glass to squeeze, touch past the tip and push in to flatten.
- Not tested: a real phone or GPU, sound through speakers, play by a person.
- Ideas not built: opening the mouth on a punty, spinning a plate, handles, stripes and twists of color, orders that ask for a color dip pattern, a gallery room.

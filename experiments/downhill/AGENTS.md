# Downhill: agent notes

Side-on puzzle game about water, prototype built 2026-12-21. You release a few drops; one has to reach the pool. Every drop
changes the mountain for the drops after it, so you solve each level with your past selves. Twelve levels, peak to sea, and a
finale where one river runs through every channel you carved.

`downhill.html` is the source: one self-contained file, no build step, nothing loaded from the network. Canvas 2D for the
mountain, DOM for the signs and buttons, Web Audio for every sound, the National Park font (SIL OFL) inlined as a data URI.
It is a prototype, so it lives under `experiments/` and is listed in the Arcade Shelf Puzzle category.

## Rules (the whole game is one number: drop size n)
- A drop falls if it can, otherwise rolls right. It never goes back. Blocked, it rests there.
- A drop that reaches a resting drop joins it: sizes add. Size n climbs n-1 steps, shoves n-1 boulders, washes soil n deep,
  freezes n tall.
- Each drop gets one change: flow, freeze (needs a floor), or steam. The change belongs to the drop on the move, so a drop that
  steamed can't also freeze.
- Steam rises. Wind carries it sideways until the wind stops, then it rains. No wind above: it hits the ceiling and drips
  back, or leaves through the top of the map for good.
- Ice next to cracked rock shatters every connected cracked cell, and the ice goes too. Any rock no longer joined to the
  ground, the left edge or the right edge comes down (`crumble`). That is how Gus's dam falls.
- Dry moss takes 1 off the first drop, then is ordinary floor. Boulders and ice fall when unsupported.

## File map (inside downhill.html)
| part | what |
|---|---|
| `<script id="dh-core">` | `DHCore`: rules and solver, no DOM. `parse`, `run(state, act)`, `spots`, `options`, `solve` (breadth-first over whole drops) |
| `<script id="dh-levels">` | `DHLevels`: 14 x 10 text maps. `# s x m o w` solid, `> <` wind, `S` spring (column 0), `G` pool |
| `<script id="dh-app">` | 1 colours and zones, 2 terrain, 3 drops, ice, boulders, Gus, 4 poster skies, 5 state and all the jokes (`LINES`), 6 sound, 7 layout, 8 playing a level, 9 particles, 10 level drawing, 11 the whole mountain and the finale, 12 controls, 13 loop, test hooks |

`run` returns `steps`, each with `mut` (the changes at that step). The animation replays those, so what you see is always what
the rules did. The dotted preview is the same call, so it can't lie.

## Adding or changing a level
1. Edit the map in `dh-levels`. Every row is 14 wide, 10 rows.
2. `node test/check.js`. It fails if `par` is not the true fewest drops, or if a level gives no spare drop.
3. Look at "best plans": 1 or 2 is a real puzzle, dozens means it solves itself.
Give one or two drops more than par, so the obvious plan works and the clever one earns the gold edge.

## Tests
- `node test/check.js`: every level's fewest drops, then 47,000 random drops looking for crashes and floating pieces.
- `python test/play.py` (Playwright, Chrome): plays all 12 levels through the real buttons, the finale, reload, undo, running out,
  keyboard, and touch dragging at four phone sizes.
- Test API `window.DH`: `s` (state), `open(i)`, `pick(tool)`, `setSpot(i)`, `release()`, `skip(seconds)`, `hint()`, `startFilm()`.

## Findings
- Drawing rims by stroking a path made of cells shows a tile grid. Keep a second path of only the edges that face air.
- The solver improves the designer: the last level was drawn for 5 drops and it found a 4-drop plan that is better.
- A steamed drop is never the one that cracks a wall. It can wait at the wall for a drop that still has its change.
- Not yet tried by a person, on a real phone, or through speakers.

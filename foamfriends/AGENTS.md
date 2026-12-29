# Foam Friends: agent notes

Cozy latte-art café game for kids and adults, phone and computer. `foamfriends.html` is the source: one self-contained file, no build step,
nothing loaded from the network (the Grandstander font is inlined at the end; notice in `FONT-LICENSES.txt`). WebGL2 draws the coffee, Canvas 2D the café, cup, tools and guides,
inline SVG the animals and icons, Web Audio every sound. Test API: `window.FF`; the milk engine is `window`-level const `FFCore`.
Lobby category: Simulation (owner's choice). Publish with `release-foamfriends\release-foamfriends.cmd` (outside this folder). Progress is in localStorage: `foamfriends.v1` (save) and `foamfriends.pics` (menu pictures).

## File map (inside foamfriends.html)
| part | what |
|---|---|
| `<style>` | palette and layout. Phone: tools in a row at the bottom. Wide: tools down the right side. Under 480 px tall: tools in two columns |
| `<script id="ff-core">` | `FFCore`, no DOM (Node loads it): `Cup` (the milk), `DESIGNS` (all recipes), `brew` (plays a recipe back to make its target), `likeness`, `starsFor` |
| `<script id="ff-art">` | `FFArt`: icons, café scene, rain, decorations, mugs, `Coffee` (shader, with a plain painter if WebGL2 is missing), toppings, tools, 8 animals |
| `<script id="ff-sound">` | `FFSound`: 16-bar café tune, rain, pouring, chimes. Buses: music, fx, all |
| `<script id="ff-app">` | 1 save · 2 target pictures (web worker made from ff-core) · 3 layout · 4 customers · 5 a cup in progress · 6 pouring and guides' help · 7 live drawing · 8 serving and stars · 9 sheets, shop, toppings, stickers, scrapbook · 10 home and top bar · 11 input · 12 start |

## The milk
- 288 x 288 signed-distance grids, cup radius 136 cells. `B` is the pour in progress; when it ends it goes into `A` or `D`, alternately. Milk is where any of them is above 0.
- Each step moves everything outward by the area-preserving push `r' = sqrt(r^2 + dA)`, weaker near the wall. `GAP` keeps a coffee line round the pour in progress; `KEEP` keeps one between `A` and `D`. Without `KEEP`, rings smear shut after two more pours.
- Doubling back during one pour (a wiggle) starts a new layer, which is what makes leaves.
- `pull(..., k)`: the pick only carries foam with strength k below 1. At 1 it drags a trench right through (the first heart was two halves).
- `tidy` re-measures distances after stretching. It needs its own scratch grid (`tmp`): sharing one with `warp` left stray marks at the rim.
- Cocoa lines and sprinkles are points pushed forward by the same formula.
- The mug (`#back`), the coffee (`#gl`) and everything on top (`#over`: cocoa, toppings, guides, tools) are three canvases of different sizes. Move them only by the same px amount. The first serve animation used `translateY(-7%)`, and the cocoa slid 22 px off the milk (owner report). `walk.py` checks this.

## Recipes
`DESIGNS` in ff-core: units are cup radii, y down. Gestures: `dot`, `line` (tapering), `wig` (wiggle), `pull` (pick), `tap` and `draw` (cocoa). The guide, step cards, order picture and
star target all come from these lines. `cost` marks a bean-shop design. Two dots pushing a circle from both sides give it a pointed top (the bear's ears are poured before its head).
Look at a change with `node test/sheet.js out.ppm bunny,cat`.

## Help and stars
- A press counts for the guide only within `reach` of it; elsewhere the milk goes where you press. Dots get a light nudge to the guide's middle (`nudge`: 0.25 Easy, 0.1 Regular). Keep circles where the player puts them: the owner asked for this.
- Easy: a stroke started near a guide runs along it. Regular: the stroke is the player's own.
- Stars (Easy / Regular): 3 from likeness 0.52 / 0.66, 2 from 0.32 / 0.44, otherwise 1. `test/likeness.py` prints what steady, shaky and sloppy players get; keep sloppy Easy players at 2 to 3.

## Tests (Playwright; not installed on the owner's PC, run in a cloud session)
```
python test/walk.py phone     # plays through with real taps: also desk, side, small, tablet, pane. Run one at a time
python test/likeness.py       # stars per design for three kinds of player
python test/sound.py          # loudness, mute, cost of a frame with the CPU slowed 4x
```
URL flags for tests only: `?test` (fixed customer order), `?nogl` (plain painter).
The Serve button pulses, so Playwright's own click waits for ever on it: tap coordinates instead (`tap` in walk.py).

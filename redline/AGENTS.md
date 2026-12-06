# Redline 1K

A JS1024-style racer: the whole game is `redline-1k.js`, 1024 bytes or less of JavaScript on a plain 2D canvas (no WebGL, no
libraries). It was made after the user shared Frank Force's JS1024 winner *Skydreams* (killedbyapixel.github.io/TinyCode/1K/Skydreams/)
and asked for something like it "but with a racing car". Techniques follow Skydreams' readable source and his *Hue Jumper* 2K write-up;
the design, code and look are original.

## Files
- `src/core.js`: readable source of the 1K entry. **Edit this**, never the minified copies.
- `tools/pack.py`: `python redline/tools/pack.py` runs terser (`npx --yes terser@5 --toplevel -m -c passes=3,unsafe,unsafe_math,unsafe_arrows,pure_getters`),
  writes `redline-1k.js`, pastes it between the two `/*1K*/` markers in `redline.html`, and fails over 1024 bytes. Needs Node; terser is fetched by npx.
- `redline.html`: the arcade page = JS1024 shim (`a` canvas, `c` context, not counted) + the 1K entry byte for byte + an "enhanced" wrapper
  outside the 1K (like Skydreams' ENHANCED mode): resize, arrow/A-D keys (set `M`), touch steering (hold left/right), Space/Enter/tap restart,
  a fading hint, and a 1K/DELUXE toggle button.
- **Deluxe renderer** (default; `?1k` plays the raw entry): the shim swaps `setInterval` for one call so the 1K's loop is captured and never
  runs; the 1K still defines the state, `I()` and the mouse/click handlers. A requestAnimationFrame loop steps the 1K's exact rules at 60 Hz
  (keep `step()` in sync with `src/core.js` if the physics change) and draws at device resolution with scale `F=min(CH,CW*.8)` and a horizon
  at `max(CH/2, CH-F*.72)` so portrait phones see the player near the bottom. It sets the global `W=innerWidth/2` so the 1K mouse handler works.
  Road: trapezoid bands between visible rows (rumble kerbs, asphalt, cyan edge lines, lane dashes at ±.25, fog toward `HAZE`, far rows thinned),
  a neon ground grid as one Path2D. Sprites (lamps every 28 rows, palms every 44, the 9 traffic cars) are sorted far to near and clipped to the
  road row in front of them (`CLIP`). `drawCar` draws in car-width units: shadow, tyres, tapered cabin, glass with glints, flared body with
  gradients, tail lights with additive glow, plate, bumper, exhausts, wing; 4 models x 11 paints chosen from the car index `q`. Player is the red
  sports car at row 5. Crash: sparks, shake, flash, best distance in localStorage `redline.best`. `window.__nohud=1` hides the HUD for card shots.
  In raw mode the canvas is letterboxed no taller than 0.8x its width, as the 1K scales with canvas height.

## How the 1K works (2026-12-06: 1006 bytes)
- Globals: `Z` distance in road rows (4 rows per road unit), `X` lateral position (road half-width = 1), `V` speed (rows/frame), `M` steer
  input (-1..1, mouse offset from centre), `D` crashed. `I()` resets. `S(h,l)` sets an hsl fill; `R` is `c.fillRect.bind(c)`; `G(u,v,f,h)` draws a car from behind (roof, body, tail-light bar).
- Sky: 99 bands; each band also paints its slice of the sun with width from the circle equation (outside the circle `**.5` is NaN and `fillRect` draws nothing);
  skipping more bands toward the horizon (`i%9 > i/9-7`) cuts the synthwave stripes.
- Road: one near-to-far loop over 798 rows. Curve accumulates as `x += w += sin(k/160)*sin(k/360)/1920`; hills are `sin(k/240)` against the camera's `sin(Z/240)`.
  A row is drawn only if it projects above everything nearer (`v < y`), as full-width rectangles from `v` down to the previous visible `y`: ground, kerb (`k&4` alternates magenta/cyan), asphalt, centre dash (`k&8`). Lightness falls with distance for fog. Each row's projection is kept in `P` for the traffic.
- Traffic is stateless: 9 slots 88 rows apart closing at half the player's speed, `d = 88j+88 - Z/2%88`, drawn far to near (j descending); the car in a slot is `q = j + (Z/176|0)` and its lane is `q*q%7%3-1`. Collision: `d < 8` and `(L/2-X)^2 < .12`.
- Drive: speed eases to `1.6 + Z/1e5`, steering `M*V/80`, curve drift `-curvature*V/120`, `V *= .97` off the road. Score is `Z>>5`.

## Test
`python3` + Playwright (see the session's scratch harness pattern): load `redline/redline.html`, check no page errors, arrow keys move `X`, `D=1` then Space/click/tap
resets `D`, and on an iPhone-sized context a touch on the right sets `M=1`. Card: `assets/arcade/redline.webp` (800x560 deluxe frame with `window.__nohud=1` and `#hint,#mode` hidden).

# It Went Ping (`itwentping`)

Puzzle game inside machines that have come apart. You are Ping, one small spring. A lever pulls the machine apart or pushes it together, and the distances between its parts decide where Ping can hop. When it closes around him in the right place, it really works. One self-contained file: hand-written WebGL 2, and every model, print, picture and sound is made in code at start-up. No external files. Edit `itwentping.html` directly. Sections are headed `// ------ what it is`.

## How it plays
- A cover, then seven pages of a parts catalogue (`ORDER`): bell, padlock, robot, camera, engine, watch, jack. A page opens when the one before it works. `G.mode` is `cover`, `page`, `play` or `look`; `go(mode, id)` changes it with the page turn, `enter` without.
- `e` is the lever: 0 closed, 1 apart. A relaxed Ping hops `HOP` far, a fully squeezed one `PING` far. He is squeezed by whatever comes close to his free end, and the lever stops before he is crushed (`SMIN`).
- Red marks beside the lever (`ticks`) show where a ring lights up from the place he stands on now: filled for a new place, hollow for one he knows. Some are a single step wide, 4 to 7 pixels on a phone, so a lever let go a finger's breadth from a mark clicks into it (`magnet`), as long as no ring is lit where it stands.
- The lamp (`hint`) shows the next step and stays lit until it is done: the stretch of the lever to go to, the turn button to press, or the ring to tap, which is then big and drawn on top of everything while the others fade. `aim` turns the machine until that ring can be seen. Pressed again, Ping does the step himself, so the lamp alone always leads home, from anywhere. `nextStep` reads the way from `PZ`. A machine finished with such help (`save.help`) starts from the same place next time.
- Robot, engine and jack have a crank. It turns only while the machine is nearly closed (`crank.max`), and Ping rides along on his part. The words above the turn buttons say why they are grey.
- A finished machine has a toy (`WORK[id]`: ring it, start it, take a picture) and can be taken apart again. It starts from the same place while more hops than `par` were needed, then from a new one (`Job.start`).
- "Look closer" shows a machine as finished model, clay, wires or ink, names every part you tap and saves a real `.glb` (`glb`).

## Models
- `DEFS[id].make(m)` builds a machine from `m.part(name, {up, at, x, mv}, builder)`: `x` is the way out when it comes apart `[dx,dy,dz,from,to]`, `mv(state)` its movement when it runs. Gears mesh by numbers (`gearO`, `meshA`), so the wheels in the watch, robot, engine and jack drive each other for real.
- `Builder` works like a workshop: `lathe`, `flat` (a cut plate with holes), `box`, `cyl`, `ball`, `screw`, `nut`, `thread`, sweeps. Each tool also leaves an exact "is this point inside?" test (`sol`, and `vo` for hollows). The puzzle, the pointer, the view and hopping all use those, so a shape made with raw triangles is air to Ping. Use `soft(...)` on purpose for prints that should not count, `bore`, `hollow`, `hole` and `cut` for space inside a part.
- `MATS` are materials with a finish worked out in the shader (`turned`, `brushed`, `sun`, `perlage`, `stripes`, `wood`, `leather`, `knurl`). `decal(x, S)` draws the prints of one machine on a square canvas.

## Puzzles
- `PZ` holds the seven puzzles worked out in full: the places to stand (`sp`), every reachable stretch of the lever (`c`), where each leads, the next step of the shortest way home, and the side to look from. Hints, rings and `par` read it, nothing is searched while playing.
- **After changing a machine's shape, a place in `sp`, or `SL`, `SR`, `SMIN`, `HOP`, `PING` or `way`, run `node itwentping/tools/bake.cjs`.** It solves all seven again from the shapes in the file and rewrites `PZ` (about 20 seconds). It refuses to write a puzzle that cannot be solved or that has a dead end. `--check` only compares.

## Things that are easy to break
- Every place must be on the outside of a part with room for a spring above it, and place 0 is home: the spring sits there when the machine is closed.
- Prints lie a hair above their part. They are left out of the shadow and depth passes (`NODEC`), or they flicker.
- Anything that happens "a moment later" uses `later(seconds, f)`, never `setTimeout`: it is dropped when the player goes elsewhere.
- Words, buttons and the machine share one layout (`Page.lay`). Look at 320x568, 390x844, 844x390 and 1280x800 after changing a text; the longest messages must stay clear of the lever and the crank.
- Touch screens are drawn 30 times a second on quiet pages (`quiet`), and the picture gets coarser by itself when frames are slow (`tick`).

## Test hooks
- `?test` exposes `window.IWP`, `&hold` stops the automatic loop (then call `IWP.update(1/30)`, `IWP.marks(1/30)`, `IWP.render()`), `&q=0..3` fixes the picture quality.
- `tools/play.js` plays every machine by its own hints and checks that each ring can be seen and tapped. With `true` as its third argument it presses nothing but the lamp. The first lines of the file say how to run it. Do this at a wide and an upright size after every change to views, layout or puzzles.
- Lobby card: `play` on the watch, first hop, frozen 7 steps of 1/30 s into the jump, all buttons hidden, `VW.set` to az .62, el .30, ro 1.12 close to Ping (he has to be readable in the upper half, the title covers the rest), shot at 2400x1680, cropped and saved as `assets/arcade/itwentping.webp` at 800x560. Update the card's `?v=` hash.
- Saves in localStorage: `itwentping` (`done` with the fewest hops for each machine, `help` for those finished with the lamp's help, `mk` once the red marks have been explained, `snd`, `at`).
- The jack-in-the-box plays a tune written for this game, read by the comb from real pins on its drum (`TUNE`). It moves like a spring: each line swings around one note, a little less each time, then it is wound up again until Jack jumps on step 36. The background music is made of a few of its notes at a time, so a new tune changes all the music. Nothing borrowed: compared with 21,958 melody lines from the `music21` collection, at most 7 of its 26 notes in a row match any of them.

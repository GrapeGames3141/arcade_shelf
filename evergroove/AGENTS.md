# Evergroove (`evergroove`)

Rhythm runner on the cross-section of a living tree. One self-contained file: a WebGL 2 scene shader plus instanced sprites, an atlas and plate drawn with Canvas 2D at start-up, WebAudio instruments built in code, and DOM panels. No external files. Edit `evergroove.html` directly. Sections are headed `/* ---------- name ---------- */`, in the order helpers, marquetry kit, sprites, plate, logo, WebGL, instruments, score, small noises, tree and rules, view, finale, UI and input, start.

## How it plays
- One lap is one year: 16 beats, four per season. Pip's path is laid down as wood (`wood()`), so repeated jumps become hills (`KEEP`, `LIFT`) and dives leave amber. Caught notes are pinned (`G.pins`) and echo a year later.
- `ERAS` holds six ages of eight years: tempo, chords, backing patterns and `chart`. A chart entry is `beat:press>bead>bead KIND year` with J jump, D dive, H held jump, L held dive, g ground note. After the last age, `startEra` picks ages by seed, four years each and 10% faster every time.
- Petals are lives (Softwood 6, Hardwood 4, Ironwood 2). A full year of notes or the star over a hill grows one back. `PALS` are the companions, one of three offered after each age.
- When the last petal falls (`fell`), `REC` and `recPlan` pick years from the tree and play them from the heart outwards under a tonearm. `savePicture` writes a 1600x1830 PNG, and `saveCrate` keeps eight trees in localStorage, up to 130 KB each. When it is full, the youngest tree makes room.

## Things that are easy to break
- Harmony: beads must sit in the chord of their beat, and an echo must agree with the later chord. Check any chart change by ear and against `chordAt`.
- Reachability: after changing a chart, jump or hazard, the bot must collect every note with no blows. Open `evergroove.html?test` and run this in the console (`hits` must be 0 and `missed` 0):
  `EG.hold=1;EG.AU.ok=false;for(let e=0;e<8;e++){EG.newRun(1,{seed:5});EG.startEra(e,{y0:1});EG.BOT.on=true;EG.ui.play();while(EG.G.mode=='play'){EG.G.petals=4;EG.update(1/60)}console.log(e,EG.G.e.id,'hits',EG.G.hits,'missed',EG.G.laps.reduce((a,l)=>a+l.miss,0))}`
- Clock: while sound runs, game time follows the audio clock (`MU.T0`, `AU.lat`), and `MU.live` re-anchors it after a pause or interruption. Without sound it runs on frame time.
- Ring texture (`ring`, 1024 columns by 256 laps, RGBA32F): extra thickness, scar, amber, then years in the lap as `floor(n*64)` plus a tone in the fraction. Read the last one with `ringA`, never interpolated. Change the year count gradually or the ring lines stop dead.
- Sprites and plate carry a second material layer: R brass, G mother-of-pearl, both amber, B grain direction.
- Pointer input: two mouse buttons at once arrive as `pointermove`, so `mouse()` reads `e.buttons`.

## Test hooks
- `?test` turns off auto-pause and resolution scaling. `window.EG` exposes the state (`G`, `V`, `PIP`, `REC`, `AU`, `MU`) and `update(dt)`, `render(dt)`, `layout(0,true)`, `newRun`, `startEra`, `fell`. `EG.hold=1` stops the frame loop, `EG.blind=1` skips drawing, and `EG.BOT` plays (`jit` is timing error, `miss` the share of skipped moves).
- Lobby card: `EG.newRun`, let the bot reach year 7 of Seedling, beat 9.4, hide `#hud,#say,#over,#title`, shoot at 2400x1680, crop 1860x1302 from (150,10), save as `assets/arcade/evergroove.webp` at 800x560 and update the card's `?v=` hash.
- Saves in localStorage, all prefixed `evergroove-`: `best`, `crate`, `diff`, `mute`, `calm`, `seen`.

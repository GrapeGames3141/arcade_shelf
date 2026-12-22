# Evergroove (`evergroove`)

Rhythm runner on a spinning disc, with two sides and a new song every run. One self-contained file: a WebGL 2 scene shader plus instanced sprites, atlases and plates drawn with Canvas 2D at start-up, WebAudio instruments built in code, and DOM panels. No external files. Edit `evergroove.html` directly. Sections are headed `/* ---------- name ---------- */`.

## How it plays
- One lap is 16 beats. The runner's path is laid down as wood or wax (`wood()`), so repeated jumps become hills (`KEEP`, `LIFT`) and dives leave amber. Caught notes are pinned (`G.pins`, `G.lapPins`) and echo a lap later.
- Lives are petals or picks (6, 4 or 2 by difficulty). A full lap or the star over a hill wins one back. A ground note you fly over steps out of the lap's total, so a long jump or one of your own never spoils a full lap. `PALS` are the companions, one of three offered after each track.
- When the last life goes (`fell`), `REC` and `recPlan` pick laps and play them from the middle outwards under a tonearm. `savePicture` writes a 1600x1830 PNG, and `saveCrate` keeps eight records in localStorage. When it is full, the shortest makes room.

## Two sides
- `SKINS.tree` and `SKINS.vinyl` hold everything a side changes: words, colours, sprites, plate, logo, shader, sounds, ranges. Read it through `SK`, never test the side elsewhere. `dress(id)` builds a side, `wear(id)` puts it on, `flip(id)` does both from the title. `?skin=vinyl` opens on side B.
- Side B has its own shader (pressed wax, glass tiles, chrome), its own drawing of Riff (`SK.hero`), the funk kit and `funkStep`. `VAMP` is the groove the band keeps up on the title and while you choose. `vampCue` starts a run on its next beat.

## The song
- `compose(i, seed, ear)` returns a track as plain strings (saved with the record), and `rehearse(side, spec)` makes it playable. `layMarks` places the marks. `ear` is how the last track was played (late, held, dived, own jumps, plus a hash of every press), so the next track depends on the player. `ERAS` are hand-written tracks, kept for the title demo and for old records saved without songs.
- The tune is written as you play (`tuneG`, `tuneV`, `holdTick`). Early jumps leap further and late ones less. A held jump or dive steps through the scale every sixteenth. A press with no mark near it makes a note of your own (`improvise`), which comes back next lap (`keepMove`) for as long as you keep playing it.
- `listen` and `suit` let the band use the lap before: accents on your beats, horns in your gaps, chords that fit your notes. Every new voice must go through `safe` or `chordAt`.
- `Math.random` may shade how loud a sound is, never which note is played. The same seed and the same presses must give the same tune.

## Things that are easy to break
- Reachability: after changing marks, jumps or hazards, the bot must collect every note with no blows. Open `evergroove.html?test` (and again with `&skin=vinyl`) and run this in the console (`hits` and `missed` must be 0):
  `EG.hold=1;EG.AU.ok=false;for(let e=0;e<8;e++){let h=0,m=0;for(let s=1;s<=12;s++){EG.newRun(1,{seed:s*31});EG.startEra(e,{y0:1});EG.BOT.on=true;EG.ui.play();while(EG.G.mode=='play'){EG.G.petals=4;EG.update(1/60)}h+=EG.G.hits;m+=EG.G.laps.reduce((a,l)=>a+l.miss,0)}console.log(e,'hits',h,'missed',m)}`
- Clock: while sound runs, game time follows the audio clock (`MU.T0`, `AU.lat`), and `MU.live` re-anchors it after a pause or interruption. Without sound it runs on frame time.
- `update` reads the mode once at the top. Anything after `playTick` that depends on the mode must read `G.mode` again, because the lap may just have ended.
- Ring texture (`ring`, 1024 columns by 256 laps, RGBA32F): extra thickness, scar, amber, then years in the lap as `floor(n*64)` plus a tone in the fraction. Read the last one with `ringA`, never interpolated. Change the year count gradually or the ring lines stop dead.
- Sprites and plate carry a second material layer: R brass, G mother-of-pearl, both amber, B grain direction.
- Pointer input: two mouse buttons at once arrive as `pointermove`, so `mouse()` reads `e.buttons`.

## Test hooks
- `?test` turns off auto-pause and resolution scaling. `window.EG` exposes the state (`G`, `V`, `PIP`, `REC`, `AU`, `MU`) and `update(dt)`, `render(dt)`, `layout(0,true)`, `newRun(diff,{seed})`, `startEra`, `fell`, `songAt`, `compose`. `newRun(diff,{classic:1})` plays the hand-written tracks. `EG.hold=1` stops the frame loop, `EG.blind=1` skips drawing, and `EG.BOT` plays (`jit` is timing error, `miss` the share of skipped moves).
- Lobby card: `EG.newRun(1,{classic:1})`, let the bot reach year 7 of Seedling, beat 9.4, hide `#hud,#say,#over,#title`, shoot at 2400x1680, crop 1860x1302 from (150,10), save as `assets/arcade/evergroove.webp` at 800x560 and update the card's `?v=` hash.
- Saves in localStorage, all prefixed `evergroove-`: `best`, `best-vinyl`, `crate`, `diff`, `mute`, `calm`, `seen`, `skin`.

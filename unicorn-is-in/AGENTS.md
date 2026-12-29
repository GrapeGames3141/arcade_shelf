# The Unicorn Is In (`unicorn-is-in`)

Pet store and vet game for children from about four, touch first. The unicorn is the vet: "her horn does whatever your finger does." One self-contained file: hand-written WebGL (2, or 1 on old tablets), and every model, coat, picture, noise and tune is made in code, only the voices are a small recording (`tools/voices.py`). No external files, no real money, no timer, no way to lose. A line at the top says in words what to do now, and a hand shows it to children who cannot read yet. Edit `unicorn-is-in.html` directly. Sections are headed `// ------ what it is`. Not to be confused with `unicornmeadow`, a different game.

## How it plays
- An empty house on a small floating island. First the player puts down table, counter and basket and picks a wall, then taps the big yellow button "Open the store" (`onward`, which flips the door sign with `openDay`). Until the first animal has come there is nothing else to spend coins on.
- 3 to 6 visitors a day arrive on a cloud and wait for ever: `sick` (a family brings its pet), `stray` (moves into the store once it is well), `adopt` (wishes for one of the residents, the player drags it over). Then evening, moon button, everybody goes to bed (`goodNight`), the roof closes, the photos of the day hang on a string, sun button, next morning.
- New kinds come by day (`NEWON`): puppy, kitten, bunny 1, duckling, guinea pig 2, hedgehog, lamb 3, turtle, parrot 4, a dragon egg on day 5, dragons from day 6. Every ten adoptions bring a party (`partyDue`).
- Coins: care pays 3 plus 2 for each job (egg 8, check-up of a resident 1), an adoption 7, or 9 if the pet is happy. Prices are in `FUR`, the first home of each kind is free, growing costs `GROW`.
- `S.step` leads through the first two days: 0 three things, 1 a wall, 2 the door, 3 puppy with a thorn, 4 kitten to wash, 5 first adoption, 6 the moon, 7 the first toy, 9 free play. Every step shows one hand (`HAND`), one sentence (`goal`) and only the buttons it needs. A new feature must not appear before step 9.

## Nobody may wonder what to do
The first version was played like this: decorate until the coins are gone, and nothing happens. So:
- `goal` has a sentence for every moment, shown in `#goal` at the top (`undefined` keeps the last one while something goes on, `null` hides it). A new job in `WORK` needs its sentence in `TODO`, a new state of the store one in `goal`.
- What comes next is the yellow button with words (`dressNext`): in the bar, and over the tray as long as the store is closed. With hardly any coins left (`poor`) button, sentence and hand all point there.
- `trayHud` keeps prices and "too dear" right after every purchase.
- `howTo` explains the game in four pictures, once at the start (`S.told`) and from the settings.
- A day that was left in the middle (`S.on`) begins again, or the egg of day 5 would be lost. A family whose wish can no longer come true picks another pet or goes home.
- `tools/play.mjs lost` plays like somebody who only shops. Run it after every change to money, buttons or steps.

## Sound: cute, never frightening
The first voices were buzzing tones, low, trembling and in a big echo. Players found them terrifying. So:
- Voices are calls and small words, spoken by an open speech model (Kokoro) and pitched up. `tools/voices.py` writes the recording (`<script id="talk">`) and its table (`WORDS`). A new animal needs its lines there: `happy`, `hi`, `sad`.
- `voice(a, mood, idle)` lets them speak one after the other, never all at once. `idle` is for what animals do by themselves: softly, and only when it is quiet.
- No sawtooth waves, nothing below about 130 Hz, no tone that goes on and on, no echo, and no bells for the melody (a slow music box sounds haunted). Noises use `pk`, `dg` and `inKey`, which stay in the key of the tune.
- Nobody could listen while this was made. All sounds were rendered with an `OfflineAudioContext`, and two CLAP models (`laion/clap-htsat-unfused`, `laion/larger_clap_general`) compared them with pairs such as "the voice of a cute little cartoon creature" and "the voice of a scary monster". On that scale of 100 the voices went from 62 to 75 (the lowest from 50 to 69), noises from 73 to 82, water, dryer and magic from 17 to 68, music from 76 to 82. What children and parents say counts more.

## Map of the file
| part | what |
|---|---|
| `<script id="forge">` | number crunching without DOM or WebGL: `skin` (shapes that flow together like clay), `KINDS` and `COATS` (animals), people, `FUR` (everything for the store), tools, houses, the island. `MAKE.*` returns plain arrays. The same text is the source of the background workers, so nothing in it may touch the page |
| `<script>` | renderer (fur in shells, one shadow map, stencil lens) · `want`/`need`/`ready` (ask the workers for a model) · `Critter` (bones, moods, walking) · mane · walls, sky, letters · sparkles · buttons, cards, pictures of models · sound · store · day · vet · building · night and party · cameras, fingers, first steps, frame |

- `MODE` is `title`, `store`, `vet`, `build`, `style` (mirror) or `night`. One tile is one unit, animals in the store are drawn at `PS`.
- `S` is the save (localStorage `unicorn-is-in`): `furn` things with tile and quarter turn, `box` things put away, `pets` residents, `album` everybody who was helped or adopted, `uni` her looks, `look` the house. `load` fills missing fields and drops unknown things, so old saves keep working. Never rename an id in `FUR` or `KINDS`.
- A new illness is an entry in `ILL` (its picture and jobs) and a job in `WORK`: `tools` that lie ready now, `use` for every moment the finger is down, `at` for where the hand points, `p` from 0 to 1.
- A new thing for the store is an entry in `FUR`; `use` in the store section says what a pet does with it.

## Things that are easy to break
- **One story per pet.** What a creature does is a `function*` started with `run`. `free(p)` ends its story, `does(p, g)` starts another one and goes back to normal life afterwards. Never write `p.job` inside a story: two stories pull at one body.
- "A moment later" is `later(f, ms)`, never `setTimeout`: game time stops with the tab and in tests.
- Buttons count when the finger lifts, not on `click`: small fingers slide.
- The tool floats 46 px above a finger (`F` in the test tool), otherwise the hand hides it. A mouse has no such gap.
- The Arcade Shelf home tab sits on the left edge, half way up. Keep that place free.
- Lids: eyes at the side of the head look angry unless the lid leans the other way (`K.eyes.out` in `Critter.update`). Look at every mood of a new animal from the front.
- Fur: eye sockets step back behind the rim, or hair grows into the eyes. `dens` and `fur` belong together; too thin and the shells become dots.
- Slow tablets: `quality` lowers resolution and shells by itself. Models for the table (`lod 1`) are worked out in the background while the visitor walks in.
- WebGL 1 (old tablets) refuses smaller copies of a picture whose sides are not 2, 4, 8 …: it turns black. `texture` stretches it. Run a part with `OLD=1` after touching the renderer.
- Emblem of the vet: heart or paw, never a red cross (protected sign).

## Tests
- `?test` shows errors and never saves, `&keep` saves anyway, `&seed=5` fixes chance. `G={stop:1}` in the console stops the clock, then `step(1/30)` and `draw()`.
- `tools/play.mjs` plays with real pointer events, from the very first tap; its first lines list the parts. Run `first`, `lost`, `care` and `build` at 390x844, 844x390 (both `TOUCH=1`) and 1280x800 after a change, `days 3` after touching the day, `rest`, `night`, `toys` and `save` after touching those.
- Lobby card: no buttons, no people, blue wall (`look.wall` 4), the vet table at 0.1/0.62 with puppy, kitten and bunny sitting on it (`lod 1`), the unicorn behind it bending her head, horn stream to the puppy, eye 0.08/1.6/4.9, looking at 0.08/1.06/0.2, field of view 22.5. Shot at 1600x1120, saved as `assets/arcade/unicorn-is-in.webp` at 800x560. Update the card's `?v=`.

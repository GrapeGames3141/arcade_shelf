# The Unicorn Is In (`unicorn-is-in`)

Pet store and vet game for children from about four, touch first. The unicorn is the vet: "her horn does whatever your finger does." One self-contained file: hand-written WebGL (2, or 1 on old tablets), and every model, coat, picture, noise and tune is made in code, only the voices are recordings (`tools/voices.py`). No external files, no real money, no timer, no way to lose. A line at the top says what to do now, the unicorn reads it aloud, and a hand shows it. Edit `unicorn-is-in.html` directly. Sections are headed `// ------ what it is`. Not to be confused with `unicornmeadow`, a different game.

## How it plays
- An empty house on a small floating island. First the player puts down table, counter and basket and picks a wall, then taps the big yellow button "Open the store" (`onward`, which flips the door sign with `openDay`). Until the first animal has come there is nothing else to spend coins on.
- 3 to 6 visitors a day arrive on a cloud and wait for ever: `sick` (a family brings its pet), `stray` (moves into the store once it is well), `adopt` (wishes for one of the residents, the player drags it over). Then evening, moon button, everybody goes to bed (`goodNight`), the roof closes, the photos of the day hang on a string, sun button, next morning.
- New kinds come by day (`NEWON`): puppy, kitten, bunny 1, duckling, guinea pig 2, hedgehog, lamb 3, turtle, parrot 4, a dragon egg on day 5, dragons from day 6. Every ten adoptions bring a party (`partyDue`).
- Coins: care pays 3 plus 2 for each job (egg 8, check-up of a resident 1), an adoption 7, or 9 if the pet is happy. Prices are in `FUR`, the first home of each kind is free, growing costs `GROW`.
- `S.step` leads through the first two days: 0 three things, 1 a wall, 2 the door, 3 puppy with a thorn, 4 kitten to wash, 5 first adoption, 6 the moon, 7 the first toy, 9 free play. Every step shows one hand (`HAND`), one sentence (`goal`) and only the buttons it needs. A new feature must not appear before step 9.

## More rooms (from step 9 on)
- The house grows upwards. Each storey is a room with its own theme (`ROOM`: garden, water, play, star, cuddle), its own wall, floor and balcony, and one big thing that belongs only to it (`FUR` entries with `gift`). Every theme can be built once, prices by order in `ROOMP`. Buttons at the right edge (`panel`) are the lift, the "+" with the price builds (`pickRoom`, `buildRoom`: the roof lifts, the storey floats in on clouds).
- All floors have the size and the door of the store, so walking and placing work everywhere. `FL` is the floor we are on and always lies at height 0. `S.furn` is the list of **this floor**, `BASE` the store's, `S.rooms[i].furn` the others: save, grow and search with `listOf` or `withFloor`, never with `S.furn` alone. `d.r` says where a pet lives, `LIVE` are only the pets of this floor.
- Upstairs, time stands still in the store: `toFloor` puts its stories, guests, clouds and bubbles into `PARK`. Whoever starts something for the store from upstairs uses `inStore`.
- Six beds to a floor (`PLACES`), and any animal may live anywhere. Button with the paw: in the open store three animals a day that need a home (`orphans`, each with one sentence of its story), upstairs "who moves in" (`whoMoves`). A stray that is well asks where it shall live (`askRoom`). A pet from upstairs that a family wishes for comes down by itself (`comeHere`).
- Every morning up to two pets in a room have a little wish (`d.w`: food, a game, a cuddle), shown as a bubble, for two coins. Nothing bad happens if nobody comes.
- From outside, curtains, floors and patterns of the other storeys are left out (`inside` in `towerList`), or five rooms are too heavy for a tablet.

## Nobody may wonder what to do
The first version was played like this: decorate until the coins are gone, and nothing happens. So:
- `goal` has a sentence for every moment, shown in `#goal` at the top (`undefined` keeps the last one while something goes on, `null` hides it). A new job in `WORK` needs its sentence in `TODO`, a new state of the store one in `goal`.
- What comes next is the yellow button with words (`dressNext`): in the bar, and over the tray as long as the store is closed. With hardly any coins left (`poor`) button, sentence and hand all point there.
- `trayHud` keeps prices and "too dear" right after every purchase.
- `howTo` explains the game in four pictures, once at the start (`S.told`) and from the settings.
- A day that was left in the middle (`S.on`) begins again, or the egg of day 5 would be lost. A family whose wish can no longer come true picks another pet or goes home.
- `tools/play.mjs lost` plays like somebody who only shops. Run it after every change to money, buttons or steps.

## Voices: cute characters, real sentences
The first voices were buzzing tones ("terrifying"), the second were pitched-up calls such as "yip yip" ("the words aren't real, make it sound like people so kids can understand"), the third natural but flat ("make the voices cute, they sound robotic"). So:
- Every voice is a cute, lively cartoon character that says a whole, simple sentence in clear words. No babble, no single short words ("Ouch!" alone was not understood, "Ouch, please be gentle!" is). Never make a voice higher or slower afterwards: that is what sounds like a machine.
- `tools/voices.py` speaks them with Qwen3-TTS and writes one small MP3 for each sentence into the element `#talk`. The voices belong to nobody: each was invented from a description in `WHO`, and its clip in `tools/voices/` keeps it the same. Every sentence is spoken three times. Of the takes that speech recognition hears word for word, the one with the liveliest melody stays. It needs about two hours and 7 GB of memory for everything, a minute for a new sentence, and it goes on where it stopped.
- The unicorn reads the line at the top (`read`), again when it is tapped, and again when nothing happens for a while. After the fifth time she waits until the child hesitates. She also reads the cards `howTo` and `naming`, and the big words of `say` (third value: what to say instead, `''` for nothing).
- What is shown is what is said: the text is cut into sentences, and each one is looked up in `#talk` (only the letters count). **A new or changed sentence goes into `READ` in `tools/voices.py`, a line of customers or animals into `PHRASES` in the game, then run the tool.** Sentences with a digit are skipped, so write small numbers as words. The robot reports every sentence without a recording (`MUTE`).
- `#talk` stands at the very end of the page (7 MB), so the game starts while it is still on its way. `unpack` reads it only when the page is complete: a child that taps Play earlier hears the voices a little later, not never.
- There are many lines, so nobody hears the same one twice in a row: `linesFor` collects what fits the mood (everybody's lines in `pet` and `adult`, those of one voice in `pet1`, `pet2`, `woman`, `man`, and in small talk those of one kind of animal), `freshOf` takes the one that was not heard for the longest time. `chat` lets a waiting family, a pet or the unicorn (a fact about animals) say something in a quiet moment. A mood without lines falls back to the one in `LIKE`.
- `speak` puts sentences into a queue, `talkStep` plays them one at a time, `hush` takes back what is no longer true. Customers speak first, then the instruction. On the table an animal may interrupt an instruction, because the child is already doing it. `voice(a, mood, idle)` picks a line; `idle` is small talk, only after 7 quiet seconds, and softly. Music and noises step back while somebody speaks.
- Nobody could listen while this was made, so it was measured. A speech recognition model (`openai/whisper-base.en`) wrote down every recording: 198 of 210 came back word for word, the rest only with another sigh, giggle or hello ("Whee" as "Wee") and once "a" for "the". Of 269 sentences that came later, 262 were heard word for word. Do that again for new lines, and reword what is misheard: "this guinea pig" was heard as "this skinny pig", "Rub it gently" as "Rabbit gently". A sound model (CLAP) compared every voice with "a cute cartoon character" and "a robotic text to speech voice": the unicorn went from 29 to 72 of 100, animals from 37 and 55 to 73, the child from 58 to 71, the woman from 29 to 59, the man from 20 to 36.

## Other sounds: cute, never frightening
- No sawtooth waves, nothing below about 130 Hz, no tone that goes on and on, no echo, no made-up singing, and no bells for the melody (a slow music box sounds haunted). Noises use `pk`, `dg` and `inKey`, which stay in the key of the tune.
- All sounds were rendered with an `OfflineAudioContext` and compared by two CLAP models (`laion/clap-htsat-unfused`, `laion/larger_clap_general`) with pairs such as "cute" and "scary". What children and parents say counts more.

## Map of the file
| part | what |
|---|---|
| `<script id="forge">` | number crunching without DOM or WebGL: `skin` (shapes that flow together like clay), `KINDS` and `COATS` (animals), people, `FUR` (everything for the store), tools, houses, the island. `MAKE.*` returns plain arrays. The same text is the source of the background workers, so nothing in it may touch the page |
| `<script>` | renderer (fur in shells, one shadow map, stencil lens) · `want`/`need`/`ready` (ask the workers for a model) · `Critter` (bones, moods, walking) · mane · walls, sky, letters · sparkles · buttons, cards, pictures of models · sound · store · day · vet · building · night and party · cameras, fingers, first steps, frame |

- `MODE` is `title`, `store`, `vet`, `build`, `style` (mirror), `night` or `raise` (a storey arrives). One tile is one unit, animals in the store are drawn at `PS`.
- `S` is the save (localStorage `unicorn-is-in`): `furn` things with tile and quarter turn, `box` things put away, `pets` residents, `rooms` the storeys above the store, `album` everybody who was helped or adopted, `uni` her looks, `look` the house. `load` fills missing fields and drops unknown things, so old saves keep working. Never rename an id in `FUR`, `KINDS` or `ROOM`. Only `packed()` may be written: things and pets point at each other while they are in use, and saving them as they are fails without a word.
- A new illness is an entry in `ILL` (its picture and jobs) and a job in `WORK`: `tools` that lie ready now, `use` for every moment the finger is down, `at` for where the hand points, `p` from 0 to 1.
- A new thing for the store is an entry in `FUR`; `use` in the store section says what a pet does with it.

## Things that are easy to break
- **One story per pet.** What a creature does is a `function*` started with `run`. `free(p)` ends its story, `does(p, g)` starts another one and goes back to normal life afterwards. Never write `p.job` inside a story: two stories pull at one body.
- "A moment later" is `later(f, ms)`, never `setTimeout`: game time stops with the tab and in tests.
- Buttons count when the finger lifts, not on `click`: small fingers slide.
- The tool floats 46 px above a finger (`F` in the test tool), otherwise the hand hides it. A mouse has no such gap.
- The Arcade Shelf home tab sits on the left edge, half way up. Keep that place free.
- Lids: eyes at the side of the head look angry unless the lid leans the other way (`K.eyes.out` in `Critter.update`). Look at every mood of a new animal from the front.
- Teeth are painted with the mouth (`uTeeth` in the shader), so they hang from the lip in every mood. The mouth fades where the face turns away, or it sticks out beyond the muzzle. Dirt keeps clear of it.
- Long ears are one flat oval with `in:1`, which makes the inside pink. Look at a new animal in `sit`, `shy`, `joy` and `sleep`, from the front and from the side.
- Fur: eye sockets step back behind the rim, or hair grows into the eyes. `dens` and `fur` belong together; too thin and the shells become dots.
- Slow tablets: `quality` lowers resolution and shells by itself. Models for the table (`lod 1`) are worked out in the background while the visitor walks in.
- WebGL 1 (old tablets) refuses smaller copies of a picture whose sides are not 2, 4, 8 …: it turns black. `texture` stretches it. Run a part with `OLD=1` after touching the renderer.
- Emblem of the vet: heart or paw, never a red cross (protected sign).

## Tests
- `?test` shows errors and never saves, `&keep` saves anyway, `&seed=5` fixes chance. `G={stop:1}` in the console stops the clock, then `step(1/30)` and `draw()`.
- `tools/play.mjs` plays with real pointer events, from the very first tap; its first lines list the parts. Run `first`, `lost`, `care` and `build` at 390x844, 844x390 (both `TOUCH=1`) and 1280x800 after a change, `days 3` after touching the day, `rest`, `night`, `toys` and `save` after touching those, `rooms`, `homes` and `tower` after touching floors, furniture, pets or the save.
- Lobby card: no buttons, no people, blue wall (`look.wall` 4), the vet table at 0.1/0.62 with puppy, kitten and bunny sitting on it (`lod 1`), the unicorn behind it bending her head, horn stream to the puppy, eye 0.08/1.6/4.9, looking at 0.08/1.06/0.2, field of view 22.5. Shot at 1600x1120, saved as `assets/arcade/unicorn-is-in.webp` at 800x560. Update the card's `?v=`.

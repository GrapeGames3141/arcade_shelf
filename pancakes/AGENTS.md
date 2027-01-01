# Pancakes My Way (`pancakes`)

A pancake kitchen for children from about four, touch first. Mix the batter, pour it in any shape, set the egg timer, flip, and decorate. A girl asked for it, because "other games restrict where the items go when decorating a pancake". One self-contained file: hand-written WebGL (2, or 1 on old tablets), every model and picture is made in code, only the voices, the music and the kitchen noises are recordings. No external files, no money, no locked toppings, no way to lose. Edit `pancakes.html` directly.

## What must stay
- **Nothing ever snaps to a place, and nothing jumps back.** A thing lies exactly where it was put: on the pancake, beside it, on the plate, on the wooden board, on top of other things. It can be moved, turned, stretched, copied and given to the hen. Whatever is on the board when the bell rings gets served and photographed.
- An order says only **what** a guest would like, never where (`WISH`, `checkOrder`). If something is missing, the guest says so once; the second ring of the bell serves it all the same, and every guest is happy in the end.
- **Burning is possible and never a failure.** The dial has pictures from light to dark. After the ding it bakes on at a quarter of the speed: a golden pancake gets dark after about half a minute (`hi` 17, the line at the top warns) and is burnt after about 45 seconds (`hi` 21). Whoever sets the dial to very dark gets a burnt one at once. A burnt pancake can be decorated and served ("crunchy!"), or the hen takes it.
- **A colour never goes away.** More stirring makes it stronger and more even, never paler; flour and milk do not wash it out; the pan, the fire and the plate keep what the bowl shows. Every drop changes something one can see.
- **Colours mix as in a real paint box** (red and yellow make orange, blue and yellow make green), in the bowl only. On the pan and with sauces they do not mix: a picture stays a picture. There are bottles for red, yellow, blue, white and black and no others: whoever wants green has to make it. The sum at the top shows exactly the drops that are in the bowl, and Dot says exactly that. No colour is wrong. She tells the answer only after the stirring ("What color will it be?").
- Guests are animals. Nobody has to read: Dot the hen says every line, pictures show every wish, a hand points after a pause.
- All toppings are there from the first minute. A present after every second happy guest brings only extras: plates, hats for Dot, a tablecloth, lights (`REWARDS`).

## How it plays
- `play('free')` or `play('cafe')`. Three places, side by side (`go`, `GX`): bowl, pan, plate. The yellow button is always the next step (`nextStep`), the line at the top says what to do (`goal`; `undefined` keeps the last words, `null` hides the line). A new state needs its sentence in `goal`.
- Café: the bell calls a guest, the wishes appear as pictures in a bubble (`ticket`), two wishes at the start, up to four later. Four guests make a day, then a party with the four photos on a line. The next guest gets dressed early (`prepare`), so that nobody waits.
- Free play: the same kitchen without orders. Somebody comes to eat when the bell rings.
- `S` is the save (`localStorage`, key in `KEY`): presents, album of the last 24 plates, step of the first help.

## The parts, in the order of the file
1. `#forge` (also runs in workers): the mesh tools and animals of `unicorn-is-in`, the hen (`COATS.hen`, `KINDS.hen`), toppings (`TOP`, `MAKE.top`, every one with a `relief`: its heights from above and below), kitchen (`MAKE.bowl`, `pan`, `plate`, `garden` …).
2. Drawing and light from `unicorn-is-in`; `food` and `soup` shaders.
3. The turntable `BD`: `settle` lays everything down again in the order in which it was put there. `HM` is the height of what lies there, `rest` finds height and slope of a thing, `raise` adds it to the ground. Thin things that stand (`STICK`: candles, flags) are stuck in. Takes about 4 ms for 20 things.
4. Sauce: a thin layer of liquid on a grid (`ST` height, `SP` powder, `SCOL` colour). `pour` adds, `flowStep` lets it run downhill, `wetUp` gives it soft, thick edges. Cream drawn with a finger is a mesh (`ropeOf`); a short tap gives one dab of anything.
5. Batter in the pan (`GH`) is a grid, too: draw it by hand or stamp a shape, and what touches becomes one `Cake`, with holes and all. Each side has its own baking time `lv`, which browns it; coloured batter only gets a deeper shade of its own colour (`dy`, `dk`, `wm`).
6. Bowl: each ingredient is a stain that the whisk pulls apart until all is one colour (`MIX`). Every spot holds five numbers (`CH`: red, yellow, blue, black, tone of the plain batter), and from the first stir on all of them move towards `MIX.T`, the finished mix.
7. Paint box: `mixAt` turns the five numbers into a colour by interpolating between hand-picked colours (`BOX1`, `BOXK` with black, `TONE`), because adding up red, green and blue light gives mud; `SHADE` is the same as a table for the bowl, which asks for 7000 spots per picture. `MIX.c` counts the drops, three of a colour at the most (`oneDrop`). `HUES` are the 30 colours with a name: recipe, sentence, and which wish it fulfils. `hueId` finds the name of a mix, `lacks` says which colour is still missing for a wish (`null`: the bowl has to be emptied), `sumOf` draws drop + drop = pancake. `colors` is the wheel "My colors"; what was mixed once is in `S.found`.

## Screens
Upright: the shelf is at the bottom. Wide (`flat`, 12:10 and up): it is a column at the right, so that the plate can be big. `view` fits the camera around what matters in the free part of the screen. Keep the left edge half way up free: the site puts its house button there.

## Sound
- Voices: `tools/voices.py` speaks the hen's lines (`READ`) and the guests' (`PHRASES` in the game) with Qwen3-TTS (Apache 2.0), the same cute voices as in `unicorn-is-in`; read the rules for voices there. What is shown is what is said: a new or changed sentence needs a recording, and the robot lists those without one. `#talk` and `#sounds` stand at the end of the page (8 MB); `unpack` reads them only when the page is complete, so that an early tap on Play does not silence the whole visit.
- Music and kitchen noises: `tools/sounds.py`, all CC0 from OpenGameArt.org. Music by heartade and Tarush Singhal; noises by bretbernhoft, isaiah658, StarNinjas, cogitollc, TinyWorlds, bart, Dub and PWL. They are named in the settings. Cheerful and light only: nothing low, buzzing or echoing, no sad music box.

## Test
`node pancakes/tools/play.mjs cafe 5`, `free`, `color`, `wish`, `burn`, `wild 3`, `save` (see the top of the file), at 412x823 and 844x390 with `TOUCH=1`, 1280x800, and once with `OLD=1`. It plays with real taps, checks that no button is covered or too small, and that the game always goes on.

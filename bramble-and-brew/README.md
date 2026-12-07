# Bramble & Brew

A warm, candlelit potion-shop game in one self-contained HTML file: [bramble-and-brew.html](bramble-and-brew.html). Normal play is a WebGL2 apothecary built in code, with the original Bramble & Brew customer portraits and herb paintings embedded as WebP. With no WebGL2 (or `?gl=0`), the earlier flat DOM, SVG and Canvas layout plays the same game. No libraries or network requests.

## Play loop

Read the villager's request and the brew named on the ticket → choose two or three herbs → fill the cauldron → brew → bottle (decant) → serve → the customer reacts, and you earn points, a streak and tips → the next customer arrives. A shift lasts five minutes, or three in the *Short shifts* setting. It ends with a summary, your best score and the shop improvements you can buy.

- **Mouse / touch:** tap a jar, or drag it into the cauldron. Use the Brew, Bottle/Serve, Undo and Rinse buttons, or drag the finished bottle onto the customer. Tap the ticket for the recipe book.
- **Keyboard:** `1`–`9` add jars from the current shelf. `Q` / `E` (or the on-screen Shelf and Rafters tabs) switch shelves; `Tab` moves keyboard focus as usual. `B` brews. `Enter` bottles and then serves. `Space` serves or skips a short animation. `U` / `Backspace` undoes. `X` rinses. `R` opens the book. `P` / `Esc` pauses.
- The game pauses on tab blur. Save data (recipe discoveries, hints, owned herbs, challenge progress, coins, upgrades, best shift, settings) lives in `localStorage` key `bramblebrew.save.v1`. Pause → *Reset all progress* clears it. *Calm motion* stills candles, steam and movement, and follows `prefers-reduced-motion` on first run.
- The layout is one column in portrait (counter, cauldron, shelf) and two columns on wide screens.

## Adapted from the Bramble & Brew Godot project

Source: `E:\AI Projects\games\bramble-and-brew`. Nothing there was modified.

- **Data (`src/data/recipe_library.gd`):** all 17 ingredients with their names, colours and descriptions; all 32 recipes with their request lines, exact ingredient sets, signature colours, surface and steam descriptions; the nine customer personalities with their correct and wrong reactions and harmless transformation creatures; and the eleven sequential challenges with order recipe, prerequisite, reward herb and patience multiplier.
- **Rules (`src/domain/game_rules.gd`):** unordered complete-set matching that rejects duplicates, the averaged intermediate colour, stable versus unstable classification, `100 + 25 × streak` scoring, ownership filtering of recipes, and challenge eligibility.
- **Shift (`src/domain/shift_state.gd`):** the phase machine (simmering → staged → brewing → stable or unstable → decanting → rack → sill → drinking → reaction, or transforming → transformed → reverting → next order). Patience drains only in interactive phases. It also keeps closing time that lets a service in progress finish, one challenge unlock per shift, a challenge every third order when eligible, no immediate repeat of a recipe, the shuffled customer cycle, discovery the moment a stable brew settles, and skippable presentations.

Browser additions: code-drawn jars, herbs, bottles and nine expressive customers (neutral, impatient, drinking, happy, relieved, disappointed, dizzy, mad, mildly sick); a cauldron whose surface animation follows each recipe's surface words; a recipe book with progressive hints (one ingredient shown, plus one more after each miss); a guided first order; tips and coins with three shop upgrades (Wind Chime, Copper Ladle, Herbalist's Notes); a calm-motion setting and short shifts.

## Test hooks

- `?test` exposes `window.BREW` (`manual`, `step`, `stage`, `brew`, `serve`, `undo`, `rinse`, `play(correct)` and more).
- `?shot=brew|settled|rack|happy|poof|book|end|ui&recipe=<id>&who=<id>` poses a frame (HUD hidden except `ui`) for the lobby card and review stills.

## Realistic 3D shop (normal play)

- **Room:** an eye-level apothecary built from code. Plastered stone walls with mortar, plank floor, ceiling beams, a mullioned window onto a dusky village with moon, stars and lit cottages, wall shelves of tinted glass bottles, herb bundles hanging from the beams, and a thick wooden counter with an overhanging top and panelled front.
- **Light:** four or five beeswax candles and the hearth fire are flickering point lights with inverse-square falloff, plus faint cool moonlight from the window. Iron picks up a firelit rim, wax glows near the flame, and soft contact shadows sit under the jars, candles, cauldron and customer.
- **Cauldron:** a lathe-turned cast-iron pot with a rolled lip and an inner wall, so its thickness shows, on a tripod over hearth stones (or on a brazier in the phone layout). Inside, the liquid surface swirls in the brew's colour with the recipe's surface motif (spiral, rings, sparks, petals) and rising bubbles, with an iridescent sputter when unstable. Steam, embers and flames are animated.
- **Glass:** jars and the finished potion bottle are lathe-turned glass with Fresnel edges and sharp candle glints. Each jar holds the original painted herb, and the decanted bottle holds the brew's colour.
- **Customers:** the nine original portraits for each mood (neutral, impatient, pleased, their personal bad reaction, drinking) and their own transformation creature. They stand waist-deep behind the counter, relit by the room lights with a warm rim, breathing slightly, and walk in and out between orders.
- **Layouts:** desktop and landscape show the customer at the counter, a front rack of nine jars and the cauldron at the right. Portrait shows the customer behind the counter, with a workbench in front holding the brazier cauldron and three shelves of jars. Jar buttons, drop zones, the ticket, the action bar and the shelf tabs are DOM elements projected onto the 3D objects, so tap, drag, keyboard focus and screen-reader labels keep working.

### Reused local source

- `E:\AI Projects\games\bramble-and-brew\assets\generated` (read only): `customers/*/<name>_<mood>_vNN.png` and `customers/villager_*` (Mara), plus `ingredients/*_vNN.png`, newest version of each. They are cropped to alpha and re-encoded as WebP (470 px portraits, 200 px herbs) by `E:\html games\work\hooked-bramble-20261206\realism-qa\support\build_bramble_assets.py`. The original art is the quality benchmark; no whole-screen backgrounds are used.
- `saltaquarium/parts/01-core.js`: the vector/matrix maths and `MB` mesh-builder pattern (extended with box and lathe).
- `experiments/procedural-demo/procedural-demo.html`: the `acesFit` tone map.

### Visual review pass (art-review.md)

- **Jar hit areas:** placement is cached per element, so rebuilt jar buttons are always re-projected (previously they collapsed to the top-left and Bramblebell's locked button stole clicks). Hit areas are clamped to the projected jar spacing and shelf-row spacing, so they never overlap and stay on screen.
- **Dialogs:** each dialog keeps its primary button visible at the bottom on small phones (sticky action row).
- **Materials and set:** dressed stone with crisp mortar and per-stone tone, shelf bottles with coloured contents, corks and parchment labels, and firelight on the iron only on the fire side. Small grounded props sit on the counter (mortar and pestle, a stack of books, a brass balance scale, a coin dish, loose herbs). Fill light is more balanced, and the customer stands higher so more of the person reads above the counter.

### High-resolution art and shelf fixes (third pass)

- **New art:** every customer portrait (nine people, five moods each), the nine transformation creatures and the 17 herbs were repainted at higher resolution by the Codex ImageGen worker. The original art served as reference so each character keeps their look, now with more natural proportions and real fabric, knit and skin texture. The sources are 1024x1536 (people) and 1024x1024 (creatures, herbs), stored in the shared library as jobs `ga-297` to `ga-309` (`F:\game assets\packs\characters\_srcramble`, `...\props\_srcramble`).
- **Embedding:** `E:\html games\work\hooked-bramble-20261206ealism-qa\supportuild_bramble_assets_hd.py` removes the magenta backdrop by unmixing it (alpha recovered and the colour cast subtracted from hair and edges, limited to background connected to the outside so plum cloth stays opaque). It crops each image and embeds it as WebP: portraits 720 px tall, creatures 460 px, herbs 340 px. Anything missing falls back to the original art. The game file is about 4.5 MB.
- **Shelf bottles:** the wall-shelf glass, contents, corks and labels now come from one shared list per bottle, so each cork sits in its own bottle's neck. Previously two random sequences drifted apart and corks floated beside the bottles.
- **Customers and creatures:** customers fade in quickly instead of looking see-through as they arrive. Transformation creatures are pet-sized and sit on the counter.

- **Shelf flicker and herb names:** the back-wall bottles are drawn before the customer, so a customer walking in no longer hides them. The jar buttons are built once and only rebuilt when the shelf page or owned herbs change; stage changes toggle classes in place. Herb names fit the space between jars, shrinking down to 8 px, and stay on screen. The camera widens on 4:3-ish landscape screens so the whole rack stays in frame.

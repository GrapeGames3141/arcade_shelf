# Lineage: design notes

A real-time life simulation after *Evolution: The Game of Intelligent Life* (1997, Crossover Technologies / Discovery Channel Multimedia / Interplay). Mechanics below follow published descriptions of that game (The Stack review, MobyGames, Wikipedia, GameSpot); names, art and numbers are our own.

## Original mechanics we mirror
- Real-time strategy on an isometric tile map; historical-style Earth or a random world; 360 million years, plus shorter scenarios (Paleozoic, Mesozoic, Cenozoic starts).
- You run a **clade**. Every creature icon on the map is one local **population** with a **Population bar** (works like hit points; fills when fed and splits in two when full, drains when starving) and a **Feeding bar**.
- Commands per creature: **Move, Stay, Attack, Clear**. A creature shows its species' optimal terrain, temperature and era.
- **Evolution points (EP)**: each living creature adds to its species' EP rate. EP are spent automatically in proportions you set per species on (1) feeding efficiency (diminishing returns), (2) combat ability against a named rival species (predators hit harder, prey resist), (3) speciation into a chosen child species. Speciation EP are wasted if a rival claims the target first.
- **Tree of life**: ~80 species, a polyphyletic tree (several routes to one species), each species owned by one clade at a time; extinct species can be claimed again.
- **Environment**: each species has an ideal terrain and temperature (survival per terrain); temperature matters more than terrain. Ocean and unsuitable tiles give no food so crossing them drains the bar; fast creatures (birds) cross more ocean.
- **Eras**: a species outside its era window gets a feeding penalty, softer for established populations. Plate tectonics move continents (mountains rise where they collide); climate shifts; mass extinctions and asteroid strikes arrive on a scripted-plus-random schedule; widely spread species recover.
- **Winning**: the first clade to evolve a **sapient species** ends the game and wins; in a game with rivals, the last surviving clade also wins. Score (milestones, biomass, diversity, +50% if sapient) is shown for everyone. Sapients are not just primates (Homo, Saurosapiens, Psittacisapiens, Elephasapiens, Corvisapiens).
- **Opponents**: 1 to 5 AI clades that expand fast, claim species and race you.

## Our adaptation (2026-12-15, user's picks)
- Realistic lit meshes (shadow map, depth-tinted water, HDR-style tone map), not splats; 3D tile map you can pan, zoom and rotate on desktop and phone.
- Tone: real-looking creatures with a dry nature-documentary narrator.
- Time: 1x is 0.1 My per second (about an hour for the full 360 My); pause, 1x, 2x, 4x, 8x.
- Starting choices: scenario (Full, Mesozoic, Cenozoic), number of rivals, difficulty, and one of several early starter species (exclusive: rivals take the others).

## Second pass (2026-12-15, after the user played version 1)
The user's verdict on version 1: stuff reproduces too fast, the interface and the graphics need work, it is not fun; games back then were much slower with more to tinker with. Asked what tinkering to add, the answer was none: work on the UX. Picked: about an hour a game, richer 3D, and an interface that is bigger, shows more, needs fewer taps and feels like 1990s Windows.

- Pace: half the time scale and a quarter of the growth rate; EP per population raised so evolution still keeps up with the eras.
- Fewer, bigger tiles (48 x 48), one large animal per population.
- Where we now differ from the 1997 game, and why: a species can leap past a rival's species (or one whose time is over) for the summed cost. Without it, two rivals could hold every gateway species and a clade sat at one species for the whole game.
- Interface: Windows 95 style windows. Creature Command (portrait, likes, how the land here suits it, bars, orders), Species (the three shares, with what it is evolving into first), a real Tree of Life diagram, Clades, Field Notes, World Map with a "where it can live" view. Docked panel with tabs on a phone.
- Fewer taps: tap the ground to move; "Whole species" orders; a warning button when a species is evolving toward nothing; attack and train buttons on a selected rival.

## Third pass (2026-12-18): graphics
The user asked to upgrade the graphics. No rule changes; everything is in the renderer.

- Creatures: each species is built from its body plan as a skeleton plus soft parts blended into one continuous skin (signed-distance blend, surface nets), skinned to the bones and animated: sprawling, erect and two-legged walk cycles, grazing, looking round, breathing, tail sway, swimming strokes, wing beats, fight lunges. Rigid extras ride on the bones: eyes, teeth, horns, frills, sails, plates, armour, tail clubs and spikes, tusks, trunks, ears, wings, flippers, flukes, crests, spears and clothing for sapient species. Hides keep their mottled, spotted, banded or scaly patterns, now continuous over the whole body. Three detail levels by distance.
- Plants between the camera and an animal thin out in a small circle around it, so animals stay visible in the Carboniferous forests.
- Clade markers: a thin ring in the clade colour instead of a solid disc; the selected animal gets a pulsing yellow ring and a rim glow.
- Post-processing: 4x multisampling, ambient occlusion (contact shadows under animals and plants, darker valleys when zoomed out), bloom on sun glints, fire and lava, era colour grading.
- Ground and water: sand ripples, mud with standing water, leaf litter, snow on flat ground, rock strata, darker hollows; sunlight caustics on shallow sea floors; surf lines, ragged shore foam and sun glitter on the water.
- Plants: leafy foliage with ragged edges and dappled shadows, fern fronds, grass tufts, feathery conifer tiers, forked scale-tree crowns. A ground-cover layer near the camera follows the eras (fronds before grasses, grass after about 66 Mya) and thins where animals graze. Far plants are drawn coarser to keep phones usable.

## Fourth pass (2026-12-21): realism and something to do
The user: "try again to make the graphics more realistic", and "fix anything you see on gameplay too, it's still kinda mid".

Graphics
- The look came from shapes and colours made in code. Now the ground, leaves, bark and hides use photo textures (openly licensed, `art/CREDITS.txt`), light is computed in linear high dynamic range, and plants are leaf cards on trunks instead of lumps.
- Creatures were rebuilt with proper body profiles, finer heads, fur and feathers, wrinkled hides, and natural colours.
- Windows show a photo of the actual animal instead of a drawing.

Gameplay: what was wrong
- Measured minute by minute, a player who accepted the game's suggestions could go 50 minutes without evolving anything: a rival took the same first species about ten seconds sooner, all points were lost, and nothing said what to do next.
- Between evolutions there was nothing to do and nothing to look forward to, and the ending was usually a points table.

What changed
- Evolving is a decision with pictures, and the new animal gets a short scene. Losing a race costs 20% and brings the choice back.
- Feeding spots, goals, first footprints on new land, warnings before disasters, raids on a rival that is about to win.
- The last 25 million years run at half speed. Most games now end with a thinking species.
- The short Cenozoic game no longer starts a rival one step from winning (Psittacus and Moeritherium were starters; Hesperornis and Gastornis replace them).
- The 1997 rules underneath are the same: populations, three shares of evolution points, one owner per species, climate, drift, extinctions.

## Fifth pass (2026-12-22): eras and gaps
The user, after playing: most creatures are "its era is over" despite evolving fast, also right after evolving; slow the time down. And: clear cuts in the models near the head, gaps in other parts.

- The calendar runs a quarter slower while evolution keeps its speed. Real fossil ranges are too short to play with, so each species has a working era of at least 50 million years, and whatever you evolve has at least 30.
- The label was also wrong: it said "its era is over" for animals that had arrived before their era, so evolving fast made it appear more. Being early now costs nothing.
- When a kind's time is over its herds turn into their living descendants. Old kinds no longer pile up.
- A clade of nothing but end-of-line species can branch off from its ancestors, and the game asks about the lineage that has a future.
- Necks: head and body are two meshes of different fineness that met edge to edge; they now overlap and bend together. Horns, tusks and fangs are single curved shapes. The ceratopsian frill stands up behind the head. Leaf-green dinosaurs are gone.

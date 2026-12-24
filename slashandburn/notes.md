# Slash & Burn: brief and decisions

**The owner's brief (2026-12-23):** a game fighting a plant invasion, with a Poison Ivy style boss, weapons that make sense for it (flamethrower, chainsaw, scythe, incendiary rounds) and upgrade card choices every so often. They asked for a pitch first, then said "build it".

**The core trick:** cutting is fast and safe but grows back. Burning is permanent, leaves ash, and spreads by itself. Cuttings dry in a few seconds and burn about twice as hot as live plants, so you mow a lane and light it.

## Picks Claude made from the pitch (all can change)
- **Camera:** tilted overhead, so you can see the green closing in and steer the fire. It also sets the game apart from Bug Splatter, Ashgrove and Marrowdeep, which are first person.
- **Tone:** a B-movie played with a straight face.
- **Both weapons at once:** scythe on the left button, burner on the right, no swapping. Later weapons take a slot each (blade slot: chainsaw; fire slot: rifle, weedkiller).
- **The villain** is the May Queen, an original folk-horror figure. Poison Ivy is a DC character and is not used.
- **The hero** is a county parks worker in a straw hat (Dot in the notes; the game never names her).

## Planned stages
| Stage | Twist | New weapon | Boss | State |
|---|---|---|---|---|
| 1 Cul-de-sac | bone dry, fire runs | weed burner | The Hedge | **built** |
| 2 Main Street | wind gusts, a gas station | chainsaw | kudzu wearing a city bus | idea |
| 3 Flooded park | fire barely holds | incendiary rifle | a giant lily that drags you under | idea |
| 4 The Maypole | everything regrows fast | weedkiller | the May Queen, through four seasons | idea |

The plan was to build stage 1 first and ask one question of it: is cutting and burning fun? Stages 2 to 4 wait for the owner's answer.

## Numbers that matter
Fire spread is the most sensitive number in the game (`GTUNE.spread`, 0.77). At 0.6 live plants hardly carry a fire. At 0.77 a fire takes the cut area plus a margin. Above about 0.83 it eats the whole street and the last root stands in an empty field.

## Owner's play notes (2026-12-23, evening) and what was done
- "Difficulty is a tad high": less damage taken, slower wind-ups, more healing, a softer retry after the first death. The boss is a fifth weaker.
- "Not sure how well third person will work on phone controls": two thumbs, no scythe button, burner aims itself, closer camera.
- "The waves feel just endless": two waves to a root (three on HARD), shown on screen, a rest between them, then nothing more. A third of the plants.
- "The husks are too hard to take down because the ground vines respawn too fast": ground round a root comes back about five times slower, husks are weaker and do not heal, and a beaten patch hardly grows.
- "Still a bit fast on the spawn rate of the other chomper things over time too": groups come 40% further apart, fewer at once late in the game, smaller waves.

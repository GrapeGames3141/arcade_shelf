# Hearthfire

A looping log fire that is simulated live, so it never repeats. Not a game, so it lives under `experiments/`. The owner promoted it to the arcade on 2026-12-15: it is a curated entry (`PROMOTED_EXPERIMENTS` in `tools/build-pages.py`) with its own lobby card and guide. One self-contained file, `hearthfire.html` (about 4 MB), no network use.

Edit `parts/*` and run `python build.py`. Never edit the HTML by hand.

## Files
- `parts/shell.html`: markup, styles, controls. Its `data-arcade-home` link replaces the standard home tab and is removed when the page runs anywhere but `experiments/hearthfire/`.
- `parts/shaders.js`: all GLSL (fluid steps, flame look, relighting, bloom, tone map, sparks).
- `parts/audio.js`: synthesised sound.
- `parts/main.js`: GL setup, fire moods, sparks, loop, quality tiers, controls. Tuning sits in `TUNE` and `SIZE`.
- `art/*.jpg`, `meta.json`, `logs.json`: the baked set. `bake/`: Blender Cycles scripts that make it (`sh bake/run.sh`, about 40 minutes on two cores).
- `test/shot.py`: headless frames. Test API `window.HF` (`step`, `render`, `power`, `setTier`, `burst`, `TUNE`, `SIZE`).

## How it works
- The stone, brick, logs, grate and coals are path-traced once from a fixed camera, with one light pass per flame region: A = left, centre, right; B = upper, coal bed, ember map; H = hue; E = dim room light. JPEGs are RGB with no chroma subsampling, encoded as (value / max)^(1/2.4), with the maxima in `meta.json`.
- The flames are four upright 2-D fluid sheets at different depths, side by side in one texture. Mask M holds what stands in front of each depth, so flames pass behind logs and grate bars.
- The average brightness of the flames in each region (last mip of a 64 px map) scales that region's light pass. The room therefore flickers with the actual flames.
- Gas burns down from 1 to 0 as it rises; that one number sets colour and where a flame ends.
- Randomness: a new seed each load, wandering strength per log, flare-ups, gas jets, flurries and pops. Audio pops also throw the sparks.

## Findings
- Gas can move further in one step than the burning strip is tall, which shows as horizontal bands. The `scal` pass takes the maximum of the source along each step's path.
- Turbulence noise must scroll upward at flame speed. Static noise averages out and flames go straight.
- 2-D fluid builds big sideways rolls. Extra horizontal drag plus an inward pull near the side walls keeps tongues upright.
- For a Cycles mask render with an emission override, set `emission_sampling='NONE'` or every triangle becomes a lamp and memory runs out.
- Render the bake in strips: a 2400 px frame with all passes ran near the memory limit.

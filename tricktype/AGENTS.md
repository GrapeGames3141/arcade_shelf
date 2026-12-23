# TrickType: agent notes

Side-view skateboard typing game: type a word before each obstacle to land its trick, keep the line alive with manuals, bank the score.
`tricktype.html` is the whole game (one file, no build step, nothing loaded from outside; the fonts are inlined). Test API: `window.TT`.

The picture was rebuilt in December 2026 (WebGL2 3D in place of the flat 2D canvas). **Typing rules, scoring, goals, difficulty numbers and
the save key `tricktype_html_v1` are the original ones.** Median bot scores (12 runs each) stayed within about 12 % of the old build and
the trick counts matched. Check that again after touching the rules or `updateRider`.

## Where things are (search for the `// =====` headers)
| section | what |
|---|---|
| data / save / audio | words, tricks, decks, colours, goals; `save`; synth music and sound |
| 3D core, shaders | GL helpers, the shared `Frame` uniform block (one JS list `FR` makes both the GLSL and the offsets), all shaders. Quality tiers are `QUAL` |
| mesh builder, painted textures | `MB` (static meshes), canvas atlas: signs, murals, posters, shop interiors, decks |
| people | `HB` = body parts as signed-distance functions, meshed at start-up with surface nets and skinned to 27 bones (23 to 26 are upper-arm twist bones). `buildBody`, `skinPose`, `ik3` (two-bone IK), `lockKit` (hair: `clump`/`tube` solid tapered locks, `lock` single ribbons) |
| Raven | her parts (`r_*`) and `RV` measurements. Dash is in `people`. The crowd uses the coarse versions of both |
| trick animation | `ANIMS` (flips), `GRABS`, `GRINDS` + `GRIND_BODY` (arms and lean per grind), springs, ragdoll |
| the city | 14 m chunks, five districts, `LANE` is the fixed 34-chunk loop. `solid()` marks places bystanders must not stand |
| effects | particles, rings, spline trails, fireworks |
| frame state, camera, passes | `camUpdate`, `render3D`, `post`, `riderFace` (expressions), `drawPeople` |
| world, HUD, bot, UI | rules (`update`, `startTrick`, `land`, `doBail`), 2D overlay, attract bot, menus, `portraits()` |

Scale: `U = .0234` m per game unit. Travel is +x, the camera sits at +z, y is up. `PX(gx, gy, z)` turns game units into overlay pixels.

## Two skaters
`save.char` is `raven` (default, from the original concept art: short choppy hair, spiked choker, cropped sleeveless hoodie, piercings) or
`dash` (cap, headphones, hoodie). The toggle is on the home menu and in the Garage. The hoodie colour is Raven's accent colour.

## Frame
shadow map -> mirrored ground pass (mip-blurred by wetness) -> main pass (HDR, 4x MSAA on High and Max) -> depth of field (High, Max) ->
bloom -> grade -> edge smoothing + grain. `Auto` starts at High (Medium on touch) and only ever steps down.

## Test API
`TT.TEST` flags: `freeze` (stop the loop), `noBlurPause`, `noAuto`, `gl` (log GL errors), `noHud`, `bot = {wpm, err, smart: true, next: 0, pending: null}`,
`studio = {a: angle}` (bind-pose turntable). `TT.start(diff)`, `TT.home()`, `TT.step(n, dt, draw)`, `TT.pose(anim, type, progress, grab)`,
`TT.CAM.shot = {yaw, pitch, dist, fov, ax, ay, fy, fx}`, `TT.CAM.night`, `TT.ev(code)`, `TT.booted`.
`python test/shot.py 1280 720 plan.json [touch] [q=low|medium|high|max]`, where the plan is a list of `[javascript, picture name or null]`.
In a session that teleports `G.r.x`, clear `G.obs` as well or the skater bails on the next obstacle.

## Findings worth keeping
- Hair as SDF capsules looked like wet clay, and flat ribbons looked like straw or a barcode. What reads as punk hair is about 100 wide
  overlapping solid locks (flattened tubes that swell and run to a point), each with thinner ones splitting off, laid in rows from the nape up
  with flicked ends. Light it along the real strand direction (gradient of the length coordinate `vD.w`), dye only the ends, and fade strand
  detail and rim light with `fwidth(vS)`: at game size one dark mass looks right and a glint per lock looks like noise.
- Elbows: the forearm's bend plane can sit 130 degrees from the shoulder's. Taking all of it at the joint wrings the skin, so it is spread over
  three upper-arm bones. Blend zones are quintic, tight behind the joint and wide in the crook, and the hinge bone is stretched in the bend
  plane (`mi`) so the corner keeps its depth.
- Faces: a cheek that undercuts even a little catches a hard black shadow under the eye. Keep it full below the cheekbone.
- Painted lid lines, liner, brows and lips in the skin shader must follow the same formulas as the lid and lip shapes in `r_head` / `head`.
- A radius table eased per span leaves terraces that show up as rings on necks and legs. Use a monotone cubic (`prof`).
- `abs(x)` in a face SDF creases the centre line (a cleft chin). Use `sqrt(x*x + 6.4e-5)`.
- Edge light on eyelids reads as spectacles at game distance. `eyeK` keeps it out of the sockets.
- Cyan board light on warm skin turns it green. The skin branch moves excess green into blue.
- Sleeveless clothes must take only a small share of the arm bone, or a raised arm lifts the vest like a wing.
- Brows, lips, lids, blinks and expressions are painted in the skin shader (`uEx` = blink, mouth open, smile, brows), so they stay sharp on the coarse crowd meshes.
- Resizing clears both canvases. `relayout` redraws in the same frame, otherwise the on-screen keyboard makes the game flash black.
- A glow sprite centred inside a body tints only the parts behind its plane, with a hard edge. Push auras behind the body (`CAM.Z`).
- Depth of field needs the full-resolution depth for its blur radius, or thin things against the sky crawl.

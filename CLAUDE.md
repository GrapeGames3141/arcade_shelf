# Claude instructions for `E:\html games`

Start every session by reading this file, the root `AGENTS.md`, and the target game's `AGENTS.md` when it exists. If Claude is opened inside a child folder, explicitly read `..\CLAUDE.md` and `..\AGENTS.md` first.

## Repository layout

The root repository uses branch `main` and has origin `https://github.com/GrapeGames3141/HTML-Games`. It tracks every game as ordinary files, so GitHub `main` holds all source and a fresh clone works as a plain monorepo. On this machine only, `appalachian-eagle` and `prism-swarm` retain their old nested repositories on `master`; they are not submodules. `ashgrove`, `splat`, `dustdevil`, `merlin`, `spearfish`, `firstlight`, `tricktype`, `deckvolution`, `guildmaster`, `empire-rush`, `aquarium`, `saltaquarium`, `woolrampage`, `kindred-crossing`, `popquiz`, `buzzwords`, `unicornmeadow`, `barncount`, `mathtricks`, `dailybrain`, `bramblebear`, `blindfire`, `flockfortress`, `backyard-open`, `shadowcabinet`, `ghostshift`, `critterpuzzles`, `nailit`, `dicebag`, `minipainters`, `paintgarage`, `gamenight`, `pizzashop`, `pourpuzzle`, `carnival`, `floppybird`, `heron`, `handscroll`, `redline`, `glowtrace`, `beatfeet`, `blockvale`, and `pinball` are root-owned game folders. Development prototypes live under `experiments/`; never auto-list them in the arcade or include them in the Pages build unless the user explicitly promotes one. Local commits are useful history, not an off-machine backup.

| Source game | Source file | Drive release copy |
| --- | --- | --- |
| Prism Swarm | `prism-swarm\prism-swarm.html` | `aliens.html` |
| Appalachian Eagle | `appalachian-eagle\appalachian-eagle.html` | `eagle.html` |
| Bug Splatter | `splat\splat.html` | `bughunt.html` |
| Ashgrove | `ashgrove\ashgrove.html` | `horror.html` |
| Splatcraft | `splatcraft\splatcraft.html` | none yet |
| Broadside | `broadside\broadside.html` | none yet |
| Buccaneer | `buccaneer\buccaneer.html` | none yet |
| Dust Devil | `dustdevil\dustdevil.html` | none yet |
| Castle Defense | `castle-defense\castle-defense.html` | none yet |
| Merlin's Tower Defense | `merlin\merlin.html` | none yet |
| Spearfish | `spearfish\spearfish.html` | none yet |
| First Light | `firstlight\firstlight.html` | none yet |
| TrickType | `tricktype\tricktype.html` | none yet |
| Deckvolution: Ascent | `deckvolution\deckvolution.html` | none yet |
| Slingshot | `slingshot\slingshot.html` | none yet |
| Ridiculous Wars | `ridiculous-wars\ridiculous-wars.html` | none yet |
| Heroes Sold Separately | `guildmaster\guildmaster.html` | none yet |
| Empire Rush | `empire-rush\empire-rush.html` | none yet |
| Axolotl Aquarium | `aquarium\aquarium.html` | none yet |
| Reef Aquarium | `saltaquarium\saltaquarium.html` | none yet |
| Wool Rampage | `woolrampage\woolrampage.html` | none yet |
| Mytharium | `mytharium\mytharium.html` | none yet |
| Lawnchair Aces | `lawnchairaces\lawnchairaces.html` | none yet |
| Kindred Crossing | `kindred-crossing\kindred-crossing.html` | none yet |
| Volcanic Island Walk | `experiments\procedural-demo\procedural-demo.html` | none yet |
| Pop Quiz | `popquiz\popquiz.html` | none yet |
| Buzz Words | `buzzwords\buzzwords.html` | none yet |
| Unicorn Meadow | `unicornmeadow\unicornmeadow.html` | none yet |
| Barnyard Count | `barncount\barncount.html` | none yet |
| Mitten Mountain | `mittenmountain\mittenmountain.html` | none yet |
| Quilt Hill Roll | `quilthill\quilthill.html` | none yet |
| Alley Knights | `alleyknights\alleyknights.html` | none yet |
| Cartastrophe | `cartastrophe\cartastrophe.html` | none yet |
| Math Tricks | `mathtricks\mathtricks.html` | none yet |
| Daily Brain | `dailybrain\dailybrain.html` | none yet |
| Bramble Bear | `bramblebear\bramblebear.html` | none yet |
| Blindfire | `blindfire\blindfire.html` | none yet |
| Flock & Fortress | `flockfortress\flockfortress.html` | none yet |
| Turkey Escape | `turkey-escape\turkey-escape.html` | none yet |
| Doorbusters | `doorbusters\doorbusters.html` | none yet |
| Sleigh Run | `sleighrun\sleighrun.html` | none yet |
| Peregrine | `peregrine\peregrine.html` | none yet |
| Pigeon | `pigeon\pigeon.html` | none yet |
| Fetch | `leaffetch\leaffetch.html` | none yet |
| Backyard Open | `backyard-open\backyard-open.html` | none yet |
| Shadow Cabinet | `shadowcabinet\shadowcabinet.html` | none yet |
| Ghost Shift | `ghostshift\ghostshift.html` | none yet |
| Staff Training | `stafftraining\stafftraining.html` | none yet |
| Cat Distribution System | `catdistribution\catdistribution.html` | none yet |
| Deep Rail | `deeprail\deeprail.html` | none yet |
| Tranq Safari | `tranqsafari\tranqsafari.html` | none yet |
| Salvage Run | `salvagerun\salvagerun.html` | none yet |
| Critter Puzzles | `critterpuzzles\critterpuzzles.html` | none yet |
| Nail It! | `nailit\nailit.html` | none yet |
| Dice Bag | `dicebag\dicebag.html` | none yet |
| Mini Painters | `minipainters\minipainters.html` | none yet |
| Paint Garage | `paintgarage\paintgarage.html` | none yet |
| Game Night | `gamenight\gamenight.html` | none yet |
| Pizza Shop | `pizzashop\pizzashop.html` | none yet |
| Pour Puzzle | `pourpuzzle\pourpuzzle.html` | none yet |
| Carnival | `carnival\carnival.html` | none yet |
| Floppy Bird | `floppybird\floppybird.html` | none yet |
| Heron | `heron\heron.html` | none yet |
| Handscroll | `handscroll\handscroll.html` | none yet |
| The Lantern Sea | `lantern-sea\lantern-sea.html` | none yet |
| Gecko Gulp | `gecko\gecko.html` | none yet |
| Anteater Slurp | `anteater\anteater.html` | none yet |
| Stitch & Script | `stitch-and-script\stitch-and-script.html` | none yet |
| Shatter | `shatter\shatter.html` | none yet |
| Chimera Counter | `chimera-counter\chimera-counter.html` | none yet |
| Emberwatch | `emberwatch\emberwatch.html` | none yet |
| Shear Genius | `sheargenius\sheargenius.html` | none yet |
| Redline 1K | `redline\redline.html` | none yet |
| Glow Trace | `glowtrace\glowtrace.html` | none yet |
| Floodwater Run | `floodwater-run\floodwater-run.html` | none yet |
| Nuts! | `nuts\nuts.html` | none yet |
| Hooked | `hooked\hooked.html` | none yet |
| Bramble & Brew | `bramble-and-brew\bramble-and-brew.html` | none yet |
| Beat Feet | `beatfeet\beatfeet.html` | none yet |
| Blockvale | `blockvale\blockvale.html` | none yet |
| Operation Blackout | `blackout\blackout.html` | none yet |
| Good Help | `goodhelp\goodhelp.html` | none yet |
| Permit Pending | `permitpending\permitpending.html` | none yet |
| Pinball Shelf | `pinball\pinball.html` | none yet |
| Spare Me | `spareme\spareme.html` | none yet |
| Astra 6.3 Test | `experiments\astra-6-3-test\astra-6-3-test.html` | none yet |
| Yeti, Set, Roll! | `yetiroll\yetiroll.html` | none yet |
| Pump & Chomp | `pumpchomp\pumpchomp.html` | none yet |
| Mochi’s Way Home | `mochi\mochi.html` | none yet |
| Lineage | `lineage\\lineage.html` | none yet |
| Block Quest Math | `blockquest\\blockquest.html` | none yet |
| Candlelight Lane | `candlelight-lane\\candlelight-lane.html` | none yet |
| Class Act | `classact\classact.html` | none yet |
| Formicarium | `formicarium\formicarium.html` | none yet |
| Lily Lasso | `lilylasso\lilylasso.html` | none yet |
| Find the Frog | `experiments\find-the-frog\find-the-frog.html` | none yet |
| Crown & Compass | `crown-and-compass\crown-and-compass.html` | none yet |
| Evergroove | `evergroove\evergroove.html` | none yet |
| Gaffer | `experiments\gaffer\gaffer.html` | none yet |
| Waggle | `experiments\waggle\waggle.html` | none yet |
| When Tanks Fly | `whentanksfly\whentanksfly.html` | none yet |
| Knightcycle | `experiments\knightcycle\knightcycle.html` | none yet |
| Marrowdeep | `marrowdeep\marrowdeep.html` | none yet |
| It Went Ping | `itwentping\itwentping.html` | none yet |
| Slash & Burn | `slashandburn\slashandburn.html` | none yet |
| Space Gunner | `space-gunner\space-gunner.html` | none yet |
| Escape from Mr. Pottlewick's Garden | `pottlewick\pottlewick.html` | none yet |
| Noon Sight | `noonsight\noonsight.html` | none yet |
| Cube Class | `cubeclass\cubeclass.html` | none yet |
| Plot Armor | `experiments\plotarmor\plotarmor.html` | none yet |
| Foam Friends | `foamfriends\foamfriends.html` | none yet |
| The Unicorn Is In | `unicorn-is-in\unicorn-is-in.html` | none yet |
| Jimbo's Jamboree | `jimbosjamboree\jimbosjamboree.html` | none yet |
| Pancakes My Way | `pancakes\pancakes.html` | none yet |

`experiments\Astra-demo\Astra-demo.html`, `experiments\demo\demo.html`, `experiments\procedural-demo\procedural-demo.html`, `experiments\art-demo\art-demo.html`, `experiments\rain-dragon-express\fable.html`, `experiments\aurora-slipway\aurora-slipway.html`, `experiments\astra-6-3-test\astra-6-3-test.html`, `experiments\\hearthfire\\hearthfire.html`, `experiments\\dawnbound\\dawnbound.html`, `experiments\\find-the-frog\\find-the-frog.html`, `experiments\\downhill\\downhill.html`, `experiments\\gaffer\\gaffer.html`, `experiments\\waggle\\waggle.html`, and `experiments\\knightcycle\\knightcycle.html` are explicitly curated nested arcade and Pages entrypoints. Gaffer, Waggle and Knightcycle's bundled SIL OFL font notices are copied with their entrypoints. Rain Dragon Express and Aurora Slipway are copied byte-for-byte as `exact.html` in their folder. Their public address is a small page that the build puts around that file, with the home button, kid mode guard and notice of every other game. Aurora Slipway uses ISO-8859-15 (`l9`) bytes, so preserve its Pages `no-transform` and content-type headers. Their evidence, plans, build notes, and sibling experiments stay excluded. `experiments\humanoid-model-experiment\humanoid-model-experiment.html` remains a development prototype, not an arcade entry. Its historical Drive export is `human.html`; do not update that copy unless the user asks.

Drive releases belong in `H:\My Drive\AI Projects\Prism Swarm`. Do not publish or update Drive copies unless the user asks. When asked, copy the source file to the mapped release name, then verify both byte length and SHA-256. Each game's source file is named after its folder, `<game>\<game>.html`; keep that name and do not add an `index.html`. The root `index.html` is the intentional arcade lobby, not a game source.

Downhill is a curated Puzzle entrypoint at `experiments\\downhill\\downhill.html`.

Gaffer and Waggle are curated Experiment entrypoints at `experiments\\gaffer\\gaffer.html` and `experiments\\waggle\\waggle.html`. Knightcycle is a curated Action entrypoint at `experiments\\knightcycle\\knightcycle.html`. Their bundled SIL OFL font notices are packaged with their standalone entrypoints.

Plot Armor is a curated Kids entrypoint at `experiments\\plotarmor\\plotarmor.html`. Its bundled SIL OFL font notices are packaged with its standalone entrypoint.

## Offline play

The packaged site is an installable app that works offline. Root `sw.js` is the service worker; the build stamps it with one opaque content hash (never a list of files) and adds the registration snippet and manifest link to every page. The service worker saves the app shell on install and every page or file a visitor loads, network first. It never downloads the whole shelf on its own.

Parents can save chosen games on purpose from the lobby's Kid mode panel (`arcade.js`). For that, the build writes `<game>/offline-files.json` listing only that game's own packaged files and any allowlisted CDN URLs in its HTML. The lobby fetches each ticked game, its card image and those files into the same cache, about 20 games a minute to stay under the server's 24-games-a-minute limit, retries after a 429, and calls `navigator.storage.persist()`.

Cache keys drop `.html` and the query string, because Cloudflare redirects `x.html` to `x`. A new game is covered automatically when it loads only files packaged with it. If it loads from a CDN, add the host to `EXTERNAL_HOSTS` in both the build and `sw.js`. Avoid assets fetched from other origins at runtime.

## Gaming browser

`browser/` is Kidigator, a gaming browser for Android, Windows, Mac and Linux that runs the same games without changes. Read `browser/README.md` and `browser/AGENTS.md` before touching it. It is not a game and not part of the website, but the Pages build also runs `tools/build-packs.py`, which turns every packaged page into one small zip under `/packs/` for the apps, with a list (`packs/shelf.json`) built from the lobby cards and guides. A new game is covered automatically. The apps fetch a game again only when its content changed, and `browser/shelf/` reaches installed apps the same way with every push to `main`. Its parental controls (`browser/shelf/parents.js`) are its own, with their own PIN, apart from the lobby's Kid mode below.

## Way back to the site

Every packaged game page has a visible way back to the lobby on every screen. The build adds a small house button on the left edge, half way up (`HOME_TAB` in `tools/build-pages.py`), to every game. It stays in full screen, hides only while the game's own `data-arcade-home` link can be tapped, and moves up or down when it would cover a small button of the game. Two taps lead home (a click with a mouse), and kids games need a press and hold of one second. Keep the left edge half way up free in new games, and never hide or cover the button.

## Kid mode

A parent sets a 4-8 digit PIN and an allow list in the lobby (`🔒 Kid mode` in the header). The state lives in `localStorage['arcade-kids']` as `{on, allow:[game paths without .html], pin:{salt, hash}}`, with the PIN stored only as a salted SHA-256. In kid mode the lobby shows only allowed games, without the hero, guides, footer links or ads. The build injects `KIDS_GUARD` right after `<meta charset>` on every stamped page except the lobby, and it sends anything not allowed back to the lobby. This is a parental convenience lock, not security: clearing site data removes it, and the two `exact.html` files have no guard of their own, only the pages around them.

## Copy protection

`tools/build-pages.py` stamps every packaged page except the two byte-exact `exact.html` files, right after `<meta charset>`: a copyright and AI-agent notice comment, a watermark (`WM_TOKEN` plus a per-page id, also in `window.__shelf`), and a host lock. Off `thearcadeshelf.com`, `thearcadeshelf.pages.dev` and their subdomains, or inside a frame on another site, the lock stops the page and shows a "play the real one" notice. So pages built into `work/pages` do not run from `localhost`; test the source files, or map the domain to the local server (Chromium `--host-resolver-rules=MAP thearcadeshelf.com 127.0.0.1:<port>`). `_headers` also forbids framing by other sites, and the generated `robots.txt` turns away AI crawlers while still allowing search and ad crawlers. `python tools/find-copies.py` searches GitHub for the watermark.

## Guides

Technique guides live as Markdown in this root folder. Read the matching guide instead of reverse-engineering another game, and add new findings to it when you learn something reusable.

- `SPLAT-GUIDE.md`: Gaussian-splat renderer, splat generation, water, particles, performance budgets, and the headless test setup (Playwright + SwiftShader, `?test` hooks).
- `techniques-ideas.md`: twelve light, shadow, water and transparency techniques. All twelve are built in `experiments\demo\demo.html`; working notes are in the "Multi-pass techniques" section of `SPLAT-GUIDE.md`.

## New games

- Every new game gets its own folder: `E:\html games\<game>\`, with a short, meaningful folder name.
- Name the main file meaningfully, never `index.html`. The default is the folder name: `<game>\<game>.html`.
- Add the new game to the table above (and to the root `README.md`) in the first commit. The Pages build auto-discovers valid top-level game folders; run it after an arcade-ready game to verify the generated lobby. Experiments follow the separate exclusion rule above.
- Every arcade-ready game gets a curated lobby card in the same check-in that publishes it; never leave the build's placeholder icon. Add `assets/arcade/<game>.webp` (800x560, a real gameplay screenshot that shows the player character in action, HUD hidden) and an `<article class="game-card">` in the root `index.html` after the newest card, with the next display number, a lobby category, search terms, descriptive alt text and a short tagline. Then run `python tools/build-pages.py` and confirm the built card points at the image. Playwright is not installed on this machine; capture with headless Edge over the DevTools protocol from a throwaway harness page, then crop with Pillow.
- Every lobby game also gets a written guide in `guides/part*.json`, keyed by its folder name (summary, about paragraphs, how to play, controls, tips, who it's for; 200-300 original words). The Pages build turns each into `guides/<game>.html`, links it from the game's lobby card, and lists it in `guides.html` and `sitemap.xml`. Guides are the site's readable content for search engines and AdSense, so keep them accurate when a game changes.
- New games are root-owned. Never initialize a child repository for one.
- Commit as you go: check in at each working milestone (first playable scaffold, each feature that works, each fix) rather than one large commit at the end, and push `main` to origin after each check-in.

## Iteration workflow

1. Read the instructions and inspect all relevant work before editing. For a target, run:

   ```powershell
   git -C 'E:\html games' status --short
   git -C 'E:\html games' diff --check
   git -C 'E:\html games\<game>' rev-parse --show-toplevel
   git -C 'E:\html games\<game>' status --short
   git -C 'E:\html games\<game>' diff
   git -C 'E:\html games\<game>' diff --cached
   ```

   On this machine, a result of `E:/html games/<game>` means a retained local child repository exists. A result of `E:/html games` means the root owns the target, which is always true in a fresh clone. For a root-owned target, inspect the exact paths with `git -C 'E:\html games' status --short -- <game>`, `diff -- <game>`, and `diff --cached -- <game>`.

2. Make only the requested focused edit. Preserve unrelated edits and staged work. The games are self-contained HTML unless their local instructions say otherwise. Do not add a build system or external dependencies without a user request.

3. Validate in proportion to the change. Run `git diff --check` for the repository that owns the change. Test through localhost when it helps validate behavior; report what was actually tested. A simple local server and example URL are:

   ```powershell
   python -m http.server 8000 --bind 127.0.0.1 --directory 'E:\html games'
   # Then open http://127.0.0.1:8000/splat/splat.html for E:\html games\splat\splat.html.
   ```

   For every Appalachian Eagle `appalachian-eagle.html` edit, also run:

   ```powershell
   node 'E:\html games\appalachian-eagle\tools\update-size.cjs'
   ```

4. Stage only the files made for this iteration. Never sweep in another task's staged work. Before committing, inspect `git diff --cached --name-only` and confirm that no existing staged or unstaged hunks overlap a file you intend to commit. `git add` and `git commit --only` commit the whole named file, so coordinate with the owner and leave the file untouched if another task has changes in it. Use `--only` with explicit paths; never run a bare `git commit` while unrelated staged paths exist.

   For a root-owned game:

   ```powershell
   git -C 'E:\html games' add -- '<game>\<game>.html'
   git -C 'E:\html games' diff --cached --check
   git -C 'E:\html games' commit --only -m 'Improve <game> <feature>' -- '<game>\<game>.html'
   ```

   On this machine, if `appalachian-eagle` or `prism-swarm` has a retained child repository (confirmed by step 1), commit it first, then capture the actual source file in the root repository:

   ```powershell
   git -C 'E:\html games\<game>' add -- '<game>.html'
   git -C 'E:\html games\<game>' diff --cached --check
   git -C 'E:\html games\<game>' commit --only -m 'Improve <feature>' -- '<game>.html'
   git -C 'E:\html games' add -- '<game>\<game>.html'
   git -C 'E:\html games' diff --cached --check
   git -C 'E:\html games' commit --only -m 'Update <game> source' -- '<game>\<game>.html'
   ```

   Replace `<game>` and paths with the actual target. Never use `git submodule` commands or stage a Git link. In a fresh clone, skip the child-commit block and use the root-owned command block for every game. Check `git diff --cached --name-only` before every commit so only intended paths are included.

5. Push after each check-in so work is backed up off this machine as it progresses; on longer tasks, commit and push at each working milestone rather than once at the end. Push only the validated root branch. Do not sync to Drive unless asked. Report the changed files, validation performed, local child and root commit hashes where applicable, and remaining modified or staged files.

   ```powershell
   git -C 'E:\html games' push origin main
   ```

   Never push from a retained child repository and never force-push. If the push is rejected, fetch, inspect, and reconcile the divergence without discarding work.

Do not use `git reset --hard` or `git clean`; do not delete source snapshots, media, or references without explicit user direction.

# The Arcade Shelf browser

A small gaming browser for Android, Windows, Mac and Linux. It shows the shelf as a library, keeps games on the device as one small file each, and runs them in full screen with a pause menu, controller support and automatic picture sharpness. The games themselves need no changes.

It brings no web engine of its own. Every system already has one (Android System WebView, WebView2 on Windows, WebKit on Mac and Linux), so the apps are tiny: about 0.1 MB on Android and 1 to 3 MB on a computer. iPhones and iPads allow no such app outside their store; there, the installable website is the way.

| Part | What it is |
| --- | --- |
| `shelf/` | The library screen (`shelf.html`, `.css`, `.js`) and the play layer (`play.js`), the same on every system |
| `android/` | The Android app, plain Java |
| `desktop/` | The Windows, Mac and Linux app, one small Rust program |
| `test/` | Tests of the shared parts in Chromium, and of the real apps |
| `../tools/build-packs.py` | Makes the game packs when the website is published |
| `../.github/workflows/browser.yml` | Builds all apps and tries them on real systems |

## Game packs

Every game is one zip file, `https://thearcadeshelf.com/packs/<id>-<version>.zip`. The version is a hash of the content, so an app can check every byte, and only games that changed are downloaded again. `packs/shelf.json` lists all games with their names, kinds, sizes and keys. The packs are the packaged pages of the website, with the watermark and the copy protection. The server only hands them out with the header `X-Shelf-App: 1` (`tools/game-guard.mjs`).

A game that moves to another folder keeps its ID (`LEGACY_PACK_IDS` in `tools/build-packs.py`), so kid mode, home screen icons and the list of last games still find it. As long as the old pack is on the device, the library starts it at its old address.

The library screen and the play layer travel the same way, as the pack `_app`. So most improvements reach installed apps without a new version of the app. `shelf/app.json` holds three numbers for this:

- `needs`: what the screens need from an app. An app takes them only if its own number (`NEEDS` in `Store.java` and `store.rs`) is not lower. Raise both when the screens cannot work without a new message or address.
- `edition`: an app never takes screens with a lower edition than the ones it came with. Raise it whenever `shelf/` and the apps change together, otherwise the tests on a branch run with the older screens of the website.
- `shells`: a newer version of the app itself, for example `{"android": {"code": 2, "url": "https://…"}}`. The library then shows "There is a newer version of this app".

If new screens do not start twice in a row, the app goes back to the ones it came with.

## Addresses

A game runs at its real address, `https://thearcadeshelf.com/<game>/<game>`, while the app answers all requests from its pack. So the copy protection, saved games and online games work as on the website, but its saved games are the app's own, not those of Chrome. On Mac and Linux the web engine does not allow that for https, so there the address starts with `shelf://`.

The library runs at `https://app.thearcadeshelf.com/` (Mac and Linux: `app://thearcadeshelf.com/`) and asks the app for:

| Address | Answer |
| --- | --- |
| `shelf.html`, `shelf.css`, `shelf.js`, `play.js`, `app.json` | the screens |
| `last/shelf.json` | the list of games as it was last seen |
| `net/packs/shelf.json` | the list of games, fresh from the website |
| `net/assets/…?pv=<version>` | a picture from the website, kept on the device |
| `pack/<id>/<file>` | a file out of a game that is on the device |

Fonts and libraries that a few games load from other sites are kept as well (`EXTERNAL_HOSTS` in `tools/build-pages.py`, `OUTSIDE` in the apps).

## The pause menu

It is part of the play layer and really stops the game: pictures, timers and sound. Ways to open it:

- Android: the back key, or one swipe from the left or right side, near the top. The app recognises this swipe itself (`dispatchTouchEvent`), because in full screen Android's own back swipe only shows its bars at first. The rest of both sides belongs to the game.
- Computer: holding Escape, or F10. F11 is the full screen (Mac: ⌃⌘F, because macOS keeps F11 for itself).
- Controller: hold Start, or press the middle button.

## Messages

All decisions are made in `shelf/shelf.js`. The apps only do what a page cannot. Both sides send short JSON texts: pages call `window.shelfHost.postMessage` (Android) or `window.ipc.postMessage` (desktop), the app calls `window.shelf.on({ev: …})`.

Library to app:

| `cmd` | Meaning |
| --- | --- |
| `hello` | The screen is ready, send `state` |
| `save {lib}` | Keep the settings, kid mode included |
| `get {id, v, z}`, `drop {id}` | Fetch or remove a pack |
| `keep {url}` | Fetch and keep a file from another site |
| `play {id, v, p, cs, name, fresh, cfg}` | Start a game of the shelf, or go on with it unless `fresh` |
| `open {id, url, name, fresh, cfg}` | The same for a game from another site |
| `link {url}` | Open an address in the normal browser |
| `full` | Full screen on or off (desktop) |
| `stay {on}`, `pin {id, name}`, `quit` | Pin the app to the screen, put a game on the home screen, leave (Android) |

App to library:

| `ev` | Meaning |
| --- | --- |
| `state {kind, ver, code, needs, engine, hz, app, pins, have, lib, live}` | Everything the screen needs at the start |
| `part {id, n}`, `got {id, v}`, `miss {id, v, why}` | A download: bytes so far, done, or failed (`net`, `gone`, `space`, `bad`) |
| `dropped {id}`, `kept {url, text}` | Answers to `drop` and `keep` |
| `back {id, live, why}` | A game was left. `live`: it sleeps and can go on. `why`: `crash` or `web` if it failed |
| `pref {key, value}` | A setting was changed in the pause menu |
| `launch {id}` | Start this game (home screen icon, command line) |
| `backkey`, `shared {text}`, `ended`, `toast {text}` | The back key, a text shared from another app, the sleeping game was closed, a notice |

Game (play layer) to app: `ready`, `leave`, `pref {key, value}`, `turn {way}`, `full` (F11) and `full {on}` (the game's own button), and only from games of the shelf `share {title, text}` and `file {name, type, data}`. Pages from other sites can send these too, so an app must never do anything for them that could harm.

## Build and run

- Android: `gradle assembleRelease` in `android/` with a JDK 17 or newer and the Android SDK (platform 36).
- Windows, Linux: `cargo run --release` in `desktop/`. Linux needs `libwebkit2gtk-4.1-dev` and `libssl-dev`. `arcade-shelf <game id>` starts a game at once.
- Mac: `bash desktop/pack-mac.sh <folder>` makes `Arcade Shelf.app` and a zip.

GitHub builds everything on each push that touches `browser/`; the finished apps are the artifacts of the run "Build the gaming browser".

### The Android key

Phones only accept an update that is signed with the same key as the installed app. The permanent key is not in this repository. It belongs into the repository secret `SHELF_KEY`, as text (`base64 -w0 arcade-shelf.p12`). Keep a private copy: without it, installed apps can never be updated, and anyone who has it can make updates that phones accept. Without the secret, GitHub builds `arcade-shelf-test.apk` with a throwaway key.

### A new version of the app

1. Raise `versionCode` and `versionName` in `android/build.gradle`, and `CODE` in `desktop/src/main.rs` with `version` in `desktop/Cargo.toml`.
2. Push, wait for the green run, and put its files where people can download them.
3. Only then name them under `shells` in `shelf/app.json` and push again.

## Tests

| Command | What it does |
| --- | --- |
| `python3 -m unittest discover -s tools -p 'test_build_*.py'` | The packs |
| `python3 tools/build-pages.py && python3 tools/build-packs.py` | Makes the pages and packs that the next two need |
| `node browser/test/library.mjs` | The library with a stand-in app |
| `node browser/test/games.mjs 1/4` | Every game under the play layer: starts, pauses, goes on (part 1 of 4) |
| `node browser/test/android.mjs app.apk` | The real app on a phone or an emulator |
| `node browser/test/desktop.mjs path/to/arcade-shelf` | The real program, with real keys and clicks |

The last two take `every 1/3` as well, which starts every single game in the real app. `android.mjs app.apk often 25/40` starts the app and a game from nothing 25 times, presses the back key 50 times and goes back to the shelf 40 times, for faults that only come now and then. On GitHub both run with "Run workflow" or when a commit message contains `[every game]`; `[again]` runs only the second, longer. When something fails, the pictures and the phone's own log are among the files of the run.

The simulated phones there have no graphics card, so a heavy 3D game can take many seconds for one picture. If it takes too long, Android cancels the back key or shows that the app "isn't responding". The test then says why and tries again. A back key that gets lost for any other reason is a fault.

Every pack counts as one request to the site's Pages Function (`tools/game-guard.mjs`), and Cloudflare's free plan allows 100,000 a day for the whole account. One ordinary round fetches about 600. So do not let a test fetch every game again and again.

## Limits

- Saved games live in the app. They do not move over from a normal browser, or between devices.
- Online games on Mac and Linux need the address `shelf://thearcadeshelf.com` in `services/arcade-relay`, published with the workflow "Deploy Arcade Relay".
- WebKit on a Mac draws at most 60 pictures a second. Windows and Android follow the screen.
- Linux needs WebKitGTK 2.52 or newer: Ubuntu 24.04, Debian 13, Linux Mint 22 and later. With 2.50 (Ubuntu 22.04, Debian 12), full screen ends the app and games stand still after a pause, so the app says that the system is too old.
- The Windows and Mac versions are not signed by a paid developer account, so both systems warn at the first start.

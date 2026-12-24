# The Arcade Shelf browser: rules for changes

Read [README.md](README.md) first: it has the parts, the messages, the numbers in `shelf/app.json` and how to build and test.

- Decisions belong in `shelf/shelf.js`, once for all systems. The apps in `android/` and `desktop/` stay thin and do only what a page cannot. A new message needs an entry in the tables of the README and an answer in both apps, or a flag in `state` that hides the button where it does not work.
- Never change a game to suit the browser. The play layer (`shelf/play.js`) adds what is missing, and it must also be harmless for pages from other sites. It may only wrap what games use, never break it: run `browser/test/games.mjs` after every change to it.
- Bring no web engine, no framework and no font or library from another server. The size of the apps is a feature.
- Pages from other sites can send every message a game can. Never give them anything that reads or changes the device.
- Kid mode has to hold in every way into the app: search, home screen icons, shared addresses, links, the "Surprise me" button.
- The Android app is not marked as a game (`appCategory`) on purpose: Android 15 and later hold games at 60 pictures a second.
- The permanent Android key and its text never belong into this repository, a log, or an artifact.
- `browser/` is not part of the website. `tools/build-pages.py` leaves it out, `tools/build-packs.py` packs `shelf/` for installed apps. A push to `main` that changes `shelf/` therefore reaches every installed app, so test first.
- Words on the screen are plain and short, also for children and for people who do not know what a browser engine is.

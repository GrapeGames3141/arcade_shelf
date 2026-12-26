# The Arcade Shelf browser: rules for changes

Read [README.md](README.md) first: it has the parts, the messages, the numbers in `shelf/app.json` and how to build and test.

- Decisions belong in `shelf/shelf.js` and `shelf/parents.js`, once for all systems. The apps in `android/` and `desktop/` stay thin and do only what a page cannot. A new message needs an entry in the tables of the README and an answer in both apps, or a flag in `state` that hides the button where it does not work.
- Never change a game to suit the browser. The play layer (`shelf/play.js`) adds what is missing, and it must also be harmless for pages from other sites. It may only wrap what games use, never break it: run `browser/test/games.mjs` after every change to it.
- Bring no web engine, no framework and no font or library from another server. The size of the apps is a feature.
- Pages from other sites can send every message a game can. Never give them anything that reads or changes the device.
- A page from another site reaches the internet only through the gate (`Gate.java`, `gate.rs`, README "The gate"). Both must decide the same, step by step: change them together, and run `browser/test/gate.mjs` for both. If the gate cannot be set up, no such page may open. New rules, services and lists belong into `shelf/web.js`, because they reach installed apps without a new version.
- Nobody but the shelf may say that a dangerous page opens anyway. The play layer only asks for it, because any page can send its messages.
- For the check, only the name of a site leaves the device. What was searched for and opened stays on it. And say honestly what the check cannot do.
- A page may take a request back at any moment, and a game may be closed while it loads. Neither may raise an exception into the web engine, because that ends the whole app. So a pack waits for its readers before it closes (`Store.Pack`), answers on a Mac go out on the main thread (`serve` in `main.rs`), and the desktop app is not built with `panic = "abort"`.
- Kid mode has to hold in every way into the app: search, home screen icons, shared addresses, links, the "Surprise me" button. And in every way out of an allowed page: put a new one into `test/sites.mjs` first.
- A script that reads the words of a page does not prove that anybody sees them: a web engine can keep a page that it never draws. Look at the pictures of a test round, and count painted pixels where words have to be seen (`test/png.mjs`). And the play layer does not run in a part of a page whose scripts are switched off (`<iframe sandbox>`).
- Every version of the app reads the same `lib.kid`. Never rename a field in it, and fill in what older versions did not have (`load` in `parents.js`).
- Never hold a device in front of a screen that does not work. Every notice of the Android app lets go, so does the fourth start in a row that comes to nothing (`Guard.broken`), the full lock never forbids a factory reset, and its test comes before any release. Android sets its lock a moment after it has started the app, up to a second on a slow device, and until then says that nothing is held. So a look at the start is not enough: whatever lets go looks once more (`Main.let`, `Home.lead`).
- A family must never lose its own device. Whatever locks more has to leave every way out open that the README lists ("Ways out"), and the first of them must need no page: the number pad (`Exit.java`) is made of Android's own parts and checks the codes itself. Nothing is locked before a parent has used it once on that device (`Guard.tried`). What a way out has to save must also be saved on a device whose storage is full. Run `browser/test/android.mjs app.apk ways` and `… web` before any release, and look at their pictures.
- The PIN is checked in two places, on the shelf (`askPin` in `parents.js`) and on the number pad (`Guard.check`). The kind of hash and the pauses after wrong PINs must stay the same in both.
- No accessibility service, no "draw over other apps" and no permission for the settings of the device, not even for a firmer lock. What Android itself offers to every app has to do.
- Say only what is true about other parental controls: no app can check the password or parent code of Google Family Link.
- The Android app is not marked as a game (`appCategory`) on purpose: Android 15 and later hold games at 60 pictures a second.
- The desktop program carries a copy of `shelf/` inside. After a change there, build it again before you test it.
- The permanent Android key and its text never belong into this repository, a log, or an artifact.
- `browser/` is not part of the website. `tools/build-pages.py` leaves it out, `tools/build-packs.py` packs `shelf/` for installed apps. A push to `main` that changes `shelf/` therefore reaches every installed app, so test first.
- Words on the screen are plain and short, also for children and for people who do not know what a browser engine is.

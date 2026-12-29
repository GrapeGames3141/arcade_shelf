# Kidigator, the gaming browser of The Arcade Shelf

A small gaming browser for Android, Windows, Mac and Linux, made for kids and their parents. It shows the shelf as a library, keeps games on the device as one small file each, and runs them in full screen with a pause menu, controller support and automatic picture sharpness. It also searches the web, and whatever a website loads goes through a safety check first. Parents can limit it to the games, websites and times they allow, and an Android tablet can be held in it, together with other apps that they pick, like a movie player. The games themselves need no changes.

It brings no web engine of its own. Every system already has one (Android System WebView, WebView2 on Windows, WebKit on Mac and Linux), so the apps are tiny: about 0.2 MB on Android and 1 to 3 MB on a computer. iPhones and iPads allow no such app outside their store; there, the installable website is the way.

| Part | What it is |
| --- | --- |
| `shelf/` | The library screen (`shelf.html`, `.css`, `.js`), the parents area (`parents.js`), what the app knows about the web outside of the shelf (`web.js`) and the play layer (`play.js`), the same on every system |
| `android/` | The Android app, plain Java |
| `desktop/` | The Windows, Mac and Linux app, one small Rust program |
| `icon/` | The icons of all systems, and the script that makes them (`make.mjs`) |
| `test/` | Tests of the shared parts in Chromium, and of the real apps |
| `../tools/build-packs.py` | Makes the game packs when the website is published |
| `../.github/workflows/browser.yml` | Builds all apps and tries them on real systems |

## Name and icon

The name stands in `name` in `shelf/app.json`. The Android app, the desktop app, the names of the finished files, the tests and the folder for saved pictures take it from there. Only `shelf.html` has it again, in its title and its logo, and `library.mjs` compares them.

The gator, which is also the K of the name, is drawn once: `icon/gator.svg`. After a change there, `node browser/icon/make.mjs` makes every icon from it and its two pictures on the shelf (`gator.webp` for the logo, `asleep.webp` for the times when nobody may play), and prints the line for the tab on websites (`GATOR` in `play.js`).

Until version 1.3 the app was called "Arcade Shelf". What a device knows it by has to stay, because otherwise an update would become a second app without the family's games, PIN and settings: the package `com.thearcadeshelf.app` with its key, the `CFBundleIdentifier` on a Mac, the folders called `Arcade Shelf` and `arcade-shelf` where the app keeps its things, the addresses, `ArcadeShelf/1.0` and `X-Shelf-App` in requests, and the program's own name in `Cargo.toml`. The website is still The Arcade Shelf, and the packs hold its pages as they are. Only the link home of a game, which leads to the shelf of the app in here, gets the name of the app when the game starts (`home` in `play.js`).

## Game packs

Every game is one zip file, `https://thearcadeshelf.com/packs/<id>-<version>.zip`. The version is a hash of the content, so an app can check every byte, and only games that changed are downloaded again. `packs/shelf.json` lists all games with their names, kinds, sizes and keys. The packs are the packaged pages of the website, with the watermark and the copy protection. The server only hands them out with the header `X-Shelf-App: 1` (`tools/game-guard.mjs`).

A game that moves to another folder keeps its ID (`LEGACY_PACK_IDS` in `tools/build-packs.py`), so kid mode, home screen icons and the list of last games still find it. As long as the old pack is on the device, the library starts it at its old address.

The library screen and the play layer travel the same way, as the pack `_app`. So most improvements reach installed apps without a new version of the app. Next to the name, `shelf/app.json` holds what is needed for this:

- `needs`: what the screens need from an app. An app takes them only if its own number (`NEEDS` in `Store.java` and `store.rs`) is not lower. Raise both when the screens cannot work without a new message or address.
- `edition`: an app never takes screens with a lower edition than the ones it came with. Raise it whenever `shelf/` and the apps change together, otherwise the tests on a branch run with the older screens of the website.
- `shells`: a newer version of the app itself, for example `{"android": {"code": 2, "url": "https://…"}}`. The library then shows "There is a newer version of this app".

If new screens do not start twice in a row, the app goes back to the ones it came with.

## Addresses

A game runs at its real address, `https://thearcadeshelf.com/<game>/<game>`, while the app answers all requests from its pack. So the copy protection, saved games and online games work as on the website, but its saved games are the app's own, not those of Chrome. On Mac and Linux the web engine does not allow that for https, so there the address starts with `shelf://`.

The library runs at `https://app.thearcadeshelf.com/` (Mac and Linux: `app://thearcadeshelf.com/`) and asks the app for:

| Address | Answer |
| --- | --- |
| `shelf.html` and the other files of `shelf/` | the screens |
| `last/shelf.json` | the list of games as it was last seen |
| `net/packs/shelf.json` | the list of games, fresh from the website |
| `net/assets/…?pv=<version>` | a picture from the website, kept on the device |
| `pack/<id>/<file>` | a file out of a game that is on the device |
| `apps/<package>` | the icon of another app of the device (Android) |

Fonts and libraries that a few games load from other sites are kept as well (`EXTERNAL_HOSTS` in `tools/build-pages.py`, `OUTSIDE` in the apps).

## The pause menu

It is part of the play layer and really stops the game: pictures, timers and sound. Ways to open it:

- Android: the back key, or one swipe from the left or right side, near the top. The app recognises this swipe itself (`dispatchTouchEvent`), because in full screen Android's own back swipe only shows its bars at first. The rest of both sides belongs to the game.
- Computer: holding Escape, or F10. F11 is the full screen (Mac: ⌃⌘F, because macOS keeps F11 for itself).
- Controller: hold Start, or press the middle button.

A website that parents allow is a page, not a game: there the back key goes back a page first, two fingers make it bigger, and a small tab at the side opens the menu. If it names no ground of its own, it gets a white one, as in every browser: its words are black then, and could not be read on the dark ground of the app.

## Search and websites

The search box on the shelf finds games, and one line under it searches the web. The app has no search engine of its own, it opens one that exists (`ENGINES` in `shelf/web.js`): Kiddle for kids, DuckDuckGo for everybody else, and both can have Google or Bing instead. An address typed into the box opens at once.

Kids get DuckDuckGo at its address without AI (`noai.duckduckgo.com`), Google with its plain list of results (`udm=14`), and Bing with `-ai` after the words, which is Microsoft's own way. The chats that these engines have at the address of the search itself (`CHATS`) are out of sight for the gate, so in kid mode the play layer puts a wall in front of them. For Google and Bing that is no lock: a new search on their own page can bring answers written by AI back, and the parents area says so. The advertisements that DuckDuckGo, Google and Bing show among their own results stay as well: they come from the engine itself, so the gate cannot tell them apart, and DuckDuckGo asks apps not to remove them.

In kid mode, parents choose how much of the web is open (`lib.kid.reach`):

| `reach` | What kids can open |
| --- | --- |
| 0 | Only the websites on the parents' list, and no search. So it begins |
| 1 | The search as well. Every new website needs a parent with the PIN |
| 2 | The search, and every website that passes the check |

Without kid mode, only dangerous websites are stopped, and a parent can open one anyway or switch the check off.

### The gate

While a page from another site is open, the web engine reaches the internet only through a small proxy inside the app (`Gate.java`, `gate.rs`). So nothing on a page gets around it: no picture, script, frame or socket. It sees the name of a site, not the page and not what is sent there, because https stays closed to it. For each new name it asks, in this order:

1. Have the parents allowed or closed this site themselves? Their list comes before everything but a warning.
2. Is it a kind of site that is closed for kids (`KINDS`)? Social media and chats, videos and AI chats, unless parents have opened them. Always: search engines whose safe search a page can switch off, and sites that show other sites under their own name.
3. What do the services say that know dangerous sites, sites for adults and advertisements (`FAMILY`)? One "no" is enough. A page waits only a moment for a slow service, and what it says later counts from then on. A parent who asks about a site gets the answer of all of them.

If nothing speaks against it, the gate connects. It reaches the big search engines and YouTube at the addresses that their makers offer to schools (`SAFE`), where nobody can switch the safe search off. In kid mode it refuses names that lead into the network at home, and everything without https, unless that very site is on the parents' list.

If no service answers, new websites stay closed for kids, and those on the parents' list still open. For a parent, a page then opens as if there were no check. "Try again" and every page that begins ask once more.

The library writes all of this into the settings (`gate` in `web.js`), so a better list needs no new app:

| `lib.gate` | Meaning |
| --- | --- |
| `reach` | As above. 3: a parent is here |
| `ask` | The services. `u`: the address, `main`: its answer is enough, `h2`: it speaks only HTTP/2, `s`: how it says no |
| `no` | For each reason, the sites that are closed because of it |
| `to` | Names, and the address where they lead instead |
| `ok`, `trust` | The sites of the search engine, and what a parent has opened in spite of a warning |
| `home`, `plain` | Only for tests: every name leads to this computer, and pages need no https |

The reasons (`why`) and their words are in `WORDS`:

| `why` | |
| --- | --- |
| `bad` | Dangerous. Closed for everybody, also if it is on the parents' list. A parent has to say "Open it anyway" |
| `adult`, `ad` | A site for adults, an advertisement or a tracker |
| `social`, `video`, `ai`, `search`, `way` | The kinds of step 2 |
| `list`, `never` | Not on the parents' list (`reach` 0 and 1), closed by a parent |
| `home` | Not the name of a website, or it leads into the network at home |
| `net` | No service has answered |

### Who is asked

Cloudflare for Families, AdGuard DNS (family protection) and Quad9, by DNS over https. Without kid mode only Cloudflare's service for dangerous sites and Quad9. They are free and need no account. They get the name of the site, such as `nasa.gov`, and like every server the internet address of the one who asks. Not the page, not the words of a search, and nothing about the child. The parents area says so too.

No service knows everything. In December 2026, with 1,033 names:

| | Cloudflare alone | with AdGuard | all three |
| --- | --- | --- | --- |
| Scam pages of that day (OpenPhish, 249) | 66 % | 70 % | 83 % |
| Older lists of dangerous sites (149) | 95 % | 100 % | 100 % |
| Sites for adults (169) | 85 % | 95 % | 95 % |
| Advertisements and trackers (105) | 7 % | 60 % | 60 % |
| Good sites that were closed by mistake (148) | 0 | 2 | 2 |

Say it that way to parents: it keeps most of it away, not all. AdGuard's terms forbid automated mass lookups, so no test may ask it about long lists.

### On each system

| System | The way to the gate | Whole pages | Parts of a page (frames) |
| --- | --- | --- | --- |
| Android | `ProxyController`, as long as a website is open | `shouldOverrideUrlLoading` (links, scripts, redirects), `shouldInterceptRequest` (sent forms), `onPageStarted` (whatever is left) | not fetched, an empty page takes their place |
| Windows | An engine of its own (folder `web-other`), started with `--proxy-server` | `NavigationStarting`, `WebResourceRequested` | the same, and `LaunchingExternalUriScheme`: no part starts another program |
| Mac | A data store of its own with `proxyConfigurations`, from macOS 14 on | the navigation handler | the gate refuses the connection, and the page around it puts an empty one there |
| Linux | The network settings of WebKitGTK | the answer of the site, because only there WebKit tells a whole page from a part | the same |

In the empty page the play layer says that a parent has to allow this part first, and the library tells the parents. If it is dangerous, for adults or an advertisement, it stays empty. A page that must not open leaves the one before it as it is, and so does one that does not load.

A web engine that cannot be led through a proxy (macOS 13 and older, or a WebView from before 2019) says `gate` 0 in its `state`. There the shelf offers only the parents' list, without a search, as before version 1.3.

### What else a website cannot do

No website can open windows or other apps, use the camera, the microphone or the location, or read the clipboard. Files can be saved only on a computer, and not in kid mode. There the play layer also takes away what could go around the gate (WebRTC). A site that is not on the parents' list gets even less from kids: fields for passwords, phone numbers, addresses and cards stay empty, it cannot ask for a file or a photo, and it can put nothing into the clipboard, because some pages put a command there and tell people to run it.

What a parent opens with the search while kid mode is off has a memory of its own (`apart`), so kids are never signed in to the accounts of their parents. Android needs a web engine with several profiles for that (`apart` in its `state`); the page "Safety check" says so if it is too old. A game from another site that somebody has added has one memory for all.

On Android a page that opens one message window right after another gets no more after the third, because scams use them to hold people. With Google Play, Google Safe Browsing looks at the pages there as well, on Windows Microsoft SmartScreen. Safe Browsing stops a page before it takes the place of the one on the screen, so for kids that one simply stays and says why; only from an error page of the web engine itself does the app go back.

## Parental controls

One PIN opens the parents area (`shelf/parents.js`). A recovery code of 12 digits, shown once, replaces a forgotten PIN. After five wrong PINs every further try has to wait, up to 15 minutes. Parents choose the games and websites, a daily limit for school days and weekends, bedtime, and what works even when the time is up. They can pause everything at once, give more time, and see the last seven days: how long, what was searched for, which websites were open and what was stopped. On Android they can also lock the device into the app, switch its volume buttons off, and choose how loud and how bright it may be. All of it stays on the device, in `lib.kid`; the PIN and the code only as salted SHA-256.

The library decides and counts, the apps only enforce. They read `on` and `hosts` and the rules of the gate out of every `save`, the Android app also what it needs for the lock, the volume and the ways out. While an app is in front it sends a `tick` every 15 seconds. The library adds them up and answers with `front` when the time is over. On a computer only games and websites count, not a shelf that stands open. On Android the time in other apps counts too.

### Only allowed websites

With `reach` 0 or 1, a page may fill the screen only if its host, or a domain above it, is in `lib.kid.hosts` (or it is the search engine). A link to any other site leaves the page as it is, and a card offers "Ask a parent": after the PIN the parent sees what the services say about that site, and opens it for today or for good. Pictures, videos and scripts that an allowed page brings along from elsewhere need no permission of their own, because hardly any site works without them. But they go through the gate like everything else.

A game or page that was opened before kid mode was switched on starts again afterwards, because it still has the menu and the rights of before.

### Locking an Android device

"Lock this tablet" is one switch (`lib.kid.stay`). While kid mode is on, there is then no home screen, no other app (except those of the next part), no notification and no volume button. The 🔒 button on the shelf locks with one tap and without the PIN. Only the way out needs it.

The lock is Android's screen pinning, so Android asks at each start, and after "No thanks" it asks again. Two steps on the page "Lock and ways out" make it firm, a third takes the place of the pinning:

1. **A screen lock.** Anyone can end the pinning with a gesture. If the device has a screen lock, the gesture ends in front of it. The kids do not need to know it: a pinned device wakes up without it.
2. **Home button leads here** makes `Home.java` the home screen. In kid mode it opens the shelf, also after a restart, else the home screen that was there before. While a parent chooses it, it leads back to the parents area, because since Android 10 a new home screen opens at once. And Android 11 keeps a home screen away from a pinned app only if that home screen runs already. So there the app starts it once before it pins itself (`Main.homeFirst`).
3. **Full lock** makes the app the "device owner" (`Guard.java`). It needs no question and no gesture ends it, also after a restart. It takes one command from a computer, on a device without any account, so not together with Google Family Link: `adb shell dpm set-device-owner com.thearcadeshelf.app/.Guard`. The parents area can remove it. The lock screen of Android then says that the device belongs to your organization. After a restart, Android's own home screen may have wanted to open the list of open apps by then (seen on Android 12). Android refuses that with a notice of its own in front of the shelf, "App is not available", and a tap on OK closes it.

If Android ends the app (too little memory, a new version of the web engine), it starts it again in the same place, still held: that is what `stateNotNeeded` in the manifest is for. If the app crashes, screen pinning ends in front of the screen lock, and Android forgets which home screen was chosen and asks again (it does that with every home screen from a shop or a file). So a device that is held without the full lock needs a screen lock that the kids do not know. And if the shelf does not come up four times in a row, the app lets go of the device, and the home button leads to the other home screen. Under the full lock Android locks the app by itself at each start. So whenever the app lets go, it takes back that permission too (`Guard.loose`), until it holds the device again. Its home screen does the same if the shelf ended before it could. Since Android 12, the device is let go of a moment after the app has asked for it, and until then Android refuses every other screen without a word. So whatever opens right after that is tried a second time (`Main.let`). "Force stop" of a pinned app is slower: for five seconds Android then starts nothing, and Android 16 tries it over and over.

A computer cannot be held by an app. Give children an account of their own there.

### Other apps

On the page "Other apps" parents tick what else their kids may open on an Android device, like a movie player or a game from the Play Store (`lib.kid.apps`). Those apps get a card on the shelf. Whoever leaves one lands on the shelf again, and so does whoever opens the settings, a store, a browser or another app from in there. The time limits count there as well, with the id `app:<package>`, except for an app that is always allowed. There are two ways to hold children in another app:

1. **The ordinary lock.** A pinned app lets nobody into another one. So with apps on the list the shelf is not pinned. Instead a small service (`Watch.java`) looks two or three times a second at what Android notes about the screens that open and close (`UsageEvents`), and brings the shelf back over everything that is not allowed. This needs two things from a parent: "Home button leads here", because Android lets only the home screen come to the front by itself, and "usage access". Android 15 and newer first refuse that access to an app that came as a file. After the first try, the page about the app then has "Allow restricted settings" in its menu (⋮). Android 10 and 11 do not even let the home screen come to the front by itself, so there other apps need the full lock.
2. **The full lock.** Android itself keeps everything else out (`Apps.held`). The service only counts the time and holds the volume. Only Android 10 lets an allowed app open a page of another one inside of itself. So there the service looks after that too, and needs usage access.

A few screens of Android may come in front of an allowed app for a moment, like a sign-in, the question for a permission or a call. They stand in `PASS` in `parents.js` and reach the app with the other rules (`lib.kid.out`), so the list can grow without a new version of the app. For a question that the app itself asks, `Apps.guest` opens the way. If an allowed app still has a foreign page on top of it from the last time, it starts from its first screen, or nobody could ever get past that page.

Children can also put two apps side by side. Android remembers such a pair and opens both again as soon as one of them is opened, on Android 17 even beside the shelf. So over a pair the home screen comes first, for 0.6 seconds, and then the shelf (`Home.apart`). Android lets go of a pair only if it has first really been open and the home screen has then really been seen. If the home screen comes while both are still opening, Android does not notice that they are gone, and opens both again with every tap until the device restarts. That is why `Watch.lead` gives them 0.7 seconds first. Somebody can still press the home button in that moment. So if a tap on an app brings back a pair, the shelf lets it open completely (1.5 seconds), closes it in the right order, and opens the app once more by itself, alone (`Watch.wish`).

On a tablet Android has a bar with apps at the bottom of the screen: always on Android 12 to 14, after a short swipe on newer ones. A tap there opens an app for a moment, like everywhere else. Pulled beside a movie, an app is there for one or two seconds, on Android 17 sometimes two or three times. Under the shelf itself this bar is hidden (`Main.bare`), over other apps it cannot be.

If Android ends the app while another one is in front, the service comes back and opens the shelf. If somebody presses "Stop" in the list of active apps (Android 13 and newer), an alarm does so after about ten seconds (`Watch.alarm`). If the usage access is gone, the app pins itself again as before, and the cards of the other apps go. And if Android has not let the shelf come to the front four times in a row, the page "Other apps" warns the parents (`weak`).

What the ordinary lock cannot do there, and what the page tells parents: another app or the list of open apps can be seen for a moment before the shelf is back. The quick settings at the top of the screen still open. The device asks for its screen lock after every pause. A second user of the device (a guest) is not held at all. A small picture of a movie can stay above the shelf (it stops when the time is up). None of this is so with the full lock. With both, the volume in another app is set back, not blocked, and the brightness of the parents holds only in this app. And only the other app decides what children see inside of it: neither the list of websites nor the gate reaches in there. A family filter for all apps does ("Safety check").

### Ways out

A family must never lose its own device. So the app locks nothing before a parent has used the first of these ways on that very device (`try`, `tried`). It notes this apart from `lib.kid`, because settings can move to another device.

| Way out | What it needs | When it works |
| --- | --- | --- |
| Hold one volume button for 3 seconds: a number pad opens | The PIN, the recovery code, or another key that parents have switched on | Everywhere in the app: over a game, a website or a question, also while a page hangs. If the web engine holds up the whole app, after the app has started again by itself |
| "Parents" on the shelf | The same | While the shelf works. From another app, the home button leads to the shelf |
| The back key while a page hangs: "There is no answer", "For parents" | The same | For devices without volume buttons |
| Restart it with the power button | Nothing, or the screen lock if there is one | Always, no app can prevent it. The device is free after that, unless "Home button leads here" or the full lock is on. Then it is held again, and the ways above work |
| Safe mode: power button (on some devices with "volume up"), then hold "Power off" | Nothing, or the screen lock if there is one | Whenever the device is only pinned. In safe mode no installed app runs, so this one can be removed. Afterwards Android may ask for the home screen again or take its own, and airplane mode may still be on |
| `adb shell am broadcast -n com.thearcadeshelf.app/.Free` | A computer that may use USB debugging on the device | Always. Kid mode, the lock, the full lock and the PIN are gone |
| A factory reset | | Always. Nothing here ever forbids it |

Two reports in forums say that Google Family Link allows neither safe mode nor USB debugging on the device of a child. But Family Link has two spare keys of its own, on the parent's phone. If parents block the app there, Android takes it off the screen even while it is pinned, unless it is the home screen as well. And in a video in Google's own community, parents give the device a new screen lock from there, which opens the parents area if they have allowed that before. The test phones have no Family Link, so the rounds only try what Android does: a pinned app that is suspended, and a pinned device that gets a new screen lock.

The number pad (`Exit.java`) is made of Android's own parts and asks no page for anything. It checks the codes itself (`Guard.check`) and counts wrong ones apart from the shelf. The recovery code always works at once, so a child who tries PINs cannot keep a parent out. To unlock, the app first writes to its own settings that kid mode is over, then lets go of the device, and only then tells the shelf (`released`). If the storage of the device is full, it writes over the old settings, which needs no new room (`Store.state`). It counts its starts in the same way (`Guard.starts`). A shelf that does not answer is started again, and a game that did not answer is over.

A page that hangs does not hold up the app. A web engine that stands still completely does, because Android's part for web pages waits for it, and then no button arrives any more. So in kid mode the app watches itself (`Main.watch`): after half a minute without a sign of life it ends itself, Android starts it again in the same place, still held, and the buttons work again. While the device is held, it does so as soon as Android notices, about five seconds after a touch or a key. Else Android would ask whether to close the app, and for Android that is the same as a crash: the pinning ends, and the children are out.

Some windows belong to the web engine and not to the page, like the list of a drop-down field. They get every key while they are open, so the app listens to the volume buttons there too (`Main.windows`), and closes them before the number pad opens. While the pad is open no keyboard can come up, and a page that asks something has to wait for its answer. If that page is closed instead, an older web engine keeps waiting and is deaf to every touch, also for a new page in the same process. So a new shelf starts only when nothing of the old one is left (`Main.reopen`).

Android gives volume keys to the app in front before it uses them itself. One button is enough, because holding both is Android's own shortcut for accessibility. The three seconds count from the press itself, not from the moment a busy app hears of it. Android lets only itself and `adb` send something to `Free`: the receiver asks for the permission `DUMP`, which no other app can get. Under the full lock the part of Android that asks "Allow USB debugging?" may still show itself, for a computer that the device does not know yet.

### Volume and brightness

The lock switches the volume buttons off, until parents decide otherwise on the page "Volume and screen" (`keys`). The volume then stays at `vol`. With the buttons on, `loud` is the limit. A button is only one way to change the volume, so `Sound.java` listens to every change while the app is in front, also from a headset, another app or new headphones, and takes it back. While another app of the shelf is in front, `Watch.java` does the same there. It is the volume of media: calls and alarms have their own. (Android's own rule against changes, `DISALLOW_ADJUST_VOLUME`, would mute the device.)

`light` is how bright the app's own window is in kid mode, 0 for as the device has it. Other apps are as bright as the device. The power button always works. Only the full lock can take its menu away (`power`).

### Other parental controls

- **Google Family Link** has no way for other apps to check its password or parent code. (Android has an interface for exactly this question, `RestrictionsManager.createLocalApprovalIntent`, but Google's apps in the Android 14 and 17 images do not answer it.) It works from the other side: Family Link treats this app like any app, so parents can lock, unlock, limit or block it from their own phone. Two rules of Android get in its way. An app that is out of time is paused, and Android takes its screen away even if it is pinned, but it never pauses the home screen. And there is no lock screen while an app is pinned. So parents who hold the device with this app should also set the limits in it. If Family Link allows only approved websites, its filter reaches into this app. Then add `thearcadeshelf` there, without `.com`, because an address would not cover `app.thearcadeshelf.com`, and the websites of the kids.
- **Android's own parental controls**: from Android 17 on, an app may ask Android for the parent's PIN (`CONFIRM_SUPERVISION_CREDENTIALS`), and that opens the parents area. Android 16 keeps the question for its own apps.
- **The screen lock** of the device can open it too, if the kids do not know it.

Parents switch on each of the last two in the parents area, and prove once that it works.

### Without Chrome

The pages come from Android System WebView, since Android 10 a part of its own. Chrome can be blocked, switched off or missing. If somebody has switched off the WebView itself, the app says so, opens the right page of the settings, and goes on by itself afterwards. Android 15 and newer switch it on again by themselves.

## Messages

All decisions are made in `shelf/shelf.js`, those of parents in `shelf/parents.js`. The apps only do what a page cannot. Both sides send short JSON texts: pages call `window.shelfHost.postMessage` (Android) or `window.ipc.postMessage` (desktop), the app calls `window.shelf.on({ev: …})`.

Library to app:

| `cmd` | Meaning |
| --- | --- |
| `hello` | The screen is ready, send `state` |
| `save {lib}` | Keep the settings, kid mode included |
| `get {id, v, z}`, `drop {id}` | Fetch or remove a pack |
| `keep {url}` | Fetch and keep a file from another site |
| `play {id, v, p, cs, name, fresh, cfg}` | Start a game of the shelf, or go on with it unless `fresh` |
| `open {id, url, name, fresh, to, apart, cfg}` | The same for a game or website from another site, `web` for the search. `to`: go to this address, even if another page of it is open. `apart`: with the memory of the parents. `cfg` has `only` in kid mode if only these hosts may open, `known` (the parents' list), `words` for pages that stay closed, `chats` (addresses of AI chats inside a search), and `site` for a website (its first page) |
| `check {url, ask}` | What do these services say about a site? For a parent, before allowing it (`gate`) |
| `safety` | How safe is this device? For the page "Safety check" (`gate`) |
| `link {url}` | Open an address in the normal browser |
| `full` | Full screen on or off (desktop) |
| `front {hush}`, `tip {text}` | Bring the library in front of the game or the other app, show a short text over it. `hush`: music of another app stops too |
| `apps`, `app {p, left}` | Which other apps does this device have? Open the one with this package name. `left`: so many seconds the children have for it, -1 without an end (Android, `apps`) |
| `pin {id, name}`, `quit` | Put a game on the home screen, leave (Android) |
| `stay {on}`, `home {on}`, `free` | Hold the device in the app, lead the home button here, remove the full lock (Android) |
| `try {on, none}` | A parent tries the way out before the first lock. `none`: the device has no volume buttons (Android, `guard` 2) |
| `level {loud, light}` | A parent chooses the volume or the brightness: let them hear and see it. `loud` -1: leave the volume. Without `light`: it is over (Android, `guard` 2) |
| `unlock {how}`, `page {name}` | Let Android ask for a parent (`device`, `parents`). Go to the home screen or a page of the settings (`leave`, `security`, `parents`, `network`, and with `apps` also `seen`: usage access, `me`: the page about this app, `notes`: its notifications) (Android) |

App to library:

| `ev` | Meaning |
| --- | --- |
| `state {kind, name, ver, code, needs, engine, hz, app, pins, guard, gate, apart, apps, have, lib, live}` | Everything the screen needs at the start. `name`: what the system calls the app, missing in one that is still called "Arcade Shelf". `guard`: 1 if this app can hold websites and times, 2 if it also has a number pad of its own and can hold the volume. `gate`: 1 if pages from other sites go through the gate, 0 if the web engine cannot do that, missing in an older app. `apart`: 1 if the visits of parents can have a memory of their own. `apps`: 2 if other apps can be on the shelf, 1 if that takes the full lock, missing in an older app and on a computer. The shelf offers only what the app can do |
| `part {id, n}`, `got {id, v}`, `miss {id, v, why}` | A download: bytes so far, done, or failed (`net`, `gone`, `space`, `bad`) |
| `dropped {id}`, `kept {url, text}` | Answers to `drop` and `keep` |
| `back {id, live, why}` | A game was left. `live`: it sleeps and can go on. `why`: `crash` or `web` if it failed |
| `pref {key, value}` | A setting was changed in the pause menu |
| `launch {id}` | Start this game (home screen icon, command line) |
| `backkey`, `shared {text}`, `ended`, `toast {text}` | The back key, a text shared from another app, the sleeping game was closed, a notice |
| `tick {ms, id, now, end}` | Kid mode: so long this game was in front (`id` empty: the library, `app:<package>`: another app), the right time, and whether the app goes away now. `ms` 0: another app has just come to the front, may it? |
| `blocked {id, url, why, part, gone}`, `ask {id, url, why}` | A page did not open, and why. `part`: only a frame in it. `gone`: there is no page to go back to. "Ask a parent" was pressed |
| `went {id, url, title}`, `stopped {n}` | This page is open now. The gate has stopped so much since the last time, `{"ad": 12, "bad": 1}` (kid mode) |
| `checked {url, why}`, `safety {patch, dns, sdk, secure}` | Answers to `check` and `safety`. `why` is empty if nothing bad is known. Only Android has something to say about the device: its last security update, a name server that somebody has set, whether it has a screen lock |
| `about {id, title, pic}` | The name and icon of an allowed website |
| `hold {held, home, owner, secure, ways, sdk, tried, vol, seen, notes, weak, users, lack}`, `unlocked {how, ok}` | How firmly Android holds the device and who else can prove a parent, and that answer. `tried`: 1 if a parent has used the number pad here, 2 if there are no volume buttons. `vol`: the volume in percent, -1 if no app can change it. For other apps: `seen`: the app may see which one is open. `notes`: it may show messages over them. `weak`: Android did not let the shelf come back. `users`: the device can have a guest. `lack`: these are on the list, but not on the device |
| `installed {list}`, `noapp {p, gone}`, `strayed {n}` | The other apps of this device (`p` package, `n` name, `k` kind as Android counts them, `w` a browser, `s` a store). That app did not open, `gone`: it is not here. The children were in the app with this name, which is not on the list, and are back |
| `tried`, `area` | A parent has used the way out in the trial. The app itself has asked for the PIN, so open the parents area |
| `released {all}` | A parent has ended kid mode on the number pad. `all`: from a computer, so the PIN is gone too |

Game (play layer) to app: `ready`, `leave`, `pref {key, value}`, `turn {way}`, `full` (F11) and `full {on}` (the game's own button), `ask` (about the page that did not open, `here`: about this one), `frame {url}` (a part was left out), `about {title, pic}`, and only from games of the shelf `share {title, text}` and `file {name, type, data}`. Pages from other sites can send these too, so an app must never do anything for them that could harm. App to play layer: `__shelfPlay.menu(back)`, `sleep()`, `wake()`, `tip(text)`, `blocked(url, why)`, `part(url, why)` (Mac and Linux: this part will not come).

## Build and run

- Android: `gradle assembleRelease` in `android/` with a JDK 17 or newer and the Android SDK (platform 36).
- Windows, Linux: `cargo run --release` in `desktop/`. Linux needs `libwebkit2gtk-4.1-dev` and `libssl-dev`. The program is called `arcade-shelf` until GitHub gives it the name of the app; with `<game id>` behind it, it starts that game at once.
- Mac: `bash desktop/pack-mac.sh <folder>` makes `Kidigator.app` and a zip.

GitHub builds everything on each push that touches `browser/`; the finished apps are the artifacts of the run "Build the gaming browser".

### The Android key

Phones only accept an update that is signed with the same key as the installed app. The permanent key is not in this repository. It belongs into the repository secret `SHELF_KEY`, as text (`base64 -w0 arcade-shelf.p12`). Keep a private copy: without it, installed apps can never be updated, and anyone who has it can make updates that phones accept. Without the secret, GitHub builds `Kidigator-test.apk` with a throwaway key.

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
| `node browser/test/gate.mjs` | The gate of the Android app, with pretend services and websites (needs Java, no phone). With `path/to/arcade-shelf` that of the desktop app. With `real` it asks the real services: do they still answer the way `web.js` expects? |
| `node browser/test/android.mjs app.apk` | The real app on a phone or an emulator |
| `node browser/test/android.mjs app.apk web` | The search, the three levels and everything that must stay closed, on an emulator |
| `node browser/test/android.mjs app.apk parents` | Kid mode the way a family uses it, on an emulator: it restarts it, hands it over to the app and switches parts of Android off |
| `node browser/test/android.mjs app.apk ways` | The lock, the volume and every way out, also of a page that hangs, an app that stands still, and under the full lock. On an emulator, too |
| `node browser/test/android.mjs app.apk apps` | Other apps on the shelf, with the ordinary and the full lock, and every way out of them, also on a tablet screen with its bar of apps. It makes a small movie player and a small game for this (`test/guests`, needs Java and the Android SDK). On an emulator, too |
| `node browser/test/desktop.mjs path/to/arcade-shelf` | The real program, with real keys and clicks |
| `node browser/test/desktop.mjs path/to/arcade-shelf web` | The search round of the phones, on a computer |

`test/sites.mjs` is the website of these tests, with every known way to leave an allowed page. `test/world.mjs` is a small web for the search rounds: a search engine, good sites, and some that the pretend services of `test/names.mjs` know as dangerous, for adults or as advertisements. It writes down every request, so a test can see what has slipped through the gate. The last steps go to the real web. A search engine that does not answer the computer itself either is no fault of the app, and the test says so. Android's web engine lists a page under its new address before it is there, so ask the page itself where it is. `android.mjs` and `desktop.mjs` take `every 1/3` as well, which starts every single game in the real app. `android.mjs app.apk often 25/40` starts the app and a game from nothing 25 times, presses the back key 50 times and goes back to the shelf 40 times, for faults that only come now and then. On GitHub both run with "Run workflow" or when a commit message contains `[every game]`; `[again]` runs only the second, longer. `[parents]` runs only the four rounds of kid mode, on Android 10 to 17, `[apps]` only the one about other apps (with `[only: beside|itself ends]` as well, only the steps with such words in their names, after the first two), and `[web]` only the search round, on phones and computers. (The simulated phones before Android 13 have a web engine that is too old for the games. For these rounds they get a newer one from Android's own open source project.) Every picture of the shelf that these rounds take is compared with the same page painted anew without its drawings (`still` in `android.mjs`). Around them nothing may change, or the web engine does not show what the page has drawn. When something fails, the pictures and the phone's own log are among the files of the run. The pages of both name no ground and no colour, like many simple ones. One that does would hide it if the app put a wrong ground under them.

The simulated phones there have no graphics card, so a heavy 3D game can take many seconds for one picture. If it takes too long, Android cancels the back key or shows that the app "isn't responding". The workflow therefore gives them four times the patience (`ro.hw_timeout_multiplier`, Android's own setting for slow devices). Without it, the test says why something was lost and tries again. A back key that gets lost for any other reason is a fault.

Every pack counts as one request to the site's Pages Function (`tools/game-guard.mjs`), and Cloudflare's free plan allows 100,000 a day for the whole account. One ordinary round fetches about 600. So do not let a test fetch every game again and again.

## Limits

- No check knows every dangerous site or every site for adults, and none looks at the words or pictures of a page. Level 0 is the only one that shows nothing new to a child.
- Google and Bing can show answers written by AI above what they have found. The app asks them not to, but they have no lock for it. Kiddle and DuckDuckGo do not have this problem here.
- The gate protects what is open in this app, not other apps or browsers on the device, also if they are on the shelf. For those, parents can set a private DNS in Android; the page "Safety check" says how.
- Saved games live in the app. They do not move over from a normal browser, or between devices.
- Online games on Mac and Linux need the address `shelf://thearcadeshelf.com` in `services/arcade-relay`, published with the workflow "Deploy Arcade Relay".
- WebKit on a Mac draws at most 60 pictures a second. Windows and Android follow the screen.
- Linux needs WebKitGTK 2.52 or newer: Ubuntu 24.04, Debian 13, Linux Mint 22 and later. With 2.50 (Ubuntu 22.04, Debian 12), full screen ends the app and games stand still after a pause, so the app says that the system is too old.
- The Windows and Mac versions are not signed by a paid developer account, so both systems warn at the first start.
- From 2027 on, Android wants to know who makes an app before somebody can install it by hand ([developer verification](https://developer.android.com/developer-verification)). For up to 50 devices, a "limited distribution" account is free and needs no ID; the app is registered there with its permanent key. Installing with `adb` stays free of it.
- Kid mode holds the app. Without the full lock, somebody who gets into the settings of the device can still remove the app. Without a screen lock on the device, a gesture ends the pinning, and safe mode is open to everyone.
- A pinned device can still be switched off, restarted and made dark with its power button. No app can change that, and it is one of the ways out.
- Unlock the device before a computer replaces or ends the app. If the home button leads here, Android 11 forgets to end the pinning with the app, and shows an empty screen until a restart.
- Android 10 has its gestures only together with its own home screen. With "Home button leads here" it shows the three buttons at the bottom instead, and keeps them until somebody changes that in its settings.
- Android does not tell apps whether its own parental controls have a PIN. If parents remove those controls one day, they should first switch off that way to unlock.

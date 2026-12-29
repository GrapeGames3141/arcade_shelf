//! The gaming browser on Windows, Mac and Linux: one window with the library and, instead of it, the running game.
//!
//! It uses the web engine that belongs to the system: WebView2 on Windows, WebKit on Mac and Linux. Nothing is decided
//! here. The library page (browser/shelf) says what to fetch and what to start; this program does what a page cannot
//! do. The messages between them are listed in browser/README.md.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod gate;
mod page;
mod store;

use gate::{Gate, Rules};
use page::Visit;
use serde_json::{Value, json};
use std::{
    path::PathBuf,
    process::Command,
    sync::Arc,
    thread,
    time::{Duration, Instant, SystemTime},
};
use store::{Answer, Pack, SITE, Store};
use tao::{
    dpi::LogicalSize,
    event::{Event, StartCause, WindowEvent},
    event_loop::{ControlFlow, EventLoopBuilder, EventLoopProxy},
    window::{Fullscreen, Theme, Window, WindowBuilder},
};
use wry::{NewWindowResponse, PermissionKind, PermissionResponse, RequestAsyncResponder, WebContext, WebView, WebViewBuilder, http::Request};

/// Raise it with every published version, like versionCode in browser/android/build.gradle.
const CODE: u32 = 5;
const NAME: &str = env!("APP_NAME");
const LAYER: &str = "window.__shelfPlay&&__shelfPlay.";
/// How often the library hears how long the children have played.
const TICK: Duration = Duration::from_secs(15);
const BACK: (u8, u8, u8, u8) = (18, 23, 19, 255);
const NO_PAGE: &str = "That page does not open.";

/// What the web views and the worker threads tell the window.
enum Say {
    Library(String),
    Game(u32, String),
    Tell(Value),
    Leave(u32, bool, &'static str),
    Go(u32, String),
    Title(u32, String),
    Went(u32, String),
    Failed(u32, String),
    Blocked(u32, String, String), // and why
    #[cfg(not(windows))]
    Part(u32, String, String),
    #[cfg(windows)]
    Found(u64, String),
    Link(String),
    Tip(String),
    Test(bool, String),
    Close,
}

/// What parents have decided. The library says so with every "save".
fn rules(lib: &Value) -> Rules {
    Rules::read(lib["kid"]["on"] == true, &lib["kid"]["hosts"], &lib["gate"])
}

/// What the parents have allowed, in the settings of a page.
fn only(cfg: &Value) -> String {
    format!("{}{}", cfg["only"], cfg["known"])
}

struct View {
    web: WebView,
    _context: WebContext, // must outlive the web view
}

struct Game {
    id: String,
    name: String,
    number: u32,
    own: bool,
    apart: bool, // a parent opened it with the search, and it remembers nothing for the kids
    shown: bool,
    begun: bool,     // a page of it is there
    only: String,    // the sites that were allowed when it was opened
    site: Value,     // its first page, if it is a website
    then: String,    // the page that follows as soon as the first one is there
    blocked: String, // the last page that did not open
    title: String,
    late: String, // what to say as soon as the page before is back
    view: View,
}

struct App {
    window: Window,
    say: EventLoopProxy<Say>,
    store: Arc<Store>,
    dir: PathBuf,
    library: Option<View>,
    game: Option<Game>,
    count: u32,
    gate: Arc<Gate>,
    beat: Instant, // up to when the time of the children is counted
    ready: bool,
    alive: bool,
    born: Instant,
    first: Option<String>,
}

/// Until version 1.2, pages from other sites lived beside the games of the shelf. Now they have an engine of their own, with the gate in
/// front of it, and what they have saved moves along once.
#[cfg(windows)]
fn move_saves(dir: &std::path::Path) {
    let (old, new) = (dir.join("web").join("EBWebView"), dir.join("web-other").join("EBWebView"));
    if old.join("WV2Profile_web").exists() && !new.exists() && std::fs::create_dir_all(&new).is_ok() {
        let _ = std::fs::copy(old.join("Local State"), new.join("Local State"));
        let _ = std::fs::rename(old.join("WV2Profile_web"), new.join("WV2Profile_web"));
    }
}

fn main() {
    if std::env::var_os("SHELF_TEST").is_some_and(|what| what == "gate") {
        return gate::test();
    }
    let dir = data_dir();
    let _ = std::fs::create_dir_all(&dir);
    // Two copies at once would write over each other's settings.
    let lock = std::fs::File::create(dir.join("lock"));
    if lock.as_ref().is_ok_and(|f| f.try_lock().is_err()) {
        come_to_front();
        return;
    }
    #[cfg(windows)]
    move_saves(&dir);
    let events = EventLoopBuilder::<Say>::with_user_event().build();
    #[cfg(target_os = "linux")]
    if too_old() {
        return no_engine("it is too old");
    }
    let store = Store::new(dir.clone());
    let place = store.state("window.json");
    let side = |name: &str, or: f64| place[name].as_f64().filter(|x| (300.0..6000.0).contains(x)).unwrap_or(or);
    let (w, h) = (side("w", 1280.0), side("h", 820.0));
    let small_screen = events.primary_monitor().is_some_and(|m| {
        let room = m.size().to_logical::<f64>(m.scale_factor());
        room.width < w + 40.0 || room.height < h + 90.0
    });
    let window = WindowBuilder::new()
        .with_title(NAME)
        .with_inner_size(LogicalSize::new(w, h))
        .with_min_inner_size(LogicalSize::new(380.0, 420.0))
        .with_maximized(place["max"] == true || small_screen)
        .with_theme(Some(Theme::Dark))
        .with_background_color(BACK)
        .build(&events)
        .expect("a window");
    dress(&window);
    let gate = Gate::new(rules(&store.state("state.json")));
    let mut app = App {
        window,
        say: events.create_proxy(),
        store: Arc::new(store),
        dir,
        library: None,
        game: None,
        count: 0,
        gate,
        beat: Instant::now(),
        ready: false,
        alive: false,
        born: Instant::now(),
        first: std::env::args().nth(1).filter(|a| !a.starts_with('-')),
    };
    if let Err(e) = app.open_library() {
        no_engine(&e.to_string());
        return;
    }
    #[cfg(target_os = "macos")]
    let _menu = mac_menu();
    if testing() {
        listen_to_test(app.say.clone());
    }

    events.run(move |event, _, flow| {
        if app.alive && app.kid() && app.beat.elapsed() >= TICK {
            app.tick();
        }
        *flow = match app.alive {
            false => ControlFlow::WaitUntil(Instant::now() + Duration::from_secs(1)),
            true if app.kid() => ControlFlow::WaitUntil(app.beat + TICK),
            true => ControlFlow::Wait,
        };
        let _ = &lock;
        match event {
            Event::UserEvent(Say::Close) | Event::WindowEvent { event: WindowEvent::CloseRequested, .. } => *flow = ControlFlow::Exit,
            Event::UserEvent(say) => app.hear(say),
            Event::NewEvents(StartCause::ResumeTimeReached { .. }) if !app.alive && app.born.elapsed() > Duration::from_secs(15) => {
                // New screens from the site that never answer: go back to the ones this app came with.
                app.alive = true;
                if app.store.screens_fail() {
                    let _ = app.open_library();
                }
            }
            Event::WindowEvent { event: WindowEvent::Resized(_) | WindowEvent::ScaleFactorChanged { .. }, .. } => app.fit(),
            Event::WindowEvent { event: WindowEvent::Focused(true), .. } => app.focus(),
            Event::LoopDestroyed => {
                app.remember_window();
                app.game = None;
                app.library = None;
            }
            _ => {}
        }
    });
}

/// Answer a page from a thread of its own, so that a slow file or a slow network holds up nobody.
fn serve(to: RequestAsyncResponder, work: impl FnOnce() -> Answer + Send + 'static) {
    thread::spawn(move || {
        let answer = work();
        #[cfg(not(target_os = "macos"))]
        to.respond(answer);
        // A Mac wants its answers on the main thread. There, a page cannot take its request back in the middle of one, and a game
        // that was closed in the meantime is not cleared away by the wrong thread.
        #[cfg(target_os = "macos")]
        dispatch2::DispatchQueue::main().exec_async(move || to.respond(answer));
    });
}

impl App {
    // ---------- the library ----------

    fn open_library(&mut self) -> wry::Result<()> {
        self.library = None;
        self.ready = false;
        self.born = Instant::now();
        let (say, store) = (self.say.clone(), self.store.clone());
        let mut context = WebContext::new(Some(self.dir.join(if cfg!(windows) { "web" } else { "library" })));
        let b = builder(&mut context, true)
            // On Windows this is https://app.thearcadeshelf.com, elsewhere app://thearcadeshelf.com.
            .with_asynchronous_custom_protocol("app".into(), move |_, r, answer| {
                let store = store.clone();
                serve(answer, move || store.for_library(&r));
            })
            .with_ipc_handler(move |r: Request<String>| drop(say.send_event(Say::Library(r.into_body()))))
            .with_navigation_handler(|url| url.starts_with("app:") || url.starts_with("https://app.thearcadeshelf.com/"))
            .with_new_window_req_handler(|_, _| NewWindowResponse::Deny)
            .with_url("app://thearcadeshelf.com/shelf.html");
        let web = attach(b, &self.window)?;
        #[cfg(target_os = "macos")]
        {
            allow_mouse_lock(&web);
            page::listen(&web);
        }
        self.library = Some(View { web, _context: context });
        Ok(())
    }

    fn tell(&self, e: &Value) {
        if let Some(l) = &self.library {
            let _ = l.web.evaluate_script(&format!("window.shelf&&shelf.on({e})"));
        }
    }

    fn hear(&mut self, say: Say) {
        match say {
            Say::Library(text) => self.hear_library(serde_json::from_str(&text).unwrap_or_default()),
            Say::Game(number, text) if self.is(number) => self.hear_game(serde_json::from_str(&text).unwrap_or_default()),
            Say::Leave(number, live, why) if self.is(number) => self.leave(live, why),
            Say::Go(number, url) if self.is(number) => {
                if let Some(g) = &self.game {
                    let _ = g.view.web.load_url(&url);
                }
            }
            Say::Title(number, title) if self.is(number) => self.game.iter_mut().for_each(|g| g.title = title.clone()),
            Say::Went(number, url) if self.is(number) => self.went(&url),
            Say::Failed(number, url) if self.is(number) => self.failed(url),
            Say::Blocked(number, url, why) if self.is(number) => self.blocked(url, &why),
            #[cfg(not(windows))]
            Say::Part(number, url, why) if self.is(number) => {
                self.gate.count(&host(&url), &why);
                if let Some(g) = &self.game {
                    let _ = g.view.web.evaluate_script(&format!("{LAYER}part({},{})", json!(url), json!(why)));
                }
            }
            #[cfg(windows)]
            Say::Found(job, why) => page::found(job, &why),
            Say::Tell(e) => self.tell(&e),
            Say::Link(url) => self.link(&url),
            Say::Tip(text) => self.tip(&text),
            Say::Test(in_game, code) => {
                if let Some(w) = if in_game { self.game.as_ref().map(|g| &g.view.web) } else { self.library.as_ref().map(|l| &l.web) } {
                    let _ = w.evaluate_script(&code);
                }
            }
            _ => {}
        }
    }

    fn hear_library(&mut self, m: Value) {
        let text = |name: &str| m[name].as_str().unwrap_or("").to_owned();
        let (id, v, url) = (text("id"), text("v"), text("url"));
        log(&format!("library {m}"));
        match m["cmd"].as_str().unwrap_or("") {
            "hello" => self.hello(),
            "save" => {
                if !self.alive {
                    self.alive = true;
                    self.store.screens_work();
                }
                let was = self.kid();
                self.gate.rules(rules(&m["lib"]));
                if !was {
                    self.beat = Instant::now();
                }
                self.store.save("state.json", &m["lib"]);
            }
            "get" => {
                let (store, say) = (self.store.clone(), self.say.clone());
                thread::spawn(move || {
                    let mut last = Instant::now();
                    let why = store.get(&id, &v, |n| {
                        if last.elapsed() > Duration::from_millis(120) {
                            last = Instant::now();
                            let _ = say.send_event(Say::Tell(json!({ "ev": "part", "id": id, "n": n })));
                        }
                    });
                    log(&format!("get {id}: {}", if why.is_empty() { "here" } else { why }));
                    let e = if why.is_empty() { json!({ "ev": "got", "id": id, "v": v }) } else { json!({ "ev": "miss", "id": id, "v": v, "why": why }) };
                    let _ = say.send_event(Say::Tell(e));
                });
            }
            "keep" => {
                let (store, say) = (self.store.clone(), self.say.clone());
                thread::spawn(move || {
                    let css = store.keep(&url);
                    let _ = say.send_event(Say::Tell(json!({ "ev": "kept", "url": url, "text": css })));
                });
            }
            "drop" => {
                self.store.remove(&id);
                self.tell(&json!({ "ev": "dropped", "id": id }));
            }
            "play" => self.play(m, true),
            "open" => self.play(m, false),
            "front" if self.shown() => self.leave(true, ""),
            // What is known about a site, before a parent allows it.
            "check" => {
                let (gate, say) = (self.gate.clone(), self.say.clone());
                thread::spawn(move || say.send_event(Say::Tell(json!({ "ev": "checked", "url": url, "why": gate.look(&host(&url), &m["ask"]) }))));
            }
            "safety" => self.tell(&json!({ "ev": "safety" })),
            "tip" => self.tip(&text("text")),
            "link" => self.link(&url),
            "full" => self.full(None),
            _ => {}
        }
    }

    fn hello(&mut self) {
        let engine = format!("{} {}", if cfg!(windows) { "WebView2" } else { "WebKit" }, wry::webview_version().unwrap_or_default());
        let store = &self.store;
        let e = json!({
            "ev": "state", "kind": "desktop", "name": NAME, "ver": env!("CARGO_PKG_VERSION"), "code": CODE, "needs": store::NEEDS, "engine": engine, "hz": 60,
            "app": store.screens(), "have": *store.have.lock().unwrap(), "lib": store.state("state.json"), "live": self.game.as_ref().map(|g| &g.id),
            "guard": 1, "gate": u8::from(page::possible()), "apart": u8::from(page::possible()),
        });
        self.tell(&e);
        self.ready = true;
        if let Some(id) = self.first.take() {
            self.tell(&json!({ "ev": "launch", "id": id }));
        }
    }

    // ---------- for parents ----------

    fn kid(&self) -> bool {
        self.gate.kid()
    }

    /// Why this address must not fill the window, as far as that is known without a look at the network.
    fn closed(&self, url: &str) -> String {
        self.gate.page(&host(url)).unwrap_or_default()
    }

    /// The library counts how long the children play (browser/shelf/parents.js), and says when the time is up.
    fn tick(&mut self) {
        let ms = if self.window.is_minimized() { 0 } else { self.beat.elapsed().as_millis() as u64 };
        self.beat = Instant::now();
        if !self.ready || !self.kid() {
            return;
        }
        let stopped = self.gate.stopped();
        if !stopped.is_empty() {
            self.tell(&json!({ "ev": "stopped", "n": stopped }));
        }
        let id = self.game.as_ref().filter(|g| g.shown).map_or("", |g| &g.id);
        let now = SystemTime::now().duration_since(SystemTime::UNIX_EPOCH).unwrap_or_default().as_millis() as u64;
        self.tell(&json!({ "ev": "tick", "ms": ms, "id": id, "now": now }));
    }

    /// A page was on its way that must not open. The page before it stays, or the shelf says what happened.
    fn blocked(&mut self, url: String, why: &str) {
        self.gate.count(&host(&url), why);
        let Some(g) = &mut self.game else { return };
        g.blocked = url.clone();
        let (id, gone) = (g.id.clone(), !g.begun);
        log(&format!("blocked {why} {url}"));
        self.tell(&json!({ "ev": "blocked", "id": id, "url": url, "why": why, "gone": gone }));
        if gone {
            self.leave(false, "");
        } else if let Some(g) = &self.game {
            let _ = g.view.web.evaluate_script(&format!("{LAYER}blocked({},{})", json!(url), json!(why)));
        }
    }

    /// A page did not come. Then it was the gate, or something is wrong with the site or with the network.
    fn failed(&mut self, url: String) {
        let why = self.closed(&url);
        log(&format!("failed {url}"));
        let Some(g) = &mut self.game else { return };
        if !why.is_empty() {
            self.blocked(url, &why);
        } else if !g.begun {
            self.leave(false, "web");
        } else if cfg!(windows) {
            // Here a page of the web engine about it has taken the place, and nothing of ours is on that.
            g.late = NO_PAGE.into();
            let _ = g.view.web.go_back();
        } else {
            self.tip(NO_PAGE);
        }
    }

    /// A page from another site is there. The window shows which one, because there is no other place for it.
    fn went(&mut self, url: &str) {
        let Some(g) = self.game.as_mut().filter(|g| !g.own && web_address(url)) else { return };
        g.begun = true;
        g.name = host(url).trim_start_matches("www.").into();
        let (e, late, name) = (json!({ "ev": "went", "id": g.id, "url": url, "title": g.title }), std::mem::take(&mut g.late), title(&g.name));
        if self.shown() {
            self.window.set_title(&name);
        }
        self.tell(&e);
        if !late.is_empty() {
            self.tip(&late);
        }
    }

    // ---------- games ----------

    fn is(&self, number: u32) -> bool {
        self.game.as_ref().is_some_and(|g| g.number == number)
    }

    fn shown(&self) -> bool {
        self.game.as_ref().is_some_and(|g| g.shown)
    }

    fn play(&mut self, mut m: Value, own: bool) {
        let (id, mut then) = (m["id"].as_str().unwrap_or("").to_owned(), String::new());
        if let Some(g) = self.game.as_ref().filter(|g| g.id == id && g.apart == (m["apart"] == true) && m["fresh"] != true) {
            let (here, url, to) = (g.view.web.url().unwrap_or_default(), m["url"].as_str().unwrap_or("").to_owned(), m["to"] == true);
            let stays = own || self.closed(&here).is_empty();
            let next = to && stays && url == g.blocked; // the page that this one wanted, and a parent has just allowed it
            if own || g.only == only(&m["cfg"]) && (next || g.site == m["cfg"]["site"]) {
                if to || !stays {
                    let _ = g.view.web.load_url(&url);
                }
                return self.show();
            }
            // The parents have changed something since, so the page begins anew. The one that it wanted comes after it: so there is a way back.
            if next || !to && stays {
                m["url"] = json!(here);
            }
            if next {
                then = url;
            }
        }
        self.close();
        self.count += 1;
        let (url, why) = (m["url"].as_str().unwrap_or("").to_owned(), if own { String::new() } else { self.gate.begin(&host(m["url"].as_str().unwrap_or(""))).unwrap_or_default() });
        if !why.is_empty() {
            self.tell(&json!({ "ev": "back", "id": id, "live": false, "why": "" }));
            return self.tell(&json!({ "ev": "blocked", "id": id, "url": url, "why": why, "gone": true }));
        }
        let pack = own.then(|| self.store.open(&id)).flatten().map(Arc::new);
        if own && pack.is_none() {
            // The file is gone or broken. Forget it, then the next click fetches it again.
            self.store.remove(&id);
            self.tell(&json!({ "ev": "dropped", "id": id }));
        }
        let mut result = if own && pack.is_none() { Err("not here".into()) } else { self.start(&m, pack) };
        for _ in 0..10 {
            // The web engine of the last start of this app, which had another gate, can still be about to end.
            if result.is_err() && !own && cfg!(windows) {
                thread::sleep(Duration::from_millis(300));
                result = self.start(&m, None);
            }
        }
        log(&format!("play {id}: {}", result.as_ref().map_or_else(|e| e.clone(), |_| "started".into())));
        match result {
            Ok(view) => {
                let (name, only, site) = (m["name"].as_str().unwrap_or("").into(), only(&m["cfg"]), m["cfg"]["site"].clone());
                self.game = Some(Game { id, name, number: self.count, own, apart: m["apart"] == true, shown: false, begun: false, only, site, then, blocked: String::new(), title: String::new(), late: String::new(), view });
                self.show();
            }
            Err(_) => self.tell(&json!({ "ev": "back", "id": id, "live": false, "why": "web" })),
        }
    }

    /// The game is over, and with it everything that a page had to do with the world.
    fn close(&mut self) {
        if self.game.take().is_some_and(|g| !g.own) {
            self.gate.shut();
        }
    }

    /// A game of the shelf comes with its pack. Without one it is a page from somewhere else.
    fn start(&self, m: &Value, pack: Option<Arc<Pack>>) -> Result<View, String> {
        let (number, say, store, own) = (self.count, self.say.clone(), self.store.clone(), pack.is_some());
        let layer = format!("self.__shelfCfg={};\n{}", m["cfg"], String::from_utf8_lossy(&store.screen("play.js").unwrap_or_default()));
        let apart = m["apart"] == true;
        let mut context = WebContext::new(Some(self.dir.join(if own { "web" } else if apart && !cfg!(windows) { "web-parents" } else { "web-other" })));
        // On pages from other sites it runs in their parts too: there it stops those that parents have not allowed.
        let mut b = builder(&mut context, own).with_initialization_script_for_main_only(layer, own);
        let heard = say.clone();
        b = b.with_ipc_handler(move |r: Request<String>| drop(heard.send_event(Say::Game(number, r.into_body()))));

        let mut visit = None;
        let address = if let Some(pack) = pack {
            let charset = m["cs"].as_str().filter(|c| !c.is_empty()).unwrap_or("utf-8").to_owned();
            // On Windows the scheme "thearcadeshelf" becomes https://thearcadeshelf.*, so games run at their real address.
            let scheme = if cfg!(windows) { "thearcadeshelf" } else { "shelf" };
            let (files, from) = (pack.clone(), store.clone());
            b = b.with_asynchronous_custom_protocol(scheme.into(), move |_, r, answer| {
                let (files, from, charset) = (files.clone(), from.clone(), charset.clone());
                serve(answer, move || from.for_game(&files, &charset, &r));
            });
            #[cfg(windows)]
            for (scheme, start) in [("fonts", "https://fonts."), ("cdnjs", "https://cdnjs."), ("cdn", "https://cdn."), ("unpkg", "https://unpkg.")] {
                let from = store.clone();
                b = b.with_asynchronous_custom_protocol(scheme.into(), move |_, r, answer| {
                    let address = r.uri().to_string().replacen(&format!("{scheme}://"), start, 1);
                    let from = from.clone();
                    serve(answer, move || from.outside(&address));
                });
            }
            let out = say.clone();
            b = b.with_navigation_handler(move |url| own_page(&pack, number, &out, &url));
            let out = say.clone();
            b = b.with_new_window_req_handler(move |url, _| {
                let _ = out.send_event(Say::Link(url));
                NewWindowResponse::Deny
            });
            format!("{}{}", if cfg!(windows) { SITE } else { "shelf://thearcadeshelf.com/" }, m["p"].as_str().unwrap_or(""))
        } else {
            let url = m["url"].as_str().filter(|u| web_address(u)).ok_or("not an address")?.to_owned();
            let v = Visit { number, door: self.gate.port().map_err(|e| e.to_string())?, gate: self.gate.clone(), out: say.clone(), apart };
            let (gate, site) = (self.gate.clone(), host(&url));
            thread::spawn(move || gate.decide(&site)); // the page waits for this anyway
            b = page::prepare(b, &v);
            // The clipboard belongs to the person, not to a website. Nor does one get anything else that it would have to ask for.
            b = b.with_clipboard(false).with_permission_handler(|kind| match kind {
                PermissionKind::PointerLock => PermissionResponse::Allow,
                PermissionKind::Autoplay | PermissionKind::Sensors | PermissionKind::AutomaticDownloads | PermissionKind::FileSystemAccess => PermissionResponse::Default,
                _ => PermissionResponse::Deny,
            });
            // A link that wants a new window: one page is open here, so it takes its place. A game that somebody has added leaves it to the normal browser, but not in kid mode.
            let (stay, out) = (m["cfg"]["search"] == true, v.clone());
            b = b.with_new_window_req_handler(move |url, _| {
                let _ = out.out.send_event(if web_address(&url) && (stay || out.gate.kid()) { Say::Go(number, url) } else { Say::Link(url) });
                NewWindowResponse::Deny
            });
            let out = say.clone();
            b = b.with_document_title_changed_handler(move |title| drop(out.send_event(Say::Title(number, title))));
            // A page to read, not a game: the usual keys make it bigger.
            b = b.with_hotkeys_zoom(m["cfg"]["site"].is_string());
            visit = Some(v);
            url
        };
        let (gate, done) = (self.gate.clone(), say.clone());
        let no = say.clone();
        b = b
            .with_download_started_handler(move |_, path| {
                if !own && gate.kid() {
                    let _ = no.send_event(Say::Tip("Files from websites are not saved in here.".into()));
                    return false;
                }
                let name = path.file_name().map(|n| n.to_owned()).unwrap_or_else(|| "arcade-shelf".into());
                if let Some(free) = free_name(&downloads(), &name.to_string_lossy()) {
                    *path = free;
                }
                true
            })
            .with_download_completed_handler(move |_, _, good| drop(done.send_event(Say::Tip(if good { "Saved in Downloads" } else { "That file could not be saved." }.into()))));
        #[cfg(target_os = "macos")]
        {
            use wry::WebViewBuilderExtDarwin;
            let out = say.clone();
            b = b.with_on_web_content_process_terminate_handler(move || drop(out.send_event(Say::Leave(number, false, "crash"))));
        }
        // A page from another site comes only after everything that looks after it is there.
        let web = attach(if own { b.with_url(&address) } else { b }, &self.window).map_err(|e| e.to_string())?;
        if let Some(visit) = visit {
            page::check(&web, &visit)?;
            web.load_url(&address).map_err(|e| e.to_string())?;
        }
        watch(&web, number, say);
        Ok(View { web, _context: context })
    }

    fn hear_game(&mut self, m: Value) {
        let Some(g) = &mut self.game else { return };
        let (own, id) = (g.own, g.id.clone());
        log(&format!("game {m}"));
        match m["cmd"].as_str().unwrap_or("") {
            // The page is there now, so the keyboard belongs to it.
            "ready" => {
                g.begun = own || web_address(&g.view.web.url().unwrap_or_default());
                let then = std::mem::take(&mut g.then);
                if !then.is_empty() {
                    let _ = g.view.web.load_url(&then);
                }
                self.focus();
            }
            "leave" => self.leave(true, ""),
            // About the page that did not open, or ("here") about this one.
            "ask" => {
                let page = if m["here"] == true { g.view.web.url().unwrap_or_default() } else { g.blocked.clone() };
                if !page.is_empty() {
                    self.leave(true, "");
                    self.tell(&json!({ "ev": "ask", "id": id, "url": page, "why": self.closed(&page) }));
                }
            }
            "frame" if m["url"].is_string() => self.tell(&json!({ "ev": "blocked", "id": id, "url": m["url"], "why": self.closed(m["url"].as_str().unwrap_or("")), "part": true })),
            "about" if !own => self.tell(&json!({ "ev": "about", "id": id, "title": m["title"].as_str(), "pic": m["pic"].as_str() })),
            "pref" => self.tell(&json!({ "ev": "pref", "key": m["key"], "value": m["value"] })),
            // A Mac gives a page the full screen by itself. Everywhere else the window has to follow.
            "full" if m["on"].is_boolean() => {
                if !cfg!(target_os = "macos") {
                    self.full(m["on"].as_bool());
                }
            }
            "full" => self.full(None),
            "link" if own => self.link(m["url"].as_str().unwrap_or("")),
            _ => {}
        }
    }

    /// Put the game in front, new or as it was left.
    fn show(&mut self) {
        self.tick();
        let Some(g) = &mut self.game else { return };
        g.shown = true;
        let _ = g.view.web.set_visible(true);
        let _ = g.view.web.evaluate_script(&format!("{LAYER}wake()"));
        if let Some(l) = &self.library {
            let _ = l.web.set_visible(false);
        }
        self.window.set_title(&title(&g.name));
        self.fit();
        self.focus();
    }

    /// Back to the library. The game sleeps behind it, so that it can go on at once, unless it is over.
    fn leave(&mut self, live: bool, why: &str) {
        self.tick();
        let Some(g) = &mut self.game else { return };
        g.shown = false;
        let id = g.id.clone();
        let _ = g.view.web.evaluate_script(&format!("{LAYER}sleep()"));
        let _ = g.view.web.set_visible(false);
        if !live {
            self.close();
        }
        if let Some(l) = &self.library {
            let _ = l.web.set_visible(true);
        }
        self.window.set_title(NAME);
        self.fit();
        self.focus();
        self.tell(&json!({ "ev": "back", "id": id, "live": live, "why": why }));
    }

    fn tip(&self, text: &str) {
        if let Some(g) = &self.game {
            let _ = g.view.web.evaluate_script(&format!("{LAYER}tip({})", json!(text)));
        }
    }

    // ---------- the window ----------

    fn front(&self) -> Option<&WebView> {
        self.game.as_ref().filter(|g| g.shown).map(|g| &g.view.web).or(self.library.as_ref().map(|l| &l.web))
    }

    fn focus(&self) {
        if let Some(w) = self.front() {
            let _ = w.focus();
        }
    }

    fn fit(&self) {
        #[cfg(not(target_os = "linux"))] // GTK does this by itself
        for w in self.library.iter().map(|l| &l.web).chain(self.game.iter().map(|g| &g.view.web)) {
            let _ = w.set_bounds(area(&self.window));
        }
    }

    fn full(&self, on: Option<bool>) {
        let now = self.window.fullscreen().is_some();
        if on != Some(now) {
            self.window.set_fullscreen((!now).then_some(Fullscreen::Borderless(None)));
        }
    }

    fn remember_window(&self) {
        let size = self.window.inner_size().to_logical::<f64>(self.window.scale_factor());
        let mut place = json!({ "max": self.window.is_maximized() });
        if self.window.is_maximized() || self.window.fullscreen().is_some() {
            let old = self.store.state("window.json");
            place["w"] = old["w"].clone();
            place["h"] = old["h"].clone();
        } else {
            place["w"] = json!(size.width.round());
            place["h"] = json!(size.height.round());
        }
        self.store.save("window.json", &place);
    }

    /// Open an address in the normal browser.
    fn link(&self, url: &str) {
        if !(web_address(url) || url.starts_with("mailto:")) {
            return;
        }
        if self.kid() {
            return self.tip("Links are off in kid mode.");
        }
        let _ = if cfg!(windows) {
            Command::new("rundll32").args(["url.dll,FileProtocolHandler", url]).spawn()
        } else if cfg!(target_os = "macos") {
            Command::new("open").arg(url).spawn()
        } else {
            Command::new("xdg-open").arg(url).spawn()
        };
    }
}

/// Where a page of the shelf may go: inside its own game. The link to the Arcade Shelf leads back to this library, other sites to the normal browser.
fn own_page(pack: &Pack, number: u32, say: &EventLoopProxy<Say>, url: &str) -> bool {
    if url.starts_with("about:") || url.starts_with("blob:") || url.starts_with("data:") {
        return true;
    }
    if host(url) != "thearcadeshelf.com" && host(url) != "com" {
        let _ = say.send_event(Say::Link(url.into()));
        return false;
    }
    let path = url.split("://").nth(1).and_then(|u| u.split_once('/')).map_or("", |u| u.1).split(['?', '#']).next().unwrap_or("");
    let inside = pack.find(&path.replace("%20", " ")).is_some();
    if !inside {
        let _ = say.send_event(Say::Leave(number, true, ""));
    }
    inside
}

fn title(name: &str) -> String {
    format!("{name} · {NAME}")
}

fn web_address(url: &str) -> bool {
    url.starts_with("https://") || url.starts_with("http://")
}

/// The host of an address as the web engine writes it. "name:password@" may stand before it, and a page must not hide behind that.
fn host(url: &str) -> String {
    let place = url.split_once("://").map_or("", |u| u.1).split(['/', '\\', '?', '#']).next().unwrap_or("");
    place.rsplit('@').next().unwrap_or("").split(':').next().unwrap_or("").trim_end_matches('.').to_ascii_lowercase()
}

/// What both web views have in common. Our own pages stand on the dark ground of the shelf. All others get the white one of every browser:
/// many simple pages name none of their own, and their words are black.
fn builder(context: &mut WebContext, own: bool) -> WebViewBuilder<'_> {
    let b = WebViewBuilder::new_with_web_context(context);
    let b = if own { b.with_background_color(BACK) } else { b }
        .with_autoplay(true)
        .with_hotkeys_zoom(false)
        .with_back_forward_navigation_gestures(false)
        .with_general_autofill_enabled(false)
        .with_clipboard(true)
        .with_devtools(std::env::var_os("SHELF_DEVTOOLS").is_some())
        .with_permission_handler(|kind| match kind {
            PermissionKind::Microphone | PermissionKind::Camera | PermissionKind::Geolocation | PermissionKind::Notifications => PermissionResponse::Deny,
            PermissionKind::PointerLock => PermissionResponse::Allow,
            _ => PermissionResponse::Default,
        });
    #[cfg(windows)]
    let b = {
        use wry::WebViewBuilderExtWindows;
        // Games get every key (F5, Ctrl+W and so on), no browser menus, and the fast graphics card of a laptop with two.
        // All web views must ask for the same arguments, because they share one engine.
        b.with_https_scheme(true).with_browser_accelerator_keys(false).with_default_context_menus(false).with_additional_browser_args(
            "--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection --autoplay-policy=no-user-gesture-required --force_high_performance_gpu",
        )
    };
    b
}

#[cfg(target_os = "linux")]
fn attach(b: WebViewBuilder, window: &Window) -> wry::Result<WebView> {
    use tao::platform::unix::WindowExtUnix;
    use wry::WebViewBuilderExtUnix;
    b.build_gtk(window.default_vbox().expect("the inside of the window"))
}

#[cfg(not(target_os = "linux"))]
fn attach(b: WebViewBuilder, window: &Window) -> wry::Result<WebView> {
    b.with_bounds(area(window)).build_as_child(window)
}

#[cfg(not(target_os = "linux"))]
fn area(window: &Window) -> wry::Rect {
    let size = window.inner_size();
    wry::Rect { position: tao::dpi::PhysicalPosition::new(0, 0).into(), size: tao::dpi::PhysicalSize::new(size.width, size.height).into() }
}

/// Notice when the engine of a game stops, so that the library can come back.
#[cfg(windows)]
fn watch(web: &WebView, number: u32, say: EventLoopProxy<Say>) {
    use webview2_com::{Microsoft::Web::WebView2::Win32::*, ProcessFailedEventHandler};
    use wry::WebViewExtWindows;
    let handler = ProcessFailedEventHandler::create(Box::new(move |_, args| {
        let mut kind = COREWEBVIEW2_PROCESS_FAILED_KIND_BROWSER_PROCESS_EXITED;
        if let Some(args) = args {
            unsafe { args.ProcessFailedKind(&mut kind)? };
        }
        if kind == COREWEBVIEW2_PROCESS_FAILED_KIND_RENDER_PROCESS_EXITED || kind == COREWEBVIEW2_PROCESS_FAILED_KIND_BROWSER_PROCESS_EXITED {
            let _ = say.send_event(Say::Leave(number, false, "crash"));
        }
        Ok(())
    }));
    let mut token = Default::default();
    unsafe {
        let _ = web.webview().add_ProcessFailed(&handler, &mut token);
    }
}

#[cfg(target_os = "linux")]
fn watch(web: &WebView, number: u32, say: EventLoopProxy<Say>) {
    use webkit2gtk::WebViewExt;
    use wry::WebViewExtUnix;
    web.webview().connect_web_process_terminated(move |_, _| drop(say.send_event(Say::Leave(number, false, "crash"))));
}

#[cfg(target_os = "macos")]
fn watch(_: &WebView, _: u32, _: EventLoopProxy<Say>) {}

#[cfg(target_os = "linux")]
fn dress(window: &Window) {
    use gtk::prelude::GtkWindowExt;
    use tao::platform::unix::WindowExtUnix;
    let icon = gtk::gdk_pixbuf::Pixbuf::from_read(std::io::Cursor::new(include_bytes!("../../icon/linux.png")));
    window.gtk_window().set_icon(icon.ok().as_ref());
}

#[cfg(windows)]
fn dress(window: &Window) {
    use tao::{platform::windows::IconExtWindows, window::Icon};
    window.set_window_icon(Icon::from_resource(1, None).ok());
}

#[cfg(target_os = "macos")]
fn dress(_: &Window) {}

/// WebKit asks the app before a game may catch the mouse, with a call that wry does not answer. Say yes to it. This has to
/// happen before the web view of a game exists, so the library's is used: they share the class that gets the calls.
#[cfg(target_os = "macos")]
fn allow_mouse_lock(web: &WebView) {
    use objc2::{
        ffi::{class_addMethod, object_getClass},
        msg_send,
        runtime::{AnyObject, Bool, Imp, Sel},
        sel,
    };
    use wry::WebViewExtMacOS;
    type Yes = unsafe extern "C-unwind" fn(*mut AnyObject, Sel, *mut AnyObject, &block2::Block<dyn Fn(Bool)>);
    unsafe extern "C-unwind" fn yes(_: *mut AnyObject, _: Sel, _: *mut AnyObject, answer: &block2::Block<dyn Fn(Bool)>) {
        answer.call((Bool::YES,));
    }
    unsafe {
        let asked: *mut AnyObject = msg_send![&*web.webview(), UIDelegate];
        if !asked.is_null() {
            let yes = std::mem::transmute::<Yes, Imp>(yes);
            class_addMethod(object_getClass(asked) as *mut _, sel!(_webViewDidRequestPointerLock:completionHandler:), yes, c"v@:@@?".as_ptr());
        }
    }
}

/// Without a menu, a Mac app has no Cmd+Q and no copy and paste.
#[cfg(target_os = "macos")]
fn mac_menu() -> muda::Menu {
    use muda::{Menu, PredefinedMenuItem as Item, Submenu};
    let menu = Menu::new();
    let app = Submenu::with_items(NAME, true, &[&Item::hide(None), &Item::quit(None)]).unwrap();
    let edit = Submenu::with_items("Edit", true, &[&Item::cut(None), &Item::copy(None), &Item::paste(None), &Item::select_all(None)]).unwrap();
    let view = Submenu::with_items("Window", true, &[&Item::minimize(None), &Item::fullscreen(None)]).unwrap();
    let _ = menu.append_items(&[&app, &edit, &view]);
    menu.init_for_nsapp();
    menu
}

/// The folder keeps the first name of the app (Arcade Shelf). In it are the settings, the games and what they have saved.
fn data_dir() -> PathBuf {
    if let Some(dir) = std::env::var_os("SHELF_DATA") {
        return dir.into();
    }
    let at = |name: &str| std::env::var_os(name).map(PathBuf::from);
    if cfg!(windows) {
        at("LOCALAPPDATA").unwrap_or_default().join("Arcade Shelf")
    } else if cfg!(target_os = "macos") {
        at("HOME").unwrap_or_default().join("Library/Application Support/Arcade Shelf")
    } else {
        at("XDG_DATA_HOME").or(at("HOME").map(|h| h.join(".local/share"))).unwrap_or_default().join("arcade-shelf")
    }
}

fn downloads() -> PathBuf {
    std::env::var_os(if cfg!(windows) { "USERPROFILE" } else { "HOME" }).map(PathBuf::from).unwrap_or_default().join("Downloads")
}

/// A name that is not taken yet: "a.png", "a (2).png" ...
fn free_name(folder: &std::path::Path, name: &str) -> Option<PathBuf> {
    std::fs::create_dir_all(folder).ok()?;
    let safe: String = name.chars().map(|c| if c.is_control() || r#"\/:*?"<>|"#.contains(c) { '_' } else { c }).collect();
    let (stem, end) = safe.rsplit_once('.').map_or((safe.as_str(), String::new()), |(a, b)| (a, format!(".{b}")));
    (1..1000).map(|n| folder.join(if n == 1 { safe.clone() } else { format!("{stem} ({n}){end}") })).find(|p| !p.exists())
}

/// For browser/test/desktop.mjs and for finding problems: SHELF_TEST=1 prints every message and runs the scripts that arrive
/// on the standard input, one in a line, in the library ("library ...") or the running game ("game ..."). "close" closes the window.
fn testing() -> bool {
    std::env::var_os("SHELF_TEST").is_some()
}

fn log(text: &str) {
    if testing() {
        println!("{text}");
    }
}

fn listen_to_test(say: EventLoopProxy<Say>) {
    thread::spawn(move || {
        for line in std::io::stdin().lines().map_while(Result::ok) {
            let _ = say.send_event(match line.split_once(' ') {
                Some((page, code)) => Say::Test(page == "game", code.into()),
                None => Say::Close,
            });
        }
    });
}

#[cfg(windows)]
fn come_to_front() {
    use windows::{
        Win32::UI::WindowsAndMessaging::{EnumWindows, GetWindowTextW, IsWindowVisible, SW_RESTORE, SetForegroundWindow, ShowWindow},
        core::BOOL,
    };
    unsafe extern "system" fn look(w: windows::Win32::Foundation::HWND, _: windows::Win32::Foundation::LPARAM) -> BOOL {
        let mut text = [0u16; 256];
        let n = unsafe { GetWindowTextW(w, &mut text) } as usize;
        let title = String::from_utf16_lossy(&text[..n]);
        if [NAME, "Arcade Shelf"].iter().any(|name| title.ends_with(name)) && unsafe { IsWindowVisible(w) }.as_bool() {
            unsafe {
                let _ = ShowWindow(w, SW_RESTORE);
                let _ = SetForegroundWindow(w);
            }
            return BOOL(0);
        }
        BOOL(1)
    }
    unsafe {
        let _ = EnumWindows(Some(look), windows::Win32::Foundation::LPARAM(0));
    }
}

#[cfg(not(windows))]
fn come_to_front() {}

/// With WebKitGTK 2.50, a game that asks for the full screen ends the whole app, and after a pause a game stands still for as long
/// as its sound has played before. Both are fine since 2.52 (Ubuntu 24.04, Debian 13).
#[cfg(target_os = "linux")]
fn too_old() -> bool {
    let version = wry::webview_version().unwrap_or_default();
    let mut parts = version.split('.').map(|n| n.parse::<u32>().unwrap_or(0));
    (parts.next(), parts.next()) < (Some(2), Some(52))
}

/// Windows without WebView2 (an old Windows 10), or Linux with an old WebKitGTK.
fn no_engine(why: &str) {
    #[cfg(target_os = "linux")]
    {
        use gtk::prelude::{DialogExt, GtkWindowExt};
        let text = "The games need WebKitGTK 2.52 or newer. Ubuntu 24.04, Debian 13, Linux Mint 22 and newer systems have it.";
        let note = gtk::MessageDialog::new(None::<&gtk::Window>, gtk::DialogFlags::MODAL, gtk::MessageType::Info, gtk::ButtonsType::Close, text);
        note.set_title(NAME);
        note.run();
    }
    #[cfg(windows)]
    unsafe {
        use windows::{Win32::UI::WindowsAndMessaging::*, core::HSTRING};
        let answer = MessageBoxW(
            None,
            &HSTRING::from(format!("{NAME} needs Microsoft Edge WebView2, a free part of Windows that is missing on this computer.\n\nOpen the download page?")),
            &HSTRING::from(NAME),
            MB_YESNO | MB_ICONINFORMATION,
        );
        if answer == IDYES {
            let _ = Command::new("rundll32").args(["url.dll,FileProtocolHandler", "https://go.microsoft.com/fwlink/p/?LinkId=2124703"]).spawn();
        }
    }
    eprintln!("The web engine did not start: {why}");
}

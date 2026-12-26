//! The gate: while a page from another site is open, every connection of the web engine leads through here. It is a small proxy on
//! this computer. It sees which site a connection is for, never what is sent there, and lets it through or not.
//!
//! What is allowed comes from the shelf (gate in browser/shelf/web.js), and so do the services that know dangerous and adult sites,
//! and the addresses at which search engines cannot be anything but safe. The same as browser/android/.../Gate.java, step by step,
//! and browser/test/gate.mjs tests both.

use serde_json::{Value, json};
use std::{
    collections::{BTreeMap, HashMap, HashSet},
    io::{self, BufRead, BufReader, ErrorKind, Read, Write},
    net::{IpAddr, Ipv4Addr, Shutdown, SocketAddr, TcpListener, TcpStream, ToSocketAddrs},
    sync::{
        Arc, Condvar, Mutex, OnceLock,
        atomic::{AtomicU64, Ordering},
        mpsc,
    },
    thread,
    time::{Duration, Instant},
};

/// The service that should know has said nothing.
const SILENT: &str = "net";
const PATIENCE: Duration = Duration::from_secs(5);
const MORE: Duration = Duration::from_millis(700);
const WORSE: Duration = Duration::from_millis(150);
const REST: Duration = Duration::from_secs(30);
const HEAD: usize = 1 << 16;
/// Only in the tests: the port of this computer where all websites are, if there is one.
static TEST: OnceLock<Option<u16>> = OnceLock::new();

/// A service that knows such sites. It is asked for the address of a name, like any name server, and says no in its own way.
struct Service {
    url: String,
    main: bool,                     // it knows everything that matters, so its answer is enough
    two: bool,                      // it speaks only HTTP/2
    signs: HashMap<String, String>, // how it says no: an address, or the number of an "extended DNS error". "0": the address 0.0.0.0 without any of them
    rest: Mutex<(u32, Instant, Duration)>, // how often it has failed, until when it has a rest, and how long the next one is
}

/// What parents have decided, in the words of parents.js.
#[derive(Default)]
pub struct Rules {
    key: String,
    pub kid: bool,
    all: bool,              // wait for every service
    home: bool,             // only for tests: names lead where the services say, even to this computer, or else to it
    plain: bool,            // only for tests: pages need no https
    reach: u64,             // which pages open. 0 and 1: only those on the list. 2: all that pass. 3: a parent is here
    hosts: HashSet<String>, // the list
    ok: HashSet<String>,    // the search engine
    trust: HashSet<String>, // what a parent has opened in spite of a warning
    no: Vec<(String, Vec<String>)>,
    to: Vec<(String, String)>,
    ask: Vec<Arc<Service>>,
}

fn list(some: &Value) -> impl Iterator<Item = String> {
    some.as_array().into_iter().flatten().filter_map(|x| x.as_str().map(str::to_owned))
}

fn services(some: &Value) -> Vec<Arc<Service>> {
    let one = |a: &Value| {
        let signs = a["s"].as_object()?.iter().filter_map(|(k, v)| Some((k.clone(), v.as_str()?.to_owned()))).collect();
        Some(Arc::new(Service { url: a["u"].as_str()?.to_owned(), main: a["main"] == true, two: a["h2"] == true, signs, rest: Mutex::new((0, Instant::now(), REST)) }))
    };
    some.as_array().into_iter().flatten().filter_map(one).collect()
}

impl Rules {
    /// As web.js in browser/shelf writes them. Without any, only the list of the parents counts.
    pub fn read(kid: bool, hosts: &Value, g: &Value) -> Rules {
        let mut no: Vec<_> = g["no"].as_object().into_iter().flatten().map(|(why, some)| (why.clone(), list(some).collect::<Vec<_>>())).collect();
        no.sort_by_key(|n| n.0 != "never"); // what parents have said themselves comes first
        Rules {
            key: format!("{kid}{hosts}{g}"),
            kid,
            all: false,
            home: g["home"] == true,
            plain: g["plain"] == true,
            reach: if kid { g["reach"].as_u64().unwrap_or(0).min(2) } else { 3 },
            hosts: list(hosts).collect(),
            ok: list(&g["ok"]).collect(),
            trust: list(&g["trust"]).collect(),
            no,
            to: g["to"].as_array().into_iter().flatten().filter_map(|t| Some((t[0].as_str()?.to_owned(), t[1].as_str()?.to_owned()))).collect(),
            ask: services(&g["ask"]),
        }
    }

    /// What they alone say about any connection to it.
    fn said(&self, h: &str) -> Option<&str> {
        if below(&self.hosts, h) {
            return None; // the list of the parents comes before everything but a warning
        }
        if !named(h) {
            return (self.kid && !self.home).then_some("home");
        }
        self.no.iter().find(|(_, some)| kind(some, h)).map(|(why, _)| why.as_str())
    }

    /// Without https, everybody on the way could change a page. So it has to be https, unless parents have allowed that very site.
    fn open(&self, h: &str) -> bool {
        self.kid && !self.plain && !below(&self.hosts, h)
    }

    /// Where the safe search of this search engine cannot be switched off.
    fn safe(&self, h: &str) -> Option<&str> {
        self.to.iter().find(|(from, _)| from.strip_suffix('*').map_or(h == from, |start| h.starts_with(start))).map(|(_, to)| to.as_str())
    }
}

/// A host as it is compared: without the dot that may stand at its end, and without the brackets of a number.
fn clean(host: &str) -> String {
    let h = host.to_ascii_lowercase();
    h.strip_prefix('[').and_then(|h| h.strip_suffix(']')).unwrap_or(&h).trim_end_matches('.').to_owned()
}

/// Is it one of these, or below one of them?
fn below(some: &HashSet<String>, host: &str) -> bool {
    let mut h = host;
    while !some.contains(h) {
        let Some((_, rest)) = h.split_once('.') else { return false };
        h = rest;
    }
    true
}

/// The same for a kind of site from web.js, where "name.*" stands for that name under every ending.
fn kind(some: &[String], host: &str) -> bool {
    some.iter().any(|h| match h.strip_suffix(".*") {
        Some(name) => format!(".{host}").contains(&format!(".{name}.")),
        None => host.strip_suffix(h.as_str()).is_some_and(|x| x.is_empty() || x.ends_with('.')),
    })
}

/// A name that a service can know. A number, "localhost" or the name of a box at home is none.
fn named(h: &str) -> bool {
    let fine = |l: &str, more: &[u8]| (1..64).contains(&l.len()) && l.bytes().all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || more.contains(&b));
    let Some((rest, last)) = h.rsplit_once('.') else { return false };
    let home = ["local", "localhost", "localdomain", "lan", "home", "internal", "intranet", "corp", "arpa"].contains(&last);
    h.len() < 254 && !home && fine(last, b"-") && last.starts_with(|c: char| c.is_ascii_lowercase()) && rest.split('.').all(|l| fine(l, b"-_"))
}

/// What the gate thinks of a site.
#[derive(Clone)]
struct Answer {
    why: String,             // why not. "": it may open
    name: String,            // the one to connect to, which is another one for search engines
    at: Option<Vec<IpAddr>>, // None: the computer has to find out by itself
    until: Instant,
}

impl Answer {
    fn new(why: &str, name: &str, at: Option<Vec<IpAddr>>, seconds: u64) -> Answer {
        Answer { why: why.into(), name: name.into(), at, until: Instant::now() + Duration::from_secs(seconds) }
    }
}

/// What one service says.
struct Reply {
    why: String,
    dead: bool,
    seconds: u64,
    at: Vec<IpAddr>,
}

#[derive(Default)]
struct Replies {
    came: Vec<(bool, bool, Reply)>, // whether it is from the first service, and from one whose answer is enough
    over: bool,
}

impl Replies {
    fn worst(&self) -> &str {
        let mut all = self.came.iter().map(|c| c.2.why.as_str()).filter(|why| !why.is_empty());
        let first = all.next().unwrap_or("");
        if all.any(|why| why == "bad") { "bad" } else { first }
    }

    fn main(&self) -> Option<&Reply> {
        let some = || self.came.iter().filter(|c| c.1 && !c.2.dead);
        some().find(|c| c.0).or_else(|| some().next()).map(|c| &c.2)
    }
}

type Wait = Arc<(Mutex<Option<Answer>>, Condvar)>;

pub struct Gate {
    rules: Mutex<Arc<Rules>>,
    known: Mutex<HashMap<String, Answer>>,
    asking: Mutex<HashMap<String, Wait>>,
    lines: Mutex<HashMap<String, mpsc::Sender<Question>>>,
    open: Mutex<HashMap<u64, TcpStream>>,
    stopped: Mutex<(BTreeMap<String, u32>, HashSet<String>)>, // how often for each reason, and the sites that have been counted on this page
    door: Mutex<Option<u16>>,
    count: AtomicU64,
    web: ureq::Agent,
}

/// A connection that belongs to a page and ends with it.
struct Open {
    gate: Arc<Gate>,
    number: u64,
    to: TcpStream,
}

impl Drop for Open {
    fn drop(&mut self) {
        self.gate.open.lock().unwrap().remove(&self.number);
        let _ = self.to.shutdown(Shutdown::Both);
    }
}

/// Why nothing was reached. Inside: the site leads to this computer or to a box at home.
enum Fail {
    Inside,
    Gone,
}

impl From<io::Error> for Fail {
    fn from(_: io::Error) -> Fail {
        Fail::Gone
    }
}

fn work(what: impl FnOnce() + Send + 'static) {
    let _ = thread::Builder::new().name("gate".into()).spawn(what);
}

impl Gate {
    pub fn new(rules: Rules) -> Arc<Gate> {
        let tls = ureq::tls::TlsConfig::builder().provider(ureq::tls::TlsProvider::NativeTls).root_certs(ureq::tls::RootCerts::PlatformVerifier).build();
        let web = ureq::Agent::config_builder().tls_config(tls).user_agent("Mozilla/5.0").timeout_global(Some(PATIENCE / 2)).max_redirects(0).max_idle_connections(24).max_idle_connections_per_host(12);
        Arc::new(Gate {
            rules: Mutex::new(Arc::new(rules)),
            known: Default::default(),
            asking: Default::default(),
            lines: Default::default(),
            open: Default::default(),
            stopped: Default::default(),
            door: Default::default(),
            count: AtomicU64::new(0),
            web: web.build().into(),
        })
    }

    // ---------- the rules ----------

    /// New rules, or the same once more. A connection that began under other rules ends, the web engine asks again by itself.
    pub fn rules(&self, r: Rules) {
        let mut now = self.rules.lock().unwrap();
        if r.key == now.key {
            return;
        }
        *now = Arc::new(r);
        drop(now);
        self.known.lock().unwrap().clear();
        self.shut();
    }

    fn now(&self) -> Arc<Rules> {
        self.rules.lock().unwrap().clone()
    }

    pub fn kid(&self) -> bool {
        self.now().kid
    }

    fn knows(&self, h: &str) -> Option<Answer> {
        self.known.lock().unwrap().get(h).filter(|a| a.until >= Instant::now()).cloned()
    }

    fn keep(&self, r: &Arc<Rules>, h: &str, a: Answer) {
        let mut known = self.known.lock().unwrap();
        if known.len() > 3000 {
            known.clear();
        }
        if Arc::ptr_eq(r, &self.now()) {
            known.insert(h.into(), a);
        }
    }

    /// Why a page, or a part of a page, from this host must not open. "": it may. None: only a look at the network can tell (decide).
    pub fn page(&self, host: &str) -> Option<String> {
        let (r, h) = (self.now(), clean(host));
        if r.kid && r.reach < 2 && !below(&r.hosts, &h) && !below(&r.ok, &h) {
            return Some("list".into());
        }
        r.said(&h).map(str::to_owned).or_else(|| self.knows(&h).map(|a| a.why))
    }

    /// The same for a whole page that is about to begin. If nobody has answered before, it is worth another question, also to a service that has a rest.
    pub fn begin(&self, host: &str) -> Option<String> {
        let h = clean(host);
        if self.knows(&h).is_some_and(|a| a.why == SILENT) {
            self.known.lock().unwrap().remove(&h);
            for s in &self.now().ask {
                s.rest.lock().unwrap().1 = Instant::now();
            }
        }
        self.page(&h)
    }

    /// The same address with https, if the page must not come without it.
    #[cfg(target_os = "macos")]
    pub fn secure(&self, url: &str, host: &str) -> Option<String> {
        self.now().open(&clean(host)).then_some(())?;
        Some(format!("https://{}", url.strip_prefix("http://")?))
    }

    /// The same, however long it takes. Never on the thread of the window.
    pub fn decide(self: &Arc<Self>, host: &str) -> String {
        self.page(host).unwrap_or_else(|| self.check(host).why)
    }

    /// What the services say about a name, whatever the rules say. For parents, before they allow it: they can wait for all of them, a page
    /// cannot.
    pub fn look(self: &Arc<Self>, host: &str, ask: &Value) -> String {
        let h = clean(host);
        if named(&h) { self.ask(&h, &services(ask), false, &Arc::new(Rules { all: true, ..Rules::default() })).why } else { "home".into() }
    }

    // ---------- the services ----------

    fn check(self: &Arc<Self>, host: &str) -> Answer {
        let h = clean(host);
        if let Some(a) = self.knows(&h) {
            return a;
        }
        let (mine, wait) = {
            let mut asking = self.asking.lock().unwrap();
            if let Some(a) = self.knows(&h) {
                return a; // another connection has asked in the meantime
            }
            match asking.get(&h) {
                Some(other) => (false, other.clone()),
                None => (true, asking.entry(h.clone()).or_default().clone()),
            }
        };
        let (there, bell) = &*wait;
        if !mine {
            let (a, _) = bell.wait_timeout_while(there.lock().unwrap(), PATIENCE + Duration::from_secs(2), |a| a.is_none()).unwrap();
            return a.clone().unwrap_or_else(|| Answer::new(SILENT, &h, None, 0));
        }
        let r = self.now();
        let a = self.find(&r, &h);
        self.keep(&r, &h, a.clone());
        self.asking.lock().unwrap().remove(&h);
        *there.lock().unwrap() = Some(a.clone());
        bell.notify_all();
        a
    }

    fn find(self: &Arc<Self>, r: &Arc<Rules>, h: &str) -> Answer {
        if let Some(why) = r.said(h) {
            return Answer::new(why, h, None, 600);
        }
        if let Some(safe) = r.safe(h) {
            return Answer::new("", safe, self.ask(safe, &r.ask, true, r).at, 600); // a search engine, at the address where its safe search cannot be switched off
        }
        if !named(h) || below(&r.trust, h) {
            return Answer::new("", h, None, 600);
        }
        let listed = below(&r.hosts, h);
        let a = self.ask(h, &r.ask, listed, r);
        // Nobody has answered. What parents have allowed opens as if there were no such service, and so does what belongs to it.
        if a.why == SILENT && (listed || !r.kid || r.reach == 0) {
            return Answer::new("", h, None, 10);
        }
        if r.kid || r.home { a } else { Answer::new(&a.why, h, None, 600) } // a parent may have a name server at home that knows more
    }

    /// All services at once. One "no" is enough, and the others can only say for a moment that it is worse. If all is well, the slower
    /// ones get more time, and may still say no later on.
    fn ask(self: &Arc<Self>, h: &str, services: &[Arc<Service>], listed: bool, r: &Arc<Rules>) -> Answer {
        let shared = Arc::new((Mutex::new(Replies::default()), Condvar::new()));
        for (n, s) in services.iter().enumerate() {
            let (gate, s, h, r, shared) = (self.clone(), s.clone(), h.to_owned(), r.clone(), shared.clone());
            work(move || {
                let mut a = gate.question(&s, &h);
                if listed && a.why != "bad" {
                    a.why.clear(); // parents know better, unless it is dangerous
                }
                let mut replies = shared.0.lock().unwrap();
                if replies.over && !a.why.is_empty() {
                    gate.keep(&r, &h, Answer::new(&a.why, &h, None, 600));
                }
                replies.came.push((n == 0, s.main, a));
                shared.1.notify_all();
            });
        }
        let mut replies = shared.0.lock().unwrap();
        let mut until = Instant::now() + PATIENCE;
        loop {
            let (now, why, came) = (Instant::now(), replies.worst(), replies.came.len());
            if why == "bad" || came == services.len() {
                break;
            }
            let rush = if why.is_empty() { replies.main().map(|_| MORE) } else { Some(WORSE) };
            if let Some(more) = rush.filter(|_| !r.all) {
                until = until.min(now + more);
            }
            if now >= until {
                break;
            }
            replies = shared.1.wait_timeout_while(replies, until - now, |r| r.came.len() == came).unwrap().0;
        }
        replies.over = true;
        match (replies.worst(), replies.main()) {
            ("", Some(a)) => Answer::new("", h, (!a.at.is_empty()).then(|| a.at.clone()), a.seconds.max(60)),
            ("", None) => Answer::new(SILENT, h, None, 5),
            (why, _) => Answer::new(why, h, None, 600),
        }
    }

    /// One question to one service: DNS over https (RFC 8484). A service that does not answer three times in a row gets a rest, and each
    /// time a longer one, or every page would wait for it.
    fn question(self: &Arc<Self>, s: &Service, h: &str) -> Reply {
        let none = Reply { why: String::new(), dead: true, seconds: 0, at: Vec::new() };
        if Instant::now() < s.rest.lock().unwrap().1 {
            return none;
        }
        for _ in 0..2 {
            // The first time, the connection may have slept too long.
            if let Some(a) = self.fetch(s, &question(h)).and_then(|b| read(&b, &s.signs)) {
                if !a.dead {
                    *s.rest.lock().unwrap() = (0, Instant::now(), REST);
                }
                return a;
            }
        }
        let mut rest = s.rest.lock().unwrap();
        rest.0 += 1;
        if rest.0 >= 3 {
            *rest = (0, Instant::now() + rest.2, (rest.2 * 2).min(REST * 20));
        }
        none
    }

    fn fetch(self: &Arc<Self>, s: &Service, question: &str) -> Option<Vec<u8>> {
        let url = format!("{}?dns={question}", s.url);
        if s.two {
            return self.on_the_line(&url);
        }
        let ask = self.web.get(&url).header("Accept", "application/dns-message");
        let ask = if near(address(&url)?.1) { ask.config().proxy(None).build() } else { ask };
        let mut a = ask.call().ok().filter(|a| a.status().as_u16() == 200)?;
        a.body_mut().with_config().limit(HEAD as u64).read_to_vec().ok()
    }

    /// The same with HTTP/2, on one connection for all questions.
    fn on_the_line(self: &Arc<Self>, url: &str) -> Option<Vec<u8>> {
        let (secure, host, port, place, path) = address(url)?;
        let mut head = vec![0x82, if secure { 0x87 } else { 0x86 }]; // GET, and whether it is https
        word(&mut head, &[1], place);
        word(&mut head, &[4], path);
        word(&mut head, &[15, 4], "application/dns-message"); // what it shall answer with
        let (to, answer) = mpsc::channel();
        let mut lines = self.lines.lock().unwrap();
        let again = match lines.get(place) {
            Some(line) => line.send((head, to)).err().map(|e| e.0),
            None => Some((head, to)),
        };
        if let Some(first) = again {
            let (line, questions) = mpsc::channel();
            let _ = line.send(first);
            lines.insert(place.into(), line);
            let (gate, host) = (self.clone(), host.to_owned());
            work(move || {
                let _ = gate.dial(&Rules::default(), &host, None, &host, port).ok().and_then(|s| Line::new(s, secure.then_some(&host)).ok()).map(|l| l.talk(&questions));
            });
        }
        drop(lines);
        answer.recv_timeout(PATIENCE / 2).ok()
    }

    // ---------- the door ----------

    /// Where the web engine has to go. Opens the door if it is not open yet.
    pub fn port(self: &Arc<Self>) -> io::Result<u16> {
        let mut door = self.door.lock().unwrap();
        if let Some(port) = *door {
            return Ok(port);
        }
        let listener = TcpListener::bind((Ipv4Addr::LOCALHOST, 0))?;
        let (port, gate) = (listener.local_addr()?.port(), self.clone());
        work(move || {
            for s in listener.incoming() {
                let gate = gate.clone();
                match s {
                    Ok(s) => work(move || drop(gate.serve(s))),
                    Err(_) => thread::sleep(Duration::from_millis(50)),
                }
            }
        });
        *door = Some(port);
        Ok(port)
    }

    /// The page is over: so are its connections.
    pub fn shut(&self) {
        for s in self.open.lock().unwrap().values() {
            let _ = s.shutdown(Shutdown::Both);
        }
    }

    /// How often something was stopped since the last call, for each reason. On one page a site counts once.
    pub fn stopped(&self) -> BTreeMap<String, u32> {
        std::mem::take(&mut self.stopped.lock().unwrap().0)
    }

    /// A new page: count anew.
    pub fn next(&self) {
        self.stopped.lock().unwrap().1.clear();
    }

    /// Something was stopped, here or already by the app.
    pub fn count(&self, host: &str, why: &str) {
        let mut s = self.stopped.lock().unwrap();
        if s.1.insert(clean(host)) {
            *s.0.entry(why.into()).or_default() += 1;
        }
    }

    fn hold(self: &Arc<Self>, to: TcpStream) -> io::Result<Open> {
        let number = self.count.fetch_add(1, Ordering::Relaxed);
        self.open.lock().unwrap().insert(number, to.try_clone()?);
        Ok(Open { gate: self.clone(), number, to })
    }

    fn serve(self: &Arc<Self>, from: TcpStream) -> io::Result<()> {
        from.set_nodelay(true)?;
        let from = Arc::new(self.hold(from)?);
        let mut input = BufReader::with_capacity(1 << 15, from.to.try_clone()?);
        let head = head(&mut input)?;
        let first: Vec<&str> = head.split("\r\n").next().unwrap_or("").split(' ').collect();
        let site = if first.len() == 3 { first[1].split_at_checked(7).filter(|s| s.0.eq_ignore_ascii_case("http://")).map(|s| s.1) } else { None };
        let (tunnel, path) = match (first[0], site) {
            ("CONNECT", _) => (true, first.get(1).copied().unwrap_or("")),
            (_, Some(site)) => (false, site),
            _ => return say(&from.to, "400 Bad Request", ""),
        };
        let (place, rest) = path.split_at(path.find('/').unwrap_or(path.len()));
        let (host, port) = match place.rfind(':').filter(|at| place.rfind(']').is_none_or(|end| *at > end)) {
            Some(at) => (&place[..at], place[at + 1..].parse().map_err(io::Error::other)?),
            None => (place, 80),
        };
        let (h, rest, r) = (clean(host), if rest.is_empty() { "/" } else { rest }, self.now());
        let a = self.check(&h);
        // "No" is an answer of the gate only in front of a tunnel. Without one, the web engine would take it for a page of that site. So it
        // gets nothing, which is an error like any other.
        if !a.why.is_empty() {
            self.count(&h, &a.why);
            return if tunnel { say(&from.to, "403 Forbidden", "") } else { Ok(()) };
        }
        if (!tunnel || port == 80) && r.open(&h) {
            let (what, more) = if tunnel { ("403 Forbidden", String::new()) } else { ("307 Temporary Redirect", format!("Location: https://{}{rest}\r\n", if port == 80 { &h } else { place })) };
            return say(&from.to, what, &more);
        }
        let to = match self.dial(&r, &a.name, a.at.as_deref(), &h, port) {
            Ok(to) => Arc::new(self.hold(to)?),
            Err(why) => {
                self.known.lock().unwrap().remove(&h);
                if let Fail::Inside = why {
                    self.keep(&r, &h, Answer::new("home", &h, None, 600));
                    self.count(&h, "home");
                }
                return if tunnel { say(&from.to, if let Fail::Inside = why { "403 Forbidden" } else { "502 Bad Gateway" }, "") } else { Ok(()) };
            }
        };
        if !Arc::ptr_eq(&r, &self.now()) {
            return Ok(()); // they have changed while it was being dialled
        }
        to.to.set_nodelay(true)?;
        if tunnel {
            (&from.to).write_all(b"HTTP/1.1 200 OK\r\n\r\n")?;
        } else {
            // The request as the site itself wants to have it.
            let mut all = format!("{} {rest} {}\r\n", first[0], first[2]);
            for line in head.split("\r\n").skip(1).filter(|l| !l.is_empty()) {
                let low = line.to_ascii_lowercase();
                if !["proxy-", "connection:", "keep-alive:"].iter().any(|own| low.starts_with(own)) {
                    all += line;
                    all += "\r\n";
                }
            }
            all += "Connection: close\r\n\r\n";
            (&to.to).write_all(&all.chars().map(|c| c as u8).collect::<Vec<_>>())?;
        }
        let (over, end) = mpsc::channel::<()>();
        let (site, page) = (to.clone(), from.clone());
        work(move || {
            if let Ok(s) = site.to.try_clone() {
                pour(BufReader::with_capacity(1 << 15, s), &page.to);
            }
            drop(over);
        });
        pour(input, &to.to);
        let _ = end.recv_timeout(Duration::from_secs(60));
        // The page has closed it, or the site. The other thread still holds on to both, so end them here.
        for s in [&from, &to] {
            let _ = s.to.shutdown(Shutdown::Both);
        }
        Ok(())
    }

    /// First where the service says the site is, then where the computer finds it: some networks know only their own kind of address.
    fn dial(&self, r: &Rules, name: &str, at: Option<&[IpAddr]>, h: &str, port: u16) -> Result<TcpStream, Fail> {
        let anywhere = !r.kid || r.home || below(&r.hosts, h);
        // The network of a school or an office can have a proxy of its own. Then only that one leads outside.
        let by = ureq::Proxy::try_from_env().filter(|p| p.protocol() == ureq::ProxyProtocol::Http && !r.home && !near(name) && !format!("https://{name}").parse().is_ok_and(|u| p.is_no_proxy(&u)));
        for known in [true, false] {
            let there: Vec<IpAddr> = match (known, at, &by) {
                (true, None, _) => continue,
                (true, Some(at), _) => at.into(),
                (false, _, Some(by)) => return Ok(through(by, name, port)?),
                (false, _, None) if r.home => vec![Ipv4Addr::LOCALHOST.into()],
                (false, _, None) => (name, port).to_socket_addrs()?.map(|a| a.ip()).collect(),
            };
            for ip in there {
                if !anywhere && inside(ip) {
                    return Err(Fail::Inside);
                }
                if by.is_none()
                    && let Ok(s) = connect((ip, port).into(), name)
                {
                    return Ok(s);
                }
            }
        }
        Err(Fail::Gone)
    }
}

/// "name" is only for the tests, which have no internet.
fn connect(mut there: SocketAddr, name: &str) -> io::Result<TcpStream> {
    if let Some(to) = TEST.get() {
        println!("dial\t{name}\t{}\t{}", there.ip(), there.port());
        if there.ip() == IpAddr::from([203, 0, 113, 99]) {
            return Err(ErrorKind::ConnectionRefused.into());
        }
        if let (Some(port), false) = (to, there.ip().is_loopback()) {
            there = (Ipv4Addr::LOCALHOST, *port).into();
        }
    }
    TcpStream::connect_timeout(&there, PATIENCE)
}

fn through(by: &ureq::Proxy, name: &str, port: u16) -> io::Result<TcpStream> {
    let there = if name.contains(':') { format!("[{name}]:{port}") } else { format!("{name}:{port}") };
    let who = by.username().map_or(String::new(), |u| {
        let mut code = sixes(format!("{u}:{}", by.password().unwrap_or("")).as_bytes(), b"+/");
        while code.len() % 4 > 0 {
            code.push('=');
        }
        format!("Proxy-Authorization: Basic {code}\r\n")
    });
    for at in (by.host(), by.port()).to_socket_addrs()? {
        let Ok(mut s) = connect(at, name) else { continue };
        write!(s, "CONNECT {there} HTTP/1.1\r\nHost: {there}\r\n{who}\r\n")?;
        // Byte by byte: what follows belongs to the page.
        if head(&mut BufReader::with_capacity(1, s.try_clone()?))?.split(' ').nth(1) == Some("200") {
            return Ok(s);
        }
        break;
    }
    Err(ErrorKind::ConnectionRefused.into())
}

/// A name of this computer itself.
fn near(name: &str) -> bool {
    name == "localhost" || name.parse::<IpAddr>().is_ok_and(|ip| ip.is_loopback())
}

/// Is this address on this computer or at home?
fn inside(ip: IpAddr) -> bool {
    match ip.to_canonical() {
        IpAddr::V4(a) => {
            let b = a.octets();
            a.is_private() || a.is_loopback() || a.is_link_local() || a.is_unspecified() || a.is_multicast() || b[0] == 100 && b[1] & 192 == 64
        }
        IpAddr::V6(a) => {
            let first = a.segments()[0];
            a.is_loopback() || a.is_unspecified() || a.is_multicast() || first & 0xfe00 == 0xfc00 || first & 0xff80 == 0xfe80
        }
    }
}

/// The head of a request or an answer, one character for each byte.
fn head(input: &mut impl BufRead) -> io::Result<String> {
    let mut all = Vec::new();
    while !all.ends_with(b"\r\n\r\n") {
        if all.len() >= HEAD || input.by_ref().take(HEAD as u64).read_until(b'\n', &mut all)? == 0 {
            return Err(ErrorKind::InvalidData.into());
        }
    }
    Ok(all.iter().map(|b| *b as char).collect())
}

fn say(mut to: &TcpStream, what: &str, more: &str) -> io::Result<()> {
    write!(to, "HTTP/1.1 {what}\r\n{more}Content-Length: 0\r\nConnection: close\r\n\r\n")
}

fn pour(mut from: BufReader<TcpStream>, mut to: &TcpStream) {
    let _ = io::copy(&mut from, &mut to);
    let _ = to.shutdown(Shutdown::Write);
}

// ---------- the language of the services ----------

/// Whether it is https, then host, port, both as they were written, and the rest.
fn address(url: &str) -> Option<(bool, &str, u16, &str, &str)> {
    let (kind, rest) = url.split_once("://")?;
    let (place, path) = rest.split_at(rest.find('/')?);
    let secure = kind == "https";
    let (host, port) = place.rsplit_once(':').map_or(Some((place, if secure { 443 } else { 80 })), |(host, port)| Some((host, port.parse().ok()?)))?;
    Some((secure, host, port, place, path))
}

/// Six bits in each character, as in base64. "last": the two signs that every kind of it has chosen differently.
fn sixes(b: &[u8], last: &[u8; 2]) -> String {
    let sign = |n: u8| match n {
        0..26 => b'A' + n,
        26..52 => b'a' + n - 26,
        52..62 => b'0' + n - 52,
        _ => last[(n - 62) as usize],
    };
    let at = |i: usize| b.get(i).map_or(0, |b| u16::from(*b));
    (0..b.len() * 8).step_by(6).map(|i| sign(((at(i / 8) << 8 | at(i / 8 + 1)) >> (10 - i % 8) & 63) as u8) as char).collect()
}

/// "What is the address of this name?", and please say why if there is none. As text for an address (base64url).
fn question(h: &str) -> String {
    let mut q = vec![0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 1];
    for part in h.split('.') {
        q.push(part.len() as u8);
        q.extend_from_slice(part.as_bytes());
    }
    q.extend_from_slice(&[0, 0, 1, 0, 1, 0, 0, 41, 16, 0, 0, 0, 0, 0, 0, 0]);
    sixes(&q, b"-_")
}

/// The answer to it. None: it is none, but the page of an error or nothing.
fn read(b: &[u8], signs: &HashMap<String, String>) -> Option<Reply> {
    let two = |at: usize| Some(usize::from(*b.get(at)?) << 8 | usize::from(*b.get(at + 1)?));
    let name = |mut at: usize| {
        loop {
            match *b.get(at)? {
                0 => return Some(at + 1),
                n if n & 192 == 192 => return Some(at + 2),
                n => at += usize::from(n) + 1,
            }
        }
    };
    if b.len() < 12 || b[2] < 128 {
        return None;
    }
    let (code, answers) = (b[3] & 15, two(6)?);
    let mut r = Reply { why: String::new(), dead: code != 0 && code != 3, seconds: 900, at: Vec::new() };
    let (mut at, mut zero, mut error) = (12, false, None);
    for _ in 0..two(4)? {
        at = name(at)? + 4;
    }
    for i in 0..answers + two(8)? + two(10)? {
        at = name(at)?;
        let (kind, seconds, size) = (two(at)?, if two(at + 4)? > 0 { 900 } else { two(at + 6)? }, two(at + 8)?);
        at += 10;
        let data = b.get(at..at + size)?;
        if let (1, true, [a, b, c, d]) = (kind, i < answers, data) {
            let there = Ipv4Addr::new(*a, *b, *c, *d);
            match signs.get(&there.to_string()) {
                Some(sign) => r.why = sign.clone(),
                None if there.is_unspecified() => zero = true,
                None => r.at.push(there.into()),
            }
            r.seconds = r.seconds.min(seconds as u64);
        }
        let mut o = 0;
        while kind == 41 && o + 6 <= size {
            if data[o..o + 2] == [0, 15] {
                error = Some(usize::from(data[o + 4]) << 8 | usize::from(data[o + 5]));
            }
            o += 4 + (usize::from(data[o + 2]) << 8 | usize::from(data[o + 3]));
        }
        at += size;
    }
    if r.why.is_empty() && (zero || code == 3) {
        let sign = error.and_then(|e| signs.get(&e.to_string())).or_else(|| if zero { signs.get("0") } else { None });
        r.why = sign.cloned().unwrap_or_default();
    }
    Some(r)
}

/// One field of a request in HTTP/2: the number of its name, and its value.
fn word(b: &mut Vec<u8>, name: &[u8], text: &str) {
    b.extend_from_slice(name);
    let mut size = text.len();
    if size < 127 {
        b.push(size as u8);
    } else {
        b.push(127);
        size -= 127;
        while size > 127 {
            b.push((size & 127 | 128) as u8);
            size >>= 7;
        }
        b.push(size as u8);
    }
    b.extend_from_slice(text.as_bytes());
}

/// The head of a request, and where the answer goes.
type Question = (Vec<u8>, mpsc::Sender<Vec<u8>>);

trait Both: Read + Write + Send {}
impl<T: Read + Write + Send> Both for T {}

/// A connection to a service that speaks only HTTP/2 (RFC 9113), for all questions at once. It has a thread of its own, which looks
/// for answers and for more questions in turn, but only while somebody waits for an answer.
struct Line {
    to: Box<dyn Both>,
    waiting: HashMap<u32, (mpsc::Sender<Vec<u8>>, Vec<u8>, Instant)>,
    last: u32,
    heard: Instant,
    came: Vec<u8>, // what is not a whole frame yet
}

impl Line {
    fn new(s: TcpStream, secure: Option<&String>) -> io::Result<Line> {
        s.set_nodelay(true)?;
        s.set_read_timeout(Some(PATIENCE / 2))?;
        let raw = s.try_clone()?;
        let to: Box<dyn Both> = match secure {
            Some(host) => {
                let tls = native_tls::TlsConnector::builder().request_alpns(&["h2"]).build().map_err(io::Error::other)?;
                Box::new(tls.connect(host, s).map_err(|e| io::Error::other(e.to_string()))?)
            }
            None => Box::new(s),
        };
        raw.set_nonblocking(true)?;
        let mut line = Line { to, waiting: HashMap::new(), last: 0, heard: Instant::now(), came: Vec::new() };
        line.write(b"PRI * HTTP/2.0\r\n\r\nSM\r\n\r\n")?;
        line.frame(4, 0, 0, &[0, 2, 0, 0, 0, 0])?; // "send only what I have asked for"
        Ok(line)
    }

    fn talk(mut self, questions: &mpsc::Receiver<Question>) -> io::Result<()> {
        loop {
            if self.waiting.is_empty() {
                let Ok(q) = questions.recv_timeout(REST * 2) else { return Ok(()) };
                self.listen()?; // it may be over in the meantime
                self.ask(q)?;
            }
            while let Ok(q) = questions.try_recv() {
                self.ask(q)?;
            }
            if !self.listen()? {
                thread::sleep(Duration::from_millis(2));
            }
            let heard = self.heard;
            if self.waiting.values().any(|w| w.2.elapsed() > PATIENCE / 2 && heard < w.2) {
                return Ok(()); // not a word: the network has changed, and nobody has told
            }
            self.waiting.retain(|_, w| w.2.elapsed() <= PATIENCE);
        }
    }

    fn ask(&mut self, (head, answer): Question) -> io::Result<()> {
        self.last = if self.last == 0 { 1 } else { self.last + 2 };
        self.waiting.insert(self.last, (answer, Vec::new(), Instant::now()));
        self.frame(1, 5, self.last, &head)
    }

    fn write(&mut self, mut b: &[u8]) -> io::Result<()> {
        let end = Instant::now() + PATIENCE / 2;
        while !b.is_empty() {
            match self.to.write(b) {
                Ok(0) => return Err(ErrorKind::WriteZero.into()),
                Ok(n) => b = &b[n..],
                Err(e) if e.kind() == ErrorKind::WouldBlock && Instant::now() < end => thread::sleep(Duration::from_millis(2)),
                Err(e) => return Err(e),
            }
        }
        Ok(())
    }

    fn frame(&mut self, kind: u8, flags: u8, id: u32, b: &[u8]) -> io::Result<()> {
        let mut all = vec![0, (b.len() >> 8) as u8, b.len() as u8, kind, flags];
        all.extend_from_slice(&id.to_be_bytes());
        all.extend_from_slice(b);
        self.write(&all)
    }

    /// Take in what has come. False: nothing.
    fn listen(&mut self) -> io::Result<bool> {
        let mut b = [0; 1 << 13];
        match self.to.read(&mut b) {
            Ok(0) => return Err(ErrorKind::UnexpectedEof.into()),
            Ok(n) => self.came.extend_from_slice(&b[..n]),
            Err(e) if matches!(e.kind(), ErrorKind::WouldBlock | ErrorKind::Interrupted) => return Ok(false),
            Err(e) => return Err(e),
        }
        self.heard = Instant::now();
        while let Some(h) = self.came.first_chunk::<9>().copied() {
            let size = u32::from_be_bytes([0, h[0], h[1], h[2]]) as usize;
            let (kind, flags, id) = (h[3], h[4], u32::from_be_bytes([h[5] & 127, h[6], h[7], h[8]]));
            if size > HEAD || kind == 3 || kind == 7 {
                return Err(ErrorKind::ConnectionAborted.into()); // it does not want to go on
            }
            if self.came.len() < 9 + size {
                break;
            }
            let b: Vec<u8> = self.came.drain(..9 + size).skip(9).collect();
            if (kind == 4 || kind == 6) && flags & 1 == 0 {
                self.frame(kind, 1, 0, if kind == 6 { &b } else { &[] })?;
            }
            if kind == 0 && size > 0 {
                let from = usize::from(flags & 8 > 0);
                let to = if from == 0 { size } else { size.saturating_sub(b[0].into()).max(from) };
                if let Some(w) = self.waiting.get_mut(&id) {
                    w.1.extend_from_slice(&b[from..to]);
                }
                self.frame(8, 0, 0, &(size as u32).to_be_bytes())?;
            }
            if kind < 2
                && flags & 1 > 0
                && let Some((answer, all, _)) = self.waiting.remove(&id)
            {
                let _ = answer.send(all);
            }
        }
        Ok(true)
    }
}

/// For browser/test/gate.mjs (SHELF_TEST=gate): one command in a line, with tabs between the words, and one line as the answer.
/// GATE_TO: a port of this computer, where all websites are for the test.
pub fn test() {
    let _ = TEST.set(std::env::var("GATE_TO").ok().and_then(|p| p.parse().ok()));
    let gate = Gate::new(Rules::read(false, &Value::Null, &Value::Null));
    for line in io::stdin().lines().map_while(Result::ok) {
        let gate = gate.clone();
        work(move || {
            let m: Vec<&str> = line.split('\t').collect();
            let word = |n: usize| m.get(n).copied().unwrap_or("");
            let json = |n: usize| serde_json::from_str::<Value>(word(n)).unwrap_or_default();
            let mut answer = String::new();
            match word(1) {
                "rules" => gate.rules(Rules::read(json(2)["kid"] == true, &json(2)["hosts"], &json(2)["gate"])),
                "port" => answer = gate.port().map_or_else(|e| format!("ERROR {e}"), |p| p.to_string()),
                "page" => answer = gate.page(word(2)).unwrap_or("null".into()),
                "begin" => answer = gate.begin(word(2)).unwrap_or("null".into()),
                "decide" => answer = gate.decide(word(2)),
                "look" => answer = gate.look(word(2), &json(3)),
                "stopped" => answer = json!(gate.stopped()).to_string(),
                "next" => gate.next(),
                "shut" => gate.shut(),
                "bad" => gate.keep(&gate.now(), &clean(word(2)), Answer::new("bad", word(2), None, 3600)),
                _ => answer = "ERROR no such command".into(),
            }
            println!("answer\t{}\t{answer}", word(0));
        });
    }
}

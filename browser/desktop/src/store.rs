//! Everything on disk and from the network: game packs, the app's own screens, pictures, and files games use from elsewhere.
//! The same rules as browser/android/.../Store.java.

use serde_json::Value;
use sha2::{Digest, Sha256};
use std::{
    borrow::Cow,
    collections::{BTreeMap, BTreeSet},
    fs,
    io::{Cursor, Read, Write},
    path::{Path, PathBuf},
    sync::{
        Arc, Mutex,
        atomic::{AtomicU64, Ordering},
    },
    time::{Duration, SystemTime},
};
use wry::http::{Request, Response};
use zip::ZipArchive;

pub const SITE: &str = "https://thearcadeshelf.com/";
/// What the screens may expect of this app. Raise it when a message or an address is added (browser/README.md).
pub const NEEDS: u64 = 1;
/// The only other sites games load fonts and libraries from (EXTERNAL_HOSTS in tools/build-pages.py).
const OUTSIDE: [&str; 6] = ["fonts.googleapis.com", "fonts.gstatic.com", "cdnjs.cloudflare.com", "cdn.tailwindcss.com", "cdn.jsdelivr.net", "unpkg.com"];
/// WebKit cannot hand over requests to other sites, so there such addresses are written as part of the own site.
const DETOUR: &str = "/__outside/";
const AGENT: &str = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 ArcadeShelf/1.0";
/// The screens that come with the app. Newer ones arrive from the site like a game does.
const BUILT_IN: &[(&str, &[u8])] = &[
    ("app.json", include_bytes!("../../shelf/app.json")),
    ("asleep.webp", include_bytes!("../../shelf/asleep.webp")),
    ("gator.webp", include_bytes!("../../shelf/gator.webp")),
    ("parents.js", include_bytes!("../../shelf/parents.js")),
    ("play.js", include_bytes!("../../shelf/play.js")),
    ("shelf.css", include_bytes!("../../shelf/shelf.css")),
    ("shelf.html", include_bytes!("../../shelf/shelf.html")),
    ("shelf.js", include_bytes!("../../shelf/shelf.js")),
    ("web.js", include_bytes!("../../shelf/web.js")),
];

pub type Answer = Response<Cow<'static, [u8]>>;

pub struct Pack(Mutex<ZipArchive<Cursor<Vec<u8>>>>);

impl Pack {
    fn open(path: &Path) -> Option<Pack> {
        Some(Pack(Mutex::new(ZipArchive::new(Cursor::new(fs::read(path).ok()?)).ok()?)))
    }

    pub fn has(&self, name: &str) -> bool {
        self.0.lock().unwrap().index_for_name(name).is_some()
    }

    pub fn read(&self, name: &str) -> Option<Vec<u8>> {
        let mut zip = self.0.lock().unwrap();
        let mut file = zip.by_name(name).ok()?;
        let mut out = Vec::with_capacity(file.size() as usize);
        file.read_to_end(&mut out).ok()?;
        Some(out)
    }

    /// The content hash, exactly as tools/build-packs.py makes it: every name with the hash of its bytes, in name order.
    fn version(&self) -> Option<String> {
        let names: BTreeSet<String> = self.0.lock().unwrap().file_names().map(|n| n.ok().map(|n| n.into_owned())).collect::<Option<_>>()?;
        let mut sum = Sha256::new();
        for name in names {
            let one = Sha256::digest(self.read(&name)?);
            sum.update(name.as_bytes());
            sum.update([0]);
            sum.update(one);
        }
        Some(hex(&sum.finalize())[..16].to_owned())
    }

    /// The site leaves out ".html" in its addresses, so both spellings lead to the page.
    pub fn find(&self, path: &str) -> Option<String> {
        let path = path.trim_start_matches('/');
        [path.to_owned(), format!("{path}.html")].into_iter().find(|name| self.has(name))
    }
}

pub struct Store {
    /// The version of every game that is on this device.
    pub have: Mutex<BTreeMap<String, String>>,
    /// The app's screens from the site, with their version. Without them, those that came with the app are in use.
    screens: Mutex<Option<(String, Arc<Pack>)>>,
    dir: PathBuf,
    web: ureq::Agent,
    count: AtomicU64,
}

impl Store {
    pub fn new(dir: PathBuf) -> Store {
        for part in ["packs", "kept", "pictures"] {
            let _ = fs::create_dir_all(dir.join(part));
        }
        let mut have: BTreeMap<String, String> = BTreeMap::new();
        let mut files: Vec<_> = fs::read_dir(dir.join("packs")).into_iter().flatten().flatten().collect();
        files.sort_by_key(|f| f.metadata().and_then(|m| m.modified()).ok());
        for f in files {
            let name = f.file_name().to_string_lossy().into_owned();
            match name.strip_suffix(".zip").and_then(|n| n.rsplit_once('-')) {
                Some((id, v)) if is_id(id) && is_version(v) => {
                    if let Some(old) = have.insert(id.into(), v.into()) {
                        let _ = fs::remove_file(dir.join("packs").join(format!("{id}-{old}.zip")));
                    }
                }
                _ => drop(fs::remove_file(f.path())),
            }
        }
        for f in fs::read_dir(dir.join("pictures")).into_iter().flatten().flatten() {
            let old = f.metadata().and_then(|m| m.modified()).is_ok_and(|t| SystemTime::now().duration_since(t).is_ok_and(|age| age > Duration::from_secs(90 * 86_400)));
            if old {
                let _ = fs::remove_file(f.path());
            }
        }
        let tls = ureq::tls::TlsConfig::builder().provider(ureq::tls::TlsProvider::NativeTls).root_certs(ureq::tls::RootCerts::PlatformVerifier).build();
        let web = ureq::Agent::config_builder()
            .tls_config(tls)
            .user_agent(AGENT)
            .http_status_as_error(false)
            .timeout_connect(Some(Duration::from_secs(12)))
            .timeout_recv_response(Some(Duration::from_secs(20)))
            .timeout_recv_body(Some(Duration::from_secs(180)))
            .build()
            .into();
        let store = Store { have: Mutex::new(have), screens: Mutex::new(None), dir, web, count: AtomicU64::new(0) };
        store.choose_screens();
        store
    }

    fn pack(&self, id: &str, v: &str) -> PathBuf {
        self.dir.join("packs").join(format!("{id}-{v}.zip"))
    }

    // ---------- packs ----------

    /// Fetch one pack and check every byte of it. Returns "" when it is here, or why not: net, gone, space, bad.
    pub fn get(&self, id: &str, v: &str, mut progress: impl FnMut(u64)) -> &'static str {
        if !is_id(id) || !is_version(v) {
            return "bad";
        }
        let Ok(mut answer) = self.ask(&format!("{SITE}packs/{id}-{v}.zip")) else { return "net" };
        match answer.status().as_u16() {
            200 => {}
            403 | 404 => return "gone",
            _ => return "net",
        }
        let mut body = answer.body_mut().as_reader();
        let (mut data, mut room) = (Vec::new(), [0u8; 32768]);
        loop {
            match body.read(&mut room) {
                Ok(0) => break,
                Ok(n) => {
                    data.extend_from_slice(&room[..n]);
                    progress(data.len() as u64);
                }
                Err(_) => return "net",
            }
        }
        let Ok(zip) = ZipArchive::new(Cursor::new(data.clone())) else { return "bad" };
        if Pack(Mutex::new(zip)).version().as_deref() != Some(v) {
            return "bad";
        }
        if !self.write(&self.pack(id, v), &data) {
            return "space";
        }
        if let Some(old) = self.have.lock().unwrap().insert(id.into(), v.into()).filter(|old| old != v) {
            let _ = fs::remove_file(self.pack(id, &old));
        }
        ""
    }

    pub fn remove(&self, id: &str) {
        if let Some(v) = self.have.lock().unwrap().remove(id) {
            let _ = fs::remove_file(self.pack(id, &v));
        }
    }

    /// The pack of a game, read into memory.
    pub fn open(&self, id: &str) -> Option<Pack> {
        let v = self.have.lock().unwrap().get(id)?.clone();
        Pack::open(&self.pack(id, &v))
    }

    // ---------- the app's own screens ----------
    // They arrive from the site as a pack, unless the app came with a later edition. If new ones do not work, the app goes back
    // to those it came with.

    fn choose_screens(&self) {
        let Some(v) = self.have.lock().unwrap().get("_app").cloned() else { return };
        let notes = self.notes();
        if notes["bad"] == v.as_str() {
            return;
        }
        let tries = if notes["trying"] == v.as_str() { notes["tries"].as_u64().unwrap_or(0) } else { 0 };
        if tries >= 2 {
            self.note(serde_json::json!({ "bad": v }));
            return;
        }
        let Some(p) = self.open("_app") else { return };
        let about = |file: Option<Vec<u8>>| file.and_then(|b| serde_json::from_slice::<Value>(&b).ok()).unwrap_or(Value::Null);
        let (new, own) = (about(p.read("app.json")), about(self.screen("app.json")));
        let number = |v: &Value, name: &str| v[name].as_u64().unwrap_or(1);
        if new.is_null() || number(&new, "needs") > NEEDS || number(&new, "edition") < number(&own, "edition") || !p.has("shelf.html") {
            return;
        }
        self.note(serde_json::json!({ "trying": v, "tries": tries + 1 }));
        *self.screens.lock().unwrap() = Some((v, Arc::new(p)));
    }

    /// The version of the screens in use, or "" for those that came with the app.
    pub fn screens(&self) -> String {
        self.screens.lock().unwrap().as_ref().map(|s| s.0.clone()).unwrap_or_default()
    }

    pub fn screens_work(&self) {
        let v = self.screens();
        if !v.is_empty() {
            self.note(serde_json::json!({ "trying": v, "tries": 0 }));
        }
    }

    /// The new screens never reported back. Returns false if those of the app itself are already in use.
    pub fn screens_fail(&self) -> bool {
        let Some((v, _)) = self.screens.lock().unwrap().take() else { return false };
        self.note(serde_json::json!({ "bad": v }));
        true
    }

    fn notes(&self) -> Value {
        fs::read(self.dir.join("screens.json")).ok().and_then(|b| serde_json::from_slice(&b).ok()).unwrap_or(Value::Null)
    }

    fn note(&self, v: Value) {
        self.write(&self.dir.join("screens.json"), v.to_string().as_bytes());
    }

    pub fn screen(&self, name: &str) -> Option<Vec<u8>> {
        let new = self.screens.lock().unwrap().as_ref().map(|s| s.1.clone());
        match new {
            Some(p) => p.read(name),
            None => BUILT_IN.iter().find(|f| f.0 == name).map(|f| f.1.to_vec()),
        }
    }

    // ---------- answers for the web views ----------

    pub fn for_library(&self, r: &Request<Vec<u8>>) -> Answer {
        let path = plain(r.uri().path().trim_start_matches('/'));
        if let Some((id, name)) = path.strip_prefix("pack/").and_then(|p| p.split_once('/')) {
            return found(self.open(id).and_then(|p| p.read(name)), kind(name), "utf-8", None, false);
        }
        if path == "last/shelf.json" {
            return found(fs::read(self.dir.join("list.json")).ok(), kind(&path), "utf-8", None, false);
        }
        if let Some(p) = path.strip_prefix("net/") {
            return self.net(p, r.uri().query());
        }
        let name = if path.is_empty() { "shelf.html" } else { &path };
        found(self.screen(name), kind(name), "utf-8", None, false)
    }

    /// The list of games, and pictures of games that are not here yet. Pictures carry the version of their game, so they are kept.
    fn net(&self, path: &str, query: Option<&str>) -> Answer {
        if path == "packs/shelf.json" {
            let body = self.fetch(&format!("{SITE}{path}")).map(|a| a.1);
            let good = body.as_ref().and_then(|b| serde_json::from_slice::<Value>(b).ok()).is_some_and(|v| v["games"].as_array().is_some_and(|g| !g.is_empty()));
            if good {
                self.write(&self.dir.join("list.json"), body.as_ref().unwrap());
            }
            return found(body.filter(|_| good), "application/json", "utf-8", None, false);
        }
        if !path.starts_with("assets/") || path.contains("..") {
            return missing();
        }
        let address = format!("{SITE}{}{}", path.replace(' ', "%20"), query.map(|q| format!("?{q}")).unwrap_or_default());
        let file = self.dir.join("pictures").join(hash(&address));
        let body = fs::read(&file).ok().or_else(|| {
            let b = self.fetch(&address)?.1;
            self.write(&file, &b);
            Some(b)
        });
        found(body, kind(path), "utf-8", None, false)
    }

    /// A file of the running game, or whatever the site has at that address.
    pub fn for_game(&self, pack: &Pack, charset: &str, r: &Request<Vec<u8>>) -> Answer {
        let path = plain(r.uri().path());
        let range = r.headers().get("range").and_then(|v| v.to_str().ok());
        if let Some(name) = pack.find(&path) {
            let mut body = pack.read(&name);
            let kind = kind(&name);
            if cfg!(not(windows)) && charset == "utf-8" && words(kind) {
                body = body.map(|b| detour(b));
            }
            return found(body, kind, charset, range, false);
        }
        if path == "/sw.js" {
            return missing();
        }
        let query = r.uri().query().map(|q| format!("?{q}")).unwrap_or_default();
        if let Some(rest) = r.uri().path().strip_prefix(DETOUR) {
            return self.outside(&format!("https://{rest}{query}"));
        }
        match self.fetch(&format!("{SITE}{}{query}", r.uri().path().trim_start_matches('/'))) {
            Some((kind, body)) => found(Some(body), &kind, "utf-8", range, false),
            None => missing(),
        }
    }

    // ---------- files that games load from other sites ----------

    /// A style sheet, a font or a library. Once fetched it stays here, so the game also works without internet.
    pub fn outside(&self, address: &str) -> Answer {
        let host = address.strip_prefix("https://").and_then(|a| a.split('/').next()).unwrap_or("");
        if !OUTSIDE.contains(&host) {
            return missing();
        }
        let file = self.dir.join("kept").join(hash(&plain(address)));
        let all = fs::read(&file).ok().or_else(|| {
            let (kind, body) = self.fetch(address)?;
            let all = [kind.as_bytes(), b"\n", &body].concat();
            self.write(&file, &all);
            Some(all)
        });
        let Some(all) = all else { return missing() };
        let cut = all.iter().position(|b| *b == b'\n').unwrap_or(0);
        let kind = String::from_utf8_lossy(&all[..cut]).into_owned();
        let body = all[cut + 1..].to_vec();
        let body = if cfg!(not(windows)) && words(&kind) { detour(body) } else { body };
        found(Some(body), &kind, "utf-8", None, true)
    }

    /// The same for the library, which wants the text of style sheets, because the fonts they name are needed too.
    pub fn keep(&self, address: &str) -> String {
        let answer = self.outside(address);
        let css = answer.headers().get("content-type").is_some_and(|t| t.to_str().is_ok_and(|t| t.starts_with("text/css")));
        if css { undetour(&String::from_utf8_lossy(answer.body())) } else { String::new() }
    }

    // ---------- settings ----------

    pub fn state(&self, name: &str) -> Value {
        fs::read(self.dir.join(name)).ok().and_then(|b| serde_json::from_slice(&b).ok()).unwrap_or(Value::Null)
    }

    pub fn save(&self, name: &str, v: &Value) {
        self.write(&self.dir.join(name), v.to_string().as_bytes());
    }

    // ---------- small helpers ----------

    fn ask(&self, address: &str) -> Result<Response<ureq::Body>, ureq::Error> {
        let r = self.web.get(address);
        if address.starts_with(SITE) { r.header("X-Shelf-App", "1").call() } else { r.call() }
    }

    /// The type and the body of something on the network, if all is well.
    fn fetch(&self, address: &str) -> Option<(String, Vec<u8>)> {
        let mut a = self.ask(address).ok().filter(|a| a.status().as_u16() == 200)?;
        let kind = a.headers().get("content-type").and_then(|v| v.to_str().ok()).unwrap_or("application/octet-stream").split(';').next().unwrap_or("").trim().to_owned();
        Some((kind, a.body_mut().with_config().limit(30_000_000).read_to_vec().ok()?))
    }

    /// Write beside the old file first, so that a sudden stop never leaves half a file.
    fn write(&self, file: &Path, data: &[u8]) -> bool {
        let part = file.with_extension(format!("part{}", self.count.fetch_add(1, Ordering::Relaxed)));
        let done = fs::File::create(&part).and_then(|mut f| f.write_all(data)).is_ok() && fs::rename(&part, file).is_ok();
        if !done {
            let _ = fs::remove_file(&part);
        }
        done
    }
}

fn is_id(s: &str) -> bool {
    s == "_app" || (!s.is_empty() && s.len() < 62 && !s.starts_with('-') && s.bytes().all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-'))
}

fn is_version(s: &str) -> bool {
    s.len() == 16 && s.bytes().all(|b| matches!(b, b'0'..=b'9' | b'a'..=b'f'))
}

fn detour(body: Vec<u8>) -> Vec<u8> {
    let Ok(mut text) = String::from_utf8(body.clone()) else { return body };
    for host in OUTSIDE {
        text = text.replace(&format!("https://{host}/"), &format!("{DETOUR}{host}/"));
    }
    text.into_bytes()
}

fn undetour(text: &str) -> String {
    text.replace(DETOUR, "https://")
}

pub fn missing() -> Answer {
    Response::builder().status(404).header("Content-Type", "text/plain").body(Cow::Borrowed(&[][..])).unwrap()
}

fn found(body: Option<Vec<u8>>, kind: &str, charset: &str, range: Option<&str>, anyone: bool) -> Answer {
    let Some(mut body) = body else { return missing() };
    let mut r = Response::builder().header("Content-Type", if words(kind) { format!("{kind}; charset={charset}") } else { kind.to_owned() });
    r = r.header("Accept-Ranges", "bytes").header("Cache-Control", "no-cache");
    if anyone {
        r = r.header("Access-Control-Allow-Origin", "*");
    }
    if let Some((a, z)) = range.and_then(|r| r.strip_prefix("bytes=")).and_then(|r| r.split_once('-')) {
        let all = body.len();
        let z = z.parse::<usize>().map_or(all, |z| z.saturating_add(1).min(all));
        if let Ok(a) = a.parse::<usize>()
            && a < z
        {
            body = body[a..z].to_vec();
            r = r.status(206).header("Content-Range", format!("bytes {a}-{}/{all}", z - 1));
        }
    }
    r.header("Content-Length", body.len().to_string()).body(Cow::Owned(body)).unwrap()
}

fn words(kind: &str) -> bool {
    kind.starts_with("text/") || ["json", "xml", "javascript"].iter().any(|end| kind.ends_with(end))
}

fn kind(name: &str) -> &'static str {
    match name.rsplit('.').next().unwrap_or("").to_ascii_lowercase().as_str() {
        "html" => "text/html",
        "js" | "mjs" => "text/javascript",
        "css" => "text/css",
        "json" => "application/json",
        "webmanifest" => "application/manifest+json",
        "svg" => "image/svg+xml",
        "webp" => "image/webp",
        "png" => "image/png",
        "jpg" | "jpeg" => "image/jpeg",
        "gif" => "image/gif",
        "avif" => "image/avif",
        "ico" => "image/x-icon",
        "mp3" => "audio/mpeg",
        "ogg" => "audio/ogg",
        "wav" => "audio/wav",
        "m4a" => "audio/mp4",
        "mp4" => "video/mp4",
        "webm" => "video/webm",
        "woff2" => "font/woff2",
        "woff" => "font/woff",
        "ttf" => "font/ttf",
        "otf" => "font/otf",
        "wasm" => "application/wasm",
        "txt" | "md" => "text/plain",
        _ => "application/octet-stream",
    }
}

/// Undo %20 and the like.
fn plain(s: &str) -> String {
    let (b, mut out, mut i) = (s.as_bytes(), Vec::with_capacity(s.len()), 0);
    while i < b.len() {
        match (b[i], s.get(i + 1..i + 3).and_then(|h| u8::from_str_radix(h, 16).ok())) {
            (b'%', Some(x)) => {
                out.push(x);
                i += 3;
            }
            (x, _) => {
                out.push(x);
                i += 1;
            }
        }
    }
    String::from_utf8_lossy(&out).into_owned()
}

fn hash(s: &str) -> String {
    hex(&Sha256::digest(s.as_bytes()))[..40].to_owned()
}

fn hex(b: &[u8]) -> String {
    b.iter().map(|x| format!("{x:02x}")).collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn names_and_versions() {
        assert!(is_id("_app") && is_id("spare-me2") && !is_id("../x") && !is_id("-a") && !is_id("A") && !is_id(""));
        assert!(is_version("0123456789abcdef") && !is_version("0123456789abcdeg") && !is_version("0123"));
        assert_eq!(plain("/a%20b%2Fc%"), "/a b/c%");
    }

    #[test]
    fn other_sites_take_the_detour_and_back() {
        let css = "url(https://fonts.gstatic.com/s/x.woff2) url(https://example.com/a)";
        let there = String::from_utf8(detour(css.as_bytes().to_vec())).unwrap();
        assert_eq!(there, "url(/__outside/fonts.gstatic.com/s/x.woff2) url(https://example.com/a)");
        assert_eq!(undetour(&there), css);
    }

    #[test]
    fn a_part_of_a_file() {
        let a = found(Some(b"0123456789".to_vec()), "audio/mpeg", "utf-8", Some("bytes=2-4"), false);
        assert_eq!((a.status().as_u16(), a.body().as_ref()), (206, &b"234"[..]));
        assert_eq!(a.headers()["content-range"], "bytes 2-4/10");
        assert_eq!(found(Some(b"0123456789".to_vec()), "audio/mpeg", "utf-8", Some("bytes=7-"), false).body().as_ref(), b"789");
        assert_eq!(found(Some(b"01".to_vec()), "audio/mpeg", "utf-8", Some("bytes=9-"), false).status().as_u16(), 200);
        assert_eq!(found(None, "", "", None, false).status().as_u16(), 404);
    }
}

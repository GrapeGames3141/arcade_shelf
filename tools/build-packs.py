"""Pack every published game into one small file for the gaming browser (see browser/README.md).

Run it after tools/build-pages.py. It reads the finished site in work/pages and adds work/pages/packs/:

  <id>-<version>.zip   one game: its page, its own files, its card picture and its guide
  _app-<version>.zip   the browser's own screens (browser/shelf), so they update like a game
  shelf.json           the list of all games, with the version and size of each pack

A version is a hash of the CONTENT, never of the zip file. So a game keeps its version until it really changes, and
nobody downloads it again only because the build machine compresses a little differently. The app hashes what it
unpacked and compares it with the same value, which also proves that the download is complete.
"""
import hashlib
from html import unescape
import importlib.util
import io
import json
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import re
from urllib.parse import unquote, urlsplit
import zipfile

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("build_pages", ROOT / "tools/build-pages.py")
pages = importlib.util.module_from_spec(spec)
spec.loader.exec_module(pages)

LIST_VERSION = 1
NOT_PACKED = {"index.html", "offline-files.json"}
MAX_PACK = 24 * 1024 * 1024          # Cloudflare Pages refuses files over 25 MiB
STORED = {".webp", ".png", ".jpg", ".jpeg", ".gif", ".avif", ".mp3", ".ogg", ".mp4", ".webm", ".woff2", ".woff"}
# A published game may move without losing the ID that installed Gaming Browser copies use for saves and updates.
LEGACY_PACK_IDS = {"space-gunner": "starfighter"}

# Keys a controller button can stand for, in the order the buttons are handed out (browser/shelf/play.js).
KEYS = (("Space", r"""['"`]Space['"`]|\bkey\s*===?\s*['"] ['"]|['"] ['"]\s*:|keyCode\s*===?\s*32\b"""), ("Enter", r"""['"`]Enter['"`]"""),
        ("KeyE", r"""\bKeyE\b|['"]e['"]"""), ("KeyF", r"""\bKeyF\b|['"]f['"]"""), ("KeyR", r"""\bKeyR\b|['"]r['"]"""),
        ("KeyQ", r"""\bKeyQ\b|['"]q['"]"""), ("ShiftLeft", r"""\bShift(?:Left|Right)?\b"""), ("KeyC", r"""\bKeyC\b"""), ("KeyX", r"""\bKeyX\b"""),
        ("KeyZ", r"""\bKeyZ\b"""), ("Tab", r"""['"]Tab['"]"""), ("KeyP", r"""\bKeyP\b|['"]p['"]"""), ("Escape", r"""['"]Escape['"]"""))
ARROWS = r"""\bArrow(?:Left|Right|Up|Down)\b"""
WASD = tuple(rf"""\bKey{key}\b|['"]{key.lower()}['"]""" for key in "WASD")


def version_of(files):
    """The content hash of a pack: every name with the hash of its bytes, in name order."""
    digest = hashlib.sha256()
    for name in sorted(files):
        digest.update(name.encode("utf-8") + b"\0" + hashlib.sha256(files[name]).digest())
    return digest.hexdigest()[:16]


def zip_bytes(files):
    """A plain zip that is the same on every run: fixed date, sorted names, no extra fields."""
    out = io.BytesIO()
    with zipfile.ZipFile(out, "w") as z:
        for name in sorted(files):
            info = zipfile.ZipInfo(name, (1980, 1, 1, 0, 0, 0))
            info.create_system, info.external_attr = 3, 0o644 << 16
            packed = Path(name).suffix.lower() in STORED
            z.writestr(info, files[name], zipfile.ZIP_STORED if packed else zipfile.ZIP_DEFLATED, None if packed else 9)
    return out.getvalue()


def card_texts(article):
    get = lambda pattern: (re.search(pattern, article, flags=re.S) or [None, ""])[1]
    number = re.search(r'<p class="category">\s*(\d+)', article)
    return {"search": unescape(get(r'data-search="([^"]*)"')), "number": int(number[1]) if number else 0,
            "rank": int(get(r'data-update-rank="(\d+)"') or 0)}


def game_files(site, href):
    """Every file of one game, named by its place on the site."""
    page = site / unquote(urlsplit(href).path)
    folder = page.parent
    own = [page]
    if len(page.relative_to(site).parts) > 1:
        own += [p for p in sorted(folder.rglob("*")) if p.is_file() and p != page and p.name not in NOT_PACKED]
    return {p.relative_to(site).as_posix(): p.read_bytes() for p in own}


def describe(site, article, guides):
    """One entry of the list, plus the files that go in its pack (none for a game that only lives online)."""
    info, extra = pages.card_info(article), card_texts(article)
    game = {"n": unescape(info["title"]), "t": unescape(info["tag"]), "c": info["category"], "s": extra["search"], "no": extra["number"]}
    if extra["rank"]: game["up"] = extra["rank"]
    img = unquote(urlsplit(info["img"]).path)
    if urlsplit(info["href"]).scheme:
        host = urlsplit(info["href"]).hostname.split(".")[0]
        return {"id": "online-" + host, **game, "url": info["href"], "img": info["img"]}, None
    files = game_files(site, info["href"])
    rel = Path(unquote(urlsplit(info["href"]).path))
    code = "".join(data.decode("utf-8", "replace") for name, data in files.items() if name.endswith((".html", ".js", ".mjs")))
    guide = guides.get(info["slug"])
    if guide: files["guide.json"] = json.dumps({k: guide[k] for k in ("summary", "how", "controls", "tips")}, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    if img and (site / img).is_file(): files["card" + Path(img).suffix] = (site / img).read_bytes()
    charset = pages.BYTE_EXACT_EXPERIMENT_ENCODINGS.get(rel, "utf-8").replace("utf-8-sig", "utf-8")
    outside = json.loads((site / rel.parent / "offline-files.json").read_text(encoding="utf-8")).get("external", []) if (site / rel.parent / "offline-files.json").is_file() else []
    entry = {"id": LEGACY_PACK_IDS.get(info["slug"], info["slug"]), **game, "p": pages.pretty(rel.as_posix()), "img": info["img"], "v": version_of(files)}
    if charset != "utf-8": entry["cs"] = charset
    if outside: entry["ext"] = outside
    if re.search(r"new WebSocket\(|new RTCPeerConnection\(", code): entry["mp"] = 1
    if "getGamepads" in code: entry["pad"] = 1
    move = (1 if re.search(ARROWS, code) else 0) | (2 if all(re.search(key, code) for key in WASD) else 0)
    if move: entry["mv"] = move
    entry["k"] = [key for key, pattern in KEYS if re.search(pattern, code)]
    return entry, files


def app_files(root):
    folder = root / "browser" / "shelf"
    return {p.relative_to(folder).as_posix(): p.read_bytes() for p in sorted(folder.rglob("*")) if p.is_file() and not p.name.startswith(".")}


def build(root=ROOT):
    root = Path(root).resolve()
    site = root / "work" / "pages"
    lobby = (site / "index.html").read_text(encoding="utf-8")
    guides = pages.load_guides(root) if (root / "guides").is_dir() else {}
    out = site / "packs"
    if out.is_symlink(): raise ValueError("Refusing to write packs through a symlink")
    out.mkdir(exist_ok=True)
    described = [describe(site, article, guides) for article in re.findall(r'<article class="game-card".*?</article>', lobby, flags=re.S)]
    ids = [entry["id"] for entry, _ in described]
    if len(set(ids)) != len(ids) or any(not re.fullmatch(r"[a-z0-9][a-z0-9-]*", i) for i in ids):
        raise ValueError("Every packed game needs its own plain name: " + ", ".join(sorted(i for i in set(ids) if ids.count(i) > 1 or not re.fullmatch(r"[a-z0-9][a-z0-9-]*", i))))

    def write(job):
        entry, files = job
        if files is None: return entry
        data = zip_bytes(files)
        if len(data) > MAX_PACK:                      # too big for one file on the site: the app plays it online
            print(f"::warning::{entry['id']} is too big for one pack ({len(data) / 1e6:.1f} MB), so the app plays it online.")
            return {**{k: v for k, v in entry.items() if k not in ("p", "v", "cs", "ext")}, "url": pages.SITE + entry["p"]}
        (out / f"{entry['id']}-{entry['v']}.zip").write_bytes(data)
        entry["z"], entry["u"] = len(data), sum(map(len, files.values()))
        return entry
    with ThreadPoolExecutor(4) as pool: games = list(pool.map(write, described))

    shelf = {"v": LIST_VERSION, "names": pages.CATEGORY_NAMES, "games": games}
    app = app_files(root)
    if app:
        about = json.loads(app.get("app.json", b"{}"))
        entry = write(({"id": "_app", "v": version_of(app), "needs": about.get("needs", 1)}, app))
        shelf["app"], shelf["shells"] = entry, about.get("shells", {})
    wanted = {f"{e['id']}-{e['v']}.zip" for e in games + ([shelf["app"]] if app else []) if "v" in e} | {"shelf.json"}
    for old in out.iterdir():
        if old.is_file() and old.name not in wanted: old.unlink()
    (out / "shelf.json").write_text(json.dumps(shelf, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    packed = [e for e in games if "z" in e]
    print(f"Packed {len(packed)} games: {sum(e['z'] for e in packed) / 1e6:.1f} MB to download, {sum(e['u'] for e in packed) / 1e6:.1f} MB unpacked."
          + (f" App screens {shelf['app']['v']}, {shelf['app']['z'] / 1e3:.0f} KB." if app else " No app screens yet."))
    return out


if __name__ == "__main__":
    build()

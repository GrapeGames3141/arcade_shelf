"""The packs for the gaming browser: complete, the same on every run, and new only when a game changes."""
import importlib.util
import io
import json
from pathlib import Path
import tempfile
import unittest
import zipfile

spec = importlib.util.spec_from_file_location("build_packs", Path(__file__).with_name("build-packs.py"))
packs = importlib.util.module_from_spec(spec)
spec.loader.exec_module(packs)

CARD = ('<article class="game-card" data-id="x" data-update-rank="2" data-category="{c}" data-search="ice &amp; snow"><a class="play-link" href="{href}">'
        '<img src="{img}" alt="A penguin"></a><p class="category">07 · X</p><h3>{n}</h3><span>Slide &amp; win <b>↗</b></span></article>')


class PackTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.put("work/pages/index.html", CARD.format(c="kids", href="ice/ice.html", img="assets/arcade/ice.webp", n="Ice")
                 + CARD.format(c="action", href="https://multi.example.org/", img="assets/arcade/ice.webp", n="Online"))
        self.put("work/pages/ice/ice.html", "<script>onkeydown=e=>e.code==='KeyW'||e.code==='KeyA'||e.code==='KeyS'||e.code==='KeyD'||e.code==='Space';new WebSocket(u)</script>")
        self.put("work/pages/ice/art/penguin.webp", "picture")
        self.put("work/pages/ice/index.html", "moved")
        self.put("work/pages/ice/offline-files.json", '{"files":[],"external":["https://fonts.googleapis.com/css2?family=X"]}')
        self.put("work/pages/assets/arcade/ice.webp", "card")

    def put(self, name, text):
        path = self.root / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text, encoding="utf-8")

    def build(self):
        out = packs.build(self.root)
        return out, json.loads((out / "shelf.json").read_text(encoding="utf-8"))

    def test_one_file_per_game_with_everything_in_it(self):
        out, shelf = self.build()
        game, online = shelf["games"]
        self.assertEqual((game["id"], game["n"], game["t"], game["s"], game["c"], game["no"], game["up"]), ("ice", "Ice", "Slide & win", "ice & snow", "kids", 7, 2))
        self.assertEqual((game["p"], game["mv"], game["k"], game["mp"]), ("ice/ice", 2, ["Space"], 1))
        self.assertEqual(game["ext"], ["https://fonts.googleapis.com/css2?family=X"])
        self.assertEqual((online["id"], online["url"]), ("online-multi", "https://multi.example.org/"))
        self.assertNotIn("v", online)
        data = (out / f"ice-{game['v']}.zip").read_bytes()
        self.assertEqual(len(data), game["z"])
        with zipfile.ZipFile(io.BytesIO(data)) as z:
            files = {name: z.read(name) for name in z.namelist()}
        self.assertEqual(sorted(files), ["card.webp", "ice/art/penguin.webp", "ice/ice.html"])
        self.assertEqual(packs.version_of(files), game["v"])
        self.assertEqual(sum(map(len, files.values())), game["u"])

    def test_a_pack_changes_only_with_its_game(self):
        out, first = self.build()
        before = {p.name: p.read_bytes() for p in out.iterdir()}
        out, _ = self.build()
        self.assertEqual({p.name: p.read_bytes() for p in out.iterdir()}, before)
        self.put("work/pages/ice/ice.html", "<p>new</p>")
        out, second = self.build()
        self.assertNotEqual(first["games"][0]["v"], second["games"][0]["v"])
        self.assertEqual(sorted(p.name for p in out.iterdir()), [f"ice-{second['games'][0]['v']}.zip", "shelf.json"])

    def test_the_screens_of_the_app_travel_too(self):
        self.put("browser/shelf/shelf.html", "screen")
        self.put("browser/shelf/app.json", '{"needs":3,"shells":{"android":{"code":2,"url":"https://example.org/a.apk"}}}')
        out, shelf = self.build()
        self.assertEqual((shelf["app"]["needs"], shelf["shells"]["android"]["code"]), (3, 2))
        self.assertTrue((out / f"_app-{shelf['app']['v']}.zip").is_file())

    def test_a_game_too_big_for_one_file_is_played_online(self):
        limit, packs.MAX_PACK = packs.MAX_PACK, 10
        try:
            _, shelf = self.build()
        finally:
            packs.MAX_PACK = limit
        self.assertEqual(shelf["games"][0]["url"], "https://thearcadeshelf.com/ice/ice")
        self.assertNotIn("v", shelf["games"][0])

    def test_renamed_game_keeps_legacy_package_id_and_new_path(self):
        self.put("work/pages/space-gunner/space-gunner.html", "<title>Space Gunner</title>")
        article = CARD.format(c="action", href="space-gunner/space-gunner.html", img="", n="Space Gunner")
        guide = {"summary": "A campaign.", "how": [], "controls": [], "tips": []}
        entry, _ = packs.describe(self.root / "work/pages", article, {"space-gunner": guide})
        self.assertEqual((entry["id"], entry["p"], entry["n"]), ("starfighter", "space-gunner/space-gunner", "Space Gunner"))


if __name__ == "__main__":
    unittest.main()

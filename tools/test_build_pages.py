"""Regression tests for discovery, packaging, and generated lobby content."""
import importlib.util
import json
from pathlib import Path
import re
import shutil
import tempfile
from types import SimpleNamespace
import unittest
from unittest import mock

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('build_pages', ROOT / 'tools/build-pages.py')
builder = importlib.util.module_from_spec(spec)
spec.loader.exec_module(builder)

class PagesTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
        self.byte_exact_payloads = {
            Path('experiments/rain-dragon-express/fable.html'): b'\xef\xbb\xbf<!doctype html>\r\n<title>Byte exact</title>\n<body>mixed newlines</body>',
            Path('experiments/aurora-slipway/aurora-slipway.html'): b'<meta charset=l9><title>\xa4 exact</title>',
        }
        for name in ('index.html', 'arcade.css', 'arcade.js', '.nojekyll', 'privacy.html', 'about.html', 'contact.html', 'terms.html', '_headers', '_redirects'):
            shutil.copyfile(ROOT / name, self.root / name)
        shutil.copytree(ROOT / 'guides', self.root / 'guides')
        for name in ('favicon.ico', 'favicon.svg', 'favicon-48.png', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'site.webmanifest'):
            shutil.copyfile(ROOT / name, self.root / name)
        shutil.copytree(ROOT / 'assets', self.root / 'assets')
        for name in builder.CURATED:
            folder = self.root / name
            folder.mkdir()
            (folder / (name + '.html')).write_text('<!doctype html><title>Game</title>', encoding='utf-8')
        for destination in builder.PROMOTED_EXPERIMENTS:
            source = self.root / destination
            source.parent.mkdir(parents=True, exist_ok=True)
            if destination in self.byte_exact_payloads:
                source.write_bytes(self.byte_exact_payloads[destination])
            else:
                source.write_text('<!doctype html><title>Promoted experiment</title>', encoding='utf-8')
        for destination in builder.PROMOTED_EXPERIMENT_COMPANIONS:
            source = self.root / destination
            source.parent.mkdir(parents=True, exist_ok=True)
            source.write_text('SIL Open Font License 1.1', encoding='utf-8')
        opus = self.root / 'experiments' / 'opus'
        opus.mkdir(parents=True, exist_ok=True)
        (opus / 'opus.html').write_text('<!doctype html><title>Not promoted</title>', encoding='utf-8')
    def tearDown(self): self.temp.cleanup()

    def test_recent_update_ranks_use_shipped_files_and_first_parent_order(self):
        game = self.root / 'marrowdeep'
        game.mkdir()
        (game / 'marrowdeep.html').write_text('<!doctype html><title>Marrow Deep</title>', encoding='utf-8')
        (game / 'parts').mkdir()
        (game / 'parts' / 'draft.js').write_text('not shipped', encoding='utf-8')
        (game / 'FONT-LICENSES.txt').write_text('notice only', encoding='utf-8')
        latest, earlier = 'a' * 40, 'b' * 40
        history = (latest.encode() + b'\0\nmarrowdeep/marrowdeep.html\0marrowdeep/parts/draft.js\0'
                   + earlier.encode() + b'\0\nexperiments/knightcycle/knightcycle.html\0marrowdeep/FONT-LICENSES.txt\0')
        calls = []
        def run(command, **kwargs):
            calls.append(command)
            if 'rev-parse' in command:
                return SimpleNamespace(stdout=str(self.root))
            return SimpleNamespace(stdout=history)
        with mock.patch.object(builder.subprocess, 'run', side_effect=run):
            ranks = builder.recent_update_ranks(self.root, [game])
        self.assertEqual(ranks, {
            'marrowdeep/marrowdeep.html': 1,
            'experiments/knightcycle/knightcycle.html': 2,
        })
        self.assertIn('--first-parent', calls[1])
        card = ('<article class="game-card" data-id="game:marrowdeep" data-category="explore">'
                '<a class="play-link" href="marrowdeep/marrowdeep.html"><h3>Marrow Deep</h3></a></article>')
        ranked = builder.add_update_ranks([card], ranks)[0]
        self.assertIn('data-update-rank="1"', ranked)
        self.assertTrue(ranked.startswith('<article class="game-card" data-update-rank="1"'))
        linked = builder.link_guides(ranked, [{'href': 'marrowdeep/marrowdeep.html', 'slug': 'marrowdeep', 'title': 'Marrow Deep'}])
        self.assertIn('class="guide-link"', linked)

    def test_recent_update_ranks_ignore_parent_repository_and_missing_git(self):
        calls = []
        def parent_repo(command, **kwargs):
            calls.append(command)
            return SimpleNamespace(stdout=str(self.root.parent))
        with mock.patch.object(builder.subprocess, 'run', side_effect=parent_repo):
            self.assertEqual(builder.recent_update_ranks(self.root, []), {})
        self.assertEqual(len(calls), 1)
        with mock.patch.object(builder.subprocess, 'run', side_effect=OSError):
            self.assertEqual(builder.recent_update_ranks(self.root, []), {})
    def test_pages_do_not_inject_quick_hide(self):
        game = self.root / 'littles'
        game.mkdir()
        (game / 'littles.html').write_text('<!doctype html><html><head><title>Littles</title></head><body></body></html>', encoding='utf-8')
        (game / 'game.json').write_text(json.dumps({'category': 'Kids'}), encoding='utf-8')
        out = builder.build(self.root)
        pages = [out / 'index.html', out / 'littles/littles.html']
        pages += [out / name / (name + '.html') for name in builder.CURATED]
        pages += [out / destination for destination in builder.PROMOTED_EXPERIMENTS]
        pages += [out / 'splat/index.html']
        for page in pages:
            self.assertNotIn(b'arcade-quick-hide-injected', page.read_bytes())
    def test_every_game_page_gets_one_home_tab(self):
        game = self.root / 'littles'
        game.mkdir()
        (game / 'littles.html').write_text('<!doctype html><html><head><title>Littles</title></head><body><p>x</p></body></html>', encoding='utf-8')
        (game / 'game.json').write_text(json.dumps({'category': 'Kids'}), encoding='utf-8')
        out = builder.build(self.root)
        kid = (out / 'littles/littles.html').read_text(encoding='utf-8')
        self.assertEqual(kid.count('id="arcade-home"'), 1)
        self.assertIn('href="../index.html" data-kids="1"', kid)
        self.assertLess(kid.index('id="arcade-home"'), kid.index('</body>'))
        for name in builder.CURATED:
            self.assertEqual((out / name / (name + '.html')).read_text(encoding='utf-8').count('id="arcade-home"'), 1)
        for destination in builder.PROMOTED_EXPERIMENTS:
            page = (out / destination).read_text(encoding='utf-8-sig')
            self.assertEqual(page.count('id="arcade-home"'), 1)
            self.assertIn('href="../../index.html"', page)
        self.assertNotIn('arcade-home', (out / 'index.html').read_text(encoding='utf-8'))
        for name in ('favicon.ico', 'favicon.svg', 'apple-touch-icon.png', 'icon-512.png', 'site.webmanifest', 'assets/brand/share-card.jpg'):
            self.assertTrue((out / name).is_file(), name)
        builder.build(self.root)
        self.assertEqual((out / 'littles/littles.html').read_text(encoding='utf-8').count('id="arcade-home"'), 1)

    def test_byte_exact_experiment_and_no_transform_headers(self):
        out = builder.build(self.root)
        for destination, payload in self.byte_exact_payloads.items():
            exact = (out / destination).with_name(builder.EXACT_NAME)
            self.assertEqual(exact.read_bytes(), payload)
            # its public address is a page around it that reads the same in every charset
            page = (out / destination).read_bytes().decode('ascii')
            self.assertIn(f'<iframe id="game" src="{builder.EXACT_NAME}"', page)
            for part in ('id="arcade-home"', 'arcade-kids', 'id="asg"', 'id="arcade-offline"'):
                self.assertIn(part, page)
            self.assertEqual(json.loads(exact.with_name('offline-files.json').read_text(encoding='utf-8'))['files'], [builder.EXACT_NAME])
        headers = (out / '_headers').read_text(encoding='utf-8')
        for path in ('/experiments/rain-dragon-express/exact', '/experiments/rain-dragon-express/exact.html'):
            self.assertRegex(headers, re.escape(path) + r'\r?\n  Cache-Control: public, no-transform')
        for path in ('/experiments/aurora-slipway/exact', '/experiments/aurora-slipway/exact.html'):
            self.assertRegex(headers, re.escape(path) + r'\r?\n  Cache-Control: public, no-transform\r?\n  Content-Type: text/html; charset=iso-8859-15')
    def test_games_with_their_own_home_link_get_the_tab_too(self):
        game = self.root / 'homey'
        game.mkdir()
        (game / 'homey.html').write_text('<!doctype html><html><body><a data-arcade-home href="../index.html">Arcade Shelf</a></body></html>', encoding='utf-8')
        out = builder.build(self.root)
        # the tab hides itself while that link can be tapped, so there is a way back on every screen of the game
        self.assertEqual((out / 'homey/homey.html').read_text(encoding='utf-8').count('id="arcade-home"'), 1)
    def test_discovery_metadata_assets_and_rebuild(self):
        fixture_count = len(builder.CURATED) + len(builder.PROMOTED_EXPERIMENTS)
        active_count = fixture_count + 1
        game = self.root / 'future fields'
        (game / 'nested').mkdir(parents=True)
        (game / 'launch.html').write_text('<title>Fallback title</title><script src="nested/game.js"></script><img src="nested/art.png">', encoding='utf-8')
        (game / 'nested/game.js').write_text('window.gameReady = true;', encoding='utf-8')
        (game / 'nested/art.png').write_bytes(b'PNG fixture')
        (game / 'game.json').write_text(json.dumps({'entry':'launch.html', 'title':'Clouds <&> "Sky"', 'description':'Build & play', 'category':'Puzzle', 'controls':'Click <play>', 'requirements':'Modern browser'}), encoding='utf-8')
        (game / 'snapshots').mkdir()
        (game / 'snapshots/old.js').write_text('old')
        excluded = self.root / 'tools'
        excluded.mkdir()
        (excluded / 'tools.html').write_text('<title>Not a game</title>')
        experiment = self.root / 'experiments'
        experiment.mkdir(exist_ok=True)
        (experiment / 'experiments.html').write_text('<title>Not an arcade game</title>')
        out = builder.build(self.root)
        lobby = (out / 'index.html').read_text(encoding='utf-8')
        self.assertIn('Clouds &lt;&amp;&gt; &quot;Sky&quot;', lobby)
        self.assertIn('future%20fields/launch.html', lobby)
        self.assertIn('data-filter="puzzle"', lobby)
        self.assertIn(f'SHOWING ALL {active_count} GAMES', lobby)
        self.assertIn(f'THE ARCADE SHELF · {active_count} PLAYABLE WORLDS', lobby)
        self.assertIn('<title>The Arcade Shelf</title>', lobby)
        self.assertIn('href="privacy.html"', lobby)
        self.assertTrue((out / 'privacy.html').exists())
        # a real 404 page, or Cloudflare Pages answers every unknown path with the lobby and crawlers find endless copies
        missing = (out / '404.html').read_text(encoding='utf-8')
        self.assertIn('<meta name="robots" content="noindex">', missing)
        self.assertNotIn('rel="canonical"', missing)
        self.assertEqual(re.findall(r'href="(?![a-z]+:|/)', missing), [])
        if (out / 'sw.js').exists(): self.assertNotIn('404.html', (out / 'sw.js').read_text(encoding='utf-8'))
        self.assertIn('aria-label="The Arcade Shelf home"', lobby)
        self.assertIn('https://thearcadeshelf.com/', lobby)
        self.assertIn(f'content="Explore {active_count} free browser games at The Arcade Shelf."', lobby)
        self.assertIn('Littoral — Astra 6.2', lobby)
        self.assertIn('Beach to Cave — Fable 5.2', lobby)
        self.assertIn('data-filter="experiments"', lobby)
        self.assertIn(f'{active_count:02} · PUZZLE', lobby)
        self.assertIn('data-id="experiment:art-demo" data-category="experiments"', lobby)
        self.assertIn('href="experiments/art-demo/art-demo.html"', lobby)
        self.assertIn('href="guides/art-demo.html"', lobby)
        self.assertIn('data-id="experiment:astra-6-3-test" data-category="experiments"', lobby)
        self.assertIn('<h3>Astra 6.3 Test</h3>', lobby)
        self.assertEqual(lobby.count('href="experiments/astra-6-3-test/astra-6-3-test.html"'), 1)
        self.assertIn('href="guides/astra-6-3-test.html"', lobby)
        self.assertTrue((out / 'experiments/astra-6-3-test/astra-6-3-test.html').is_file())
        self.assertLess(lobby.index('Beach to Cave — Fable 5.2'), lobby.index('Clouds &lt;&amp;&gt; &quot;Sky&quot;'))
        self.assertNotIn('Not an arcade game', lobby)
        self.assertTrue((out / 'future fields/nested/game.js').exists())
        self.assertTrue((out / 'future fields/nested/art.png').exists())
        self.assertFalse((out / 'future fields/snapshots/old.js').exists())
        self.assertFalse((out / 'tools/tools.html').exists())
        self.assertTrue((out / 'experiments/Astra-demo/Astra-demo.html').exists())
        self.assertTrue((out / 'experiments/demo/demo.html').exists())
        self.assertTrue((out / 'experiments/procedural-demo/procedural-demo.html').exists())
        self.assertFalse((out / 'experiments/humanoid-model-experiment').exists())
        self.assertFalse((out / 'experiments/Astra-demo/evidence').exists())
        self.assertFalse((out / 'experiments/procedural-demo/evidence').exists())
        self.assertFalse((out / 'experiments/opus').exists())
        self.assertFalse((out / 'assets/arcade/quick-hide.js').exists())
        for page in [out / 'index.html', out / 'future fields/launch.html'] + [out / name / (name + '.html') for name in builder.CURATED] + [out / destination for destination in builder.PROMOTED_EXPERIMENTS]:
            self.assertNotIn(b'arcade-quick-hide-injected', page.read_bytes())
        future_html = (out / 'future fields/launch.html').read_text(encoding='utf-8')
        self.assertIn('src="nested/game.js"', future_html)
        self.assertTrue((out / 'splat/index.html').exists())
        shutil.rmtree(game)
        builder.build(self.root)
        self.assertFalse((out / 'future fields').exists())
        self.assertIn(f'SHOWING ALL {fixture_count} GAMES', (out / 'index.html').read_text(encoding='utf-8'))

    def test_repository_castle_output_has_no_keytrain(self):
        out = builder.build(ROOT)
        castle = (out / 'castle-defense/castle-defense.html').read_text(encoding='utf-8').lower()
        self.assertNotIn('keytrain', castle)
        self.assertNotIn('workplacereader', castle)
    def test_gold_entry_and_new_curated_card(self):
        game = self.root / 'gold-rush'
        game.mkdir()
        (game / 'gold-rush.html').write_text('<title>Gold Rush</title>', encoding='utf-8')
        puzzle = self.root / 'kindred-crossing'
        puzzle.mkdir()
        (puzzle / 'kindred-crossing.html').write_text('<title>Kindred Crossing</title>', encoding='utf-8')
        index = self.root / 'index.html'
        source = index.read_text(encoding='utf-8')
        custom = '<article class="game-card" data-id="custom-id" data-category="action" data-search="gold"><a class="play-link" href="gold-rush/gold-rush.html">Custom Gold</a></article>'
        source = source.replace('</div><div id="empty-state"', custom + '</div><div id="empty-state"')
        index.write_text(source, encoding='utf-8')
        out = builder.build(self.root)
        self.assertTrue((out / 'gold-rush/gold-rush.html').exists())
        lobby = (out / 'index.html').read_text(encoding='utf-8')
        self.assertIn('Custom Gold', lobby)
        self.assertIn('data-id="custom-id"', lobby)
        self.assertIn('data-filter="puzzle"', lobby)
        self.assertIn('href="kindred-crossing/kindred-crossing.html"', lobby)
        self.assertEqual(lobby.count('href="gold-rush/gold-rush.html"'), 1)
        self.assertLess(lobby.index('Littoral — Astra 6.2'), lobby.index('Custom Gold'))
        self.assertLess(lobby.index('Beach to Cave — Fable 5.2'), lobby.index('Custom Gold'))

    def test_allowlisted_external_lobby_card_is_preserved_once(self):
        url = next(iter(builder.EXTERNAL_LOBBY_URLS))
        index = self.root / 'index.html'
        source = index.read_text(encoding='utf-8')
        article = f'<article class="game-card" data-id="external-test" data-category="action" data-search="external"><a class="play-link" href="{url}">External test</a></article>'
        index.write_text(source.replace('</div><div id="empty-state"', article + '</div><div id="empty-state"'), encoding='utf-8')
        out = builder.build(self.root)
        lobby = (out / 'index.html').read_text(encoding='utf-8')
        self.assertEqual(lobby.count(f'href="{url}"'), 1)
        index.write_text(source.replace('</div><div id="empty-state"', article + article + '</div><div id="empty-state"'), encoding='utf-8')
        with self.assertRaisesRegex(ValueError, 'Duplicate external lobby card'):
            builder.build(self.root)

    def test_title_fallback_and_invalid_entry(self):
        game = self.root / 'new-game'
        game.mkdir()
        (game / 'new-game.html').write_text('<title>A New Game</title>', encoding='utf-8')
        out = builder.build(self.root)
        lobby = (out / 'index.html').read_text(encoding='utf-8')
        self.assertIn('<h3>A New Game</h3>', lobby)
        self.assertIn('data-filter="arcade"', lobby)
        (game / 'game.json').write_text('{"entry":"../outside.html"}', encoding='utf-8')
        with self.assertRaises(ValueError): builder.build(self.root)
        (game / 'game.json').write_text(json.dumps({'entry': r'..\outside.html'}), encoding='utf-8')
        with self.assertRaises(ValueError): builder.build(self.root)

    def test_salt_aquarium_source_dirs_are_not_packaged(self):
        game = self.root / 'saltaquarium'
        (game / 'parts').mkdir(parents=True)
        (game / 'test').mkdir()
        (game / 'saltaquarium.html').write_text('<!doctype html><title>Reef Aquarium</title>', encoding='utf-8')
        (game / 'game.json').write_text(json.dumps({'title': 'Reef Aquarium', 'category': 'Creative'}), encoding='utf-8')
        (game / 'parts' / 'author.js').write_text('throw new Error()', encoding='utf-8')
        (game / 'test' / 'shot.js').write_text('throw new Error()', encoding='utf-8')
        out = builder.build(self.root)
        self.assertTrue((out / 'saltaquarium' / 'saltaquarium.html').exists())
        self.assertFalse((out / 'saltaquarium' / 'parts').exists())
        self.assertFalse((out / 'saltaquarium' / 'test').exists())

    def test_mytharium_authoring_dirs_are_not_packaged(self):
        game = self.root / 'mytharium'
        for name in ('parts', 'test', 'concepts', 'imagegen-jobs'):
            (game / name).mkdir(parents=True, exist_ok=True)
        (game / 'mytharium.html').write_text('<!doctype html><title>Mytharium</title>', encoding='utf-8')
        (game / 'game.json').write_text(json.dumps({'title': 'Mytharium', 'category': 'Creative'}), encoding='utf-8')
        (game / 'parts' / 'author.js').write_text('throw new Error()', encoding='utf-8')
        (game / 'test' / 'shot.js').write_text('throw new Error()', encoding='utf-8')
        (game / 'concepts' / 'target.png').write_bytes(b'not-a-runtime-image')
        (game / 'imagegen-jobs' / 'request.json').write_text('{}', encoding='utf-8')
        out = builder.build(self.root)
        self.assertTrue((out / 'mytharium' / 'mytharium.html').exists())
        for name in ('parts', 'test', 'concepts', 'imagegen-jobs'):
            self.assertFalse((out / 'mytharium' / name).exists())

    def test_felt_game_authoring_dirs_are_not_packaged(self):
        for game_name in ('mittenmountain', 'quilthill', 'alleyknights'):
            game = self.root / game_name
            (game / 'parts').mkdir(parents=True)
            (game / 'test').mkdir()
            (game / (game_name + '.html')).write_text('<!doctype html><title>Felt Game</title>', encoding='utf-8')
            (game / 'game.json').write_text(json.dumps({'title': 'Felt Game', 'category': 'Kids'}), encoding='utf-8')
            (game / 'parts' / 'author.js').write_text('throw new Error()', encoding='utf-8')
            (game / 'test' / 'shot.py').write_text('raise RuntimeError()', encoding='utf-8')
        out = builder.build(self.root)
        for game_name in ('mittenmountain', 'quilthill', 'alleyknights'):
            self.assertTrue((out / game_name / (game_name + '.html')).exists())
            self.assertFalse((out / game_name / 'parts').exists())
            self.assertFalse((out / game_name / 'test').exists())


    def test_guides_sitemap_and_card_links(self):
        out = builder.build(self.root)
        index = (out / 'index.html').read_text(encoding='utf-8')
        for name in ('about.html', 'contact.html', 'terms.html', 'privacy.html', 'guides.html', 'sitemap.xml', 'robots.txt'):
            self.assertTrue((out / name).is_file(), name)
        guides = sorted(p.stem for p in (out / 'guides').glob('*.html'))
        self.assertTrue(guides, 'curated games get guide pages')
        for slug in guides:
            self.assertIn(f'href="guides/{slug}.html"', index)
            page = (out / 'guides' / f'{slug}.html').read_text(encoding='utf-8')
            self.assertIn('<h2>How to play</h2>', page)
        sitemap = (out / 'sitemap.xml').read_text(encoding='utf-8')
        self.assertIn('<loc>https://thearcadeshelf.com/guides</loc>', sitemap)
        self.assertIn('Sitemap: https://thearcadeshelf.com/sitemap.xml', (out / 'robots.txt').read_text(encoding='utf-8'))

    def test_game_guards_and_unpublished_sources(self):
        spare = ['prism-swarm/index - Copy.html', 'prism-swarm/index_before_graphics.html',
                 'prism-swarm/voice_samples.wav', 'splat/demo.htm', 'splat/unlisted.html',
                 'assets/backup.html', 'redline/src/core.js', 'redline/redline-1k.js']
        for rel in spare + ['redline/redline.html']:
            path = self.root / rel
            path.parent.mkdir(exist_ok=True, parents=True)
            path.write_text('<title>Test</title>', encoding='utf-8')
        out = builder.build(self.root)
        for rel in spare:
            self.assertFalse((out / rel).exists(), rel)
            self.assertTrue((self.root / rel).exists(), rel)
        self.assertTrue((out / 'prism-swarm/index.html').exists())
        self.assertTrue((out / 'redline/redline.html').exists())
        worker = (out / '_worker.js').read_text(encoding='utf-8')
        self.assertIn('"/redline/redline"', worker)
        self.assertNotIn('/*GAME_PATHS*/', worker)
        headers = (out / '_headers').read_text(encoding='utf-8')
        for rule in ('! Access-Control-Allow-Origin', 'Cross-Origin-Resource-Policy: same-origin',
                     "frame-ancestors 'self'", 'X-Frame-Options: SAMEORIGIN'):
            self.assertIn(rule, headers)
        redirects = (out / '_redirects').read_text(encoding='utf-8')
        config = json.loads((out / '_routes.json').read_text(encoding='utf-8'))
        for old in builder.LEGACY_REDIRECT_PATHS:
            self.assertIn(old, redirects)
        self.assertEqual(config['exclude'], [])
        builder.write_game_guard(out, [Path(f'game{i}/launch.html') for i in range(110)])
        config = json.loads((out / '_routes.json').read_text(encoding='utf-8'))
        for old in builder.LEGACY_GAME_REDIRECT_PATHS:
            self.assertIn(old, config['exclude'])
        for old in set(builder.LEGACY_REDIRECT_PATHS) - set(builder.LEGACY_GAME_REDIRECT_PATHS):
            self.assertIn('/guides/*', config['exclude'])
            self.assertNotIn(old, config['exclude'])
        for i, rule in enumerate(config['exclude']):
            self.assertFalse(any(other.endswith('*') and rule.startswith(other[:-1])
                                 for j, other in enumerate(config['exclude']) if i != j), rule)
        self.assertLessEqual(len(config['include']) + len(config['exclude']), 100)
        self.assertIn('"/game109/launch"', (out / '_worker.js').read_text(encoding='utf-8'))

    def test_offline_service_worker(self):
        shutil.copyfile(ROOT / 'sw.js', self.root / 'sw.js')
        game = self.root / 'littles'
        game.mkdir()
        (game / 'littles.html').write_text('<!doctype html><html><head><title>Littles</title><link href="https://fonts.googleapis.com/css2?family=Nunito&amp;display=swap" rel="stylesheet"></head><body></body></html>', encoding='utf-8')
        (game / 'sprite.png').write_bytes(b'png')
        out = builder.build(self.root)
        sw = (out / 'sw.js').read_text(encoding='utf-8')
        version = json.loads(re.search(r'/\*OFFLINE-VERSION\*/(.*?)/\*END-OFFLINE-VERSION\*/', sw, re.S).group(1))
        self.assertRegex(version, r'^[0-9a-f]{12}$')
        # A worker never publishes a list of games, resources or discovered CDN URLs.
        for private in ('littles/littles.html', 'littles/sprite.png', 'Nunito', 'OFFLINE-MANIFEST'):
            self.assertNotIn(private, sw)
        self.assertNotIn('doSync', sw)
        self.assertNotIn('caches.delete', sw)
        page = (out / 'littles/littles.html').read_text(encoding='utf-8')
        self.assertEqual(page.count('id="arcade-offline"'), 1)
        self.assertIn("register('../sw.js')", page)
        self.assertIn('<link rel="manifest" href="../site.webmanifest">', page)
        self.assertIn('arcade-cache-visit', page)
        self.assertNotIn('arcade-offline-pack', page)
        self.assertNotIn('appinstalled', page)
        self.assertEqual((out / 'index.html').read_text(encoding='utf-8').count('rel="manifest"'), 1)
        self.assertIn("register('sw.js')", (out / 'index.html').read_text(encoding='utf-8'))
        for destination, payload in self.byte_exact_payloads.items():
            self.assertEqual((out / destination).with_name(builder.EXACT_NAME).read_bytes(), payload)
        # The opaque version changes after content changes, without exposing paths.
        (game / 'sprite.png').write_bytes(b'png2')
        again = builder.build(self.root)
        revised = (again / 'sw.js').read_text(encoding='utf-8')
        self.assertNotEqual(version, json.loads(re.search(r'/\*OFFLINE-VERSION\*/(.*?)/\*END-OFFLINE-VERSION\*/', revised, re.S).group(1)))
        self.assertNotIn('littles/sprite.png', revised)

    def test_kid_mode_offline_lists_and_guard(self):
        game = self.root / 'littles'
        game.mkdir()
        (game / 'littles.html').write_text('<!doctype html><html><head><meta charset="utf-8"><title>Littles</title><link href="https://fonts.googleapis.com/css2?family=Nunito&amp;display=swap" rel="stylesheet"></head><body></body></html>', encoding='utf-8')
        (game / 'art').mkdir()
        (game / 'art/sprite.png').write_bytes(b'png')
        out = builder.build(self.root)
        # Each game lists only its own files, for a parent's "save for offline" in kid mode.
        listing = json.loads((out / 'littles/offline-files.json').read_text(encoding='utf-8'))
        self.assertEqual(listing['files'], ['art/sprite.png'])
        self.assertEqual(listing['external'], ['https://fonts.googleapis.com/css2?family=Nunito&display=swap'])
        # Every page but the lobby checks the kid-mode allow list right after its charset.
        page = (out / 'littles/littles.html').read_text(encoding='utf-8')
        self.assertEqual(page.count('id="arcade-kids"'), 1)
        self.assertLess(page.index('<meta charset'), page.index('id="arcade-kids"'))
        self.assertIn("location.replace('../')", page)
        self.assertIn("'space-gunner/space-gunner':'starfighter/starfighter'", page)
        self.assertNotIn('id="arcade-kids"', (out / 'index.html').read_text(encoding='utf-8'))
        for destination, payload in self.byte_exact_payloads.items():
            self.assertEqual((out / destination).with_name(builder.EXACT_NAME).read_bytes(), payload)

if __name__ == '__main__': unittest.main()

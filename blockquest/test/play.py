"""Plays the real game in a headless browser with real taps, and checks the layout.

    pip install playwright && playwright install chromium
    python test/play.py                   all 50 levels on a big iPad, a sample on four more screens
    python test/play.py shots OUTDIR      also saves screenshots
    ONLY=phone LEVELS=1-10 python test/play.py

The game tells the test which taps answer the current step (BQ._play.plan), so the
test can play every kind of puzzle. Along the way it makes slips on purpose, asks for
hints, answers Explain It wrongly then rightly, and checks the layout after each step.
Then it builds and digs on the base, and loads a save from the first version.
"""
import asyncio, os, sys
from pathlib import Path
from playwright.async_api import async_playwright

URL = (Path(__file__).resolve().parent.parent / 'blockquest.html').as_uri()
OUT = sys.argv[2] if len(sys.argv) > 2 and sys.argv[1] == 'shots' else None
ONLY = os.environ.get('ONLY')
SCREENS = {'ipad-wide': (1180, 746), 'ipad-small-wide': (1024, 670), 'ipad-tall': (820, 1106), 'mini-tall': (744, 1050), 'phone': (390, 700)}
SAMPLE = [1, 5, 6, 9, 10, 13, 16, 18, 20, 23, 26, 30, 33, 34, 36, 38, 39, 42, 44, 45, 47, 48, 50]
problems = []

def levels_for(name):
    if os.environ.get('LEVELS'):
        a, _, b = os.environ['LEVELS'].partition('-')
        return list(range(int(a), int(b or a) + 1))
    return list(range(1, 51)) if name == 'ipad-wide' else SAMPLE

# Anything off the screen, smaller than a fingertip, or set in small type.
LAYOUT = """(ipad) => {
  const bad = [], W = innerWidth, H = innerHeight, top = document.querySelector('.sheet') || document.getElementById('app');
  const seen = n => { const s = getComputedStyle(n), r = n.getBoundingClientRect(); return s.visibility !== 'hidden' && r.width > 0 && r.height > 0; };
  for (const n of top.querySelectorAll('button')) {
    if (!seen(n) || n.closest('.map-roll')) continue;
    const r = n.getBoundingClientRect(), name = (n.getAttribute('aria-label') || n.textContent || n.className).slice(0, 30);
    if (n.matches('.pile-digit:disabled')) continue;
    const least = n.matches('.pile-digit, .burnt, .rookie-num') ? 26 : 43;        // digits on the slate get a taller tap area in CSS
    if (r.left < -1 || r.right > W + 1 || r.top < -1 || r.bottom > H + 1) bad.push('off screen: ' + name + ' ' + [r.left, r.top, r.right, r.bottom].map(Math.round));
    if (r.width < least || r.height < least) bad.push('small target: ' + name + ' ' + Math.round(r.width) + 'x' + Math.round(r.height));
  }
  const walk = document.createTreeWalker(top, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) { const p = walk.currentNode.parentElement; if (!walk.currentNode.textContent.trim() || !seen(p)) continue;
    const f = parseFloat(getComputedStyle(p).fontSize); if (f < 16) bad.push('small text ' + f + 'px: ' + p.textContent.slice(0, 30)); }
  for (const q of ['.board', '.bar']) { const n = top.querySelector(q); if (n && ipad && (n.scrollHeight > n.clientHeight + 2 || n.scrollWidth > n.clientWidth + 2)) bad.push(q + ' overflows ' + n.scrollWidth + 'x' + n.scrollHeight + ' in ' + n.clientWidth + 'x' + n.clientHeight); }
  if (document.documentElement.scrollWidth > W) bad.push('page scrolls sideways');
  return bad;
}"""

async def shot(pg, name):
    if OUT: os.makedirs(OUT, exist_ok=True); await pg.screenshot(path=f'{OUT}/{name}.png')

async def layout(pg, where):
    await pg.evaluate('new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))')
    for b in await pg.evaluate(LAYOUT, not where.startswith('phone')): problems.append(f'{where}: {b}')

async def run(pg, acts):
    for a in acts:
        if 'key' in a: await pg.locator(f'.key[data-key="{a["key"]}"]').tap()
        else: await pg.locator(a['tap']).nth(a['nth']).tap()

async def play(pg, level, where, look, shots):
    """One whole level, with slips, hints and Explain It along the way."""
    await pg.evaluate(f"BQ.seedOverride = {level * 77 + 3}; BQ.go('play', {{ quest: 'division', level: {level} }})")
    if look: await layout(pg, f'{where} L{level} intro')
    if shots: await shot(pg, f'{where}-L{level}-intro')
    await pg.locator('.sheet .btn-main').tap()
    n = 0
    for pile in range(3):
        kind = await pg.evaluate('BQ._play.problem.kind')
        if shots and pile == 0: await shot(pg, f'{where}-L{level}-start')
        for _ in range(90):
            plan = await pg.evaluate('BQ._play.plan(false)')
            if plan is None: break
            n += 1
            if n % 4 == 1:
                bad = await pg.evaluate('BQ._play.plan(true)')
                if bad:
                    await run(pg, bad)
                    cls = await pg.locator('.bubble').get_attribute('class') or ''
                    if 'think' not in cls and 'good' not in cls: problems.append(f'{where} L{level} {kind}: no feedback after a slip')
                    if look: await layout(pg, f'{where} L{level} {kind} after a slip')
                    if shots and n == 1: await shot(pg, f'{where}-L{level}-slip')
            if n % 5 == 2:
                for i in range(2 if n % 3 else 3):
                    if await pg.locator('.btn-hint').is_disabled(): break
                    await pg.locator('.btn-hint').tap()
                    if look: await layout(pg, f'{where} L{level} {kind} hint {i + 1}')
                if shots and level in (13, 16, 23, 39): await shot(pg, f'{where}-L{level}-hint')
                plan = await pg.evaluate('BQ._play.plan(false)')
                if plan is None: break
            plan = await pg.evaluate('BQ._play.plan(false)')
            if plan is None: break
            await run(pg, plan)
            if look: await layout(pg, f'{where} L{level} {kind} step {n}')
        await pg.locator('.sheet .sum').wait_for(timeout=5000)
        if look: await layout(pg, f'{where} L{level} solved')
        await pg.locator('.sheet .btn-main').tap()
        if await pg.locator('.sheet .reasons').count():
            if look: await layout(pg, f'{where} L{level} explain')
            options = await pg.evaluate(f"(() => BQ.quest('division').explain({level}, BQ._play.problem).options.map(o => [o.text, !!o.right]))()")
            for text, ok in sorted(options, key=lambda r: r[1]):
                await pg.locator('.btn-reason').filter(has_text=text).first.tap()
            if look: await layout(pg, f'{where} L{level} explained')
            if shots and level in (3, 44): await shot(pg, f'{where}-L{level}-explain')
            await pg.locator('.sheet .btn-main').tap()
    title = await pg.locator('.sheet h2').text_content()
    if not title.endswith('complete'): problems.append(f'{where} L{level}: did not finish')
    if look: await layout(pg, f'{where} L{level} chest')
    if shots and level in (1, 10, 40): await shot(pg, f'{where}-L{level}-chest')
    return n

async def base_tests(pg, name):
    await pg.evaluate("BQ.rewards.unlock('flowers'); BQ.save.addBlocks({ flowers: 5 }); BQ.go('base')"); await layout(pg, f'{name} base')
    data = 'BQ.save.data'
    have = await pg.evaluate(f'{data}.blocks.grass')
    for spot in ([4, 4, -1], [4, 4, 0], [4, 4, 1]):
        x, y = await pg.evaluate(f'BQ._base.spot({spot[0]}, {spot[1]}, {spot[2]})'); await pg.touchscreen.tap(x, y)
    if await pg.evaluate(f'JSON.stringify({data}.base)') != '[[4,4,0,"grass"],[4,4,1,"grass"],[4,4,2,"grass"]]': problems.append(f'{name}: stacking put blocks in the wrong place ' + await pg.evaluate(f'JSON.stringify({data}.base)'))
    if await pg.evaluate(f'{data}.blocks.grass') != have - 3: problems.append(f'{name}: block count is wrong after building')
    # a flower on top, then dig the block under it: both come back
    await pg.get_by_role('tab', name='Plains').tap()
    await pg.locator('.swatch[aria-label^="Flowers,"]').tap()
    flowers = await pg.evaluate(f'{data}.blocks.flowers')
    x, y = await pg.evaluate('BQ._base.spot(4, 4, 2)'); await pg.touchscreen.tap(x, y)
    if await pg.evaluate(f'{data}.blocks.flowers') != flowers - 1 or await pg.evaluate('BQ._base.size()') != 4: problems.append(f'{name}: could not place a flower on a block')
    await shot(pg, f'{name}-base-day')
    await pg.get_by_role('button', name='Dig').tap()
    x, y = await pg.evaluate('BQ._base.side(4, 4, 2)'); await pg.touchscreen.tap(x, y)
    if await pg.evaluate('BQ._base.size()') != 2 or await pg.evaluate(f'{data}.blocks.flowers') != flowers: problems.append(f'{name}: digging under a flower should return both ' + await pg.evaluate(f'JSON.stringify({data}.base)'))
    await pg.get_by_role('button', name='Undo').tap()
    if await pg.evaluate('BQ._base.size()') != 4: problems.append(f'{name}: undo did not bring both back')
    await pg.get_by_role('button', name='Night').tap()
    if 'night' not in (await pg.locator('#app').get_attribute('class')): problems.append(f'{name}: night did not switch on')
    await layout(pg, f'{name} base night')
    await shot(pg, f'{name}-base-night')
    await pg.get_by_role('button', name='Turn').tap(); await pg.reload(); await pg.wait_for_timeout(200)
    if await pg.evaluate(f'{data}.base.length') != 4: problems.append(f'{name}: base was lost on reload')

V1 = '''{"v":1,"blocks":{"dirt":30,"stone":12,"iron":5,"gold":2,"diamond":0},
  "base":[[0,0,0,"grass"],[1,0,0,"bricks"],[2,0,0,"lantern"]],
  "levels":{"division":{"1":{"done":2,"last":"2026-12-16"},"2":{"done":1,"last":"2026-12-16"},"3":{"done":1,"last":"2026-12-17"}}},
  "skills":{"division.divide":{"first":5,"right":1,"wrong":2,"hint1":1,"hint2":0,"hint3":0,"recent":"FFR"}},"muted":true,"seen":{}}'''

async def old_save(b):
    ctx = await b.new_context(viewport={'width': 1180, 'height': 746}, has_touch=True)
    pg = await ctx.new_page(); pg.on('pageerror', lambda e: problems.append(f'old save: script error {e}'))
    await pg.goto(URL); await pg.evaluate(f"localStorage.setItem('blockQuestMath.v1', JSON.stringify({V1}))"); await pg.reload(); await pg.wait_for_timeout(300)
    d = await pg.evaluate('BQ.save.data')
    want = {'v': 2, 'grass': 24 + 30, 'stone': 16 + 12, 'iron': 5, 'gold': 2}
    got = {'v': d['v'], 'grass': d['blocks'].get('grass'), 'stone': d['blocks'].get('stone'), 'iron': d['blocks'].get('iron'), 'gold': d['blocks'].get('gold')}
    if got != want: problems.append(f'old save: blocks {got} should be {want}')
    for k in ['garden', 'bricks', 'window', 'lantern', 'oaklog', 'hay', 'door']:
        if k not in d['owned']: problems.append(f'old save: {k} should be unlocked')
    done = sorted(int(k) for k in d['levels']['division'])
    if done != list(range(1, 9)): problems.append(f'old save: levels done {done} should be 1 to 8')
    if not d['muted'] or d['skills']['division.divide']['first'] != 5 or len(d['base']) != 3: problems.append('old save: lost settings, skills or base')
    if (await pg.locator('.lv.chosen b').text_content()) != '9': problems.append('old save: the map should open on level 9')
    await shot(pg, 'old-save-map')
    await pg.evaluate("BQ.go('base')"); await pg.wait_for_timeout(200)
    if await pg.evaluate('BQ._base.size()') != 3: problems.append('old save: base did not draw')
    await shot(pg, 'old-save-base')
    await pg.reload(); await pg.wait_for_timeout(200)
    if await pg.evaluate('JSON.stringify(BQ.save.data.owned)') != await pg.evaluate("localStorage.getItem('blockQuestMath.v1') && JSON.stringify(JSON.parse(localStorage.getItem('blockQuestMath.v1')).owned)"): problems.append('old save: converted save was not stored')
    await ctx.close()

async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch()
        for name, (w, h) in SCREENS.items():
            if ONLY and name not in ONLY.split(','): continue
            ctx = await b.new_context(viewport={'width': w, 'height': h}, has_touch=True, is_mobile=True, device_scale_factor=1, reduced_motion='reduce')
            pg = await ctx.new_page()
            pg.set_default_timeout(6000)
            pg.on('pageerror', lambda e, name=name: problems.append(f'{name}: script error {e}'))
            pg.on('console', lambda m, name=name: problems.append(f'{name}: console {m.text}') if m.type == 'error' else None)
            pg.on('request', lambda r, name=name: problems.append(f'{name}: network request {r.url}') if not r.url.startswith(('file:', 'data:', 'blob:')) else None)
            await pg.goto(URL); await pg.wait_for_timeout(400)
            await layout(pg, f'{name} map'); await shot(pg, f'{name}-map')
            if await pg.locator('.lv.locked').count() != 9: problems.append(f'{name}: the Plains card should show 9 locked levels')
            levels, steps = levels_for(name), 0
            if levels != list(range(1, levels[-1] + 1)):       # a sample: open every level first
                await pg.evaluate("for (let n = 1; n <= 50; n++) BQ.save.data.levels.division = Object.assign(BQ.save.data.levels.division || {}, { [n]: { done: 0 } })")
                await pg.evaluate("BQ.isOpen = () => true")
            for level in levels:
                try: steps += await play(pg, level, name, True, OUT and name in ('ipad-wide', 'ipad-tall', 'phone'))
                except Exception as e: problems.append(f'{name} L{level}: {str(e)[:400]}'); await shot(pg, f'{name}-L{level}-stuck')
            await pg.evaluate("BQ.go('map')"); await pg.wait_for_timeout(200)
            await layout(pg, f'{name} map after'); await shot(pg, f'{name}-map-after')
            if levels == list(range(1, 51)):
                if await pg.evaluate("Object.keys(BQ.save.data.owned).length") != 53: problems.append(f'{name}: all 53 blocks should be unlocked after 50 levels')
                await pg.locator('.biome-sign').nth(4).tap(); await shot(pg, f'{name}-map-lava')
            before = await pg.evaluate('JSON.stringify(BQ.save.data)')
            await pg.reload(); await pg.wait_for_timeout(300)
            if before != await pg.evaluate('JSON.stringify(BQ.save.data)'): problems.append(f'{name}: progress was lost on reload')
            if name != 'phone' or not ONLY: await base_tests(pg, name)
            print(f'{name} {w}x{h}: {len(levels)} levels, {steps} steps', flush=True)
            await ctx.close()
        if not ONLY or 'old' in ONLY: await old_save(b)
        # a brand-new player sees locked blocks
        ctx = await b.new_context(viewport={'width': 1180, 'height': 746}, has_touch=True); pg = await ctx.new_page()
        await pg.goto(URL); await pg.evaluate("BQ.go('base')"); await pg.get_by_role('tab', name='Lava').tap()
        if await pg.locator('.swatch:not(.locked)').count() != 0: problems.append('new player: lava blocks should be locked')
        await shot(pg, 'new-player-base-lava'); await ctx.close()
        await b.close()
    seen = list(dict.fromkeys(problems))
    print('\n'.join(seen[:80]) if seen else 'No problems found.')
    print(len(seen), 'problems'); sys.exit(1 if seen else 0)
asyncio.run(main())

"""Plays the real game in a headless browser with real taps, and checks the layout.

    pip install playwright && playwright install chromium
    python test/play.py                  every level on an iPad, then layout checks on 5 screens
    python test/play.py shots OUTDIR     also saves screenshots
"""
import asyncio, os, sys
from pathlib import Path
from playwright.async_api import async_playwright

URL = (Path(__file__).resolve().parent.parent / 'blockquest.html').as_uri()
OUT = sys.argv[2] if len(sys.argv) > 2 and sys.argv[1] == 'shots' else None
ONLY = os.environ.get('ONLY')           # for example ONLY=phone
SCREENS = {'ipad-wide': (1180, 746), 'ipad-small-wide': (1024, 670), 'ipad-tall': (820, 1106), 'mini-tall': (744, 1050), 'phone': (390, 700)}
problems = []

# Anything off the screen, smaller than a fingertip, or set in small type.
LAYOUT = """() => {
  const bad = [], W = innerWidth, H = innerHeight, top = document.querySelector('.sheet') || document.getElementById('app');
  const seen = n => { const s = getComputedStyle(n), r = n.getBoundingClientRect(); return s.visibility !== 'hidden' && r.width > 0 && r.height > 0; };
  for (const n of top.querySelectorAll('button')) {
    if (!seen(n)) continue;
    const r = n.getBoundingClientRect(), name = (n.getAttribute('aria-label') || n.textContent || n.className).slice(0, 30);
    const tile = n.matches('.pile-digit:disabled');
    if (!n.closest('.map-roll') && (r.left < -1 || r.right > W + 1 || r.top < -1 || r.bottom > H + 1)) bad.push('off screen: ' + name + ' ' + [r.left, r.top, r.right, r.bottom].map(Math.round));
    const least = n.matches('.pile-digit') ? 26 : 43;                     // these get a taller tap area in CSS
    if (!tile && (r.width < least || r.height < least)) bad.push('small target: ' + name + ' ' + Math.round(r.width) + 'x' + Math.round(r.height));
  }
  const walk = document.createTreeWalker(top, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) { const p = walk.currentNode.parentElement; if (!walk.currentNode.textContent.trim() || !seen(p)) continue;
    const f = parseFloat(getComputedStyle(p).fontSize); if (f < 16) bad.push('small text ' + f + 'px: ' + p.textContent.slice(0, 30)); }
  for (const q of ['.card-body', '.board', '.bar']) { const n = top.querySelector(q); if (n && W > 560 && (n.scrollHeight > n.clientHeight + 2 || n.scrollWidth > n.clientWidth + 2)) bad.push(q + ' overflows ' + n.scrollWidth + 'x' + n.scrollHeight + ' in ' + n.clientWidth + 'x' + n.clientHeight); }
  if (document.documentElement.scrollWidth > W) bad.push('page scrolls sideways');
  return bad;
}"""

async def shot(pg, name):
    if OUT: os.makedirs(OUT, exist_ok=True); await pg.screenshot(path=f'{OUT}/{name}.png')

async def layout(pg, where):
    await pg.evaluate('new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))')
    for b in await pg.evaluate(LAYOUT): problems.append(f'{where}: {b}')

async def key(pg, k): await pg.locator(f'.key[data-key="{k}"]').tap()
async def number(pg, n):
    for ch in str(n): await key(pg, ch)
    await key(pg, 'check')

STEP = """() => { const q = BQ._play.quest, a = q && q.hints() ? q.answerNow() : null; if (a === null) return null;
  if (typeof a === 'number') return { type: 'number', want: a, kind: BQ._play.problem.kind };
  if (a.type === 'burnt') return { type: 'burnt', cells: a.cells };
  const x = a.round; return { type: a.type, want: { divide: x.q, multiply: x.m, subtract: x.r }[a.type], col: x.col, k: a.k, p: x.p }; }"""

async def play(pg, level, where, slips, look):
    """One whole level. With slips on, it also gets things wrong and uses hints."""
    await pg.evaluate(f"BQ.seedOverride = {level * 77 + 3}; BQ.go('play', {{ quest: 'division', level: {level} }})")
    if look: await layout(pg, f'{where} L{level} start')
    await pg.locator('.sheet .btn-main').tap()
    n = 0
    for pile in range(3):
        for _ in range(60):
            s = await pg.evaluate(STEP)
            if s is None: break
            n += 1
            if slips and n % 4 == 1 and s['type'] in ('divide', 'multiply', 'subtract'):
                wrong = (s['want'] + 1) % 10 if s['type'] == 'divide' else max(0, s['want'] - 1) if s['want'] else 1
                await number(pg, wrong)
                if 'think' not in (await pg.locator('.bubble').get_attribute('class')): problems.append(f'{where} L{level}: no feedback for a slip on {s}')
            if slips and n % 5 == 2 and s['type'] != 'burnt':
                for i in range(2):
                    await pg.locator('.btn-hint').tap()
                    if look: await layout(pg, f'{where} L{level} hint {i + 1} on {s["type"]}')
            if slips and n % 5 == 2 and s['type'] in ('multiply', 'bring', 'start', 'divide') and n % 2:
                await pg.locator('.btn-hint').tap()
                if look: await layout(pg, f'{where} L{level} shown step {s["type"]}')
                if s['type'] != 'divide': continue
            if look: await layout(pg, f'{where} L{level} pile {pile + 1} {s["type"]}')
            if s['type'] == 'burnt':
                for i, (cell, v) in enumerate(s['cells']):
                    if slips and i == 0:
                        await pg.locator('.btn-hint').tap(); await pg.locator('.btn-hint').tap()
                        if look: await layout(pg, f'{where} L{level} burnt hint')
                    await pg.locator('.burnt').nth(i).tap(); await key(pg, v)
                await key(pg, 'check')
            elif s['type'] == 'bring': await pg.locator('.pile-digit').nth(s['col'] + 1).tap()
            elif s['type'] == 'start': await pg.locator('.btn-choice').nth(s['col']).tap()
            elif s['type'] == 'number':
                if slips: await number(pg, s['want'] + (1 if s['want'] < 99 else -1))
                if look: await layout(pg, f'{where} L{level} tested a number')
                await number(pg, s['want'])
            else: await number(pg, s['want'])
        await pg.locator('.sheet .sum').wait_for(timeout=4000)
        if look: await layout(pg, f'{where} L{level} solved'); await shot(pg, f'{where}-L{level}-pile{pile + 1}-solved') if level == 3 else None
        await pg.locator('.sheet .btn-main').tap()
        if await pg.locator('.sheet .reasons').count():
            if look: await layout(pg, f'{where} L{level} explain')
            right = await pg.evaluate("(() => { const p = BQ._play.problem, e = BQ.quest('division').explain(%d, p, BQ.rng(1)); return e.options.map(o => [o.text, !!o.right]); })()" % level)
            for text, ok in sorted(right, key=lambda r: r[1]):
                await pg.locator('.btn-reason').filter(has_text=text).first.tap()
            if look: await layout(pg, f'{where} L{level} explained')
            if level in (2, 10): await shot(pg, f'{where}-L{level}-explain')
            await pg.locator('.sheet .btn-main').tap()
    if not (await pg.locator('.sheet h2').text_content()).endswith('complete'): problems.append(f'{where} L{level}: did not finish')
    if look: await layout(pg, f'{where} L{level} end')
    if level == 1: await shot(pg, f'{where}-L1-end')
    return n

async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch()
        for name, (w, h) in SCREENS.items():
            if ONLY and name not in ONLY: continue
            ctx = await b.new_context(viewport={'width': w, 'height': h}, has_touch=True, is_mobile=True, device_scale_factor=1, reduced_motion='reduce')
            pg = await ctx.new_page()
            pg.set_default_timeout(6000)
            pg.on('pageerror', lambda e: problems.append(f'{name}: script error {e}'))
            pg.on('console', lambda m: problems.append(f'{name}: console {m.text}') if m.type == 'error' else None)
            pg.on('request', lambda r: problems.append(f'{name}: network request {r.url}') if not r.url.startswith(('file:', 'data:', 'blob:')) else None)
            await pg.goto(URL); await pg.wait_for_timeout(400)
            await layout(pg, f'{name} map'); await shot(pg, f'{name}-map')
            if await pg.locator('.stop.locked').count() != 9: problems.append(f'{name}: levels should start locked')
            steps = 0
            for level in range(1, 11):
                try: steps += await play(pg, level, name, True, True)
                except Exception as e: problems.append(f'{name} L{level}: {str(e)[:300]}'); await shot(pg, f'{name}-L{level}-stuck')
            await pg.evaluate("BQ.go('map')")
            if await pg.locator('.stop.done').count() != 10: problems.append(f'{name}: not every level was marked done')
            before = await pg.evaluate('JSON.stringify(BQ.save.data)')
            await pg.reload(); await pg.wait_for_timeout(300)
            if before != await pg.evaluate('JSON.stringify(BQ.save.data)'): problems.append(f'{name}: progress was lost on reload')
            await shot(pg, f'{name}-map-done')

            # Base: stack, dig, undo, turn, reload.
            await pg.evaluate("BQ.go('base')"); await layout(pg, f'{name} base')
            have = await pg.evaluate('BQ.save.data.blocks.dirt')
            for spot in ([4, 4, -1], [4, 4, 0], [4, 4, 1]):
                x, y = await pg.evaluate(f'BQ._base.spot({spot})'.replace('[', '...[')); await pg.touchscreen.tap(x, y)
            if await pg.evaluate('JSON.stringify(BQ.save.data.base)') != '[[4,4,0,"grass"],[4,4,1,"grass"],[4,4,2,"grass"]]': problems.append(f'{name}: stacking put blocks in the wrong place ' + await pg.evaluate('JSON.stringify(BQ.save.data.base)'))
            if await pg.evaluate('BQ.save.data.blocks.dirt') != have - 3: problems.append(f'{name}: block count is wrong after building')
            await pg.get_by_role('button', name='Dig').tap()
            x, y = await pg.evaluate('BQ._base.spot(4, 4, 2)'); await pg.touchscreen.tap(x, y)
            if await pg.evaluate('BQ._base.size()') != 2: problems.append(f'{name}: dig did not work')
            await pg.get_by_role('button', name='Undo').tap()
            if await pg.evaluate('BQ._base.size()') != 3: problems.append(f'{name}: undo did not work')
            await pg.get_by_role('button', name='Turn').tap(); await pg.reload(); await pg.wait_for_timeout(200)
            if await pg.evaluate('BQ.save.data.base.length') != 3: problems.append(f'{name}: base was lost on reload')
            print(f'{name} {w}x{h}: 10 levels, {steps} steps')
            await ctx.close()
        await b.close()
    seen = list(dict.fromkeys(problems))
    print('\n'.join(seen[:60]) if seen else 'No problems found.')
    print(len(seen), 'problems'); sys.exit(1 if seen else 0)
asyncio.run(main())

"""Plays the new-species loop with real clicks: fork, progress, reveal, feeding spot, disaster, race. Usage: python test/play.py desktop|phone|land [quality]"""
import os, sys, json, pathlib
from playwright.sync_api import sync_playwright
here = pathlib.Path(__file__).resolve().parent; out = here / 'out'; out.mkdir(exist_ok=True)
url = (here.parent / 'lineage.html').as_uri(); mode = sys.argv[1] if len(sys.argv) > 1 else 'desktop'; q = sys.argv[2] if len(sys.argv) > 2 else ('medium' if mode != 'desktop' else 'high')
vp = {'desktop': (1440, 810), 'phone': (390, 844), 'land': (844, 390)}[mode]
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), headless=True, args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'])
    ctx = b.new_context(viewport={'width': vp[0], 'height': vp[1]}, has_touch=mode != 'desktop', is_mobile=mode != 'desktop', device_scale_factor=1 if mode == 'desktop' else 1.5); pg = ctx.new_page(); logs = []
    pg.on('console', lambda m: logs.append(m.type + ': ' + m.text[:300]) if m.type == 'error' and 'ReadPixels' not in m.text else None); pg.on('pageerror', lambda e: logs.append('PAGEERROR: ' + str(e)[:300]))
    def shot(n): print(n, 'glError', pg.evaluate('LN.frame()')); pg.screenshot(path=str(out / ('play-%s-%s.png' % (mode, n))))
    tap = (lambda s: pg.click(s)) if mode == 'desktop' else (lambda s: pg.tap(s))
    pg.goto(url + '?test&q=' + q); pg.wait_for_function('window.LN', timeout=90000); shot('0menu')
    tap('#bBegin'); print(pg.evaluate('LN.play(2)')); shot('1start')
    r = pg.evaluate('LN.play(2)'); print(r); assert 'fork' in r['open'], 'no fork'; shot('2fork')
    tap('.fk'); r = pg.evaluate('LN.play(1)'); assert not r['open'], r; print('target', pg.evaluate("Object.values(LN.G.clades[0].sp).map(c=>c.specT>=0?LN.SP[c.specT].id:'-')"))
    for i in range(60):
        r = pg.evaluate('LN.play(5,2)')
        if i > 1 and r['spots'] and not pg.evaluate('window.__s'): pg.evaluate('window.__s=1'); shot('3spot'); tap('.spot'); print('sent to spot:', pg.evaluate("LN.G.sel&&LN.G.sel.cmd"))
        if 'fork' in r['open']: print('lost the race, choosing again at', r['mya']); tap('.fk'); continue
        if r['cine']: break
    print('reveal after', i * 5 * 2, 's at 1x', r); assert r['cine']; pg.evaluate('LN.G.cine.t=2.4;LN.play(.4)'); shot('4reveal')
    tap('#cine'); r = pg.evaluate('LN.play(1.5)'); print(r); shot('5next')
    if 'fork' in r['open']: tap('.fk')
    for i in range(30):
        r = pg.evaluate('LN.play(5,4)')
        if r['cine']: tap('#cine'); r = pg.evaluate('LN.play(1.5)')
        if 'fork' in r['open']: tap('.fk')
    st = pg.evaluate('Object.assign({},LN.PLAY.stats)'); print('stats', st)
    pg.evaluate("LN.jump(74.5);LN.G.speed=1"); r = pg.evaluate('LN.play(6)')
    for i in range(8):
        if r['cine']: tap('#cine')
        if 'fork' in r['open']: tap('.fk')
        r = pg.evaluate('LN.play(4)')
    print('disaster', r); shot('6disaster')
    if r['alert']: tap('#alert'); print('fled', pg.evaluate("LN.G.cr.filter(c=>c.flee).length"), pg.evaluate('LN.play(1)')['alert'])
    pg.evaluate("LN.play(80,1)"); 
    for i in range(6):
        r = pg.evaluate('LN.play(2)')
        if r['cine']: tap('#cine')
        if 'fork' in r['open']: tap('.fk')
    print('after', r, pg.evaluate("LN.G.log.slice(0,8).map(l=>l.txt)")); shot('7after')
    for l in logs[:10]: print(l)
    b.close()

"""Interface screenshots, desktop and phone. Usage: python test/ui.py [desktop|phone|land|all] [sim seconds]"""
import os, sys, json, pathlib
from playwright.sync_api import sync_playwright
here = pathlib.Path(__file__).resolve().parent
out = here / 'out'; out.mkdir(exist_ok=True)
url = (here.parent / 'lineage.html').as_uri()
which = sys.argv[1] if len(sys.argv) > 1 else 'all'
simsec = float(sys.argv[2]) if len(sys.argv) > 2 else 120
MODES = {'desktop': dict(viewport={'width': 1280, 'height': 720}),
         'phone': dict(viewport={'width': 390, 'height': 844}, device_scale_factor=2, has_touch=True, is_mobile=True),
         'land': dict(viewport={'width': 844, 'height': 390}, device_scale_factor=2, has_touch=True, is_mobile=True)}
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), headless=True,
        args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'])
    for name, opt in MODES.items():
        if which not in ('all', name): continue
        ctx = b.new_context(**opt); pg = ctx.new_page(); logs = []
        pg.on('console', lambda m: logs.append(m.type + ': ' + m.text) if m.type == 'error' and 'ReadPixels' not in m.text else None)
        pg.on('pageerror', lambda e: logs.append('PAGEERROR: ' + str(e)))
        pg.goto(url + '?test&q=' + os.environ.get('Q', 'medium')); pg.wait_for_function('window.LN', timeout=90000)
        def shot(n):
            e = pg.evaluate('LN.frame()'); pg.screenshot(path=str(out / (name + '-' + n + '.png'))); print(name, n, 'glError', e)
        shot('menu')
        pg.click('#bBegin'); pg.evaluate('LN.sim(%f,8)' % (simsec / 8)); pg.evaluate('LN.G.speed=1'); pg.evaluate('LN.select(0)'); pg.evaluate('LN.sim(.5)')
        st = pg.evaluate('LN.state()'); print(name, 'state', json.dumps(st)[:200])
        shot('play')
        if name == 'desktop':
            pg.evaluate("LN.show('tree')"); shot('tree'); pg.evaluate("LN.close('tree')")
            pg.evaluate("LN.show('game')"); shot('game'); pg.evaluate("LN.close('game')")
        else:
            for t in ('species', 'clades', 'notes'):
                pg.evaluate("LN.show('%s')" % t); shot(t)
            pg.evaluate("LN.show('tree')"); shot('tree'); pg.evaluate("LN.close('tree')")
            pg.evaluate("LN.close('notes')"); shot('collapsed')
        for l in logs: print(name, l)
        ctx.close()
    b.close()

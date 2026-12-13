"""Headless checks for Yeti, Set, Roll!  Usage: python test/shot.py [basic|run|levels|mobile] [level]
Needs Python Playwright and a Chrome/Edge binary (set CHROME to its path). Screenshots go to test/out/."""
import os, sys, json, pathlib
from playwright.sync_api import sync_playwright
here = pathlib.Path(__file__).resolve().parent
out = here / 'out'; out.mkdir(exist_ok=True)
url = (here.parent / 'yetiroll.html').as_uri()
mode = sys.argv[1] if len(sys.argv) > 1 else 'basic'
lvl = int(sys.argv[2]) if len(sys.argv) > 2 else 0
q = os.environ.get('Q', 'medium')
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), headless=True,
        args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'])
    mobile = mode == 'mobile'
    ctx = b.new_context(viewport={'width': 390, 'height': 780} if mobile else {'width': 1280, 'height': 720}, has_touch=mobile, is_mobile=mobile, device_scale_factor=2 if mobile else 1)
    pg = ctx.new_page(); logs = []
    pg.on('console', lambda m: logs.append(m.type + ': ' + m.text)); pg.on('pageerror', lambda e: logs.append('PAGEERROR: ' + str(e)))
    pg.goto(url + '?test&q=' + q); pg.wait_for_function('window.YR')
    def shot(name):
        err = pg.evaluate('YR.frame()'); pg.screenshot(path=str(out / (name + '.png'))); print(name, 'glError', err, json.dumps(pg.evaluate('YR.state()')))
    if mode in ('basic', 'mobile'):
        pg.evaluate('YR.sim(1)'); shot(mode + '-menu')
        pg.evaluate('YR.start(%d)' % lvl); pg.evaluate('YR.sim(.5)'); shot(mode + '-aim')
        pg.evaluate('YR.bot(true)')
        for i, t in enumerate([2.5, 6, 8, 10]):
            pg.evaluate('YR.sim(%f)' % t); shot('%s-roll%d' % (mode, i))
    elif mode == 'run':
        pg.evaluate('YR.start(%d)' % lvl); pg.evaluate('YR.bot(true)'); n = 0
        while pg.evaluate('YR.G.state') != 'end' or pg.evaluate('YR.G.endDelay') > 0:
            pg.evaluate('YR.sim(4)'); shot('run%d-%02d' % (lvl, n)); n += 1
            if n > 30: break
        pg.evaluate('YR.sim(1.5)'); shot('run%d-end' % lvl)
    elif mode == 'levels':  # balance table: bot result per level, no screenshots
        for i in range(5):
            pg.evaluate('YR.start(%d)' % i); pg.evaluate('YR.bot(true)'); s = None
            for _ in range(40):
                s = pg.evaluate('YR.sim(4)')
                if s['state'] == 'end': break
            print(i, json.dumps(s))
    for l in logs: print(l)
    b.close()

"""Catastrophe and end-screen shots. Usage: python test/events.py"""
import os, sys, json, pathlib
from playwright.sync_api import sync_playwright
here = pathlib.Path(__file__).resolve().parent
out = here / 'out'; out.mkdir(exist_ok=True)
url = (here.parent / 'lineage.html').as_uri()
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), headless=True,
        args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'])
    ctx = b.new_context(viewport={'width': 1280, 'height': 720}); pg = ctx.new_page(); logs = []
    pg.on('console', lambda m: logs.append(m.type + ': ' + m.text) if m.type == 'error' else None); pg.on('pageerror', lambda e: logs.append('PAGEERROR: ' + str(e)))
    pg.goto(url + '?test&q=medium'); pg.wait_for_function('window.LN', timeout=90000)
    def shot(n):
        e = pg.evaluate('LN.frame()'); pg.screenshot(path=str(out / (n + '.png'))); print(n, e, json.dumps(pg.evaluate('LN.state()'))[:160])
    pg.evaluate('LN.start({scen:1,rivals:2})'); pg.evaluate('LN.G.speed=1'); pg.evaluate('LN.CAM.dist=130;LN.CAM.pitch=.9')
    pg.evaluate('LN.jump(66.5)'); pg.evaluate('LN.sim(2.2)')
    for n, s in (('ev-imp0', 0.3), ('ev-imp1', 1.5), ('ev-imp2', 4), ('ev-imp3', 8)):
        pg.evaluate('LN.sim(%f)' % s)
        pg.evaluate('(()=>{const i=LN.G.impact;if(i){LN.CAM.tx=i.x;LN.CAM.tz=i.z;LN.CAM.dist=90}})()'); shot(n)
    pg.evaluate('LN.win()'); pg.evaluate('LN.frame()'); shot('ev-end')
    for l in logs: print(l)
    b.close()

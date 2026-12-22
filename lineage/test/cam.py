"""Close-up and parade shots. Usage: python test/cam.py parade id1,id2,... [dist] [pitch] | close"""
import os, sys, json, pathlib
from playwright.sync_api import sync_playwright
here = pathlib.Path(__file__).resolve().parent
out = here / 'out'; out.mkdir(exist_ok=True)
url = (here.parent / 'lineage.html').as_uri()
mode = sys.argv[1]
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), headless=True,
        args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'])
    ctx = b.new_context(viewport={'width': 1280, 'height': 720}); pg = ctx.new_page(); logs = []
    pg.on('console', lambda m: logs.append(m.type + ': ' + m.text) if m.type in ('error',) else None); pg.on('pageerror', lambda e: logs.append('PAGEERROR: ' + str(e)))
    pg.goto(url + '?test&q=' + os.environ.get('Q', 'medium')); pg.wait_for_function('window.LN', timeout=90000)
    pg.evaluate('LN.start({scen:0,rivals:0})')
    if mode == 'parade':
        ids = sys.argv[2]; dist = float(sys.argv[3]) if len(sys.argv) > 3 else 40; pitch = float(sys.argv[4]) if len(sys.argv) > 4 else .5
        pg.evaluate('LN.flat()'); n = pg.evaluate('LN.parade(%s)' % json.dumps(ids.split(','))); pg.evaluate("document.getElementById('hud').style.display='none'")
        pg.evaluate('LN.G.speed=0;Object.assign(LN.CAM,{dist:%f,pitch:%f,yaw:0})' % (dist, pitch))
        name = sys.argv[5] if len(sys.argv) > 5 else 'parade'
        print(pg.evaluate('LN.frame()')); pg.screenshot(path=str(out / (name + '.png')))
    for l in logs: print(l)
    b.close()

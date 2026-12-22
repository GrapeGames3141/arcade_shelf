"""The background mesh builder, and what happens when a page does not allow one. Usage: python test/worker.py"""
import os, time, pathlib
from playwright.sync_api import sync_playwright
here = pathlib.Path(__file__).resolve().parent
url = (here.parent / 'lineage.html').as_uri()
BREAK = {'works': '', 'throws': "window.Worker=function(){throw new Error('blocked')}", 'errors': "window.Worker=function(){const w={postMessage(){},terminate(){}};setTimeout(()=>w.onerror&&w.onerror({}),300);return w}", 'silent': "window.Worker=function(){return{postMessage(){},terminate(){}}}"}
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), headless=True, args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'])
    for name, js in BREAK.items():
        ctx = b.new_context(viewport={'width': 640, 'height': 360}); pg = ctx.new_page(); logs = []
        pg.on('pageerror', lambda e: logs.append(str(e)[:200]))
        if js: ctx.add_init_script(js)
        pg.goto(url + '?test&worker&q=low'); pg.wait_for_function('window.LN', timeout=90000); pg.evaluate("LN.start({scen:2,rivals:2,seed:3})"); t = time.time(); ok = False; s = []
        while time.time() - t < 40 and not ok:
            pg.evaluate('LN.frame()'); time.sleep(.4); s = pg.evaluate('LN.skinInfo()'); ok = len(s) > 0 and all(all(l) for _, l, _ in s)
        print('%-7s all levels built: %s after %.0f s, %d species' % (name, ok, time.time() - t, len(s)), logs, '' if ok else s); assert ok
        ctx.close()
    b.close()

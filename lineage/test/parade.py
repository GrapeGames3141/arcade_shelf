"""Creature close-ups on a bare stage. Usage: python test/parade.py name dist pitch yaw ids... (env Q=quality, T=seconds of animation, MOVE=1 walks them)"""
import os, sys, json, pathlib
from playwright.sync_api import sync_playwright
here = pathlib.Path(__file__).resolve().parent
out = here / 'out'; out.mkdir(exist_ok=True)
url = (here.parent / 'lineage.html').as_uri()
name, dist, pitch, yaw, ids = sys.argv[1], float(sys.argv[2]), float(sys.argv[3]), float(sys.argv[4]), sys.argv[5]
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), headless=True,
        args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'])
    ctx = b.new_context(viewport={'width': int(os.environ.get('W', 1280)), 'height': int(os.environ.get('H', 720))}); pg = ctx.new_page(); logs = []
    pg.on('console', lambda m: logs.append(m.type + ': ' + m.text) if m.type == 'error' and 'ReadPixels' not in m.text else None); pg.on('pageerror', lambda e: logs.append('PAGEERROR: ' + str(e)))
    pg.goto(url + '?test&q=' + os.environ.get('Q', 'high')); pg.wait_for_function('window.LN', timeout=90000)
    pg.evaluate('LN.start({scen:0,rivals:0})'); pg.evaluate('LN.flat()'); pg.evaluate("document.getElementById('hud').style.display='none'")
    n = pg.evaluate('LN.parade(%s)' % json.dumps(ids.split(',')))
    if os.environ.get('MOVE'): pg.evaluate("LN.G.cr.forEach(c=>{c.gm=1;c.rx=c.x-.3})")
    pg.evaluate('LN.G.speed=0;LN.G.sel=null;Object.assign(LN.CAM,{dist:%f,pitch:%f,yaw:%f})' % (dist, pitch, yaw))
    T = float(os.environ.get('T', 0))
    for i in range(int(T * 30)): pg.evaluate('LN.G.clock+=1/30;LN.G.cr.forEach(c=>{if(%s){c.rx=c.x-.3;c.gm=1}});LN.frame()' % ('true' if os.environ.get('MOVE') else 'false'))
    if os.environ.get('HIT'): pg.evaluate('LN.G.cr.forEach(c=>c.hit=.4)')
    e = pg.evaluate('LN.frame()'); pg.screenshot(path=str(out / (name + '.png'))); print(name, 'glError', e, pg.evaluate('LN.state().fps'))
    print(pg.evaluate("JSON.stringify(LN.skinInfo&&LN.skinInfo())"))
    for l in logs: print(l)
    b.close()

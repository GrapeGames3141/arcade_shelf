"""Photographs groups of species on a bare stage, one browser session. Usage: python test/zoo.py prefix "id,id,id;id,id" [dist] [pitch] [yaw]
Env: Q quality (high), MOVE=1 walking pose, T seconds of animation before the shot, HIT=1 fighting."""
import os, sys, json, pathlib
from playwright.sync_api import sync_playwright
here = pathlib.Path(__file__).resolve().parent
out = here / 'out'; out.mkdir(exist_ok=True)
url = (here.parent / 'lineage.html').as_uri()
prefix, groups = sys.argv[1], sys.argv[2].split(';')
dist = float(sys.argv[3]) if len(sys.argv) > 3 else 18; pitch = float(sys.argv[4]) if len(sys.argv) > 4 else .32; yaw = float(sys.argv[5]) if len(sys.argv) > 5 else 0
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), headless=True,
        args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'])
    ctx = b.new_context(viewport={'width': int(os.environ.get('W', 1280)), 'height': int(os.environ.get('H', 720))}); pg = ctx.new_page(); logs = []
    pg.on('console', lambda m: logs.append(m.type + ': ' + m.text) if m.type == 'error' and 'ReadPixels' not in m.text else None); pg.on('pageerror', lambda e: logs.append('PAGEERROR: ' + str(e)))
    pg.goto(url + '?test&q=' + os.environ.get('Q', 'high')); pg.wait_for_function('window.LN', timeout=90000)
    pg.evaluate('LN.start({scen:0,rivals:0})'); pg.evaluate('LN.flat()'); pg.evaluate("document.getElementById('hud').style.display='none'")
    mv = 'true' if os.environ.get('MOVE') else 'false'
    for gi, g in enumerate(groups):
        ids = g.split(',')
        pg.evaluate('LN.parade(%s)' % json.dumps(ids))
        pg.evaluate('LN.G.speed=0;LN.G.sel=null;Object.assign(LN.CAM,{dist:%f,pitch:%f,yaw:%f})' % (dist + 2.2 * max(0, len(ids) - 3), pitch, yaw))
        for i in range(int(float(os.environ.get('T', 0)) * 20)): pg.evaluate('LN.G.clock+=1/20;LN.G.cr.forEach(c=>{if(%s){c.rx=c.x-.3;c.gm=1}});LN.frame()' % mv)
        pg.evaluate('LN.G.cr.forEach(c=>{if(%s){c.rx=c.x-.3;c.gm=1}%s})' % (mv, ';c.hit=.4' if os.environ.get('HIT') else ''))
        e = pg.evaluate('LN.frame()'); pg.screenshot(path=str(out / ('%s%d.png' % (prefix, gi)))); print(prefix + str(gi), 'glError', e, ids)
    for l in logs: print(l)
    b.close()

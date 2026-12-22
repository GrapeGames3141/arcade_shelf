"""Graphics shots without the interface. Usage: python test/look.py scen simseconds dist pitch name [quality]"""
import os, sys, json, pathlib
from playwright.sync_api import sync_playwright
here = pathlib.Path(__file__).resolve().parent
out = here / 'out'; out.mkdir(exist_ok=True)
url = (here.parent / 'lineage.html').as_uri()
scen, simsec, dist, pitch, name = int(sys.argv[1]), float(sys.argv[2]), float(sys.argv[3]), float(sys.argv[4]), sys.argv[5]
q = sys.argv[6] if len(sys.argv) > 6 else 'high'
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), headless=True,
        args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'])
    ctx = b.new_context(viewport={'width': 1280, 'height': 720}); pg = ctx.new_page(); logs = []
    pg.on('console', lambda m: logs.append(m.type + ': ' + m.text) if m.type == 'error' and 'ReadPixels' not in m.text else None)
    pg.on('pageerror', lambda e: logs.append('PAGEERROR: ' + str(e)))
    pg.goto(url + '?test&q=' + q); pg.wait_for_function('window.LN', timeout=90000)
    pg.evaluate('LN.start({scen:%d,rivals:2})' % scen); pg.evaluate('LN.auto(true)'); pg.evaluate('LN.sim(%f,8)' % (simsec / 8)); pg.evaluate('LN.G.speed=1')
    pg.evaluate("document.getElementById('hud').style.display='none'")
    # look at the densest group of the player's creatures
    pg.evaluate("(()=>{const l=LN.G.cr.filter(c=>c.cl===0);let b=l[0],bn=-1;for(const c of l){const n=l.filter(o=>Math.hypot(o.i-c.i,o.j-c.j)<4).length;if(n>bn){bn=n;b=c}}if(b){LN.CAM.tx=b.x;LN.CAM.tz=b.z}LN.CAM.dist=%f;LN.CAM.pitch=%f;LN.G.sel=null})()" % (dist, pitch))
    pg.evaluate('LN.sim(.4)'); e = pg.evaluate('LN.frame()'); pg.evaluate('LN.sim(.1)'); e = pg.evaluate('LN.frame()')
    pg.screenshot(path=str(out / (name + '.png'))); print(name, 'glError', e, json.dumps(pg.evaluate('LN.state()'))[:int(os.environ.get("ST","260"))])
    for l in logs: print(l)
    b.close()

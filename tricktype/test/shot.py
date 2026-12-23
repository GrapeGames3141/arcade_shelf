#!/usr/bin/env python3
"""Headless pictures of TrickType (Playwright + software WebGL2).
python test/shot.py W H plan.json [touch] [q=low|medium|high|max]
plan.json: list of [javascript, picture name or null]; pictures go to test/out/."""
import json, os, sys, time
from playwright.sync_api import sync_playwright
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, 'out'); os.makedirs(OUT, exist_ok=True)
PAGE = 'file:///' + os.path.join(HERE, '..', 'tricktype.html').replace(os.sep, '/').lstrip('/')
def run(w, h, plan, touch=False, q='high'):
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--ignore-gpu-blocklist'])
        c = b.new_context(viewport={'width': w, 'height': h}, has_touch=touch, is_mobile=touch)
        c.add_init_script("localStorage.setItem('tricktype_html_v1',JSON.stringify({settings:{gfx:'%s',sfx:false,music:false},seen:{opts:1,manual:1,armed:1,bail:1,bank:1,bonus:1}}))" % q)
        pg = c.new_page(); pg.on('pageerror', lambda e: print('ERROR', str(e)[:900])); pg.on('console', lambda m: print('LOG', m.text[:400]) if m.type == 'error' or 'GL error' in m.text else None)
        pg.goto(PAGE, wait_until='domcontentloaded'); pg.evaluate('TT.TEST.freeze=true;TT.TEST.noBlurPause=true;TT.TEST.noAuto=true;TT.TEST.gl=1'); pg.wait_for_function('TT.booted', timeout=240000)
        pg.add_style_tag(content='#load{transition:none!important}')
        for js, name in plan:
            t = time.time(); r = pg.evaluate(js)
            if r is not None: print('->', json.dumps(r)[:1500])
            if name: pg.wait_for_timeout(60); pg.screenshot(path=os.path.join(OUT, name + '.jpg'), type='jpeg', quality=88, timeout=120000); print(name, round(time.time() - t, 1), 's')
        b.close()
if __name__ == '__main__':
    a = sys.argv; plan = json.load(open(a[3], encoding='utf-8')) if len(a) > 3 and a[3].endswith('.json') else [['TT.step(60);1', 'home'], ["TT.start('street');TT.G.countdown=0;TT.step(200);1", 'run']]
    run(int(a[1]) if len(a) > 1 else 1280, int(a[2]) if len(a) > 2 else 720, plan, 'touch' in a, next((x[2:] for x in a if x.startswith('q=')), 'high'))

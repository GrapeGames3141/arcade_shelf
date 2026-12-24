"""Photographs the fixed scenes in looks.js: python test/looks.py <out folder> [scene...] [--q high] [--size 1280x720]"""
import sys, os, json, time, importlib.util
a = sys.argv[1:]; q = 'high'; size = (1280, 720)
if '--q' in a: i = a.index('--q'); q = a[i + 1]; del a[i:i + 2]
if '--size' in a: i = a.index('--size'); size = tuple(map(int, a[i + 1].split('x'))); del a[i:i + 2]
sys.argv = sys.argv[:1]
spec = importlib.util.spec_from_file_location('shot', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'shot.py')); S = importlib.util.module_from_spec(spec); spec.loader.exec_module(S); S.Q = q
from playwright.sync_api import sync_playwright
out = os.path.join(S.OUT, a[0] if a else 'looks'); os.makedirs(out, exist_ok=True)
with sync_playwright() as p:
    b = S.launch(p); pg, logs = S.page_for(b, *size, False, ''); pg.evaluate('SB.eval(' + json.dumps(open(os.path.join(S.HERE, 'looks.js')).read()) + ')'); names = a[1:] or pg.evaluate('Object.keys(LOOK)'); pg.add_style_tag(content='#hud,#scope,#reel{display:none!important}')
    for n in names:
        t = time.time(); pg.evaluate(f'LOOK.{n}()'); pg.evaluate('new Promise(r=>requestAnimationFrame(()=>r()))'); pg.screenshot(path=os.path.join(out, n + '.jpg'), type='jpeg', quality=90); print(n, f'{time.time() - t:.0f}s', pg.evaluate("JSON.stringify([Math.round(SB.perf.tris/1000)+'k tris',SB.perf.draws+' draws'])"), flush=True)
    S.errs(logs); b.close()

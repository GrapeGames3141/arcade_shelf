"""Skies as the gunner sees them. usage: python3 test/skyshot.py <sky> <out> "yaw,pitch yaw,pitch ..." [js to run before baking]"""
import sys, json
sky, out, views = sys.argv[1:4]; js = sys.argv[4] if len(sys.argv) > 4 else ''; FL = ''; sys.argv = sys.argv[:1]
import shot as T
from playwright.sync_api import sync_playwright
from PIL import Image
with sync_playwright() as p:
    b = T.launch(p); pg, logs = T.page_for(b, w=900, h=506, q='high', flags='&bare' + (('&' + FL) if FL else '')); T.J(pg, f"window.SKYN='{sky}';1")
    if js: T.J(pg, js + ';1')
    print(T.J(pg, open('test/skyview.js').read())); ims = []
    for v in views.split():
        T.J(pg, f"lk({v})"); pg.screenshot(path=T.OUT + '/_v.png'); ims.append(Image.open(T.OUT + '/_v.png').convert('RGB'))
    c = 2 if len(ims) > 1 else 1; r = -(-len(ims) // c); s = Image.new('RGB', (900 * c, 506 * r)); [s.paste(m, ((i % c) * 900, (i // c) * 506)) for i, m in enumerate(ims)]; s.save(T.OUT + '/' + out + '.jpg', quality=90); T.errs(logs); b.close()

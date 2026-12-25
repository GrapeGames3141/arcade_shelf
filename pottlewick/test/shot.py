"""Headless screenshots with real touch events. Usage: python3 test/shot.py <outdir> [scenario ...]"""
import sys, pathlib, time
from playwright.sync_api import sync_playwright
HERE = pathlib.Path(__file__).resolve().parent.parent
out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True); want = sys.argv[2:]
SIZES = {'phone': (390, 660, 2), 'tall': (390, 844, 2), 'side': (844, 390, 2), 'tablet': (768, 1024, 1.5), 'tabside': (1024, 768, 1.5), 'desk': (1366, 768, 1), 'small': (360, 560, 2)}
def boot(b, name):
    w, h, d = SIZES[name]; cx = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=d, has_touch=True, is_mobile=name in ('phone', 'tall', 'side', 'small'))
    pg = cx.new_page(); pg.errs = []
    pg.on('console', lambda m: pg.errs.append(m.text) if m.type in ('error', 'warning') else None); pg.on('pageerror', lambda e: pg.errs.append('PAGEERROR ' + str(e) + ' ' + (e.stack or '')[:400]))
    pg.goto((HERE / 'pottlewick.html').as_uri()); pg.wait_for_function('window.PW && PW.mode==="menu"', timeout=20000); pg.wait_for_timeout(300); return pg
with sync_playwright() as p:
    b = p.chromium.launch()
    for name in SIZES:
        if want and name not in want: continue
        pg = boot(b, name); pg.screenshot(path=str(out / f'{name}-menu.png'))
        for lv in ('easy', 'medium', 'hard'):
            pg.locator(f'.lv.{lv}').tap(); pg.wait_for_timeout(400)
            if lv != 'medium': pg.screenshot(path=str(out / f'{name}-{lv}-intro.png'))
            pg.locator('[data-do=go]').tap(); pg.wait_for_timeout(1300); pg.screenshot(path=str(out / f'{name}-{lv}.png'))
            pg.evaluate('PW.menu()'); pg.wait_for_timeout(200)
        print(name, 'errors:', pg.errs); pg.context.close()
    b.close()

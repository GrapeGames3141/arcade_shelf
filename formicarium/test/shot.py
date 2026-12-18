#!/usr/bin/env python3
"""Headless checks for Formicarium (Playwright + SwiftShader).
usage: python test/shot.py <scenario> [species] [seed]
scenarios: basic (overview + macro per species), soak (long run, errors), mobile, menu, js "<expr>"
Screenshots go to test/out/."""
import os, sys, json, time
from playwright.sync_api import sync_playwright
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
OUT = os.path.join(HERE, 'out'); os.makedirs(OUT, exist_ok=True)
URL = 'file://' + os.path.join(ROOT, 'formicarium.html')
ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl']

def page_for(p, qs, w=1280, h=800, mobile=False):
    exe = '/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None
    b = p.chromium.launch(executable_path=exe, args=ARGS + ['--disable-background-networking', '--disable-component-update', '--no-first-run'], headless=True)
    ctx = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=1, is_mobile=mobile, has_touch=mobile)
    pg = ctx.new_page()
    logs = []
    pg.on('console', lambda m: logs.append(f'[{m.type}] {m.text}'))
    pg.on('pageerror', lambda e: logs.append(f'[pageerror] {e}'))
    pg.goto(URL + qs)
    if 'test' in qs:
        try:
            pg.wait_for_function('window.FC && window.FC.ready', timeout=120000)
        except Exception as e:
            print('\n'.join(logs[:40])); raise
    return b, pg, logs

def shot(pg, name):
    path = os.path.join(OUT, name + '.png')
    pg.screenshot(path=path)
    print('shot', path)

def main():
    sc = sys.argv[1] if len(sys.argv) > 1 else 'basic'
    sps = [sys.argv[2]] if len(sys.argv) > 2 and sys.argv[2] != 'all' else ['harvester', 'leafcutter', 'honeypot', 'carpenter']
    seed = sys.argv[3] if len(sys.argv) > 3 else '7'
    with sync_playwright() as p:
        if sc == 'basic':
            for sp in sps:
                b, pg, logs = page_for(p, f'?test&species={sp}&seed={seed}&q=medium')
                t = time.time()
                pg.evaluate('FC.ui(false)')
                pg.evaluate('FC.step(90)')
                pg.evaluate("FC.feed(FC_FOOD0(), 60)".replace('FC_FOOD0()', 'W.sp.foods[0]')) if False else None
                pg.evaluate('(()=>{const f=W.sp.foods; FC.feed(f[0], 60); FC.feed(f[1], 235); FC.mist(150); return 1})()')
                pg.evaluate('FC.step(60)')
                print(sp, json.dumps(pg.evaluate('FC.state()')), f'{time.time()-t:.1f}s')
                pg.evaluate('FC.cam({d: 1e9})'); pg.evaluate('FC.render(3)'); shot(pg, f'{sp}-overview')
                ch = pg.evaluate('FC.chambers()')[0]
                pg.evaluate(f"FC.cam({{tx:{ch['cx']}, ty:{ch['cy']}, d:90}})"); pg.evaluate('FC.render(3)'); shot(pg, f'{sp}-nest')
                pg.evaluate(f"FC.cam({{tx:{ch['cx']}, ty:{ch['cy']}, d:34}})"); pg.evaluate('FC.render(3)'); shot(pg, f'{sp}-macro')
                pg.evaluate("FC.cam({tx: W.entranceX, ty: groundRawAt(W.entranceX)+2, d: 70})"); pg.evaluate('FC.render(3)'); shot(pg, f'{sp}-surface')
                errs = [l for l in logs if 'error' in l.lower()]
                print('\n'.join(logs[:30]))
                b.close()
        elif sc == 'soak':
            for sp in sps:
                b, pg, logs = page_for(p, f'?test&species={sp}&seed={seed}&q=low')
                pg.evaluate('(()=>{const f=W.sp.foods; FC.feed(f[0], 60); FC.feed(f[1], 235); FC.feed(f[2], 150); FC.mist(150); return 1})()')
                for i in range(8):
                    t = time.time()
                    pg.evaluate('FC.step(120)')
                    if i % 2 == 1: pg.evaluate('(()=>{const f=W.sp.foods; FC.feed(f[i%3], 40+Math.random()*220); FC.mist(60+Math.random()*180); return 1})()'.replace('i%3', str(i % 3)))
                    st = pg.evaluate('FC.state()')
                    print(sp, i, json.dumps(st), f'{time.time()-t:.1f}s')
                pg.evaluate('FC.cam({d: 1e9})'); pg.evaluate('FC.render(2)'); shot(pg, f'{sp}-soak')
                print('\n'.join(logs[:30]))
                b.close()
        elif sc == 'mobile':
            sp = sps[0]
            b, pg, logs = page_for(p, f'?test&species={sp}&seed={seed}&q=medium', 390, 844, True)
            pg.evaluate('FC.step(60)'); pg.evaluate('FC.cam({d:1e9})'); pg.evaluate('FC.render(3)'); shot(pg, f'mobile-{sp}')
            pg.evaluate("FC.panel('colony')"); pg.evaluate('FC.render(1)'); shot(pg, f'mobile-{sp}-colony')
            print('\n'.join(logs[:30])); b.close()
        elif sc == 'menu':
            b, pg, logs = page_for(p, '', 1280, 800)
            time.sleep(4); shot(pg, 'menu')
            print('\n'.join(logs[:30])); b.close()
        elif sc == 'js':
            b, pg, logs = page_for(p, f'?test&species={sps[0]}&seed={seed}&q=medium')
            print(pg.evaluate(sys.argv[4]))
            print('\n'.join(logs[:30])); b.close()

if __name__ == '__main__':
    main()

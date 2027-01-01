"""Drive the real page and take pictures. python3 test/shot.py [w h] [q] step step ...   steps: js code, shot:name, wait:ms, page:name (whole page),
js:file, flk:name (flick.js at FLK), img:name (saves FLKIMG), var:NAME>file (saves a data URL)"""
import sys, os, base64, time
from playwright.sync_api import sync_playwright
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.makedirs(R + '/test/out', exist_ok=True); a = sys.argv[1:]; w, h = 960, 540; q = 'medium'; touch = False
if a and a[0].isdigit(): w, h = int(a[0]), int(a[1]); a = a[2:]
if a and a[0] in ('low', 'medium', 'high', 'max'): q = a[0]; a = a[1:]
if a and a[0] == 'touch': touch = True; a = a[1:]
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'])
    c = b.new_context(viewport={'width': w, 'height': h}, has_touch=touch, is_mobile=touch, device_scale_factor=1); pg = c.new_page(); errs = []
    pg.on('console', lambda m: None if 'ReadPixels' in m.text or 'GPU stall' in m.text else print('>', m.text[:700])); pg.on('pageerror', lambda e: (errs.append(str(e)), print('ERR', str(e)[:900])))
    t = time.time(); pg.goto(f'file://{R}/jimbosjamboree.html?test&q={q}'); pg.wait_for_function('document.getElementById("berr").textContent||(window.JJ&&JJ.ready&&!JJ.G.loading&&!JJ.G.busy)', timeout=110000); print('ready', round(time.time() - t, 1), 's'); be = pg.evaluate('document.getElementById("berr").textContent'); be and (print('BOOT FAILED', be[:300]), sys.exit(1))
    for s in a:
        if s.startswith('shot:'): open(f'{R}/test/out/{s[5:]}.jpg', 'wb').write(base64.b64decode(pg.evaluate("()=>{const s=JJ.G.auto;JJ.step(1/30);return document.getElementById('gl').toDataURL('image/jpeg',.88)}").split(',')[1]))
        elif s.startswith('page:'):
            d = pg.evaluate("()=>{JJ.step(1/30);return document.getElementById('gl').toDataURL('image/jpeg',.9)}"); pg.evaluate("(d)=>new Promise(r=>{let i=document.getElementById('gli');if(!i){i=new Image();i.id='gli';i.style.cssText='position:fixed;inset:0;width:100%;height:100%;z-index:0;pointer-events:none';document.getElementById('gl').after(i)}i.onload=()=>r();i.src=d})", d); pg.wait_for_timeout(350); pg.screenshot(path=f'{R}/test/out/{s[5:]}.png')
        elif s.startswith('wait:'): pg.wait_for_timeout(int(s[5:]))
        elif s.startswith('js:'): print('=', pg.evaluate('(s)=>(0,eval)(s)', open(s[3:]).read()))
        elif s.startswith('var:'): v, f = s[4:].split('>'); open(f'{R}/test/out/{f}', 'wb').write(base64.b64decode(pg.evaluate(v).split(',')[1]))
        elif s.startswith('img:'): open(f'{R}/test/out/{s[4:]}.jpg', 'wb').write(base64.b64decode(pg.evaluate('FLKIMG').split(',')[1]))
        elif s.startswith('flk:'):
            print('=', s[4:], pg.evaluate('(s)=>(0,eval)(s)', open(f'{R}/test/flick.js').read())); open(f'{R}/test/out/{s[4:]}.jpg', 'wb').write(base64.b64decode(pg.evaluate('FLKIMG').split(',')[1]))
        elif s.startswith('idle'): pg.wait_for_function('document.getElementById("berr").textContent||(!JJ.G.loading&&!JJ.G.busy)', timeout=110000)
        else:
            r = pg.evaluate('(s)=>{const r=(0,eval)(s);return r===undefined||r===null||typeof r==="object"?null:r}', s)
            if r is not None: print('=', r)
    print('errors', len(errs)); b.close()

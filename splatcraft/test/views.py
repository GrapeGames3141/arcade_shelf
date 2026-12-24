"""Pictures of places: python3 test/views.py [q=high] [w=960] [h=540] [seed=1337] name:x,z,up,yaw,pitch,day ...   (up = metres above the ground; =y for an exact height)"""
import sys, time
from playwright.sync_api import sync_playwright
A = dict(a.split('=', 1) for a in sys.argv[1:] if '=' in a and ':' not in a); V = [a for a in sys.argv[1:] if ':' in a]; q = A.get('q', 'high'); w, h = int(A.get('w', 960)), int(A.get('h', 540))
import os; os.makedirs('/tmp/shots', exist_ok=True)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--allow-file-access-from-files'])
    pg = b.new_page(viewport={'width': w, 'height': h}); logs = []
    pg.on('console', lambda m: logs.append(m.type + ': ' + m.text[:1500]) if 'ReadPixels' not in m.text else None); pg.on('pageerror', lambda e: logs.append('PAGEERROR ' + str(e)[:1500]))
    pg.goto('file:///home/claude/splatcraft/splatcraft.html?test'); pg.wait_for_function('window.SC!==undefined', timeout=60000); pg.evaluate(f'SC.setQuality("{q}")')
    if 'seed' in A: pg.evaluate(f'SC.newSeed({A["seed"]})')
    if 'js' in A: pg.evaluate(A['js'])
    R = {'low': 6, 'medium': 8, 'high': 11, 'max': 15}[q]
    for v in V:
        n, s = v.split(':'); x, z, up, yaw, pit, day = s.split(','); x, z, yaw, pit, day = map(float, (x, z, yaw, pit, day)); t0 = time.time()
        if up[0] == '=': y = float(up[1:])
        else: y = pg.evaluate(f'(()=>{{const o=SC.gen().mkInfo();SC.gen().surface({x},{z},o);return Math.max(o.h,0)}})()') + float(up)
        pg.evaluate(f'SC.look({x},{y},{z},{yaw},{pit});SC.SCENE.day={day}')
        for i in range(1500):
            st = pg.evaluate('SC.tick(80)')
            if st['ready'] >= 3.14 * R * R * .95 and st['left'] == 0 and st['progs'] == 0 and st['meshIn'] == 0: break
            time.sleep(.01)
        if up[0] != '=':
            g = pg.evaluate(f'SC.floorBelow({x},64,{z},130)'); y = max(g if g is not None else -99, -.2) + float(up); pg.evaluate(f'SC.look({x},{y},{z},{yaw},{pit})')
        e = pg.evaluate('(()=>{for(let i=0;i<30;i++)SC.tick(30);SC.SH.force=true;let e=SC.render();SC.SH.force=true;return SC.render()||e})()'); pg.screenshot(path=f'/tmp/shots/{n}.png'); print(n, 'err', e, st['ready'], round(time.time() - t0, 1), 's y', round(y, 1), pg.evaluate('SC.drawStat.tris|0'))
    b.close(); [print(l) for l in logs[:30]]

"""Quick look: python3 test/view.py out.png x y z yaw pitch [day] [quality] [w] [h]"""
import sys, time, json
from playwright.sync_api import sync_playwright
out, x, y, z, yaw, pit = sys.argv[1], *map(float, sys.argv[2:7]); day = float(sys.argv[7]) if len(sys.argv) > 7 else .2; q = sys.argv[8] if len(sys.argv) > 8 else 'high'; w = int(sys.argv[9]) if len(sys.argv) > 9 else 960; h = int(sys.argv[10]) if len(sys.argv) > 10 else 540
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': w, 'height': h}); logs = []
    pg.on('console', lambda m: logs.append(m.type + ': ' + m.text[:1500])); pg.on('pageerror', lambda e: logs.append('PAGEERROR ' + str(e)[:1500]))
    t0 = time.time(); pg.goto('file:///home/claude/splatcraft/splatcraft.html?test'); pg.wait_for_function('window.SC!==undefined', timeout=60000)
    pg.evaluate(f'SC.setQuality("{q}")') if q != 'high' else None
    if y < -900: y = pg.evaluate(f'(()=>{{SC.look({x},20,{z},0,0);const o=SC.gen().mkInfo();SC.gen().surface({x},{z},o);return Math.max(o.h,0)+{y+1000}}})()')
    pg.evaluate(f'SC.look({x},{y},{z},{yaw},{pit});SC.SCENE.day={day}')
    s = None
    for i in range(900):
        s = pg.evaluate('SC.tick(60)')
        need = 3.14 * (8 if q=='medium' else 6 if q=='low' else 11 if q=='high' else 15) ** 2 * .93
        if s['ready'] >= need and s['left'] == 0 and s['progs'] == 0 and s['far'] > 40: break
        time.sleep(.02)
    print('ready', round(time.time() - t0, 1), s)
    t1 = time.time(); e = pg.evaluate('(()=>{for(let i=0;i<8;i++)SC.tick(50);let e=SC.render();SC.SH.force=true;e=SC.render()||e;return [e,SC.drawStat,SC.GLX.name]})()'); print('render', round(time.time() - t1, 1), e)
    pg.screenshot(path=out); b.close()
    for l in logs[:40]: print(l)

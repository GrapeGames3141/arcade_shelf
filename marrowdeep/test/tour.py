"""Pictures of many places in one level: python3 test/tour.py <level> <out-prefix> [--power] [--flags js] name:x,z,yawDeg,pitchDeg ...
Makes test/out/<prefix>.jpg with all of them. Yaw 0 looks along +z, 90 along +x."""
import sys, os, json, time
sys.argv, rest = [sys.argv[0]], sys.argv[1:]
import shot as T
from playwright.sync_api import sync_playwright
lv, pre = int(rest.pop(0)), rest.pop(0); setup = []; hud = False; spots = []; cols = 3; q = 'high'
while rest:
    a = rest.pop(0)
    if a == '--power': setup.append('POWER')
    elif a == '--js': setup.append(rest.pop(0))
    elif a == '--hud': hud = True
    elif a == '--cols': cols = int(rest.pop(0))
    elif a == '--q': T.Q = rest.pop(0)
    else: spots.append(a)
with sync_playwright() as p:
    b = T.launch(p); pg, logs = T.page_for(b, 960, 540)
    pg.evaluate(f"MD.start({lv},{{power:{'1' if 'POWER' in setup else 'undefined'}}})"); pg.evaluate('MD.step(.1);G.god=1;G.state="play";POST.fade=0;G.fadeTo=0'.replace('G.', 'MD.G.').replace('POST', 'MD.eval("POST")')) 
    for s in setup:
        if s != 'POWER': T.ev(pg, s)
    if not hud: pg.evaluate('MD.hud(false)')
    names = []
    for s in spots:
        n, v = s.split(':'); v = [float(k) for k in v.split(',')]; v += [0] * (4 - len(v))
        pg.evaluate(f'MD.at({v[0]},{v[1]},{v[2]}*Math.PI/180,{v[3]}*Math.PI/180);MD.eval("LAMP.d=CAM.f.slice();G.fadeTo=0;POST.fade=0")'); T.shot(pg, pre + '_' + n); names.append(pre + '_' + n)
        print('  ', n, pg.evaluate('JSON.stringify({d:MD.eval("PERF").draws,t:MD.eval("PERF").tris,tiles:MD.eval("PERF").tiles})'))
    T.errs(logs); b.close()
os.system(f'cd {T.ROOT} && python3 test/sheet.py {pre}.jpg {" ".join(names)} {cols}')

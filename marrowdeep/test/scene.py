"""Staged pictures: python3 test/scene.py <out-prefix> [--size WxH] [--q high] [--touch] step ...
 step is js to run, or shot:name; all shots go on one sheet."""
import sys, os
a = sys.argv[1:]; sys.argv = sys.argv[:1]
import shot as T
from playwright.sync_api import sync_playwright
pre = a.pop(0); cols = 3
while a and a[0].startswith('--'):
    k = a.pop(0)
    if k == '--size': T.W, T.H = map(int, a.pop(0).split('x'))
    elif k == '--q': T.Q = a.pop(0)
    elif k == '--touch': T.TOUCH = True
    elif k == '--cols': cols = int(a.pop(0))
names = []
with sync_playwright() as p:
    b = T.launch(p); pg, logs = T.page_for(b, T.W, T.H, T.TOUCH)
    for s in a:
        if s.startswith('shot:'): T.shot(pg, pre + '_' + s[5:]); names.append(pre + '_' + s[5:])
        else:
            try: T.ev(pg, s if s.startswith('MD.') else 'MD.eval(' + __import__('json').dumps(s) + ')')
            except Exception as e: print('ERR', str(e)[:600])
    T.errs(logs); b.close()
if names: os.system(f'cd {T.ROOT} && python3 test/sheet.py {pre}.jpg {" ".join(names)} {cols}')

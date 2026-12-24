"""Headless checks for Slash & Burn (Python Playwright + SwiftShader).
usage: python test/shot.py js "<expr>" "shot:name" ...   (evaluates in order; shot:name renders and saves test/out/name.png)
options before the scenario: --size WxH  --q low|medium|high|max  --touch  --flags a&b
"""
import sys, os, json, threading, http.server, socketserver, functools, time
from playwright.sync_api import sync_playwright
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); OUT = os.path.join(HERE, 'out'); os.makedirs(OUT, exist_ok=True)
args = sys.argv[1:]; W, H, Q, TOUCH, FLAGS = 960, 540, 'high', False, ''
while args and args[0].startswith('--'):
    a = args.pop(0)
    if a == '--size': W, H = map(int, args.pop(0).split('x'))
    elif a == '--q': Q = args.pop(0)
    elif a == '--touch': TOUCH = True
    elif a == '--flags': FLAGS = '&' + args.pop(0)
class Qh(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
socketserver.TCPServer.allow_reuse_address = True
srv = socketserver.TCPServer(('127.0.0.1', 0), functools.partial(Qh, directory=ROOT)); PORT = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
def launch(p): return p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'])
def page_for(b, w=W, h=H, touch=TOUCH, flags=''):
    ctx = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=1, is_mobile=touch, has_touch=touch); pg = ctx.new_page(); logs = []
    pg.on('console', lambda m: logs.append(f'[{m.type}] {m.text}')); pg.on('pageerror', lambda e: logs.append(f'[pageerror] {e}'))
    pg.goto(f'http://127.0.0.1:{PORT}/slashandburn.html?test&scale=1&q={Q}{"&touch" if touch else ""}{FLAGS}{flags}', wait_until='load')
    t0 = time.time()
    while not pg.evaluate('!!(window.SB && SB.ready)'):
        if time.time() - t0 > 90 or any('pageerror' in l or 'Could not start' in l or ('[error]' in l and '404' not in l) for l in logs): print('NOT READY'); [print(l[:1500]) for l in logs]; b.close(); os._exit(1)
        time.sleep(.2)
    return pg, logs
def shot(pg, name):
    t = time.time(); pg.evaluate('SB.render()'); pg.evaluate('new Promise(r=>requestAnimationFrame(()=>r()))'); pg.evaluate('SB.render()'); pg.screenshot(path=os.path.join(OUT, name + '.png'), timeout=120000); print('shot', name, f'{time.time()-t:.1f}s')
def errs(logs):
    bad = [l for l in logs if ('error' in l.lower() or 'warn' in l.lower()) and 'GPU stall' not in l and 'favicon' not in l and '404' not in l and 'GL Driver Message' not in l]
    for l in bad[:20]: print('  LOG', l[:900])
    print('problems:', len(bad)); return bad
def ev(pg, s):
    r = pg.evaluate(s)
    if r is not None: print(json.dumps(r)[:3000])
    return r
if __name__ == '__main__':
    scen = args.pop(0) if args else 'js'
    with sync_playwright() as p:
        b = launch(p); pg, logs = page_for(b)
        if scen == 'js':
            for e in args:
                if e.startswith('@'): e = 'SB.eval(' + json.dumps(open(e[1:]).read()) + ')'
                if e.startswith('shot:'): shot(pg, e[5:])
                else: ev(pg, e)
        for l in logs:
            if '[log]' in l: print(l[:6000])
        errs(logs); b.close()

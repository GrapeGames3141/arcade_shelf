"""Headless checks for Space Gunner (Python Playwright + SwiftShader).
usage: python test/shot.py [--size WxH] [--q low|medium|high|max] [--touch] [--flags a&b] "<js>" "shot:name" "@file.js" ...
Steps run in order. shot:name draws a frame and saves test/out/name.png; everything else is evaluated inside the game.
"""
import sys, os, json, threading, http.server, socketserver, functools, time
from playwright.sync_api import sync_playwright
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); OUT = os.path.join(HERE, 'out'); os.makedirs(OUT, exist_ok=True)
class Qh(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
socketserver.TCPServer.allow_reuse_address = True
srv = socketserver.TCPServer(('127.0.0.1', 0), functools.partial(Qh, directory=ROOT)); PORT = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
def launch(p): return p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'])
def page_for(b, w=960, h=540, touch=False, q='high', flags='', dpr=1, test=True, wait=True):
    ctx = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=dpr, is_mobile=touch, has_touch=touch); pg = ctx.new_page(); logs = []; pg.set_default_timeout(400000)
    pg.on('console', lambda m: logs.append(f'[{m.type}] {m.text}')); pg.on('pageerror', lambda e: logs.append(f'[pageerror] {e}'))
    pg.goto(f'http://127.0.0.1:{PORT}/space-gunner.html?q={q}{"&test&scale=1" if test else ""}{"&touch" if touch else ""}{flags}', wait_until='load'); t0 = time.time()
    while wait and not pg.evaluate('!!(window.SF && SF.ready)'):
        if time.time() - t0 > 200 or any('pageerror' in l or ('[error]' in l and '404' not in l) for l in logs): print('NOT READY'); [print(l[:1800]) for l in logs]; b.close(); os._exit(1)
        time.sleep(.2)
    return pg, logs
def shot(pg, name, clip=None):
    t = time.time(); pg.evaluate('SF.render()'); pg.evaluate('new Promise(r=>requestAnimationFrame(()=>r()))'); pg.evaluate('SF.render()'); pg.screenshot(path=os.path.join(OUT, name + '.png'), timeout=240000, **({'clip': clip} if clip else {})); print('shot', name, f'{time.time()-t:.1f}s')
def errs(logs):
    bad = [l for l in logs if ('error' in l.lower() or 'warn' in l.lower()) and 'GPU stall' not in l and 'favicon' not in l and '404' not in l and 'GL Driver Message' not in l]
    for l in bad[:20]: print('  LOG', l[:1200])
    print('problems:', len(bad)); return bad
def J(pg, s): return pg.evaluate('SF.eval(' + json.dumps(s) + ')')
if __name__ == '__main__':
    args = sys.argv[1:]; o = dict(w=960, h=540, touch=False, q='high', flags='')
    while args and args[0].startswith('--'):
        a = args.pop(0)
        if a == '--size': o['w'], o['h'] = map(int, args.pop(0).split('x'))
        elif a == '--q': o['q'] = args.pop(0)
        elif a == '--touch': o['touch'] = True
        elif a == '--flags': o['flags'] = '&' + args.pop(0)
    with sync_playwright() as p:
        b = launch(p); t0 = time.time(); pg, logs = page_for(b, **o); print(f'ready in {time.time()-t0:.1f}s')
        for e in args:
            if e.startswith('shot:'): shot(pg, e[5:]); continue
            if e.startswith('@'): e = open(e[1:]).read()
            r = J(pg, e)
            if r is not None: print(r if isinstance(r, str) else json.dumps(r)[:4000])
        for l in logs:
            if '[log]' in l: print(l[:6000])
        errs(logs); b.close()

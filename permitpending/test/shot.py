"""Headless checks for Permit Pending (Python Playwright + SwiftShader).
usage: python test/shot.py menu | js "<expr>" "shot:name" ... | bots [n..] | fuzz [n..] | mobile [sandbox] | card
Serves the game folder; screenshots go to test/out/.
"""
import sys, os, json, threading, http.server, socketserver, functools
from playwright.sync_api import sync_playwright
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
OUT = os.path.join(HERE, 'out'); os.makedirs(OUT, exist_ok=True)
GAME, API, PORT = 'permitpending', 'PP', 8782
scen = sys.argv[1] if len(sys.argv) > 1 else 'menu'

def serve():
    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    socketserver.TCPServer.allow_reuse_address = True
    srv = socketserver.TCPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT))
    threading.Thread(target=srv.serve_forever, daemon=True).start(); return srv

def launch(p):
    exe = next((x for x in ('/usr/bin/google-chrome', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe') if os.path.exists(x)), None)
    return p.chromium.launch(executable_path=exe, headless=True, args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'])

def page_for(b, w=1280, h=760, mobile=False, test=True, sandbox=False):
    ctx = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=1, is_mobile=mobile, has_touch=mobile)
    pg = ctx.new_page(); logs = []
    if sandbox: pg.add_init_script("navigator.getGamepads = () => { throw new DOMException('gamepad disallowed', 'SecurityError'); }; try { Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('no storage', 'SecurityError'); } }); } catch (e) {}")
    pg.on('console', lambda m: logs.append(f'[{m.type}] {m.text}'))
    pg.on('pageerror', lambda e: logs.append(f'[pageerror] {e}'))
    pg.goto(f'http://127.0.0.1:{PORT}/{GAME}.html' + ('?test' if test else ''), wait_until='load')
    pg.wait_for_timeout(900)
    return pg, logs

def shot(pg, name):
    pg.evaluate(f'{API}.render()'); pg.screenshot(path=os.path.join(OUT, name + '.png')); print('shot', name)

def errs(logs):
    bad = [l for l in logs if ('error' in l.lower() or 'warn' in l.lower()) and 'GPU stall' not in l and 'favicon' not in l and '404' not in l]
    for l in bad[:25]: print('  LOG', l[:700])
    return bad

BOTS = open(os.path.join(HERE, 'bots.js')).read() if os.path.exists(os.path.join(HERE, 'bots.js')) else ''

srv = serve()
with sync_playwright() as p:
    b = launch(p)
    if scen == 'menu':
        pg, logs = page_for(b); shot(pg, 'menu'); errs(logs)
    elif scen == 'js':
        size = None; args = sys.argv[2:]
        if args and args[0].startswith('size:'): w, h = map(int, args[0][5:].split('x')); size = (w, h); args = args[1:]
        pg, logs = page_for(b, *(size or (1280, 760)), mobile=bool(size and size[0] < 600))
        for a in args:
            if a.startswith('shot:'): shot(pg, a[5:])
            else:
                r = pg.evaluate(a)
                print('>', a[:90], '=>', json.dumps(r)[:1500] if r is not None else None)
        errs(logs)
    elif scen == 'bots':
        idx = [int(x) for x in sys.argv[2:]] or None
        pg, logs = page_for(b); pg.add_script_tag(content=BOTS)
        n = pg.evaluate(f'{API}.lessonsCount ? {API}.lessonsCount : LESSONS.length')
        for i in (idx or range(n)):
            r = pg.evaluate(f'runBot({i})'); print('LESSON', i, json.dumps(r)[:1600])
            shot(pg, f'bot{i}')
        errs(logs)
    elif scen == 'fuzz':
        idx = [int(x) for x in sys.argv[2:]] or None
        pg, logs = page_for(b)
        n = pg.evaluate('LESSONS.length')
        for i in (idx or range(n)):
            r = pg.evaluate('''(i) => { const A = window.%s; A.start(i); const seen = new Set(); let bad = null; let t = 0;
              const keys = ['jump','voice','zoom','a','b'];
              while (t < 130 && G.phase === 'play') { A.input({ thr: Math.random() * 2 - 0.6, steer: Math.random() * 2 - 1 });
                if (Math.random() < 0.15) { const k = keys[Math.floor(Math.random() * keys.length)]; const c = GAME.context(); if (k === 'a' && c.a) seen.add(c.a.label); if (k === 'b' && c.b) seen.add(c.b.label); A.press(k); }
                A.step(0.5); t += 0.5; const s = A.state(); if (s.gus && s.gus.some(v => !isFinite(v))) { bad = 'NaN at ' + t; break; } }
              A.input(null); return { t, phase: G.phase, bad, seen: [...seen].slice(0, 30), obj: A.state().obj }; }''' % API, i)
            print('FUZZ', i, json.dumps(r)[:1400])
        errs(logs)
    elif scen == 'mobile':
        sandbox = 'sandbox' in sys.argv
        pg, logs = page_for(b, 390, 844, mobile=True, test=False, sandbox=sandbox)
        pg.screenshot(path=os.path.join(OUT, 'm_menu.png'))
        pg.tap('#toc button'); pg.wait_for_timeout(300); pg.tap('#bBegin'); pg.wait_for_timeout(1500)
        box = pg.eval_on_selector('#joyBase', 'e => { const r = e.getBoundingClientRect(); return [r.left + r.width/2, r.top + r.height/2]; }')
        cdp = pg.context.new_cdp_session(pg)
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': box[0], 'y': box[1]}]})
        for k in range(12):
            cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': box[0] + 10, 'y': box[1] - 50}]}); pg.wait_for_timeout(100)
        st1 = pg.evaluate(f'{API}.state()')
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
        for bid in ['#bA', '#bB', '#bVoice', '#bZoom', '#bJump']: pg.tap(bid); pg.wait_for_timeout(250)
        pg.wait_for_timeout(600); pg.screenshot(path=os.path.join(OUT, 'm_play.png'))
        st2 = pg.evaluate(f'{API}.state()')
        print('moved', st1.get('gus'), '->', st2.get('gus'), 'phase', st2['phase'], 'fps', pg.evaluate('RSTAT.fps'))
        pg.tap('#pauseBtn'); pg.wait_for_timeout(300); print('paused', pg.evaluate('G.phase'))
        errs(logs)
    b.close()
srv.shutdown()

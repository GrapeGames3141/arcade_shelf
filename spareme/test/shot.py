"""Headless checks for Spare Me (Python Playwright + SwiftShader).
usage: python test/shot.py menu | js "<expr>" "shot:name" ... | game [diff] [seed..] | frames [diff] [seeds] | tour [quality] | mobile [sandbox] | quality | score | tenth | live [seconds] | card
Serves the game folder; screenshots go to test/out/.
"""
import sys, os, json, threading, http.server, socketserver, functools
from playwright.sync_api import sync_playwright
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
OUT = os.path.join(HERE, 'out'); os.makedirs(OUT, exist_ok=True)
GAME, API, PORT = 'spareme', 'SM', 8791
scen = sys.argv[1] if len(sys.argv) > 1 else 'menu'

def serve():
    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    socketserver.TCPServer.allow_reuse_address = True
    srv = socketserver.TCPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT))
    threading.Thread(target=srv.serve_forever, daemon=True).start(); return srv

def launch(p):
    exe = next((x for x in ('/usr/bin/google-chrome', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe') if os.path.exists(x)), None)
    return p.chromium.launch(executable_path=exe, headless=True, args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--disable-background-networking', '--disable-sync', '--no-first-run', '--disable-component-update'])

def page_for(b, w=1280, h=760, mobile=False, test=True, sandbox=False):
    ctx = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=1, is_mobile=mobile, has_touch=mobile)
    pg = ctx.new_page(); logs = []
    if sandbox: pg.add_init_script("navigator.getGamepads = () => { throw new DOMException('gamepad disallowed', 'SecurityError'); }; try { Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('no storage', 'SecurityError'); } }); } catch (e) {}")
    pg.on('console', lambda m: logs.append(f'[{m.type}] {m.text}'))
    pg.on('pageerror', lambda e: logs.append(f'[pageerror] {e}'))
    pg.goto(f'http://127.0.0.1:{PORT}/{GAME}.html' + ('?test' if test else ''), wait_until='load')
    pg.wait_for_timeout(700)
    return pg, logs

def shot(pg, name):
    pg.evaluate(f'{API}.render()'); pg.screenshot(path=os.path.join(OUT, name + '.png')); print('shot', name)

def errs(logs):
    bad = [l for l in logs if ('error' in l.lower() or 'warn' in l.lower()) and 'GPU stall' not in l and 'favicon' not in l and '404' not in l]
    for l in bad[:25]: print('  LOG', l[:900])
    print('console problems:', len(bad))
    return bad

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
                print('>', a[:90], '=>', json.dumps(r)[:2500] if r is not None else None)
        errs(logs)
    elif scen == 'game':      # the autopilot bowls a whole game; prints the sheet and what ended each roll
        diff = int(sys.argv[2]) if len(sys.argv) > 2 else 1; seeds = [int(x) for x in sys.argv[3:]] or [1]
        pg, logs = page_for(b)
        for sd in seeds:
            r = pg.evaluate(f'{API}.playGame({{diff:{diff},seed:{sd}}})')
            print(f'GAME diff {diff} seed {sd}: score {r["score"]}  time {r["time"]}s  nan {r["nan"]}  phase {r["phase"]}'); print('  ', r['marks']); print('  ', json.dumps(r['stats']))
            for l in r['log']: print('    ', json.dumps(l))
        errs(logs)
    elif scen == 'frames':    # each frame as practice, several seeds: average pinfall per roll and how rolls end
        diff = int(sys.argv[2]) if len(sys.argv) > 2 else 1; n = int(sys.argv[3]) if len(sys.argv) > 3 else 5
        pg, logs = page_for(b)
        for fi in range(10):
            tot = 0; first = 0; strikes = 0; spares = 0; why = {}; tt = 0; rolls = 0
            for sd in range(1, n + 1):
                r = pg.evaluate(f'{API}.playGame({{diff:{diff},seed:{sd},frame:{fi}}})')
                for l in r['log']:
                    why[l['why']] = why.get(l['why'], 0) + 1; tt += l['t']; rolls += 1
                    if l['r'] == 1: first += l['n']
                    if l['kind'] == 'strike': strikes += 1
                    if l['kind'] == 'spare': spares += 1
                    tot += l['n']
                if r['nan']: print('  NaN in frame', fi + 1, 'seed', sd)
            print(f'FRAME {fi+1:2d}: first ball {first/n:4.1f}  strikes {strikes}/{n}  spares {spares}  roll {tt/max(1,rolls):4.1f}s  ends {json.dumps(why)}')
        errs(logs)
    elif scen == 'tour':      # a screenshot from the middle of every frame, autopilot driving
        pg, logs = page_for(b)
        q = int(sys.argv[2]) if len(sys.argv) > 2 else 2
        pg.evaluate(f'{API}.setQuality({q})')
        for fi in range(10):
            pg.evaluate(f'{API}.bot(false); {API}.start({fi})'); shot(pg, f'f{fi+1:02d}a_intro')
            pg.evaluate(f'{API}.step(1.6)'); shot(pg, f'f{fi+1:02d}b_intro2')
            pg.evaluate(f'{API}.bot(true); {API}.until("roll", 20)')
            st = None
            for k in range(60):
                pg.evaluate(f'{API}.step(0.25)'); st = pg.evaluate(f'{API}.state()')
                if st['phase'] != 'roll' or len(st['down']) >= 1: break
            shot(pg, f'f{fi+1:02d}c_hit'); pg.evaluate(f'{API}.step(0.35)'); shot(pg, f'f{fi+1:02d}d_after')
            pg.evaluate(f'{API}.until("result", 60); {API}.step(0.9)'); shot(pg, f'f{fi+1:02d}e_result')
            print('frame', fi + 1, json.dumps(pg.evaluate(f'{API}.state().last')), pg.evaluate(f'{API}.rstat()'))
        pg.evaluate(f'{API}.bot(false)'); errs(logs)
    elif scen == 'quality':
        pg, logs = page_for(b)
        for q in range(4):
            pg.evaluate(f'{API}.setQuality({q}); {API}.bot(false); {API}.start(6); {API}.bot(true); {API}.until("roll", 20); {API}.step(5.5)'); shot(pg, f'q{q}_cosmic')
            pg.evaluate(f'{API}.bot(false); {API}.start(2); {API}.bot(true); {API}.until("roll", 20); {API}.step(5.0)'); shot(pg, f'q{q}_house'); print('q', q, pg.evaluate(f'{API}.rstat()'))
        pg.evaluate(f'{API}.bot(false)'); errs(logs)
    elif scen == 'score':     # the scoring rules against known games
        pg, logs = page_for(b)
        cases = {'perfect': ([[10]] * 9 + [[10, 10, 10]], 300), 'gutters': ([[0, 0]] * 10, 0), 'nines': ([[9, 0]] * 10, 90), 'spares': ([[5, 5]] * 9 + [[5, 5, 5]], 150),
                 'mixed': ([[10], [7, 3], [9, 0], [10], [0, 8], [8, 2], [0, 6], [10], [10], [10, 8, 1]], 167), 'dutch': ([[10], [5, 5]] * 4 + [[10], [5, 5, 10]], 200), 'tenth-open': ([[3, 4]] * 9 + [[9, 0]], 72)}
        ok = True
        for name, (sheet, want) in cases.items():
            got = pg.evaluate('(s) => { const t = sheetTotals(s); return [t[9], s.map((r, i) => sheetMarks(i, r).join("")).join(" "), s.every((r, i) => frameComplete(i, r))]; }', sheet)
            good = got[0] == want and got[2]; ok = ok and good
            print(('PASS ' if good else 'FAIL ') + name, got[0], 'want', want, '|', got[1])
        part = pg.evaluate('sheetTotals([[10],[10],[4]].concat(Array.from({length:7},()=>[])))'); good = part[:3] == [24, None, None]; ok = ok and good
        print(('PASS ' if good else 'FAIL ') + 'pending bonus', part[:4])
        print('ALL PASS' if ok else 'SOME FAILED'); errs(logs)
    elif scen == 'card':      # lobby card art: 800x560, the chase view zoomed in on the first hits, every overlay hidden (saved as art/spareme-card.webp)
        pg, logs = page_for(b, 800, 560)
        pg.evaluate(f'{API}.setQuality(3); {API}.G.seed = {int(sys.argv[2]) if len(sys.argv) > 2 else 2}; {API}.bot(true, {{err: 0}}); {API}.start(2); {API}.until("roll", 20)')
        for k in range(300):
            pg.evaluate(f'{API}.step(0.03)')
            if len(pg.evaluate(f'{API}.state().down')) >= 2: break
        pg.evaluate(f'{API}.step({float(sys.argv[3]) if len(sys.argv) > 3 else 0.1})')
        # the game's own chase camera, with a longer lens
        pg.evaluate(f'(() => {{ const b = {API}.BALL; {API}.cam([CAM.pos[0], CAM.pos[1], CAM.pos[2], b.x + 0.1, 0.75, -(b.s + 2.6), 27]); {API}.hud(false); }})()')
        shot(pg, 'card')
        try:
            from PIL import Image
            os.makedirs(os.path.join(ROOT, 'art'), exist_ok=True); im = Image.open(os.path.join(OUT, 'card.png')).convert('RGB'); dst = os.path.join(ROOT, 'art', 'spareme-card.webp'); im.save(dst, 'WEBP', quality=88); print('card', im.size, os.path.getsize(dst), 'bytes')
        except Exception as e: print('no Pillow, PNG only:', e)
        errs(logs)
    elif scen == 'live':      # the real loop (requestAnimationFrame, audio) for a while, autopilot driving
        pg, logs = page_for(b, 640, 400, test=False)
        pg.keyboard.press('KeyA')   # a gesture, so audio starts
        pg.evaluate(f'{API}.setQuality(0); {API}.bot(true); {API}.start()'); seen = set()
        for k in range(int(sys.argv[2]) if len(sys.argv) > 2 else 24):
            pg.wait_for_timeout(1000); st = pg.evaluate(f'{API}.state()'); seen.add(st['phase'])
        print('phases seen', sorted(seen), 'frame', st['frame'], 'score', st['score'], 'fps', round(pg.evaluate('RSTAT.fps'), 1), 'audio', pg.evaluate('AU.ctx ? AU.ctx.state : "none"'))
        pg.screenshot(path=os.path.join(OUT, 'live.png')); pg.evaluate(f'{API}.bot(false)'); errs(logs)
    elif scen == 'tenth':     # the tenth frame's extra balls, the turkey, and the flow into the final card
        pg, logs = page_for(b); ok = True
        def run(name, falls, want_marks, want_score):
            global ok
            pg.evaluate(f'{API}.bot(false); {API}.start()')
            seq = [[10]] * 9
            out = []
            for fr in seq: out.append(pg.evaluate(f'{API}.force(10)'))
            for n in falls: out.append(pg.evaluate(f'{API}.force({n})'))
            st = pg.evaluate(f'{API}.state()'); marks = pg.evaluate('G.sheet.map((r, i) => sheetMarks(i, r).join("")).join(" ")')
            good = st['phase'] == 'over' and marks.split(' ')[9] == want_marks and st['score'] == want_score; ok = ok and good
            print(('PASS ' if good else 'FAIL ') + name, marks, st['score'], st['phase'], 'turkeys', st['stats']['turkeys'], 'last', out[-1])
        run('perfect game', [10, 10, 10], 'XXX', 300)
        run('strike then 7 and 2', [10, 7, 2], 'X72', 286)
        run('spare then 6', [7, 3, 6], '7/6', 273)
        run('open tenth', [7, 2], '72', 265)
        run('strike spare', [10, 7, 3], 'X7/', 287)
        shot(pg, 'over'); print('ALL PASS' if ok else 'SOME FAILED'); errs(logs)
    elif scen == 'mobile':    # a phone in portrait, real touch events through the DevTools protocol
        sandbox = 'sandbox' in sys.argv
        pg, logs = page_for(b, 390, 844, mobile=True, test=False, sandbox=sandbox)
        cdp = pg.context.new_cdp_session(pg)
        T = lambda typ, pts: cdp.send('Input.dispatchTouchEvent', {'type': typ, 'touchPoints': pts})
        F = lambda i, x, y: {'x': x, 'y': y, 'id': i, 'radiusX': 5, 'radiusY': 5, 'force': 1}
        def tap(i, x, y, held=()): T('touchStart', list(held) + [F(i, x, y)]); T('touchEnd', [F(i, x, y)])   # CDP: start/move list every active point, end lists the ones that lift
        ok = True
        def check(name, cond, s=''):
            global ok
            print(('PASS ' if cond else 'FAIL ') + name, s); ok = ok and cond
        ST = lambda: pg.evaluate(f'(() => {{ const s = {API}.state(); return {{ phase: s.phase, b: s.b, joy: {API}.IN.joy.id, aim: +{API}.G.aimX.toFixed(2), paused: s.paused }}; }})()')
        pg.wait_for_timeout(500); pg.screenshot(path=os.path.join(OUT, 'm_menu.png'))
        box = lambda sel: pg.eval_on_selector(sel, 'e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }')
        px, py = box('#playBtn'); tap(9, px, py); pg.wait_for_timeout(900); pg.screenshot(path=os.path.join(OUT, 'm_intro.png'))
        check('PLAY starts the game', ST()['phase'] == 'intro', ST()['phase'])
        hx, hy = box('#hopBtn'); tap(9, hx, hy); pg.wait_for_timeout(400); s = ST(); check('tap skips the frame card', s['phase'] == 'aim', s['phase'])
        pg.screenshot(path=os.path.join(OUT, 'm_aim.png'))
        T('touchStart', [F(1, 100, 650)]); T('touchMove', [F(1, 150, 650)]); pg.wait_for_timeout(350); s2 = ST(); check('stick slides the aim', s2['aim'] > s['aim'] + 0.3 and s2['joy'] is not None, f"{s['aim']} -> {s2['aim']}")
        T('touchMove', [F(1, 100, 650)]); pg.wait_for_timeout(120)
        tap(2, hx, hy, held=[F(1, 100, 650)]); pg.wait_for_timeout(600); s = ST(); check('ROLL launches with the stick still held', s['phase'] == 'roll' and s['b']['vs'] > 8 and s['joy'] is not None, s['b'])
        T('touchMove', [F(1, 55, 650)]); pg.wait_for_timeout(450); s = ST(); check('stick left steers left', s['b']['vx'] < -0.8, s['b']['vx'])
        pg.screenshot(path=os.path.join(OUT, 'm_roll.png'))
        T('touchMove', [F(1, 100, 650)]); pg.wait_for_timeout(250)
        tap(2, 300, 520, held=[F(1, 100, 650)]); pg.wait_for_timeout(140); s = ST(); check('a tap on the right half hops', s['b']['air'] and s['b']['y'] > 0.2, s['b'])
        T('touchEnd', [F(1, 100, 650)]); pg.wait_for_timeout(120); s = ST(); check('lifting the thumb releases the stick', s['joy'] is None, s['joy'])
        # the lift-off is lost (app switch): the stick must not stay latched, and the game pauses
        T('touchStart', [F(3, 120, 700)]); T('touchMove', [F(3, 170, 700)]); pg.wait_for_timeout(100)
        pg.evaluate("Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'));window.dispatchEvent(new Event('blur'))")
        pg.evaluate("Object.defineProperty(document,'hidden',{configurable:true,get:()=>false});document.dispatchEvent(new Event('visibilitychange'))"); pg.wait_for_timeout(150)
        s = ST(); check('app switch drops the stick', s['joy'] is None, s)
        pg.screenshot(path=os.path.join(OUT, 'm_pause.png'))
        if s['paused']: rx, ry = box('#pResume'); T('touchEnd', [F(3, 170, 700)]); tap(9, rx, ry); pg.wait_for_timeout(200)
        s = ST(); check('RESUME resumes', not s['paused'], s['paused'])
        # a stale pointer with no visibility change: a new left touch takes over
        pg.evaluate(f"{API}.IN.joy.id = 999; {API}.IN.joy.ox = 100; {API}.IN.joy.oy = 700; {API}.IN.joy.x = 160; {API}.IN.joy.y = 700")
        T('touchStart', [F(5, 120, 700)]); T('touchMove', [F(5, 60, 700)]); pg.wait_for_timeout(150)
        st = pg.evaluate(f"{API}.IN.read().steer"); check('stale pointer: a new touch takes the stick', st < -0.5, st)
        T('touchEnd', [F(5, 60, 700)]); pg.wait_for_timeout(100)
        px, py = box('#pauseBtn'); tap(9, px, py); pg.wait_for_timeout(250); check('pause button pauses', ST()['paused'])
        print('fps', round(pg.evaluate('RSTAT.fps'), 1)); print('ALL PASS' if ok else 'SOME FAILED'); errs(logs)
    b.close()
srv.shutdown()

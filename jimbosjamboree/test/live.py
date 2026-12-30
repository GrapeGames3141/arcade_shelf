"""Play the real page the way a person does, with real taps and keys. python3 test/live.py touch|keys [w h]"""
import sys, os, time
from playwright.sync_api import sync_playwright
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.makedirs(R + '/test/out', exist_ok=True); mode = sys.argv[1]; w, h = (int(sys.argv[2]), int(sys.argv[3])) if len(sys.argv) > 3 else ((390, 844) if mode == 'touch' else (640, 400)); touch = mode == 'touch'; bad = []
def ok(c, t): print(('ok   ' if c else 'FAIL ') + t); None if c else bad.append(t)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'])
    c = b.new_context(viewport={'width': w, 'height': h}, has_touch=touch, is_mobile=touch, device_scale_factor=1); pg = c.new_page(); errs = []
    pg.on('console', lambda m: errs.append(m.text[:300]) if m.type == 'error' else None); pg.on('pageerror', lambda e: errs.append(str(e)[:400])); pg.goto(f'file://{R}/jimbosjamboree.html?q=low'); J = lambda s: pg.evaluate('(s)=>(0,eval)(s)', s)
    pg.wait_for_function('JJ.ready&&!JJ.G.loading&&!JJ.G.busy&&document.querySelector("#mMenu")', timeout=100000); cdp = c.new_cdp_session(pg)
    def tap(sel):
        q = pg.locator(sel).first; q.scroll_into_view_if_needed(); bx = q.bounding_box(); x, y = bx['x'] + bx['width'] / 2, bx['y'] + bx['height'] / 2
        if touch: pg.touchscreen.tap(x, y)
        else: pg.mouse.click(x, y)
    idle = lambda: pg.wait_for_function('!JJ.G.loading&&!JJ.G.busy', timeout=100000)
    T = {}
    def tch(kind, pts): cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': [{'x': x, 'y': y, 'id': i} for i, (x, y) in pts.items()]})
    ok(pg.locator('#mMenu .btn').count() >= 4, 'menu is up'); tap('text=RUN THE SERIES'); pg.wait_for_selector('#mPick'); tap('#mPick .cast button:nth-child(3)'); pg.wait_for_timeout(300); ok('Wade' in pg.inner_text('#mPick h2'), 'picked Big Wade'); tap("text=THAT'S ME"); pg.wait_for_timeout(200); tap('text=SATURDAY NIGHT'); idle(); pg.wait_for_selector('#mIntro', timeout=60000); ok(J('G.st') == 'grid', 'on the grid'); tap('text=LINE UP'); pg.wait_for_timeout(300); ok(J('G.st') == 'race' and J('RC.phase') == 'count', 'counting down')
    pg.wait_for_function('RC.phase==="go"', timeout=60000); ok(not J('RC.you.on'), 'engine is off at GO')
    for i in range(9):
        if J('RC.you.on'): break
        if touch: tch('touchStart', {2: (w * .8, h * .7)}); tch('touchEnd', {})
        else: pg.keyboard.press('Space')
        pg.wait_for_timeout(420)
    ok(J('RC.you.on'), f'cord pulled {i} times, it runs')
    if touch:
        x0, y0 = w * .25, h * .8; tch('touchStart', {1: (x0, y0)}); pg.wait_for_timeout(3500); v = J('hyp(RC.you.vx,RC.you.vz)'); ok(v > 4, f'thumb held: {v:.1f} m/s'); ok(J('document.getElementById("stick").classList.contains("on")'), 'stick shows'); tch('touchMove', {1: (x0 + 50, y0)}); pg.wait_for_timeout(500); ok(J('RC.in.st') < -.6, f'slide right steers right ({J("RC.in.st"):.2f})'); tch('touchMove', {1: (x0, y0 + 52)}); pg.wait_for_timeout(500); ok(J('RC.in.thr') < -.5, 'pull down brakes'); tch('touchMove', {1: (x0, y0)}); pg.wait_for_timeout(300)
        J('RC.you.items=["oil"];RC.you.spin=0;RC.you.act=null;0'); n0 = J('RC.slk.length+RC.prj.length'); tch('touchStart', {1: (x0, y0), 2: (w * .8, h * .55)}); pg.wait_for_timeout(120); tch('touchMove', {1: (x0, y0), 2: (w * .8, h * .55 + 60)}); pg.wait_for_timeout(200); tch('touchEnd', {2: (w * .8, h * .55 + 60)}); pg.wait_for_timeout(900); ok(J('RC.you.items.length') == 0, 'swipe down drops the oil'); ok(J('RC.in.thr') > .5, 'left thumb still driving')
        J('RC.you.items=["hen"];0'); tch('touchStart', {1: (x0, y0), 2: (w * .8, h * .55)}); pg.wait_for_timeout(90); tch('touchEnd', {2: (w * .8, h * .55)}); pg.wait_for_timeout(700); ok(J('RC.you.items.length') == 0, 'tap throws'); tch('touchCancel', {}); pg.wait_for_timeout(300); ok(J('IN.st.id') is None and J('RC.in.thr') == 0, 'a cancelled touch lets go')
    else:
        pg.keyboard.down('KeyW'); pg.wait_for_timeout(4000); v = J('hyp(RC.you.vx,RC.you.vz)'); ok(v > 4, f'W drives: {v:.1f} m/s'); pg.keyboard.down('KeyD'); pg.wait_for_timeout(500); ok(J('RC.in.st') < -.5, 'D steers right'); pg.keyboard.up('KeyD'); J('RC.you.items=["oil"];0'); pg.keyboard.press('ShiftLeft'); pg.wait_for_timeout(700); ok(J('RC.you.items.length') == 0, 'Shift drops'); J('RC.you.items=["hen"];0'); pg.keyboard.press('Space'); pg.wait_for_timeout(700); ok(J('RC.you.items.length') == 0, 'Space throws')
    tap('#bpause'); pg.wait_for_timeout(400); t0 = J('RC.t'); pg.wait_for_timeout(700); ok(J('G.pause') and J('RC.t') == t0, 'paused'); tap('text=SETTINGS'); pg.wait_for_timeout(300); ok(pg.locator('.opt').count() == 1, 'settings open'); tap('text=DONE'); pg.wait_for_timeout(300); tap('text=BACK TO IT'); pg.wait_for_timeout(900); ok(J('RC.t') > t0, 'running again')
    pg.evaluate("Object.defineProperty(document,'hidden',{value:true,configurable:true});document.dispatchEvent(new Event('visibilitychange'))"); pg.wait_for_timeout(300); ok(J('G.pause'), 'switching away pauses'); pg.evaluate("Object.defineProperty(document,'hidden',{value:false,configurable:true});document.dispatchEvent(new Event('visibilitychange'))"); tap('text=BACK TO IT'); pg.wait_for_timeout(400)
    print('sound', J('SND.ctx?SND.ctx.state:"none"'), 'engines', J('SND.E.length'), 'fps-ish', round(1000 / J('PERF.a'), 1), 'scale', J('R3.scale'))
    # finish it quickly and walk through the shop
    J('JJ.bot(1);G.auto=true;while(G.st==="race"&&RC.t<300)JJ.run(2);G.auto=false;0'); pg.wait_for_selector("text=TO JIMBO'S SHOP", timeout=30000); ok(True, 'results are up'); cash = J('CAR.cash'); tap("text=TO JIMBO'S SHOP"); idle(); pg.wait_for_selector('#mShop', timeout=60000); ok(J('G.st') == 'shop', 'in the shop'); J('CAR.cash=900;UI.shopDraw();0'); tap('.it:nth-child(1)'); pg.wait_for_timeout(500); tap('.it.sel .btn'); pg.wait_for_timeout(600); ok(J('CAR.shelf[0].sold') == 1, 'bought ' + J('CAR.shelf[0].k')); tap('text=REACH IN'); pg.wait_for_timeout(500); ok(J('CAR.bin') == 1, 'reached into the bin'); tap('.tabs button:nth-child(2)'); pg.wait_for_timeout(300)
    if pg.locator('.fx .btn:not([disabled])').count(): tap('.fx .btn:not([disabled])'); pg.wait_for_timeout(400); ok(True, 'mended something')
    tap('.tabs button:nth-child(3)'); pg.wait_for_timeout(300); ok(pg.locator('.it').count() >= 7, 'the pile lists parts'); pg.reload(); pg.wait_for_function('window.JJ&&JJ.ready&&!JJ.G.loading&&!JJ.G.busy&&document.querySelector("#mMenu")', timeout=100000); ok(pg.locator('text=KEEP GOING').count() == 1, 'series was saved'); tap('text=KEEP GOING'); idle(); pg.wait_for_selector('#mShop', timeout=60000); ok(J('CAR.race') == 1 and J('CAR.who') == 'wade', 'back in the shop after a reload'); tap('text=NEXT:'); idle(); pg.wait_for_selector('#mIntro', timeout=60000); ok(J('RC.id') == 'yard', 'race two is the scrapyard')
    print('errors', errs[:6]); print('FAILED: ' + '; '.join(bad) if bad or errs else 'ALL GOOD'); b.close()

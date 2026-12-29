"""Shared helpers for the Foam Friends tests (Playwright + headless Chromium with software WebGL)."""
import asyncio, os, sys, glob, pathlib
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).resolve().parents[1]; OUT = pathlib.Path(os.environ.get('OUT', ROOT / 'test' / 'out')); OUT.mkdir(parents=True, exist_ok=True)
PAGE = ROOT / 'foamfriends.html'
CHROME = os.environ.get('CHROME') or next(iter(glob.glob('/opt/pw-browsers/chromium-*/chrome-linux*/chrome')), None)
SIZES = {'phone': (390, 660, 2, True), 'tallphone': (390, 844, 2, True), 'side': (844, 390, 2, True), 'desk': (1280, 800, 1, False), 'small': (360, 600, 2, True), 'tablet': (820, 1100, 1, True), 'pane': (720, 700, 1, False)}
class Game:
    def __init__(s, size='phone', q='?test', keep=None): s.size, s.q, s.keep = size, q, keep; s.logs = []
    async def __aenter__(s):
        s.pw = await async_playwright().start(); s.b = await s.pw.chromium.launch(executable_path=CHROME, args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        w, h, d, touch = SIZES[s.size]; s.ctx = await s.b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=d, has_touch=touch, is_mobile=touch)
        if s.keep: await s.ctx.add_init_script("if(!localStorage.getItem('foamfriends.v1'))localStorage.setItem('foamfriends.v1'," + repr(s.keep) + ")")
        s.p = await s.ctx.new_page(); s.p.on('console', lambda m: s.logs.append(m.type + ': ' + m.text)); s.p.on('pageerror', lambda e: s.logs.append('PAGEERROR ' + str(e)))
        await s.p.goto(PAGE.as_uri() + s.q); await s.p.wait_for_function('window.FF&&FF.L.w'); await s.p.wait_for_timeout(500); s.touch = touch; s.cdp = await s.ctx.new_cdp_session(s.p); return s
    async def __aexit__(s, *a):
        bad = [l for l in s.logs if 'GL Driver' not in l and 'GPU stall' not in l]; print(s.size, 'log:', bad or 'clean'); await s.b.close(); await s.pw.stop()
    async def shot(s, n): await s.p.screenshot(path=str(OUT / f'{n}.png')); print('shot', n)
    async def js(s, e): return await s.p.evaluate(e)
    async def px(s, x, y): return await s.js(f'FF.cell2px({x},{y})')
    async def ptr(s, kind, x, y):
        if s.touch: await s.cdp.send('Input.dispatchTouchEvent', {'type': {'down': 'touchStart', 'move': 'touchMove', 'up': 'touchEnd'}[kind], 'touchPoints': [] if kind == 'up' else [{'x': x, 'y': y, 'id': 1}]})
        else: await s.cdp.send('Input.dispatchMouseEvent', {'type': {'down': 'mousePressed', 'move': 'mouseMoved', 'up': 'mouseReleased'}[kind], 'x': x, 'y': y, 'button': 'left', 'buttons': 0 if kind == 'up' else 1, 'clickCount': 1})
    async def hold(s, cx, cy, ms, r=0):
        x, y = await s.px(cx, cy); await s.ptr('down', x, y); await s.p.wait_for_timeout(60)
        if r:  # headless frames are slow, so wait for the puddle instead of the clock
            await s.p.wait_for_function(f'!FF.ses.g||FF.ses.g.over||(FF.cup.p&&FF.cup.p.rad>={r})', timeout=30000)
        else: await s.p.wait_for_timeout(ms)
        await s.ptr('up', x, y); await s.p.wait_for_timeout(60)
    async def stroke(s, pts, ms):
        q = [await s.px(*p) for p in pts]; await s.ptr('down', *q[0])
        for a in q[1:]: await s.p.wait_for_timeout(max(8, ms // len(q))); await s.ptr('move', *a)
        await s.p.wait_for_timeout(40); await s.ptr('up', *q[-1]); await s.p.wait_for_timeout(120)
    async def play(s, wob=0.0, slow=1.0, upto=99):
        """Plays the current order with real touch or mouse events, wob = how shaky (in cup radii)."""
        await s.p.wait_for_function('FF.ses&&!FF.ses.busy', timeout=60000)
        for _ in range(40):
            st = await s.js('''()=>{const q=FF.ses;if(!q.d||q.ready)return null;const st=q.d.steps[q.step],i=q.done.findIndex(v=>!v),g=st.subs[i];return{step:q.step,k:g.k,r:g.r,p:g.path?Array.from({length:Math.max(6,Math.ceil(g.path.len/7))},(_,j,n=Math.max(6,Math.ceil(g.path.len/7)))=>g.path.at(j/(n-1)*g.path.len)):[[144+g.x*136,144+g.y*136]],len:g.path?g.path.len:0}}''')
            if not st or st['step'] >= upto: return
            import random; j = lambda p: (p[0] + random.uniform(-wob, wob) * 136, p[1] + random.uniform(-wob, wob) * 136)
            if st['k'] == 'dot': await s.hold(*j(st['p'][0]), 0, st['r'] * 136 * slow * 0.97)
            elif st['k'] == 'tap': await s.hold(*j(st['p'][0]), 60)
            else: await s.stroke([j(p) for p in st['p']], int(max(500, st['len'] * 6))); await s.p.wait_for_function('!FF.ses.g', timeout=30000)

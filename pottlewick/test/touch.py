"""Real touch events through Chrome's own input: taps, swipes, holds, a lost lift-off, every button, rotation, and whole games by tapping.
Usage: python3 test/touch.py <outdir>"""
import sys, pathlib, json
from playwright.sync_api import sync_playwright
HERE = pathlib.Path(__file__).resolve().parent.parent
out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
bad = []
def ok(name, cond, extra=''):
    print(('ok   ' if cond else 'FAIL ') + name, extra); bad.append(name) if not cond else None
XY = """(a)=>{const V=PW.scene.view,[vx,vy]=V.flip?[a[1],a[0]]:a;return [V.ox+(vx*100+50)*V.s,V.oy+(vy*100+50)*V.s]}"""
ST = "()=>{const g=PW.g;return {mode:PW.mode,phase:g&&g.phase,x:g&&g.hero.x,y:g&&g.hero.y,mv:g&&g.hero.moving,lives:g&&g.lives,apples:g&&g.apples,t:g&&g.time}}"
with sync_playwright() as p:
    b = p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    cx = b.new_context(viewport={'width': 390, 'height': 660}, device_scale_factor=1, has_touch=True, is_mobile=True); pg = cx.new_page(); errs = []
    pg.on('console', lambda m: errs.append(m.text) if m.type in ('error', 'warning') else None); pg.on('pageerror', lambda e: errs.append('PAGEERROR ' + str(e) + (e.stack or '')[:300]))
    pg.goto((HERE / 'pottlewick.html').as_uri()); pg.wait_for_function('window.PW && PW.mode==="menu"', timeout=20000)
    cdp = cx.new_cdp_session(pg)
    def T(kind, pts): cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': [{'x': q[0], 'y': q[1], 'id': q[2] if len(q) > 2 else 0} for q in pts]})
    st = lambda: pg.evaluate(ST)
    def tap(c): x, y = pg.evaluate(XY, c); T('touchStart', [(x, y)]); T('touchEnd', [])
    def start(lv):
        pg.evaluate('PW.menu()'); pg.locator(f'.lv.{lv}').tap(); pg.locator('[data-do=go]').tap(); pg.wait_for_timeout(120)
    # quiet garden for the movement checks: he stands still far away
    calm = "PW.g.man.wait=1e9;PW.g.L.showSight"
    start('easy'); pg.evaluate(calm)
    tap([2, 0]); pg.wait_for_timeout(900); s = st(); ok('tap walks to the square', (s['x'], s['y']) == (2, 0), str(s))
    tap([0, 0]); pg.wait_for_timeout(900)
    x, y = 200, 420
    T('touchStart', [(x, y)]); T('touchMove', [(x, y + 16)]); T('touchMove', [(x, y + 40)]); T('touchEnd', []); pg.wait_for_timeout(700); s = st(); ok('quick swipe moves one square', (s['x'], s['y']) == (0, 1), str(s))
    T('touchStart', [(x, y)]); T('touchMove', [(x, y + 40)]); pg.wait_for_timeout(700); s = st(); ok('swipe and hold keeps going', s['y'] >= 3, str(s)); pg.screenshot(path=str(out / 'hold.png'))
    T('touchMove', [(x + 50, y + 44)]); pg.wait_for_timeout(560); s = st(); ok('push another way to turn', s['x'] >= 1 and s['y'] == 3, str(s)); T('touchEnd', []); pg.wait_for_timeout(500); a = st(); pg.wait_for_timeout(400); c = st(); ok('letting go stops', (a['x'], a['y']) == (c['x'], c['y']) and not c['mv'])
    # a finger whose lift-off never arrives
    T('touchStart', [(x, y)]); T('touchMove', [(x - 50, y)]); pg.evaluate("dispatchEvent(new Event('blur'))"); pg.wait_for_timeout(700); a = st(); pg.wait_for_timeout(300); c = st(); ok('lost lift-off does not stick', (a['x'], a['y']) == (c['x'], c['y'])); T('touchEnd', [])
    tap([1, 0]); pg.wait_for_timeout(1500); s = st(); ok('taps still work afterwards', (s['x'], s['y']) == (1, 0), str(s))
    # buttons
    pg.locator('#bPause').tap(); ok('pause opens', st()['mode'] == 'paused'); t0 = st()['t']; pg.wait_for_timeout(300); ok('time stops while paused', st()['t'] == t0); pg.screenshot(path=str(out / 'pause.png'))
    pg.locator('[data-do=how]').tap(); pg.wait_for_timeout(350); pg.screenshot(path=str(out / 'how.png')); pg.locator('[data-do=ok]').tap(); ok('how to play returns to pause', st()['mode'] == 'paused'); pg.locator('[data-do=go]').tap(); ok('keep playing', st()['mode'] == 'play')
    pg.locator('#bMute').tap(); ok('mute', pg.evaluate('PW.sound.muted') is True); pg.locator('#bMute').tap(); ok('sound back on', pg.evaluate('PW.sound.muted') is False and pg.evaluate('PW.sound.state') == 'running', pg.evaluate('PW.sound.state'))
    pg.locator('#bAgain').tap(); pg.wait_for_timeout(320); pg.screenshot(path=str(out / 'again.png')); ok('restart asks first', st()['mode'] == 'paused'); pg.locator('[data-do=yes]').tap(); s = st(); ok('restart starts over', s['mode'] == 'play' and s['x'] == 0 and s['y'] == 0 and s['t'] < 0.5, str(s))
    # rotate in the middle of a game
    tap([2, 0]); pg.wait_for_timeout(700); pg.set_viewport_size({'width': 660, 'height': 390}); pg.wait_for_timeout(400); a = st(); tap([0, 0]); pg.wait_for_timeout(900); s = st(); ok('turning the phone keeps the game', (a['x'], a['y']) == (2, 0) and (s['x'], s['y']) == (0, 0), str(a)); pg.screenshot(path=str(out / 'turned.png'))
    T('touchStart', [(330, 200)]); T('touchMove', [(372, 200)]); T('touchEnd', []); pg.wait_for_timeout(500); h = pg.evaluate("(()=>{const V=PW.scene.view,h=PW.g.hero;return V.flip?[h.y,h.x]:[h.x,h.y]})()"); ok('swipe right still goes right on the turned phone', h == [1, 0], str(h)); pg.set_viewport_size({'width': 390, 'height': 660}); pg.wait_for_timeout(300)

    # whole games, tapping squares like a player who can see the route
    BOT = open(HERE / 'test' / 'tapbot.js').read()
    for lv in ('easy', 'medium', 'hard'):
        won = False
        for tries in range(3):
            start(lv); pg.evaluate(BOT)
            for i in range(900):
                q = pg.evaluate('window.nextTap()')
                if q == 'riddle': pg.wait_for_timeout(350); pg.screenshot(path=str(out / f'{lv}-riddle.png')); pg.locator(f'[data-o={pg.evaluate("PW.core.RIDDLES.find(r=>r.q===document.getElementById(`q`).textContent).a")}]').tap(); pg.wait_for_timeout(1300); continue
                if q == 'end': break
                if q: tap(q)
                pg.wait_for_timeout(110)
            pg.wait_for_timeout(1300); r = pg.evaluate('({w:PW.g.phase,t:PW.g.time,l:PW.g.lives,a:PW.g.apples,c:PW.g.caught})'); print('     ', lv, r); pg.screenshot(path=str(out / f'{lv}-end-{r["w"]}.png'))
            if r['w'] == 'win': won = True; break
        ok(lv + ' can be won by tapping', won)
    pg.evaluate('PW.menu()'); pg.wait_for_timeout(400); pg.screenshot(path=str(out / 'menu-stars.png'))
    ok('no console errors', not errs, str(errs[:4])); b.close()
print('FAILED: ' + ', '.join(bad) if bad else 'all passed'); sys.exit(1 if bad else 0)

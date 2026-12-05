"""Real touch events (CDP) on a phone viewport: long hold, multi-touch shove, release, re-grab."""
import sys, os, json
sys.argv = [sys.argv[0], 'none']
HERE = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(HERE, 'shot.py')).read().split('srv = serve()')[0].replace("os.path.abspath(__file__)", repr(os.path.join(HERE, 'shot.py')))
exec(src)
srv = serve()
def st(pg): return pg.evaluate('DB.IN.update(), ({id: DB.IN.joy.id, thr: +DB.IN.thr.toFixed(2), steer: +DB.IN.steer.toFixed(2), sp: +Math.hypot(DB.G.player.vx, DB.G.player.vz).toFixed(2), x:+DB.G.player.x.toFixed(2), z:+DB.G.player.z.toFixed(2), phase: DB.G.phase})')
with sync_playwright() as p:
    b = launch(p); pg, logs = page_for(b, 390, 844, mobile=True)
    pg.evaluate('DB.setQuality(0)')
    pg.tap('#playBtn'); pg.wait_for_timeout(300)
    pg.evaluate('DB.skipLine()'); pg.wait_for_timeout(500)
    cdp = pg.context.new_cdp_session(pg)
    T = lambda typ, pts: cdp.send('Input.dispatchTouchEvent', {'type': typ, 'touchPoints': pts})
    def finger(i, x, y): return {'x': x, 'y': y, 'id': i, 'radiusX': 5, 'radiusY': 5, 'force': 1}
    pg.evaluate("""['pointerdown','pointerup','pointercancel','lostpointercapture'].forEach(t=>addEventListener(t,e=>{(window.__ev=window.__ev||[]).push(t+':'+e.pointerId)},true))""")
    ok = True
    def check(name, cond, s):
        global ok
        print(('PASS ' if cond else 'FAIL ') + name, s); ok = ok and cond
    # CDP: touchStart/touchMove list all active points; touchEnd lists the points that lift
    T('touchStart', [finger(1, 100, 650)]); T('touchMove', [finger(1, 100, 590)]); pg.wait_for_timeout(1700)
    s = st(pg); check('hold still 1.7 s keeps pushing', s['id'] is not None and s['thr'] == 1, s)
    T('touchStart', [finger(1, 100, 590), finger(2, 300, 500)]); T('touchEnd', [finger(2, 300, 500)]); pg.wait_for_timeout(150)
    s = st(pg); check('shove tap with second finger keeps the stick', s['id'] is not None and s['thr'] == 1 and pg.evaluate('DB.G.player.lungeCd>0'), s)
    T('touchEnd', [finger(1, 100, 590)]); pg.wait_for_timeout(100)
    s = st(pg); check('lift releases the stick', s['id'] is None and s['thr'] == 0, s)
    # app switch with a thumb on the stick: no touchend ever arrives
    T('touchStart', [finger(3, 120, 700)]); T('touchMove', [finger(3, 120, 640)]); pg.wait_for_timeout(100)
    pg.evaluate("Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'));window.dispatchEvent(new Event('blur'))")
    pg.evaluate("Object.defineProperty(document,'hidden',{configurable:true,get:()=>false});document.dispatchEvent(new Event('visibilitychange'));togglePause(false)"); pg.wait_for_timeout(150)
    s = st(pg); check('back from app switch: stick released', s['id'] is None and s['thr'] == 0, s)
    T('touchStart', [finger(4, 140, 720)]); T('touchMove', [finger(4, 200, 720)]); pg.wait_for_timeout(150)
    s = st(pg); check('new touch after app switch steers', s['steer'] > 0.5, s)
    # a lost pointer with no visibility change: a new left touch must take over
    pg.evaluate("DB.IN.joy.id = 999; DB.IN.joy.ox = 100; DB.IN.joy.oy = 700; DB.IN.joy.x = 100; DB.IN.joy.y = 640")
    T('touchStart', [finger(4, 200, 720), finger(5, 120, 700)]); T('touchMove', [finger(4, 200, 720), finger(5, 60, 700)]); pg.wait_for_timeout(150)
    s = st(pg); check('stale pointer: new touch takes the stick', s['steer'] < -0.5 and s['thr'] == 0, s)
    T('touchEnd', [finger(4, 200, 720), finger(5, 60, 700)]); pg.wait_for_timeout(100)
    T('touchStart', [finger(6, 120, 700)]); T('touchMove', [finger(6, 120, 640)]); pg.wait_for_timeout(100)
    pg.evaluate('togglePause(true)'); pg.wait_for_timeout(100)
    s = st(pg); check('pause drops the stick', s['id'] is None and s['thr'] == 0, s)
    T('touchEnd', [finger(6, 120, 640)]); pg.evaluate('togglePause(false)')
    print('ALL PASS' if ok else 'SOME FAILED')
    errs(logs); b.close()
srv.shutdown()

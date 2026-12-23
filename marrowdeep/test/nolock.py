"""A viewer that never lets the page hold the mouse: aiming, firing and turning at the edges must still work."""
import sys, os, json, time
sys.argv = sys.argv[:1]
import shot as T
from playwright.sync_api import sync_playwright
bad = 0
def ck(n, ok, i=''):
    global bad; bad += not ok; print(('PASS ' if ok else 'FAIL ') + n, i)
with sync_playwright() as p:
    b = T.launch(p)
    for how in ('reject', 'throw', 'missing'):
        ctx = b.new_context(viewport={'width': 480, 'height': 300}); pg = ctx.new_page(); logs = []; pg.on('pageerror', lambda e: logs.append(str(e)))
        ctx.add_init_script({'reject': "HTMLCanvasElement.prototype.requestPointerLock=function(){setTimeout(()=>document.dispatchEvent(new Event('pointerlockerror')),5);return Promise.reject(new DOMException('sandboxed','SecurityError'))}", 'throw': "HTMLCanvasElement.prototype.requestPointerLock=function(){throw new Error('no')}", 'missing': "HTMLCanvasElement.prototype.requestPointerLock=undefined"}[how])
        pg.goto(f'http://127.0.0.1:{T.PORT}/marrowdeep.html?q=low', wait_until='load'); J = lambda s: pg.evaluate('MD.eval(' + json.dumps(s) + ')')
        while not pg.evaluate('!!(window.MD && MD.ready)'): time.sleep(.2)
        pg.mouse.move(200, 150); pg.click('#newB'); t0 = time.time()
        while J('G.state') != 'play' and time.time() - t0 < 40: time.sleep(.1)
        time.sleep(.6); ck(how + ': falls back', J('INPUT.free===true') and J('G.state') == 'play', J('G.state')); pg.mouse.move(240, 150); time.sleep(.5); y0 = J('PL.yaw'); pg.mouse.move(300, 150, steps=3); time.sleep(.6); ck(how + ': moving aims', abs(J('PL.yaw') - y0) > .03, round(J('PL.yaw') - y0, 3)); m = J('KIT.mag[0]'); pg.mouse.down(); time.sleep(.5); pg.mouse.up(); time.sleep(.2); ck(how + ': click fires', J('KIT.mag[0]') < m); pg.mouse.move(476, 150); time.sleep(.6); y1 = J('PL.yaw'); time.sleep(1.2); ck(how + ': the edge keeps turning', abs(J('PL.yaw') - y1) > .15, round(J('PL.yaw') - y1, 2)); pg.keyboard.press('Escape'); time.sleep(.4); ck(how + ': Esc pauses', J('G.state') == 'pause'); pg.click('#resB'); time.sleep(.4); ck(how + ': resume', J('G.state') == 'play'); ck(how + ': no errors', not logs, logs[:2]); ctx.close()
    b.close()
print('failed:', bad)

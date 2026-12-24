"""Quick look at the real page (no test hooks): boots, menu, start, aim, fire, pause. usage: python3 test/real0.py"""
import sys, json, time
sys.argv = sys.argv[:1]
import shot as T
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = T.launch(p); pg = b.new_context(viewport={'width': 800, 'height': 450}).new_page(); logs = []; pg.set_default_timeout(120000)
    pg.on('console', lambda m: logs.append(f'[{m.type}] {m.text}')); pg.on('pageerror', lambda e: logs.append(f'[pageerror] {e}')); J = lambda s: pg.evaluate('SF.eval(' + json.dumps(s) + ')'); t0 = time.time()
    pg.goto(f'http://127.0.0.1:{T.PORT}/space-gunner.html?q=low', wait_until='load')
    while not pg.evaluate('!!(window.SF && SF.ready)') and time.time() - t0 < 200: time.sleep(.3)
    print('ready', round(time.time() - t0, 1), 's; menu visible', pg.is_visible('#menu')); pg.click('#newB'); t1 = time.time()
    while not pg.is_visible('#goB') and time.time() - t1 < 200: time.sleep(.3)
    print('briefing ready', round(time.time() - t1, 1), 's'); pg.screenshot(path=T.OUT + '/r_brief.png'); pg.click('#goB'); time.sleep(2); print('state', J('G.state'), 'sound', J('SND.ac?SND.ac.state:0'))
    pg.mouse.move(500, 200); time.sleep(.5); print('aim', J('[AIM.x.toFixed(2),AIM.y.toFixed(2)]')); n = J('G.stats.shots'); pg.mouse.down(); time.sleep(2); pg.mouse.up(); print('shots', J('G.stats.shots') - n, 'frames in total', J('frameNo')); pg.keyboard.press('Escape'); time.sleep(.6); print('pause', J('G.state'), pg.is_visible('#pause')); pg.screenshot(path=T.OUT + '/r_pause.png'); pg.click('#resumeB'); time.sleep(.5); print('back', J('G.state')); T.errs(logs); b.close()

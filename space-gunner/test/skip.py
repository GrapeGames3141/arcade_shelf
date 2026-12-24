"""The mission page by mouse: open all missions, start the third, play a little. usage: python3 test/skip.py"""
import sys, json, time
sys.argv = sys.argv[:1]
import shot as T
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = T.launch(p); pg = b.new_context(viewport={'width': 1280, 'height': 720}).new_page(); logs = []; pg.set_default_timeout(120000)
    pg.on('console', lambda m: logs.append(f'[{m.type}] {m.text}')); pg.on('pageerror', lambda e: logs.append(f'[pageerror] {e}')); J = lambda s: pg.evaluate('SF.eval(' + json.dumps(s) + ')'); t0 = time.time()
    pg.goto(f'http://127.0.0.1:{T.PORT}/space-gunner.html?q=low', wait_until='load')
    while not pg.evaluate('!!(window.SF && SF.ready)') and time.time() - t0 < 200: time.sleep(.3)
    pg.click('#misBt'); time.sleep(.5); pg.screenshot(path=T.OUT + '/k_m0.png'); pg.click('#misAll'); time.sleep(.5); pg.screenshot(path=T.OUT + '/k_m1.png'); pg.click('#misB .mc:nth-child(3)'); t1 = time.time()
    while not pg.is_visible('#goB') and time.time() - t1 < 250: time.sleep(.3)
    print('briefing ready', round(time.time() - t1, 1), 's'); pg.screenshot(path=T.OUT + '/k_b.png'); pg.click('#goB'); time.sleep(8); print('state', J('G.state'), J('JSON.stringify({m:G.m,sc:G.score,n:UP.n,have:UP.have})')); pg.screenshot(path=T.OUT + '/k_p.png'); T.errs(logs); b.close()

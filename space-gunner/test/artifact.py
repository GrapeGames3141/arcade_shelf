"""Writes a copy of space-gunner.html for a private claude.ai artifact (no Arcade Shelf link), then checks it in a locked-down frame: no storage.
usage: python3 test/artifact.py <out folder> [--quick]"""
import re, sys, os, json, time
out = sys.argv[1]; quick = '--quick' in sys.argv; sys.argv = sys.argv[:1]; here = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
s = open(os.path.join(here, 'space-gunner.html'), encoding='utf-8').read()
s, n = re.subn(r'<button type="button" class="go alt" data-arcade-home[^>]*>ARCADE SHELF</button>', '', s); assert n == 2, n
s = s.replace('<title>Space Gunner</title>', '<title>Space Gunner</title>\n<meta name="claude:search" content="Space Gunner is an on-rails space battle game that runs in the browser. You work the last gun on a frigate while the ship flies herself: lasers, a lance, brace shields, upgrade cards and weak points on enemy warships, with missiles you can shoot down and gunports you can close. Four missions under nebulas modelled on Webb telescope photos. Mouse, touch or gamepad. Rail shooter, gunner, arcade, sci-fi.">', 1); assert 'claude:search' in s
s = s.replace('<script>', "<script>try{for(const k of Object.keys(localStorage))if(k.startsWith('starboardnine.')&&localStorage.getItem('starfighter.'+k.slice(14))===null)localStorage.setItem('starfighter.'+k.slice(14),localStorage.getItem(k))}catch(e){}</script>\n<script>", 1)  # the first build of this page saved under the old name
os.makedirs(out, exist_ok=True); open(os.path.join(out, 'index.html'), 'w', encoding='utf-8').write(s); print('wrote', len(s.encode()))
import shot as T
from playwright.sync_api import sync_playwright
open(os.path.join(T.OUT, '_a.html'), 'w', encoding='utf-8').write(s); open(os.path.join(T.OUT, '_frame.html'), 'w').write('<!DOCTYPE html><body style="margin:0"><iframe sandbox="allow-scripts" src="_a.html" style="border:0;width:100vw;height:100vh"></iframe>')
bad = 0
def ck(n, ok, i=''):
    global bad; bad += not ok; print(('PASS ' if ok else 'FAIL ') + n, i)
with sync_playwright() as p:
    b = T.launch(p); pg = b.new_context(viewport={'width': 640, 'height': 380}).new_page(); logs = []; pg.on('pageerror', lambda e: logs.append(str(e))); pg.on('console', lambda m: logs.append(m.text) if m.type == 'error' and '404' not in m.text else None)
    pg.goto(f'http://127.0.0.1:{T.PORT}/test/out/_frame.html'); f = pg.frame_locator('iframe'); fr = [x for x in pg.frames if x != pg.main_frame][0]; J = lambda e: fr.evaluate('SF.eval(' + json.dumps(e) + ')'); t0 = time.time()
    while not fr.evaluate('!!(window.SF && SF.ready)') and time.time() - t0 < 200: time.sleep(.3)
    ck('boots in a locked-down frame', fr.evaluate('!!(window.SF && SF.ready)'), [round(time.time() - t0, 1), logs[:3]]); ck('no storage there', fr.evaluate("(()=>{try{localStorage.length;return false}catch(e){return true}})()")); ck('no Arcade Shelf button', fr.evaluate("!document.querySelector('[data-arcade-home]')"))
    f.locator('#newB').click(); t0 = time.time()
    while not fr.evaluate("!document.getElementById('goB').classList.contains('hidden')") and time.time() - t0 < 200: time.sleep(.3)
    f.locator('#goB').click(); time.sleep(1); ck('plays', J('G.state') == 'play', round(time.time() - t0, 1)); pg.mouse.move(420, 120); time.sleep(.6); ck('the mouse aims', abs(J('AIM.x') - (420 / 640 * 2 - 1)) < .05, J('AIM.x')); n = J('G.stats.shots'); pg.mouse.down(); time.sleep(1.5); pg.mouse.up(); ck('fires', J('G.stats.shots') > n)
    if not quick:
        pg.keyboard.press('Escape'); time.sleep(.5); ck('Esc pauses', J('G.state') == 'pause'); f.locator('#quitB').click(); time.sleep(.6); ck('continue is offered in the same visit', fr.evaluate("!document.getElementById('contB').classList.contains('hidden')")); f.locator('#contB').click(); t0 = time.time()
        while J('G.state') != 'play' and time.time() - t0 < 100:
            if fr.evaluate("!document.getElementById('goB').classList.contains('hidden')&&!document.getElementById('brief').classList.contains('hidden')"): f.locator('#goB').click()
            time.sleep(.3)
        ck('and continues there', J('G.state') == 'play')
    ck('no errors', not logs, logs[:4]); b.close()
print('failed:', bad)

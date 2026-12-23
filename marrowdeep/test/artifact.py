"""Writes a copy of marrowdeep.html for a claude.ai artifact (no Arcade Shelf link), then plays it in a locked-down frame:
no storage, no mouse capture. usage: python test/artifact.py <out folder>"""
import re, sys, os, json, time
out = sys.argv[1]; sys.argv = sys.argv[:1]; here = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
s = open(os.path.join(here, 'marrowdeep.html'), encoding='utf-8').read()
s, n = re.subn(r'<button type="button" class="go alt" data-arcade-home[^>]*>ARCADE SHELF</button>', '', s); assert n == 2, n
s = s.replace('<title>Marrowdeep</title>', '<title>Marrowdeep</title>\n<meta name="claude:search" content="Marrowdeep is a first-person alien horror shooter that runs in the browser. You fight down through a drilling station on an ice moon with a lamp, a ping and five upgradable guns, over five levels with a boss each. Dark corridors, a violet cornfield, ice tunnels, flesh caves and a snowstorm. Mouse and keyboard, touch or gamepad. Survival horror, FPS, monsters, Ashgrove-like.">', 1); assert 'claude:search' in s
os.makedirs(out, exist_ok=True); open(os.path.join(out, 'index.html'), 'w', encoding='utf-8').write(s); print('wrote', len(s))
import shot as T
from playwright.sync_api import sync_playwright
os.makedirs(T.OUT, exist_ok=True); open(os.path.join(T.OUT, '_a.html'), 'w', encoding='utf-8').write(s); open(os.path.join(T.OUT, '_frame.html'), 'w').write('<!DOCTYPE html><body style="margin:0"><iframe sandbox="allow-scripts" src="_a.html" style="border:0;width:100vw;height:100vh"></iframe>')
bad = 0
def ck(n, ok, i=''):
    global bad; bad += not ok; print(('PASS ' if ok else 'FAIL ') + n, i)
with sync_playwright() as p:
    b = T.launch(p); pg = b.new_context(viewport={'width': 640, 'height': 400}).new_page(); logs = []; pg.on('pageerror', lambda e: logs.append(str(e))); pg.on('console', lambda m: logs.append(m.text) if m.type == 'error' and '404' not in m.text and 'Blocked pointer lock' not in m.text else None)
    pg.goto(f'http://127.0.0.1:{T.PORT}/test/out/_frame.html'); f = pg.frame_locator('iframe'); fr = [x for x in pg.frames if x != pg.main_frame][0]; J = lambda e: fr.evaluate('MD.eval(' + json.dumps(e) + ')'); t0 = time.time()
    while not fr.evaluate('!!(window.MD && MD.ready)') and time.time() - t0 < 80: time.sleep(.3)
    ck('boots in a locked-down frame', fr.evaluate('!!(window.MD && MD.ready)'), logs[:3]); ck('no storage there', fr.evaluate("(()=>{try{localStorage.length;return false}catch(e){return true}})()"))
    J("QI=0;1"); f.locator('#newB').click(); t0 = time.time()
    while J('G.state') != 'play' and time.time() - t0 < 50: time.sleep(.2)
    ck('plays', J('G.state') == 'play'); time.sleep(1); pg.mouse.move(300, 200); time.sleep(.3); y = J('PL.yaw'); pg.mouse.move(380, 200, steps=4); time.sleep(.8); ck('mouse aims without capture', abs(J('PL.yaw') - y) > .03); m = J('KIT.mag[0]'); pg.mouse.down(); time.sleep(.6); pg.mouse.up(); time.sleep(.3); ck('fires', J('KIT.mag[0]') < m)
    J("PL.p=[10.6,0,12];checkpoint();1"); pg.keyboard.press('Escape'); time.sleep(.4); f.locator('#quitB').click(); time.sleep(.6); ck('continue is offered in the same visit', fr.evaluate("!document.getElementById('contB').classList.contains('hidden')")); f.locator('#contB').click(); t0 = time.time()
    while J('G.state') != 'play' and time.time() - t0 < 50: time.sleep(.2)
    ck('and continues there', J('G.state') == 'play' and abs(J('PL.p[2]') - 12) < 1.5, J('PL.p')); ck('no Arcade Shelf button', fr.evaluate("!document.querySelector('[data-arcade-home]')")); ck('no errors', not logs, logs[:4]); b.close()
print('failed:', bad)

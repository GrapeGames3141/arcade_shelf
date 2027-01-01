"""Writes a copy of jimbosjamboree.html for a claude.ai artifact, then plays it in a locked-down frame with no storage.
usage: python test/artifact.py <out folder>"""
import sys, os, time, threading, http.server, functools
from playwright.sync_api import sync_playwright
out = sys.argv[1]; R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); s = open(R + '/jimbosjamboree.html', encoding='utf-8').read(); T = "<title>Jimbo's Jamboree</title>"; assert T in s
s = s.replace(T, T + '\n<meta name="claude:search" content="Jimbo\'s Jamboree is a riding lawnmower racing game that runs in the browser. You race eight rusty mowers through a hayfield and a scrapyard, throw junk such as chicken crates, beehives, potatoes and used oil at rivals, and bolt odd parts onto your mower in a junk shop between races. Gritty realistic 3D look with redneck humor. Kart racer with items and upgrades. Keyboard, touch or gamepad.">', 1)
os.makedirs(out, exist_ok=True); open(out + '/index.html', 'w', encoding='utf-8', newline='\n').write(s); print('wrote', len(s.encode()), 'bytes'); open(out + '/_frame.html', 'w').write('<!DOCTYPE html><body style="margin:0"><iframe sandbox="allow-scripts" src="index.html?q=low" style="border:0;width:100vw;height:100vh"></iframe>')
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 9666), functools.partial(H, directory=out)); threading.Thread(target=srv.serve_forever, daemon=True).start(); bad = []
def ck(n, ok): print(('ok   ' if ok else 'FAIL ') + n); None if ok else bad.append(n)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']); pg = b.new_page(viewport={'width': 640, 'height': 400}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:300])); pg.on('console', lambda m: errs.append(m.text[:300]) if m.type == 'error' and '404' not in m.text else None); pg.goto('http://127.0.0.1:9666/_frame.html'); fr = [f for f in pg.frames if f != pg.main_frame][0]; t = time.time()
    while time.time() - t < 90 and not fr.evaluate('!!(window.JJ&&JJ.ready&&!JJ.G.loading&&!JJ.G.busy&&document.querySelector("#mMenu"))'): time.sleep(.3)
    J = lambda e: fr.evaluate('(s)=>JJ.eval(s)', e); ck('starts in a locked-down frame', J('G.st') == 'menu'); ck('there is no storage there', fr.evaluate("(()=>{try{localStorage.length;return false}catch(e){return true}})()")); fr.click('text=RUN THE SERIES'); fr.click("text=THAT'S ME"); fr.click('text=SUNDAY DRIVE'); fr.wait_for_selector('#mIntro', timeout=60000); fr.click('text=LINE UP'); fr.wait_for_function('JJ.eval("RC.phase")==="go"', timeout=60000)
    for _ in range(6): pg.keyboard.press('Space'); time.sleep(.4)
    pg.keyboard.down('KeyW'); time.sleep(4); pg.keyboard.up('KeyW'); ck('drives', J('hyp(RC.you.vx,RC.you.vz)') > 3); J('JJ.bot(1);G.auto=true;while(G.st==="race"&&RC.t<300)JJ.run(2);G.auto=false;0'); fr.click("text=TO JIMBO'S SHOP"); fr.wait_for_selector('#mShop', timeout=60000); ck('reaches the shop', J('G.st') == 'shop'); fr.click('.tabs button:nth-child(3)'); J('G.menu();0'); fr.wait_for_selector('text=KEEP GOING', timeout=60000); ck('keeps the series for this visit', True); ck('no errors ' + str(errs[:3]), not errs); b.close()
os.remove(out + '/_frame.html'); print('FAILED ' + ', '.join(bad) if bad else 'ALL GOOD')

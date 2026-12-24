"""Writes a copy of splatcraft.html for a claude.ai artifact (no Arcade Shelf button, files saved the way that place allows),
then plays that copy in a locked-down frame: no storage, no mouse capture.   usage: python3 test/artifact.py <out folder>"""
import http.server, json, os, re, sys, tempfile, threading, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sc import *
out = sys.argv[1]; s = open(os.path.join(HERE, 'splatcraft.html'), encoding='utf-8').read()
s, n = re.subn(r'<button class="btn" type="button" data-arcade-home[^>]*>.*?Arcade Shelf</button>', '', s); assert n == 1, n
s = s.replace('<title>Splatcraft</title>', '<title>Splatcraft</title>\n<meta name="claude:search" content="Splatcraft is a first-person survival and building game that runs in the browser. You dig, shape and build in an endless, smooth, hand-painted world with no blocks, gather and craft from flint to ember, fight creatures that climb out of the ground at night, wake three elders and go down to the Heart. Mouse and keyboard, touch or gamepad. Like Minecraft without cubes: sandbox, open world, crafting, survival.">', 1); assert 'claude:search' in s
a = "const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'Splatcraft ' + n + '.world';"; assert a in s
s = s.replace("let b = new Blob([toText(s)], { type: 'application/json' }),", "const dl = window.claude && claude.use ? await claude.use('downloads') : null; if (dl) { try { await dl.save({ filename: 'Splatcraft ' + ((s.name || 'world').replace(/[^\\p{L}\\p{N} _-]/gu, '').trim() || 'world') + '.json', data: new Blob([toText(s)], { type: 'application/json' }) }); } catch (e) { console.warn('file: ' + (e && e.code)); } return; } let b = new Blob([toText(s)], { type: 'application/json' }),", 1); assert "claude.use('downloads')" in s
os.makedirs(out, exist_ok=True); open(os.path.join(out, 'index.html'), 'w', encoding='utf-8', newline='\n').write(s); print('wrote', len(s.encode('utf-8')), 'bytes')
# the copy that is played also shows its insides to this test; the published one does not
d = tempfile.mkdtemp(); t = s.replace('if (TEST) window.SC =', 'window.SC =', 1); assert t != s; open(d + '/_a.html', 'w', encoding='utf-8').write(t); open(d + '/_frame.html', 'w').write('<!DOCTYPE html><body style="margin:0"><iframe sandbox="allow-scripts" src="_a.html" style="border:0;width:100vw;height:100vh"></iframe>')
class H(http.server.SimpleHTTPRequestHandler):
    def __init__(s, *a, **k): super().__init__(*a, directory=d, **k)
    def log_message(s, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
bad = 0
def ck(n, ok, i=''):
    global bad; bad += not ok; print(('PASS ' if ok else 'FAIL ') + n, i)
P = Page(720, 450, url=f'http://127.0.0.1:{srv.server_port}/_frame.html', live=True); p = P.p; fr = [f for f in p.frames if f != p.main_frame][0]; f = p.frame_locator('iframe'); J = lambda e: fr.evaluate('s=>SC.eval(s)', e)
def wait(e, secs=150):
    t0 = time.time()
    while time.time() - t0 < secs:
        try:
            if fr.evaluate(e): return True
        except Exception: pass
        time.sleep(.3)
    return False
ck('reaches the title', wait("!!document.querySelector('.scr.title')")); ck('no storage there', fr.evaluate("(()=>{try{localStorage.length;return false}catch(e){return true}})()") and not fr.evaluate('SC.DB.ok')); ck('background workers run there', J('ST.ws.length') > 0, J('ST.ws.length'))
ck('no Arcade Shelf button', fr.evaluate("!document.querySelector('[data-arcade-home]')")); J("setQuality('low');1"); p.screenshot(path=SHOTS + '/art0.png')
f.locator('text=New world').first.click(); time.sleep(.5); f.locator('text=Begin').click(); ck('starts a world', wait("!SC.LOADING && !document.querySelector('.scr') && !SC.G.demo")); time.sleep(1); p.mouse.click(360, 225); time.sleep(1); p.mouse.move(300, 220); time.sleep(.3); y = J('G.P.yaw'); p.mouse.move(420, 220, steps=5); time.sleep(1); ck('the mouse looks without being held', abs(J('G.P.yaw') - y) > .03, round(J('G.P.yaw') - y, 3))
z = J('[G.P.x,G.P.z]'); p.keyboard.down('KeyW'); time.sleep(3); p.keyboard.up('KeyW'); w = J('[G.P.x,G.P.z]'); ck('walks', abs(w[0] - z[0]) + abs(w[1] - z[1]) > .8, [round(v, 1) for v in z + w]); e0 = J('G.stat.dug||0'); J('G.P.pitch=-1.2;1'); p.mouse.down(); time.sleep(4); p.mouse.up(); ck('digs', (J('G.stat.dug||0') or 0) > e0, J('G.stat.dug')); p.screenshot(path=SHOTS + '/art1.png')
p.keyboard.press('Tab'); time.sleep(.8); ck('bag opens', fr.evaluate("!!document.querySelector('.gridw')")); p.keyboard.press('Tab'); time.sleep(.6); p.keyboard.press('Escape'); time.sleep(.8); f.locator('text=Save and leave').click(); ck('leaves', wait("!!document.querySelector('.scr.title')", 60)); time.sleep(1); ck('the world is still there in the same visit', fr.evaluate("/Continue/.test(document.querySelector('.scr.title').textContent)")); f.locator('text=Continue').first.click(); ck('and continues', wait("!SC.LOADING && !document.querySelector('.scr') && !SC.G.demo")); ck('the hole is still dug', J('G.stat.dug') > e0)
errs = [l for l in P.logs if l.startswith(('error', 'PAGEERROR')) and not re.search('pointer lock|404', l, re.I)]; ck('no errors', not errs, errs[:4]); P.b.close(); P.pw.stop(); srv.shutdown(); print('failed:', bad)

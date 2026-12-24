"""The page as a player gets it: no test flags, its own animation loop, first visit; then again inside a locked-down frame
(no storage, no gamepads), as the claude.ai viewer may do: python test/live.py [folder for the claude.ai copy]"""
import sys, os, json, re, importlib.util, threading, http.server, socketserver
out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), 'out'); sys.argv = sys.argv[:1]
spec = importlib.util.spec_from_file_location('shot', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'shot.py')); S = importlib.util.module_from_spec(spec); spec.loader.exec_module(S)
from playwright.sync_api import sync_playwright
html = open(os.path.join(S.ROOT, 'slashandburn.html'), encoding='utf-8').read(); copy = re.sub(r'<button type="button" class="btn" data-arcade-home[^>]*>ARCADE SHELF</button>', '', html); copy = copy.replace('</title>', '</title>\n<meta name="claude:search" content="Slash and Burn, a browser action game seen from above. You cut an overgrown cul-de-sac with a scythe, let the cuttings dry and set fire to them with a weed burner, fight snapping plants in waves, kill four roots, pick upgrade cards and face a living hedge maze with a bull inside. Mouse, gamepad and phone thumbs.">', 1); assert copy.count('data-arcade-home') == 0
os.makedirs(out, exist_ok=True); open(os.path.join(out, 'index.html'), 'w', encoding='utf-8', newline='\n').write(copy); bad = []
def ok(n, v, x=''): print(('ok   ' if v else 'FAIL ') + n, x); (None if v else bad.append(n))
class H(http.server.BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def do_GET(self):
        b = copy.encode() if self.path.startswith('/game') else b'<body style="margin:0;background:#333"><iframe sandbox="allow-scripts allow-pointer-lock" src="/game?q=low&scale=.35" style="border:0;width:100vw;height:100vh"></iframe>'
        self.send_response(200); self.send_header('Content-Type', 'text/html; charset=utf-8'); self.send_header('Permissions-Policy', 'gamepad=()'); self.send_header('Content-Length', str(len(b))); self.end_headers(); self.wfile.write(b)
srv = socketserver.ThreadingTCPServer(('127.0.0.1', 0), H); threading.Thread(target=srv.serve_forever, daemon=True).start(); P2 = srv.server_address[1]
def play(pg, fr, name):
    fr.wait_for_function('window.SB&&SB.ready', timeout=120000); pg.wait_for_timeout(500); fr.click('#newB'); pg.wait_for_timeout(900); pg.screenshot(path=os.path.join(S.OUT, f'live-{name}-0.png')); ok(name + ': title card shows', fr.evaluate("document.getElementById('reel').classList.contains('on')")); pg.keyboard.down('w'); pg.mouse.move(450, 120); pg.mouse.down(); pg.wait_for_timeout(9000); pg.mouse.up(); pg.keyboard.up('w'); t, z, cut, fps = fr.evaluate("[SB.G.t,SB.G.pl.z,SB.G.stats.cut,SB.perf.fps]"); ok(name + ': time runs, player walks and cuts', t > 1 and z < 39 and cut > 0, f't {t:.1f} z {z:.1f} cut {cut} fps {fps:.0f}'); pg.screenshot(path=os.path.join(S.OUT, f'live-{name}-1.png')); pg.keyboard.press('Escape'); pg.wait_for_timeout(300); ok(name + ': pauses', fr.evaluate("SB.G.mode") == 'pause')
with sync_playwright() as p:
    b = S.launch(p)
    for name in ('page', 'frame', 'first visit'):
        ctx = b.new_context(viewport={'width': 900, 'height': 506}); pg = ctx.new_page(); logs = []; pg.on('console', lambda m: logs.append(f'[{m.type}] {m.text}')); pg.on('pageerror', lambda e: logs.append(f'[pageerror] {e}'))
        if name == 'first visit':
            pg.goto(f'http://127.0.0.1:{S.PORT}/slashandburn.html'); pg.wait_for_function("window.name==='sb-q0'&&window.SB&&SB.ready", timeout=170000); ok('first visit on a slow machine ends on a lighter picture by itself', pg.evaluate("localStorage.getItem('slashandburn.quality')") == '0')
        else: pg.goto(f'http://127.0.0.1:{S.PORT}/slashandburn.html?q=low&scale=.35' if name == 'page' else f'http://127.0.0.1:{P2}/'); play(pg, pg.main_frame if name == 'page' else pg.frames[1], name)
        S.errs(logs); ctx.close()
    b.close()
print('FAILED: ' + ', '.join(bad) if bad else 'ALL GOOD', '| claude.ai copy', f'{len(copy.encode()) / 1024:.1f} KB in', out)

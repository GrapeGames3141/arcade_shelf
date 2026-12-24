"""Shared helpers for the page tests. The page is opened with ?test, so nothing moves unless the test steps it."""
import os, sys, time, json
from playwright.sync_api import sync_playwright
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--allow-file-access-from-files', '--autoplay-policy=no-user-gesture-required']
CHROME = next((c for c in ('/usr/bin/google-chrome', r'C:\Program Files\Google\Chrome\Application\chrome.exe', r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe') if os.path.exists(c)), None)
SHOTS = os.environ.get('SC_SHOTS', '/tmp/shots'); os.makedirs(SHOTS, exist_ok=True)
class Page:
    def __init__(s, w=1280, h=720, q='medium', touch=False, dpr=1, url=None, live=False, args=None):
        s.pw = sync_playwright().start(); s.b = s.pw.chromium.launch(executable_path=CHROME, args=ARGS + (args or [])); s.cx = s.b.new_context(viewport={'width': w, 'height': h}, has_touch=touch, is_mobile=touch, device_scale_factor=dpr); s.logs = []; s.q = q; s.open(url, live)
    def open(s, url=None, live=False):
        s.p = s.cx.new_page(); s.p.on('console', lambda m: s.logs.append(m.type + ': ' + m.text[:1500]) if 'ReadPixels' not in m.text else None); s.p.on('pageerror', lambda e: s.logs.append('PAGEERROR ' + str(e)[:1500]))
        s.p.goto(url or 'file://' + HERE.replace(os.sep, '/') + '/splatcraft.html' + ('' if live else '?test')); 
        if not live: s.p.wait_for_function('window.SC!==undefined && window.SC.G', timeout=90000); s.ev(f'SC.CFG.q="{s.q}";SC.setQuality("{s.q}")')
    def ev(s, js, a=None): return s.p.evaluate(js, a) if a is not None else s.p.evaluate(js)
    def g(s, js): return s.p.evaluate('s=>SC.eval(s)', js)
    def step(s, n=1, dt=1/30, draw=False): return s.ev(f'(()=>{{let l=false;for(let i=0;i<{n};i++)l=SC.step({dt},{"true" if draw else "false"});return l}})()')
    def ready(s, need=None, secs=200):
        t0 = time.time(); need = need or {'low': 100, 'medium': 180, 'high': 350, 'max': 640}[s.q]
        while time.time() - t0 < secs:
            s.step(2, 1/60); r = s.ev('({r:SC.ST.ready,l:SC.TEX.left,p:SC.eval("PLIST.filter(q=>!q.done).length"),s:SC.UI.scr,g:!!SC.LOADING})')
            if r['r'] >= need and not r['l'] and not r['p'] and not r['g']: return round(time.time() - t0, 1)
            time.sleep(.015)
        print('NOT READY', r); return None
    def settle(s, secs=120):   # until the land round the eye is there and its light has been sent
        t0 = time.time()
        while time.time() - t0 < secs:
            s.step(1, 1/60); k = s.g('(()=>{const cx=Math.floor(VIEW.eye[0]/8),cz=Math.floor(VIEW.eye[2]/8),R=Math.min(7,ST.R-1.5);let n=0;for(let z=-8;z<=8;z++)for(let x=-8;x<=8;x++){if(hyp2(x,z)>R)continue;const c=colAt(cx+x,cz+z);if(!c||!c.ready||!c.lit)n++;}return n+ST.inbox.length+(ST.meshIn>2?1:0);})()')
            if k == 0: s.g('for(let i=0;i<40&&WORLD.lightDirty.size;i++)sendLight(VIEW.eye[0],VIEW.eye[2],4000)'); return True
            time.sleep(.01)
        print('NOT SETTLED', k); return False
    def goto(s, x, y, z, yaw, pit, fly=True, day=None):
        s.g(f'(()=>{{const P=G.P;P.fly={"true" if fly else "false"};P.x={x};P.y={y};P.z={z};P.vx=P.vy=P.vz=0;P.yaw={yaw};P.pitch={pit};CAM.fresh=0;VIEW.eye=[P.x,P.y+1.6,P.z];{"G.day=%s;" % day if day is not None else ""}}})()'); s.settle()
        s.g(f'(()=>{{const P=G.P;P.x={x};P.y={y};P.z={z};P.vx=P.vy=P.vz=0;CAM.y=P.y;CAM.fresh=0;}})()'); s.step(3)
    def new(s, seed=1337, mode='survival', diff=1, need=None):
        s.ev(f'SC.new({{name:"Test",seedText:"{seed}",mode:"{mode}",diff:{diff}}})'); r = s.ready(need); s.step(3); return r
    def draw(s, n=2): return s.ev(f'(()=>{{SC.eval("SH.force=true");for(let i=0;i<{n};i++)SC.step(1/60,true);SC.eval("gl.finish()");return SC.eval("gl.getError()")}})()')
    def shot(s, name, n=2): 
        e = s.draw(n); f = f'{SHOTS}/{name}.png'; s.p.screenshot(path=f); 
        if e: print('GL error', e, name)
        return f
    def close(s):
        s.b.close(); s.pw.stop(); seen = {}
        for l in s.logs: seen[l] = seen.get(l, 0) + 1
        for l, n in list(seen.items())[:30]: print(('x%d ' % n if n > 1 else '') + l)
        return not any(l.startswith(('error', 'PAGEERROR')) for l in s.logs)
def sheet(out, names, cols=2, k=1.0):
    from PIL import Image
    a = [Image.open(f'{SHOTS}/{n}.png').convert('RGB') for n in names]; W, H = a[0].size; W2, H2 = int(W * k), int(H * k); r = (len(a) + cols - 1) // cols; o = Image.new('RGB', (W2 * cols, H2 * r))
    for i, m in enumerate(a): o.paste(m.resize((W2, H2)) if k != 1 else m, ((i % cols) * W2, (i // cols) * H2))
    o.save(out)

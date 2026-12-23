"""What happens when the graphics card resets, or the browser offers no 3D: the page must come back by itself, then say what helps.
usage: python3 test/reset.py"""
import sys, os, json, time
sys.argv = sys.argv[:1]
import shot as T
from playwright.sync_api import sync_playwright
bad = 0
def ck(n, ok, i=''):
    global bad; bad += not ok; print(('PASS ' if ok else 'FAIL ') + n, i)
with sync_playwright() as p:
    b = T.launch(p); ctx = b.new_context(viewport={'width': 640, 'height': 400}); pg = ctx.new_page(); logs = []; pg.on('pageerror', lambda e: logs.append(str(e)))
    J = lambda s: pg.evaluate('MD.eval(' + json.dumps(s) + ')'); txt = lambda: pg.inner_text('#boot').replace('\n', ' ')
    def ready(t=60):
        t0 = time.time()
        while time.time() - t0 < t:
            try:
                if pg.evaluate('!!(window.MD && MD.ready)'): return round(time.time() - t0, 1)
            except Exception: pass
            time.sleep(.1)
        return None
    seen = set(); pg.goto(f'http://127.0.0.1:{T.PORT}/marrowdeep.html', wait_until='commit'); t0 = time.time()
    while time.time() - t0 < 60:
        try:
            if pg.evaluate('!!(window.MD && MD.ready)'): break
            seen.add(pg.inner_text('#bootT'))
        except Exception: pass
        time.sleep(.03)
    ck('start-up shows its progress', len(seen) >= 5, sorted(seen)[:6]); ck('starts', ready() is not None)
    J("SAVE.set('quality',2);QI=2;1"); LOSE = "gl.getExtension('WEBGL_lose_context').loseContext();1"
    for i, q in ((1, 1), (2, 0)):
        J(LOSE); time.sleep(.5); ck(f'reset {i}: says so', 'reset' in txt() and 'lighter' in txt(), txt()[:90]); time.sleep(6.5); ck(f'reset {i}: comes back by itself on a lighter setting', ready() is not None and J('QI') == q and pg.evaluate("document.getElementById('boot').classList.contains('hidden')"), J('QUALITY[QI].name'))
    J(LOSE); time.sleep(8); ck('reset 3: stops retrying and offers a button', 'keeps resetting' in txt() and 'TRY ON LOW' in txt(), txt()[:80]); pg.screenshot(path=os.path.join(T.OUT, 'rs_keeps.png')); pg.click('#boot button'); time.sleep(1); ck('the button starts it on LOW', ready() is not None and J('QI') == 0)
    # a reset in the middle of play keeps the checkpoint
    J("SAVE.del('resets');1"); pg.click('#newB'); t0 = time.time()
    while J('G.state') != 'play' and time.time() - t0 < 40: time.sleep(.2)
    J("PL.p=[10.6,0,12];checkpoint();1"); J(LOSE); time.sleep(7.5); ck('reset while playing: CONTINUE is there', ready() is not None and pg.evaluate("!document.getElementById('contB').classList.contains('hidden')")); ck('no script errors', not logs, logs[:3]); ctx.close()
    # a reset in the middle of loading
    for step in ('Compiling', 'Painting'):
        ctx = b.new_context(viewport={'width': 640, 'height': 400}); pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); pg.goto(f'http://127.0.0.1:{T.PORT}/marrowdeep.html', wait_until='commit')
        hit = pg.evaluate("(w)=>new Promise(r=>{const t0=Date.now(),q=()=>{const e=document.getElementById('bootT');if(window.MD&&e&&e.textContent.startsWith(w)){MD.eval(\"gl.getExtension('WEBGL_lose_context').loseContext();1\");r(e.textContent)}else if(Date.now()-t0>40000)r(null);else setTimeout(q,1)};q()})", step)
        time.sleep(.6); said = txt(); time.sleep(6.6); ck(f'reset while loading ({step}): says so, then starts by itself', bool(hit) and 'reset' in said and ready() is not None and not errs, (hit, errs[:2])); ctx.close()
    ctx = b.new_context(viewport={'width': 640, 'height': 400}); ctx.add_init_script("const G=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...r){return t==='webgl2'&&!sessionStorage.ok?null:G.call(this,t,...r)}"); pg = ctx.new_page(); pg.goto(f'http://127.0.0.1:{T.PORT}/marrowdeep.html'); time.sleep(.6); ck('no 3D: says what to do', 'close every window' in txt() and 'TRY AGAIN' in txt(), txt()[:70]); pg.screenshot(path=os.path.join(T.OUT, 'rs_none.png')); pg.evaluate("sessionStorage.ok=1"); pg.click('#boot button'); time.sleep(.5); ck('TRY AGAIN works once 3D is back', ready() is not None); ctx.close()
    # the test machine has no graphics card, so the menu must say so; with a card's name reported it must not
    for name, want in ((None, True), ('ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0, D3D11)', False)):
        ctx = b.new_context(viewport={'width': 960, 'height': 540})
        if name: ctx.add_init_script("const P=WebGL2RenderingContext.prototype.getParameter;WebGL2RenderingContext.prototype.getParameter=function(k){return k===37446?" + json.dumps(name) + ":P.call(this,k)}")
        pg = ctx.new_page(); pg.goto(f'http://127.0.0.1:{T.PORT}/marrowdeep.html'); ready(); t = pg.inner_text('#menu .tag'); ck('menu ' + ('says the graphics card is off' if want else 'stays normal with a graphics card'), ('without your graphics card' in t) == want, t[:60])
        if want: pg.screenshot(path=os.path.join(T.OUT, 'rs_soft.png'))
        ctx.close()
    b.close()
print('failed:', bad)

# Headless frames: python test/shot.py out_prefix width height steps[,steps...] [size] [quality]
# size: embers|low|cozy|roaring   quality: low|medium|high|max   Needs Python Playwright.
import sys, os, base64
from playwright.sync_api import sync_playwright
out, w, h, n = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), [int(x) for x in sys.argv[4].split(',')]
size = sys.argv[5] if len(sys.argv) > 5 else 'cozy'; q = sys.argv[6] if len(sys.argv) > 6 else 'medium'
page = 'file:///' + os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'hearthfire.html')).replace('\\', '/').lstrip('/')
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--use-gl=angle'])
    P = b.new_context(viewport={'width': w, 'height': h}).new_page(); P.on('pageerror', lambda e: print('ERR', str(e)[:800]))
    P.add_init_script("window.HF_TEST=1;localStorage.setItem('hf_q','\"%s\"');localStorage.setItem('hf_size','\"%s\"');" % (q, size))
    P.goto(page); P.wait_for_function('window.HF&&HF.ready', timeout=120000); P.evaluate('()=>{HF.kindle=1;HF.shown=1}')
    done = 0
    for i, k in enumerate(n):
        while done < k:
            m = min(20, k - done); P.evaluate('(m)=>{for(let i=0;i<m;i++)HF.step(1/60)}', m); done += m
        d = P.evaluate('()=>{HF.resize();HF.render();const s=HF.power();HF.render();return[document.querySelector("#c").toDataURL("image/jpeg",.93),s]}')
        open('%s_%d.jpg' % (out, i), 'wb').write(base64.b64decode(d[0].split(',')[1])); print(k, 'flame power', [round(x, 4) for x in d[1]])
    b.close()

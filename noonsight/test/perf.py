"""Milliseconds per frame by quality on the software renderer: only useful for comparing tiers and parts. python test/perf.py"""
import pathlib
from playwright.sync_api import sync_playwright
here = pathlib.Path(__file__).resolve().parent.parent
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport=dict(width=640, height=360)); pg.goto((here / 'noonsight.html').as_uri() + '?test'); pg.wait_for_function('window.NS&&NS.booted', timeout=90000); pg.evaluate('NS.freeze(true)')
    pg.evaluate("()=>{NS.begin('wine',{seed:4});NS.hideCard()}")
    for q in ['low', 'medium', 'high', 'max']:
        print(q, pg.evaluate("""q=>{Scene.quality(q);const g=GL.gl,px=new Uint8Array(4),T=n=>{let t=performance.now();for(let i=0;i<n;i++){NS.tick(.016);g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,px)}return (performance.now()-t)/n};NS.view='deck';T(2);const a=T(6);NS.view='orbit';T(2);const b=T(6);NS.view='glass';T(2);const c=T(6);
        // javascript alone
        const r=Scene.render;Scene.render=()=>{};let t=performance.now();for(let i=0;i<60;i++)NS.tick(.016);const js=(performance.now()-t)/60;NS.setRun(true);t=performance.now();for(let i=0;i<60;i++)NS.tick(.016);const run=(performance.now()-t)/60;NS.setRun(false);NS.v.events=[];NS.hideCard();Scene.render=r;return 'deck '+a.toFixed(0)+' alongside '+b.toFixed(0)+' glass '+c.toFixed(0)+' ms; script '+js.toFixed(2)+' ms, sailing '+run.toFixed(2)+' ms, size '+Scene.size}""", q))
    print('land profile', pg.evaluate("(()=>{let t=performance.now();for(let i=0;i<5;i++)Scene.landProfile(32.6+i*.2,-16.4);return ((performance.now()-t)/5).toFixed(1)+' ms with a new grid, '+(()=>{t=performance.now();for(let i=0;i<5;i++)Scene.landProfile(33.4+i*.001,-16.4);return ((performance.now()-t)/5).toFixed(1)})()+' ms without'})()"), 'chart', pg.evaluate("(()=>{NS.openChart();const t=performance.now();for(let i=0;i<5;i++)Chart.paint();return ((performance.now()-t)/5).toFixed(1)})()"), 'ms')
    b.close()

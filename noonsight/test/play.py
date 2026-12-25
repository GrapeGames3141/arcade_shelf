"""Plays through the real page with real clicks and takes pictures. python test/play.py <outdir> [phone|side|desk|small] [quality]"""
import sys, time, base64, pathlib
from playwright.sync_api import sync_playwright
out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True); kind = sys.argv[2] if len(sys.argv) > 2 else 'phone'; qual = sys.argv[3] if len(sys.argv) > 3 else 'medium'
here = pathlib.Path(__file__).resolve().parent.parent
VP = dict(phone=(390, 760, True), side=(844, 390, True), desk=(1280, 720, False), small=(360, 620, True), tablet=(820, 1100, True))[kind]
errs = []
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    cx = b.new_context(viewport=dict(width=VP[0], height=VP[1]), device_scale_factor=1.5 if VP[2] else 1, has_touch=VP[2], is_mobile=VP[2]); pg = cx.new_page()
    pg.on('console', lambda m: (errs.append(m.text[:300]) if m.type == 'error' else None)); pg.on('pageerror', lambda e: errs.append('PAGE ' + str(e)[:600] + str(getattr(e, 'stack', ''))[:600]))
    pg.add_init_script("if(!localStorage.getItem('noonsight'))localStorage.setItem('noonsight',JSON.stringify({q:'%s'}))" % qual)
    pg.goto((here / 'noonsight.html').as_uri() + '?test'); pg.wait_for_function('window.NS&&NS.booted||document.getElementById("lmsg").textContent.length>40', timeout=90000)
    pg.evaluate('NS.freeze(true)'); tick = lambda n=1, d=.05: pg.evaluate('([n,d])=>{for(let i=0;i<n;i++)NS.tick(d)}', [n, d])
    k = [0]
    def shot(n): tick(1); tick(1); pg.screenshot(path=str(out / f'{kind}-{k[0]:02d}-{n}.png')); k[0] += 1; print(kind, n, flush=True)
    click = lambda s: (pg.tap(s, timeout=8000) if VP[2] else pg.click(s, timeout=8000))
    tick(3); shot('title'); click('text=Set sail'); pg.wait_for_timeout(300); shot('routes'); click('.rt >> nth=0'); pg.wait_for_timeout(200); shot('brief'); click('[data-a=go]'); tick(3); shot('start')
    click('#card .btn.ink'); pg.wait_for_timeout(200); shot('chart')
    xy = pg.evaluate("Chart.screen(NS.v.route.way[0])"); (pg.touchscreen.tap(*xy) if VP[2] else pg.mouse.click(*xy)); pg.wait_for_timeout(150); shot('chart-course'); click('#cSteer'); click('#cClose'); tick(3); shot('deck')
    click('#bRun')
    for i in range(400):
        tick(1, .1)
        if pg.evaluate('!!NS.card'): break
    print('card', pg.evaluate('NS.card'), 'hour', pg.evaluate('NSCore.shipHour(NS.v)')); shot('noon-card')
    if pg.evaluate("NS.card=='noon'"):
        click('#card .btn.ink'); tick(4, .1); shot('sextant-start'); tick(12, .15); shot('sextant-mid')
        # bring it down by hand: drag inside the eyepiece, then the drum
        for i in range(60):
            if pg.evaluate("!NS.sxOn||NSCore.sunLha(NS.v)>-.4"): break
            tick(5, .1)
        g = pg.evaluate("(()=>{const g=Sextant.geom(),e=(Sextant.truth().read-Sextant.o.S);return[g.x,g.y,e*g.D/Sextant.FOV(),g.drum]})()"); print('needs px', g[2])
        pg.mouse.move(g[0], g[1]); pg.mouse.down(); [pg.mouse.move(g[0], g[1] + g[2] * j / 6) for j in range(1, 7)]; pg.mouse.up()
        e = pg.evaluate("(Sextant.truth().read-Sextant.o.S)*60"); print('left after drag, minutes', e); d = g[3]; pg.mouse.move(d[0] + d[2] / 2, d[1] + d[3] / 2); pg.mouse.down(); pg.mouse.move(d[0] + d[2] / 2 + e / .11, d[1] + d[3] / 2, steps=4); pg.mouse.up(); print('after drum', pg.evaluate("(Sextant.truth().read-Sextant.o.S)*60"))
        shot('sextant-on'); click('#sEye'); shot('sextant-close'); click('#sMark'); pg.wait_for_timeout(200); shot('sight-card'); click('#card .btn.ink'); pg.wait_for_timeout(200); shot('chart-line')
        if pg.evaluate('!!NS.card'): click('#card .btn.ink')
        pg.wait_for_timeout(150); shot('chart-ring'); print(pg.evaluate("[NS.v.est.lat-NS.v.pos.lat,NS.v.sights]"))
    print('ERRORS', errs)
    b.close()

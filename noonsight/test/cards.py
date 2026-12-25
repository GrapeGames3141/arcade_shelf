"""The calls a normal run seldom reaches: night near land, first light, a second star, marking your own position, dry casks, grounding, wreck. python test/cards.py <outdir>"""
import sys, pathlib
from playwright.sync_api import sync_playwright
out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True); here = pathlib.Path(__file__).resolve().parent.parent; errs = []; bad = 0
def ok(n, c, x=''):
    global bad; bad += (not c); print('ok  ' if c else 'BAD ', n, x, flush=True)
AT = "NS.hideCard();const v=NS.v,C=NSCore;v.events=[];v.pos={lat:%s,lon:%s};v.est.lat=v.pos.lat;v.est.lon=v.pos.lon;v.t=%s;C.sense(v);v.flags.alt=C.sunAlt(v);v.flags.lha=C.sunLha(v);"
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    cx = b.new_context(viewport=dict(width=390, height=700), device_scale_factor=1, has_touch=True, is_mobile=True); pg = cx.new_page(); E = pg.evaluate
    pg.on('console', lambda m: (errs.append(m.text[:300]) if m.type == 'error' else None)); pg.on('pageerror', lambda e: errs.append('PAGE ' + str(e)[:900])); pg.add_init_script("localStorage.setItem('noonsight',JSON.stringify({q:'low',seen:{line:1}}))")
    pg.goto((here / 'noonsight.html').as_uri() + '?test'); pg.wait_for_function('window.NS&&NS.booted', timeout=90000); E('NS.freeze(true)'); tick = lambda n=1, d=.05: E('([n,d])=>{for(let i=0;i<n;i++)NS.tick(d)}', [n, d])
    head = lambda: E("NS.card?document.querySelector('#card h2').textContent:''"); shot = lambda n: (tick(2), pg.wait_for_timeout(350), pg.screenshot(path=str(out / (n + '.png'))))
    def until(txt, n=400):
        for _ in range(n):
            tick(1, .1)
            if txt in head(): break
            if head(): E("()=>{[...document.querySelectorAll('#card .btn')].pop().click();NS.setRun(true)}")
        ok(txt, txt.split('|')[0] in head(), head())
    # night near land with the dusk call off
    E("()=>{NS.save.call={noon:false,dusk:false,dawn:false};NS.begin('wine',{seed:5});" + AT % (32.57, -15.1, 80) + "NS.v.est.xx=1500;NS.v.wx.cloud=.2;NS.v.route.way=[];NS.v.course=270;NS.setRun(true)}"); until('Birds at sunset'); shot('birds'); pg.tap('#card .btn.ink'); until('Night is coming'); shot('night'); pg.tap('#card .btn.ink'); ok('hove to', E('NS.v.sail') == 0); until('First light'); shot('light'); pg.tap('#card .btn.ink'); ok('sail again', E('NS.v.sail') > 0)
    # chronometer: two stars in one dusk
    E("()=>{NS.setRun(false);NS.save.call={noon:false,dusk:true,dawn:false};NS.begin('spice',{seed:5});" + AT % (-38, 60, 500) + "for(let i=0;i<400&&!(C.sunAlt(v)<-1&&C.sunLha(v)>0&&C.sunAlt(v)>-3.3);i++)C.step(v,.05);v.events=[];C.weather=0;v.seed=v.seed;}")
    E("()=>{const v=NS.v;window._w=v.seed;for(let s=1;s<200;s++){v.seed=s;NSCore.sense(v);if(v.wx.cloud<.35&&v.wx.fog<.1)break}NS.setRun(true)}"); until('Star time at dusk'); shot('stars'); E("document.querySelector('#card .stars button').click()"); tick(24, .1); E("Sextant.turn(Sextant.truth().read-Sextant.o.S)"); pg.tap('#sMark'); pg.wait_for_timeout(100); shot('star-sight'); pg.tap('text=Rule it, then another star'); pg.wait_for_timeout(100); ok('second star offered', head() == 'Choose a star', head()); E("document.querySelector('#card .stars button').click()"); tick(24, .1); E("Sextant.turn(Sextant.truth().read-Sextant.o.S)"); pg.tap('#sMark'); pg.wait_for_timeout(100); pg.tap('#card .btn.ink'); pg.wait_for_timeout(100)
    ok('two crossing lines fix the ship', E('NSCore.rhumb(NS.v.est,NS.v.pos).d') < 3.5, E('NSCore.rhumb(NS.v.est,NS.v.pos).d')); shot('fix')
    # dead reckoner marks the position by hand
    E("()=>{NS.closeChart();NS.begin('wine',{seed:5,level:'hard'});NS.hideCard();NS.openChart()}"); tick(1); x0 = E('NS.v.est.lat'); pg.touchscreen.tap(150, 380); ok('We are here shows', pg.is_visible('#cMark')); shot('hard'); pg.tap('#cMark'); ok('mark moves the reckoning', E('NS.v.est.lat') != x0)
    E("()=>{NS.closeChart();NS.begin('wine',{seed:5,level:'normal'});" + AT % (35, -14, 60) + "v.stores=.01;NS.save.call={noon:false,dusk:false,dawn:false};NS.setRun(true)}"); until('The water is low'); pg.tap('#card .btn.ink')
    E("()=>{const v=NS.v;v.stores=-8.9;NS.setFast(2);NS.setRun(true)}"); [tick(5, .1) for _ in range(30)]; ok('rescued', E('NS.v.over') == 'rescued'); shot('rescued'); pg.tap('#cEnd'); ok('rescue card', head() == 'Rescued'); pg.tap('#card .btn >> nth=1'); tick(1); ok('routes page', pg.is_visible('.routes'))
    E("()=>{NS.begin('cod',{seed:5});" + AT % (43.2, -9.6, 300) + "v.course=90;v.hull=30;v.sail=3;NS.save.call={noon:false,dusk:false,dawn:false};NS.setRun(true)}")
    for _ in range(1200):
        tick(1, .1)
        if head(): E("[...document.querySelectorAll('#card .btn')].pop().click()")
        if E('NS.mode') == 'end': break
        E("()=>{if(!NS.run&&!NS.card&&NS.mode==='sea'){NS.closeChart();NS.setRun(true)}}")
    ok('wrecked', E('NS.v&&NS.v.over') == 'wreck'); shot('wreck'); pg.tap('#cEnd'); ok('wreck card', head() == 'Lost'); shot('lost')
    print('ERRORS', errs[:5]); print('BAD' if bad or errs else 'all good', bad); b.close()

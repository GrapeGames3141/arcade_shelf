"""Real touch events and awkward moments: drag to look, two-finger zoom, tape, sextant by finger, lost lift-off, save and reload, practice, rotation.
python test/flow.py <outdir>"""
import sys, pathlib
from playwright.sync_api import sync_playwright
out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True); here = pathlib.Path(__file__).resolve().parent.parent; errs = []; bad = 0
def ok(n, c, x=''):
    global bad; bad += (not c); print('ok  ' if c else 'BAD ', n, x, flush=True)
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    cx = b.new_context(viewport=dict(width=390, height=760), device_scale_factor=1, has_touch=True, is_mobile=True); pg = cx.new_page(); cdp = cx.new_cdp_session(pg)
    pg.on('console', lambda m: (errs.append(m.text[:300]) if m.type == 'error' else None)); pg.on('pageerror', lambda e: errs.append('PAGE ' + str(e)[:900]))
    pg.add_init_script("if(!localStorage.getItem('noonsight'))localStorage.setItem('noonsight',JSON.stringify({q:'low'}))")
    url = (here / 'noonsight.html').as_uri() + '?test'
    def boot(): pg.goto(url); pg.wait_for_function('window.NS&&NS.booted', timeout=90000); pg.evaluate('NS.freeze(true)')
    boot(); tick = lambda n=1, d=.05: pg.evaluate('([n,d])=>{for(let i=0;i<n;i++)NS.tick(d)}', [n, d]); E = pg.evaluate
    def touch(t, pts): cdp.send('Input.dispatchTouchEvent', dict(type=t, touchPoints=[dict(x=x, y=y, id=i) for i, (x, y) in enumerate(pts)]))
    def drag(x0, y0, x1, y1, n=8, end=True):
        touch('touchStart', [(x0, y0)])
        for i in range(1, n + 1): touch('touchMove', [(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n)])
        if end: touch('touchEnd', [])
    E("()=>NS.begin('wine',{seed:4})"); E("()=>NS.hideCard()"); tick(2)
    y0 = E('NS.look.yaw'); drag(200, 250, 120, 250); ok('drag looks round', E('NS.look.yaw') > y0 + .05); f0 = E('NS.look.fov')
    touch('touchStart', [(150, 250), (240, 250)]); [touch('touchMove', [(150 - i * 8, 250), (240 + i * 8, 250)]) for i in range(1, 6)]; touch('touchEnd', []); ok('two fingers zoom', E('NS.look.fov') < f0 * .8, E('NS.look.fov'))
    c0 = E('NS.v.course'); r = E("(()=>{const r=document.getElementById('tape').getBoundingClientRect();return[r.x+r.width/2,r.y+r.height/2]})()"); drag(r[0], r[1], r[0] - 100, r[1]); ok('tape turns the ship', E('NS.v.course') > c0 + 10, [c0, E('NS.v.course')])
    drag(r[0], r[1], r[0] - 40, r[1], end=False); E("dispatchEvent(new Event('blur'))"); touch('touchCancel', []); c1 = E('NS.v.course'); drag(r[0], r[1], r[0] - 60, r[1]); ok('tape works after a lost lift-off', E('NS.v.course') != c1)
    pg.wait_for_timeout(450)  # a flick this fast makes Chrome swallow the next tap
    pg.tap('#bView'); tick(2); ok('view goes alongside', E('NS.view') == 'orbit'); pg.tap('#bView'); tick(2); ok('then the spyglass', E('NS.view') == 'glass'); pg.screenshot(path=str(out / 'glass.png')); pg.tap('#bView'); tick(1); ok('and back on deck', E('NS.view') == 'deck')
    pg.tap('#bSa'); pg.wait_for_timeout(100); pg.tap('#card .stars button >> nth=0'); ok('all sail', E('NS.v.sail') == 3 and not E('!!NS.card'))
    # run to noon and take the sun with a finger
    pg.tap('#bRun')
    for i in range(300):
        tick(1, .1)
        if E('!!NS.card'): break
    ok('called at noon', E("NS.card=='noon'"), E('NSCore.sunLha(NS.v)')); pg.tap('#card .btn.ink'); tick(24, .1)
    k = 0
    while E('NS.sxOn&&NSCore.sunLha(NS.v)<-.3') and k < 90: tick(4, .1); k += 1
    print('waited', k * .4, 's for noon')
    g = E("(()=>{const g=Sextant.geom();return[g.x,g.y,(Sextant.truth().read-Sextant.o.S)*g.D/Sextant.FOV(),g.drum]})()"); drag(g[0], g[1] - g[2] / 2, g[0], g[1] + g[2] / 2, 10)
    e = E("(Sextant.truth().read-Sextant.o.S)*60"); ok('finger brings the sun near', abs(e) < 8, e); d = g[3]; drag(d[0] + d[2] / 2, d[1] + d[3] / 2, d[0] + d[2] / 2 + e / .11, d[1] + d[3] / 2, 6); e = E("(Sextant.truth().read-Sextant.o.S)*60"); ok('drum trims it', abs(e) < 1.2, e)
    tick(2); pg.screenshot(path=str(out / 'sun.png')); pg.tap('#sMark'); pg.wait_for_timeout(100); ok('sight card', E("NS.card=='sight'")); pg.tap('#card .btn.ink'); pg.wait_for_timeout(100); ok('one line on the chart', E('NS.v.lines.length') == 1); ok('latitude within 2 miles', abs(E('(NS.v.est.lat-NS.v.pos.lat)*60')) < 2)
    if E('!!NS.card'): pg.tap('#card .btn.ink')
    # chart: drag, pinch, pick, steer
    z0 = E('Chart.ppd'); touch('touchStart', [(150, 300), (240, 300)]); [touch('touchMove', [(150 - i * 8, 300), (240 + i * 8, 300)]) for i in range(1, 6)]; touch('touchEnd', []); ok('chart pinch', E('Chart.ppd') > z0 * 1.3); ok('no mark after a pinch', E('!Chart.mark')); drag(200, 300, 260, 340); ok('no mark after a drag', E('!Chart.mark')); pg.touchscreen.tap(120, 420); ok('tap marks', E('!!Chart.mark')); pg.tap('#cSteer'); ok('steers there', E('!Chart.mark'))
    # save, reload, resume
    s0 = E("(()=>{dispatchEvent(new Event('pagehide'));return JSON.stringify([NS.v.t,NS.v.pos,NS.v.est.lat,NS.v.rs,NS.v.lines.length])})()"); boot(); tick(2); pg.screenshot(path=str(out / 'resume-title.png')); pg.tap('[data-a=resume]'); s1 = E("JSON.stringify([NS.v.t,NS.v.pos,NS.v.est.lat,NS.v.rs,NS.v.lines.length])"); ok('voyage comes back the same', s0 == s1, '' if s0 == s1 else [s0, s1]); tick(3); pg.tap('#bRun'); tick(20, .1); ok('and sails on', E('NS.v.t') > 3)
    pg.tap('#bRun'); pg.tap('#bMenu'); pg.wait_for_timeout(100); pg.screenshot(path=str(out / 'menu.png')); pg.tap('[data-a=quit]'); tick(1); ok('ashore', E("NS.mode=='title'"))
    # practice, three in a row, last one a star
    pg.tap('[data-a=practice]')
    for i in range(3):
        tick(24, .1); E("Sextant.turn(Sextant.truth().read-Sextant.o.S+.02)"); tick(2); pg.screenshot(path=str(out / f'practice{i}.png')); pg.tap('#sMark'); pg.wait_for_timeout(100); h = E("document.querySelector('#card h2').textContent"); ok('practice ' + str(i), '1.2' in h, h); 
        if i == 2: pg.screenshot(path=str(out / 'practice-card.png'))
        pg.tap('#card .btn >> nth=%d' % (0 if i < 2 else 1))
    tick(1); ok('back at the title', E("NS.mode=='title'")); ok('voyage still saved', E('!!NS.save.voy'))
    # turn the phone in mid voyage
    pg.tap('[data-a=resume]'); pg.set_viewport_size(dict(width=760, height=390)); tick(3); pg.wait_for_timeout(100); tick(2); pg.screenshot(path=str(out / 'side.png')); ov = E("[...document.querySelectorAll('#hud button,#hud canvas')].filter(b=>b.offsetParent&&(b.getBoundingClientRect().right>innerWidth+1||b.getBoundingClientRect().bottom>innerHeight+1||b.getBoundingClientRect().left<-1)).map(b=>b.id)"); ok('nothing off the screen sideways', not ov, ov)
    print('ERRORS', errs[:5]); print('BAD' if bad or errs else 'all good', bad); b.close()

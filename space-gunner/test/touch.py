"""The game on a phone, with real touch events (Chrome DevTools), upright and sideways.
usage: python3 test/touch.py [390x844 844x390 ...]     pictures: test/out/ph_<w>_<step>.png"""
import sys, json, time
SIZES = sys.argv[1:] or ['390x844', '844x390']; sys.argv = sys.argv[:1]
import shot as T
from playwright.sync_api import sync_playwright
bad = 0
def ok(name, v, extra=''):
    global bad; bad += 0 if v else 1; print(('  ok    ' if v else '  FAIL  ') + name, extra)
# every button that shows must be on the screen (or reachable by scrolling), big enough for a thumb, and not covered
FIT = """(()=>{const r=[];for(const b of document.querySelectorAll('button')){const c=b.getBoundingClientRect();if(!c.width||getComputedStyle(b).visibility==='hidden')continue;let p=b.parentElement,sc=null;while(p){const o=getComputedStyle(p).overflowY;if((o==='auto'||o==='scroll')&&p.scrollHeight>p.clientHeight+2){sc=p;break}p=p.parentElement}
const off=c.left<-1||c.right>innerWidth+1||(!sc&&(c.top<-1||c.bottom>innerHeight+1)),x=(c.left+c.right)/2,y=(c.top+c.bottom)/2,e=y>0&&y<innerHeight?document.elementFromPoint(x,y):b;const cover=e&&e!==b&&!b.contains(e);if(off||cover||c.height<38||c.width<38)r.push((b.id||b.textContent.slice(0,16))+':'+[c.left,c.top,c.width,c.height].map(Math.round)+(off?' OFF':'')+(cover?' COVERED by '+(e.id||e.className||e.tagName):''))}return r})()"""
with sync_playwright() as p:
    b = T.launch(p)
    for size in SIZES:
        w, h = map(int, size.split('x')); print('=====', size); pg, logs = T.page_for(b, w=w, h=h, touch=True, q='low', dpr=2); J = lambda s: T.J(pg, s); cdp = pg.context.new_cdp_session(pg); N = [0]
        def pic(n): T.shot(pg, f'ph_{w}_{N[0]}_{n}'); N[0] += 1
        def touch(kind, pts): cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': [{'x': x, 'y': y, 'id': i} for i, x, y in pts]})
        def tap(x, y): touch('touchStart', [(9, x, y)]); time.sleep(.03); touch('touchEnd', [(9, x, y)]); time.sleep(.12)
        def tapid(sel):
            pg.eval_on_selector(sel, "e=>e.scrollIntoView({block:'nearest'})"); c = pg.eval_on_selector(sel, 'e=>{const c=e.getBoundingClientRect();return[c.left+c.width/2,c.top+c.height/2,c.width]}'); assert c[2] > 0, sel + ' is not on screen'; tap(c[0], c[1])
        def fits(n): r = pg.evaluate(FIT); ok('buttons fit: ' + n, not r, r or ''); o = pg.evaluate("[document.documentElement.scrollWidth-innerWidth,[...document.querySelectorAll('.ov:not(.hidden)')].map(e=>e.scrollWidth-e.clientWidth).join()]"); ok('nothing wider than the screen: ' + n, o[0] <= 0 and all(int(x) <= 0 for x in o[1].split(',') if x), o)
        ok('menu shows', pg.is_visible('#menu')); fits('menu'); pic('menu')
        for bt, pgid, x in (('#misBt', '#missions', '#misX'), ('#howBt', '#how', '#howX'), ('#setBt', '#settings', '#setX')):
            tapid(bt); ok(pgid + ' opens', pg.is_visible(pgid)); fits(pgid); pic(pgid[1:]); tapid(x); ok(pgid + ' closes', pg.is_visible('#menu'))
        tapid('#newB'); t = time.time()   # with the test hooks on, the briefing is skipped
        while J('G.state') != 'play' and time.time() - t < 120: time.sleep(.2)
        ok('NEW CAMPAIGN plays', J('G.state') == 'play', f'{time.time()-t:.1f} s'); J('SF.step(3.5);1'); fits('play'); pic('play')
        # one finger aims, wherever it lands
        J('AIM.x=0;AIM.y=0;1'); cx, cy = w * .5, h * .45; touch('touchStart', [(1, cx, cy)])
        for i in range(1, 11): touch('touchMove', [(1, cx + i * 6, cy - i * 4)]); time.sleep(.016)
        a = J('[AIM.x,AIM.y]'); ok('a drag right and up moves the sight right and up', a[0] > .15 and a[1] > .08, [round(v, 2) for v in a])
        # a second finger braces while the first keeps aiming
        c = pg.eval_on_selector('#braceB', 'e=>{const c=e.getBoundingClientRect();return[c.left+c.width/2,c.top+c.height/2]}'); touch('touchStart', [(1, cx + 60, cy - 40), (2, *c)]); J('SF.step(.1);1'); ok('second finger braces', J('CTRL.brace')); x0 = J('AIM.x'); touch('touchMove', [(1, cx + 20, cy - 40), (2, *c)]); ok('and the first still aims', J('AIM.x') < x0 - .05, [round(x0, 2), round(J('AIM.x'), 2)]); touch('touchEnd', [(2, *c)]); time.sleep(.05); J('SF.step(.1);1'); ok('lifting it ends the brace', not J('CTRL.brace')); ok('and the aiming finger stays', J('INPUT.pad!==null')); touch('touchEnd', [(1, cx + 20, cy - 40)])   # touchEnd lists the fingers that lift; time.sleep(.05)
        ok('no finger left over', J('INPUT.pad===null&&!INPUT.brace'))
        # heavy weapon
        n = J('WEP.en=100,G.stats.heavy||0'); s0 = J('WEP.en'); tapid('#heavyB'); J('SF.step(.4);1'); ok('heavy button fires', J('WEP.en') < s0 - 5, [s0, round(J('WEP.en'))])
        # lasers fire by themselves once the sight is on something
        pg.evaluate('SF.start(0,1)'); J('SF.step(6);1')
        J("window.__n=G.stats.shots;for(let i=0;i<240;i++){const q=TG.filter(q=>!q.dead&&q.hp>0&&worthIt(q)).map(q=>[q,project(q.p)]).filter(q=>q[1][2]>6&&q[1][0]>.05&&q[1][0]<.95&&q[1][1]>.05&&q[1][1]<.9).sort((a,b)=>a[1][2]-b[1][2])[0];if(q){AIM.x=q[1][0]*2-1;AIM.y=1-q[1][1]*2}SF.step(1/60)}"); ok('lasers fire by themselves', J('G.stats.shots-window.__n') > 5, J('G.stats.shots-window.__n'))
        # a finger whose lift never arrived must not lock the controls
        J("INPUT.pad={id:77,x:10,y:10};INPUT.brace=true;1"); J('AIM.x=0;AIM.y=0;1'); touch('touchStart', [(3, cx, cy)]); touch('touchMove', [(3, cx + 50, cy)]); time.sleep(.05); ok('a new finger takes over from a lost one', J('AIM.x') > .08, round(J('AIM.x'), 2)); touch('touchEnd', [(3, cx + 50, cy)]); time.sleep(.05); ok('and a lost brace lets go', not J('INPUT.brace'))
        # upgrade cards by thumb
        J("G.score=NEXT(UP.n)+10;1"); J('SF.step(1.2);1'); vis = pg.is_visible('#pick'); ok('upgrade cards show', vis)
        if vis: fits('cards'); pic('cards'); n = J('UP.n'); c = pg.eval_on_selector('#cards .uc:nth-child(2)', 'e=>{const c=e.getBoundingClientRect();return[c.left+c.width/2,c.top+c.height/2]}'); time.sleep(.5); tap(*c); time.sleep(.5); J('SF.step(.6);1'); ok('a tap takes a card', J('UP.n') == n + 1 and not J('!!G.pick'), [n, J('UP.n')])
        tapid('#pauseB'); ok('pause', J('G.state') == 'pause' and pg.is_visible('#pause')); fits('pause'); pic('pause'); tapid('#pSetB'); ok('settings from the pause', pg.is_visible('#settings')); tapid('#setX'); ok('back to the pause', pg.is_visible('#pause')); tapid('#resumeB'); ok('plays on', J('G.state') == 'play')
        # turn the phone over in the middle of a fight
        pg.set_viewport_size({'width': h, 'height': w}); time.sleep(.3); J('SF.step(.5);1'); fits('turned over'); pic('turned'); c = pg.eval_on_selector('#gl', 'e=>[e.width/e.height,innerWidth/innerHeight]'); ok('the picture keeps its shape', abs(c[0] - c[1]) < .02, c); pg.set_viewport_size({'width': w, 'height': h})
        J("OWN.hull=0;1"); J("SF.free=0;for(let i=0;i<20&&G.state==='play';i++){OWN.sh=0;OWN.hull=Math.min(OWN.hull,1);if(typeof hurtOwn==='function')hurtOwn(50);SF.step(.1)}"); J('SF.step(3);1'); st = J('G.state'); print('  state after losing the hull:', st)
        if pg.is_visible('#dead'): fits('turret lost'); pic('dead')
        T.errs(logs); pg.context.close()
    b.close()
print('FAILED' if bad else 'ALL OK', bad)

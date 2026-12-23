"""Phones and tablets: layout checks and real multi-touch through the browser's own touch events.
usage: python3 test/touch.py [shots]"""
import sys, os, json, time
SHOTS = 'shots' in sys.argv; sys.argv = sys.argv[:1]
import shot as T
from playwright.sync_api import sync_playwright
bad = 0
def ck(name, ok, info=''):
    global bad; bad += 0 if ok else 1; print(('PASS ' if ok else 'FAIL ') + name + (f'  [{info}]' if info != '' else ''))
SIZES = {'phone_land': (844, 390), 'phone_port': (390, 844), 'small_land': (667, 375), 'small_port': (360, 640), 'tablet': (1180, 820), 'tablet_port': (820, 1180)}
BOX = """(sel)=>{const o=[];for(const s of sel){for(const e of document.querySelectorAll(s)){const r=e.getBoundingClientRect(),c=getComputedStyle(e);if(r.width<2||r.height<2||c.visibility==='hidden'||c.display==='none'||+c.opacity<.05)continue;o.push([s+(e.id?'':''),r.left,r.top,r.right,r.bottom])}}return o}"""
def over(a, b): return min(a[3], b[3]) - max(a[1], b[1]) > 3 and min(a[4], b[4]) - max(a[2], b[2]) > 3
names = []
with sync_playwright() as p:
    b = T.launch(p)
    for nm, (w, h) in SIZES.items():
        ctx = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=1, is_mobile=True, has_touch=True); pg = ctx.new_page(); logs = []
        pg.on('console', lambda m: logs.append(f'[{m.type}] {m.text}')); pg.on('pageerror', lambda e: logs.append(f'[pageerror] {e}'))
        pg.goto(f'http://127.0.0.1:{T.PORT}/marrowdeep.html?test&q=low', wait_until='load'); J = lambda s: pg.evaluate('MD.eval(' + json.dumps(s) + ')')
        while not pg.evaluate('!!(window.MD && MD.ready)'): time.sleep(.2)
        pic = lambda s: (pg.evaluate('MD.render()'), pg.screenshot(path=os.path.join(T.OUT, f'tc_{nm}_{s}.png')), names.append(f'tc_{nm}_{s}')) if SHOTS else None
        def fits(sel, what, scroll=False):
            r = pg.evaluate(f"(()=>{{const e=document.querySelector('{sel}');const r=e.getBoundingClientRect();return [r.left,r.top,r.right,r.bottom,e.scrollHeight,e.clientHeight]}})()"); ok = r[0] >= -1 and r[2] <= w + 1 and (r[1] >= -1 and r[3] <= h + 1); ck(f'{nm}: {what} fits', ok, '' if ok else str([round(x) for x in r])); return r
        ck(f'{nm}: touch is on by itself', J('TOUCH') and pg.evaluate("document.body.classList.contains('touch')"))
        # menu: every button reachable
        m = pg.evaluate("(()=>{const e=document.getElementById('menu');return [e.scrollHeight,e.clientHeight,e.scrollWidth,e.clientWidth]})()"); ck(f'{nm}: menu not wider than the screen', m[2] <= m[3] + 1, str(m)); pic('menu')
        for i in ('newB', 'lvlB', 'setB', 'howB'):
            pg.evaluate(f"document.getElementById('{i}').scrollIntoView({{block:'center'}})"); r = pg.evaluate(f"(()=>{{const r=document.getElementById('{i}').getBoundingClientRect();return [r.left,r.top,r.right,r.bottom]}})()"); ck(f'{nm}: {i} can be reached', r[1] >= -1 and r[3] <= h + 1 and r[3] - r[1] >= 38, '' if r[1] >= -1 and r[3] <= h + 1 and r[3] - r[1] >= 38 else str(r))
        for i, what in (('setB', 'settings'), ('howB', 'how to play'), ('lvlB', 'levels')): pg.tap('#' + i); fits('#panel .card', what); pic(what.split()[0]); pg.evaluate("document.getElementById('panX').scrollIntoView()"); pg.tap('#panX')
        # play
        pg.tap('#newB'); ck(f'{nm}: a tap starts the game', J('G.state') == 'play'); J("MD.start(1);MD.at(12,2.1,1.5,0);for(let i=0;i<5;i++)KIT.own[i]=true,KIT.mag[i]=wst(i).mag,KIT.res[i]=30;HUD.ammo();HUD.obj('Get the pump running again');HUD.boss({bn:'THE GARDENER',bf:()=>.6,hp:1,max:1});MD.step(.2);1")
        S = ['#fireB', '#reloadB', '#dodgeB', '#pingB', '#swapB', '#useB', '#pauseB', '#vit', '#wep', '#bossBox', '#objBox']; J("HUD.use({label:'x'});1"); B = pg.evaluate(BOX, S); hit = [f'{x[0]} over {y[0]}' for i, x in enumerate(B) for y in B[i + 1:] if over(x, y)]; ck(f'{nm}: nothing on screen overlaps', not hit, ', '.join(hit)); out = [x[0] for x in B if x[1] < -1 or x[2] < -1 or x[3] > w + 1 or x[4] > h + 1]; ck(f'{nm}: nothing runs off the screen', not out, str(out)); small = [f'{x[0]} {round(x[3]-x[1])}x{round(x[4]-x[2])}' for x in B if x[0].endswith('B') and min(x[3] - x[1], x[4] - x[2]) < 44]; ck(f'{nm}: buttons are thumb-sized', not small, str(small)); pic('play'); J("HUD.use(null);HUD.boss(null);1")
        # two and three fingers at once
        cdp = ctx.new_cdp_session(pg); pts = {}
        def touch(kind, i=None, x=None, y=None):
            if kind != 'touchEnd' and i is not None: pts[i] = (x, y)
            if kind == 'touchEnd': a, c = pts.pop(i); cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': [{'x': a, 'y': c, 'id': i}]}); return   # touchEnd lists the finger that lifts
            cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': [{'x': a, 'y': c, 'id': k} for k, (a, c) in pts.items()]})
        J("MD.start(0);MOBS.length=0;1"); lx, ly = w * .2, h * .66; p0 = J('PL.p.slice()'); y0 = J('PL.yaw'); s0 = J('G.stats.shots'); fb = pg.evaluate("(()=>{const r=document.getElementById('fireB').getBoundingClientRect();return [(r.left+r.right)/2,(r.top+r.bottom)/2]})()")
        touch('touchStart', 1, lx, ly); touch('touchMove', 1, lx, ly - 45); touch('touchStart', 2, *fb); J('MD.step(.3);1'); touch('touchMove', 2, fb[0] - 60, fb[1] - 6); J('MD.step(.5);1')
        d = J('PL.p.slice()'); ck(f'{nm}: move, fire and aim together', abs(d[0] - p0[0]) + abs(d[2] - p0[2]) > .5 and J('G.stats.shots') > s0 and abs(J('PL.yaw') - y0) > .1, f"moved {abs(d[0]-p0[0])+abs(d[2]-p0[2]):.1f} m, {J('G.stats.shots') - s0} shots, turned {abs(J('PL.yaw') - y0):.2f}")
        touch('touchEnd', 2); s1 = J('G.stats.shots'); J('MD.step(.5);1'); ck(f'{nm}: letting go stops the fire', J('G.stats.shots') == s1); y1 = J('PL.yaw'); touch('touchStart', 3, w * .62, h * .3); touch('touchMove', 3, w * .62 + 50, h * .3); J('MD.step(.1);1'); ck(f'{nm}: drag on the right looks', abs(J('PL.yaw') - y1) > .1, round(J('PL.yaw') - y1, 2)); touch('touchEnd', 3); touch('touchEnd', 1); J('MD.step(.4);1'); q = J('PL.p.slice()'); J('MD.step(.5);1'); q2 = J('PL.p.slice()'); ck(f'{nm}: lifting the thumb stops', abs(q[0] - q2[0]) + abs(q[2] - q2[2]) < .05)
        # a lost finger must not leave the stick stuck
        touch('touchStart', 4, lx, ly); touch('touchMove', 4, lx + 40, ly); pts.clear(); cdp.send('Input.dispatchTouchEvent', {'type': 'touchCancel', 'touchPoints': []}); J('MD.step(.5);1'); q = J('PL.p.slice()'); J('MD.step(.4);1'); q2 = J('PL.p.slice()'); ck(f'{nm}: a lost finger lets go of the stick', abs(q[0] - q2[0]) + abs(q[2] - q2[2]) < .05); touch('touchStart', 5, lx, ly); touch('touchMove', 5, lx, ly - 45); J('MD.step(.4);1'); q3 = J('PL.p.slice()'); ck(f'{nm}: the next touch works', abs(q3[0] - q2[0]) + abs(q3[2] - q2[2]) > .3); touch('touchEnd', 5)
        for i, t in (('dodgeB', 'PL.dodgeCd>0'), ('pingB', 'PL.pingCd>0'), ('reloadB', 'WS.rel>0||KIT.mag[0]===wst(0).mag')):
            pg.tap('#' + i); J('MD.step(.1);1'); ck(f'{nm}: {i[:-1]} button', J(t))
        # cards
        J("PL.p=[...(W.inter.find(u=>u.bench).stand||W.inter.find(u=>u.bench).p)];MD.step(.2);1"); ck(f'{nm}: use button appears at the fabricator', J("!document.getElementById('useB').classList.contains('hidden')")); pg.tap('#useB'); J('MD.step(.1);1'); ck(f'{nm}: fabricator opens', J('G.state') == 'bench'); r = pg.evaluate("(()=>{const e=document.querySelector('.benchW'),c=[...document.querySelectorAll('.uc')].map(x=>x.getBoundingClientRect());return [e.scrollHeight-e.clientHeight,Math.max(...c.map(q=>q.right)),Math.min(...c.map(q=>q.left)),Math.max(...c.map(q=>q.bottom))]})()"); ck(f'{nm}: cards fit without scrolling', r[0] <= 2 and r[1] <= w + 1 and r[2] >= -1 and r[3] <= h, str([round(x) for x in r])); pic('bench'); time.sleep(.1); pg.tap('.uc:nth-child(1)'); ck(f'{nm}: a tap picks one', J('G.state') == 'play' and J('Object.keys(KIT.up).length') == 1)
        J("HUD.pause(true);1"); fits('#pause .card', 'pause'); pic('pause'); pg.evaluate("document.getElementById('resB').scrollIntoView({block:'center'})"); pg.tap('#resB'); ck(f'{nm}: resume', J('G.state') == 'play')
        J("sayLog(W.inter.find(u=>u.log||/LOG|READ/.test(u.label||''))?'LOG':'LOG','Line one of a log.\\n'.repeat(9));1"); fits('#note .card', 'log'); pg.evaluate("document.getElementById('noteX').scrollIntoView()"); pg.tap('#noteX'); J("HUD.results();1"); fits('#results .card', 'results'); pic('results')
        # turning the phone over while playing
        J("document.getElementById('results').classList.add('hidden');MD.start(0);1"); pg.set_viewport_size({'width': h, 'height': w}); time.sleep(.2); pg.evaluate('MD.render()'); ck(f'{nm}: turning the screen keeps playing', J('G.state') == 'play' and J('Math.abs(CAM.asp-innerWidth/innerHeight)<.02'), round(J('CAM.asp'), 2))
        e = [l for l in logs if 'error' in l.lower() and '404' not in l]; ck(f'{nm}: no errors', not e, str(e[:2])); ctx.close()
    b.close()
print('failed:', bad)
if names:
    for nm in SIZES: k = [n for n in names if n.startswith(f'tc_{nm}_')]; os.system(f'cd {T.ROOT} && python3 test/sheet.py tc_{nm}.jpg {" ".join(k)} {4 if SIZES[nm][0] > SIZES[nm][1] else 8} > /dev/null')

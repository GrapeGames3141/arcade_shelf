"""Two whole series through the real page: races, shop, bin, mending, final standings. python3 test/series.py [quality]"""
import sys, os, time, random
from playwright.sync_api import sync_playwright
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.makedirs(R + '/test/out', exist_ok=True); q = sys.argv[1] if len(sys.argv) > 1 else 'low'; errs = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--js-flags=--expose-gc', '--enable-precise-memory-info']); pg = b.new_page(viewport={'width': 640, 'height': 360}); pg.on('console', lambda m: errs.append(m.text[:300]) if m.type == 'error' else None); pg.on('pageerror', lambda e: errs.append(str(e)[:500])); pg.goto(f'file://{R}/jimbosjamboree.html?test&q={q}'); J = lambda s: pg.evaluate('(s)=>{const r=(0,eval)(s);return r===undefined||typeof r==="object"?null:r}', s); idle = lambda: pg.wait_for_function('!JJ.G.loading&&!JJ.G.busy', timeout=100000); pg.wait_for_function('JJ.ready&&!JJ.G.loading&&!JJ.G.busy', timeout=100000); J('SND.wake();0')
    for s, (who, diff) in enumerate((('granny' if 0 else 'mabel', 'mid'), ('otis', 'hard'))):
        J(f"UI.q.who='{who}';CR.start('{who}','{diff}');G.intro();0"); idle()
        for r in range(4):
            t = time.time(); J("G.lineup();JJ.bot(.97);0")
            for _ in range(200):
                if J('JJ.run(2);JJ.step(1/30);G.st') != 'race': break
            bad = J("RC.M.some(m=>!isFinite(m.x+m.y+m.z+m.yaw+m.temp)||Object.values(m.dmg).some(d=>!(d>=0&&d<=1)))"); print(who, 'race', r + 1, J('RC.id'), 'place', J('CAR.last.place'), 'cash', J('CAR.cash'), 'lost', J('CAR.last.lost||"-"'), 'NaN' if bad else '', f'{time.time() - t:.0f}s', 'meshes', J('Object.keys(MESH).length'), 'mowers', J('Object.keys(MODELS.m).length'), 'heap', J('(performance.memory.usedJSHeapSize/1e6)|0'), 'gl', J('gl.getError()'))
            J('UI.acts.toshop();0'); idle()
            if r < 3:
                J("JJ.step(.2);for(let i=0;i<6;i++)UI.acts.buy(i);UI.acts.dig();JJ.step(.2);for(const k of SYS){UI.acts.tab('fix');UI.acts.mend(k)}UI.acts.tape('frm');UI.acts.tab('pile');JJ.step(.2);0"); print('   kit', J('SLOTS.map(s=>CAR.kit[s]).join(" ")'), 'dmg', J('SYS.map(k=>CAR.dmg[k].toFixed(2)).join("/")'), 'cash', J('CAR.cash')); J('UI.acts.next();0'); idle()
        print('   standings', pg.inner_text('h2').replace('\n', ' | ')[:120]); J('UI.acts.endcup();0'); idle()
    print('errors', errs[:8] or 'none'); b.close()

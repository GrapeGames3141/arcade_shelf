"""Clicks through the real interface the way a player would. Usage: python test/flow.py [desktop|phone]"""
import os, sys, json, pathlib
from playwright.sync_api import sync_playwright
here = pathlib.Path(__file__).resolve().parent
out = here / 'out'; out.mkdir(exist_ok=True)
url = (here.parent / 'lineage.html').as_uri()
mode = sys.argv[1] if len(sys.argv) > 1 else 'desktop'
opt = dict(viewport={'width': 1280, 'height': 720}) if mode == 'desktop' else dict(viewport={'width': 390, 'height': 844}, device_scale_factor=2, has_touch=True, is_mobile=True)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), headless=True,
        args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'])
    ctx = b.new_context(**opt); pg = ctx.new_page(); logs = []
    pg.on('console', lambda m: logs.append(m.type + ': ' + m.text) if m.type == 'error' and 'ReadPixels' not in m.text else None)
    pg.on('pageerror', lambda e: logs.append('PAGEERROR: ' + str(e)))
    pg.goto(url + '?test&q=low'); pg.wait_for_function('window.LN', timeout=90000)
    ev = lambda s: pg.evaluate(s)
    def tap(x, y):
        (pg.touchscreen.tap if mode == 'phone' else pg.mouse.click)(x, y)
    def at(expr):   # screen position of a world point given as JS returning [x,y,z]
        r = ev("(()=>{const w=%s,p=LN.project(w[0],w[1],w[2]),b=document.getElementById('c').getBoundingClientRect();return[p[0]+b.left,p[1]+b.top]})()" % expr); return r
    pg.click('#bBegin'); ev('LN.sim(1)'); ev('LN.frame()')
    print('begun', ev('LN.state().state'), 'phone layout', ev('LN.UI.phone'), 'tab', ev('LN.UI.tab'))
    ev('LN.UI.select(null)'); ev('LN.frame()')
    # tap a creature of mine
    c = "(()=>{const c=LN.G.cr.find(c=>c.cl===0),p=LN.crPos(c);return[p[0],p[1]+.6,p[2]]})()"
    x, y = at(c); tap(x, y); print('tap creature ->', ev('LN.G.sel&&LN.SP[LN.G.sel.sp].id'), 'cHas shown', ev("!document.getElementById('cHas').classList.contains('hide')"))
    # tap the ground two tiles away: direct move order
    g = "(()=>{const c=LN.G.sel,x=(c.i+2.5)*4,z=(c.j+.5)*4;return[x,Math.max(LN.H(x,z),LN.sea()),z]})()"
    x, y = at(g); tap(x, y); print('tap ground -> cmd', ev('LN.G.sel.cmd'), ev('[LN.G.sel.i,LN.G.sel.j,LN.G.sel.ti,LN.G.sel.tj]'))
    ev('LN.sim(6)'); print('after 6 s it is at', ev('[LN.G.sel.i,LN.G.sel.j]'), 'cmd', ev('LN.G.sel.cmd'))
    # buttons
    pg.click('#cBtns button[data-c=stay]'); print('stay ->', ev('LN.G.sel.cmd')); pg.click('#cBtns button[data-c=clear]'); print('clear ->', ev('LN.G.sel.cmd'))
    pg.click('#cAll'); print('whole species', ev('LN.UI.all')); pg.click('#cBtns button[data-c=stay]'); print('all staying:', ev("LN.G.cr.filter(c=>c.cl===0).map(c=>c.cmd).join(',')")); pg.click('#cBtns button[data-c=clear]'); pg.click('#cAll')
    pg.click('#cNext'); print('next ->', ev('LN.G.sel.id'))
    # species window
    if mode == 'phone': pg.click('#tabs button[data-w=species]')
    T = "(()=>{const v=LN.G.clades[0].sp[LN.G.sel.sp].specT;return v<0?'none':LN.SP[v].id})()"
    print('species target at the start', ev(T), 'options', ev("document.getElementById('spcSel').options.length"))
    ev("LN.UI.later=null;LN.UI.lastSlow=0;LN.UI.lastHud=0"); ev('LN.play(.2)')
    if ev('LN.UI.open.fork'): pg.click('#fLater'); print('choice came up by itself; decided later')
    ev("LN.UI.later=null"); ev('LN.play(.2)'); print('alert:', ev("document.getElementById('alert').textContent"))
    pg.click('#alert'); assert ev('LN.UI.open.fork'), 'alert should open the choice'; pg.click('.fk'); print('chosen from the cards ->', ev(T)); assert ev(T) != 'none'
    pg.select_option('#spcSel', '-1'); print('cleared in the Species window ->', ev(T)); assert ev(T) == 'none'; ev('LN.UI.lastHud=0;LN.frame()')
    pg.click('#aimBtn'); print('aimed with the button ->', ev(T)); assert ev(T) != 'none'
    ev("const e=document.getElementById('a0');e.value=60;e.dispatchEvent(new Event('input'))"); print('alloc', ev("LN.G.clades[0].sp[LN.G.sel.sp].alloc.map(v=>v.toFixed(2)).join('/')"))
    # tree
    pg.click('#treeBtn'); print('tree open', ev('LN.UI.open.tree'), 'nodes', ev("document.querySelectorAll('.nd').length"), 'paused', ev('LN.UI.modal()'))
    pg.click('.nd.cand'); print('tree selected', ev('LN.SP[LN.UI.treeSel].id'), 'buttons', ev("document.querySelectorAll('[data-aim]').length"))
    pg.click('[data-aim]'); print('evolve toward ->', ev("Object.values(LN.G.clades[0].sp).map(c=>c.specT>=0?LN.SP[c.specT].id:'-').join(',')"))
    pg.screenshot(path=str(out / (mode + '-flow-tree.png'))); pg.click('#wTree .x'); print('tree closed', not ev('LN.UI.open.tree'))
    # speed, pause, game window
    pg.click('#spd button[data-s="4"]'); print('speed', ev('LN.G.speed')); pg.click('#spd button[data-s="0"]'); print('paused speed', ev('LN.G.speed')); pg.click('#spd button[data-s="1"]')
    pg.click('#tabs button[data-w=game]' if mode == 'phone' else '#bGame'); print('game window', ev('LN.UI.open.game')); pg.click('#pScroll'); print('scroll mode', ev('LN.UI.scroll')); pg.click('#pScroll'); pg.click('#pRes')
    # select a rival, attack it with mine
    ev("(()=>{const r=LN.G.cr.find(c=>c.cl!==0);LN.UI.select(r)})()"); ev('LN.UI.lastHud=0;LN.frame()')
    if mode == 'phone': pg.click('#tabs button[data-w=creature]') if ev("LN.UI.tab!=='creature'") else None
    print('rival selected; attack button says:', ev("document.getElementById('cAtk').textContent")); pg.click('#cAtk'); print('my creature cmd', ev("LN.UI.lastOwn.cmd"))
    pg.click('#cTrain'); print('training against', ev("LN.SP[LN.G.clades[0].sp[LN.UI.lastOwn.sp].cmbT].id"))
    if mode == 'desktop':
        pg.mouse.move(1000, 60); pg.mouse.down(); pg.mouse.move(820, 200, steps=3); pg.mouse.up(); print('creature window dragged to', ev("document.getElementById('wCreature').style.left"))
        pg.click('#wbtns button[data-w=map]'); print('map closed', not ev('LN.UI.open.map')); pg.click('#wbtns button[data-w=map]')
        pg.mouse.move(400, 300); pg.mouse.down(); pg.mouse.move(300, 300, steps=4); pg.mouse.up(); print('dragged map, cam', ev('[LN.CAM.tx.toFixed(1),LN.CAM.tz.toFixed(1)]'))
    else:
        pg.click('#tabs button[data-w=creature]'); print('dock collapsed', ev('LN.UI.tab'), 'view height', ev('LN.VIEW.h')); ev('LN.frame()'); print('view height after', ev('LN.VIEW.h'))
    s = ev('LN.sim(40,8)'); print('after 40 s at 8x', json.dumps(s)[:230])
    ev('LN.frame()'); pg.screenshot(path=str(out / (mode + '-flow-end.png')))
    for l in logs: print(l)
    b.close()

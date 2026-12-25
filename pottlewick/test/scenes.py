"""Staged moments for looking at: python3 test/scenes.py <outdir> [w h dpr]"""
import sys, pathlib
from playwright.sync_api import sync_playwright
HERE = pathlib.Path(__file__).resolve().parent.parent; out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
w, h, d = (int(sys.argv[2]), int(sys.argv[3]), float(sys.argv[4])) if len(sys.argv) > 4 else (390, 660, 2)
P = "const g=PW.g,H=(x,y)=>Object.assign(g.hero,{x,y,nx:x,ny:y,moving:false,t:0,inv:0,path:null}),M=(x,y,dir,o)=>Object.assign(g.man,{x,y,nx:x,ny:y,moving:false,t:0,dir,wait:9,path:null},o||{});"
S = {
 'sight': ('easy', P + "H(0,2);M(3,3,[1,0])", 500), 'hm': ('easy', P + "H(5,3);M(3,3,[1,0],{notice:.3})", 180), 'hide-near': ('easy', P + "H(6,3);M(5,3,[1,0])", 700),
 'chase': ('medium', P + "H(6,5);M(3,5,[1,0],{mode:'chase',notice:1});g.last={x:6,y:5}", 380), 'hide-can': ('medium', P + "H(4,5);M(8,9,[0,1])", 500),
 'cat': ('medium', P + "H(2,10);M(8,5,[0,1]);g.cat.stir=.6", 180), 'meow': ('medium', P + "H(2,9);M(8,5,[0,1]);g.cat.stir=.98", 480), 'catrun': ('medium', P + "H(3,6);M(8,5,[0,1]);g.cat.stir=.99;H(2,9);PW.core.update(g,.05);H(3,6)", 1000),
 'gateopen': ('medium', P + "g.hasKey=true;g.gatesOpen['4,2']=true;H(3,2);M(8,9,[0,1])", 400), 'ready': ('medium', P + "g.items.forEach(i=>i.got=true);g.apples=5;g.hasKey=true;H(3,3);M(8,9,[0,1])", 500),
 'crunch': ('hard', P + "H(3,1);H(2,2);M(4,4,[0,1]);PW.core.swipe(g,[1,0],false)", 420), 'caught': ('hard', P + "H(6,3);M(6,4,[0,-1],{mode:'chase'})", 500), 'iris': ('hard', P + "H(6,3);M(6,4,[0,-1],{mode:'chase'})", 1600),
 'late': ('hard', P + "g.time=79;H(8,3);M(8,2,[0,1])", 700), 'scarf': ('hard', P + "g.scarf=true;H(5,6);M(8,2,[0,1])", 400),
 'win': ('hard', P + "g.items.forEach(i=>i.got=true);g.apples=7;g.scarf=true;H(1,0);PW.core.swipe(g,[-1,0],false);M(8,2,[0,1])", 900), 'winpage': ('hard', P + "g.time=30;g.items.forEach(i=>i.got=true);g.apples=7;g.scarf=true;H(1,0);PW.core.swipe(g,[-1,0],false);M(8,2,[0,1])", 4000), 'over': ('hard', P + "g.time=89.6;g.apples=4", 1900), 'over2': ('medium', P + "g.lives=1;g.apples=1;H(3,5);M(4,9,[0,1]);H(3,9);M(3,9,[0,1])", 3600)}
with sync_playwright() as p:
    b = p.chromium.launch(); cx = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=d, has_touch=True, is_mobile=True); pg = cx.new_page(); errs = []
    pg.on('console', lambda m: errs.append(m.text) if m.type in ('error', 'warning') else None); pg.on('pageerror', lambda e: errs.append('PAGEERROR ' + str(e) + (e.stack or '')[:300]))
    pg.goto((HERE / 'pottlewick.html').as_uri()); pg.wait_for_function('window.PW && PW.mode==="menu"', timeout=20000)
    for n, (lv, js, ms) in S.items():
        pg.evaluate('PW.menu()'); pg.locator(f'.lv.{lv}').tap(); pg.locator('[data-do=go]').tap(); pg.evaluate('()=>{' + js + '}'); pg.wait_for_timeout(ms); pg.screenshot(path=str(out / f'{n}.png'))
    print('errors', errs); b.close()

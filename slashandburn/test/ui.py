"""Pictures of every screen at desktop and phone sizes: python test/ui.py [name...]"""
import sys, os, json
sys.argv = [sys.argv[0]] + sys.argv[1:]
want = sys.argv[1:]; sys.argv = sys.argv[:1]
import importlib.util
spec = importlib.util.spec_from_file_location('shot', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'shot.py')); S = importlib.util.module_from_spec(spec); spec.loader.exec_module(S)
from playwright.sync_api import sync_playwright
SIZES = [('desk', 1280, 720, False), ('port', 390, 760, True), ('land', 844, 390, True), ('small', 667, 331, True), ('tab', 1024, 700, True)]
PRE = "SB.start({seed:11,quick:true});SB.step(.5);"
WAVE = "SB.start({seed:11,quick:true});SB.eval('G.god=true;G.pl.x=-9;G.pl.z=21;CAM.tx=-9;CAM.tz=21;toastQ=[];0');SB.step(1.2);"
SCR = {
 'menu': "for(let i=0;i<3;i++)SB.tick(.05)",
 'play': PRE + "SB.eval('IN.touch&&(IN.stick={id:1,x0:110,y0:innerHeight-150,x:140,y:innerHeight-180},stickDraw());0')",
 'lesson': "SB.start({seed:11});SB.step(3);SB.eval('IN.touch&&(IN.stick={id:1,x0:110,y0:innerHeight-150,x:110,y:innerHeight-200},stickDraw());toastT=0;0')",
 'wave': WAVE + "SB.step(4.2);SB.eval('IN.touch&&(IN.stick={id:1,x0:100,y0:innerHeight-120,x:124,y:innerHeight-150},stickDraw(),IN.burnT={id:2,x:innerWidth-130,y:innerHeight-150,sx:innerWidth-90,sy:innerHeight-110,fl:1},$(\"burnB\").classList.add(\"on\"),burnDraw(),inputStep(.01));0');SB.step(.5)",
 'calm': WAVE + "SB.step(1);SB.eval('G.mobs.forEach(m=>m.wv&&(m.dead=true));G.wave.list.length=0;0');SB.step(1.5)",
 'root': WAVE + "SB.step(1);SB.eval('G.wave.st=\"done\";G.wave.r.wave=2;G.mobs.forEach(m=>m.wv&&(m.dead=true));G.wave.list.length=0;G.pl.x=G.roots[0].x+3.4;G.pl.z=G.roots[0].z+2.6;hurtRoot(G.roots[0],90,\"fire\");0');SB.step(.6)",
 'cards': PRE + "SB.eval('G.bonus=0;G.cards={reach:1};G.tier=1;offerCards();0')",
 'cards5': PRE + "SB.eval('G.bonus=2;G.tier=1;offerCards();0')",
 'pause': PRE + "SB.eval('G.cards={reach:2,napalm:1,grow:1,hide:1};togglePause();0')",
 'dead': PRE + "SB.eval('G.mode=\"dead\";HUD.dead(\"snap\");0')",
 'won': PRE + "SB.eval('G.stats.kills={snap:120,creep:14};G.stats.cut=8123;G.cards={reach:2,napalm:1,grow:1,hide:1};G.stats.time=512;G.mode=\"won\";HUD.won();0')",
 'how': "SB.eval('panel(\"HOW TO PLAY\",HOW());0')", 'set': "SB.eval('panel(\"SETTINGS\",SETS());0')",
 'boss': PRE + "SB.eval('G.roots.forEach(r=>r.dead=true);G.step=3;BOSS.start();toastT=0;0');SB.step(1)",
}
with sync_playwright() as p:
    b = S.launch(p)
    for n, w, h, t in SIZES:
        pg, logs = S.page_for(b, w, h, t, '')
        for k, js in SCR.items():
            if want and k not in want and n + '-' + k not in want: continue
            pg.evaluate("SB.eval('menuShow();0')"); pg.evaluate(js + ';0'); pg.evaluate("SB.eval('if(G.mode===\"play\"){for(let i=0;i<90;i++)camStep(.05,innerWidth,innerHeight);HV.r=undefined;HV.wv=\"\"}0')"); pg.wait_for_timeout(420); S.shot(pg, f'ui-{n}-{k}')
        S.errs(logs); pg.context.close()
    b.close()

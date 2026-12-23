"""Arcade card candidates at full quality, HUD hidden: python3 test/card.py [name ...]  -> test/out/card_<name>.png (1600x1120)"""
import sys, os, json, time
want = sys.argv[1:]; sys.argv = sys.argv[:1]
import shot as T
from playwright.sync_api import sync_playwright
T.Q = 'max'
OWN = "for(let i=0;i<5;i++){KIT.own[i]=true;KIT.mag[i]=wst(i).mag;KIT.res[i]=30}G.god=true;"
SC = {
 'corridor': ["MD.start(0,{power:false});" + OWN + "MD.hud(0);MOBS.length=0;KIT.up.shotgunA=1;KIT.cur=1;MD.at(10.55,8.2,0,.0);const a=spawnMob('husk',[10.2,0,12.0],{yaw:Math.PI}),b=spawnMob('stitcher',[11.15,0,13.4],{yaw:Math.PI}),c=spawnMob('skitter',[10.9,0,10.6],{yaw:Math.PI}),d=spawnMob('skitter',[9.9,0,11.0],{yaw:Math.PI});MD.step(.42);MD.at(10.55,8.2,.03,-.02);1", "FLASH.length=0;INPUT.fire=INPUT.edge=true;MD.step(.034);INPUT.fire=false;1"],
 'lobby': ["MD.start(0,{power:true});" + OWN + "MD.hud(0);MOBS.length=0;KIT.up.pistolA=1;KIT.cur=0;MD.at(9.4,-12.2,Math.PI-.12,.05);const z=G.zones.find(q=>q.id==='boss');const m=spawnMob('stitchlord',[10.4,0,-16.9],{yaw:0});m.stage=0;MD.step(.5);MD.at(9.4,-12.2,Math.PI-.16,.06);1", "1"],
 'green': ["MD.start(1,{power:true});" + OWN + "MD.hud(0);POST.gamma=1.2;MOBS.length=0;KIT.cur=2;MD.at(34.7,-1.2,1.35,.0);window.h=spawnMob('husk',[37.75,floorY(37.7,-.62),-.62],{yaw:-1.7});spawnMob('husk',[42.6,floorY(42.8,1.2),1.2],{yaw:-1.9,alert:false});spawnMob('skitter',[37.0,floorY(36.9,.5),.5],{yaw:-1.6});MD.step(.44);MD.at(34.7,-1.2,1.40,-.05);1", "1"],
}
with sync_playwright() as p:
    b = T.launch(p); pg, logs = T.page_for(b, 1600, 1120)
    for k, steps in SC.items():
        if want and k not in want: continue
        for s in steps: pg.evaluate('MD.eval(' + json.dumps(s) + ')')
        pg.evaluate("document.getElementById('hud2d').style.display='none'"); pg.set_default_timeout(170000); T.shot(pg, 'card_' + k)
    T.errs(logs); b.close()
if not want or 'green' in want:
    from PIL import Image
    Image.open(os.path.join(T.OUT, 'card_green.png')).convert('RGB').resize((800, 560), Image.LANCZOS).save(os.path.join(T.ROOT, 'art', 'marrowdeep-card.webp'), quality=88, method=6)

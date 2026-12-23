"""Looks for flicker that stills cannot show: renders consecutive frames and marks blocks that jump back and forth.
usage: python3 test/flicker.py [scene ...]   -> prints a score per scene, saves test/out/flick_<scene>.png with the worst blocks boxed"""
import sys, os, json, io
want = sys.argv[1:]; sys.argv = sys.argv[:1]
import numpy as np
from PIL import Image, ImageDraw
import shot as T
from playwright.sync_api import sync_playwright
G = "G.god=true;MD.hud(0);OPT.calm=true;"
BOSS = lambda lv, fl, at, n: f"MD.start({lv},{{power:true}});{G}Object.assign(G.flags,{fl});LEVELS[{lv}].restore(G.flags);Object.assign(G.flags,{fl});MD.at({at});G.zones.forEach(z=>{{if(z.id!=='boss')z.st='done'}});MD.step({n});1"
SC = {
 'corridor': f"MD.start(0,{{power:true}});{G}MOBS.length=0;MD.at(10.6,6,0,0);spawnMob('husk',[10.2,0,10.4],{{yaw:2.4,alert:false}}).wake=-1;spawnMob('stitcher',[11.2,0,11.6],{{yaw:-2.2,alert:false}}).wake=-1;MD.step(.3);1",
 'walkers': f"MD.start(0,{{power:true}});{G}MOBS.length=0;MD.at(10.6,4,0,0);spawnMob('husk',[10.2,0,14],{{yaw:3}});spawnMob('spitter',[11.2,0,13],{{yaw:3}});spawnMob('skitter',[10.6,0,11],{{yaw:3}});MD.step(.5);1",
 'stitcher': BOSS(0, "{power:1}", "9.6,-9,Math.PI-.1,0", 5),
 'crops': f"MD.start(1,{{power:true}});{G}MOBS.length=0;MD.at(34.7,-1.2,1.35,0);spawnMob('hulk',[39.4,floorY(39.4,-.7),-.7],{{yaw:-1.6}});MD.step(.3);1",
 'gardener': BOSS(1, "{pump:1}", "GL2.c[0],GL2.c[1]-9,0,.08", 4),
 'choir': BOSS(2, "{drilled:1,landed:1,ride:1}", "62,64,.45,.1", 4),
 'heart': BOSS(3, "{torch:1}", "66,64,.1,.05", 4),
 'shift': f"MD.start(4,{{power:true}});{G}Object.assign(G.flags,{{mast:1,mastOn:1,pre:1}});PL.p=[110,floorY(110,34),34];MD.step(6);for(let i=0;i<900&&BOSSES[0].st!=='crawl';i++)MD.step(1/30);const q=BOSSES[0].seg[2].p;PL.yaw=Math.atan2(q[0]-PL.p[0],q[2]-PL.p[2]);MD.step(.1);1",
 'gun': f"MD.start(0,{{power:true}});{G}MOBS.length=0;for(let i=0;i<5;i++){{KIT.own[i]=true;KIT.mag[i]=wst(i).mag}}KIT.cur=4;MD.at(10.6,6,1.2,0);MD.step(1);1",
}
with sync_playwright() as p:
    b = T.launch(p); pg, logs = T.page_for(b, 640, 360)
    for k, js in SC.items():
        if want and k not in want: continue
        try: pg.evaluate('MD.eval(' + json.dumps(js) + ')')
        except Exception as e: print(k, 'ERR', str(e)[:300]); continue
        fr = []; pg.evaluate('MD.render()')
        for i in range(8): pg.evaluate('MD.step(1/60);MD.render()'); fr.append(np.asarray(Image.open(io.BytesIO(pg.screenshot())).convert('RGB'), np.float32))
        A = np.stack([f[:352, :640].reshape(44, 8, 80, 8, 3).mean((1, 3)) for f in fr]); d1 = np.abs(A[1:] - A[:-1]).max(-1); d2 = np.abs(A[2:] - A[:-2]).max(-1)
        fl = np.maximum(0, np.minimum(d1[1:], d1[:-1]) - d2 * 1.0).mean(0); top = np.dstack(np.unravel_index(np.argsort(-fl.ravel())[:6], fl.shape))[0]; print(f'{k:10s} worst block jumps {fl.max():5.1f} of 255, blocks over 6: {(fl > 6).sum()}', [(int(x) * 8, int(y) * 8) for y, x in top[:3]])
        im = Image.fromarray(fr[-1].astype(np.uint8)); dr = ImageDraw.Draw(im)
        for y, x in zip(*np.where(fl > 6)): dr.rectangle([int(x) * 8, int(y) * 8, int(x) * 8 + 8, int(y) * 8 + 8], outline=(255, 255, 0))
        im.save(os.path.join(T.OUT, f'flick_{k}.png'))
    T.errs(logs); b.close()

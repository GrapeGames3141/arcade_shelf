"""The arcade card picture, 800 x 560, HUD hidden: python test/card.py [seed]"""
import sys, os, json, importlib.util
seed = sys.argv[1] if len(sys.argv) > 1 else '31'; sys.argv = sys.argv[:1]
spec = importlib.util.spec_from_file_location('shot', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'shot.py')); S = importlib.util.module_from_spec(spec); spec.loader.exec_module(S)
from playwright.sync_api import sync_playwright
from PIL import Image
JS = """(()=>{SB.start({seed:%s,quick:true});SKYS.force=.40;G.god=true;const r=G.roots[1];G.mobs.length=0;G.people.forEach(p=>p.st='gone');const P=G.pl;P.x=32.6;P.z=24.6;
cellsIn(31.5,22.5,5.4,k=>{if(GR.g[k]>.1){GR.clip[k]=.9;GR.g[k]=.04;GR.dry[k]=1}});cellsIn(39.5,23,1.5,k=>{GR.heat[k]=2});cellsIn(28.6,18.6,1.7,k=>{GR.heat[k]=2});for(let i=0;i<13;i++)groundTick(1/12);
r.husk=0;r.open=1;const m=[['snap',30.2,21.4,.9],['snap',28.2,23.6,.7],['snap',29.4,26.8,.8],['snap',36.4,24.6,.75],['creep',31.6,17.2,0],['tumble',38.8,26.4,0]];for(const [t,x,z,j] of m){const q=spawnMob(t,x,z,{spawn:1,jaw:j,st:'chase',t:3,hp:900});q.a=Math.atan2(P.x-x,P.z-z);if(t==='tumble'){q.burn=9;q.vx=-3;q.vz=-1}if(t==='creep'){q.st='idle';q.dx=.2;q.dz=.9}}
P.gun=true;P.fuel=90;INP.burn=true;INP.cut=false;INP.mx=INP.mz=0;INP.aim=Math.atan2(30-P.x,21.2-P.z);P.a=P.aim=INP.aim;CAM.zoom=.62;CAM.pitch=43*PI/180;
for(let i=0;i<15;i++){step(1/60);CAM.tx=33.2;CAM.tz=22.2;SB.render(1/60);CAM.shake=0;CAM.hurt=0;P.flash=0;P.hp=100}CAM.tx=33.2;CAM.tz=22.2;SB.render(.001);return 0})()""" % seed
with sync_playwright() as p:
    b = S.launch(p); pg, logs = S.page_for(b, 1200, 840, False, ''); pg.evaluate('SB.eval(' + json.dumps(JS) + ')'); pg.add_style_tag(content='#hud,#scope,#reel{display:none!important}'); pg.evaluate('new Promise(r=>requestAnimationFrame(()=>r()))'); f = os.path.join(S.OUT, 'card.png'); pg.screenshot(path=f); Image.open(f).convert('RGB').resize((800, 560), Image.LANCZOS).save(os.path.join(S.ROOT, 'art', 'slashandburn-card.webp'), quality=88); Image.open(f).convert('RGB').save(os.path.join(S.OUT, 'card.jpg'), quality=90); S.errs(logs); b.close()

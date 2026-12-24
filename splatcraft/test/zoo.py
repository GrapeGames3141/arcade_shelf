"""Creatures in poses, one picture each:  python3 test/zoo.py out.png type:state:t:speed[:view] ...
view: q three-quarter (default), f front, s side, b back, t from above. States are the ones in 46-mobs.js and 48-boss.js."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sc import *
out = sys.argv[1]; L = [a.split(':') for a in sys.argv[2:]]
P = Page(640, 480, 'medium'); P.ready(); P.new(); P.g('UI.root.style.visibility="hidden"; G.spawnT=1e9; HV.hide=true; G.day=.26; SKY.rainT=0; 1'); P.goto(-2.4, 9, -28.6, 0, 0, False, .26); n = []
for k, a in enumerate(L):
    ty = a[0]; st = a[1] if len(a) > 1 else 'idle'; t = float(a[2]) if len(a) > 2 else 0; spd = float(a[3]) if len(a) > 3 else 0; vw = a[4] if len(a) > 4 else 'q'
    P.g("(()=>{ G.mobs.length=0; const [ty,st,t,spd,vw]=" + json.dumps([ty, st, t, spd, vw]) + """, x=-2.4, z=-28.6, f=floorBelow(x,60,z,130), m=addMob(ty,x,f,z,{yaw:0,seed:.3}), T=MOBS[ty]; if(T.size) m.s=T.size; m.plates=T.plates||0; m.st=st; m.t=t; m.spd=spd; m.gait=.35; if(st==='dead'){m.st='idle';m.dead=t;} if(spd) m.anger=5; m.show=1;
      const H=T.h*m.s, an={q:.7,f:0,s:1.57,b:3.6,t:.7}[vw], d=Math.max(1.0,H*1.9+(T.boss?2.0:.4)), ey=f+H*(vw==='t'?1.6:.75), ex=x+Math.sin(an)*d, ez=z+Math.cos(an)*d; VIEW.eye=[ex,ey,ez]; VIEW.f=vnorm([x-ex,f+H*.48-ey,z-ez]); VIEW.up=[0,1,0]; const r=vnorm(vcross(VIEW.f,VIEW.up)); VIEW.right=r; VIEW.upv=vcross(r,VIEW.f); m.vis=true; for(let i=0;i<14;i++) poseAll(1/30); HV.hide=true; SH.force=true; renderFrame(); SH.force=true; renderFrame(); gl.finish(); })()""")
    P.p.screenshot(path=f'{SHOTS}/zoo{k}.png'); n.append(f'zoo{k}')
sheet(out, n, 4 if len(n) > 6 else min(3, len(n)), 1); print('ok' if P.close() else 'ERRORS')

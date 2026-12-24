"""An inspection tour: random places in every kind of country, at random hours, from a player's height. One contact sheet to look over for flaws.
python3 test/tour.py out.png [seed=1337] [tour=1] [n=12] [quality=high] [under]   (under = caves instead)"""
import sys, json, random, math; from sc import *
out = sys.argv[1]; SEED = sys.argv[2] if len(sys.argv) > 2 else '1337'; T = int(sys.argv[3]) if len(sys.argv) > 3 else 1; N = int(sys.argv[4]) if len(sys.argv) > 4 else 12; Q = sys.argv[5] if len(sys.argv) > 5 else 'high'; UNDER = 'under' in sys.argv
R = random.Random(T * 977 + int(SEED) if SEED.isdigit() else T); P = Page(960, 540, Q); P.ready(); P.new(SEED); P.step(30); P.g('G.P.god=true;SKY.rainT=0;G.flags.dry=1;UI.sayT=0;UI.root.style.visibility="hidden";1'); n = []
for i in range(N):
    want = i % 6; day = R.choice([.05, .12, .22, .34, .46, .58, .635, .66, .8, .97]) if not UNDER else .3
    s = json.loads(P.g('''JSON.stringify((()=>{const o=G.gen.mkInfo();for(let k=0;k<4000;k++){const r=60+h01(k,%d,5)*900,a=h01(k,%d,6)*TAU,x=Math.sin(a)*r,z=Math.cos(a)*r,s=G.gen.surface(x,z,o);if(s.b===%d&&s.h>.4)return [x,s.h,z]}return null})())''' % (T * 31 + i, T * 57 + i, want)))
    if not s: continue
    x, h, z = s; yaw = R.uniform(0, 6.28); pit = R.uniform(-.32, .08)
    if UNDER:
        P.goto(x, h + 3, z, yaw, 0, True, day); c = json.loads(P.g('''JSON.stringify((()=>{let best=null;const L=[...WORLD.cols.values()].filter(c=>c.lit);for(let k=0;k<9000;k++){const c=L[Math.floor(h01(k,%d,1)*L.length)],x=c.cx*8+h01(k,2,2)*8,z=c.cz*8+h01(k,3,3)*8,y=-50+h01(k,4,4)*55;if(solid(x,y,z)||G.gen.surface(x,z,WORLD.si||(WORLD.si=G.gen.mkInfo())).h<y+5)continue;const f=floorBelow(x,y,z,8);if(f===null||solid(x,f+1.8,z)||solid(x+.4,f+1,z)||solid(x-.4,f+1,z)||solid(x,f+1,z+.4)||solid(x,f+1,z-.4))continue;let sum=0,mx=0,my=0;for(let a=0;a<12;a++){const h=castLand([x,f+1.6,z],[Math.sin(a/12*TAU),0,Math.cos(a/12*TAU)],30),d=h?h.t:30;sum+=Math.min(d,14);if(d>mx){mx=d;my=a/12*TAU}}if(!best||sum>best[0])best=[sum,x,f,z,my]}return best})())''' % (i + T * 13)))
        if not c: continue
        _, x, h, z, yaw = c; pit = -.05; P.g('G.P.lamp={k:"lantern",n:1};G.P.slots[0]={k:"pick2",n:1};G.P.sel=0;HOOK.changed()')
    P.goto(x, h + .1, z, yaw, pit, UNDER is False, day)
    if not UNDER: f = P.g('floorBelow(G.P.x,62,G.P.z,130)'); P.g(f'G.P.y=Math.max({f},-.4)+.02;G.P.fly=false;CAM.y=G.P.y;CAM.fresh=0;1')
    P.settle(); P.step(20); P.g('UI.sayT=0;1'); P.shot(f'tour{i}'); n.append(f'tour{i}'); print(i, 'country', want, [round(v, 1) for v in (x, h, z)], 'yaw %.2f day %.2f' % (yaw, day), flush=True)
sheet(out, n, 3, .7); print('ok' if P.close() else 'ERRORS')

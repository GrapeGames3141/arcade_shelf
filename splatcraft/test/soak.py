"""Far and long: flies some kilometres across the world on the real page and counts what is left behind.   python3 test/soak.py [km=3] [seed=42]
Fails when graphics objects or memory keep growing, when land goes missing under the player, or on any page error."""
import sys, json, math; from sc import *
KM = float(sys.argv[1]) if len(sys.argv) > 1 else 3; SEED = sys.argv[2] if len(sys.argv) > 2 else '42'
P = Page(640, 360, 'low'); p = P.p
p.evaluate('''()=>{const g=SC.eval('gl'),N=window.NN={};for(const k of ['Buffer','VertexArray','Texture','Framebuffer']){N[k]=0;const a=g['create'+k].bind(g),b=g['delete'+k].bind(g);g['create'+k]=(...x)=>{const o=a(...x);if(o)N[k]++;return o};g['delete'+k]=o=>{if(o)N[k]--;b(o)}}}''')
P.ready(); P.new(SEED, need=80); P.step(30); P.g('G.P.god=true;1'); bad = []; log = []
steps = int(KM * 1000 / 4); yaw = .7
for i in range(steps):
    if i % 120 == 0: yaw += 1.1
    P.g(f'(()=>{{const P=G.P;P.fly=true;P.x+=Math.sin({yaw})*4;P.z+=Math.cos({yaw})*4;const s=G.gen.surface(P.x,P.z,window.SI_||(window.SI_=G.gen.mkInfo())).h;P.y+=(Math.max(s,0)+6-P.y)*.2;P.yaw={yaw};P.vx=P.vy=P.vz=0;CAM.y=P.y}})()'); P.step(2, 1/30, i % 12 == 0)
    if i % 100 == 99:
        P.settle(60); f = P.g('floorBelow(G.P.x,G.P.y+30,G.P.z,130)'); m = p.evaluate('performance.memory?performance.memory.usedJSHeapSize/1048576:0'); r = P.g('JSON.stringify([Math.round(hyp2(G.P.x,G.P.z)),WORLD.cols.size,G.mobs.length,ST.far.size,WORLD.edits.size,G.drops.length])'); n = dict(p.evaluate('NN')); log.append((n, m)); print(i + 1, r, json.dumps(n), f'{m:.0f} MB', 'floor', f and round(f, 1), flush=True)
        if f is None: bad.append('no land under the player at step %d' % i)
P.g('G.P.fly=false;1'); P.step(90); y = P.g('G.P.y'); print('lands at', round(y, 1)); 
if y < -40: bad.append('fell out of the world')
a, b = log[len(log) // 3], log[-1]
for k in a[0]:
    if b[0][k] > a[0][k] * 1.35 + 60: bad.append(f'{k} grows: {a[0][k]} -> {b[0][k]}')
if b[1] > a[1] * 1.6 + 60: bad.append(f'memory grows: {a[1]:.0f} -> {b[1]:.0f} MB')
if not P.close(): bad.append('page errors')
print('PASS' if not bad else 'FAIL ' + '; '.join(bad))

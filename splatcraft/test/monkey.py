"""Random play on the real page: keys, mouse, wheel, menus, building, fighting, falling, saving. Looks only for page errors and broken numbers.
python3 test/monkey.py [seed=1] [steps=6000] [mode=survival|build] [touch]"""
import sys, random, json; from sc import *
S = int(sys.argv[1]) if len(sys.argv) > 1 else 1; N = int(sys.argv[2]) if len(sys.argv) > 2 else 6000; MODE = sys.argv[3] if len(sys.argv) > 3 else 'survival'; R = random.Random(S)
P = Page(800, 450, 'low'); p = P.p; P.ready(); P.new(str(100 + S), mode=MODE, diff=S % 3, need=80); P.step(20)
KEYS = [k for k in 'wasdefcbmjq12345678'] + ['Tab', 'Space', 'Shift', 'Escape', 'Control']; down = set(); trail = []
P.g('''(()=>{const P=G.P;[['pick3',1],['axe3',1],['shovel3',1],['blade3',1],['bow',1],['torchitem',40],['roast',9],['stone',200],['wood',200],['fibre',90],['clay',90],['copperbar',30],['ironbar',30],['arrow',60],['coal',60],['sapling',5],['soil',200],['brick',90],['plank',60]].forEach((s,i)=>{if(ITEMS[s[0]])P.slots[i]={k:s[0],n:s[1]}});HOOK.changed()})()''')
bad = None
for i in range(N):
    r = R.random(); a = ''
    if r < .30: k = R.choice(KEYS); a = 'key ' + k; (p.keyboard.up if k in down else p.keyboard.down)(k); down ^= {k}
    elif r < .36: k = R.choice(KEYS); a = 'press ' + k; p.keyboard.press(k); down.discard(k)
    elif r < .56: x, y = R.uniform(0, 800), R.uniform(0, 450); a = f'move {x:.0f},{y:.0f}'; p.mouse.move(x, y)
    elif r < .66: b = R.choice(['left', 'left', 'right']); a = 'click ' + b; p.mouse.click(R.uniform(0, 800), R.uniform(0, 450), button=b)
    elif r < .72: a = 'down'; p.mouse.down()
    elif r < .78: a = 'up'; p.mouse.up()
    elif r < .82: a = 'wheel'; p.mouse.wheel(0, R.choice([-120, 120]))
    elif r < .86:
        a = 'button'; q = p.evaluate('''r=>{const B=[...document.querySelectorAll('button:not([disabled])')].filter(b=>b.offsetParent&&!/shelf|copy|delete|file|quit|leave/i.test(b.textContent+(b.dataset.a||'')));if(!B.length)return '';const b=B[Math.floor(r*B.length)];const t=(b.dataset.a||'')+':'+(b.dataset.v||'')+' '+b.textContent.slice(0,20);b.click();return t}''', R.random()); a += ' ' + q
    elif r < .88: a = 'look'; P.g(f'G.P.yaw={R.uniform(0, 6.28)};G.P.pitch={R.uniform(-1.4, 1.2)};1')
    elif r < .885: t = R.choice(['mudkin', 'rootling', 'cragback', 'wolf', 'boar', 'bear', 'spider', 'deer', 'shardling']); a = 'mob ' + t; P.g(f"(()=>{{const P=G.P,x=P.x+3,z=P.z+3,f=floorBelow(x,P.y+4,z,40);if(f!==null)addMob('{t}',x,f,z,{{st:'idle'}})}})()")
    elif r < .888: a = 'night'; P.g(f'G.day=Math.floor(G.day)+{R.choice([.2, .55, .8, .95])};1')
    elif r < .890: a = 'hurt'; P.g('G.P.hp=Math.min(G.P.hp,8);1')
    elif r < .892: a = 'teleport'; P.g(f'(()=>{{const P=G.P;P.x+={R.uniform(-300, 300)};P.z+={R.uniform(-300, 300)};const s=G.gen.surface(P.x,P.z,G.gen.mkInfo()).h;P.y=Math.max(s,0)+3;P.vy=0}})()')
    trail.append(a); 
    for k in range(R.choice([1, 1, 2, 4])): P.step(1, R.choice([1/60, 1/30, 1/20]), i % 40 == 0 and k == 0)
    if i % 50 == 0:
        v = P.g("G?JSON.stringify([G.P.x,G.P.y,G.P.z,G.P.hp,G.P.yaw,G.P.pitch].map(v=>Number.isFinite(v))):'[true]'")
        if 'false' in v: bad = 'broken numbers at step %d: %s' % (i, P.g('JSON.stringify([G.P.x,G.P.y,G.P.z,G.P.hp,G.P.yaw,G.P.pitch])')); break
        if P.g('G?0:1'): P.new(str(200 + i), mode=MODE, diff=S % 3, need=80)
        if any(l.startswith('PAGEERROR') or l.startswith('error') for l in P.logs): bad = 'page error near step %d' % i; break
    if i % 1000 == 999: print(i + 1, P.g("JSON.stringify([UI.scr,Math.round(G.P.x),Math.round(G.P.y),Math.round(G.P.z),Math.round(G.P.hp),+G.day.toFixed(2),G.mobs.length,G.pieces.size,G.stat.bites||0])"), flush=True)
if bad: print('last moves:', ' | '.join(trail[-60:]))
ok = P.close(); print('PASS' if ok and not bad else 'FAIL ' + str(bad))

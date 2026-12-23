"""The people: is the aiming ring honest about where they will be (falcon, umbrellas and obstacles out of the way), does every pose draw, and how much variety does a flight show?
   python pigeon/test/people.py                      (about a minute)
   python pigeon/test/people.py poses suit:kettle:1.3 woman:act:phone:1 ...    also writes people-poses.jpg, five to a row
       role:reaction:seconds   or   role:act:what:seconds     (names: ROLES, REACT and ACT in pigeon.html)"""
import base64
import collections
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parents[2]
ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required']
URL = (ROOT / 'pigeon/pigeon.html').as_uri()

AIM = """()=>{let n=0,ok=0,moving=0,movingHit=0,bad=[];for(let l=1;l<=15;l++){BIRD.start(l);BIRD.auto(false);FAL.next=9999;for(let k=0;k<S.n;k++){cell(k).obs=[];cell(k).tg=cell(k).tg.filter(t=>!t.umb)}let wait=0,q=null,mv=0;for(let f=0;f<4200&&S.state==='play'&&!S.finale;f++){S.inv=9;S.ammo=5;S.burrito=0;S.xl=0;if(S.py<3.2&&!S.held)flapDown();else if(S.held)flapUp();advance(1/60);
  if(wait>0){wait-=1/60;if(wait<=0){n++;moving+=mv;if(q.hit){ok++;movingHit+=mv}else bad.push(q.type);q=null}continue}
  const L=landing(),t=L.tg;if(t&&t.D&&!t.hit&&!t.D.friend&&!(t.umb&&!t.umbHit)&&f%3===0){q=t;tgt(t);mv=t.v>0?1:0;S.cool=0;drop();wait=1.6}}}return {drops:n,hit:ok,moving,movingHit,missed:bad.join(' ')}}"""
POSES = """()=>{let bad=[],n=0;BIRD.start(1);setCamera(.016);for(const role in ROLES)for(const k of [...Object.keys(REACT),...Object.keys(ACT).map(a=>'@'+a)]){const act=k[0]==='@',t={type:'suit',D:TT.suit,c:cell(4),bx:26,x:26,z:0,ph:1,hit:0,seed:5,role,born:0,room:[17,35],hx:0,snack:'taco',plan:act?[{t:0,T:9,x:26,d:0,a:k.slice(1),dir:1,v:0}]:null,rx:k,act:''};
  for(let a=0;a<6;a+=.21){S.t=30+a;GT+=.21;if(act)t.born=30;else t.hit=29.99;beginQuads();drawTarget(t);n++;for(let i=0;i<NQ*28;i+=7)if(!isFinite(VF[i])||!isFinite(VF[i+1])){bad.push(role+' '+k);break}}}return {poses:n,bad}}"""
SEEN = """()=>{const o=[];for(let l=1;l<=10;l++){BIRD.start(l);BIRD.auto(true,.6);const q=[],seen=new Set();for(let i=0;i<6600&&S.state==='play';i++){advance(1/60);for(const t of S.folk)if(t.hit&&!seen.has(t)){seen.add(t);if(t.rx)q.push(t.rx);if(t.duet)q.push('couple '+t.duet)}}o.push(q)}return o}"""
ONE = """q=>{BIRD.start(1);S.t=20;S.px=27;S.py=9;GT+=5;for(let k=0;k<14;k++){cell(k).tg=[];cell(k).obs=[];cell(k).food=[]}UI.noHud=1;$('ui').style.display='none';DBG.zoom=5.2;DBG.x=0;DBG.y=-7.95;const act=q[1]==='act',s=+q[q.length-1],t={type:q[0]==='guard'?'guard':'suit',D:TT.suit,c:cell(4),bx:27,x:27,z:0,ph:0,hit:0,seed:7,role:q[0],born:0,room:[18,36],snack:'donut',act:'',hx:0};
  if(act){t.plan=[{t:0,T:999,x:27,d:0,a:q[2],dir:1,v:0}];t.born=S.t-s}else{t.plan=null;t.rx=q[1];t.hit=S.t-s-HURT0}S.folk=[t];drawFrame(.016);S.px+=(t.hxs||[27])[0]-27;PARTS.length=0;for(let i=0;i<14;i++){updateParts(.016);drawFrame(.016)}}"""

with sync_playwright() as p:
    b = p.chromium.launch(args=ARGS)
    pg = b.new_page(viewport={'width': 360, 'height': 440})
    pg.on('pageerror', lambda m: print('ERR', m, (m.stack or '')[:600])); pg.on('console', lambda m: None if 'GL Driver' in m.text else print('LOG', m.text[:300]))
    pg.goto(URL + '?test&q=low'); pg.wait_for_function('window.READY')
    if sys.argv[1:2] == ['poses']:
        shots = []
        for a in sys.argv[2:]:
            pg.evaluate(ONE, a.split(':')); pg.wait_for_timeout(40); shots.append((a, base64.b64encode(pg.screenshot(type='jpeg', quality=88)).decode()))
        s = b.new_page(viewport={'width': 1800, 'height': 440 * ((len(shots) + 4) // 5)})
        s.set_content('<body style="margin:0;font:14px sans-serif;color:#fff">' + ''.join(f'<div style="float:left;position:relative"><img src="data:image/jpeg;base64,{d}"><b style="position:absolute;left:8px;top:6px">{n}</b></div>' for n, d in shots))
        s.screenshot(path='people-poses.jpg', type='jpeg', quality=88); print('wrote people-poses.jpg')
    else:
        print('ring :', pg.evaluate(AIM)); print('poses:', pg.evaluate(POSES)); r = pg.evaluate(SEEN); every = [x for q in r for x in q]
        print('hits with a reaction, per flight:', [len(q) for q in r], ' different ones:', [len(set(q)) for q in r], ' over ten flights:', len(set(every))); print(collections.Counter(every).most_common())
    b.close()

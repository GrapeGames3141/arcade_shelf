"""The arcade card: a small house at sunset, the land getting up. Writes art/splatcraft-card.webp (800x560).   usage: python3 test/card.py [quality]
DAY and OFF in the environment move the hour and the angle to the sun."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sc import *
Q = sys.argv[1] if len(sys.argv) > 1 else 'high'; DAY = os.environ.get('DAY', '.640'); OFF = os.environ.get('OFF', '-.40')
P = Page(1200, 840, Q); P.ready(); P.new(); P.step(30); P.g('UI.sayT=0; G.mobs.length=0; G.spawnT=1e9; G.P.god=true; UI.root.style.visibility="hidden"; G.flags.dry=1; SKY.rainT=0; G.day=' + DAY + ';1'); P.step(2)
P.g('''(()=>{const Q=G.P, T=[]; for(const c of WORLD.cols.values()) for(let i=0;i<c.props.length;i+=8) if(PROPS[c.props[i+3]].tree) T.push([c.props[i],c.props[i+2]]);
/* a flat place with no tree on it, but some behind */
let bx=Q.x,bz=Q.z,bs=1e9; const o=G.gen.mkInfo(); for(let k=0;k<2500;k++){const x=Q.x+(h01(k,1,1)-.5)*90,z=Q.z+(h01(k,2,1)-.5)*90; const H=(a,b)=>G.gen.surface(x+a,z+b,o).h; const h=H(0,0); if(h<1||hyp2(x,z)<18)continue; let s=0; for(const [a,b] of [[5,0],[-5,0],[0,5],[0,-5],[5,5],[-5,-5],[9,0],[0,9],[-9,0],[0,-9]]) s+=Math.abs(H(a,b)-h); for(const t of T){const d=hyp2(t[0]-x,t[1]-z); if(d<12.5) s+=(12.5-d)*1.5;} if(s<bs){bs=s;bx=x;bz=z;}} window.HX=bx;window.HZ=bz;window.BS=bs;
/* turn the whole scene so that the camera looks almost into the low sun */
const S=SKY.dir||SKY.sun||VIEW.sun||[0,0,1]; window.TH=Math.atan2(-S[0],-S[2])+''' + OFF + '''; window.W=(x,z)=>[HX+x*Math.cos(TH)+z*Math.sin(TH),HZ-x*Math.sin(TH)+z*Math.cos(TH)]; })()''')
print('sun', P.g('JSON.stringify([SKY.sun,TH,HX,HZ,BS])'))
P.g('''(()=>{const f=floorBelow(HX,60,HZ,124)+.12; const A=(k,x,y,z,r,o)=>{const p=W(x,z);return addPiece(k,p[0],f+y,p[1],r*PI/2+TH,o)}; window.HF=f; window.AP=A;
for(const x of [-2,0,2]) for(const z of [-1,1]) A('floor',x,0,z,0);
A('wall',-2,0,2,0); A('doorway',0,0,2,0); A('window',2,0,2,0); A('window',-2,0,-2,0); A('wall',0,0,-2,0); A('wall',2,0,-2,0);
for(const z of [-1,1]){ A('window',-3,0,z,1); A(z>0?'window':'wall',3,0,z,1); }
for(const x of [-2,0,2]){ A('roof',x,2,1,0); A('roof',x,2,-1,2); A('ridge',x,3,0,0);} 
A('gable',-3,2,1,1); A('gable',-3,2,-1,3); A('gable',3,2,1,1); A('gable',3,2,-1,3);
A('torch',.95,.55,2.12,0,{wall:true}); A('torch',2.0,.75,0,3,{wall:true}); A('campfire',4.9,-.12,3.6,0); A('bench',6.6,-.12,3.4,1); A('kiln',-5.4,-.12,.2,2); A('fence',-4.2,-.1,2.4,0); A('fence',-6.2,-.1,2.4,0);
const q=W(1.5,6.5); for(const c of WORLD.cols.values()) for(let i=0;i<c.props.length;i+=8) if(hyp2(c.props[i]-q[0],c.props[i+2]-q[1])<6.5) c.props[i+4]=0; })()''')
def cam(dx, dy, dz, tx, ty, tz): P.g(f'(()=>{{const P=G.P,a=W({dx},{dz}),b=W({tx},{tz});P.x=a[0];P.z=a[1];P.y=HF+({dy})-1.62;P.vx=P.vy=P.vz=0;P.fly=true;const v=[b[0]-a[0],{ty-dy},b[1]-a[1]],l=vlen(v);P.yaw=Math.atan2(v[0],v[2]);P.pitch=Math.asin(v[1]/l);CAM.fresh=0;}})()')
P.g("(()=>{const P=G.P;P.slots[0]={k:'blade4',n:1};P.armour={k:'armour2',n:1};P.sel=0;HOOK.changed();G.day=" + DAY + ";})()")
cam(1.6, 1.75, 10.6, 1.0, 1.75, 0); P.settle(); P.step(30); P.settle()
P.g('''(()=>{const M=(t,x,z,yaw,o)=>{const p=W(x,z);addMob(t,p[0],floorBelow(p[0],60,p[1],124),p[1],Object.assign({yaw:yaw+TH,st:'chase',night:true,anger:30},o))}; M('cragback',-.95,5.5,.4); M('mudkin',1.15,5.6,.1,{hop:-9}); M('rootling',4.6,1.6,-.3); })()''')
P.step(4, 1/30); P.g('HV.up=1;1'); P.shot('card')
from PIL import Image
im = Image.open(f'{SHOTS}/card.png').convert('RGB'); os.makedirs(HERE + '/art', exist_ok=True); im.resize((800, 560), Image.LANCZOS).save(HERE + '/art/splatcraft-card.webp', quality=88, method=6); print(os.path.getsize(HERE + '/art/splatcraft-card.webp'), 'bytes'); P.close()

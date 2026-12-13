// ===== game state, ball physics, absorbing, skiers =====
const G={state:'menu',lv:0,t:0,ts:1,score:0,combo:0,comboT:0,counts:{},stuck:[],chunks:[],fly:[],shake:0,airT:0,won:false,failed:null,endT:0,endDelay:0,
  aimX:0,pose:'wave',poseT:0,yx:0,crashes:0,mile:0,total:0,best:{},bot:false,startR:.7,hitR:0,stars:0};
const ball={x:0,y:0,z:6,vx:0,vy:0,vz:0,R:.7,rot:new Float32Array([1,0,0,0,1,0,0,0,1]),ground:true,inv:0,gy:0,trD:0,trP:null,spin:0};
const PARTS=[];
const GAIN=1.0;
const SHOUT=['YETI!!','Not the rental skis!','I KNEW he was real!','My deposit!','Is this covered by the lift ticket?','AAAAAAH!','Tell my wife I love powder!','This is NOT in the brochure!',
 'I just waxed these!','Left! LEFT! No, MY left!','Fresh powder! Too fresh!','One star. ONE STAR.','I should have gone to the beach!','Mom was right about skiing!','Yard sale!','He looks friendly! He is NOT friendly!'];
const SHOUT_KID=['Pizza! PIZZA!','French fries! FRENCH FRIES!','Best field trip ever!','Mr. Dave?!','Wheeee!'];
const MILES=[[2,'Bigger than a bobsled'],[3,'Bigger than a hot tub'],[4.5,'Bigger than a minivan'],[6,'Bigger than the ski bus'],[8,'Bigger than a chalet'],[10.5,'It has its own weather now'],[13,'Visible from space (probably)']];
try{G.best=JSON.parse(localStorage.getItem('yetiroll.best')||'{}')}catch(e){G.best={}}

function puff(x,y,z,n,spread,size,speed,up){for(let i=0;i<n;i++){if(PARTS.length>700)PARTS.shift();
  const a=Math.random()*TAU,s=Math.random()*speed;PARTS.push({x:x+(Math.random()-.5)*spread,y:y+(Math.random()-.5)*spread*.5,z:z+(Math.random()-.5)*spread,
    vx:Math.cos(a)*s,vy:(up||1)*(.5+Math.random())*speed*.6,vz:Math.sin(a)*s,s:size*(.6+Math.random()*.8),gs:size*1.2,life:0,max:.7+Math.random()*.8})}}
function updParts(dt){for(let i=PARTS.length-1;i>=0;i--){const p=PARTS[i];p.life+=dt;if(p.life>p.max){PARTS.splice(i,1);continue}
  p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.vy-=3*dt;p.vx*=.97;p.vz*=.97;p.s+=p.gs*dt}}

function setupLevel(i){G.lv=i;LV=LEVELS[i];genLevel(Q.trees);buildStatics();buildTerrain();TRAIL.n=0;
  G.score=0;G.combo=0;G.comboT=0;G.counts={};G.stuck=[];G.chunks=[];G.fly=[];PARTS.length=0;G.won=false;G.failed=null;G.endT=0;G.endDelay=0;G.crashes=0;G.mile=0;G.total=0;G.ts=1;G.shake=0;G.hitR=0;
  ball.R=G.startR;ball.vx=ball.vy=ball.vz=0;ball.rot.set([1,0,0,0,1,0,0,0,1]);ball.ground=true;ball.inv=0;ball.trP=null;ball.trD=0;
  G.aimX=0;placeAim()}
function placeAim(){ball.x=G.aimX;ball.z=6;ball.y=H(ball.x,ball.z)+ball.R*.92;ball.gy=H(ball.x,ball.z);G.yx=G.aimX}
function toAim(){G.state='aim';G.pose='pack';UI.show('hud');UI.intro()}
function launch(){if(G.state!=='aim')return;G.state='roll';ball.vz=7;ball.gy=H(ball.x,ball.z);G.pose='push';G.poseT=.55;sfxGrunt();sfxWhoosh();UI.hideIntro();auMusic(true)}

function feedAdd(o,pts){G.counts[o.name]=(G.counts[o.name]||0)+1;G.total++;UI.feed(o.name,pts,G.combo)}
function stick(o){const b=ball,R=b.R;let dx=o.x-b.x,dy=(o.y+Math.min(o.h*.35,R*.4))-b.y,dz=o.z-b.z;const l=Math.hypot(dx,dy,dz)||1;dx/=l;dy/=l;dz/=l;
  const r=b.rot,d=[r[0]*dx+r[1]*dy+r[2]*dz,r[3]*dx+r[4]*dy+r[5]*dz,r[6]*dx+r[7]*dy+r[8]*dz];
  const person=o.T.dyn&&o.t!=='bunny'&&o.t!=='snowmobile';
  G.stuck.push({o,d,spin:Math.random()*TAU,R0:R,flip:person&&Math.random()<.6,person,bs:m3fromY(new Float32Array(9),d[0],d[1],d[2])});
  if(G.stuck.length>64)G.stuck.shift()}
function absorb(o){const b=ball;o.alive=false;if(!o.dyn)hideStatic(o);
  {const v=b.R*b.R*b.R;b.R=Math.cbrt(v+Math.max(o.vol*GAIN,v*(o.dyn?.05:.03)))}
  G.combo=G.comboT>0?G.combo+1:1;G.comboT=1.7;const pts=o.pts*Math.min(G.combo,10);G.score+=pts;feedAdd(o,pts);
  stick(o);puff(o.x,o.y+o.h*.3,o.z,Math.min(6+o.r*5,26)|0,o.r*2,.5+o.r*.5,4+o.r);sfxPop(o.vol);
  if(o.T.dyn&&o.t!=='bunny'&&Math.random()<.3)UI.say(o,pick(Math.random,['Oof!','Mmph!','Cozy!','Dark in here!','Hello? HELLO?']),true);
  if(o.t==='potty')UI.say(o,'OCCUPIED!!',true);if(o.t==='hottub')UI.say(o,'Still warm!',true);
  while(G.mile<MILES.length&&b.R*2>=MILES[G.mile][0]){UI.banner(MILES[G.mile][1],1.6);G.mile++}
  if(G.combo===5)UI.banner('COMBO x5: Avalanche Buffet!',1.3);if(G.combo===10)UI.banner('COMBO x10: ALL YOU CAN ROLL',1.5);
  if(o.tgt){G.won=true;G.hitR=b.R;G.ts=.3;G.endDelay=0;G.shake=1.2;UI.banner('FLATTENED!',2.4,true);sfxCrash();sfxYodel();puff(o.x,o.y+3,o.z,40,o.r*2,3,14)}}
function eject(n,all){const b=ball;for(let i=0;i<n&&G.stuck.length;i++){const s=all?G.stuck.pop():G.stuck.splice(Math.floor(Math.random()*G.stuck.length),1)[0];
  if(!s.person)continue;const a=Math.random()*TAU,sp=5+Math.random()*7;
  G.fly.push({o:s.o,x:b.x,y:b.y+b.R*.5,z:b.z,vx:Math.cos(a)*sp,vy:7+Math.random()*7,vz:b.vz*.3+Math.sin(a)*sp+4,rx:0,sp:6+Math.random()*8,land:false,rot:Math.random()*TAU})}}
function chunks(n,R){const b=ball;for(let i=0;i<n;i++){const a=Math.random()*TAU,sp=3+Math.random()*9;
  G.chunks.push({x:b.x,y:b.y,z:b.z,vx:Math.cos(a)*sp,vy:4+Math.random()*8,vz:b.vz*.4+Math.sin(a)*sp,r:R*(.12+Math.random()*.25),life:0})}
  if(G.chunks.length>90)G.chunks.splice(0,G.chunks.length-90)}
function crash(o){const b=ball,R=b.R,hard=R<o.need*.85;b.inv=.7;
  if(o.tgt){G.failed='splat';G.hitR=R;G.state='end';G.endT=0;G.endDelay=1.9;chunks(40,R);eject(99,true);puff(b.x,b.y,b.z,40,R*2,R,10);G.shake=1;b.vx=b.vz=0;b.R=.001;
    sfxCrash();sfxFail();UI.banner('SPLAT.',2,true);return}
  let dx=b.x-o.x;if(Math.abs(dx)<.2)dx=Math.random()<.5?-1:1;const sg=Math.sign(dx);
  if(hard){b.R=Math.max(.5,Math.cbrt(R*R*R*.84));G.crashes++;chunks(8,R);eject(3);G.shake=.7;UI.feedMsg('CRUNCH! Lost some snow on '+(/^[AEIO]/.test(o.name)?'an ':'a ')+o.name.toLowerCase().replace(/ \(.*/,''));sfxCrash();b.vz*=.42;G.combo=0}
  else{G.shake=.3;sfxThud();b.vz*=.72}
  puff(o.x,o.y+1,o.z,10,2,.8,5);b.vx=sg*(6+Math.abs(b.vx)*.4);b.x+=sg*Math.max(0,(R*.92+o.r)-Math.abs(dx))*.7}

function shout(o){UI.say(o,pick(Math.random,o.kid?SHOUT_KID:SHOUT));sfxYell()}
function updObjs(dt){const b=ball,R=b.R;
  for(const o of W.objs){if(!o.alive||!o.dyn)continue;const dz=o.z-b.z;if(dz>240||dz<-70)continue;const t=o.t;
    if(t==='bunny'||t==='snowmobile'){const sp=t==='bunny'?4:9;o.u0+=o.dir*sp*dt;if(Math.abs(o.u0)>36)o.dir*=-1;o.x=CX(o.z)+o.u0;o.y=H(o.x,o.z);o.rot=o.dir>0?PI/2:-PI/2;continue}
    if(o.stand){if(!o.panic&&dz<42+R*6&&dz>-5){o.panic=1;o.dir=o.x>=W.target.x?1:-1;if(Math.random()<.5)shout(o)}
      if(o.panic){o.x+=o.dir*5.5*dt;o.y=H(o.x,o.z);o.rot=o.dir>0?PI/2:-PI/2}continue}
    const danger=dz<30+R*6&&dz>-3&&Math.abs(o.x-b.x)<R+8;
    if(danger&&!o.panic){o.panic=1;o.dd=o.x>=b.x?1:-1;if(Math.random()<.4)shout(o)}else if(!danger&&o.panic&&dz<-3)o.panic=0;
    const ld=o.lead||o;let sp=dz<85?o.sp+(o.panic?1.5:0):0;if(o.z>LV.L-10)sp*=clamp(1-(o.z-(LV.L-10))/22,0,1);
    o.z+=sp*dt;o.dodge=clamp((o.dodge||0)+(o.panic?o.dd*2.2*dt:0),-5,5);
    const nx=CX(o.z)+clamp(ld.u0+ld.amp*Math.sin(G.t*ld.fq*8+ld.seed*20-(o.li||0)*.4)+o.dodge,-41,41);
    o.rot=Math.atan2((nx-o.x)/dt,Math.max(sp,1.5));o.x=nx;o.y=H(o.x,o.z)}}

function updBall(dt){const b=ball;let R=b.R;const st=INPUT.steer;
  const sl=slopeAt(b.z);let vT=Math.min((13+2.5*R)*(.55+sl/.36*.5),34);if(G.won)vT=0;
  if(b.ground){b.vz+=(vT-b.vz)*(b.vz<vT?.6:1.3)*dt;b.vx-=st*(27+R*2.5)*dt;b.vx*=Math.exp(-2.3*dt)}else b.vx-=st*9*dt;
  if(b.z>LV.L-25&&!G.won){const dx=W.target.x-b.x,lim=LV.tr*.5;if(Math.abs(dx)>lim)b.vx+=Math.sign(dx)*(Math.abs(dx)-lim)*7*dt}
  const u=b.x-CX(b.z),lim=VW+3-R*.3;if(Math.abs(u)>lim){b.vx-=Math.sign(u)*(Math.abs(u)-lim)*16*dt;b.vz*=Math.exp(-.4*dt)}
  b.x+=b.vx*dt;b.z+=b.vz*dt;
  const gh=H(b.x,b.z),gy=gh+R*.92,gRate=(gh-b.gy)/dt;b.gy=gh;
  b.vy-=17*dt;b.y+=b.vy*dt;
  if(b.y<=gy){if(!b.ground){if(b.vy<gRate-4){puff(b.x,gy-R*.8,b.z,14,R*1.5,R*.6,6);G.shake=Math.max(G.shake,.35);sfxThud()}
      if(G.airT>.9){const pts=Math.round(G.airT*100)*5;G.score+=pts;UI.banner('AIR TIME! +'+pts,1.2)}G.airT=0}
    b.y=gy;b.vy=gRate;b.ground=true}
  else if(b.y>gy+.3)b.ground=false;
  if(!b.ground)G.airT+=dt;
  if(INPUT.hop&&b.ground&&!G.won){b.vy=gRate+7.5+R*.5;b.y+=.31;b.ground=false;sfxWhoosh()}INPUT.hop=false;
  const sp=Math.hypot(b.vx,b.vz);
  if(sp>.01){const m=m3rotAxis(new Float32Array(9),b.vz/sp,0,-b.vx/sp,sp*dt/R);m3mul(b.rot,m,b.rot);m3ortho(b.rot)}
  if(b.ground){b.R+=sp*dt*.0011;
    b.trD+=sp*dt;if(b.trD>1.1&&sp>1){b.trD=0;const px=b.vz/sp,pz=-b.vx/sp,w=R*.72;const lx=b.x-px*w,lz=b.z-pz*w,rx=b.x+px*w,rz=b.z+pz*w;
      const cur=[lx,H(lx,lz)+.05,lz,rx,H(rx,rz)+.05,rz];if(b.trP)trailSeg(b.trP,cur);b.trP=cur}
    if(sp>5&&Math.random()<dt*40*Q.parts){const s=Math.random()<.5?-1:1;const px=b.vz/sp,pz=-b.vx/sp;
      PARTS.length<700&&PARTS.push({x:b.x+px*s*R*.8,y:gy-R*.75,z:b.z+pz*s*R*.8-R*.3,vx:px*s*(2+R)+b.vx*.3,vy:1.5+R*.8+Math.random()*2,vz:b.vz*.45,s:.3+R*.25,gs:.8+R*.5,life:0,max:.5+Math.random()*.5})}}
  else b.trP=null;
  if(b.inv>0)b.inv-=dt;
  R=b.R;
  for(const o of W.objs){if(!o.alive)continue;const dz=o.z-b.z;if(dz>45||dz<-45)continue;const dx=o.x-b.x,ok=R>=o.need,rr=ok?R*1.08+o.r+.3:R*.82+o.r*.85;if(dx*dx+dz*dz>rr*rr)continue;
    if(b.y-R>o.y+o.h)continue;
    if(ok)absorb(o);else if(b.inv<=0||o.tgt){crash(o);if(G.state!=='roll')return}}
  // buried things sink into the ball as it grows
  for(let i=G.stuck.length-1;i>=0;i--){const s=G.stuck[i];if((b.R-s.R0)*.55>s.o.h*.75+.2)G.stuck.splice(i,1)}
  if(G.won){G.endT+=dt/G.ts;if(G.endT>1.1)G.ts=1;if(G.endT>5||(G.endT>2.2&&sp<1.5))finish(true)}
  else if(b.z>W.target.z+55)finishFail('missed')}
function finishFail(why){G.failed=why;G.state='end';G.endT=0;G.endDelay=1.2;sfxFail()}
function finish(win){G.state='end';G.endDelay=0;G.endT=0;
  const k=G.hitR/LV.need;G.stars=win?(k>=1.4?3:k>=1.18?2:1):0;
  if(win){const b=G.best[G.lv]||{stars:0,score:0,size:0};b.stars=Math.max(b.stars,G.stars);b.score=Math.max(b.score,G.score);b.size=Math.max(b.size,G.hitR*2);G.best[G.lv]=b;
    try{localStorage.setItem('yetiroll.best',JSON.stringify(G.best))}catch(e){}}
  G.pose=win?'cheer':'facepalm';auMusic(false);UI.result(win)}
function updLoose(dt){
  for(let i=G.chunks.length-1;i>=0;i--){const c=G.chunks[i];c.life+=dt;c.vy-=17*dt;c.x+=c.vx*dt;c.y+=c.vy*dt;c.z+=c.vz*dt;const g=H(c.x,c.z)+c.r*.6;
    if(c.y<g){c.y=g;c.vy*=-.3;c.vx*=.6;c.vz*=.6}if(c.life>4)G.chunks.splice(i,1)}
  for(const f of G.fly){if(f.land)continue;f.vy-=17*dt;f.x+=f.vx*dt;f.y+=f.vy*dt;f.z+=f.vz*dt;f.rx+=f.sp*dt;const g=H(f.x,f.z);if(f.y<g&&f.vy<0){f.y=g;f.land=true;puff(f.x,g+.3,f.z,6,1,.5,3);
    if(Math.random()<.35)UI.say({x:f.x,y:g,z:f.z,alive:true},pick(Math.random,['I\'m okay!','Did we win?','Ten out of ten.','Again!','Where are my skis?','I saw a yeti. I SAW A YETI.']),true)}}}
function update(dt){G.t+=dt;if(G.comboT>0)G.comboT-=dt;if(G.shake>0)G.shake=Math.max(0,G.shake-dt*1.6);if(G.poseT>0){G.poseT-=dt;if(G.poseT<=0&&G.state==='roll')G.pose='watch'}
  if(G.state==='aim'){G.aimX=clamp(G.aimX-INPUT.steer*11*dt,-15,15);placeAim();if(INPUT.hop){INPUT.hop=false;launch()}}
  else if(G.state==='roll'){if(G.bot)botSteer();updBall(dt);if(G.state==='roll')updObjs(dt);updLoose(dt)}
  else if(G.state==='end'){updLoose(dt);updObjs(dt);G.endT+=dt;if(G.endDelay>0&&G.endT>=G.endDelay)finish(false)}
  INPUT.hop=false;updParts(dt)}
// simple autopilot for headless balance runs
function botSteer(){const b=ball,R=b.R;let best=null,bs=-1,avoid=0;
  for(const o of W.objs){if(!o.alive)continue;const dz=o.z-b.z;if(dz<2||dz>75)continue;const dx=o.x-b.x;
    if(R<o.need){if(!o.tgt&&dz<16+b.vz*1.2&&Math.abs(dx)<R+o.r+1.5)avoid+=(dx>=0?1:-1)*(1.5-dz/60);continue}
    if(Math.abs(dx)>dz*.6+2||Math.abs(o.x-CX(o.z))>37)continue;const s=Math.pow(o.vol,.5)/(1+Math.abs(dx)/(dz+4)*6+dz*.02);if(s>bs){bs=s;best=o}}
  let want=0;if(b.z>LV.L-40)want=W.target.x-b.x;else if(best)want=best.x-b.x-b.vx*.3;
  // world +x is screen-left, so steer has the opposite sign
  let st=clamp(-want*.35,-1,1);if(avoid)st=clamp(avoid*2,-1,1);
  const u=b.x-CX(b.z);if(Math.abs(u)>VW-4)st=Math.sign(u);
  INPUT.steer=st}

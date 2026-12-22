// ===== simulation: clades, populations on tiles, feeding, movement, combat, evolution points =====
const CROWD=62,QUICK=()=>(1+1.05*(1-G.mya/360))*(G.scen===2?1.45:1);   // evolution quickens as the ages go by
const DT=.1,TS=.5,GROW=.125,SHRINK=.13,MVK=2,KEP=.275,CLNAMES=['Your clade','Darwin','Wallace','Huxley','Haeckel','Lamarck'];
const G={state:'menu',mya:360,t:0,speed:1,paused:false,scen:0,rivals:2,diff:1,seed:1,clades:[],cr:[],nextId:1,sel:null,narr:[],log:[],over:null,flash:0,shake:0,impact:null,evT:0,evW:0,auto:false,acc:0};
const OCC=new Int32Array(N*N).fill(-1),OWN=new Int8Array(SP.length).fill(-1),CMAP=new Map();
const nb8=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]];
const inb=(i,j)=>i>=0&&j>=0&&i<N&&j<N;
function tileFit(s,k){const T=CT[k],tf=Math.exp(-Math.pow((T-s.T)/s.tol,2)),ts=s.surv[CB[k]];return Math.pow(tf,1)*Math.pow(ts,.55)}
function newClade(id,human){return{id,name:CLNAMES[id],human,col:FLAGC[id],sp:{},ms:{},score:{ms:0,bio:0,div:0,tot:0},sapient:false,alive:true,mult:1,aiT:0,cnt:0,bio:0}}
function csOf(cl,si){return cl.sp[si]||(cl.sp[si]={ep:0,feedLvl:0,cmb:{},cmbT:-1,alloc:[.34,.33,.33],specT:-1,specProg:0,rate:0,n:0})}
function spawn(si,cl,i,j,pop){const c={id:G.nextId++,sp:si,cl:cl.id,i,j,x:(i+.5)*CS,z:(j+.5)*CS,pop,feed:.8,cmd:'roam',ti:i,tj:j,tgt:-1,mp:0,ni:i,nj:j,age:0,ph:Math.random()*6,hd:Math.random()*TAU,wait:0,think:Math.random()*3,hit:0,mv:0};
  G.cr.push(c);CMAP.set(c.id,c);OCC[j*N+i]=c.id;if(OWN[si]<0)OWN[si]=cl.id;const cs=csOf(cl,si);if(cs.born==null)cs.born=G.mya;return c}
function kill(c,why){if(c.dead)return;c.dead=true;CMAP.delete(c.id);OCC[c.j*N+c.i]=-1;if(c.mp>0)OCC[c.nj*N+c.ni]=-1;if(G.sel===c)G.sel=null;
  const cl=G.clades[c.cl];if(cl&&cl.human&&PLAY.stats)PLAY.stats.lost++;if(!G.cr.some(o=>!o.dead&&o!==c&&o.sp===c.sp&&o.cl===c.cl)){OWN[c.sp]=-1;if(cl&&cl.sp[c.sp]){cl.sp[c.sp].specProg=0;cl.sp[c.sp].born=null;(cl.fail||(cl.fail={}))[c.sp]=G.mya}if(cl&&eraEnd(SP[c.sp],cl.sp[c.sp])>G.mya){if(cl.human)narrate('The age of '+SP[c.sp].name+' is over, and the last of them have gone.','')}else narrate((cl.human?'Your ':cl.name+"'s ")+SP[c.sp].name+' has gone extinct. '+pickLine(EXT),cl.human?'bad':'');}
  c.why=why}
function freeAdj(c,minFit){const s=SP[c.sp],out=[];for(const[di,dj]of nb8){const a=c.i+di,b=c.j+dj;if(!inb(a,b))continue;const k=b*N+a;if(OCC[k]>=0)continue;if(s.surv[CB[k]]<.12)continue;if(tileFit(s,k)<minFit)continue;out.push([a,b,k])}return out}
function stepCreature(c,dt){const s=SP[c.sp],cl=G.clades[c.cl],k=c.j*N+c.i,b=CB[k];c.age+=dt;c.ph+=dt*(2+s.spd*.5)*(c.mp>0?1:0);c.hit=Math.max(0,c.hit-dt);
  const fit=tileFit(s,k),cs=csOf(cl,c.sp),end=eraEnd(s,cs),ef=Math.pow(eraFit(s,G.mya,cs),1/(1+c.age/150));
  const fe=1+.8*(1-Math.exp(-cs.feedLvl/90)),nu=.012*(.6+.25*s.size)*dt;
  const e=fe*ef*(.5+.5*Math.sqrt(fit)),dm=s.diet;let sat=0;
  const eat=(arr,m)=>{const d=Math.min(arr[k],nu);arr[k]-=d;return d*m};
  if(dm==='H')sat=eat(CPL,1)*e/nu;else if(dm==='C')sat=eat(CPY,.8+.05*s.atk)*e/nu;else if(dm==='I')sat=eat(CPY,clamp(1.45-.1*s.size,.6,1.3))*e/nu;
  else{const dp=Math.min(CPL[k],nu*.55),dy=Math.min(CPY[k],nu*.55);CPL[k]-=dp;CPY[k]-=dy;sat=(dp+dy)/nu*e}
  if(s.surv[b]<=.02)sat=0;sat=clamp(sat,0,1);c.feed+=(sat-c.feed)*.12;
  const old=end-G.mya,few=(cs.cnt||1)<6&&old<0,crowd=few?1.5:clamp(1.45-cl.cnt/CROWD,.06,1);   // the more herds a clade has, the slower each one grows and the less new it learns
  let g=c.feed>.45?.06*(c.feed-.45)/.55*(.5+.5*fit):.1*(c.feed-.45)/.45;g-=.05*Math.pow(1-fit,2)*(s.surv[b]<=.02?2:1);if(old>0&&cs.heirs&&cs.cnt>cs.keep&&c.mp===0&&Math.random()<dt*(.035+old*.003)&&succeed(c,cs,cl))return;
  if(old>2&&cl.cnt>6)g-=Math.min(.2,old*.009);   // a kind whose age is over and that left no heirs makes way for new ones
  c.pop=Math.min(1,c.pop+g*dt*(g>0?GROW*crowd*(PLAY.boom>0?2.1:1):SHRINK));
  const rate=KEP*c.pop*(.3+.7*c.feed)*Math.max(fit,.15)*(cl.mult||1)*(PLAY.boom>0?1.35:1)/(1+cl.cnt/34)*QUICK();cs.ep+=rate*dt;cs.rate+=rate;cs.n++;
  if(c.pop<=0){if(cl.cnt<=2){c.pop=.08}else{kill(c,'starved');return}}   // a clade's last two populations cling on through famine
  if(c.pop>=1){const fa=freeAdj(c,.3);if(fa.length){const t=fa[(Math.random()*fa.length)|0],ch=spawn(c.sp,cl,t[0],t[1],.5);ch.cmd='roam';c.pop=.5;ch.age=0;if(cl.human){PLAY.stats&&PLAY.stats.born++;if(cl.cnt<26)floatText(ch.x,ch.z,'New herd','#a8e0ff')}}else c.pop=1}
  moveCreature(c,s,dt)}
// ---- succession: when the age of a kind is over, its herds turn into a living descendant, one at a time, where the land suits it ----
// heirs: descendants alive in the clade and still in their era. keep: herds that stay as they are, because they are evolving into something
// or are the only way on to a thinking species
function heirsOf(cl,al){for(const k in cl.sp){const cs=cl.sp[k],s=SP[k];cs.heirs=null;cs.keep=0;if(!al[k]||eraEnd(s,cs)-G.mya<=0)continue;const h=DESC[k].filter(t=>al[t.idx]&&eraEnd(t,cl.sp[t.idx])<=G.mya);if(!h.length)continue;cs.heirs=h;
    cs.keep=cs.specT>=0||s.dist<99&&h.every(t=>t.dist>=99)?2:0}}
function succeed(c,cs,cl){const k=c.j*N+c.i;// the longer past its age, the less it can be choosy about the land; a herd that changes on poor land walks to better
  let b=null,bf=Math.max(.02,.28-(eraEnd(SP[c.sp],cs)-G.mya)*.02);for(const t of cs.heirs){const f=tileFit(t,k)*(t.dist<99?1.15:1);if(f>bf){bf=f;b=t}}if(!b)return false;const o=c.sp;c.sp=b.idx;c.age=0;c.feed=Math.max(c.feed,.6);cs.cnt--;const n=csOf(cl,b.idx);n.cnt=(n.cnt||0)+1;if(tileFit(b,k)<.35&&c.cmd==='roam'){let q=null,qd=99;for(let dj=-9;dj<=9;dj++)for(let di=-9;di<=9;di++){const i=c.i+di,j=c.j+dj;if(!inb(i,j)||OCC[j*N+i]>=0)continue;const d=Math.hypot(di,dj);if(d<qd&&tileFit(b,j*N+i)>=.45){qd=d;q=[i,j]}}if(q){c.cmd='move';c.ti=q[0];c.tj=q[1];c.wait=0}}
  if(cl.human){if(!cs.told){cs.told=true;narrate('The age of '+SP[o].name+' is over. Its herds are turning into '+b.name+(cs.heirs.length>1?' and other descendants':'')+', which is how it was always going to go.','')}if((cs.fl=(cs.fl||0)+1)<=3)floatText(c.x,c.z,'Now '+b.name,'#a8e0ff')}
  if(!G.cr.some(x=>!x.dead&&x.cl===c.cl&&x.sp===o)){OWN[o]=-1;cs.specT=-1;cs.specProg=0;cs.born=null}return true}
function stepTo(c,a,b){const k=b*N+a;if(!inb(a,b)||OCC[k]>=0)return false;OCC[k]=c.id;c.ni=a;c.nj=b;c.mp=1e-4;c.hd=Math.atan2((a-c.i),(b-c.j));return true}
function moveCreature(c,s,dt){const sp=(.1+.075*s.spd)*MVK;
  if(c.mp>0){const nb=CB[c.nj*N+c.ni],cost=BIO[nb].mv*(s.surv[nb]<.15&&!s.fly?1.8:1);c.mp+=sp/cost*dt*Math.hypot(c.ni-c.i,c.nj-c.j)**-1;c.mv=1;
    if(c.mp>=1){OCC[c.j*N+c.i]=-1;c.i=c.ni;c.j=c.nj;c.mp=0;c.x=(c.i+.5)*CS;c.z=(c.j+.5)*CS;if(c.cmd==='move'&&c.i===c.ti&&c.j===c.tj){c.cmd=c.then||'roam';c.then=null}}
    else{c.x=lerp((c.i+.5)*CS,(c.ni+.5)*CS,c.mp);c.z=lerp((c.j+.5)*CS,(c.nj+.5)*CS,c.mp)}return}
  c.mv=0;c.think-=dt;
  if(c.cmd==='stay')return;
  if(c.cmd==='attack'){const t=CMAP.get(c.tgt);if(!t||t.dead){c.cmd='roam';return}c.ti=t.i;c.tj=t.j;
    if(Math.max(Math.abs(t.i-c.i),Math.abs(t.j-c.j))<=1){fight(c,t,dt);return}}
  if(c.cmd==='move'||c.cmd==='attack'){if(c.i===c.ti&&c.j===c.tj){c.cmd=c.then||'roam';c.then=null;return}
    // step to the free neighbour that gets closest; sidestep round whoever is in the way, avoid going straight back, and keep off deadly ground when there is a choice
    const d0=Math.hypot(c.ti-c.i,c.tj-c.j);let best=null,bs=1e9;
    for(const[a,b]of nb8){const i=c.i+a,j=c.j+b;if(!inb(i,j)||OCC[j*N+i]>=0)continue;const d=Math.hypot(c.ti-i,c.tj-j);if(d>d0+.45)continue;const sc=d+(s.surv[CB[j*N+i]]<.05&&!s.fly?.8:0)+(i===c.pi&&j===c.pj?1.2:0);if(sc<bs){bs=sc;best=[i,j]}}
    if(best){c.pi=c.i;c.pj=c.j;stepTo(c,best[0],best[1]);c.wait=0}else{c.wait+=dt;if(c.wait>8){c.cmd='roam';c.wait=0}}return}
  if(c.think>0)return;c.think=2+Math.random()*3;
  if(c.feed>.62&&tileFit(s,c.j*N+c.i)>.45)return;
  let best=null,bs=tileScore(s,c.j*N+c.i)*1.25+.02;
  for(const[di,dj]of nb8){const a=c.i+di,b=c.j+dj;if(!inb(a,b)||OCC[b*N+a]>=0)continue;const sc=tileScore(s,b*N+a);if(sc>bs){bs=sc;best=[a,b]}}
  if(best)stepTo(c,best[0],best[1])}
function tileScore(s,k){const f=tileFit(s,k),fd=s.diet==='H'?CPL[k]:s.diet==='C'||s.diet==='I'?CPY[k]:(CPL[k]+CPY[k])*.6;return f*(.25+fd)}
function comBonus(cl,si,vs){const cs=cl.sp[si];if(!cs)return 1;return 1+.9*(1-Math.exp(-(cs.cmb[vs]||0)/70))}
function fight(a,d,dt){const sa=SP[a.sp],sd=SP[d.sp],ca=G.clades[a.cl],cd=G.clades[d.cl];if(a.cl===d.cl){a.cmd='roam';return}
  const A=sa.atk*(.5+.5*a.pop)*comBonus(ca,a.sp,d.sp)*(1+.1*sa.size),D=sd.def*(.5+.5*d.pop)*comBonus(cd,d.sp,a.sp)*(1+.1*sd.size),r=A/(D+.6);
  const hurt=.06*r*dt*2,back=.03*(sd.atk*.6+sd.size*.3)/(A+2)*dt*2;d.pop-=hurt;a.pop-=back;a.hit=d.hit=.4;
  if(sa.diet==='C'||sa.diet==='O'){a.pop=Math.min(1,a.pop+hurt*.5);a.feed=Math.min(1,a.feed+hurt*.8)}
  if(d.pop<=0){d.pop=0;kill(d,'eaten');a.cmd='roam';if(ca.human)spoils(d,a)}if(a.pop<=0)kill(a,'wounds');
  if(!G.firstFight&&(ca.human||cd.human)){G.firstFight=true;narrate('Contact. '+pickLine(FIGHT))}}

// ===== game loop: evolution points, speciation, scoring, new games and player commands =====
const MYA_PS=.15;   // million years per game second at 1x
const FINAL=25,PACE=()=>G.mya<=FINAL?.5:1;   // the last stretch runs at half speed, so the race to a thinking animal has room to play out
const COSTK=.6;     // speciation costs in the species table are multiplied by this
function csList(cl){return Object.keys(cl.sp).map(k=>+k)}
function aliveSpecies(cl){const m={};for(const c of G.cr)if(!c.dead&&c.cl===cl.id)m[c.sp]=(m[c.sp]||0)+1;return m}
function spendEP(cl,si,cs,dt){const ep=cs.ep;cs.ep=0;if(ep<=0||OWN[si]!==cl.id)return;const a=cs.alloc;let f=ep*a[0],c=ep*a[1],sp=ep*a[2];
  if(cs.cmbT<0){f+=c;c=0}
  // a species with nothing to evolve into passes most of its speciation EP to the clade's frontier (85% efficient)
  if(cs.specT<0){cl.pool=Math.min(400,(cl.pool||0)+sp*.85);f+=sp*.1;sp=0}else if(cl.pool>1){const tk=SP[cs.specT].sap?Math.min(cl.pool,6*dt):cl.pool*.3;cl.pool-=tk;sp+=tk}   // the last step to sapience can only draw on the shared points slowly, so it is a race and not a purchase
  cs.feedLvl+=f;if(c>0)cs.cmb[cs.cmbT]=(cs.cmb[cs.cmbT]||0)+c;
  if(cs.specT>=0){cs.specProg+=sp;if(cs.specProg>=specCost(cs,cl)||cl.human&&OWN[cs.specT]>0)evolveInto(cl,si,cs.specT)}}
function evolveInto(cl,src,tgt){const t=SP[tgt],cs=csOf(cl,src);
  if(OWN[tgt]>=0&&OWN[tgt]!==cl.id){const keep=cs.specProg*(cl.human?REFUND:.5);if(cl.human)narrate(G.clades[OWN[tgt]].name+' became '+t.name+' first. '+Math.round(REFUND*100)+'% of your points carry over to whatever you choose next.','bad');cs.specT=-1;cs.specC=0;cs.specProg=0;cs.carry=(cs.carry||0)+keep;cs.ask=true;cs.asked=null;return}
  const cands=G.cr.filter(c=>!c.dead&&c.cl===cl.id&&c.sp===src);let ch=null,bk=-1,bs=-1,bp=null;
  // the child appears on the best free tile for it within 2 tiles of any parent creature
  for(const c of cands){for(let dj=-2;dj<=2;dj++)for(let di=-2;di<=2;di++){const a=c.i+di,b=c.j+dj;if(!inb(a,b)||OCC[b*N+a]>=0)continue;const k=b*N+a,f=tileFit(t,k)-.04*Math.hypot(di,dj);if(f>bs){bs=f;bk=k;bp=c}}}
  if(bk>=0&&bs>=.2){ch=spawn(tgt,cl,bk%N,(bk/N)|0,.9);ch.feed=1;const fa=freeAdj(ch,.2);if(fa.length){let b=fa[0],bf=-1;for(const q of fa){const f=tileFit(t,q[2]);if(f>bf){bf=f;b=q}}const c2=spawn(tgt,cl,b[0],b[1],.75);c2.feed=1;const f3=freeAdj(ch,.2);if(f3.length){const q=f3[(Math.random()*f3.length)|0],c3=spawn(tgt,cl,q[0],q[1],.6);c3.feed=1}}}
  if(!ch&&cands.length>=1){let c=cands[0],bf=-1;for(const q of cands){const f=tileFit(t,q.j*N+q.i);if(f>bf){bf=f;c=q}}if(bf<.1){cs.specProg=specCost(cs,cl);if(cl.human&&G.t-(cs.warnT||-99)>40){cs.warnT=G.t;narrate('Your population cannot find a place where '+t.name+' could live. The evolution is on hold.','bad')}return}c.sp=tgt;c.pop=Math.max(c.pop,.6);OWN[tgt]=cl.id;csOf(cl,tgt);ch=c}
  if(!ch)return;csOf(cl,tgt).born=G.mya;csOf(cl,tgt).told=false;if(cl.human&&PLAY.stats){PLAY.stats.evo++;csOf(cl,tgt).ask=true}cs.specT=-1;cs.specC=0;cs.specProg=0;claimMilestone(cl,t);
  narrate((cl.human?'You have evolved ':cl.name+' has evolved ')+t.name+'. '+(t.sap?'':pickLine(BORN)),cl.human?'good':'');
  if(cl.human){G.focus={x:ch.x,z:ch.z};G.sel=ch;G.born={c:ch,t:tgt,from:src}}
  if(t.sap)victory(cl,t)}
const THROW=60;   // points for each step back up the tree
// what a species can evolve into: its free children, plus leaps to free species beyond children that a rival holds or that are
// past their time. A leap costs every step on the way, so a clade that falls behind can still buy its way back to the present
function evoTargets(cl,s){const m=new Map(),seen=new Set(),q=[[s,0,null]],run=bk=>{while(q.length){const[p,base,via]=q.shift();for(const k of p.kids){const o=OWN[k.idx];if(o===cl.id)continue;const cost=base+k.cost;
      if(o>=0){if(!seen.has(k.idx)){seen.add(k.idx);q.push([k,cost,via||k])}continue}
      if(!speciesOk(k,G.mya))continue;if(bk&&(k.sap||k.h1-10>G.mya||k.h1>=64&&G.mya<66)){if(!k.sap&&!seen.has(k.idx)){seen.add(k.idx);q.push([k,cost,via||k])}continue}const e=m.get(k.idx);if(!e||cost<e.cost)m.set(k.idx,{t:k,cost,via});
      if(speciesLate(k,G.mya)&&!seen.has(k.idx)){seen.add(k.idx);q.push([k,cost,via||k])}}}};run();   // an obsolete species can also be skipped
  // nothing there leads on to a thinking animal: branch off from its ancestors instead, for a surcharge per step
  // back, into anything that was still around at the time (fossil dates, so no dinosaurs after the asteroid)
  if(![...m.values()].some(e=>e.t.dist<99)){const up=new Set([s]);let lv=[s];for(let d=1;d<=4&&lv.length;d++){const nx=[];for(const x of lv)for(const a of x.anc)if(!up.has(a)){up.add(a);nx.push(a);q.push([a,THROW*d,a])}lv=nx;run(true);if([...m.values()].some(e=>e.t.dist<99))break}for(const e of m.values())if(e.via&&up.has(e.via))e.back=true}
  return[...m.values()]}
// how well the best spot within reach of a species' populations would suit a target species (0-1)
function targetFit(cl,si,t){let cp=0,n=0;for(const c of G.cr){if(c.dead||c.cl!==cl.id||c.sp!==si)continue;if(++n>24)break;for(let dj=-2;dj<=2;dj++)for(let di=-2;di<=2;di++){const a=c.i+di,b=c.j+dj;if(inb(a,b)){const f=tileFit(t,b*N+a);if(f>cp)cp=f}}}return cp}
function setTarget(cl,si,tgt){const cs=csOf(cl,si);if(tgt<0){cs.specT=-1;cs.specC=0;cs.specProg=0;return true}const o=evoTargets(cl,SP[si]).find(x=>x.t.idx===tgt);if(!o)return false;if(cs.specT!==tgt){cs.specProg=cs.specT>=0&&cl.human?cs.specProg*REFUND:0;if(cs.carry){cs.specProg+=cs.carry;cs.carry=0}}cs.specT=tgt;cs.specC=o.cost;cs.ask=false;cs.asked=null;return true}
// every species a clade keeps alive beyond the fourth makes the next one dearer
function diverse(cl){return Math.min(1.5,1+.06*Math.max(0,(cl.nsp||1)-4))}
function specCost(cs,cl){const t=SP[cs.specT];return(cs.specC||t.cost)*COSTK*(cl?diverse(cl):1)*(t.sap?SAPK()*(cl&&!cl.human&&G.scen<2?[3,1.8,1.15][G.diff]:1):1)}   // a rival needs longer for the last step: time to catch up, or to raid it
const SAPV=[1.15,1.15,2.9],SAPK=()=>SAPV[G.scen]||1.15;   // the last step costs more in the short game, where the animals start a few steps away from it
// the nearest free step toward a sapient species; used to pre-aim the player's species
function bestNext(s,cl){let b=null,bd=99;for(const o of evoTargets(cl||G.clades[0],s)){const k=o.t;if(k.dist>=99&&!k.sap)continue;const d=k.dist+(speciesLate(k,G.mya)?.5:0)+(o.via?.3:0);if(!b||d<bd){b=k;bd=d}}return b}
function aimHuman(si){const cl=G.clades[0],s=SP[si],nx=bestNext(s,cl);if(nx&&setTarget(cl,si,nx.idx))csOf(cl,si).alloc=[.25,.1,.65]}
function claimMilestone(cl,t){if(!t.ms||cl.ms[t.ms])return;const first=!G.msTaken[t.ms];G.msTaken[t.ms]=true;cl.ms[t.ms]=first?100:40;cl.score.ms+=cl.ms[t.ms];
  if(first)narrate((cl.human?'You are':cl.name+' is')+' first to the milestone: '+MSNAME[t.ms]+'.',cl.human?'good':'')}
const MSNAME={reptile:'the first reptile',synapsid:'the first synapsid',dinosaur:'the first dinosaur',flier:'the first flier',mammal:'the first mammal',bird:'the first bird',marsupial:'the first marsupial',primate:'the first primate',whale:'the first whale'};
function victory(cl,t){if(G.over)return;cl.sapient=true;score(true);G.over={winner:cl.id,sp:t,mya:G.mya};G.state='end';
  narrate((cl.human?'Your lineage':cl.name+"'s lineage")+' has produced '+t.name+', who immediately looks around and asks about the rent. The game is over.',cl.human?'good':'bad')}
function score(final){let best=null;for(const cl of G.clades){let bio=0;const al=aliveSpecies(cl);for(const c of G.cr)if(!c.dead&&c.cl===cl.id)bio+=c.pop*(.6+.15*SP[c.sp].size);
    cl.bio=bio;cl.score.bio=Math.round(bio*8);heirsOf(cl,al);cl.score.div=Object.keys(al).length*30;cl.nsp=Object.keys(al).length;for(const k in cl.sp)cl.sp[k].cnt=al[k]||0;cl.cnt=Object.values(al).reduce((a,b)=>a+b,0);
    cl.score.tot=Math.round((cl.score.ms+cl.score.bio+cl.score.div)*(cl.sapient?1.5:1));cl.alive=cl.cnt>0}}
function sortedClades(){return G.clades.slice().sort((a,b)=>b.score.tot-a.score.tot)}
function step(dt){if(G.state!=='play')return;G.t+=dt;{const m=G.mya;G.mya=Math.max(0,m-dt*MYA_PS*PACE());if(m>FINAL&&G.mya<=FINAL)narrate('The last '+FINAL+' million years. The clock slows down, because a great deal is about to happen, and one of these animals is going to notice.','era')}
  for(const cl of G.clades)for(const k in cl.sp){const cs=cl.sp[k];cs.rateS=cs.rate;cs.rate=0;cs.nS=cs.n;cs.n=0}
  feedTiles(dt);for(const c of G.cr.slice())if(!c.dead)stepCreature(c,dt);G.cr=G.cr.filter(c=>!c.dead);
  for(const cl of G.clades)for(const k in cl.sp)spendEP(cl,+k,cl.sp[k],dt);
  playTick(dt);aiStep(dt);worldEvents(dt);
  if(G.t-(G.lastScore||0)>1){G.lastScore=G.t;score();
    const human=G.clades[0];if(human.alive===false&&G.cr.every(c=>c.cl!==0)&&!G.over){G.over={winner:-1,mya:G.mya};G.state='end';narrate('Your clade has gone extinct. Evolution thanks you for your participation.','bad')}
    // A zero-rival setup is a sandbox, not an instant victory. In a contest,
    // the surviving clade wins if every rival has gone extinct.
    if(!G.over&&G.clades.length>1&&human.alive&&G.clades.slice(1).every(c=>!c.alive)){G.over={winner:0,mya:G.mya,bySurvival:true};G.state='end';narrate('Every rival clade has died out. Your lineage is the last one standing.','good')}
    if(G.mya<=0&&!G.over){const s=sortedClades()[0];G.over={winner:s.id,mya:0,byScore:true};G.state='end';narrate('The present day. Nobody became sapient, so the points decide it. '+pickLine(NOONE),'')}}}
function newGame(o){G.seed=o.seed||((Math.random()*9999)|0)+1;G.scen=o.scen|0;G.rivals=clamp(o.rivals==null?2:o.rivals,0,5);G.diff=o.diff==null?1:o.diff;
  const sc=SCENARIOS[G.scen];G.mya=G.mya0=sc.mya;G.t=0;G.cr.length=0;CMAP.clear();OCC.fill(-1);OWN.fill(-1);G.log=[];G.narr=[];G.over=null;G.sel=null;G.firstFight=false;G.msTaken={};G.evT=0;G.evW=0;G.impact=null;G.cats=null;G.nextVolc=40+Math.random()*40;G.lastScore=0;G.acc=0;G.focus=null;G.noVeg=false;
  SEAL=climateAt(G.mya).sea;genWorld(G.seed,G.mya);ASH=0;FLORA_GRASS=smooth(66,25,G.mya);G.cb=null;updateClimate(G.mya,0,0);CPL.set(CPLC);CPY.set(CPYC);recolor();G.vegDirty=true;G.clim=-9;G.terra=G.mya;
  const starters=SP.filter(s=>s.start.includes(sc.start));let pi=o.starter!=null&&SP[o.starter]&&SP[o.starter].start.includes(sc.start)?o.starter:starters[0].idx;
  const pool=starters.filter(s=>s.idx!==pi).sort(()=>Math.random()-.5);G.clades=[];const used=[];
  for(let n=0;n<=G.rivals;n++){const cl=newClade(n,n===0);cl.mult=n===0?1:[.7,1.02,1.4][G.diff]*(G.scen===2?1.5:1);G.clades.push(cl);const si=n===0?pi:pool[(n-1)%pool.length].idx,s=SP[si];
    let bestk=-1,bd=-1;for(let r=0;r<400;r++){const i=2+((Math.random()*(N-4))|0),j=2+((Math.random()*(N-4))|0),k=j*N+i;if(tileFit(s,k)<.5||OCC[k]>=0)continue;
      let md=14;for(const u of used)md=Math.min(md,Math.hypot(u[0]-i,u[1]-j));let af=0;for(let b=-2;b<=2;b++)for(let a=-2;a<=2;a++)if(inb(i+a,j+b))af+=tileFit(s,(j+b)*N+i+a)*(.3+Math.min(1,s.diet==='H'?CPLC[(j+b)*N+i+a]:CPYC[(j+b)*N+i+a]));const sc=md+af*.9;if(sc>bd||bd<0){bd=sc;bestk=k}}
    if(bestk<0){for(let k=0;k<N*N;k++)if(tileFit(s,k)>.3){bestk=k;break}}
    if(bestk<0)bestk=((N/2)|0)*N+((N/2)|0);const i0=bestk%N,j0=(bestk/N)|0;used.push([i0,j0]);const c0=spawn(si,cl,i0,j0,.85);let made=0;
    // the shorter scenarios start with more populations, since there is less time to grow
    const want=[2,5,8][G.scen]||2;for(let rr=1;rr<=3&&made<want;rr++)for(let dj=-rr;dj<=rr&&made<want;dj++)for(let di=-rr;di<=rr&&made<want;di++){if(Math.max(Math.abs(di),Math.abs(dj))!==rr)continue;const a=i0+di,b=j0+dj;if(!inb(a,b)||OCC[b*N+a]>=0||s.surv[CB[b*N+a]]<.2||tileFit(s,b*N+a)<.3)continue;spawn(si,cl,a,b,.7);made++}
    csOf(cl,si);if(n===0){csOf(cl,si).ask=true;G.focus={x:c0.x,z:c0.z};G.sel=c0}}
  playReset();G.born=null;G.state='play';G.paused=false;score();
  narrate(sc.blurb,'');narrate('You are in charge of '+SP[pi].name+'. Try not to be eaten, and try to become sapient.','');return G}
function cmdMove(c,i,j){if(c.cl!==0||c.dead||!inb(i,j))return;const id=OCC[j*N+i];const t=id>=0?CMAP.get(id):null;if(t&&t.cl!==c.cl){c.cmd='attack';c.tgt=t.id;return}
  c.cmd='move';c.ti=i;c.tj=j;c.wait=0}
function cmdSet(c,m){if(!c||c.dead)return;c.cmd=m==='clear'?'roam':m}
function setAlloc(cl,si,idx,v){const cs=csOf(cl,si),a=cs.alloc;v=clamp(v,0,1);const o=[0,1,2].filter(x=>x!==idx),rest=a[o[0]]+a[o[1]];a[idx]=v;
  if(rest>1e-6){const k=(1-v)/rest;a[o[0]]*=k;a[o[1]]*=k}else{a[o[0]]=a[o[1]]=(1-v)/2}}

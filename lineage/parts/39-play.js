// ===== play: the reasons to act. Feeding spots, goals, spoils, new land, disasters you can prepare for, and races you can see =====
// No drawing and no page access here, so the Node harnesses run the same code. G.x* fields are read by the interface.
const REFUND=.8;           // share of the points that carries over when a rival takes the species you were becoming
const PLAY={spots:[],goals:[],floats:[],land:null,nLand:0,seen:null,lv:{},boom:0,rock:null,done:0,autoFork:false,race:null,stats:null};
const MIN=TS*60;           // one minute at 1x, in game time
function playReset(){Object.assign(PLAY,{spots:[],goals:[],floats:[],land:null,nLand:0,seen:new Set(),lv:{},boom:0,rock:null,done:0,race:null,spotT:.42*MIN,goalT:.12*MIN,landT:0,catN:null,last:'',stats:{spots:0,goals:0,kills:0,born:0,lost:0,evo:0,best:0}})}
function floatText(x,z,txt,col){PLAY.floats.push({x,z,txt,col:col||'#ffe27a',t:0});if(PLAY.floats.length>24)PLAY.floats.shift()}
// points for the player: into the evolution under way, or into the shared pool while nothing is chosen
function grant(ep,x,z,why){const cl=G.clades[0];let si=-1,bd=1e9;for(const k in aliveSpecies(cl)){const cs=csOf(cl,+k);if(cs.specT<0)continue;const l=specCost(cs,cl)-cs.specProg;if(l<bd){bd=l;si=+k}}ep=Math.round(ep);
  if(si>=0){const cs=csOf(cl,si);cs.specProg+=ep;if(x!=null)floatText(x,z,'+'+ep+' EP','#ffe27a')}else{cl.pool=Math.min(400,(cl.pool||0)+ep);if(x!=null)floatText(x,z,'+'+ep+' EP saved','#ffe27a')}return ep}
// how fast a species is evolving, in points per game second: its own share plus what the resting species of the clade pass on.
// t: the target, which may still be only a thought. Every estimate the player sees comes from here
function evoPer(cl,si,t){const al=aliveSpecies(cl),cs=csOf(cl,si),own=(cs.rateS||0)*(cs.specT>=0?cs.alloc[2]:Math.max(.7,cs.alloc[2]));let sup=0,n=cs.specT>=0?0:1;for(const k in al){const o=csOf(cl,+k);if(o.specT>=0)n++;else if(+k!==si)sup+=(o.rateS||0)*o.alloc[2]*.85}sup/=Math.max(1,n);return(own+(t.sap?Math.min(6,sup+((cl.pool||0)>40?6:0)):sup))*(cl.cnt<6?1.8:cl.cnt<12?1.3:1)}   // a small clade is still multiplying
function evoLeft(cl,cost,prog,t){return Math.max(0,cost-prog-(t.sap?0:cl.pool||0))}
// what the current step costs, so rewards stay worth having in every era
function stepCost(){const cl=G.clades[0];let c=0;for(const k in aliveSpecies(cl)){const cs=csOf(cl,+k);if(cs.specT>=0)c=Math.max(c,Math.min(170,specCost(cs,cl)))}return c||70}
// ---- feeding spots: something worth walking to, near your animals, for a short while ----
const SPOTS={H:[['Fresh growth','A bank of young shoots'],['Fruiting trees','Ripe, and nobody has noticed yet']],C:[['Stranded carcass','It was fine when it was found'],['Drying pool','Full of trapped fish']],I:[['Insect swarm','Several million volunteers'],['Rotten log','Busy inside']]};
function spotKind(s){return s.diet==='O'?(Math.random()<.5?'H':'I'):s.diet}
function spotTick(dt){for(const p of PLAY.spots){p.t-=dt;if(p.t<=0){p.gone=true;continue}
    let who=null;for(let dj=-1;dj<=1&&!who;dj++)for(let di=-1;di<=1;di++){const id=inb(p.i+di,p.j+dj)?OCC[(p.j+dj)*N+p.i+di]:-1,c=id>=0?CMAP.get(id):null;if(!c||c.dead)continue;if(c.cl===0||!who&&c.i===p.i&&c.j===p.j){who=c;if(c.cl===0)break}}
    if(!who)continue;p.gone=true;who.feed=1;who.pop=Math.min(1,who.pop+.35);if(who.cl===0){const n=grant(stepCost()*.13,p.x,p.z);PLAY.stats.spots++;PLAY.lastSpot=G.t;narrate(SP[who.sp].name+' reached the '+p.name.toLowerCase()+': a good meal and '+n+' evolution points.','good')}
    else if(p.near){floatText(p.x,p.z,G.clades[who.cl].name+' got it','#ff9a80')}}
  PLAY.spots=PLAY.spots.filter(p=>!p.gone);PLAY.spotT-=dt;if(PLAY.spotT>0||PLAY.spots.length>1)return;PLAY.spotT=(.55+Math.random()*.45)*MIN;
  const mine=G.cr.filter(c=>!c.dead&&c.cl===0);if(!mine.length)return;
  for(let q=0;q<40;q++){const c=mine[(Math.random()*mine.length)|0],s=SP[c.sp],a=Math.random()*TAU,r=3.5+Math.random()*4.5,i=Math.round(c.i+Math.cos(a)*r),j=Math.round(c.j+Math.sin(a)*r);if(!inb(i,j))continue;const k=j*N+i;if(OCC[k]>=0||s.surv[CB[k]]<.3||tileFit(s,k)<.2||!s.water&&CE[k]<SEAL+.3)continue;
    if(mine.some(m=>Math.max(Math.abs(m.i-i),Math.abs(m.j-j))<2))continue;const kd=spotKind(s),[name,sub]=SPOTS[kd][(Math.random()*2)|0];
    PLAY.spots.push({i,j,x:(i+.5)*CS,z:(j+.5)*CS,kd,name,sub,t:.95*MIN,t0:.95*MIN,near:true,sp:c.sp});if(typeof UI!=='undefined'&&UI.spotNew)UI.spotNew();
    if(PLAY.stats.spots<2)narrate(name+' nearby. '+sub+'. Tap its sign and your nearest herd walks over: a meal, and evolution points.','era');break}}
// send the best placed herd of yours to a spot; returns it
function spotSend(p){let b=null,bd=1e9;for(const c of G.cr){if(c.dead||c.cl!==0)continue;const s=SP[c.sp];if(s.surv[CB[p.j*N+p.i]]<.1&&!s.fly)continue;const d=Math.hypot(c.i-p.i,c.j-p.j)/(.4+.1*s.spd)+(c.cmd==='attack'||c.cmd==='stay'?3:0);if(d<bd){bd=d;b=c}}if(b){b.then=null;cmdMove(b,p.i,p.j)}return b}
// ---- landmasses: first footprints on new land earn points ----
function landLabel(){const L=PLAY.land||(PLAY.land=new Int16Array(N*N)),q=[];L.fill(0);let n=0;PLAY.lands=[0];for(let k=0;k<N*N;k++){if(L[k]||CE[k]<=SEAL)continue;n++;let sz=0;q.length=0;q.push(k);L[k]=n;while(q.length){const c=q.pop();sz++;const i=c%N,j=(c/N)|0;for(const[a,b]of nb8){const x=i+a,y=j+b;if(!inb(x,y))continue;const m=y*N+x;if(!L[m]&&CE[m]>SEAL){L[m]=n;q.push(m)}}}PLAY.lands.push(sz)}PLAY.nLand=n}
// land is remembered by coarse map squares, because continents drift, join and part
const landKey=c=>((c.j/12)|0)*8+((c.i/12)|0);
function landTick(){landLabel();const mine=G.cr.filter(c=>!c.dead&&c.cl===0&&c.mp===0);if(!PLAY.seen.size){for(const c of mine)PLAY.seen.add(landKey(c));return}
  for(const c of mine){const k=landKey(c);if(PLAY.seen.has(k)||CE[c.j*N+c.i]<=SEAL||c.pop<.25)continue;PLAY.seen.add(k);grant(stepCost()*.09,c.x,c.z);if(PLAY.seen.size<=6||PLAY.seen.size%5===0)narrate('Your '+SP[c.sp].name+' set foot on new land. New ground is worth evolution points.','good');break}}
// ---- goals: two at a time, always reachable, paid in evolution points ----
function goalNew(){const cl=G.clades[0],al=aliveSpecies(cl),ns=Object.keys(al).length,has=t=>PLAY.goals.some(g=>g.k===t)||PLAY.last===t,L=[];
  if(!has('grow'))L.push({k:'grow',w:3,n:Math.min(120,Math.max(cl.cnt+3,Math.round(cl.cnt*1.45))),pay:.2,txt:g=>'Grow to '+g.n+' populations',now:()=>cl.cnt});
  if(!has('species')&&ns<6)L.push({k:'species',w:ns<2?2.4:1.6,n:ns+1,pay:.3,txt:g=>'Have '+g.n+' species alive at once',now:()=>Object.keys(aliveSpecies(cl)).length});
  if(!has('spots')){const b=PLAY.stats.spots;L.push({k:'spots',w:2.6,n:PLAY.done<3?1:2,pay:.18,txt:g=>g.n>1?'Reach '+g.n+' feeding spots':'Reach a feeding spot',now:()=>PLAY.stats.spots-b})}
  if(!has('land')&&PLAY.seen.size){const b=PLAY.seen.size;L.push({k:'land',w:1.8,n:2,pay:.22,txt:()=>'Set foot on 2 new stretches of land',now:()=>PLAY.seen.size-b})}
  if(!has('evo')){const b=PLAY.stats.evo;L.push({k:'evo',w:2,n:1,pay:.2,txt:()=>'Evolve a new species',now:()=>PLAY.stats.evo-b})}
  if(!has('kill')&&G.clades.length>1&&PLAY.done>2&&G.firstFight){const b=PLAY.stats.kills;L.push({k:'kill',w:1.3,n:1,pay:.28,txt:()=>'Drive out a rival population',now:()=>PLAY.stats.kills-b})}
  if(!has('ms')){let m=null;for(const k in al)for(const o of evoTargets(cl,SP[k]))if(o.t.ms&&!G.msTaken[o.t.ms])m=o.t;if(m)L.push({k:'ms',w:3,n:1,pay:.35,ms:m.ms,txt:()=>'Be first: evolve '+MSNAME[m.ms],now:()=>cl.ms[m.ms]?1:0,fail:()=>G.msTaken[m.ms]&&!cl.ms[m.ms]})}
  if(!L.length)return;let r=Math.random()*L.reduce((a,g)=>a+g.w,0);for(const g of L){r-=g.w;if(r<=0){g.t=0;PLAY.goals.push(g);return}}}
function goalTick(dt){const cl=G.clades[0];if(!cl.cnt)return;for(const g of PLAY.goals){g.t+=dt;g.v=g.now();if(g.fail&&g.fail()){g.over=true;continue}if(g.v>=g.n){g.over=true;PLAY.done++;PLAY.last=g.k;PLAY.stats.goals++;const c=G.cr.find(c=>!c.dead&&c.cl===0),n=grant(stepCost()*g.pay,null);narrate('Goal reached: '+g.txt(g).toLowerCase()+'. '+n+' evolution points.','good');if(typeof UI!=='undefined'&&UI.goalDone)UI.goalDone(g,n);if(c&&G.sel&&!G.sel.dead)floatText(G.sel.x,G.sel.z,'Goal: +'+n+' EP','#9dff9a')}
    else if(g.t>6*MIN&&g.k!=='evo'){g.over=true;PLAY.last=g.k}}   // stale goals are swapped out quietly
  PLAY.goals=PLAY.goals.filter(g=>!g.over);PLAY.goalT-=dt;if(PLAY.goals.length<2&&PLAY.goalT<=0){PLAY.goalT=.12*MIN;goalNew()}}
// ---- levels: feeding and fighting training show up as whole levels ----
const feedLevel=v=>Math.floor(Math.sqrt(v/6)),FEEDW=['','finds more to eat','wastes less of it','chews properly','can live on very little','would do well in a car park'];
function levelTick(){const cl=G.clades[0];for(const k in aliveSpecies(cl)){const cs=csOf(cl,+k),l=feedLevel(cs.feedLvl),o=PLAY.lv[k];if(o==null){PLAY.lv[k]=l;continue}if(l>o){PLAY.lv[k]=l;let n=0;for(const c of G.cr)if(!c.dead&&c.cl===0&&c.sp===+k&&n++<2)floatText(c.x,c.z,'Feeding level '+l,'#ffc46a');if(l<=5)narrate(SP[k].name+' reaches feeding level '+l+': it '+FEEDW[l]+'.','good')}}}
// ---- disasters: announced early enough to do something about them ----
function catNext(){if(!G.cats)return null;for(const c of G.cats)if(!c.done&&c.warned)return c;return null}
const catSecs=c=>Math.max(0,(Math.max(0,G.mya-Math.max(c.mya,FINAL))+Math.max(0,Math.min(G.mya,FINAL)-c.mya)*2)/(MYA_PS*TS));   // seconds at 1x until it strikes
const ROCKR=11;            // tiles around the impact where nothing much survives
function catSafe(c,cr){if(c.rock&&PLAY.rock)return Math.hypot(cr.i-PLAY.rock.i,cr.j-PLAY.rock.j)>=ROCKR;return tileFit(SP[cr.sp],cr.j*N+cr.i)>=.65}
function catRisk(){const c=catNext();if(!c)return null;let n=0,bad=0;for(const cr of G.cr)if(!cr.dead&&cr.cl===0){n++;if(!catSafe(c,cr)&&!(cr.cmd==='move'&&cr.flee))bad++}return{c,n,bad}}
// walk every herd at risk toward the nearest better place
function catFlee(){const r=catRisk();if(!r)return 0;let k=0;for(const c of G.cr){if(c.dead||c.cl!==0||catSafe(r.c,c))continue;const s=SP[c.sp];let b=null,bs=-1e9;for(let q=0;q<90;q++){const R=r.c.rock?16:8,i=c.i+Math.round((Math.random()*2-1)*R),j=c.j+Math.round((Math.random()*2-1)*R);if(!inb(i,j)||OCC[j*N+i]>=0)continue;const f=tileFit(s,j*N+i),far=r.c.rock?Math.min(0,Math.hypot(i-PLAY.rock.i,j-PLAY.rock.j)-ROCKR-1)*.6:0,sc=f*2+far-Math.hypot(i-c.i,j-c.j)*.07;if(sc>bs&&s.surv[CB[j*N+i]]>.1){bs=sc;b=[i,j]}}if(b){cmdMove(c,b[0],b[1]);c.flee=true;k++}}return k}
function rockPick(){const land=[],mine=G.cr.filter(c=>!c.dead);for(let k=0;k<N*N;k++)if(CE[k]>SEAL+.5)land.push(k);
  // it aims for a populated region, so the warning matters to somebody
  let b=land[0]||0,bs=-1;for(let q=0;q<24&&land.length;q++){const k=land[(Math.random()*land.length)|0],i=k%N,j=(k/N)|0;let s=Math.random()*2;for(const c of mine)if(Math.hypot(c.i-i,c.j-j)<ROCKR)s+=c.cl===0?.5:.35;s=Math.min(s,7+Math.random());if(s>bs){bs=s;b=k}}return{i:b%N,j:(b/N)|0}}
// the survivors inherit an empty world: for a while everything grows and evolves faster
function boomStart(my){PLAY.boom=my/MYA_PS;narrate('The survivors inherit an empty world. For the next '+Math.round(my)+' million years everything grows and evolves faster.','era')}
// ---- the race: which rival is closest to a thinking animal, and how far it has got ----
function raceInfo(cl){let d=99,sp=null,p=0;for(const k in aliveSpecies(cl)){const s=SP[k],cs=csOf(cl,+k);let q=s.dist;if(cs.specT>=0&&SP[cs.specT].sap){const f=clamp(cs.specProg/specCost(cs,cl),0,1);if(q<d||f>p){d=q;sp=s;p=f}}else if(q<d){d=q;sp=s;p=0}}return{d,sp,p}}
function raceTick(){PLAY.race=null;for(const cl of G.clades){if(cl.id===0||!cl.cnt)continue;for(const k in aliveSpecies(cl)){const cs=csOf(cl,+k);if(cs.specT>=0&&SP[cs.specT].sap&&speciesOk(SP[cs.specT],G.mya)){const p=cs.specProg/specCost(cs,cl);if(!PLAY.race||p>PLAY.race.p)PLAY.race={cl,sp:SP[k],t:SP[cs.specT],p}}}}
  const r=PLAY.race,key=r?r.cl.id+':'+r.t.idx:'';if(r&&r.p>.04&&PLAY.raceKey!==key){PLAY.raceKey=key;narrate(r.cl.name+"'s "+r.sp.name+' is evolving toward '+r.t.name+'. If it gets there, the game is over. Raid its herds to slow it down, or get there first.','bad')}}
// send the nearest fighters at a rival species
function raid(sp){const foes=G.cr.filter(c=>!c.dead&&c.sp===sp&&c.cl!==0);if(!foes.length)return null;let L=[];for(const c of G.cr){if(c.dead||c.cl!==0||c.pop<.35)continue;const s=SP[c.sp];let b=null,bd=1e9;for(const f of foes){const d=Math.hypot(f.i-c.i,f.j-c.j);if(d<bd){bd=d;b=f}}L.push([bd-(s.atk*(1+.1*s.size))*1.4,c,b])}
  L.sort((a,b)=>a[0]-b[0]);L=L.slice(0,6);for(const[,c,f]of L){c.cmd='attack';c.tgt=f.id;const cs=csOf(G.clades[0],c.sp);if(cs.cmbT<0)cs.cmbT=sp}return L.length?{n:L.length,c:L[0][1],f:L[0][2]}:null}
// a fight won by the player pays; so does driving off the species a rival was counting on
function spoils(dead,by){PLAY.stats.kills++;const n=grant(stepCost()*.1,dead.x,dead.z);if(PLAY.stats.kills<4)narrate('Your '+SP[by.sp].name+' drove out a population of '+G.clades[dead.cl].name+"'s "+SP[dead.sp].name+'. Spoils: '+n+' evolution points.','good')}
// ---- an evolution that is paid for but has nowhere to live: find the nearest good land and walk two herds there ----
function stuckEvo(){const cl=G.clades[0];for(const k in aliveSpecies(cl)){const cs=csOf(cl,+k);if(cs.specT>=0&&cs.specProg>=specCost(cs,cl)*.97&&targetFit(cl,+k,SP[cs.specT])<.2&&!G.cr.some(c=>!c.dead&&c.cl===0&&c.sp===+k&&c.settle&&c.cmd==='move'))return+k}return-1}
function settleFor(si){const cl=G.clades[0],s=SP[si],t=SP[csOf(cl,si).specT],L=[];for(const c of G.cr){if(c.dead||c.cl!==0||c.sp!==si)continue;let b=null,bd=1e9;for(let dj=-26;dj<=26;dj++)for(let di=-26;di<=26;di++){const i=c.i+di,j=c.j+dj;if(!inb(i,j)||OCC[j*N+i]>=0)continue;const d=Math.hypot(di,dj);if(d<bd&&tileFit(t,j*N+i)>=.42&&s.surv[CB[j*N+i]]>.1){bd=d;b=[i,j]}}if(b)L.push([bd,c,b])}
  L.sort((a,b)=>a[0]-b[0]);for(const[,c,b]of L.slice(0,2)){cmdMove(c,b[0],b[1]);c.then='stay';c.settle=true}return Math.min(2,L.length)}
// ---- forks: a species of yours with nothing chosen, and something to choose from ----
function forkOptions(si){const cl=G.clades[0],s=SP[si];return evoTargets(cl,s).map(o=>{const t=o.t,fit=targetFit(cl,si,t),myr=evoLeft(cl,o.cost*COSTK*diverse(cl)*(t.sap?SAPK():1),(csOf(cl,si).carry||0),t)/Math.max(.05,evoPer(cl,si,t))*MYA_PS*PACE(),arr=Math.max(0,G.mya-Math.min(60,myr)),stay=t.sap?999:arr-Math.min(t.e1,Math.max(0,arr-FRESH)),late=!t.sap&&t.e1>0&&arr-t.e1<FRESH*.7,pw=t.atk*(1+.1*t.size)+t.def*.5,sc=(t.dist<99?26-t.dist*2.4:2)+fit*9-o.cost/38-(late?12:0)-(o.via?2:0)+(t.ms&&!G.msTaken[t.ms]?5:0)+(t.sap?(o.cost<900?60:-20):0);return{...o,fit,late,stay,pw,sc}}).sort((a,b)=>b.sc-a.sc)}
// which species needs a decision: the newest one, or one whose plans fell through. Older species simply support the clade
// how good a base a species is for the next step: steps left to a thinking animal; far worse when it could only branch off backwards
function forkRank(cl,k){const s=SP[k],L=evoTargets(cl,s);if(!L.length)return 999;const f=L.some(o=>!o.back&&o.t.dist<99&&!speciesLate(o.t,G.mya));return(f?0:60)+Math.min(60,s.dist)-(s.e0<G.mya+40?1:0)}
function forkPending(){const cl=G.clades[0],al=aliveSpecies(cl);let any=false,ask=-1,b=-1,bd=999;for(const k in al){const cs=csOf(cl,+k);if(cs.specT>=0){any=true;continue}if(cs.ask&&ask<0)ask=+k}
  if(any&&ask<0)return-1;for(const k in al){if(csOf(cl,+k).specT>=0)continue;const d=forkRank(cl,+k);if(d<bd){bd=d;b=+k}}
  if(ask>=0){const r=forkRank(cl,ask);if(r<60||bd>=60&&r<999)return ask;csOf(cl,ask).ask=false;if(any)return-1;if(b>=0&&csOf(cl,b).asked==null)csOf(cl,b).ask=true}   // an end of the line: ask about a relative with a future instead
  return b}
function forkAuto(si){const L=forkOptions(si),o=L.filter(x=>x.fit>=.25)[0]||L[0];if(o&&setTarget(G.clades[0],si,o.t.idx)){csOf(G.clades[0],si).alloc=[.2,.1,.7];return o}return null}
let slowT=0;
function playTick(dt){if(!PLAY.stats)playReset();spotTick(dt);goalTick(dt);if(PLAY.boom>0)PLAY.boom=Math.max(0,PLAY.boom-dt);slowT-=dt;if(slowT>0)return;slowT=1;levelTick();raceTick();PLAY.landT-=1;if(PLAY.landT<=0){PLAY.landT=3;landTick()}
  const c=G.clades[0];PLAY.stats.best=Math.max(PLAY.stats.best,c.cnt);if(PLAY.autoFork){const k=forkPending();if(k>=0)forkAuto(k)}}

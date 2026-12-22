// ===== rival clades: choose speciation targets, spread out and pick fights =====
// what the player's most advanced evolution is aiming at; gentler rivals leave it alone
function humanAim(){const cl=G.clades[0];let b=-1,bp=-1;for(const k in cl.sp){const cs=cl.sp[k];if(cs.specT>=0&&OWN[+k]===0&&cs.specProg>bp){bp=cs.specProg;b=cs.specT}}return b}
function aiStep(dt){for(const cl of G.clades){if(cl.human&&!G.auto)continue;cl.aiT-=dt;if(cl.aiT>0)continue;cl.aiT=2.5+Math.random()*2;aiThink(cl)}}
function cmdMoveAI(c,i,j){c.cmd='move';c.ti=i;c.tj=j;c.wait=0}
function aiThink(cl){const mine=G.cr.filter(c=>!c.dead&&c.cl===cl.id);if(!mine.length)return;const by={};for(const c of mine)(by[c.sp]||(by[c.sp]=[])).push(c);
  for(const k in by){const si=+k,s=SP[si],cs=csOf(cl,si),list=by[k],fd=list.reduce((a,c)=>a+c.feed,0)/list.length;
    // enemies next to this species
    let foe=-1,fr=0;for(const c of list){for(const[di,dj]of nb8){const id=inb(c.i+di,c.j+dj)?OCC[(c.j+dj)*N+c.i+di]:-1;if(id<0)continue;const o=CMAP.get(id);if(o&&o.cl!==cl.id){foe=o.sp;fr++}}}
    cs.cmbT=foe>=0?foe:cs.cmbT;
    // speciation target
    if(cs.specT<0||OWN[cs.specT]>=0&&OWN[cs.specT]!==cl.id){setTarget(cl,si,-1);let best=null,bs=-1e9;
      for(const o of evoTargets(cl,s)){const t=o.t;if(t.dist>=99&&!t.sap)continue;const cp=targetFit(cl,si,t);
        const eta=o.cost*COSTK*diverse(cl)/(Math.max(.05,(cs.rateS||0)*.7)+(cl.pool||0)*.05),sc=(t.sap?500:0)+(24-t.dist*2.2)+cp*9-eta/25-(speciesLate(t,G.mya)?9:0)+Math.random()*(cl.id%2?5:2);if(cl.id&&t.idx===humanAim()&&G.diff<2&&(G.diff===0||cl.id%2)&&!t.sap)continue;if(cp<.3||cl.fail&&cl.fail[t.idx]!=null&&cl.fail[t.idx]-G.mya<25)continue;if(sc>bs){bs=sc;best=t}}
      if(best)setTarget(cl,si,best.idx);
      else{ // nothing could live near here: walk two populations to country the next species would like, and keep them there
        const tg=evoTargets(cl,s).filter(o=>o.t.dist<99||o.t.sap).sort((a,b)=>a.t.dist-b.t.dist)[0];
        if(tg&&!list.some(c=>c.then==='stay'||c.cmd==='stay')){let n=0;for(const c of list){if(c.cmd!=='roam'||c.mp>0||c.pop<.4)continue;let bt=null,bd=99;
            for(let dj=-9;dj<=9;dj++)for(let di=-9;di<=9;di++){const a=c.i+di,b=c.j+dj;if(!inb(a,b)||OCC[b*N+a]>=0)continue;const d=Math.hypot(di,dj);if(d<bd&&tileFit(tg.t,b*N+a)>=.45&&s.surv[CB[b*N+a]]>.15){bd=d;bt=[a,b]}}
            if(bt){c.cmd='move';c.ti=bt[0];c.tj=bt[1];c.wait=0;c.then='stay';if(++n>=2)break}}}}}
    const hungry=fd<.55;cs.alloc=hungry?[.6,.15,.25]:foe>=0&&fr>1?[.25,.4,.35]:[.2,.1,.7];if(cs.specT<0)cs.alloc=[.2,.1,.7];
    // blocked: every child species is held by a rival, so hunt a small rival population until it dies out
    if(cs.specT<0&&!list.some(c=>c.cmd==='attack')){const owned=s.kids.filter(t=>OWN[t.idx]>=0&&OWN[t.idx]!==cl.id&&speciesOk(t,G.mya));let best=null,bd=1e9;
      for(const t of owned){const foes=G.cr.filter(o=>!o.dead&&o.sp===t.idx);if(!foes.length||foes.length>8)continue;for(const o of foes)for(const c of list.slice(0,16)){const d=Math.hypot(o.i-c.i,o.j-c.j)+foes.length*2;if(d<bd){bd=d;best=o}}}
      if(best){cs.cmbT=best.sp;const mine=list.filter(c=>c.cmd==='roam'&&c.mp===0).sort((a,b)=>Math.hypot(a.i-best.i,a.j-best.j)-Math.hypot(b.i-best.i,b.j-best.j)).slice(0,5);for(const c of mine){c.cmd='attack';c.tgt=best.id}if(mine.length)cs.alloc=[.2,.7,.1]}}
    // orders: send a couple of idle creatures somewhere better, and attack beatable neighbours
    // a feeding spot close by is worth a detour for a rival too
    if(G.diff>0)for(const p of PLAY.spots){if(p.ai)continue;const c=list.find(c=>c.cmd==='roam'&&c.mp===0&&Math.hypot(c.i-p.i,c.j-p.j)<(G.diff===2?8:5));if(c){p.ai=true;cmdMoveAI(c,p.i,p.j)}}
    let sent=0;for(const c of list){if(c.cmd!=='roam'||c.mp>0)continue;
      if(s.diet!=='H'&&s.atk>=3&&c.feed<.7&&Math.random()<[.25,.5,.8][G.diff]){for(const[di,dj]of nb8){const id=inb(c.i+di,c.j+dj)?OCC[(c.j+dj)*N+c.i+di]:-1;if(id<0)continue;const o=CMAP.get(id);
        if(o&&o.cl!==cl.id&&(G.clades[o.cl].cnt>3||G.diff===2)&&SP[o.sp].def*(1+.1*SP[o.sp].size)<s.atk*(1+.1*s.size)*1.1){c.cmd='attack';c.tgt=o.id;break}}}
      if(c.cmd!=='roam'||sent>=2||c.pop<.5||Math.random()>.35)continue;
      let bt=null,bsc=0;for(let r=0;r<8;r++){const a=c.i+((Math.random()*21-10)|0),b=c.j+((Math.random()*21-10)|0);if(!inb(a,b)||OCC[b*N+a]>=0)continue;const kk=b*N+a,sc=tileScore(s,kk);if(sc>bsc){bsc=sc;bt=[a,b]}}
      if(bt&&bsc>tileScore(s,c.j*N+c.i)*1.3){c.cmd='move';c.ti=bt[0];c.tj=bt[1];c.wait=0;sent++}}}}

// ===== main loop, boot and the headless test API =====
function advance(dt){if(G.state==='play'&&G.speed>0&&!UI.modal()){G.acc+=dt*G.speed*TS;let n=0;while(G.acc>=DT&&n<14){step(DT);G.acc-=DT;n++}if(G.acc>DT*3)G.acc=0}
  if(G.recol){G.recol=false;recolor()}}
let lastT=0,fpsA=60;
function tick(now){requestAnimationFrame(tick);const dt=Math.min(.05,(now-lastT)/1000||.016);lastT=now;fpsA=fpsA*.95+(1/dt)*.05;G.clock=(G.clock||0)+dt;
  inputPan(dt);advance(dt);camUpdate(dt);render(dt);UI.frame()}
function stateInfo(){const sc=sortedClades().map(c=>({n:c.name,cnt:c.cnt,sp:Object.keys(aliveSpecies(c)).length,score:c.score.tot,sap:c.sapient}));
  return{state:G.state,mya:+G.mya.toFixed(1),t:+G.t.toFixed(0),cr:G.cr.length,sel:G.sel?SP[G.sel.sp].id:null,clades:sc,over:G.over?{winner:G.over.winner,mya:+G.over.mya.toFixed(1),sp:G.over.sp?G.over.sp.id:null}:null,veg:SB.map(b=>b.n),dyn:DB.map(b=>b.n),cover:GB.map(b=>b.n),primTris:PRIM.map(p=>p.n/3),skins:SKI.n,skinTris:[...SKI.groups.values()].reduce((a,g)=>{const l=SKIN[g.si]&&SKIN[g.si].lods[g.lod];return a+(l?l.n/3*g.count:0)},0),sea:+SEAL.toFixed(2),fps:Math.round(fpsA),dist:+CAM.dist.toFixed(0)}}
(function(){let qn=URLP.get('q');if(qn)qn=qn.toUpperCase();else{try{qn=localStorage.getItem('lineage.q')}catch(e){}}if(!QS[qn])qn=INPUT.touch?'MEDIUM':'HIGH';
  setQuality(qn);newGame({scen:0,rivals:2,seed:7,diff:1,starter:defStarter(0)});G.state='menu';G.log=[];UI.fullClear();CAM.dist=120;CAM.pitch=.8;vegAt=-9;UI.menu();if(!TEST)requestAnimationFrame(tick)})();
// test API: LN.sim(seconds) steps the game without drawing, LN.frame() draws once
window.LN={G,CAM,UI,SP,SPI,start(o){Object.assign(UI.mo,o||{});if(o&&o.scen!=null&&o.starter==null)UI.mo.starter=defStarter(UI.mo.scen);UI.begin();return stateInfo()},
  sim(sec,speed){const st=1/30;G.speed=speed||G.speed||1;for(let t=0;t<sec;t+=st){G.clock=(G.clock||0)+st;advance(st);camUpdate(st)}return stateInfo()},
  frame(){render(.016);if(!skinReady()){skinWork(1e9);render(.016)}UI.frame();return gl.getError()},state:stateInfo,auto(on){G.auto=on},setQuality,pick:pickTile,
  flat(){HG.fill(1.5);commitHeights();SEAL=-6;CB.fill(B.PLAINS);for(let k=0;k<VN*VN;k++){const n=.9+.2*hash2(k%VN,(k/VN)|0);COLS[k*3]=.36*n;COLS[k*3+1]=.42*n;COLS[k*3+2]=.2*n}MATS.fill(0);updateTerrainColors(COLS,MATS);G.vegDirty=false;G.noVeg=true;for(let i=0;i<NPR;i++)SB[i].n=0;uploadStat();return 1},
  parade(ids,pop){G.cr.length=0;CMAP.clear();OCC.fill(-1);OWN.fill(-1);G.state='play';const cl=G.clades[0];let q=0;const j=(N/2)|0;for(const id of ids){const s=SPI[id],c=spawn(s.idx,cl,6+q*2,j,pop||.3);c.mp=0;c.hd=Math.PI/2;c.rh=Math.PI/2;q++}G.sel=null;CAM.tx=(6+(ids.length-1))*CS;CAM.tz=j*CS;return ids.length},
  jump(mya){if(!G.cats)startCats();for(const c of G.cats)if(c.mya>mya+3)c.done=true;G.mya=mya;terrainReset(mya);commitHeights();G.terra=mya;G.clim=-9;G.vegDirty=true;return stateInfo()},win(){victory(G.clades[0],SP.find(s=>s.sap));return stateInfo()},
  select(i){const c=G.cr.filter(x=>!x.dead&&x.cl===0)[i||0];UI.select(c);return c&&SP[c.sp].id},show(k){UI.show(k)},skinInfo(){return SKIN.map((s,i)=>s&&[SP[i].id,s.lods.map(l=>l&&l.n/3),Math.round(s.ms)]).filter(Boolean)},close(k){UI.close(k)},project,VIEW,crPos:c=>crPos(c),H:(x,z)=>H(x,z),sea:()=>SEAL};

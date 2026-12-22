// ===== interface: 1990s windows. Creature Command, Species, Tree of Life, Clades, Field Notes, World Map =====
const $=id=>document.getElementById(id);
const rgbs=c=>'rgb('+c.map(v=>Math.round(clamp(v,0,1)*255)).join(',')+')';
const UI={order:null,open:{creature:true,species:true,clades:true,notes:true,map:true,tree:false,game:false,end:false,fork:false},tab:'creature',treeSel:null,tile:null,hover:null,
  mo:{scen:0,rivals:2,diff:1,starter:null},endShown:false,lastHud:0,lastOwn:null,all:false,phone:false,land:false,mapMode:0,spKey:'',cKey:'',scroll:'drag',z:10,tick:0,tl:null,drag:false};
try{UI.scroll=localStorage.getItem('lineage.scroll')==='joy'?'joy':'drag'}catch(e){}
const BIG=['tree','game','end','fork'];
const SCN_TIP=['Carboniferous swamps, and everyone starts with an amphibian. About an hour and a quarter at 1x; 2x is a good pace once you know it.','Triassic: synapsids and archosaurs both want the job. About 50 minutes at 1x.','Paleogene: small mammals, birds and a very empty sky. A sprint of about 13 minutes at 1x, and the finish is usually close.'];
const DIFFN=['Gentle rivals','Normal','Fierce'];
const HABN={swamp:'swamp',shore:'shores and shallows',forest:'forest',plains:'plains',desert:'desert',cold:'cold country',alpine:'mountains',any:'almost anywhere',sea:'open sea',coast:'coast',air:'air'};
const DIETN={H:'Plant eater',C:'Meat eater',I:'Insect eater',O:'Omnivore'};
const pct=v=>Math.round(clamp(v,0,1)*100)+'%',myaTxt=m=>(m>=10?Math.round(m):m.toFixed(1)),fmtTemp=s=>Math.round(s.T)+' C (within '+s.tol+')',eraSpan=s=>s.e0+' to '+s.e1+' Mya',fitCls=f=>f>=.6?'ok':f>=.3?'mid':'bad';
const fitWord=f=>f>=.75?'suits it well':f>=.5?'suits it':f>=.3?'is poor for it':'is bad for it';
function seg(el,items,cur,fn){el.innerHTML='';items.forEach((t,i)=>{const b=document.createElement('button');b.textContent=t;if(i===cur)b.classList.add('on');b.onclick=()=>{fn(i);sfx('tap')};el.appendChild(b)})}
function starters(scen){return SP.filter(s=>s.start.includes(SCENARIOS[scen].start))}
function defStarter(scen){const l=starters(scen),pref={0:'eucritta',1:'lystrosaurus',2:'purgatorius'}[scen];return(SPI[pref]&&l.includes(SPI[pref])?SPI[pref]:l[0]).idx}
// ---- layout: floating windows on a desktop, a docked panel with tabs on a phone ----
UI.modal=()=>!!(UI.open.tree||UI.open.game||UI.open.end||UI.open.fork);
UI.layout=function(){const w=innerWidth,h=innerHeight,ph=w<720||h<560,b=document.body.classList;UI.phone=ph;UI.land=ph&&w>h;b.toggle('phone',ph);b.toggle('land',UI.land);b.toggle('touch',INPUT.touch);UI.syncWins()};
UI.syncWins=function(){const ph=UI.phone,play=G.state!=='menu';
  for(const el of document.querySelectorAll('.win[data-w]')){const k=el.dataset.w,big=BIG.includes(k);let on=!!UI.open[k];if(ph&&!big&&k!=='map')on=UI.tab===k;if(ph&&k==='map')on=true;el.classList.toggle('open',on&&play)}
  document.body.classList.toggle('dock',ph&&!!UI.tab&&play);document.body.style.setProperty('--cladew',!ph&&UI.open.clades?'306px':'0px');
  for(const b of document.querySelectorAll('#tabs button,#wbtns button,#bGame')){const k=b.dataset.w;b.classList.toggle('on',BIG.includes(k)?!!UI.open[k]:ph?UI.tab===k:!!UI.open[k])}
  if(typeof resize==='function')resize()};
UI.render=function(k){if(k==='creature')UI.cmdUpdate(true);else if(k==='species')UI.spRender(true);else if(k==='tree')UI.treeRender();else if(k==='clades')UI.clRender();else if(k==='game')UI.gameRender();else if(k==='end')UI.endRender();else if(k==='map')UI.mapDraw();else if(k==='notes')$('nDot').classList.remove('on')};
UI.show=function(k){if(BIG.includes(k)){for(const o of BIG)UI.open[o]=o===k}else if(UI.phone){UI.tab=k;for(const o of BIG)UI.open[o]=false}else UI.open[k]=true;UI.syncWins();UI.render(k)};
UI.close=function(k){if(BIG.includes(k)||!UI.phone)UI.open[k]=false;else if(UI.tab===k)UI.tab=null;UI.syncWins()};
UI.toggle=function(k){const on=BIG.includes(k)?UI.open[k]:UI.phone?UI.tab===k:UI.open[k];if(on)UI.close(k);else UI.show(k)};
document.querySelectorAll('#wbtns button,#tabs button,#bGame').forEach(b=>b.onclick=()=>{UI.toggle(b.dataset.w);sfx('tap')});
document.querySelectorAll('.win[data-w] .tt .x').forEach(b=>b.onclick=()=>{UI.close(b.closest('.win').dataset.w);sfx('tap')});
// windows drag by their title bars on a desktop
document.querySelectorAll('.win[data-w] .tt').forEach(tt=>{let d=null;const w=tt.parentNode;
  tt.addEventListener('pointerdown',e=>{if(UI.phone||e.target.tagName==='BUTTON'||w.classList.contains('big'))return;const r=w.getBoundingClientRect();d={x:e.clientX-r.left,y:e.clientY-r.top};try{tt.setPointerCapture(e.pointerId)}catch(_){}w.style.zIndex=++UI.z});
  tt.addEventListener('pointermove',e=>{if(!d)return;w.style.left=clamp(e.clientX-d.x,-200,innerWidth-80)+'px';w.style.top=clamp(e.clientY-d.y,0,innerHeight-40)+'px';w.style.right='auto';w.style.bottom='auto'});
  const up=()=>{d=null};tt.addEventListener('pointerup',up);tt.addEventListener('pointercancel',up)});
addEventListener('resize',()=>UI.layout());
document.querySelectorAll('#spd button').forEach(b=>b.onclick=()=>{G.speed=+b.dataset.s;sfx('tap')});
// ---- new game dialog ----
UI.menu=function(){G.state='menu';$('menu').classList.remove('hide');$('hud').classList.add('hide');UI.endShown=false;for(const k of BIG)UI.open[k]=false;
  if(UI.mo.starter==null||!starters(UI.mo.scen).some(s=>s.idx===UI.mo.starter))UI.mo.starter=defStarter(UI.mo.scen);
  seg($('mScen'),SCENARIOS.map(s=>{const n=s.name.replace('The ','');return n[0].toUpperCase()+n.slice(1)}),UI.mo.scen,i=>{UI.mo.scen=i;UI.mo.starter=defStarter(i);UI.menu()});
  seg($('mDiff'),DIFFN,UI.mo.diff,i=>{UI.mo.diff=i;UI.menu()});$('rN').textContent=UI.mo.rivals;
  const st=starters(UI.mo.scen);seg($('mStart'),st.map(s=>s.name),st.findIndex(s=>s.idx===UI.mo.starter),i=>{UI.mo.starter=st[i].idx;UI.menu()});
  const s=SP[UI.mo.starter];$('mBlurb').innerHTML='<canvas width="340" height="216"></canvas><b>'+s.name+'</b>: '+DIETN[s.diet].toLowerCase()+' of '+HABN[s.hab]+', likes '+fmtTemp(s)+'. '+SCN_TIP[UI.mo.scen]+' The nearest sapient species is '+s.dist+' evolutions away.'+(s.idx===defStarter(UI.mo.scen)?' A good first choice.':'');portrait($('mBlurb').querySelector('canvas'),s);
  $('bQual').textContent='Quality: '+Q.name;$('bSound').textContent='Sound: '+(AU.on?'on':'off');
  $('how').textContent=INPUT.touch?'Drag to scroll the map, pinch to zoom and turn, tap a creature to select it, then tap the ground to send it there.':'Drag to scroll, right-drag to turn, wheel to zoom. Click a creature to select it, then click the ground to send it there. Space pauses, 1 to 4 set the speed, T opens the tree.';UI.layout()};
$('rMinus').onclick=()=>{UI.mo.rivals=Math.max(0,UI.mo.rivals-1);$('rN').textContent=UI.mo.rivals;sfx('tap')};$('rPlus').onclick=()=>{UI.mo.rivals=Math.min(5,UI.mo.rivals+1);$('rN').textContent=UI.mo.rivals;sfx('tap')};
function nextQuality(){const k=Object.keys(QS);setQuality(k[(k.indexOf(Q.name)+1)%k.length]);sfx('tap')}
$('bQual').onclick=()=>{nextQuality();$('bQual').textContent='Quality: '+Q.name};
$('bSound').onclick=()=>{auSet(!AU.on);$('bSound').textContent='Sound: '+(AU.on?'on':'off');sfx('tap')};
$('bBegin').onclick=()=>{auInit();UI.begin()};
UI.begin=function(){$('nBody').innerHTML='';$('ticker').classList.add('hide');newGame({scen:UI.mo.scen,rivals:UI.mo.rivals,diff:UI.mo.diff,starter:UI.mo.starter});G.speed=1;G.vegDirty=true;
  Object.assign(UI,{order:null,endShown:false,lastOwn:null,all:false,treeSel:null,spKey:'',cKey:'',hover:null,tile:null});for(const k of BIG)UI.open[k]=false;if(UI.phone)UI.tab='creature';
  $('menu').classList.add('hide');$('hud').classList.remove('hide');PLAY.autoFork=!UI.ask;UI.later=null;UI.forkAt=(UI.t0||0)+3.2;UI.panH='';$('spots').innerHTML='';G.cine=null;document.body.classList.remove('cine');CAM.dist=UI.phone?33:36;CAM.pitch=.72;UI.layout();UI.select(G.sel);UI.lastSlow=0;UI.clRender();UI.mapDraw();
  narrate((INPUT.touch?'Tap':'Click')+' a creature, then the ground, to send it somewhere. Tap a sign to send the nearest herd to a feeding spot.','era');
  if(G.eraFirst){narrate(ERALINE[G.eraFirst]||G.eraFirst,'era');G.eraFirst=null}};
UI.fullClear=function(){$('nBody').innerHTML='';$('ticker').classList.add('hide')};
// ---- field notes and the ticker ----
UI.narr=function(txt,kind){const n=$('nBody'),d=document.createElement('div');if(kind)d.className=kind;const b=document.createElement('b');b.textContent=myaTxt(G.mya)+' Mya';d.appendChild(b);d.appendChild(document.createTextNode(txt));n.insertBefore(d,n.firstChild);while(n.children.length>60)n.removeChild(n.lastChild);
  if(G.state!=='play')return;
  if(UI.phone||!UI.open.notes){const t=$('ticker');t.textContent=txt;t.className=kind||'';clearTimeout(UI.tickT);UI.tickT=setTimeout(()=>t.classList.add('hide'),9000)}
  if(UI.phone&&UI.tab!=='notes')$('nDot').classList.add('on');const w=$('wNotes');w.classList.add('flashT');setTimeout(()=>w.classList.remove('flashT'),1500);
  if(kind==='good')sfx('evolve');else if(kind==='bad')sfx('bad')};
// ---- selection and the Creature Command window ----
function ownList(){return G.cr.filter(c=>!c.dead&&c.cl===0).sort((a,b)=>a.sp-b.sp||a.id-b.id)}
UI.select=function(c){const old=G.sel;G.sel=c&&!c.dead?c:null;UI.order=null;if(G.sel){sfx('select');if(G.sel!==old&&!G.cine)creatureCall(SP[G.sel.sp],.6);if(G.sel.cl===0)UI.lastOwn=G.sel;if(UI.phone&&UI.tab!=='creature'&&UI.tab!=='species'){UI.tab='creature';UI.syncWins()}}UI.cmdUpdate(true);UI.spRender(true)};
UI.cycle=function(d){const l=ownList();if(!l.length)return;const i=l.indexOf(G.sel),c=l[((i<0?(d>0?-1:0):i)+d+l.length)%l.length];UI.select(c);G.focus={x:c.x,z:c.z}};
UI.group=function(c){return UI.all?G.cr.filter(o=>!o.dead&&o.cl===0&&o.sp===c.sp):[c]};
UI.give=function(fn){const c=G.sel;if(!c||c.cl!==0||c.dead)return;for(const o of UI.group(c))fn(o);sfx('cmd')};
const ORDN={roam:'Roaming and feeding as it likes',stay:'Staying put'};
// what the calendar means for this animal: time left, or what becomes of it
function eraNote(s,c,ef){const cs=csOf(G.clades[c.cl],c.sp),l=G.mya-eraEnd(s,cs);if(s.sap||eraEnd(s,cs)<=0||l>12)return'';if(l>0)return'. <span class="mid">Its era ends in '+Math.max(1,Math.round(l))+' My</span>';const h=cs.heirs;
  return h?'. <span class="mid">Its era is over. Its herds are turning into '+h.slice(0,2).map(t=>t.name).join(' or ')+' where the land suits it</span>':'. <span class="bad">Its era is over'+(ef<.95?', and it feeds at '+pct(ef):'')+'. '+(c.cl===0?'Evolve it, or it will fade':'It is fading')+'</span>'}
UI.cmdUpdate=function(force){const c=G.sel,has=!!(c&&!c.dead);$('cNone').classList.toggle('hide',has);$('cHas').classList.toggle('hide',!has);
  if(!has){const t=UI.tile;$('cTile').textContent=t?UI.tileText(t):'';return}
  const s=SP[c.sp],cl=G.clades[c.cl],mine=c.cl===0,k=c.j*N+c.i,own=UI.lastOwn&&!UI.lastOwn.dead?UI.lastOwn:null,key=c.id+':'+c.sp+':'+(own?own.id:0);
  if(force||UI.cKey!==key){UI.cKey=key;$('cName').textContent=s.name;$('cOwner').innerHTML='<i class="dot" style="background:'+rgbs(cl.col)+'"></i>'+(mine?'Your':cl.name+"'s")+' population no. '+c.id;
    $('cStats').textContent=DIETN[s.diet]+'. Size '+s.size+', speed '+s.spd+', attack '+s.atk+', defence '+s.def+'.';$('cOpt').textContent=HABN[s.hab]+', '+fmtTemp(s)+', '+eraSpan(s);
    drawPortrait($('cPic'),s);$('cMine').classList.toggle('hide',!mine);$('cFoe').classList.toggle('hide',mine||!own);
    if(!mine&&own){const os=SP[own.sp];$('cAtk').textContent='Attack it with your '+os.name+(UI.all?' (all of them)':' no. '+own.id);$('cTrain').textContent='Train your '+os.name+' to fight '+s.name}}
  const fit=tileFit(s,k),ef=Math.pow(eraFit(s,G.mya,csOf(G.clades[c.cl],c.sp)),1/(1+c.age/150));$('cHere').innerHTML=BNAME[CB[k]]+', '+Math.round(CT[k])+' C. This <span class="'+fitCls(fit)+'">'+fitWord(fit)+' ('+pct(fit)+')</span>'+eraNote(s,c,ef);
  $('bPop').style.width=pct(c.pop);$('oPop').textContent=pct(c.pop);$('bFeed').style.width=pct(c.feed);$('oFeed').textContent=pct(c.feed);
  let o=ORDN[c.cmd]||'';if(c.cmd==='move')o='Walking to the '+BNAME[CB[c.tj*N+c.ti]].toLowerCase()+' you chose';else if(c.cmd==='attack'){const t=CMAP.get(c.tgt);o=t?'Attacking '+G.clades[t.cl].name+"'s "+SP[t.sp].name:'Attacking'}
  if(mine&&UI.order)o=UI.order==='move'?'Move: now tap where it should go':'Attack: now tap a rival creature';
  if(mine&&c.pop>=.99&&c.cmd!=='move')o+='. Ready to split when a neighbouring tile is free';$('cOrd').textContent=o;
  document.querySelectorAll('#cBtns button').forEach(b=>b.classList.toggle('on',b.dataset.c===UI.order||(b.dataset.c==='stay'&&c.cmd==='stay'&&!UI.order)));$('cAll').classList.toggle('on',UI.all)};
document.querySelectorAll('#cBtns button').forEach(b=>b.onclick=()=>{const c=G.sel;if(!c||c.cl!==0)return;const k=b.dataset.c;
  if(k==='move'||k==='attack'){UI.order=UI.order===k?null:k;sfx('tap')}else{UI.give(o=>cmdSet(o,k));UI.order=null}UI.cmdUpdate()});
$('cPrev').onclick=()=>UI.cycle(-1);$('cNext').onclick=()=>UI.cycle(1);$('cFirst').onclick=()=>UI.cycle(1);
$('cAll').onclick=()=>{UI.all=!UI.all;sfx('tap');UI.cmdUpdate(true)};
$('cAtk').onclick=()=>{const t=G.sel,o=UI.lastOwn;if(!t||t.dead||!o||o.dead)return;for(const q of UI.group(o)){q.cmd='attack';q.tgt=t.id}sfx('cmd');narrate('Your '+SP[o.sp].name+' go after '+G.clades[t.cl].name+"'s "+SP[t.sp].name+'.','')};
$('cTrain').onclick=()=>{const t=G.sel,o=UI.lastOwn;if(!t||!o||o.dead)return;const cs=csOf(G.clades[0],o.sp);cs.cmbT=t.sp;if(cs.alloc[1]<.25)setAlloc(G.clades[0],o.sp,1,.3);UI.spKey='';sfx('cmd');narrate('Your '+SP[o.sp].name+' will spend evolution points on fighting '+SP[t.sp].name+'.','')};
UI.tileText=function(t){const k=t.j*N+t.i;return BNAME[CB[k]]+', '+Math.round(CT[k])+' C, plants '+pct(CPL[k])+', prey '+pct(CPY[k])};
function drawPortrait(cvs,s){portrait(cvs,s)}
// a field-guide sketch of the body plan, side on: stands in until the 3D portrait is ready
function drawSketch(cvs,s){const x=cvs.getContext('2d'),W=cvs.width,Hh=cvs.height,f=s.f,fl=f.f,up=fl.includes('U'),fly=s.fly,wat=s.water;
  x.setTransform(1,0,0,1,0,0);x.fillStyle=wat?'#cfe3ee':'#dfe8d8';x.fillRect(0,0,W,Hh);x.fillStyle=wat?'#8fb9d2':'#b9c7a0';x.fillRect(0,wat?Hh*.3:Hh-26,W,wat?Hh*.7:26);
  const tl=f.tl*.3*(1+f.L*.15),bodyL=up?f.W*1.2:f.L,ext=f.nk*(up?.2:.85)+f.hd*.6+f.sn*.55,totW=bodyL+(up?tl*.6:tl)+ext+.25,totH=f.lg+(up?f.L*.9+f.hd:f.H)+f.nk*.8+(fl.includes('S')||fl.includes('P')?.5:0)+(fly?.6:0)+.25;
  const k=Math.min((W-36)/totW,(Hh-48)/totH),col=rgbs(s.col),dk=rgbs(s.col.map(v=>v*.55)),lt=rgbs(s.col.map(v=>v*.5+.45));
  const gy=wat?Hh*.72:Hh-26-(fly?.6*k:0),bw=bodyL*k,bh=(up?f.L*.9:f.H)*k,bx=(W-totW*k)/2+(up?tl*.6:tl)*k+bw/2,by=gy-f.lg*k-bh/2;x.lineCap='round';x.lineJoin='round';
  const line=(x0,y0,x1,y1,w,c)=>{x.strokeStyle=c;x.lineWidth=w;x.beginPath();x.moveTo(x0,y0);x.lineTo(x1,y1);x.stroke()};
  const ell=(cx,cy,rx,ry,c,rot)=>{x.fillStyle=c;x.beginPath();x.ellipse(cx,cy,Math.max(rx,1.5),Math.max(ry,1.5),rot||0,0,TAU);x.fill()};
  if(f.tl>0){let px=bx-bw*.42,py=by+(up?bh*.38:0);const n=f.tl,sg=tl*k/n;for(let i=0;i<n;i++){const q=i/n,nx=px-sg*(up?.75:1),ny=py+(up?sg*.55:f.n===2?-sg*(.05-q*.22):sg*.14);line(px,py,nx,ny,Math.max(2.5,bh*.55*(1-q*.85)*(up?.4:1)),col);px=nx;py=ny}
    if(fl.includes('K')){line(px,py,px-7,py-10,4,'#ddd8c4');line(px+7,py,px+2,py-11,4,'#ddd8c4')}if(fl.includes('N')){x.fillStyle=dk;x.beginPath();x.moveTo(px+4,py);x.lineTo(px-k*.3,py-k*.3);x.lineTo(px-k*.3,py+k*.3);x.fill()}}
  const legs=(c,off)=>{if(!f.n)return;const lw=Math.max(4,k*(.1+.015*s.size)*1.7),xs=f.n===4&&!up?[bx+bw*.3,bx-bw*.3]:[bx-(up?0:bw*.05)];for(const lx of xs){const kx=lx+off+(f.n===2?-k*.1:k*.04),ky=(by+bh*.25+gy)/2;line(lx+off,by+bh*.2,kx,ky,lw,c);line(kx,ky,lx+off+k*.03,gy,lw*.8,c);line(lx+off+k*.03,gy,lx+off+k*.03+lw*1.3,gy,lw*.7,c)}};
  legs(dk,-k*.07);ell(bx,by,bw/2,bh/2,col);ell(bx,by+bh*.18,bw*.42,bh*.3,lt);
  if(fl.includes('S')){x.fillStyle=rgbs(mix3(s.col,[.85,.3,.2],.55));x.beginPath();x.moveTo(bx-bw*.38,by-bh*.38);x.quadraticCurveTo(bx,by-bh*.5-k*.85,bx+bw*.38,by-bh*.38);x.fill()}
  if(fl.includes('P'))for(let i=0;i<5;i++){const px=bx+(i-2)*bw*.17;x.fillStyle=rgbs(mix3(s.col,[.8,.5,.2],.4));x.beginPath();x.moveTo(px-k*.13,by-bh*.42);x.lineTo(px,by-bh*.45-k*(.45-Math.abs(i-2)*.08));x.lineTo(px+k*.13,by-bh*.42);x.fill()}
  if(fl.includes('A'))for(let i=0;i<5;i++)ell(bx+(i-2)*bw*.17,by-bh*.42,bw*.075,bh*.13,dk);
  legs(col,k*.06);
  const na=up?1.35:f.nk>1.5?1.1:.55,nk=f.nk*k*.9;let hx=bx+bw*(up?.12:.46),hy=by-bh*(up?.46:.1);if(nk>0){const nx=hx+Math.cos(na)*nk,ny=hy-Math.sin(na)*nk;line(hx,hy,nx,ny,Math.max(4,bh*(up?.3:.42)*(1-Math.min(.5,f.nk*.25))),col);hx=nx;hy=ny}
  const hr=Math.max(5,f.hd*k*.5);hx+=hr*.5;if(up)hy-=hr*.7;
  if(fl.includes('F'))ell(hx-hr*.7,hy-hr*.55,hr*.55,hr*1.35,rgbs(mix3(s.col,[.8,.3,.2],.5)),-.5);if(fl.includes('Z'))ell(hx-hr*.3,hy,hr*.6,hr*1.6,col,.45);
  ell(hx,hy,hr,hr*.85,col);
  if(fl.includes('B')&&!fl.includes('X')||fl.includes('b')){x.fillStyle='#e0b030';x.beginPath();x.moveTo(hx+hr*.7,hy-hr*.35);x.lineTo(hx+hr*.85+f.sn*k*.6,hy+hr*.1);x.lineTo(hx+hr*.7,hy+hr*.45);x.fill()}
  else line(hx+hr*.5,hy+hr*.15,hx+hr*.5+f.sn*k*.5,hy+hr*.25,Math.max(4,hr*(s.diet==='H'?1.05:.8)),col);
  if(fl.includes('H')){line(hx+hr*.2,hy-hr*.6,hx+hr*1.3,hy-hr*1.6,4,'#eee8d8');line(hx+hr+f.sn*k*.3,hy-hr*.1,hx+hr+f.sn*k*.42,hy-hr*.85,4,'#eee8d8')}
  if(fl.includes('T'))line(hx+hr*.5,hy+hr*.5,hx+hr*1.3+f.sn*k*.3,hy+hr*1.15,4,'#f4f0e2');if(fl.includes('R'))line(hx+hr*.95,hy+hr*.2,hx+hr*1.15,hy+hr*2.3,Math.max(4,hr*.5),col);
  ell(hx+hr*.35,hy-hr*.25,Math.max(2.5,hr*.22),Math.max(2.5,hr*.22),'#fff');ell(hx+hr*.43,hy-hr*.25,Math.max(1.4,hr*.11),Math.max(1.4,hr*.11),'#000');
  if(fl.includes('W')||fl.includes('B')&&fly){x.fillStyle=rgbs(mix3(s.col,[.2,.15,.1],.3));x.beginPath();x.moveTo(bx+bw*.25,by-bh*.2);x.lineTo(bx-bw*.15,by-bh*.5-k*.95);x.lineTo(bx-bw*.95,by-bh*.1-k*.35);x.lineTo(bx-bw*.2,by+bh*.1);x.fill()}
  if(fl.includes('N')){ell(bx+bw*.15,by+bh*.55,bw*.16,bh*.22,dk,.6);ell(bx-bw*.3,by+bh*.5,bw*.12,bh*.18,dk,.6)}
  if(fl.includes('X')){line(bx+bw*.55,gy,bx+bw*.7,by-bh*.95,3,'#6b4a22');line(bx+bw*.7,by-bh*.95,bx+bw*.72,by-bh*1.1,5,'#99a')}}
// ---- Species window: where the evolution points go ----
function rivalSpecies(){const m=new Set();for(const c of G.cr)if(!c.dead&&c.cl!==0)m.add(c.sp);return[...m].map(i=>SP[i]).sort((a,b)=>a.name<b.name?-1:1)}
function tgLabel(o){const t=o.t;return t.name+': '+Math.round(o.cost*COSTK)+' EP'+(o.back?', new branch':o.via?', leap':'')+(speciesLate(t,G.mya)?', late':'')+(t.sap?', SAPIENT':t.dist<99?', '+t.dist+' to go':', dead end')}
UI.spRender=function(force){const c=G.sel,b=$('sBody');
  if(!c||c.dead){if(UI.spKey!=='none'){UI.spKey='none';$('sTitle').textContent='Species';b.innerHTML='<p>Select a creature to see its species: what it eats, how its evolution points are spent and what it can become.</p>'}return}
  const s=SP[c.sp],cl=G.clades[c.cl],mine=c.cl===0,cs=csOf(cl,c.sp),tg=mine?evoTargets(cl,s).sort((a,b)=>(a.t.dist-b.t.dist)||(a.cost-b.cost)):[],foes=mine?rivalSpecies():[];
  const key=c.sp+':'+c.cl+':'+tg.map(o=>o.t.idx+'.'+o.cost).join(',')+':'+foes.map(f=>f.idx).join(',')+':'+cs.specT+':'+cs.cmbT;if(!force&&key===UI.spKey)return;
  const ae=document.activeElement;if(!force&&(UI.drag||ae&&ae.tagName==='SELECT'&&b.contains(ae)))return;UI.spKey=key;$('sTitle').textContent='Species: '+s.name;
  let h='<div class="dim">'+DIETN[s.diet]+' of '+HABN[s.hab]+'. Likes '+fmtTemp(s)+'. '+eraSpan(s)+'.'+(s.sap?' <b>Sapient.</b>':'')+'</div>';
  if(!mine){b.innerHTML=h+'<p>'+cl.name+' owns this species and spends its evolution points on its own affairs.</p><div class="row"><button id="treeBtn">Tree of Life...</button></div>';$('treeBtn').onclick=()=>{UI.treeSel=s.idx;UI.show('tree')};return}
  let opts=tg.map(o=>'<option value="'+o.t.idx+'"'+(cs.specT===o.t.idx?' selected':'')+'>'+tgLabel(o)+'</option>').join('');if(cs.specT>=0&&!tg.some(o=>o.t.idx===cs.specT))opts+='<option value="'+cs.specT+'" selected>'+SP[cs.specT].name+' (no longer possible)</option>';
  h='<p><b id="spN"></b> make <b id="spR"></b> evolution points per million years. Spend them on:</p>';
  h+='<div class="sl"><label for="spcSel">Evolving into</label><select id="spcSel"><option value="-1">nothing yet</option>'+opts+'</select><input type="range" min="0" max="100" id="a2" aria-label="Share for evolving"><output id="o2"></output><div class="pbar sunk"><i id="spBar"></i></div><div class="sub" id="spInfo"></div></div>';
  h+='<div class="sl one"><label for="a0">Feeding (level <span id="fl"></span>)</label><input type="range" min="0" max="100" id="a0"><output id="o0"></output></div>';
  h+='<div class="sl"><label for="cmbSel">Fighting</label><select id="cmbSel"><option value="-1">nobody in particular</option>'+foes.map(f=>'<option value="'+f.idx+'"'+(cs.cmbT===f.idx?' selected':'')+'>'+f.name+' ('+G.clades[OWN[f.idx]].name+')</option>').join('')+'</select><input type="range" min="0" max="100" id="a1" aria-label="Share for fighting"><output id="o1"></output><div class="sub" id="cmbInfo"></div></div>';
  const nx=bestNext(s,cl);h+='<div class="row">'+(nx?'<button id="aimBtn"'+(cs.specT===nx.idx?' disabled':'')+'>'+(cs.specT===nx.idx?'Aimed at the shortest way to sapience':'Aim at '+nx.name+' (shortest way to sapience)')+'</button>':'')+'<button id="treeBtn">Tree of Life...</button></div>';
  if(!tg.length)h+='<div class="note">Nothing to evolve into right now. Its points are shared with the rest of your clade.</div>';
  b.innerHTML=h;
  [0,1,2].forEach(i=>{const e=$('a'+i);e.oninput=()=>{setAlloc(cl,c.sp,i,+e.value/100);UI.spTick()};e.addEventListener('pointerdown',()=>{UI.drag=true});e.addEventListener('change',()=>{UI.drag=false})});
  $('cmbSel').onchange=e=>{cs.cmbT=+e.target.value;e.target.blur();UI.spKey='';sfx('tap')};
  $('spcSel').onchange=e=>{setTarget(cl,c.sp,+e.target.value);e.target.blur();UI.spKey='';sfx('tap')};
  if($('aimBtn'))$('aimBtn').onclick=()=>{if(setTarget(cl,c.sp,nx.idx)){sfx('cmd');UI.spRender(true)}};
  $('treeBtn').onclick=()=>{UI.treeSel=cs.specT>=0?cs.specT:s.idx;UI.show('tree')};UI.spTick()};
addEventListener('pointerup',()=>{UI.drag=false});addEventListener('pointercancel',()=>{UI.drag=false});
UI.spTick=function(){const c=G.sel;if(!c||c.dead||c.cl!==0||!$('a0'))return;const cl=G.clades[0],cs=csOf(cl,c.sp);
  const n=G.cr.reduce((a,x)=>a+(!x.dead&&x.cl===0&&x.sp===c.sp?1:0),0),rate=cs.rateS||0;$('spN').textContent=n+(n===1?' population':' populations');$('spR').textContent=(rate/MYA_PS/PACE()).toFixed(1);$('fl').textContent=Math.sqrt(cs.feedLvl/6).toFixed(1);
  [0,1,2].forEach(i=>{const v=Math.round(cs.alloc[i]*100);if(!UI.drag)$('a'+i).value=v;$('o'+i).textContent=v+'%'});
  const cmbN=cs.cmbT>=0?cs.cmb[cs.cmbT]||0:0;$('cmbInfo').textContent=cs.cmbT>=0?'Against '+SP[cs.cmbT].name+' it now fights '+Math.round(90*(1-Math.exp(-cmbN/70)))+'% better.':'Pick a rival species to train against. Until then these points go to feeding.';
  const bar=$('spBar'),inf=$('spInfo');if(cs.specT<0){bar.style.width='0%';inf.textContent='Pick what it should become. Until then the points are shared with the rest of your clade.';return}
  const t=SP[cs.specT],cost=specCost(cs,cl),o=OWN[t.idx];bar.style.width=pct(cs.specProg/cost);
  if(o>0){inf.innerHTML='<span class="bad">'+G.clades[o].name+' got there first. Pick something else: most of the points carry over.</span>';return}
  const tf=targetFit(cl,c.sp,t),left=evoLeft(cl,cost,cs.specProg,t),per=evoPer(cl,c.sp,t),my=per>0?left/per*MYA_PS*PACE():Infinity;
  inf.innerHTML=Math.round(cs.specProg)+' of '+Math.round(cost)+' EP'+(isFinite(my)?', about '+(my<1?'under 1':Math.round(my))+' My to go':', no points going here')+'. '+
    (tf<.2?'<span class="bad">It could not live anywhere near your populations: it likes '+HABN[t.hab]+' at '+Math.round(t.T)+' C. Move some there first.</span>':'Near your populations the land <span class="'+fitCls(tf)+'">'+fitWord(tf)+' ('+pct(tf)+')</span>.')};
// ---- Tree of Life: a real tree, laid out by time ----
function treeLayout(){if(UI.tl)return UI.tl;const bins=[345,322,304,290,270,255,246,236,222,204,180,152,128,100,82,70,60,52,42,32,22,12,4,-1],binOf=e=>{let i=0;while(e<=bins[i])i++;return i};
  const col=SP.map(s=>binOf(s.e0));let ch=true;while(ch){ch=false;for(const s of SP)for(const a of s.anc)if(col[s.idx]<=col[a.idx]){col[s.idx]=col[a.idx]+1;ch=true}}
  const used=[...new Set(col)].sort((a,b)=>a-b),C=col.map(c=>used.indexOf(c)),nc=used.length,row=new Array(SP.length).fill(0),cols=[];for(let i=0;i<nc;i++)cols.push([]);SP.forEach(s=>cols[C[s.idx]].push(s));
  for(let c=0;c<nc;c++){const l=cols[c],want=s=>s.anc.length?s.anc.reduce((a,x)=>a+row[x.idx],0)/s.anc.length:s.idx*1.5;l.sort((a,b)=>want(a)-want(b));let y=-1e9;for(const s of l){y=Math.max(y+1,Math.round(want(s)-(l.length-1)*.25));row[s.idx]=y}}
  const mn=Math.min(...row),mx=Math.max(...row);for(let i=0;i<row.length;i++)row[i]-=mn;
  return UI.tl={col:C,row,nc,nr:mx-mn+1,mya:cols.map(l=>Math.round(l.reduce((a,s)=>a+s.e0,0)/l.length))}}
UI.treeRender=function(keep){const L=treeLayout(),NW=UI.phone&&!UI.land?104:INPUT.touch?134:124,NH=INPUT.touch?38:26,PX=NW+(UI.phone&&!UI.land?22:38),PY=NH+8,X0=8,Y0=8,cl=G.clades[0],al=aliveSpecies(cl);
  const mt=new Map();for(const k in al)for(const o of evoTargets(cl,SP[k])){const e=mt.get(o.t.idx);if(!e||o.cost<e.cost)mt.set(o.t.idx,o)}
  const pos=s=>[X0+L.col[s.idx]*PX,Y0+L.row[s.idx]*PY];let svg='',h='';
  for(const s of SP){const[x,y]=pos(s);for(const a of s.anc){const[ax,ay]=pos(a),own=OWN[a.idx]===0,st=own&&OWN[s.idx]===0?'#1a56c4':own&&mt.has(s.idx)&&!mt.get(s.idx).via?'#1a9a1a':'#a8a8a8';
      svg+='<path d="M'+(ax+NW)+' '+(ay+NH/2)+' C'+(ax+NW+19)+' '+(ay+NH/2)+' '+(x-19)+' '+(y+NH/2)+' '+x+' '+(y+NH/2)+'" fill="none" stroke="'+st+'" stroke-width="'+(st==='#a8a8a8'?1:3)+'"/>'}}
  for(const s of SP){const[x,y]=pos(s),o=OWN[s.idx],cls=o===0?'mine':o>0?'taken':mt.has(s.idx)?'cand':!speciesOk(s,G.mya)?'future':'';
    h+='<button class="nd '+cls+(s.sap?' sap':'')+(UI.treeSel===s.idx?' sel':'')+'" data-t="'+s.idx+'" style="left:'+x+'px;top:'+y+'px;width:'+NW+'px;height:'+NH+'px">'+(o>0?'<i style="background:'+rgbs(G.clades[o].col)+'"></i>':'')+s.name+'</button>'}
  const W=X0*2+L.nc*PX,Hh=Y0+L.nr*PY+8,box=$('treeBox'),sc=$('treeScroll'),sl=sc.scrollLeft,st=sc.scrollTop;box.style.width=W+'px';box.style.height=Hh+'px';box.innerHTML='<svg width="'+W+'" height="'+Hh+'">'+svg+'</svg>'+h;
  box.querySelectorAll('.nd').forEach(e=>e.onclick=()=>{UI.treeSel=+e.dataset.t;sfx('tap');UI.treeRender(true)});
  if(keep){sc.scrollLeft=sl;sc.scrollTop=st}else{let f=null;if(UI.treeSel!=null)f=SP[UI.treeSel];else for(const k in al)if(!f||L.col[k]>L.col[f.idx])f=SP[k];if(f){const[x,y]=pos(f);sc.scrollLeft=Math.max(0,x-sc.clientWidth*.3);sc.scrollTop=Math.max(0,y-sc.clientHeight*.45)}}
  UI.treeInfo()};
UI.treeInfo=function(){const el=$('treeInfo'),cl=G.clades[0];
  if(UI.treeSel==null){el.innerHTML="<b>Pick a species.</b> Blue is yours. Green can be evolved into from a species you own. A leap past a rival's species, or past one whose time is over, costs every step on the way.";return}
  const s=SP[UI.treeSel],o=OWN[s.idx];let h='<b>'+s.name+'</b>: '+DIETN[s.diet].toLowerCase()+' of '+HABN[s.hab]+', likes '+fmtTemp(s)+', '+eraSpan(s)+'. Size '+s.size+', speed '+s.spd+', attack '+s.atk+', defence '+s.def+'. ';
  h+=s.sap?'<b>Sapient: evolving it wins the game.</b> ':s.dist<99?s.dist+(s.dist>1?' steps':' step')+' from a sapient species. ':'A dead end: nothing sapient descends from it. ';
  h+='Comes from: '+(s.anc.map(a=>a.name).join(', ')||'nothing, it is a starting species')+'. ';
  if(o===0)h+='<b>Yours.</b>';else if(o>0)h+='<b>Held by '+G.clades[o].name+'.</b> You can leap past it from a species of yours, or wait for it to die out.';
  else if(!speciesOk(s,G.mya))h+='Not possible before '+Math.round(s.e0+(s.sap?0:SLACK))+' Mya.';
  else{const opts=[];for(const k in aliveSpecies(cl))for(const e of evoTargets(cl,SP[k]))if(e.t.idx===s.idx)opts.push(Object.assign({from:+k},e));opts.sort((a,b)=>a.cost-b.cost);
    if(!opts.length)h+='None of your species leads to it yet.';
    else{if(speciesLate(s,G.mya))h+='Its era is over, so it would feed poorly and fade. ';h+='<div class="row">'+opts.slice(0,3).map(e=>'<button data-aim="'+e.from+','+s.idx+'"'+(csOf(cl,e.from).specT===s.idx?' class="on"':'')+'>Evolve '+SP[e.from].name+' into it: '+Math.round(e.cost*COSTK)+' EP'+(e.via?' (a leap)':'')+'</button>').join('')+'</div>'}}
  el.innerHTML=h;el.querySelectorAll('[data-aim]').forEach(b=>b.onclick=()=>{const[p,t]=b.dataset.aim.split(',').map(Number);if(setTarget(cl,p,t)){narrate('Your '+SP[p].name+' will try to become '+SP[t].name+'.','');UI.spKey='';sfx('cmd');UI.treeRender(true)}})};
// ---- Clades, Game and Result windows ----
UI.clRender=function(){let t='<table class="t"><tr><th></th><th>Clade</th><th>Pop.</th><th>Species</th><th title="Steps to the nearest sapient species">To go</th><th>Score</th></tr>';
  for(const c of sortedClades()){const ri=raceInfo(c);t+='<tr class="'+(c.id===0?'me':'')+(c.alive===false?' dead':'')+'"><td><i class="dot" style="background:'+rgbs(c.col)+'"></i></td><td>'+c.name+(c.sapient?' (sapient)':'')+'</td><td>'+c.cnt+'</td><td>'+Object.keys(aliveSpecies(c)).length+'</td><td>'+(ri.d>=99?'-':ri.d+(ri.p>0?' ('+pct(ri.p)+')':''))+'</td><td>'+c.score.tot+'</td></tr>'}
  $('clBody').innerHTML=t+'</table><p class="dim">Score is milestones, living mass and number of species. To go counts the steps to a sapient species: the first one ends the game.</p>'};
const HELP='<fieldset><legend>How it works</legend><p>Every creature on the map is one herd. Its Population bar fills while it is fed, and when it is full it splits in two. The more herds you have, the slower they grow.</p><p>Herds earn evolution points. When a species is ready you choose what it becomes, and the points carry it there. If a rival takes that species first, most of your points carry over to your next choice.</p><p>Every species has an era. When it ends, its herds turn into a living descendant if you have one that suits the land. Without one, the species fades away.</p><p>Signs on the map are feeding spots: tap one and your nearest herd walks over for a meal and evolution points. Goals, new land and won fights pay points too.</p><p>Before a disaster you get a warning. Herds on land that suits them lose half as many, and an asteroid shows where it will land. The survivors grow faster for a while.</p><p>The first clade to evolve a sapient species wins. A rival that gets close can be raided. If nobody makes it by the present day, the score decides.</p><p>The Species window has the finer controls: how points are shared between feeding, fighting and evolving, and evolving a second branch at the same time.</p></fieldset>';
UI.gameRender=function(){$('gBody').innerHTML='<p class="quote">The fossil record will wait. It has had practice.</p><div class="row"><button class="def" id="pRes">Resume</button><button id="pQual">Quality: '+Q.name+'</button><button id="pSound">Sound: '+(AU.on?'on':'off')+'</button><button id="pScroll">Touch scrolling: '+(UI.scroll==='joy'?'joystick':'drag the map')+'</button><button id="pAsk">Evolution: '+(UI.ask?'ask me':'choose for me')+'</button><button id="pScn">New species scenes: '+(UI.scenes?'on':'off')+'</button><button id="pNew">Quit to the menu</button></div>'+HELP;
  $('pRes').onclick=()=>UI.close('game');$('pQual').onclick=()=>{nextQuality();UI.gameRender()};$('pSound').onclick=()=>{auSet(!AU.on);UI.gameRender()};
  $('pScroll').onclick=()=>{UI.scroll=UI.scroll==='joy'?'drag':'joy';try{localStorage.setItem('lineage.scroll',UI.scroll)}catch(e){}sfx('tap');UI.gameRender()};$('pAsk').onclick=()=>{UI.ask=!UI.ask;PLAY.autoFork=!UI.ask;try{localStorage.setItem('lineage.ask',UI.ask?'1':'0')}catch(e){}sfx('tap');UI.gameRender()};$('pScn').onclick=()=>{UI.scenes=!UI.scenes;try{localStorage.setItem('lineage.scenes',UI.scenes?'1':'0')}catch(e){}sfx('tap');UI.gameRender()};$('pNew').onclick=()=>UI.menu()};
UI.endRender=function(){const o=G.over;if(!o)return;const w=o.winner>=0?G.clades[o.winner]:null,you=w&&w.id===0;let title,quote;
  if(o.winner===-1){title='Your clade is extinct';quote='Evolution thanks you for your participation.'}else if(o.bySurvival){title='You outlasted every rival';quote='No rival clade remains. The future belongs to your lineage.'}else if(o.byScore){title=you?'You win on points':w.name+' wins on points';quote='Nobody became sapient before the present, so the points decide it.'}
  else if(you){title='Your lineage is sapient';quote=o.sp.name+' looks around, and asks who owns the land.'}else{title=w.name+' wins the race';quote=o.sp.name+' got there first. Your clade can still be proud of its best work.'}
  score(true);let t='<table class="t"><tr><th></th><th>Clade</th><th>Milestones</th><th>Mass</th><th>Species</th><th>Total</th></tr>';
  for(const c of sortedClades())t+='<tr class="'+(c.id===0?'me':'')+'"><td><i class="dot" style="background:'+rgbs(c.col)+'"></i></td><td>'+c.name+(c.sapient?' (sapient)':'')+'</td><td>'+c.score.ms+'</td><td>'+c.score.bio+'</td><td>'+c.score.div+'</td><td><b>'+c.score.tot+'</b></td></tr>';
  const me=G.clades[0];$('eBody').innerHTML='<h2>'+title+'</h2><p class="quote">'+quote+'</p><div class="stats"><div class="sunk"><b>'+myaTxt(o.mya)+'</b>Mya at the end</div><div class="sunk"><b>'+Object.keys(aliveSpecies(me)).length+'</b>of your species alive</div><div class="sunk"><b>'+me.score.tot+'</b>your score</div></div>'+t+'</table><div class="row"><button class="def" id="eNew">New game</button><button id="eLook">Look at the world</button></div>';
  $('eNew').onclick=()=>UI.menu();$('eLook').onclick=()=>UI.close('end')};
// ---- World Map ----
UI.mapDraw=function(){const cvs=$('mapC'),x=cvs.getContext('2d'),S=cvs.width/N,img=UI.mapImg||(UI.mapImg=x.createImageData(cvs.width,cvs.height)),d=img.data,sel=G.sel&&!G.sel.dead?SP[G.sel.sp]:null,suit=UI.mapMode===1&&sel;
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){const k=j*N+i,b=CB[k];let r,g,bl;
    if(suit&&sel.surv[b]>.1){const f=tileFit(sel,k);r=40+200*(1-f);g=50+190*f;bl=40}else if(b<=1){r=b?78:30;g=b?140:74;bl=b?170:124;if(suit){r*=.6;g*=.6;bl*=.6}}else{r=CCOL[k*3]*300;g=CCOL[k*3+1]*300;bl=CCOL[k*3+2]*300;if(suit){r=g=bl=70}}
    for(let yy=0;yy<S;yy++)for(let xx=0;xx<S;xx++){const o=((j*S+yy)*cvs.width+i*S+xx)*4;d[o]=r;d[o+1]=g;d[o+2]=bl;d[o+3]=255}}
  x.putImageData(img,0,0);for(const c of G.cr){if(c.dead)continue;x.fillStyle=rgbs(G.clades[c.cl].col);x.fillRect(c.i*S,c.j*S,S,S)}
  for(const p of PLAY.spots){x.fillStyle='#fff';x.fillRect(p.i*S-2,p.j*S-2,S+4,S+4);x.fillStyle='#e0a000';x.fillRect(p.i*S-1,p.j*S-1,S+2,S+2)}if(PLAY.rock){x.strokeStyle='#ff3010';x.lineWidth=2;x.beginPath();x.arc((PLAY.rock.i+.5)*S,(PLAY.rock.j+.5)*S,ROCKR*S,0,TAU);x.stroke()}
  if(G.sel&&!G.sel.dead){x.strokeStyle='#fff';x.lineWidth=1;x.strokeRect(G.sel.i*S-1.5,G.sel.j*S-1.5,S+3,S+3)}
  const cx=CAM.tx/CS*S,cz=CAM.tz/CS*S,r=clamp(CAM.dist/CS*S*.42,8,88);x.strokeStyle='#ff0';x.lineWidth=2;x.strokeRect(cx-r+1,cz-r*.7+1,r*2,r*1.4)};
(function(){const m=$('mapC');let down=false;const go=e=>{const r=m.getBoundingClientRect();manualCamera(clamp((e.clientX-r.left)/r.width,0,1)*WS,clamp((e.clientY-r.top)/r.height,0,1)*WS)};
  m.addEventListener('pointerdown',e=>{down=true;try{m.setPointerCapture(e.pointerId)}catch(_){}go(e)});m.addEventListener('pointermove',e=>{if(down)go(e)});m.addEventListener('pointerup',()=>{down=false});m.addEventListener('pointercancel',()=>{down=false});
  $('mapMode').onclick=()=>{UI.mapMode=1-UI.mapMode;$('mapMode').textContent=UI.mapMode?'Where it can live':'Terrain';sfx('tap');UI.mapDraw()}})();
// ---- per-frame: the bar, the windows and the bars drawn over the creatures ----
function crPos(c){const x=c.rx==null?c.x:c.rx,z=c.rz==null?c.z:c.rz;return[x,Math.max(H(x,z),SEAL),z]}
function pickCreature(sx,sy){let best=null,bd=1e9;const f=VIEW.h/2/Math.tan(CAM.fov*PI/360);
  for(const c of G.cr){if(c.dead)continue;const[x,y,z]=crPos(c),p=project(x,y+(c.th||2)*.45,z);if(!p)continue;const r=Math.max(INPUT.touch?26:14,CS*.55/p[2]*f),d=Math.hypot(p[0]-sx,p[1]-sy)/r;if(d<1&&d<bd){bd=d;best=c}}return best}
UI.frame=function(dt){octx.clearRect(0,0,VIEW.w,VIEW.h);UI.playFrame(dt||.016);portraitTick();$('flash').style.opacity=G.flash>0?Math.min(.85,G.flash):0;if(G.state==='menu')return;const now=performance.now();if(G.cine)return;UI.spotTick();
  if(now-UI.lastHud>160){UI.lastHud=now;UI.tick++;const m=G.mya,me=G.clades[0];$('era').textContent=eraAt(m);$('mya').textContent=myaTxt(m)+' million years ago';$('prog').firstChild.style.width=Math.round((1-m/G.mya0)*100)+'%';
    document.querySelectorAll('#spd button').forEach(b=>b.classList.toggle('on',+b.dataset.s===(UI.modal()?0:G.speed)));
    let ep=0;for(const k in me.sp)ep+=me.sp[k].rateS||0;const sc=sortedClades();
    $('cladeF').textContent=me.cnt+(me.cnt===1?' population, ':' populations, ')+Object.keys(aliveSpecies(me)).length+' species, '+(ep/MYA_PS/PACE()).toFixed(1)+' EP/My, rank '+(sc.indexOf(me)+1)+'/'+sc.length;
    if(G.sel&&G.sel.dead)UI.select(null);UI.cmdUpdate();UI.spRender();UI.spTick();UI.panTick();
    if(now-(UI.lastSlow||0)>450){UI.lastSlow=now;if(UI.phone?UI.tab==='clades':UI.open.clades)UI.clRender();UI.alertTick()}
    if(now-(UI.lastMap||0)>(CAM.mx!=null?80:450)){UI.lastMap=now;UI.mapDraw()}
    if(!UI.phone){const t=UI.tile,hc=UI.hover;$('tile').textContent=t?UI.tileText(t)+(hc&&!hc.dead?'  |  '+G.clades[hc.cl].name+': '+SP[hc.sp].name:''):'';
      const s=G.sel;$('hint').textContent=UI.order==='attack'?'Click the rival creature to attack':UI.order==='move'?'Click where it should go':s&&s.cl===0?'Click the ground to send it there. Click it again to let go':'Click a creature. Drag to scroll, right-drag to turn, wheel to zoom'}
    if(G.over&&!UI.endShown){UI.endShown=true;UI.show('end');sfx(G.over.winner===0?'win':'extinct')}}
  const k=INPUT.touch?1.15:1,lab=[];octx.textAlign='center';octx.lineJoin='round';
  if(CAM.dist<190)for(const c of G.cr){if(c.dead)continue;const mine=c.cl===0,sel=G.sel===c,hov=UI.hover===c;if(!mine&&!sel&&!hov&&CAM.dist>120)continue;const[x,y,z]=crPos(c),p=project(x,y+(c.th||2.5)+.5,z);if(!p||p[0]<-40||p[0]>VIEW.w+40||p[1]<-20||p[1]>VIEW.h+40)continue;
    const w=(sel?54:mine?32:24)*k,hh=Math.round((sel?6:4)*k),bx=Math.round(p[0]-w/2),by=Math.round(p[1]-hh*2);octx.fillStyle='#000';octx.fillRect(bx-1,by-1,w+2,(mine||sel||hov?hh*2+1:hh)+2);
    octx.fillStyle='#555';octx.fillRect(bx,by,w,hh);octx.fillStyle=c.pop>.25?rgbs(G.clades[c.cl].col):'#e03020';octx.fillRect(bx,by,w*clamp(c.pop,0,1),hh);
    if(mine||sel||hov){octx.fillStyle='#555';octx.fillRect(bx,by+hh+1,w,hh);octx.fillStyle='#e8a020';octx.fillRect(bx,by+hh+1,w*clamp(c.feed,0,1),hh)}
    if(sel||hov)lab.push([SP[c.sp].name,p[0],by-5,mine])}
  octx.font='700 '+Math.round(13*k)+'px Tahoma,Verdana,sans-serif';octx.lineWidth=3;octx.strokeStyle='#000';for(const[t,x,y,mine]of lab){octx.fillStyle=mine?'#fff':'#ffe9a8';octx.strokeText(t,x,y);octx.fillText(t,x,y)}
  UI.floatDraw();const s=G.sel;if(s&&!s.dead&&s.cl===0&&(s.cmd==='move'||s.cmd==='attack')){const[x,y,z]=crPos(s),a=project(x,y+.5,z),tx=(s.ti+.5)*CS,tz=(s.tj+.5)*CS,b=project(tx,Math.max(H(tx,tz),SEAL)+.4,tz);
    if(a&&b){octx.setLineDash([7,6]);octx.lineWidth=2.5;octx.strokeStyle=s.cmd==='attack'?'#ff5040':'#ffe040';octx.beginPath();octx.moveTo(a[0],a[1]);octx.lineTo(b[0],b[1]);octx.stroke();octx.setLineDash([])}}};
// a tap on the map: select a creature, or give the selected one an order
UI.tap=function(sx,sy){if(G.cine){UI.cineEnd();return}if(G.state!=='play'||UI.modal())return;const cr=pickCreature(sx,sy),p=pickTile(sx,sy);if(p)UI.tile=p;const sel=G.sel,own=sel&&!sel.dead&&sel.cl===0;
  if(own&&UI.order==='attack'){if(cr&&cr.cl!==0){UI.give(o=>{o.cmd='attack';o.tgt=cr.id});UI.order=null}else sfx('bad');UI.cmdUpdate();return}
  if(own&&UI.order==='move'){if(p){UI.give(o=>cmdMove(o,p.i,p.j));UI.order=null;UI.cmdUpdate()}return}
  if(cr){UI.select(cr===sel?null:cr);return}
  if(own&&p){UI.give(o=>cmdMove(o,p.i,p.j));UI.cmdUpdate();return}
  if(sel)UI.select(null);else sfx('tap');UI.cmdUpdate()};

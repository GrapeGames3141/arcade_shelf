// ===== input: mouse, keyboard and touch. Touch drags the map by default; a floating left-thumb joystick is an option in the Game window =====
const INPUT={touch:('ontouchstart' in window)||navigator.maxTouchPoints>0,keys:{},joy:{id:-1,ox:0,oy:0,dx:0,dy:0}};
const PTR=new Map();let pinch=null;
const joyEl=document.getElementById('joy');
function joyReset(){INPUT.joy.id=-1;INPUT.joy.dx=INPUT.joy.dy=0;joyEl.style.display='none'}joyReset();
function resetPointers(){PTR.clear();pinch=null;joyReset()}
function vxy(e){const r=cv.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top]}
cv.addEventListener('contextmenu',e=>e.preventDefault());
function groundVecs(){const s=Math.sin(CAM.yaw),c=Math.cos(CAM.yaw);return{fx:-s,fz:-c,rx:c,rz:-s}}
// Drag toward a nearby camera target: one pixel moves about 63% of its ground size.
function dragPan(dx,dy){const g=groundVecs(),wpp=2*CAM.dist*Math.tan(CAM.fov*PI/360)/VIEW.h,fy=dy/Math.max(.4,Math.sin(CAM.pitch));
  // Right/down follow the world map's X/Z directions at yaw 0, at a gentler rate.
  manualPan((g.rx*dx-g.fx*fy)*wpp*.63,(g.rz*dx-g.fz*fy)*wpp*.63)}
cv.addEventListener('pointerdown',e=>{if(G.cine){UI.cineEnd();return}if(G.state!=='play'||UI.modal())return;try{cv.setPointerCapture(e.pointerId)}catch(_){}
  const[x,y]=vxy(e),p={x,y,t:performance.now(),moved:0,type:e.pointerType,role:'pan'};
  if(e.pointerType==='touch'){if(UI.scroll==='joy'){if(x<VIEW.w*.42&&INPUT.joy.id<0){p.role='joy';INPUT.joy.id=e.pointerId;INPUT.joy.ox=x;INPUT.joy.oy=y;INPUT.joy.dx=INPUT.joy.dy=0;joyEl.style.left=x+'px';joyEl.style.top=y+'px';joyEl.style.display='block';joyEl.firstChild.style.transform='translate(0,0)'}else p.role='orbit'}}
  else if(e.button===2||e.shiftKey)p.role='orbit';
  PTR.set(e.pointerId,p);
  if(PTR.size===2){const a=[...PTR.values()];for(const q of a)if(q.role==='joy')joyReset();a.forEach(q=>q.role='pinch');clearManualCamera();G.focus=null;pinch={d:Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y),ang:Math.atan2(a[1].y-a[0].y,a[1].x-a[0].x),cy:(a[0].y+a[1].y)/2}}});
cv.addEventListener('pointermove',e=>{const p=PTR.get(e.pointerId),[x,y]=vxy(e);
  if(!p){if(e.pointerType==='mouse'&&G.state==='play'&&!UI.modal()){UI.tile=pickTile(x,y);UI.hover=pickCreature(x,y);cv.style.cursor=UI.hover?'pointer':'default'}return}
  const dx=x-p.x,dy=y-p.y;p.moved+=Math.abs(dx)+Math.abs(dy);p.x=x;p.y=y;
  if(p.role==='joy'){const J=INPUT.joy;let ax=x-J.ox,ay=y-J.oy;const l=Math.hypot(ax,ay),m=56;if(l>m){ax*=m/l;ay*=m/l}J.dx=ax/m;J.dy=ay/m;joyEl.firstChild.style.transform='translate('+ax+'px,'+ay+'px)'}
  else if(p.role==='pan'){if(p.moved>6)dragPan(dx,dy)}
  else if(p.role==='orbit'){clearManualCamera();G.focus=null;CAM.yaw-=dx*.006;CAM.pitch+=dy*.005}
  else if(p.role==='pinch'&&PTR.size>=2){const a=[...PTR.values()],d=Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y),ang=Math.atan2(a[1].y-a[0].y,a[1].x-a[0].x),cy=(a[0].y+a[1].y)/2;
    if(pinch){zoomBy(pinch.d/Math.max(d,10));let da=ang-pinch.ang;da=Math.atan2(Math.sin(da),Math.cos(da));CAM.yaw-=da;CAM.pitch+=(cy-pinch.cy)*.004}pinch={d,ang,cy}}});
// zooming in also brings the camera down toward the animals, zooming out lifts it toward a map view
function zoomBy(k){const a=Math.log(clamp(CAM.dist,14,340)),n=clamp(CAM.dist*k,14,340),b=Math.log(n);CAM.dist=n;CAM.pitch=clamp(CAM.pitch+(b-a)*.3,.24,1.4)}
function endPtr(e){const p=PTR.get(e.pointerId);if(!p)return;PTR.delete(e.pointerId);if(e.pointerId===INPUT.joy.id)joyReset();if(PTR.size<2)pinch=null;
  if(e.type==='pointerup'&&p.moved<12&&performance.now()-p.t<450&&p.role!=='pinch'){const[x,y]=vxy(e);UI.tap(x,y)}}
cv.addEventListener('pointerup',endPtr);cv.addEventListener('pointercancel',endPtr);cv.addEventListener('lostpointercapture',e=>{if(PTR.has(e.pointerId)){PTR.delete(e.pointerId);if(e.pointerId===INPUT.joy.id)joyReset();if(PTR.size<2)pinch=null}});
cv.addEventListener('pointerleave',()=>{UI.hover=null});
// touch input heals itself if the browser drops a pointer event
addEventListener('touchend',e=>{if(e.touches.length===0)resetPointers()},{passive:true});addEventListener('touchcancel',()=>resetPointers(),{passive:true});
addEventListener('blur',()=>{resetPointers();INPUT.keys={}});document.addEventListener('visibilitychange',()=>{resetPointers();INPUT.keys={}});
cv.addEventListener('wheel',e=>{e.preventDefault();if(UI.modal())return;zoomBy(Math.exp(e.deltaY*.0012))},{passive:false});
const SPDKEY={'1':1,'2':2,'3':4,'4':8};
addEventListener('keydown',e=>{if(e.target&&(e.target.tagName==='SELECT'||e.target.tagName==='INPUT'))return;const k=e.key.toLowerCase();INPUT.keys[k]=true;
  if(G.state!=='play')return;
  if(k===' '){e.preventDefault();G.speed=G.speed===0?1:0}else if(SPDKEY[k]){G.speed=SPDKEY[k]}
  else if(k==='escape'){if(UI.modal()){for(const o of BIG)if(o!=='end'||G.over)UI.open[o]=false;UI.syncWins()}else if(UI.order){UI.order=null;UI.cmdUpdate()}else if(G.sel)UI.select(null);else UI.show('game')}
  else if(k==='t')UI.toggle('tree');else if(k==='l')UI.toggle('notes');else if(k==='m')UI.toggle('game');else if(k==='f'&&G.sel)G.focus={x:G.sel.x,z:G.sel.z};
  else if(k==='tab'){e.preventDefault();UI.cycle(e.shiftKey?-1:1)}
  else if(k==='enter'&&G.sel)UI.show('species')});
addEventListener('keyup',e=>{INPUT.keys[e.key.toLowerCase()]=false});
function inputPan(dt){const K=INPUT.keys,g=groundVecs(),sp=CAM.dist*.9;let ax=0,az=0;
  if(K.w||K.arrowup){ax+=g.fx;az+=g.fz}if(K.s||K.arrowdown){ax-=g.fx;az-=g.fz}if(K.d||K.arrowright){ax+=g.rx;az+=g.rz}if(K.a||K.arrowleft){ax-=g.rx;az-=g.rz}
  const J=INPUT.joy;if(J.id>=0){ax+=g.rx*J.dx-g.fx*J.dy;az+=g.rz*J.dx-g.fz*J.dy}
  if(ax||az){clearManualCamera();G.focus=null;CAM.tx=clamp(CAM.tx+ax*sp*dt,0,WS);CAM.tz=clamp(CAM.tz+az*sp*dt,0,WS)}
  if(K.q)CAM.yaw+=dt*1.2;if(K.e)CAM.yaw-=dt*1.2;if(K['+']||K['='])CAM.dist*=Math.exp(-dt*1.2);if(K['-'])CAM.dist*=Math.exp(dt*1.2);if(K.r)CAM.pitch+=dt*.8;if(K.v)CAM.pitch-=dt*.8}

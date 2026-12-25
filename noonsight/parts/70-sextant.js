/* === The sextant: two pictures in one eyepiece. The direct one shows the horizon, the mirrored one brings the sun or star down to it.
   The drawn geometry is exact: when the image sits on the drawn horizon, the arc reads what the almanac expects. === */
const Sextant=(()=>{
const C=NSCore,{R,clamp,lerp,smooth}=C;let cv,cx,o=null,W=0,H=0,g={},ptr=null,held={};
const $=id=>document.getElementById(id);
function attach(canvas){cv=canvas;cx=cv.getContext('2d');cv.addEventListener('pointerdown',down);cv.addEventListener('pointermove',move);for(const e of['pointerup','pointercancel','lostpointercapture'])cv.addEventListener(e,up);window.addEventListener('blur',()=>{ptr=null;held={}});
  cv.addEventListener('wheel',e=>{if(!o)return;e.preventDefault();turn(e.deltaY*(e.shiftKey?.0012:.00022)*(o.close?.5:1))},{passive:false});
  window.addEventListener('keydown',e=>{if(!o||o.done)return;const k=e.key;if(k==='Enter'||k===' '){e.preventDefault();mark()}else if(/^Arrow|^[wasdWASD]$/.test(k)){e.preventDefault();held[k.toLowerCase()]=e.shiftKey?2:1}});window.addEventListener('keyup',e=>{delete held[e.key.toLowerCase()]})}
const turn=d=>{const a=Math.floor(o.S*60);o.S=clamp(o.S+d,0,120);if(Math.floor(o.S*60)!==a)Sound.ratchet();o.touched=true};
function layout(){const w=cv.clientWidth,h=cv.clientHeight,dpr=Math.min(window.devicePixelRatio||1,2);if(cv.width!==Math.round(w*dpr)||cv.height!==Math.round(h*dpr)){cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr)}W=w;H=h;cx.setTransform(dpr,0,0,dpr,0,0);const wide=w>h*1.15;
  if(wide){$('sxh').style.display=h<480?'none':'';const D=Math.min(h*.90,w*.56),pw=Math.min(400,w-D-w*.09-20),px=w-pw-Math.max(16,w*.03);g={wide,D,x:(px)/2,y:h/2,px,pw,arc:[px,Math.max(h*.16,52),pw,Math.min(118,h*.27)],drum:[px,0,pw,Math.min(64,h*.16)]};g.x=Math.max(D/2+14,px/2);g.drum[1]=g.arc[1]+g.arc[3]+Math.min(20,h*.04)}
  else{const sm=h<690,ah=sm?72:clamp(h*.125,84,120),bot=ah+12+54+12+(sm?0:52)+112+16,D=Math.min(w*.95,h-bot-62);$('sxh').style.display=sm?'none':'';const y0=54+D/2;g={wide,D,x:w/2,y:y0,px:14,pw:w-28};const top=y0+D/2+10;g.arc=[14,top,w-28,ah];g.drum=[14,g.arc[1]+g.arc[3]+12,w-28,54]}
  document.documentElement.style.setProperty('--sx-top',(g.drum[1]+g.drum[3]+10)+'px');document.documentElement.style.setProperty('--sx-x',g.px+'px');document.documentElement.style.setProperty('--sx-w',g.pw+'px')}
/* where the body really is, and what the arc should read */
const truth=()=>C.sextantAngle(o.v.pos.lat,o.v.pos.lon,o.body,C.jdV(o.v));
function open(v,body,opt){const t0=C.sextantAngle(v.pos.lat,v.pos.lon,body,C.jdV(v)),lvl=v.lvl,r=Math.random,pe=lvl.preset*(.45+.55*r()),F=v.gear.scope?5:8;o=Object.assign({v,body,t:0,close:false,shade:0,S:Math.max(0,t0.read-F*1.15),goal:t0.read-pe,az:(r()-.5)*2*lvl.preset*.75,seed:r()*90,bring:0,touched:false,done:false,say:'',pace:body==='Sun'?.0115:.0009,last:t0.alt},opt||{});layout();return o}
const FOV=()=>(o.v.gear.scope?(o.close?2.7:5):(o.close?4.4:8));
/* the hand's sway: a slow rocking about the line of sight, plus a little wander */
function sway(){const k=o.v.lvl.sway*clamp(.55+(o.v.w?o.v.w.spd:12)/28,.6,1.5),t=o.t+o.seed;return{roll:k*(1.45*Math.sin(t*1.55)+.5*Math.sin(t*.73+1)),el:k*(.055*Math.sin(t*1.1)+.035*Math.sin(t*2.3+2)),az:k*(.12*Math.sin(t*.6)+.06*Math.sin(t*1.7+1))}}
function update(dt){if(!o)return;o.t+=dt;layout();if(!o.done){if(o.bring<1){o.bring=Math.min(1,o.bring+dt/1.9);const e=smooth(o.bring);if(!o.touched)o.S=lerp(Math.max(0,o.goal-FOV()*1.15),o.goal,e)}
    const f=(held.shift?1:0),n=k=>held[k]||0;const u=(n('arrowdown')||n('s'))-(n('arrowup')||n('w')),l=(n('arrowright')||n('d'))-(n('arrowleft')||n('a'));if(u)turn(u*dt*(Math.abs(u)>1?1.2:.12));if(l)o.az+=l*dt*.9;
    o.tick&&o.tick(dt)}}
function view(){const F=FOV(),s=sway(),tr=truth(),D=g.D,fovy=2*Math.atan(Math.tan(F/2*R)*H/D),b=Scene.basis((tr.az+o.az+s.az)*R,(-C.DIP+s.el+F*.05)*R,s.roll*R),cS=Math.cos(o.S*R),sS=Math.sin(o.S*R),f=V3.add(V3.mul(b.f,cS),V3.mul(b.u,sS)),u=V3.sub(V3.mul(b.u,cS),V3.mul(b.f,sS));
  const pad=D*.5+4;return{mode:'scope',yaw:(tr.az+o.az+s.az)*R,pitch:(-C.DIP+s.el+F*.05)*R,roll:s.roll*R,fov:fovy,ox:g.x/W*2-1,oy:1-g.y/H*2,rect:[(g.x-pad)/W,1-(g.y+pad)/H,pad*2/W,pad*2/H],body:o.body,bodyDir:Scene.dirOf(tr.app,tr.az),index:{r:b.r,u,b:V3.mul(f,-1)},shade:o.shade,exp:o.body==='Sun'?.60:.9}}
/* ---- touch: drag the picture to move the mirrored body, the arc for big moves, the drum for fine ones ---- */
const inside=(b,x,y,p)=>x>b[0]-(p||0)&&x<b[0]+b[2]+(p||0)&&y>b[1]-(p||0)&&y<b[1]+b[3]+(p||0);
function down(e){if(!o||o.done)return;const x=e.offsetX,y=e.offsetY;let m=null;if(Math.hypot(x-g.x,y-g.y)<g.D/2+12)m='view';else if(inside(g.drum,x,y,7))m='drum';else if(inside(g.arc,x,y,4))m='arc';if(!m)return;try{cv.setPointerCapture(e.pointerId)}catch(_){}ptr={id:e.pointerId,m,x,y}}
function move(e){if(!o||!ptr||ptr.id!==e.pointerId)return;const dx=e.offsetX-ptr.x,dy=e.offsetY-ptr.y;ptr.x=e.offsetX;ptr.y=e.offsetY;if(ptr.m==='view'){const k=FOV()/g.D;turn(dy*k);o.az-=dx*k}else if(ptr.m==='drum')turn(dx*.11/60*(o.close?.6:1));else turn(-dx*.045)}
function up(e){if(ptr&&ptr.id===e.pointerId)ptr=null}
function mark(){if(!o||o.done||o.bring<.6)return;o.done=true;Sound.mark();const S=o.S;o.onMark&&o.onMark(S)}
/* ---- brass and glass ---- */
function brass(x0,y0,x1,y1){const q=cx.createLinearGradient(x0,y0,x1,y1);[[0,'#5d431c'],[.18,'#c79a4b'],[.36,'#f3d999'],[.52,'#b98a3c'],[.78,'#7c5a26'],[1,'#3d2b10']].forEach(s=>q.addColorStop(s[0],s[1]));return q}
function rr(x,y,w,h,r){cx.beginPath();cx.moveTo(x+r,y);cx.arcTo(x+w,y,x+w,y+h,r);cx.arcTo(x+w,y+h,x,y+h,r);cx.arcTo(x,y+h,x,y,r);cx.arcTo(x,y,x+w,y,r);cx.closePath()}
function paint(){if(!o)return;cx.clearRect(0,0,W,H);const{x,y,D}=g,r=D/2;
  /* dark inside the tube */
  cx.save();cx.beginPath();cx.rect(0,0,W,H);cx.moveTo(x+r,y);cx.arc(x,y,r,0,Math.PI*2);cx.closePath();cx.clip('evenodd');const bg=cx.createRadialGradient(x,y,r*.9,x,y,Math.max(W,H)*.9);bg.addColorStop(0,'#17120c');bg.addColorStop(.5,'#0c0a08');bg.addColorStop(1,'#050505');cx.fillStyle=bg;cx.fillRect(0,0,W,H);cx.restore();
  /* the mirrored half has a warmer cast, and the edge of the silvering shows */
  cx.save();cx.beginPath();cx.arc(x,y,r,0,7);cx.clip();const tn=['rgba(120,50,10,.10)','rgba(40,90,30,.10)','rgba(120,90,40,.06)'][o.body==='Sun'?o.shade:2];const q=cx.createLinearGradient(x-r*.04,0,x+r*.05,0);q.addColorStop(0,'rgba(0,0,0,0)');q.addColorStop(1,tn);cx.fillStyle=q;cx.fillRect(x-r,y-r,D,D);cx.strokeStyle='rgba(20,14,8,.30)';cx.lineWidth=1;cx.beginPath();cx.moveTo(x,y-r);cx.lineTo(x,y+r);cx.stroke();
  const vg=cx.createRadialGradient(x,y,r*.72,x,y,r);vg.addColorStop(0,'rgba(0,0,0,0)');vg.addColorStop(.8,'rgba(6,4,2,.42)');vg.addColorStop(1,'rgba(4,3,2,.95)');cx.fillStyle=vg;cx.fillRect(x-r,y-r,D,D);cx.restore();
  /* eyepiece rings */
  for(const[a,w]of[[r+3,7],[r+10,5]]){cx.beginPath();cx.arc(x,y,a,0,7);cx.lineWidth=w;cx.strokeStyle=brass(x-r,y-r,x+r,y+r);cx.stroke()}cx.beginPath();cx.arc(x,y,r+6.7,0,7);cx.lineWidth=1.2;cx.strokeStyle='rgba(20,12,4,.8)';cx.stroke();
  arc();drum()}
function arc(){const[X,Y,w,h]=g.arc,rad=w*1.5,ox=X+w/2,oy=Y+rad+h*.10,S=o.S,k=1/(rad*.045)*2.0;cx.save();rr(X,Y,w,h,8);cx.clip();cx.fillStyle='#0f0b07';cx.fillRect(X,Y,w,h);
  /* the limb, swept past a fixed index */
  cx.beginPath();cx.arc(ox,oy,rad,-Math.PI/2-.6,-Math.PI/2+.6);cx.lineWidth=h*1.5;cx.strokeStyle=brass(X,Y,X+w*.9,Y+h*1.3);cx.stroke();cx.beginPath();cx.arc(ox,oy,rad-h*.12,-Math.PI/2-.6,-Math.PI/2+.6);cx.lineWidth=h*.52;cx.strokeStyle='#e7dfc8';cx.stroke();cx.strokeStyle='#2a2013';cx.lineWidth=1;for(const d of[h*.14,-h*.38]){cx.beginPath();cx.arc(ox,oy,rad+d,-Math.PI/2-.6,-Math.PI/2+.6);cx.stroke()}
  const px=22.2/rad;cx.textAlign='center';for(let i=Math.floor((S-10)*3);i<=(S+10)*3;i++){const d=i/3;if(d<-5||d>125)continue;const a=(d-S)*px;if(Math.abs(a)>.42)continue;cx.save();cx.translate(ox,oy);cx.rotate(a);const L=i%3===0?(i%15===0?h*.30:h*.21):h*.12;cx.beginPath();cx.moveTo(0,-rad-h*.14);cx.lineTo(0,-rad-h*.14+L);cx.strokeStyle='#241a0e';cx.lineWidth=i%3===0?1.5:.9;cx.stroke();if(i%15===0){cx.fillStyle='#241a0e';cx.font='700 '+Math.round(clamp(h*.20,14,21))+'px NSText,sans-serif';cx.fillText(Math.round(d),0,-rad+h*.34)}cx.restore()}
  /* index mark and reading glass */
  cx.beginPath();cx.moveTo(ox,Y+h*.30);cx.lineTo(ox-7,Y+3);cx.lineTo(ox+7,Y+3);cx.closePath();cx.fillStyle='#a8321f';cx.fill();cx.fillRect(ox-.8,Y+h*.12,1.6,h*.5);const sh=cx.createLinearGradient(X,0,X+w,0);sh.addColorStop(0,'rgba(0,0,0,.72)');sh.addColorStop(.25,'rgba(0,0,0,0)');sh.addColorStop(.75,'rgba(0,0,0,0)');sh.addColorStop(1,'rgba(0,0,0,.72)');cx.fillStyle=sh;cx.fillRect(X,Y,w,h);cx.restore();
  const s=C.fmtAng(o.S),fs=Math.round(clamp(h*.27,20,30));cx.font='700 '+fs+'px NSText,sans-serif';const tw=cx.measureText('88° 88.8′').width+26;rr(ox-tw/2,Y+h-fs*.92,tw,fs*1.32,6);cx.fillStyle='#120d08';cx.fill();cx.strokeStyle='#b98a3c';cx.lineWidth=1.5;cx.stroke();cx.fillStyle='#f4e6bf';cx.textAlign='center';cx.fillText(s,ox,Y+h+fs*.12)}
function drum(){const[X,Y,w,h0]=g.drum,y=Y+12,h=h0-10;cx.save();rr(X+w*.06,y,w*.88,h,h*.42);cx.clip();const q=cx.createLinearGradient(0,y,0,y+h);[[0,'#3d2b10'],[.2,'#b98a3c'],[.42,'#f3d999'],[.62,'#b0823a'],[1,'#2e200c']].forEach(s=>q.addColorStop(s[0],s[1]));cx.fillStyle=q;cx.fillRect(X,y,w,h);const c=X+w/2,rd=w*.46,ph=(o.S*60/.11/ (rd))%(Math.PI*2),n=74;for(let i=0;i<n;i++){let a=(i/n*Math.PI*2+ph)%(Math.PI*2);if(a>Math.PI)a-=Math.PI*2;if(Math.abs(a)>1.5)continue;const px=c+Math.sin(a)*rd,ca=Math.cos(a);cx.fillStyle='rgba(30,18,4,'+(.62*ca+.1)+')';cx.fillRect(px-1.4*ca,y,2.3*ca+.3,h);cx.fillStyle='rgba(255,238,190,'+.34*ca+')';cx.fillRect(px+1.2*ca,y,1.1*ca,h)}const e=cx.createLinearGradient(X,0,X+w,0);e.addColorStop(.05,'rgba(0,0,0,.85)');e.addColorStop(.3,'rgba(0,0,0,0)');e.addColorStop(.7,'rgba(0,0,0,0)');e.addColorStop(.95,'rgba(0,0,0,.85)');cx.fillStyle=e;cx.fillRect(X,y,w,h);cx.restore()}
return{attach,open,close(){o=null;ptr=null;held={};cx&&cx.clearRect(0,0,W,H)},update,view,paint,mark,turn(d){if(o&&!o.done)turn(d)},get o(){return o},FOV,truth,sway,layout,geom:()=>g}})();

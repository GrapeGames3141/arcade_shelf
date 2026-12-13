// ===== quality, camera, render loop, test API =====
const QS={LOW:{dpr:1,sh:1024,taps:1,trees:.5,parts:.5},MEDIUM:{dpr:1.5,sh:2048,taps:4,trees:.8,parts:.8},HIGH:{dpr:2,sh:2048,taps:4,trees:1,parts:1},MAX:{dpr:8,sh:4096,taps:9,trees:1.4,parts:1.4}};
const URLP=new URLSearchParams(location.search),TEST=URLP.has('test');
let Q=null;
function setQuality(n,noRebuild){if(!QS[n])n='HIGH';Q=Object.assign({name:n},QS[n]);try{localStorage.setItem('yetiroll.q',n)}catch(e){}
  setShadowSize(Math.min(Q.sh,gl.getParameter(gl.MAX_TEXTURE_SIZE)));resize();if(!noRebuild&&G.state==='menu'){setupLevel(G.lv);G.state='menu';G.pose='wave'}}
function resize(){const d=Math.min(devicePixelRatio||1,Q?Q.dpr:1),w=Math.max(1,Math.round(innerWidth*d)),h=Math.max(1,Math.round(innerHeight*d));if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}}
addEventListener('resize',resize);

const CAM={x:0,y:8,z:-10,tx:0,ty:0,tz:30,fov:60,snap:true,V:new Float32Array(16),Pm:new Float32Array(16),VP:new Float32Array(16),IVP:new Float32Array(16),SV:new Float32Array(16),SP:new Float32Array(16)};
function camUpdate(dt){const b=ball,R=b.R,s=G.state;let px,py,pz,tx,ty,tz,fov=58,rate=5;
  const y0=H(G.yx,2.2);
  if(s==='menu'||(s==='end'&&G.endDelay===0)){const a=Math.sin(G.t*.25)*.35;px=G.yx+3.2+a*2;py=y0+3.0;pz=-7.4;tx=G.yx-1.6;ty=y0+2.5;tz=2.2;fov=52;rate=2.5}
  else if(s==='aim'){px=G.aimX*.75;py=y0+6.4;pz=-8.6;tx=G.aimX;ty=y0-6;tz=42;rate=6}
  else{const sp=Math.hypot(b.vx,b.vz),d=7+R*4.6,hg=3.4+R*2.7;px=b.x-b.vx*.12;pz=b.z-d;py=Math.max(b.y+hg,H(px,pz)+1.6);tx=b.x+b.vx*.35;ty=b.y-R*.3;tz=b.z+11+R*3.2;fov=58+Math.min(sp,34)*.42;rate=7;
    if(G.won){const a=G.endT*.5;px=b.x+Math.sin(a)*d*1.2;pz=b.z-Math.cos(a)*d*1.2;py=Math.max(b.y+hg*.8,H(px,pz)+2);tx=b.x;ty=b.y;tz=b.z;rate=3}
    if(s==='end'){px=CAM.x;py=CAM.y;pz=CAM.z;tx=CAM.tx;ty=CAM.ty;tz=CAM.tz}}
  const k=CAM.snap?1:1-Math.exp(-dt*rate);CAM.snap=false;
  CAM.x+=(px-CAM.x)*k;CAM.y+=(py-CAM.y)*k;CAM.z+=(pz-CAM.z)*k;CAM.tx+=(tx-CAM.tx)*k;CAM.ty+=(ty-CAM.ty)*k;CAM.tz+=(tz-CAM.tz)*k;CAM.fov+=(fov-CAM.fov)*k}
let lastState='';
const LIFTP=[];{const r=RNG(5);for(let i=0;i<5;i++)LIFTP.push(mkPerson({seed:r(),h:1.7},r))}
function drawLift(t){const py=W.pylons;for(let i=0;i<py.length-1;i++){const a=py[i],c=py[i+1];if(!a.alive||!c.alive)continue;if(c.z<CAM.z-30||a.z>CAM.z+520)continue;
  const dx=c.x-a.x,dy=c.y-a.y,dz=c.z-a.z,hd=Math.hypot(dx,dz),len=Math.hypot(hd,dy),ry=Math.atan2(dx,dz),rx=-Math.atan2(dy,hd);
  for(let s=-1;s<=1;s+=2){mIdent();mT((a.x+c.x)/2+s*1.7,(a.y+c.y)/2+8.8,(a.z+c.z)/2);mRY(ry);mRX(rx);B(.07,.07,len,0,0,0,C.dark);
    for(let k=0;k<2;k++){const f=((t*.03*s+k*.5+i*.37)%1+1)%1;mIdent();mT(a.x+dx*f+s*1.7,a.y+dy*f+8.8,a.z+dz*f);
      Cy(.04,2.3,0,-2.3,0,C.dark);B(1.5,.1,.5,0,-2.3,0,C.red);B(1.5,.6,.08,0,-1.95,s<0?.27:-.27,C.red);
      if(s<0&&(i+k)%3){mT(0,-2.42,0);mRY(PI);mPerson(LIFTP[(i*2+k)%5],t,4)}}}}}
function buildDyn(){for(let i=0;i<NPR;i++)DB[i].n=0;TB=DB;const t=G.t,b=ball,s=G.state;
  if(CAM.z<320){mIdent();mT(G.yx,H(G.yx,2.2),2.2);if(s==='menu'||(s==='end'&&G.endDelay===0))mRY(PI);mYeti(t,G.pose)}
  if(b.R>.01){mIdent();mT(b.x,b.y+(s==='aim'?Math.abs(Math.sin(t*9))*.06:0),b.z);mM3(b.rot);mPush();mS(b.R);P(BALL,C.snow,3);mPop();
    for(const k of G.stuck){const o=k.o,sink=(b.R-k.R0)*.55;mPush();mM3(k.bs);mRY(k.spin);
      if(k.person&&k.flip){mT(0,b.R-sink+o.h*.62,0);mRX(PI)}else mT(0,b.R-sink-Math.min(o.h*.25,.45),0);
      drawObj(o,t,2);mPop()}}
  for(const o of W.objs){if(!o.alive||!o.dyn)continue;const dz=o.z-CAM.z;if(dz<-25||dz>560)continue;mIdent();mT(o.x,o.y,o.z);mRY(o.rot);drawObj(o,t,o.stand?(o.panic?5:3):(o.panic?1:0))}
  for(const f of G.fly){mIdent();mT(f.x,f.y+(f.land?0:.9),f.z);mRY(f.rot);if(!f.land){mRX(f.rx);mT(0,-.9,0)}drawObj(f.o,t,f.land?4:2)}
  for(const c of G.chunks){mIdent();mT(c.x,c.y,c.z);mS(c.r*(1-smooth(3,4,c.life)));P(SPH,C.snow,3)}
  drawLift(t)}
function buildParts(){PT.n=0;const T=TOD[LV.tod];
  for(const p of PARTS){const a=(1-p.life/p.max)*.75;ptPut(p.x,p.y,p.z,p.s,1,1,1,a)}
  if(T.snow){const n=Math.round(420*Q.parts),bx=44,t=G.t;for(let i=0;i<n;i++){const h1=hash2(i,1.3),h2=hash2(i,7.7),h3=hash2(i,3.1);
    const x=((h1*bx+t*(1.5+h3)-CAM.x)%bx+bx)%bx-bx/2+CAM.x,y=((h2*bx-t*(3+h1*2)-CAM.y)%bx+bx)%bx-bx/2+CAM.y,z=((h3*bx-CAM.z+t*.5)%bx+bx)%bx-bx/4+CAM.z;ptPut(x,y,z,.05+h2*.05,1,1,1,.9)}}
  if(W.target&&W.target.alive&&LV.target!=='snowman'&&Math.random()<.2*Q.parts&&PARTS.length<700){const o=W.target;PARTS.push({x:o.x+(LV.target==='gondola'?0:LV.tr*.55),y:o.y+LV.tr*1.3+3,z:o.z+1,vx:.6,vy:1.6,vz:.2,s:.5,gs:.7,life:0,max:3})}}
function setCommon(p,T){const u=p.u;gl.uniform3fv(u.uSun,T.sun);gl.uniform3fv(u.uSunC,T.sunC);gl.uniform3fv(u.uAmb,T.amb);gl.uniform3fv(u.uFogC,T.fog);gl.uniform3f(u.uCam,CAM.x,CAM.y,CAM.z);
  gl.uniform1f(u.uFog,T.fogD);gl.uniform1f(u.uTaps,Q.taps);gl.uniform1f(u.uShT,1/SHD.size);gl.uniform1f(u.uEmis,T.emis);gl.uniform1f(u.uTime,G.t);gl.uniform1i(u.uSh,0);
  if(u.uVP)gl.uniformMatrix4fv(u.uVP,false,CAM.VP);if(u.uSVP)gl.uniformMatrix4fv(u.uSVP,false,CAM.SVP)}
CAM.SVP=new Float32Array(16);
function render(){const T=TOD[LV.tod],b=ball,s=G.state,w=cv.width,h=cv.height;
  let sx=0,sy=0;if(G.shake>0){sx=(Math.random()-.5)*G.shake*.5;sy=(Math.random()-.5)*G.shake*.5}
  m4look(CAM.V,CAM.x+sx,CAM.y+sy,CAM.z,CAM.tx,CAM.ty,CAM.tz);m4persp(CAM.Pm,CAM.fov*PI/180,w/h,.35,2800);m4mul(CAM.VP,CAM.Pm,CAM.V);m4inv(CAM.IVP,CAM.VP);
  buildDyn();uploadDyn();buildParts();
  // shadow pass
  const top=s==='menu'||s==='aim'||(s==='end'&&G.endDelay===0),fx=top?G.yx:b.x,fz=top?26:b.z+38+b.R*6,fy=H(fx,fz),hs=top?70:88+b.R*11;
  m4look(CAM.SV,fx+T.sun[0]*500,fy+T.sun[1]*500,fz+T.sun[2]*500,fx,fy,fz);m4ortho(CAM.SP,-hs,hs,-hs,hs,20,1100);m4mul(CAM.SVP,CAM.SP,CAM.SV);
  gl.bindFramebuffer(gl.FRAMEBUFFER,SHD.fbo);gl.viewport(0,0,SHD.size,SHD.size);gl.clearDepth(1);gl.clear(gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.disable(gl.CULL_FACE);gl.disable(gl.BLEND);
  gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(2,4);gl.useProgram(PG.depth);gl.uniformMatrix4fv(PG.depth.u.uSVP,false,CAM.SVP);
  drawPrims(statRange(fz-hs-80,fz+hs+40));gl.disable(gl.POLYGON_OFFSET_FILL);
  // main pass
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,w,h);gl.clear(gl.DEPTH_BUFFER_BIT);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,SHD.tex);
  gl.depthFunc(gl.LEQUAL);gl.depthMask(false);gl.useProgram(PG.sky);const us=PG.sky.u;gl.uniformMatrix4fv(us.uIVP,false,CAM.IVP);gl.uniform3fv(us.uSun,T.sun);gl.uniform3fv(us.uSunC,T.sunC);
  gl.uniform3fv(us.uZen,T.zen);gl.uniform3fv(us.uHor,T.hor);gl.uniform3fv(us.uFogC,T.fog);gl.uniform1f(us.uNight,T.night);gl.uniform1f(us.uTime,G.t);gl.drawArrays(gl.TRIANGLES,0,3);
  gl.depthMask(true);gl.enable(gl.CULL_FACE);gl.cullFace(gl.BACK);
  gl.useProgram(PG.ter);setCommon(PG.ter,T);gl.bindVertexArray(TER.vao);gl.drawElements(gl.TRIANGLES,TER.n,gl.UNSIGNED_INT,0);
  if(TRAIL.n){gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(-2,-6);gl.bindVertexArray(TRAIL.vao);gl.drawArrays(gl.TRIANGLES,0,TRAIL.n*6);gl.disable(gl.POLYGON_OFFSET_FILL)}
  gl.disable(gl.CULL_FACE);gl.useProgram(PG.inst);setCommon(PG.inst,T);drawPrims(statRange(CAM.z-90,1e9));
  if(PT.n){gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);gl.useProgram(PG.part);setCommon(PG.part,T);const V=CAM.V;
    gl.uniform3f(PG.part.u.uR,V[0],V[4],V[8]);gl.uniform3f(PG.part.u.uU,V[1],V[5],V[9]);gl.bindVertexArray(PT.vao);gl.bindBuffer(gl.ARRAY_BUFFER,PT.buf);gl.bufferSubData(gl.ARRAY_BUFFER,0,PT.a,0,PT.n*8);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,PT.n);gl.depthMask(true);gl.disable(gl.BLEND);gl.bindVertexArray(null)}}
let lastT=0,fpsA=60;
function tick(now){requestAnimationFrame(tick);let dt=Math.min(.05,(now-lastT)/1000||.016);lastT=now;fpsA=fpsA*.95+(1/dt)*.05;pollInput();
  if(!G.paused){const d=dt*G.ts;update(d);camUpdate(dt)}auFrame();render();UI.frame()}
// boot
(function(){let qn=URLP.get('q');if(qn)qn=qn.toUpperCase();else{try{qn=localStorage.getItem('yetiroll.q')}catch(e){}}if(!QS[qn])qn=INPUT.touch?'MEDIUM':'HIGH';
  setQuality(qn,true);setupLevel(0);UI.menu();
  if(!TEST)requestAnimationFrame(tick)})();
// test API (headless): YR.sim(seconds) advances the game without drawing, YR.frame() draws once
window.YR={G,ball,W,CAM,UI,LEVELS,start:startLevel,launch,setQuality,
  state(){return{state:G.state,lv:G.lv,R:+ball.R.toFixed(3),z:+ball.z.toFixed(1),x:+ball.x.toFixed(1),score:G.score,total:G.total,crashes:G.crashes,won:G.won,failed:G.failed,stars:G.stars,hitR:+G.hitR.toFixed(2),
    stuck:G.stuck.length,objs:W.objs.length,inst:SB.map(b=>b.n),dyn:DB.map(b=>b.n),trail:TRAIL.n,fps:Math.round(fpsA),need:LV.need,t:+G.t.toFixed(1)}},
  sim(sec,step){step=step||1/60;for(let t=0;t<sec;t+=step){if(G.bot&&G.state==='aim')launch();if(!G.bot)pollInput();update(step*G.ts);camUpdate(step)}return this.state()},
  frame(){render();UI.frame();return gl.getError()},bot(on){G.bot=on;if(!on)INPUT.steer=0},unlock(){UI.all=true;UI.menu()}};

// ===== quality tiers, camera, scene building and the render passes =====
const QS={LOW:{dpr:1,sh:1024,taps:1,veg:.5,parts:.5,post:0,msaa:0,ao:0,cover:0,occ:8,grid:1,detail:0,fur:0},MEDIUM:{dpr:1.5,sh:2048,taps:4,veg:.8,parts:.8,post:1,msaa:4,ao:0,cover:.45,occ:12,grid:2,detail:1,fur:6},
  HIGH:{dpr:2,sh:3072,taps:10,veg:1,parts:1,post:1,msaa:4,ao:1,cover:1,occ:16,grid:3,detail:1,fur:12},MAX:{dpr:8,sh:4096,taps:16,veg:1.35,parts:1.4,post:1,msaa:8,ao:2,cover:1.7,occ:24,grid:4,detail:1,fur:20}};
const URLP=new URLSearchParams(location.search),TEST=URLP.has('test');
let Q=null;
const ov=document.getElementById('ov'),octx=ov.getContext('2d');
function setQuality(n,auto){if(!QS[n])n='HIGH';Q=Object.assign({name:n},QS[n]);if(!auto){SLOW.off=true;try{localStorage.setItem('lineage.quality',n)}catch(e){}}
  setShadowSize(Math.min(Q.sh,gl.getParameter(gl.MAX_TEXTURE_SIZE)));terrainGrid(Q.grid);resize();G.vegDirty=true;gcAt=-9}
// the 3D view is the #view box: the whole window on a desktop, the space between the bar and the docked panel on a phone
const VIEW={w:1,h:1};
function resize(){const el=cv.parentNode,vw=Math.max(1,el.clientWidth),vh=Math.max(1,el.clientHeight),d=Math.min(devicePixelRatio||1,Q?Q.dpr:1),w=Math.round(vw*d),h=Math.round(vh*d),od=Math.min(devicePixelRatio||1,2);VIEW.w=vw;VIEW.h=vh;
  if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}if(ov.width!==Math.round(vw*od)||ov.height!==Math.round(vh*od)){ov.width=Math.round(vw*od);ov.height=Math.round(vh*od);octx.setTransform(od,0,0,od,0,0)}}
addEventListener('resize',resize);
// ---- camera: orbit around a point on the map ----
const CAM={tx:WS/2,tz:WS/2,mx:null,mz:null,yaw:.6,pitch:.95,dist:120,x:0,y:0,z:0,V:new Float32Array(16),Pm:new Float32Array(16),VP:new Float32Array(16),IVP:new Float32Array(16),SV:new Float32Array(16),SP:new Float32Array(16),SVP:new Float32Array(16),fov:42,vx:0,vz:0};
function clearManualCamera(){CAM.mx=CAM.mz=null}
function manualCamera(x,z){CAM.mx=clamp(x,0,WS);CAM.mz=clamp(z,0,WS);G.focus=null}
function manualPan(dx,dz){manualCamera((CAM.mx==null?CAM.tx:CAM.mx)+dx,(CAM.mz==null?CAM.tz:CAM.mz)+dz)}
function camPose(){const cp=Math.cos(CAM.pitch),ty=H(CAM.tx,CAM.tz);return{x:CAM.tx+Math.sin(CAM.yaw)*cp*CAM.dist,y:Math.max(ty,SEAL)+Math.sin(CAM.pitch)*CAM.dist,z:CAM.tz+Math.cos(CAM.yaw)*cp*CAM.dist,ty}}
// behind the opening menu: a slow walk around the first herd, kept to the right of the dialog on a wide screen
function menuCam(dt){CAM.yaw+=dt*.045;const c=G.sel;if(!c||c.dead){CAM.dist=70;CAM.pitch=.55;return}CAM.dist=UI.phone?26:23;CAM.pitch=.3;const a=VIEW.w/Math.max(1,VIEW.h),o=UI.phone?0:CAM.dist*Math.tan(CAM.fov*PI/360)*a*.44;CAM.tx=c.x-Math.cos(CAM.yaw)*o;CAM.tz=c.z+Math.sin(CAM.yaw)*o;G.focus=null;clearManualCamera()}
const easeIO=t=>t*t*(3-2*t);
function camUpdate(dt){const q=G.cine;if(q){q.t+=dt;if(q.c.dead||q.t>q.dur){UI.cineEnd();return}const a=easeIO(clamp(q.t/1.25,0,1)),b=easeIO(clamp((q.dur-q.t)/.7,0,1)),k=Math.min(a,b),x=q.c.rx==null?q.c.x:q.c.rx,z=q.c.rz==null?q.c.z:q.c.rz,e=1-Math.exp(-dt*5);CAM.tx+=(x-CAM.tx)*e;CAM.tz+=(z-CAM.tz)*e;CAM.dist=lerp(q.d0,q.d1,k);CAM.pitch=lerp(q.p0,q.p1,k);CAM.yaw=lerp(q.y0,q.y1+(q.t-1)*.11,k);return}
  CAM.tx=clamp(CAM.tx+CAM.vx*dt,0,WS);CAM.tz=clamp(CAM.tz+CAM.vz*dt,0,WS);CAM.vx=CAM.vz=0;
  if(G.focus){clearManualCamera();const k=1-Math.exp(-dt*3.5);CAM.tx+=(G.focus.x-CAM.tx)*k;CAM.tz+=(G.focus.z-CAM.tz)*k;if(Math.hypot(G.focus.x-CAM.tx,G.focus.z-CAM.tz)<.5)G.focus=null}
  else if(CAM.mx!=null){const k=1-Math.exp(-dt*11);CAM.tx+=(CAM.mx-CAM.tx)*k;CAM.tz+=(CAM.mz-CAM.tz)*k;if(Math.hypot(CAM.mx-CAM.tx,CAM.mz-CAM.tz)<.08){CAM.tx=CAM.mx;CAM.tz=CAM.mz;clearManualCamera()}}
  if(G.state==='menu')menuCam(dt);CAM.dist=clamp(CAM.dist,14,340);CAM.pitch=clamp(CAM.pitch,.24,1.4);
  G.shake=Math.max(0,G.shake-dt*.9);G.flash=Math.max(0,G.flash-dt*.6)}
// ---- light follows the climate: warm haze in hothouse eras, clear blue in ice ages, grey under ash. Values are linear light ----
const LIGHT={sun:[0,0,0],sunC:[1,1,1],amb:[.5,.5,.5],gnd:[.1,.1,.1],fog:[.6,.7,.8],fogD:.002,zen:[.3,.5,.85],hor:[.7,.82,.95],emis:4,night:0};
const SUNAZ=1.95,SUNEL=.74;
function lightNow(){const ash=clamp(ASH,0,1),hot=clamp((CLIM.dT-6)/8,0,1),ice=clamp(-CLIM.dT/8,0,1),L=LIGHT;L.sun=[Math.sin(SUNAZ)*Math.cos(SUNEL),Math.sin(SUNEL),Math.cos(SUNAZ)*Math.cos(SUNEL)];
  const gr=(a,k)=>a.map(v=>lerp(v,(a[0]+a[1]+a[2])/3*.6,k));
  L.sunC=gr([3.15+hot*.25-ice*.2,2.72-hot*.02-ice*.05,2.12-hot*.24+ice*.25],ash*.6).map(v=>v*(1-ash*.55));
  L.amb=gr([.46+hot*.05,.60,.86-hot*.14],ash*.8).map(v=>v*(1-ash*.35));L.gnd=gr([.19,.175,.115],ash*.6);
  L.hor=gr([.62+hot*.12-ice*.03,.74+hot*.01,.90-hot*.17],ash*.85).map(v=>v*(1-ash*.4));L.zen=gr([.13+hot*.05,.29+hot*.02,.66-hot*.12],ash*.8).map(v=>v*(1-ash*.4));L.fog=L.hor.map((v,i)=>v*[.86,.92,.98][i]);L.fogD=(.0019+hot*.0007+ash*.005)/(1+CAM.dist/75);return L}
// ---- vegetation: a list of every plant near the camera, rebuilt when the era, the biomes or the ash change or the camera has moved far ----
let vegAt=-9,vegX=-999,vegZ=-999,vegRange=0,vegD=0;
function tilesNear(R,fn){const i0=Math.max(0,Math.floor((CAM.tx-R)/CS)),i1=Math.min(N-1,Math.ceil((CAM.tx+R)/CS)),j0=Math.max(0,Math.floor((CAM.tz-R)/CS)),j1=Math.min(N-1,Math.ceil((CAM.tz+R)/CS));for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++)fn(i,j,j*N+i,Math.hypot((i+.5)*CS-CAM.tx,(j+.5)*CS-CAM.tz))}
function buildVeg(){floraMeshes();FLO.n=0;const R1=clamp(CAM.dist*.95+34,54,Q.name==='LOW'?90:150),R2=clamp(CAM.dist*1.15+80,120,Q.name==='LOW'?170:Q.name==='MEDIUM'?230:300);
  tilesNear(R2,(i,j,k,d)=>{if(d<R2)plantTile(FLO,i,j,k,d>R1)});FLO.dirty=true;G.vegDirty=false;vegAt=G.clock||0;vegX=CAM.tx;vegZ=CAM.tz;vegRange=R1;vegD=CAM.dist;FLO.R1=R1;FLO.R2=R2}
let gcX=-999,gcZ=-999,gcD=0,gcAt=-9,gcR=0;
function buildCover(){const L=FLO.cover;L.n=0;gcX=CAM.tx;gcZ=CAM.tz;gcD=CAM.dist;gcAt=G.clock||0;FLO.dirty=true;if(CAM.dist>120||G.noVeg||!Q.cover||!FK){gcR=0;return}
  const R=gcR=clamp(22+CAM.dist*.42,24,58);tilesNear(R+3,(i,j,k)=>coverTile(L,i,j,k,R))}
// ---- creatures ----
function groundY(c,s,x,z){const h=H(x,z);if(s.fly)return Math.max(h,SEAL);if(s.water)return s.form==='bird'?Math.max(h,SEAL-.35):Math.max(h,SEAL-.95)+.05;return Math.max(h,SEAL-.3)}
const _n3=new Float32Array(9);
// a flat marker lying on the ground, tilted with the slope
function groundDisc(x,z,r,h,col,mat,pr){const y=Math.max(H(x,z),SEAL),e=CS*.3;let nx=0,nz=0;if(y>SEAL+.01){nx=H(x-e,z)-H(x+e,z);nz=H(x,z-e)-H(x,z+e)}const l=Math.hypot(nx,2*e,nz);m3fromY(_n3,nx/l,2*e/l,nz/l);mIdent();mT(x,y+.05,z);mM3(_n3);mS(r,h,r);P(pr==null?SPH:pr,col,mat)}
function drawMarkers(t){const c=G.sel;if(!c||c.dead||c.cl!==0)return;if(c.cmd==='move'||c.cmd==='attack'){const x=(c.ti+.5)*CS,z=(c.tj+.5)*CS,y=Math.max(H(x,z),SEAL)+.2,b=Math.abs(Math.sin(t*4))*.5,col=c.cmd==='attack'?[1,.3,.25]:[1,.9,.25];
    groundDisc(x,z,CS*.3,.06,col,2,RING);mIdent();mT(x,y+2.4+b,z);mRX(PI);mS(.7,1.5,.7);P(CONE,col,2)}}
function drawEffects(t,dt){const im=G.impact;
  if(im){const a=im.t;if(a<3.8){const r=4+a*15,n=Math.round(80*Q.parts),gy=H(im.x,im.z);for(let q=0;q<n;q++){let dx=Math.random()*2-1,dy=Math.random()*2-1,dz=Math.random()*2-1;const l=Math.hypot(dx,dy,dz)||1,u=Math.cbrt(Math.random()),k=r*u/l,heat=1-u*.8-a*.08;
      ptPut(im.x+dx*k,gy+2+Math.abs(dy)*k*.9,im.z+dz*k,3+Math.random()*5,2.6*heat+.5,1.1*heat+.2,.3*heat+.1,.5)}}
    if(a<10){const R=a*22,n=Math.round(40*Q.parts);for(let q=0;q<n;q++){const an=q/n*TAU+Math.random()*.1;ptPut(im.x+Math.cos(an)*R,H(im.x+Math.cos(an)*R,im.z+Math.sin(an)*R)+.8,im.z+Math.sin(an)*R,4+a*.5,.9,.8,.66,.4*(1-a/10))}}
    if(a<14&&Math.random()<.9)for(let q=0;q<6;q++){const an=Math.random()*TAU,rr=Math.random()*(8+a*7);ptPut(im.x+Math.cos(an)*rr,H(im.x,im.z)+2+Math.random()*(6+a*2.5),im.z+Math.sin(an)*rr,3+Math.random()*3,a<5?1:.28,a<5?.5:.26,a<5?.15:.25,.42*(1-a/14))}
    if(a>16)G.impact=null}
  const v=G.volc;if(v){for(let q=0;q<10;q++){const h=Math.random()*(8+v.t*2.5);ptPut(v.x+(Math.random()-.5)*2.5,H(v.x,v.z)+h,v.z+(Math.random()-.5)*2.5,.8+Math.random()*1.4,h<2?1:.35,h<2?.45:.33,h<2?.12:.3,.7*(1-v.t/12))}
    mIdent();mT(v.x,H(v.x,v.z)+.5,v.z);mS(1.6*(1-v.t/12));P(SPH,[1,.5,.15],2)}
  if(ASH>.04){const n=Math.round(150*Math.min(ASH,1)*Q.parts);for(let q=0;q<n;q++){const h1=hash2(q,1.3),h2=hash2(q,7.7),h3=hash2(q,3.1),R=CAM.dist*.9+20;
      const x=CAM.tx+((h1*2-1)*R+Math.sin(t*.3+q)*2),y=((h2*40-t*(2+h3*2))%40+40)%40+CAM.y*0+Math.max(H(CAM.tx,CAM.tz),SEAL),z=CAM.tz+(h3*2-1)*R;ptPut(x,y,z,.14,.35,.33,.31,.8)}}}
// ---- drawing ----
const TU={sh:0,bones:1,surf:2,surfN:3,leaf:4,ht:5,ma:6,mb:7,ao:8,wave:9};
function bindArt(){const b=(u,tg,t)=>{gl.activeTexture(gl.TEXTURE0+u);gl.bindTexture(tg,t)},D=gl.TEXTURE_2D,A=gl.TEXTURE_2D_ARRAY;b(TU.sh,D,SHD.tex);b(TU.surf,A,ARTX.surf);b(TU.surfN,A,ARTX.surfN);b(TU.leaf,D,ARTX.leaf);b(TU.ht,D,TER.ht);b(TU.ma,D,TER.ma);b(TU.mb,D,TER.mb);b(TU.ao,D,TER.ao);b(TU.wave,D,ARTX.wave);gl.activeTexture(gl.TEXTURE0)}
function setCommon(p,T){const u=p.u;if(!p.wired){p.wired=true;for(const[n,k]of[['uSh','sh'],['uBones','bones'],['uSurf','surf'],['uSurfN','surfN'],['uLeaf','leaf'],['uHt','ht'],['uMa','ma'],['uMb','mb'],['uAoT','ao'],['uWave','wave']])if(u[n])gl.uniform1i(u[n],TU[k])}
  if(u.uSun)gl.uniform3fv(u.uSun,T.sun);if(u.uSunC)gl.uniform3fv(u.uSunC,T.sunC);if(u.uAmb)gl.uniform3fv(u.uAmb,T.amb);if(u.uGnd)gl.uniform3fv(u.uGnd,T.gnd);if(u.uFogC)gl.uniform3fv(u.uFogC,T.fog);if(u.uCam)gl.uniform3f(u.uCam,CAM.x,CAM.y,CAM.z);if(u.uZen)gl.uniform3fv(u.uZen,T.zen);if(u.uHor)gl.uniform3fv(u.uHor,T.hor);
  gl.uniform1f(u.uFog,T.fogD);gl.uniform1f(u.uTaps,Q.taps);gl.uniform1f(u.uShT,1/SHD.size);gl.uniform1f(u.uEmis,T.emis);gl.uniform1f(u.uTime,(G.clock||0)%4000);gl.uniform1f(u.uDirect,POST.on?0:1);gl.uniform1f(u.uSea,SEAL);if(u.uAsh)gl.uniform1f(u.uAsh,clamp(ASH,0,1));
  if(u.uVP)gl.uniformMatrix4fv(u.uVP,false,CAM.VP);if(u.uSVP)gl.uniformMatrix4fv(u.uSVP,false,CAM.SVP)}
function project(x,y,z){const m=CAM.VP,w=m[3]*x+m[7]*y+m[11]*z+m[15];if(w<=.01)return null;return[(m[0]*x+m[4]*y+m[8]*z+m[12])/w*.5*VIEW.w+VIEW.w/2,(1-(m[1]*x+m[5]*y+m[9]*z+m[13])/w)*.5*VIEW.h,w]}
// screen circles (drawing-buffer pixels) and depths of the animals, most important first: selected, yours, then the biggest on screen
const OCCU=new Float32Array(96);
function occPack(w,h){const m=CAM.VP,f=CAM.Pm[5]*.5*h,mx=Q.occ||12,minR=11*w/Math.max(1,VIEW.w),L=[];
  for(const o of SEE){const cw=m[3]*o.x+m[7]*o.y+m[11]*o.z+m[15];if(cw<=.1)continue;const r=o.r*f/cw;if(r<minR&&o.p<3)continue;
    const nx=(m[0]*o.x+m[4]*o.y+m[8]*o.z+m[12])/cw,ny=(m[1]*o.x+m[5]*o.y+m[9]*o.z+m[13])/cw,nz=(m[2]*o.x+m[6]*o.y+m[10]*o.z+m[14])/cw;
    if(nx<-1.25||nx>1.25||ny<-1.25||ny>1.25)continue;L.push([o.p*1e5+r,(nx*.5+.5)*w,(ny*.5+.5)*h,r,nz*.5+.5])}
  L.sort((a,b)=>b[0]-a[0]);const n=Math.min(L.length,mx,24);for(let i=0;i<n;i++)OCCU.set(L[i].slice(1),i*4);return n}
function render(dt){resize();const T=lightNow(),w=cv.width,h=cv.height,t=G.clock||0;dt=dt||.016;
  const cp=camPose();if(G.cine)cp.ty+=(G.cine.c.th||2)*.42;CAM.x=cp.x;CAM.y=Math.max(cp.y,Math.max(H(clamp(cp.x,0,WS),clamp(cp.z,0,WS)),SEAL)+1.1);CAM.z=cp.z;let sx=0,sy=0;if(G.shake>0){sx=(Math.random()-.5)*G.shake*.6;sy=(Math.random()-.5)*G.shake*.6}
  m4look(CAM.V,CAM.x+sx,CAM.y+sy,CAM.z,CAM.tx,cp.ty,CAM.tz);m4persp(CAM.Pm,CAM.fov*PI/180,w/h,1.2,3000);{const w=UI.phone&&G.state==='play'&&!G.cine?(document.body.classList.contains('land')?.5:.34):0;CAM.sh=(CAM.sh||0)+(w-(CAM.sh||0))*.12;CAM.Pm[9]=CAM.sh}   // on a phone the panels cover the top of the view, so the middle of the picture sits lower
 m4mul(CAM.VP,CAM.Pm,CAM.V);m4inv(CAM.IVP,CAM.VP);
  if(!G.vegDirty&&(Math.hypot(CAM.tx-vegX,CAM.tz-vegZ)>vegRange*.2||Math.abs(CAM.dist-vegD)>vegD*.3))G.vegDirty=true;
  if(G.noVeg)FLO.n=0;else if(G.vegDirty&&((G.clock||0)-vegAt>(Math.hypot(CAM.tx-vegX,CAM.tz-vegZ)>vegRange*.2?.25:1.2)||vegAt<0)){buildVeg();gcAt=-9}
  if(((G.clock||0)-gcAt>.3)&&(gcAt<0||Math.hypot(CAM.tx-gcX,CAM.tz-gcZ)>Math.max(3,gcR*.16)||Math.abs(CAM.dist-gcD)>gcD*.2))buildCover();
  if(FK)floraCull();
  for(let i=0;i<NPR;i++)DB[i].n=0;TB=DB;PT.n=0;skinWork(TEST?1e9:7);skinBegin();
  for(const c of G.cr)if(!c.dead){const dx=c.x-CAM.tx,dz=c.z-CAM.tz;if(dx*dx+dz*dz>(CAM.dist*1.5+30)**2)continue;
    const pr=project(c.x,Math.max(H(c.x,c.z),SEAL)+1,c.z);if(!pr||pr[0]<-160||pr[0]>VIEW.w+160||pr[1]<-120||pr[1]>VIEW.h+260)continue;poseCreature(c,t,dt)}
  const occN=occPack(w,h);drawMarkers(t);drawEffects(t,dt);uploadDyn();skinUpload();
  // shadow pass
  const hs=clamp(CAM.dist*.95,36,170),fx=CAM.tx,fz=CAM.tz,fy=cp.ty;
  m4look(CAM.SV,fx+T.sun[0]*400,fy+T.sun[1]*400,fz+T.sun[2]*400,fx,fy,fz);m4ortho(CAM.SP,-hs,hs,-hs,hs,20,900);m4mul(CAM.SVP,CAM.SP,CAM.SV);
  gl.bindFramebuffer(gl.FRAMEBUFFER,SHD.fbo);gl.viewport(0,0,SHD.size,SHD.size);gl.clearDepth(1);gl.clear(gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.disable(gl.CULL_FACE);gl.disable(gl.BLEND);
  POST.on=!!Q.post&&POST.hdr;bindArt();gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.6,3);
  gl.useProgram(PG.terD);gl.uniform1i(PG.terD.u.uHt,TU.ht);gl.uniform1f(PG.terD.u.uCell,VST);gl.uniformMatrix4fv(PG.terD.u.uVP,false,CAM.SVP);if(PG.terD.u.uSVP)gl.uniformMatrix4fv(PG.terD.u.uSVP,false,CAM.SVP);drawTerrain(CAM.SVP);
  if(FK){const p=PG.floD;gl.useProgram(p);gl.uniform1i(p.u.uLeaf,TU.leaf);gl.uniformMatrix4fv(p.u.uSVP,false,CAM.SVP);gl.uniformMatrix4fv(p.u.uVP,false,CAM.VP);gl.uniform1f(p.u.uTime,t%4000);gl.uniform1f(p.u.uPass,1);drawFlora(true)}
  gl.useProgram(PG.depth);gl.uniformMatrix4fv(PG.depth.u.uSVP,false,CAM.SVP);drawPrims();drawSkins(true);gl.disable(gl.POLYGON_OFFSET_FILL);
  // main pass
  const tgt=POST.on?postTarget(w,h):null;gl.bindFramebuffer(gl.FRAMEBUFFER,tgt);gl.viewport(0,0,w,h);gl.clearColor(.4,.5,.6,1);gl.clear(gl.DEPTH_BUFFER_BIT|gl.COLOR_BUFFER_BIT);bindArt();
  gl.depthFunc(gl.LEQUAL);gl.depthMask(true);gl.enable(gl.CULL_FACE);gl.cullFace(gl.BACK);
  {const p=PG.ter;gl.useProgram(p);setCommon(p,T);gl.uniform1f(p.u.uCell,VST);gl.uniform1f(p.u.uGrass,FLORA_GRASS);gl.uniform1f(p.u.uDetail,Q.detail);gl.uniform2f(p.u.uCanR,(FLO.R2||200)*.72,(FLO.R2||200)*1.0);gl.uniform2f(p.u.uCanC,CAM.tx,CAM.tz);gl.uniform1f(p.u.uCanopy,G.noVeg?0:1);drawTerrain(CAM.VP)}
  gl.useProgram(PG.skin);setCommon(PG.skin,T);drawSkins(false);gl.disable(gl.CULL_FACE);drawFur(T);
  gl.useProgram(PG.inst);setCommon(PG.inst,T);drawPrims();
  if(FK){const p=PG.flo,a2c=tgt&&POST.ms>1;gl.useProgram(p);setCommon(p,T);gl.uniform1f(p.u.uPass,0);gl.uniform1f(p.u.uA2C,a2c?1:0);gl.uniform4fv(p.u.uOcc,OCCU);gl.uniform1i(p.u.uOccN,occN);if(a2c)gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);drawFlora(false);gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE)}
  gl.depthMask(false);gl.useProgram(PG.sky);const us=PG.sky.u;setCommon(PG.sky,T);gl.uniformMatrix4fv(us.uIVP,false,CAM.IVP);gl.bindVertexArray(FULLVAO);gl.drawArrays(gl.TRIANGLES,0,3);
  // water, blended over the opaque scene (premultiplied: reflection, glints and foam; the colour of the depths is in the shaders of whatever lies below)
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.useProgram(PG.wat);setCommon(PG.wat,T);gl.uniform1f(PG.wat.u.uIce,clamp(-CLIM.dT/8,0,1));
  gl.uniform1f(PG.wat.u.uBody,0);gl.bindVertexArray(WAT.vao);gl.drawElements(gl.TRIANGLES,WAT.n,gl.UNSIGNED_INT,0);if(WAT.sk){gl.uniform1f(PG.wat.u.uBody,1);gl.bindVertexArray(WAT.sk.vao);gl.drawElements(gl.TRIANGLES,WAT.sk.n,gl.UNSIGNED_INT,0)}
  if(PT.n){gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.useProgram(PG.part);setCommon(PG.part,T);const V=CAM.V;gl.uniform3f(PG.part.u.uR,V[0],V[4],V[8]);gl.uniform3f(PG.part.u.uU,V[1],V[5],V[9]);
    gl.bindVertexArray(PT.vao);gl.bindBuffer(gl.ARRAY_BUFFER,PT.buf);gl.bufferSubData(gl.ARRAY_BUFFER,0,PT.a,0,PT.n*8);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,PT.n)}
  gl.depthMask(true);gl.disable(gl.BLEND);gl.bindVertexArray(null);if(tgt)postFinish(w,h,T)}
// ---- ray picking against the terrain ----
function unproject(sx,sy,z){const x=sx/VIEW.w*2-1,y=1-sy/VIEW.h*2,m=CAM.IVP,v=[x,y,z,1],o=[0,0,0,0];for(let r=0;r<4;r++)o[r]=m[r]*v[0]+m[4+r]*v[1]+m[8+r]*v[2]+m[12+r]*v[3];return[o[0]/o[3],o[1]/o[3],o[2]/o[3]]}
function pickTile(sx,sy){const a=unproject(sx,sy,-1),b=unproject(sx,sy,1);let px=a[0],py=a[1],pz=a[2];const L=Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]),steps=900,dx=(b[0]-a[0])/steps,dy=(b[1]-a[1])/steps,dz=(b[2]-a[2])/steps;
  for(let i=0;i<steps;i++){const nx=px+dx,ny=py+dy,nz=pz+dz;if(nx>=0&&nx<=WS&&nz>=0&&nz<=WS&&ny<=Math.max(H(nx,nz),SEAL)){let lo=0,hi=1;for(let q=0;q<10;q++){const m=(lo+hi)/2,X=px+dx*m,Y=py+dy*m,Z=pz+dz*m;if(Y<=Math.max(H(X,Z),SEAL))hi=m;else lo=m}
      const X=px+dx*hi,Z=pz+dz*hi,i0=clamp((X/CS)|0,0,N-1),j0=clamp((Z/CS)|0,0,N-1);return{i:i0,j:j0,x:X,z:Z}}px=nx;py=ny;pz=nz}return null}

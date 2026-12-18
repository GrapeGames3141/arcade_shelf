// ===== quality tiers, camera, scene building and the render passes =====
const QS={LOW:{dpr:1,sh:1024,taps:1,veg:.45,parts:.5,post:0,msaa:0,ao:0,cover:0,occ:8},MEDIUM:{dpr:1.5,sh:2048,taps:4,veg:.75,parts:.8,post:1,msaa:2,ao:0,cover:.5,occ:12},HIGH:{dpr:2,sh:2048,taps:4,veg:1,parts:1,post:1,msaa:4,ao:1,cover:1,occ:16},MAX:{dpr:8,sh:4096,taps:9,veg:1.4,parts:1.4,post:1,msaa:8,ao:2,cover:1.5,occ:24}};
const URLP=new URLSearchParams(location.search),TEST=URLP.has('test');
let Q=null;
const ov=document.getElementById('ov'),octx=ov.getContext('2d');
function setQuality(n){if(!QS[n])n='HIGH';Q=Object.assign({name:n},QS[n]);try{localStorage.setItem('lineage.q',n)}catch(e){}
  setShadowSize(Math.min(Q.sh,gl.getParameter(gl.MAX_TEXTURE_SIZE)));resize();G.vegDirty=true;gcAt=-9}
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
function camUpdate(dt){CAM.tx=clamp(CAM.tx+CAM.vx*dt,0,WS);CAM.tz=clamp(CAM.tz+CAM.vz*dt,0,WS);CAM.vx=CAM.vz=0;
  if(G.focus){clearManualCamera();const k=1-Math.exp(-dt*3.5);CAM.tx+=(G.focus.x-CAM.tx)*k;CAM.tz+=(G.focus.z-CAM.tz)*k;if(Math.hypot(G.focus.x-CAM.tx,G.focus.z-CAM.tz)<.5)G.focus=null}
  else if(CAM.mx!=null){const k=1-Math.exp(-dt*11);CAM.tx+=(CAM.mx-CAM.tx)*k;CAM.tz+=(CAM.mz-CAM.tz)*k;if(Math.hypot(CAM.mx-CAM.tx,CAM.mz-CAM.tz)<.08){CAM.tx=CAM.mx;CAM.tz=CAM.mz;clearManualCamera()}}
  if(G.state==='menu')CAM.yaw+=dt*.05;CAM.dist=clamp(CAM.dist,14,340);CAM.pitch=clamp(CAM.pitch,.32,1.4);
  G.shake=Math.max(0,G.shake-dt*.9);G.flash=Math.max(0,G.flash-dt*.6)}
// ---- light follows the climate: warm haze in hothouse eras, cold blue in ice ages, grey under ash ----
const LIGHT={sun:[0,0,0],sunC:[1,1,1],amb:[.5,.5,.5],fog:[.6,.7,.8],fogD:.004,zen:[.3,.5,.85],hor:[.7,.82,.95],emis:1,night:0};
function lightNow(){const ash=clamp(ASH,0,1),hot=clamp((CLIM.dT-6)/8,0,1),ice=clamp(-CLIM.dT/8,0,1),L=LIGHT,sd=[.55,.74,.42],sl=Math.hypot(...sd);L.sun=sd.map(x=>x/sl);
  const gr=(a,k)=>a.map(v=>lerp(v,(a[0]+a[1]+a[2])/3*.7,k));
  L.sunC=gr([1.1+hot*.12-ice*.1,.98-hot*.04,.82-hot*.1+ice*.18],ash*.6).map(v=>v*(1-ash*.25));
  L.amb=gr([.44+hot*.04-ice*.05,.5-hot*.02,.62-hot*.08+ice*.08],ash*.7).map(v=>v*(1-ash*.2));
  L.hor=gr([.72+hot*.12-ice*.08,.82-hot*.04,.95-hot*.2+ice*.02],ash*.8);L.zen=gr([.28+hot*.1-ice*.02,.5-hot*.04,.86-hot*.2],ash*.75);L.fog=L.hor.map(v=>v*.92);L.fogD=.0036+ash*.004;return L}
// ---- vegetation: one static batch, rebuilt when the era, the biomes or the ash change ----
let vegAt=-9,vegX=-999,vegZ=-999,vegRange=0;
function buildVeg(){for(let i=0;i<NPR;i++)SB[i].n=0;TB=SB;const mya=G.mya,range=clamp(CAM.dist*.45+78,92,150),i0=Math.max(0,Math.floor((CAM.tx-range)/CS)),i1=Math.min(N-1,Math.ceil((CAM.tx+range)/CS)),j0=Math.max(0,Math.floor((CAM.tz-range)/CS)),j1=Math.min(N-1,Math.ceil((CAM.tz+range)/CS)),r2=range*range;
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const px=(i+.5)*CS-CAM.tx,pz=(j+.5)*CS-CAM.tz;if(px*px+pz*pz>r2)continue;const k=j*N+i,b=CB[k];if(b===B.DEEP||b===B.SHAL||b===B.ICE)continue;const r=RNG(k*977+G.seed);
    const dens=BIO[b].prod*(.4+.6*clamp(1-Math.abs(CT[k]-26)/30,.1,1)),n=Math.min(10,Math.floor((dens*8+(b===B.DESERT||b===B.MTN||b===B.TUNDRA?1.2:0))*Q.veg+r()));
    let trees=0;for(let q=0;q<n;q++){let u=r()*2-1,v=r()*2-1,pl=plantFor(b,mya,r,ASH);if(!pl)continue;let tree=pl[0]===2||pl[0]===3||pl[0]===5||pl[0]===10||pl[0]===4;
      // at most two trees a tile, small ones, out at the corners: the animal in the middle has to stay in view. The rest is undergrowth
      if(tree&&++trees>(pl[0]===2?1:2)){pl=[mya>60?9:0,.7+r()*.5,[.16+r()*.08,.4,.16]];tree=false}
      if(tree){const l=Math.max(Math.abs(u),Math.abs(v));if(l<.72){const kk=(.72+r()*.26)/Math.max(l,.05);u*=kk;v*=kk}}
      const x=(i+.5+u*.48)*CS,z=(j+.5+v*.48)*CS,y=H(x,z);if(y<SEAL+.1||x<0||z<0||x>WS||z>WS)continue;PLSNOW=CT[k]<2;PLOD=Q.name==='LOW'||(x-CAM.tx)**2+(z-CAM.tz)**2>(Q.name==='MEDIUM'?30+CAM.dist*.1:45+CAM.dist*.15)**2?1:0;
      mIdent();mT(x,y-.05,z);const sc=pl[1]*(1+(b===B.TUNDRA?-.1:0)),lum=.82+.36*r(),c=pl[2].map(w=>w*lum*(.95+.1*r()));Pl(pl[0],sc*(tree?.66:1.2),r()*TAU,c)}}
  PLOD=0;uploadStat();TB=DB;G.vegDirty=false;vegAt=G.clock||0;vegX=CAM.tx;vegZ=CAM.tz;vegRange=range}
// ---- ground cover: grass tufts (or fronds before there was grass) in a disc around the camera; thinner where animals have grazed ----
let gcX=-999,gcZ=-999,gcD=0,gcAt=-9,gcR=0;
function buildCover(){for(let i=0;i<NPR;i++)GB[i].n=0;gcX=CAM.tx;gcZ=CAM.tz;gcD=CAM.dist;gcAt=G.clock||0;
  if(CAM.dist>150||G.noVeg||!Q.cover){uploadCover();gcR=0;return}
  const R=gcR=clamp(24+CAM.dist*.32,24,66),gr=FLORA_GRASS,old=TB;TB=GB;
  const i0=Math.max(0,Math.floor((CAM.tx-R)/CS)),i1=Math.min(N-1,Math.ceil((CAM.tx+R)/CS)),j0=Math.max(0,Math.floor((CAM.tz-R)/CS)),j1=Math.min(N-1,Math.ceil((CAM.tz+R)/CS));
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const k=j*N+i,b=CB[k];if(b<=B.SHAL||b===B.ICE)continue;const r=RNG(k*131+7+G.seed);
    let n,kind;if(b===B.PLAINS){n=gr>.3?13:6;kind=gr>.3?TUFT:FROND}else if(b===B.FOREST){n=3;kind=FROND}else if(b===B.SWAMP){n=7;kind=TUFT}else if(b===B.TUNDRA){n=5;kind=TUFT}else if(b===B.MTN){n=2;kind=TUFT}else{n=1;kind=TUFT}
    n=Math.round(n*Q.cover*(.35+.65*clamp(CPL[k]/Math.max(CPLC[k],.01),0,1)));const dry=b===B.DESERT||b===B.TUNDRA||b===B.MTN;
    for(let q=0;q<n;q++){const x=(i+r())*CS,z=(j+r())*CS,y=H(x,z);if(y<SEAL+.06)continue;const d=Math.hypot(x-CAM.tx,z-CAM.tz),fade=smooth(R,R*.7,d);if(fade<=0)continue;
      const s=(kind===TUFT?.5+r()*.4:.3+r()*.22)*fade*(dry?.7:1),l=.85+.3*r();
      const col=kind===FROND?[.13*l,.36*l,.14*l]:dry?[.55*l,.5*l,.3*l]:b===B.SWAMP?[.3*l,.42*l,.17*l]:[lerp(.36,.5,gr)*l,.52*l,.18*l];
      mIdent();mT(x,y-.03,z);mRY(r()*TAU);mS(s*1.15,s,s*1.15);P(kind,col,0)}}
  TB=old;uploadCover()}
// ---- creatures ----
function groundY(c,s,x,z){const h=H(x,z);if(s.fly)return Math.max(h,SEAL);if(s.water)return Math.max(h,SEAL-1.3)+.1;return Math.max(h,SEAL-.3)}
const _n3=new Float32Array(9);
// a flat marker lying on the ground, tilted with the slope
function groundDisc(x,z,r,h,col,mat,pr){const y=Math.max(H(x,z),SEAL),e=CS*.3;let nx=0,nz=0;if(y>SEAL+.01){nx=H(x-e,z)-H(x+e,z);nz=H(x,z-e)-H(x,z+e)}const l=Math.hypot(nx,2*e,nz);m3fromY(_n3,nx/l,2*e/l,nz/l);mIdent();mT(x,y+.03,z);mM3(_n3);mS(r,h,r);P(pr==null?SPH:pr,col,mat)}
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
function setCommon(p,T){const u=p.u;gl.uniform3fv(u.uSun,T.sun);gl.uniform3fv(u.uSunC,T.sunC);gl.uniform3fv(u.uAmb,T.amb);gl.uniform3fv(u.uFogC,T.fog);gl.uniform3f(u.uCam,CAM.x,CAM.y,CAM.z);
  gl.uniform1f(u.uFog,T.fogD);gl.uniform1f(u.uTaps,Q.taps);gl.uniform1f(u.uShT,1/SHD.size);gl.uniform1f(u.uEmis,T.emis);gl.uniform1f(u.uTime,(G.clock||0));gl.uniform1i(u.uSh,0);
  if(u.uVP)gl.uniformMatrix4fv(u.uVP,false,CAM.VP);if(u.uSVP)gl.uniformMatrix4fv(u.uSVP,false,CAM.SVP)}
function project(x,y,z){const m=CAM.VP,w=m[3]*x+m[7]*y+m[11]*z+m[15];if(w<=.01)return null;return[(m[0]*x+m[4]*y+m[8]*z+m[12])/w*.5*VIEW.w+VIEW.w/2,(1-(m[1]*x+m[5]*y+m[9]*z+m[13])/w)*.5*VIEW.h,w]}
function statAll(){return SB.map(b=>[0,b.n])}
// screen circles (drawing-buffer pixels) and depths of the animals, most important first: selected, yours, then the biggest on screen
const OCCU=new Float32Array(96);
function occPack(w,h){const m=CAM.VP,f=CAM.Pm[5]*.5*h,mx=Q.occ||12,minR=11*w/Math.max(1,VIEW.w),L=[];
  for(const o of SEE){const cw=m[3]*o.x+m[7]*o.y+m[11]*o.z+m[15];if(cw<=.1)continue;const r=o.r*f/cw;if(r<minR&&o.p<3)continue;
    const nx=(m[0]*o.x+m[4]*o.y+m[8]*o.z+m[12])/cw,ny=(m[1]*o.x+m[5]*o.y+m[9]*o.z+m[13])/cw,nz=(m[2]*o.x+m[6]*o.y+m[10]*o.z+m[14])/cw;
    if(nx<-1.25||nx>1.25||ny<-1.25||ny>1.25)continue;L.push([o.p*1e5+r,(nx*.5+.5)*w,(ny*.5+.5)*h,r,nz*.5+.5])}
  L.sort((a,b)=>b[0]-a[0]);const n=Math.min(L.length,mx,24);for(let i=0;i<n;i++)OCCU.set(L[i].slice(1),i*4);return n}
function render(dt){resize();const T=lightNow(),w=cv.width,h=cv.height,t=G.clock||0;dt=dt||.016;
  const cp=camPose();CAM.x=cp.x;CAM.y=cp.y;CAM.z=cp.z;let sx=0,sy=0;if(G.shake>0){sx=(Math.random()-.5)*G.shake*.6;sy=(Math.random()-.5)*G.shake*.6}
  m4look(CAM.V,CAM.x+sx,CAM.y+sy,CAM.z,CAM.tx,cp.ty,CAM.tz);m4persp(CAM.Pm,CAM.fov*PI/180,w/h,2,3000);m4mul(CAM.VP,CAM.Pm,CAM.V);m4inv(CAM.IVP,CAM.VP);
  if(!G.vegDirty&&Math.hypot(CAM.tx-vegX,CAM.tz-vegZ)>Math.max(CS*6,vegRange*.22))G.vegDirty=true;
  if(G.vegDirty&&!G.noVeg&&((G.clock||0)-vegAt>1.2||vegAt<0)){buildVeg();gcAt=-9}
  if(((G.clock||0)-gcAt>.35)&&(gcAt<0||Math.hypot(CAM.tx-gcX,CAM.tz-gcZ)>Math.max(4,gcR*.18)||Math.abs(CAM.dist-gcD)>gcD*.25))buildCover();
  for(let i=0;i<NPR;i++)DB[i].n=0;TB=DB;PT.n=0;skinWork(TEST?1e9:7);skinBegin();
  for(const c of G.cr)if(!c.dead){const dx=c.x-CAM.tx,dz=c.z-CAM.tz;if(dx*dx+dz*dz>(CAM.dist*1.5+30)**2)continue;
    const pr=project(c.x,Math.max(H(c.x,c.z),SEAL)+1,c.z);if(!pr||pr[0]<-160||pr[0]>VIEW.w+160||pr[1]<-120||pr[1]>VIEW.h+260)continue;poseCreature(c,t,dt)}
  const occN=occPack(w,h);drawMarkers(t);drawEffects(t,dt);uploadDyn();skinUpload();
  // shadow pass
  const hs=clamp(CAM.dist*.95,36,170),fx=CAM.tx,fz=CAM.tz,fy=cp.ty;
  m4look(CAM.SV,fx+T.sun[0]*400,fy+T.sun[1]*400,fz+T.sun[2]*400,fx,fy,fz);m4ortho(CAM.SP,-hs,hs,-hs,hs,20,900);m4mul(CAM.SVP,CAM.SP,CAM.SV);
  gl.bindFramebuffer(gl.FRAMEBUFFER,SHD.fbo);gl.viewport(0,0,SHD.size,SHD.size);gl.clearDepth(1);gl.clear(gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.disable(gl.CULL_FACE);gl.disable(gl.BLEND);
  gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(2,4);gl.useProgram(PG.depth);gl.uniformMatrix4fv(PG.depth.u.uSVP,false,CAM.SVP);drawPrims(statAll());drawSkins(true);gl.disable(gl.POLYGON_OFFSET_FILL);
  // main pass
  const tgt=postTarget(w,h);gl.bindFramebuffer(gl.FRAMEBUFFER,tgt);gl.viewport(0,0,w,h);gl.clearColor(.5,.6,.7,1);gl.clear(gl.DEPTH_BUFFER_BIT|gl.COLOR_BUFFER_BIT);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,SHD.tex);
  gl.depthFunc(gl.LEQUAL);gl.depthMask(false);gl.disable(gl.CULL_FACE);gl.useProgram(PG.sky);const us=PG.sky.u;gl.uniformMatrix4fv(us.uIVP,false,CAM.IVP);gl.uniform3fv(us.uSun,T.sun);gl.uniform3fv(us.uSunC,T.sunC);
  gl.uniform3fv(us.uZen,T.zen);gl.uniform3fv(us.uHor,T.hor);gl.uniform3fv(us.uFogC,T.fog);gl.uniform1f(us.uTime,t);gl.uniform1f(us.uAsh,clamp(ASH,0,1));gl.drawArrays(gl.TRIANGLES,0,3);
  gl.depthMask(true);gl.enable(gl.CULL_FACE);gl.cullFace(gl.BACK);
  gl.useProgram(PG.ter);setCommon(PG.ter,T);gl.uniform1f(PG.ter.u.uSea,SEAL);gl.bindVertexArray(TER.vao);gl.drawElements(gl.TRIANGLES,TER.n,gl.UNSIGNED_INT,0);
  gl.useProgram(PG.skin);setCommon(PG.skin,T);drawSkins(false);
  gl.disable(gl.CULL_FACE);gl.useProgram(PG.inst);setCommon(PG.inst,T);gl.uniform1f(PG.inst.u.uT,t);gl.uniform4fv(PG.inst.u.uOcc,OCCU);gl.uniform1i(PG.inst.u.uOccN,occN);drawPrims(statAll(),PG.inst.u.uSway);drawCover(PG.inst.u.uSway);
  // water, blended over the opaque scene
  gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);gl.useProgram(PG.wat);setCommon(PG.wat,T);const uw=PG.wat.u;
  gl.uniform1f(uw.uSea,SEAL);gl.uniform3fv(uw.uZen,T.zen);gl.uniform3fv(uw.uHor,T.hor);gl.uniform1f(uw.uIce,clamp(-CLIM.dT/8,0,1));
  gl.bindVertexArray(WAT.vao);gl.drawElements(gl.TRIANGLES,WAT.n,gl.UNSIGNED_INT,0);if(WAT.sk){gl.bindVertexArray(WAT.sk.vao);gl.drawElements(gl.TRIANGLES,WAT.sk.n,gl.UNSIGNED_INT,0)}
  if(PT.n){gl.useProgram(PG.part);setCommon(PG.part,T);const V=CAM.V;gl.uniform3f(PG.part.u.uR,V[0],V[4],V[8]);gl.uniform3f(PG.part.u.uU,V[1],V[5],V[9]);
    gl.bindVertexArray(PT.vao);gl.bindBuffer(gl.ARRAY_BUFFER,PT.buf);gl.bufferSubData(gl.ARRAY_BUFFER,0,PT.a,0,PT.n*8);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,PT.n)}
  gl.depthMask(true);gl.disable(gl.BLEND);gl.bindVertexArray(null);if(tgt)postFinish(w,h,T)}
// ---- ray picking against the terrain ----
function unproject(sx,sy,z){const x=sx/VIEW.w*2-1,y=1-sy/VIEW.h*2,m=CAM.IVP,v=[x,y,z,1],o=[0,0,0,0];for(let r=0;r<4;r++)o[r]=m[r]*v[0]+m[4+r]*v[1]+m[8+r]*v[2]+m[12+r]*v[3];return[o[0]/o[3],o[1]/o[3],o[2]/o[3]]}
function pickTile(sx,sy){const a=unproject(sx,sy,-1),b=unproject(sx,sy,1);let px=a[0],py=a[1],pz=a[2];const L=Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]),steps=900,dx=(b[0]-a[0])/steps,dy=(b[1]-a[1])/steps,dz=(b[2]-a[2])/steps;
  for(let i=0;i<steps;i++){const nx=px+dx,ny=py+dy,nz=pz+dz;if(nx>=0&&nx<=WS&&nz>=0&&nz<=WS&&ny<=Math.max(H(nx,nz),SEAL)){let lo=0,hi=1;for(let q=0;q<10;q++){const m=(lo+hi)/2,X=px+dx*m,Y=py+dy*m,Z=pz+dz*m;if(Y<=Math.max(H(X,Z),SEAL))hi=m;else lo=m}
      const X=px+dx*hi,Z=pz+dz*hi,i0=clamp((X/CS)|0,0,N-1),j0=clamp((Z/CS)|0,0,N-1);return{i:i0,j:j0,x:X,z:Z}}px=nx;py=ny;pz=nz}return null}

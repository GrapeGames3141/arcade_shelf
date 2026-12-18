// ===== pose: move each creature's bones, hand them to the GPU in a texture, draw the skins and their rigid extras =====
// Bone matrices are 3x4 affine, column major: 9 rotation values then the translation.
const MAXB=30;
const BT={tex:gl.createTexture(),rows:0,data:new Float32Array(0),n:0};
function btEnsure(rows){if(rows<=BT.rows)return;let r=Math.max(64,BT.rows);while(r<rows)r*=2;const d=new Float32Array(MAXB*12*r);d.set(BT.data.subarray(0,Math.min(BT.data.length,d.length)));BT.data=d;BT.rows=r;
  gl.bindTexture(gl.TEXTURE_2D,BT.tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,MAXB*3,r,0,gl.RGBA,gl.FLOAT,null);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)}
btEnsure(64);
function m34mul(o,oo,a,ao,b,bo){for(let c=0;c<4;c++){const x=b[bo+c*3],y=b[bo+c*3+1],z=b[bo+c*3+2],t=c===3?1:0;
  o[oo+c*3]=a[ao]*x+a[ao+3]*y+a[ao+6]*z+a[ao+9]*t;o[oo+c*3+1]=a[ao+1]*x+a[ao+4]*y+a[ao+7]*z+a[ao+10]*t;o[oo+c*3+2]=a[ao+2]*x+a[ao+5]*y+a[ao+8]*z+a[ao+11]*t}}
// rotate by yaw (Y), pitch (X), roll (Z) about the pivot p, then move by t
function boneLocal(o,oo,px,py,pz,tx,ty,tz,yaw,pit,rol){const cy=Math.cos(yaw),sy=Math.sin(yaw),cx=Math.cos(pit),sx=Math.sin(pit),cz=Math.cos(rol),sz=Math.sin(rol);
  const r00=cy*cz+sy*sx*sz,r01=-cy*sz+sy*sx*cz,r02=sy*cx,r10=cx*sz,r11=cx*cz,r12=-sx,r20=-sy*cz+cy*sx*sz,r21=sy*sz+cy*sx*cz,r22=cy*cx;
  o[oo]=r00;o[oo+1]=r10;o[oo+2]=r20;o[oo+3]=r01;o[oo+4]=r11;o[oo+5]=r21;o[oo+6]=r02;o[oo+7]=r12;o[oo+8]=r22;
  o[oo+9]=px+tx-(r00*px+r01*py+r02*pz);o[oo+10]=py+ty-(r10*px+r11*py+r12*pz);o[oo+11]=pz+tz-(r20*px+r21*py+r22*pz)}
const PM=new Float32Array(MAXB*12),WB=new Float32Array(MAXB*12),LOC=new Float32Array(12),WM=new Float32Array(12);
const LEGPH4=[PI*.5,PI*1.5,0,PI],LEGPH2=[0,PI];
// one creature: angles for every bone from what it is doing, then world matrices into the bone texture row
function poseBones(c,s,P,t,ph,m,row){const tt=t+c.id*1.37,f=s.f,spr=P.spr,fly=P.fly,up=P.up,nb=P.bones.length,swimB=P.n===0||s.water&&c.wet>.5;
  const herb=s.diet==='H',longN=f.nk>1.5,graze=fly?0:Math.pow(Math.max(0,Math.sin(tt*.31+c.id*1.7)),2)*(1-m)*(herb?1:.35)*(c.hit>0?0:1);
  const look=Math.sin(tt*.43+c.id)*.55*(1-m),lunge=c.hit>0?Math.pow(Math.max(0,Math.sin(tt*8.5)),2):0,br=Math.sin(tt*1.7);
  const spine=(spr*.3+.04)*m*Math.sin(ph)+(swimB?.16*Math.sin(tt*2.6):0),vert=s.form==='whale';
  const rate=s.form==='bat'?10:s.form==='ptero'?2.4:7.5,flapA=s.form==='ptero'?.12+.16*Math.max(0,Math.sin(tt*.5)):s.form==='bat'?.5:.42;
  for(let b=0;b<nb;b++){const B=P.bones[b],p=B.p;let yaw=0,pit=0,rol=0,tx=0,ty=0,tz=0;
    switch(B.kind){
    case'root':if(fly){ty=Math.sin(tt*2.2)*.06;pit=.05*Math.sin(tt*1.1)}else{ty=(P.n===2?.035:.018)*m*Math.abs(Math.sin(ph))+.006*br;rol=.06*spr*m*Math.sin(ph)}
      tz=lunge*.1;pit+=lunge*.05;if(swimB&&vert)pit+=.05*Math.sin(tt*2.4);break;
    case'hips':yaw=-spine*.8;break;
    case'chest':yaw=vert?0:spine;pit=-.012*br;break;
    case'neck':pit=graze*(longN?-.1:.3)+(P.n===2||fly?.06*Math.sin(2*ph)*m:0)+lunge*.14;yaw=look*.22-spine*.35;break;
    case'head':pit=graze*(longN?-.08:f.nk>0?.25:.32)+lunge*.16;yaw=look*.3-spine*.25;break;
    case'tail':{const i=B.i,w=Math.sin(tt*2.1+ph*.5-i*.7)*(.04+.025*i)*(1+1.5*m)+(i===0?-spine*.6:0);
      if(vert&&swimB)pit=Math.sin(tt*2.4-i*.8)*(.08+.05*i);else{yaw=w+(swimB?Math.sin(tt*3-i*.9)*(.09+.05*i):0);pit=P.n===2?.03*Math.sin(2*ph)*m:0}break}
    case'legU':{const ps=ph+(P.n===4?LEGPH4[B.leg]:LEGPH2[B.leg]||0),sd=B.side;
      if(fly){pit=.25}
      else if(swimB&&s.water){pit=-.5*Math.sin(tt*3+B.leg*1.3)}
      else if(spr>0){yaw=-sd*.55*Math.sin(ps)*m;rol=sd*.35*Math.max(0,Math.cos(ps))*m}
      else pit=-(P.n===2?.55:.42)*Math.sin(ps)*m;break}
    case'legL':{const ps=ph+(P.n===4?LEGPH4[B.leg]:LEGPH2[B.leg]||0),sd=B.side;
      if(fly)pit=-.35;else if(spr>0)rol=-sd*.3*Math.max(0,Math.cos(ps))*m;else pit=.7*Math.max(0,Math.cos(ps))*m*(B.front?.8:1);break}
    case'armU':{const sd=B.side;if(B.small)pit=.12*Math.sin(tt*1.3+sd);else if(sd<0&&s.f.f.includes('X'))pit=-.12+.05*Math.sin(tt*1.1);
      else pit=.4*Math.sin(ph+(sd>0?PI:0))*m+.04*Math.sin(tt*1.2+sd);rol=sd*.06;break}
    case'armL':pit=B.small?-.2:-.28-.25*m;break;
    case'wingI':{const sd=B.side;rol=sd*(.08+Math.sin(tt*rate)*flapA);yaw=sd*.05*Math.sin(tt*rate+1);break}
    case'wingO':{const sd=B.side;rol=sd*(.04+Math.sin(tt*rate-.7)*flapA*.55);break}
    case'flip':{const sd=B.side;rol=sd*.38*Math.sin(tt*2.2+(B.front?0:1.6));pit=.22*Math.cos(tt*2.2+(B.front?0:1.6));break}
    case'trunk':pit=.16*Math.sin(tt*1.2-B.i*.6)+graze*.12;yaw=.12*Math.sin(tt*.8-B.i*.5);break}
    boneLocal(LOC,0,p[0],p[1],p[2],tx,ty,tz,yaw,pit,rol);
    if(B.parent<0)PM.set(LOC,b*12);else m34mul(PM,b*12,PM,B.parent*12,LOC,0)}
  const d=BT.data,ro=row*MAXB*12;
  for(let b=0;b<nb;b++){m34mul(WB,b*12,WM,0,PM,b*12);const o=ro+b*12,q=b*12;
    d[o]=WB[q];d[o+1]=WB[q+3];d[o+2]=WB[q+6];d[o+3]=WB[q+9];d[o+4]=WB[q+1];d[o+5]=WB[q+4];d[o+6]=WB[q+7];d[o+7]=WB[q+10];d[o+8]=WB[q+2];d[o+9]=WB[q+5];d[o+10]=WB[q+8];d[o+11]=WB[q+11]}}
// the extras: world = bone world (3x4) x rest matrix (4x4)
function drawExtras(P,minSz){const M=MS.s[0];MS.d=0;MS.m=M;
  for(const a of P.acc){if(a.sz<minSz)continue;const q=a.bone*12,A=a.M;
    for(let c=0;c<4;c++){const x=A[c*4],y=A[c*4+1],z=A[c*4+2],w=A[c*4+3];
      M[c*4]=WB[q]*x+WB[q+3]*y+WB[q+6]*z+WB[q+9]*w;M[c*4+1]=WB[q+1]*x+WB[q+4]*y+WB[q+7]*z+WB[q+10]*w;M[c*4+2]=WB[q+2]*x+WB[q+5]*y+WB[q+8]*z+WB[q+11]*w;M[c*4+3]=w}
    P_(a.pr,a.col,a.mat)}}
const P_=(pr,c,m)=>P(pr,c,m);
// ---- instances: grouped by species and level of detail, one row of bone matrices each ----
const SKI={groups:new Map(),inst:new Float32Array(4*256),n:0};
const SEE=[];function skinBegin(){SKI.groups.clear();SKI.n=0;BT.n=0;SEE.length=0}
function skinAdd(si,lod,row,flash,sel){const key=si*3+lod;let g=SKI.groups.get(key);if(!g){g={si,lod,items:[]};SKI.groups.set(key,g)}g.items.push(row,flash,sel)}
function skinUpload(){let n=0;for(const g of SKI.groups.values())n+=g.items.length/3;if(SKI.inst.length<n*4){SKI.inst=new Float32Array(Math.max(n*4,SKI.inst.length*2))}
  let o=0;for(const g of SKI.groups.values()){g.start=o/4;for(let i=0;i<g.items.length;i+=3){SKI.inst[o++]=g.items[i];SKI.inst[o++]=g.items[i+1];SKI.inst[o++]=g.items[i+2];SKI.inst[o++]=0}g.count=g.items.length/3}
  SKI.n=n;if(n){gl.bindBuffer(gl.ARRAY_BUFFER,INSTBUF);gl.bufferData(gl.ARRAY_BUFFER,SKI.inst.subarray(0,n*4),gl.DYNAMIC_DRAW)}
  if(BT.n){gl.bindTexture(gl.TEXTURE_2D,BT.tex);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,MAXB*3,BT.n,gl.RGBA,gl.FLOAT,BT.data.subarray(0,MAXB*12*BT.n))}}
// ---- shaders ----
const SKIN_VS_HEAD=`#version 300 es
layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec4 aC;layout(location=3)in vec4 aB;layout(location=4)in vec4 aI;
uniform mat4 uVP,uSVP;uniform highp sampler2D uBones;
vec3 skinP(out vec3 n){int r=int(aI.x+.5),i0=int(aB.x+.5)*3,i1=int(aB.y+.5)*3;float w=aB.z;
 vec4 r0=texelFetch(uBones,ivec2(i0,r),0)*w+texelFetch(uBones,ivec2(i1,r),0)*(1.-w),r1=texelFetch(uBones,ivec2(i0+1,r),0)*w+texelFetch(uBones,ivec2(i1+1,r),0)*(1.-w),r2=texelFetch(uBones,ivec2(i0+2,r),0)*w+texelFetch(uBones,ivec2(i1+2,r),0)*(1.-w);
 vec4 p=vec4(aP,1.);n=vec3(dot(r0.xyz,aN),dot(r1.xyz,aN),dot(r2.xyz,aN));return vec3(dot(r0,p),dot(r1,p),dot(r2,p));}
`;
const VS_SKIN=SKIN_VS_HEAD+`out vec3 vW,vN,vL,vR,vS,vX;out vec4 vC;
void main(){vec3 n,w=skinP(n);vW=w;vN=n;vL=aP;vR=aN;vC=aC;vX=vec3(aB.w,aI.y,aI.z);vec4 s=uSVP*vec4(w,1.);vS=s.xyz*.5+.5;gl_Position=uVP*vec4(w,1.);}`;
const VS_SKIN_D=SKIN_VS_HEAD+`void main(){vec3 n,w=skinP(n);gl_Position=uSVP*vec4(w,1.);}`;
const FS_SKIN=`#version 300 es
`+GLSL_COMMON+`
in vec3 vW,vN,vL,vR,vS,vX;in vec4 vC;out vec4 o;
void main(){vec3 N=normalize(vN),alb=vC.rgb;float m=vC.a,ao=vX.x,spec=.07,gs=18.;
 alb*=mix(1.16,.82,smoothstep(-.55,.8,vR.y));                       // paler belly, darker back
 if(m>5.5){float pt=fract(m)*4.;vec3 q=vL*5.;float nA=n3(q+vC.rgb*37.),k;
  if(pt<.5)k=mix(.8,1.08,smoothstep(.3,.72,nA));                      // mottled
  else if(pt<1.5)k=mix(.6,1.05,smoothstep(.36,.5,n3(q*1.7+3.)));       // spotted
  else if(pt<2.5)k=mix(.66,1.06,smoothstep(-.25,.25,sin(vL.z*11.+nA*3.)));   // banded
  else k=mix(.84,1.06,n3(vL*19.));                                     // fine scales
  alb*=k*(.92+.16*n3(vL*46.));spec=m>6.9?.5:.14;gs=m>6.9?56.:26.;}
 else if(m>3.5&&m<4.5){alb*=.8+.32*n3(vL*vec3(36.,10.,36.));spec=.03;}   // fur and feathers
 else if(m>4.5&&m<5.5){spec=.9;gs=90.;}
 else if(m>2.5&&m<3.5){alb*=.86+.2*n3(vL*9.);spec=.18;}
 float sh=shadow(vS,dot(N,uSun))*cloud(vW);vec3 V=normalize(uCam-vW),Hh=normalize(uSun+V);
 float wrap=clamp((dot(N,uSun)+.3)/1.3,0.,1.);
 vec3 c=alb*(uAmb*(.5+.5*N.y)*ao+uSunC*wrap*sh*(.55+.45*ao));
 c+=uSunC*spec*sh*pow(max(dot(N,Hh),0.),gs)*(gs/40.);
 float rim=pow(1.-max(dot(N,V),0.),3.);c+=rim*(uAmb*.22*ao+vec3(1.,.86,.3)*vX.z);
 c=mix(c,vec3(.95,.18,.1),vX.y*.4);
 o=vec4(fin(c,vW),1.);}`;
PG.skin=mkProg(VS_SKIN,FS_SKIN);PG.skinD=mkProg(VS_SKIN_D,FS_DEPTH);
function drawSkins(depth){if(!SKI.n)return;const p=depth?PG.skinD:PG.skin;gl.useProgram(p);
  gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,BT.tex);gl.uniform1i(p.u.uBones,1);gl.activeTexture(gl.TEXTURE0);
  if(depth)gl.uniformMatrix4fv(p.u.uSVP,false,CAM.SVP);
  for(const g of SKI.groups.values()){const sk=SKIN[g.si],l=sk&&sk.lods[g.lod];if(!l)continue;gl.bindVertexArray(l.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER,INSTBUF);gl.vertexAttribPointer(4,4,gl.FLOAT,false,16,g.start*16);gl.drawElementsInstanced(gl.TRIANGLES,l.n,l.it,0,g.count)}
  gl.bindVertexArray(null)}
// ---- one creature on the map ----
const _tilt=[0,0];
function slopeTilt(x,z,rh){const e=CS*.35,fx=Math.sin(rh),fz=Math.cos(rh),lx=Math.cos(rh),lz=-Math.sin(rh);
  _tilt[0]=-Math.atan((H(x+fx*e,z+fz*e)-H(x-fx*e,z-fz*e))/(2*e))*.7;_tilt[1]=Math.atan((H(x+lx*e,z+lz*e)-H(x-lx*e,z-lz*e))/(2*e))*.7;return _tilt}
function worldMat(x,y,z,rh,tp,tr,k){boneLocal(WM,0,0,0,0,x,y,z,rh,tp,tr);for(let i=0;i<9;i++)WM[i]*=k}
function lodFor(P,k,x,y,z){const d=Math.hypot(x-CAM.x,y-CAM.y,z-CAM.z),px=k*P.size/Math.max(d,1)*VIEW.h/(2*Math.tan(CAM.fov*PI/360));return px>60?0:px>18?1:2}
function bestLOD(sk,want){for(let l=want;l<3;l++)if(sk.lods[l])return l;for(let l=want-1;l>=0;l--)if(sk.lods[l])return l;return-1}
function poseCreature(c,t,dt){const s=SP[c.sp],cl=G.clades[c.cl],sk=skinOf(s),P=sk.P,tgt=c.mp>0?Math.atan2(c.ni-c.i,c.nj-c.j):c.hd;
  let da=tgt-(c.rh==null?tgt:c.rh);da=Math.atan2(Math.sin(da),Math.cos(da));c.rh=(c.rh==null?tgt:c.rh)+da*Math.min(1,dt*5);
  // the drawn position eases toward the simulated one, so walking is smooth at every game speed
  if(c.rx==null||Math.hypot(c.x-c.rx,c.z-c.rz)>CS*3){c.rx=c.x;c.rz=c.z}else{const e=Math.min(1,dt*6);c.rx+=(c.x-c.rx)*e;c.rz+=(c.z-c.rz)*e}
  const mv=Math.hypot(c.x-c.rx,c.z-c.rz)>.05?1:0;c.gm=(c.gm||0)+(mv-(c.gm||0))*Math.min(1,dt*5);if(c.gm>.02)c.ph+=dt*(3.2+s.spd*.8)*c.gm*(P.up||P.n===2?1.15:1);
  const k=CS*(.46+.042*s.size)/P.len,x=c.rx,z=c.rz,y=groundY(c,s,x,z),sel=G.sel===c;c.wet=y<SEAL-.15?1:0;c.th=k*P.top;
  // dust where it walks on dry ground, ripples where it swims
  if(c.gm>.5&&Math.random()<dt*3*Q.parts){const b=CB[c.j*N+c.i];if(c.wet||b<=B.SHAL)ptPut(x+(Math.random()-.5)*k*.6,SEAL+.08,z+(Math.random()-.5)*k*.6,.22*k,.85,.92,.95,.35);
    else if(b===B.DESERT||b===B.PLAINS||b===B.TUNDRA)ptPut(x+(Math.random()-.5)*k*.5,y+.15,z+(Math.random()-.5)*k*.5,.28*k,.62,.55,.42,.3)}
  const tl=P.up||P.n===2||P.fly||P.n===0?_tilt.fill(0):slopeTilt(x,z,c.rh),lod=bestLOD(sk,lodFor(P,k,x,y,z));if(lod<0)return;
  // the animal, and a youngster beside it when the population is close to splitting
  for(let q=0;q<(c.pop>.72&&CAM.dist<170?2:1);q++){let px=x,pz=z,kk=k,ph=c.ph,rh=c.rh;
    if(q){const ca=Math.cos(c.rh),sa=Math.sin(c.rh),ox=CS*.32,oz=-CS*.24;px=x+ox*ca+oz*sa;pz=z-ox*sa+oz*ca;kk=k*.52;ph=c.ph*1.25+2;rh=c.rh+.45}
    btEnsure(BT.n+1);worldMat(px,q?groundY(c,s,px,pz):y,pz,rh,tl[0],tl[1],kk);poseBones(c,s,P,t,ph,c.gm,BT.n);
    const ql=bestLOD(sk,q?Math.min(2,lod+1):lod);skinAdd(s.idx,ql,BT.n,c.hit>0?Math.min(1,c.hit*2.5):0,sel&&!q?1:0);BT.n++;
    if(ql<2)drawExtras(P,ql===0?0:P.size*.07);else if(P.fly)drawExtras(P,P.size*.2)}
  // a ring in the clade colour under it, brighter when it is selected
  if(sel)groundDisc(x,z,CS*.52+.12*Math.sin(t*5),.06,[1,.88,.3],2,RING);groundDisc(x,z,CS*.42,.04,cl.col.map(v=>v*.85),2,RING);
  SEE.push({x,y:y+c.th*.45,z,r:Math.max(CS*.58,k*P.len*.62,c.th*.7),p:sel?3:c.cl===0?2:1});
  if(c.hit>0&&Math.random()<.3)ptPut(x+(Math.random()-.5)*2,y+1,z+(Math.random()-.5)*2,.22,1,.25,.2,.8)}

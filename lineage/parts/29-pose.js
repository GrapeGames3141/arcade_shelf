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
      else if(spr>.5){yaw=-sd*.55*Math.sin(ps)*m;rol=sd*.35*Math.max(0,Math.cos(ps))*m}
      else pit=-(P.n===2?.55:.42)*Math.sin(ps)*m;break}
    case'legL':{const ps=ph+(P.n===4?LEGPH4[B.leg]:LEGPH2[B.leg]||0),sd=B.side;
      if(fly)pit=-.35;else if(spr>.5)rol=-sd*.3*Math.max(0,Math.cos(ps))*m;else pit=(B.front?-.62:.7)*Math.max(0,Math.cos(ps))*m;break}
    case'legF':{const ps=ph+(P.n===4?LEGPH4[B.leg]:LEGPH2[B.leg]||0),sw=Math.max(0,Math.cos(ps))*m,st_=Math.max(0,-Math.cos(ps))*m;if(!fly&&spr<=.5)pit=(P.n===2?.55:.42)*Math.sin(ps)*m*.75+(B.front?1.0:-.35)*sw-.1*st_;else if(spr>.5)rol=0;break}
    case'armU':{const sd=B.side;if(B.small)pit=.12*Math.sin(tt*1.3+sd);else if(sd<0&&s.sap)pit=-.12+.05*Math.sin(tt*1.1);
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
// ---- instances: grouped by species and level of detail, one row of bone matrices each ----
const SKI={groups:new Map(),inst:new Float32Array(4*256),n:0};
const SEE=[];function skinBegin(){SKI.groups.clear();SKI.n=0;BT.n=0;SEE.length=0}
function skinAdd(si,lod,row,flash,sel,ds){const key=si*3+lod;let g=SKI.groups.get(key);if(!g){g={si,lod,items:[]};SKI.groups.set(key,g)}g.items.push(row,flash,sel,ds)}
function skinUpload(){let n=0;for(const g of SKI.groups.values())n+=g.items.length/4;if(SKI.inst.length<n*4){SKI.inst=new Float32Array(Math.max(n*4,SKI.inst.length*2))}
  let o=0;for(const g of SKI.groups.values()){g.start=o/4;for(let i=0;i<g.items.length;i++)SKI.inst[o++]=g.items[i];g.count=g.items.length/4}
  SKI.n=n;if(n){gl.bindBuffer(gl.ARRAY_BUFFER,INSTBUF);gl.bufferData(gl.ARRAY_BUFFER,SKI.inst.subarray(0,n*4),gl.DYNAMIC_DRAW)}
  if(BT.n){gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,BT.tex);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,MAXB*3,BT.n,gl.RGBA,gl.FLOAT,BT.data.subarray(0,MAXB*12*BT.n));gl.activeTexture(gl.TEXTURE0)}}
// ---- shaders ----
// Instance: bone row, hit flash, selected, detail scale (bigger animals have finer scales and hair for their size)
const SKIN_VS_HEAD=`#version 300 es
layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec4 aC;layout(location=3)in vec4 aB;layout(location=4)in vec4 aI;layout(location=5)in vec2 aF;
uniform mat4 uVP,uSVP;uniform highp sampler2D uBones;uniform float uShell,uHair;
mat3 gM;vec3 skinP(vec3 q){int r=int(aI.x+.5),i0=int(aB.x+.5)*3,i1=int(aB.y+.5)*3;float w=aB.z;
 vec4 r0=texelFetch(uBones,ivec2(i0,r),0)*w+texelFetch(uBones,ivec2(i1,r),0)*(1.-w),r1=texelFetch(uBones,ivec2(i0+1,r),0)*w+texelFetch(uBones,ivec2(i1+1,r),0)*(1.-w),r2=texelFetch(uBones,ivec2(i0+2,r),0)*w+texelFetch(uBones,ivec2(i1+2,r),0)*(1.-w);
 vec4 p=vec4(q,1.);gM=mat3(r0.x,r1.x,r2.x,r0.y,r1.y,r2.y,r0.z,r1.z,r2.z);return vec3(dot(r0,p),dot(r1,p),dot(r2,p));}
`;
const VS_SKIN=SKIN_VS_HEAD+`out vec3 vW,vN,vL,vR,vS,vX,vAx,vAz;out vec4 vC;out vec3 vF;
void main(){vec3 q=aP;if(uShell>0.){float l=uHair*aF.y;vec3 lie=aF.x>.5?vec3(0.,-1.,-.25):vec3(0.,-.35,-1.);lie=normalize(lie-aN*dot(lie,aN)*.9+1e-4);q+=(aN*.75+lie*uShell*.95)*l*uShell;}
 vec3 w=skinP(q);vW=w;vN=gM*aN;vL=aP;vR=aN;vC=aC;vX=vec3(aB.w,aI.y,aI.z);vF=vec3(aF,aI.w);vAx=normalize(gM[0]);vAz=normalize(gM[2]);vec4 s=uSVP*vec4(w,1.);vS=s.xyz*.5+.5;gl_Position=uVP*vec4(w,1.);}`;
const VS_SKIN_D=SKIN_VS_HEAD+`void main(){vec3 w=skinP(aP);gl_Position=uSVP*vec4(w,1.);}`;
// materials: 0 bare skin, 3 horn and bone plate, 4 fur, 4.5 feathers, 5 glossy (eyes, teeth, beaks), 6.x small scales, 7.x wet skin, 8.x wrinkled hide.
// the fraction of 6, 7 and 8 picks the pattern: mottled, spotted, banded, plain
const FS_SKIN=`#version 300 es
`+GLSL_COMMON+`
uniform sampler2DArray uSurfN;uniform float uShell,uHair,uPat;in vec3 vW,vN,vL,vR,vS,vX,vAx,vAz,vF;in vec4 vC;out vec4 o;
vec3 gW;float gH;
// a surface texture laid on from three sides in the animal's own space, so it stays put as the body bends
vec3 tri(float L,float sc,float sm){vec3 q=vL*sc;vec2 ux=vF.x>.5?q.zy:q.yz;vec4 a=texture(uSurfN,vec3(ux,L)),b=texture(uSurfN,vec3(q.xz,L)),c=texture(uSurfN,vec3(q.xy,L));
 vec2 da=a.xy*2.-1.,db=b.xy*2.-1.,dc=c.xy*2.-1.;gH=a.b*gW.x+b.b*gW.y+c.b*gW.z;vec3 d=(vF.x>.5?vec3(0.,da.y,da.x):vec3(0.,da.x,da.y))*gW.x+vec3(db.x,0.,db.y)*gW.y+vec3(dc.x,dc.y,0.)*gW.z;return d*sm;}
void main(){vec3 N=normalize(vN),V=normalize(uCam-vW),alb=lin(vC.rgb),AY=normalize(cross(vAz,vAx));float m=vC.a,ao=vX.x,rough=.75,f0=.035,ds=vF.z;gW=pow(abs(vR),vec3(5.));gW/=gW.x+gW.y+gW.z;vec3 d=vec3(0.);float sss=0.;
 bool body=m>3.5&&m<4.9||m>5.5||m<.5;
 if(uShell>0.){ // one layer of the coat: a strand reaches this layer if its length allows
  if(m<3.9||m>4.3||vF.y<.05)discard;vec3 qf=vL*(vF.x>.5?vec3(1.,.4,1.):vec3(1.,1.,.4));float fr=clamp(4.6/uHair,70.,170.),st=n3(qf*fr)*.7+n3(qf*fr*1.9+7.)*.4;float cl=n3(vL*ds*9.);if(st<uShell*.9+.1-cl*.14)discard;ao*=.5+.5*uShell;alb*=.7+.5*uShell;}
 if(body){float up=vR.y,k=1.;alb=mix(alb,mix(alb*1.9,vec3(dot(alb,vec3(.34))*1.9),.35),smoothstep(-.1,-.85,up)*.75);alb*=mix(1.,.74,smoothstep(.35,.95,up));   // pale belly, darker back
  float pt=fract(m)*4.,nA=n3(vL*3.1+uPat*31.),nB=n3(vL*8.7+uPat*17.),bk=smoothstep(-.75,.1,up);
  if(m>5.5){if(pt<.5)k=mix(.62,1.14,smoothstep(.3,.7,nA*.6+nB*.4));else if(pt<1.5)k=mix(.48,1.1,smoothstep(.43,.57,nA*.55+n3(vL*5.6+uPat*9.)*.45));
   else if(pt<2.5)k=mix(.52,1.1,smoothstep(-.4,.45,sin(vL.z*13.+vL.y*2.+(nA-.5)*4.)+(nB-.5)*1.5));else k=.86+.26*nA;}
  else if(m>3.5){k=.82+.34*nA;if(uPat>.62&&uPat<.8)k*=mix(.42,1.05,smoothstep(-.1,.35,sin(vL.z*11.+(nA-.5)*3.)+(nB-.5)));else if(uPat>.8)k*=mix(.5,1.05,smoothstep(.42,.54,n3(vL*7.+uPat*5.)));}
  else k=.94+.12*nA;
  alb*=mix(1.,k,bk);alb*=.94+.12*nB;}
 if(m<.5){d=tri(13.,ds*2.4,.12);rough=.55;sss=.25;}
 else if(m<3.5){d=tri(13.,ds*.9,.45);alb*=.55+.75*gH;rough=.6;f0=.045;}
 else if(m<4.3){d=tri(14.,ds*2.4,.5);alb*=.72+.5*gH;rough=.8;f0=.02;sss=.1;}
 else if(m<4.9){d=tri(15.,ds*2.1,.4);alb*=.78+.38*gH;rough=.62;f0=.03;sss=.12;}
 else if(m<5.5){rough=.12;f0=.05;}
 else if(m<6.9){d=tri(12.,ds*1.7,.42);float h1=gH;alb*=.7+.5*h1;vec3 e=tri(13.,ds*1.0,.22);d+=e;rough=mix(.72,.5,h1);f0=.045;}
 else if(m<7.9){d=tri(13.,ds*1.5,.26);alb*=.75+.4*gH;rough=.3;f0=.05;sss=.15;}
 else{d=tri(13.,ds*1.35,.5);float h1=gH;alb*=.66+.55*h1;vec3 e=tri(12.,ds*2.6,.22);d+=e;alb*=.85+.25*gH;rough=.78;}
 float near=1.-smoothstep(60.,150.,length(uCam-vW));vec3 dw=vAx*d.x+AY*d.y+vAz*d.z;N=normalize(N+(dw-N*dot(dw,N))*mix(.25,1.,near));
 // light bounces about in hide and fur, so a shadow on an animal is never as black or as sharp as one on the ground
 float sh=mix(m<4.4?.36:.24,1.,shadow(vS,dot(N,uSun)))*cloud(vW);if(vW.y<uSea+.25&&m>5.5)rough=min(rough,.35);
 vec3 c=lit(alb,N,V,rough,f0,sh,ao);c+=alb*uSunC*sss*sh*clamp(dot(N,uSun)*.5+.5,0.,1.)*vec3(1.2,.75,.55);c+=alb*alb*uSunC*.075*ao;
 if(m>3.9&&m<4.3){float rm=pow(1.-max(dot(N,V),0.),3.);c+=(skyAmb(N)*.5+uSunC*sh*max(dot(-V,uSun)*.6+.4,0.)*.35)*rm*alb*1.6*ao;}
 float rim=pow(1.-max(dot(normalize(vN),V),0.),3.);c+=rim*vec3(1.6,1.25,.35)*vX.z*.8;c=mix(c,vec3(1.1,.1,.05),vX.y*.4);
 o=vec4(fin(c,vW),1.);}`;
PG.skin=mkProg(VS_SKIN,FS_SKIN);PG.skinD=mkProg(VS_SKIN_D,FS_DEPTH);
function skinGroups(p,fn){for(const g of SKI.groups.values()){const sk=SKIN[g.si],l=sk&&sk.lods[g.lod];if(!l||fn&&!fn(g))continue;gl.bindVertexArray(l.vao);if(p.u.uPat)gl.uniform1f(p.u.uPat,hash2(g.si*5.3,1.9));
    gl.bindBuffer(gl.ARRAY_BUFFER,INSTBUF);gl.vertexAttribPointer(4,4,gl.FLOAT,false,16,g.start*16);gl.drawElementsInstanced(gl.TRIANGLES,l.n,l.it,0,g.count)}}
function drawSkins(depth){if(!SKI.n)return;const p=depth?PG.skinD:PG.skin;gl.useProgram(p);gl.uniform1i(p.u.uBones,1);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,BT.tex);gl.activeTexture(gl.TEXTURE0);
  if(p.u.uShell){gl.uniform1f(p.u.uShell,0);gl.uniform1f(p.u.uHair,0)}if(depth)gl.uniformMatrix4fv(p.u.uSVP,false,CAM.SVP);skinGroups(p);gl.bindVertexArray(null)}
// fur: the skin drawn again as a stack of thin shells with more and more strands missing
function drawFur(T){const n=Q.fur|0;if(!n||!SKI.n)return;const p=PG.skin;gl.useProgram(p);const H_=g=>{const s=SP[g.si];return g.lod===0&&(s.fur||s.form==='human')};let any=false;for(const g of SKI.groups.values())if(H_(g))any=true;if(!any)return;
  for(let i=1;i<=n;i++){gl.uniform1f(p.u.uShell,i/n);skinGroups(p,g=>{if(!H_(g))return false;gl.uniform1f(p.u.uHair,SKIN[g.si].P.hair||.04);return true})}gl.uniform1f(p.u.uShell,0);gl.bindVertexArray(null)}
// ---- one creature on the map ----
const _tilt=[0,0];
function slopeTilt(x,z,rh){const e=CS*.35,fx=Math.sin(rh),fz=Math.cos(rh),lx=Math.cos(rh),lz=-Math.sin(rh);
  _tilt[0]=-Math.atan((H(x+fx*e,z+fz*e)-H(x-fx*e,z-fz*e))/(2*e))*.7;_tilt[1]=Math.atan((H(x+lx*e,z+lz*e)-H(x-lx*e,z-lz*e))/(2*e))*.7;return _tilt}
function worldMat(x,y,z,rh,tp,tr,k){boneLocal(WM,0,0,0,0,x,y,z,rh,tp,tr);for(let i=0;i<9;i++)WM[i]*=k}
function lodFor(P,k,x,y,z){const d=Math.hypot(x-CAM.x,y-CAM.y,z-CAM.z),px=k*P.size/Math.max(d,1)*VIEW.h/(2*Math.tan(CAM.fov*PI/360));return px>(Q.name==='MAX'?40:64)?0:px>20?1:2}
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
    const ql=bestLOD(sk,q?Math.min(2,lod+1):lod);skinAdd(s.idx,ql,BT.n,c.hit>0?Math.min(1,c.hit*2.5):0,sel&&!q?1:0,.62+.16*s.size);BT.n++}
  // a ring in the clade colour under it, brighter when it is selected
  if(!G.cine&&G.state!=='menu'){if(sel)groundDisc(x,z,CS*.5+.1*Math.sin(t*4),.03,[.5,.42,.12],2,RING);groundDisc(x,z,CS*.42,.02,cl.col.map(v=>v*.42),2,RING)}
  SEE.push({x,y:y+c.th*.45,z,r:Math.max(CS*.58,k*P.len*.62,c.th*.7),p:sel?3:c.cl===0?2:1});
  if(c.hit>0&&Math.random()<.3)ptPut(x+(Math.random()-.5)*2,y+1,z+(Math.random()-.5)*2,.22,1,.25,.2,.8)}

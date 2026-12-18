// ===== terrain, water and sky programs and meshes =====
const VS_TER=`#version 300 es
layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec3 aC;layout(location=3)in vec4 aM;layout(location=4)in float aO;
uniform mat4 uVP,uSVP;out vec3 vW,vN,vC,vS;out vec4 vM;out float vO;
void main(){vW=aP;vN=aN;vC=aC;vM=aM;vO=aO;vec4 s=uSVP*vec4(aP,1.);vS=s.xyz*.5+.5;gl_Position=uVP*vec4(aP,1.);}`;
// ground: the tile colour, broken up by noise at three scales; slopes turn to rock, low ground to sand, and the
// material weights (sand, mud, leaf litter, snow) add their own texture. Under water: sunlight caustics in the shallows
const FS_TER=`#version 300 es
`+GLSL_COMMON+`
uniform float uSea;in vec3 vW,vN,vC,vS;in vec4 vM;in float vO;out vec4 o;
void main(){vec3 N=normalize(vN),q=vW;float dist=length(uCam-vW),near=1.-smoothstep(12.,90.,dist),near2=1.-smoothstep(6.,40.,dist);
 float n1=n3(q*.55),n2=n3(q*3.7),fine=n3(q*vec3(9.,3.,9.)),big=n3(q*.09+3.),grain=n3(q*17.);
 N=normalize(N+(vec3(n3(q*2.3),0.,n3(q*2.3+7.))-.5)*.3*near+(vec3(n3(q*.6+2.),0.,n3(q*.6+9.))-.5)*.14);
 vec3 alb=vC;float veg=clamp((vC.g-max(vC.r,vC.b))*7.,0.,1.),spec=.05;
 alb*=.8+.4*n1;alb=mix(alb,alb*vec3(1.14,1.04,.78),smoothstep(.45,.8,big)*veg);alb=mix(alb,alb*vec3(.7,.86,.72),smoothstep(.55,.2,big)*veg);
 alb*=.9+.2*n2;alb*=1.-.1*near*veg*smoothstep(.3,.8,fine);alb*=1.+(grain-.5)*.16*near2;
 // grass streaks on open green ground
 alb*=1.+(n3(q*vec3(1.2,1.,6.))-.5)*.12*veg*(1.-vM.z);
 // leaf litter on forest floors: brown drifts and darker hollows
 float lit=vM.z*smoothstep(.38,.7,n3(q*.8+5.));alb=mix(alb,vec3(.3,.24,.15)*(.75+.5*n3(q*2.7)),lit*.55);alb*=1.-vM.z*.12*smoothstep(.5,.2,n3(q*1.6+8.));
 // sand ripples
 float rip=sin(q.x*2.1+q.z*1.2+n3(q*.45)*5.);alb=mix(alb,alb*(.9+.12*rip),vM.x*.9);alb=mix(alb,alb*vec3(1.05,1.,.92)*(.92+.16*grain),vM.x*.5);
 // mud and standing water in swamps
 float pud=smoothstep(.6,.68,n3(q*.32+11.))*vM.y;alb=mix(alb,alb*vec3(.62,.6,.5),vM.y*.45);alb=mix(alb,vec3(.13,.16,.14),pud*.7);spec+=pud*.7+vM.y*.08;N=normalize(mix(N,vec3(0.,1.,0.),pud));
 float slope=1.-N.y,rock=smoothstep(.26,.48,slope+(n1-.5)*.22+(n2-.5)*.1),ice=smoothstep(.8,.9,(vC.b+vC.g+vC.r)/3.);
 vec3 rc=vec3(.43,.39,.35)*(.7+.6*n3(q*1.1))*(.8+.4*n3(q*vec3(.3,2.4,.3)))*(.88+.12*sin(vW.y*3.+n1*4.));
 alb=mix(alb,rc,rock*(1.-ice*.7));
 // snow lies on the flatter ground
 float sn=vM.w*smoothstep(.35,.62,N.y+(n3(q*.7)-.5)*.35);alb=mix(alb,vec3(.92,.94,.98)*(.94+.08*grain),sn);spec+=sn*.25;
 float hs=vW.y-uSea,sand=smoothstep(.6,-.25,hs+(n2-.5)*.4);
 alb=mix(alb,vec3(.68,.6,.43)*(.85+.3*n2),sand);alb*=mix(1.,.6,smoothstep(.14,-.3,hs));
 float sh=shadow(vS,dot(N,uSun))*cloud(vW);
 vec3 c=shade(alb,N,vW,sh,spec+ice*.3)*(.55+.45*vO);
 // caustics: bright wavering lines on the sea floor, fading with depth
 if(hs<0.){float t=uTime*.55;vec2 p=q.xz*1.35;float c1=abs(n3(vec3(p,t))-.5),c2=abs(n3(vec3(p*1.3+4.,t*1.2+2.))-.5),ca=pow(1.-min(c1,c2)*2.,7.);
  c+=uSunC*ca*.42*smoothstep(-4.,-.1,hs)*sh;}
 o=vec4(fin(c,vW),1.);}`;
const VS_WAT=`#version 300 es
layout(location=0)in vec3 aP;uniform mat4 uVP;uniform float uSea;out vec3 vW;out float vD;
void main(){vW=vec3(aP.x,uSea,aP.z);vD=uSea-aP.y;gl_Position=uVP*vec4(vW,1.);}`;
const FS_WAT=`#version 300 es
`+GLSL_COMMON+`
uniform vec3 uZen,uHor;uniform float uIce;in vec3 vW;in float vD;out vec4 o;
float wh(vec2 q){float t=uTime;return n3(vec3(q*.42+vec2(t*.16,t*.07),t*.11))*.55+n3(vec3(q*1.1-vec2(t*.22,0.),t*.23))*.27+n3(vec3(q*2.6,t*.4))*.12+n3(vec3(q*6.,t*.9))*.06;}
void main(){vec2 p=vW.xz;float e=.1,h0=wh(p),dist=length(uCam-vW),k=1.2*mix(1.,.45,smoothstep(40.,260.,dist));
 vec3 N=normalize(vec3(-(wh(p+vec2(e,0.))-h0)*k/e*.45,1.,-(wh(p+vec2(0.,e))-h0)*k/e*.45));
 vec3 V=normalize(uCam-vW);float f=.025+.9*pow(1.-max(dot(N,V),0.),5.);
 float dd=max(vD,0.),cl=cloud(vW);vec3 shal=vec3(.2,.66,.6),mid=vec3(.05,.32,.42),deep=vec3(.015,.1,.22);
 vec3 body=mix(mix(shal,mid,smoothstep(0.,2.5,dd)),deep,smoothstep(2.,9.,dd))*(uAmb*.55+uSunC*.42*cl);
 body+=uSunC*vec3(.05,.12,.1)*smoothstep(.55,.85,h0)*(1.-smoothstep(0.,4.,dd));   // light through the crests
 vec3 R=reflect(-V,N);vec3 sky=mix(uHor,uZen,clamp(R.y*1.3,0.,1.));
 vec3 c=mix(body,sky*(.75+.25*cl),f);
 float sp=max(dot(R,uSun),0.);c+=uSunC*(pow(sp,220.)*2.6+pow(sp,1600.)*smoothstep(.55,.75,n3(vec3(p*4.,uTime*2.)))*14.)*cl;
 // foam: a ragged edge at the shore and lines of surf rolling in
 float rag=n3(vec3(p*2.2,uTime*.5));
 float edge=smoothstep(.35,.0,dd+(rag-.5)*.35);
 float surf=smoothstep(.62,.95,sin(dd*4.2-uTime*1.7+n3(vec3(p*.35,1.))*5.))*smoothstep(1.6,.25,dd)*smoothstep(.35,.6,rag+.2);
 float foam=clamp(edge*.85+surf*.55,0.,1.);c=mix(c,vec3(.92,.96,.97)*(uAmb*.55+uSunC*.5*cl),foam);
 float a=clamp(1.-exp(-dd*1.1),0.,1.)*.92+.08;a=max(a,foam*.9);
 o=vec4(fin(c,vW),a);}`;
const VS_SKY=`#version 300 es
uniform mat4 uIVP;out vec3 vD;
void main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2))*2.-1.;vec4 a=uIVP*vec4(p,1.,1.),b=uIVP*vec4(p,-1.,1.);vD=a.xyz/a.w-b.xyz/b.w;gl_Position=vec4(p,.9999,1.);}`;
const FS_SKY=`#version 300 es
precision highp float;uniform vec3 uSun,uSunC,uZen,uHor,uFogC;uniform float uTime,uAsh;in vec3 vD;out vec4 o;
`+GLSL_NOISE+`
float fb2(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*n3(vec3(p,1.));p=p*2.1+3.;a*=.5;}return s;}
void main(){vec3 d=normalize(vD);
 vec3 c=mix(uHor,uZen,pow(clamp(d.y*1.4+.02,0.,1.),.5));
 float sd=max(dot(d,uSun),0.);c+=uSunC*(smoothstep(.9994,.9998,sd)*3.5+pow(sd,90.)*.5+pow(sd,8.)*.14)*(1.-uAsh*.8);
 if(d.y>.005){vec2 p=d.xz/(d.y+.12)*1.1+uTime*.004;float cl=fb2(p);vec3 cc=mix(uHor,vec3(1.),.6)+uSunC*.2;cc=mix(cc,uHor*.6,uAsh);
  c=mix(c,cc,smoothstep(.5,.78,cl+uAsh*.25)*smoothstep(.005,.2,d.y)*.75);}
 c=mix(c,uFogC,smoothstep(.06,-.06,d.y/max(length(d.xz),1e-4)));
 o=vec4(c*(1.+c/2.4)/(1.+c)*1.24,1.);}`;
PG.ter=mkProg(VS_TER,FS_TER);PG.wat=mkProg(VS_WAT,FS_WAT);PG.sky=mkProg(VS_SKY,FS_SKY);

// ---- terrain mesh (static position+normal, dynamic colour) and water mesh ----
const TER={vao:gl.createVertexArray(),vb:gl.createBuffer(),cb:gl.createBuffer(),mb:gl.createBuffer(),ab:gl.createBuffer(),ib:gl.createBuffer(),n:0};
const WAT={vao:gl.createVertexArray(),vb:gl.createBuffer(),ib:gl.createBuffer(),n:0};
function uploadTerrain(v,col,idx){gl.bindVertexArray(TER.vao);gl.bindBuffer(gl.ARRAY_BUFFER,TER.vb);gl.bufferData(gl.ARRAY_BUFFER,v,gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,24,0);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,3,gl.FLOAT,false,24,12);
  gl.bindBuffer(gl.ARRAY_BUFFER,TER.cb);gl.bufferData(gl.ARRAY_BUFFER,col,gl.DYNAMIC_DRAW);gl.enableVertexAttribArray(2);gl.vertexAttribPointer(2,3,gl.FLOAT,false,12,0);
  gl.bindBuffer(gl.ARRAY_BUFFER,TER.mb);gl.bufferData(gl.ARRAY_BUFFER,col.length/3*16,gl.DYNAMIC_DRAW);gl.enableVertexAttribArray(3);gl.vertexAttribPointer(3,4,gl.FLOAT,false,16,0);
  gl.bindBuffer(gl.ARRAY_BUFFER,TER.ab);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(col.length/3).fill(1),gl.DYNAMIC_DRAW);gl.enableVertexAttribArray(4);gl.vertexAttribPointer(4,1,gl.FLOAT,false,4,0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,TER.ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,idx,gl.STATIC_DRAW);TER.n=idx.length;gl.bindVertexArray(null)}
function updateTerrainGeometry(v){gl.bindBuffer(gl.ARRAY_BUFFER,TER.vb);gl.bufferSubData(gl.ARRAY_BUFFER,0,v)}
function updateTerrainColors(col,mats){gl.bindBuffer(gl.ARRAY_BUFFER,TER.cb);gl.bufferSubData(gl.ARRAY_BUFFER,0,col);if(mats){gl.bindBuffer(gl.ARRAY_BUFFER,TER.mb);gl.bufferSubData(gl.ARRAY_BUFFER,0,mats)}}
function updateTerrainAO(a){gl.bindBuffer(gl.ARRAY_BUFFER,TER.ab);gl.bufferSubData(gl.ARRAY_BUFFER,0,a)}
// water vertices are (x, terrain height, z); the shader puts them at sea level and measures depth
function uploadWater(v,idx){gl.bindVertexArray(WAT.vao);gl.bindBuffer(gl.ARRAY_BUFFER,WAT.vb);gl.bufferData(gl.ARRAY_BUFFER,v,gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,12,0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,WAT.ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,idx,gl.STATIC_DRAW);WAT.n=idx.length;gl.bindVertexArray(null)}
function updateWater(v){gl.bindBuffer(gl.ARRAY_BUFFER,WAT.vb);gl.bufferSubData(gl.ARRAY_BUFFER,0,v)}

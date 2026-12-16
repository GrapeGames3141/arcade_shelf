// ===== terrain, water and sky programs and meshes =====
const VS_TER=`#version 300 es
layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec3 aC;
uniform mat4 uVP,uSVP;out vec3 vW,vN,vC,vS;
void main(){vW=aP;vN=aN;vC=aC;vec4 s=uSVP*vec4(aP,1.);vS=s.xyz*.5+.5;gl_Position=uVP*vec4(aP,1.);}`;
const FS_TER=`#version 300 es
`+GLSL_COMMON+`
uniform float uSea;in vec3 vW,vN,vC,vS;out vec4 o;
void main(){vec3 N=normalize(vN),q=vW;float dist=length(uCam-vW),near=1.-smoothstep(12.,90.,dist);
 float n1=n3(q*.55),n2=n3(q*3.7),fine=n3(q*vec3(9.,3.,9.)),big=n3(q*.09+3.);
 N=normalize(N+(vec3(n3(q*2.3),0.,n3(q*2.3+7.))-.5)*.3*near+(vec3(n3(q*.6+2.),0.,n3(q*.6+9.))-.5)*.14);
 vec3 alb=vC;float veg=clamp((vC.g-max(vC.r,vC.b))*7.,0.,1.);
 alb*=.8+.4*n1;alb=mix(alb,alb*vec3(1.14,1.04,.78),smoothstep(.45,.8,big)*veg);alb=mix(alb,alb*vec3(.7,.86,.72),smoothstep(.55,.2,big)*veg);
 alb*=.9+.2*n2;alb*=1.-.1*near*veg*smoothstep(.3,.8,fine);
 float slope=1.-N.y,rock=smoothstep(.26,.48,slope+(n1-.5)*.22+(n2-.5)*.1),ice=smoothstep(.8,.9,(vC.b+vC.g+vC.r)/3.);
 alb=mix(alb,vec3(.43,.39,.35)*(.7+.6*n3(q*1.1))*(.8+.4*n3(q*vec3(.3,2.4,.3))),rock*(1.-ice*.7));
 float hs=vW.y-uSea,sand=smoothstep(.6,-.25,hs+(n2-.5)*.4);
 alb=mix(alb,vec3(.68,.6,.43)*(.85+.3*n2),sand);alb*=mix(1.,.6,smoothstep(.14,-.3,hs));
 float sh=shadow(vS,dot(N,uSun))*cloud(vW);
 o=vec4(fin(shade(alb,N,vW,sh,.06+ice*.3),vW),1.);}`;
const VS_WAT=`#version 300 es
layout(location=0)in vec3 aP;uniform mat4 uVP;uniform float uSea;out vec3 vW;out float vD;
void main(){vW=vec3(aP.x,uSea,aP.z);vD=uSea-aP.y;gl_Position=uVP*vec4(vW,1.);}`;
const FS_WAT=`#version 300 es
`+GLSL_COMMON+`
uniform vec3 uZen,uHor;uniform float uIce;in vec3 vW;in float vD;out vec4 o;
float wh(vec2 q){float t=uTime;return n3(vec3(q*.42+vec2(t*.16,t*.07),t*.11))*.62+n3(vec3(q*1.1-vec2(t*.22,0.),t*.23))*.28+n3(vec3(q*2.6,t*.4))*.1;}
void main(){vec2 p=vW.xz;float e=.12,h0=wh(p);float k=1.15;
 vec3 N=normalize(vec3(-(wh(p+vec2(e,0.))-h0)*k/e*.45,1.,-(wh(p+vec2(0.,e))-h0)*k/e*.45));
 vec3 V=normalize(uCam-vW);float f=.03+.9*pow(1.-max(dot(N,V),0.),4.);
 float dd=max(vD,0.);vec3 shal=vec3(.17,.6,.56),deep=vec3(.012,.1,.22);
 vec3 body=mix(shal,deep,1.-exp(-dd*.3))*(uAmb*.55+uSunC*.4*cloud(vW));
 vec3 R=reflect(-V,N);vec3 sky=mix(uHor,uZen,clamp(R.y*1.3,0.,1.));
 vec3 c=mix(body,sky,f);
 c+=uSunC*pow(max(dot(R,uSun),0.),220.)*3.;
 float foam=smoothstep(.55,.0,dd+(n3(vec3(p*2.2,uTime*.5))-.5)*.5)*.8;c=mix(c,vec3(.9,.95,.96)*(uAmb*.5+uSunC*.5),foam);
 c=mix(c,vec3(.82,.9,.96)*(uAmb*.5+uSunC*.5),uIce*smoothstep(.0,1.,dd+.5)*.0);
 float a=clamp(1.-exp(-dd*1.15),0.,1.)*.93+.07;a=max(a,foam*.85);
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
const TER={vao:gl.createVertexArray(),vb:gl.createBuffer(),cb:gl.createBuffer(),ib:gl.createBuffer(),n:0};
const WAT={vao:gl.createVertexArray(),vb:gl.createBuffer(),ib:gl.createBuffer(),n:0};
function uploadTerrain(v,col,idx){gl.bindVertexArray(TER.vao);gl.bindBuffer(gl.ARRAY_BUFFER,TER.vb);gl.bufferData(gl.ARRAY_BUFFER,v,gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,24,0);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,3,gl.FLOAT,false,24,12);
  gl.bindBuffer(gl.ARRAY_BUFFER,TER.cb);gl.bufferData(gl.ARRAY_BUFFER,col,gl.DYNAMIC_DRAW);gl.enableVertexAttribArray(2);gl.vertexAttribPointer(2,3,gl.FLOAT,false,12,0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,TER.ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,idx,gl.STATIC_DRAW);TER.n=idx.length;gl.bindVertexArray(null)}
function updateTerrainGeometry(v){gl.bindBuffer(gl.ARRAY_BUFFER,TER.vb);gl.bufferSubData(gl.ARRAY_BUFFER,0,v)}
function updateTerrainColors(col){gl.bindBuffer(gl.ARRAY_BUFFER,TER.cb);gl.bufferSubData(gl.ARRAY_BUFFER,0,col)}
// water vertices are (x, terrain height, z); the shader puts them at sea level and measures depth
function uploadWater(v,idx){gl.bindVertexArray(WAT.vao);gl.bindBuffer(gl.ARRAY_BUFFER,WAT.vb);gl.bufferData(gl.ARRAY_BUFFER,v,gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,12,0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,WAT.ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,idx,gl.STATIC_DRAW);WAT.n=idx.length;gl.bindVertexArray(null)}
function updateWater(v){gl.bindBuffer(gl.ARRAY_BUFFER,WAT.vb);gl.bufferSubData(gl.ARRAY_BUFFER,0,v)}

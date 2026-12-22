// ===== terrain, water and sky =====
// The land is drawn from a height texture: a fine grid of chunks whose vertices take a smooth (Catmull-Rom) surface through the
// 193 x 193 height samples. Two control maps say what covers the ground; the shader blends photo surfaces by weight and height.
//   MA: moss and grass, bare soil, leaf litter, sand      MB: mud, snow, dryness, rockiness
const VS_TER=`#version 300 es
layout(location=0)in vec2 aP;uniform mat4 uVP,uSVP;uniform highp sampler2D uHt;uniform float uCell;out vec3 vW,vN,vS;out vec2 vT;
void main(){ivec2 L=textureSize(uHt,0)-1;vec2 g=min(aP,vec2(L)-.0001),f=fract(g);ivec2 b=ivec2(floor(g));vec2 f2=f*f,f3=f2*f;
 vec4 wx=vec4(-.5*f3.x+f2.x-.5*f.x,1.5*f3.x-2.5*f2.x+1.,-1.5*f3.x+2.*f2.x+.5*f.x,.5*f3.x-.5*f2.x),wy=vec4(-.5*f3.y+f2.y-.5*f.y,1.5*f3.y-2.5*f2.y+1.,-1.5*f3.y+2.*f2.y+.5*f.y,.5*f3.y-.5*f2.y);
 vec4 dx=vec4(-1.5*f2.x+2.*f.x-.5,4.5*f2.x-5.*f.x,-4.5*f2.x+4.*f.x+.5,1.5*f2.x-f.x),dy=vec4(-1.5*f2.y+2.*f.y-.5,4.5*f2.y-5.*f.y,-4.5*f2.y+4.*f.y+.5,1.5*f2.y-f.y);
 float h=0.,hx=0.,hy=0.;for(int j=0;j<4;j++){vec4 r;for(int i=0;i<4;i++)r[i]=texelFetch(uHt,clamp(b+ivec2(i-1,j-1),ivec2(0),L),0).r;float a=dot(r,wx);h+=a*wy[j];hx+=dot(r,dx)*wy[j];hy+=a*dy[j];}
 vW=vec3(g.x*uCell,h,g.y*uCell);vN=vec3(-hx/uCell,1.,-hy/uCell);vT=(g+.5)/vec2(L+1);vec4 s=uSVP*vec4(vW,1.);vS=s.xyz*.5+.5;gl_Position=uVP*vec4(vW,1.);}`;
const FS_TER=`#version 300 es
`+GLSL_COMMON+`
uniform sampler2DArray uSurf,uSurfN;uniform sampler2D uMa,uMb,uAoT,uWave;uniform float uGrass,uAsh,uDetail,uCanopy;uniform vec2 uCanR,uCanC;in vec3 vW,vN,vS;in vec2 vT;out vec4 o;
float fb(vec2 p){return texture(uSurfN,vec3(p,7.)).b;}
void main(){vec2 q=vW.xz;float dist=length(uCam-vW),hs=vW.y-uSea;vec3 Ng=normalize(vN),V=normalize(uCam-vW);
 if(hs<0.)q+=(texture(uWave,q*.07+uTime*.013).xy-.5)*min(-hs,2.)*.55;   // the sea floor wavers through the surface
 vec4 a=texture(uMa,vT),b=texture(uMb,vT);float ao=texture(uAoT,vT).r;
 float n1=fb(q*.0131),n2=fb(q*.053+.31),n4=fb(q*.21+.7),slope=1.-Ng.y;
 float shore=smoothstep(.8,.12,hs+(n2-.5)*.9+(n4-.5)*.35),steep=smoothstep(.17,.36,slope+(n4-.5)*.16+b.a*.1);
 float w[7];float land=1.-shore;
 w[0]=a.r*land*(.7+1.1*n2);w[1]=a.g*land*(.55+.9*n1)+a.r*land*smoothstep(.62,.3,n4)*.55;w[2]=a.b*land*(.25+1.1*smoothstep(.35,.7,n2));w[3]=max(shore,a.a*(.6+.8*n1));
 w[4]=0.;w[5]=b.a*smoothstep(.35,.75,n2+b.a*.3)*land*1.3;w[6]=b.r*land*(.6+.8*n4);
 vec2 dX=dFdx(q),dY=dFdy(q);const float SC=.155;mat2 R1=mat2(.8,.6,-.6,.8);
 // first pass: heights, so that pebbles, leaves and tufts poke through each other at the seams
 float hv[7];vec3 nv[7];float mx=0.;for(int i=0;i<7;i++){hv[i]=0.;nv[i]=vec3(0.,0.,1.);if(w[i]<.02)continue;vec2 uv=R1*q*SC*(i==3?.8:1.);vec4 t=textureGrad(uSurfN,vec3(uv,float(i)),R1*dX*SC,R1*dY*SC);nv[i]=vec3(t.xy*2.-1.,1.);hv[i]=w[i]*(.55+.9*t.b);mx=max(mx,hv[i]);}
 vec3 alb=vec3(0.),nt=vec3(0.);float ws=0.,rough=0.;
 for(int i=0;i<7;i++){float k=max(0.,hv[i]-mx+.16+dist*.0012);if(k<=0.||w[i]<.02)continue;
  vec2 uv=R1*q*SC*(i==3?.8:1.);vec3 c=textureGrad(uSurf,vec3(uv,float(i)),R1*dX*SC,R1*dY*SC).rgb;
  if(uDetail>.5){vec3 c2=textureGrad(uSurf,vec3(q*SC*.23+.37,float(i)),dX*SC*.23,dY*SC*.23).rgb;c=mix(c,sqrt(c*c2)*1.02,.45+.25*smoothstep(20.,90.,dist));}
  float r=.92;
  if(i==0){vec3 lush=vec3(.76,.88,.72),dry=vec3(1.38,1.08,.78);c*=mix(lush,dry,clamp(b.b*1.15+(n2-.5)*.5,0.,1.))*mix(vec3(.78,.86,.82),vec3(1.),uGrass)*(.72+.5*n1);}
  else if(i==1)c*=mix(vec3(.82,.86,.8),vec3(1.35,1.22,1.),b.b);
  else if(i==2)c*=.8+.35*n1;
  else if(i==3)c*=mix(vec3(1.),vec3(1.12,.94,.76),a.a)*(.86+.25*n2);
  else if(i==6){float pud=smoothstep(.52,.36,hv[6]/max(w[6],.01)-.45)*b.r;c=mix(c*.75,vec3(.012,.016,.012),pud*.8);r=mix(.6,.08,pud);nv[6]*=1.-pud;}
  alb+=c*k;nt+=nv[i]*k;rough+=r*k;ws+=k;}
 alb/=max(ws,1e-4);nt/=max(ws,1e-4);rough=ws>0.?rough/ws:.9;
 // cliffs: rock projected from the sides
 vec3 N=normalize(vec3(Ng.x+dot(nt.xy,R1[0])*.8,Ng.y,Ng.z+dot(nt.xy,R1[1])*.8));
 if(steep>.01){vec3 p=vW*.11;float kx=smoothstep(.35,.65,abs(Ng.x)/(abs(Ng.x)+abs(Ng.z)+1e-4));vec3 c=mix(texture(uSurf,vec3(p.x,-p.y,4.)).rgb,texture(uSurf,vec3(p.z,-p.y,4.)).rgb,kx);
  vec4 h=mix(texture(uSurfN,vec3(p.x,-p.y,4.)),texture(uSurfN,vec3(p.z,-p.y,4.)),kx);vec2 d=h.xy*2.-1.;float s=clamp((steep-.5)*2.2+.5+(h.b-.5)*1.1,0.,1.);
  vec3 Nr=normalize(Ng+vec3(d.x*(1.-kx),-d.y*.7,d.x*kx)*.9);c*=mix(vec3(1.),vec3(1.18,.98,.8),clamp(b.b+n1-.5,0.,1.))*(.75+.5*n2);c=mix(c,c*vec3(.62,.72,.5),a.r*smoothstep(.5,.75,n4)*.7);
  alb=mix(alb,c,s);N=normalize(mix(N,Nr,s));rough=mix(rough,.82,s);}
 // snow settles on whatever faces up
 float sn=b.g*smoothstep(.18,.5,Ng.y-.35+(n4-.5)*.5+b.g*.25+(N.y-Ng.y));sn=clamp(sn*1.6,0.,1.);if(sn>.01){vec3 s=texture(uSurfN,vec3(q*.06,7.)).xyz;alb=mix(alb,texture(uSurf,vec3(q*.05,7.)).rgb,sn);N=normalize(mix(N,normalize(Ng+vec3(s.x-.5,0.,s.y-.5)*.7),sn));rough=mix(rough,.55,sn);}
 alb=mix(alb,vec3(dot(alb,vec3(.3,.5,.2)))*vec3(.62,.6,.58),uAsh*.85);
 // far forest: beyond the drawn trees the ground takes the colour of a canopy
 float can=b.a<.5?a.b*smoothstep(uCanR.x,uCanR.y,length(q-uCanC))*uCanopy*land:0.;alb=mix(alb,vec3(.035,.062,.018)*(.55+.9*n4),can*.85);
 // damp sand at the water's edge, dark and shiny
 float wet=smoothstep(.34,.02,hs+(n2-.5)*.12)*(1.-steep*.5);alb*=mix(1.,.5,wet);rough=mix(rough,.28,wet*.8);
 float sh=shadow(vS,dot(N,uSun))*cloud(vW);vec3 c=lit(alb,N,V,rough,.03,sh,ao*(.72+.28*nt.z));
 if(hs<0.){vec2 p=q*.11;vec2 w1=texture(uWave,p+uTime*.021).xy-.5,w2=texture(uWave,p*1.37-uTime*.017+.4).xy-.5;float ca=pow(clamp(1.-length(w1+w2)*2.6,0.,1.),3.);c+=alb*uSunC*ca*1.9*smoothstep(-6.,-.15,hs)*sh;}
 o=vec4(fin(c,vW),1.);}`;
const VS_WAT=`#version 300 es
layout(location=0)in vec3 aP;uniform mat4 uVP;uniform float uSea;out vec3 vW;out float vD;
void main(){vW=vec3(aP.x,uSea,aP.z);vD=uSea-aP.y;gl_Position=uVP*vec4(vW,1.);}`;
const GLSL_SKY=`
float skyCl(vec2 p,float t){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n3(vec3(p,t));p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return s;}
vec3 skyCol(vec3 d,vec3 sun,vec3 sunC,vec3 zen,vec3 hor,float t,float ash,float disc){float y=max(d.y,0.);vec3 c=mix(hor,zen,1.-exp(-y*3.4));float sd=max(dot(d,sun),0.);
 c+=sunC*(pow(sd,6.)*.05+pow(sd,48.)*.12+pow(sd,900.)*1.2*disc+smoothstep(.99985,.99993,sd)*40.*disc)*(1.-ash*.85);
 vec2 p=d.xz/(y+.16)*.85+t*.0035;float cl=skyCl(p,t*.004),den=smoothstep(.47,.74,cl+ash*.22)*smoothstep(.0,.16,d.y);
 float lt=clamp(cl-skyCl(p+sun.xz*.22,t*.004),-.2,.2)*2.4+.62;vec3 cc=sunC*.34*lt+hor*.55+zen*.3;cc=mix(cc,hor*.45,ash);return mix(c,cc,den*.9);}
`;
const FS_WAT=`#version 300 es
`+GLSL_COMMON+GLSL_SKY+`
uniform vec3 uZen,uHor;uniform float uIce,uAsh,uBody;uniform sampler2D uWave;uniform sampler2DArray uSurfN;in vec3 vW;in float vD;out vec4 o;
void main(){vec2 p=vW.xz;float t=uTime,dist=length(uCam-vW),dd=max(vD,0.);vec3 V=normalize(uCam-vW);
 vec3 a=texture(uWave,p*.021+vec2(t*.006,t*.004)).xyz,b=texture(uWave,p*.067*mat2(.8,.6,-.6,.8)+vec2(-t*.011,t*.013)).xyz,c3=texture(uWave,p*.23*mat2(.6,-.8,.8,.6)+vec2(t*.031,-t*.022)).xyz;
 float calm=.35+.65*smoothstep(0.,2.2,dd);vec2 g=(a.xy-.5)*.9+(b.xy-.5)*.8+(c3.xy-.5)*.5;g*=calm;vec3 N=normalize(vec3(g.x*.55,1.,g.y*.55));
 float nv=max(dot(N,V),.02),F=.02+.98*pow(1.-nv,5.);vec3 R=reflect(-V,N);R.y=abs(R.y);
 float cl=cloud(vW);vec3 sky=mix(uHor,uZen,1.-exp(-R.y*3.4))*1.05+uSunC*pow(max(dot(R,uSun),0.),24.)*.08;vec3 col=sky*F;
 // sun on the water: a soft glint that breaks into sparkles near the camera
 vec3 H=normalize(uSun+V);float nh=max(dot(N,H),0.),ro=mix(.045,.14,smoothstep(20.,260.,dist)),a2=ro*ro*ro*ro+1e-5,d=nh*nh*(a2-1.)+1.;col+=uSunC*min(a2/(d*d)*.08,24.)*cl*(.02+.98*pow(1.-max(dot(V,H),0.),5.))*1.6;
 // foam: lace at the shore and lines of surf rolling in
 float lace=texture(uSurfN,vec3(p*.31+g*.12+t*.004,2.)).b*.55+texture(uSurfN,vec3(p*.21+g*.1-t*.005,13.)).b*.45,lace2=texture(uSurfN,vec3(p*.09-t*.006,7.)).b,rag=(b.z-.5)*.7+(c3.z-.5)*.35;
 float edge=smoothstep(.42,.02,dd+rag*.35),ph=dd*2.6+rag*2.4-t*.55,surf=smoothstep(.55,1.,sin(ph*2.4))*smoothstep(1.9,.3,dd)*smoothstep(.0,.25,dd);
 float foam=clamp(edge*(.25+.8*smoothstep(.62,.36,lace))+surf*smoothstep(.56,.36,lace*.55+lace2*.45)*.7,0.,1.);foam*=1.-uIce*.3;
 float A=clamp(F+foam,0.,1.);vec3 fc=vec3(.82,.86,.88)*(uAmb*.8+uSunC*.42*cl);col=mix(col,fc,foam);
 // where the line of sight through the water would leave the map before it meets the sea floor, only the colour of the depths is left
 vec2 q=p-V.xz/max(V.y,.06)*(uSea+7.5);float bd=max(uBody,max(smoothstep(14.,2.,min(min(q.x,q.y),384.-max(q.x,q.y))),smoothstep(34.,3.,min(min(p.x,p.y),384.-max(p.x,p.y)))));if(bd>0.){float A1=mix(A,1.,bd);col+=under(vec3(0.),vec3(vW.x,uSea-7.,vW.z))*(A1-A);A=A1;}vec3 oc=fin(col/max(A,.02),vW);o=vec4(oc,1.)*A;}`;
const VS_SKY=`#version 300 es
uniform mat4 uIVP;out vec3 vD;
void main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2))*2.-1.;vec4 a=uIVP*vec4(p,1.,1.),b=uIVP*vec4(p,-1.,1.);vD=a.xyz/a.w-b.xyz/b.w;gl_Position=vec4(p,.9999,1.);}`;
const FS_SKY=`#version 300 es
precision highp float;uniform vec3 uSun,uSunC,uZen,uHor,uFogC;uniform float uTime,uAsh,uDirect;in vec3 vD;out vec4 o;
`+GLSL_NOISE+GLSL_TONE+GLSL_SKY+`
void main(){vec3 d=normalize(vD);vec3 c=skyCol(d,uSun,uSunC,uZen,uHor,uTime,uAsh,1.);c=mix(c,uFogC,smoothstep(.09,-.03,d.y));if(uDirect>.5)c=tone(c);o=vec4(c,1.);}`;
PG.ter=mkProg(VS_TER,FS_TER);PG.terD=mkProg(VS_TER,`#version 300 es
precision mediump float;in vec3 vW,vN,vS;in vec2 vT;void main(){}`);PG.wat=mkProg(VS_WAT,FS_WAT);PG.sky=mkProg(VS_SKY,FS_SKY);

// ---- terrain: static grid in chunks, height and control maps as textures ----
const TER={ht:gl.createTexture(),ma:gl.createTexture(),mb:gl.createTexture(),ao:gl.createTexture(),vao:null,vb:null,ib:null,sub:0,ch:[],tri:0};
const WAT={vao:gl.createVertexArray(),vb:gl.createBuffer(),ib:gl.createBuffer(),n:0};
function ctlTex(t,ifmt,fmt,type,data,f){gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);gl.texImage2D(gl.TEXTURE_2D,0,ifmt,VN,VN,0,fmt,type,data);gl.pixelStorei(gl.UNPACK_ALIGNMENT,4);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,f);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,f);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)}
// sub: grid lines per height sample (1 LOW, 2 MEDIUM, 3 HIGH, 4 MAX); 12 x 12 chunks
function terrainGrid(sub){if(TER.sub===sub)return;TER.sub=sub;const n=(VN-1)*sub+1,C=12,per=(n-1)/C|0,v=new Float32Array(n*n*2);for(let j=0,o=0;j<n;j++)for(let i=0;i<n;i++){v[o++]=i/sub;v[o++]=j/sub}
  const ix=new Uint32Array((n-1)*(n-1)*6);let t=0;TER.ch=[];
  for(let cj=0;cj<C;cj++)for(let ci=0;ci<C;ci++){const s=t,i0=ci*per,j0=cj*per,i1=ci===C-1?n-1:i0+per,j1=cj===C-1?n-1:j0+per;for(let j=j0;j<j1;j++)for(let i=i0;i<i1;i++){const a=j*n+i,b=a+n,c=a+1,d=b+1;ix[t++]=a;ix[t++]=b;ix[t++]=c;ix[t++]=c;ix[t++]=b;ix[t++]=d}
    TER.ch.push({s,n:t-s,x0:i0/sub*VST,x1:i1/sub*VST,z0:j0/sub*VST,z1:j1/sub*VST,y0:-8,y1:30})}
  if(TER.vao){gl.deleteVertexArray(TER.vao);gl.deleteBuffer(TER.vb);gl.deleteBuffer(TER.ib)}
  TER.vao=gl.createVertexArray();TER.vb=gl.createBuffer();TER.ib=gl.createBuffer();gl.bindVertexArray(TER.vao);gl.bindBuffer(gl.ARRAY_BUFFER,TER.vb);gl.bufferData(gl.ARRAY_BUFFER,v,gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,8,0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,TER.ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,ix,gl.STATIC_DRAW);gl.bindVertexArray(null);terrainBounds()}
function terrainBounds(){for(const c of TER.ch){let lo=1e9,hi=-1e9;for(let j=Math.floor(c.z0/VST);j<=Math.min(VN-1,Math.ceil(c.z1/VST));j++)for(let i=Math.floor(c.x0/VST);i<=Math.min(VN-1,Math.ceil(c.x1/VST));i++){const h=HG[j*VN+i];if(h<lo)lo=h;if(h>hi)hi=h}c.y0=lo-.5;c.y1=hi+.5}}
// is a box at least partly inside the view of matrix m?
function boxSeen(m,x0,y0,z0,x1,y1,z1){for(let p=0;p<5;p++){const s=p&1?-1:1,r=p<2?0:p<4?1:2;const a=m[3]+s*m[r],b=m[7]+s*m[4+r],c=m[11]+s*m[8+r],d=m[15]+s*m[12+r];if(a*(a>0?x1:x0)+b*(b>0?y1:y0)+c*(c>0?z1:z0)+d<0)return false}return true}
function drawTerrain(m){gl.bindVertexArray(TER.vao);TER.tri=0;let s=-1,n=0;const go=()=>{if(n)gl.drawElements(gl.TRIANGLES,n,gl.UNSIGNED_INT,s*4);TER.tri+=n/3;n=0;s=-1};
  for(const c of TER.ch){if(!boxSeen(m,c.x0,c.y0,c.z0,c.x1,c.y1,c.z1)){go();continue}if(s<0)s=c.s;n+=c.n}go();gl.bindVertexArray(null)}
function uploadHeights(){ctlTex(TER.ht,gl.R32F,gl.RED,gl.FLOAT,HG,gl.NEAREST);terrainBounds()}
function updateTerrainMats(a,b){ctlTex(TER.ma,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,a,gl.LINEAR);ctlTex(TER.mb,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,b,gl.LINEAR)}
function updateTerrainAO(a){ctlTex(TER.ao,gl.R8,gl.RED,gl.UNSIGNED_BYTE,a,gl.LINEAR)}
// water vertices are (x, terrain height, z); the shader puts them at sea level and measures depth
function uploadWater(v,idx){gl.bindVertexArray(WAT.vao);gl.bindBuffer(gl.ARRAY_BUFFER,WAT.vb);gl.bufferData(gl.ARRAY_BUFFER,v,gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,12,0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,WAT.ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,idx,gl.STATIC_DRAW);WAT.n=idx.length;gl.bindVertexArray(null)}
function updateWater(v){gl.bindBuffer(gl.ARRAY_BUFFER,WAT.vb);gl.bufferSubData(gl.ARRAY_BUFFER,0,v)}

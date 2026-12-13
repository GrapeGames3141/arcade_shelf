// ===== WebGL2 renderer: instanced primitives, terrain, sky, shadow map, particles =====
const cv=document.getElementById('c');
const gl=cv.getContext('webgl2',{antialias:true,alpha:false,powerPreference:'high-performance'});
function mkSh(type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))console.error('SHADER',gl.getShaderInfoLog(s));return s}
function mkProg(vs,fs){const p=gl.createProgram();gl.attachShader(p,mkSh(gl.VERTEX_SHADER,vs));gl.attachShader(p,mkSh(gl.FRAGMENT_SHADER,fs));gl.linkProgram(p);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))console.error('LINK',gl.getProgramInfoLog(p));
  p.u={};const n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);for(let i=0;i<n;i++){const f=gl.getActiveUniform(p,i);p.u[f.name.replace('[0]','')]=gl.getUniformLocation(p,f.name)}return p}

const GLSL_NOISE=`
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
`;
const GLSL_COMMON=`precision highp float;precision highp sampler2DShadow;
uniform vec3 uSun,uSunC,uAmb,uFogC,uCam;uniform float uFog,uTaps,uShT,uEmis,uTime;uniform sampler2DShadow uSh;
`+GLSL_NOISE+`
float shadow(vec3 p,float ndl){
 if(p.x<0.||p.x>1.||p.y<0.||p.y>1.||p.z>1.)return 1.;
 p.z-=.0009+.0022*(1.-clamp(ndl,0.,1.));float r;
 if(uTaps<1.5)r=texture(uSh,p);
 else if(uTaps<4.5){r=0.;for(int i=0;i<4;i++){vec2 o=vec2(float(i&1)-.5,float(i>>1)-.5)*1.6*uShT;r+=texture(uSh,vec3(p.xy+o,p.z));}r*=.25;}
 else{r=0.;for(int i=0;i<9;i++){vec2 o=vec2(float(i%3)-1.,float(i/3)-1.)*1.3*uShT;r+=texture(uSh,vec3(p.xy+o,p.z));}r/=9.;}
 float e=smoothstep(.5,.42,max(abs(p.x-.5),abs(p.y-.5)));return mix(1.,r,e);}
vec3 shade(vec3 alb,vec3 N,vec3 W,float sh,float spec){
 float d=dot(N,uSun),ndl=clamp(d*.8+.2,0.,1.);vec3 V=normalize(uCam-W);
 float rim=pow(1.-max(dot(N,V),0.),3.);
 vec3 c=alb*(uAmb*(.6+.4*N.y)+uSunC*ndl*sh)+rim*uAmb*.3*alb;
 c+=uSunC*spec*sh*pow(max(dot(N,normalize(uSun+V)),0.),48.);return c;}
vec3 fin(vec3 c,vec3 W){float dist=length(uCam-W);float f=1.-exp(-dist*uFog);vec3 V=(W-uCam)/dist;
 float sf=pow(max(dot(V,uSun),0.),6.);c=mix(c,uFogC+uSunC*sf*.2,f);return c*(1.+c/2.4)/(1.+c)*1.24;}
`;
// ---- instanced primitive program ----
const VS_INST=`#version 300 es
layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in mat4 aM;layout(location=6)in vec4 aC;
uniform mat4 uVP,uSVP;out vec3 vW,vN,vL,vS;out vec4 vC;
`+GLSL_NOISE+`
void main(){vec3 p=aP,n=aN;float m=aC.a;
 if(m>2.5&&m<4.5){float f=m<3.5?2.4:6.5,a=m<3.5?.17:.1;vec3 q=aP*f;float e=.15,n0=n3(q);
  vec3 g=vec3(n3(q+vec3(e,0,0))-n0,n3(q+vec3(0,e,0))-n0,n3(q+vec3(0,0,e))-n0)/e*f;
  p+=aN*(n0-.5)*a;g-=aN*dot(g,aN);n=normalize(aN-g*a);}
 vec4 w=aM*vec4(p,1.);
 vec3 s2=max(vec3(dot(aM[0].xyz,aM[0].xyz),dot(aM[1].xyz,aM[1].xyz),dot(aM[2].xyz,aM[2].xyz)),1e-9);
 vN=mat3(aM)*(n/s2);vW=w.xyz;vL=aP;vC=aC;vec4 s=uSVP*w;vS=s.xyz*.5+.5;gl_Position=uVP*w;}`;
const FS_INST=`#version 300 es
`+GLSL_COMMON+`
in vec3 vW,vN,vL,vS;in vec4 vC;out vec4 o;
void main(){vec3 N=normalize(vN);vec3 alb=vC.rgb;float m=vC.a,spec=.05;
 if(m>.5&&m<1.5){float sn=smoothstep(.18,.5,vL.y+(n3(vW*1.7)-.5)*.55)*smoothstep(-.2,.25,N.y);alb=mix(alb*(.7+.6*n3(vW*3.1)),vec3(.94,.96,1.),sn);}
 else if(m>1.5&&m<2.5){o=vec4(fin(alb*uEmis,vW),1.);return;}
 else if(m>2.5&&m<3.5){alb*=.9+.12*n3(vL*7.);spec=.22;}
 else if(m>3.5&&m<4.5){alb*=.8+.25*n3(vL*vec3(16.,5.,16.));}
 else if(m>4.5){spec=.9;}
 float sh=shadow(vS,dot(N,uSun));
 o=vec4(fin(shade(alb,N,vW,sh,spec),vW),1.);}`;
const VS_DEPTH=`#version 300 es
layout(location=0)in vec3 aP;layout(location=2)in mat4 aM;uniform mat4 uSVP;
void main(){gl_Position=uSVP*(aM*vec4(aP,1.));}`;
const FS_DEPTH=`#version 300 es
precision mediump float;void main(){}`;
// ---- terrain + trail ----
const VS_TER=`#version 300 es
layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec3 aT;
uniform mat4 uVP,uSVP;out vec3 vW,vN,vT,vS;
void main(){vW=aP;vN=aN;vT=aT;vec4 s=uSVP*vec4(aP,1.);vS=s.xyz*.5+.5;gl_Position=uVP*vec4(aP,1.);}`;
const FS_TER=`#version 300 es
`+GLSL_COMMON+`
in vec3 vW,vN,vT,vS;out vec4 o;
void main(){vec3 N=normalize(vN);float dist=length(uCam-vW);vec3 alb=vec3(.93,.955,1.)*(.94+.06*n3(vW*.07));float spec=.18;
 if(vT.z>.5){float e=abs(vT.x);alb=mix(vec3(.74,.82,.96),vec3(.97,.985,1.),pow(e,2.5));N=normalize(N+vec3(-vT.x*.55*(1.-e*e*.5),0.,0.));spec=.4;}
 else{
  float rock=smoothstep(.78,.6,N.y+(n3(vW*.33)-.5)*.3);
  float cord=vT.y*(1.-smoothstep(18.,60.,dist))*(1.-rock);
  N=normalize(N+vec3(cos(vT.x*13.)*.2*cord,0.,0.));
  float near=1.-smoothstep(8.,45.,dist);
  N=normalize(N+(vec3(n3(vW*8.),0.,n3(vW*8.+9.))-.5)*.16*near);
  alb=mix(alb,vec3(.36,.34,.37)*(.65+.7*n3(vW*1.1))*(.8+.4*n3(vW*vec3(.3,2.5,.3))),rock);
  float g=h31(floor(vW*24.));vec3 V=normalize(uCam-vW);
  spec+=step(.985,g)*near*6.*pow(fract(g*93.+dot(V,vec3(5.,3.,7.))*3.),6.)*(1.-rock);
 }
 float sh=shadow(vS,dot(N,uSun));
 o=vec4(fin(shade(alb,N,vW,sh,spec),vW),1.);}`;
// ---- sky ----
const VS_SKY=`#version 300 es
uniform mat4 uIVP;out vec3 vD;
void main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2))*2.-1.;vec4 a=uIVP*vec4(p,1.,1.),b=uIVP*vec4(p,-1.,1.);vD=a.xyz/a.w-b.xyz/b.w;gl_Position=vec4(p,.9999,1.);}`;
const FS_SKY=`#version 300 es
precision highp float;uniform vec3 uSun,uSunC,uZen,uHor,uFogC;uniform float uNight,uTime;in vec3 vD;out vec4 o;
`+GLSL_NOISE+`
float fb(float x){return n3(vec3(x,1.3,0.))*.55+n3(vec3(x*2.3,7.,0.))*.28+n3(vec3(x*5.1,3.,0.))*.17;}
float fb2(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*n3(vec3(p,1.));p=p*2.1+3.;a*=.5;}return s;}
void main(){vec3 d=normalize(vD);float el=d.y/max(length(d.xz),1e-4),az=atan(d.x,d.z);
 vec3 c=mix(uHor,uZen,pow(clamp(d.y*1.5+.04,0.,1.),.55));
 float sd=max(dot(d,uSun),0.);
 if(uNight>.5){vec3 q=floor(d*190.);float s=h31(q);c+=step(.997,s)*(.5+.5*sin(uTime*2.+s*90.))*smoothstep(.0,.25,d.y);
  c+=vec3(.9,.95,1.)*(smoothstep(.9993,.9996,sd)*1.4+pow(sd,60.)*.25);}
 else c+=uSunC*(smoothstep(.9994,.9998,sd)*4.+pow(sd,90.)*.5+pow(sd,8.)*.16);
 if(d.y>.01){vec2 p=d.xz/(d.y+.15)*1.2+uTime*.006;float cl=fb2(p);vec3 cc=mix(uHor,vec3(1.),.55)+uSunC*.25;if(uNight>.5)cc=uHor*1.6;
  c=mix(c,cc,smoothstep(.5,.8,cl)*smoothstep(.01,.22,d.y)*.7);}
 for(int i=0;i<3;i++){float fi=float(i);float r=mix(.20,.02,fi/2.)+mix(.16,.11,fi/2.)*(fb(az*mix(2.2,4.5,fi/2.)+fi*17.)-.35)+.05*abs(sin(az*mix(5.,11.,fi/2.)+fi*3.));
  if(el<r){float t=(r-el);float sn=smoothstep(.12,.0,t+(n3(vec3(az*30.,el*40.,fi))-.5)*.08);
   float lit=.55+.5*n3(vec3(az*7.+fi*5.,el*9.,2.))+.25*n3(vec3(az*23.,el*30.,fi));
   vec3 mc=mix(vec3(.26,.31,.44),vec3(.95,.97,1.),sn*.9+.06)*(uSunC*.75*lit+uHor*.3+uZen*.25);
   c=mix(mc,uFogC,mix(.6,.22,fi/2.));}}
 c=mix(c,uFogC,smoothstep(.03,-.10,el));
 o=vec4(c*(1.+c/2.4)/(1.+c)*1.24,1.);}`;
// ---- particles ----
const VS_PART=`#version 300 es
layout(location=0)in vec4 aP;layout(location=1)in vec4 aC;uniform mat4 uVP;uniform vec3 uR,uU;out vec2 vQ;out vec4 vC;out vec3 vW;
void main(){vec2 q=vec2(float(gl_VertexID&1),float((gl_VertexID>>1)&1))*2.-1.;vQ=q;vC=aC;vW=aP.xyz+(uR*q.x+uU*q.y)*aP.w;gl_Position=uVP*vec4(vW,1.);}`;
const FS_PART=`#version 300 es
`+GLSL_COMMON+`
in vec2 vQ;in vec4 vC;in vec3 vW;out vec4 o;
void main(){float r=length(vQ);if(r>1.)discard;float a=vC.a*smoothstep(1.,.25,r);
 vec3 c=vC.rgb*(uAmb*.75+uSunC*.6);o=vec4(fin(c,vW),a);}`;

const PG={inst:mkProg(VS_INST,FS_INST),depth:mkProg(VS_DEPTH,FS_DEPTH),ter:mkProg(VS_TER,FS_TER),sky:mkProg(VS_SKY,FS_SKY),part:mkProg(VS_PART,FS_PART)};

// ---- primitive meshes ----
const BOX=0,SPH=1,CONE=2,CYL=3,BALL=4,NPR=5;
function fixWinding(v,idx){for(let i=0;i<idx.length;i+=3){const a=idx[i]*6,b=idx[i+1]*6,c=idx[i+2]*6;
  const ux=v[b]-v[a],uy=v[b+1]-v[a+1],uz=v[b+2]-v[a+2],wx=v[c]-v[a],wy=v[c+1]-v[a+1],wz=v[c+2]-v[a+2];
  const nx=uy*wz-uz*wy,ny=uz*wx-ux*wz,nz=ux*wy-uy*wx;
  const d=nx*(v[a+3]+v[b+3]+v[c+3])+ny*(v[a+4]+v[b+4]+v[c+4])+nz*(v[a+5]+v[b+5]+v[c+5]);
  if(d<0){const t=idx[i+1];idx[i+1]=idx[i+2];idx[i+2]=t}}}
function meshSphere(seg,rings){const v=[],idx=[];for(let j=0;j<=rings;j++){const th=j/rings*PI;for(let i=0;i<=seg;i++){const ph=i/seg*TAU,x=Math.sin(th)*Math.cos(ph),y=Math.cos(th),z=Math.sin(th)*Math.sin(ph);v.push(x,y,z,x,y,z)}}
  for(let j=0;j<rings;j++)for(let i=0;i<seg;i++){const a=j*(seg+1)+i,b=a+seg+1;if(j>0)idx.push(a,a+1,b);if(j<rings-1)idx.push(b,a+1,b+1)}return{v,idx}}
function meshCone(n){const v=[],idx=[],k=Math.SQRT1_2;for(let i=0;i<n;i++){const a0=i/n*TAU,a1=(i+1)/n*TAU,am=(a0+a1)/2,b=v.length/6;
  v.push(Math.cos(a0),0,Math.sin(a0),Math.cos(a0)*k,k,Math.sin(a0)*k, Math.cos(a1),0,Math.sin(a1),Math.cos(a1)*k,k,Math.sin(a1)*k, 0,1,0,Math.cos(am)*k,k,Math.sin(am)*k);idx.push(b,b+1,b+2)}return{v,idx}}
function meshCyl(n){const v=[],idx=[];for(let i=0;i<=n;i++){const a=i/n*TAU,c=Math.cos(a),s=Math.sin(a);v.push(c,0,s,c,0,s,c,1,s,c,0,s)}
  for(let i=0;i<n;i++){const a=i*2;idx.push(a,a+1,a+2,a+2,a+1,a+3)}
  const c0=v.length/6;v.push(0,1,0,0,1,0);for(let i=0;i<=n;i++){const a=i/n*TAU;v.push(Math.cos(a),1,Math.sin(a),0,1,0)}
  for(let i=0;i<n;i++)idx.push(c0,c0+1+i,c0+2+i);return{v,idx}}
function meshBox(){const v=[],idx=[];const F=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
  for(const n of F){const u=[n[1],n[2],n[0]],w=[n[2],n[0],n[1]],b=v.length/6;
   for(const[s,t]of[[-1,-1],[1,-1],[1,1],[-1,1]])v.push((n[0]+u[0]*s+w[0]*t)*.5,(n[1]+u[1]*s+w[1]*t)*.5,(n[2]+u[2]*s+w[2]*t)*.5,n[0],n[1],n[2]);
   idx.push(b,b+1,b+2,b,b+2,b+3)}return{v,idx}}
const PRIM=[];
function bindInst(buf,off){gl.bindBuffer(gl.ARRAY_BUFFER,buf);for(let i=0;i<4;i++){gl.enableVertexAttribArray(2+i);gl.vertexAttribPointer(2+i,4,gl.FLOAT,false,80,off+i*16);gl.vertexAttribDivisor(2+i,1)}
  gl.enableVertexAttribArray(6);gl.vertexAttribPointer(6,4,gl.FLOAT,false,80,off+64);gl.vertexAttribDivisor(6,1)}
function Batch(){this.a=new Float32Array(20*512);this.n=0}
[meshBox(),meshSphere(18,12),meshCone(10),meshCyl(10),meshSphere(56,40)].forEach((m,i)=>{
  fixWinding(m.v,m.idx);const vb=gl.createBuffer(),ib=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(m.v),gl.STATIC_DRAW);
  const mk=()=>{const vao=gl.createVertexArray(),buf=gl.createBuffer();gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vb);
    gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,24,0);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,3,gl.FLOAT,false,24,12);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(m.idx),gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,80*512,gl.DYNAMIC_DRAW);bindInst(buf,0);gl.bindVertexArray(null);return{vao,buf,cap:512}};
  PRIM[i]={n:m.idx.length,dyn:mk(),stat:mk()}});
const DB=[],SB=[];for(let i=0;i<NPR;i++){DB.push(new Batch());SB.push(new Batch())}
let TB=DB;
// add one primitive instance with the current stack matrix
function P(pr,c,mat){const b=TB[pr];if((b.n+1)*20>b.a.length){const a=new Float32Array(b.a.length*2);a.set(b.a);b.a=a}
  const o=b.n*20,a=b.a;a.set(MS.m,o);a[o+16]=c[0];a[o+17]=c[1];a[o+18]=c[2];a[o+19]=mat||0;b.n++}
function uploadBatch(g,b){gl.bindBuffer(gl.ARRAY_BUFFER,g.buf);if(b.n>g.cap){g.cap=Math.max(b.n,g.cap*2);gl.bufferData(gl.ARRAY_BUFFER,g.cap*80,gl.DYNAMIC_DRAW)}
  if(b.n)gl.bufferSubData(gl.ARRAY_BUFFER,0,b.a,0,b.n*20)}
function uploadDyn(){for(let i=0;i<NPR;i++)uploadBatch(PRIM[i].dyn,DB[i])}
function uploadStat(){for(let i=0;i<NPR;i++)uploadBatch(PRIM[i].stat,SB[i])}
// draw dynamic batches plus a range of the static batches (statRange[pr]=[start,count])
function drawPrims(statRange){for(let i=0;i<NPR;i++){const p=PRIM[i];
  if(DB[i].n){gl.bindVertexArray(p.dyn.vao);gl.drawElementsInstanced(gl.TRIANGLES,p.n,gl.UNSIGNED_SHORT,0,DB[i].n)}
  const r=statRange&&statRange[i];if(r&&r[1]>0){gl.bindVertexArray(p.stat.vao);bindInst(p.stat.buf,r[0]*80);gl.drawElementsInstanced(gl.TRIANGLES,p.n,gl.UNSIGNED_SHORT,0,r[1])}}
  gl.bindVertexArray(null)}

// ---- shadow map ----
const SHD={fbo:gl.createFramebuffer(),tex:null,size:0,m:new Float32Array(16)};
function setShadowSize(n){if(SHD.size===n)return;SHD.size=n;if(SHD.tex)gl.deleteTexture(SHD.tex);SHD.tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,SHD.tex);
  gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,n,n);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL);
  gl.bindFramebuffer(gl.FRAMEBUFFER,SHD.fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,SHD.tex,0);gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);gl.bindFramebuffer(gl.FRAMEBUFFER,null)}

// ---- terrain mesh + trail ribbon ----
const TER={vao:gl.createVertexArray(),vb:gl.createBuffer(),ib:gl.createBuffer(),n:0};
function uploadTerrain(v,idx){gl.bindVertexArray(TER.vao);gl.bindBuffer(gl.ARRAY_BUFFER,TER.vb);gl.bufferData(gl.ARRAY_BUFFER,v,gl.STATIC_DRAW);
  for(let i=0;i<3;i++){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,36,i*12)}
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,TER.ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,idx,gl.STATIC_DRAW);TER.n=idx.length;gl.bindVertexArray(null)}
const TRAIL={vao:gl.createVertexArray(),vb:gl.createBuffer(),a:new Float32Array(2400*54),n:0,dirty:0,cap:2400};
gl.bindVertexArray(TRAIL.vao);gl.bindBuffer(gl.ARRAY_BUFFER,TRAIL.vb);gl.bufferData(gl.ARRAY_BUFFER,TRAIL.a.byteLength,gl.DYNAMIC_DRAW);
for(let i=0;i<3;i++){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,36,i*12)}gl.bindVertexArray(null);
// add a quad between two cross-sections [lx,ly,lz,rx,ry,rz]
function trailSeg(a,b){if(TRAIL.n>=TRAIL.cap)return;const o=TRAIL.n*54,t=TRAIL.a;let k=o;
  const put=(x,y,z,u)=>{t[k++]=x;t[k++]=y;t[k++]=z;t[k++]=0;t[k++]=1;t[k++]=0;t[k++]=u;t[k++]=0;t[k++]=1};
  put(a[0],a[1],a[2],-1);put(b[0],b[1],b[2],-1);put(a[3],a[4],a[5],1);put(a[3],a[4],a[5],1);put(b[0],b[1],b[2],-1);put(b[3],b[4],b[5],1);
  gl.bindBuffer(gl.ARRAY_BUFFER,TRAIL.vb);gl.bufferSubData(gl.ARRAY_BUFFER,o*4,t,o,54);TRAIL.n++}

// ---- particles ----
const PT={max:2600,a:new Float32Array(2600*8),n:0,vao:gl.createVertexArray(),buf:gl.createBuffer()};
gl.bindVertexArray(PT.vao);gl.bindBuffer(gl.ARRAY_BUFFER,PT.buf);gl.bufferData(gl.ARRAY_BUFFER,PT.a.byteLength,gl.DYNAMIC_DRAW);
gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,4,gl.FLOAT,false,32,0);gl.vertexAttribDivisor(0,1);
gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,4,gl.FLOAT,false,32,16);gl.vertexAttribDivisor(1,1);gl.bindVertexArray(null);
function ptPut(x,y,z,s,r,g,b,a){if(PT.n>=PT.max)return;const o=PT.n*8,t=PT.a;t[o]=x;t[o+1]=y;t[o+2]=z;t[o+3]=s;t[o+4]=r;t[o+5]=g;t[o+6]=b;t[o+7]=a;PT.n++}

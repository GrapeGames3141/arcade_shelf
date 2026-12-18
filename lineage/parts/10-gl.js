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
// slow cloud shadows drifting over the land
float cloud(vec3 W){vec2 p=W.xz*.016+vec2(uTime*.012,uTime*.007);float c=n3(vec3(p,2.))*.62+n3(vec3(p*2.3,5.))*.38;return mix(1.,.52,smoothstep(.52,.72,c));}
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
uniform mat4 uVP,uSVP;uniform float uSway,uT;out vec3 vW,vN,vL,vS;out vec4 vC;
`+GLSL_NOISE+`
void main(){vec3 p=aP,n=aN;float m=aC.a;
 if(m>2.5&&m<4.5||m>7.9){float f=m>7.9?2.1:m<3.5?2.4:6.5,a=m>7.9?.24:m<3.5?.17:.1;vec3 q=aP*f;float e=.15,n0=n3(q);
  vec3 g=vec3(n3(q+vec3(e,0,0))-n0,n3(q+vec3(0,e,0))-n0,n3(q+vec3(0,0,e))-n0)/e*f;
  p+=aN*(n0-.5)*a;g-=aN*dot(g,aN);n=normalize(aN-g*a);}
 vec4 w=aM*vec4(p,1.);
 w.xz+=uSway*aP.y*sin(uT*1.3+w.x*.35+w.z*.27)*.07*length(aM[1].xyz)*vec2(1.,.6);
 vec3 s2=max(vec3(dot(aM[0].xyz,aM[0].xyz),dot(aM[1].xyz,aM[1].xyz),dot(aM[2].xyz,aM[2].xyz)),1e-9);
 vN=mat3(aM)*(n/s2);vW=w.xyz;vL=aP;vC=aC;vec4 s=uSVP*w;vS=s.xyz*.5+.5;gl_Position=uVP*w;}`;
const FS_INST=`#version 300 es
`+GLSL_COMMON+`
in vec3 vW,vN,vL,vS;in vec4 vC;out vec4 o;uniform float uSway;uniform vec4 uOcc[24];uniform int uOccN;
void main(){
 if(uSway>.5&&uOccN>0){float dd=0.;for(int i=0;i<24;i++){if(i>=uOccN)break;vec4 c=uOcc[i];vec2 d=gl_FragCoord.xy-c.xy;float r=dot(d,d)/(c.z*c.z);if(r<1.&&gl_FragCoord.z<c.w)dd=max(dd,1.-r);}
  if(dd>0.&&fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))<min(.92,dd*2.4))discard;}
 vec3 N=normalize(vN);vec3 alb=vC.rgb;float m=vC.a,spec=.05;
 if(m>7.9){vec3 V=normalize(uCam-vW);float n=n3(vL*4.3+fract(m)*17.),ne=n3(vL*12.+3.),edge=1.-abs(dot(N,V));
  if(n+ne*.32<.33+edge*.5)discard;alb*=.68+.55*n;float sh=shadow(vS,dot(N,uSun))*cloud(vW);vec3 c=shade(alb,N,vW,sh,.03);
  c+=alb*uSunC*pow(max(dot(-V,uSun),0.),2.)*.4*sh;o=vec4(fin(c,vW),1.);return;}
 if(m>.5&&m<1.5){float sn=smoothstep(.18,.5,vL.y+(n3(vW*1.7)-.5)*.55)*smoothstep(-.2,.25,N.y);alb=mix(alb*(.7+.6*n3(vW*3.1)),vec3(.94,.96,1.),sn);}
 else if(m>1.5&&m<2.5){o=vec4(fin(alb*uEmis,vW),1.);return;}
 else if(m>2.5&&m<3.5){alb*=.9+.12*n3(vL*7.);spec=.22;}
 else if(m>3.5&&m<4.5){alb*=.8+.25*n3(vL*vec3(16.,5.,16.));}
 else if(m>5.5){float pt=fract(m)*4.,nA=n3(vL*5.3+vC.rgb*37.),nB=n3(vL*14.),k;   // patterned skin: mottled, spotted, striped or scaly; 7.x is wet skin
  if(pt<.5)k=mix(.84,1.06,smoothstep(.3,.7,nA));else if(pt<1.5)k=mix(.68,1.04,smoothstep(.38,.52,nA));
  else if(pt<2.5)k=mix(.7,1.05,smoothstep(-.3,.3,sin(vL.z*7.+vL.y*7.+nA*2.5)));else k=mix(.86,1.05,nB);
  alb*=k*(.94+.12*nB)*mix(1.14,.86,smoothstep(-.5,.7,N.y));spec=m>6.9?.5:.14;}
 else if(m>4.5){spec=.9;}
 float sh=shadow(vS,dot(N,uSun))*cloud(vW);
 o=vec4(fin(shade(alb,N,vW,sh,spec),vW),1.);}`;
const VS_DEPTH=`#version 300 es
layout(location=0)in vec3 aP;layout(location=2)in mat4 aM;layout(location=6)in vec4 aC;uniform mat4 uSVP;out vec3 vL;out float vM;
void main(){vL=aP;vM=aC.a;gl_Position=uSVP*(aM*vec4(aP,1.));}`;
const FS_DEPTHI=`#version 300 es
precision mediump float;in vec3 vL;in float vM;
`+GLSL_NOISE+`
void main(){if(vM>7.9&&n3(vL*4.3+fract(vM)*17.)+n3(vL*12.+3.)*.32<.42)discard;}`;
const FS_DEPTH=`#version 300 es
precision mediump float;void main(){}`;
// ---- particles ----
const VS_PART=`#version 300 es
layout(location=0)in vec4 aP;layout(location=1)in vec4 aC;uniform mat4 uVP;uniform vec3 uR,uU;out vec2 vQ;out vec4 vC;out vec3 vW;
void main(){vec2 q=vec2(float(gl_VertexID&1),float((gl_VertexID>>1)&1))*2.-1.;vQ=q;vC=aC;vW=aP.xyz+(uR*q.x+uU*q.y)*aP.w;gl_Position=uVP*vec4(vW,1.);}`;
const FS_PART=`#version 300 es
`+GLSL_COMMON+`
in vec2 vQ;in vec4 vC;in vec3 vW;out vec4 o;
void main(){float r=length(vQ);if(r>1.)discard;float a=vC.a*smoothstep(1.,.25,r);
 vec3 c=vC.rgb*(uAmb*.75+uSunC*.6);o=vec4(fin(c,vW),a);}`;

const PG={inst:mkProg(VS_INST,FS_INST),depth:mkProg(VS_DEPTH,FS_DEPTHI),part:mkProg(VS_PART,FS_PART)};

// ---- primitive meshes ----
const BOX=0,SPH=1,CONE=2,CYL=3,BALL=4,TAP=5,RING=6,TUFT=7,FROND=8,SPHL=9,NPR=10;   // SPHL: a low-poly sphere for distant foliage   // TAP narrows to 78% at the top (limbs, horns); RING is a flat band on the ground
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
function meshTaper(n,k){const v=[],idx=[],ny=1-k,nl=Math.hypot(1,ny);for(let i=0;i<=n;i++){const a=i/n*TAU,c=Math.cos(a),s=Math.sin(a);v.push(c,0,s,c/nl,ny/nl,s/nl,c*k,1,s*k,c/nl,ny/nl,s/nl)}
  for(let i=0;i<n;i++){const a=i*2;idx.push(a,a+1,a+2,a+2,a+1,a+3)}
  const c0=v.length/6;v.push(0,1,0,0,1,0);for(let i=0;i<=n;i++){const a=i/n*TAU;v.push(Math.cos(a)*k,1,Math.sin(a)*k,0,1,0)}
  for(let i=0;i<n;i++)idx.push(c0,c0+1+i,c0+2+i);return{v,idx}}
// a flat ring from radius ri to 1 with a rounded rim, lying in the XZ plane
function meshRing(n,ri){const v=[],idx=[];for(let i=0;i<=n;i++){const a=i/n*TAU,c=Math.cos(a),s=Math.sin(a);for(const[r,y,nr,ny]of[[ri,0,-.5,.85],[ri+(1-ri)*.25,1,0,1],[1-(1-ri)*.25,1,0,1],[1,0,.6,.8]])v.push(c*r,y,s*r,c*nr,ny,s*nr)}
  for(let i=0;i<n;i++)for(let k=0;k<3;k++){const a=i*4+k,b=a+4;idx.push(a,b,a+1,a+1,b,b+1)}return{v,idx}}
// a tuft of curved grass blades, about 1 high; normals lean up so a field lights evenly
function meshTuft(nb){const v=[],idx=[],r=RNG(7);for(let b=0;b<nb;b++){const a=b/nb*TAU+r()*.6,lean=.25+r()*.4,h=.65+r()*.4,w=.045+r()*.025,ox=Math.cos(a),oz=Math.sin(a),sx=-oz,sz=ox,b0=v.length/6;
    for(let s=0;s<=3;s++){const t=s/3,off=lean*h*t*t,x=ox*(.06+off),z=oz*(.06+off),y=h*t*(1-.15*t*t),hw=w*(1-t*.92),nx=ox*.35,nz=oz*.35;
      v.push(x-sx*hw,y,z-sz*hw,nx,.94,nz,x+sx*hw,y,z+sz*hw,nx,.94,nz)}
    for(let s=0;s<3;s++){const q=b0+s*2;idx.push(q,q+1,q+2,q+1,q+3,q+2)}}return{v,idx}}
// a fern: fronds that arch out and droop, widest in the middle
function meshFrond(nf){const v=[],idx=[],r=RNG(11);for(let f=0;f<nf;f++){const a=f/nf*TAU+r()*.4,len=.8+r()*.35,ox=Math.cos(a),oz=Math.sin(a),sx=-oz,sz=ox,b0=v.length/6;
    for(let s=0;s<=5;s++){const t=s/5,x=ox*len*t,z=oz*len*t,y=len*(.95*t-.85*t*t)+.05,hw=.16*len*Math.sin(Math.min(1,t*1.15)*PI)*(1-t*.3);
      v.push(x-sx*hw,y-hw*.25,z-sz*hw,ox*.3,.95,oz*.3,x,y+hw*.12,z,ox*.15,1,oz*.15,x+sx*hw,y-hw*.25,z+sz*hw,ox*.3,.95,oz*.3)}
    for(let s=0;s<5;s++){const q=b0+s*3;idx.push(q,q+3,q+1,q+1,q+3,q+4,q+1,q+4,q+2,q+2,q+4,q+5)}}return{v,idx}}
function meshBox(){const v=[],idx=[];const F=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
  for(const n of F){const u=[n[1],n[2],n[0]],w=[n[2],n[0],n[1]],b=v.length/6;
   for(const[s,t]of[[-1,-1],[1,-1],[1,1],[-1,1]])v.push((n[0]+u[0]*s+w[0]*t)*.5,(n[1]+u[1]*s+w[1]*t)*.5,(n[2]+u[2]*s+w[2]*t)*.5,n[0],n[1],n[2]);
   idx.push(b,b+1,b+2,b,b+2,b+3)}return{v,idx}}
const PRIM=[];
function bindInst(buf,off){gl.bindBuffer(gl.ARRAY_BUFFER,buf);for(let i=0;i<4;i++){gl.enableVertexAttribArray(2+i);gl.vertexAttribPointer(2+i,4,gl.FLOAT,false,80,off+i*16);gl.vertexAttribDivisor(2+i,1)}
  gl.enableVertexAttribArray(6);gl.vertexAttribPointer(6,4,gl.FLOAT,false,80,off+64);gl.vertexAttribDivisor(6,1)}
function Batch(){this.a=new Float32Array(20*512);this.n=0}
[meshBox(),meshSphere(18,12),meshCone(10),meshCyl(10),meshSphere(56,40),meshTaper(12,.78),meshRing(40,.8),meshTuft(9),meshFrond(7),meshSphere(10,7)].forEach((m,i)=>{
  fixWinding(m.v,m.idx);const vb=gl.createBuffer(),ib=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(m.v),gl.STATIC_DRAW);
  const mk=()=>{const vao=gl.createVertexArray(),buf=gl.createBuffer();gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vb);
    gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,24,0);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,3,gl.FLOAT,false,24,12);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(m.idx),gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,80*512,gl.DYNAMIC_DRAW);bindInst(buf,0);gl.bindVertexArray(null);return{vao,buf,cap:512}};
  PRIM[i]={n:m.idx.length,dyn:mk(),stat:mk(),gc:mk()}});
const DB=[],SB=[],GB=[];for(let i=0;i<NPR;i++){DB.push(new Batch());SB.push(new Batch());GB.push(new Batch())}
let TB=DB;
// add one primitive instance with the current stack matrix
function P(pr,c,mat){const b=TB[pr];if((b.n+1)*20>b.a.length){const a=new Float32Array(b.a.length*2);a.set(b.a);b.a=a}
  const o=b.n*20,a=b.a;a.set(MS.m,o);a[o+16]=c[0];a[o+17]=c[1];a[o+18]=c[2];a[o+19]=mat||0;b.n++}
function uploadBatch(g,b){gl.bindBuffer(gl.ARRAY_BUFFER,g.buf);if(b.n>g.cap){g.cap=Math.max(b.n,g.cap*2);gl.bufferData(gl.ARRAY_BUFFER,g.cap*80,gl.DYNAMIC_DRAW)}
  if(b.n)gl.bufferSubData(gl.ARRAY_BUFFER,0,b.a,0,b.n*20)}
function uploadDyn(){for(let i=0;i<NPR;i++)uploadBatch(PRIM[i].dyn,DB[i])}
function uploadStat(){for(let i=0;i<NPR;i++)uploadBatch(PRIM[i].stat,SB[i])}
function uploadCover(){for(let i=0;i<NPR;i++)uploadBatch(PRIM[i].gc,GB[i])}
function drawCover(sway){if(sway)gl.uniform1f(sway,1);for(let i=0;i<NPR;i++)if(GB[i].n){gl.bindVertexArray(PRIM[i].gc.vao);gl.drawElementsInstanced(gl.TRIANGLES,PRIM[i].n,gl.UNSIGNED_SHORT,0,GB[i].n)}gl.bindVertexArray(null)}
// draw dynamic batches plus a range of the static batches (statRange[pr]=[start,count])
function drawPrims(statRange,sway){for(let i=0;i<NPR;i++){const p=PRIM[i];
  if(DB[i].n){if(sway)gl.uniform1f(sway,0);gl.bindVertexArray(p.dyn.vao);gl.drawElementsInstanced(gl.TRIANGLES,p.n,gl.UNSIGNED_SHORT,0,DB[i].n)}
  const r=statRange&&statRange[i];if(r&&r[1]>0){if(sway)gl.uniform1f(sway,1);gl.bindVertexArray(p.stat.vao);bindInst(p.stat.buf,r[0]*80);gl.drawElementsInstanced(gl.TRIANGLES,p.n,gl.UNSIGNED_SHORT,0,r[1])}}
  gl.bindVertexArray(null)}

// ---- shadow map ----
const SHD={fbo:gl.createFramebuffer(),tex:null,size:0,m:new Float32Array(16)};
function setShadowSize(n){if(SHD.size===n)return;SHD.size=n;if(SHD.tex)gl.deleteTexture(SHD.tex);SHD.tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,SHD.tex);
  gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,n,n);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL);
  gl.bindFramebuffer(gl.FRAMEBUFFER,SHD.fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,SHD.tex,0);gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);gl.bindFramebuffer(gl.FRAMEBUFFER,null)}


// ---- particles ----
const PT={max:2600,a:new Float32Array(2600*8),n:0,vao:gl.createVertexArray(),buf:gl.createBuffer()};
gl.bindVertexArray(PT.vao);gl.bindBuffer(gl.ARRAY_BUFFER,PT.buf);gl.bufferData(gl.ARRAY_BUFFER,PT.a.byteLength,gl.DYNAMIC_DRAW);
gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,4,gl.FLOAT,false,32,0);gl.vertexAttribDivisor(0,1);
gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,4,gl.FLOAT,false,32,16);gl.vertexAttribDivisor(1,1);gl.bindVertexArray(null);
function ptPut(x,y,z,s,r,g,b,a){if(PT.n>=PT.max)return;const o=PT.n*8,t=PT.a;t[o]=x;t[o+1]=y;t[o+2]=z;t[o+3]=s;t[o+4]=r;t[o+5]=g;t[o+6]=b;t[o+7]=a;PT.n++}

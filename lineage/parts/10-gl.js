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
// filmic tone curve (after AgX, in Benjamin Wrensch's compact form): bright colours roll off toward white instead of clipping
const GLSL_TONE=`
vec3 tone(vec3 c){const mat3 A=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104);
 const mat3 B=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116);
 c=A*max(c,0.);c=clamp((log2(max(c,1e-7))+12.47393)/16.5,0.,1.);vec3 x=c*c,y=x*x;c=15.5*y*x-40.14*y*c+31.96*y-6.868*x*c+.4298*x+.1191*c-.00232;
 c=pow(max(c,0.),vec3(1.2));float l=dot(c,vec3(.2126,.7152,.0722));c=l+(c-l)*1.12;return clamp(B*c,0.,1.);}
`;
const GLSL_COMMON=`precision highp float;precision highp sampler2DShadow;precision highp sampler2DArray;
uniform vec3 uSun,uSunC,uAmb,uGnd,uFogC,uCam;uniform float uFog,uTaps,uShT,uEmis,uTime,uDirect,uSea,uStudio;uniform sampler2DShadow uSh;
`+GLSL_NOISE+GLSL_TONE+`
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
float shadow(vec3 p,float ndl){
 if(p.x<0.||p.x>1.||p.y<0.||p.y>1.||p.z>1.)return 1.;
 p.z-=.0006+.0016*(1.-clamp(ndl,0.,1.));float r=0.;
 if(uTaps<1.5)r=texture(uSh,p);
 else if(uTaps<4.5){for(int i=0;i<4;i++){vec2 o=vec2(float(i&1)-.5,float(i>>1)-.5)*1.7*uShT;r+=texture(uSh,vec3(p.xy+o,p.z));}r*=.25;}
 else{float a=ign(gl_FragCoord.xy)*6.2832;for(float i=0.;i<16.;i++){if(i>=uTaps)break;float t=a+i*2.39996;r+=texture(uSh,vec3(p.xy+vec2(cos(t),sin(t))*sqrt((i+.5)/uTaps)*2.6*uShT,p.z));}r/=uTaps;}
 float e=smoothstep(.5,.42,max(abs(p.x-.5),abs(p.y-.5)));return mix(1.,r,e);}
// slow cloud shadows drifting over the land
float cloud(vec3 W){if(uStudio>.5)return 1.;vec2 p=W.xz*.012+vec2(uTime*.010,uTime*.006);float c=n3(vec3(p,2.))*.6+n3(vec3(p*2.4,5.))*.28+n3(vec3(p*5.3,8.))*.12;return mix(1.,.42,smoothstep(.5,.72,c));}
vec3 skyAmb(vec3 N){return mix(uGnd,uAmb,N.y*.5+.5);}
// light on a surface: sun (GGX highlight), sky and ground bounce. ao darkens only the indirect part
vec3 lit(vec3 alb,vec3 N,vec3 V,float rough,float f0,float sh,float ao){
 float nl=max(dot(N,uSun),0.),nv=max(dot(N,V),.04);vec3 H=normalize(uSun+V);float nh=max(dot(N,H),0.),vh=max(dot(V,H),0.),a=rough*rough,a2=a*a,d=nh*nh*(a2-1.)+1.;
 float D=a2/(d*d),k=a*.5+.03,G=1./((nv*(1.-k)+k)*(nl*(1.-k)+k)),F=f0+(1.-f0)*pow(1.-vh,5.);
 vec3 c=alb*(skyAmb(N)*ao+uSunC*nl*sh);c+=uSunC*min(D*G*F*.08,6.)*nl*sh;
 vec3 R=reflect(-V,N);float fr=f0+(max(1.-rough,f0)-f0)*pow(1.-nv,5.);c+=skyAmb(R)*fr*ao*(1.-rough*.6);return c;}
// what is seen through water: colour lost with depth, red first, and the blue-green light scattered back
vec3 under(vec3 c,vec3 W){float d=uSea-W.y;if(d<=0.)return c;float up=max(normalize(uCam-W).y,.3),p=d*(1.+1./up);vec3 T=exp(-vec3(.42,.105,.085)*p);
 return c*T+vec3(.010,.085,.105)*(uAmb*1.1+uSunC*.32)*(1.-exp(-p*.2));}
vec3 fin(vec3 c,vec3 W){c=under(c,W);vec3 D=W-uCam;float dist=length(D);D/=dist;float hz=exp(-max(W.y-uSea,0.)*.035);
 vec3 T=exp(-dist*uFog*hz*vec3(.78,1.,1.28));float sf=max(dot(D,uSun),0.);
 c=c*T+(uFogC+uSunC*(pow(sf,8.)*.12))*(1.-T);if(uDirect>.5)c=tone(c);return c;}
vec3 lin(vec3 c){return pow(c,vec3(2.2));}
`;
// ---- instanced primitive program (markers, blasts, falling rocks) ----
const VS_INST=`#version 300 es
layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in mat4 aM;layout(location=6)in vec4 aC;
uniform mat4 uVP,uSVP;out vec3 vW,vN,vL,vS;out vec4 vC;
void main(){vec4 w=aM*vec4(aP,1.);vec3 s2=max(vec3(dot(aM[0].xyz,aM[0].xyz),dot(aM[1].xyz,aM[1].xyz),dot(aM[2].xyz,aM[2].xyz)),1e-9);
 vN=mat3(aM)*(aN/s2);vW=w.xyz;vL=aP;vC=aC;vec4 s=uSVP*w;vS=s.xyz*.5+.5;gl_Position=uVP*w;}`;
const FS_INST=`#version 300 es
`+GLSL_COMMON+`
in vec3 vW,vN,vL,vS;in vec4 vC;out vec4 o;
void main(){vec3 N=normalize(vN),alb=lin(vC.rgb),V=normalize(uCam-vW);if(dot(N,V)<0.)N=-N;float m=vC.a;
 if(m>1.5&&m<2.5){o=vec4(fin(alb*uEmis,vW),1.);return;}
 o=vec4(fin(lit(alb,N,V,m>4.5?.25:.75,.04,shadow(vS,dot(N,uSun))*cloud(vW),1.),vW),1.);}`;
const VS_DEPTH=`#version 300 es
layout(location=0)in vec3 aP;layout(location=2)in mat4 aM;uniform mat4 uSVP;
void main(){gl_Position=uSVP*(aM*vec4(aP,1.));}`;
const FS_DEPTH=`#version 300 es
precision mediump float;void main(){}`;
// ---- particles ----
const VS_PART=`#version 300 es
layout(location=0)in vec4 aP;layout(location=1)in vec4 aC;uniform mat4 uVP;uniform vec3 uR,uU;out vec2 vQ;out vec4 vC;out vec3 vW;out float vSd;
void main(){vec2 q=vec2(float(gl_VertexID&1),float((gl_VertexID>>1)&1))*2.-1.;vQ=q;vC=aC;vSd=float(gl_InstanceID)*1.7;vW=aP.xyz+(uR*q.x+uU*q.y)*aP.w;gl_Position=uVP*vec4(vW,1.);}`;
const FS_PART=`#version 300 es
`+GLSL_COMMON+`
in vec2 vQ;in vec4 vC;in vec3 vW;in float vSd;out vec4 o;
void main(){float r=length(vQ)+(n3(vec3(vQ*2.2,vSd))-.5)*.5;if(r>1.)discard;float a=vC.a*smoothstep(1.,.2,r);float hot=max(vC.r-1.,0.);
 vec3 c=lin(min(vC.rgb,1.))*(uAmb*.8+uSunC*.42)+lin(vC.rgb)*hot*3.;o=vec4(fin(c,vW),a);}`;

const PG={inst:mkProg(VS_INST,FS_INST),depth:mkProg(VS_DEPTH,FS_DEPTH),part:mkProg(VS_PART,FS_PART)};

// ---- primitive meshes ----
const BOX=0,SPH=1,CONE=2,CYL=3,TAP=4,RING=5,NPR=6;   // TAP narrows to 78% at the top (limbs, horns); RING is a flat band on the ground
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
function meshBox(){const v=[],idx=[];const F=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
  for(const n of F){const u=[n[1],n[2],n[0]],w=[n[2],n[0],n[1]],b=v.length/6;
   for(const[s,t]of[[-1,-1],[1,-1],[1,1],[-1,1]])v.push((n[0]+u[0]*s+w[0]*t)*.5,(n[1]+u[1]*s+w[1]*t)*.5,(n[2]+u[2]*s+w[2]*t)*.5,n[0],n[1],n[2]);
   idx.push(b,b+1,b+2,b,b+2,b+3)}return{v,idx}}
const PRIM=[];
function bindInst(buf,off){gl.bindBuffer(gl.ARRAY_BUFFER,buf);for(let i=0;i<4;i++){gl.enableVertexAttribArray(2+i);gl.vertexAttribPointer(2+i,4,gl.FLOAT,false,80,off+i*16);gl.vertexAttribDivisor(2+i,1)}
  gl.enableVertexAttribArray(6);gl.vertexAttribPointer(6,4,gl.FLOAT,false,80,off+64);gl.vertexAttribDivisor(6,1)}
function Batch(){this.a=new Float32Array(20*512);this.n=0}
const PMESH=[meshBox(),meshSphere(18,12),meshCone(12),meshCyl(12),meshTaper(12,.78),meshRing(56,.935)];PMESH.forEach((m,i)=>{
  fixWinding(m.v,m.idx);const vb=gl.createBuffer(),ib=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(m.v),gl.STATIC_DRAW);
  const mk=()=>{const vao=gl.createVertexArray(),buf=gl.createBuffer();gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vb);
    gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,24,0);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,3,gl.FLOAT,false,24,12);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(m.idx),gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,80*512,gl.DYNAMIC_DRAW);bindInst(buf,0);gl.bindVertexArray(null);return{vao,buf,cap:512}};
  PRIM[i]={n:m.idx.length,dyn:mk()}});
const DB=[];for(let i=0;i<NPR;i++)DB.push(new Batch());
let TB=DB;
// add one primitive instance with the current stack matrix
function P(pr,c,mat){const b=TB[pr];if((b.n+1)*20>b.a.length){const a=new Float32Array(b.a.length*2);a.set(b.a);b.a=a}
  const o=b.n*20,a=b.a;a.set(MS.m,o);a[o+16]=c[0];a[o+17]=c[1];a[o+18]=c[2];a[o+19]=mat||0;b.n++}
function uploadBatch(g,b){gl.bindBuffer(gl.ARRAY_BUFFER,g.buf);if(b.n>g.cap){g.cap=Math.max(b.n,g.cap*2);gl.bufferData(gl.ARRAY_BUFFER,g.cap*80,gl.DYNAMIC_DRAW)}
  if(b.n)gl.bufferSubData(gl.ARRAY_BUFFER,0,b.a,0,b.n*20)}
function uploadDyn(){for(let i=0;i<NPR;i++)uploadBatch(PRIM[i].dyn,DB[i])}
function drawPrims(){for(let i=0;i<NPR;i++)if(DB[i].n){gl.bindVertexArray(PRIM[i].dyn.vao);gl.drawElementsInstanced(gl.TRIANGLES,PRIM[i].n,gl.UNSIGNED_SHORT,0,DB[i].n)}gl.bindVertexArray(null)}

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

// ===== post: the scene is drawn offscreen (multisampled), then ambient occlusion, bloom and colour grading =====
// LOW draws straight to the screen. MEDIUM adds bloom and grading, HIGH adds half-size occlusion, MAX full-size occlusion with more samples.
const POST={ok:true,on:false,w:0,h:0,ms:0,fb:{},tex:{},hdr:!!(gl.getExtension('EXT_color_buffer_float')||gl.getExtension('EXT_color_buffer_half_float'))};gl.getExtension('OES_texture_float_linear');
const VS_FULL=`#version 300 es
out vec2 vUV;void main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));vUV=p;gl_Position=vec4(p*2.-1.,0.,1.);}`;
const FS_AO=`#version 300 es
precision highp float;uniform highp sampler2D uDepth;uniform vec2 uPx,uTan;uniform float uN,uF,uR,uSamp,uStr;in vec2 vUV;out vec4 o;
float lin(float d){float z=d*2.-1.;return 2.*uN*uF/(uF+uN-z*(uF-uN));}
vec3 vpos(vec2 uv){float z=lin(texture(uDepth,uv).r);return vec3((uv*2.-1.)*uTan*z,-z);}
void main(){float d=texture(uDepth,vUV).r;if(d>=.99999){o=vec4(1.);return;}
 vec3 P=vpos(vUV),pr=vpos(vUV+vec2(uPx.x,0.)),pl=vpos(vUV-vec2(uPx.x,0.)),pu=vpos(vUV+vec2(0.,uPx.y)),pd=vpos(vUV-vec2(0.,uPx.y));
 vec3 dx=abs(pr.z-P.z)<abs(P.z-pl.z)?pr-P:P-pl,dy=abs(pu.z-P.z)<abs(P.z-pd.z)?pu-P:P-pd,N=normalize(cross(dx,dy));
 float rad=uR/(-P.z)/uTan.y*.5,ang=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832,ao=0.;
 for(float i=0.;i<32.;i++){if(i>=uSamp)break;float t=(i+.5)/uSamp,a=ang+i*2.39996;vec2 off=vec2(cos(a),sin(a))*rad*sqrt(t);
  vec3 S=vpos(vUV+off*vec2(uPx.x/uPx.y,1.)),v=S-P;float l=length(v);ao+=max(0.,dot(v,N)/l-.12)*(1.-smoothstep(uR*.6,uR*1.4,l));}
 o=vec4(vec3(clamp(1.-ao/uSamp*uStr,0.,1.)),1.);}`;
const FS_AOBLUR=`#version 300 es
precision highp float;uniform sampler2D uAO;uniform highp sampler2D uDepth;uniform vec2 uPx;uniform float uN,uF;in vec2 vUV;out vec4 o;
float lin(float d){float z=d*2.-1.;return 2.*uN*uF/(uF+uN-z*(uF-uN));}
void main(){float z0=lin(texture(uDepth,vUV).r),s=0.,w=0.;
 for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){vec2 uv=vUV+vec2(float(i),float(j))*uPx;float z=lin(texture(uDepth,uv).r),k=exp(-abs(z-z0)/(z0*.03+.05));s+=texture(uAO,uv).r*k;w+=k;}
 o=vec4(vec3(s/w),1.);}`;
// bloom: a 13-tap bright-pass downsample, then separable blurs at quarter and eighth size
const FS_BRIGHT=`#version 300 es
precision highp float;uniform sampler2D uC;uniform vec2 uPx;in vec2 vUV;out vec4 o;
vec3 q(vec2 o2){vec3 c=texture(uC,vUV+o2*uPx).rgb;float l=max(c.r,max(c.g,c.b));return min(c,vec3(12.))*smoothstep(1.3,4.,l);}
void main(){vec3 c=q(vec2(0))*.125+(q(vec2(-1,-1))+q(vec2(1,-1))+q(vec2(-1,1))+q(vec2(1,1)))*.125+(q(vec2(-2,-2))+q(vec2(2,-2))+q(vec2(-2,2))+q(vec2(2,2)))*.03125
 +(q(vec2(-2,0))+q(vec2(2,0))+q(vec2(0,-2))+q(vec2(0,2)))*.0625+(q(vec2(-1,0))+q(vec2(1,0))+q(vec2(0,-1))+q(vec2(0,1)))*.0625;o=vec4(c,1.);}`;
const FS_BLUR=`#version 300 es
precision highp float;uniform sampler2D uC;uniform vec2 uDir;in vec2 vUV;out vec4 o;
void main(){vec3 c=texture(uC,vUV).rgb*.2270;c+=(texture(uC,vUV+uDir*1.3846).rgb+texture(uC,vUV-uDir*1.3846).rgb)*.3162;c+=(texture(uC,vUV+uDir*3.2308).rgb+texture(uC,vUV-uDir*3.2308).rgb)*.0703;o=vec4(c,1.);}`;
const FS_FINAL=`#version 300 es
precision highp float;uniform sampler2D uC,uAO,uB1,uB2;uniform float uAOk,uBl,uSat,uCon,uVig,uTime,uExp,uShp;uniform vec3 uTint;uniform vec2 uPx;in vec2 vUV;out vec4 o;
`+GLSL_TONE+`
void main(){vec3 c=texture(uC,vUV).rgb;float ao=texture(uAO,vUV).r;
 if(uShp>0.){vec3 b=(texture(uC,vUV+vec2(uPx.x,0.)).rgb+texture(uC,vUV-vec2(uPx.x,0.)).rgb+texture(uC,vUV+vec2(0.,uPx.y)).rgb+texture(uC,vUV-vec2(0.,uPx.y)).rgb)*.25;vec3 s=c+(c-b)*uShp;c=clamp(s,min(c,b)*.6,max(c,b)*1.5);}
 c*=mix(vec3(1.),pow(vec3(ao),vec3(1.15,1.05,.95)),uAOk);c+=(texture(uB1,vUV).rgb*.6+texture(uB2,vUV).rgb*.7)*uBl;c*=uTint*uExp;
 vec2 d=vUV-.5;c*=1.-uVig*smoothstep(.25,.95,length(d*vec2(1.2,1.)));c=tone(c);
 float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,uSat);c=mix(c,c*c*(3.-2.*c),uCon);
 c+=(fract(sin(dot(gl_FragCoord.xy+uTime,vec2(12.9898,78.233)))*43758.5453)-.5)/255.;o=vec4(c,1.);}`;
PG.ao=mkProg(VS_FULL,FS_AO);PG.aoBlur=mkProg(VS_FULL,FS_AOBLUR);PG.bright=mkProg(VS_FULL,FS_BRIGHT);PG.blur=mkProg(VS_FULL,FS_BLUR);PG.final=mkProg(VS_FULL,FS_FINAL);
const FULLVAO=gl.createVertexArray();
function texRT(w,h,fmt,ifmt,type,filter){const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,ifmt,w,h,0,fmt,type,null);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,filter);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,filter);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);return t}
function fbFor(tex,depthTex){const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);if(tex)gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
  if(depthTex)gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,depthTex,0);return f}
function postFree(){for(const k in POST.fb)gl.deleteFramebuffer(POST.fb[k]);for(const k in POST.tex)gl.deleteTexture(POST.tex[k]);if(POST.rbC){gl.deleteRenderbuffer(POST.rbC);gl.deleteRenderbuffer(POST.rbD)}POST.fb={};POST.tex={};POST.rbC=null;POST.w=0}
function postSetup(w,h){const ms=Math.min(Q.msaa||0,gl.getParameter(gl.MAX_SAMPLES)||0);if(POST.w===w&&POST.h===h&&POST.ms===ms&&POST.aoS===Q.ao)return POST.ok;postFree();POST.w=w;POST.h=h;POST.ms=ms;POST.aoS=Q.ao;
  const T=POST.tex,F=POST.fb;
  T.col=texRT(w,h,gl.RGBA,gl.RGBA16F,gl.HALF_FLOAT,gl.LINEAR);T.dep=texRT(w,h,gl.DEPTH_COMPONENT,gl.DEPTH_COMPONENT24,gl.UNSIGNED_INT,gl.NEAREST);F.rs=fbFor(T.col,T.dep);
  if(ms>1){POST.rbC=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,POST.rbC);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,ms,gl.RGBA16F,w,h);
    POST.rbD=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,POST.rbD);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,ms,gl.DEPTH_COMPONENT24,w,h);
    F.ms=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,F.ms);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,POST.rbC);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,POST.rbD);
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE){gl.deleteFramebuffer(F.ms);delete F.ms;POST.ms=0}}
  const ad=Q.ao>1?1:2,aw=Math.max(1,w/ad|0),ah=Math.max(1,h/ad|0);POST.aw=aw;POST.ah=ah;T.ao=texRT(aw,ah,gl.RGBA,gl.RGBA8,gl.UNSIGNED_BYTE,gl.LINEAR);T.ao2=texRT(aw,ah,gl.RGBA,gl.RGBA8,gl.UNSIGNED_BYTE,gl.LINEAR);F.ao=fbFor(T.ao);F.ao2=fbFor(T.ao2);
  const bw=Math.max(1,w/4|0),bh=Math.max(1,h/4|0),cw=Math.max(1,w/8|0),ch=Math.max(1,h/8|0);POST.b=[bw,bh,cw,ch];
  for(const[k,a,b]of[['b1',bw,bh],['b2',bw,bh],['c1',cw,ch],['c2',cw,ch]]){T[k]=texRT(a,b,gl.RGBA,gl.RGBA16F,gl.HALF_FLOAT,gl.LINEAR);F[k]=fbFor(T[k])}
  T.white=texRT(1,1,gl.RGBA,gl.RGBA8,gl.UNSIGNED_BYTE,gl.LINEAR);gl.bindTexture(gl.TEXTURE_2D,T.white);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([255,255,255,255]));
  gl.bindFramebuffer(gl.FRAMEBUFFER,F.rs);POST.ok=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  if(!POST.ok)console.warn('post-processing unavailable');return POST.ok}
// the target the scene should be drawn into
function postTarget(w,h){if(!Q.post||!postSetup(w,h)){POST.on=false;return null}return POST.fb.ms||POST.fb.rs}
function pass(prog,fb,w,h,tex){gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.viewport(0,0,w,h);gl.useProgram(prog);let u=0;for(const k in tex){gl.activeTexture(gl.TEXTURE0+u);gl.bindTexture(gl.TEXTURE_2D,tex[k]);gl.uniform1i(prog.u[k],u);u++}
  gl.bindVertexArray(FULLVAO);gl.drawArrays(gl.TRIANGLES,0,3)}
function postFinish(w,h,T){const F=POST.fb,X=POST.tex;gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.disable(gl.CULL_FACE);gl.depthMask(true);
  if(F.ms){gl.bindFramebuffer(gl.READ_FRAMEBUFFER,F.ms);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,F.rs);gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT,gl.NEAREST);gl.bindFramebuffer(gl.READ_FRAMEBUFFER,null);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,null)}
  const tH=Math.tan(CAM.fov*PI/360),asp=w/h;let aoTex=X.white;
  if(Q.ao){const p=PG.ao;gl.useProgram(p);gl.uniform2f(p.u.uPx,1/POST.aw,1/POST.ah);gl.uniform2f(p.u.uTan,tH*asp,tH);gl.uniform1f(p.u.uN,1.2);gl.uniform1f(p.u.uF,3000);
    gl.uniform1f(p.u.uR,clamp(CAM.dist*.035,1.2,7));gl.uniform1f(p.u.uSamp,Q.ao>1?16:9);gl.uniform1f(p.u.uStr,1.9);pass(p,F.ao,POST.aw,POST.ah,{uDepth:X.dep});
    const b=PG.aoBlur;gl.useProgram(b);gl.uniform2f(b.u.uPx,1/POST.aw,1/POST.ah);gl.uniform1f(b.u.uN,1.2);gl.uniform1f(b.u.uF,3000);pass(b,F.ao2,POST.aw,POST.ah,{uAO:X.ao,uDepth:X.dep});aoTex=X.ao2}
  const[bw,bh,cw,ch]=POST.b,br=PG.bright,bl=PG.blur;gl.useProgram(br);gl.uniform2f(br.u.uPx,1/w,1/h);pass(br,F.b1,bw,bh,{uC:X.col});
  gl.useProgram(bl);gl.uniform2f(bl.u.uDir,1/bw,0);pass(bl,F.b2,bw,bh,{uC:X.b1});gl.uniform2f(bl.u.uDir,0,1/bh);pass(bl,F.b1,bw,bh,{uC:X.b2});
  gl.uniform2f(bl.u.uDir,1/cw,0);pass(bl,F.c2,cw,ch,{uC:X.b1});gl.uniform2f(bl.u.uDir,0,1/ch);pass(bl,F.c1,cw,ch,{uC:X.c2});
  // grading follows the climate: warmer and hazier in hothouse eras, cooler in ice ages, flat and grey under ash
  const g=PG.final,hot=clamp((CLIM.dT-6)/8,0,1),ice=clamp(-CLIM.dT/8,0,1),ash=clamp(ASH,0,1);gl.useProgram(g);
  gl.uniform1f(g.u.uAOk,Q.ao?.8:0);gl.uniform1f(g.u.uBl,.09);gl.uniform1f(g.u.uSat,1-ash*.35);gl.uniform1f(g.u.uCon,.3);gl.uniform1f(g.u.uVig,.2);gl.uniform1f(g.u.uTime,(G.clock||0)%100);gl.uniform1f(g.u.uExp,1.16);gl.uniform1f(g.u.uShp,.35);gl.uniform2f(g.u.uPx,1/w,1/h);
  gl.uniform3f(g.u.uTint,1+hot*.03-ice*.03,1,1-hot*.05+ice*.04);
  pass(g,null,w,h,{uC:X.col,uAO:aoTex,uB1:X.b1,uB2:X.c1});gl.activeTexture(gl.TEXTURE0);gl.enable(gl.DEPTH_TEST);gl.bindVertexArray(null)}

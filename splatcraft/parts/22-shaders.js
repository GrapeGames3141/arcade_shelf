/* =========================================================================
   All the shaders. One output each, no shadow lookups in vertex shaders,
   nothing big: Windows builds these with Direct3D's own compiler.
   ========================================================================= */
const G_COMMON = FRAME_GLSL + `
#define TAU 6.2831853
float h12(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec3 lin(vec3 c){ return c*(c*(c*.305306011+.682171111)+.012522878); }
vec3 skyBase(vec3 d){
  float y=max(d.y,0.); vec3 c=mix(uHor.rgb,uZen.rgb,pow(y,.5)); float s=max(dot(d,uSun.xyz),0.);
  c+=uGlow.rgb*(pow(s,5.)*.55*(1.-y*.7)+pow(s,48.)*.6); return c; }
vec3 fogCol(vec3 d){ return skyBase(normalize(vec3(d.x,max(d.y,0.)*.35+.03,d.z))); }
vec3 applyFog(vec3 c,vec3 wp,float sky){
  vec3 v=wp-uCam.xyz; float d=length(v); vec3 dir=v/max(d,.001);
  if(uMisc.z>.5){ c*=exp(-d*vec3(.16,.05,.035)); return mix(c,uCave.rgb,1.-exp(-d*uCave.w)); }
  float lo=exp(-max(wp.y,0.)*uHor.w), f=1.-exp(-pow(d*uZen.w*(.30+.70*lo),1.4)), s=smoothstep(.02,.32,sky);
  c=mix(c,fogCol(dir),f*s); return mix(c,uCave.rgb,(1.-exp(-d*uCave.w))*(1.-s)); }
`;
const G_LIGHT = `
uniform sampler2DArrayShadow uShadow; uniform sampler3D uLight;
vec4 lightVol(vec3 p,float vs){ vec2 e=abs(p.xz-uLVc.xy); float f=1.-smoothstep(uLVc.z-8.,uLVc.z-1.,max(e.x,e.y)); return mix(vec4(0.,0.,0.,vs),textureLod(uLight,vec3(p.x,p.y+64.,p.z)*uLVs.xyz,0.),f); }
float sunShadow(vec3 wp,vec3 n){
  float d=distance(wp,uCam.xyz), l=d<uShR.x?0.:d<uShR.y?1.:2., k=l<.5?.035:l<1.5?.11:.38; vec3 p=wp+n*k*1.4+uSun.xyz*k*.6;
  vec4 q=l<.5?uS0*vec4(p,1.):l<1.5?uS1*vec4(p,1.):uS2*vec4(p,1.); vec3 s=q.xyz*.5+.5; float a=0., t=uShR.w, r=h12(gl_FragCoord.xy)*TAU; vec2 e=vec2(cos(r),sin(r))*t*1.15, g=vec2(-e.y,e.x);
  a+=texture(uShadow,vec4(s.xy+e,l,s.z)); a+=texture(uShadow,vec4(s.xy-e,l,s.z)); a+=texture(uShadow,vec4(s.xy+g,l,s.z)); a+=texture(uShadow,vec4(s.xy-g,l,s.z)); a+=texture(uShadow,vec4(s.xy,l,s.z));
  return mix(a*.2,1.,smoothstep(uShR.z*.86,uShR.z,d)); }
vec3 lampLight(vec3 v){ vec3 f=v*v*(v*.62+.38); return vec3(1.,.50,.20)*f.r*3.3+vec3(.16,.72,.80)*f.g*1.7+vec3(1.,.26,.075)*f.b*2.6; }
vec3 pointLights(vec3 wp,vec3 n,float wrap){ vec3 c=vec3(0.); for(int i=0;i<8;i++){ vec4 l=uPL[i]; if(l.w<=0.) break; vec3 v=l.xyz-wp; float d=length(v), a=max(1.-d/l.w,0.); c+=uPC[i].rgb*a*a/(1.+d*d*.05)*(.32+.68*smoothstep(0.,5.5,d))*(max(dot(n,v/max(d,.01)),0.)*(1.-wrap)+wrap); } return c; }
vec3 lightIn(vec3 wp,vec3 n,float ao,vec4 lv,float sh,float soft){
  float nl=dot(n,uSun.xyz), d=mix(max(nl,0.),max(nl*.5+.5,0.)*.86,soft);
  vec3 c=uSunC.rgb*d*sh*smoothstep(.10,.55,lv.a)+mix(uAmbH.rgb,uAmbT.rgb,n.y*.5+.5)*lv.a*lv.a*ao;
  c+=lampLight(lv.rgb)*(.4+.6*ao); c+=pointLights(wp,n,.18+soft*.3)*(.5+.5*ao); return c+vec3(.0125,.0140,.0185)*(.4+.6*ao); }
`;

/* ---- the land up close ---- */
const G_DECODE = `layout(location=0) in vec4 aP; layout(location=1) in vec4 aN; layout(location=2) in vec4 aC; layout(location=3) in vec4 aW0; layout(location=4) in vec4 aW1; uniform vec3 uO;
vec3 pos(){ return uO+aP.xyz*(65535./6553.5)-1.; }`;
prog('land', G_COMMON + G_DECODE + `
out vec3 vP; out vec3 vN; out vec4 vC; out vec4 vW0; out vec4 vW1; out vec2 vA;
void main(){ vP=pos(); vN=aN.xyz; vC=vec4(lin(aC.rgb),aC.a); vW0=aW0; vW1=aW1; float q=floor(aP.w*65535.+.5), hi=floor(q/256.); vA=vec2(q-hi*256.,hi)/255.; gl_Position=uVP*vec4(vP,1.); }`,
G_COMMON + G_LIGHT + `
in vec3 vP; in vec3 vN; in vec4 vC; in vec4 vW0; in vec4 vW1; in vec2 vA; out vec4 o; uniform sampler2DArray uDetail;
const float SC[8]=float[8](.42,.36,.24,.22,.17,.20,.46,.4);
vec4 tri(float l,vec3 p,vec3 b,out vec3 dn){ vec4 x=texture(uDetail,vec3(p.zy,l)), y=texture(uDetail,vec3(p.xz,l)), z=texture(uDetail,vec3(p.xy,l)); vec2 a=x.xy*2.-1., c=y.xy*2.-1., e=z.xy*2.-1.; dn=b.x*vec3(0.,a.y,a.x)+b.y*vec3(c.x,0.,c.y)+b.z*vec3(e.x,e.y,0.); return x*b.x+y*b.y+z*b.z; }
void main(){
  vec3 n=normalize(vN), b=pow(abs(n),vec3(5.)); b/=b.x+b.y+b.z; float w[7]=float[7](vW0.x,vW0.y,vW0.z,vW0.w,vW1.x,vW1.y,vW1.z);
  int i0=0,i1=0; float w0=-1.,w1=-1.; for(int i=0;i<7;i++){ if(w[i]>w0){ i1=i0; w1=w0; i0=i; w0=w[i]; } else if(w[i]>w1){ i1=i; w1=w[i]; } }
  vec3 d0,d1; vec4 t0=tri(float(i0),vP*SC[i0],b,d0), t1=tri(float(i1),vP*SC[i1],b,d1);
  float a0=w0+t0.b*.5, a1=w1+t1.b*.5, m=max(a0,a1)-.18, f=max(a1-m,0.)/(max(a0-m,0.)+max(a1-m,0.)+1e-4); if(w1<.004) f=0.;
  vec4 t=mix(t0,t1,f); vec3 dn=mix(d0,d1,f); float D=distance(vP,uCam.xyz), rough=f>.5?float(i1):float(i0);
  float mac=texture(uDetail,vec3(vP.xz*.021+vP.y*.013,1.)).b;
  n=normalize(n+dn*mix(.95,.35,smoothstep(10.,70.,D)));
  vec3 alb=vC.rgb*(.50+1.0*t.b)*(.86+.28*mac); alb*=mix(vec3(1.),mix(vec3(1.09,1.,.88),vec3(.92,1.,1.12),t.a),.8);
  if(i0==0) alb*=mix(.84,1.,f); float ore=vW1.w; alb=mix(alb,alb*1.35,ore*smoothstep(.45,.7,t.b));
  vec4 lv=lightVol(vP+n*.7,vA.y); float sh=sunShadow(vP,normalize(vN)), ao=(.27+.73*vA.x)*mix(1.,smoothstep(.0,.55,t.b)*.55+.45,.7);
  vec3 L=lightIn(vP,n,ao,lv,sh,(rough<.5)?.22:0.);
  vec3 c=alb*L; vec3 V=normalize(uCam.xyz-vP), H=normalize(V+uSun.xyz);
  float wet=smoothstep(.45,-.1,vP.y)*smoothstep(-4.,-.4,vP.y)*smoothstep(.4,.9,vA.y), snow=(rough>1.5&&rough<2.5)?smoothstep(.62,.8,vC.b):0.;
  float gl=pow(max(dot(n,H),0.),mix(28.,90.,wet))*(ore*.9+wet*.8+snow*.25+(rough>4.5&&rough<5.5?.16:.03))*sh*smoothstep(.1,.55,lv.a); c+=uSunC.rgb*gl*.35;
  c+=ore*alb*lampLight(lv.rgb)*pow(t.b,3.)*1.2; c+=vC.a*mix(vec3(1.5,.30,.055)*smoothstep(.31,.07,t.b)*1.9,vC.rgb*(1.6+2.2*t.b),step(.02,ore));
  o=vec4(applyFog(c,vP,lv.a),1.); }`);
prog('landS', G_DECODE + `uniform mat4 uM; void main(){ gl_Position=uM*vec4(pos(),1.); }`, `void main(){}`);

/* ---- far hills ---- */
prog('far', G_COMMON + `layout(location=0) in vec3 aP; layout(location=1) in vec4 aN; layout(location=2) in vec4 aC; uniform float uSink; out vec3 vP; out vec3 vN; out vec3 vC; out float vR;
void main(){ vP=aP; vP.y-=uSink; vN=aN.xyz; vR=aN.w; vC=lin(aC.rgb); gl_Position=uVP*vec4(vP,1.); }`,
G_COMMON + G_LIGHT + `in vec3 vP; in vec3 vN; in vec3 vC; in float vR; out vec4 o; uniform sampler2DArray uDetail; uniform sampler2D uMask;
void main(){ float D=distance(vP.xz,uCam.xz); if(D<uMisc.x+20.&&texelFetch(uMask,ivec2(floor(vP.xz/8.))&127,0).r>.5) discard;
  vec3 n=normalize(vN); vec4 t=texture(uDetail,vec3(vP.xz*.085,vR>.5?4.:0.)), u=texture(uDetail,vec3(vP.xz*.013+vP.y*.01,1.)); n=normalize(n+vec3(t.x-.5,0.,t.y-.5)*.8);
  vec3 alb=vC*(.55+.9*t.b)*(.8+.4*u.b); float sh=sunShadow(vP,normalize(vN)); vec3 c=alb*lightIn(vP,n,.9,vec4(0.,0.,0.,1.),sh,.15); o=vec4(applyFog(c,vP,1.),1.); }`);

/* ---- grass: four blades to a clump, bent by wind and by whoever walks through ---- */
prog('grass', G_COMMON + `
layout(location=0) in vec2 aB; layout(location=1) in vec4 iP; layout(location=2) in vec4 iN; layout(location=3) in vec4 iC; uniform vec3 uO; uniform vec2 uFade; out vec3 vP; out vec3 vC; out vec3 vN; out float vT;
void main(){ float q=floor(iP.w*65535.+.5), ty=floor(q/256.), h=(q-ty*256.)/255.*2.; vec3 p=uO+iP.xyz*(65535./6553.5)-1.; float d=distance(p,uCam.xyz), k=1.-smoothstep(uFade.x,uFade.y,d+iC.a*7.);
  if(k<.03){ gl_Position=vec4(2.,2.,2.,1.); return; } h*=k; float bl=floor(aB.x*.5), sd=aB.x-bl*2.-.5, t=aB.y; float a=(iN.z+bl*.27)*TAU+iC.a*9., hh=h*(.62+.38*fract(bl*.37+iC.a*3.7)); if(ty>.5&&bl>.5){ gl_Position=vec4(2.,2.,2.,1.); return; }
  vec2 dir=vec2(cos(a),sin(a)); float lean=(.22+.35*fract(iC.a*5.3+bl*.31))*hh; if(ty>.5) lean*=.15;
  float w=uWind.z, g=sin(uCam.w*1.7+p.x*.35+p.z*.27)*.5+sin(uCam.w*2.9+p.x*1.1-p.z*.8+bl)*.25; vec2 wd=uWind.xy*(g*.55+.45)*w*hh*t*t;
  vec2 off=dir*lean*t*t+wd; for(int i=0;i<8;i++){ vec4 e=uPush[i]; if(e.w<=0.) break; vec2 v=p.xz-e.xz; float r=length(v), f=max(1.-r/e.w,0.); if(abs(p.y-e.y)<2.) off+=v/max(r,.05)*f*hh*1.3*t; }
  float wdth=(ty>.5?.006:.017)*(1.-t*.86)*(1.+d*.035); vec3 wp=p+vec3(off.x,hh*t-dot(off,off)*.45/max(hh,.05),off.y)+vec3(-dir.y,0.,dir.x)*sd*2.*wdth+vec3(fract(bl*.61+iC.a*11.3)-.5,0.,fract(bl*.37+iC.a*17.9)-.5)*.46*step(ty,.5);
  vP=wp; vT=t; vec3 n=vec3(iN.x,0.,iN.y); n.y=sqrt(max(1.-dot(n,n),.05)); vN=normalize(n+vec3(-dir.y,0.,dir.x)*sd*.8+vec3(dir.x,.0,dir.y)*.25); vec3 c=lin(iC.rgb); vC=mix(c*.80,mix(c*1.42,c*1.42*vec3(1.26,1.10,.80),fract(iC.a*7.)*.6),t)*(iN.w*.5+.5); gl_Position=uVP*vec4(wp,1.); }`,
G_COMMON + G_LIGHT + `in vec3 vP; in vec3 vC; in vec3 vN; in float vT; out vec4 o;
void main(){ vec3 n=normalize(vN); vec4 lv=lightVol(vP+vec3(0.,.4,0.),1.); float sh=sunShadow(vP,vec3(0.,1.,0.)); vec3 V=normalize(vP-uCam.xyz); vec3 L=lightIn(vP,normalize(n+vec3(0.,.8,0.)),.62+.38*vT,lv,sh,.55); L+=uSunC.rgb*sh*pow(max(dot(V,uSun.xyz),0.),4.)*.9*vT*smoothstep(.1,.5,lv.a);
  o=vec4(applyFog(vC*L,vP,lv.a),1.); }`);

/* ---- dabs: painted splats on the land ---- */
prog('dab', G_COMMON + `
layout(location=0) in vec4 iP; layout(location=1) in vec4 iN; layout(location=2) in vec4 iC; layout(location=3) in vec4 iM; uniform vec3 uO; uniform vec2 uFade; out vec3 vP; out vec3 vC; out vec3 vN; out vec4 vU; out float vE; flat out float vK;
void main(){ vec2 c=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.; float q=floor(iP.w*65535.+.5), as=floor(q/256.)/255., sz=(q-floor(q/256.)*256.)/255.*.5, kind=floor(iM.x*255.+.5); vec3 p=uO+iP.xyz*(65535./6553.5)-1.; float d=distance(p,uCam.xyz), k=1.-smoothstep(uFade.x,uFade.y,d+iM.w*6.); if(k<.03){ gl_Position=vec4(2.,2.,2.,1.); return; } sz*=k;
  vec3 n=normalize(iN.xyz); vec3 t=abs(n.y)<.92?normalize(vec3(n.z,0.,-n.x)):normalize(vec3(0.,-n.z,n.y)), b=cross(n,t); float a=iN.w*3.14159; vec3 u=t*cos(a)+b*sin(a), v=b*cos(a)-t*sin(a);
  if(kind>2.5){ u=uRight.xyz; v=uUp.xyz; as=1.; }
  if(kind>1.5&&kind<2.5){ float h=iM.y, w=uWind.z, g=sin(uCam.w*1.7+p.x*.35+p.z*.27)*.5+sin(uCam.w*2.9+p.x*1.1-p.z*.8)*.25; p.xz+=uWind.xy*(g*.55+.45)*w*h; }
  vec3 wp=p+(u*c.x+v*c.y*as)*sz; vP=wp; vN=kind>.5&&kind<1.5?normalize(n+(u*c.x+v*c.y)*.9):n; vC=lin(iC.rgb)*(iM.z*.55+.45); vU=vec4(c,iM.w*40.,0.); vE=iC.a; vK=kind; gl_Position=uVP*vec4(wp,1.); }`,
G_COMMON + G_LIGHT + `in vec3 vP; in vec3 vC; in vec3 vN; in vec4 vU; in float vE; flat in float vK; out vec4 o;
void main(){ float r=dot(vU.xy,vU.xy), an=atan(vU.y,vU.x); r*=1.10+.20*sin(an*3.+vU.z)+.12*sin(an*7.+vU.z*1.7); if(r>1.) discard; float a=vK>.5?1.-smoothstep(.72,1.,r):exp(-r*2.4)*1.15; if(vK>2.5) a=exp(-r*3.);
  vec3 n=normalize(vN); vec4 lv=lightVol(vP+n*.5,1.); float sh=sunShadow(vP,n); vec3 c=vC*(.92+.14*sin(vU.y*7.+vU.z))*(1.1-.18*r); vec3 L=lightIn(vP,n,1.,lv,sh,.15); c=c*L+vC*vE*3.2; if(vK>.5&&vK<1.5) c+=vC*pow(max(dot(n,normalize(normalize(uCam.xyz-vP)+uSun.xyz)),0.),20.)*sh*lv.a*.6*uSunC.rgb;
  o=vec4(applyFog(c,vP,lv.a),clamp(a,0.,1.)); }`);

/* ---- solid models drawn many times: trunks, walls, furniture, stones, tools ---- */
const G_INST = `layout(location=0) in vec3 aP; layout(location=1) in vec4 aN; layout(location=2) in vec4 aC; layout(location=3) in vec2 aUV; layout(location=4) in vec4 iA; layout(location=5) in vec4 iB; layout(location=6) in vec4 iD; layout(location=7) in vec4 iE;
vec3 place(vec3 p){ return vec3(dot(iA.xyz,p)+iA.w,dot(iB.xyz,p)+iB.w,dot(iD.xyz,p)+iD.w); } vec3 turn(vec3 p){ return vec3(dot(iA.xyz,p),dot(iB.xyz,p),dot(iD.xyz,p)); }
/* flags in the normal's fourth byte: 0-15 texture, 16 glows, 32 sways */
vec3 sway(vec3 wp,vec3 lp,float fl){ if(mod(floor(fl/32.),2.)>.5){ float s=aC.a; float g=sin(uCam.w*1.3+iA.w*.4+iD.w*.3)*.6+sin(uCam.w*2.3+iA.w)*.3; wp.xz+=uWind.xy*uWind.z*(g+.4)*s*.5; } return wp; }`;
prog('model', G_COMMON + G_INST + `out vec3 vP; out vec3 vN; out vec4 vC; out vec2 vU; flat out float vL; flat out vec4 vE;
void main(){ float fl=floor(aN.w*127.+.5); vP=sway(place(aP),aP,fl); vN=turn(aN.xyz); vL=mod(fl,16.); vE=iE; float em=mod(floor(fl/16.),2.); vC=vec4(lin(aC.rgb),em>.5?aC.a:0.); vU=aUV; gl_Position=uVP*vec4(vP,1.); }`,
G_COMMON + G_LIGHT + `in vec3 vP; in vec3 vN; in vec4 vC; in vec2 vU; flat in float vL; flat in vec4 vE; out vec4 o; uniform sampler2DArray uDetail; uniform vec4 uTint;
vec3 grey(vec3 c){ return mix(c,vec3(dot(c,vec3(.32,.5,.18))),.68); }
void main(){ vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n; vec4 t=texture(uDetail,vec3(vU,vL)); vec3 dx=dFdx(vP), dy=dFdy(vP); vec2 ux=dFdx(vU), uy=dFdy(vU); vec3 T=dx*uy.y-dy*ux.y, B=dy*ux.x-dx*uy.x; float il=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-12)); vec2 q=t.xy*2.-1.; n=normalize(n+(T*q.x+B*q.y)*il*.8);
  float metal=vL>9.5&&vL<10.5?1.:0.; vec3 alb=vC.rgb*mix(.45+1.1*t.b,.8+.4*t.b,metal)*mix(vec3(1.06,1.,.92),vec3(.95,1.,1.07),t.a)*vE.rgb; if(vL>12.5) alb*=.10+.90*smoothstep(.14,.42,t.b); vec4 lv=lightVol(vP+normalize(vN)*.55,1.); float sh=sunShadow(vP,normalize(vN)); vec3 L=lightIn(vP,n,.35+.65*smoothstep(0.,.5,t.b),lv,sh,0.); vec3 V=normalize(uCam.xyz-vP), H=normalize(V+uSun.xyz), R=reflect(-V,n);
  vec3 c=alb*L*(1.-metal*.62); c+=metal*alb*(mix(L*vec3(.13,.15,.09),grey(skyBase(vec3(R.x,max(R.y,.03),R.z)))*lv.a*lv.a*1.25,smoothstep(-.16,.10,R.y))+lampLight(lv.rgb)*.45*(.4+.6*max(R.y,0.))+uSunC.rgb*pow(max(dot(n,H),0.),70.)*sh*lv.a*2.2); c+=uSunC.rgb*pow(max(dot(n,H),0.),24.)*sh*.03*lv.a; c+=vC.rgb*vC.a*4.5*vE.w; c=mix(c,uTint.rgb,uTint.a); o=vec4(applyFog(c,vP,lv.a),1.); }`);
prog('modelS', G_COMMON + G_INST + `uniform mat4 uM; void main(){ float fl=floor(aN.w*127.+.5); gl_Position=uM*vec4(sway(place(aP),aP,fl),1.); }`, `void main(){}`);
/* the see-through picture of a thing you are about to place */
prog('ghost', G_COMMON + G_INST + `out vec3 vN; out vec3 vP; void main(){ vP=place(aP); vN=turn(aN.xyz); gl_Position=uVP*vec4(vP,1.); }`, G_COMMON + `in vec3 vN; in vec3 vP; uniform vec4 uTint; out vec4 o; void main(){ float f=1.-abs(dot(normalize(vN),normalize(uCam.xyz-vP))); o=vec4(uTint.rgb*(.55+f*1.2),uTint.a*(.45+.55*f)); }`);

/* ---- leaves: painted sprays that turn to face you ---- */
const G_LEAF = `layout(location=0) in vec3 aP; layout(location=1) in vec4 aN; layout(location=2) in vec4 aC; layout(location=3) in vec4 aM; layout(location=4) in vec4 iA; layout(location=5) in vec4 iB; layout(location=6) in vec4 iD; layout(location=7) in vec4 iE;
/* aM: size/2 m, layer, turn, stiffness */
vec3 place(vec3 p){ return vec3(dot(iA.xyz,p)+iA.w,dot(iB.xyz,p)+iB.w,dot(iD.xyz,p)+iD.w); } vec3 turn(vec3 p){ return vec3(dot(iA.xyz,p),dot(iB.xyz,p),dot(iD.xyz,p)); }
vec2 corner(){ int k=gl_VertexID&3; return vec2(float(k&1),float(k>>1))*2.-1.; }
vec3 leafPos(vec3 R,vec3 U,out vec2 c){ c=corner(); vec3 p=place(aP); float sc=length(iB.xyz), g=sin(uCam.w*1.3+iA.w*.4+iD.w*.3+aP.y*.2), f=sin(uCam.w*4.1+aM.z*40.+p.x*1.7); float w=uWind.z*aM.w; p.xz+=uWind.xy*w*(g*.35+.25); p+=vec3(f,sin(uCam.w*3.3+aM.z*31.),-f)*.035*w;
  float a=aM.z*TAU+f*.10*uWind.z*aM.w; vec2 r=mat2(cos(a),sin(a),-sin(a),cos(a))*c; if(aM.y*255.>2.5) r=c*vec2(cos(f*.06*w),1.); return p+(R*r.x+U*r.y)*aM.x*2.*sc; }`;
prog('leaf', G_COMMON + G_LEAF + `out vec3 vP; out vec3 vN; out vec3 vC; out vec3 vU;
void main(){ vec2 c; vP=leafPos(uRight.xyz,uUp.xyz,c); vN=normalize(turn(aN.xyz)); vC=lin(aC.rgb)*iE.rgb*(aC.a*.75+.25); vU=vec3(c.x*.5+.5,.5-c.y*.5,floor(aM.y*255.+.5)); gl_Position=uVP*vec4(vP,1.); }`,
G_COMMON + G_LIGHT + `in vec3 vP; in vec3 vN; in vec3 vC; in vec3 vU; out vec4 o; uniform sampler2DArray uLeaf;
void main(){ vec4 t=texture(uLeaf,vU); float a=clamp((t.a-.42)/max(fwidth(t.a),.02)+.5,0.,1.); if(a<.05) discard; float nd=distance(vP,uCam.xyz); if(nd<1.9&&smoothstep(.7,1.9,nd)<h12(gl_FragCoord.xy)) discard; vec3 n=normalize(vN+vec3(t.r-.5,t.g-.5,0.)*.9); vec4 lv=lightVol(vP+n*.6,1.); float sh=sunShadow(vP,n); vec3 V=normalize(vP-uCam.xyz);
  vec3 L=lightIn(vP,n,.9,lv,sh,.6)+uSunC.rgb*sh*pow(max(dot(V,uSun.xyz),0.),5.)*vec3(1.1,1.15,.5)*lv.a; vec3 c=vC; if(vU.z>5.5&&vU.z<6.5&&t.b<.88) c=vec3(.10,.19,.05); if(vU.z>3.5&&vU.z<4.5&&t.b<.2) c=vec3(.10,.055,.03); o=vec4(applyFog(c*(.45+1.1*t.b)*L,vP,lv.a),a); }`);
prog('leafS', G_COMMON + G_LEAF + `uniform mat4 uM; uniform vec3 uBR; uniform vec3 uBU; out vec3 vU; void main(){ vec2 c; vec3 p=leafPos(uBR,uBU,c); vU=vec3(c.x*.5+.5,.5-c.y*.5,floor(aM.y*255.+.5)); gl_Position=uM*vec4(p,1.); }`, `in vec3 vU; uniform sampler2DArray uLeaf; void main(){ if(texture(uLeaf,vU).a<.5) discard; }`);

/* ---- sky ---- */
prog('sky', `out vec2 vP; void main(){ vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2))*2.-1.; vP=p; gl_Position=vec4(p,.99999,1.); }`,
G_COMMON + `in vec2 vP; out vec4 o; uniform sampler2D uNoise;
void main(){ vec4 q=uIVP*vec4(vP,1.,1.); vec3 d=normalize(q.xyz/q.w-uCam.xyz); if(uMisc.z>.5){ o=vec4(uCave.rgb*(1.+.7*max(d.y,0.)),1.); return; }
  vec3 c=skyBase(d); float y=d.y, sd=dot(d,uSun.xyz), md=dot(d,uMoon.xyz), night=uGlow.w; c+=uSunC.rgb*(smoothstep(.99955,.9998,sd)*9.)*step(.001,uSunC.w);
  if(night>.01&&y>0.){ vec3 a=d*190.; vec3 i=floor(a), f=fract(a)-.5; float h=h12(i.xy+i.z*17.3); float s=step(.9966,h)*smoothstep(.42,.0,length(f)); c+=vec3(.8,.88,1.)*s*night*1.4*(.5+.5*sin(uCam.w*2.+h*900.))*smoothstep(.02,.25,y); float mw=smoothstep(.35,0.,abs(dot(d,normalize(vec3(.5,.35,-.8)))))*texture(uNoise,d.xz*.6).r; c+=vec3(.05,.055,.085)*mw*night; }
  c+=vec3(.95,.97,1.1)*(smoothstep(.99935,.9996,md)*(1.2-.5*texture(uNoise,d.xy*3.).g)*1.8+pow(max(md,0.),240.)*.10)*night;
  if(y>.012){ vec2 u=d.xz/(y+.10)*.055+uWind.xy*uCam.w*.0006; float n=texture(uNoise,u).r*.55+texture(uNoise,u*2.3+.3).g*.28+texture(uNoise,u*5.1+.7).b*.17, cov=uAmbT.w, k=smoothstep(cov,cov+.24,n)*smoothstep(.012,.16,y); float th=texture(uNoise,u+uSun.xz*.012).r*.6+texture(uNoise,u*2.3+.3+uSun.xz*.02).g*.4; vec3 lit=mix(uHor.rgb*1.02,uAmbT.rgb*1.1+uSunC.rgb*.34,clamp(.75-(th-n)*2.2,0.,1.)); lit+=uSunC.rgb*pow(max(sd,0.),12.)*.35; c=mix(c,lit,k*.88); }
  if(uCave.w>0.){ c=mix(c,uCave.rgb,uMisc.y); } o=vec4(c,1.); }`);

/* ---- water and lava ---- */
prog('water', G_COMMON + `layout(location=0) in vec3 aP; layout(location=1) in vec4 aF; out vec3 vP; out vec4 vF; void main(){ vP=aP; vF=aF; gl_Position=uVP*vec4(aP,1.); }`,
G_COMMON + G_LIGHT + `in vec3 vP; in vec4 vF; out vec4 o; uniform sampler2D uT0,uD0,uNoise,uMask; uniform float uFar,uEdge;
float zl(float d){ vec4 q=uIVP*vec4(0.,0.,d*2.-1.,1.); return distance(q.xyz/q.w,uCam.xyz); }
vec3 at(vec2 s,float d){ vec4 q=uIVP*vec4(s*2.-1.,d*2.-1.,1.); return q.xyz/q.w; }
void main(){ bool mine=distance(vP.xz,uCam.xz)<uMisc.x+20.&&texelFetch(uMask,ivec2(floor(vP.xz/8.))&127,0).r>.5; if(uFar>.5?mine:uEdge>.5&&!mine&&abs(vP.y)<.01) discard;
  vec2 s=gl_FragCoord.xy*uRes.zw; float ew=0.; vec3 eb=vec3(0.);
  /* second round: a smoothed edge in front of water was mixed with the bed, so every leaf over a lake had a sandy rim. Trade that share of bed for water */
  if(uEdge>.5){ ivec2 q=ivec2(gl_FragCoord.xy); if(texelFetch(uD0,q,0).r>=gl_FragCoord.z) discard; vec4 b=vec4(0.), l=vec4(0.); ivec2 nb=q;
    for(int i=0;i<16;i++){ if(i==8&&b.w>.5) break; int j=i&7; ivec2 k=q+ivec2(j<3?j-1:j<6?j-4:j==6?-1:1,j<3?-1:j<6?1:0)*(i<8?1:2); vec4 t=vec4(texelFetch(uT0,k,0).rgb,1.); if(texelFetch(uD0,k,0).r>gl_FragCoord.z){ b+=t; nb=k; } else if(i<8) l+=t; }
    if(b.w<.5) discard; eb=b.rgb/b.w; vec3 me=texelFetch(uT0,q,0).rgb, lf=l.w>.5?l.rgb/l.w:me*.6, d=eb-lf, r=me/max(eb,vec3(1e-3)); ew=clamp(dot(me-lf,d)/(dot(d,d)+1e-4)+.12,0.,min(r.x,min(r.y,r.z))*.8); s=(vec2(nb)+.5)*uRes.zw; }
  vec3 V=normalize(uCam.xyz-vP); float D=distance(vP,uCam.xyz), T=uCam.w; vec4 lv=lightVol(vP+vec3(0.,.6,0.),1.);
  if(vF.w>.5){ vec2 u=vP.xz*.10; float a=texture(uNoise,u+T*.008).r, b=texture(uNoise,u*2.7-T*.013+a*.2).g, k=smoothstep(.35,.75,a*.6+b*.5); vec3 c=mix(vec3(6.5,1.55,.16),vec3(.10,.025,.02),k); o=vec4(applyFog(c,vP,lv.a),1.); return; }
  vec2 fl=vF.xy, u1=vP.xz*.075+vec2(T*.012,T*.009)-fl*T*.4, u2=vP.xz*.21-vec2(T*.021,-T*.013)-fl*T*.6; float fd=exp(-D*.012);
  vec3 a=texture(uNoise,u1).rgb, b=texture(uNoise,u2).gbr, e=texture(uNoise,vP.xz*.72+T*.03).brg; vec2 g=((a.xy-.5)*.55+(b.xy-.5)*.50+(e.xy-.5)*.22)*fd*(uWind.z*.35+.65); vec3 n0=normalize(vec3(-g.x,1.,-g.y)); float fr=exp(-D*.055); if(fr>.02){ vec2 p=vP.xz*.95+a.yz*.35-fl*T, q=vP.xz*2.1-b.xy*.3; float k=.012, h0=texture(uNoise,p+T*.045).r, h1=texture(uNoise,q-T*.06).g; g+=(vec2(texture(uNoise,p+vec2(k,0.)+T*.045).r,texture(uNoise,p+vec2(0.,k)+T*.045).r)-h0)*fr*(1.3+uWind.z)+(vec2(texture(uNoise,q+vec2(k,0.)-T*.06).g,texture(uNoise,q+vec2(0.,k)-T*.06).g)-h1)*fr*(.8+uWind.z*.7); } vec3 n=normalize(vec3(-g.x,1.,-g.y)); if(vF.z>.5) n=normalize(vec3(-fl.x,.25,-fl.y)+vec3(g.x,0.,g.y)*2.);
  bool under=uCam.y<vP.y-.02; if(under) n=-n; float dz=distance(at(s,texture(uD0,s).r),vP); vec2 r=s+n.xz*clamp(dz*.10,0.,.035)*(under?-1.:1.); float rd=texture(uD0,r).r; vec3 wp=at(r,rd); if(distance(wp,uCam.xyz)<D-.05){ r=s; wp=at(s,texture(uD0,s).r); }
  float len=distance(wp,vP); vec3 bed=texture(uT0,r).rgb; float sh=sunShadow(vP,vec3(0.,1.,0.));
  vec3 day=uAmbT.rgb*lv.a*lv.a+uSunC.rgb*.30*sh*smoothstep(.1,.5,lv.a)+lampLight(lv.rgb)*.4; vec3 c; float f=.02+.98*pow(1.-max(dot(n,V),0.),5.);
  if(under){ f=pow(1.-max(dot(n,V),0.),2.); c=mix(bed*vec3(.75,.95,1.),uCave.rgb*1.4,clamp(f*1.3,0.,1.)); o=vec4(c,1.); return; }
  c=bed*exp(-len*vec3(.50,.155,.115))+day*vec3(.030,.105,.108)*(1.-exp(-len*.42));
  vec3 R=reflect(-V,n); R.y=abs(R.y); vec3 sk=skyBase(R)*mix(.05,1.,smoothstep(.1,.6,lv.a));
  float hit=0.; vec3 rc=vec3(0.), Rs=reflect(-V,vF.z>.5?n:normalize(mix(n0,n,.22))); Rs.y=abs(Rs.y); if(uMisc.w>.5&&D<150.){ float t=.35, st=.45; for(int i=0;i<18;i++){ vec3 p=vP+Rs*t; vec4 q=uVP*vec4(p,1.); vec2 x=q.xy/q.w*.5+.5; if(x.x<0.||x.x>1.||x.y>1.||x.y<0.||q.w<.1) break; float z=textureLod(uD0,x,0.).r; float gap=distance(p,uCam.xyz)-distance(at(x,z),uCam.xyz); if(gap>0.&&gap<st*1.8+.4&&z<.9999){ hit=smoothstep(0.,.08,x.x)*smoothstep(1.,.92,x.x)*smoothstep(1.,.9,x.y); rc=textureLod(uT0,x,0.).rgb; break; } t+=st; st*=1.24; } }
  c=mix(c,mix(sk,rc,hit),f); vec3 Hs=normalize(V+uSun.xyz); c+=uSunC.rgb*pow(max(dot(Hs,n),0.),520.)*sh*fd*(1.1+22.*pow(1.-max(dot(V,Hs),0.),5.))+uSunC.rgb*pow(max(dot(normalize(V+uMoon.xyz),n),0.),200.)*uGlow.w;
  float foam=smoothstep(.42,.0,len+(b.x-.5)*.5)*smoothstep(.36,.62,texture(uNoise,vP.xz*.35+T*.015).r+.18*sin(T*1.3+len*9.)); foam=max(foam*.65,vF.z*smoothstep(.35,.7,texture(uNoise,vec2(vP.x+vP.z,vP.y*.35+T*1.6)*.5).r)); foam=max(foam,smoothstep(.05,.5,length(fl))*smoothstep(.45,.7,b.x)*.6);
  c=mix(c,(uAmbT.rgb*lv.a*lv.a+uSunC.rgb*.5*sh*lv.a+lampLight(lv.rgb))*.85,foam*.8); c=applyFog(c,vP,max(lv.a,.02)); o=uEdge>.5?vec4((c-eb)*ew,0.):vec4(c,1.); }`);

/* ---- loose splats: dust, chips, leaves, sparks, smoke, embers ---- */
const G_PART = `layout(location=0) in vec4 iP; layout(location=1) in vec4 iC; layout(location=2) in vec4 iV; out vec3 vP; out vec4 vC; out vec3 vU; flat out float vK;
/* iV: stretch direction or turn, kind: 0 chip, 1 soft cloud, 2 light, 3 leaf */
void main(){ vec2 c=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.; float k=iV.w; vec3 r=uRight.xyz, u=uUp.xyz; if(k>1.5&&k<2.5&&dot(iV.xyz,iV.xyz)>.0001){ vec3 v=iV.xyz; vec3 f=normalize(iP.xyz-uCam.xyz); u=v; r=normalize(cross(f,v)+vec3(1e-5))*iP.w; vP=iP.xyz+r*c.x+u*c.y; } else { float a=iV.x; vec2 q=mat2(cos(a),sin(a),-sin(a),cos(a))*(c*vec2(1.,k>2.5?.55:k<.5?.8:1.)); vP=iP.xyz+(r*q.x+u*q.y)*iP.w; } vU=vec3(c,iV.y); vC=vec4(lin(iC.rgb),iC.a); vK=k; gl_Position=uVP*vec4(vP,1.); }`;
prog('chip', G_COMMON + G_PART, G_COMMON + G_LIGHT + `in vec3 vP; in vec4 vC; in vec3 vU; flat in float vK; out vec4 o;
void main(){ float r=dot(vU.xy,vU.xy), an=atan(vU.y,vU.x); r*=1.1+.2*sin(an*3.+vU.z)+.12*sin(an*5.+vU.z*2.); if(r>1.) discard; vec3 n=normalize(vec3(uUp.xyz*vU.y+uRight.xyz*vU.x+normalize(uCam.xyz-vP)*.8)); vec4 lv=lightVol(vP,1.); vec3 L=lightIn(vP,n,1.,lv,sunShadow(vP,vec3(0.,1.,0.)),.4); o=vec4(applyFog(vC.rgb*L,vP,lv.a),1.-smoothstep(.75,1.,r)); }`);
prog('cloud', G_COMMON + G_PART, G_COMMON + G_LIGHT + `in vec3 vP; in vec4 vC; in vec3 vU; flat in float vK; out vec4 o; uniform sampler2D uD0; uniform sampler2D uNoise;
void main(){ float r=dot(vU.xy,vU.xy); if(r>1.) discard; float a=(1.-r); a*=a*smoothstep(.15,.75,texture(uNoise,vU.xy*.22+vU.z).r+.35*(1.-r)); vec2 s=gl_FragCoord.xy*uRes.zw; vec4 q=uIVP*vec4(s*2.-1.,texture(uD0,s).r*2.-1.,1.); a*=smoothstep(0.,.5,distance(q.xyz/q.w,uCam.xyz)-distance(vP,uCam.xyz)); a*=smoothstep(.25,1.1,distance(vP,uCam.xyz)); vec4 lv=lightVol(vP,1.); vec3 L=uAmbT.rgb*lv.a*lv.a+uSunC.rgb*.42*lv.a+lampLight(lv.rgb)+pointLights(vP,vec3(0.,1.,0.),.8); o=vec4(applyFog(vC.rgb*L,vP,lv.a),a*vC.a); }`);
prog('glow', G_COMMON + G_PART, G_COMMON + `in vec3 vP; in vec4 vC; in vec3 vU; flat in float vK; out vec4 o; uniform sampler2D uD0;
void main(){ float r=dot(vU.xy,vU.xy); if(r>1.) discard; vec2 s=gl_FragCoord.xy*uRes.zw; vec4 q=uIVP*vec4(s*2.-1.,texture(uD0,s).r*2.-1.,1.); float d=distance(vP,uCam.xyz), a=exp(-r*4.5)-.011; a*=smoothstep(-.05,.35,distance(q.xyz/q.w,uCam.xyz)-d)*smoothstep(.1,.6,d); o=vec4(vC.rgb*a*vC.a*exp(-d*uZen.w*.6),vK>2.1?min(a*1.5,1.)*.85:0.); }`);

/* ---- living things: a skin on bones, with short fur or moss splats standing on it ---- */
/* weights are bytes and rarely add up to exactly 1. Without the division a hair is pulled toward the world's origin, a little at 20 m, shredded at 400 m */
const G_BONE = `uniform vec4 uB[96]; vec3 bp(vec3 p,uvec4 b,vec4 w){ vec3 r=vec3(0.); float s=0.; for(int i=0;i<4;i++){ if(w[i]<.002) continue; int k=int(b[i])*3; s+=w[i]; r+=w[i]*vec3(dot(uB[k],vec4(p,1.)),dot(uB[k+1],vec4(p,1.)),dot(uB[k+2],vec4(p,1.))); } return r/max(s,.01); } vec3 bd(vec3 p,uvec4 b,vec4 w){ vec3 r=vec3(0.); for(int i=0;i<4;i++){ if(w[i]<.002) continue; int k=int(b[i])*3; r+=w[i]*vec3(dot(uB[k].xyz,p),dot(uB[k+1].xyz,p),dot(uB[k+2].xyz,p)); } return r; }`;
prog('skin', G_COMMON + G_BONE + `layout(location=0) in vec3 aP; layout(location=1) in vec4 aN; layout(location=2) in vec4 aC; layout(location=3) in uvec4 aB; layout(location=4) in vec4 aW; out vec3 vP; out vec3 vN; out vec4 vC; out vec3 vL; flat out float vT;
void main(){ vP=bp(aP,aB,aW); vN=bd(aN.xyz,aB,aW); vL=aP; float f=floor(aN.w*127.+.5); vT=mod(f,16.); vC=vec4(lin(aC.rgb),f>15.5?aC.a:0.); gl_Position=uVP*vec4(vP,1.); }`,
G_COMMON + G_LIGHT + `in vec3 vP; in vec3 vN; in vec4 vC; in vec3 vL; flat in float vT; out vec4 o; uniform sampler2DArray uDetail; uniform vec4 uTint; uniform vec4 uLook;
/* uLook: texture scale, glow, wetness, how solid (for sinking and rising) */
void main(){ vec3 n=normalize(vN), b=abs(normalize(cross(dFdx(vL),dFdy(vL))+1e-6)); b/=b.x+b.y+b.z; vec3 p=vL*uLook.x; vec4 t=texture(uDetail,vec3(p.zy,vT))*b.x+texture(uDetail,vec3(p.xz,vT))*b.y+texture(uDetail,vec3(p.xy,vT))*b.z; n=normalize(n+vec3(t.x-.5,(t.y-.5)*.6,t.x-t.y)*.7);
  vec3 alb=vC.rgb*(.45+1.1*t.b); vec4 lv=lightVol(vP+n*.3,1.); float sh=sunShadow(vP,normalize(vN)); vec3 V=normalize(uCam.xyz-vP), L=lightIn(vP,n,.45+.55*smoothstep(0.,.5,t.b),lv,sh,.18); float rim=pow(1.-max(dot(n,V),0.),3.); L+=(uAmbT.rgb*.5+uSunC.rgb*sh*.35)*rim*lv.a;
  vec3 c=alb*L+uSunC.rgb*pow(max(dot(n,normalize(V+uSun.xyz)),0.),30.)*sh*lv.a*(.03+uLook.z*.6); c+=vC.rgb*vC.a*uLook.y; c=mix(c,uTint.rgb*(.5+t.b),uTint.a); o=vec4(applyFog(c,vP,lv.a),1.); }`);
prog('skinS', G_BONE + `layout(location=0) in vec3 aP; layout(location=3) in uvec4 aB; layout(location=4) in vec4 aW; uniform mat4 uM; void main(){ gl_Position=uM*vec4(bp(aP,aB,aW),1.); }`, `void main(){}`);
prog('fur', G_COMMON + G_BONE + `layout(location=0) in vec3 aP; layout(location=1) in vec4 aN; layout(location=2) in vec4 aD; layout(location=3) in vec4 aC; layout(location=4) in uvec4 aB; layout(location=5) in vec4 aW; uniform float uKeep; out vec3 vP; out vec3 vN; out vec3 vC; out vec3 vU;
/* aN.w width/0.25 m, aD the way the hair lies, aD.w length/0.5 m */
void main(){ if(float(gl_InstanceID)>uKeep){ gl_Position=vec4(2.,2.,2.,1.); return; } vec2 c=vec2(float(gl_VertexID&1),float(gl_VertexID>>1)); vec3 p=bp(aP,aB,aW), n=normalize(bd(aN.xyz,aB,aW)), d=normalize(bd(aD.xyz,aB,aW)+n*.45); float w=aN.w*.25, l=aD.w*.5; vec3 v=normalize(uCam.xyz-p), s=cross(d,v); float sl=length(s); s=sl>.05?s/sl:uRight.xyz; p+=s*(c.x*2.-1.)*w*(1.-c.y*.55)+d*l*(c.y-.12); vP=p; vN=normalize(n+d*.25*c.y+s*(c.x*2.-1.)*.35); vC=lin(aC.rgb)*(.72+.42*c.y); vU=vec3(c.x*2.-1.,c.y,aC.a); gl_Position=uVP*vec4(p,1.); }`,
G_COMMON + G_LIGHT + `in vec3 vP; in vec3 vN; in vec3 vC; in vec3 vU; out vec4 o; uniform vec4 uTint;
void main(){ float r=vU.x*vU.x*(1.+vU.y*1.2)+pow(abs(vU.y*2.-1.),4.)*.8; float a=1.-smoothstep(.55,1.,r); if(a<.08) discard; vec3 n=normalize(vN); vec4 lv=lightVol(vP+n*.3,1.); float sh=sunShadow(vP,n); vec3 V=normalize(uCam.xyz-vP); vec3 L=lightIn(vP,n,.9,lv,sh,.28); L+=(uAmbT.rgb*.4+uSunC.rgb*sh*.5)*pow(1.-max(dot(n,V),0.),3.)*lv.a; vec3 c=vC*(.9+.16*sin(vU.x*5.+vU.z*40.))*L; c=mix(c,uTint.rgb,uTint.a); o=vec4(applyFog(c,vP,lv.a),a); }`);

/* ---- after the picture: depth shade, bloom, grade ---- */
const G_FS = `out vec2 vP; void main(){ vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2)); vP=p; gl_Position=vec4(p*2.-1.,0.,1.); }`;
prog('ssao', G_FS, G_COMMON + `in vec2 vP; out vec4 o; uniform sampler2D uD0;
vec3 at(vec2 s){ vec4 q=uIVP*vec4(s*2.-1.,textureLod(uD0,s,0.).r*2.-1.,1.); return q.xyz/q.w; }
void main(){ float z=textureLod(uD0,vP,0.).r; if(z>.99995){ o=vec4(1.); return; } vec3 p=at(vP); vec2 e=uRes.zw*2.; vec3 l=at(vP-vec2(e.x,0.)), r=at(vP+vec2(e.x,0.)), u=at(vP+vec2(0.,e.y)), d=at(vP-vec2(0.,e.y)); vec3 a=distance(l,p)<distance(r,p)?p-l:r-p, b=distance(d,p)<distance(u,p)?p-d:u-p, n=normalize(cross(a,b)); float D=distance(p,uCam.xyz), R=clamp(.45+D*.018,.45,2.2), an=h12(gl_FragCoord.xy)*TAU, s=0.;
  vec3 t=normalize(abs(n.y)<.9?cross(n,vec3(0.,1.,0.)):cross(n,vec3(1.,0.,0.))), w=cross(n,t); for(int i=0;i<10;i++){ float f=(float(i)+.5)/10., g=an+float(i)*2.399963, h=sqrt(f); vec3 q=p+(t*cos(g)*h+w*sin(g)*h+n*(.12+.85*sqrt(1.-f*.9)))*R*(.25+.75*f); vec4 c=uVP*vec4(q,1.); vec2 x=c.xy/c.w*.5+.5; float dd=distance(at(x),uCam.xyz), qd=distance(q,uCam.xyz), k=qd-dd; s+=k>.03?smoothstep(R*2.2,R*.5,k):0.; }
  o=vec4(1.-s/10.*1.15*(1.-smoothstep(60.,130.,D))); }`);
prog('join', G_FS, G_COMMON + `in vec2 vP; out vec4 o; uniform sampler2D uT0,uT1,uD0; uniform float uAo;
void main(){ vec3 c=texture(uT0,vP).rgb; if(uAo>.5){ vec2 e=uRes.zw*2.; float z=texture(uD0,vP).r, s=0., w=0.; for(int y=-1;y<=2;y++) for(int x=-1;x<=2;x++){ vec2 q=vP+(vec2(float(x),float(y))-.5)*e; float k=exp(-abs(textureLod(uD0,q,0.).r-z)*uRes.y*9.)+.0001; s+=textureLod(uT1,q,0.).r*k; w+=k; } c*=mix(.22,1.,clamp(s/w,0.,1.)); } if(!(c.r+c.g+c.b<1e4)) c=vec3(0.); o=vec4(c,1.); }`);
prog('down', G_FS, `in vec2 vP; out vec4 o; uniform sampler2D uT0; uniform vec4 uK; void main(){ vec2 e=uK.xy; vec3 c=texture(uT0,vP+e*vec2(-1.,-1.)).rgb+texture(uT0,vP+e*vec2(1.,-1.)).rgb+texture(uT0,vP+e*vec2(-1.,1.)).rgb+texture(uT0,vP+e*vec2(1.,1.)).rgb; c=min(c*.25,vec3(40.)); if(!(c.r<1e4)) c=vec3(0.); if(uK.z>0.){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(uK.z,uK.z*2.6,l); } o=vec4(c,1.); }`);
prog('up', G_FS, `in vec2 vP; out vec4 o; uniform sampler2D uT0; uniform vec4 uK; void main(){ vec2 e=uK.xy; vec3 c=texture(uT0,vP).rgb*4.; c+=(texture(uT0,vP+vec2(e.x,0.)).rgb+texture(uT0,vP-vec2(e.x,0.)).rgb+texture(uT0,vP+vec2(0.,e.y)).rgb+texture(uT0,vP-vec2(0.,e.y)).rgb)*2.; c+=texture(uT0,vP+e).rgb+texture(uT0,vP-e).rgb+texture(uT0,vP+vec2(e.x,-e.y)).rgb+texture(uT0,vP+vec2(-e.x,e.y)).rgb; o=vec4(c/16.*uK.w,1.); }`);
prog('final', G_FS, G_COMMON + `in vec2 vP; out vec4 o; uniform sampler2D uT0,uT1; uniform vec4 uK; uniform vec4 uHit;
/* uK: exposure, bloom, paint, time of day warmth; uHit: colour and strength of the edge flash */
vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
void main(){ vec2 u=vP; if(uMisc.z>.5) u+=vec2(sin(vP.y*18.+uCam.w*1.6),cos(vP.x*16.+uCam.w*1.3))*.0022; vec3 c=texture(uT0,u).rgb;
  if(uK.z>.5){ vec2 e=uRes.zw*uK.z; vec3 m[4]=vec3[4](vec3(0.),vec3(0.),vec3(0.),vec3(0.)); float v[4]=float[4](0.,0.,0.,0.); for(int k=0;k<4;k++){ vec2 s=vec2((k&1)==0?-1.:1.,(k&2)==0?-1.:1.); float q=0.; for(int y=0;y<=2;y++) for(int x=0;x<=2;x++){ vec3 t=min(textureLod(uT0,u+vec2(float(x),float(y))*s*e*1.3,0.).rgb,vec3(6.)); m[k]+=t; float l=dot(t,vec3(.3,.59,.11)); q+=l*l; } m[k]/=9.; float l=dot(m[k],vec3(.3,.59,.11)); v[k]=q/9.-l*l; } float bw=0.; vec3 bs=vec3(0.); for(int k=0;k<4;k++){ float w=1./(1e-5+pow(max(v[k],0.)*60.,1.6)+.02); bs+=m[k]*w; bw+=w; } c=mix(c,bs/bw,.85); }
  c+=texture(uT1,vP).rgb*uK.y; c*=uK.x; vec2 q=vP-.5; float r=dot(q,q); c*=1.-r*.55; c=aces(c); c=pow(c,vec3(1./2.2)); float l=dot(c,vec3(.3,.59,.11)), hi=max(c.r,max(c.g,c.b)), lo=min(c.r,min(c.g,c.b)), gr=smoothstep(.0,.35,(c.g-max(c.r,c.b))/max(hi,.01)); c=mix(vec3(l),c,1.02-.20*smoothstep(.45,.95,(hi-lo)/max(hi,.01))-.16*gr); c.r+=gr*.045*l; c=mix(c,c*c*(3.-2.*c),.16); c+=vec3(.012,.004,-.012)*(l-.5)*uK.w; c=mix(c,uHit.rgb,uHit.a*smoothstep(.06,.5,r)); o=vec4(c+(h12(gl_FragCoord.xy+fract(uCam.w)*61.)-.5)/200.,1.); }`);
prog('copy', G_FS, `in vec2 vP; out vec4 o; uniform sampler2D uT0; void main(){ o=texture(uT0,vP); }`);

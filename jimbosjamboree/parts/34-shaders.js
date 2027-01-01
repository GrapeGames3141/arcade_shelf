// All drawing shaders. Kept small on purpose: Windows builds each one with Microsoft's compiler.
const G_COM = `precision highp float;precision highp int;precision highp sampler2DArray;precision highp sampler2DShadow;
` + FGL + `
const float PI=3.14159265;
vec2 eq(vec3 d){return vec2(atan(d.x,d.z)*.15915494+.5,.5+.5*sign(d.y)*sqrt(abs(d.y)));}
vec3 shI(vec3 n){vec4 a=vec4(n,1.),b=n.xyzz*n.yzzx;vec3 c=vec3(dot(uSH[0],a),dot(uSH[1],a),dot(uSH[2],a))+vec3(dot(uSH[3],b),dot(uSH[4],b),dot(uSH[5],b))+uSH[6].rgb*(n.x*n.x-n.y*n.y);return max(c,vec3(0.));}
vec3 sunL(vec3 P,out float at){if(uSun.w==0.){at=1.;return uSun.xyz;}vec3 d=uSun.xyz-P;float q=dot(d,d);at=uSun.w/(q+.25);return d*inversesqrt(q);}
`;
const G_LIT = `
uniform sampler2D tSky;uniform sampler2DShadow tShadow;
float h13(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
float shad(vec3 P,vec3 N){
  for(int c=0;c<NC;c++){vec4 q=uSM[c]*vec4(P+N*(.02+.035*float(c)),1.);vec3 s=q.xyz/q.w*.5+.5;
    if(q.w>0.&&all(greaterThan(s.xy,vec2(.012)))&&all(lessThan(s.xy,vec2(.988)))&&s.z<1.&&s.z>0.){
      vec2 e=vec2(1./float(NC),1.)*uCs.w;s.x=(s.x+float(c))/float(NC);s.z-=.0006;float r=0.;
      // smooth without any noise: neighbours weighted so that the edge glides from one shadow pixel to the next
      vec2 z=s.xy/e,g=floor(z+.5),t=z+.5-g;g=(g-.5)*e;
#ifdef PCF
      vec3 wx=vec3(4.-3.*t.x,7.,1.+3.*t.x),wy=vec3(4.-3.*t.y,7.,1.+3.*t.y),ox=(vec3(3.-2.*t.x,3.+t.x,t.x)/wx+vec3(-2.,0.,2.))*e.x,oy=(vec3(3.-2.*t.y,3.+t.y,t.y)/wy+vec3(-2.,0.,2.))*e.y;
      r=(wy.x*(wx.x*texture(tShadow,vec3(g+vec2(ox.x,oy.x),s.z))+wx.y*texture(tShadow,vec3(g+vec2(ox.y,oy.x),s.z))+wx.z*texture(tShadow,vec3(g+vec2(ox.z,oy.x),s.z)))+wy.y*(wx.x*texture(tShadow,vec3(g+vec2(ox.x,oy.y),s.z))+wx.y*texture(tShadow,vec3(g+vec2(ox.y,oy.y),s.z))+wx.z*texture(tShadow,vec3(g+vec2(ox.z,oy.y),s.z)))+wy.z*(wx.x*texture(tShadow,vec3(g+vec2(ox.x,oy.z),s.z))+wx.y*texture(tShadow,vec3(g+vec2(ox.y,oy.z),s.z))+wx.z*texture(tShadow,vec3(g+vec2(ox.z,oy.z),s.z))))/144.;
#else
      vec2 wx=vec2(3.-2.*t.x,1.+2.*t.x),wy=vec2(3.-2.*t.y,1.+2.*t.y),ox=(vec2(2.-t.x,t.x)/wx+vec2(-1.,1.))*e.x,oy=(vec2(2.-t.y,t.y)/wy+vec2(-1.,1.))*e.y;
      r=(wy.x*(wx.x*texture(tShadow,vec3(g+vec2(ox.x,oy.x),s.z))+wx.y*texture(tShadow,vec3(g+vec2(ox.y,oy.x),s.z)))+wy.y*(wx.x*texture(tShadow,vec3(g+vec2(ox.x,oy.y),s.z))+wx.y*texture(tShadow,vec3(g+vec2(ox.y,oy.y),s.z))))/16.;
#endif
      if(c==NC-1){vec2 b=abs(q.xy/q.w);r=mix(r,1.,smoothstep(.8,.97,max(b.x,b.y)));}
      return mix(1.,r,uSunC.w);}
  }return 1.;}
vec3 brdf(vec3 c,vec3 f0,float r,vec3 N,vec3 V,vec3 L,float nv){float nl=dot(N,L);if(nl<=0.)return vec3(0.);vec3 H=normalize(V+L);float nh=max(dot(N,H),0.),vh=max(dot(V,H),0.),a=r*r,a2=a*a,d=nh*nh*(a2-1.)+1.;float D=a2/(PI*d*d),k=a*.5,G=.25/((nv*(1.-k)+k)*(nl*(1.-k)+k));vec3 F=f0+(1.-f0)*pow(1.-vh,5.);return (c+min(D*G,24.)*F*PI)*nl;}
vec3 fogIt(vec3 c,vec3 P){vec3 d=P-uCam.xyz;float l=length(d);d/=l;float hf=exp(-max(0.,(P.y+uCam.y)*.5-uFog.w)*uFog2.w);float f=1.-exp(-l*uFog.x*hf);float s=pow(max(dot(d,uSun.w==0.?uSun.xyz:vec3(0.)),0.),8.);vec3 k=textureLod(tSky,eq(normalize(vec3(d.x,max(d.y,.02)+.02,d.z))),4.).rgb*uFog.y+uFog2.rgb*s;return mix(c,k,f*uFog.z);}
// everything a lit point needs: colour, normal, roughness, metalness, corner shadow, light through (0..1)
vec3 lit(vec3 c,vec3 N,vec3 V,vec3 P,vec3 Ng,float r,float m,float ao,float tr){
  float nv=max(dot(N,V),1e-3);vec3 f0=mix(vec3(.04),c,m),cd=c*(1.-m);r=clamp(r,.06,1.);float at;vec3 L=sunL(P,at);float s=shad(P,Ng);vec3 S=uSunC.rgb*at*s;
  vec3 o=brdf(cd,f0,r,N,V,L,nv)*S;
  if(tr>0.)o+=cd*tr*S*(.35*max(0.,-dot(N,L))+.65*pow(max(0.,dot(-V,L)),3.));
  float aa=min(ao,1.);o+=cd*shI(N)*aa;
  vec3 R=reflect(-V,N);vec3 e=textureLod(tSky,eq(R),1.+r*6.).rgb;vec4 q=r*vec4(-1.,-.0275,-.572,.022)+vec4(1.,.0425,1.04,-.04);float a4=min(q.x*q.x,exp2(-9.28*nv))*q.x+q.y;vec2 ab=vec2(-1.04,1.04)*a4+q.zw;
  float so=clamp(aa*aa*1.1+.02,0.,1.)*smoothstep(-.35,.25,R.y+ (1.-uWld.w)*.0);o+=e*(f0*ab.x+ab.y)*so;
  for(int i=0;i<NL;i++){vec4 lp=uLP[i];if(lp.w<=0.)continue;vec3 d=lp.xyz-P;float q2=dot(d,d),w=1.-q2/(lp.w*lp.w);if(w<=0.)continue;float il=inversesqrt(q2);vec3 l=d*il;float a=w*w/(q2+.35);vec4 ld=uLD[i];if(ld.w>-1.5)a*=smoothstep(ld.w,ld.w+.18,dot(-l,ld.xyz));if(a>.0004)o+=(brdf(cd,f0,max(r,.16),N,V,l,nv)+cd*tr*.35*max(0.,-dot(N,l)))*uLC[i].rgb*a*mix(aa,1.,.4);}
  return o;}
`;
const G_BUMP = `
vec3 bump(vec3 N,vec3 P,vec2 uv,vec2 n){vec3 a=dFdx(P),b=dFdy(P);vec2 u=dFdx(uv),v=dFdy(uv);vec3 q=cross(b,N),p=cross(N,a),T=q*u.x+p*v.x,B=q*u.y+p*v.y;float i=inversesqrt(max(dot(T,T),dot(B,B))+1e-20);return normalize(N*sqrt(max(.05,1.-dot(n,n)))+(T*n.x+B*n.y)*i);}
`;
// ---- solid things (SKIN: moving parts from the bone texture; otherwise many copies at once)
const V_BONES = `
#ifdef SKIN
uniform sampler2D tBones;uniform float uRow;
void place(out vec3 p,out vec3 n){int r=int(uRow+.5);vec4 q=vec4(aPos,1.);ivec2 a=ivec2(int(aBone.x+.5)*3,r),b=ivec2(int(aBone.y+.5)*3,r);float w=aBone.z/255.;
vec4 x=texelFetch(tBones,a,0)*w+texelFetch(tBones,b,0)*(1.-w),y=texelFetch(tBones,a+ivec2(1,0),0)*w+texelFetch(tBones,b+ivec2(1,0),0)*(1.-w),z=texelFetch(tBones,a+ivec2(2,0),0)*w+texelFetch(tBones,b+ivec2(2,0),0)*(1.-w);
p=vec3(dot(x,q),dot(y,q),dot(z,q));n=normalize(vec3(dot(x.xyz,aNor.xyz),dot(y.xyz,aNor.xyz),dot(z.xyz,aNor.xyz)));}
#else
void place(out vec3 p,out vec3 n){vec4 q=vec4(aPos,1.);p=vec3(dot(iA,q),dot(iB,q),dot(iC,q));int f=int(aMat.z+.5);if((f&128)!=0){float t=uCam.w,k=aCol.a;p+=vec3(sin(t*3.1+p.x*1.7+p.z)*.10,sin(t*4.3+p.z*2.+p.x)*.04,cos(t*2.7+p.z*1.3+p.x*.7)*.12)*k*(.4+uMisc.x);}n=normalize(vec3(dot(iA.xyz,aNor.xyz),dot(iB.xyz,aNor.xyz),dot(iC.xyz,aNor.xyz)));}
#endif
`;
const V_IN = `layout(location=0) in vec3 aPos;layout(location=1) in vec4 aNor;layout(location=2) in vec2 aUV;layout(location=3) in vec4 aCol;layout(location=4) in vec4 aMat;layout(location=5) in vec4 aBone;layout(location=6) in vec4 iA;layout(location=7) in vec4 iB;layout(location=8) in vec4 iC;layout(location=9) in vec4 iD;
`;
const S_SURF_V = G_COM + V_IN + V_BONES + `out vec3 vW,vN,vO;out vec2 vU;out vec4 vC,vT;flat out vec4 vM;out float vA;
void main(){vec3 p,n;place(p,n);vW=p;vN=n;vU=aUV;vC=vec4(aCol.rgb*aCol.rgb,aCol.a);vM=aMat*vec4(1.,1./255.,1.,1./255.);vA=max(aNor.w,.05);vO=aPos;vT=iD;if(iD.z>0.&&aMat.x<.5){float z=iD.z;vec3 k=vec3(mod(z,256.),mod(floor(z/256.),256.),floor(z/65536.))/255.;vC.rgb*=k*k;}gl_Position=uVP*vec4(p,1.);}`;
const S_SURF_F = G_COM + G_LIT + G_BUMP + `in vec3 vW,vN,vO;in vec2 vU;in vec4 vC,vT;flat in vec4 vM;in float vA;out vec4 oC;uniform sampler2DArray tAlb,tNrm;uniform sampler2D tAtlas;uniform float uTS;
void main(){float al=1.;
#ifdef SKIN
  // rivals right in front of the camera turn to glass: a share of every pixel's samples (2), or without those a share of the pixels (1)
  if(uWld.z>.5&&vT.y>=0.){float nd=length(vW-uCam.xyz);if(nd<3.1){float q=smoothstep(1.4,3.1,nd),j=h13(gl_FragCoord.xy);if(uWld.z<1.5?j>q:q<.03)discard;if(uWld.z>1.5)al=q+(j-.5)*.2;}}
#endif
  int fl=int(vM.z+.5);vec2 uv=vU;float ly=vM.x,wear=vC.a;vec3 tint=vC.rgb;vec4 dc=vec4(0.);
  if((fl&2)!=0){dc=textureLod(tAtlas,vU,max(0.,log2(length(vec2(length(dFdx(vU)),length(dFdy(vU))))*uCs.z)-.3));if(dc.a<.35)discard;uv=vU*14.;tint=dc.rgb*dc.rgb;}
  vec2 dx=dFdx(uv),dy=dFdy(uv);float pw=max(length(dx),length(dy)),lod=max(0.,log2(pw*uTS));
  vec4 a=texture(tAlb,vec3(uv,ly)),nm=texture(tNrm,vec3(uv,ly));vec3 c=a.rgb*a.rgb*tint;float r=nm.z,m=0.;vec2 nn=nm.xy*2.-1.;
  if((fl&4)!=0){vec2 q=abs(fract(uv*vec2(3.1,3.1))-.5);float s1=smoothstep(.27,.25,q.x),s2=smoothstep(.27,.25,q.y),t1=smoothstep(.03,.015,abs(q.x-.38)),t2=smoothstep(.03,.015,abs(q.y-.38));c*=mix(1.15,.16,s1*.5+s2*.5);c=mix(c,vec3(.55,.47,.30)*a.rgb,max(t1,t2)*.55);}
  if((fl&1)!=0){
    m=nm.w;if(ly<.5){r=mix(r+.12,r*.55,vM.w);m=0.;}
    float rs=clamp(vM.y+(vT.x),0.,1.);vec2 o=vec2(vT.y*3.7);
    vec4 R=textureLod(tAlb,vec3(uv*.71+o,1.),lod);float lo=textureLod(tAlb,vec3(uv*.13+o.yx+.31,1.),max(0.,lod-2.)).a;
    float k=clamp(rs*(.86+.30*wear)+wear*(.10+.34*rs)+(1.-vA)*.16*rs,0.,1.1),mk=R.a*.52+lo*.56,th=mix(.86,.23,k),e=mk-th,fw=min(.07,.02*pow(pw*512.,.6)),on=smoothstep(-fw,.045+fw,e),rim=smoothstep(-.055-fw,-.005+fw,e)*(1.-on);
    vec3 st=mix(vec3(.36,.34,.32),vec3(.18,.09,.05),R.a);c=mix(c,(ly<.5?st:st*c*2.),rim*.75*step(.02,rs));m=mix(m,.55,rim*.7*step(.02,rs));
    c*=1.-.35*smoothstep(-.14,.0,e)*(1.-on)*step(.02,rs);c=mix(c,R.rgb*R.rgb*vec3(.80,.72,.70),on);m=mix(m,.08,on);r=mix(r,.90,on);nn=mix(nn,(textureLod(tNrm,vec3(uv*.71+o,1.),lod).xy*2.-1.),on);
  }
  vec3 N=normalize(vN+vec3(0.,1e-5,0.)),V=normalize(uCam.xyz-vW);if(!gl_FrontFacing)N=-N;vec3 Ng=N;N=bump(N,vW,uv,nn*.95);
  float ao=vA;
#ifdef SKIN
  float md=vT.w;
#else
  float md=0.;
#endif
  if(md>.01&&(fl&32)==0){float q=textureLod(tAlb,vec3(uv*.5+.2,4.),max(0.,lod-1.)).a,q2=textureLod(tAlb,vec3(vO.zy*.9+vO.x*.4,4.),2.).a;float h=md*1.55-vO.y*1.05+(q2-.5)*1.3+(q-.5)*.5-max(0.,Ng.y)*.25;float on=smoothstep(.02,.16,h);vec3 mc=mix(vec3(.17,.108,.062),vec3(.27,.19,.12),q);c=mix(c,mc*.9,on);r=mix(r,mix(.95,.42,uMisc.z),on);m*=1.-on;float du=clamp(md*.8,0.,.6)*smoothstep(-.2,.9,N.y+q*.5)*(1.-on);c=mix(c,vec3(.36,.27,.18),du*.75);r=mix(r,.95,du);m*=1.-du;}
  if((fl&32)!=0)md=0.;
  float wt=uMisc.z*smoothstep(-.1,.8,Ng.y);c*=1.-.45*wt;r=mix(r,min(r,.22),wt*.8);
  float tr=(fl&16)!=0?.75:(fl&64)!=0?.10:0.;
  if((fl&64)!=0){r=mix(.62,.42,vM.w);c*=1.;}
  vec3 o;if((fl&40)==40){o=lit(c*.6,N,V,vW,Ng,.18,0.,ao,0.)+c*uWld.w*60.;}else if((fl&8)!=0){o=c*(.4+vM.w*vM.w*46.);}else o=lit(c,N,V,vW,Ng,r,m,ao,tr);
  if((fl&64)!=0){float at;vec3 L=sunL(vW,at);o+=c*vec3(.30,.07,.03)*uSunC.rgb*at*.10*smoothstep(-.35,.25,dot(Ng,L))*(1.-smoothstep(.0,.6,dot(Ng,L)));}
  oC=vec4(fogIt(o,vW),al);}`;
const S_SHAD_V = G_COM + V_IN + V_BONES + `uniform mat4 uLM;void main(){vec3 p,n;place(p,n);gl_Position=uLM*vec4(p,1.);}`;
const S_SHAD_F = `precision mediump float;void main(){}`;
// ---- leaves: cards with a leafy picture, lit as one soft ball. aUV picks the picture, aCol.a = sway
const S_LEAF_V = G_COM + V_IN + `out vec3 vW,vN;out vec2 vU;out vec4 vC;out float vA;
#ifdef SH
uniform mat4 uLM;
#endif
void main(){vec4 q=vec4(aPos,1.);vec3 p=vec3(dot(iA,q),dot(iB,q),dot(iC,q));float t=uCam.w,k=aCol.a*uMisc.x;vec3 o=vec3(iA.w,iB.w,iC.w);p+=vec3(sin(t*1.1+o.x)*.5+sin(t*2.7+p.y*.8+o.z)*.25,sin(t*3.3+p.x*2.+p.z)*.18,cos(t*1.3+o.z)*.5+sin(t*3.9+p.z*1.7)*.15)*k*.24;vW=p;vN=normalize(vec3(dot(iA.xyz,aNor.xyz),dot(iB.xyz,aNor.xyz),dot(iC.xyz,aNor.xyz)));vU=aUV;vC=vec4(aCol.rgb*aCol.rgb*iD.rgb,aCol.a);vA=aNor.w;
#ifdef SH
gl_Position=uLM*vec4(p,1.);
#else
gl_Position=uVP*vec4(p,1.);
#endif
}`;
const S_LEAF_F = G_COM + G_LIT + `in vec3 vW,vN;in vec2 vU;in vec4 vC;in float vA;out vec4 oC;uniform sampler2D tLeaf;
void main(){vec4 a=texture(tLeaf,vU);float w=fwidth(a.a);float al=clamp((a.a-.42)/max(w,.02)+.5,0.,1.);if(al<.08)discard;vec3 V=normalize(uCam.xyz-vW),N=normalize(vN);vec3 c=a.rgb*a.rgb*vC.rgb;float at;vec3 L=sunL(vW,at);float s=shad(vW+L*.25,N*.0);vec3 S=uSunC.rgb*s;float nl=dot(N,L);vec3 o=c*S*(max(0.,nl*.62+.38)*.75)+c*vec3(1.05,1.12,.55)*S*pow(max(0.,dot(-V,L)),2.5)*.85;o+=c*shI(normalize(N+vec3(0,.35,0)))*vA;
for(int i=0;i<NL;i++){vec4 lp=uLP[i];if(lp.w<=0.)continue;vec3 d=lp.xyz-vW;float q=dot(d,d),k=1.-q/(lp.w*lp.w);if(k>0.)o+=c*uLC[i].rgb*k*k/(q+.4)*.5;}
oC=vec4(fogIt(o,vW),al);}`;
const S_LEAFSH_F = `precision mediump float;in vec2 vU;uniform sampler2D tLeaf;void main(){if(texture(tLeaf,vU).a<.4)discard;}`;
// ---- the ground
const S_TERR_V = G_COM + `layout(location=0) in vec3 aPos;layout(location=1) in vec4 aNor;out vec3 vW,vN;void main(){vW=aPos;vN=aNor.xyz;gl_Position=uVP*vec4(aPos,1.);}`;
// tMap: r = distance to the track edge (.5 = edge, 1 step of .1 = 1.6 m), g = mud, b = gravel, a = driven line. tPaint: r tread marks, g oil, b clippings, a wet
const S_TERR_F = G_COM + G_LIT + `in vec3 vW,vN;out vec4 oC;uniform sampler2DArray tAlb,tNrm;uniform sampler2D tMap,tPaint,tGH;uniform vec4 uGc,uGd;uniform float uFar;
vec3 nw(vec3 N,vec2 n){return normalize(vec3(N.x+n.x,N.y*sqrt(max(.1,1.-dot(n,n))),N.z+n.y));}
void main(){vec2 w=vW.xz*uWld.y+.5;vec4 mp=texture(tMap,w),pt=texture(tPaint,w);float gh=texture(tGH,w).r;vec3 N=normalize(vN),V=normalize(uCam.xyz-vW);float dist=length(uCam.xyz-vW);
  vec2 u=vW.xz*.42,u2=vW.xz*.093+.37;
  float mac=texture(tAlb,vec3(vW.xz*.021,3.)).a;
  vec4 dA=texture(tAlb,vec3(u,3.)),gA=texture(tAlb,vec3(u*1.35,6.));vec3 dN=texture(tNrm,vec3(u,3.)).xyz,gN=texture(tNrm,vec3(u*1.35,6.)).xyz;
  vec4 dB=texture(tAlb,vec3(u2,3.));
  float ed=(mp.r-.5)*16.+(dB.a-.5)*2.2+(dA.a-.5)*1.1;float tk=smoothstep(-.35,.45,ed);
  tk=max(tk,smoothstep(.62,.80,mac*.5+dB.a*.5)*(1.-uGd.w));
  vec3 cd=dA.rgb*dA.rgb;cd=mix(cd,dB.rgb*dB.rgb,.42)*uGc.rgb;float hd=dA.a;
  // turf takes the colour of what grows on it, so far fields look like standing hay
  vec3 cg=gA.rgb*gA.rgb*mix(vec3(1.),vec3(.72,.86,.55),smoothstep(.35,.65,mac)*.6)*uGd.rgb;float far=smoothstep(uFar*.35,uFar,dist);vec3 hay=uGd.rgb*mix(vec3(.30,.215,.095),vec3(.44,.335,.16),dB.a)*(.75+.5*mac);cg=mix(cg*mix(1.,.42,smoothstep(.15,.8,gh)*(1.-far)),hay,smoothstep(.1,.7,gh)*far);
  cg*=mix(1.,.8,smoothstep(.45,.6,mac));
  float b=clamp((tk-.5)*2.+(hd-gA.a)*1.1+.5+(tk>.98?1.:0.)-(tk<.02?1.:0.),0.,1.);b=smoothstep(.25,.75,b);
  vec3 c=mix(cg,cd,b);vec3 nm=mix(gN,dN,b);float r=nm.z,sh=0.;vec2 n=(nm.xy*2.-1.)*mix(1.,.62,b);
  float gv=smoothstep(.25,.7,mp.b+(hd-.5)*.5);if(gv>.01){vec4 q=texture(tAlb,vec3(u*3.1,5.));vec3 qn=texture(tNrm,vec3(u*3.1,5.)).xyz;float k=smoothstep(.2,.6,gv+q.a-.45);c=mix(c,q.rgb*q.rgb*mix(.72,1.,dB.a)*uGc.rgb,k);n=mix(n,(qn.xy*2.-1.)*.6,k);r=mix(r,qn.z,k);n*=mix(1.,.7,k);}
  float ln=mp.a*b;c*=1.-.20*ln;
  // tyre marks press the ground in and darken it
  float td=pt.r;c*=1.-.42*td;c=mix(c,vec3(.50,.40,.185)*(.55+.7*gA.a),pt.b*.75*(1.-smoothstep(.4,.9,td)));
  float mu=clamp(mp.g+uMisc.z*.25*b,0.,1.),wet=0.;if(mu>.02){vec4 q=texture(tAlb,vec3(u*.8,4.));vec4 qn=texture(tNrm,vec3(u*.8,4.));float k=smoothstep(.15,.55,mu+(q.a-.5)*.7);c=mix(c,q.rgb*q.rgb*1.15*uGc.rgb,k);n=mix(n,(qn.xy*2.-1.)*1.1,k);r=mix(r,qn.z,k);wet=smoothstep(.60,.86,mu-(q.a-.42)*1.0-.05*td)*step(.5,mu);}
  if(uMisc.z>.0){float dp=uMisc.z*b*smoothstep(.56,.24,hd*.8+(dB.a-.5)*.9+(mac-.5)*1.1+.06);c*=1.-.34*uMisc.z*b;r=mix(r,.42,uMisc.z*.7*b);float pd=smoothstep(.45,.75,dp)*step(.6,uMisc.z);c=mix(c,vec3(.050,.036,.024),pd*.85);r=mix(r,.05,pd);n=mix(n,vec2(sin(vW.x*7.+uCam.w*2.)+sin(vW.z*9.-uCam.w*1.7),cos(vW.z*8.+uCam.w*1.9))*.007,pd);}
  c=mix(c,c*.40,pt.a*.85);r=mix(r,mix(.62,.35,uMisc.z),pt.a*.7);
  float oil=smoothstep(.25,.7,pt.g+(hd-.5)*.3);vec3 f0c=vec3(0.);if(oil>.01){c=mix(c,vec3(.012,.010,.009),oil);r=mix(r,.09,oil);n*=1.-.85*oil;float th=pt.g*5.+dB.a*4.+mac*3.;f0c=.055*oil*(.5+.5*cos(6.2832*(th+vec3(0.,.33,.67))));}
  if(wet>.0){c=mix(c,vec3(.050,.034,.021)*uGc.rgb,wet);r=mix(r,.045,wet);n=mix(n,vec2(sin(vW.x*9.+uCam.w*2.)+sin(vW.z*11.-uCam.w*1.7),cos(vW.z*10.+uCam.w*1.9))*.006*(1.+uMisc.x),wet);}
  vec3 Ng=N;N=nw(N,n*mix(1.05,.35,smoothstep(20.,90.,dist)));
  float ao=mix(1.,.55,smoothstep(.1,.7,gh)*(1.-far))*mix(1.,.8+.4*hd,.7);
  for(int i=0;i<8;i++){vec4 q=uMw[i];if(q.w<=0.)continue;vec2 d=vW.xz-q.xz;float e=length(d)/q.w;ao*=mix(1.,smoothstep(.15,1.15,e),.72*smoothstep(1.3,.1,q.y-vW.y));}
  vec3 o=lit(c,N,V,vW,Ng,r,0.,ao,0.)+f0c*textureLod(tSky,eq(reflect(-V,N)),2.).rgb;oC=vec4(fogIt(o,vW),1.);}`;
// ---- grass: one tile of blades drawn many times. The height map says how tall it still stands, so what is cut stays cut.
// aPos: x, z in the tile, blade phase. aNor: side, along, lean direction, kind
const S_GRASS_V = G_COM + `layout(location=0) in vec3 aPos;layout(location=1) in vec4 aNor;layout(location=6) in vec4 iA;out vec3 vW,vN,vC;out float vH;uniform sampler2D tHgt,tGH;uniform vec4 uGr,uTip,uRoot;uniform sampler2D tMap;
void main(){float ca=iA.z,sa=iA.w;vec2 q=vec2(aPos.x*ca-aPos.y*sa,aPos.x*sa+aPos.y*ca)+iA.xy;float rn=fract(aPos.z*7.13+iA.x*.137+iA.y*.271),rm=fract(aPos.z*13.7+iA.y*.093);vec2 uv=q*uWld.y+.5;float gh=textureLod(tGH,uv,0.).r;float d=length(q-uCam.xz);
  float keep=step(rn,uGr.z*(1.-smoothstep(uGr.y*.72,uGr.y,d)));float H=gh*uGr.x*(.62+.62*rm);H*=keep*step(.03,gh);
  if(H<=.012||uv.x<.003||uv.y<.003||uv.x>.997||uv.y>.997){gl_Position=vec4(2.,2.,2.,1.);vW=vN=vC=vec3(0.);vH=0.;return;}
  float y0=textureLod(tHgt,uv,0.).r,t=aNor.y,la=aNor.z*3.14159,wd=mix(.0085,.0040,smoothstep(.3,1.,gh))*(1.+d*uGr.w)*((1.-t*t*.85)+(aNor.w>.5?1.9*exp(-pow((t-.86)/.09,2.))*smoothstep(.4,.6,gh):0.));vec2 dir=vec2(cos(la),sin(la)),sd=vec2(-dir.y,dir.x);
  vec2 cd=normalize(uCam.xz-q);sd=normalize(mix(sd,vec2(-cd.y,cd.x),.65)*sign(dot(sd,vec2(-cd.y,cd.x))+.001));
  float tm=uCam.w;float g=sin(q.x*.21+tm*1.3)*.5+sin(q.x*.13+q.y*.19+tm*.9)*.5;float wn=uMisc.x*(.30+.34*g+.10*sin(tm*5.+rn*40.));
  float bend=(.16+.34*rn)*H+0.;vec2 off=dir*bend*t*t+vec2(.8,.45)*wn*H*t*t;float push=0.;
  for(int i=0;i<8;i++){vec4 m=uMw[i];if(m.w<=0.)continue;vec2 e=q-m.xz;float l=length(e);float k=smoothstep(m.w*1.05,m.w*.35,l);if(k>push){push=k;off+=e/(l+.01)*k*H*t*.95;}}
  float y=H*t*(1.-.55*push)-dot(off,off)*.35/max(H,.05);vec3 p=vec3(q.x+off.x+sd.x*aNor.x*wd,y0+y-.015,q.y+off.y+sd.y*aNor.x*wd);
  vW=p;vN=normalize(vec3(dir.x*.45+sd.x*aNor.x*.7,.75,dir.y*.45+sd.y*aNor.x*.7));vH=t;float grn=smoothstep(.45,.05,gh)*.75+.25*step(.72,rm)*(1.-smoothstep(.5,.9,gh));vec3 tip=mix(uTip.rgb,uTip.rgb*vec3(.80,.66,.50),rn),c=mix(uRoot.rgb,tip,smoothstep(.0,.75,t));c=mix(c,mix(vec3(.030,.042,.011),vec3(.135,.175,.045),t),grn*uTip.w);if(aNor.w>.5&&gh>.45)c=mix(c,uTip.rgb*vec3(1.18,1.02,.80),smoothstep(.7,.95,t));vC=c*(.72+.5*rm);gl_Position=uVP*vec4(p,1.);}`;
const S_GRASS_F = G_COM + G_LIT + `in vec3 vW,vN,vC;in float vH;out vec4 oC;void main(){vec3 V=normalize(uCam.xyz-vW),N=normalize(vN);float at;vec3 L=sunL(vW,at);float s=shad(vW,vec3(0.));vec3 S=uSunC.rgb*s;float bk=pow(max(0.,dot(-V,L)),4.);vec3 o=vC*S*(.34+.42*max(0.,dot(N,L)))*(.35+.65*vH)+vC*vec3(1.12,1.,.72)*S*bk*1.7*vH;o+=vC*shI(N)*(.18+.82*vH*vH);
for(int i=0;i<NL;i++){vec4 lp=uLP[i];if(lp.w<=0.)continue;vec3 d=lp.xyz-vW;float q=dot(d,d),k=1.-q/(lp.w*lp.w);if(k>0.){float a=k*k/(q+.4);vec4 ld=uLD[i];if(ld.w>-1.5)a*=smoothstep(ld.w,ld.w+.18,dot(-normalize(d),ld.xyz));o+=vC*uLC[i].rgb*a*.6*(.3+.7*vH);}}
oC=vec4(fogIt(o,vW),1.);}`;
// ---- sky: painted once per race into a wide picture, then only looked up
const S_SKYB_F = NOISE + `in vec2 vU;out vec4 oC;uniform vec4 uS,uC1,uC2,uZ,uHr,uHill,uK;
// uS sun dir + night, uC1 sun glow colour, uC2 cloud shade colour + cover, uZ zenith, uHr horizon + haze, uHill hill colour + height, uK seed, bank height, cirrus, ground
float f3(vec2 p,float s){float a=.5,v=0.;for(int i=0;i<6;i++){v+=a*vn(p+100.,vec2(4096.),s+float(i));p=p*2.03+vec2(17.3,9.1);a*=.5;}return v;}
float cum(vec2 p){float b=f3(p*.9+uK.x,3.);return smoothstep(1.-uC2.w,1.-uC2.w+.32,b+.12*(f3(p*4.,11.)-.5));}
vec3 look(float az,float sy,float cy){vec3 d=vec3(sin(az)*cy,sy,cos(az)*cy);float h=max(sy,0.),s=max(dot(d,uS.xyz),0.);
  float hz=exp(-h*6.5);vec3 c=mix(uZ.rgb,uHr.rgb,hz);float sa=pow(max(0.,dot(normalize(d.xz+1e-5),normalize(uS.xz+1e-5))),3.);c+=uC1.rgb*(hz*hz*sa*.55+.10*pow(s,5.)+.28*pow(s,40.)+.9*pow(s,400.))*(1.-uS.w*.8);
  if(uS.w>.5){vec2 g=vec2(az*140.,sy*260.);vec2 i=floor(g);float st=H(i+3000.,2.);vec2 o=fract(g)-.5;c+=vec3(.9,.95,1.)*step(.9965,st)*smoothstep(.35,.05,length(o))*(.3+.9*H(i+3000.,5.))*smoothstep(.02,.25,h);}
  if(sy>.0){vec2 p=d.xz/(sy+.13);
    float ci=f3(vec2(p.x*.5+p.y*.12,p.y*2.1)+uK.x*3.,21.);c=mix(c,uHr.rgb*1.15+uC1.rgb*.12,smoothstep(.50,.86,ci)*uK.z*smoothstep(.02,.3,sy));
    float dn=cum(p);if(dn>.003){vec2 l=normalize(uS.xz+1e-4)*.11/(.35+uS.y);float acc=0.;for(int i=1;i<=4;i++)acc+=cum(p+l*float(i));float lt=exp(-acc*.62),sil=pow(s,6.)*(1.-dn)*1.5;vec3 cl=mix(uC2.rgb,uC1.rgb*.62+uHr.rgb*.55,lt*.85+.15*(1.-dn))+uC1.rgb*sil;float k=dn*smoothstep(.015,.16,sy);c=mix(c,cl,k*.96);}
    // tall clouds standing on the horizon
    float x=az*2.6+uK.x;float bh=uK.y*(.15+1.25*smoothstep(.35,.75,f3(vec2(x,3.),31.)));vec2 e=vec2(az*9.+uK.x,sy*24.);float dt=f3(e,41.)*.65+f3(e*2.7,47.)*.35;float bk=bh-sy+(dt-.5)*.17;float on=smoothstep(.0,.016,bk)*step(.001,uK.y);if(on>.0){vec2 g2=vec2(.35,.0);float dx=f3(e+g2,41.)*.65+f3((e+g2)*2.7,47.)*.35-dt,dy=f3(e+g2.yx,41.)*.65+f3((e+g2.yx)*2.7,47.)*.35-dt;float side=sin(atan(uS.x,uS.z)-az);float lt=clamp(.52-dx*3.6*sign(side)*abs(side)-dy*3.1+(sy/max(bh,.01)-.5)*.4,0.,1.);vec3 cl=mix(uC2.rgb*1.05,uC1.rgb*.58+uHr.rgb*.5,lt)+uC1.rgb*pow(s,7.)*smoothstep(.05,.0,bk)*1.2;cl=mix(cl,uHr.rgb,.35*hz);c=mix(c,cl,on*.95);}
  }
  // hills and woods
  for(int i=0;i<3;i++){float f=float(i),hh=uHill.w*(.030-.0075*f)*(.35+1.3*f3(vec2(az*(3.2+f*2.7)+f*31.+uK.x,7.),51.+f*5.))+(i==2?.0035*f3(vec2(az*160.,2.),63.)+.0018*f3(vec2(az*620.,2.),67.):.0012*f3(vec2(az*120.,2.),64.));float hs2=sy-hh;float on=smoothstep(.0012,-.0006,hs2);vec3 hc=mix(uHr.rgb*.92+uC1.rgb*sa*.18,uHill.rgb*(.75+.5*f3(vec2(az*90.,sy*700.),71.)),.34+.26*f);c=mix(c,hc,on);}
  if(sy<0.)c=mix(c,mix(uHr.rgb*.5,uHill.rgb*uK.w,smoothstep(.0,-.12,sy)),smoothstep(.001,-.01,sy));
  return max(c,vec3(0.));}
// where the two ends of the picture meet they are blended into each other
void main(){float az=(vU.x-.5)*6.2831853,q=vU.y*2.-1.,sy=sign(q)*q*q,cy=sqrt(max(0.,1.-sy*sy));vec3 c=look(az,sy,cy);float w=smoothstep(2.75,3.1416,abs(az))*.5;if(w>0.)c=mix(c,look(az-sign(az)*6.2831853,sy,cy),w);oC=vec4(c,1.);}`;
const S_SKY_V = G_COM + `out vec3 vD;uniform mat4 uIV;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.;vec4 a=uIV*vec4(p,1.,1.);vD=a.xyz/a.w-uCam.xyz;gl_Position=vec4(p,1.,1.);}`;
const S_SKY_F = G_COM + `in vec3 vD;out vec4 oC;uniform sampler2D tSky;uniform float uDisc;void main(){vec3 d=normalize(vD);vec3 c=textureLod(tSky,eq(d),0.).rgb;if(uSun.w==0.){float s=dot(d,uSun.xyz);c+=uSunC.rgb*uDisc*smoothstep(.99985,.99994,s)*9.*smoothstep(-.005,.02,d.y)*(1.-smoothstep(2.,6.,dot(c,vec3(.33)))*.0);}oC=vec4(c,1.);}`;
// ---- small things in the air
const S_PART_V = G_COM + `layout(location=6) in vec4 iA;layout(location=7) in vec4 iB;layout(location=8) in vec4 iC;layout(location=9) in vec4 iD;uniform vec4 uCR,uCU;uniform sampler2D tDepth;out vec2 vU;out vec4 vC;out vec3 vW,vL;out vec2 vK;out float vF;
void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;float ca=cos(iC.w),sa=sin(iC.w);vec3 R=uCR.xyz,U=uCU.xyz,p=iA.xyz;vec2 r=vec2(q.x*ca-q.y*sa,q.x*sa+q.y*ca);
  if(iD.y>.5&&iD.y<1.5){vec3 v=iC.xyz;vec3 f=normalize(uCam.xyz-p),s=normalize(cross(v,f)+1e-6);p+=s*q.x*iA.w+normalize(v+1e-6)*q.y*(iA.w+length(v)*iD.w);}
  else if(iD.y>1.5){vec3 n=normalize(iC.xyz+1e-5),t=normalize(cross(n,vec3(.31,.2,.93))),b=cross(n,t);p+=(t*r.x+b*r.y)*iA.w;}
  else p+=(R*r.x+U*r.y)*iA.w;
  vW=p;vK=q;float f=iD.x;vU=(vec2(mod(f,4.),floor(f/4.))+vec2(q.x,-q.y)*.48+.5)*.25;vC=iB;vF=iD.z;
  vec3 a=shI(vec3(0,1,0))*.62+shI(vec3(0,-1,0))*.25;float at=1.;vec3 L=sunL(p,at);vec3 S=uSunC.rgb*at;vL=a;vec3 V=normalize(p-uCam.xyz);
  float bk=max(0.,dot(V,L));vL+=S*(.20+.55*bk*bk*bk);for(int i=0;i<4;i++){vec4 lp=uLP[i];if(lp.w<=0.)continue;vec3 d=lp.xyz-p;float qq=dot(d,d),k=1.-qq/(lp.w*lp.w);if(k>0.){float aa=k*k/(qq+.5);vec4 ld=uLD[i];if(ld.w>-1.5)aa*=smoothstep(ld.w,ld.w+.18,dot(-normalize(d),ld.xyz));vL+=uLC[i].rgb*aa*.35;}}
  gl_Position=uVP*vec4(p,1.);}`;
const S_PART_F = G_COM + `in vec2 vU;in vec4 vC;in vec3 vW,vL;in vec2 vK;in float vF;out vec4 oC;uniform sampler2D tFx,tDepth;uniform vec4 uPx,uCR,uCU;
void main(){vec4 t=texture(tFx,vU);float a=t.a*vC.a;
#ifdef SOFT
float z=texelFetch(tDepth,ivec2(gl_FragCoord.xy),0).r,n=uPx.z,f=uPx.w;float zl=2.*n*f/(f+n-(z*2.-1.)*(f-n)),me=2.*n*f/(f+n-(gl_FragCoord.z*2.-1.)*(f-n));a*=clamp((zl-me)/max(.03,vF)+.02,0.,1.);
#endif
a*=smoothstep(.12,.7,length(vW-uCam.xyz));if(a<.004)discard;vec3 c=t.rgb*t.rgb*vC.rgb;
if(vC.r+vC.g+vC.b<30.){vec3 N=normalize(uCR.xyz*vK.x+uCU.xyz*vK.y+cross(uCR.xyz,uCU.xyz)*.55);float w=uSun.w==0.?dot(N,uSun.xyz)*.42+.62:.8;c*=vL*w;}
oC=vec4(c*a,a);}`;
// ---- after the picture: resolve, corner shadow, glow, sun rays, grade
const S_COPY_F = `precision highp float;in vec2 vU;out vec4 oC;uniform sampler2D tA;void main(){oC=texture(tA,vU);}`;
const S_DOWN_F = `precision highp float;in vec2 vU;out vec4 oC;uniform sampler2D tA;uniform vec4 uPx;void main(){vec2 e=uPx.xy;vec3 c=texture(tA,vU+e*vec2(-1,-1)).rgb+texture(tA,vU+e*vec2(1,-1)).rgb+texture(tA,vU+e*vec2(-1,1)).rgb+texture(tA,vU+e*vec2(1,1)).rgb;c*=.25;if(uPx.z>0.){c=min(c,vec3(60.));float l=max(c.r,max(c.g,c.b));c*=max(0.,l-uPx.z)/max(l,1e-3);}oC=vec4(c,1.);}`;
const S_UP_F = `precision highp float;in vec2 vU;out vec4 oC;uniform sampler2D tA;uniform vec4 uPx;void main(){vec2 e=uPx.xy;vec3 c=texture(tA,vU).rgb*4.+(texture(tA,vU+vec2(e.x,0)).rgb+texture(tA,vU-vec2(e.x,0)).rgb+texture(tA,vU+vec2(0,e.y)).rgb+texture(tA,vU-vec2(0,e.y)).rgb)*2.+texture(tA,vU+e).rgb+texture(tA,vU-e).rgb+texture(tA,vU+vec2(e.x,-e.y)).rgb+texture(tA,vU+vec2(-e.x,e.y)).rgb;oC=vec4(c/16.*uPx.z,1.);}`;
const S_AO_F = `precision highp float;in vec2 vU;out vec4 oC;uniform sampler2D tDepth;uniform vec4 uPx,uPj;
// always the middle of a depth pixel: this picture is half the size, so its own spots fall right on the border between two
vec3 vp(vec2 u){u=(floor(u/uPx.xy-.01)+.5)*uPx.xy;float z=textureLod(tDepth,u,0.).r*2.-1.;float zl=2.*uPx.z*uPx.w/(uPx.w+uPx.z-z*(uPx.w-uPx.z));return vec3((u*2.-1.-uPj.zw)*uPj.xy*zl,-zl);}
void main(){vec3 p=vp(vU);if(-p.z>90.){oC=vec4(1.);return;}vec2 e=uPx.xy;vec3 a=vp(vU+vec2(e.x,0))-p,b=p-vp(vU-vec2(e.x,0)),c=vp(vU+vec2(0,e.y))-p,d=p-vp(vU-vec2(0,e.y));vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d));ivec2 gc=ivec2(gl_FragCoord.xy)&3;float r=(float((gc.x*4+gc.y*7+(gc.y&1)*2)&15)+.5)*.3927,o=0.;float R=clamp(.55/-p.z/uPj.y*.5,.004,.12);
for(int i=0;i<9;i++){float t=(float(i)+.5)/9.,g=r+float(i)*2.4;vec2 q=vU+vec2(cos(g)*uPj.y/uPj.x,sin(g))*R*sqrt(t);vec3 v=vp(q)-p;float l=dot(v,v);o+=max(0.,dot(v,n)-.012-.004*-p.z)/(l+.03)*smoothstep(1.2,.1,l)*.38;}oC=vec4(clamp(1.-o*.55,0.,1.));}`;
const S_RAY_F = `precision highp float;in vec2 vU;out vec4 oC;uniform sampler2D tA,tDepth;uniform vec4 uPx;void main(){vec2 d=(uPx.xy-vU)*.85/14.;float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));vec2 u=vU+d*j;vec3 s=vec3(0.);float w=1.;for(int i=0;i<14;i++){float z=textureLod(tDepth,clamp(u,.001,.999),0.).r;s+=step(.99999,z)*min(textureLod(tA,u,0.).rgb,vec3(9.))*w;u+=d;w*=.93;}oC=vec4(s/14.*uPx.z,1.);}`;
const S_FIN_F = `precision highp float;in vec2 vU;out vec4 oC;uniform sampler2D tA,tB,tC,tDepth;uniform vec4 uG,uG2,uTi;
// uG: exposure, bloom, vignette, grain seed. uG2: speed blur, ao on, rays on, fade. uTi: tint of the shadows + saturation
vec3 tm(vec3 x){x=max(vec3(0.),x);return clamp((x*(2.43*x+.06))/(x*(2.35*x+.62)+.13),0.,1.);}
void main(){vec2 u=vU,q=u-.5;vec3 c;
#ifdef FXAA
  vec2 px=1./vec2(textureSize(tA,0));vec3 m=texture(tA,u).rgb,nw=texture(tA,u+vec2(-.5,-.5)*px).rgb,ne=texture(tA,u+vec2(.5,-.5)*px).rgb,sw=texture(tA,u+vec2(-.5,.5)*px).rgb,se=texture(tA,u+vec2(.5,.5)*px).rgb;vec3 K=vec3(.3,.6,.1);float a=sqrt(dot(nw,K)),b=sqrt(dot(ne,K)),d=sqrt(dot(sw,K)),e=sqrt(dot(se,K));vec2 g=vec2(-((a+b)-(d+e)),(a+d)-(b+e));float gl=length(g);g=gl>.01?clamp(g/(min(abs(g.x),abs(g.y))+.03*(a+b+d+e)+.004),-6.,6.)*px:vec2(0.);c=gl>.03?(texture(tA,u+g*.18).rgb+texture(tA,u-g*.18).rgb)*.35+m*.3:m;
#else
  c=texture(tA,u).rgb;
#endif
  if(uG2.x>.001){float k=uG2.x*smoothstep(.18,.66,length(q)),j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));vec3 s=vec3(0.);for(int i=0;i<8;i++)s+=texture(tA,.5+q*(1.-k*(float(i)+j)*.0145)).rgb;c=mix(c,s*.125,smoothstep(0.,.12,k));}
  if(uG2.y>.5){vec2 e=1./vec2(textureSize(tC,0)),z=u/e,f=floor(z),t=z-f;f=(f-1.5)*e;vec3 wx=vec3(2.-t.x,1.,1.+t.x),wy=vec3(2.-t.y,1.,1.+t.y),ox=vec3(1./wx.x,2.,3.+t.x/wx.z)*e.x,oy=vec3(1./wy.x,2.,3.+t.y/wy.z)*e.y;float o=0.;for(int i=0;i<3;i++)o+=wy[i]*dot(wx,vec3(texture(tC,f+vec2(ox.x,oy[i])).r,texture(tC,f+vec2(ox.y,oy[i])).r,texture(tC,f+vec2(ox.z,oy[i])).r));c*=mix(1.,o/16.,.85);}
  vec3 bl=texture(tB,u).rgb;c+=bl*uG.y;c*=uG.x;
  c*=1.-uG.z*smoothstep(.25,.95,length(q*vec2(1.05,1.2)));
  c=tm(c);float l=dot(c,vec3(.25,.65,.10));c=mix(vec3(l),c,uTi.w);c=mix(c*uTi.rgb,c,smoothstep(.0,.55,l));c=pow(c,vec3(1./2.2));
  uvec2 gq=uvec2(gl_FragCoord.xy);uint gh=gq.x*1597334677u^gq.y*3812015801u^uint(uG.w*4096.)*2798796415u;gh=(gh^(gh>>16u))*73244475u;gh=(gh^(gh>>15u))*73244475u;gh^=gh>>16u;float gr=float(gh>>8u)/16777216.-.5;c+=gr*.030*(1.-l*.6)*uG2.z;oC=vec4(c*uG2.w,1.);}`;
// marks pressed into the ground picture
const S_MARK_V = `precision highp float;layout(location=6) in vec4 iA;layout(location=7) in vec4 iB;layout(location=8) in vec4 iC;out vec2 vK;flat out vec4 vC,vD;uniform float uWI;void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vK=q;vC=iB;vD=iC;float c=cos(iA.z),s=sin(iA.z);vec2 p=q*vec2(iA.w,iC.x);p=vec2(p.x*c+p.y*s,-p.x*s+p.y*c)+iA.xy;gl_Position=vec4(p*uWI*2.,0.,1.);}`;
const S_MARK_F = `precision highp float;in vec2 vK;flat in vec4 vC,vD;out vec4 oC;void main(){float a=atan(vK.y,vK.x),r=vD.y>.5?1.-smoothstep(.45,1.,length(vK)*(1.+.16*sin(a*3.+vD.z)+.10*sin(a*7.+vD.z*3.))):smoothstep(1.,.55,abs(vK.x));oC=vC*r;}`;

// Shaders. One output each and no shadow lookups in vertex shaders: Windows builds these through Direct3D.
const GLSL_COMMON = `
#define NPL ${NPL}
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
vec3 envl(vec3 r,float ro){ float up=r.y*.5+.5; vec3 c=mix(uGnd.rgb*.8,uSky.rgb*1.5,smoothstep(.2,1.,up)); float k=mix(90.,3.,ro),g=mix(1.,.12,ro); // a made-up room to mirror: a tall window and three lamps
  c+=vec3(.35,.5,.85)*uSunC.w*g*pow(max(dot(r,normalize(vec3(-.55,.55,-.62))),0.),k*.5)*2.; c+=uPC[0].rgb*g*(pow(max(dot(r,normalize(vec3(.5,.62,-.6))),0.),k)+pow(max(dot(r,normalize(vec3(-.05,.9,.35))),0.),k*.6)+pow(max(dot(r,normalize(vec3(.75,.45,.45))),0.),k))*1.4; return c; }
`;
const VSW = `layout(location=0) in vec3 aP; layout(location=1) in vec4 aN; layout(location=2) in vec4 aC; layout(location=3) in vec4 aM; layout(location=4) in vec2 aT; layout(location=5) in vec4 r0; layout(location=6) in vec4 r1; layout(location=7) in vec4 r2; layout(location=8) in vec4 aTint; layout(location=9) in vec4 aX;
out vec3 vP; out vec3 vN; out vec4 vC; out vec4 vT; flat out vec4 vM; flat out vec4 vX;
void main(){ vec4 p=vec4(aP,1.); vec3 w=vec3(dot(r0,p),dot(r1,p),dot(r2,p)); vN=vec3(dot(r0.xyz,aN.xyz),dot(r1.xyz,aN.xyz),dot(r2.xyz,aN.xyz));
#ifdef GHOST
  float low=1.-smoothstep(.0,.55,aX.w>0.?w.y:1.); w.x+=sin(uCam.w*3.1+w.y*7.+aX.x*2.)*.05*low; w.z+=cos(uCam.w*2.6+w.y*6.+aX.x*3.)*.04*low;
#endif
  vP=w; vC=vec4(aC.rgb*aC.rgb*aTint.rgb,aC.a*aTint.a); vT=vec4(aT,aN.w,aTint.a); vM=aM; vX=aX; gl_Position=uVP*vec4(w,1.); }`;
const FSHEAD = 'in vec3 vP; in vec3 vN; in vec4 vC; in vec4 vT; flat in vec4 vM; flat in vec4 vX; out vec4 o;\n';
function startPrograms() {
  program('depth', `layout(location=0) in vec3 aP; layout(location=5) in vec4 r0; layout(location=6) in vec4 r1; layout(location=7) in vec4 r2; void main(){ vec4 p=vec4(aP,1.); gl_Position=uShVP*vec4(dot(r0,p),dot(r1,p),dot(r2,p),1.); }`, 'void main(){}');
  const solid = `uniform sampler2DArray uTex; uniform sampler2DShadow uSh; uniform sampler2D uAO; uniform sampler2D uRefl;
float shade(vec3 p,vec3 n,float nl){ vec4 s=uShVP*vec4(p+n*(.025+.05*(1.-nl)),1.); vec3 q=s.xyz*.5+.5; if(q.x<0.||q.y<0.||q.x>1.||q.y>1.) return 1.; q.z-=.0012; float r=uMisc.y,a=0.;
#ifdef SOFTSH
  float t=h21(gl_FragCoord.xy)*6.283,c=cos(t),e=sin(t); mat2 m=mat2(c,e,-e,c)*r*2.2;
  a+=texture(uSh,vec3(q.xy+m*vec2(-.94,-.39),q.z))+texture(uSh,vec3(q.xy+m*vec2(.94,-.76),q.z))+texture(uSh,vec3(q.xy+m*vec2(-.09,-.92),q.z))+texture(uSh,vec3(q.xy+m*vec2(.34,.29),q.z))+texture(uSh,vec3(q.xy+m*vec2(-.91,.45),q.z))+texture(uSh,vec3(q.xy+m*vec2(-.26,.53),q.z))+texture(uSh,vec3(q.xy+m*vec2(.79,.19),q.z))+texture(uSh,vec3(q.xy+m*vec2(.44,-.17),q.z))+texture(uSh,vec3(q.xy+m*vec2(.19,.95),q.z))+texture(uSh,vec3(q.xy+m*vec2(-.42,.06),q.z)); return a*.1;
#else
  a+=texture(uSh,vec3(q.xy+vec2(-r,-r),q.z))+texture(uSh,vec3(q.xy+vec2(r,-r),q.z))+texture(uSh,vec3(q.xy+vec2(-r,r),q.z))+texture(uSh,vec3(q.xy+vec2(r,r),q.z)); return a*.25;
#endif
}
void main(){ vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N; vec3 E=normalize(uCam.xyz-vP); vec4 tx=texture(uTex,vec3(vT.xy,vM.x)); float gloss=vM.y/255.,metal=vM.z/255.;
#ifdef FINE
  if(vM.x>.5){ vec3 px=dFdx(vP),py=dFdy(vP); vec2 ux=dFdx(vT.xy),uy=dFdy(vT.xy); vec3 a=cross(py,N),b=cross(N,px); vec3 T=a*ux.x+b*uy.x,B=a*ux.y+b*uy.y; float iv=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-12)); float d=max(length(ux)+length(uy),1./512.); float hx=textureGrad(uTex,vec3(vT.xy+vec2(d,0),vM.x),ux,uy).a-tx.a,hy=textureGrad(uTex,vec3(vT.xy+vec2(0,d),vM.x),ux,uy).a-tx.a; N=normalize(N-(T*hx+B*hy)*iv*uMisc.z*min(1.,.012/d)); }
#endif
  vec3 alb=vC.rgb*tx.rgb; float ao=vT.z; if(vP.y<-.6) alb*=ao*1.4; vec2 rq=(vP.xz-uRoom.xy)*uRoom.zw; ao*=mix(texture(uAO,rq).r,1.,clamp(vP.y*1.15,0.,1.)); gloss=clamp(gloss*(.4+1.2*tx.a),0.,.98); float ro=1.-gloss,sp=exp2(1.5+9.5*gloss),sn=(sp+8.)*.0398; vec3 F0=mix(vec3(.045),alb,metal),dif=alb*(1.-metal); float nv=max(dot(N,E),0.);
  vec3 c=dif*mix(uGnd.rgb,uSky.rgb,N.y*.5+.5)*ao; float nl=max(dot(N,uSunD.xyz),0.);
#ifndef LITE
  if(nl>0.){ float s=shade(vP,N,nl); vec3 H=normalize(uSunD.xyz+E); c+=uSunC.rgb*nl*s*(dif+F0*pow(max(dot(N,H),0.),sp)*sn); }
#else
  c+=uSunC.rgb*nl*.6*dif;
#endif
  for(int i=0;i<NPL;i++){ vec4 L=uPL[i]; if(L.w<=0.) continue; vec3 d=L.xyz-vP; float d2=dot(d,d),w=clamp(1.-d2/(L.w*L.w),0.,1.); if(w<=0.) continue; d*=inversesqrt(d2); float l=dot(N,d); float wr=clamp((l+uPC[i].w)/(1.+uPC[i].w),0.,1.); vec3 k=uPC[i].rgb*w*w/(d2+.35);
#ifndef LITE
    vec3 H=normalize(d+E); c+=k*(dif*wr*mix(ao,1.,.5)+F0*pow(max(dot(N,H),0.),sp)*sn*max(l,0.));
#else
    c+=k*dif*wr;
#endif
  }
  vec3 R=reflect(-E,N); float fr=pow(1.-nv,5.); vec3 F=F0+(max(vec3(gloss),F0)-F0)*fr; vec3 e=envl(R,ro);
#ifdef MIRR
  if(vM.w>.5&&uScr.z>0.){ vec2 q=gl_FragCoord.xy*uScr.xy; q+=(N.xz-vec2(0))*vec2(.05,-.05); vec2 b=uScr.xy*(3.+ro*26.); vec3 rf=texture(uRefl,q).rgb*.28; rf+=texture(uRefl,q+vec2(b.x,b.y*.4)).rgb*.18; rf+=texture(uRefl,q+vec2(-b.x,b.y*.6)).rgb*.18; rf+=texture(uRefl,q+vec2(b.x*.4,-b.y)).rgb*.18; rf+=texture(uRefl,q+vec2(-b.x*.5,-b.y*.9)).rgb*.18; e=rf*1.15; F=max(F,vec3(.05+.3*gloss*gloss)); }
#endif
  c+=e*F*mix(ao,1.,.3); c+=vC.rgb*vC.a*9.; if(vX.y>0.) c=mix(c,vec3(.42,.66,1.25),vX.y*(.35+1.6*pow(1.-nv,2.))); o=vec4(c,1.); }`;
  program('solid', VSW, FSHEAD + solid); program('floor', VSW, FSHEAD + solid, '#define MIRR 1\n'); program('lite', VSW, FSHEAD + solid, '#define LITE 1\n#undef FINE\n');
  // echoes: light, not paint
  program('ghost', VSW, FSHEAD + `void main(){ vec3 N=normalize(vN),E=normalize(uCam.xyz-vP); float f=pow(1.-abs(dot(N,E)),1.7); float lum=dot(vC.rgb,vec3(.35,.5,.15)); float y=vX.w>0.?vP.y:1.; float feet=smoothstep(.02,.5,y); float scan=.86+.14*sin(vP.y*70.-uCam.w*7.); float n=vn(vP.xz*6.+vec2(vP.y*5.-uCam.w*1.3,vX.x*9.)); vec3 t=vX.x<.5?vec3(.14,.92,.80):vX.x<1.5?vec3(.55,.36,1.):vec3(.62,1.,.22); float a=(.20+.75*f+.28*lum)*feet*scan*(.75+.5*n)*vT.w; vec3 c=t*(.35+1.9*f+1.1*lum)+vec3(1.)*pow(f,3.)*.8; o=vec4(c*a*1.35,a*.62); }`, '#define GHOST 1\n');
  // flat marks, light on the floor, dust, steam, sparks. vX.x is the kind, vT.xy runs 0..1 over the card, vT.w is strength
  program('mark', VSW, FSHEAD + `void main(){ vec2 u=vT.xy,p=u*2.-1.; float k=vX.x,t=uCam.w,a=vT.w; vec3 c=vC.rgb; vec4 r=vec4(0.);
  if(k<.5){ vec2 q=abs(p); float d=length(max(q-vX.yz,0.)/max(1.-vX.yz,.05)); r=vec4(0,0,0,(1.-smoothstep(0.,1.,d))*a); }
  else if(k<1.5){ vec2 q=abs(p); float e=smoothstep(1.02,.7,max(q.x,q.y)); float s=.8+.2*sin(t*2.+vP.x*2.); r=vec4(c*e*a*s,0.); }
  else if(k<2.5){ float w=abs(p.y); float core=smoothstep(.55,.2,w),gl=exp(-w*w*5.); float pu=smoothstep(.62,1.,sin((u.x*vX.y-t*vX.z*1.4)*6.283)*.5+.5); r=vec4(c*(core*(.25+vX.z*(1.1+2.2*pu))+gl*vX.z*.35),core*.9)*a; }
  else if(k<3.5){ vec2 g=abs(fract(u*vec2(3.,4.))-.5); float bar=smoothstep(.47,.41,g.x)*smoothstep(.47,.41,g.y); float e=smoothstep(1.,.55,abs(p.x))*smoothstep(1.,.5,abs(p.y)); float rain=.75+.25*vn(vec2(u.x*26.,u.y*7.+t*1.2)); r=vec4(c*bar*e*rain*a,0.); }
  else if(k<4.5){ vec2 q=p; float s=max(abs(q.y)-(.55-q.x*.6)*step(-.3,q.x)*step(q.x,.9),-1.); float tri=(q.x>-.1&&q.x<.8&&abs(q.y)<(.8-q.x)*.72)?1.:0.; float st=(q.x>-.75&&q.x<=-.1&&abs(q.y)<.24)?1.:0.; float g=max(tri,st); r=vec4(c*g*(1.1+.5*sin(t*5.)),g*.85)*a; }
  else if(k<5.5){ float d=max(abs(p.x),abs(p.y)); float l=smoothstep(.98,.93,d)*smoothstep(.78,.86,d); float da=step(.35,fract((abs(p.x)>abs(p.y)?p.y:p.x)*2.5+t*.3)); r=vec4(c*l*da*a*1.6,l*da*a*.4); }
  else if(k<6.5){ float d=dot(p,p); float g=exp(-d*5.)-.0067; r=vec4(c*max(g,0.)*a,0.); }
  else if(k<7.5){ float d=length(p); float n=vn(p*2.3+vec2(vX.y*17.,vX.y*9.-t*.35)); float g=smoothstep(1.,.15,d+n*.55)*a; r=vec4(c*g,g*.7); }
  else if(k<8.5){ float g=max(0.,1.-abs(p.x)*9.)*max(0.,1.-abs(p.y))+max(0.,1.-abs(p.y)*9.)*max(0.,1.-abs(p.x))+exp(-dot(p,p)*18.); r=vec4(c*g*a,0.); }
  else if(k<9.5){ float y=u.y; float e=smoothstep(1.,.2,abs(p.x)/(.25+.75*(1.-y))); r=vec4(c*e*y*y*a*(.8+.2*vn(vec2(p.x*3.+t*.1,y*2.-t*.05))),0.); }
  else if(k<10.5){ float d=length(p); float l=smoothstep(.98,.9,d)*smoothstep(.7,.82,d); float w=smoothstep(.0,.02,vX.y-atan(p.x,-p.y)/6.283-.5); r=vec4(c*l*w*a*1.5,l*w*a*.5); }
  else { float d=length(p); float l=smoothstep(1.,.86,d)*smoothstep(.74,.86,d)+.35*exp(-d*d*4.); r=vec4(c*l*a,0.); }
  o=r; }`);
  bloomPrograms();
  program('final', FSV, `in vec2 vU; out vec4 o; uniform sampler2D uSrc; uniform sampler2D uBloom; uniform vec4 uA; uniform vec4 uB;
vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
void main(){ vec2 u=vU; float rw=uA.x; vec3 c;
  if(rw>.001){ float ln=floor(u.y*150.),tq=floor(uCam.w*30.); float j=(h21(vec2(ln,tq))-.5)*.016+(h21(vec2(floor(u.y*9.+uCam.w*4.),tq))-.5)*.05*step(.72,h21(vec2(floor(u.y*9.+uCam.w*4.),tq+7.))); float band=smoothstep(.09,0.,abs(fract(u.y+uCam.w*.9)-.5)); u.x+=(j+band*.05*sin(u.y*300.))*rw; float s=.0045*rw; c=vec3(texture(uSrc,u+vec2(s,0)).r,texture(uSrc,u).g,texture(uSrc,u-vec2(s,0)).b); c+=(h21(vec2(floor(u.x*330.),ln+tq))*band*.9+.03)*rw*.5; float l=dot(c,vec3(.3,.6,.1)); c=mix(c,vec3(.55,1.,.95)*l,.55*rw); c*=1.-.22*rw*step(.5,fract(u.y*280.)); } else c=texture(uSrc,u).rgb;
  c+=texture(uBloom,u).rgb*uA.y; vec2 q=vU-.5; q.x*=min(uA.w,1.6); c*=1.-uA.z*smoothstep(.25,.95,length(q)*1.25); c*=uB.w; c=aces(c); float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,1.08); c=mix(c,c*uB.rgb,1.-l*.6); c=pow(c,vec3(1./2.2)); c+=(h21(gl_FragCoord.xy+fract(uCam.w)*61.)-.5)*.018; o=vec4(c,1.); }`);
}

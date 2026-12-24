// Shaders. One output each, no shadow lookups in vertex shaders: Windows builds these through Direct3D.
const GLSL_COMMON = `
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
vec3 envl(vec3 r,float ro){ float k=mix(120.,4.,ro),g=mix(1.,.10,ro); vec3 c=mix(uGnd.rgb,uSky.rgb*1.3,smoothstep(.1,1.,r.y*.5+.5)); c+=uFillC.rgb*g*pow(max(dot(r,normalize(vec3(-.6,.62,.5))),0.),k)*5.; c+=uLampC.rgb*.02*g*pow(max(dot(r,normalize(vec3(.1,-.25,.95))),0.),k*.5)*uLamp.w; c+=vec3(1.,.8,.55)*.35*g*smoothstep(.86,.95,dot(r,normalize(vec3(0.,.25,-1.)))); return c; }
`;
const VSW = `layout(location=0) in vec3 aP; layout(location=1) in vec4 aN; layout(location=2) in vec4 aC; layout(location=3) in vec4 aM; layout(location=4) in vec2 aT; layout(location=5) in vec4 r0; layout(location=6) in vec4 r1; layout(location=7) in vec4 r2; layout(location=8) in vec4 aTint; layout(location=9) in vec4 aX;
out vec3 vP; out vec3 vN; out vec4 vC; out vec4 vT; flat out vec4 vM; flat out vec4 vX; out vec3 vL;
void main(){ vec4 p=vec4(aP,1.); vec3 w=vec3(dot(r0,p),dot(r1,p),dot(r2,p)); vN=vec3(dot(r0.xyz,aN.xyz),dot(r1.xyz,aN.xyz),dot(r2.xyz,aN.xyz)); vL=aP; vP=w; vC=vec4(aC.rgb*aC.rgb*aTint.rgb,aC.a); vT=vec4(aT,aN.w,aTint.a); vM=aM; vX=aX; gl_Position=uVP*vec4(w,1.); }`;
const FSHEAD = 'in vec3 vP; in vec3 vN; in vec4 vC; in vec4 vT; flat in vec4 vM; flat in vec4 vX; in vec3 vL; out vec4 o;\n';
function startPrograms() {
  const LV = 'layout(location=0) in vec3 aP; layout(location=5) in vec4 r0; layout(location=6) in vec4 r1; layout(location=7) in vec4 r2; layout(location=8) in vec4 aTint; out vec4 vG; void main(){ vec4 p=vec4(aP,1.); vG=aTint; gl_Position=uLVP*vec4(dot(r0,p),dot(r1,p),dot(r2,p),1.); }';
  program('depth', LV, 'in vec4 vG; void main(){}'); program('cast', LV, 'in vec4 vG; out vec4 o; void main(){ o=vec4(vG.rgb,1.); }');
  program('blur', FSV, `in vec2 vU; out vec4 o; uniform sampler2D uSrc; uniform vec4 uP; void main(){ vec3 c=texture(uSrc,vU).rgb*.2270; vec2 d=uP.xy; c+=(texture(uSrc,vU+d*1.3846).rgb+texture(uSrc,vU-d*1.3846).rgb)*.3162; c+=(texture(uSrc,vU+d*3.2308).rgb+texture(uSrc,vU-d*3.2308).rgb)*.0703; o=vec4(c,1.); }`);
  program('join', FSV, `in vec2 vU; out vec4 o; uniform sampler2D uSrc; uniform sampler2D uC1; uniform sampler2D uC2; void main(){ o=vec4(texture(uSrc,vU).rgb*texture(uC1,vU).rgb*texture(uC2,vU).rgb,1.); }`);
  const lit = `uniform sampler2DArray uTex; uniform sampler2DShadow uSh; uniform sampler2D uCast; uniform sampler2D uOver;
float shade(vec3 p,vec3 n){ vec4 s=uLVP*vec4(p+n*.05,1.); if(s.w<.2) return 1.; vec3 q=s.xyz/s.w*.5+.5; if(q.x<0.||q.y<0.||q.x>1.||q.y>1.||q.z>1.) return 1.; q.z-=.0009; float r=uMisc.y,a=0.;
#ifdef SOFTSH
  float t=h21(gl_FragCoord.xy)*6.283,c=cos(t),e=sin(t); mat2 m=mat2(c,e,-e,c)*r*2.6;
  a+=texture(uSh,vec3(q.xy+m*vec2(-.94,-.39),q.z))+texture(uSh,vec3(q.xy+m*vec2(.94,-.76),q.z))+texture(uSh,vec3(q.xy+m*vec2(-.09,-.92),q.z))+texture(uSh,vec3(q.xy+m*vec2(.34,.29),q.z))+texture(uSh,vec3(q.xy+m*vec2(-.91,.45),q.z))+texture(uSh,vec3(q.xy+m*vec2(-.26,.53),q.z))+texture(uSh,vec3(q.xy+m*vec2(.79,.19),q.z))+texture(uSh,vec3(q.xy+m*vec2(.19,.95),q.z)); return a*.125;
#else
  a+=texture(uSh,vec3(q.xy+vec2(-r,-r),q.z))+texture(uSh,vec3(q.xy+vec2(r,-r),q.z))+texture(uSh,vec3(q.xy+vec2(-r,r),q.z))+texture(uSh,vec3(q.xy+vec2(r,r),q.z)); return a*.25;
#endif
}
vec4 surf(inout vec3 N,out vec4 tx){ tx=texture(uTex,vec3(vT.xy,vM.x));
#ifdef FINE
  if(vM.x>.5){ vec3 px=dFdx(vP),py=dFdy(vP); vec2 ux=dFdx(vT.xy),uy=dFdy(vT.xy); vec3 a=cross(py,N),b=cross(N,px); vec3 T=a*ux.x+b*uy.x,B=a*ux.y+b*uy.y; float iv=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-12)); float d=max(length(ux)+length(uy),1./512.); float hx=textureGrad(uTex,vec3(vT.xy+vec2(d,0),vM.x),ux,uy).a-tx.a,hy=textureGrad(uTex,vec3(vT.xy+vec2(0,d),vM.x),ux,uy).a-tx.a; N=normalize(N-(T*hx+B*hy)*iv*uMisc.z*min(1.,.012/d)); }
#endif
  return tx; }`;
  program('solid', VSW, FSHEAD + lit + `
void main(){ if(vX.w>0.&&h21(floor(gl_FragCoord.xy))<vX.w) discard; vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N; vec3 E=normalize(uCam.xyz-vP); vec4 tx; surf(N,tx); float gloss=clamp(vM.y/255.*(.4+1.2*tx.a),0.,.98),metal=vM.z/255.*.62; vec3 alb=vC.rgb*tx.rgb; float ao=vT.z,ro=1.-gloss,sp=exp2(1.5+9.5*gloss),sn=(sp+8.)*.0398,nv=max(dot(N,E),0.); vec3 F0=mix(vec3(.045),alb,metal),dif=alb*(1.-metal);
  vec3 c=dif*mix(uGnd.rgb,uSky.rgb,N.y*.5+.5)*ao; vec3 d=uLamp.xyz-vP; float d2=dot(d,d); d*=inversesqrt(d2); float nl=dot(N,d); float wr=clamp((nl+.12)/1.12,0.,1.); vec3 k=uLampC.rgb*uLamp.w/(d2*.5+22.); float s=wr>0.?shade(vP,N):0.; vec3 H=normalize(d+E); c+=k*s*(dif*wr*ao+F0*pow(max(dot(N,H),0.),sp)*sn*max(nl,0.));
  vec3 f=uFill.xyz; float fl=max(dot(N,f),0.); H=normalize(f+E); c+=uFillC.rgb*(dif*fl*ao+F0*pow(max(dot(N,H),0.),sp)*sn*fl);
  float fr=pow(1.-nv,5.); vec3 F=F0+(max(vec3(gloss),F0)-F0)*fr; c+=envl(reflect(-E,N),ro)*F*mix(ao,1.,.4); c+=vC.rgb*vC.a*9.*vT.w; if(vX.x>0.) c+=vec3(1.,.72,.3)*vX.x*(.10+1.1*pow(1.-nv,2.)); if(vX.y>0.) c=mix(c,c*vec3(.35,.45,.8),vX.y); if(vX.z>0.){ vec3 q=normalize(vec3(-.42,.62,.66)); vec3 h=normalize(q+E); c+=vec3(1.,.84,.6)*vX.z*(dif*(max(dot(N,q),0.)*.95+.16)*ao+F0*pow(max(dot(N,h),0.),sp)*sn*max(dot(N,q),0.)*.55); } o=vec4(c,1.); }`);
  // the paper: fibres, lamp light, what the pieces take out of it, the pencil line, and the painted world that wakes up behind a finished shadow
  program('paper', VSW, FSHEAD + lit + `
void main(){ vec3 N=normalize(vN); vec4 tx; surf(N,tx); vec2 u=vec2((vP.x+8.6)/17.2,(vP.y+2.4)/12.6); vec3 d=uLamp.xyz-vP; float d2=dot(d,d); vec3 L=normalize(d); float fall=uLampC.w/(d2+18.)*pow(max(L.z,0.),1.2); vec3 light=uLampC.rgb*uLamp.w*fall; vec3 sh=vec3(1.); if(u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.) sh=texture(uCast,u).rgb; float edge=1.;
  vec3 paper=vec3(.93,.86,.72)*(.80+.28*tx.r)*(.985+.03*vn(vP.xy*3.)); vec4 ov=texture(uOver,vec2(u.x,1.-u.y)); vec3 world=ov.rgb; float line=ov.a; paper=mix(paper,paper*mix(vec3(1.),world*1.18,.94),uShow.x*edge); vec3 c=paper*(light*mix(vec3(1.),sh,edge)+uSky.rgb*.22+uShow.y*vec3(.42,.47,.62)*mix(vec3(1.),sh,edge)); c*=1.-.72*line*uShow.z*edge*(1.-uShow.x);
  if(uShow.w>0.){ vec2 q=vP.xy-vec2(3.0,6.4); float r=length(q),cr=.84+.16*vn(vP.xy*1.7)+.10*vn(vP.xy*4.3),m=(1.-sh.r)*smoothstep(4.,3.6,r)*step(.8,vP.x); vec3 lit=paper*(vec3(.16,.22,.52)*.75+vec3(.70,.80,1.)*1.9*exp(-r*.40))*mix(vec3(1.),sh,1.-.0*m); c=mix(c,lit,uShow.w); c=mix(c,vec3(1.35,1.28,1.05)*cr*1.5,m*uShow.w); }
  o=vec4(c,1.); }`);
  program('glass', VSW, FSHEAD + lit + `
void main(){ vec3 N=normalize(vN); vec3 E=normalize(uCam.xyz-vP); if(!gl_FrontFacing) N=-N; float nv=max(dot(N,E),0.),fr=.05+.95*pow(1.-nv,4.); vec3 t=vC.rgb; vec3 d=uLamp.xyz-vP; float d2=dot(d,d); d*=inversesqrt(d2); vec3 k=uLampC.rgb*uLamp.w/(d2*.5+22.); vec3 H=normalize(d+E); float g=pow(max(dot(N,H),0.),420.)*1.5; float back=pow(max(dot(-E,d),0.),3.); vec3 c=t*(k*(.14+.55*max(-dot(N,d),0.)+.42*max(dot(N,d),0.)+.5*back)+uSky.rgb*.6)+k*g*.5+envl(reflect(-E,N),.04)*fr; float a=mix(vT.w,1.,fr*.6)*(1.-vX.w); g*=1.-vX.w; if(vX.x>0.) c+=vec3(1.,.8,.4)*vX.x*fr*1.5; if(vX.z>0.) c+=t*vX.z*(.62+.7*max(dot(N,normalize(vec3(-.42,.62,.66))),0.))+vX.z*vec3(1.,.9,.7)*pow(max(dot(N,normalize(normalize(vec3(-.42,.62,.66))+E)),0.),160.)*3.; o=vec4(c*a+k*g*.3,a); }`);
  // cards: dust, glow, flame, rings, sparks. vX.x is the kind, vT.w the strength
  program('mark', VSW, FSHEAD + `void main(){ vec2 u=vT.xy,p=u*2.-1.; float k=vX.x,t=uCam.w,a=vT.w; vec3 c=vC.rgb; vec4 r=vec4(0.);
  if(k<.5){ float d=length(p); r=vec4(0,0,0,smoothstep(1.,.1,d)*a); }
  else if(k<1.5){ float d=dot(p,p); r=vec4(c*max(exp(-d*4.5)-.0111,0.)*a,0.); }
  else if(k<2.5){ vec2 q=p; q.x+=(vn(vec2(q.y*2.2-t*3.1,vX.y))-.5)*.42*smoothstep(-.6,1.,q.y); float w=.46*sqrt(max(0.,1.-pow(abs(q.y+.32)/ (q.y<-.32?.62:1.28),1.6))); float e=smoothstep(w,w*.35,abs(q.x))*step(-.94,q.y); vec3 f=mix(vec3(1.,.42,.08),vec3(1.,.86,.5),smoothstep(w,.0,abs(q.x)*1.2)); f=mix(vec3(.12,.25,.9),f,smoothstep(-.95,-.45,q.y)); r=vec4(f*e*a*(2.2+1.5*smoothstep(.6,-.4,q.y)),e*.4*a); }
  else if(k<3.5){ float d=length(p); float l=smoothstep(1.,.88,d)*smoothstep(.72,.86,d); r=vec4(c*l*a*(1.3+.4*sin(t*4.)),l*a*.4); }
  else if(k<4.5){ float g=max(0.,1.-abs(p.x)*9.)*max(0.,1.-abs(p.y))+max(0.,1.-abs(p.y)*9.)*max(0.,1.-abs(p.x))+exp(-dot(p,p)*18.); r=vec4(c*g*a,0.); }
  else { float y=u.y; float e=smoothstep(1.,.15,abs(p.x)/(.12+.88*y)); r=vec4(c*e*(1.-y)*a*(.75+.35*vn(vec2(p.x*4.+t*.12,y*5.-t*.2))),0.); }
  o=r; }`);
  bloomPrograms();
  program('final', FSV, `in vec2 vU; out vec4 o; uniform sampler2D uSrc; uniform sampler2D uBloom; uniform vec4 uA; vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
void main(){ vec3 c=texture(uSrc,vU).rgb+texture(uBloom,vU).rgb*uA.y; vec2 q=vU-.5; q.x*=min(uA.w,1.7); c*=1.-uA.z*smoothstep(.3,1.05,length(q)*1.2); c=aces(c*uA.x); float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,1.06); c=pow(c,vec3(1./2.2)); c+=(h21(gl_FragCoord.xy+fract(uCam.w)*61.)-.5)*.016; o=vec4(c,1.); }`);
}

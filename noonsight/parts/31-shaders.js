/* === Shaders. Kept small on purpose: Windows browsers build them with Direct3D's compiler (see AGENTS.md). === */
const SH=(()=>{
const FULL=`out vec2 uv;void main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));uv=p;gl_Position=vec4(p*2.-1.,0.,1.);}`;
/* sky map: x azimuth, y a square-root elevation scale so the horizon gets the most texels */
const MAP=`const float PI=3.14159265;
vec2 dir2map(vec3 d){float e=asin(clamp(d.y,-1.,1.))/(PI*.5);return vec2(atan(d.x,-d.z)/(2.*PI)+.5,.5+.5*sign(e)*sqrt(abs(e)));}
vec3 map2dir(vec2 u){float a=(u.x-.5)*2.*PI,s=u.y*2.-1.,e=s*abs(s)*PI*.5;return vec3(sin(a)*cos(e),sin(e),-cos(a)*cos(e));}
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
`;
const RAY=`uniform vec4 uCam;uniform vec2 uOff;uniform mat3 uBasis;vec3 rayDir(vec2 uv){vec2 p=(uv*2.-1.-uOff)*uCam.xy;return normalize(uBasis*vec3(p,-1.));}
`;
/* single scattering with ozone, plus a cheap second bounce; sun and moon light the same air */
const atmos=`in vec2 uv;out vec4 o;uniform vec3 uSun,uMoon,uMS,uTw;uniform float uMoonL,uHaze;${MAP}
const float RP=6360e3,RA=6440e3;const vec3 BR=vec3(5.8e-6,13.5e-6,33.1e-6),BO=vec3(.65e-6,1.881e-6,.085e-6);
float sph(vec3 p,vec3 d,float r){float b=dot(p,d),c=dot(p,p)-r*r,q=b*b-c;return q<0.?-1.:-b+sqrt(q);}
vec3 dens(float h){return vec3(exp(-h/8000.),exp(-h/1300.),max(0.,1.-abs(h-25000.)/15000.));}
vec3 toLight(vec3 p,vec3 l){float b=dot(p,l),q=b*b-dot(p,p)+RP*RP;float t=sph(p,l,RA)/6.;vec3 s=vec3(0);for(int i=0;i<6;i++){s+=dens(length(p+l*t*(float(i)+.5))-RP);}s*=t;float bm=6e-6*uHaze;vec3 T=exp(-(BR*s.x+bm*1.1*s.y+BO*s.z*1.4));
 float closest=sqrt(max(0.,dot(p,p)-b*b))-RP;return b<0.?T*smoothstep(-9000.,3000.,closest):T;}
vec3 scat(vec3 d,vec3 l,vec3 ms){vec3 p=vec3(0.,RP+60.,0.);d.y=max(d.y,.0008);d=normalize(d);float T=sph(p,d,RA),mu=dot(d,l),bm=6e-6*uHaze;vec3 acc=vec3(0),od=vec3(0);float pr=.0597*(1.+mu*mu),g=.79,pm=.0796*(1.-g*g)/pow(1.+g*g-2.*g*mu,1.5);float t0=0.;
 for(int i=0;i<18;i++){float a=(float(i)+1.)/18.,t1=T*a*a,dt=t1-t0;vec3 q=p+d*(t0+dt*.5);vec3 n=dens(length(q)-RP);od+=n*dt;vec3 tr=exp(-(BR*od.x+bm*1.1*od.y+BO*od.z*1.4))*toLight(q,l);acc+=tr*dt*(BR*n.x*(pr+.028)+bm*n.y*(pm+.02));t0=t1;}acc+=ms*(1.-exp(-(BR*od.x+bm*od.y)));return acc;}
void main(){vec3 d=map2dir(uv);vec3 c=scat(d,uSun,uMS/22.)*22.;if(uMoonL>.001)c+=scat(d,uMoon,vec3(.01))*uMoonL*vec3(.10,.125,.17);c+=vec3(.0006,.0010,.0023)*(1.+1.7*exp(-max(d.y,0.)*5.));c+=uTw*(1.+1.6*exp(-max(d.y,0.)*4.)*(1.+.6*dot(d,uSun)));o=vec4(c,1.);}`;
/* billowing cloud slab, marched through a tiling noise volume */
const CLOUD=`uniform sampler3D uVol;uniform vec4 uCl;uniform vec3 uL;uniform vec3 uLC;
float cov(vec2 p){float a=textureLod(uVol,vec3((p+uCl.xy)/52000.,.37),0.).r,b=textureLod(uVol,vec3((p+uCl.xy*1.1)/19000.,.71),0.).r;return a*.62+b*.38;}
float cden(vec3 p,float h,float fine){float c=uCl.z,k=cov(p.xz);float want=clamp((k-(.63-.2*c-.09*smoothstep(.8,1.,c)))*15.,0.,1.);if(want<=0.)return 0.;vec3 q=(p+vec3(uCl.x,0.,uCl.y))/6200.;float b=textureLod(uVol,q,0.).r;float shape=smoothstep(0.,.12,h)*(1.-smoothstep(.35+.6*c,1.,h));float d=b*shape-mix(.60,.20,c*c)-(1.-want)*.45;if(d<=0.)return 0.;
 float e=textureLod(uVol,q*4.3+.31,0.).g;d-=(1.-e)*.24*fine*(1.-d);return clamp(d*3.2,0.,1.);}
`;
const cloud=`in vec2 uv;out vec4 o;uniform sampler2D uSky;uniform float uSteps,uMode,uT,uAmbK;uniform vec3 uAmb;${MAP}${RAY}${CLOUD}
const float RE=6371e3;float shell(float y,float h){return -RE*y+sqrt(RE*RE*y*y+2.*RE*h+h*h);}
void main(){vec3 d=uMode>.5?map2dir(uv):rayDir(uv);if(d.y<-.004||uCl.z<.015){o=vec4(0,0,0,1);return;}d.y=max(d.y,.0025);d=normalize(d);
 const float H0=1100.,H1=2900.;float t0=shell(d.y,H0),t1=min(shell(d.y,H1),t0+16000.);float n=uSteps,dt=(t1-t0)/n;float j=uMode>.5?.5:fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+uT*.0);float T=1.;vec3 L=vec3(0);float mu=dot(d,uL),wt=0.,ws=0.;
 float ph=mix(.0796*(1.-.49)/pow(1.49-1.4*mu,1.5),.0796*(1.-.04)/pow(1.04+.4*mu,1.5),.42)*12.5;
 for(int i=0;i<44;i++){if(float(i)>=n||T<.02)break;float t=t0+dt*(float(i)+j);vec3 p=d*t;float alt=p.y+t*t/(2.*RE)*(1.-d.y*d.y);float h=(alt-H0)/(H1-H0);float x=cden(p,h,1.);if(x>0.){float s=0.;for(int k=1;k<5;k++){float q=float(k*k)*70.;vec3 e=p+uL*q;s+=cden(e,h+uL.y*q/(H1-H0),0.)*float(2*k-1)*70.;}
   float od=x*dt*.011;float a=1.-exp(-od);float bs=s*.010;float lit=exp(-bs)*.72+.28*exp(-bs*.22);lit*=mix(1.,1.-exp(-x*7.),.45);vec3 c=uLC*lit*ph+uAmb*(.55+.6*h)*mix(1.,.62,uCl.w);L+=T*a*c;T*=1.-a;wt+=a*T*t;ws+=a*T;}}
 float dist=ws>0.?wt/ws:t0;float air=exp(-max(0.,dist-6000.)/42000.);vec3 sk=textureLod(uSky,dir2map(vec3(d.x,max(d.y,.01),d.z)),0.).rgb;float A=1.-T;L=mix(sk*A,L,air);
 float ci=smoothstep(.52,.86,textureLod(uVol,vec3((d.xz/(d.y+.12)*.09+uCl.xy/160000.)*vec2(1.,2.6),.13),0.).r)*(1.-uCl.z)*.34*smoothstep(.03,.2,d.y);float A2=A+ci*T;L+=T*ci*(uLC*.16+uAmb*.6);o=vec4(L,1.-A2);}`;
/* the finished sky, one texel lookup plus sun, moon and Milky Way */
const sky=`in vec2 uv;out vec4 o;uniform sampler2D uSky,uN;uniform vec3 uSun,uMoon,uSunC,uFogC;uniform float uFog,uMoonL,uDisc,uNightK,uLit;uniform mat3 uEq;${MAP}${RAY}
float n2(vec2 p){return textureLod(uN,p,0.).r;}
void main(){vec3 d=rayDir(uv);vec3 c=texture(uSky,dir2map(vec3(d.x,max(d.y,.0),d.z))).rgb;float up=smoothstep(-.002,.004,d.y);
 float s=acos(clamp(dot(d,uSun),-1.,1.));float R=.00465*uDisc;float ds=1.-smoothstep(R*.93,R*1.05,s);float mu=sqrt(max(0.,1.-s*s/(R*R)));c+=uSunC*ds*up*60.*(.45+.55*mu);c+=uSunC*up*(.9*exp(-s*38.)+.16*exp(-s*9.));
 vec3 q=uEq*d;if(uNightK>.01){vec3 gp=vec3(-.8676,-.1981,.4560),gc=vec3(-.0548,-.8734,-.4839);float b=dot(q,gp),l=dot(q,gc);vec2 k=vec2(atan(dot(q,cross(gp,gc)),l)*.8,b*1.3);float nz=n2(k*.9)*.6+n2(k*2.7+.3)*.4;float w=exp(-b*b*(22.-12.*max(l,0.)));float dust=smoothstep(.35,.62,n2(k*1.7+.6))*exp(-b*b*160.);c+=vec3(.0068,.0074,.0095)*uNightK*w*(.3+1.25*nz*nz*2.)*(1.-.75*dust)*(.55+.9*max(l,0.))*up;}
 float m=acos(clamp(dot(d,uMoon),-1.,1.)),MR=.0047*uDisc;if(m<MR*1.2){vec3 e1=normalize(cross(uMoon,vec3(.01,1.,.02))),e2=cross(e1,uMoon);vec2 p=vec2(dot(d,e1),dot(d,e2))/MR;float r2=dot(p,p);vec3 n=normalize(p.x*e1+p.y*e2-uMoon*sqrt(max(0.,1.-r2)));float lit=smoothstep(-.03,.12,dot(n,uSun));float ma=.62+.55*n2(p*.09+.2);float a=1.-smoothstep(.95,1.03,sqrt(r2));c=mix(c,c*.9+vec3(1.,.96,.88)*(lit*ma*(.42+.4*uNightK)+.004),a*up);}
 c+=vec3(.75,.85,1.)*uMoonL*.02*exp(-m*16.)*uNightK*up;
 float f=uFog*(1.-smoothstep(.0,.55,d.y)*.55);c=mix(c,uFogC,clamp(f,0.,1.));o=vec4(max(c,0.),1.);}`;
const comp=`in vec2 uv;out vec4 o;uniform sampler2D uTex;uniform float uFog;uniform vec2 uPx;void main(){vec4 c=texture(uTex,uv)*.4+(texture(uTex,uv+uPx*vec2(.75,.25))+texture(uTex,uv+uPx*vec2(-.25,.75))+texture(uTex,uv-uPx*vec2(.75,.25))+texture(uTex,uv-uPx*vec2(-.25,.75)))*.15;float k=1.-uFog;o=vec4(c.rgb*k,mix(1.,c.a,k));}`;
const starV=`layout(location=0)in vec4 a;uniform mat3 uSt;uniform mat4 uVP;uniform vec3 uK;uniform float uT,uRefr;out vec3 c;out float big;
void main(){vec3 e=vec3(cos(a.y)*cos(a.x),cos(a.y)*sin(a.x),sin(a.y));vec3 d=uSt*e;float h=degrees(asin(clamp(d.y,-1.,1.)));if(uRefr>.5&&h>-1.){float r=radians(1.02/tan(radians(h+10.3/(h+5.11)))/60.);float h2=radians(h)+r;d=vec3(normalize(d.xz)*cos(h2),sin(h2)).xzy;}
 gl_Position=uVP*vec4(d*1000.,1.);float f=pow(2.512,1.3-a.z);float air=exp(-.18/max(d.y+.02,.03));float tw=1.+.22*sin(uT*(5.+a.x*3.)+a.x*90.)*(1.-smoothstep(.2,.9,d.y));f*=air*tw*uK.x;float sz=uK.y*clamp(1.7+sqrt(f)*1.35,1.6,uK.z);gl_PointSize=sz;big=sz;float bv=a.w;c=mix(vec3(.62,.76,1.),mix(vec3(1.,.97,.92),vec3(1.,.66,.36),smoothstep(.45,1.7,bv)),smoothstep(-.3,.45,bv))*f/(sz*sz)*(uK.y*uK.y)*14.;if(d.y<-.005)gl_Position=vec4(2.,2.,2.,1.);}`;
const starF=`in vec3 c;in float big;out vec4 o;void main(){vec2 p=gl_PointCoord*2.-1.;float r=dot(p,p);float k=exp(-r*2.6)*1.25*max(0.,1.-r*r);if(big>9.){float s=max(0.,1.-r);k+=s*s*.18*(exp(-abs(p.x)*26.)+exp(-abs(p.y)*26.));}o=vec4(c*k,0.);}`;
/* ---- the sea ---- */
const NW=12;
const WAVES=`uniform vec4 uW[${NW}];uniform vec2 uWp[${NW}];
`; // uW: dir x, dir z, k, amplitude; uWp: phase, steepness
const seaV=`layout(location=0)in vec2 a;uniform mat4 uVP;uniform vec3 uEye;uniform vec4 uMesh;uniform float uRe;${WAVES}out vec3 wp;out vec2 flat0;out float hgt;out float dist;
void main(){float u=a.x,s=sign(u),q=abs(u);float th=uMesh.x+3.14159265*s*(uMesh.y*q+(1.-uMesh.y)*q*q*q);float r=uMesh.z*pow(uMesh.w/uMesh.z,a.y);if(a.y<.0005)r=0.;vec2 p=uEye.xz+r*vec2(sin(th),-cos(th));float gap=max(r*6.2832*uMesh.y/300.,.12);vec3 d=vec3(0);
 for(int i=0;i<${NW};i++){vec4 w=uW[i];float f=1.-smoothstep(.18,.42,gap*w.z/6.2832);if(f<=0.)continue;float ph=dot(w.xy,p)*w.z+uWp[i].x,A=w.w*f;d.y+=A*sin(ph);d.xz+=w.xy*A*uWp[i].y*cos(ph);}
 hgt=d.y;flat0=p;wp=vec3(p.x+d.x,d.y,p.y+d.z);dist=r;vec3 q3=wp-uEye;q3.y-=r*r/(2.*uRe);wp=q3;gl_Position=uVP*vec4(q3,1.);}`;
const seaF=`in vec3 wp;in vec2 flat0;in float hgt;in float dist;out vec4 o;uniform sampler2D uSky,uSl,uN,uRef;uniform vec3 uEye,uSun,uMoon,uSunC,uMoonC,uDeep,uFogC;uniform vec4 uSc[3];uniform vec2 uSt[3];uniform float uChop,uFoam,uFog,uVis,uRe,uT,uHasRef,uShade;uniform vec2 uTrav;uniform float uStd;uniform vec4 uShip;uniform vec4 uShip2;uniform vec2 uRes;uniform vec4 uCam;${WAVES}${MAP}
float ggx(vec3 n,vec3 h,float a2){float c=max(dot(n,h),0.);float d=c*c*(a2-1.)+1.;return a2/(3.14159*d*d);}
void main(){vec3 V=-normalize(wp);float foot=dist*uCam.z/max(V.y,.004)*.5;vec2 sl=vec2(0);float var=.0008;float steep=0.;
 for(int i=0;i<${NW};i++){vec4 w=uW[i];float ka=w.z*w.w;float f=1.-smoothstep(.12,.5,min(foot,dist*.03)*w.z/6.2832);float ph=dot(w.xy,flat0)*w.z+uWp[i].x;sl+=w.xy*ka*cos(ph)*f;steep+=ka*uWp[i].y*sin(ph)*f;var+=.5*ka*ka*(1.-f*f);}
 for(int i=0;i<3;i++){vec4 m=uSc[i];vec2 q=vec2(dot(flat0,m.xy),dot(flat0,vec2(-m.y,m.x)))*m.z+uSt[i];vec4 t=texture(uSl,q);vec2 g=t.xy*m.w*uChop;sl+=vec2(g.x*m.x-g.y*m.y,g.x*m.y+g.y*m.x);var+=max(0.,t.z-dot(t.xy,t.xy))*m.w*m.w*uChop*uChop;}
 float tilt=smoothstep(.0,.05,V.y);vec3 N=normalize(vec3(-sl.x,1.,-sl.y)*vec3(mix(.55,1.,tilt),1.,mix(.55,1.,tilt)));float nv=dot(N,V);if(nv<.02)N=normalize(N+V*(.02-nv+.02));nv=max(dot(N,V),.02);
 float sg=sqrt(var);float F=.02+.98*pow(1.-nv,5.*exp(-2.69*sg))/(1.+22.7*pow(sg,1.5));vec3 R=reflect(-V,N);R.y=abs(R.y)+sg*.35;R=normalize(R);
 vec3 sky=textureLod(uSky,dir2map(R),clamp(log2(1.+sg*22.),0.,5.)).rgb;
 if(uHasRef>.5){vec2 su=gl_FragCoord.xy/uRes+sl*vec2(.05,.09)/(1.+dist*.02);vec4 rf=textureLod(uRef,clamp(su,.002,.998),0.);sky=mix(sky,rf.rgb,rf.a);}
 float sun=max(uSun.y,0.);vec3 amb=textureLod(uSky,vec2(.5,.9),5.).rgb;vec3 body=uDeep*(amb*2.2+uSunC*sun*.55);float crest=clamp(hgt*.28+.45,0.,1.6);float back=pow(max(dot(-V,normalize(vec3(uSun.x,.12,uSun.z))),0.),3.);body+=vec3(.012,.085,.075)*uSunC*uShade*crest*crest*(.10+.75*back)*(1.-nv*.5)*smoothstep(-.02,.12,uSun.y);body+=vec3(.006,.03,.03)*amb*crest;
 vec3 c=mix(body,sky,F);float a2=clamp(var*2.2,.0012,.35);vec3 Hs=normalize(uSun+V);float fs=.02+.98*pow(1.-max(dot(Hs,V),0.),5.);c+=uSunC*uShade*ggx(N,Hs,a2)*fs*min(1.,.25/max(nv,.08))*smoothstep(-.012,.01,uSun.y)*1.05;if(uMoonC.b>.0001){vec3 Hm=normalize(uMoon+V);c+=uMoonC*ggx(N,Hm,a2)*(.02+.98*pow(1.-max(dot(Hm,V),0.),5.))*min(1.,.25/max(nv,.08));}
 /* foam: breaking crests, the bow wave and the wake */
 vec4 n1=texture(uN,(flat0+uTrav)*.045+uT*.004),n2=texture(uN,(flat0+uTrav)*.18-uT*.007);float lace=max(n1.b*.75,n2.b*.8)*(.35+.9*n1.r);float zs=steep/uStd+(n1.r-.5)*1.5;float th=mix(3.1,.95,uFoam);float br=smoothstep(th,th+1.5,zs);float fm=br*min(1.,uFoam*2.2)*1.15;fm+=smoothstep(th-1.2,th+1.2,zs)*uFoam*.34;
 vec2 s=vec2(dot(flat0,uShip.xy),dot(flat0,vec2(-uShip.y,uShip.x)));float sp=uShip.z;if(sp>.01){float z=s.y,ax=abs(s.x);float hw=5.3*sqrt(max(0.,1.-pow(clamp((-z-2.)/20.5,0.,1.),2.2)))*(1.-.32*smoothstep(6.,20.,z));float side=(1.-smoothstep(.0,2.6+.05*(z+20.),ax-hw))*step(-21.5,z)*step(z,24.);fm+=side*sp*(1.1-.5*smoothstep(-20.,10.,z))*(.55+.7*n2.r);
  float back2=z-17.;if(back2>0.&&back2<420.){float w=4.4+back2*.055;fm+=(1.-smoothstep(w*.35,w,ax))*exp(-back2/95.)*sp*1.05*(.5+.7*n1.r);}
  float zz=z+19.;if(zz>0.&&zz<200.){float arm=abs(ax-1.2-zz*.34);fm+=(1.-smoothstep(.2,1.3+zz*.035,arm))*exp(-zz/52.)*sp*.95;}}
 fm*=1.-smoothstep(400.,3500.,dist);float foamA=clamp(smoothstep(1.02-clamp(fm,0.,1.),1.12-clamp(fm,0.,1.)*.55,lace+.12)*min(1.,fm*1.6),0.,.94);vec3 fc=(uSunC*uShade*(.25+.75*max(dot(N,uSun),0.))*.30+amb*1.05)*.86;c=mix(c,fc,foamA);
 vec3 hz=textureLod(uSky,vec2(atan(wp.x,-wp.z)/(2.*PI)+.5,.545),1.).rgb;float air=1.-exp(-dist/uVis);c=mix(c,hz,air*.8);c=mix(c,uFogC,clamp(uFog*(1.-exp(-dist/(26000.*pow(1.-min(uFog,.995),2.)+140.))),0.,1.));o=vec4(max(c,0.),1.);}`;
/* ---- land on the horizon: four distance bands, one column per bearing ---- */
const land=`in vec2 uv;out vec4 o;uniform sampler2D uLand,uN,uSky;uniform vec3 uSun,uSunC,uAmb,uFogC;uniform vec4 uLK;uniform float uFog,uRe,uEyeY,uSeed,uNightK;${MAP}${RAY}
void main(){vec3 d=rayDir(uv);if(d.y>.35||d.y<-.05)discard;float az=atan(d.x,-d.z)/(2.*PI)+.5,el=atan(d.y,length(d.xz));float cx=az*2048.-.5,ci=floor(cx),cf=cx-ci;vec4 ta=textureLod(uLand,vec2((ci+.5)/2048.,.25),0.),tb=textureLod(uLand,vec2((ci+1.5)/2048.,.25),0.),dst=max(textureLod(uLand,vec2((ci+.5)/2048.,.75),0.),textureLod(uLand,vec2((ci+1.5)/2048.,.75),0.));vec4 lo=vec4(-.0016);ta=mix(ta,lo,lessThan(ta,vec4(-.5)));tb=mix(tb,lo,lessThan(tb,vec4(-.5)));vec4 top=mix(ta,tb,cf);vec3 hz=textureLod(uSky,vec2(az,.545),0.).rgb;vec4 c=vec4(0);float px=uLK.x;
 for(int i=0;i<4;i++){float D=i==0?dst.w:i==1?dst.z:i==2?dst.y:dst.x,A=i==0?top.w:i==1?top.z:i==2?top.y:top.x;if(D<=0.||A<-.0012)continue;float dh=sqrt(2.*uRe*uEyeY);float base=D<dh?-uEyeY/D-D/(2.*uRe):-sqrt(2.*uEyeY/uRe);float rough=(textureLod(uN,vec2(az*61.+uSeed,.2+float(i)*.2),0.).r-.5)*.10+(textureLod(uN,vec2(az*330.,.6+float(i)*.1),0.).r-.5)*.05;float t=A+(A-base)*rough;float a=smoothstep(t+px,t-px,el)*smoothstep(base-px,base+px,el);if(a<=0.)continue;
  float hf=clamp((el-base)/max(t-base,1e-5),0.,1.);float Db=i==0?72000.:i==1?36000.:i==2?17000.:7000.;vec2 q=vec2(az*2.*PI,el)*Db*.00030;float n=textureLod(uN,q*vec2(1.,2.1),0.).r;q.x+=(q.y*1.6)*(n-.5)*2.;float n2=textureLod(uN,q*vec2(3.1,4.4)+n*.3,0.).r;float hm=el*D+D*D/(2.*uRe)+uEyeY;vec3 g=mix(vec3(.085,.115,.05),vec3(.16,.135,.085),smoothstep(.35,.7,n+hm*.00018));g=mix(g,vec3(.23,.20,.17),smoothstep(.62,.9,n2+hm*.0002));g=mix(g,vec3(.62,.54,.40),(1.-smoothstep(6.,26.,hm+n2*14.))*.8);
  vec3 sd=normalize(vec3(uSun.x,0.,uSun.z)+1e-4);float az2=(textureLod(uN,q*vec2(2.3,1.5)+.4,0.).r-.5)*4.2+(n2-.5)*2.2;float side=dot(normalize(vec3(d.x,0.,d.z)),-sd);float lit=clamp(.45+.4*side+az2*.32*sign(uSun.y),0.06,1.);vec3 col=g*(uSunC*lit*smoothstep(-.02,.2,uSun.y)*1.15+uAmb*2.4);float surf=(1.-smoothstep(0.,4.+n2*3.,hm))*step(D,14000.);col=mix(col,vec3(.8)*(uSunC*.3+uAmb*2.),surf*.7);
  float air=1.-exp(-D/uLK.y);col=mix(col,hz,air);float lamp=step(.992,textureLod(uN,vec2(az*900.,.13),0.).g*1.18)*step(hf,.3);col+=vec3(1.,.62,.25)*lamp*uNightK*.5*exp(-D/16000.);col=mix(col,uFogC,clamp(uFog*(1.-exp(-D/2500.))*1.2,0.,1.));c=vec4(mix(c.rgb,col,a),c.a+(1.-c.a)*a);}
 if(c.a<=.002)discard;o=vec4(c.rgb,c.a);}`;
/* ---- the ship ---- */
/* group: 0 fixed, 1-3 yards of fore, main, mizzen (braced round), 4 wheel, 5 rudder, 6 flag */
const RIG=`uniform float uBrace[4];uniform vec3 uMast[4];uniform float uWheel,uSh;
vec3 rotY(vec3 p,vec3 c,float a){float s=sin(a),k=cos(a);p-=c;return vec3(k*p.x+s*p.z,p.y,-s*p.x+k*p.z)+c;}
vec3 rig(vec3 p,float g){int i=int(g+.5);if(i>=1&&i<=3)return rotY(p,uMast[i],uBrace[i]);return p;}
`;
const shipV=`layout(location=0)in vec3 a;layout(location=1)in vec3 n;layout(location=2)in vec2 t;layout(location=3)in vec2 m;uniform mat4 uM,uVP,uSM;uniform vec3 uEye;${RIG}out vec3 P;out vec3 N;out vec2 T;out float M;out vec4 S;out vec3 LP;
void main(){vec3 p=rig(a,m.y),q=rig(a+n,m.y)-p;if(m.y>3.5&&m.y<4.5){vec3 c=uMast[0];float s=sin(uWheel),k=cos(uWheel);vec3 r=a-c;p=c+vec3(k*r.x-s*r.y,s*r.x+k*r.y,r.z);q=vec3(k*n.x-s*n.y,s*n.x+k*n.y,n.z);}
 LP=p;vec4 w=uM*vec4(p,1.);P=w.xyz-uEye;N=mat3(uM)*q;T=t;M=m.x;S=uSM*vec4(w.xyz+N*.05,1.);gl_Position=uVP*vec4(P,1.);}`;
/* sails are a grid (u,v); the canvas hangs from its yard and bellies with the wind */
const sailV=`layout(location=0)in vec4 a;layout(location=1)in vec4 b;layout(location=2)in vec4 c;layout(location=3)in vec4 e;uniform mat4 uM,uVP,uSM;uniform vec3 uEye;uniform float uSet[12],uFill,uT,uFlap;${RIG}out vec3 P;out vec3 N;out vec2 T;out float M;out vec4 S;out vec3 LP;
vec3 at(float u,float v){int id=int(e.x+.5);float set=uSet[id];float vv=v*mix(.07,1.,set);vec3 tl=a.xyz,tr=b.xyz,bl=c.xyz,br=vec3(a.w,b.w,c.w);vec3 p=mix(mix(tl,tr,u),mix(bl,br,u),vv);float roach=(1.-pow(abs(u*2.-1.),2.))*v*v*.55*set;p.y+=roach*e.w;float bag=sin(3.14159*u)*pow(sin(3.14159*min(1.,.08+vv*.80)),.8);float fl=uFlap*(sin(uT*7.+u*9.+v*5.+e.x)*.12+sin(uT*11.3+v*14.+u*4.)*.05)*v;float k=e.w*(uFill*set+.03)*(1.+.045*sin(uT*1.7+e.x*2.+u*3.));vec3 f=e.y>3.5?vec3(1.,0.,0.):vec3(0.,0.,-1.);if(e.y>3.5)f*=uSh;p+=f*(bag*k*2.6+fl*set);if(set<.5){p+=f*sin(u*40.)*.05;p.z-=.12*(1.-set)*sin(3.1416*v);}if(e.x>9.5)p+=vec3(1.,0.,0.)*sin(uT*5.5-u*(e.x>10.5?11.:6.5))*u*.4+vec3(0.,-.25*u*u,0.);return p;}
layout(location=4)in vec2 g;
void main(){float h=.04;vec3 p=at(g.x,g.y),du=at(g.x+h,g.y)-at(g.x-h,g.y),dv=at(g.x,g.y+h)-at(g.x,g.y-h);vec3 n=normalize(cross(dv,du)+1e-6);float gr=e.y>3.5?0.:e.y;vec3 r=rig(p,gr),q=rig(p+n,gr)-r;LP=r;vec4 w=uM*vec4(r,1.);P=w.xyz-uEye;N=mat3(uM)*q;T=vec2(g.x*e.z,g.y*length(c.xyz-a.xyz));M=e.x>9.5?15.:3.;S=uSM*vec4(w.xyz,1.);gl_Position=uVP*vec4(P,1.);}`;
const shipF=`in vec3 P;in vec3 N;in vec2 T;in float M;in vec4 S;in vec3 LP;out vec4 o;uniform sampler2D uN,uSky;uniform sampler2DShadow uShd;uniform vec3 uSun,uSunC,uMoon,uMoonC,uAmb,uAmbLo,uFogC,uLamp;uniform float uFog,uShade,uNightK,uWet,uClipY,uTx;uniform vec3 uEye;${MAP}
float shadow(float nl){vec3 s=S.xyz*.5+.5;if(s.x<0.||s.x>1.||s.y<0.||s.y>1.)return 1.;s.z-=.0006+.0016*(1.-nl);float r=0.;r+=textureLod(uShd,s+vec3(uTx*vec2(-.6,-1.1),0.),0.);r+=textureLod(uShd,s+vec3(uTx*vec2(1.1,-.6),0.),0.);r+=textureLod(uShd,s+vec3(uTx*vec2(.6,1.1),0.),0.);r+=textureLod(uShd,s+vec3(uTx*vec2(-1.1,.6),0.),0.);r+=textureLod(uShd,s,0.);return r*.2;}
void main(){if(uClipY>.5&&P.y+uEye.y>.0)discard;vec3 V=normalize(-P),n=normalize(N);int m=int(M+.5);bool cloth=m==3||m==12;if(dot(n,V)<0.)n=-n;vec3 al=vec3(.4);float ro=.75,sp=.04,em=0.,tr=0.;
 vec4 g=texture(uN,T*.11),f=texture(uN,T*vec2(.9,.12));
 if(m==0){float w=.24,i=floor(T.x/w),e=abs(fract(T.x/w)-.5)*w;float off=hash(vec2(i,3.))*6.;float j=floor((T.y+off)/6.),b=abs(fract((T.y+off)/6.)-.5)*6.;float tone=hash(vec2(i,j));vec4 wd=texture(uN,vec2(T.x*.9+tone,T.y*.13+tone*.7));al=mix(vec3(.43,.31,.19),vec3(.60,.46,.30),tone)*(.62+.62*wd.a)*(.8+.4*g.r);float seam=smoothstep(.112,.119,e)+smoothstep(2.985,2.993,b);al*=1.-.78*min(1.,seam);ro=.62;sp=mix(.03,.05,uWet);}
 else if(m==1){float w=.3,i=floor(T.y/w),e=abs(fract(T.y/w)-.5)*w;float tone=hash(vec2(i,floor((T.x+hash(vec2(i,1.))*7.)/7.)));vec4 wd=texture(uN,vec2(T.y*1.3+tone,T.x*.09));al=vec3(.36,.185,.062)*(.66+.46*tone)*(.6+.65*wd.a);al*=1.-.62*smoothstep(.132,.148,e);al*=.75+.45*g.r;ro=.6;}
 else if(m==2){vec4 wd=texture(uN,vec2(T.x*1.1,T.y*.1));al=vec3(.235,.135,.065)*(.55+.8*wd.a);ro=.5;}
 else if(m==3){float w=.62,e=abs(fract(T.x/w)-.5)*w;vec4 wv=texture(uN,T*.9);al=vec3(.80,.735,.60)*(.82+.24*g.r)*(.93+.12*wv.g);al*=1.-.20*smoothstep(.293,.306,e);float rp=abs(fract(T.y/2.1)-.5);al*=1.-.10*smoothstep(.485,.497,rp);al=mix(al,vec3(.52,.45,.35),smoothstep(.55,.85,g.r)*.30);ro=.9;tr=1.;sp=.02;}
 else if(m==4){al=vec3(.27,.20,.12);ro=.95;}
 else if(m==5){al=vec3(.78,.56,.23);ro=.27;sp=.75;}
 else if(m==6){vec2 q=abs(fract(T/vec2(.26,.34))-.5);float l=max(smoothstep(.42,.46,q.x),smoothstep(.42,.46,q.y));al=mix(vec3(.02,.03,.035),vec3(.14,.08,.04),l);ro=mix(.08,.6,l);sp=.06;em=(1.-l)*(.4+.6*hash(floor(T/vec2(.26,.34))));}
 else if(m==7){al=vec3(.028,.027,.026)*(1.+1.2*f.a);ro=.55;}
 else if(m==8){al=vec3(.62,.36,.10)*(.65+.6*g.r);ro=.36;sp=.42;}
 else if(m==9){al=vec3(.9,.7,.4);em=3.2;}
 else if(m==10){al=vec3(.52,.30,.20);ro=.6;}
 else if(m==11){al=vec3(.035,.055,.13)*(.8+.4*f.g);ro=.9;}
 else if(m==12){al=mix(vec3(.66,.60,.50),vec3(.60,.58,.55),g.r);al*=.85+.25*f.g;ro=.95;}
 else if(m==13){al=vec3(.33,.05,.035)*(.75+.5*f.a);ro=.6;}
 else if(m==14){al=vec3(.045,.045,.05);ro=.42;sp=.35;}
 else if(m==15){vec2 q=T-vec2(1.55,1.05);float r=length(q),an=atan(q.y,q.x);float su=1.-smoothstep(.40,.43,r);su=max(su,(1.-smoothstep(.62,.80,r+.13*cos(an*12.)))*step(.47,r));al=mix(vec3(.42,.03,.03),vec3(.85,.55,.12),su*step(T.x,3.2));ro=.9;tr=.8;}
 else{al=vec3(.17,.14,.11)*(.7+.6*g.r);ro=.9;}
 if(!cloth&&m!=6&&m!=9){float dx=(texture(uN,T*vec2(.9,.13)+vec2(.004,0.)).a-texture(uN,T*vec2(.9,.13)-vec2(.004,0.)).a);n=normalize(n+dx*.10*normalize(cross(n,vec3(0.,1.,.01))));}
 float wl=smoothstep(1.1,.2,P.y+uEye.y)*step(m==1||m==7?0.:9.,0.)*uWet;al*=1.-.35*max(uWet*(m==0?.6:0.),0.);ro=mix(ro,.22,uWet*(m==0?.75:.25));
 float nl=dot(n,uSun),sh=shadow(clamp(nl,0.,1.))*uShade*smoothstep(-.02,.015,uSun.y);vec3 L=uSunC;float df=max(nl,0.);vec3 c=al*L*df*sh*.95;if(tr>0.)c+=al*vec3(1.,.86,.62)*L*max(-nl,0.)*sh*.55*tr;
 c+=al*uMoonC*max(dot(n,uMoon),0.)*.8;float hem=n.y*.5+.5;float ao=1.;if(m==0)ao=.75+.25*smoothstep(0.,5.,LP.y);vec3 am=mix(uAmbLo,uAmb,hem);c+=al*am*ao*(tr>0.?1.35:1.);
 vec3 H=normalize(uSun+V);float a2=ro*ro*ro*ro,nh=max(dot(n,H),0.),dd=nh*nh*(a2-1.)+1.;float fr=pow(1.-max(dot(n,V),0.),5.);vec3 F=mix(vec3(sp),al,step(.3,sp))+(1.-sp)*fr*(1.-ro)*.6;c+=L*F*a2/(3.14*dd*dd)*df*sh*.25/max(.1,mix(nh,1.,.5));vec3 R=reflect(-V,n);c+=textureLod(uSky,dir2map(vec3(R.x,abs(R.y)+.02,R.z)),1.+ro*5.).rgb*F*(1.-ro*.6);
 vec3 ld=uLamp-LP;float l2=dot(ld,ld);c+=al*vec3(1.,.55,.2)*uNightK*(.085/(1.+l2*.22))*max(.25,dot(n,normalize(ld)));c+=al*em*vec3(1.,.62,.28)*uNightK*(m==9?.9:0.)+(m==6?vec3(1.,.52,.18)*em*uNightK*.10:vec3(0));
 float D=length(P);vec3 hz=textureLod(uSky,vec2(atan(P.x,-P.z)/(2.*PI)+.5,.545),1.).rgb;c=mix(c,hz,1.-exp(-D/16000.));c=mix(c,uFogC,clamp(uFog*(1.-exp(-D/(900.*(1.-min(uFog,.99))+45.)))*.9,0.,1.));o=vec4(max(c,0.),1.);}`;
/* ropes: a strip that never gets thinner than a pixel, fading instead */
const ropeV=`layout(location=0)in vec3 a;layout(location=1)in vec3 d;layout(location=2)in vec4 m;uniform mat4 uM,uVP;uniform vec3 uEye;uniform float uPxW;${RIG}out float A;out vec3 P;out float K;
void main(){vec3 p=rig(a,m.z),q=rig(a+d,m.z);vec3 w=(uM*vec4(p,1.)).xyz-uEye,e=(uM*vec4(q,1.)).xyz-uEye;vec3 s=normalize(cross(e-w,w)+1e-6);float D=length(w),px=D*uPxW,r=max(m.y,px*.62);A=min(1.,m.y/r);w+=s*m.x*r;P=w;K=m.x;gl_Position=uVP*vec4(w,1.);}`;
const ropeF=`in float A;in vec3 P;in float K;out vec4 o;uniform vec3 uSunC,uAmb,uFogC;uniform float uFog,uShade;void main(){vec3 al=vec3(.16,.115,.07);vec3 c=al*(uSunC*.42*uShade*(.7+.5*K)+uAmb*1.5);float D=length(P);c=mix(c,uFogC,clamp(uFog*(1.-exp(-D/(900.*(1.-min(uFog,.99))+45.))),0.,1.));o=vec4(c,A);}`;
const depthF=`void main(){}`;
/* ---- the sextant's mirrored image: the sun through a shade glass ---- */
const disc=`in vec2 uv;out vec4 o;uniform vec3 uC;uniform vec2 uPos;uniform float uR,uVisb,uAsp,uT;uniform vec3 uTint;uniform sampler2D uN;void main(){vec2 p=(uv*2.-1.)*vec2(uAsp,1.)-uPos*vec2(uAsp,1.);float r=length(p)/uR;float e=fwidth(r)*1.2;float d=1.-smoothstep(1.-e,1.+e,r);float mu=sqrt(max(0.,1.-r*r));float sp=smoothstep(.93,.99,textureLod(uN,p/uR*.11+.37,0.).r*1.55);vec3 c=uTint*(d*(.42+.58*mu)*(1.-.5*sp*d)*1.9+.10*exp(-max(0.,r-1.)*3.)+.02*exp(-max(0.,r-1.)*.7));o=vec4(c*uVisb,d*.94*min(1.,uVisb*2.));}`;
/* ---- finish ---- */
const down=`in vec2 uv;out vec4 o;uniform sampler2D uTex;uniform vec2 uPx;uniform float uThr;void main(){vec3 c=(texture(uTex,uv+uPx*vec2(-.5,-.5)).rgb+texture(uTex,uv+uPx*vec2(.5,-.5)).rgb+texture(uTex,uv+uPx*vec2(-.5,.5)).rgb+texture(uTex,uv+uPx*vec2(.5,.5)).rgb)*.25;c=min(c,vec3(24.));float l=max(c.r,max(c.g,c.b));c*=max(0.,l-uThr)/max(l,1e-4);o=vec4(c,1.);}`;
const blur=`in vec2 uv;out vec4 o;uniform sampler2D uTex;uniform vec2 uPx;void main(){vec3 c=texture(uTex,uv).rgb*.227;c+=(texture(uTex,uv+uPx*1.385).rgb+texture(uTex,uv-uPx*1.385).rgb)*.316;c+=(texture(uTex,uv+uPx*3.23).rgb+texture(uTex,uv-uPx*3.23).rgb)*.0703;o=vec4(c,1.);}`;
const post=`in vec2 uv;out vec4 o;uniform sampler2D uTex,uB0,uB1,uB2,uN;uniform float uExp,uT,uRain,uNightK,uScope;uniform vec2 uRes;uniform vec4 uHole;
vec3 agx(vec3 c){c=mat3(.842479,.0423283,.0423757,.0784336,.878469,.0784336,.0792237,.0791661,.879143)*c;c=clamp((log2(max(c,1e-7))+12.47393)/16.5,0.,1.);vec3 x2=c*c,x4=x2*x2;c=15.5*x4*x2-40.14*x4*c+31.96*x4-6.868*x2*c+.4298*x2+.1191*c-.00232;c=mat3(1.19688,-.0528969,-.0529716,-.0980209,1.1519,-.0980434,-.0990297,-.0989611,1.15107)*c;return max(c,0.);}
void main(){vec3 c=texture(uTex,uv).rgb;c+=texture(uB0,uv).rgb*.05+texture(uB1,uv).rgb*.055+texture(uB2,uv).rgb*.065;c*=uExp;
 if(uRain>.01){vec2 p=uv*vec2(uRes.x/uRes.y,1.);float r=0.;for(int i=0;i<3;i++){float k=9.+float(i)*7.;vec2 q=p*vec2(k*2.6,k*.55)+vec2(p.y*2.,uT*(9.+float(i)*2.5));vec2 id=floor(q);float h=fract(sin(dot(id,vec2(12.9898,78.233)))*43758.5453);vec2 f=fract(q)-vec2(h,.5);r+=step(1.-uRain*.55,fract(h*7.3))*smoothstep(.05,.0,abs(f.x))*smoothstep(.5,.0,abs(f.y))/(1.+float(i)*.6);}c+=r*.10*(.08+dot(c,vec3(.33)));}
 float l=dot(c,vec3(.2126,.7152,.0722));vec3 nt=vec3(.62,.86,1.25)*l;c=mix(c,nt,uNightK*.42*(1.-smoothstep(.05,.7,l)));c=agx(c);float g=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(g),c,uScope>.5?mix(1.5,1.1,uNightK):1.26);if(uScope>.5)c=clamp((c-.5)*1.22+.5,0.,1.);c=pow(max(c,0.),vec3(1.06));vec2 v=uv-.5;if(uScope<.5)c*=1.-dot(v,v)*.55;c+=(textureLod(uN,uv*uRes/256.+fract(uT*7.),0.).g-.5)*.018;o=vec4(c,1.);}`;
const list={atmos:[FULL,atmos],cloud:[FULL,cloud],sky:[FULL,sky],comp:[FULL,comp],star:[starV,starF],sea:[seaV,seaF],land:[FULL,land],ship:[shipV,shipF],sail:[sailV,shipF],shipD:[shipV,depthF],sailD:[sailV,depthF],rope:[ropeV,ropeF],disc:[FULL,disc],down:[FULL,down],blur:[FULL,blur],post:[FULL,post],blit:[FULL,`in vec2 uv;out vec4 o;uniform sampler2D uTex;void main(){o=texture(uTex,uv);}`]};
return{list,NW}})();

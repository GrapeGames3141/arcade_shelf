// ===================== shaders =====================
const NOISE = `
float pn(vec2 p,float per){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);vec2 a=mod(i,per),b=mod(i+1.,per);return mix(mix(h21(a),h21(vec2(b.x,a.y)),f.x),mix(h21(vec2(a.x,b.y)),h21(b),f.x),f.y);}
float pf(vec2 p,float per,int o){float s=0.,a=.5;for(int i=0;i<o;i++){s+=a*pn(p,per);p=p*2.+7.;per*=2.;p=mod(p,per);a*=.5;}return s/(1.-pow(.5,float(o)));}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p,int o){float s=0.,a=.5;for(int i=0;i<o;i++){s+=a*vn(p);p=p*2.03+vec3(1.7,9.2,3.1);a*=.5;}return s;}`;
// ---- material layers, baked once into two texture arrays ----
const MATERIALS = NOISE + `
float box(vec2 p,vec2 b){vec2 d=abs(p)-b;return length(max(d,0.))+min(max(d.x,d.y),0.);}
float seam(float d,float w){return smoothstep(w,0.,abs(d));}
float bolts(vec2 p,vec2 b,float r){vec2 q=abs(abs(p)-b);return smoothstep(r,r*.6,length(q));}
void surf(int L,vec2 u,out vec3 al,out float ro,out float me,out float h){
  float n1=pf(u*8.,8.,5),n2=pf(u*32.,32.,4),gr=pf(u*128.,128.,2); al=vec3(.5);ro=.5;me=0.;h=0.;
  if(L==0){ // painted armor, tinted by team
    vec2 g=u*vec2(1.,2.);float row=floor(g.y);g.x+=row*.37;vec2 c=fract(g)-.5;float d=box(c*vec2(2.,1.),vec2(.985,.485));float s=seam(d,.016);float bo=bolts(c*vec2(2.,1.),vec2(.9,.4),.022);
    float wear=smoothstep(.735,.8,n1*.5+n2*.4+gr*.14+smoothstep(-.05,0.,d)*.13);float scr=smoothstep(.985,1.,pn(vec2(u.x*6.+n1*3.,u.y*160.),160.))*step(.5,n2);
    al=vec3(.7)*(.9+.18*n1);ro=.3+.2*n2;me=0.;h=.55-s*.5+bo*.22+gr*.02-wear*.06;float ch=max(wear,scr*.8);al=mix(al,vec3(.42,.41,.4),ch);me=mix(0.,1.,step(.5,ch));ro=mix(ro,.36,ch);al*=1.-s*.75;al*=mix(1.,.72,smoothstep(.5,.8,pf(u*vec2(24.,4.),4.,3)));}
  else if(L==1){ // dark machined steel
    float br=pn(vec2(u.x*4.,u.y*256.),256.);al=vec3(.36,.37,.39)*(.8+.35*n1);me=1.;ro=.3+.18*br+.12*n1;vec2 c=fract(u*4.)-.5;float s=seam(abs(c.x)-.46,.03);h=.5+br*.03-s*.4;al*=1.-s*.6;}
  else if(L==2){ // rubber and track pads
    al=vec3(.045)*(.8+.6*n2);ro=.78+.12*n1;float b=smoothstep(.2,.3,abs(fract(u.y*8.)-.5));h=b*.6+gr*.08;al+=vec3(.05,.045,.04)*smoothstep(.55,.8,n1);}
  else if(L==3){ // deck plates
    vec2 g=u*3.;vec2 id=floor(g);vec2 c=fract(g)-.5;float k=h21(mod(id,3.)+3.);float d=box(c,vec2(.487));float s=seam(d,.012);vec2 q=c*rotk(k);float bo=bolts(c,vec2(.44),.012);
    float dm=0.;if(k>.62){vec2 w=fract(vec2(u.x*42.+u.y*42.,u.y*42.-u.x*42.))-.5;vec2 wi=floor(vec2(u.x*42.+u.y*42.,u.y*42.-u.x*42.));if(mod(wi.x+wi.y,2.)<1.)w=w.yx;dm=smoothstep(.5,.2,length(w*vec2(1.,2.9)))*step(box(c,vec2(.4)),0.);}
    float groove=k<.3?seam(box(c,vec2(.3,.33)),.008):0.;
    al=mix(vec3(.105,.112,.122),vec3(.165,.17,.175),k)*(.82+.4*n1);ro=.27+.2*n1+.14*n2;float w=smoothstep(.6,.78,n1*.5+n2*.5+smoothstep(-.03,0.,d)*.22+dm*.12);al=mix(al,vec3(.36,.35,.34),w*.75);me=.25+.7*step(.45,w);ro=mix(ro,.3,w);h=.5-s*.5-groove*.3+dm*.26+bo*.14+gr*.015;al*=1.-.8*max(s,groove*.7);
    float sk=smoothstep(.93,1.,pn(vec2(u.x*3.+n1*2.,u.y*48.),48.));al*=1.-.35*sk;ro+=sk*.16;}
  else if(L==4){ // pale ceramic hull panels
    vec2 g=u*vec2(2.,4.);float row=floor(g.y);g.x+=h11(mod(row,4.)+2.)*1.;float cx=mod(floor(g.x),2.);vec2 c=fract(g)-.5;float k=h21(vec2(cx,mod(row,4.))+9.);float d=box(c*vec2(2.,1.),vec2(.985,.485));float s=seam(d,.018);
    al=mix(vec3(.4,.41,.42),vec3(.58,.57,.55),k)*(.86+.24*n1);ro=.42+.2*n2;h=.5-s*.45;
    if(k>.72){float v=smoothstep(.1,.02,abs(fract(c.y*9.)-.5)-.22)*step(box(c,vec2(.34,.3)),0.);h-=v*.35;al*=1.-.75*v;} else if(k<.24){float v=step(box(c,vec2(.3,.26)),0.);h+=v*.2;al*=1.-.2*v;}
    float st=smoothstep(.45,.95,pf(vec2(u.x*40.,u.y*3.),3.,3));al*=1.-.42*st*(1.-k*.4);al*=1.-s*.7;h+=gr*.02;}
  else if(L==5){ // hazard stripes
    float w=smoothstep(.55,.7,n1*.5+n2*.55);float d=fract((u.x+u.y)*4.);float b=smoothstep(.0,.015,abs(d-.5)-.25);al=mix(vec3(.82,.42,.03),vec3(.03),b)*(.75+.4*n1);ro=.45+.2*n2;al=mix(al,vec3(.3,.3,.31),w*.85);me=step(.5,w)*.9;h=.5-w*.08+gr*.03;}
  else if(L==6){ // hall wall: ribbed steel and stained concrete
    vec2 g=u*vec2(4.,2.);vec2 c=fract(g)-.5;vec2 id=mod(floor(g),vec2(4.,2.));float k=h21(id+5.);float d=box(c*vec2(1.,2.),vec2(.485,.98));float s=seam(d,.02);float rib=k>.5?smoothstep(.3,.42,abs(fract(c.x*10.)-.5)):0.;
    al=mix(vec3(.17,.165,.16),vec3(.25,.24,.225),k)*(.75+.5*n1);float st=smoothstep(.4,.85,pf(vec2(u.x*32.,u.y*2.),2.,4));al=mix(al,vec3(.14,.07,.035),st*.55);ro=.6+.25*n2;me=.25*step(.5,k);h=.5-s*.45+rib*.3+n2*.06;al*=1.-s*.7;}
  else if(L==8){ // glacier ice
    float c1=abs(pf(u*5.,5.,5)*2.-1.),c2=abs(pf(u*13.+5.,13.,4)*2.-1.);float cr=smoothstep(.07,.0,c1),c3=smoothstep(.05,.0,c2);al=mix(vec3(.36,.6,.74),vec3(.62,.8,.87),n1);al=mix(al,vec3(.9,.95,.97),max(cr*.8,c3*.45));float fr=smoothstep(.5,.72,n1*.5+n2*.5);al=mix(al,vec3(.86,.9,.93),fr*.7);ro=.07+.42*fr+.2*cr;h=.5+cr*.12+fr*.12+n1*.1;}
  else if(L==9){ // packed snow
    float r=pf(u*vec2(6.,12.),6.,5);al=vec3(.8,.84,.89)*(.92+.1*n1);ro=.62+.2*n2;h=r*.6+n2*.22+gr*.05;}
  else if(L==10){ // layered sandstone
    float w=pf(u*4.,4.,4);float y=u.y*22.+w*2.2;float b=pn(vec2(1.,y),22.),b2=pn(vec2(3.,y*3.),66.);al=mix(vec3(.42,.16,.075),vec3(.66,.34,.18),b*.65+n1*.4);al=mix(al,vec3(.76,.5,.32),smoothstep(.72,.9,b2)*.5);ro=.78+.15*n2;h=b*.35+b2*.12+n1*.35+gr*.05;float ck=smoothstep(.05,.0,abs(pf(u*7.+2.,7.,4)*2.-1.));al*=1.-ck*.45;h-=ck*.25;}
  else if(L==11){ // poured concrete, scuffed
    vec2 c=fract(u*2.)-.5;float k=h21(mod(floor(u*2.),2.)+4.),s=seam(box(c,vec2(.4935)),.007);float ck=smoothstep(.03,.0,abs(pf(u*5.+1.,5.,5)*2.-1.))*smoothstep(.45,.7,n1);al=mix(vec3(.33,.325,.31),vec3(.43,.42,.4),k*.45+n1*.55)*(.84+.3*n2);float st=smoothstep(.5,.85,pf(u*3.+5.,3.,5));al*=1.-.3*st;float rb=smoothstep(.8,1.,pn(vec2(u.x*5.+n1*2.,u.y*60.),60.))*st;al*=1.-.45*rb;ro=.58+.3*n2-.12*st;h=.5-s*.4-ck*.22+gr*.05-smoothstep(.72,.8,n2)*.12;al*=1.-.65*max(s,ck*.8);}
  else if(L==12){ // pale quarried stone
    float r=pf(u*4.,4.,6),b=pf(vec2(u.x*2.,u.y*18.)+n1*.6,2.,1);float ck=smoothstep(.045,.0,abs(pf(u*6.+2.,6.,5)*2.-1.));al=mix(vec3(.47,.43,.37),vec3(.7,.67,.6),r*.7+n2*.35);al*=1.-.4*ck;al=mix(al,vec3(.45,.33,.2),smoothstep(.55,.8,pf(u*5.+9.,5.,5))*.35);ro=.7+.2*n2;h=r*.55+n2*.2+gr*.08-ck*.3;}
  else if(L==13){ // turf
    float t=pf(u*vec2(24.,24.),24.,4),b=pn(u*vec2(150.,110.)+n2*3.,250.);al=mix(vec3(.035,.075,.014),vec3(.13,.2,.038),t*.55+b*.5);al=mix(al,vec3(.24,.22,.075),smoothstep(.55,.8,n1)*.45);ro=.82;h=t*.35+b*.5+gr*.2;}
  else if(L==14){ // packed dirt and gravel
    float r=pf(u*6.,6.,6);float g=0.;vec2 q=u*40.,i=floor(q);vec2 o=h22(mod(i,40.))*.5+.25;g=smoothstep(.3*h21(mod(i,40.)+3.),.0,length(fract(q)-o)*.7);al=mix(vec3(.13,.082,.047),vec3(.29,.2,.125),r*.8+n2*.25);al=mix(al,vec3(.33,.29,.24),g*.7);ro=.85-.1*g;h=r*.5+n2*.2+g*.55+gr*.06;}
  else if(L==15){ // moon dust
    float r=pf(u*5.,5.,6),c=0.;for(int k=0;k<3;k++){float m=6.*pow(2.,float(k));vec2 q=u*m,i=floor(q),o=h22(mod(i,m)+float(k)*7.)*.4+.3;float d=length(fract(q)-o)/(.12+.2*h21(mod(i,m)+1.7));c+=(d<1.?-.5*(1.-d*d):.35*exp(-(d-1.)*(d-1.)*30.)*step(d,1.7))/(1.+float(k)*.6);}al=mix(vec3(.17,.168,.165),vec3(.34,.33,.315),r*.6+n2*.35)*(1.+c*.35);ro=.88;h=r*.4+c*.5+n2*.18+gr*.1+.2;}
  else if(L==16){ // sawn timber
    float row=floor(u.y*12.),k=h11(row+3.),x=u.x*2.+k*5.;float end=seam(abs(fract(x*.5+k)-.5)-.497,.004);float s=max(seam(abs(fract(u.y*12.)-.5)-.47,.035),end);float gr2=pn(vec2(u.x*6.+n1*1.5,u.y*190.+k*30.),190.),kn=smoothstep(.8,.95,pf(vec2(u.x*6.,u.y*36.),6.,3));al=mix(vec3(.15,.092,.05),vec3(.3,.2,.115),k*.5+n1*.35+gr2*.25);al=mix(al,vec3(.2,.19,.175),smoothstep(.4,.7,n1)*.55);al*=(1.-s*.8)*(1.-kn*.5);ro=.78+.15*n2;h=.5-s*.5+gr2*.12-kn*.1;}
  else { // rock and slag
    float r=pf(u*6.,6.,6),r2=abs(pf(u*10.+3.,10.,5)*2.-1.);h=r*.8-r2*.35;al=mix(vec3(.05,.045,.045),vec3(.17,.15,.135),r)*(.7+.6*n2);ro=.75+.2*n2;}
}`.replace('vec2 q=c*rotk(k);', '');
// ---- shared lighting ----
const LIGHT = `
uniform sampler3D tGiR,tGiG,tGiB; uniform samplerCube tEnv; uniform sampler2DArrayShadow tShadow;
vec3 giDir(vec3 P,vec3 N,float off){vec3 q=(P+N*off-giO.xyz)/giS.xyz;q=q.xzy;vec4 r=textureLod(tGiR,q,0.),g=textureLod(tGiG,q,0.),b=textureLod(tGiB,q,0.);vec4 n=vec4(.282095,N*.325735);return max(vec3(dot(r,n),dot(g,n),dot(b,n)),0.)*giO.w;}
vec3 giAvg(vec3 P){vec3 q=((P-giO.xyz)/giS.xyz).xzy;return max(vec3(textureLod(tGiR,q,0.).x,textureLod(tGiG,q,0.).x,textureLod(tGiB,q,0.).x),0.)*.282095*giO.w;}
int cascade(float z){return z<casc.x?0:z<casc.y?1:2;}
float shadow1(vec3 P,float z){if(sun.w<.5)return 1.;int c=cascade(z);if(z>casc.z)return 1.;vec4 s=SM[c]*vec4(P,1.);return textureGrad(tShadow,vec4(s.xy*.5+.5,float(c),s.z*.5+.5),vec2(0),vec2(0));}
float shadowS(vec3 P,vec3 N,float z,float noise,int taps){if(sun.w<.5||z>casc.z)return 1.;int c=cascade(z*(1.+.08*noise));float tx=c==0?casc.x*1.15:c==1?casc.y*1.1:casc.z;tx*=2.2*casc.w;P+=N*tx*1.3+sun.xyz*tx*.6;vec4 s=SM[c]*vec4(P,1.);vec3 q=s.xyz*.5+.5;float r=0.,k=float(taps),rad=casc.w*(c==0?2.4:c==1?1.7:1.2);for(int i=0;i<taps;i++){float a=(float(i)+noise)*2.399963,l=sqrt((float(i)+.5)/k)*rad;r+=textureGrad(tShadow,vec4(q.xy+vec2(cos(a),sin(a))*l,float(c),q.z),vec2(0),vec2(0));}return r/k;}
float D(float nh,float a){float a2=a*a,d=nh*nh*(a2-1.)+1.;return a2/(PI*d*d);}
float Vis(float nv,float nl,float a){float k=a*.5;return .25/((nv*(1.-k)+k)*(nl*(1.-k)+k));}
vec3 F(vec3 f0,float vh){float x=1.-vh,y=x*x;return f0+(1.-f0)*y*y*x;}
vec3 brdf(vec3 N,vec3 V,vec3 L,vec3 al,vec3 f0,float ro,float me){float nl=dot(N,L);if(nl<=0.)return vec3(0);vec3 H=normalize(V+L);float nv=max(dot(N,V),.02),nh=sat(dot(N,H)),vh=sat(dot(V,H)),a=max(ro*ro,.012);vec3 f=F(f0,vh);return (al*(1.-me)*(1.-f)/PI+f*D(nh,a)*Vis(nv,nl,a))*nl;}
vec3 lights(vec3 P,vec3 N,vec3 V,vec3 al,vec3 f0,float ro,float me){vec3 s=vec3(0);int n=int(ln.x);for(int i=0;i<n;i++){vec4 p=LT[i*2];vec3 d=p.xyz-P;float q=dot(d,d),r2=p.w*p.w;if(q>r2)continue;float w=1.-q*q/(r2*r2);float at=w*w/(q+.35);s+=brdf(N,V,d*inversesqrt(q+1e-5),al,f0,max(ro,.12),me)*LT[i*2+1].rgb*at;}return s;}
`;
// ---- skies, baked to a cube per arena ----
const SKY = NOISE + `
uniform vec3 uSunD,uSunK;
float cloudD(vec3 p){float h=p.y;float base=fbm(p*.011+vec3(3.,0.,1.),5);float top=smoothstep(-34.,-92.,h);float d=base+top*.62-.72;d+=(fbm(p*.05,3)-.45)*.16;return sat(d*3.2);}
vec3 atmo(vec3 d,vec3 s){float y=max(d.y,-.12),m=dot(d,s);vec3 hz=vec3(1.35,.62,.3),mid=vec3(.62,.42,.5),ze=vec3(.085,.15,.36);float t=1.-exp(-max(y+.02,0.)*3.6);vec3 c=mix(hz,mid,smoothstep(0.,.45,t));c=mix(c,ze,smoothstep(.25,.95,t));c*=mix(.55,1.25,sat(m*.5+.5));c+=vec3(1.5,.62,.2)*pow(sat(m),8.)*.8+vec3(2.6,1.25,.5)*pow(sat(m),64.)*1.3;return c;}
vec3 skyhook(vec3 d){vec3 c=atmo(d,uSunD);
  if(d.y>.015){vec2 q=d.xz/(d.y+.12);float ci=fbm(vec3(q*vec2(1.1,3.),2.),6)*fbm(vec3(q*.7+4.,7.),4);float w=smoothstep(.2,.5,ci)*smoothstep(.02,.25,d.y);c=mix(c,vec3(1.7,.95,.72)*(.55+.9*pow(sat(dot(d,uSunD)*.5+.5),3.)),w*.55);}
  float sd=smoothstep(.99988,.99995,dot(d,uSunD));c+=uSunK*sd*.6;
  if(d.y<.05){ // sea of clouds far below, marched once
    float t0=d.y<-.02?max(0.,34./-d.y)*.75:900.,t=min(t0,1500.);float T=1.;vec3 S=vec3(0);float st=t0>800.?30.:7.;
    for(int i=0;i<56;i++){vec3 p=d*t;float s=max(st,t*.026);if(p.y<-125.||T<.02||t>2600.)break;float de=cloudD(p);if(de>.01){float sh=0.;for(int j=1;j<5;j++)sh+=cloudD(p+uSunD*float(j*j)*3.6)*float(j)*1.1;float li=exp(-sh*1.05);vec3 a=mix(vec3(.2,.2,.38),vec3(.5,.42,.55),sat((p.y+110.)/70.));vec3 L=a*.62+vec3(3.1,1.55,.8)*li*(.55+1.5*pow(sat(dot(d,uSunD)),6.));float ab=1.-exp(-de*s*.085);S+=T*ab*L;T*=1.-ab;}t+=s;}
    float hz=1.-exp(-max(0.,(d.y<0.?60./max(-d.y,.03):2000.)-120.)*.0011);S=mix(S+T*c*.55,atmo(normalize(vec3(d.x,.02,d.z)),uSunD),hz*.85);c=mix(c,S,smoothstep(.05,-.01,d.y));}
  return c;}
vec3 orbit(vec3 d){vec3 c=vec3(0);
  for(int l=0;l<3;l++){float s=90.+float(l)*110.;vec3 q=d*s,i=floor(q);float r=h31(i+float(l)*17.);if(r>.972){vec3 o=vec3(h31(i+1.3),h31(i+2.7),h31(i+4.1))*.6+.2;float g=length(q-i-o);vec3 k=mix(vec3(1.,.7,.5),vec3(.6,.75,1.),h31(i+9.));c+=k*smoothstep(.13,0.,g)*pow(h31(i+6.),5.)*14.;}}
  vec3 ax=normalize(vec3(.35,.86,-.36));float b=dot(d,ax),ba=exp(-b*b*9.);float ne=fbm(d*3.1+5.,6),n2=fbm(d*7.+ne*2.,5);c+=ba*(vec3(.16,.09,.3)*pow(ne,2.)*3.+vec3(.34,.16,.12)*pow(n2,3.)*4.5*ba)+vec3(.02,.07,.1)*pow(fbm(d*2.-3.,5),3.)*3.;c*=1.-.75*smoothstep(.42,.62,fbm(d*5.+11.,5))*ba;
  // planet below, seen from low orbit
  vec3 C=vec3(.12,-1.32,.22);float R=1.12;float bb=dot(d,C),cc=dot(C,C)-R*R,q=bb*bb-cc;float lim=dot(C,C)-bb*bb;float edge=sqrt(max(lim,0.))-R;vec3 atC=vec3(.28,.6,1.35);
  if(q>0.&&bb>0.){float t=bb-sqrt(q);vec3 p=d*t,n=normalize(p-C);float nl=dot(n,uSunD);float day=smoothstep(-.08,.35,nl);vec3 g=n*3.4+vec3(2.,0.,1.);float la=fbm(g,7);float land=smoothstep(.49,.53,la);vec3 se=vec3(.012,.05,.11),gr=mix(vec3(.05,.085,.03),vec3(.25,.18,.095),smoothstep(.5,.66,fbm(g*2.3,5)));vec3 al=mix(se,gr,land);float cl=smoothstep(.46,.72,fbm(n*vec3(5.,9.,5.)+fbm(n*6.,4)*1.6,7));al=mix(al,vec3(.85),cl);vec3 h=normalize(uSunD-d);float sp=pow(sat(dot(n,h)),90.)*(1.-land)*(1.-cl);c=al*day*uSunK*.026+sp*uSunK*.07;c+=vec3(2.2,1.15,.4)*land*(1.-cl)*(1.-smoothstep(-.12,.05,nl))*smoothstep(.62,.8,fbm(g*14.,4))*1.4;float fr=pow(1.-sat(dot(n,-d)),3.4);c+=atC*fr*(day*1.6+.03);}
  else c+=atC*exp(-max(edge,0.)*26.)*(smoothstep(-.35,.5,dot(normalize(d*bb-C),uSunD))*1.7+.02);
  c+=uSunK*smoothstep(.99985,.99993,dot(d,uSunD))*2.+vec3(1.,.9,.75)*pow(sat(dot(d,uSunD)),900.)*9.+vec3(1.,.85,.7)*pow(sat(dot(d,uSunD)),60.)*.12;return c;}
vec3 forge(vec3 d){float y=d.y;vec3 c=mix(vec3(.55,.16,.045),vec3(.05,.05,.062),smoothstep(-.45,.25,y));c+=vec3(1.9,.5,.1)*smoothstep(-.35,-.95,y);vec2 q=d.xz/max(abs(y),.05);if(y>.2){float s=smoothstep(.16,.1,abs(fract(q.x*1.6)-.5))*smoothstep(3.,.6,length(q));c+=vec3(.75,.9,1.1)*s*1.6;}float a=atan(d.x,d.z);c+=vec3(1.6,.5,.12)*smoothstep(.05,.0,abs(fract(a/6.2832*8.)-.5)-.02)*smoothstep(.22,.0,abs(y-.05));return c*(.9+.2*fbm(d*6.,3));}

vec3 city(vec3 d){float y=d.y,a=atan(d.x,d.z);vec3 c=mix(vec3(.2,.085,.15),vec3(.012,.02,.055),smoothstep(-.05,.5,y));c+=vec3(.75,.24,.22)*exp(-max(y,0.)*9.)*.42;if(y>.02){vec2 q=d.xz/(y+.1);float cl=fbm(vec3(q*.8,4.),6);c=mix(c,vec3(.19,.09,.15)*(.7+cl),smoothstep(.42,.75,cl)*smoothstep(.02,.2,y));}
  for(int l=0;l<3;l++){float n=26.+float(l)*17.,i=floor(a*n/6.2832*3.),f=fract(a*n/6.2832*3.);float h=.03+.2*pow(h11(i+float(l)*31.),2.)/(1.+float(2-l)*.7);if(y<h&&f>.04&&f<.96){vec2 w=vec2(f*7.,y*150.);float on=step(.72,h21(floor(w)+i*3.));c=mix(vec3(.02,.016,.03),vec3(.07,.035,.055),float(2-l)*.5)+on*step(.25,fract(w.x))*step(.35,fract(w.y))*mix(vec3(1.,.66,.36),vec3(.45,.7,1.),step(.7,h11(i)))*.5;}}
  c+=vec3(.75,.85,1.)*(smoothstep(.99965,.9998,dot(d,uSunD))*3.+pow(sat(dot(d,uSunD)),220.)*.2);return y<-.02?mix(c,vec3(.09,.045,.07),.7):c;}
vec3 alpine(vec3 d){float y=d.y,m=sat(dot(d,uSunD));vec3 c=mix(vec3(.72,.86,1.02),vec3(.11,.27,.66),smoothstep(-.02,.65,y));c+=vec3(1.,.72,.42)*(pow(m,10.)*.4+pow(m,160.)*1.6);if(y>.03){vec2 q=d.xz/(y+.15);float cl=fbm(vec3(q*vec2(.8,2.2),1.),6);c=mix(c,vec3(1.15,1.1,1.05),smoothstep(.5,.78,cl)*.65*smoothstep(.03,.2,y));}
  float a=atan(d.x,d.z);for(int l=0;l<3;l++){float k=float(l),s=3.+k*2.2;float r=fbm(vec3(cos(a)*s,sin(a)*s,k*7.),7);float h=(.26-k*.075)*r*1.35-.015-k*.012;if(y<h){vec3 n=normalize(vec3(fbm(vec3(cos(a)*s*5.,y*40.,sin(a)*s*5.),4)-.5,.35,fbm(vec3(sin(a)*s*5.,y*40.,cos(a)*s*5.),4)-.5));float li=sat(dot(n,uSunD)*.9+.35);vec3 sn=mix(vec3(.3,.42,.66),vec3(1.5,1.32,1.12),li);float rk=smoothstep(.5,.62,fbm(vec3(cos(a)*s*9.,y*30.,sin(a)*s*9.),5));sn=mix(sn,vec3(.16,.18,.24)*(.5+li),rk*.75);c=mix(sn,vec3(.72,.86,1.02),.62-k*.2);}}
  c+=uSunK*smoothstep(.99988,.99995,dot(d,uSunD))*.7;if(y<0.){vec3 lo=mix(vec3(.62,.78,.96),vec3(.09,.24,.44),smoothstep(0.,-.8,y));lo*=.8+.4*fbm(vec3(d.xz/max(-y,.08)*.7,2.),5);c=mix(c,lo,smoothstep(.0,-.05,y));}return c;}
vec3 storm(vec3 d){float y=max(d.y,.004);vec2 q=d.xz/(y+.09);float a=fbm(vec3(q*.55,1.),6),b=fbm(vec3(q*1.6+a*2.,5.),5);vec3 c=mix(vec3(.035,.05,.062),vec3(.2,.26,.29),smoothstep(.3,.75,a*.65+b*.4));c=mix(vec3(.25,.31,.32),c,smoothstep(.0,.22,d.y));c+=vec3(.4,.52,.5)*pow(sat(dot(d,uSunD)),7.)*.7;return d.y<0.?mix(vec3(.14,.185,.195),vec3(.02,.045,.05),smoothstep(0.,-.25,d.y)):c;}
vec3 desert(vec3 d){float y=d.y,m=sat(dot(d,uSunD));vec3 c=mix(vec3(.95,.8,.66),vec3(.12,.34,.78),pow(smoothstep(-.03,.6,y),.65));c+=vec3(1.1,.85,.5)*(pow(m,14.)*.28+pow(m,220.)*2.);if(y>.04){vec2 q=d.xz/(y+.2);float cl=fbm(vec3(q*1.3,3.),6);c=mix(c,vec3(1.5,1.42,1.32),smoothstep(.56,.8,cl)*.8*smoothstep(.04,.18,y));}
  float a=atan(d.x,d.z);for(int l=0;l<3;l++){float k=float(l),n=5.+k*4.;float i=floor(a/6.2832*n*2.+k*.37),f=fract(a/6.2832*n*2.+k*.37)-.5;float w=.2+.22*h11(i+k*9.),h=(.05+.13*h11(i*3.+k))*(1.-k*.22);float e=fbm(vec3(a*30.,y*20.,k),4)*.05;float top=h*smoothstep(w+.1,w-.02+e,abs(f)+max(0.,(h-y))*-.35);if(y<top-.004){float st=fbm(vec3(a*3.,y*120.,k),3);vec3 r=mix(vec3(.5,.19,.09),vec3(.85,.45,.25),st)*(.6+.9*sat(.5+f*sign(sin(a-atan(uSunD.x,uSunD.z)))));c=mix(r,vec3(.95,.8,.66),.55-k*.17);}}
  c+=uSunK*smoothstep(.99988,.99995,dot(d,uSunD));if(y<0.){vec2 q=d.xz/max(-y,.02)*.05;float s=fbm(vec3(q*6.,1.),6);vec3 g=mix(vec3(.4,.17,.085),vec3(.72,.42,.25),s);float rv=smoothstep(.03,.0,abs(fbm(vec3(q*2.2,8.),4)-.5));g=mix(g,vec3(.11,.16,.13),rv*.8);c=mix(g*1.1,vec3(.95,.8,.66),exp(y*11.));}return c;}
vec3 smog(vec3 d){float y=d.y,m=sat(dot(d,uSunD));vec3 c=mix(vec3(.7,.47,.24),vec3(.15,.19,.2),smoothstep(-.02,.5,y));c+=vec3(1.5,.85,.28)*(pow(m,6.)*.45+pow(m,70.)*1.);vec2 q=d.xz/(max(y,.0)+.13);float f=fbm(vec3(q*.7,2.),6);c*=.68+.62*f;
  float a=atan(d.x,d.z);for(int l=0;l<2;l++){float k=float(l),n=30.+k*26.;float i=floor(a/6.2832*n),g=fract(a/6.2832*n)-.5;float r=h11(i*1.7+k*50.),h=r>.68?.12+.16*h11(i+3.):.025+.05*r,w=r>.68?.1+.05*(1.-y/h):.46;if(y<h&&abs(g)<w){c=mix(vec3(.05,.045,.035),vec3(.6,.44,.22),.42-k*.24);if(h21(vec2(i,floor(y*170.)))>.9)c+=vec3(1.,.6,.2)*.7;}if(r>.68){float pl=smoothstep(.55,.0,abs(g+(y-h)*1.6*(1.+fbm(vec3(a*20.,y*14.,k),4))))*smoothstep(h-.01,h+.03,y)*smoothstep(h+.34,h,y);c=mix(c,vec3(.34,.3,.23),pl*.6);}}
  c+=uSunK*smoothstep(.9996,.99975,dot(d,uSunD))*.5;return y<0.?mix(c,vec3(.1,.075,.05),smoothstep(0.,-.12,y)):c;}
vec3 meadow(vec3 d){float y=d.y,m=sat(dot(d,uSunD)),lo=smoothstep(.6,.25,uSunD.y);vec3 hz=mix(vec3(.74,.86,1.),vec3(1.02,.84,.66),lo),c=mix(hz,mix(vec3(.09,.27,.72),vec3(.13,.27,.56),lo),pow(smoothstep(-.02,.75,y),.62));c+=mix(vec3(1.,.9,.7),vec3(1.3,.8,.38),lo)*(pow(m,9.)*.3+pow(m,220.)*1.8);
  if(y>.02){vec2 q=d.xz/(y+.17);float a=fbm(vec3(q*.95,5.),7),b=fbm(vec3(q*.95-normalize(uSunD.xz+.001)*.2,5.),6);float k=smoothstep(.47,.64,a)*smoothstep(.02,.17,y);vec3 cl=mix(vec3(.5,.56,.68),vec3(1.55,1.48,1.36),sat(.5+(a-b)*4.5));c=mix(c,cl*mix(vec3(1.),vec3(1.06,.9,.76),lo),k*.92);}
  float a=atan(d.x,d.z);for(int l=0;l<4;l++){float k=float(l),s=2.+k*1.6;float h=.115-k*.03+(fbm(vec3(cos(a)*s,sin(a)*s,k*9.+2.),6)-.5)*(.2-k*.03);{float w=fbm(vec3(cos(a)*s*12.,y*70.,sin(a)*s*12.),5);vec3 g=mix(vec3(.07,.13,.045),vec3(.2,.27,.08),w)*(.65+.75*sat(.5+.5*cos(a-atan(uSunD.x,uSunD.z)-3.14)));g=mix(g,vec3(.03,.06,.03),smoothstep(.52,.6,w)*.8);c=mix(c,mix(g,hz,.62-k*.17),smoothstep(h+.0025,h-.0025,y));}}
  c+=uSunK*smoothstep(.99988,.99995,dot(d,uSunD))*.8;if(y<0.){vec2 q=d.xz/max(-y,.03)*.09;float f=fbm(vec3(q*3.,2.),6);vec3 g=mix(vec3(.06,.11,.035),vec3(.24,.26,.1),f);vec2 fi=floor(q*1.6+f*.3);g*=.7+.6*h21(fi);c=mix(c,mix(g,hz,.15+.25*exp(y*14.)),smoothstep(.0,-.05,y));}return c;}
vec3 lunar(vec3 d){vec3 c=vec3(0);for(int l=0;l<3;l++){float s=90.+float(l)*110.;vec3 q=d*s,i=floor(q);float r=h31(i+float(l)*17.);if(r>.976){vec3 o=vec3(h31(i+1.3),h31(i+2.7),h31(i+4.1))*.6+.2;float g=length(q-i-o);c+=mix(vec3(1.,.75,.55),vec3(.65,.8,1.),h31(i+9.))*smoothstep(.13,0.,g)*pow(h31(i+6.),5.)*12.;}}
  vec3 ax=normalize(vec3(.6,.55,.58));float b=dot(d,ax),ba=exp(-b*b*11.);c+=ba*(vec3(.13,.11,.15)*pow(fbm(d*4.+5.,6),2.)*2.2+vec3(.2,.14,.1)*pow(fbm(d*8.,5),3.)*3.);
  vec3 C=normalize(vec3(-.52,.4,-.75))*4.;float R=.62,bb=dot(d,C),q=bb*bb-dot(C,C)+R*R,lim=sqrt(max(dot(C,C)-bb*bb,0.))-R;vec3 at=vec3(.3,.62,1.4); // home, hanging over the rim
  if(q>0.&&bb>0.){vec3 n=normalize(d*(bb-sqrt(q))-C);float day=smoothstep(-.1,.4,dot(n,uSunD));vec3 g=n*2.3+vec3(1.,4.,2.);float la=smoothstep(.5,.54,fbm(g,7)),cl=smoothstep(.47,.7,fbm(n*vec3(3.4,6.,3.4)+fbm(n*5.,4)*1.5,7));vec3 al=mix(vec3(.012,.06,.15),mix(vec3(.06,.1,.035),vec3(.3,.22,.12),fbm(g*2.,4)),la);al=mix(al,vec3(.9),cl);c=al*day*2.6+at*pow(1.-sat(dot(n,-d)),3.)*(day*1.3+.02);}else c+=at*exp(-max(lim,0.)*34.)*(smoothstep(-.4,.6,dot(normalize(d*bb-C),uSunD))*1.1);
  c+=uSunK*smoothstep(.99985,.99993,dot(d,uSunD))*2.+vec3(1.,.95,.88)*pow(sat(dot(d,uSunD)),900.)*7.;float a=atan(d.x,d.z);for(int l=0;l<2;l++){float k=float(l),s=3.+k*3.;float h=.0+(1.-k*.45)*.13*(fbm(vec3(cos(a)*s,sin(a)*s,k*5.+1.),7)-.32);{float w=fbm(vec3(cos(a)*s*6.,d.y*50.,sin(a)*s*6.),5);c=mix(c,vec3(.3,.295,.285)*(.12+1.5*pow(sat(w+.35*cos(a-atan(uSunD.x,uSunD.z)-3.14)),2.)),smoothstep(h+.0025,h-.0025,d.y));}}if(d.y<0.)c=mix(c,vec3(.2,.197,.19)*(.6+.8*fbm(vec3(d.xz/max(-d.y,.02)*.4,1.),6)),smoothstep(0.,-.02,d.y));return c;}
vec3 sky(vec3 d){return SKYFN(d);}`;
const CUBEDIR = `vec3 cdir(int f,vec2 u){u=u*2.-1.;return normalize(f==0?vec3(1,-u.y,-u.x):f==1?vec3(-1,-u.y,u.x):f==2?vec3(u.x,1,u.y):f==3?vec3(u.x,-1,-u.y):f==4?vec3(u.x,-u.y,1):vec3(-u.x,-u.y,-1));}`;
const SKYFN = ['skyhook', 'forge', 'orbit', 'city', 'alpine', 'storm', 'desert', 'smog', 'meadow', 'lunar'];
const skyProgram = k => PROGS['sky' + k] || program('sky' + k, FSQ, SKY + CUBEDIR + `in vec2 uv;uniform int uF;out vec4 o;void main(){o=vec4(min(sky(cdir(uF,uv)),vec3(400.)),1.);}`, '#define SKYFN ' + SKYFN[k]); // compiled when its arena first loads
function buildPrograms(Q) {
  program('bake', FSQ, MATERIALS + `in vec2 uv;uniform int uL;layout(location=0)out vec4 o0;layout(location=1)out vec4 o1;
void main(){vec3 a,b;float r,m,h,r2,m2,hx,hy;surf(uL,uv,a,r,m,h);float e=1./1024.;surf(uL,fract(uv+vec2(e,0.)),b,r2,m2,hx);surf(uL,fract(uv+vec2(0.,e)),b,r2,m2,hy);float k=uL==7?9.:uL==3?4.2:5.;vec2 n=clamp(vec2(h-hx,h-hy)*k*1.6,-1.,1.);o0=vec4(sqrt(sat3(a)),r);o1=vec4(n*.5+.5,m,h);}`.replace('void main', 'vec3 sat3(vec3 v){return clamp(v,0.,1.);}\nvoid main'));
  program('prefilter', FSQ, CUBEDIR + `in vec2 uv;uniform int uF;uniform float uRo;uniform samplerCube tRaw;out vec4 o;
void main(){vec3 N=cdir(uF,uv);if(uRo<.01){o=vec4(textureLod(tRaw,N,0.).rgb,1.);return;}vec3 T=normalize(cross(abs(N.y)<.9?vec3(0,1,0):vec3(1,0,0),N)),B=cross(N,T);vec3 s=vec3(0);float w=0.;float a=uRo*uRo;for(int i=0;i<48;i++){float u=(float(i)+.5)/48.,v=fract(float(i)*.61803399)*6.2831853;float ct=sqrt((1.-u)/(1.+(a*a-1.)*u)),st=sqrt(1.-ct*ct);vec3 H=T*cos(v)*st+B*sin(v)*st+N*ct;vec3 L=2.*dot(N,H)*H-N;float nl=dot(N,L);if(nl>0.){s+=min(textureLod(tRaw,L,2.+uRo*4.).rgb,vec3(30.))*nl;w+=nl;}}o=vec4(s/max(w,.001),1.);}`);
  // ---- path-traced light probes: every probe shoots rays at the arena's boxes ----
  program('gi', FSQ, `in vec2 uv;uniform sampler2D tBoxes;uniform samplerCube tEnv;uniform sampler3D tGiR,tGiG,tGiB;uniform sampler2D tLand;uniform vec4 uLand;uniform int uN,uLay,uSeed,uRays;uniform float uPrev;uniform vec3 uDim; // uLand: half size, lowest, highest, on
layout(location=0)out vec4 oR;layout(location=1)out vec4 oG;layout(location=2)out vec4 oB;
vec4 tb(int b,int k){return texelFetch(tBoxes,ivec2(k,b),0);}
float hit(vec3 o,vec3 d,float tm,bool sh,out int id,out vec3 n){vec3 inv=1./d;id=-1;n=vec3(0,1,0);for(int b=0;b<uN;b++){vec4 lo=tb(b,0),hi=tb(b,1);if(sh&&lo.w>.5)continue;vec3 a=(lo.xyz-o)*inv,c=(hi.xyz-o)*inv;vec3 mn=min(a,c),mx=max(a,c);float t0=max(max(mn.x,mn.y),mn.z),t1=min(min(mx.x,mx.y),mx.z);if(t1<max(t0,0.)||t0>tm)continue;vec4 A=tb(b,2),B=tb(b,3),C=tb(b,4);vec3 cc=vec3(lo.xyz+hi.xyz)*.5,h=vec3(A.w,B.w,C.w),p=o-cc;vec3 lo2=vec3(dot(A.xyz,p),dot(B.xyz,p),dot(C.xyz,p)),ld=vec3(dot(A.xyz,d),dot(B.xyz,d),dot(C.xyz,d));ld+=vec3(1e-6);vec3 iv=1./ld,k=abs(iv)*h,m=-iv*lo2;vec3 q0=m-k,q1=m+k;t0=max(max(q0.x,q0.y),q0.z);t1=min(min(q1.x,q1.y),q1.z);if(t0<t1&&t0>0.&&t0<tm){tm=t0;id=b;vec3 s=-sign(ld)*step(q0.yzx,q0.xyz)*step(q0.zxy,q0.xyz);n=A.xyz*s.x+B.xyz*s.y+C.xyz*s.z;if(sh)return tm;}}return tm;}
vec4 ld(vec2 p){return textureLod(tLand,p/(uLand.x*2.)+.5,0.);}
float land(vec3 o,vec3 d,float tm,out vec3 n){n=vec3(0,1,0);if(uLand.w<.5)return tm;float t=0.;if(o.y>uLand.z){if(d.y>=0.)return tm;t=(uLand.z-o.y)/d.y;}float hs=max(length(d.xz),.05),st=min(1.3/hs,3.),pt=t;for(int i=0;i<60;i++){vec3 p=o+d*t;if(t>=tm||max(abs(p.x),abs(p.z))>uLand.x||(d.y>0.&&p.y>uLand.z))return tm;if(p.y<ld(p.xz).a){float a=pt,b=t;for(int k=0;k<4;k++){float m=(a+b)*.5;vec3 q=o+d*m;if(q.y<ld(q.xz).a)b=m;else a=m;}p=o+d*b;n=normalize(vec3(ld(p.xz-vec2(.5,0)).a-ld(p.xz+vec2(.5,0)).a,1.,ld(p.xz-vec2(0,.5)).a-ld(p.xz+vec2(0,.5)).a));return b;}pt=t;t+=st;st*=1.04;}return tm;}
vec3 irr(vec3 P,vec3 N){vec3 q=((P+N*.9-giO.xyz)/giS.xyz).xzy;vec4 n=vec4(.282095,N*.325735);return max(vec3(dot(textureLod(tGiR,q,0.),n),dot(textureLod(tGiG,q,0.),n),dot(textureLod(tGiB,q,0.),n)),0.);}
void main(){vec3 g=vec3(uv.x,(float(uLay)+.5)/uDim.y,uv.y);vec3 P=giO.xyz+g*giS.xyz;
  for(int it=0;it<2;it++)for(int b=0;b<uN;b++){vec4 lo=tb(b,0),hi=tb(b,1);if(any(lessThan(P,lo.xyz))||any(greaterThan(P,hi.xyz)))continue;vec4 A=tb(b,2),B=tb(b,3),C=tb(b,4);vec3 p=P-(lo.xyz+hi.xyz)*.5,l=vec3(dot(A.xyz,p),dot(B.xyz,p),dot(C.xyz,p)),h=vec3(A.w,B.w,C.w),d=h-abs(l);if(min(d.x,min(d.y,d.z))<0.)continue;vec3 s=sign(l+1e-5);if(d.y<=d.x&&d.y<=d.z)P+=B.xyz*s.y*(d.y+.12);else if(d.x<d.z)P+=A.xyz*s.x*(d.x+.12);else P+=C.xyz*s.z*(d.z+.12);}
  if(uLand.w>.5&&max(abs(P.x),abs(P.z))<uLand.x)P.y=max(P.y,ld(P.xz).a+.3);
  vec4 R=vec4(0),G=vec4(0),Bl=vec4(0);
  for(int r=0;r<uRays;r++){vec2 x=h22(gl_FragCoord.xy*vec2(1.3,1.7)+float(uSeed*uRays+r)*vec2(7.13,3.71)+float(uLay)*13.7);float z=x.x*2.-1.,a=x.y*6.2831853,q=sqrt(1.-z*z);vec3 d=vec3(q*cos(a),z,q*sin(a));int id;vec3 n;float t=hit(P,d,400.,false,id,n);vec3 L,n2;float t2=land(P,d,t,n2);bool gd=t2<t;if(gd){t=t2;n=n2;}
    if(id<0&&!gd)L=min(textureLod(tEnv,d,3.).rgb*sunC.w,vec3(14.));else{vec4 al,em=vec4(0);vec3 H=P+d*t+n*.03;if(gd){al=ld(H.xz);H.y+=.06;}else{al=tb(id,5);em=tb(id,6);}L=em.rgb;float nl=dot(n,sun.xyz);vec3 E=irr(H,n)*uPrev;if(nl>0.&&sun.w>.5){int k;vec3 m;hit(H,sun.xyz,300.,true,k,m);if(k<0&&land(H+n*.15,sun.xyz,120.,m)>=120.)E+=sunC.rgb*nl/PI;}
      for(int i=0;i<int(ln.y);i++){vec4 p=LT[i*2];vec3 e=p.xyz-H;float q2=dot(e,e);if(q2>p.w*p.w)continue;float w=1.-q2*q2/(p.w*p.w*p.w*p.w);E+=LT[i*2+1].rgb*max(dot(n,normalize(e)),0.)*w*w/(q2+.35)/PI;}
      L+=al.rgb*E;}
    vec4 Y=vec4(.282095,.488603*d)*12.566371;R+=L.r*Y;G+=L.g*Y;Bl+=L.b*Y;}
  float k=1./float(uRays);oR=R*k;oG=G*k;oB=Bl*k;}`);
  // ---- geometry ----
  const GVS = `in vec3 aP;in vec3 aN;in vec2 aU;in vec4 aM;in vec4 aC;
#ifdef INST
in vec4 iP,iQ,iPp,iPq,iC,iS;
#endif
out vec3 vW,vN,vC;out vec2 vU;out vec4 vA,vB,vX;flat out vec4 vM;
void main(){vec3 w,p,n;vM=aM;vU=aU;vC=aC.rgb;vX=vec4(0);
#ifdef INST
vec3 l=aP*iS.xyz;w=iP.xyz+qrot(iQ,l);p=iPp.xyz+qrot(iPq,l);n=qrot(iQ,aN/max(iS.xyz,vec3(.001)));if(aM.y>.5&&aM.y<2.5)vC=iC.rgb;vX=vec4(iP.w,iPp.w,iS.w,iC.w);
#else
w=aP;p=aP;n=aN;
#endif
vW=w;vN=normalize(n);vA=VPn*vec4(w,1.);vB=PVP*vec4(p,1.);gl_Position=VP*vec4(w,1.);}`;
  const GFS = NOISE + `in vec3 vW,vN,vC;in vec2 vU;in vec4 vA,vB,vX;flat in vec4 vM;uniform sampler2DArray tA,tB;uniform sampler2D tNoise;
layout(location=0)out vec4 o0;layout(location=1)out vec4 o1;layout(location=2)out vec4 o2;layout(location=3)out vec2 o3;
void main(){int L=int(vM.x+.5);vec3 N=normalize(vN);vec2 u=vU;float ro,me;vec3 al,em=vec3(0);vec2 v=(vA.xy/vA.w-vB.xy/vB.w)*.5;o3=v;
if(L==21){ // a city: lit windows on the walls, streets and traffic on the ground
  if(abs(N.y)<.5){vec2 cs=vec2(2.4,3.3),q=vU/cs,id=floor(q),f=fract(q),w=fwidth(q);float sd=h21(id+floor(vC.xy*91.)),fl=h21(vec2(id.y,vC.z*53.));float on=step(.6+.3*vC.x*fl,sd);float m=smoothstep(.1,.1+w.x*1.5+.02,f.x)*smoothstep(.9,.9-w.x*1.5-.02,f.x)*smoothstep(.22,.22+w.y*1.5+.02,f.y)*smoothstep(.84,.84-w.y*1.5-.02,f.y);float far=smoothstep(.35,1.,max(w.x,w.y));vec3 c=sd>.93?vec3(.55,.8,1.):sd>.86?vec3(1.,.42,.62):vec3(1.,.72,.4);float br=.35+1.5*fract(sd*37.);em=mix(c*on*m*br,vec3(1.,.74,.5)*.06,far)*1.25;al=mix(vec3(.05,.055,.07),vec3(.02),m);ro=mix(.55,.08,m);me=0.;}
  else{vec2 q=vW.xz/34.,f=abs(fract(q)-.5);float r=min(f.x,f.y);float road=smoothstep(.09,.07,r);vec2 along=f.x<f.y?vW.zx:vW.xz;float ln=floor((f.x<f.y?fract(q.x)-.5:fract(q.y)-.5)*30.);float t=fract(along.x*.045+cam.w*.11*(ln>=0.?1.:-1.)+h11(ln+floor(f.x<f.y?q.x:q.y)*7.));em=road*(ln>=0.?vec3(4.,3.4,2.4):vec3(4.,.35,.2))*smoothstep(.12,.0,abs(t-.5))*.8+vec3(1.,.5,.2)*road*.16;em+=(1.-road)*vec3(.03,.022,.045)*step(.7,h21(floor(q*14.)));al=vec3(.03);ro=.7;me=0.;}}
else if(L==22){ // storm sea
  vec2 q=vW.xz*.02;float t=cam.w*.035;vec2 a=texture(tNoise,q+vec2(t,t*.6)).rg-.5,b=texture(tNoise,q*2.7-vec2(t*1.6,-t)).rg-.5,c=texture(tNoise,q*8.1+vec2(-t*2.,t*2.6)).rg-.5;vec2 g=a*1.5+b*.85+c*.4;N=normalize(vec3(g.x,1.,g.y));float cr=texture(tNoise,q*1.4+vec2(t,t*.6)).r*.6+texture(tNoise,q*4.3-vec2(t)).b*.45;float fo=smoothstep(.66,.8,cr)*smoothstep(.3,.7,texture(tNoise,q*15.+t).r);al=mix(vec3(.008,.03,.034),vec3(.5,.55,.55),fo);ro=mix(.1,.7,fo);me=0.;}
else if(L==20){ // molten metal
  vec2 q=vW.xz*.11;if(abs(N.y)<.5)q=vec2(vW.x+vW.z,vW.y*.6+cam.w*1.1)*.16;float t=cam.w*.05;vec2 wv=vec2(texture(tNoise,q*.31+t*.4).r,texture(tNoise,q*.27-t*.3).g)-.5;float a=texture(tNoise,q*.5+wv*.55+vec2(t*.3,0.)).r,b=texture(tNoise,q*1.3-wv*.7+vec2(0.,t*.5)).g;float c=smoothstep(.34,.7,a*.65+b*.4);float cr=smoothstep(.0,.35,abs(a-b));vec3 hot=mix(vec3(3.4,.4,.03),vec3(17.,6.2,1.3),pow(1.-c,2.2));em=mix(hot,vec3(.42,.03,.005),c*cr)*vC.r*1.0;al=vec3(.03);ro=mix(.35,.85,c);me=0.;N=normalize(N+vec3(wv.x,0.,wv.y)*.35);}
else{ 
#ifndef INST
if(vM.y>6.5&&vM.y<7.5)u.x-=cam.w*4.*vC.r*.294;
#endif
vec4 a=texture(tA,vec3(u,float(L))),b=texture(tB,vec3(u,float(L)));al=a.rgb*a.rgb;ro=a.a;me=b.b;vec2 n=(b.xy*2.-1.);
  // tangent frame from derivatives
  vec3 dp1=dFdx(vW),dp2=dFdy(vW);vec2 d1=dFdx(u),d2=dFdy(u);vec3 q2=cross(dp2,N),q1=cross(N,dp1);vec3 T=q2*d1.x+q1*d2.x,B=q2*d1.y+q1*d2.y;float iv=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-20));vec3 Ng=N;N=normalize(N+(T*n.x+B*n.y)*iv*.9);
  float mac=texture(tNoise,(abs(Ng.y)>.5?vW.xz:vec2(vW.x+vW.z,vW.y))*.021).r;
#ifdef INST
  if(vM.y>.5&&vM.y<1.5)al*=mix(vC*1.15,vec3(1.),step(.5,me)*.85);al=mix(al,vec3(.018,.016,.015),sat(vX.y*1.25-.3+texture(tNoise,u*1.7+vX.w).r*.5*vX.y)*.86*step(.02,vX.y));ro=mix(ro,.85,vX.y*.5);
  float dust=smoothstep(.55,.95,texture(tNoise,u*.8+vX.w*3.).g+(-Ng.y*.25));al=mix(al,vec3(.13,.115,.1),dust*.35);
#else
  if(vM.y>6.5&&vM.y<7.5){float x=vU.x*3.4-cam.w*4.,z=fract(vU.y+.5)-.5;float ch=step(.72,fract(x/3.+abs(z)*1.6))*step(abs(z),.36);al=mix(al*1.6,vec3(.75,.42,.05),ch*.85);ro=mix(ro,.6,ch);}else if(vM.y>7.5){ // sculpted ground: vM.w picks the finish
    int F=int(vM.w+.5);float sl=1.-Ng.y,d1=texture(tNoise,vW.xz*.13).g,d2=texture(tNoise,vW.xz*.047+.3).b;vec3 a3=texture(tA,vec3(u*.31+.17,float(L))).rgb;a3*=a3;float lum3=dot(a3,vec3(.33));
    if(F==3){float w=smoothstep(.022,.06,sl+(d1-.5)*.03+(d2-.5)*.02);vec4 e=texture(tA,vec3(vW.xz*.21,12.)),g=texture(tB,vec3(vW.xz*.21,12.));w=sat(w+(g.a-b.a)*w*(1.-w)*3.);al=mix(al*mix(.6,1.5,d2)*(.55+4.5*lum3),e.rgb*e.rgb,w);ro=mix(ro,e.a,w);N=normalize(N+vec3(g.x*2.-1.,0.,g.y*2.-1.)*w*.5);al*=vC;}
    else if(F==1){float ba=smoothstep(.5,.78,b.a*.35+d1*.45+d2*.4);vec3 raw=al;float k=dot(al,vec3(.33))*1.5;al=mix(vC*vC*k,raw,ba*.8);ro=mix(ro-.12,ro,ba);if(sl>.02){float y=vW.y+.5,w2=fwidth(y),f=abs(fract(y)-.5),l=smoothstep(.055+w2,.055,f)*smoothstep(1.4,.35,w2);al=mix(al,vec3(.8,.79,.74),l*(1.-ba*.85));}}
    else if(F==2){al*=vC*mix(.62,.95,d2)*(.6+.4*lum3/.5);float w=smoothstep(.025,.06,sl+(d1-.5)*.02);if(w>0.){vec4 e=texture(tA,vec3(vW.xz*.2,12.));al=mix(al,e.rgb*e.rgb*vec3(1.15,.95,.8),w);ro=mix(ro,e.a,w);}} // cut lanes are rubble, so a slope shows from far off
    else al*=vC*mix(.75,1.25,d2)*mix(.8,1.15,d1);
  }else al*=vC*mix(.72,1.22,mac);
  if(vM.y>5.5&&vM.y<6.5&&Ng.y>.5){float sn=smoothstep(.35,.6,texture(tNoise,vW.xz*.06).r+Ng.y*.2-.1);al=mix(al,vec3(.82,.86,.9),sn*.6);ro=mix(ro,.7,sn*.6);}
  if(wet.x>0.&&Ng.y>(vM.y>7.5?.995:.8)&&L!=5&&(L<8||vM.y>7.5)){float pd=smoothstep(.5,.62,texture(tNoise,vW.xz*.034+3.).g*.7+texture(tNoise,vW.xz*.11).r*.35+(b.a<.35?.1:0.));pd*=wet.x;al*=mix(1.,.55,pd);ro=mix(ro,.035,pd);me*=1.-pd;N=normalize(mix(N,Ng,pd*.97));}
#endif
  if(vM.z>.5){float g=vM.z/6.;
#ifdef INST
    if(vM.y>2.5)g*=.02+vX.z*3.2;
#endif
    em=vC*vC*g;al*=.2;ro=.4;}}
#ifdef INST
em+=vC*vX.x*(.25+.6*pow(1.-abs(dot(N,normalize(cam.xyz-vW))),2.))*(.6+.4*sin(cam.w*22.+vW.y*7.));
#endif
o0=vec4(sqrt(clamp(al,0.,1.)),me);o1=vec4(octE(N),clamp(ro,.03,1.),1.);o2=vec4(em,0.);}`;
  program('gWorld', GVS, GFS); program('gInst', GVS, GFS, '#define INST');
  // ---- turf: tufts on a grid that travels with the camera, planted on the ground texture ----
  program('grass', `uniform highp sampler2D tLand;uniform highp sampler2D tNoise;uniform vec4 uLand;uniform vec4 uG;out vec4 vA,vB;out vec3 vN,vC;out vec3 vW;void main(){int G=int(uG.x);float s=uG.y;vec2 c=floor(cam.xz/s)-float(G)*.5+vec2(float(gl_InstanceID%G),float(gl_InstanceID/G));vec2 h=h22(mod(c,997.)+.5);vec2 p=(c+h)*s;vec4 L=textureLod(tLand,p/(uLand.x*2.)+.5,0.);vec2 e=vec2(.6,0.);float hx=textureLod(tLand,(p+e.xy)/(uLand.x*2.)+.5,0.).a-textureLod(tLand,(p-e.xy)/(uLand.x*2.)+.5,0.).a,hz=textureLod(tLand,(p+e.yx)/(uLand.x*2.)+.5,0.).a-textureLod(tLand,(p-e.yx)/(uLand.x*2.)+.5,0.).a;
float d=length(vec3(p.x,L.a,p.y)-cam.xyz),R=uG.x*s*.5,sl=length(vec2(hx,hz))/1.2;float n=textureLod(tNoise,p*.047+.3,0.).b;float k=smoothstep(R,R*.6,d)*step(.0005,L.r)*step(max(abs(p.x),abs(p.y)),uLand.x-.5)*smoothstep(.62,.36,sl+(n-.5)*.3)*(.55+.9*n);int b=gl_VertexID/3,v=gl_VertexID%3;float a=h.x*6.28+float(b)*1.7,hh=(.16+.2*fract(h.y*7.+float(b)*.37))*k;vec2 dr=vec2(cos(a),sin(a)),sd=vec2(-dr.y,dr.x);float w=sin(cam.w*2.1+p.x*.35+p.y*.21)*.05+uG.z*.06;vec3 P=vec3(p.x,L.a-.02,p.y);P.xz+=dr*.07;if(v<2)P.xz+=sd*(v==0?-1.:1.)*(.016+.0011*d);else{P.y+=hh;P.xz+=dr*hh*(.35+.5*h.y)+vec2(w,w*.6)*hh*4.;}if(k<.05)P=vec3(0.,-900.,0.);
vN=normalize(vec3(-hx,1.2,-hz)+vec3(dr.x,0.,dr.y)*.45);float t=v<2?0.:1.;vC=mix(vec3(.03,.062,.012),mix(vec3(.16,.25,.045),vec3(.34,.33,.11),smoothstep(.45,.75,n+h.x*.25)),t);vW=P;vA=VPn*vec4(P,1.);vB=PVP*vec4(P,1.);gl_Position=VP*vec4(P,1.);}`,
    `in vec4 vA,vB;in vec3 vN,vC,vW;layout(location=0)out vec4 o0;layout(location=1)out vec4 o1;layout(location=2)out vec4 o2;layout(location=3)out vec2 o3;void main(){o3=(vA.xy/vA.w-vB.xy/vB.w)*.5;o0=vec4(sqrt(vC),0.);o1=vec4(octE(normalize(vN)),.7,1.);o2=vec4(0);}`);
  const SVS = `in vec3 aP;
#ifdef INST
in vec4 iP,iQ,iS;
#endif
uniform mat4 uM;void main(){vec3 w=aP;
#ifdef INST
w=iP.xyz+qrot(iQ,aP*iS.xyz);
#endif
gl_Position=uM*vec4(w,1.);gl_Position.z=max(gl_Position.z,-gl_Position.w);}`;
  program('sWorld', SVS, `void main(){}`); program('sInst', SVS, `void main(){}`, '#define INST');
  program('lin', FSQ, `in vec2 uv;uniform sampler2D tX;out float o;void main(){float d=texelFetch(tX,ivec2(gl_FragCoord.xy),0).r;float n=fw.w,f=casc.w>0.?2400.:2400.;o=n*f/(f-d*(f-n));}`);
  // ---- decals: scorch, cooling glow, track marks ----
  program('decal', `in vec3 aP;in vec4 iP,iQ,iC,iS;flat out vec4 vP,vQ,vC,vS;void main(){vP=iP;vQ=iQ;vC=iC;vS=iS;gl_Position=VP*vec4(iP.xyz+qrot(iQ,aP*iS.xyz*2.),1.);}`,
    `flat in vec4 vP,vQ,vC,vS;uniform sampler2D tLin,tG1,tNoise;layout(location=0)out vec4 o0;layout(location=1)out vec4 o2;
void main(){vec2 uv=gl_FragCoord.xy*res.zw;vec3 P=cam.xyz+vray(uv)*texelFetch(tLin,ivec2(gl_FragCoord.xy),0).r;vec4 qi=vec4(-vQ.xyz,vQ.w);vec3 l=qrot(qi,P-vP.xyz)/vS.xyz;if(any(greaterThan(abs(l),vec3(1.))))discard;vec3 N=octD(texelFetch(tG1,ivec2(gl_FragCoord.xy),0).xy);if(dot(N,qrot(vQ,vec3(0,1,0)))<.35)discard;float a;vec3 e=vec3(0),c=vec3(.015);
if(vC.w<.5){float r=length(l.xz),n=texture(tNoise,l.xz*.35+vP.xz*.13).r,an=texture(tNoise,vec2(atan(l.x,l.z)*.7,vP.x)).g;a=smoothstep(1.,.15,r+(n-.5)*.5+(an-.5)*.4)*.68*vC.x;float h=smoothstep(.55,.0,r+(n-.5)*.55);e=mix(vec3(1.6,.22,.02),vec3(7.,4.2,2.2),h*vC.y)*h*vC.y*vC.y*3.;}
else{float b=step(.42,fract(l.z*6.+.2));a=smoothstep(1.,.7,abs(l.x))*b*.42*vC.x*smoothstep(1.,.8,abs(l.z));}
o0=vec4(c*a,a);o2=vec4(e,0.);}`);
  // ---- ambient occlusion ----
  program('ao', FSQ, `in vec2 uv;uniform sampler2D tLin,tG1;out float o;void main(){float z=textureLod(tLin,uv,0.).r;if(z>400.){o=1.;return;}vec3 P=cam.xyz+vray(uv)*z,N=octD(textureLod(tG1,uv,0.).xy);float R=1.15,r=R/z/rt.w*.5;r=min(r,.18);float n=ign(gl_FragCoord.xy+mod(jit.z,8.)*5.3),s=0.;const int K=${Q.aoTaps};for(int i=0;i<K;i++){float a=(float(i)+n)*2.399963,l=(float(i)+.5)/float(K);vec2 q=uv+vec2(cos(a),sin(a)*res.x/res.y)*r*l;float z2=textureLod(tLin,q,0.).r;vec3 v=cam.xyz+vray(q)*z2-P;float d2=dot(v,v),dn=dot(v,N)-.02*(1.+z*.02);s+=max(0.,dn)/(d2+.06)*smoothstep(R*R*1.8,0.,d2)*.62;}o=sat(1.-s*2.3/float(K)*2.2);o*=o;}`);
  program('aoBlur', FSQ, `in vec2 uv;uniform sampler2D tX,tLin;out float o;void main(){vec2 t=1./vec2(textureSize(tX,0));float z=textureLod(tLin,uv,0.).r,s=0.,w=0.;for(int y=-2;y<2;y++)for(int x=-2;x<2;x++){vec2 q=uv+(vec2(x,y)+.5)*t;float k=exp(-abs(textureLod(tLin,q,0.).r-z)*3./(1.+z*.05));s+=textureLod(tX,q,0.).r*k;w+=k;}o=s/max(w,1e-4);}`);
  // ---- deferred lighting ----
  program('light', FSQ, LIGHT + `in vec2 uv;uniform sampler2D tG0,tG1,tG2,tLin,tAO;uniform samplerCube tRaw;out vec4 o;
void main(){ivec2 px=ivec2(gl_FragCoord.xy);float z=texelFetch(tLin,px,0).r;vec3 R=vray(uv);if(z>1500.){o=vec4(min(textureLod(tRaw,R,0.).rgb,vec3(90.)),1.);return;}vec3 P=cam.xyz+R*z,V=-normalize(R);vec4 a=texelFetch(tG0,px,0),b=texelFetch(tG1,px,0);vec3 al=a.rgb*a.rgb,N=octD(b.xy);float ro=b.z,me=a.a;vec3 f0=mix(vec3(.04),al,me);float n=ign(gl_FragCoord.xy+mod(jit.z,16.)*5.588);
#if AO
float ao=textureLod(tAO,uv,0.).r;
#else
float ao=1.;
#endif
vec3 c=texelFetch(tG2,px,0).rgb;float nl=dot(N,sun.xyz);
if(nl>0.){float s=shadowS(P,N,z,n,${Q.pcf});
#if CONTACT
  if(s>.01&&z<60.){float st=.05+z*.006;for(int i=0;i<8;i++){vec3 q=P+N*.02+sun.xyz*st*(float(i)+n);vec4 k=VP*vec4(q,1.);vec2 u=k.xy/k.w*.5+.5;float dz=k.w-textureLod(tLin,u,0.).r;if(dz>.02&&dz<.35){s*=.15;break;}}}
#endif
  c+=brdf(N,V,sun.xyz,al,f0,max(ro,.05),me)*sunC.rgb*s;}
c+=giDir(P,N,1.1)*al*(1.-me)*ao;c+=lights(P,N,V,al,f0,ro,me)*mix(1.,ao,.5);o=vec4(c,1.);}`, `#define AO ${Q.ao ? 1 : 0}\n#define CONTACT ${Q.contact ? 1 : 0}`);
  // ---- reflections: screen-space rays with the baked sky behind them ----
  program('reflect', FSQ, LIGHT + `in vec2 uv;uniform sampler2D tG0,tG1,tLin,tLit,tAO;out vec4 o;
vec2 envB(float ro,float nv){vec4 r=ro*vec4(-1.,-.0275,-.572,.022)+vec4(1.,.0425,1.04,-.04);float a=min(r.x*r.x,exp2(-9.28*nv))*r.x+r.y;return vec2(-1.04,1.04)*a+r.zw;}
void main(){ivec2 px=ivec2(gl_FragCoord.xy);vec3 c=texelFetch(tLit,px,0).rgb;float z=texelFetch(tLin,px,0).r;if(z>1500.){o=vec4(c,1.);return;}vec3 r0=vray(uv);vec3 P=cam.xyz+r0*z,V=-normalize(r0);vec4 a=texelFetch(tG0,px,0),b=texelFetch(tG1,px,0);vec3 al=a.rgb*a.rgb,N=octD(b.xy);float ro=b.z,me=a.a;vec3 f0=mix(vec3(.04),al,me);float nv=max(dot(N,V),.02);
float n1=ign(gl_FragCoord.xy+mod(jit.z,16.)*5.588),n2=ign(gl_FragCoord.yx+mod(jit.z,16.)*3.71+17.);vec3 H=N;
#if SSR
{float al2=ro*ro*.4;float u=n1*.85;float ct=sqrt((1.-u)/(1.+(al2*al2-1.)*u)),st=sqrt(max(0.,1.-ct*ct)),ph=n2*6.2831853;vec3 T=normalize(cross(abs(N.y)<.9?vec3(0,1,0):vec3(1,0,0),N)),B=cross(N,T);H=normalize(T*cos(ph)*st+B*sin(ph)*st+N*ct);}
#endif
vec3 R=reflect(-V,H);if(dot(R,N)<0.)R=reflect(-V,N);
vec3 env=textureLod(tEnv,R,ro*5.).rgb*sunC.w;vec3 gd=giDir(P,R,1.4);float ei=lum(textureLod(tEnv,R,5.).rgb)*sunC.w;float oc=sat(lum(gd)/max(ei,1e-3)*1.25);vec3 sp=mix(gd*.8,min(env,vec3(40.)),oc*(1.-ro*.35));
#if AO
float ao=textureLod(tAO,uv,0.).r;sp*=mix(ao,1.,sat((1.-ro)*.5));
#endif
#if SSR
if(ro<.62){float t=.12+z*.004,pt=0.;t*=1.+n2*.35;bool h=false;vec2 hu=vec2(0);for(int i=0;i<${Q.ssrSteps};i++){vec3 q=P+N*.02+R*t;vec4 k=VP*vec4(q,1.);if(k.w<.2)break;vec2 u=k.xy/k.w*.5+.5;if(any(lessThan(u,vec2(0.)))||any(greaterThan(u,vec2(1.))))break;float d=k.w-textureLod(tLin,u,0.).r;if(d>0.){if(d<.35+(t-pt)*1.3){float lo=pt,hi=t;for(int j=0;j<5;j++){float m=(lo+hi)*.5;vec4 e=VP*vec4(P+N*.02+R*m,1.);vec2 w=e.xy/e.w*.5+.5;if(e.w>textureLod(tLin,w,0.).r){hi=m;hu=w;}else lo=m;if(j==0)hu=w;}h=true;}else if(d<8.){}if(h)break;}pt=t;t*=${Q.ssrGrow};}
  if(h){vec2 e=smoothstep(vec2(0.),vec2(.09),hu)*smoothstep(vec2(1.),vec2(.91),hu);float w=e.x*e.y*smoothstep(.62,.4,ro);sp=mix(sp,min(textureLod(tLit,hu,0.).rgb,vec3(12.)),w);}}
#endif
vec2 eb=envB(ro,nv);o=vec4(c+sp*(f0*eb.x+eb.y),1.);}`, `#define AO ${Q.ao ? 1 : 0}\n#define SSR ${Q.ssr ? 1 : 0}`);
  // ---- volumetric light ----
  program('fog', FSQ, LIGHT + `in vec2 uv;uniform sampler2D tLin,tNoise;out vec4 o;float hg(float c,float g){return (1.-g*g)/(12.566*pow(1.+g*g-2.*g*c,1.5));}
void main(){float z=textureLod(tLin,uv,0.).r;vec3 R=vray(uv);float rl=length(R);vec3 d=R/rl;float D=min(z*rl,fogC.w);float n=ign(gl_FragCoord.xy+mod(jit.z,16.)*5.588);const int K=${Q.fogSteps};vec3 S=vec3(0);float T=1.;float ph=hg(dot(d,sun.xyz),fog.w)*.7+.3/12.566;float p0=0.;
for(int i=0;i<K;i++){float k=(float(i)+n)/float(K);k*=k*.7+.3;float t=D*k;float s=t-p0;p0=t;vec3 P=cam.xyz+d*t;float de=fog.x*(exp(-max(P.y-fog.y,-6.)*fog.z)+.12);de*=.55+.9*textureLod(tNoise,P.xz*.013+vec2(P.y*.02+cam.w*.004,cam.w*.006),0.).r;float a=1.-exp(-de*s);vec3 L=sunC.rgb*ph*3.*shadow1(P,t/rl)+giAvg(P)*fogC.rgb;S+=T*a*L;T*=1.-a;}
int nl=min(int(ln.x),20);for(int i=0;i<nl;i++){vec4 p=LT[i*2];vec3 q=cam.xyz-p.xyz;float b=dot(d,q),c=dot(q,q),s2=max(c-b*b,.02);if(s2>p.w*p.w)continue;float s=1./sqrt(s2);float I=s*(atan((D+b)*s)-atan(b*s));S+=LT[i*2+1].rgb*I*fog.x*.16*sat(1.-s2/(p.w*p.w));}o=vec4(S,T);}`);
  program('fogUp', FSQ, `in vec2 uv;uniform sampler2D tFog,tLin;out vec4 o;void main(){vec2 t=1./vec2(textureSize(tFog,0));float z=texelFetch(tLin,ivec2(gl_FragCoord.xy),0).r;vec4 s=vec4(0);float w=0.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 q=uv+vec2(x,y)*t;float k=1./(.02+abs(textureLod(tLin,q,0.).r-z)/(z*.05+.1));s+=textureLod(tFog,q,0.)*k;w+=k;}o=s/w;}`);
  // ---- glass rails ----
  program('glass', `in vec3 aP;in vec3 aN;in vec4 iP,iQ,iC,iS;out vec3 vW,vN,vL;flat out vec4 vC,vS;void main(){vL=aP;vec3 w=iP.xyz+qrot(iQ,aP*iS.xyz);vW=w;vN=qrot(iQ,aN);vC=iC;vS=iS;gl_Position=VP*vec4(w,1.);}`,
    LIGHT + `in vec3 vW,vN,vL;flat in vec4 vC,vS;uniform sampler2D tNoise;out vec4 o;void main(){vec3 V=normalize(cam.xyz-vW),N=normalize(vN);if(dot(N,V)<0.)N=-N;float sc=texture(tNoise,vL.zy*vec2(.9,.35)*3.+vC.w).r;N=normalize(N+(sc-.5)*.03);float nv=dot(N,V),fr=.04+.96*pow(1.-nv,5.);vec3 R=reflect(-V,N);vec3 e=min(textureLod(tEnv,R,.6).rgb*sunC.w,vec3(30.));vec3 g=giDir(vW,R,1.4);float oc=sat(lum(g)/max(lum(textureLod(tEnv,R,5.).rgb)*sunC.w,1e-3)*1.25);float s=shadow1(vW,dot(vW-cam.xyz,fw.xyz));vec3 h=normalize(V+sun.xyz);
vec2 q=abs(vL.zy)*2.;float ed=max(smoothstep(1.-.09/vS.z*2.,1.,q.x),smoothstep(1.-.07/vS.y*2.,1.,q.y));vec2 hx=vL.zy*vS.zy*4.2;const vec2 hs=vec2(1.,1.7320508);vec4 hC=floor(vec4(hx,hx-vec2(.5,1.))/hs.xyxy)+.5;vec4 hh=vec4(hx-hC.xy*hs,hx-(hC.zw+.5)*hs);vec2 hp=abs(dot(hh.xy,hh.xy)<dot(hh.zw,hh.zw)?hh.xy:hh.zw);float ln2=smoothstep(.45,.5,max(dot(hp,hs*.5),hp.x));vec3 c=mix(g,e,oc)*fr*1.15+sunC.rgb*s*pow(sat(dot(N,h)),500.)*3.;c+=vC.rgb*(ed*.9+ln2*.05+.012)*(.5+lum(g)*1.6);c+=vC.rgb*ln2*vS.w*2.4;o=vec4(c,mix(.86,.5,ed)*(1.-fr*.6));}`);
  // ---- particles ----
  program('part', `in vec4 iP,iQ,iC,iS;out vec2 vU;out vec3 vW;flat out vec4 vC,vS;flat out vec3 vL;uniform highp sampler3D tGiR,tGiG,tGiB;uniform highp sampler2DArrayShadow tShadow;
void main(){vec2 c=vec2(float(gl_VertexID&1),float((gl_VertexID>>1)&1))*2.-1.;vec3 P=iP.xyz,d=iQ.xyz;float s=iP.w;vec3 ax,ay;float sp=length(d);if(sp>.0001){vec3 v=normalize(P-cam.xyz);ay=d/sp;ax=normalize(cross(v,ay));P+=ay*c.y*max(sp,s)+ax*c.x*s;}else{float a=iQ.w;ax=rt.xyz*cos(a)+up.xyz*sin(a);ay=up.xyz*cos(a)-rt.xyz*sin(a);if(iS.x>4.5&&iS.x<5.5){ax=vec3(cos(a),0,sin(a));ay=vec3(-sin(a),0,cos(a));}P+=(ax*c.x+ay*c.y)*s;}
vU=c;vW=P;vC=iC;vS=iS;vL=vec3(0);if(iS.z>.5){vec3 q=((iP.xyz-giO.xyz)/giS.xyz).xzy;vL=max(vec3(textureLod(tGiR,q,0.).x,textureLod(tGiG,q,0.).x,textureLod(tGiB,q,0.).x),0.)*.282095*giO.w*1.2;float z=dot(iP.xyz-cam.xyz,fw.xyz);int k=z<casc.x?0:z<casc.y?1:2;vec4 m=SM[k]*vec4(iP.xyz,1.);float sh=sun.w>.5?texture(tShadow,vec4(m.xy*.5+.5,float(k),m.z*.5+.5)):1.;vL+=sunC.rgb*.16*sh;for(int i=0;i<min(int(ln.x),12);i++){vec3 e=LT[i*2].xyz-iP.xyz;float q2=dot(e,e);vL+=LT[i*2+1].rgb*.06/(q2+1.)*sat(1.-q2/(LT[i*2].w*LT[i*2].w));}}
gl_Position=VP*vec4(P,1.);}`,
    `in vec2 vU;in vec3 vW;flat in vec4 vC,vS;flat in vec3 vL;uniform sampler2D tLin,tNoise;out vec4 o;void main(){int T=int(vS.x+.5);float r=length(vU),a=0.;vec3 c=vC.rgb;float z=dot(vW-cam.xyz,fw.xyz),zs=texelFetch(tLin,ivec2(gl_FragCoord.xy),0).r;float sf=sat((zs-z)/max(vS.y,.02));
if(T==0){vec2 q=vU*.23+vec2(vS.w*7.3,vS.w*3.1);float n=texture(tNoise,q).r*.6+texture(tNoise,q*2.3+.4).g*.4;float e=1.-r;a=smoothstep(0.,.42,e+(n-.62)*1.25)*vC.a;float sh=texture(tNoise,q+vec2(.03,.05)).r-texture(tNoise,q-vec2(.03,.05)).r;c*=vL*(1.+sh*1.8);a*=sf;o=vec4(c*a,a);return;} // smoke
if(T==1){a=sat(1.-r);a=a*a*a*vC.a;o=vec4(c*a*sf,0.);return;} // glow
if(T==2){float x=abs(vU.x),y=vU.y*.5+.5;a=pow(sat(1.-x),2.)*smoothstep(0.,.25,1.-abs(vU.y))*mix(.15,1.,y);o=vec4(c*a*vC.a*sf,0.);return;} // spark
if(T==3){vec2 q=vU*.3+vec2(vS.w*5.,vS.w*2.-cam.w*.4);float n=texture(tNoise,q).r;a=smoothstep(.0,.55,1.-r+(n-.6)*1.3)*vC.a;vec3 h=mix(c*.35,c*1.6+vec3(.25),pow(sat(1.-r*1.1),1.5));o=vec4(h*a*sf,a*.25*sf);return;} // plasma
if(T==4||T==5){float w=vS.z>1.5?.09:.11;a=smoothstep(w,0.,abs(r-.86));a*=a*vC.a;a*=.6+.8*texture(tNoise,vec2(atan(vU.x,vU.y)*.5,vS.w)).r;o=vec4(c*a*sf,0.);return;} // rings
o=vec4(0);}`);
  // ---- weather: rain, snow, embers and dust in a box that travels with the camera ----
  program('weather', `uniform vec4 uW,uK;flat out vec4 vK;out vec2 vU;void main(){float i=float(gl_InstanceID);vec3 h=vec3(h11(i*1.71+.3),h11(i*2.33+7.1),h11(i*3.17+13.7));vec3 B=uW.z<.5?vec3(30.,20.,30.):vec3(38.,24.,38.);float s=.8+.45*h.z;vec3 v=vec3(uW.x,-uW.w,uW.y)*s;vec3 p=h*B+v*cam.w;if(uW.z>.5)p+=vec3(sin(cam.w*(.6+h.x)+i),sin(cam.w*.7+i*1.3)*.4,cos(cam.w*(.5+h.y)+i*2.))*(uW.z>1.5?1.5:.8);p=mod(p-cam.xyz,B)-.5*B;vec3 P=cam.xyz+p,ax,ay;float d=length(p);vec2 c=vec2(float(gl_VertexID&1),float((gl_VertexID>>1)&1))*2.-1.;
if(uW.z<.5){ay=normalize(v);ax=normalize(cross(p,ay))*(.006+d*.0007);ay*=.42;}else{ax=rt.xyz*uK.w*(.5+h.x);ay=up.xyz*uK.w*(.5+h.x);}vU=c;vK=vec4(uK.rgb,smoothstep(.5*B.x,.3*B.x,d)*smoothstep(.6,2.2,d));if(uW.z>1.5)vK.rgb*=.5+.5*sin(cam.w*(3.+h.y*4.)+i);gl_Position=VP*vec4(P+ax*c.x+ay*c.y,1.);}`,
    `flat in vec4 vK;in vec2 vU;uniform vec4 uW;out vec4 o;void main(){float a=uW.z<.5?(1.-abs(vU.x))*(1.-vU.y*vU.y)*.32:smoothstep(1.,.3,length(vU))*.8;a*=vK.a;o=vec4(vK.rgb*a,uW.z>1.5?0.:a*(uW.z<.5?.4:.9));}`);
  // ---- shockwaves and heat haze bend the picture ----
  program('warp', `in vec4 iP,iQ,iC,iS;out vec2 vU;flat out vec4 vC;out vec3 vW;void main(){vec2 c=vec2(float(gl_VertexID&1),float((gl_VertexID>>1)&1))*2.-1.;vU=c;vC=iC;vec3 P=iP.xyz+(rt.xyz*c.x+up.xyz*c.y)*iP.w;vW=P;gl_Position=VP*vec4(P,1.);}`,
    `in vec2 vU;in vec3 vW;flat in vec4 vC;uniform sampler2D tLin,tNoise;out vec4 o;void main(){float r=length(vU);if(r>1.)discard;float z=dot(vW-cam.xyz,fw.xyz);vec2 uv=gl_FragCoord.xy/vec2(textureSize(tLin,0))*2.;if(textureLod(tLin,uv,0.).r<z-1.5)discard;vec2 d=r>.001?vU/r:vec2(0);float s;if(vC.w<.5){float w=vC.y;s=(smoothstep(w,0.,abs(r-(1.-w)))-.35*smoothstep(w*1.4,0.,abs(r-(1.-w*2.2))))*vC.x;}else{vec2 n=texture(tNoise,vU*.3+vec2(vC.z,-cam.w*.9)).rg-.5;d=n*2.;s=vC.x*smoothstep(1.,.2,r);}s/=max(z*.12,1.);o=vec4(d*s,0.,s);}`);
  // ---- temporal anti-aliasing ----
  program('taa', FSQ, `in vec2 uv;uniform sampler2D tX,tHist,tVel,tLin;uniform float uReset;out vec4 o;vec3 tm(vec3 c){return c/(1.+lum(c));}vec3 im(vec3 c){return c/max(1.-lum(c),.004);}vec3 yc(vec3 c){return vec3(dot(c,vec3(.25,.5,.25)),dot(c,vec3(.5,0.,-.5)),dot(c,vec3(-.25,.5,-.25)));}vec3 rgb(vec3 c){float t=c.x-c.z;return vec3(t+c.y,c.x+c.z,t-c.y);}
vec3 hist(vec2 u){vec2 sz=res.xy,p=u*sz,c=floor(p-.5)+.5,f=p-c,f2=f*f,f3=f2*f;vec2 w0=-.5*f3+f2-.5*f,w1=1.5*f3-2.5*f2+1.,w3=.5*f3-.5*f2,w2=1.-w0-w1-w3,w12=w1+w2;vec2 a=(c-1.)/sz,b=(c+w2/w12)/sz,d=(c+2.)/sz;vec4 s=vec4(textureLod(tHist,vec2(b.x,a.y),0.).rgb,1.)*w12.x*w0.y+vec4(textureLod(tHist,vec2(a.x,b.y),0.).rgb,1.)*w0.x*w12.y+vec4(textureLod(tHist,b,0.).rgb,1.)*w12.x*w12.y+vec4(textureLod(tHist,vec2(d.x,b.y),0.).rgb,1.)*w3.x*w12.y+vec4(textureLod(tHist,vec2(b.x,d.y),0.).rgb,1.)*w12.x*w3.y;return max(s.rgb/s.a,0.);}
void main(){ivec2 p=ivec2(gl_FragCoord.xy);vec3 c=texelFetch(tX,p,0).rgb;vec3 m=vec3(0),s=vec3(0);float bz=1e9;ivec2 bp=p;ivec2 mx=ivec2(res.xy)-1;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ivec2 q=clamp(p+ivec2(x,y),ivec2(0),mx);vec3 k=yc(tm(texelFetch(tX,q,0).rgb));m+=k;s+=k*k;float z=texelFetch(tLin,q,0).r;if(z<bz){bz=z;bp=q;}}
vec2 v;if(bz>1500.){vec4 a=VPn*vec4(cam.xyz+vray(uv)*1500.,1.),b=PVP*vec4(cam.xyz+vray(uv)*1500.,1.);v=(a.xy/a.w-b.xy/b.w)*.5;}else v=texelFetch(tVel,bp,0).rg;vec2 h=uv-v;vec3 cc=tm(c);if(uReset>.5||any(lessThan(h,vec2(0)))||any(greaterThan(h,vec2(1)))){o=vec4(c,1.);return;}
m/=9.;s=sqrt(max(s/9.-m*m,0.));float mv=length(v*res.xy);float g=mix(1.25,.9,sat(mv*.05));vec3 H=yc(tm(hist(h)));vec3 d=H-m,e=abs(d)/max(s*g,vec3(1e-4));float k=max(e.x,max(e.y,e.z));if(k>1.)H=m+d/k;float a=mix(.075,.16,sat(mv*.03));o=vec4(im(mix(rgb(H),cc,a)),1.);if(any(isnan(o))||any(isinf(o)))o=vec4(c,1.);}`);
  program('mblur', FSQ, `in vec2 uv;uniform sampler2D tX,tVel,tLin;uniform float uK;out vec4 o;void main(){vec2 v=texelFetch(tVel,ivec2(gl_FragCoord.xy),0).rg*uK;for(int i=0;i<4;i++){vec2 q=uv+(vec2(i&1,i>>1)-.5)*14.*res.zw;vec2 w=textureLod(tVel,q,0.).rg*uK;if(dot(w,w)>dot(v,v)*1.5&&textureLod(tLin,q,0.).r<textureLod(tLin,uv,0.).r)v=w;}float l=length(v*res.xy);vec3 c=textureLod(tX,uv,0.).rgb;if(l<1.){o=vec4(c,1.);return;}v*=min(1.,28./l);float n=ign(gl_FragCoord.xy)-.5;vec3 s=c;float t=1.;for(int i=0;i<9;i++){float k=(float(i)+n+.5)/9.-.5;vec2 q=uv+v*k;s+=textureLod(tX,q,0.).rgb;t+=1.;}o=vec4(s/t,1.);}`);
  program('down', FSQ, `in vec2 uv;uniform sampler2D tX;uniform float uFirst;out vec4 o;void main(){vec2 t=1./vec2(textureSize(tX,0));vec3 a=textureLod(tX,uv,0.).rgb*4.;for(int i=0;i<4;i++){vec2 d=vec2(i&1,i>>1)*2.-1.;a+=textureLod(tX,uv+d*t,0.).rgb*2.;a+=textureLod(tX,uv+d*t*vec2(2.,0.)*(i<2?1.:0.)+d*t*vec2(0.,2.)*(i<2?0.:1.),0.).rgb;}a/=16.;if(uFirst>.5){float l=lum(a);a*=min(1.,28./max(l,.001));a*=smoothstep(.0,2.2,l)*.8+.2;}o=vec4(max(a,0.),1.);}`);
  program('upb', FSQ, `in vec2 uv;uniform sampler2D tX;uniform float uK;out vec4 o;void main(){vec2 t=1./vec2(textureSize(tX,0));vec3 a=textureLod(tX,uv,0.).rgb*4.;for(int i=0;i<4;i++){vec2 d=vec2(i&1,i>>1)*2.-1.;a+=textureLod(tX,uv+d*t,0.).rgb;a+=textureLod(tX,uv+(i<2?vec2(d.x,0.):vec2(0.,d.x))*t,0.).rgb*2.;}o=vec4(a/16.*uK,1.);}`);
  program('final', FSQ, `in vec2 uv;uniform sampler2D tX,tBloom,tDist;uniform vec4 uG,uTint,uFlash;uniform vec2 uOut;out vec4 o;
vec3 aces(vec3 v){v=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*v;vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.432951)+.238081;return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(a/b),0.,1.);}
void main(){vec4 w=textureLod(tDist,uv,0.);vec2 d=w.xy*.12;vec2 c=uv-.5;float r2=dot(c,c);vec2 u=clamp(uv-d,.001,.999);float ca=(.0011+uG.z*.0028)*r2*3.+abs(w.a)*.012;vec3 x=vec3(textureLod(tX,u+c*ca,0.).r,textureLod(tX,u,0.).g,textureLod(tX,u-c*ca,0.).b);
vec2 t=1./vec2(textureSize(tX,0));vec3 bl=(textureLod(tX,u+vec2(t.x,0.),0.).rgb+textureLod(tX,u-vec2(t.x,0.),0.).rgb+textureLod(tX,u+vec2(0.,t.y),0.).rgb+textureLod(tX,u-vec2(0.,t.y),0.).rgb)*.25;vec3 sh=x-bl;x+=clamp(sh*.55,-x*.35,x*.5+.02);
x+=textureLod(tBloom,u,0.).rgb*uG.y;x*=wet.w*(1.-r2*.85);x=mix(x,x*uFlash.rgb*2.2,uFlash.a);x*=uTint.rgb;x=aces(x*1.25);float l=lum(x);x=mix(vec3(l),x,uTint.a);x=pow(x,vec3(1./2.2));float g=h21(gl_FragCoord.xy+fract(cam.w)*vec2(131.,71.))-.5;x+=g*(.022*(1.-l)+.004);o=vec4(x,1.);}`);
}

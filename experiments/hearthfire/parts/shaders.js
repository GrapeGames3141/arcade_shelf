const GL_HEAD=`#version 300 es
precision highp float;precision highp int;precision highp sampler2D;precision highp sampler3D;
`;
const VS=GL_HEAD+`out vec2 p;void main(){vec2 q=vec2((gl_VertexID<<1)&2,gl_VertexID&2);p=q;gl_Position=vec4(q*2.-1.,0,1);}`;

// Four upright flame sheets at different depths share one atlas, side by side.
const SIM=GL_HEAD+`
in vec2 p;
uniform vec2 N;uniform vec4 dom;uniform float dt,h,time,seed;uniform sampler3D tN;
int K;vec2 C;
void cell(){K=int(gl_FragCoord.x/N.x);C=vec2(gl_FragCoord.x-float(K)*N.x,gl_FragCoord.y);}
vec4 S(sampler2D t,vec2 c){c=clamp(c,vec2(.5),N-.5);return texture(t,vec2(c.x+float(K)*N.x,c.y)/vec2(N.x*4.,N.y));}
vec2 toUV(vec2 c){return dom.xy+c/N*dom.zw;}
float n3(vec3 q){return texture(tN,q/32.).r*2.-1.;}
vec4 n4(vec3 q){return texture(tN,q/32.)*2.-1.;}
// firebox side walls close in with depth
float wall(vec2 uv){float hw=K==0?.256:K==3?.205:.232;return smoothstep(hw-.004,hw+.004,abs(uv.x-.5));}
`;
const SRC=`
uniform vec4 logA[5];uniform float logR[5];uniform float act[20];uniform vec4 jet[2];uniform vec4 jetD[2];uniform float power,bed;
float cap(vec2 q,vec4 s,out float t){vec2 a=q-s.xy,b=s.zw-s.xy;t=clamp(dot(a,b)/dot(b,b),0.,1.);return length(a-b*t);}
// gas leaving the wood: patches that wander along each log and flare or fade on their own
float source(vec2 uv,out float puff){
  float s=0.;puff=0.;float k=float(K);
  for(int i=0;i<5;i++){
    float a=act[K*5+i];if(a<=0.)continue;
    float t;float d=cap(uv,logA[i],t)-logR[i];
    vec2 c=mix(logA[i].xy,logA[i].zw,t);float up=(uv.y-c.y)/logR[i];
    float band=smoothstep(.0075,.0,abs(d+.002));
    float side=smoothstep(.1,.9,up)+(K==0?.42:.6)*smoothstep(-.5,-1.,up)*smoothstep(.05,.5,n3(vec3(uv.x*31.,time*.5,seed+k*2.+61.))+.3);
    float x=uv.x*46.+float(i)*7.3+k*13.1+seed;
    float w=n3(vec3(x*.42,time*.16+float(i)*3.1,seed+k*5.))+1.0*n3(vec3(x*1.35,time*.5,seed+9.+k*3.));
    float f=n3(vec3(x*3.1,time*2.6,seed+3.+k*7.))*.6+n3(vec3(x*9.,time*4.,seed+21.+k*2.))*.16;
    float ends=smoothstep(0.,.10,t)*smoothstep(1.,.90,t);
    float g=smoothstep(.10,.75,w*.95+.36+a*.42-.25)*a*ends;
    s=max(s,band*side*g*(.80+.5*f));
  }
  // the coal bed feeds low flames between the logs
  float y0=K==0?.287:K==3?.318:.300;
  y0+=.011*n3(vec3(uv.x*38.,time*.25,seed+70.+k))+.005*n3(vec3(uv.x*110.,time*.6,seed+80.+k));
  float b=(K==0?.55:1.)*smoothstep(.011,.0,abs(uv.y-y0))*smoothstep(.155,.085,abs(uv.x-.5));
  float x=uv.x*60.+k*17.+seed;
  float w=n3(vec3(x*.5,time*.3,seed+31.+k))+.6*n3(vec3(x*1.9,time*1.1,seed+37.+k));
  s=max(s,b*bed*smoothstep(.0,.8,w+.30)*(.75+.4*n3(vec3(x*5.,time*3.,k+3.))));
  for(int j=0;j<2;j++)if(int(jet[j].z)==K&&jet[j].w>0.){float d=length(uv-jet[j].xy);s=max(s,smoothstep(.0075,.0015,d)*jet[j].w*1.15);}
  puff=s;s=smoothstep(.09,.30,s)*mix(.60,1.04,smoothstep(.1,.9,s));return s*power;
}
`;
const FS={
curl:SIM+`uniform sampler2D tV;out float o;void main(){cell();
 o=(S(tV,C+vec2(1,0)).y-S(tV,C-vec2(1,0)).y-S(tV,C+vec2(0,1)).x+S(tV,C-vec2(0,1)).x)*.5/h;}`,
vel:SIM+SRC+`uniform sampler2D tV,tS,tC;uniform float buoy,conf,turb,drag;out vec2 o;void main(){cell();vec2 uv=toUV(C);
 vec2 v=S(tV,C).xy;
 // midpoint trace keeps curling tongues from smearing
 vec2 m=S(tV,C-v*dt/h*.5).xy;v=S(tV,C-m*dt/h).xy;
 vec4 s=S(tS,C);
 float l=abs(S(tC,C-vec2(1,0)).x),r=abs(S(tC,C+vec2(1,0)).x),b=abs(S(tC,C-vec2(0,1)).x),t=abs(S(tC,C+vec2(0,1)).x),w=S(tC,C).x;
 vec2 g=vec2(r-l,t-b);g/=length(g)+1e-3;
 v+=dt*conf*h*w*vec2(g.y,-g.x);
 v.y+=dt*buoy*s.y;
 // eddies ride up with the flame, so each tongue is pushed around for its whole life
 vec4 a=n4(vec3(uv*vec2(15.,11.)-vec2(0,time*6.5),time*.8+float(K)*8.+seed)),a2=n4(vec3(uv*vec2(44.,30.)-vec2(0,time*19.),time*1.7+float(K)*6.+seed+11.));
 float hi=smoothstep(.02,.22,uv.y-.27);
 v+=dt*turb*(a.gb*vec2(.42,.5)+a2.gb*vec2(1.,.7)*(.62+.95*hi))*(.10+s.y);
 // slow breath of the draught, different for each sheet
 v.x+=dt*(.9*n3(vec3(time*.35,uv.y*5.,seed+float(K)*3.))+.5*n3(vec3(time*1.3,uv.y*9.,seed+40.+float(K)*3.)))*(.3+s.y);
 for(int j=0;j<2;j++)if(int(jet[j].z)==K&&jet[j].w>0.){float d=length(uv-jet[j].xy);v=mix(v,jetD[j].xy,smoothstep(.009,.003,d)*jet[j].w);}
 // cold air drawn in along the side walls leans the fire toward the middle
 v.x-=dt*sign(uv.x-.5)*(26.*smoothstep(.125,.20,abs(uv.x-.5))+3.5*smoothstep(.03,.15,abs(uv.x-.5)))*(.25+s.y);
 v*=exp(-dt*drag*vec2(2.6,1.));v=mix(v,vec2(0,.22),1.-exp(-dt*.5));
 for(int i=0;i<5;i++)if(act[K*5+i]>0.){float t;float d=cap(uv,logA[i],t)-logR[i]*.86;v*=1.-.16*smoothstep(.004,-.004,d);}
 v*=1.-wall(uv);
 if(C.x<1.||C.x>N.x-1.)v.x=0.;
 o=clamp(v,-6.,6.);}`,
div:SIM+`uniform sampler2D tV,tS;uniform float expn;out float o;void main(){cell();
 float d=(S(tV,C+vec2(1,0)).x-S(tV,C-vec2(1,0)).x+S(tV,C+vec2(0,1)).y-S(tV,C-vec2(0,1)).y)*.5/h;
 vec4 s=S(tS,C);o=d-expn*s.z;}`,
jac:SIM+`uniform sampler2D tP,tD;out float o;void main(){cell();
 float l=S(tP,C-vec2(1,0)).x,r=S(tP,C+vec2(1,0)).x,b=S(tP,C-vec2(0,1)).x,t=S(tP,C+vec2(0,1)).x;
 if(C.y<1.)b=0.;if(C.y>N.y-1.)t=0.;
 o=(l+r+b+t-S(tD,C).x*h*h)*.25;}`,
proj:SIM+`uniform sampler2D tV,tP;out vec2 o;void main(){cell();
 vec2 v=S(tV,C).xy-vec2(S(tP,C+vec2(1,0)).x-S(tP,C-vec2(1,0)).x,S(tP,C+vec2(0,1)).x-S(tP,C-vec2(0,1)).x)*.5/h;
 o=v*(1.-wall(toUV(C)));}`,
src:SIM+SRC+`out float o;void main(){cell();vec2 uv=toUV(C);float pf;o=source(uv,pf)*(1.-wall(uv));}`,
// x: unburnt gas left (the flame lasts until it runs out), y: heat, z: fresh gas this step, w: age
scal:SIM+`uniform sampler2D tV,tS,tQ;uniform float burn,cool;out vec4 o;
vec4 cr(vec2 c){vec2 i=floor(c-.5)+.5,f=c-i,w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w12=w1+w2,o2=w2/w12;
 vec4 r=(S(tS,vec2(i.x+o2.x,i.y-1.))*w12.x*w0.y+S(tS,vec2(i.x-1.,i.y+o2.y))*w0.x*w12.y+S(tS,i+o2)*w12.x*w12.y+S(tS,vec2(i.x+2.,i.y+o2.y))*w3.x*w12.y+S(tS,vec2(i.x+o2.x,i.y+2.))*w12.x*w3.y);
 r/=w12.x*w0.y+w0.x*w12.y+w12.x*w12.y+w3.x*w12.y+w12.x*w3.y;
 vec4 a=S(tS,i),b=S(tS,i+vec2(1,0)),d=S(tS,i+vec2(0,1)),e=S(tS,i+1.);return clamp(r,min(min(a,b),min(d,e)),max(max(a,b),max(d,e)));}
void main(){cell();vec2 uv=toUV(C);
 vec2 v=S(tV,C).xy;v=S(tV,C-v*dt/h*.5).xy;vec2 st=v*dt/h;vec4 s=cr(C-st);
 float n=n3(vec3(uv*vec2(60.,38.)-vec2(0,time*4.),time*.8+seed+float(K)*9.));
 float n2=n3(vec3(uv*vec2(150.,80.)-vec2(0,time*7.),time*1.6+seed+float(K)*5.));
 s.x=max(0.,s.x-dt*burn*(1.+1.1*smoothstep(.50,.62,uv.y))*max(.45,1.+.95*n+.55*n2));
 float hot=smoothstep(0.,.16,s.x);
 s.y=max(s.y-dt*cool*(s.y*s.y*s.y*1.4+.16),hot*.92);s.y=max(s.y,0.);
 // gas picked up anywhere along this step's path, so fast flames stay continuous
 float q=S(tQ,C).x,q0=q;for(int j=1;j<7;j++){float f=float(j)/6.;q=max(q,S(tQ,C-st*f).x-dt*burn*f);}
 s.z=max(0.,q0-s.x)*smoothstep(0.,.2,q0);
 s.x=max(s.x,q);s.y=max(s.y,min(q*1.2,1.));// brightness streaks are printed where the gas leaves the wood and then stretch along the flame
 if(q0>.05){float x=uv.x*210.+float(K)*31.+seed;s.w=clamp(.5+.62*n3(vec3(x,time*5.,seed+float(K)*4.+uv.y*9.))+.45*n3(vec3(x*.31,time*2.2,seed+50.+float(K))),0.,1.);}
 s*=1.-wall(uv);if(C.y>N.y-2.)s*=.5;
 o=s;}`,
// average flame power per region, read back by the room lighting through the last mip
lite:GL_HEAD+`in vec2 p;uniform sampler2D tS;uniform vec4 dom;out vec4 o;
float D(float r){return smoothstep(.02,.34,r)*(1.-.55*smoothstep(.75,1.15,r));}
void main(){vec4 a;float e=0.;vec4 w=vec4(0);
 for(int k=0;k<4;k++){vec2 q=p;q.x=(clamp(q.x,.004,.996)+float(k))*.25;e+=D(texture(tS,q).x);}
 vec2 uv=dom.xy+p*dom.zw;float lo=smoothstep(.56,.44,uv.y);
 vec3 x=exp(-pow((uv.xxx-vec3(.382,.5,.618))/.062,vec3(2.)));
 o=vec4(x*lo,1.-lo)*e;}`,
comp:GL_HEAD+`in vec2 p;uniform sampler2D tA,tB,tM,tH,tE,tS,tL,tQ;uniform sampler3D tN;uniform vec4 view,dom;uniform vec2 N;uniform float time,seed,fireG,emberG,ambG,flash,flameG;uniform vec4 gA,gB;
out vec4 o;
vec3 dec(vec3 x){return pow(x,vec3(2.4));}
vec4 bs(sampler2D t,vec2 c,float k){vec2 i=floor(c-.5)+.5,f=c-i,f2=f*f,f3=f2*f;
 vec2 w0=(1.-3.*f+3.*f2-f3)/6.,w1=(4.-6.*f2+3.*f3)/6.,w3=f3/6.,w2=1.-w0-w1-w3,a=w0+w1,b=w2+w3;
 vec2 u=i-1.+w1/a,v=i+1.+w3/b;u=clamp(u,vec2(.5),N-.5);v=clamp(v,vec2(.5),N-.5);vec2 z=1./vec2(N.x*4.,N.y);float X=k*N.x;
 return(texture(t,vec2(u.x+X,u.y)*z)*a.x+texture(t,vec2(v.x+X,u.y)*z)*b.x)*a.y+(texture(t,vec2(u.x+X,v.y)*z)*a.x+texture(t,vec2(v.x+X,v.y)*z)*b.x)*b.y;}
// soot glow: dim red-orange where the gas runs out, straw yellow in the body, thin and bluish at the wood
vec4 flame(float r,float w){
 float d=smoothstep(.01,.20,r)*(1.-.60*smoothstep(.66,1.05,r));
 float T=smoothstep(.0,.55,r)*(1.-.55*smoothstep(.6,1.,r));w=mix(.38,1.62,w*w*(3.-2.*w));
 vec3 c=mix(vec3(1.,.165,.008),vec3(1.,.318,.032),T)*mix(.8,4.7,T*T)*w;
 d*=mix(.75,1.,w*.6);
 vec3 b=vec3(.03,.07,.24)*smoothstep(.75,1.05,r)*.16;
 return vec4(c*d+b,d);}
void main(){vec2 uv=view.xy+p*view.zw;
 vec2 q=(uv-dom.xy)/dom.zw;vec2 c=q*N;bool in_=all(greaterThan(q,vec2(0)))&&all(lessThan(q,vec2(1)));
 vec4 s[4];vec2 hz=vec2(0);
 vec3 M=texture(tM,uv).rgb;
 if(in_){for(int k=0;k<4;k++)s[k]=bs(tS,c,float(k));
  // heat shimmer on whatever sits behind the hot gas
  float e=3.;float gx=0.,gy=0.;for(int k=1;k<4;k++){vec2 z=1./vec2(N.x*4.,N.y);vec2 b=vec2(clamp(c.x,e,N.x-e)+float(k)*N.x,c.y);
   gx+=texture(tS,(b+vec2(e,0))*z).y-texture(tS,(b-vec2(e,0))*z).y;gy+=texture(tS,(b+vec2(0,e))*z).y-texture(tS,(b-vec2(0,e))*z).y;}
  hz=vec2(gx,gy)*.00085*(1.-M.b);}
 vec2 u2=uv+hz;
 vec4 I=textureLod(tL,vec2(.5),9.);I/=1.+2.6*dot(I,vec4(.25));I+=vec4(.0045,.0055,.0045,.003)*emberG;
 vec3 a=dec(texture(tA,u2).rgb)*gA.xyz,b=dec(texture(tB,u2).rgb);vec3 hue=texture(tH,u2).rgb;hue*=hue;
 float E=b.b;b.x*=gA.w;b.y*=gB.x;
 float fl=dot(a,I.xyz)+b.x*I.w+(a.x+a.y+a.z)*.10*(I.x+I.y+I.z)*.33;
 float n1=texture(tN,vec3(uv*vec2(5.5,7.),time*.055+seed*.01)).r*2.-1.,n2=texture(tN,vec3(uv*vec2(21.,25.),time*.16)).g*2.-1.,n3_=texture(tN,vec3(uv*vec2(2.1,1.6),time*.022+.4)).b*2.-1.;
 float br=1.+.75*n1+.45*n2+.55*n3_;
 float breathe=mix(.86,1.12,.5+.5*n3_);
 vec3 col=hue*(fl*fireG*vec3(1.,.40,.115)*(1.+flash)+b.y*gB.w*emberG*breathe*vec3(1.,.235,.036));
 vec3 am=dec(texture(tE,u2).rgb)*gB.y;col+=am*ambG;
 float t=clamp(E*gB.z*max(br,.12),0.,1.15);t*=mix(.55,1.,emberG);
 col+=pow(t,1.75)*vec3(7.4,1.12,.05)*(1.+t*vec3(.1,1.15,3.2))*.80*mix(.6,1.,emberG);
 if(in_){vec3 f=vec3(0);float od=0.;
  vec4 V=1.-vec4(M.r,M.g,M.g,M.b);
  vec4 W=vec4(.80,1.,.9,.95);
  for(int k=3;k>=0;k--){vec4 g=flame(s[k].x,s[k].w);
   // gas right at the wood has no soot yet: almost clear, a little blue
   float qx=clamp(c.x,1.,N.x-1.)+float(k)*N.x;vec2 qz=1./vec2(N.x*4.,N.y);float qs=N.x/400.;vec2 qc=vec2(qx,c.y);float root=smoothstep(.02,.50,.3*(texture(tQ,(qc-vec2(0,4.5*qs))*qz).x+texture(tQ,(qc+vec2(0,2.*qs))*qz).x+texture(tQ,qc*qz).x+texture(tQ,(qc-vec2(0,8.*qs))*qz).x));
   g.rgb=g.rgb*(1.-.74*root)+vec3(.010,.016,.040)*root*g.a;g.a*=1.-.6*root;float ed=smoothstep(0.,.03,min(min(q.x,1.-q.x),min(q.y,1.-q.y)));
   ed*=smoothstep(0.,.055,(k==0?.256:k==3?.205:.232)-abs(uv.x-.5));float v=V[k]*W[k]*ed;f=f*(1.-.22*g.a*v)+g.rgb*v;od+=g.a*v;}
  col=col*exp(-od*.42)+f*flameG;}
 o=vec4(col,1);}`,
down:GL_HEAD+`in vec2 p;uniform sampler2D t;uniform vec2 px;uniform float first;out vec4 o;vec3 g(float x,float y){vec3 c=texture(t,p+vec2(x,y)*px).rgb;return first>0.?min(c,vec3(24.)):c;}
void main(){vec3 c=g(0.,0.)*.125+(g(-2.,-2.)+g(2.,-2.)+g(-2.,2.)+g(2.,2.))*.03125+(g(0.,-2.)+g(0.,2.)+g(-2.,0.)+g(2.,0.))*.0625+(g(-1.,-1.)+g(1.,-1.)+g(-1.,1.)+g(1.,1.))*.125;o=vec4(c,1);}`,
up:GL_HEAD+`in vec2 p;uniform sampler2D t;uniform vec2 px;uniform float k;out vec4 o;void main(){vec3 c=texture(t,p).rgb*4.;
 for(int i=-1;i<2;i++)for(int j=-1;j<2;j++)if(i!=0||j!=0)c+=texture(t,p+vec2(i,j)*px).rgb*(i*j==0?2.:1.);o=vec4(c/16.*k,1);}`,
fin:GL_HEAD+`in vec2 p;uniform sampler2D tC,tB;uniform vec2 res;uniform float ex,time,fade;out vec4 o;
uint hs(uvec3 v){v=v*1664525u+1013904223u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;v^=v>>16u;v.x+=v.y*v.z;v.y+=v.z*v.x;return v.x^v.y;}
float rn(float k){return float(hs(uvec3(gl_FragCoord.xy,uint(time*24.)*7u+uint(k)))>>8)/16777216.;}
vec3 tm(vec3 x){// ACES fit with a little cross-talk so bright flame rolls to pale gold, not flat yellow
 mat3 A=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777),B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);
 x=A*x;x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081);return clamp(B*x,0.,1.);}
void main(){vec3 c=texture(tC,p).rgb;vec3 b=texture(tB,p).rgb;c=mix(c,b,.085)+b*.02;
 vec2 d=(p-.5)*vec2(min(res.x/res.y,1.6),min(res.y/res.x,1.6));c*=1.-.30*smoothstep(.25,1.15,dot(d,d)*1.5);
 c=tm(c*ex*fade);c=pow(c,vec3(1./2.2));
 float g=rn(0.)+rn(1.)-1.;c+=g*(.010+.010*(1.-c.g));o=vec4(c,1);}`,
};
const SPV=GL_HEAD+`layout(location=0)in vec4 a;layout(location=1)in vec4 b;uniform vec4 view;uniform vec2 res;out vec2 q;out float T;out float I;flat out int L;out vec2 uv;
void main(){vec2 k=vec2((gl_VertexID&1)*2-1,(gl_VertexID>>1)*2-1);
 vec2 A=(a.xy-view.xy)/view.zw*res,B=(a.zw-view.xy)/view.zw*res;vec2 d=B-A;float l=length(d);d=l>.01?d/l:vec2(1,0);vec2 n=vec2(-d.y,d.x);
 float w=max(b.z*res.y/view.w,.85),sc=b.z*res.y/view.w/w;vec2 P=(k.x>0.?B:A)+d*k.x*w*1.6+n*k.y*w*1.6;
 q=vec2(k.x*(l*.5+w*1.6),k.y*w*1.6)/w;q.x=k.x*(l*.5/w+1.6);T=b.x;I=b.y*sc*sc*w*2./(l+w*2.);L=int(b.w);gl_Position=vec4(P/res*2.-1.,0,1);uv=view.xy+P/res*view.zw;
 hl=l*.5/w;}`.replace('out vec2 uv;','out vec2 uv;out float hl;');
const SPF=GL_HEAD+`in vec2 q;in float T;in float I;flat in int L;in vec2 uv;in float hl;uniform sampler2D tM;out vec4 o;
void main(){vec2 d=vec2(max(abs(q.x)-hl,0.),q.y);float g=exp(-dot(d,d)*2.2);vec3 M=texture(tM,uv).rgb;float v=L==0?1.-M.r:L==1?1.-M.g:L==2?1.-M.b:1.;
 vec3 c=mix(vec3(1.,.13,.008),vec3(1.,.52,.16),T);o=vec4(c*g*I*v,0);}`;

/* === The galleon. Metres; x starboard, y up from the waterline, z aft. Bow at z = -21, stern at z = +20. ===
   Materials: 0 deck, 1 hull oak, 2 dark spar, 3 canvas, 4 rope, 5 brass, 6 stern glass, 7 tar, 8 gilding, 9 lamp, 10 skin, 11 navy cloth, 12 linen, 13 red paint, 14 iron, 15 banded flag, 16 leather */
const Ship=(()=>{
const S=[],ROPE=[],SAIL=[];                                        // vertex streams
const {sin,cos,PI,hypot,sqrt,max,min,abs,pow}=Math;const cl=(x,a,b)=>x<a?a:x>b?b:x;
const MAST=[[0,7.62,9.55],[0,0,-12],[0,0,1],[0,0,14.4]];             // wheel hub, fore, main, mizzen
const QD=6.4,WD=3.5,FC=5.9,PD=8.3;                                  // deck heights
const EYE=[2.05,QD+1.8,11.3];
function v(p,n,u,w,m,g){S.push(p[0],p[1],p[2],n[0],n[1],n[2],u,w,m,g||0)}
function tri(a,b,c,ua,ub,uc,m,g,na,nb,nc){const n=na||V3.norm(V3.cross(V3.sub(b,a),V3.sub(c,a)));v(a,na||n,ua[0],ua[1],m,g);v(b,nb||n,ub[0],ub[1],m,g);v(c,nc||n,uc[0],uc[1],m,g)}
function quad(a,b,c,d,ua,ub,uc,ud,m,g,ns){ns=ns||[];tri(a,b,c,ua,ub,uc,m,g,ns[0],ns[1],ns[2]);tri(a,c,d,ua,uc,ud,m,g,ns[0],ns[2],ns[3])}
/* box centred at c, half sizes h, turned by yaw (about y) then pitch (about its x) */
function box(c,h,m,o){o=o||{};const ya=o.yaw||0,pi=o.pitch||0,ro=o.roll||0;const T=q=>{let[x,y,z]=[q[0]*h[0],q[1]*h[1],q[2]*h[2]];let t=x*cos(ro)-y*sin(ro);y=x*sin(ro)+y*cos(ro);x=t;t=y*cos(pi)-z*sin(pi);z=y*sin(pi)+z*cos(pi);y=t;t=x*cos(ya)+z*sin(ya);z=-x*sin(ya)+z*cos(ya);x=t;return[c[0]+x,c[1]+y,c[2]+z]};
  const F=[[[1,-1,-1],[1,1,-1],[1,1,1],[1,-1,1],2,1],[[-1,-1,1],[-1,1,1],[-1,1,-1],[-1,-1,-1],2,1],[[-1,1,-1],[-1,1,1],[1,1,1],[1,1,-1],0,2],[[-1,-1,1],[-1,-1,-1],[1,-1,-1],[1,-1,1],0,2],[[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1],0,1],[[1,-1,-1],[-1,-1,-1],[-1,1,-1],[1,1,-1],0,1]];
  for(const f of F){const uv=q=>o.along!==undefined?(f[5]===o.along?[q[f[4]]*h[f[4]],q[f[5]]*h[f[5]]]:[q[f[5]]*h[f[5]],q[f[4]]*h[f[4]]]):[q[f[4]]*h[f[4]],q[f[5]]*h[f[5]]];quad(T(f[0]),T(f[1]),T(f[2]),T(f[3]),uv(f[0]),uv(f[1]),uv(f[2]),uv(f[3]),m,o.g)}}
/* a round bar from p to q */
function cyl(p,q,r0,r1,m,n,g,caps){n=n||8;const ax=V3.norm(V3.sub(q,p)),t=abs(ax[1])<.9?[0,1,0]:[1,0,0],a=V3.norm(V3.cross(t,ax)),b=V3.cross(ax,a),L=V3.len(V3.sub(q,p));for(let i=0;i<n;i++){const A=i/n*2*PI,B=(i+1)/n*2*PI,na=V3.add(V3.mul(a,cos(A)),V3.mul(b,sin(A))),nb=V3.add(V3.mul(a,cos(B)),V3.mul(b,sin(B)));const p0=V3.add(p,V3.mul(na,r0)),p1=V3.add(p,V3.mul(nb,r0)),q0=V3.add(q,V3.mul(na,r1)),q1=V3.add(q,V3.mul(nb,r1)),u0=A*r0,u1=B*r0;quad(p0,p1,q1,q0,[u0,0],[u1,0],[u1,L],[u0,L],m,g,[na,nb,nb,na]);if(caps!==false){tri(q,q0,q1,[0,0],[r1,0],[0,r1],m,g);tri(p,p1,p0,[0,0],[r0,0],[0,r0],m,g)}}}
/* a turned shape: profile of [radius, height] about an axis from c along ax */
function lathe(c,ax,prof,m,n,g){n=n||12;ax=V3.norm(ax);const t=abs(ax[1])<.9?[0,1,0]:[1,0,0],a=V3.norm(V3.cross(t,ax)),b=V3.cross(ax,a);const P=(k,A)=>V3.add(V3.add(c,V3.mul(ax,prof[k][1])),V3.mul(V3.add(V3.mul(a,cos(A)),V3.mul(b,sin(A))),prof[k][0]));const nr=(k,A)=>{const p=prof[max(0,k-1)],q=prof[min(prof.length-1,k+1)],dr=q[0]-p[0],dh=q[1]-p[1],l=hypot(dr,dh)||1;return V3.norm(V3.add(V3.mul(V3.add(V3.mul(a,cos(A)),V3.mul(b,sin(A))),dh/l),V3.mul(ax,-dr/l)))};
  for(let k=0;k<prof.length-1;k++)for(let i=0;i<n;i++){const A=i/n*2*PI,B=(i+1)/n*2*PI;quad(P(k,A),P(k,B),P(k+1,B),P(k+1,A),[A*.3,prof[k][1]],[B*.3,prof[k][1]],[B*.3,prof[k+1][1]],[A*.3,prof[k+1][1]],m,g,[nr(k,A),nr(k,B),nr(k+1,B),nr(k+1,A)])}}
const ball=(c,r,m,n,g,sq)=>{const p=[];n=n||8;for(let i=0;i<=n;i++){const a=i/n*PI;p.push([sin(a)*r,-cos(a)*r*(sq||1)])}lathe(c,[0,1,0],p,m,n+2,g)};
function rope(p,q,r,g){const n=1;S.length;const d=V3.norm(V3.sub(q,p));const e=(o,s)=>ROPE.push(o[0],o[1],o[2],d[0]*.5,d[1]*.5,d[2]*.5,s,r,g||0,0);e(p,-1);e(p,1);e(q,1);e(p,-1);e(q,1);e(q,-1)}
function slack(p,q,r,s,g){let a=p;for(let i=1;i<=6;i++){const t=i/6,b=V3.mix(p,q,t);b[1]-=s*4*t*(1-t);rope(a,b,r,g);a=b}}
/* a line that hangs between a braced yard (group g) and a fixed point is drawn in two groups; the join is at the block */
/* ---- hull shape ---- */
function hb(z,y){const bow=cl((-z-1.5)/(18.6+1.5*cl(y/5,-.6,1.3)),0,1),plan=sqrt(max(0,1-pow(bow,2.35)));const s=cl((z-4)/16,0,1);let st=1-.27*pow(s,1.6);if(y<2)st*=1-pow(s,1.4)*cl((2-y)/4.6,0,1)*.95;
  const sec=y<.9?pow(max(0,1-pow((.9-y)/5.6,2.6)),.5):1-.17*pow(cl((y-.9)/7,0,1.3),1.25);return max(.02,5.5*plan*st*sec)}
const sheer=z=>.85*pow(z/20,2);
const topA=z=>4.75+sheer(z);
const RAILS=[[-19.2,-9.4,()=>7.0,FC],[-9.4,6.6,()=>0,WD],[6.6,15.6,()=>7.5,QD],[15.6,20.4,()=>9.45,PD]];
function side(z0,z1,ya,yb,nz,ny,m,sg,off,inner){off=off||0;const P=(i,j)=>{const z=z0+(z1-z0)*i/nz,a=ya(z),b=yb(z),y=a+(b-a)*j/ny;return[sg*max(.01,hb(z,y)+off),y,z]};const N=p=>{const e=.12,z=p[2],y=p[1],dz=(hb(z+e,y)-hb(z-e,y))/(2*e),dy=(hb(z,y+e)-hb(z,y-e))/(2*e);const n=V3.norm([sg,-dy,-dz]);return inner?V3.mul(n,-1):n};
  for(let i=0;i<nz;i++)for(let j=0;j<ny;j++){const a=P(i,j),b=P(i+1,j),c=P(i+1,j+1),d=P(i,j+1);const mm=typeof m==='function'?m((a[1]+c[1])/2,(a[2]+c[2])/2):m;quad(a,b,c,d,[a[2],a[1]],[b[2],b[1]],[c[2],c[1]],[d[2],d[1]],mm,0,[N(a),N(b),N(c),N(d)])}}
function strake(z0,z1,yf,h,out,m,sg,nz){ // a raised moulding along the side
  const P=(i,k)=>{const z=z0+(z1-z0)*i/nz,y=yf(z);const o=[[0,-h],[out,-h],[out,h],[0,h]][k];return[sg*(hb(z,y+o[1])+o[0]),y+o[1],z]};for(let i=0;i<nz;i++)for(let k=0;k<3;k++){const a=P(i,k),b=P(i+1,k),c=P(i+1,k+1),d=P(i,k+1);const n=k===0?[0,-1,0]:k===1?[sg,0,0]:[0,1,0];quad(a,b,c,d,[a[2],a[1]],[b[2],b[1]],[c[2],c[1]],[d[2],d[1]],m,0,[n,n,n,n])}}
function deck(z0,z1,y,m){const n=Math.ceil((z1-z0)/1);for(let i=0;i<n;i++){const a=z0+(z1-z0)*i/n,b=z0+(z1-z0)*(i+1)/n,wa=hb(a,y)-.1,wb=hb(b,y)-.1;const u=[0,1,0];quad([-wa,y,a],[-wb,y,b],[wb,y,b],[wa,y,a],[-wa,a],[-wb,b],[wb,b],[wa,a],m||0,0,[u,u,u,u])}}
function rail(z0,z1,yf,w,h,m){for(const sg of[-1,1]){const n=Math.ceil((z1-z0)/1.2);for(let i=0;i<n;i++){const a=z0+(z1-z0)*i/n,b=z0+(z1-z0)*(i+1)/n,ya=yf(a),yb=yf(b),xa=sg*(hb(a,ya)-.08),xb=sg*(hb(b,yb)-.08);const c=[(xa+xb)/2,(ya+yb)/2+h,(a+b)/2],L=hypot(xb-xa,b-a)/2;box(c,[w,h,L+.02],m,{yaw:Math.atan2(xb-xa,b-a),pitch:-Math.atan2(yb-ya,b-a),along:2})}}}
function build(){
  const hullM=(y,z)=>y<.35?7:1;
  for(const sg of[-1,1]){
    side(-20.6,20.2,()=>-2.6,()=>.35,46,4,7,sg);side(-20.6,20.2,()=>.35,topA,46,6,hullM,sg);
    side(-19.4,-9.4,topA,()=>7.0,14,2,13,sg);side(6.6,15.6,topA,()=>7.5,12,3,11,sg);side(15.6,20.2,topA,()=>9.45,6,4,11,sg);
    strake(-20.2,20.2,z=>1.15+sheer(z)*.8,.17,.12,7,sg,44);strake(-20.2,20.2,z=>1.75+sheer(z)*.8,.1,.09,7,sg,44);strake(-20.2,20.2,z=>3.45+sheer(z),.13,.1,7,sg,44);strake(-19.4,20.2,z=>4.72+sheer(z),.09,.12,8,sg,42);strake(6.6,20.2,z=>7.1,.05,.08,8,sg,14);strake(-19.2,-9.4,z=>6.7,.05,.08,8,sg,12);strake(15.6,20.2,z=>9.1,.06,.08,8,sg,6);
    /* inside of the bulwarks */
    side(-9.4,6.6,()=>WD,topA,16,1,13,sg,-.2,true);side(6.6,15.6,()=>QD,()=>7.5,9,1,13,sg,-.2,true);side(15.6,20.2,()=>PD,()=>9.45,4,1,13,sg,-.2,true);side(-19,-9.4,()=>FC,()=>7.0,10,1,13,sg,-.2,true);
    /* gun ports with raised lids, and the muzzles behind them */
    for(let i=0;i<9;i++){const z=-13.2+i*3.55,y=2.55+sheer(z)*.9,x=hb(z,y),dz=(hb(z+.3,y)-hb(z-.3,y))/.6,yaw=Math.atan2(sg*dz,1);box([sg*(x+.03),y,z],[.05,.46,.52],8,{yaw});box([sg*(x+.05),y,z],[.05,.38,.44],14,{yaw});box([sg*(x+.36),y+.60,z],[.36,.045,.45],13,{yaw,roll:sg*.5});cyl([sg*(x-.3),y-.02,z],[sg*(x+.62),y+.02,z],.17,.14,14,9);cyl([sg*(x+.56),y+.02,z],[sg*(x+.68),y+.02,z],.185,.175,14,9)}
    /* channels and dead-eyes */
    for(const[mz,k]of[[-12,6],[1,7],[14.4,4]]){const z0=mz+.3,z1=mz+.3+k*.62,y=4.55+sheer(mz);box([sg*(hb(mz+1,y)+.36),y,(z0+z1)/2],[.42,.07,(z1-z0)/2+.2],2,{along:2})}
    /* stairs up to the quarterdeck, and the forecastle */
    for(let i=0;i<8;i++){box([sg*3.35,WD+.18+i*.36,4.25+i*.3],[.62,.04,.17],0,{along:0});box([sg*3.35,FC-.2-i*.33,-9.1+i*.27],[.5,.04,.15],0,{along:0})}
    box([sg*(3.35+.66),WD+1.5,5.4],[.05,1.62,.12],2,{pitch:.7});box([sg*(3.35-.66),WD+1.5,5.4],[.05,1.62,.12],2,{pitch:.7});
    /* deck guns on their carriages */
    for(const z of[-6.6,-3.4,-.2]){const x=sg*(hb(z,WD)-1.35),y=WD;box([x,y+.36,z],[.72,.13,.3],13,{along:0});box([x-sg*.1,y+.5,z],[.55,.12,.07],13);for(const a of[-.45,.45])for(const b of[-.33,.33])cyl([x+a,y+.17,z+b-.05],[x+a,y+.17,z+b+.05],.17,.17,2,10);lathe([x-sg*.75,y+.74,z],[sg,.02,0],[[0,-.18],[.07,-.14],[.08,-.05],[.19,0],[.21,.1],[.19,.3],[.17,.9],[.135,1.55],[.165,1.62],[.15,1.72],[.09,1.72]],14,12)}
    /* stern lantern brackets and quarter galleries */
    {const zz=17.6;for(let r=0;r<2;r++){const y=4.6+r*2.2,x=hb(zz,y);box([sg*(x+.42),y,zz],[.48,.92,1.85],8);box([sg*(x+.5),y,zz],[.46,.66,1.70],6);box([sg*(x+.42),y+1.02,zz],[.58,.12,2.0],2);box([sg*(x+.42),y-.98,zz],[.52,.1,1.9],8)}lathe([sg*(hb(zz,3)+.35),3.5,zz],[0,-1,0],[[.75,0],[.6,.5],[.28,1.0],[.04,1.45]],8,10)}
  }
  /* decks */
  deck(-9.4,6.6,WD);deck(-19.2,-9.4,FC);deck(6.6,15.6,QD);deck(15.6,20.2,PD);
  const bulk=(z,y0,y1,f,m)=>{const w0=hb(z,y0)-.12,w1=hb(z,y1)-.12;const n=[0,0,f];quad([-w0,y0,z],[w0,y0,z],[w1,y1,z],[-w1,y1,z],[y0*.0,-w0],[0,w0],[y1-y0,w1],[y1-y0,-w1],m,0,[n,n,n,n])};
  bulk(6.6,WD,QD,-1,1);bulk(-9.4,WD,FC,1,1);bulk(15.6,QD,PD,-1,1);
  for(const[x,z,y,f]of[[0,6.55,WD,-1],[-1.5,-9.35,WD,1],[1.5,-9.35,WD,1],[0,15.55,QD,-1]]){box([x,y+.95,z],[.52,.95,.05],2,{along:1});box([x,y+.95,z+f*.03],[.42,.84,.05],13,{along:1});ball([x+.33,y+.95,z+f*.1],.05,5,6)}
  for(const x of[-2.3,2.3])box([x,QD+1.15,15.56],[.55,.36,.05],6);for(const x of[-2.1,2.1])box([x,WD+1.6,6.55],[.5,.34,.05],6);
  /* rails */
  rail(-9.4,6.6,topA,.17,.06,2);rail(6.6,15.6,()=>7.5,.17,.06,2);rail(15.6,20.2,()=>9.45,.17,.06,2);rail(-19,-9.4,()=>7.0,.17,.06,2);
  const bal=(z,y,w)=>{box([0,y+1.02,z],[w,.06,.09],2,{along:0});box([0,y+.08,z],[w,.05,.07],2,{along:0});const n=Math.round(w*2/.34);for(let i=0;i<=n;i++){const x=-w+i*2*w/n;if(abs(abs(x)-3.35)<.62&&z<7&&z>0)continue;lathe([x,y+.1,z],[0,1,0],[[.045,0],[.045,.1],[.075,.24],[.04,.45],[.06,.62],[.04,.78],[.05,.9]],8,6)}};
  bal(6.75,QD,hb(6.75,QD)-.3);bal(15.75,PD,hb(15.75,PD)-.3);bal(-9.5,FC,hb(-9.5,FC)-.3);
  /* transom and stern lights */
  {const z=20.2;for(let j=0;j<12;j++){const y0=-1+j*.88,y1=y0+.88,a=hb(z,y0),b=hb(z,y1),o0=y0>2?.18*(y0-2):0,o1=y1>2?.18*(y1-2):0;const n=[0,-.12,1];quad([-a,y0,z+o0],[a,y0,z+o0],[b,y1,z+o1],[-b,y1,z+o1],[-a,y0],[a,y0],[b,y1],[-b,y1],y0<.3?7:y0<3?1:11,0,[n,n,n,n])}
    for(let r=0;r<2;r++){const y=4.55+r*2.15,o=z+.18*(y-2)+.06,w=hb(z,y);box([0,y,o],[w-.15,.86,.05],8);for(let i=-2;i<=2;i++)box([i*(w*.38),y,o+.05],[w*.155,.64,.05],6);box([0,y+.98,o+.08],[w+.1,.1,.2],8);box([0,y-1.0,o+.14],[w+.05,.09,.3],2)}
    lathe([0,9.4,z+1.35],[0,0,1],[[1.15,-.08],[1.2,0],[.95,.1],[.35,.16],[0,.18]],8,18);box([0,10.05,z+1.2],[3.4,.14,.12],8);
    for(const x of[-2.6,0,2.6]){const y=x?10.5:11.1;cyl([x,9.6,z+1.1],[x,y-.4,z+1.5],.06,.05,14,6);lathe([x,y-.45,z+1.5],[0,1,0],[[.1,0],[.26,.1],[.3,.16]],5,8);lathe([x,y-.28,z+1.5],[0,1,0],[[.24,0],[.31,.35],[.24,.72]],9,8);lathe([x,y+.42,z+1.5],[0,1,0],[[.3,0],[.22,.12],[.08,.24],[.04,.42],[0,.46]],5,8)}
    box([0,.4,z+.4],[.1,2.6,.55],7);}
  /* stem, beakhead and figurehead */
  {const pts=[[-20.2,-2.4],[-20.9,0],[-21.6,2.2],[-23.1,3.9],[-25.2,5.2]];for(let i=0;i<4;i++){const a=pts[i],b=pts[i+1];box([0,(a[1]+b[1])/2,(a[0]+b[0])/2],[.17,hypot(b[0]-a[0],b[1]-a[1])/2+.12,.42],7,{pitch:Math.atan2(b[0]-a[0],b[1]-a[1])})}
    for(const sg of[-1,1]){let p=null;for(let i=0;i<=8;i++){const t=i/8,q=[sg*(2.9*(1-t)*(1-t*.3)+.2),5.4-1.25*sin(t*PI*.75)+t*1.0,-18-t*6.9];if(p){cyl(p,q,.11,.1,8,6);cyl(V3.add(p,[-sg*.12,-.95+.1*t,.2]),V3.add(q,[-sg*.12,-.95+.55*t,.2]),.08,.07,13,6);if(i%2)cyl(q,V3.add(q,[-sg*.12,-.9+.5*t,.2]),.05,.05,8,5)}p=q}}
    const c=[0,5.6,-25.3];lathe(V3.add(c,[0,-.7,.45]),[0,.82,-.45],[[.12,0],[.34,.3],[.4,.7],[.27,1.05],[.36,1.4],[.31,1.7],[.12,1.85]],8,12);ball(V3.add(c,[0,1.14,-.62]),.25,8,10,0,1.15);for(const sg of[-1,1]){cyl(V3.add(c,[sg*.3,.66,-.3]),V3.add(c,[sg*.62,.2,.35]),.11,.08,8,7);cyl(V3.add(c,[sg*.62,.2,.35]),V3.add(c,[sg*.3,.0,.9]),.08,.05,8,7)}lathe(V3.add(c,[0,1.36,-.64]),[0,1,-.1],[[.27,0],[.29,.05],[.2,.09],[.24,.2]],8,8)}
  /* spars */
  const mast=(i,k)=>{const z=MAST[i][2],b=i===1?FC-2.5:i===2?WD-1:QD-1,L=[b,20*k,18.2*k,32*k,30.6*k,41*k];cyl([0,L[0],z],[0,L[1],z],.42*k,.34*k,2,14);cyl([0,L[2],z-.42],[0,L[3],z-.42],.24*k,.17*k,2,10);cyl([0,L[4],z-.7],[0,L[5],z-.7],.14*k,.06*k,2,8);
    lathe([0,L[1]-1.3*k,z-.2],[0,1,0],[[.35,0],[1.35*k,.18],[1.4*k,.3],[1.4*k,.75],[1.34*k,.75],[1.32*k,.35],[.3,.3]],2,14);box([0,L[3]-1,z-.5],[.6*k,.06,.5*k],2);ball([0,L[5]+.05,z-.7],.13,8,8);for(let y=b+3;y<L[1]-3;y+=2.2)cyl([0,y,z],[0,y+.16,z],.46*k,.46*k,4,12,0,false);return L};
  mast(1,.93);mast(2,1);mast(3,.72);
  const yard=(i,y,w,r)=>{const z=MAST[i][2]-.62;cyl([0,y,z],[-w,y,z],r,r*.45,2,9,i);cyl([0,y,z],[w,y,z],r,r*.45,2,9,i);lathe([0,y,z+.2],[0,0,1],[[.3,-.12],[.34,0],[.3,.12]],4,8,i)};
  /* sail: id, mast, yard height, half widths, foot height */
  const sail=(id,i,y,wt,yb,wb,k)=>{const z=MAST[i][2]-.86;grid(id,i,[-wt,y-.12,z],[wt,y-.12,z],[-wb,yb,z-.1],[wb,yb,z-.1],2*wt,k);
    for(let j=0;j<=16;j++){const x=-wt+j*wt/8;cyl([x,y-.25,z-.04],[x,y+.05,z+.18],.022,.022,4,4,i,false)}
    for(const sg of[-1,1]){rope([sg*wb,yb,z-.1],[sg*wb*.98,yb-(y-yb)*.10-.5,z+1.6],.028,i);rope([sg*wt,y,z],[sg*wt*.4,y+(i===3?2:3.6),z+.6],.02,i)}};
  const K=[0,.93,1,.72];
  const crs=(i,yf)=>{const k=K[i];yard(i,17.1*k+(i===1?.6:0),9.3*k,.23*k);return 17.1*k+(i===1?.6:0)};
  let y=crs(1);sail(0,1,y,8.8*.93,9.3,8.4*.93,1);yard(1,27.6*.93+.3,6.7*.93,.16);sail(1,1,27.6*.93+.3,6.3*.93,y+.5,8.6*.93,.95);yard(1,36*.93+.2,4.4*.93,.11);sail(2,1,36*.93+.2,4.1*.93,27.6*.93+.7,6.1*.93,.6);
  y=crs(2);sail(3,2,y,8.8,9.7,8.5,1);yard(2,27.6,6.7,.17);sail(4,2,27.6,6.3,y+.5,8.6,1);yard(2,36.2,4.4,.12);sail(5,2,36.2,4.1,28,6.1,.65);
  yard(3,15.2,5.4,.13);yard(3,21.8,4.6,.11);sail(6,3,21.8,4.3,15.6,5.1,.7);
  /* spanker on gaff and boom, ensign, pennant */
  {const z=14.9;cyl([0,14.2,z],[0,17.4,z+6.6],.12,.07,2,8);cyl([0,9.9,z],[0,10.5,z+8.6],.14,.08,2,8);grid(7,4,[0,14.1,z+.1],[0,17.2,z+6.4],[0,10.1,z+.1],[0,10.6,z+8.2],7,.55)}
  cyl([0,9.4,21.3],[0,15.4,23.2],.07,.045,2,7);ball([0,15.45,23.2],.1,8,6);grid(10,4,[0,15.2,23.15],[0,14.7,26.8],[0,13.1,22.45],[0,12.6,26.1],3.7,.3,15);grid(11,4,[0,41.2,.35],[0,40.2,7.5],[0,40.75,.35],[0,40.1,7.5],8,.12,15);
  /* bowsprit with its spritsail yard */
  cyl([0,5.7,-15.5],[0,12.6,-33],.32,.18,2,11);cyl([0,11.6,-30.6],[0,14.6,-39],.13,.06,2,8);cyl([-4.6,9.6,-28],[4.6,9.6,-28],.1,.1,2,8);
  grid(8,4,[0,8.4,-20.5],[0,24.2,-13.4],[0,9.0,-20.9],[0,12.7,-30.6],8,.5);
  /* standing rigging */
  const shroud=(i,n,yt,yb,base,sp)=>{const z=MAST[i][2];for(const sg of[-1,1]){const lo=[],hi=[];for(let j=0;j<n;j++){const zz=z+.5+j*sp,by=yb+sheer(z);const a=[sg*(hb(zz,by)+base),by+.45,zz],b=[sg*.42,yt,z+.1+j*.03];lo.push(a);hi.push(b);rope(a,b,.034);cyl([a[0],a[1]-.42,a[2]],[a[0],a[1]-.1,a[2]],.05,.05,4,5);ball([a[0],a[1]-.02,a[2]],.12,2,6)}
      const L=yt-yb;for(let h=.05;h<.93;h+=.40/L)for(let j=0;j<n-1;j++)rope(V3.mix(lo[j],hi[j],h),V3.mix(lo[j+1],hi[j+1],h),.012)}};
  shroud(1,6,17.2,4.55,.62,.62);shroud(2,7,18.6,4.55,.62,.62);shroud(3,4,13.4,4.55,.6,.6);
  const topsh=(i,k,y0,y1)=>{const z=MAST[i][2];for(const sg of[-1,1]){const lo=[],hi=[];for(let j=0;j<4;j++){const a=[sg*1.3*k,y0,z-.2+j*.42],b=[sg*.2,y1,z-.35];lo.push(a);hi.push(b);rope(a,b,.024)}for(let h=.05;h<.9;h+=.42/(y1-y0))for(let j=0;j<3;j++)rope(V3.mix(lo[j],hi[j],h),V3.mix(lo[j+1],hi[j+1],h),.01)}};
  topsh(1,.93,17.8,28.6);topsh(2,1,19.2,30.8);topsh(3,.72,13.8,22);
  rope([0,17.6,-12],[0,10.6,-28],.05);rope([0,28.4,-12.4],[0,12.6,-33],.035);rope([0,36.5,-12.7],[0,14.5,-38.6],.025);rope([0,18.8,1],[0,6.6,-12.5],.05);rope([0,30.6,.6],[0,18.4,-12],.035);rope([0,39,.3],[0,29,-12.4],.024);rope([0,13.4,14.4],[0,4.4,2],.04);rope([0,22,14],[0,18.8,1],.03);
  for(const sg of[-1,1]){for(const[a,b]of[[[0,29,-12.4],[sg*4.9,4.9,-8]],[[0,30.8,.6],[sg*5.2,5.1,5.6]],[[0,39.4,.3],[sg*5.2,5.1,6.2]],[[0,22.6,14],[sg*4.1,7.7,17]]])rope(a,b,.022);slack([sg*4.6,9.6,-28],[sg*2.4,7,-18],.018,.3);rope([sg*.2,17.2,21.3],[sg*3,9.6,19.4],.016)}
  /* running rigging: braces from the yardarms, drawn slack so small brace angles still read */
  for(const[i,yy,w,q]of[[1,15.9*1.0+.6,8.5,[2.2,5.4,1]],[1,26,6.1,[.5,17,1]],[2,17.1,9.2,[4.3,7.6,14]],[2,27.6,6.6,[.4,13,14.2]],[3,21.8,4.5,[.6,9.6,20]]])for(const sg of[-1,1]){const z=MAST[i][2]-.6;slack([sg*w*.96,yy,z+.3],[sg*q[0],q[1],q[2]],.018,.7)}
  /* the waist: hatch, boat, capstan, casks */
  box([0,WD+.16,-4.8],[1.5,.16,1.25],2);for(let i=-6;i<=6;i++){box([i*.21,WD+.34,-4.8],[.035,.03,1.15],0,{along:2})}for(let i=-5;i<=5;i++)box([0,WD+.345,-4.8+i*.21],[1.4,.03,.035],0,{along:0});
  {/* ship's boat on chocks */const c=[0,WD+.75,-1.0];for(const sg of[-1,1])for(let i=0;i<10;i++){const f=t=>{const u=t*2-1;return[1.0*sqrt(max(0,1-u*u*u*u))*(1-.15*t),2.6*u]};for(let j=0;j<4;j++){const P=(ii,jj)=>{const[x,z]=f(ii/10),a=jj/4;return[c[0]+sg*x*sin(a*PI/2),c[1]-.1-.62*cos(a*PI/2)+.16*pow(abs(z/2.6),2),c[2]+z]};const a=P(i,j),b=P(i+1,j),d=P(i+1,j+1),e=P(i,j+1);quad(a,b,d,e,[a[2],a[1]],[b[2],b[1]],[d[2],d[1]],[e[2],e[1]],j>2?13:12)}}for(const z of[-1.2,0,1.1])box([0,c[1]+.02,c[2]+z],[.86,.03,.14],0,{along:0});cyl([-.4,c[1]+.12,c[2]-2.2],[-.4,c[1]+.12,c[2]+2.2],.045,.045,0,6);cyl([.35,c[1]+.12,c[2]-2.3],[.35,c[1]+.12,c[2]+2.1],.045,.045,0,6);for(const z of[-1.3,1.3])box([0,WD+.12,c[2]+z],[.8,.13,.12],2)}
  lathe([0,WD,4.0],[0,1,0],[[.55,0],[.5,.12],[.33,.2],[.29,.75],[.44,.85],[.46,1.12],[.4,1.18],[0,1.2]],2,12);for(let i=0;i<8;i++){const a=i/8*PI*2;box([cos(a)*.42,WD+1.0,sin(a)*.42],[.05,.05,.05],0)}
  const cask=(x,yy,z,r,lie)=>{const p=[[0,0],[r*.82,0],[r*.98,.3*r*2],[r,.55*r*2],[r*.98,.85*r*2],[r*.82,1.15*r*2],[0,1.15*r*2]];const ax=lie?[0,0,1]:[0,1,0],c=lie?[x,yy+r,z-r]:[x,yy,z];lathe(c,ax,p,0,12);for(const h of[.18,.9])lathe(c,ax,[[r*.93,h*r*2],[r*1.0,h*r*2+.02],[r*.96,h*r*2+.1]],14,12)};
  cask(-3.9,WD,3.4,.36);cask(-3.2,WD,2.9,.36);cask(3.8,WD,3.1,.4);cask(-2.2,FC,-10.6,.3);cask(4.35,QD,13.8,.32);
  for(const[x,yy,z,r]of[[3.7,QD,8.0,.34],[-3.9,QD,8.2,.38],[-4.2,QD,12.9,.36],[2.4,WD,-7.9,.4],[-1.4,FC,-14.5,.4]])for(let k=0;k<3;k++){const p=[];for(let i=0;i<=6;i++){const a=i/6*PI*2;p.push([r-k*.02+cos(a)*.05,.05+k*.085+sin(a)*.05])}lathe([x,yy,z],[0,1,0],p,4,16)}
  /* pin rails with belayed lines */
  for(const sg of[-1,1])for(let i=0;i<9;i++){const z=7.6+i*.78,x=sg*(hb(z,7.1)-.36);box([x,7.08,z],[.1,.03,.4],2,{along:2});cyl([x,6.86,z],[x,7.34,z],.022,.028,0,5);if(i%2){cyl([x,7.16,z],[x,6.72,z+.03],.07,.05,4,6)}}
  /* belfry, binnacle and wheel */
  {const bx=-2.75,bz=6.95;for(const x of[-.2,.2])cyl([bx+x,QD,bz],[bx+x,QD+1.42,bz],.035,.03,2,8);box([bx,QD+1.45,bz],[.30,.035,.07],2,{along:0});lathe([bx,QD+1.10,bz],[0,1,0],[[.155,0],[.148,.02],[.105,.08],[.09,.19],[.06,.24],[0,.26]],5,14);ball([bx,QD+1.08,bz],.035,14,6)}
  {const c=[0,QD,8.55];box([0,QD+.5,c[2]],[.62,.5,.3],2,{along:1});box([0,QD+1.03,c[2]],[.68,.04,.36],8);for(const x of[-.36,0,.36])box([x,QD+.72,c[2]+.31],[.15,.17,.01],x?6:9);lathe([-.2,QD+1.06,c[2]],[0,1,0],[[.2,0],[.21,.05],[.19,.08]],5,14);lathe([.42,QD+1.06,c[2]],[0,1,0],[[.09,0],[.11,.05],[.03,.1],[.03,.2]],5,8)}
  {const c=MAST[0],R=.62;cyl([0,c[1],c[2]-.42],[0,c[1],c[2]+.12],.10,.10,2,10);for(const z of[c[2]-.36,c[2]+.30]){box([0,QD+.6,z-.0],[.07,.62,.06],2,{along:1})}cyl([0,c[1],c[2]-.5],[0,c[1],c[2]+.4],.05,.05,5,8);
    lathe([0,c[1],c[2]],[0,0,1],[[.12,-.09],[.16,-.05],[.16,.05],[.12,.09],[0,.1]],5,14,4);for(let k=0;k<2;k++){const p=[];for(let i=0;i<=8;i++){const a=i/8*PI*2;p.push([(k?.36:R)+cos(a)*(k?.025:.05),sin(a)*(k?.028:.04)])}lathe([0,c[1],c[2]],[0,0,1],p,k?5:2,28,4)}
    for(let i=0;i<8;i++){const a=i/8*PI*2,d=[cos(a),sin(a),0];cyl(V3.add(c,V3.mul(d,.12)),V3.add(c,V3.mul(d,R)),.026,.022,2,6,4);lathe(V3.add(c,V3.mul(d,R+.03)),d,[[.018,0],[.032,.07],[.026,.16],[.034,.22],[0,.25]],0,7,4)}}
  box([0,QD+.02,10.5],[.75,.03,.5],0,{along:0});
  /* companion hatch and skylight on the quarterdeck, poop ladder */
  box([0,QD+.32,13.0],[.75,.32,.6],2,{along:0});box([-.36,QD+.72,13.0],[.40,.03,.62],6,{roll:.4});box([.36,QD+.72,13.0],[.40,.03,.62],6,{roll:-.4});
  for(const sg of[-1,1])for(let i=0;i<6;i++)box([sg*3.2,QD+.2+i*.31,14.0+i*.26],[.5,.04,.14],0,{along:0});
  crew();
}
/* a person: coat, breeches, hat; turned to face `a` (0 = forward), arms given as hand positions in body space */
function person(p,a,o){o=o||{};const s=o.s||1,W=q=>[p[0]+(q[0]*cos(a)+q[2]*sin(a))*s,p[1]+q[1]*s,p[2]+(-q[0]*sin(a)+q[2]*cos(a))*s];const L=(q,r,a0,b0,m)=>cyl(W(q),W(r),a0*s,b0*s,m,12);const br=o.leg===undefined?12:o.leg,co=o.coat===undefined?11:o.coat;
  for(const g of[-1,1]){const f=[g*.13,0,g*(o.step||.08)];L([g*.1,.86,0],[f[0],.46,f[2]*.6-.03],.098,.072,br);L([f[0],.46,f[2]*.6-.03],[f[0],.08,f[2]],.068,.05,o.leg===undefined?12:br);box(W([f[0],.045,f[2]-.05]),[.055*s,.045*s,.14*s],14,{yaw:a});const sh=[g*.215,1.40,0],h=(o.h&&o.h[(g+1)/2])||[g*.28,.82,-.08],e=[(sh[0]+h[0])/2+g*.07,(sh[1]+h[1])/2-.06,(sh[2]+h[2])/2+.09];L(sh,e,.075,.058,o.arm===undefined?co:o.arm);L(e,h,.056,.042,o.arm===undefined?co:o.arm);ball(W(h),.052*s,10,6)}
  const T=(prof,m)=>lathe(W([0,0,0]),[0,1,0],prof.map(q=>[q[0]*s,q[1]*s]),m,16);T([[.16,.78],[.185,.88],[.182,1.0],[.178,1.1],[.195,1.22],[.208,1.32],[.196,1.40],[.15,1.455],[.09,1.49],[.06,1.5]],co);for(const g of[-1,1])ball(W([g*.2,1.385,0]),.088*s,o.arm===undefined?co:o.arm,8);if(co===12)T([[.095,1.455],[.105,1.49],[.07,1.53]],13);if(o.tails)T([[.27,.5],[.23,.8],[.185,1.0]],co);T([[.062,1.46],[.058,1.56]],10);ball(W([0,1.655,-.01]),.105*s,10,9,0,1.2);ball(W([0,1.68,.03]),.112*s,2,8,0,1.05);
  if(o.hat==='tri'){T([[.115,1.70],[.12,1.74],[.11,1.82],[.0,1.85]],14);for(let i=0;i<3;i++){const b=a+i*2.094+1.047;box([p[0]+sin(b)*.15*s,p[1]+1.765*s,p[2]+cos(b)*.15*s],[.2*s,.06*s,.018*s],14,{yaw:b,pitch:-.35})}}else if(o.hat==='cap')T([[.118,1.68],[.125,1.75],[.09,1.84],[0,1.87]],13);else if(o.hat==='straw')T([[.24,1.70],[.12,1.72],[.115,1.82],[0,1.84]],0)}
function crew(){person([.05,QD+.05,10.35],0,{coat:12,arm:12,leg:11,hat:'straw',h:[[-.42,1.22,-.62],[.44,1.18,-.62]],step:.1});         // helmsman
  person([-2.35,QD,8.9],-.7,{coat:11,tails:1,hat:'tri',h:[[-.1,.95,.2],[.1,.95,.2]]});                                               // the mate
  person([2.6,WD,-7.0],2.2,{coat:12,arm:12,leg:11,hat:'cap'});person([-3.3,WD,-2.0],1.4,{coat:13,arm:12,leg:12,hat:'straw',h:[[-.3,1.1,-.3],[.2,.95,-.35]]});person([-1.2,FC,-12.9],.2,{coat:12,arm:12,leg:11,hat:'cap'});person([1.6,FC,-17.2],.1,{coat:11,hat:'straw',h:[[-.3,1.62,-.18],[.3,.85,0]]});person([3.1,WD,1.2],-2.2,{coat:12,arm:10,leg:12,hat:null})}
function grid(id,grp,tl,tr,bl,br,wid,k,mat){const nu=14,nv=12,row=(u,w)=>SAIL.push(tl[0],tl[1],tl[2],br[0],tr[0],tr[1],tr[2],br[1],bl[0],bl[1],bl[2],br[2],id,grp,wid,k,u,w);for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const a=i/nu,b=(i+1)/nu,c=j/nv,d=(j+1)/nv;row(a,c);row(b,c);row(b,d);row(a,c);row(b,d);row(a,d)}}
let M=null;
function make(){build();M={hull:GL.mesh(new Float32Array(S),[[0,3,0],[1,3,3],[2,2,6],[3,2,8]],10),rope:GL.mesh(new Float32Array(ROPE),[[0,3,0],[1,3,3],[2,4,6]],10),sail:GL.mesh(new Float32Array(SAIL),[[0,4,0],[1,4,4],[2,4,8],[3,4,12],[4,2,16]],18)};const n=[M.hull.n,M.rope.n,M.sail.n];S.length=ROPE.length=SAIL.length=0;return n}
return{make,get mesh(){return M},MAST,EYE,QD,hb}})();

// ===== flora: plant meshes made of leaf-photo cards and bark tubes, drawn instanced with three levels of detail =====
// Vertex: position, normal, uv, (surface layer or -1 for the leaf sheet, sway, occlusion, reserved). Instance: x y z scale, rotation tint.
// Leaf cards are lit with rounded crown normals and let light through; coverage goes to MSAA samples, so edges are soft without sorting.
const VS_FLO=`#version 300 es
layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec2 aU;layout(location=3)in vec4 aX;layout(location=4)in vec4 aI;layout(location=5)in vec4 aJ;
uniform mat4 uVP,uSVP;uniform float uTime,uPass;out vec3 vW,vN,vL,vS,vT;out vec2 vU;flat out float vK,vSn;out float vA;
void main(){float c=cos(aJ.x),s=sin(aJ.x);mat2 R=mat2(c,-s,s,c);vec3 p=aP;p.xz=R*p.xz;vec3 n=aN;n.xz=R*n.xz;vec3 w=aI.xyz+p*aI.w;
 float ph=uTime*1.4+w.x*.21+w.z*.17,g=.6+.4*sin(uTime*.37+w.x*.05+w.z*.03);
 w.xz+=(vec2(1.,.55)*sin(ph)+vec2(.4,-.6)*sin(ph*2.3+aP.x*3.))*aX.y*g*aI.w*.055;w.y+=sin(ph*2.9+aP.z*5.+aP.x*4.)*aX.y*g*aI.w*.012;
 vW=w;vN=n;vL=aP*aI.w;vU=aU;vK=aX.x;vA=aX.z;vSn=step(8.,aJ.y);vT=vec3(aJ.y-8.*vSn,aJ.zw);vec4 q=uSVP*vec4(w,1.);vS=q.xyz*.5+.5;gl_Position=uPass>.5?q:uVP*vec4(w,1.);}`;
const FS_FLO=`#version 300 es
`+GLSL_COMMON+`
uniform sampler2D uLeaf;uniform sampler2DArray uSurf,uSurfN;uniform vec4 uOcc[24];uniform int uOccN;uniform float uA2C,uAsh;
in vec3 vW,vN,vL,vS,vT;in vec2 vU;flat in float vK,vSn;in float vA;out vec4 o;
void main(){float see=1.;
 for(int i=0;i<24;i++){if(i>=uOccN)break;vec4 c=uOcc[i];vec2 d=gl_FragCoord.xy-c.xy;float r=dot(d,d)/(c.z*c.z);if(r<1.&&gl_FragCoord.z<c.w)see=min(see,.1+smoothstep(.45,1.,r));}
 vec3 V=normalize(uCam-vW),N=normalize(vN);float a=1.;
 if(vK<0.){vec4 t=texture(uLeaf,vU);vec2 sz=vec2(textureSize(uLeaf,0)),dx=dFdx(vU*sz),dy=dFdy(vU*sz);float mip=max(0.,.5*log2(max(dot(dx,dx),dot(dy,dy))));
  a=t.a;float far=smoothstep(.8,2.6,mip);if(uA2C>.5){a=mix(clamp((a-.45)/max(fwidth(a),.001)+.5,0.,1.),min(1.,a*1.25),far)*see;if(a<.02)discard;}else{a*=1.+mip*.12;if(a<.42||see<.99&&ign(gl_FragCoord.xy)>see)discard;a=1.;}
  float lm=dot(t.rgb,vec3(.3,.6,.1));vec3 alb=mix(vec3(lm)*vec3(1.05,1.,.8),t.rgb,.8)*vT*vec3(.60,.56,.62);float sn=vSn*smoothstep(.1,.7,N.y+(t.g-.1));alb=mix(alb,vec3(.8,.84,.9),sn);alb=mix(alb,vec3(dot(alb,vec3(.4,.5,.1)))*vec3(1.1,1.,.9),uAsh*.8);
  vec3 Nf=dot(N,V)<0.?normalize(N-2.*dot(N,V)*V*.6):N;float ns=dot(N,uSun),sh=shadow(vS,.6)*cloud(vW);
  float wr=clamp((ns+.35)/1.35,0.,1.),tr=pow(clamp(dot(-V,uSun)*.5+.5,0.,1.),2.)*.75+.12;
  vec3 c=alb*(skyAmb(Nf)*vA*vA+uSunC*wr*sh*(.2+.8*vA));c+=alb*vec3(1.25,1.15,.5)*uSunC*tr*sh*(1.-sn)*vA*(1.-wr*.6);
  vec3 H=normalize(uSun+V);c+=uSunC*.018*pow(max(dot(Nf,H),0.),14.)*sh*vA;o=vec4(fin(c,vW),a);return;}
 // bark and stone
 vec3 alb;vec4 nm;float L=vK;vec3 Nn=N;
 if(L>99.){L-=100.;vec3 w=pow(abs(N),vec3(4.));w/=w.x+w.y+w.z;vec3 q=vL*.42;alb=texture(uSurf,vec3(q.zy,L)).rgb*w.x+texture(uSurf,vec3(q.xz,L)).rgb*w.y+texture(uSurf,vec3(q.xy,L)).rgb*w.z;
  vec2 ax=texture(uSurfN,vec3(q.zy,L)).xy*2.-1.,ay=texture(uSurfN,vec3(q.xz,L)).xy*2.-1.,az=texture(uSurfN,vec3(q.xy,L)).xy*2.-1.;Nn=normalize(N+vec3(0.,ax.y,ax.x)*w.x+vec3(ay.x,0.,ay.y)*w.y+vec3(az.x,az.y,0.)*w.z);
  float ms=smoothstep(.45,.8,N.y+(n3(vL*3.)-.5)*.9)*(1.-vSn);alb=mix(alb,texture(uSurf,vec3(q.xz*1.5,0.)).rgb*vec3(.6,.75,.5),ms*.6*vT.g);}
 else{alb=texture(uSurf,vec3(vU,L)).rgb;nm=texture(uSurfN,vec3(vU,L));vec3 T=normalize(vec3(-N.z,0.,N.x)+1e-4);vec3 B=cross(N,T);vec2 d=nm.xy*2.-1.;Nn=normalize(N+T*d.x*1.1+B*d.y*.8);alb*=.6+.7*nm.b;}
 alb*=vT;float sn=vSn*smoothstep(.35,.7,Nn.y);alb=mix(alb,vec3(.8,.84,.9),sn);alb=mix(alb,vec3(dot(alb,vec3(.4,.5,.1))),uAsh*.7);
 if(see<.99&&ign(gl_FragCoord.xy)>see)discard;
 o=vec4(fin(lit(alb,Nn,V,.88,.03,shadow(vS,dot(N,uSun))*cloud(vW),vA),vW),1.);}`;
const FS_FLOD=`#version 300 es
precision highp float;uniform sampler2D uLeaf;in vec3 vW,vN,vL,vS,vT;in vec2 vU;flat in float vK,vSn;in float vA;void main(){if(vK<0.&&texture(uLeaf,vU).a<.4)discard;}`;
PG.flo=mkProg(VS_FLO,FS_FLO);PG.floD=mkProg(VS_FLO,FS_FLOD);

// ---- mesh building ----
const cellUV=(c,u,v)=>[(c[0]+3+u*(c[2]-6))/2048,(c[1]+3+(1-v)*(c[3]-6))/2048];   // u across, v up from the foot of the cell
function FM(){this.v=[];this.i=[]}
FM.prototype.vert=function(p,n,u,k,sw,ao){this.v.push(p[0],p[1],p[2],n[0],n[1],n[2],u[0],u[1],k,sw,ao,0);return this.v.length/12-1};
// a bark tube through points [x,y,z,radius]
FM.prototype.tube=function(P,seg,layer,rep,vs,s0,s1,ao0,ao1){let L=0,pr=null;for(let q=0;q<P.length;q++){const a=P[Math.max(q-1,0)],b=P[Math.min(q+1,P.length-1)],d=vnorm([b[0]-a[0],b[1]-a[1],b[2]-a[2]]),B_=basisY(d),t=q/(P.length-1),row=[];if(q)L+=Math.hypot(P[q][0]-P[q-1][0],P[q][1]-P[q-1][1],P[q][2]-P[q-1][2]);
    for(let k=0;k<=seg;k++){const an=k/seg*TAU,n=vadd(vmul(B_[0],Math.cos(an)),vmul(B_[2],Math.sin(an)));row.push(this.vert(vadd(P[q],vmul(n,P[q][3])),n,[k/seg*rep,L*vs],layer,lerp(s0,s1,t),lerp(ao0==null?.7:ao0,ao1==null?1:ao1,t)))}
    if(pr)for(let k=0;k<seg;k++)this.i.push(pr[k],pr[k+1],row[k],row[k],pr[k+1],row[k+1]);pr=row}return this};
// a leaf card: foot o, growing along up, sg segments that sag by bend; fold lifts its two halves into a shallow V. nc: crown centre for rounded normals
FM.prototype.card=function(o,up,side,w,h,cell,op){op=op||{};const c=LEAF[cell],sg=op.sg||1,fold=op.fold||0,U=vnorm(up),S=vnorm(vsub(side,vmul(U,side[0]*U[0]+side[1]*U[1]+side[2]*U[2])));let F=vcross(S,U);if(F[1]<0)F=vmul(F,-1);const cols=fold?[-1,0,1]:[-1,1];let pr=null;
  for(let q=0;q<=sg;q++){const t=q/sg,row=[];for(const x of cols){const p=vadd(vadd(o,vmul(U,h*t)),vmul(S,x*w*.5));p[1]-=(op.bend||0)*h*t*t;if(fold)for(let e=0;e<3;e++)p[e]+=F[e]*Math.abs(x)*fold*w*.5;
      let n=F;if(op.nc){n=vnorm(vadd(vmul(vnorm(vsub(p,op.nc)),op.nk==null?.8:op.nk),vmul(F,.25)))}else if(bendN(op))n=vnorm(vadd(F,vmul(U,(op.bend||0)*t*1.6)));if(op.up)n=vnorm(vlerp(n,[0,1,0],op.up));
      const a0=op.ao==null?1:op.ao,a1=op.ao1==null?a0:op.ao1;row.push(this.vert(p,n,cellUV(c,x*.5+.5,t),-1,(op.sw||0)*(op.sw0?1:t)+(op.swb||0),lerp(a0,a1,t)))}
    if(pr)for(let k=0;k<cols.length-1;k++)this.i.push(pr[k],pr[k+1],row[k],row[k],pr[k+1],row[k+1]);pr=row}return this};
const bendN=op=>op.bend>0;
const rdir=(r,y0,y1)=>{const a=r()*TAU,y=lerp(y0,y1,r()),k=Math.sqrt(Math.max(0,1-y*y));return[Math.cos(a)*k,y,Math.sin(a)*k]};
const perp=(r,d)=>{const a=r()*TAU;return vnorm(vcross(d,[Math.cos(a),r()-.5,Math.sin(a)]))};
const FLK=[];   // kinds: {name,h (height at scale 1),lods:[[mesh per variant] x3]}
function flKind(name,h,vars,make){const k={name,h,vars,lods:[[],[],[]],g:[]};for(let v=0;v<vars;v++)for(let l=0;l<3;l++){const m=new FM();make(m,v,l,RNG(name.length*131+v*17+name.charCodeAt(0)*7+3));k.lods[l][v]=flUpload(m)}FLK.push(k);return FLK.length-1}
function flUpload(m){const vao=gl.createVertexArray(),vb=gl.createBuffer(),ib=gl.createBuffer(),buf=gl.createBuffer();gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(m.v),gl.STATIC_DRAW);
  for(const[l,n,o]of[[0,3,0],[1,3,12],[2,2,24],[3,4,32]]){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,n,gl.FLOAT,false,48,o)}
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);const big=m.v.length/12>65535;gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,big?new Uint32Array(m.i):new Uint16Array(m.i),gl.STATIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER,buf);for(const l of[4,5]){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,4,gl.FLOAT,false,32,(l-4)*16);gl.vertexAttribDivisor(l,1)}gl.bindVertexArray(null);
  return{vao,buf,n:m.i.length,it:big?gl.UNSIGNED_INT:gl.UNSIGNED_SHORT,a:new Float32Array(8*64),c:0,cap:0}}
// ---- broadleaf trees: a leaning trunk, boughs that end in leafy clumps, crowns made of several clumps ----
function mkBroad(cells,tall,wide){return(m,v,l,r)=>{const H0=2.05*tall,lean=[(r()-.5)*.35,(r()-.5)*.35],top=[lean[0],H0,lean[1]],rt=.13+.03*r(),cl=[];
  const tr=[[0,-.12,0,rt*1.5],[lean[0]*.1,.12,lean[1]*.1,rt*1.08],[lean[0]*.45,H0*.5,lean[1]*.45,rt*.82],[top[0],top[1],top[2],rt*.5]];m.tube(tr,[9,6,4][l],SF.OAK,1,.55,0,.12,.55,.6);
  const nb=6+(r()*2|0);for(let i=0;i<nb;i++){const a=i/nb*TAU+r()*.7,t=.52+.48*(i%3)/2.4,s=[top[0]*t,H0*t,top[2]*t],rad=(.62+.32*r())*wide,e=[s[0]+Math.cos(a)*rad,H0*(.92+.34*r())+.28*(1-t)+.12,s[2]+Math.sin(a)*rad];cl.push([e,.5+.16*r()]);
    if(l<2){const md=vadd(vlerp(s,e,.5),[0,-.1,0]);m.tube([[...s,rt*.42],[...md,rt*.3],[...e,rt*.13]],l?3:5,SF.OAK,.5,.55,.1,.4,.5,.55)}}
  cl.push([[top[0]*1.1,H0+.78*tall,top[2]*1.1],.62]);cl.push([[top[0]+.2,H0+.35,top[2]-.15],.6]);
  const C=[top[0],H0+.25,top[2]],n=[150,46,15][l],w=[.52,.86,1.4][l];
  for(let i=0;i<n;i++){const k=cl[i%cl.length],d=rdir(r,-.45,1),q=Math.cbrt(.25+.75*r()),p=vadd(k[0],vmul([d[0],d[1]*.8,d[2]],k[1]*q)),ou=vnorm(vsub(p,C)),up=vnorm(vadd(vadd(vmul(ou,.8),vmul(d,.5)),[(r()-.5)*.8,.25*r(),(r()-.5)*.8])),cell=cells[i%cells.length],asp=LEAF[cell][2]/LEAF[cell][3];
    const rel=vlen(vsub(p,C))/(1.15*wide),ao=clamp((.2+.62*rel*rel+.3*ou[1])*(.7+.55*r()),.14,1),h=w*(1+.3*r())/ .8;
    m.card(vsub(p,vmul(up,h*.45)),up,perp(r,up),h*asp*1.12,h,cell,{nc:vlerp(C,k[0],.55),nk:.95,ao:ao*.8,ao1:Math.min(1,ao*1.12),sw:.6,swb:.35,sg:1})}}}
// ---- conifers: whorls of drooping sprays, shorter toward the top ----
function mkConifer(m,v,l,r){const H0=3.7,W=[22,12,6][l],nb=[6,5,4][l],slim=.82+v*.2;m.tube([[0,-.1,0,.15],[0,.3,0,.11],[0,H0*.6,0,.07],[0,H0*.97,0,.015]],[8,5,3][l],SF.PINE,1,.6,0,.25,.5,.9);
  for(let i=0;i<W;i++){const t=i/(W-1),y=.42+(H0-.62)*Math.pow(t,.92),R=(1.12*Math.pow(1-t,.82)+.14)*slim*(.88+.24*r()),off=i*2.4+v;
    for(let k=0;k<nb;k++){if(l===0&&r()<.1)continue;const a=off+k/nb*TAU+(r()-.5)*.4,dr=lerp(-.34,.55,t)+(r()-.5)*.16,d=[Math.cos(a)*Math.cos(dr),Math.sin(dr),Math.sin(a)*Math.cos(dr)],sd=[-Math.sin(a),0,Math.cos(a)],ln=R*(l===2?1.25:1.08),wd=ln*[.86,1.05,1.5][l];
      m.card([0,y,0],d,sd,wd,ln,'pine',{sg:l?1:2,bend:.16,nc:[0,y-R*.7,0],nk:.7,ao:.3+.15*t,ao1:.95,sw:.35,swb:.1,fold:0});if(l<1)m.card([0,y-.02,0],d,[sd[0]*.35,.94,sd[2]*.35],wd*.62,ln*.96,'pine',{nc:[0,y-R*.7,0],nk:.7,ao:.25,ao1:.85,sw:.35,swb:.1})}}
  for(let k=0;k<2;k++)m.card([0,H0-.5,0],[0,1,0],[Math.cos(k*1.6),0,Math.sin(k*1.6)],.42,.72,'pine',{nc:[0,H0-.6,0],ao:.8,ao1:1,sw:.4,swb:.3})}
// ---- scale trees of the coal forests: a diamond-patterned pole that forks again and again, a brush of grassy leaves on every tip ----
function mkScale(m,v,l,r){const H0=3.9+v*.5,dep=[3,2,1][l],rt=.17;m.tube([[0,-.12,0,rt*1.75],[0,.14,0,rt*1.16],[.03,H0*.5,.02,rt*.94],[.05,H0,.02,rt*.72]],[10,7,4][l],SF.SCALETREE,1,.42,0,.18,.55,.9);
  const tuft=(p,d,s,n)=>{for(let i=0;i<n;i++){const e=vnorm(vadd(d,vmul(rdir(r,-.2,.7),.34)));m.card(vsub(p,vmul(e,.3*s)),e,perp(r,e),1.02*s,1.02*s,'crown',{nc:vsub(p,vmul(d,.25*s)),nk:.75,ao:.45,ao1:1,sw:.5,swb:.35})}};
  const fork=(p,d,len,rad,k,a)=>{const n=k===dep?3:2;for(let i=0;i<n;i++){const an=a+i/n*TAU+(r()-.5)*.5,s=.62,e=vnorm(vadd(d,[Math.cos(an)*s,(k===dep?.05:.12),Math.sin(an)*s])),q=vadd(p,vmul(e,len));m.tube([[...p,rad],[...q,rad*.68]],l?4:6,SF.SCALETREE,.6,.42,.18,.4,.8,.9);if(k>1)fork(q,e,len*.72,rad*.68,k-1,an+1.3);else{tuft(q,e,l===2?1.25:l?.95:.8,l===2?3:l?4:5);if(l<1)tuft(vlerp(p,q,.55),e,.55,2)}}};
  fork([.05,H0-.04,.02],[0,1,0],.72,rt*.7,dep,v*1.1)}
// ---- fronds from a point: ferns, tree ferns and cycads ----
function fronds(m,r,c,n,len,wid,cell,el0,el1,bend,sg,fold,ao0){for(let i=0;i<n;i++){const a=i*2.39996+(r()-.5)*.4,el=lerp(el0,el1,(i+.5)/n)+(r()-.5)*.14,L_=len*(.82+.3*r()),d=[Math.cos(a)*Math.cos(el),Math.sin(el),Math.sin(a)*Math.cos(el)];
    m.card(vadd(c,vmul([Math.cos(a),0,Math.sin(a)],.02)),d,[-Math.sin(a),0,Math.cos(a)],wid*(.9+.2*r()),L_,typeof cell==='string'?cell:cell[i%cell.length],{sg,bend,fold,ao:ao0,ao1:1,sw:.5,up:.35})}}
function mkFern(m,v,l,r){fronds(m,r,[0,-.02,0],[11,7,5][l],.98,[.4,.46,.56][l],['fern','fern2'],1.15,.42,.5,[5,3,2][l],l<2?-.22:0,.35);if(l===0)fronds(m,r,[0,0,0],4,.62,.26,'fern2',1.4,1.05,.18,3,-.25,.5)}
function mkTreeFern(m,v,l,r){const H0=1.75+v*.55,x=.12*(v-.5);m.tube([[0,-.1,0,.21],[0,.2,0,.15],[x*.5,H0*.55,0,.105],[x,H0,0,.12]],[9,6,4][l],SF.FERNTREE,1,.5,0,.1,.55,.7);
  fronds(m,r,[x,H0-.02,0],[17,11,7][l],1.42,[.5,.56,.72][l],['fern','fern2'],1.2,.05,.52,[6,3,2][l],l<2?-.2:0,.35);if(l<1)for(let i=0;i<5;i++){const a=i*1.3;m.card([x,H0-.05,0],[Math.cos(a)*.5,-.8,Math.sin(a)*.5],[-Math.sin(a),0,Math.cos(a)],.3,.75,'straw',{ao:.35,ao1:.5})}}
function mkCycad(m,v,l,r){const H0=.55+v*.5;m.tube([[0,-.08,0,.24],[0,.2,0,.23],[0,H0,0,.17]],[10,7,5][l],SF.PINE,1.2,.9,0,0,.55,.75);fronds(m,r,[0,H0-.04,0],[22,14,8][l],1.28,[.36,.42,.52][l],'cycad',1.35,.1,.34,[4,3,2][l],l<2?.3:0,.4)}
// ---- horsetails: jointed stems with a wheel of needles at every joint ----
function mkHorse(m,v,l,r){const st=[3,2,1][l],g=cellUV(LEAF.oak,.52,.62);for(let s=0;s<st;s++){const a=s*2.2+v,ox=s?Math.cos(a)*.24:0,oz=s?Math.sin(a)*.24:0,H0=(1.5+.5*r())*(s?.72:1)*(1+v*.35),J=[9,6,4][l],b0=m.v.length;m.tube([[ox,-.05,oz,.045],[ox,H0,oz,.012]],l?4:6,-1,0,0,0,.4,.5,1);for(let q=b0;q<m.v.length;q+=12){m.v[q+6]=g[0];m.v[q+7]=g[1]}
    for(let j=0;j<J;j++){const t=(j+.6)/J,y=H0*(.16+.82*t),R=(.4*(1-t*.72)+.03)*(s?.8:1),up=.3+.35*t,c=LEAF.whorl,ce=m.vert([ox,y,oz],[0,1,0],cellUV(c,.5,.5),-1,.3*t,.55),K=l<2?8:4,ro=r()*TAU;let f=null,p=null;
      for(let k=0;k<K;k++){const an=k/K*TAU+ro,uv=k/K*TAU,rr=K===4?1.35:1.06,q=m.vert([ox+Math.cos(an)*R*rr,y+R*up,oz+Math.sin(an)*R*rr],vnorm([Math.cos(an)*.35,1,Math.sin(an)*.35]),cellUV(c,.5+Math.cos(uv)*.5*Math.min(rr,1),.5+Math.sin(uv)*.5*Math.min(rr,1)),-1,.3*t+.2,1);if(p!=null)m.i.push(ce,p,q);else f=q;p=q}m.i.push(ce,p,f)}}}
const crossed=(cell,n,w,h,o)=>(m,v,l,r)=>{const k=Math.max(1,l===0?n:l===1?Math.ceil(n*.6):Math.min(2,n));for(let i=0;i<k;i++){const a=i/k*PI+v*.5+r()*.3,ox=(r()-.5)*(o&&o.sp||.2),oz=(r()-.5)*(o&&o.sp||.2),c=typeof cell==='string'?cell:cell[(i+v)%cell.length];m.card([ox,-.03,oz],[(r()-.5)*.25,1,(r()-.5)*.25],[Math.cos(a),0,Math.sin(a)],w*(.85+.3*r()),h*(.85+.3*r()),c,{up:.82,ao:.45,ao1:1,sw:.7,sg:l?1:2,bend:0})}};
function mkShrub(cells){return(m,v,l,r)=>{const n=[44,16,7][l],w=[.42,.66,.95][l],C=[0,.1,0],lob=[[0,.36,0,.36],[.3,.24,.12,.3],[-.24,.26,-.2,.3],[.02,.22,-.32,.26]];for(let i=0;i<n;i++){const k=lob[i%4],d=rdir(r,-.1,1),p=vadd(k,vmul(d,k[3]*(.55+.45*r()))),up=vnorm(vadd(vmul(d,.9),[(r()-.5)*.7,.45,(r()-.5)*.7])),cell=cells[i%cells.length],h=w*(.9+.3*r())*1.15,asp=LEAF[cell][2]/LEAF[cell][3];
    m.card(vsub(p,vmul(up,h*.45)),up,perp(r,up),h*asp*1.15,h,cell,{nc:C,nk:.95,ao:clamp(.25+p[1]*.7,.25,.8),ao1:clamp(.55+p[1]*.7,.4,1),sw:.4,swb:.1})}}}
function mkDry(m,v,l,r){const n=[9,6,3][l];for(let i=0;i<n;i++){const a=i*2.4,e=.5+.7*r(),d=[Math.cos(a)*Math.cos(e),Math.sin(e),Math.sin(a)*Math.cos(e)];m.card([0,-.03,0],d,perp(r,d),.62,.7,i%3===2&&v?'straw':'twig',{up:.5,ao:.5,ao1:1,sw:.3})}}
function mkDead(m,v,l,r){const br=(p,d,len,rad,k)=>{const q=vadd(p,vmul(d,len)),md=vadd(vlerp(p,q,.5),vmul(rdir(r,-1,1),len*.08));m.tube([[...p,rad],[...md,rad*.82],[...q,rad*.6]],l?4:7,SF.OAK,.6,.6,.02,.1,.8,1);if(k>0)for(let i=0;i<(k===3?3:2);i++)br(q,vnorm(vadd(vmul(d,.8),vmul(rdir(r,-.1,.8),.75))),len*.66,rad*.58,k-1);else if(l<2)m.card(q,d,perp(r,d),.4,.45,'twig',{ao:1,up:.3})};br([0,-.1,0],vnorm([(r()-.5)*.2,1,(r()-.5)*.2]),1.05,.12,[3,2,1][l])}
// ---- stones: a sphere cut by random planes, then roughened ----
function mkRock(layer){return(m,v,l,r)=>{const R=[14,9,6][l],cut=[];for(let i=0;i<11;i++)cut.push([rdir(r,-1,1),.62+.3*r()]);const sx=1+.35*r(),sy=.62+.25*r(),sz=.8+.3*r(),f=d=>{let k=1.05;for(const[c,h]of cut){const q=d[0]*c[0]+d[1]*c[1]+d[2]*c[2];if(q>0)k=Math.min(k,h/q)}k*=1+.07*(vnoise(d[0]*3+d[1]*2+9+v*7,d[2]*3-d[1]*2+4)-.5)*2;return[d[0]*k*sx*.55,d[1]*k*sy*.55+.12,d[2]*k*sz*.55]},id=[];
  for(let j=0;j<=R;j++){const th=j/R*PI,row=[];for(let i=0;i<=R*2;i++){const a=(i%(R*2))/(R*2)*TAU,D=(t,b)=>[Math.sin(t)*Math.cos(b),Math.cos(t),Math.sin(t)*Math.sin(b)],e=.09,p=f(D(th,a)),t0=clamp(th,.05,PI-.05),pa=f(D(t0,a+e)),pb=f(D(t0,a-e)),pc=f(D(t0+e,a)),pd=f(D(t0-e,a));let n=vnorm(vcross(vsub(pd,pc),vsub(pa,pb)));if(n[0]*p[0]+n[1]*(p[1]-.12)+n[2]*p[2]<0)n=vmul(n,-1);row.push(m.vert(p,n,[0,0],100+layer,0,clamp(.45+p[1]*1.4,.35,1)))}id.push(row)}
  for(let j=0;j<R;j++)for(let i=0;i<R*2;i++)m.i.push(id[j][i],id[j][i+1],id[j+1][i],id[j+1][i],id[j][i+1],id[j+1][i+1])}}
function mkLog(m,v,l,r){const L_=1.5+v*.5;m.tube([[-L_/2,.13,0,.02],[-L_/2+.01,.13,0,.17],[0,.12,.05,.155],[L_/2-.01,.1,0,.13],[L_/2,.1,0,.02]],[10,7,5][l],v?SF.SCALETREE:SF.OAK,1,.5,0,0,.6,.7);if(l<2)fronds(m,r,[.3,.22,0],3,.4,.18,'fern2',1.2,.5,.4,2,0,.6)}
function mkCactus(m,v,l,r){const g=cellUV(LEAF.oak,.52,.62),col=(P,s)=>{const b=m.v.length;m.tube(P,s,-1,0,0,0,0,.6,1);for(let q=b;q<m.v.length;q+=12){m.v[q+6]=g[0];m.v[q+7]=g[1];const k=Math.round((q-b)/12)%(s+1);if(k%2){m.v[q]-=m.v[q+3]*.035;m.v[q+2]-=m.v[q+5]*.035;m.v[q+10]*=.5}}};const s=l?8:16;col([[0,-.05,0,.12],[0,.6,0,.15],[0,1.25,0,.13],[0,1.36,0,.03]],s);for(const[sd,y]of[[1,.55],[-1,.75]])col([[sd*.1,y,0,.07],[sd*.33,y+.03,0,.085],[sd*.38,y+.42,0,.08],[sd*.38,y+.5,0,.02]],s)}
function mkFlat(cell,w){return(m,v,l,r)=>{const n=l?1:2;for(let i=0;i<n;i++){const a=i*1.1+v,e=.3;m.card([-Math.cos(a)*w*.5+(i?.12:0),.035+i*.03,-Math.sin(a)*w*.5],[Math.cos(a),.03,Math.sin(a)],[-Math.sin(a),0,Math.cos(a)],w,w,cell,{up:.9,ao:.8,ao1:.8})}}}
let FK=null;
function floraMeshes(){if(FK)return;FK={fern:flKind('fern',.8,3,mkFern),treefern:flKind('treefern',3,2,mkTreeFern),horse:flKind('horsetail',1.9,2,mkHorse),scale:flKind('scaletree',6,2,mkScale),conifer:flKind('conifer',3.7,2,mkConifer),cycad:flKind('cycad',1.8,2,mkCycad),
  oak:flKind('oak',3.2,2,mkBroad(['oak'],1,1)),ash:flKind('ash',3.4,2,mkBroad(['ash','ash','aspen'],1.12,.9)),aspen:flKind('aspen',3.6,1,mkBroad(['aspen'],1.2,.78)),
  grass:flKind('grass',.7,2,crossed('grass',4,.95,.78,{sp:.3})),reed:flKind('reed',1.6,2,crossed('reed',4,.42,1.55,{sp:.35})),turf:flKind('turf',.4,2,crossed('turf',3,.95,.42,{sp:.45})),straw:flKind('straw',.4,2,crossed('straw',3,.95,.42,{sp:.45})),
  shrub:flKind('shrub',.8,2,mkShrub(['ash','aspen'])),pshrub:flKind('pshrub',.8,2,mkShrub(['fern2','ash'])),dry:flKind('dryshrub',.7,2,mkDry),cactus:flKind('cactus',1.3,1,mkCactus),dead:flKind('deadtree',2.6,2,mkDead),rock:flKind('rock',.7,3,mkRock(SF.STONE)),crag:flKind('crag',.7,2,mkRock(SF.CLIFF)),log:flKind('log',.3,2,mkLog),
  white:flKind('white',.4,1,crossed('white',2,.5,.5,{sp:.3})),yellow:flKind('yellow',.4,1,crossed('yellow',2,.5,.5,{sp:.3})),violet:flKind('violet',.4,1,crossed('violet',2,.5,.5,{sp:.3})),rosette:flKind('rosette',.1,2,mkFlat('rosette',.6)),moss:flKind('sprout',.3,2,crossed(['fern2','fern'],3,.16,.42,{sp:.3}))}}
// ---- the plants on the map: a master list, culled and sorted into detail levels whenever the view has moved enough ----
const FLO={n:0,k:new Uint8Array(0),d:null,cover:{n:0,k:new Uint8Array(0),d:null},drawn:0,tris:0,key:null};
function flPut(L,kind,v,x,y,z,s,rot,tr,tg,tb){if(L.n>=L.k.length){const c=Math.max(4096,L.k.length*2),k=new Uint8Array(c),d=new Float32Array(c*8);k.set(L.k);if(L.d)d.set(L.d);L.k=k;L.d=d}
  L.k[L.n]=kind*4+v%FLK[kind].vars;const o=L.n*8,d=L.d;d[o]=x;d[o+1]=y;d[o+2]=z;d[o+3]=s;d[o+4]=rot;d[o+5]=tr;d[o+6]=tg;d[o+7]=tb;L.n++}
function flPush(g,d,o){if((g.c+1)*8>g.a.length){const a=new Float32Array(g.a.length*2);a.set(g.a);g.a=a}g.a.set(d.subarray(o,o+8),g.c*8);g.c++}
// frustum with a margin, so small camera moves between two sorts never show a missing plant
function floraCull(force){const C=CAM,k=[C.x,C.y,C.z,C.yaw,C.pitch,C.dist,FLO.n,FLO.cover.n],p=FLO.key,tol=Math.max(1.2,C.dist*.035);
  if(!force&&p&&p[6]===k[6]&&p[7]===k[7]&&!FLO.dirty&&Math.hypot(k[0]-p[0],k[1]-p[1],k[2]-p[2])<tol&&Math.abs(k[3]-p[3])<.05&&Math.abs(k[4]-p[4])<.05)return;FLO.key=k;FLO.dirty=false;
  for(const K of FLK)for(const l of K.lods)for(const g of l)g.c=0;const m=C.VP,f=C.Pm[5]*.5*VIEW.h,q0=(Q.name==='LOW'?230:Q.name==='MEDIUM'?150:Q.name==='HIGH'?100:55),q1=q0*.33,mn=Q.name==='MAX'?1.2:Q.name==='LOW'?4:2.4;FLO.drawn=0;
  for(const L of[FLO,FLO.cover]){const d=L.d;for(let i=0;i<L.n;i++){const o=i*8,x=d[o],y=d[o+1],z=d[o+2],kd=L.k[i],K=FLK[kd>>2],h=K.h*d[o+3],w=m[3]*x+m[7]*(y+h*.5)+m[11]*z+m[15],pad=h*2+w*.12+2.5;if(w<-h)continue;
      const cx=m[0]*x+m[4]*(y+h*.5)+m[8]*z+m[12],cy=m[1]*x+m[5]*(y+h*.5)+m[9]*z+m[13];if(cx>w+pad*2||cx<-w-pad*2||cy>w+pad*2||cy<-w-pad*2.6)continue;const px=h*f/Math.max(w,1);if(px<mn)continue;
      flPush(K.lods[px>q0?0:px>q1?1:2][kd&3],d,o);FLO.drawn++}}
  FLO.tris=0;for(const K of FLK)for(const l of K.lods)for(const g of l)if(g.c){FLO.tris+=g.n/3*g.c;gl.bindBuffer(gl.ARRAY_BUFFER,g.buf);if(g.c>g.cap){g.cap=Math.ceil(g.c*1.4);gl.bufferData(gl.ARRAY_BUFFER,g.cap*32,gl.DYNAMIC_DRAW)}gl.bufferSubData(gl.ARRAY_BUFFER,0,g.a,0,g.c*8)}}
function drawFlora(depth){for(let k=0;k<FLK.length;k++){const K=FLK[k];if(depth&&(k===FK.turf||k===FK.straw||k===FK.rosette||k===FK.moss))continue;for(const l of K.lods)for(const g of l)if(g.c){gl.bindVertexArray(g.vao);gl.drawElementsInstanced(gl.TRIANGLES,g.n,g.it,0,g.c)}}gl.bindVertexArray(null)}

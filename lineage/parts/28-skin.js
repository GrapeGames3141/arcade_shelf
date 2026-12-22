// ===== skin: blend a species' soft parts into one smooth surface, then weight it to the skeleton =====
// Signed distance field of the parts (smooth union) -> surface nets on a grid -> vertices snapped onto the surface.
// Each vertex gets the colour and material of the nearest part, two bone weights, and occlusion sampled from the field.
// The head can have a finer grid of its own (P.hbox). Horns, plates, eyes and other extras are baked into the same mesh.
// Three levels of detail per species; built when the species is first drawn (see skinWork).
// Vertex (16 floats): position, normal, colour + material, two bones + weight + occlusion, limb flag (which way hair lies), hair length.
function sdEll(q,x,y,z){const dx=x-q.c[0],dy=y-q.c[1],dz=z-q.c[2],X=q.bas[0],Y=q.bas[1],Z=q.bas[2];
  const a=(dx*X[0]+dy*X[1]+dz*X[2])*q.ir[0],b=(dx*Y[0]+dy*Y[1]+dz*Y[2])*q.ir[1],c=(dx*Z[0]+dy*Z[1]+dz*Z[2])*q.ir[2];
  const k0=Math.sqrt(a*a+b*b+c*c),k1=Math.sqrt(a*a*q.ir[0]*q.ir[0]+b*b*q.ir[1]*q.ir[1]+c*c*q.ir[2]*q.ir[2]);return k1>1e-9?k0*(k0-1)/k1:-q.rmin}
// round cone between a (radius ra) and b (radius rb), exact (after Inigo Quilez)
function sdRC(q,x,y,z){const px=x-q.a[0],py=y-q.a[1],pz=z-q.a[2],bx=q.ba[0],by=q.ba[1],bz=q.ba[2],l2=q.l2;
  const yy=px*bx+py*by+pz*bz,zz=yy-l2,qx=px*l2-bx*yy,qy=py*l2-by*yy,qz=pz*l2-bz*yy,x2=qx*qx+qy*qy+qz*qz,y2=yy*yy*l2,z2=zz*zz*l2,k=Math.sign(q.rr)*q.rr*q.rr*x2;
  if(Math.sign(zz)*q.a2*z2>k)return Math.sqrt(x2+z2)*q.il2-q.rb;
  if(Math.sign(yy)*q.a2*y2<k)return Math.sqrt(x2+y2)*q.il2-q.ra;
  return(Math.sqrt(x2*q.a2*q.il2)+yy*q.rr)*q.il2-q.ra}
// a loft: elliptical cross-sections along a midline in the x = 0 plane. n samples of z, y, half width, radius above, radius below, arc length
let LFS=0;   // arc length at the point last measured, for bone weights
// q.win: when set, only samples near that index are searched (the caller knows the point is close to the last one)
function sdLoft(q,x,y,z){const D=q.d,n=q.n;let bi=0,bd=1e18;if(q.win>=0)bi=q.win;else for(let i=0;i<n;i+=4){const o=i*8,a=z-D[o],b=y-D[o+1],e=a*a+b*b;if(e<bd){bd=e;bi=i}}
  let lo=Math.max(0,bi-4),hi=Math.min(n-2,bi+4),bt=0;bd=1e18;for(let i=lo;i<=hi;i++){const o=i*8,sz=D[o+8]-D[o],sy=D[o+9]-D[o+1],l2=sz*sz+sy*sy;let t=((z-D[o])*sz+(y-D[o+1])*sy)/l2;t=t<0?0:t>1?1:t;const a=z-D[o]-sz*t,b=y-D[o+1]-sy*t,e=a*a+b*b;if(e<bd){bd=e;bi=i;bt=t}}
  q.lb=bi;const o=bi*8,p=o+8,t=bt,cz=D[o]+(D[p]-D[o])*t,cy=D[o+1]+(D[p+1]-D[o+1])*t,rx=D[o+2]+(D[p+2]-D[o+2])*t,ru=D[o+3]+(D[p+3]-D[o+3])*t,rd=D[o+4]+(D[p+4]-D[o+4])*t,tz=D[o+6]+(D[p+6]-D[o+6])*t,ty=D[o+7]+(D[p+7]-D[o+7])*t;LFS=D[o+5]+(D[p+5]-D[o+5])*t;
  const dz=z-cz,dy=y-cy,w=dz*tz+dy*ty,v=dy*tz-dz*ty,ry=v>0?ru:rd,rw=Math.min(rx,ry),a=x/rx,b=v/ry,c=w/rw,k0=Math.sqrt(a*a+b*b+c*c),k1=Math.sqrt(a*a/(rx*rx)+b*b/(ry*ry)+c*c/(rw*rw));return k1>1e-9?k0*(k0-1)/k1:-rw}
// stations [z, y, half width, up, down] -> a smooth densely sampled loft
function mkLoft(st,m){const n=(st.length-1)*m+1,d=new Float32Array(n*8),cr=(a,b,c,e,t)=>.5*(2*b+(c-a)*t+(2*a-5*b+4*c-e)*t*t+(3*b-a-3*c+e)*t*t*t);let s=0;
  for(let i=0;i<n;i++){const k=Math.min(i/m|0,st.length-2),t=i/m-k,A=st[Math.max(k-1,0)],B=st[k],C=st[k+1],E=st[Math.min(k+2,st.length-1)];for(let c=0;c<5;c++)d[i*8+c]=c<2?cr(A[c],B[c],C[c],E[c],t):Math.max(cr(A[c],B[c],C[c],E[c],t),.004);if(i)s+=Math.hypot(d[i*8]-d[i*8-8],d[i*8+1]-d[i*8-7]);d[i*8+5]=s}
  for(let i=0;i<n;i++){const a=Math.max(i-1,0)*8,b=Math.min(i+1,n-1)*8,z=d[b]-d[a],y=d[b+1]-d[a+1],l=Math.hypot(z,y)||1;d[i*8+6]=z/l;d[i*8+7]=y/l}return{d,n,len:s}}
// where on a loft: arc length s, angle an round the section (0 = the animal's left, PI/2 = up); k scales the radii
function loftPt(L,s,an,k){const D=L.d;let i=0;while(i<L.n-2&&D[(i+1)*8+5]<s)i++;const o=i*8,p=o+8,t=clamp((s-D[o+5])/((D[p+5]-D[o+5])||1),0,1),g=c=>D[o+c]+(D[p+c]-D[o+c])*t,sa=Math.sin(an),v=(sa>0?g(3):g(4))*sa*(k||1);return{p:[Math.cos(an)*g(2)*(k||1),g(1)+v*g(6),g(0)-v*g(7)],n:vnorm([Math.cos(an)/g(2),sa/(sa>0?g(3):g(4))*g(6),-sa/(sa>0?g(3):g(4))*g(7)]),t:[0,g(7),g(6)],u:[0,g(6),-g(7)],w:g(2),up:g(3),dn:g(4),c:[0,g(1),g(0)]}}
const sdPart=(q,x,y,z)=>q.t===1?sdRC(q,x,y,z):q.t===2?sdLoft(q,x,y,z):sdEll(q,x,y,z);
function sminK(a,b,k){const h=Math.max(k-Math.abs(a-b),0)/k;return Math.min(a,b)-h*h*k*.25}
function prepParts(P){const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];
  for(const q of P.parts){let a,b;
    if(q.t===0){const m=Math.max(q.r[0],q.r[1],q.r[2]);q.ir=[1/q.r[0],1/q.r[1],1/q.r[2]];q.rmin=Math.min(q.r[0],q.r[1],q.r[2]);a=vsub(q.c,[m,m,m]);b=vadd(q.c,[m,m,m])}
    else if(q.t===2){a=[1e9,1e9,1e9];b=[-1e9,-1e9,-1e9];for(let i=0;i<q.n;i++){const o=i*8,D=q.d,r=Math.max(D[o+3],D[o+4]);a[0]=Math.min(a[0],-D[o+2]);b[0]=Math.max(b[0],D[o+2]);a[1]=Math.min(a[1],D[o+1]-r);b[1]=Math.max(b[1],D[o+1]+r);a[2]=Math.min(a[2],D[o]-r);b[2]=Math.max(b[2],D[o]+r)}}
    else{let d=vsub(q.b,q.a);if(vlen(d)<Math.abs(q.ra-q.rb)+1e-3){d=vmul(vnorm(d.some(v=>v)?d:[0,1,0]),Math.abs(q.ra-q.rb)+2e-3);q.b=vadd(q.a,d)}
      const m=Math.max(q.ra,q.rb);q.ba=d;q.l2=d[0]*d[0]+d[1]*d[1]+d[2]*d[2];q.rr=q.ra-q.rb;q.a2=q.l2-q.rr*q.rr;q.il2=1/q.l2;
      a=[Math.min(q.a[0],q.b[0])-m,Math.min(q.a[1],q.b[1])-m,Math.min(q.a[2],q.b[2])-m];b=[Math.max(q.a[0],q.b[0])+m,Math.max(q.a[1],q.b[1])+m,Math.max(q.a[2],q.b[2])+m]}
    q.lo=a;q.hi=b;for(let i=0;i<3;i++){lo[i]=Math.min(lo[i],a[i]);hi[i]=Math.max(hi[i],b[i])}}
  P.lo=lo;P.hi=hi;P.size=Math.max(hi[0]-lo[0],hi[1]-lo[1],hi[2]-lo[2])}
// the blended field at one point; parts whose box (grown by their blend radius and mg) misses the point are skipped
function fieldAt(P,x,y,z,mg){let d=1e3;for(const q of P.parts){const m=q.k+mg;if(x<q.lo[0]-m||x>q.hi[0]+m||y<q.lo[1]-m||y>q.hi[1]+m||z<q.lo[2]-m||z>q.hi[2]+m)continue;d=sminK(d,sdPart(q,x,y,z),q.k)}return d}
const SN_CORN=[[0,0,0],[1,0,0],[0,1,0],[1,1,0],[0,0,1],[1,0,1],[0,1,1],[1,1,1]],SN_EDGE=[[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]];
// one level of detail: the body on a grid with cells of size R (for a trunk about 1.2 long), a finer head at the closest level, and the extras
function skinMeshes(P,R,lod){const h=R*Math.sqrt(P.len/1.2);if(lod||!P.hbox)return[skinGrid(P,h,P.lo,P.hi,null,false)];
  const b=P.hbox,hs=Math.max(b[3]-b[0],b[4]-b[1],b[5]-b[2]);return[skinGrid(P,h,P.lo,P.hi,b,false,h),skinGrid(P,clamp(hs*R*1.15,h*.3,h),b.slice(0,3),b.slice(3),b,true,h)]}
function buildSkinLOD(P,R,lod){const vs=[],ix=[];let nv=0;const add=m=>{vs.push(m.v);for(let i=0;i<m.idx.length;i++)ix.push(m.idx[i]+nv);nv+=m.v.length/16};
  for(const m of skinMeshes(P,R,lod))add(m);
  const mn=lod===0?0:lod===1?P.size*.045:P.size*.1;for(const a of P.acc)if(a.sz>=mn)add(bakeAcc(a,lod));for(const s of P.sheets||[])if(!lod||s.sz>=mn)add(s.make(lod));
  const v=new Float32Array(nv*16);let o=0;for(const a of vs){v.set(a,o);o+=a.length}return{v,idx:nv>65535?new Uint32Array(ix):new Uint16Array(ix),nv}}
// a rigid extra (sphere, cone, taper or tube with its rest matrix) as skinned vertices
let PMLOW=null;
function bakeAcc(a,lod){if(!PMLOW)PMLOW={[SPH]:meshSphere(8,5),[CONE]:meshCone(6),[CYL]:meshCyl(6),[TAP]:meshTaper(6,.78)};const m=(lod||a.low)&&PMLOW[a.pr]||PMESH[a.pr],A=a.M,n=m.v.length/6,v=new Float32Array(n*16),s2=[0,1,2].map(c=>Math.max(A[c*4]**2+A[c*4+1]**2+A[c*4+2]**2,1e-12));if(a.pr===SPH||a.pr===CONE)if(!m.fx){fixWinding(m.v,m.idx);m.fx=1}
  for(let i=0;i<n;i++){const x=m.v[i*6],y=m.v[i*6+1],z=m.v[i*6+2],nx=m.v[i*6+3]/s2[0],ny=m.v[i*6+4]/s2[1],nz=m.v[i*6+5]/s2[2],N_=vnorm([A[0]*nx+A[4]*ny+A[8]*nz,A[1]*nx+A[5]*ny+A[9]*nz,A[2]*nx+A[6]*ny+A[10]*nz]);
    v.set([A[0]*x+A[4]*y+A[8]*z+A[12],A[1]*x+A[5]*y+A[9]*z+A[13],A[2]*x+A[6]*y+A[10]*z+A[14],...N_,...a.col,a.mat,a.bone,a.bone,1,a.ao==null?1:a.ao,1,0],i*16)}
  const det=A[0]*(A[5]*A[10]-A[6]*A[9])-A[4]*(A[1]*A[10]-A[2]*A[9])+A[8]*(A[1]*A[6]-A[2]*A[5]);let idx=m.idx;if(det<0){idx=m.idx.slice();for(let i=0;i<idx.length;i+=3){const q=idx[i+1];idx[i+1]=idx[i+2];idx[i+2]=q}}return{v,idx}}
// the blended surface inside the box lo..hi. cut: with inside, keep only cells in the cut box; without, leave them out, but run on
// for LAP cells under the other mesh, sunk a little below it, so there is never a slit between the two. hb: the cell size that sets how
// widely bones blend; it must be the same for both, or the seam opens when the animal bends
const LAP=3.2;
function skinGrid(P,h,lo,hi,cut,inside,hb){const mg=2*h,o=[lo[0]-3*h,lo[1]-3*h,lo[2]-3*h];
  const nx=Math.ceil((hi[0]-lo[0])/h)+7,ny=Math.ceil((hi[1]-lo[1])/h)+7,nz=Math.ceil((hi[2]-lo[2])/h)+7,F=new Float32Array(nx*ny*nz).fill(1e3);
  for(const q of P.parts){const m=q.k+mg,i0=Math.max(0,Math.floor((q.lo[0]-m-o[0])/h)),i1=Math.min(nx-1,Math.ceil((q.hi[0]+m-o[0])/h)),j0=Math.max(0,Math.floor((q.lo[1]-m-o[1])/h)),j1=Math.min(ny-1,Math.ceil((q.hi[1]+m-o[1])/h)),k0=Math.max(0,Math.floor((q.lo[2]-m-o[2])/h)),k1=Math.min(nz-1,Math.ceil((q.hi[2]+m-o[2])/h));
    // whole blocks far from the surface are skipped (outside) or filled in one go (deep inside)
    const BL=6,hd=h*BL*.5*1.7321;for(let K=k0;K<=k1;K+=BL)for(let J=j0;J<=j1;J+=BL)for(let I=i0;I<=i1;I+=BL){const K1=Math.min(K+BL-1,k1),J1=Math.min(J+BL-1,j1),I1=Math.min(I+BL-1,i1);q.win=-1;const dc=sdPart(q,o[0]+(I+I1)*.5*h,o[1]+(J+J1)*.5*h,o[2]+(K+K1)*.5*h);
      if(dc>hd*1.25+q.k+mg)continue;const deep=dc<-(hd*1.6+q.k+mg);if(q.t===2)q.win=q.lb;
      for(let k=K;k<=K1;k++){const z=o[2]+k*h;for(let j=J;j<=J1;j++){const y=o[1]+j*h;let id=nx*(j+ny*k)+I;for(let i=I;i<=I1;i++,id++)F[id]=sminK(F[id],deep?dc:sdPart(q,o[0]+i*h,y,z),q.k)}}}q.win=-1}
  // surface nets: one vertex per cell the surface passes through, one quad per grid edge it crosses
  const cx=nx-1,cy=ny-1,cell=new Int32Array(cx*cy*(nz-1)).fill(-1),pos=[],v=new Float32Array(8);
  const ov=cut?(inside?0:h*LAP):0,inCut=(i,j,k)=>{const x=o[0]+(i+.5)*h,y=o[1]+(j+.5)*h,z=o[2]+(k+.5)*h;return x>cut[0]+ov&&x<cut[3]-ov&&y>cut[1]+ov&&y<cut[4]-ov&&z>cut[2]+ov&&z<cut[5]-ov};
  for(let k=0;k<nz-1;k++)for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){let mask=0;
    for(let c=0;c<8;c++){const cc=SN_CORN[c],val=F[(i+cc[0])+nx*((j+cc[1])+ny*(k+cc[2]))];v[c]=val;if(val<0)mask|=1<<c}
    if(mask===0||mask===255||cut&&inCut(i,j,k)!==inside)continue;let sx=0,sy=0,sz=0,n=0;
    for(const e of SN_EDGE){const a=v[e[0]],b=v[e[1]];if((a<0)===(b<0))continue;const t=a/(a-b),c0=SN_CORN[e[0]],c1=SN_CORN[e[1]];sx+=c0[0]+(c1[0]-c0[0])*t;sy+=c0[1]+(c1[1]-c0[1])*t;sz+=c0[2]+(c1[2]-c0[2])*t;n++}
    cell[i+cx*(j+cy*k)]=pos.length/3;pos.push(o[0]+(i+sx/n)*h,o[1]+(j+sy/n)*h,o[2]+(k+sz/n)*h)}
  const C=(i,j,k)=>cell[i+cx*(j+cy*k)],idx=[];
  const quad=(a,b,c,d,flip)=>{if(a<0||b<0||c<0||d<0)return;if(flip)idx.push(a,c,b,a,d,c);else idx.push(a,b,c,a,c,d)};
  for(let k=1;k<nz-1;k++)for(let j=1;j<ny-1;j++)for(let i=1;i<nx-1;i++){const id=i+nx*(j+ny*k),s0=F[id]<0;
    if(s0!==(F[id+1]<0))quad(C(i,j-1,k-1),C(i,j,k-1),C(i,j,k),C(i,j-1,k),s0);
    if(s0!==(F[id+nx]<0))quad(C(i-1,j,k-1),C(i-1,j,k),C(i,j,k),C(i,j,k-1),s0);
    if(s0!==(F[id+nx*ny]<0))quad(C(i-1,j-1,k),C(i,j-1,k),C(i,j,k),C(i-1,j,k),s0)}
  // snap onto the surface, normals from the field gradient
  const nv=pos.length/3,out=new Float32Array(nv*16),e=h*.35,fa=(x,y,z)=>fieldAt(P,x,y,z,mg);
  const lofts=P.parts.filter(q=>q.t===2),grad=(x,y,z)=>{const a=fa(x+e,y-e,z-e),b=fa(x-e,y-e,z+e),c=fa(x-e,y+e,z-e),d=fa(x+e,y+e,z+e),gx=a-b-c+d,gy=-a-b+c+d,gz=-a+b-c+d,l=Math.hypot(gx,gy,gz)||1;return[gx/l,gy/l,gz/l]};
  const aoS=[.06,.14,.26,.42].map(t=>t*P.th),bw=new Float32Array(P.bones.length),kc=h*.9,kb=Math.max(Math.min((hb||h)*2.2,P.size*.04),P.size*.02);
  for(let vi=0;vi<nv;vi++){let x=pos[vi*3],y=pos[vi*3+1],z=pos[vi*3+2];
    for(const q of lofts){q.win=-1;sdLoft(q,x,y,z);q.win=q.lb}
    {const d=fa(x,y,z),g=grad(x,y,z),st=clamp(d,-h*.8,h*.8);x-=g[0]*st;y-=g[1]*st;z-=g[2]*st}
    const g=grad(x,y,z);
    // colour, material and bone weights from the parts nearest this point
    let dmin=1e9;const ds=[];for(const q of P.parts){const m=q.k+mg;if(x<q.lo[0]-m||x>q.hi[0]+m||y<q.lo[1]-m||y>q.hi[1]+m||z<q.lo[2]-m||z>q.hi[2]+m)continue;const d=sdPart(q,x,y,z);ds.push(q,d,q.t===2?LFS:0);if(d<dmin)dmin=d}
    let cr=0,cg=0,cb=0,cw=0,best=null,bd=1e9;bw.fill(0);
    let fl=0,lm=0;for(let t=0;t<ds.length;t+=3){const q=ds[t],d=ds[t+1],w=Math.exp(-(d-dmin)/kc),wb=Math.exp(-(d-dmin)/kb);cr+=q.col[0]*w;cg+=q.col[1]*w;cb+=q.col[2]*w;cw+=w;fl+=(q.fur==null?1:q.fur)*w;lm+=(q.limb||0)*w;
      if(q.chain){const C=q.chain,s=ds[t+2];let i=0;while(i<C.length-1&&C[i+1][0]<s)i++;const j=Math.min(i+1,C.length-1),f=j===i?0:smooth(C[i][0],C[j][0],s);bw[C[i][1]]+=wb*(1-f);bw[C[j][1]]+=wb*f}else bw[q.bone]+=wb;if(d<bd){bd=d;best=q}}
    let b0=0,b1=0;for(let b=1;b<bw.length;b++){if(bw[b]>bw[b0]){b1=b0;b0=b}else if(b!==b0&&(bw[b]>bw[b1]||b1===b0))b1=b}if(b1===b0)b1=0;
    const w0=bw[b0]/((bw[b0]+bw[b1])||1);
    // occlusion: how much of the field closes in along the normal
    let occ=0,wsum=0;for(let s=0;s<aoS.length;s++){const t=aoS[s],d=fa(x+g[0]*t,y+g[1]*t,z+g[2]*t),w=1/(s+1);occ+=clamp((t-d)/t,0,1)*w;wsum+=w}
    const ao=clamp(1-occ/wsum*1.35,.18,1),o16=vi*16,sk=P.tint?P.tint(x,y,z,g,best):null;if(sk){cr*=sk[0];cg*=sk[1];cb*=sk[2]}
    for(const q of lofts)q.win=-1;if(cut&&!inside){const dp=Math.min(x-cut[0],cut[3]-x,y-cut[1],cut[4]-y,z-cut[2],cut[5]-z);if(dp>0){const s=Math.min(dp,h*1.6)*.09;x-=g[0]*s;y-=g[1]*s;z-=g[2]*s}}out.set([x,y,z,g[0],g[1],g[2],cr/cw,cg/cw,cb/cw,best?best.mat:0,b0,b1,w0,ao,lm/cw,fl/cw*(P.furK?P.furK(x,y,z,g):1)],o16)}
  // make every triangle face along the surface normal
  for(let t=0;t<idx.length;t+=3){const a=idx[t]*16,b=idx[t+1]*16,c=idx[t+2]*16;const ux=out[b]-out[a],uy=out[b+1]-out[a+1],uz=out[b+2]-out[a+2],wx=out[c]-out[a],wy=out[c+1]-out[a+1],wz=out[c+2]-out[a+2];
    const fx=uy*wz-uz*wy,fy=uz*wx-ux*wz,fz=ux*wy-uy*wx;if(fx*(out[a+3]+out[b+3]+out[c+3])+fy*(out[a+4]+out[b+4]+out[c+4])+fz*(out[a+5]+out[b+5]+out[c+5])<0){const s=idx[t+1];idx[t+1]=idx[t+2];idx[t+2]=s}}
  return{v:out,idx,h}}
// ---- GPU side: one VAO per level of detail; attribute 4 is the per-instance row in the bone texture ----
const SKIN=[],SKQ={list:[],busy:0};
const SKIN_R={LOW:[.05,.085,.13],MEDIUM:[.034,.062,.11],HIGH:[.026,.05,.1],MAX:[.018,.04,.085]};
let INSTBUF=gl.createBuffer();
function uploadSkinLOD(m){const vao=gl.createVertexArray(),vb=gl.createBuffer(),ib=gl.createBuffer();gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,m.v,gl.STATIC_DRAW);
  for(const[l,n,off]of[[0,3,0],[1,3,12],[2,4,24],[3,4,40],[5,2,56]]){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,n,gl.FLOAT,false,64,off)}
  gl.bindBuffer(gl.ARRAY_BUFFER,INSTBUF);gl.enableVertexAttribArray(4);gl.vertexAttribPointer(4,4,gl.FLOAT,false,16,0);gl.vertexAttribDivisor(4,1);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,m.idx,gl.STATIC_DRAW);gl.bindVertexArray(null);
  return{vao,vb,ib,n:m.idx.length,it:m.idx instanceof Uint32Array?gl.UNSIGNED_INT:gl.UNSIGNED_SHORT,nv:m.nv}}
function freeSkin(sk){for(const l of sk.lods)if(l){gl.deleteVertexArray(l.vao);gl.deleteBuffer(l.vb);gl.deleteBuffer(l.ib)}}
// The plan is made at once. Meshes are built by a background worker running this same code; until one arrives the animal is drawn
// with whatever level exists. Without workers (or in tests) the queue is worked off on the main thread, a little each frame.
const SKW={w:null,busy:new Set(),off:false,t:0};
// no worker (blocked, broken or silent): everything still missing goes back in the queue and is built here
function skinNoWorker(){if(SKW.w)try{SKW.w.terminate()}catch(e){}SKW.off=true;SKW.w=null;SKW.busy.clear();SKQ.list=SKIN.map((s,i)=>s&&s.lods.some(l=>!l)?i:-1).filter(i=>i>=0)}
function skinWorker(){if(SKW.w||SKW.off||TEST&&!URLP.has('worker'))return SKW.w;try{const src=document.getElementById('game').textContent,part=n=>{const a=src.indexOf('// ===== '+n+' ====='),b=src.indexOf('\n// ===== ',a+20);if(a<0)throw 0;return src.slice(a,/^\d\d-[a-z0-9-]+\.js/.test(src.slice(b+10,b+40))?b:src.indexOf('\n// ===== '+PARTS[PARTS.indexOf(n)+1],a))};
    const code="const W_=self;const __s=new Proxy(function(){},{get:(t,k)=>k===Symbol.toPrimitive?()=>0:k==='getParameter'?()=>0:k==='getProgramParameter'||k==='getShaderParameter'?()=>true:__s,apply:()=>__s});const document={getElementById:()=>__s},gl=__s;const TEST=false;\n"
      +['00-util.js','05-art.js','10-gl.js','22-species.js','23-species2.js','24-registry.js','25-models.js','26-creatures.js','27-anatomy.js','28-skin.js'].map(n=>part(n).replace(/^const cv=.*$/m,'').replace(/^const gl=.*$/m,'')).join('\n')
      +"\nconst PL={};onmessage=e=>{const{si,lod,R}=e.data;try{let P=PL[si];if(!P){P=PL[si]=creaturePlan(SP[si]);prepParts(P)}const m=buildSkinLOD(P,R[lod],lod);postMessage({si,lod,R0:R[0],v:m.v,idx:m.idx,nv:m.nv},[m.v.buffer,m.idx.buffer])}catch(x){postMessage({si,lod,err:String(x)})}};";
    const w=new Worker(URL.createObjectURL(new Blob([code],{type:'text/javascript'})));w.onerror=e=>{skinNoWorker();if(e.preventDefault)e.preventDefault()};
    w.onmessage=e=>{const m=e.data,sk=SKIN[m.si];SKW.t=performance.now();SKW.busy.delete(m.si*3+m.lod);if(m.err){skinNoWorker();return}if(sk&&sk.R[0]===m.R0&&!sk.lods[m.lod])sk.lods[m.lod]=uploadSkinLOD(m)};SKW.w=w}catch(e){SKW.off=true;SKW.w=null}return SKW.w}
function skinAsk(si,lod,R){const k=si*3+lod;if(SKW.busy.has(k))return;if(!SKW.busy.size)SKW.t=performance.now();SKW.busy.add(k);SKW.w.postMessage({si,lod,R})}
function skinOf(s){let sk=SKIN[s.idx];const R=SKIN_R[Q.name]||SKIN_R.HIGH;
  if(sk&&sk.R!==R){freeSkin(sk);sk.lods=[null,null,null];sk.R=R;SKW.busy.clear();SKQ.list.push(s.idx)}
  if(!sk){const P=creaturePlan(s);prepParts(P);sk=SKIN[s.idx]={P,R,lods:[null,null,null],ms:0};SKQ.list.push(s.idx)}
  if(!sk.lods[2]&&!skinWorker())sk.lods[2]=uploadSkinLOD(buildSkinLOD(sk.P,R[2],2));
  return sk}
// coarse level first, then the finer ones
function skinWork(budget){const t0=performance.now(),w=skinWorker();
  if(w&&SKW.busy.size&&t0-SKW.t>12000)skinNoWorker();
  else if(w){let sent=0;while(SKQ.list.length&&SKW.busy.size<6&&sent<6){const si=SKQ.list.shift(),sk=SKIN[si];if(!sk)continue;for(const l of[2,1,0])if(!sk.lods[l]){skinAsk(si,l,sk.R);sent++}}return}
  while(SKQ.list.length&&performance.now()-t0<budget){const si=SKQ.list[0],sk=SKIN[si];if(!sk){SKQ.list.shift();continue}
    const want=!sk.lods[2]?2:!sk.lods[1]?1:!sk.lods[0]?0:-1;if(want<0){SKQ.list.shift();continue}
    const t1=performance.now();sk.lods[want]=uploadSkinLOD(buildSkinLOD(sk.P,sk.R[want],want));sk.ms+=performance.now()-t1}}
function skinReady(){return SKQ.list.length===0&&SKW.busy.size===0}

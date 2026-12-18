// ===== skin: blend a species' soft parts into one smooth surface, then weight it to the skeleton =====
// Signed distance field of the parts (smooth union) -> surface nets on a grid -> vertices snapped onto the surface.
// Each vertex gets the colour and material of the nearest part, two bone weights, and occlusion sampled from the field.
// Three levels of detail per species; built when the species is first drawn (see skinQueue).
function sdEll(q,x,y,z){const dx=x-q.c[0],dy=y-q.c[1],dz=z-q.c[2],X=q.bas[0],Y=q.bas[1],Z=q.bas[2];
  const a=(dx*X[0]+dy*X[1]+dz*X[2])*q.ir[0],b=(dx*Y[0]+dy*Y[1]+dz*Y[2])*q.ir[1],c=(dx*Z[0]+dy*Z[1]+dz*Z[2])*q.ir[2];
  const k0=Math.sqrt(a*a+b*b+c*c),k1=Math.sqrt(a*a*q.ir[0]*q.ir[0]+b*b*q.ir[1]*q.ir[1]+c*c*q.ir[2]*q.ir[2]);return k1>1e-9?k0*(k0-1)/k1:-q.rmin}
// round cone between a (radius ra) and b (radius rb), exact (after Inigo Quilez)
function sdRC(q,x,y,z){const px=x-q.a[0],py=y-q.a[1],pz=z-q.a[2],bx=q.ba[0],by=q.ba[1],bz=q.ba[2],l2=q.l2;
  const yy=px*bx+py*by+pz*bz,zz=yy-l2,qx=px*l2-bx*yy,qy=py*l2-by*yy,qz=pz*l2-bz*yy,x2=qx*qx+qy*qy+qz*qz,y2=yy*yy*l2,z2=zz*zz*l2,k=Math.sign(q.rr)*q.rr*q.rr*x2;
  if(Math.sign(zz)*q.a2*z2>k)return Math.sqrt(x2+z2)*q.il2-q.rb;
  if(Math.sign(yy)*q.a2*y2<k)return Math.sqrt(x2+y2)*q.il2-q.ra;
  return(Math.sqrt(x2*q.a2*q.il2)+yy*q.rr)*q.il2-q.ra}
const sdPart=(q,x,y,z)=>q.t?sdRC(q,x,y,z):sdEll(q,x,y,z);
function sminK(a,b,k){const h=Math.max(k-Math.abs(a-b),0)/k;return Math.min(a,b)-h*h*k*.25}
function prepParts(P){const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];
  for(const q of P.parts){let a,b;
    if(q.t===0){const m=Math.max(q.r[0],q.r[1],q.r[2]);q.ir=[1/q.r[0],1/q.r[1],1/q.r[2]];q.rmin=Math.min(q.r[0],q.r[1],q.r[2]);a=vsub(q.c,[m,m,m]);b=vadd(q.c,[m,m,m])}
    else{let d=vsub(q.b,q.a);if(vlen(d)<Math.abs(q.ra-q.rb)+1e-3){d=vmul(vnorm(d.some(v=>v)?d:[0,1,0]),Math.abs(q.ra-q.rb)+2e-3);q.b=vadd(q.a,d)}
      const m=Math.max(q.ra,q.rb);q.ba=d;q.l2=d[0]*d[0]+d[1]*d[1]+d[2]*d[2];q.rr=q.ra-q.rb;q.a2=q.l2-q.rr*q.rr;q.il2=1/q.l2;
      a=[Math.min(q.a[0],q.b[0])-m,Math.min(q.a[1],q.b[1])-m,Math.min(q.a[2],q.b[2])-m];b=[Math.max(q.a[0],q.b[0])+m,Math.max(q.a[1],q.b[1])+m,Math.max(q.a[2],q.b[2])+m]}
    q.lo=a;q.hi=b;for(let i=0;i<3;i++){lo[i]=Math.min(lo[i],a[i]);hi[i]=Math.max(hi[i],b[i])}}
  P.lo=lo;P.hi=hi;P.size=Math.max(hi[0]-lo[0],hi[1]-lo[1],hi[2]-lo[2])}
// the blended field at one point; parts whose box (grown by their blend radius and mg) misses the point are skipped
function fieldAt(P,x,y,z,mg){let d=1e3;for(const q of P.parts){const m=q.k+mg;if(x<q.lo[0]-m||x>q.hi[0]+m||y<q.lo[1]-m||y>q.hi[1]+m||z<q.lo[2]-m||z>q.hi[2]+m)continue;d=sminK(d,sdPart(q,x,y,z),q.k)}return d}
const SN_CORN=[[0,0,0],[1,0,0],[0,1,0],[1,1,0],[0,0,1],[1,0,1],[0,1,1],[1,1,1]],SN_EDGE=[[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]];
// one level of detail: R cells along the longest side
function buildSkinLOD(P,R){const h=P.size/R,mg=2*h,o=[P.lo[0]-3*h,P.lo[1]-3*h,P.lo[2]-3*h];
  const nx=Math.ceil((P.hi[0]-P.lo[0])/h)+7,ny=Math.ceil((P.hi[1]-P.lo[1])/h)+7,nz=Math.ceil((P.hi[2]-P.lo[2])/h)+7,F=new Float32Array(nx*ny*nz).fill(1e3);
  for(const q of P.parts){const m=q.k+mg,i0=Math.max(0,Math.floor((q.lo[0]-m-o[0])/h)),i1=Math.min(nx-1,Math.ceil((q.hi[0]+m-o[0])/h)),j0=Math.max(0,Math.floor((q.lo[1]-m-o[1])/h)),j1=Math.min(ny-1,Math.ceil((q.hi[1]+m-o[1])/h)),k0=Math.max(0,Math.floor((q.lo[2]-m-o[2])/h)),k1=Math.min(nz-1,Math.ceil((q.hi[2]+m-o[2])/h));
    for(let k=k0;k<=k1;k++){const z=o[2]+k*h;for(let j=j0;j<=j1;j++){const y=o[1]+j*h;let id=nx*(j+ny*k)+i0;for(let i=i0;i<=i1;i++,id++)F[id]=sminK(F[id],sdPart(q,o[0]+i*h,y,z),q.k)}}}
  // surface nets: one vertex per cell the surface passes through, one quad per grid edge it crosses
  const cx=nx-1,cy=ny-1,cell=new Int32Array(cx*cy*(nz-1)).fill(-1),pos=[],v=new Float32Array(8);
  for(let k=0;k<nz-1;k++)for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){let mask=0;
    for(let c=0;c<8;c++){const cc=SN_CORN[c],val=F[(i+cc[0])+nx*((j+cc[1])+ny*(k+cc[2]))];v[c]=val;if(val<0)mask|=1<<c}
    if(mask===0||mask===255)continue;let sx=0,sy=0,sz=0,n=0;
    for(const e of SN_EDGE){const a=v[e[0]],b=v[e[1]];if((a<0)===(b<0))continue;const t=a/(a-b),c0=SN_CORN[e[0]],c1=SN_CORN[e[1]];sx+=c0[0]+(c1[0]-c0[0])*t;sy+=c0[1]+(c1[1]-c0[1])*t;sz+=c0[2]+(c1[2]-c0[2])*t;n++}
    cell[i+cx*(j+cy*k)]=pos.length/3;pos.push(o[0]+(i+sx/n)*h,o[1]+(j+sy/n)*h,o[2]+(k+sz/n)*h)}
  const C=(i,j,k)=>cell[i+cx*(j+cy*k)],idx=[];
  const quad=(a,b,c,d,flip)=>{if(a<0||b<0||c<0||d<0)return;if(flip)idx.push(a,c,b,a,d,c);else idx.push(a,b,c,a,c,d)};
  for(let k=1;k<nz-1;k++)for(let j=1;j<ny-1;j++)for(let i=1;i<nx-1;i++){const id=i+nx*(j+ny*k),s0=F[id]<0;
    if(s0!==(F[id+1]<0))quad(C(i,j-1,k-1),C(i,j,k-1),C(i,j,k),C(i,j-1,k),s0);
    if(s0!==(F[id+nx]<0))quad(C(i-1,j,k-1),C(i-1,j,k),C(i,j,k),C(i,j,k-1),s0);
    if(s0!==(F[id+nx*ny]<0))quad(C(i-1,j-1,k),C(i,j-1,k),C(i,j,k),C(i-1,j,k),s0)}
  // snap onto the surface, normals from the field gradient
  const nv=pos.length/3,out=new Float32Array(nv*14),e=h*.35,fa=(x,y,z)=>fieldAt(P,x,y,z,mg);
  const grad=(x,y,z)=>{const gx=fa(x+e,y,z)-fa(x-e,y,z),gy=fa(x,y+e,z)-fa(x,y-e,z),gz=fa(x,y,z+e)-fa(x,y,z-e),l=Math.hypot(gx,gy,gz)||1;return[gx/l,gy/l,gz/l]};
  const aoS=[.06,.14,.26,.42].map(t=>t*P.th),bw=new Float32Array(P.bones.length),kc=h*.9,kb=Math.max(h*2.2,P.size*.025);
  for(let vi=0;vi<nv;vi++){let x=pos[vi*3],y=pos[vi*3+1],z=pos[vi*3+2];
    for(let it=0;it<2;it++){const d=fa(x,y,z),g=grad(x,y,z),st=clamp(d,-h*.8,h*.8);x-=g[0]*st;y-=g[1]*st;z-=g[2]*st}
    const g=grad(x,y,z);
    // colour, material and bone weights from the parts nearest this point
    let dmin=1e9;const ds=[];for(const q of P.parts){const m=q.k+mg;if(x<q.lo[0]-m||x>q.hi[0]+m||y<q.lo[1]-m||y>q.hi[1]+m||z<q.lo[2]-m||z>q.hi[2]+m)continue;const d=sdPart(q,x,y,z);ds.push(q,d);if(d<dmin)dmin=d}
    let cr=0,cg=0,cb=0,cw=0,best=null,bd=1e9;bw.fill(0);
    for(let t=0;t<ds.length;t+=2){const q=ds[t],d=ds[t+1],w=Math.exp(-(d-dmin)/kc);cr+=q.col[0]*w;cg+=q.col[1]*w;cb+=q.col[2]*w;cw+=w;bw[q.bone]+=Math.exp(-(d-dmin)/kb);if(d<bd){bd=d;best=q}}
    let b0=0,b1=0;for(let b=1;b<bw.length;b++){if(bw[b]>bw[b0]){b1=b0;b0=b}else if(b!==b0&&(bw[b]>bw[b1]||b1===b0))b1=b}if(b1===b0)b1=0;
    const w0=bw[b0]/((bw[b0]+bw[b1])||1);
    // occlusion: how much of the field closes in along the normal
    let occ=0,wsum=0;for(let s=0;s<aoS.length;s++){const t=aoS[s],d=fa(x+g[0]*t,y+g[1]*t,z+g[2]*t),w=1/(s+1);occ+=clamp((t-d)/t,0,1)*w;wsum+=w}
    const ao=clamp(1-occ/wsum*1.35,.18,1),o14=vi*14;
    out.set([x,y,z,g[0],g[1],g[2],cr/cw,cg/cw,cb/cw,best?best.mat:0,b0,b1,w0,ao],o14)}
  // make every triangle face along the surface normal
  for(let t=0;t<idx.length;t+=3){const a=idx[t]*14,b=idx[t+1]*14,c=idx[t+2]*14;const ux=out[b]-out[a],uy=out[b+1]-out[a+1],uz=out[b+2]-out[a+2],wx=out[c]-out[a],wy=out[c+1]-out[a+1],wz=out[c+2]-out[a+2];
    const fx=uy*wz-uz*wy,fy=uz*wx-ux*wz,fz=ux*wy-uy*wx;if(fx*(out[a+3]+out[b+3]+out[c+3])+fy*(out[a+4]+out[b+4]+out[c+4])+fz*(out[a+5]+out[b+5]+out[c+5])<0){const s=idx[t+1];idx[t+1]=idx[t+2];idx[t+2]=s}}
  return{v:out,idx:nv>65535?new Uint32Array(idx):new Uint16Array(idx),nv}}
// ---- GPU side: one VAO per level of detail; attribute 4 is the per-instance row in the bone texture ----
const SKIN=[],SKQ={list:[],busy:0};
const SKIN_R={LOW:[34,18,11],MEDIUM:[46,22,12],HIGH:[60,28,13],MAX:[84,38,15]};
let INSTBUF=gl.createBuffer();
function uploadSkinLOD(m){const vao=gl.createVertexArray(),vb=gl.createBuffer(),ib=gl.createBuffer();gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,m.v,gl.STATIC_DRAW);
  for(const[l,n,off]of[[0,3,0],[1,3,12],[2,4,24],[3,4,40]]){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,n,gl.FLOAT,false,56,off)}
  gl.bindBuffer(gl.ARRAY_BUFFER,INSTBUF);gl.enableVertexAttribArray(4);gl.vertexAttribPointer(4,4,gl.FLOAT,false,16,0);gl.vertexAttribDivisor(4,1);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,m.idx,gl.STATIC_DRAW);gl.bindVertexArray(null);
  return{vao,vb,ib,n:m.idx.length,it:m.idx instanceof Uint32Array?gl.UNSIGNED_INT:gl.UNSIGNED_SHORT,nv:m.nv}}
function freeSkin(sk){for(const l of sk.lods)if(l){gl.deleteVertexArray(l.vao);gl.deleteBuffer(l.vb);gl.deleteBuffer(l.ib)}}
// the plan and its coarsest level are made at once; finer levels go through the queue, a little each frame
function skinOf(s){let sk=SKIN[s.idx];const R=SKIN_R[Q.name]||SKIN_R.HIGH;
  if(sk&&sk.R!==R){freeSkin(sk);sk.lods=[null,null,null];sk.R=R;SKQ.list.push(s.idx)}
  if(!sk){const P=creaturePlan(s);prepParts(P);sk=SKIN[s.idx]={P,R,lods:[null,null,null],ms:0};const t0=performance.now();sk.lods[2]=uploadSkinLOD(buildSkinLOD(P,R[2]));sk.ms+=performance.now()-t0;SKQ.list.push(s.idx)}
  else if(!sk.lods[2]){sk.lods[2]=uploadSkinLOD(buildSkinLOD(sk.P,R[2]))}
  return sk}
// build at most one finer level per frame (both when the budget allows), mid level first
function skinWork(budget){const t0=performance.now();
  while(SKQ.list.length&&performance.now()-t0<budget){const si=SKQ.list[0],sk=SKIN[si];if(!sk){SKQ.list.shift();continue}
    const want=!sk.lods[1]?1:!sk.lods[0]?0:-1;if(want<0){SKQ.list.shift();continue}
    const t1=performance.now();sk.lods[want]=uploadSkinLOD(buildSkinLOD(sk.P,sk.R[want]));sk.ms+=performance.now()-t1}}
function skinReady(){return SKQ.list.length===0}

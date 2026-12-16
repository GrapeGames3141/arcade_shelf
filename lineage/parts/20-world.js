// ===== world: drifting plates build the height field; tiles hold terrain, temperature and food =====
const N=48,CS=4,WS=N*CS,VN=129,VST=WS/(VN-1);
let SEAL=0;                        // sea level in world units (rises in hothouse eras, falls in ice ages)
const HG=new Float32Array(VN*VN),HN=new Float32Array(VN*VN),VBUF=new Float32Array(VN*VN*6),WBUF=new Float32Array(VN*VN*3);
const CE=new Float32Array(N*N),CBM=new Float32Array(N*N),CCO=new Uint8Array(N*N);
const COLS=new Float32Array(VN*VN*3);
let PLATES=[],WSEED=1;
function fbm(x,y,o){let a=.5,s=0,n=0;for(let i=0;i<o;i++){s+=a*vnoise(x,y);n+=a;x=x*2.03+17.1;y=y*2.03+9.7;a*=.5}return s/n}
function Hs(x,z){x=clamp(x/VST,0,VN-1.001);z=clamp(z/VST,0,VN-1.001);const i=x|0,j=z|0,fx=x-i,fz=z-j,k=j*VN+i;
  return lerp(lerp(HG[k],HG[k+1],fx),lerp(HG[k+VN],HG[k+VN+1],fx),fz)}
const H=Hs,tileOf=(x,z)=>clamp((z/CS)|0,0,N-1)*N+clamp((x/CS)|0,0,N-1);
function makePlates(seed){const r=RNG(seed*7919+13);PLATES=[];const n=6;
  for(let i=0;i<n;i++){const a=i/n*TAU+(r()-.5)*.5,R0=.25+r()*.07,a1=a+1.1+r()*.6,R1=.03+r()*.09,a2=a+.55+(r()-.5)*.8,R2=.27+r()*.1;
    PLATES.push({rad:.15+r()*.07,s1:r()*50,s2:r()*50,p:[[.5+Math.cos(a)*R0,.5+Math.sin(a)*R0],[.5+Math.cos(a1)*R1,.5+Math.sin(a1)*R1],[.5+Math.cos(a2)*R2,.5+Math.sin(a2)*R2]]})}}
// plate centre at a given time: spread at 360 Mya, gathered into a supercontinent near 250, drifting apart after
function platePos(pl,mya){const t1=smooth(360,250,mya),t2=smooth(250,0,mya);const a=pl.p[0],b=pl.p[1],c=pl.p[2];
  return mya>250?[lerp(a[0],b[0],t1),lerp(a[1],b[1],t1)]:[lerp(b[0],c[0],1-t2),lerp(b[1],c[1],1-t2)]}
function heightAt(u,v,pp){let m1=0,m2=0;
  for(let k=0;k<PLATES.length;k++){const pl=PLATES[k],c=pp[k],dx=u-c[0],dy=v-c[1];
    const d=Math.hypot(dx,dy)/pl.rad+(fbm(dx*4.6+pl.s1,dy*4.6+pl.s2,3)-.5)*.75,f=clamp(1-d,0,1);
    if(f>m1){m2=m1;m1=f}else if(f>m2)m2=f}
  const land=m1-.3;let h=land>0?land*18:land*36;
  h+=m2*m2*24*smooth(.1,.4,m1);
  if(land>0){const rg=1-Math.abs(2*fbm(u*8+WSEED,v*8,3)-1);h+=rg*rg*3.2*smooth(.04,.4,land)}
  const e=Math.max(Math.abs(u-.5),Math.abs(v-.5));return lerp(h,-7,smooth(.37,.5,e))}
let TERRA={on:false,row:0,mya:0};
function terraStart(mya){if(TERRA.on)return;TERRA.on=true;TERRA.row=0;TERRA.mya=mya;TERRA.pp=PLATES.map(p=>platePos(p,mya))}
function terraRows(n){if(!TERRA.on)return false;
  for(let k=0;k<n&&TERRA.row<VN;k++,TERRA.row++){const j=TERRA.row,v=j/(VN-1);for(let i=0;i<VN;i++)HN[j*VN+i]=heightAt(i/(VN-1),v,TERRA.pp)}
  if(TERRA.row<VN)return false;TERRA.on=false;HG.set(HN);commitHeights();return true}
function commitHeights(){
  for(let j=0;j<VN;j++)for(let i=0;i<VN;i++){const k=j*VN+i,o=k*6,y=HG[k];
    const hl=HG[j*VN+Math.max(i-1,0)],hr=HG[j*VN+Math.min(i+1,VN-1)],hu=HG[Math.max(j-1,0)*VN+i],hd=HG[Math.min(j+1,VN-1)*VN+i];
    const nx=hl-hr,nz=hu-hd,ny=2*VST,l=Math.hypot(nx,ny,nz);
    VBUF[o]=i*VST;VBUF[o+1]=y;VBUF[o+2]=j*VST;VBUF[o+3]=nx/l;VBUF[o+4]=ny/l;VBUF[o+5]=nz/l;
    WBUF[k*3]=i*VST;WBUF[k*3+1]=y;WBUF[k*3+2]=j*VST}
  updateTerrainGeometry(VBUF);updateWater(WBUF);
  for(let j=0;j<N;j++)for(let i=0;i<N;i++)CE[j*N+i]=H((i+.5)*CS,(j+.5)*CS);
  coastDist()}
function coastDist(){CCO.fill(9);const q=[];for(let k=0;k<N*N;k++)if(CE[k]<=SEAL){CCO[k]=0;q.push(k)}
  for(let h=0;h<q.length;h++){const k=q[h],i=k%N,j=(k/N)|0;for(const[di,dj]of[[1,0],[-1,0],[0,1],[0,-1]]){const a=i+di,b=j+dj;if(a<0||b<0||a>=N||b>=N)continue;const m=b*N+a;if(CCO[m]>CCO[k]+1){CCO[m]=CCO[k]+1;q.push(m)}}}}
function genWorld(seed,mya){WSEED=seed*13.7;makePlates(seed);const pp=PLATES.map(p=>platePos(p,mya));
  for(let j=0;j<VN;j++)for(let i=0;i<VN;i++)HG[j*VN+i]=heightAt(i/(VN-1),j/(VN-1),pp);
  for(let j=0;j<N;j++)for(let i=0;i<N;i++)CBM[j*N+i]=(fbm(i/N*2.3+WSEED,j/N*2.3+40,3)-.5)*1.5;
  const idx=new Uint32Array((VN-1)*(VN-1)*6);let t=0;
  for(let j=0;j<VN-1;j++)for(let i=0;i<VN-1;i++){const a=j*VN+i,b=a+VN,c=a+1,d=b+1;idx[t++]=a;idx[t++]=b;idx[t++]=c;idx[t++]=c;idx[t++]=b;idx[t++]=d}
  uploadTerrain(VBUF,COLS,idx);uploadWater(WBUF,idx);commitHeights();buildSkirt(900)}
function buildSkirt(E){const vs=[],ix=[],add=(x,z)=>{vs.push(x,-7,z);return vs.length/3-1};
  const a=add(-E,-E),b=add(WS+E,-E),c=add(WS+E,WS+E),d=add(-E,WS+E),e=add(0,0),f=add(WS,0),g=add(WS,WS),h=add(0,WS);
  ix.push(a,d,h,a,h,e,a,e,f,a,f,b,b,f,g,b,g,c,d,c,g,d,g,h);
  WAT.sk={vao:gl.createVertexArray(),vb:gl.createBuffer(),ib:gl.createBuffer(),n:ix.length};
  gl.bindVertexArray(WAT.sk.vao);gl.bindBuffer(gl.ARRAY_BUFFER,WAT.sk.vb);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vs),gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,12,0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,WAT.sk.ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(ix),gl.STATIC_DRAW);gl.bindVertexArray(null)}

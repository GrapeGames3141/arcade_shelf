// ===== world: drifting plates build the height field; tiles hold terrain, temperature and food =====
// Keep each tile at the old, readable four world-unit scale, but give the
// populations four times as much world to inhabit.
const N=96,CS=4,WS=N*CS,VN=193,VST=WS/(VN-1);
let SEAL=0;                        // sea level in world units (rises in hothouse eras, falls in ice ages)
const HG=new Float32Array(VN*VN),HN=new Float32Array(VN*VN),HF=new Float32Array(VN*VN),WBUF=new Float32Array(VN*VN*3);
const CE=new Float32Array(N*N),CBM=new Float32Array(N*N),CCO=new Uint8Array(N*N);
const MAPA=new Uint8Array(VN*VN*4),MAPB=new Uint8Array(VN*VN*4),TAO=new Uint8Array(VN*VN);   // ground control maps, see 15-terrain.js
let PLATES=[],WSEED=1;
function fbm(x,y,o){let a=.5,s=0,n=0;for(let i=0;i<o;i++){s+=a*vnoise(x,y);n+=a;x=x*2.03+17.1;y=y*2.03+9.7;a*=.5}return s/n}
// the same smooth surface through the samples that the terrain shader draws, so feet and roots meet the ground
function Hs(x,z){x=clamp(x/VST,0,VN-1.001);z=clamp(z/VST,0,VN-1.001);const i=x|0,j=z|0,f=x-i,g=z-j,f2=f*f,f3=f2*f,g2=g*g,g3=g2*g,a=i>0?i-1:0,c=i+1,d=i<VN-2?i+2:VN-1;
  const w0=-.5*f3+f2-.5*f,w1=1.5*f3-2.5*f2+1,w2=-1.5*f3+2*f2+.5*f,w3=.5*f3-.5*f2,R=r=>{const k=clamp(r,0,VN-1)*VN;return HG[k+a]*w0+HG[k+i]*w1+HG[k+c]*w2+HG[k+d]*w3};
  return R(j-1)*(-.5*g3+g2-.5*g)+R(j)*(1.5*g3-2.5*g2+1)+R(j+1)*(-1.5*g3+2*g2+.5*g)+R(j+2)*(.5*g3-.5*g2)}
const H=Hs,tileOf=(x,z)=>clamp((z/CS)|0,0,N-1)*N+clamp((x/CS)|0,0,N-1);
function makePlates(seed){const r=RNG(seed*7919+13);PLATES=[];
  // Four broad continents, two shelves and a small island chain.  The Permian
  // brings neighbouring regions closer together, rather than crushing every
  // continent into one central mountain island.
  const base=[[.20,.25,.22,.18,.31,.34],[.72,.22,.21,.16,.65,.31],[.25,.70,.18,.22,.32,.66],[.76,.70,.20,.18,.68,.65],[.48,.43,.13,.11,.46,.44],[.51,.76,.13,.10,.49,.68],[.56,.12,.10,.08,.58,.23]];
  for(let i=0;i<base.length;i++){const b=base[i],jx=(r()-.5)*.035,jy=(r()-.5)*.035,lateX=(r()-.5)*.055,lateY=(r()-.5)*.055;
    const a=[b[0]+jx,b[1]+jy],hub=[b[4],b[5]],p=[b[0]+lateX,b[1]+lateY];
    PLATES.push({rx:b[2]*(.9+r()*.18),ry:b[3]*(.9+r()*.18),rot:(r()-.5)*.65,s1:r()*50,s2:r()*50,
      // modest regional convergence keeps several basins open at every era
      p:[a,[lerp(a[0],hub[0],.52),lerp(a[1],hub[1],.52)],p]})}}
// The three keyframes are continuous at 250 Mya.  The old lower branch used
// 1-t and consequently jumped to its *present-day* position at the boundary.
function platePos(pl,mya){const t1=smooth(360,250,mya),t2=smooth(250,0,mya),a=pl.p[0],b=pl.p[1],c=pl.p[2];
  return mya>250?[lerp(a[0],b[0],t1),lerp(a[1],b[1],t1)]:[lerp(b[0],c[0],t2),lerp(b[1],c[1],t2)]}
function heightAt(u,v,pp){let m1=0,m2=0;
  for(let k=0;k<PLATES.length;k++){const pl=PLATES[k],c=pp[k],dx=u-c[0],dy=v-c[1],ca=Math.cos(pl.rot),sa=Math.sin(pl.rot),x=(dx*ca-dy*sa)/pl.rx,y=(dx*sa+dy*ca)/pl.ry;
    const coast=(fbm(x*2.8+pl.s1,y*2.8+pl.s2,3)-.5)*.23,d=Math.hypot(x,y)+coast,f=clamp(1-d,0,1);
    if(f>m1){m2=m1;m1=f}else if(f>m2)m2=f}
  const land=m1-.23,low=fbm(u*4.1+WSEED,v*4.1+17,3)-.5;let h=land>0?land*15+low*1.5*smooth(.03,.32,land):land*27;
  // Only plate contact zones grow high: most of each continent remains useful
  // lowland instead of becoming a single impassable mountain mass.
  const contact=smooth(.22,.52,m2)*smooth(.36,.72,m1),ridge=1-Math.abs(2*fbm(u*6.5+WSEED*1.7,v*6.5+9,3)-1);
  h+=contact*(5+ridge*6);if(land>0)h+=ridge*ridge*1.6*smooth(.05,.42,land);
  const e=Math.max(Math.abs(u-.5),Math.abs(v-.5));return lerp(h,-7,smooth(.47,.62,e))}
let TERRA={on:false,phase:'idle',row:0,mya:0,blend:0,upload:0};
function terrainReset(mya){TERRA={on:false,phase:'idle',row:0,mya,blend:0,upload:0};const pp=PLATES.map(p=>platePos(p,mya));
  for(let j=0;j<VN;j++)for(let i=0;i<VN;i++)HG[j*VN+i]=heightAt(i/(VN-1),j/(VN-1),pp)}
function terraStart(mya){if(TERRA.on)return;HF.set(HG);TERRA={on:true,phase:'build',row:0,mya,blend:0,upload:0,pp:PLATES.map(p=>platePos(p,mya))}}
function terraRows(n){if(!TERRA.on||TERRA.phase!=='build')return false;
  for(let k=0;k<n&&TERRA.row<VN;k++,TERRA.row++){const j=TERRA.row,v=j/(VN-1);for(let i=0;i<VN;i++)HN[j*VN+i]=heightAt(i/(VN-1),v,TERRA.pp)}
  if(TERRA.row<VN)return false;TERRA.phase='blend';TERRA.blend=0;TERRA.upload=0;return true}
function terraAdvance(dt){if(!TERRA.on)return false;if(TERRA.phase==='build'){terraRows(4);return false}
  TERRA.blend=Math.min(1,TERRA.blend+dt/12);TERRA.upload+=dt;
  if(TERRA.upload>=.28||TERRA.blend>=1){TERRA.upload=0;for(let j=0;j<VN;j++)for(let i=0;i<VN;i++){const k=j*VN+i,delay=.42*(i/(VN-1)*.56+j/(VN-1)*.44),q=smooth(0,1,clamp((TERRA.blend-delay)/(1-delay),0,1));HG[k]=lerp(HF[k],HN[k],q)}
    commitHeights();if(typeof G!=='undefined')G.clim=-9}
  if(TERRA.blend<1)return false;HG.set(HN);TERRA.on=false;TERRA.phase='idle';return true}
function commitHeights(){
  for(let j=0;j<VN;j++)for(let i=0;i<VN;i++){const k=j*VN+i,y=HG[k];
    WBUF[k*3]=i*VST;WBUF[k*3+1]=y;WBUF[k*3+2]=j*VST}
  // hollows and valley floors are darker: compare each point with the mean height around it at two radii
  for(let j=0;j<VN;j++)for(let i=0;i<VN;i++){const k=j*VN+i,y=HG[k];let a1=0,a2=0;
    for(let q=0;q<8;q++){const an=q*.785,cx=Math.cos(an),cz=Math.sin(an),i1=clamp(i+Math.round(cx*2),0,VN-1),j1=clamp(j+Math.round(cz*2),0,VN-1),i2=clamp(i+Math.round(cx*6),0,VN-1),j2=clamp(j+Math.round(cz*6),0,VN-1);a1+=HG[j1*VN+i1];a2+=HG[j2*VN+i2]}
    TAO[k]=255*clamp(1-Math.max(0,a1/8-y)*.2-Math.max(0,a2/8-y)*.08+Math.max(0,y-a2/8)*.03,.4,1)}
  uploadHeights();updateWater(WBUF);updateTerrainAO(TAO);
  for(let j=0;j<N;j++)for(let i=0;i<N;i++)CE[j*N+i]=H((i+.5)*CS,(j+.5)*CS);
  coastDist()}
function coastDist(){CCO.fill(9);const q=new Int32Array(N*N);let tail=0;for(let k=0;k<N*N;k++)if(CE[k]<=SEAL){CCO[k]=0;q[tail++]=k}
  for(let head=0;head<tail;head++){const k=q[head],i=k%N,j=(k/N)|0,d=CCO[k]+1;for(let n=0;n<4;n++){const a=i+(n===0?1:n===1?-1:0),b=j+(n===2?1:n===3?-1:0);if(a<0||b<0||a>=N||b>=N)continue;const m=b*N+a;if(CCO[m]>d){CCO[m]=d;q[tail++]=m}}}}
function genWorld(seed,mya){WSEED=seed*13.7;makePlates(seed);terrainReset(mya);
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){const broad=fbm(i/N*1.7+WSEED,j/N*1.7+40,2)-.5,fine=fbm(i/N*6.2+WSEED*1.9,j/N*6.2+73,2)-.5;CBM[j*N+i]=broad*1.25+fine*.7}
  const idx=new Uint32Array((VN-1)*(VN-1)*6);let t=0;
  for(let j=0;j<VN-1;j++)for(let i=0;i<VN-1;i++){const a=j*VN+i,b=a+VN,c=a+1,d=b+1;idx[t++]=a;idx[t++]=b;idx[t++]=c;idx[t++]=c;idx[t++]=b;idx[t++]=d}
  uploadWater(WBUF,idx);commitHeights();buildSkirt(900)}
function buildSkirt(E){const vs=[],ix=[],add=(x,z)=>{vs.push(x,-7,z);return vs.length/3-1};
  const a=add(-E,-E),b=add(WS+E,-E),c=add(WS+E,WS+E),d=add(-E,WS+E),e=add(0,0),f=add(WS,0),g=add(WS,WS),h=add(0,WS);
  ix.push(a,d,h,a,h,e,a,e,f,a,f,b,b,f,g,b,g,c,d,c,g,d,g,h);
  WAT.sk={vao:gl.createVertexArray(),vb:gl.createBuffer(),ib:gl.createBuffer(),n:ix.length};
  gl.bindVertexArray(WAT.sk.vao);gl.bindBuffer(gl.ARRAY_BUFFER,WAT.sk.vb);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vs),gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,12,0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,WAT.sk.ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(ix),gl.STATIC_DRAW);gl.bindVertexArray(null)}

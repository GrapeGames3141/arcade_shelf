// ===== eras, climate, biomes, tile food and terrain colours =====
const B={DEEP:0,SHAL:1,SWAMP:2,FOREST:3,PLAINS:4,DESERT:5,TUNDRA:6,ICE:7,MTN:8};
const BNAME=['Deep ocean','Shallows','Swamp','Forest','Plains','Desert','Tundra','Ice sheet','Mountains'];
// prod = plant growth, prey = wildlife growth, mv = movement cost, pred = ambient predators
const BIO=[{prod:0,prey:0,mv:1},{prod:.5,prey:.9,mv:1.2},{prod:1.2,prey:1.2,mv:1.5},{prod:1,prey:1,mv:1.15},{prod:.85,prey:.85,mv:.85},{prod:.2,prey:.25,mv:1.1},{prod:.3,prey:.4,mv:1.2},{prod:.02,prey:.05,mv:1.6},{prod:.25,prey:.3,mv:2}];
const BCOL=[[.1,.2,.28],[.68,.6,.42],[.17,.28,.13],[.12,.27,.09],[.44,.5,.19],[.78,.63,.37],[.47,.48,.34],[.93,.96,.99],[.4,.41,.3]];
const ERAS=[[360,'Carboniferous'],[299,'Permian'],[252,'Triassic'],[201,'Jurassic'],[145,'Cretaceous'],[66,'Paleogene'],[23,'Neogene'],[2.6,'Quaternary']];
// climate keyframes: [mya, temperature offset in C, wetness, sea level]
const KEYS=[[360,5,.75,0],[320,4,.8,-.4],[299,1,.1,-.6],[270,4,-.2,-.4],[252,11,-.5,-.1],[230,9,-.45,0],[201,10,0,.2],[170,8,.35,.6],[145,9,.3,1],[100,11,.25,1.8],[66,8,.15,1.2],[56,12,.3,1],[34,5,0,.2],[23,3,-.1,0],[5,1.5,-.25,-.1],[2.6,-1,-.2,-.3],[0,-2.5,-.15,-.4]];
function eraAt(mya){let e=ERAS[0][1];for(const x of ERAS)if(mya<=x[0])e=x[1];return e}
function climateAt(mya){for(let i=0;i<KEYS.length-1;i++){const a=KEYS[i],b=KEYS[i+1];if(mya<=a[0]&&mya>=b[0]){const t=smooth(a[0],b[0],mya);return{dT:lerp(a[1],b[1],t),wet:lerp(a[2],b[2],t),sea:lerp(a[3],b[3],t)}}}
  const k=KEYS[KEYS.length-1];return{dT:k[1],wet:k[2],sea:k[3]}}
const CT=new Float32Array(N*N),CM=new Float32Array(N*N),CB=new Uint8Array(N*N),CPL=new Float32Array(N*N),CPY=new Float32Array(N*N),CPLC=new Float32Array(N*N),CPYC=new Float32Array(N*N);
const CCOL=new Float32Array(N*N*3),TMAT=new Float32Array(N*N*4);
let FLORA_GRASS=0,ASH=0,CLIM={dT:5,wet:.75,sea:0,ev:0};
// recompute temperature, moisture, biome and food capacity of every tile. returns how many tiles changed biome
function updateClimate(mya,evT,evW){const c=climateAt(mya);CLIM.dT=c.dT+evT;CLIM.wet=c.wet+evW;SEAL=c.sea;let changed=0;
  for(let j=0;j<N;j++){const lat=Math.abs(j/(N-1)-.5)*2,bt=34-48*Math.pow(lat,1.5)+CLIM.dT;
    for(let i=0;i<N;i++){const k=j*N+i,e=CE[k],co=CCO[k],m=.18*Math.max(0,1-co/6);
      let T=bt-Math.max(0,e-SEAL)*1.5;T=T*(1-m)+(20+CLIM.dT*.5)*m;
      const M=clamp(CBM[k]+CLIM.wet*.7+(co<9?Math.max(0,.4-co*.08):0)-Math.max(0,e-6)*.02+(lat<.3?.1:0),-1.2,1.2);CT[k]=T;CM[k]=M;let b;
      if(e<=SEAL)b=e<SEAL-2.6?B.DEEP:B.SHAL;
      else if(T<-6)b=B.ICE;else if(e>11.5)b=T<4?B.ICE:B.MTN;else if(T<3)b=B.TUNDRA;
      else if(M<-.28)b=T>14?B.DESERT:B.PLAINS;else if(M>.36&&e<SEAL+2.6&&T>14)b=B.SWAMP;else if(M>.04)b=B.FOREST;else b=B.PLAINS;
      if(CB[k]!==b){CB[k]=b;changed++}
      const tf=clamp(1-Math.abs(T-26)/30,.08,1),wf=.45+.55*clamp(M+.6,0,1);
      CPLC[k]=BIO[b].prod*tf*wf;CPYC[k]=BIO[b].prey*tf*(.5+.5*CPL[k])}}
  return changed}
function feedTiles(dt){for(let k=0;k<N*N;k++){CPL[k]+=(CPLC[k]-CPL[k])*.06*dt;if(CPL[k]>CPLC[k])CPL[k]=CPLC[k];CPY[k]+=(CPYC[k]-CPY[k])*.035*dt;if(CPY[k]>CPYC[k])CPY[k]=CPYC[k]}}
function recolor(){const gr=FLORA_GRASS;
  for(let k=0;k<N*N;k++){const b=CB[k];let c=BCOL[b],r=c[0],g=c[1],bl=c[2];
    if(b===B.PLAINS){r=lerp(.36,r,gr);g=lerp(.43,g,gr);bl=lerp(.16,bl,gr)}
    if(b===B.MTN&&CT[k]<4){const s=smooth(4,-6,CT[k]);r=lerp(r,.9,s);g=lerp(g,.93,s);bl=lerp(bl,.96,s)}
    if(ASH>0){const l=(r+g+bl)/3*.55;r=lerp(r,l,ASH);g=lerp(g,l,ASH);bl=lerp(bl,l,ASH)}
    const j=(k/N)|0,i=k%N,s=.92+.16*hash2(i,j);CCOL[k*3]=r*s;CCOL[k*3+1]=g*s;CCOL[k*3+2]=bl*s;
    // sand, mud, leaf litter, snow
    TMAT[k*4]=b===B.DESERT?1:b===B.PLAINS?Math.max(0,-CM[k]-.15)*.8:0;TMAT[k*4+1]=b===B.SWAMP?1:0;TMAT[k*4+2]=b===B.FOREST?1:b===B.SWAMP?.35:0;
    TMAT[k*4+3]=b===B.ICE?1:b===B.TUNDRA?.55:b===B.MTN?smooth(5,-4,CT[k]):0}
  for(let j=0;j<VN;j++)for(let i=0;i<VN;i++){const cx=clamp(i*VST/CS-.5,0,N-1.001),cz=clamp(j*VST/CS-.5,0,N-1.001),a=cx|0,b=cz|0,fx=cx-a,fz=cz-b,o=(j*VN+i)*3;
    for(let c=0;c<3;c++){const p=CCOL[(b*N+a)*3+c],q=CCOL[(b*N+a+1)*3+c],r=CCOL[((b+1)*N+a)*3+c],s=CCOL[((b+1)*N+a+1)*3+c];
      COLS[o+c]=lerp(lerp(p,q,fx),lerp(r,s,fx),fz)}
    const om=(j*VN+i)*4;for(let c=0;c<4;c++){const p=TMAT[(b*N+a)*4+c],q=TMAT[(b*N+a+1)*4+c],r=TMAT[((b+1)*N+a)*4+c],s=TMAT[((b+1)*N+a+1)*4+c];MATS[om+c]=lerp(lerp(p,q,fx),lerp(r,s,fx),fz)}}
  updateTerrainColors(COLS,MATS)}

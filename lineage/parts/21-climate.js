// ===== eras, climate, biomes, tile food and terrain colours =====
const B={DEEP:0,SHAL:1,SWAMP:2,FOREST:3,PLAINS:4,DESERT:5,TUNDRA:6,ICE:7,MTN:8};
const BNAME=['Deep ocean','Shallows','Swamp','Forest','Plains','Desert','Tundra','Ice sheet','Mountains'];
// prod = plant growth, prey = wildlife growth, mv = movement cost, pred = ambient predators
const BIO=[{prod:0,prey:0,mv:1},{prod:.5,prey:.9,mv:1.2},{prod:1.2,prey:1.2,mv:1.5},{prod:1,prey:1,mv:1.15},{prod:.85,prey:.85,mv:.85},{prod:.2,prey:.25,mv:1.1},{prod:.3,prey:.4,mv:1.2},{prod:.02,prey:.05,mv:1.6},{prod:.25,prey:.3,mv:2}];
const ERAS=[[360,'Carboniferous'],[299,'Permian'],[252,'Triassic'],[201,'Jurassic'],[145,'Cretaceous'],[66,'Paleogene'],[23,'Neogene'],[2.6,'Quaternary']];
// climate keyframes: [mya, temperature offset in C, wetness, sea level]
const KEYS=[[360,5,.75,0],[320,4,.8,-.4],[299,1,.1,-.6],[270,4,-.2,-.4],[252,11,-.5,-.1],[230,9,-.45,0],[201,10,0,.2],[170,8,.35,.6],[145,9,.3,1],[100,11,.25,1.8],[66,8,.15,1.2],[56,12,.3,1],[34,5,0,.2],[23,3,-.1,0],[5,1.5,-.25,-.1],[2.6,-1,-.2,-.3],[0,-2.5,-.15,-.4]];
function eraAt(mya){let e=ERAS[0][1];for(const x of ERAS)if(mya<=x[0])e=x[1];return e}
function climateAt(mya){for(let i=0;i<KEYS.length-1;i++){const a=KEYS[i],b=KEYS[i+1];if(mya<=a[0]&&mya>=b[0]){const t=smooth(a[0],b[0],mya);return{dT:lerp(a[1],b[1],t),wet:lerp(a[2],b[2],t),sea:lerp(a[3],b[3],t)}}}
  const k=KEYS[KEYS.length-1];return{dT:k[1],wet:k[2],sea:k[3]}}
const CT=new Float32Array(N*N),CM=new Float32Array(N*N),CB=new Uint8Array(N*N),CPL=new Float32Array(N*N),CPY=new Float32Array(N*N),CPLC=new Float32Array(N*N),CPYC=new Float32Array(N*N);
const TMAT=new Float32Array(N*N*8),CCOL=new Float32Array(N*N*3);   // CCOL: tile colours for the world map window
const BCOL=[[.1,.2,.28],[.68,.6,.42],[.17,.28,.13],[.12,.27,.09],[.44,.5,.19],[.78,.63,.37],[.47,.48,.34],[.93,.96,.99],[.4,.41,.3]];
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
// what covers the ground, tile by tile, then smoothed onto the control maps: MA moss and grass, soil, litter, sand; MB mud, snow, dryness, rock
function recolor(){const gr=FLORA_GRASS,T=TMAT;
  for(let k=0;k<N*N;k++){const b=CB[k],wet=clamp(.5+CM[k]*.9,0,1),o=k*8,r=hash2(k%N,(k/N)|0)*.16-.08;let g=0,s=0,l=0,sa=0,mu=0,sn=0,dry=clamp(.95-wet*.95+r,0,1),ro=0;
    if(b===B.PLAINS){g=clamp(.35+wet*.6+gr*.2,0,1);s=1-g*.75;dry=clamp(dry+.12+gr*.1,0,1)}
    else if(b===B.FOREST){g=.42;l=.85;s=.15;dry*=.45}
    else if(b===B.SWAMP){g=.55;l=.3;mu=.9;dry*=.2}
    else if(b===B.DESERT){sa=1;s=.12;ro=.25+r*2;dry=1}
    else if(b===B.TUNDRA){g=.6;s=.4;ro=.3;sn=.3+smooth(3,-6,CT[k])*.4;dry=.72}
    else if(b===B.ICE){sn=1;s=.3;ro=.2}
    else if(b===B.MTN){g=.35;s=.4;ro=.75;sn=smooth(5,-4,CT[k]);dry=Math.max(.3,dry*.8)}
    else{sa=1;dry=.5}
    if(b!==B.ICE&&b!==B.SHAL&&b!==B.DEEP)sn=Math.max(sn,smooth(1,-5,CT[k])*.8);
    let[mr,mg,mb]=BCOL[b];if(b===B.PLAINS){mr=lerp(.36,mr,gr);mg=lerp(.43,mg,gr);mb=lerp(.16,mb,gr)}if(sn>.3){mr=lerp(mr,.9,sn*.8);mg=lerp(mg,.93,sn*.8);mb=lerp(mb,.96,sn*.8)}if(ASH>0){const q=(mr+mg+mb)/3*.55;mr=lerp(mr,q,ASH);mg=lerp(mg,q,ASH);mb=lerp(mb,q,ASH)}
    CCOL[k*3]=mr*(1+r*.6);CCOL[k*3+1]=mg*(1+r*.6);CCOL[k*3+2]=mb*(1+r*.6);T[o]=g;T[o+1]=s;T[o+2]=l;T[o+3]=sa;T[o+4]=mu;T[o+5]=sn;T[o+6]=dry;T[o+7]=ro}
  for(let j=0;j<VN;j++)for(let i=0;i<VN;i++){const cx=clamp(i*VST/CS-.5,0,N-1.001),cz=clamp(j*VST/CS-.5,0,N-1.001),a=cx|0,b=cz|0,fx=cx-a,fz=cz-b,o=(j*VN+i)*4,p=(b*N+a)*8,q=p+8,r=p+N*8,s=r+8;
    for(let c=0;c<8;c++){const v=255*lerp(lerp(T[p+c],T[q+c],fx),lerp(T[r+c],T[s+c],fx),fz);if(c<4)MAPA[o+c]=v;else MAPB[o+c-4]=v}}
  updateTerrainMats(MAPA,MAPB)}

// ===== plant life: which plants grow on a tile, and where. It follows the biome, the climate and the age =====
const hsl=(h,s,l)=>{const f=n=>{const k=(n+h*12)%12,a=s*Math.min(l,1-l);return l-a*Math.max(-1,Math.min(k-3,9-k,1))};return[f(0),f(8),f(4)]};
const mix3=(a,b,t)=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)];
function floraId(mya){return mya>323?0:mya>252?1:mya>125?2:3}   // coal swamps; seed ferns and first conifers; conifers and cycads; flowering plants
// fills L with the plants of one tile. far: trees only. Trees stand at the rim of a tile, so the animal in the middle stays in view
function plantTile(L,i,j,k,far){const b=CB[k];if(b===B.DEEP||b===B.SHAL||b===B.ICE&&far)return;const mya=G.mya,f=floraId(mya),r=RNG(k*977+G.seed),K=FK,T=CT[k],wet=clamp(.5+CM[k]*.9,0,1),dry=1-wet,gr=FLORA_GRASS,snow=T<1.5,cx=(i+.5)*CS,cz=(j+.5)*CS;
  const lush=vnoise(cx*.055+7,cz*.055+3),clump=vnoise(cx*.13+31,cz*.13+11),fert=.45+.55*clamp(1-Math.abs(T-25)/30,.1,1);
  const put=(kd,s,x,z,t,sp)=>{if(x<.2||z<.2||x>WS-.2||z>WS-.2)return;const y=H(x,z);if(y<SEAL+(sp||.14))return;const e=.6,sl=Math.abs(H(x+e,z)-H(x-e,z))+Math.abs(H(x,z+e)-H(x,z-e));if(sl>1.5&&kd!==K.rock&&kd!==K.crag)return;const v=.82+.34*r();flPut(L,kd,(r()*4)|0,x,y-.02-sl*.1*s,z,s*(.82+.4*r()),r()*TAU,(snow?8:0)+t[0]*v,t[1]*v*(.95+.1*r()),t[2]*v)};
  const rim=()=>{let u=r()*2-1,v=r()*2-1,l=Math.max(Math.abs(u),Math.abs(v));if(l<.7){const q=(.7+r()*.28)/Math.max(l,.05);u*=q;v*=q}return[cx+u*CS*.49,cz+v*CS*.49]},any=()=>[cx+(r()-.5)*CS,cz+(r()-.5)*CS];
  const leaf=[lerp(.86,1.2,dry),lerp(.95,1.02,dry),lerp(.85,.7,dry)],pale=[1.05,1.05,.8],cone=[.62,.78,.62],aut=T<13&&f===3?[[1.7,1.05,.35],[1.9,.75,.25],[1.35,1.15,.4]][(r()*3)|0]:null,burn=ASH>.45;
  const tree=(kd,s,t)=>{const[x,z]=rim();if(burn&&r()<ASH)put(K.dead,s*.85,x,z,[.8,.8,.8]);else put(kd,s,x,z,t||leaf,.3)},low=(kd,s,t,n)=>{n=(n+r())|0;for(let q=0;q<n;q++){const[x,z]=any();if(burn&&r()<ASH)continue;put(kd,s,x,z,t)}};
  if(b===B.FOREST){const n=r()<.35+lush*.9?2:r()<.8?1:0;for(let q=0;q<n;q++){const x=r();
      if(f===0)x<.55?tree(K.scale,.58):tree(K.treefern,.95);else if(f===1)x<.4?tree(K.scale,.62):x<.74?tree(K.treefern,1):tree(K.conifer,.8,cone);
      else if(f===2)x<.62?tree(K.conifer,.88+.2*r(),cone):x<.82?tree(K.treefern,1.02):tree(K.cycad,1);
      else{const c=smooth(16,4,T);x<c||x<.16?tree(K.conifer,.9,cone):x<.55?tree(K.oak,.92,aut||leaf):x<.86?tree(K.ash,.92,aut||leaf):tree(K.aspen,.86,aut||leaf)}}
    if(far)return;const u=Q.veg*fert*(.5+clump);
    if(f<3){low(K.fern,.92,leaf,5.2*u);low(K.moss,1,leaf,3*u);low(f<2?K.horse:K.cycad,f<2?.66:.6,f<2?pale:leaf,(f<2?1.2:.35)*u);low(K.pshrub,.9,leaf,.55*u)}else{low(K.fern,.85,leaf,2.8*u);low(K.shrub,.85,leaf,1.5*u);low(K.turf,1,pale,2.2*u);low(K.rosette,.8,leaf,1.4*u);if(r()<.12)low(K.white,.8,pale,2)}
    if(r()<.07)put(K.log,1,...any(),[.75,.75,.7]);if(r()<.13)put(K.rock,.35+.6*r(),...any(),[.85,.9,.8]);return}
  if(b===B.SWAMP){const n=r()<.55?1:0;for(let q=0;q<n;q++){const x=r();f<2?(x<.6?tree(K.scale,.6):tree(K.treefern,1)):f===2?(x<.6?tree(K.conifer,.82,cone):tree(K.treefern,1)):x<.6?tree(K.ash,.86,leaf):tree(K.conifer,.8,cone)}
    if(far)return;const u=Q.veg*fert*(.5+clump);low(K.reed,.85,pale,4*u);low(f<3?K.horse:K.reed,.8,pale,3*u);low(K.fern,.95,leaf,2.6*u);if(r()<.08)put(K.log,1,...any(),[.6,.62,.55]);return}
  if(b===B.PLAINS){const x=r(),gl_=lush>.58;if(x<(gl_?.26:.06)){const y=r();f<2?tree(K.treefern,.85):f===2?(y<.5?tree(K.conifer,.75,cone):tree(K.cycad,1.1)):y<.7?tree(K.oak,.78,aut||leaf):tree(K.ash,.74,aut||leaf)}
    if(far)return;const u=Q.veg*fert*(.35+1.3*clump);
    if(gr>.3){low(K.grass,.85,[lerp(.9,1.35,dry),lerp(1,1.08,dry),.7],4.6*u);low(K.shrub,.7,leaf,.6*u);if(clump>.6&&r()<.5)low([K.white,K.yellow,K.violet][(vnoise(cx*.03,cz*.03)*3)|0],.8,[1,1,1],2.4*Q.veg)}
    else{low(K.fern,.7,[lerp(.85,1.25,dry),1.02,.65],3.6*u);low(K.pshrub,.8,leaf,.9*u);low(K.turf,1,[lerp(.95,1.3,dry),1,.75],2.4*u);low(K.horse,.45,pale,(f<2?.6:.15)*u);if(f===2)low(K.cycad,.5,leaf,.25*u)}
    low(K.dry,.7,[1,.95,.8],.25*dry*u);if(r()<.09)put(K.rock,.35+.8*r(),...any(),[1,.97,.9]);return}
  if(far)return;
  if(b===B.DESERT){low(K.dry,.75,[1.1,1,.8],.75*Q.veg);low(K.straw,.7,[1.1,1,.75],.8*Q.veg);if(r()<.34)put(K.rock,.4+1.1*r(),...any(),[1.35,1.12,.88]);if(r()<.12)put(K.crag,.7+1.2*r(),...rim(),[1.35,1.05,.78]);if(mya<35&&r()<.2)put(K.cactus,.8,...any(),[.8,.9,.7]);if(f===2&&r()<.12)put(K.cycad,.7,...any(),[1.1,1,.7]);return}
  if(b===B.TUNDRA){low(K.straw,.75,[1.1,.95,.7],2*Q.veg);low(K.dry,.6,[1,.85,.75],.6*Q.veg);if(r()<.35)put(K.rock,.35+.8*r(),...any(),[.95,.95,.95]);if(f>1&&r()<.22)tree(K.conifer,.55,cone);return}
  if(b===B.MTN){if(r()<.75)put(K.rock,.5+1.1*r(),...any(),[.95,.93,.9]);if(r()<.4)put(K.crag,.9+1.6*r(),...rim(),[.95,.92,.88]);if(f>1){if(r()<.5)tree(K.conifer,.6,cone)}else low(K.pshrub,.7,leaf,.5);low(K.straw,.7,[1,.95,.75],.6*Q.veg);return}
  if(b===B.ICE&&r()<.08)put(K.rock,.4+.7*r(),...any(),[.9,.92,.95])}
// low growth close to the camera, thinner where animals have grazed
function coverTile(L,i,j,k,R){const b=CB[k];if(b<=B.SHAL||b===B.ICE)return;const r=RNG(k*131+7+G.seed),K=FK,gr=FLORA_GRASS,wet=clamp(.5+CM[k]*.9,0,1),dry=1-wet,f=floraId(G.mya),snow=CT[k]<1.5;let n,mix;
  if(b===B.PLAINS){n=gr>.3?46:26;mix=gr>.3?[[K.turf,.8-dry*.45],[K.straw,1]]:[[K.moss,.62],[K.turf,.7],[K.straw,.8+.2*dry],[K.moss,1]]}else if(b===B.FOREST){n=17;mix=f===3?[[K.moss,.4],[K.turf,.75],[K.rosette,1]]:[[K.moss,1]]}else if(b===B.SWAMP){n=24;mix=[[K.turf,.7],[K.moss,1]]}
  else if(b===B.TUNDRA){n=17;mix=[[K.straw,.8],[K.moss,1]]}else if(b===B.MTN){n=4;mix=[[K.straw,.7],[K.moss,1]]}else{n=2;mix=[[K.straw,1]]}
  n=Math.round(n*Q.cover*(.3+.7*clamp(CPL[k]/Math.max(CPLC[k],.01),0,1))*(1-ASH*.8));
  for(let q=0;q<n;q++){const x=(i+r())*CS,z=(j+r())*CS,a=r(),s0=r(),ro=r(),l=.8+.35*r();if(vnoise(x*.35,z*.35)+vnoise(x*1.1+5,z*1.1)*.5<.52)continue;const y=H(x,z);if(y<SEAL+.22)continue;const d=Math.hypot(x-CAM.tx,z-CAM.tz),fade=smooth(R,R*.72,d);if(fade<=.05)continue;let kd=mix[mix.length-1][0];for(const[m,p]of mix)if(a<p){kd=m;break}
    const t=kd===K.straw?[1.05,1,.85]:[lerp(.85,1.3,dry),lerp(1,1.05,dry),.7];flPut(L,kd,(r()*4)|0,x,y-.015,z,(.62+.55*s0)*fade,ro*TAU,(snow?8:0)+t[0]*l,t[1]*l,t[2]*l)}}

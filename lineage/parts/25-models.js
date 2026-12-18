// ===== models: drawing helpers and plants that change with the era =====
const hsl=(h,s,l)=>{const f=n=>{const k=(n+h*12)%12,a=s*Math.min(l,1-l);return l-a*Math.max(-1,Math.min(k-3,9-k,1))};return[f(0),f(8),f(4)]};
const mix3=(a,b,t)=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)];
function Bx(sx,sy,sz,x,y,z,c,m){mPush();mT(x,y,z);mS(sx,sy,sz);P(BOX,c,m);mPop()}
function Sp(sx,sy,sz,x,y,z,c,m){mPush();mT(x,y,z);mS(sx,sy,sz);P(PLOD?SPHL:SPH,c,m);mPop()}
function Cn(r,h,x,y,z,c,m){mPush();mT(x,y,z);mS(r,h,r);P(CONE,c,m);mPop()}
function Cy(r,h,x,y,z,c,m){mPush();mT(x,y,z);mS(r,h,r);P(CYL,c,m);mPop()}
const _b3=new Float32Array(9);
function limbT(x0,y0,z0,x1,y1,z1,r,c,m){const dx=x1-x0,dy=y1-y0,dz=z1-z0,l=Math.hypot(dx,dy,dz)||1e-3;m3fromY(_b3,dx/l,dy/l,dz/l);mPush();mT(x0,y0,z0);mM3(_b3);mS(r,l,r);P(TAP,c,m);mPop()}
function limb(x0,y0,z0,x1,y1,z1,r,c,m){const dx=x1-x0,dy=y1-y0,dz=z1-z0,l=Math.hypot(dx,dy,dz)||1e-3;m3fromY(_b3,dx/l,dy/l,dz/l);mPush();mT(x0,y0,z0);mM3(_b3);mS(r,l,r);P(CYL,c,m);mPop()}
// ---- plants ----
let PLSNOW=false,PLOD=0;   // PLOD: the plant is far from the camera, so draw it with fewer, coarser pieces
// foliage uses material 8.x: lumpy clumps with ragged, leafy edges (the fraction varies the pattern)
function Pl(kind,s,rot,c0){mPush();mRY(rot);const fo=8.05+((rot*3.7)%1+1)%1*.9,bark=[.36,.29,.22];
  switch(kind){
  case 0:mPush();mS(.8*s,.72*s,.8*s);P(FROND,c0,0);mPop();break;                                                                     // fern
  case 1:{const h=1.15*s;Cy(.06*s,h,0,0,0,[.5,.62,.3],0);if(!PLOD)for(let k=1;k<4;k++)for(let i=0;i<4;i++){mPush();mT(0,h*k/4,0);mRY(i/4*TAU+k);mRX(1.15);Cn(.045*s,.42*s,0,0,0,c0,0);mPop()}}break; // horsetail
  case 2:{const h=4.4*s,tc=[.38,.34,.26];limbT(0,0,0,0,h,0,.17*s,tc,3);                                                                 // scale tree: forked crown with leafy tufts
    for(let i=0;i<3;i++){const a=i/3*TAU+.4,bx=Math.cos(a)*.75*s,bz=Math.sin(a)*.75*s;limbT(0,h*.96,0,bx,h+.75*s,bz,.1*s,tc,3);
      Sp(.26*s,.5*s,.26*s,bx,h+1.05*s,bz,c0,fo);if(!PLOD)for(let k=0;k<5;k++){mPush();mT(bx,h+.75*s,bz);mRY(k/5*TAU+a);mRX(2.1);Cn(.04*s,.75*s,0,0,0,mix3(c0,[.2,.3,.1],.2),0);mPop()}}}break;
  case 3:{const h=3.6*s;limbT(0,0,0,0,h*.55,0,.14*s,[.33,.24,.17],0);for(let i=0;i<(PLOD?3:4);i++)Cn((1.2-i*.24-(PLOD?.08:0))*s,(1.45-i*.18+(PLOD?.25:0))*s,0,h*.14+i*(PLOD?.95:.72)*s,0,c0,PLSNOW?1:fo)}break;  // conifer
  case 4:{Cy(.2*s,.9*s,0,0,0,[.4,.33,.25],3);const nl=PLOD?5:9;for(let i=0;i<nl;i++){mPush();mT(0,.9*s,0);mRY(i/nl*TAU);mRX(1.15);Cn(.1*s,1.5*s,0,0,0,c0,0);mPop()}}break; // cycad
  case 5:{const h=2.3*s;limbT(0,0,0,0,h,0,.17*s,bark,0);limbT(0,h*.7,0,.55*s,h+.35*s,.1*s,.07*s,bark,0);limbT(0,h*.75,0,-.45*s,h+.3*s,-.2*s,.07*s,bark,0);   // broadleaf
    Sp(.82*s,.7*s,.82*s,0,h+.55*s,0,c0,fo);for(let i=0;i<(PLOD?2:4);i++){const a=i/4*TAU+.5;Sp(.46*s,.42*s,.46*s,Math.cos(a)*.55*s,h+.2*s+(i%2)*.18*s,Math.sin(a)*.55*s,mix3(c0,[0,.08,0],.1*(i%2)),fo+.01*i)}}break;
  case 6:mPush();mS(1.3*s,.95*s,1.3*s);P(TUFT,c0,0);mPop();break;                                                                       // grass
  case 7:{Cy(.16*s,1.3*s,0,0,0,c0,0);Cy(.1*s,.6*s,.28*s,.5*s,0,c0,0);Cy(.1*s,.5*s,-.26*s,.7*s,0,c0,0)}break;                          // succulent
  case 8:mPush();mS(.5*s,1.8*s,.5*s);P(TUFT,c0,0);mPop();break;                                                                         // reeds
  case 9:Sp(.5*s,.38*s,.5*s,0,.3*s,0,c0,fo);Sp(.36*s,.3*s,.36*s,.32*s,.2*s,.18*s,c0,fo+.03);Sp(.32*s,.28*s,.32*s,-.26*s,.18*s,-.2*s,c0,fo+.06);break;   // shrub
  case 10:{Cy(.1*s,2.2*s,0,0,0,[.3,.27,.25],0);limb(0,1.4*s,0,.7*s,2.1*s,0,.04*s,[.3,.27,.25],0);limb(0,1.1*s,0,-.6*s,1.8*s,.2*s,.04*s,[.3,.27,.25],0)}break; // dead tree
  case 11:Sp(.55*s,.36*s,.48*s,0,.14*s,0,c0,3);break;                                                                          // boulder
  }mPop()}
function floraId(mya){return mya>323?0:mya>252?1:mya>125?2:3}
function plantFor(b,mya,r,ash){const f=floraId(mya),x=r();
  if(ash>.5&&b!==B.ICE&&b!==B.DEEP&&x<.35)return[10,.9+r()*.5,[.3,.28,.26]];
  if(b===B.SWAMP){if(x<.34)return[8,.8+r()*.5,[.3,.42,.18]];
    return f===0?(x<.5?[0,.9+r()*.5,[.14,.4,.15]]:x<.85?[1,.9+r()*.6,[.28,.5,.2]]:[2,.7+r()*.5,[.12,.36,.15]]):f===1?(x<.55?[2,.8+r()*.5,[.1,.34,.14]]:[0,1.1+r()*.6,[.14,.42,.16]]):f===2?(x<.5?[0,1.2+r()*.5,[.16,.42,.18]]:[4,.8+r()*.4,[.16,.36,.15]]):(x<.5?[5,.8+r()*.4,[.18,.4,.14]]:[0,1+r()*.5,[.16,.42,.18]])}
  if(b===B.FOREST){return f===0?(x<.45?[0,1+r()*.6,[.14,.4,.15]]:x<.66?[1,1+r()*.6,[.26,.46,.2]]:[2,.8+r()*.6,[.11,.35,.14]]):f===1?(x<.5?[2,.8+r()*.6,[.1,.34,.14]]:[0,1.2+r()*.6,[.14,.42,.16]]):f===2?(x<.55?[3,.8+r()*.6,[.1,.3,.12]]:x<.8?[4,.8+r()*.4,[.15,.35,.14]]:[0,1.2+r()*.5,[.16,.4,.16]]):(x<.5?[5,.8+r()*.6,[.14+r()*.08,.36,.12]]:x<.8?[3,.8+r()*.6,[.1,.3,.12]]:[0,1+r()*.5,[.16,.42,.18]])}
  if(b===B.PLAINS){if(f===3&&mya<60&&x<.78)return[6,.9+r()*.8,[.5,.55,.2]];if(f===0)return[0,.8+r()*.5,[.3,.45,.18]];return x<.5?[0,.8+r()*.5,[.3,.45,.18]]:x<.8?[9,.8+r()*.8,[.32,.4,.18]]:[f===3?5:4,.5+r()*.4,[.2,.4,.16]]}
  if(b===B.DESERT)return x<.4?[7,.7+r()*.6,[.3,.46,.22]]:x<.7?[9,.8+r()*.6,[.5,.46,.28]]:[11,.6+r()*1,[.56,.48,.38]];
  if(b===B.TUNDRA)return x<.5?[9,.7+r()*.6,[.42,.46,.34]]:x<.75?[3,.5+r()*.4,[.12,.28,.16]]:[11,.5+r()*.9,[.47,.46,.44]];
  if(b===B.MTN)return x>.62?[11,.7+r()*1.2,[.45,.43,.4]]:f<2?[x<.3?9:0,.6+r()*.6,[.22,.36,.18]]:[3,.5+r()*.5,[.1,.26,.14]];
  return null}

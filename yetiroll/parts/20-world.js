// ===== levels, terrain height, object types, models, level generation =====
const TOD={
 morning:{sun:[-.45,.5,-.74],sunC:[1.0,.86,.66],amb:[.50,.60,.84],zen:[.22,.48,.88],hor:[1.0,.84,.70],fog:[.82,.86,.94],fogD:.0015,emis:.9,night:0,snow:0},
 noon:{sun:[-.34,.74,-.58],sunC:[.9,.86,.78],amb:[.50,.63,.88],zen:[.14,.40,.86],hor:[.70,.85,.99],fog:[.78,.87,.98],fogD:.0013,emis:.9,night:0,snow:0},
 snowy:{sun:[-.4,.62,-.68],sunC:[.72,.74,.80],amb:[.66,.71,.80],zen:[.60,.66,.74],hor:[.82,.85,.89],fog:[.82,.85,.89],fogD:.0034,emis:1.2,night:0,snow:1},
 sunset:{sun:[-.62,.24,-.75],sunC:[1.08,.60,.34],amb:[.46,.44,.72],zen:[.20,.24,.60],hor:[1.0,.60,.40],fog:[.86,.66,.66],fogD:.0015,emis:1.5,night:0,snow:0},
 night:{sun:[-.4,.58,-.71],sunC:[.40,.50,.78],amb:[.17,.22,.40],zen:[.015,.03,.10],hor:[.09,.13,.30],fog:[.09,.13,.27],fogD:.0016,emis:2.4,night:1,snow:0}};
for(const k in TOD){const s=TOD[k].sun,l=Math.hypot(s[0],s[1],s[2]);s[0]/=l;s[1]/=l;s[2]/=l}
const LEVELS=[
 {name:'Bunny Slope',L:600,need:2.2,target:'snowman',tn:'the Prize Snowman',tr:2.4,tod:'morning',seed:11,ph:.4,blurb:'Opening day. Nobody suspects a thing.'},
 {name:'Cocoa Run',L:760,need:3.6,target:'cocoa',tn:'the Cocoa Hut',tr:4.2,tod:'noon',seed:23,ph:1.9,blurb:'They charge nine dollars for a cocoa. This is justice.'},
 {name:'Patrol Peak',L:920,need:5.0,target:'patrol',tn:'Ski Patrol HQ',tr:5.6,tod:'snowy',seed:37,ph:3.3,blurb:'Ski patrol put up a sign with your face on it. Rude.'},
 {name:'Gondola Gulch',L:1060,need:6.2,target:'gondola',tn:'the Gondola Station',tr:7.4,tod:'sunset',seed:41,ph:4.8,blurb:'The gondola goes past your cave every nine minutes. Every. Nine. Minutes.'},
 {name:'The Grand Yodel',L:1200,need:7.4,target:'lodge',tn:'the Grand Yodel Lodge',tr:10.5,tod:'night',seed:53,ph:6.1,blurb:'Fondue night. You were not invited.'}];
LEVELS.forEach((l,i)=>l.i=i);
const TYPES={
 skier:{n:'Skier',need:.5,vol:.26,r:.45,h:1.7,pts:50,dyn:1},
 boarder:{n:'Snowboarder',need:.5,vol:.26,r:.45,h:1.7,pts:50,dyn:1},
 instructor:{n:'Ski instructor',need:.5,vol:.26,r:.45,h:1.7,pts:80,dyn:1},
 kid:{n:'Ski school kid',need:.35,vol:.1,r:.35,h:1.1,pts:30,dyn:1},
 tourist:{n:'Selfie tourist',need:.5,vol:.26,r:.45,h:1.7,pts:60,dyn:1},
 bunny:{n:'Snow bunny',need:.3,vol:.03,r:.3,h:.5,pts:25,dyn:1},
 flag:{n:'Trail marker',need:.3,vol:.02,r:.2,h:1.6,pts:5},
 sign:{n:'Warning sign (ignored)',need:.5,vol:.08,r:.35,h:1.9,pts:15},
 snowman:{n:'Snowman',need:.8,vol:.55,r:.65,h:2.1,pts:40},
 sapling:{n:'Baby pine',need:.75,vol:.4,r:.45,h:2.2,pts:20},
 table:{n:'Picnic table (cocoa included)',need:1.15,vol:1.0,r:1.0,h:.9,pts:60},
 cannon:{n:'Snow cannon',need:1.4,vol:1.6,r:.9,h:2.2,pts:80},
 potty:{n:'Porta-potty (occupied)',need:1.5,vol:2.2,r:.8,h:2.4,pts:150},
 rock:{n:'Rock',need:1.6,vol:1.3,r:1.1,h:1.1,pts:30},
 pine:{n:'Pine tree',need:1.7,vol:2.6,r:.6,h:6,pts:60},
 snowmobile:{n:'Ski patrol snowmobile',need:1.9,vol:4,r:1.2,h:1.6,pts:200,dyn:1},
 hottub:{n:'Hot tub (still occupied)',need:2.3,vol:6.5,r:1.5,h:1.3,pts:300},
 bigpine:{n:'Big pine',need:2.8,vol:6.5,r:.9,h:10,pts:120},
 boulder:{n:'Boulder',need:3.2,vol:8,r:2.3,h:2.5,pts:100},
 pylon:{n:'Chairlift pylon',need:3.4,vol:8,r:.7,h:9.5,pts:250},
 groomer:{n:'Snow groomer',need:3.8,vol:16,r:2.6,h:3,pts:400},
 cabin:{n:'Ski hut',need:4.2,vol:22,r:3.4,h:5,pts:500},
 giantpine:{n:'Ancient pine',need:4.6,vol:20,r:1.3,h:16,pts:300},
 target:{n:'',need:1,vol:1,r:3,h:5,pts:1000}};
const C={trunk:[.34,.23,.15],pineA:[.08,.26,.17],pineB:[.11,.32,.2],snow:[.95,.97,1],rock:[.46,.45,.49],wood:[.56,.38,.23],woodD:[.36,.24,.15],red:[.84,.15,.13],
 yellow:[.96,.78,.12],black:[.08,.08,.1],white:[.96,.96,.96],orange:[.95,.5,.1],metal:[.6,.63,.68],boot:[.15,.15,.18],goggle:[.1,.12,.2],glow:[1,.84,.45],
 water:[.35,.8,.95],blue:[.15,.4,.8],teal:[.1,.6,.62],fur:[.93,.95,.99],face:[.40,.56,.76],horn:[.8,.73,.6],belly:[.84,.89,.96],brow:[.22,.3,.42],pink:[.95,.5,.6],cocoa:[.36,.2,.12],grey:[.52,.54,.58],dark:[.2,.21,.25]};
const JACK=[[.9,.2,.2],[.15,.55,.9],[.98,.75,.1],[.3,.75,.35],[.85,.3,.75],[.95,.5,.1],[.2,.8,.8],[.6,.3,.85],[.95,.95,.95],[.95,.35,.5]];
const PANT=[[.15,.15,.2],[.2,.25,.45],[.5,.5,.55],[.35,.2,.15],[.1,.35,.3],[.75,.75,.8]];
const SKIN=[[.96,.78,.64],[.85,.62,.45],[.62,.42,.3],[.98,.84,.74]];
const BULB=[[1,.25,.2],[.2,1,.3],[.25,.5,1],[1,.85,.2],[1,.4,.9]];

let LV=LEVELS[0],HT=null;
const W={objs:[],ramps:[],decor:[],chunks:[],zMin:-48,zMax:0,target:null,pylons:[]};
const CH=60,VW=44;
function CX(z){return(Math.sin(z*.0062+LV.ph)*20+Math.sin(z*.0027+LV.ph*2.1)*24)*smooth(30,170,z)}
function slopeAt(z){return(.36+.15*Math.sin(z*.0105+LV.ph))*smooth(0,25,z)*(1-.94*smooth(LV.L-40,LV.L+45,z))}
function buildHT(){const n=LV.L+520;HT=new Float32Array(n);let y=0;for(let i=0;i<n;i++){HT[i]=y;y-=slopeAt(i-60)}}
function hBase(z){const f=clamp(z+60,0,HT.length-1.001),i=f|0;return lerp(HT[i],HT[i+1],f-i)}
function H(x,z){const u=x-CX(z);let y=hBase(z)+u*u*.0011;const d=Math.abs(u)-VW;
  if(d>0)y+=d<22?d*d*.03:14.52+(d-22)*1.32;
  const k=Math.min(1+Math.max(d,0)*.12,4),fl=smooth(6,40,z);
  y+=((vnoise(x*.045+7,z*.045)-.5)*1.5*k+(vnoise(x*.16,z*.16+3)-.5)*.4*k)*fl;
  if(z<-5)y+=Math.pow(-5-z,1.25)*.95+(vnoise(x*.2,z*.2)-.5)*Math.min(-5-z,6);
  for(let i=0;i<W.ramps.length;i++){const r=W.ramps[i];if(z>r.z-r.l&&z<=r.z){const e=1-smooth(r.w*.5-1.5,r.w*.5,Math.abs(x-r.x));if(e>0){const t=(z-(r.z-r.l))/r.l;y+=r.hh*t*t*e}}}
  return y}

// ---- model helpers ----
function B(sx,sy,sz,x,y,z,c,m){mPush();mT(x,y,z);mS(sx,sy,sz);P(BOX,c,m);mPop()}
function Sp(rx,ry,rz,x,y,z,c,m){mPush();mT(x,y,z);mS(rx,ry,rz);P(SPH,c,m);mPop()}
function Cy(r,h,x,y,z,c,m){mPush();mT(x,y,z);mS(r,h,r);P(CYL,c,m);mPop()}
function Co(r,h,x,y,z,c,m){mPush();mT(x,y,z);mS(r,h,r);P(CONE,c,m);mPop()}

function mPine(h,seed,n){mRZ((seed-.5)*.1);Cy(h*.035,h*.34,0,-.4,0,C.trunk);
  for(let i=0;i<n;i++){const f=i/n;Co(h*(.25-.17*f)*(1+.12*((seed*7+i*.37)%1)),h*(1.25/n+.06),0,h*(.16+.84*f*.92),0,(i&1)?C.pineB:C.pineA,1)}}
function mRock(r,seed){Sp(r,r*.72,r*.9,0,r*.25,0,[.36,.35,.39]);Sp(r*.6,r*.5,r*.65,r*.6,r*.1,r*.3*(seed-.5),[.3,.3,.34]);Sp(r*.45,r*.4,r*.5,-r*.55,r*.05,r*.3,[.42,.41,.44]);Sp(r*.7,r*.22,r*.62,-r*.05,r*.86,0,C.snow,3)}
function mSnowman(o){Sp(.56,.52,.56,0,.48,0,C.snow,3);Sp(.41,.39,.41,0,1.2,0,C.snow,3);Sp(.29,.28,.29,0,1.78,0,C.snow,3);
  mPush();mT(0,1.78,-.25);mRX(-PI/2);Co(.06,.32,0,0,0,C.orange);mPop();
  Sp(.04,.04,.04,.1,1.87,-.25,C.black);Sp(.04,.04,.04,-.1,1.87,-.25,C.black);
  for(let i=0;i<3;i++)Sp(.035,.035,.035,0,1.05+i*.16,-.4+i*.012,C.black);
  for(let s=-1;s<=1;s+=2){mPush();mT(s*.36,1.3,0);mRZ(-s*(1+o.seed*.5));Cy(.025,.62,0,0,0,C.trunk);mPop()}
  Cy(.31,.1,0,1.5,0,o.col||C.red);
  if(o.seed>.4){Cy(.31,.03,0,2.0,0,C.black);Cy(.2,.27,0,2.0,0,C.black)}else{mPush();mT(0,1.98,0);mRZ(.2);Cy(.22,.26,0,0,0,C.metal);mPop()}}
function mBuilding(w,h,d,wall,roof,rows,cols,chim){
  B(w,h+5,d,0,(h-5)/2,0,wall);
  const rh=d*.36,ang=Math.atan2(rh,d/2),sl=Math.hypot(rh,d/2)+.8;
  for(let s=-1;s<=1;s+=2){mPush();mT(0,h+rh/2,s*d/4);mRX(s*ang);B(w+1.2,.3,sl,0,0,s*.35,roof);B(w+1.35,.4,sl+.1,0,.33,s*.35,C.snow);mPop()}
  for(let i=0;i<4;i++)B(w,rh/4+.02,d*(1-(i+.5)/4),0,h+rh*(i+.5)/4,0,wall);
  const fh=h/rows;
  for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){const x=(c-(cols-1)/2)*(w/cols);if(r===0&&Math.abs(x)<.9)continue;
    for(let s=-1;s<=1;s+=2){B(1.05,1.15,.12,x,fh*(r+.55),s*(d/2+.04),C.glow,2);B(1.25,.12,.2,x,fh*(r+.55)-.62,s*(d/2+.08),C.snow)}
    B(.22,1.15,.1,x-.66,fh*(r+.55),-d/2-.05,C.red);B(.22,1.15,.1,x+.66,fh*(r+.55),-d/2-.05,C.red)}
  B(1.3,2.1,.14,0,1.05,-d/2-.05,C.woodD);B(.12,.12,.1,.4,1.05,-d/2-.14,C.yellow);
  if(chim){B(.9,2.4,.9,w*.3,h+rh*.75+.7,d*.12,C.rock);B(1.05,.25,1.05,w*.3,h+rh*.75+2,d*.12,C.snow)}
  const nb=Math.floor(w/1.1);for(let i=0;i<=nb;i++)Sp(.11,.11,.11,(i/nb-.5)*(w+.8),h-.1,-d/2-.75,BULB[i%5],2)}
function mTarget(){const k=LV.target;
  if(k==='snowman'){B(4.6,1.2,4.6,0,-.2,0,C.wood);B(4.8,.2,4.8,0,.45,0,C.red);mPush();mT(0,.5,0);mS(2.5);mSnowman({seed:.9,col:C.blue});mPop();
    B(.9,1.1,.08,0,3.5,-1.12,C.yellow);B(.5,.5,.1,0,3.9,-1.16,C.red);
    for(let s=-1;s<=1;s+=2){Cy(.06,3.2,s*3.4,0,0,C.wood);for(let i=0;i<5;i++)Sp(.12,.12,.12,s*(3.4-i*.3),3.2-i*.1,0,BULB[i],2)}}
  else if(k==='cocoa'){mBuilding(8,3.2,5.4,[.82,.3,.24],C.woodD,1,3,1);
    Cy(1.25,1.7,0,5.3,0,C.white);Cy(1.1,.12,0,6.92,0,C.cocoa);Sp(.6,.35,.6,.2,7.05,.1,C.white,3);B(.3,1.0,.9,1.5,6.1,0,C.white);
    B(8.6,.15,1.6,0,2.6,-3.4,C.red);for(let i=0;i<4;i++)B(1.05,.17,1.62,-3.2+i*2.14,2.6,-3.4,C.white)}
  else if(k==='patrol'){mBuilding(11,3.8,7.5,[.92,.92,.9],[.75,.14,.12],1,4,1);
    B(2.2,.6,.12,0,5.0,-3.86,C.red);B(.6,2.2,.12,0,5.0,-3.86,C.red);
    Cy(.5,9,6.6,-1,-1.5,C.grey);B(2,1.4,2,6.6,8.6,-1.5,[.92,.92,.9]);Sp(.3,.3,.3,6.6,9.6,-1.5,C.red,2)}
  else if(k==='gondola'){mBuilding(15,6.4,10.5,[.55,.6,.66],C.dark,2,5,0);
    B(13,.5,2.2,0,6.7,-6.2,C.dark);Cy(.12,3,-3,3.6,-7,C.metal);B(2.6,2.6,2.6,-3,2.4,-7,C.red);B(2.7,1.0,2.7,-3,2.9,-7,C.goggle,5);
    Cy(.12,3,3.2,3.6,-7,C.metal);B(2.6,2.6,2.6,3.2,2.4,-7,C.yellow);B(2.7,1.0,2.7,3.2,2.9,-7,C.goggle,5)}
  else{mBuilding(21,8.4,12.5,C.wood,C.woodD,3,6,1);
    mPush();mT(-13,0,1.5);mBuilding(7,5,8,[.62,.44,.28],C.woodD,2,2,0);mPop();mPush();mT(13,0,1.5);mBuilding(7,5,8,[.62,.44,.28],C.woodD,2,2,1);mPop();
    B(7,.3,3,0,3.0,-7.6,C.woodD);Cy(.2,3,-3.2,0,-8.8,C.wood);Cy(.2,3,3.2,0,-8.8,C.wood);
    for(let s=-1;s<=1;s+=2){Cy(.07,5,s*5,8.4,-6,C.metal);B(1.4,.9,.05,s*5+.75,12.8,-6,s<0?C.red:C.yellow)}}}

function mPerson(o,t,mode){
  const k=o.kid?.62:1;mPush();mS(k);
  const ph=t*(mode===2?11:8)+o.seed*40;
  if(o.board&&mode<2)mRY(1.3);
  let a1=0,a2=0,lean=0;
  if(mode===0){a1=-.7;lean=.45}else if(mode===1){a1=-.3;lean=-.2}else if(mode===4){a1=-1.5;lean=-.15}
  const hip=mode===2?.88:mode===4?.2:.46*Math.cos(a1)+.505;
  const sw=o.board?.24:.12;
  for(let s=-1;s<=1;s+=2){
    mPush();mT(s*sw,hip,0);let q1=a1,q2=-a1;
    if(mode===2){q1=Math.sin(ph+s*1.3)*.8;q2=.5+.4*Math.sin(ph*1.3+s)}
    else if(mode===5){q1=Math.sin(ph*1.4)*s*.9;q2=.5}
    else if(mode===4){q2=.25}
    mRX(q1);B(.15,.46,.17,0,-.23,0,o.pants);mT(0,-.46,0);mRX(q2);B(.14,.42,.16,0,-.21,0,o.pants);B(.17,.13,.3,0,-.44,.05,C.boot);
    if(!o.noski){if(o.board){if(s<0)B(1.5,.04,.28,sw,-.52,.05,o.ski)}else{if(o.kid)mRY(-s*.32);B(.1,.035,1.6,0,-.52,.2,o.ski)}}
    mPop()}
  mPush();mT(0,hip,0);mRX(lean);
  Sp(.24,.33,.18,0,.34,0,o.jacket);
  for(let s=-1;s<=1;s+=2){mPush();mT(s*.27,.56,0);
    if(mode===0){mRZ(s*.4);mRX(-.9)}else if(mode===1)mRZ(s*(2.5+.45*Math.sin(ph*1.5+s)));
    else if(mode===2)mRZ(s*(1.7+.9*Math.sin(ph+s)));else if(mode===4){mRZ(s*.3);mRX(-.5)}
    else if(mode===3){if(s>0)mRX(-2.1);else mRZ(-.2)}else if(mode===5)mRX(-Math.sin(ph*1.4)*s);
    B(.11,.5,.11,0,-.25,0,o.jacket);Sp(.085,.085,.085,0,-.54,0,C.black);
    if(mode===0&&!o.board&&!o.kid){mT(0,-.54,0);mRX(1.4);Cy(.014,1.1,0,-1.1,0,C.metal)}
    if(mode===3&&s>0)B(.09,.16,.02,0,-.64,0,C.black);
    mPop()}
  mPush();mT(0,.84,0);if(mode===1)mRY(PI*.85);else if(mode===0)mRX(-.35);else if(mode===4)mRZ(Math.sin(t*2+o.seed*9)*.25);
  Sp(.15,.16,.15,0,0,0,o.skin);Sp(.17,.14,.17,0,.06,-.015,o.helm,5);B(.25,.08,.07,0,.02,.125,C.goggle,5);
  if(mode===1||mode===2)Sp(.05,.065,.03,0,-.085,.135,C.black);
  if(o.pom)Sp(.065,.065,.065,0,.22,0,C.white);
  mPop();mPop();mPop()}

function mYeti(t,pose){
  const F=C.fur,bob=Math.sin(t*2)*.04;let aL=[.15,.28,0,-.4],aR=[.15,.28,0,-.4],lean=0,hy=0,hx=0,jump=0;
  if(pose==='pack'){const s=Math.sin(t*9);aL=[-1.15+s*.25,.1,0,-.4];aR=[-1.15-s*.25,.1,0,-.4];lean=.5}
  else if(pose==='push'){aL=aR=[-1.5,.05,0,-.2];lean=.75}
  else if(pose==='cheer'){const s=Math.sin(t*10);aL=[-2.9,.5+s*.25,0,-.3];aR=[-2.9,.5-s*.25,0,-.3];jump=Math.abs(Math.sin(t*6))*.7}
  else if(pose==='facepalm'){aR=[-1.45,0,-.8,-1.65];aL=[.1,.2,0,-.3];lean=.1;hx=.3;hy=Math.sin(t*3)*.16}
  else if(pose==='watch'){aR=[-1.75,0,-.55,-1.5];aL=[.2,.3,0,-.4];lean=.25}
  else if(pose==='wave'){aR=[-2.8,.7+Math.sin(t*7)*.35,0,-.3];hy=Math.sin(t*1.5)*.2}
  mPush();mT(0,jump,0);
  for(let s=-1;s<=1;s+=2){Sp(.44,.56,.44,s*.5,.72,0,F,4);Sp(.36,.17,.56,s*.52,.17,.16,C.face);for(let i=-1;i<=1;i++)Sp(.1,.1,.12,s*.52+i*.2,.14,.66,C.face)}
  mT(0,1.05+bob,0);mRX(lean);
  Sp(1.04,1.24,.92,0,.95,0,F,4);Sp(.62,.76,.3,0,.82,.7,C.belly,4);
  for(let s=-1;s<=1;s+=2){const a=s<0?aL:aR;mPush();mT(s*.98,1.6,0);mRY(s*a[2]);mRZ(s*a[1]);mRX(a[0]);
    Sp(.35,.62,.35,0,-.45,0,F,4);mT(0,-.95,0);mRX(a[3]);Sp(.31,.56,.31,0,-.4,0,F,4);Sp(.27,.27,.27,0,-.98,0,C.face);mPop()}
  mPush();mT(0,2.3,.12);mRX(hx-lean*.7);mRY(hy);mS(1.18);
  Sp(.64,.62,.6,0,0,0,F,4);Sp(.3,.26,.3,.5,-.22,.2,F,4);Sp(.3,.26,.3,-.5,-.22,.2,F,4);Sp(.42,.36,.22,0,-.05,.45,C.face);
  for(let s=-1;s<=1;s+=2){Sp(.12,.14,.06,s*.17,.05,.63,C.white);Sp(.055,.065,.04,s*.17,.04,.685,C.black);
    mPush();mT(s*.17,.2,.63);mRZ(-s*(pose==='facepalm'?-.3:.35));B(.22,.055,.07,0,0,0,C.brow);mPop();
    mPush();mT(s*.44,.38,0);mRZ(-s*.65);Co(.12,.46,0,0,0,C.horn);mPop()}
  B(.28,pose==='cheer'||pose==='wave'?.16:.08,.05,0,-.2,.64,[.16,.1,.16]);B(.055,.08,.05,.08,-.16,.66,C.white);B(.055,.08,.05,-.08,-.16,.66,C.white);
  Co(.16,.34,0,.5,0,F,4);Co(.12,.26,.16,.46,-.05,F,4);
  mPop();mPop()}

function drawObj(o,t,mode){
  switch(o.t){
   case'skier':case'boarder':case'instructor':case'kid':case'tourist':mPerson(o,t,mode);break;
   case'bunny':{const hop=mode===2?0:Math.abs(Math.sin(t*7+o.seed*9))*.35;mT(0,hop,0);Sp(.2,.17,.28,0,.2,0,C.white,4);Sp(.13,.13,.14,0,.36,.22,C.white,4);
     Sp(.035,.16,.05,.06,.56,.2,C.white);Sp(.035,.16,.05,-.06,.56,.2,C.white);Sp(.07,.07,.07,0,.22,-.27,C.white,4);Sp(.025,.025,.025,.07,.39,.33,C.black);Sp(.025,.025,.025,-.07,.39,.33,C.black);break}
   case'flag':Cy(.03,1.7,0,-.1,0,C.orange);B(.5,.3,.03,.27,1.4,0,o.col||C.red);break;
   case'sign':Cy(.05,1.5,0,-.1,0,C.wood);mPush();mT(0,1.5,-.06);mRZ(PI/4);B(.72,.72,.06,0,0,0,C.yellow);mPop();B(.09,.3,.04,0,1.57,-.11,C.black);B(.09,.09,.04,0,1.33,-.11,C.black);break;
   case'snowman':mSnowman(o);break;
   case'sapling':mPine(2.2,o.seed,3);break;
   case'pine':mPine(o.ph||6,o.seed,4);break;
   case'bigpine':mPine(o.ph||10,o.seed,5);break;
   case'giantpine':mPine(o.ph||16,o.seed,6);break;
   case'rock':mRock(1.1,o.seed);break;
   case'boulder':mRock(2.4,o.seed);break;
   case'table':B(1.9,.08,.8,0,.76,0,C.wood);B(1.9,.06,.3,0,.45,.72,C.wood);B(1.9,.06,.3,0,.45,-.72,C.wood);B(.1,.8,1.5,.7,.38,0,C.woodD);B(.1,.8,1.5,-.7,.38,0,C.woodD);
     for(let s=-1;s<=1;s+=2){Cy(.07,.15,s*.4,.8,0,C.red);Sp(.06,.04,.06,s*.4,.96,0,C.white)}break;
   case'cannon':B(.9,.3,.9,0,.15,0,C.dark);Cy(.07,1.3,0,.2,0,C.metal);mPush();mT(0,1.6,0);mRX(-1.05);Cy(.34,1.3,0,-.4,0,C.yellow);Cy(.38,.12,0,.86,0,C.black);mPop();break;
   case'potty':B(1.2,2.2,1.2,0,1.1,0,C.teal);B(1.34,.16,1.34,0,2.27,0,C.white);B(.72,1.65,.05,0,1.0,-.61,[.07,.42,.45]);B(.2,.2,.04,0,1.95,-.62,C.red);break;
   case'hottub':Cy(1.45,.92,0,0,0,C.wood);Cy(1.28,.04,0,.86,0,C.water,2);
     for(let i=0;i<3;i++){const a=i*2.1+o.seed*6;Sp(.16,.17,.16,Math.cos(a)*.8,1.08,Math.sin(a)*.8,SKIN[i]);Sp(.17,.1,.17,Math.cos(a)*.8,1.2,Math.sin(a)*.8,JACK[(i*3+1)%10])}break;
   case'snowmobile':B(.9,.5,2.1,0,.55,0,C.red);B(.6,.2,1,0,.9,-.3,C.black);B(.7,.42,.06,0,1.05,.55,C.goggle,5);B(.75,.3,1.3,0,.2,-.4,C.black);
     B(.14,.06,1.1,.45,.05,.7,C.metal);B(.14,.06,1.1,-.45,.05,.7,C.metal);Sp(.25,.34,.2,0,1.32,-.2,C.red);Sp(.17,.17,.17,0,1.8,-.18,C.white,5);
     Sp(.1,.1,.1,0,1.36,.56,Math.sin(t*12)>0?C.red:C.blue,2);break;
   case'groomer':B(2.7,1.7,3.3,0,1.6,-.3,C.red);B(2.5,.75,.1,0,2.0,1.36,C.goggle,5);B(.9,.9,4.8,1.25,.45,0,C.black);B(.9,.9,4.8,-1.25,.45,0,C.black);
     B(4.4,1.1,.25,0,.65,2.75,C.yellow);Sp(.16,.16,.16,0,2.6,0,C.orange,2);break;
   case'pylon':Cy(.28,9.6,0,-.8,0,C.metal);B(4.4,.26,.4,0,8.8,0,C.metal);B(.2,.5,1.2,1.7,8.5,0,C.black);B(.2,.5,1.2,-1.7,8.5,0,C.black);break;
   case'cabin':mBuilding(6.2,3,5,C.wood,C.woodD,1,2,1);break;
   case'target':mTarget();break;}}

// ---- level generation ----
function mkPerson(o,r){o.jacket=pick(r,JACK);o.pants=pick(r,PANT);o.skin=pick(r,SKIN);o.helm=pick(r,JACK);o.ski=pick(r,JACK);o.pom=r()<.35;return o}
function addObj(t,x,z,ex){const T=TYPES[t];const o={t,T,x,z,y:H(x,z),r:T.r,need:T.need,vol:T.vol,h:T.h,rot:0,seed:hash2(x*1.7,z*.9),alive:true,dyn:!!T.dyn,name:T.n,pts:T.pts};
  if(ex)Object.assign(o,ex);W.objs.push(o);return o}
const GEN=[['skier',6,'p',0],['boarder',3,'p',0],['school',.45,'p',0],['bunny',.5,'a',0],['flag',.9,'a',0],['sign',.7,'a',0],['snowman',1.1,'a',0],['sapling',1.5,'a',0],
 ['table',.4,'e',0],['cannon',.6,'e',0],['potty',.4,'e',0],['rock',.8,'a',0],['pine',1.6,'a',0],['snowmobile',.6,'p',1],['hottub',.55,'a',1],['bigpine',1.0,'e',0],
 ['boulder',.45,'a',1],['groomer',.35,'p',2],['cabin',.35,'e',2],['giantpine',.5,'e',3]];
function expR(z){return lerp(.7,LV.need*1.15,Math.pow(clamp(z/LV.L,0,1),1.3))}
function genLevel(treeQ){
  const r=RNG(LV.seed*7919+13),L=LV.L;W.objs=[];W.ramps=[];W.decor=[];W.pylons=[];
  buildHT();
  for(let z=150+r()*30;z<L-130;z+=150+r()*70)W.ramps.push({x:CX(z)+(r()-.5)*34,z,w:12,l:14,hh:2.4+r()*.8});
  const near=(x,z,rad)=>{for(let i=W.objs.length-1;i>=0&&i>W.objs.length-70;i--){const o=W.objs[i];if(Math.hypot(o.x-x,o.z-z)<rad+o.r+2.2)return true}return false};
  const onRamp=(x,z)=>W.ramps.some(q=>Math.abs(x-q.x)<q.w*.5+2.5&&z>q.z-q.l-12&&z<q.z+36);
  // chairlift pylons down the left side
  for(let z=44;z<L-30;z+=70){const x=CX(z)-36;W.pylons.push(addObj('pylon',x,z))}
  for(let z=34;z<L-46;z+=6){const eR=expR(z);const cnt=3+(r()<.7?1:0)+(r()<.35?1:0);
    for(let c=0;c<cnt;c++){
      let tot=0;const ws=GEN.map(g=>{const T=TYPES[g[0]==='school'?'kid':g[0]];let w=g[1];if(LV.i<g[3])w=0;
        if(!T.dyn&&T.need<eR*.15)w*=.25;if(T.need>eR*1.15)w*=.45;if(T.need>eR*3.2)w*=.5;tot+=w;return w});
      let q=r()*tot,gi=0;for(;gi<ws.length-1;gi++){q-=ws[gi];if(q<=0)break}
      const g=GEN[gi],T=TYPES[g[0]==='school'?'kid':g[0]];
      let u=g[2]==='p'?(r()-.5)*46:g[2]==='e'?(r()<.5?-1:1)*(24+r()*15):(r()-.5)*76;
      const zz=z+r()*5.5,x=CX(zz)+u;
      if(z<120&&T.need>1&&Math.abs(u)<22)continue;
      if(near(x,zz,T.r)||onRamp(x,zz))continue;
      if(g[0]==='school'){const ld=mkPerson(addObj('instructor',x,zz,{u0:u*.5,amp:9,fq:.05,sp:4.5,jacket:C.red}),r);ld.jacket=C.red;ld.helm=C.red;
        for(let i=1;i<=5;i++)mkPerson(addObj('kid',x,zz-i*2.3,{kid:1,lead:ld,li:i,sp:4.5}),r)}
      else if(g[0]==='skier'||g[0]==='boarder')mkPerson(addObj(g[0],x,zz,{u0:u,amp:2+r()*7,fq:.05+r()*.07,sp:4+r()*3.5,board:g[0]==='boarder'}),r);
      else if(g[0]==='bunny')addObj('bunny',x,zz,{u0:u,dir:r()<.5?-1:1});
      else if(g[0]==='snowmobile')addObj('snowmobile',x,zz,{u0:u,dir:r()<.5?-1:1});
      else addObj(g[0],x,zz,{rot:g[0]==='groomer'?r()*TAU:(r()-.5)*.5,col:pick(r,JACK),ph:T.h*(.85+r()*.3)});
    }}
  // tree lines on the piste edges
  for(let z=18;z<L+90;z+=6)for(let s=-1;s<=1;s+=2){if(r()>.8)continue;const u=s*(43+r()*9),x=CX(z)+u,q=r();
    if(s<0&&Math.abs(u+36)<4)continue;
    const t=q<.5?'pine':q<.82||LV.i<2?'bigpine':'giantpine';if(near(x,z,1))continue;addObj(t,x,z,{rot:r()*TAU,ph:TYPES[t].h*(.85+r()*.3)})}
  // village + target
  const zt=L+38,xt=CX(zt);
  W.target=addObj('target',xt,zt,{need:LV.need,vol:Math.pow(LV.need,3)*1.1,r:LV.tr,h:30,name:LV.tn.replace(/^the /,'The '),pts:1000+LV.i*500,tgt:1});
  for(let i=0;i<8;i++){const a=(i/7-.5)*2.2;mkPerson(addObj('tourist',xt+Math.sin(a)*(LV.tr+5),zt-7-Math.cos(a)*(LV.tr*.6+3)-r()*3,{noski:1,stand:1,rot:r()<.5?PI:r()*TAU}),r)}
  for(let i=0;i<5;i++){const x=xt+(r()-.5)*50,z=L+(r()-.3)*30;if(Math.abs(x-xt)<LV.tr+3||near(x,z,1))continue;addObj(pick(r,['table','snowman','flag','sign']),x,z,{col:pick(r,JACK)})}
  W.decor.push({k:'arch',x:CX(L-6),z:L-6});
  for(let i=0;i<14;i++){const f=i/13,z=lerp(L-8,zt+4,f);for(let s=-1;s<=1;s+=2)W.decor.push({k:'fence',x:CX(z)*(1-f)+xt*f+s*lerp(34,LV.tr+7,f),z,i})}
  // background forest on the valley walls, summit rocks
  const n=Math.max(1,Math.round(3*treeQ));
  for(let z=-36;z<L+330;z+=5)for(let s=-1;s<=1;s+=2)for(let k=0;k<n;k++){const u=s*(54+r()*r()*72);W.decor.push({k:'pine',x:CX(z)+u,z:z+r()*5,h:5+r()*10,seed:r()})}
  W.zMax=L+336;
}
function drawDecor(d){
  if(d.k==='pine')mPine(d.h,d.seed,3);
  else if(d.k==='rock')mRock(d.r,d.seed);
  else if(d.k==='fence'){Cy(.08,1.3,0,-.2,0,C.orange);B(.06,.5,.06,0,1.3,0,C.orange);Sp(.12,.12,.12,0,1.45,0,BULB[d.i%5],2)}
  else if(d.k==='arch'){for(let s=-1;s<=1;s+=2)Cy(.3,8,s*17,-1,0,C.red);B(34.6,1.6,.3,0,7.2,0,C.white);for(let i=0;i<8;i++)B(2.16,1.62,.34,-15.1+i*4.32,7.2,0,i&1?C.red:C.black)}}
// build the static instance buffers in z-chunk order
function buildStatics(){
  for(let i=0;i<NPR;i++)SB[i].n=0;TB=SB;
  const nch=Math.ceil((W.zMax-W.zMin)/CH)+1,bk=[];for(let i=0;i<nch;i++)bk.push([]);
  const ci=z=>clamp(Math.floor((z-W.zMin)/CH),0,nch-1);
  for(const o of W.objs)if(!o.dyn)bk[ci(o.z)].push(o);
  for(const d of W.decor)bk[ci(d.z)].push(d);
  W.chunks=[];
  for(let c=0;c<nch;c++){const s=SB.map(b=>b.n);
    for(const it of bk[c]){mIdent();
      if(it.k){mT(it.x,H(it.x,it.z),it.z);drawDecor(it)}
      else{const b0=SB.map(b=>b.n);mT(it.x,it.y,it.z);mRY(it.rot);drawObj(it,0,0);it.rg=b0.map((v,i)=>[v,SB[i].n-v])}}
    W.chunks.push({s,e:SB.map(b=>b.n)})}
  TB=DB;uploadStat()}
function hideStatic(o){if(!o.rg)return;for(let i=0;i<NPR;i++){const[s,n]=o.rg[i];if(!n)continue;SB[i].a.fill(0,s*20,(s+n)*20);
  gl.bindBuffer(gl.ARRAY_BUFFER,PRIM[i].stat.buf);gl.bufferSubData(gl.ARRAY_BUFFER,s*80,SB[i].a,s*20,n*20)}}
function statRange(z0,z1){const n=W.chunks.length;if(!n)return null;const c0=clamp(Math.floor((z0-W.zMin)/CH),0,n-1),c1=clamp(Math.floor((z1-W.zMin)/CH),0,n-1);
  const r=[];for(let i=0;i<NPR;i++)r.push([W.chunks[c0].s[i],W.chunks[c1].e[i]-W.chunks[c0].s[i]]);return r}
function buildTerrain(){
  const UW=125,dx=2.5,dz=2,z0=-46,z1=W.zMax,nx=Math.round(UW*2/dx)+1,nz=Math.round((z1-z0)/dz)+1;
  const v=new Float32Array(nx*nz*9),idx=new Uint32Array((nx-1)*(nz-1)*6);let k=0;
  for(let j=0;j<nz;j++){const z=z0+j*dz,cx=CX(z);for(let i=0;i<nx;i++){const u=-UW+i*dx,x=cx+u,y=H(x,z);
    let ax=H(x-1,z)-H(x+1,z),az=H(x,z-1)-H(x,z+1),ay=2;const l=Math.hypot(ax,ay,az);
    v[k++]=x;v[k++]=y;v[k++]=z;v[k++]=ax/l;v[k++]=ay/l;v[k++]=az/l;v[k++]=u;v[k++]=(1-smooth(26,34,Math.abs(u)))*smooth(8,30,z);v[k++]=0}}
  k=0;for(let j=0;j<nz-1;j++)for(let i=0;i<nx-1;i++){const a=j*nx+i,b=a+nx;idx[k++]=a;idx[k++]=b;idx[k++]=a+1;idx[k++]=a+1;idx[k++]=b;idx[k++]=b+1}
  uploadTerrain(v,idx)}

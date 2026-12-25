// Robot navigators sail every route. node test/sim.js [runs] [route id] ; prints wins, days, errors and how honest the ring of doubt is.
const C=require('../parts/20-core.js');const N=+process.argv[2]||30,only=process.argv[3];
const {rhumb,wrap180,wrap360}=C;
// way: waypoints; par: run along this latitude to the port
const PLAN={
 wine:{way:[{lat:32.63,lon:-14.6}],par:32.63,dir:-1},
 cod:{way:[{lat:41.0,lon:-66},{lat:41.2,lon:-58},{lat:44.17,lon:-45},{lat:44.17,lon:-12},{lat:44.1,lon:-5}],par:null},
 speck:{way:[{lat:-15.92,lon:-1.5}],par:-15.92,dir:-1},
 silver:{way:[{lat:13.42,lon:-112}],par:13.42,dir:-1},
 spice:{way:[{lat:-36.5,lon:18.2},{lat:-38.6,lon:32},{lat:-38.4,lon:95},{lat:-30,lon:103.5},{lat:-10,lon:104.4}],par:null},
 manila:{way:[{lat:20,lon:131},{lat:36,lon:150},{lat:37.5,lon:-160},{lat:36.5,lon:-128},{lat:31,lon:-121},{lat:23.5,lon:-114},{lat:17.5,lon:-104}],par:null}};
const SKILL={sharp:{s:1,miss:.05},decent:{s:4,miss:.2},poor:{s:12,miss:.4},none:{s:0,miss:1.1}};
function sail(route,seed,sk,level){const v=C.newVoyage(route,{seed,level,gear:{}}),r=C.rng(seed*31+7),P=PLAN[route.id];let i=0,home=false,back=0,inside=0,n=0,lat=[],g0=0,noonsLost=0,noons=0;
  const err=()=>C.gauss(r)*sk.s;
  while(!v.over&&v.t<route.stores*24+400){
    const e=v.est;let tgt=home?v.dest:(i<P.way.length?P.way[i]:null);
    if(tgt&&!home){const d=rhumb(e,tgt).d;const pass=i<P.way.length-0&&d<30;if(pass)i++;}
    let crs;if(tgt)crs=rhumb(e,tgt).crs;else if(P.par!=null){const off=(P.par-e.lat)*60;const dir=back?-P.dir:P.dir;crs=dir>0?90-C.clamp(off*2.2,-50,50):270+C.clamp(off*2.2,-50,50);
      const past=wrap180(e.lon-v.dest.lon)*60*Math.cos(e.lat*C.R)*P.dir;const lim=30+2.2*Math.sqrt(e.xx);if(!back&&past>lim){back=1;g0=v.t}else if(back&&past<-lim){back=0}}
    else crs=rhumb(e,v.dest).crs;
    v.course=Math.round(wrap360(crs));
    // canvas
    v.sail=v.w.spd>31?1:v.w.spd>23?2:3;
    const dk=C.night(v);
    if(dk&&(home||C.rhumb(e,v.dest).d<2.4*Math.sqrt(e.xx+e.yy)+12)&&C.landInDoubt(v))v.sail=0;
    v.events.length=0;C.step(v,.5);n++;if(C.insideDoubt(v))inside++;
    for(const ev of v.events){
      if(ev.type==='noon'){noons++;if(v.wx.cloud>.82&&r()<.85||r()<sk.miss){noonsLost++;continue}while(C.sunLha(v)<-.5&&!v.over)C.step(v,.03);if(!C.canUse(v,'Sun'))continue;const t=C.sextantAngle(v.pos.lat,v.pos.lon,'Sun',C.jdV(v));const s=C.takeSight(v,'Sun',t.read+err()/60);if(s.kind!=='none'&&!s.odd)C.applySight(v,s);lat.push(Math.abs(v.est.lat-v.pos.lat)*60)}
      if(ev.type==='dusk'||ev.type==='dawn'){if(v.wx.cloud>.75||v.wx.fog>.4||r()<sk.miss)continue;const L=C.starList(v).filter(x=>x.kind!=='none').slice(0,2);const m=v.chrono?2:1;for(const q of L.slice(0,m)){const t=C.sextantAngle(v.pos.lat,v.pos.lon,q.name,C.jdV(v));const s=C.takeSight(v,q.name,t.read+err()/60);if(!s.odd&&s.kind!=='none')C.applySight(v,s)}}
      if(ev.type==='sail')C.applyLongitude(v,ev.lon,15);
      if(ev.type==='birds'&&rhumb(e,v.dest).d<400&&!home){const p=C.move(e,ev.brg,60);/* chase the birds for the night */v.course=Math.round(ev.brg)}
      if(ev.type==='land'){if(ev.home)home=true}
      if(ev.type==='breakers'){v.course=Math.round(wrap360(ev.brg+(Math.abs(wrap180(ev.brg+100-v.course))<Math.abs(wrap180(ev.brg-100-v.course))?100:-100)));C.step(v,1.5)}
    }}
  return{v,inside:inside/n,lat,noonsLost,noons}}
for(const route of C.ROUTES){if(only&&only!==route.id)continue;for(const k in SKILL){let w=0,d=[],wr=0,res=0,ins=0,ag=0,lf=[],st=0,sp=[],pay=0,nl=0,nn=0,how={};
  for(let s=1;s<=N;s++){const o=sail(route,s,SKILL[k],'normal'),v=o.v;ins+=o.inside;nl+=o.noonsLost;nn+=o.noons;if(v.over==='arrived'){w++;d.push(v.t/24);if(v.landfall)lf.push(v.landfall.err)}else how[v.over+(v.wreck?' '+v.wreck:'')]=(how[v.over+(v.wreck?' '+v.wreck:'')]||0)+1;ag+=(100-v.hull)/34;pay+=v.result?v.result.total:0;st+=v.result?v.result.stars:0;sp.push(v.made/v.t)}
  const av=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:0;d.sort((a,b)=>a-b);
  console.log(route.id.padEnd(7),k.padEnd(7),'home',String(Math.round(w/N*100)).padStart(3)+'%','days',av(d).toFixed(1),'('+(d[0]||0).toFixed(1)+'-'+(d[d.length-1]||0).toFixed(1)+')','par',route.par,'kn',av(sp).toFixed(1),'landfall err',av(lf).toFixed(0)+'nm','groundings',(ag/N).toFixed(2),'in ring',(ins/N*100).toFixed(0)+'%','stars',(st/N).toFixed(1),'pay',Math.round(pay/N),'noons lost',(nl/nn*100).toFixed(0)+'%',JSON.stringify(how))}}

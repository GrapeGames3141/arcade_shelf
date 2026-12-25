/* === NSCore: every rule of the game, no DOM. Node loads this file directly (test/sim.js). ===
   Units: degrees, nautical miles, knots, hours. Longitude east positive. World axes for drawing: x east, y up, z south. */
(function(root){
'use strict';
const D=typeof module!=='undefined'?require('./15-data.js'):root.NSData;
const R=Math.PI/180,DEG=180/Math.PI,TAU=Math.PI*2;
const sin=Math.sin,cos=Math.cos,abs=Math.abs,sqrt=Math.sqrt,min=Math.min,max=Math.max,PI=Math.PI;
const clamp=(x,a,b)=>x<a?a:x>b?b:x,lerp=(a,b,t)=>a+(b-a)*t,smooth=t=>t*t*(3-2*t);
const wrap180=a=>((a+180)%360+360)%360-180,wrap360=a=>(a%360+360)%360;
/* ---- noise and random numbers ---- */
function rng(seed){let s=seed>>>0||1;return()=>{s=(s+0x6D2B79F5)>>>0;let t=s;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}}
/* the voyage keeps its random state in v.rs, so a saved voyage goes on exactly as it would have */
const roll=v=>{v.rs=(v.rs+0x6D2B79F5)>>>0;let t=v.rs;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296};
const gauss=r=>sqrt(-2*Math.log(1-r()))*cos(TAU*r());
function h2(x,y,s){let n=Math.imul(x|0,374761393)+Math.imul(y|0,668265263)+Math.imul(s|0,1274126177);n=Math.imul(n^n>>>13,1103515245);return((n^n>>>16)>>>0)/4294967296}
function vn(x,y,s){const i=Math.floor(x),j=Math.floor(y),u=smooth(x-i),v=smooth(y-j);return lerp(lerp(h2(i,j,s),h2(i+1,j,s),u),lerp(h2(i,j+1,s),h2(i+1,j+1,s),u),v)*2-1}
/* ---- dates ---- */
function jdOf(y,m,d,h){if(m<=2){y--;m+=12}const A=Math.floor(y/100);return Math.floor(365.25*(y+4716))+Math.floor(30.6001*(m+1))+d+(2-A+Math.floor(A/4))-1524.5+(h||0)/24}
function dateOf(jd){const z=Math.floor(jd+.5),a0=Math.floor((z-1867216.25)/36524.25),a=z+1+a0-Math.floor(a0/4),b=a+1524,c=Math.floor((b-122.1)/365.25),d=Math.floor(365.25*c),e=Math.floor((b-d)/30.6001);const m=e<14?e-1:e-13;return{y:m>2?c-4716:c-4715,m,d:b-d-Math.floor(30.6001*e)}}
const MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
/* ---- the sky ---- */
const gmst=jd=>wrap360(280.46061837+360.98564736629*(jd-2451545));
function sun(jd){const n=jd-2451545,L=280.46+.9856474*n,g=(357.528+.9856003*n)*R,l=(L+1.915*sin(g)+.02*sin(2*g))*R,e=(23.439-4e-7*n)*R;return{ra:wrap360(Math.atan2(cos(e)*sin(l),cos(l))*DEG),dec:Math.asin(sin(e)*sin(l))*DEG}}
function moon(jd){const n=jd-2451545,L=218.316+13.176396*n,M=(134.963+13.064993*n)*R,F=(93.272+13.22935*n)*R,Ds=(297.85+12.190749*n)*R,l=(L+6.289*sin(M)+1.274*sin(2*Ds-M)+.658*sin(2*Ds))*R,b=5.128*sin(F)*R,e=23.439*R;
  const x=cos(b)*cos(l),y=cos(e)*cos(b)*sin(l)-sin(e)*sin(b),z=sin(e)*cos(b)*sin(l)+cos(e)*sin(b);
  const s=sun(jd),ra=wrap360(Math.atan2(y,x)*DEG),dec=Math.asin(z)*DEG,el=Math.acos(clamp(sin(dec*R)*sin(s.dec*R)+cos(dec*R)*cos(s.dec*R)*cos((ra-s.ra)*R),-1,1));return{ra,dec,lit:(1-cos(el))/2}}
const NAV=D.nav;
function bodyPos(name,jd){if(name==='Sun')return sun(jd);if(name==='Moon')return moon(jd);const s=NAV[name];return{ra:s[0],dec:s[1],mag:s[2]}}
/* true (airless) altitude and azimuth seen from lat, lon */
function altaz(lat,lon,ra,dec,jd){const H=(gmst(jd)+lon-ra)*R,f=lat*R,d=dec*R;const sa=sin(f)*sin(d)+cos(f)*cos(d)*cos(H);const alt=Math.asin(clamp(sa,-1,1));const az=Math.atan2(-cos(d)*sin(H),sin(d)*cos(f)-cos(d)*cos(H)*sin(f));return{alt:alt*DEG,az:wrap360(az*DEG),lha:wrap180(H*DEG)}}
const refr=h=>h<-1?0:1.02/Math.tan((h+10.3/(h+5.11))*R)/60;   // degrees, from true altitude
const EYE=8.2;                                                  // height of eye on the quarterdeck, metres
const DIP=1.76*sqrt(EYE)/60;
const SD=16/60;
const limb=name=>name==='Sun'?SD:0;
/* what the sextant reads when this body sits exactly on the horizon (lower limb for the sun) */
function sextantAngle(lat,lon,name,jd){const b=bodyPos(name,jd),a=altaz(lat,lon,b.ra,b.dec,jd);return{read:a.alt+refr(a.alt)-limb(name)+DIP,alt:a.alt,az:a.az,lha:a.lha,app:a.alt+refr(a.alt)}}
/* ---- the globe ---- */
const LAND=[];
(function(){const bin=typeof atob==='function'?atob(D.coast):Buffer.from(D.coast,'base64').toString('binary');let p=0;const vi=()=>{let n=0,m=1,c;do{c=bin.charCodeAt(p++);n+=(c&127)*m;m*=128}while(c&128);return n&1?-(n+1)/2:n/2};
  const n=vi();for(let i=0;i<n;i++){const k=vi(),a=new Float32Array(k*2);let x=0,y=0,b=[999,99,-999,-99];for(let j=0;j<k;j++){x+=vi();y+=vi();const X=x/D.Q,Y=y/D.Q;a[j*2]=X;a[j*2+1]=Y;b[0]=min(b[0],X);b[1]=min(b[1],Y);b[2]=max(b[2],X);b[3]=max(b[3],Y)}LAND.push({p:a,b})}})();
function isLand(lat,lon){lon=wrap180(lon);for(const L of LAND){const b=L.b;if(lon<b[0]||lon>b[2]||lat<b[1]||lat>b[3])continue;const p=L.p;let c=false;for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){if((p[i+1]>lat)!==(p[j+1]>lat)&&lon<(p[j]-p[i])*(lat-p[i+1])/(p[j+1]-p[i+1])+p[i])c=!c}if(c)return true}return false}
/* nearest shore inside `reach` miles: {d, brg, lat, lon} or null */
function shore(lat,lon,reach){lon=wrap180(lon);const k=cos(lat*R),dl=reach/60,dx=dl/max(.2,k);let best=reach*reach,bx=0,by=0,hit=false;
  for(const L of LAND){const b=L.b;if(lon<b[0]-dx||lon>b[2]+dx||lat<b[1]-dl||lat>b[3]+dl)continue;const p=L.p;for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){const y1=(p[j+1]-lat)*60,y2=(p[i+1]-lat)*60;if((y1>reach&&y2>reach)||(y1<-reach&&y2<-reach))continue;const x1=(p[j]-lon)*60*k,x2=(p[i]-lon)*60*k,ex=x2-x1,ey=y2-y1,L2=ex*ex+ey*ey,t=L2?clamp(-(x1*ex+y1*ey)/L2,0,1):0,qx=x1+t*ex,qy=y1+t*ey,d=qx*qx+qy*qy;if(d<best){best=d;bx=qx;by=qy;hit=true}}}
  return hit?{d:sqrt(best),brg:wrap360(Math.atan2(bx,by)*DEG),lat:lat+by/60,lon:wrap180(lon+bx/60/k)}:null}
const move=(p,crs,nm)=>{const la=p.lat+nm*cos(crs*R)/60;return{lat:clamp(la,-75,75),lon:wrap180(p.lon+nm*sin(crs*R)/60/cos((p.lat+la)/2*R))}};
/* rhumb-line course and distance, as ruled on a Mercator chart */
function rhumb(a,b){const dl=wrap180(b.lon-a.lon)*R,p1=a.lat*R,p2=b.lat*R,q=Math.log(Math.tan(PI/4+p2/2)/Math.tan(PI/4+p1/2)),dp=p2-p1,k=abs(q)>1e-9?dp/q:cos(p1);return{d:sqrt(dp*dp+k*k*dl*dl)*DEG*60,crs:wrap360(Math.atan2(dl,q)*DEG)}}
const offset=(a,b)=>({x:wrap180(b.lon-a.lon)*60*cos((a.lat+b.lat)/2*R),y:(b.lat-a.lat)*60}); // miles east, north
/* high ground, for the shapes on the horizon: name, lat, lon, top in metres, spread in degrees */
const PEAKS=[['Madeira',32.75,-16.95,1862,.35],['Porto Santo',33.07,-16.34,517,.12],['the Salvages',30.14,-15.87,160,.1],['Tenerife',28.27,-16.62,3718,.35],['La Palma',28.7,-17.87,2426,.25],['Gran Canaria',27.96,-15.6,1950,.3],['Fuerteventura',28.4,-14,807,.5],['Lanzarote',29.04,-13.63,671,.3],['Gomera',28.11,-17.24,1487,.15],['Hierro',27.74,-18.02,1500,.16],
['Pico',38.47,-28.4,2351,.25],['Fayal',38.58,-28.7,1043,.13],['São Miguel',37.78,-25.5,1103,.35],['Terceira',38.72,-27.22,1021,.2],['Santa Maria',36.97,-25.1,587,.12],['Flores',39.45,-31.19,914,.12],['Saint Helena',-15.96,-5.71,820,.14],['Ascension',-7.94,-14.37,859,.12],['Guam',13.45,144.78,406,.35],['Rota',14.15,145.21,491,.12],['Tinian',15,145.63,170,.12],['Saipan',15.19,145.75,474,.15],
['Bermuda',32.3,-64.77,76,.2],['Oahu',21.45,-158,1220,.4],['Maui',20.8,-156.3,3055,.4],['Hawaii',19.6,-155.5,4205,.7],['Kauai',22.05,-159.5,1598,.3],['Isla Guadalupe',29.03,-118.28,1298,.2],['Christmas Island',-10.48,105.63,361,.15],['Saint Paul Island',-38.72,77.53,268,.05],['Amsterdam Island',-37.83,77.55,881,.07],['Mauritius',-20.35,57.55,828,.35],['Réunion',-21.12,55.52,3070,.35],
['the Rock of Lisbon',38.79,-9.42,528,.3],['Cape Finisterre',42.9,-9.1,600,.6],['the mountains of Biscay',43.1,-3,1400,1.2],['the Asturian mountains',43.1,-5.5,2400,1.3],['Cape Cod',42,-70.1,50,.5],['Nova Scotia',44.6,-64,200,2.5],['Newfoundland',47.5,-53.5,300,2],['Ireland',52,-9.8,900,1],['Cornwall',50.2,-5.3,250,.6],['Brittany',48.3,-4.2,280,.8],
['Table Mountain',-33.96,18.41,1085,.35],['Cape Agulhas',-34.6,20,600,1.2],['Java Head',-6.78,105.25,623,.3],['Java',-6.9,107,2800,1.2],['Sumatra',-5.3,104.6,2100,1],['Krakatoa',-6.1,105.42,813,.12],['the South Land',-28,114.4,120,3],['Samar',12,125,850,.7],['Luzon',13.4,123.7,2400,.8],['the Mexican coast',17.2,-99.9,2900,1.6],['California',35.5,-120.8,1200,2.5],['Baja California',28,-114.5,1400,3],['Japan',35.4,138.7,3700,1.5],['Formosa',23.5,121,3900,1],['Ceylon',7,80.7,2500,.9],['Malabar',11,76.5,2100,2.5],['Cuba',22,-79.5,1100,3],['Hispaniola',19,-71,3000,2],['Puerto Rico',18.2,-66.4,1330,.7],['Barbados',13.2,-59.55,340,.2],['Martinique',14.75,-61.1,1397,.25],['Cape Verde Islands',15.1,-23.6,1392,.7],['Cape Blanco',21,-17,60,1]];
function peakAt(lat,lon){let w=.02,h=.02*300,best=null,bd=9;for(const p of PEAKS){const dx=wrap180(lon-p[2])*cos(lat*R),dy=lat-p[1],r2=(dx*dx+dy*dy)/(p[4]*p[4]);if(r2>25)continue;const g=Math.exp(-r2*.9);w+=g;h+=g*p[3];if(r2<bd){bd=r2;best=p[0]}}return{h:h/w,name:best}}
/* ---- winds, currents, weather. Tables run south to north: lat, wind from, knots, steadiness, cloud ---- */
const BELT=[[-65,270,30,.6,.75],[-50,275,30,.72,.68],[-42,278,27,.72,.58],[-35,270,16,.45,.48],[-30,200,9,.4,.32],[-24,130,13,.8,.32],[-14,125,16,.92,.38],[-4,135,12,.75,.45],[3,140,6,.3,.62],[7,70,6,.3,.62],[11,62,14,.85,.42],[18,65,16,.9,.34],[25,75,12,.7,.3],[30,230,9,.35,.34],[36,245,15,.5,.46],[43,250,21,.62,.6],[52,255,25,.62,.72],[65,240,20,.5,.75]];
function belt(lat){let i=0;while(i<BELT.length-2&&lat>BELT[i+1][0])i++;const a=BELT[i],b=BELT[i+1],t=smooth(clamp((lat-a[0])/(b[0]-a[0]),0,1));const u=lerp(sin(a[1]*R)*a[2],sin(b[1]*R)*b[2],t),v=lerp(cos(a[1]*R)*a[2],cos(b[1]*R)*b[2],t);return{u,v,st:lerp(a[3],b[3],t),cl:lerp(a[4],b[4],t),k:lerp(a[2],b[2],t)}}
const box=(x,a,b,e)=>smooth(clamp((x-a)/e+1,0,1))*smooth(clamp((b-x)/e+1,0,1));
function wind(lat,lon,t,seed,month){const shift=3.2*sin((month-3.5)/12*TAU);const b=belt(lat-shift*(abs(lat)<34?1:.5));let u=b.u,v=b.v,st=b.st;
  const mix=(w,dir,k,s)=>{u=lerp(u,sin(dir*R)*k,w);v=lerp(v,cos(dir*R)*k,w);st=lerp(st,s,w)};
  mix(box(lat,27,42,3)*box(lon,-24,-8,4),20,15,.85);                                   // Portuguese trades
  if(month>=6&&month<=9)mix(box(lat,2,22,4)*box(lon,72,142,6),222,15,.8);               // summer monsoon
  if(month>=11||month<=3)mix(box(lat,2,24,3)*box(lon,72,140,6),45,15,.85);              // winter monsoon
  mix(box(lat,22,40,3)*box(lon,-128,-109,4),325,14,.85);                               // the coast of California
  mix(box(lat,14,20,2)*box(lon,-108,-99,3),300,9,.6);                                  // Mexican coast
  mix(box(lat,-33,-10,4)*box(lon,2,16,5),160,16,.9);                                   // off south-west Africa
  const gx=lon/9+t/50,gy=lat/7,n1=vn(gx,gy+t/90,seed),n2=vn(gx+40,gy-t/70,seed+7),n3=vn(t/31+lon/14,lat/9,seed+11);
  const base=sqrt(u*u+v*v)||.1,k=max(1.5,b.k*.35+base*.65);
  const swing=(1-st)*95+14,dir=Math.atan2(u,v)*DEG+swing*(n1*.75+.45*vn(t/11,lat/6,seed+3));
  let spd=k*(1+.42*n2+.18*vn(t/7,lon/8,seed+5));
  const front=smooth(clamp((n3-.42)/.4,0,1))*(abs(lat)>30?1:.35);                      // a passing blow
  spd+=front*22;return{from:wrap360(dir),spd:clamp(spd,1,54),front,cloud:b.cl}}
function weather(lat,lon,t,seed,month,wd){const n=vn(t/17+lon/11,lat/8,seed+21)*.62+vn(t/6.5,lon/9+lat/7,seed+22)*.34;let c=clamp(wd.cloud+n*.85+wd.front*.6,0,1);
  let fog=0;if(month>=4&&month<=8){const g=box(lat,40.5,49,2)*box(lon,-58,-46,3);fog=g*smooth(clamp((vn(t/15,lon/6,seed+31)+.05)/.35,0,1))}
  const sq=(abs(lat)<14||wd.front>.4)?smooth(clamp((vn(t/3.1,lat/3,seed+41)-.42)/.3,0,1))*(c>.35?1:0):0;
  return{cloud:clamp(max(c,sq*.92),0,1),fog,squall:sq,rain:clamp(max(sq,(c-.86)*5*wd.front),0,1)}}
/* currents every pilot knows (these are in the reckoning) and eddies that nobody does */
function stream(lat,lon){let x=0,y=0;x-=.65*Math.exp(-Math.pow((abs(lat)-12)/9,2));x+=.5*Math.exp(-Math.pow((abs(lat)-43)/9,2));
  const gs=box(lon,-79,-58,5)*Math.exp(-Math.pow((lat-(39.5+(lon+68)*.28-max(0,-(lon+73))*1.6))/1.6,2));x+=1.7*gs;y+=.7*gs;
  const ku=box(lon,122,146,4)*Math.exp(-Math.pow((lat-(24+(lon-122)*.55))/2.6,2));x+=1.2*ku;y+=.8*ku;
  const ag=box(lon,20,32,2)*Math.exp(-Math.pow((lat+34.5)/1.6,2));x-=1.3*ag;y-=.4*ag;const cc=box(lat,20,42,4)*box(lon,-126,-112,4);y-=.45*cc;x-=.1*cc;return{x,y}}
const EDDY=.42;
const eddy=(lat,lon,t,seed)=>({x:EDDY*vn(lon/4.2+t/190,lat/3.7,seed+51)*1.5,y:EDDY*vn(lon/4.2,lat/3.7+t/190,seed+52)*1.5});
/* ---- the ship ---- */
const SAILS=[{id:'hove',name:'Hove to',k:0,safe:60},{id:'reefed',name:'Reefed',k:.62,safe:46},{id:'plain',name:'Plain sail',k:.86,safe:33},{id:'full',name:'All sail',k:1,safe:25}];
const CLOSE=66;
function polar(a){a=abs(wrap180(a));const T=[[0,0],[60,.3],[66,.45],[90,.78],[125,.98],[150,1],[180,.86]];for(let i=1;i<T.length;i++)if(a<=T[i][0])return lerp(T[i-1][1],T[i][1],(a-T[i-1][0])/(T[i][0]-T[i-1][0]));return .86}
/* speed along the ordered course; upwind courses are worked by tacking and make slow way */
function sailing(crs,w,sail,k){const off=wrap180(crs-w.from),drive=9.7*(1-Math.exp(-w.spd/13))*SAILS[sail].k*k;if(sail===0)return{v:.35,crs:wrap360(w.from+180),head:wrap360(w.from+70),beat:false,off};
  if(abs(off)<CLOSE){const vm=drive*polar(CLOSE)*cos(CLOSE*R)/max(.42,cos(off*R));return{v:max(.4,vm*.92),crs,head:null,beat:true,off}}
  return{v:drive*polar(off),crs,head:crs,beat:false,off}}
/* ---- ports and passages ---- */
const PORTS={
 lisbon:{n:'Lisbon',lat:38.62,lon:-9.6,c:'Portugal'},funchal:{n:'Funchal',lat:32.56,lon:-16.9,c:'Madeira'},boston:{n:'Boston',lat:42.36,lon:-70.55,c:'Massachusetts'},bilbao:{n:'Bilbao',lat:43.47,lon:-3.14,c:'Biscay'},
 cape:{n:'Cape Town',lat:-34.0,lon:17.95,c:'the Cape'},helena:{n:'Jamestown',lat:-15.86,lon:-5.75,c:'Saint Helena'},acapulco:{n:'Acapulco',lat:16.7,lon:-99.98,c:'New Spain'},guam:{n:'Umatac',lat:13.3,lon:144.57,c:'Guam'},
 sunda:{n:'Java Head',lat:-6.84,lon:104.95,c:'the Sunda Strait'},samar:{n:'San Bernardino',lat:12.85,lon:124.75,c:'the Philippines'},havana:{n:'Havana',lat:23.25,lon:-82.4,c:'Cuba'},santacruz:{n:'Santa Cruz',lat:28.44,lon:-16.15,c:'Tenerife'},
 london:{n:'the Lizard',lat:49.75,lon:-5.3,c:'Cornwall'},horta:{n:'Horta',lat:38.5,lon:-28.72,c:'Fayal'},louis:{n:'Port Louis',lat:-20.1,lon:57.38,c:'Mauritius'},galle:{n:'Galle',lat:5.95,lon:80.15,c:'Ceylon'},bridgetown:{n:'Bridgetown',lat:13.08,lon:-59.72,c:'Barbados'}};
const REEFS=[{n:'the Abrolhos',lat:-28.72,lon:113.78,r:14},{n:'the Sable Island bar',lat:43.95,lon:-59.9,r:11},{n:'Nantucket Shoals',lat:41.05,lon:-69.6,r:9},{n:'Clipperton Rock',lat:10.3,lon:-109.22,r:3},{n:'the Bermuda reefs',lat:32.42,lon:-64.75,r:9},{n:'Great Salvage',lat:30.14,lon:-15.87,r:2.5},{n:'the Cargados shoals',lat:-16.6,lon:59.6,r:12},{n:'Wake reef',lat:19.29,lon:166.62,r:3},{n:'the Formigas',lat:37.27,lon:-24.78,r:2}];
const ROUTES=[
 {id:'wine',way:[{lat:32.57,lon:-14.7,n:'Turn west here'}],name:'The Wine Run',from:'lisbon',to:'funchal',date:[1785,3,3,9],cargo:'salt cod and wheat',back:'Madeira wine',pay:240,par:5.5,stores:13,chrono:false,teach:'noon',
  brief:'Five hundred miles south-west to an island thirty miles long. Beyond it there is nothing until America.',
  how:'You have a sextant and no way of telling longitude. So do what every master does: get down to the latitude of Funchal while still well east of it, then turn west and run along that line until the island comes up ahead.',
  advice:'Funchal lies in 32° 34′ N. Steer to reach that latitude a little east of the island, check it every noon, then run west.'},
 {id:'cod',way:[{lat:41,lon:-64,n:'Clear of Sable Island'},{lat:44.17,lon:-24,n:'Hold this parallel'},{lat:44.1,lon:-4.6,n:'Then down to Bilbao'}],name:'The Cod Road',from:'boston',to:'bilbao',date:[1785,5,2,10],cargo:'dried cod for Biscay',back:'iron and salt',pay:620,par:21,stores:42,chrono:false,teach:'pole',
  brief:'Three thousand miles across the North Atlantic. Fog on the Banks, cloud for days, and Sable Island waiting in the middle of it.',
  how:'Cloud will rob you of noon after noon. At dusk and dawn, while the horizon still shows, the Pole Star gives your latitude too.',
  advice:'Keep south of Sable Island. Then settle on 44° 10′ N and hold it into the Bay of Biscay, north of Cape Ortegal. Bilbao lies in 43° 28′ N with mountains behind it.'},
 {id:'speck',way:[{lat:-15.87,lon:-2.2,n:'Turn west here'}],name:'A Speck in the Ocean',from:'cape',to:'helena',date:[1786,6,18,9],cargo:'Cape wine, flour and seed',back:'orders for the fleet',pay:560,par:13,stores:27,chrono:false,teach:'south',
  brief:'Saint Helena is ten miles across, and the next land is seven hundred miles off. The garrison is on short rations.',
  how:'You are south of the Line. The sun stands north at noon and the Pole Star is under the sea. Use the noon sun, or a bright star when it crosses the meridian due north or south.',
  advice:'The island lies in 15° 52′ S. Come up to that latitude two hundred miles east of it, then run west with the trade wind behind you. Watch for birds at dusk.'},
 {id:'silver',way:[{lat:13.3,lon:-112,n:'Then hold the parallel'}],name:'The Silver Road',from:'acapulco',to:'guam',date:[1787,1,9,9],cargo:'silver coin and the royal mail',back:'silk and porcelain',pay:1300,par:45,stores:78,chrono:false,teach:'long',
  brief:'Six thousand seven hundred miles of the Pacific without one island in the way. The galleons have run down this line for two hundred years.',
  how:'There is one good trick, and it is the oldest: find the thirteenth parallel and never leave it. Your longitude will be hundreds of miles in doubt by the end, so watch for signs of land.',
  advice:'Drop to 13° 18′ N, square the yards and hold it all the way. Guam is 30 miles from end to end. In the last week, do not run fast in the dark.'},
 {id:'spice',way:[{lat:-36.3,lon:18.6,n:'Clear of the Cape'},{lat:-38.6,lon:34,n:'Run your easting down'},{lat:-38.4,lon:77,n:'Look for Saint Paul'},{lat:-37.5,lon:98,n:'Turn north'}],name:'The Spice Road',from:'cape',to:'sunda',date:[1787,10,4,9],cargo:'cloth, copper and glass',back:'pepper, nutmeg and tea',pay:1500,par:40,stores:72,chrono:true,teach:'chrono',
  brief:'South to the Roaring Forties, five thousand miles east, then north for Java. Turn too late and you meet the reefs of the South Land in the dark, as many have.',
  how:'The Company has lent you a chronometer. It keeps Greenwich time, so now any star or the sun at any hour draws a line on the chart. Two lines that cross are where you are.',
  advice:'Run east along 38° or 39° S. The island of Saint Paul, in 77° 32′ E, checks your longitude on the way. Turn north near 100° E and make Java Head in 6° 50′ S.'},
 {id:'manila',way:[{lat:20,lon:131,n:'North with the monsoon'},{lat:36,lon:150,n:'Run east'},{lat:36.5,lon:-128,n:'Turn south-east'},{lat:23.5,lon:-114,n:'Clear of Baja'}],name:'The Manila Galleon',from:'samar',to:'acapulco',date:[1788,6,24,8],cargo:'silk, porcelain, ivory and wax',back:'a fortune',pay:3200,par:66,stores:112,chrono:true,teach:'all',
  brief:'The longest trade route on Earth, nine thousand miles without a port. Contrary winds in the tropics, gales in the north, and a hold worth more than a city.',
  how:'The trade wind blows straight in your face along the short way, so nobody goes the short way. Climb north to the westerlies, ride them across, then come down the coast of California.',
  advice:'Work up to 36° N or so before you turn east. Pick up the coast of California near 35° N, then follow it south-east with the wind behind you to Acapulco in 16° 42′ N.'}];
const GEAR=[
 {id:'scope',name:'Ramsden telescope',cost:140,text:'A stronger eyepiece for the sextant. The horizon and the sun look nearly twice as large.'},
 {id:'vernier',name:'Finer divided arc',cost:220,text:'The arc reads true to a fraction of a minute, and the mate trusts your lines more.'},
 {id:'pilot',name:"The pilot's book",cost:120,text:'Reefs and shoals are marked on your chart, with a ring to keep out of.'},
 {id:'copper',name:'Copper bottom',cost:380,text:'No weed, no worm. The ship sails about a tenth faster.'},
 {id:'canvas',name:'Storm canvas',cost:180,text:'Sails and rigging stand another ten knots of wind.'},
 {id:'casks',name:'Extra casks and lemons',cost:90,text:'Water and stores for ten more days on every passage.'},
 {id:'chrono',name:'A chronometer of your own',cost:900,text:'Greenwich time on every voyage. Any star, or the sun at any hour, gives a line.'}];
const LEVELS=[{id:'easy',name:'Midshipman',text:'Steady hands. The mate shortens sail, sets the arm close for you and warns of danger.',sway:.45,preset:.35,obs:2,auto:true},
 {id:'normal',name:'Master',text:'The ship rolls. You bring the sun down yourself. The mate still keeps the chart.',sway:1,preset:1.1,obs:2.5,auto:false},
 {id:'hard',name:'Dead reckoner',text:'No ring of doubt on the chart. Lines only. You mark your own position.',sway:1.35,preset:3,obs:2.5,auto:false}];
/* ---- a voyage ---- */
function makeRoute(from,to,month,chrono){const a=PORTS[from],b=PORTS[to],r=rhumb(a,b),par=Math.round((r.d*1.12/6.2/24+1)*2)/2;return{id:'charter',name:a.n+' to '+b.n,from,to,date:[1789,month,4,9],cargo:'mixed cargo',back:'whatever is offered',pay:Math.round((90+r.d*.24)/10)*10,par,stores:Math.ceil(par*1.7+5),chrono:!!chrono,teach:'none',brief:Math.round(r.d/10)*10+' miles as the chart is ruled.',how:'An open charter. The winds decide the best road.',advice:b.n+' lies in '+fmtLat(b.lat)+'.'}}
function newVoyage(route,opt){opt=opt||{};const a=PORTS[route.from],b=PORTS[route.to],seed=(opt.seed||1)>>>0,r=rng(seed*7919+13),gear=opt.gear||{},lvl=LEVELS.find(l=>l.id===(opt.level||'normal'));
  const jd0=jdOf(route.date[0],route.date[1],route.date[2],route.date[3])-a.lon/360;
  const v={route,seed,lvl,gear,chrono:route.chrono||!!gear.chrono,jd0,t:0,pos:{lat:a.lat,lon:a.lon},est:{lat:a.lat,lon:a.lon,xx:4,xy:0,yy:4,Dx:0,Dy:0,Tx:0,Ty:0},dest:b,course:Math.round(rhumb(a,b).crs),sail:2,hull:100,rig:100,cargo:100,stores:route.stores+(gear.casks?10:0),
    speed:0,head:0,made:0,logged:0,logErr:1+gauss(r)*.032,compErr:gauss(r)*1.3,rs:(seed*2654435761)>>>0,events:[],track:[[a.lat,a.lon,0]],plot:[[a.lat,a.lon,0]],lines:[],sights:[],seen:{},flags:{},over:null,lastNoon:null,w:null,wx:null,tack:1,safe:{lat:a.lat,lon:a.lon}};
  v.head=v.course;sense(v);v.flags.alt=sunAlt(v);v.flags.lha=sunLha(v);return v}
const jdV=v=>v.jd0+v.t/24;
const monthOf=v=>dateOf(jdV(v)).m;
function sense(v){const m=monthOf(v);v.w=wind(v.pos.lat,v.pos.lon,v.t,v.seed,m);v.wx=weather(v.pos.lat,v.pos.lon,v.t,v.seed,m,v.w);if(v.route.teach==='noon'&&v.t<34){v.wx.cloud=min(v.wx.cloud,.34);v.wx.squall=0;v.wx.rain=0;v.w.spd=clamp(v.w.spd,11,19)}if(v.wx.squall>.3)v.w.spd=max(v.w.spd,14+v.wx.squall*22);return v}
function sunNow(v){const s=sun(jdV(v));return altaz(v.pos.lat,v.pos.lon,s.ra,s.dec,jdV(v))}
const sunAlt=v=>sunNow(v).alt,sunLha=v=>sunNow(v).lha;
const shipHour=v=>(12+sunLha(v)/15+24)%24;
const night=v=>sunAlt(v)<-7;
/* how far the lookout sees, miles */
function sightRange(v,h){const s=sunAlt(v),geo=2.08*(sqrt(h||20)+sqrt(24)),haze=v.wx.fog>.35?1.2:lerp(27,7,clamp((v.wx.cloud-.55)*1.6+v.wx.rain,0,1)),dark=s<-6?.2+.14*moonLight(v):s<0?.7:1;return min(geo,haze*dark)}
function moonLight(v){const m=moon(jdV(v)),a=altaz(v.pos.lat,v.pos.lon,m.ra,m.dec,jdV(v));return a.alt>3?m.lit*(1-v.wx.cloud*.8):0}
const say=(v,type,o)=>v.events.push(Object.assign({type,t:v.t},o));
function growDoubt(e,d,crs,dt){const kx=.05,cu=.42;const dx=d*abs(sin(crs*R))+d*.25,dy=d*abs(cos(crs*R))+d*.25;e.Dx+=dx;e.Dy+=dy;e.Tx+=dt;e.Ty+=dt;const tx=min(e.Tx,110),ty=min(e.Ty,110);
  e.xx+=2*kx*kx*min(e.Dx,900)*dx+2*cu*cu*.55*tx*dt;e.yy+=2*kx*kx*min(e.Dy,900)*dy+2*cu*cu*.55*ty*dt}
/* move the world on by dt hours (split into quarter hours) */
function step(v,dt){while(dt>1e-9&&!v.over){const l=v.flags.lha,q=v.flags.alt,h=min(dt,l>-8&&l<-3?.03:q<0&&q>-11?.08:.25);dt-=h;tick(v,h);if(v.flags.stop){v.flags.stop=false;break}}}
function tick(v,h){const e=v.est;sense(v);const day=sunAlt(v)>-6;
  if(v.lvl.auto){const lim=SAILS[v.sail].safe+(v.gear.canvas?10:0);if(v.sail>1&&v.w.spd>lim-1){v.sail--;say(v,'mate',{msg:'The mate shortens sail. The wind is getting up.'})}}
  const k=(.55+.45*v.rig/100)*(v.gear.copper?1.1:1)*(v.wx.squall>.5?.8:1);
  const s=sailing(v.course,v.w,v.sail,k);v.off=s.off;v.beat=s.beat;
  if(s.beat){if(!v.nextTack||v.t>v.nextTack){v.tack=-v.tack;v.nextTack=v.t+5}s.head=wrap360(v.w.from+v.tack*CLOSE)}
  v.head=s.head;v.speed=s.v;const d=s.v*h;
  /* the reckoning: what log, compass and the pilot's currents say */
  const c=stream(v.pos.lat,v.pos.lon),ce=stream(e.lat,e.lon),x=eddy(v.pos.lat,v.pos.lon,v.t,v.seed);
  const n=move(e,s.crs,d);e.lat=n.lat+ce.y*h/60;e.lon=wrap180(n.lon+ce.x*h/60/cos(n.lat*R));growDoubt(e,d,s.crs,h);
  /* the truth */
  const lee=s.beat?3.5:abs(s.off)<95?2:.5,tc=s.crs+v.compErr+(s.off>0?lee:-lee)*.6;
  const q=move(v.pos,tc,d*v.logErr);q.lat+=(c.y+x.y)*h/60;q.lon=wrap180(q.lon+(c.x+x.x)*h/60/cos(q.lat*R));
  v.t+=h;v.made+=d;v.stores-=h/24;v.rig=min(100,v.rig+h*.22);
  const danger=hazard(v,q);if(danger){aground(v,danger);return}
  v.pos=q;
  const tl=v.track[v.track.length-1];if(v.t-tl[2]>=2)v.track.push([v.pos.lat,v.pos.lon,v.t]);const pl=v.plot[v.plot.length-1];if(v.t-pl[2]>=2)v.plot.push([e.lat,e.lon,v.t]);
  /* too much canvas */
  const safe=SAILS[v.sail].safe+(v.gear.canvas?10:0);if(v.w.spd>safe){const x2=(v.w.spd-safe)/10;v.rig=max(12,v.rig-x2*x2*5*h-x2*2.2*h);v.cargo=max(20,v.cargo-x2*.35*h);if(!v.flags.strain||v.t-v.flags.strain>10){v.flags.strain=v.t;say(v,'strain',{msg:'Too much sail for this wind. Canvas is splitting aloft.',stop:true})}}
  if(v.w.spd>38)v.cargo=max(20,v.cargo-.12*h);
  bells(v);lookout(v,day,h);
  if(v.stores<0&&!v.flags.dry){v.flags.dry=true;say(v,'stores',{msg:'The last cask is broached. The crew goes on short rations.',stop:true})}
  if(v.stores<-9)finish(v,'rescued')}
function hazard(v,q){if(isLand(q.lat,q.lon)){const p=peakAt(q.lat,q.lon);return{n:p.name||'an unknown shore',land:true}}for(const r of REEFS)if(rhumb(q,r).d<r.r*.55)return{n:r.n,reef:r};return null}
function aground(v,g){v.hull-=34;v.cargo=max(20,v.cargo-12);v.t+=30;v.stores-=1.25;v.speed=0;
  if(v.hull<=0){v.wreck=g.n;finish(v,'wreck');return}
  /* kedged off: put her back in open water */
  let best=null;for(let r=6;r<30&&!best;r+=3)for(let a=0;a<360;a+=20){const p=move(v.pos,a,r);const s=shore(p.lat,p.lon,8);if(!isLand(p.lat,p.lon)&&(!s||s.d>4.5)&&REEFS.every(q=>rhumb(p,q).d>q.r+1)){best=p;break}}
  if(best)v.pos=best;v.sail=0;fixAt(v,v.pos,3);say(v,'aground',{msg:'She struck on '+g.n+'. It took thirty hours and every boat to haul her off. Hull '+Math.round(v.hull)+' of 100.',stop:true,name:g.n})}
/* the ship's day: noon, dusk and dawn are when a navigator works */
function bells(v){const a=sunNow(v),pa=v.flags.alt,pl=v.flags.lha;v.flags.alt=a.alt;v.flags.lha=a.lha;
  if(pl<-3.6&&a.lha>=-3.6&&a.lha<20)say(v,'noon',{stop:true});
  if(pa>-3.5&&a.alt<=-3.5)say(v,'dusk',{stop:true});
  if(pa<-9.5&&a.alt>=-9.5)say(v,'dawn',{stop:true});
  if(pl<0&&a.lha>=0&&a.lha<30){v.day=(v.day||0)+1}
  if(pa<0&&a.alt>=0)say(v,'sunrise',{});if(pa>0&&a.alt<=0){say(v,'sunset',{});signs(v)}}
function signs(v){const s=shore(v.pos.lat,v.pos.lon,95);if(s&&s.d>9&&v.t>40&&roll(v)<.8&&v.wx.fog<.3){const b=wrap360(s.brg+gauss(()=>roll(v))*9);say(v,'birds',{brg:b,msg:'Terns are flying home for the night toward the '+pointName(b)+'. Land lies that way, less than a hundred miles off.'})}}
function lookout(v,day,h){
  const s=shore(v.pos.lat,v.pos.lon,48);
  if(s){const p=peakAt(s.lat,s.lon),r=sightRange(v,p.h);const key=p.name||('land'+Math.round(s.lat)+','+Math.round(s.lon));
    if(s.d<r){const last=v.seen[key];if(last===undefined||v.t-last>60){v.seen[key]=v.t;const est={lat:v.est.lat,lon:v.est.lon},err=rhumb(est,v.pos).d;const home=rhumb(s,v.dest).d<45;if(home&&!v.landfall&&v.t>12){v.landfall={err:v.chrono?err:abs(est.lat-v.pos.lat)*60,full:err,t:v.t}}
        if(v.t>8||s.d<6){if(p.name)fixAt(v,v.pos,2.5+s.d*.08);say(v,'land',{name:p.name,brg:s.brg,d:s.d,err,home,stop:true,msg:(p.name?cap(p.name):'An unknown shore')+(/^the .*[^s]s( |$)/i.test(p.name||'')?' bear ':' bears ')+pointName(s.brg)+', about '+Math.max(1,Math.round(s.d))+' miles.'})}else v.seen[key]=v.t}
      else v.seen[key]=max(last,v.t-40)}
    if(s.d<3.2&&v.speed>1){const ahead=abs(wrap180(s.brg-v.course))<75;if(ahead&&(!v.flags.close||v.t-v.flags.close>3)){v.flags.close=v.t;say(v,'breakers',{msg:'Breakers! '+(p.name?cap(p.name):'The shore')+' is '+(s.d<1.5?'close aboard':'three miles off')+', bearing '+pointName(s.brg)+'.',brg:s.brg,stop:true})}}}
  for(const q of REEFS){const x=rhumb(v.pos,q);if(x.d<q.r+(day&&v.wx.fog<.4?5:1)&&(!v.flags[q.n]||v.t-v.flags[q.n]>12)){v.flags[q.n]=v.t;const b=rhumb(v.pos,q).crs;say(v,'breakers',{msg:'White water '+pointName(b)+'! That is '+q.n+'.',brg:b,stop:true});fixAt(v,v.pos,5)}}
  /* a passing sail trades longitudes */
  if(day&&v.wx.fog<.3&&v.t>30&&(!v.flags.sail||v.t-v.flags.sail>150)&&roll(v)<.0044*h){v.flags.sail=v.t;const lon=v.pos.lon+gauss(()=>roll(v))*12/60/cos(v.pos.lat*R);say(v,'sail',{lon,stop:true,msg:''})}
  const m=rhumb(v.pos,v.dest).d;if(m<7||(m<14&&s&&s.d<6&&rhumb(s,v.dest).d<14))finish(v,'arrived')}
function fixAt(v,p,sd){const e=v.est;v.plot.push([e.lat,e.lon,v.t],[p.lat,p.lon,v.t]);e.lat=p.lat;e.lon=p.lon;e.xx=e.yy=sd*sd;e.xy=0;e.Dx=e.Dy=e.Tx=e.Ty=0}
/* ---- working a sight ---- */
const canUse=(v,name)=>{const jd=jdV(v),a=sextantAngle(v.pos.lat,v.pos.lon,name,jd);return a.app>8&&a.app<89.4};
/* which kind of answer this body gives right now */
function kindOf(v,name,az,lha){if(name==='Sun'){if(abs(lha)<9)return'noon';return v.chrono?'line':'none'}if(name==='Polaris')return'pole';if(v.chrono)return'line';const m=min(abs(wrap180(az)),abs(wrap180(az-180)));return m<14?'meridian':'none'}
function takeSight(v,name,read){const jd=jdV(v),tr=sextantAngle(v.pos.lat,v.pos.lon,name,jd),b=bodyPos(name,jd),e=v.est,errMin=(read-tr.read)*60;
  const app=read-DIP,rf=refr(app-.02),ho=app-rf+limb(name),kind=kindOf(v,name,tr.az,tr.lha);
  const out={name,read,ho,dip:DIP*60,refr:rf*60,sd:limb(name)*60,kind,t:v.t,err:errMin,dec:b.dec,az:tr.az};
  if(kind==='none')return out;
  const so=(v.gear.vernier?1.6:v.lvl.obs)*1.1;
  if(kind==='line'){const c=altaz(e.lat,e.lon,b.ra,b.dec,jd);out.az=c.az;out.a=(ho-c.alt)*60;out.sigma=sqrt(so*so+1.5*1.5)}
  else{let lat;if(kind==='noon'){const north=wrap180(tr.az)>-90&&wrap180(tr.az)<90;lat=north?b.dec-(90-ho):b.dec+(90-ho);out.sigma=sqrt(so*so+1)}
    else{/* local time is known from the last noon, so the star's hour angle is too */const H=tr.lha*R;let f=e.lat;for(let i=0;i<8;i++){const g=x=>Math.asin(clamp(sin(x*R)*sin(b.dec*R)+cos(x*R)*cos(b.dec*R)*cos(H),-1,1))*DEG;const y=g(f),dy=(g(f+.05)-y)/.05;f-=clamp((y-ho)/(abs(dy)<.2?(dy<0?-.2:.2):dy),-8,8)}lat=f;out.sigma=sqrt(so*so+(kind==='pole'?1.5:4))}
    out.lat=lat;out.az=lat>e.lat?0:180;out.a=abs(lat-e.lat)*60}
  const ux=sin(out.az*R),uy=cos(out.az*R),S=e.xx*ux*ux+2*e.xy*ux*uy+e.yy*uy*uy;out.expect=sqrt(S+out.sigma*out.sigma);out.odd=abs(out.a)>3.6*out.expect&&abs(out.a)>14;return out}
/* rule the line on the chart and pull the reckoning toward it */
function applySight(v,s){const e=v.est,ux=sin(s.az*R),uy=cos(s.az*R),S=e.xx*ux*ux+2*e.xy*ux*uy+e.yy*uy*uy+s.sigma*s.sigma,kx=(e.xx*ux+e.xy*uy)/S,ky=(e.xy*ux+e.yy*uy)/S;
  const at={lat:e.lat+s.a*uy/60,lon:wrap180(e.lon+s.a*ux/60/cos(e.lat*R))};s.at=at;v.lines.push({lat:at.lat,lon:at.lon,az:s.az,t:v.t,name:s.name,kind:s.kind,from:v.made});
  const mx=kx*s.a,my=ky*s.a;const before={lat:e.lat,lon:e.lon};
  if(v.lvl.id!=='hard'){v.plot.push([e.lat,e.lon,v.t]);e.lat+=my/60;e.lon=wrap180(e.lon+mx/60/cos(e.lat*R));v.plot.push([e.lat,e.lon,v.t])}
  const a=e.xx-kx*(ux*e.xx+uy*e.xy),b=e.xy-kx*(ux*e.xy+uy*e.yy),c=e.yy-ky*(ux*e.xy+uy*e.yy);e.xx=max(a,.6);e.xy=b;e.yy=max(c,.6);
  if(abs(uy)>.6){e.Dy=0;e.Ty=0}if(abs(ux)>.6){e.Dx=0;e.Tx=0}
  s.shift={x:mx,y:my};s.before=before;v.sights.push({name:s.name,kind:s.kind,err:s.err,t:v.t});if(s.kind==='noon')v.lastNoon=s.lat;return s}
function applyLongitude(v,lon,sd){const e=v.est,a=wrap180(lon-e.lon)*60*cos(e.lat*R);applySight(v,{name:'Hail',kind:'hail',az:a>=0?90:270,a:abs(a),sigma:sd,err:0});v.sights.pop()}
function setMark(v,p){const e=v.est;v.plot.push([e.lat,e.lon,v.t],[p.lat,p.lon,v.t]);e.lat=p.lat;e.lon=wrap180(p.lon)}
/* the ring of doubt: half axes (95%) and the bearing of the long one */
function doubt(e){const tr=(e.xx+e.yy)/2,df=(e.xx-e.yy)/2,q=sqrt(df*df+e.xy*e.xy),l1=tr+q,l2=max(.3,tr-q);return{a:2.45*sqrt(l1),b:2.45*sqrt(l2),dir:Math.atan2(l1-e.yy||1e-9,e.xy||1e-9)*0+(.5*Math.atan2(2*e.xy,e.xx-e.yy))}} // dir: angle from east toward north
function insideDoubt(v){const e=v.est,o=offset(e,v.pos),det=e.xx*e.yy-e.xy*e.xy;return(e.yy*o.x*o.x-2*e.xy*o.x*o.y+e.xx*o.y*o.y)/det<5.99}
/* is there land or a known reef inside the ring of doubt? used for the mate's warning at night */
function landInDoubt(v){const e=v.est,g=doubt(e),ca=cos(g.dir),sa=sin(g.dir);for(let i=0;i<28;i++){const t=i/28*TAU,k=i%2?1:.55,x=(g.a*cos(t)*ca-g.b*sin(t)*sa)*k,y=(g.a*cos(t)*sa+g.b*sin(t)*ca)*k,la=e.lat+y/60,lo=wrap180(e.lon+x/60/cos(e.lat*R));if(isLand(la,lo))return true;const s=shore(la,lo,9);if(s)return true}return false}
/* bright stars worth shooting now, best first */
function starList(v){const jd=jdV(v),out=[];for(const n in NAV){const s=NAV[n];if(s[2]>2.3)continue;const a=altaz(v.pos.lat,v.pos.lon,s[0],s[1],jd);if(a.alt<12||a.alt>78)continue;const k=kindOf(v,n,a.az,a.lha);out.push({name:n,alt:a.alt,az:a.az,mag:s[2],kind:k})}
  const e=v.est,sc=o=>{if(o.kind==='none')return-9;const ux=sin(o.az*R),uy=cos(o.az*R),S=o.kind==='line'?e.xx*ux*ux+2*e.xy*ux*uy+e.yy*uy*uy:e.yy;return Math.log(S+1)-o.mag*.25-(o.kind==='meridian'?.5:0)};out.forEach(o=>o.score=sc(o));return out.sort((a,b)=>b.score-a.score)}
function finish(v,how){if(v.over)return;v.over=how;v.track.push([v.pos.lat,v.pos.lon,v.t]);v.plot.push([v.est.lat,v.est.lon,v.t]);const days=v.t/24,r=v.route;const sg=v.sights.filter(s=>s.kind!=='hail'),avg=sg.length?sg.reduce((a,s)=>a+abs(s.err),0)/sg.length:null;
  const out={how,days,avg,sights:sg.length,landfall:v.landfall?v.landfall.err:null,cargo:v.cargo,hull:v.hull};
  if(how==='arrived'){out.base=Math.round(r.pay*v.cargo/100);out.time=Math.round(r.pay*clamp((r.par-days)/r.par,-.35,.35));out.fall=out.landfall===null?0:out.landfall<8?Math.round(r.pay*.25):out.landfall<20?Math.round(r.pay*.1):0;out.total=max(20,out.base+out.time+out.fall);out.stars=1+(days<=r.par*1.12?1:0)+((avg!==null&&avg<=3)?1:0)}
  else{out.total=how==='rescued'?Math.round(r.pay*.25):0;out.stars=0}v.result=out;say(v,'over',{how,stop:true})}
/* ---- words ---- */
const cap=s=>s[0].toUpperCase()+s.slice(1);
const POINTS=['north','north-north-east','north-east','east-north-east','east','east-south-east','south-east','south-south-east','south','south-south-west','south-west','west-south-west','west','west-north-west','north-west','north-north-west'];
const PTS=['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSW','SW','WSW','W','WNW','NW','NNW'];
const pointName=a=>POINTS[Math.round(wrap360(a)/22.5)%16],pointShort=a=>PTS[Math.round(wrap360(a)/22.5)%16];
function fmtDM(x,pos,neg,step){let m=Math.round(abs(x)*60/(step||1))*(step||1);return Math.floor(m/60)+'° '+String(Math.floor(m%60)).padStart(2,'0')+'′ '+(x>=0?pos:neg)}
function fmtLat(x,s){return fmtDM(x,'N','S',s)}function fmtLon(x,s){return fmtDM(wrap180(x),'E','W',s)}
const fmtAng=x=>{const m=max(0,x*60);return Math.floor(m/60+1e-9)+'° '+(m%60).toFixed(1).padStart(4,'0')+'′'};
const windWord=k=>k<4?'Calm':k<9?'Light airs':k<15?'Gentle breeze':k<21?'Fresh breeze':k<28?'Strong breeze':k<36?'Near gale':k<46?'Gale':'Storm';
const API={roll,R,DEG,TAU,clamp,lerp,smooth,wrap180,wrap360,rng,vn,h2,gauss,jdOf,dateOf,MONTHS,gmst,sun,moon,NAV,bodyPos,altaz,refr,EYE,DIP,SD,limb,sextantAngle,LAND,isLand,shore,move,rhumb,offset,PEAKS,peakAt,wind,weather,stream,eddy,SAILS,CLOSE,sailing,polar,PORTS,REEFS,ROUTES,GEAR,LEVELS,makeRoute,newVoyage,jdV,monthOf,sense,sunNow,sunAlt,sunLha,shipHour,night,sightRange,moonLight,step,fixAt,canUse,kindOf,takeSight,applySight,applyLongitude,setMark,doubt,insideDoubt,landInDoubt,starList,finish,pointName,pointShort,fmtLat,fmtLon,fmtAng,windWord,cap};
if(typeof module!=='undefined')module.exports=API;else root.NSCore=API;
})(typeof window!=='undefined'?window:globalThis);

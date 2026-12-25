// Packs coastlines (Natural Earth 1:10m via world-atlas, public domain) and stars (d3-celestial stars.6, BSD)
// into parts/15-data.js. Run: node tools/pack-data.js <folder with node_modules>
const fs=require('fs'),path=require('path');
const DL=process.argv[2]||'/home/claude/dl';
const topo=JSON.parse(fs.readFileSync(DL+'/node_modules/world-atlas/land-10m.json'));
const {scale,translate}=topo.transform;
const arcs=topo.arcs.map(a=>{let x=0,y=0;return a.map(p=>{x+=p[0];y+=p[1];return[x*scale[0]+translate[0],y*scale[1]+translate[1]]})});
const ring=idx=>{const r=[];idx.forEach(i=>{let a=i<0?arcs[~i].slice().reverse():arcs[i];if(r.length)a=a.slice(1);r.push(...a)});return r};
const rings=[];
topo.objects.land.geometries.forEach(g=>{(g.type==='Polygon'?[g.arcs]:g.arcs).forEach(poly=>poly.forEach((r,i)=>{if(i===0)rings.push(ring(r))}))});
// rings that cross the antimeridian: unwrap, then keep one copy on each side
for(let i=0,n=rings.length;i<n;i++){const r=rings[i];let j=false;for(let k=1;k<r.length;k++)if(Math.abs(r[k][0]-r[k-1][0])>180)j=true;if(!j)continue;let o=0;const u=r.map((p,k)=>{if(k){const d=p[0]-r[k-1][0];if(d>180)o-=360;else if(d<-180)o+=360}return[p[0]+o,p[1]]});if(Math.abs(u[0][0]-u[u.length-1][0])>1){console.log('open ring',u.length);continue}rings[i]=u;const mx=Math.max(...u.map(p=>p[0]));rings.push(u.map(p=>[p[0]+(mx>180?-360:360),p[1]]))}
const area=r=>{let s=0;for(let i=0,j=r.length-1;i<r.length;j=i++)s+=(r[j][0]-r[i][0])*(r[j][1]+r[i][1]);return Math.abs(s/2)};
function dp(pts,tol){ // Douglas-Peucker on an open line
  const keep=new Uint8Array(pts.length);keep[0]=keep[pts.length-1]=1;const st=[[0,pts.length-1]];
  while(st.length){const[a,b]=st.pop();let m=0,mi=-1;const A=pts[a],B=pts[b],k=Math.cos((A[1]+B[1])/2*Math.PI/180);
    const dx=(B[0]-A[0])*k,dy=B[1]-A[1],L=dx*dx+dy*dy;
    for(let i=a+1;i<b;i++){const px=(pts[i][0]-A[0])*k,py=pts[i][1]-A[1];let t=L?Math.max(0,Math.min(1,(px*dx+py*dy)/L)):0;const d=Math.hypot(px-t*dx,py-t*dy);if(d>m){m=d;mi=i}}
    if(m>tol){keep[mi]=1;st.push([a,mi],[mi,b])}}
  return pts.filter((_,i)=>keep[i])}
// places the routes pass close to: more detail and smaller islands kept
const FOCUS=[[-16.9,32.7,3],[-9.4,38.6,3],[-15.9,28.3,4],[-5.7,-15.9,3],[18.4,-34,3],[144.8,13.5,3],[-99.9,16.8,3],[-3,43.4,3],[-70.8,42.3,3],[106,-6,5],[113.8,-28.7,2],[122,13,5],[120.6,14.5,3],[-6.3,36.5,3],[-14.4,-7.9,2],[-25,38,6],[-64.7,32.3,2],[-157,20.5,5],[57.5,-20.2,3],[105.6,-10.5,2],[77.5,-38,2],[-59.9,43.9,1]];
const nearF=(x,y)=>FOCUS.some(f=>Math.hypot(x-f[0],y-f[1])<f[2]);
let out=[],np=0,kept=0;
for(const r of rings){
  const a=area(r);let lo=90,hi=-90,cx=0,cy=0;r.forEach(p=>{lo=Math.min(lo,p[1]);hi=Math.max(hi,p[1]);cx+=p[0];cy+=p[1]});cx/=r.length;cy/=r.length;
  if(lo>72||hi<-60)continue;
  if(cx>-16.62&&cx<-16.4&&cy>32.3&&cy<32.66)continue; // the Desertas: left out, they lie exactly on the line the first voyage is told to run
  if(cx>-16.72&&cx<-16.6&&cy>32.6&&cy<32.76&&a<.01)continue;
  const f=nearF(cx,cy);
  if(a<(f?0.0006:Math.abs(cy)>55?0.12:0.012))continue;
  // split ring at farthest point so DP works on a closed ring; finer tolerance near focus
  const segs=[];let cur=[],cf=null;const pts=r.slice(0,-1);
  let far=0,fd=0;pts.forEach((p,i)=>{const d=Math.hypot(p[0]-pts[0][0],p[1]-pts[0][1]);if(d>fd){fd=d;far=i}});
  const tolAt=p=>nearF(p[0],p[1])?0.012:Math.abs(p[1])>55?0.16:0.075;
  const halves=[pts.slice(0,far+1),pts.slice(far).concat([pts[0]])];let s=[];
  for(const h of halves){ // chunks by tolerance
    let i=0;while(i<h.length-1){const t=tolAt(h[i]);let j=i+1;while(j<h.length-1&&tolAt(h[j])===t)j++;const q=dp(h.slice(i,j+1),Math.min(t,Math.max(.006,Math.sqrt(a)*.06)));s.push(...q.slice(0,-1));i=j}}
  if(s.length<3)continue;
  out.push(s);np+=s.length;kept++;
}
out.sort((a,b)=>b.length-a.length);
const Q=16384/90; // 0.0055 deg
const bytes=[];const vi=n=>{n=n<0?-n*2-1:n*2;while(n>127){bytes.push(n&127|128);n>>=7}bytes.push(n)};
vi(out.length);for(const r of out){vi(r.length);let x=0,y=0;for(const p of r){const a=Math.round(p[0]*Q),b=Math.round(p[1]*Q);vi(a-x);vi(b-y);x=a;y=b}}
const coast=Buffer.from(bytes).toString('base64');
console.log('rings',kept,'points',np,'coast b64',coast.length);
// ---- stars, precessed from J2000 to 1785 (IAU 1976 angles)
const st=JSON.parse(fs.readFileSync(DL+'/node_modules/d3-celestial/data/stars.6.json')).features;
const nm=JSON.parse(fs.readFileSync(DL+'/node_modules/d3-celestial/data/starnames.json'));
const R=Math.PI/180,T=-2.15; // centuries from 2000 to 1785
const as=R/3600,ze=(2306.2181*T+.30188*T*T+.017998*T**3)*as,z=(2306.2181*T+1.09468*T*T+.018203*T**3)*as,th=(2004.3109*T-.42665*T*T-.041833*T**3)*as;
function prec(ra,de){const A=Math.cos(de)*Math.sin(ra+ze),B=Math.cos(th)*Math.cos(de)*Math.cos(ra+ze)-Math.sin(th)*Math.sin(de),C=Math.sin(th)*Math.cos(de)*Math.cos(ra+ze)+Math.cos(th)*Math.sin(de);return[Math.atan2(A,B)+z,Math.asin(C)]}
const NAV={Polaris:11767,Sirius:32349,Canopus:30438,Arcturus:69673,Vega:91262,Capella:24608,Rigel:24436,Procyon:37279,Achernar:7588,Betelgeuse:27989,Hadar:68702,Altair:97649,Acrux:60718,Aldebaran:21421,Antares:80763,Spica:65474,Pollux:37826,Fomalhaut:113368,Deneb:102098,Mimosa:62434,Regulus:49669,'Rigil Kentaurus':71683,Dubhe:54061,Alkaid:67301,Kochab:72607,Alphard:46390,Alpheratz:677,Hamal:9884,Diphda:3419,Alioth:62956,Mirfak:15863,Nunki:92855,Peacock:100751,Rasalhague:86032,'Alnilam':26311,Bellatrix:25336,Elnath:25428,Adhara:33579,Suhail:44816,Miaplacidus:45238,Avior:41037,Denebola:57632,Gacrux:61084,Schedar:3179,Markab:113963,Enif:107315,Atria:82273,Shaula:85927,Alphecca:76267,Eltanin:87833,Ankaa:2081,Menkar:14135};
const byId={};const list=[];
st.forEach(f=>{const m=f.properties.mag;let ra=f.geometry.coordinates[0]*R,de=f.geometry.coordinates[1]*R;byId[f.id]={ra,de,m,bv:+f.properties.bv||0};});
const stars=[];
st.filter(f=>f.properties.mag<=5.4).forEach(f=>{const s=byId[f.id];stars.push([s,f.id])});
stars.sort((a,b)=>a[0].m-b[0].m);
const sb=[];stars.forEach(([s])=>{let[ra,de]=prec(s.ra,s.de);ra=((ra%(2*Math.PI))+2*Math.PI)%(2*Math.PI);
  const a=Math.round(ra/(2*Math.PI)*65535),d=Math.round((de/Math.PI+.5)*65535);sb.push(a&255,a>>8,d&255,d>>8,Math.max(0,Math.min(255,Math.round((s.m+2)*32))),Math.max(0,Math.min(255,Math.round((s.bv+.5)*96))))});
const sidx=stars.map(s=>s[1]);const nav={};for(const k in NAV){const i=sidx.indexOf(NAV[k]);if(i<0)console.log('missing',k);else{const s=byId[NAV[k]];let[ra,de]=prec(s.ra,s.de);nav[k]=[+(((ra/R)%360+360)%360).toFixed(4),+(de/R).toFixed(4),+s.m.toFixed(2)]}}
console.log('stars',stars.length,'Polaris 1785',nav.Polaris);
fs.writeFileSync(path.join(__dirname,'../parts/15-data.js'),`// Generated by tools/pack-data.js. Coast: Natural Earth 1:10m (public domain). Stars: d3-celestial/Hipparcos (BSD-3), precessed to 1785.\nconst NSData={Q:${Q},coast:"${coast}",stars:"${Buffer.from(sb).toString('base64')}",nav:${JSON.stringify(nav)}};\nif(typeof module!=='undefined')module.exports=NSData;else window.NSData=NSData;\n`);
console.log('data bytes',fs.statSync(path.join(__dirname,'../parts/15-data.js')).size);

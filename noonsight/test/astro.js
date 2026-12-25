// Checks the sky and the globe against known values. node test/astro.js
const C=require('../parts/20-core.js');let bad=0;const ok=(n,a,b,t)=>{const g=Math.abs(a-b)<=t;if(!g)bad++;console.log((g?'ok  ':'BAD ')+n,a.toFixed(4),'want',b,'+-',t)};
// 2024-06-20 20:51 UT solstice: dec 23.436; 2024-03-20 03:06 equinox dec 0
ok('solstice dec',C.sun(C.jdOf(2024,6,20,20.85)).dec,23.436,.01);ok('equinox dec',C.sun(C.jdOf(2024,3,20,3.1)).dec,0,.01);
// equation of time 3 Nov ~ +16.4 min: sun transits Greenwich at 11:43:35
let s=C.sun(C.jdOf(2024,11,3,11.7265));ok('eq of time LHA',C.altaz(51,0,s.ra,s.dec,C.jdOf(2024,11,3,11.7265)).lha,0,.06);
// Sirius transit altitude at Greenwich: 90-51.4772-16.72 (J2000 dec), 1785 dec -16.43
ok('Sirius dec 1785',C.NAV.Sirius[1],-16.49,.03);ok('Polaris gap 1785 (min)',(90-C.NAV.Polaris[1])*60,110,2);
// full moon 2024-10-17 11:26, new moon 2024-10-02 18:49
ok('full moon',C.moon(C.jdOf(2024,10,17,11.4)).lit,1,.01);ok('new moon',C.moon(C.jdOf(2024,10,2,18.8)).lit,0,.01);
ok('julian day 1785-03-03',C.jdOf(1785,3,3,0),2373079.5,.001);
const d=C.dateOf(C.jdOf(1785,3,3,5));ok('date back',d.y*10000+d.m*100+d.d,17850303,0);
ok('Lisbon-Funchal nm',C.rhumb(C.PORTS.lisbon,C.PORTS.funchal).d,510,25);
for(const[n,la,lo,l]of[['Madeira',32.74,-17,1],['St Helena',-15.96,-5.7,1],['Guam',13.45,144.77,1],['Sahara',23,5,1],['mid Atlantic',35,-40,0],['Porto Santo',33.06,-16.35,1],['Ascension',-7.94,-14.36,1],['St Paul',-38.72,77.53,1],['Rota',14.15,145.2,1],['Java',-7,107,1],['Sunda',-6.84,104.95,0],['Desertas dropped',32.53,-16.51,0],['Sable',43.93,-59.9,1],['Christmas',-10.48,105.63,1],['Bermuda',32.3,-64.77,1]])ok('land '+n,+C.isLand(la,lo),l,0);
for(const k in C.PORTS){const p=C.PORTS[k],s=C.shore(p.lat,p.lon,40);if(C.isLand(p.lat,p.lon)||!s){bad++;console.log('BAD port',k,C.isLand(p.lat,p.lon),s)}else console.log('port',k,'shore',s.d.toFixed(1),'nm',C.pointShort(s.brg),C.peakAt(s.lat,s.lon).name)}
// a perfect sight must give back the true latitude / a line through the true position
const v=C.newVoyage(C.ROUTES[0],{seed:3});while(C.sunLha(v)<-.4)C.step(v,.05);
{const r=C.sextantAngle(v.pos.lat,v.pos.lon,'Sun',C.jdV(v));console.log('Sun az',r.az.toFixed(1),'lha',r.lha.toFixed(2),'read',C.fmtAng(r.read));const t=C.takeSight(v,'Sun',r.read);ok('noon latitude (min off)',(t.lat-v.pos.lat)*60,0,3)}
const w=C.newVoyage(C.ROUTES[4],{seed:3});C.step(w,12);C.step(w,2);for(const n of['Sun','Sirius','Canopus','Achernar','Fomalhaut']){const r=C.sextantAngle(w.pos.lat,w.pos.lon,n,C.jdV(w));if(r.alt<10)continue;const t=C.takeSight(w,n,r.read),o=C.offset(w.est,w.pos),along=o.x*Math.sin(t.az*C.R)+o.y*Math.cos(t.az*C.R);ok('line '+n+' '+t.kind,t.a,along,.8)}
console.log(bad?bad+' BAD':'all good');process.exit(bad?1:0);

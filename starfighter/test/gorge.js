// looks at the gorge by itself: run after a mission has started
G.co=null; G.side=[]; PROPS.length=0; BELTS.length=0; fieldSetup(null); for(const s of SHIPS) s.gone=true; ES.length=0; bgSetup([]);
speed(300,.7,true); weave(0); look(4,1,.9); VIEW.yaw=4*DEG;
const curve=(i)=>[ (Math.sin(i*.62)*.75+Math.sin(i*.27+1)*.5)/1050, Math.sin(i*.41)*.25 ];
trkStart({ at: 200, curve, inside:(x,y,m)=>y>-60+m&&(y>95||Math.abs(x)<60-m), place:(g,i)=>{ const L=[scenery('gorge'+(i%4),g.F,{bend:g.b,p:'rock',rext:[10/(130*.055),.12,0,0],wmid:g.mid})]; if(i%3===1){ const F=bendF(g.F,g.b,60); L.push(scenery('arch'+((i/3|0)%3),F,{p:'rock',rext:[1.4,.10,0,0]})); } if(i%4===2){ const F=bendF(g.F,g.b,90); L.push(scenery('needle'+(i%3),{p:fpt(F,(i%8<4?-1:1)*42,0,0),x:F.x,y:F.y,z:F.z},{p:'rock',rext:[1.4,.1,0,0]})); } if(i%5===3){ const F=bendF(g.F,g.b,40); L.push(scenery('rig',{p:fpt(F,64,6,0),x:F.x,y:F.y,z:F.z},{})); } return L; } });
JSON.stringify({segs:TRK.segs.length})

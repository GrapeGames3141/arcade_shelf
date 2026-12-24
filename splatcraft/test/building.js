/* Building the way a person does it, by looking: floors, walls, doorways, windows, stone, a second storey, a door, and roofs that choose the side over the room.
   node test/rules.js test/building.js */
let badAll = 0;
{
world(1337); G.mode='build'; at(-2.4,-28.6,5); let bx=0,bz=0,bs=1e9; for(let k=0;k<900;k++){const x=G.P.x+(h01(k,1,1)-.5)*50,z=G.P.z+(h01(k,2,1)-.5)*50;const o=G.gen.mkInfo(),H=(a,b)=>G.gen.surface(x+a,z+b,o).h,h=H(0,0);if(h<2)continue;let s=0;for(const [a,b] of [[4,0],[-4,0],[0,4],[0,-4]])s+=Math.abs(H(a,b)-h);if(s<bs){bs=s;bx=Math.round(x);bz=Math.round(z)}} at(bx,bz,5);
const f=floorBelow(bx,60,bz,124)+.3, P=G.P; P.fly=true;
const look=(x,y,z)=>{const dx=x-P.x,dz=z-P.z;P.yaw=Math.atan2(dx,dz);P.pitch=Math.atan2(y-(P.y+1.62),hyp2(dx,dz))}, show=g=>g?[+(g.x-bx).toFixed(2),+(g.y-f).toFixed(2),+(g.z-bz).toFixed(2),Math.round(((g.yaw%(PI*2)+PI*2)%(PI*2))/PI*180),g.snapped?1:0,g.ok?1:0]:'none';
let bad=0; const want=(nm,g,x,y,z,ax)=>{const ok=g&&g.snapped&&hyp3(g.x-bx-x,g.y-f-y,g.z-bz-z)<.12&&(ax===undefined||Math.abs(Math.sin(g.yaw-ax))<.05);if(!ok)bad++;console.log((ok?'ok    ':'WRONG ')+nm,JSON.stringify(show(g)),ok?'':'wanted '+[x,y,z].join(' '))};
// the first floor by hand, then three more by looking just past the edge of the last one
addPiece('floor',bx+1,f,bz+1,0); P.y=f; P.x=bx+1;P.z=bz+1; buildMenu({kind:'piece',key:'floor',rot:0});
look(bx-1,f,bz+1); aimBuild(); want('floor to the west',G.build.ghost,-1,0,1); addPiece('floor',bx-1,f,bz+1,0); look(bx+1,f,bz-1); aimBuild(); want('floor to the south',G.build.ghost,1,0,-1); addPiece('floor',bx+1,f,bz-1,0); P.x=bx-1;P.z=bz+1; look(bx-1,f,bz-1); aimBuild(); want('the last corner',G.build.ghost,-1,0,-1); addPiece('floor',bx-1,f,bz-1,0);
// walls from inside: stand in the middle and look at the edge
P.x=bx;P.z=bz; for(const key of ['wall','doorway','window','stonewall']){buildMenu({kind:'piece',key,rot:0}); for(let q=0;q<4;q++)for(const s of [-1,1]){const a=q*PI/2,dx=Math.round(Math.sin(a)),dz=Math.round(Math.cos(a)),x=dx*2+dz*s,z=dz*2-dx*s; P.x=bx+dz*s*.6-dx*.3;P.z=bz-dx*s*.6-dz*.3; look(bx+x*.97,f+.12,bz+z*.97); aimBuild(); want(key+' inside '+q+s,G.build.ghost,x,0,z,a)}}
// and from outside, looking at the foot of the wall to be
buildMenu({kind:'piece',key:'wall',rot:0}); for(let q=0;q<4;q++)for(const s of [-1,1]){const a=q*PI/2,dx=Math.round(Math.sin(a)),dz=Math.round(Math.cos(a)),x=dx*2+dz*s,z=dz*2-dx*s; P.x=bx+x+dx*3;P.z=bz+z+dz*3; look(bx+x*.99,f+.08,bz+z*.99); aimBuild(); want('wall outside '+q+s,G.build.ghost,x,0,z,a); }
// second storey: a wall on a wall
addPiece('wall',bx+1,f,bz+2,0); P.x=bx+1;P.z=bz+5; look(bx+1,f+1.95,bz+2.05); aimBuild(); want('wall on a wall',G.build.ghost,1,2,2,0);
// a door in its doorway
addPiece('doorway',bx-1,f,bz+2,0); buildMenu({kind:'piece',key:'door',rot:0}); P.x=bx-1;P.z=bz+4.6; look(bx-1.7,f+1.1,bz+2.05); aimBuild(); want('door in the doorway',G.build.ghost,-1,.02,2);
badAll+=bad;
}
{
world(1337); G.mode='build'; at(-2.4,-28.6,5); let bx=0,bz=0,bs=1e9; for(let k=0;k<900;k++){const x=G.P.x+(h01(k,1,1)-.5)*50,z=G.P.z+(h01(k,2,1)-.5)*50;const o=G.gen.mkInfo(),H=(a,b)=>G.gen.surface(x+a,z+b,o).h,h=H(0,0);if(h<2)continue;let s=0;for(const [a,b] of [[4,0],[-4,0],[0,4],[0,-4]])s+=Math.abs(H(a,b)-h);if(s<bs){bs=s;bx=Math.round(x);bz=Math.round(z)}} at(bx,bz,5);
const f=floorBelow(bx,60,bz,124)+.3; for(const x of [-1,1])for(const z of [-1,1])addPiece('floor',bx+x,f,bz+z,0);
for(const x of [-1,1]){addPiece('wall',bx+x,f,bz+2,0);addPiece('wall',bx+x,f,bz-2,0);} for(const z of [-1,1]){addPiece('wall',bx+2,f,bz+z,PI/2);addPiece('wall',bx-2,f,bz+z,PI/2);}
let bad=0; buildMenu({kind:'piece',key:'roof'});
for(const [nm,dist] of [['outside',5.2],['inside',.6]]) for(let q=0;q<4;q++){const a=q*PI/2,dx=Math.sin(a),dz=Math.cos(a),wx=bx+dx*2-dz*1,wz=bz+dz*2+dx*1; const P=G.P; if(nm==='outside'){P.x=wx+dx*(dist);P.z=wz+dz*(dist);}else{P.x=wx-dx*2.6;P.z=wz-dz*2.6;} P.y=f; P.fly=true; const ty=f+1.93-(P.y+1.62); P.yaw=Math.atan2(wx-P.x,wz-P.z); P.pitch=Math.atan2(ty,hyp2(wx-P.x,wz-P.z)); aimBuild(); const g=G.build.ghost; const inside=g&&Math.abs(g.x-bx)<=1.05&&Math.abs(g.z-bz)<=1.05&&g.snapped; /* the eave is the +z end of the piece: it must point out of the house */ const e=g?turnP([0,0,1],g.yaw):[0,0,0]; const out=e[0]*dx+e[2]*dz>.9; if(!inside||!out)bad++; console.log(nm,'side',q,g?[+(g.x-bx).toFixed(2),+(g.y-f).toFixed(2),+(g.z-bz).toFixed(2),+g.yaw.toFixed(2),g.snapped]:'none',inside&&out?'ok':'WRONG'); }
G.build.rot=2; aimBuild(); console.log('turned by hand', +G.build.ghost.yaw.toFixed(2)); badAll+=bad;
}
console.log(badAll ? 'FAIL ' + badAll : 'PASS');

// ===== creature body plans. A plan is a handful of proportions plus flags; every species picks one =====
// L length, W width, H height, lg leg length, n legs (0, 2 or 4), nk neck, hd head, sn snout, tl tail segments
// flags: S sail, P plates, K tail spikes, H horns, F frill, T tusks, R trunk, A armour, W bat wings, B bird wings and beak, b stubby wings,
// N flippers, Y fur, Z boomerang head, U upright, X carries a spear
const FORMS={};
`amph L1.3 W.6 H.4 lg.22 n4 nk0 hd.34 sn.25 tl3 f:
eel L2.1 W.4 H.3 lg.08 n4 nk0 hd.3 sn.4 tl5 f:
bigamph L1.7 W.95 H.55 lg.28 n4 nk0 hd.55 sn.3 tl3 f:
boom L1.2 W.5 H.3 lg.18 n4 nk0 hd.28 sn.08 tl4 f:Z
reptile L1.5 W.55 H.45 lg.3 n4 nk.1 hd.3 sn.3 tl4 f:
lizard L1.1 W.4 H.3 lg.35 n4 nk0 hd.25 sn.25 tl5 f:
sail L1.8 W.6 H.55 lg.4 n4 nk.1 hd.3 sn.35 tl4 f:S
therap L1.8 W.85 H.75 lg.55 n4 nk.2 hd.4 sn.35 tl2 f:
dicyn L1.4 W.85 H.75 lg.45 n4 nk.1 hd.4 sn.2 tl1 f:T
cyn L1.4 W.5 H.5 lg.6 n4 nk.2 hd.3 sn.4 tl2 f:Y
croc L2.2 W.7 H.45 lg.28 n4 nk0 hd.4 sn.75 tl5 f:
raptor L1.2 W.35 H.5 lg.85 n2 nk.6 hd.25 sn.3 tl5 f:Y
theropod L1.9 W.65 H.8 lg1 n2 nk.6 hd.42 sn.55 tl5 f:
tyrant L2 W.85 H.95 lg1.05 n2 nk.5 hd.75 sn.6 tl5 f:
prosauro L1.9 W.75 H.8 lg.8 n4 nk1.2 hd.25 sn.3 tl5 f:
sauro L2.7 W1 H1 lg1 n4 nk2.3 hd.22 sn.22 tl6 f:
stego L2.1 W.85 H.85 lg.55 n4 nk.1 hd.22 sn.35 tl4 f:PK
cerat L2 W.95 H.85 lg.55 n4 nk.2 hd.6 sn.3 tl2 f:FH
anky L1.9 W1.1 H.6 lg.35 n4 nk0 hd.32 sn.25 tl3 f:AK
hadro L2 W.7 H.85 lg.85 n4 nk.6 hd.4 sn.55 tl5 f:
ptero L.8 W.28 H.3 lg.3 n2 nk.9 hd.3 sn.95 tl1 f:W
bird L.8 W.35 H.4 lg.45 n2 nk.4 hd.22 sn.3 tl1 f:B
bat L.6 W.25 H.25 lg.25 n2 nk0 hd.22 sn.15 tl0 f:WY
bigbird L1.2 W.5 H.8 lg1.2 n2 nk1 hd.35 sn.55 tl1 f:b
marine L2.4 W.6 H.5 lg0 n0 nk.9 hd.3 sn.7 tl3 f:N
whale L3 W.9 H.85 lg0 n0 nk0 hd.55 sn.5 tl3 f:N
mamsmall L.8 W.3 H.3 lg.28 n4 nk0 hd.26 sn.3 tl3 f:Y
mamdog L1.3 W.42 H.5 lg.65 n4 nk.2 hd.3 sn.45 tl3 f:Y
ungul L1.5 W.45 H.65 lg1 n4 nk.8 hd.3 sn.55 tl2 f:Y
bigung L2.1 W.95 H.9 lg.8 n4 nk.4 hd.45 sn.5 tl1 f:Y
elephant L2.1 W.95 H1 lg.9 n4 nk.1 hd.5 sn.3 tl1 f:TRY
primate L.8 W.3 H.4 lg.55 n4 nk0 hd.3 sn.2 tl5 f:Y
ape L.9 W.45 H.6 lg.7 n4 nk0 hd.32 sn.2 tl0 f:Y
human L.9 W.4 H.9 lg.95 n2 nk0 hd.3 sn.15 tl0 f:UY
sapdino L1.2 W.4 H.5 lg.85 n2 nk.5 hd.3 sn.3 tl5 f:UXY
sapparrot L.9 W.4 H.5 lg.6 n2 nk.3 hd.28 sn.25 tl1 f:UBX
sapcrow L.9 W.4 H.5 lg.6 n2 nk.3 hd.28 sn.25 tl1 f:UBX
sapeleph L2 W.95 H1 lg.9 n2 nk.1 hd.5 sn.3 tl1 f:URTXY`.split('\n').forEach(l=>{const w=l.split(' '),o={f:''};for(const t of w.slice(1)){if(t.startsWith('f:'))o.f=t.slice(2);else o[t.match(/^[a-z]+|^[A-Z]/)[0]]=+t.replace(/^[a-zA-Z]+/,'')}FORMS[w[0]]=o});
function speciesLook(s){const f=FORMS[s.form],h=hash2(s.idx*3.1,7.7),fur=f.f.includes('Y');let hue,sat=.46,lig=.36;
  if(s.water){hue=.55+h*.07;lig=.32}else if(s.diet==='H'){hue=.15+h*.17}else if(s.diet==='C'){hue=.015+h*.08;lig=.33}else if(s.diet==='I'){hue=.09+h*.13;lig=.4}else hue=.06+h*.14;
  if(fur){hue=.05+h*.07;sat=.36}if(s.hab==='desert'){lig+=.09;sat-=.08}else if(s.hab==='forest'&&!fur)lig-=.03;
  // skin: fur and feathers use the streaked material; bare skin gets one of four patterns, glossy for animals of wet places
  s.mat=fur||f.f.includes('B')||f.f.includes('b')?4:(s.hab==='swamp'||s.hab==='shore'||s.hab==='sea'||s.hab==='coast'?7:6)+Math.floor(hash2(s.idx*1.7,3.3)*4)*.25;
  if(f.f.includes('B')||f.f.includes('b')){hue=(hue+.4+h*.3)%1;sat=s.sap?.5:.34;lig=s.sap?lig:.4}
  if(s.T<12){lig+=.26;sat-=.2}else if(s.T>31&&!s.water)sat+=.08;
  s.col=hsl(hue,clamp(sat,.12,.8),clamp(lig,.18,.75));s.sc=.5+.1*s.size;s.f=f}
SP.forEach(speciesLook);
const FLAGC=[[.3,.6,.9],[.95,.55,.15],[.7,.35,.85],[.9,.25,.3],[.95,.85,.2],[.3,.8,.5]];  // clade colours
// Draws one creature standing at the origin and facing +Z. t time, ph gait phase, mv 0..1 how hard it is moving
function mCreature(s,t,ph,mv){const f=s.f,S=s.sc,fl=f.f,up=fl.includes('U'),sk=s.col,dk=mix3(sk,[0,0,0],.4),bl=mix3(sk,[.95,.9,.78],.5);
  const L=f.L*S,rz=L*.5,rx=f.W*S*.45,ry=f.H*S*.45,leg=f.lg*S*.95,fur=fl.includes('Y'),mat=s.mat,wing=fl.includes('W')||fl.includes('B');
  const air=s.fly?S*1.4+Math.sin(t*2+ph)*S*.1:0,yc=air+(f.n?leg+ry:ry+S*.1);
  const pit=up?1.3:f.n===2?.12:0,sw=Math.sin(ph),wag=Math.sin(t*2.4+ph*.5)*.18*(.4+mv);
  mPush();mT(0,Math.abs(Math.sin(ph))*mv*S*.05,0);
  // legs
  if(f.n>0){const stride=S*.35*(.3+mv*.7);for(let k=0;k<f.n;k++){const side=k%2?-1:1,fr=f.n===4?(k<2?1:-1):0,sg=mv>.03?Math.sin(ph+(k%2)*PI+(k<2&&f.n===4?PI*.5:0)):0;
      const hx=side*rx*.75,hy=yc-ry*.35,hz=fr*rz*.5-(up?0:rz*.05)*(f.n===2?1:0),fz=hz+sg*stride,fy=s.fly?yc-ry*.85-S*.12:Math.max(0,sg*S*.12),fx=side*(rx*.9+(f.lg<.3?S*.3:S*.02)),r=S*(.1+.015*s.size);
      const kx=(hx+fx)/2+side*(f.lg<.3?S*.18:S*.04),ky=(hy+fy)/2+(f.lg>=.3?S*.12:0),kz=(hz+fz)/2+(f.n===2?-S*.15:S*.05);
      limbT(hx,hy,hz,kx,ky,kz,r*1.45,sk,mat);limbT(kx,ky,kz,fx,fy,fz,r*1.1,sk,mat);Sp(r*1.12,r*1.12,r*1.12,kx,ky,kz,sk,mat);Sp(r*1.25,r*.6,r*1.7,fx,fy+r*.3,fz+r*.5,dk,0)}}
  // body, in a pitched frame so the head, neck and wings follow
  mPush();mT(0,yc,0);mRX(-pit);
  const fb=fur?1.1:1;Sp(rx*fb,ry*fb,rz*fb,0,0,0,sk,mat);Sp(rx*.8,ry*.6,rz*.9,0,-ry*.3,0,bl,0);
  if(fl.includes('S'))Sp(S*.035,S*.4,rz*.78,0,ry*.85,0,mix3(sk,[.9,.42,.25],.6),0);
  if(fl.includes('S'))for(let i=0;i<5;i++){const z=(i-2)*rz*.35,h=S*.42*(1-Math.abs(i-2)*.2);Cn(S*.07,h,0,ry*.7,z,mix3(sk,[.85,.3,.2],.55),5)}
  if(fl.includes('P'))for(let i=0;i<6;i++){const z=(i-2.5)*rz*.3,h=S*(.4-Math.abs(i-2.5)*.05);mPush();mT((i%2?1:-1)*S*.1,ry*.75,z);mRZ((i%2?1:-1)*.2);Cn(S*.17,h,0,0,0,mix3(sk,[.8,.5,.2],.4),0);mPop()}
  if(fl.includes('A'))for(let i=0;i<5;i++)Sp(rx*.62,ry*.35,rz*.17,((i%2)-.5)*rx*.5,ry*.65,(i-2)*rz*.38,dk,3);
  // neck and head
  const hr=f.hd*S*.5,nk=f.nk*S,na=f.nk>1.5?1.1:.55;let hx=0,hy=ry*.2,hz=rz*.92;
  if(nk>0){let py=ry*.2,pz=rz*.9;for(let i=1;i<=3;i++){const q=i/3,ny=ry*.2+Math.sin(na)*nk*q,nz=rz*.9+Math.cos(na)*nk*q;const nr=(rx*.52+S*.03)*Math.pow(.8,i-1);limbT(0,py,pz,0,ny,nz,nr,sk,mat);Sp(nr*.8,nr*.8,nr*.8,0,ny,nz,sk,mat);py=ny;pz=nz}hy=py;hz=pz}
  mPush();mT(0,hy,hz+hr*.3);mRX(nk>0?.4:0);
  Sp(hr*.9,hr*.8,hr,0,0,0,sk,mat);
  if(!fl.includes('B')||fl.includes('X')){const sr=hr*(s.diet==='H'?.68:.56);limbT(0,-hr*.12,hr*.45,0,-hr*.2,hr*.6+f.sn*S*.5,sr,sk,mat);Sp(sr*.78,sr*.7,sr*.78,0,-hr*.2,hr*.6+f.sn*S*.5,sk,mat)}
  else{mPush();mT(0,-hr*.1,hr*.8);mRX(PI/2);Cn(hr*.3,f.sn*S*.5,0,0,0,[.9,.7,.2],0);mPop()}
  for(const sd of[1,-1]){Sp(hr*.19,hr*.19,hr*.14,sd*hr*.68,hr*.27,hr*.4,[.95,.93,.8],5);Sp(hr*.11,hr*.12,hr*.1,sd*hr*.76,hr*.27,hr*.47,[.02,.02,.02],5)}
  if(s.diet==='C')for(let i=0;i<2;i++)Cn(S*.03,S*.08,(i?-1:1)*hr*.3,-hr*.25,hr*.6+f.sn*S*.3,[.96,.95,.88],0);
  if(fl.includes('H')){Cn(S*.07,S*.5,0,hr*.1,hr*.9+f.sn*S*.3,[.9,.88,.8],0);for(let i=0;i<2;i++){mPush();mT((i?-1:1)*hr*.6,hr*.5,hr*.1);mRZ((i?1:-1)*.2);mRX(.5);Cn(S*.07,S*.7,0,0,0,[.9,.88,.8],0);mPop()}}
  if(fl.includes('F')){mPush();mT(0,hr*.4,-hr*.3);mRX(-.7);Sp(hr*1.5,hr*.1,hr*1.3,0,0,0,mix3(sk,[.8,.3,.2],.5),0);mPop()}
  if(fl.includes('Z')){for(let i=0;i<2;i++){mPush();mT((i?-1:1)*hr*.8,0,-hr*.3);mRY((i?1:-1)*.7);Bx(hr*1.6,hr*.15,hr*.5,(i?-1:1)*hr*.7,0,0,sk,0);mPop()}}
  if(fl.includes('T'))for(let i=0;i<2;i++)limb((i?-1:1)*hr*.35,-hr*.4,hr*.7,(i?-1:1)*hr*.45,-hr*.9,hr*1.6+S*.2,S*.045,[.95,.93,.85],0);
  if(fl.includes('R')){let px=hr*.2,py=-hr*.2,pz=hr*.9;for(let i=0;i<4;i++){const q=i/4;limb(0,py,pz,0,py-hr*.55,pz+hr*.22,hr*.34*(1-q*.4),sk,mat);py-=hr*.55;pz+=hr*.22}}
  mPop();
  // wings
  if(wing){const fp=fl.includes('B'),flap=Math.sin(t*(s.fly||mv>.1?9:2)+ph)*(s.fly?.7:.12);
    for(let i=0;i<2;i++){const sd=i?-1:1;mPush();mT(sd*rx*.8,ry*.4,rz*.2);mRZ(sd*((s.fly?.3:-.1)+flap));
      if(fp){Sp(S*.9,S*.05,S*.3,sd*S*.9,0,0,mix3(sk,[1,1,1],.2),4)}else{mPush();mS(1,1,1);Sp(S*1.1,S*.03,S*.45,sd*S*1.05,0,0,mix3(sk,[.2,.15,.1],.4),0);limb(0,0,S*.1,sd*S*2.1,0,-S*.1,S*.04,sk,0);mPop()}mPop()}}
  if(fl.includes('b'))for(let i=0;i<2;i++){const sd=i?-1:1;Sp(S*.12,S*.04,S*.3,sd*rx*1.05,ry*.4,0,sk,4)}
  if(fl.includes('N'))for(let i=0;i<2;i++){const sd=i?-1:1;mPush();mT(sd*rx*.9,-ry*.3,rz*.3);mRZ(sd*(-.7+Math.sin(t*3+ph)*.3));Sp(S*.5,S*.05,S*.18,sd*S*.4,0,0,dk,0);mPop()}
  if(fl.includes('X')){limb(rx*.9,-ry*.1,rz*.5,rx*1.1,ry*1.8+S*.4,rz*.5,S*.035,[.45,.3,.15],0);Cn(S*.06,S*.22,rx*1.1,ry*1.8+S*.4,rz*.5,[.75,.76,.8],0)}
  mPop();
  // tail
  const tl=f.tl;if(tl>0){const base=up?-ry*.9:-rz*.92;let px=0,py=yc+(up?-ry*.9:0),pz=up?0:base,prev=null;
    for(let i=0;i<tl;i++){const q=i/tl,r=Math.min(rx,ry)*(tl<=2?.45:.86)*Math.pow(.78,i),len=(f.lg===0?.34:.3)*S*(1+f.L*.15),a=Math.sin(t*2.6+ph*.5+i*.7)*.14*(1+mv)*(i+1);
      const nx=px+Math.sin(a)*len,nz=pz-Math.cos(a)*len*(up?.3:1),ny=py+(up?-len*.7:(f.n===2?len*(.08-q*.25):-len*.04));
      const tr=Math.max(r,S*.03);limbT(px,py,pz,nx,ny,nz,tr,sk,mat);Sp(tr*.78,tr*.78,tr*.78,nx,ny,nz,sk,mat);px=nx;py=ny;pz=nz}
    if(fl.includes('K'))for(let i=0;i<3;i++)Cn(S*.07,S*.35,(i%2-.5)*S*.2,py,pz+(i-1)*S*.08,[.85,.82,.7],0);
    if(fl.includes('N')){mPush();mT(px,py,pz);mRY(PI);Cn(S*.45,S*.5,0,0,0,dk,0);mPop()}}
  mPop()}

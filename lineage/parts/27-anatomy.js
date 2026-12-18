// ===== anatomy: every species becomes a skeleton, soft parts that blend into one skin, and rigid extras =====
// Built once per species at unit size, standing at the origin and facing +Z (X is the animal's left).
// 28-skin.js turns the soft parts into a smooth mesh weighted to the bones; 29-pose.js moves the bones and draws the extras.
// Soft parts: t 0 ellipsoid {c,r,bas}, t 1 round cone {a,b,ra,rb}; k is how softly a part blends into the rest.
// Extras: a primitive (SPH, CONE, TAP, CYL) with a rest matrix, riding on one bone.
const SPRAWL={amph:1,eel:1,bigamph:1,boom:1,reptile:.85,lizard:.9,sail:.75,croc:.8,dicyn:.45,therap:.3};
const FLATHEAD={amph:1,eel:.5,bigamph:1,boom:1,croc:.8,lizard:.35,reptile:.35,sail:.25,marine:.25};
const vadd=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],vsub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],vmul=(a,k)=>[a[0]*k,a[1]*k,a[2]*k],
  vlen=a=>Math.hypot(a[0],a[1],a[2]),vnorm=a=>{const l=Math.hypot(a[0],a[1],a[2])||1;return[a[0]/l,a[1]/l,a[2]/l]},
  vcross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],vlerp=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
const BAS0=[[1,0,0],[0,1,0],[0,0,1]];
// bases are [X,Y,Z] unit columns. basisZ: Z along fw; basisY: Y along dir; basisX: X along dir
function basisZ(fw,up){const Z=vnorm(fw);let X=vcross(up||[0,1,0],Z);if(vlen(X)<1e-4)X=vcross([0,0,1],Z);X=vnorm(X);return[X,vcross(Z,X),Z]}
function basisY(dir){const Y=vnorm(dir);let X=vcross(Y,[0,0,1]);if(vlen(X)<1e-4)X=vcross(Y,[1,0,0]);X=vnorm(X);return[X,Y,vcross(X,Y)]}
function basisX(dir,up){const X=vnorm(dir);let Z=vcross(X,up||[0,1,0]);if(vlen(Z)<1e-4)Z=vcross(X,[0,0,1]);Z=vnorm(Z);return[X,vcross(Z,X),Z]}
// a basis turned about its own X axis by a (tilts Y and Z)
function basisRX(b,a){const c=Math.cos(a),s=Math.sin(a);return[b[0],vadd(vmul(b[1],c),vmul(b[2],s)),vadd(vmul(b[2],c),vmul(b[1],-s))]}
const bpt=(c,b,x,y,z)=>vadd(c,vadd(vadd(vmul(b[0],x),vmul(b[1],y)),vmul(b[2],z)));   // the point (x,y,z) of basis b placed at c
function amat(c,b,sx,sy,sz){return new Float32Array([b[0][0]*sx,b[0][1]*sx,b[0][2]*sx,0,b[1][0]*sy,b[1][1]*sy,b[1][2]*sy,0,b[2][0]*sz,b[2][1]*sz,b[2][2]*sz,0,c[0],c[1],c[2],1])}
function amatAB(a,b,r){const d=vsub(b,a);return amat(a,basisY(d),r,vlen(d)||1e-3,r)}   // a cone or taper whose axis runs from a to b

function creaturePlan(s){
  const f=s.f,fl=f.f,has=c=>fl.includes(c),form=s.form,up=has('U'),fly=!!s.fly,fur=has('Y'),beak=has('B')||has('b'),mat=s.mat;
  const sk=s.col,dk=mix3(sk,[0,0,0],.45),pale=mix3(sk,[.96,.92,.84],.4),ivory=[.93,.9,.8],hornC=[.8,.76,.66],claw=[.18,.16,.14];
  const P={parts:[],acc:[],bones:[],len:f.L,form,fly,up,n:f.n,spr:SPRAWL[form]||0};
  const bone=(name,parent,p,kind,x)=>{P.bones.push(Object.assign({name,parent,p:p.slice(),kind},x||{}));return P.bones.length-1};
  const ell=(c,r,bas,col,m,b,k)=>{P.parts.push({t:0,c:c.slice(),r:r.slice(),bas:bas||BAS0,col,mat:m,bone:b,k:k==null?.05:k})};
  const rc=(a,b,ra,rb,col,m,bn,k)=>{P.parts.push({t:1,a:a.slice(),b:b.slice(),ra,rb,col,mat:m,bone:bn,k:k==null?.04:k})};
  const acc=(pr,M,col,m,b)=>{P.acc.push({pr,M,col,mat:m||0,bone:b})};
  const fb=fur?1.06:1,L=f.L,leg=f.lg*.95,hr=f.hd*.5*(form==='elephant'||form==='sapeleph'?1.35:form==='bigbird'?1.5:1),n=f.n;
  let rx=f.W*.45*fb,ry=f.H*.45*fb,rz=L*.5,CH,HIP,HD,hc,hbas,hrx,hry,hrz,ROOT;
  // ---------- the trunk of the body ----------
  if(up){
    // standing upright: pelvis, chest, short neck, head on top facing forward, arms at the sides
    const hipY=leg,tor=L*.95,dep=Math.min(ry*.5,rx*.85);
    ROOT=bone('root',-1,[0,hipY,0],'root');HIP=bone('hips',ROOT,[0,hipY,0],'hips');CH=bone('chest',ROOT,[0,hipY+tor*.3,0],'chest');
    ell([0,hipY+tor*.12,0],[rx*.95,tor*.21,dep*.9],null,sk,mat,HIP,.1);ell([0,hipY+tor*.56,dep*.06],[rx*1.06,tor*.31,dep],null,sk,mat,CH,.1);
    const nb0=[0,hipY+tor*.84,0],nt=[0,hipY+tor*.96,dep*.15],NK=bone('neck0',CH,nb0,'neck',{i:0});rc(nb0,nt,rx*.36,rx*.3,sk,mat,NK,.05);
    HD=bone('head',NK,nt,'head');hbas=BAS0;hrx=hr*.85;hry=hr*.95;hrz=hr*.92;hc=[0,nt[1]+hry*.8,dep*.2];ell(hc,[hrx,hry,hrz],hbas,sk,mat,HD,.05);
    P.top=hc[1]+hry;
    // arms; a spear in the right hand
    const al=tor*.34,ar=Math.max(.035,rx*.27);
    for(const sd of[1,-1]){const sh=[sd*rx*1.0,hipY+tor*.78,0],el=[sd*rx*1.12,sh[1]-al,-dep*.15],ha=[sd*rx*1.08,el[1]-al*.92,dep*.35];
      const AU=bone((sd>0?'aL':'aR')+'u',CH,sh,'armU',{side:sd}),AL=bone((sd>0?'aL':'aR')+'l',AU,el,'armL',{side:sd});
      rc(sh,el,ar,ar*.85,sk,mat,AU,.05);rc(el,ha,ar*.85,ar*.7,sk,mat,AL,.03);ell(vadd(ha,[0,-ar*.6,ar*.2]),[ar*.8,ar*1.05,ar*.9],null,dk,0,AL,.03);
      if(beak){acc(SPH,amat(vlerp(sh,el,.6),basisY(vsub(sh,el)),rx*.12,al*.75,dep*.8),mix3(sk,[0,0,0],.15),4,AU)}
      if(sd<0&&has('X')){const hand=vadd(ha,[0,-ar*.5,ar*.3]),top=vadd(hand,[0,tor*1.45,dep*.5]),bot=vadd(hand,[0,-hand[1]+.03,-dep*.2]);
        acc(CYL,amatAB(bot,top,.025),[.45,.31,.17],0,AL);acc(CONE,amatAB(top,vadd(top,vmul(vnorm(vsub(top,bot)),.22)),.05),[.72,.74,.78],5,AL)}}
    // legs
    const lr=Math.max(.045,rx*.36);
    for(const sd of[1,-1]){const h=[sd*rx*.5,hipY+.02,0],kn=[sd*rx*.53,hipY*.5,dep*.18],an=[sd*rx*.55,lr*.9,-dep*.05];
      const U=bone((sd>0?'hL':'hR')+'u',HIP,h,'legU',{side:sd,front:false,biped:true}),Lw=bone((sd>0?'hL':'hR')+'l',U,kn,'legL',{side:sd,front:false,biped:true});
      ell(vlerp(h,kn,.35),[lr*1.3,vlen(vsub(h,kn))*.42,lr*1.3],basisY(vsub(h,kn)),sk,mat,U,.07);rc(h,kn,lr,lr*.82,sk,mat,U,.05);rc(kn,an,lr*.82,lr*.6,sk,mat,Lw,.04);
      ell([an[0],lr*.38,an[2]+lr*.9],[lr*.85,lr*.4,lr*1.55],null,beak?[.85,.65,.3]:dk,0,Lw,.04)}
    // tail
    if(f.tl>0){let tb=HIP,p=[0,hipY+tor*.06,-dep*.6],r=Math.min(rx,dep)*(f.tl<=1?.4:.75);const seg=(beak?.2:.27)*(1+L*.1);
      for(let i=0;i<f.tl;i++){const a=.16+i*.02,d=[0,-Math.sin(a),-Math.cos(a)],q=vadd(p,vmul(d,seg));tb=bone('tail'+i,tb,p,'tail',{i,n:f.tl});
        if(beak)acc(SPH,amat(vlerp(p,q,.7),basisZ(d),rx*.45,.03,seg*.9),mix3(sk,[0,0,0],.2),4,tb);else rc(p,q,Math.max(r,.025),Math.max(r*.76,.02),sk,mat,tb,.04);p=q;r*=.76}}
    P.len=Math.max(L,P.top*.45);
  }else{
    const spr=P.spr,biped=n===2&&!fly,pit=biped?.1:fly?.06:0,air=fly?1.25:0,yc=air+(n&&!fly?leg+ry*.9:ry+.06);
    const cp=Math.cos(pit),sp=Math.sin(pit),bp=(x,y,z)=>[x,yc+y*cp+z*sp,-y*sp+z*cp],bb=[[1,0,0],[0,cp,-sp],[0,sp,cp]];
    ROOT=bone('root',-1,[0,yc,0],'root');HIP=bone('hips',ROOT,bp(0,0,-rz*.08),'hips');CH=bone('chest',ROOT,bp(0,0,rz*.08),'chest');
    const kb=Math.min(rx,ry)*.6;
    if(n===0){ell(bp(0,0,rz*.2),[rx,ry,rz*.76],bb,sk,mat,CH,kb);ell(bp(0,-ry*.04,-rz*.3),[rx*.8,ry*.84,rz*.7],bb,sk,mat,HIP,kb)}
    else if(biped){ell(bp(0,ry*.02,rz*.28),[rx*.88,ry*.92,rz*.6],bb,sk,mat,CH,kb);ell(bp(0,-ry*.02,-rz*.22),[rx,ry,rz*.62],bb,sk,mat,HIP,kb)}
    else if(fly){ell(bp(0,0,rz*.16),[rx,ry,rz*.62],bb,sk,mat,CH,kb);ell(bp(0,-ry*.06,-rz*.32),[rx*.78,ry*.8,rz*.52],bb,sk,mat,HIP,kb)}
    else{ell(bp(0,ry*.04,rz*.27),[rx,ry,rz*.67],bb,sk,mat,CH,kb);ell(bp(0,-ry*.02,-rz*.27),[rx*.95,ry*.96,rz*.67],bb,sk,mat,HIP,kb)}
    if(form==='bigung'||form==='elephant')ell(bp(0,ry*.45,rz*.32),[rx*.75,ry*.62,rz*.42],bb,sk,mat,CH,kb);   // shoulder hump
    // ---------- neck and head ----------
    const flat=FLATHEAD[form]||0;let nb=CH,np=bp(0,ry*(n===0?.08:.3),rz*.86);
    const na=n===0?.22:f.nk>1.5?1.02:form==='bigbird'?.62:biped?.85:fly?.28:.42;
    if(f.nk>0){const r0=Math.min(rx,ry)*.66,r1=Math.max(hr*.52,r0*.42),bend=fly?.14:biped?.34:f.nk>1.5?.1:.12;
      for(let i=0;i<3;i++){const a=na+bend*(1-i)+pit,d=[0,Math.sin(a),Math.cos(a)],q=vadd(np,vmul(d,f.nk/3));nb=bone('neck'+i,nb,np,'neck',{i});
        rc(np,q,lerp(r0,r1,i/3),lerp(r0,r1,(i+1)/3),sk,mat,nb,i?.05:.08);np=q}}
    const hp=f.nk>0?(f.nk>1.5?-.42:biped?-.28:fly?-.15:-.32):-.06,hd=[0,Math.sin(hp),Math.cos(hp)];
    HD=bone('head',nb,np,'head');hbas=basisZ(hd);hrx=hr*(.8+flat*.3);hry=hr*(.74-flat*.26);hrz=hr*.95;
    hc=vadd(np,vadd(vmul(hd,hr*(f.nk>0?.6:.42)),[0,hr*.1*(1-flat),0]));ell(hc,[hrx,hry,hrz],hbas,sk,mat,HD,.06);
    P.top=Math.max(yc+ry,hc[1]+hry);
    // ---------- tail ----------
    if(f.tl>0){let tb=HIP,p=bp(0,biped?ry*.12:n===0?0:ry*.02,-rz*.86),r=Math.min(rx,ry)*(f.tl<=2?.48:.8);
      const dr=biped?-.04:n===0||form==='eel'?0:fly?.35:.26,seg=(f.lg===0?.34:.3)*(1+L*.15)*(n===0?1.12:1);
      for(let i=0;i<f.tl;i++){const a=dr+(biped||n===0?0:i*.06)-pit,d=[0,-Math.sin(a),-Math.cos(a)],q=vadd(p,vmul(d,seg));tb=bone('tail'+i,tb,p,'tail',{i,n:f.tl});
        if(fly&&beak){rc(p,vlerp(p,q,.45),Math.max(r,.022),Math.max(r*.6,.018),sk,mat,tb,.05);acc(SPH,amat(vlerp(p,q,.62),basisZ(d),L*.18,.014,L*.3),mix3(sk,[0,0,0],.2),4,tb)}
        else rc(p,q,Math.max(r,.022),Math.max(r*.76,.018),sk,mat,tb,i?.03:.06);p=q;r*=.76}
      P.tailEnd=p;P.tailBone=tb}
    // ---------- legs ----------
    const lr=clamp(Math.min(rx,ry)*.42*(biped?1.15:1),.03,.34)*(form==='bird'||form==='ptero'||form==='bat'?.42:form==='bigbird'?.85:1)*(form==='sauro'||form==='elephant'?1.12:1);
    for(let k=0;k<n;k++){const sd=k%2?-1:1,front=n===4&&k<2,par=front?CH:HIP;let h,kn,an;
      if(fly){h=bp(sd*rx*.42,-ry*.55,-rz*.15);kn=vadd(h,[sd*.01,-leg*.22,-leg*.32]);an=vadd(kn,[0,-leg*.06,-leg*.42])}
      else if(spr>0){h=bp(sd*rx*.8,-ry*.12,front?rz*.6:-rz*.55);kn=[h[0]+sd*(leg*.7*spr+.02),h[1]-leg*.45*(1-spr)-.015,h[2]+(front?leg*.1:-leg*.05)];an=[kn[0]+sd*leg*.14,lr*.5,kn[2]+(front?leg*.12:.02)]}
      else{h=bp(sd*rx*(biped?.58:.62),-ry*.28,biped?-rz*.16:front?rz*.62:-rz*.58);const hy=h[1];
        kn=[h[0]+sd*.01,hy*.52,h[2]+(front?-leg*.07:leg*(biped?.24:.12))];an=[h[0]+sd*.015,biped?hy*.17:lr*.9,h[2]+(front?leg*.03:-leg*(biped?.16:.07))]}
      const nm=(front?'f':'h')+(sd>0?'L':'R'),U=bone(nm+'u',par,h,'legU',{side:sd,front,biped,leg:k}),Lw=bone(nm+'l',U,kn,'legL',{side:sd,front,biped,leg:k});
      const thick=fly?.7:1;
      if(!fly)ell(vlerp(h,kn,.3),[lr*(spr?1.1:1.35),vlen(vsub(h,kn))*.42,lr*(spr?1.1:1.4)],basisY(vsub(h,kn)),sk,mat,U,.08);
      rc(h,kn,lr*thick,lr*.8*thick,sk,mat,U,.05);rc(kn,an,lr*.8*thick,lr*.58*thick,sk,mat,Lw,.04);
      const footC=beak||form==='ptero'?[.78,.6,.28]:form==='ungul'||form==='bigung'?[.16,.14,.13]:dk;
      if(fly){/* tucked feet need no foot */}
      else if(biped){const toe=[an[0],lr*.32,an[2]+leg*.16];rc(an,toe,lr*.5,lr*.38,sk,mat,Lw,.03);
        if(beak)for(const tz of[-.5,0,.5])acc(TAP,amatAB(vadd(toe,[0,-lr*.1,0]),vadd(toe,[tz*lr*1.6,-lr*.25,lr*1.6]),lr*.22),footC,0,Lw);
        else ell(vadd(toe,[0,-lr*.05,lr*.55]),[lr*.75,lr*.32,lr*1.15],null,footC,0,Lw,.03)}
      else if(form==='ungul'||form==='bigung')ell([an[0],lr*.42,an[2]+lr*.15],[lr*.68,lr*.42,lr*.72],null,footC,0,Lw,.03);
      else if(form==='sauro'||form==='elephant')ell([an[0],lr*.42,an[2]+lr*.2],[lr*1.12,lr*.45,lr*1.18],null,footC,0,Lw,.04);
      else{ell([an[0]+sd*lr*(spr*.3),lr*.32,an[2]+lr*.55],[lr*(.95+spr*.35),lr*.36,lr*1.2],null,footC,0,Lw,.03);
        if(spr>.5)for(const tz of[-.6,0,.6])acc(TAP,amatAB([an[0]+sd*lr*.3,lr*.22,an[2]+lr*.9],[an[0]+sd*lr*(.3+tz*.9),lr*.12,an[2]+lr*1.75],lr*.18),footC,0,Lw)}}
    // little arms on bipedal dinosaurs
    if(biped&&(form==='raptor'||form==='theropod'||form==='tyrant')){const al=form==='tyrant'?.2:form==='raptor'?.42:.34,ar=lr*.42;
      for(const sd of[1,-1]){const sh=bp(sd*rx*.62,-ry*.12,rz*.62),el=vadd(sh,[sd*.02,-al*.5,-al*.12]),ha=vadd(el,[0,-al*.08,al*.48]);
        const AU=bone((sd>0?'aL':'aR')+'u',CH,sh,'armU',{side:sd,small:1}),AL=bone((sd>0?'aL':'aR')+'l',AU,el,'armL',{side:sd,small:1});
        rc(sh,el,ar,ar*.8,sk,mat,AU,.04);rc(el,ha,ar*.8,ar*.55,sk,mat,AL,.03);acc(CONE,amatAB(ha,vadd(ha,[0,-al*.12,al*.14]),ar*.45),claw,0,AL)}}
    // ---------- wings, flippers and fins ----------
    if(has('W')||has('B')){const mem=has('W'),span=L*(form==='ptero'?1.9:form==='bat'?1.55:1.35),ch=L*(mem?.55:.42);
      const wc=mem?mix3(sk,[.16,.11,.08],.45):mix3(sk,[0,0,0],.12),edge=mix3(wc,[0,0,0],.3);
      for(const sd of[1,-1]){const sh=bp(sd*rx*.78,ry*.4,rz*.2),wr=vadd(sh,[sd*span*.45,.02,-ch*.05]),tip=vadd(wr,[sd*span*.55,-.02,-ch*.2]);
        const WI=bone((sd>0?'wL':'wR')+'i',CH,sh,'wingI',{side:sd}),WO=bone((sd>0?'wL':'wR')+'o',WI,wr,'wingO',{side:sd});
        if(fly){const bi=basisX([sd,0,0]);
          acc(SPH,amat(vadd(vlerp(sh,wr,.52),[0,0,-ch*.3]),bi,span*.25,mem?.012:.024,ch*.52),wc,mem?0:4,WI);
          acc(SPH,amat(vadd(vlerp(wr,tip,.48),[0,-.005,-ch*.24]),basisX([sd,0,-.18]),span*.3,mem?.01:.02,ch*.42),wc,mem?0:4,WO);
          acc(TAP,amatAB(sh,wr,ch*.07),mem?sk:wc,0,WI);acc(TAP,amatAB(wr,tip,ch*.045),mem?sk:wc,0,WO);
          if(!mem)for(let i=0;i<4;i++){const q=i/3,c=vadd(tip,[-sd*span*.12*q,0,-ch*(.12+.22*q)]);acc(SPH,amat(c,basisX([sd,0,-.6-q*.5]),span*.16,.014,ch*.12),edge,4,WO)}
          else if(form==='bat')for(const q of[.45,.8])acc(TAP,amatAB(wr,vadd(tip,[-sd*span*.25*q,0,-ch*(.4+q*.5)]),ch*.03),sk,0,WO)}
        else acc(SPH,amat(bp(sd*rx*.92,ry*.25,-rz*.05),basisZ([sd*.12,-.2,-1]),rx*.22,ry*.55,rz*.62),wc,4,CH)}}   // folded wings on birds that do not fly
    if(has('b'))for(const sd of[1,-1])acc(SPH,amat(bp(sd*rx*.95,ry*.25,rz*.05),basisZ([sd*.15,-.1,-1]),.04,ry*.38,rz*.5),mix3(sk,[0,0,0],.15),4,CH);
    if(has('N')){const pairs=form==='whale'?[[.32,1.1]]:[[.42,1.05],[-.4,.9]];
      for(const[zf,sz]of pairs)for(const sd of[1,-1]){const at=bp(sd*rx*.82,-ry*.38,rz*zf),FB=bone('fl'+(sd>0?'L':'R')+(zf>0?'f':'h'),zf>0?CH:HIP,at,'flip',{side:sd,front:zf>0});
        const len=L*.3*sz;acc(SPH,amat(vadd(at,[sd*len*.55,-len*.12,-len*.22]),basisX([sd,-.25,-.42]),len*.6,len*.06,len*.2),dk,0,FB)}
      if(P.tailEnd){const fl_=form==='whale'?1:.55;for(const sd of[1,-1])acc(SPH,amat(vadd(P.tailEnd,[sd*L*.13*fl_,0,-L*.05*fl_]),basisX([sd,0,-.4]),L*.16*fl_,.025,L*.07*fl_),dk,0,P.tailBone)}}
    // ---------- crests on the back ----------
    if(has('S')){const sc=mix3(sk,[.86,.4,.24],.6),sh=.38+L*.05,zr=rz*.8;
      acc(SPH,amat(bp(0,ry*.72,0),bb,.018,sh,zr),sc,6.25,ROOT);
      for(let i=0;i<9;i++){const z=(i/8*2-1)*zr*.92,hgt=sh*Math.sqrt(Math.max(0,1-(z/zr)**2));acc(TAP,amatAB(bp(0,ry*.6,z),bp(0,ry*.72+hgt+.02,z),.016),mix3(sc,ivory,.4),0,z>0?CH:HIP)}}
    if(has('P')){const pc=mix3(sk,[.8,.52,.22],.45);
      for(let i=0;i<9;i++){const q=i/8,z=lerp(rz*.72,-rz*1.05,q),h=(.2+.42*Math.sin(q*PI*.92+.12))*(.7+L*.18),sd=i%2?1:-1,yb=ry*.86*Math.sqrt(Math.max(.05,1-(z/(rz*1.1))**2));
        acc(CONE,amat(bp(sd*.05,yb-.04,z),basisRX(basisZ([sd*.14,0,1]),-.1),.035,h,h*.42),pc,3,z>0?CH:HIP)}}
    if(has('A')){for(let i=-2;i<=2;i++)for(let j=-1;j<=1;j++){const x=j*rx*.55,z=i*rz*.32,yy=ry*Math.sqrt(Math.max(.05,1-(x/rx)**2-(z/rz)**2))*.94,nrm=vnorm([x/(rx*rx),yy/(ry*ry),z/(rz*rz)]);
        acc(SPH,amat(bp(x,yy,z),basisY(nrm),L*.07,L*.032,L*.07),mix3(sk,[0,0,0],.3),3,z>=0?CH:HIP)}
      for(const sd of[1,-1])for(let i=0;i<4;i++){const z=(i/3*2-1)*rz*.7,base=bp(sd*rx*.92,-ry*.05,z);acc(CONE,amatAB(base,vadd(base,[sd*L*.11,-L*.02,-L*.02]),L*.035),hornC,0,z>=0?CH:HIP)}}
    if(has('K')&&P.tailEnd){if(has('A'))ell(P.tailEnd,[L*.15,L*.08,L*.13],null,mix3(sk,[0,0,0],.3),3,P.tailBone,.03);
      else for(const sd of[1,-1])for(const q of[0,1]){const b0=vadd(P.tailEnd,[0,.02,L*.1*q]);acc(CONE,amatAB(b0,vadd(b0,[sd*L*.16,L*.1,-L*.07]),L*.03),hornC,0,P.tailBone)}}
    // ---------- face ----------
    const snL=f.sn*.55,a0=bpt(hc,hbas,0,-hry*.05,hrz*.35);
    if(beak&&!up){const bc=form==='bigbird'||s.id==='psittacus'?[.92,.75,.25]:s.id==='corvus'?[.12,.12,.14]:[.86,.68,.3],b1=bpt(hc,hbas,0,-hry*.22,hrz*.62+snL*1.1);
      acc(CONE,amat(bpt(hc,hbas,0,-hry*.12,hrz*.55),basisRX(hbas,PI/2+.12),hr*.4,snL*1.1+hrz*.1,hr*.34),bc,5,HD)}
    else if(!up||!beak){const b1=bpt(hc,hbas,0,-hry*.2,hrz*.55+snL);
      if(flat>.4)ell(vlerp(a0,b1,.55),[hrx*.8,hry*.62,vlen(vsub(b1,a0))*.6+hr*.1],hbas,sk,mat,HD,.05);
      else rc(a0,b1,hry*(s.diet==='H'?.72:.6),hry*(s.diet==='H'?.55:.4),sk,mat,HD,.05);
      if(form==='ptero'){acc(SPH,amat(bpt(hc,hbas,0,hry*.5,-hrz*.9),basisRX(hbas,-.6),.02,hr*.5,hr*1.05),mix3(sk,[.8,.3,.2],.5),0,HD)}
      // mouth line, and teeth on meat eaters
      const mr=hry*(s.diet==='H'?.68:.56);acc(SPH,amat(bpt(hc,hbas,0,-hry*.32,hrz*.42+snL*.5),hbas,mr*1.05,.008,vlen(vsub(b1,a0))*.52),[.08,.05,.05],0,HD);
      if(s.diet==='C'&&!fly)for(const sd of[1,-1])for(let i=0;i<3;i++){const tp=bpt(hc,hbas,sd*mr*.72,-hry*.3,hrz*.45+snL*(.35+.22*i));acc(CONE,amat(tp,basisRX(hbas,PI),mr*.16,mr*.42,mr*.16),ivory,0,HD)}}
  }
  if(up&&!beak){const snL=f.sn*.55;if(snL>.1){const a=bpt(hc,hbas,0,-hry*.15,hrz*.4),b=bpt(hc,hbas,0,-hry*.35,hrz*.5+snL);rc(a,b,hry*.5,hry*.38,sk,mat,HD,.05)}
    else ell(bpt(hc,hbas,0,-hry*.1,hrz*.85),[hr*.16,hr*.22,hr*.16],hbas,sk,mat,HD,.03)}   // a nose
  // ---------- horns, frills, tusks, trunk, ears and eyes ----------
  if(has('H')){const nose=bpt(hc,hbas,0,hry*.35,hrz*.7+f.sn*.4);acc(CONE,amatAB(nose,vadd(nose,vmul(vnorm(vadd(hbas[1],vmul(hbas[2],.45))),hr*.75)),hr*.17),hornC,0,HD);
    for(const sd of[1,-1]){const b0=bpt(hc,hbas,sd*hrx*.42,hry*.62,hrz*.12);acc(CONE,amatAB(b0,vadd(b0,vmul(vnorm(vadd(vadd(hbas[1],vmul(hbas[2],.9)),vmul(hbas[0],sd*.2))),hr*1.6)),hr*.15),hornC,0,HD)}}
  if(has('F'))acc(SPH,amat(bpt(hc,hbas,0,hry*.55,-hrz*.45),basisRX(hbas,-.85),hr*1.55,hr*1.3,.05),mix3(sk,[.8,.3,.2],.45),6.25,HD);
  if(has('Z'))for(const sd of[1,-1])acc(SPH,amat(bpt(hc,hbas,sd*hrx*1.05,0,-hrz*.3),basisX([sd,0,-.75]),hr*1.05,hr*.13,hr*.36),sk,mat,HD);
  if(has('T')){if(has('R'))for(const sd of[1,-1]){const a=bpt(hc,hbas,sd*hrx*.42,-hry*.45,hrz*.55),b=bpt(hc,hbas,sd*hrx*.55,-hry*1.4,hrz*1.25),c=bpt(hc,hbas,sd*hrx*.45,-hry*1.1,hrz*2);acc(TAP,amatAB(a,b,hr*.11),ivory,5,HD);acc(TAP,amatAB(b,c,hr*.085),ivory,5,HD)}
    else for(const sd of[1,-1]){const a=bpt(hc,hbas,sd*hrx*.38,-hry*.3,hrz*.62),b=vadd(a,vadd(vmul(hbas[1],-hr*.75),vmul(hbas[2],hr*.18)));acc(CONE,amatAB(a,b,hr*.11),ivory,5,HD)}}
  if(has('R')){let tb=HD,p=bpt(hc,hbas,0,-hry*.2,hrz*.82),r=hr*.34;const seg=hr*.62;
    for(let i=0;i<5;i++){const a=.7+i*.3,d=vnorm(vadd(vmul(hbas[2],Math.cos(a)),vmul(hbas[1],-Math.sin(a)))),q=vadd(p,vmul(d,seg));tb=bone('trunk'+i,tb,p,'trunk',{i});rc(p,q,r,r*.82,sk,mat,tb,.04);p=q;r*=.82}}
  if(up&&s.sap){const cloth=s.id==='homosapiens'?[.42,.27,.15]:[.5,.33,.18];ell([0,P.top*.0+leg+L*.95*.14,0],[rx*1.02,L*.95*.1,Math.min(ry*.5,rx*.85)*.95],null,cloth,4,HIP,.02);
    acc(TAP,amatAB([rx*.95,leg+L*.95*.8,Math.min(ry*.5,rx*.85)*.6],[-rx*.85,leg+L*.95*.2,Math.min(ry*.5,rx*.85)*.75],.025),[.36,.22,.12],0,CH)}
  if(form==='human'){for(const sd of[1,-1])acc(SPH,amat(bpt(hc,hbas,sd*hrx*.97,hry*.02,-hrz*.05),basisX([sd,0,0]),.04,hr*.24,hr*.17),sk,0,HD);
    acc(SPH,amat(bpt(hc,hbas,0,hry*.3,-hrz*.12),BAS0,hrx*1.04,hry*.82,hrz*1.02),s.id==='homosapiens'?[.13,.09,.06]:[.2,.14,.09],4,HD)}
  else if(fur&&!beak){const big=has('R'),bat=form==='bat';
    for(const sd of[1,-1]){if(big)acc(SPH,amat(bpt(hc,hbas,sd*hrx*.95,hry*.1,-hrz*.25),basisX([sd,0,-.25]),.04,hr*1.05,hr*.9),mix3(sk,[.6,.4,.4],.12),mat,HD);
      else{const e0=bpt(hc,hbas,sd*hrx*.5,hry*.75,-hrz*.3);acc(bat?CONE:SPH,bat?amatAB(e0,vadd(e0,[sd*hr*.25,hr*.9,-hr*.1]),hr*.28):amat(vadd(e0,[sd*hr*.08,hr*.18,0]),basisZ([sd*.4,0,1]),hr*.25,hr*.32,.035),mix3(sk,[.7,.45,.4],.15),0,HD)}}}
  const eyeTop=(FLATHEAD[form]||0)>.5,er=hr*(beak?.24:.19)*clamp(1.15-.035*s.size,.6,1.1),iris=fur&&!beak?[.16,.09,.05]:beak?[.08,.06,.04]:[.72,.55,.15];
  for(const sd of[1,-1]){const e=vnorm(eyeTop?[sd*.5,.78,.4]:up?[sd*.42,.18,.85]:[sd*.72,.38,.55]),pos=bpt(hc,hbas,e[0]*hrx,e[1]*hry,e[2]*hrz),nn=vnorm(vsub(pos,hc));
    acc(SPH,amat(vadd(pos,vmul(nn,-er*.42)),BAS0,er,er,er),iris,5,HD);acc(SPH,amat(vadd(pos,vmul(nn,er*.4)),basisZ(nn),er*.5,er*.62,er*.3),[.01,.01,.01],5,HD)}
  if(up&&beak){const bc=s.id==='corvisapiens'?[.12,.12,.14]:[.92,.75,.25];acc(CONE,amat(bpt(hc,hbas,0,-hry*.15,hrz*.75),basisRX(hbas,PI/2+.15),hr*.38,hr*.75,hr*.32),bc,5,HD)}
  // how big each extra is, so distant animals can skip the small ones
  for(const a of P.acc)a.sz=Math.max(Math.hypot(a.M[0],a.M[1],a.M[2]),Math.hypot(a.M[4],a.M[5],a.M[6]),Math.hypot(a.M[8],a.M[9],a.M[10]));
  P.th=2*Math.max(rx,ry);P.hc=hc;P.hr=hr;return P}

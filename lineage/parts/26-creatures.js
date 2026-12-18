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
  s.col=hsl(hue,clamp(sat,.12,.8),clamp(lig,.18,.75));s.sc=.5+.1*s.size;s.f=f;
  // a few animals everyone knows the colour of
  if(s.form==='human'){s.col=hsl(.07+h*.02,.42,s.id==='homosapiens'?.5:.42);s.mat=0}
  else if(s.id==='corvus'||s.id==='corvisapiens')s.col=[.09,.09,.12];
  else if(s.id==='psittacus'||s.id==='psittacisapiens')s.col=[.12,.55,.22];
  else if(s.id==='penguin')s.col=[.16,.17,.2];
  else if(s.id==='orcinus')s.col=[.08,.08,.1]}
SP.forEach(speciesLook);
const FLAGC=[[.3,.6,.9],[.95,.55,.15],[.7,.35,.85],[.9,.25,.3],[.95,.85,.2],[.3,.8,.5]];  // clade colours

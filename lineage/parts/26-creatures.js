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
const PAL={amph:[[.36,.31,.2],[.31,.33,.2],[.43,.35,.23],[.3,.3,.25]],rept:[[.49,.42,.28],[.41,.39,.26],[.54,.44,.3],[.39,.34,.26]],thero:[[.48,.35,.24],[.41,.35,.27],[.52,.4,.27],[.36,.32,.28]],herb:[[.45,.42,.34],[.43,.41,.29],[.5,.44,.34],[.4,.4,.34],[.52,.47,.38]],mam:[[.47,.36,.25],[.41,.32,.23],[.54,.43,.31],[.38,.32,.27],[.56,.46,.34]],sea:[[.31,.37,.43],[.28,.34,.38],[.35,.39,.41]],bird:[[.44,.35,.26],[.4,.39,.4],[.52,.44,.34]]};
const COLOF={canis:[.5,.45,.38],ursus:[.33,.23,.15],smilodon:[.6,.46,.29],dinictis:[.56,.42,.27],equus:[.55,.42,.28],mammuthus:[.31,.2,.13],megatherium:[.4,.29,.19],mus:[.44,.36,.28],macropus:[.55,.4,.29],corvus:[.07,.07,.09],corvisapiens:[.07,.07,.09],psittacus:[.12,.5,.16],psittacisapiens:[.12,.5,.16],penguin:[.1,.11,.13],orcinus:[.05,.055,.065],homosapiens:[.56,.4,.3],homoerectus:[.38,.26,.19],australopithecus:[.24,.18,.14],proconsul:[.3,.22,.16],gomphotherium:[.42,.38,.34],elephasapiens:[.45,.42,.39],indricotherium:[.46,.42,.37],brontotherium:[.4,.35,.3],tyrannosaurus:[.4,.34,.26],velociraptor:[.5,.36,.22],troodon:[.4,.38,.36],saurosapiens:[.43,.42,.33],archaeopteryx:[.26,.24,.25],gastornis:[.36,.4,.42],phorusrhacos:[.42,.36,.3],icaronycteris:[.3,.21,.16],glyptodon:[.47,.4,.31],quetzalcoatlus:[.6,.55,.47],pteranodon:[.62,.56,.48]};
// colour and hide of a species: muted, natural palettes by kind of animal; a few animals have a colour everyone knows
function speciesLook(s){const f=FORMS[s.form],h=hash2(s.idx*3.1,7.7),h2=hash2(s.idx*1.7,3.3),F=s.form;s.f=f;s.sc=.5+.1*s.size;
  s.fur=f.f.includes('Y')&&!'raptor sapdino elephant sapeleph bigung'.split(' ').includes(F)||s.id==='mammuthus'||s.id==='megatherium';const feath=f.f.includes('B')||f.f.includes('b')||s.id==='velociraptor'||s.id==='troodon';
  const am=F==='amph'||F==='bigamph'||F==='eel'||F==='boom',th='raptor theropod tyrant sapdino'.includes(F),hb='prosauro sauro stego cerat anky hadro therap dicyn'.includes(F),pal=s.water?PAL.sea:s.fur||F==='bigung'?PAL.mam:feath?PAL.bird:am?PAL.amph:th?PAL.thero:hb?PAL.herb:PAL.rept;
  let c=(COLOF[s.id]||pal[Math.floor(h*pal.length)%pal.length]).slice();if(!COLOF[s.id]){c=c.map((v,i)=>v*(.92+.16*hash2(s.idx,i+4)));if(s.hab==='desert')c=mix3(c,[.68,.56,.4],.35);if(s.T<12)c=mix3(c,[.75,.74,.72],.3);if(s.hab==='forest'&&!s.fur)c=mix3(c,[.31,.31,.23],.2)}{const l=c[0]*.3+c[1]*.55+c[2]*.15;c=c.map(v=>clamp(l+(v-l)*1.08,.03,.95));if(!s.water&&!COLOF[s.id]){c[1]=clamp(c[1],c[0]*.77,am?9:c[0]*.93);c[2]=Math.min(c[2],c[1]*.82)}}s.col=c;   // browns, tans and olives, never pink or leaf green
  const big=s.size>=6&&!am&&F!=='croc'&&!th&&F!=='tyrant',pt=big?(h2<.4?0:.75):h2<.34?0:h2<.58?.25:h2<.82?.5:.75;
  s.mat=F==='human'?0:s.fur?4:feath?4.5:F==='elephant'||F==='sapeleph'||F==='bigung'?8.75:big||F==='therap'?8+pt:am||s.water||F==='croc'&&s.hab==='swamp'?7+(s.id==='orcinus'?.75:pt):6+pt}
SP.forEach(speciesLook);
const FLAGC=[[.3,.6,.9],[.95,.55,.15],[.7,.35,.85],[.9,.25,.3],[.95,.85,.2],[.3,.8,.5]];  // clade colours

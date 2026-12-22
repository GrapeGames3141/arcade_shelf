// A stand-in player: turns steadily, reads the outline and picks one action every 0.25 s.
const G=require('./sim.cjs');
const idle=()=>({heat:0,blow:0,hang:0,jackX:null,paddleX:null,dipRGB:null,dip:0});
function play(o,{w=5,react=.25,tool=1,noise=0,max=150,log=0}={}){
 let best={total:0};const s=G.make();let act='heat',inp=idle(),next=0,heating=false,acts={},rnd=(()=>{let q=7;return()=>(q=q*16807%2147483647)/2147483647-.5})();
 while(s.t<max&&!s.dead){
  if(s.t>=next){next=s.t+react*(/jack|paddle/.test(act)?tool:1);const L=s.x[G.N-1],T=G.meanT(s),V=G.volume(s);inp=idle();
   if(T<.60)heating=true;if(T>.80)heating=false;
   // recipe: stretch, neck, blow to size, then tidy against the outline
   const sc=G.score(s,o),neck=o.pts.filter(p=>p[1]<.21&&p[0]<1).pop()[0],q=Math.min(1,V/o.vol),wantL=o.hangTo||Math.max(.95,o.len*.62);
   let ex=0,eX=0;for(let X=.2;X<Math.min(L-.14,o.len-.1);X+=.04){const e=(G.radOf(s,X)-G.radAt(o.line,X))*(X<neck?1.3:1);if(e>ex){ex=e;eX=X}}
   if(sc.total>best.total){best=sc;best.t=s.t}if(!s.st)s.st=0;
   if(V>o.vol*.97&&sc.shape>.93){act='done';break}
   if(heating){inp.heat=1;act='heat'}
   else if(s.st===0){if(L>=wantL)s.st=1;else{inp.hang=1;act='hang'}}
   else if(eX<=neck+.12&&ex>(q<.95?.1:.04)){inp.jackX=Math.max(.2,Math.min(neck,eX))+noise*rnd()*.4;act='jack'}
   else if(q<1){inp.blow=1;act='blow'}
   else if(L>o.len+.04){inp.paddleX=o.len+noise*rnd()*.2;act='paddle'}
   else if(ex>.04){inp.jackX=eX+noise*rnd()*.4;act='jack'}
   else if(L<o.len-.06){inp.hang=1;act='hang'}
   else act='wait';
   acts[act]=(acts[act]||0)+react}
  s.w=w;G.step(s,inp,1/60)}
 return{s,best,sc:G.score(s,o),acts,act}}
module.exports={play,idle};
if(require.main===module)for(const o of G.ORDERS){for(const cfg of [{},{tool:4},{tool:5,noise:.2},{noise:.25,react:.4,tool:3}]){const{s,sc,acts,act,best}=play(o,cfg);
 console.log(o.id.padEnd(7),JSON.stringify(cfg),'vol',o.vol.toFixed(2),'t',s.t.toFixed(0),'err',sc.err.toFixed(3),'shape',sc.shape.toFixed(2),'cen',sc.centre.toFixed(2),'wall',sc.wall.toFixed(2),'stars',sc.stars,'L',s.x[G.N-1].toFixed(2)+'/'+o.len,'minH',s.minH.toFixed(3),s.dead||act,'BEST',(best.total+.08).toFixed(2),'shape',best.shape?.toFixed(2),'at',best.t?.toFixed(0),JSON.stringify(acts));
 if(cfg.tool===4){let a='',b='';for(let X=.1;X<2.3;X+=.15){a+=G.radOf(s,X).toFixed(2)+' ';b+=G.radAt(o.line,X).toFixed(2)+' '}console.log('  got ',a+'\n  want',b)}}}

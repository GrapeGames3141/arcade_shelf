// plays every order through the game's own controls (hold/touch), then checks the end screen
const run=require('./shot.cjs');const f=__dirname+'/../gaffer.html';
run(f,[390,780],async p=>{
 await p.evaluate(()=>{GF.manual();window.botRun=(id,color,maxT)=>{GF.order(id);const o=GF.GS.ORDERS.find(q=>q.id===id),G=GF.GS,neck=o.pts.filter(p=>p[1]<.21&&p[0]<1).pop()[0];let st=0,heating=false,act='',best=0,n=0;
  const off=()=>{GF.hold.heat=GF.hold.blow=GF.hold.hang=false;GF.touch.id=null};const tool=(t,x)=>{GF.touch.id=1;GF.touch.tool=t;GF.touch.x=x};
  while(GF.s.t<maxT&&!GF.lost&&GF.mode==='play'){const s=GF.s;if(n%(/jack|paddle/.test(act)?60:20)===0){off();const L=s.x[G.N-1],T=G.meanT(s),V=G.volume(s),sc=G.score(s,o),q=V/o.vol;if(q>.97&&sc.shape>.86)break;if(T<.58)heating=true;if(T>.78)heating=false;
   let ex=0,eX=0;for(let X=.2;X<Math.min(L-.14,o.len-.1);X+=.04){const e=(G.radOf(s,X)-G.radAt(o.line,X))*(X<neck?1.3:1);if(e>ex){ex=e;eX=X}}
   if(heating){GF.hold.heat=true;act='heat'}else if(st===0){if(L>=Math.max(.95,o.len*.62))st=1;else{GF.hold.hang=true;act='hang'}}
   else if(eX<=neck+.12&&ex>(q<.95?.1:.04)){tool('jack',Math.max(.2,Math.min(neck,eX)));act='jack'}else if(q<1){GF.hold.blow=true;act='blow'}else if(L>o.len+.04){tool('paddle',o.len+.06);act='paddle'}else if(ex>.04){tool('jack',eX);act='jack'}else if(L<o.len-.06){GF.hold.hang=true;act='hang'}else act='wait'}
   if(Math.abs(GF.s.w)<3.4)GF.flick(1);GF.step();n++}
  off();if(color){for(let i=0;i<GF.GS.N;i++)for(let c=0;c<3;c++)GF.s.col[i*3+c]=color[c]}GF.step(40);return{id,t:GF.s.t.toFixed(0),lost:GF.lost,sc:GF.GS.score(GF.s,o)}}});
 const C={bauble:[.18,3.2,1.7],vase:[3.4,2.1,.12],onion:[3.0,.3,1.6],gourd:[.15,1.05,3.6]};let k=1;
 for(const id of ['bauble','vase','onion','gourd']){console.log(JSON.stringify(await p.evaluate(([i,c])=>botRun(i,c,70),[id,C[id]])));await p.evaluate(()=>GF.render());await p.screenshot({path:`/tmp/p${k}.png`});
  await p.evaluate(()=>GF.finish());await p.waitForTimeout(450);await p.evaluate(()=>{GF.step(20);GF.render()});await p.waitForTimeout(400);await p.screenshot({path:`/tmp/p${k+4}.png`});k++}
});

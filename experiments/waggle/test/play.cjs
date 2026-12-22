// plays days through the page with real touch drags and taps, reading only what a player can see
const run=require('./shot.cjs');const f=__dirname+'/../waggle.html';
run(f,[390,780],async(p,c)=>{const cdp=await c.newCDPSession(p);const T=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y,id:1}]});
 await p.evaluate(()=>WG.manual());await p.evaluate(()=>WG.run(20));await p.screenshot({path:'/tmp/w1.png'});let shot=2;
 for(const n of [0,2,3,4]){await p.evaluate(n=>WG.begin(n),n);let guard=0,scoutShot=0,midShot=0;
  while(guard++<400){const o=await p.evaluate(()=>{WG.step(60);const s=WG.s,W=WG.WS,K=WG.K,M=WG.M;if(WG.mode!=='play')return{end:1};if(s.scout){const q=s.patches[s.scout.p];return{scout:[M.x+q.x*M.r+6,M.y+q.y*M.r-5]}}
    const idle=s.bees.filter(b=>b.st==='home').length;if(s.dance||!idle)return{};const on=q=>s.bees.filter(b=>b.p===q.i).length;const q=s.patches.filter(q=>q.known&&W.open(s,q)&&q.n>on(q)).sort((a,b)=>(b.n-on(b)*2)-(a.n-on(a)*2))[0];if(!q)return{};const a=(W.norm(q.a-W.sun(s))+4*Math.sin(s.t*7))*Math.PI/180,l=q.d*K.sc;return{drag:[K.cx,K.cy,K.cx+Math.sin(a)*l,K.cy-Math.cos(a)*l]}});
   if(o.end)break;
   if(o.scout){if(!scoutShot){await p.evaluate(()=>WG.run(20));await p.screenshot({path:`/tmp/w${shot++}.png`});scoutShot=1}await T('touchStart',...o.scout);await T('touchEnd')}
   else if(o.drag){await T('touchStart',o.drag[0],o.drag[1]);await T('touchMove',(o.drag[0]+o.drag[2])/2,(o.drag[1]+o.drag[3])/2);await T('touchMove',o.drag[2],o.drag[3]);if(!midShot&&guard>25){midShot=1;await p.evaluate(()=>WG.run(30));await p.screenshot({path:`/tmp/w${shot++}.png`})}await T('touchEnd')}}
  console.log('day',n+1,await p.evaluate(()=>`honey ${WG.s.honey} goals ${WG.goals.join('/')} stars ${WG.WS.stars(WG.s)}`));await p.waitForTimeout(1000);await p.evaluate(()=>WG.run(3));if(n===3)await p.screenshot({path:`/tmp/w${shot++}.png`})}
 console.log('shots',shot-1);
},{touch:true}).then(async()=>{for(const [i,z] of [[1,[844,390]],[2,[360,600]],[3,[1200,760]]])await run(f,z,async p=>{await p.evaluate(()=>WG.manual());await p.evaluate(()=>WG.run(10));await p.screenshot({path:`/tmp/v${i}a.png`});await p.evaluate(()=>{WG.begin(3);WG.run(200)});await p.screenshot({path:`/tmp/v${i}b.png`})})});

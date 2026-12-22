const run=require('./shot.cjs');const f=__dirname+'/../gaffer.html';
run(f,[390,780],async(p,c)=>{const cdp=await c.newCDPSession(p);const T=(type,pts)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts});
 await p.tap('.ord[data-o=bauble]');await p.evaluate(()=>GF.manual());const r=await p.locator('#roll').boundingBox(),h=await p.locator('#bHeat').boundingBox();
 const hx=h.x+40,hy=h.y+30,rx=r.x+60;const w0=await p.evaluate(()=>{GF.s.w=0;GF.s.T.fill(.9);return 0});
 await T('touchStart',[{x:hx,y:hy,id:1}]);await T('touchStart',[{x:hx,y:hy,id:1},{x:rx,y:r.y+30,id:2}]);
 for(let i=1;i<=8;i++){await T('touchMove',[{x:hx,y:hy,id:1},{x:rx,y:r.y+30+i*14,id:2}]);await p.waitForTimeout(16)}
 console.log('two fingers: spin',(await p.evaluate(()=>GF.s.w)).toFixed(1),'heat held',await p.evaluate(()=>GF.hold.heat));
 await T('touchEnd',[{x:rx,y:r.y+142,id:2}]);console.log('roller up: heat still held',await p.evaluate(()=>GF.hold.heat));await T('touchEnd',[]);console.log('all up: heat',await p.evaluate(()=>GF.hold.heat));
 // squeeze on the glass, then push from beyond the tip
 const g=await p.evaluate(()=>[GF.scr(.3,.1),GF.scr(GF.s.x[59]+.1,0),GF.scr(GF.s.x[59]-.3,0)]);
 await T('touchStart',[{x:g[0][0],y:g[0][1],id:3}]);console.log('on glass:',await p.evaluate(()=>JSON.stringify(GF.touch)));await T('touchEnd',[]);
 await T('touchStart',[{x:g[1][0],y:g[1][1],id:4}]);await T('touchMove',[{x:g[2][0],y:g[2][1],id:4}]);console.log('past tip:',await p.evaluate(()=>JSON.stringify(GF.touch)));await T('touchEnd',[]);console.log('up:',await p.evaluate(()=>GF.touch.id));
 // stop turning while white hot: it should end on the floor
 await p.evaluate(()=>{GF.hold.blow=true;for(let i=0;i<140;i++){GF.s.w=5;GF.step()}GF.hold.blow=false;GF.s.w=0;GF.hold.heat=true;let n=0;while(!GF.lost&&n<2400){GF.step();n++}console.log('floor after',(n/60).toFixed(1),'s',GF.lost);GF.step(9);GF.render()});await p.screenshot({path:'/tmp/d1.png'});await p.waitForTimeout(1300);await p.evaluate(()=>{GF.step();GF.render()});await p.screenshot({path:'/tmp/d2.png'});
 await p.tap('#dAgain');await p.evaluate(()=>{GF.hold.hang=true;for(let i=0;i<70;i++){GF.s.w=5;GF.step()}GF.render()});await p.screenshot({path:'/tmp/d3.png'});
 await p.evaluate(()=>{GF.hold.hang=false;GF.finish()});await p.waitForTimeout(450);await p.evaluate(()=>{GF.step(12);GF.render()});await p.tap('#dMenu');await p.tap('#bShelf');await p.waitForTimeout(100);await p.screenshot({path:'/tmp/d4.png'});
},{touch:true});

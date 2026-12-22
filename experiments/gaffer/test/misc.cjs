const run=require('./shot.cjs');const f=__dirname+'/../gaffer.html';
(async()=>{
await run(f,[390,780],async p=>{
 await p.evaluate(()=>GF.manual());
 await p.evaluate(()=>{GF.order('vase');GF.hold.hang=true;for(let i=0;i<75;i++){GF.s.w=4;GF.step()}GF.render()});await p.screenshot({path:'/tmp/m1.png'});
 await p.evaluate(()=>{GF.hold.hang=false;GF.step(30)});await p.click('#bColor');const b=await p.locator('#jars button').nth(1).boundingBox();await p.mouse.move(b.x+20,b.y+20);await p.mouse.down();await p.evaluate(()=>{for(let i=0;i<55;i++){GF.s.w=4;GF.step()}GF.render()});await p.screenshot({path:'/tmp/m2.png'});await p.mouse.up();
 await p.evaluate(()=>{for(let i=0;i<GF.GS.N;i++)GF.s.T[i]=.95;GF.s.w=0;GF.step(110);GF.render()});await p.screenshot({path:'/tmp/m3.png'});
 await p.evaluate(()=>{GF.s.dead='pop';for(let i=0;i<GF.GS.N;i++)GF.s.T[i]=.8;GF.step(1);GF.step(12);GF.render()});await p.screenshot({path:'/tmp/m4.png'});
 await p.evaluate(()=>{GF.order('onion');GF.hold.blow=true;for(let i=0;i<170;i++){GF.s.w=4;GF.step()}GF.hold.blow=false;const s=GF.s;GF.touch.id=1;GF.touch.tool='paddle';GF.touch.x=.9;for(let i=0;i<40;i++){GF.s.w=4;GF.step()}GF.render()});await p.screenshot({path:'/tmp/m5.png'});
});
await run(f,[844,390],async p=>{await p.evaluate(()=>GF.manual());await p.evaluate(()=>{GF.step(2);GF.render()});await p.screenshot({path:'/tmp/l1.png'});await p.evaluate(()=>{GF.order('gourd');GF.step(40);GF.render()});await p.screenshot({path:'/tmp/l2.png'});
 await p.evaluate(()=>GF.finish());await p.waitForTimeout(500);await p.evaluate(()=>{GF.step(20);GF.render()});await p.waitForTimeout(350);await p.screenshot({path:'/tmp/l3.png'})});
await run(f,[360,620],async p=>{await p.evaluate(()=>GF.manual());await p.evaluate(()=>{GF.step(2);GF.render()});await p.screenshot({path:'/tmp/s1.png'});await p.evaluate(()=>{GF.order('gourd');GF.step(40);GF.render()});await p.screenshot({path:'/tmp/s2.png'})});
})()

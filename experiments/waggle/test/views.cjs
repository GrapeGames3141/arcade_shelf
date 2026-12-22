const run=require('./shot.cjs');const f=__dirname+'/../waggle.html';
(async()=>{for(const [i,z] of [[1,[844,390]],[2,[360,600]],[3,[1200,760]],[4,[390,780]]])await run(f,z,async p=>{await p.evaluate(()=>WG.manual());await p.evaluate(()=>WG.run(10));await p.screenshot({path:`/tmp/v${i}a.png`});await p.evaluate(()=>{WG.begin(3);WG.run(200)});await p.screenshot({path:`/tmp/v${i}b.png`})})})()

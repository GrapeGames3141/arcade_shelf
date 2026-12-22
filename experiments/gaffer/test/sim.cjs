const fs=require('fs');const src=fs.readFileSync(__dirname+'/../parts/10-sim.js','utf8');const m={exports:{}};new Function('module',src)(m);const G=m.exports;
const idle=()=>({heat:0,blow:0,hang:0,jackX:null,paddleX:null,dipRGB:null,dip:0});
const say=(s,l)=>console.log(l.padEnd(26),'t',s.t.toFixed(1),'T',G.meanT(s).toFixed(2),'L',s.x[G.N-1].toFixed(2),'Rmax',Math.max(...s.r).toFixed(2),'V',G.volume(s).toFixed(3),'want',(G.TUNE.glass+s.gas).toFixed(3),'minH',s.minH.toFixed(3),'off',s.tipOff.toFixed(3),s.dead);
if(require.main===module){
 let s=G.make();say(s,'start');
 for(let k=0;k<4;k++){for(let i=0;i<30;i++)G.step(s,idle(),1/60);say(s,'no turning +0.5s')}
 for(let k=0;k<4;k++){for(let i=0;i<60;i++)G.step(s,idle(),1/60);say(s,'no turning +1s')}
 s=G.make();for(let k=0;k<12;k++){for(let i=0;i<60;i++){s.w=5;G.step(s,idle(),1/60)}say(s,'turning, cooling')}
 for(let k=0;k<6;k++){for(let i=0;i<30;i++){s.w=5;G.step(s,{...idle(),heat:1},1/60)}say(s,'heat +0.5s')}
 for(let k=0;k<8;k++){for(let i=0;i<30;i++){s.w=5;G.step(s,{...idle(),blow:1},1/60)}say(s,'blow +0.5s')}
 s=G.make();for(let k=0;k<6;k++){for(let i=0;i<30;i++){s.w=5;G.step(s,{...idle(),hang:1},1/60)}say(s,'hang +0.5s')}
 for(const w of [2,5,9,14,20]){s=G.make();for(let i=0;i<240;i++){s.w=w;G.step(s,{...idle(),heat:.5},1/60)}say(s,'4s hot at w='+w)}
}
module.exports=G;

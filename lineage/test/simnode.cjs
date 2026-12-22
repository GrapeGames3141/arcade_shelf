// Headless simulation check without WebGL: node test/simnode.cjs [seconds] [scen] [rivals] [seed]
const fs=require('fs'),path=require('path'),vm=require('vm');
const parts=path.join(__dirname,'..','parts');
const stub=new Proxy(function(){},{get:(t,k)=>typeof k==='string'&&/^[A-Z][A-Z_0-9]+$/.test(k)?1:(k==='getParameter'?()=>4096:k==='getShaderParameter'||k==='getProgramParameter'?()=>0:()=>stub),apply:()=>stub});
let rs=(+process.argv[5]||7)*2654435761>>>0;const M2=Object.create(Math);M2.random=()=>{rs=(rs+0x6D2B79F5)>>>0;let x=Math.imul(rs^rs>>>15,1|rs);x=x+Math.imul(x^x>>>7,61|x)^x;return((x^x>>>14)>>>0)/4294967296};
const ctx={console:{log:console.log,error:()=>{}},Math:M2,Float32Array,Uint8Array,Uint32Array,Uint16Array,Int8Array,Int32Array,Map,Set,performance:{now:()=>0},
 document:{getElementById:()=>({getContext:()=>stub,width:1,height:1,addEventListener(){},clientWidth:1,clientHeight:1,style:{}})},
 window:{},navigator:{},devicePixelRatio:1,innerWidth:1,innerHeight:1,addEventListener(){},localStorage:{},requestAnimationFrame(){}};
ctx.window=ctx;vm.createContext(ctx);
const order=['00-util.js','05-art.js','10-gl.js','15-terrain.js','20-world.js','21-climate.js','22-species.js','23-species2.js','24-registry.js','25-models.js','26-creatures.js','35-sim.js','36-game.js','37-events.js','38-ai.js','39-play.js'];
let src=order.map(f=>fs.readFileSync(path.join(parts,f),'utf8')).join('\n');
src+='\n;const _k=kill;kill=function(c,w){if(!c.dead){const o=(globalThis.WHY=globalThis.WHY||{});const key=c.cl+":"+w;o[key]=(o[key]||0)+1}return _k(c,w)};globalThis.EX={tileFit,G,SP,SPI,OWN,OCC,CMAP,CB,CT,newGame,step,score,sortedClades,aliveSpecies,csOf,N,aimHuman};';
vm.runInContext(src,ctx,{filename:'game.js'});
const E=ctx.EX,[,,sec,scen,riv,seed]=process.argv;
E.newGame({scen:+(scen||0),rivals:+(riv||2),seed:+(seed||7),diff:+(process.env.DIFF||1),starter:process.env.START?E.SPI[process.env.START].idx:null});
const G=E.G;let t=0;const T=+(sec||600),DT=.2;
G.auto=process.env.AUTO!=='0';if(process.env.AIM)for(const k in G.clades[0].sp)E.aimHuman(+k);
function report(){if(process.env.WHY){console.log('  deaths',JSON.stringify(ctx.WHY||{}));ctx.WHY={}}const cl=E.sortedClades();const sp=E.SP;
 console.log(`t=${G.t.toFixed(0)}s mya=${G.mya.toFixed(1)} creatures=${G.cr.length} state=${G.state}`+(G.over?' OVER winner='+G.over.winner+' '+(G.over.sp?G.over.sp.name:''):''));
 for(const c of G.clades){const al=E.aliveSpecies(c);console.log(`  ${c.name.padEnd(10)} n=${String(c.cnt).padStart(3)} species=${Object.keys(al).length} score=${c.score.tot} sap=${c.sapient} [${Object.keys(al).map(k=>sp[k].id).join(',')}]`)}}
while(t<T&&G.state==='play'){E.step(DT);t+=DT;if(Math.round(t/DT)%Math.round((+process.env.EVERY||60)/DT)===0)report()}
report();
if(process.env.LOG){for(const l of G.log.slice().reverse())console.log(l.mya.toFixed(0).padStart(4),l.txt)}

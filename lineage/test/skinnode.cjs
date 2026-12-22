// Builds every species' skin in Node (no GPU) and reports size, time and sanity. Usage: node test/skinnode.cjs [R] [ids]
const fs=require('fs'),path=require('path'),dir=path.join(__dirname,'..','parts');
const stub=new Proxy(function(){},{get:(t,k)=>k===Symbol.toPrimitive?()=>0:k==='getParameter'?()=>0:k==='getProgramParameter'||k==='getShaderParameter'?()=>true:stub,apply:()=>stub});
let src='const gl=arguments[0],document={getElementById:()=>({getContext:()=>arguments[0]})};\n';
for(const f of['00-util','05-art','10-gl','22-species','23-species2','24-registry','25-models','26-creatures','27-anatomy','28-skin'])src+=fs.readFileSync(path.join(dir,f+'.js'),'utf8').replace(/^const cv=.*$/m,'').replace(/^const gl=.*$/m,'')+'\n';
src+='return{SP,SPI,creaturePlan,prepParts,buildSkinLOD,MAXB:30}';
const E=new Function(src)(stub);const R=+(process.argv[2]||.026),only=process.argv[3]?process.argv[3].split(','):null;
let tot=0,worst=0,bad=0;
for(const s of E.SP){if(only&&!only.includes(s.id))continue;const P=E.creaturePlan(s);E.prepParts(P);const t0=Date.now(),m=E.buildSkinLOD(P,R,+(process.env.LOD||0)),ms=Date.now()-t0;tot+=ms;worst=Math.max(worst,ms);
  let nan=0,bmax=0,aomin=1;for(let i=0;i<m.nv;i++){for(let k=0;k<16;k++)if(!isFinite(m.v[i*16+k]))nan++;bmax=Math.max(bmax,m.v[i*16+10],m.v[i*16+11]);aomin=Math.min(aomin,m.v[i*16+13])}
  const err=nan||bmax>=P.bones.length||P.bones.length>30||m.nv<50;if(err)bad++;
  if(err||only||process.env.V)console.log(s.id.padEnd(16),s.form.padEnd(9),'bones',P.bones.length,'parts',P.parts.length,'extras',P.acc.length,'verts',m.nv,'tris',m.idx.length/3,ms+'ms','size',P.size.toFixed(2),'top',P.top.toFixed(2),'len',P.len.toFixed(2),nan?'NaN':'',bmax>=P.bones.length?'BADBONE':'','aomin',aomin.toFixed(2))}
console.log('species',E.SP.length,'total',tot+'ms','worst',worst+'ms','bad',bad);

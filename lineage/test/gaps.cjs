// Looks for see-through gaps in every species' skin: open mesh edges that no other surface covers. Usage: node test/gaps.cjs [cell size] [ids]; env LOD, V=1
// An open edge is an edge with one triangle. Where the finer head meets the body both meshes end, so each end must lie under (or on) the other.
const fs=require('fs'),path=require('path'),dir=path.join(__dirname,'..','parts');
const stub=new Proxy(function(){},{get:(t,k)=>k===Symbol.toPrimitive?()=>0:k==='getParameter'?()=>0:k==='getProgramParameter'||k==='getShaderParameter'?()=>true:stub,apply:()=>stub});
let src='const gl=arguments[0],document={getElementById:()=>({getContext:()=>arguments[0]})};\n';
for(const f of['00-util','05-art','10-gl','22-species','23-species2','24-registry','25-models','26-creatures','27-anatomy','28-skin'])src+=fs.readFileSync(path.join(dir,f+'.js'),'utf8').replace(/^const cv=.*$/m,'').replace(/^const gl=.*$/m,'')+'\n';
src+='return{SP,creaturePlan,prepParts,skinGrid,skinMeshes,fieldAt}';
const E=new Function(src)(stub),R=+(process.argv[2]||.026),only=process.argv[3]?process.argv[3].split(','):null,lod=+(process.env.LOD||0);
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
function closest(p,a,b,c){const ab=sub(b,a),ac=sub(c,a),ap=sub(p,a),d1=dot(ab,ap),d2=dot(ac,ap);if(d1<=0&&d2<=0)return a;const bp=sub(p,b),d3=dot(ab,bp),d4=dot(ac,bp);if(d3>=0&&d4<=d3)return b;const vc=d1*d4-d3*d2,L=(u,v,t)=>[u[0]+(v[0]-u[0])*t,u[1]+(v[1]-u[1])*t,u[2]+(v[2]-u[2])*t];if(vc<=0&&d1>=0&&d3<=0)return L(a,b,d1/(d1-d3));const cp=sub(p,c),d5=dot(ab,cp),d6=dot(ac,cp);if(d6>=0&&d5<=d6)return c;const vb=d5*d2-d1*d6;if(vb<=0&&d2>=0&&d6<=0)return L(a,c,d2/(d2-d6));const va=d3*d6-d5*d4;if(va<=0&&d4-d3>=0&&d5-d6>=0)return L(b,c,(d4-d3)/((d4-d3)+(d5-d6)));const n=1/(va+vb+vc),v=vb*n,w=vc*n;return[a[0]+ab[0]*v+ac[0]*w,a[1]+ab[1]*v+ac[1]*w,a[2]+ab[2]*v+ac[2]*w]}
let bad=0,tot=0,holes=0;
for(const s of E.SP){if(only&&!only.includes(s.id))continue;const P=E.creaturePlan(s);E.prepParts(P);const M=E.skinMeshes(P,R,lod).filter(m=>m.idx.length),open=[];
  for(const m of M){const c=new Map();for(let t=0;t<m.idx.length;t+=3)for(let e=0;e<3;e++){const a=m.idx[t+e],b=m.idx[t+(e+1)%3],k=a<b?a*1e6+b:b*1e6+a;c.set(k,(c.get(k)||0)+1)}const l=[];for(const[k,n]of c)if(n===1){const a=Math.floor(k/1e6),b=k%1e6;l.push([0,1,2].map(i=>(m.v[a*16+i]+m.v[b*16+i])/2))}open.push(l)}
  let un=0,worst=0,at=null;M.forEach((m,mi)=>{for(const p of open[mi]){let bd=1e9;M.forEach((o,oi)=>{if(oi===mi)return;const h=o.h*2.5;for(let t=0;t<o.idx.length;t+=3){const a=o.idx[t]*16;if(Math.abs(o.v[a]-p[0])>h||Math.abs(o.v[a+1]-p[1])>h||Math.abs(o.v[a+2]-p[2])>h)continue;const V=[0,1,2].map(i=>{const q=o.idx[t+i]*16;return[o.v[q],o.v[q+1],o.v[q+2]]}),q=closest(p,...V),d=Math.hypot(...sub(p,q));if(d<bd)bd=d}});
      const lim=.22*Math.max(...M.map(x=>x.h));// the body's own rim is allowed to end anywhere well inside the head: it is hidden there
      if(mi===0&&P.hbox){const b=P.hbox,dp=Math.min(p[0]-b[0],b[3]-p[0],p[1]-b[1],b[4]-p[1],p[2]-b[2],b[5]-p[2]);if(dp>M[0].h*1.2&&E.fieldAt(P,...p,.2)<0)continue}
      if(bd>lim){un++;if(bd>worst){worst=bd;at=p}}}});
  tot++;if(un){bad++;holes+=un}if(un&&(only||process.env.V))console.log(s.id.padEnd(18),s.form.padEnd(9),'open edges',open.map(l=>l.length).join('+'),'uncovered',un,'widest',worst>9?'no cover at all':(worst/P.len*100).toFixed(1)+'% of its length','at',at.map(v=>v.toFixed(2)).join(','))}
console.log('species',tot,'with gaps',bad,'uncovered edges',holes);

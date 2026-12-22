// ===== species registry: parsing, the tree, terrain survival =====
// survival (0-9) by terrain: deep, shallows, swamp, forest, plains, desert, tundra, ice, mountains
const HAB={swamp:[0,5,9,5,2,0,0,0,0],shore:[0,8,8,4,3,1,0,0,0],forest:[0,1,5,9,5,1,2,0,3],plains:[0,1,3,6,9,4,3,0,2],desert:[0,0,1,2,6,9,1,0,3],
  cold:[0,1,1,4,6,0,9,6,4],alpine:[0,0,1,4,4,2,6,3,9],any:[0,2,5,8,8,6,5,2,6],sea:[9,9,2,0,0,0,0,0,0],coast:[4,9,5,1,1,0,0,0,0],air:[3,5,7,8,8,5,4,2,7]};
const SP=[],SPI={};
(function(){for(const line of(SPDATA_A+SPDATA_B).trim().split('\n')){if(!line.trim())continue;const f=line.split('|'),e=f[12].split('-'),fl=f[14]?f[14].split(','):[];
  const s={id:f[0],name:f[1],form:f[2],diet:f[3],hab:f[4],T:+f[5],tol:+f[6],size:+f[7],spd:+f[8],atk:+f[9],def:+f[10],from:f[11]?f[11].split(','):[],e0:+e[0],e1:+e[1],cost:+f[13],
    flags:fl,sap:fl.includes('S'),smart:fl.includes('s'),fly:fl.includes('F'),tough:fl.includes('X'),ms:(fl.find(x=>x.startsWith('m:'))||'').slice(2),
    start:fl.filter(x=>/^T\d$/.test(x)).map(x=>+x[1]),surv:HAB[f[4]].map(x=>x/9),kids:[],idx:SP.length};
  s.water=f[4]==='sea';s.air=s.fly;if(s.fly)s.surv=s.surv.map((x,i)=>Math.max(x,[.3,.5,.7,.8,.8,.5,.4,.2,.7][i]));
  SP.push(s);SPI[s.id]=s}
  for(const s of SP){s.anc=s.from.map(id=>{if(!SPI[id])throw new Error('unknown ancestor '+id+' of '+s.id);return SPI[id]});for(const a of s.anc)a.kids.push(s)}
  // steps to the nearest sapient species through the tree (used by the AI and by the hint arrows)
  for(const s of SP)s.dist=s.sap?0:99;let ch=true;while(ch){ch=false;for(const s of SP)for(const k of s.kids)if(k.dist+1<s.dist){s.dist=k.dist+1;ch=true}}})();
// Fossil ranges are often a few million years, which is a minute or two of play. Every kind gets a working era of at least SPAN My (e1);
// h1 keeps the fossil date. Bigger animals that really ended with a mass extinction still end with it.
const SPAN=50;for(const s of SP){s.h1=s.e1;if(s.sap)continue;let e=Math.min(s.e1,Math.max(0,s.e0-SPAN));for(const b of[252,66])if(s.size>=3&&s.e0>b&&s.h1>=b-5)e=Math.max(e,Math.min(s.h1,b));s.e1=e}
const SLACK=50;   // a species can be evolved up to this many My before its era begins, at no cost: being early is the reward for evolving fast
function speciesOk(s,mya){return mya<=s.e0+(s.sap?0:SLACK)}
// past its time: can still be evolved (a lagging clade is never locked out), but it will feed poorly
function speciesLate(s,mya){return mya<s.e1&&!s.sap}
// how well the era suits a species: 1 until its era ends, then falling to .3 over the next 42 My
const FRESH=30,eraEnd=(s,cs)=>s.sap?0:cs&&cs.born!=null?Math.min(s.e1,Math.max(0,cs.born-FRESH)):s.e1;   // whatever a clade evolves has at least this long, however late it arrives
function eraFit(s,mya,cs){const d=eraEnd(s,cs)-mya;return d<=0?1:Math.max(.3,1-d/60)}
// everything that descends from a species, for succession
const DESC=SP.map(s=>{const q=[s],d=new Set();while(q.length)for(const k of q.pop().kids)if(!d.has(k)){d.add(k);q.push(k)}return[...d].filter(k=>k!==s&&!k.sap)})
const SCENARIOS=[{id:0,name:'The full 360 million years',mya:360,start:1,blurb:'Amphibians crawl out of Carboniferous swamps. You have a very long way to go.'},
  {id:1,name:'The Mesozoic',mya:250,start:2,blurb:'The Great Dying has just emptied the world. Synapsids and archosaurs are both applying for the job.'},
  {id:2,name:'The Cenozoic',mya:65,start:3,blurb:'The dinosaurs are gone. A few small animals are looking at an empty planet and thinking about it.'}];

// Run with node test.cjs. Loads the same rules that play in the standalone HTML, without a browser.
const {readFileSync}=require('node:fs'),assert=require('node:assert/strict');
const source=readFileSync(__dirname+'/dawnbound.html','utf8').split('<script>')[1].split('// ===== Pixel art')[0];
const names=[...source.matchAll(/^(?:const|function|let) (?:\{[^}]*\}|([A-Za-z0-9_]+))/gm)].map(m=>m[1]).filter(Boolean),more=['goal','spot','living','total','rank','captain','canLead','masters','legends','myths','specialists','step4','EDGE','GRIT','GATE','ancients','greater','apex','finals'];
const R=Function(source+';return {'+[...new Set([...names,...more])].join()+'}')();
const {roles,schools,lines,only,branches,tierOf,seat,arts,signature,gifts,blessings,traits,travel,gait,gaitOf,unit,fight,turnSlot,routes,setOut,recall,approach,facing,zoneOf,step,settle,deploy,encamp,newGame,lands,land,goal,spot,total,living,captain,canLead,advance,picksFor,requirement,nextFor,rites,transfer,venture,trainedHP,XP,linesLeft,legTime,marchTime,helpers,clash,edgeOf,toughen,squadCap,everyone,nextTo}=R;
let checks=0;const ok=(v,m)=>{checks++;assert.ok(v,m)},eq=(a,b,m)=>{checks++;assert.deepEqual(a,b,m)};
const rng=seed=>{let s=seed>>>0;return()=>{s=(s+0x6D2B79F5)|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}};
const mk=(r,slot,o={})=>{const u=unit(r,slot,r+slot,only[r]||'m'),t=tierOf(r);if(seat[r])u.school=seat[r][0];if(schools.includes(r))u.school=r;u.xp=[0,0,20,70,160,270,370][t]||0;if(seat[r]&&t>=4)u.art=o.art??0;u.max=u.hp=trainedHP(u);return Object.assign(u,o)};

// ----- The tree: fifteen schools, two roads each, and no road ever meets another.
const all=Object.keys(roles).filter(r=>tierOf(r)>0),living2=all.filter(r=>seat[r]||schools.includes(r));
eq(schools.length,15);eq(living2.length,15+15*8);eq(all.length,164);
const parents=r=>Object.keys(branches).filter(p=>branches[p].includes(r));
for(const r of living2){eq(parents(r).length,1,r+' has one road in');ok(only[r],r+' belongs to one hall');ok(traits[r],r+' has a line of its own')}
for(const s of schools){
 eq(lines[s].length,2);ok(signature[s]&&signature[s][1].length===5&&arts[s].length===2,s);
 for(const road of lines[s]){eq(road.length,4);let at=s;for(const [k,r] of road.entries()){eq(tierOf(r),k+3);ok(branches[at].includes(r));at=r}ok(!branches[at],at+' is the end of the road')}
}
for(const k of [2,3])for(const s of schools)for(const road of lines[s])ok(gifts[road[k]],road[k]+' has a gift of its own');
eq(new Set(living2.map(r=>roles[r].slice(2).map(a=>a[0]).join())).size,living2.length,'no two classes share their actions');
eq([...'mf'].map(k=>schools.filter(s=>only[s]===k).length),[8,7]);
const reach=new Set(['recruit','drake','hollow','wyrm']);for(let n=-1;n!==reach.size;){n=reach.size;for(const r of [...reach])for(const x of branches[r]||[])reach.add(x)}
for(const r of all)ok(reach.has(r),r+' can be reached');
for(const r of all)ok(travel[gait[r]||'foot'],r+' travels');

// ----- Promotion: experience, service and deeds first, then a choice that lasts.
{
 const g=newGame(rng(3));g.gold=999;const s=g.squads[0];s.m=[mk('bolt',7)];const u=s.m[0];u.gender='m';u.xp=69;
 ok(requirement(u,'marks'));u.xp=400;u.trained=[0,3,3];u.wins=9;u.victories=9;u.done={dealt:999,felled:99,healed:999,taken:999,guards:99,clean:99};
 for(const [r,t] of [['marks',3],['sharp',4],['kingslay',5],['horizon',6]]){
  Object.assign(u,{trained:[3,3,3],wins:9,victories:9,done:{dealt:999,felled:99,healed:999,taken:999,guards:99,clean:99}});
  eq(requirement(u,r),'',r);const p=picksFor(u,r);
  if(t===4)eq(p.map(x=>x.kind),['art','art']);if(t>4)ok(p.length&&p.every(x=>x.kind==='mastery'));
  ok(advance(g,0,0,r,p.length?p.at(-1).i:0));eq(u.role,r);if(t===4)eq(u.art,1);
 }
 ok(u.mastery.reduce((a,b)=>a+b)===2);eq(u.history.at(-1),'horizon');
}

// ----- Battle: every event replays to the same end, whatever the squads and whichever way they are struck.
for(const z of ['front','left','right','rear'])eq([...Array(9).keys()].map(s=>turnSlot(s,z)).sort((a,b)=>a-b),[0,1,2,3,4,5,6,7,8]);
eq(turnSlot(7,'rear')<3,true);
{
 const roll=rng(11),pick=a=>a[Math.floor(roll()*a.length)],pool=Object.keys(roles).filter(r=>r!=='recruit'||1),fx=new Set(),seen=new Set();
 for(let n=0;n<4000;n++){
  const team=()=>{const used=new Set();return Array.from({length:1+Math.floor(roll()*5)},()=>{let s;do s=Math.floor(roll()*9);while(used.has(s));used.add(s);const r=pick(pool);seen.add(r);return mk(r,s,{art:Math.floor(roll()*2)})})};
  const a=team(),b=team(),zone=[pick(['front','left','rear']),pick(['front','left','right','rear'])],kinds=['volley','heal','shield','rally','hex'],o={zone,aim:[pick(Object.keys(R.aims)),pick(Object.keys(R.aims))],fall:pick(Object.keys(R.falls)),boost:[Math.floor(roll()*5),0],shield:[0,Math.floor(roll()*4)],aid:[0,1].map(()=>roll()<.4?[{kind:pick(kinds),power:3,name:'Aid',from:'x'}]:[])};
  const keep=JSON.stringify([a,b]),r=fight(a,b,o);eq(JSON.stringify([a,b]),keep,'a fight never touches the squads it was given');
  const view=[R.turned(a,zone[0]),R.turned(b,zone[1])];
  for(const e of r.events){
   fx.add(e.fx);ok(e.round>=1&&e.round<=3&&e.label);
   for(const h of e.changes){const u=view[h.team].find(u=>u.slot===h.slot);ok(u);assert.equal(u.hp+h.diff,h.hp,e.label);u.hp=h.hp;assert.ok(u.hp>=0&&u.hp<=u.max);assert.ok(!h.s||h.s.length===7)}
  }
  eq(view.map(v=>v.map(u=>u.hp)),r.sides.map(v=>v.map(u=>u.hp)));if(r.fellBack)ok(!r.won);
  if(n%40===0)eq(JSON.stringify(fight(a,b,o)),JSON.stringify(r),'the same squads always fight the same battle');
 }
 ok(seen.size===pool.length);for(const k of ['aid','arc','ember','hex','rain','maul','foxfire','toad','croak','charmed','shaken','blast','sweep','rear','lane','snipe','drain','guard','bless','heal','allheal','aegis','rally','chain','burn','twice','holy','magic','charm','hit'])ok(fx.has(k),k+' happens');
}
// A flank opens the ranks: the same squad does better from the side, and better still from behind.
{
 const mine=()=>[mk('sword',1),mk('banneret',0),mk('marks',4)],foe=()=>[mk('bastion',0),mk('bastion',1),mk('saint',7),mk('nova',8)];
 const left=z=>total(fight(mine(),foe(),{zone:['front',z]}).sides[1])/total(foe());
 ok(left('rear')<left('front'),'the rear is softer than the front');
}
// Orders: a squad told to leave at half health leaves between rounds.
{const r=fight([mk('recruit',1),mk('recruit',0)],[mk('chief',1),mk('giant',0)],{fall:'half'});ok(r.fellBack||!total(r.sides[0]));ok(!r.won)}

// ----- Ten maps: connected, walkable, and every site guarded from somewhere.
for(const [n,L] of lands.entries()){
 const g=newGame(rng(5));g.stage=n+1;const seen=new Set([0]),q=[0];while(q.length)for(const x of nextTo(g,q.pop()))if(!seen.has(x)){seen.add(x);q.push(x)}
 eq(seen.size,L.sites.length,L.name);ok(L.raids.length>=2&&L.raids.some(r=>r.aim!=='camp')||n<2,L.name+' sends more than one kind of column');
 for(const text of [...Object.values(L.foes),L.picket,...L.raids.map(r=>r.m),...L.sides.map(s=>s.m),L.relief?.m].filter(Boolean)){const m=R.host(text);ok(m.length<=5&&new Set(m.map(u=>u.slot)).size===m.length,text)}
 ok(deploy(g));ok(g.phase==='field');
 const sides=L.sites.map((_,x)=>x).filter(x=>x&&nextTo(g,x).some(f=>zoneOf(g,x,R.homeward(g,x),f)!=='front'));ok(sides.length>=1,L.name+' has a flank to find');
}

// ----- Marching: the leader's kind, facing, feints, neighbors, lines and wounds.
const field=(stage,...leads)=>{const g=newGame(rng(9));g.stage=stage;leads.forEach((r,i)=>g.squads[i].m=[mk(r,1),mk('knight',0),mk('knight',2)]);ok(deploy(g));g.foes=[];g.wave=99;return g};
{
 const g=field(1,'marks','cataphract','falcon'),[a,b,c]=g.squads;
 const road=nextTo(g,0).find(x=>!R.trail(g,0,x)[2]);ok(legTime(g,b,0,road)<legTime(g,{...a,m:[mk('knight',1)]},0,road),'riders are quicker on a road');
 ok(routes(g,0,goal(g)-1,c).length>=routes(g,0,goal(g)-1,a).length,'fliers have more ways to go');
 ok(!routes(g,0,goal(g),c).some(p=>p.length===1&&!nextTo(g,0).includes(goal(g))),'nobody lands inside the enemy seat');
}
{ // The first squad draws their eyes, the second finds their back.
 let tried=0;
 for(let st=1;st<=10;st++){
  const g=field(st,'banneret','banneret');
  for(let x=1;x<=goal(g);x++){
   if(!g.enemies[x])continue;const near=nextTo(g,x);if(near.length<2)continue;near.forEach(j=>{g.held[j]=true;g.enemies[j]=null;g.behind[j]=[]});
   const [p,q]=near;g.squads[0].at=p;g.squads[1].at=q;
   setOut(g,0,[x]);eq(facing(g,x),p,'they turn to whoever is seen first');
   const z=approach(g,1,[x]);eq(z,kindZone(g,x,p,q));if(z!=='front')tried++;
   step(g,.5);recall(g,0);eq(facing(g,x),p,'a feint holds their eyes');g.clock+=7;ok(facing(g,x)===R.homeward(g,x));break;
  }
 }
 ok(tried>=5,'side roads flank');
 function kindZone(g,x,p,q){return zoneOf(g,x,p,q)}
}
{ // Help from next door, and help for them.
 const g=field(3,'knight','marks','saint');const x=nextTo(g,0).find(x=>g.enemies[x]);
 const h=helpers(g,0,x,'assault');ok(h.length&&h.every(a=>R.helpKinds[a.kind]&&a.power>=0));g.squads[1].rest=5;ok(helpers(g,0,x,'assault').length<=h.length);
}
// ----- Beaten, wounded and fallen.
// `strong` soldiers are given 900 health for the fight, and their own again before it is settled.
const close=(g,b)=>{b.sides[0].forEach(u=>{u.max=trainedHP(u);u.hp=u.hp?u.max:0});settle(g,b)};
const strong=m=>{for(const u of m){u.hp=u.max=900}return m},foesAt=(g,x,hp)=>{g.enemies[x].forEach((u,k)=>{u.max=200;u.hp=hp[k]??0})};
{ // A line that breaks stays broken, and a garrison that holds keeps its wounds and its dead.
 const g=field(7,'banneret','banneret');const x=g.enemies.findIndex((e,i)=>e&&i!==goal(g)&&linesLeft(g,i)>1);ok(x>0);
 const near=nextTo(g,x)[0];g.held[near]=true;g.enemies[near]=null;g.behind[near]=[];g.squads[0].at=near;strong(g.squads[0].m)[0].xp=999;g.enemies[x].forEach(u=>u.hp=1);
 const n=linesLeft(g,x),b=clash(g,0,x,g.enemies[x],'assault',near);ok(b.won);close(g,b);eq(linesLeft(g,x),n-1);ok(!g.held[x]);
 g.squads[1].at=near;g.squads[1].m.forEach(u=>u.hp=1);g.enemies[x].forEach((u,k)=>{u.max=300;u.hp=k?200:0});const l=clash(g,1,x,g.enemies[x],'assault',near);ok(!l.won);settle(g,l);
 const hurt=g.enemies[x].map(u=>u.hp);for(let k=0;k<200;k++)step(g,.1);
 ok(g.enemies[x][0].hp===0,'the fallen of a garrison stay down');ok(g.enemies[x].some(u=>u.hp)&&g.enemies[x].every((u,k)=>hurt[k]?u.hp>hurt[k]:!u.hp),'the rest mend slowly');
}
{ // The enemy seat never falls on points.
 let seen=0;
 for(let st=1;st<=10;st++){
  const g=field(st,'banneret','banneret'),end=goal(g),near=nextTo(g,end)[0];g.relieved=true;g.held[near]=true;g.enemies[near]=null;g.squads[0].at=near;strong(g.squads[0].m);
  g.behind[end]=[];g.enemies[end].forEach(u=>{u.max=u.hp=240});
  const b=clash(g,0,end,g.enemies[end],'assault',near),raw=fight(g.squads[0].m,b.foes,{...b.view,aim:['near','near'],fall:'never'});ok(!b.won);
  if(raw.won){seen++;eq(b.pushed,living(b.sides[1]).length)}
  close(g,b);strong(g.squads[0].m);ok(!g.held[end]&&g.squads[0].at===near&&g.squads[0].rest>0,'pushed back like a loss');
  g.enemies[end].forEach(u=>{u.max=30;u.hp=1});const c=clash(g,0,end,g.enemies[end],'assault',near);
  if(!total(c.sides[1])){ok(c.won);close(g,c);ok(g.held[end],'the seat falls when everyone in it is down')}
 }
 ok(seen>=3,'some of those would have counted as wins on points');
}
{ // Beaten on points: a unit that kept most of its people falls in with the nearest outpost. One that lost half runs for the main base.
 const setup=(hp,rally)=>{const g=field(6,'banneret','banneret'),end=goal(g);const x=g.enemies.findIndex((e,i)=>i&&i!==end&&e?.length>=3&&!g.behind[i].length&&nextTo(g,i).some(j=>j&&j!==end&&g.enemies[j]));ok(x>0);
  g.rallies=rally;foesAt(g,x,hp);const b={...clash(g,0,x,g.enemies[x],'assault',nextTo(g,x)[0]),won:true,pushed:0};b.sides[1]=g.enemies[x].map(u=>({...u,post:u.slot}));b.sides[0]=g.squads[0].m.map(u=>({...u,post:u.slot}));settle(g,b);return {g,x,b,end}};
 { const {g,x,b,end}=setup([150,150,150,150,150],2),f=g.foes[0];ok(g.held[x]&&f.kind==='flee'&&!f.home&&f.goal!==end);eq(b.back[0],living(f.m).length);
   const to=f.goal,n=linesLeft(g,to);for(let k=0;k<400&&g.foes.includes(f);k++)step(g,.1);eq(linesLeft(g,to),n+1,'they join the defenders there');eq(R.rallies(g),2) }
 { const {g,x,end}=setup([150],2),f=g.foes[0];ok(f.home&&f.goal===end);let back=false;for(let k=0;k<900&&!back;k++)back=!!step(g,.1)?.rally;
   ok(back&&f.kind==='raid'&&f.m.every(u=>u.hp===u.max),'home, the fallen rise and they march out again');eq(R.rallies(g),1);eq(f.goal,x,'to take back what they lost') }
 { const {g}=setup([150],0),f=g.foes[0];ok(!f.home,'with no rallies left nobody comes back');const dead=f.m.filter(u=>!u.hp).length,to=f.goal;for(let k=0;k<400&&g.foes.includes(f);k++)step(g,.1);
   ok(g.behind[to].flat().concat(g.enemies[to]).filter(u=>!u.hp).length>=dead) }
 { const {g}=setup([0],2);eq(g.foes.length,0,'a unit that is wiped out is gone') }
 { const {g}=setup([1,0,0],2),f=g.foes[0];g.squads[1].at=f.path[0];g.held[f.path[0]]=true;g.enemies[f.path[0]]=null;g.behind[f.path[0]]=[];strong(g.squads[1].m);let hit=null;for(let k=0;k<400&&!hit;k++){const e=step(g,.1);if(e?.events)hit=e}
   ok(hit&&hit.i===1&&hit.foe===f.id,'a squad on their road stops them');close(g,hit);ok(!total(hit.sides[1])?!g.foes.includes(f):true) }
}
{ // Side missions go on until one side is down, whatever the standing orders say.
 const roll=rng(77),pool=Object.keys(roles),pick=a=>a[Math.floor(roll()*a.length)];let longest=0;
 for(let n=0;n<3000;n++){const team=()=>[0,4,8,1,6].slice(0,1+Math.floor(roll()*5)).map(s=>mk(pick(pool),s,{art:Math.floor(roll()*2)}));const r=fight(team(),team(),{last:true,fall:'never'});ok(!total(r.sides[0])||!total(r.sides[1]));eq(r.won,!total(r.sides[1])&&total(r.sides[0])>0);longest=Math.max(longest,r.events.at(-1).round)}
 ok(longest>3&&longest<20);
 const g=newGame(rng(5));g.squads[0].fall='half';const b=venture(g,0,0);ok(!b.fellBack&&(!total(b.sides[0])||!total(b.sides[1])));
}
{ // Rallies are limited, and there are more of them later on.
 eq([1,3,4,8,9,10].map(stage=>R.ralliesOf({stage,tour:1})),[1,1,2,2,3,3]);
 const g=field(9,'banneret');const end=goal(g);let used=0;for(let n=0;n<6;n++){g.enemies[end].forEach((u,k)=>{u.hp=k?u.max:0});g.mend[end]=g.clock+R.REFORM;for(let k=0;k<130;k++)step(g,.1);if(g.enemies[end][0].hp)used++}
 eq(used,3,'the main base calls its fallen back three times and no more');
}
{ // A squad driven off its ground drops back one outpost, not all the way to camp.
 let near=0;
 for(let st=2;st<=10;st++){
  const g=field(st,'banneret','banneret'),x=g.enemies.findIndex((e,i)=>i&&i!==goal(g)&&!nextTo(g,0).includes(i)&&nextTo(g,i).length>1);if(x<0)continue;
  const list=nextTo(g,x);for(const j of [x,...list.filter(j=>j&&j!==goal(g))]){g.held[j]=true;g.enemies[j]=null;g.behind[j]=[]}
  const s=g.squads[0],from=list.find(j=>j&&j!==goal(g))??list[0];s.at=x;s.m.forEach(u=>u.hp=9);const f=R.send(g,{name:'Test',aim:'camp',at:from,leg:6,path:[x],m:R.host('giant0 giant1 giant2')});f.elapsed=99;f.m.forEach(u=>u.hp=u.max=900);
  const b=step(g,.01);ok(b?.events&&!b.won);b.sides[0].forEach(u=>u.hp=Math.max(1,u.hp));settle(g,b);ok(g.held[s.at]&&nextTo(g,x).includes(s.at)||s.at===0);if(s.at)near++;
 }
 ok(near>=4);
}
{ // Idle squads mend on their own ground and stay ready. Marching ones do not.
 const g=field(2,'banneret','banneret');for(const s of g.squads)s.m.forEach(u=>{u.max=100;u.hp=50});g.squads[1].m[2].hp=0;g.foes=[];const [a,b]=g.squads;setOut(g,0,[nextTo(g,0)[0]]);g.enemies[a.path[0]]=null;const t=legTime(g,a,0,a.path[0])*.8;
 for(let k=0;k<t*10;k++)step(g,.1);ok(a.m[0].hp===50&&!b.rest,'no mending on the march');for(let k=0;k<100;k++)step(g,.1);ok(b.m[0].hp>60&&b.m[0].hp<80,'slow');eq(b.m[2].hp,0,'the fallen need a rite');
}
{ // A campaign saved by the previous version goes on.
 const g=field(5,'banneret','banneret');for(const k of ['rallies','beat'])delete g[k];g.mend[2]=5;const h=JSON.parse(JSON.stringify(g));h.behind[goal(h)]=h.behind[goal(h)]||[];for(let k=0;k<300;k++){const e=step(h,.1);if(e?.events)settle(h,e)}eq(R.rallies(h),2);
}
{ // The watch holds the gate for ten seconds, then the camp falls.
 const g=newGame(rng(4));ok(deploy(g));for(const s of g.squads){s.at=0;s.rest=9999}let gate=0,lost=0;
 for(let k=0;k<2000&&!lost;k++){const e=step(g,.1);if(e?.gate)gate=g.clock;if(e?.defeat)lost=g.clock}
 ok(gate&&lost&&lost-gate>=R.GATE-.2);ok(g.lost);
 const e0=edgeOf(g),foe0=toughen(g,R.host('axe1'))[0].max;encamp(g,false,rng(2));eq(g.toll,1);ok(edgeOf(g)<e0&&toughen(g,R.host('axe1'))[0].max<foe0,'a lost battle wears them down');
 ok(g.squads.some(captain)&&g.phase==='camp');
}
{ // A company wiped out late still gets captains to go on with.
 const g=newGame(rng(8));g.stage=9;deploy(g);for(const u of everyone(g))u.hp=0,u.banished=true;g.lost=true;encamp(g,false,rng(6));
 ok(g.squads.filter(captain).length>=3);ok(everyone(g).filter(u=>u.hp).length>=6);ok(g.squads.length<=squadCap(g));for(const s of g.squads)ok(s.m.length<=5&&new Set(s.m.map(u=>u.slot)).size===s.m.length);
}

// ----- Whole campaigns, played by someone who taps the next site, survive a save at every step.
for(let run=0;run<6;run++){
 const roll=rng(500+run);let g=newGame(roll),tries=0,events=0;
 while(g.tour===1&&tries<80){
  tries++;
  for(let i=0;i<g.squads.length;i++)for(let k=g.squads[i]?.m.length-1;k>=0;k--){const u=g.squads[i]?.m[k];if(!u)continue;if(!u.hp){if(!(g.gold>=R.price(u)&&rites(g,i,k,'revive')))rites(g,i,k,'bury');continue}const r=nextFor(u).find(r=>!requirement(u,r)&&g.gold>=R.trainingCost(r));if(r){const p=picksFor(u,r);advance(g,i,k,r,p[0]?.i??0)}}
  for(let k=0;k<20;k++){const i=g.squads.findIndex(s=>s.m.length<3),j=g.squads.findIndex((s,n)=>n!==i&&s.m.length<5);if(i<0||j<0||!transfer(g,i,0,j))break}
  while(g.gold>60&&R.recruit(g,roll));
  ok(deploy(g));
  for(let k=0;k<4000&&!g.lost&&!g.held[goal(g)];k++){
   for(const [i,s] of g.squads.entries()){if(s.path.length||s.rest||!captain(s)||g.siege===i)continue;
    if(total(s.m)<R.livingCap(s)){s.rest=R.restTime(s);continue}
    const f=R.nearest(g);if(f&&i===0&&s.at===0)continue;
    const opts=g.enemies.map((e,x)=>x).filter(x=>x&&!g.held[x]&&(x<goal(g)||!R.siegeBlock(g))).map(x=>routes(g,s.at,x,s)[0]).filter(Boolean).sort((a,b)=>a.length-b.length);if(opts[0]&&roll()<.3)setOut(g,i,opts[0])}
   const e=step(g,.25);if(e?.events){events++;settle(g,e)}
   if(k%200===0){const copy=JSON.stringify(g);ok(!/null,"role"|NaN/.test(copy));g=JSON.parse(copy)}
   for(const s of g.squads)assert.ok(s.m.length<=5&&s.m.every(u=>u.hp>=0&&u.hp<=u.max)&&new Set(s.m.map(u=>u.slot)).size===s.m.length);
  }
  encamp(g,!!g.held[goal(g)],roll);
 }
 ok(g.tour===2,'campaign '+run+' reaches the end');console.log('campaign',run+1,'won in',tries,'marches and',events,'fights');
}
console.log('ok',checks,'checks');

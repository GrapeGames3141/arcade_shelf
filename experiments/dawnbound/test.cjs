// Run with node test.cjs. Load the same simulation that plays in the standalone HTML.
const {readFileSync}=require('node:fs'),assert=require('node:assert/strict');
const source=readFileSync(__dirname+'/dawnbound.html','utf8').split('<script>')[1].split('// Low resolution painting tools')[0];
const names='newGame,step,settle,advance,fight,support,routes,total,unit,branches,roles,clash,level,schools,masters,rankProof,trainingCost,ability,clockLeft,price,rites,restore,leader,claim,legends,elders,apex,only,nextFor,fits,requirement,winsFor,canGrow,talent,traits,discipline,blessings,reflex,specialists,myths,ancients,finals,forms,deeds,doors,locked,tally,blank,enlist,rank,threat,XP,lands,land,goal,host,relics,tierOf,canLead,captain,deploy,encamp,tidy,recruit,transfer,appoint,venture,sideBlock,relicBlock,useRelic,squadCap,hireCost,seasoning,due,chronicle,everyone,nextTo,linked,siegeBlock,garrison,living,human,undead,dragons,deadArts,stagePay,GRACE,perk,warpath,veteran,toughen,fortBonus';
const X=Function(source+';return {'+names+'}')();
const {newGame:deal,step,settle,advance,fight,support,routes,total,unit,branches,roles,clash,level,schools,masters,rankProof,trainingCost,ability,clockLeft,price,rites,restore,leader,claim,legends,elders,apex,only,nextFor,fits,requirement,winsFor,canGrow,talent,traits,discipline,blessings,reflex,specialists,myths,ancients,finals,forms,deeds,doors,locked,tally,blank,enlist,rank,threat,XP,lands,land,goal,host,relics,tierOf,canLead,captain,deploy,encamp,tidy,recruit,transfer,appoint,venture,sideBlock,relicBlock,useRelic,squadCap,hireCost,seasoning,due,chronicle,everyone,nextTo,linked,siegeBlock,garrison,living,human,undead,dragons,deadArts,stagePay,GRACE,perk,warpath,veteran,toughen,fortBonus}=X;

// Captains and recruits are random in play. A seeded roll keeps these checks repeatable.
const dice=seed=>()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const newGame=(seed=7)=>deal(dice(seed));
// A test soldier in the first squad. Returns the index.
const add=(g,role,slot,gender='',name='Tester')=>{const s=g.squads[0];s.m=s.m.filter(u=>u.slot!==slot);return s.m.push(unit(role,slot,name,gender))-1};
// Give a soldier the record a class asks for.
const prove=(u,r)=>{
 if(u.role==='recruit'){Object.assign(u.life,{ranks:[1,1,1],felled:[1,1,1],braved:20,grudge:1,healed:20,unhurt:1});return}
 if(rankProof[r])u.trained[rankProof[r][0]]++;
 if(deeds[r]){const [k,n]=deeds[r][0];u.done[k]=n}
};
const atStage=(n,seed)=>{const g=newGame(seed);g.stage=n;g.jobs=land(g).sides.map(()=>false);return g};
// Tests of the map rules should not hang on who wins: g.soft leaves every enemy with one hit point.
const soften=g=>{for(const m of [...g.enemies,g.foe?.m])if(m)for(const u of m){u.hp=Math.min(u.hp,1);u.max=1}};
// A squad of myths, for missions that have to be won.
const mighty=(g,i)=>g.squads[i].m.forEach((u,k)=>{u.role='ever';u.school='knight';u.gender='m';u.xp=XP[4];u.slot=k;u.max=u.hp=roles.ever[1]+25});
function run(g,seconds){
 const log=[];
 for(let j=0;j<seconds*10;j++){
  if(g.soft)soften(g);
  const e=step(g,.1);
  if(!e||e.dirty)continue;
  if(e.events)settle(g,e);
  log.push(e);
 }
 return log;
}
function order(g,i,target){
 const s=g.squads[i];
 assert.ok(!s.rest&&!s.path.length);
 s.path=routes(g,s.at,target)[0];
 assert.ok(s.path?.length,'no road to '+target);
}
function verifyReplay(result,teams){
 const view=structuredClone(teams);
 for(const {changes} of result.events)for(const hit of changes){
  const u=view[hit.team].find(u=>u.slot===hit.slot);
  assert.equal(u.hp+hit.diff,hit.hp);
  u.hp=hit.hp;assert.ok(u.hp>=0&&u.hp<=u.max);
 }
 assert.deepEqual(view,result.sides);
}

// Every career in both halls, from a plain recruit to a myth. Each door needs its own proof.
const careers={m:new Set(),f:new Set()},fee=[0,20,30,45,60];
assert.deepEqual(XP,[20,70,160,270,370]);
for(const hall of ['m','f']){
 const trail=r=>{const n=nextFor({gender:hall},r);return n.length?n.flatMap(x=>trail(x).map(t=>[r,...t])):[[r]]};
 for(const path of trail('recruit')){
  const g=newGame(),k=add(g,'recruit',8,hall),u=g.squads[0].m[k],school=path[1];
  assert.equal(path.length,6);assert.equal(level(u),1);
  for(const [step,role] of path.slice(1).entries()){
   const wins=winsFor(role);
   u.xp=XP[step];u.victories=wins;u.fights=1;
   assert.ok(!advance(g,0,k,role),role+' needs a record');
   prove(u,role);
   if(step){
    const [kind,n]=deeds[role][0];
    if(deeds[role].length===1){u.done[kind]=n-1;assert.ok(!advance(g,0,k,role),role+' needs the whole deed');u.done[kind]=n}
    const kept=u.trained;u.trained=[0,0,0];assert.ok(!advance(g,0,k,role),role+' needs the right rank');u.trained=kept;
   }
   u.xp--;assert.ok(!advance(g,0,k,role),'needs XP');u.xp++;
   if(wins){u.victories--;assert.ok(!advance(g,0,k,role),'needs wins');u.victories++}
   assert.equal(trainingCost(role),fee[step]);
   if(step){g.gold=fee[step]-1;assert.ok(!advance(g,0,k,role),'needs gold')}
   g.gold=fee[step];assert.ok(advance(g,0,k,role),role);
   assert.equal(g.gold,0);assert.equal(u.school,school);assert.equal(u.fights,0);assert.equal(tierOf(role),step+2);
   assert.deepEqual(u.done,blank());assert.deepEqual(u.trained,[0,0,0]);
  }
  assert.deepEqual(u.history,path);assert.equal(level(u),6);assert.ok(!canGrow(u)&&myths.includes(u.role));
  assert.equal(talent(u).split('<br>').length,2);
  careers[hall].add(path.join('/'));
 }
}
assert.equal(careers.m.size,128);assert.equal(careers.f.size,124);

// The halls share no class past Recruit, and no branch crosses from one hall to the other.
for(const [tier,m,f] of [[schools,8,7],[specialists,16,14],[masters,10,8],[legends,6,6],[myths,4,3]]){
 assert.ok(tier.every(r=>only[r]),'shared class in '+tier);
 assert.equal(tier.filter(r=>only[r]==='m').length,m);assert.equal(tier.filter(r=>only[r]==='f').length,f);
}
for(const r of Object.keys(branches)){
 const [m,f]=['m','f'].map(gender=>nextFor({gender},r));
 if(!only[r]&&r!=='recruit')assert.equal(m.length,f.length,r);
 if(only[r]&&human({role:r}))for(const x of branches[r])assert.equal(only[x],only[r],r+' to '+x);
 const n=(only[r]==='f'?f:m).length;
 if(![...forms,'hollow','recruit','vampire','banshee','revenant','lich','barrow'].includes(r))assert.ok(n===2||n===3&&['cleric','charm'].includes(r),r);
}
assert.deepEqual(nextFor({gender:'m'},'recruit').sort(),[...schools].filter(r=>only[r]==='m').sort());
assert.deepEqual(nextFor({gender:'f'},'recruit').sort(),[...schools].filter(r=>only[r]==='f').sort());
// Nobody is ever asked for something their class cannot do from the ranks that count.
for(const p of Object.keys(branches))for(const r of branches[p])if(deeds[r]){
 const stances=(rankProof[r]||[0,1,2]).map(i=>ability({role:p},i)[2]),heals=fx=>['heal','allheal'].includes(fx);
 assert.ok(deeds[r].some(([k])=>['taken','clean'].includes(k)||stances.some(fx=>k==='guards'?fx==='guard':k==='healed'?heals(fx):!heals(fx))),p+' to '+r);
}

// What a recruit did decides which schools open.
{
 const open=(gender,record)=>{const u=unit('recruit',0,'Tester',gender);u.xp=XP[0];Object.assign(u.life,record);return nextFor(u).filter(r=>!requirement(u,r)).sort().join()};
 assert.equal(open('m',{}),'');assert.equal(open('f',{}),'');
 assert.equal(open('m',{ranks:[1,0,0]}),'knight');assert.equal(open('f',{ranks:[1,0,0]}),'spear');
 assert.equal(open('m',{ranks:[0,1,0]}),'bolt');assert.equal(open('f',{ranks:[0,1,0]}),'bow');
 assert.equal(open('m',{ranks:[0,0,1]}),'mage');assert.equal(open('f',{ranks:[0,0,1]}),'mystic');
 assert.equal(open('m',{ranks:[1,0,0],felled:[1,0,0],braved:12}),'axe,guard,knight');assert.equal(open('f',{ranks:[1,0,0],felled:[1,0,0],braved:12}),'amazon,spear');
 assert.equal(open('f',{ranks:[0,1,0],felled:[0,1,0]}),'bow');assert.equal(open('m',{ranks:[0,1,0],felled:[0,1,0]}),'blade,bolt');assert.equal(open('f',{ranks:[0,0,1],healed:8,grudge:1}),'cleric,hedge,mystic');assert.equal(open('m',{ranks:[0,0,1],healed:8}),'friar,mage');
 assert.equal(open('f',{ranks:[0,1,0],unhurt:1}),'bow,dance');assert.equal(open('m',{ranks:[0,1,0],unhurt:1}),'bolt');
 assert.equal(open('f',{ranks:[1,1,1],felled:[1,1,1],braved:20,grudge:1,healed:20,unhurt:1}),'amazon,bow,cleric,dance,hedge,mystic,spear');
 assert.equal(open('f',{ranks:[1,0,1],healed:8}),'cleric,mystic,spear');
 const u=unit('recruit',0,'Tester','m');u.xp=4;u.life.braved=7;u.life.ranks=[1,0,0];
 assert.equal(requirement(u,'guard'),'Endure 7 / 12 damage in front · 4 / 20 XP');assert.equal(requirement(u,'cleric'),'Women only');
}
// Drilling is camp work. It counts as one plain battle in the rank a recruit stands in.
for(const [slot,m,f] of [[0,'knight','spear'],[4,'bolt','bow'],[8,'mage','mystic']])for(const gender of ['m','f']){
 const g=newGame(),k=add(g,'recruit',slot,gender),u=g.squads[0].m[k];
 assert.ok(rites(g,0,k,'drill'));assert.equal(g.gold,55);assert.equal(u.xp,XP[0]);
 assert.deepEqual(nextFor(u).filter(r=>!requirement(u,r)),[gender==='m'?m:f]);
 const h=newGame(),j=add(h,'recruit',slot,gender);deploy(h);assert.ok(!rites(h,0,j,'drill'),'no drills in the field');
}
// A real battle writes the record. Retraining is camp work and only reaches schools already earned.
{
 const g=newGame(),s=g.squads[0],k=add(g,'recruit',0,'m');deploy(g);
 const b=clash(g,0,1,[unit('imp',0)],'assault'),t=tally(b,b.sides[0][k]);
 settle(g,b);const v=s.m[k];
 assert.deepEqual(v.done,t);assert.deepEqual(v.life.ranks,[1,0,0]);assert.equal(v.life.felled[0],t.felled);assert.equal(v.life.braved,t.taken);
 assert.equal(v.xp,11+Math.min(3,b.events.filter(e=>e.side===0&&e.slot===0).length));
 v.xp=XP[0];assert.ok(advance(g,0,k,'knight'));g.gold=60;
 v.life.ranks[2]=1;assert.ok(!rites(g,0,k,'mage'),'no retraining in the field');
 encamp(g,false);v.life.ranks[2]=0;
 for(const r of ['mage','bolt','friar','spear','bow'])assert.ok(!rites(g,0,k,r),r);
 v.life.ranks[2]=1;assert.ok(rites(g,0,k,'mage'));assert.equal(g.gold,45);assert.equal(v.school,'mage');
}

// Each playable class has three working stances. Battle playback reconstructs all HP exactly.
const playable=new Set([...Object.keys(branches),...Object.values(branches).flat(),'wyrm']);
assert.equal(playable.size,108);
for(const role of playable){
 assert.ok(tierOf(role)>0,role);
 if(!['recruit','drake'].includes(role))assert.ok(discipline[role]||traits[role],role);
 for(const p of [0,3,6])for(const text of [lands[2].foes[3],lands[5].foes[7],lands[9].foes[6]])for(const school of ['','friar','bard','hedge','amazon','bolt']){
  const army=[unit('knight',1,'A'),unit(role,p,'Tester'),unit('cleric',7,'B')].filter((u,i)=>i===1||u.slot!==p),foes=host(text);
  if(school)army.find(u=>u.name==='Tester').school=school;
  assert.ok(ability(army[1],p/3)[1]>0);
  verifyReplay(fight(army,foes),[army,foes]);
 }
}

// Talents, one at a time.
{
 const duel=(a,b)=>{const r=fight(a,b);verifyReplay(r,[a,b]);return r};
 const taught=(role,school,slot=0,name='Tester')=>Object.assign(unit(role,slot,name),{school});
 const dummy=(role='brute',slot=0,hp=400)=>Object.assign(unit(role,slot),{hp,max:hp});
 const hit=(r,label)=>r.events.filter(e=>e.label===label),first=(r,side,slot)=>r.events.find(e=>e.side===side&&(slot===undefined||e.slot===slot)&&!reflex.includes(e.label));
 // Riposte answers one close blow and stays quiet against spells and arrows.
 assert.equal(hit(duel([taught('blade','blade')],[dummy()]),'Riposte').length,3);
 assert.equal(hit(duel([taught('blade','blade')],[dummy('witch',3)]),'Riposte').length,0);
 // Fury starts below half health.
 const hew=hp=>{const u=unit('axe',0,'Tester');u.hp=hp;return -first(duel([u],[dummy('imp')]),0).changes[0].diff};
 assert.equal(hew(44),12);assert.equal(hew(20),15);
 const hex=u=>-first(duel([u],[dummy('witch',3)]),1).changes[0].diff;
 assert.equal(hex(unit('spear',0,'Tester')),8);assert.equal(hex(unit('bow',0,'Tester')),11);
 const reach=duel([unit('valkyrie',1,'Tester')],[dummy('imp',1),dummy('imp',4),dummy('imp',7),dummy('imp',0)]);
 assert.deepEqual(first(reach,0).changes.map(h=>h.slot),[1,4,7]);
 // School talents.
 assert.equal(ability(unit('bolt',3,'Tester'),1)[1],12);assert.equal(ability(unit('bolt',0,'Tester'),0)[1],7);
 const snack=duel([taught('recruit','friar')],[dummy()]);assert.equal(hit(snack,'Second helping').length,2);assert.equal(hit(snack,'Second helping')[0].changes[0].diff,3);
 const chase=unit('amazon',0,'Tester');chase.hp=20;const prey=Object.assign(dummy('imp'),{hp:5});
 assert.deepEqual(first(duel([chase],[prey,dummy('imp',8)]),0).changes.map(h=>h.diff),[-5,8]);
 const cursed=duel([unit('hedge',0,'Tester')],[dummy('imp')]).events.filter(e=>e.side===1);assert.equal(cursed[0].changes[0].diff,-5);
 const tune=duel([unit('bard',0,'Tester'),unit('bow',1,'Other')],[dummy('imp',8)]).events.filter(e=>e.side===0&&e.round===2);
 assert.equal(tune.find(e=>e.slot===0).changes[0].diff,-9);assert.equal(duel([unit('bard',0,'Tester'),unit('guard',1,'Other')],[dummy('imp',8)]).events.find(e=>e.slot===1&&e.side===0).changes[0].diff,-12);
 // Crowns cover the squad.
 const soak=r=>-first(duel([taught('bow','',0),unit(r,8,'Tester')],[dummy()]),1).changes[0].diff;
 assert.equal(soak('recruit'),9);assert.equal(soak('king'),7);assert.equal(soak('sunlord'),6);assert.equal(soak('sunlady'),9);assert.equal(soak('ever'),8);
 const lift=r=>-first(duel([unit('bow',0,'Tester'),unit(r,8,'Other')],[dummy('imp')]),0,0).changes[0].diff;
 assert.equal(lift('recruit'),6);assert.equal(lift('queen'),8);assert.equal(lift('sunlord'),7);assert.equal(lift('sunlady'),9);
 const last=r=>-duel([unit('bow',0,'Tester'),unit(r,8,'Other')],[dummy('imp')]).events.find(e=>e.side===0&&e.slot===0&&e.round===3).changes[0].diff;
 assert.equal(last('recruit'),6);assert.equal(last('song'),11);
 const flame=r=>-first(duel([unit('drake',0,'Cinder'),unit(r,8,'Tester')],[dummy('imp')]),0,0).changes[0].diff;
 assert.equal(flame('recruit'),15);assert.equal(flame('dragoon'),21);
 // The Colossus takes every single attack. The Fateweaver and Reaper cut loose threads.
 assert.ok(duel([unit('bow',0,'Tester'),unit('colossus',8,'Other')],[dummy('imp',6),dummy('brute',0)]).events.filter(e=>e.side===1).every(e=>e.changes[0].slot===8));
 const thread=r=>{const t=dummy('imp',0,100);t.hp=30;return first(duel([unit('guard',0,'Tester'),unit(r,8,'Other')],[t]),0).changes[0].hp};
 assert.equal(thread('recruit'),21);assert.equal(thread('fate'),0);
 const soul=dummy('imp',0,100);soul.hp=40;assert.equal(first(duel([unit('reaper',0,'Tester')],[soul]),0).changes[0].hp,0);
 // Second dawn saves one squadmate, once. A holy blow still banishes the undead.
 const frail=()=>{const u=unit('recruit',0,'Tester');u.hp=1;return u};
 const spared=duel([frail(),unit('seraph',8,'Other')],[dummy()]);
 assert.equal(hit(spared,'Second dawn').length,1);assert.equal(first(spared,1).changes[0].hp,1);
 const ghost=unit('hollow',0,'Tester');ghost.hp=1;
 assert.equal(hit(duel([ghost,unit('seraph',8,'Other')],[dummy('cantor')]),'Second dawn').length,0);
 // Round-start talents.
 assert.equal(hit(duel([unit('recruit',0,'Tester'),unit('moon',8,'Other')],[dummy()]),'Moonlight').length,2);
 assert.equal(hit(duel([unit('recruit',0,'Tester'),unit('dawnwyrm',4,'Other')],[dummy()]),'Warm light').length,2);
 assert.deepEqual(hit(duel([unit('starmother',8,'Tester')],[dummy('imp')]),'Silver rain').map(e=>e.changes[0].diff),[-5,-5,-5]);
 assert.deepEqual(hit(duel([unit('worldfire',8,'Tester')],[dummy('imp')]),'Wildfire').map(e=>e.changes[0].diff),[-4,-4,-4]);
 const turns=r=>[1,2,3].map(n=>duel([unit(r,3,'Tester')],[dummy('imp')]).events.filter(e=>e.side===0&&e.round===n).length);
 assert.deepEqual(turns('starfather'),[2,1,1]);assert.deepEqual(turns('stormcrown'),[2,1,1]);assert.deepEqual(turns('magus'),[1,1,1]);
 // Openers and hides.
 for(const [r,open,then] of [['dawn',27,17],['day',39,21]]){const e=duel([unit(r,3,'Tester')],[dummy('imp')]).events.filter(e=>e.side===0);assert.equal(e[0].changes[0].diff,-open);assert.equal(e[1].changes[0].diff,-then)}
 const scales=(r,foe,slot)=>-first(duel([unit(r,6,'Tester')],[dummy(foe,slot)]),1).changes[0].diff;
 assert.equal(scales('magma','brute',0),5);assert.equal(scales('solar','witch',3),7);assert.equal(scales('glacier','lord',0),9);assert.equal(scales('leviathan','lord',3),10);
 assert.equal(scales('wight','witch',3),7);assert.equal(scales('barrow','lord',0),8);assert.equal(scales('pale','brute',0),2);
 assert.equal(duel([unit('skylord',2,'Tester'),unit('knight',0,'Other')],[dummy()]).events[0].slot,2);
 assert.equal(ability(taught('magus','mage'),1)[1],33);assert.equal(ability(unit('banshee',3,'Tester'),1)[1],16);assert.equal(ability(taught('starfather','mage'),1)[1],37);
 // The women's arts. A charm costs the foe its next turn, once a battle; a blessing heals and wards;
 // a Dancer slips the first single blow each round; a Mystic's spells mend; the Fae queen's Glamour finds a new foe each round.
 const lull=duel([unit('siren',0,'Tester')],[dummy()]),swoon=hit(lull,'Charmed');
 assert.equal(swoon.length,1);assert.equal(swoon[0].fx,'charmed');assert.deepEqual(swoon[0].changes.map(h=>h.diff),[0]);
 assert.equal(lull.events.filter(e=>e.side===1&&e.round===1).length,1);assert.ok(lull.events.some(e=>e.side===1&&e.round>1&&e.changes[0].diff<0));
 const glam=duel([unit('fae',6,'Tester')],[dummy(),dummy('imp',3)]),marks=hit(glam,'Glamour').map(e=>e.changes[0].slot);
 assert.deepEqual(marks,[0,3]);assert.equal(hit(glam,'Charmed').length,2);
 const sore=()=>{const u=unit('recruit',0,'Other');u.hp=10;return u};
 const blessed=duel([sore(),unit('uni',3,'Tester')],[dummy()]);
 assert.ok(blessed.events.filter(e=>e.fx==='bless').every(e=>e.changes[0].slot===0&&e.changes[0].diff===12));
 assert.ok(blessed.events.some(e=>e.side===1&&e.changes[0].blocked&&!e.changes[0].miss));
 const twirl=duel([unit('dance',0,'Tester')],[dummy()]);
 assert.equal(twirl.events.filter(e=>e.side===1&&e.changes[0].miss).length,3);assert.equal(twirl.sides[0][0].hp,twirl.sides[0][0].max);
 assert.ok(duel([unit('dance',0,'Tester')],[dummy('witch',6)]).events.filter(e=>e.side===1).every(e=>!e.changes[0].miss&&e.changes[0].diff<0));
 assert.deepEqual(first(duel([sore(),unit('mystic',3,'Tester')],[dummy()]),0,3).changes.map(h=>h.team+':'+h.diff),['1:-11','0:3']);
 assert.deepEqual(hit(duel([sore(),unit('aurora',6,'Tester')],[dummy()]),'Northern lights').map(e=>e.round+':'+e.changes[0].diff),['2:-3','2:3','3:-3']);
 assert.deepEqual(hit(duel([unit('recruit',0,'Other'),unit('sunlady',6,'Tester')],[dummy()]),'Thorns').map(e=>e.changes[0].diff),[-4,-4,-4]);
 const worn=unit('guard',0,'Other');worn.hp=12;
 assert.deepEqual(hit(duel([worn,unit('grace',6,'Tester')],[dummy()]),'Morning star').map(e=>e.round+':'+e.changes[0].diff),['2:9']);
 assert.equal(hit(duel([unit('recruit',0,'Other'),unit('sunlady',6,'Tester')],[dummy('witch',6)]),'Thorns').length,0);
}

// Drakes grow three times. No step asks about gender.
for(const young of branches.drake)for(const old of branches[young])for(const last of branches[old]){
 const g=newGame(),k=add(g,'drake',4,'','Cinder'),u=g.squads[0].m[k];
 assert.equal(u.gender,'');assert.equal(tierOf('drake'),1);u.xp=XP[0];assert.ok(advance(g,0,k,young));
 u.xp=XP[2];assert.ok(!advance(g,0,k,old));u.victories=1;assert.ok(advance(g,0,k,old));assert.equal(g.gold,40);assert.ok(canLead(u),'an elder drake may lead');
 u.xp=XP[3];g.gold=45;u.victories=1;assert.ok(!advance(g,0,k,last));u.victories=2;assert.ok(advance(g,0,k,last));
 assert.ok(ancients.includes(u.role)&&!canGrow(u));
}

// A campaign starts with three random captains of the third tier, each with two raw recruits.
{
 const seen=new Set(),first=new Set();
 for(let n=0;n<80;n++){
  const g=newGame(n+1);
  assert.equal(g.phase,'camp');assert.equal(g.stage,1);assert.equal(g.squads.length,3);assert.equal(g.gold,70);
  assert.equal(new Set(everyone(g).map(u=>u.name)).size,9);
  for(const s of g.squads){
   const [head,...rest]=s.m;
   assert.ok(head.lead&&captain(s)===head&&leader(s)===head);assert.ok(specialists.includes(head.role));assert.equal(tierOf(head.role),3);assert.ok(human(head)&&head.hp===head.max);
   assert.equal(head.xp,XP[1]);assert.equal(level(head),3);assert.equal(head.history.length,3);assert.ok(branches[head.school].includes(head.role));assert.ok(fits(head,head.role)&&fits(head,head.school));
   assert.ok(!locked(head,head.school),'a captain earned the school behind the class');assert.ok(rankProof[head.role].includes(rank(head)));
   assert.equal(rest.length,2);assert.ok(rest.every(u=>u.role==='recruit'&&u.xp===0&&!canLead(u)));
   assert.equal(new Set(s.m.map(u=>u.slot)).size,3);
   seen.add(head.role);
  }
  assert.ok(rankProof[g.squads[0].m[0].role].includes(0),'the first captain can hold the front');
  assert.equal(new Set(g.squads.map(s=>s.m[0].school)).size,3,'three different schools');
  first.add(g.squads.map(s=>s.m[0].gender).join(''));
 }
 assert.ok(seen.size>18,'captains vary: '+seen.size);assert.ok(first.size>4);
}
// Recruits are luck: about half men and half women, always a spare name, never a repeat.
{
 const roll=dice(3),taken=[],met={m:0,f:0};
 for(let n=0;n<150;n++){const u=enlist(taken,0,roll);met[u.gender]++;assert.ok(!taken.includes(u.name));taken.push(u.name);assert.equal(nextFor(u).length,u.gender==='m'?8:7);assert.ok(u.look>=1&&u.look<=27)}
 assert.ok(met.m>50&&met.f>50,JSON.stringify(met));
}

// Only the third tier or higher may lead. Recruit counts as the first.
{
 for(const [r,t] of [['recruit',1],['knight',2],['paladin',3],['marshal',4],['king',5],['sunlord',6],['drake',1],['firewing',2],['magma',3],['worldfire',4],['hollow',1],['bone',2],['wyrm',2],['vampire',3],['lich',3],['dread',4],['reaper',5],['imp',0]])assert.equal(tierOf(r),t,r);
 const g=newGame(),s=g.squads[0],[head,a,b]=s.m;
 assert.ok(!appoint(g,0,1),'a recruit cannot lead');
 head.hp=0;assert.equal(captain(s),null);assert.equal(leader(s),a,'someone still carries the banner');
 deploy(g);assert.equal(garrison(g,0),1,'a leaderless squad holds nothing');
 Object.assign(a,unit('paladin',a.slot,a.name,'m'));assert.equal(captain(s),a,'the next qualified soldier takes over');
 head.hp=head.max;assert.equal(captain(s),head,'and hands back when the captain returns');
 assert.ok(appoint(g,0,1));assert.equal(captain(s),a);assert.ok(!head.lead);
}
// A squad that loses its only leader carries its wounded back to camp and cannot march again.
{
 const g=newGame(),s=g.squads[0];deploy(g);s.m[0].hp=1;s.m[0].slot=0;s.m[1].slot=4;s.m[2].slot=7;
 const b=clash(g,0,1,[Object.assign(unit('brute',0),{hp:300,max:300})],'assault');settle(g,b);
 assert.equal(s.m[0].hp,0);assert.ok(b.adrift);assert.equal(s.at,0);assert.equal(captain(s),null);
 assert.equal(clockLeft(g,s.m[0]),GRACE);g.gold=price(s.m[0]);assert.ok(rites(g,0,0,'revive'),'the camp site can still revive in time');assert.ok(captain(s));
}

// The ten battles. Every map is sound, every army is real and the bridge is the only way over a river.
{
 assert.equal(lands.length,10);
 const everyName=new Set();
 for(const [n,L] of lands.entries()){
  const g=atStage(n+1),end=goal(g),tag=L.name+': ';
  assert.ok(L.sites.length>=5&&L.sites.length<=9,tag+'size');assert.equal(L.sites[0][1],'camp');
  assert.equal(new Set(L.sites.map(s=>s[0])).size,L.sites.length);
  for(const [name,kind,p,q] of L.sites){assert.ok(name.length<=12,name);assert.ok(p>=0&&p<=1&&q>=0&&q<=1,name);assert.ok(!everyName.has(name),name+' is used twice');everyName.add(name)}
  assert.equal(L.sites[0][2],0);assert.equal(L.sites[end][2],1);
  // connected, and no road is listed twice
  const seen=new Set([0]),q=[0];while(q.length)for(const b of nextTo(g,q.shift()))if(!seen.has(b)){seen.add(b);q.push(b)}
  assert.equal(seen.size,L.sites.length,tag+'every site can be reached');
  assert.equal(new Set(L.roads.map(([a,b])=>Math.min(a,b)+'-'+Math.max(a,b))).size,L.roads.length);
  assert.ok(!linked(g,0,end),tag+'the enemy seat is never next to camp');
  if(L.river!==undefined){
   assert.equal(L.sites[L.river][1],'bridge');
   const near=new Set([0]),w=[0];while(w.length)for(const b of nextTo(g,w.shift()))if(b!==L.river&&!near.has(b)){near.add(b);w.push(b)}
   assert.ok(!near.has(end),tag+'no way round the bridge');
   const side=i=>L.sites[i][2]<L.sites[L.river][2];
   for(const [a,b] of L.roads)if(a!==L.river&&b!==L.river)assert.equal(side(a),side(b),tag+'road '+a+'-'+b+' stays on its bank');
   for(const [i,s] of L.sites.entries())if(i!==L.river)assert.ok(Math.abs(s[2]-L.sites[L.river][2])>=.2,tag+s[0]+' stands clear of the water');
  }else assert.ok(!L.sites.some(s=>s[1]==='bridge'));
  // armies
  const armies=[...Object.values(L.foes),L.picket,...L.raids.map(r=>r.m),...(L.relief?[L.relief.m]:[]),...L.sides.map(s=>s.m)];
  for(const text of armies){const m=host(text);assert.ok(m.length>=2&&m.length<=5,tag+text);assert.equal(new Set(m.map(u=>u.slot)).size,m.length,tag+text);assert.ok(m.every(u=>u.slot>=0&&u.slot<=8&&roles[u.role]))}
  assert.ok(L.foes[end],tag+'the seat is defended');assert.ok(!L.foes[0]);
  for(const k of Object.keys(L.foes))assert.ok(+k>0&&+k<=end);
  assert.ok(L.sites.some((s,i)=>i&&i<end&&!L.foes[i]),tag+'one site can be walked into');
  assert.ok(L.sites.some(s=>s[4]?.gold)&&L.sites.some(s=>s[4]?.join)&&L.sites.some(s=>s[4]?.aid==='volley'),tag+'gold, a volunteer and a tower');
  if(n)assert.ok(L.sites.some(s=>s[4]?.heal),tag+'somewhere to heal');
  for(const r of L.raids){assert.ok(r.from>0&&r.from<=end&&r.leg>=5&&r.need<L.sites.length);assert.ok(warpath(g,r.from,0))}
  assert.equal(L.raids[0].need,0,tag+'the first raid is already on the road');
  if(L.relief){assert.ok(L.relief.to>0&&L.relief.to<end);assert.ok(nextTo(g,end).length>1,tag+'a relief column needs a second gate')}
  assert.ok(L.sides.length>=1&&L.sides.length<=3);
  for(const s of L.sides){assert.ok(s.name&&s.text);for(const k of [s.prize.relic||[]].flat())assert.ok(relics[k],k);if(s.prize.beast&&s.prize.beast!=='elder')assert.ok(dragons.includes(s.prize.beast)||s.prize.beast==='wyrm')}
 }
 assert.ok(lands.filter(L=>L.river!==undefined).length>=2);assert.ok(new Set(lands.map(L=>L.biome)).size>=6);
 // Not everything is a castle.
 const kinds=lands.flatMap(L=>L.sites.map(s=>s[1])),count=k=>kinds.filter(x=>x===k).length;
 assert.equal(count('castle'),1);assert.ok(count('fort')<=8);assert.ok(new Set(kinds).size>=14,'kinds of site: '+new Set(kinds).size);
}
// Every class can be had by the end of the tenth battle: by promotion, by capture, by raising the fallen or by relic.
{
 const prizes=lands.flatMap(L=>L.sides.map(s=>s.prize)),beasts=new Set(prizes.map(p=>p.beast).filter(Boolean)),won=new Set(prizes.flatMap(p=>[p.relic||[]].flat()));
 assert.deepEqual([...won].sort(),Object.keys(relics).sort());
 for(const b of ['drake','firewing','tempest','wyrm','elder'])assert.ok(beasts.has(b),b);
 const have=new Set(['recruit','hollow',...[...beasts].flatMap(b=>b==='elder'?elders:[b]),...Object.values(relics).map(r=>r[1]).filter(Boolean)]);
 for(let grew=true;grew;){grew=false;for(const r of [...have])for(const n of branches[r]||[])if(!have.has(n)){have.add(n);grew=true}}
 assert.deepEqual([...have].sort(),[...playable].sort());
 // every relic comes early enough to finish its tree, and every relic has someone who can use it
 const firstAt=k=>lands.findIndex(L=>L.sides.some(s=>[s.prize.relic||[]].flat().includes(k)))+1;
 for(const k of Object.keys(relics))assert.ok(firstAt(k)<=7,k+' first appears at battle '+firstAt(k));
 assert.ok(lands.findIndex(L=>L.sides.some(s=>s.prize.beast==='drake'))<=1,'a drake by the second camp');
}

// Camp: recruiting, the reserve, transfers and new squads.
{
 const g=newGame(),s=g.squads[0];
 assert.equal(hireCost(g),30);assert.equal(seasoning(g),0);
 const a=recruit(g,dice(1)),b=recruit(g,dice(2));assert.ok(a&&b);assert.equal(g.gold,10);assert.equal(recruit(g),null,'no gold, no recruit');
 assert.equal(s.m.length,5);assert.ok(s.m.includes(a)&&s.m.includes(b));assert.equal(new Set(s.m.map(u=>u.slot)).size,5);
 g.gold=300;const c=recruit(g,dice(3));assert.ok(g.reserve.includes(c),'a full squad sends newcomers to the reserve');
 // moves
 assert.ok(!transfer(g,0,1,0));assert.ok(transfer(g,0,1,1));assert.equal(s.m.length,4);assert.equal(g.squads[1].m.length,4);
 assert.ok(transfer(g,-1,0,0));assert.ok(s.m.includes(c));assert.equal(g.reserve.length,0);
 assert.ok(!transfer(g,0,1,'new'),'a recruit cannot found a squad');
 const spare=add(g,'paladin',8,'m','Spare');assert.equal(squadCap(g),3);assert.ok(!transfer(g,0,spare,'new'),'three squads until the third battle');
 g.stage=3;assert.equal(squadCap(g),4);assert.ok(transfer(g,0,s.m.findIndex(u=>u.name==='Spare'),'new'));
 assert.equal(g.squads.length,4);assert.equal(g.selected,3);assert.equal(g.squads[3].name,'Lanterns');assert.equal(captain(g.squads[3]).name,'Spare');
 assert.deepEqual([1,2,3,4,5,6,7,8,9,10].map(n=>{g.stage=n;return squadCap(g)}),[3,3,4,4,5,5,6,6,6,6]);
 // the last soldier out closes the squad
 g.stage=3;assert.ok(transfer(g,3,0,-1));assert.equal(g.squads.length,3);assert.equal(g.reserve[0].name,'Spare');assert.ok(!g.reserve[0].lead);
 // in the field nobody moves
 deploy(g);assert.ok(!transfer(g,0,1,1));assert.equal(recruit(g),null);
 // later recruits have seen some fighting, and cost more
 for(const [n,xp,cost] of [[1,0,30],[3,0,30],[4,XP[0],40],[6,XP[1],50],[8,XP[2],60],[10,XP[3],70]]){
  const h=atStage(n);assert.equal(seasoning(h),xp);assert.equal(hireCost(h),cost);h.gold=cost;
  const u=recruit(h,dice(n));assert.equal(u.role,'recruit');assert.equal(u.xp,xp);assert.equal(h.gold,0);assert.ok(u.max>=27&&u.hp===u.max);
  assert.equal(nextFor(u).filter(r=>!requirement(u,r)).length,0,'still has to earn a school');
 }
}
// If nobody alive can lead and nobody can be brought back, a veteran answers the call.
{
 const g=newGame();g.gold=500;
 for(const s of g.squads){s.m[0].hp=0;s.m[0].until=GRACE}
 assert.equal(tidy(g,dice(5)),null,'fallen captains who can still be revived are help enough');
}
{
 const g=newGame();g.gold=0;
 for(const s of g.squads){s.m[0].hp=0;s.m[0].until=0}
 const help=tidy(g,dice(5));assert.ok(help&&canLead(help)&&specialists.includes(help.role));assert.ok(g.squads.some(captain));assert.ok(deploy(g));
 // bury a whole squad and it disbands
 const h=newGame();for(const u of h.squads[2].m)u.hp=0;
 for(let n=0;n<3;n++)assert.ok(rites(h,2,0,'bury'));
 assert.equal(h.squads.length,2);assert.equal(h.memorial.length,3);assert.equal(h.selected,0);
}

// Side missions: one outing per squad per camp, prizes for the winners.
{
 const g=atStage(2),s=g.squads[0];mighty(g,0);mighty(g,2);
 assert.equal(sideBlock(g,0,0),'');assert.equal(sideBlock(g,0,5),'Not here');
 const b=venture(g,0,0);assert.equal(b.mode,'side');assert.ok(b.won);verifyReplay(b,[s.m,b.foes]);
 const gold=g.gold;settle(g,b);
 assert.ok(g.jobs[0]);assert.deepEqual(g.spent,[s.name]);assert.equal(g.gold,gold);
 const drake=s.m.find(u=>u.role==='drake');assert.ok(drake,'the captured drake joins the squad that freed it');assert.equal(drake.name,'Cinder');assert.equal(drake.gender,'');assert.match(b.prize[0],/Cinder the Sun drake joins the Vanguard/);
 assert.ok(s.m.every(u=>u.hp===u.max),'camp tends the wounded');assert.ok(s.m.filter(u=>u.name!=='Cinder').every(u=>u.xp>XP[4]&&u.battles));
 assert.equal(sideBlock(g,0,1),'This squad has already gone out');assert.equal(venture(g,0,1),null);assert.equal(sideBlock(g,1,0),'Done');
 // a lost mission stays open for another squad
 for(const u of g.squads[1].m){u.max=u.hp=1}
 const lost=venture(g,1,1);assert.ok(!lost.won);settle(g,lost);assert.ok(!g.jobs[1]);assert.equal(sideBlock(g,2,1),'');
 assert.ok(g.squads[1].m.every(u=>!u.hp&&clockLeft(g,u)===GRACE),'the fallen can be revived until the company marches');
 assert.equal(sideBlock(g,1,1),'Needs a leader');
 const won=venture(g,2,1);settle(g,won);assert.ok(won.won);assert.equal(g.gold,gold+45);
 // marching closes the window; the next camp offers new missions
 deploy(g);assert.ok(g.squads[1].m.every(u=>clockLeft(g,u)===0));assert.equal(venture(g,2,0),null,'no side missions in the field');
 g.held[goal(g)]=true;encamp(g,true);assert.equal(g.stage,3);assert.deepEqual(g.jobs,[false,false]);assert.deepEqual(g.spent,[]);
}
// A full squad sends a captured beast to the reserve. Elder roosts give one of the four elders.
{
 const g=atStage(10),s=g.squads[0];
 while(s.m.length<5)s.m.push(unit('knight',8,'Filler'+s.m.length,'m'));
 mighty(g,0);
 const b=venture(g,0,0);settle(g,b);assert.ok(b.won);
 assert.equal(g.reserve.length,1);assert.ok(elders.includes(g.reserve[0].role));assert.equal(g.reserve[0].xp,XP[2]);assert.ok(canLead(g.reserve[0]));
 assert.match(b.prize[0],/waits in the reserve/);
}
// Relics are rare transforms: the greater dead from the living, and the oath that opens both halls.
{
 const g=newGame(),m=add(g,'paladin',0,'m','Man'),w=add(g,'sky',3,'f','Woman'),r=add(g,'recruit',6,'f','Raw'),d=add(g,'drake',8,'','Cinder'),s=g.squads[0];
 Object.assign(g.relics,{chalice:1,veil:1,crown:1,phylactery:1,brand:1,oath:2});
 assert.equal(relicBlock(s.m[w],'chalice'),'Men only');assert.equal(relicBlock(s.m[m],'veil'),'Women only');
 assert.equal(relicBlock(s.m[r],'crown'),'Needs a third-tier class');assert.equal(relicBlock(s.m[d],'crown'),'Living humans only');assert.equal(relicBlock(s.m[r],'oath'),'');
 assert.ok(!useRelic(g,0,w,'chalice'));assert.ok(useRelic(g,0,m,'chalice'));assert.equal(s.m[m].role,'vampire');assert.equal(g.relics.chalice,0);assert.ok(!useRelic(g,0,w,'chalice'),'spent');
 assert.ok(undead(s.m[m])&&canLead(s.m[m]));assert.equal(s.m[m].school,'');assert.deepEqual(s.m[m].history,['paladin','vampire']);assert.deepEqual(nextFor(s.m[m]),['dread']);
 assert.equal(relicBlock(s.m[m],'crown'),'Living humans only');
 assert.ok(useRelic(g,0,w,'veil'));assert.equal(s.m[w].role,'banshee');
 // the oathstone
 const u=s.m[r];assert.ok(!fits(u,'knight'));assert.ok(useRelic(g,0,r,'oath'));assert.ok(u.sworn&&fits(u,'knight'));assert.equal(relicBlock(u,'oath'),'Already sworn');assert.equal(nextFor(u).length,15);
 // sworn soldiers can take the other hall's relic as well
 Object.assign(u,{role:'paladin',school:'knight'});g.relics.veil=1;assert.equal(relicBlock(u,'veil'),'');
 deploy(g);assert.ok(!useRelic(g,0,r,'crown'),'relics are used in camp');
 // each of the greater dead climbs by wins: two as a form or by relic, four to the lords, six to the last
 for(const [k,[,role]] of Object.entries(relics))if(role){assert.equal(tierOf(role),3);assert.equal(winsFor(role),2)}
 assert.equal(winsFor('dread'),4);assert.equal(winsFor('reaper'),6);assert.equal(winsFor('marshal'),1);assert.equal(winsFor('king'),2);assert.equal(winsFor('sunlord'),3);
}

// A battle: marching out, the first raid, taking sites and their rewards.
{
 const g=newGame(),s=g.squads;
 assert.ok(deploy(g));assert.equal(g.phase,'field');assert.deepEqual(g.held,[true,false,false,false,false]);assert.ok(!deploy(g));
 assert.deepEqual(g.enemies.map(e=>e&&e.length),[null,2,null,2,4]);
 assert.equal(g.foe.name,'Ash Wolves');assert.deepEqual(g.foe.path,[3,1,0]);assert.deepEqual(threat(g).map(Math.ceil),[0,24],'their own sites are not the threat');
 assert.equal(g.enemies[1][0].max,roles.imp[1]-5,'the first battle goes easy');g.soft=true;
 // an unguarded village: a volunteer joins the squad that walks in
 order(g,1,2);const [first]=run(g,4);assert.ok(first.reward&&first.joined);assert.equal(s[1].m.length,4);assert.ok(g.held[2]);assert.equal(first.gold,0);
 // the tower pays gold once, and a squad waiting there supports the attack next door
 order(g,0,1);const [b]=run(g,4);assert.ok(b.won&&b.first);assert.equal(b.gold,25);assert.equal(g.gold,95);
 const aid=support(g,1,3);assert.deepEqual([aid.kind,aid.power,aid.site],['volley',9,1]);assert.equal(support(g,0,3),null,'the attacker cannot support itself');
 s[0].rest=3;assert.equal(support(g,1,3),null,'a resting squad supports nobody');s[0].rest=0;
 assert.equal(routes(g,0,4).length,0);assert.deepEqual(routes(g,1,3)[0],[3]);
 // the raid comes on; a squad in its way defends
 const fights=run(g,20).filter(e=>e.events);assert.ok(fights.length&&fights.every(e=>e.won));assert.equal(g.foe,null);assert.ok(g.gold>=115);
 // take the rest and the seat
 order(g,1,3);run(g,4);assert.ok(g.held[3]);order(g,1,4);const end=run(g,4).find(e=>e.events);
 assert.ok(end.won);assert.ok(g.held[4]);assert.equal(step(g,1),null,'the battle is over');
 for(const u of s[0].m)u.hp=5;
 const gold=g.gold;assert.equal(encamp(g,true),stagePay(newGame()));assert.equal(g.gold,gold+50);assert.equal(g.stage,2);assert.equal(g.phase,'camp');
 assert.ok(everyone(g).every(u=>u.hp===u.max));assert.deepEqual(g.paid,[]);assert.equal(land(g).name,'Goldmead');
}
// An undefended camp falls to the raid. The battle is fought again and nothing is paid twice.
{
 const g=newGame();deploy(g);g.soft=true;order(g,0,1);order(g,1,2);order(g,2,2);
 const log=run(g,5);assert.ok(log.some(e=>e.reward));const gold=g.gold,size=everyone(g).length;
 for(const s of g.squads)s.rest=99;
 assert.ok(run(g,40).some(e=>e.defeat));assert.ok(g.lost);assert.equal(step(g,1),null);
 assert.equal(encamp(g,false),0);assert.equal(g.stage,1);assert.equal(g.phase,'camp');assert.ok(!g.lost);assert.equal(g.gold,gold);
 deploy(g);order(g,0,1);order(g,1,2);const again=run(g,5);
 assert.ok(again.every(e=>!e.gold&&!e.joined),'no second purse, no second volunteer');assert.equal(g.gold,gold);assert.equal(everyone(g).length,size);
}
// The dead: a window of map time at the camp site, then only undeath or a grave. Camp keeps the window open.
{
 const g=newGame(),s=g.squads[0];deploy(g);
 s.m[1].hp=1;s.m[1].slot=1;s.m[0].slot=3;s.m[2].slot=7;
 const b=clash(g,0,1,[Object.assign(unit('brute',0),{hp:3,max:3})],'assault');settle(g,b);
 const u=s.m[1];assert.ok(b.won);assert.deepEqual(b.fallen,[u.name]);assert.equal(u.xp,0);
 assert.ok(!rites(g,0,1,'revive')&&!rites(g,0,1,'raise'),'not away from camp');assert.ok(!rites(g,0,1,'bury'),'no burials in the field');
 restore(s.m);assert.equal(u.hp,0);
 order(g,0,0);assert.ok(run(g,4).some(e=>e.hospital));assert.equal(clockLeft(g,u),GRACE-4);
 g.gold=price(u)-1;assert.ok(!rites(g,0,1,'revive'));g.gold=price(u);assert.ok(rites(g,0,1,'revive'));assert.equal(u.hp,u.max);assert.equal(g.gold,0);
 // too late
 u.hp=0;u.until=g.clock;assert.ok(!rites(g,0,1,'revive'));
 encamp(g,false);assert.equal(clockLeft(g,u),0);assert.ok(rites(g,0,1,'raise'));assert.equal(u.role,'hollow');assert.ok(!rites(g,0,1,'mage'));
 // a soldier who falls late comes back to camp in time, and stays in time until the march
 u.hp=0;u.until=GRACE;assert.equal(clockLeft(g,u),GRACE);g.gold=100;assert.ok(rites(g,0,1,'revive'));
 u.hp=0;u.until=GRACE;deploy(g);assert.equal(clockLeft(g,u),0);
}
// Raised from the fallen, a Hollow takes the form of the rank it survives in and climbs by wins.
for(const gender of ['m','f'])for(const path of forms)for(const final of nextFor({gender},path)){
 const g=newGame(),k=add(g,'knight',4,gender),s=g.squads[0],me=()=>s.m[k];me().hp=0;me().until=0;
 assert.ok(rites(g,0,k,'raise'));assert.equal(me().role,'hollow');assert.equal(me().hp,me().max);
 deploy(g);
 assert.ok(!advance(g,0,k,path));
 const want=3*forms.indexOf(path),other=s.m.find(v=>v!==me()&&v.slot===want);
 if(other)other.slot=[1,2,5,8].find(p=>!s.m.some(v=>v.slot===p));me().slot=want;
 const win=()=>{const b=clash(g,0,1,[unit('imp',0)],'assault');assert.ok(b.won);settle(g,b);g.held[1]=false};
 win();assert.ok(forms.filter(x=>x!==path).every(x=>!advance(g,0,k,x)));assert.ok(advance(g,0,k,path));
 win();assert.ok(!advance(g,0,k,final));win();assert.ok(advance(g,0,k,final));assert.equal(me().role,final);assert.ok(canLead(me()));
 const [last]=nextFor(me());assert.equal(nextFor(me()).length,1);assert.equal(last,gender==='m'?'dread':'nightq');
 for(let n=0;n<3;n++){win();assert.ok(!advance(g,0,k,last))}win();assert.ok(advance(g,0,k,last));
 for(let n=0;n<6;n++){assert.ok(!canGrow(me()));win()}
 prove(me(),'reaper');assert.ok(advance(g,0,k,'reaper'));assert.ok(!canGrow(me()));assert.equal(tierOf(me().role),5);
}
{
 const g=newGame(),k=add(g,'drake',4,'','Cinder');g.squads[0].m[k].hp=0;
 assert.ok(rites(g,0,k,'raise'));assert.equal(g.squads[0].m[k].role,'wyrm');
}
// Ordinary lethal damage reforms an undead soldier. A Cantor banishes them instead.
for(const role of ['brute','cantor']){
 const g=newGame(),s=g.squads[0];deploy(g);
 s.m=[unit('hollow',5,'Bryn')];s.m[0].hp=1;
 const b=clash(g,0,1,[Object.assign(unit(role,0),{hp:900,max:900})],'assault');settle(g,b);
 const k=0,u=s.m[0];
 if(role==='brute'){assert.equal(u.hp,Math.ceil(u.max/2));assert.deepEqual(b.risen,['Bryn'])}
 else{
  assert.equal(u.hp,0);assert.ok(u.banished);assert.equal(clockLeft(g,u),0);
  encamp(g,false);for(const action of ['revive','raise'])assert.ok(!rites(g,0,k,action));
  assert.ok(rites(g,0,k,'bury'));assert.ok(g.memorial[0].banished);assert.ok(!s.m.includes(u));
 }
}

// Rivergate: nothing crosses the river except over the bridge, raiders included.
{
 const g=atStage(3);deploy(g);
 const B=land(g).river;assert.equal(B,3);
 assert.ok(g.foe.path.includes(B),'the raid comes over the bridge');
 for(const far of [4,5,6])assert.equal(routes(g,0,far).length,0);
 g.held[1]=g.held[2]=true;for(const far of [4,5,6])assert.equal(routes(g,1,far).length,0);
 g.held[B]=true;assert.deepEqual(routes(g,1,4)[0],[3,4]);assert.deepEqual(routes(g,2,5)[0],[3,5]);
 for(const from of [4,5,6])assert.ok(warpath(g,from,0).includes(B));
 // a squad on the bridge stops every raid from reaching the near bank
 const h=atStage(3);deploy(h);h.soft=true;
 for(const j of [1,2,3])h.held[j]=true;h.enemies[2]=h.enemies[3]=null;h.squads[0].at=3;
 const log=run(h,60);assert.ok(log.some(e=>e.events&&e.mode==='defend'&&e.to===3&&e.won));assert.ok(!h.lost&&h.held[1]&&h.held[2]&&h.held[0]);
}
// Ironwood: a siege needs the supply site, and the relief column rides for it by the other gate.
{
 const make=()=>{const g=atStage(5);deploy(g);g.soft=true;g.foe=null;g.wave=9;for(const j of [1,2,3,4,5,6]){g.held[j]=true;g.enemies[j]=null}return g};
 let g=make();assert.equal(land(g).relief.to,3);
 g.held[3]=false;assert.equal(siegeBlock(g),'Secure Forkstone first.');g.held[3]=true;assert.equal(siegeBlock(g),'');
 // strike from the War Camp: the riders leave by the other road and make for Forkstone
 g.squads[0].at=6;order(g,0,7);
 const [alarm]=run(g,.2);assert.match(alarm.alert,/Iron Riders are moving through Oakshrine to Forkstone/);
 assert.equal(g.siege,0);assert.deepEqual(g.foe.path,[5,3]);assert.equal(g.foe.kind,'relief');assert.equal(siegeBlock(g),'Stop the Iron Riders first.');
 // unopposed, they take both and the siege breaks off
 const log=run(g,12);assert.ok(log.some(e=>/Forkstone fell/.test(e.alert||'')));assert.equal(g.siege,null);assert.ok(!g.held[3]&&!g.held[5]);assert.equal(g.squads[0].at,6);assert.ok(!g.held[7]);
 // with a squad on their road the siege goes in, supported from the shrine next door
 g=make();g.squads[0].at=6;g.squads[1].at=5;order(g,0,7);
 const fights=run(g,14).filter(e=>e.events);
 assert.deepEqual(fights.map(e=>e.mode),['defend','assault']);assert.ok(fights.every(e=>e.won));assert.equal(fights[1].aid.kind,'heal');assert.ok(g.held[7]);
 assert.equal(fights[1].foes[0].max,1+fortBonus(g,7),'the seat is fortified');assert.equal(fortBonus(g,7),9);
}

// Experience: slower than before, harder soldiers for it, and a faster road for those behind the campaign.
{
 assert.deepEqual([1,2,3,4,5,6,7,8,9,10].map(n=>due(atStage(n))),[1,2,2,3,3,4,4,5,5,6]);
 const gain=(stage,xp)=>{const g=atStage(stage),k=add(g,'recruit',8,'m');deploy(g);const u=g.squads[0].m[k];u.xp=xp;
  const b=clash(g,0,1,[Object.assign(unit('imp',0),{hp:1,max:1})],'assault');settle(g,b);return b.gains.find(x=>x.name==='Tester').gain};
 assert.equal(gain(1,0),11);assert.equal(gain(4,0),11+8);assert.equal(gain(10,0),11+20);assert.equal(gain(10,XP[3]),11+4);assert.equal(gain(10,XP[4]),11);
 const u=unit('recruit',0,'T');assert.equal(u.max,27);u.xp=XP[2];u.max=u.hp=27+15;assert.equal(level(u),4);
 const v=unit('knight',0,'K');assert.equal(v.max,roles.knight[1]+5,'a trained soldier starts a level up');
 assert.equal(unit('imp',0).max,roles.imp[1],'the enemy gains nothing from this');
}

// A plain, cautious player finishes all ten battles, and the top classes arrive near the end, not the middle.
function campaign(seed){
 const roll=dice(seed),g=deal(roll),log={master:0,legend:0,myth:0,fights:0,deaths:0,tries:0};
 const promote=()=>{for(let did=true;did;){did=false;g.squads.forEach((s,i)=>s.m.forEach((u,k)=>{
   const o=u.hp?nextFor(u).filter(r=>!requirement(u,r)&&g.gold>=trainingCost(r)):[];
   if(o.length&&advance(g,i,k,o[Math.floor(roll()*o.length)]))did=true}))}
  for(const s of g.squads)for(const u of s.m){
   const next=nextFor(u).filter(r=>rankProof[r]);
   if(u.hp&&tierOf(u.role)<3&&g.stage>3&&rank(u)<2){const free=[7,6,8,4,3,5].find(c=>!s.m.some(v=>v.slot===c));if(free>5)u.slot=free}
   else if(u.hp&&next.length&&!next.some(r=>rankProof[r].includes(rank(u)))){const row=rankProof[next[0]][0],free=[0,1,2].map(c=>row*3+c).find(c=>!s.m.some(v=>v.slot===c));if(free!==undefined)u.slot=free}
  }
  for(const [k,t] of [['master',4],['legend',5],['myth',6]])if(!log[k]&&everyone(g).some(u=>human(u)&&tierOf(u.role)>=t))log[k]=g.stage;
 };
 const mend=()=>g.squads.forEach((s,i)=>{for(let k=s.m.length-1;k>=0;k--){const u=s.m[k];if(u.hp)continue;
  if(clockLeft(g,u)>0&&g.gold>=price(u)&&rites(g,i,k,'revive'))continue;
  if(g.phase==='camp'&&!(roll()<.35&&rites(g,i,k,'raise')))rites(g,g.squads.indexOf(s),k,'bury')}});
 const organize=()=>{
  for(const s of g.squads)if(!captain(s)&&s.m.length<5){const k=g.reserve.findIndex(canLead);if(k>=0)transfer(g,-1,k,g.squads.indexOf(s))}
  while(g.squads.length<squadCap(g)){
   const k=g.reserve.findIndex(canLead);if(k>=0){transfer(g,-1,k,'new');continue}
   const d=g.squads.find(q=>q.m.filter(canLead).length>1);if(!d)break;
   transfer(g,g.squads.indexOf(d),d.m.findIndex(v=>canLead(v)&&v!==captain(d)),'new');
  }
  for(let k=g.reserve.length-1;k>=0;k--){const s=g.squads.filter(q=>q.m.length<5).sort((a,b)=>a.m.length-b.m.length)[0];if(s)transfer(g,-1,k,g.squads.indexOf(s))}
  for(;;){const s=g.squads.filter(q=>q.m.length<(g.stage<3?4:5)).sort((a,b)=>a.m.length-b.m.length)[0];if(!s||g.gold<hireCost(g)+20)break;g.selected=g.squads.indexOf(s);if(!recruit(g,roll))break}
  g.squads.forEach((s,i)=>s.m.forEach((u,k)=>{if(u.hp&&u.role==='recruit'&&!u.battles&&g.stage>1&&g.gold>=35)rites(g,i,k,'drill')}));
 };
 const resolve=(b,stand)=>{
  const risk=b.events.findIndex(e=>e.changes.some(h=>h.team===0&&!h.hp&&h.diff<0&&(!undead(b.sides[0].find(u=>u.slot===h.slot))||e.fx==='holy')));
  const dying=risk<0?[]:b.events[risk].changes.filter(h=>!h.team&&!h.hp&&h.diff<0).map(h=>b.sides[0].find(u=>u.slot===h.slot));
  log.fights++;
  if(risk>=0&&!stand&&(!b.won||dying.some(u=>u.lead)||roll()<.5)){
   b.withdrawn=true;b.won=false;const view=[g.squads[b.i].m,b.foes].map(a=>a.map(u=>({...u})));b.events=b.events.slice(0,risk);
   for(const e of b.events)for(const h of e.changes)view[h.team].find(u=>u.slot===h.slot).hp=h.hp;b.sides=view;
  }else log.deaths+=b.sides[0].filter(u=>!u.hp).length-g.squads[b.i].m.filter(u=>!u.hp).length;
  verifyReplay({events:b.events,sides:b.sides},[g.squads[b.i].m,b.foes]);
  settle(g,b);
 };
 const camp=()=>{
  mend();promote();organize();promote();
  for(const k of Object.keys(g.relics))g.squads.forEach((s,i)=>s.m.forEach((u,j)=>{if(g.relics[k]>0&&!relicBlock(u,k)&&u!==captain(s))useRelic(g,i,j,k)}));
  land(g).sides.forEach((job,j)=>{
   for(const i of g.squads.map((s,i)=>i).filter(i=>!sideBlock(g,i,j)).sort((a,b)=>total(g.squads[b].m,'max')-total(g.squads[a].m,'max')).slice(0,2)){const b=!g.jobs[j]&&venture(g,i,j);if(b)resolve(b)}
  });
  mend();promote();organize();
 };
 const field=()=>{
  const tried={};
  for(let tick=0;tick<9000;tick++){
   const e=step(g,.1);
   if(e?.events){const k=e.mode+e.to;tried[k]=(tried[k]||0)+1;resolve(e,tried[k]>2||e.mode!=='assault'&&e.to===0);promote()}
   if(e?.defeat||g.lost)return false;
   if(g.held[goal(g)])return true;
   if(e?.hospital||tick%10===0)mend();
   if(tick%5)continue;
   const idle=g.squads.map((s,i)=>i).filter(i=>{const s=g.squads[i];return !s.path.length&&!s.rest&&captain(s)&&g.siege!==i});
   const go=(i,to)=>{const s=g.squads[i],p=routes(g,s.at,to)[0];if(p){s.path=p;s.elapsed=0;idle.splice(idle.indexOf(i),1)}};
   const strong=(a,b)=>total(g.squads[b].m)-total(g.squads[a].m);
   for(const i of idle.slice()){const s=g.squads[i];if(total(s.m)<.7*total(living(s.m),'max')){s.rest=8;idle.splice(idle.indexOf(i),1)}}
   if(g.foe){
    const [t]=threat(g);
    if(!g.squads.some(s=>(s.at===t&&!s.path.length&&captain(s))||s.path.at(-1)===t)){
     const pick=idle.slice().sort(strong).find(i=>g.squads[i].at===t||routes(g,g.squads[i].at,t).length);
     if(pick!==undefined&&g.squads[pick].at!==t)go(pick,t);else if(pick!==undefined)idle.splice(idle.indexOf(pick),1);
    }else{const k=idle.find(i=>g.squads[i].at===t);if(k!==undefined)idle.splice(idle.indexOf(k),1)}
   }
   const end=goal(g),r=land(g).relief,might=j=>g.enemies[j]?total(g.enemies[j])+g.enemies[j].length*fortBonus(g,j):0;
   const open=[...Array(end+1).keys()].filter(j=>!g.held[j]&&nextTo(g,j).some(n=>g.held[n])&&!g.squads.some(s=>s.path.at(-1)===j));
   const rest=open.filter(j=>j!==end).sort((a,b)=>might(b)-might(a));
   for(const j of rest){
    let i=idle.slice().sort((a,b)=>-strong(a,b)).find(i=>total(g.squads[i].m)>=1.25*might(j));
    if(i===undefined&&j===rest.at(-1)&&!g.foe&&!g.squads.some(s=>s.path.length||s.rest))i=idle.slice().sort(strong)[0];
    if(i!==undefined)go(i,j);
   }
   if(!rest.length&&open.includes(end)&&!g.foe&&g.siege===null&&idle.length){
    const line=idle.slice().sort(strong);
    if(r&&g.held[r.to]&&line.length>1&&g.squads[line.at(-1)].at!==r.to)go(line.at(-1),r.to);
    if(!siegeBlock(g))go(line[0],end);
   }
  }
  return false;
 };
 let fails=0;
 while(g.tour===1&&fails<4){
  camp();log.tries++;assert.ok(deploy(g),'someone can always lead');
  const won=field();fails=won?0:fails+1;
  encamp(g,won,roll);chronicle(g);
  assert.ok(everyone(g).every(u=>tierOf(u.role)>0&&(!only[u.role]||only[u.role]===u.gender||u.sworn)),'every soldier holds a class open to them');
  assert.ok(g.squads.length<=squadCap(g)||g.tour>1);assert.ok(g.squads.every(s=>s.m.length&&s.m.length<=5&&new Set(s.m.map(u=>u.slot)).size===s.m.length));
 }
 return {g,log};
}
const runs=[11,23,37,58].map(campaign);
for(const {g,log} of runs){
 assert.equal(g.tour,2,'the tenth battle was won');assert.equal(g.stage,1);assert.equal(squadCap(g),6);
 assert.ok(log.tries<=13,'few battles had to be fought twice: '+log.tries);
 assert.ok(log.master>=2&&log.master<=4,'first master at battle '+log.master);
 assert.ok(log.legend>=5&&log.legend<=8,'first legend at battle '+log.legend);
 assert.ok(!log.myth||log.myth>=7,'first myth at battle '+log.myth);
 assert.ok(g.squads.length>=5,'the company grew to '+g.squads.length+' squads');
 assert.ok(log.deaths/log.fights<.3,'deaths per fight '+(log.deaths/log.fights).toFixed(2));
 assert.ok(everyone(g).some(u=>tierOf(u.role)>=5));
}
assert.ok(runs.some(r=>r.log.myth),'somebody reached a myth by the tenth battle');
const held=new Set(runs.flatMap(r=>r.g.seen));
assert.ok(held.size>=60,'classes held across four plain campaigns: '+held.size);
// The second campaign is the same road against a harder enemy.
{
 const g=runs[0].g;assert.equal(land(g).name,'Pinewatch Road');deploy(g);
 assert.equal(g.enemies[1][0].max,roles.imp[1]-5+40);
}

console.log('Passed 252 living careers (128 for men and 124 for women, six classes deep, the halls sharing nothing past Recruit), 108 classes across three ranks, charms, blessings and dodges, random captains, leaders of the third tier, ten sound maps, camp, recruits, transfers, side missions, relics, drakes, the dead, raids, the bridge, sieges and four whole campaigns ('+runs.map(r=>r.log.tries+' battles, '+r.log.fights+' fights').join('; ')+').');

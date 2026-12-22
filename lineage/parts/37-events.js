// ===== narrator, catastrophes, climate upkeep and continental drift =====
const EXT=['Nobody sent flowers.','The fossil record will mention it, in passing.','It had a good run, by the standards of the time.','Evolution calls this feedback.','Its tombstone is a thin layer of rock.'];
const FIGHT=['Teeth were exchanged.','This is what the textbooks call competition.','Neither side has read the textbooks.','Both parties are confident that they were first.'];
const WASTED=['Evolution is not refundable.','The paperwork has been shredded.','There are no second places in the fossil record.'];
const BORN=['It looks around, unimpressed.','The family tree grows another branch.','It has already made a bad decision.','Somewhere, a paleontologist feels a chill.','It is mostly the same animal, with one improvement and three regrets.'];
const NOONE=['The cockroaches accept the result.','Several species are asked to try again later.','Scientists call it a draw. Everything else calls it Tuesday.'];
const ERALINE={Carboniferous:'The Carboniferous. Swamps, giant dragonflies and a great deal of future coal.',Permian:'The Permian. The continents are joining up, and the weather is getting a bit sharp.',Triassic:'The Triassic. A fresh start, which is a polite way to say a clearance sale.',Jurassic:'The Jurassic. Everything is bigger and has more teeth.',Cretaceous:'The Cretaceous. Flowers appear, which is nice, and nothing else is going to stay nice.',Paleogene:'The Paleogene. The sky is empty and the mammals are measuring it.',Neogene:'The Neogene. Grass has been invented, and with it, the grazing business.',Quaternary:'The Quaternary. The ice is back, and so are the lawyers.'};
function pickLine(a){return a[(Math.random()*a.length)|0]}
function narrate(txt,kind){G.log.unshift({t:G.t,mya:G.mya,txt,kind:kind||''});if(G.log.length>80)G.log.pop();G.narr.push({txt,kind:kind||'',n:G.log.length});if(G.narr.length>5)G.narr.shift();if(typeof UI!=='undefined'&&UI.narr)UI.narr(txt,kind)}
// scripted catastrophes. warn is how many My ahead the narrator mentions it
const CATS=[{mya:305,name:'Rainforest collapse',kill:.08,evT:3,evW:-.5,dur:25,warn:5,size:0,line:'The coal forests dry out. The giant insects are suddenly a very expensive size to be.'},
 {mya:252,name:'The Great Dying',kill:.45,evT:6,evW:-.3,dur:40,warn:7,size:0,line:'The Great Dying. Volcanoes, heat and bad air: roughly nine in ten species are affected, and the other one is a bit shaken.'},
 {mya:201,name:'Triassic-Jurassic extinction',kill:.25,evT:4,evW:-.1,dur:25,warn:6,size:1,line:'Another volcanic belch. Several large archosaurs are about to be rendered obsolete.'},
 {mya:66,name:'Asteroid impact',kill:.34,evT:-13,evW:-.2,dur:35,warn:8,size:1,rock:true,line:'A very large rock arrives without an appointment.'}];
function startCats(){G.cats=CATS.filter(c=>c.mya<G.mya0-1).map(c=>({...c,warned:false,done:false}))}
function applyCat(c){G.evT+=c.evT;G.evW+=c.evW;G.evDur=c.dur;G.shake=1.4;G.flash=1;
  let ix=0,iz=0;if(c.rock){const land=[];for(let k=0;k<N*N;k++)if(CE[k]>SEAL+.5)land.push(k);const k=land[(Math.random()*land.length)|0]||0;ix=PLAY.rock?PLAY.rock.i:k%N;iz=PLAY.rock?PLAY.rock.j:(k/N)|0;G.impact={x:(ix+.5)*CS,z:(iz+.5)*CS,t:0};ASH=.6}else ASH=Math.max(ASH,.25);
  // every clade keeps a couple of lucky refuge populations (hardy species, far from the impact), so one rock cannot end the game by itself
  for(const cl of G.clades){const mine=G.cr.filter(x=>!x.dead&&x.cl===cl.id).map(x=>({x,sc:(SP[x.sp].tough?2:0)+(SP[x.sp].water?1:0)+(c.rock?Math.hypot(x.i-ix,x.j-iz)/15:0)+Math.random()}));const n0=G.clades[0].cnt;PLAY.pre=n0;
    mine.sort((a,b)=>b.sc-a.sc);for(let q=0;q<Math.min(2,mine.length);q++)mine[q].x.refuge=true}
  for(const cr of G.cr){if(cr.dead)continue;const s=SP[cr.sp];let m=c.kill*(s.tough?.45:1)*(s.water?.8:1)*(c.size?.45+.12*s.size:1)*(tileFit(s,cr.j*N+cr.i)>=.65?.5:1);
    if(c.rock&&Math.hypot(cr.i-ix,cr.j-iz)<ROCKR)m=2;cr.flee=false;cr.pop-=m*(.7+.6*Math.random());if(cr.refuge){cr.pop=Math.max(cr.pop,.2);cr.refuge=false}else if(cr.pop<=0)kill(cr,'catastrophe')}
  G.cr=G.cr.filter(x=>!x.dead);for(let k=0;k<N*N;k++){CPL[k]*=.4;CPY[k]*=.4}
  narrate((c.line.startsWith(c.name)?'':c.name+': ')+c.line,'bad');const left=G.cr.reduce((a,o)=>a+(o.cl===0?1:0),0);if(PLAY.pre)narrate('Your clade kept '+left+' of its '+PLAY.pre+' populations.',left>=PLAY.pre*.7?'good':'bad');PLAY.rock=null;boomStart(9)}
function volcano(){const land=[];for(let k=0;k<N*N;k++)if(CE[k]>SEAL+.5)land.push(k);if(!land.length)return;const k=land[(Math.random()*land.length)|0],i=k%N,j=(k/N)|0;
  G.volc={x:(i+.5)*CS,z:(j+.5)*CS,t:0};let n=0;for(const c of G.cr){if(c.dead)continue;if(Math.hypot(c.i-i,c.j-j)<2.8){const left=G.cr.reduce((a,o)=>a+(!o.dead&&o.cl===c.cl?1:0),0);c.pop-=.6;n++;if(c.pop<=0){if(left<=2)c.pop=.15;else kill(c,'eruption')}}}
  G.cr=G.cr.filter(x=>!x.dead);for(let a=-3;a<=3;a++)for(let b=-3;b<=3;b++)if(inb(i+a,j+b)){CPL[(j+b)*N+i+a]*=.35}
  ASH=Math.max(ASH,.2);narrate('A volcano erupts'+(n?' and '+n+' population'+(n>1?'s':'')+' nearby '+(n>1?'are':'is')+' unhappy about it.':' in an empty corner of the map. Nobody minds.'),n?'bad':'');G.shake=.8}
function worldEvents(dt){
  if(!G.cats)startCats();
  for(const c of G.cats){if(!c.warned&&G.mya<=c.mya+c.warn){c.warned=true;if(c.rock)PLAY.rock=rockPick();narrate(c.rock?'A bright new star has appeared, and it is getting bigger. The red ring on the map shows where it will land. Nothing inside it will survive.':c.name+' is coming. Herds on land that suits them lose half as many. The others should move while they can.','bad');if(typeof UI!=='undefined'&&UI.catWarn)UI.catWarn(c)}
    if(!c.done&&G.mya<=c.mya){c.done=true;applyCat(c)}}
  if(G.evT||G.evW){const k=Math.exp(-dt/(G.evDur||30));G.evT*=k;G.evW*=k;if(Math.abs(G.evT)<.05)G.evT=0;if(Math.abs(G.evW)<.01)G.evW=0}
  if(ASH>0){ASH=Math.max(0,ASH-dt*.012)}
  if(G.impact)G.impact.t+=dt;if(G.volc){G.volc.t+=dt;if(G.volc.t>12)G.volc=null}
  G.nextVolc-=dt;if(G.nextVolc<=0){G.nextVolc=70+Math.random()*90;if(G.mya>.5&&G.mya<G.mya0-3)volcano()}
  // climate upkeep every 2 s, drift every 3 My
  if(G.t-G.clim>2){G.clim=G.t;const ch=updateClimate(G.mya,G.evT,G.evW);const g=smooth(66,25,G.mya);if(ch>0||Math.abs(g-FLORA_GRASS)>.05||ASH>0){FLORA_GRASS=g;G.recol=true}
    const e=eraAt(G.mya);if(e!==G.era){G.era=e;G.vegDirty=true;if(G.t>1)narrate(ERALINE[e]||e,'era');else G.eraFirst=e}}
  // Build the next geography in short row batches, then reveal it as a soft
  // regional wave.  This runs from simulation time, so pause freezes it and
  // the Node harness exercises the same path as the browser.
  if(!TERRA.on&&G.mya<G.terra-3&&G.mya>1){G.terra=G.mya;terraStart(G.mya)}
  if(terraAdvance(dt)){G.vegDirty=true;G.clim=-9;G.terra=G.mya}}

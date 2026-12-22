// ===== small WebAudio kit: soft ambience and event sounds, all synthesised =====
const AU={ctx:null,on:true,master:null,amb:null};
try{AU.on=localStorage.getItem('lineage.snd')!=='0'}catch(e){}
function auInit(){if(AU.ctx||!AU.on)return;try{const C=window.AudioContext||window.webkitAudioContext;if(!C)return;AU.ctx=new C();AU.master=AU.ctx.createGain();AU.master.gain.value=.5;AU.master.connect(AU.ctx.destination);
  // ambience: two detuned low sines through a slow filter sweep, plus filtered noise for wind
  const o1=AU.ctx.createOscillator(),o2=AU.ctx.createOscillator(),g=AU.ctx.createGain(),f=AU.ctx.createBiquadFilter();o1.frequency.value=55;o2.frequency.value=82.6;o1.type='sine';o2.type='triangle';g.gain.value=.05;f.type='lowpass';f.frequency.value=260;
  o1.connect(f);o2.connect(f);f.connect(g);g.connect(AU.master);o1.start();o2.start();AU.amb={g,f};
  const nb=AU.ctx.createBuffer(1,AU.ctx.sampleRate*2,AU.ctx.sampleRate),d=nb.getChannelData(0);let l=0;for(let i=0;i<d.length;i++){l=l*.97+(Math.random()-.5)*.06;d[i]=l}
  const ns=AU.ctx.createBufferSource();ns.buffer=nb;ns.loop=true;const ng=AU.ctx.createGain();ng.gain.value=.5;ns.connect(ng);ng.connect(g);ns.start()}catch(e){AU.ctx=null}}
function auSet(on){AU.on=on;try{localStorage.setItem('lineage.snd',on?'1':'0')}catch(e){}if(on)auInit();if(AU.master)AU.master.gain.value=on?.5:0}
function tone(f0,f1,dur,vol,type,delay){if(!AU.ctx||!AU.on)return;const c=AU.ctx,t=c.currentTime+(delay||0),o=c.createOscillator(),g=c.createGain();o.type=type||'sine';o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(Math.max(20,f1),t+dur);
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.02);g.gain.exponentialRampToValueAtTime(.0008,t+dur);o.connect(g);g.connect(AU.master);o.start(t);o.stop(t+dur+.05)}
function sfx(n){if(!AU.ctx||!AU.on)return;switch(n){
  case 'tap':tone(520,640,.08,.12,'triangle');break;
  case 'select':tone(440,660,.12,.14,'sine');break;
  case 'cmd':tone(330,330,.07,.12,'square');tone(495,495,.09,.1,'square',.07);break;
  case 'evolve':tone(392,392,.3,.14,'sine');tone(523,523,.3,.14,'sine',.12);tone(659,659,.5,.16,'sine',.24);tone(784,784,.7,.14,'sine',.36);break;
  case 'win':for(let i=0;i<6;i++)tone(392*Math.pow(1.26,i),392*Math.pow(1.26,i),.6,.15,'sine',i*.14);break;
  case 'extinct':tone(160,60,.9,.2,'sawtooth');break;
  case 'bad':tone(220,110,.5,.16,'sawtooth');break;
  case 'spot':tone(784,988,.12,.09,'triangle');tone(1175,1175,.16,.07,'triangle',.1);break;
  case 'goal':tone(523,523,.14,.12,'triangle');tone(784,784,.3,.13,'triangle',.12);break;
  case 'warn':for(let i=0;i<3;i++)tone(196,185,.4,.17,'sawtooth',i*.5);break;
  case 'boom':tone(90,24,2.2,.5,'sawtooth');tone(60,20,2.6,.4,'sine');break;
  case 'bite':tone(180,90,.12,.14,'square');break;}}

// ---- voices: every kind of animal has a call, deeper the bigger it is ----
function creatureCall(s,vol){if(!AU.ctx||!AU.on)return;try{const c=AU.ctx,t=c.currentTime+.02,sz=s.size,v=.16*(vol||1),F=s.form,bird=F==='bird'||F==='sapcrow'||F==='sapparrot'||F==='mamsmall'||F==='bat'||F==='primate',amph=/amph|eel|boom/.test(F),base=bird?1500-sz*160:F==='human'?170:amph?150:520/Math.pow(sz,.95),n=bird?3:amph?4:1,dur=bird?.11:amph?.13:.45+sz*.11;
  for(let i=0;i<n;i++){const t0=t+i*(bird?.15:.2),o=c.createOscillator(),o2=c.createOscillator(),g=c.createGain(),f=c.createBiquadFilter(),lf=c.createOscillator(),lg=c.createGain(),jit=.9+Math.random()*.2;o.type=bird?'sine':'sawtooth';o2.type=bird?'triangle':'square';const f0=base*jit;o.frequency.setValueAtTime(f0*(bird?.8:1.15),t0);o.frequency.linearRampToValueAtTime(f0*(bird?1.5:1.35),t0+dur*.3);o.frequency.exponentialRampToValueAtTime(Math.max(28,f0*(bird?1:.55)),t0+dur);
    o2.frequency.setValueAtTime(f0*.503,t0);o2.frequency.exponentialRampToValueAtTime(Math.max(24,f0*.3),t0+dur);f.type='lowpass';f.frequency.setValueAtTime(f0*3,t0);f.frequency.linearRampToValueAtTime(f0*7,t0+dur*.3);f.frequency.linearRampToValueAtTime(f0*2,t0+dur);f.Q.value=4;lf.frequency.value=bird?38:amph?46:s.diet==='C'?27:9;lg.gain.value=f0*(bird?.05:.09);lf.connect(lg);lg.connect(o.frequency);
    g.gain.setValueAtTime(0,t0);g.gain.linearRampToValueAtTime(v,t0+dur*.15);g.gain.setValueAtTime(v*.9,t0+dur*.5);g.gain.exponentialRampToValueAtTime(.0006,t0+dur);o.connect(f);o2.connect(f);f.connect(g);g.connect(AU.master);for(const q of[o,o2,lf]){q.start(t0);q.stop(t0+dur+.05)}}}catch(e){}}

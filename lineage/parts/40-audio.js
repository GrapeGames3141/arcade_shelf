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
  case 'boom':tone(90,24,2.2,.5,'sawtooth');tone(60,20,2.6,.4,'sine');break;
  case 'bite':tone(180,90,.12,.14,'square');break;}}

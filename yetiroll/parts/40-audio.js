// ===== procedural audio =====
const AU={ctx:null,on:true,master:null,rumG:null,rumF:null,musG:null,music:false,next:0,step:0,nb:null};
try{AU.on=localStorage.getItem('yetiroll.sound')!=='0'}catch(e){}
function auInit(){if(AU.ctx||!AU.on)return;try{const c=new(window.AudioContext||window.webkitAudioContext)();AU.ctx=c;
  AU.master=c.createGain();AU.master.gain.value=.8;AU.master.connect(c.destination);
  const n=c.sampleRate*2,buf=c.createBuffer(1,n,c.sampleRate),d=buf.getChannelData(0);let l=0;for(let i=0;i<n;i++){const w=Math.random()*2-1;l=(l+.02*w)/1.02;d[i]=l*3.5}AU.nb=buf;
  const src=c.createBufferSource();src.buffer=buf;src.loop=true;AU.rumF=c.createBiquadFilter();AU.rumF.type='lowpass';AU.rumF.frequency.value=180;
  AU.rumG=c.createGain();AU.rumG.gain.value=0;src.connect(AU.rumF);AU.rumF.connect(AU.rumG);AU.rumG.connect(AU.master);src.start();
  AU.musG=c.createGain();AU.musG.gain.value=.0;AU.musG.connect(AU.master);setInterval(auSched,90)}catch(e){AU.ctx=null}}
function auSet(on){AU.on=on;try{localStorage.setItem('yetiroll.sound',on?'1':'0')}catch(e){}if(on){auInit();if(AU.ctx)AU.ctx.resume()}else if(AU.ctx)AU.ctx.suspend()}
function tone(f0,f1,dur,type,vol,when,dest,fc){const c=AU.ctx;if(!c||!AU.on)return;const t=c.currentTime+(when||0),o=c.createOscillator(),g=c.createGain();o.type=type;
  o.frequency.setValueAtTime(f0,t);if(f1!==f0)o.frequency.exponentialRampToValueAtTime(Math.max(f1,1),t+dur);
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.012);g.gain.exponentialRampToValueAtTime(.0008,t+dur);
  let n=o;if(fc){const f=c.createBiquadFilter();f.type='lowpass';f.frequency.value=fc;o.connect(f);n=f}n.connect(g);g.connect(dest||AU.master);o.start(t);o.stop(t+dur+.03)}
function noiz(dur,fc,vol,when,type){const c=AU.ctx;if(!c||!AU.on)return;const t=c.currentTime+(when||0),s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();
  s.buffer=AU.nb;s.loop=true;f.type=type||'lowpass';f.frequency.value=fc;g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0008,t+dur);
  s.connect(f);f.connect(g);g.connect(AU.master);s.start(t,Math.random());s.stop(t+dur+.03)}
function sfxPop(v){const f=clamp(620/Math.pow(v+.3,.28),120,900);tone(f,f*1.7,.11,'sine',.3);noiz(.12,1800,.5,0,'bandpass')}
function sfxCrash(){noiz(.45,700,1.6);tone(130,45,.35,'triangle',.5)}
function sfxThud(){tone(95,40,.25,'sine',.55);noiz(.15,400,.8)}
function sfxWhoosh(){noiz(.3,1400,.35,0,'bandpass')}
function sfxYell(){const f=700+Math.random()*500;tone(f,f*1.25,.12,'sawtooth',.07,0,null,2200);tone(f*1.25,f*.6,.4,'sawtooth',.07,.12,null,2200)}
function sfxGrunt(){tone(100,62,.45,'sawtooth',.35,0,null,420);tone(152,90,.4,'square',.1,.02,null,500)}
function sfxYodel(){[392,523,659,523,784,659,1047].forEach((f,i)=>tone(f,f,.2,'sine',.22,.25+i*.17))}
function sfxFail(){[[311,293],[277,261],[233,140]].forEach((p,i)=>tone(p[0],p[1],i===2?.9:.36,'sawtooth',.16,.3+i*.38,null,900))}
function auMusic(on){AU.music=on;if(AU.ctx&&AU.musG)AU.musG.gain.setTargetAtTime(on?.5:.0,AU.ctx.currentTime,.4)}
// oom-pah polka: 16 bars, two beats per bar
const CH_ROOT=[0,0,7,7,7,7,0,0,5,5,0,0,7,7,0,0],MEL=[0,4,7,4,7,11,14,11,7,2,5,7,4,0,4,7,5,9,12,9,4,7,12,7,7,11,14,17,12,7,4,0];
function auSched(){const c=AU.ctx;if(!c||!AU.on||!AU.music)return;const beat=.23;if(AU.next<c.currentTime)AU.next=c.currentTime+.05;
  while(AU.next<c.currentTime+.3){const s=AU.step++,bar=(s>>2)%16,q=s&3,root=CH_ROOT[bar],w=AU.next-c.currentTime,hz=n=>261.63*Math.pow(2,n/12);
    if(q===0)tone(hz(root-24),hz(root-24),.2,'triangle',.5,w,AU.musG);if(q===2)tone(hz(root-17),hz(root-17),.2,'triangle',.4,w,AU.musG);
    if(q&1)[0,4,7].forEach(k=>tone(hz(root+k-12+(root===7&&k===4?0:0)),hz(root+k-12),.09,'square',.045,w,AU.musG,1500));
    const m=MEL[(s>>1)%32];if(!(s&1)||s%8===7)tone(hz(m+(s&1?2:0)),hz(m+(s&1?2:0)),.2,'square',.07,w,AU.musG,2400);
    AU.next+=beat/2*1.0}}
function auFrame(){if(!AU.ctx||!AU.rumG)return;const b=ball,sp=G.state==='roll'?Math.hypot(b.vx,b.vz):0;const t=AU.ctx.currentTime;
  AU.rumG.gain.setTargetAtTime(b.ground?clamp(sp/30,0,1)*(.5+b.R*.12):0,t,.08);AU.rumF.frequency.setTargetAtTime(240-Math.min(b.R,7)*20+sp*3,t,.1)}

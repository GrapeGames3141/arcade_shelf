// Everything you hear is synthesised. Crackles are short damped resonances fired at random:
// a steady patter, loose flurries, and now and then a real pop that also throws sparks.
function makeAudio(onEvent){
 const A={ctx:null,on:false,vol:.8,level:1,q:[]};let R=Math.random,next={},bank={},master,dry,wet,roarG,flutG,hissG,jetG,timer=0,gl=0;
 const noise=(n,f)=>{const a=new Float32Array(n);for(let i=0;i<n;i++)a[i]=f(i);return a};
 function buf(ctx,chs){const b=ctx.createBuffer(chs.length,chs[0].length,ctx.sampleRate);chs.forEach((c,i)=>b.copyToChannel(c,i));return b}
 // a crackle = broadband click + 2-4 damped wood resonances
 function crack(sr,len,fl,fh,dec,nz,thump){const n=Math.ceil(len*sr),a=new Float32Array(n),k=2+(R()*3|0);
  for(let j=0;j<k;j++){const f=fl*Math.pow(fh/fl,R()),d=dec*(.4+1.4*R())*Math.pow(fl/f,.35),g=(.4+.6*R())/k,ph=R()*6.28,w=6.2832*f/sr,off=j?R()*dec*.5*sr|0:0;
   for(let i=off;i<n;i++){const t=(i-off)/sr;a[i]+=g*Math.sin(w*(i-off)*(1-.06*t/len)+ph)*Math.exp(-t/d)}}
  let lp=0;const dn=dec*(.5+R()*.8),c=.25+.6*R();for(let i=0;i<n;i++){lp+=c*((R()*2-1)-lp);a[i]+=nz*lp*Math.exp(-i/sr/dn)}
  if(thump){const f=95+R()*110;for(let i=0;i<n;i++){const t=i/sr;a[i]+=thump*Math.sin(6.2832*f*t*(1-.8*t))*Math.exp(-t/.022)}}
  let m=0;const at=Math.max(2,sr*.00012);for(let i=0;i<n;i++){if(i<at)a[i]*=i/at;a[i]*=Math.min(1,(n-i)/(sr*.001));m=Math.max(m,Math.abs(a[i]))}
  for(let i=0;i<n;i++)a[i]/=m;return a}
 A.build=function(ctx,rand){R=rand||Math.random;A.ctx=ctx;const sr=ctx.sampleRate,now=ctx.currentTime;
  master=ctx.createGain();master.gain.value=0;const lim=ctx.createDynamicsCompressor();lim.threshold.value=-9;lim.ratio.value=8;lim.attack.value=.0015;lim.release.value=.09;lim.knee.value=6;
  master.connect(lim);lim.connect(ctx.destination);dry=ctx.createGain();dry.connect(master);
  // firebox and room: a few early brick reflections, then a short soft tail
  const n=sr*.55|0,ir=[0,1].map(c=>{let l=0;const a=noise(n,i=>{const t=i/sr;l+=(.62*Math.exp(-t*5)+.06)*((R()*2-1)-l);return l*Math.exp(-t/.085)*.5});for(let k=0;k<7;k++)a[(.0017+R()*.012)*sr|0]+=(R()<.5?-1:1)*(.5-.05*k);return a});
  const cv=ctx.createConvolver();cv.buffer=buf(ctx,ir);wet=ctx.createGain();wet.gain.value=.30;cv.connect(wet);wet.connect(master);A.rev=cv;
  bank.tick=Array.from({length:40},()=>buf(ctx,[crack(sr,.004+.009*R(),2200,10500,.0007+.0012*R(),.75,0)]));
  bank.snap=Array.from({length:26},()=>buf(ctx,[crack(sr,.018+.022*R(),900,5200,.0022+.0035*R(),.8,0)]));
  bank.pop=Array.from({length:14},()=>buf(ctx,[crack(sr,.075+.05*R(),420,2600,.005+.006*R(),.9,.75)]));
  const loop=(sec,gen)=>{const N=sec*sr|0,X=sr*.5|0;const chs=[0,1].map(()=>{const r=gen(N+X),o=r.slice(0,N);for(let i=0;i<X;i++){const t=i/X;o[i]=r[i]*Math.sqrt(t)+r[N+i]*Math.sqrt(1-t)}return o});
   const s=ctx.createBufferSource();s.buffer=buf(ctx,chs);s.loop=true;return s};
  const brown=N=>{let y=0;return noise(N,()=>(y=y*.9965+(R()*2-1)*.06))};
  const pink=N=>{let a=0,b=0,c=0;return noise(N,()=>{const w=R()*2-1;a=.99765*a+w*.099046;b=.963*b+w*.2965164;c=.57*c+w*1.0526913;return(a+b+c+w*.1848)*.11})};
  const chain=(s,g,...fs)=>{let x=s;fs.forEach(([t,f,q])=>{const b=ctx.createBiquadFilter();b.type=t;b.frequency.value=f;b.Q.value=q||.7;x.connect(b);x=b});x.connect(g);g.connect(master);s.start(now);return g};
  // low breathing of the draught
  roarG=chain(loop(13,brown),ctx.createGain(),['highpass',58],['lowpass',185]);
  // flames flapping: mid noise whose loudness flutters like the flames do
  flutG=chain(loop(17,N=>{const p=pink(N);let e=0,t=.5,c=0;for(let i=0;i<N;i++){if(c--<0){c=sr*(.03+.16*R())|0;t=Math.pow(R(),1.7)}e+=(t-e)*.00055;p[i]*=.18+1.25*e}return p}),ctx.createGain(),['highpass',130],['lowpass',760]);
  hissG=chain(loop(11,N=>{const p=noise(N,()=>R()*2-1);let e=0,t=.5,c=0;for(let i=0;i<N;i++){if(c--<0){c=sr*(.1+.5*R())|0;t=R()}e+=(t-e)*.0002;p[i]*=.35+.9*e}return p}),ctx.createGain(),['highpass',2600],['lowpass',9000]);
  jetG=chain(loop(7,pink),ctx.createGain(),['bandpass',2900,1.3],['highpass',1200]);
  [roarG,flutG,hissG,jetG].forEach(g=>g.gain.value=0);
  next={t:now+.05,f:now+1.5+R()*3,p:now+2+R()*5,s:now+.4,b:now};return A};
 function hit(kind,t,g,pan){const c=A.ctx,s=c.createBufferSource(),b=bank[kind];s.buffer=b[R()*b.length|0];s.playbackRate.value=.68+R()*.75;const v=c.createGain();v.gain.value=g;s.connect(v);let o=v;
  if(c.createStereoPanner){o=c.createStereoPanner();o.pan.value=pan;v.connect(o)}o.connect(dry);o.connect(A.rev);s.start(t)}
 const ex=r=>-Math.log(1-R())/r;
 // fill the next stretch of time with events
 A.fill=function(until){const L=A.level,c=A.ctx;
  while(next.b<until){const t=next.b,d=.25+R()*.7,r=R();roarG.gain.linearRampToValueAtTime((.085+.11*r)*(.25+.85*L),t+d);flutG.gain.linearRampToValueAtTime((.12+.30*R()*R()+.05*r)*L*L*.95,t+d);hissG.gain.linearRampToValueAtTime((.0035+.006*R())*(.5+.6*L),t+d);next.b+=d}
  while(next.t<until){hit('tick',next.t,.035+.46*Math.pow(R(),3.4),(R()-.5)*1.1);next.t+=ex(5+6*L)}
  while(next.s<until){const g=.11+.60*Math.pow(R(),2.4);hit('snap',next.s,g,(R()-.5)*.9);if(g>.36)A.q.push({t:next.s,k:'snap',g});next.s+=ex(.7+.9*L)}
  while(next.f<until){let t=next.f,n=5+R()*26|0,r=18+R()*45,pan=(R()-.5)*.9,a=.13+.36*R();for(let i=0;i<n;i++){hit(R()<.16?'snap':'tick',t,a*(.25+Math.pow(R(),2)),pan+(R()-.5)*.25);t+=ex(r);r*=.955}A.q.push({t:next.f,k:'flurry',g:a});next.f+=1.2+ex(.34+.16*L)}
  while(next.p<until){A.pop(next.p,.6+.5*R());next.p+=3.5+ex(.16+.06*L)}};
 A.pop=function(t,g){const pan=(R()-.5)*.6;hit('pop',t,g,pan);let u=t,n=2+R()*9|0;for(let i=0;i<n;i++){u+=.006+ex(26);hit(R()<.3?'snap':'tick',u,g*.30*R(),pan)}A.q.push({t,k:'pop',g,pan})};
 A.poke=function(){if(!A.ctx||!A.on)return;const t=A.ctx.currentTime+.01;A.pop(t,.6);for(let i=0;i<14;i++)hit(R()<.4?'snap':'tick',t+R()*.5,.08+.2*R()*R(),(R()-.5)*.6)};
 A.jet=function(on){if(!A.ctx)return;jetG.gain.setTargetAtTime(on?.035+.03*R():0,A.ctx.currentTime,on?.12:.25)};
 A.gain=function(v,tau){master.gain.setTargetAtTime(v,A.ctx.currentTime,tau||.25)};
 A.start=function(){if(!A.ctx){const C=window.AudioContext||window.webkitAudioContext;if(!C)return false;A.build(new C({latencyHint:'playback'}))}
  A.on=true;if(A.ctx.state!=='running')A.ctx.resume().catch(()=>{});const t=A.ctx.currentTime;for(const k in next)next[k]=Math.max(next[k],t+.03);A.gain(A.vol*A.vol,.5);clearInterval(timer);timer=setInterval(A.tick,250);A.tick();return true};
 A.stop=function(){A.on=false;if(A.ctx){A.gain(0,.12);clearInterval(timer);setTimeout(()=>{if(!A.on)A.ctx.suspend().catch(()=>{})},700)}};
 A.tick=function(){if(A.on&&A.ctx.state==='running')A.fill(A.ctx.currentTime+(document.hidden?2.6:.7))};
 A.poll=function(){if(!A.ctx)return;const t=A.ctx.currentTime;while(A.q.length&&A.q[0].t<=t){const e=A.q.shift();if(t-e.t<.4)onEvent(e)}if(A.q.length>1)A.q.sort((a,b)=>a.t-b.t)};
 return A}

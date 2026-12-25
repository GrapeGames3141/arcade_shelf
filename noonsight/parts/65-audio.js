/* === Sound, all made here: sea, wind, timbers, the bell, the sextant and a squeeze-box tune === */
const Sound=(()=>{
let ac=null,out,sea,seaF,wind,windF,on=true,creakT=0,noiseB,whiteB,tuneT=null,vol=.8;
function start(){if(ac){if(ac.state==='suspended')ac.resume();return}const A=window.AudioContext||window.webkitAudioContext;if(!A)return;try{ac=new A()}catch(e){return}out=ac.createGain();out.gain.value=on?vol:0;const cmp=ac.createDynamicsCompressor();out.connect(cmp);cmp.connect(ac.destination);
  const n=ac.sampleRate*4;noiseB=ac.createBuffer(1,n,ac.sampleRate);const d=noiseB.getChannelData(0);let b=0;for(let i=0;i<n;i++){const w=Math.random()*2-1;b=(b+.02*w)/1.02;d[i]=b*3.2+w*.08}for(let i=0;i<2000;i++){const k=i/2000;d[i]=d[i]*k+d[n-2000+i]*(1-k)}
  whiteB=ac.createBuffer(1,ac.sampleRate,ac.sampleRate);const wd=whiteB.getChannelData(0);for(let i=0;i<wd.length;i++)wd[i]=Math.random()*1.4-.7;
  const mk=(f,q,g,ty)=>{const s=ac.createBufferSource();s.buffer=noiseB;s.loop=true;s.loopEnd=(n-2000)/ac.sampleRate;const F=ac.createBiquadFilter();F.type=ty;F.frequency.value=f;F.Q.value=q;const G=ac.createGain();G.gain.value=g;s.connect(F);F.connect(G);G.connect(out);s.start(0,Math.random()*3);return[G,F]};[sea,seaF]=mk(520,.4,.0,'lowpass');[wind,windF]=mk(420,1.6,.0,'bandpass')}
const T=()=>ac.currentTime;
function env(g,t,a,p,d){g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(p,t+a);g.gain.exponentialRampToValueAtTime(0.0001,t+a+d)}
function tone(f,t,a,p,d,ty,to){const o=ac.createOscillator(),g=ac.createGain();o.type=ty||'sine';o.frequency.setValueAtTime(f,t);if(to)o.frequency.exponentialRampToValueAtTime(to,t+a+d);env(g,t,a,p,d);o.connect(g);g.connect(out);o.start(t);o.stop(t+a+d+.05)}
function puff(t,f,q,p,a,d,ty){const s=ac.createBufferSource(),hi=f>=900;s.buffer=hi?whiteB:noiseB;s.loop=hi;const F=ac.createBiquadFilter();F.type=ty||'bandpass';F.frequency.value=f;F.Q.value=q;const g=ac.createGain();env(g,t,a,p,d);s.connect(F);F.connect(g);g.connect(out);s.start(t,Math.random()*(hi?.9:2));s.stop(t+a+d+.05)}
const ok=()=>ac&&on&&ac.state==='running';
/* called every frame with wind knots, ship speed, pace and whether we are below at the chart */
function update(dt,kn,sp,pace,below){if(!ac)return;const k=below?.35:1,sw=.75+.25*Math.sin(T()*.55)+.14*Math.sin(T()*1.31);sea.gain.setTargetAtTime((.10+sp*.018+kn*.0035)*sw*k,T(),.25);seaF.frequency.setTargetAtTime((380+sp*60+kn*9)*(below?.5:1),T(),.4);wind.gain.setTargetAtTime(Math.min(.32,kn*kn*.00024)*k,T(),.5);windF.frequency.setTargetAtTime(260+kn*13+60*Math.sin(T()*.37),T(),.5);
  creakT-=dt;if(creakT<0&&ok()){creakT=2.2+Math.random()*6;const t=T(),f=130+Math.random()*120;for(let i=0;i<6;i++)puff(t+i*.045+Math.random()*.02,f*(3+i*.12),14,.10*(below?1.3:.8),.004,.05)}}
const bellHit=(t,p)=>{for(const[r,a,d]of[[1,.5,2.6],[2.02,.32,1.8],[2.74,.24,1.2],[4.1,.14,.7],[5.4,.08,.4]])tone(742*r,t,.002,a*p,d)};
return{start,update,bell(n){if(!ok())return;const t=T()+.05;for(let i=0;i<n;i++)bellHit(t+Math.floor(i/2)*1.15+(i%2)*.36,.16)},
 click(){if(ok()){puff(T(),2400,1.2,.5,.003,.05)}},ratchet(){if(ok())puff(T(),3000,1.6,.30,.002,.028)},
 mark(){if(!ok())return;const t=T();puff(t,1800,4,.22,.001,.05);tone(1240,t+.02,.002,.10,.25);tone(1860,t+.09,.002,.08,.4)},
 good(){if(ok())[392,494,587,784].forEach((f,i)=>squeeze(f,T()+i*.10,.5,.05))},bad(){if(ok()){squeeze(196,T(),.4,.06);squeeze(185,T()+.22,.6,.06)}},
 hail(){if(!ok())return;const t=T();tone(330,t,.05,.10,.35,'triangle',392);tone(392,t+.42,.05,.12,.6,'triangle',330)},
 crash(){if(!ok())return;const t=T();puff(t,120,.6,.9,.01,1.4,'lowpass');puff(t+.05,500,1,.5,.01,.8);for(let i=0;i<9;i++)puff(t+.1+Math.random()*.9,300+Math.random()*900,9,.3,.003,.09)},
 rip(){if(ok()){const t=T();for(let i=0;i<14;i++)puff(t+i*.03,1500+i*120,1.4,.22,.002,.05)}},
 gull(){if(!ok())return;const t=T(),n=2+Math.floor(Math.random()*3);for(let i=0;i<n;i++)tone(1500+Math.random()*200,t+i*.34,.03,.035,.24,'triangle',900)},
 paper(){if(ok()){const t=T();puff(t,2400,.7,.07,.03,.16);puff(t+.09,3400,.8,.05,.02,.14)}},
 tune(yes){clearTimeout(tuneT);tuneT=null;if(!yes)return;const run=()=>{if(!ok()){tuneT=setTimeout(run,900);return}const L=play();tuneT=setTimeout(run,L*1000+5200)};run()},
 set on(x){on=x;if(ac)out.gain.setTargetAtTime(x?vol:0,T(),.08);if(x)start()},get on(){return on},get ac(){return ac}};
/* reeds: two saws a hair apart through a soft filter */
function squeeze(f,t,d,p){const g=ac.createGain(),F=ac.createBiquadFilter();F.type='lowpass';F.frequency.value=Math.min(2600,f*5);g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(p,t+.05);g.gain.setValueAtTime(p*.8,t+Math.max(.06,d-.08));g.gain.linearRampToValueAtTime(.0001,t+d+.06);F.connect(g);g.connect(out);for(const k of[-4,5]){const o=ac.createOscillator();o.type='sawtooth';o.frequency.value=f;o.detune.value=k;o.connect(F);o.start(t);o.stop(t+d+.1)}}
/* an original slow waltz in D dorian */
function play(){const N={D:293.66,E:329.63,F:349.23,G:392,A:440,B:493.88,C:523.25,d:587.33,e:659.25,c:261.63,a:220},q=.42,t0=T()+.1;const M='D2 F A3 G F E2 D c3 D2 E F3 E D E6 D2 F A3 B C B2 A G3 F2 E D2 E D6 A2 C d3 C B A2 G F3 G2 F E2 c D6'.split(' ');let t=t0;for(const m of M){const n=N[m[0]],l=(+m.slice(1)||1)*q;squeeze(n,t,l*.96,.030);t+=l}const ch=[['D','F','A'],['c','E','G'],['a','c','E'],['D','F','A'],['D','F','A'],['c','E','G'],['D','F','A']];let u=t0,i=0;while(u<t-.1){const c=ch[i++%ch.length];squeeze(N[c[0]]/2,u,q*.9,.026);for(const b of[1,2])for(const x of c.slice(1))squeeze(N[x]/2,u+b*q,q*.55,.010);u+=3*q}return t-t0}
})();

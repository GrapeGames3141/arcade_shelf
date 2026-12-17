// The only entry point that creates an AudioContext is called by a user gesture.
let context,master;
const playing=new Set();
export function volume(s) {
  if(!master)return;
  master.gain.setTargetAtTime(s.mute?0:s.volume/100,context.currentTime,.015);
}
export function unlock(s){
  if(!window.AudioContext)return;
  if(!context){
    context=new AudioContext();
    master=context.createGain();
    master.connect(context.destination);
  }
  if(context.state==='suspended')context.resume().catch(()=>{});
  volume(s);
}
export function silence(){
  for(const o of playing)o.stop();
  playing.clear();
}
function voice(midi,length,amp,type='sine',bend=0,soft=false){
  const t=context.currentTime, osc=context.createOscillator(), gain=context.createGain();
  const hz=440*2**((midi-69)/12);
  osc.type=type;
  osc.frequency.value=hz;
  if(bend)osc.frequency.exponentialRampToValueAtTime(hz*bend,t+length*.6);
  gain.gain.setValueAtTime(0,t);
  gain.gain.linearRampToValueAtTime(amp,t+(soft?.1:.013));
  gain.gain.exponentialRampToValueAtTime(.0001,t+length);
  osc.connect(gain).connect(master);
  playing.add(osc);
  osc.onended=()=>{playing.delete(osc);osc.disconnect();gain.disconnect()};
  osc.start(t);osc.stop(t+length+.01);
}
export function playNote(note,band) {
  if(!context)return;
  const m=note.midi,d=note.length/1000;
  voice(m,d+.48,.26);
  voice(m+12,.35,.05,'triangle');
  voice(m+19,.27,.025);
  // Diatonic thirds and fifths keep the little choir in the melody's key.
  const steps=[0,2,4,5,7,9,11];
  band.forEach(({id},i)=>{
    const k=steps.indexOf(m%12)+[0,2,4,5,9][i];
    const pitch=m-m%12+steps[k%7]+12*(Math.floor(k/7)-1);
    const pet={pip:1.09,scout:.91,mouse:1.14}[id];
    voice(pitch+(pet?12:0),pet?.36:d+.44,pet?.054:.103,'sine',pet,true);
    if(!pet)voice(pitch+.055,d+.45,.032,'triangle',0,true);
  });
}

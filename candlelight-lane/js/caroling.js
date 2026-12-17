import {$,action,modal,svg,star,times,toggle} from './ui.js';
import {choirEditor} from './choir.js';
import {clock,save} from './save.js';
import {character,cast} from './characters.js';
import {group,path,line,tree,bulb,snow} from './ink.js';
import {pieces,preview,byId} from './pieces.js';
import {trim} from './decorations.js';
import {inventory} from './builder.js';
import {carols,score} from './carols.js';
import {unlock,playNote,silence} from './audio.js';

const keys=['D','F','J','K','Space'];
const shapes=['Bulb','Star','Diamond','Heart','Ring'];
const gifts=['cocoa','scout','outfits','ornament','mouse','extra-lamp','cookies'];
function award(state){
  const id=gifts.find(g=>!state.rewards.includes(g));
  if(!id)return '';
  state.rewards.push(id);
  return {outfits:'Two new choir colors!',scout:'Scout the beagle can sing!',mouse:'Pipkin the mouse can sing!'}[id]||`${byId(id).name} for your tray!`;
}
function cue(lane){
  return svg([bulb(1,20,1,1.36),star(20,20,16,'#80ece0'),path('M20 1L35 20 20 39 5 20Z','#ff947a'),
    path('M20 37Q-7 12 9 5Q15 2 20 11Q25 2 31 5Q47 12 20 37','#ffabb5'),line('M34 20a14 14 0 1 1-28 0 14 14 0 1 1 28 0','#fff7da',6)][lane],'0 0 40 40','cue');
}
export function bandArt(state) {
  return state.band.map((b,i)=>character(b.id,34+i*52,95,1,b)).join('');
}
export function caroling(state,destination){
  const root=$('#screen'),s=state.settings;
  let frame,active=false,paused=false,base,stopped;
  const cleanup=()=>{active=false;cancelAnimationFrame(frame);silence()};
  const level=()=>clock(state).practice?Math.ceil(Math.max(1,...state.opened)/6):clock(state).week;
  function menu(){
    cleanup();
    root.onpointerdown=root.onkeydown=null;
    const day=clock(state).practice?Math.max(1,...state.opened):clock(state).day;
    const ready=song=>song.week===5?day>=24:song.week<=level();
    if(!ready(carols[s.song]))s.song=0;
    const available=inventory(state).filter(p=>p.house);
    if(!available.length)available.push(pieces[0]);
    root.innerHTML=`<section class="songs"><h1>Let’s go caroling!</h1>
      <div class="choir" role="img" aria-label="${state.band.map(b=>cast[b.id].name).join(', ')}">${svg(bandArt(state),`0 0 ${state.band.length*52+15} 100`)}</div>
      <div class="row">${action('choir','Choose singers')}<label class="setting">Carol
      <select data-setting="song">${carols.map((song,i)=>`<option value="${i}" ${s.song===i?'selected':''} ${ready(song)?'':'disabled'}>${song.name}${ready(song)?'':song.week===5?' · Dec 24':' · Week '+song.week}</option>`).join('')}</select></label></div>
      <div class="row"><label class="setting">Mode<select data-setting="mode">
        ${[['play','Play'],['listen','Just listen'],['sing','Sing along']].map(([m,t])=>`<option value="${m}" ${s.mode===m?'selected':''}>${t}</option>`).join('')}
      </select></label>${toggle('easy','Easy mode',s)}</div>
      <p>Tap a house to sing.</p><div class="destinations">${available.map(p=>action('visit',preview(p,trim(p.id,state.decorations))+p.name+
        `<span aria-label="${state.stars[p.id]||0} stars">${'★'.repeat(state.stars[p.id]||0)+'☆'.repeat(3-(state.stars[p.id]||0))}</span>`,'visit',`data-house="${p.id}"`)).join('')}</div></section>`;
    root.onclick=e=>{
      if(e.target.closest('[data-do="choir"]')){
        choirEditor(state);
        $('dialog').addEventListener('close',()=>{if(root.isConnected)menu()},{once:true});
        return;
      }
      const btn=e.target.closest('[data-house]');
      if(btn)start(pieces.find(p=>p.id===btn.dataset.house));
    };
  }
  function pause(){
    if(!active||paused)return;
    stopped=performance.now();
    paused=true;
    silence();
    cancelAnimationFrame(frame);
    $('#pause').textContent='Resume';
    $('.play').classList.add('paused');
  }
  function start(house){
    unlock(s);
    const song=carols[s.song], {notes,duration}=score(song,s.easy);
    const week=level(), lanes=[1,1,2,2,3][week]+state.band.length-3;
    const listen=s.mode!=='play', lead=s.easy?2400:1900, tolerance=s.easy?355:225;
    // Early weeks leave space between taps. Later verses follow the melody.
    const chart=[];
    notes.forEach((note,i)=>{
      if(week<3 && note.time-(chart.at(-1)?.time??-1000)<590)return;
      const lane=chart.length%lanes;
      chart.push({...note,lane});
      if(week===4 && i%6===2)chart.push({...note,lane:(lane+1)%lanes});
    });
    const scene=path('M0 103Q230 76 600 105V148H0Z',snow)
      +line('M0 148Q220 138 422 116','#a6d2cb',19)
      +group(pieces[1].template(2),20,10,.51)+group(pieces[0].template(2),130,11,.5)+tree(39,109,.63)+tree(555,125,.7)+
      group(house.template(3,false,trim(house.id,state.decorations)),366,-6,.72)+`<g id="walk">${bandArt(state)}</g>`;
    root.innerHTML=`<section class="play"><div class="row toolbar"><h1>${song.name}</h1>
      <button id="pause">Pause</button>${action('music','Back')}</div>
      ${svg(scene,'0 0 600 148','parade')}
      <div id="feedback" role="status">${listen?'Listen to the bells…':'Tap on the gold line!'}</div>
      <div id="lyrics" ${s.mode==='sing'?'':'hidden'}></div>
      <div class="track" style="--lanes:${lanes}" ${listen?'hidden':''}>
        <div class="hit"></div>${chart.map(n=>`<div class="note" style="left:${100*n.lane/lanes}%">${cue(n.lane)}</div>`).join('')}</div>
      <div class="pads" ${listen?'hidden':''}>${times(lanes,i=>`<button data-lane="${i}" aria-label="${shapes[i]}, ${keys[i]}">${cue(i)} ${lanes===1?'Tap':keys[i]}</button>`)}</div>
      <p class="hint">${listen?'':lanes===1?'Tap, press D or Space':'Space can play any note.'}</p></section>`;
    root.scrollIntoView({block:'start'});
    const nodes=root.querySelectorAll('.note'), feedback=$('#feedback');
    let points=0,combo=0,best=0,next=0;
    base=performance.now()+lead;active=true;paused=false;
    function rate(n,error){
      n.done=true;
      nodes[chart.indexOf(n)].hidden=true;
      const grade=error<=tolerance*.46?2:error<=tolerance?1:0;
      combo=grade?combo+1:0;
      best=Math.max(best,combo);
      points+=grade;
      feedback.textContent=['Keep going! · Miss','Nice! · Good','Jolly! · Perfect'][grade]+(combo>=2?` · ${combo} in a row`:'');
    }
    function tap(lane) {
      if(!active||paused||listen)return;
      const t=performance.now()-base;
      const n=chart.filter(n=>!n.done&&(lane===-1||n.lane===lane)).sort((a,b)=>Math.abs(a.time-t)-Math.abs(b.time-t))[0];
      if(n&&Math.abs(n.time-t)<=tolerance)rate(n,Math.abs(n.time-t));
    }
    function tick(){
      if(!active||paused)return;
      const t=performance.now()-base;
      const x=65+Math.min(1,1+t/lead)*180+(listen?60*Math.sin(t/2600):0);
      $('#walk').setAttribute('transform',document.body.classList.contains('still')?'translate(210 70) scale(.65)':`translate(${x} ${69+Math.sin(t/140)*2}) scale(.65)`);
      while(next<notes.length&&notes[next].time<=t){
        const n=notes[next++];
        playNote(n,state.band);
        if(listen)feedback.textContent=s.mode==='sing'?n.lyric:song.name;
        if(s.mode==='sing'){
          $('#lyrics').innerHTML=`<span style="left:${(n.index+.5)*100/n.count}%">${cue(0)}</span>`;
        }
      }
      if(!listen)chart.forEach((n,i)=>{
        if(n.done)return;
        const delta=n.time-t;
        if(delta < -tolerance)rate(n,Infinity);
        else if(delta<lead)nodes[i].style.top=`${82-88*delta/lead}%`;
      });
      if(t>=duration+500){
        cleanup();
        const earned=listen?1:points>=chart.length*1.54?3:points>=chart.length*.75?2:1;
        state.stars[house.id]=Math.max(earned,state.stars[house.id]||0);
        const reward=award(state);
        save(state);
        menu();
        modal('What a lovely song!',`<div class="award">${'★'.repeat(earned)}</div><p>${house.name} shines a little brighter.</p><p>${reward}</p>
          ${listen?'':`<p>Best streak · ${best}</p>`}${action('close','Sing again','primary')}`);
      }else frame=requestAnimationFrame(tick);
    }
    root.onclick=e=>{
      if(e.target.closest('#pause')){
        if(!paused)return pause();
        base+=performance.now()-stopped;
        paused=false;
        $('.play').classList.remove('paused');
        $('#pause').textContent='Pause';
        $('h1').focus({preventScroll:true});unlock(s);tick();
      }
      const b=e.target.closest('[data-lane]');
      if(b&&e.detail===0)tap(+b.dataset.lane);
    };
    root.onpointerdown=e=>{const b=e.target.closest('[data-lane]');if(b)tap(+b.dataset.lane)};
    root.onkeydown=e=>{
      if(!active||e.repeat||e.altKey||e.ctrlKey||e.metaKey)return;
      const key=e.code==='Space'?'Space':e.key.toUpperCase();
      if(key==='Space'&&e.target.matches('button'))return;
      if(keys.includes(key)){
        e.preventDefault();tap(key==='Space'?-1:keys.indexOf(key));
      }
    };
    $('h1').tabIndex=-1;$('h1').focus();
    tick();
  }
  menu();
  if(destination)start(byId(destination));
  const hide=()=>{if(document.hidden)pause()};
  window.addEventListener('blur',pause);
  document.addEventListener('visibilitychange',hide);
  document.addEventListener('modal-open',pause);
  return ()=>{cleanup();window.removeEventListener('blur',pause);document.removeEventListener('visibilitychange',hide);document.removeEventListener('modal-open',pause)};
}

import {$,action,svg,times,star} from './ui.js';
import {box,path,group,tree,lights,line,snow,pine,red,gold,ink,teal} from './ink.js';
import {byId} from './pieces.js';
import {cast,character} from './characters.js';
import {photo} from './photo.js';
import {carols,score} from './carols.js';
import {unlock,playNote,silence} from './audio.js';

// A Christmas card with a real text node for the optional, unsaved signature.
function keepsake(state) {
  const town=['chapel','home','bakery','diner','toys','hall','depot','fire'];
  const people=Object.keys(cast).filter(k=>!cast[k].animal);
  const animals=Object.keys(cast).filter(k=>cast[k].animal);
  const crowd=(ids,y,spacing,scale)=>ids.map((id,i)=>{
    const d=i-(ids.length-1)/2;
    const look=state.band.find(b=>b.id===id);
    return character(id,600+d*spacing,y-Math.pow(Math.abs(d),1.6)*2,scale,look);
  }).join('');
  const art=box(0,0,1200,830,snow)+box(18,18,1164,794,red,16)+box(24,24,1152,782,snow,11)+box(42,42,1116,612,ink,8)
    +times(94,i=>star(60+(i*97)%1080,56+(i*137)%300,i%5?2.5:6,snow))
    +lights(53,51,345,11,1.2,49)+lights(802,51,345,11,1.2,49)
    +`<text text-anchor="middle" x="600" y="164" font-size="82" font-family="Georgia,serif" fill="${snow}" font-style="italic" font-weight="bold">Merry Christmas!</text>`
    +path('M42 342Q400 201 650 300T1158 311V655H42Z',teal)
    +times(22,i=>tree(82+i*49,358,.5+i%4*.12,pine))
    +path('M42 389Q542 331 1158 367V661H42Z','#cce5df')
    +town.map((id,i)=>group(byId(id).template(3),47+i*114+(i>=4?185:0),239+(i%2)*26,.64,`class="townhouse" style="--delay:${i*.36}s"`)).join('')
    +tree(600,509,2.03,pine,true)+star(600,211,42,gold)+star(600,211,25,snow)
    +tree(98,482,.97,teal,true)+tree(1100,490,.96,teal,true)
    +path('M42 451Q608 584 1158 458V684H42Z',snow)
    +crowd(people,567,65,1.18)+crowd(animals,648,62,.93)
    +line('M139 702h265M796 702h265',red,3)+star(121,702,12,red)+star(1079,702,12,red)
    +`<text x="600" y="711" text-anchor="middle" font-family="Georgia,serif" font-size="31" letter-spacing="3" fill="${pine}">Candlelight Lane</text>
      <text id="signature" x="600" y="770" text-anchor="middle" font-style="italic" font-weight="bold" font-family="Georgia,serif" font-size="41" fill="${red}">With love</text>`;
  return svg(art,'0 0 1200 830','card wave');
}
export function finale(state){
  const root=$('#screen');
  root.innerHTML=`<h1>Christmas Eve</h1>
    <div class="keepsake" role="img" aria-label="A Christmas card with every villager and animal singing around a star-topped tree.">${keepsake(state)}</div>
    <div class="row"><label>Your name <input id="name" autocomplete="off" placeholder="Optional" maxlength="22"></label>
    ${action('card','Save keepsake','primary')+action('replay','Play again')}</div>`;
  $('#name').oninput=e=>{
    const name=e.target.value.trim(), el=$('#signature');
    el.textContent=name?'With love, '+name:'With love';
    el.setAttribute('font-size',41);
    if(el.getComputedTextLength()>1030)el.setAttribute('font-size',41*1030/el.getComputedTextLength());
  };
  let frame;
  function stop(){cancelAnimationFrame(frame);silence()}
  function play(){
    stop();
    unlock(state.settings);
    const {notes}=score(carols[8],true);
    const base=performance.now();
    let i=0;
    function tick(){
      const t=performance.now()-base;
      while(i<notes.length&&t>=notes[i].time)playNote(notes[i++],state.band);
      if(i<notes.length)frame=requestAnimationFrame(tick);
    }
    tick();
  }
  root.onclick=e=>{
    const a=e.target.closest('button')?.dataset.do;
    if(a==='card')photo($('.card'),'Candlelight-Lane-Christmas');
    if(a==='replay'){
      const card=$('.card');
      card.classList.remove('wave');
      card.getBoundingClientRect();
      card.classList.add('wave');
      play();
    }
  };
  play();
  window.addEventListener('blur',stop);
  return ()=>{stop();window.removeEventListener('blur',stop)};
}

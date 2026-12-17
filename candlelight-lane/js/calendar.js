import {$,action,icon,star,svg,times,modal} from './ui.js';
import {collect} from './wreath.js';
import {pieces,preview} from './pieces.js';
import {clock,save} from './save.js';

const colors=['#aa3542','#116d69','#21556a','#bc493e','#28584c','#99601e'];
function print(i) {
  const dots=times(5,j=>star(10+j*20,12+(j%2)*5,j%2?2:4));
  const sprig=`<path d="M10 74l32-9-11 5 8 1m-15 0 3-6m-10 8 2-6m39-2 32 9-10-3-2-6m-7 3 1-6" stroke="#f4d495" stroke-width="1.6" fill="none"/>`;
  return svg(`<rect width="100" height="84" rx="7" fill="${colors[(i*5+Math.floor(i/6)*2)%6]}"/>
    <rect x="4" y="4" width="92" height="76" rx="5" stroke="#ffe7ae" stroke-opacity=".7" stroke-dasharray="${i%2?'2 2':'none'}" fill="none"/>
    ${dots}${sprig}<circle cx="50" cy="68" r="4" fill="#f5c255"/>`,'0 0 100 84');
}
export function calendar(state) {
  const c=clock(state);
  return `<section class="calendar"><div class="eyebrow">${c.label} &nbsp; ✦ &nbsp; ${state.opened.length} of 24 open</div>
    <h1>Advent Calendar</h1><p>${c.practice?'Open one little door at a time.':c.target?'Pick a door to find a surprise.':'Visit an open door to hear its story.'}</p>
    ${state.opened.includes(24)?action('finale','Christmas Eve finale','primary'):''}
    <div class="doors">${times(24,i=>{
      const n=i+1, open=state.opened.includes(n), locked=!open && n>c.day;
      const tag=open?'open':locked?'locked':c.target===n?'today':'ready';
      return action('door',`${print(i)}${open?`<div class="tiny">${preview(pieces[i])}</div>`:`<strong>${n}</strong>`}${open?'<span>✓</span>':locked?icon('lock'):''}`,'door '+tag,
        `aria-label="Door ${n}, ${tag}${open?', '+pieces[i].name:''}" data-day="${n}" ${locked?'aria-disabled="true"':''} style="--tilt:${(n*7)%9-4}deg"`)
    })}</div></section>`;
}
export function openDoor(state,day) {
  const c=clock(state), opened=state.opened.includes(day);
  if(!day) return false;
  if(!opened && day>c.day) {
    modal('A little longer',`<p>${c.practice?'Try door '+c.day+' first.':'Come back on December '+day+'.'}</p>${action('close','Okay','primary')}`);
    return true;
  }
  if(!opened) {state.opened.push(day); save(state)}
  $('#screen').innerHTML=calendar(state);
  $(`[data-day="${day}"]`).focus({preventScroll:true});
  const p=pieces[day-1];
  const bonus=collect(state);
  modal(p.name,`<div class="reveal" role="img" aria-label="${p.description}">${preview(p)}</div>
    <div class="district">${p.district} · ${day}</div>
    <p>${p.story}</p>
    ${bonus.length?`<p>Sunday gift · ${bonus.join(', ')}</p>`:''}<div class="row">${action('close','Calendar')+action('village','To my village',day===24?'':'primary')+(day===24?action('finale','Christmas Eve finale','primary'):'')}</div>`);
  return true;
}

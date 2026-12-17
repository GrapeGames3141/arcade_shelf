import {$,action,icon,modal,toggle} from './ui.js';
import {load,save,clock} from './save.js';
import {calendar,openDoor} from './calendar.js';
import {cover} from './cover.js';
import {sky,weather} from './scene.js';

import {caroling} from './caroling.js';
import {volume} from './audio.js';
import {wreathPanel,collect} from './wreath.js';
import {builder} from './builder.js';
import {finale} from './finale.js';
import {parentGate,preferences} from './parents.js';
const state=load();
let page='home', teardown;
const titles={calendar:'Calendar',village:'Village',music:'Carols',wreath:'Wreath'};
function settings(){
  const s=state.settings;
  modal('Settings',`${preferences(s)}
    ${toggle('test','Test dates',s)}
    <label class="setting" id="test" ${s.test?'':'hidden'}>Try a day<input type="date" min="0001-01-01" max="9999-12-31" value="${s.date}" data-setting="date"></label>
    <p>Outside December, play one door at a time.</p>${action('close','Done','primary')}`);
}
function chrome(){
  return `<nav aria-label="Explore">${action('home',icon('home'),'round','aria-label="Title screen"')}
    ${Object.entries(titles).map(([key,label])=>action(key,icon(key)+label,page===key?'active':'',page===key?'aria-current="page"':'')).join('')}
    ${action('settings',icon('gear'),'round','aria-label="Settings"')}</nav><div id="screen"></div>`;
}
function go(to,destination){
  teardown?.();
  teardown=null;
  page=to;
  $('dialog').close();
  document.body.dataset.page=to;
  $('#app').innerHTML=to==='home'?cover(state):chrome();
  collect(state);
  if(to==='finale')teardown=finale(state);
  if(to==='wreath')$('#screen').innerHTML=wreathPanel(state);
  if(to==='music')teardown=caroling(state,destination);
  if(to==='village')teardown=builder(state);
  if(to==='calendar') $('#screen').innerHTML=calendar(state);
  weather(state.settings);
  const heading=$('h1');
  if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true})}
  window.scrollTo(0,0);
}
document.addEventListener('click',event=>{
  const btn=event.target.closest('button[data-do]');
  if(!btn)return;
  const what=btn.dataset.do;
  if(what==='close') $('dialog').close();
  else if(what==='settings')settings();
  else if(what==='serenade')go('music',btn.dataset.visit);
  else if(what==='parent')parentGate(state,go);
  else if(what==='finale'&&state.opened.includes(24))go('finale');
  else if(what==='today'){go('calendar');openDoor(state,clock(state).target)}
  else if(what==='door')openDoor(state,+btn.dataset.day);
  else if(what==='home'||what in titles)go(what);
});
document.addEventListener('change',e=>{
  const input=e.target, key=input.dataset.setting;
  if(!key || !input.validity.valid || !input.value)return;
  state.settings[key]=input.type==='checkbox'?input.checked:(input.type==='range'||key==='song')?+input.value:input.value;
  volume(state.settings);
  save(state);
  weather(state.settings);
  collect(state);
  if(page==='wreath')$('#screen').innerHTML=wreathPanel(state);
  if(['test','date'].includes(key)&&['village','music'].includes(page)){
    const current=page;
    $('dialog').addEventListener('close',()=>{if(page===current)go(page)},{once:true});
  }
  if(key==='test')$('#test').hidden=!input.checked;
  if(page==='calendar')$('#screen').innerHTML=calendar(state);
  if(page==='home')$('#app').innerHTML=cover(state);
});
let compact=innerWidth<innerHeight;
window.addEventListener('resize',()=>{
  weather(state.settings);
  if(compact!==(innerWidth<innerHeight)&&page==='home')$('#app').innerHTML=cover(state);
  compact=innerWidth<innerHeight;
});
matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change',()=>weather(state.settings));
document.addEventListener('input',e=>{
  if(e.target.dataset.setting==='volume')volume({...state.settings,volume:+e.target.value});
});
function grain(){
  const c=document.createElement('canvas');
  c.width=c.height=160;
  const g=c.getContext('2d'), tile=g.createImageData(160,160);
  for(let i=0;i<tile.data.length;i+=4){
    const v=Math.random()*255;
    tile.data.set([v,v,v,255],i);
  }
  g.putImageData(tile,0,0);
  $('#paper').style.backgroundImage=`url(${c.toDataURL()})`;
}
grain();
$('#sky').innerHTML=sky();
go('home');

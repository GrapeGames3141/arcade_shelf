import {clock,save} from './save.js';
import {themes,byId,preview} from './pieces.js';
import {action,svg,star,times} from './ui.js';
import {group,box,dot,path,oval,line,wreath,lights,gold,pine,snow} from './ink.js';

const thoughts=['A little light can help us find our way.','Make a quiet place for a friend.','Share a laugh with someone you love.','There’s room for everyone at our table.'];
export const sundayGifts=['garland','wreath','bunting','lights'];
export function sundays(year){
  // Count back from the Sunday strictly before Christmas in local civil time.
  const eve=new Date(year,11,24,12);
  return [3,2,1,0].map(k=>new Date(year,11,24-eve.getDay()-7*k));
}
export function litCount(state) {
  const {practice,date}=clock(state);
  return practice?Math.ceil(Math.max(1,...state.opened)/6):
    sundays(date.getFullYear()).filter(d=>d<=date).length;
}
export function collect(state){
  const added=[];
  for(const id of sundayGifts.slice(0,litCount(state))){
    if(!state.rewards.includes(id)){state.rewards.push(id);added.push(byId(id).name)}
  }
  if(added.length)save(state);
  return added;
}
export function wreathPanel(state){
  const count=litCount(state), {practice,date}=clock(state);
  const dates=sundays(date.getFullYear());
  const art=oval(300,221,285,52,pine)+times(4,i=>group(
    box(-34,0,68,119,i===2?'#df657a':'#866bb0',7)+box(-32,3,14,106,'#fffad12c',6)+oval(0,1,34,7,'#f7cbde')+
    line('M0 0v-16','#5e3428',4)+(i<count?dot(0,-28,42,'#ffc65726')+path('M0-10Q-28-20 0-63Q25-17 0-10',gold)+star(0,-27,12,snow):''),
    100+i*134,92))+times(19,i=>wreath(29+i*30,210+Math.sin(i*.17)*37,1.53))+lights(36,224,534,23,1,42);
  return `<section class="advent"><div class="eyebrow">The four Sundays of Advent</div><h1>${themes[count-1]||'Advent wreath'}</h1>
    <div role="img" aria-label="${count} of four candles lit">${svg(art,'0 0 600 290')}</div>
    ${state.settings.text?`<p>${thoughts[count-1]||'We’re waiting for the first light.'}</p>`:''}
    <div class="row">${themes.map((t,i)=>`<div class="candle ${count>i?'lit':''}"><b>${t}</b>
    <small>${practice?'Week '+(i+1):dates[i].toLocaleDateString('en-US',{month:'short',day:'numeric'})}</small>
    ${preview(byId(sundayGifts[i]))}${byId(sundayGifts[i]).name}</div>`).join('')}</div>
    <p>Each Sunday brings a gift for your tray.</p>${action('village','To my village','primary')}</section>`;
}

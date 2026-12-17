import {cast,character} from './characters.js';
import {save} from './save.js';
import {$,modal,action,svg} from './ui.js';

const colors=['Berry','Mint','Honey','Blue','Fir','Plum'];
export function choirEditor(state,index=0) {
  const b=state.band[index];
  const options=(arr,selected)=>arr.map(([value,label])=>`<option value="${value}" ${value===selected?'selected':''}>${label}</option>`).join('');
  const available=Object.values(cast).filter(p=>(!p.animal||p.id==='pip'||state.rewards.includes(p.id))
    && !state.band.some((m,i)=>i!==index && m.id===p.id));
  const cloth=colors.slice(0,state.rewards.includes('outfits')?6:4).map((c,i)=>[i,c]);
  modal('Meet the choir',`<div id="editor">
    <div class="row">${state.band.map((m,i)=>action('member',svg(character(m.id,44,94,1,m),'0 0 88 100'),
      'member '+(index===i?'active':''),`data-index="${i}" aria-label="Edit ${cast[m.id].name}"`)).join('')}</div>
    <p>${cast[b.id].bio}</p>
    <label class="setting">Singer<select data-part="id">${options(available.map(p=>[p.id,p.name]),b.id)}</select></label>
    <label class="setting">${cast[b.id].animal?'Hat':'Coat'}<select data-part="coat">${options(cloth,b.coat)}</select></label>
    <label class="setting">Scarf<select data-part="scarf">${options(colors.map((c,i)=>[i,c]),b.scarf)}</select></label>
    <p>Each extra singer adds a lane and a harmony.</p>
    <div class="row">${state.band.length<5?action('add','Add singer'):''}${state.band.length>3?action('minus','Remove'):''}${action('close','Done','primary')}</div></div>`);
  $('#editor').onchange=e=>{
    const k=e.target.dataset.part;
    b[k]=k==='id'?e.target.value:+e.target.value;
    save(state);choirEditor(state,index);
    $(`[data-part="${k}"]`).focus();
  };
  $('#editor').onclick=e=>{
    const btn=e.target.closest('button');
    if(!btn)return;
    switch(btn.dataset.do){
      case 'member': index=+btn.dataset.index;break;
      case 'add':state.band.push({id:available.find(p=>p.id!==b.id).id,coat:2,scarf:1});index=state.band.length-1;break;
      case 'minus':state.band.splice(index,1);index=0;break;
      default:return;
    }
    save(state);choirEditor(state,index);$(`[data-index="${index}"]`).focus();
  };
}

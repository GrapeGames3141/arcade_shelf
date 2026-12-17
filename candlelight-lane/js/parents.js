import {$,modal,action,toggle,download} from './ui.js';
import {save,parseSave,defaults} from './save.js';

export function preferences(s){
  return `${toggle('mute','Mute sounds',s)}
    <label class="setting">Volume<input type="range" min="0" max="100" data-setting="volume" value="${s.volume}"></label>
    ${toggle('snow','Falling snow',s)}${toggle('text','Advent thoughts',s)}
    <label class="setting">Animation<select data-setting="motion">
    ${['full','gentle','off'].map((m,i)=>`<option value="${m}" ${s.motion===m?'selected':''}>${['Full','Gentle','Still'][i]}</option>`).join('')}</select></label>`;
}
export function parentGate(state,go) {
  const a=7+Math.floor(Math.random()*7), b=4+Math.floor(Math.random()*6);
  modal('Parent corner',`<form id="gate"><p>For grown-ups</p><label>${a} + ${b} = <input type="number" inputmode="numeric" required></label>
    <p role="status"></p><button class="primary">Enter</button></form>`);
  $('#gate').onsubmit=e=>{
    e.preventDefault();
    if(+$('#gate input').value!==a+b){$('#gate p[role]').textContent='Try that sum again.';return}
    panel();
  };
  function confirmChange(title,desc,next) {
    modal(title,`<p>${desc}</p><div class="row">${action('cancel','Cancel')}${action('confirm',title,'primary')}</div>`);
    $('[data-do="confirm"]').onclick=()=>{
      for(const k of Object.keys(state))delete state[k];
      for(const k of Object.keys(defaults()))state[k]=next[k];
      save(state);go('home');
    };
    $('[data-do="cancel"]').onclick=panel;
  }
  function panel(){
    modal('Parent corner',`${preferences(state.settings)}
      <p>This game collects no personal data. It saves progress in this browser. After the local game files load, it makes no network requests.</p>
      <div class="row">${action('export','Export save')+action('import','Import save')+action('reset','Start over')}</div>
      <input type="file" accept=".json,application/json" id="import" hidden><p role="status" id="error"></p>
      ${action('close','Done','primary')}`);
    $('[data-do="export"]').onclick=()=>download(URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:'application/json'})),'Candlelight-Lane.json');
    $('[data-do="import"]').onclick=()=>$('#import').click();
    $('#import').onchange=async e=>{
      const file=e.target.files[0];
      if(!file)return;
      try{
        if(file.size>500000)throw Error();
        const next=parseSave(await file.text());
        if($('#import')===e.target&&$('dialog').open)confirmChange('Import save','Replace this village with the saved one?',next);
      }catch{
        if($('#error'))$('#error').textContent='Please choose a Candlelight Lane save file. Your village is safe.';
        e.target.value='';
      }
    };
    $('[data-do="reset"]').onclick=()=>confirmChange('Start over','This clears all doors, pieces, songs and settings. Keep a copy with Export save first.',defaults());
  }
}

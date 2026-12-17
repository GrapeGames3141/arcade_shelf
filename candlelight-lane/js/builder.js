import {$,action,icon,svg,modal,times,toast,toggle,star} from './ui.js';
import {path,tree,box,oval,group,snow,teal,pine,line} from './ink.js';
import {byId,pieces,preview,extras} from './pieces.js';
import {photo} from './photo.js';
import {cast,character} from './characters.js';
import {fits,isDecoration,needs,onPiece,removePiece,trim} from './decorations.js';
import {save,clock} from './save.js';

// Suggested spots leave a town square and a winding path clear. Dragging is always free.
const spots={
  chapel:[280,200],home:[490,220],barn:[990,210],wagon:[300,455],pines:[100,210],
  snowfolk:[900,550],bakery:[140,380],dime:[505,397],radio:[700,395],diner:[1075,395],
  clock:[890,370],lamps:[495,548],toys:[120,551],cream:[1100,555],lot:[690,220],
  theater:[300,703],pond:[875,718],carousel:[1070,715],hall:[335,370],depot:[520,716],
  library:[310,570],fire:[120,707],tree:[694,601]
};
export const inventory=state=>[...pieces,...extras].filter(p=>state.opened.includes(p.day)||state.rewards.includes(p.id));
export function tabletop(){
  return box(0,0,1200,760,'#164459')+times(60,i=>star((i*79)%1200,(i*i*13)%170,i%5?2:6))+
    path('M0 144Q303 39 605 148T1200 121V760H0Z','#61979b')+
    times(25,i=>tree(i*52,196,.45+(i*7%11)/18,i%2?pine:'#29696a'))+
    path('M0 162Q320 196 602 163T1200 173V760H0Z','#cbe6e0')+
    path('M0 226Q307 158 610 219T1200 210V760H0Z','#f8eed4')+
    path('M140 156C180 311 1185 272 985 427S245 504 324 760H75C-4 463 794 499 861 404S96 329 87 162','#a6d0ce')+
    line('M101 165C160 322 1115 277 911 418S123 473 177 760','#fff7de',6)+
    times(54,i=>oval(i*173%1200,190+i*293%567,4+i%8,2,'#fffcf0'))+
    times(8,i=>tree(i%2?1190:10,285+Math.floor(i/2)*145,.67,i%3?pine:teal));
}
export function transform(p,item){
  return `translate(${item.x} ${item.y}) rotate(${item.r*15}) scale(${p.width/200*(item.flip?-1:1)} ${p.width/200}) translate(-100 -165)`;
}
export function objects(state,live=true,pending=null) {
  // Paint farther bases first. A tall roof stays behind nearer figures.
  return [...state.layout].sort((a,b)=>a.y-b.y || byId(b.id).width-byId(a.id).width).map((item,i)=>{
    const p=byId(item.id), n=state.stars[item.id]||0;
    const decorations=onPiece(state.decorations,item.id).map(id=>byId(id).name);
    const target=pending&&fits(pending,item.id);
    const label=target?`Add ${byId(pending).name} to ${p.name}`:
      [p.name,p.description, ...decorations,`${n} stars`].join(' ');
    return `<g transform="${transform(p,item)}" ${live?`tabindex="${pending&&!target?-1:0}" role="button" class="placed${target?' eligible':''}" data-id="${p.id}" aria-label="${label}" style="--delay:${i*.13}s"`:''}>
      ${target?'<rect x="5" y="16" width="190" height="157" rx="12" class="hang-zone" fill="transparent"/>':''}
      <circle cx="100" cy="111" r="1" stroke="transparent" stroke-width="44" vector-effect="non-scaling-stroke" fill="transparent"/>
      <ellipse class="shadow" cx="100" cy="167" rx="98" ry="12" fill="#54858c88"/>
      ${n>0?oval(100,108,87,60,p.light+'42'):''}${p.template(n,live,`<g class="trim">${trim(item.id,state.decorations)}</g>`)}</g>`;
  }).join('');
}
export function street(state,live=true){
  const hour=clock(state).date.getHours();
  const walk=hour>=16||hour<7||state.lights.includes(clock(state).key);
  return character('goose',138,460,.85,{},live)+character('sheep',1034,672,.85,{},live)
    +character('redbird',398,389,.95,{},live)+character('anil',791,503,.79,{},live)
    +(walk?`<g class="walker">${character('ellis',156,588,.97,{},live)}</g>`:'');
}
export function story(state,p,who=p.resident) {
  let gift='';
  if(who==='rosa'&&!state.gifts.includes(who)){
    state.gifts.push(who);
    if(!state.rewards.includes('cookies'))state.rewards.push('cookies');
    gift='Rosa packed cookies for your tray!';
    save(state);
  }
  const neighbor=cast[who];
  modal(p.name,`<div class="reveal">${preview(p,trim(p.id,state.decorations))}</div><p>${p.story}</p><p>${gift}</p>
    ${neighbor?`<h3>${neighbor.name}</h3><p>${neighbor.bio}</p>`:''}
    <div class="row">${action('close','Lovely!')+ (p.house?action('serenade','Sing here','primary',`data-visit="${p.id}"`):'')}</div>`);
}
export function builder(state) {
  const root=$('#screen'), s=state.settings;
  function neighbors(){
    modal('Our neighbors',`<div class="friends">${Object.values(cast).map(c=>action('bio',
      svg(character(c.id,45,94,1),'0 0 90 102')+c.name,'',`data-friend="${c.id}" aria-label="${c.name}, ${c.alt}"`)).join('')}</div>`);
    $('.friends').onclick=e=>{
      const b=e.target.closest('[data-friend]');
      if(b)visit({dataset:{who:b.dataset.friend}},true);
    };
  }
  let list=inventory(state);
  let selected='', pending=null, drag=null, handledTouch=false;
  root.innerHTML=`<div class="row toolbar"><h1>My Village</h1>${toggle('snap','Snap',s)}
    ${action('fit','Zoom in')+action('neighbors','Neighbors')+action('wave',state.lights.includes(clock(state).key)?'Village lit ✓':'Light the Village')+action('photo',icon('camera')+'Photo mode')} </div>
    <div class="frame"><svg class="board" viewBox="0 0 1200 760" aria-label="Village tabletop">
    ${tabletop()}<g id="placed"></g><g id="street">${street(state)}</g><g id="floating"></g></svg></div>
    <div id="photo-bar" class="row" hidden>${action('snap-png','Save PNG','primary')+action('leave-photo','Back')}</div>
    <div class="row tools" id="tools"></div><div class="tray"></div>`;
  const board=$('.board'), placed=$('#placed');
  const find=id=>state.layout.find(p=>p.id===id);
  function paint(focus=false){
    board.classList.remove('wave');
    list=inventory(state);
    board.classList.toggle('decorating',!!pending);
    $('#floating').replaceChildren();
    placed.innerHTML=objects(state,true,pending);
    $('#street').querySelectorAll('.resident').forEach(el=>{
      el.setAttribute('tabindex','0');el.setAttribute('role','button');el.setAttribute('aria-label',cast[el.dataset.who].name);
    });
    const p=byId(selected);
    if(p&&!pending){
      const el=$(`[data-id="${selected}"]`,placed);
      el.classList.add('selected');
      if(focus){el.focus({preventScroll:true});if(board.classList.contains('zoom'))el.scrollIntoView({block:'nearest',inline:'nearest'})}
    }
    const tools=$('#tools');
    if(pending){
      const host=byId(state.decorations[pending]);
      tools.innerHTML=`<b role="status">${byId(pending).name} · Tap a glowing spot</b>
        ${host?action('unhang','Put back'):''}${action('cancel-hang','Cancel')}`;
    }else{
      tools.innerHTML=p?`<b>${p.name}</b>${action('rotate','Rotate')+action('flip','Flip')+action('story','Story')+action('remove','Put back')}`:
        list.length?'Tap or drag a piece. Pick a decoration, then a glowing spot.':action('calendar','Find your first piece','primary');
    }
    const tray=$('.tray'), left=tray.scrollLeft;
    tray.innerHTML=list.map(p=>{
      const decorative=isDecoration(p.id), host=byId(state.decorations[p.id]);
      const hint=decorative?(host?`On ${host.name}`:`Choose ${needs(p.id)}`):'';
      const label=hint||(find(p.id)?'Placed. Select':'Add to village');
      const classes='tile'+(find(p.id)||host?' used':'')+(pending===p.id?' picking':'');
      return action('pick',preview(p)+p.name+(hint?`<small>${hint}</small>`:''),classes,
        `data-id="${p.id}" aria-label="${p.name}. ${p.description} ${label}"${decorative?` aria-pressed="${pending===p.id}"`:''}`);
    }).join('');
    tray.scrollLeft=left;
  }
  // An attachment is one reference to its host, never an independent map object.
  function choose(id,keyboard=false){
    if(!state.layout.some(item=>fits(id,item.id))){
      toast(`Place ${needs(id)} first.`);
      return false;
    }
    toast('');
    pending=id;
    paint();
    if(keyboard)$('.eligible',placed).focus();
    return true;
  }
  function endChoice(){
    const id=pending;
    pending=null;
    paint();
    $(`.tile[data-id="${id}"]`,root)?.focus({preventScroll:true});
  }
  function pick(id,keyboard){
    if(isDecoration(id)){
      if(pending===id)return endChoice();
      if(id==='star'&&find('tree')&&!state.decorations.star)return hang(id,'tree');
      return choose(id,keyboard);
    }
    if(pending&&find(id)&&fits(pending,id))return hang(pending,id);
    place(id);
    paint(true);
    save(state);
  }
  function hang(id,host){
    if(!find(host)||!fits(id,host))return;
    state.decorations[id]=host;
    pending=null;
    selected=host;
    paint(true);
    save(state);
    toast(`${byId(id).name} on ${byId(host).name}!`);
  }
  function dropTarget(e){
    return document.elementFromPoint(e.clientX,e.clientY)?.closest('#placed .eligible');
  }
  function previewDrop(e,pt){
    const target=dropTarget(e), ghost=$('#floating');
    if(drag.over!==target){
      if(drag.over){
        drag.over.classList.remove('over');
        $('.trim',drag.over).innerHTML=trim(drag.over.dataset.id,state.decorations);
      }
      if(target){
        target.classList.add('over');
        $('.trim',target).innerHTML=trim(target.dataset.id,{...state.decorations,[pending]:target.dataset.id});
      }
      drag.over=target;
    }
    if(target)ghost.replaceChildren();
    else{
      if(!ghost.firstChild)ghost.innerHTML=group(byId(pending).template(),-52,-60,.52);
      ghost.setAttribute('transform',`translate(${pt.x} ${pt.y})`);
    }
  }
  function update(item,x,y){
    const p=byId(item.id), step=s.snap?20:1;
    item.x=Math.round(Math.min(1200-p.width/2,Math.max(p.width/2,Math.round(x/step)*step)));
    item.y=Math.round(Math.min(731,Math.max(p.width*.86+8,Math.round(y/step)*step)));
  }
  function place(id){
    pending=null;
    selected=id;
    if(!find(id)){
      const item={id,x:0,y:0,flip:false,r:0};
      const candidates=Array.from({length:42},(_,i)=>[93+(i%7)*168,165+Math.floor(i/7)*110]);
      if(spots[id])candidates.unshift(spots[id]);
      const slot=candidates
        .find(([a,b])=>state.layout.every(v=>Math.hypot(v.x-a,v.y-b)>93))||[580,420];
      update(item,...slot);
      state.layout.push(item);
    }
  }
  const point=e=>new DOMPoint(e.clientX,e.clientY).matrixTransform(board.getScreenCTM().inverse());
  root.onpointerdown=e=>{
    if(e.isPrimary)handledTouch=false;
    const el=e.target.closest('[data-id]');
    if(!el || !e.isPrimary || e.button!==0 || (pending&&el.matches('.placed')))return;
    const id=el.dataset.id, start=point(e);
    drag={id,pointer:e.pointerId,fromTray:el.matches('.tile'),start,who:e.target.closest('[data-who]')?.dataset.who,
      old:structuredClone(state.layout),prev:selected,previousChoice:pending};
  };
  root.onpointermove=e=>{
    if(!drag || drag.pointer!==e.pointerId)return;
    const pt=point(e), dx=pt.x-drag.start.x,dy=pt.y-drag.start.y;
    if(!drag.moved){
      if(Math.hypot(dx,dy)<12)return;
      if(drag.fromTray && e.pointerType==='touch' && Math.abs(dx)>Math.abs(dy)){drag=null;return}
      root.setPointerCapture(e.pointerId);
      drag.moved=true;
      if(isDecoration(drag.id)){
        if(!choose(drag.id)){drag=null;return}
      }else{
        place(drag.id);
        paint();
      }
    }
    if(pending){previewDrop(e,pt);return}
    const original=drag.old.find(p=>p.id===selected), item=find(selected);
    if(drag.fromTray)update(item,pt.x,pt.y+42);
    else update(item,original.x+dx,original.y+dy);
    $(`[data-id="${selected}"]`,placed).setAttribute('transform',transform(byId(selected),item));
  };
  function finish(e){
    if(!drag||e.pointerId!==drag.pointer)return;
    const {moved,id,fromTray,old,prev,who,previousChoice}=drag;
    drag=null;
    // A mobile browser can suppress click just after a horizontal tray scroll.
    // Use the completed tap, then ignore any compatibility click for that tap.
    if(fromTray&&!moved&&e.pointerType==='touch'&&e.type==='pointerup'){
      handledTouch=true;
      return pick(id,false);
    }
    if(moved&&isDecoration(id)){
      const target=e.type==='pointerup'&&dropTarget(e);
      if(target)hang(id,target.dataset.id);
      else{
        pending=previousChoice;
        paint();
        if(e.type==='pointerup')toast(`Drop ${byId(id).name} on ${needs(id)}.`);
      }
      return;
    }
    const pt=point(e);
    if(e.type==='pointercancel'||(fromTray&&moved&&(pt.y>760||pt.y<0||pt.x<0||pt.x>1200))){
      state.layout=old; selected=prev;pending=previousChoice;
    }else if(!moved && !fromTray){
      selected=id;
      story(state,byId(id),who);
    }else if(!moved)return;
    paint();save(state);
  }
  root.onpointerup=root.onpointercancel=finish;
  root.onlostpointercapture=e=>{
    if(e.target!==root)return;
    if(drag?.moved&&drag.pointer===e.pointerId){state.layout=drag.old;selected=drag.prev;pending=drag.previousChoice;drag=null;paint()}
  };
  root.onkeydown=e=>{
    if(drag?.moved){
      if(e.key==='Escape'){
        state.layout=drag.old;
        selected=drag.prev;
        pending=drag.previousChoice;
        root.releasePointerCapture(drag.pointer);
        drag=null;
        paint();
      }
      return;
    }
    if(e.key==='Escape'&&pending){endChoice();return}
    if(e.key==='Escape'&&document.body.classList.contains('photos')){$('[data-do="leave-photo"]').click();return}
    if(e.target.matches('#street .resident')&&['Enter',' '].includes(e.key)){e.preventDefault();visit(e.target);return}
    const el=e.target.closest('.placed');
    if(!el)return;
    if(pending){
      if(['Enter',' '].includes(e.key)){e.preventDefault();hang(pending,el.dataset.id)}
      return;
    }
    const id=el.dataset.id,item=find(id),step=s.snap?20:5;
    const dir={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];
    if(!dir && !['Enter',' '].includes(e.key))return;
    e.preventDefault();
    selected=id;
    if(dir)update(item,item.x+dir[0]*step,item.y+dir[1]*step);
    else story(state,byId(id));
    paint(true);save(state);
  };
  function visit(el,back=false){
    const who=cast[el.dataset.who];
    modal(who.name,svg(character(who.id,55,94,1),'0 0 110 100','portrait')+`<p>${who.bio}</p>`+action('close','Hello!','primary')+(back?action('roster','Neighbors'):''));
    if(back)$('[data-do="roster"]').onclick=neighbors;
  }
  root.onclick=e=>{
    if(handledTouch&&e.detail>0)return;
    if(pending&&board.contains(e.target)){
      const el=e.target.closest('.eligible');
      if(el)hang(pending,el.dataset.id);
      else toast(`Pick ${needs(pending)} that glows.`);
      return;
    }
    const friend=e.target.closest('#street .resident');
    if(friend)return visit(friend);
    const b=e.target.closest('[data-do]'), item=find(selected);
    if(!b)return;
    const a=b.dataset.do;
    if(a==='cancel-hang')return endChoice();
    if(a==='unhang'&&pending){
      delete state.decorations[pending];
      save(state);
      return endChoice();
    }
    if(a==='neighbors')return neighbors();
    if(a==='wave'){
      const day=clock(state).key;
      if(state.lights.includes(day))return toast('Already glowing. Come back tomorrow!');
      state.lights.push(day);save(state);
      b.textContent='Village lit ✓';
      $('#street').innerHTML=street(state);
      paint();board.classList.add('wave');
      toast('Ellis lit the lane!');
      return;
    }
    if(a==='photo'||a==='leave-photo'){
      if(pending)endChoice();
      const on=a==='photo';
      document.body.classList.toggle('photos',on);
      board.inert=on;
      $('#photo-bar').hidden=!on;
      $(on?'[data-do="snap-png"]':'[data-do="photo"]').focus();
      return;
    }
    if(a==='snap-png')return photo(board,'Candlelight-Lane');
    if(a==='fit'){b.textContent=board.classList.toggle('zoom')?'Fit village':'Zoom in';return}
    if(a==='pick')return pick(b.dataset.id,e.detail===0);
    if(!item)return;
    if(a==='flip')item.flip=!item.flip;
    else if(a==='rotate')item.r=(item.r+1)%24;
    else if(a==='remove'){removePiece(state,selected);selected=''}
    else if(a==='story'){story(state,byId(selected));paint();return}
    else return;
    paint();
    save(state);
    if(a==='rotate'||a==='flip')$(`[data-do="${a}"]`).focus({preventScroll:true});
  };
  paint();
  return ()=>document.body.classList.remove('photos');
}

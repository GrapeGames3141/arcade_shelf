'use strict';
(() => {
  const $=id=>document.getElementById(id);
  const B=window.Bristle;
  const canvas=$('canvas'), ctx=canvas.getContext('2d',{alpha:false});
  const icons={
    plus:'M5 12H19 M12 5V19',minus:'M5 12H19',x:'M6 6L18 18M6 18L18 6',
    open:'M3 19V5H9L11 8H20V11 M3 19H19L22 11H6Z',
    save:'M4 4H16L20 8V20H4Z M8 4V10H15V4 M8 20V14H16V20',
    undo:'M8 5L3 10L8 15 M3 10H14C22 10 22 20 14 20H11',
    redo:'M16 5L21 10L16 15 M21 10H10C2 10 2 20 10 20H13',
    download:'M12 3V15M7 10L12 15L17 10M4 15V20H20V15',
    play:'M7 4L20 12L7 20Z',pause:'M6 5H10V19H6Z M14 5H18V19H14Z',
    drop:'M15 5L18 2L22 6L19 9 M12 5L19 12 M13 7L4 16L3 21L8 20L17 11',
    sun:'M12 2V4M12 20V22M2 12H4M20 12H22M5 5L6 6M18 18L19 19M5 19L6 18M18 6L19 5 M7 12A5 5 0 1 0 17 12 A5 5 0 1 0 7 12',
    help:'M3 12A9 9 0 1 0 21 12A9 9 0 1 0 3 12 M9 9Q9 6 12 6Q15 6 15 9C15 12 12 11 12 14M12 17V17.4',
    mix:'M3 12A6 6 0 1 0 15 12A6 6 0 1 0 3 12 M9 12A6 6 0 1 0 21 12A6 6 0 1 0 9 12'
  };
  function icon(el,key) {
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 24 24');
    svg.setAttribute('aria-hidden','true');
    const path=document.createElementNS(svg.namespaceURI,'path');
    path.setAttribute('d',icons[key]);
    svg.append(path);
    el.querySelector('svg')?.remove();
    el.prepend(svg);
  }
  document.querySelectorAll('[data-icon]').forEach(el=>icon(el,el.dataset.icon));
  document.querySelectorAll('.close').forEach(el=>el.onclick=()=>el.closest('dialog').close());
  const on=(id,fn)=>$(id).onclick=fn;
  const seed=()=>crypto.getRandomValues(new Uint32Array(1))[0];
  const number=n=>n.toLocaleString('en-US');
  let t,image,job,raf,tipTimer,stroke,pen,pointer,pan;
  let modified=false, picking=false, space=false;
  let brush='filbert',zoom=1,scale=1,dx=0,dy=0;
  function notice(message='',ms=2200){
    clearTimeout(tipTimer);
    $('notice').textContent=message;
    $('notice').hidden=!message;
    if(ms && message) tipTimer=setTimeout(()=>notice(),ms);
  }

  // Shape chips are live engine samples. Knock the black ground out of the
  // monochrome marks to tint them for the current selection.
  function makeHead(key,label){
    const el=document.createElement('button'),chip=document.createElement('canvas');
    chip.width=126;chip.height=76;
    const s=new B.Surface({width:126,height:76,paper:'#000000',seed:255});
    s.apply({type:'stroke',brush:key,color:'#ffffff',load:.94,mix:.03,angle:7,
      size:key==='round'?22:33,flow:1,seed:28,points:[[17,56,.45],[47,30,.98],[75,28,.99],[109,39,.48]]});
    const context=chip.getContext('2d');
    const pixels=context.createImageData(126,76);
    el.dataset.brush=key;
    el.redraw=active=>{
      const c=B.rgb(active?'#ffba86':'#e2dfd7');
      for(let j=0;j<s.paint.length;j+=4){
        pixels.data.set(c,j);pixels.data[j+3]=Math.max(0,s.paint[j]-4);
      }
      context.putImageData(pixels,0,0);
    };
    el.append(chip,label);
    el.onclick=()=>selectBrush(key);
    $('heads').append(el);
  }
  function selectBrush(name){
    brush=name;
    for(const el of $('heads').children){
      const active=el.dataset.brush===name;
      el.setAttribute('aria-pressed',active);
      el.classList.toggle('chosen',active);
      el.redraw(active);
    }
  }
  for(const name of Object.keys(B.shapes)) makeHead(name,name[0].toUpperCase()+name.slice(1));
  const settings=[
    ['size','Size',1,180,42,' px'],['pressure','Pressure',5,100,86,'%'],
    ['load','Load',5,100,86,'%'],['flow','Flow',1,100,82,'%'],
    ['pickup','Pickup',0,100,28,'%'],['angle','Angle',-90,90,0,'°']
  ];
  const rail=el=>el.style.setProperty('--level',100*(+el.value-Number(el.min))/(+el.max-Number(el.min) || 1)+'%');
  for(const [id,name,lo,hi,start,unit] of settings){
    const label=document.createElement('label'),v=document.createElement('input'),out=document.createElement('output');
    label.htmlFor=id;v.type='range';v.id=id;v.min=lo;v.max=hi;v.value=start;
    v.oninput=()=>{out.value=v.value+unit;rail(v);};
    v.oninput();label.append(name,v,out);$('sliders').append(label);
  }
  function reset(){
    for(const [id,,,,value] of settings){$(id).value=value;$(id).oninput();}
    selectBrush('filbert');
  }
  reset();on('reset',reset);
  const palette=['fff2d5','edcf97','ffdb43','eda642','db692b','b53920','851f2d','542131',
    'c2bb63','7c9344','476035','1b4838','226568','5e9ca6','2d79bd','183752',
    'f4bba2','cf8179','875d8b','583c66','8e593d','63321f','362928','171b22'];
  function color(hex){
    $('ink').value=hex;
    $('hex').value=hex.toUpperCase();
    for(const b of $('swatches').children) b.classList.toggle('selected',b.title===hex.toLowerCase());
  }
  for(const value of palette) for(const id of ['swatches','choices']){
    const sw=document.createElement('button'),c='#'+value;
    sw.className='swatch';sw.title=c;sw.setAttribute('aria-label',c);
    sw.style.setProperty('--swatch',c);
    sw.onclick=()=>{
      if(id==='swatches') color(c);
      else {$('b').value=c;combine();}
    };
    $(id).append(sw);
  }
  color($('ink').value);
  $('ink').oninput=e=>color(e.target.value);
  $('hex').onchange=e=>{
    const h=e.target.value.replace(/^#/,'');
    color(/^[0-9a-f]{6}$/i.test(h)?'#'+h:$('ink').value);
  };
  function combine(){
    const a=$('a').value,b=$('b').value,p=+$('ratio').value;
    const c=B.mix(a,b,p/100),out=$('mixture');
    out.value=c.toUpperCase();
    out.style.background=c;
    const [red,g,blue]=B.rgb(c);
    out.style.color=(red*.3+g*.6+blue*.1)>145?'#191918':'#fff';
    $('partA').textContent=(100-p)+'%';$('partB').textContent=p+'%';
    rail($('ratio'));
  }
  for(const id of ['a','b','ratio']) $(id).oninput=combine;
  on('mixer',()=>{$('a').value=$('ink').value;combine();$('mixDialog').showModal();});
  on('useMix',()=>{color($('mixture').value.toLowerCase());$('mixDialog').close();});
  on('help',()=>$('guide').showModal());

  function arrange(){
    if(!t) return;
    const {clientWidth:w,clientHeight:h}=$('stage');
    const margin=Math.min(56,w*.09,h*.085);
    scale=Math.min((w-margin)/canvas.width,(h-margin)/canvas.height)*zoom;
    const W=canvas.width*scale,H=canvas.height*scale;
    const mx=Math.max(0,(W-w)/2+margin),my=Math.max(0,(H-h)/2+margin);
    dx=B.clamp(dx,-mx,mx);dy=B.clamp(dy,-my,my);
    Object.assign($('sheet').style,{width:W+'px',height:H+'px',left:((w-W)*.5+dx)+'px',top:((h-H)*.5+dy)+'px'});
    $('fit').textContent=Math.round(scale*100)+'%';
    $('minus').disabled=zoom<=.4;$('plus').disabled=zoom>=8;
  }
  function magnify(k,x=0,y=0){
    const z=B.clamp(zoom*k,.4,8);
    dx=x+(dx-x)*z/zoom;dy=y+(dy-y)*z/zoom;zoom=z;
    arrange();
  }
  function fit(){zoom=1;dx=dy=0;arrange();}
  on('fit',fit);on('minus',()=>magnify(.8));on('plus',()=>magnify(1.25));
  new ResizeObserver(arrange).observe($('stage'));
  $('stage').onwheel=e=>{
    e.preventDefault();
    if(pen) return;
    const box=$('stage').getBoundingClientRect();
    magnify(e.deltaY>0?.86:1/.86,e.clientX-box.left-box.width/2,e.clientY-box.top-box.height/2);
    $('tip').hidden=true;
  };

  function show(){
    const rect=t.surface.develop();
    if(rect) ctx.putImageData(image,0,0,...rect);
  }
  function buttons(){
    const locked=Boolean(job || pen);
    for(const id of ['save','export','undo','redo','dry','add']) $(id).disabled=locked;
    $('undo').disabled=locked||!t.index;
    $('redo').disabled=locked||t.index===t.length;
    $('play').disabled=Boolean(pen)||!t.length;
    $('passes').disabled=Boolean(pen)||!t.passes.length;
    $('seek').disabled=Boolean(pen)||!t.length;
    $('stage').classList.toggle('busy',Boolean(job));
    if(job) $('tip').hidden=true;
    const pause=job?.play;
    icon($('play'),pause?'pause':'play');
    $('play').title=pause?'Pause':'Replay strokes';
    $('play').setAttribute('aria-label',$('play').title);
    if(!locked){
      const isWet=t.surface.wet.some(Boolean);
      $('wet').textContent=isWet?'Wet paint':'Dry';
      $('wet').classList.toggle('fresh',isWet);
      $('dry').disabled=!isWet;
    }
  }
  function counter(){
    $('seek').max=t.length||1;
    $('seek').value=t.index;rail($('seek'));
    $('count').value=number(t.count)+' / '+number(t.counts.at(-1))+' strokes';
    $('passes').value=String(t.pass?.index||0);
  }
  function passMenu(){
    $('passes').replaceChildren(new Option('Bare canvas','0'));
    t.passes.forEach(pass=>$('passes').add(new Option(pass.name,pass.index)));
  }
  function finish(){
    job=null;
    show();counter();buttons();notice();
  }
  // Replay and seek are cancellable and run in bounded batches so input stays responsive.
  function pump(){
    const deadline=performance.now()+(job.play?22:34);
    const cap=job.play ? Math.max(1,Math.ceil(t.length/450)) : Infinity;
    let n=0;
    while(t.index<job.target && n<cap && performance.now()<deadline){t.advance();n++;}
    if(t.index>=job.target) return finish();
    if(job.play) show();
    counter();
    if(!job.play) notice('Restoring canvas · '+Math.floor(100*t.index/job.target)+'%',0);
    raf=requestAnimationFrame(pump);
  }
  function go(target,play=false){
    cancelAnimationFrame(raf);
    notice();
    if(!play) t.prepare(target);
    else if(t.index===t.length) t.prepare(0);
    job={target,play};
    if(play) show();
    buttons();
    pump();
  }
  on('play',()=>{
    if(job?.play){cancelAnimationFrame(raf);finish();}
    else go(t.length,true);
  });
  $('seek').oninput=e=>go(+e.target.value);
  $('passes').onchange=e=>{
    const p=+e.target.value;
    const next=t.passes.find(pass=>pass.index>p);
    go(!p?0:next?next.index-1:t.length);
  };
  on('undo',()=>go(t.index-1));on('redo',()=>go(t.index+1));
  function install(doc){
    const timeline=new Timeline(doc);
    cancelAnimationFrame(raf);
    t=timeline;job=null;modified=false;
    canvas.width=doc.width;canvas.height=doc.height;
    image=new ImageData(t.surface.display,doc.width,doc.height);
    $('title').value=doc.title;
    $('dimensions').textContent=doc.width+' × '+doc.height+' px';
    fit();passMenu();counter();go(t.length);
  }
  function commit(e,painted=false){
    const branch=t.index<t.length;
    t.append(e,painted);modified=true;
    if(branch || e.type==='layer') passMenu();
    show();counter();buttons();
  }
  function canBranch(){
    return t.index===t.length || confirm('Painting here will replace all later strokes. Continue?');
  }
  on('dry',()=>{
    if(canBranch()){t.remember();commit({type:'dry'});notice('Paint dried');}
  });
  on('add',()=>{
    $('passName').value='';$('passDialog').showModal();$('passName').focus();
  });
  $('passForm').onsubmit=e=>{
    e.preventDefault();
    if(canBranch()){
      t.remember();
      commit({type:'layer',name:$('passName').value.trim()||'Pass '+(t.passes.length+1),dry:$('passDry').checked});
      $('passDialog').close();
    }
  };

  function sampleMode(val){
    picking=val;
    $('pick').classList.toggle('chosen',val);
    $('pick').setAttribute('aria-pressed',val);
    $('stage').classList.toggle('sample',val);
    $('tip').hidden=true;
  }
  on('pick',()=>sampleMode(!picking));
  function point(e){
    const b=canvas.getBoundingClientRect();
    const p=e.pointerType==='pen'?Math.max(.04,e.pressure):1;
    return [B.clamp((e.clientX-b.left)/scale,-8192,8192),B.clamp((e.clientY-b.top)/scale,-8192,8192),
      p*Number($('pressure').value)/100];
  }
  function cursor(e){
    $('tip').hidden=Boolean(space||pan||picking||e.altKey||job||e.target!==canvas);
    if(!$('tip').hidden){
      const r=canvas.getBoundingClientRect(),d=Math.max(3,$('size').value*scale*(.22+.78*$('pressure').value/100));
      Object.assign($('tip').style,{width:d+'px',height:d+'px',left:e.clientX-r.left+'px',top:e.clientY-r.top+'px'});
    }
  }
  const stage=$('stage');
  stage.onpointerdown=e=>{
    if(pointer!==undefined || (e.button!==0 && e.button!==1)) return;
    if(space || e.button===1) {
      pointer=e.pointerId;
      stage.setPointerCapture(pointer);pan=[e.clientX-dx,e.clientY-dy];return;
    }
    if(e.target!==canvas || job) return;
    const p=point(e);
    if(picking || e.altKey){
      color(t.surface.sample(p[0],p[1]));sampleMode(false);return;
    }
    if(!canBranch()) return;
    pointer=e.pointerId;
    canvas.setPointerCapture(pointer);
    if(t.index===t.length && (t.index%8===0 || !t.cache.size)) t.remember();
    stroke={type:'stroke',brush,seed:seed(),color:$('ink').value,size:+$('size').value,
      angle:+$('angle').value,load:$('load').value/100,mix:$('pickup').value/100,flow:$('flow').value/100,points:[p]};
    pen=new B.Brush(t.surface,stroke);
    pen.push(p);buttons();cursor(e);
  };
  function trace(e){
    const p=point(e),q=stroke.points.at(-1);
    if(Math.hypot(p[0]-q[0],p[1]-q[1])<.45) return;
    stroke.points.push(p);
    pen.push(p);
  }
  stage.onpointermove=e=>{
    cursor(e);
    if(pointer!==e.pointerId) return;
    if(pan){dx=e.clientX-pan[0];dy=e.clientY-pan[1];arrange();return;}
    if(!pen) return;
    const events=e.getCoalescedEvents?.();
    if(events?.length) events.forEach(trace);else trace(e);
    show();
  };
  stage.onpointerout=e=>{if(e.target===canvas) $('tip').hidden=true;};
  function release(e){
    if(pointer!==e.pointerId) return;
    pointer=undefined;pan=null;
    if(pen){
      if(e.type==='pointerup') trace(e);
      pen.end();pen=null;
      commit(stroke,true);
      stroke=null;
    }
    $('tip').hidden=true;
  }
  stage.onpointerup=stage.onpointercancel=stage.onlostpointercapture=release;

  function replaceable(){return !modified || confirm('Discard unsaved changes to this painting?');}
  on('new',()=>{$('create').showModal();$('newTitle').focus();});
  $('newForm').onsubmit=e=>{
    e.preventDefault();
    if(!replaceable()) return;
    const [width,height]=$('sizeChoice').value.split(' × ').map(Number);
    const title=$('newTitle').value.trim()||'Untitled';
    $('create').close();$('newTitle').value='';
    install({version:1,title,width,height,paper:$('paper').value,seed:seed(),events:[]});
  };
  $('title').onchange=()=>{
    const name=$('title').value.trim()||'Untitled';
    if(name!==t.doc.title) modified=true;
    $('title').value=t.doc.title=name;
  };
  on('open',()=>$('file').click());
  $('file').onchange=async e=>{
    const file=e.target.files[0];e.target.value='';
    if(!file) return;
    try{
      if(file.size>64000000) throw Error('This file exceeds the 64 MB study limit.');
      const doc=B.validate(JSON.parse(await file.text()));
      if(replaceable()) install(doc);
    }catch(error){alert('Cannot open this study. '+error.message);}
  };
  async function save(flat) {
    const current=t,at=t.index,identity=t.events.at(at-1),name=t.doc.title;
    const title=name.replace(/[<>:"/\\|?*\x00-\x1f]/g,'_').trim()||'Painting';
    const ext=flat?'.png':'.json',type=flat?'image/png':'application/json';
    const suggestedName=title+(flat?'.png':'.bristle.json');
    try {
      const doc=flat?null:B.validate(t.current());
      const options={suggestedName,types:[{description:flat?'PNG image':'Bristle study',accept:{[type]:[ext]}}]};
      const handle=window.showSaveFilePicker?await window.showSaveFilePicker(options):null;
      if(current!==t || t.index!==at || t.events.at(at-1)!==identity || t.doc.title!==name)
        throw Error('The canvas changed. Save again.');
      const blob=flat?await new Promise(resolve=>canvas.toBlob(resolve,type)):new Blob([JSON.stringify(doc)],{type});
      if(!blob || (!flat && blob.size>64000000)) throw Error('Too large to save.');
      if(handle){
        const writer=await handle.createWritable();
        await writer.write(blob);await writer.close();
        if(!flat && current===t && at===t.length && identity===t.events.at(-1) && name===t.doc.title) modified=false;
      } else {
        const a=document.createElement('a');
        a.href=URL.createObjectURL(blob);a.download=suggestedName;a.click();
        setTimeout(()=>URL.revokeObjectURL(a.href),30000);
      }
      notice(handle?(flat?'PNG exported':'Study saved'):'Download requested');
    } catch(error) {
      if(error.name!=='AbortError') alert('Unable to save. '+error.message);
    }
  }
  on('save',()=>save(false));on('export',()=>save(true));
  window.addEventListener('beforeunload',e=>{if(modified){e.preventDefault();e.returnValue='';}});
  window.addEventListener('keydown',e=>{
    if(document.querySelector('dialog[open]') || pen) return;
    if(e.target.matches('input[type=text],#title,#hex,select')){
      if(e.key==='Enter') e.target.blur();
      return;
    }
    const k=e.key.toLowerCase();
    if(e.ctrlKey || e.metaKey){
      if(['s','z','y'].includes(k)){
        e.preventDefault();
        $(k==='s'?'save':k==='y'||e.shiftKey?'redo':'undo').click();
      }
      return;
    }
    if(k==='escape') sampleMode(false);
    if(k==='0') fit();
    if(k===' ' && !e.target.matches('button:focus-visible')){
      e.preventDefault();
      space=true;stage.classList.add('hand');$('tip').hidden=true;
    }
    if(k==='[' || k===']'){
      $('size').value=+$('size').value+(k==='['?-1:1)*(+$('size').value>20?5:1);
      $('size').oninput();
    }
  });
  function unhand(){space=false;stage.classList.remove('hand');}
  window.addEventListener('keyup',e=>{if(e.key===' ') unhand();});
  window.addEventListener('blur',unhand);
  install({version:1,title:'Untitled',width:1440,height:1152,paper:'#ead9bd',seed:seed(),events:[]});
})();

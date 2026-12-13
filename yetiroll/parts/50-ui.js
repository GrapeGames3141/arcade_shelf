// ===== HUD, menus, speech bubbles, input =====
const $=id=>document.getElementById(id);
const INPUT={steer:0,hop:false,kl:false,kr:false,joy:0,joyId:null,jx:0,jy:0,touch:('ontouchstart'in window)||navigator.maxTouchPoints>0};
const QUOTE_WIN=['Resort statement: "There is no yeti. Please stop asking."','Insurance adjuster\'s note: "Act of yeti. Not covered."','Local news: "Large snowball. Larger questions."',
 'Ski patrol log: "Snowball had a hot tub in it. Requesting the rest of the day off."','Online review: "Great powder. Lost my husband. Four stars."'];
const QUOTE_FAIL=['Witnesses describe the snowball as "adorable".','The resort has added it to the kids\' snow sculpture area.','Ski patrol log: "Suspicious snowball. Mostly harmless."',
 'A child has already put a carrot in it.','The yeti would like it noted that the sun was in his eyes.'];
const UI={feedList:[],bubs:[],bT:0,
  show(n){for(const k of['hud','menu','result','pause','intro'])$(k).classList.toggle('hide',k!==n);$('touch').classList.toggle('hide',!(INPUT.touch&&n==='hud'))},
  d:r=>(r*2).toFixed(1)+' m',
  intro(){$('hud').classList.remove('hide');$('intro').classList.remove('hide');$('inLv').textContent='Level '+(G.lv+1);$('inName').textContent=LV.name;$('inBlurb').textContent=LV.blurb;
    $('inGoal').textContent='Flatten '+LV.tn+'. Grow the snowball to '+UI.d(LV.need)+'.';
    $('inHint').textContent=INPUT.touch?'Slide your left thumb to steer. Tap HOP to jump.':'Steer with A / D or the arrow keys. Space hops. Small things first!';
    $('lvName').textContent=(G.lv+1)+'. '+LV.name;$('goal').innerHTML='Need '+UI.d(LV.need)+'<span> for '+LV.tn+'</span>';$('feed').innerHTML='';UI.feedList=[];
    $('touch').classList.toggle('hide',!INPUT.touch)},
  hideIntro(){$('intro').classList.add('hide')},
  feed(name,pts,combo){const L=UI.feedList,last=L[L.length-1];
    if(last&&last.name===name&&G.t-last.t<2.5){last.n++;last.pts+=pts;last.t=G.t}else{const el=document.createElement('div');$('feed').appendChild(el);L.push({name,n:1,pts,t:G.t,el});
      if(L.length>6){const o=L.shift();o.el.remove()}}
    const e=L[L.length-1];e.el.textContent=(e.n>1?e.n+'x ':'+ ')+e.name;const b=document.createElement('b');b.textContent='+'+e.pts+(combo>1?'  x'+Math.min(combo,10):'');e.el.appendChild(b)},
  feedMsg(t){const el=document.createElement('div');el.className='msg';el.textContent=t;$('feed').appendChild(el);UI.feedList.push({name:'~',n:1,pts:0,t:G.t,el});if(UI.feedList.length>6)UI.feedList.shift().el.remove()},
  banner(t,dur,big){const b=$('banner');b.textContent=t;b.className='on'+(big?' huge':'');UI.bT=performance.now()+dur*1000},
  say(o,text,follow){let s=UI.bubs.find(b=>!b.on);if(!s){if(UI.bubs.length>=5)return;const el=document.createElement('div');el.className='bub';$('bubbles').appendChild(el);s={el,on:false};UI.bubs.push(s)}
    s.on=true;s.o=o;s.follow=follow;s.t=G.t;s.el.textContent=text;s.el.style.display='block'},
  stars(n){return'★'.repeat(n)+'<s>'+'★'.repeat(3-n)+'</s>'},
  result(win){UI.show('result');$('banner').className='';UI.bT=0;$('rTitle').textContent=win?'Flattened: '+W.target.name:(G.failed==='missed'?'You missed the entire building':'Splat. '+W.target.name+' stands.');
    $('rStars').innerHTML=UI.stars(G.stars);$('rSize').textContent=UI.d(G.hitR||ball.R);$('rScore').textContent=G.score.toLocaleString();$('rCount').textContent=G.total;
    const items=Object.entries(G.counts).sort((a,b)=>b[1]-a[1]),ul=$('rList');ul.innerHTML='';
    items.slice(0,10).forEach(([k,v])=>{const li=document.createElement('li');const b=document.createElement('b');b.textContent=v+'x';li.appendChild(b);li.appendChild(document.createTextNode(k));ul.appendChild(li)});
    if(items.length>10){const li=document.createElement('li');li.textContent='...and '+(items.length-10)+' other kinds of thing';ul.appendChild(li)}
    $('rQuote').textContent=win?pick(Math.random,QUOTE_WIN):(G.failed==='missed'?'How? It was right there.':'Needed '+UI.d(LV.need)+'. '+pick(Math.random,QUOTE_FAIL));
    const more=win&&G.lv<LEVELS.length-1;$('bNext').textContent=more?'Next mountain':(win?'Roll again':'Try again');$('bNext').dataset.a=more?'next':'retry';$('bRetry').classList.toggle('hide',!more)},
  menu(){G.state='menu';G.pose='wave';UI.show('menu');auMusic(false);const box=$('levels');box.innerHTML='';
    LEVELS.forEach((l,i)=>{const open=i===0||G.best[i-1]||UI.all,b=document.createElement('button');b.className='lv'+(open?'':' lock');const st=G.best[i]?G.best[i].stars:0;
      b.innerHTML='<i>'+(i+1)+'</i><div><b></b><span></span></div><em>'+(open?UI.stars(st).replace(/<s>.*<\/s>/,''):'')+'</em>';
      b.querySelector('b').textContent=l.name;b.querySelector('span').textContent=open?'Flatten '+l.tn+' ('+UI.d(l.need)+')':'Flatten '+LEVELS[i-1].tn+' first';
      if(open)b.onclick=()=>{auInit();startLevel(i)};box.appendChild(b)});
    UI.labels()},
  labels(){for(const id of['bQual','pQual'])$(id).textContent='Quality: '+Q.name;for(const id of['bSound','pSound'])$(id).textContent='Sound: '+(AU.on?'On':'Off');
    $('how').textContent=INPUT.touch?'Left thumb steers, HOP jumps. Roll over small things to grow, then bigger things. Bigger than you? It hurts.':'A / D or arrows steer, Space hops, P pauses. Roll over small things to grow, then bigger things. Bigger than you? It hurts.'},
  frame(){const b=ball,now=performance.now();
    if(UI.bT&&now>UI.bT){$('banner').className='';UI.bT=0}
    if(G.state==='roll'||G.state==='aim'){const R=G.state==='roll'?b.R:G.startR;$('size').textContent=UI.d(R);const f=$('goalFill');f.style.width=clamp(R/LV.need/1.3,0,1)*100+'%';f.classList.toggle('ok',R>=LV.need);
      $('score').textContent=G.score.toLocaleString();$('trkBall').style.left=clamp(b.z/(LV.L+38),0,1)*100+'%'}
    for(const e of UI.feedList)if(G.t-e.t>3.2)e.el.style.opacity=0;
    const w=cv.clientWidth,h=cv.clientHeight,m=CAM.VP;
    for(const s of UI.bubs){if(!s.on)continue;const age=G.t-s.t;if(age>1.8||(!s.follow&&!s.o.alive)){s.on=false;s.el.style.display='none';continue}
      const x=s.follow&&s.o.T?b.x:s.o.x,y=(s.follow&&s.o.T?b.y+b.R:s.o.y+(s.o.h||1.7))+.7,z=s.follow&&s.o.T?b.z:s.o.z;
      const cw=m[3]*x+m[7]*y+m[11]*z+m[15];if(cw<.5){s.el.style.display='none';continue}s.el.style.display='block';
      const sx=((m[0]*x+m[4]*y+m[8]*z+m[12])/cw*.5+.5)*w,sy=(1-((m[1]*x+m[5]*y+m[9]*z+m[13])/cw*.5+.5))*h,k=Math.min(1,age*8)*(age>1.5?(1.8-age)/.3:1);
      s.el.style.transform='translate(-50%,-100%) translate('+sx.toFixed(1)+'px,'+(sy-8).toFixed(1)+'px) scale('+k.toFixed(2)+')'}}};
function startLevel(i){setupLevel(i);CAM.snap=true;toAim()}
function setPaused(p){if(p&&G.state!=='roll'&&G.state!=='aim')return;G.paused=p;$('pause').classList.toggle('hide',!p);joyReset();if(AU.ctx&&AU.on)p?AU.ctx.suspend():AU.ctx.resume()}
function press(){auInit();if(G.paused)return;if(G.state==='aim')launch();else if(G.state==='roll')INPUT.hop=true}
function joyReset(){INPUT.joyId=null;INPUT.joy=0;$('joy').classList.remove('on');$('joy').firstElementChild.style.transform=''}
(function(){
  addEventListener('keydown',e=>{const k=e.code;if(k==='ArrowLeft'||k==='KeyA')INPUT.kl=true;else if(k==='ArrowRight'||k==='KeyD')INPUT.kr=true;
    else if(k==='Space'||k==='ArrowUp'||k==='KeyW'||k==='Enter'){if(!e.repeat){if(k==='Enter'&&G.state==='menu')return;press()}e.preventDefault()}
    else if(k==='KeyP'||k==='Escape')setPaused(!G.paused);else if(k==='KeyM'){auSet(!AU.on);UI.labels()}});
  addEventListener('keyup',e=>{const k=e.code;if(k==='ArrowLeft'||k==='KeyA')INPUT.kl=false;else if(k==='ArrowRight'||k==='KeyD')INPUT.kr=false});
  // floating joystick: any new left-side touch takes the stick, and it resets whenever a lift-off could have been missed
  cv.addEventListener('pointerdown',e=>{auInit();if(e.pointerType==='mouse'){press();return}INPUT.touch=true;$('touch').classList.toggle('hide',!(G.state==='roll'||G.state==='aim'));
    if(e.clientX<innerWidth*.55){INPUT.joyId=e.pointerId;INPUT.jx=e.clientX;INPUT.jy=e.clientY;INPUT.joy=0;const j=$('joy');j.classList.add('on');j.style.left=e.clientX+'px';j.style.top=e.clientY+'px';j.style.bottom='auto';
      try{cv.setPointerCapture(e.pointerId)}catch(_){}}else press();e.preventDefault()});
  cv.addEventListener('pointermove',e=>{if(e.pointerId!==INPUT.joyId)return;const dx=clamp(e.clientX-INPUT.jx,-46,46),dy=clamp(e.clientY-INPUT.jy,-46,46);INPUT.joy=clamp(dx/40,-1,1);
    $('joy').firstElementChild.style.transform='translate('+dx+'px,'+dy+'px)'});
  const up=e=>{if(e.pointerId===INPUT.joyId)joyReset()};
  cv.addEventListener('lostpointercapture',up);addEventListener('pointerup',up);addEventListener('pointercancel',up);
  addEventListener('blur',()=>{joyReset();INPUT.kl=INPUT.kr=false});addEventListener('pagehide',joyReset);
  document.addEventListener('visibilitychange',()=>{if(document.hidden){joyReset();if(G.state==='roll')setPaused(true)}});
  addEventListener('contextmenu',e=>e.preventDefault());
  $('bHop').addEventListener('pointerdown',e=>{e.preventDefault();press()});
  $('bRoll').onclick=()=>{auInit();launch()};
  $('bPause').onclick=()=>setPaused(true);$('pResume').onclick=()=>setPaused(false);
  $('pRetry').onclick=()=>{setPaused(false);startLevel(G.lv)};$('pMenu').onclick=()=>{setPaused(false);UI.menu();CAM.snap=true};
  $('bNext').onclick=()=>startLevel($('bNext').dataset.a==='next'?G.lv+1:G.lv);$('bRetry').onclick=()=>startLevel(G.lv);$('bMenu').onclick=()=>{UI.menu();CAM.snap=true};
  const cyc=()=>{const n=['LOW','MEDIUM','HIGH','MAX'];setQuality(n[(n.indexOf(Q.name)+1)%4]);UI.labels()};$('bQual').onclick=cyc;$('pQual').onclick=cyc;
  const snd=()=>{auSet(!AU.on);UI.labels()};$('bSound').onclick=snd;$('pSound').onclick=snd;
})();
function pollInput(){let pad=0;const gp=navigator.getGamepads?navigator.getGamepads():[];for(const g of gp){if(!g)continue;if(Math.abs(g.axes[0])>.15)pad=g.axes[0];
    const a=g.buttons[0]&&g.buttons[0].pressed;if(a&&!INPUT.padA)press();INPUT.padA=a;break}
  if(!G.bot)INPUT.steer=clamp((INPUT.kr?1:0)-(INPUT.kl?1:0)+INPUT.joy+pad,-1,1)}

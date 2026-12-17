import {svg,star,times,$} from './ui.js';

export function sky(){
  return svg(times(165,i=>star((i*351)%1439,(i*i*79)%887,i%7?1.5:5,i%3?'#fff3c7':'#93d2d2')),'0 0 1440 900','stars');
}
let frame;
export function weather(s) {
  cancelAnimationFrame(frame);
  const el=$('#snow'), ctx=el.getContext('2d');
  const still=s.motion==='off'||matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.body.classList.toggle('still',still);
  document.body.classList.toggle('gentle',s.motion==='gentle');
  el.hidden=!s.snow;
  if(!s.snow)return;
  el.width=innerWidth;
  el.height=innerHeight;
  ctx.fillStyle='#fff9eb';
  function draw(t){
    ctx.clearRect(0,0,el.width,el.height);
    for(let i=0;i<el.width/10+25;i++){
      const r=1+i%4*.6, f=t*(s.motion==='gentle'?.4:1);
      ctx.globalAlpha=.3+i%5*.105;
      ctx.beginPath();
      ctx.arc((i*239.6)%el.width+12*Math.sin(f/2200+i), (i*137.13+f*r/95)%el.height,r,0,7);
      ctx.fill();
    }
    if(!still)frame=requestAnimationFrame(draw);
  }
  draw(0);
}

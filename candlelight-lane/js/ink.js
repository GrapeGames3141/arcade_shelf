// Small printmaking primitives. All art uses local coordinates inside a group.
import {times,star} from './ui.js';
export const snow='#fff4d9', gold='#ffc454', red='#c73e42', teal='#2e9690', pine='#0d504e', ink='#16364a', brown='#773f37';
export const group=(body,x=0,y=0,scale=1,extra='')=>`<g transform="translate(${x} ${y}) scale(${scale})" ${extra}>${body}</g>`;
export const path=(d,c,stroke='none',w=1)=>`<path d="${d}" fill="${c}" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
export const line=(d,c,w=2)=>path(d,'none',c,w);
export const box=(x,y,w,h,c,r=0)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}"/>`;
export const oval=(x,y,rx,ry,c)=>`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${c}"/>`;
export const dot=(x,y,r,c)=>oval(x,y,r,r,c);
export const type=(x,y,str,size,c=snow)=>`<text x="${x}" y="${y}" fill="${c}" font-family="Trebuchet MS, sans-serif" font-size="${size}" letter-spacing=".6" font-weight="900" text-anchor="middle">${str}</text>`;
export const bulbs=[red,'#ffd04c','#4ad6bf','#fc7854','#a9cf72'];
export function bulb(i,x,y,s=1){
  return group(`<g transform="rotate(${(i%5-2)*11})">${dot(0,15,15,bulbs[i%5]+'22')+box(-4,-1,8,8,ink,2)+line('M-3 2h6M-3 4h6','#517278',1)+path('M-4 6C-12 15-4 26 0 27Q10 19 4 6Z',bulbs[i%5])+oval(-2,13,1.6,4,'#fffae4')}</g>`,x,y,s);
}
export function lights(x,y,w,n,s=.45,sag=12){
  return group(line(`M0 0Q${w/2} ${sag*2} ${w} 0`,pine,3*s)+times(n,i=>{
    const t=(i+.5)/n;
    return bulb(i,t*w,4*t*(1-t)*sag,s);
  }),x,y);
}
export function tree(x,y,s=1,c=pine,festive=false){
  return group(box(-5,-35,10,37,brown)+times(4,i=>{
    const a=42-i*8,top=-85-i*20,bot=-15-i*26;
    return path(`M0 ${top}L${a} ${bot}Q0 ${bot+14} ${-a} ${bot}Z`,c)
      +path(`M0 ${top}L${a} ${bot}L-1 ${bot+5}Z`,'#021a3744')
      +path(`M${-a} ${bot}q${a*.37} -12 ${a*.5} -9q${a*.4} 4 ${a*.6} -3q${a*.25} -5 ${a*.9} 12q${-a} 9 ${-2*a} 0`,'#e2f2e8')
      +(festive?lights(-a*.7,bot-23,a*1.4,5-i,.32,6):'');
  })+(festive?star(0,-145,13,gold):''),x,y,s);
}
export function wreath(x,y,s=1){
  return group(times(14,i=>dot(Math.cos(i*.45)*10,Math.sin(i*.45)*10,5,i%2?pine:'#31805c'))+
    times(6,i=>dot(Math.cos(i*1.05)*10,Math.sin(i*1.05)*10,2,gold))+
    path('M0 10L-9 5V16L0 11L9 16V5Z',red)+dot(0,10,3,red),x,y,s);
}
